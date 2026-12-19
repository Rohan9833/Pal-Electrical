import React from 'react';
import { LOGO_SRC } from '../../assets/logo-data';

// Final shop logo approved by Rohan (2026-12-19): gold double-circle badge,
// P centre with thunder behind, name + phone curved around.
export function Logo({ size = 40 }) {
  return (
    <img src={LOGO_SRC} width={size} height={size} alt="Pal Electrical logo"
      className="notranslate" translate="no"
      style={{ borderRadius: '50%', objectFit: 'cover', background: '#fff', flex: 'none', display: 'block' }} />
  );
}

export const Icon = ({ d, size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);
export const icons = {
  menu: 'M4 6h16M4 12h16M4 18h16',
  cart: 'M6 6h15l-1.5 9h-12z M6 6L5 3H2 M9 20a1 1 0 100-2 1 1 0 000 2z M18 20a1 1 0 100-2 1 1 0 000 2z',
  search: 'M11 5a6 6 0 104.2 10.2L21 21 M11 5a6 6 0 016 6',
  mic: 'M12 3a3 3 0 013 3v5a3 3 0 01-6 0V6a3 3 0 013-3z M5 11a7 7 0 0014 0 M12 18v3',
  phone: 'M5 4h4l2 5-2.5 1.5a12 12 0 005 5L15 13l5 2v4a2 2 0 01-2 2A17 17 0 013 6a2 2 0 012-2z',
  x: 'M6 6l12 12M18 6L6 18',
  filter: 'M4 5h16M7 12h10M10 19h4',
  pin: 'M12 21s-7-5.5-7-11a7 7 0 0114 0c0 5.5-7 11-7 11z M12 12a2 2 0 100-4 2 2 0 000 4z',
  user: 'M12 12a4 4 0 100-8 4 4 0 000 8z M4 21c0-4 3.5-6 8-6s8 2 8 6'
};
