import React, { useState, useEffect } from 'react';

const API = '/api/advanced';

const POINT_SYSTEMS = [
  "Current (25-18-15-12-10-8-6-4-2-1)",
  "2003-2009 (10-8-6-5-4-3-2-1)",
  "1991-2002 (10-6-4-3-2-1)",
  "1960-1990 (9-6-4-3-2-1)",
  "Experimental (15-12-10-8-6-5-4-3-2-1)"
];

export default function AdvancedTools({ season, drivers = [] }) {
  const [tab, setTab] = useState('compare');
  const [d1, setD1] = useState('');
  const [d2, setD2] = useState('');
  const [comparison, setComparison] = useState(null);
  const [system, setSystem] = useState(POINT_SYSTEMS[0]);
  const [simulation, setSimulation] = useState(null);
  const [loading, setLoading] = useState(false);

  const compareDrivers = async () => {
    if (!d1 || !d2) return;
    setLoading(true);
    try {
      const res = await fetch(`${API}/compare/${d1}/${d2}/${season}`);
      const data = await res.json();
      setComparison(data.drivers);
    } catch (e) {}
    setLoading(false);
  };

  const runSimulation = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API}/simulator/${season}/${encodeURIComponent(system)}`);
      const data = await res.json();
      setSimulation(data.standings);
    } catch (e) {}
    setLoading(false);
  };

  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-purple-900/40 to-indigo-900/40 border border-purple-500/30 rounded-2xl p-6">
        <h1 className="text-3xl font-black text-white mb-2 italic uppercase">Advanced Lab</h1>
        <p className="text-purple-200/70 text-sm">Head-to-Head Comparison & Championship Point System Simulator</p>
      </div>

      <div className="flex gap-1 bg-gray-900/60 border border-gray-800 rounded-2xl p-1">
        <button onClick={() => setTab('compare')} className={`flex-1 py-2 rounded-xl text-sm font-bold transition-all ${tab === 'compare' ? 'bg-purple-600 text-white' : 'text-gray-500 hover:text-gray-300'}`}>👤 Head-to-Head</button>
        <button onClick={() => setTab('simulator')} className={`flex-1 py-2 rounded-xl text-sm font-bold transition-all ${tab === 'simulator' ? 'bg-purple-600 text-white' : 'text-gray-500 hover:text-gray-300'}`}>📊 Point Simulator</button>
      </div>

      {tab === 'compare' && (
        <div className="space-y-6 slide-up">
          <div className="bg-gray-900/60 border border-gray-800 rounded-2xl p-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
              <div>
                <label className="text-xs text-gray-500 uppercase font-black mb-2 block">Driver 1</label>
                <select value={d1} onChange={e => setD1(e.target.value)} className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white focus:border-purple-500 outline-none">
                  <option value="">Select Driver...</option>
                  {drivers.map(d => <option key={d.driver_id} value={d.driver_id}>{d.driver_name}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs text-gray-500 uppercase font-black mb-2 block">Driver 2</label>
                <select value={d2} onChange={e => setD2(e.target.value)} className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white focus:border-purple-500 outline-none">
                  <option value="">Select Driver...</option>
                  {drivers.map(d => <option key={d.driver_id} value={d.driver_id}>{d.driver_name}</option>)}
                </select>
              </div>
            </div>
            <button onClick={compareDrivers} disabled={loading || !d1 || !d2} className="w-full py-4 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white font-black rounded-xl transition-all uppercase tracking-widest">Compare Performance</button>
          </div>

          {comparison && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {comparison.map((c, i) => (
                <div key={i} className="bg-gray-900/80 border border-gray-800 rounded-3xl p-8 relative overflow-hidden">
                  <div className="absolute top-0 right-0 p-8 opacity-5 text-8xl font-black italic">{i + 1}</div>
                  <div className="relative z-10">
                    <div className="text-purple-500 font-black text-xs uppercase tracking-[0.3em] mb-2">{c.team_name}</div>
                    <div className="text-3xl font-black text-white mb-8">{c.driver_name}</div>
                    
                    <div className="space-y-4">
                      {[
                        { label: 'Total Points', value: c.points },
                        { label: 'Grand Prix Wins', value: c.wins },
                        { label: 'Podiums', value: c.podiums },
                        { label: 'Avg Finish Pos', value: c.avg_finish },
                        { label: 'DNFs', value: c.dnfs, color: 'text-red-500' },
                        { label: 'Race Entries', value: c.entries },
                      ].map(stat => (
                        <div key={stat.label} className="flex justify-between items-center py-2 border-b border-white/5">
                          <span className="text-gray-500 text-sm font-bold uppercase">{stat.label}</span>
                          <span className={`text-xl font-black ${stat.color || 'text-white'}`}>{stat.value}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'simulator' && (
        <div className="space-y-6 slide-up">
          <div className="bg-gray-900/60 border border-gray-800 rounded-2xl p-6">
            <label className="text-xs text-gray-500 uppercase font-black mb-2 block">Choose System</label>
            <div className="flex flex-col md:flex-row gap-4">
              <select value={system} onChange={e => setSystem(e.target.value)} className="flex-1 bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white focus:border-purple-500 outline-none">
                {POINT_SYSTEMS.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
              <button onClick={runSimulation} disabled={loading} className="px-8 py-3 bg-purple-600 hover:bg-purple-500 text-white font-black rounded-xl transition-all uppercase">Simulate {season}</button>
            </div>
          </div>

          {simulation && (
            <div className="bg-gray-900/60 border border-gray-800 rounded-2xl overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-white/5 border-b border-gray-800">
                    <th className="px-6 py-4 text-left text-xs font-black text-gray-500 uppercase">Rank</th>
                    <th className="px-6 py-4 text-left text-xs font-black text-gray-500 uppercase">Driver</th>
                    <th className="px-6 py-4 text-right text-xs font-black text-gray-500 uppercase">Simulated Pts</th>
                    <th className="px-6 py-4 text-right text-xs font-black text-gray-500 uppercase">Actual Pts</th>
                    <th className="px-6 py-4 text-right text-xs font-black text-gray-500 uppercase">Delta</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-800/50">
                  {simulation.slice(0, 15).map((s, i) => {
                    const delta = s.points - s.original_points;
                    return (
                      <tr key={s.driver_id} className="hover:bg-white/5 transition-colors">
                        <td className="px-6 py-4 font-black text-purple-500">#{s.rank}</td>
                        <td className="px-6 py-4">
                          <div className="font-bold text-white">{s.driver_name}</div>
                          <div className="text-[10px] text-gray-500 uppercase font-black">{s.team_name}</div>
                        </td>
                        <td className="px-6 py-4 text-right font-black text-white text-lg">{s.points}</td>
                        <td className="px-6 py-4 text-right font-bold text-gray-500">{s.original_points}</td>
                        <td className={`px-6 py-4 text-right font-bold ${delta > 0 ? 'text-green-500' : delta < 0 ? 'text-red-500' : 'text-gray-600'}`}>
                          {delta > 0 ? '+' : ''}{delta}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
