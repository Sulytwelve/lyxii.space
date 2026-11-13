export type ThemePref = 'auto' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';
export type MaskKey = 'white' | 'black' | 'red' | 'purple' | 'blue';
export type ButtonId = 'KEY1' | 'KEY2' | 'NRST' | 'BOOT0';
export type OledMode = 'AUTO' | 'BADGE' | 'STACK' | 'SCOPE' | 'SYSMON';
export type UartLogKind = 'boot' | 'evt' | 'irq';

export interface MaskPalette {
  name: string;
  label: string;
  mask: string;
  pour: string;
  trace: string;
  silk: string;
  pad: 'gold' | 'silver';
  edge: string;
  via: string;
}

export interface ScrollPhase {
  idx: string;
  title: string;
  desc: string;
  showKeys?: boolean;
}

export interface UartBootEntry {
  time: string;
  text: string;
  kind?: UartLogKind;
}

export const HOST_URL = 'https://www.sulyhub.cn';
export const HOST_DISPLAY = 'www.sulyhub.cn';
export const HOST_SUBTITLE = '梨窝';

export const BOARD_WIDTH = 1000;
export const BOARD_HEIGHT = 680;

export const STORAGE_KEYS = {
  theme: 'lyxii.theme',
  mask: 'lyxii.mask',
  sound: 'lyxii.snd',
} as const;

export const MASKS: Record<MaskKey, MaskPalette> = {
  white: {
    name: 'WHITE',
    label: 'White · 哑光白 + 沉金',
    mask: '#ECEDE8',
    pour: '#E5E6E0',
    trace: '#D9DAD2',
    silk: '#34373D',
    pad: 'gold',
    edge: '#CFC6A8',
    via: '#DADBD3',
  },
  black: {
    name: 'BLACK',
    label: 'Black · 哑光黑 + 沉金',
    mask: '#1A1C20',
    pour: '#1F2226',
    trace: '#2B2F35',
    silk: '#F2F2EE',
    pad: 'gold',
    edge: '#3A3A33',
    via: '#2C3036',
  },
  red: {
    name: 'RED',
    label: 'Red · 经典红 + 喷锡',
    mask: '#A31E1A',
    pour: '#AB2621',
    trace: '#BF3A31',
    silk: '#FFFFFF',
    pad: 'silver',
    edge: '#701612',
    via: '#BB352D',
  },
  purple: {
    name: 'PURPLE',
    label: 'Purple · OSHPark 紫 + 沉金',
    mask: '#4A2878',
    pour: '#512E80',
    trace: '#653F96',
    silk: '#FFFFFF',
    pad: 'gold',
    edge: '#2F1850',
    via: '#5F3990',
  },
  blue: {
    name: 'BLUE',
    label: 'Blue · 深海蓝 + 喷锡',
    mask: '#0F3A6E',
    pour: '#134279',
    trace: '#1F5593',
    silk: '#FFFFFF',
    pad: 'silver',
    edge: '#0A284D',
    via: '#1B4E8A',
  },
};

export const MASK_ORDER: MaskKey[] = ['white', 'black', 'red', 'purple', 'blue'];

export const METAL: Record<'gold' | 'silver', [string, string, string]> = {
  gold: ['#B8892E', '#DDB352', '#F6DE92'],
  silver: ['#9AA1A9', '#C9CED4', '#F2F4F6'],
};

export const HOLES: ReadonlyArray<readonly [number, number]> = [
  [30, 30],
  [970, 30],
  [30, 650],
  [970, 650],
];

export const U1 = { cx: 520, cy: 330 } as const;

export const HDR_X = (i: number) => 215 + 30 * i;
export const HDR_Y: readonly [number, number] = [598, 628];
export const HDR_TOP = ['3V3', ...Array.from({ length: 16 }, (_, i) => `PA${i}`), 'SWDIO'];
export const HDR_BOT = ['GND', ...Array.from({ length: 16 }, (_, i) => `PB${i}`), 'SWCLK'];

export const BUTTONS: ReadonlyArray<{ id: ButtonId; x: number; y: number }> = [
  { id: 'KEY1', x: 790, y: 455 },
  { id: 'KEY2', x: 885, y: 455 },
  { id: 'NRST', x: 790, y: 545 },
  { id: 'BOOT0', x: 885, y: 545 },
];

export const LEDS = {
  PWR: { x: 115, y: 200, v: false, col: '#3DFF77' },
  TX: { x: 62, y: 425, v: false, col: '#3D86FF' },
  RX: { x: 62, y: 447, v: false, col: '#3DF0FF' },
  USR: { x: 735, y: 455, v: true, col: '#B65CFF' },
} as const;

export const J3 = {
  y: 480,
  x: [110, 140, 170, 200] as const,
  names: ['3V3', 'GND', 'TX', 'RX'] as const,
};

export const OLED_RECT = { x: 725, y: 77, s: 196 } as const;

export const OLED_MODES: readonly OledMode[] = ['AUTO', 'BADGE', 'STACK', 'SCOPE', 'SYSMON'];

export const OLED_RGB: readonly [number, number, number] = [214, 238, 255];

export const CAT_SILK_SVG_PATH =
  'M20 84C18 72 18 53 24 45Q28 39 47 57C64 50 99 49 117 56Q139 41 145 47C150 53 145 72 140 84C148 101 139 117 124 124C104 134 57 136 33 126C13 118 9 101 20 84Z';

export const CAT_OLED_BMP = [
  '..##........##..',
  '.#..#......#..#.',
  '.#...######...#.',
  '#..............#',
  '#..............#',
  '#...##....##...#',
  '#...##....##...#',
  '#..............#',
  '#......##......#',
  '#...#..##..#...#',
  '#....##..##....#',
  '.#............#.',
  '..#..........#..',
  '...##########...',
] as const;

export const DUPONT_WIRES = [
  { pin: 1, col: '#2E2F33' },
  { pin: 2, col: '#F2B230' },
  { pin: 3, col: '#3CC47C' },
] as const;

export const SCROLL_PHASES: readonly ScrollPhase[] = [
  {
    idx: '01 / 04 · PWR',
    title: '上电 · LYXII OS BOOT',
    desc: 'LYXII-DEVKIT REV 3.0 — Suly / 梨希 的个人开发板。向下滚动，镜头会沿着板子巡检。',
    showKeys: true,
  },
  {
    idx: '02 / 04 · OLED',
    title: '屏幕 · 身份与实时逻辑探针',
    desc: '256×256 像素 OLED 展示技术栈与双通道示波器。移动指针可实时调制波形频率与幅值。',
    showKeys: true,
  },
  {
    idx: '03 / 04 · UART1',
    title: '串口 · CH340C TELEMETRY',
    desc: '飞线直连 PA9/PA10 引脚，115200 bps 串口监视器实时吐出开发板自检日志。',
    showKeys: true,
  },
  {
    idx: '04 / 04 · EXT BUS',
    title: '总线 · 接入主机 sulyhub.cn',
    desc: '2×18 沉金扩展总线全引脚就绪。点击终端跳线帽按钮，直达主站「梨窝」。',
    showKeys: true,
  },
];

export const UART_BOOT_LOGS: readonly UartBootEntry[] = [
  { time: '0.004s', text: 'USB_ENUM: CH340C UART Bridge enumerated @ 115200 bps', kind: 'boot' },
  { time: '0.018s', text: 'SYS_BOOT: Arch Linux + Rust (lily-nest) stack verified', kind: 'boot' },
  { time: '0.042s', text: 'MCU_CORE: STM32 / MSPM0 / ESP32 HAL drivers ready', kind: 'boot' },
  { time: '0.076s', text: 'GFX_PIPE: Native Canvas 2D & WebGL shaders online', kind: 'boot' },
  { time: '0.112s', text: 'NET_NODE: Primary archive reachable -> www.sulyhub.cn', kind: 'boot' },
  { time: '0.150s', text: 'STATUS: Idle & exploring. Press KEY1/KEY2 or jump to host.', kind: 'boot' },
];
