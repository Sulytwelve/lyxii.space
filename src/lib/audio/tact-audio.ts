import type { ButtonId } from '@/data/board-config';

export class TactAudioEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  playClick(button: ButtonId) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const t0 = ctx.currentTime;

    // 1. Mechanical dome snap (filtered noise transient)
    const len = Math.floor(ctx.sampleRate * 0.018);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.22));
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(button === 'NRST' ? 1900 : 2600, t0);
    filter.Q.setValueAtTime(2.2, t0);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.32, t0);
    nGain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.018);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(t0);

    // 2. PCB tactile body thump (fast pitch-drop sine)
    const osc = ctx.createOscillator();
    const oGain = ctx.createGain();
    const baseFreq =
      button === 'KEY1' ? 540 : button === 'KEY2' ? 620 : button === 'NRST' ? 420 : 480;
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(baseFreq, t0);
    osc.frequency.exponentialRampToValueAtTime(120, t0 + 0.028);

    oGain.gain.setValueAtTime(0.18, t0);
    oGain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.03);

    osc.connect(oGain);
    oGain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + 0.032);
  }

  playResetBoot() {
    this.playClick('NRST');
    const ctx = this.ensureContext();
    if (!ctx) return;

    const t0 = ctx.currentTime + 0.12;
    const tones = [
      { freq: 880, start: 0, dur: 0.045 },
      { freq: 1318.5, start: 0.055, dur: 0.075 },
    ];
    for (const tone of tones) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(tone.freq, t0 + tone.start);
      gain.gain.setValueAtTime(0.0001, t0 + tone.start);
      gain.gain.linearRampToValueAtTime(0.055, t0 + tone.start + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + tone.start + tone.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0 + tone.start);
      osc.stop(t0 + tone.start + tone.dur + 0.01);
    }
  }

  dispose() {
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
