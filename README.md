# 🏎️ F1 Intelligence Platform

A production-level Formula 1 Intelligence Platform built on top of the F1 Championship Management System, adding 5 advanced modules for strategy prediction, telemetry visualization, driver analytics, AI commentary, and fan engagement.

---

## 🏗️ Architecture

```
frontend/src/
├── App.jsx                    # Main dashboard (14 nav pages)
├── StrategySimulator.jsx      # Module 1: Monte Carlo strategy predictor
├── TelemetryDashboard.jsx     # Module 2: Lap telemetry visualization
├── DriverAnalytics.jsx        # Module 3: Driver rating & radar charts
├── RaceReplay.jsx             # Module 4: AI commentary race replay
├── FanZone.jsx                # Module 5: Live chat, predictions, polls
├── index.css / main.jsx / api.js
└── index.html

backend/
├── server.js                  # Express + Socket.io entry point
├── models/
│   ├── Driver.js / Team.js / Race.js / Result.js
│   ├── LiveRaceState.js / LiveUpdate.js
│   ├── Telemetry.js           # NEW
│   ├── ChatMessage.js         # NEW
│   ├── Prediction.js          # NEW
│   └── Poll.js                # NEW
├── routes/
│   ├── championship.js / drivers.js / teams.js
│   ├── races.js / scraper.js / extra.js / live.js
│   ├── strategy.js            # NEW — POST /api/strategy/predict
│   ├── telemetry.js           # NEW — GET  /api/telemetry/:raceId/:driverId
│   ├── analytics.js           # NEW — GET  /api/analytics/driver/:id
│   ├── commentary.js          # NEW — GET  /api/commentary/:raceId
│   └── fan.js                 # NEW — chat, predictions, polls, leaderboard
├── services/
│   ├── strategyEngine.js      # Monte Carlo simulation, tire models
│   ├── analyticsEngine.js     # Driver rating formula, radar scores
│   └── commentaryEngine.js    # Natural language commentary templates
├── scrapers/
│   ├── f1Scraper.js
│   └── runScraper.js
└── utils/
    └── pointsCalculator.js
```

---

## ⚡ Quick Start

### Option A: Docker (Recommended)
```bash
docker-compose up -d
```
Access at `http://localhost:3000`

### Option B: Manual

**Backend:**
```bash
cd backend
cp .env.example .env
npm install
npm run dev
```

**Frontend:**
```bash
cd frontend
npm install
npm run dev
```

---

## 🌐 Full API Reference

### Existing Endpoints
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/championship/:year` | Full championship summary |
| GET | `/api/championship/:year/race/:round` | Single race results |
| GET | `/api/drivers/season/:year` | All drivers in season |
| GET | `/api/teams/season/:year` | All teams in season |
| GET | `/api/schedule/:year` | Race calendar |
| GET | `/api/hall-of-fame` | Champions by season |
| POST | `/api/scraper/run/:year` | Trigger scrape |
| GET | `/api/live/timing/:season` | Live timing |

### New Intelligence Endpoints
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/strategy/tracks` | Available circuits |
| POST | `/api/strategy/predict` | Monte Carlo simulation |
| GET | `/api/telemetry/:raceId/:driverId` | Lap summaries |
| GET | `/api/telemetry/:raceId/:driverId/:lap` | Full channel data |
| GET | `/api/telemetry/compare/:raceId?d1=&d2=` | Driver comparison |
| GET | `/api/analytics/driver/:id?season=` | Driver rating + radar |
| GET | `/api/analytics/season/:year/rankings` | All drivers ranked |
| GET | `/api/analytics/compare?d1=&d2=&season=` | Head-to-head |
| GET | `/api/commentary/:raceId?style=expert` | AI commentary |
| GET | `/api/fan/chat/:room` | Recent messages |
| POST | `/api/fan/chat` | Post chat message |
| POST | `/api/fan/predictions` | Submit prediction |
| GET | `/api/fan/leaderboard` | Fan points ranking |
| GET | `/api/fan/polls` | Active polls |
| POST | `/api/fan/polls` | Create poll |
| POST | `/api/fan/polls/:id/vote` | Cast vote |

---

## 🧠 New Module Details

### Module 1 — Strategy Predictor
- Monte Carlo simulation (1,000 runs per strategy)
- 4 strategies: 1-Stop, 2-Stop, Undercut, Overcut
- Tire degradation models (Soft/Medium/Hard)
- Pit stop time sampling (19.5–24s), safety car probability (22%)
- Output: win probability, optimal pit window, undercut/overcut gain

### Module 2 — Telemetry Dashboard
- Speed, throttle, brake, gear, RPM, DRS per lap
- Animated SVG track map with car position
- 2-driver comparison overlay
- Falls back to realistic simulation when no real data

### Module 3 — Analytics Engine
- 0–100 overall driver rating (weighted 5-factor formula)
- Radar chart: Pace, Consistency, Racecraft, Aggression, Points
- Season rankings table, head-to-head comparison
- Points progression timeline

### Module 4 — AI Commentary + Race Replay
- 3 styles: Expert (technical), Casual (accessible), Funny (irreverent)
- Timeline scrubber with auto-play (0.5×–4× speed)
- Key moment detection (incidents, fastest laps, pit stops)
- Driven by LiveUpdate collection — seed via `POST /api/live/add`

### Module 5 — Fan Zone
- Real-time chat via Socket.io (REST fallback if unavailable)
- Race predictions with point scoring (Winner: 10pts, Pole: 5pts, FL: 3pts)
- Poll system with live vote percentages
- Global leaderboard from resolved predictions
- Persistent fan identity (localStorage)

---

## 🏆 Prediction Scoring
| Correct Call | Points |
|---|---|
| Race Winner | 10 |
| Pole Position | 5 |
| Fastest Lap | 3 |
| Podium (each) | 2 |

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18, Recharts, Tailwind CSS |
| Backend | Node.js 20, Express 4 |
| Real-time | Socket.io 4 |
| Scraper | Jolpica F1 API |
| Database | MongoDB 7 (Mongoose) |
| Scheduling | node-cron |
| Container | Docker + Docker Compose |

---

## 📝 Seeding Demo Data

```bash
# Create a poll
curl -X POST http://localhost:5000/api/fan/polls \
  -H "Content-Type: application/json" \
  -d '{"question":"Who wins the next race?","options":["Norris","Verstappen","Leclerc"],"category":"race"}'

# Add live commentary event
curl -X POST http://localhost:5000/api/live/add \
  -H "Content-Type: application/json" \
  -d '{"race_id":"2025-R1","type":"pit_stop","message":"Lando Norris pits for medium tyres","important":false}'

# Resolve predictions after a race (admin)
curl -X POST http://localhost:5000/api/fan/predictions/resolve/2025-R1
```
