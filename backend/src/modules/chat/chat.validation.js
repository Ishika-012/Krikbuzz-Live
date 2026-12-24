const { z } = require("zod");

const sendChatSchema = z.object({
  text: z
    .string()
    .trim()
    .min(1, "Message cannot be empty")
    .max(300, "Message must be 300 characters or fewer"),
});

module.exports = {
  sendChatSchema,
};
