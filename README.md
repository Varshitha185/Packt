# PACKT — Postcard to Reality

PACKT is a full-stack group travel planning and shared expense management application built with React, Vite, Node.js, Express, MongoDB Atlas, Mongoose, JWT authentication, and Google Gemini AI (Scout).

## Project Structure

- `backend/` — Express REST API, Mongoose models (`User`, `Trip`, `Expense`, `Invitation`), JWT auth middleware, and Scout AI service (`GeminiService.js`)
- `frontend/` — React + Vite single-page application (`LandingPage`, `Login`, `Signup`, `Dashboard`, `TripDetails`)

## Environment Setup

1. **Backend (`backend/.env`)**: Copy `backend/.env.example` to `backend/.env` and fill in:
   ```
   PORT=5000
   MONGO_URI=your_mongodb_atlas_connection_string
   JWT_SECRET=your_super_secret_jwt_key
   GEMINI_API_KEY=your_google_gemini_api_key
   CLIENT_URL=http://localhost:5173
   ```

2. **Frontend (`frontend/.env`)** *(optional)*: Copy `frontend/.env.example` to `frontend/.env`:
   ```
   VITE_API_URL=http://localhost:5000/api
   VITE_UNSPLASH_KEY=your_unsplash_access_key
   ```
   *(If `VITE_UNSPLASH_KEY` is omitted, PACKT automatically uses bundled travel photography.)*

## Running Locally

### Backend
```bash
cd backend
npm install
npm start
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```

### Running Backend Verification Tests
```bash
cd backend
npm test
```
