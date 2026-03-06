from fastapi import APIRouter, Depends, HTTPException, status
from google.cloud.firestore import Client
from datetime import datetime, timezone
from typing import List

import schemas, security
from database import get_db

router = APIRouter()

@router.get("/application/{application_id}", response_model=List[schemas.TrackerTaskResponse])
def get_tasks_for_application(
    application_id: str, 
    db: Client = Depends(get_db),
    current_email: str = Depends(security.get_current_user_email)
):
    """Get all tasks for a specific application."""
    users = db.collection('users').where('email', '==', current_email).limit(1).get()
    if len(users) == 0:
        raise HTTPException(status_code=401, detail="Unauthorized")
        
    user_data = users[0].to_dict()
    org_id = user_data.get("organization_id")
    
    app_doc = db.collection('applications').document(application_id).get()
    if not app_doc.exists:
        raise HTTPException(status_code=404, detail="Application not found")
        
    app_data = app_doc.to_dict()
    if app_data.get("organization_id") != org_id:
        raise HTTPException(status_code=403, detail="Not authorized to view tasks for this application")
        
    tasks_docs = db.collection('tasks').where('application_id', '==', application_id).get()
    
    tasks = []
    for doc in tasks_docs:
        t_data = doc.to_dict()
        t_data["id"] = doc.id
        tasks.append(t_data)
        
    return tasks

@router.post("/", response_model=schemas.TrackerTaskResponse)
def create_task(
    task_data: schemas.TrackerTaskCreate, 
    db: Client = Depends(get_db),
    current_email: str = Depends(security.get_current_user_email)
):
    """Create a new task."""
    users = db.collection('users').where('email', '==', current_email).limit(1).get()
    if len(users) == 0:
        raise HTTPException(status_code=401, detail="Unauthorized")
        
    user_data = users[0].to_dict()
    org_id = user_data.get("organization_id")
        
    app_doc = db.collection('applications').document(task_data.application_id).get()
    if not app_doc.exists:
        raise HTTPException(status_code=404, detail="Application not found")
        
    app_data = app_doc.to_dict()
    if app_data.get("organization_id") != org_id:
        raise HTTPException(status_code=403, detail="Not authorized to create tasks for this application")
        
    new_task = task_data.model_dump()
    new_task["created_at"] = datetime.now(timezone.utc)
    
    _, doc_ref = db.collection('tasks').add(new_task)
    new_task["id"] = doc_ref.id
    
    return new_task

@router.put("/{task_id}", response_model=schemas.TrackerTaskResponse)
def update_task(
    task_id: str, 
    task_data: schemas.TrackerTaskUpdate, 
    db: Client = Depends(get_db),
    current_email: str = Depends(security.get_current_user_email)
):
    """Update an existing task."""
    users = db.collection('users').where('email', '==', current_email).limit(1).get()
    if len(users) == 0:
        raise HTTPException(status_code=401, detail="Unauthorized")
        
    user_data = users[0].to_dict()
    org_id = user_data.get("organization_id")
        
    task_ref = db.collection('tasks').document(task_id)
    task_doc = task_ref.get()
    
    if not task_doc.exists:
        raise HTTPException(status_code=404, detail="Task not found")
        
    current_task = task_doc.to_dict()
        
    app_doc = db.collection('applications').document(current_task.get("application_id")).get()
    if not app_doc.exists or app_doc.to_dict().get("organization_id") != org_id:
        raise HTTPException(status_code=403, detail="Not authorized to update this task")
        
    updates = task_data.model_dump(exclude_unset=True)
    if updates:
        task_ref.update(updates)
        for k, v in updates.items():
            current_task[k] = v
            
    current_task["id"] = task_id
    return current_task

@router.delete("/{task_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_task(
    task_id: str, 
    db: Client = Depends(get_db),
    current_email: str = Depends(security.get_current_user_email)
):
    """Delete a task."""
    users = db.collection('users').where('email', '==', current_email).limit(1).get()
    if len(users) == 0:
        raise HTTPException(status_code=401, detail="Unauthorized")
        
    user_data = users[0].to_dict()
    org_id = user_data.get("organization_id")
        
    task_ref = db.collection('tasks').document(task_id)
    task_doc = task_ref.get()
    
    if not task_doc.exists:
        raise HTTPException(status_code=404, detail="Task not found")
        
    current_task = task_doc.to_dict()
        
    app_doc = db.collection('applications').document(current_task.get("application_id")).get()
    if not app_doc.exists or app_doc.to_dict().get("organization_id") != org_id:
        raise HTTPException(status_code=403, detail="Not authorized to delete this task")
        
    task_ref.delete()
    return None
