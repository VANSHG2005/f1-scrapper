/**
 * routes/fan.js
 * REST endpoints for Fan Zone
 * Socket.io is initialized in server.js (see server_patch.js)
 *
 * POST   /api/fan/chat              — post chat message (REST fallback)
 * GET    /api/fan/chat/:room        — recent messages
 * POST   /api/fan/predictions       — submit prediction
 * GET    /api/fan/predictions/:raceId — my prediction
 * POST   /api/fan/predictions/resolve/:raceId — admin resolve
 * GET    /api/fan/leaderboard        — global points leaderboard
 * GET    /api/fan/polls              — active polls
 * POST   /api/fan/polls/:pollId/vote — cast vote
 */

const express    = require('express');
const router     = express.Router();
const ChatMessage = require('../models/ChatMessage');
const Prediction  = require('../models/Prediction');
const Poll        = require('../models/Poll');
const Race        = require('../models/Race');

const AVATARS = ['🏎️','🏁','🔴','🔵','🟡','🟢','⚡','🏆','🎯','🔥'];

// ── Simple user ID from header (or body) — in prod replace with JWT ──────────
function getUserId(req) {
  return req.headers['x-user-id'] || req.body?.user_id || 'anon-' + Math.random().toString(36).slice(2,8);
}
function getUsername(req) {
  return req.headers['x-username'] || req.body?.username || 'Fan';
}

// ─── CHAT ─────────────────────────────────────────────────────────────────────
router.get('/chat/:room', async (req, res) => {
  try {
    const messages = await ChatMessage.find({ room: req.params.room })
      .sort({ timestamp: -1 }).limit(50).lean();
    res.json({ room: req.params.room, messages: messages.reverse() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/chat', async (req, res) => {
  try {
    const { message, room = 'general' } = req.body;
    if (!message?.trim()) return res.status(400).json({ error: 'Message required' });

    const msg = new ChatMessage({
      room,
      user_id:  getUserId(req),
      username: getUsername(req),
      message:  message.trim().slice(0, 280),
      avatar:   AVATARS[Math.floor(Math.random() * AVATARS.length)],
    });
    await msg.save();

    // Emit via Socket.io if available
    if (req.app.get('io')) {
      req.app.get('io').to(room).emit('chat_message', msg);
    }
    res.json({ success: true, message: msg });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── PREDICTIONS ──────────────────────────────────────────────────────────────
router.post('/predictions', async (req, res) => {
  try {
    const { race_id, season, predicted_winner, predicted_pole, predicted_fastest_lap, predicted_p2, predicted_p3 } = req.body;
    if (!race_id || !predicted_winner) return res.status(400).json({ error: 'race_id and predicted_winner required' });

    const user_id  = getUserId(req);
    const username = getUsername(req);

    const prediction = await Prediction.findOneAndUpdate(
      { user_id, race_id },
      { user_id, username, race_id, season, predicted_winner, predicted_pole, predicted_fastest_lap, predicted_p2, predicted_p3, is_resolved: false, points_awarded: 0 },
      { upsert: true, new: true }
    );
    res.json({ success: true, prediction });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/predictions/:raceId', async (req, res) => {
  try {
    const user_id = getUserId(req);
    const pred = await Prediction.findOne({ user_id, race_id: req.params.raceId }).lean();
    res.json({ prediction: pred });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Admin: resolve predictions after race
router.post('/predictions/resolve/:raceId', async (req, res) => {
  try {
    const { raceId } = req.params;
    const race = await Race.findOne({ race_id: raceId }).lean();
    if (!race) return res.status(404).json({ error: 'Race not found' });

    const predictions = await Prediction.find({ race_id: raceId, is_resolved: false });
    let resolved = 0;

    for (const pred of predictions) {
      let pts = 0;
      const details = {};

      if (pred.predicted_winner === race.winner_driver_id) { pts += 10; details.winner_correct = true; }
      if (pred.predicted_fastest_lap === race.fastest_lap_driver) { pts += 3; details.fastest_lap_correct = true; }

      pred.points_awarded = pts;
      pred.score_details  = details;
      pred.is_resolved    = true;
      await pred.save();
      resolved++;
    }

    res.json({ success: true, resolved, race_name: race.race_name });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── LEADERBOARD ──────────────────────────────────────────────────────────────
router.get('/leaderboard', async (req, res) => {
  try {
    const { limit = 20 } = req.query;
    const leaderboard = await Prediction.aggregate([
      { $match: { is_resolved: true } },
      { $group: { _id: '$user_id', username: { $first: '$username' }, total_points: { $sum: '$points_awarded' }, predictions: { $sum: 1 } } },
      { $sort: { total_points: -1 } },
      { $limit: parseInt(limit) },
    ]);

    res.json({ leaderboard: leaderboard.map((u, i) => ({ rank: i + 1, ...u })) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── POLLS ────────────────────────────────────────────────────────────────────
router.get('/polls', async (req, res) => {
  try {
    const { race_id } = req.query;
    const filter = { is_active: true, ...(race_id ? { race_id } : {}) };
    const polls  = await Poll.find(filter).sort({ createdAt: -1 }).limit(10).lean();
    res.json({ polls });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/polls', async (req, res) => {
  try {
    const { question, options, race_id, season, category } = req.body;
    if (!question || !options?.length) return res.status(400).json({ error: 'question and options required' });

    const poll = new Poll({
      question,
      options: options.map(label => ({ label, votes: 0 })),
      race_id, season, category,
      expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
    });
    await poll.save();
    res.json({ success: true, poll });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/polls/:pollId/vote', async (req, res) => {
  try {
    const { optionIndex } = req.body;
    const user_id = getUserId(req);

    const poll = await Poll.findById(req.params.pollId);
    if (!poll) return res.status(404).json({ error: 'Poll not found' });
    if (!poll.is_active) return res.status(400).json({ error: 'Poll is closed' });
    if (poll.voters.includes(user_id)) return res.status(409).json({ error: 'Already voted' });

    poll.options[optionIndex].votes += 1;
    poll.voters.push(user_id);
    await poll.save();

    if (req.app.get('io')) {
      req.app.get('io').emit('poll_update', { pollId: poll._id, options: poll.options });
    }

    res.json({ success: true, poll });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
