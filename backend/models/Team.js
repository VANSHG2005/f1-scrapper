const mongoose = require('mongoose');

const teamSchema = new mongoose.Schema({
  // Compound unique key: one document per team PER season
  team_id:           { type: String, required: true },
  season:            { type: Number, required: true },

  team_name:         { type: String, required: true },
  nationality:       String,
  total_points:      { type: Number, default: 0 },
  wins:              { type: Number, default: 0 },
  podiums:           { type: Number, default: 0 },
  fastest_laps:      { type: Number, default: 0 },
  championship_rank: { type: Number, default: 0 },
  seasons:           [Number],
}, { timestamps: true });

// Unique compound index: one record per team per year
teamSchema.index({ team_id: 1, season: 1 }, { unique: true });
teamSchema.index({ seasons: 1, championship_rank: 1 });

module.exports = mongoose.model('Team', teamSchema);
