const mongoose = require("mongoose");

const pushSubscriptionSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      index: true,
      trim: true,
    },
    endpoint: {
      type: String,
      required: true,
      trim: true,
    },
    keys: {
      p256dh: { type: String, required: true },
      auth: { type: String, required: true },
    },
  },
  { timestamps: true }
);

// One subscription per browser endpoint per match
pushSubscriptionSchema.index({ matchId: 1, endpoint: 1 }, { unique: true });

const PushSubscription = mongoose.model(
  "PushSubscription",
  pushSubscriptionSchema
);

module.exports = PushSubscription;
