const askService = require("./ask.service");

async function askMatch(req, res, next) {
  try {
    const { id: matchId } = req.params;
    const rawQuestion = typeof req.body?.question === "string" ? req.body.question.trim() : "";

    if (!rawQuestion) {
      return res.status(400).json({ error: "Question is required" });
    }
    if (rawQuestion.length > 300) {
      return res.status(400).json({ error: "Question must be 300 characters or fewer" });
    }

    const answer = await askService.askMatchQuestion(matchId, rawQuestion);
    return res.status(200).json({ answer });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  askMatch,
};
