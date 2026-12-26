const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const WebSocket = require("ws");

const BASE_URL = (
  process.env.TEST_BASE_URL || "https://krikbuzz-backend-ps01.onrender.com"
).replace(/\/$/, "");
const WS_URL = BASE_URL.replace(/^http/, "ws");

async function request(path, options = {}) {
  const res = await fetch(`${BASE_URL}${path}`, options);
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    // Non-JSON body
  }
  return { status: res.status, json, text };
}

describe("Krikbuzz Live API & WebSocket contract tests", () => {
  it("GET /api/health returns { status: 'ok' }", async () => {
    const res = await request("/api/health");
    assert.equal(res.status, 200);
    assert.equal(res.json?.status, "ok");
  });

  it("GET /api/matches includes the live demo match", async () => {
    const res = await request("/api/matches");
    assert.equal(res.status, 200);
    assert.ok(Array.isArray(res.json?.matches));
    const demo = res.json.matches.find((m) => m.matchId === "demo");
    assert.ok(demo, "demo match must exist");
    assert.equal(demo.status, "live");
  });

  it("GET /api/matches/demo/balls?since=<seq> returns strictly ordered balls", async () => {
    const mRes = await request("/api/matches");
    const demo = mRes.json.matches.find((m) => m.matchId === "demo");
    const since = Math.max(0, (demo.lastSeq || 0) - 5);
    const bRes = await request(`/api/matches/demo/balls?since=${since}`);
    assert.equal(bRes.status, 200);
    assert.ok(Array.isArray(bRes.json?.balls));
    const balls = bRes.json.balls;
    for (let i = 1; i < balls.length; i++) {
      assert.ok(balls[i].seq > balls[i - 1].seq, "seq must strictly increase");
    }
  });

  it("WebSocket /ws replays missed balls in order with no duplicates", async () => {
    const mRes = await request("/api/matches");
    const demo = mRes.json.matches.find((m) => m.matchId === "demo");
    const since = Math.max(0, (demo.lastSeq || 0) - 4);
    const seqs = [];

    await new Promise((resolve, reject) => {
      const ws = new WebSocket(`${WS_URL}/ws?matchId=demo&since=${since}`);
      const timer = setTimeout(() => {
        ws.close();
        resolve();
      }, 5000);
      ws.on("message", (raw) => {
        const msg = JSON.parse(raw.toString());
        if (msg.type === "ball") {
          seqs.push(msg.seq);
          if (seqs.length >= 4) {
            clearTimeout(timer);
            ws.close();
            resolve();
          }
        }
      });
      ws.on("error", (err) => {
        clearTimeout(timer);
        reject(err);
      });
    });

    assert.ok(seqs.length >= 1, "should receive replayed balls");
    assert.equal(new Set(seqs).size, seqs.length, "no duplicate seqs");
    for (let i = 1; i < seqs.length; i++) {
      assert.ok(seqs[i] > seqs[i - 1], "replayed seqs must increase");
    }
  });

  it("POST /api/matches/demo/simulate rejects unauthenticated requests with 401", async () => {
    const res = await request("/api/matches/demo/simulate", { method: "POST" });
    assert.equal(res.status, 401);
  });

  it("GET /api/matches/demo/leaderboard returns sorted public entries", async () => {
    const res = await request("/api/matches/demo/leaderboard");
    assert.equal(res.status, 200);
    assert.ok(Array.isArray(res.json?.leaderboard));
    const list = res.json.leaderboard;
    for (let i = 1; i < list.length; i++) {
      assert.ok((list[i].points ?? 0) <= (list[i - 1].points ?? 0));
    }
    for (const row of list) {
      assert.equal(row.email, undefined, "leaderboard must not leak emails");
    }
  });

  it("POST /api/matches/demo/ask answers match stats and refuses off-topic questions", async () => {
    const top = await request("/api/matches/demo/ask", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: "Who is the top scorer?" }),
    });
    assert.equal(top.status, 200);
    assert.ok(typeof top.json?.answer === "string" && top.json.answer.length > 0);

    const offTopic = await request("/api/matches/demo/ask", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: "What is the weather in Tokyo tomorrow?" }),
    });
    assert.equal(offTopic.status, 200);
    assert.match(offTopic.json?.answer || "", /can't answer|cannot answer|not available/i);
  });

  it("Bonus endpoints: push VAPID key & innings summary respond 200", async () => {
    const push = await request("/api/push/vapid-public-key");
    assert.equal(push.status, 200);
    assert.ok(push.json?.publicKey);

    const summary = await request("/api/matches/demo/summary");
    assert.equal(summary.status, 200);
    assert.ok(Array.isArray(summary.json?.summaries));
  });
});
