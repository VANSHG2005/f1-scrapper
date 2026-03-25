/**
 * routes/telemetry.js
 * GET /api/telemetry/:raceId/:driverId        — all laps summary
 * GET /api/telemetry/:raceId/:driverId/:lap   — single lap detail
 * GET /api/telemetry/compare/:raceId          — 2-driver comparison
 */

const express   = require('express');
const router    = express.Router();
const Telemetry = require('../models/Telemetry');
const Result    = require('../models/Result');

// ── Generate realistic telemetry for a lap ────────────────────────────────────
function generateTelemetryLap(driverId, lap, lapTime = 90.0, compound = 'medium') {
  const samples = 100;
  const speed = [], throttle = [], brake = [], gear = [], rpm = [], drs = [];
  const x_pos = [], y_pos = [];

  // Simulate an oval-ish circuit shape (simplified Silverstone-like)
  for (let i = 0; i < samples; i++) {
    const t = (i / samples) * 2 * Math.PI;
    const phase = i / samples;

    // Speed profile: high on straights, low on corners
    const isStraight = (phase < 0.1 || (phase > 0.3 && phase < 0.45) || (phase > 0.65 && phase < 0.75));
    const isHeavyBrake = (phase > 0.09 && phase < 0.13) || (phase > 0.29 && phase < 0.33) || (phase > 0.64 && phase < 0.68);
    const isDRS = (phase > 0.35 && phase < 0.44) || (phase > 0.67 && phase < 0.74);

    const baseSpeed = isStraight ? 290 + Math.random() * 30 : 90 + Math.random() * 130;
    const tireWear  = 1 - (lap * (compound === 'soft' ? 0.006 : compound === 'medium' ? 0.004 : 0.002));
    speed.push(Math.round(Math.max(60, baseSpeed * tireWear)));

    throttle.push(isHeavyBrake ? 0 : Math.round(isStraight ? 90 + Math.random() * 10 : 40 + Math.random() * 50));
    brake.push(isHeavyBrake ? Math.round(60 + Math.random() * 40) : 0);
    gear.push(isStraight ? 8 : Math.round(3 + Math.random() * 3));
    rpm.push(Math.round((speed[i] / 320) * 12000 + Math.random() * 500));
    drs.push(isDRS);

    // Track shape (simplified SVG-friendly)
    x_pos.push(Math.cos(t) * 400 + Math.sin(2 * t) * 100);
    y_pos.push(Math.sin(t) * 250 + Math.cos(2.5 * t) * 80);
  }

  const sector_1 = parseFloat((lapTime * 0.32 + (Math.random() - 0.5) * 0.3).toFixed(3));
  const sector_2 = parseFloat((lapTime * 0.38 + (Math.random() - 0.5) * 0.3).toFixed(3));
  const sector_3 = parseFloat((lapTime - sector_1 - sector_2).toFixed(3));

  return { speed, throttle, brake, gear, rpm, drs, x_pos, y_pos, sector_1, sector_2, sector_3, lap_time: lapTime };
}

// ── Get or generate telemetry for a driver ────────────────────────────────────
async function getOrGenerateTelemetry(raceId, driverId) {
  // Check DB first
  const stored = await Telemetry.find({ race_id: raceId, driver_id: driverId })
    .select('-x_pos -y_pos -speed -throttle -brake -gear -rpm -drs')
    .lean();

  if (stored.length > 0) return { source: 'db', laps: stored };

  // Generate from race results
  const results = await Result.find({ race_id: raceId, driver_id: driverId }).lean();
  if (!results.length) return { source: 'none', laps: [] };

  // Simulate ~20 laps for demo
  const [r] = results;
  const avgLapTime = 90 + (r.position || 10) * 0.2;
  const laps = [];

  const LAPS_TO_GENERATE = 20;
  for (let lap = 1; lap <= LAPS_TO_GENERATE; lap++) {
    const lapTime = avgLapTime + (lap > 15 ? (lap - 15) * 0.08 : 0) + (Math.random() - 0.5) * 0.3;
    const tel = generateTelemetryLap(driverId, lap, lapTime, 'medium');
    laps.push({ lap, ...tel, race_id: raceId, driver_id: driverId, is_simulated: true });
  }

  return { source: 'simulated', laps };
}

// GET /api/telemetry/:raceId/:driverId
router.get('/:raceId/:driverId', async (req, res) => {
  try {
    const { raceId, driverId } = req.params;
    const data = await getOrGenerateTelemetry(raceId, driverId);

    // Return lap summaries (no raw arrays)
    const summary = data.laps.map(l => ({
      lap:      l.lap,
      lap_time: l.lap_time,
      sector_1: l.sector_1,
      sector_2: l.sector_2,
      sector_3: l.sector_3,
      is_simulated: l.is_simulated,
    }));

    res.json({ race_id: raceId, driver_id: driverId, source: data.source, laps: summary });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/telemetry/:raceId/:driverId/:lap  — full channel data for one lap
router.get('/:raceId/:driverId/:lap', async (req, res) => {
  try {
    const { raceId, driverId, lap } = req.params;

    // Check DB
    const stored = await Telemetry.findOne({ race_id: raceId, driver_id: driverId, lap: parseInt(lap) }).lean();
    if (stored) return res.json({ ...stored, source: 'db' });

    // Generate on-the-fly
    const avgLapTime = 90.5;
    const tel = generateTelemetryLap(driverId, parseInt(lap), avgLapTime + Math.random(), 'medium');
    res.json({ race_id: raceId, driver_id: driverId, lap: parseInt(lap), ...tel, source: 'simulated' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/telemetry/compare/:raceId?d1=xxx&d2=yyy&lap=5
router.get('/compare/:raceId', async (req, res) => {
  try {
    const { raceId } = req.params;
    const { d1, d2, lap = 10 } = req.query;
    if (!d1 || !d2) return res.status(400).json({ error: 'd1 and d2 driver IDs required' });

    const lapNum = parseInt(lap);
    const [tel1, tel2] = await Promise.all([
      Telemetry.findOne({ race_id: raceId, driver_id: d1, lap: lapNum }).lean()
        .then(t => t || { ...generateTelemetryLap(d1, lapNum, 90.2, 'soft'), source: 'simulated' }),
      Telemetry.findOne({ race_id: raceId, driver_id: d2, lap: lapNum }).lean()
        .then(t => t || { ...generateTelemetryLap(d2, lapNum, 90.8, 'medium'), source: 'simulated' }),
    ]);

    res.json({ race_id: raceId, lap: lapNum, driver1: { id: d1, ...tel1 }, driver2: { id: d2, ...tel2 } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
