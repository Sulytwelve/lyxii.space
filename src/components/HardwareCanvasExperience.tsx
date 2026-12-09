'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  OLED_STACK_ORDER,
  PAD_FINISHES,
  PALETTE_ORDER,
  SOLDER_MASK_PALETTES,
  STAGES,
  WAVE_MODE_ORDER,
  type GpioPinSpec,
  type Language,
  type OledStackId,
  type PadFinish,
  type PaletteId,
  type ThemeMode,
  type ThemePreference,
  type WaveModeId,
} from '@/data/board-config';
import { TRANSLATIONS, type UartLogEntry, type UartLogKey } from '@/data/i18n';
import { tactAudio } from '@/lib/audio/tact-audio';
import {
  hitTestHardware,
  renderHardwareFrame,
  type HitTestResult,
  type StaticLayerCache,
} from '@/lib/pcb/dynamic-renderer';
import { evaluateCamera } from '@/lib/pcb/geometry';
import { OledDisplayRenderer } from '@/lib/pcb/oled-renderer';
import {
  renderBackChassisCanvas,
  renderHeatSinkCanvas,
  renderStaticPcbCanvas,
  renderTopShellCanvas,
} from '@/lib/pcb/static-renderer';
import { ControlDock } from './ControlDock';
import styles from './Hud.module.css';
import { StageOverlay } from './StageOverlay';
import { TopHud } from './TopHud';

function randomHexFrame(seed: number): string {
  const b1 = ((seed * 37) & 0xff).toString(16).padStart(2, '0').toUpperCase();
  const b2 = ((seed * 91 + 19) & 0xff).toString(16).padStart(2, '0').toUpperCase();
  const b3 = ((seed * 53 + 7) & 0xff).toString(16).padStart(2, '0').toUpperCase();
  return `A5 4C ${b1} ${b2} ${b3} 5A`;
}

export function HardwareCanvasExperience() {
  const [lang, setLang] = useState<Language>('zh');
  const [themePref, setThemePref] = useState<ThemePreference>('system');
  const [systemTheme, setSystemTheme] = useState<ThemeMode>('light');
  const resolvedTheme: ThemeMode = themePref === 'system' ? systemTheme : themePref;
  const [paletteId, setPaletteId] = useState<PaletteId>('black');
  const [padFinish, setPadFinish] = useState<PadFinish>('enig');
  const [stackId, setStackId] = useState<OledStackId>('embedded');
  const [waveMode, setWaveMode] = useState<WaveModeId>('telemetry');
  const [activeStageId, setActiveStageId] = useState<string>('assembled');
  const [uartPaused, setUartPaused] = useState<boolean>(false);
  const [audioEnabled, setAudioEnabled] = useState<boolean>(true);
  const [hoveredGpio, setHoveredGpio] = useState<GpioPinSpec | null>(null);
  const [cursorPointer, setCursorPointer] = useState<boolean>(false);
  const [logs, setLogs] = useState<UartLogEntry[]>(() => [
    {
      id: 1,
      timeSec: 0.042,
      dir: 'SYS',
      key: 'boot',
      hex: 'A5 4C 01 00 42 5A',
    },
  ]);

  const trackRef = useRef<HTMLDivElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const zoomMetricRef = useRef<HTMLSpanElement | null>(null);

  const targetScrollRef = useRef(0);
  const smoothScrollRef = useRef(0);
  const startTimeRef = useRef<number | null>(null);
  const txFlashRef = useRef(0);
  const rxFlashRef = useRef(0);
  const pingPulseRef = useRef(0);
  const encoderStepsRef = useRef(0);
  const pressedSwitchRef = useRef<'sw1' | 'sw2' | 'sw3' | 'sw4' | null>(null);
  const hoveredTargetRef = useRef<HitTestResult | null>(null);
  const hoveredGpioRef = useRef<GpioPinSpec | null>(null);
  const activeStageRef = useRef<string>('assembled');
  const logSeqRef = useRef<number>(2);
  const fpsEstimateRef = useRef<number>(60);

  const langRef = useRef<Language>(lang);
  const themeRef = useRef<ThemeMode>(resolvedTheme);
  const paletteIdRef = useRef<PaletteId>(paletteId);
  const padFinishRef = useRef<PadFinish>(padFinish);
  const stackIdRef = useRef<OledStackId>(stackId);
  const waveModeRef = useRef<WaveModeId>(waveMode);
  const uartPausedRef = useRef<boolean>(uartPaused);
  const logsRef = useRef<UartLogEntry[]>(logs);

  langRef.current = lang;
  themeRef.current = resolvedTheme;
  paletteIdRef.current = paletteId;
  padFinishRef.current = padFinish;
  stackIdRef.current = stackId;
  waveModeRef.current = waveMode;
  uartPausedRef.current = uartPaused;
  logsRef.current = logs;

  const oledRendererRef = useRef<OledDisplayRenderer | null>(null);
  const staticCacheRef = useRef<StaticLayerCache | null>(null);
  const cachedKeyRef = useRef<string | null>(null);

  useEffect(() => {
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
    document.title = TRANSLATIONS[lang].metaTitle;
  }, [lang]);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const sync = () => {
      const next: ThemeMode = mq.matches ? 'dark' : 'light';
      setSystemTheme(next);
    };
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    if (themePref === 'system') {
      document.documentElement.removeAttribute('data-theme');
    } else {
      document.documentElement.dataset.theme = themePref;
    }
  }, [themePref]);

  const pulseLeds = useCallback((dir: 'SYS' | 'TX>' | 'RX<') => {
    if (dir === 'TX>' || dir === 'SYS') txFlashRef.current = 1.0;
    if (dir === 'RX<' || dir === 'SYS') rxFlashRef.current = 1.0;
  }, []);

  const appendUartLog = useCallback(
    (
      dir: 'SYS' | 'TX>' | 'RX<',
      key: UartLogKey,
      params?: Record<string, string | number>,
      force = false
    ) => {
      pulseLeds(dir);
      if (uartPausedRef.current && !force) return;
      const seq = logSeqRef.current++;
      const nowSec =
        startTimeRef.current !== null ? (performance.now() - startTimeRef.current) / 1000 : 0.1;
      const entry: UartLogEntry = {
        id: seq,
        timeSec: nowSec,
        dir,
        key,
        params,
        hex: randomHexFrame(seq),
      };
      setLogs((prev) => {
        const next = prev.length >= 40 ? prev.slice(prev.length - 39) : prev;
        return [...next, entry];
      });
    },
    [pulseLeds]
  );

  const handleSelectPalette = useCallback(
    (nextId: PaletteId) => {
      setPaletteId(nextId);
      tactAudio.playSwitchClick(0.95);
      appendUartLog('TX>', 'sw_mask', { maskId: nextId }, true);
    },
    [appendUartLog]
  );

  const handleSelectPadFinish = useCallback(
    (nextFinish: PadFinish) => {
      setPadFinish(nextFinish);
      tactAudio.playSwitchClick(1.02);
      appendUartLog('TX>', 'sw_finish', { finishId: nextFinish }, true);
    },
    [appendUartLog]
  );

  const handleTriggerSwitch = useCallback(
    (id: 'sw1' | 'sw2' | 'sw3' | 'sw4') => {
      pressedSwitchRef.current = id;
      window.setTimeout(() => {
        if (pressedSwitchRef.current === id) pressedSwitchRef.current = null;
      }, 130);

      if (id === 'sw1') {
        tactAudio.playSwitchClick(1.08);
        setStackId((prev) => {
          const next = OLED_STACK_ORDER[(OLED_STACK_ORDER.indexOf(prev) + 1) % OLED_STACK_ORDER.length];
          appendUartLog('TX>', 'sw_mode', { stackId: next }, true);
          return next;
        });
      } else if (id === 'sw2') {
        tactAudio.playSwitchClick(1.02);
        setWaveMode((prev) => {
          const next = WAVE_MODE_ORDER[(WAVE_MODE_ORDER.indexOf(prev) + 1) % WAVE_MODE_ORDER.length];
          appendUartLog('TX>', 'sw_wave', { waveId: next }, true);
          return next;
        });
      } else if (id === 'sw3') {
        tactAudio.playSwitchClick(0.94);
        setPaletteId((prev) => {
          const next = PALETTE_ORDER[(PALETTE_ORDER.indexOf(prev) + 1) % PALETTE_ORDER.length];
          appendUartLog('TX>', 'sw_mask', { maskId: next }, true);
          return next;
        });
      } else {
        tactAudio.playPingBurst();
        pingPulseRef.current = 1.0;
        appendUartLog('TX>', 'sw_ping', undefined, true);
        window.setTimeout(() => {
          appendUartLog('RX<', 'heartbeat', {
            temp: (41.4 + Math.random() * 1.8).toFixed(1),
            vdd: '3.30',
            fps: Math.round(fpsEstimateRef.current),
          });
        }, 120);
      }
    },
    [appendUartLog]
  );

  const handleToggleLang = useCallback(() => {
    tactAudio.playDetentTick();
    setLang((prev) => (prev === 'zh' ? 'en' : 'zh'));
  }, []);

  const handleToggleTheme = useCallback(() => {
    tactAudio.playDetentTick();
    setThemePref((prev) =>
      prev === 'system' ? 'light' : prev === 'light' ? 'dark' : 'system'
    );
  }, []);

  const handleJumpToProgress = useCallback((anchorProgress: number) => {
    const track = trackRef.current;
    if (!track) return;
    const maxScroll = Math.max(1, track.offsetHeight - window.innerHeight);
    window.scrollTo({
      top: anchorProgress * maxScroll,
      behavior: 'smooth',
    });
  }, []);

  const handleToggleAudio = useCallback(() => {
    setAudioEnabled((prev) => {
      const next = !prev;
      tactAudio.setEnabled(next);
      if (next) tactAudio.playDetentTick();
      return next;
    });
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (uartPausedRef.current) return;
      appendUartLog('RX<', 'heartbeat', {
        temp: (41.6 + Math.sin(performance.now() * 0.001) * 0.9 + Math.random() * 0.3).toFixed(1),
        vdd: '3.30',
        fps: Math.round(fpsEstimateRef.current),
      });
    }, 2200);
    return () => window.clearInterval(timer);
  }, [appendUartLog]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const viewport = viewportRef.current;
    const track = trackRef.current;
    if (!canvas || !viewport || !track) return;

    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    oledRendererRef.current = new OledDisplayRenderer();

    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let vw = viewport.clientWidth;
    let vh = viewport.clientHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2.5);

    const syncCanvasSize = () => {
      vw = viewport.clientWidth;
      vh = viewport.clientHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      canvas.width = Math.max(1, Math.round(vw * dpr));
      canvas.height = Math.max(1, Math.round(vh * dpr));
    };
    syncCanvasSize();

    const resizeObserver = new ResizeObserver(syncCanvasSize);
    resizeObserver.observe(viewport);

    const updateTargetScroll = () => {
      const maxScroll = Math.max(1, track.offsetHeight - window.innerHeight);
      const rectTop = -track.getBoundingClientRect().top;
      targetScrollRef.current = Math.max(0, Math.min(1, rectTop / maxScroll));
    };
    updateTargetScroll();
    window.addEventListener('scroll', updateTargetScroll, { passive: true });
    window.addEventListener('resize', updateTargetScroll, { passive: true });

    let rafId = 0;
    let prevNow = performance.now();
    startTimeRef.current = prevNow;

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - prevNow) / 1000));
      prevNow = now;
      fpsEstimateRef.current = fpsEstimateRef.current * 0.9 + (1 / dt) * 0.1;

      const curLang = langRef.current;
      const curTheme = themeRef.current;
      const curPaletteId = paletteIdRef.current;
      const curPadFinish = padFinishRef.current;
      const curPalette = SOLDER_MASK_PALETTES[curPaletteId];
      const curFinishSpec = PAD_FINISHES[curPadFinish];
      const cacheKey = `${curPaletteId}:${curPadFinish}:${curLang}:${curTheme}`;

      if (!staticCacheRef.current || cachedKeyRef.current !== cacheKey) {
        const prevCache = staticCacheRef.current;
        staticCacheRef.current = {
          pcb: renderStaticPcbCanvas(curPalette, curFinishSpec, curLang),
          topShell: renderTopShellCanvas(curTheme),
          heatSink: prevCache ? prevCache.heatSink : renderHeatSinkCanvas(),
          backChassis: renderBackChassisCanvas(curLang, curTheme),
        };
        cachedKeyRef.current = cacheKey;
      }

      const targetP = targetScrollRef.current;
      const lerpAlpha = reducedMotionQuery.matches ? 1 : 1 - Math.exp(-11 * dt);
      smoothScrollRef.current += (targetP - smoothScrollRef.current) * lerpAlpha;
      const p = smoothScrollRef.current;

      txFlashRef.current = Math.max(0, txFlashRef.current - dt * 5.0);
      rxFlashRef.current = Math.max(0, rxFlashRef.current - dt * 4.5);
      pingPulseRef.current = Math.max(0, pingPulseRef.current - dt * 1.5);

      if (progressBarRef.current) {
        progressBarRef.current.style.width = `${(p * 100).toFixed(2)}%`;
      }
      if (zoomMetricRef.current) {
        const cam = evaluateCamera(p, vw >= vh);
        zoomMetricRef.current.textContent = `${cam.zoom.toFixed(2)}×`;
      }

      const matchedStage =
        STAGES.find((s) => p >= s.range[0] && p < s.range[1]) ?? STAGES[STAGES.length - 1];
      if (matchedStage.id !== activeStageRef.current) {
        activeStageRef.current = matchedStage.id;
        setActiveStageId(matchedStage.id);

        const stageKeyMap: Record<string, UartLogKey> = {
          assembled: 'stage_assembled',
          exploded: 'stage_exploded',
          macro_mcu: 'stage_macro_mcu',
          macro_oled: 'stage_macro_oled',
          macro_gpio: 'stage_macro_gpio',
          finale: 'stage_finale',
        };
        const logKey = stageKeyMap[matchedStage.id];
        if (logKey) {
          appendUartLog('SYS', logKey);
        }
      }

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (staticCacheRef.current && oledRendererRef.current) {
        renderHardwareFrame(
          ctx,
          vw,
          vh,
          {
            scrollProgress: p,
            timeSec: Math.max(0, (now - (startTimeRef.current ?? now)) / 1000),
            lang: curLang,
            theme: curTheme,
            palette: curPalette,
            stackId: stackIdRef.current,
            waveMode: waveModeRef.current,
            uartPaused: uartPausedRef.current,
            logs: logsRef.current,
            txFlash: txFlashRef.current,
            rxFlash: rxFlashRef.current,
            pingPulse: pingPulseRef.current,
            encoderSteps: encoderStepsRef.current,
            pressedSwitch: pressedSwitchRef.current,
            hoveredTarget: hoveredTargetRef.current,
            hoveredGpio: hoveredGpioRef.current,
          },
          staticCacheRef.current,
          oledRendererRef.current
        );
      }
      ctx.restore();

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      window.removeEventListener('scroll', updateTargetScroll);
      window.removeEventListener('resize', updateTargetScroll);
    };
  }, [appendUartLog]);

  const handleCanvasPointerMove = useCallback(
    (e: ReactPointerEvent<HTMLCanvasElement>) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const hit = hitTestHardware(
        e.clientX - rect.left,
        e.clientY - rect.top,
        rect.width,
        rect.height,
        smoothScrollRef.current
      );
      hoveredTargetRef.current = hit;
      setCursorPointer(hit !== null);

      const nextGpio = hit?.kind === 'gpio' ? hit.pin : null;
      if (hoveredGpioRef.current?.pin !== nextGpio?.pin) {
        hoveredGpioRef.current = nextGpio;
        setHoveredGpio(nextGpio);
        if (nextGpio) {
          appendUartLog('RX<', 'gpio_probe', {
            pin: nextGpio.pin,
            label: nextGpio.label,
            voltage: nextGpio.voltage,
          });
        }
      }
    },
    [appendUartLog]
  );

  const handleCanvasPointerLeave = useCallback(() => {
    hoveredTargetRef.current = null;
    hoveredGpioRef.current = null;
    setHoveredGpio(null);
    setCursorPointer(false);
  }, []);

  const handleCanvasClick = useCallback(
    (e: ReactPointerEvent<HTMLCanvasElement>) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const hit = hitTestHardware(
        e.clientX - rect.left,
        e.clientY - rect.top,
        rect.width,
        rect.height,
        smoothScrollRef.current
      );
      if (!hit) return;

      if (hit.kind === 'switch') {
        handleTriggerSwitch(hit.switchId);
      } else if (hit.kind === 'oled') {
        handleTriggerSwitch('sw1');
      } else if (hit.kind === 'encoder') {
        encoderStepsRef.current += 1;
        tactAudio.playDetentTick();
        appendUartLog('RX<', 'encoder_turn', { delta: `+${encoderStepsRef.current}` }, true);
      } else if (hit.kind === 'butter_cat') {
        handleTriggerSwitch('sw4');
      } else if (hit.kind === 'portal_plate') {
        tactAudio.playSwitchClick(1.1);
        window.open('https://www.sulyhub.cn', '_blank', 'noopener,noreferrer');
      } else if (hit.kind === 'uart_btn') {
        if (hit.buttonId === 'ping') {
          handleTriggerSwitch('sw4');
        } else if (hit.buttonId === 'pause') {
          tactAudio.playSwitchClick(1.0);
          setUartPaused((p) => !p);
        } else if (hit.buttonId === 'clear') {
          tactAudio.playSwitchClick(0.9);
          setLogs([]);
        }
      }
    },
    [appendUartLog, handleTriggerSwitch]
  );

  const activePalette = SOLDER_MASK_PALETTES[paletteId];
  const themeStyle = useMemo(
    () =>
      ({
        '--accent': activePalette.uiAccent,
        '--accent-soft': activePalette.uiAccentGlow.replace('0.35', '0.16'),
      }) as CSSProperties,
    [activePalette]
  );

  return (
    <div
      className={`${styles.root} ${resolvedTheme === 'light' ? styles.rootLight : ''}`}
      style={themeStyle}
    >
      <TopHud
        lang={lang}
        themePref={themePref}
        resolvedTheme={resolvedTheme}
        activeStageId={activeStageId}
        progressBarRef={progressBarRef}
        onToggleLang={handleToggleLang}
        onToggleTheme={handleToggleTheme}
        onJumpToStage={handleJumpToProgress}
      />

      <main ref={trackRef} className={styles.scrollTrack}>
        <div ref={viewportRef} className={styles.stickyViewport}>
          <canvas
            ref={canvasRef}
            className={styles.canvas}
            style={{ cursor: cursorPointer ? 'pointer' : 'default' }}
            onPointerMove={handleCanvasPointerMove}
            onPointerLeave={handleCanvasPointerLeave}
            onClick={handleCanvasClick}
            aria-label="LYXII-DEVKIT MK.IV interactive 2D hardware canvas"
          />
        </div>
      </main>

      <StageOverlay
        lang={lang}
        activeStageId={activeStageId}
        hoveredGpio={hoveredGpio}
        onScrollToTop={() => handleJumpToProgress(0)}
      />

      <ControlDock
        lang={lang}
        activeStageId={activeStageId}
        paletteId={paletteId}
        padFinish={padFinish}
        audioEnabled={audioEnabled}
        zoomMetricRef={zoomMetricRef}
        onSelectPalette={handleSelectPalette}
        onSelectPadFinish={handleSelectPadFinish}
        onToggleAudio={handleToggleAudio}
      />
    </div>
  );
}
