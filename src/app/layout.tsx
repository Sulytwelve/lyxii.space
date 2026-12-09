import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Suly / 梨希 · LYXII-DEVKIT MK.IV | lyxii.space',
  description:
    'Suly / 梨希 (lyxii) 的赛博物理交互式个人主页 — 爆破结构拆解、微观四层 PCB 巡检、256×256 OLED 示波器与串口遥测，涵盖 Embedded (STM32/MSPM0)、Rust (lily-nest)、Arch Linux (Niri) 与 Canvas/WebGL。',
  keywords: [
    'Suly',
    '梨希',
    'lyxii',
    'lyxii.space',
    'sulyhub.cn',
    '梨窝',
    'STM32',
    'MSPM0',
    'Rust',
    'lily-nest',
    'Arch Linux',
    'Niri',
    'Canvas 2D',
    'PCB',
  ],
  icons: {
    icon: [
      { url: '/favicon.svg', type: 'image/svg+xml' },
      { url: '/favicon.ico', sizes: '32x32' },
    ],
  },
  openGraph: {
    title: 'Suly / 梨希 · LYXII-DEVKIT MK.IV | lyxii.space',
    description:
      'Industrial Cyber-Physical Product: Exploded View Disassembly & Microscopic PCB Inspection.',
    siteName: 'lyxii.space',
    locale: 'zh_CN',
    type: 'website',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
