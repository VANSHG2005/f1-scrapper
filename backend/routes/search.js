/**
 * routes/search.js
 * Production-level Global Search Engine
 * Features: Multi-collection search, relevance sorting, limit/offset, type filtering
 */

const express = require('express');
const router  = express.Router();
const Driver  = require('../models/Driver');
const Team    = require('../models/Team');
const Race    = require('../models/Race');
const { sanitizeString } = require('../utils/validator');

// GET /api/search?q=...&type=...&limit=...
router.get('/', async (req, res) => {
  try {
    const q = sanitizeString(req.query.q);
    const type = sanitizeString(req.query.type);
    const limit = parseInt(req.query.limit) || 10;

    if (!q || q.length < 2) return res.json({ results: [] });

    const searchRegex = new RegExp(q, 'i');
    const results = [];

    // 1. Parallel search across collections
    const searchTasks = [];

    if (!type || type === 'driver') {
      searchTasks.push(
        Driver.find({ driver_name: searchRegex })
          .limit(limit)
          .select('driver_id driver_name team_name nationality seasons championship_rank')
          .lean()
          .then(docs => docs.map(d => ({ ...d, type: 'driver', id: d.driver_id, title: d.driver_name, subtitle: d.team_name })))
      );
    }

    if (!type || type === 'team') {
      searchTasks.push(
        Team.find({ team_name: searchRegex })
          .limit(limit)
          .select('team_id team_name seasons total_points wins')
          .lean()
          .then(docs => docs.map(t => ({ ...t, type: 'team', id: t.team_id, title: t.team_name, subtitle: `${t.wins} wins` })))
      );
    }

    if (!type || type === 'race') {
      searchTasks.push(
        Race.find({ race_name: searchRegex })
          .limit(limit)
          .select('race_id race_name circuit_name season round date')
          .lean()
          .then(docs => docs.map(r => ({ ...r, type: 'race', id: r.race_id, title: r.race_name, subtitle: `${r.season} • ${r.circuit_name}` })))
      );
    }

    const allResults = await Promise.all(searchTasks);
    const flatResults = allResults.flat();

    // 2. Simple relevance sorting (starts-with matches first)
    const sorted = flatResults.sort((a, b) => {
      const aStarts = a.title.toLowerCase().startsWith(q.toLowerCase());
      const bStarts = b.title.toLowerCase().startsWith(q.toLowerCase());
      if (aStarts && !bStarts) return -1;
      if (!aStarts && bStarts) return 1;
      return 0;
    });

    res.json({
      query: q,
      total: sorted.length,
      results: sorted.slice(0, limit)
    });
  } catch (err) {
    res.status(500).json({ error: 'Search service unavailable', details: err.message });
  }
});

module.exports = router;
