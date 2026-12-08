// Espíritus: datos de especies, constructor de modelos procedurales y comportamiento.
import * as THREE from 'three';
import { glowTexture } from './particles.js';
import { height, zoneAt, PLACES } from './world.js';

export const TYPES = {
  fuego:  { name: 'Fuego',  color: '#ff6a2a', glow: '#ffb14a', icon: '🔥' },
  agua:   { name: 'Agua',   color: '#2fa8ff', glow: '#7fdcff', icon: '💧' },
  planta: { name: 'Planta', color: '#4cc94a', glow: '#b6ff7a', icon: '🌿' },
  tierra: { name: 'Tierra', color: '#b98a4f', glow: '#ffd58a', icon: '🪨' },
  viento: { name: 'Viento', color: '#bfeaf0', glow: '#ffffff', icon: '🌪️' },
};
export const RARITY = {
  comun:      { name: 'Común',      color: '#d9dde3', capture: 1.6, weight: 1 },
  raro:       { name: 'Raro',       color: '#57d36a', capture: 2.8, weight: 1.6 },
  epico:      { name: 'Épico',      color: '#4aa8ff', capture: 4.0, weight: 2.4 },
  legendario: { name: 'Legendario', color: '#b46bff', capture: 5.5, weight: 3.5 },
  mitico:     { name: 'Mítico',     color: '#ffcf3a', capture: 7.0, weight: 5 },
};

// Especies del Mundo 1. form = arquetipo del modelo.
export const SPECIES = {
  pyrron:    { name: 'Pyrrón',    type: 'fuego',  rarity: 'comun', form: 'salamander', body: '#ff7a3a', belly: '#ffd27a', accent: '#ffcf3a', desc: 'Lagartija de lava. Su cola nunca se apaga.' },
  glubulo:   { name: 'Glúbulo',   type: 'agua',   rarity: 'comun', form: 'jelly',      body: '#5cc8ff', belly: '#c8f2ff', accent: '#ff9ad5', desc: 'Medusa flotante que respira bajo el agua.' },
  musgoloco: { name: 'Musgoloco', type: 'planta', rarity: 'comun', form: 'mossball',   body: '#5fc24a', belly: '#c9f08a', accent: '#ff8ac8', desc: 'Bolita de musgo. Hace crecer lianas.' },
  rocadillo: { name: 'Rocadillo', type: 'tierra', rarity: 'comun', form: 'shell',      body: '#c79a5e', belly: '#f0d6a8', accent: '#8f8a80', desc: 'Armadillo con caparazón de piedra.' },
  plumin:    { name: 'Plumín',    type: 'viento', rarity: 'comun', form: 'bird',       body: '#e9f7ff', belly: '#ffffff', accent: '#8fd8ff', desc: 'Bolita de plumas que planea con la brisa.' },

  brasita:   { name: 'Brasita',   type: 'fuego',  rarity: 'raro',  form: 'salamander', body: '#ffb02a', belly: '#fff0a8', accent: '#ff3a2a', horns: true, desc: 'Prima mayor de Pyrrón. Escupe chispas.' },
  corallux:  { name: 'Corallux',  type: 'agua',   rarity: 'raro',  form: 'jelly',      body: '#ff8fc8', belly: '#ffe0f0', accent: '#7af0ff', crown: true, desc: 'Medusa de coral. Solo se ve en el lago.' },
  brotin:    { name: 'Brotín',    type: 'planta', rarity: 'raro',  form: 'mossball',   body: '#8fd84a', belly: '#f4ffb0', accent: '#ffd84a', horns: true, desc: 'Brote travieso con hojas en la cabeza.' },
  cuarzon:   { name: 'Cuarzón',   type: 'tierra', rarity: 'epico', form: 'shell',      body: '#9a8cff', belly: '#e0dcff', accent: '#d7f2ff', crystals: true, desc: 'Su caparazón está lleno de cristales.' },
  cefiro:    { name: 'Céfiro',    type: 'viento', rarity: 'epico', form: 'bird',       body: '#bfe8ff', belly: '#ffffff', accent: '#ffffff', crown: true, desc: 'Ave del viento. Aparece en la pradera de noche.' },
  lumbreon:  { name: 'Lumbreón',  type: 'fuego',  rarity: 'epico', form: 'salamander', body: '#3a2a3a', belly: '#ff8a3a', accent: '#ff3a1a', horns: true, crystals: true, desc: 'Dragoncito de magma. Vive en el cráter.' },
  silvano:   { name: 'Silvano',   type: 'planta', rarity: 'legendario', form: 'mossball', body: '#2f9a5a', belly: '#d8ffcf', accent: '#ffe27a', crown: true, horns: true, desc: 'Guardián del claro secreto. Muy pocos lo han visto.' },
  marea:     { name: 'Marealis',  type: 'agua',   rarity: 'legendario', form: 'jelly', body: '#3a6bff', belly: '#b8f0ff', accent: '#ffffff', crown: true, crystals: true, desc: 'Señor de las mareas. Duerme en cofres antiguos.' },
};

export const STAGE_NAMES = ['', ' II', ' III'];

// ------------------------------------------------------------------
// Constructor de modelos
// ------------------------------------------------------------------
const geoCache = {};
const G = (k, f) => geoCache[k] || (geoCache[k] = f());

function mat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: opts.rough ?? 0.55, metalness: 0, emissive: opts.emissive ?? 0x000000, emissiveIntensity: opts.ei ?? 1, transparent: !!opts.opacity, opacity: opts.opacity ?? 1, flatShading: !!opts.flat });
}

function addEyes(g, y, z, spread, size, pupilColor = 0x1a1a2a) {
  const white = mat(0xffffff, { rough: 0.2 }), black = mat(pupilColor, { rough: 0.1 }), shine = mat(0xffffff, { emissive: 0xffffff, ei: 1.5 });
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(G('eye', () => new THREE.SphereGeometry(1, 16, 12)), white);
    e.scale.set(size, size * 1.15, size * 0.7); e.position.set(s * spread, y, z);
    const p = new THREE.Mesh(G('eye', () => new THREE.SphereGeometry(1, 16, 12)), black);
    p.scale.set(size * 0.62, size * 0.78, size * 0.45); p.position.set(s * spread, y - size * 0.05, z + size * 0.35);
    const h = new THREE.Mesh(G('eye', () => new THREE.SphereGeometry(1, 16, 12)), shine);
    h.scale.setScalar(size * 0.2); h.position.set(s * spread + size * 0.18, y + size * 0.25, z + size * 0.65);
    g.add(e, p, h);
  }
  // mejillas
  const blush = mat(0xff7a9a, { opacity: 0.55, rough: 0.9 });
  for (const s of [-1, 1]) {
    const b = new THREE.Mesh(G('eye', () => new THREE.SphereGeometry(1, 16, 12)), blush);
    b.scale.set(size * 0.45, size * 0.25, size * 0.1); b.position.set(s * (spread + size * 0.75), y - size * 1.05, z - size * 0.1);
    g.add(b);
  }
}

export function buildSpiritModel(sp, stage = 0, shiny = false) {
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);
  const T = TYPES[sp.type];
  let bodyC = new THREE.Color(sp.body), bellyC = new THREE.Color(sp.belly), accC = new THREE.Color(sp.accent);
  if (shiny) { bodyC.offsetHSL(0.45, 0.05, 0.05); accC = new THREE.Color('#ffe066'); }
  const bm = mat(bodyC), bl = mat(bellyC), am = mat(accC, { emissive: accC, ei: 0.35 });
  const glowM = mat(new THREE.Color(T.glow), { emissive: new THREE.Color(T.color), ei: 2.2 });
  const parts = { flaps: [], tails: [], tentacles: [], glows: [glowM] };
  const sph = G('sph', () => new THREE.SphereGeometry(1, 24, 18));

  if (sp.form === 'salamander') {
    const b = new THREE.Mesh(sph, bm); b.scale.set(0.55, 0.42, 0.8); b.position.y = 0.5; body.add(b);
    const be = new THREE.Mesh(sph, bl); be.scale.set(0.44, 0.3, 0.66); be.position.set(0, 0.42, 0.06); body.add(be);
    const head = new THREE.Mesh(sph, bm); head.scale.set(0.55, 0.48, 0.5); head.position.set(0, 0.85, 0.62); body.add(head);
    addEyes(body, 0.95, 1.02, 0.22, 0.14);
    for (const [x, z] of [[-0.42, 0.4], [0.42, 0.4], [-0.42, -0.4], [0.42, -0.4]]) {
      const l = new THREE.Mesh(sph, bm); l.scale.set(0.14, 0.2, 0.16); l.position.set(x, 0.18, z); body.add(l);
    }
    const tail = new THREE.Group(); tail.position.set(0, 0.5, -0.7); body.add(tail);
    const t1 = new THREE.Mesh(sph, bm); t1.scale.set(0.2, 0.2, 0.45); t1.position.z = -0.3; tail.add(t1);
    const flame = new THREE.Mesh(G('flame', () => new THREE.ConeGeometry(0.22, 0.7, 10)), glowM);
    flame.position.set(0, 0.25, -0.7); flame.rotation.x = -0.6; tail.add(flame);
    parts.tails.push(tail); parts.tip = flame;
    // cresta de llamas
    for (let i = 0; i < 3; i++) {
      const c = new THREE.Mesh(G('crest', () => new THREE.ConeGeometry(0.09, 0.32, 6)), glowM);
      c.position.set(0, 1.25 - i * 0.05, 0.6 - i * 0.22); c.rotation.x = -0.4; body.add(c);
    }
  } else if (sp.form === 'jelly') {
    const dm = mat(bodyC, { opacity: 0.78, rough: 0.15, emissive: bodyC, ei: 0.25 });
    const dome = new THREE.Mesh(G('dome', () => new THREE.SphereGeometry(1, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.62)), dm);
    dome.scale.set(0.7, 0.65, 0.7); dome.position.y = 1.0; body.add(dome);
    const inner = new THREE.Mesh(sph, bl); inner.scale.set(0.45, 0.38, 0.45); inner.position.y = 1.05; body.add(inner);
    addEyes(body, 1.12, 0.4, 0.2, 0.13);
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * Math.PI * 2;
      const t = new THREE.Group(); t.position.set(Math.cos(a) * 0.4, 0.75, Math.sin(a) * 0.4);
      for (let k = 0; k < 4; k++) {
        const seg = new THREE.Mesh(sph, k === 3 ? glowM : dm); seg.scale.set(0.07, 0.16, 0.07); seg.position.y = -k * 0.24; t.add(seg);
      }
      body.add(t); parts.tentacles.push(t);
    }
    const spots = mat(accC, { emissive: accC, ei: 0.8 });
    for (let i = 0; i < 5; i++) {
      const s = new THREE.Mesh(sph, spots); s.scale.setScalar(0.07); const a = i * 1.3;
      s.position.set(Math.cos(a) * 0.55, 1.35 + (i % 2) * 0.1, Math.sin(a) * 0.55 - 0.1); body.add(s);
    }
  } else if (sp.form === 'mossball') {
    const b = new THREE.Mesh(G('moss', () => { const g = new THREE.IcosahedronGeometry(1, 3); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i); v.multiplyScalar(1 + Math.sin(v.x * 9) * Math.sin(v.y * 8) * Math.sin(v.z * 7) * 0.06); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; }), bm);
    b.scale.set(0.62, 0.58, 0.6); b.position.y = 0.62; body.add(b);
    const face = new THREE.Mesh(sph, bl); face.scale.set(0.4, 0.32, 0.2); face.position.set(0, 0.58, 0.44); body.add(face);
    addEyes(body, 0.68, 0.52, 0.17, 0.12);
    for (const s of [-1, 1]) {
      const leaf = new THREE.Mesh(G('leaf', () => { const g = new THREE.SphereGeometry(1, 12, 8); g.scale(0.18, 0.05, 0.45); g.translate(0, 0, 0.4); return g; }), am);
      leaf.position.set(s * 0.45, 1.0, 0); leaf.rotation.set(-0.9, s * 0.9, 0); body.add(leaf); parts.flaps.push(leaf);
    }
    const flower = new THREE.Group(); flower.position.set(0.15, 1.18, 0.05);
    for (let i = 0; i < 5; i++) { const p = new THREE.Mesh(sph, mat(accC, { emissive: accC, ei: 0.5 })); p.scale.set(0.09, 0.03, 0.13); const a = i / 5 * 6.28; p.position.set(Math.cos(a) * 0.1, 0, Math.sin(a) * 0.1); p.rotation.y = -a; flower.add(p); }
    const fc = new THREE.Mesh(sph, glowM); fc.scale.setScalar(0.06); flower.add(fc); body.add(flower);
    for (const s of [-1, 1]) { const f = new THREE.Mesh(sph, bm); f.scale.set(0.16, 0.1, 0.2); f.position.set(s * 0.28, 0.08, 0.15); body.add(f); }
  } else if (sp.form === 'shell') {
    const b = new THREE.Mesh(sph, bl); b.scale.set(0.5, 0.36, 0.62); b.position.y = 0.42; body.add(b);
    const shell = new THREE.Mesh(G('shell', () => new THREE.SphereGeometry(1, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55)), mat(bodyC, { flat: true, rough: 0.8 }));
    shell.scale.set(0.68, 0.62, 0.78); shell.position.y = 0.42; body.add(shell);
    const head = new THREE.Mesh(sph, bl); head.scale.set(0.36, 0.33, 0.36); head.position.set(0, 0.55, 0.7); body.add(head);
    addEyes(body, 0.62, 0.95, 0.15, 0.1);
    const ears = mat(bodyC);
    for (const s of [-1, 1]) { const e = new THREE.Mesh(sph, ears); e.scale.set(0.08, 0.16, 0.05); e.position.set(s * 0.2, 0.88, 0.62); e.rotation.z = s * -0.4; body.add(e); }
    for (const [x, z] of [[-0.38, 0.35], [0.38, 0.35], [-0.38, -0.35], [0.38, -0.35]]) { const l = new THREE.Mesh(sph, bl); l.scale.set(0.15, 0.17, 0.15); l.position.set(x, 0.14, z); body.add(l); }
    const sm = mat(accC, { flat: true, rough: 0.9 });
    for (let i = 0; i < 6; i++) {
      const r = new THREE.Mesh(G('pebble', () => new THREE.DodecahedronGeometry(1, 0)), sm);
      r.scale.setScalar(0.12 + (i % 3) * 0.04); const a = i * 1.05; r.position.set(Math.cos(a) * 0.35, 0.9 + (i % 2) * 0.08, Math.sin(a) * 0.4); body.add(r);
    }
    const tail = new THREE.Mesh(sph, bl); tail.scale.set(0.1, 0.1, 0.25); tail.position.set(0, 0.3, -0.72); body.add(tail);
  } else if (sp.form === 'bird') {
    const b = new THREE.Mesh(sph, bm); b.scale.set(0.55, 0.55, 0.55); b.position.y = 0.9; body.add(b);
    const be = new THREE.Mesh(sph, bl); be.scale.set(0.42, 0.42, 0.3); be.position.set(0, 0.82, 0.3); body.add(be);
    addEyes(body, 1.02, 0.43, 0.18, 0.13);
    const beak = new THREE.Mesh(G('beak', () => new THREE.ConeGeometry(0.08, 0.2, 8)), mat('#ffb84a'));
    beak.rotation.x = Math.PI / 2; beak.position.set(0, 0.9, 0.58); body.add(beak);
    for (const s of [-1, 1]) {
      const w = new THREE.Group(); w.position.set(s * 0.5, 0.95, -0.05);
      const wm = new THREE.Mesh(G('wing', () => { const g = new THREE.SphereGeometry(1, 12, 8); g.scale(0.5, 0.06, 0.3); g.translate(0.45, 0, 0); return g; }), am);
      wm.scale.x = s; w.add(wm); body.add(w); parts.flaps.push(w);
    }
    const tuft = mat(accC, { emissive: accC, ei: 0.6 });
    for (let i = 0; i < 3; i++) { const f = new THREE.Mesh(sph, tuft); f.scale.set(0.05, 0.2, 0.05); f.position.set((i - 1) * 0.08, 1.5, 0.05); f.rotation.z = (i - 1) * 0.4; body.add(f); }
    const tail = new THREE.Group(); tail.position.set(0, 0.8, -0.5); body.add(tail);
    for (let i = 0; i < 3; i++) { const f = new THREE.Mesh(sph, am); f.scale.set(0.07, 0.04, 0.35); f.position.set((i - 1) * 0.1, 0, -0.25); f.rotation.y = (i - 1) * 0.3; tail.add(f); }
    parts.tails.push(tail);
  }

  // Detalles por rareza
  if (sp.horns) {
    for (const s of [-1, 1]) {
      const h = new THREE.Mesh(G('horn', () => new THREE.ConeGeometry(0.07, 0.35, 8)), am);
      h.position.set(s * 0.2, sp.form === 'salamander' ? 1.25 : sp.form === 'mossball' ? 1.15 : 1.4, sp.form === 'salamander' ? 0.5 : 0.1); h.rotation.set(-0.3, 0, s * -0.35); body.add(h);
    }
  }
  if (sp.crown) {
    const cr = new THREE.Group();
    const cm = mat('#ffe27a', { emissive: '#ffb020', ei: 0.9, rough: 0.3 });
    for (let i = 0; i < 5; i++) { const c = new THREE.Mesh(G('crownp', () => new THREE.ConeGeometry(0.05, 0.2, 5)), cm); const a = i / 5 * 6.28; c.position.set(Math.cos(a) * 0.16, 0, Math.sin(a) * 0.16); cr.add(c); }
    cr.position.set(0, sp.form === 'jelly' ? 1.72 : sp.form === 'salamander' ? 1.28 : sp.form === 'bird' ? 1.55 : 1.3, sp.form === 'salamander' ? 0.62 : 0);
    body.add(cr); parts.crown = cr;
  }
  if (sp.crystals) {
    const cm = mat(accC, { emissive: accC, ei: 1.4, rough: 0.1, flat: true });
    for (let i = 0; i < 5; i++) {
      const c = new THREE.Mesh(G('crys', () => new THREE.OctahedronGeometry(1, 0)), cm);
      c.scale.set(0.07, 0.2 + (i % 2) * 0.08, 0.07); const a = i * 1.25;
      c.position.set(Math.cos(a) * 0.3, (sp.form === 'jelly' ? 1.45 : 1.0) + (i % 2) * 0.06, Math.sin(a) * 0.3 - 0.1); c.rotation.z = Math.cos(a) * 0.4;
      body.add(c);
    }
  }

  body.traverse(o => { if (o.isMesh) { o.castShadow = true; } });

  // Aura (sprite aditivo)
  const auraM = new THREE.SpriteMaterial({ map: glowTexture(), color: new THREE.Color(shiny ? '#ffe27a' : T.glow), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.2 });
  const aura = new THREE.Sprite(auraM); aura.scale.setScalar(3.2); aura.position.y = 0.8; root.add(aura);
  // anillo de rareza en el suelo
  const ringM = new THREE.MeshBasicMaterial({ color: RARITY[sp.rarity].color, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const ring = new THREE.Mesh(G('ring', () => new THREE.RingGeometry(0.75, 0.95, 40)), ringM); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; root.add(ring);

  const scale = [0.68, 0.95, 1.25][stage] * ({ comun: 1, raro: 1.08, epico: 1.18, legendario: 1.35, mitico: 1.5 }[sp.rarity]);
  root.scale.setScalar(scale);
  root.userData = { body, parts, aura, ring, glowM, scale };
  return root;
}

// ------------------------------------------------------------------
// Instancia de espíritu en el mundo
// ------------------------------------------------------------------
let uid = 1;
export class Spirit {
  constructor(game, speciesId, opts = {}) {
    this.game = game;
    this.id = opts.id || `s${Date.now().toString(36)}${(uid++).toString(36)}`;
    this.speciesId = speciesId; this.sp = SPECIES[speciesId];
    this.level = opts.level || 1; this.stage = opts.stage || 0; this.shiny = !!opts.shiny;
    this.friend = opts.friend || 0; this.xp = opts.xp || 0;
    this.state = opts.state || 'wild';    // wild | party | capturing | gone
    this.model = buildSpiritModel(this.sp, this.stage, this.shiny);
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3();
    this.home = opts.home ? opts.home.clone() : new THREE.Vector3();
    this.target = new THREE.Vector3(); this.wait = Math.random() * 3; this.t = Math.random() * 100;
    this.cool = 1 + Math.random(); this.flee = 0; this.captureP = 0; this.heading = Math.random() * 6.28;
    this.floaty = this.sp.form === 'jelly' || this.sp.form === 'bird';
    if (opts.pos) this.setPos(opts.pos);
    game.scene.add(this.model);
  }
  get type() { return TYPES[this.sp.type]; }
  get rarity() { return RARITY[this.sp.rarity]; }
  get name() { return this.sp.name + STAGE_NAMES[this.stage]; }
  get power() { return Math.round((6 + this.level * 2.2) * this.rarity.weight * (1 + this.stage * 0.6)); }

  setPos(p) { this.pos.copy(p); this.pos.y = Math.max(height(p.x, p.z), 0.2); this.model.position.copy(this.pos); }

  update(dt, night) {
    this.t += dt;
    const ud = this.model.userData, b = ud.body, P = ud.parts;
    const g = this.game;
    // animaciones idle
    const bob = this.floaty ? Math.sin(this.t * 2.2) * 0.18 + 0.5 : Math.abs(Math.sin(this.t * (this.vel.lengthSq() > 0.5 ? 9 : 2.5))) * (this.vel.lengthSq() > 0.5 ? 0.18 : 0.04);
    b.position.y = bob;
    b.scale.set(1 + Math.sin(this.t * 3) * 0.025, 1 - Math.sin(this.t * 3) * 0.025, 1);
    for (const f of P.flaps) f.rotation.z = Math.sin(this.t * (this.sp.form === 'bird' ? 14 : 4)) * (this.sp.form === 'bird' ? 0.6 : 0.15) * Math.sign(f.position.x || 1);
    for (const tl of P.tails) tl.rotation.y = Math.sin(this.t * 4) * 0.4;
    P.tentacles.forEach((tn, i) => { tn.rotation.x = Math.sin(this.t * 3 + i) * 0.25; tn.rotation.z = Math.cos(this.t * 2.5 + i) * 0.2; });
    if (P.crown) P.crown.rotation.y += dt * 0.8;
    // aura más fuerte de noche
    const pulse = 0.85 + Math.sin(this.t * 3) * 0.15;
    ud.aura.material.opacity = (0.12 + night * 0.75) * pulse * (this.state === 'capturing' ? 1.6 : 1);
    ud.aura.scale.setScalar((2.6 + night * 1.6) * pulse);
    ud.glowM.emissiveIntensity = 1.4 + night * 2.5;
    ud.ring.material.opacity = this.state === 'wild' && this.sp.rarity !== 'comun' ? 0.25 + night * 0.35 : 0;

    // partículas del tipo
    this.emitT = (this.emitT || 0) - dt;
    const rate = (this.state === 'party' ? 0.09 : 0.16) / (0.6 + night);
    if (this.emitT <= 0 && (!g.player || this.pos.distanceToSquared(g.player.pos) < 70 * 70)) {
      this.emitT = rate; this.emitTypeParticle();
      if (this.shiny && Math.random() < 0.5) g.particles.emit(this.pos.clone().add(new THREE.Vector3(0, 1.2 * ud.scale, 0)), { color: new THREE.Color('#ffe27a'), size: 0.25, spread: 1.4, vel: [0, 0.4, 0], life: 0.8 });
    }

    if (this.state === 'wild') this.updateWild(dt, night);
    else if (this.state === 'party') this.updateParty(dt);

    // orientación
    if (this.vel.lengthSq() > 0.05) this.heading = Math.atan2(this.vel.x, this.vel.z);
    const cur = this.model.rotation.y; let d = this.heading - cur; d = Math.atan2(Math.sin(d), Math.cos(d));
    this.model.rotation.y = cur + d * Math.min(1, dt * 8);
    this.model.position.copy(this.pos);
  }

  emitTypeParticle() {
    const g = this.game, s = this.model.userData.scale, c = new THREE.Color(this.type.glow), p = this.pos.clone();
    switch (this.sp.type) {
      case 'fuego': {
        const tip = this.model.userData.parts.tip; const wp = new THREE.Vector3(); (tip || this.model).getWorldPosition(wp);
        g.particles.emit(wp, { color: new THREE.Color(Math.random() < 0.5 ? '#ffb14a' : '#ff5a1a'), size: 0.35 * s, spread: 0.2, vel: [0, 1.6, 0], velRand: 0.6, life: 0.7 }); break;
      }
      case 'agua': g.particles.emit(p.add(new THREE.Vector3(0, 0.9 * s, 0)), { color: c, size: 0.22 * s, spread: 1.2 * s, vel: [0, 0.6, 0], life: 1.4 }); break;
      case 'planta': g.particles.emit(p.add(new THREE.Vector3(0, 1 * s, 0)), { color: new THREE.Color(Math.random() < 0.3 ? '#ffe27a' : '#b6ff7a'), size: 0.2 * s, spread: 1.4 * s, vel: [0.3, 0.3, 0], velRand: 0.5, life: 1.8 }); break;
      case 'tierra': g.particles.emit(p.add(new THREE.Vector3(0, 0.2, 0)), { color: new THREE.Color('#ffd58a'), size: 0.25 * s, spread: 1.0 * s, vel: [0, 0.5, 0], life: 1.0 }); break;
      case 'viento': {
        const a = this.t * 4; g.particles.emit(p.add(new THREE.Vector3(Math.cos(a) * 0.9 * s, 0.6 * s + Math.sin(this.t * 2) * 0.3, Math.sin(a) * 0.9 * s)), { color: c, size: 0.2 * s, spread: 0.1, vel: [-Math.sin(a) * 1.5, 0.3, Math.cos(a) * 1.5], velRand: 0.2, life: 0.8 }); break;
      }
    }
  }

  updateWild(dt, night) {
    const g = this.game, pl = g.player;
    const dPl = pl ? this.pos.distanceTo(pl.pos) : 999;
    // los raros se asustan si corres cerca
    if (pl && this.sp.rarity !== 'comun' && dPl < 9 && pl.running) this.flee = 2.5;
    this.wait -= dt;
    let speed = 1.6;
    if (this.flee > 0) {
      this.flee -= dt; speed = 6;
      this.target.copy(this.pos).add(this.pos.clone().sub(pl.pos).setY(0).normalize().multiplyScalar(6));
    } else if (this.wait <= 0) {
      this.wait = 2 + Math.random() * 5;
      const a = Math.random() * 6.28, r = Math.random() * (this.wanderR ?? 14);
      this.target.set(this.home.x + Math.cos(a) * r, 0, this.home.z + Math.sin(a) * r);
      if (height(this.target.x, this.target.z) < (this.sp.type === 'agua' ? -3 : 0.6)) this.target.copy(this.home);
    }
    if (this.state === 'wild' && g.capture && g.capture.spirit === this) { speed = this.sp.rarity === 'comun' ? 0 : 1.2; }
    const to = this.target.clone().sub(this.pos).setY(0);
    const dist = to.length();
    if (dist > 0.6 && speed > 0) this.vel.lerp(to.normalize().multiplyScalar(speed), dt * 3); else this.vel.multiplyScalar(1 - dt * 4);
    this.pos.addScaledVector(this.vel, dt);
    // los de agua flotan sobre el agua
    const h = height(this.pos.x, this.pos.z);
    this.pos.y = Math.max(h, this.sp.type === 'agua' ? 0.3 : h);
    if (this.sp.type !== 'agua' && h < 0.4) { this.pos.addScaledVector(this.vel, -dt * 2); this.target.copy(this.home); }
    g.world.collide(this.pos, 0.5);
  }

  updateParty(dt) {
    const g = this.game, pl = g.player;
    const idx = g.party.indexOf(this);
    const n = Math.max(g.party.length, 1);
    const ang = pl.facing + Math.PI + (idx - (n - 1) / 2) * 0.75;
    const dist = 3.2 + (idx % 2) * 0.6;
    const want = pl.pos.clone().add(new THREE.Vector3(Math.sin(ang) * dist, 0, Math.cos(ang) * dist));
    // combate: buscar enemigo cercano
    this.cool -= dt;
    const foe = g.enemies.nearest(this.pos, 16);
    if (foe) {
      const toFoe = foe.pos.clone().sub(this.pos).setY(0);
      if (toFoe.length() > 7) want.copy(this.pos).addScaledVector(toFoe.normalize(), 2);
      else this.heading = Math.atan2(toFoe.x, toFoe.z);
      if (this.cool <= 0) { this.cool = 1.4 + Math.random() * 0.5; g.combat.spiritShot(this, foe); }
    }
    const to = want.sub(this.pos).setY(0); const d = to.length();
    const sp = Math.min(pl.speedNow * 1.15 + 2, d * 2.5);
    if (d > 0.4) this.vel.lerp(to.normalize().multiplyScalar(sp), Math.min(1, dt * 6)); else this.vel.multiplyScalar(1 - dt * 6);
    if (d > 40) { this.setPos(pl.pos.clone().add(new THREE.Vector3(1, 0, 1))); this.vel.set(0, 0, 0); }
    this.pos.addScaledVector(this.vel, dt);
    const h = height(this.pos.x, this.pos.z);
    this.pos.y = Math.max(h, 0.2) + (this.floaty ? 0.6 : 0);
    g.world.collide(this.pos, 0.4);
  }

  dispose() { this.state = 'gone'; this.game.scene.remove(this.model); }
  toSave() { return { id: this.id, s: this.speciesId, l: this.level, st: this.stage, sh: this.shiny ? 1 : 0, f: this.friend, x: this.xp }; }
}

// ------------------------------------------------------------------
// Aparición de espíritus salvajes por zona
// ------------------------------------------------------------------
export const SPAWN_TABLE = {
  fuego:  [['pyrron', 70], ['brasita', 22], ['lumbreon', 8, 'night']],
  agua:   [['glubulo', 72], ['corallux', 28]],
  planta: [['musgoloco', 78], ['brotin', 22]],
  tierra: [['rocadillo', 82], ['cuarzon', 18, 'night']],
  viento: [['plumin', 80], ['cefiro', 20, 'night']],
};

export function rollSpecies(zone, night) {
  const list = SPAWN_TABLE[zone].filter(e => !e[2] || (e[2] === 'night' && night > 0.5));
  const tot = list.reduce((s, e) => s + e[1], 0); let r = Math.random() * tot;
  for (const e of list) { if ((r -= e[1]) <= 0) return e[0]; }
  return list[0][0];
}

export const FIXED_SPAWNS = [
  // legendarios / épicos escondidos en lugares concretos
  { species: 'silvano', place: () => PLACES.grove, night: false, note: 'claro secreto' },
  { species: 'lumbreon', place: () => PLACES.volcano.clone().add(new THREE.Vector3(10, 0, 8)), night: true, note: 'cráter' },
];
