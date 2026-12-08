// Efectos de sonido sintetizados (sin archivos) + ambiente suave.
export class Audio {
  constructor() { this.ctx = null; this.on = true; }
  unlock() {
    if (this.ctx) { this.ctx.resume?.(); return; }
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ctx.createGain(); this.master.gain.value = 0.5; this.master.connect(this.ctx.destination);
      this.startAmbience();
    } catch (e) { this.ctx = null; }
  }
  tone(freq, dur, type = 'sine', vol = 0.2, slide = 0, delay = 0) {
    if (!this.ctx || !this.on) return;
    const t = this.ctx.currentTime + delay, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.05);
  }
  noise(dur, vol = 0.15, freq = 1200, delay = 0) {
    if (!this.ctx || !this.on) return;
    const t = this.ctx.currentTime + delay, n = this.ctx.sampleRate * dur, b = this.ctx.createBuffer(1, n, this.ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = this.ctx.createBufferSource(); s.buffer = b; const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq;
    const g = this.ctx.createGain(); g.gain.value = vol; s.connect(f); f.connect(g); g.connect(this.master); s.start(t);
  }
  startAmbience() {
    // pad suave
    const c = this.ctx, g = c.createGain(); g.gain.value = 0.035; g.connect(this.master); this.amb = g;
    [196, 293.66, 392, 523.25].forEach((f, i) => {
      const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = f;
      const l = c.createOscillator(); l.frequency.value = 0.07 + i * 0.03; const lg = c.createGain(); lg.gain.value = 2; l.connect(lg); lg.connect(o.frequency); l.start();
      const og = c.createGain(); og.gain.value = 0.6 / (i + 1); o.connect(og); og.connect(g); o.start();
    });
  }
  setNight(n) { if (this.amb) this.amb.gain.value = 0.03 + n * 0.02; }
  toggle() { this.on = !this.on; if (this.master) this.master.gain.value = this.on ? 0.5 : 0; return this.on; }
  jump() { this.tone(320, 0.15, 'triangle', 0.08, 200); }
  land() { this.noise(0.12, 0.12, 300); }
  whoosh() { this.noise(0.3, 0.12, 900); }
  shoot() { this.tone(880, 0.22, 'sawtooth', 0.05, -500); this.tone(1320, 0.15, 'sine', 0.06, -600); }
  zap(type) { const f = { fuego: 500, agua: 700, planta: 600, tierra: 260, viento: 900 }[type] || 600; this.tone(f, 0.15, 'triangle', 0.035, -f * 0.4); }
  impact() { this.noise(0.1, 0.15, 1500); }
  hit() { this.tone(160, 0.25, 'square', 0.08, -90); this.noise(0.15, 0.2, 500); }
  beamStart() { this.tone(400, 0.4, 'sine', 0.05, 400); }
  beamTick(p) { this.tone(500 + p * 900, 0.08, 'sine', 0.03); }
  capture() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.35, 'triangle', 0.09, 0, i * 0.08)); }
  fail() { this.tone(300, 0.3, 'triangle', 0.07, -150); }
  chest() { [392, 523, 659, 784, 988, 1318].forEach((f, i) => this.tone(f, 0.5, 'sine', 0.08, 0, i * 0.09)); }
  levelUp() { [659, 784, 988].forEach((f, i) => this.tone(f, 0.3, 'triangle', 0.08, 0, i * 0.07)); }
  pop() { this.tone(260, 0.18, 'triangle', 0.08, 500); this.noise(0.15, 0.1, 400); }
  power(type) {
    const f = { fuego: 220, agua: 520, planta: 392, tierra: 110, viento: 660 }[type] || 400;
    this.tone(f, 0.5, 'triangle', 0.09, f * 0.8); this.tone(f * 1.5, 0.35, 'sine', 0.06, f, 0.06);
    if (type === 'tierra' || type === 'viento') this.noise(0.6, 0.14, type === 'tierra' ? 200 : 1400);
  }
  boom() { this.tone(90, 0.6, 'sine', 0.22, -50); this.noise(0.45, 0.25, 260); }
  splash() { this.noise(0.5, 0.18, 1800); this.tone(700, 0.3, 'sine', 0.04, 300); }
  combo() { [392, 523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.45, 'sawtooth', 0.04, 0, i * 0.05)); this.tone(130, 0.9, 'triangle', 0.12, -40); }
  alarm() { [440, 330, 440, 330].forEach((f, i) => this.tone(f, 0.22, 'square', 0.04, 0, i * 0.2)); }
  enemyCast() { this.tone(300, 0.35, 'sawtooth', 0.03, 300); }
  charge(k) { this.tone(300 + k * 700, 0.07, 'sine', 0.02 + k * 0.02); }
  chargeShot() { this.tone(1320, 0.4, 'sawtooth', 0.06, -900); this.noise(0.3, 0.15, 2000); this.tone(180, 0.4, 'sine', 0.12, -80); }
  death() { this.tone(220, 1.2, 'sawtooth', 0.06, -150); }
}
