const { WebSocket, WebSocketServer } = require("ws");
const { getBallsSince } = require("../modules/balls/ball.service");

const rooms = new Map();

const addClientToRoom = (matchId, ws) => {
  if(!rooms.has(matchId)){
    rooms.set(matchId, new Set());
  }
  rooms.get(matchId).add(ws);
}

const removeClientFromRoom = (matchId, ws) => {
  const room = rooms.get(matchId);
  if(!room) return;

  room.delete(ws);

  if(room.size === 0){
    rooms.delete(matchId);
  }
}

const getRoomClients = (matchId) => {
  const room = rooms.get(matchId);

  return room || new Set();

}

const getMatchClientCount = (matchId) => {
  const room = rooms.get(matchId);
  if (!room) return 0;
  let open = 0;
  for (const client of room) {
    if (client.readyState === WebSocket.OPEN) open += 1;
  }
  return open;
};

const broadcastToMatch = (matchId, payload) => {
  const clients = getRoomClients(matchId);
  const msg = JSON.stringify(payload);

  for(const client of clients){
    if(client.readyState !== WebSocket.OPEN) continue;

    if(payload.type === "ball" && client.isReplaying){
      client.ballBuffer.push(payload);
      continue;
    }

    if(payload.type === "ball"){
      if(payload.seq <= client.lastSentSeq) continue;
      client.lastSentSeq = payload.seq;
    }

    client.send(msg);
  }
}

const broadcastBall = (ball, match = null, lastResult = null) => {
  const plainBall = ball.toObject ? ball.toObject() : ball;
  const payload = {
    type: "ball",
    ...plainBall,
  };

  if (match) {
    payload.matchState = {
      innings: match.innings,
      target: match.target,
      innings1Score: match.innings1Score,
      battingTeam: match.battingTeam,
      bowlingTeam: match.bowlingTeam,
      currentOver: match.currentOver,
      loop: match.loop,
      striker: match.striker,
      nonStriker: match.nonStriker,
      bowler: match.bowler,
      ...(lastResult ? { lastResult } : {}),
    };
  }

  broadcastToMatch(plainBall.matchId, payload);
}

const initWebSocket = (server) => {
  const wss = new WebSocketServer({server, path: "/ws"});

  wss.on("connection", async(ws, req) => {
    const url = new URL(req.url, "http://localhost");
    const matchId = url.searchParams.get("matchId");
    const sinceParam = url.searchParams.get("since");
    const since = sinceParam !== null ? Number(sinceParam) : 0;

    if(!matchId || !Number.isFinite(since) || since < 0){
      ws.close(1008, "Invalid matchId or since");
      return;
    }

    ws.isAlive = true;
    ws.isReplaying = true;
    ws.ballBuffer = [];
    ws.lastSentSeq = since;

    ws.on("pong", () => {
      ws.isAlive = true;
    });

    ws.on("close", () => {
      removeClientFromRoom(matchId, ws);
    });

    ws.on("error", () => {
      removeClientFromRoom(matchId, ws);
    })

    addClientToRoom(matchId, ws);

    try{
      //replay missed ball from database in ascending order
      const missedBalls = await getBallsSince(matchId, since);

      for(const ball of missedBalls){
        if(ws.readyState !== WebSocket.OPEN) return;
        ws.send(JSON.stringify({type: "ball", ...ball}));
        ws.lastSentSeq = ball.seq;
      }

      //flush any live balls that arrived while MongoDB was replying
       for (const bufferedBall of ws.ballBuffer) {
        if (ws.readyState !== WebSocket.OPEN) return;
        if (bufferedBall.seq <= ws.lastSentSeq) continue;
        ws.send(JSON.stringify(bufferedBall));
        ws.lastSentSeq = bufferedBall.seq;
      }

      ws.ballBuffer = [];
      ws.isReplaying = false;

    } catch (err) {
      console.error("WebSocket replay failed:", err.message);
      removeClientFromRoom(matchId, ws);
      ws.close(1011, "Failed to load missed balls");
    }
  });

  // Heartbeat to remove dead connections every 30s
  const heartbeat = setInterval(() => {
    for (const client of wss.clients) {
      if (!client.isAlive) {
        client.terminate();
        continue;
      }
      client.isAlive = false;
      client.ping();
    }
  }, 30000);

  wss.on("close", () => {
    clearInterval(heartbeat);
  });

  return wss;
}

module.exports = {
  initWebSocket,
  broadcastToMatch,
  broadcastBall,
  getMatchClientCount,
};



