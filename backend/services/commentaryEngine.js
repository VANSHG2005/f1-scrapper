/**
 * services/commentaryEngine.js
 * Converts race LiveUpdate events → styled natural language commentary
 */

const LiveUpdate = require('../models/LiveUpdate');
const Race       = require('../models/Race');

// ── Commentary templates by type and style ────────────────────────────────────
const TEMPLATES = {
  pit_stop: {
    casual:  (d, data) => `${d} just dived into the pits! Quick stop, looking for track position.`,
    expert:  (d, data) => `${d} boxes for fresh rubber. The strategy team is going for the undercut here — timing is critical at this stage.`,
    funny:   (d, data) => `${d} went to pit lane — probably needed a snack and some new tyres, in that order.`,
  },
  incident: {
    casual:  (d, data) => `Uh-oh! Something's happened with ${d}. Safety car could be coming out!`,
    expert:  (d, data) => `${d} has been involved in an incident. Race control is reviewing the situation; a safety car deployment would completely reshape the strategy landscape.`,
    funny:   (d, data) => `${d} has introduced the car to the barrier. They did not become friends.`,
  },
  position_change: {
    casual:  (d, data) => `${d} makes a move! What a pass — the crowd loves it!`,
    expert:  (d, data) => `${d} executes a textbook late-braking manoeuvre. That's a critical position gain in the championship fight.`,
    funny:   (d, data) => `${d} overtook someone! The victim is currently contemplating their life choices.`,
  },
  fastest_lap: {
    casual:  (d, data) => `Fastest lap for ${d}! Purple sector, what a lap!`,
    expert:  (d, data) => `${d} sets the fastest lap of the race — that bonus championship point could prove decisive come Abu Dhabi.`,
    funny:   (d, data) => `${d} went absolutely flat-out for that fastest lap. Their engineer is either delighted or having a cardiac event.`,
  },
  general: {
    casual:  (d, data) => data.message || `${d} is holding position for now.`,
    expert:  (d, data) => data.message || `${d} maintains their current strategy. We watch the gap closely.`,
    funny:   (d, data) => data.message || `${d} is doing… racing. On a race track. Exciting.`,
  },
};

// ── Race narrative milestones ─────────────────────────────────────────────────
const RACE_MILESTONES = [
  { lap_pct: 0,    casual: 'Lights out! The race is on!',         expert: 'Formation complete. Five red lights illuminated — and out!', funny: 'And they\'re off! 20 cars, one goal: go fast and turn left (mostly).' },
  { lap_pct: 0.25, casual: 'Quarter distance — strategies becoming clear.', expert: 'At 25% distance the first round of pit stops looms.', funny: 'A quarter done. Time for half the grid to second-guess their tyres.' },
  { lap_pct: 0.50, casual: 'Halfway! The race is really heating up!', expert: 'At the midpoint, the strategic picture is crystallising.', funny: 'Halfway! Your snacks should be running low and your nerves high.' },
  { lap_pct: 0.75, casual: 'Last quarter — we\'re heading to the finale!', expert: 'Final stint underway. Tyre management is now the decisive factor.', funny: 'Three quarters done. This is where ambitions meet tyre wear.' },
];

// ── Extract driver name from message ─────────────────────────────────────────
function extractDriver(message) {
  // Try to find a capitalized name pattern
  const match = message?.match(/([A-Z][a-z]+ [A-Z][a-z]+)/);
  return match?.[1] || 'The driver';
}

// ── Generate commentary for all events ───────────────────────────────────────
async function generateCommentary(raceId, style = 'expert') {
  const validStyle = ['casual', 'expert', 'funny'].includes(style) ? style : 'expert';

  const [race, updates] = await Promise.all([
    Race.findOne({ race_id: raceId }).lean(),
    LiveUpdate.find({ race_id: raceId }).sort({ timestamp: 1 }).lean(),
  ]);

  if (!updates.length && !race) {
    return { race_id: raceId, style, commentary: [], message: 'No race data found' };
  }

  const commentary = updates.map((update, idx) => {
    const driver   = extractDriver(update.message);
    const template = TEMPLATES[update.type]?.[validStyle] || TEMPLATES.general[validStyle];
    const text     = template(driver, update);

    return {
      id:         update._id,
      timestamp:  update.timestamp,
      original:   update.message,
      commentary: text,
      type:       update.type,
      important:  update.important,
      style:      validStyle,
    };
  });

  // Add static race narrative if no live updates
  if (!commentary.length && race) {
    const milestone = RACE_MILESTONES[0];
    commentary.push({
      id: 'start',
      timestamp: race.date,
      original: 'Race start',
      commentary: milestone[validStyle],
      type: 'general',
      important: true,
      style: validStyle,
    });
  }

  return {
    race_id:  raceId,
    race:     race ? { name: race.race_name, circuit: race.circuit_name, date: race.date } : null,
    style:    validStyle,
    total:    commentary.length,
    commentary,
  };
}

// ── Generate commentary for a single event ────────────────────────────────────
function commentaryForEvent(event, style = 'expert') {
  const validStyle = ['casual', 'expert', 'funny'].includes(style) ? style : 'expert';
  const driver = extractDriver(event.message);
  const template = TEMPLATES[event.type]?.[validStyle] || TEMPLATES.general[validStyle];
  return template(driver, event);
}

module.exports = { generateCommentary, commentaryForEvent, TEMPLATES };
