/**
 * models/ChatMessage.js
 */
const mongoose = require('mongoose');

const chatSchema = new mongoose.Schema({
  room:      { type: String, default: 'general' },
  user_id:   { type: String, required: true },
  username:  { type: String, required: true },
  message:   { type: String, required: true, maxlength: 280 },
  avatar:    String, // emoji or color code
  timestamp: { type: Date, default: Date.now },
  reactions: { type: Map, of: Number, default: {} },
}, { timestamps: true });

chatSchema.index({ room: 1, timestamp: -1 });

module.exports = mongoose.model('ChatMessage', chatSchema);

/**
 * models/Prediction.js
 */
// Exported separately below
