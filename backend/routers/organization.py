from fastapi import APIRouter, Depends, HTTPException, status
from google.cloud.firestore import Client
from datetime import datetime, timezone
from typing import List

import schemas, security
from database import get_db

router = APIRouter()

@router.get("/me", response_model=schemas.OrganizationResponse)
def get_my_organization(
    current_email: str = Depends(security.get_current_user_email),
    db: Client = Depends(get_db)
):
    users = db.collection('users').where('email', '==', current_email).limit(1).get()
    if len(users) == 0:
        raise HTTPException(status_code=404, detail="User not found")
        
    user_data = users[0].to_dict()
    org_id = user_data.get("organization_id")
    if not org_id:
        raise HTTPException(status_code=404, detail="Organization not found for this user")
    
    org_doc = db.collection('organizations').document(org_id).get()
    if not org_doc.exists:
        raise HTTPException(status_code=404, detail="Organization document missing")
        
    org_data = org_doc.to_dict()
    org_data["id"] = org_doc.id
    return org_data

@router.post("/", response_model=schemas.OrganizationResponse)
def create_or_update_organization(
    org_data: schemas.OrganizationCreate,
    current_email: str = Depends(security.get_current_user_email),
    db: Client = Depends(get_db)
):
    users_ref = db.collection('users')
    users = users_ref.where('email', '==', current_email).limit(1).get()
    if len(users) == 0:
        raise HTTPException(status_code=404, detail="User not found")
    
    user_doc_ref = users[0].reference
    user_data = users[0].to_dict()
    org_id = user_data.get("organization_id")
    
    orgs_ref = db.collection('organizations')
    updates = org_data.model_dump(exclude_unset=True)
    
    if org_id:
        org_doc_ref = orgs_ref.document(org_id)
        if org_doc_ref.get().exists:
            org_doc_ref.update(updates)
            
        org_doc = org_doc_ref.get().to_dict()
        org_doc["id"] = org_id
        final_org = org_doc
    else:
        new_org = org_data.model_dump()
        new_org["created_at"] = datetime.now(timezone.utc)
        _, doc_ref = orgs_ref.add(new_org)
        user_doc_ref.update({"organization_id": doc_ref.id})
        new_org["id"] = doc_ref.id
        final_org = new_org
    
    # Ingest into vector DB
    from agents.knowledge_base import ingest_organization_profile
    try:
        # Mock class wrapper for ingestion logic which expected SQLAlchemy Object
        class OrgObj:
            pass
        obj = OrgObj()
        for k, v in final_org.items():
            setattr(obj, k, v)
        ingest_organization_profile(obj)
    except Exception as e:
        print(f"Vector DB ingestion failed: {e}")
        
    return final_org
