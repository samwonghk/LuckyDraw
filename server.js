const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const { WebSocket, WebSocketServer } = require("ws");

const port = Number(process.env.PORT) || 3000;
const pagePath = path.join(__dirname, "luckydraw.html");
const statePath = path.join(__dirname, "data/.lucky-draw-state.json");
const defaultState = {
  title: "Ready, set, spin!",
  items: [
    "Coffee on us",
    "A sweet treat",
    "Movie night",
    "Pick the playlist",
    "Lunch of your choice",
    "A little surprise",
    "One free pass",
    "Good luck today!",
  ],
};

function normalizeState(value) {
  if (
    !value ||
    typeof value !== "object" ||
    typeof value.title !== "string" ||
    !Array.isArray(value.items) ||
    value.items.length > 1000 ||
    !value.items.every((item) => typeof item === "string" && item.trim() && item.length <= 200)
  ) {
    return null;
  }

  const title = value.title.trim();
  if (!title || title.length > 60) return null;
  return { title, items: value.items.map((item) => item.trim()) };
}

function loadState() {
  try {
    const saved = normalizeState(JSON.parse(fs.readFileSync(statePath, "utf8")));
    if (!saved) throw new Error("The shared-state file has an invalid format.");
    return saved;
  } catch (error) {
    if (error.code !== "ENOENT") {
      console.error("Could not load shared state; using the default draw.", error);
    }
    return { title: defaultState.title, items: [...defaultState.items] };
  }
}

let sharedState = loadState();
let activeSpin = null;
let spinTimer = null;

function send(socket, message) {
  if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
}

function broadcast(message) {
  const serialized = JSON.stringify(message);
  for (const client of webSockets.clients) {
    if (client.readyState === WebSocket.OPEN) client.send(serialized);
  }
}

function persistState() {
  const temporaryPath = `${statePath}.tmp`;
  fs.writeFileSync(temporaryPath, JSON.stringify(sharedState, null, 2));
  fs.renameSync(temporaryPath, statePath);
}

function finishSpin(spinId) {
  if (!activeSpin || activeSpin.id !== spinId) return;
  if (spinTimer) clearTimeout(spinTimer);
  activeSpin = null;
  spinTimer = null;
  broadcast({ type: "spin-finished", spinId });
}

function clearExpiredSpin() {
  if (activeSpin && Date.now() >= activeSpin.startAt + activeSpin.duration) {
    finishSpin(activeSpin.id);
  }
}

const server = http.createServer((request, response) => {
  if (["GET", "HEAD"].includes(request.method) && request.url === "/health") {
    response.writeHead(200, { "content-type": "application/json" });
    response.end(request.method === "HEAD" ? undefined : JSON.stringify({ status: "ok" }));
    return;
  }

  const requestedPath = request.url.split("?")[0];
  if (!["GET", "HEAD"].includes(request.method) || !["/", "/luckydraw.html"].includes(requestedPath)) {
    response.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    response.end("Not found");
    return;
  }

  fs.readFile(pagePath, (error, html) => {
    if (error) {
      console.error("Could not serve luckydraw.html.", error);
      response.writeHead(500, { "content-type": "text/plain; charset=utf-8" });
      response.end("Could not load the lucky draw app.");
      return;
    }
    response.writeHead(200, {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
    });
    response.end(request.method === "HEAD" ? undefined : html);
  });
});

const webSockets = new WebSocketServer({
  server,
  maxPayload: 256 * 1024,
  verifyClient: (info, done) => {
    try {
      const origin = new URL(info.origin);
      done(origin.host === info.req.headers.host, 403, "Origin not allowed");
    } catch {
      done(false, 403, "A valid same-origin connection is required");
    }
  },
});

webSockets.on("connection", (socket) => {
  send(socket, { type: "state", state: sharedState });
  if (activeSpin) send(socket, { ...activeSpin, type: "spin" });
  socket.on("error", (error) => console.error("WebSocket client error.", error));

  socket.on("message", (rawMessage) => {
    clearExpiredSpin();
    let message;
    try {
      message = JSON.parse(rawMessage.toString());
    } catch (error) {
      send(socket, { type: "error", message: "Invalid message format." });
      return;
    }
    if (!message || typeof message !== "object" || Array.isArray(message)) {
      send(socket, { type: "error", message: "Invalid message format." });
      return;
    }

    if (message.type === "update-state") {
      if (activeSpin) {
        send(socket, {
          type: "error",
          message: "Wait for the current spin to finish before changing the draw.",
          state: sharedState,
        });
        return;
      }

      const nextState = normalizeState(message.state);
      if (!nextState) {
        send(socket, { type: "error", message: "The updated title or item list is invalid." });
        return;
      }
      sharedState = nextState;
      try {
        persistState();
      } catch (error) {
        console.error("Could not persist shared state.", error);
        send(socket, {
          type: "error",
          message: "The shared draw could not be saved on the server.",
          state: sharedState,
        });
      }
      broadcast({ type: "state", state: sharedState });
      return;
    }

    if (message.type === "spin") {
      if (activeSpin) {
        send(socket, { type: "error", message: "A spin is already in progress." });
        return;
      }
      if (sharedState.items.length === 0) {
        send(socket, { type: "error", message: "Add at least one item before spinning." });
        return;
      }

      activeSpin = {
        id: randomUUID(),
        winnerIndex: Math.floor(Math.random() * sharedState.items.length),
        turns: 5 + Math.floor(Math.random() * 3),
        duration: 4600,
        startAt: Date.now() + 150,
      };
      const currentSpin = activeSpin;
      broadcast({ ...currentSpin, type: "spin" });
      spinTimer = setTimeout(() => finishSpin(currentSpin.id), currentSpin.startAt + currentSpin.duration - Date.now());
      return;
    }

    if (message.type === "close-result") {
      broadcast({ type: "close-result" });
      return;
    }

    send(socket, { type: "error", message: "Unknown message type." });
  });
});

server.listen(port, "0.0.0.0", () => {
  console.log(`Lucky Draw is listening on port ${port}.`);
});

server.on("close", () => {
  if (spinTimer) clearTimeout(spinTimer);
});
