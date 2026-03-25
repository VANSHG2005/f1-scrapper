/**
 * TelemetryDashboard.jsx
 * Driver telemetry visualization with lap time, speed, throttle/brake overlays
 */

import { useState, useEffect, useRef } from 'react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, ReferenceLine,
} from 'recharts';

const API = '/api';

const CHANNEL_COLORS = {
  speed:    '#e10600',
  throttle: '#00d4aa',
  brake:    '#FF8C00',
  rpm:      '#8B5CF6',
};

function MetricCard({ label, value, unit, color = '#aaa' }) {
  return (
    <div className="bg-gray-800/60 rounded-xl p-4 text-center">
      <div className="text-xl font-black text-white">{value}<span className="text-sm text-gray-500 ml-1">{unit}</span></div>
      <div className="text-xs text-gray-500 mt-0.5">{label}</div>
      <div className="h-0.5 rounded mt-2" style={{ backgroundColor: color }} />
    </div>
  );
}

function SectorBadge({ label, time, fastest }) {
  return (
    <div className={`rounded-xl px-4 py-2 text-center border ${fastest ? 'bg-purple-900/30 border-purple-500/60' : 'bg-gray-800/60 border-gray-700'}`}>
      <div className="text-xs text-gray-500 mb-0.5">{label}</div>
      <div className={`font-black text-sm ${fastest ? 'text-purple-400' : 'text-white'}`}>{time?.toFixed(3)}s</div>
      {fastest && <div className="text-[9px] text-purple-400 font-bold">⚡ BEST</div>}
    </div>
  );
}

// SVG Track Map (simplified Silverstone-like shape)
function TrackMap({ x_pos = [], y_pos = [], currentSample = 0 }) {
  if (!x_pos.length) return null;

  const W = 300, H = 200;
  const xs = x_pos, ys = y_pos;
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...ys), maxY = Math.max(...ys);

  const scaleX = v => ((v - minX) / (maxX - minX)) * (W - 20) + 10;
  const scaleY = v => ((v - minY) / (maxY - minY)) * (H - 20) + 10;

  const pathD = xs.map((x, i) => `${i === 0 ? 'M' : 'L'} ${scaleX(x).toFixed(1)} ${scaleY(ys[i]).toFixed(1)}`).join(' ') + ' Z';

  const cx = scaleX(xs[currentSample] ?? xs[0]);
  const cy = scaleY(ys[currentSample] ?? ys[0]);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full rounded-xl bg-gray-900/80" style={{ border: '1px solid #222' }}>
      {/* Track outline */}
      <path d={pathD} fill="none" stroke="#444" strokeWidth="12" strokeLinecap="round" strokeLinejoin="round" />
      <path d={pathD} fill="none" stroke="#222" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
      <path d={pathD} fill="none" stroke="#333" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      {/* Car dot */}
      <circle cx={cx} cy={cy} r="5" fill="#e10600" />
      <circle cx={cx} cy={cy} r="9" fill="none" stroke="#e10600" strokeWidth="1.5" opacity="0.5" />
    </svg>
  );
}

export default function TelemetryDashboard({ races = [], drivers = [] }) {
  const [raceId, setRaceId]       = useState('');
  const [driverId, setDriverId]   = useState('');
  const [compareId, setCompareId] = useState('');
  const [laps, setLaps]           = useState([]);
  const [selectedLap, setSelectedLap] = useState(null);
  const [lapDetail, setLapDetail] = useState(null);
  const [comparing, setComparing] = useState(false);
  const [compareDetail, setCompareDetail] = useState(null);
  const [loading, setLoading]     = useState(false);
  const [sample, setSample]       = useState(0);
  const animRef = useRef(null);

  // Load lap summaries
  useEffect(() => {
    if (!raceId || !driverId) return;
    setLoading(true);
    fetch(`${API}/telemetry/${raceId}/${driverId}`)
      .then(r => r.json())
      .then(d => { setLaps(d.laps || []); setSelectedLap(null); setLapDetail(null); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [raceId, driverId]);

  // Load lap detail
  useEffect(() => {
    if (!raceId || !driverId || !selectedLap) return;
    fetch(`${API}/telemetry/${raceId}/${driverId}/${selectedLap}`)
      .then(r => r.json())
      .then(setLapDetail)
      .catch(() => {});

    if (comparing && compareId) {
      fetch(`${API}/telemetry/${raceId}/${compareId}/${selectedLap}`)
        .then(r => r.json())
        .then(setCompareDetail)
        .catch(() => {});
    }
  }, [selectedLap, raceId, driverId, comparing, compareId]);

  // Animate car dot
  useEffect(() => {
    if (!lapDetail?.speed?.length) return;
    let i = 0;
    animRef.current = setInterval(() => {
      i = (i + 1) % lapDetail.speed.length;
      setSample(i);
    }, 50);
    return () => clearInterval(animRef.current);
  }, [lapDetail]);

  // Build channel comparison data
  const channelData = lapDetail?.speed?.map((_, i) => ({
    sample: i,
    speed:    lapDetail.speed?.[i],
    throttle: lapDetail.throttle?.[i],
    brake:    lapDetail.brake?.[i],
    cmp_speed: compareDetail?.speed?.[i],
    drs:      lapDetail.drs?.[i] ? 100 : 0,
  })) ?? [];

  // Lap time trend
  const lapTimes = laps.map(l => ({ lap: l.lap, time: l.lap_time }));

  const bestSector1 = laps.length ? Math.min(...laps.map(l => l.sector_1).filter(Boolean)) : null;
  const bestSector2 = laps.length ? Math.min(...laps.map(l => l.sector_2).filter(Boolean)) : null;
  const bestSector3 = laps.length ? Math.min(...laps.map(l => l.sector_3).filter(Boolean)) : null;

  const d1Name = drivers.find(d => (d.id || d.driver_id) === driverId)?.name || driverId;
  const d2Name = drivers.find(d => (d.id || d.driver_id) === compareId)?.name || compareId;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-gray-900 to-gray-800 border border-gray-700 rounded-2xl p-6">
        <div className="text-xs text-gray-500 tracking-widest mb-1">MODULE 2</div>
        <h1 className="text-3xl font-black text-white mb-1">TELEMETRY DASHBOARD</h1>
        <p className="text-gray-400 text-sm">Speed · Throttle · Brake · Track Map · Driver Comparison</p>
      </div>

      {/* Controls */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-gray-900/60 border border-gray-800 rounded-2xl p-4">
          <div className="text-xs text-gray-500 mb-2">RACE</div>
          <select value={raceId} onChange={e => setRaceId(e.target.value)}
            className="w-full bg-gray-800 border border-gray-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-red-600">
            <option value="">Select race…</option>
            {races.map(r => <option key={r.race_id || r.id} value={r.race_id || r.id}>{r.race_name || r.name}</option>)}
          </select>
        </div>
        <div className="bg-gray-900/60 border border-gray-800 rounded-2xl p-4">
          <div className="text-xs text-gray-500 mb-2">DRIVER 1</div>
          <select value={driverId} onChange={e => setDriverId(e.target.value)}
            className="w-full bg-gray-800 border border-gray-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-red-600">
            <option value="">Select driver…</option>
            {drivers.map(d => <option key={d.id || d.driver_id} value={d.id || d.driver_id}>{d.name || d.driver_name}</option>)}
          </select>
        </div>
        <div className="bg-gray-900/60 border border-gray-800 rounded-2xl p-4">
          <div className="text-xs text-gray-500 mb-2">COMPARE (optional)</div>
          <select value={compareId} onChange={e => { setCompareId(e.target.value); setComparing(!!e.target.value); }}
            className="w-full bg-gray-800 border border-gray-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500">
            <option value="">No comparison</option>
            {drivers.filter(d => (d.id || d.driver_id) !== driverId).map(d =>
              <option key={d.id || d.driver_id} value={d.id || d.driver_id}>{d.name || d.driver_name}</option>)}
          </select>
        </div>
        <div className="bg-gray-900/60 border border-gray-800 rounded-2xl p-4">
          <div className="text-xs text-gray-500 mb-2">LAP</div>
          <select value={selectedLap || ''} onChange={e => setSelectedLap(parseInt(e.target.value))}
            className="w-full bg-gray-800 border border-gray-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-red-600">
            <option value="">Select lap…</option>
            {laps.map(l => <option key={l.lap} value={l.lap}>Lap {l.lap} — {l.lap_time?.toFixed(3)}s</option>)}
          </select>
        </div>
      </div>

      {loading && (
        <div className="text-center py-12 text-gray-500">
          <div className="text-3xl mb-2 animate-spin inline-block">🔄</div><br />Loading telemetry…
        </div>
      )}

      {/* Lap time chart */}
      {lapTimes.length > 0 && (
        <div className="bg-gray-900/60 border border-gray-800 rounded-2xl p-6">
          <div className="text-xs text-gray-500 tracking-widest mb-4">LAP TIME PROGRESSION</div>
          <div style={{ height: 200 }}>
            <ResponsiveContainer>
              <LineChart data={lapTimes}>
                <CartesianGrid strokeDasharray="3 3" stroke="#222" />
                <XAxis dataKey="lap" stroke="#555" tick={{ fontSize: 10 }} />
                <YAxis stroke="#555" tick={{ fontSize: 10 }} domain={['auto', 'auto']} />
                <Tooltip contentStyle={{ background: '#111', border: '1px solid #333', borderRadius: 8 }}
                  formatter={v => [`${v?.toFixed(3)}s`, 'Lap Time']} />
                {selectedLap && <ReferenceLine x={selectedLap} stroke="#e10600" strokeDasharray="4 2" />}
                <Line type="monotone" dataKey="time" stroke="#e10600" strokeWidth={2} dot={{ r: 2, fill: '#e10600' }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Lap detail */}
      {lapDetail && (
        <div className="space-y-4 fade-in">
          {/* Sector times */}
          <div className="grid grid-cols-3 gap-4">
            <SectorBadge label="SECTOR 1" time={lapDetail.sector_1} fastest={lapDetail.sector_1 === bestSector1} />
            <SectorBadge label="SECTOR 2" time={lapDetail.sector_2} fastest={lapDetail.sector_2 === bestSector2} />
            <SectorBadge label="SECTOR 3" time={lapDetail.sector_3} fastest={lapDetail.sector_3 === bestSector3} />
          </div>

          {/* Live metrics */}
          <div className="grid grid-cols-4 gap-3">
            <MetricCard label="SPEED" value={lapDetail.speed?.[sample]?.toFixed(0)} unit="km/h" color="#e10600" />
            <MetricCard label="THROTTLE" value={lapDetail.throttle?.[sample]} unit="%" color="#00d4aa" />
            <MetricCard label="BRAKE" value={lapDetail.brake?.[sample]} unit="%" color="#FF8C00" />
            <MetricCard label="GEAR" value={lapDetail.gear?.[sample]} unit="" color="#8B5CF6" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Speed + compare chart */}
            <div className="lg:col-span-2 bg-gray-900/60 border border-gray-800 rounded-2xl p-5">
              <div className="text-xs text-gray-500 tracking-widest mb-4">SPEED TRACE</div>
              <div style={{ height: 220 }}>
                <ResponsiveContainer>
                  <LineChart data={channelData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1a1a1a" />
                    <XAxis dataKey="sample" hide />
                    <YAxis stroke="#555" tick={{ fontSize: 10 }} />
                    <Tooltip contentStyle={{ background: '#111', border: '1px solid #333', borderRadius: 8 }}
                      formatter={(v, name) => [`${v} km/h`, name === 'speed' ? d1Name : d2Name]} />
                    <Line dataKey="speed"     stroke="#e10600" strokeWidth={2} dot={false} name="speed" />
                    {comparing && <Line dataKey="cmp_speed" stroke="#3b82f6" strokeWidth={2} dot={false} strokeDasharray="4 2" name="cmp_speed" />}
                    <Line dataKey="drs" stroke="#22c55e" strokeWidth={1} dot={false} opacity={0.5} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              {comparing && (
                <div className="flex gap-4 mt-2 text-xs">
                  <span className="flex items-center gap-1"><span className="w-3 h-0.5 bg-red-600 inline-block" /> {d1Name}</span>
                  <span className="flex items-center gap-1"><span className="w-3 h-0.5 bg-blue-500 inline-block border-dashed" style={{ borderBottom: '2px dashed' }} /> {d2Name}</span>
                  <span className="flex items-center gap-1 text-green-400"><span className="w-3 h-0.5 bg-green-500 inline-block" /> DRS</span>
                </div>
              )}
            </div>

            {/* Track Map */}
            <div className="bg-gray-900/60 border border-gray-800 rounded-2xl p-5">
              <div className="text-xs text-gray-500 tracking-widest mb-4">TRACK POSITION</div>
              <TrackMap x_pos={lapDetail.x_pos} y_pos={lapDetail.y_pos} currentSample={sample} />
              {lapDetail.is_simulated && (
                <div className="text-center text-xs text-gray-600 mt-2">⚙️ Simulated telemetry</div>
              )}
            </div>
          </div>

          {/* Throttle/Brake overlay */}
          <div className="bg-gray-900/60 border border-gray-800 rounded-2xl p-5">
            <div className="text-xs text-gray-500 tracking-widest mb-4">THROTTLE / BRAKE OVERLAY</div>
            <div style={{ height: 160 }}>
              <ResponsiveContainer>
                <LineChart data={channelData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1a1a1a" />
                  <XAxis dataKey="sample" hide />
                  <YAxis stroke="#555" tick={{ fontSize: 10 }} domain={[0, 100]} />
                  <Tooltip contentStyle={{ background: '#111', border: '1px solid #333', borderRadius: 8 }}
                    formatter={(v, name) => [`${v}%`, name]} />
                  <Line dataKey="throttle" stroke="#00d4aa" strokeWidth={2} dot={false} name="Throttle" />
                  <Line dataKey="brake"    stroke="#FF8C00" strokeWidth={2} dot={false} name="Brake" />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {!raceId && (
        <div className="text-center py-20 text-gray-600">
          <div className="text-4xl mb-3">📊</div>
          Select a race and driver to load telemetry
        </div>
      )}
    </div>
  );
}
