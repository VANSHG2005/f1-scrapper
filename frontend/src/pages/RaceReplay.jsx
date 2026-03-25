/**
 * RaceReplay.jsx
 * AI Commentary + Race Replay — timeline slider, auto-play, style switcher
 */

import { useState, useEffect, useRef } from 'react';

const API = '/api';

const STYLE_CONFIGS = {
  expert: { label: '🎙️ Expert',  color: '#3b82f6', bg: 'bg-blue-900/20 border-blue-600/40'  },
  casual: { label: '🏁 Casual',  color: '#22c55e', bg: 'bg-green-900/20 border-green-600/40' },
  funny:  { label: '😂 Funny',   color: '#FFD700', bg: 'bg-yellow-900/20 border-yellow-600/40' },
};

const TYPE_COLORS = {
  incident:        'bg-red-600',
  pit_stop:        'bg-blue-600',
  fastest_lap:     'bg-purple-600',
  position_change: 'bg-green-600',
  news:            'bg-gray-600',
  general:         'bg-gray-700',
};

function CommentaryCard({ item, isActive, style }) {
  const cfg = STYLE_CONFIGS[style];
  const typeColor = TYPE_COLORS[item.type] || 'bg-gray-700';
  return (
    <div className={`rounded-xl p-4 border transition-all duration-500 ${isActive
      ? `${cfg.bg} shadow-lg` : 'bg-gray-800/40 border-gray-800/50'}`}>
      <div className="flex items-start justify-between gap-3 mb-2">
        <span className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider text-white ${typeColor}`}>
          {item.type?.replace('_', ' ')}
        </span>
        <span className="text-xs text-gray-500 shrink-0">
          {item.timestamp ? new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
        </span>
      </div>
      <p className="text-sm leading-relaxed" style={{ color: isActive ? '#fff' : '#aaa' }}>
        {item.commentary}
      </p>
      {isActive && item.important && (
        <div className="flex items-center gap-1 mt-2 text-[10px] font-bold" style={{ color: cfg.color }}>
          <span>⚡ KEY MOMENT</span>
        </div>
      )}
    </div>
  );
}

export default function RaceReplay({ races = [] }) {
  const [raceId, setRaceId]         = useState('');
  const [style, setStyle]           = useState('expert');
  const [data, setData]             = useState(null);
  const [loading, setLoading]       = useState(false);
  const [playing, setPlaying]       = useState(false);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [speed, setSpeed]           = useState(1);
  const intervalRef = useRef(null);
  const cardRefs    = useRef([]);

  const loadCommentary = async (rId, st) => {
    if (!rId) return;
    setLoading(true);
    try {
      const res = await fetch(`${API}/commentary/${rId}?style=${st}`);
      const d = await res.json();
      setData(d);
      setCurrentIdx(0);
      setPlaying(false);
    } catch (e) {}
    finally { setLoading(false); }
  };

  useEffect(() => { loadCommentary(raceId, style); }, [raceId, style]);

  // Auto-play logic
  useEffect(() => {
    if (playing && data?.commentary?.length) {
      const delay = Math.max(800 / speed, 400);
      intervalRef.current = setInterval(() => {
        setCurrentIdx(prev => {
          if (prev >= data.commentary.length - 1) {
            setPlaying(false);
            return prev;
          }
          return prev + 1;
        });
      }, delay);
    } else {
      clearInterval(intervalRef.current);
    }
    return () => clearInterval(intervalRef.current);
  }, [playing, data, speed]);

  // Auto-scroll to active card
  useEffect(() => {
    cardRefs.current[currentIdx]?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [currentIdx]);

  const total = data?.commentary?.length || 0;
  const progress = total > 1 ? (currentIdx / (total - 1)) * 100 : 0;

  const completed = races.filter(r => r.status === 'completed');

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-gray-900 to-gray-800 border border-gray-700 rounded-2xl p-6">
        <div className="text-xs text-gray-500 tracking-widest mb-1">MODULE 4</div>
        <h1 className="text-3xl font-black text-white mb-1">RACE REPLAY + AI COMMENTARY</h1>
        <p className="text-gray-400 text-sm">Multi-style commentary engine · Timeline playback · Key moment detection</p>
      </div>

      {/* Race selector + style */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-gray-900/60 border border-gray-800 rounded-2xl p-4">
          <div className="text-xs text-gray-500 mb-2">SELECT RACE</div>
          <select value={raceId} onChange={e => setRaceId(e.target.value)}
            className="w-full bg-gray-800 border border-gray-700 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-red-600">
            <option value="">Choose a race…</option>
            {(completed.length ? completed : races).map(r => (
              <option key={r.race_id || r.id} value={r.race_id || r.id}>
                {r.race_name || r.name}
              </option>
            ))}
          </select>
        </div>
        <div className="bg-gray-900/60 border border-gray-800 rounded-2xl p-4">
          <div className="text-xs text-gray-500 mb-2">COMMENTARY STYLE</div>
          <div className="flex gap-2">
            {Object.entries(STYLE_CONFIGS).map(([id, cfg]) => (
              <button key={id} onClick={() => setStyle(id)}
                className="flex-1 py-2 rounded-xl text-xs font-bold border transition-all"
                style={{
                  background: style === id ? cfg.color + '33' : 'transparent',
                  borderColor: style === id ? cfg.color : '#374151',
                  color: style === id ? cfg.color : '#666',
                }}>
                {cfg.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {loading && (
        <div className="text-center py-12">
          <div className="text-3xl animate-spin inline-block mb-2">🎙️</div>
          <div className="text-gray-500">Generating commentary…</div>
        </div>
      )}

      {data && !loading && (
        <div className="space-y-4 fade-in">
          {/* Race info banner */}
          {data.race && (
            <div className="bg-gray-900/60 border border-gray-700 rounded-2xl px-5 py-3 flex items-center justify-between">
              <div>
                <div className="font-black text-white">{data.race.name}</div>
                <div className="text-xs text-gray-500">{data.race.circuit}</div>
              </div>
              <div className="text-right">
                <div className="text-xs text-gray-500">{total} commentary events</div>
                <div className="text-xs text-gray-600">Style: {STYLE_CONFIGS[style].label}</div>
              </div>
            </div>
          )}

          {/* Playback controls */}
          <div className="bg-gray-900/60 border border-gray-800 rounded-2xl p-5">
            {/* Progress bar */}
            <div className="w-full bg-gray-800 rounded-full h-2 mb-4 cursor-pointer"
              onClick={e => {
                const rect = e.currentTarget.getBoundingClientRect();
                const pct  = (e.clientX - rect.left) / rect.width;
                setCurrentIdx(Math.round(pct * (total - 1)));
              }}>
              <div className="h-2 rounded-full transition-all" style={{ width: `${progress}%`, backgroundColor: STYLE_CONFIGS[style].color }} />
            </div>

            <div className="flex items-center justify-between flex-wrap gap-3">
              {/* Controls */}
              <div className="flex items-center gap-3">
                <button onClick={() => setCurrentIdx(0)} className="text-gray-500 hover:text-white transition-colors text-xl">⏮</button>
                <button onClick={() => setCurrentIdx(p => Math.max(0, p - 1))} className="text-gray-500 hover:text-white transition-colors text-xl">⏪</button>
                <button onClick={() => setPlaying(p => !p)}
                  className="w-12 h-12 rounded-full flex items-center justify-center text-white font-black text-xl transition-all"
                  style={{ background: STYLE_CONFIGS[style].color }}>
                  {playing ? '⏸' : '▶'}
                </button>
                <button onClick={() => setCurrentIdx(p => Math.min(total - 1, p + 1))} className="text-gray-500 hover:text-white transition-colors text-xl">⏩</button>
                <button onClick={() => setCurrentIdx(total - 1)} className="text-gray-500 hover:text-white transition-colors text-xl">⏭</button>
              </div>

              <div className="text-sm text-gray-400">
                Event <span className="text-white font-bold">{currentIdx + 1}</span> / {total}
              </div>

              {/* Speed */}
              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-500">Speed:</span>
                {[0.5, 1, 2, 4].map(s => (
                  <button key={s} onClick={() => setSpeed(s)}
                    className="px-2 py-1 rounded text-xs font-bold"
                    style={{ background: speed === s ? STYLE_CONFIGS[style].color : '#1f2937', color: speed === s ? 'white' : '#666' }}>
                    {s}×
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Commentary feed */}
          <div className="space-y-3 max-h-[600px] overflow-y-auto pr-1 custom-scrollbar">
            {data.commentary.map((item, i) => (
              <div key={item.id || i} ref={el => cardRefs.current[i] = el}
                onClick={() => setCurrentIdx(i)} className="cursor-pointer">
                <CommentaryCard item={item} isActive={i === currentIdx} style={style} />
              </div>
            ))}
            {total === 0 && (
              <div className="text-center py-12 text-gray-600">
                No commentary events yet — add live updates for this race via POST /api/live/add
              </div>
            )}
          </div>
        </div>
      )}

      {!raceId && !loading && (
        <div className="text-center py-20 text-gray-600">
          <div className="text-5xl mb-4">🎙️</div>
          <div className="text-lg font-bold text-gray-500">Select a race to load commentary</div>
          <div className="text-sm mt-1">Supports expert, casual, and funny styles</div>
        </div>
      )}
    </div>
  );
}
