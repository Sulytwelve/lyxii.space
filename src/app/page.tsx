import { DevBoardExperience } from '@/components/DevBoardExperience';
import { HOST_DISPLAY, HOST_SUBTITLE, HOST_URL } from '@/data/board-config';

export default function Home() {
  return (
    <>
      <header className="sr">
        <h1>Suly / 梨希 (Lyxii) — LYXII-DEVKIT REV 3.0</h1>
        <p>
          Embedded (STM32 / MSPM0 / ESP32) · Rust (lily-nest) · Arch Linux (Hyprland / Niri) ·
          Canvas/WebGL
        </p>
        <a href={HOST_URL}>
          主站：{HOST_DISPLAY} · {HOST_SUBTITLE}
        </a>
      </header>

      <DevBoardExperience />

      <noscript>
        <div className="noscript-banner">
          这块开发板需要 JavaScript 才能上电。直接前往{' '}
          <a href={HOST_URL}>
            {HOST_DISPLAY} · {HOST_SUBTITLE}
          </a>
        </div>
      </noscript>
    </>
  );
}
