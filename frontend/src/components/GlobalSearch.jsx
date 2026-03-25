import React, { useState, useEffect, useRef } from 'react';

const API = '/api/search';

export default function GlobalSearch({ onSelectResult }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const searchRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const timer = setTimeout(async () => {
      if (query.length >= 2) {
        setLoading(true);
        try {
          const res = await fetch(`${API}?q=${encodeURIComponent(query)}`);
          const data = await res.json();
          setResults(data.results || []);
          setIsOpen(true);
        } catch (e) {
          setResults([]);
        }
        setLoading(false);
      } else {
        setResults([]);
        setIsOpen(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [query]);

  const handleSelect = (item) => {
    setIsOpen(false);
    setQuery('');
    if (item.type === 'driver') onSelectResult('driver-detail', item);
    if (item.type === 'team') onSelectResult('team-detail', item);
    if (item.type === 'race') onSelectResult('races', item);
  };

  return (
    <div className="relative" ref={searchRef}>
      <div className="relative group">
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 group-focus-within:text-red-500 transition-colors">🔍</span>
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search drivers, teams, races..."
          className="w-full md:w-64 lg:w-80 bg-gray-900 border border-gray-800 rounded-xl pl-10 pr-4 py-2 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-red-600 focus:ring-1 focus:ring-red-600/50 transition-all"
        />
        {loading && <div className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 border-2 border-red-600 border-t-transparent rounded-full animate-spin" />}
      </div>

      {isOpen && results.length > 0 && (
        <div className="absolute top-12 left-0 w-full bg-gray-900 border border-gray-800 rounded-2xl shadow-2xl overflow-hidden z-[100] animate-in fade-in slide-in-from-top-2 duration-200">
          <div className="max-h-[400px] overflow-y-auto custom-scrollbar">
            {results.map((item, idx) => (
              <button
                key={`${item.type}-${item.id}-${idx}`}
                onClick={() => handleSelect(item)}
                className="w-full flex items-center gap-4 px-4 py-3 hover:bg-white/5 transition-colors border-b border-gray-800/50 last:border-0 text-left"
              >
                <div className="w-10 h-10 rounded-xl bg-gray-800 flex items-center justify-center text-xl shrink-0">
                  {item.type === 'driver' ? '👤' : item.type === 'team' ? '🏗️' : '🏁'}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-bold text-white text-sm truncate">{item.title}</div>
                  <div className="text-[10px] text-gray-500 uppercase tracking-widest font-black mt-0.5 truncate">{item.subtitle}</div>
                </div>
                <div className="text-[10px] bg-gray-800 text-gray-400 px-2 py-1 rounded uppercase font-bold shrink-0">{item.type}</div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
