# AI-Driven Public Health Chatbot

An intelligent public health assistant that provides information on diseases, hygiene, and general wellness. Features an AI-powered chatbot with multilingual support, guest access, and Google authentication.

## Features

- **AI Chatbot**: Powered by Google Gemini to answer public health queries.
- **Multilingual Support**: Automatically replies in the user's requested language.
- **Guest Mode**: Use the chatbot without logging in (history is transient).
- **User Accounts**: Sign up/Login to save chat history.
- **Google Auth**: One-click sign-in with Google.
- **Voice Input**: Speech-to-text support for queries.
- **Image Analysis**: Upload images for the AI to analyze (e.g., medical reports or symptoms - *consult a doctor for real advice*).

## Prerequisites

- **Python** (3.9+)
- **Node.js** (18+)
- **MySQL Server**
- **Google Gemini API Key**
- **Google OAuth Client ID**

## Setup Instructions

### 1. Database Setup

1. Make sure MySQL is running.
2. Create a database named `healthbot` (or whatever you prefer, update connection string accordingly).
   ```sql
   CREATE DATABASE healthbot;
   ```

### 2. Backend Setup

1. Navigate to the `backend` directory:
   ```bash
   cd backend
   ```
2. Create a virtual environment (optional but recommended):
   ```bash
   python -m venv venv
   # Windows
   venv\Scripts\activate
   # Mac/Linux
   source venv/bin/activate
   ```
3. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
4. Configure Environment Variables:
   - Rename `.env.example` to `.env`.
   - Update the values:
     ```ini
     # Database URL (mysql+pymysql://user:password@host/db_name)
     DATABASE_URL=mysql+pymysql://root:yourpassword@localhost/healthbot

     # Security
     SECRET_KEY=your_super_secret_key_change_this

     # Google Gemini API
     GEMINI_API_KEY=your_gemini_api_key
     ```
   - **Note**: For Google Auth to work on backend validation, ensure you have the correct logic in `auth.py` or `.env` if variable is extracted. Currently `GOOGLE_CLIENT_ID` is defined in `auth.py`.

5. Run the server:
   ```bash
   python main.py
   ```
   The backend runs on `http://localhost:8000`.

### 3. Frontend Setup

1. Navigate to the `frontend` directory:
   ```bash
   cd frontend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Update Google Client ID:
   - Open `src/main.jsx`.
   - Replace the `clientId` in `GoogleOAuthProvider` with your own if needed.
4. Run the development server:
   ```bash
   npm run dev
   ```
   The frontend usually runs on `http://localhost:5173`.

## Running the Project

1. Start the Backend: `python main.py` in `/backend`.
2. Start the Frontend: `npm run dev` in `/frontend`.
3. Open your browser to the frontend URL.

## Troubleshooting

- **404 on Google Login**: Ensure backend is running and `/api/auth/google` endpoint exists. Restart backend if code changed.
- **Database Connection Error**: Check your MySQL credentials in `.env`.
- **CORS Errors**: Check `main.py` CORS configuration if accessing from a different domain/port.
