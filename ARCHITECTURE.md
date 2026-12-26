# Krikbuzz Live — Architecture

## 1. High-Level System Flow

```mermaid
flowchart LR
  subgraph Client["React + Vite Frontend (Vercel)"]
    UI["Scoreboard / Commentary / Predict / Chat / Ask"]
    SW["Service Worker (public/sw.js)"]
  end

  subgraph Server["Node.js + Express 5 + ws (Render)"]
    API["REST API (/api/*)"]
    WS["WebSocket Hub (/ws)"]
    SIM["Ball Simulator (every 2.5s)"]
    AI_C["Groq Commentary (async)"]
    AI_G["Gemini Ask / Moderation / Highlights"]
    PUSH["Web Push (VAPID)"]
  end

  DB[("MongoDB Atlas")]

  SIM -->|"1. Save ball with seq++"| DB
  SIM -->|"2. Broadcast immediately"| WS
  SIM -.->|"3. Non-blocking setImmediate"| AI_C
  SIM -.->|"On wicket"| PUSH
  SIM -.->|"On innings end"| AI_G
  AI_C -->|"Update + broadcast commentary"| WS
  PUSH -->|"OS alert"| SW
  UI <-->|"HTTP + Bearer JWT"| API
  UI <-->|"WS ?matchId&since=seq"| WS
  API <--> DB
  WS -->|"Replay missed balls"| DB
  API -.-> AI_G
```

---

## 2. Data Model & Sequencing (`M2`)

Every delivery is persisted in MongoDB (`balls` collection) with a unique compound index **`{ matchId: 1, seq: 1 }`**:

- **`Match` (`matches`):** tracks `matchId`, `loop` (increments forever after each completed 2-innings match), `lastSeq`, `innings` (`1` or `2`), `target`, `currentOver`, `score` (`runs`, `wickets`, `legalBalls`, `overs`, `runRate`), and current `striker` / `nonStriker` / `bowler`.
- **`Ball` (`balls`):** stores `seq`, `loop`, `innings`, `over`, `ballInOver`, `overLabel`, `outcome`, `runsOffBat`, `extras`, `extraType`, `totalRuns`, `isLegal`, `wicket`, `dismissalType`, `scoreboard` snapshot, and `commentary`.
- **Self-healing `lastSeq`:** on server startup, `ensureDemoMatch()` reconciles `match.lastSeq` against the highest stored `Ball.seq` so restarts never collide on `E11000`.
- **Overs & Run Rate:** calculated strictly from **`legalBalls`** (`floor(legalBalls / 6).(legalBalls % 6)`). Wides and no-balls add runs but do not increment `legalBalls`.
- **`Prediction` (`predictions`):** unique per `{ matchId, userId, loop, innings, over }`, locked once `over <= currentOver` (HTTP `409`), scored server-side on the 6th legal ball (`10` exact, `3` adjacent bucket, `0` otherwise).
- **`ChatMessage` (`chatmessages`):** stores per-match chat separately from balls/matches, guarded by a per-user sliding-window rate limiter (5 msgs / 10s → `429`) and moderation (`422`).
- **`PushSubscription` (`pushsubscriptions`):** stores browser Web Push endpoints/keys per match; stale `404`/`410` endpoints are automatically deleted.

---

## 3. Reconnect Replay Without Missing a Ball (`M3`)

1. On fresh page load, the frontend fetches only the last ~20 balls (`since = max(0, lastSeq - 20)`) and opens `/ws?matchId=demo&since=<highestSeq>` so new visitors start straight at **LIVE**.
2. On disconnect/reconnect, the client sends its last received `seq`.
3. On the server (`websocket.server.js`):
   - Marks `ws.isReplaying = true` and initializes `ws.ballBuffer = []`.
   - Queries MongoDB for `{ matchId, seq: { $gt: since } }` sorted ascending and sends each missed ball.
   - Any live balls emitted *during* that DB query are appended to `ws.ballBuffer` instead of jumping ahead.
   - Flushes `ws.ballBuffer` strictly deduplicating via `ws.lastSentSeq`, then sets `ws.isReplaying = false` for normal live fan-out.
4. On the client, bursts of missed balls step through via a 500ms queue while temporarily pausing interactive actions during catch-up.

---

## 4. Preventing AI Hallucinations (`M6`)

- **Ball-by-ball commentary (`commentary.service.js`):** runs inside `setImmediate` (never blocks live ball delivery). Receives **only** the single ball's JSON fields, enforces plain text under 10 words, and falls back to deterministic templates if rate-limited (`429`) or when `0` WebSocket fans are online.
- **Ask the Match (`ask.service.js`):** pre-computes exact stats in Node from stored MongoDB balls (`topScorer`, `topWicketTaker`, `lastBall`, `lastWicket`, `overSummaries`, `inningsSummaries`, `batters`, `bowlers`, totals). The prompt strictly forbids inventing numbers and requires refusing out-of-scope questions (weather, venue, career stats). A deterministic local stats answerer handles `429`/API errors.
- **Innings Highlights (`summary.service.js`):** receives only pre-computed innings JSON stats and returns exactly 3 short bullets (scoped to one match `loop` only). Skips AI calls when `0` WebSocket fans are online.
- **Chat moderation (`chat.service.js`):** combines a zero-token cheer/emoji fast-path, Gemini moderation (`422`), and a local profanity/threat regex fallback if Gemini is unavailable or rate-limited.

---

## 5. What Breaks First at 100,000 Concurrent Fans?

1. **Single-node WebSocket hub (memory & file descriptors):** Node holds all rooms in an in-memory `Map`. One instance cannot comfortably fan out 100k TLS WebSockets or survive horizontal scaling without a **Redis Pub/Sub** backplane (so Instance A broadcasts to fans connected to Instance B).
2. **Single-writer simulator & MongoDB hot path:** running 2+ instances against the same simulator causes `E11000` collisions on `seq` (as seen during deploy overlap). Production needs a single dedicated leader/worker (e.g., Redis lock or separate worker service) publishing balls to Redis.
3. **Reconnect storm DB queries:** if 50k fans reconnect simultaneously after a network blip, 50k `Ball.find({ seq: { $gt } })` queries hit MongoDB at once. Mitigation: cache recent balls in **Redis sorted sets** and serve replays from memory/CDN before falling back to MongoDB.
4. **LLM rate limits:** free/standard per-minute API quotas break immediately at scale if called per user. Mitigation: generate commentary **once per ball** centrally (fan-out cached text), cache common Ask responses for a few seconds, and keep deterministic fallbacks ready.
