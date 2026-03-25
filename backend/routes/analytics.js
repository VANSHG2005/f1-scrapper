/**
 * routes/analytics.js
 * GET /api/analytics/driver/:driverId?season=2025
 * GET /api/analytics/season/:year/rankings
 * GET /api/analytics/compare?d1=xxx&d2=yyy&season=2025
 */

const express = require('express');
const router  = express.Router();
const { computeDriverAnalytics, getSeasonRankings } = require('../services/analyticsEngine');

// GET /api/analytics/driver/:driverId
router.get('/driver/:driverId', async (req, res) => {
  try {
    const { driverId } = req.params;
    const season = parseInt(req.query.season) || new Date().getFullYear();
    const data = await computeDriverAnalytics(driverId, season);
    if (!data) return res.status(404).json({ error: 'Driver not found for season' });
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/analytics/season/:year/rankings
router.get('/season/:year/rankings', async (req, res) => {
  try {
    const rankings = await getSeasonRankings(parseInt(req.params.year));
    res.json({ season: req.params.year, rankings });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/analytics/compare?d1=xxx&d2=yyy&season=2025
router.get('/compare', async (req, res) => {
  try {
    const { d1, d2, season = new Date().getFullYear() } = req.query;
    if (!d1 || !d2) return res.status(400).json({ error: 'd1 and d2 required' });

    const [a1, a2] = await Promise.all([
      computeDriverAnalytics(d1, season),
      computeDriverAnalytics(d2, season),
    ]);

    res.json({ season, driver1: a1, driver2: a2 });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
