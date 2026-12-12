// Every sound is synthesised here: water, wood, brass and a small harbour bell.
// No audio files, so the game stays a handful of text files that play offline.

class HarbourAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
    this.ambientNodes = [];
  }

  ensure() {
    if (this.ctx || typeof window === 'undefined' || !window.AudioContext) return;
    try {
      this.ctx = new window.AudioContext();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.5;
      this.master.connect(this.ctx.destination);
      this.startWater();
    } catch {
      this.ctx = null;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  tone(freq, { type = 'sine', at = 0, dur = 0.25, gain = 0.16, slideTo = null } = {}) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + at;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    env.gain.setValueAtTime(0, t0);
    env.gain.linearRampToValueAtTime(gain, t0 + 0.015);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(env).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  noise({ at = 0, dur = 0.3, gain = 0.08, freq = 800 } = {}) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + at;
    const length = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = freq;
    const env = this.ctx.createGain();
    env.gain.value = gain;
    source.connect(filter).connect(env).connect(this.master);
    source.start(t0);
  }

  startWater() {
    if (!this.ctx) return;
    const length = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      last = last * 0.98 + (Math.random() * 2 - 1) * 0.02;
      data[i] = last * 3;
    }
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.05;
    const swell = this.ctx.createOscillator();
    swell.frequency.value = 0.09;
    const swellGain = this.ctx.createGain();
    swellGain.gain.value = 0.02;
    swell.connect(swellGain).connect(gain.gain);
    source.connect(filter).connect(gain).connect(this.master);
    source.start();
    swell.start();
    this.ambientNodes = [source, swell];
  }

  splash() { this.noise({ dur: 0.18, gain: 0.05, freq: 900 }); }
  bump() { this.tone(92, { type: 'triangle', dur: 0.12, gain: 0.14, slideTo: 64 }); this.noise({ dur: 0.08, gain: 0.04, freq: 500 }); }
  fragment() {
    this.tone(880, { dur: 0.35, gain: 0.12 });
    this.tone(1318, { at: 0.09, dur: 0.4, gain: 0.1 });
    this.tone(1760, { at: 0.18, dur: 0.5, gain: 0.07 });
  }
  gateOpen() {
    this.tone(392, { type: 'triangle', dur: 0.5, gain: 0.14 });
    this.tone(587, { at: 0.14, type: 'triangle', dur: 0.55, gain: 0.13 });
    this.tone(784, { at: 0.28, dur: 0.8, gain: 0.12 });
  }
  whirlpool() { this.tone(720, { dur: 0.55, gain: 0.1, slideTo: 180 }); this.noise({ dur: 0.5, gain: 0.06, freq: 1200 }); }
  hint() { this.tone(1046, { dur: 0.3, gain: 0.08 }); this.tone(1568, { at: 0.1, dur: 0.35, gain: 0.06 }); }
  locked() { this.tone(196, { type: 'square', dur: 0.16, gain: 0.05 }); this.tone(185, { at: 0.16, type: 'square', dur: 0.2, gain: 0.05 }); }
  flood() { this.noise({ dur: 1.1, gain: 0.14, freq: 600 }); this.tone(220, { dur: 0.9, gain: 0.1, slideTo: 110 }); }
  chartDone() {
    [523, 659, 784, 1046].forEach((f, i) => this.tone(f, { at: i * 0.13, type: 'triangle', dur: 0.55, gain: 0.13 }));
    this.noise({ at: 0.4, dur: 0.5, gain: 0.04, freq: 1600 });
  }
  victory() {
    [392, 523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, { at: i * 0.16, type: 'triangle', dur: 0.8, gain: 0.13 }));
    this.tone(1568, { at: 1.05, dur: 1.2, gain: 0.1 });
  }
  click() { this.tone(660, { dur: 0.08, gain: 0.06 }); }
}
