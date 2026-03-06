from pydantic import BaseModel, EmailStr
from typing import Optional, List, Any, Dict
from datetime import datetime

class UserBase(BaseModel):
    email: EmailStr
    full_name: str

class UserCreate(UserBase):
    password: str

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserResponse(UserBase):
    id: str
    organization_id: Optional[str] = None
    created_at: datetime

class OrganizationBase(BaseModel):
    name: str
    mission: Optional[str] = None
    location: Optional[str] = None
    sector: Optional[str] = None
    team_information: Optional[str] = None
    past_projects: Optional[str] = None

class OrganizationCreate(OrganizationBase):
    pass

class OrganizationUpdate(OrganizationBase):
    pass

class OrganizationResponse(OrganizationBase):
    id: str
    created_at: datetime

class GrantBase(BaseModel):
    title: str
    description: Optional[str] = None
    deadline: Optional[datetime] = None
    eligibility_criteria: Optional[str] = None
    match_score: Optional[float] = None
    source_url: Optional[str] = None
    amount: Optional[int] = 0

class GrantCreate(GrantBase):
    pass

class GrantResponse(GrantBase):
    id: str
    created_at: datetime

class ApplicationBase(BaseModel):
    grant_id: str
    project_description: Optional[str] = None
    impact_statement: Optional[str] = None
    problem_statement: Optional[str] = None
    implementation_plan: Optional[str] = None
    budget_justification: Optional[str] = None
    status: str = "draft"
    compliance_warnings: Optional[Any] = None

class ApplicationCreate(ApplicationBase):
    pass

class ApplicationUpdate(BaseModel):
    project_description: Optional[str] = None
    impact_statement: Optional[str] = None
    problem_statement: Optional[str] = None
    implementation_plan: Optional[str] = None
    budget_justification: Optional[str] = None
    status: Optional[str] = None
    compliance_warnings: Optional[Any] = None

class ApplicationResponse(ApplicationBase):
    id: str
    organization_id: str
    created_at: datetime
    updated_at: Optional[datetime] = None

class Token(BaseModel):
    access_token: str
    token_type: str

class TokenData(BaseModel):
    email: Optional[str] = None

class NSFAwardBase(BaseModel):
    title: str
    abstract: str
    agency: str = "NSF"
    institution: str
    principal_investigator: str
    award_amount: str
    award_year: str
    program: str

class NSFAwardResponse(NSFAwardBase):
    id: str
    created_at: datetime

class ResearchInsights(BaseModel):
    average_funding_amount: float
    number_of_awards: int
    top_institutions: List[str]
    common_research_themes: List[str]

class TrackerTaskBase(BaseModel):
    title: str
    description: Optional[str] = None
    status: str = "todo"
    due_date: Optional[datetime] = None

class TrackerTaskCreate(TrackerTaskBase):
    application_id: str

class TrackerTaskUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    status: Optional[str] = None
    due_date: Optional[datetime] = None

class TrackerTaskResponse(TrackerTaskBase):
    id: str
    application_id: str
    created_at: datetime
