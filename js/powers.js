// Parte 2 · Combate: poderes especiales de los espíritus (teclas 1-3), combos entre tipos (R),
// efectos visuales (números de daño, ondas, avisos en el suelo, temblor de cámara).
import * as THREE from 'three';
import { height } from './world.js';
import { glowTexture } from './particles.js';

const C = (h) => new THREE.Color(h);
const up = (v, y) => v.clone().add(new THREE.Vector3(0, y, 0));

// ------------------------------------------------------------------
// Efectos: números flotantes, anillos, avisos, temblor
// ------------------------------------------------------------------
export class FX {
  constructor(game) {
    this.game = game; this.nums = []; this.rings = []; this.objs = []; this.shakeAmt = 0;
    this.layer = document.getElementById('nums');
    this.ringGeo = new THREE.RingGeometry(0.86, 1, 64).rotateX(-Math.PI / 2);
    this.discGeo = new THREE.CircleGeometry(1, 64).rotateX(-Math.PI / 2);
  }
  number(pos, val, kind = 'hit') {
    if (!this.layer || this.game.settings?.numbers === false) return;
    const el = document.createElement('div'); el.className = 'num ' + kind;
    el.textContent = typeof val === 'string' ? val : kind === 'dodge' ? '¡Esquiva!' : kind === 'heal' ? '+' + Math.round(val) : Math.round(val);
    this.layer.appendChild(el);
    this.nums.push({ el, pos: pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.8, 0, (Math.random() - 0.5) * 0.8)), t: 0, vx: (Math.random() - 0.5) * 40 });
    while (this.nums.length > 40) this.nums.shift().el.remove();
  }
  shake(a) { if (this.game.settings?.shake === false) return; this.shakeAmt = Math.min(1.2, Math.max(this.shakeAmt, a)); }
  // anillo que se expande (onda de choque)
  wave(pos, radius, color, dur = 0.5, y = 0.15) {
    const m = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    m.position.copy(pos); m.position.y = height(pos.x, pos.z) + y; this.game.scene.add(m);
    this.rings.push({ m, t: 0, dur, radius, kind: 'wave' });
  }
  // aviso rojo en el suelo antes de un golpe fuerte
  telegraph(pos, radius, dur, color = 0xff2a2a) {
    const g = new THREE.Group(); g.position.copy(pos); g.position.y = height(pos.x, pos.z) + 0.12;
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false });
    const edge = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
    const fill = new THREE.Mesh(this.discGeo, mat);
    edge.scale.setScalar(radius); fill.scale.setScalar(0.01); g.add(edge, fill); this.game.scene.add(g);
    const r = { m: g, fill, edge, t: 0, dur, radius, kind: 'tele' }; this.rings.push(r); return r;
  }
  clear() {
    for (const n of this.nums) n.el.remove(); this.nums = [];
    for (const r of this.rings) this.game.scene.remove(r.m); this.rings = [];
    for (const o of this.objs) this.game.scene.remove(o.obj); this.objs = [];
    this.shakeAmt = 0;
  }
  add(obj, life, upd) { this.game.scene.add(obj); this.objs.push({ obj, t: 0, life, upd }); return obj; }
  update(dt, camera) {
    const W = innerWidth, H = innerHeight, v = new THREE.Vector3();
    for (const n of this.nums) {
      n.t += dt;
      v.copy(n.pos); v.y += 2.2 + n.t * 1.6; v.project(camera);
      const k = n.t / 0.9;
      if (v.z > 1) n.el.style.opacity = 0;
      else {
        const pop = n.t < 0.12 ? 0.6 + n.t / 0.12 * 0.7 : 1.3 - Math.min(0.3, (n.t - 0.12) * 1.5);
        n.el.style.transform = `translate(${(v.x * 0.5 + 0.5) * W + n.vx * k}px,${(-v.y * 0.5 + 0.5) * H}px) translate(-50%,-50%) scale(${pop})`;
        n.el.style.opacity = String(Math.min(1, (1 - k) * 3));
      }
    }
    this.nums = this.nums.filter(n => { if (n.t > 0.9) { n.el.remove(); return false; } return true; });
    for (const r of this.rings) {
      r.t += dt; const k = Math.min(1, r.t / r.dur);
      if (r.kind === 'wave') { r.m.scale.setScalar(0.3 + r.radius * (1 - (1 - k) ** 3)); r.m.material.opacity = (1 - k) * 0.9; }
      else { r.fill.scale.setScalar(Math.max(0.01, r.radius * k)); r.edge.material.opacity = 0.5 + Math.sin(r.t * 30) * 0.4; }
    }
    this.rings = this.rings.filter(r => { if (r.t >= r.dur || r.cancel) { this.game.scene.remove(r.m); (r.m.material || r.edge.material).dispose?.(); return false; } return true; });
    for (const o of this.objs) { o.t += dt; o.upd?.(o, dt); }
    this.objs = this.objs.filter(o => { if (o.t >= o.life || o.dead) { this.game.scene.remove(o.obj); return false; } return true; });
    this.shakeAmt = Math.max(0, this.shakeAmt - dt * 2.2);
  }
  applyShake(camera) {
    if (this.shakeAmt <= 0) return;
    const a = this.shakeAmt * this.shakeAmt * 0.6, t = performance.now() / 1000;
    camera.position.x += Math.sin(t * 61) * a; camera.position.y += Math.sin(t * 73 + 1) * a; camera.position.z += Math.sin(t * 53 + 2) * a;
  }
}

// ------------------------------------------------------------------
// Utilidades de daño en área
// ------------------------------------------------------------------
function enemiesNear(g, p, r) { return g.enemies.list.filter(e => e.state !== 'dead' && e.state !== 'spawn' && Math.hypot(e.pos.x - p.x, e.pos.z - p.z) < r); }
function areaHit(g, p, r, dmg, opts = {}) {
  const hit = enemiesNear(g, p, r);
  for (const e of hit) {
    const d = Math.hypot(e.pos.x - p.x, e.pos.z - p.z);
    e.hit(dmg * (opts.falloff ? 1 - d / r * 0.5 : 1), p, { knock: opts.knock ?? 5, crit: opts.crit ?? true, lift: opts.lift });
    if (opts.burn) e.applyStatus('burn', opts.burn, opts.burnDps || dmg * 0.15);
    if (opts.stun) e.applyStatus('stun', opts.stun);
    if (opts.slow) e.applyStatus('slow', opts.slow);
  }
  return hit;
}
function burstRing(g, p, n, color, speed = 8, size = 0.55, life = 0.6) {
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2;
    g.particles.emit(up(p, 0.4), { color, size, spread: 0.2, vel: [Math.cos(a) * speed, 1.2, Math.sin(a) * speed], velRand: 1.2, life });
  }
}
function pickTarget(g, from, range = 22) {
  const fwd = new THREE.Vector3(); g.camera.getWorldDirection(fwd); fwd.y = 0; fwd.normalize();
  let best = null, bs = -1;
  for (const e of g.enemies.list) {
    if (e.state === 'dead' || e.state === 'spawn') continue;
    const to = e.pos.clone().sub(from); const d = to.length(); if (d > range) continue;
    const sc = to.setY(0).normalize().dot(fwd) * 1.5 - d / range;
    if (sc > bs) { bs = sc; best = e; }
  }
  return best;
}
function aheadPoint(g, d = 12) {
  const fwd = new THREE.Vector3(); g.camera.getWorldDirection(fwd); fwd.y = 0; fwd.normalize();
  const p = g.player.pos.clone().addScaledVector(fwd, d); p.y = height(p.x, p.z); return p;
}

// ------------------------------------------------------------------
// Piezas visuales reutilizables
// ------------------------------------------------------------------
const spikeGeo = (() => {
  // espina/raíz curvada (no un cono recto)
  const g = new THREE.ConeGeometry(0.38, 2.2, 10, 8).translate(0, 1.1, 0); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 2.2; p.setX(i, p.getX(i) + y * y * 0.55); p.setZ(i, p.getZ(i) * (1 + 0.15 * Math.sin(y * 9))); }
  g.computeVertexNormals(); return g;
})();
function spikes(g, p, n, radius, color, life = 2.6, h = 1) {
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.7, emissive: color, emissiveIntensity: 0.25 });
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * radius;
    const m = new THREE.Mesh(spikeGeo, mat); const x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r;
    m.position.set(x, height(x, z) - 2.4, z); m.rotation.set((Math.random() - 0.5) * 0.6, Math.random() * 6, (Math.random() - 0.5) * 0.6);
    const s = (0.45 + Math.random() * 0.45) * h; m.scale.set(s, s * (0.8 + Math.random() * 0.6), s); m.castShadow = true;
    const base = height(x, z), delay = Math.random() * 0.25;
    g.fx.add(m, life, (o) => { const t = o.t - delay; const k = t < 0 ? 0 : t < 0.18 ? t / 0.18 : t > life - 0.5 ? Math.max(0, (life - t) / 0.5) : 1; m.position.y = base - 2.4 * (1 - k) - 0.1; });
  }
}
const tornadoGeo = (() => { const g = new THREE.CylinderGeometry(2.2, 0.35, 6, 24, 8, true); g.translate(0, 3, 0); return g; })();
function tornado(g, p, color, life, opts = {}) {
  const grp = new THREE.Group();
  const mats = [];
  for (let i = 0; i < 3; i++) {
    const m = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: Math.random() * 10 }, uColor: { value: C(color) }, uOp: { value: 0 }, uK: { value: i } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: 'varying vec2 vUv; varying float vF; void main(){ vUv=uv; vec4 mv=modelViewMatrix*vec4(position,1.); vec3 n=normalize(normalMatrix*normal); vF=abs(dot(n,normalize(-mv.xyz))); gl_Position=projectionMatrix*mv; }',
      fragmentShader: `uniform float uTime, uOp, uK; uniform vec3 uColor; varying vec2 vUv; varying float vF;
        void main(){ float s = sin((vUv.x*5.0 + vUv.y*(2.5+uK) - uTime*(1.6+uK*0.5))*6.2832)*0.5+0.5;
          s = smoothstep(0.35, 0.95, s);
          float fade = smoothstep(0.0, 0.15, vUv.y) * (1.0 - smoothstep(0.7, 1.0, vUv.y));
          float edge = 0.35 + (1.0 - vF) * 0.9;
          gl_FragColor = vec4(uColor * (0.6 + s), s * fade * edge * uOp); }`,
    });
    const mesh = new THREE.Mesh(tornadoGeo, m); mesh.scale.setScalar((1 - i * 0.22) * (opts.scale || 1)); grp.add(mesh); mats.push(m);
  }
  grp.position.copy(p); const col = C(color); const R = 3.2 * (opts.scale || 1);
  let tick = 0;
  return g.fx.add(grp, life, (o, dt) => {
    grp.children.forEach((c, i) => c.rotation.y += dt * (6 + i * 3));
    const fade = Math.min(1, o.t * 3, (life - o.t) * 2); mats.forEach((m, i) => { m.uniforms.uOp.value = (0.55 - i * 0.12) * fade; m.uniforms.uTime.value += dt; });
    // persigue al enemigo más cercano
    const foe = g.enemies.nearest(grp.position, 14);
    if (foe) { const to = foe.pos.clone().sub(grp.position).setY(0); if (to.length() > 0.5) grp.position.addScaledVector(to.normalize(), dt * 4.5); }
    grp.position.y = height(grp.position.x, grp.position.z);
    for (let k = 0; k < 4; k++) { const a = Math.random() * 6.28, h = Math.random() * 6 * (opts.scale || 1), rr = 0.4 + h * 0.3; g.particles.emit(grp.position.clone().add(new THREE.Vector3(Math.cos(a) * rr, h, Math.sin(a) * rr)), { color: col, size: 0.4, spread: 0.1, vel: [-Math.sin(a) * 6, 1.5, Math.cos(a) * 6], velRand: 0.5, life: 0.45 }); }
    // atrae y daña
    for (const e of enemiesNear(g, grp.position, R + 2)) { const to = grp.position.clone().sub(e.pos).setY(0); e.pos.addScaledVector(to.normalize(), dt * 5); e.applyStatus('slow', 0.4); }
    tick -= dt; if (tick <= 0) { tick = 0.35; areaHit(g, grp.position, R, opts.dps * 0.35, { knock: 0.5, burn: opts.burn, crit: false }); }
  });
}
function orbProjectile(g, from, to, color, size, speed, onArrive) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  s.scale.setScalar(size); s.position.copy(from);
  const col = C(color), dist = from.distanceTo(to), dur = Math.max(0.25, dist / speed);
  g.fx.add(s, dur + 0.01, (o) => {
    const k = Math.min(1, o.t / dur); s.position.lerpVectors(from, to, k); s.position.y += Math.sin(k * Math.PI) * dist * 0.18;
    g.particles.emit(s.position, { color: col, size: size * 0.35, spread: 0.3, vel: [0, 0.5, 0], velRand: 1.2, life: 0.4 });
    if (k >= 1 && !o.done) { o.done = true; o.dead = true; onArrive(s.position.clone()); }
  });
}

// ------------------------------------------------------------------
// Poderes por tipo
// ------------------------------------------------------------------
export const POWERS = {
  fuego: {
    name: 'Bola ígnea', icon: '🔥', cd: 9,
    cast(g, s) {
      const foe = pickTarget(g, s.pos); const to = foe ? up(foe.pos, 1) : up(aheadPoint(g, 14), 0.5);
      g.audio.power('fuego');
      orbProjectile(g, up(s.pos, 1.2), to, 0xff7a2a, 2.6, 26, (p) => {
        areaHit(g, p, 4.5, s.power * 2.6, { knock: 9, burn: 3, burnDps: s.power * 0.4, falloff: true });
        g.particles.burst(p, 60, { color: C('#ffb040'), size: 0.9, spread: 1, vel: [0, 3, 0], velRand: 9, grav: 3, life: 0.8 });
        g.particles.burst(p, 30, { color: C('#ff4a10'), size: 1.3, spread: 2, vel: [0, 4, 0], velRand: 3, life: 1 });
        g.fx.wave(p, 5, 0xff8a30, 0.45); g.fx.shake(0.45); g.audio.boom();
      });
    },
  },
  agua: {
    name: 'Ola sanadora', icon: '💧', cd: 12,
    cast(g, s) {
      const pl = g.player, heal = 18 + s.level * 3 + s.stage * 10;
      pl.hp = Math.min(pl.maxHp, pl.hp + heal); g.fx.number(pl.pos, heal, 'heal');
      g.fx.wave(pl.pos, 8, 0x5ad0ff, 0.7); g.fx.wave(pl.pos, 6, 0xbff4ff, 0.5, 0.3);
      burstRing(g, pl.pos, 48, C('#6fdcff'), 11, 0.6, 0.7);
      g.particles.burst(up(pl.pos, 1), 30, { color: C('#7dffb0'), size: 0.5, spread: 1.2, vel: [0, 3, 0], velRand: 1, life: 1.2 });
      areaHit(g, pl.pos, 8, s.power * 1.2, { knock: 10, slow: 4 });
      g.audio.power('agua');
    },
  },
  planta: {
    name: 'Raíces', icon: '🌿', cd: 10,
    cast(g, s) {
      const foe = pickTarget(g, s.pos); const p = foe ? foe.pos.clone() : aheadPoint(g, 10);
      spikes(g, p, 14, 4.5, 0x5a8a2a, 2.8);
      areaHit(g, p, 5, s.power * 1.4, { knock: 0, stun: 2.8, lift: 3 });
      g.particles.burst(up(p, 0.5), 40, { color: C('#9dff6a'), size: 0.55, spread: 4, vel: [0, 3, 0], velRand: 2, life: 1 });
      g.fx.wave(p, 5, 0x8dff5a, 0.5); g.audio.power('planta');
    },
  },
  tierra: {
    name: 'Terremoto', icon: '⛰️', cd: 10,
    cast(g, s) {
      const p = g.enemies.nearest(g.player.pos, 9) ? g.player.pos.clone() : s.pos.clone();
      setTimeout(() => {
        areaHit(g, p, 7.5, s.power * 2.2, { knock: 14, lift: 6, falloff: true });
        g.fx.wave(p, 8, 0xffc070, 0.6); g.fx.wave(p, 5, 0xffe0a0, 0.4);
        spikes(g, p, 10, 7, 0x9a8060, 1.2, 0.7);
        burstRing(g, p, 40, C('#d8b080'), 10, 0.8, 0.8);
        g.fx.shake(0.9); g.audio.boom();
      }, 350);
      g.audio.power('tierra');
    },
  },
  viento: {
    name: 'Tornado', icon: '🌪️', cd: 11,
    cast(g, s) {
      const foe = pickTarget(g, s.pos); const p = foe ? foe.pos.clone() : aheadPoint(g, 8);
      tornado(g, p, 0x6fd8c0, 4.5, { dps: s.power * 1.3 });
      g.audio.power('viento');
    },
  },
};

// ------------------------------------------------------------------
// Combos entre dos tipos
// ------------------------------------------------------------------
const pair = (a, b) => [a, b].sort().join('+');
export const COMBOS = {
  [pair('fuego', 'viento')]: { name: 'Tornado de fuego', colors: ['#ff7a2a', '#fff0a0'], cast(g, p, pw) { tornado(g, p, 0xff8a30, 7, { dps: pw * 2.6, burn: 3, scale: 1.5 }); g.fx.shake(0.4); } },
  [pair('agua', 'planta')]: { name: 'Lluvia de vida', colors: ['#5ad0ff', '#8dff5a'], cast(g, p, pw) {
    const c = g.player.pos.clone(); let tk = 0;
    g.fx.add(new THREE.Object3D(), 6, (o, dt) => {
      for (let i = 0; i < 6; i++) { const a = Math.random() * 6.28, r = Math.random() * 10; g.particles.emit(c.clone().add(new THREE.Vector3(Math.cos(a) * r, 9, Math.sin(a) * r)), { color: C(Math.random() < 0.5 ? '#7fdcff' : '#9dff8a'), size: 0.3, spread: 0.1, vel: [0, -16, 0], velRand: 0.3, life: 0.6 }); }
      tk -= dt; if (tk <= 0) { tk = 0.5; const pl = g.player; if (pl.pos.distanceTo(c) < 11) { const h = 6 + pw * 0.15; pl.hp = Math.min(pl.maxHp, pl.hp + h); g.fx.number(pl.pos, h, 'heal'); } areaHit(g, c, 10, pw * 0.5, { knock: 0, slow: 1, crit: false }); }
    });
    g.fx.wave(c, 10, 0x8dffcf, 0.8);
  } },
  [pair('fuego', 'tierra')]: { name: 'Lluvia de meteoros', colors: ['#ff5a20', '#c89060'], cast(g, p, pw) {
    for (let i = 0; i < 10; i++) setTimeout(() => {
      const a = Math.random() * 6.28, r = Math.random() * 7, to = p.clone().add(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r)); to.y = height(to.x, to.z);
      const tele = g.fx.telegraph(to, 2.8, 0.55, 0xff7a20);
      orbProjectile(g, to.clone().add(new THREE.Vector3(-6, 22, -4)), to, 0xff6a20, 3, 40, (q) => {
        areaHit(g, q, 3.2, pw * 1.6, { knock: 8, burn: 2, burnDps: pw * 0.3 });
        g.particles.burst(q, 30, { color: C('#ffa040'), size: 0.8, spread: 0.6, vel: [0, 4, 0], velRand: 7, grav: 6, life: 0.7 });
        g.fx.wave(q, 3.5, 0xff8a30, 0.35); g.fx.shake(0.35); g.audio.boom(); tele.cancel = true;
      });
    }, i * 180);
  } },
  [pair('agua', 'viento')]: { name: 'Ventisca', colors: ['#bff4ff', '#ffffff'], cast(g, p, pw) {
    const c = p.clone(); let tk = 0;
    g.fx.add(new THREE.Object3D(), 6, (o, dt) => {
      for (let i = 0; i < 10; i++) { const a = Math.random() * 6.28, r = Math.random() * 9; g.particles.emit(c.clone().add(new THREE.Vector3(Math.cos(a) * r, 1 + Math.random() * 5, Math.sin(a) * r)), { color: C('#e8fbff'), size: 0.35, spread: 0.1, vel: [-Math.sin(a) * 9, -2, Math.cos(a) * 9], velRand: 1, life: 0.5 }); }
      tk -= dt; if (tk <= 0) { tk = 0.6; areaHit(g, c, 9, pw * 0.7, { knock: 0, slow: 1.5, stun: Math.random() < 0.3 ? 1 : 0, crit: false }); }
    });
    g.fx.wave(c, 9, 0xbff4ff, 0.8);
  } },
  [pair('planta', 'tierra')]: { name: 'Espinas del bosque', colors: ['#6aa83a', '#9a8060'], cast(g, p, pw) {
    const c = g.player.pos.clone();
    for (let k = 1; k <= 4; k++) setTimeout(() => { const R = k * 2.6; spikes(g, c, 6 + k * 4, R, 0x4f7a2a, 2.2, 0.9); areaHit(g, c, R, pw * 0.9, { knock: 4, stun: 2, lift: 4 }); g.fx.wave(c, R + 1, 0x8dff5a, 0.4); g.fx.shake(0.3); }, k * 160);
  } },
  [pair('fuego', 'agua')]: { name: 'Géiser', colors: ['#ffffff', '#5ad0ff'], cast(g, p, pw) {
    const foes = enemiesNear(g, g.player.pos, 20).slice(0, 6); if (!foes.length) foes.push({ pos: p });
    foes.forEach((e, i) => setTimeout(() => {
      const q = e.pos.clone(); const tele = g.fx.telegraph(q, 2.4, 0.5, 0x7fdcff);
      setTimeout(() => {
        tele.cancel = true; areaHit(g, q, 2.8, pw * 2.4, { knock: 2, lift: 14 });
        for (let j = 0; j < 50; j++) g.particles.emit(up(q, 0.3), { color: C(j % 3 ? '#e8fbff' : '#ffb070'), size: 0.7, spread: 0.6, vel: [0, 14 + Math.random() * 6, 0], velRand: 2, grav: 14, life: 1.3 });
        g.fx.shake(0.4); g.audio.splash();
      }, 500);
    }, i * 220));
  } },
  [pair('viento', 'tierra')]: { name: 'Tormenta de arena', colors: ['#e8c890', '#ffffff'], cast(g, p, pw) {
    const c = p.clone(); let tk = 0;
    g.fx.add(new THREE.Object3D(), 6, (o, dt) => {
      for (let i = 0; i < 12; i++) { const a = Math.random() * 6.28, r = Math.random() * 10; g.particles.emit(c.clone().add(new THREE.Vector3(Math.cos(a) * r, Math.random() * 3, Math.sin(a) * r)), { color: C(Math.random() < 0.6 ? '#e8c890' : '#b89060'), size: 0.6, spread: 0.2, vel: [-Math.sin(a) * 10, 0.5, Math.cos(a) * 10], velRand: 1, life: 0.6 }); }
      tk -= dt; if (tk <= 0) { tk = 0.45; areaHit(g, c, 10, pw * 0.8, { knock: 1.5, slow: 1, crit: false }); }
    });
  } },
  [pair('planta', 'viento')]: { name: 'Danza de hojas', colors: ['#8dff5a', '#fff0a0'], cast(g, p, pw) {
    const leaves = new THREE.Group(); const lm = new THREE.MeshStandardMaterial({ color: 0x7fe04a, emissive: 0x3a8a1a, side: THREE.DoubleSide });
    const lg = new THREE.SphereGeometry(0.45, 10, 6); lg.scale(1, 0.15, 0.55);
    for (let i = 0; i < 14; i++) { const l = new THREE.Mesh(lg, lm); l.userData.a = i / 14 * Math.PI * 2; l.userData.h = 0.6 + (i % 3) * 0.7; leaves.add(l); }
    let tk = 0;
    g.fx.add(leaves, 7, (o, dt) => {
      leaves.position.copy(g.player.pos);
      leaves.children.forEach(l => { const a = l.userData.a + o.t * 4.5, r = 3.6 + Math.sin(o.t * 3 + l.userData.a) * 1.2; l.position.set(Math.cos(a) * r, l.userData.h + Math.sin(o.t * 5 + a) * 0.3, Math.sin(a) * r); l.rotation.set(o.t * 7, -a, 0.6); if (Math.random() < 0.15) g.particles.emit(leaves.position.clone().add(l.position), { color: C('#b8ff7a'), size: 0.3, spread: 0.1, vel: [0, 0.4, 0], velRand: 0.4, life: 0.4 }); });
      tk -= dt; if (tk <= 0) { tk = 0.3; areaHit(g, g.player.pos, 5.2, pw * 0.6, { knock: 3, crit: false }); }
    });
  } },
  [pair('agua', 'tierra')]: { name: 'Lodo', colors: ['#8a6a40', '#5ad0ff'], cast(g, p, pw) {
    const c = p.clone();
    const mud = new THREE.Mesh(new THREE.CircleGeometry(8, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x5a4028, roughness: 0.2, metalness: 0.1, transparent: true, opacity: 0.85 }));
    mud.position.copy(c); mud.position.y = height(c.x, c.z) + 0.15; let tk = 0;
    g.fx.add(mud, 6, (o, dt) => {
      mud.scale.setScalar(Math.min(1, o.t * 3) * (o.t > 5.5 ? (6 - o.t) * 2 : 1));
      if (Math.random() < 0.5) g.particles.emit(c.clone().add(new THREE.Vector3((Math.random() - 0.5) * 12, 0.3, (Math.random() - 0.5) * 12)), { color: C('#a08060'), size: 0.5, spread: 0.1, vel: [0, 1.5, 0], velRand: 0.3, life: 0.5 });
      tk -= dt; if (tk <= 0) { tk = 0.5; areaHit(g, c, 8, pw * 0.5, { knock: 0, slow: 1.2, crit: false }); }
      if (o.t > 5.4 && !o.boom) { o.boom = true; areaHit(g, c, 8, pw * 2, { knock: 10, lift: 5 }); burstRing(g, c, 50, C('#a08060'), 12, 0.8, 0.7); g.fx.shake(0.6); g.audio.boom(); }
    });
  } },
  [pair('fuego', 'planta')]: { name: 'Flor de fuego', colors: ['#ff5a8a', '#ffb040'], cast(g, p, pw) {
    const c = p.clone(); const fl = new THREE.Group(); fl.position.copy(c); fl.position.y = height(c.x, c.z);
    const pm = new THREE.MeshStandardMaterial({ color: 0xff5a7a, emissive: 0xff3a20, emissiveIntensity: 0.8, side: THREE.DoubleSide });
    const pg = new THREE.SphereGeometry(1, 14, 10); pg.scale(0.7, 0.2, 1.6); pg.translate(0, 0, 1.5);
    for (let i = 0; i < 8; i++) { const pe = new THREE.Mesh(pg, pm); pe.rotation.y = i / 8 * Math.PI * 2; fl.add(pe); }
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.9, 16, 12), new THREE.MeshStandardMaterial({ color: 0xffd040, emissive: 0xffa020, emissiveIntensity: 2 })); core.position.y = 0.5; fl.add(core);
    g.fx.add(fl, 2.2, (o) => {
      const k = Math.min(1, o.t / 1.2); fl.scale.setScalar(0.2 + k * 1.6); fl.children.forEach((pe, i) => { if (pe !== core) pe.rotation.x = -0.9 * (1 - k) - 0.15; }); fl.rotation.y = o.t * 1.5;
      if (o.t > 1.6 && !o.boom) {
        o.boom = true; areaHit(g, c, 6.5, pw * 3, { knock: 12, burn: 4, burnDps: pw * 0.45, lift: 5 });
        g.particles.burst(up(c, 1), 80, { color: C('#ff6a9a'), size: 0.8, spread: 1, vel: [0, 5, 0], velRand: 12, grav: 5, life: 1 });
        g.particles.burst(up(c, 1), 40, { color: C('#ffb040'), size: 1.2, spread: 2, vel: [0, 3, 0], velRand: 4, life: 0.9 });
        g.fx.wave(c, 7, 0xff7aa0, 0.5); g.fx.shake(0.8); g.audio.boom();
      }
      if (o.t > 1.6) fl.scale.multiplyScalar(Math.max(0.01, 1 - (o.t - 1.6) * 2));
    });
  } },
};

// ------------------------------------------------------------------
// Controlador: enfriamientos, teclas, combos
// ------------------------------------------------------------------
export class Powers {
  constructor(game) { this.game = game; this.comboCd = 0; this.comboMax = 24; }
  power(s) { return POWERS[s.sp.type]; }
  cdMax(s) { return this.power(s).cd * Math.max(0.6, 1 - s.stage * 0.15 - s.friend * 0.0008); }
  update(dt) { for (const s of this.game.party) s.skillCd = Math.max(0, (s.skillCd || 0) - dt); this.comboCd = Math.max(0, this.comboCd - dt); }
  canAct() { const g = this.game; return !g.player.dead && !g.cinematic && !g.uiOpen; }
  use(i) {
    const g = this.game, s = g.party[i];
    if (!s || !this.canAct()) return false;
    if (s.skillCd > 0) { g.audio.fail(); return false; }
    s.skillCd = this.cdMax(s); s.castT = 0.6; s.friend += 0.6 * g.player.hero.friendBonus;
    g.particles.burst(up(s.pos, 1), 24, { color: C(s.type.glow), size: 0.5, spread: 0.6, vel: [0, 3, 0], velRand: 3, life: 0.6 });
    this.power(s).cast(g, s); g.story?.emit('power');
    g.ui.renderParty();
    return true;
  }
  // primer combo posible entre los espíritus del equipo
  available() {
    const P = this.game.party;
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
      if (P[i].sp.type === P[j].sp.type) continue;
      const c = COMBOS[pair(P[i].sp.type, P[j].sp.type)]; if (c) return { combo: c, a: P[i], b: P[j] };
    }
    return null;
  }
  combo() {
    const g = this.game, av = this.available();
    if (!av || !this.canAct()) { if (!av) g.ui.toast('Necesitas dos espíritus de <b>tipos distintos</b> para un combo.'); return false; }
    if (this.comboCd > 0) { g.audio.fail(); return false; }
    this.comboCd = this.comboMax;
    const { combo, a, b } = av, pw = (a.power + b.power) * 0.75 * (1 + (a.friend + b.friend) * 0.0015);
    a.castT = b.castT = 0.6; a.friend += 2; b.friend += 2;
    const foe = pickTarget(g, g.player.pos, 24); const p = foe ? foe.pos.clone() : aheadPoint(g, 10);
    // los dos espíritus lanzan rayos que se unen sobre el objetivo
    const mid = up(p, 4);
    for (const [s, col] of [[a, combo.colors[0]], [b, combo.colors[1]]]) {
      const from = up(s.pos, 1.2);
      for (let k = 0; k < 24; k++) g.particles.emit(from.clone().lerp(mid, k / 24), { color: C(col), size: 0.6, spread: 0.2, vel: [0, 0.5, 0], velRand: 0.6, life: 0.5 + k / 40 });
    }
    g.particles.burst(mid, 40, { color: C(combo.colors[0]), size: 0.8, spread: 0.5, vel: [0, 0, 0], velRand: 6, life: 0.6 });
    g.showComboTitle(combo.name, combo.colors);
    g.audio.combo();
    setTimeout(() => combo.cast(g, p, pw), 300);
    return true;
  }
}
