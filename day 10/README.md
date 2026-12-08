# PulseWorks

PulseWorks is a full-stack AI task collaboration workspace built with React, Express, MongoDB, Socket.IO, Cloudinary, and a Gemini-compatible AI API.

## Features
- JWT cookie authentication and role-based authorization
- Admin/member accounts, account activation, and role management
- Task creation, assignment, filtering, status, priority, and due dates
- Task attachments through Cloudinary
- AI task summaries
- Real-time notifications and team chat
- Responsive dashboard and task workspace
- Rate limiting, security headers, validation, and server logging

## Run locally

### Backend
```powershell
cd backend
Copy-Item .env.example .env
npm install
npm run dev
```
Configure MongoDB and optional Cloudinary/Gemini credentials in `backend/.env`.

### Frontend
```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. The backend uses `http://localhost:5000`.

The first registered account becomes the administrator.
