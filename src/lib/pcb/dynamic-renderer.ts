import {
  GPIO_PINS,
  type GpioPinSpec,
  type Language,
  type OledStackId,
  type SolderMaskPalette,
  type ThemeMode,
  type WaveModeId,
} from '@/data/board-config';
import { TRANSLATIONS, type UartLogEntry } from '@/data/i18n';
import {
  BUTTER_CAT_SILK_RECT,
  ENCODER_POS,
  HARDWARE_BOUNDS,
  LED_POSITIONS,
  MOUNTING_HOLES,
  OLED_RECT,
  TACT_SWITCHES,
  clamp,
  drawButterCatEmblem,
  drawRoundedRectPath,
  evaluateCamera,
  evaluateKinematics,
  getGpioPinPosition,
  type TactSwitchSpec,
} from './geometry';
import type { OledDisplayRenderer } from './oled-renderer';
import { LAYER_CANVAS_H, LAYER_CANVAS_W } from './static-renderer';
import {
  drawExternalUartAnalyzer,
  hitTestUartDevice,
  type UartDeviceButtonId,
} from './uart-device-renderer';

export interface StaticLayerCache {
  pcb: HTMLCanvasElement;
  topShell: HTMLCanvasElement;
  heatSink: HTMLCanvasElement;
  backChassis: HTMLCanvasElement;
}

export interface DynamicFrameState {
  scrollProgress: number;
  timeSec: number;
  lang: Language;
  theme: ThemeMode;
  palette: SolderMaskPalette;
  stackId: OledStackId;
  waveMode: WaveModeId;
  uartPaused: boolean;
  logs: UartLogEntry[];
  txFlash: number;
  rxFlash: number;
  pingPulse: number;
  encoderSteps: number;
  pressedSwitch: TactSwitchSpec['id'] | null;
  hoveredTarget: HitTestResult | null;
  hoveredGpio: GpioPinSpec | null;
}

export type HitTestResult =
  | { kind: 'switch'; switchId: TactSwitchSpec['id'] }
  | { kind: 'oled' }
  | { kind: 'encoder' }
  | { kind: 'butter_cat' }
  | { kind: 'gpio'; pin: GpioPinSpec }
  | { kind: 'portal_plate' }
  | { kind: 'uart_btn'; buttonId: UartDeviceButtonId };

function computeBaseScale(vw: number, vh: number): number {
  const isLandscape = vw >= vh;
  const targetW = isLandscape ? 860 : 720;
  const targetH = isLandscape ? 580 : 720;
  return Math.min(vw / targetW, vh / targetH);
}

export function screenToWorld(
  screenX: number,
  screenY: number,
  vw: number,
  vh: number,
  scrollProgress: number
): { wx: number; wy: number } {
  const isLandscape = vw >= vh;
  const cam = evaluateCamera(scrollProgress, isLandscape);
  const scale = computeBaseScale(vw, vh) * cam.zoom;
  const wx = (screenX - vw / 2) / scale + cam.x;
  const wy = (screenY - vh / 2) / scale + cam.y;
  return { wx, wy };
}

export function hitTestHardware(
  screenX: number,
  screenY: number,
  vw: number,
  vh: number,
  scrollProgress: number
): HitTestResult | null {
  const isLandscape = vw >= vh;
  const { wx, wy } = screenToWorld(screenX, screenY, vw, vh, scrollProgress);
  const kin = evaluateKinematics(scrollProgress);

  // Check external physical UART Analyzer buttons first if visible
  const uartBtn = hitTestUartDevice(wx, wy, isLandscape, kin.uartSlide);
  if (uartBtn) {
    return { kind: 'uart_btn', buttonId: uartBtn };
  }

  // Rear flipped state: clickable engraved portal nameplate box
  if (kin.flipAngle > Math.PI * 0.72) {
    if (wx >= -12 && wx <= 262 && wy >= 66 && wy <= 116) {
      return { kind: 'portal_plate' };
    }
    return null;
  }

  // Knurled encoder knob
  const knobOffX = kin.shellOpacity > 0.05 ? -195 * kin.screwLift : 0;
  const knobOffY = kin.shellOpacity > 0.05 ? -148 * kin.screwLift : 0;
  const knobCx = ENCODER_POS.cx + knobOffX;
  const knobCy = ENCODER_POS.cy + knobOffY;
  if (Math.hypot(wx - knobCx, wy - knobCy) <= 28) {
    return { kind: 'encoder' };
  }

  // Tactile switches SW1..SW4 (on PCB or lifted keycap during disassembly)
  const capOffsetScale = kin.shellOpacity > 0.05 ? 1 : 0;
  const capLiftX = -175 * kin.explode * capOffsetScale;
  const capLiftY = -134 * kin.explode * capOffsetScale;
  for (const sw of TACT_SWITCHES) {
    if (
      Math.hypot(wx - sw.cx, wy - sw.cy) <= 23 ||
      Math.hypot(wx - (sw.cx + capLiftX), wy - (sw.cy + capLiftY)) <= 20
    ) {
      return { kind: 'switch', switchId: sw.id };
    }
  }

  // 256x256 OLED screen
  if (
    wx >= OLED_RECT.screenX &&
    wx <= OLED_RECT.screenX + OLED_RECT.screenW &&
    wy >= OLED_RECT.screenY &&
    wy <= OLED_RECT.screenY + OLED_RECT.screenH
  ) {
    return { kind: 'oled' };
  }

  // GPIO pins & Butter Cat silkscreen when PCB is exposed
  if (scrollProgress >= 0.18 && scrollProgress <= 0.84) {
    let bestPin: GpioPinSpec | null = null;
    let bestDist = 11.5;
    for (let i = 0; i < GPIO_PINS.length; i++) {
      const pos = getGpioPinPosition(i);
      const d = Math.hypot(wx - pos.x, wy - pos.y);
      if (d < bestDist) {
        bestDist = d;
        bestPin = GPIO_PINS[i];
      }
    }
    if (bestPin) {
      return { kind: 'gpio', pin: bestPin };
    }

    if (
      Math.hypot(wx - BUTTER_CAT_SILK_RECT.cx, wy - BUTTER_CAT_SILK_RECT.cy) <=
      BUTTER_CAT_SILK_RECT.size * 0.52
    ) {
      return { kind: 'butter_cat' };
    }
  }

  return null;
}

let cachedGrainLight: CanvasPattern | null = null;
let cachedGrainDark: CanvasPattern | null = null;

function getWorkbenchGrainPattern(
  ctx: CanvasRenderingContext2D,
  isLight: boolean
): CanvasPattern | null {
  if (isLight && cachedGrainLight) return cachedGrainLight;
  if (!isLight && cachedGrainDark) return cachedGrainDark;
  if (typeof document === 'undefined') return null;

  const tile = document.createElement('canvas');
  tile.width = 96;
  tile.height = 96;
  const tctx = tile.getContext('2d');
  if (!tctx) return null;

  let seed = isLight ? 1337 : 4242;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let y = 0; y < 96; y += 2) {
    for (let x = 0; x < 96; x += 2) {
      const r = nextRand();
      if (r > 0.62) {
        tctx.fillStyle = isLight ? 'rgba(15, 23, 42, 0.022)' : 'rgba(255, 255, 255, 0.02)';
        tctx.fillRect(x, y, 1.5, 1.5);
      } else if (r < 0.25) {
        tctx.fillStyle = isLight ? 'rgba(255, 255, 255, 0.32)' : 'rgba(0, 0, 0, 0.14)';
        tctx.fillRect(x, y, 1.5, 1.5);
      }
    }
  }
  const pattern = ctx.createPattern(tile, 'repeat');
  if (isLight) cachedGrainLight = pattern;
  else cachedGrainDark = pattern;
  return pattern;
}

function drawBenchtopBackground(
  ctx: CanvasRenderingContext2D,
  vw: number,
  vh: number,
  theme: ThemeMode,
  palette: SolderMaskPalette,
  camX: number,
  camY: number,
  zoom: number
): void {
  const isLight = theme === 'light';

  // 1. Overhead studio key-light + warm architectural stone / graphite lab surface
  const bg = ctx.createRadialGradient(
    vw * 0.5,
    vh * 0.44,
    30,
    vw * 0.5,
    vh * 0.5,
    Math.max(vw, vh) * 0.85
  );
  if (isLight) {
    bg.addColorStop(0, '#f6f6f2');
    bg.addColorStop(0.55, '#ebece6');
    bg.addColorStop(1, '#dcddd6');
  } else {
    bg.addColorStop(0, '#181d27');
    bg.addColorStop(0.58, '#10141c');
    bg.addColorStop(1, '#090b10');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, vw, vh);

  // Subtle brushed / ceramic-mat micro-texture
  const grain = getWorkbenchGrainPattern(ctx, isLight);
  if (grain) {
    ctx.fillStyle = grain;
    ctx.fillRect(0, 0, vw, vh);
  }

  // 2. Soft diffused ambient bounce tinted subtly by solder mask palette
  const aura = ctx.createRadialGradient(
    vw * 0.5,
    vh * 0.5,
    18,
    vw * 0.5,
    vh * 0.5,
    Math.min(vw, vh) * 0.52
  );
  aura.addColorStop(
    0,
    palette.uiAccentGlow.replace(/0\.\d+\)$/, isLight ? '0.055)' : '0.085)')
  );
  aura.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = aura;
  ctx.fillRect(0, 0, vw, vh);

  // 3. Recessed ESD Metrology Workbench Mat perimeter & vernier scale rules
  const padX = clamp(vw * 0.03, 16, 48);
  const padY = clamp(vh * 0.08, 48, 76);
  const matW = Math.max(120, vw - padX * 2);
  const matH = Math.max(120, vh - padY * 2);

  ctx.save();
  drawRoundedRectPath(ctx, padX, padY, matW, matH, 14);
  ctx.strokeStyle = isLight ? 'rgba(15, 23, 42, 0.075)' : 'rgba(148, 163, 184, 0.09)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Whisper-quiet metrology datum lines (parallax 0.25x, never loud cyan squares)
  const datumStep = 96 * clamp(zoom * 0.72, 0.78, 1.35);
  const offX = ((vw * 0.5 - camX * zoom * 0.25) % datumStep + datumStep) % datumStep;
  const offY = ((vh * 0.5 - camY * zoom * 0.25) % datumStep + datumStep) % datumStep;

  ctx.strokeStyle = isLight ? 'rgba(15, 23, 42, 0.032)' : 'rgba(148, 163, 184, 0.03)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = offX; x < vw; x += datumStep) {
    ctx.moveTo(x + 0.5, padY + 8);
    ctx.lineTo(x + 0.5, padY + matH - 8);
  }
  for (let y = offY; y < vh; y += datumStep) {
    ctx.moveTo(padX + 8, y + 0.5);
    ctx.lineTo(padX + matW - 8, y + 0.5);
  }
  ctx.stroke();

  // Fine crosshairs at major datum intersections
  ctx.strokeStyle = isLight ? 'rgba(15, 23, 42, 0.09)' : 'rgba(148, 163, 184, 0.08)';
  ctx.beginPath();
  for (let x = offX; x < vw; x += datumStep) {
    for (let y = offY; y < vh; y += datumStep) {
      if (x < padX + 12 || x > vw - padX - 12 || y < padY + 12 || y > vh - padY - 12) continue;
      ctx.moveTo(x - 3.5, y + 0.5);
      ctx.lineTo(x + 4.5, y + 0.5);
      ctx.moveTo(x + 0.5, y - 3.5);
      ctx.lineTo(x + 0.5, y + 4.5);
    }
  }
  ctx.stroke();

  // Vernier caliper millimeter ticks along bottom ESD mat edge
  ctx.strokeStyle = isLight ? 'rgba(15, 23, 42, 0.12)' : 'rgba(148, 163, 184, 0.12)';
  ctx.beginPath();
  const baseY = padY + matH;
  for (let x = padX + 24, idx = 0; x < vw - padX - 24; x += 12, idx++) {
    const tickH = idx % 5 === 0 ? 7 : 3.5;
    ctx.moveTo(x + 0.5, baseY);
    ctx.lineTo(x + 0.5, baseY - tickH);
  }
  ctx.stroke();
  ctx.restore();
}

function drawInteriorBackChassis(ctx: CanvasRenderingContext2D, theme: ThemeMode): void {
  const { casingW, casingH, casingRadius } = HARDWARE_BOUNDS;
  const isLight = theme === 'light';
  drawRoundedRectPath(ctx, -casingW / 2, -casingH / 2, casingW, casingH, casingRadius);
  const grad = ctx.createLinearGradient(-casingW / 2, -casingH / 2, casingW / 2, casingH / 2);
  if (isLight) {
    grad.addColorStop(0, '#dfe5ee');
    grad.addColorStop(1, '#c3ccd8');
  } else {
    grad.addColorStop(0, '#1c222e');
    grad.addColorStop(1, '#0e1219');
  }
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = isLight ? 'rgba(71, 85, 105, 0.38)' : 'rgba(203, 213, 225, 0.25)';
  ctx.lineWidth = 2;
  ctx.stroke();

  drawRoundedRectPath(ctx, -casingW / 2 + 24, -casingH / 2 + 24, casingW - 48, casingH - 48, 14);
  ctx.fillStyle = isLight ? '#cbd4e0' : '#090c12';
  ctx.fill();
  ctx.strokeStyle = isLight ? 'rgba(71, 85, 105, 0.25)' : 'rgba(148, 163, 184, 0.16)';
  ctx.lineWidth = 1;
  ctx.stroke();

  drawRoundedRectPath(ctx, -230, -110, 210, 220, 10);
  ctx.fillStyle = isLight ? '#b8c3d1' : '#141923';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.stroke();
  ctx.fillStyle = isLight ? '#334155' : 'rgba(148, 163, 184, 0.48)';
  ctx.font = '700 8.5px ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.fillText('LI-PO 3.7V 1800mAh', -125, -8);
  ctx.fillText('LYXII-CELL // 6.66Wh', -125, 10);

  drawButterCatEmblem(
    ctx,
    180,
    96,
    84,
    'laser',
    isLight ? 'rgba(30, 41, 59, 0.5)' : 'rgba(226, 232, 240, 0.45)'
  );
  ctx.fillStyle = isLight ? 'rgba(30, 41, 59, 0.5)' : 'rgba(226, 232, 240, 0.42)';
  ctx.font = '700 7.5px ui-monospace, monospace';
  ctx.fillText('BACK-ENGRAVED // Suly', 180, 150);

  MOUNTING_HOLES.forEach((h) => {
    ctx.fillStyle = '#d9a441';
    ctx.beginPath();
    ctx.arc(h.x, h.y, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#05070b';
    ctx.beginPath();
    ctx.arc(h.x, h.y, 4.5, 0, Math.PI * 2);
    ctx.fill();
  });
}

function drawEmiShieldLayer(ctx: CanvasRenderingContext2D): void {
  const { pcbW, pcbH, pcbRadius } = HARDWARE_BOUNDS;
  drawRoundedRectPath(ctx, -pcbW / 2 + 8, -pcbH / 2 + 8, pcbW - 16, pcbH - 16, pcbRadius - 4);
  ctx.fillStyle = 'rgba(30, 38, 52, 0.52)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  drawRoundedRectPath(ctx, -180, -140, 220, 260, 8);
  ctx.fillStyle = 'rgba(100, 116, 139, 0.16)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(203, 213, 225, 0.3)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function drawLedBloom(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  intensity: number
): void {
  if (intensity <= 0.03) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const r = 18 * (0.65 + intensity * 0.55);
  const grad = ctx.createRadialGradient(x, y, 0.5, x, y, r);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.22, color);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = clamp(intensity, 0, 1);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawActiveTracePulses(
  ctx: CanvasRenderingContext2D,
  t: number,
  palette: SolderMaskPalette,
  pingPulse: number
): void {
  const paths: Array<Array<[number, number]>> = [
    [[-144, -105], [-126, -105], [-109, -88], [-102.5, -88]],
    [[-13.5, -76], [20, -76], [20, 52.8], [136, 52.8], [136, 45]],
    [[-52, -13.5], [-52, 32], [-19, 32], [-19, 136], [24, 136], [33, 145.5], [78, 145.5], [86, 137]],
  ];

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  paths.forEach((pts, idx) => {
    const speed = idx === 1 ? 0.95 : 0.65;
    const raw = (Math.max(0, t) * speed + idx * 0.33) % 1;
    const u = raw < 0 ? raw + 1 : raw;
    const totalSegs = pts.length - 1;
    const f = u * totalSegs;
    const seg = clamp(Math.floor(f), 0, totalSegs - 1);
    const local = f - seg;
    const px = pts[seg][0] + (pts[seg + 1][0] - pts[seg][0]) * local;
    const py = pts[seg][1] + (pts[seg + 1][1] - pts[seg][1]) * local;

    const r = pingPulse > 0.1 ? 10 : 6.5;
    const grad = ctx.createRadialGradient(px, py, 0, px, py, r);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.35, pingPulse > 0.1 ? '#fb7185' : palette.uiAccent);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.restore();
}

function drawTactileSwitches(
  ctx: CanvasRenderingContext2D,
  state: DynamicFrameState,
  keycapLiftX: number,
  keycapLiftY: number,
  shellOpacity: number
): void {
  TACT_SWITCHES.forEach((sw) => {
    const isPressed = state.pressedSwitch === sw.id;
    const isHovered =
      state.hoveredTarget?.kind === 'switch' && state.hoveredTarget.switchId === sw.id;

    ctx.save();
    ctx.translate(sw.cx, sw.cy);
    ctx.fillStyle = '#334155';
    drawRoundedRectPath(ctx, -14, -14, 28, 28, 3);
    ctx.fill();
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1;
    ctx.stroke();

    const rivets = [
      [-10, -10],
      [10, -10],
      [-10, 10],
      [10, 10],
    ];
    ctx.fillStyle = '#e7c165';
    rivets.forEach(([rx, ry]) => {
      ctx.beginPath();
      ctx.arc(rx, ry, 1.6, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.fillStyle = isPressed ? '#0f172a' : '#1e293b';
    ctx.beginPath();
    ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const capOffsetScale = shellOpacity > 0.05 ? 1 : 0;
    const pressOffset = isPressed ? 1.8 : 0;
    const capX = sw.cx + keycapLiftX * capOffsetScale + pressOffset * 0.5;
    const capY = sw.cy + keycapLiftY * capOffsetScale + pressOffset;

    ctx.save();
    ctx.translate(capX, capY);
    if (!isPressed) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.beginPath();
      ctx.arc(2, 3, 11.5, 0, Math.PI * 2);
      ctx.fill();
    }

    const capGrad = ctx.createRadialGradient(-3, -3, 1, 0, 0, 12);
    capGrad.addColorStop(0, isHovered ? '#475569' : '#334155');
    capGrad.addColorStop(1, '#0f172a');
    ctx.fillStyle = capGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 11.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = isHovered ? sw.accent : 'rgba(203, 213, 225, 0.45)';
    ctx.lineWidth = isHovered ? 1.8 : 1.1;
    ctx.stroke();

    ctx.fillStyle = sw.accent;
    ctx.beginPath();
    ctx.arc(0, 0, isPressed ? 3.8 : 3, 0, Math.PI * 2);
    ctx.fill();

    if (isHovered) {
      ctx.strokeStyle = sw.accent;
      ctx.lineWidth = 1.2;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.arc(0, 0, 16, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  });
}

function drawKnurledKnob(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  encoderSteps: number,
  accentColor: string,
  hovered: boolean
): void {
  ctx.save();
  ctx.translate(x, y);

  ctx.fillStyle = 'rgba(0, 0, 0, 0.44)';
  ctx.beginPath();
  ctx.arc(4, 6, 22, 0, Math.PI * 2);
  ctx.fill();

  const angle = encoderSteps * (Math.PI / 6);
  ctx.rotate(angle);

  const teeth = 24;
  ctx.fillStyle = '#334155';
  ctx.beginPath();
  for (let i = 0; i < teeth * 2; i++) {
    const a = (i * Math.PI) / teeth;
    const r = i % 2 === 0 ? 22.5 : 20.5;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = hovered ? accentColor : '#64748b';
  ctx.lineWidth = hovered ? 1.6 : 1;
  ctx.stroke();

  const topGrad = ctx.createRadialGradient(-5, -5, 2, 0, 0, 17);
  topGrad.addColorStop(0, '#475569');
  topGrad.addColorStop(0.7, '#1e293b');
  topGrad.addColorStop(1, '#0f172a');
  ctx.fillStyle = topGrad;
  ctx.beginPath();
  ctx.arc(0, 0, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = accentColor;
  drawRoundedRectPath(ctx, -1.6, -15, 3.2, 7.5, 1.5);
  ctx.fill();

  ctx.restore();
}

function drawChamferedHexScrew(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  turns: number,
  liftRatio: number
): void {
  ctx.save();
  ctx.translate(x, y);

  if (liftRatio > 0.08) {
    const threadLen = Math.min(18, liftRatio * 18);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(threadLen * 0.45, threadLen * 0.36);
    ctx.stroke();

    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.2;
    for (let s = 3; s < threadLen; s += 3.5) {
      ctx.beginPath();
      ctx.moveTo(s * 0.45 - 2.5, s * 0.36 + 1.5);
      ctx.lineTo(s * 0.45 + 2.5, s * 0.36 - 1.5);
      ctx.stroke();
    }
  }

  ctx.rotate(turns);

  ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
  ctx.beginPath();
  ctx.arc(2, 3, 9.5, 0, Math.PI * 2);
  ctx.fill();

  const headGrad = ctx.createRadialGradient(-3, -3, 1, 0, 0, 9.5);
  headGrad.addColorStop(0, '#e2e8f0');
  headGrad.addColorStop(0.65, '#94a3b8');
  headGrad.addColorStop(1, '#334155');
  ctx.fillStyle = headGrad;
  ctx.beginPath();
  ctx.arc(0, 0, 9.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = '#111827';
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const px = Math.cos(a) * 4.5;
    const py = Math.sin(a) * 4.5;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawCadExplodeGuides(
  ctx: CanvasRenderingContext2D,
  explode: number,
  screwLift: number,
  opacity: number,
  lang: Language,
  theme: ThemeMode,
  accent: string
): void {
  if (opacity <= 0.05 || explode <= 0.14) return;
  const copy = TRANSLATIONS[lang];
  const isLight = theme === 'light';

  ctx.save();
  ctx.globalAlpha = opacity * clamp((explode - 0.14) / 0.35, 0, 1);

  ctx.strokeStyle = accent;
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 4]);
  MOUNTING_HOLES.forEach((h) => {
    ctx.beginPath();
    ctx.moveTo(h.x + 115 * explode, h.y + 88 * explode);
    ctx.lineTo(h.x - 210 * screwLift, h.y - 160 * screwLift);
    ctx.stroke();
  });
  ctx.setLineDash([]);

  const callouts: Array<{
    ax: number;
    ay: number;
    lx: number;
    ly: number;
    text: string;
    align: CanvasTextAlign;
  }> = [
    {
      ax: -288 - 210 * screwLift,
      ay: -170 - 160 * screwLift,
      lx: -350 - 160 * screwLift,
      ly: -210 - 140 * screwLift,
      text: copy.canvasCallouts.fasteners,
      align: 'right',
    },
    {
      ax: -140 - 146 * explode,
      ay: -208 - 112 * explode,
      lx: -160 - 146 * explode,
      ly: -242 - 112 * explode,
      text: copy.canvasCallouts.topShell,
      align: 'right',
    },
    {
      ax: -240 - 68 * explode,
      ay: 10 - 54 * explode,
      lx: -320 - 68 * explode,
      ly: 10 - 54 * explode,
      text: copy.canvasCallouts.heatSink,
      align: 'right',
    },
    {
      ax: 260,
      ay: 45,
      lx: 332,
      ly: 45,
      text: copy.canvasCallouts.pcbCore,
      align: 'left',
    },
    {
      ax: 180 + 115 * explode,
      ay: 170 + 88 * explode,
      lx: 235 + 115 * explode,
      ly: 215 + 88 * explode,
      text: copy.canvasCallouts.backChassis,
      align: 'left',
    },
  ];

  ctx.font = '700 10px ui-monospace, "PingFang SC", sans-serif';
  callouts.forEach((c) => {
    ctx.strokeStyle = isLight ? 'rgba(30, 41, 59, 0.45)' : 'rgba(226, 232, 240, 0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(c.ax, c.ay);
    ctx.lineTo(c.lx, c.ly);
    ctx.stroke();

    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(c.ax, c.ay, 2.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = isLight ? '#0f172a' : '#e2e8f0';
    ctx.textAlign = c.align;
    ctx.textBaseline = 'middle';
    ctx.fillText(c.text, c.align === 'right' ? c.lx - 6 : c.lx + 6, c.ly);
  });

  ctx.restore();
}

export function renderHardwareFrame(
  ctx: CanvasRenderingContext2D,
  vw: number,
  vh: number,
  state: DynamicFrameState,
  staticCache: StaticLayerCache,
  oledRenderer: OledDisplayRenderer
): void {
  const isLandscape = vw >= vh;
  const cam = evaluateCamera(state.scrollProgress, isLandscape);
  const kin = evaluateKinematics(state.scrollProgress);
  const scale = computeBaseScale(vw, vh) * cam.zoom;
  const shadowColor = state.theme === 'light' ? 'rgba(15, 23, 42, 0.24)' : 'rgba(0, 0, 0, 0.52)';

  drawBenchtopBackground(
    ctx,
    vw,
    vh,
    state.theme,
    state.palette,
    cam.x,
    cam.y,
    cam.zoom
  );

  const oledCanvas = oledRenderer.render({
    timeSec: state.timeSec,
    lang: state.lang,
    stackId: state.stackId,
    waveMode: state.waveMode,
    palette: state.palette,
    pingPulse: state.pingPulse,
    encoderDelta: state.encoderSteps,
  });

  ctx.save();
  ctx.translate(vw / 2, vh / 2);
  ctx.scale(scale, scale);
  ctx.translate(-cam.x, -cam.y);

  const floatY =
    state.scrollProgress < 0.12 || state.scrollProgress > 0.89
      ? Math.sin(state.timeSec * 1.4) * 3.5
      : 0;
  ctx.translate(0, floatY);

  // 2.5D Flip Transform (Front <-> Rear Nameplate)
  const cosFlip = Math.cos(kin.flipAngle);
  const sinFlip = Math.sin(kin.flipAngle);
  const isRearFace = kin.flipAngle > Math.PI / 2;

  if (Math.abs(sinFlip) > 0.04) {
    const edgeOffset = sinFlip * 20;
    const sx = Math.max(0.03, Math.abs(cosFlip));
    ctx.save();
    ctx.translate(isRearFace ? -edgeOffset : edgeOffset, 0);
    ctx.scale(sx, 1);
    drawRoundedRectPath(
      ctx,
      -HARDWARE_BOUNDS.casingW / 2,
      -HARDWARE_BOUNDS.casingH / 2,
      HARDWARE_BOUNDS.casingW,
      HARDWARE_BOUNDS.casingH,
      HARDWARE_BOUNDS.casingRadius
    );
    ctx.fillStyle = state.theme === 'light' ? '#94a3b8' : '#252d3b';
    ctx.fill();
    ctx.strokeStyle = 'rgba(203, 213, 225, 0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.scale(Math.max(0.025, Math.abs(cosFlip)), 1);

  if (isRearFace) {
    ctx.shadowColor = shadowColor;
    ctx.shadowBlur = 30;
    ctx.shadowOffsetY = 16;
    ctx.drawImage(
      staticCache.backChassis,
      -LAYER_CANVAS_W / 2,
      -LAYER_CANVAS_H / 2,
      LAYER_CANVAS_W,
      LAYER_CANVAS_H
    );
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;

    const sweepPos = ((state.timeSec * 0.32) % 1.8) - 0.4;
    const sweepX = -340 + sweepPos * 680;
    ctx.save();
    drawRoundedRectPath(
      ctx,
      -HARDWARE_BOUNDS.casingW / 2,
      -HARDWARE_BOUNDS.casingH / 2,
      HARDWARE_BOUNDS.casingW,
      HARDWARE_BOUNDS.casingH,
      HARDWARE_BOUNDS.casingRadius
    );
    ctx.clip();
    const sweepGrad = ctx.createLinearGradient(sweepX - 90, -220, sweepX + 90, 220);
    sweepGrad.addColorStop(0, 'rgba(255,255,255,0)');
    sweepGrad.addColorStop(0.5, 'rgba(255,255,255,0.09)');
    sweepGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sweepGrad;
    ctx.fillRect(-360, -240, 720, 480);
    ctx.restore();

    if (state.hoveredTarget?.kind === 'portal_plate') {
      ctx.strokeStyle = state.palette.uiAccent;
      ctx.lineWidth = 2;
      drawRoundedRectPath(ctx, -10, 68, 268, 42, 7);
      ctx.stroke();
    }
  } else {
    const ex = kin.explode;
    const shOp = kin.shellOpacity;

    // Layer -2: Back Chassis (interior CNC pocket)
    if (shOp > 0.02) {
      ctx.save();
      ctx.globalAlpha = shOp;
      ctx.translate(115 * ex, 88 * ex);
      ctx.shadowColor = shadowColor;
      ctx.shadowBlur = 26;
      ctx.shadowOffsetY = 14;
      drawInteriorBackChassis(ctx, state.theme);
      ctx.restore();
    }

    // Layer -1: EMI Shield Frame
    if (ex > 0.03 && shOp > 0.02) {
      ctx.save();
      ctx.globalAlpha = shOp * clamp(ex * 2, 0, 1);
      ctx.translate(52 * ex, 40 * ex);
      drawEmiShieldLayer(ctx);
      ctx.restore();
    }

    // Layer 0: 4-Layer PCB + Dynamic Components
    ctx.save();
    ctx.shadowColor = shadowColor;
    ctx.shadowBlur = 22;
    ctx.shadowOffsetX = 4;
    ctx.shadowOffsetY = 8;
    ctx.drawImage(
      staticCache.pcb,
      -LAYER_CANVAS_W / 2,
      -LAYER_CANVAS_H / 2,
      LAYER_CANVAS_W,
      LAYER_CANVAS_H
    );
    ctx.shadowBlur = 0;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;

    // 256x256 Interactive OLED
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(
      oledCanvas,
      OLED_RECT.screenX,
      OLED_RECT.screenY,
      OLED_RECT.screenW,
      OLED_RECT.screenH
    );

    const oledGlass = ctx.createLinearGradient(
      OLED_RECT.screenX,
      OLED_RECT.screenY,
      OLED_RECT.screenX + OLED_RECT.screenW,
      OLED_RECT.screenY + OLED_RECT.screenH
    );
    oledGlass.addColorStop(0, 'rgba(255,255,255,0.09)');
    oledGlass.addColorStop(0.4, 'rgba(255,255,255,0)');
    ctx.fillStyle = oledGlass;
    ctx.fillRect(OLED_RECT.screenX, OLED_RECT.screenY, OLED_RECT.screenW, OLED_RECT.screenH);

    if (state.hoveredTarget?.kind === 'oled') {
      ctx.strokeStyle = state.palette.uiAccent;
      ctx.lineWidth = 2;
      ctx.strokeRect(
        OLED_RECT.screenX - 2,
        OLED_RECT.screenY - 2,
        OLED_RECT.screenW + 4,
        OLED_RECT.screenH + 4
      );
    }

    drawActiveTracePulses(ctx, state.timeSec, state.palette, state.pingPulse);

    const heartbeat = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(state.timeSec * 4.2), 2);
    drawLedBloom(ctx, LED_POSITIONS.pwr.x, LED_POSITIONS.pwr.y, '#34d399', 0.85);
    drawLedBloom(ctx, LED_POSITIONS.stat.x, LED_POSITIONS.stat.y, state.palette.uiAccent, heartbeat);
    drawLedBloom(
      ctx,
      LED_POSITIONS.usb.x,
      LED_POSITIONS.usb.y,
      '#fbbf24',
      Math.max(state.txFlash * 0.7, 0.25 + 0.25 * Math.sin(state.timeSec * 12))
    );
    drawLedBloom(ctx, LED_POSITIONS.tx.x, LED_POSITIONS.tx.y, '#38bdf8', state.txFlash);
    drawLedBloom(ctx, LED_POSITIONS.rx.x, LED_POSITIONS.rx.y, '#34d399', state.rxFlash);
    const rgbHueA = `hsl(${Math.round((state.timeSec * 36) % 360)}, 90%, 62%)`;
    const rgbHueB = `hsl(${Math.round((state.timeSec * 36 + 140) % 360)}, 90%, 62%)`;
    drawLedBloom(ctx, -12, -166, rgbHueA, 0.45 + 0.25 * Math.sin(state.timeSec * 2.4));
    drawLedBloom(ctx, 280, -2, rgbHueB, 0.45 + 0.25 * Math.cos(state.timeSec * 2.4));

    if (state.hoveredGpio) {
      const idx = GPIO_PINS.indexOf(state.hoveredGpio);
      if (idx >= 0) {
        const gp = getGpioPinPosition(idx);
        ctx.strokeStyle = state.palette.uiAccent;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(gp.x, gp.y, 10, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    if (state.hoveredTarget?.kind === 'butter_cat') {
      ctx.strokeStyle = state.palette.uiAccent;
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(
        BUTTER_CAT_SILK_RECT.cx,
        BUTTER_CAT_SILK_RECT.cy,
        BUTTER_CAT_SILK_RECT.size * 0.55,
        0,
        Math.PI * 2
      );
      ctx.stroke();
      ctx.setLineDash([]);
    }

    drawTactileSwitches(ctx, state, -175 * ex, -134 * ex, shOp > 0.05 ? shOp : 0);
    ctx.restore();

    // Layer +1: CNC Heat Sink Plate
    if (shOp > 0.02) {
      ctx.save();
      ctx.globalAlpha = shOp;
      ctx.translate(-68 * ex, -54 * ex);
      ctx.shadowColor = shadowColor;
      ctx.shadowBlur = 16 + ex * 12;
      ctx.shadowOffsetX = 4 + ex * 10;
      ctx.shadowOffsetY = 6 + ex * 10;
      ctx.drawImage(
        staticCache.heatSink,
        -LAYER_CANVAS_W / 2,
        -LAYER_CANVAS_H / 2,
        LAYER_CANVAS_W,
        LAYER_CANVAS_H
      );
      ctx.restore();
    }

    // Layer +2: Sealed CNC Faceplate + Frosted Diffuser Top Shell
    if (shOp > 0.02) {
      ctx.save();
      ctx.globalAlpha = shOp;
      ctx.translate(-146 * ex, -112 * ex);
      ctx.shadowColor = shadowColor;
      ctx.shadowBlur = 14 + ex * 16;
      ctx.shadowOffsetX = 4 + ex * 16;
      ctx.shadowOffsetY = 6 + ex * 16;
      ctx.drawImage(
        staticCache.topShell,
        -LAYER_CANVAS_W / 2,
        -LAYER_CANVAS_H / 2,
        LAYER_CANVAS_W,
        LAYER_CANVAS_H
      );

      // Re-blit crisp OLED screen cleanly inside top shell sapphire viewport when assembled (so OLED is razor sharp!)
      if (ex < 0.08) {
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(
          oledCanvas,
          OLED_RECT.screenX,
          OLED_RECT.screenY,
          OLED_RECT.screenW,
          OLED_RECT.screenH
        );
      }
      ctx.restore();
    }

    // Layer +3: Knurled Rotary Knob & 4x Chamfered M2 Hex Screws
    if (shOp > 0.05 || state.scrollProgress < 0.85) {
      const knobAlpha = shOp > 0.05 ? shOp : 1;
      ctx.save();
      ctx.globalAlpha = knobAlpha;
      const kOffX = shOp > 0.05 ? -195 * kin.screwLift : 0;
      const kOffY = shOp > 0.05 ? -148 * kin.screwLift : 0;
      drawKnurledKnob(
        ctx,
        ENCODER_POS.cx + kOffX,
        ENCODER_POS.cy + kOffY,
        state.encoderSteps,
        state.palette.uiAccent,
        state.hoveredTarget?.kind === 'encoder'
      );
      ctx.restore();
    }

    if (shOp > 0.02) {
      ctx.save();
      ctx.globalAlpha = shOp;
      MOUNTING_HOLES.forEach((h) => {
        drawChamferedHexScrew(
          ctx,
          h.x - 210 * kin.screwLift,
          h.y - 160 * kin.screwLift,
          kin.screwTurns,
          kin.screwLift
        );
      });
      ctx.restore();
    }

    drawCadExplodeGuides(
      ctx,
      ex,
      kin.screwLift,
      shOp,
      state.lang,
      state.theme,
      state.palette.uiAccent
    );

    if (kin.snapFlash > 0.02) {
      ctx.save();
      ctx.globalAlpha = kin.snapFlash * 0.55;
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 3.5;
      drawRoundedRectPath(
        ctx,
        -HARDWARE_BOUNDS.casingW / 2 - 4,
        -HARDWARE_BOUNDS.casingH / 2 - 4,
        HARDWARE_BOUNDS.casingW + 8,
        HARDWARE_BOUNDS.casingH + 8,
        HARDWARE_BOUNDS.casingRadius + 3
      );
      ctx.stroke();
      ctx.restore();
    }
  }

  ctx.restore();

  // External Physical UART Analyzer + Top-Side Probe Clips latched onto J1 pins
  if (kin.uartSlide > 0.02 && kin.flipAngle < 0.3) {
    drawExternalUartAnalyzer(ctx, {
      isLandscape,
      uartSlide: kin.uartSlide,
      lang: state.lang,
      paused: state.uartPaused,
      txFlash: state.txFlash,
      rxFlash: state.rxFlash,
      timeSec: state.timeSec,
      palette: state.palette,
      logs: state.logs,
      hoveredButton:
        state.hoveredTarget?.kind === 'uart_btn' ? state.hoveredTarget.buttonId : null,
    });
  }

  ctx.restore();
}
