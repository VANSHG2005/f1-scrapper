const express = require('express');
const router  = express.Router();
const LiveUpdate = require('../models/LiveUpdate');
const Race = require('../models/Race');
const axios = require('axios');
const Driver = require('../models/Driver');
const Team = require('../models/Team');

// GET /api/live/updates/:raceId
router.get('/updates/:raceId', async (req, res) => {
  try {
    // Try to fetch real-time news from BBC F1 RSS as a fallback if no DB updates
    const updates = await LiveUpdate.find({ race_id: req.params.raceId }).sort({ timestamp: -1 });

    // Add real-time news aggregation from a public F1 feed
    let news = [];
    try {
      const rss = await axios.get('https://feeds.bbci.co.uk/sport/formula1/rss.xml', { timeout: 3000 });
      // Simple parse of RSS XML (matches <item><title>...</title><pubDate>...</pubDate></item>)
      const items = rss.data.match(/<item>([\s\S]*?)<\/item>/g) || [];
      news = items.slice(0, 10).map(item => {
        const title = item.match(/<title><!\[CDATA\[(.*?)\]\]><\/title>/)?.[1] || item.match(/<title>(.*?)<\/title>/)?.[1];
        const date = item.match(/<pubDate>(.*?)<\/pubDate>/)?.[1];
        return {
          message: title,
          timestamp: date ? new Date(date) : new Date(),
          type: 'news',
          important: title.toLowerCase().includes('accident') || title.toLowerCase().includes('red flag')
        };
      });
    } catch (e) {
      console.warn("RSS Feed unavailable", e.message);
    }

    // Merge DB updates with live news
    const combined = [...updates, ...news].sort((a,b) => new Date(b.timestamp) - new Date(a.timestamp));
    res.json({ updates: combined });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const LiveRaceState = require('../models/LiveRaceState');

// GET /api/live/timing/:season
router.get('/timing/:season', async (req, res) => {
  try {
    const season = parseInt(req.params.season);
    const currentYear = new Date().getFullYear();
    const latestSeason = Math.max(currentYear, 2026);

    if (season !== latestSeason) {
      return res.status(403).json({ error: `Live Center is only available for the ${latestSeason} season.` });
    }

    const today = new Date().toISOString().split('T')[0];
    
    const schedule = await Race.find({ season }).sort({ round: 1 });
    const currentRoundRace = schedule.find(r => r.date.toISOString().split('T')[0] === today) || 
                             schedule.find(r => r.date > new Date());
    
    const round = currentRoundRace ? currentRoundRace.round : 'last';
    let livePositions = [];
    let source = 'Simulation';

    // 1. Check for ACTUAL results first (Race finished or deep in progress)
    try {
      const resRace = await axios.get(`https://api.jolpi.ca/ergast/f1/${season}/${round}/results.json`, { timeout: 2000 });
      const raceData = resRace.data.MRData.RaceTable.Races[0];
      if (raceData?.Results?.length) {
        source = 'Official Live Data';
        livePositions = raceData.Results.map(r => ({
          pos: isNaN(parseInt(r.position)) ? 99 : parseInt(r.position),
          driver: `${r.Driver.givenName} ${r.Driver.familyName}`,
          team: r.Constructor.name,
          gap: r.Time ? r.Time.time : r.status,
          status: r.status,
          pits: 0,
          lap: r.laps || 0
        }));
      }
    } catch (e) {}

    if (livePositions.length > 0) {
      livePositions.sort((a, b) => (a.pos || 99) - (b.pos || 99));
      return res.json({ timing: livePositions, source });
    }

    // 2. Persistent Simulation Logic
    let state = await LiveRaceState.findOne({ season });

    // CRITICAL FIX: If no state, try to initialize from QUALIFYING GRID, not standings
    if (!state) {
      let grid = [];
      try {
        const resQuali = await axios.get(`https://api.jolpi.ca/ergast/f1/${season}/${round}/qualifying.json`, { timeout: 2000 });
        const qualiData = resQuali.data.MRData.RaceTable.Races[0];
        if (qualiData?.QualifyingResults?.length) {
          grid = qualiData.QualifyingResults.map(r => ({
            driver_id: r.Driver.driverId,
            driver_name: `${r.Driver.givenName} ${r.Driver.familyName}`,
            team_name: r.Constructor.name,
            position: parseInt(r.position),
            gap: 0,
            interval: 0,
            status: r.position ? 'Starting' : 'DNQ',
            last_lap: r.Q3 || r.Q2 || r.Q1 || '—'
          }));
        }
      } catch (e) {}

      // Fallback to standings only if Qualifying data is missing
      if (!grid.length) {
        const drivers = await Driver.find({ season }).sort({ championship_rank: 1 }).limit(20);
        grid = drivers.map((d, i) => ({
          driver_id: d.driver_id,
          driver_name: d.driver_name,
          team_name: d.team_name,
          position: i + 1,
          gap: 0,
          interval: 0,
          status: 'Simulated',
          last_lap: '—'
        }));
      }

      state = new LiveRaceState({
        race_id: `${season}-R${round}-LIVE`,
        season,
        current_lap: 1,
        positions: grid.map((g, i) => ({
          ...g,
          gap: i * 1.8, // Initial spread
          interval: i === 0 ? 0 : 1.8,
          pits: 0
        }))
      });
      await state.save();
    }

    // "TICK" logic for simulation
    const now = new Date();
    const ageSeconds = (now - state.updatedAt) / 1000;
    if (ageSeconds > 30) { 
      state.current_lap = Math.min(state.current_lap + 1, state.total_laps);
      state.positions.forEach((p, i) => {
        if (p.status !== 'DNQ' && p.status !== 'Retired') {
          if (i > 0) {
            const delta = (Math.random() * 0.4) - 0.18; 
            p.gap = Math.max(p.gap + delta, state.positions[i-1].gap + 0.35);
            p.interval = p.gap - state.positions[i-1].gap;
          }
          if (state.current_lap % 20 === 0 && Math.random() > 0.9) {
            p.pits += 1;
            p.gap += 24;
          }
        }
      });
      state.positions.sort((a,b) => a.gap - b.gap);
      state.positions.forEach((p, i) => p.position = i + 1);
      await state.save();
    }

    const timing = state.positions.map(p => ({
      pos: p.position,
      driver: p.driver_name,
      team: p.team_name,
      gap: p.status === 'DNQ' ? 'DNQ' : p.status === 'Retired' ? 'DNF' : p.position === 1 ? 'LEADER' : `+${p.gap.toFixed(3)}s`,
      interval: p.position === 1 ? '—' : `+${p.interval.toFixed(3)}s`,
      pits: p.pits,
      lap: state.current_lap,
      status: p.status
    }));

    res.json({ timing, current_lap: state.current_lap, total_laps: state.total_laps, source: 'Simulated Grid' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/live/timing/:season/reset
router.post('/timing/:season/reset', async (req, res) => {
  try {
    const season = parseInt(req.params.season);
    const latestSeason = Math.max(new Date().getFullYear(), 2026);

    if (season !== latestSeason) {
      return res.status(403).json({ error: "Cannot reset historical season data." });
    }

    await LiveRaceState.deleteOne({ season });
    res.json({ success: true, message: 'Race state reset' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/live/status
router.get('/status', async (req, res) => {
  try {
    const latestSeason = Math.max(new Date().getFullYear(), 2026);
    const liveRace = await Race.findOne({ status: 'live', season: latestSeason });
    if (!liveRace) return res.json({ live: false });
    res.json({ live: true, race: liveRace });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/live/add (Admin simulation)
router.post('/add', async (req, res) => {
  try {
    const update = new LiveUpdate(req.body);
    await update.save();
    res.json({ success: true, update });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
