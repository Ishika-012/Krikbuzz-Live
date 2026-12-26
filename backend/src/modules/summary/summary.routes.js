const express = require("express");
const { getLatestSummary, getMatchSummaries } = require("./summary.service");

const router = express.Router();

router.get("/:id/summary", (req, res) => {
  const summary = getLatestSummary(req.params.id);
  const summaries = getMatchSummaries(req.params.id);
  return res.status(200).json({ summary, summaries });
});

module.exports = router;
