const Ball = require("./ball.model");

async function getBallsSince(matchId, since = 0) {
  const parsedSince = Number.isFinite(Number(since)) ? Number(since) : 0;

  return Ball.find({
    matchId,
    seq: { $gt: parsedSince },
  })
    .sort({ seq: 1 })
    .lean();
}

module.exports = {
  getBallsSince,
};
