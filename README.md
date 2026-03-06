# SahaySetu MVP

SahaySetu is an **AI-powered grant application assistant** designed to help startups, nonprofits, and researchers discover grants, generate proposals, and automate application preparation.

## Architecture Highlights
- **Frontend**: Next.js 14 (App Router) with TailwindCSS and TypeScript for a clean, rich aesthetic.
- **Backend**: FastAPI (Python) for robust API delivery.
- **Database**: PostgreSQL for relational data (Users, Organizations, Applications, Grants).
- **Vector DB**: ChromaDB for RAG (Retrieval-Augmented Generation) on Organization Knowledge.
- **AI Layer**: LangChain with OpenAI/Claude integrations for semantic matching, generation, and compliance checks.
- **Automation**: Playwright headless execution script to simulate automated grant form filling.

## Features Implemented
1. **User Authentication**: JWT-based secure signup/login flow.
2. **Organization Knowledge Base**: Store and retrieve mission, bios, and past projects into ChromaDB vector store.
3. **Grant Discovery Agent**: Matches retrieved grants to the org profile using semantic scoring.
4. **Narrative Generation Agent**: Autocompletes 5 sections (Description, Impact, Problem, Implementation, Budget) using context from your Knowledge Base via LangChain agents.
5. **Eligibility & Compliance Agent**: Acts as an automated check before submission.
6. **Auto-Fill Engine**: Simulated Playwright web automation script triggered during submission.

## Setup Instructions

### 1. Requirements
Ensure you have the following installed:
- Node.js (v18+)
- Python (3.10+)
- Docker & Docker Compose
- API Key from OpenAI (`OPENAI_API_KEY`) or Anthropic (`ANTHROPIC_API_KEY`).

### 2. Environment Variables
In the `backend/` directory, create a `.env` file:
```env
OPENAI_API_KEY=your-api-key-here
SECRET_KEY=your-secret-jwt-key
POSTGRES_USER=user
POSTGRES_PASSWORD=password
POSTGRES_DB=sahay_setu
POSTGRES_HOST=localhost
POSTGRES_PORT=5432
CHROMA_HOST=localhost
CHROMA_PORT=8000
```
> Note: If no API key is provided, the agents will safely fall back to "mock" generation strings so you can still test the UI flow.

### 3. Start Database Infrastructure
From the project root `d:\Desktop\HackForge`:
```bash
docker-compose up -d
```
This runs PostgreSQL on port 5432 and ChromaDB on port 8000.

### 4. Start the Backend API
```bash
cd backend
python -m venv venv
venv\Scripts\activate   # On Windows
pip install -r requirements.txt
playwright install chromium
uvicorn main:app --reload
```
The API will run at `http://localhost:8000`. You can view Swagger Docs at `http://localhost:8000/docs`.

### 5. Start the Frontend Application
```bash
cd frontend
npm install
npm run dev
```
The Web UI will be at `http://localhost:3000`.

## Testing the End-to-End Flow
1. Go to `http://localhost:3000/auth` and Sign Up.
2. Complete the **Organization Profile** (this ingests text into ChromaDB).
3. Visit **Find Grants** and click "Generate Proposal" on the first recommended grant.
4. Go to **Applications** and open the new draft to review the AI-generated Narrative.
5. Click **Submit** to trigger the final Compliance check and Playwright Automation.
