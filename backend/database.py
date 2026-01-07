from sqlalchemy import create_engine
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker
import os
from dotenv import load_dotenv
import urllib.parse

load_dotenv()

# User provided credentials
# User: root
# Pass: Ganesh@2006
# DB: medvaultdb

# URL encode the password to handle special characters like '@'
password = urllib.parse.quote_plus("Ganesh@2006")
default_db_url = f"mysql+pymysql://root:{password}@localhost/healthbot"

SQLALCHEMY_DATABASE_URL = os.getenv("DATABASE_URL", default_db_url)

engine = create_engine(
    SQLALCHEMY_DATABASE_URL
)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
