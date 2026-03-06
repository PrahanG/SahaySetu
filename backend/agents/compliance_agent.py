import os
from langchain_ollama import ChatOllama
from langchain_core.prompts import PromptTemplate
import json

def check_compliance(grant_criteria: str, proposal_text: str):
    """
    Check if the generated proposal meets the grant eligibility criteria.
    Returns a list of warnings or an empty list if compliant.
    """
    llm = ChatOllama(temperature=0.1, model="phi3", format="json")
    
    prompt = PromptTemplate.from_template(
        "You are a strict compliance officer for a grant foundation.\n"
        "Grant Eligibility Criteria:\n{criteria}\n\n"
        "Submitted Proposal Narrative:\n{proposal}\n\n"
        "Task: Determine if the proposal narrative clearly violates any of the stated eligibility criteria or is missing required information.\n"
        "Output JSON exactly in this format: {{\"warnings\": [\"warning 1\", \"warning 2\"]}}. If fully compliant, return an empty list."
    )
    
    chain = prompt | llm
    
    try:
        response = chain.invoke({
            "criteria": grant_criteria,
            "proposal": proposal_text
        })
        result = json.loads(response.content)
        return result.get("warnings", [])
    except Exception as e:
        print(f"Compliance check failed: {e}")
        return ["Unable to perform automated compliance check at this time."]
