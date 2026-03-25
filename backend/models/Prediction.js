/**
 * models/Prediction.js
 */
const mongoose = require('mongoose');

const predictionSchema = new mongoose.Schema({
  user_id:         { type: String, required: true },
  username:        { type: String, required: true },
  race_id:         { type: String, required: true },
  season:          Number,

  // Predictions
  predicted_winner:     String,  // driver_id
  predicted_pole:       String,
  predicted_fastest_lap:String,
  predicted_p2:         String,
  predicted_p3:         String,

  // Resolution
  is_resolved:     { type: Boolean, default: false },
  points_awarded:  { type: Number,  default: 0 },

  // Scoring breakdown
  score_details: {
    winner_correct:      { type: Boolean, default: false },  // 10 pts
    pole_correct:        { type: Boolean, default: false },  // 5 pts
    fastest_lap_correct: { type: Boolean, default: false },  // 3 pts
    podium_correct:      { type: Number,  default: 0 },      // 2 pts each
  },
}, { timestamps: true });

predictionSchema.index({ user_id: 1, race_id: 1 }, { unique: true });
predictionSchema.index({ race_id: 1, is_resolved: 1 });

module.exports = mongoose.model('Prediction', predictionSchema);
