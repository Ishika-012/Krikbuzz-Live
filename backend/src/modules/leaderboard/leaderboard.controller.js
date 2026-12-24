const leaderboardService = require("./leaderboard.service");

async function getLeaderboard(req, res, next) {
  try {
    const { id: matchId } = req.params;
    const leaderboard = await leaderboardService.getLeaderboard(matchId);
    return res.status(200).json({ leaderboard });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getLeaderboard,
};
