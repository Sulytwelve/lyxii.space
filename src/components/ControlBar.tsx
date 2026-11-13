'use client';

import Link from 'next/link';
import { MASKS, MASK_ORDER } from '@/data/board-config';
import type { MaskKey, ThemePref } from '@/data/board-config';

interface ControlBarProps {
  themePref: ThemePref;
  onThemeChange: (pref: ThemePref) => void;
  maskKey: MaskKey;
  onMaskChange: (mask: MaskKey) => void;
  soundEnabled: boolean;
  onSoundToggle: () => void;
}

const THEME_OPTIONS: ReadonlyArray<{ value: ThemePref; label: string; title: string }> = [
  { value: 'auto', label: 'AUTO', title: '跟随系统' },
  { value: 'light', label: 'LIGHT', title: '浅色' },
  { value: 'dark', label: 'DARK', title: '深色' },
];

export function ControlBar({
  themePref,
  onThemeChange,
  maskKey,
  onMaskChange,
  soundEnabled,
  onSoundToggle,
}: ControlBarProps) {
  return (
    <>
      <Link className="brand" href="/" aria-label="lyxii.space">
        <i />
        <b>LYXII.SPACE</b>
        <span>{'// DEVKIT REV 3.0'}</span>
      </Link>

      <nav className="ctl" aria-label="显示设置">
        <div className="seg" role="group" aria-label="主题">
          {THEME_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              data-theme-btn={opt.value}
              aria-pressed={themePref === opt.value}
              title={opt.title}
              onClick={() => onThemeChange(opt.value)}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <span className="sep" />

        <div className="sws" role="group" aria-label="阻焊颜色">
          {MASK_ORDER.map((key) => (
            <button
              key={key}
              type="button"
              className="sw"
              data-mask={key}
              title={MASKS[key].label}
              aria-label={MASKS[key].label}
              aria-pressed={maskKey === key}
              style={{ background: MASKS[key].mask }}
              onClick={() => onMaskChange(key)}
            />
          ))}
        </div>

        <span className="sep s2" />

        <button
          type="button"
          className="snd"
          id="snd"
          aria-pressed={soundEnabled}
          title="按键音效"
          onClick={onSoundToggle}
        >
          SND
        </button>
      </nav>
    </>
  );
}
