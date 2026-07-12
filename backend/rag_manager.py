import io
from typing import List, Dict, Any, Optional
from pypdf import PdfReader
from langchain_core.documents import Document
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_core.vectorstores import InMemoryVectorStore
from langchain_google_genai import GoogleGenerativeAIEmbeddings, ChatGoogleGenerativeAI
from langchain_core.prompts import PromptTemplate

class RAGManager:
    def __init__(self):
        self.raw_text: Optional[str] = None
        self.file_name: Optional[str] = None
        self.documents: List[Document] = []  # LangChain Document objects
        self.chunks_data: List[Dict[str, Any]] = []  # Serializable chunk metadata
        self.vector_store: Optional[InMemoryVectorStore] = None

    def load_document(self, file_content: bytes, file_name: str) -> str:
        """Parses the uploaded document and extracts its text contents."""
        self.file_name = file_name
        self.raw_text = ""
        self.documents = []
        self.chunks_data = []
        self.vector_store = None

        if file_name.endswith(".txt") or file_name.endswith(".md"):
            # Simple text decoders
            self.raw_text = file_content.decode("utf-8", errors="ignore")
        elif file_name.endswith(".pdf"):
            # PDF text extractor using pypdf
            pdf_file = io.BytesIO(file_content)
            reader = PdfReader(pdf_file)
            extracted_pages = []
            for i, page in enumerate(reader.pages):
                page_text = page.extract_text() or ""
                extracted_pages.append(page_text)
            self.raw_text = "\n\n--- Page Break ---\n\n".join(extracted_pages)
        else:
            raise ValueError("Unsupported file format. Please upload .txt, .md, or .pdf files.")

        if not self.raw_text.strip():
            raise ValueError("The uploaded document is empty or could not be parsed.")

        return self.raw_text

    def chunk_document(self, chunk_size: int, chunk_overlap: int) -> List[Dict[str, Any]]:
        """Splits the loaded document text into chunks using LangChain's text splitter."""
        if not self.raw_text:
            raise ValueError("No document has been loaded yet.")

        # Create the text splitter
        splitter = RecursiveCharacterTextSplitter(
            chunk_size=chunk_size,
            chunk_overlap=chunk_overlap,
            length_function=len,
            add_start_index=True
        )

        # Split text into Document objects
        self.documents = splitter.create_documents(
            texts=[self.raw_text],
            metadatas=[{"source": self.file_name}]
        )

        # Build serializable list of chunks for visualization
        self.chunks_data = []
        for i, doc in enumerate(self.documents):
            # Inject chunk index into metadata
            doc.metadata["chunk_index"] = i
            
            self.chunks_data.append({
                "index": i,
                "content": doc.page_content,
                "length": len(doc.page_content),
                "start_index": doc.metadata.get("start_index", 0),
                "source": doc.metadata.get("source", "unknown")
            })

        # Clear vector store since document has been re-chunked
        self.vector_store = None
        return self.chunks_data

    def index_document(self, api_key: Optional[str] = None) -> bool:
        """Embeds the chunks using Google Gemini embeddings and indexes them in-memory."""
        if not self.documents:
            raise ValueError("No chunks have been generated yet. Please split the document first.")
        
        # Load fallback from environment if not provided by client
        import os
        key = api_key or os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY")
        if not key:
            raise ValueError("Google Gemini API Key is required for indexing (please set GEMINI_API_KEY environment variable or pass from client).")

        try:
            # Setup embeddings model
            embeddings = GoogleGenerativeAIEmbeddings(
                model="models/embedding-001",
                google_api_key=key
            )
            
            # Setup in-memory vector database
            self.vector_store = InMemoryVectorStore(embeddings)
            
            # Index documents
            self.vector_store.add_documents(self.documents)
            return True
        except Exception as e:
            raise RuntimeError(f"Failed to initialize embeddings/vector store: {str(e)}")

    def retrieve_chunks(self, query: str, top_k: int) -> List[Dict[str, Any]]:
        """Queries the vector store for similar chunks and returns them with similarity scores."""
        if not self.vector_store:
            raise ValueError("Vector store is not initialized. Please index the document first.")
        
        # InMemoryVectorStore.similarity_search_with_score returns List[Tuple[Document, float]]
        # Score is typical L2/cosine distance. In LangChain InMemoryVectorStore, it's cosine similarity (higher is better).
        results = self.vector_store.similarity_search_with_score(query, k=top_k)
        
        retrieved_data = []
        for doc, score in results:
            retrieved_data.append({
                "index": doc.metadata.get("chunk_index", -1),
                "content": doc.page_content,
                "score": float(score),
                "source": doc.metadata.get("source", "unknown")
            })
        return retrieved_data

    def chat(self, query: str, api_key: Optional[str], temperature: float, top_k: int) -> Dict[str, Any]:
        """Performs Retrieval-Augmented Generation using the vector store and Gemini API."""
        if not self.vector_store:
            raise ValueError("Vector store is not initialized. Please index the document first.")
        
        # Load fallback from environment if not provided by client
        import os
        key = api_key or os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY")
        if not key:
            raise ValueError("Google Gemini API Key is required for generation.")

        # 1. Retrieve
        retrieved = self.retrieve_chunks(query, top_k=top_k)
        
        # 2. Format Context
        context_str = "\n\n".join([
            f"[Chunk {item['index']} (Score: {item['score']:.4f})]:\n{item['content']}"
            for item in retrieved
        ])

        # Define RAG prompt template
        template = """You are an expert AI assistant that answers questions based on the provided document context.

Use ONLY the following pieces of retrieved context to answer the user's question. 
If the retrieved context does not contain the answer, say "Based on the provided document context, I cannot find the answer to this question." Do not try to make up an answer.
Be detailed, accurate, and cite the Chunk numbers you used in your answer.

Retrieved Context:
{context}

Question: {question}

Answer:"""

        prompt = PromptTemplate(
            template=template,
            input_variables=["context", "question"]
        )

        formatted_prompt = prompt.format(context=context_str, question=query)

        try:
            # 3. Generate
            llm = ChatGoogleGenerativeAI(
                model="gemini-1.5-flash",
                google_api_key=key,
                temperature=temperature
            )
            
            response = llm.invoke(formatted_prompt)
            
            return {
                "answer": response.content,
                "prompt": formatted_prompt,
                "sources": retrieved
            }
        except Exception as e:
            raise RuntimeError(f"Gemini Generation failed: {str(e)}")
