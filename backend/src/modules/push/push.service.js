const webPush = require("web-push");
const PushSubscription = require("./push.model");

let vapidConfigured = false;
let vapidWarned = false;

function ensureVapidConfigured() {
  if (vapidConfigured) return true;
  const publicKey = (process.env.VAPID_PUBLIC_KEY || "").trim();
  const privateKey = (process.env.VAPID_PRIVATE_KEY || "").trim();
  const subject = (process.env.VAPID_SUBJECT || "mailto:admin@krikbuzz-live.app").trim();

  if (!publicKey || !privateKey) {
    return false;
  }

  try {
    webPush.setVapidDetails(subject, publicKey, privateKey);
    vapidConfigured = true;
    return true;
  } catch (err) {
    if (!vapidWarned) {
      vapidWarned = true;
      console.warn("Invalid VAPID config — push notifications disabled:", err.message);
    }
    return false;
  }
}

function getPublicKey() {
  const key = (process.env.VAPID_PUBLIC_KEY || "").trim();
  return key || null;
}

async function saveSubscription(matchId, subscription) {
  const { endpoint, keys } = subscription || {};
  if (!endpoint || !keys?.p256dh || !keys?.auth) {
    const err = new Error("Invalid push subscription object");
    err.statusCode = 400;
    throw err;
  }

  const doc = await PushSubscription.findOneAndUpdate(
    { matchId, endpoint },
    {
      $set: {
        matchId,
        endpoint,
        keys: { p256dh: keys.p256dh, auth: keys.auth },
      },
    },
    { upsert: true, returnDocument: "after" }
  );

  return doc;
}

async function removeSubscription(matchId, endpoint) {
  if (!endpoint) return { deletedCount: 0 };
  return PushSubscription.deleteOne({ matchId, endpoint });
}

function sendWicketNotificationInBackground(ball) {
  if (!ball || !ball.wicket) return;
  if (!ensureVapidConfigured()) return;

  const plainBall = ball.toObject ? ball.toObject() : ball;
  const score = plainBall.scoreboard || { runs: 0, wickets: 0, overs: "0.0" };

  const payload = JSON.stringify({
    title: `WICKET! ${plainBall.batter} is OUT`,
    body: `${plainBall.bowler} strikes (${plainBall.dismissalType || "out"}) · ${score.runs}/${score.wickets} (${score.overs} ov)`,
    matchId: plainBall.matchId,
    url: `/match/${encodeURIComponent(plainBall.matchId)}`,
    tag: `wicket-${plainBall.matchId}-${plainBall.seq}`,
  });

  // Fire-and-forget so live ball broadcast is never slowed down
  setImmediate(async () => {
    try {
      const subs = await PushSubscription.find({
        matchId: plainBall.matchId,
      }).lean();

      if (subs.length === 0) return;

      await Promise.allSettled(
        subs.map(async (sub) => {
          try {
            await webPush.sendNotification(
              { endpoint: sub.endpoint, keys: sub.keys },
              payload
            );
          } catch (err) {
            // Remove expired / unsubscribed browser endpoints automatically
            if (err && (err.statusCode === 404 || err.statusCode === 410)) {
              await PushSubscription.deleteOne({ _id: sub._id });
            } else {
              console.warn("Web push send failed:", err.message);
            }
          }
        })
      );
    } catch (err) {
      console.warn("Web push dispatch error:", err.message);
    }
  });
}

module.exports = {
  getPublicKey,
  saveSubscription,
  removeSubscription,
  sendWicketNotificationInBackground,
};
