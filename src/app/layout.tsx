import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL('https://lyxii.space'),
  title: 'Suly / 梨希 · lyxii.space — LYXII-DEVKIT REV 3.0',
  description:
    'Suly / 梨希 (Lyxii) 的交互式开发板个人主页：Embedded (STM32 / MSPM0 / ESP32) · Rust (lily-nest) · Arch Linux (Hyprland / Niri) · Canvas/WebGL。主站 www.sulyhub.cn · 梨窝。',
  authors: [{ name: 'Suly / 梨希' }],
  alternates: {
    canonical: '/',
  },
  openGraph: {
    type: 'website',
    url: 'https://lyxii.space/',
    title: 'Suly / 梨希 · LYXII-DEVKIT REV 3.0',
    description:
      'Interactive dev board homepage of Suly / 梨希. Jump to host → www.sulyhub.cn · 梨窝',
  },
  icons: {
    icon: [
      { url: '/favicon.svg', type: 'image/svg+xml' },
      { url: '/favicon.ico', sizes: '32x32' },
    ],
    shortcut: '/favicon.svg',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#EEF1F6' },
    { media: '(prefers-color-scheme: dark)', color: '#0E1117' },
  ],
};

const THEME_INIT_SCRIPT = `(function(){try{var p=localStorage.getItem('lyxii.theme')||'auto';var d=p==='auto'?(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):p;var r=document.documentElement;r.dataset.theme=d;r.dataset.pref=p;}catch(e){}})();`;

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="zh-CN" data-theme="light" data-pref="auto" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
