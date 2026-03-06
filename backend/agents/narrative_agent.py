import os
from langchain_ollama import ChatOllama
from langchain_core.prompts import PromptTemplate
from agents.knowledge_base import query_knowledge_base

def generate_application_content(org_id: int, grant: dict):
    """
    Generate proposal drafts using RAG from Organization knowledge base.
    """
    # 1. Retrieve knowledge
    context_items = query_knowledge_base(org_id, f"{grant.get('title', '')} {grant.get('description', '')}", k=5)
    context_text = "\n\n".join(context_items) if context_items else "No specific organization knowledge provided."
    
    # 2. Retrieve NSF examples via RAG for training/examples
    nsf_context = "No specific NSF examples found."
    try:
        from agents.knowledge_base import get_chroma_client
        from langchain_chroma import Chroma
        from langchain_ollama import OllamaEmbeddings
        client = get_chroma_client()
        embeddings = OllamaEmbeddings(model="phi3")
        vectorstore = Chroma(client=client, collection_name="nsf_awards_knowledge", embedding_function=embeddings)
        nsf_docs = vectorstore.similarity_search(f"{grant.get('title', '')} {grant.get('description', '')}", k=2)
        if nsf_docs:
            nsf_context = "\n\n---\n\n".join([doc.page_content for doc in nsf_docs])
    except Exception as e:
        print(f"Error retrieving NSF examples from Chroma: {e}")
    
    # 3. Initialize Local Ollama LLM (phi3)
    llm = ChatOllama(temperature=0.7, model="phi3")
    
    # 4. Generate Sections
    results = {}
    sections = [
        ("problem_statement", "Describe the problem the organization is solving in the context of the grant."),
        ("project_description", "Describe the project being proposed to solve the problem."),
        ("impact_statement", "Describe the measurable impact this project will have."),
        ("implementation_plan", "Provide a high level timeline and plan."),
        ("budget_justification", "Provide a brief narrative justification for the funding.")
    ]
    
    for section_key, section_desc in sections:
        prompt = PromptTemplate.from_template(
            "You are an expert grant writer.\n"
            "Grant Opportunity:\nTitle: {grant_title}\nDescription: {grant_desc}\nCriteria: {grant_criteria}\n\n"
            "Organization Knowledge Base:\n{context}\n\n"
            "Reference Successful Grants (Use these as stylistic/structural examples):\n{nsf_examples}\n\n"
            "Task: Write the {section} section for the grant proposal. {instruction}\n"
            "Keep it professional, compelling, and under 300 words. Respond with ONLY the generated text."
        )
        
        chain = prompt | llm
        
        try:
            response = chain.invoke({
                "grant_title": grant.get('title', ''),
                "grant_desc": grant.get('description', ''),
                "grant_criteria": grant.get('eligibility_criteria', ''),
                "context": context_text,
                "nsf_examples": nsf_context,
                "section": section_key.replace('_', ' ').title(),
                "instruction": section_desc
            })
            results[section_key] = response.content.strip()
        except Exception as e:
            print(f"LLM Generation failed for {section_key}: {e}")
            results[section_key] = ""
            
    return results
