# Krikbuzz Live

A real-time, mobile-first cricket match centre built for live ball-by-ball updates, reconnect-safe WebSocket catch-up, over-by-over predictions, live leaderboard, moderated fan chat, and grounded AI commentary & Q&A.

## Live Demo

- **Web App (Frontend):** https://krikbuzz-live-five-ebon.vercel.app
- **Backend API:** https://krikbuzz-backend-ps01.onrender.com
- **Health Check:** https://krikbuzz-backend-ps01.onrender.com/api/health
- **WebSocket Hub:** `wss://krikbuzz-backend-ps01.onrender.com/ws`

> *Note: On Render's free tier, the first request after inactivity may take ~30–50 seconds to wake up.*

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
- **Bonus & Good-to-Have Features:**
  - **Web Push Wicket Notifications (`web-push` + VAPID):** Real server-sent OS push alerts whenever a wicket falls — works even when the tab is closed, with a one-time opt-in banner and header bell toggle (`public/sw.js`).
  - **Voice "Ask the Match":** Built-in browser `SpeechRecognition` mic button inside the Ask Match tab for hands-free questions.
  - **AI Innings Summary (G2):** Auto-generates 3 grounded highlight bullets when an innings ends (with deterministic stats fallback if Gemini is rate-limited) and pushes them live over WebSocket.
- **Mobile-First UI (M7):** Responsive React + Vite + Tailwind CSS light-mode interface with loading, empty, and error states, `aria-*` roles/labels, and keyboard-friendly forms.

---

## Tech Stack

- **Frontend:** React 19, Vite, Tailwind CSS v4, React Router, Lucide Icons (`krikbuzz-frontend/`)
- **Backend:** Node.js, Express 5, `ws` (native WebSockets), MongoDB + Mongoose, Zod, JWT, `bcryptjs` (`backend/`)
- **AI:** Groq REST API (`openai/gpt-oss-20b`) for live ball commentary; Google Gemini REST API (`gemini-3.5-flash-lite`) for Ask the Match, chat moderation, and innings highlights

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

# Gemini AI (chat moderation, Ask the match, innings highlights)
GEMINI_API=your_gemini_api_key_here

# Groq AI (ball-by-ball commentary)
GROQ_API_KEY=your_groq_api_key_here
GROQ_MODEL=openai/gpt-oss-20b

# Web Push (VAPID keys for wicket notifications)
VAPID_PUBLIC_KEY=your_vapid_public_key_here
VAPID_PRIVATE_KEY=your_vapid_private_key_here
VAPID_SUBJECT=mailto:admin@krikbuzz-live.app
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

### 3. Run Tests
```powershell
cd backend
npm test                # Unit tests (offline, zero DB/network needed)
npm run test:contract   # Live API & WebSocket contract tests against Render
```

---

## Test Logins

- **Admin:** `admin@gmail.com` / `admin1234` (access to `Simulate`, `Pause`, and `Resume` controls on the match scoreboard)
- **Fan:** sign up any account at `/signup` (passwords require 8+ chars, 1 uppercase, 1 digit, and 1 special character)

---

## Feature Status

| Area | Requirement | Status |
| :--- | :--- | :--- |
| **M1** | Auth (`signup`/`login`), JWT Bearer, server-enforced `fan`/`admin` roles | ✅ Done |
| **M2** | Sequenced live feed (`demo` match, 2.5s interval, legal-ball overs, run rate) | ✅ Done |
| **M3** | WebSocket fan-out (<1s) + ordered reconnect replay via `since=<seq>` | ✅ Done |
| **M4** | Next-over predictions (`0-5`, `6-10`, `11+`), locking, `10`/`3`/`0` scoring, leaderboard | ✅ Done |
| **M5** | Realtime fan chat, `5/10s` rate limit (`429`), AI + fallback moderation (`422`) | ✅ Done |
| **M6** | Non-blocking ball commentary + grounded Ask the Match with refusal guardrails | ✅ Done |
| **M7** | Responsive mobile-first UI, loading/empty/error states, ARIA & keyboard basics | ✅ Done |
| **G1** | Multi-instance WebSocket scaling with Redis Pub/Sub | ⏳ Not implemented |
| **G2** | AI innings summary with 3 highlights on innings end (right-side drawer) | ✅ Done |
| **Bonus** | Web Push wicket notifications (`web-push` + VAPID + Service Worker) | ✅ Done |
| **Bonus** | Voice "Ask the Match" (Web Speech API dictation into input) | ✅ Done |
| **Bonus** | PWA offline scorecard | ⏳ Skipped |

---

## AI Usage Log

### Runtime AI inside the app
- **Ball-by-ball commentary (`commentary.service.js`):** Groq `openai/gpt-oss-20b` using strictly the single delivery's JSON payload. Skips AI when `0` WebSocket clients are connected; falls back to deterministic templates on `429`/timeout.
- **Ask the Match (`ask.service.js`):** Gemini `gemini-3.5-flash-lite` grounded strictly on pre-computed MongoDB match stats JSON, refusing out-of-scope questions, with a deterministic local stats fallback on `429`.
- **Chat moderation (`chat.service.js`):** Gemini `gemini-3.5-flash-lite` returning HTTP `422` for abusive/harmful messages, backed by a zero-token cheer fast-path and local profanity/threat regex fallback when Gemini is unavailable.
- **Innings highlights (`summary.service.js`):** Gemini `gemini-3.5-flash-lite` generating 3 crisp bullets from innings stats JSON (skipped when `0` fans are online; deterministic stat bullets fallback).

### Development AI usage
- AI coding assistance was used during development for debugging, refactoring, UI layout iteration, test scaffolding, and documentation — all reviewed, tested live against MongoDB/Render/Vercel, and understood before committing.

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
| `GET` | `/api/matches/:id/summary` | Public | Latest innings summary with 3 highlights |
| `GET` | `/api/push/vapid-public-key` | Public | Returns `{ publicKey }` for Web Push |
| `POST` | `/api/matches/:id/push/subscribe` | Public | Saves browser push subscription for wicket alerts |
| `POST` | `/api/matches/:id/push/unsubscribe` | Public | Removes browser push subscription |
| `POST` | `/api/matches/:id/simulate` | Admin | Bowls 1 delivery manually (`403` for `fan`) |
| `POST` | `/api/matches/:id/simulator/pause` | Admin | Pauses the auto-simulator |
| `POST` | `/api/matches/:id/simulator/resume` | Admin | Resumes the auto-simulator |
| `GET` | `/api/matches/:id/simulator/status` | Admin | Returns `{ running }` |
| `WS` | `/ws?matchId=<id>&since=<seq>` | Public | Replays missed balls in order, then streams `ball`, `chat`, `commentary`, `simulator_status` |
