const bcrypt = require("bcryptjs");
const User = require("./users.model");
const { ROLES } = require("../../constants/roles");
const { signToken } = require("../../utils/jwt");

function createHttpError(statusCode, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

//signup 

const signup = async ({ name, email, password }) => {
  const existingUser = await User.findOne({ email });
  if (existingUser) {
    throw createHttpError(409, "An account with this email already exists");
  }

  const hashedPassword = await bcrypt.hash(password, 10);

  const user = await User.create({
    name,
    email,
    password: hashedPassword,
    role: ROLES.FAN,
  });

  const token = signToken(user);
  return { token, user: user.toJSON() };
}

//login 

const login = async ({ email, password }) => {
  const user = await User.findOne({ email }).select("+password");
  if (!user) {
    throw createHttpError(401, "Invalid email or password");
  }

  const isPasswordValid = await bcrypt.compare(password, user.password);
  if (!isPasswordValid) {
    throw createHttpError(401, "Invalid email or password");
  }

  const token = signToken(user);
  return { token, user: user.toJSON() };
}

module.exports = { signup, login };
