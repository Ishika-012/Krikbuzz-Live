const predictionService = require("./prediction.service");

async function createPrediction(req, res, next) {
  try {
    const { id: matchId } = req.params;
    const { innings, over, bucket } = req.body;

    const prediction = await predictionService.createPrediction({
      matchId,
      userId: req.user.id,
      innings,
      over,
      bucket,
    });

    return res.status(201).json({ prediction });
  } catch (err) {
    next(err);
  }
}

async function getMyPredictions(req, res, next) {
  try {
    const { id: matchId } = req.params;
    const predictions = await predictionService.getUserPredictions(
      matchId,
      req.user.id
    );

    return res.status(200).json({ predictions });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  createPrediction,
  getMyPredictions,
};
