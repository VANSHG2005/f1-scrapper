/**
 * services/analyticsEngine.js
 * Driver performance analytics + ML-style rating engine
 */

const Driver = require('../models/Driver');
const Result = require('../models/Result');

// ── Statistical helpers ───────────────────────────────────────────────────────
function stdDeviation(arr) {
  if (!arr.length) return 0;
  const mean = arr.reduce((a, b) => a + b, 0) / arr.length;
  return Math.sqrt(arr.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / arr.length);
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function scale(v, lo, hi, outLo = 0, outHi = 100) {
  return outLo + ((v - lo) / (hi - lo)) * (outHi - outLo);
}

// ── Compute driver analytics for one season ───────────────────────────────────
async function computeDriverAnalytics(driverId, season) {
  const [driver, results] = await Promise.all([
    Driver.findOne({ driver_id: driverId, season: parseInt(season) }).lean(),
    Result.find({ driver_id: driverId, season: parseInt(season), is_sprint: { $ne: true } })
      .sort({ race_id: 1 }).lean(),
  ]);

  if (!driver) return null;

  const positions = results.filter(r => r.position).map(r => r.position);
  const grids     = results.filter(r => r.grid_position).map(r => r.grid_position);
  const finishes  = results.map(r => r.position || 20);

  const totalRaces = results.length || 1;

  // ── Scores (0-100) ────────────────────────────────────────────────────────

  // Consistency: inverse of positional std deviation
  const posStdDev = stdDeviation(finishes);
  const consistencyScore = clamp(100 - posStdDev * 5, 0, 100);

  // Aggression: positions gained on average (grid -> finish)
  const gainedArr = results.filter(r => r.position && r.grid_position)
    .map(r => r.grid_position - r.position);
  const avgGained = gainedArr.length
    ? gainedArr.reduce((a, b) => a + b, 0) / gainedArr.length
    : 0;
  const aggressionScore = clamp(50 + avgGained * 6, 0, 100);

  // Qualifying delta (grid avg vs finish avg)
  const avgGrid   = grids.length ? grids.reduce((a, b) => a + b, 0) / grids.length : 10;
  const avgFinish = positions.length ? positions.reduce((a, b) => a + b, 0) / positions.length : 10;
  const qualiDelta = avgGrid - avgFinish; // positive = improves in race

  // Pace: based on championship rank (inverse) + wins + fastest laps
  const paceScore = clamp(
    100 - (driver.championship_rank - 1) * 4 +
    (driver.wins || 0) * 3 +
    (driver.fastest_laps || 0) * 2,
    0, 100
  );

  // Race craft: podiums + positions gained + DNF penalty
  const racecraftScore = clamp(
    (driver.podiums || 0) * 5 +
    avgGained * 4 +
    (totalRaces - (driver.dnfs || 0)) / totalRaces * 30,
    0, 100
  );

  // Points efficiency
  const pointsPerRace = (driver.total_points || 0) / totalRaces;
  const pointsScore   = clamp(scale(pointsPerRace, 0, 25, 0, 100), 0, 100);

  // ── Overall Rating (weighted) ─────────────────────────────────────────────
  const overallRating = clamp(Math.round(
    consistencyScore * 0.20 +
    aggressionScore  * 0.15 +
    paceScore        * 0.30 +
    racecraftScore   * 0.20 +
    pointsScore      * 0.15
  ), 0, 100);

  // ── Points progression ────────────────────────────────────────────────────
  let cumPts = 0;
  const pointsProgression = results.map((r, i) => {
    cumPts += r.points;
    return { race: i + 1, race_id: r.race_id, points: r.points, cumulative: cumPts, position: r.position };
  });

  // ── Win rate & podium rate ─────────────────────────────────────────────────
  return {
    driver_id:    driverId,
    season,
    driver_name:  driver.driver_name,
    team_name:    driver.team_name,
    overall_rating: overallRating,
    radar: {
      consistency:   Math.round(consistencyScore),
      aggression:    Math.round(aggressionScore),
      pace:          Math.round(paceScore),
      racecraft:     Math.round(racecraftScore),
      points_score:  Math.round(pointsScore),
    },
    stats: {
      total_races:    totalRaces,
      wins:           driver.wins || 0,
      podiums:        driver.podiums || 0,
      dnfs:           driver.dnfs || 0,
      fastest_laps:   driver.fastest_laps || 0,
      avg_finish:     avgFinish.toFixed(1),
      avg_grid:       avgGrid.toFixed(1),
      quali_delta:    qualiDelta.toFixed(2),
      points_per_race: pointsPerRace.toFixed(1),
      win_rate:       ((driver.wins || 0) / totalRaces * 100).toFixed(1),
      podium_rate:    ((driver.podiums || 0) / totalRaces * 100).toFixed(1),
      positions_gained: avgGained.toFixed(2),
    },
    points_progression: pointsProgression,
  };
}

// ── Season rankings by overall rating ────────────────────────────────────────
async function getSeasonRankings(season) {
  const drivers = await Driver.find({ season: parseInt(season) }).lean();

  const ratings = await Promise.all(
    drivers.map(d => computeDriverAnalytics(d.driver_id, season))
  );

  return ratings
    .filter(Boolean)
    .sort((a, b) => b.overall_rating - a.overall_rating);
}

module.exports = { computeDriverAnalytics, getSeasonRankings };
