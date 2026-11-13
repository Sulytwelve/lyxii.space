'use client';

import { useEffect, useRef, useState } from 'react';
import { SCROLL_PHASES } from '@/data/board-config';

interface StageOverlayProps {
  phase: number;
  scrolled: boolean;
}

export function StageOverlay({ phase, scrolled }: StageOverlayProps) {
  const [displayPhase, setDisplayPhase] = useState(phase);
  const [swapping, setSwapping] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (phase === displayPhase) return;
    const t1 = window.setTimeout(() => setSwapping(true), 0);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setDisplayPhase(phase);
      setSwapping(false);
    }, 140);
    return () => {
      window.clearTimeout(t1);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, [phase, displayPhase]);

  const current = SCROLL_PHASES[displayPhase] ?? SCROLL_PHASES[0];

  return (
    <>
      <div className="rail" aria-hidden="true">
        {SCROLL_PHASES.map((_, i) => (
          <b key={i} className={phase === i ? 'on' : undefined} />
        ))}
      </div>

      <div id="cap" className={swapping ? 'swap' : undefined} aria-live="polite">
        <div className="idx">{current.idx}</div>
        <h2>{current.title}</h2>
        <p>{current.desc}</p>
        {current.showKeys ? (
          <div className="keys">
            <kbd>1</kbd>KEY1 <kbd>2</kbd>KEY2 <kbd>R</kbd>NRST{' '}
            <span>· 板上按键可直接点击</span>
          </div>
        ) : null}
      </div>

      <div id="hint" style={{ opacity: scrolled ? 0 : 1 }}>
        SCROLL
      </div>
    </>
  );
}
