'use client';

import { forwardRef, useEffect, useRef } from 'react';
import { HOST_DISPLAY, HOST_SUBTITLE, HOST_URL } from '@/data/board-config';
import type { UartBootEntry } from '@/data/board-config';

interface UartMonitorProps {
  logs: readonly UartBootEntry[];
  showJump: boolean;
}

export const UartMonitor = forwardRef<HTMLElement, UartMonitorProps>(function UartMonitor(
  { logs, showJump },
  ref,
) {
  const logContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = logContainerRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [logs.length]);

  return (
    <aside ref={ref} id="uart" aria-label="UART1 串口监视器">
      <div className="grab" />
      <div className="uh">
        <span className="st" />
        <b>UART1</b>/dev/ttyUSB0 <span className="baud">115200 8N1</span>
      </div>
      <div id="log" ref={logContainerRef} role="log" aria-live="polite">
        {logs.map((entry, idx) => (
          <div key={`${entry.time}-${idx}`}>
            <span className="t">[{entry.time}] </span>
            <span className={entry.kind === 'irq' ? 'irq' : entry.kind === 'evt' ? 'evt' : undefined}>
              {entry.text}
            </span>
          </div>
        ))}
        <span className="cur" aria-hidden="true" />
      </div>
      <a id="jump" className={showJump ? 'on' : undefined} href={HOST_URL} rel="noopener">
        <span className="pins">
          <i />
          <i />
        </span>
        <span>
          [ 接入主机：{HOST_DISPLAY} ({HOST_SUBTITLE}) ]
        </span>
        <span className="ar">→</span>
      </a>
    </aside>
  );
});
