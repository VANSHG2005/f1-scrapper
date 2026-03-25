/**
 * models/Poll.js
 */
const mongoose = require('mongoose');

const pollSchema = new mongoose.Schema({
  question:   { type: String, required: true },
  options:    [{ label: String, votes: { type: Number, default: 0 } }],
  race_id:    String,
  season:     Number,
  is_active:  { type: Boolean, default: true },
  expires_at: Date,
  voters:     [String], // user_ids who voted
  category:   { type: String, enum: ['race', 'driver', 'team', 'general'], default: 'race' },
}, { timestamps: true });

pollSchema.index({ race_id: 1, is_active: 1 });

module.exports = mongoose.model('Poll', pollSchema);
