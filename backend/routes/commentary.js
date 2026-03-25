/**
 * routes/commentary.js
 * GET /api/commentary/:raceId?style=expert|casual|funny
 * GET /api/commentary/styles
 */

const express = require('express');
const router  = express.Router();
const { generateCommentary } = require('../services/commentaryEngine');

router.get('/styles', (req, res) => {
  res.json({
    styles: [
      { id: 'expert', label: '🎙️ Expert',  description: 'Technical analysis like a seasoned pundit' },
      { id: 'casual', label: '🏁 Casual',  description: 'Friendly and accessible for every fan' },
      { id: 'funny',  label: '😂 Funny',   description: 'Irreverent comedy commentary' },
    ],
  });
});

router.get('/:raceId', async (req, res) => {
  try {
    const { raceId } = req.params;
    const { style = 'expert', limit = 50 } = req.query;

    const data = await generateCommentary(raceId, style);

    // Apply limit
    data.commentary = data.commentary.slice(0, parseInt(limit));
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
