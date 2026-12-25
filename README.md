# PACKT — Postcard to Reality

**Turn your travel ideas into shared adventures.**

PACKT is a full-stack group travel planning and expense management application that helps people plan trips, collaborate with friends, generate AI-powered itineraries, and keep track of shared expenses — all in one place.

**Live Demo:** https://packt-neon.vercel.app

**Source Code:** https://github.com/Varshitha185/Packt

---

## Overview

Planning a group trip often means juggling multiple conversations, scattered itineraries, budget calculations, and expense settlements.

PACKT brings these activities together in one platform. Users can create trips, invite friends, manage participants, generate personalized itineraries using Scout AI, and track shared expenses with automatic splitting and settlement summaries.

Whether it's a weekend getaway or a longer vacation, PACKT helps turn a saved destination into an actual travel plan.

## Features

### 1. Trip Management
- Create trips with destinations, dates, budgets, and travel preferences.
- Edit and delete trips.
- Add guest travelers without requiring them to create an account.
- Include or exclude yourself from the trip participants.
- View owned and shared trips from a centralized dashboard.
- Search and filter trips.

### 2. AI-Powered Travel Planning — Scout
- Generate personalized travel itineraries using Google Gemini AI.
- Customize plans based on destination, duration, group size, budget, and travel preferences.
- Get detailed day-wise schedules and activity recommendations.
- View suggested accommodation, transportation, food options, and budget breakdowns.
- Generate and save itineraries directly within a trip.
- Edit generated itineraries when plans change.

### 3. Group Collaboration
- Invite registered PACKT users to join trips.
- Receive invitations through a dedicated dashboard inbox.
- Accept or decline trip invitations.
- Manage trip participants.
- Share trips with registered collaborators and guest travelers.

### 4. Shared Expense Management
- Add expenses to individual trips.
- Record the expense amount and who paid.
- Choose which participants share each expense.
- View shared expense records.
- Calculate expense summaries and individual spending.
- Track who owes whom through settlement calculations.
- Delete expenses when necessary.

### 5. User Accounts and Profiles
- User registration and login.
- Secure password hashing.
- JWT-based authentication.
- Protected routes and API endpoints.
- View and update profile information.
- Add a personal travel bio and preferences.
- Persistent login sessions using stored authentication tokens.

### 6. Travel-Inspired Interface
- Responsive React-based interface.
- Destination photography and travel-themed visuals.
- Personalized dashboard.
- Interactive trip cards and navigation.
- Destination images powered by Unsplash, with bundled photography as a fallback.

---

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React, Vite, JavaScript, HTML, CSS |
| Backend | Node.js, Express.js |
| Database | MongoDB Atlas, Mongoose |
| Authentication | JWT, bcryptjs |
| AI Integration | Google Gemini API |
| Image Integration | Unsplash API |
| API Communication | REST API, Fetch |
| Deployment | Vercel, Render |
| Version Control | Git, GitHub |

## Application Architecture

PACKT follows a frontend-backend architecture.

```text
                 PACKT
                   |
          React + Vite Frontend
              (Vercel)
                   |
              REST API
                   |
          Node.js + Express
              (Render)
                   |
          MongoDB Atlas
                   |
       -----------------------
       |                     |
   Gemini AI             User, Trip,
   (Scout)                Expense &
                          Invitation
                          Data
```

## Project Structure

```text
Packt/
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── styles/
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── index.html
│   ├── package.json
│   └── .env
│
├── backend/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── services/
│   ├── tests/
│   ├── utils/
│   ├── server.js
│   ├── package.json
│   └── .env
│
└── README.md
```

## Getting Started

### Prerequisites

- Node.js and npm
- MongoDB Atlas account
- Google Gemini API key
- Unsplash API key (optional)

### 1. Clone the Repository

```bash
git clone https://github.com/Varshitha185/Packt.git
cd Packt
```

### 2. Configure the Backend

Navigate to the backend directory:

```bash
cd backend
npm install
```

Create a `.env` file inside the `backend` directory:

```env
PORT=5000
MONGO_URI=your_mongodb_atlas_connection_string
JWT_SECRET=your_secure_jwt_secret
GEMINI_API_KEY=your_google_gemini_api_key
CLIENT_URL=http://localhost:5173
```

### 3. Configure the Frontend

Open another terminal and navigate to the frontend directory:

```bash
cd frontend
npm install
```

Create a `.env` file inside the `frontend` directory:

```env
VITE_API_URL=http://localhost:5000/api
VITE_UNSPLASH_KEY=your_unsplash_access_key
```

The Unsplash API key is optional. If it is not configured, PACKT automatically uses its bundled travel photography.

### 4. Run the Application

**Start the backend:**

```bash
cd backend
npm start
```

The backend runs at:

```text
http://localhost:5000
```

**Start the frontend in another terminal:**

```bash
cd frontend
npm run dev
```

The frontend runs at:

```text
http://localhost:5173
```

Open the frontend URL in your browser to use PACKT.

### 5. Run Backend Tests

The backend includes verification tests for application functionality.

```bash
cd backend
npm test
```

---

## Deployment

PACKT is deployed using:

- **Frontend:** Vercel
- **Backend:** Render
- **Database:** MongoDB Atlas

Live application:

https://packt-neon.vercel.app

For production configuration:

- Set `VITE_API_URL` to the deployed backend API URL.
- Set `MONGO_URI` and `JWT_SECRET` in the backend environment.
- Set `GEMINI_API_KEY` to enable Scout AI.
- Set `CLIENT_URL` to the deployed frontend origin.

Never expose API keys, database credentials, or JWT secrets in the frontend or public repository.

---

## Future Enhancements

- Real-time collaborative itinerary editing.
- Interactive maps and route visualization.
- Improved expense settlement and payment integration.
- Collaborative trip activity updates.
- More advanced AI-powered recommendations.
- Mobile-friendly travel companion experience.

---

## Acknowledgements

- Google Gemini for AI-powered itinerary generation.
- Unsplash for travel photography.
- MongoDB Atlas for cloud database hosting.
- Vercel and Render for application deployment.

---

**PACKT — From saved places to shared memories.**
