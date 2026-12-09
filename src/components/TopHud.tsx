'use client';

import type { RefObject } from 'react';
import {
  STAGES,
  type Language,
  type ThemeMode,
  type ThemePreference,
} from '@/data/board-config';
import { TRANSLATIONS, getThemeLabel } from '@/data/i18n';
import styles from './Hud.module.css';

interface TopHudProps {
  lang: Language;
  themePref: ThemePreference;
  resolvedTheme: ThemeMode;
  activeStageId: string;
  progressBarRef: RefObject<HTMLDivElement | null>;
  onToggleLang: () => void;
  onToggleTheme: () => void;
  onJumpToStage: (anchorProgress: number) => void;
}

export function TopHud({
  lang,
  themePref,
  resolvedTheme,
  activeStageId,
  progressBarRef,
  onToggleLang,
  onToggleTheme,
  onJumpToStage,
}: TopHudProps) {
  const copy = TRANSLATIONS[lang];

  return (
    <header className={styles.topHud}>
      <div className={styles.brandGroup}>
        <img
          src="/favicon.svg"
          alt="Butter Cat Badge"
          className={styles.brandIcon}
          width={24}
          height={24}
        />
        <span className={styles.brandTitle}>{copy.hud.brandName}</span>
        <span className={styles.brandMetaText}>
          · {copy.hud.brandIdentity} · lyxii.space
        </span>
      </div>

      <nav className={styles.stageNav} aria-label="Inspection stages">
        {STAGES.map((stage) => {
          const isActive = stage.id === activeStageId;
          return (
            <button
              key={stage.id}
              type="button"
              onClick={() => onJumpToStage(stage.anchorProgress)}
              className={`${styles.stagePill} ${isActive ? styles.stagePillActive : ''}`}
            >
              {copy.stages[stage.id]?.navLabel ?? stage.id}
            </button>
          );
        })}
      </nav>

      <div className={styles.topActions}>
        <a
          href="https://www.sulyhub.cn"
          target="_blank"
          rel="noopener noreferrer"
          className={styles.actionChip}
        >
          <span className={styles.hubLabelText}>www.sulyhub.cn</span>
          <span aria-hidden="true">↗</span>
        </a>
        <button
          type="button"
          onClick={onToggleTheme}
          className={styles.actionChip}
          aria-label="Toggle workbench theme preference (system, light, dark)"
        >
          <span>
            {themePref === 'system' ? '◐' : resolvedTheme === 'dark' ? '☾' : '☀'}
          </span>
          <span>{getThemeLabel(themePref, lang)}</span>
        </button>
        <button
          type="button"
          onClick={onToggleLang}
          className={styles.actionChip}
          aria-label="Toggle Simplified Chinese or English"
        >
          {copy.hud.langToggle}
        </button>
      </div>

      <div className={styles.topProgressTrack} aria-hidden="true">
        <div ref={progressBarRef} className={styles.topProgressFill} />
      </div>
    </header>
  );
}
