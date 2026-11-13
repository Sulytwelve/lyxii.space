import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BOARD_HEIGHT,
  BOARD_WIDTH,
  BUTTONS,
  HOLES,
  HOST_URL,
  MASKS,
  MASK_ORDER,
  OLED_MODES,
  SCROLL_PHASES,
  UART_BOOT_LOGS,
} from '@/data/board-config';
import {
  StaticBoardCache,
  boardToScreen,
  camTarget,
  fitRect,
  getAvailRect,
  screenToBoard,
} from '@/lib/pcb/dynamic-renderer';
import { OLED_BACKING_SCALE, OLED_SIZE } from '@/lib/pcb/oled-renderer';
import {
  buildBoardLayout,
  chamfer,
  clamp,
  mkPath,
  rgba,
  smooth,
  subPath,
} from '@/lib/pcb/geometry';

test('board-config payload matches specification', () => {
  assert.equal(MASK_ORDER.length, 5);
  for (const key of MASK_ORDER) {
    assert.ok(MASKS[key].mask.startsWith('#'));
    assert.ok(MASKS[key].silk.startsWith('#'));
  }
  assert.equal(SCROLL_PHASES.length, 4);
  assert.equal(OLED_SIZE, 256);
  assert.equal(OLED_BACKING_SCALE, 3);
  assert.ok(SCROLL_PHASES[1].desc.includes('256×256'));
  assert.equal(UART_BOOT_LOGS.length, 6);
  assert.equal(HOST_URL, 'https://www.sulyhub.cn');
  assert.deepEqual(
    BUTTONS.map((b) => b.id),
    ['KEY1', 'KEY2', 'NRST', 'BOOT0'],
  );
  assert.deepEqual(OLED_MODES, ['AUTO', 'BADGE', 'STACK', 'SCOPE', 'SYSMON']);
  assert.equal(HOLES.length, 4);
  for (const [hx, hy] of HOLES) {
    assert.ok(hx > 0 && hx < BOARD_WIDTH);
    assert.ok(hy > 0 && hy < BOARD_HEIGHT);
  }
});

test('geometry helpers handle edge cases and bounds', () => {
  assert.equal(clamp(-5, 0, 10), 0);
  assert.equal(clamp(15, 0, 10), 10);
  assert.equal(clamp(4, 0, 10), 4);

  assert.equal(smooth(0.2, 0.8, 0.1), 0);
  assert.equal(smooth(0.2, 0.8, 0.9), 1);
  assert.ok(Math.abs(smooth(0.2, 0.8, 0.5) - 0.5) < 1e-12);

  assert.equal(rgba('#FF5B1F', 0.5), 'rgba(255,91,31,0.5)');

  // chamfer with < 3 points returns copy
  const shortPts = [
    [0, 0],
    [10, 0],
  ] as const;
  assert.deepEqual(chamfer([...shortPts]), [...shortPts]);

  // chamfer with duplicate zero-distance point does not produce NaN
  const dupPts = chamfer([
    [0, 0],
    [0, 0],
    [20, 0],
  ]);
  for (const [x, y] of dupPts) {
    assert.ok(Number.isFinite(x) && Number.isFinite(y));
  }

  // subPath extraction stays inside bounds
  const path = mkPath([
    [0, 0],
    [100, 0],
    [100, 100],
  ]);
  assert.equal(path.len, 200);
  const seg = subPath(path, 50, 150);
  assert.deepEqual(seg[0], [50, 0]);
  assert.deepEqual(seg[seg.length - 1], [100, 50]);
});

test('buildBoardLayout generates all traces, vias, and named flow paths', () => {
  const layout = buildBoardLayout();
  assert.ok(layout.traces.length > 50);
  assert.ok(layout.vias.length > 60);

  const requiredFlows = ['vbus', 'vin', 'rail', 'usb', 'uart', 'uartU3', 'spi', 'fan', 'i2c', 'usr'];
  for (const name of requiredFlows) {
    assert.ok(Array.isArray(layout.flows[name]), `missing flow ${name}`);
    assert.ok(layout.flows[name].length > 0, `empty flow ${name}`);
    for (const fp of layout.flows[name]) {
      assert.ok(fp.len > 0 && Number.isFinite(fp.len));
    }
  }
});

test('camera math frames desktop and mobile viewports without NaN or clipping', () => {
  const desktop = { W: 1440, H: 900, dpr: 2, mobile: false, cardWidth: 400, cardHeight: 480 };
  const mobile = { W: 390, H: 844, dpr: 3, mobile: true, cardWidth: 390, cardHeight: 371 };

  for (const p of [0, 0.17, 0.25, 0.45, 0.53, 0.75, 0.83, 1]) {
    for (const vp of [desktop, mobile]) {
      const cam = camTarget(p, vp);
      assert.ok(Number.isFinite(cam.cx));
      assert.ok(Number.isFinite(cam.cy));
      assert.ok(Number.isFinite(cam.ls));
      const s = Math.exp(cam.ls);
      assert.ok(s > 0.05 && s < 20);

      // Round-trip screenToBoard <-> boardToScreen
      const [sx, sy] = boardToScreen(BOARD_WIDTH / 2, BOARD_HEIGHT / 2, cam, s, vp.W, vp.H);
      const [bx, by] = screenToBoard(sx, sy, cam, s, vp.W, vp.H);
      assert.ok(Math.abs(bx - BOARD_WIDTH / 2) < 1e-6);
      assert.ok(Math.abs(by - BOARD_HEIGHT / 2) < 1e-6);
    }
  }

  // Tiny viewport boundary guard
  const tiny = { W: 200, H: 200, dpr: 1, mobile: true, cardWidth: 200, cardHeight: 150 };
  const avail = getAvailRect(tiny, true);
  assert.ok(avail.w >= 120 && avail.h >= 120);
  const camTiny = fitRect({ x: 0, y: 0, w: BOARD_WIDTH, h: BOARD_HEIGHT }, avail, tiny.W, tiny.H);
  assert.ok(Number.isFinite(camTiny.ls));
});

test('StaticBoardCache only caches once scale settles, avoids tail thrashing, and guards huge canvases', () => {
  const noop = () => {};
  let drawCount = 0;
  const mockCtx = new Proxy(
    {},
    {
      get(_target, prop) {
        if (prop === 'createLinearGradient' || prop === 'createRadialGradient') {
          return () => ({ addColorStop: noop });
        }
        if (prop === 'setTransform') {
          return () => {
            drawCount += 1;
          };
        }
        return noop;
      },
    },
  );
  const origDoc = globalThis.document;
  const origPath2D = globalThis.Path2D;
  globalThis.Path2D = class MockPath2D {} as unknown as typeof Path2D;
  globalThis.document = {
    createElement: () => ({
      width: 0,
      height: 0,
      getContext: () => mockCtx,
    }),
  } as unknown as Document;

  try {
    const layout = buildBoardLayout();
    const cache = new StaticBoardCache();

    // Unstable / changing q returns null so direct vector rendering is used
    assert.equal(cache.get(1.2, 'purple', layout), null);
    assert.equal(cache.get(1.25, 'purple', layout), null);
    // Gradual creep (> 0.00015 per frame) stays uncached and never builds offscreen bitmap
    assert.equal(cache.get(1.2503, 'purple', layout), null);
    assert.equal(cache.get(1.2506, 'purple', layout), null);
    assert.equal(drawCount, 0);

    // Needs >= 2 stable frames after q settles
    assert.equal(cache.get(1.25065, 'purple', layout), null);
    const hit1 = cache.get(1.25065, 'purple', layout);
    assert.ok(hit1 !== null);
    assert.equal(hit1.level, 1.25065);
    assert.equal(drawCount, 1);

    // Micro-jitter <= 0.00015 reuses existing bitmap without rebuilding
    const hit2 = cache.get(1.25075, 'purple', layout);
    assert.ok(hit2 !== null);
    assert.equal(drawCount, 1);

    // Extreme zoom beyond MAX_CACHE_DIM returns null
    assert.equal(cache.get(10, 'purple', layout), null);
    assert.equal(cache.get(10, 'purple', layout), null);
    assert.equal(cache.get(10, 'purple', layout), null);
  } finally {
    globalThis.document = origDoc;
    globalThis.Path2D = origPath2D;
  }
});
