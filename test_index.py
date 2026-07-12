import os
from dotenv import load_dotenv
load_dotenv()

from backend.rag_manager import RAGManager

def test_rag_index():
    print("=== Testing RAG Indexing ===")
    key = os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY")
    print(f"Loaded API Key: {key[:8]}...{key[-4:] if key else ''}" if key else "No API Key loaded")
    
    rag = RAGManager()
    
    # 1. Load mock document
    text = "LangChain RAG document content. Let's verify if the index method works."
    rag.load_document(text.encode('utf-8'), "test.txt")
    
    # 2. Split document
    rag.split_document(chunk_size=100, chunk_overlap=10)
    print(f"Split document into {len(rag.documents)} chunks.")
    
    # 3. Index document
    try:
        success = rag.index_document()
        print(f"Indexing success status: {success}")
    except Exception as e:
        import traceback
        print("\n--- Traceback ---")
        traceback.print_exc()

if __name__ == "__main__":
    test_rag_index()
