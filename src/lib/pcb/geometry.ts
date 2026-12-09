import { GPIO_PINS } from '@/data/board-config';

export const HARDWARE_BOUNDS = {
  casingW: 680,
  casingH: 440,
  casingRadius: 28,
  pcbW: 632,
  pcbH: 396,
  pcbRadius: 18,
} as const;

export const MOUNTING_HOLES = [
  { id: 'MH1', x: -288, y: -170 },
  { id: 'MH2', x: 288, y: -170 },
  { id: 'MH3', x: -288, y: 170 },
  { id: 'MH4', x: 288, y: 170 },
] as const;

export const OLED_RECT = {
  frameX: 34,
  frameY: -166,
  frameW: 208,
  frameH: 200,
  screenX: 46,
  screenY: -156,
  screenW: 184,
  screenH: 184,
} as const;

export const MCU_RECT = {
  cx: -58,
  cy: -58,
  bodySize: 76,
} as const;

export const BUTTER_CAT_SILK_RECT = {
  cx: -78,
  cy: 96,
  size: 86,
} as const;

export const ENCODER_POS = {
  cx: 278,
  cy: -108,
  radius: 25,
} as const;

export interface TactSwitchSpec {
  id: 'sw1' | 'sw2' | 'sw3' | 'sw4';
  designator: 'SW1' | 'SW2' | 'SW3' | 'SW4';
  cx: number;
  cy: number;
  size: number;
  accent: string;
}

export const TACT_SWITCHES: TactSwitchSpec[] = [
  { id: 'sw1', designator: 'SW1', cx: 56, cy: 85, size: 32, accent: '#38bdf8' },
  { id: 'sw2', designator: 'SW2', cx: 114, cy: 85, size: 32, accent: '#a78bfa' },
  { id: 'sw3', designator: 'SW3', cx: 172, cy: 85, size: 32, accent: '#34d399' },
  { id: 'sw4', designator: 'SW4', cx: 230, cy: 85, size: 32, accent: '#fb7185' },
];

export const LED_POSITIONS = {
  pwr: { x: -258, y: 146, label: 'PWR' },
  usb: { x: -190, y: -22, label: 'ACT' },
  tx: { x: -12, y: 136, label: 'TX' },
  rx: { x: -12, y: 158, label: 'RX' },
  stat: { x: 12, y: -168, label: 'RUN' },
} as const;

export const UART_DEVICE_BOUNDS = {
  w: 302,
  h: 344,
  radius: 22,
} as const;

export function getUartDeviceCenter(isLandscape: boolean, slide: number): { cx: number; cy: number } {
  const hiddenOffset = (1 - slide) * 440;
  if (isLandscape) {
    return { cx: 522 + hiddenOffset, cy: 6 };
  }
  return { cx: 0, cy: -380 - hiddenOffset };
}

export function getGpioPinPosition(pinIndex: number): { x: number; y: number } {
  const spec = GPIO_PINS[pinIndex];
  return {
    x: 44 + spec.col * 21,
    y: 137 + spec.row * 21,
  };
}

export function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function easeInOutCubic(t: number): number {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export interface CameraPose {
  x: number;
  y: number;
  zoom: number;
}

export interface LayerKinematics {
  explode: number; // 0 = assembled, 1 = fully exploded
  shellOpacity: number; // fade shell smoothly away when diving deep into macro
  flipAngle: number; // 0 = front view, Math.PI = rear laser nameplate view
  screwLift: number; // 0..1 axial unscrew lift
  screwTurns: number; // radians rotated
  snapFlash: number; // 0..1 brief lock confirmation flash on reassembly
  uartSlide: number; // 0..1 external UART hardware device sliding onto workbench
}

/**
 * Computes camera pose (world center & zoom) smoothly from normalized scroll progress [0..1].
 */
export function evaluateCamera(p: number, isLandscape: boolean): CameraPose {
  const stops: Array<{ p: number; x: number; y: number; zoom: number }> = isLandscape
    ? [
        { p: 0.0, x: 0, y: 0, zoom: 1.0 },
        { p: 0.11, x: 0, y: 0, zoom: 1.02 },
        { p: 0.25, x: -12, y: -14, zoom: 0.8 },
        { p: 0.34, x: -18, y: -10, zoom: 0.92 },
        { p: 0.42, x: -64, y: 4, zoom: 2.02 },
        { p: 0.50, x: 24, y: -12, zoom: 1.88 },
        { p: 0.58, x: 132, y: -26, zoom: 1.98 },
        { p: 0.66, x: 248, y: 10, zoom: 1.34 },
        { p: 0.74, x: 318, y: 14, zoom: 1.2 },
        { p: 0.81, x: 40, y: 10, zoom: 0.96 },
        { p: 0.89, x: 0, y: 0, zoom: 1.0 },
        { p: 1.0, x: 0, y: 0, zoom: 1.04 },
      ]
    : [
        { p: 0.0, x: 0, y: 0, zoom: 1.0 },
        { p: 0.11, x: 0, y: 0, zoom: 1.02 },
        { p: 0.25, x: -8, y: -12, zoom: 0.82 },
        { p: 0.34, x: -12, y: -8, zoom: 0.92 },
        { p: 0.42, x: -58, y: 4, zoom: 1.75 },
        { p: 0.50, x: 24, y: -12, zoom: 1.65 },
        { p: 0.58, x: 132, y: -20, zoom: 1.78 },
        { p: 0.66, x: 12, y: -96, zoom: 1.1 },
        { p: 0.74, x: 0, y: -158, zoom: 0.95 },
        { p: 0.81, x: 0, y: -10, zoom: 0.94 },
        { p: 0.89, x: 0, y: 0, zoom: 1.0 },
        { p: 1.0, x: 0, y: 0, zoom: 1.04 },
      ];

  if (p <= stops[0].p) return { x: stops[0].x, y: stops[0].y, zoom: stops[0].zoom };
  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i];
    const b = stops[i + 1];
    if (p <= b.p) {
      const localT = smoothstep(a.p, b.p, p);
      return {
        x: lerp(a.x, b.x, localT),
        y: lerp(a.y, b.y, localT),
        zoom: lerp(a.zoom, b.zoom, localT),
      };
    }
  }
  const last = stops[stops.length - 1];
  return { x: last.x, y: last.y, zoom: last.zoom };
}

/**
 * Computes exploded-view layer separation, shell fade, screw torque, rear 2.5D flip, and external UART slide.
 */
export function evaluateKinematics(p: number): LayerKinematics {
  const openUp = smoothstep(0.11, 0.26, p);
  const closeDown = 1 - smoothstep(0.79, 0.89, p);
  const explode = clamp(openUp * closeDown, 0, 1);

  const fadeOutForMacro = 1 - smoothstep(0.29, 0.38, p);
  const fadeBackForReassembly = smoothstep(0.77, 0.84, p);
  const shellOpacity = clamp(Math.max(fadeOutForMacro, fadeBackForReassembly), 0, 1);

  const screwOpen = smoothstep(0.08, 0.20, p);
  const screwClose = 1 - smoothstep(0.81, 0.90, p);
  const screwLift = clamp(screwOpen * screwClose, 0, 1);
  const screwTurns = screwLift * Math.PI * 5;

  const flipProgress = easeInOutCubic((p - 0.895) / 0.08);
  const flipAngle = flipProgress * Math.PI;

  const distFromSnap = Math.abs(p - 0.89);
  const snapFlash = distFromSnap < 0.024 ? 1 - distFromSnap / 0.024 : 0;

  // External UART Analyzer slides onto workbench during UART/GPIO stage (0.57..0.82)
  const uartIn = smoothstep(0.57, 0.65, p);
  const uartOut = 1 - smoothstep(0.76, 0.83, p);
  const uartSlide = clamp(uartIn * uartOut, 0, 1);

  return {
    explode,
    shellOpacity,
    flipAngle,
    screwLift,
    screwTurns,
    snapFlash,
    uartSlide,
  };
}

/**
 * Exact vector paths from public/favicon.svg for the custom "Butter Cat" (黄油猫) badge.
 */
export const BUTTER_CAT_PATHS = {
  head: 'M20 84C18 72 18 53 24 45Q28 39 47 57C64 50 99 49 117 56Q139 41 145 47C150 53 145 72 140 84C148 101 139 117 124 124C104 134 57 136 33 126C13 118 9 101 20 84Z',
  earLeft: 'M24 70Q22 59 26 49Q32 50 39 57Q29 61 24 70Z',
  earRight: 'M126 59Q135 52 141 51Q142 58 137 70Q133 63 126 59Z',
  nose: 'M74 97Q78 94 82 97Q82 100 78 101Q74 100 74 97Z',
  mouth: 'M78 100Q77 107 70 103M78 100Q80 107 86 103',
  whiskers: 'M20 99Q29 98 36 101M22 110Q29 106 36 106M118 101Q128 99 137 101M119 106Q129 106 135 111',
  butterOuter: 'M65 31Q65 27 71 26L124 23Q130 23 130 29L124 57Q123 62 117 63L59 66Q54 66 55 60Z',
  butterInner: 'M67 32Q68 29 72 29L123 26Q127 26 126 30L120 52Q119 56 114 56L59 60Z',
  butterShine: 'M71 36Q72 32 77 32L90 31',
} as const;

let cachedPaths: Record<keyof typeof BUTTER_CAT_PATHS, Path2D> | null = null;

function getButterCatPaths(): Record<keyof typeof BUTTER_CAT_PATHS, Path2D> | null {
  if (typeof Path2D === 'undefined') return null;
  if (!cachedPaths) {
    cachedPaths = {
      head: new Path2D(BUTTER_CAT_PATHS.head),
      earLeft: new Path2D(BUTTER_CAT_PATHS.earLeft),
      earRight: new Path2D(BUTTER_CAT_PATHS.earRight),
      nose: new Path2D(BUTTER_CAT_PATHS.nose),
      mouth: new Path2D(BUTTER_CAT_PATHS.mouth),
      whiskers: new Path2D(BUTTER_CAT_PATHS.whiskers),
      butterOuter: new Path2D(BUTTER_CAT_PATHS.butterOuter),
      butterInner: new Path2D(BUTTER_CAT_PATHS.butterInner),
      butterShine: new Path2D(BUTTER_CAT_PATHS.butterShine),
    };
  }
  return cachedPaths;
}

export function drawButterCatEmblem(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  mode: 'enamel' | 'silkscreen' | 'laser',
  silkColor = '#eef3f8',
  padAccentColor = '#e9c46a'
): void {
  const paths = getButterCatPaths();
  if (!paths) return;

  const scale = size / 160;
  ctx.save();
  ctx.translate(cx - 80 * scale, cy - 80 * scale);
  ctx.scale(scale, scale);

  if (mode === 'enamel') {
    const enamelGrad = ctx.createLinearGradient(15, 35, 60, 140);
    enamelGrad.addColorStop(0, '#503b46');
    enamelGrad.addColorStop(1, '#372b35');

    const rimGrad = ctx.createLinearGradient(15, 40, 130, 140);
    rimGrad.addColorStop(0, '#fbdfd1');
    rimGrad.addColorStop(0.38, '#c18e91');
    rimGrad.addColorStop(0.7, '#ffddcb');
    rimGrad.addColorStop(1, '#cc9898');

    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    ctx.fillStyle = enamelGrad;
    ctx.strokeStyle = '#48323b';
    ctx.lineWidth = 8;
    ctx.stroke(paths.head);

    ctx.strokeStyle = rimGrad;
    ctx.lineWidth = 4.5;
    ctx.fill(paths.head);
    ctx.stroke(paths.head);

    ctx.fillStyle = '#cd969e';
    ctx.fill(paths.earLeft);
    ctx.fill(paths.earRight);

    ctx.fillStyle = '#ffe1cf';
    ctx.beginPath();
    ctx.arc(52, 94, 3.4, 0, Math.PI * 2);
    ctx.arc(104, 94, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fill(paths.nose);

    ctx.strokeStyle = '#ffe1cf';
    ctx.lineWidth = 2.5;
    ctx.stroke(paths.mouth);

    ctx.strokeStyle = '#d9a6a8';
    ctx.lineWidth = 1.8;
    ctx.stroke(paths.whiskers);

    ctx.fillStyle = '#e4ab68';
    ctx.strokeStyle = '#493640';
    ctx.lineWidth = 4;
    ctx.fill(paths.butterOuter);
    ctx.stroke(paths.butterOuter);

    ctx.fillStyle = '#ffe3ad';
    ctx.strokeStyle = '#fff1d4';
    ctx.lineWidth = 2.5;
    ctx.fill(paths.butterInner);
    ctx.stroke(paths.butterInner);

    ctx.strokeStyle = '#fff7df';
    ctx.lineWidth = 3;
    ctx.stroke(paths.butterShine);
  } else if (mode === 'silkscreen') {
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    ctx.strokeStyle = silkColor;
    ctx.lineWidth = 4.2;
    ctx.stroke(paths.head);

    ctx.fillStyle = silkColor;
    ctx.globalAlpha = 0.22;
    ctx.fill(paths.earLeft);
    ctx.fill(paths.earRight);
    ctx.globalAlpha = 1;

    ctx.fillStyle = silkColor;
    ctx.beginPath();
    ctx.arc(52, 94, 3.8, 0, Math.PI * 2);
    ctx.arc(104, 94, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fill(paths.nose);

    ctx.strokeStyle = silkColor;
    ctx.lineWidth = 2.6;
    ctx.stroke(paths.mouth);
    ctx.lineWidth = 2.0;
    ctx.stroke(paths.whiskers);

    // Pad-finish metallic highlight (ENIG Gold or HASL Silver!)
    ctx.fillStyle = padAccentColor;
    ctx.strokeStyle = silkColor;
    ctx.lineWidth = 2.5;
    ctx.fill(paths.butterInner);
    ctx.stroke(paths.butterOuter);

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.4;
    ctx.stroke(paths.butterShine);
  } else {
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = silkColor;
    ctx.lineWidth = 3.2;
    ctx.stroke(paths.head);
    ctx.fillStyle = silkColor;
    ctx.globalAlpha = 0.16;
    ctx.fill(paths.head);
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.arc(52, 94, 3.3, 0, Math.PI * 2);
    ctx.arc(104, 94, 3.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fill(paths.nose);
    ctx.lineWidth = 2.2;
    ctx.stroke(paths.mouth);
    ctx.lineWidth = 1.6;
    ctx.stroke(paths.whiskers);
    ctx.globalAlpha = 0.35;
    ctx.fill(paths.butterInner);
    ctx.globalAlpha = 0.9;
    ctx.stroke(paths.butterOuter);
    ctx.stroke(paths.butterShine);
  }

  ctx.restore();
}

export function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.arcTo(x + w, y, x + w, y + rad, rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.arcTo(x + w, y + h, x + w - rad, y + h, rad);
  ctx.lineTo(x + rad, y + h);
  ctx.arcTo(x, y + h, x, y + h - rad, rad);
  ctx.lineTo(x, y + rad);
  ctx.arcTo(x, y, x + rad, y, rad);
  ctx.closePath();
}
