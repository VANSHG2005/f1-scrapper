const mongoose = require('mongoose');

const driverSchema = new mongoose.Schema({
  // Compound unique key: one document per driver PER season
  driver_id:         { type: String, required: true },
  season:            { type: Number, required: true },

  driver_name:       { type: String, required: true },
  nationality:       String,
  team_name:         String,
  team_id:           String,
  total_points:      { type: Number, default: 0 },
  wins:              { type: Number, default: 0 },
  podiums:           { type: Number, default: 0 },
  fastest_laps:      { type: Number, default: 0 },
  dnfs:              { type: Number, default: 0 },
  championship_rank: { type: Number, default: 0 },
  win_percentage:    { type: Number, default: 0 },
  average_finish:    { type: Number, default: 0 },
  seasons:           [Number],
}, { timestamps: true });

// Unique compound index: one record per driver per year
driverSchema.index({ driver_id: 1, season: 1 }, { unique: true });
driverSchema.index({ seasons: 1, championship_rank: 1 });

module.exports = mongoose.model('Driver', driverSchema);
