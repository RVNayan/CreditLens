from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api.upload import router as upload_router

app = FastAPI(
    title ="Test",
    description="NA",
    version="0.0"
)



app.add_middleware(
    CORSMiddleware,
    allow_origins = ["http://localhost:5173"], #5173 is the frontend server, 8000 is backend
    allow_credentials = True,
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