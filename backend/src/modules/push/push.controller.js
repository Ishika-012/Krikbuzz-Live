const pushService = require("./push.service");

function getVapidPublicKey(req, res) {
  const publicKey = pushService.getPublicKey();
  if (!publicKey) {
    return res.status(503).json({
      error: "Web push notifications are not configured on this server",
    });
  }
  return res.status(200).json({ publicKey });
}

async function subscribe(req, res, next) {
  try {
    const { id: matchId } = req.params;
    const subscription = req.body?.subscription || req.body;
    await pushService.saveSubscription(matchId, subscription);
    return res.status(201).json({ subscribed: true });
  } catch (err) {
    next(err);
  }
}

async function unsubscribe(req, res, next) {
  try {
    const { id: matchId } = req.params;
    const endpoint = req.body?.endpoint;
    await pushService.removeSubscription(matchId, endpoint);
    return res.status(200).json({ subscribed: false });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getVapidPublicKey,
  subscribe,
  unsubscribe,
};
