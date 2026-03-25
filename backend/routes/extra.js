/**
 * extra.js — Additional API routes
 * GET /api/hall-of-fame          — all champions by season
 * GET /api/schedule/:year        — full race calendar incl. upcoming
 * GET /api/drivers/career/:id    — driver career stats across all seasons
 * GET /api/teams/career/:id      — team career stats across all seasons
 * GET /api/drivers/season/:year  — all drivers in a season
 * GET /api/teams/season/:year    — all teams in a season
 */

const express  = require('express');
const router   = express.Router();
const Driver   = require('../models/Driver');
const Team     = require('../models/Team');
const Race     = require('../models/Race');
const Result   = require('../models/Result');
const axios    = require('axios');

const BASE  = 'https://api.jolpi.ca/ergast/f1';
const cache = new Map(); // simple in-memory cache

async function jolpica(path) {
  if (cache.has(path)) return cache.get(path);
  const res  = await axios.get(`${BASE}${path}`, {
    timeout: 15000,
    headers: { 'User-Agent': 'F1ChampionshipApp/2.0' },
  });
  cache.set(path, res.data);
  setTimeout(() => cache.delete(path), 10 * 60 * 1000); // 10 min TTL
  return res.data;
}

// ── Hall of Fame: all season champions ───────────────────────────────────────
router.get('/hall-of-fame', async (req, res) => {
  try {
    // Get champions from DB (scraped seasons)
    const dbChamps = await Driver.aggregate([
      { $match: { championship_rank: 1 } },
      { $sort:  { season: -1 } },
      { $project: { _id:0, season:1, driver_name:1, nationality:1, team_name:1, total_points:1, wins:1 } },
    ]);

    // Also try to fill any gaps from Jolpica for seasons not yet scraped
    // Return what we have from DB — user can scrape more seasons to fill gaps
    res.json({ champions: dbChamps });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Full schedule for a year (past + future) ─────────────────────────────────
router.get('/schedule/:year', async (req, res) => {
  try {
    const year = parseInt(req.params.year);
    // Check DB first
    const dbRaces = await Race.find({ season: year }).sort({ round: 1 }).lean();

    if (dbRaces.length > 0) {
      return res.json({
        year,
        source: 'database',
        races: dbRaces.map(r => ({
          round:       r.round,
          name:        r.race_name,
          circuit:     r.circuit_name,
          location:    r.location,
          country:     r.country,
          date:        r.date,
          status:      r.status,
          winner:      r.winner_name || r.winner_driver_id || null,
          winner_team: r.winner_team,
          fastest_lap: r.fastest_lap_driver,
        })),
      });
    }

    // Fallback: fetch from Jolpica
    const data  = await jolpica(`/${year}.json`);
    const races = data?.MRData?.RaceTable?.Races || [];
    const now   = new Date();

    res.json({
      year,
      source: 'api',
      races: races.map(r => ({
        round:   parseInt(r.round),
        name:    r.raceName,
        circuit: r.Circuit?.circuitName,
        location:r.Circuit?.Location?.locality,
        country: r.Circuit?.Location?.country,
        date:    r.date,
        status:  new Date(r.date) < now ? 'completed' : 'upcoming',
        winner:  null,
      })),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Driver career stats ────────────────────────────────────────────────────────
router.get('/drivers/career/:driverId', async (req, res) => {
  try {
    const { driverId } = req.params;
    // All season records for this driver
    const seasons = await Driver.find({ driver_id: driverId })
      .sort({ season: -1 }).lean();

    if (!seasons.length) {
      return res.status(404).json({ error: 'Driver not found' });
    }

    const latest = seasons[0];

    // Career totals
    const career = seasons.reduce((acc, s) => {
      acc.total_points += s.total_points || 0;
      acc.total_wins   += s.wins         || 0;
      acc.total_podiums+= s.podiums      || 0;
      acc.championships+= s.championship_rank === 1 ? 1 : 0;
      return acc;
    }, { total_points: 0, total_wins: 0, total_podiums: 0, championships: 0 });

    // Race count from results collection
    const raceCount = await Result.countDocuments({
      driver_id: driverId, is_sprint: { $ne: true },
    });

    res.json({
      driver_id:   driverId,
      driver_name: latest.driver_name,
      nationality: latest.nationality,
      career: {
        ...career,
        grand_prix_entered: raceCount,
        seasons_active: seasons.map(s => s.season),
      },
      seasons: seasons.map(s => ({
        year:   s.season,
        team:   s.team_name,
        rank:   s.championship_rank,
        points: s.total_points,
        wins:   s.wins,
        podiums:s.podiums,
      })),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Team career stats ─────────────────────────────────────────────────────────
router.get('/teams/career/:teamId', async (req, res) => {
  try {
    const { teamId } = req.params;
    const seasons = await Team.find({ team_id: teamId })
      .sort({ season: -1 }).lean();

    if (!seasons.length) return res.status(404).json({ error: 'Team not found' });

    const latest = seasons[0];
    const career = seasons.reduce((acc, s) => {
      acc.total_points += s.total_points || 0;
      acc.total_wins   += s.wins         || 0;
      acc.championships+= s.championship_rank === 1 ? 1 : 0;
      return acc;
    }, { total_points: 0, total_wins: 0, championships: 0 });

    res.json({
      team_id:   teamId,
      team_name: latest.team_name,
      career: {
        ...career,
        seasons_active: seasons.map(s => s.season),
      },
      seasons: seasons.map(s => ({
        year:   s.season,
        rank:   s.championship_rank,
        points: s.total_points,
        wins:   s.wins,
      })),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── All drivers in a season ───────────────────────────────────────────────────
router.get('/drivers/season/:year', async (req, res) => {
  try {
    const year    = parseInt(req.params.year);
    const drivers = await Driver.find({ season: year })
      .sort({ championship_rank: 1 }).lean();
    res.json({ year, drivers });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── All teams in a season ─────────────────────────────────────────────────────
router.get('/teams/season/:year', async (req, res) => {
  try {
    const year  = parseInt(req.params.year);
    const teams = await Team.find({ season: year })
      .sort({ championship_rank: 1 }).lean();

    // Attach drivers for each team
    const result = await Promise.all(teams.map(async t => {
      const drivers = await Driver.find({ season: year, team_id: t.team_id })
        .sort({ championship_rank: 1 }).lean();
      return { ...t, drivers };
    }));

    res.json({ year, teams: result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
