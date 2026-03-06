import os
from database import get_chroma_client
from langchain_chroma import Chroma
from langchain_ollama import OllamaEmbeddings

# Use Ollama locally with the phi3 model
embeddings = OllamaEmbeddings(model="phi3")

def get_vectorstore(org_id: int):
    # Each org gets its own collection
    collection_name = f"org_{org_id}_knowledge"
    client = get_chroma_client()
    return Chroma(
        client=client,
        collection_name=collection_name,
        embedding_function=embeddings
    )

def ingest_organization_profile(org):
    """Ingest organization details into ChromaDB."""
    vectorstore = get_vectorstore(org.id)
    
    # Create documents from org profile
    texts = []
    metadatas = []
    
    if org.mission:
        texts.append(f"Mission Statement: {org.mission}")
        metadatas.append({"source": "mission", "org_id": org.id})
    if org.sector:
        texts.append(f"Sector: {org.sector}")
        metadatas.append({"source": "sector", "org_id": org.id})
    if org.team_information:
        texts.append(f"Team Information: {org.team_information}")
        metadatas.append({"source": "team", "org_id": org.id})
    if org.past_projects:
        texts.append(f"Past Projects: {org.past_projects}")
        metadatas.append({"source": "projects", "org_id": org.id})
        
    if texts:
        # Clear existing to avoid duplicates on update (simple MVP approach)
        try:
            client = get_chroma_client()
            client.delete_collection(f"org_{org.id}_knowledge")
        except Exception:
            pass
            
        vectorstore = get_vectorstore(org.id)
        vectorstore.add_texts(texts=texts, metadatas=metadatas)
        return True
    return False

def query_knowledge_base(org_id: int, query: str, k: int = 3):
    """Retrieve relevant info for drafting."""
    try:
        vectorstore = get_vectorstore(org_id)
        docs = vectorstore.similarity_search(query, k=k)
        return [doc.page_content for doc in docs]
    except Exception:
        return []
