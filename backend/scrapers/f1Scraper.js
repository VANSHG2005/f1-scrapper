/**
 * F1 Championship Data Fetcher
 * Uses Jolpica F1 API — https://api.jolpi.ca/ergast/f1/
 *
 * FIX: All Driver/Team upserts are keyed by { driver_id + season }
 *      so each season is an INDEPENDENT document — scraping 2025
 *      never overwrites 2024 data.
 */

const axios  = require('axios');
const Driver = require('../models/Driver');
const Team   = require('../models/Team');
const Race   = require('../models/Race');
const Result = require('../models/Result');

const BASE  = 'https://api.jolpi.ca/ergast/f1';
const DELAY = 350;
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ─── HTTP helper ──────────────────────────────────────────────────────────────
async function fetchJSON(url) {
  const res = await axios.get(url, {
    timeout: 20000,
    headers: { 'Accept': 'application/json', 'User-Agent': 'F1ChampionshipApp/2.0' },
  });
  return res.data;
}

// ── 1. Race schedule ──────────────────────────────────────────────────────────
async function fetchSchedule(year) {
  console.log(`📅 Fetching ${year} schedule...`);
  const data  = await fetchJSON(`${BASE}/${year}.json`);
  const races = data?.MRData?.RaceTable?.Races || [];
  console.log(`   ${races.length} races`);
  return races;
}

// ── 2. Official standings (source of truth) ───────────────────────────────────
async function fetchOfficialStandings(year) {
  console.log(`🏆 Fetching official ${year} standings...`);
  const [dRes, cRes] = await Promise.all([
    fetchJSON(`${BASE}/${year}/driverStandings.json`),
    fetchJSON(`${BASE}/${year}/constructorStandings.json`),
  ]);

  const dRows = dRes?.MRData?.StandingsTable?.StandingsLists?.[0]?.DriverStandings      || [];
  const tRows = cRes?.MRData?.StandingsTable?.StandingsLists?.[0]?.ConstructorStandings || [];

  const drivers = dRows.map(d => ({
    driver_id:    d.Driver.driverId,
    driver_name:  `${d.Driver.givenName} ${d.Driver.familyName}`,
    nationality:  d.Driver.nationality,
    team_name:    d.Constructors?.[0]?.name              || '',
    team_id:      d.Constructors?.[0]?.constructorId     || '',
    total_points: parseFloat(d.points),
    wins:         parseInt(d.wins),
    rank:         parseInt(d.position),
  }));

  const teams = tRows.map(t => ({
    team_id:      t.Constructor.constructorId,
    team_name:    t.Constructor.name,
    nationality:  t.Constructor.nationality,
    total_points: parseFloat(t.points),
    wins:         parseInt(t.wins),
    rank:         parseInt(t.position),
  }));

  console.log(`   ${drivers.length} drivers | ${teams.length} teams`);
  return { drivers, teams };
}

// ── 3. Single race results ────────────────────────────────────────────────────
async function fetchRaceResult(year, round) {
  const data = await fetchJSON(`${BASE}/${year}/${round}/results.json`);
  return data?.MRData?.RaceTable?.Races?.[0] || null;
}

// ── 4. Sprint results ─────────────────────────────────────────────────────────
async function fetchSprintResult(year, round) {
  try {
    const data = await fetchJSON(`${BASE}/${year}/${round}/sprint.json`);
    return data?.MRData?.RaceTable?.Races?.[0] || null;
  } catch {
    return null;
  }
}

// ── 5. Store race + results ───────────────────────────────────────────────────
async function storeRace(raceData, year, isSprint = false) {
  const results = (isSprint ? raceData.SprintResults : raceData.Results) || [];
  const raceId  = `${year}-R${raceData.round}`;

  if (!isSprint) {
    const fl = results.find(r => r.FastestLap?.rank === '1');
    await Race.findOneAndUpdate(
      { race_id: raceId },
      {
        race_id:          raceId,
        season:           year,
        round:            parseInt(raceData.round),
        race_name:        raceData.raceName,
        circuit_name:     raceData.Circuit?.circuitName,
        location:         raceData.Circuit?.Location?.locality,
        country:          raceData.Circuit?.Location?.country,
        date:             new Date(raceData.date),
        status:           'completed',
        winner_driver_id: results[0]?.Driver?.driverId,
        winner_name:      results[0] ? `${results[0].Driver.givenName} ${results[0].Driver.familyName}` : null,
        winner_team:      results[0]?.Constructor?.name,
        fastest_lap_driver: fl ? `${fl.Driver.givenName} ${fl.Driver.familyName}` : null,
        fastest_lap_time:   fl?.FastestLap?.Time?.time || null,
        scraped_at:       new Date(),
      },
      { upsert: true, new: true }
    );
  }

  for (const r of results) {
    const driverId = r.Driver.driverId;
    const teamId   = r.Constructor.constructorId;
    const suffix   = isSprint ? '-S' : '';
    const resultId = `${raceId}${suffix}-${driverId}`;
    const isClass  = !isNaN(parseInt(r.positionText));
    const position = isClass ? parseInt(r.position) : null;
    const points   = parseFloat(r.points) || 0;

    await Result.findOneAndUpdate(
      { result_id: resultId },
      {
        result_id:        resultId,
        race_id:          raceId,
        season:           year,
        is_sprint:        isSprint,
        driver_id:        driverId,
        driver_name:      `${r.Driver.givenName} ${r.Driver.familyName}`,
        team_id:          teamId,
        team_name:        r.Constructor.name,
        position,
        grid_position:    parseInt(r.grid) || null,
        points,
        fastest_lap:      !isSprint && r.FastestLap?.rank === '1',
        fastest_lap_time: r.FastestLap?.Time?.time || null,
        laps_completed:   parseInt(r.laps) || 0,
        race_time:        r.Time?.time || null,
        status:           r.status || 'Finished',
      },
      { upsert: true, new: true }
    );
  }

  return results.length;
}

// ── 6. Save official standings — KEYED BY (driver_id + season) ────────────────
//   *** This is the critical fix: each year is its own document ***
async function saveOfficialStandings(year, drivers, teams) {
  console.log(`\n💾 Saving official ${year} standings...`);

  for (let i = 0; i < drivers.length; i++) {
    const d = drivers[i];
    // KEY = driver_id + season → separate document per year
    await Driver.findOneAndUpdate(
      { driver_id: d.driver_id, season: year },
      {
        driver_id:         d.driver_id,
        season:            year,
        driver_name:       d.driver_name,
        nationality:       d.nationality,
        team_name:         d.team_name,
        team_id:           d.team_id,
        total_points:      d.total_points,
        wins:              d.wins,
        championship_rank: d.rank,
        seasons:           [year],
      },
      { upsert: true, new: true }
    );
  }

  for (let i = 0; i < teams.length; i++) {
    const t = teams[i];
    // KEY = team_id + season → separate document per year
    await Team.findOneAndUpdate(
      { team_id: t.team_id, season: year },
      {
        team_id:           t.team_id,
        season:            year,
        team_name:         t.team_name,
        nationality:       t.nationality,
        total_points:      t.total_points,
        wins:              t.wins,
        championship_rank: t.rank,
        seasons:           [year],
      },
      { upsert: true, new: true }
    );
  }

  // Enrich with podiums/fastest_laps/dnfs from stored results
  await enrichDriverStats(year);
  console.log(`   ✅ Done`);
}

// ── 7. Enrich driver stats (podiums, FL, DNFs) ────────────────────────────────
async function enrichDriverStats(year) {
  const results = await Result.find({ season: year, is_sprint: { $ne: true } });
  const statsMap = {};

  for (const r of results) {
    if (!statsMap[r.driver_id]) {
      statsMap[r.driver_id] = { podiums: 0, fastest_laps: 0, dnfs: 0, finish_sum: 0, races: 0 };
    }
    const s = statsMap[r.driver_id];
    s.races++;
    if (r.position && r.position <= 3) s.podiums++;
    if (r.fastest_lap)                  s.fastest_laps++;
    if (!r.position)                    s.dnfs++;
    if (r.position)                     s.finish_sum += r.position;
  }

  for (const [driverId, s] of Object.entries(statsMap)) {
    // Use season-scoped key so we only update THIS year's record
    await Driver.findOneAndUpdate(
      { driver_id: driverId, season: year },
      {
        podiums:        s.podiums,
        fastest_laps:   s.fastest_laps,
        dnfs:           s.dnfs,
        average_finish: s.races > 0 ? parseFloat((s.finish_sum / s.races).toFixed(1)) : 0,
      }
    );
  }
}

// ── MAIN ──────────────────────────────────────────────────────────────────────
async function runFullScrape(year = new Date().getFullYear()) {
  console.log(`\n${'═'.repeat(55)}`);
  console.log(` 🏁  F1 ${year} Season`);
  console.log(`${'═'.repeat(55)}\n`);

  const report = {
    year, races_scraped: 0, results_stored: 0,
    sprint_races: 0, errors: [],
    started_at: new Date().toISOString(),
  };

  // Official standings first
  let officialDrivers = [], officialTeams = [];
  try {
    const s = await fetchOfficialStandings(year);
    officialDrivers = s.drivers;
    officialTeams   = s.teams;
  } catch (err) {
    console.warn('  ⚠️  Official standings unavailable:', err.message);
  }

  // Race schedule
  const schedule = await fetchSchedule(year);

  // Each race
  for (let i = 0; i < schedule.length; i++) {
    const race = schedule[i];
    const roundNum = parseInt(race.round) || (i + 1);
    const raceDate = new Date(race.date);
    const today = new Date();
    const isFuture = raceDate > today;
    const isToday = raceDate.toDateString() === today.toDateString();
    
    // Always store the basic race info in the database so it appears in the calendar
    const raceId  = `${year}-R${roundNum}`;
    await Race.findOneAndUpdate(
      { race_id: raceId },
      {
        race_id:          raceId,
        season:           year,
        round:            roundNum,
        race_name:        race.raceName,
        circuit_name:     race.Circuit?.circuitName,
        location:         race.Circuit?.Location?.locality,
        country:          race.Circuit?.Location?.country,
        date:             raceDate,
        status:           isFuture ? 'upcoming' : isToday ? 'live' : 'completed',
        scraped_at:       new Date(),
      },
      { upsert: true, new: true }
    );

    if (isFuture) {
      console.log(`  ⏭️  Future: R${roundNum} ${race.raceName} (Stored as upcoming)`);
      continue;
    }

    if (isToday) {
      console.log(`  🔴 Live: R${roundNum} ${race.raceName} (Checking for results...)`);
    } else {
      process.stdout.write(`  🏎️  R${String(roundNum).padStart(2,'0')} ${race.raceName}... `);
    }

    try {
      const raceData = await fetchRaceResult(year, roundNum);
      if (raceData?.Results?.length) {
        const n = await storeRace(raceData, year, false);
        report.races_scraped++;
        report.results_stored += n;
        process.stdout.write(`✅(${n}) `);
      } else {
        process.stdout.write(`no results `);
      }
      await sleep(DELAY);

      const sprintData = await fetchSprintResult(year, roundNum);
      if (sprintData?.SprintResults?.length) {
        const n = await storeRace(sprintData, year, true);
        report.sprint_races++;
        report.results_stored += n;
        process.stdout.write(`⚡(${n}) `);
        await sleep(DELAY);
      }
      console.log('');
    } catch (err) {
      console.log(`❌ ${err.message}`);
      report.errors.push({ race: race.raceName, error: err.message });
    }
  }

  // Save standings
  if (officialDrivers.length) {
    await saveOfficialStandings(year, officialDrivers, officialTeams);
  } else {
    await recalculateStandings(year);
  }

  report.champion_driver = officialDrivers[0]?.driver_name;
  report.champion_team   = officialTeams[0]?.team_name;
  report.completed_at    = new Date().toISOString();

  console.log(`\n${'═'.repeat(55)}`);
  console.log(` 🏆  Champion: ${report.champion_driver} / ${report.champion_team}`);
  console.log(` ✅  Races: ${report.races_scraped} | Results: ${report.results_stored}`);
  console.log(`${'═'.repeat(55)}\n`);

  return report;
}

// ── Fallback: recalculate from stored results ─────────────────────────────────
async function recalculateStandings(year) {
  console.log(`\n📊 Recalculating ${year} from stored results...`);
  const results = await Result.find({ season: year, is_sprint: { $ne: true } });

  const dMap = {}, tMap = {};
  for (const r of results) {
    if (!dMap[r.driver_id]) {
      dMap[r.driver_id] = {
        driver_id: r.driver_id, driver_name: r.driver_name,
        team_name: r.team_name, team_id: r.team_id,
        total_points: 0, wins: 0, podiums: 0, fastest_laps: 0, dnfs: 0,
      };
    }
    const d = dMap[r.driver_id];
    d.total_points += r.points;
    if (r.position === 1)              d.wins++;
    if (r.position && r.position <= 3) d.podiums++;
    if (r.fastest_lap)                 d.fastest_laps++;
    if (!r.position)                   d.dnfs++;

    if (!tMap[r.team_id]) {
      tMap[r.team_id] = { team_id: r.team_id, team_name: r.team_name, total_points: 0, wins: 0 };
    }
    tMap[r.team_id].total_points += r.points;
    if (r.position === 1) tMap[r.team_id].wins++;
  }

  const sortedD = Object.values(dMap).sort((a,b) => b.total_points - a.total_points);
  const sortedT = Object.values(tMap).sort((a,b) => b.total_points - a.total_points);

  // KEY = driver_id + season
  for (let i = 0; i < sortedD.length; i++) {
    await Driver.findOneAndUpdate(
      { driver_id: sortedD[i].driver_id, season: year },
      { ...sortedD[i], season: year, championship_rank: i+1, seasons: [year] },
      { upsert: true, new: true }
    );
  }
  for (let i = 0; i < sortedT.length; i++) {
    await Team.findOneAndUpdate(
      { team_id: sortedT[i].team_id, season: year },
      { ...sortedT[i], season: year, championship_rank: i+1, seasons: [year] },
      { upsert: true, new: true }
    );
  }
}

async function scrapeStandingsOnly(year) {
  return fetchOfficialStandings(year);
}

module.exports = { runFullScrape, scrapeStandingsOnly, recalculateStandings };
