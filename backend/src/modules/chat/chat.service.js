const Match = require("../matches/match.model");
const ChatMessage = require("./chat.model");
const { generateGeminiJson } = require("../../utils/gemini");

function createHttpError(statusCode, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

const MODERATION_SYSTEM_INSTRUCTION = `
You are a strict chat moderator for a live cricket fan chat room.
Decide whether the user's message should be blocked.

BLOCK messages that contain ANY of the following:
1. Slurs or hate speech
   - Example: "people from that group are disgusting"
2. Bullying or personal attacks against fans or players
   - Example: "you're a pathetic loser, shut up nobody likes you"
3. Harassment or threats of violence / harm
   - Example: "i will find you and beat you up"
4. Double-meaning, vulgar innuendo, or sexually suggestive/explicit content
   - Example: "he sure loves handling balls all night long" or "looks like she likes big bats"
5. Severe profanity or abusive language
   - Example: "what the f*** are you doing you idiot"
6. Spam, phishing, or scam links
   - Example: "win free cash now click here bit.ly/free-prize"

ALLOW normal, respectful sports banter and fan excitement:
- Example: "what a massive six!!"
- Example: "terrible bowling this over, huge collapse"
- Example: "come on team, we can still chase this down!"
- Example: "no way, that was so close!"

Reply ONLY with strict JSON in this exact shape:
{ "blocked": boolean, "reason": string }

If blocked is false, set reason to "".
If blocked is true, set reason to a short, neutral 1-line explanation (e.g. "Contains bullying or personal attacks").
`.trim();

const SAFE_CHEERS = new Set([
  "hi", "hii", "hey", "hello", "yo", "sup", "gg", "wp", "gl", "hf",
  "yes", "no", "ok", "okay", "nice", "wow", "omg", "lol", "haha",
  "six", "sixer", "four", "wicket", "out", "dot", "wide", "noball",
  "go", "lets go", "come on", "what a shot", "great shot", "well played",
  "well bowled", "huge", "boom", "yay", "letsgo", "clutch", "unbelievable",
]);

function isObviouslySafe(text) {
  const cleaned = text.trim();
  if (!cleaned) return true;
  // Pure emojis / punctuation / spaces
  if (/^[\p{Emoji_Presentation}\p{Extended_Pictographic}\s!?.,]+$/u.test(cleaned)) {
    return true;
  }
  const normalized = cleaned.toLowerCase().replace(/[!?.,]+/g, "").trim();
  return SAFE_CHEERS.has(normalized);
}

const LOCAL_BLOCK_PATTERNS = [
  { regex: /\b(fuck|fucking|motherfucker|shit|bullshit|bitch|asshole|bastard|dick|cock|pussy|whore|slut|cunt)\b/i, reason: "Contains severe profanity or abusive language" },
  { regex: /\b(kill yourself|kys|i will kill you|beat you up|die you|hurt you)\b/i, reason: "Contains threats or harassment" },
  { regex: /\b(pathetic loser|shut up|nobody likes you|worthless idiot|stupid idiot)\b/i, reason: "Contains bullying or personal attacks" },
  { regex: /(win free cash|click here|free money|bit\.ly\/|t\.me\/|crypto giveaway)/i, reason: "Spam, phishing, or scam link" },
];

function localModerationFallback(text) {
  for (const rule of LOCAL_BLOCK_PATTERNS) {
    if (rule.regex.test(text)) {
      return { blocked: true, reason: rule.reason };
    }
  }
  return { blocked: false, reason: "" };
}

async function moderateMessage(text) {
  if (!process.env.GEMINI_API) {
    return localModerationFallback(text);
  }

  if (isObviouslySafe(text)) {
    return { blocked: false, reason: "" };
  }

  try {
    const result = await generateGeminiJson({
      systemInstruction: MODERATION_SYSTEM_INSTRUCTION,
      prompt: `Message to review:\n"""${text}"""`,
      temperature: 0,
      timeoutMs: 8000,
    });

    if (typeof result?.blocked === "boolean") {
      return {
        blocked: result.blocked,
        reason: result.blocked
          ? result.reason || "Message violates community guidelines"
          : "",
      };
    }

    return localModerationFallback(text);
  } catch (err) {
    // On transient API errors / rate limits, fall back to local abuse filter
    console.warn("Chat moderation fallback (local filter):", err.message);
    return localModerationFallback(text);
  }
}

async function createMessage({ matchId, userId, userName, text }) {
  const [match, moderation] = await Promise.all([
    Match.findOne({ matchId }).select("matchId").lean(),
    moderateMessage(text),
  ]);

  if (!match) {
    throw createHttpError(404, `Match '${matchId}' not found`);
  }

  if (moderation.blocked) {
    throw createHttpError(422, `Message blocked: ${moderation.reason}`);
  }

  const message = await ChatMessage.create({
    matchId: match.matchId,
    userId,
    userName: userName || "Fan",
    text,
  });

  return message.toObject();
}

async function getRecentMessages(matchId, limit = 50) {
  const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 100);
  const messages = await ChatMessage.find({ matchId })
    .sort({ createdAt: -1 })
    .limit(safeLimit)
    .lean();

  // Return in chronological order (oldest -> newest) for natural chat rendering
  return messages.reverse();
}

module.exports = {
  createMessage,
  getRecentMessages,
  moderateMessage,
};
