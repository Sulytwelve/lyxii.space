import {
  BOARD_HEIGHT,
  BOARD_WIDTH,
  BUTTONS,
  CAT_SILK_SVG_PATH,
  HDR_BOT,
  HDR_TOP,
  HDR_X,
  HDR_Y,
  HOLES,
  J3,
  LEDS,
  METAL,
  OLED_RECT,
  U1,
} from '@/data/board-config';
import type { MaskPalette } from '@/data/board-config';
import { poly, rr } from './geometry';
import type { BoardLayout } from './geometry';

const MONO = 'ui-monospace,"JetBrains Mono","SF Mono",Menlo,Consolas,monospace';
const SANS = '"Helvetica Neue",Helvetica,Arial,"PingFang SC","Noto Sans CJK SC",sans-serif';

interface ButterCatPaths {
  head: Path2D;
  earLeft: Path2D;
  earRight: Path2D;
  nose: Path2D;
  mouth: Path2D;
  whiskers: Path2D;
  butterBase: Path2D;
  butterTop: Path2D;
  butterHighlight: Path2D;
}

let cachedCatPaths: ButterCatPaths | null = null;
function getButterCatPaths(): ButterCatPaths {
  if (!cachedCatPaths) {
    cachedCatPaths = {
      head: new Path2D(CAT_SILK_SVG_PATH),
      earLeft: new Path2D('M24 70Q22 59 26 49Q32 50 39 57Q29 61 24 70Z'),
      earRight: new Path2D('M126 59Q135 52 141 51Q142 58 137 70Q133 63 126 59Z'),
      nose: new Path2D('M74 97Q78 94 82 97Q82 100 78 101Q74 100 74 97Z'),
      mouth: new Path2D('M78 100Q77 107 70 103M78 100Q80 107 86 103'),
      whiskers: new Path2D(
        'M20 99Q29 98 36 101M22 110Q29 106 36 106M118 101Q128 99 137 101M119 106Q129 106 135 111',
      ),
      butterBase: new Path2D(
        'M65 31Q65 27 71 26L124 23Q130 23 130 29L124 57Q123 62 117 63L59 66Q54 66 55 60Z',
      ),
      butterTop: new Path2D(
        'M67 32Q68 29 72 29L123 26Q127 26 126 30L120 52Q119 56 114 56L59 60Z',
      ),
      butterHighlight: new Path2D('M71 36Q72 32 77 32L90 31'),
    };
  }
  return cachedCatPaths;
}

function drawButterCatSilkscreen(c: CanvasRenderingContext2D, x: number, y: number, scale: number) {
  const cat = getButterCatPaths();
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);

  // Head bounding box in SVG space is roughly (13, 41) -> (148, 136)
  const enamel = c.createLinearGradient(13, 41, 53.5, 136);
  enamel.addColorStop(0, '#503b46');
  enamel.addColorStop(1, '#372b35');

  const rim = c.createLinearGradient(13, 41, 114.25, 136);
  rim.addColorStop(0, '#fbdfd1');
  rim.addColorStop(0.38, '#c18e91');
  rim.addColorStop(0.7, '#ffddcb');
  rim.addColorStop(1, '#cc9898');

  c.lineJoin = 'round';

  // Outer enamel contour
  c.fillStyle = enamel;
  c.fill(cat.head);
  c.strokeStyle = '#48323b';
  c.lineWidth = 8;
  c.stroke(cat.head);

  // Inner metallic rim
  c.fillStyle = enamel;
  c.fill(cat.head);
  c.strokeStyle = rim;
  c.lineWidth = 4.5;
  c.stroke(cat.head);

  // Inner ears
  c.fillStyle = '#cd969e';
  c.fill(cat.earLeft);
  c.fill(cat.earRight);

  // Eyes and nose
  c.fillStyle = '#ffe1cf';
  c.beginPath();
  c.arc(52, 94, 3.4, 0, Math.PI * 2);
  c.arc(104, 94, 3.4, 0, Math.PI * 2);
  c.fill();
  c.fill(cat.nose);

  // Mouth & whiskers
  c.lineCap = 'round';
  c.strokeStyle = '#ffe1cf';
  c.lineWidth = 2.5;
  c.stroke(cat.mouth);

  c.strokeStyle = '#d9a6a8';
  c.lineWidth = 1.8;
  c.stroke(cat.whiskers);

  // Golden butter pat
  c.fillStyle = '#e4ab68';
  c.fill(cat.butterBase);
  c.strokeStyle = '#493640';
  c.lineWidth = 4;
  c.stroke(cat.butterBase);

  c.fillStyle = '#ffe3ad';
  c.fill(cat.butterTop);
  c.strokeStyle = '#fff1d4';
  c.lineWidth = 2.5;
  c.stroke(cat.butterTop);

  c.strokeStyle = '#fff7df';
  c.lineWidth = 3;
  c.stroke(cat.butterHighlight);

  c.restore();
}

function makePadFill(c: CanvasRenderingContext2D, P: MaskPalette): CanvasGradient {
  const [lo, mid, hi] = METAL[P.pad];
  const g = c.createLinearGradient(0, 0, BOARD_WIDTH, BOARD_HEIGHT * 0.6);
  for (let i = 0; i <= 10; i++) {
    g.addColorStop(i / 10, i % 4 === 1 ? hi : i % 4 === 3 ? lo : mid);
  }
  return g;
}

function pad(
  c: CanvasRenderingContext2D,
  padFill: CanvasGradient | string,
  cx: number,
  cy: number,
  w: number,
  h: number,
  r = 0.8,
) {
  c.fillStyle = padFill;
  rr(c, cx - w / 2, cy - h / 2, w, h, r);
  c.fill();
}

function silk(
  c: CanvasRenderingContext2D,
  P: MaskPalette,
  s: string,
  x: number,
  y: number,
  size = 7,
  align: CanvasTextAlign = 'center',
  rot = 0,
  weight = 700,
  font = SANS,
) {
  c.save();
  c.translate(x, y);
  if (rot) c.rotate(rot);
  c.fillStyle = P.silk;
  c.font = `${weight} ${size}px ${font}`;
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.fillText(s, 0, 0);
  c.restore();
}

function mark(
  c: CanvasRenderingContext2D,
  s: string,
  x: number,
  y: number,
  size: number,
  weight = 600,
  col = 'rgba(206,209,215,.6)',
  align: CanvasTextAlign = 'center',
) {
  c.fillStyle = col;
  c.font = `${weight} ${size}px ${MONO}`;
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.fillText(s, x, y);
}

function chipBody(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r = 2) {
  const g = c.createLinearGradient(x, y, x + w * 0.6, y + h);
  g.addColorStop(0, '#2C2E33');
  g.addColorStop(1, '#141518');
  rr(c, x, y, w, h, r);
  c.fillStyle = g;
  c.fill();
  c.strokeStyle = 'rgba(255,255,255,.07)';
  c.lineWidth = 0.8;
  c.stroke();
}

function metalGrad(c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number) {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, '#8F969E');
  g.addColorStop(0.22, '#EEF1F4');
  g.addColorStop(0.5, '#B4BAC1');
  g.addColorStop(0.72, '#F4F6F8');
  g.addColorStop(1, '#868D95');
  return g;
}

function lead(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  c.fillStyle = '#C3C8CE';
  c.fillRect(x - w / 2, y - h / 2, w, h);
  c.fillStyle = 'rgba(255,255,255,.5)';
  c.fillRect(x - w / 2, y - h / 2, w, h * 0.35);
}

function rc(
  c: CanvasRenderingContext2D,
  P: MaskPalette,
  padFill: CanvasGradient | string,
  x: number,
  y: number,
  vert: boolean,
  kind: 'R' | 'C' | 'LED',
  size: '0402' | '0603' = '0603',
  label?: string,
  lx = 0,
  ly = 0,
  lsize = 6,
) {
  const L = size === '0402' ? 12 : 19;
  const Wd = size === '0402' ? 6.2 : 9.5;
  const pl = L * 0.3;
  c.save();
  c.translate(x, y);
  if (vert) c.rotate(Math.PI / 2);
  pad(c, padFill, -L / 2 + pl / 2, 0, pl + 1.5, Wd + 1.5, 0.6);
  pad(c, padFill, L / 2 - pl / 2, 0, pl + 1.5, Wd + 1.5, 0.6);
  c.fillStyle = '#C9CDD2';
  c.fillRect(-L / 2, -Wd / 2, pl, Wd);
  c.fillRect(L / 2 - pl, -Wd / 2, pl, Wd);
  if (kind === 'R') {
    c.fillStyle = '#1C1D20';
    c.fillRect(-L / 2 + pl, -Wd / 2, L - 2 * pl, Wd);
  } else if (kind === 'C') {
    const g = c.createLinearGradient(0, -Wd / 2, 0, Wd / 2);
    g.addColorStop(0, '#C9A06A');
    g.addColorStop(1, '#94703F');
    c.fillStyle = g;
    c.fillRect(-L / 2 + pl, -Wd / 2, L - 2 * pl, Wd);
  } else {
    c.fillStyle = '#EEEFE8';
    c.fillRect(-L / 2 + pl, -Wd / 2, L - 2 * pl, Wd);
    c.fillStyle = 'rgba(40,160,90,.55)';
    c.fillRect(L / 2 - pl - 2, -Wd / 2, 1.6, Wd);
  }
  c.restore();
  if (label) silk(c, P, label, x + lx, y + ly, lsize, 'center', 0, 700);
}

function drawTypeC(c: CanvasRenderingContext2D, P: MaskPalette, padFill: CanvasGradient | string) {
  const x = -14;
  const y = 278;
  const w = 86;
  const h = 104;
  pad(c, padFill, 14, 271, 16, 10);
  pad(c, padFill, 14, 389, 16, 10);
  pad(c, padFill, 56, 271, 16, 10);
  pad(c, padFill, 56, 389, 16, 10);
  for (let i = 0; i < 12; i++) pad(c, padFill, 78, 288 + i * 8, 12, 4.6, 0.5);

  c.save();
  c.shadowColor = 'rgba(0,0,0,.35)';
  c.shadowBlur = 6;
  c.shadowOffsetY = 2;
  rr(c, x, y, w, h, 9);
  c.fillStyle = metalGrad(c, 0, y, 0, y + h);
  c.fill();
  c.restore();

  c.strokeStyle = 'rgba(0,0,0,.35)';
  c.lineWidth = 0.8;
  rr(c, x, y, w, h, 9);
  c.stroke();

  c.fillStyle = 'rgba(0,0,0,.14)';
  c.fillRect(x + w - 16, y + 6, 1.2, h - 12);
  rr(c, x + 22, y + 9, 30, 7, 2);
  c.fill();
  rr(c, x + 22, y + h - 16, 30, 7, 2);
  c.fill();

  c.fillStyle = 'rgba(255,255,255,.55)';
  c.fillRect(x + 4, y + 3, w - 22, 1.2);
  c.fillStyle = 'rgba(255,255,255,.32)';
  c.fillRect(x + 2.2, y + 8, 1, h - 16);

  silk(c, P, 'J1', 34, 256, 8);
  silk(c, P, 'USB-C', 30, 400, 6.5, 'center', 0, 600);
}

function drawLQFP(c: CanvasRenderingContext2D, padFill: CanvasGradient | string) {
  const { cx, cy } = U1;
  for (let i = 0; i < 16; i++) {
    const a = -52.5 + 7 * i;
    pad(c, padFill, 449.5, cy + a, 13, 4.2, 0.5);
    pad(c, padFill, 590.5, cy - a, 13, 4.2, 0.5);
    pad(c, padFill, cx + a, 400.5, 4.2, 13, 0.5);
    pad(c, padFill, cx - a, 259.5, 4.2, 13, 0.5);
  }
  for (let i = 0; i < 16; i++) {
    const a = -52.5 + 7 * i;
    lead(c, 450.5, cy + a, 9, 2.6);
    lead(c, 589.5, cy - a, 9, 2.6);
    c.fillStyle = '#C3C8CE';
    c.fillRect(cx + a - 1.3, 395, 2.6, 9);
    c.fillRect(cx - a - 1.3, 256, 2.6, 9);
  }
  c.save();
  c.shadowColor = 'rgba(0,0,0,.45)';
  c.shadowBlur = 8;
  c.shadowOffsetY = 3;
  chipBody(c, 455, 265, 130, 130, 4);
  c.restore();

  chipBody(c, 455, 265, 130, 130, 4);
  rr(c, 461, 271, 118, 118, 3);
  c.strokeStyle = 'rgba(255,255,255,.035)';
  c.stroke();
  c.beginPath();
  c.arc(470, 280, 4.2, 0, 7);
  c.fillStyle = '#0D0E10';
  c.fill();
  c.beginPath();
  c.arc(566, 376, 7, 0, 7);
  c.fillStyle = 'rgba(0,0,0,.25)';
  c.fill();

  mark(c, 'SULY-MCU32', cx, cy - 12, 12.5, 800, 'rgba(214,217,222,.78)');
  mark(c, 'ARM® CORTEX®-M · LQFP64', cx, cy + 6, 6, 600);
  mark(c, '2611 · LYX · REV3', cx, cy + 18, 6, 600);
  mark(c, '◆ lyxii', cx, cy + 36, 6.5, 700, 'rgba(206,209,215,.45)');
}

function drawSOP(
  c: CanvasRenderingContext2D,
  padFill: CanvasGradient | string,
  cx: number,
  cy: number,
  bw: number,
  bh: number,
  n: number,
  pitch: number,
  vertical: boolean,
  txt1: string,
  txt2: string,
) {
  const span = (n - 1) * pitch;
  for (let i = 0; i < n; i++) {
    const o = -span / 2 + i * pitch;
    if (vertical) {
      pad(c, padFill, cx - bw / 2 - 6, cy + o, 13, 6, 0.6);
      pad(c, padFill, cx + bw / 2 + 6, cy + o, 13, 6, 0.6);
    } else {
      pad(c, padFill, cx + o, cy - bh / 2 - 6, 6, 13, 0.6);
      pad(c, padFill, cx + o, cy + bh / 2 + 6, 6, 13, 0.6);
    }
  }
  for (let i = 0; i < n; i++) {
    const o = -span / 2 + i * pitch;
    if (vertical) {
      lead(c, cx - bw / 2 - 4.5, cy + o, 9, 3.4);
      lead(c, cx + bw / 2 + 4.5, cy + o, 9, 3.4);
    } else {
      c.fillStyle = '#C3C8CE';
      c.fillRect(cx + o - 1.7, cy - bh / 2 - 9, 3.4, 9);
      c.fillRect(cx + o - 1.7, cy + bh / 2, 3.4, 9);
    }
  }
  chipBody(c, cx - bw / 2, cy - bh / 2, bw, bh, 2);
  c.beginPath();
  c.arc(cx - bw / 2 + 6, cy - bh / 2 + 6, 2.4, 0, 7);
  c.fillStyle = '#0B0C0E';
  c.fill();
  if (vertical) {
    c.save();
    c.translate(cx, cy);
    c.rotate(-Math.PI / 2);
    mark(c, txt1, 0, -5, 8, 700, 'rgba(214,217,222,.75)');
    if (txt2) mark(c, txt2, 0, 7, 5.5);
    c.restore();
  } else {
    mark(c, txt1, cx, cy - 5, 7.5, 700, 'rgba(214,217,222,.75)');
    if (txt2) mark(c, txt2, cx, cy + 7, 5.5);
  }
}

function drawPower(c: CanvasRenderingContext2D, P: MaskPalette, padFill: CanvasGradient | string) {
  pad(c, padFill, 98, 100, 10, 16);
  pad(c, padFill, 126, 100, 10, 16);
  rr(c, 101, 90, 22, 20, 3);
  c.fillStyle = '#2F3134';
  c.fill();
  mark(c, '4R7', 112, 100, 6.5, 700, 'rgba(220,220,220,.6)');
  silk(c, P, 'L1', 112, 80, 6.5);

  pad(c, padFill, 200, 79, 50, 14, 1);
  [180, 200, 220].forEach((x) => pad(c, padFill, x, 130, 10, 14, 1));
  c.fillStyle = '#C3C8CE';
  c.fillRect(178, 74, 44, 13);
  [180, 200, 220].forEach((x) => c.fillRect(x - 3, 121, 6, 11));
  chipBody(c, 168, 87, 64, 34, 2);
  mark(c, 'AMS1117', 200, 99, 8, 700, 'rgba(214,217,222,.78)');
  mark(c, '3.3 · 2611', 200, 111, 5.5);
  silk(c, P, 'U4', 158, 66, 6.5);

  pad(c, padFill, 252, 110, 12, 16);
  pad(c, padFill, 288, 110, 12, 16);
  const g = c.createLinearGradient(0, 98, 0, 122);
  g.addColorStop(0, '#F1B83A');
  g.addColorStop(1, '#C88D17');
  rr(c, 256, 98, 28, 24, 2);
  c.fillStyle = g;
  c.fill();
  c.fillStyle = '#7A4E10';
  c.fillRect(277, 98, 5, 24);
  mark(c, '107', 266, 110, 7, 800, 'rgba(70,40,5,.75)');
  silk(c, P, 'C1', 270, 89, 6.5);
  silk(c, P, '+', 296, 96, 8);

  rc(c, P, padFill, 255, 140, false, 'C', '0603', 'C2', 0, 11);
  rc(c, P, padFill, 290, 140, false, 'C', '0603', 'C3', 0, 11);
  rc(c, P, padFill, 182, 168, false, 'C', '0603', 'C4', 0, 11);
  rc(c, P, padFill, 58, 110, true, 'C', '0603', 'C5', -14, 0);
  rc(c, P, padFill, 58, 150, true, 'C', '0603', 'C6', -14, 0);

  rc(c, P, padFill, 115, 200, false, 'LED', '0603');
  rc(c, P, padFill, 150, 200, false, 'R', '0603', 'R11', 0, 11);
  silk(c, P, 'PWR', 115, 214, 6.5);
}

function drawHeaderRow(
  c: CanvasRenderingContext2D,
  padFill: CanvasGradient | string,
  xs: readonly number[],
  ys: readonly number[],
  housing: readonly [number, number, number, number],
) {
  rr(c, housing[0], housing[1], housing[2], housing[3], 3);
  c.fillStyle = '#16171A';
  c.fill();
  c.strokeStyle = 'rgba(255,255,255,.06)';
  c.lineWidth = 1;
  c.stroke();

  for (const y of ys) {
    for (const x of xs) {
      c.fillStyle = '#26272B';
      rr(c, x - 7, y - 7, 14, 14, 1.5);
      c.fill();
      c.fillStyle = padFill;
      c.fillRect(x - 3.6, y - 3.6, 7.2, 7.2);
      c.fillStyle = 'rgba(255,255,255,.45)';
      c.fillRect(x - 3.6, y - 3.6, 7.2, 1.6);
      c.fillStyle = 'rgba(0,0,0,.2)';
      c.fillRect(x - 3.6, y + 2, 7.2, 1.6);
    }
  }
  c.strokeStyle = 'rgba(0,0,0,.6)';
  c.lineWidth = 0.8;
  for (let i = 1; i < xs.length; i++) {
    const x = (xs[i - 1] + xs[i]) / 2;
    c.beginPath();
    c.moveTo(x, housing[1] + 2);
    c.lineTo(x, housing[1] + 6);
    c.moveTo(x, housing[1] + housing[3] - 6);
    c.lineTo(x, housing[1] + housing[3] - 2);
    c.stroke();
  }
}

function drawTact(
  c: CanvasRenderingContext2D,
  P: MaskPalette,
  padFill: CanvasGradient | string,
  x: number,
  y: number,
  label: string,
) {
  [
    [-31, -20],
    [31, -20],
    [-31, 20],
    [31, 20],
  ].forEach(([dx, dy]) => pad(c, padFill, x + dx, y + dy, 11, 8));

  c.fillStyle = '#AEB4BB';
  [
    [-27, -20],
    [27, -20],
    [-27, 20],
    [27, 20],
  ].forEach(([dx, dy]) => c.fillRect(x + dx - 3, y + dy - 2, 6, 4));

  c.save();
  c.shadowColor = 'rgba(0,0,0,.35)';
  c.shadowBlur = 6;
  c.shadowOffsetY = 2;
  rr(c, x - 26, y - 26, 52, 52, 4);
  c.fillStyle = metalGrad(c, x - 26, y - 26, x + 26, y + 26);
  c.fill();
  c.restore();

  rr(c, x - 21, y - 21, 42, 42, 3);
  c.strokeStyle = 'rgba(0,0,0,.25)';
  c.lineWidth = 1;
  c.stroke();

  c.fillStyle = 'rgba(0,0,0,.22)';
  [
    [-17, -17],
    [17, -17],
    [-17, 17],
    [17, 17],
  ].forEach(([dx, dy]) => {
    c.beginPath();
    c.arc(x + dx, y + dy, 2.2, 0, 7);
    c.fill();
  });

  c.beginPath();
  c.arc(x, y, 17.5, 0, 7);
  c.fillStyle = 'rgba(0,0,0,.35)';
  c.fill();
  silk(c, P, label, x, y + 39, 7.5, 'center', 0, 800);
}

function drawOLEDFrame(c: CanvasRenderingContext2D, P: MaskPalette, padFill: CanvasGradient | string) {
  silk(c, P, 'DISP1 · 256×256 OLED · I²C', 823, 47, 7);
  c.save();
  c.shadowColor = 'rgba(0,0,0,.45)';
  c.shadowBlur = 10;
  c.shadowOffsetY = 4;
  rr(c, 704, 56, 238, 266, 6);
  c.fillStyle = '#0C0E13';
  c.fill();
  c.restore();

  [
    [713, 65],
    [933, 65],
    [713, 313],
    [933, 313],
  ].forEach(([x, y]) => {
    c.beginPath();
    c.arc(x, y, 3.2, 0, 7);
    c.fillStyle = padFill;
    c.fill();
    c.beginPath();
    c.arc(x, y, 1.6, 0, 7);
    c.fillStyle = '#000';
    c.fill();
  });

  rr(c, 714, 66, 218, 218, 3);
  c.fillStyle = '#05070A';
  c.fill();
  c.strokeStyle = 'rgba(255,255,255,.1)';
  c.lineWidth = 1;
  c.stroke();
  c.fillStyle = '#000';
  c.fillRect(OLED_RECT.x, OLED_RECT.y, OLED_RECT.s, OLED_RECT.s);

  // FPC
  c.beginPath();
  c.moveTo(786, 284);
  c.lineTo(860, 284);
  c.lineTo(848, 334);
  c.lineTo(798, 334);
  c.closePath();
  c.fillStyle = 'rgba(205,140,40,.92)';
  c.fill();
  c.strokeStyle = 'rgba(255,222,150,.55)';
  c.lineWidth = 0.7;
  for (let i = 0; i < 12; i++) {
    const t = i / 11;
    c.beginPath();
    c.moveTo(792 + t * 62, 286);
    c.lineTo(802 + t * 42, 332);
    c.stroke();
  }
  mark(c, 'SSD1327 · FPC-30P', 823, 300, 5, 700, 'rgba(80,45,5,.7)');

  // connector
  for (let i = 0; i < 12; i++) pad(c, padFill, 786 + i * 6.2, 355, 3.2, 6, 0.4);
  rr(c, 776, 331, 94, 20, 2);
  c.fillStyle = '#E9E1CC';
  c.fill();
  rr(c, 779, 334, 88, 6, 1);
  c.fillStyle = '#2A2A2A';
  c.fill();
  silk(c, P, 'J2', 884, 341, 6.5);
  rc(c, P, padFill, 745, 343, true, 'R', '0402', 'R7', 0, -12);
  rc(c, P, padFill, 760, 343, true, 'R', '0402', 'R8', 0, -12);
}

export function drawStaticBoard(c: CanvasRenderingContext2D, P: MaskPalette, layout: BoardLayout) {
  const padFill = makePadFill(c, P);

  c.save();
  rr(c, 0, 0, BOARD_WIDTH, BOARD_HEIGHT, 26);
  c.fillStyle = P.mask;
  c.fill();
  c.clip();

  rr(c, 9, 9, BOARD_WIDTH - 18, BOARD_HEIGHT - 18, 18);
  c.fillStyle = P.pour;
  c.fill();

  // clearance around big parts
  c.fillStyle = P.mask;
  rr(c, 440, 250, 160, 160, 6);
  c.fill();
  rr(c, 700, 52, 246, 274, 8);
  c.fill();

  // traces
  c.lineJoin = 'round';
  c.lineCap = 'round';
  for (const t of layout.traces) {
    poly(c, t.p);
    c.strokeStyle = P.mask;
    c.lineWidth = t.w + 5;
    c.stroke();
  }
  for (const t of layout.traces) {
    poly(c, t.p);
    c.strokeStyle = P.trace;
    c.lineWidth = t.w;
    c.stroke();
  }

  for (const [x, y, r] of layout.vias) {
    c.beginPath();
    c.arc(x, y, r + 2.2, 0, 7);
    c.fillStyle = P.mask;
    c.fill();
    c.beginPath();
    c.arc(x, y, r, 0, 7);
    c.fillStyle = P.via;
    c.fill();
    c.beginPath();
    c.arc(x, y, r * 0.42, 0, 7);
    c.fillStyle = 'rgba(0,0,0,.42)';
    c.fill();
  }

  // mounting holes
  for (const [x, y] of HOLES) {
    c.beginPath();
    c.arc(x, y, 19, 0, 7);
    c.fillStyle = P.mask;
    c.fill();
    c.beginPath();
    c.arc(x, y, 15.5, 0, 7);
    c.fillStyle = padFill;
    c.fill();
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      c.beginPath();
      c.arc(x + Math.cos(a) * 12.5, y + Math.sin(a) * 12.5, 1.3, 0, 7);
      c.fillStyle = 'rgba(0,0,0,.35)';
      c.fill();
    }
  }

  // fiducials
  [
    [84, 40],
    [770, 625],
    [940, 392],
  ].forEach(([x, y]) => {
    c.beginPath();
    c.arc(x, y, 8, 0, 7);
    c.fillStyle = P.mask;
    c.fill();
    c.beginPath();
    c.arc(x, y, 3.6, 0, 7);
    c.fillStyle = padFill;
    c.fill();
  });

  drawPower(c, P, padFill);

  // R1 R2, U2, U3
  rc(c, P, padFill, 118, 262, false, 'R', '0603', 'R1', 0, -11);
  rc(c, P, padFill, 118, 398, false, 'R', '0603', 'R2', 0, 11);
  silk(c, P, '5K1', 150, 254, 5.5, 'left', 0, 600);
  silk(c, P, '5K1', 150, 406, 5.5, 'left', 0, 600);
  drawSOP(c, padFill, 142, 328, 18, 32, 3, 11, true, 'LC6', '');
  silk(c, P, 'U2', 142, 300, 6.5);
  silk(c, P, 'USBLC6-2SC6', 142, 357, 5, 'center', 0, 600);
  drawSOP(c, padFill, 245, 330, 44, 110, 8, 13, true, 'CH340C', 'USB→UART · 2611');
  silk(c, P, 'U3', 245, 268, 6.5);
  silk(c, P, 'D+', 108, 305, 5.5, 'center', 0, 700);
  silk(c, P, 'D−', 108, 348, 5.5, 'center', 0, 700);

  // U5 flash
  drawSOP(c, padFill, 390, 130, 54, 44, 4, 15, false, '25Q128JV', 'W25Q128 · SPI');
  silk(c, P, 'U5', 432, 130, 6.5, 'left');

  // crystals
  pad(c, padFill, 267, 225, 14, 10);
  pad(c, padFill, 333, 225, 14, 10);
  rr(c, 272, 212, 56, 26, 12);
  c.fillStyle = metalGrad(c, 0, 212, 0, 238);
  c.fill();
  c.strokeStyle = 'rgba(0,0,0,.25)';
  c.stroke();
  mark(c, '8.000M', 300, 225, 7, 800, 'rgba(60,64,70,.8)');
  silk(c, P, 'Y1', 300, 204, 6.5);
  rc(c, P, padFill, 282, 254, true, 'C', '0402', 'C23', -12, 0, 5.5);
  rc(c, P, padFill, 318, 254, true, 'C', '0402', 'C24', 12, 0, 5.5);

  pad(c, padFill, 628, 215, 10, 8);
  pad(c, padFill, 672, 215, 10, 8);
  rr(c, 632, 208, 36, 14, 7);
  c.fillStyle = metalGrad(c, 0, 208, 0, 222);
  c.fill();
  mark(c, '32.768K', 650, 215, 5, 800, 'rgba(60,64,70,.85)');
  silk(c, P, 'Y2', 650, 199, 6.5);
  rc(c, P, padFill, 628, 240, true, 'C', '0402', 'C25', -12, 0, 5.5);
  rc(c, P, padFill, 672, 240, true, 'C', '0402', 'C26', 12, 0, 5.5);

  // U1 + decoupling (C7–C22)
  drawLQFP(c, padFill);
  const caps: ReadonlyArray<readonly [number, number]> = [
    [436, 243], [451, 243], [436, 256], [451, 236],
    [600, 247], [615, 247], [600, 260], [615, 260],
    [428, 400], [444, 400], [428, 413], [444, 413],
    [598, 400], [614, 400], [598, 413], [614, 413],
  ];
  caps.forEach(([x, y]) => rc(c, P, padFill, x, y, false, 'C', '0402'));
  silk(c, P, 'C7–C10', 418, 232, 5, 'right', 0, 600);
  silk(c, P, 'C11–C14', 632, 240, 5, 'left', 0, 600);
  silk(c, P, 'C15–C18', 418, 420, 5, 'right', 0, 600);
  silk(c, P, 'C19–C22', 632, 410, 5, 'left', 0, 600);

  // RN1: R15–R24
  for (let k = 0; k < 10; k++) {
    rc(c, P, padFill, 640 + (k % 2) * 16, 312 + Math.floor(k / 2) * 13, false, 'R', '0402');
  }
  silk(c, P, 'R15–R24', 648, 372, 5, 'center', 0, 600);

  // OLED
  drawOLEDFrame(c, P, padFill);

  // USR LED + R12
  rc(c, P, padFill, 735, 455, true, 'LED', '0603');
  silk(c, P, 'USR', 735, 474, 6.5);
  rc(c, P, padFill, 735, 420, true, 'R', '0402', 'R12', -13, 0, 5.5);

  // buttons + RC debounce
  BUTTONS.forEach((b) => drawTact(c, P, padFill, b.x, b.y, b.id));
  (
    [
      [837, 440, 'R3'], [837, 470, 'C27'],
      [936, 440, 'R4'], [936, 470, 'C28'],
      [837, 530, 'R5'], [837, 560, 'C29'],
      [936, 530, 'R6'], [936, 560, 'C30'],
    ] as const
  ).forEach(([x, y, l]) =>
    rc(c, P, padFill, x, y, true, l.startsWith('R') ? 'R' : 'C', '0402', l, 0, 12, 5),
  );
  silk(c, P, 'SW1–SW4 · RC DEBOUNCE', 838, 412, 5, 'center', 0, 600);

  // UART J3 + LEDs
  drawHeaderRow(c, padFill, J3.x, [J3.y], [95, 465, 120, 30]);
  J3.names.forEach((n, i) => silk(c, P, n, J3.x[i], 507, 6.5));
  silk(c, P, 'J3 · UART1', 155, 521, 7.5, 'center', 0, 800);
  rc(c, P, padFill, LEDS.TX.x, LEDS.TX.y, false, 'LED', '0603');
  rc(c, P, padFill, LEDS.RX.x, LEDS.RX.y, false, 'LED', '0603');
  rc(c, P, padFill, 95, 425, false, 'R', '0603');
  rc(c, P, padFill, 95, 447, false, 'R', '0603');
  silk(c, P, 'TX', 38, 425, 7);
  silk(c, P, 'RX', 38, 447, 7);
  silk(c, P, 'R9 R10', 95, 412, 5, 'center', 0, 600);

  // test points
  (
    [
      ['TP1', 60, 565, '3V3'],
      ['TP2', 100, 565, 'GND'],
      ['TP3', 140, 565, 'SWO'],
    ] as const
  ).forEach(([n, x, y, s]) => {
    c.beginPath();
    c.arc(x, y, 7.5, 0, 7);
    c.fillStyle = padFill;
    c.fill();
    c.beginPath();
    c.arc(x, y, 3, 0, 7);
    c.fillStyle = 'rgba(0,0,0,.25)';
    c.fill();
    silk(c, P, n, x, y + 14, 5.5);
    silk(c, P, s, x, y - 14, 5.5, 'center', 0, 600);
  });

  // extension bus
  drawHeaderRow(
    c,
    padFill,
    HDR_TOP.map((_, i) => HDR_X(i)),
    HDR_Y,
    [200, 583, 540, 60],
  );
  HDR_TOP.forEach((n, i) => silk(c, P, n, HDR_X(i), 575, 6, 'center', 0, 700));
  HDR_BOT.forEach((n, i) => silk(c, P, n, HDR_X(i), 655, 6, 'center', 0, 700));
  silk(c, P, 'J4 · EXTENSION BUS · 2×18 · 2.54mm', 470, 668, 5.5, 'center', 0, 700);

  // titles & logo
  silk(c, P, 'LYXII-DEVKIT REV 3.0 // DESIGNED BY SULY', 470, 40, 12.5, 'center', 0, 800);
  silk(
    c,
    P,
    `4-LAYER · 1.6mm · ${P.pad === 'gold' ? 'ENIG' : 'HASL'} · ${P.name} MASK · 2026-11`,
    470,
    56,
    6,
    'center',
    0,
    600,
  );

  drawButterCatSilkscreen(c, 848, 591, 0.32);

  silk(c, P, 'lyxii.space', 935, 610, 8, 'center', 0, 800);
  silk(c, P, 'suly · 梨希', 935, 623, 6.5, 'center', 0, 600);
  silk(c, P, '⚠ ESD', 70, 600, 6, 'center', 0, 700);
  silk(c, P, '5V ⎓ 500mA', 70, 612, 5.5, 'center', 0, 600);

  // lighting
  const lg = c.createLinearGradient(0, 0, BOARD_WIDTH, BOARD_HEIGHT);
  lg.addColorStop(0, 'rgba(255,255,255,.07)');
  lg.addColorStop(0.5, 'rgba(255,255,255,0)');
  lg.addColorStop(1, 'rgba(0,0,0,.09)');
  c.fillStyle = lg;
  c.fillRect(0, 0, BOARD_WIDTH, BOARD_HEIGHT);
  c.restore();

  // drill holes through board
  c.save();
  c.globalCompositeOperation = 'destination-out';
  for (const [x, y] of HOLES) {
    c.beginPath();
    c.arc(x, y, 8.5, 0, 7);
    c.fill();
  }
  c.restore();

  for (const [x, y] of HOLES) {
    c.beginPath();
    c.arc(x, y, 8.5, 0, 7);
    c.strokeStyle = 'rgba(0,0,0,.35)';
    c.lineWidth = 1.2;
    c.stroke();
  }
  rr(c, 0.75, 0.75, BOARD_WIDTH - 1.5, BOARD_HEIGHT - 1.5, 25.5);
  c.strokeStyle = P.edge;
  c.lineWidth = 1.5;
  c.stroke();
  drawTypeC(c, P, padFill);
}
