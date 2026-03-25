/**
 * routes/strategy.js
 * POST /api/strategy/predict
 * GET  /api/strategy/tracks
 */

const express = require('express');
const router  = express.Router();
const { predictStrategy, TIRE_MODELS } = require('../services/strategyEngine');

const TRACKS = [
  { id: 'monaco',       name: 'Monaco',          laps: 78, base_time: 74.5  },
  { id: 'monza',        name: 'Monza',            laps: 53, base_time: 81.5  },
  { id: 'silverstone',  name: 'Silverstone',      laps: 52, base_time: 90.0  },
  { id: 'spa',          name: 'Spa-Francorchamps', laps: 44, base_time: 107.0 },
  { id: 'bahrain',      name: 'Bahrain',          laps: 57, base_time: 91.5  },
  { id: 'suzuka',       name: 'Suzuka',           laps: 53, base_time: 92.0  },
  { id: 'singapore',    name: 'Singapore',        laps: 62, base_time: 100.0 },
  { id: 'austin',       name: 'Austin (COTA)',    laps: 56, base_time: 95.5  },
  { id: 'interlagos',   name: 'Interlagos',       laps: 71, base_time: 72.0  },
  { id: 'abu_dhabi',    name: 'Abu Dhabi',        laps: 58, base_time: 87.5  },
];

// GET /api/strategy/tracks
router.get('/tracks', (req, res) => {
  res.json({ tracks: TRACKS });
});

// GET /api/strategy/tire-models
router.get('/tire-models', (req, res) => {
  res.json({ tire_models: TIRE_MODELS });
});

// POST /api/strategy/predict
// Body: { driverId, season, trackId, tyreChoice: ["soft","medium","hard"] }
router.post('/predict', async (req, res) => {
  try {
    const { driverId, season = 2025, trackId = 'silverstone', tyreChoice = ['soft', 'medium', 'hard'] } = req.body;

    if (!driverId) return res.status(400).json({ error: 'driverId required' });

    const track = TRACKS.find(t => t.id === trackId) || TRACKS[2];

    const result = await predictStrategy({
      driverId,
      season,
      totalLaps: track.laps,
      tyreChoice,
      track: track.name,
    });

    res.json(result);
  } catch (err) {
    console.error('Strategy error:', err);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
