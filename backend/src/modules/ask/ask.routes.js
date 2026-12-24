const express = require("express");
const { askMatch } = require("./ask.controller");

const router = express.Router();

router.post("/:id/ask", askMatch);

module.exports = router;
