const PREDICTION_BUCKETS = Object.freeze(["0-5", "6-10", "11+"]);

function getBucketForRuns(runs) {
  if (runs <= 5) return "0-5";
  if (runs <= 10) return "6-10";
  return "11+";
}

function scorePrediction(predictedBucket, actualRuns) {
  const actualBucket = getBucketForRuns(actualRuns);
  const predictedIndex = PREDICTION_BUCKETS.indexOf(predictedBucket);
  const actualIndex = PREDICTION_BUCKETS.indexOf(actualBucket);

  if (predictedIndex === -1 || actualIndex === -1) {
    return { actualBucket, points: 0 };
  }

  const diff = Math.abs(predictedIndex - actualIndex);
  if (diff === 0) return { actualBucket, points: 10 };
  if (diff === 1) return { actualBucket, points: 3 };
  return { actualBucket, points: 0 };
}

module.exports = {
  PREDICTION_BUCKETS,
  getBucketForRuns,
  scorePrediction,
};
