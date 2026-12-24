const mongoose = require("mongoose");

const ballSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      index: true,
    },
    seq: {
      type: Number,
      required: true,
    },
    loop: {
      type: Number,
      default: 1,
    },
    innings: {
      type: Number,
      enum: [1, 2],
      required: true,
    },
    over: {
      type: Number,
      required: true,
    },
    ballInOver: {
      type: Number,
      required: true,
    },
    overLabel: {
      type: String,
      required: true,
    },
    batter: {
      type: String,
      required: true,
    },
    bowler: {
      type: String,
      required: true,
    },
    outcome: {
      type: String,
      enum: ["dot", "one", "two", "three", "four", "six", "wicket", "extra"],
      required: true,
    },
    ratingDiff: {
      type: Number,
      required: true,
    },
    runsOffBat: {
      type: Number,
      default: 0,
    },
    extras: {
      type: Number,
      default: 0,
    },
    extraType: {
      type: String,
      enum: ["wide", "noball", null],
      default: null,
    },
    totalRuns: {
      type: Number,
      required: true,
    },
    isLegal: {
      type: Boolean,
      required: true,
    },
    wicket: {
      type: Boolean,
      default: false,
    },
    dismissalType: {
      type: String,
      default: null,
    },
    commentary: {
      type: String,
      default: null,
    },
    scoreboard: {
      runs: { type: Number, required: true },
      wickets: { type: Number, required: true },
      legalBalls: { type: Number, required: true },
      overs: { type: String, required: true },
      runRate: { type: Number, required: true },
    },
  },
  { timestamps: true }
);

// Guarantees strictly ordered, duplicate-free sequence numbers per match
ballSchema.index({ matchId: 1, seq: 1 }, { unique: true });

const Ball = mongoose.model("Ball", ballSchema);

module.exports = Ball;
