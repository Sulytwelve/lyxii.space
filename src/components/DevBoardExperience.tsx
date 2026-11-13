'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BOARD_HEIGHT,
  BOARD_WIDTH,
  BUTTONS,
  HOLES,
  MASKS,
  OLED_MODES,
  STORAGE_KEYS,
  UART_BOOT_LOGS,
} from '@/data/board-config';
import type {
  ButtonId,
  MaskKey,
  ResolvedTheme,
  ThemePref,
  UartBootEntry,
} from '@/data/board-config';
import { TactAudioEngine } from '@/lib/audio/tact-audio';
import {
  StaticBoardCache,
  boardToScreen,
  camTarget,
  drawDupontWires,
  drawDynamicBoard,
  lerpCam,
} from '@/lib/pcb/dynamic-renderer';
import type { CameraState } from '@/lib/pcb/dynamic-renderer';
import { buildBoardLayout, clamp, rr, smooth } from '@/lib/pcb/geometry';
import { OledRenderer } from '@/lib/pcb/oled-renderer';
import { drawStaticBoard } from '@/lib/pcb/static-renderer';
import { ControlBar } from './ControlBar';
import { StageOverlay } from './StageOverlay';
import { UartMonitor } from './UartMonitor';

const USR_MODE_LABELS = ['PWM BREATHE', 'FAST FLASH', 'SOLID ON'] as const;

function resolveTheme(pref: ThemePref): ResolvedTheme {
  if (pref === 'light' || pref === 'dark') return pref;
  if (typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

export function DevBoardExperience() {
  const [themePref, setThemePref] = useState<ThemePref>('auto');
  const [maskKey, setMaskKey] = useState<MaskKey>('purple');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [phase, setPhase] = useState<number>(0);
  const [scrolled, setScrolled] = useState<boolean>(false);
  const [showJump, setShowJump] = useState<boolean>(false);
  const [logs, setLogs] = useState<UartBootEntry[]>([]);

  const trackRef = useRef<HTMLElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const uartCardRef = useRef<HTMLElement | null>(null);

  const maskRef = useRef<MaskKey>('purple');
  const resolvedThemeRef = useRef<ResolvedTheme>('light');
  const audioRef = useRef<TactAudioEngine | null>(null);
  const prefsLoadedRef = useRef(false);
  const layout = useMemo(() => buildBoardLayout(), []);

  // Mutable animation & hardware state
  const hwRef = useRef({
    t0: 0,
    lastFrame: 0,
    fps: 60,
    fpsAccum: 0,
    fpsFrames: 0,
    cam: { cx: BOARD_WIDTH / 2, cy: BOARD_HEIGHT / 2, ls: 0 } as CameraState,
    camReady: false,
    W: 0,
    H: 0,
    dpr: 1,
    mobile: false,
    currentScale: 1,
    usrMode: 0,
    oledMode: 0,
    txLvl: 0,
    rxLvl: 0,
    resetT: -10,
    pressedAny: false,
    hoverBtn: null as ButtonId | null,
    btnDown: {} as Partial<Record<ButtonId, number>>,
    mx: 0.5,
    my: 0.5,
    mLast: -10,
    uartStreamStarted: false,
  });

  const streamTimersRef = useRef<number[]>([]);

  const clearStreamTimers = useCallback(() => {
    for (const id of streamTimersRef.current) {
      window.clearTimeout(id);
    }
    streamTimersRef.current = [];
  }, []);

  const formatRelTime = useCallback(() => {
    const t = Math.max(0, (performance.now() - hwRef.current.t0) / 1000);
    return `${t.toFixed(3)}s`;
  }, []);

  const appendLog = useCallback((entry: UartBootEntry) => {
    setLogs((prev) => [...prev.slice(-60), entry]);
    hwRef.current.txLvl = 1;
  }, []);

  const startBootStream = useCallback(
    (prefixIrq = false) => {
      clearStreamTimers();
      if (prefixIrq) {
        setLogs([
          {
            time: formatRelTime(),
            text: '[IRQ] External Reset Triggered',
            kind: 'irq',
          },
        ]);
      }
      const baseDelay = prefixIrq ? 450 : 60;
      UART_BOOT_LOGS.forEach((line, idx) => {
        const timer = window.setTimeout(() => {
          setLogs((prev) => [...prev.slice(-60), line]);
          hwRef.current.txLvl = 1;
        }, baseDelay + idx * 140);
        streamTimersRef.current.push(timer);
      });
    },
    [clearStreamTimers, formatRelTime],
  );

  // Sync persisted preferences after hydration without clobbering saved theme
  useEffect(() => {
    const syncTimer = window.setTimeout(() => {
      let initialTheme: ThemePref = 'auto';
      try {
        const savedTheme = localStorage.getItem(STORAGE_KEYS.theme);
        if (savedTheme === 'auto' || savedTheme === 'light' || savedTheme === 'dark') {
          initialTheme = savedTheme;
          setThemePref(savedTheme);
        }
        const savedMask = localStorage.getItem(STORAGE_KEYS.mask);
        if (savedMask && savedMask in MASKS) {
          const mk = savedMask as MaskKey;
          setMaskKey(mk);
          maskRef.current = mk;
        }
        const savedSnd = localStorage.getItem(STORAGE_KEYS.sound);
        if (savedSnd === '0' || savedSnd === '1') {
          const enabled = savedSnd === '1';
          setSoundEnabled(enabled);
          audioRef.current?.setEnabled(enabled);
        }
      } catch {
        // Ignore storage errors in restricted contexts
      }
      prefsLoadedRef.current = true;
      const resolved = resolveTheme(initialTheme);
      resolvedThemeRef.current = resolved;
      document.documentElement.dataset.theme = resolved;
      document.documentElement.dataset.pref = initialTheme;
    }, 0);
    return () => window.clearTimeout(syncTimer);
  }, []);

  // Apply theme attribute & watch system color-scheme
  useEffect(() => {
    const apply = () => {
      const resolved = resolveTheme(themePref);
      resolvedThemeRef.current = resolved;
      document.documentElement.dataset.theme = resolved;
      document.documentElement.dataset.pref = themePref;
    };
    if (prefsLoadedRef.current) {
      apply();
    }

    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => {
      if (prefsLoadedRef.current && themePref === 'auto') apply();
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [themePref]);

  const handleThemeChange = useCallback((next: ThemePref) => {
    prefsLoadedRef.current = true;
    setThemePref(next);
    try {
      localStorage.setItem(STORAGE_KEYS.theme, next);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const handleMaskChange = useCallback((next: MaskKey) => {
    setMaskKey(next);
    maskRef.current = next;
    try {
      localStorage.setItem(STORAGE_KEYS.mask, next);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const handleSoundToggle = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      audioRef.current?.setEnabled(next);
      try {
        localStorage.setItem(STORAGE_KEYS.sound, next ? '1' : '0');
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const triggerButton = useCallback(
    (id: ButtonId) => {
      const hw = hwRef.current;
      const t = (performance.now() - hw.t0) / 1000;
      hw.pressedAny = true;
      hw.btnDown[id] = t;

      if (id === 'KEY1') {
        hw.usrMode = (hw.usrMode + 1) % 3;
        hw.rxLvl = 0.85;
        audioRef.current?.playClick('KEY1');
        appendLog({
          time: formatRelTime(),
          text: `[EVT] KEY1 -> USR LED: ${USR_MODE_LABELS[hw.usrMode]}`,
          kind: 'evt',
        });
      } else if (id === 'KEY2') {
        hw.oledMode = (hw.oledMode + 1) % OLED_MODES.length;
        hw.txLvl = 0.85;
        audioRef.current?.playClick('KEY2');
        appendLog({
          time: formatRelTime(),
          text: `[EVT] KEY2 -> OLED MODE: ${OLED_MODES[hw.oledMode]}`,
          kind: 'evt',
        });
      } else if (id === 'NRST') {
        hw.resetT = t;
        hw.uartStreamStarted = true;
        audioRef.current?.playResetBoot();
        startBootStream(true);
      } else {
        hw.rxLvl = 0.65;
        audioRef.current?.playClick('BOOT0');
        appendLog({
          time: formatRelTime(),
          text: '[EVT] BOOT0 sampled LOW (Flash boot)',
          kind: 'evt',
        });
      }
    },
    [appendLog, formatRelTime, startBootStream],
  );

  // Main Canvas + Scrollytelling + Hardware Loop
  useEffect(() => {
    const cvs = canvasRef.current;
    const track = trackRef.current;
    const card = uartCardRef.current;
    if (!cvs || !track || !card) return;

    const ctx = cvs.getContext('2d');
    if (!ctx) return;

    const audio = new TactAudioEngine();
    audio.setEnabled(soundEnabled);
    audioRef.current = audio;

    const oled = new OledRenderer();
    const staticCache = new StaticBoardCache();
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const hw = hwRef.current;
    hw.t0 = performance.now();
    hw.lastFrame = hw.t0;

    let lastPhase = -1;
    let lastScrolled = false;
    let lastJump = false;

    const resize = () => {
      const rect = cvs.getBoundingClientRect();
      hw.W = rect.width > 0 ? rect.width : window.innerWidth;
      hw.H = rect.height > 0 ? rect.height : window.innerHeight;
      hw.dpr = Math.min(window.devicePixelRatio || 1, 3);
      hw.mobile = window.innerWidth < 900;
      const targetW = Math.round(hw.W * hw.dpr);
      const targetH = Math.round(hw.H * hw.dpr);
      if (cvs.width !== targetW) cvs.width = targetW;
      if (cvs.height !== targetH) cvs.height = targetH;
    };
    resize();
    window.addEventListener('resize', resize);
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    resizeObserver?.observe(cvs);

    const hitTestButton = (clientX: number, clientY: number): ButtonId | null => {
      const s = hw.currentScale;
      const hitRadiusPx = hw.mobile ? Math.max(28, 34 * s) : Math.max(18, 30 * s);
      let best: ButtonId | null = null;
      let bestDist = hitRadiusPx;
      for (const b of BUTTONS) {
        const [bx, by] = boardToScreen(b.x, b.y, hw.cam, s, hw.W, hw.H);
        const dist = Math.hypot(clientX - bx, clientY - by);
        if (dist <= bestDist) {
          bestDist = dist;
          best = b.id;
        }
      }
      return best;
    };

    const onPointerMove = (e: PointerEvent) => {
      const t = (performance.now() - hw.t0) / 1000;
      if (hw.W > 0 && hw.H > 0) {
        hw.mx = clamp(e.clientX / hw.W, 0, 1);
        hw.my = clamp(e.clientY / hw.H, 0, 1);
        hw.mLast = t;
      }
      if (e.pointerType !== 'touch') {
        const hit = hitTestButton(e.clientX, e.clientY);
        hw.hoverBtn = hit;
        cvs.style.cursor = hit ? 'pointer' : 'default';
      }
    };

    const onPointerLeave = () => {
      hw.hoverBtn = null;
      cvs.style.cursor = 'default';
    };

    const onCanvasClick = (e: MouseEvent) => {
      const hit = hitTestButton(e.clientX, e.clientY);
      if (hit) triggerButton(hit);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.key === '1') triggerButton('KEY1');
      else if (e.key === '2') triggerButton('KEY2');
      else if (e.key === 'r' || e.key === 'R') triggerButton('NRST');
    };

    cvs.addEventListener('pointermove', onPointerMove);
    cvs.addEventListener('pointerleave', onPointerLeave);
    cvs.addEventListener('click', onCanvasClick);
    window.addEventListener('keydown', onKeyDown);

    let rafId = 0;
    const loop = (ts: number) => {
      const nextDpr = Math.min(window.devicePixelRatio || 1, 3);
      if (nextDpr !== hw.dpr) resize();

      const dt = Math.min(0.05, Math.max(0.001, (ts - hw.lastFrame) / 1000));
      hw.lastFrame = ts;
      const t = (ts - hw.t0) / 1000;

      // FPS counter for OLED SYSMON
      hw.fpsAccum += dt;
      hw.fpsFrames += 1;
      if (hw.fpsAccum >= 0.4) {
        hw.fps = Math.round(hw.fpsFrames / hw.fpsAccum);
        hw.fpsAccum = 0;
        hw.fpsFrames = 0;
      }

      // Scrollytelling progress
      const maxScroll = Math.max(1, track.offsetHeight - hw.H);
      const rect = track.getBoundingClientRect();
      const p = clamp(-rect.top / maxScroll, 0, 1);

      const nextPhase = p < 0.2 ? 0 : p < 0.48 ? 1 : p < 0.78 ? 2 : 3;
      if (nextPhase !== lastPhase) {
        lastPhase = nextPhase;
        setPhase(nextPhase);
      }

      const nextScrolled = p > 0.02;
      if (nextScrolled !== lastScrolled) {
        lastScrolled = nextScrolled;
        setScrolled(nextScrolled);
      }

      const nextJump = p >= 0.78;
      if (nextJump !== lastJump) {
        lastJump = nextJump;
        setShowJump(nextJump);
      }

      // UART card slide-in & live boot telemetry stream
      const r = smooth(0.47, 0.56, p);
      if (!hw.uartStreamStarted && p >= 0.47) {
        hw.uartStreamStarted = true;
        startBootStream(false);
      }
      if (r <= 0.005) {
        card.style.visibility = 'hidden';
      } else {
        card.style.visibility = 'visible';
        card.style.transform = hw.mobile
          ? `translate3d(0,${(1 - r) * 105}%,0)`
          : `translate3d(${(1 - r) * 115}%,-50%,0)`;
      }

      // LED activity decay + periodic UART TX blink during UART phase
      hw.txLvl = Math.max(0, hw.txLvl - dt * 3.8);
      hw.rxLvl = Math.max(0, hw.rxLvl - dt * 3.8);
      if (p >= 0.48 && p < 0.78 && Math.sin(t * 14) > 0.72) {
        hw.txLvl = Math.max(hw.txLvl, 0.78);
      }

      // Camera target & Lerp damping
      const metrics = {
        W: hw.W,
        H: hw.H,
        dpr: hw.dpr,
        mobile: hw.mobile,
        cardWidth: card.offsetWidth || 360,
        cardHeight: card.offsetHeight || 300,
      };
      const target = camTarget(p, metrics);
      if (!hw.camReady || reduceMotion) {
        hw.cam = target;
        hw.camReady = true;
      } else {
        const k = 1 - Math.exp(-9 * dt);
        const next = lerpCam(hw.cam, target, k);
        if (
          Math.abs(next.cx - target.cx) < 0.015 &&
          Math.abs(next.cy - target.cy) < 0.015 &&
          Math.abs(next.ls - target.ls) < 0.00008
        ) {
          hw.cam = target;
        } else {
          hw.cam = next;
        }
      }
      const s = Math.exp(hw.cam.ls);
      hw.currentScale = s;

      // Render 256x256 OLED (3x supersampled backing buffer)
      const activeMask = maskRef.current;
      oled.render({
        t,
        p,
        resetT: hw.resetT,
        oledModeIndex: hw.oledMode,
        mx: hw.mx,
        my: hw.my,
        mLast: hw.mLast,
        fps: hw.fps,
        maskName: MASKS[activeMask].name,
        themeName: resolvedThemeRef.current,
      });

      // Clear & transform canvas to board coordinates using exact backing-store DPR
      const effDpr = hw.W > 0 ? cvs.width / hw.W : hw.dpr;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, cvs.width, cvs.height);

      const q = s * effDpr;
      const rawTx = effDpr * (hw.W / 2 - hw.cam.cx * s);
      const rawTy = effDpr * (hw.H / 2 - hw.cam.cy * s);
      const cached = staticCache.get(q, activeMask, layout);
      const tx = cached ? Math.round(rawTx) : rawTx;
      const ty = cached ? Math.round(rawTy) : rawTy;

      ctx.setTransform(q, 0, 0, q, tx, ty);

      // Ambient board drop shadow (punch out mounting holes via evenodd)
      ctx.save();
      ctx.shadowColor =
        resolvedThemeRef.current === 'dark' ? 'rgba(0,0,0,.62)' : 'rgba(22,30,44,.22)';
      ctx.shadowBlur = 32 * q;
      ctx.shadowOffsetY = 16 * q;
      rr(ctx, 0, 0, BOARD_WIDTH, BOARD_HEIGHT, 26);
      for (const [hx, hy] of HOLES) {
        ctx.moveTo(hx + 8.5, hy);
        ctx.arc(hx, hy, 8.5, 0, Math.PI * 2);
      }
      ctx.fillStyle = MASKS[activeMask].mask;
      ctx.fill('evenodd');
      ctx.restore();

      // Static PCB layer (exact 1:1 device-pixel cache when settled, direct vectors otherwise)
      if (cached) {
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(cached.canvas, tx - cached.ox, ty - cached.oy);
        ctx.restore();
      } else {
        drawStaticBoard(ctx, MASKS[activeMask], layout);
      }

      // Dynamic layer (flows, LEDs, OLED, tactile buttons, reset flash)
      drawDynamicBoard(ctx, {
        t,
        p,
        s,
        dpr: effDpr,
        resetT: hw.resetT,
        usrMode: hw.usrMode,
        txLvl: hw.txLvl,
        rxLvl: hw.rxLvl,
        pressedAny: hw.pressedAny,
        hoverBtn: hw.hoverBtn,
        btnDown: hw.btnDown,
        camCx: hw.cam.cx,
        layout,
        oledCanvas: oled.outputCanvas,
      });

      // Screen-space DuPont catenary wires connecting J3 header to UART card
      ctx.setTransform(effDpr, 0, 0, effDpr, 0, 0);
      const cardRect = r > 0.01 ? card.getBoundingClientRect() : null;
      drawDupontWires(ctx, t, hw.cam, s, hw.W, hw.H, hw.mobile, r, cardRect);

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      resizeObserver?.disconnect();
      cvs.removeEventListener('pointermove', onPointerMove);
      cvs.removeEventListener('pointerleave', onPointerLeave);
      cvs.removeEventListener('click', onCanvasClick);
      window.removeEventListener('keydown', onKeyDown);
      clearStreamTimers();
      audio.dispose();
      audioRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout, startBootStream, triggerButton, clearStreamTimers]);

  return (
    <>
      <ControlBar
        themePref={themePref}
        onThemeChange={handleThemeChange}
        maskKey={maskKey}
        onMaskChange={handleMaskChange}
        soundEnabled={soundEnabled}
        onSoundToggle={handleSoundToggle}
      />

      <StageOverlay phase={phase} scrolled={scrolled} />

      <main id="track" ref={trackRef}>
        <div className="stage">
          <canvas
            id="pcb"
            ref={canvasRef}
            aria-label="LYXII-DEVKIT REV 3.0 交互式开发板。按键 KEY1、KEY2、NRST 可点击。"
          />
        </div>
      </main>

      <UartMonitor ref={uartCardRef} logs={logs} showJump={showJump} />
    </>
  );
}
