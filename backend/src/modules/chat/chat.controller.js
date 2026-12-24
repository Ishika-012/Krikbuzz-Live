const chatService = require("./chat.service");
const { broadcastToMatch } = require("../../websocket/websocket.server");

async function sendMessage(req, res, next) {
  try {
    const { id: matchId } = req.params;
    const { text } = req.body;

    const message = await chatService.createMessage({
      matchId,
      userId: req.user.id,
      userName: req.user.name,
      text,
    });

    broadcastToMatch(matchId, {
      type: "chat",
      ...message,
    });

    return res.status(201).json({ message });
  } catch (err) {
    next(err);
  }
}

async function listMessages(req, res, next) {
  try {
    const { id: matchId } = req.params;
    const messages = await chatService.getRecentMessages(
      matchId,
      req.query.limit
    );

    return res.status(200).json({ messages });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  sendMessage,
  listMessages,
};
