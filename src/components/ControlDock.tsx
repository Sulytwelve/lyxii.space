'use client';

import { useState, type RefObject } from 'react';
import {
  PALETTE_ORDER,
  SOLDER_MASK_PALETTES,
  type Language,
  type PadFinish,
  type PaletteId,
} from '@/data/board-config';
import { TRANSLATIONS } from '@/data/i18n';
import styles from './Hud.module.css';

interface ControlDockProps {
  lang: Language;
  activeStageId: string;
  paletteId: PaletteId;
  padFinish: PadFinish;
  audioEnabled: boolean;
  zoomMetricRef: RefObject<HTMLSpanElement | null>;
  onSelectPalette: (id: PaletteId) => void;
  onSelectPadFinish: (finish: PadFinish) => void;
  onToggleAudio: () => void;
}

export function ControlDock({
  lang,
  activeStageId,
  paletteId,
  padFinish,
  audioEnabled,
  zoomMetricRef,
  onSelectPalette,
  onSelectPadFinish,
  onToggleAudio,
}: ControlDockProps) {
  const [expanded, setExpanded] = useState(false);
  const copy = TRANSLATIONS[lang];
  const stage = copy.stages[activeStageId] ?? copy.stages.assembled;
  const activeSwatch = SOLDER_MASK_PALETTES[paletteId].swatchColor;

  return (
    <aside className={styles.cornerHudWrap} aria-label="Hardware inspector controls">
      <div
        id="lyxii-hud-drawer"
        className={`${styles.hudDrawer} ${expanded ? styles.hudDrawerOpen : styles.hudDrawerClosed}`}
        aria-hidden={!expanded}
      >
        <div className={styles.drawerStageBlock}>
          <div className={styles.drawerStageHeader}>
            <span className={styles.captionTitle}>{stage.captionTitle}</span>
            <button
              type="button"
              onClick={() => setExpanded(false)}
              className={styles.drawerCloseBtn}
              aria-label={copy.hud.controlsClose}
            >
              {copy.hud.controlsClose} ⌄
            </button>
          </div>
          <p className={styles.captionDesc}>{stage.captionDesc}</p>
        </div>

        <div className={styles.drawerDivider} />

        <div className={styles.drawerRow}>
          <span className={styles.dockLabel}>{copy.hud.maskTitle}</span>
          <div className={styles.drawerSwatches}>
            {PALETTE_ORDER.map((id) => {
              const pal = SOLDER_MASK_PALETTES[id];
              const active = id === paletteId;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelectPalette(id)}
                  title={copy.palettes[id]}
                  aria-label={copy.palettes[id]}
                  aria-pressed={active}
                  className={`${styles.swatchBtn} ${active ? styles.swatchBtnActive : ''}`}
                  style={{ backgroundColor: pal.swatchColor }}
                />
              );
            })}
          </div>
        </div>

        <div className={styles.drawerRow}>
          <span className={styles.dockLabel}>{copy.hud.finishTitle}</span>
          <div className={styles.finishSegment} role="group" aria-label={copy.hud.finishTitle}>
            <button
              type="button"
              onClick={() => onSelectPadFinish('enig')}
              aria-pressed={padFinish === 'enig'}
              className={`${styles.finishBtn} ${padFinish === 'enig' ? styles.finishBtnActive : ''}`}
            >
              {copy.padFinishes.enig}
            </button>
            <button
              type="button"
              onClick={() => onSelectPadFinish('hasl')}
              aria-pressed={padFinish === 'hasl'}
              className={`${styles.finishBtn} ${padFinish === 'hasl' ? styles.finishBtnActive : ''}`}
            >
              {copy.padFinishes.hasl}
            </button>
          </div>
        </div>

        <div className={styles.drawerRow}>
          <button
            type="button"
            onClick={onToggleAudio}
            aria-pressed={audioEnabled}
            className={`${styles.dockToggleBtn} ${audioEnabled ? styles.dockToggleActive : ''}`}
          >
            {audioEnabled ? copy.hud.audioOn : copy.hud.audioOff}
          </button>
          <span className={styles.drawerZoomGroup}>
            <span className={styles.dockLabel}>{copy.hud.zoomLabel}</span>
            <span ref={zoomMetricRef} className={styles.zoomMetric} title={copy.hud.zoomLabel}>
              1.00×
            </span>
          </span>
        </div>
      </div>

      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        aria-controls="lyxii-hud-drawer"
        className={styles.cornerPillTrigger}
      >
        <span className={styles.triggerSwatchDot} style={{ backgroundColor: activeSwatch }} />
        <span className={styles.triggerStageLabel}>
          {activeStageId === 'assembled' ? '↓ ' : ''}
          {stage.navLabel}
        </span>
        <span className={styles.triggerSep} aria-hidden="true" />
        <span className={styles.triggerAction}>
          {expanded ? `${copy.hud.controlsClose} ⌄` : `${copy.hud.controlsOpen} ⌃`}
        </span>
      </button>
    </aside>
  );
}
