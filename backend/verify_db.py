from sqlalchemy.orm import Session
from database import SessionLocal, engine
import models

# Ensure tables exist
models.Base.metadata.create_all(bind=engine)

def check_db():
    db: Session = SessionLocal()
    try:
        user_count = db.query(models.User).count()
        chat_count = db.query(models.Chat).count()
        msg_count = db.query(models.Message).count()
        
        print(f"Users: {user_count}")
        print(f"Chats: {chat_count}")
        print(f"Messages: {msg_count}")
        
        if chat_count > 0:
            last_chat = db.query(models.Chat).order_by(models.Chat.id.desc()).first()
            print(f"Last Chat ID: {last_chat.id}, Title: {last_chat.title}, UserID: {last_chat.user_id}")
            messages = db.query(models.Message).filter(models.Message.chat_id == last_chat.id).all()
            print(f"Messages in last chat: {len(messages)}")
            for m in messages:
                print(f" - [{'User' if m.is_user else 'Bot'}]: {m.content[:20]}...")
            
    finally:
        db.close()

if __name__ == "__main__":
    check_db()
