import type { Language, SolderMaskPalette } from '@/data/board-config';
import { TRANSLATIONS, formatUartMessage, type UartLogEntry } from '@/data/i18n';
import {
  UART_DEVICE_BOUNDS,
  clamp,
  drawRoundedRectPath,
  getGpioPinPosition,
  getUartDeviceCenter,
} from './geometry';

export type UartDeviceButtonId = 'ping' | 'pause' | 'clear';

interface UartButtonLayout {
  id: UartDeviceButtonId;
  localX: number;
  localY: number;
  w: number;
  h: number;
  accent: string;
}

const UART_BUTTONS: UartButtonLayout[] = [
  { id: 'ping', localX: -84, localY: 132, w: 74, h: 28, accent: '#38bdf8' },
  { id: 'pause', localX: 0, localY: 132, w: 74, h: 28, accent: '#fbbf24' },
  { id: 'clear', localX: 84, localY: 132, w: 74, h: 28, accent: '#fb7185' },
];

export function hitTestUartDevice(
  wx: number,
  wy: number,
  isLandscape: boolean,
  uartSlide: number
): UartDeviceButtonId | null {
  if (uartSlide < 0.4) return null;
  const { cx, cy } = getUartDeviceCenter(isLandscape, uartSlide);
  const lx = wx - cx;
  const ly = wy - cy;
  for (const btn of UART_BUTTONS) {
    if (
      Math.abs(lx - btn.localX) <= btn.w / 2 + 4 &&
      Math.abs(ly - btn.localY) <= btn.h / 2 + 4
    ) {
      return btn.id;
    }
  }
  return null;
}

export interface UartDeviceRenderParams {
  isLandscape: boolean;
  uartSlide: number;
  lang: Language;
  paused: boolean;
  txFlash: number;
  rxFlash: number;
  timeSec: number;
  palette: SolderMaskPalette;
  logs: UartLogEntry[];
  hoveredButton: UartDeviceButtonId | null;
}

export function drawExternalUartAnalyzer(
  ctx: CanvasRenderingContext2D,
  params: UartDeviceRenderParams
): void {
  const {
    isLandscape,
    uartSlide,
    lang,
    paused,
    txFlash,
    rxFlash,
    timeSec,
    palette,
    logs,
    hoveredButton,
  } = params;

  if (uartSlide <= 0.02) return;

  const { cx, cy } = getUartDeviceCenter(isLandscape, uartSlide);
  const { w, h, radius } = UART_DEVICE_BOUNDS;
  const copy = TRANSLATIONS[lang];

  // 1. 4-Wire JST Probe Harness connecting PCB J1 UART pins -> External Analyzer socket
  const socketX = isLandscape ? cx - w / 2 + 6 : cx;
  const socketY = isLandscape ? cy - 88 : cy + h / 2 - 4;
  const pin3v3 = getGpioPinPosition(0); // Pin 1
  const pinGnd = getGpioPinPosition(2); // Pin 3
  const pinTx1 = getGpioPinPosition(4); // Pin 5
  const pinRx1 = getGpioPinPosition(5); // Pin 6

  const wires = [
    { start: pin3v3, endY: socketY - 12, endX: socketX - (isLandscape ? 0 : 18), color: '#ef4444', pulse: 0 },
    { start: pinGnd, endY: socketY - 4, endX: socketX - (isLandscape ? 0 : 6), color: '#475569', pulse: 0 },
    { start: pinTx1, endY: socketY + 4, endX: socketX + (isLandscape ? 0 : 6), color: '#38bdf8', pulse: txFlash },
    { start: pinRx1, endY: socketY + 12, endX: socketX + (isLandscape ? 0 : 18), color: '#34d399', pulse: rxFlash },
  ];

  ctx.save();
  ctx.globalAlpha = clamp(uartSlide * 1.15, 0, 1);

  wires.forEach((wire, idx) => {
    const sx = wire.start.x;
    const sy = wire.start.y;
    const ex = isLandscape ? socketX : wire.endX;
    const ey = isLandscape ? wire.endY : socketY;

    const cp1x = isLandscape ? sx + 225 + idx * 9 : sx + 265 + idx * 10;
    const cp1y = isLandscape ? sy + 22 : sy - 65;
    const cp2x = isLandscape ? ex - 82 : ex + 185 + idx * 8;
    const cp2y = isLandscape ? ey + 18 : ey + 155;

    // Shadow under cable
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx, sy + 4);
    ctx.bezierCurveTo(cp1x, cp1y + 6, cp2x, cp2y + 6, ex, ey + 4);
    ctx.stroke();

    // Colored silicone wire insulation
    ctx.strokeStyle = wire.color;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, ex, ey);
    ctx.stroke();

    // Probe grabber boot on J1 pin
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(sx, sy, 4.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = wire.color;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Animated signal spark traveling along TX / RX cables
    if (wire.pulse > 0.08) {
      const t = (((Math.max(0, timeSec) * 3.5 + idx * 0.25) % 1) + 1) % 1;
      const u = idx === 2 ? t : 1 - t;
      const inv = 1 - u;
      const px =
        inv * inv * inv * sx +
        3 * inv * inv * u * cp1x +
        3 * inv * u * u * cp2x +
        u * u * u * ex;
      const py =
        inv * inv * inv * sy +
        3 * inv * inv * u * cp1y +
        3 * inv * u * u * cp2y +
        u * u * u * ey;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(px, py, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  // 2. Standalone Physical Analyzer Chassis
  ctx.translate(cx, cy);

  // Soft studio shadow
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = 28;
  ctx.shadowOffsetX = 6;
  ctx.shadowOffsetY = 14;

  drawRoundedRectPath(ctx, -w / 2, -h / 2, w, h, radius);
  const bodyGrad = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
  bodyGrad.addColorStop(0, '#2a3241');
  bodyGrad.addColorStop(0.5, '#191f2a');
  bodyGrad.addColorStop(1, '#10141c');
  ctx.fillStyle = bodyGrad;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;

  // Machined metallic perimeter bevel
  ctx.strokeStyle = 'rgba(203, 213, 225, 0.32)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Inner recessed grip bezel
  drawRoundedRectPath(ctx, -w / 2 + 8, -h / 2 + 8, w - 16, h - 16, radius - 6);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // JST-SH Probe Connector Boot on chassis edge
  ctx.fillStyle = '#0f172a';
  if (isLandscape) {
    drawRoundedRectPath(ctx, -w / 2 - 5, -110, 12, 44, 3);
  } else {
    drawRoundedRectPath(ctx, -26, h / 2 - 7, 52, 12, 3);
  }
  ctx.fill();
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // 4 Corner M1.6 Torx Screws
  [
    [-w / 2 + 18, -h / 2 + 18],
    [w / 2 - 18, -h / 2 + 18],
    [-w / 2 + 18, h / 2 - 18],
    [w / 2 - 18, h / 2 - 18],
  ].forEach(([sx, sy]) => {
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.arc(sx, sy, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(sx, sy, 2.2, 0, Math.PI * 2);
    ctx.fill();
  });

  // 3. Analyzer Top Header + Physical TX/RX LED Domes
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f1f5f9';
  ctx.font = '800 10px ui-monospace, Menlo, monospace';
  ctx.fillText(copy.uart.deviceTitle, -w / 2 + 30, -h / 2 + 23);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 7.5px ui-monospace, Menlo, monospace';
  ctx.fillText(copy.uart.deviceSub, -w / 2 + 30, -h / 2 + 35);

  // TX & RX Physical LED Lenses
  const leds = [
    { x: w / 2 - 74, y: -h / 2 + 26, label: 'TX', color: '#38bdf8', active: txFlash },
    { x: w / 2 - 42, y: -h / 2 + 26, label: 'RX', color: '#34d399', active: rxFlash },
  ];
  leds.forEach((led) => {
    ctx.fillStyle = '#090d14';
    ctx.beginPath();
    ctx.arc(led.x, led.y, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(203, 213, 225, 0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = led.active > 0.12 ? led.color : '#1e293b';
    ctx.beginPath();
    ctx.arc(led.x, led.y, 3.6, 0, Math.PI * 2);
    ctx.fill();

    if (led.active > 0.1) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const glow = ctx.createRadialGradient(led.x, led.y, 0.5, led.x, led.y, 16);
      glow.addColorStop(0, '#ffffff');
      glow.addColorStop(0.3, led.color);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = clamp(led.active, 0, 1);
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(led.x, led.y, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '700 6.5px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(led.label, led.x, led.y + 13);
  });

  // 4. Recessed OLED Serial Terminal Glass Screen
  const scrX = -w / 2 + 18;
  const scrY = -h / 2 + 48;
  const scrW = w - 36;
  const scrH = 216;

  drawRoundedRectPath(ctx, scrX, scrY, scrW, scrH, 9);
  ctx.fillStyle = '#04070c';
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Render live streaming serial telemetry inside the OLED screen
  ctx.save();
  drawRoundedRectPath(ctx, scrX + 2, scrY + 2, scrW - 4, scrH - 4, 7);
  ctx.clip();

  // Status bar inside analyzer OLED
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.fillRect(scrX, scrY, scrW, 20);
  ctx.font = '700 7.5px ui-monospace, "PingFang SC", sans-serif';
  ctx.fillStyle = palette.uiAccent;
  ctx.textAlign = 'left';
  ctx.fillText('> /dev/ttyACM0', scrX + 8, scrY + 13);
  ctx.textAlign = 'right';
  ctx.fillStyle = paused ? '#fbbf24' : '#34d399';
  ctx.fillText(paused ? copy.uart.pausedBadge : 'STREAMING', scrX + scrW - 8, scrY + 13);

  // Visible latest 6 telemetry packets with crisp wrapping
  const visibleLogs = logs.slice(-6);
  let rowY = scrY + 34;
  for (let i = 0; i < visibleLogs.length; i++) {
    const entry = visibleLogs[i];
    const msg = formatUartMessage(entry, lang);

    const dirColor =
      entry.dir === 'TX>' ? '#38bdf8' : entry.dir === 'RX<' ? '#34d399' : '#fbbf24';

    ctx.textAlign = 'left';
    ctx.font = '600 7px ui-monospace, monospace';
    ctx.fillStyle = '#64748b';
    ctx.fillText(`[${entry.timeSec.toFixed(2)}]`, scrX + 8, rowY);

    ctx.fillStyle = dirColor;
    ctx.font = '700 7px ui-monospace, monospace';
    ctx.fillText(entry.dir, scrX + 50, rowY);

    ctx.fillStyle = '#64748b';
    ctx.font = '600 6.5px ui-monospace, monospace';
    ctx.textAlign = 'right';
    ctx.fillText(entry.hex, scrX + scrW - 8, rowY);

    // Message line auto-fitted to inner screen width
    ctx.textAlign = 'left';
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '500 7.6px ui-monospace, "PingFang SC", "Microsoft YaHei", sans-serif';
    const maxW = scrW - 16;
    let fitted = msg;
    while (fitted.length > 8 && ctx.measureText(fitted).width > maxW) {
      fitted = `${fitted.slice(0, -2)}…`;
    }
    ctx.fillText(fitted, scrX + 8, rowY + 11.5);

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(scrX + 8, rowY + 17);
    ctx.lineTo(scrX + scrW - 8, rowY + 17);
    ctx.stroke();

    rowY += 29;
  }

  // Subtle scanlines + glass highlight
  ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
  for (let sy = scrY; sy < scrY + scrH; sy += 3) {
    ctx.fillRect(scrX, sy, scrW, 1);
  }
  const glass = ctx.createLinearGradient(scrX, scrY, scrX + scrW, scrY + scrH);
  glass.addColorStop(0, 'rgba(255, 255, 255, 0.08)');
  glass.addColorStop(0.4, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = glass;
  ctx.fillRect(scrX, scrY, scrW, scrH);
  ctx.restore();

  // 5. 3 Physical Clickable Tactile Buttons on Analyzer Bezel
  const labels: Record<UartDeviceButtonId, string> = {
    ping: copy.uart.ping,
    pause: paused ? copy.uart.resume : copy.uart.pause,
    clear: copy.uart.clear,
  };
  UART_BUTTONS.forEach((btn) => {
    const isHov = hoveredButton === btn.id;
    ctx.save();
    ctx.translate(btn.localX, btn.localY);

    drawRoundedRectPath(ctx, -btn.w / 2, -btn.h / 2, btn.w, btn.h, 6);
    ctx.fillStyle = isHov ? '#273246' : '#161c27';
    ctx.fill();
    ctx.strokeStyle = isHov ? btn.accent : 'rgba(148, 163, 184, 0.28)';
    ctx.lineWidth = isHov ? 1.6 : 1.1;
    ctx.stroke();

    // Accent LED strip on top edge of keycap
    ctx.fillStyle = btn.accent;
    ctx.fillRect(-btn.w / 2 + 12, -btn.h / 2 + 2.5, btn.w - 24, 2);

    ctx.fillStyle = '#f1f5f9';
    ctx.font = '700 8.5px ui-monospace, "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(labels[btn.id], 0, 2);
    ctx.restore();
  });

  ctx.restore();
}
