const mongoose = require('mongoose');

const liveRaceStateSchema = new mongoose.Schema({
  race_id:      { type: String, required: true, unique: true },
  season:       { type: Number, required: true },
  current_lap:  { type: Number, default: 1 },
  total_laps:   { type: Number, default: 58 },
  status:       { type: String, enum: ['pre_race', 'live', 'finished'], default: 'live' },
  positions: [{
    driver_id:   String,
    driver_name: String,
    team_name:   String,
    position:    Number,
    gap:         Number, // Gap to leader in seconds
    interval:    Number, // Gap to car ahead in seconds
    pits:        { type: Number, default: 0 },
    last_lap:    String,
  }]
}, { timestamps: true });

module.exports = mongoose.model('LiveRaceState', liveRaceStateSchema);
