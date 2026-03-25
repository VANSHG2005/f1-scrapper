/**
 * FanZone.jsx
 * Fan Engagement: Live Chat (WebSockets) + Predictions + Polls + Leaderboard
 * Requires: npm install socket.io-client
 */

import { useState, useEffect, useRef, useCallback } from 'react';

const API = '/api/fan';

// Simple persistent user identity (localStorage)
function getUser() {
  let id = localStorage.getItem('f1_user_id');
  let name = localStorage.getItem('f1_username');
  if (!id) { id = 'fan_' + Math.random().toString(36).slice(2, 8); localStorage.setItem('f1_user_id', id); }
  if (!name) { name = 'Fan ' + id.slice(-4); localStorage.setItem('f1_username', name); }
  return { id, name };
}

const AVATARS = ['🏎️','🏁','🔴','🔵','🟡','🟢','⚡','🏆','🎯','🔥','🌟','🚀'];

function ChatBubble({ msg, isOwn }) {
  return (
    <div className={`flex gap-2 mb-3 ${isOwn ? 'flex-row-reverse' : ''}`}>
      <div className="text-xl shrink-0 mt-1">{msg.avatar || '🏎️'}</div>
      <div className={`max-w-[75%] ${isOwn ? 'items-end' : 'items-start'} flex flex-col`}>
        {!isOwn && <div className="text-xs text-gray-500 mb-1">{msg.username}</div>}
        <div className={`rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${isOwn ? 'bg-red-600 text-white rounded-tr-sm' : 'bg-gray-800 text-gray-200 rounded-tl-sm'}`}>
          {msg.message}
        </div>
        <div className="text-[10px] text-gray-600 mt-1">
          {msg.timestamp ? new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
        </div>
      </div>
    </div>
  );
}

function PollCard({ poll, onVote, myVote }) {
  const total = poll.options.reduce((s, o) => s + o.votes, 0);
  const hasVoted = myVote !== undefined;
  return (
    <div className="bg-gray-900/60 border border-gray-800 rounded-2xl p-5">
      <div className="font-bold text-white mb-4 text-sm">{poll.question}</div>
      <div className="space-y-2">
        {poll.options.map((opt, i) => {
          const pct = total > 0 ? Math.round((opt.votes / total) * 100) : 0;
          const isWinning = opt.votes === Math.max(...poll.options.map(o => o.votes));
          return (
            <button key={i} disabled={hasVoted}
              onClick={() => !hasVoted && onVote(poll._id, i)}
              className="w-full text-left rounded-xl overflow-hidden border transition-all"
              style={{ borderColor: myVote === i ? '#e10600' : '#374151' }}>
              <div className="relative px-4 py-3">
                <div className="absolute inset-0 transition-all duration-700"
                  style={{ width: hasVoted ? `${pct}%` : '0%', background: isWinning && hasVoted ? 'rgba(225,6,0,0.2)' : 'rgba(255,255,255,0.05)' }} />
                <div className="relative flex justify-between text-sm">
                  <span className="text-gray-200">{opt.label}</span>
                  {hasVoted && <span className="font-black" style={{ color: isWinning ? '#e10600' : '#aaa' }}>{pct}%</span>}
                </div>
              </div>
            </button>
          );
        })}
      </div>
      {total > 0 && <div className="text-xs text-gray-600 mt-3">{total} votes</div>}
    </div>
  );
}

export default function FanZone({ races = [], drivers = [], season }) {
  const user = getUser();
  const [tab, setTab]               = useState('chat');
  const [messages, setMessages]     = useState([]);
  const [input, setInput]           = useState('');
  const [polls, setPolls]           = useState([]);
  const [myVotes, setMyVotes]       = useState({});
  const [leaderboard, setLeaderboard] = useState([]);
  const [prediction, setPrediction] = useState({ race_id: '', predicted_winner: '', predicted_pole: '', predicted_fastest_lap: '' });
  const [myPred, setMyPred]         = useState(null);
  const [username, setUsername]     = useState(user.name);
  const [editName, setEditName]     = useState(false);
  const chatEndRef = useRef(null);
  const socketRef  = useRef(null);

  const room = 'general';

  // ── Socket.io connection (graceful fallback if not available) ────────────────
  useEffect(() => {
    let socket;
    try {
      // Dynamically import socket.io-client to avoid build errors if not installed
      import('socket.io-client').then(({ io }) => {
        socket = io(window.location.origin, { transports: ['websocket', 'polling'] });
        socketRef.current = socket;

        socket.emit('join_room', { room, username: user.name });
        socket.on('chat_message', msg => setMessages(prev => [...prev.slice(-99), msg]));
        socket.on('poll_update', ({ pollId, options }) => {
          setPolls(prev => prev.map(p => p._id === pollId ? { ...p, options } : p));
        });
      }).catch(() => console.log('Socket.io-client not installed — using REST fallback'));
    } catch (e) {}

    return () => socket?.disconnect();
  }, []);

  // ── Fetch initial data ───────────────────────────────────────────────────────
  useEffect(() => {
    fetch(`${API}/chat/${room}`, { headers: { 'x-user-id': user.id } })
      .then(r => r.json()).then(d => setMessages(d.messages || [])).catch(() => {});

    fetch(`${API}/polls`)
      .then(r => r.json()).then(d => setPolls(d.polls || [])).catch(() => {});

    fetch(`${API}/leaderboard`)
      .then(r => r.json()).then(d => setLeaderboard(d.leaderboard || [])).catch(() => {});
  }, []);

  // Auto scroll chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = async () => {
    if (!input.trim()) return;
    const msg = { room, message: input.trim(), username, user_id: user.id };

    if (socketRef.current?.connected) {
      socketRef.current.emit('chat_message', msg);
    } else {
      // REST fallback
      await fetch(`${API}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-id': user.id, 'x-username': username },
        body: JSON.stringify(msg),
      }).then(r => r.json()).then(d => {
        if (d.message) setMessages(prev => [...prev.slice(-99), d.message]);
      }).catch(() => {});
    }
    setInput('');
  };

  const vote = async (pollId, idx) => {
    try {
      await fetch(`${API}/polls/${pollId}/vote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-id': user.id },
        body: JSON.stringify({ optionIndex: idx }),
      });
      setMyVotes(p => ({ ...p, [pollId]: idx }));
      const d = await fetch(`${API}/polls`).then(r => r.json());
      setPolls(d.polls || []);
    } catch (e) {}
  };

  const submitPrediction = async () => {
    if (!prediction.race_id || !prediction.predicted_winner) return alert('Select race and winner');
    try {
      await fetch(`${API}/predictions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-id': user.id, 'x-username': username },
        body: JSON.stringify({ ...prediction, season }),
      });
      setMyPred(prediction);
      alert('✅ Prediction submitted!');
    } catch (e) {}
  };

  const saveName = () => {
    localStorage.setItem('f1_username', username);
    setEditName(false);
  };

  const tabs = [
    { id: 'chat',        label: '💬 Live Chat'     },
    { id: 'predictions', label: '🎯 Predict'       },
    { id: 'polls',       label: '📊 Polls'         },
    { id: 'leaderboard', label: '🏆 Leaderboard'   },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-gray-900 to-gray-800 border border-gray-700 rounded-2xl p-6">
        <div className="text-xs text-gray-500 tracking-widest mb-1">MODULE 5</div>
        <h1 className="text-3xl font-black text-white mb-1">FAN ZONE</h1>
        <p className="text-gray-400 text-sm">Live chat · Race predictions · Polls · Leaderboard · Gamification</p>
      </div>

      {/* Identity bar */}
      <div className="bg-gray-900/60 border border-gray-800 rounded-2xl p-4 flex items-center gap-4">
        <div className="text-3xl">{AVATARS[user.id.charCodeAt(4) % AVATARS.length]}</div>
        <div className="flex-1">
          {editName ? (
            <div className="flex gap-2">
              <input value={username} onChange={e => setUsername(e.target.value)} onKeyDown={e => e.key === 'Enter' && saveName()}
                className="flex-1 bg-gray-800 border border-gray-700 rounded-xl px-3 py-1.5 text-sm text-white focus:outline-none focus:border-red-600" />
              <button onClick={saveName} className="px-3 py-1.5 bg-red-600 rounded-xl text-xs font-bold">Save</button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <span className="font-bold text-white">{username}</span>
              <button onClick={() => setEditName(true)} className="text-xs text-gray-600 hover:text-gray-400">✏️</button>
            </div>
          )}
          <div className="text-xs text-gray-600 mt-0.5">Fan ID: {user.id}</div>
        </div>
        <div className="text-xs text-green-400 flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse inline-block" />
          {socketRef.current?.connected ? 'Live' : 'Connected'}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-gray-900/60 border border-gray-800 rounded-2xl p-1">
        {tabs.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className="flex-1 py-2 rounded-xl text-sm font-bold transition-all whitespace-nowrap"
            style={{ background: tab === t.id ? '#e10600' : 'transparent', color: tab === t.id ? 'white' : '#666' }}>
            {t.label}
          </button>
        ))}
      </div>

      {/* ── CHAT ── */}
      {tab === 'chat' && (
        <div className="bg-gray-900/60 border border-gray-800 rounded-2xl overflow-hidden fade-in">
          <div className="px-5 py-3 border-b border-gray-800 flex justify-between items-center">
            <div className="font-black text-sm tracking-wider">LIVE CHAT — #{room}</div>
            <div className="text-xs text-gray-500">{messages.length} messages</div>
          </div>
          <div className="h-96 overflow-y-auto p-5 custom-scrollbar">
            {messages.map((m, i) => (
              <ChatBubble key={m._id || i} msg={m} isOwn={m.user_id === user.id} />
            ))}
            {!messages.length && (
              <div className="text-center py-16 text-gray-600">No messages yet — be the first! 🏎️</div>
            )}
            <div ref={chatEndRef} />
          </div>
          <div className="p-4 border-t border-gray-800 flex gap-3">
            <input
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && sendMessage()}
              placeholder="Send a message…"
              maxLength={280}
              className="flex-1 bg-gray-800 border border-gray-700 rounded-xl px-4 py-2.5 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-red-600"
            />
            <button onClick={sendMessage}
              className="px-5 py-2.5 bg-red-600 hover:bg-red-500 rounded-xl text-sm font-black text-white transition-colors">
              SEND
            </button>
          </div>
        </div>
      )}

      {/* ── PREDICTIONS ── */}
      {tab === 'predictions' && (
        <div className="space-y-4 fade-in">
          <div className="bg-gray-900/60 border border-gray-800 rounded-2xl p-6">
            <div className="text-xs text-gray-500 tracking-widest mb-4">SUBMIT RACE PREDICTION</div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs text-gray-500 block mb-1.5">Race</label>
                <select value={prediction.race_id} onChange={e => setPrediction(p => ({ ...p, race_id: e.target.value }))}
                  className="w-full bg-gray-800 border border-gray-700 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-red-600">
                  <option value="">Select race…</option>
                  {races.map(r => <option key={r.race_id || r.id} value={r.race_id || r.id}>{r.race_name || r.name}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs text-gray-500 block mb-1.5">Race Winner (+10 pts)</label>
                <select value={prediction.predicted_winner} onChange={e => setPrediction(p => ({ ...p, predicted_winner: e.target.value }))}
                  className="w-full bg-gray-800 border border-gray-700 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-red-600">
                  <option value="">Pick winner…</option>
                  {drivers.map(d => <option key={d.id || d.driver_id} value={d.id || d.driver_id}>{d.name || d.driver_name}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs text-gray-500 block mb-1.5">Pole Position (+5 pts)</label>
                <select value={prediction.predicted_pole} onChange={e => setPrediction(p => ({ ...p, predicted_pole: e.target.value }))}
                  className="w-full bg-gray-800 border border-gray-700 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-red-600">
                  <option value="">Pick pole…</option>
                  {drivers.map(d => <option key={d.id || d.driver_id} value={d.id || d.driver_id}>{d.name || d.driver_name}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs text-gray-500 block mb-1.5">Fastest Lap (+3 pts)</label>
                <select value={prediction.predicted_fastest_lap} onChange={e => setPrediction(p => ({ ...p, predicted_fastest_lap: e.target.value }))}
                  className="w-full bg-gray-800 border border-gray-700 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-red-600">
                  <option value="">Pick FL driver…</option>
                  {drivers.map(d => <option key={d.id || d.driver_id} value={d.id || d.driver_id}>{d.name || d.driver_name}</option>)}
                </select>
              </div>
            </div>
            <button onClick={submitPrediction}
              className="mt-5 w-full py-3 rounded-xl font-black text-white text-sm transition-all"
              style={{ background: 'linear-gradient(135deg,#e10600,#8b0000)' }}>
              🎯 LOCK IN PREDICTION
            </button>
            <div className="mt-3 flex gap-2 text-xs text-gray-600 flex-wrap">
              <span>🏆 Winner: 10 pts</span><span>·</span>
              <span>🏎️ Pole: 5 pts</span><span>·</span>
              <span>⚡ Fastest Lap: 3 pts</span><span>·</span>
              <span>🥊 Podium: 2 pts each</span>
            </div>
          </div>
          {myPred && (
            <div className="bg-green-900/20 border border-green-600/40 rounded-2xl p-4 text-sm text-green-400">
              ✅ Prediction locked in for race {myPred.race_id}!
            </div>
          )}
        </div>
      )}

      {/* ── POLLS ── */}
      {tab === 'polls' && (
        <div className="space-y-4 fade-in">
          {polls.map(p => (
            <PollCard key={p._id} poll={p} myVote={myVotes[p._id]} onVote={vote} />
          ))}
          {!polls.length && (
            <div className="text-center py-16 text-gray-600">
              <div className="text-4xl mb-3">📊</div>
              No active polls. Create one via POST /api/fan/polls
            </div>
          )}
        </div>
      )}

      {/* ── LEADERBOARD ── */}
      {tab === 'leaderboard' && (
        <div className="bg-gray-900/60 border border-gray-800 rounded-2xl overflow-hidden fade-in">
          <div className="px-5 py-4 border-b border-gray-800 flex justify-between items-center">
            <div className="font-black tracking-wider text-sm">PREDICTION LEADERBOARD</div>
            <div className="text-xs text-gray-500">Season {season}</div>
          </div>
          {leaderboard.map((u, i) => (
            <div key={u._id} className="flex items-center gap-4 px-5 py-3 border-b border-gray-800/50 hover:bg-white/3 transition-colors"
              style={{ borderLeft: u._id === user.id ? '3px solid #e10600' : '3px solid transparent' }}>
              <div className="font-black text-gray-600 w-8 text-center text-lg">
                {i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : i + 1}
              </div>
              <div className="flex-1">
                <div className="font-bold text-white text-sm">{u.username}</div>
                <div className="text-xs text-gray-500">{u.predictions} predictions</div>
              </div>
              <div className="text-right">
                <div className="text-xl font-black text-white">{u.total_points}</div>
                <div className="text-xs text-gray-500">pts</div>
              </div>
            </div>
          ))}
          {!leaderboard.length && (
            <div className="py-16 text-center text-gray-600">
              <div className="text-4xl mb-3">🏆</div>
              No predictions resolved yet — check back after each race
            </div>
          )}
        </div>
      )}
    </div>
  );
}
