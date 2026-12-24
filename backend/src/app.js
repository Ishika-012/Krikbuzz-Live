const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const authRoutes = require("./modules/auth/auth.routes");
const matchRoutes = require("./modules/matches/match.routes");
const predictionRoutes = require("./modules/predictions/prediction.routes");
const leaderboardRoutes = require("./modules/leaderboard/leaderboard.routes");
const chatRoutes = require("./modules/chat/chat.routes");
const askRoutes = require("./modules/ask/ask.routes");
const app = express();

//Middlewares
app.use(
  cors({
    origin: process.env.CLIENT_URL || true,
    credentials: true,
  })
);
app.use(express.json());
app.use(cookieParser());

//Routes
app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

app.use("/api/auth", authRoutes);
app.use("/api/matches", matchRoutes);
app.use("/api/matches", predictionRoutes);
app.use("/api/matches", leaderboardRoutes);
app.use("/api/matches", chatRoutes);
app.use("/api/matches", askRoutes);

// Error handler
app.use((err, req, res, next) => {
  const statusCode = err.statusCode || 500;
  res.status(statusCode).json({ error: err.message || "Internal server error" });
});

module.exports = app  