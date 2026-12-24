// Lookup table for rating difference D = batterRating - bowlerRating (-4 to +4).
// Every row sums strictly to 100%.
const PROBABILITY_TABLE = {
  "-4": { dot: 46, one: 22, two: 5,  three: 1, four: 4,  six: 2,  wicket: 15, extra: 5 },
  "-3": { dot: 42, one: 25, two: 7,  three: 1, four: 6,  six: 3,  wicket: 11, extra: 5 },
  "-2": { dot: 38, one: 28, two: 9,  three: 1, four: 7,  six: 4,  wicket: 8,  extra: 5 },
  "-1": { dot: 34, one: 29, two: 11, three: 2, four: 9,  six: 5,  wicket: 5,  extra: 5 },
  "0":  { dot: 30, one: 30, two: 12, three: 2, four: 11, six: 6,  wicket: 4,  extra: 5 },
  "1":  { dot: 24, one: 29, two: 14, three: 3, four: 14, six: 8,  wicket: 3,  extra: 5 },
  "2":  { dot: 18, one: 28, two: 16, three: 3, four: 17, six: 11, wicket: 2,  extra: 5 },
  "3":  { dot: 14, one: 24, two: 15, three: 4, four: 20, six: 16, wicket: 2,  extra: 5 },
  "4":  { dot: 10, one: 20, two: 14, three: 4, four: 24, six: 21, wicket: 2,  extra: 5 },
};

const DISMISSAL_TYPES = ["bowled", "caught", "lbw", "run out", "caught behind"];

function getOutcomeProbabilities(batterRating, bowlerRating) {
  const ratingDiff = batterRating - bowlerRating;
  const weights = PROBABILITY_TABLE[String(ratingDiff)];

  const probabilities = Object.entries(weights).map(([name, probability]) => ({
    name,
    probability,
  }));

  return { ratingDiff, probabilities };
}

function selectOutcome(probabilities) {
  const random = Math.random() * 100;
  let cumulative = 0;

  for (const outcome of probabilities) {
    cumulative += outcome.probability;
    if (random < cumulative) {
      return outcome.name;
    }
  }

  // Fallback against floating-point edge case (e.g., cumulative = 99.9999999)
  return probabilities[probabilities.length - 1].name;
}

function mapOutcomeToDelivery(outcome) {
  switch (outcome) {
    case "dot":
      return { runsOffBat: 0, extras: 0, extraType: null, isLegal: true, wicket: false, dismissalType: null };
    case "one":
      return { runsOffBat: 1, extras: 0, extraType: null, isLegal: true, wicket: false, dismissalType: null };
    case "two":
      return { runsOffBat: 2, extras: 0, extraType: null, isLegal: true, wicket: false, dismissalType: null };
    case "three":
      return { runsOffBat: 3, extras: 0, extraType: null, isLegal: true, wicket: false, dismissalType: null };
    case "four":
      return { runsOffBat: 4, extras: 0, extraType: null, isLegal: true, wicket: false, dismissalType: null };
    case "six":
      return { runsOffBat: 6, extras: 0, extraType: null, isLegal: true, wicket: false, dismissalType: null };
    case "wicket": {
      const dismissalType = DISMISSAL_TYPES[Math.floor(Math.random() * DISMISSAL_TYPES.length)];
      return { runsOffBat: 0, extras: 0, extraType: null, isLegal: true, wicket: true, dismissalType };
    }
    case "extra": {
      const extraType = Math.random() < 0.7 ? "wide" : "noball";
      return { runsOffBat: 0, extras: 1, extraType, isLegal: false, wicket: false, dismissalType: null };
    }
    default:
      return { runsOffBat: 0, extras: 0, extraType: null, isLegal: true, wicket: false, dismissalType: null };
  }
}

function simulateDelivery(batterRating, bowlerRating) {
  const { ratingDiff, probabilities } = getOutcomeProbabilities(batterRating, bowlerRating);
  const outcome = selectOutcome(probabilities);
  const delivery = mapOutcomeToDelivery(outcome);

  return {
    outcome,
    ratingDiff,
    ...delivery,
    totalRuns: delivery.runsOffBat + delivery.extras,
  };
}

module.exports = {
  PROBABILITY_TABLE,
  getOutcomeProbabilities,
  selectOutcome,
  simulateDelivery,
};
