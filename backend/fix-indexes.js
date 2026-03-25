/**
 * fix-indexes.js
 * Run ONCE to drop the old single-field unique indexes that cause E11000,
 * then recreate the correct compound (driver_id + season) indexes.
 *
 * Usage: node fix-indexes.js
 */
require('dotenv').config();
const mongoose = require('mongoose');

const MONGO = process.env.MONGO_URI || 'mongodb://localhost:27017/f1championship';

async function run() {
  await mongoose.connect(MONGO);
  console.log('✅ Connected\n');

  const db = mongoose.connection.db;

  // ── Drop bad indexes on drivers collection ────────────────────────────────
  try {
    const driverIndexes = await db.collection('drivers').indexes();
    console.log('Current driver indexes:', driverIndexes.map(i => i.name));

    for (const idx of driverIndexes) {
      // Drop any single-field unique index on driver_id (the bad one)
      if (idx.name === 'driver_id_1' || (idx.key?.driver_id && !idx.key?.season)) {
        await db.collection('drivers').dropIndex(idx.name);
        console.log(`🗑️  Dropped driver index: ${idx.name}`);
      }
    }
  } catch (e) {
    console.log('Driver index drop skipped:', e.message);
  }

  // ── Drop bad indexes on teams collection ──────────────────────────────────
  try {
    const teamIndexes = await db.collection('teams').indexes();
    console.log('Current team indexes:', teamIndexes.map(i => i.name));

    for (const idx of teamIndexes) {
      if (idx.name === 'team_id_1' || (idx.key?.team_id && !idx.key?.season)) {
        await db.collection('teams').dropIndex(idx.name);
        console.log(`🗑️  Dropped team index: ${idx.name}`);
      }
    }
  } catch (e) {
    console.log('Team index drop skipped:', e.message);
  }

  // ── Now load models to recreate correct compound indexes ──────────────────
  require('./models/Driver');
  require('./models/Team');
  await mongoose.syncIndexes();
  console.log('\n✅ Compound indexes recreated: (driver_id + season), (team_id + season)');

  // ── Clear corrupted data (safe - keeps Race/Result records) ───────────────
  const dCount = await mongoose.connection.db.collection('drivers').countDocuments();
  const tCount = await mongoose.connection.db.collection('teams').countDocuments();
  console.log(`\n🗑️  Clearing ${dCount} corrupted driver records and ${tCount} team records...`);
  await mongoose.connection.db.collection('drivers').deleteMany({});
  await mongoose.connection.db.collection('teams').deleteMany({});
  console.log('   Done. Race/Result data preserved.\n');

  const seasons = await mongoose.connection.db.collection('results').distinct('season');
  seasons.sort((a,b) => b - a);
  if (seasons.length) {
    console.log(`📅 Re-scrape these seasons to rebuild standings:\n`);
    seasons.forEach(y => console.log(`   node scrapers/runScraper.js ${y}`));
  }

  console.log('\n✅ Fix complete. You can now scrape without E11000 errors.\n');
  await mongoose.disconnect();
}

run().catch(err => { console.error('❌', err.message); process.exit(1); });
