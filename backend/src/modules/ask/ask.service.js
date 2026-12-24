const Match = require("../matches/match.model");
const Ball = require("../balls/ball.model");
const { callGemini } = require("../../utils/gemini");

function createHttpError(statusCode, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

const ASK_SYSTEM_INSTRUCTION = `
You are a factual cricket match assistant for Krikbuzz Live.
Answer the user's question in 1-2 short, clear sentences in simple English.

Strict rules:
- Use ONLY the JSON match data provided below.
- NEVER invent, guess, or estimate any number, stat, player name, venue, weather, pitch detail, or outside/career fact.
- If the provided match data cannot answer the question, politely refuse and say: "I can't answer that from the available match data."
`.trim();

function buildMatchStatsContext(match, balls) {
  const battingMap = new Map();
  const bowlingMap = new Map();
  const overMap = new Map();
  const inningsMap = new Map();
  let totalFours = 0;
  let totalSixes = 0;
  let totalExtras = 0;
  let totalWickets = 0;

  for (const b of balls) {
    if (b.outcome === "four") totalFours += 1;
    if (b.outcome === "six") totalSixes += 1;
    totalExtras += b.extras || 0;
    if (b.wicket) totalWickets += 1;

    // Over-by-over summary
    const overKey = `${b.innings}-${b.over}`;
    if (!overMap.has(overKey)) {
      overMap.set(overKey, {
        innings: b.innings,
        over: b.over,
        totalRuns: 0,
        wickets: 0,
        legalBalls: 0,
        fours: 0,
        sixes: 0,
        extras: 0,
      });
    }
    const ov = overMap.get(overKey);
    ov.totalRuns += b.totalRuns || 0;
    if (b.wicket) ov.wickets += 1;
    if (b.isLegal) ov.legalBalls += 1;
    if (b.outcome === "four") ov.fours += 1;
    if (b.outcome === "six") ov.sixes += 1;
    ov.extras += b.extras || 0;

    // Innings summary
    if (!inningsMap.has(b.innings)) {
      inningsMap.set(b.innings, {
        innings: b.innings,
        runs: 0,
        wickets: 0,
        legalBalls: 0,
        fours: 0,
        sixes: 0,
        extras: 0,
      });
    }
    const inn = inningsMap.get(b.innings);
    inn.runs += b.totalRuns || 0;
    if (b.wicket) inn.wickets += 1;
    if (b.isLegal) inn.legalBalls += 1;
    if (b.outcome === "four") inn.fours += 1;
    if (b.outcome === "six") inn.sixes += 1;
    inn.extras += b.extras || 0;

    // Batting stats
    const batKey = b.batter;
    if (!battingMap.has(batKey)) {
      battingMap.set(batKey, {
        name: batKey,
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
      });
    }
    const bat = battingMap.get(batKey);
    bat.runs += b.runsOffBat || 0;
    if (b.isLegal) bat.balls += 1;
    if (b.outcome === "four") bat.fours += 1;
    if (b.outcome === "six") bat.sixes += 1;

    // Bowling stats
    const bowlKey = b.bowler;
    if (!bowlingMap.has(bowlKey)) {
      bowlingMap.set(bowlKey, {
        name: bowlKey,
        wickets: 0,
        runsConceded: 0,
        legalBalls: 0,
      });
    }
    const bowl = bowlingMap.get(bowlKey);
    bowl.runsConceded += b.totalRuns || 0;
    if (b.isLegal) bowl.legalBalls += 1;
    if (b.wicket && b.dismissalType !== "run out") bowl.wickets += 1;
  }

  const batters = Array.from(battingMap.values())
    .map((p) => ({
      ...p,
      strikeRate: p.balls > 0 ? Number(((p.runs / p.balls) * 100).toFixed(1)) : 0,
    }))
    .sort((a, b) => b.runs - a.runs);

  const bowlers = Array.from(bowlingMap.values())
    .map((p) => ({
      name: p.name,
      wickets: p.wickets,
      runsConceded: p.runsConceded,
      overs: `${Math.floor(p.legalBalls / 6)}.${p.legalBalls % 6}`,
      economy:
        p.legalBalls > 0
          ? Number((p.runsConceded / (p.legalBalls / 6)).toFixed(2))
          : 0,
    }))
    .sort((a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded);

  const overSummaries = Array.from(overMap.values()).sort(
    (a, b) => a.innings - b.innings || a.over - b.over
  );
  const completedOvers = overSummaries.filter((o) => o.legalBalls >= 6);
  const lastCompletedOver = completedOvers[completedOvers.length - 1] || null;
  const currentOverSummary = overSummaries[overSummaries.length - 1] || null;

  const inningsSummaries = Array.from(inningsMap.values())
    .sort((a, b) => a.innings - b.innings)
    .map((inn) => ({
      ...inn,
      overs: `${Math.floor(inn.legalBalls / 6)}.${inn.legalBalls % 6}`,
    }));

  const formatBall = (b) => ({
    seq: b.seq,
    innings: b.innings,
    over: b.over,
    overLabel: b.overLabel,
    batter: b.batter,
    bowler: b.bowler,
    outcome: b.outcome,
    runsOffBat: b.runsOffBat,
    extras: b.extras,
    extraType: b.extraType,
    totalRuns: b.totalRuns,
    wicket: b.wicket,
    dismissalType: b.dismissalType,
    commentary: b.commentary,
  });

  const lastBallRaw = balls[balls.length - 1] || null;
  const lastBall = lastBallRaw ? formatBall(lastBallRaw) : null;
  const lastWicketRaw = [...balls].reverse().find((b) => b.wicket) || null;
  const lastWicket = lastWicketRaw ? formatBall(lastWicketRaw) : null;
  const recentBalls = balls.slice(-12).map(formatBall);

  const topScorer = batters[0] || null;
  const topWicketTaker = bowlers.find((b) => b.wickets > 0) || null;

  return {
    match: {
      matchId: match.matchId,
      title: match.title,
      status: match.status,
      maxOvers: match.maxOvers,
      loop: match.loop,
      innings: match.innings,
      battingTeam: match.battingTeam,
      bowlingTeam: match.bowlingTeam,
      score: match.score,
      innings1Score: match.innings1Score,
      target: match.target,
      striker: match.striker?.name || null,
      nonStriker: match.nonStriker?.name || null,
      bowler: match.bowler?.name || null,
    },
    lastBall,
    lastWicket,
    lastCompletedOver,
    currentOverSummary,
    recentBalls,
    overSummaries,
    inningsSummaries,
    totalsInCurrentLoop: {
      ballsRecorded: balls.length,
      totalFours,
      totalSixes,
      totalExtras,
      totalWickets,
    },
    topScorer,
    topWicketTaker,
    batters,
    bowlers,
  };
}

function answerFromLocalStats(question, context) {
  const q = question.toLowerCase();
  const { match, lastBall, lastWicket, lastCompletedOver, currentOverSummary, topScorer, topWicketTaker, totalsInCurrentLoop } = context;

  if (q.includes("weather") || q.includes("stadium") || q.includes("venue") || q.includes("pitch") || q.includes("umpire") || q.includes("crowd") || q.includes("toss") || q.includes("career")) {
    return "I can't answer that from the available match data.";
  }
  if (q.includes("last wicket") || q.includes("who got out") || q.includes("recent wicket")) {
    return lastWicket
      ? `The last wicket was ${lastWicket.batter} (${lastWicket.dismissalType || "out"}), bowled by ${lastWicket.bowler} in ${lastWicket.overLabel}.`
      : "No wickets have fallen yet in the current match loop.";
  }
  if (q.includes("last over") || q.includes("previous over")) {
    return lastCompletedOver
      ? `The last completed over (Over ${lastCompletedOver.over}, Innings ${lastCompletedOver.innings}) had ${lastCompletedOver.totalRuns} runs and ${lastCompletedOver.wickets} wicket(s).`
      : "No full over has been completed yet in the current match loop.";
  }
  if (q.includes("this over") || q.includes("current over")) {
    return currentOverSummary
      ? `The current over (Over ${currentOverSummary.over}, Innings ${currentOverSummary.innings}) has ${currentOverSummary.totalRuns} runs so far.`
      : "No balls have been bowled in the current over yet.";
  }
  if (q.includes("last run") || q.includes("last ball") || q.includes("previous ball")) {
    if (!lastBall) return "No balls have been bowled yet.";
    if (lastBall.wicket) return `The last ball (${lastBall.overLabel}) was a wicket: ${lastBall.batter} out off ${lastBall.bowler}.`;
    return `The last ball (${lastBall.overLabel}) scored ${lastBall.totalRuns} run(s) (${lastBall.outcome}) by ${lastBall.batter} off ${lastBall.bowler}.`;
  }
  if (q.includes("top scorer") || q.includes("highest scorer") || q.includes("most runs")) {
    return topScorer
      ? `The top scorer is ${topScorer.name} with ${topScorer.runs} runs off ${topScorer.balls} balls.`
      : "No batting stats are available yet.";
  }
  if (q.includes("most wickets") || q.includes("top bowler") || q.includes("wicket taker")) {
    return topWicketTaker
      ? `${topWicketTaker.name} has the most wickets with ${topWicketTaker.wickets} wicket(s).`
      : "No bowler has taken a wicket yet in the current match loop.";
  }
  if (q.includes("six")) {
    return `There have been ${totalsInCurrentLoop.totalSixes} sixes in the current match loop.`;
  }
  if (q.includes("four") || q.includes("boundar")) {
    return `There have been ${totalsInCurrentLoop.totalFours} fours and ${totalsInCurrentLoop.totalSixes} sixes in the current match loop.`;
  }
  if (q.includes("extra") || q.includes("wide") || q.includes("no ball")) {
    return `There have been ${totalsInCurrentLoop.totalExtras} extra run(s) in the current match loop.`;
  }
  if (q.includes("on strike") || q.includes("batting now") || q.includes("striker")) {
    return `${match.striker || "Unknown"} is currently on strike facing ${match.bowler || "Unknown"}.`;
  }
  if (q.includes("bowler") || q.includes("bowling")) {
    return `${match.bowler || "Unknown"} is currently bowling to ${match.striker || "Unknown"}.`;
  }
  if (q.includes("score") || q.includes("target")) {
    const score = match.score || { runs: 0, wickets: 0, overs: "0.0" };
    return match.target
      ? `${match.battingTeam} is ${score.runs}/${score.wickets} (${score.overs} ov), chasing a target of ${match.target}.`
      : `${match.battingTeam} is ${score.runs}/${score.wickets} (${score.overs} ov) in Innings ${match.innings}.`;
  }

  return null;
}

async function askMatchQuestion(matchId, question) {
  const match = await Match.findOne({ matchId }).lean();
  if (!match) {
    throw createHttpError(404, `Match '${matchId}' not found`);
  }

  const balls = await Ball.find({ matchId, loop: match.loop })
    .sort({ seq: 1 })
    .lean();

  const context = buildMatchStatsContext(match, balls);

  if (!process.env.GEMINI_API) {
    return (
      answerFromLocalStats(question, context) ||
      "Ask the Match is currently unavailable because GEMINI_API is not configured."
    );
  }

  try {
    const answer = await callGemini({
      apiKey: process.env.GEMINI_API,
      systemInstruction: ASK_SYSTEM_INSTRUCTION,
      prompt: `Match data (JSON):\n${JSON.stringify(context)}\n\nQuestion: ${question}`,
      temperature: 0,
      timeoutMs: 10000,
    });

    return answer;
  } catch (err) {
    const localAnswer = answerFromLocalStats(question, context);
    if (localAnswer) {
      return localAnswer;
    }

    if (err && err.statusCode === 429) {
      throw createHttpError(
        429,
        "Ask the Match is temporarily busy (rate limit). Please try again shortly."
      );
    }
    throw createHttpError(502, "Failed to answer question right now. Please try again.");
  }
}

module.exports = {
  askMatchQuestion,
  buildMatchStatsContext,
};
