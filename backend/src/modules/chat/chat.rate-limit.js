const WINDOW_MS = 10 * 1000; // 10 seconds
const MAX_MESSAGES = 5;

// Map of userId -> array of timestamps (ms) within the active window
const userMessageTimestamps = new Map();

function chatRateLimit(req, res, next) {
  const userId = req.user?.id;
  if (!userId) {
    return res.status(401).json({ error: "Authentication required" });
  }

  const now = Date.now();
  const windowStart = now - WINDOW_MS;
  const recent = (userMessageTimestamps.get(userId) || []).filter(
    (ts) => ts > windowStart
  );

  if (recent.length >= MAX_MESSAGES) {
    const oldestInWindow = recent[0];
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldestInWindow + WINDOW_MS - now) / 1000)
    );
    res.set("Retry-After", String(retryAfterSeconds));
    return res.status(429).json({
      error: `Rate limit exceeded: max ${MAX_MESSAGES} messages per 10 seconds. Try again in ${retryAfterSeconds}s.`,
      retryAfterSeconds,
    });
  }

  recent.push(now);
  userMessageTimestamps.set(userId, recent);
  next();
}

function resetRateLimitStore() {
  userMessageTimestamps.clear();
}

module.exports = {
  chatRateLimit,
  resetRateLimitStore,
  MAX_MESSAGES,
  WINDOW_MS,
};
