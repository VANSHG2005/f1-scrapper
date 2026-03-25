#!/usr/bin/env node
/**
 * Manual scraper runner
 * Usage: node scrapers/runScraper.js [year]
 * Example: node scrapers/runScraper.js 2024
 */

require('dotenv').config({ path: '../.env' });
const mongoose = require('mongoose');
const { runFullScrape } = require('./f1Scraper');

const year = parseInt(process.argv[2]) || new Date().getFullYear();
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/f1championship';

console.log(`\n🏁 F1 Championship Scraper`);
console.log(`📅 Season: ${year}`);
console.log(`🗄️  Database: ${MONGO_URI}\n`);

async function main() {
  try {
    await mongoose.connect(MONGO_URI);
    console.log('✅ Database connected\n');

    const report = await runFullScrape(year);

    console.log('\n═══════════════════════════════════════');
    console.log('📋 FINAL SCRAPE REPORT');
    console.log('═══════════════════════════════════════');
    console.log(`Season:         ${report.year}`);
    console.log(`Races Found:    ${report.races_found || 0}`);
    console.log(`Races Scraped:  ${report.races_scraped}`);
    console.log(`Results Stored: ${report.results_stored}`);
    console.log(`Errors:         ${report.errors.length}`);
    if (report.official_verification) {
      console.log(`\n🏆 Drivers Champion: ${report.official_verification.champion_driver}`);
      console.log(`🏗️  Constructors Champion: ${report.official_verification.champion_team}`);
    }
    if (report.errors.length > 0) {
      console.log('\n⚠️  Errors:');
      report.errors.forEach(e => console.log(`  - ${e.race}: ${e.error}`));
    }
    console.log('═══════════════════════════════════════\n');

  } catch (err) {
    console.error('❌ Fatal error:', err.message);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
    console.log('👋 Database disconnected');
    process.exit(0);
  }
}

main();
