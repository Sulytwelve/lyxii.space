'use client';

import type { GpioPinSpec, Language } from '@/data/board-config';
import { TRANSLATIONS } from '@/data/i18n';
import styles from './Hud.module.css';

interface StageOverlayProps {
  lang: Language;
  activeStageId: string;
  hoveredGpio: GpioPinSpec | null;
  onScrollToTop: () => void;
}

export function StageOverlay({
  lang,
  activeStageId,
  hoveredGpio,
  onScrollToTop,
}: StageOverlayProps) {
  const copy = TRANSLATIONS[lang];
  const isFinale = activeStageId === 'finale';

  return (
    <>
      {isFinale ? (
        <div className={styles.finaleActionsBar}>
          <a
            href="https://www.sulyhub.cn"
            target="_blank"
            rel="noopener noreferrer"
            className={styles.portalPrimaryBtn}
          >
            <span>{copy.hud.portalCta}</span>
            <span aria-hidden="true">↗</span>
          </a>
          <button type="button" onClick={onScrollToTop} className={styles.backTopBtn}>
            ↑ {copy.hud.backToTop}
          </button>
        </div>
      ) : null}

      {hoveredGpio ? (
        <div className={styles.gpioProbeToast} role="status">
          <div className={styles.gpioProbeTop}>
            <span>
              J1 · PIN {String(hoveredGpio.pin).padStart(2, '0')} · {hoveredGpio.label}
            </span>
            <span className={styles.gpioProbeVolt}>{hoveredGpio.voltage}</span>
          </div>
          <div className={styles.gpioProbeDesc}>
            {lang === 'zh' ? hoveredGpio.descZh : hoveredGpio.descEn}
          </div>
        </div>
      ) : null}
    </>
  );
}
