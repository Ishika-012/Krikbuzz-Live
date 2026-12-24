const authService = require("./auth.service");

const COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
  maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
};

async function signup(req, res, next) {
  try {
    const result = await authService.signup(req.body);
    res.cookie("token", result.token, COOKIE_OPTIONS);
    return res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}

async function login(req, res, next) {
  try {
    const result = await authService.login(req.body);
    res.cookie("token", result.token, COOKIE_OPTIONS);
    return res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

module.exports = { signup, login };
