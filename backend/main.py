from fastapi import FastAPI, UploadFile, File, HTTPException  # type: ignore[import]
from fastapi.middleware.cors import CORSMiddleware  # type: ignore[import]
from pydantic import BaseModel
import os
from dotenv import load_dotenv

# LangChain Imports
from langchain_groq import ChatGroq # type: ignore[import]
from langchain_huggingface import HuggingFaceEmbeddings # type: ignore[import]
from langchain_chroma import Chroma # type: ignore[import]
from langchain_core.prompts import PromptTemplate # type: ignore[import]
from langchain_text_splitters import RecursiveCharacterTextSplitter # type: ignore[import]
import PyPDF2 # type: ignore[import]
from langchain_core.documents import Document # type: ignore[import]

load_dotenv()

app = FastAPI(title="Enterprise RAG API", description="API for Enterprise RAG", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

#System Initialization
llm = ChatGroq(
    model="llama-3.1-8b-instant",
    api_key=os.getenv("GROQ_API"),
    temperature=0.2,
)

# Initialize Local Embeddings (Free, runs on your CPU, no rate limits)
embeddings = HuggingFaceEmbeddings(model_name="all-MiniLM-L6-v2")

# Initialize Vector Database (Stores the PDF data locally)
DB_DIR = "./chroma_db"
vector_store = Chroma(persist_directory=DB_DIR, embedding_function=embeddings)

#Data Model for API
class ChatRequest(BaseModel):
    question: str

#API ENDPOINTS

@app.post("/upload")
async def upload_pdf(file: UploadFile = File(...)):
    """Extracts text from a PDF, chunks it, and saves it to the database."""
    try:
        # 1. Read PDF
        pdf_reader = PyPDF2.PdfReader(file.file)
        raw_text = ""
        for page in pdf_reader.pages:
            raw_text += page.extract_text() + "\n"
        
        #2. Chunk the text
        text_splitter = RecursiveCharacterTextSplitter(chunk_size=1000, chunk_overlap=200)
        chunks = text_splitter.split_text(raw_text)

        # ===== CHANGE 1: Save chunks to vector store and return success response =====
        
        docs = [Document(page_content=chunk) for chunk in chunks]
        vector_store.add_documents(docs)
        return {"message": f"PDF uploaded successfully! {len(chunks)} chunks stored."}
        # ===== END CHANGE 1 =====

    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Error processing PDF: {str(e)}")
    
@app.post("/chat")
async def chat_with_docs(request: ChatRequest):
    """Searches the database for the answer and uses Groq to formulate it."""

    search_results = vector_store.similarity_search(request.question,k=3)

    if not search_results:
        return {"answer": "Please upload a document first. "}
    
    context_text = "\n\n".join([doc.page_content for doc in search_results])

    prompt_template = """
    You are an intelligent AI assistant. Use ONLY the following pieces of retrieved context to answer the question. 
    If you don't know the answer based on the context, just say "I don't know". Do not make up information.

    Context:
    {context}

    Question: {question}

    Answer cleanly and directly:
    """

    prompt = PromptTemplate.from_template(prompt_template)

    #Geneate the answer using Groq
    chain = prompt | llm

    response = chain.invoke({
        "context": context_text,
        "question": request.question
    })

    # Extract text content from the LangChain response object.
    if isinstance(response, str):
        answer_text = response.strip()
    elif hasattr(response, "content"):
        answer_text = str(response.content).strip()
    elif hasattr(response, "text"):
        answer_text = str(response.text).strip()
    else:
        answer_text = str(response).strip()

    return {"answer": answer_text}


@app.get("/")
async def root():
    return {"status": "ok", "message": "Enterprise RAG API is running"}

   