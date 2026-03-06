from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import uvicorn
import os

from database import get_db
from routers import auth, organization, grants, applications, research, tasks

app = FastAPI(
    title="SahaySetu API",
    description="AI-powered grant application assistant MVP",
    version="1.0.0"
)

# Configure CORS
origins = [
    "http://localhost",
    "http://localhost:3000",
    "http://localhost:3003"
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include Routers
app.include_router(auth.router, prefix="/api/auth", tags=["auth"])
app.include_router(organization.router, prefix="/api/organization", tags=["organization"])
app.include_router(grants.router, prefix="/api/grants", tags=["grants"])
app.include_router(applications.router, prefix="/api/applications", tags=["applications"])
app.include_router(tasks.router, prefix="/api/tasks", tags=["tasks"])
app.include_router(research.router, prefix="/api", tags=["research"])

@app.get("/")
def read_root():
    return {"message": "Welcome to SahaySetu API"}

if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
