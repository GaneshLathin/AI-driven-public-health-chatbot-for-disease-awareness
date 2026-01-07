import os
import json
import datetime
from google import genai
from fastapi import FastAPI, HTTPException, UploadFile, File, Form, Depends, status
from pydantic import BaseModel
from dotenv import load_dotenv
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from typing import List, Optional

import models
import auth
from database import engine, get_db

# Load environment variables
load_dotenv()

# Create tables
models.Base.metadata.create_all(bind=engine)

# Configure Gemini
api_key = os.getenv("GEMINI_API_KEY")
client = None

if not api_key:
    # We will log a warning but not crash, allowing the user to set it up later
    print("WARNING: GEMINI_API_KEY not found in .env file")
else:
    client = genai.Client(api_key=api_key)

# Initialize FastAPI
app = FastAPI(title="Public Health Chatbot API")

# Setup CORS for frontend connection
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # In production, specify the frontend domain
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Pydantic Models
class UserCreate(BaseModel):
    email: str
    password: str

class Token(BaseModel):
    access_token: str
    token_type: str

class GoogleToken(BaseModel):
    token: str

class ChatOut(BaseModel):
    id: int
    title: str
    created_at: datetime.datetime

class MessageOut(BaseModel):
    content: str
    is_user: bool
    timestamp: datetime.datetime

# System prompt
SYSTEM_PROMPT = """
You are a specialized Public Health Assistant designed ONLY to answer questions related to:
1. Diseases (symptoms, causes, treatments, prevention).
2. Public health awareness and hygiene.
3. General wellness and immunization.

STRICT GUIDELINES:
- If a user asks a question UNRELATED to public health, diseases, or medicine (e.g., coding, sports, movies, math, general chat), you must politely REFUSE to answer.
- Say something like: "I am designed only to answer questions about public health and diseases. I cannot assist with other topics."
- Do not provide code, solve math problems, or discuss entertainment.
- If a user asks about a medical emergency, advise them to contact emergency services immediately.

- Keep your responses professional, empathetic, and concise.
- LANGUAGE GUIDELINES: You must answer in the SAME language the user asks in, unless they explicitly request a specific language. If the user says 'tell me in [Language]', you MUST respond in that language.
"""

@app.get("/")
def read_root():
    return {"status": "online", "message": "Public Health Chatbot Backend is running"}

# Auth Routes
@app.post("/register", response_model=Token)
def register(user: UserCreate, db: Session = Depends(get_db)):
    db_user = db.query(models.User).filter(models.User.email == user.email).first()
    if db_user:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    hashed_password = auth.get_password_hash(user.password)
    new_user = models.User(email=user.email, hashed_password=hashed_password)
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    
    access_token = auth.create_access_token(data={"sub": new_user.email})
    return {"access_token": access_token, "token_type": "bearer"}

@app.post("/token", response_model=Token)
def login_for_access_token(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.email == form_data.username).first()
    if not user or not auth.verify_password(form_data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    access_token = auth.create_access_token(data={"sub": user.email})
    return {"access_token": access_token, "token_type": "bearer"}

@app.post("/auth/google", response_model=Token)
def google_login(token: GoogleToken, db: Session = Depends(get_db)):
    idinfo = auth.verify_google_token(token.token)
    if not idinfo:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid Google token",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    email = idinfo['email']
    user = db.query(models.User).filter(models.User.email == email).first()
    
    if not user:
        # Create user if doesn't exist. Set a random password or empty string since they use Google.
        # We need a password for the model, so let's generate a random one.
        import secrets
        random_password = secrets.token_urlsafe(32)
        hashed_password = auth.get_password_hash(random_password)
        user = models.User(email=email, hashed_password=hashed_password)
        db.add(user)
        db.commit()
        db.refresh(user)
        
    access_token = auth.create_access_token(data={"sub": user.email})
    return {"access_token": access_token, "token_type": "bearer"}

# Chat Routes
@app.get("/chats", response_model=List[ChatOut])
def get_user_chats(current_user: models.User = Depends(auth.get_current_user), db: Session = Depends(get_db)):
    # Return most recent first
    return db.query(models.Chat).filter(models.Chat.user_id == current_user.id).order_by(models.Chat.created_at.desc()).all()

@app.get("/chats/{chat_id}", response_model=List[MessageOut])
def get_chat_history(chat_id: int, current_user: models.User = Depends(auth.get_current_user), db: Session = Depends(get_db)):
    chat = db.query(models.Chat).filter(models.Chat.id == chat_id, models.Chat.user_id == current_user.id).first()
    if not chat:
        raise HTTPException(status_code=404, detail="Chat not found")
    return chat.messages

@app.post("/chat")
async def chat_endpoint(
    message: str = Form(...), 
    file: UploadFile = File(None),
    chat_id: Optional[int] = Form(None),
    history: Optional[str] = Form(None),
    current_user: Optional[models.User] = Depends(auth.get_current_user_optional),
    db: Session = Depends(get_db)
):
    if not client:
         raise HTTPException(status_code=500, detail="API Key not configured on server")

    bot_response_text = ""
    response_chat_id = None
    response_chat_title = None

    # Common: Add file if exists (for prompt construction later if needed, but Gemini Part needs to be in order)
    # We will build prompt_parts differently for Guest vs Auth
    
    prompt_parts = [SYSTEM_PROMPT]

    if current_user:
        # --- AUTHENTICATED FLOW (Save to DB) ---
        
        # 1. Handle Chat Session
        chat = None
        if chat_id:
            chat = db.query(models.Chat).filter(models.Chat.id == chat_id, models.Chat.user_id == current_user.id).first()
            if not chat:
                raise HTTPException(status_code=404, detail="Chat not found")
        else:
            # Create new chat
            title = message[:30] + "..." if len(message) > 30 else message
            chat = models.Chat(user_id=current_user.id, title=title)
            db.add(chat)
            db.commit()
            db.refresh(chat)
        
        response_chat_id = chat.id
        response_chat_title = chat.title

        # 2. Save User Message
        user_msg = models.Message(chat_id=chat.id, content=message, is_user=True)
        db.add(user_msg)
        db.commit()

        # 3. Build Context (System + History)
        # Get last 10 messages for context
        history_msgs = db.query(models.Message).filter(models.Message.chat_id == chat.id).order_by(models.Message.timestamp.asc()).limit(10).all()
        
        for msg in history_msgs:
            role = "User" if msg.is_user else "Assistant"
            prompt_parts.append(f"\n{role}: {msg.content}")

    else:
        # --- GUEST FLOW (No DB) ---
        
        # 1. Build Context from History
        if history:
            try:
                history_list = json.loads(history)
                # Take last 10 messages to match auth flow and avoid token limits
                for msg in history_list[-10:]:
                    role = "User" if msg.get("isUser") else "Assistant"
                    content = msg.get("text", "")
                    prompt_parts.append(f"\n{role}: {content}")
            except Exception as e:
                print(f"Error parsing history: {e}")
        
        # 2. Add Current Message
        prompt_parts.append(f"\nUser: {message}")

    # --- COMMON GEMINI CALL ---
    
    # If file exists, add it (Multimodal)
    if file:
        content_bytes = await file.read()
        from google.genai import types
        image_part = types.Part.from_bytes(data=content_bytes, mime_type=file.content_type)
        prompt_parts.append(image_part)
        
    prompt_parts.append("\nAssistant:")

    try:
        response = client.models.generate_content(
            model="gemini-3-flash-preview", 
            contents=prompt_parts
        )
        
        bot_response_text = response.text
        
        # If Auth, save bot response
        if current_user and response_chat_id:
            bot_msg = models.Message(chat_id=response_chat_id, content=bot_response_text, is_user=False)
            db.add(bot_msg)
            db.commit()

        return {
            "response": bot_response_text,
            "chat_id": response_chat_id,
            "chat_title": response_chat_title
        }

    except Exception as e:
        print(f"Error calling Gemini: {e}")
        error_msg = str(e)
        if "429" in error_msg or "RESOURCE_EXHAUSTED" in error_msg:
             raise HTTPException(status_code=429, detail="I'm receiving too many requests right now. Please try again in a minute.")
        raise HTTPException(status_code=500, detail="An error occurred while communicating with the AI.")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
