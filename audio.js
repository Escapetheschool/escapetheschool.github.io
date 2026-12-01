// Procedural Web Audio API Sound Engine for St. Paul Escape
class SoundFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.lastStep = 0;
    this.lastBeat = 0;
  }

  init() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  toggle() {
    this.muted = !this.muted;
    return !this.muted;
  }

  playTone(freq, dur, type = 'sine', vol = 0.15, slideTo = null) {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur);
  }

  footstep(sprint, sneak) {
    if (this.muted || !this.ctx) return;
    const now = performance.now();
    const interval = sprint ? 245 : sneak ? 530 : 375;
    if (now - this.lastStep < interval) return;
    this.lastStep = now;

    const t = this.ctx.currentTime;
    const bufSize = Math.floor(this.ctx.sampleRate * 0.065);
    const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.28));
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = (sneak ? 310 : sprint ? 700 : 490) + Math.random() * 130;
    const g = this.ctx.createGain();
    g.gain.value = sneak ? 0.04 : sprint ? 0.16 : 0.09;
    src.connect(filter);
    filter.connect(g);
    g.connect(this.ctx.destination);
    src.start(t);
  }

  jump() { this.playTone(155, 0.16, 'triangle', 0.12, 330); }
  land() { this.playTone(105, 0.13, 'sine', 0.15, 45); }

  bell() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      setTimeout(() => this.playTone(f, 0.95, 'triangle', 0.13), i * 115);
    });
  }

  alert() {
    this.playTone(580, 0.12, 'sawtooth', 0.14, 840);
    setTimeout(() => this.playTone(840, 0.26, 'sawtooth', 0.14, 610), 115);
  }

  unlock() {
    [440, 554.37, 659.25, 880].forEach((f, i) => {
      setTimeout(() => this.playTone(f, 0.25, 'sine', 0.14), i * 70);
    });
  }

  heartbeat(danger) {
    if (this.muted || !this.ctx || danger < 0.25) return;
    const now = performance.now();
    const interval = Math.max(250, 860 - danger * 560);
    if (now - this.lastBeat < interval) return;
    this.lastBeat = now;
    this.playTone(60, 0.14, 'sine', 0.08 + danger * 0.14, 36);
  }

  caught() {
    this.playTone(220, 0.35, 'sawtooth', 0.18, 95);
    setTimeout(() => this.playTone(140, 0.5, 'sawtooth', 0.18, 55), 180);
  }

  victory() {
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
      setTimeout(() => this.playTone(f, 0.45, 'triangle', 0.16), i * 95);
    });
  }
}

window.sfx = new SoundFX();
