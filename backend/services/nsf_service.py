import requests
from google.cloud.firestore import Client
from typing import List, Dict, Any
from collections import Counter
import os
from datetime import datetime, timezone

import schemas

NSF_API_URL = "https://api.nsf.gov/services/v1/awards.json"

def fetch_and_normalize_nsf_awards(keyword: str, db: Client, limit: int = 50) -> List[Dict[str, Any]]:
    """Queries the NSF API with keywords, fetches data, normalizes, and stores it in the db."""
    try:
        response = requests.get(f"{NSF_API_URL}?keyword={keyword}")
        if response.status_code != 200:
            return []
            
        data = response.json()
        awards_data = data.get("response", {}).get("award", [])
        
        saved_awards = []
        for item in awards_data[:limit]:
            award_id = item.get("id")
            if not award_id:
                continue
                
            # Check if exists in DB
            awards_ref = db.collection('nsf_awards')
            existing_doc = awards_ref.document(str(award_id)).get()
            
            if existing_doc.exists:
                data = existing_doc.to_dict()
                data['id'] = existing_doc.id
                saved_awards.append(data)
                continue
            
            # Normalize fields
            award_amount_raw = item.get("estimatedTotalAmt") or item.get("fundsObligatedAmt") or "0"
            award_amount = str(award_amount_raw)
            
            award_date = item.get("date", "")
            award_year = "Unknown"
            if award_date:
                parts = award_date.split("/")
                if len(parts) == 3:
                    award_year = parts[2]
                elif len(award_date) >= 4:
                    award_year = award_date[-4:]
            
            abstract = item.get("abstractText", "")
            if not abstract:
                abstract = item.get("title", "")
                
            pi_name = f"{item.get('piFirstName', '')} {item.get('piLastName', '')}".strip()
            
            new_award_data = {
                "title": item.get("title", "Unknown Title"),
                "abstract": abstract,
                "agency": "NSF",
                "institution": item.get("awardeeName", "Unknown Institution"),
                "principal_investigator": pi_name or "Unknown PI",
                "award_amount": award_amount,
                "award_year": award_year,
                "program": item.get("fundProgramName", "Unknown Program"),
                "created_at": datetime.now(timezone.utc)
            }
            
            awards_ref.document(str(award_id)).set(new_award_data)
            new_award_data["id"] = str(award_id)
            saved_awards.append(new_award_data)
            
        # Ingest into Vector DB for Narrative context
        _ingest_nsf_awards_to_vector_db(saved_awards)
            
        return saved_awards
    except Exception as e:
        print(f"Error fetching NSF awards: {e}")
        return []

def _ingest_nsf_awards_to_vector_db(awards: List[Dict[str, Any]]):
    """Store fetched NSF records in the vector database so repeated searches are minimized."""
    if not awards:
        return
        
    try:
        from agents.knowledge_base import get_chroma_client
        from langchain_chroma import Chroma
        from langchain_google_genai import GoogleGenerativeAIEmbeddings
        
        client = get_chroma_client()
        embeddings = GoogleGenerativeAIEmbeddings(model="models/embedding-001", google_api_key=os.getenv("GEMINI_API_KEY"))
        
        vectorstore = Chroma(
            client=client,
            collection_name="nsf_awards_knowledge",
            embedding_function=embeddings
        )
        
        texts = []
        metadatas = []
        ids = []
        
        for award in awards:
            text_content = f"Title: {award.get('title')}\nAbstract: {award.get('abstract')}\nProgram: {award.get('program')}"
            texts.append(text_content)
            metadatas.append({
                "source": "nsf_api",
                "award_id": award.get('id'),
                "award_year": award.get('award_year'),
                "institution": award.get('institution')
            })
            ids.append(f"nsf_{award.get('id')}")
            
        vectorstore.add_texts(texts=texts, metadatas=metadatas, ids=ids)
    except Exception as e:
        print(f"Error ingesting NSF awards to ChromaDB: {e}")

def get_research_insights(keyword: str, db: Client) -> schemas.ResearchInsights:
    """Fetch NSF awards related to keyword and return statistics."""
    awards = fetch_and_normalize_nsf_awards(keyword, db)
    
    if not awards:
        return schemas.ResearchInsights(
            average_funding_amount=0.0,
            number_of_awards=0,
            top_institutions=[],
            common_research_themes=[]
        )
        
    total_funding = 0.0
    valid_amounts = 0
    institutions = []
    themes = []
    
    # We query the DB for the keyword as well. But Firestore doesn't support 'ilike' abstract matching natively.
    # We will fetch recent awards and filter in memory for MVP.
    all_docs = db.collection('nsf_awards').limit(200).get()
    all_awards = []
    kw_lower = keyword.lower()
    
    for doc in all_docs:
        data = doc.to_dict()
        data['id'] = doc.id
        title = data.get("title", "").lower()
        abstract = data.get("abstract", "").lower()
        if kw_lower in title or kw_lower in abstract:
            all_awards.append(data)
    
    if not all_awards:
        all_awards = awards
        
    for award in all_awards:
        try:
            amt = float(award.get("award_amount", 0))
            total_funding += amt
            valid_amounts += 1
        except ValueError:
            pass
            
        inst = award.get("institution")
        if inst and inst != "Unknown Institution":
            institutions.append(inst)
            
        prog = award.get("program")
        if prog and prog != "Unknown Program":
            themes.append(prog)
            
    avg_funding = (total_funding / valid_amounts) if valid_amounts > 0 else 0.0
    
    top_insts = [i[0] for i in Counter(institutions).most_common(5)]
    common_themes = [t[0] for t in Counter(themes).most_common(5)]
    
    return schemas.ResearchInsights(
        average_funding_amount=avg_funding,
        number_of_awards=len(all_awards),
        top_institutions=top_insts,
        common_research_themes=common_themes
    )

def get_proposal_examples(keyword: str, db: Client) -> List[Dict[str, str]]:
    """Return specific fields for successful grants."""
    fetch_and_normalize_nsf_awards(keyword, db, limit=10)
    
    # Firestore doesn't support ilike, manual filter for MVP
    all_docs = db.collection('nsf_awards').limit(100).get()
    kw_lower = keyword.lower()
    
    all_awards = []
    for doc in all_docs:
        data = doc.to_dict()
        title = data.get("title", "").lower()
        abstract = data.get("abstract", "").lower()
        if kw_lower in title or kw_lower in abstract:
            all_awards.append(data)
            if len(all_awards) >= 10:
                break
    
    examples = []
    for award in all_awards:
        examples.append({
            "title": award.get("title"),
            "abstract": award.get("abstract"),
            "program": award.get("program")
        })
    return examples

def get_recommendations_from_profile(org: Dict[str, Any], db: Client) -> List[Dict[str, Any]]:
    """Extract keywords from mission, search NSF, return similar projects."""
    mission = org.get("mission")
    if not mission:
        return []
        
    stop_words = {"the", "a", "an", "and", "or", "but", "in", "on", "at", "to", "for", "with", "by", "about"}
    words = [w.strip(".,()").lower() for w in mission.split() if w.strip(".,()").lower() not in stop_words and len(w.strip(".,()")) > 4]
    
    # use top 1-2 words as keywords
    query_keyword = words[0] if words else "research"
    
    # Fetch novel
    fetch_and_normalize_nsf_awards(query_keyword, db, limit=5)
    
    # Return recommendations from DB with manual filtering
    docs = db.collection('nsf_awards').limit(50).get()
    recs = []
    kw = query_keyword.lower()
    for doc in docs:
        data = doc.to_dict()
        data["id"] = doc.id
        abs_val = data.get("abstract", "").lower()
        prog_val = data.get("program", "").lower()
        if kw in abs_val or kw in prog_val:
            recs.append(data)
            if len(recs) >= 5:
                break
    
    return recs
