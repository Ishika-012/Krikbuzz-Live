const mongoose = require("mongoose");
const { PREDICTION_BUCKETS } = require("../../constants/prediction-buckets");

const predictionSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      index: true,
      trim: true,
    },
    loop: {
      type: Number,
      default: 1,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    innings: {
      type: Number,
      enum: [1, 2],
      required: true,
    },
    over: {
      type: Number,
      required: true,
      min: 1,
    },
    bucket: {
      type: String,
      enum: PREDICTION_BUCKETS,
      required: true,
    },
    status: {
      type: String,
      enum: ["pending", "scored"],
      default: "pending",
    },
    actualRuns: {
      type: Number,
      default: null,
    },
    actualBucket: {
      type: String,
      enum: [...PREDICTION_BUCKETS, null],
      default: null,
    },
    points: {
      type: Number,
      default: 0,
    },
    scoredAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

// Guarantees one prediction per fan per over (per match loop)
predictionSchema.index(
  { matchId: 1, loop: 1, innings: 1, over: 1, userId: 1 },
  { unique: true }
);

const Prediction = mongoose.model("Prediction", predictionSchema);

module.exports = Prediction;
