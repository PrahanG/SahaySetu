from fastapi import APIRouter, Depends, HTTPException, status
from google.cloud.firestore import Client
from datetime import datetime, timezone
from typing import List

import schemas, security
from database import get_db

router = APIRouter()

@router.get("/", response_model=List[schemas.ApplicationResponse])
def get_applications(
    skip: int = 0, limit: int = 20,
    current_email: str = Depends(security.get_current_user_email),
    db: Client = Depends(get_db)
):
    users = db.collection('users').where('email', '==', current_email).limit(1).get()
    if len(users) == 0:
        raise HTTPException(status_code=400, detail="User not found")
        
    user_data = users[0].to_dict()
    org_id = user_data.get("organization_id")
    if not org_id:
        raise HTTPException(status_code=400, detail="User must belong to an organization")
    
    apps_docs = db.collection('applications').where('organization_id', '==', org_id).limit(limit).get()
    
    applications = []
    for doc in apps_docs:
        data = doc.to_dict()
        data["id"] = doc.id
        applications.append(data)
        
    return applications

@router.post("/", response_model=schemas.ApplicationResponse)
def create_application(
    app_data: schemas.ApplicationCreate,
    current_email: str = Depends(security.get_current_user_email),
    db: Client = Depends(get_db)
):
    users = db.collection('users').where('email', '==', current_email).limit(1).get()
    if len(users) == 0:
        raise HTTPException(status_code=400, detail="User not found")
        
    user_data = users[0].to_dict()
    org_id = user_data.get("organization_id")
    if not org_id:
        raise HTTPException(status_code=400, detail="User must belong to an organization")
        
    grant_doc = db.collection("grants").document(app_data.grant_id).get()
    if not grant_doc.exists:
        raise HTTPException(status_code=404, detail="Grant not found")
        
    grant_data = grant_doc.to_dict()
    
    new_app = app_data.model_dump()
    new_app["organization_id"] = org_id
    new_app["created_at"] = datetime.now(timezone.utc)
    new_app["updated_at"] = None
    
    # Store initial application to get the ID
    apps_ref = db.collection('applications')
    _, doc_ref = apps_ref.add(new_app)
    new_app["id"] = doc_ref.id
    
    # Trigger Narrative Agent
    from agents.narrative_agent import generate_application_content
    try:
        grant_dict = {
            "title": grant_data.get("title", ""), 
            "description": grant_data.get("description", ""), 
            "eligibility_criteria": grant_data.get("eligibility_criteria", "")
        }
        generated = generate_application_content(org_id, grant_dict)
        
        # Update the dictionary and the Firestore document
        updates = {}
        for k, v in generated.items():
            updates[k] = v
            new_app[k] = v
            
        if updates:
            doc_ref.update(updates)
            
    except Exception as e:
        print(f"Agent failed to generate: {e}")
        
    return new_app

@router.get("/{app_id}", response_model=schemas.ApplicationResponse)
def get_application(
    app_id: str,
    current_email: str = Depends(security.get_current_user_email),
    db: Client = Depends(get_db)
):
    users = db.collection('users').where('email', '==', current_email).limit(1).get()
    if len(users) == 0:
        raise HTTPException(status_code=400, detail="User not found")
        
    user_data = users[0].to_dict()
    org_id = user_data.get("organization_id")
    if not org_id:
        raise HTTPException(status_code=400, detail="User must belong to an organization")

    app_doc = db.collection('applications').document(app_id).get()
    if not app_doc.exists:
        raise HTTPException(status_code=404, detail="Application not found")
        
    app_data = app_doc.to_dict()
    if app_data.get("organization_id") != org_id:
        raise HTTPException(status_code=403, detail="Not authorized to access this application")
        
    app_data["id"] = app_doc.id
    return app_data

@router.put("/{app_id}", response_model=schemas.ApplicationResponse)
async def update_application(
    app_id: str,
    app_data: schemas.ApplicationUpdate,
    current_email: str = Depends(security.get_current_user_email),
    db: Client = Depends(get_db)
):
    users = db.collection('users').where('email', '==', current_email).limit(1).get()
    if len(users) == 0:
        raise HTTPException(status_code=400, detail="User not found")
        
    user_data = users[0].to_dict()
    org_id = user_data.get("organization_id")
    if not org_id:
        raise HTTPException(status_code=400, detail="User must belong to an organization")

    app_ref = db.collection('applications').document(app_id)
    app_doc = app_ref.get()
    
    if not app_doc.exists:
        raise HTTPException(status_code=404, detail="Application not found")
        
    current_app_data = app_doc.to_dict()
    if current_app_data.get("organization_id") != org_id:
        raise HTTPException(status_code=403, detail="Not authorized to access this application")
        
    updates = app_data.model_dump(exclude_unset=True)
    updates["updated_at"] = datetime.now(timezone.utc)
    
    # Merge updates into local dict to run logic
    for k, v in updates.items():
        if v is not None:
            current_app_data[k] = v
        
    if app_data.status == "submitted":
        # 1. Check Compliance
        from agents.compliance_agent import check_compliance
        grant_doc = db.collection('grants').document(current_app_data.get("grant_id", "")).get()
        if grant_doc.exists:
            grant_data = grant_doc.to_dict()
            proposal_full_text = f"{current_app_data.get('project_description', '')} {current_app_data.get('impact_statement', '')} {current_app_data.get('problem_statement', '')} {current_app_data.get('implementation_plan', '')} {current_app_data.get('budget_justification', '')}"
            warnings = check_compliance(grant_data.get("eligibility_criteria", ""), proposal_full_text)
            updates["compliance_warnings"] = warnings
            current_app_data["compliance_warnings"] = warnings
            
        # 2. Trigger Playwright Autofill Automation
        from agents.autofill_agent import simulate_form_autofill
        autofill_dict = {
            "project_description": current_app_data.get("project_description", ""),
            "impact_statement": current_app_data.get("impact_statement", ""),
            "budget_justification": current_app_data.get("budget_justification", "")
        }
        await simulate_form_autofill(autofill_dict)
        
    app_ref.update(updates)
    current_app_data["id"] = app_id
    
    return current_app_data
