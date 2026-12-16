// 8-bit NES-style Web Audio Chiptune SFX & Music Engine
class RetroAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.bgmEnabled = false;
    this.bgmTimer = null;
    this.bgmStep = 0;
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) this.stopBgm();
    return this.muted;
  }

  toggleBgm() {
    this.init();
    this.bgmEnabled = !this.bgmEnabled;
    if (this.bgmEnabled && !this.muted) this.startBgm();
    else this.stopBgm();
    return this.bgmEnabled;
  }

  playTone(freq, duration, type = 'square', volume = 0.12, slideTo = null, delay = 0) {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    }

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  playNoise(duration, volume = 0.15, highpass = 400, delay = 0) {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime + delay;
    const bufferSize = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(highpass, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    noise.start(now);
    noise.stop(now + duration + 0.01);
  }

  kick() {
    this.playTone(190, 0.09, 'triangle', 0.22, 55);
    this.playNoise(0.04, 0.08, 900);
  }

  pass() {
    this.playTone(280, 0.07, 'square', 0.1, 140);
  }

  jump() {
    this.playTone(220, 0.12, 'square', 0.09, 520);
  }

  punch() {
    this.playNoise(0.1, 0.22, 300);
    this.playTone(160, 0.11, 'sawtooth', 0.18, 45);
  }

  hitStun() {
    this.playTone(420, 0.07, 'square', 0.14, 150);
    this.playTone(240, 0.14, 'square', 0.14, 90, 0.06);
  }

  superShot() {
    this.playTone(300, 0.08, 'square', 0.16, 900);
    this.playTone(600, 0.15, 'sawtooth', 0.18, 1200, 0.06);
    this.playNoise(0.22, 0.2, 600, 0.04);
    this.playTone(140, 0.25, 'triangle', 0.22, 50, 0.05);
  }

  postHit() {
    this.playTone(680, 0.18, 'square', 0.14, 520);
    this.playTone(510, 0.14, 'triangle', 0.12, 380, 0.05);
  }

  whistle() {
    this.playTone(2400, 0.12, 'square', 0.09, 2550);
    this.playTone(2500, 0.24, 'square', 0.09, 2350, 0.14);
  }

  lightning() {
    this.playNoise(0.32, 0.24, 220);
    this.playTone(900, 0.08, 'sawtooth', 0.14, 180);
    this.playTone(750, 0.14, 'square', 0.12, 95, 0.08);
  }

  tornado() {
    this.playNoise(0.18, 0.1, 1200);
    this.playTone(280, 0.16, 'triangle', 0.08, 520);
  }

  goalFanfare() {
    const notes = [
      [523.25, 0.11, 0.0],
      [659.25, 0.11, 0.11],
      [783.99, 0.11, 0.22],
      [1046.5, 0.28, 0.33],
      [783.99, 0.12, 0.62],
      [1046.5, 0.42, 0.75]
    ];
    for (const [f, d, t] of notes) {
      this.playTone(f, d, 'square', 0.14, null, t);
      this.playTone(f / 2, d, 'triangle', 0.12, null, t);
    }
    this.playNoise(0.7, 0.09, 800, 0.1);
  }

  menuBlip() {
    this.playTone(660, 0.05, 'square', 0.08, 880);
  }

  startBgm() {
    this.stopBgm();
    // Upbeat 8-bit Nekketsu-inspired chiptune loop
    const melody = [
      523, 0, 659, 784, 659, 0, 587, 523,
      440, 0, 523, 659, 587, 0, 523, 494,
      523, 0, 659, 784, 880, 0, 784, 659,
      587, 659, 784, 587, 523, 0, 0, 0
    ];
    const bass = [
      131, 131, 196, 131, 165, 165, 196, 165,
      110, 110, 165, 110, 147, 147, 196, 147,
      131, 131, 196, 131, 175, 175, 220, 175,
      147, 147, 196, 147, 131, 196, 131, 0
    ];
    this.bgmStep = 0;
    this.bgmTimer = setInterval(() => {
      if (this.muted || !this.bgmEnabled) return;
      const m = melody[this.bgmStep % melody.length];
      const b = bass[this.bgmStep % bass.length];
      if (m > 0) this.playTone(m, 0.11, 'square', 0.045);
      if (b > 0) this.playTone(b, 0.12, 'triangle', 0.06);
      if (this.bgmStep % 4 === 2) this.playNoise(0.03, 0.025, 2200);
      this.bgmStep++;
    }, 145);
  }

  stopBgm() {
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }
}

window.RetroAudio = RetroAudio;
