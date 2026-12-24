const Match = require("./match.model");

async function getAllMatches() {
  return Match.find().sort({ createdAt: 1 }).lean();
}

async function getMatchById(matchId) {
  return Match.findOne({ matchId }).lean();
}

module.exports = {
  getAllMatches,
  getMatchById,
};
