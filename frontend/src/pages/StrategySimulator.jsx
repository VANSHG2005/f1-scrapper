/**
 * StrategySimulator.jsx
 * F1 Race Strategy Predictor — Monte Carlo visualization
 * Drop into src/ and import in App.jsx
 */

import { useState, useEffect } from 'react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  Legend, ResponsiveContainer, RadarChart, Radar, PolarGrid,
  PolarAngleAxis, PolarRadiusAxis,
} from 'recharts';

const API = '/api';

const COMPOUND_COLORS = { soft: '#e10600', medium: '#FFD700', hard: '#aaa' };
const COMPOUND_LABELS = { soft: 'S', medium: 'M', hard: 'H' };

const Spin = () => (
  <div className="flex flex-col items-center justify-center py-20 gap-4">
    <div className="text-4xl animate-spin">🏎️</div>
    <div className="text-gray-500">Running Monte Carlo simulation…</div>
  </div>
);

function TireChip({ compound }) {
  const colors = { soft: 'bg-red-600', medium: 'bg-yellow-400 text-gray-900', hard: 'bg-gray-400 text-gray-900' };
  return (
    <span className={`inline-flex items-center justify-center w-7 h-7 rounded-full text-xs font-black text-white ${colors[compound] || 'bg-gray-600'}`}>
      {COMPOUND_LABELS[compound] || '?'}
    </span>
  );
}

function StrategyCard({ strategy, isRecommended }) {
  const winPct = parseFloat(strategy.win_probability);
  return (
    <div className={`relative rounded-2xl p-5 border transition-all ${isRecommended
      ? 'border-red-500 bg-red-900/20 shadow-lg shadow-red-900/20'
      : 'border-gray-800 bg-gray-900/60'}`}
    >
      {isRecommended && (
        <div className="absolute -top-3 left-4 bg-red-600 text-white text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-wider">
          ⭐ Recommended
        </div>
      )}
      <div className="flex justify-between items-start mb-3">
        <div className="font-black text-white text-lg">{strategy.name}</div>
        <div className="text-right">
          <div className="text-2xl font-black" style={{ color: isRecommended ? '#e10600' : '#aaa' }}>
            {strategy.win_probability}%
          </div>
          <div className="text-xs text-gray-500">WIN PROB</div>
        </div>
      </div>
      <div className="w-full bg-gray-800 rounded-full h-2 mb-3">
        <div className="h-2 rounded-full bg-red-600 transition-all duration-700"
          style={{ width: `${Math.min(winPct, 100)}%` }} />
      </div>
      <div className="grid grid-cols-2 gap-2 text-xs text-gray-400">
        <div>Race time: <span className="text-white font-bold">{strategy.avg_race_time}s</span></div>
        <div>Variance: <span className="text-white font-bold">±{strategy.consistency}s</span></div>
      </div>
    </div>
  );
}

export default function StrategySimulator({ drivers = [], season }) {
  const [tracks, setTracks]       = useState([]);
  const [driverId, setDriverId]   = useState('');
  const [trackId, setTrackId]     = useState('silverstone');
  const [tyreChoice, setTyreChoice] = useState(['soft', 'medium', 'hard']);
  const [result, setResult]       = useState(null);
  const [loading, setLoading]     = useState(false);
  const [activeTab, setActiveTab] = useState('degradation');

  useEffect(() => {
    fetch(`${API}/strategy/tracks`).then(r => r.json()).then(d => setTracks(d.tracks || []));
  }, []);

  const runSimulation = async () => {
    if (!driverId) return alert('Select a driver first');
    setLoading(true);
    try {
      const res = await fetch(`${API}/strategy/predict`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ driverId, season, trackId, tyreChoice }),
      });
      const data = await res.json();
      setResult(data);
    } catch (e) {
      alert('Simulation failed: ' + e.message);
    } finally {
      setLoading(false);
    }
  };

  // Build degradation chart data
  const degradationData = result?.degradation_curves
    ? Array.from({ length: 50 }, (_, i) => ({
        lap: i + 1,
        soft:   result.degradation_curves.soft?.[i]?.lapTime,
        medium: result.degradation_curves.medium?.[i]?.lapTime,
        hard:   result.degradation_curves.hard?.[i]?.lapTime,
      }))
    : [];

  // Pit window bars
  const pitWindow = result?.optimal_pit_window;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-gray-900 to-gray-800 border border-gray-700 rounded-2xl p-6">
        <div className="text-xs text-gray-500 tracking-widest mb-1">MODULE 1</div>
        <h1 className="text-3xl font-black text-white mb-1">STRATEGY PREDICTOR</h1>
        <p className="text-gray-400 text-sm">Monte Carlo simulation · 1,000 race scenarios · Undercut/Overcut analysis</p>
      </div>

      {/* Inputs */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Driver */}
        <div className="bg-gray-900/60 border border-gray-800 rounded-2xl p-5">
          <div className="text-xs text-gray-500 tracking-widest mb-3">DRIVER</div>
          <select
            value={driverId}
            onChange={e => setDriverId(e.target.value)}
            className="w-full bg-gray-800 border border-gray-700 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-red-600"
          >
            <option value="">Select driver…</option>
            {drivers.map(d => (
              <option key={d.id || d.driver_id} value={d.id || d.driver_id}>
                {d.name || d.driver_name}
              </option>
            ))}
          </select>
        </div>

        {/* Track */}
        <div className="bg-gray-900/60 border border-gray-800 rounded-2xl p-5">
          <div className="text-xs text-gray-500 tracking-widest mb-3">CIRCUIT</div>
          <select
            value={trackId}
            onChange={e => setTrackId(e.target.value)}
            className="w-full bg-gray-800 border border-gray-700 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-red-600"
          >
            {tracks.map(t => <option key={t.id} value={t.id}>{t.name} ({t.laps} laps)</option>)}
          </select>
        </div>

        {/* Tyre Order */}
        <div className="bg-gray-900/60 border border-gray-800 rounded-2xl p-5">
          <div className="text-xs text-gray-500 tracking-widest mb-3">TYRE STRATEGY ORDER</div>
          <div className="flex gap-2">
            {tyreChoice.map((c, i) => (
              <select
                key={i}
                value={c}
                onChange={e => {
                  const next = [...tyreChoice];
                  next[i] = e.target.value;
                  setTyreChoice(next);
                }}
                className="flex-1 bg-gray-800 border border-gray-700 rounded-xl px-2 py-2 text-sm text-white focus:outline-none focus:border-red-600"
              >
                {['soft', 'medium', 'hard'].map(t => (
                  <option key={t} value={t}>{t[0].toUpperCase()}</option>
                ))}
              </select>
            ))}
          </div>
          <div className="flex gap-2 mt-2">
            {tyreChoice.map((c, i) => <TireChip key={i} compound={c} />)}
          </div>
        </div>
      </div>

      {/* Run button */}
      <button
        onClick={runSimulation}
        disabled={loading || !driverId}
        className="w-full py-4 rounded-2xl font-black text-white text-lg disabled:opacity-40 transition-all"
        style={{ background: loading ? '#555' : 'linear-gradient(135deg,#e10600,#8b0000)' }}
      >
        {loading ? '⚙️ Simulating 1,000 races…' : '🔬 RUN MONTE CARLO SIMULATION'}
      </button>

      {loading && <Spin />}

      {/* Results */}
      {result && !loading && (
        <div className="space-y-5 fade-in">
          {/* Strategy cards */}
          <div>
            <div className="text-xs text-gray-500 tracking-widest mb-3">STRATEGY COMPARISON</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              {result.strategies?.map(s => (
                <StrategyCard
                  key={s.name}
                  strategy={s}
                  isRecommended={s.name === result.recommended_strategy}
                />
              ))}
            </div>
          </div>

          {/* Undercut/Overcut */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-gray-900/60 border border-gray-800 rounded-2xl p-5 text-center">
              <div className="text-xs text-gray-500 tracking-widest mb-2">BASE LAP TIME</div>
              <div className="text-3xl font-black text-white">{result.base_lap_time}s</div>
            </div>
            <div className={`rounded-2xl p-5 text-center border ${parseFloat(result.undercut_gain) > 0 ? 'bg-green-900/20 border-green-600/40' : 'bg-red-900/20 border-red-600/40'}`}>
              <div className="text-xs text-gray-500 tracking-widest mb-2">UNDERCUT GAIN</div>
              <div className={`text-3xl font-black ${parseFloat(result.undercut_gain) > 0 ? 'text-green-400' : 'text-red-400'}`}>
                {parseFloat(result.undercut_gain) > 0 ? '+' : ''}{result.undercut_gain}s
              </div>
            </div>
            <div className={`rounded-2xl p-5 text-center border ${parseFloat(result.overcut_gain) > 0 ? 'bg-green-900/20 border-green-600/40' : 'bg-red-900/20 border-red-600/40'}`}>
              <div className="text-xs text-gray-500 tracking-widest mb-2">OVERCUT GAIN</div>
              <div className={`text-3xl font-black ${parseFloat(result.overcut_gain) > 0 ? 'text-green-400' : 'text-red-400'}`}>
                {parseFloat(result.overcut_gain) > 0 ? '+' : ''}{result.overcut_gain}s
              </div>
            </div>
          </div>

          {/* Optimal Pit Window */}
          {pitWindow && (
            <div className="bg-gray-900/60 border border-gray-800 rounded-2xl p-5">
              <div className="text-xs text-gray-500 tracking-widest mb-4">OPTIMAL PIT WINDOW (LAP)</div>
              <div className="relative h-8 bg-gray-800 rounded-full overflow-hidden">
                <div className="absolute inset-y-0 bg-green-600/30 border-l-2 border-r-2 border-green-500 rounded"
                  style={{ left: `${(pitWindow.early / 80) * 100}%`, right: `${100 - (pitWindow.late / 80) * 100}%` }} />
                <div className="absolute inset-y-0 w-0.5 bg-yellow-400"
                  style={{ left: `${(pitWindow.normal / 80) * 100}%` }} />
              </div>
              <div className="flex justify-between text-xs text-gray-500 mt-2">
                <span>Lap {pitWindow.early} <span className="text-green-400">(Undercut)</span></span>
                <span>Lap {pitWindow.normal} <span className="text-yellow-400">(Optimal)</span></span>
                <span>Lap {pitWindow.late} <span className="text-blue-400">(Overcut)</span></span>
              </div>
            </div>
          )}

          {/* Degradation Chart */}
          <div className="bg-gray-900/60 border border-gray-800 rounded-2xl p-6">
            <div className="text-xs text-gray-500 tracking-widest mb-5">TYRE DEGRADATION MODEL</div>
            <div style={{ height: 260 }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={degradationData} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#222" />
                  <XAxis dataKey="lap" stroke="#555" tick={{ fontSize: 10 }} label={{ value: 'Lap', position: 'insideBottomRight', fill: '#666', fontSize: 11 }} />
                  <YAxis stroke="#555" tick={{ fontSize: 10 }} domain={['auto', 'auto']} />
                  <Tooltip
                    contentStyle={{ background: '#111', border: '1px solid #333', borderRadius: 12 }}
                    labelStyle={{ color: '#999' }}
                  />
                  <Legend />
                  {['soft', 'medium', 'hard'].map(c => (
                    <Line key={c} type="monotone" dataKey={c} stroke={COMPOUND_COLORS[c]}
                      strokeWidth={2} dot={false} name={c.charAt(0).toUpperCase() + c.slice(1)} />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
