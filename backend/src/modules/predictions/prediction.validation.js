const { z } = require("zod");
const { PREDICTION_BUCKETS } = require("../../constants/prediction-buckets");

const createPredictionSchema = z.object({
  innings: z.number().int().min(1).max(2),
  over: z.number().int().min(1),
  bucket: z.enum(PREDICTION_BUCKETS, {
    error: "Bucket must be one of: 0-5, 6-10, 11+",
  }),
});

module.exports = {
  createPredictionSchema,
};
