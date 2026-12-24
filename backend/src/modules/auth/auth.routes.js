const express = require("express");
const validate = require("../../middleware/validate");
const { signupSchema, loginSchema } = require("./auth.validation");
const { signup, login } = require("./auth.controller");

const router = express.Router();

router.post("/signup", validate(signupSchema), signup);
router.post("/login", validate(loginSchema), login);

module.exports = router;
