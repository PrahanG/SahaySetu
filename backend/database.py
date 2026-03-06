import os
from dotenv import load_dotenv
import firebase_admin
from firebase_admin import credentials, firestore
import chromadb
from chromadb.config import Settings

load_dotenv()

# Firebase Connection
try:
    # Look for the private key JSON file in the backend root
    cred = credentials.Certificate("firebase_credentials.json")
    firebase_admin.initialize_app(cred)
    print("Firebase Admin SDK initialized successfully.")
except ValueError:
    # Avoid initializing twice if the server reloads
    pass
except Exception as e:
    print(f"Error initializing Firebase: {e}")

db_client = firestore.client()

def get_db():
    """Returns a Firestore client instance."""
    return db_client

# ChromaDB Connection (Local Persistence)
def get_chroma_client():
    # Use PersistentClient to avoid port 8000 conflict with FastAPI
    return chromadb.PersistentClient(path="./chroma_db")
