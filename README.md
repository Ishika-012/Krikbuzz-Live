# Krikbuzz Live

A real-time, mobile-first cricket match centre built for live ball-by-ball updates, reconnect-safe WebSocket catch-up, over-by-over predictions, live leaderboard, moderated fan chat, and grounded AI commentary & Q&A.

## Features

- **Auth & Roles (M1):** Signup and login with `bcryptjs` password hashing, JWT Bearer auth (plus HTTP-only cookie), strong signup password validation (8+ chars, 1 uppercase, 1 digit, 1 special char), and server-enforced `fan` / `admin` roles.
- **Live Match Feed & Simulator (M2):** Always-live 20-over `demo` match (`IND vs AUS`, 1 ball every 2.5s, looping forever) stored with strictly increasing per-match `seq` numbers. Accurate ball-by-ball scoreboard (`runs`, `wickets`, legal-ball `overs`, `runRate`), strike rotation, and self-healing `lastSeq` sync on server restart.
- **Realtime WebSocket Hub (M3):** Single `/ws?matchId=<id>&since=<seq>` endpoint handling ball fan-out, live chat, AI commentary updates, and simulator status. Reconnecting clients send their last `seq`, get buffered during the DB replay query, receive every missed ball in exact ascending order with deduplication, and visibly catch up on the UI.
- **Predictions & Leaderboard (M4):** Before an over begins, fans predict its run bucket (`0-5`, `6-10`, `11+`). Locked server-side once the over starts, unique per fan per over (per loop), auto-scored on the 6th legal ball (`10` exact / `3` adjacent / `0` otherwise), feeding a live ranked leaderboard with podium medals.
- **Moderated Fan Chat (M5):** Real-time per-match chat stored in its own `chatmessages` collection, protected by a per-user sliding-window rate limit (**5 messages / 10 seconds** → HTTP `429`) and **Gemini AI moderation** blocking slurs, hate speech, bullying, harassment, threats, vulgar/double-meaning content, profanity, and spam (HTTP `422`).
- **Grounded AI Features (M6):**
  - **AI Commentary:** Non-blocking, fire-and-forget 1-line commentary (max 10 words, simple English) generated strictly from that ball's data via `GEMINI_COMMENTARY_API`, with a 60s `429` cooldown and clean fallback line so the live feed never blocks or flickers.
  - **Ask the Match:** Answers questions strictly from pre-computed MongoDB match stats (batters, bowlers, over summaries, last ball, last wicket, totals) via `GEMINI_API`, refusing out-of-scope questions (weather, venue, career stats) and falling back to deterministic local stats on rate limits.
- **Admin Controls:** Strict `admin`-only endpoints for manual ball simulation (`POST /api/matches/:id/simulate`) plus Pause / Resume / Status controls.
- **Mobile-First UI (M7):** Responsive React + Vite + Tailwind CSS light-mode interface with loading, empty, and error states, `aria-*` roles/labels, and keyboard-friendly forms.

---

## Tech Stack

- **Frontend:** React 19, Vite, Tailwind CSS v4, React Router, Lucide Icons (`krikbuzz-frontend/`)
- **Backend:** Node.js, Express 5, `ws` (native WebSockets), MongoDB + Mongoose, Zod, JWT, `bcryptjs` (`backend/`)
- **AI:** Google Gemini REST API (`gemini-3.5-flash-lite`)

---

## Project Structure

```text
krikbuzz/
├── backend/
│   ├── .env.example
│   └── src/
│       ├── app.js
│       ├── server.js
│       ├── config/database.js
│       ├── constants/          # roles.js, prediction-buckets.js, teams.js
│       ├── middleware/         # authenticate.js, authorize-role.js, validate.js
│       ├── modules/
│       │   ├── ask/            # Grounded Q&A (/ask)
│       │   ├── auth/           # Signup, login, User model
│       │   ├── balls/          # Ball model & replay query
│       │   ├── chat/           # Chat model, 5/10s rate limit, Gemini moderation
│       │   ├── commentary/     # Non-blocking AI commentary + fallback
│       │   ├── leaderboard/    # MongoDB aggregation ranking
│       │   ├── matches/        # Matches list, balls, admin simulate/pause/resume
│       │   └── predictions/    # Next-over locking & server-side scoring
│       ├── simulator/          # ball-simulator.js, service, scheduler
│       ├── utils/              # jwt.js, gemini.js
│       └── websocket/          # websocket.server.js
└── krikbuzz-frontend/
    └── src/
        ├── api/                # client.js, auth.js, matches.js
        ├── components/         # ScoreboardCard, CommentaryFeed, PredictPanel,
        │                       # QuickPredictStrip, LeaderboardPanel, ChatPanel,
        │                       # AskMatchPanel, Navbar, BallBadge, AuthLayout
        ├── context/            # AuthContext.jsx
        ├── hooks/              # useMatchSocket.js
        └── pages/              # Home.jsx, MatchDetailPage.jsx, LoginPage.jsx, SignupPage.jsx
```

---

## Environment Variables

Copy `backend/.env.example` to `backend/.env` and fill in your values:

```env
# Server
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173

# Database
MONGO_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/krikbuzz

# Auth / JWT
JWT_SECRET=your_super_secret_jwt_key_here
JWT_EXPIRES_IN=7d

# Match Simulator (optional)
DEMO_MAX_OVERS=20

# Gemini AI
GEMINI_API=your_gemini_api_key_here
# Optional separate key for ball-by-ball commentary
GEMINI_COMMENTARY_API=your_second_gemini_api_key_here
```

---

## Local Setup

### 1. Start the Backend
```powershell
cd backend
npm install
npm run dev
```
Runs at `http://localhost:5000` (WebSocket at `ws://localhost:5000/ws`).

### 2. Start the Frontend
```powershell
cd krikbuzz-frontend
npm install
npm run dev
```
Runs at `http://localhost:5173` (Vite proxies `/api` and `/ws` to `http://localhost:5000`).

---

## API & WebSocket Contract

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Returns `{ "status": "ok" }` |
| `POST` | `/api/auth/signup` | Public | `{ name, email, password }` → `{ token, user }` |
| `POST` | `/api/auth/login` | Public | `{ email, password }` → `{ token, user }` |
| `GET` | `/api/matches` | Public | Lists live matches |
| `GET` | `/api/matches/:id/balls?since=<seq>` | Public | Returns `{ balls: [...] }` after `seq` |
| `POST` | `/api/matches/:id/predictions` | Bearer | `{ innings, over, bucket }` (`0-5`, `6-10`, `11+`) |
| `GET` | `/api/matches/:id/predictions/me` | Bearer | User's locked & scored predictions |
| `GET` | `/api/matches/:id/leaderboard` | Public | Ranked fan scores for the match |
| `GET` | `/api/matches/:id/chat?limit=50` | Public | Recent chat history (chronological) |
| `POST` | `/api/matches/:id/chat` | Bearer | `{ text }` — rate limit `429`, moderation `422` |
| `POST` | `/api/matches/:id/ask` | Public | `{ question }` → `{ answer }` |
| `POST` | `/api/matches/:id/simulate` | Admin | Bowls 1 delivery manually (`403` for `fan`) |
| `POST` | `/api/matches/:id/simulator/pause` | Admin | Pauses the auto-simulator |
| `POST` | `/api/matches/:id/simulator/resume` | Admin | Resumes the auto-simulator |
| `GET` | `/api/matches/:id/simulator/status` | Admin | Returns `{ running }` |
| `WS` | `/ws?matchId=<id>&since=<seq>` | Public | Replays missed balls in order, then streams `ball`, `chat`, `commentary`, `simulator_status` |

---

## Architecture Notes

- **How a reconnecting fan gets missed balls:** Every ball is persisted with a strictly increasing `seq`. On reconnect to `/ws?matchId=<id>&since=<lastSeq>`, the server sets `isReplaying = true` and buffers any live balls arriving during the MongoDB query. It replays missed balls (`seq > since`) in ascending order, flushes buffered live balls while skipping duplicates (`seq <= lastSentSeq`), and then resumes normal live streaming.
- **How AI hallucinations are prevented:** Both **Commentary** and **Ask the Match** compute all stats in JavaScript from MongoDB first and pass *only* those exact facts as JSON context with strict system instructions prohibiting invented numbers or outside facts. Unanswerable questions are politely refused.
- **What breaks first at 100,000 fans:** A single Node.js WebSocket process (memory, event-loop fan-out, and OS file descriptors) and MongoDB read load on reconnect spikes. To scale horizontally: run multiple WebSocket instances coordinated via **Redis pub/sub**, cache recent balls/scoreboard snapshots in **Redis**, move the chat rate limiter from in-memory `Map` to **Redis**, and put a load balancer with sticky/WS-aware routing in front.
