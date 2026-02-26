// ============================================
//   APEX RUN — Multiplayer Server
//   Node.js + Socket.io
//   Free hosting: Render.com
// ============================================

const express = require('express');
const http    = require('http');
const { Server } = require('socket.io');
const path    = require('path');

const app    = express();
const server = http.createServer(app);
const io     = new Server(server, {
  cors: { origin: '*', methods: ['GET','POST'] }
});

// Serve the game HTML file as the homepage
app.use(express.static(path.join(__dirname, 'public')));

// ---- Player store ----
// players[socket.id] = { id, name, x, y, z, vx, vz, ry, score, dist }
const players = {};

io.on('connection', (socket) => {
  console.log(`[+] Player connected: ${socket.id}`);

  // New player joins - tell them the current room state
  socket.emit('roomState', players);

  // Player sets their name
  socket.on('join', (data) => {
    players[socket.id] = {
      id: socket.id,
      name: (data.name || 'PLAYER').toUpperCase().slice(0, 12),
      x: 0, y: 2, z: -8,
      vx: 0, vz: 0, ry: 0,
      score: 0, dist: 0,
    };
    // Tell all OTHER players that someone joined
    socket.broadcast.emit('playerJoined', players[socket.id]);
    console.log(`  → ${players[socket.id].name} joined. Total: ${Object.keys(players).length}`);
  });

  // Player sends position update
  socket.on('move', (data) => {
    if (!players[socket.id]) return;
    // Update server-side record
    players[socket.id] = {
      ...players[socket.id],
      x: data.x, y: data.y, z: data.z,
      vx: data.vx || 0, vz: data.vz || 0,
      ry: data.ry || 0,
      score: data.score || players[socket.id].score,
      dist: data.dist || players[socket.id].dist,
    };
    // Broadcast to all OTHER players (not back to sender)
    socket.broadcast.emit('playerMoved', {
      id: socket.id,
      ...players[socket.id],
    });
  });

  // Player died
  socket.on('died', (data) => {
    if (players[socket.id]) {
      players[socket.id].score = data.score || 0;
      socket.broadcast.emit('playerDied', socket.id);
    }
  });

  // Ping / pong for latency measurement
  socket.on('ping', () => {
    socket.emit('pong');
  });

  // Player disconnected
  socket.on('disconnect', () => {
    const name = players[socket.id]?.name || 'Unknown';
    delete players[socket.id];
    io.emit('playerLeft', socket.id);
    console.log(`[-] ${name} disconnected. Total: ${Object.keys(players).length}`);
  });
});

// ---- Start server ----
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`\n🎮 APEX RUN Multiplayer Server`);
  console.log(`🚀 Running on port ${PORT}`);
  console.log(`🌍 Open: http://localhost:${PORT}\n`);
});
