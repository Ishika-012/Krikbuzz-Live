const express = require("express");
const { getLeaderboard } = require("./leaderboard.controller");

const router = express.Router();

router.get("/:id/leaderboard", getLeaderboard);

module.exports = router;
