import React, { useState, useEffect } from 'react';

export default function SystemStatus({ apiBase }) {
  const [status, setStatus] = useState('connecting');
  const [latency, setLatency] = useState(null);

  useEffect(() => {
    const checkStatus = async () => {
      const start = Date.now();
      try {
        const res = await fetch(`${apiBase}/health`);
        if (res.ok) {
          setLatency(Date.now() - start);
          setStatus('healthy');
        } else {
          setStatus('degraded');
        }
      } catch (e) {
        setStatus('offline');
      }
    };

    checkStatus();
    const interval = setInterval(checkStatus, 30000);
    return () => clearInterval(interval);
  }, [apiBase]);

  const colors = {
    healthy: 'bg-green-500',
    degraded: 'bg-yellow-500',
    offline: 'bg-red-500',
    connecting: 'bg-blue-500 animate-pulse'
  };

  return (
    <div className="flex items-center gap-4 px-4 py-2 bg-gray-900/50 border border-gray-800 rounded-full text-[10px] font-black uppercase tracking-widest text-gray-500">
      <div className="flex items-center gap-2">
        <div className={`w-1.5 h-1.5 rounded-full ${colors[status]}`} />
        <span>System {status}</span>
      </div>
      {latency && (
        <div className="flex items-center gap-2 border-l border-gray-800 pl-4">
          <span className="text-gray-600">Latency</span>
          <span className={latency > 200 ? 'text-yellow-500' : 'text-green-500'}>{latency}ms</span>
        </div>
      )}
    </div>
  );
}
