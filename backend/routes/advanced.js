const express = require('express');
const router  = express.Router();
const Driver  = require('../models/Driver');
const Result  = require('../models/Result');

// ── Point System Definitions ──────────────────────────────────────────────────
const POINT_SYSTEMS = {
  "Current (25-18-15-12-10-8-6-4-2-1)": [25, 18, 15, 12, 10, 8, 6, 4, 2, 1],
  "2003-2009 (10-8-6-5-4-3-2-1)": [10, 8, 6, 5, 4, 3, 2, 1],
  "1991-2002 (10-6-4-3-2-1)": [10, 6, 4, 3, 2, 1],
  "1960-1990 (9-6-4-3-2-1)": [9, 6, 4, 3, 2, 1],
  "Experimental (15-12-10-8-6-5-4-3-2-1)": [15, 12, 10, 8, 6, 5, 4, 3, 2, 1]
};

// ── GET /api/advanced/simulator/:year/:system ──────────────────────────────────
router.get('/simulator/:year/:system', async (req, res) => {
  try {
    const year   = parseInt(req.params.year);
    const system = req.params.system;
    const points = POINT_SYSTEMS[system];

    if (!points) return res.status(400).json({ error: 'Invalid point system' });

    // Fetch all results for the season
    const results = await Result.find({ season: year }).lean();
    if (!results.length) return res.status(404).json({ error: `No results found for ${year}` });

    const standings = {};

    results.forEach(r => {
      if (!standings[r.driver_id]) {
        standings[r.driver_id] = { 
          driver_id:   r.driver_id, 
          driver_name: r.driver_name, 
          team_name:   r.team_name, 
          points:      0,
          wins:        0,
          original_points: 0
        };
      }
      
      const pos = parseInt(r.position);
      if (pos === 1) standings[r.driver_id].wins++;
      if (pos > 0 && pos <= points.length) {
        standings[r.driver_id].points += points[pos - 1];
      }
      standings[r.driver_id].original_points += (r.points || 0);
    });

    const sorted = Object.values(standings).sort((a, b) => b.points - a.points || b.wins - a.wins);

    res.json({
      year,
      system,
      points_map: points,
      standings: sorted.map((s, i) => ({ rank: i + 1, ...s }))
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── GET /api/advanced/compare/:d1/:d2/:year? ──────────────────────────────────
router.get('/compare/:d1/:d2/:year?', async (req, res) => {
  try {
    const { d1, d2, year } = req.params;
    const query = { driver_id: { $in: [d1, d2] } };
    if (year) query.season = parseInt(year);

    const drivers = await Driver.find(query).lean();
    const results = await Result.find({ driver_id: { $in: [d1, d2] }, season: year ? parseInt(year) : { $exists: true } }).lean();

    const stats = [d1, d2].map(id => {
      const dResults = results.filter(r => r.driver_id === id);
      const dSeasons = drivers.filter(d => d.driver_id === id);
      
      const latest = dSeasons.sort((a, b) => b.season - a.season)[0];
      
      return {
        driver_id:   id,
        driver_name: latest?.driver_name || id,
        team_name:   latest?.team_name || 'N/A',
        points:      dResults.reduce((sum, r) => sum + (r.points || 0), 0),
        wins:        dResults.filter(r => parseInt(r.position) === 1).length,
        podiums:     dResults.filter(r => parseInt(r.position) <= 3 && parseInt(r.position) > 0).length,
        entries:     dResults.length,
        avg_finish:  dResults.filter(r => parseInt(r.position) > 0).reduce((sum, r, _, arr) => sum + parseInt(r.position) / arr.length, 0).toFixed(2),
        dnfs:        dResults.filter(r => r.status && r.status !== 'Finished' && !r.status.includes('Lap')).length
      };
    });

    res.json({ drivers: stats, year: year || 'Career' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
