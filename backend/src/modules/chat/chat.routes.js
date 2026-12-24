const express = require("express");
const authenticate = require("../../middleware/authenticate");
const validate = require("../../middleware/validate");
const { chatRateLimit } = require("./chat.rate-limit");
const { sendChatSchema } = require("./chat.validation");
const { sendMessage, listMessages } = require("./chat.controller");

const router = express.Router();

router.get("/:id/chat", listMessages);

router.post(
  "/:id/chat",
  authenticate,
  chatRateLimit,
  validate(sendChatSchema),
  sendMessage
);

module.exports = router;
