const Match = require("../modules/matches/match.model");
const Ball = require("../modules/balls/ball.model");
const { simulateDelivery } = require("./ball-simulator");

const TEAMS = {
  IND: {
    name: "IND",
    batters: [
      { name: "Rohit Sharma", battingRating: 5, bowlingRating: 1 },
      { name: "Virat Kohli", battingRating: 5, bowlingRating: 1 },
      { name: "Suryakumar Yadav", battingRating: 5, bowlingRating: 1 },
      { name: "KL Rahul", battingRating: 4, bowlingRating: 1 },
      { name: "Hardik Pandya", battingRating: 4, bowlingRating: 3 },
      { name: "Ravindra Jadeja", battingRating: 3, bowlingRating: 4 },
      { name: "Rishabh Pant", battingRating: 4, bowlingRating: 1 },
      { name: "Axar Patel", battingRating: 3, bowlingRating: 4 },
      { name: "Jasprit Bumrah", battingRating: 1, bowlingRating: 5 },
      { name: "Mohammed Shami", battingRating: 1, bowlingRating: 4 },
      { name: "Arshdeep Singh", battingRating: 1, bowlingRating: 4 },
    ],
    bowlers: [
      { name: "Jasprit Bumrah", battingRating: 1, bowlingRating: 5 },
      { name: "Arshdeep Singh", battingRating: 1, bowlingRating: 4 },
      { name: "Hardik Pandya", battingRating: 4, bowlingRating: 3 },
      { name: "Ravindra Jadeja", battingRating: 3, bowlingRating: 4 },
      { name: "Mohammed Shami", battingRating: 1, bowlingRating: 4 },
    ],
  },
  AUS: {
    name: "AUS",
    batters: [
      { name: "David Warner", battingRating: 5, bowlingRating: 1 },
      { name: "Travis Head", battingRating: 5, bowlingRating: 2 },
      { name: "Mitchell Marsh", battingRating: 4, bowlingRating: 2 },
      { name: "Steve Smith", battingRating: 4, bowlingRating: 1 },
      { name: "Glenn Maxwell", battingRating: 4, bowlingRating: 3 },
      { name: "Marcus Stoinis", battingRating: 3, bowlingRating: 3 },
      { name: "Josh Inglis", battingRating: 3, bowlingRating: 1 },
      { name: "Pat Cummins", battingRating: 2, bowlingRating: 5 },
      { name: "Mitchell Starc", battingRating: 2, bowlingRating: 4 },
      { name: "Adam Zampa", battingRating: 1, bowlingRating: 4 },
      { name: "Josh Hazlewood", battingRating: 1, bowlingRating: 4 },
    ],
    bowlers: [
      { name: "Pat Cummins", battingRating: 2, bowlingRating: 5 },
      { name: "Mitchell Starc", battingRating: 2, bowlingRating: 4 },
      { name: "Josh Hazlewood", battingRating: 1, bowlingRating: 4 },
      { name: "Adam Zampa", battingRating: 1, bowlingRating: 4 },
      { name: "Glenn Maxwell", battingRating: 4, bowlingRating: 2 },
    ],
  },
};

function formatOvers(legalBalls) {
  return `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
}

function calcRunRate(runs, legalBalls) {
  if (legalBalls === 0) return 0;
  return Number((runs / (legalBalls / 6)).toFixed(2));
}

function getTeamLineup(teamKey) {
  return TEAMS[teamKey] || TEAMS.IND;
}

async function ensureDemoMatch() {
  const existing = await Match.findOne({ matchId: "demo" });
  if (existing) {
    // Self-heal lastSeq if a previous process stopped between Ball.create and match.save
    const latestBall = await Ball.findOne({ matchId: "demo" })
      .sort({ seq: -1 })
      .select("seq")
      .lean();
    if (latestBall && latestBall.seq > (existing.lastSeq || 0)) {
      existing.lastSeq = latestBall.seq;
      await existing.save();
    }
    return existing;
  }

  const batting = TEAMS.IND;
  const bowling = TEAMS.AUS;

  return Match.create({
    matchId: "demo",
    title: "IND vs AUS - Live Demo",
    teamA: "IND",
    teamB: "AUS",
    status: "live",
    maxOvers: Number(process.env.DEMO_MAX_OVERS) || 20,
    loop: 1,
    lastSeq: 0,
    innings: 1,
    target: null,
    battingTeam: batting.name,
    bowlingTeam: bowling.name,
    score: { runs: 0, wickets: 0, legalBalls: 0, overs: "0.0", runRate: 0 },
    innings1Score: null,
    currentOver: 1,
    striker: batting.batters[0],
    nonStriker: batting.batters[1],
    bowler: bowling.bowlers[0],
    nextBatterIndex: 2,
    nextBowlerIndex: 1,
  });
}

// Simple per-match lock so overlapping timer/API calls never collide on seq
const activeLocks = new Set();

async function simulateNextBall(matchId, hooks = {}) {
  if (activeLocks.has(matchId)) {
    return null;
  }

  activeLocks.add(matchId);

  try {
    const match = await Match.findOne({ matchId });
    if (!match) {
      const err = new Error(`Match '${matchId}' not found`);
      err.statusCode = 404;
      throw err;
    }

    const battingLineup = getTeamLineup(match.battingTeam).batters;
    const bowlingLineup = getTeamLineup(match.bowlingTeam).bowlers;

    const delivery = simulateDelivery(
      match.striker.battingRating,
      match.bowler.bowlingRating
    );

    const seq = match.lastSeq + 1;
    const innings = match.innings;
    const over = match.currentOver;

    const prevLegalBalls = match.score.legalBalls;
    const newLegalBalls = delivery.isLegal ? prevLegalBalls + 1 : prevLegalBalls;
    const ballInOver = delivery.isLegal
      ? ((newLegalBalls - 1) % 6) + 1
      : (prevLegalBalls % 6) + 1;

    const newRuns = match.score.runs + delivery.totalRuns;
    const newWickets = delivery.wicket
      ? match.score.wickets + 1
      : match.score.wickets;

    const scoreboard = {
      runs: newRuns,
      wickets: newWickets,
      legalBalls: newLegalBalls,
      overs: formatOvers(newLegalBalls),
      runRate: calcRunRate(newRuns, newLegalBalls),
    };

    const overLabel = `${over - 1}.${ballInOver}`;

    const ball = await Ball.create({
      matchId: match.matchId,
      seq,
      loop: match.loop,
      innings,
      over,
      ballInOver,
      overLabel,
      batter: match.striker.name,
      bowler: match.bowler.name,
      outcome: delivery.outcome,
      ratingDiff: delivery.ratingDiff,
      runsOffBat: delivery.runsOffBat,
      extras: delivery.extras,
      extraType: delivery.extraType,
      totalRuns: delivery.totalRuns,
      isLegal: delivery.isLegal,
      wicket: delivery.wicket,
      dismissalType: delivery.dismissalType,
      scoreboard,
    });

    // Update live match state
    match.lastSeq = seq;
    match.score = scoreboard;

    const overCompleted = delivery.isLegal && newLegalBalls % 6 === 0;
    const maxLegalBalls = match.maxOvers * 6;

    // Strike rotation on odd runs
    if (!delivery.wicket && (delivery.runsOffBat === 1 || delivery.runsOffBat === 3)) {
      const temp = match.striker;
      match.striker = match.nonStriker;
      match.nonStriker = temp;
    }

    // Bring in next batter on wicket (if not all out)
    if (delivery.wicket && newWickets < 10 && match.nextBatterIndex < battingLineup.length) {
      match.striker = battingLineup[match.nextBatterIndex];
      match.nextBatterIndex += 1;
    }

    const allOut = newWickets >= 10;
    const oversFinished = newLegalBalls >= maxLegalBalls;
    const targetChased = match.innings === 2 && match.target !== null && newRuns >= match.target;
    const inningsEnded = allOut || oversFinished || targetChased;

    if (inningsEnded) {
      if (match.innings === 1) {
        // Switch to innings 2
        match.innings1Score = scoreboard;
        match.target = scoreboard.runs + 1;
        match.innings = 2;

        const nextBattingKey = match.battingTeam === match.teamA ? match.teamB : match.teamA;
        const nextBowlingKey = match.battingTeam;
        const nextBatting = getTeamLineup(nextBattingKey);
        const nextBowling = getTeamLineup(nextBowlingKey);

        match.battingTeam = nextBatting.name;
        match.bowlingTeam = nextBowling.name;
        match.score = { runs: 0, wickets: 0, legalBalls: 0, overs: "0.0", runRate: 0 };
        match.currentOver = 1;
        match.striker = nextBatting.batters[0];
        match.nonStriker = nextBatting.batters[1];
        match.bowler = nextBowling.bowlers[0];
        match.nextBatterIndex = 2;
        match.nextBowlerIndex = 1;
      } else {
        // Loop forever for demo match — keep lastSeq monotonically increasing!
        const firstBatting = getTeamLineup(match.teamA);
        const firstBowling = getTeamLineup(match.teamB);

        match.loop += 1;
        match.innings = 1;
        match.target = null;
        match.innings1Score = null;
        match.battingTeam = firstBatting.name;
        match.bowlingTeam = firstBowling.name;
        match.score = { runs: 0, wickets: 0, legalBalls: 0, overs: "0.0", runRate: 0 };
        match.currentOver = 1;
        match.striker = firstBatting.batters[0];
        match.nonStriker = firstBatting.batters[1];
        match.bowler = firstBowling.bowlers[0];
        match.nextBatterIndex = 2;
        match.nextBowlerIndex = 1;
      }
    } else if (overCompleted) {
      // Rotate strike and bowler at end of over
      const temp = match.striker;
      match.striker = match.nonStriker;
      match.nonStriker = temp;

      match.bowler = bowlingLineup[match.nextBowlerIndex % bowlingLineup.length];
      match.nextBowlerIndex += 1;
      match.currentOver += 1;
    }

    await match.save();

    if (typeof hooks.onBall === "function") {
      hooks.onBall(ball, match);
    }

    if (overCompleted && typeof hooks.onOverComplete === "function") {
      hooks.onOverComplete({
        matchId: match.matchId,
        loop: ball.loop,
        innings: ball.innings,
        over: ball.over,
      });
    }

    return { ball, match, overCompleted, inningsEnded };
  } finally {
    activeLocks.delete(matchId);
  }
}

module.exports = {
  ensureDemoMatch,
  simulateNextBall,
};
