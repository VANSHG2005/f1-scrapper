/**
 * Official FIA F1 Points System Calculator
 */

const POINTS_TABLE = {
  1: 25,
  2: 18,
  3: 15,
  4: 12,
  5: 10,
  6: 8,
  7: 6,
  8: 4,
  9: 2,
  10: 1,
};

const SPRINT_POINTS_TABLE = {
  1: 8,
  2: 7,
  3: 6,
  4: 5,
  5: 4,
  6: 3,
  7: 2,
  8: 1,
};

/**
 * Get points for a given finishing position (main race)
 * @param {number|null} position - Finishing position (null = DNF/DSQ)
 * @returns {number} Points awarded
 */
function calculatePoints(position) {
  if (!position || position === null) return 0;
  return POINTS_TABLE[position] || 0;
}

/**
 * Calculate fastest lap bonus point
 * +1 point ONLY if driver finished in top 10 AND set fastest lap
 * @param {boolean} hasFastestLap
 * @param {number|null} finishPosition
 * @returns {number} 0 or 1
 */
function calculateFastestLapBonus(hasFastestLap, finishPosition) {
  if (!hasFastestLap || !finishPosition) return 0;
  return finishPosition <= 10 ? 1 : 0;
}

/**
 * Get sprint race points
 */
function calculateSprintPoints(position) {
  if (!position) return 0;
  return SPRINT_POINTS_TABLE[position] || 0;
}

/**
 * Calculate total points for a race result
 */
function calculateTotalPoints(position, hasFastestLap = false, isSprint = false) {
  if (isSprint) {
    return calculateSprintPoints(position);
  }
  const base = calculatePoints(position);
  const bonus = calculateFastestLapBonus(hasFastestLap, position);
  return base + bonus;
}

/**
 * Calculate points gap between two drivers
 */
function pointsGap(leaderPoints, driverPoints) {
  return leaderPoints - driverPoints;
}

/**
 * Calculate maximum possible points remaining
 * Useful for championship scenarios
 */
function maxPossiblePoints(racesRemaining, includeSprintsCount = 0) {
  const raceMax = 26; // 25 + 1 fastest lap
  const sprintMax = 8;
  return (racesRemaining * raceMax) + (includeSprintsCount * sprintMax);
}

module.exports = {
  calculatePoints,
  calculateFastestLapBonus,
  calculateSprintPoints,
  calculateTotalPoints,
  pointsGap,
  maxPossiblePoints,
  POINTS_TABLE,
  SPRINT_POINTS_TABLE,
};
