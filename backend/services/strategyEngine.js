/**
 * strategyEngine.js
 * Monte Carlo F1 Race Strategy Predictor
 * Simulates undercut/overcut scenarios with tire degradation models
 */

const Result = require('../models/Result');

// ── Tire degradation models (seconds lost per lap beyond cliff) ───────────────
const TIRE_MODELS = {
  soft:   { base_pace: 0.0,  cliff_lap: 18, deg_rate: 0.12, compound: 'soft'   },
  medium: { base_pace: 0.35, cliff_lap: 28, deg_rate: 0.07, compound: 'medium' },
  hard:   { base_pace: 0.75, cliff_lap: 40, deg_rate: 0.04, compound: 'hard'   },
};

const PIT_STOP_LOSS = { min: 19.5, max: 24.0 }; // seconds
const SAFETY_CAR_PROB = 0.22; // 22% chance per race

// ─── Core tire degradation function ──────────────────────────────────────────
function tireLapTime(baseLapTime, compound, lap, jitter = 0) {
  const model = TIRE_MODELS[compound];
  let lapTime = baseLapTime + model.base_pace;

  if (lap > model.cliff_lap) {
    const cliffDeg = (lap - model.cliff_lap) * model.deg_rate;
    lapTime += cliffDeg;
  } else {
    lapTime += lap * 0.008; // gentle early wear
  }

  return lapTime + (Math.random() - 0.5) * jitter;
}

// ─── Simulate a single strategy ──────────────────────────────────────────────
function simulateStrategy(strategy, totalLaps, baseLapTime, pitStopTime) {
  let totalTime = 0;
  let currentLap = 0;
  const lapTimes = [];

  for (let stint = 0; stint < strategy.stints.length; stint++) {
    const { compound, laps } = strategy.stints[stint];

    if (stint > 0) totalTime += pitStopTime; // pit stop time loss

    for (let lap = 0; lap < laps; lap++) {
      const lapTime = tireLapTime(baseLapTime, compound, lap, 0.05);
      totalTime += lapTime;
      lapTimes.push({ lap: currentLap + lap + 1, time: lapTime, compound, stint });
    }
    currentLap += laps;
  }

  return { totalTime, lapTimes };
}

// ─── Monte Carlo simulation ───────────────────────────────────────────────────
function runMonteCarlo(strategies, totalLaps, baseLapTime, runs = 1000) {
  const results = {};

  strategies.forEach(strategy => {
    results[strategy.name] = { wins: 0, totalTimes: [], optimalPitLap: 0 };
  });

  for (let i = 0; i < runs; i++) {
    const pitStopTime = PIT_STOP_LOSS.min + Math.random() * (PIT_STOP_LOSS.max - PIT_STOP_LOSS.min);
    const hasSafetyCar = Math.random() < SAFETY_CAR_PROB;
    const safetyCarLap = hasSafetyCar ? Math.floor(Math.random() * totalLaps) : null;

    const runResults = strategies.map(strategy => {
      const sim = simulateStrategy(strategy, totalLaps, baseLapTime, pitStopTime);
      let time = sim.totalTime;

      // Safety car benefit for cars about to pit
      if (safetyyCar && strategy.stints.length > 1) {
        time -= 8; // free pit window
      }

      return { name: strategy.name, time };
    });

    const fastest = runResults.reduce((a, b) => a.time < b.time ? a : b);
    results[fastest.name].wins++;
    runResults.forEach(r => results[r.name].totalTimes.push(r.time));
  }

  // Calculate stats
  Object.keys(results).forEach(name => {
    const times = results[name].totalTimes;
    results[name].winProbability = (results[name].wins / runs * 100).toFixed(1);
    results[name].avgTime = times.reduce((a, b) => a + b, 0) / times.length;
    results[name].stdDev = Math.sqrt(times.reduce((sum, t) => sum + Math.pow(t - results[name].avgTime, 2), 0) / times.length);
  });

  return results;
}

// ─── Build standard strategies ────────────────────────────────────────────────
function buildStrategies(totalLaps, tyreChoice) {
  const [c1, c2 = 'medium', c3 = 'hard'] = tyreChoice;

  return [
    {
      name: '1-Stop',
      stints: [
        { compound: c1, laps: Math.round(totalLaps * 0.38) },
        { compound: c2, laps: Math.round(totalLaps * 0.62) },
      ],
    },
    {
      name: '2-Stop',
      stints: [
        { compound: c1, laps: Math.round(totalLaps * 0.28) },
        { compound: c2, laps: Math.round(totalLaps * 0.32) },
        { compound: c3, laps: Math.round(totalLaps * 0.40) },
      ],
    },
    {
      name: 'Undercut',
      stints: [
        { compound: c1, laps: Math.round(totalLaps * 0.30) }, // pit early
        { compound: c2, laps: Math.round(totalLaps * 0.70) },
      ],
    },
    {
      name: 'Overcut',
      stints: [
        { compound: c1, laps: Math.round(totalLaps * 0.50) }, // stay out longer
        { compound: c2, laps: Math.round(totalLaps * 0.50) },
      ],
    },
  ];
}

// ─── Get driver base pace from DB ─────────────────────────────────────────────
async function getDriverBasePace(driverId, season) {
  const results = await Result.find({
    driver_id: driverId, season: parseInt(season),
    is_sprint: { $ne: true }, position: { $lte: 15 },
  }).lean();

  if (!results.length) return 90.5; // Default Monaco-ish lap time

  // Approximate: top-10 finishes imply ~90s lap average; adjust by ranking
  const avgPos = results.reduce((sum, r) => sum + (r.position || 10), 0) / results.length;
  return 89 + (avgPos - 1) * 0.15;
}

// ─── Main strategy prediction function ───────────────────────────────────────
async function predictStrategy({ driverId, season, totalLaps, tyreChoice, track }) {
  const baseLapTime = await getDriverBasePace(driverId, season);
  const strategies  = buildStrategies(totalLaps, tyreChoice);
  const mcResults   = runMonteCarlo(strategies, totalLaps, baseLapTime, 1000);

  // Best strategy by win probability
  const best = Object.entries(mcResults).sort(
    (a, b) => parseFloat(b[1].winProbability) - parseFloat(a[1].winProbability)
  )[0];

  // Generate lap-by-lap degradation data for chart
  const degradationData = {};
  ['soft', 'medium', 'hard'].forEach(compound => {
    degradationData[compound] = Array.from({ length: 50 }, (_, i) => ({
      lap: i + 1,
      lapTime: parseFloat(tireLapTime(baseLapTime, compound, i, 0).toFixed(3)),
    }));
  });

  // Undercut vs Overcut gain
  const undercutGain = (mcResults['Overcut']?.avgTime || 0) - (mcResults['Undercut']?.avgTime || 0);
  const overcutGain  = -undercutGain;

  return {
    driver_id:         driverId,
    season,
    track,
    total_laps:        totalLaps,
    base_lap_time:     baseLapTime.toFixed(3),
    recommended_strategy: best[0],
    strategies: Object.entries(mcResults).map(([name, data]) => ({
      name,
      win_probability: data.winProbability,
      avg_race_time:   data.avgTime?.toFixed(1),
      consistency:     data.stdDev?.toFixed(2),
    })),
    undercut_gain:     undercutGain.toFixed(2),
    overcut_gain:      overcutGain.toFixed(2),
    degradation_curves: degradationData,
    optimal_pit_window: {
      early:  Math.round(totalLaps * 0.28),
      normal: Math.round(totalLaps * 0.38),
      late:   Math.round(totalLaps * 0.50),
    },
  };
}

module.exports = { predictStrategy, TIRE_MODELS };
