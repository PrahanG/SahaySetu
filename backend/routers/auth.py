from fastapi import APIRouter, Depends, HTTPException, status
from google.cloud.firestore import Client
from datetime import datetime, timedelta, timezone

import schemas, security
from database import get_db

router = APIRouter()

@router.post("/signup", response_model=schemas.UserResponse)
def create_user(user: schemas.UserCreate, db: Client = Depends(get_db)):
    users_ref = db.collection('users')
    existing_users = users_ref.where('email', '==', user.email).limit(1).get()
    if len(existing_users) > 0:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    hashed_password = security.get_password_hash(user.password)
    
    new_user_data = {
        "email": user.email,
        "hashed_password": hashed_password,
        "full_name": user.full_name,
        "organization_id": None,
        "created_at": datetime.now(timezone.utc)
    }
    
    # Firestore generates a document ID automatically if we use add()
    # Or we can specify a document ID. Let's use auto-gen ID.
    _, doc_ref = users_ref.add(new_user_data)
    
    # Merge the generated ID into the return object
    new_user_data["id"] = doc_ref.id
    return new_user_data

@router.post("/login")
def login_for_access_token(
    user_data: schemas.UserLogin, 
    db: Client = Depends(get_db)
):
    users = db.collection('users').where('email', '==', user_data.email).limit(1).get()
    
    if len(users) == 0:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
        
    user_doc = users[0]
    user_dict = user_doc.to_dict()
    
    if not security.verify_password(user_data.password, user_dict.get("hashed_password")):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
        
    access_token_expires = timedelta(minutes=security.ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = security.create_access_token(
        data={"sub": user_dict.get("email")}, expires_delta=access_token_expires
    )
    
    return {
        "access_token": access_token, 
        "token_type": "bearer", 
        "user": {
            "id": user_doc.id, 
            "email": user_dict.get("email"), 
            "full_name": user_dict.get("full_name"), 
            "organization_id": user_dict.get("organization_id")
        }
    }

@router.get("/me", response_model=schemas.UserResponse)
def read_users_me(email: str = Depends(security.get_current_user_email), db: Client = Depends(get_db)):
    users = db.collection('users').where('email', '==', email).limit(1).get()
    if len(users) == 0:
        raise HTTPException(status_code=404, detail="User not found")
        
    user_doc = users[0]
    user_data = user_doc.to_dict()
    user_data["id"] = user_doc.id
    return user_data
