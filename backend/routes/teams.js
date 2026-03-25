const express = require('express');
const router = express.Router();
const Team = require('../models/Team');

router.get('/', async (req, res) => {
  try {
    const { season } = req.query;
    const filter = season ? { seasons: parseInt(season) } : {};
    const teams = await Team.find(filter).sort({ total_points: -1 }).lean();
    res.json(teams);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:teamId', async (req, res) => {
  try {
    const team = await Team.findOne({ team_id: req.params.teamId }).lean();
    if (!team) return res.status(404).json({ error: 'Team not found' });
    res.json(team);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
