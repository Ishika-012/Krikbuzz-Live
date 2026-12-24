const express = require("express");
const authenticate = require("../../middleware/authenticate");
const validate = require("../../middleware/validate");
const { createPredictionSchema } = require("./prediction.validation");
const { createPrediction, getMyPredictions } = require("./prediction.controller");

const router = express.Router();

router.post(
  "/:id/predictions",
  authenticate,
  validate(createPredictionSchema),
  createPrediction
);

router.get("/:id/predictions/me", authenticate, getMyPredictions);

module.exports = router;
