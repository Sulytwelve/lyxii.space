import { CAT_OLED_BMP, OLED_MODES, OLED_RGB } from '@/data/board-config';
import { clamp } from './geometry';

const MONO = 'ui-monospace,"JetBrains Mono","SF Mono",Menlo,Consolas,monospace';
export const OLED_SIZE = 256;
export const OLED_BACKING_SCALE = 3;
const OLED_COLOR = `rgb(${OLED_RGB[0]},${OLED_RGB[1]},${OLED_RGB[2]})`;
const OLED_DIM_COLOR = `rgba(${OLED_RGB[0]},${OLED_RGB[1]},${OLED_RGB[2]},0.38)`;

export interface OledRenderParams {
  t: number;
  p: number;
  resetT: number;
  oledModeIndex: number;
  mx: number;
  my: number;
  mLast: number;
  fps: number;
  maskName: string;
  themeName: string;
}

function ecg(f: number): number {
  if (f < 0.35) return 0;
  if (f < 0.38) return (-(f - 0.35) / 0.03) * 6;
  if (f < 0.41) return -6 + ((f - 0.38) / 0.03) * 6;
  if (f < 0.44) return 0;
  if (f < 0.46) return ((f - 0.44) / 0.02) * 8;
  if (f < 0.49) return 8 - ((f - 0.46) / 0.03) * 44;
  if (f < 0.52) return -36 + ((f - 0.49) / 0.03) * 48;
  if (f < 0.55) return 12 - ((f - 0.52) / 0.03) * 12;
  if (f < 0.7) return -Math.sin(((f - 0.55) / 0.15) * Math.PI) * 8;
  return 0;
}

export class OledRenderer {
  readonly outputCanvas: HTMLCanvasElement;
  private readonly o: CanvasRenderingContext2D;

  constructor() {
    this.outputCanvas = document.createElement('canvas');
    this.outputCanvas.width = OLED_SIZE * OLED_BACKING_SCALE;
    this.outputCanvas.height = OLED_SIZE * OLED_BACKING_SCALE;
    const o = this.outputCanvas.getContext('2d');
    if (!o) throw new Error('2D context unavailable for OLED output');
    this.o = o;
  }

  private ot(
    s: string,
    x: number,
    y: number,
    size = 16,
    align: CanvasTextAlign = 'left',
    bold = false,
  ) {
    const o = this.o;
    o.font = `${bold ? 'bold ' : ''}${size}px ${MONO}`;
    o.textAlign = align;
    o.textBaseline = 'top';
    o.fillText(s, x, y);
  }

  private invBar(s: string, right?: string) {
    const o = this.o;
    o.fillStyle = OLED_COLOR;
    o.fillRect(0, 0, OLED_SIZE, 22);
    o.save();
    o.globalCompositeOperation = 'destination-out';
    o.fillStyle = '#000';
    this.ot(s, 6, 3, 15, 'left', true);
    if (right) this.ot(right, OLED_SIZE - 6, 3, 15, 'right', true);
    o.restore();
    o.fillStyle = OLED_COLOR;
  }

  private plot(fn: (x: number) => number, x0 = 0, x1 = OLED_SIZE, stroke = 2) {
    const o = this.o;
    let py = Math.round(fn(x0));
    for (let x = x0; x < x1; x++) {
      const y = Math.round(fn(x));
      const a = Math.min(py, y);
      const b = Math.max(py, y);
      o.fillRect(x, a, 1, b - a + stroke);
      py = y;
    }
  }

  private scrBoot(t: number, tb: number) {
    const o = this.o;
    this.ot('LYXII OS', 128, 32, 32, 'center', true);
    this.ot('DEVKIT REV 3.0', 128, 72, 16, 'center');
    const pr = clamp(tb / 1.8, 0, 1);
    o.fillRect(28, 108, 200, 2);
    o.fillRect(28, 126, 200, 2);
    o.fillRect(28, 108, 2, 20);
    o.fillRect(226, 108, 2, 20);
    o.fillRect(32, 112, Math.floor(192 * pr), 12);
    this.ot(
      pr < 1 ? `BOOT ${String(Math.floor(pr * 100)).padStart(3, ' ')}%` : 'READY · HELLO',
      128,
      138,
      16,
      'center',
    );
    this.plot((x) => 208 + ecg((((x * 0.006 - t * 0.55) % 1) + 1) % 1), 0, OLED_SIZE, 2);
    for (let x = 0; x < OLED_SIZE; x += 8) o.fillRect(x, 240, 2, 2);
  }

  private scrBadge(t: number) {
    const o = this.o;
    this.invBar('ID//001', 'SULY');
    o.strokeStyle = OLED_COLOR;
    o.lineWidth = 2;
    o.strokeRect(1, 1, OLED_SIZE - 2, OLED_SIZE - 2);
    CAT_OLED_BMP.forEach((row, y) => {
      for (let x = 0; x < 16; x++) {
        if (row[x] === '#') o.fillRect(12 + x * 6, 40 + y * 6, 6, 6);
      }
    });
    if (Math.floor(t * 1.3) % 6 === 0) o.fillRect(36, 70, 36, 6);
    this.ot('SULY', 120, 36, 32, 'left', true);
    this.ot('梨希', 120, 76, 24, 'left', true);
    this.ot('LYXII', 120, 108, 16);
    o.fillRect(8, 136, 240, 2);
    this.ot('> EMBEDDED / RUST', 10, 146, 16);
    this.ot('> ARCH / CANVAS', 10, 168, 16);
    if (Math.floor(t * 2) % 2) o.fillRect(196, 170, 10, 16);
    for (let x = 12, i = 0; x < 244; i++) {
      const w = 2 + ((i * 7 + 3) % 3) * 2;
      if (i % 2 === 0) o.fillRect(x, 204, w, 32);
      x += w + 2;
    }
  }

  private scrStack(t: number) {
    const o = this.o;
    this.invBar('STACK.CFG', 'v3');
    const L: ReadonlyArray<readonly [string, string, number]> = [
      ['EMBEDDED', 'STM32 MSPM0 ESP32', 0.92],
      ['RUST', 'lily-nest', 0.8],
      ['ARCH LINUX', 'Hyprland / Niri', 0.86],
      ['CANVAS/WEBGL', '2D · shaders', 0.74],
    ];
    o.lineWidth = 2;
    L.forEach(([a, b, v], i) => {
      const y = 30 + i * 56;
      o.strokeRect(7, y + 3, 10, 10);
      if ((t * 2 + i) % 4 > 0.4) o.fillRect(10, y + 6, 4, 4);
      this.ot(a, 24, y, 15, 'left', true);
      this.ot(b, 24, y + 20, 14);
      const w = Math.round(60 * clamp(v + Math.sin(t * 2 + i) * 0.04, 0, 1));
      o.strokeRect(187, y + 3, 62, 10);
      o.fillRect(188, y + 4, w, 8);
    });
  }

  private scrScope(t: number, mx: number, my: number, mLast: number) {
    const o = this.o;
    this.invBar('SCOPE 2CH', 'RUN');
    o.fillStyle = OLED_DIM_COLOR;
    for (let x = 0; x < OLED_SIZE; x += 16) {
      for (let y = 48; y < 232; y += 16) o.fillRect(x, y, 2, 2);
    }
    for (let x = 0; x < OLED_SIZE; x += 4) o.fillRect(x, 132, 2, 2);
    o.fillStyle = OLED_COLOR;
    const auto = t - mLast > 4;
    const ax = auto ? 0.5 + 0.4 * Math.sin(t * 0.5) : mx;
    const ay = auto ? 0.5 + 0.4 * Math.cos(t * 0.37) : my;
    const f1 = 2 + ax * 10;
    const f2 = 1 + ax * 4;
    const amp = 8 + ay * 32;
    this.plot((x) => (Math.sin(((x / OLED_SIZE) * f1 - t * 1.6) * Math.PI * 2) > 0 ? 48 : 100));
    this.plot(
      (x) =>
        184 -
        Math.sin(((x / OLED_SIZE) * f2 - t * 0.9) * Math.PI * 2) * amp -
        Math.sin(((x / OLED_SIZE) * f2 * 3 + t) * Math.PI * 2) * amp * 0.18,
    );
    this.ot('CH1', 4, 28, 15);
    this.ot('CH2', 4, 136, 15);
    this.ot(`${(f1 * 12.5).toFixed(0)}kHz`, 252, 28, 15, 'right');
    this.ot(`${(amp / 20).toFixed(2)}V`, 252, 136, 15, 'right');
    this.ot(auto ? 'MOVE POINTER ↔' : 'T:50us  TRIG↑', 128, 236, 15, 'center');
  }

  private scrUart(t: number) {
    const o = this.o;
    this.invBar('UART1 115200', 'TX');
    const k = Math.floor(t * 6);
    for (let r = 0; r < 9; r++) {
      let s = '';
      for (let j = 0; j < 6; j++) {
        const v = (Math.imul(k + r, 2654435761) >>> (j * 5)) & 255;
        s += v.toString(16).padStart(2, '0').toUpperCase() + ' ';
      }
      this.ot(s.trimEnd(), 4, 30 + r * 22, 15);
    }
    if (k % 2) o.fillRect(240, 228, 10, 16);
  }

  private scrBus(t: number) {
    const o = this.o;
    this.invBar('EXT BUS 2x18', 'J4');
    o.lineWidth = 2;
    for (let r = 0; r < 2; r++) {
      for (let i = 0; i < 18; i++) {
        const x = 8 + i * 14;
        const y = 40 + r * 16;
        const on = Math.sin(t * 4 - i * 0.5 + r) > 0;
        if (on) o.fillRect(x, y, 10, 10);
        else o.strokeRect(x + 1, y + 1, 8, 8);
      }
    }
    this.ot('ALL GPIO BROKEN OUT', 128, 84, 15, 'center');
    o.fillRect(8, 112, 240, 2);
    this.ot('HOST', 8, 124, 15, 'left', true);
    this.ot('sulyhub.cn', 248, 124, 15, 'right');
    this.ot('NAME', 8, 148, 15, 'left', true);
    this.ot('梨窝', 248, 144, 20, 'right', true);
    this.ot('LINK', 8, 174, 15, 'left', true);
    this.ot(Math.floor(t * 2) % 2 ? 'READY ▶' : 'READY', 248, 174, 15, 'right');
    this.ot('[ JUMP → ]', 128, 216, 20, 'center', true);
  }

  private scrSys(t: number, fps: number, maskName: string, themeName: string) {
    const o = this.o;
    this.invBar('SYSMON', `${fps}FPS`);
    const up = Math.floor(t);
    const hh = String(Math.floor(up / 3600)).padStart(2, '0');
    const mm = String(Math.floor(up / 60) % 60).padStart(2, '0');
    const ss = String(up % 60).padStart(2, '0');
    const rows: ReadonlyArray<readonly [string, string]> = [
      ['UPTIME', `${hh}:${mm}:${ss}`],
      ['CORE', '72 MHz'],
      ['VDD', `${(3.3 + Math.sin(t * 3) * 0.004).toFixed(3)}V`],
      ['TEMP', `${(36.4 + Math.sin(t * 0.3) * 0.3).toFixed(1)}C`],
      ['MASK', maskName],
      ['THEME', themeName.toUpperCase()],
    ];
    rows.forEach(([a, b], i) => {
      this.ot(a, 6, 32 + i * 24, 15, 'left', true);
      this.ot(b, 250, 32 + i * 24, 15, 'right');
    });
    for (let x = 0; x < OLED_SIZE; x += 2) {
      const h = Math.round(12 + 10 * Math.sin(x * 0.1 + t * 3) * Math.sin(x * 0.025 - t));
      o.fillRect(x, 248 - h, 2, 2);
    }
  }

  render(params: OledRenderParams) {
    const { t, p, resetT, oledModeIndex, mx, my, mLast, fps, maskName, themeName } = params;
    const o = this.o;
    o.setTransform(1, 0, 0, 1, 0, 0);
    o.clearRect(0, 0, this.outputCanvas.width, this.outputCanvas.height);

    const sr = t - resetT;
    if (sr < 0.35) {
      return;
    }

    o.setTransform(OLED_BACKING_SCALE, 0, 0, OLED_BACKING_SCALE, 0, 0);
    o.fillStyle = OLED_COLOR;
    o.strokeStyle = OLED_COLOR;
    o.lineWidth = 2;

    if (sr < 2.4) {
      this.scrBoot(t, sr - 0.35);
    } else {
      let m: string = OLED_MODES[oledModeIndex] ?? 'AUTO';
      if (m === 'AUTO') {
        m =
          p < 0.2
            ? 'BOOT'
            : p < 0.29
              ? 'BADGE'
              : p < 0.38
                ? 'STACK'
                : p < 0.56
                  ? 'SCOPE'
                  : p < 0.78
                    ? 'UART'
                    : 'BUS';
      }
      switch (m) {
        case 'BOOT':
          this.scrBoot(t, t);
          break;
        case 'BADGE':
          this.scrBadge(t);
          break;
        case 'STACK':
          this.scrStack(t);
          break;
        case 'SCOPE':
          this.scrScope(t, mx, my, mLast);
          break;
        case 'UART':
          this.scrUart(t);
          break;
        case 'BUS':
          this.scrBus(t);
          break;
        case 'SYSMON':
          this.scrSys(t, fps, maskName, themeName);
          break;
      }
    }
  }
}
