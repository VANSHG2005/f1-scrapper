const express = require('express');
const router  = express.Router();
const { runFullScrape, scrapeStandingsOnly, recalculateStandings } = require('../scrapers/f1Scraper');

let scrapeStatus = { running: false, lastRun: null, report: null };

// POST /api/scraper/run/:year
router.post('/run/:year', async (req, res) => {
  if (scrapeStatus.running) {
    return res.status(409).json({ error: 'Scraper already running', status: scrapeStatus });
  }
  const year = parseInt(req.params.year);
  if (year < 1950 || year > new Date().getFullYear() + 1) {
    return res.status(400).json({ error: 'Year must be between 1950 and present' });
  }

  scrapeStatus.running = true;
  res.json({ message: `Scrape started for ${year}`, status: 'running' });

  runFullScrape(year)
    .then(report => {
      scrapeStatus = { running: false, lastRun: new Date().toISOString(), report };
      console.log(`✅ Scrape complete for ${year}`);
    })
    .catch(err => {
      scrapeStatus = { running: false, lastRun: new Date().toISOString(), error: err.message };
      console.error(`❌ Scrape failed for ${year}:`, err.message);
    });
});

// GET /api/scraper/status
router.get('/status', (req, res) => res.json(scrapeStatus));

// POST /api/scraper/recalculate/:year
router.post('/recalculate/:year', async (req, res) => {
  try {
    const year = parseInt(req.params.year);
    const result = await recalculateStandings(year);
    res.json({ success: true, year, ...result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
