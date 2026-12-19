import React from 'react';

export function Stars({ value, onChange, size = 22 }) {
  return (
    <span className="stars" role={onChange ? 'radiogroup' : undefined} aria-label={`${value} stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" disabled={!onChange} onClick={() => onChange && onChange(n)}
          className={n <= value ? 'star on' : 'star'} style={{ fontSize: size }} aria-label={`${n} star`}>★</button>
      ))}
    </span>
  );
}
