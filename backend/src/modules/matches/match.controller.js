const matchService = require("./match.service");
const ballService = require("../balls/ball.service");
const { simulateNextBall } = require("../../simulator/simulator.service");
const {
  pauseSimulator,
  resumeSimulator,
  getSimulatorStatus,
} = require("../../simulator/simulator.scheduler");
const { broadcastBall, broadcastToMatch } = require("../../websocket/websocket.server");
const { scoreCompletedOver } = require("../predictions/prediction.service");
const { attachCommentaryInBackground } = require("../commentary/commentary.service");
const { sendWicketNotificationInBackground } = require("../push/push.service");
const { generateInningsSummaryInBackground } = require("../summary/summary.service");

const listMatches = async (req, res, next) => {
  try {
    const matches = await matchService.getAllMatches();
    return res.status(200).json({ matches });
  } catch (err) {
    next(err);
  }
}

const getBalls = async (req, res, next) => {
  try {
    const { id } = req.params;
    const since = req.query.since !== undefined ? Number(req.query.since) : 0;

    if (!Number.isFinite(since) || since < 0) {
      return res.status(400).json({ error: "Query parameter 'since' must be a non-negative number" });
    }

    const balls = await ballService.getBallsSince(id, since);
    return res.status(200).json({ balls });
  } catch (err) {
    next(err);
  }
}

const simulateBall = async (req, res, next) => {
  try {
    const { id } = req.params;
    const result = await simulateNextBall(id);

    if (!result) {
      return res.status(409).json({ error: "A ball is already being simulated for this match, try again" });
    }

    broadcastBall(result.ball, result.match, result.lastResult);
    attachCommentaryInBackground(result.ball);
    sendWicketNotificationInBackground(result.ball);

    if (result.inningsEnded) {
      generateInningsSummaryInBackground({
        matchId: result.ball.matchId,
        loop: result.ball.loop,
        innings: result.ball.innings,
        battingTeam:
          result.ball.innings === 1 ? result.match.teamA : result.match.teamB,
      });
    }

    if (result.overCompleted) {
      await scoreCompletedOver({
        matchId: result.ball.matchId,
        loop: result.ball.loop,
        innings: result.ball.innings,
        over: result.ball.over,
      });
    }

    return res.status(200).json({
      ball: result.ball,
      scoreboard: result.match.score,
    });
  } catch (err) {
    next(err);
  }
}

const pauseMatchSimulator = async (req, res, next) => {
  try {
    const { id } = req.params;
    pauseSimulator();
    broadcastToMatch(id, { type: "simulator_status", matchId: id, running: false });
    return res.status(200).json({ running: false, message: "Simulator paused" });
  } catch (err) {
    next(err);
  }
};

const resumeMatchSimulator = async (req, res, next) => {
  try {
    const { id } = req.params;
    await resumeSimulator();
    broadcastToMatch(id, { type: "simulator_status", matchId: id, running: true });
    return res.status(200).json({ running: true, message: "Simulator resumed" });
  } catch (err) {
    next(err);
  }
};

const getMatchSimulatorStatus = async (req, res, next) => {
  try {
    return res.status(200).json(getSimulatorStatus());
  } catch (err) {
    next(err);
  }
};

module.exports = {
  listMatches,
  getBalls,
  simulateBall,
  pauseMatchSimulator,
  resumeMatchSimulator,
  getMatchSimulatorStatus,
};
