require('dotenv').config();
const express    = require('express');
const http       = require('http');
const { Server } = require('socket.io');
const mongoose   = require('mongoose');
const cors       = require('cors');
const helmet     = require('helmet');
const morgan     = require('morgan');
const rateLimit  = require('express-rate-limit');
const cron       = require('node-cron');

// ── Existing routes ────────────────────────────────────────────────────────────
const championshipRouter = require('./routes/championship');
const scraperRouter      = require('./routes/scraper');
const extraRouter        = require('./routes/extra');
const liveRouter         = require('./routes/live');

// ── New intelligence routes ────────────────────────────────────────────────────
const strategyRouter   = require('./routes/strategy');
const telemetryRouter  = require('./routes/telemetry');
const analyticsRouter  = require('./routes/analytics');
const commentaryRouter = require('./routes/commentary');
const fanRouter        = require('./routes/fan');
const advancedRouter   = require('./routes/advanced');
const searchRouter     = require('./routes/search');
const logger           = require('./middleware/logger');

const { runFullScrape } = require('./scrapers/f1Scraper');

const app    = express();
const server = http.createServer(app);
const io     = new Server(server, {
  cors: { origin: process.env.FRONTEND_URL || '*', methods: ['GET', 'POST'] },
});
app.set('io', io);

const PORT = process.env.PORT || 5000;

app.use(helmet());
app.use(cors({ origin: process.env.FRONTEND_URL || '*' }));
app.use(logger);
app.use(morgan('dev'));
app.use(express.json());
app.use('/api/', rateLimit({ windowMs: 15 * 60 * 1000, max: 1000 }));

mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/f1championship', {
  useNewUrlParser: true, useUnifiedTopology: true,
})
.then(() => console.log('✅ MongoDB connected'))
.catch(err => console.error('❌ MongoDB error:', err));

// ── Existing routes ────────────────────────────────────────────────────────────
app.use('/api/championship', championshipRouter);
app.use('/api/scraper',      scraperRouter);
app.use('/api/live',         liveRouter);
app.use('/api/search',       searchRouter);
app.use('/api',              extraRouter);  // hall-of-fame, schedule, career stats

// ── New intelligence routes ────────────────────────────────────────────────────
app.use('/api/strategy',   strategyRouter);
app.use('/api/telemetry',  telemetryRouter);
app.use('/api/analytics',  analyticsRouter);
app.use('/api/commentary', commentaryRouter);
app.use('/api/fan',        fanRouter);
app.use('/api/advanced',   advancedRouter);

app.get('/api/health', (req, res) =>
  res.json({ 
    status: 'ok', 
    timestamp: new Date().toISOString(), 
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    env: process.env.NODE_ENV || 'development'
  }));

// ── Socket.io — Fan Zone chat ──────────────────────────────────────────────────
const ChatMessage = require('./models/ChatMessage');
const CHAT_AVATARS = ['🏎️','🏁','🔴','🔵','🟡','🟢','⚡','🏆','🎯','🔥'];

io.on('connection', (socket) => {
  console.log(`🔌 Fan connected: ${socket.id}`);

  socket.on('join_room', ({ room, username }) => {
    socket.join(room);
    socket.to(room).emit('user_joined', { username, timestamp: new Date() });
    console.log(`👤 ${username} joined #${room}`);
  });

  socket.on('leave_room', ({ room }) => {
    socket.leave(room);
  });

  socket.on('chat_message', async ({ room, message, username, user_id }) => {
    if (!message?.trim()) return;
    try {
      const msg = new ChatMessage({
        room,
        user_id:  user_id || socket.id,
        username: username || 'Fan',
        message:  message.trim().slice(0, 280),
        avatar:   CHAT_AVATARS[Math.floor(Math.random() * CHAT_AVATARS.length)],
      });
      await msg.save();
      io.to(room).emit('chat_message', msg);
    } catch (e) {
      console.error('Chat error:', e.message);
    }
  });

  socket.on('reaction', ({ room, messageId, emoji }) => {
    socket.to(room).emit('reaction', { messageId, emoji });
  });

  socket.on('disconnect', () => {
    console.log(`🔌 Fan disconnected: ${socket.id}`);
  });
});

// ── Auto-scrape every Sunday at 20:00 UTC ─────────────────────────────────────
cron.schedule('0 20 * * 0', async () => {
  try { await runFullScrape(new Date().getFullYear()); }
  catch (err) { console.error('Auto-scrape failed:', err.message); }
});

// ── Standard Production Error Handler ───────────────────────────────────────────
app.use((req, res, next) => {
  res.status(404).json({ 
    success: false, 
    error: 'Endpoint not found', 
    path: req.originalUrl 
  });
});

app.use((err, req, res, next) => {
  console.error(`[ERROR] ${req.method} ${req.url}:`, err.message);
  const status = err.status || 500;
  res.status(status).json({
    success: false,
    status,
    message: process.env.NODE_ENV === 'production' ? 'Internal Server Error' : err.message,
    timestamp: new Date().toISOString()
  });
});

server.listen(PORT, () => console.log(`🚀 F1 Championship Backend on port ${PORT} (HTTP + Socket.io)`));
module.exports = { app, server, io };
