import os
from typing import Optional
from fastapi import FastAPI, File, UploadFile, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from dotenv import load_dotenv
from .rag_manager import RAGManager

# Load environment variables from .env
load_dotenv()

app = FastAPI(
    title="RAG Document Search API",
    description="Backend API for LangChain RAG Document Search Chatbot",
    version="1.0.0"
)

# Enable CORS for local testing if running frontend separately
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize global stateful RAG manager
rag_manager = RAGManager()

# Pydantic request models
class IndexRequest(BaseModel):
    api_key: Optional[str] = Field(None, description="Google Gemini API Key")

class QueryRequest(BaseModel):
    query: str = Field(..., description="Search query")
    top_k: int = Field(4, ge=1, le=10, description="Number of chunks to retrieve")

class ChatRequest(BaseModel):
    query: str = Field(..., description="User message")
    api_key: Optional[str] = Field(None, description="Google Gemini API Key")
    temperature: float = Field(0.3, ge=0.0, le=2.0, description="LLM Temperature")
    top_k: int = Field(4, ge=1, le=10, description="Number of chunks to retrieve")

@app.post("/api/upload")
async def upload_document(
    file: UploadFile = File(...),
    chunk_size: int = Form(500, ge=100, le=5000),
    chunk_overlap: int = Form(50, ge=0, le=1000)
):
    """
    Handles uploading document, parsing its contents, and dividing it into chunks.
    This demonstrates the LOAD and SPLIT phases of the RAG pipeline.
    """
    if chunk_overlap >= chunk_size:
        raise HTTPException(
            status_code=400,
            detail="Chunk overlap cannot be greater than or equal to chunk size."
        )

    try:
        content = await file.read()
        raw_text = rag_manager.load_document(content, file.filename)
        chunks = rag_manager.chunk_document(chunk_size, chunk_overlap)
        
        return {
            "filename": file.filename,
            "text_length": len(raw_text),
            "chunks_count": len(chunks),
            "chunks": chunks
        }
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Ingestion Error: {str(e)}")

@app.post("/api/index")
async def index_document(request: IndexRequest):
    """
    Embeds split chunks and indexes them in the vector database.
    This demonstrates the EMBED and INDEX phases of the RAG pipeline.
    """
    try:
        success = rag_manager.index_document(request.api_key)
        return {
            "status": "success",
            "message": "Document successfully embedded and indexed in Vector Store."
        }
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Indexing Error: {str(e)}")

@app.post("/api/query")
async def query_vector_store(request: QueryRequest):
    """
    Queries the Vector Store for relevant context matches.
    This demonstrates the RETRIEVAL phase of the RAG pipeline.
    """
    try:
        results = rag_manager.retrieve_chunks(request.query, request.top_k)
        return {
            "query": request.query,
            "results_count": len(results),
            "results": results
        }
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Retrieval Error: {str(e)}")

@app.post("/api/chat")
async def chat_with_document(request: ChatRequest):
    """
    Runs the full RAG pipeline: Retrieve relevant chunks -> Assemble context -> Generate LLM Response.
    This demonstrates the final GENERATION stage of the RAG pipeline.
    """
    try:
        chat_response = rag_manager.chat(
            query=request.query,
            api_key=request.api_key,
            temperature=request.temperature,
            top_k=request.top_k
        )
        return chat_response
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Generation Error: {str(e)}")

@app.get("/api/config")
async def get_config():
    """Returns whether the server has the Gemini API Key configured in its environment."""
    has_key = bool(os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY"))
    return {"has_api_key": has_key}

# Ensure frontend directory exists
frontend_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "../frontend"))
os.makedirs(frontend_dir, exist_ok=True)

# Mount the static directory to serve frontend index.html, styles, and js
app.mount("/", StaticFiles(directory=frontend_dir, html=True), name="frontend")
