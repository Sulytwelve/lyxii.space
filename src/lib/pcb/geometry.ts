import { BOARD_HEIGHT, BOARD_WIDTH, HDR_X, HOLES } from '@/data/board-config';

export type Point = readonly [number, number];

export interface Trace {
  p: Point[];
  w: number;
}

export interface FlowPath {
  pts: Point[];
  cum: number[];
  len: number;
}

export type FlowMap = Record<string, FlowPath[]>;
export type Via = readonly [number, number, number];

export interface BoardLayout {
  traces: Trace[];
  vias: Via[];
  flows: FlowMap;
}

export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

export const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

export function rr(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  if (typeof c.roundRect === 'function') {
    c.roundRect(x, y, w, h, r);
  } else {
    const rad = Math.min(r, w / 2, h / 2);
    c.moveTo(x + rad, y);
    c.arcTo(x + w, y, x + w, y + h, rad);
    c.arcTo(x + w, y + h, x, y + h, rad);
    c.arcTo(x, y + h, x, y, rad);
    c.arcTo(x, y, x + w, y, rad);
    c.closePath();
  }
}

export function hex2rgb(h: string): [number, number, number] {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgba(h: string, a: number): string {
  const [r, g, b] = hex2rgb(h);
  return `rgba(${r},${g},${b},${a})`;
}

export function chamfer(pts: Point[], k = 5): Point[] {
  if (pts.length < 3) return pts.slice();
  const out: Point[] = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i - 1];
    const [bx, by] = pts[i];
    const [cx, cy] = pts[i + 1];
    const d1 = Math.hypot(bx - ax, by - ay);
    const d2 = Math.hypot(cx - bx, cy - by);
    const q = Math.min(k, d1 / 2, d2 / 2);
    if (q < 0.01) {
      out.push([bx, by]);
      continue;
    }
    out.push(
      [bx - ((bx - ax) / d1) * q, by - ((by - ay) / d1) * q],
      [bx + ((cx - bx) / d2) * q, by + ((cy - by) / d2) * q],
    );
  }
  out.push(pts[pts.length - 1]);
  return out;
}

export function mkPath(pts: Point[]): FlowPath {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) {
    cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  }
  return { pts, cum, len: cum[cum.length - 1] };
}

export function subPath(p: FlowPath, a: number, b: number): Point[] {
  const out: Point[] = [];
  const { pts, cum } = p;
  const at = (d: number): [number, number, number] => {
    let i = 1;
    while (i < cum.length - 1 && cum[i] < d) i++;
    const seg = cum[i] - cum[i - 1] || 1;
    const t = (d - cum[i - 1]) / seg;
    return [
      pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t,
      pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t,
      i,
    ];
  };
  const s = at(a);
  const e = at(b);
  out.push([s[0], s[1]]);
  for (let i = s[2]; i < e[2]; i++) out.push(pts[i]);
  out.push([e[0], e[1]]);
  return out;
}

export function poly(c: CanvasRenderingContext2D, pts: Point[]) {
  if (pts.length === 0) return;
  c.beginPath();
  c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
}

const pinL = (i: number): Point => [445, 277.5 + 7 * i];
const pinB = (i: number): Point => [467.5 + 7 * i, 405];
const pinR = (i: number): Point => [595, 382.5 - 7 * i];
const pinT = (i: number): Point => [572.5 - 7 * i, 255];

export function buildBoardLayout(): BoardLayout {
  const traces: Trace[] = [];
  const vias: Via[] = [];
  const flows: FlowMap = {};

  const tr = (pts: Point[], w = 2.4, name: string | null = null, k = 5) => {
    const p = k ? chamfer(pts, k) : pts;
    traces.push({ p, w });
    if (name) (flows[name] = flows[name] || []).push(mkPath(p));
  };
  const via = (x: number, y: number, r = 3.4) => vias.push([x, y, r]);

  // --- USB-C J1 ---
  tr([[84, 288], [92, 288], [92, 108], [98, 100]], 7, 'vbus', 6);
  tr([[84, 304], [103, 304], [111, 296], [111, 262]], 2.4);
  tr([[84, 360], [103, 360], [111, 368], [111, 398]], 2.4);
  tr([[125, 262], [138, 262]], 2.4);
  via(140, 262);
  tr([[125, 398], [138, 398]], 2.4);
  via(140, 398);
  tr([[84, 296], [74, 296]], 2.4, null, 0);
  tr([[84, 368], [74, 368]], 2.4, null, 0);

  // diff pair J1 -> U2 (serpentine on D+)
  tr(
    [
      [84, 320], [96, 320], [99, 317], [102, 317], [102, 312], [107, 312],
      [107, 317], [112, 317], [112, 312], [117, 312], [117, 317], [126, 317],
    ],
    2.2,
    'usb',
    1.4,
  );
  tr([[84, 336], [96, 336], [99, 339], [126, 339]], 2.2, 'usb', 2);

  // U2 -> U3
  tr(
    [
      [158, 317], [175, 317], [181, 323.5], [186, 323.5], [186, 318], [191, 318],
      [191, 323.5], [196, 323.5], [196, 318], [201, 318], [201, 323.5], [214, 323.5],
    ],
    2.2,
    'usb',
    1.4,
  );
  tr([[158, 339], [175, 339], [178, 336.5], [214, 336.5]], 2.2, 'usb', 2);
  tr([[158, 328], [166, 328]], 2.2);
  via(169, 328);
  tr([[126, 328], [119, 328]], 2.2);
  via(116, 328);

  // U3 stubs
  for (let i = 0; i < 8; i++) {
    const y = 284.5 + 13 * i;
    if (i !== 3 && i !== 4) {
      tr([[214, y], [200, y]], 2, null, 0);
      via(197, y);
    }
    tr([[276, y], [288, y]], 2, i === 2 || i === 3 ? 'uartU3' : null, 0);
    via(291, y);
  }

  // --- power ---
  tr([[126, 100], [140, 100], [150, 110], [150, 150], [214, 150], [220, 144], [220, 136]], 5, 'vin', 6);
  tr([[180, 136], [180, 141]], 3, null, 0);
  via(180, 143, 3.6);
  tr([[224, 79], [460, 79], [470, 89], [470, 96]], 6, 'rail', 6);
  via(470, 99, 3.8);
  via(482, 92, 3.8);
  via(458, 92, 3.8);
  tr([[294, 110], [300, 104], [300, 79]], 3);
  tr([[412.5, 97], [412.5, 82]], 2.4, null, 0);
  tr([[122, 200], [143, 200]], 2.2, null, 0);
  tr([[157, 200], [168, 200]], 2.2, null, 0);
  via(171, 200);
  tr([[58, 101], [58, 92], [86, 92]], 2.4);
  tr([[58, 159], [58, 168], [86, 168]], 2.4);
  via(250, 140);
  via(320, 140);
  via(150, 170);

  // --- U5 SPI flash fan-in from U1 top ---
  (
    [
      [15, 367.5, 235],
      [14, 382.5, 228],
      [13, 397.5, 221],
      [12, 412.5, 214],
    ] as const
  ).forEach(([i, tx, y]) => {
    const [px, py] = pinT(i);
    tr([[px, py], [px, y], [tx, y], [tx, 161]], 2.2, 'spi');
  });
  for (let i = 0; i < 4; i++) {
    tr([[367.5 + 15 * i, 97], [367.5 + 15 * i, 90]], 2, null, 0);
  }

  // --- crystals ---
  tr([[333, 225], [345, 225], [365, 245], [408, 245], [440.5, 277.5], [445, 277.5]], 2.2);
  tr([[267, 225], [256, 225]], 2.2, null, 0);
  via(253, 225);
  tr([[282, 247], [282, 240], [300, 240], [300, 238]], 2, null, 0);
  tr([[628, 215], [590, 215], [572.5, 232.5], [572.5, 255]], 2.2);
  tr([[672, 215], [684, 215]], 2.2, null, 0);
  via(687, 215);
  tr([[565.5, 255], [565.5, 240]], 2, null, 0);
  via(565.5, 237);

  // --- U1 top stubs ---
  for (let i = 2; i <= 11; i++) {
    const [x] = pinT(i);
    const up = i % 2 ? 22 : 11;
    tr([[x, 255], [x, 255 - up]], 2, null, 0);
    via(x, 255 - up - 3);
  }

  // --- U1 left: PA9 / PA10 to J3 ---
  tr([[445, 347.5], [380, 347.5], [332, 395.5], [180, 395.5], [170, 405.5], [170, 480]], 2.6, 'uart', 6);
  tr([[445, 354.5], [383, 354.5], [332, 405.5], [210, 405.5], [200, 415.5], [200, 480]], 2.6, 'uart', 6);
  for (let i = 1; i <= 15; i++) {
    if (i === 10 || i === 11) continue;
    const [x, y] = pinL(i);
    const vx = i % 2 ? 423 : 433;
    tr([[x, y], [vx + 3, y]], 2, null, 0);
    via(vx, y);
  }
  tr([[140, 480], [140, 505], [128, 517]], 3, null, 4);
  via(126, 519, 3.6);
  tr([[110, 480], [110, 465], [100, 455]], 3, null, 4);
  tr([[102, 425], [118, 425]], 2, null, 0);
  via(121, 425);
  tr([[102, 447], [118, 447]], 2, null, 0);
  via(121, 447);

  // --- bottom fan-out to extension bus ---
  for (let i = 0; i < 16; i++) {
    const [px] = pinB(i);
    const tx = HDR_X(i + 1);
    const left = tx < px;
    const y1 = left ? 425 + i * 7 : 425 + (15 - i) * 7;
    tr([[px, 405], [px, y1], [tx, y1], [tx, 586]], 2.2, 'fan');
  }
  tr([[HDR_X(0), 586], [HDR_X(0), 560]], 3, null, 0);
  via(HDR_X(0), 556, 3.8);
  tr([[HDR_X(17), 586], [HDR_X(17), 560]], 2.2, null, 0);
  via(HDR_X(17), 556);

  // --- right side: I2C to OLED, USR LED ---
  tr([[595, 277.5], [660, 277.5], [680, 297.5], [680, 360], [795, 360], [800, 355], [800, 352]], 2.2, 'i2c');
  tr([[595, 284.5], [655, 284.5], [672, 301.5], [672, 368], [810, 368], [818, 360], [818, 352]], 2.2, 'i2c');
  tr([[595, 382.5], [720, 382.5], [735, 397.5], [735, 446]], 2.2, 'usr');
  tr([[745, 349], [745, 360]], 2, null, 0);
  tr([[760, 349], [760, 352]], 2, null, 0);
  via(760, 354);
  for (let i = 1; i <= 13; i++) {
    const [x, y] = pinR(i);
    const vx = i % 2 ? 622 : 610;
    tr([[x, y], [vx - 3, y]], 2, null, 0);
    via(vx, y);
  }

  // --- buttons ---
  [
    { x: 790, y: 455 },
    { x: 885, y: 455 },
    { x: 790, y: 545 },
    { x: 885, y: 545 },
  ].forEach((b) => {
    tr([[b.x - 31, b.y + 20], [b.x - 31, b.y + 30], [b.x - 38, b.y + 37]], 2.2, null, 3);
    via(b.x - 40, b.y + 39);
    tr([[b.x + 31, b.y - 20], [b.x + 31, b.y - 30]], 2.2, null, 0);
    via(b.x + 31, b.y - 33);
  });

  // --- OLED FPC / misc vias ---
  (
    [
      [700, 420], [712, 420], [700, 432], [712, 432],
      [930, 360], [945, 372], [330, 520], [360, 540],
    ] as const
  ).forEach(([x, y]) => via(x, y));

  // --- edge stitching ---
  const ok = (x: number, y: number) =>
    !HOLES.some(([hx, hy]) => Math.hypot(hx - x, hy - y) < 44) &&
    !(x < 90 && y > 250 && y < 410);
  for (let x = 44; x <= BOARD_WIDTH - 44; x += 22) {
    if (ok(x, 12)) via(x, 12, 3);
    if (ok(x, BOARD_HEIGHT - 12)) via(x, BOARD_HEIGHT - 12, 3);
  }
  for (let y = 44; y <= BOARD_HEIGHT - 44; y += 22) {
    if (ok(12, y)) via(12, y, 3);
    if (ok(BOARD_WIDTH - 12, y)) via(BOARD_WIDTH - 12, y, 3);
  }

  return { traces, vias, flows };
}
