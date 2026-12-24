const Prediction = require("../predictions/prediction.model");

async function getLeaderboard(matchId, limit = 50) {
  const rows = await Prediction.aggregate([
    {
      $match: {
        matchId,
        status: "scored",
      },
    },
    {
      $group: {
        _id: "$userId",
        points: { $sum: "$points" },
        totalPredictions: { $sum: 1 },
        exactHits: {
          $sum: {
            $cond: [{ $eq: ["$points", 10] }, 1, 0],
          },
        },
        nearHits: {
          $sum: {
            $cond: [{ $eq: ["$points", 3] }, 1, 0],
          },
        },
      },
    },
    {
      $sort: {
        points: -1,
        exactHits: -1,
        totalPredictions: 1,
      },
    },
    {
      $limit: limit,
    },
    {
      $lookup: {
        from: "users",
        localField: "_id",
        foreignField: "_id",
        as: "user",
      },
    },
    {
      $unwind: {
        path: "$user",
        preserveNullAndEmptyArrays: true,
      },
    },
    {
      $project: {
        _id: 0,
        userId: { $toString: "$_id" },
        name: { $ifNull: ["$user.name", "Fan"] },
        points: 1,
        totalPredictions: 1,
        exactHits: 1,
        nearHits: 1,
      },
    },
  ]);

  return rows.map((row, index) => ({
    rank: index + 1,
    ...row,
  }));
}

module.exports = {
  getLeaderboard,
};
