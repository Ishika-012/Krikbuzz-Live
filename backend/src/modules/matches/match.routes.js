const express = require("express");
const authenticate = require("../../middleware/authenticate");
const authorizeRole = require("../../middleware/authorize-role");
const { ROLES } = require("../../constants/roles");
const { listMatches, getBalls, simulateBall } = require("./match.controller");

const router = express.Router();

router.get("/", listMatches);
router.get("/:id/balls", getBalls);
router.post("/:id/simulate", authenticate, authorizeRole(ROLES.ADMIN), simulateBall);

module.exports = router;
