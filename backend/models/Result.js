const mongoose = require('mongoose');

const resultSchema = new mongoose.Schema({
  result_id:         { type: String, required: true, unique: true },
  race_id:           { type: String, required: true },
  season:            { type: Number, required: true },
  is_sprint:         { type: Boolean, default: false },

  driver_id:         { type: String, required: true },
  driver_name:       String,
  team_id:           { type: String, required: true },
  team_name:         String,

  position:          Number,
  grid_position:     Number,
  points:            { type: Number, default: 0 },

  fastest_lap:       { type: Boolean, default: false },
  fastest_lap_time:  String,
  laps_completed:    Number,
  race_time:         String,
  status:            String,
}, { timestamps: true });

resultSchema.index({ race_id: 1, driver_id: 1 });
resultSchema.index({ season: 1, driver_id: 1 });
resultSchema.index({ season: 1, team_id: 1 });
resultSchema.index({ race_id: 1, is_sprint: 1 });

module.exports = mongoose.model('Result', resultSchema);
