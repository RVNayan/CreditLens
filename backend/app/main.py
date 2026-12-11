from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api.upload import router as upload_router

app = FastAPI(
    title ="CreditLens",
    description="AI-powered credit report analysis",
    version="b0.1"
)

origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "https://creditlenz.netlify.app", # Change this
]

app.add_middleware(
    CORSMiddleware,
    allow_origins = origins, #5173 is the frontend server, 8000 is backend
    allow_credentials = False,
    allow_methods = ["*"],
    allow_headers=["*"]
)

app.include_router(
    upload_router,
    prefix="/api",
    tags = ["Credit Reports"]
)

@app.get("/")
def home():
    return {
        "message" : " \home API is running"
    }
    
@app.get("/health")
def health():
    return {
        "status" : "heallthy"
    }