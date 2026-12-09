import type {
  Language,
  OledStackId,
  PadFinish,
  PaletteId,
  ThemePreference,
  WaveModeId,
} from './board-config';

export type UartLogKey =
  | 'boot'
  | 'stage_assembled'
  | 'stage_exploded'
  | 'stage_macro_mcu'
  | 'stage_macro_oled'
  | 'stage_macro_gpio'
  | 'stage_finale'
  | 'sw_mode'
  | 'sw_wave'
  | 'sw_mask'
  | 'sw_finish'
  | 'sw_ping'
  | 'gpio_probe'
  | 'heartbeat'
  | 'encoder_turn';

export interface UartLogEntry {
  id: number;
  timeSec: number;
  dir: 'SYS' | 'TX>' | 'RX<';
  key: UartLogKey;
  params?: Record<string, string | number>;
  hex: string;
}

export interface StageCopy {
  navLabel: string;
  captionTitle: string;
  captionDesc: string;
}

export interface StackCopy {
  id: OledStackId;
  shortLabel: string;
  oledTag: string;
  title: string;
  subtitle: string;
  metricA: string;
  metricB: string;
}

export interface TranslationBundle {
  metaTitle: string;
  hud: {
    brandName: string;
    brandIdentity: string;
    scrollHint: string;
    langToggle: string;
    themeAuto: string;
    themeDark: string;
    themeLight: string;
    maskTitle: string;
    finishTitle: string;
    audioOn: string;
    audioOff: string;
    zoomLabel: string;
    controlsOpen: string;
    controlsClose: string;
    portalCta: string;
    backToTop: string;
  };
  palettes: Record<PaletteId, string>;
  padFinishes: Record<PadFinish, string>;
  switches: {
    sw1: string;
    sw2: string;
    sw3: string;
    sw4: string;
  };
  waves: Record<WaveModeId, string>;
  stacks: Record<OledStackId, StackCopy>;
  stages: Record<string, StageCopy>;
  uart: {
    deviceTitle: string;
    deviceSub: string;
    pause: string;
    resume: string;
    clear: string;
    ping: string;
    pausedBadge: string;
  };
  canvasCallouts: {
    topShell: string;
    heatSink: string;
    fasteners: string;
    pcbCore: string;
    backChassis: string;
    butterCatSilk: string;
    laserPlateTitle: string;
    laserPlateHub: string;
  };
}

export const TRANSLATIONS: Record<Language, TranslationBundle> = {
  zh: {
    metaTitle: 'Suly / 梨希 · LYXII-DEVKIT MK.IV | lyxii.space',
    hud: {
      brandName: 'LYXII-MK4',
      brandIdentity: '苏梨希 · Lyxii',
      scrollHint: '向下滚动 · 解锁外壳爆破拆解与微观电路巡检',
      langToggle: '中 / EN',
      themeAuto: '跟随系统',
      themeDark: '深色',
      themeLight: '浅色',
      maskTitle: '阻焊',
      finishTitle: '焊盘',
      audioOn: '声效',
      audioOff: '静音',
      zoomLabel: '倍率',
      controlsOpen: '控制台',
      controlsClose: '收起',
      portalCta: '前往主站 · www.sulyhub.cn (梨窝)',
      backToTop: '返回顶部',
    },
    palettes: {
      black: '哑光黑',
      white: '象牙白',
      purple: '赛博紫',
      emerald: '翡翠绿',
      red: '樱桃红',
    },
    padFinishes: {
      enig: '沉金',
      hasl: '镀锡',
    },
    switches: {
      sw1: 'SW1 模式',
      sw2: 'SW2 波形',
      sw3: 'SW3 阻焊',
      sw4: 'SW4 脉冲',
    },
    waves: {
      telemetry: '混合遥测',
      spi: 'SPI 时序',
      lissajous: 'XY 相位频谱',
      pwm: 'PWM 脉宽',
    },
    stacks: {
      embedded: {
        id: 'embedded',
        shortLabel: 'STM32 / MSPM0',
        oledTag: '01 // 嵌入式固件',
        title: 'STM32 / MSPM0',
        subtitle: 'ARM Cortex-M · 寄存器与 DMA',
        metricA: '168 MHz · DMA2',
        metricB: '3.30V · 14.2mA',
      },
      rust: {
        id: 'rust',
        shortLabel: 'Rust · lily-nest',
        oledTag: '02 // RUST 异步内核',
        title: 'Rust (lily-nest)',
        subtitle: '异步任务编排 · 零拷贝状态机',
        metricA: '0 alloc/tick',
        metricB: '99.98% 调度',
      },
      arch: {
        id: 'arch',
        shortLabel: 'Arch · Niri',
        oledTag: '03 // 桌面工作流',
        title: 'Arch Linux (Niri)',
        subtitle: 'Wayland 滚动平铺合成器',
        metricA: 'Wayland · 144Hz',
        metricB: '0.8ms 合成',
      },
      canvas: {
        id: 'canvas',
        shortLabel: 'Canvas / WebGL',
        oledTag: '04 // 图形与交互',
        title: 'Canvas / WebGL',
        subtitle: '矢量光栅化 · 实时着色器管线',
        metricA: '60 FPS · HiDPI',
        metricB: '256×256 OLED',
      },
    },
    stages: {
      assembled: {
        navLabel: '整机',
        captionTitle: 'LYXII-DEVKIT MK.IV · 苏梨希 (Lyxii)',
        captionDesc: '封闭式 CNC 阳极铝 × 磨砂导光外壳，向下滚动即可旋出紧固件并展开内部主板',
      },
      exploded: {
        navLabel: '拆解',
        captionTitle: '六层精密结构爆破拆解',
        captionDesc: 'M2 六角螺钉、滚花旋钮、CNC 上盖、散热鳍片与铝合金背板沿轴向分离',
      },
      macro_mcu: {
        navLabel: '主控',
        captionTitle: '微观电路 · LYXII-MCU 与黄油猫丝印',
        captionDesc: '主控周围 0402 去耦阵、QSPI Flash、六轴传感器、差分等长线与黄油猫丝印',
      },
      macro_oled: {
        navLabel: 'OLED',
        captionTitle: '256×256 OLED 示波器与微动开关',
        captionDesc: '直接点击 PCB 上的 SW1–SW4 按键、OLED 屏幕或旋钮，实时切换技术栈与阻焊色',
      },
      macro_gpio: {
        navLabel: '终端',
        captionTitle: 'GPIO 扩展排针 × 外置串口逻辑分析仪',
        captionDesc: '悬停 J1 焊盘读取电平定义，外置独立物理终端实时接收线束遥测日志',
      },
      finale: {
        navLabel: '铭牌',
        captionTitle: '闭环合装 · 激光蚀刻身份铭牌',
        captionDesc: '机身锁紧翻转呈现黄油猫珐琅徽章与个人主站门户 · 点击下方铭牌直达梨窝',
      },
    },
    uart: {
      deviceTitle: 'LYXII-UART PRO',
      deviceSub: 'USART1 · 115200 8N1',
      pause: '暂停',
      resume: '继续',
      clear: '清空',
      ping: '脉冲',
      pausedBadge: '已暂停',
    },
    canvasCallouts: {
      topShell: 'CNC 阳极上盖与磨砂镜片',
      heatSink: 'CNC 散热鳍片 · AL6061',
      fasteners: 'M2.0 钛六角螺钉 ×4',
      pcbCore: '四层主板 · LYXII-CORE',
      backChassis: '阳极背板 + 黄油猫雕刻',
      butterCatSilk: '黄油猫 | Lyxii',
      laserPlateTitle: '苏梨希 (LYXII) · 硬件数字铭牌',
      laserPlateHub: '主站入口 · WWW.SULYHUB.CN · 梨窝',
    },
  },
  en: {
    metaTitle: 'Suly / 梨希 · LYXII-DEVKIT MK.IV | lyxii.space',
    hud: {
      brandName: 'LYXII-MK4',
      brandIdentity: 'Suly / Lyxii',
      scrollHint: 'SCROLL DOWN · UNFASTEN & DISASSEMBLE',
      langToggle: 'ZH / EN',
      themeAuto: 'SYSTEM',
      themeDark: 'DARK',
      themeLight: 'LIGHT',
      maskTitle: 'MASK',
      finishTitle: 'PAD',
      audioOn: 'SFX',
      audioOff: 'MUTE',
      zoomLabel: 'MAG',
      controlsOpen: 'HUD',
      controlsClose: 'HIDE',
      portalCta: 'Primary Hub · www.sulyhub.cn (梨窝)',
      backToTop: 'TOP',
    },
    palettes: {
      black: 'Matte Black',
      white: 'Matte White',
      purple: 'Purple',
      emerald: 'Emerald',
      red: 'Cherry Red',
    },
    padFinishes: {
      enig: 'ENIG',
      hasl: 'HASL',
    },
    switches: {
      sw1: 'SW1 MODE',
      sw2: 'SW2 WAVE',
      sw3: 'SW3 MASK',
      sw4: 'SW4 PING',
    },
    waves: {
      telemetry: 'HYBRID',
      spi: 'SPI BUS',
      lissajous: 'XY PHASE FFT',
      pwm: 'PWM BURST',
    },
    stacks: {
      embedded: {
        id: 'embedded',
        shortLabel: 'STM32 / MSPM0',
        oledTag: '01 // EMBEDDED',
        title: 'STM32 / MSPM0',
        subtitle: 'ARM Cortex-M · Bare-Metal & DMA',
        metricA: '168 MHz · DMA2',
        metricB: '3.30V · 14.2mA',
      },
      rust: {
        id: 'rust',
        shortLabel: 'Rust · lily-nest',
        oledTag: '02 // RUST KERNEL',
        title: 'Rust (lily-nest)',
        subtitle: 'Async Orchestration · Zero-Copy FSM',
        metricA: '0 alloc/tick',
        metricB: '99.98% SCHED',
      },
      arch: {
        id: 'arch',
        shortLabel: 'Arch · Niri',
        oledTag: '03 // WORKSPACE',
        title: 'Arch Linux (Niri)',
        subtitle: 'Scrollable-Tiling Wayland Compositor',
        metricA: 'Wayland · 144Hz',
        metricB: '0.8ms FRAME',
      },
      canvas: {
        id: 'canvas',
        shortLabel: 'Canvas / WebGL',
        oledTag: '04 // GRAPHICS',
        title: 'Canvas / WebGL',
        subtitle: 'Vector Rasterizer · Real-Time Pipeline',
        metricA: '60 FPS · HiDPI',
        metricB: '256×256 OLED',
      },
    },
    stages: {
      assembled: {
        navLabel: 'UNIT',
        captionTitle: 'LYXII-DEVKIT MK.IV · Suly / Lyxii',
        captionDesc: 'Sealed CNC anodized enclosure with flush OLED window — scroll down to unfasten & teardown',
      },
      exploded: {
        navLabel: 'EXPLODE',
        captionTitle: '6-Layer Mechanical Teardown',
        captionDesc: 'M2 hex fasteners, knurled dial, anodized shell, cooling plate & chassis separate along CAD axes',
      },
      macro_mcu: {
        navLabel: 'MCU',
        captionTitle: 'Macro PCB · LYXII-MCU & Butter Cat',
        captionDesc: '0402 MLCC decoupling matrix, QSPI flash, 6-axis IMU, matched buses & Butter Cat silkscreen',
      },
      macro_oled: {
        navLabel: 'OLED',
        captionTitle: '256×256 OLED Scope & Tactile Switches',
        captionDesc: 'Click SW1–SW4, OLED, or rotary knob directly on the PCB to switch stacks, waves & masks',
      },
      macro_gpio: {
        navLabel: 'UART',
        captionTitle: 'GPIO Array × External Benchtop UART Analyzer',
        captionDesc: 'Hover J1 gold/tin pads to probe pinouts while the tethered UART instrument logs live frames',
      },
      finale: {
        navLabel: 'FINALE',
        captionTitle: 'Closed-Loop Reassembly · Laser Nameplate',
        captionDesc: 'Chassis locks flush and flips to reveal the Butter Cat enamel badge & portal nameplate',
      },
    },
    uart: {
      deviceTitle: 'LYXII-UART PRO',
      deviceSub: 'USART1 · 115200 8N1',
      pause: 'PAUSE',
      resume: 'RUN',
      clear: 'CLR',
      ping: 'PING',
      pausedBadge: 'PAUSED',
    },
    canvasCallouts: {
      topShell: 'CNC ANODIZED TOP SHELL',
      heatSink: 'CNC AL6061 HEAT SINK',
      fasteners: '4× M2.0 HEX FASTENERS',
      pcbCore: '4-LAYER CORE PCB',
      backChassis: 'ANODIZED CHASSIS + BUTTER CAT',
      butterCatSilk: 'Butter Cat | Lyxii',
      laserPlateTitle: 'SULY / LYXII · HARDWARE IDENTITY',
      laserPlateHub: 'PRIMARY HUB · WWW.SULYHUB.CN · 梨窝',
    },
  },
};

export function getThemeLabel(pref: ThemePreference, lang: Language): string {
  const t = TRANSLATIONS[lang].hud;
  if (pref === 'system') return t.themeAuto;
  return pref === 'dark' ? t.themeDark : t.themeLight;
}

export function formatUartMessage(entry: UartLogEntry, lang: Language): string {
  const p = entry.params ?? {};
  if (lang === 'zh') {
    switch (entry.key) {
      case 'boot':
        return `上电自检 OK · STM32/MSPM0 · LYXII-OS v4.2`;
      case 'stage_assembled':
        return `整机合盖密封 · 待机功耗正常`;
      case 'stage_exploded':
        return `结构爆破展开 · 六层组件沿轴向分离`;
      case 'stage_macro_mcu':
        return `微距对焦 -> U1 主控、0402 去耦与黄油猫丝印`;
      case 'stage_macro_oled':
        return `微距对焦 -> 256×256 OLED 与 SW1-SW4 微动`;
      case 'stage_macro_gpio':
        return `外置终端接入 -> J1 排针与 USART1 实时总线`;
      case 'stage_finale':
        return `合装锁紧完成 · 背板黄油猫铭牌已展示`;
      case 'sw_mode': {
        const stackName = TRANSLATIONS.zh.stacks[(p.stackId as OledStackId) ?? 'embedded'].shortLabel;
        return `SW1 -> 技术栈切换 [${stackName}]`;
      }
      case 'sw_wave': {
        const waveName = TRANSLATIONS.zh.waves[(p.waveId as WaveModeId) ?? 'telemetry'];
        return `SW2 -> 示波器模式 [${waveName}]`;
      }
      case 'sw_mask': {
        const maskName = TRANSLATIONS.zh.palettes[(p.maskId as PaletteId) ?? 'black'];
        return `SW3 -> 阻焊切换 [${maskName}]`;
      }
      case 'sw_finish': {
        const finName = TRANSLATIONS.zh.padFinishes[(p.finishId as PadFinish) ?? 'enig'];
        return `工艺切换 -> 焊盘表面处理 [${finName}]`;
      }
      case 'sw_ping':
        return `SW4 -> 总线诊断脉冲 · CRC32=0x9F2A`;
      case 'gpio_probe':
        return `探针 -> PIN${p.pin} ${p.label} (${p.voltage})`;
      case 'encoder_turn':
        return `QDEC 旋钮 -> 步进 ${p.delta}`;
      case 'heartbeat':
        return `遥测 ${p.temp}°C · ${p.vdd}V · ${p.fps}FPS · lyxii.space`;
    }
  } else {
    switch (entry.key) {
      case 'boot':
        return `POST OK · STM32/MSPM0 · LYXII-OS v4.2`;
      case 'stage_assembled':
        return `Enclosure sealed · standby nominal`;
      case 'stage_exploded':
        return `Exploded CAD stackup active · 6 layers`;
      case 'stage_macro_mcu':
        return `Macro -> U1 core, 0402 MLCC & Butter Cat`;
      case 'stage_macro_oled':
        return `Macro -> 256×256 OLED & SW1-SW4 switches`;
      case 'stage_macro_gpio':
        return `Analyzer linked -> J1 pins & USART1 bus`;
      case 'stage_finale':
        return `Reassembly locked · Butter Cat nameplate`;
      case 'sw_mode': {
        const stackName = TRANSLATIONS.en.stacks[(p.stackId as OledStackId) ?? 'embedded'].shortLabel;
        return `SW1 -> Stack [${stackName}]`;
      }
      case 'sw_wave': {
        const waveName = TRANSLATIONS.en.waves[(p.waveId as WaveModeId) ?? 'telemetry'];
        return `SW2 -> Scope [${waveName}]`;
      }
      case 'sw_mask': {
        const maskName = TRANSLATIONS.en.palettes[(p.maskId as PaletteId) ?? 'black'];
        return `SW3 -> Mask [${maskName}]`;
      }
      case 'sw_finish': {
        const finName = TRANSLATIONS.en.padFinishes[(p.finishId as PadFinish) ?? 'enig'];
        return `Process -> Pad finish [${finName}]`;
      }
      case 'sw_ping':
        return `SW4 -> Diagnostic burst · CRC32=0x9F2A`;
      case 'gpio_probe':
        return `PROBE -> PIN${p.pin} ${p.label} (${p.voltage})`;
      case 'encoder_turn':
        return `QDEC -> Step ${p.delta}`;
      case 'heartbeat':
        return `TELEM ${p.temp}°C · ${p.vdd}V · ${p.fps}FPS · lyxii.space`;
    }
  }
}
