const matchService = require("./match.service");
const ballService = require("../balls/ball.service");
const { simulateNextBall } = require("../../simulator/simulator.service");
const { broadcastBall } = require("../../websocket/websocket.server");
const { scoreCompletedOver } = require("../predictions/prediction.service");
const { attachCommentaryInBackground } = require("../commentary/commentary.service");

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

    broadcastBall(result.ball, result.match);
    attachCommentaryInBackground(result.ball);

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

module.exports = {
  listMatches,
  getBalls,
  simulateBall,
};
