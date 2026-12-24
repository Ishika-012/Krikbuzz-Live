const mongoose = require("mongoose");

const playerRefSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    battingRating: { type: Number, required: true, min: 1, max: 5 },
    bowlingRating: { type: Number, required: true, min: 1, max: 5 },
  },
  { _id: false }
);

const scoreSnapshotSchema = new mongoose.Schema(
  {
    runs: { type: Number, default: 0 },
    wickets: { type: Number, default: 0 },
    legalBalls: { type: Number, default: 0 },
    overs: { type: String, default: "0.0" },
    runRate: { type: Number, default: 0 },
  },
  { _id: false }
);

const matchSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    title: {
      type: String,
      required: true,
    },
    teamA: {
      type: String,
      required: true,
    },
    teamB: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: ["live", "completed"],
      default: "live",
    },
    maxOvers: {
      type: Number,
      default: 20,
    },
    loop: {
      type: Number,
      default: 1,
    },
    lastSeq: {
      type: Number,
      default: 0,
    },
    innings: {
      type: Number,
      enum: [1, 2],
      default: 1,
    },
    target: {
      type: Number,
      default: null,
    },
    battingTeam: {
      type: String,
      required: true,
    },
    bowlingTeam: {
      type: String,
      required: true,
    },
    score: {
      type: scoreSnapshotSchema,
      default: () => ({}),
    },
    innings1Score: {
      type: scoreSnapshotSchema,
      default: null,
    },
    currentOver: {
      type: Number,
      default: 1,
    },
    striker: {
      type: playerRefSchema,
      required: true,
    },
    nonStriker: {
      type: playerRefSchema,
      required: true,
    },
    bowler: {
      type: playerRefSchema,
      required: true,
    },
    nextBatterIndex: {
      type: Number,
      default: 2,
    },
    nextBowlerIndex: {
      type: Number,
      default: 1,
    },
  },
  { timestamps: true }
);

const Match = mongoose.model("Match", matchSchema);

module.exports = Match;
