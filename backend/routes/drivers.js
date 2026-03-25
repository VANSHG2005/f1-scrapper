const express = require('express');
const router = express.Router();
const Driver = require('../models/Driver');

router.get('/', async (req, res) => {
  try {
    const { season, limit = 30 } = req.query;
    const filter = season ? { seasons: parseInt(season) } : {};
    const drivers = await Driver.find(filter).sort({ total_points: -1 }).limit(parseInt(limit)).lean();
    res.json(drivers);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:driverId', async (req, res) => {
  try {
    const driver = await Driver.findOne({ driver_id: req.params.driverId }).lean();
    if (!driver) return res.status(404).json({ error: 'Driver not found' });
    res.json(driver);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
