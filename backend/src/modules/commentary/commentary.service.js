const Ball = require("../balls/ball.model");
const { callGroq } = require("../../utils/groq");
const { broadcastToMatch, getMatchClientCount } = require("../../websocket/websocket.server");

const COMMENTARY_SYSTEM_INSTRUCTION = `
Write ONE short, exciting cricket commentary line in simple English.
Rules:
- Maximum 10 words.
- Use ONLY the ball data provided.
- Do NOT invent stats, totals, shot directions, or extra events.
- Plain text only, no quotes, no hashtags, no emojis.
`.trim();

function buildBallPrompt(ball) {
  const details = {
    over: ball.overLabel,
    batter: ball.batter,
    bowler: ball.bowler,
    outcome: ball.outcome,
    runsOffBat: ball.runsOffBat,
    extras: ball.extras,
    extraType: ball.extraType,
    totalRuns: ball.totalRuns,
    wicket: ball.wicket,
    dismissalType: ball.dismissalType,
  };

  return `Ball data: ${JSON.stringify(details)}`;
}

function getCommentaryApiKey() {
  return process.env.GROQ_API_KEY;
}

async function generateBallCommentary(ball) {
  const apiKey = getCommentaryApiKey();
  if (!apiKey) {
    return null;
  }

  const text = await callGroq({
    apiKey,
    systemInstruction: COMMENTARY_SYSTEM_INSTRUCTION,
    prompt: buildBallPrompt(ball),
    temperature: 0.6,
    timeoutMs: 6000,
  });

  // Clean accidental surrounding quotes and whitespace
  return text.replace(/^["']|["']$/g, "").replace(/\s+/g, " ").trim();
}

const RATE_LIMIT_COOLDOWN_MS = 60 * 1000;
let quotaCooldownUntil = 0;

function buildFallbackCommentary(ball) {
  if (ball.wicket || ball.outcome === "wicket") {
    return `WICKET! ${ball.batter} is dismissed${ball.dismissalType ? ` (${ball.dismissalType})` : ""}.`;
  }
  if (ball.outcome === "six") return `SIX! ${ball.batter} hits it over the boundary.`;
  if (ball.outcome === "four") return `FOUR! ${ball.batter} finds the fence cleanly.`;
  if (ball.outcome === "extra") {
    return `${ball.extraType === "noball" ? "No ball" : "Wide"} bowled, ${ball.totalRuns} extra run${ball.totalRuns === 1 ? "" : "s"}.`;
  }
  if (ball.totalRuns === 0) return `Dot ball from ${ball.bowler} to ${ball.batter}.`;
  return `${ball.totalRuns} run${ball.totalRuns === 1 ? "" : "s"} scored by ${ball.batter}.`;
}

function attachCommentaryInBackground(ball) {
  if (!ball) return;

  const plainBall = ball.toObject ? ball.toObject() : ball;

  const saveAndBroadcast = async (commentary, isAi) => {
    await Ball.updateOne({ _id: plainBall._id }, { $set: { commentary } });
    broadcastToMatch(plainBall.matchId, {
      type: "commentary",
      matchId: plainBall.matchId,
      seq: plainBall.seq,
      commentary,
      isAi,
    });
  };

  // Fire-and-forget so live ball delivery is NEVER blocked (M6a)
  setImmediate(async () => {
    const canUseGroq =
      Boolean(getCommentaryApiKey()) &&
      getMatchClientCount(plainBall.matchId) > 0 &&
      Date.now() >= quotaCooldownUntil;

    if (!canUseGroq) {
      try {
        await saveAndBroadcast(buildFallbackCommentary(plainBall), false);
      } catch (err) {
        console.warn("Fallback commentary error:", err.message);
      }
      return;
    }

    try {
      const commentary = await generateBallCommentary(plainBall);
      await saveAndBroadcast(
        commentary || buildFallbackCommentary(plainBall),
        Boolean(commentary)
      );
    } catch (err) {
      if (err && err.statusCode === 429) {
        quotaCooldownUntil = Date.now() + RATE_LIMIT_COOLDOWN_MS;
        console.warn("Groq quota hit (429) — pausing AI commentary for 60s and using fallback.");
      } else {
        console.warn("AI commentary skipped:", err.message);
      }

      try {
        await saveAndBroadcast(buildFallbackCommentary(plainBall), false);
      } catch (fallbackErr) {
        console.warn("Fallback commentary error:", fallbackErr.message);
      }
    }
  });
}

module.exports = {
  generateBallCommentary,
  attachCommentaryInBackground,
};
