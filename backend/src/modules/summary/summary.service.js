const Ball = require("../balls/ball.model");
const { generateGeminiJson } = require("../../utils/gemini");
const { broadcastToMatch, getMatchClientCount } = require("../../websocket/websocket.server");

// In-memory cache of innings highlights for the current/latest match loop only (max 2: Inn 1 & Inn 2)
const summariesByMatch = new Map();

const SUMMARY_SYSTEM_INSTRUCTION = `
You are a factual cricket innings analyst for Krikbuzz Live.
Write EXACTLY 3 short, crisp highlight bullets summarizing the completed innings.
Strict rules:
- Use ONLY the JSON stats provided below.
- NEVER invent any number, shot type, venue, or player stat.
- Each highlight must be 12 words or fewer, in simple English.
- Reply ONLY with strict JSON: { "highlights": [string, string, string] }
`.trim();

function buildInningsStats(balls) {
  const battersMap = new Map();
  const bowlersMap = new Map();
  let runs = 0;
  let wickets = 0;
  let legalBalls = 0;
  let fours = 0;
  let sixes = 0;
  let extras = 0;

  for (const b of balls) {
    runs += b.totalRuns || 0;
    if (b.wicket) wickets += 1;
    if (b.isLegal) legalBalls += 1;
    if (b.outcome === "four") fours += 1;
    if (b.outcome === "six") sixes += 1;
    extras += b.extras || 0;

    if (!battersMap.has(b.batter)) {
      battersMap.set(b.batter, { name: b.batter, runs: 0, balls: 0, fours: 0, sixes: 0 });
    }
    const bat = battersMap.get(b.batter);
    bat.runs += b.runsOffBat || 0;
    if (b.isLegal) bat.balls += 1;
    if (b.outcome === "four") bat.fours += 1;
    if (b.outcome === "six") bat.sixes += 1;

    if (!bowlersMap.has(b.bowler)) {
      bowlersMap.set(b.bowler, { name: b.bowler, wickets: 0, runsConceded: 0, legalBalls: 0 });
    }
    const bowl = bowlersMap.get(b.bowler);
    bowl.runsConceded += b.totalRuns || 0;
    if (b.isLegal) bowl.legalBalls += 1;
    if (b.wicket && b.dismissalType !== "run out") bowl.wickets += 1;
  }

  const batters = Array.from(battersMap.values()).sort((a, b) => b.runs - a.runs);
  const bowlers = Array.from(bowlersMap.values()).sort(
    (a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded
  );

  return {
    runs,
    wickets,
    overs: `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`,
    runRate: legalBalls > 0 ? Number((runs / (legalBalls / 6)).toFixed(2)) : 0,
    fours,
    sixes,
    extras,
    topScorer: batters[0] || null,
    bestBowler: bowlers.find((b) => b.wickets > 0) || bowlers[0] || null,
  };
}

function buildFallbackHighlights(battingTeam, stats) {
  const highlights = [
    `${battingTeam} finished at ${stats.runs}/${stats.wickets} in ${stats.overs} overs (RR ${stats.runRate}).`,
  ];

  if (stats.topScorer) {
    highlights.push(
      `Top scorer: ${stats.topScorer.name} with ${stats.topScorer.runs} runs off ${stats.topScorer.balls} balls.`
    );
  } else {
    highlights.push(`Total boundaries hit: ${stats.fours} fours and ${stats.sixes} sixes.`);
  }

  if (stats.bestBowler && stats.bestBowler.wickets > 0) {
    highlights.push(
      `Best bowler: ${stats.bestBowler.name} took ${stats.bestBowler.wickets} wicket${stats.bestBowler.wickets === 1 ? "" : "s"} for ${stats.bestBowler.runsConceded} runs.`
    );
  } else {
    highlights.push(`Boundaries: ${stats.fours} fours, ${stats.sixes} sixes, and ${stats.extras} extras.`);
  }

  return highlights.slice(0, 3);
}

function getLatestSummary(matchId) {
  const list = summariesByMatch.get(matchId) || [];
  return list[0] || null;
}

function getMatchSummaries(matchId) {
  return summariesByMatch.get(matchId) || [];
}

function generateInningsSummaryInBackground({ matchId, loop, innings, battingTeam }) {
  if (!matchId || !innings) return;

  // Fire-and-forget so innings transitions are never blocked
  setImmediate(async () => {
    try {
      const balls = await Ball.find({ matchId, loop, innings })
        .sort({ seq: 1 })
        .lean();

      if (balls.length === 0) return;

      const stats = buildInningsStats(balls);
      let highlights = null;

      if (process.env.GEMINI_API && getMatchClientCount(matchId) > 0) {
        try {
          const result = await generateGeminiJson({
            apiKey: process.env.GEMINI_API,
            systemInstruction: SUMMARY_SYSTEM_INSTRUCTION,
            prompt: `Batting team: ${battingTeam}\nInnings: ${innings}\nStats JSON: ${JSON.stringify(stats)}`,
            temperature: 0.2,
            timeoutMs: 8000,
          });
          if (Array.isArray(result?.highlights) && result.highlights.length >= 3) {
            highlights = result.highlights
              .slice(0, 3)
              .map((h) => String(h).trim())
              .filter(Boolean);
          }
        } catch (err) {
          console.warn("Innings summary AI fallback:", err.message);
        }
      }

      if (!highlights || highlights.length < 3) {
        highlights = buildFallbackHighlights(battingTeam, stats);
      }

      const summary = {
        matchId,
        loop,
        innings,
        battingTeam,
        score: `${stats.runs}/${stats.wickets} (${stats.overs} ov)`,
        highlights,
        createdAt: new Date().toISOString(),
      };

      const existing = summariesByMatch.get(matchId) || [];
      // Keep highlights for one match (same loop) only so auto-looping matches never pile up
      const sameMatch = existing.filter(
        (s) => s.loop === summary.loop && s.innings !== summary.innings
      );
      summariesByMatch.set(matchId, [summary, ...sameMatch].slice(0, 2));

      broadcastToMatch(matchId, {
        type: "innings_summary",
        ...summary,
      });
    } catch (err) {
      console.warn("Failed to generate innings summary:", err.message);
    }
  });
}

module.exports = {
  buildInningsStats,
  buildFallbackHighlights,
  getLatestSummary,
  getMatchSummaries,
  generateInningsSummaryInBackground,
};
