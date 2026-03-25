const mongoose = require('mongoose');

const raceSchema = new mongoose.Schema({
  race_id:             { type: String, required: true },
  season:              { type: Number, required: true },
  race_name:           { type: String, required: true },
  circuit_name:        String,
  location:            String,
  country:             String,
  date:                { type: Date, required: true },
  round:               Number,
  winner_driver_id:    String,
  winner_name:         String,   // ← full display name e.g. "Lando Norris"
  winner_team:         String,
  fastest_lap_driver:  String,
  fastest_lap_time:    String,
  status:              { type: String, enum: ['upcoming','completed','live','cancelled'], default: 'upcoming' },
  highlights_url:      String,
  live_blog_url:       String,
  radio_url:           String,
  scraped_at:          Date,
}, { timestamps: true });

raceSchema.index({ season: 1, round: 1 });
raceSchema.index({ race_id: 1, season: 1 }, { unique: true });

module.exports = mongoose.model('Race', raceSchema);
