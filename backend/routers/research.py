from fastapi import APIRouter, Depends, HTTPException
from google.cloud.firestore import Client
from typing import List, Dict

import schemas, security
from database import get_db
from services.nsf_service import get_research_insights, get_proposal_examples, get_recommendations_from_profile

router = APIRouter()

@router.get("/insights/research", response_model=schemas.ResearchInsights)
def get_insights(keyword: str, db: Client = Depends(get_db)):
    """Fetch NSF awards related to the keyword and return statistics."""
    return get_research_insights(keyword, db)

@router.get("/proposals/examples")
def get_examples(keyword: str, db: Client = Depends(get_db)):
    """Return project titles, abstracts, and research programs for successful grants."""
    return get_proposal_examples(keyword, db)

@router.get("/recommendations", response_model=List[schemas.NSFAwardResponse])
def get_recommendations(
    current_email: str = Depends(security.get_current_user_email),
    db: Client = Depends(get_db)
):
    """Recommend grant programs or research areas based on the organization's mission."""
    users = db.collection('users').where('email', '==', current_email).limit(1).get()
    if len(users) == 0:
        raise HTTPException(status_code=400, detail="User not found")
        
    user_data = users[0].to_dict()
    org_id = user_data.get("organization_id")
    if not org_id:
        raise HTTPException(status_code=400, detail="User must belong to an organization")
        
    org_doc = db.collection('organizations').document(org_id).get()
    if not org_doc.exists:
        raise HTTPException(status_code=404, detail="Organization not found")
        
    org_data = org_doc.to_dict()
    org_data["id"] = org_doc.id
        
    return get_recommendations_from_profile(org_data, db)
