import React from 'react';

export default function Skeleton({ className, count = 1 }) {
  return (
    <>
      {[...Array(count)].map((_, i) => (
        <div 
          key={i} 
          className={`bg-gray-800 animate-pulse rounded-xl ${className}`}
          style={{ animationDelay: `${i * 0.1}s` }}
        />
      ))}
    </>
  );
}
