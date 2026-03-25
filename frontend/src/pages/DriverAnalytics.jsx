/**
 * DriverAnalytics.jsx
 * Driver performance analytics — radar chart, rating, trend graphs
 */

import { useState, useEffect } from 'react';
import {
  RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend, BarChart, Bar, Cell,
} from 'recharts';

const API = '/api';

const RATING_COLORS = r => r >= 80 ? '#22c55e' : r >= 60 ? '#FFD700' : r >= 40 ? '#FF8C00' : '#e10600';

function RatingMeter({ value }) {
  const color = RATING_COLORS(value);
  const circumference = 2 * Math.PI * 54;
  const offset = circumference * (1 - value / 100);
  return (
    <div className="flex flex-col items-center">
      <svg width="130" height="130" viewBox="0 0 130 130">
        <circle cx="65" cy="65" r="54" fill="none" stroke="#222" strokeWidth="10" />
        <circle cx="65" cy="65" r="54" fill="none" stroke={color} strokeWidth="10"
          strokeDasharray={circumference} strokeDashoffset={offset}
          strokeLinecap="round" transform="rotate(-90 65 65)"
          style={{ transition: 'stroke-dashoffset 1s ease' }} />
        <text x="65" y="62" textAnchor="middle" fill="white" fontSize="28" fontWeight="900">{value}</text>
        <text x="65" y="78" textAnchor="middle" fill="#666" fontSize="11">RATING</text>
      </svg>
    </div>
  );
}

function StatRow({ label, value, unit = '', highlight = false }) {
  return (
    <div className={`flex justify-between items-center py-2.5 border-b border-gray-800/50 ${highlight ? 'text-yellow-400' : ''}`}>
      <span className="text-gray-400 text-sm">{label}</span>
      <span className={`font-bold text-sm ${highlight ? 'text-yellow-400' : 'text-white'}`}>{value}{unit}</span>
    </div>
  );
}

export default function DriverAnalytics({ drivers = [], season }) {
  const [driverId, setDriverId]   = useState('');
  const [compareId, setCompareId] = useState('');
  const [data, setData]           = useState(null);
  const [cmpData, setCmpData]     = useState(null);
  const [rankings, setRankings]   = useState([]);
  const [loading, setLoading]     = useState(false);
  const [tab, setTab]             = useState('profile');

  // Load rankings
  useEffect(() => {
    if (!season) return;
    fetch(`${API}/analytics/season/${season}/rankings`)
      .then(r => r.json())
      .then(d => setRankings(d.rankings || []))
      .catch(() => {});
  }, [season]);

  const loadDriver = async (id, setter) => {
    if (!id) return setter(null);
    setLoading(true);
    try {
      const res = await fetch(`${API}/analytics/driver/${id}?season=${season}`);
      const d = await res.json();
      setter(d);
    } catch (e) { setter(null); }
    finally { setLoading(false); }
  };

  useEffect(() => { loadDriver(driverId, setData); }, [driverId, season]);
  useEffect(() => { loadDriver(compareId, setCmpData); }, [compareId, season]);

  // Radar data
  const radarData = data ? [
    { attr: 'Pace',        d1: data.radar.pace,         d2: cmpData?.radar?.pace },
    { attr: 'Consistency', d1: data.radar.consistency,  d2: cmpData?.radar?.consistency },
    { attr: 'Racecraft',   d1: data.radar.racecraft,    d2: cmpData?.radar?.racecraft },
    { attr: 'Aggression',  d1: data.radar.aggression,   d2: cmpData?.radar?.aggression },
    { attr: 'Points',      d1: data.radar.points_score, d2: cmpData?.radar?.points_score },
  ] : [];

  const d1Color = '#e10600';
  const d2Color = '#3b82f6';

  const tabs = [
    { id: 'profile',     label: 'Profile'     },
    { id: 'compare',     label: 'Compare'     },
    { id: 'progression', label: 'Points'      },
    { id: 'rankings',    label: 'Rankings'    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-gray-900 to-gray-800 border border-gray-700 rounded-2xl p-6">
        <div className="text-xs text-gray-500 tracking-widest mb-1">MODULE 3</div>
        <h1 className="text-3xl font-black text-white mb-1">ANALYTICS ENGINE</h1>
        <p className="text-gray-400 text-sm">Driver rating · Radar analysis · Performance metrics · Season rankings</p>
      </div>

      {/* Controls */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-gray-900/60 border border-gray-800 rounded-2xl p-4">
          <div className="text-xs text-gray-500 mb-2">PRIMARY DRIVER</div>
          <select value={driverId} onChange={e => setDriverId(e.target.value)}
            className="w-full bg-gray-800 border border-gray-700 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-red-600">
            <option value="">Select driver…</option>
            {drivers.map(d => <option key={d.id || d.driver_id} value={d.id || d.driver_id}>{d.name || d.driver_name}</option>)}
          </select>
        </div>
        <div className="bg-gray-900/60 border border-gray-800 rounded-2xl p-4">
          <div className="text-xs text-gray-500 mb-2">COMPARE WITH (optional)</div>
          <select value={compareId} onChange={e => setCompareId(e.target.value)}
            className="w-full bg-gray-800 border border-gray-700 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500">
            <option value="">No comparison</option>
            {drivers.filter(d => (d.id || d.driver_id) !== driverId).map(d =>
              <option key={d.id || d.driver_id} value={d.id || d.driver_id}>{d.name || d.driver_name}</option>)}
          </select>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-gray-900/60 border border-gray-800 rounded-2xl p-1">
        {tabs.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className="flex-1 py-2 rounded-xl text-sm font-bold transition-all"
            style={{ background: tab === t.id ? '#e10600' : 'transparent', color: tab === t.id ? 'white' : '#666' }}>
            {t.label}
          </button>
        ))}
      </div>

      {loading && (
        <div className="text-center py-12 text-gray-500">
          <div className="text-3xl animate-spin inline-block">🔄</div>
        </div>
      )}

      {/* Profile Tab */}
      {tab === 'profile' && data && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 fade-in">
          {/* Rating + radar */}
          <div className="bg-gray-900/60 border border-gray-800 rounded-2xl p-6 flex flex-col items-center">
            <div className="text-xs text-gray-500 tracking-widest mb-4">{data.driver_name} · {data.team_name}</div>
            <RatingMeter value={data.overall_rating} />
            <div className="text-xs text-gray-500 mt-2">DRIVER RATING SCORE</div>
            <div className="grid grid-cols-2 gap-2 w-full mt-4">
              {Object.entries(data.radar).map(([k, v]) => (
                <div key={k} className="bg-gray-800/60 rounded-lg px-3 py-2">
                  <div className="text-xs text-gray-500">{k.replace('_', ' ').toUpperCase()}</div>
                  <div className="font-black text-white">{v}</div>
                  <div className="h-1 bg-gray-700 rounded mt-1">
                    <div className="h-1 rounded" style={{ width: `${v}%`, backgroundColor: RATING_COLORS(v) }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Radar chart */}
          <div className="bg-gray-900/60 border border-gray-800 rounded-2xl p-5">
            <div className="text-xs text-gray-500 tracking-widest mb-2">PERFORMANCE RADAR</div>
            <div style={{ height: 300 }}>
              <ResponsiveContainer>
                <RadarChart data={radarData}>
                  <PolarGrid stroke="#333" />
                  <PolarAngleAxis dataKey="attr" tick={{ fill: '#888', fontSize: 11 }} />
                  <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
                  <Radar name={data.driver_name} dataKey="d1" stroke={d1Color} fill={d1Color} fillOpacity={0.2} strokeWidth={2} />
                  {cmpData && <Radar name={cmpData.driver_name} dataKey="d2" stroke={d2Color} fill={d2Color} fillOpacity={0.1} strokeWidth={2} />}
                  <Legend />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Stats */}
          <div className="bg-gray-900/60 border border-gray-800 rounded-2xl p-5">
            <div className="text-xs text-gray-500 tracking-widest mb-3">SEASON STATS</div>
            <StatRow label="Races" value={data.stats.total_races} />
            <StatRow label="Wins" value={data.stats.wins} highlight={data.stats.wins > 0} />
            <StatRow label="Podiums" value={data.stats.podiums} />
            <StatRow label="Win Rate" value={data.stats.win_rate} unit="%" />
            <StatRow label="Avg Finish" value={data.stats.avg_finish} />
            <StatRow label="Avg Grid" value={data.stats.avg_grid} />
            <StatRow label="Positions Gained" value={parseFloat(data.stats.positions_gained) > 0 ? `+${data.stats.positions_gained}` : data.stats.positions_gained} />
            <StatRow label="Points/Race" value={data.stats.points_per_race} />
            <StatRow label="Fastest Laps" value={data.stats.fastest_laps} />
            <StatRow label="DNFs" value={data.stats.dnfs} highlight={data.stats.dnfs > 3} />
          </div>
        </div>
      )}

      {/* Progression Tab */}
      {tab === 'progression' && data && (
        <div className="bg-gray-900/60 border border-gray-800 rounded-2xl p-6 fade-in">
          <div className="text-xs text-gray-500 tracking-widest mb-4">CUMULATIVE POINTS</div>
          <div style={{ height: 300 }}>
            <ResponsiveContainer>
              <LineChart data={data.points_progression}>
                <CartesianGrid strokeDasharray="3 3" stroke="#222" />
                <XAxis dataKey="race" stroke="#555" tick={{ fontSize: 10 }} />
                <YAxis stroke="#555" tick={{ fontSize: 10 }} />
                <Tooltip contentStyle={{ background: '#111', border: '1px solid #333', borderRadius: 8 }}
                  formatter={(v, name) => [v, name === 'cumulative' ? 'Total Pts' : 'Race Pts']} />
                <Line type="monotone" dataKey="cumulative" stroke="#e10600" strokeWidth={2.5} dot={{ r: 3, fill: '#e10600' }} name="cumulative" />
                {cmpData && <Line type="monotone" dataKey="cumulative" data={cmpData.points_progression}
                  stroke={d2Color} strokeWidth={2.5} dot={{ r: 3, fill: d2Color }} name={cmpData.driver_name} strokeDasharray="5 3" />}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Rankings Tab */}
      {tab === 'rankings' && (
        <div className="bg-gray-900/60 border border-gray-800 rounded-2xl overflow-hidden fade-in">
          <div className="px-5 py-4 border-b border-gray-800 flex justify-between">
            <div className="font-black tracking-wider text-sm">DRIVER RATINGS — {season}</div>
            <div className="text-xs text-gray-500">{rankings.length} drivers ranked</div>
          </div>
          <div className="divide-y divide-gray-800/50">
            {rankings.map((r, i) => (
              <div key={r.driver_id} className="flex items-center gap-4 px-5 py-3 hover:bg-white/3 transition-colors cursor-pointer"
                onClick={() => { setDriverId(r.driver_id); setTab('profile'); }}>
                <div className="w-8 text-center font-black text-gray-600 text-lg">{i + 1}</div>
                <div className="flex-1">
                  <div className="font-bold text-white text-sm">{r.driver_name}</div>
                  <div className="text-xs text-gray-500">{r.team_name}</div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-24 bg-gray-800 rounded-full h-2">
                    <div className="h-2 rounded-full transition-all" style={{ width: `${r.overall_rating}%`, backgroundColor: RATING_COLORS(r.overall_rating) }} />
                  </div>
                  <div className="font-black text-sm w-8 text-right" style={{ color: RATING_COLORS(r.overall_rating) }}>{r.overall_rating}</div>
                </div>
              </div>
            ))}
            {!rankings.length && (
              <div className="py-12 text-center text-gray-600">No rankings data — scrape season {season} first</div>
            )}
          </div>
        </div>
      )}

      {!driverId && tab !== 'rankings' && (
        <div className="text-center py-20 text-gray-600">
          <div className="text-4xl mb-3">📈</div>
          Select a driver to view analytics
        </div>
      )}
    </div>
  );
}
