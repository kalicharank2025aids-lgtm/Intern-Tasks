# PulseWorks AI

A full-stack team task workspace inspired by the supplied dashboard reference. React and Vite power the responsive interface; Express, MongoDB, and Socket.IO provide the API, persistence, and real-time updates.

## What works

- Register and log in with bcrypt-hashed passwords and an HttpOnly JWT cookie. The first registered account becomes the workspace admin; later accounts are members.
- Backend-enforced admin/member permissions for task visibility, assignment, editing, deletion, and user management.
- Task create, view, update, delete, status, priority, due date, title search, filters, and sorting.
- Dashboard totals and recent workspace activity.
- Authenticated task analytics for workspace totals and status counts.
- PDF/image task attachments (PDF, JPG, PNG, or WebP, up to 5 MB). Local disk storage works out of the box; Cloudinary can be configured for cloud storage.
- Gemini task summaries. The API key is read by the backend only.
- Private, real-time teammate messages and live activity notifications over authenticated Socket.IO connections.
- Helmet, CORS allow-listing, login/AI rate limits, request validation, centralized errors, and Winston logs.

## Project layout

```text
Pulseworks/
├── backend/
│   ├── package.json      # API dependencies and scripts
│   ├── config/          # Gemini, Cloudinary, and Winston configuration
│   ├── middleware/      # Authentication, upload limits, request logging
│   ├── models/          # User, Task, Activity, and DirectMessage schemas
│   ├── routes/          # Auth, tasks, people, activity, chat, and AI APIs
│   ├── sockets/         # Authenticated Socket.IO events
│   ├── utils/
│   └── Server.js
└── frontend/
    ├── package.json     # React/Vite dependencies and scripts
    ├── index.html
    └── src/
        ├── components/
        ├── context/
        ├── pages/
        ├── services/
        ├── App.jsx
        └── App.css
```

## Run locally

1. Install Node.js 20.19+ (or 22.12+) and MongoDB. Start the MongoDB service.
2. Install dependencies in each project:

   ```sh
   cd backend
   npm install
   cd ../frontend
   npm install
   ```

3. Configure the backend environment in `backend/.env`. Set `JWT_SECRET` to a unique random value of at least 32 characters. Keep `.env` private; it is ignored by Git.
4. Optional: set `GEMINI_API_KEY` to enable task summaries. Set the three `CLOUDINARY_*` variables to store uploaded files in Cloudinary; without them, files are saved in the ignored `backend/uploads/` folder.
5. In a terminal from `backend/`, run the API:

   ```sh
   npm start
   ```

6. In another terminal from `frontend/`, run the frontend:

   ```sh
   npm run dev
   ```

7. Open the Vite URL (normally `http://localhost:5173`) and create an account. The first account is the administrator. Share the local URL with teammates so they can register as members.

The Vite development server proxies `/api` and `/socket.io` to Express on port 5000. Production builds default to the deployed PulseWorks API; set `VITE_API_URL` to override it. Vercel rewrites client-side routes, including `/login`, to the app entry point. Set the backend's `CLIENT_ORIGIN` to the frontend's exact origin.

## API tests

From `backend/`, run `npm test` to execute the Jest and Supertest API tests. The tests mock persistence, so MongoDB does not need to be running.

## Environment

| Variable | Purpose |
| --- | --- |
| `PORT` | Express and Socket.IO port (default `5000`) |
| `CLIENT_ORIGIN` | Comma-separated allowed browser origins |
| `MONGO_URI` | MongoDB connection string |
| `JWT_SECRET` | Random signing key (minimum 32 characters) |
| `GEMINI_API_KEY` | Optional server-side key for task summaries |
| `GEMINI_MODEL` | Gemini model (default `gemini-2.5-flash`) |
| `CLOUDINARY_CLOUD_NAME` | Optional Cloudinary account |
| `CLOUDINARY_API_KEY` | Optional Cloudinary account |
| `CLOUDINARY_API_SECRET` | Optional Cloudinary account |
| `LOG_LEVEL` | Winston log level (default `info`) |

## Deploy the backend to Render

The root [`render.yaml`](../render.yaml) configures the service to use `backend/` as its root, install dependencies with `npm install`, and start with `npm start`. Set `MONGO_URI` to your hosted MongoDB connection string and `CLIENT_ORIGIN` to the deployed frontend's origin in Render's environment settings. Render generates `JWT_SECRET` for the service.

## API overview

Base URL: `http://localhost:5000`

An importable Postman collection with the CRUD requests and local variables is in [`postman/PulseWorks.postman_collection.json`](./postman/PulseWorks.postman_collection.json).
In Postman, register once (or use an existing account), then run **Authentication → Log in** before any protected request. Postman stores the HttpOnly `pulseworks_token` cookie automatically; use the same `localhost` host and do not configure Bearer auth.

| Method | URL | Access |
| --- | --- | --- |
| `POST` | `/api/auth/register` | Public |
| `POST` | `/api/auth/login` | Public |
| `POST` | `/api/auth/logout` | Public |
| `GET` | `/api/auth/me` | Signed in |
| `GET`, `POST` | `/api/tasks` | Signed in |
| `GET` | `/api/analytics` | Signed in |
| `GET`, `PUT`, `DELETE` | `/api/tasks/:id` | Authorized task; delete is admin only |
| `POST`, `GET` | `/api/tasks/:id/attachment` | Authorized task |
| `GET` | `/api/users` | Admin |
| `GET` | `/api/users/teammates` | Signed in |
| `PATCH` | `/api/users/:id` | Admin |
| `GET` | `/api/activity` | Signed in |
| `GET` | `/api/messages/:userId` | Signed in conversation participant |
| `POST` | `/api/ai/tasks/:id/summary` | Signed in, authorized task |
| `GET` | `/api/health` | Public |

Socket.IO uses the authenticated session cookie. The `chat:send` event sends a private message, and `chat:message`, `activity:new`, and `notification:new` deliver live updates.

## Notes

- All application data is stored in MongoDB. Local attachment files and Winston logs are ignored by Git.
- Members see tasks assigned to them or created by them. They can update task status; administrators can manage all workspace tasks and member accounts.
- Without `GEMINI_API_KEY`, task summaries return a clear configuration error; the rest of the workspace still runs.
