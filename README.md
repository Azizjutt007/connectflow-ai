# ConnectFlow AI — Slice 1: Auth + 1-to-1 Real-Time Chat

This is the first working slice of a larger ConnectFlow AI SaaS chat platform
(the full spec — multi-tenant workspaces, channels, calls, billing, AI
features, admin dashboard, etc. — is a multi-month build, not something any
single AI response can honestly deliver as production-ready). This slice is
fully functional, no placeholders, no mocked logic:

- Real JWT authentication (register/login/refresh/logout) with bcrypt password
  hashing and rotating, revocable refresh tokens
- Real 1-to-1 real-time chat over Socket.IO: send/edit/delete, typing
  indicators, online presence, delivered/seen receipts — all persisted to
  Postgres via Prisma
- A working React UI wired to all of the above

## Stack

- **Backend:** Node.js, Express, TypeScript, Socket.IO, Prisma, MySQL, JWT, bcrypt, Zod, Helmet, rate limiting
- **Frontend:** React, TypeScript, Vite, Tailwind CSS, Redux Toolkit, React Query, Socket.IO client, Axios

## Project structure

```
connectflow-ai/
├── backend/
│   ├── prisma/schema.prisma       # User, RefreshToken, Message models
│   └── src/
│       ├── config/                # env validation, Prisma client, logger
│       ├── controllers/           # auth, user, message
│       ├── middleware/            # auth guard, validation, error handling
│       ├── routes/
│       ├── services/              # auth + message business logic
│       ├── sockets/                # Socket.IO auth + event handlers, presence
│       ├── utils/
│       ├── app.ts
│       └── server.ts
├── frontend/
│   └── src/
│       ├── api/                   # axios client (silent refresh), auth/users/messages calls
│       ├── app/store.ts           # Redux store
│       ├── components/ui/         # Button, Input, Avatar
│       ├── features/
│       │   ├── auth/              # slice, provider, login/register pages, protected route
│       │   └── chat/              # slice, sidebar, chat window, message bubble
│       ├── hooks/                 # typed redux hooks, useChatSocket
│       ├── socket/                # socket.io-client singleton + event names
│       └── types/
└── docker-compose.yml              # local Postgres
```

## Running it locally

### 1. Database

```bash
docker compose up -d
```

This starts Postgres on `localhost:5432` with database `connectflow_ai`.

### 2. Backend

```bash
cd backend
cp .env.example .env
# edit JWT_ACCESS_SECRET, JWT_REFRESH_SECRET, COOKIE_SECRET to long random strings
npm install
npx prisma migrate dev --name init
npm run dev
```

Backend runs on `http://localhost:5000`. Health check: `GET /health`.

### 3. Frontend

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Frontend runs on `http://localhost:5173`.

### 4. Try it

Open two browser windows (or one normal + one incognito), register two
different accounts, and message between them — you'll see live delivery,
typing indicators, and read receipts.

## Notes on what's deliberately NOT in this slice

To keep this an honest, working deliverable rather than a wall of
placeholder code, this slice does not include: OAuth (Google/GitHub) login,
email verification, password reset emails, multi-tenant workspaces, roles,
channels/group chat, file/image/voice sharing, WebRTC calls, Stripe billing,
the admin analytics dashboard, or AI features. Each of those is a
substantial, separable piece of work — happy to build any of them next,
one working slice at a time, on top of this foundation.

## Security measures already in place

- Passwords hashed with bcrypt (cost factor 12)
- Access tokens are short-lived JWTs; refresh tokens are stored **hashed**
  in the database and rotated on every use (reuse of a revoked token is
  detected)
- Refresh token delivered via `httpOnly`, `sameSite=lax` cookie — never
  exposed to JS
- Access token kept in memory on the client (not localStorage) to reduce
  XSS token-theft surface
- Socket.IO connections are authenticated at the handshake via the same JWT
- Helmet, CORS allowlist, rate limiting (stricter on auth routes), Zod
  input validation on every mutating endpoint
