/**
 * migrate.js — Run this ONCE to clear corrupted data, then re-scrape
 *
 * Usage:
 *   node migrate.js              → clears only Driver/Team records (safe)
 *   node migrate.js --full       → clears ALL data including results/races
 */

const mongoose = require('mongoose');
const Driver   = require('./models/Driver');
const Team     = require('./models/Team');
const Race     = require('./models/Race');
const Result   = require('./models/Result');

const FULL = process.argv.includes('--full');

async function run() {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/f1championship');
  console.log('✅ Connected to MongoDB\n');

  if (FULL) {
    console.log('🗑️  Dropping ALL data (races, results, drivers, teams)...');
    await Promise.all([
      Driver.deleteMany({}),
      Team.deleteMany({}),
      Race.deleteMany({}),
      Result.deleteMany({}),
    ]);
    console.log('   Done. Run the scraper for each season you want:\n');
    console.log('   node scrapers/runScraper.js 2024');
    console.log('   node scrapers/runScraper.js 2023');
    console.log('   etc.\n');
  } else {
    // Safe migration: only clear Driver and Team (the ones that were corrupted)
    // Keep Race and Result data — standings will be recalculated on next scrape
    const dCount = await Driver.countDocuments();
    const tCount = await Team.countDocuments();
    console.log(`🗑️  Clearing ${dCount} Driver records and ${tCount} Team records...`);
    await Promise.all([
      Driver.deleteMany({}),
      Team.deleteMany({}),
    ]);
    console.log('   Done.\n');
    console.log('   Race and Result data is preserved.');
    console.log('   Re-scrape each season to rebuild standings:\n');

    // Find all unique seasons from Result data
    const seasons = await Result.distinct('season');
    seasons.sort((a,b) => b - a);
    console.log(`   Seasons with stored results: ${seasons.join(', ')}\n`);
    seasons.forEach(yr => console.log(`   node scrapers/runScraper.js ${yr}`));
    console.log('');
  }

  await mongoose.disconnect();
  console.log('✅ Migration complete.');
}

run().catch(err => { console.error(err); process.exit(1); });
