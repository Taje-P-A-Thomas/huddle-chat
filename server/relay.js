// Huddle live relay: a tiny WebSocket fan-out server for the Live Lobby.
// Run: cd server && npm install && npm start   (PORT defaults to 8787)
// Then in the app: Settings > Live server > ws://<your-ip>:8787
const { WebSocketServer } = require('ws');

const port = Number(process.env.PORT || 8787);
const wss = new WebSocketServer({ port, maxPayload: 2 * 1024 * 1024 });
const who = new Map(); // socket -> user id

wss.on('connection', (socket) => {
  socket.on('message', (raw) => {
    let frame;
    try {
      frame = JSON.parse(raw.toString());
    } catch {
      return;
    }
    if (frame && frame.kind === 'hello' && frame.from) who.set(socket, frame.from.id);
    for (const client of wss.clients) {
      if (client !== socket && client.readyState === 1) client.send(JSON.stringify(frame));
    }
  });
  socket.on('close', () => {
    const id = who.get(socket);
    who.delete(socket);
    if (!id) return;
    for (const client of wss.clients) {
      if (client.readyState === 1) client.send(JSON.stringify({ kind: 'bye', from: id }));
    }
  });
});

console.log(`Huddle relay listening on ws://0.0.0.0:${port}`);
