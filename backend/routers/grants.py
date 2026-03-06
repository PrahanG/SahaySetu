from fastapi import APIRouter, Depends, HTTPException
from google.cloud.firestore import Client, Query
from typing import List
import requests
from datetime import datetime, timezone
import math
import os
from langchain_google_genai import ChatGoogleGenerativeAI
from langchain_core.prompts import PromptTemplate

import schemas
from database import get_db

router = APIRouter()

GRANTS_GOV_API = "https://apply07.grants.gov/grantsws/rest/opportunities/search"


# -------------------------------
# Fetch grants from database
# -------------------------------
@router.get("/", response_model=List[schemas.GrantResponse])
def get_grants(
    skip: int = 0, 
    limit: int = 20, 
    min_amount: int = 0,
    max_amount: int = 0,
    db: Client = Depends(get_db)
):
    """Fetch discovered grants from Firestore database."""
    grants_ref = db.collection("grants")
    query = grants_ref
    
    # Firestore requires composite indexes for multiple inequalities, 
    # but range filters on the same field work.
    if min_amount > 0:
        query = query.where(filter=Query.FieldFilter("amount", ">=", min_amount))
    if max_amount > 0:
        query = query.where(filter=Query.FieldFilter("amount", "<=", max_amount))
        
    # Order by creation date descending to get newest first
    query = query.order_by("created_at", direction=Query.DESCENDING)
    
    # In Firestore, true offset is expensive, so limit-offset is typically done with cursors.
    # For MVP pagination, we'll fetch skip+limit and slice, or just limit if skip is 0
    if skip > 0:
        docs = query.limit(skip + limit).stream()
        results = [doc for doc in docs][skip:]
    else:
        docs = query.limit(limit).stream()
        results = [doc for doc in docs]
        
    grants = []
    seen_ids = set()
    for doc in results:
        if doc.id in seen_ids:
            continue
        seen_ids.add(doc.id)
        data = doc.to_dict()
        data["id"] = doc.id
        grants.append(data)
        
    return grants


# -------------------------------
# Create grant manually
# -------------------------------
@router.post("/", response_model=schemas.GrantResponse)
def create_grant(grant_data: schemas.GrantCreate, db: Client = Depends(get_db)):
    """Seed a new grant (for testing/mocking)."""
    grants_ref = db.collection("grants")
    
    new_grant_data = grant_data.model_dump()
    new_grant_data["created_at"] = datetime.now(timezone.utc)
    
    _, doc_ref = grants_ref.add(new_grant_data)
    new_grant_data["id"] = doc_ref.id
    
    return new_grant_data


# -------------------------------
# Get single grant
# -------------------------------
@router.get("/{grant_id}", response_model=schemas.GrantResponse)
def get_grant(grant_id: str, db: Client = Depends(get_db)):
    grant_doc = db.collection("grants").document(grant_id).get()

    if not grant_doc.exists:
        raise HTTPException(status_code=404, detail="Grant not found")

    grant_data = grant_doc.to_dict()
    grant_data["id"] = grant_doc.id
    return grant_data


# -------------------------------
# Real-time grant discovery
# -------------------------------
@router.get("/discover/live", response_model=List[schemas.GrantResponse])
def discover_grants(
    keyword: str = "", 
    min_amount: int = 0,
    max_amount: int = 0,
    db: Client = Depends(get_db)
):
    """
    Fetch real-time grants from Simpler Grants API
    and store them in the database with advanced filtering.
    """
    simpler_api_key = os.getenv("SIMPLER_GRANTS_API_KEY")
    raw_grants = []

    # 1. Fetch from Simpler Grants API (Modern Grants.gov)
    if simpler_api_key:
        try:
            url = "https://api.simpler.grants.gov/v1/opportunities/search"
            headers = {"X-API-Key": simpler_api_key}
            payload = {
                "keyword": keyword,
                "pagination": {
                    "page_offset": 1,
                    "page_size": 25,
                    "sort_by": "opportunity_id",
                    "order_by": "desc"
                }
            }
            response = requests.post(url, json=payload, headers=headers, timeout=10)
            if response.status_code == 200:
                data = response.json()
                unique_grants = {}
                for g in data.get("data", []):
                    opp_id = g.get("opportunity_id")
                    title = g.get("opportunity_title")
                    if not opp_id or not title:
                        continue
                        
                    if opp_id in unique_grants:
                        continue
                    unique_grants[opp_id] = True
                    
                    summary = g.get("summary", {})
                    
                    # Extract best description
                    desc = summary.get("summary_description") or g.get("agency_name", "Grants.gov Opportunity")
                    
                    # Extract eligibility
                    eligibility = summary.get("applicant_eligibility_description")
                    if not eligibility or str(eligibility).strip().lower() == "null":
                        applicant_types = summary.get("applicant_types", [])
                        if applicant_types:
                            normalized_types = [t.lower().strip() for t in applicant_types]
                            is_unrestricted = any("unrestricted" in t for t in normalized_types)
                            if is_unrestricted:
                                eligibility = "Unrestricted (Open to any applicant)"
                            else:
                                eligibility = "Eligible Types: " + ", ".join([t.replace("_", " ").title() for t in applicant_types])
                        else:
                            eligibility = "Refer to official guidelines"
                    # Construct authentic source URL
                    legacy_id = g.get("legacy_opportunity_id")
                    if legacy_id:
                        source_url = f"https://www.grants.gov/search-results-detail/{legacy_id}"
                    else:
                        source_url = f"https://simpler.grants.gov/opportunity/{opp_id}"
                        
                    # Extract deadline
                    deadline_str = summary.get("close_date")
                    deadline = None
                    if deadline_str:
                        try:
                            deadline = datetime.strptime(deadline_str, "%Y-%m-%d")
                        except:
                            pass
                            
                    # Extract actual funding amounts prioritizing estimated total
                    amount = summary.get("estimated_total_program_funding") or summary.get("award_ceiling") or summary.get("award_floor") or 0
                    
                    raw_grants.append({
                        "title": title,
                        "description": desc,
                        "deadline": deadline,
                        "eligibility_criteria": eligibility,
                        "source_url": source_url,
                        "amount": amount
                    })
        except Exception as e:
            print(f"Error fetching from Simpler Grants API: {e}")

    # Fallback to legacy Grants.gov if Simpler failed or no key
    if not raw_grants:
        try:
            payload = {
                "keyword": keyword,
                "oppStatuses": "posted",
                "startRecordNum": 0,
            }
            response = requests.post(GRANTS_GOV_API, json=payload, timeout=10)
            if response.status_code == 200:
                data = response.json()
                for g in data.get("oppHits", []):
                    title = g.get("title")
                    opp_id = g.get("id")
                    if not title or not opp_id: continue
                    source_url = f"https://www.grants.gov/search-results-detail/{opp_id}"
                    
                    deadline = None
                    if g.get("closeDate"):
                        try: deadline = datetime.strptime(g.get("closeDate"), "%m%d%Y")
                        except: pass
                    raw_grants.append({
                        "title": title,
                        "description": g.get("agency", "Grants.gov Opportunity"),
                        "deadline": deadline,
                        "eligibility_criteria": "Refer to guidelines",
                        "source_url": source_url,
                        "amount": 0
                    })
        except Exception as e:
            print(f"Legacy Grants.gov error: {e}")

    # 2. Fetch from National Science Foundation (NSF)
    try:
        NSF_API_URL = f"https://api.nsf.gov/services/v1/awards.json?keyword={keyword}"
        nsf_resp = requests.get(NSF_API_URL, timeout=10)
        if nsf_resp.status_code == 200:
            nsf_data = nsf_resp.json()
            unique_nsf_grants = {}
            for award in nsf_data.get("response", {}).get("award", [])[:15]:
                award_id = award.get("id")
                title = award.get("title")
                if not award_id or not title: continue
                if award_id in unique_nsf_grants: continue
                unique_nsf_grants[award_id] = True
                
                amount_str = award.get("estimatedTotalAmt", "0")
                try: amount = int(amount_str)
                except ValueError: amount = 0
                
                source_url = f"https://www.nsf.gov/awardsearch/showAward?AWD_ID={award_id}"
                raw_grants.append({
                    "title": title,
                    "description": award.get("publicAccessMandate", "National Science Foundation Grant"),
                    "deadline": None,
                    "eligibility_criteria": "NSF criteria applies",
                    "source_url": source_url,
                    "amount": amount
                })
    except Exception as e:
        print(f"Error fetching from NSF: {e}")

    # 3-6. Pipeline: Filter, Deduplicate, Score, Sort
    processed_grants = []
    seen_grants = set()
    kw_lower = keyword.lower()
    
    for g in raw_grants:
        amount = g["amount"]
        if min_amount > 0 and amount < min_amount: continue
        if max_amount > 0 and amount > max_amount: continue
            
        combined_text = f"{g['title']} {g['description']} {g['eligibility_criteria']}".lower()
        if kw_lower not in combined_text: continue
            
        key = (g['title'] + g['source_url']).lower()
        if key in seen_grants: continue
        seen_grants.add(key)
        
        match_score = combined_text.count(kw_lower)
        if "grants.gov" in g['source_url'].lower() or "simpler" in g['source_url'].lower():
            match_score += 100
            
        g["match_score"] = match_score
        processed_grants.append(g)
        
    processed_grants.sort(key=lambda x: x["match_score"], reverse=True)
    
    # 7. Return top results and save non-duplicates to DB
    discovered_grants = []
    grants_ref = db.collection("grants")
    
    for g in processed_grants:
        # Check if grant title already exists
        existing_docs = grants_ref.where("title", "==", g["title"]).limit(1).get()

        if len(existing_docs) > 0:
            doc = existing_docs[0]
            existing_data = doc.to_dict()
            existing_data["id"] = doc.id
            discovered_grants.append(existing_data)
            continue
            
        new_grant_data = {
            "title": g["title"],
            "description": g["description"],
            "deadline": g["deadline"],
            "eligibility_criteria": g["eligibility_criteria"],
            "match_score": g["match_score"],
            "source_url": g["source_url"],
            "amount": g["amount"],
            "created_at": datetime.now(timezone.utc)
        }
        
        _, doc_ref = grants_ref.add(new_grant_data)
        new_grant_data["id"] = doc_ref.id
        discovered_grants.append(new_grant_data)

    return discovered_grants


# -------------------------------
# Generate AI Overview & Eligibility
# -------------------------------
@router.get("/{grant_id}/overview")
def get_grant_overview(grant_id: str, db: Client = Depends(get_db)):
    """
    Uses Gemini API to generate a clean summary and an eligibility applicant checklist for a specific grant.
    """
    grant_doc = db.collection("grants").document(grant_id).get()
    
    if not grant_doc.exists:
        raise HTTPException(status_code=404, detail="Grant not found")
        
    grant = grant_doc.to_dict()

    try:
        llm = ChatGoogleGenerativeAI(
            model="gemini-1.5-flash",
            temperature=0.3,
            google_api_key=os.getenv("GEMINI_API_KEY")
        )
        
        # 1. Summary Prompt
        summary_prompt = PromptTemplate.from_template(
            "You are an expert grant advisor. Provide a 2-3 sentence engaging overview of the following grant opportunity:\n\n"
            "Title: {title}\n"
            "Description: {description}\n\n"
            "Do not include any pleasantries, just the summary."
        )
        
        # 2. Eligibility Prompt — uses grant context to generate real criteria
        eligibility_prompt = PromptTemplate.from_template(
            "You are an expert federal grant advisor with deep knowledge of U.S. government funding programs.\n\n"
            "Based on the grant details below, provide a detailed bulleted list of typical eligibility criteria "
            "for this specific type of grant. Include who can apply, organization types, geographic restrictions, "
            "matching fund requirements, and any key compliance needs.\n\n"
            "Grant Title: {title}\n"
            "Agency / Source: {description}\n"
            "Known Criteria: {criteria}\n\n"
            "Provide 5-8 bullet points. Be specific to THIS grant program, not generic. "
            "Do not include any pleasantries, just a bulleted list using '•' as the bullet character."
        )
        
        summary_chain = summary_prompt | llm
        eligibility_chain = eligibility_prompt | llm
        
        summary_resp = summary_chain.invoke({
            "title": grant.get("title", ""),
            "description": grant.get("description", "")
        })
        
        eligibility_resp = eligibility_chain.invoke({
            "title": grant.get("title", ""),
            "description": grant.get("description", ""),
            "criteria": grant.get("eligibility_criteria", "")
        })
        
        return {
            "summary": summary_resp.content.strip(),
            "eligibility_list": eligibility_resp.content.strip()
        }
        
    except Exception as e:
        print(f"Error generating AI overview: {e}")
        return {
            "summary": "AI summary generation currently unavailable.",
            "eligibility_list": grant.get("eligibility_criteria", "Refer to official guidelines.")
        }