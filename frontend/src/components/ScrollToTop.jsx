import React, { useState, useEffect } from 'react';

export default function ScrollToTop() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const toggleVisible = () => {
      setVisible(window.pageYOffset > 300);
    };
    window.addEventListener('scroll', toggleVisible);
    return () => window.removeEventListener('scroll', toggleVisible);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (!visible) return null;

  return (
    <button
      onClick={scrollToTop}
      className="fixed bottom-8 right-8 z-[90] w-12 h-12 bg-red-600 hover:bg-red-500 text-white rounded-2xl shadow-2xl shadow-red-900/40 flex items-center justify-center transition-all animate-in fade-in slide-in-from-bottom-4 duration-300 hover:scale-110 active:scale-95 group"
    >
      <span className="text-xl group-hover:-translate-y-1 transition-transform">↑</span>
    </button>
  );
}
