import React from 'react';

const FEATURE_CARDS = [
  { id: 'live', title: 'Live Tracking', desc: 'Real-time telemetry and lap-by-lap updates for every session.', icon: '🛰️', color: '#e10600' },
  { id: 'hof', title: '75 Years of History', desc: 'Comprehensive records of every champion, team, and race since 1950.', icon: '🏆', color: '#f5c842' },
  { id: 'fanzone', title: 'Global Fan Zone', desc: 'Connect with fans worldwide, make predictions, and join the debate.', icon: '💬', color: '#3671C6' },
];

const GLOBAL_STATS = [
  { label: 'Races', value: '1,100+' },
  { label: 'Champions', value: '34' },
  { label: 'Drivers', value: '770+' },
  { label: 'Years', value: '75' },
];

export default function LandingPage({ onExplore, season }) {
  return (
    <div className="relative min-h-screen flex flex-col items-center justify-center overflow-hidden bg-[#050505] px-4 py-20">
      {/* ── Background Layer ── */}
      <div className="absolute inset-0 z-0 pointer-events-none">
        {/* Subtle Grid */}
        <div className="absolute inset-0 opacity-[0.03]" 
          style={{ backgroundImage: 'radial-gradient(#ffffff 1px, transparent 1px)', backgroundSize: '40px 40px' }} />
        
        {/* Spotlight & Accents */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[140%] h-[140%] bg-[radial-gradient(circle_at_center,rgba(225,6,0,0.12)_0%,transparent_60%)]" />
        
        {/* Animated Glow Blobs */}
        <div className="absolute top-[20%] left-[10%] w-64 h-64 bg-red-600/10 blur-[120px] rounded-full animate-blob" />
        <div className="absolute bottom-[20%] right-[10%] w-96 h-96 bg-blue-600/5 blur-[150px] rounded-full animate-blob animation-delay-2000" />
        
        {/* Racing Lines (Subtle Speed Effect) */}
        <div className="absolute inset-0 opacity-10">
          {[...Array(8)].map((_, i) => (
            <div
              key={i}
              className="absolute h-[1px] bg-gradient-to-r from-transparent via-red-500 to-transparent w-full"
              style={{
                top: `${15 + i * 12}%`,
                animation: `speedLine ${4 + i}s linear infinite`,
                left: '-100%'
              }}
            />
          ))}
        </div>
      </div>

      <style>{`
        @keyframes speedLine { from { left: -100%; } to { left: 100%; } }
        @keyframes pulse-red { 0%, 100% { box-shadow: 0 0 0 0 rgba(225, 6, 0, 0.4); } 50% { box-shadow: 0 0 30px 10px rgba(225, 6, 0, 0.2); } }
        @keyframes blob { 0%, 100% { transform: translate(0, 0) scale(1); } 33% { transform: translate(30px, -50px) scale(1.1); } 66% { transform: translate(-20px, 20px) scale(0.9); } }
        .animation-delay-2000 { animation-delay: 2s; }
        .animate-blob { animation: blob 10s infinite alternate; }
        .glass-panel { background: rgba(255, 255, 255, 0.02); backdrop-filter: blur(20px); border: 1px solid rgba(255, 255, 255, 0.05); }
        .text-f1-gradient { background: linear-gradient(to right, #ffffff, #999999); -webkit-background-clip: text; -webkit-text-fill-color: transparent; }
      `}</style>

      {/* ── Main Hero Card ── */}
      <div className="relative z-10 glass-panel rounded-[2rem] p-8 md:p-16 text-center max-w-5xl shadow-2xl slide-up">
        <h1 className="text-6xl md:text-9xl font-black text-white leading-[0.9] mb-12 tracking-tighter">
          <span className="text-red-600 italic">F1</span><br />
          <span className="text-f1-gradient uppercase">Championship</span>
        </h1>
        
        <p className="text-lg md:text-xl text-gray-400 max-w-2xl mx-auto mb-12 font-medium leading-relaxed">
          The ultimate platform for Formula 1 enthusiasts. Explore every lap, 
          every driver, and every historical milestone across seven decades of racing.
        </p>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-6">
          <button 
            onClick={() => onExplore('overview')}
            className="group relative w-full sm:w-auto overflow-hidden px-12 py-5 bg-red-600 text-white font-black text-xl rounded-2xl transition-all hover:scale-105 active:scale-95"
            style={{ animation: 'pulse-red 3s infinite' }}
          >
            <div className="absolute inset-0 bg-white/20 translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-700 skew-x-[-20deg]" />
            EXPLORE {season} SEASON
          </button>
          
          <button 
            onClick={() => onExplore('hof')}
            className="w-full sm:w-auto px-12 py-5 bg-white/5 border border-white/10 hover:bg-white/10 hover:border-white/20 text-white font-black text-xl rounded-2xl transition-all"
          >
            HALL OF FAME
          </button>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mt-16 pt-12 border-t border-white/5">
          {GLOBAL_STATS.map(stat => (
            <div key={stat.label}>
              <div className="text-3xl font-black text-white">{stat.value}</div>
              <div className="text-[10px] text-gray-500 font-bold uppercase tracking-widest mt-1">{stat.label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* ── Feature Cards ── */}
      <div className="relative z-10 grid grid-cols-1 md:grid-cols-3 gap-6 mt-12 w-full max-w-6xl slide-up animation-delay-500" style={{ animationDelay: '0.2s' }}>
        {FEATURE_CARDS.map((card) => (
          <div 
            key={card.id} 
            className="group glass-panel p-8 rounded-[1.5rem] hover:bg-white/[0.04] transition-all hover:translate-y-[-8px]"
          >
            <div className="w-14 h-14 rounded-2xl flex items-center justify-center text-3xl mb-6 shadow-xl transition-transform group-hover:rotate-12"
              style={{ background: `${card.color}15`, border: `1px solid ${card.color}30`, color: card.color }}>
              {card.icon}
            </div>
            <h3 className="text-xl font-black text-white mb-3 tracking-tight">{card.title}</h3>
            <p className="text-sm text-gray-500 leading-relaxed font-medium">{card.desc}</p>
          </div>
        ))}
      </div>

      {/* ── Scroll Indicator ── */}
      <div className="relative z-10 mt-16 flex flex-col items-center gap-4 text-gray-600 text-[10px] font-bold tracking-[0.5em] uppercase opacity-50">
        <span>ESTABLISHED 1950</span>
        <div className="w-px h-12 bg-gradient-to-b from-gray-700 to-transparent" />
      </div>
    </div>
  );
}
