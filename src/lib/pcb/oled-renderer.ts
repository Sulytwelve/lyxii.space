import {
  OLED_STACK_ORDER,
  type Language,
  type OledStackId,
  type SolderMaskPalette,
  type WaveModeId,
} from '@/data/board-config';
import { TRANSLATIONS } from '@/data/i18n';

export const OLED_SIZE = 256;

export interface OledRenderState {
  timeSec: number;
  lang: Language;
  stackId: OledStackId;
  waveMode: WaveModeId;
  palette: SolderMaskPalette;
  pingPulse: number; // 0..1 decaying pulse when SW4 Ping is pressed
  encoderDelta: number; // subtle phase/amplitude shift from rotary encoder
}

export class OledDisplayRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = OLED_SIZE;
    this.canvas.height = OLED_SIZE;
    const context = this.canvas.getContext('2d');
    if (!context) {
      throw new Error('Failed to create 2D context for 256x256 OLED');
    }
    this.ctx = context;
  }

  public getCanvas(): HTMLCanvasElement {
    return this.canvas;
  }

  public render(state: OledRenderState): HTMLCanvasElement {
    const { ctx } = this;
    const { timeSec, lang, stackId, waveMode, palette, pingPulse, encoderDelta } = state;
    const copy = TRANSLATIONS[lang];
    const stackCopy = copy.stacks[stackId];

    // 1. Deep OLED black canvas
    ctx.fillStyle = '#04070c';
    ctx.fillRect(0, 0, OLED_SIZE, OLED_SIZE);

    // Subtle radial phosphor bloom in center
    const bgGlow = ctx.createRadialGradient(128, 128, 10, 128, 128, 160);
    bgGlow.addColorStop(0, palette.uiAccentGlow.replace('0.35', '0.13'));
    bgGlow.addColorStop(1, 'rgba(4, 7, 12, 0)');
    ctx.fillStyle = bgGlow;
    ctx.fillRect(0, 0, OLED_SIZE, OLED_SIZE);

    // 2. Top Status Bar (0..26)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.fillRect(0, 0, OLED_SIZE, 24);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 24.5);
    ctx.lineTo(OLED_SIZE, 24.5);
    ctx.stroke();

    // Status LED dot
    const blink = Math.sin(timeSec * 5.2) > 0 || pingPulse > 0.2;
    ctx.fillStyle = pingPulse > 0.2 ? '#fb7185' : blink ? palette.oledPrimary : '#1e293b';
    ctx.beginPath();
    ctx.arc(12, 12, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = '700 10px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = '#e2e8f0';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText('LYXII.OS', 21, 12.5);

    // 4-step page indicators
    OLED_STACK_ORDER.forEach((id, idx) => {
      const x = 104 + idx * 14;
      const active = id === stackId;
      ctx.fillStyle = active ? palette.oledPrimary : 'rgba(255,255,255,0.16)';
      ctx.fillRect(x, 8, active ? 10 : 7, 8);
    });

    ctx.textAlign = 'right';
    ctx.fillStyle = palette.oledSecondary;
    ctx.fillText(lang === 'zh' ? 'ZH · 3V3' : 'EN · 3V3', 248, 12.5);

    // 3. Tech Stack Badge Card (y: 30..108)
    ctx.fillStyle = 'rgba(15, 23, 38, 0.85)';
    ctx.strokeStyle = palette.oledPrimary;
    ctx.lineWidth = 1;
    this.strokeRoundRect(8, 31, 240, 76, 6);

    // Corner accent brackets
    ctx.fillStyle = palette.oledPrimary;
    ctx.fillRect(8, 31, 14, 2);
    ctx.fillRect(8, 31, 2, 14);
    ctx.fillRect(234, 105, 14, 2);
    ctx.fillRect(246, 93, 2, 14);

    // Bespoke Stack Glyph on left (x: 16..56, y: 44..94)
    this.drawStackGlyph(stackId, 36, 68, timeSec, palette);

    // Stack text
    ctx.textAlign = 'left';
    ctx.font = '700 10px ui-monospace, Menlo, monospace';
    ctx.fillStyle = palette.oledSecondary;
    ctx.fillText(stackCopy.oledTag, 64, 44);

    ctx.font = '700 16px system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(stackCopy.title, 64, 63);

    ctx.font = '500 10px system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(stackCopy.subtitle, 64, 81);

    // Bottom metrics strip inside card
    ctx.font = '600 9.5px ui-monospace, Menlo, monospace';
    ctx.fillStyle = palette.oledPrimary;
    ctx.fillText(stackCopy.metricA, 64, 97);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(stackCopy.metricB, 240, 97);

    // 4. Oscilloscope Viewport (y: 114..224)
    const scopeX = 8;
    const scopeY = 114;
    const scopeW = 240;
    const scopeH = 110;

    ctx.fillStyle = '#020509';
    ctx.fillRect(scopeX, scopeY, scopeW, scopeH);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.strokeRect(scopeX + 0.5, scopeY + 0.5, scopeW - 1, scopeH - 1);

    // Graticule grid
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
    ctx.lineWidth = 1;
    for (let gx = 1; gx < 8; gx++) {
      const x = scopeX + (scopeW / 8) * gx;
      ctx.beginPath();
      ctx.moveTo(x, scopeY);
      ctx.lineTo(x, scopeY + scopeH);
      ctx.stroke();
    }
    for (let gy = 1; gy < 4; gy++) {
      const y = scopeY + (scopeH / 4) * gy;
      ctx.beginPath();
      ctx.moveTo(scopeX, y);
      ctx.lineTo(scopeX + scopeW, y);
      ctx.stroke();
    }

    // Scope waveform header overlay
    ctx.font = '700 9px ui-monospace, Menlo, monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = palette.oledPrimary;
    ctx.fillText(`CH1:${copy.waves[waveMode]}`, scopeX + 6, scopeY + 11);
    ctx.textAlign = 'right';
    ctx.fillStyle = pingPulse > 0.1 ? '#fb7185' : '#64748b';
    ctx.fillText(
      pingPulse > 0.1 ? 'TRIG:IRQ!' : lang === 'zh' ? '采样:1MS/s' : '1.0 MS/s',
      scopeX + scopeW - 6,
      scopeY + 11
    );

    // Clip to scope box & render active wave
    ctx.save();
    ctx.beginPath();
    ctx.rect(scopeX + 1, scopeY + 16, scopeW - 2, scopeH - 18);
    ctx.clip();
    this.drawOscilloscopeWave(
      waveMode,
      scopeX + 2,
      scopeY + 18,
      scopeW - 4,
      scopeH - 22,
      timeSec,
      palette,
      pingPulse,
      encoderDelta
    );
    ctx.restore();

    // 5. Bottom Soft-Key Labels (y: 230..252)
    const btnLabels =
      lang === 'zh'
        ? ['SW1 模式', 'SW2 波形', 'SW3 阻焊', 'SW4 脉冲']
        : ['SW1 MODE', 'SW2 WAVE', 'SW3 MASK', 'SW4 PING'];
    const btnColors = ['#38bdf8', '#a78bfa', '#34d399', '#fb7185'];
    for (let i = 0; i < 4; i++) {
      const bx = 8 + i * 61;
      const bw = 57;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
      ctx.fillRect(bx, 231, bw, 18);
      ctx.fillStyle = btnColors[i];
      ctx.fillRect(bx, 231, bw, 2);
      ctx.font = '700 8.5px system-ui, ui-monospace, "PingFang SC", sans-serif';
      ctx.fillStyle = '#e2e8f0';
      ctx.textAlign = 'center';
      ctx.fillText(btnLabels[i], bx + bw / 2, 241.5);
    }

    // 6. Subtle OLED scanline texture
    ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
    for (let y = 0; y < OLED_SIZE; y += 3) {
      ctx.fillRect(0, y, OLED_SIZE, 1);
    }

    return this.canvas;
  }

  private strokeRoundRect(x: number, y: number, w: number, h: number, r: number): void {
    const { ctx } = this;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.lineTo(x + w, y + h - r);
    ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h);
    ctx.arcTo(x, y + h, x, y + h - r, r);
    ctx.lineTo(x, y + r);
    ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  private drawStackGlyph(
    stackId: OledStackId,
    cx: number,
    cy: number,
    t: number,
    palette: SolderMaskPalette
  ): void {
    const { ctx } = this;
    ctx.save();
    ctx.translate(cx, cy);

    if (stackId === 'embedded') {
      // Animated MCU die with pulsing pins
      ctx.strokeStyle = palette.oledPrimary;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-11, -11, 22, 22);
      ctx.fillStyle = palette.oledSecondary;
      const pulse = 0.5 + 0.5 * Math.sin(t * 6);
      ctx.fillRect(-5, -5, 10, 10);
      for (let i = -7; i <= 7; i += 5) {
        ctx.fillStyle = Math.sin(t * 8 + i) > 0 ? palette.oledPrimary : '#475569';
        ctx.fillRect(i - 1, -16, 2, 4);
        ctx.fillRect(i - 1, 12, 2, 4);
        ctx.fillRect(-16, i - 1, 4, 2);
        ctx.fillRect(12, i - 1, 4, 2);
      }
      ctx.strokeStyle = `rgba(255,255,255,${0.25 + 0.4 * pulse})`;
      ctx.strokeRect(-7, -7, 14, 14);
    } else if (stackId === 'rust') {
      // Rotating zero-copy gear hexagon
      ctx.rotate(t * 0.9);
      ctx.strokeStyle = palette.oledSecondary;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        const px = Math.cos(a) * 14;
        const py = Math.sin(a) * 14;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.rotate(-t * 1.8);
      ctx.strokeStyle = palette.oledPrimary;
      ctx.beginPath();
      ctx.arc(0, 0, 6.5, 0, Math.PI * 1.5);
      ctx.stroke();
    } else if (stackId === 'arch') {
      // Niri scrollable-tiling horizontal strip animation
      const shift = Math.sin(t * 1.6) * 5;
      ctx.strokeStyle = palette.oledPrimary;
      ctx.lineWidth = 1.4;
      ctx.strokeRect(-16, -13, 32, 26);
      ctx.fillStyle = palette.oledPrimary;
      ctx.fillRect(-13 + shift * 0.4, -10, 11, 20);
      ctx.fillStyle = palette.oledSecondary;
      ctx.fillRect(0 + shift * 0.4, -10, 12, 9);
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      ctx.fillRect(0 + shift * 0.4, 1, 12, 9);
    } else {
      // Rotating 3D-projected vector diamond / WebGL mesh
      const rx = Math.cos(t * 1.8) * 14;
      ctx.strokeStyle = palette.oledPrimary;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -15);
      ctx.lineTo(15, 0);
      ctx.lineTo(0, 15);
      ctx.lineTo(-15, 0);
      ctx.closePath();
      ctx.stroke();

      ctx.strokeStyle = palette.oledSecondary;
      ctx.beginPath();
      ctx.moveTo(0, -15);
      ctx.lineTo(rx, 0);
      ctx.lineTo(0, 15);
      ctx.lineTo(-rx, 0);
      ctx.closePath();
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawOscilloscopeWave(
    mode: WaveModeId,
    x: number,
    y: number,
    w: number,
    h: number,
    t: number,
    palette: SolderMaskPalette,
    pingPulse: number,
    encoderDelta: number
  ): void {
    const { ctx } = this;
    const midY = y + h * 0.52;
    const amp = (h * 0.34) * (1 + pingPulse * 0.32);
    const freqShift = 1 + (encoderDelta % 5) * 0.08;

    if (mode === 'telemetry') {
      // CH2 harmonic reference
      ctx.strokeStyle = palette.oledSecondary;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let i = 0; i <= w; i += 2) {
        const u = i / w;
        const wy =
          midY +
          Math.sin(u * Math.PI * 6 * freqShift - t * 4.5) * amp * 0.45 +
          Math.cos(u * Math.PI * 14 + t * 2.2) * amp * 0.16;
        if (i === 0) ctx.moveTo(x + i, wy);
        else ctx.lineTo(x + i, wy);
      }
      ctx.stroke();
      ctx.globalAlpha = 1;

      // CH1 primary carrier + ping impulse
      ctx.strokeStyle = pingPulse > 0.2 ? '#fb7185' : palette.oledPrimary;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i <= w; i += 2) {
        const u = i / w;
        const pingWave =
          pingPulse > 0.02
            ? Math.exp(-Math.pow((u - ((t * 1.8) % 1)) * 12, 2)) * amp * 0.85 * pingPulse
            : 0;
        const wy =
          midY -
          Math.sin(u * Math.PI * 4 * freqShift + t * 5.6) * amp * 0.72 -
          Math.sin(u * Math.PI * 12 + t * 9) * amp * 0.18 -
          pingWave;
        if (i === 0) ctx.moveTo(x + i, wy);
        else ctx.lineTo(x + i, wy);
      }
      ctx.stroke();
    } else if (mode === 'spi') {
      // 3-channel digital logic analyzer traces (SCK, MOSI, CS)
      const channels = [
        { label: 'SCK', color: palette.oledPrimary, y0: y + 18, h: 16, speed: 14 },
        { label: 'MOSI', color: palette.oledSecondary, y0: y + 44, h: 16, speed: 7 },
        { label: 'IRQ', color: '#fb7185', y0: y + 70, h: 14, speed: 3 },
      ];
      ctx.font = '700 8px ui-monospace, monospace';
      channels.forEach((ch, idx) => {
        ctx.fillStyle = ch.color;
        ctx.textAlign = 'left';
        ctx.fillText(ch.label, x + 2, ch.y0 + 7);
        ctx.strokeStyle = ch.color;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        const startX = x + 30;
        const span = w - 34;
        let prevBit = 0;
        for (let i = 0; i <= span; i += 3) {
          const phase = i * 0.09 * (idx === 0 ? 2.2 : 1) + t * ch.speed;
          let bit = 0;
          if (idx === 0) {
            bit = Math.sin(phase) >= 0 ? 1 : 0;
          } else if (idx === 1) {
            const hash = Math.sin(Math.floor(phase * 0.7) * 12.9898 + idx) * 43758.5453;
            bit = hash - Math.floor(hash) > 0.45 ? 1 : 0;
          } else {
            bit = Math.sin(phase * 0.4) > 0.65 || pingPulse > 0.25 ? 1 : 0;
          }
          const py = bit ? ch.y0 : ch.y0 + ch.h;
          const px = startX + i;
          if (i === 0) {
            ctx.moveTo(px, py);
          } else {
            if (bit !== prevBit) ctx.lineTo(px, prevBit ? ch.y0 : ch.y0 + ch.h);
            ctx.lineTo(px, py);
          }
          prevBit = bit;
        }
        ctx.stroke();
      });
    } else if (mode === 'lissajous') {
      // Lissajous XY phase plot on left + FFT bars on right
      const lcx = x + 64;
      const lcy = y + h / 2;
      ctx.strokeStyle = palette.oledPrimary;
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      const ratioA = 3;
      const ratioB = 2 + (encoderDelta % 3);
      for (let i = 0; i <= 140; i++) {
        const a = (i / 140) * Math.PI * 2;
        const px = lcx + Math.sin(a * ratioA + t * 2.4) * 44;
        const py = lcy + Math.sin(a * ratioB + t * 1.1) * 34;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      // FFT spectrum bars on right
      const barStart = x + 126;
      const barCount = 12;
      for (let b = 0; b < barCount; b++) {
        const val = 0.25 + 0.7 * Math.abs(Math.sin(t * 4.2 + b * 0.65));
        const bh = Math.min(h - 14, val * (h - 16) * (1 + pingPulse * 0.25));
        ctx.fillStyle = b % 3 === 0 ? palette.oledSecondary : palette.oledPrimary;
        ctx.fillRect(barStart + b * 9, y + h - 6 - bh, 6, bh);
      }
    } else {
      // PWM pulse train with varying duty cycle
      const duty = 0.22 + 0.56 * (0.5 + 0.5 * Math.sin(t * 1.4));
      ctx.strokeStyle = palette.oledPrimary;
      ctx.lineWidth = 2;
      const period = 38;
      const highY = y + 20;
      const lowY = y + h - 22;
      ctx.beginPath();
      const offset = (t * 60) % period;
      for (let px = 0; px <= w; px += 1) {
        const local = ((px + offset) % period) / period;
        const vy = local < duty ? highY : lowY;
        if (px === 0) ctx.moveTo(x + px, vy);
        else ctx.lineTo(x + px, vy);
      }
      ctx.stroke();

      ctx.font = '700 9.5px ui-monospace, monospace';
      ctx.fillStyle = palette.oledSecondary;
      ctx.textAlign = 'right';
      ctx.fillText(`DUTY ${(duty * 100).toFixed(1)}%`, x + w - 6, y + h - 6);
    }
  }
}
