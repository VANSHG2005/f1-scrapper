const mongoose = require('mongoose');

const liveUpdateSchema = new mongoose.Schema({
  race_id:   { type: String, required: true },
  timestamp: { type: Date, default: Date.now },
  type:      { type: String, enum: ['general', 'incident', 'position_change', 'pit_stop', 'fastest_lap'], default: 'general' },
  message:   { type: String, required: true },
  important: { type: Boolean, default: false },
  driver_id: String,
}, { timestamps: true });

liveUpdateSchema.index({ race_id: 1, timestamp: -1 });

module.exports = mongoose.model('LiveUpdate', liveUpdateSchema);
