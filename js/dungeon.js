// Parte 5 — Cueva Raíz: calabozo con salas, trampas, espíritus corrompidos, un Orco Titán y el gran jefe.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { height, setHeightOverride, PLACES } from './world.js';
import { texturize } from './textures.js';
import { rng, fbm } from './noise.js';
import { Enemy, KINDS } from './enemies.js';
import { Spirit, SPECIES, buildSpiritModel } from './spirits.js';
import { glowTexture } from './particles.js';

const DG = new THREE.Vector3(900, 0, 600);   // lejos de la isla, bajo tierra
const FLOOR = 1.0;
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const L = (x, z, y = FLOOR) => V3(DG.x + x, y, DG.z + z);   // local -> mundo

// salas: rectángulos [x0, x1, z0, z1] o círculo [cx, cz, r]; h = altura del techo
const AREAS = [
  { id: 'entrada',   name: 'Cueva Raíz · Entrada',          rect: [-9, 9, -16, 1],     h: 9 },
  { id: 'pasillo1',  name: 'Cueva Raíz · Pasillo de púas',  rect: [-3.4, 3.4, -33, -15], h: 6 },
  { id: 'pilares',   name: 'Cueva Raíz · Sala de los Pilares', rect: [-15, 15, -62, -32], h: 11 },
  { id: 'pasillo2',  name: 'Cueva Raíz · Galería',          rect: [-3.4, 3.4, -78, -61], h: 6 },
  { id: 'tesoro',    name: 'Cueva Raíz · Cámara del tesoro', rect: [3, 14, -75, -63],   h: 6 },
  { id: 'cristales', name: 'Cueva Raíz · Caverna de Cristal', rect: [-17, 17, -106, -77], h: 13 },
  { id: 'pasillo3',  name: 'Cueva Raíz · Puerta del Rey',   rect: [-4.5, 4.5, -122, -105], h: 10 },
  { id: 'arena',     name: 'Cueva Raíz · Trono del Rey Hongo', circle: [0, -150, 28], h: 20 },
];
const inArea = (a, x, z) => a.rect ? (x >= a.rect[0] && x <= a.rect[1] && z >= a.rect[2] && z <= a.rect[3]) : Math.hypot(x - a.circle[0], z - a.circle[1]) <= a.circle[2];
const areaAt = (x, z) => { for (const a of AREAS) if (inArea(a, x, z)) return a; return null; };
// rejas que cierran las salas de combate
const GATES = [
  { id: 'g1', z: -32, x0: -3.4, x1: 3.4 }, { id: 'g2', z: -62, x0: -3.4, x1: 3.4 },
  { id: 'g3', z: -77, x0: -3.4, x1: 3.4 }, { id: 'g4', z: -106, x0: -4.5, x1: 4.5 },
  { id: 'boss', z: -122.5, x0: -4.5, x1: 4.5, big: true },
];

// ---------------- texturas hechas con código ----------------
function tileTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), R = rng(7);
  x.fillStyle = '#2a2430'; x.fillRect(0, 0, 256, 256);
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
    const off = j % 2 ? 32 : 0, l = 46 + R() * 22;
    x.fillStyle = `hsl(${255 + R() * 30}, ${8 + R() * 8}%, ${l * 0.62}%)`;
    x.fillRect(i * 64 + off + 3 - (off && i === 3 ? 256 : 0), j * 64 + 3, 58, 58);
    if (off && i === 3) x.fillRect(off - 32 + 3, j * 64 + 3, 26, 58);
    for (let k = 0; k < 40; k++) { x.fillStyle = `rgba(0,0,0,${R() * 0.12})`; x.fillRect(i * 64 + R() * 64, j * 64 + R() * 64, 2 + R() * 5, 2 + R() * 5); }
    if (R() < 0.3) { x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(i * 64 + R() * 64, j * 64 + R() * 64); for (let s = 0; s < 3; s++) x.lineTo(i * 64 + R() * 64, j * 64 + R() * 64); x.stroke(); }
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function bannerTexture(icon) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#4a1f6a'); g.addColorStop(1, '#2a0f40'); x.fillStyle = g; x.fillRect(0, 0, 128, 256);
  x.fillStyle = '#d9a83a'; x.fillRect(0, 0, 128, 10); x.fillRect(8, 0, 6, 256); x.fillRect(114, 0, 6, 256);
  x.beginPath(); x.moveTo(0, 230); x.lineTo(64, 256); x.lineTo(128, 230); x.lineTo(128, 256); x.lineTo(0, 256); x.fillStyle = '#000'; x.globalCompositeOperation = 'destination-out'; x.fill(); x.globalCompositeOperation = 'source-over';
  x.font = '64px serif'; x.textAlign = 'center'; x.fillText(icon, 64, 130);
  x.strokeStyle = '#d9a83a'; x.lineWidth = 3; x.beginPath(); x.arc(64, 108, 44, 0, 6.3); x.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function runeTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); x.translate(256, 256);
  x.strokeStyle = '#ffffff'; x.shadowColor = '#c08cff'; x.shadowBlur = 12;
  for (const [r, w] of [[240, 6], [200, 3], [120, 4]]) { x.lineWidth = w; x.beginPath(); x.arc(0, 0, r, 0, 6.3); x.stroke(); }
  x.lineWidth = 3; for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283, b = (i + 2) / 6 * 6.283; x.beginPath(); x.moveTo(Math.cos(a) * 200, Math.sin(a) * 200); x.lineTo(Math.cos(b) * 200, Math.sin(b) * 200); x.stroke(); }
  x.font = '34px serif'; x.fillStyle = '#fff'; x.textAlign = 'center';
  const glyphs = 'ᚱᚨᛁᛉᛟᚾᚷᛞᛗᛚᚹᛏᛒᛖ';
  for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; x.save(); x.rotate(a); x.fillText(glyphs[i], 0, -212); x.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ---------------- jefe final ----------------
class Boss extends Enemy {
  constructor(game, gltf, pos) {
    super(game, 'reycorrupto', gltf, pos);
    this.bar.visible = false; this.phase = 1; this.intro = 3.2; this.state = 'spawn'; this.lock = 3.2;
    this.rings = []; this.airY = 0; this.jump = null; this.summonCd = 12; this.atkCd = 2; this.lastAtk = '';
    this.model.scale.setScalar(0.01); this.spawnPop = 1;
    // aura de corrupción
    this.aura2 = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0x9a4aff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.55 }));
    this.aura2.scale.setScalar(16); this.aura2.position.y = 4; this.model.add(this.aura2);
    if (this.aura) this.aura.visible = false;
  }
  hit(dmg, from, o = {}) {
    if (this.intro > 0 || this.state === 'dead') return;
    const was = this.hp; super.hit(dmg, from, { ...o, knock: 0, lift: 0 });
    this.knock = null; this.lift = 0;
    // no interrumpir sus ataques con cada golpe
    if (this.oneShot === this.actions.Hit_A) { this.oneShot = null; }
    void was;
  }
  die() {
    this.state = 'dead'; this.t = 0; this.play('Death_C_Skeletons', true, 0.1); this.cancelHeavy();
    for (const r of this.rings) this.game.scene.remove(r.m); this.rings = [];
    this.game.dungeon.onBossDead(this);
  }
  ring(speed = 10, max = 30) {
    const g = this.game;
    const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.22, 8, 96), new THREE.MeshBasicMaterial({ color: 0xc07aff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.rotation.x = Math.PI / 2; m.position.copy(this.pos).setY(FLOOR + 0.35); g.scene.add(m);
    this.rings.push({ m, r: 1.5, speed, max, hit: false });
    g.audio.tone(80, 0.5, 'sawtooth', 0.08, -30);
  }
  spores(n = 11) {
    const g = this.game, pl = g.player, from = this.pos.clone().add(V3(0, 5.5, 0));
    const to = pl.pos.clone().add(V3(0, 1, 0)).sub(from); const base = Math.atan2(to.x, to.z);
    for (let i = 0; i < n; i++) {
      const a = base + (i - (n - 1) / 2) * 0.16, c = new THREE.Color(i % 2 ? '#c07aff' : '#7aff9a');
      const dir = V3(Math.sin(a), -0.18, Math.cos(a)).normalize();
      g.combat.shots.push({ obj: g.combat.makeOrb(c, 1.5), pos: from.clone(), vel: dir.multiplyScalar(12), life: 3, dmg: 14, color: c, target: null, homing: 0, owner: 'enemy', hitSet: new Set(), size: 0.45, seek: 0.25 });
    }
    g.audio.enemyCast?.(); g.audio.tone(200, 0.6, 'sawtooth', 0.06, 300);
  }
  update(dt, night) {
    const g = this.game, pl = g.player, fx = g.fx;
    const spd = this.phase === 3 ? 1.3 : 1;
    this.mixer.update(dt * spd * (this.st.slow > 0 ? 0.8 : 1)); this.t += dt; this.lock = Math.max(0, this.lock - dt); this.atkCd -= dt; this.summonCd -= dt;
    for (const tm of this.timers) { tm.t -= dt; if (tm.t <= 0) { tm.done = true; if (this.state !== 'dead') tm.fn(); } }
    if (this.timers.length) this.timers = this.timers.filter(tm => !tm.done);
    if (this.flash > 0 || this.flashOn) { this.flash = Math.max(0, this.flash - dt * 6); this.flashOn = this.flash > 0; for (const m of this.mats) { m.emissive.setRGB(1, 1, 1); m.emissiveIntensity = this.flash * 0.6; } }
    else for (const m of this.mats) { m.emissive.set(this.phase === 3 ? '#ff2a6a' : '#6a2aff'); m.emissiveIntensity = 0.18 + Math.sin(this.t * 3) * 0.08 + (this.phase === 3 ? 0.15 : 0); }
    for (const kk of ['burn', 'slow', 'stun']) if (this.st[kk] > 0) this.st[kk] = Math.max(0, this.st[kk] - dt * (kk === 'stun' ? 3 : 1));
    if (this.st.burn > 0) { this.burnAcc = (this.burnAcc || 0) + this.st.burnDps * dt; if (this.burnAcc >= 3) { const d = Math.floor(this.burnAcc); this.burnAcc -= d; this.hit(d, this.pos, { dot: true }); } }
    this.aura2.material.opacity = 0.4 + Math.sin(this.t * 2.5) * 0.15; this.aura2.material.color.set(this.phase === 3 ? 0xff3a8a : 0x9a4aff);
    // anillos de onda expansiva: hay que saltarlos
    for (const r of this.rings) {
      r.r += r.speed * dt; r.m.scale.set(r.r, r.r, 1); r.m.material.opacity = Math.max(0, 0.9 * (1 - r.r / r.max));
      const d = Math.hypot(pl.pos.x - r.m.position.x, pl.pos.z - r.m.position.z);
      if (!r.hit && !pl.dead && Math.abs(d - r.r) < 0.9 && pl.pos.y - FLOOR < 0.55) { r.hit = true; pl.hurt(18, r.m.position); }
    }
    this.rings = this.rings.filter(r => { if (r.r > r.max) { g.scene.remove(r.m); return false; } return true; });
    if (this.state === 'dead') {
      if (this.t > 2.5) this.model.position.y -= dt * 1.5;
      if (this.t > 2) { const s = Math.max(0.01, 1 - (this.t - 2) / 2.5); this.model.scale.setScalar(s); }
      if (Math.random() < dt * 30) g.particles.emit(this.pos.clone().add(V3((Math.random() - 0.5) * 6, Math.random() * 8, (Math.random() - 0.5) * 6)), { color: new THREE.Color(Math.random() < 0.5 ? '#ffffff' : '#ffd36a'), size: 0.7, spread: 0.3, vel: [0, 3, 0], velRand: 2, life: 1 });
      if (this.t > 5) this.remove = true;
      return;
    }
    // entrada: crece del suelo y ruge
    if (this.intro > 0) {
      this.intro -= dt; const k = 1 - Math.max(0, this.intro - 1.2) / 2; this.model.scale.setScalar(Math.max(0.01, k));
      if (Math.random() < dt * 40) g.particles.emit(this.pos.clone().add(V3((Math.random() - 0.5) * 8, 0.3, (Math.random() - 0.5) * 8)), { color: new THREE.Color('#8a5aff'), size: 1, spread: 0.5, vel: [0, 4, 0], velRand: 2, life: 1 });
      if (this.intro <= 0) { this.state = 'chase'; this.play('Taunt', true); this.lock = 1.2; g.audio.roar(); fx.shake(1); fx.wave(this.pos, 14, 0xb07aff, 0.8); }
      this.place(dt); return;
    }
    // fases
    const f = this.hp / this.maxHp;
    if (this.phase === 1 && f < 0.66) { this.phase = 2; this.lock = 1.6; this.play('Taunt', true); g.audio.roar(); fx.shake(0.9); this.ring(9); g.ui.toast('🍄 <b>¡El Rey Hongo llama a sus súbditos!</b>', true); this.summon(3); }
    if (this.phase === 2 && f < 0.33) { this.phase = 3; this.lock = 1.8; this.play('Taunt', true); g.audio.roar(); fx.shake(1.2); this.ring(11); this.later(0.6, () => this.ring(11)); g.ui.toast('🔥 <b>¡El Rey Hongo Corrompido se enfurece!</b>', true); g.dungeon.flash('#ff3a8a'); }
    const to = pl.pos.clone().sub(this.pos).setY(0), d = to.length();
    let moving = false;
    if (this.jump) {
      // salto aplastante
      const J = this.jump; J.t += dt / J.dur; const k = Math.min(1, J.t);
      this.pos.lerpVectors(J.from, J.to, k); this.airY = Math.sin(k * Math.PI) * 9;
      if (k >= 1) {
        this.jump = null; this.airY = 0; const c = this.pos.clone();
        fx.shake(1.2); fx.wave(c, 9, 0xb07aff, 0.6); g.audio.boom(); g.audio.boom();
        g.particles.burst(c.clone().setY(FLOOR + 0.5), 80, { color: new THREE.Color('#9a8a7a'), size: 1, spread: 3, vel: [0, 4, 0], velRand: 8, grav: 9, life: 1 });
        if (Math.hypot(pl.pos.x - c.x, pl.pos.z - c.z) < 7.5 && pl.pos.y - FLOOR < 2) pl.hurt(34, c);
        if (this.phase >= 2) this.ring(10);
        this.lock = 0.9;
      }
    } else if (this.lock <= 0 && !pl.dead && this.st.stun <= 0) {
      const facingTo = Math.atan2(to.x, to.z); let dr = facingTo - this.facing; dr = Math.atan2(Math.sin(dr), Math.cos(dr)); this.facing += dr * Math.min(1, dt * 2.6 * spd);
      if (this.atkCd <= 0) this.attack(d, to);
      else if (d > 7) { this.pos.addScaledVector(to.normalize(), this.k.chase * spd * (this.st.slow > 0 ? 0.6 : 1) * dt); moving = true; }
    }
    if (!this.oneShot) this.play(moving ? 'Walking_D_Skeletons' : 'Idle');
    this.place(dt);
    g.dungeon.updateBossBar(this);
  }
  place() {
    this.pos.y = FLOOR; this.model.position.copy(this.pos); this.model.position.y += this.airY;
    this.model.rotation.y = this.facing;
  }
  summon(n) {
    const g = this.game;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28, p = this.pos.clone().add(V3(Math.cos(a) * 9, 0, Math.sin(a) * 9));
      g.dungeon.clampInside(p);
      const e = Math.random() < 0.5 ? g.dungeon.spawnCorrupt(p) : g.enemies.spawn('hongo', p); e.aggro = true;
      g.particles.burst(p.clone().setY(FLOOR + 0.5), 30, { color: new THREE.Color('#9a5aff'), size: 0.7, spread: 0.6, vel: [0, 3, 0], velRand: 2, life: 0.8 });
    }
  }
  attack(d, to) {
    const g = this.game, fx = g.fx, pl = g.player;
    const opts = [];
    if (d < 10) opts.push('barrido', 'barrido');
    opts.push('salto');
    opts.push('onda');
    if (this.phase >= 2) opts.push('esporas', 'esporas');
    if (this.phase >= 2 && this.summonCd <= 0) opts.push('invocar');
    if (this.phase >= 3) opts.push('lluvia', 'lluvia');
    let a = opts[Math.floor(Math.random() * opts.length)];
    if (a === this.lastAtk && opts.length > 2) a = opts.find(o => o !== a);
    this.lastAtk = a;
    const fast = this.phase === 3 ? 0.75 : 1;
    if (a === 'barrido') {
      // gran golpe en abanico delante de él
      const dir = to.clone().normalize(), c = this.pos.clone().addScaledVector(dir, 5.5), R = 6;
      this.tele = fx.telegraph(c, R, 1.1 * fast); this.heavyPending = true; this.lock = 1.6 * fast; this.atkCd = 2.4 * fast;
      this.play('Taunt', true, 0.1);
      this.later(0.65 * fast, () => this.play('1H_Melee_Attack_Chop', true, 0.05));
      this.later(1.1 * fast, () => {
        this.heavyPending = false; this.tele = null; fx.wave(c, R + 1, 0xff7a4a, 0.4); fx.shake(0.8); g.audio.boom();
        g.particles.burst(c.clone().setY(FLOOR + 0.3), 50, { color: new THREE.Color('#b8a090'), size: 0.9, spread: 2, vel: [0, 3, 0], velRand: 7, grav: 9, life: 0.8 });
        if (Math.hypot(pl.pos.x - c.x, pl.pos.z - c.z) < R && pl.pos.y - FLOOR < 2) pl.hurt(28, this.pos);
      });
    } else if (a === 'salto') {
      const target = pl.pos.clone(); g.dungeon.clampInside(target, 6);
      this.play('Taunt', true, 0.1); this.lock = 2.4 * fast; this.atkCd = 3.2 * fast;
      fx.telegraph(target, 7.5, 0.5 + 1.2 * fast, 0xff3a6a);
      this.later(0.5, () => { this.jump = { from: this.pos.clone(), to: target.setY(FLOOR), t: 0, dur: 1.2 * fast }; g.audio.whoosh(); });
    } else if (a === 'onda') {
      this.play('Unarmed_Melee_Attack_Punch_A', true, 0.1); this.lock = 1.4; this.atkCd = 2.8 * fast;
      const n = this.phase === 1 ? 2 : 3;
      for (let i = 0; i < n; i++) this.later(0.5 + i * 0.75 * fast, () => { this.ring(9 + this.phase); fx.shake(0.5); });
      if (!g.dungeon.ringTip) { g.dungeon.ringTip = true; g.ui.toast('💡 ¡Salta (<b>Espacio</b>) para esquivar las ondas moradas!', true); }
    } else if (a === 'esporas') {
      this.play('Unarmed_Melee_Attack_Punch_A', true, 0.1); this.lock = 1.3; this.atkCd = 2.6 * fast;
      this.later(0.45, () => this.spores(this.phase === 3 ? 15 : 11));
      if (this.phase === 3) this.later(1.1, () => this.spores(9));
    } else if (a === 'invocar') {
      this.summonCd = 20; this.play('Taunt', true, 0.1); this.lock = 1.5; this.atkCd = 2.5; g.audio.roar();
      this.later(0.7, () => this.summon(this.phase === 3 ? 4 : 3));
    } else if (a === 'lluvia') {
      // caen rocas y esporas del techo
      this.play('Taunt', true, 0.1); this.lock = 1.2; this.atkCd = 3;
      g.audio.rumble();
      for (let i = 0; i < 7; i++) {
        const p = pl.pos.clone().add(V3((Math.random() - 0.5) * 14, 0, (Math.random() - 0.5) * 14)); if (i === 0) p.copy(pl.pos);
        g.dungeon.clampInside(p, 2);
        const w = 1.1 + i * 0.12; fx.telegraph(p, 2.8, w, 0xff3a6a);
        this.later(w, () => {
          fx.wave(p, 3.4, 0xffa06a, 0.35); g.audio.boom(); fx.shake(0.35);
          g.particles.burst(p.clone().setY(FLOOR + 0.4), 30, { color: new THREE.Color('#8a7a6a'), size: 0.8, spread: 1, vel: [0, 3, 0], velRand: 6, grav: 10, life: 0.7 });
          if (Math.hypot(pl.pos.x - p.x, pl.pos.z - p.z) < 2.8) pl.hurt(22, p);
        });
      }
    }
  }
}

// ---------------- el calabozo ----------------
export class Dungeon {
  constructor(game) { this.game = game; this.active = false; this.group = null; this.t = 0; }
  get save() { const s = this.game.save; s.dungeon = s.dungeon || { cleared: 0, runs: 0 }; return s.dungeon; }

  // ¿se puede caminar aquí? (salas + rejas cerradas + obstáculos)
  walkable(x, z, r = 0.45) {
    const lx = x - DG.x, lz = z - DG.z;
    if (!areaAt(lx, lz)) return false;
    // margen contra las paredes
    if (r > 0) for (const [ox, oz] of [[r, 0], [-r, 0], [0, r], [0, -r]]) if (!areaAt(lx + ox, lz + oz)) return false;
    for (const g of GATES) if (this.gates?.[g.id]?.closed && lx >= g.x0 - 0.5 && lx <= g.x1 + 0.5 && Math.abs(lz - g.z) < 0.7 + r) return false;
    for (const o of this.obstacles || []) if (Math.hypot(lx - o.x, lz - o.z) < o.r + r) return false;
    return true;
  }
  constrain(next, prev) {
    if (!this.active) return;
    if (this.walkable(next.x, next.z)) return;
    if (this.walkable(next.x, prev.z)) { next.z = prev.z; return; }
    if (this.walkable(prev.x, next.z)) { next.x = prev.x; return; }
    next.x = prev.x; next.z = prev.z;
  }
  clampInside(p, r = 1) {
    // empuja un punto hacia dentro de la arena / sala si cae fuera
    for (let i = 0; i < 20 && !this.walkable(p.x, p.z, r); i++) p.lerp(L(0, -150), 0.15);
    return p;
  }
  ceilAt(x, z) { const a = areaAt(x - DG.x, z - DG.z); return a ? FLOOR + a.h : FLOOR + 6; }
  fixCamera(target, want) {
    // la cámara no atraviesa paredes, techo ni rejas cerradas
    const v = new THREE.Vector3(), last = target.clone();
    const inside = (x, z) => { const lx = x - DG.x, lz = z - DG.z; for (const [ox, oz] of [[0, 0], [0.35, 0], [-0.35, 0], [0, 0.35], [0, -0.35]]) if (!areaAt(lx + ox, lz + oz)) return false; return true; };
    for (let k = 1; k <= 24; k++) {
      v.copy(target).lerp(want, k / 24);
      if (!inside(v.x, v.z) || v.y > this.ceilAt(v.x, v.z) - 0.6) return last;
      const lx = v.x - DG.x;
      for (const g of GATES) if (this.gates?.[g.id]?.closed && lx >= g.x0 - 0.6 && lx <= g.x1 + 0.6 && (target.z - DG.z - g.z) * (v.z - DG.z - g.z) < 0.5) return last;
      last.copy(v);
    }
    return want;
  }
  zoneName() { return this.area?.name || 'Cueva Raíz'; }

  // ---------------- construcción ----------------
  build() {
    const G = new THREE.Group(); this.group = G; const R = rng(55);
    this.obstacles = []; this.lights = []; this.flames = []; this.anim = [];
    const rockM = texturize(new THREE.MeshStandardMaterial({ color: '#5d5268', roughness: 1 }), 'rock');
    const rockDark = texturize(new THREE.MeshStandardMaterial({ color: '#3a3244', roughness: 1 }), 'rock');
    const stoneM = texturize(new THREE.MeshStandardMaterial({ color: '#8a8296', roughness: 0.95 }), 'rock');
    const woodM = texturize(new THREE.MeshStandardMaterial({ color: '#6e4a30', roughness: 0.9 }), 'wood');
    const ironM = new THREE.MeshStandardMaterial({ color: '#2e2a34', roughness: 0.5, metalness: 0.7 });
    const goldM = new THREE.MeshStandardMaterial({ color: '#d9a83a', roughness: 0.35, metalness: 0.8 });
    const rootM = texturize(new THREE.MeshStandardMaterial({ color: '#4a3324', roughness: 1 }), 'bark');
    const boneM = new THREE.MeshStandardMaterial({ color: '#e8dcc0', roughness: 0.8 });
    const mesh = (geo, mat, x, y, z, shadow = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(DG.x + x, y, DG.z + z); m.castShadow = shadow; m.receiveShadow = true; G.add(m); return m; };

    // --- suelo, paredes y techo por celdas (las aberturas salen solas) ---
    const CELL = 1, X0 = -30, X1 = 30, Z0 = -180, Z1 = 2;
    const nx = (X1 - X0) / CELL, nz = (Z1 - Z0) / CELL;
    const cellA = (i, j) => (i < 0 || j < 0 || i >= nx || j >= nz) ? null : areaAt(X0 + (i + 0.5) * CELL, Z0 + (j + 0.5) * CELL);
    const jit = (x, y, z) => fbm(x * 0.35 + 3, z * 0.35 + y * 0.4, 3) * 0.9;
    const wallP = [], floorP = [], floorUV = [], ceilP = [];
    const quadWall = (ax, az, bx, bz, y0, y1, nX, nZ) => {
      const seg = Math.max(2, Math.round((y1 - y0) / 1.5));
      for (let s = 0; s < seg; s++) {
        const ya = y0 + (y1 - y0) * s / seg, yb = y0 + (y1 - y0) * (s + 1) / seg;
        const P = (x, y, z) => { const j = jit(x, y, z), k = y > FLOOR + 0.2 ? 1 : 0.3; return [DG.x + x + nX * j * k, y, DG.z + z + nZ * j * k]; };
        const p1 = P(ax, ya, az), p2 = P(bx, ya, bz), p3 = P(bx, yb, bz), p4 = P(ax, yb, az);
        wallP.push(...p1, ...p2, ...p3, ...p1, ...p3, ...p4);
      }
    };
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const a = cellA(i, j); if (!a) continue;
      const x = X0 + i * CELL, z = Z0 + j * CELL, top = FLOOR + a.h;
      floorP.push(DG.x + x, FLOOR, DG.z + z, DG.x + x, FLOOR, DG.z + z + CELL, DG.x + x + CELL, FLOOR, DG.z + z + CELL, DG.x + x, FLOOR, DG.z + z, DG.x + x + CELL, FLOOR, DG.z + z + CELL, DG.x + x + CELL, FLOOR, DG.z + z);
      for (const [px, pz] of [[x, z], [x, z + CELL], [x + CELL, z + CELL], [x, z], [x + CELL, z + CELL], [x + CELL, z]]) floorUV.push(px / 3, pz / 3);
      ceilP.push(DG.x + x, top, DG.z + z, DG.x + x + CELL, top, DG.z + z + CELL, DG.x + x, top, DG.z + z + CELL, DG.x + x, top, DG.z + z, DG.x + x + CELL, top, DG.z + z, DG.x + x + CELL, top, DG.z + z + CELL);
      // vecinos: pared completa si no hay sala, o "dintel" si la sala vecina es más baja
      const nb = [[-1, 0, x, z + CELL, x, z, 1, 0], [1, 0, x + CELL, z, x + CELL, z + CELL, -1, 0], [0, -1, x, z, x + CELL, z, 0, 1], [0, 1, x + CELL, z + CELL, x, z + CELL, 0, -1]];
      for (const [di, dj, ax, az, bx, bz, nX, nZ] of nb) {
        const o = cellA(i + di, j + dj);
        if (!o) quadWall(ax, az, bx, bz, FLOOR, top + 0.3, nX, nZ);
        else if (o.h < a.h) quadWall(ax, az, bx, bz, FLOOR + o.h, top + 0.3, nX, nZ);
      }
    }
    const geoOf = (arr) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3)); g.computeVertexNormals(); return g; };
    const walls = new THREE.Mesh(geoOf(wallP), rockM); walls.receiveShadow = true; walls.castShadow = true; G.add(walls);
    const fg = geoOf(floorP); fg.setAttribute('uv', new THREE.Float32BufferAttribute(floorUV, 2));
    const floorM = new THREE.MeshStandardMaterial({ map: tileTexture(), roughness: 0.85, color: '#c8c0d8' });
    const floor = new THREE.Mesh(fg, floorM); floor.receiveShadow = true; G.add(floor);
    const ceil = new THREE.Mesh(geoOf(ceilP), rockDark); G.add(ceil);

    // --- antorchas en las paredes ---
    const flameTex = glowTexture();
    const torch = (x, z, nX, nZ) => {
      const y = FLOOR + 2.6, px = x + nX * 0.35, pz = z + nZ * 0.35;
      const br = mesh(new THREE.BoxGeometry(0.12, 0.12, 0.5), ironM, px - nX * 0.2, y - 0.25, pz - nZ * 0.2); br.lookAt(DG.x + px + nX, y - 0.25, DG.z + pz + nZ);
      const st = mesh(new THREE.CylinderGeometry(0.06, 0.04, 0.7, 6), woodM, px, y - 0.1, pz); st.rotation.set(nZ * 0.35, 0, -nX * 0.35);
      const cup = mesh(new THREE.CylinderGeometry(0.14, 0.08, 0.16, 8), ironM, px + nX * 0.1, y + 0.28, pz + nZ * 0.1);
      const fl = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.42, 8), new THREE.MeshBasicMaterial({ color: '#ffb14a' })); fl.position.set(DG.x + px + nX * 0.1, y + 0.55, DG.z + pz + nZ * 0.1); G.add(fl);
      const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex, color: 0xff9a3a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.85 }));
      gl.scale.setScalar(1.8); gl.position.copy(fl.position); G.add(gl);
      this.flames.push({ fl, gl, ph: R() * 9 }); void cup;
    };
    // recorre las paredes de cada sala y pone antorchas cada pocos metros
    const torchRows = [
      ['entrada', [[-8.6, -4, 1, 0], [8.6, -4, -1, 0], [-8.6, -12, 1, 0], [8.6, -12, -1, 0]]],
      ['pasillo1', [[-3, -18, 1, 0], [3, -24, -1, 0], [-3, -29, 1, 0]]],
      ['pilares', [[-14.6, -36, 1, 0], [-14.6, -46, 1, 0], [-14.6, -56, 1, 0], [14.6, -36, -1, 0], [14.6, -46, -1, 0], [14.6, -56, -1, 0]]],
      ['pasillo2', [[-3, -66, 1, 0], [-3, -73, 1, 0]]],
      ['tesoro', [[13.6, -66, -1, 0], [13.6, -72, -1, 0]]],
      ['pasillo3', [[-4.1, -108, 1, 0], [4.1, -108, -1, 0], [-4.1, -116, 1, 0], [4.1, -116, -1, 0]]],
    ];
    for (const [, list] of torchRows) for (const [x, z, a, b] of list) torch(x, z, a, b);
    // luces (pocas, para que vaya fluido)
    const light = (x, y, z, col, int, dist) => { const l = new THREE.PointLight(col, int, dist, 1.6); l.position.set(DG.x + x, y, DG.z + z); G.add(l); this.lights.push({ l, base: int, ph: R() * 9 }); return l; };
    light(0, FLOOR + 4, -7, '#ffa050', 26, 24); light(0, FLOOR + 3.5, -24, '#ff9a40', 18, 18);
    light(0, FLOOR + 6, -47, '#ffa050', 40, 34); light(8, FLOOR + 3, -69, '#ffc060', 16, 16);
    light(0, FLOOR + 7, -91, '#6ad8ff', 40, 36); light(0, FLOOR + 10, -150, '#b06aff', 90, 60); light(-14, FLOOR + 5, -160, '#c07aff', 40, 30); light(14, FLOOR + 5, -160, '#c07aff', 40, 30);

    // --- entrada: estatuas de guardianes, escalones, portal de salida ---
    for (const sx of [-6, 6]) {
      const s = new THREE.Group(); s.position.set(DG.x + sx, FLOOR, DG.z - 9); s.rotation.y = sx < 0 ? 0.5 : -0.5; G.add(s);
      const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; s.add(o); return o; };
      add(new THREE.BoxGeometry(1.8, 0.6, 1.8), stoneM, 0, 0.3, 0); add(new THREE.CylinderGeometry(0.55, 0.75, 2.4, 8), stoneM, 0, 1.8, 0);
      add(new THREE.SphereGeometry(0.75, 10, 8), stoneM, 0, 3.3, 0).scale.set(1, 0.8, 1);
      add(new THREE.SphereGeometry(0.5, 10, 8), stoneM, 0, 4.0, 0);
      add(new THREE.ConeGeometry(0.55, 0.7, 8), stoneM, 0, 4.6, 0);
      for (const ax of [-0.85, 0.85]) add(new THREE.SphereGeometry(0.32, 8, 6), stoneM, ax, 3.4, 0);
      const sw = add(new THREE.BoxGeometry(0.18, 3.2, 0.08), stoneM, 0, 2.2, 0.75); sw.rotation.z = 0.05;
      add(new THREE.BoxGeometry(0.9, 0.14, 0.14), stoneM, 0, 3.4, 0.75);
      const eye = add(new THREE.SphereGeometry(0.07, 6, 6), new THREE.MeshBasicMaterial({ color: '#c08cff' }), -0.18, 4.05, 0.42); add(eye.geometry, eye.material, 0.18, 4.05, 0.42);
      this.obstacles.push({ x: sx, z: -9, r: 1.3 });
    }
    // portal de salida
    this.exitPos = L(0, -1.5);
    const pm = new THREE.MeshBasicMaterial({ map: runeTexture(), color: 0x9a7aff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const portal = mesh(new THREE.CircleGeometry(2.2, 48), pm, 0, FLOOR + 2.6, 0.6, false); this.anim.push((t) => { portal.rotation.z = t * 0.4; });
    const arch = mesh(new THREE.TorusGeometry(2.5, 0.35, 10, 40, Math.PI), stoneM, 0, FLOOR + 2.6, 0.7); void arch;
    // runa de bienvenida en el suelo de la entrada
    const rune1 = mesh(new THREE.CircleGeometry(3.2, 48), new THREE.MeshBasicMaterial({ map: runeTexture(), color: 0x7a5aff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }), 0, FLOOR + 0.03, -8, false);
    rune1.rotation.x = -Math.PI / 2; this.anim.push((t) => { rune1.rotation.z = t * 0.15; });

    // --- rejas (se cierran durante los combates) ---
    this.gates = {};
    for (const gd of GATES) {
      const w = gd.x1 - gd.x0, hgt = gd.big ? 9 : 5, grp = new THREE.Group();
      if (gd.big) {
        // gran puerta de piedra del rey con runa brillante
        const dm = texturize(new THREE.MeshStandardMaterial({ color: '#4a4058', roughness: 0.9 }), 'rock');
        for (const sx of [-1, 1]) { const d = new THREE.Mesh(new THREE.BoxGeometry(w / 2, hgt, 0.6), dm); d.position.set(sx * w / 4, hgt / 2, 0); d.castShadow = true; grp.add(d); }
        const rg = new THREE.Mesh(new THREE.CircleGeometry(2.6, 40), new THREE.MeshBasicMaterial({ map: runeTexture(), color: 0xb07aff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); rg.position.set(0, hgt * 0.55, 0.32); grp.add(rg);
        this.bossRune = rg;
        for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, w / 2 - 0.3, 6), goldM); st.rotation.z = Math.PI / 2; st.position.set(sx * w / 4, 2 + k * 2.6, 0.34); grp.add(st); }
      } else {
        for (let k = 0; k <= Math.round(w / 0.5); k++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, hgt, 6), ironM); b.position.set(-w / 2 + k * 0.5, hgt / 2, 0); grp.add(b); const tip = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.25, 6), ironM); tip.position.set(b.position.x, -0.1, 0); tip.rotation.x = Math.PI; grp.add(tip); }
        for (const y of [1.2, 3, 4.6]) { const h = new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, 0.1), ironM); h.position.y = y; grp.add(h); }
      }
      grp.position.set(DG.x + (gd.x0 + gd.x1) / 2, FLOOR, DG.z + gd.z); G.add(grp);
      this.gates[gd.id] = { ...gd, grp, closed: false, y: 0, up: hgt + 0.3 };
    }

    // --- pasillo de púas (trampa) ---
    this.spikes = [];
    const spikeG = mergeGeometries(Array.from({ length: 30 }, (_, k) => new THREE.ConeGeometry(0.1, 0.7, 6).translate((k % 6) * 0.95 - 2.4, 0.35, Math.floor(k / 6) * 0.5 - 1)));
    for (const [z, ph] of [[-19.5, 0], [-24, 1.1], [-28.5, 2.2]]) {
      const plate = mesh(new THREE.BoxGeometry(6.6, 0.06, 2.6), ironM, 0, FLOOR + 0.02, z, false);
      for (let k = 0; k < 12; k++) { const hole = mesh(new THREE.CircleGeometry(0.09, 6), new THREE.MeshBasicMaterial({ color: '#0a080c' }), (k % 6) * 0.95 - 2.4, FLOOR + 0.06, z + Math.floor(k / 6) * 0.9 - 0.45, false); hole.rotation.x = -Math.PI / 2; }
      const sp = mesh(spikeG, ironM, 0, FLOOR - 0.75, z); this.spikes.push({ sp, z, ph, up: 0 }); void plate;
    }
    // cadenas colgando
    const linkG = new THREE.TorusGeometry(0.09, 0.025, 5, 10);
    const chains = new THREE.InstancedMesh(linkG, ironM, 400); let ci = 0; const dm = new THREE.Object3D();
    const chain = (x, z, top, len) => { for (let k = 0; k < len && ci < 400; k++) { dm.position.set(DG.x + x, top - k * 0.15, DG.z + z); dm.rotation.set(0, k % 2 ? Math.PI / 2 : 0, 0); dm.updateMatrix(); chains.setMatrixAt(ci++, dm.matrix); } };
    for (const [x, z] of [[-2, -20], [2, -26], [-1.5, -30], [-10, -40], [10, -52], [-6, -58], [12, -36], [-12, -90], [11, -82], [-3, -110], [3, -114]]) { const a = areaAt(x, z); chain(x, z, FLOOR + a.h, 10 + Math.floor(R() * 14)); }
    chains.count = ci; chains.castShadow = true; G.add(chains);

    // --- sala de los pilares ---
    const pillar = (x, z, broken = false) => {
      const hgt = broken ? 2.5 + R() * 2 : 11;
      mesh(new THREE.BoxGeometry(2.6, 0.6, 2.6), stoneM, x, FLOOR + 0.3, z);
      const col = mesh(new THREE.CylinderGeometry(0.95, 1.05, hgt, 12), stoneM, x, FLOOR + 0.6 + hgt / 2, z);
      if (!broken) mesh(new THREE.BoxGeometry(2.4, 0.7, 2.4), stoneM, x, FLOOR + hgt - 0.2, z);
      else { col.rotation.z = (R() - 0.5) * 0.1; for (let k = 0; k < 5; k++) mesh(new THREE.DodecahedronGeometry(0.3 + R() * 0.4, 0), stoneM, x + (R() - 0.5) * 4, FLOOR + 0.25, z + (R() - 0.5) * 4); const fallen = mesh(new THREE.CylinderGeometry(0.9, 0.9, 3.5, 12), stoneM, x + 2.6, FLOOR + 0.9, z + 0.8); fallen.rotation.set(0, 0.6, Math.PI / 2); this.obstacles.push({ x: x + 2.6, z: z + 0.8, r: 1.5 }); }
      // musgo y raíces enroscadas
      const vine = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.08, 5, 20), rootM); vine.position.set(DG.x + x, FLOOR + 2 + R() * 3, DG.z + z); vine.rotation.set(Math.PI / 2 + 0.3, 0, R()); G.add(vine);
      this.obstacles.push({ x, z, r: 1.35 });
    };
    for (const [x, z, b] of [[-8, -38, 0], [8, -38, 0], [-8, -47, 0], [8, -47, 1], [-8, -56, 1], [8, -56, 0]]) pillar(x, z, !!b);
    // estandartes
    const banM = new THREE.MeshStandardMaterial({ map: bannerTexture('🍄'), side: THREE.DoubleSide, transparent: true, alphaTest: 0.5, roughness: 0.9 });
    for (const [x, z, ry] of [[-14.55, -41, Math.PI / 2], [-14.55, -51, Math.PI / 2], [14.55, -41, -Math.PI / 2], [14.55, -51, -Math.PI / 2], [-8.5, -1.2, 0], [8.5, -1.2, 0], [-16.55, -88, Math.PI / 2], [16.55, -88, -Math.PI / 2]]) {
      const b = mesh(new THREE.PlaneGeometry(1.6, 3.6, 1, 6), banM, x, FLOOR + 5, z, false); b.rotation.y = ry;
      mesh(new THREE.CylinderGeometry(0.05, 0.05, 2, 6), goldM, x, FLOOR + 6.85, z).rotation.set(0, ry, Math.PI / 2);
      const pos = b.geometry.attributes.position, base = Float32Array.from(pos.array);
      this.anim.push((t) => { for (let i = 0; i < pos.count; i++) { const yy = base[i * 3 + 1]; pos.setZ(i, Math.sin(t * 1.6 + yy * 1.4 + x) * 0.06 * (1.8 - yy) * 0.5); } pos.needsUpdate = true; });
    }
    // huesos y calaveras junto a las paredes
    const skull = (x, z, s = 1) => {
      const sk = new THREE.Group(); sk.position.set(DG.x + x, FLOOR, DG.z + z); sk.rotation.y = R() * 6; sk.scale.setScalar(s); G.add(sk);
      const h = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), boneM); h.position.y = 0.2; h.scale.set(1, 0.9, 1.1); sk.add(h);
      const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.16), boneM); jaw.position.set(0, 0.06, 0.1); sk.add(jaw);
      for (const ex of [-0.08, 0.08]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 6), new THREE.MeshBasicMaterial({ color: '#120a14' })); e.position.set(ex, 0.22, 0.18); sk.add(e); }
      for (let k = 0; k < 3; k++) { const bn = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.5, 4, 6), boneM); bn.position.set((R() - 0.5) * 0.8, 0.05, (R() - 0.5) * 0.8); bn.rotation.set(Math.PI / 2, R() * 3, 0); sk.add(bn); }
    };
    for (const [x, z] of [[-13.5, -34], [13.4, -60], [-2.8, -22], [2.7, -31], [-15.8, -100], [15.6, -79], [-3.9, -119], [12.8, -64]]) skull(x, z, 0.9 + R() * 0.4);
    // barriles y cajas en la cámara del tesoro
    for (const [x, z] of [[12.5, -64], [12.5, -73.5], [5, -74], [11, -74]]) { mesh(new THREE.CylinderGeometry(0.45, 0.4, 1, 12), woodM, x, FLOOR + 0.5, z); mesh(new THREE.TorusGeometry(0.44, 0.03, 4, 16), ironM, x, FLOOR + 0.75, z).rotation.x = Math.PI / 2; this.obstacles.push({ x, z, r: 0.5 }); }
    for (const [x, z, s] of [[5.2, -64, 0.9], [6.2, -64.2, 0.6], [13, -69, 0.8]]) { mesh(new THREE.BoxGeometry(s, s, s), woodM, x, FLOOR + s / 2, z).rotation.y = R(); this.obstacles.push({ x, z, r: s * 0.6 }); }
    // cofre del tesoro
    this.chest = this.buildChest(L(9, -68.5), woodM, goldM);

    // --- caverna de cristal ---
    const crysM = [new THREE.MeshStandardMaterial({ color: '#7fe8ff', emissive: '#3ad0ff', emissiveIntensity: 1.4, roughness: 0.15, transparent: true, opacity: 0.9 }), new THREE.MeshStandardMaterial({ color: '#c08cff', emissive: '#8a4aff', emissiveIntensity: 1.4, roughness: 0.15, transparent: true, opacity: 0.9 })];
    const cluster = (x, z, s, mi) => {
      for (let k = 0; k < 5; k++) {
        const c = mesh(new THREE.OctahedronGeometry(0.5, 0), crysM[mi], x + (R() - 0.5) * s, FLOOR + 0.4 * s, z + (R() - 0.5) * s);
        c.scale.set(0.5 * s, (1.4 + R() * 1.8) * s, 0.5 * s); c.rotation.set((R() - 0.5) * 0.8, R() * 3, (R() - 0.5) * 0.8);
      }
      this.obstacles.push({ x, z, r: 0.7 * s });
    };
    for (let k = 0; k < 18; k++) {
      const side = k % 2 ? 1 : -1, x = side * (11 + R() * 5), z = -79 - R() * 25;
      cluster(x, z, 0.8 + R() * 1.2, k % 3 === 0 ? 1 : 0);
    }
    for (const [x, z, s] of [[-5, -98, 1.6], [6, -84, 1.3], [0, -103, 1.1]]) cluster(x, z, s, 1);
    // estalactitas de cristal en el techo
    for (let k = 0; k < 26; k++) { const x = (R() - 0.5) * 32, z = -78 - R() * 27; const c = mesh(new THREE.ConeGeometry(0.3 + R() * 0.5, 1.5 + R() * 3, 6), k % 4 ? rockDark : crysM[k % 2], x, FLOOR + 13 - 1, z); c.rotation.x = Math.PI; }
    // poza de agua oscura con brillos
    const pool = mesh(new THREE.CircleGeometry(4.2, 40), new THREE.MeshStandardMaterial({ color: '#1a2a4a', roughness: 0.05, metalness: 0.3, emissive: '#0a3a5a', emissiveIntensity: 0.6 }), 9, FLOOR + 0.04, -96, false);
    pool.rotation.x = -Math.PI / 2; this.obstacles.push({ x: 9, z: -96, r: 4.2 });
    this.anim.push((t) => { pool.material.emissiveIntensity = 0.5 + Math.sin(t * 1.3) * 0.2; });
    mesh(new THREE.TorusGeometry(4.3, 0.35, 6, 40), stoneM, 9, FLOOR + 0.05, -96).rotation.x = Math.PI / 2;

    // --- arena del jefe ---
    const AC = L(0, -150);
    const runeA = mesh(new THREE.CircleGeometry(13, 64), new THREE.MeshBasicMaterial({ map: runeTexture(), color: 0xa060ff, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }), 0, FLOOR + 0.03, -150, false);
    runeA.rotation.x = -Math.PI / 2; this.anim.push((t) => { runeA.rotation.z = -t * 0.1; runeA.material.opacity = 0.45 + Math.sin(t * 2) * 0.2; });
    this.braziers = [];
    for (let k = 0; k < 10; k++) {
      const a = k / 10 * 6.283 + 0.31, x = Math.cos(a) * 23, z = -150 + Math.sin(a) * 23;
      if (z > -133) continue; // deja libre la entrada
      const hgt = 18;
      mesh(new THREE.BoxGeometry(2.8, 0.8, 2.8), stoneM, x, FLOOR + 0.4, z);
      mesh(new THREE.CylinderGeometry(1, 1.15, hgt, 10), stoneM, x, FLOOR + hgt / 2, z);
      const v = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.12, 5, 20), new THREE.MeshStandardMaterial({ color: '#5a2a7a', emissive: '#9a4aff', emissiveIntensity: 1.2 })); v.position.set(DG.x + x, FLOOR + 3 + (k % 3), DG.z + z); v.rotation.x = Math.PI / 2 + 0.3; G.add(v);
      // brasero con fuego morado
      const bz = mesh(new THREE.CylinderGeometry(0.7, 0.45, 0.6, 10), ironM, x * 0.86, FLOOR + 1.3, -150 + (z + 150) * 0.86);
      mesh(new THREE.CylinderGeometry(0.12, 0.2, 1.0, 6), ironM, x * 0.86, FLOOR + 0.5, -150 + (z + 150) * 0.86);
      const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex, color: 0xb05aff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); gl.scale.setScalar(3.2); gl.position.copy(bz.position).setY(FLOOR + 2.1); G.add(gl);
      this.braziers.push({ gl, ph: R() * 9, pos: gl.position.clone() });
      this.obstacles.push({ x, z, r: 1.5 }, { x: x * 0.86, z: -150 + (z + 150) * 0.86, r: 0.7 });
    }
    // el árbol-raíz corrompido al fondo, con venas brillantes
    const trunkPts = [L(0, -177, FLOOR - 1), L(1, -175, FLOOR + 6), L(-1.5, -174, FLOOR + 12), L(0, -175, FLOOR + 20.5)];
    const trunk = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(trunkPts), 20, 4.2, 14), rootM); trunk.castShadow = true; G.add(trunk);
    const veinM = new THREE.MeshStandardMaterial({ color: '#3a1a4a', emissive: '#b04aff', emissiveIntensity: 1.6 });
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * Math.PI * 1.6 - Math.PI * 0.8 - Math.PI / 2, len = 10 + R() * 12;
      const pts = [L(Math.cos(a) * 3, -175 + Math.sin(a) * 2, FLOOR + 0.5 + R() * 2)];
      for (let s = 1; s <= 4; s++) { const k2 = s / 4; pts.push(L(Math.cos(a) * (3 + len * k2) + (R() - 0.5) * 2, -175 + Math.sin(a) * (2 + len * k2 * 0.6) + (R() - 0.5) * 2, FLOOR + 0.3 + (R() * 3) * (1 - k2) + (k % 3 === 0 ? k2 * 10 : 0))); }
      const r = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.5 + R() * 0.4, 7), k % 3 ? rootM : veinM); r.castShadow = true; G.add(r);
    }
    this.anim.push((t) => { veinM.emissiveIntensity = 1.2 + Math.sin(t * 2.2) * 0.6; });
    // corazón brillante en el árbol
    this.heart = mesh(new THREE.IcosahedronGeometry(1.4, 1), new THREE.MeshStandardMaterial({ color: '#4a1a6a', emissive: '#c060ff', emissiveIntensity: 2 }), 0, FLOOR + 8, -171.5, false);
    this.anim.push((t) => { const s = 1 + Math.sin(t * 3) * 0.08; this.heart.scale.setScalar(s); });
    this.obstacles.push({ x: 0, z: -175, r: 5 });
    // raíces colgando del techo por toda la cueva
    for (let k = 0; k < 60; k++) {
      const x = (R() - 0.5) * 50, z = -R() * 175; const a = areaAt(x, z); if (!a) continue;
      const top = FLOOR + a.h, len = 1.5 + R() * Math.min(4, a.h * 0.4);
      const rt = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.12, len, 5), rootM); rt.position.set(DG.x + x, top - len / 2, DG.z + z); rt.rotation.set((R() - 0.5) * 0.3, 0, (R() - 0.5) * 0.3); G.add(rt);
    }
    // rocas y escombros por el suelo
    for (let k = 0; k < 90; k++) {
      const x = (R() - 0.5) * 56, z = -R() * 178; if (!areaAt(x, z) || areaAt(x + 1.2, z) && areaAt(x - 1.2, z) && areaAt(x, z + 1.2) && areaAt(x, z - 1.2)) continue; // solo junto a paredes
      const s = 0.3 + R() * 0.9; const r = mesh(new THREE.DodecahedronGeometry(s, 0), rockM, x, FLOOR + s * 0.4, z); r.rotation.set(R() * 3, R() * 3, R() * 3);
    }
    // polvo flotante
    const NP = 500, pg = new THREE.BufferGeometry(), pp = new Float32Array(NP * 3);
    for (let i = 0; i < NP; i++) { let x, z; do { x = (R() - 0.5) * 56; z = -R() * 178; } while (!areaAt(x, z)); pp.set([DG.x + x, FLOOR + R() * 8, DG.z + z], i * 3); }
    pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
    this.dust = new THREE.Points(pg, new THREE.PointsMaterial({ color: '#d8c8ff', size: 0.07, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending }));
    G.add(this.dust);
    G.traverse(o => { if (o.isMesh) o.frustumCulled = true; });
  }
  buildChest(p, woodM, goldM) {
    const g = new THREE.Group(); g.position.copy(p); g.rotation.y = -Math.PI / 2; this.group.add(g);
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.75, 0.9), woodM); base.position.y = 0.38; base.castShadow = true; g.add(base);
    const lid = new THREE.Group(); lid.position.set(0, 0.75, -0.45); g.add(lid);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.4, 14, 1, false, 0, Math.PI), woodM); top.rotation.z = Math.PI / 2; top.position.z = 0.45; lid.add(top);
    for (const x of [-0.6, 0, 0.6]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.8, 0.94), goldM); b.position.set(x, 0.38, 0); g.add(b); }
    const lock = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.25, 0.08), goldM); lock.position.set(0, 0.6, 0.47); g.add(lock);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffd36a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.6 })); glow.scale.setScalar(3); glow.position.y = 0.8; g.add(glow);
    this.obstacles.push({ x: p.x - DG.x, z: p.z - DG.z, r: 0.9 });
    return { g, lid, glow, opened: false, pos: p.clone() };
  }

  // ---------------- entrar / salir ----------------
  prompt() {
    const g = this.game, pl = g.player; if (!pl) return null;
    if (!this.active) {
      if (pl.pos.distanceTo(PLACES.dungeon) < 9) return this.save.cleared ? 'Pulsa <b>F</b> para volver a entrar a la <b>Cueva Raíz</b> ⚔️' : 'Pulsa <b>F</b> para entrar a la <b>Cueva Raíz</b> ⚔️ · nivel recomendado 8+';
      return null;
    }
    if (pl.pos.distanceTo(this.exitPos) < 3.5) return 'Pulsa <b>F</b> para salir de la cueva';
    if (this.exitPortal && pl.pos.distanceTo(this.exitPortal.pos) < 3.5) return 'Pulsa <b>F</b> para volver al valle ✨';
    if (this.chest && !this.chest.opened && pl.pos.distanceTo(this.chest.pos) < 2.6) return 'Pulsa <b>F</b> para abrir el cofre';
    return null;
  }
  interact() {
    const g = this.game, pl = g.player; if (!pl || g.cinematic) return false;
    if (!this.active) { if (pl.pos.distanceTo(PLACES.dungeon) < 9) { this.enter(); return true; } return false; }
    if (pl.pos.distanceTo(this.exitPos) < 3.5 || (this.exitPortal && pl.pos.distanceTo(this.exitPortal.pos) < 3.5)) { this.leave(); return true; }
    if (this.chest && !this.chest.opened && pl.pos.distanceTo(this.chest.pos) < 2.6) { this.openChest(); return true; }
    return false;
  }
  enter() {
    const g = this.game, pl = g.player;
    if (!g.party.length) { g.ui.toast('Necesitas al menos <b>un espíritu</b> contigo para entrar a la cueva.'); g.audio.fail(); return; }
    if (g.commands?.gardenOn) return;
    this.fade();
    if (!this.group) this.build();
    g.scene.add(this.group);
    this.active = true; this.t = 0; this.cleared = {}; this.boss = null; this.exitPortal = null; this.purified = [];
    for (const gt of Object.values(this.gates)) { gt.closed = false; gt.y = gt.up; }
    this.gates.boss.closed = true; this.gates.boss.y = 0;
    this.chest.opened = false; this.chest.lid.rotation.x = 0; this.chest.glow.visible = true;
    this.save.runs++;
    setHeightOverride((x, z) => (Math.abs(x - DG.x) < 40 && z < DG.z + 6 && z > DG.z - 185) ? FLOOR : null);
    for (const e of g.enemies.list) e.remove = true;
    pl.pos.copy(L(0, -4)); pl.vy = 0; pl.knock = null; pl.dancing = null; pl.facing = Math.PI; pl.yaw = 0; pl.pitch = 0.25; pl.camInit = false;
    for (const s of g.party) { s.setPos(pl.pos.clone().add(V3((Math.random() - 0.5) * 3, 0, 2))); s.vel?.set?.(0, 0, 0); }
    // ambiente de cueva
    const W = g.world; this.saved = { fogNear: g.scene.fog.near, fogFar: g.scene.fog.far };
    W.sky.visible = false; W.stars.visible = false; if (W.clouds) W.clouds.visible = false;
    if (g.weather) { g.weather.timer = 999; Object.assign(g.weather.v, { rain: 0, mist: 0, over: 0 }); }
    g.audio.duck = true; g.audio.caveStart?.();
    g.ui.toast('⚔️ <b>Cueva Raíz</b> · La corrupción del Rey Hongo se extiende por las raíces. Purifica a los espíritus y derrota al rey.', true);
    this.titleCard('Cueva Raíz', 'Calabozo del Rey Hongo');
  }
  leave(dead = false) {
    const g = this.game, pl = g.player;
    this.active = false; setHeightOverride(null);
    g.scene.remove(this.group);
    for (const e of g.enemies.list) { e.dispose(); } g.enemies.list = [];
    for (const s of this.purified) if (s.state === 'wild') { s.dispose(); }
    g.wild = g.wild.filter(s => s.state !== 'gone');
    if (this.boss) { for (const r of this.boss.rings) g.scene.remove(r.m); this.boss = null; }
    $('bossbar')?.classList.add('hidden');
    for (const gt of Object.values(this.gates || {})) gt.closed = false;
    const W = g.world; W.sky.visible = true; W.stars.visible = true; if (W.clouds) W.clouds.visible = true;
    if (g.weather) g.weather.timer = 60 + Math.random() * 60;
    g.audio.duck = false; g.audio.bossStop?.(); g.audio.caveStop?.();
    if (!dead) {
      this.fade();
      pl.pos.copy(PLACES.dungeon).add(V3(0, 0, 8)); pl.pos.y = height(pl.pos.x, pl.pos.z); pl.camInit = false; pl.yaw = 0;
      for (const s of g.party) s.setPos(pl.pos.clone().add(V3((Math.random() - 0.5) * 3, 0, 2)));
      g.ui.toast('Saliste de la Cueva Raíz 🌿');
    }
    g.writeSave?.();
  }
  fade() {
    let f = document.getElementById('dgfade'); if (!f) { f = document.createElement('div'); f.id = 'dgfade'; document.body.appendChild(f); }
    f.classList.remove('go'); void f.offsetWidth; f.classList.add('go');
  }
  flash(col = '#ffffff') {
    let f = document.getElementById('dgflash'); if (!f) { f = document.createElement('div'); f.id = 'dgflash'; document.body.appendChild(f); }
    f.style.background = col; f.classList.remove('go'); void f.offsetWidth; f.classList.add('go');
  }
  titleCard(title, sub, boss = false) {
    let t = document.getElementById('dgtitle'); if (!t) { t = document.createElement('div'); t.id = 'dgtitle'; document.body.appendChild(t); }
    t.className = boss ? 'boss' : ''; t.innerHTML = `<div class="t">${title}</div><div class="s">${sub}</div>`;
    void t.offsetWidth; t.classList.add('go');
  }

  // ---------------- enemigos ----------------
  spawnCorrupt(p, id) {
    const g = this.game;
    const pool = ['pyrron', 'glubulo', 'musgoloco', 'rocadillo', 'plumin', 'brasita', 'corallux', 'brotin', 'lumbreon'];
    id = id || pool[Math.floor(Math.random() * pool.length)];
    const e = g.enemies.spawn('corrupto', p);
    // cambia el cuerpo por el del espíritu, oscurecido por la corrupción
    e.model.remove(e.inner);
    const sm = buildSpiritModel(SPECIES[id], 0, false); sm.scale.multiplyScalar(1.25);
    e.mats = [];
    sm.traverse(o => {
      if (!o.isMesh || !o.material) return;
      const mats = (Array.isArray(o.material) ? o.material : [o.material]).map(m => {
        m = m.clone(); if (m.color) m.color.lerp(new THREE.Color('#3a2050'), 0.55);
        if (m.emissive) { m.emissive.set('#7a2aff'); m.emissiveIntensity = 0.35; e.mats.push(m); }
        return m;
      });
      o.material = Array.isArray(o.material) ? mats : mats[0];
    });
    e.inner = sm; e.model.add(sm);
    const aura = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0x8a3aff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.55 }));
    aura.scale.setScalar(3); aura.position.y = 0.8; e.model.add(aura);
    e.corrupt = id; e.k = { ...e.k, name: `${SPECIES[id].name} corrompido` };
    return e;
  }
  purify(e) {
    // al vencer a un espíritu corrompido, se purifica y se puede capturar
    const g = this.game, id = e.corrupt; if (!id) return;
    const p = e.pos.clone();
    g.particles.burst(p.clone().add(V3(0, 1, 0)), 50, { color: new THREE.Color('#fff4c0'), size: 0.6, spread: 0.6, vel: [0, 3, 0], velRand: 3, life: 1.1 });
    g.fx.wave(p, 3, 0xfff0a0, 0.6); g.audio.capture();
    const s = new Spirit(g, id, { pos: p, home: p, level: 4 + g.dangerLevel + Math.floor(Math.random() * 4), shiny: Math.random() < 1 / 40 });
    s.fixed = true; g.wild.push(s); this.purified.push(s);
    g.ui.toast(`✨ ¡Purificaste a <b>${SPECIES[id].name}</b>! Ahora puedes capturarlo (<b>E</b>).`); g.story?.emit('corrupt');
  }
  spawnWave(area, list) {
    const g = this.game, a = AREAS.find(x => x.id === area), out = [];
    for (const [kind, n] of list) for (let i = 0; i < n; i++) {
      let p; for (let t = 0; t < 30; t++) { const x = a.rect[0] + 3 + Math.random() * (a.rect[1] - a.rect[0] - 6), z = a.rect[2] + 3 + Math.random() * (a.rect[3] - a.rect[2] - 6); if (this.walkable(DG.x + x, DG.z + z, 1)) { p = L(x, z); break; } }
      if (!p) continue;
      const e = kind === 'corrupto' ? this.spawnCorrupt(p) : g.enemies.spawn(kind, p); e.aggro = true; out.push(e);
      g.particles.burst(p.clone().setY(FLOOR + 0.5), 24, { color: new THREE.Color('#8a4aff'), size: 0.7, spread: 0.6, vel: [0, 3, 0], velRand: 2, life: 0.8 });
    }
    return out;
  }
  closeRoom(ids, msg) { for (const id of ids) this.gates[id].closed = true; this.game.audio.gate?.(); this.game.fx.shake(0.4); if (msg) this.game.ui.toast(msg, true); }
  openRoom(ids, msg) { for (const id of ids) this.gates[id].closed = false; this.game.audio.gate?.(); if (msg) this.game.ui.toast(msg, true); }

  // guion de cada sala
  roomScript() {
    const g = this.game, a = this.area?.id, C = this.cleared;
    const alive = (list) => (list || []).some(e => e.state !== 'dead' && !e.remove);
    if (a === 'pilares' && !C.pilaresStart && this.localZ() < -34) {
      C.pilaresStart = true; this.closeRoom(['g1', 'g2'], '⚔️ <b>¡Las rejas se cierran!</b> Derrota a los espíritus corrompidos.');
      this.wave = this.spawnWave('pilares', [['corrupto', 3], ['hongo', 2], ['brujo', 1]]); this.waveN = 1;
    }
    if (C.pilaresStart && !C.pilares && !alive(this.wave)) {
      if (this.waveN === 1) { this.waveN = 2; this.wave = this.spawnWave('pilares', [['corrupto', 2], ['orco', 1], ['pinchudo', 2]]); g.ui.toast('¡Llega otra oleada!'); }
      else { C.pilares = true; this.openRoom(['g1', 'g2'], '✅ <b>¡Sala despejada!</b> Las rejas se abren.'); }
    }
    if (a === 'cristales' && !C.crisStart && this.localZ() < -80) {
      C.crisStart = true; this.closeRoom(['g3', 'g4']);
      const t = g.enemies.spawn('titan', L(0, -96)); t.aggro = true; this.titan = t;
      this.wave = [t, ...this.spawnWave('cristales', [['corrupto', 2]])];
      g.audio.roar(); g.fx.shake(0.9); this.titleCard('Orco Titán', 'Guardián de la Caverna de Cristal', true);
    }
    if (C.crisStart && !C.cristales && !alive(this.wave)) {
      C.cristales = true; this.openRoom(['g3', 'g4'], '✅ <b>¡Derrotaste al Orco Titán!</b> Se oye cómo se abre una gran puerta…');
      this.gates.boss.closed = false; g.audio.rumble(); g.fx.shake(0.8);
      this.game.save.crystals += 20;
    }
    if (a === 'arena' && !C.bossStart && this.localZ() < -128) {
      C.bossStart = true; this.gates.boss.closed = true; g.audio.gate?.(); g.fx.shake(0.6);
      this.startBoss();
    }
  }
  localZ() { return this.game.player.pos.z - DG.z; }
  startBoss() {
    const g = this.game;
    const b = new Boss(g, g.enemies.gltfs[KINDS.reycorrupto.model], L(0, -160));
    b.hp = b.maxHp = KINDS.reycorrupto.hp * (1 + g.dangerLevel * 0.15) * (1 + Math.max(0, g.party.length - 3) * 0.12);
    b.facing = 0; g.enemies.list.push(b); this.boss = b;
    this.titleCard('Rey Hongo Corrompido', 'Señor de la Cueva Raíz', true);
    g.audio.bossStart?.(); g.audio.rumble(); g.fx.shake(1);
    const bar = this.bossBar(); bar.classList.remove('hidden');
  }
  bossBar() {
    let b = document.getElementById('bossbar');
    if (!b) {
      b = document.createElement('div'); b.id = 'bossbar'; b.className = 'bossbar hidden';
      b.innerHTML = '<div class="bn"><b id="bossname">Rey Hongo Corrompido</b><span id="bossphase">Fase 1</span></div><div class="bb"><i id="bossfill"></i><em class="m1"></em><em class="m2"></em></div><small id="bosshp"></small>';
      document.body.appendChild(b);
    }
    return b;
  }
  updateBossBar(bs) {
    const f = Math.max(0, bs.hp / bs.maxHp);
    $('bossfill').style.width = (f * 100) + '%'; $('bosshp').textContent = `${Math.ceil(Math.max(0, bs.hp))} / ${Math.round(bs.maxHp)}`;
    $('bossphase').textContent = bs.phase === 3 ? '¡Furia!' : `Fase ${bs.phase}`; $('bossbar').classList.toggle('rage', bs.phase === 3);
  }
  onBossDead(b) {
    const g = this.game, first = !this.save.cleared;
    g.slowMo = 1.6; g.fx.shake(1.2); this.flash('#ffffff'); g.audio.bossStop?.(); g.audio.chest(); g.audio.levelUp();
    $('bossbar').classList.add('hidden');
    for (const e of g.enemies.list) if (e !== b && e.state !== 'dead') e.hit(9999, e.pos);
    const reward = first ? 250 : 120; g.save.crystals += reward;
    const inv = g.save.inv = g.save.inv || {}; inv.pastel = (inv.pastel || 0) + 2; inv.galleta = (inv.galleta || 0) + 2;
    for (const s of g.party) g.gainXp(s, 120);
    this.save.cleared = (this.save.cleared || 0) + 1;
    this.titleCard('¡Victoria!', 'La Cueva Raíz ha sido purificada');
    g.ui.toast(`🏆 <b>¡Derrotaste al Rey Hongo Corrompido!</b> +${reward} ◆ · 🍰×2 · 🍪×2 · +120 XP al equipo`, true);
    this.heart.material.emissive.set('#7aff9a');
    // el corazón de la cueva purificado: un espíritu mítico
    setTimeout(() => {
      if (!this.active) return;
      const p = L(0, -158);
      const caught = g.save.caught?.raiztral;
      const s = new Spirit(g, 'raiztral', { pos: p, home: p, level: 15 + g.dangerLevel, shiny: Math.random() < 1 / 20 });
      s.fixed = true; g.wild.push(s); this.purified.push(s);
      g.particles.burst(p.clone().add(V3(0, 1.5, 0)), 120, { color: new THREE.Color('#b6ff7a'), size: 0.8, spread: 1, vel: [0, 4, 0], velRand: 4, life: 1.6 });
      g.fx.wave(p, 10, 0xb6ff7a, 1);
      g.ui.toast(caught ? '🌳 <b>Raíztral</b> vuelve a aparecer. ¡Puedes capturar otro!' : '🌳 Del corazón de la cueva nace <b>Raíztral</b>, un espíritu <b style="color:#ffcf3a">MÍTICO</b>. ¡Captúralo (E)!', true);
      // portal de vuelta
      const pm = new THREE.Mesh(new THREE.CircleGeometry(2.4, 48), new THREE.MeshBasicMaterial({ map: runeTexture(), color: 0x7aff9a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      pm.position.copy(L(0, -138, FLOOR + 2.6)); this.group.add(pm); this.exitPortal = { m: pm, pos: L(0, -138) };
    }, 2600);
    g.writeSave?.();
  }
  openChest() {
    const g = this.game, c = this.chest; c.opened = true; c.glow.visible = false;
    const n = 40 + Math.floor(Math.random() * 25); g.save.crystals += n;
    const inv = g.save.inv = g.save.inv || {}; inv.bollo = (inv.bollo || 0) + 2; inv.te = (inv.te || 0) + 1;
    g.audio.chest(); g.particles.burst(c.pos.clone().add(V3(0, 1, 0)), 60, { color: new THREE.Color('#ffd36a'), size: 0.5, spread: 0.6, vel: [0, 4, 0], velRand: 3, life: 1.2 });
    g.ui.toast(`🎁 Cofre de la cueva: +${n} ◆ · 🍯×2 · 🍵×1`, true);
  }

  // ---------------- cada frame ----------------
  update(dt) {
    if (!this.active) return;
    const g = this.game, pl = g.player, W = g.world; this.t += dt;
    // luz y niebla de cueva (pisa a la del día)
    W.sun.intensity = 0.55; W.sun.color.set('#9a8aff'); W.hemi.intensity = 1.25; W.hemi.color.set('#9a90c8'); W.hemi.groundColor.set('#3a2a3a');
    g.scene.fog.color.set('#0e0a18'); g.scene.fog.near = 18; g.scene.fog.far = 95;
    if (g.weather) Object.assign(g.weather.v, { rain: 0, mist: 0, over: 0 });
    // sala actual
    const a = areaAt(pl.pos.x - DG.x, pl.pos.z - DG.z); if (a) this.area = a;
    this.roomScript();
    // rejas: suben y bajan
    for (const gt of Object.values(this.gates)) {
      const want = gt.closed ? 0 : gt.up; gt.y += (want - gt.y) * Math.min(1, dt * (gt.closed ? 6 : 1.5));
      gt.grp.position.y = FLOOR + gt.y;
    }
    if (this.bossRune) this.bossRune.material.opacity = this.gates.boss.closed ? 0.9 : 0.3;
    // antorchas que parpadean
    for (const f of this.flames) { const k = 1 + Math.sin(this.t * 13 + f.ph) * 0.12 + Math.sin(this.t * 7.3 + f.ph * 2) * 0.08; f.fl.scale.set(1, k, 1); f.gl.material.opacity = 0.7 * k; }
    for (const l of this.lights) l.l.intensity = l.base * (1 + Math.sin(this.t * 9 + l.ph) * 0.06 + Math.sin(this.t * 23 + l.ph) * 0.04);
    for (const b of this.braziers) { b.gl.scale.setScalar(3 + Math.sin(this.t * 8 + b.ph) * 0.3); if (Math.random() < dt * 3) g.particles.emit(b.pos, { color: new THREE.Color('#c07aff'), size: 0.5, spread: 0.3, vel: [0, 2, 0], velRand: 0.5, life: 0.8 }); }
    for (const fn of this.anim) fn(this.t);
    this.dust.rotation.y = Math.sin(this.t * 0.05) * 0.002;
    // trampa de púas
    for (const s of this.spikes) {
      const c = (this.t + s.ph) % 3.3; const up = c > 2.2 && c < 3.0 ? 1 : 0, warn = c > 1.7 && c <= 2.2;
      s.up += (up - s.up) * Math.min(1, dt * (up ? 20 : 4)); s.sp.position.y = FLOOR - 0.75 + s.up * 0.8 + (warn ? Math.sin(this.t * 40) * 0.03 + 0.12 : 0);
      if (up && s.up > 0.6 && Math.abs(pl.pos.z - (DG.z + s.z)) < 1.3 && Math.abs(pl.pos.x - DG.x) < 3.4 && pl.pos.y - FLOOR < 0.6) pl.hurt(12, pl.pos.clone().add(V3(0, 0, -1)));
      if (up && !s.snd && s.up > 0.5) { s.snd = true; if (Math.abs(pl.pos.z - (DG.z + s.z)) < 14) g.audio.tone(320, 0.12, 'square', 0.04, -100); } if (!up) s.snd = false;
    }
    // espíritus del equipo, purificados y enemigos: que no atraviesen paredes
    for (const list of [g.party, g.wild, g.enemies.list]) for (const o of list) {
      if (!o.pos) continue;
      if (this.walkable(o.pos.x, o.pos.z, 0.2)) { (o._dg ||= o.pos.clone()).copy(o.pos); }
      else if (o._dg) { o.pos.x = o._dg.x; o.pos.z = o._dg.z; if (o.model && !o.k) o.model.position.x = o.pos.x, o.model.position.z = o.pos.z; }
      else { this.clampInside(o.pos, 0.5); }
    }
    // espíritus corrompidos vencidos: se purifican
    for (const e of g.enemies.list) if (e.corrupt && e.state === 'dead' && !e._pur) { e._pur = true; this.purify(e); }
    // cofre
    if (this.chest && !this.chest.opened) this.chest.glow.material.opacity = 0.45 + Math.sin(this.t * 3) * 0.2;
    else if (this.chest) this.chest.lid.rotation.x = Math.max(-1.9, this.chest.lid.rotation.x - dt * 4);
    if (this.exitPortal) this.exitPortal.m.rotation.z += dt * 0.6;
  }
}
const $ = (id) => document.getElementById(id);
