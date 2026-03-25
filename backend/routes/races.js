const express = require('express');
const router = express.Router();
const Race = require('../models/Race');
const Result = require('../models/Result');

router.get('/', async (req, res) => {
  try {
    const { season } = req.query;
    const filter = season ? { season: parseInt(season) } : {};
    const races = await Race.find(filter).sort({ round: 1 }).lean();
    res.json(races);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:raceId/results', async (req, res) => {
  try {
    const results = await Result.find({ race_id: req.params.raceId }).sort({ position: 1 }).lean();
    res.json(results);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
