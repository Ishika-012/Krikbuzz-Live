require("dotenv").config();

const http = require("http");
const app = require("./app");
const connectDB = require("./config/database");
const { startSimulator, stopSimulator } = require("./simulator/simulator.scheduler");
const { initWebSocket, broadcastBall } = require("./websocket/websocket.server");
const { scoreCompletedOver } = require("./modules/predictions/prediction.service");
const { attachCommentaryInBackground } = require("./modules/commentary/commentary.service");
const { sendWicketNotificationInBackground } = require("./modules/push/push.service");
const { generateInningsSummaryInBackground } = require("./modules/summary/summary.service");

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    await connectDB();

    const server = http.createServer(app);
    initWebSocket(server);

    server.listen(PORT, async () => {
      console.log(`Server running on port ${PORT}`);
      await startSimulator({
        onBall: (ball, match, lastResult) => {
          broadcastBall(ball, match, lastResult);
          attachCommentaryInBackground(ball);
          sendWicketNotificationInBackground(ball);

          // G2: generate 3-highlight AI summary whenever an innings ends
          if (match.innings !== ball.innings || match.loop !== ball.loop) {
            generateInningsSummaryInBackground({
              matchId: ball.matchId,
              loop: ball.loop,
              innings: ball.innings,
              battingTeam: ball.innings === 1 ? match.teamA : match.teamB,
            });
          }
        },
        onOverComplete: async (overInfo) => {
          try {
            await scoreCompletedOver(overInfo);
          } catch (err) {
            console.error("Failed to score predictions:", err.message);
          }
        },
      });
    });

    process.on("SIGINT", () => {
      stopSimulator();
      server.close(() => process.exit(0));
    });
  } catch (err) {
    console.error("Server startup failed:", err.message);
    process.exit(1);
  }
}

startServer();
