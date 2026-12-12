// Efectos de sonido sintetizados (sin archivos) + música de fondo generada en el momento.
export class Audio {
  constructor() { this.ctx = null; this.on = true; }
  unlock() {
    if (this.ctx) { this.ctx.resume?.(); return; }
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ctx.createGain(); this.master.gain.value = 0.5; this.master.connect(this.ctx.destination);
      this.out = this.master;
      this.sfx = this.ctx.createGain(); this.sfx.connect(this.master); this.mus = this.ctx.createGain(); this.mus.connect(this.master);
      this.startAmbience(); this.startRain();
      if (this.vols) this.setVolumes(...this.vols);
    } catch (e) { this.ctx = null; }
  }
  tone(freq, dur, type = 'sine', vol = 0.2, slide = 0, delay = 0) {
    if (!this.ctx || !this.on) return;
    const t = this.ctx.currentTime + delay, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.sfx); o.start(t); o.stop(t + dur + 0.05);
  }
  noise(dur, vol = 0.15, freq = 1200, delay = 0) {
    if (!this.ctx || !this.on) return;
    const t = this.ctx.currentTime + delay, n = this.ctx.sampleRate * dur, b = this.ctx.createBuffer(1, n, this.ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = this.ctx.createBufferSource(); s.buffer = b; const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq;
    const g = this.ctx.createGain(); g.gain.value = vol; s.connect(f); f.connect(g); g.connect(this.sfx); s.start(t);
  }
  // ---------------- música de fondo ----------------
  // pequeño compositor: acordes, bajo, arpegio de marimba, melodía y percusión suave con reverberación.
  // De día: alegre en Do mayor. De noche: lenta y tranquila en La menor.
  startAmbience() {
    const c = this.ctx;
    this.amb = c.createGain(); this.amb.gain.value = 1.6; this.amb.connect(this.mus);
    this.mDry = c.createGain(); this.mDry.gain.value = 0.9; this.mDry.connect(this.amb);
    const conv = c.createConvolver(), len = c.sampleRate * 2.8, ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    conv.buffer = ir; this.mSend = c.createGain(); this.mSend.gain.value = 1; this.mSend.connect(conv);
    const wet = c.createGain(); wet.gain.value = 0.32; conv.connect(wet); wet.connect(this.amb);
    const nb = c.createBuffer(1, c.sampleRate * 0.08, c.sampleRate), nd = nb.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / nd.length, 3);
    this.shakerBuf = nb;
    this.night = 0; this.mStep = 0; this.mNext = c.currentTime + 0.3; this.mBar = 0; this.mMode = 'day';
    this.newSong();
    this.musT = setInterval(() => this.musTick(), 50);
  }
  hz(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  // genera melodías (A y B) para la próxima vuelta de la canción
  newSong() {
    const R = Math.random;
    const rhythms = [[1, 0, 1, 0, 1, 1, 0, 0], [1, 0, 0, 1, 0, 0, 1, 0], [1, 1, 0, 1, 0, 0, 0, 0], [0, 0, 1, 0, 1, 0, 1, 1], [1, 0, 1, 1, 1, 0, 0, 0], [1, 0, 0, 0, 1, 0, 1, 0]];
    const mk = () => {
      const bars = []; let deg = 4 + Math.floor(R() * 3);
      for (let b = 0; b < 4; b++) {
        const rh = rhythms[Math.floor(R() * rhythms.length)], notes = [];
        for (let k = 0; k < 8; k++) {
          if (!rh[k]) { notes.push(null); continue; }
          deg += [-2, -1, -1, 0, 1, 1, 2][Math.floor(R() * 7)]; deg = Math.max(2, Math.min(10, deg));
          notes.push(deg);
        }
        if (b === 3) { notes.fill(null, 3); notes[0] = notes[0] ?? deg; }   // final de frase: nota larga
        bars.push(notes);
      }
      return bars;
    };
    this.song = { A: mk(), B: mk() };
  }
  musTick() {
    const c = this.ctx; if (!c) return;
    if (this.mNext < c.currentTime - 0.3) this.mNext = c.currentTime + 0.05;   // la pestaña estuvo en segundo plano
    while (this.mNext < c.currentTime + 0.25) { this.musStep(this.mNext); }
  }
  musStep(t) {
    const night = this.mMode === 'night', bpm = night ? 74 : 96, e = 60 / bpm / 2;   // corchea
    const st = this.mStep % 8, bar = this.mBar;
    if (st === 0 && bar % 4 === 0) this.mMode = this.night > 0.5 ? 'night' : 'day';
    const N = this.mMode === 'night';
    // progresiones: grados (raíz midi, tipo)
    const DAY = [[[48, 'M'], [43, 'M'], [45, 'm'], [41, 'M']], [[41, 'M'], [43, 'M'], [40, 'm'], [45, 'm']], [[50, 'm'], [43, 'M'], [48, 'M'], [45, 'm']], [[48, 'M'], [45, 'm'], [41, 'M'], [43, 'M']]];
    const NIGHT = [[[45, 'm'], [41, 'M'], [48, 'M'], [43, 'M']], [[45, 'm'], [50, 'm'], [41, 'M'], [40, 'm']]];
    const prog = N ? NIGHT[Math.floor(bar / 4) % 2] : DAY[Math.floor(bar / 4) % 4];
    const [root, q] = prog[bar % 4], tri = [0, q === 'm' ? 3 : 4, 7];
    const scale = N ? [57, 60, 62, 64, 67, 69, 72, 74, 76, 79, 81] : [60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84];   // pentatónica
    const sect = bar % 16, mel = sect < 4 ? null : sect < 8 ? this.song.A[sect % 4] : sect < 12 ? this.song.A[sect % 4] : this.song.B[sect % 4];
    // colchón de acordes al empezar cada compás
    if (st === 0) this.pad(t, tri.map(i => this.hz(root + 12 + i)), e * 8, N);
    // bajo
    if (st === 0 || (!N && st === 4) || (N && st === 6 && bar % 2)) this.bass(t, this.hz(root - 12 + (st === 4 ? 7 : 0)), e * (st === 0 ? 3.5 : 3), N);
    // arpegio de marimba
    const arp = N ? [0, null, 2, null, 1, null, 2, null] : [0, 2, 1, 2, 3, 2, 1, 2];
    const ai = arp[st]; if (ai !== null && !(N && sect < 2)) { const tones = [root + 12, root + 12 + tri[1], root + 12 + tri[2], root + 24]; this.marimba(t, this.hz(tones[ai] + 12), N ? 0.035 : 0.045, N); }
    // melodía
    if (mel && mel[st] !== null) {
      let m = scale[Math.min(scale.length - 1, mel[st])];
      const dur = (mel.slice(st + 1).findIndex(x => x !== null) + 1 || 8 - st) * e;
      this.lead(t, this.hz(m), Math.min(dur, e * 4), N);
    }
    // percusión suave
    if (!N && sect >= 4) {
      if (st % 2 === 1) this.shaker(t, st === 3 || st === 7 ? 0.05 : 0.03);
      if (st === 0 || st === 4) this.kick(t);
    } else if (N && sect >= 4 && st % 4 === 2) this.shaker(t, 0.02);
    this.mNext += e; this.mStep++;
    if (this.mStep % 8 === 0) { this.mBar++; if (this.mBar % 16 === 0) this.newSong(); }
  }
  env(g, t, a, peak, dec) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec); }
  route(node, send) { node.connect(this.mDry); if (send) { const s = this.ctx.createGain(); s.gain.value = send; node.connect(s); s.connect(this.mSend); } }
  marimba(t, f, vol, night) {
    const c = this.ctx, g = c.createGain(), o = c.createOscillator(), o2 = c.createOscillator(), g2 = c.createGain();
    o.type = 'sine'; o.frequency.value = f; o2.type = 'sine'; o2.frequency.value = f * 4.01;
    this.env(g, t, 0.006, vol, night ? 1.1 : 0.7); this.env(g2, t, 0.003, vol * 0.35, 0.08);
    o.connect(g); o2.connect(g2); g2.connect(g); this.route(g, 0.45);
    o.start(t); o2.start(t); o.stop(t + 1.3); o2.stop(t + 0.2);
  }
  lead(t, f, dur, night) {
    const c = this.ctx, g = c.createGain(), o = c.createOscillator(), o2 = c.createOscillator(), lp = c.createBiquadFilter();
    o.type = night ? 'sine' : 'triangle'; o.frequency.value = f; o2.type = 'sine'; o2.frequency.value = f * 2; o2.detune.value = 4;
    const vib = c.createOscillator(), vg = c.createGain(); vib.frequency.value = 5; vg.gain.value = f * 0.006; vib.connect(vg); vg.connect(o.frequency);
    lp.type = 'lowpass'; lp.frequency.value = night ? 1600 : 2600;
    const v = night ? 0.05 : 0.055, rel = Math.max(0.25, dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.03); g.gain.setTargetAtTime(v * 0.6, t + 0.08, 0.2); g.gain.setTargetAtTime(0.0001, t + rel * 0.85, 0.12);
    const g2 = c.createGain(); g2.gain.value = 0.25; o2.connect(g2); g2.connect(lp); o.connect(lp); lp.connect(g); this.route(g, 0.6);
    for (const x of [o, o2, vib]) { x.start(t); x.stop(t + rel + 0.8); }
  }
  bass(t, f, dur, night) {
    const c = this.ctx, g = c.createGain(), o = c.createOscillator(), lp = c.createBiquadFilter();
    o.type = 'triangle'; o.frequency.value = f; lp.type = 'lowpass'; lp.frequency.value = night ? 300 : 420;
    const v = night ? 0.09 : 0.1;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.02); g.gain.setTargetAtTime(v * 0.5, t + 0.1, 0.3); g.gain.setTargetAtTime(0.0001, t + dur, 0.08);
    o.connect(lp); lp.connect(g); this.route(g, 0.1); o.start(t); o.stop(t + dur + 0.6);
  }
  pad(t, freqs, dur, night) {
    const c = this.ctx, g = c.createGain(), lp = c.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = night ? 650 : 950; lp.Q.value = 0.3;
    const v = night ? 0.022 : 0.018;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + Math.min(1, dur * 0.4)); g.gain.setTargetAtTime(0.0001, t + dur * 0.92, 0.35);
    for (const f of freqs) for (const dt of [-7, 7]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = dt; o.connect(lp); o.start(t); o.stop(t + dur + 1.8); }
    lp.connect(g); this.route(g, 0.7);
  }
  shaker(t, v) {
    const c = this.ctx, s = c.createBufferSource(), hp = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.shakerBuf; hp.type = 'highpass'; hp.frequency.value = 6500; g.gain.value = v;
    s.connect(hp); hp.connect(g); this.route(g, 0.2); s.start(t);
  }
  kick(t) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.12);
    this.env(g, t, 0.004, 0.11, 0.18); o.connect(g); this.route(g, 0); o.start(t); o.stop(t + 0.3);
  }
  setVolumes(vol, music, sfx) {
    this.vols = [vol, music, sfx]; if (!this.ctx) return;
    this.master.gain.value = this.on ? 0.6 * vol : 0; this.mus.gain.value = music * 1.4; this.sfx.gain.value = sfx;
  }
  startRain() {
    const c = this.ctx, n = c.sampleRate * 2, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
    let last = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; last = last * 0.6 + w * 0.4; d[i] = last; }
    const s = c.createBufferSource(); s.buffer = b; s.loop = true;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2400;
    this.rainG = c.createGain(); this.rainG.gain.value = 0; s.connect(f); f.connect(this.rainG); this.rainG.connect(this.mus); s.start();
  }
  setRain(v) { if (this.rainG) this.rainG.gain.value = v * 0.16; }
  setNight(n) {
    this.night = n; if (!this.amb) return;
    const target = this.duck ? 0.0001 : 1.6;
    if (target !== this.ambTarget) { this.ambTarget = target; this.amb.gain.setTargetAtTime(target, this.ctx.currentTime, 0.6); }
  }
  toggle() { this.on = !this.on; if (this.master) this.master.gain.value = this.on ? 0.6 * (this.vols?.[0] ?? 0.8) : 0; return this.on; }
  chirp(delay = 0) { this.tone(1900, 0.09, 'sine', 0.07, 700, delay); this.tone(2300, 0.08, 'sine', 0.05, 500, delay + 0.1); }
  frutis() { [784, 988, 1175, 1319, 1568].forEach((f, i) => { this.tone(f, 0.1, 'square', 0.035, -200, i * 0.08); this.tone(f * 1.5, 0.08, 'sine', 0.03, 0, i * 0.08 + 0.04); }); this.noise(0.25, 0.05, 3000, 0.45); }
  // canto de ballena: notas largas que se deslizan
  whale(delay = 0, k = 1) { this.tone(330, 1.1 * k, 'sine', 0.07, 220, delay); this.tone(495, 0.9 * k, 'sine', 0.04, -150, delay + 0.35 * k); this.tone(165, 1.2 * k, 'triangle', 0.03, 60, delay); }
  dance() { [523, 659, 784, 659, 1046].forEach((f, i) => this.tone(f, 0.16, 'triangle', 0.05, 0, i * 0.09)); }
  // música tranquila del Jardín de las Luciérnagas: acordes suaves + campanitas en escala pentatónica con eco
  gardenStart() {
    if (!this.ctx) return; this.gardenStop(true);
    const c = this.ctx, t0 = c.currentTime + 0.1, out = c.createGain();
    out.gain.setValueAtTime(0.0001, t0); out.gain.exponentialRampToValueAtTime(0.9, t0 + 2.5); out.connect(this.mus);
    const dl = c.createDelay(1); dl.delayTime.value = 0.42; const fb = c.createGain(); fb.gain.value = 0.38; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400;
    dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(out);
    const nodes = [];
    const note = (f, t, dur, vol, type = 'sine', att = 0.015, wet = true) => {
      const o = c.createOscillator(), e = c.createGain(); o.type = type; o.frequency.value = f;
      e.gain.setValueAtTime(0.0001, t); e.gain.exponentialRampToValueAtTime(vol, t + att); e.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(e); e.connect(out); if (wet) e.connect(dl); o.start(t); o.stop(t + dur + 0.1); nodes.push(o);
    };
    const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
    // D - Bm - G - A (re mayor), 4 s cada uno
    const chords = [[50, 57, 62, 66], [47, 54, 62, 66], [43, 55, 62, 67], [45, 57, 61, 64]];
    const penta = [62, 64, 66, 69, 71, 74, 76, 78, 81];
    const beat = 0.5; let idx = 4;
    for (let bar = 0; bar < 9; bar++) {
      const tb = t0 + bar * 4, ch = chords[bar % 4];
      ch.forEach((m, i) => { note(hz(m), tb + i * 0.04, 4.6, i === 0 ? 0.05 : 0.028, i === 0 ? 'sine' : 'triangle', 0.9, i > 0); });
      // arpegio muy suave
      [0, 1, 2, 3, 2, 1].forEach((k, i) => note(hz(ch[k] + 12), tb + i * 0.66, 1.4, 0.018, 'sine', 0.01));
      for (let b = 0; b < 8; b++) {
        if (Math.random() < 0.35 || (bar === 0 && b < 2)) continue;
        idx = Math.max(0, Math.min(penta.length - 1, idx + Math.round((Math.random() - 0.5) * 3.2)));
        const tt = tb + b * beat, f = hz(penta[idx] + 12);
        note(f, tt, 1.6, 0.05, 'sine', 0.008); note(f * 2, tt, 0.6, 0.012, 'sine', 0.005);
      }
    }
    this.sak = { out, nodes };
  }
  gardenStop(now = false) {
    if (!this.sak || !this.ctx) return; const { out, nodes } = this.sak, t = this.ctx.currentTime; this.sak = null;
    out.gain.cancelScheduledValues(t); out.gain.setValueAtTime(Math.max(0.0001, out.gain.value), t); out.gain.exponentialRampToValueAtTime(0.0001, t + (now ? 0.05 : 2.5));
    setTimeout(() => { nodes.forEach(o => { try { o.stop(); } catch (e) { /* ya parado */ } }); out.disconnect(); }, now ? 100 : 2700);
  }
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
  // calabozo
  roar() { this.tone(110, 1.3, 'sawtooth', 0.12, -60); this.tone(73, 1.5, 'square', 0.06, -30); this.noise(1.2, 0.22, 300); this.noise(0.9, 0.12, 900, 0.1); }
  rumble() { this.noise(2.2, 0.25, 120); this.tone(45, 2.2, 'sine', 0.18, -10); }
  gate() { this.noise(0.6, 0.18, 700); [0, 0.12, 0.24, 0.36].forEach(d => this.tone(180, 0.1, 'square', 0.03, -40, d)); this.tone(70, 0.4, 'sine', 0.15, -20, 0.5); }
  caveStart() {
    // goteo y viento lejano
    if (!this.ctx) return; this.caveStop();
    this.caveT = setInterval(() => { if (Math.random() < 0.6) this.tone(1400 + Math.random() * 900, 0.12, 'sine', 0.03, -700); if (Math.random() < 0.15) this.noise(1.6, 0.04, 300); }, 900);
  }
  caveStop() { if (this.caveT) clearInterval(this.caveT); this.caveT = null; }
  // música de jefe: bajo pulsante, tambores y una melodía menor
  bossStart() {
    if (!this.ctx) return; this.bossStop();
    const hz = (m) => 440 * Math.pow(2, (m - 69) / 12), bass = [38, 38, 41, 36], mel = [62, 65, 64, 62, 60, 62, 57, 58];
    let step = 0;
    const tick = () => {
      const b = bass[Math.floor(step / 8) % 4];
      if (step % 2 === 0) this.tone(hz(b), 0.22, 'sawtooth', 0.07, 0);
      if (step % 4 === 0) { this.tone(60, 0.25, 'sine', 0.22, -30); this.noise(0.08, 0.1, 150); }
      if (step % 8 === 4) this.noise(0.15, 0.12, 1800);
      if (step % 4 === 2) this.tone(hz(mel[(step / 4 | 0) % 8] + 12), 0.3, 'triangle', 0.035, 0);
      step++;
    };
    this.bossT = setInterval(tick, 150);
  }
  bossStop() { if (this.bossT) clearInterval(this.bossT); this.bossT = null; }
  charge(k) { this.tone(300 + k * 700, 0.07, 'sine', 0.02 + k * 0.02); }
  chargeShot() { this.tone(1320, 0.4, 'sawtooth', 0.06, -900); this.noise(0.3, 0.15, 2000); this.tone(180, 0.4, 'sine', 0.12, -80); }
  pet() { this.tone(880, 0.12, 'sine', 0.06, 200); this.tone(1175, 0.18, 'sine', 0.05, 0, 0.1); }
  evolveStart() { for (let i = 0; i < 12; i++) this.tone(300 + i * 60, 0.3, 'sine', 0.035, 0, i * 0.25); }
  thunder() { this.noise(2.2, 0.35, 120); this.noise(1.2, 0.2, 400, 0.1); }
  death() { this.tone(220, 1.2, 'sawtooth', 0.06, -150); }
}
