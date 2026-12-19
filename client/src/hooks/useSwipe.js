import React, { useRef } from 'react';

// Horizontal swipe via pointer events (touch + mouse drag). Only counts as a
// swipe past ~40px and more horizontal than vertical, so taps still click and
// vertical page scroll still works (pair with touch-action: pan-y in CSS).
// consumeSwiped() lets the click handler ignore the click that follows a swipe.
export function useSwipe(onPrev, onNext) {
  const start = useRef(null);
  const swiped = useRef(false);
  const handlers = {
    onPointerDown: (e) => { start.current = { x: e.clientX, y: e.clientY, id: e.pointerId }; },
    onPointerUp: (e) => {
      const s = start.current; start.current = null;
      if (!s || s.id !== e.pointerId) return;
      const dx = e.clientX - s.x; const dy = e.clientY - s.y;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
        swiped.current = true;
        if (dx < 0) onNext(); else onPrev();
      }
    },
    onPointerCancel: () => { start.current = null; },
  };
  const consumeSwiped = () => { const v = swiped.current; swiped.current = false; return v; };
  return { handlers, consumeSwiped };
}
