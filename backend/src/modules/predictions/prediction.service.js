const Match = require("../matches/match.model");
const Ball = require("../balls/ball.model");
const Prediction = require("./prediction.model");
const { scorePrediction } = require("../../constants/prediction-buckets");

function createHttpError(statusCode, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

async function createPrediction({ matchId, userId, innings, over, bucket }) {
  const match = await Match.findOne({ matchId }).lean();
  if (!match) {
    throw createHttpError(404, `Match '${matchId}' not found`);
  }

  if (over > match.maxOvers) {
    throw createHttpError(400, `Over must be between 1 and ${match.maxOvers}`);
  }

  // Predictions are locked as soon as the over starts (or has already passed)
  if (
    innings < match.innings ||
    (innings === match.innings && over <= match.currentOver)
  ) {
    throw createHttpError(
      409,
      `Predictions for Innings ${innings}, Over ${over} are locked`
    );
  }

  try {
    const prediction = await Prediction.create({
      matchId: match.matchId,
      loop: match.loop,
      userId,
      innings,
      over,
      bucket,
      status: "pending",
    });

    return prediction;
  } catch (err) {
    if (err && err.code === 11000) {
      throw createHttpError(
        409,
        `You have already predicted Innings ${innings}, Over ${over}`
      );
    }
    throw err;
  }
}

async function getUserPredictions(matchId, userId) {
  return Prediction.find({ matchId, userId })
    .sort({ createdAt: -1 })
    .lean();
}

async function scoreCompletedOver({ matchId, loop, innings, over }) {
  const overBalls = await Ball.find({ matchId, loop, innings, over })
    .select("totalRuns")
    .lean();

  if (overBalls.length === 0) {
    return { scoredCount: 0, actualRuns: 0, actualBucket: null };
  }

  const actualRuns = overBalls.reduce(
    (sum, ball) => sum + (ball.totalRuns || 0),
    0
  );

  const pendingPredictions = await Prediction.find({
    matchId,
    loop,
    innings,
    over,
    status: "pending",
  });

  if (pendingPredictions.length === 0) {
    const { actualBucket } = scorePrediction("0-5", actualRuns);
    return { scoredCount: 0, actualRuns, actualBucket };
  }

  const now = new Date();
  let lastBucket = null;

  const ops = pendingPredictions.map((pred) => {
    const { actualBucket, points } = scorePrediction(pred.bucket, actualRuns);
    lastBucket = actualBucket;

    return {
      updateOne: {
        filter: { _id: pred._id, status: "pending" },
        update: {
          $set: {
            status: "scored",
            actualRuns,
            actualBucket,
            points,
            scoredAt: now,
          },
        },
      },
    };
  });

  await Prediction.bulkWrite(ops);

  return {
    scoredCount: pendingPredictions.length,
    actualRuns,
    actualBucket: lastBucket,
  };
}

module.exports = {
  createPrediction,
  getUserPredictions,
  scoreCompletedOver,
};
