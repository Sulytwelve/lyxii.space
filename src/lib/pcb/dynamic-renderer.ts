import {
  BOARD_HEIGHT,
  BOARD_WIDTH,
  BUTTONS,
  DUPONT_WIRES,
  HDR_X,
  HDR_Y,
  J3,
  LEDS,
  MASKS,
  OLED_RECT,
} from '@/data/board-config';
import type { ButtonId, MaskKey } from '@/data/board-config';
import { clamp, poly, rgba, rr, smooth, subPath } from './geometry';
import type { BoardLayout, FlowPath } from './geometry';
import { drawStaticBoard } from './static-renderer';

export interface CameraState {
  cx: number;
  cy: number;
  ls: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ViewportMetrics {
  W: number;
  H: number;
  dpr: number;
  mobile: boolean;
  cardWidth: number;
  cardHeight: number;
}

export const CAMERA_RECTS = {
  full: { x: -22, y: -6, w: BOARD_WIDTH + 30, h: BOARD_HEIGHT + 12 },
  oled: { x: 692, y: 38, w: 266, h: 330 },
  uart: { x: -24, y: 252, w: 345, h: 284 },
} as const;

export function getAvailRect(m: ViewportMetrics, withCard: boolean): Rect {
  if (m.mobile) {
    const top = 134;
    const sheet = withCard ? m.cardHeight + 10 : 0;
    return {
      x: 10,
      y: top,
      w: Math.max(120, m.W - 20),
      h: Math.max(120, m.H - top - sheet - (withCard ? 6 : 26)),
    };
  }
  const cw = withCard ? m.cardWidth + 28 + 36 : 0;
  const top = withCard ? 44 : 58;
  const bottom = withCard ? 126 : 114;
  return {
    x: 48,
    y: top,
    w: Math.max(160, m.W - 96 - cw + (withCard ? 40 : 0)),
    h: Math.max(160, m.H - top - bottom),
  };
}

export function fitRect(r: Rect, a: Rect, W: number, H: number): CameraState {
  const s = Math.max(0.05, Math.min(a.w / r.w, a.h / r.h));
  const rcx = r.x + r.w / 2;
  const rcy = r.y + r.h / 2;
  const acx = a.x + a.w / 2;
  const acy = a.y + a.h / 2;
  return {
    cx: rcx - (acx - W / 2) / s,
    cy: rcy - (acy - H / 2) / s,
    ls: Math.log(s),
  };
}

export function lerpCam(a: CameraState, b: CameraState, k: number): CameraState {
  return {
    cx: a.cx + (b.cx - a.cx) * k,
    cy: a.cy + (b.cy - a.cy) * k,
    ls: a.ls + (b.ls - a.ls) * k,
  };
}

export function camTarget(p: number, m: ViewportMetrics): CameraState {
  const K0 = fitRect(CAMERA_RECTS.full, getAvailRect(m, false), m.W, m.H);
  const K1 = fitRect(CAMERA_RECTS.oled, getAvailRect(m, false), m.W, m.H);
  const K2 = fitRect(CAMERA_RECTS.uart, getAvailRect(m, true), m.W, m.H);
  const K3 = fitRect(CAMERA_RECTS.full, getAvailRect(m, true), m.W, m.H);

  if (p < 0.17) return K0;
  if (p < 0.25) return lerpCam(K0, K1, smooth(0.17, 0.25, p));
  if (p < 0.45) return K1;
  if (p < 0.53) return lerpCam(K1, K2, smooth(0.45, 0.53, p));
  if (p < 0.75) return K2;
  if (p < 0.83) return lerpCam(K2, K3, smooth(0.75, 0.83, p));
  return K3;
}

export function boardToScreen(
  x: number,
  y: number,
  cam: CameraState,
  s: number,
  W: number,
  H: number,
): [number, number] {
  return [(x - cam.cx) * s + W / 2, (y - cam.cy) * s + H / 2];
}

export function screenToBoard(
  sx: number,
  sy: number,
  cam: CameraState,
  s: number,
  W: number,
  H: number,
): [number, number] {
  return [(sx - W / 2) / s + cam.cx, (sy - H / 2) / s + cam.cy];
}

export const CACHE_MARGIN = 40;
const MAX_CACHE_DIM = 4096;

export interface StaticBoardCacheHit {
  canvas: HTMLCanvasElement;
  level: number;
  ox: number;
  oy: number;
}

export class StaticBoardCache {
  private readonly canvas: HTMLCanvasElement;
  private cacheMask: MaskKey | '' = '';
  private cacheL = 0;
  private ox = 0;
  private oy = 0;
  private lastQ = 0;
  private stableFrames = 0;

  constructor() {
    this.canvas = document.createElement('canvas');
  }

  get(q: number, maskKey: MaskKey, layout: BoardLayout): StaticBoardCacheHit | null {
    const maxQ = Math.min(
      MAX_CACHE_DIM / (BOARD_WIDTH + 2 * CACHE_MARGIN),
      MAX_CACHE_DIM / (BOARD_HEIGHT + 2 * CACHE_MARGIN),
    );
    if (q <= 0 || q > maxQ) {
      this.lastQ = q;
      this.stableFrames = 0;
      return null;
    }

    const dq = Math.abs(q - this.lastQ);
    this.lastQ = q;
    if (dq <= 0.00015) {
      this.stableFrames += 1;
    } else {
      this.stableFrames = 0;
      return null;
    }

    if (this.stableFrames < 2) {
      return null;
    }

    if (this.cacheMask !== maskKey || Math.abs(q - this.cacheL) > 0.0002) {
      const ox = Math.round(CACHE_MARGIN * q);
      const oy = Math.round(CACHE_MARGIN * q);
      this.canvas.width = ox * 2 + Math.ceil(BOARD_WIDTH * q);
      this.canvas.height = oy * 2 + Math.ceil(BOARD_HEIGHT * q);
      const c = this.canvas.getContext('2d');
      if (!c) return null;
      c.setTransform(q, 0, 0, q, ox, oy);
      drawStaticBoard(c, MASKS[maskKey], layout);
      this.cacheMask = maskKey;
      this.cacheL = q;
      this.ox = ox;
      this.oy = oy;
    }
    return { canvas: this.canvas, level: this.cacheL, ox: this.ox, oy: this.oy };
  }
}

function drawFlow(
  c: CanvasRenderingContext2D,
  paths: FlowPath[] | undefined,
  t: number,
  speed: number,
  seg: number,
  gap: number,
  color: string,
  alpha: number,
  width: number,
  dpr: number,
) {
  if (alpha < 0.01 || !paths) return;
  c.save();
  c.strokeStyle = color;
  c.globalAlpha = alpha;
  c.lineWidth = width;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.shadowColor = color;
  c.shadowBlur = 10 * dpr;
  const period = seg + gap;
  paths.forEach((p, k) => {
    const off = (t * speed + k * 37) % period;
    for (let d = off - period; d < p.len; d += period) {
      const a = Math.max(0, d);
      const b = Math.min(p.len, d + seg);
      if (b - a < 0.5) continue;
      poly(c, subPath(p, a, b));
      c.stroke();
    }
  });
  c.restore();
}

function drawLED(
  c: CanvasRenderingContext2D,
  L: { x: number; y: number; v: boolean; col: string },
  lvl: number,
) {
  const { x, y, v, col } = L;
  if (lvl <= 0.02) return;
  const R = 30 + 10 * lvl;
  const g = c.createRadialGradient(x, y, 0, x, y, R);
  g.addColorStop(0, rgba(col, 0.75 * lvl));
  g.addColorStop(0.25, rgba(col, 0.28 * lvl));
  g.addColorStop(1, rgba(col, 0));
  c.fillStyle = g;
  c.fillRect(x - R, y - R, 2 * R, 2 * R);
  c.fillStyle = rgba(col, Math.min(1, lvl * 1.2));
  if (v) c.fillRect(x - 4.7, y - 4, 9.4, 8);
  else c.fillRect(x - 4, y - 4.7, 8, 9.4);
  c.fillStyle = `rgba(255,255,255,${0.85 * lvl})`;
  c.fillRect(x - 2, y - 2, 4, 4);
}

export interface DynamicDrawState {
  t: number;
  p: number;
  s: number;
  dpr: number;
  resetT: number;
  usrMode: number;
  txLvl: number;
  rxLvl: number;
  pressedAny: boolean;
  hoverBtn: ButtonId | null;
  btnDown: Partial<Record<ButtonId, number>>;
  camCx: number;
  layout: BoardLayout;
  oledCanvas: HTMLCanvasElement;
}

export function drawDynamicBoard(c: CanvasRenderingContext2D, st: DynamicDrawState) {
  const { t, p, s, dpr, resetT, usrMode, txLvl, rxLvl, pressedAny, hoverBtn, btnDown, camCx, layout, oledCanvas } = st;
  const sr = t - resetT;
  const booting = sr < 0.35;

  // power flow on boot
  const pw = (1 - smooth(0.12, 0.2, p)) * 0.9;
  drawFlow(c, layout.flows.vbus, t, 70, 22, 60, '#7CFFB0', pw, 4, dpr);
  drawFlow(c, layout.flows.vin, t, 70, 22, 60, '#7CFFB0', pw, 3, dpr);
  drawFlow(c, layout.flows.rail, t, 80, 22, 70, '#7CFFB0', pw, 3.4, dpr);

  // OLED focus: I2C data
  const oa = smooth(0.18, 0.25, p) * (1 - smooth(0.46, 0.52, p));
  drawFlow(c, layout.flows.i2c, t, 110, 10, 26, '#CFE9FF', oa, 2, dpr);
  drawFlow(c, layout.flows.spi, t, 90, 10, 34, '#CFE9FF', oa * 0.7, 2, dpr);

  // UART phase: data stream glow
  const ua = smooth(0.46, 0.53, p) * (1 - 0.55 * smooth(0.78, 0.86, p));
  drawFlow(c, layout.flows.usb, t, 140, 14, 30, '#6FE3FF', ua, 2.2, dpr);
  drawFlow(c, layout.flows.uart, t, 120, 14, 40, '#6FE3FF', ua, 2.6, dpr);
  drawFlow(c, layout.flows.uartU3, t, 60, 6, 14, '#6FE3FF', ua, 2, dpr);

  // bus outro
  const hl = smooth(0.78, 0.85, p);
  drawFlow(c, layout.flows.fan, t, 90, 16, 70, '#FFD978', hl, 2.2, dpr);
  if (hl > 0.01) {
    c.save();
    for (let r = 0; r < 2; r++) {
      for (let i = 0; i < 18; i++) {
        const x = HDR_X(i);
        const y = HDR_Y[r];
        const w = 0.5 + 0.5 * Math.sin(t * 4 - i * 0.55 + r * 0.8);
        const a = hl * (0.25 + 0.6 * w);
        const g = c.createRadialGradient(x, y, 0, x, y, 18);
        g.addColorStop(0, `rgba(255,214,110,${a})`);
        g.addColorStop(1, 'rgba(255,214,110,0)');
        c.fillStyle = g;
        c.fillRect(x - 18, y - 18, 36, 36);
        c.fillStyle = `rgba(255,240,190,${hl * (0.4 + 0.6 * w)})`;
        c.fillRect(x - 3.6, y - 3.6, 7.2, 7.2);
      }
    }
    c.restore();
  }

  // LEDs
  drawLED(c, LEDS.PWR, 1);
  if (!booting) {
    drawLED(c, LEDS.TX, txLvl);
    drawLED(c, LEDS.RX, rxLvl);
    const u =
      usrMode === 0
        ? 0.08 + 0.92 * (0.5 - 0.5 * Math.cos(t * 2.6))
        : usrMode === 1
          ? (t * 8) % 1 < 0.5
            ? 1
            : 0
          : 1;
    drawLED(c, LEDS.USR, u);
  }

  // OLED
  c.save();
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = 'high';
  c.shadowColor = 'rgba(150,205,255,.85)';
  c.shadowBlur = Math.min(14, 3 * s * dpr);
  c.drawImage(oledCanvas, OLED_RECT.x, OLED_RECT.y, OLED_RECT.s, OLED_RECT.s);
  c.restore();

  // glass glare
  c.save();
  rr(c, 714, 66, 218, 218, 3);
  c.clip();
  const gx = 714 + (camCx - 500) * 0.08;
  const gg = c.createLinearGradient(gx, 66, gx + 218, 284);
  gg.addColorStop(0, 'rgba(255,255,255,0)');
  gg.addColorStop(0.38, 'rgba(255,255,255,0)');
  gg.addColorStop(0.46, 'rgba(255,255,255,.10)');
  gg.addColorStop(0.52, 'rgba(255,255,255,.035)');
  gg.addColorStop(0.6, 'rgba(255,255,255,0)');
  gg.addColorStop(1, 'rgba(255,255,255,.04)');
  c.fillStyle = gg;
  c.fillRect(714, 66, 218, 218);
  c.restore();

  // buttons caps
  BUTTONS.forEach((b) => {
    const downAt = btnDown[b.id];
    const dn = downAt != null && t - downAt < 0.14;
    const r = dn ? 13 : 14.5;
    const oy = dn ? 1 : 0;
    const g = c.createRadialGradient(b.x - 4, b.y - 5 + oy, 2, b.x, b.y + oy, r);
    g.addColorStop(0, dn ? '#2a2b2f' : '#45474d');
    g.addColorStop(1, dn ? '#0b0b0d' : '#16171a');
    c.beginPath();
    c.arc(b.x, b.y + oy, r, 0, 7);
    c.fillStyle = g;
    c.fill();
    c.strokeStyle = 'rgba(255,255,255,.08)';
    c.lineWidth = 1;
    c.stroke();

    const showHint = !pressedAny && b.id !== 'BOOT0' && p > 0.1;
    if (hoverBtn === b.id || showHint) {
      c.save();
      c.strokeStyle = '#FF5B1F';
      c.globalAlpha = hoverBtn === b.id ? 0.95 : 0.35 + 0.3 * Math.sin(t * 3);
      c.lineWidth = 2;
      c.setLineDash([6, 5]);
      c.lineDashOffset = -t * 20;
      c.beginPath();
      c.arc(b.x, b.y, 33, 0, 7);
      c.stroke();
      c.restore();
    }
  });

  // reset flash
  if (sr < 0.6) {
    c.save();
    rr(c, 0, 0, BOARD_WIDTH, BOARD_HEIGHT, 26);
    c.fillStyle =
      sr < 0.35
        ? `rgba(0,0,0,${0.28 * (1 - sr / 0.35)})`
        : `rgba(255,255,255,${0.22 * (1 - (sr - 0.35) / 0.25)})`;
    c.fill();
    c.restore();
  }
}

export function drawDupontWires(
  c: CanvasRenderingContext2D,
  t: number,
  cam: CameraState,
  s: number,
  W: number,
  H: number,
  mobile: boolean,
  r: number,
  cardRect: DOMRect | null,
) {
  if (r < 0.01 || !cardRect) return;
  c.save();
  c.globalAlpha = Math.min(1, r * 1.4);
  c.lineCap = 'round';
  DUPONT_WIRES.forEach((w, i) => {
    const [sx, sy] = boardToScreen(J3.x[w.pin], J3.y, cam, s, W, H);
    let ex: number;
    let ey: number;
    if (mobile) {
      ex = cardRect.left + 30 + i * 16;
      ey = cardRect.top - 12;
    } else {
      ex = cardRect.left - 12;
      ey = cardRect.top + 58 + i * 15;
    }
    const dist = Math.hypot(ex - sx, ey - sy);
    const sag = 30 + dist * 0.22 + Math.sin(t * 1.3 + i) * 4 + i * 8;
    const mxp = (sx + ex) / 2;
    const myp = Math.max(sy, ey) + sag;
    const lw = clamp(5 * s, 2.5, 6);

    c.lineWidth = lw + 3;
    c.strokeStyle = 'rgba(0,0,0,.16)';
    c.beginPath();
    c.moveTo(sx + 4, sy + 8);
    c.quadraticCurveTo(mxp + 4, myp + 14, ex + 4, ey + 8);
    c.stroke();

    c.lineWidth = lw;
    c.strokeStyle = w.col;
    c.beginPath();
    c.moveTo(sx, sy);
    c.quadraticCurveTo(mxp, myp, ex, ey);
    c.stroke();

    c.lineWidth = Math.max(1, lw * 0.28);
    c.strokeStyle = 'rgba(255,255,255,.35)';
    c.beginPath();
    c.moveTo(sx - 1, sy - 1);
    c.quadraticCurveTo(mxp - 1, myp - 1, ex - 1, ey - 1);
    c.stroke();

    const hs = Math.max(9, 24 * s);
    c.fillStyle = '#111214';
    rr(c, sx - hs / 2, sy - hs / 2, hs, hs, 2);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,.12)';
    c.fillRect(sx - hs / 2 + 1, sy - hs / 2 + 1, hs - 2, Math.max(1, hs * 0.12));
    c.fillStyle = '#C9A04A';
    c.fillRect(sx - 1.5, sy - 1.5, 3, 3);

    c.fillStyle = '#111214';
    if (mobile) rr(c, ex - 4.5, ey - 4, 9, 16, 2);
    else rr(c, ex - 4, ey - 4.5, 16, 9, 2);
    c.fill();
  });
  c.restore();
}
