export type Language = 'zh' | 'en';

export type ThemeMode = 'dark' | 'light';
export type ThemePreference = 'system' | 'light' | 'dark';

export type PadFinish = 'enig' | 'hasl';

export type PaletteId = 'black' | 'white' | 'purple' | 'emerald' | 'red';

export type OledStackId = 'embedded' | 'rust' | 'arch' | 'canvas';

export type WaveModeId = 'telemetry' | 'spi' | 'lissajous' | 'pwm';

export interface PadFinishSpec {
  id: PadFinish;
  padColor: string;
  padHighlight: string;
  padShadow: string;
  pinTip: string;
  leadMetal: string;
}

export const PAD_FINISHES: Record<PadFinish, PadFinishSpec> = {
  enig: {
    id: 'enig',
    padColor: '#e7c165',
    padHighlight: '#fae39c',
    padShadow: '#a6812d',
    pinTip: '#fde68a',
    leadMetal: '#d9c698',
  },
  hasl: {
    id: 'hasl',
    padColor: '#cfd8e3',
    padHighlight: '#f1f5f9',
    padShadow: '#7b8794',
    pinTip: '#e2e8f0',
    leadMetal: '#cbd5e1',
  },
};

export interface SolderMaskPalette {
  id: PaletteId;
  maskBase: string;
  maskHighlight: string;
  maskEdge: string;
  traceColor: string;
  traceHighlight: string;
  copperPour: string;
  silkscreen: string;
  silkscreenDim: string;
  uiAccent: string;
  uiAccentGlow: string;
  oledPrimary: string;
  oledSecondary: string;
  swatchColor: string;
}

export const SOLDER_MASK_PALETTES: Record<PaletteId, SolderMaskPalette> = {
  black: {
    id: 'black',
    maskBase: '#12161d',
    maskHighlight: '#1b212c',
    maskEdge: '#0b0e13',
    traceColor: '#232b38',
    traceHighlight: '#334054',
    copperPour: '#171c25',
    silkscreen: '#eef3f8',
    silkscreenDim: 'rgba(238, 243, 248, 0.62)',
    uiAccent: '#38bdf8',
    uiAccentGlow: 'rgba(56, 189, 248, 0.35)',
    oledPrimary: '#4be3ff',
    oledSecondary: '#fbbf24',
    swatchColor: '#1a202c',
  },
  white: {
    id: 'white',
    maskBase: '#edf1f6',
    maskHighlight: '#f8fafc',
    maskEdge: '#cfd8e3',
    traceColor: '#d7e0eb',
    traceHighlight: '#c1cddb',
    copperPour: '#e3eaf2',
    silkscreen: '#1e293b',
    silkscreenDim: 'rgba(30, 41, 59, 0.66)',
    uiAccent: '#0284c7',
    uiAccentGlow: 'rgba(2, 132, 199, 0.3)',
    oledPrimary: '#38bdf8',
    oledSecondary: '#fbbf24',
    swatchColor: '#f1f5f9',
  },
  purple: {
    id: 'purple',
    maskBase: '#241539',
    maskHighlight: '#311e4d',
    maskEdge: '#180d28',
    traceColor: '#3c2461',
    traceHighlight: '#543586',
    copperPour: '#2b1a44',
    silkscreen: '#f4eeff',
    silkscreenDim: 'rgba(244, 238, 255, 0.65)',
    uiAccent: '#a855f7',
    uiAccentGlow: 'rgba(168, 85, 247, 0.35)',
    oledPrimary: '#d8b4fe',
    oledSecondary: '#5eead4',
    swatchColor: '#3b2161',
  },
  emerald: {
    id: 'emerald',
    maskBase: '#0a2b20',
    maskHighlight: '#103c2d',
    maskEdge: '#061c15',
    traceColor: '#144d39',
    traceHighlight: '#1e6e52',
    copperPour: '#0d3527',
    silkscreen: '#e9fff6',
    silkscreenDim: 'rgba(233, 255, 246, 0.64)',
    uiAccent: '#10b981',
    uiAccentGlow: 'rgba(16, 185, 129, 0.35)',
    oledPrimary: '#5eead4',
    oledSecondary: '#fde047',
    swatchColor: '#124e3a',
  },
  red: {
    id: 'red',
    maskBase: '#380f18',
    maskHighlight: '#4b1622',
    maskEdge: '#24090f',
    traceColor: '#5c1a28',
    traceHighlight: '#80263a',
    copperPour: '#42121d',
    silkscreen: '#fff1f3',
    silkscreenDim: 'rgba(255, 241, 243, 0.65)',
    uiAccent: '#f43f5e',
    uiAccentGlow: 'rgba(244, 63, 94, 0.35)',
    oledPrimary: '#fda4af',
    oledSecondary: '#67e8f9',
    swatchColor: '#611928',
  },
};

export const PALETTE_ORDER: PaletteId[] = ['black', 'white', 'purple', 'emerald', 'red'];
export const OLED_STACK_ORDER: OledStackId[] = ['embedded', 'rust', 'arch', 'canvas'];
export const WAVE_MODE_ORDER: WaveModeId[] = ['telemetry', 'spi', 'lissajous', 'pwm'];

export interface GpioPinSpec {
  pin: number;
  row: 0 | 1;
  col: number;
  label: string;
  voltage: string;
  signal: 'power' | 'ground' | 'uart' | 'spi' | 'i2c' | 'swd' | 'pwm' | 'adc';
  descZh: string;
  descEn: string;
}

export const GPIO_PINS: GpioPinSpec[] = [
  { pin: 1, row: 0, col: 0, label: '3V3', voltage: '3.30V', signal: 'power', descZh: '稳压逻辑电源输出 (TPS62825)', descEn: 'Regulated 3.3V Logic Rail' },
  { pin: 2, row: 1, col: 0, label: '5V', voltage: '5.02V', signal: 'power', descZh: 'USB-C VBUS 总线供电', descEn: 'USB-C VBUS 5V Input Rail' },
  { pin: 3, row: 0, col: 1, label: 'GND', voltage: '0.00V', signal: 'ground', descZh: '四层板完整参考地平面', descEn: 'Solid 4-Layer Reference Ground' },
  { pin: 4, row: 1, col: 1, label: 'GND', voltage: '0.00V', signal: 'ground', descZh: '数字/模拟星形接地点', descEn: 'Digital/Analog Star Ground' },
  { pin: 5, row: 0, col: 2, label: 'TX1', voltage: '3.3V UART', signal: 'uart', descZh: 'PA9 · USART1 发送 (115200bps)', descEn: 'PA9 · USART1 TX (115200 8N1)' },
  { pin: 6, row: 1, col: 2, label: 'RX1', voltage: '3.3V UART', signal: 'uart', descZh: 'PA10 · USART1 接收 (DMA 缓冲)', descEn: 'PA10 · USART1 RX (DMA Buffered)' },
  { pin: 7, row: 0, col: 3, label: 'SCK', voltage: '24MHz SPI', signal: 'spi', descZh: 'PB3 · OLED SPI1 同步时钟', descEn: 'PB3 · OLED SPI1 Clock' },
  { pin: 8, row: 1, col: 3, label: 'MOSI', voltage: '24MHz SPI', signal: 'spi', descZh: 'PB5 · 256×256 显存数据流', descEn: 'PB5 · 256×256 Display Stream' },
  { pin: 9, row: 0, col: 4, label: 'SDA', voltage: '400kHz I2C', signal: 'i2c', descZh: 'PB7 · 传感器 I2C 数据线', descEn: 'PB7 · Sensor I2C Data Line' },
  { pin: 10, row: 1, col: 4, label: 'SCL', voltage: '400kHz I2C', signal: 'i2c', descZh: 'PB6 · 传感器 I2C 时钟线', descEn: 'PB6 · Sensor I2C Clock Line' },
  { pin: 11, row: 0, col: 5, label: 'SWDIO', voltage: 'SWD DBG', signal: 'swd', descZh: 'PA13 · ARM 实时在线调试口', descEn: 'PA13 · ARM Serial Wire Debug IO' },
  { pin: 12, row: 1, col: 5, label: 'SWCLK', voltage: 'SWD CLK', signal: 'swd', descZh: 'PA14 · 调试器采样时钟', descEn: 'PA14 · SWD Debug Clock' },
  { pin: 13, row: 0, col: 6, label: 'PWM0', voltage: '50kHz TIM', signal: 'pwm', descZh: 'TIM1_CH1 · 高精度脉宽输出', descEn: 'TIM1_CH1 · High-Res PWM Out' },
  { pin: 14, row: 1, col: 6, label: 'PWM1', voltage: '50kHz TIM', signal: 'pwm', descZh: 'TIM1_CH2 · 互补死区控制', descEn: 'TIM1_CH2 · Complementary PWM' },
  { pin: 15, row: 0, col: 7, label: 'ADC0', voltage: '12-bit IN', signal: 'adc', descZh: 'PA0 · 高速示波器采样通道', descEn: 'PA0 · 12-bit Oscilloscope ADC' },
  { pin: 16, row: 1, col: 7, label: 'ADC1', voltage: '12-bit IN', signal: 'adc', descZh: 'PA1 · 差分基准校准输入', descEn: 'PA1 · Differential Ref Sense' },
  { pin: 17, row: 0, col: 8, label: 'INT0', voltage: 'EXTI IRQ', signal: 'pwm', descZh: 'PC13 · 机械微动按键中断线', descEn: 'PC13 · Tactile Switch EXTI IRQ' },
  { pin: 18, row: 1, col: 8, label: 'ENCA', voltage: 'QDEC A', signal: 'spi', descZh: 'PC0 · 滚花编码器 A 相正交脉冲', descEn: 'PC0 · Rotary Encoder Phase A' },
  { pin: 19, row: 0, col: 9, label: 'ENCB', voltage: 'QDEC B', signal: 'spi', descZh: 'PC1 · 滚花编码器 B 相正交脉冲', descEn: 'PC1 · Rotary Encoder Phase B' },
  { pin: 20, row: 1, col: 9, label: 'NRST', voltage: '3.3V PU', signal: 'swd', descZh: '硬件复位 (100nF 滤波去抖)', descEn: 'Hardware Reset (100nF RC)' },
];

export interface StageDescriptor {
  id: string;
  anchorProgress: number;
  range: [number, number];
}

export const STAGES: StageDescriptor[] = [
  { id: 'assembled', anchorProgress: 0.03, range: [0, 0.13] },
  { id: 'exploded', anchorProgress: 0.25, range: [0.13, 0.34] },
  { id: 'macro_mcu', anchorProgress: 0.42, range: [0.34, 0.50] },
  { id: 'macro_oled', anchorProgress: 0.58, range: [0.50, 0.65] },
  { id: 'macro_gpio', anchorProgress: 0.73, range: [0.65, 0.80] },
  { id: 'finale', anchorProgress: 0.97, range: [0.80, 1.01] },
];
