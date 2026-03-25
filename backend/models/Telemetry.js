/**
 * models/Telemetry.js
 * Stores per-lap telemetry data for drivers
 */

const mongoose = require('mongoose');

const telemetrySchema = new mongoose.Schema({
  race_id:    { type: String, required: true },
  driver_id:  { type: String, required: true },
  season:     { type: Number, required: true },
  lap:        { type: Number, required: true },

  // Channel data (arrays of 100 samples per lap)
  speed:      [Number],    // km/h
  throttle:   [Number],    // 0-100%
  brake:      [Number],    // 0-100%
  gear:       [Number],    // 1-8
  rpm:        [Number],    // engine RPM
  drs:        [Boolean],   // DRS open/closed

  // Sector times
  sector_1:   Number,
  sector_2:   Number,
  sector_3:   Number,
  lap_time:   Number,      // total lap seconds

  // Position on track
  x_pos:      [Number],
  y_pos:      [Number],

  is_simulated: { type: Boolean, default: false },
}, { timestamps: true });

telemetrySchema.index({ race_id: 1, driver_id: 1, lap: 1 }, { unique: true });
telemetrySchema.index({ season: 1, driver_id: 1 });

module.exports = mongoose.model('Telemetry', telemetrySchema);
