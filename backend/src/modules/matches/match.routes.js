const express = require("express");
const authenticate = require("../../middleware/authenticate");
const authorizeRole = require("../../middleware/authorize-role");
const { ROLES } = require("../../constants/roles");
const {
  listMatches,
  getBalls,
  simulateBall,
  pauseMatchSimulator,
  resumeMatchSimulator,
  getMatchSimulatorStatus,
} = require("./match.controller");

const router = express.Router();

router.get("/", listMatches);
router.get("/:id/balls", getBalls);
router.post("/:id/simulate", authenticate, authorizeRole(ROLES.ADMIN), simulateBall);
router.post("/:id/simulator/pause", authenticate, authorizeRole(ROLES.ADMIN), pauseMatchSimulator);
router.post("/:id/simulator/resume", authenticate, authorizeRole(ROLES.ADMIN), resumeMatchSimulator);
router.get("/:id/simulator/status", authenticate, authorizeRole(ROLES.ADMIN), getMatchSimulatorStatus);

module.exports = router;
