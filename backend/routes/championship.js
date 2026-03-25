const express = require('express');
const router  = express.Router();
const Driver  = require('../models/Driver');
const Team    = require('../models/Team');
const Race    = require('../models/Race');
const Result  = require('../models/Result');
const Telemetry     = require('../models/Telemetry');
const LiveRaceState = require('../models/LiveRaceState');
const LiveUpdate    = require('../models/LiveUpdate');
const Prediction    = require('../models/Prediction');
const Poll          = require('../models/Poll');
const cacheMiddleware = require('../middleware/cache');

// GET /api/championship/meta/scraped-years  ← MUST be before /:year
router.get('/meta/scraped-years', async (req, res) => {
  try {
    const years = await Driver.distinct('seasons');
    res.json({ years: years.sort((a, b) => b - a) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/championship/:year
router.get('/:year', cacheMiddleware(300), async (req, res) => {
  try {
    const year = parseInt(req.params.year);
    if (year < 1950 || year > new Date().getFullYear() + 1) {
      return res.status(400).json({ error: 'Year must be between 1950 and present' });
    }

    const [drivers, teams, allRaces] = await Promise.all([
      Driver.find({ seasons: year }).sort({ championship_rank: 1 }).lean(),
      Team.find({ seasons: year }).sort({ championship_rank: 1 }).lean(),
      Race.find({ season: year }).sort({ round: 1 }).lean(),
    ]);

    if (!drivers.length && !teams.length) {
      return res.status(404).json({ error: `No data for ${year}. Scrape it first.` });
    }

    const completedRaces = allRaces.filter(r => r.status === 'completed');
    const leaderPts     = drivers[0]?.total_points || 0;
    const leaderTeamPts = teams[0]?.total_points   || 0;

    res.json({
      year,
      races_completed: completedRaces.length,
      champion_driver: drivers[0] ? {
        name:   drivers[0].driver_name,
        team:   drivers[0].team_name,
        points: drivers[0].total_points,
        wins:   drivers[0].wins,
      } : null,
      champion_team: teams[0] ? {
        name:   teams[0].team_name,
        points: teams[0].total_points,
        wins:   teams[0].wins,
      } : null,
      drivers_championship: drivers.map((d, i) => ({
        championship_rank: d.championship_rank || i + 1,
        driver_id:         d.driver_id,
        driver_name:       d.driver_name,
        nationality:       d.nationality,
        team_name:         d.team_name,
        total_points:      d.total_points,
        wins:              d.wins,
        podiums:           d.podiums        || 0,
        fastest_laps:      d.fastest_laps   || 0,
        dnfs:              d.dnfs           || 0,
        gap_to_leader:     i === 0 ? 0 : leaderPts - d.total_points,
      })),
      constructors_championship: teams.map((t, i) => ({
        championship_rank: t.championship_rank || i + 1,
        team_id:           t.team_id,
        team_name:         t.team_name,
        total_points:      t.total_points,
        wins:              t.wins,
        podiums:           t.podiums || 0,
        gap_to_leader:     i === 0 ? 0 : leaderTeamPts - t.total_points,
      })),
      race_calendar: allRaces.map(r => ({
        round:       r.round,
        name:        r.race_name,
        circuit:     r.circuit_name,
        location:    r.location,
        country:     r.country,
        date:        r.date,
        status:      r.status,
        winner:      r.winner_name || r.winner_driver_id || '—',
        winner_team: r.winner_team,
        fastest_lap: r.fastest_lap_driver,
      })),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/championship/:year/race/:round
router.get('/:year/race/:round', async (req, res) => {
  try {
    const year   = parseInt(req.params.year);
    const round  = req.params.round;
    const raceId = round.startsWith('R') ? `${year}-${round}` : `${year}-R${round}`;

    const [race, results] = await Promise.all([
      Race.findOne({ race_id: raceId }).lean(),
      Result.find({ race_id: raceId }).sort({ position: 1 }).lean(),
    ]);

    if (!race && !results.length) {
      return res.status(404).json({ error: 'Race not found' });
    }

    res.json({
      race,
      results: results.map(r => ({
        position:    r.position,
        driver:      r.driver_name,
        team:        r.team_name,
        points:      r.points,
        fastest_lap: r.fastest_lap,
        laps:        r.laps_completed,
        grid:        r.grid_position,
        status:      r.status,
      })),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/championship/:year/driver/:driverId/stats
router.get('/:year/driver/:driverId/stats', async (req, res) => {
  try {
    const { year, driverId } = req.params;
    const [driver, results] = await Promise.all([
      Driver.findOne({ driver_id: driverId }).lean(),
      Result.find({ season: parseInt(year), driver_id: driverId }).sort({ race_id: 1 }).lean(),
    ]);
    if (!driver) return res.status(404).json({ error: 'Driver not found' });

    let cumulative = 0;
    const progression = results.map(r => {
      cumulative += r.points;
      return { race_id: r.race_id, points: r.points, cumulative, position: r.position };
    });
    res.json({ driver, points_progression: progression });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/championship/:year
router.delete('/:year', async (req, res) => {
  try {
    const year = parseInt(req.params.year);
    if (!year) return res.status(400).json({ error: 'Invalid year' });

    await Promise.all([
      Driver.deleteMany({ season: year }),
      Team.deleteMany({ season: year }),
      Race.deleteMany({ season: year }),
      Result.deleteMany({ season: year }),
      Telemetry.deleteMany({ season: year }),
      LiveRaceState.deleteMany({ season: year }),
      LiveUpdate.deleteMany({ race_id: { $regex: `^${year}-` } }),
      Prediction.deleteMany({ season: year }),
      Poll.deleteMany({ season: year }),
    ]);

    res.json({ success: true, message: `All data for ${year} has been removed.` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
