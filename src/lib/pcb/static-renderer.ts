import {
  GPIO_PINS,
  type Language,
  type PadFinishSpec,
  type SolderMaskPalette,
  type ThemeMode,
} from '@/data/board-config';
import { TRANSLATIONS } from '@/data/i18n';
import {
  BUTTER_CAT_SILK_RECT,
  ENCODER_POS,
  HARDWARE_BOUNDS,
  MCU_RECT,
  MOUNTING_HOLES,
  OLED_RECT,
  TACT_SWITCHES,
  drawButterCatEmblem,
  drawRoundedRectPath,
  getGpioPinPosition,
} from './geometry';

export const LAYER_CANVAS_W = 680;
export const LAYER_CANVAS_H = 440;
export const LAYER_SUPERSAMPLE = 2.5;

type Point = [number, number];

interface TraceSpec {
  points: Point[];
  width: number;
  highlight?: boolean;
}

// Exact mathematical LQFP-64 U1 pin pad center helpers (i = 0..15)
const u1TopX = (i: number): number => -88 + i * 4;
const u1BotX = (i: number): number => -88 + i * 4;
const u1LeftY = (i: number): number => -88 + i * 4;
const u1RightY = (i: number): number => -88 + i * 4;
const U1_TOP_PAD_Y = -102.5;
const U1_BOT_PAD_Y = -13.5;
const U1_LEFT_PAD_X = -102.5;
const U1_RIGHT_PAD_X = -13.5;

function createLayerCanvas(): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(LAYER_CANVAS_W * LAYER_SUPERSAMPLE);
  canvas.height = Math.round(LAYER_CANVAS_H * LAYER_SUPERSAMPLE);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to create offscreen layer 2D context');
  }
  ctx.scale(LAYER_SUPERSAMPLE, LAYER_SUPERSAMPLE);
  ctx.translate(LAYER_CANVAS_W / 2, LAYER_CANVAS_H / 2);
  return { canvas, ctx };
}

function strokePolyline(
  ctx: CanvasRenderingContext2D,
  points: Point[],
  width: number,
  color: string
): void {
  if (points.length < 2) return;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    ctx.lineTo(points[i][0], points[i][1]);
  }
  ctx.stroke();
}

/**
 * Renders copper traces in two passes so every conductor sits inside an authentic
 * isolation clearance moat etched out of the surrounding copper ground pour.
 */
function renderTraceNetwork(
  ctx: CanvasRenderingContext2D,
  traces: TraceSpec[],
  palette: SolderMaskPalette
): void {
  const moatColor = palette.id === 'white' ? '#dce3ec' : palette.maskEdge;
  for (const t of traces) {
    strokePolyline(ctx, t.points, t.width + 3.0, moatColor);
  }
  for (const t of traces) {
    strokePolyline(
      ctx,
      t.points,
      t.width,
      t.highlight ? palette.traceHighlight : palette.traceColor
    );
  }
}

function drawVia(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  padFinish: PadFinishSpec,
  moatColor?: string,
  rOuter = 2.6,
  rDrill = 1.1
): void {
  if (moatColor) {
    ctx.fillStyle = moatColor;
    ctx.beginPath();
    ctx.arc(x, y, rOuter + 1.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = padFinish.padColor;
  ctx.beginPath();
  ctx.arc(x, y, rOuter, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#070a0f';
  ctx.beginPath();
  ctx.arc(x, y, rDrill, 0, Math.PI * 2);
  ctx.fill();
}

function drawTestPoint(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  label: string,
  palette: SolderMaskPalette,
  padFinish: PadFinishSpec,
  labelBelow = false
): void {
  ctx.fillStyle = padFinish.padColor;
  ctx.beginPath();
  ctx.arc(x, y, 4.0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = palette.silkscreenDim;
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.arc(x, y, 5.6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = palette.silkscreenDim;
  ctx.font = '600 4.6px ui-monospace, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, y + (labelBelow ? 9.5 : -9.5));
}

function drawCourtyardBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  title: string,
  palette: SolderMaskPalette
): void {
  ctx.save();
  ctx.strokeStyle = palette.silkscreenDim;
  ctx.globalAlpha = 0.4;
  ctx.lineWidth = 0.75;
  ctx.setLineDash([4, 3]);
  drawRoundedRectPath(ctx, x, y, w, h, 4);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 0.7;
  ctx.fillStyle = palette.silkscreenDim;
  ctx.font = '700 4.8px ui-monospace, Menlo, monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  ctx.fillText(title, x + 4, y - 2);
  ctx.restore();
}

function drawSmdPassive(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  vertical: boolean,
  kind: 'res' | 'cap' | 'diode' | 'fuse',
  palette: SolderMaskPalette,
  padFinish: PadFinishSpec,
  label?: string,
  labelSide: 'top' | 'bottom' | 'left' | 'right' = 'top',
  compact = false
): void {
  const len = compact ? 11 : 13.5;
  const wid = compact ? 6.2 : 7.8;
  const pw = vertical ? wid : len;
  const ph = vertical ? len : wid;

  ctx.save();
  ctx.translate(cx, cy);

  ctx.fillStyle = padFinish.padColor;
  const bodyColor =
    kind === 'cap'
      ? '#b3824c'
      : kind === 'fuse'
        ? '#0f766e'
        : kind === 'diode'
          ? '#151922'
          : '#1e2430';

  if (vertical) {
    ctx.fillRect(-pw / 2, -ph / 2, pw, 3.6);
    ctx.fillRect(-pw / 2, ph / 2 - 3.6, pw, 3.6);
    ctx.fillStyle = bodyColor;
    ctx.fillRect(-pw / 2 + 0.5, -ph / 2 + 2.8, pw - 1, ph - 5.6);
    if (kind === 'diode') {
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(-pw / 2 + 0.8, ph / 2 - 4.6, pw - 1.6, 1.5);
    }
  } else {
    ctx.fillRect(-pw / 2, -ph / 2, 3.6, ph);
    ctx.fillRect(pw / 2 - 3.6, -ph / 2, 3.6, ph);
    ctx.fillStyle = bodyColor;
    ctx.fillRect(-pw / 2 + 2.8, -ph / 2 + 0.5, pw - 5.6, ph - 1);
    if (kind === 'diode') {
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(pw / 2 - 4.6, -ph / 2 + 0.8, 1.5, ph - 1.6);
    }
  }

  if (label) {
    ctx.font = '600 5.0px ui-monospace, Menlo, monospace';
    ctx.fillStyle = palette.silkscreenDim;
    ctx.textBaseline = 'middle';
    if (labelSide === 'top') {
      ctx.textAlign = 'center';
      ctx.fillText(label, 0, -ph / 2 - 4.4);
    } else if (labelSide === 'bottom') {
      ctx.textAlign = 'center';
      ctx.fillText(label, 0, ph / 2 + 4.8);
    } else if (labelSide === 'left') {
      ctx.textAlign = 'right';
      ctx.fillText(label, -pw / 2 - 3, 0);
    } else {
      ctx.textAlign = 'left';
      ctx.fillText(label, pw / 2 + 3, 0);
    }
  }
  ctx.restore();
}

function drawSoic8Ic(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  designator: string,
  partLine1: string,
  partLine2: string,
  palette: SolderMaskPalette,
  padFinish: PadFinishSpec
): void {
  ctx.save();
  ctx.translate(cx, cy);

  ctx.fillStyle = padFinish.padColor;
  for (let i = -9; i <= 9; i += 6) {
    ctx.fillRect(-15, i - 1.3, 5, 2.6);
    ctx.fillRect(10, i - 1.3, 5, 2.6);
  }
  ctx.fillStyle = '#141820';
  drawRoundedRectPath(ctx, -11, -13, 22, 26, 2);
  ctx.fill();
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 0.8;
  ctx.stroke();

  ctx.fillStyle = '#94a3b8';
  ctx.beginPath();
  ctx.arc(-7, -9, 1.3, 0, Math.PI * 2);
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 4.8px ui-monospace, monospace';
  ctx.fillText(partLine1, 0, -2.5);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 4.4px ui-monospace, monospace';
  ctx.fillText(partLine2, 0, 4.5);

  ctx.fillStyle = palette.silkscreen;
  ctx.font = '700 5.8px ui-monospace, monospace';
  ctx.fillText(designator, 0, -17.5);
  ctx.restore();
}

function drawNeoPixel5050(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  designator: string,
  palette: SolderMaskPalette,
  padFinish: PadFinishSpec
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = padFinish.padColor;
  ctx.fillRect(-10, -6.5, 4, 4);
  ctx.fillRect(-10, 2.5, 4, 4);
  ctx.fillRect(6, -6.5, 4, 4);
  ctx.fillRect(6, 2.5, 4, 4);

  ctx.fillStyle = '#f8fafc';
  drawRoundedRectPath(ctx, -7, -7, 14, 14, 1.8);
  ctx.fill();
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 0.8;
  ctx.stroke();

  ctx.fillStyle = '#cbd5e1';
  ctx.beginPath();
  ctx.arc(0, 0, 4.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(-1.8, -1.8, 3.6, 3.6);

  ctx.fillStyle = palette.silkscreen;
  ctx.font = '700 5.5px ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(designator, 0, -11);
  ctx.restore();
}

/**
 * Converts orthogonal/sharp polyline bends into authentic PCB 45-degree miter chamfers,
 * clamping chamfer leg length so short segments never invert.
 */
function chamferTracePoints(points: Point[], chamfer = 5): Point[] {
  if (points.length <= 2) return points;
  const out: Point[] = [points[0]];

  for (let i = 1; i < points.length - 1; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const next = points[i + 1];

    const v1x = prev[0] - curr[0];
    const v1y = prev[1] - curr[1];
    const v2x = next[0] - curr[0];
    const v2y = next[1] - curr[1];

    const len1 = Math.hypot(v1x, v1y);
    const len2 = Math.hypot(v2x, v2y);
    if (len1 < 0.01 || len2 < 0.01) {
      out.push(curr);
      continue;
    }

    const u1x = v1x / len1;
    const u1y = v1y / len1;
    const u2x = v2x / len2;
    const u2y = v2y / len2;

    const dot = u1x * u2x + u1y * u2y;
    if (dot < -0.35) {
      out.push(curr);
      continue;
    }

    const d = Math.min(chamfer, len1 * 0.42, len2 * 0.42);
    if (d < 0.9) {
      out.push(curr);
      continue;
    }

    out.push([curr[0] + u1x * d, curr[1] + u1y * d]);
    out.push([curr[0] + u2x * d, curr[1] + u2y * d]);
  }

  out.push(points[points.length - 1]);
  return out;
}

export function buildBoardTraces(): { traces: TraceSpec[]; stitchedVias: Point[] } {
  const traces: TraceSpec[] = [];
  const stitchedVias: Point[] = [];
  const pushTrace = (
    points: Point[],
    width: number,
    highlight = false,
    chamfer = 5
  ): void => {
    traces.push({ points: chamferTracePoints(points, chamfer), width, highlight });
  };

  // 1. Dedicated U1 Decoupling Capacitors (C1..C6 locked strictly to pin pairs + GND vias)
  // Top C1 (-78, -120) -> pins 2,3 (-80,-76)
  pushTrace([[u1TopX(2), U1_TOP_PAD_Y], [u1TopX(2), -114], [-82, -116], [-82, -120]], 1.8, true, 3);
  pushTrace([[u1TopX(3), U1_TOP_PAD_Y], [u1TopX(3), -114], [-74, -116], [-74, -120], [-74, -129]], 1.8, false, 3);
  stitchedVias.push([-74, -129]);

  // Top C2 (-30, -120) -> pins 14,15 (-32,-28)
  pushTrace([[u1TopX(14), U1_TOP_PAD_Y], [u1TopX(14), -114], [-34, -116], [-34, -120]], 1.8, true, 3);
  pushTrace([[u1TopX(15), U1_TOP_PAD_Y], [u1TopX(15), -114], [-26, -116], [-26, -120], [-26, -129]], 1.8, false, 3);
  stitchedVias.push([-26, -129]);

  // Left C3 (-118, -50) -> pins 9,10 (-52,-48) with GND via at (-124, -58) clear of U6 y=-44 bus
  pushTrace([[U1_LEFT_PAD_X, u1LeftY(9)], [-112, u1LeftY(9)], [-114, -54], [-118, -54], [-124, -58]], 1.8, false, 3);
  pushTrace([[U1_LEFT_PAD_X, u1LeftY(10)], [-112, u1LeftY(10)], [-114, -46], [-118, -46]], 1.8, true, 3);
  stitchedVias.push([-124, -58]);

  // Right C4 (-1, -50) -> pins 9,10 (-52,-48)
  pushTrace([[U1_RIGHT_PAD_X, u1RightY(9)], [-5, u1RightY(9)], [-3, -54], [-1, -54]], 1.8, true, 3);
  pushTrace([[U1_RIGHT_PAD_X, u1RightY(10)], [-5, u1RightY(10)], [-3, -46], [-1, -46], [5, -46]], 1.8, false, 3);
  stitchedVias.push([5, -46]);

  // Bottom C5 (-74, +1) -> pins 3,4 (-76,-72) with centered GND via at (-74, +8) -> 6px clear of BOTH -80 and -68!
  pushTrace([[u1BotX(3), U1_BOT_PAD_Y], [u1BotX(3), -4], [-78, -1], [-78, 1], [-74, 8]], 1.8, false, 3);
  pushTrace([[u1BotX(4), U1_BOT_PAD_Y], [u1BotX(4), -4], [-70, -1], [-70, 1]], 1.8, true, 3);
  stitchedVias.push([-74, 8]);

  // Bottom C6 (-28, +3) -> pins 14,15 (-32,-28) with GND via at [-19, 8] clear of pin 13 and C6 label
  pushTrace([[u1BotX(14), U1_BOT_PAD_Y], [u1BotX(14), 3]], 1.8, true);
  pushTrace([[u1BotX(15), U1_BOT_PAD_Y], [u1BotX(15), -3], [-24, 0], [-24, 3], [-19, 3], [-19, 8]], 1.8, false, 3);
  stitchedVias.push([-19, 8]);

  // 2. USB-C (J_USB) -> ESD (D_TVS) -> R9/R10 -> UART Bridge (U2: -204, +1) -> MCU U1
  pushTrace([[-274, -2.5], [-260, -2.5]], 1.8, true);
  pushTrace([[-274, 4], [-260, 4]], 1.8, true);
  pushTrace([[-248, -2.5], [-219, -2.5]], 1.8, true);
  pushTrace([[-248, 4], [-219, 4]], 1.8, true);

  // J_USB VBUS -> F1 polyfuse -> via to inner power plane; CC1 -> GND via
  pushTrace([[-274, -14], [-266, -14], [-258, -28]], 2.4, true);
  pushTrace([[-250, -28], [-236, -28]], 2.4, true);
  stitchedVias.push([-236, -28]);
  pushTrace([[-274, 14], [-264, 24], [-251, 24]], 1.8);
  stitchedVias.push([-251, 24]);

  // U2 CH343P (-204, +1) ACT LED & TXD/RXD routed cleanly between U6 and U7 to U1Left(15) & U1Bot(0)
  pushTrace([[-194, -12], [-194, -22]], 1.5, false, 4);
  pushTrace([[-186, -22], [-179, -22]], 1.5);
  stitchedVias.push([-179, -22]);
  pushTrace([[-189, -1.5], [-126, -1.5], [-114, -13.5], [-114, -28], [U1_LEFT_PAD_X, u1LeftY(15)]], 1.7, true, 5);
  pushTrace([[-189, 5], [-94, 5], [-88, -1], [u1BotX(0), U1_BOT_PAD_Y]], 1.7, true, 5);

  // 3. PMIC / Power Stage: J_BAT -> D1 -> L1 -> U3 -> C_BLK1/C_BLK2 -> PWR LED & 3V3 Rail Via
  pushTrace([[-260, 97.5], [-240, 97.5], [-240, 56.5], [-218, 56.5]], 2.5, true, 6);
  pushTrace([[-218, 67.5], [-218, 76], [-234, 76], [-234, 92]], 2.8, true, 5);
  pushTrace([[-202, 102], [-179, 102]], 3.0, true);
  pushTrace([[-157, 98], [-144, 98]], 1.6);
  pushTrace([[-144, 88.5], [-144, 83]], 1.6);
  pushTrace([[-157, 107], [-144, 107], [-144, 111]], 1.6, false, 3);
  pushTrace([[-144, 121.5], [-144, 127]], 1.6);
  stitchedVias.push([-144, 83], [-144, 127]);

  // Separate bottom output pins on U3 -> no T-junction break
  pushTrace([[-170, 113], [-170, 134], [-222, 134], [-222, 147]], 2.6, true, 6);
  pushTrace([[-163, 113], [-163, 134], [-146, 134]], 2.4, true, 5);
  stitchedVias.push([-146, 134]);
  pushTrace([[-201, 152], [-181, 152]], 2.4, true);
  pushTrace([[-170, 152], [-160, 152], [-160, 162]], 2.0, false, 4);
  stitchedVias.push([-160, 162]);
  pushTrace([[-222, 152], [-230.5, 152], [-236.5, 146]], 1.7, true);
  pushTrace([[-247.5, 146], [-253.5, 146]], 1.7, false, 4);
  pushTrace([[-262.5, 146], [-268, 146], [-268, 156]], 1.7, false, 4);
  stitchedVias.push([-268, 156]);

  // 4. 25MHz HSE Crystal Y1 (-154, -112) flanked by C11/C12 -> U1Left(0, 1)
  pushTrace([[-172, -117.5], [-172, -124]], 1.5);
  pushTrace([[-136, -117.5], [-136, -124]], 1.5);
  stitchedVias.push([-172, -124], [-136, -124]);
  pushTrace([[-172, -106.5], [-164, -106.5], [-164, -95], [-128, -95], [-117, u1LeftY(1)], [U1_LEFT_PAD_X, u1LeftY(1)]], 1.7, true, 5);
  pushTrace([[-136, -106.5], [-144, -106.5]], 1.7, true);
  pushTrace([[-144, -104], [-126, -104], [-109, u1LeftY(0)], [U1_LEFT_PAD_X, u1LeftY(0)]], 1.7, true, 5);

  // 5. QSPI Flash U5 (-234, -64) 4 Data/CLK Lanes -> U1Left(3..6)
  for (let i = 0; i < 4; i++) {
    const padY = -73 + i * 6;
    const targetY = u1LeftY(3 + i); // -76, -72, -68, -64
    pushTrace(
      [
        [-220, padY],
        [-196, padY],
        [-186, targetY],
        [U1_LEFT_PAD_X, targetY],
      ],
      1.5,
      i < 2,
      5
    );
  }
  pushTrace([[-248, -73], [-264, -73]], 1.5);
  pushTrace([[-264, -83.5], [-264, -91]], 1.5);
  stitchedVias.push([-264, -91]);

  // 6. 6-Axis IMU U6 (-148, -38) 4 SPI Lanes arrow-straight -> U1Left(11..14)
  for (let i = 0; i < 4; i++) {
    const y = u1LeftY(11 + i); // -44, -40, -36, -32
    pushTrace([[-138.5, y], [U1_LEFT_PAD_X, y]], 1.5);
  }
  pushTrace([[-157, -42], [-164, -42]], 1.5);
  pushTrace([[-164, -32.5], [-164, -26]], 1.5);
  stitchedVias.push([-164, -26]);

  // 7. 24C256 EEPROM U7 (-150, +36) I2C -> U1Bot(1, 2)
  pushTrace([[-136, 27], [-102, 27], [-84, 9], [u1BotX(1), U1_BOT_PAD_Y]], 1.55, false, 5);
  pushTrace([[-136, 33], [-98, 33], [-80, 15], [u1BotX(2), U1_BOT_PAD_Y]], 1.55, false, 5);
  pushTrace([[-164, 27], [-170, 27]], 1.45);
  pushTrace([[-164, 45], [-170, 45]], 1.45);
  stitchedVias.push([-170, 27], [-170, 45]);

  // 8. RTC 32.768kHz Y2 (-158, -155) -> U1Top(6, 7); C15 GND via placed south-right (-124, -148) or at C15 top (-134, -166)
  pushTrace([[-148, -160], [-124, -160], [-60, -160], [-60, U1_TOP_PAD_Y]], 1.45, false, 5);
  pushTrace([[-148, -154], [-124, -154], [-64, -154], [-64, U1_TOP_PAD_Y]], 1.45, false, 4.5);
  pushTrace([[-124, -149.5], [-124, -144]], 1.35);
  stitchedVias.push([-124, -144]);

  // 9. SWD Debug Header J_SWD (-236, -142) row-1 (-138.5) cleanly below row-0 (-145.5) -> U1Top(0, 1)
  pushTrace([[-229, -138.5], [-229, -135], [-88, -135], [u1TopX(0), U1_TOP_PAD_Y]], 1.45, true, 4.0);
  pushTrace([[-222, -138.5], [-84, -138.5], [u1TopX(1), U1_TOP_PAD_Y]], 1.45, true, 4.0);
  // Test points TP1 (-204,-162) & TP2 (-184,-162) cleanly enter row-0 pads (-229,-145.5 & -222,-145.5)
  pushTrace([[-204, -162], [-204, -154], [-229, -154], [-229, -145.5]], 1.35, false, 3.5);
  pushTrace([[-184, -162], [-184, -149.5], [-222, -149.5], [-222, -145.5]], 1.35, false, 3.0);
  pushTrace([[-250, -138.5], [-250, -124]], 1.45);
  pushTrace([[-243, -138.5], [-243, -124]], 1.45);
  stitchedVias.push([-250, -124], [-243, -124]);
  pushTrace([[-112, -167], [-122, -167]], 1.45);
  pushTrace([[-86, -167], [-76, -167]], 1.45);
  stitchedVias.push([-122, -167], [-76, -167]);

  // 10. Top Status LEDs: RGB1 (-12, -166) + RUN (12, -168) -> RR1 (28, -168) use U1Top(12, 13) cleanly!
  pushTrace([[u1TopX(12), U1_TOP_PAD_Y], [u1TopX(12), -161.5], [-20, -161.5]], 1.6, true, 5);
  pushTrace([[u1TopX(13), U1_TOP_PAD_Y], [u1TopX(13), -152], [7.5, -152], [7.5, -168]], 1.55, false, 4.5);
  pushTrace([[16.5, -168], [24.5, -168]], 1.55);
  pushTrace([[31.5, -168], [31.5, -158]], 1.55);
  stitchedVias.push([31.5, -158]);

  // 11. Rotary Encoder ENC1 (278, -108) Quadrature Pair via U1Top(10, 11): outer (10,-48) reaches x=264, inner (11,-44) stops at x=260!
  pushTrace([[u1TopX(10), U1_TOP_PAD_Y], [u1TopX(10), -186.5], [264, -186.5], [264, -141], [285, -141], [285, -126]], 1.6, true, 6.5);
  pushTrace([[u1TopX(11), U1_TOP_PAD_Y], [u1TopX(11), -182.5], [260, -182.5], [260, -133], [271, -126]], 1.6, false, 5.5);
  pushTrace([[278, -126], [278, -133]], 1.5);
  stitchedVias.push([278, -133]);
  // ENC1 bottom debounce filter (R7, C13) -> clear vias at y=-42 (labels placed left/right)
  pushTrace([[270, -90], [270, -61.5]], 1.5);
  pushTrace([[270, -50.5], [270, -42]], 1.5);
  pushTrace([[286, -90], [286, -61.5]], 1.5);
  pushTrace([[286, -50.5], [286, -42]], 1.5);
  stitchedVias.push([270, -42], [286, -42]);

  // 12. 7-Lane Parallel OLED SPI Bus (ZERO ZIF pin crossings, strictly in y=48..57.6 south of ZIF pins y=46.5!)
  for (let lane = 0; lane < 7; lane++) {
    const pinY = u1RightY(lane); // -88 .. -64 (top to bottom)
    const dropX = 29 - lane * 3; // 29 .. 11 (right to left)
    const busY = 48.0 + lane * 1.6; // 48.0 .. 57.6 (top to bottom)
    const fpcX = 106 + lane * 10; // exact aligned ZIF pins 0,2,4,6,8,10,12
    pushTrace(
      [
        [U1_RIGHT_PAD_X, pinY],
        [dropX, pinY],
        [dropX, busY],
        [fpcX, busY],
        [fpcX, 45.5],
      ],
      1.35,
      lane % 2 === 0,
      4.0
    );
  }

  // 13. Tactile Switches SW1..SW4 (cy = 85): longest (SW4) MUST run TOPMOST (horizY=60) so downward turns never cross shorter lanes!
  TACT_SWITCHES.forEach((sw, idx) => {
    const rev = TACT_SWITCHES.length - 1 - idx; // 3 for SW1 (bottom/first down), 0 for SW4 (top/furthest east)
    const startX = u1BotX(13 - rev); // SW4 = -36 (rightmost/highest 19), SW1 = -48 (leftmost/lowest 28)
    const dropY = 19 + rev * 3.0; // SW4 = 19, SW1 = 28
    const vertX = -6 - rev * 3.0; // SW4 = -6, SW1 = -15
    const horizY = 60.0 + rev * 2.0; // SW4 = 60.0, SW3 = 62.0, SW2 = 64.0, SW1 = 66.0
    pushTrace(
      [
        [startX, U1_BOT_PAD_Y],
        [startX, dropY],
        [vertX, dropY],
        [vertX, horizY],
        [sw.cx - 25, horizY],
        [sw.cx - 17, sw.cy - 10],
      ],
      1.5,
      false,
      4.2
    );
    // Pullup resistors R3..R6 next to SW1..SW4 (cy=85)
    const rx = sw.cx - 27;
    pushTrace([[rx, sw.cy - 5.5], [sw.cx - 22, sw.cy - 5.5], [sw.cx - 17, sw.cy - 10]], 1.3, false, 2.5);
    pushTrace([[rx, sw.cy + 5.5], [rx, sw.cy + 13]], 1.3);
    stitchedVias.push([rx, sw.cy + 13]);
  });

  // 14. TX / RX UART1 Bus: U1Bot(9, 8) -> corridor x=-19,-22 -> TX/RX LEDs -> R1/R2 -> J1 Center Aisle (zero crossings!)
  pushTrace([[u1BotX(9), U1_BOT_PAD_Y], [u1BotX(9), 32], [-19, 32], [-19, 136], [-16.5, 136]], 1.6, true, 5);
  pushTrace([[u1BotX(8), U1_BOT_PAD_Y], [u1BotX(8), 36], [-22, 36], [-22, 158], [-16.5, 158]], 1.6, true, 5);
  pushTrace([[-7.5, 136], [6.3, 136]], 1.6, true);
  pushTrace([[13.7, 136], [24, 136], [33, 145.5], [78, 145.5], [86, 137]], 1.6, true, 5);
  pushTrace([[-7.5, 158], [6.3, 158]], 1.6, true);
  pushTrace([[13.7, 158], [24, 158], [33, 149.5], [78, 149.5], [86, 158]], 1.6, true, 5);

  // 15. GPIO Expansion Bus (U1Bot 7, 6, 5) -> vertX(-25,-28,-31) -> Bottom-Edge Fanout under J1 (y=179..185.5)
  const gpioFanMap: Array<{ pinIdx: number; col: number }> = [
    { pinIdx: 7, col: 3 }, // SCK (x=107) -> wait col 3 bottom is MOSI x=107!
    { pinIdx: 6, col: 5 }, // SWCLK (x=149)
    { pinIdx: 5, col: 7 }, // ADC1 (x=191)
  ];
  gpioFanMap.forEach((cfg, idx) => {
    const tx = u1BotX(cfg.pinIdx); // -60, -64, -68
    const dropY = 40 + idx * 4.0; // 40, 44, 48
    const chanX = -25 - idx * 3.0; // -25, -28, -31
    const botY = 179.0 + idx * 3.2; // 179.0, 182.2, 185.4
    const pinPos = getGpioPinPosition(cfg.col * 2 + 1);
    pushTrace(
      [
        [tx, U1_BOT_PAD_Y],
        [tx, dropY],
        [chanX, dropY],
        [chanX, botY],
        [pinPos.x, botY],
        [pinPos.x, pinPos.y],
      ],
      1.45,
      false,
      4.5
    );
  });

  // 16. Right-Edge EXT I/O & CAN Block (RGB2, J2_I2C, U8, 120R) tied strictly to component pins (zero hooks!)
  pushTrace([[272, 2.5], [272, 14], [264, 14]], 1.5, false, 3.5);
  pushTrace([[288, -6.5], [296, -6.5]], 1.5);
  stitchedVias.push([264, 14], [296, -6.5]);

  pushTrace([[276, 33.5], [260, 33.5], [260, 56]], 1.45, false, 4);
  pushTrace([[276, 38.5], [268, 38.5], [268, 56]], 1.45, false, 4);
  stitchedVias.push([260, 56], [268, 56]);

  // U8 CAN TX/RX -> J1 col 9 (ENCB 233,137 & NRST 233,158): upper pin (90) uses OUTER x=254, lower pin (94) uses INNER x=259!
  const pEncb = getGpioPinPosition(18);
  const pNrst = getGpioPinPosition(19);
  pushTrace([[270, 90], [254, 90], [254, pEncb.y], [pEncb.x, pEncb.y]], 1.5, false, 4.5);
  pushTrace([[270, 94], [259, 94], [259, pNrst.y], [pNrst.x, pNrst.y]], 1.5, false, 4.5);
  pushTrace([[290, 96], [296, 96], [296, 134], [284, 134]], 1.5, false, 4.5);
  pushTrace([[276, 134], [265, 134], [265, 102], [270, 102]], 1.5, false, 4.5);

  // Perimeter Shield Stitching Vias (strictly in open copper pour, zero trace/component/MH/silkscreen collisions)
  stitchedVias.push(
    [-146, -174], [-54, -174],
    [124, -173],
    [-254, 174], [-224, 174], [-194, 174], [-146, 174], [-38, 174], [-2, 173],
    [254, 176], [254, -46], [254, -144],
    [-178, -98], [-178, -80], [-134, -84],
    [-296, -70]
  );

  return { traces, stitchedVias };
}

let cachedEpoxyPatternDark: CanvasPattern | null = null;
let cachedEpoxyPatternLight: CanvasPattern | null = null;

function getEpoxyMaskPattern(
  ctx: CanvasRenderingContext2D,
  isLightMask: boolean
): CanvasPattern | null {
  if (isLightMask && cachedEpoxyPatternLight) return cachedEpoxyPatternLight;
  if (!isLightMask && cachedEpoxyPatternDark) return cachedEpoxyPatternDark;
  if (typeof document === 'undefined') return null;

  const tile = document.createElement('canvas');
  tile.width = 64;
  tile.height = 64;
  const tctx = tile.getContext('2d');
  if (!tctx) return null;

  let seed = isLightMask ? 9001 : 5150;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let y = 0; y < 64; y += 2) {
    for (let x = 0; x < 64; x += 2) {
      const r = rand();
      if (r > 0.65) {
        tctx.fillStyle = isLightMask
          ? 'rgba(15, 23, 42, 0.018)'
          : 'rgba(255, 255, 255, 0.016)';
        tctx.fillRect(x, y, 1.4, 1.4);
      } else if (r < 0.25) {
        tctx.fillStyle = isLightMask
          ? 'rgba(255, 255, 255, 0.25)'
          : 'rgba(0, 0, 0, 0.14)';
        tctx.fillRect(x, y, 1.4, 1.4);
      }
    }
  }

  const pattern = ctx.createPattern(tile, 'repeat');
  if (isLightMask) cachedEpoxyPatternLight = pattern;
  else cachedEpoxyPatternDark = pattern;
  return pattern;
}

export function renderStaticPcbCanvas(
  palette: SolderMaskPalette,
  padFinish: PadFinishSpec,
  lang: Language
): HTMLCanvasElement {
  const { canvas, ctx } = createLayerCanvas();
  const { pcbW, pcbH, pcbRadius } = HARDWARE_BOUNDS;
  const copy = TRANSLATIONS[lang];
  const isLightPcb = palette.id === 'white';
  const moatColor = isLightPcb ? '#dce3ec' : palette.maskEdge;

  // 1. Matte Epoxy Solder Mask Base (FR4 Substrate)
  drawRoundedRectPath(ctx, -pcbW / 2, -pcbH / 2, pcbW, pcbH, pcbRadius);
  const subGrad = ctx.createLinearGradient(-pcbW / 2, -pcbH / 2, pcbW / 2, pcbH / 2);
  subGrad.addColorStop(0, palette.maskHighlight);
  subGrad.addColorStop(0.55, palette.maskBase);
  subGrad.addColorStop(1, palette.maskEdge);
  ctx.fillStyle = subGrad;
  ctx.fill();

  ctx.save();
  drawRoundedRectPath(ctx, -pcbW / 2, -pcbH / 2, pcbW, pcbH, pcbRadius);
  ctx.clip();

  // 2. Etched Copper Pour Planes + Smooth Matte LPI Epoxy Resin Texture (zero square grids)
  ctx.fillStyle = palette.copperPour;
  drawRoundedRectPath(ctx, -308, -190, 616, 380, 14);
  ctx.fill();

  const epoxyGrain = getEpoxyMaskPattern(ctx, isLightPcb);
  if (epoxyGrain) {
    ctx.fillStyle = epoxyGrain;
    ctx.fillRect(-pcbW / 2, -pcbH / 2, pcbW, pcbH);
  }

  // Subtle satin diagonal epoxy specular gradient
  const satin = ctx.createLinearGradient(-pcbW / 2, -pcbH / 2, pcbW * 0.4, pcbH * 0.45);
  satin.addColorStop(0, isLightPcb ? 'rgba(255, 255, 255, 0.22)' : 'rgba(255, 255, 255, 0.045)');
  satin.addColorStop(0.5, 'rgba(255, 255, 255, 0)');
  satin.addColorStop(1, isLightPcb ? 'rgba(15, 23, 42, 0.04)' : 'rgba(0, 0, 0, 0.14)');
  ctx.fillStyle = satin;
  ctx.fillRect(-pcbW / 2, -pcbH / 2, pcbW, pcbH);

  ctx.strokeStyle = palette.traceColor;
  ctx.lineWidth = 1.4;
  drawRoundedRectPath(ctx, -pcbW / 2 + 6, -pcbH / 2 + 6, pcbW - 12, pcbH - 12, pcbRadius - 4);
  ctx.stroke();

  ctx.fillStyle = padFinish.padColor;
  for (let gx = -224; gx <= 224; gx += 28) {
    ctx.fillRect(gx - 5, -pcbH / 2, 10, 3.2);
    ctx.fillRect(gx - 5, pcbH / 2 - 3.2, 10, 3.2);
  }

  // 3. Mathematically Aligned 45° Copper Traces + Isolation Moats + Stitching Vias
  const { traces, stitchedVias } = buildBoardTraces();
  renderTraceNetwork(ctx, traces, palette);
  stitchedVias.forEach(([vx, vy]) => drawVia(ctx, vx, vy, padFinish, moatColor, 2.4, 1.0));

  ctx.restore();

  // Board perimeter crisp edge outline
  drawRoundedRectPath(ctx, -pcbW / 2, -pcbH / 2, pcbW, pcbH, pcbRadius);
  ctx.strokeStyle = isLightPcb ? 'rgba(100, 116, 139, 0.38)' : `${padFinish.padColor}45`;
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // 4. Functional Section Courtyard Frames
  drawCourtyardBox(ctx, -264, -160, 53, 42, 'SWD DEBUG', palette);
  drawCourtyardBox(ctx, -280, -96, 86, 56, 'QSPI FLASH', palette);
  drawCourtyardBox(ctx, -186, -129, 66, 39, '25M HSE', palette);
  drawCourtyardBox(ctx, -280, -38, 108, 76, 'USB-C / UART', palette);
  drawCourtyardBox(ctx, -288, 52, 166, 126, 'PMIC // 3V3 BUCK', palette);
  drawCourtyardBox(ctx, -174, -56, 48, 105, 'IMU / EEPROM', palette);
  drawCourtyardBox(ctx, 254, -22, 52, 192, 'EXT I/O & CAN', palette);

  // 5. Mounting Holes
  MOUNTING_HOLES.forEach((hole) => {
    ctx.fillStyle = padFinish.padColor;
    ctx.beginPath();
    ctx.arc(hole.x, hole.y, 15, 0, Math.PI * 2);
    ctx.fill();

    for (let a = 0; a < 8; a++) {
      const theta = (a * Math.PI) / 4;
      ctx.fillStyle = '#11151d';
      ctx.beginPath();
      ctx.arc(hole.x + Math.cos(theta) * 11.8, hole.y + Math.sin(theta) * 11.8, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#06080c';
    ctx.beginPath();
    ctx.arc(hole.x, hole.y, 8.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = padFinish.padShadow;
    ctx.lineWidth = 1.2;
    ctx.stroke();
  });

  // Optical Pick-and-Place Fiducials (3 asymmetrical clear margin targets)
  [
    [-300, -106],
    [250, -154],
    [-300, 44],
  ].forEach(([fx, fy]) => {
    ctx.fillStyle = moatColor;
    ctx.beginPath();
    ctx.arc(fx, fy, 6.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = padFinish.padColor;
    ctx.beginPath();
    ctx.arc(fx, fy, 2.6, 0, Math.PI * 2);
    ctx.fill();
  });

  // 6. Zone A: SWD Debug (J_SWD) + QSPI Flash (U5) + RTC (Y2)
  ctx.save();
  ctx.translate(-236, -142);
  ctx.fillStyle = '#111620';
  drawRoundedRectPath(ctx, -22, -11, 44, 22, 2.5);
  ctx.fill();
  ctx.strokeStyle = palette.silkscreenDim;
  ctx.lineWidth = 0.9;
  ctx.stroke();
  for (let c = 0; c < 5; c++) {
    for (let r = 0; r < 2; r++) {
      const px = -14 + c * 7;
      const py = -3.5 + r * 7;
      ctx.fillStyle = padFinish.padColor;
      ctx.beginPath();
      ctx.arc(px, py, 2.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = padFinish.pinTip;
      ctx.fillRect(px - 0.9, py - 0.9, 1.8, 1.8);
    }
  }
  ctx.fillStyle = palette.silkscreen;
  ctx.font = '700 5.5px ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.fillText('J_SWD', 0, -15);
  ctx.restore();

  drawSoic8Ic(ctx, -234, -64, 'U5', 'W25Q128', 'QSPI', palette, padFinish);
  drawSmdPassive(ctx, -264, -78, true, 'cap', palette, padFinish, 'C17', 'left', true);

  // RTC 32.768kHz Crystal (Y2)
  ctx.save();
  ctx.translate(-158, -155);
  ctx.fillStyle = padFinish.padColor;
  ctx.fillRect(-13, -5, 5, 10);
  ctx.fillRect(8, -5, 5, 10);
  ctx.fillStyle = '#334155';
  drawRoundedRectPath(ctx, -9, -5.5, 18, 11, 1.5);
  ctx.fill();
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 0.7;
  ctx.stroke();
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 4.5px ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('32.768K', 0, 0);
  ctx.fillStyle = palette.silkscreen;
  ctx.fillText('Y2', 0, -9.5);
  ctx.restore();
  drawSmdPassive(ctx, -124, -155, true, 'cap', palette, padFinish, 'C15', 'right', true);

  drawTestPoint(ctx, -204, -162, 'SWDIO', palette, padFinish, false);
  drawTestPoint(ctx, -184, -162, 'SWCLK', palette, padFinish, false);
  drawTestPoint(ctx, -112, -167, '3V3', palette, padFinish, false);
  drawTestPoint(ctx, -86, -167, 'GND', palette, padFinish, false);

  // 7. Zone B: USB-C + ESD + F1 + U2 CH343P
  ctx.save();
  ctx.fillStyle = padFinish.padColor;
  ctx.fillRect(-312, -24, 14, 7);
  ctx.fillRect(-312, 17, 14, 7);
  ctx.fillRect(-288, -24, 14, 7);
  ctx.fillRect(-288, 17, 14, 7);

  const usbGrad = ctx.createLinearGradient(-322, -20, -276, 20);
  usbGrad.addColorStop(0, '#94a3b8');
  usbGrad.addColorStop(0.35, '#cbd5e1');
  usbGrad.addColorStop(0.7, '#64748b');
  usbGrad.addColorStop(1, '#334155');
  ctx.fillStyle = usbGrad;
  drawRoundedRectPath(ctx, -322, -20, 48, 40, 4);
  ctx.fill();
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.fillStyle = padFinish.padColor;
  for (let i = -14; i <= 14; i += 4) {
    ctx.fillRect(-274, i - 1, 7, 2);
  }
  ctx.font = '700 6px ui-monospace, monospace';
  ctx.fillStyle = palette.silkscreen;
  ctx.textAlign = 'left';
  ctx.fillText('J_USB', -308, -28);
  ctx.restore();

  // D_TVS aligned on [-2.5, 4]
  ctx.save();
  ctx.translate(-254, 1);
  ctx.fillStyle = padFinish.padColor;
  for (const py of [-3.5, 3]) {
    ctx.fillRect(-9, py - 1, 4, 2);
    ctx.fillRect(5, py - 1, 4, 2);
  }
  ctx.fillStyle = '#151922';
  ctx.fillRect(-5.5, -6.5, 11, 13);
  ctx.fillStyle = palette.silkscreen;
  ctx.font = '600 4.6px ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.fillText('D_TVS', 0, -10);
  ctx.restore();

  drawSmdPassive(ctx, -248, -28, false, 'fuse', palette, padFinish, 'F1', 'top', true);
  drawSmdPassive(ctx, -260, 24, false, 'res', palette, padFinish, 'CC1', 'bottom', true);
  drawSmdPassive(ctx, -236, -2.5, false, 'res', palette, padFinish, 'R9', 'top', true);
  drawSmdPassive(ctx, -236, 4, false, 'res', palette, padFinish, 'R10', 'bottom', true);

  // U2 CH343P centered at (-204, 1)
  ctx.save();
  ctx.translate(-204, 1);
  ctx.fillStyle = padFinish.padColor;
  for (let i = -10; i <= 10; i += 6.5) {
    ctx.fillRect(i - 1.5, -17, 3, 5);
    ctx.fillRect(i - 1.5, 12, 3, 5);
    ctx.fillRect(-17, i - 1.5, 5, 3);
    ctx.fillRect(12, i - 1.5, 5, 3);
  }
  ctx.fillStyle = '#171b22';
  drawRoundedRectPath(ctx, -14, -14, 28, 28, 2);
  ctx.fill();
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 0.8;
  ctx.stroke();
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '700 5.5px ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('CH343P', 0, -2);
  ctx.fillStyle = '#64748b';
  ctx.fillText('UART', 0, 5.5);
  ctx.fillStyle = palette.silkscreen;
  ctx.fillText('U2', 0, -21);
  ctx.restore();

  // 8. Zone C: Power Management (J_BAT + D1 + L1 + U3 + C_BLK1/2)
  ctx.save();
  ctx.translate(-266, 102);
  ctx.fillStyle = '#e2e8f0';
  drawRoundedRectPath(ctx, -14, -14, 24, 28, 3);
  ctx.fill();
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 0.8;
  ctx.stroke();
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(-10, -10, 14, 20);
  ctx.fillStyle = padFinish.padColor;
  ctx.fillRect(-6, -6, 12, 3);
  ctx.fillRect(-6, 3, 12, 3);
  ctx.fillStyle = palette.silkscreen;
  ctx.font = '700 5.5px ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.fillText('J_BAT', 0, -19);
  ctx.restore();

  drawSmdPassive(ctx, -218, 62, true, 'diode', palette, padFinish, 'D1', 'left', false);

  ctx.save();
  ctx.translate(-218, 102);
  ctx.fillStyle = padFinish.padColor;
  ctx.fillRect(-19, -12, 6, 24);
  ctx.fillRect(13, -12, 6, 24);
  ctx.fillStyle = '#252b36';
  drawRoundedRectPath(ctx, -15, -15, 30, 30, 3.5);
  ctx.fill();
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '700 8.5px ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('4R7', 0, 0);
  ctx.fillStyle = palette.silkscreen;
  ctx.font = '700 5.8px ui-monospace, monospace';
  ctx.fillText('L1', -18, -19);
  ctx.restore();

  ctx.save();
  ctx.translate(-168, 102);
  ctx.fillStyle = padFinish.padColor;
  for (let i = -7; i <= 7; i += 4.6) {
    ctx.fillRect(i - 1, -13, 2, 4);
    ctx.fillRect(i - 1, 9, 2, 4);
    ctx.fillRect(-13, i - 1, 4, 2);
    ctx.fillRect(9, i - 1, 4, 2);
  }
  ctx.fillStyle = '#181d26';
  ctx.fillRect(-10.5, -10.5, 21, 21);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 5px ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PMIC', 0, -2.5);
  ctx.fillText('3V3', 0, 4);
  ctx.fillStyle = palette.silkscreen;
  ctx.fillText('U3', 0, -18);
  ctx.restore();

  drawSmdPassive(ctx, -144, 94, true, 'res', palette, padFinish, 'RFB1', 'right', true);
  drawSmdPassive(ctx, -144, 116, true, 'cap', palette, padFinish, 'CBST', 'right', true);

  ctx.save();
  ctx.translate(-212, 152);
  ctx.fillStyle = padFinish.padColor;
  ctx.fillRect(-14, -7.5, 5.5, 15);
  ctx.fillRect(8.5, -7.5, 5.5, 15);
  ctx.fillStyle = '#1f2937';
  drawRoundedRectPath(ctx, -11, -8.5, 22, 17, 2);
  ctx.fill();
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(-11, -8.5, 4, 17);
  ctx.fillStyle = palette.silkscreen;
  ctx.font = '700 5.5px ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.fillText('C_BLK1 +', 0, -13);
  ctx.restore();
  drawSmdPassive(ctx, -176, 152, false, 'cap', palette, padFinish, 'C_BLK2', 'bottom', false);
  drawSmdPassive(ctx, -242, 146, false, 'res', palette, padFinish, 'RPWR', 'bottom', true);

  // 9. Zone D: 25MHz Y1 (-154, -112) + Flanking C11/C12, IMU U6 (-148, -38), EEPROM U7 (-150, 36)
  ctx.save();
  ctx.translate(-154, -112);
  ctx.fillStyle = padFinish.padColor;
  ctx.fillRect(-13.5, -10, 6.5, 6.5);
  ctx.fillRect(7, -10, 6.5, 6.5);
  ctx.fillRect(-13.5, 3.5, 6.5, 6.5);
  ctx.fillRect(7, 3.5, 6.5, 6.5);
  const crysGrad = ctx.createLinearGradient(-11, -8, 11, 8);
  crysGrad.addColorStop(0, '#cbd5e1');
  crysGrad.addColorStop(1, '#64748b');
  ctx.fillStyle = crysGrad;
  drawRoundedRectPath(ctx, -11, -8.5, 22, 17, 2);
  ctx.fill();
  ctx.fillStyle = '#0f172a';
  ctx.font = '700 5.2px ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('25.0M', 0, 0);
  ctx.fillStyle = palette.silkscreen;
  ctx.fillText('Y1', 0, -14.5);
  ctx.restore();

  drawSmdPassive(ctx, -172, -112, true, 'cap', palette, padFinish, 'C11', 'left', true);
  drawSmdPassive(ctx, -136, -112, true, 'cap', palette, padFinish, 'C12', 'right', true);

  // 6-Axis IMU U6 (-148, -38) with exact 4px pitch pins aligned directly to U1Left(11..14)
  ctx.save();
  ctx.translate(-148, -38);
  ctx.fillStyle = padFinish.padColor;
  for (let i = -6; i <= 6; i += 4) {
    ctx.fillRect(-11, i - 1, 3.5, 2);
    ctx.fillRect(7.5, i - 1, 3.5, 2);
  }
  ctx.fillStyle = '#181d26';
  ctx.fillRect(-8.5, -9, 17, 18);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 4.5px ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('IMU6', 0, 0);
  ctx.fillStyle = palette.silkscreen;
  ctx.fillText('U6', 0, -14);
  ctx.restore();
  drawSmdPassive(ctx, -164, -38, true, 'cap', palette, padFinish, 'C18', 'top', true);

  drawSoic8Ic(ctx, -150, 36, 'U7', '24C256', 'ROM', palette, padFinish);

  // 10. Main MCU U1 (LYXII-MCU LQFP-64)
  ctx.save();
  ctx.translate(MCU_RECT.cx, MCU_RECT.cy);
  const b = MCU_RECT.bodySize;
  const half = b / 2;

  for (let i = 0; i < 16; i++) {
    const offset = -30 + i * 4;
    ctx.fillStyle = padFinish.padColor;
    ctx.fillRect(offset - 1.1, -half - 13, 2.2, 13);
    ctx.fillRect(offset - 1.1, half, 2.2, 13);
    ctx.fillRect(-half - 13, offset - 1.1, 13, 2.2);
    ctx.fillRect(half, offset - 1.1, 13, 2.2);

    ctx.fillStyle = padFinish.leadMetal;
    ctx.fillRect(offset - 0.7, -half - 9, 1.4, 9);
    ctx.fillRect(offset - 0.7, half, 1.4, 9);
    ctx.fillRect(-half - 9, offset - 0.7, 9, 1.4);
    ctx.fillRect(half, offset - 0.7, 9, 1.4);
  }

  const icGrad = ctx.createLinearGradient(-half, -half, half, half);
  icGrad.addColorStop(0, '#222732');
  icGrad.addColorStop(1, '#12161c');
  ctx.fillStyle = icGrad;
  drawRoundedRectPath(ctx, -half, -half, b, b, 3);
  ctx.fill();
  ctx.strokeStyle = '#3f4a5c';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.strokeRect(-half + 5, -half + 5, b - 10, b - 10);
  ctx.fillStyle = '#94a3b8';
  ctx.beginPath();
  ctx.arc(-half + 10, -half + 10, 3, 0, Math.PI * 2);
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f1f5f9';
  ctx.font = '800 10px ui-monospace, Menlo, monospace';
  ctx.fillText('LYXII-MCU', 0, -4);
  ctx.fillStyle = palette.uiAccent;
  ctx.font = '700 6.8px ui-monospace, Menlo, monospace';
  ctx.fillText('MK.IV // CORE', 0, 10);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 5.8px ui-monospace, Menlo, monospace';
  ctx.fillText('LQFP-64', 0, 22);

  ctx.fillStyle = palette.silkscreen;
  ctx.font = '700 8px ui-monospace, monospace';
  ctx.fillText('U1', -half - 18, -half - 12);
  ctx.restore();

  // Dedicated VDD/VSS Decoupling Capacitors C1..C6 (zero crossing with buses or vias)
  drawSmdPassive(ctx, -78, -120, false, 'cap', palette, padFinish, 'C1', 'left', true);
  drawSmdPassive(ctx, -30, -120, false, 'cap', palette, padFinish, 'C2', 'right', true);
  drawSmdPassive(ctx, -118, -50, true, 'cap', palette, padFinish, 'C3', 'left', true);
  drawSmdPassive(ctx, -1, -50, true, 'cap', palette, padFinish, 'C4', 'top', true);
  drawSmdPassive(ctx, -74, 1, false, 'cap', palette, padFinish, 'C5', 'right', true);
  drawSmdPassive(ctx, -28, 3, false, 'cap', palette, padFinish, 'C6', 'bottom', true);

  // TX/RX & Tactile Pull-up Resistors
  drawSmdPassive(ctx, 10, 136, false, 'res', palette, padFinish, 'R1', 'top', true);
  drawSmdPassive(ctx, 10, 158, false, 'res', palette, padFinish, 'R2', 'bottom', true);
  drawSmdPassive(ctx, 29, 85, true, 'res', palette, padFinish, 'R3', 'top', true);
  drawSmdPassive(ctx, 87, 85, true, 'res', palette, padFinish, 'R4', 'top', true);
  drawSmdPassive(ctx, 145, 85, true, 'res', palette, padFinish, 'R5', 'top', true);
  drawSmdPassive(ctx, 203, 85, true, 'res', palette, padFinish, 'R6', 'top', true);

  // Addressable NeoPixels + RUN Limiter
  drawNeoPixel5050(ctx, -12, -166, 'RGB1', palette, padFinish);
  drawSmdPassive(ctx, 28, -168, false, 'res', palette, padFinish, 'RR1', 'top', true);
  drawNeoPixel5050(ctx, 280, -2, 'RGB2', palette, padFinish);

  // 11. Butter Cat (黄油猫) Custom PCB Silkscreen Emblem
  drawButterCatEmblem(
    ctx,
    BUTTER_CAT_SILK_RECT.cx,
    BUTTER_CAT_SILK_RECT.cy,
    BUTTER_CAT_SILK_RECT.size,
    'silkscreen',
    palette.silkscreen,
    padFinish.padColor
  );
  ctx.fillStyle = palette.silkscreen;
  ctx.font = '700 8px ui-monospace, "PingFang SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(copy.canvasCallouts.butterCatSilk, BUTTER_CAT_SILK_RECT.cx, 154);

  // 12. 256x256 OLED Carrier Frame & ZIF FPC Connector
  ctx.save();
  ctx.fillStyle = '#090d14';
  drawRoundedRectPath(
    ctx,
    OLED_RECT.frameX,
    OLED_RECT.frameY,
    OLED_RECT.frameW,
    OLED_RECT.frameH,
    10
  );
  ctx.fill();
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  [
    [OLED_RECT.frameX + 7, OLED_RECT.frameY + 7],
    [OLED_RECT.frameX + OLED_RECT.frameW - 7, OLED_RECT.frameY + 7],
    [OLED_RECT.frameX + 7, OLED_RECT.frameY + OLED_RECT.frameH - 7],
    [OLED_RECT.frameX + OLED_RECT.frameW - 7, OLED_RECT.frameY + OLED_RECT.frameH - 7],
  ].forEach(([cx, cy]) => {
    ctx.fillStyle = padFinish.padColor;
    ctx.beginPath();
    ctx.arc(cx, cy, 2.2, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.fillStyle = '#b46920';
  ctx.fillRect(102, 34, 72, 6);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(98, 37, 80, 6);
  ctx.fillStyle = padFinish.padColor;
  for (let i = 0; i < 14; i++) {
    const p = 106 + i * 5;
    ctx.fillRect(p - 1.2, 42, 2.4, 4.5);
  }
  ctx.fillStyle = palette.silkscreenDim;
  ctx.font = '600 6px ui-monospace, monospace';
  ctx.textAlign = 'left';
  ctx.fillText('DISP1 · 256×256 OLED', OLED_RECT.frameX + 8, OLED_RECT.frameY - 5);
  ctx.restore();

  // 13. Tactile Switch Footprints (SW1..SW4 at cy=80)
  const swLabels = [copy.switches.sw1, copy.switches.sw2, copy.switches.sw3, copy.switches.sw4];
  TACT_SWITCHES.forEach((sw, idx) => {
    ctx.save();
    ctx.translate(sw.cx, sw.cy);
    ctx.strokeStyle = palette.silkscreenDim;
    ctx.lineWidth = 1;
    ctx.strokeRect(-18, -18, 36, 36);

    ctx.fillStyle = padFinish.padColor;
    ctx.fillRect(-20, -13, 6, 6);
    ctx.fillRect(-20, 7, 6, 6);
    ctx.fillRect(14, -13, 6, 6);
    ctx.fillRect(14, 7, 6, 6);

    ctx.fillStyle = palette.silkscreen;
    ctx.font = '700 6.8px ui-monospace, "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(swLabels[idx], 0, 26);
    ctx.restore();
  });

  // 14. 2x10 GPIO Expansion Header (J1)
  ctx.save();
  ctx.fillStyle = isLightPcb ? 'rgba(30, 41, 59, 0.08)' : 'rgba(10, 14, 22, 0.92)';
  drawRoundedRectPath(ctx, 32, 128, 214, 40, 5);
  ctx.fill();
  ctx.strokeStyle = palette.silkscreenDim;
  ctx.lineWidth = 1;
  ctx.stroke();

  GPIO_PINS.forEach((pin, idx) => {
    const pos = getGpioPinPosition(idx);
    ctx.fillStyle = padFinish.padColor;
    if (pin.pin === 1) {
      ctx.fillRect(pos.x - 6.5, pos.y - 6.5, 13, 13);
    } else {
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, 6.2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#181c24';
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, 4.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = padFinish.pinTip;
    ctx.fillRect(pos.x - 1.9, pos.y - 1.9, 3.8, 3.8);

    ctx.fillStyle = palette.silkscreen;
    ctx.font = '700 5.3px ui-monospace, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(pin.label, pos.x, pin.row === 0 ? pos.y - 12.5 : pos.y + 13.5);
  });
  ctx.fillStyle = palette.silkscreenDim;
  ctx.font = '700 5.8px ui-monospace, monospace';
  ctx.textAlign = 'left';
  ctx.fillText('J1 · GPIO 2×10', 34, 118);
  ctx.restore();

  // 15. Rotary Encoder (ENC1) + Debounce RC + Qwiic JST-SH (J2) + CAN Transceiver (U8)
  ctx.save();
  ctx.translate(ENCODER_POS.cx, ENCODER_POS.cy);
  ctx.fillStyle = padFinish.padColor;
  ctx.fillRect(-19, -5, 5, 10);
  ctx.fillRect(14, -5, 5, 10);
  ctx.fillRect(-9, -20, 4, 6);
  ctx.fillRect(-2, -20, 4, 6);
  ctx.fillRect(5, -20, 4, 6);
  ctx.strokeStyle = palette.silkscreenDim;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, 0, 15, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#334155';
  ctx.fillRect(-13, -13, 26, 26);
  ctx.fillStyle = '#cbd5e1';
  ctx.beginPath();
  ctx.arc(0, 0, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = palette.silkscreen;
  ctx.font = '700 6.5px ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.fillText('ENC1', 0, 27);
  ctx.restore();

  drawSmdPassive(ctx, 270, -56, true, 'res', palette, padFinish, 'R7', 'left', true);
  drawSmdPassive(ctx, 286, -56, true, 'cap', palette, padFinish, 'C13', 'right', true);

  ctx.save();
  ctx.translate(280, 36);
  ctx.fillStyle = '#e2e8f0';
  drawRoundedRectPath(ctx, -10, -14, 20, 28, 2.5);
  ctx.fill();
  ctx.fillStyle = '#334155';
  ctx.fillRect(-7, -11, 14, 22);
  ctx.fillStyle = padFinish.padColor;
  for (let p = -7.5; p <= 7.5; p += 5) {
    ctx.fillRect(-4, p - 1, 9, 2);
  }
  ctx.fillStyle = palette.silkscreen;
  ctx.font = '700 5.5px ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.fillText('J2_I2C', 0, -19);
  ctx.restore();

  drawSoic8Ic(ctx, 280, 96, 'U8', 'SN65HVD', 'CAN', palette, padFinish);
  drawSmdPassive(ctx, 280, 134, false, 'res', palette, padFinish, '120R', 'bottom', true);

  // 16. SMD LED Footprints
  const ledSpecs = [
    { x: -258, y: 146, label: 'PWR' },
    { x: -190, y: -22, label: 'ACT' },
    { x: -12, y: 136, label: 'TX' },
    { x: -12, y: 158, label: 'RX' },
    { x: 12, y: -168, label: 'RUN' },
  ];
  ledSpecs.forEach((led) => {
    ctx.fillStyle = padFinish.padColor;
    ctx.fillRect(led.x - 6, led.y - 3, 3, 6);
    ctx.fillRect(led.x + 3, led.y - 3, 3, 6);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(led.x - 3, led.y - 2.6, 6, 5.2);
    ctx.fillStyle = palette.silkscreen;
    ctx.font = '700 5.5px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(led.label, led.x, led.y - 7);
  });

  // Silkscreen version stamp safely below encoder top bus (-182.5/-186.5) and clear of OLED frame (-166)
  ctx.fillStyle = palette.silkscreenDim;
  ctx.font = '700 6.8px ui-monospace, monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`LYXII-DEVKIT MK.IV · 4L-${padFinish.id.toUpperCase()}`, 242, -171);

  return canvas;
}

/**
 * Complete Sealed Enclosure Faceplate:
 * CNC anodized aluminum unibody shell + heavy smoked-frosted acrylic diffuser window
 * so the initial state unmistakably reads as a finished hardware instrument.
 */
export function renderTopShellCanvas(theme: ThemeMode): HTMLCanvasElement {
  const { canvas, ctx } = createLayerCanvas();
  const { casingW, casingH, casingRadius } = HARDWARE_BOUNDS;
  const isLight = theme === 'light';

  ctx.save();

  drawRoundedRectPath(ctx, -casingW / 2, -casingH / 2, casingW, casingH, casingRadius);
  const outerGrad = ctx.createLinearGradient(-casingW / 2, -casingH / 2, casingW / 2, casingH / 2);
  if (isLight) {
    outerGrad.addColorStop(0, '#eef2f6');
    outerGrad.addColorStop(0.5, '#dde3ec');
    outerGrad.addColorStop(1, '#c8d1de');
  } else {
    outerGrad.addColorStop(0, '#2a313e');
    outerGrad.addColorStop(0.45, '#1d222c');
    outerGrad.addColorStop(1, '#12161e');
  }
  ctx.fillStyle = outerGrad;
  ctx.fill();

  ctx.save();
  ctx.clip();
  for (let y = -casingH / 2; y < casingH / 2; y += 2) {
    ctx.fillStyle = isLight
      ? y % 4 === 0
        ? 'rgba(255,255,255,0.22)'
        : 'rgba(15,23,42,0.025)'
      : y % 4 === 0
        ? 'rgba(255,255,255,0.02)'
        : 'rgba(0,0,0,0.05)';
    ctx.fillRect(-casingW / 2, y, casingW, 1);
  }
  ctx.restore();

  ctx.globalCompositeOperation = 'destination-out';
  drawRoundedRectPath(ctx, -238, -148, 240, 296, 16);
  ctx.fill();
  drawRoundedRectPath(
    ctx,
    OLED_RECT.screenX - 4,
    OLED_RECT.screenY - 4,
    OLED_RECT.screenW + 8,
    OLED_RECT.screenH + 8,
    8
  );
  ctx.fill();
  TACT_SWITCHES.forEach((sw) => {
    ctx.beginPath();
    ctx.arc(sw.cx, sw.cy, 15, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.beginPath();
  ctx.arc(ENCODER_POS.cx, ENCODER_POS.cy, 20, 0, Math.PI * 2);
  ctx.fill();
  MOUNTING_HOLES.forEach((hole) => {
    ctx.beginPath();
    ctx.arc(hole.x, hole.y, 8, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.restore();

  ctx.save();
  drawRoundedRectPath(ctx, -238, -148, 240, 296, 16);
  const frostedGrad = ctx.createLinearGradient(-238, -148, 2, 148);
  if (isLight) {
    frostedGrad.addColorStop(0, 'rgba(226, 232, 240, 0.90)');
    frostedGrad.addColorStop(0.5, 'rgba(203, 213, 225, 0.84)');
    frostedGrad.addColorStop(1, 'rgba(186, 198, 214, 0.90)');
  } else {
    frostedGrad.addColorStop(0, 'rgba(24, 31, 44, 0.90)');
    frostedGrad.addColorStop(0.5, 'rgba(15, 20, 30, 0.85)');
    frostedGrad.addColorStop(1, 'rgba(10, 14, 22, 0.91)');
  }
  ctx.fillStyle = frostedGrad;
  ctx.fill();

  ctx.clip();
  ctx.fillStyle = isLight ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.03)';
  for (let y = -148; y < 148; y += 3) {
    ctx.fillRect(-238, y, 240, 1);
  }
  const sheen = ctx.createLinearGradient(-238, -148, -40, 80);
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0.16)');
  sheen.addColorStop(0.45, 'rgba(255, 255, 255, 0.02)');
  sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(-238, -148, 240, 296);
  ctx.restore();

  drawRoundedRectPath(ctx, -238, -148, 240, 296, 16);
  ctx.strokeStyle = isLight ? 'rgba(100, 116, 139, 0.45)' : 'rgba(203, 213, 225, 0.28)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  drawRoundedRectPath(ctx, -casingW / 2, -casingH / 2, casingW, casingH, casingRadius);
  ctx.strokeStyle = isLight ? 'rgba(71, 85, 105, 0.45)' : 'rgba(226, 232, 240, 0.35)';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  drawRoundedRectPath(ctx, -casingW / 2 + 12, -casingH / 2 + 12, casingW - 24, casingH - 24, casingRadius - 8);
  ctx.strokeStyle = isLight ? 'rgba(15, 23, 42, 0.12)' : 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 1;
  ctx.stroke();

  drawRoundedRectPath(
    ctx,
    OLED_RECT.screenX - 4,
    OLED_RECT.screenY - 4,
    OLED_RECT.screenW + 8,
    OLED_RECT.screenH + 8,
    8
  );
  ctx.strokeStyle = isLight ? 'rgba(51, 65, 85, 0.55)' : 'rgba(226, 232, 240, 0.42)';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  TACT_SWITCHES.forEach((sw, idx) => {
    ctx.strokeStyle = isLight ? 'rgba(51, 65, 85, 0.45)' : 'rgba(226, 232, 240, 0.35)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(sw.cx, sw.cy, 15, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = isLight ? '#334155' : 'rgba(226, 232, 240, 0.72)';
    ctx.font = '700 7px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`SW${idx + 1}`, sw.cx, sw.cy + 26);
  });

  drawRoundedRectPath(ctx, 32, 124, 214, 48, 8);
  ctx.fillStyle = isLight ? 'rgba(203, 213, 225, 0.60)' : 'rgba(12, 16, 24, 0.68)';
  ctx.fill();
  ctx.strokeStyle = isLight ? 'rgba(71, 85, 105, 0.28)' : 'rgba(148, 163, 184, 0.22)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = isLight ? '#1e293b' : '#cbd5e1';
  ctx.font = '700 8px ui-monospace, "PingFang SC", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('LYXII-DEVKIT MK.IV // 苏梨希', 44, 144);
  ctx.fillStyle = isLight ? '#475569' : '#64748b';
  ctx.font = '600 6.8px ui-monospace, monospace';
  ctx.fillText('CNC UNIBODY · SCROLL TO UNFASTEN', 44, 160);

  ctx.fillStyle = isLight ? '#64748b' : '#0b0e14';
  for (let i = 0; i < 8; i++) {
    drawRoundedRectPath(ctx, -314, -120 + i * 16, 24, 5.5, 2.5);
    ctx.fill();
  }

  ctx.fillStyle = isLight ? '#334155' : 'rgba(226, 232, 240, 0.72)';
  ctx.font = '700 8px ui-monospace, Menlo, monospace';
  ctx.textAlign = 'left';
  ctx.fillText('LYXII.SPACE // SERIES IV INSTRUMENT', -260, -186);

  drawButterCatEmblem(ctx, -284, 108, 44, 'enamel');

  return canvas;
}

/**
 * CNC Machined Aluminum Cooling Fin Plate + Copper Heat-Pipe Accent.
 */
export function renderHeatSinkCanvas(): HTMLCanvasElement {
  const { canvas, ctx } = createLayerCanvas();

  ctx.fillStyle = 'rgba(56, 189, 248, 0.38)';
  drawRoundedRectPath(ctx, -98, -98, 82, 82, 6);
  ctx.fill();

  const hsX = -245;
  const hsY = -162;
  const hsW = 242;
  const hsH = 192;

  const metalGrad = ctx.createLinearGradient(hsX, hsY, hsX + hsW, hsY + hsH);
  metalGrad.addColorStop(0, '#333c4a');
  metalGrad.addColorStop(0.5, '#1e2530');
  metalGrad.addColorStop(1, '#151922');

  ctx.fillStyle = metalGrad;
  ctx.beginPath();
  ctx.moveTo(hsX + 12, hsY);
  ctx.lineTo(hsX + hsW - 22, hsY);
  ctx.lineTo(hsX + hsW, hsY + 22);
  ctx.lineTo(hsX + hsW, hsY + hsH - 10);
  ctx.lineTo(hsX + hsW - 10, hsY + hsH);
  ctx.lineTo(hsX + 12, hsY + hsH);
  ctx.lineTo(hsX, hsY + hsH - 12);
  ctx.lineTo(hsX, hsY + 12);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(203, 213, 225, 0.32)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  for (let fy = hsY + 18; fy <= hsY + hsH - 22; fy += 14) {
    ctx.fillStyle = '#0c1016';
    ctx.fillRect(hsX + 14, fy, hsW - 36, 6);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.fillRect(hsX + 14, fy + 6, hsW - 36, 1.2);
  }

  const cuGrad = ctx.createLinearGradient(hsX + 20, hsY + 12, hsX + 46, hsY + hsH - 12);
  cuGrad.addColorStop(0, '#f5b895');
  cuGrad.addColorStop(0.5, '#c9784f');
  cuGrad.addColorStop(1, '#8c4b2b');
  ctx.fillStyle = cuGrad;
  drawRoundedRectPath(ctx, hsX + 26, hsY + 12, 16, hsH - 24, 6);
  ctx.fill();

  ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
  ctx.font = '700 7.5px ui-monospace, monospace';
  ctx.textAlign = 'right';
  ctx.fillText('AL6061-T6 // CNC HEAT SINK', hsX + hsW - 14, hsY + hsH - 7);

  return canvas;
}

/**
 * Rear CNC Anodized Aluminum Chassis with Recessed Butter Cat Enamel Badge & Laser Nameplate.
 */
export function renderBackChassisCanvas(lang: Language, theme: ThemeMode): HTMLCanvasElement {
  const { canvas, ctx } = createLayerCanvas();
  const { casingW, casingH, casingRadius } = HARDWARE_BOUNDS;
  const copy = TRANSLATIONS[lang];
  const isLight = theme === 'light';

  drawRoundedRectPath(ctx, -casingW / 2, -casingH / 2, casingW, casingH, casingRadius);
  const bodyGrad = ctx.createLinearGradient(-casingW / 2, -casingH / 2, casingW / 2, casingH / 2);
  if (isLight) {
    bodyGrad.addColorStop(0, '#e8edf3');
    bodyGrad.addColorStop(0.5, '#d5dde7');
    bodyGrad.addColorStop(1, '#bfc9d6');
  } else {
    bodyGrad.addColorStop(0, '#272f3d');
    bodyGrad.addColorStop(0.45, '#191f2a');
    bodyGrad.addColorStop(1, '#10141c');
  }
  ctx.fillStyle = bodyGrad;
  ctx.fill();

  ctx.save();
  drawRoundedRectPath(ctx, -casingW / 2, -casingH / 2, casingW, casingH, casingRadius);
  ctx.clip();
  for (let y = -casingH / 2; y < casingH / 2; y += 2) {
    ctx.fillStyle = isLight
      ? y % 4 === 0
        ? 'rgba(255,255,255,0.22)'
        : 'rgba(15,23,42,0.025)'
      : y % 4 === 0
        ? 'rgba(255,255,255,0.018)'
        : 'rgba(0,0,0,0.03)';
    ctx.fillRect(-casingW / 2, y, casingW, 1);
  }
  ctx.restore();

  drawRoundedRectPath(ctx, -casingW / 2, -casingH / 2, casingW, casingH, casingRadius);
  ctx.strokeStyle = isLight ? 'rgba(71, 85, 105, 0.45)' : 'rgba(226, 232, 240, 0.35)';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  drawRoundedRectPath(ctx, -casingW / 2 + 12, -casingH / 2 + 12, casingW - 24, casingH - 24, casingRadius - 10);
  ctx.strokeStyle = isLight ? 'rgba(15, 23, 42, 0.12)' : 'rgba(148, 163, 184, 0.14)';
  ctx.lineWidth = 1;
  ctx.stroke();

  MOUNTING_HOLES.forEach((h) => {
    ctx.fillStyle = isLight ? '#94a3b8' : '#0b0e14';
    ctx.beginPath();
    ctx.arc(h.x, h.y, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = isLight ? '#475569' : '#64748b';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.fillStyle = isLight ? '#334155' : '#94a3b8';
    ctx.beginPath();
    ctx.arc(h.x, h.y, 4.5, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.save();
  drawRoundedRectPath(ctx, -278, -124, 224, 248, 18);
  const pocketGrad = ctx.createRadialGradient(-166, 0, 12, -166, 0, 145);
  if (isLight) {
    pocketGrad.addColorStop(0, '#f8fafc');
    pocketGrad.addColorStop(1, '#cbd5e1');
  } else {
    pocketGrad.addColorStop(0, '#1e2531');
    pocketGrad.addColorStop(1, '#0c1017');
  }
  ctx.fillStyle = pocketGrad;
  ctx.fill();
  ctx.strokeStyle = isLight ? 'rgba(71, 85, 105, 0.45)' : 'rgba(251, 223, 209, 0.38)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  drawButterCatEmblem(ctx, -166, -12, 164, 'enamel');

  ctx.fillStyle = isLight ? '#334155' : 'rgba(255, 225, 207, 0.85)';
  ctx.font = '700 9.5px ui-monospace, "PingFang SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('BUTTER CAT // 黄油猫', -166, 98);
  ctx.fillStyle = isLight ? '#64748b' : 'rgba(148, 163, 184, 0.72)';
  ctx.font = '600 7.5px ui-monospace, monospace';
  ctx.fillText('ENAMEL EDITION · #001', -166, 112);
  ctx.restore();

  ctx.save();
  drawRoundedRectPath(ctx, -30, -124, 308, 248, 14);
  ctx.fillStyle = isLight ? 'rgba(248, 250, 252, 0.72)' : 'rgba(12, 16, 23, 0.72)';
  ctx.fill();
  ctx.strokeStyle = isLight ? 'rgba(71, 85, 105, 0.35)' : 'rgba(226, 232, 240, 0.32)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  const ticks = [
    [-22, -116],
    [270, -116],
    [-22, 116],
    [270, 116],
  ];
  ticks.forEach(([tx, ty]) => {
    ctx.fillStyle = isLight ? '#64748b' : '#94a3b8';
    ctx.beginPath();
    ctx.arc(tx, ty, 2.5, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.textAlign = 'left';
  ctx.fillStyle = isLight ? '#64748b' : '#94a3b8';
  ctx.font = '700 8.5px ui-monospace, Menlo, monospace';
  ctx.fillText(copy.canvasCallouts.laserPlateTitle, -10, -96);

  ctx.fillStyle = isLight ? '#0f172a' : '#f8fafc';
  ctx.font = '800 22px system-ui, "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText(lang === 'zh' ? '苏梨希 · Lyxii' : 'Lyxii / 苏梨希', -10, -64);

  ctx.fillStyle = isLight ? '#0284c7' : '#38bdf8';
  ctx.font = '700 13px ui-monospace, Menlo, monospace';
  ctx.fillText('LYXII.SPACE  //  DEVKIT MK.IV', -10, -38);

  ctx.strokeStyle = isLight ? 'rgba(100, 116, 139, 0.3)' : 'rgba(148, 163, 184, 0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-10, -22);
  ctx.lineTo(258, -22);
  ctx.stroke();

  ctx.fillStyle = isLight ? '#334155' : '#cbd5e1';
  ctx.font = '600 9.5px ui-monospace, Menlo, monospace';
  ctx.fillText('MCU   : STM32 / MSPM0 (Cortex-M)', -10, -4);
  ctx.fillText('SYS   : Rust (lily-nest) · Zero-Copy', -10, 14);
  ctx.fillText('OS    : Arch Linux · Niri Wayland', -10, 32);
  ctx.fillText('GFX   : Canvas 2D / WebGL Pipeline', -10, 50);

  drawRoundedRectPath(ctx, -10, 68, 268, 42, 7);
  ctx.fillStyle = isLight ? 'rgba(2, 132, 199, 0.12)' : 'rgba(56, 189, 248, 0.12)';
  ctx.fill();
  ctx.strokeStyle = isLight ? 'rgba(2, 132, 199, 0.55)' : 'rgba(56, 189, 248, 0.55)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.fillStyle = isLight ? '#0f172a' : '#e0f2fe';
  ctx.font = '700 11px ui-monospace, "PingFang SC", sans-serif';
  ctx.fillText(copy.canvasCallouts.laserPlateHub, 4, 86);
  ctx.fillStyle = isLight ? '#0284c7' : '#7dd3fc';
  ctx.font = '600 8.5px ui-monospace, monospace';
  ctx.fillText('https://www.sulyhub.cn  ->  OPEN PORTAL', 4, 101);
  ctx.restore();

  return canvas;
}
