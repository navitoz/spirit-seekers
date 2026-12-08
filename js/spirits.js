// Espíritus: datos de especies, constructor de modelos procedurales y comportamiento.
import * as THREE from 'three';
import { glowTexture, emoteTexture } from './particles.js';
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
  raiztral:  { name: 'Raíztral',  type: 'planta', rarity: 'mitico', form: 'mossball', body: '#3a7a4a', belly: '#f0e2a8', accent: '#c08cff', crown: true, horns: true, desc: 'El corazón de la Cueva Raíz, purificado. Dicen que de él nacieron todos los bosques.', noSpawn: true },
  marea:     { name: 'Marealis',  type: 'agua',   rarity: 'legendario', form: 'jelly', body: '#3a6bff', belly: '#b8f0ff', accent: '#ffffff', crown: true, crystals: true, desc: 'Señor de las mareas. Duerme en cofres antiguos.' },
};

export const STAGE_NAMES = ['', ' II', ' III'];
// Nombres de cada evolución (etapa 2 y 3)
export const EVO_NAMES = {
  pyrron: ['Pyrrolar', 'Pyrrodrako'], glubulo: ['Glubelia', 'Glubaluna'], musgoloco: ['Musgarbo', 'Musgarón'],
  rocadillo: ['Rocadón', 'Rocatitán'], plumin: ['Plumero', 'Plumbravo'], brasita: ['Brasaria', 'Brasánima'],
  corallux: ['Coralina', 'Coralmagna'], brotin: ['Brotón', 'Brotárbol'], cuarzon: ['Cuarzórax', 'Cuarzomonte'],
  cefiro: ['Cefirel', 'Cefiregio'], lumbreon: ['Lumbrax', 'Lumbragón'], silvano: ['Silvanor', 'Silvarca'], raiztral: ['Raíztralis', 'Raíztral Ancestral'], marea: ['Mareón', 'Marealis Rey'],
};
export function speciesStageName(id, stage) { return stage ? (EVO_NAMES[id]?.[stage - 1] || SPECIES[id].name + STAGE_NAMES[stage]) : SPECIES[id].name; }
// Requisitos de evolución: nivel, esencias (duplicados capturados) y corazones de amistad
export const EVO_REQ = [null, { level: 5, hearts: 1 }, { level: 12, hearts: 3 }];
export const EVO_ESS = { comun: [2, 5], raro: [2, 4], epico: [1, 3], legendario: [1, 2], mitico: [1, 1] };
export function evoNeeds(sp, stage) { const r = EVO_REQ[stage + 1]; return r ? { ...r, ess: EVO_ESS[sp.rarity][stage] } : null; }
export function xpNeed(level) { return 10 + level * 8; }
export const MAX_LEVEL = 30;

// ------------------------------------------------------------------
// Constructor de modelos
// ------------------------------------------------------------------
const geoCache = {};
const G = (k, f) => geoCache[k] || (geoCache[k] = f());

// Brillo compartido de todos los espíritus: se sube de noche desde el bucle principal.
export const SPIRIT_GLOW = { uGlow: { value: 0.12 }, uRim: { value: 0.9 } };
let RIM = new THREE.Color('#ffffff');

function mat(color, opts = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: opts.rough ?? 0.5, metalness: 0, emissive: opts.emissive ?? 0x000000, emissiveIntensity: opts.ei ?? 1, transparent: !!opts.opacity, opacity: opts.opacity ?? 1, flatShading: !!opts.flat });
  if (!opts.noGlow) {
    const rc = RIM.clone();
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uGlow = SPIRIT_GLOW.uGlow; sh.uniforms.uRim = SPIRIT_GLOW.uRim; sh.uniforms.uRimColor = { value: rc };
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uGlow; uniform float uRim; uniform vec3 uRimColor;')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          float fres = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 2.4);
          totalEmissiveRadiance += diffuseColor.rgb * uGlow + uRimColor * fres * uRim;`);
    };
    m.customProgramCacheKey = () => 'spirit-glow';
  }
  return m;
}

function addEyes(g, y, z, spread, size, pupilColor = 0x1a1a2a, parts) {
  const white = mat(0xffffff, { rough: 0.2, noGlow: true }), black = mat(pupilColor, { rough: 0.1, noGlow: true }), shine = mat(0xffffff, { emissive: 0xffffff, ei: 1.5, noGlow: true });
  const sph = G('eye', () => new THREE.SphereGeometry(1, 16, 12));
  for (const s of [-1, 1]) {
    const eye = new THREE.Group(); eye.position.set(s * spread, y, z);
    const e = new THREE.Mesh(sph, white); e.scale.set(size, size * 1.15, size * 0.7);
    const p = new THREE.Mesh(sph, black); p.scale.set(size * 0.62, size * 0.78, size * 0.45); p.position.set(0, -size * 0.05, size * 0.35);
    const h = new THREE.Mesh(sph, shine); h.scale.setScalar(size * 0.2); h.position.set(size * 0.18, size * 0.25, size * 0.65);
    eye.add(e, p, h); g.add(eye); parts && parts.eyes.push(eye);
  }
  const blush = mat(0xff7a9a, { opacity: 0.55, rough: 0.9, noGlow: true });
  for (const s of [-1, 1]) {
    const b = new THREE.Mesh(sph, blush);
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
  RIM = new THREE.Color(shiny ? '#ffe27a' : T.glow);
  const bm = mat(bodyC), bl = mat(bellyC), am = mat(accC, { emissive: accC, ei: 0.35 });
  const glowM = mat(new THREE.Color(T.glow), { emissive: new THREE.Color(T.color), ei: 2.2 });
  const parts = { flaps: [], tails: [], tentacles: [], glows: [glowM], eyes: [] };
  const sph = G('sph', () => new THREE.SphereGeometry(1, 24, 18));

  if (sp.form === 'salamander') {
    const b = new THREE.Mesh(sph, bm); b.scale.set(0.55, 0.42, 0.8); b.position.y = 0.5; body.add(b);
    const be = new THREE.Mesh(sph, bl); be.scale.set(0.44, 0.3, 0.66); be.position.set(0, 0.42, 0.06); body.add(be);
    const head = new THREE.Mesh(sph, bm); head.scale.set(0.55, 0.48, 0.5); head.position.set(0, 0.85, 0.62); body.add(head);
    addEyes(body, 0.95, 1.02, 0.22, 0.14, 0x1a1a2a, parts);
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
    addEyes(body, 1.12, 0.4, 0.2, 0.13, 0x1a1a2a, parts);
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
    const b = new THREE.Mesh(G('moss', () => { const g = new THREE.SphereGeometry(1, 40, 28); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i); v.multiplyScalar(1 + Math.sin(v.x * 9) * Math.sin(v.y * 8) * Math.sin(v.z * 7) * 0.06); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; }), bm);
    b.scale.set(0.62, 0.58, 0.6); b.position.y = 0.62; body.add(b);
    const face = new THREE.Mesh(sph, bl); face.scale.set(0.4, 0.32, 0.2); face.position.set(0, 0.58, 0.44); body.add(face);
    addEyes(body, 0.68, 0.52, 0.17, 0.12, 0x1a1a2a, parts);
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
    addEyes(body, 0.62, 0.95, 0.15, 0.1, 0x1a1a2a, parts);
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
    addEyes(body, 1.02, 0.43, 0.18, 0.13, 0x1a1a2a, parts);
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

  // Rasgos de evolución: cada etapa añade adornos y brillo
  if (stage >= 1) {
    const topY = { salamander: 1.2, jelly: 1.7, mossball: 1.25, shell: 1.0, bird: 1.5 }[sp.form];
    const em = mat(accC, { emissive: accC, ei: 0.9 });
    if (sp.form === 'salamander') {
      for (let i = 0; i < 4; i++) { const c = new THREE.Mesh(G('crest2', () => new THREE.ConeGeometry(0.1, 0.42, 8)), glowM); c.position.set(0, 1.18 - i * 0.12, 0.2 - i * 0.26); c.rotation.x = -0.7; body.add(c); }
      if (parts.tip) parts.tip.scale.setScalar(1.6);
      for (const sx of [-1, 1]) { const st = new THREE.Mesh(sph, em); st.scale.set(0.05, 0.05, 0.4); st.position.set(sx * 0.4, 0.72, -0.05); body.add(st); }
    } else if (sp.form === 'jelly') {
      for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; const o = new THREE.Mesh(sph, glowM); o.scale.setScalar(0.06); o.position.set(Math.cos(a) * 0.62, 1.05, Math.sin(a) * 0.62); body.add(o); }
      for (const t of parts.tentacles) { const seg = new THREE.Mesh(sph, glowM); seg.scale.set(0.06, 0.14, 0.06); seg.position.y = -4 * 0.24; t.add(seg); }
    } else if (sp.form === 'mossball') {
      for (let i = 0; i < 4; i++) { const leaf = new THREE.Mesh(G('leaf2', () => { const g = new THREE.SphereGeometry(1, 12, 8); g.scale(0.14, 0.04, 0.36); g.translate(0, 0, 0.32); return g; }), em); const a = i / 4 * Math.PI * 2 + 0.4; leaf.position.set(Math.cos(a) * 0.2, 1.12, Math.sin(a) * 0.2); leaf.rotation.set(-1.0, -a + Math.PI / 2, 0); body.add(leaf); }
      for (const [x, z] of [[-0.35, 0.3], [0.38, -0.2]]) { const f = new THREE.Mesh(sph, glowM); f.scale.setScalar(0.07); f.position.set(x, 0.98, z); body.add(f); }
    } else if (sp.form === 'shell') {
      const cm = mat(accC, { emissive: accC, ei: 1.2, rough: 0.15, flat: true });
      for (let i = 0; i < 7; i++) { const c = new THREE.Mesh(G('crys', () => new THREE.OctahedronGeometry(1, 0)), cm); const a = i / 7 * Math.PI * 2; c.scale.set(0.08, 0.22, 0.08); c.position.set(Math.cos(a) * 0.45, 0.78, Math.sin(a) * 0.5); c.rotation.set(Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6); body.add(c); }
    } else if (sp.form === 'bird') {
      for (let i = 0; i < 3; i++) { const f = new THREE.Mesh(sph, em); f.scale.set(0.05, 0.05, 0.55); f.position.set((i - 1) * 0.12, 0.85 + (i % 2) * 0.05, -0.85); f.rotation.x = 0.25; body.add(f); }
      for (let i = 0; i < 2; i++) { const f = new THREE.Mesh(sph, glowM); f.scale.set(0.04, 0.28, 0.04); f.position.set((i - 0.5) * 0.14, 1.62, 0.0); f.rotation.z = (i - 0.5) * 0.6; body.add(f); }
    }
    if (stage >= 2) {
      // halo de luz y orbes que giran alrededor
      const halo = new THREE.Mesh(G('halo', () => new THREE.TorusGeometry(0.32, 0.035, 8, 40)), glowM);
      halo.rotation.x = Math.PI / 2; halo.position.y = topY + 0.35; body.add(halo); parts.halo = halo;
      const orbit = new THREE.Group(); orbit.position.y = topY * 0.6;
      for (let i = 0; i < 3; i++) { const o = new THREE.Mesh(sph, glowM); o.scale.setScalar(0.09); const a = i / 3 * Math.PI * 2; o.position.set(Math.cos(a) * 0.95, Math.sin(a * 2) * 0.15, Math.sin(a) * 0.95); orbit.add(o); }
      root.add(orbit); parts.orbit = orbit;
    }
  }

  body.traverse(o => { if (o.isMesh) { o.castShadow = true; } });

  // Aura (sprite aditivo)
  const auraM = new THREE.SpriteMaterial({ map: glowTexture(), color: new THREE.Color(shiny ? '#ffe27a' : T.glow), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.2 });
  const aura = new THREE.Sprite(auraM); aura.scale.setScalar(3.2 + stage * 0.6); aura.position.y = 0.8; root.add(aura);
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
const UP = new THREE.Vector3(0, 1, 0);
const vineMat = new THREE.MeshStandardMaterial({ color: 0x5f9a3a, roughness: 0.8 });
const vineGeo = new THREE.CylinderGeometry(0.06, 0.07, 1, 6).translate(0, -0.5, 0);

export class Spirit {
  constructor(game, speciesId, opts = {}) {
    this.game = game;
    this.id = opts.id || `s${Date.now().toString(36)}${(uid++).toString(36)}`;
    this.speciesId = speciesId; this.sp = SPECIES[speciesId];
    this.level = opts.level || 1; this.stage = opts.stage || 0; this.shiny = !!opts.shiny;
    this.friend = opts.friend || 0; this.xp = opts.xp || 0;
    this.state = opts.state || 'wild';    // wild | party | reserve | gone
    this.model = buildSpiritModel(this.sp, this.stage, this.shiny);
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.vy = 0; this.yOff = 0;
    this.home = opts.home ? opts.home.clone() : new THREE.Vector3();
    this.target = new THREE.Vector3(); this.wait = Math.random() * 3; this.t = Math.random() * 100;
    this.cool = 1 + Math.random(); this.flee = 0; this.heading = Math.random() * 6.28;
    this.floaty = this.sp.form === 'jelly' || this.sp.form === 'bird';
    this.activity = 'wander'; this.actT = 0; this.blinkT = 1 + Math.random() * 3; this.emoteCd = 2 + Math.random() * 3;
    // icono sobre la cabeza
    this.emote = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false }));
    this.emote.visible = false; this.emote.renderOrder = 20; this.emote.position.y = this.sp.form === 'jelly' ? 2.3 : 2.0;
    this.model.add(this.emote); this.emoteT = 0;
    if (opts.pos) this.setPos(opts.pos);
    game.scene.add(this.model);
  }
  get type() { return TYPES[this.sp.type]; }
  get rarity() { return RARITY[this.sp.rarity]; }
  get name() { return speciesStageName(this.speciesId, this.stage); }
  get hearts() { return Math.min(5, Math.floor(this.friend / 20)); }
  get power() { return Math.round((6 + this.level * 2.2) * this.rarity.weight * (1 + this.stage * 0.6) * (1 + this.hearts * 0.05)); }
  // cambia el modelo por el de su nueva etapa (evolución)
  rebuild() {
    const old = this.model, inScene = !!old.parent;
    const em = this.emote; old.remove(em);
    this.model = buildSpiritModel(this.sp, this.stage, this.shiny);
    this.model.add(em); this.model.position.copy(old.position); this.model.rotation.copy(old.rotation);
    if (inScene) { old.parent.add(this.model); old.parent.remove(old); }
  }

  setPos(p) { this.pos.copy(p); this.pos.y = Math.max(height(p.x, p.z), 0.2); this.model.position.copy(this.pos); }

  say(kind, dur = 1.6) {
    this.emote.material.map = emoteTexture(kind); this.emote.material.needsUpdate = true;
    this.emote.visible = true; this.emoteT = dur; this.emoteDur = dur;
  }

  // ---------- Qué está haciendo en su mundo ----------
  initActivity(night) {
    const g = this.game, w = g.world, sp = this.sp, r = Math.random();
    const h = height(this.pos.x, this.pos.z);
    if (sp.form === 'jelly' && h < 0.3) return this.setActivity('float');
    if (sp.form === 'bird' && r < 0.5) return this.setActivity('fly');
    if ((sp.form === 'mossball' || sp.form === 'bird') && r < 0.75) {
      const tree = w.nearestTree(this.pos, 26);
      if (tree) return this.setActivity('hang', { tree });
    }
    if (sp.form === 'shell' && r < 0.55) return this.setActivity('buried');
    if (night > 0.5 && sp.rarity === 'comun' && Math.random() < 0.4) return this.setActivity('sleep');
    if (sp.type === 'planta' && Math.random() < 0.5) return this.setActivity('sniff');
    if (sp.form === 'salamander' && Math.random() < 0.3) return this.setActivity('buried');
    if (Math.random() < 0.18) return this.setActivity('sleep');
    return this.setActivity('wander');
  }

  setActivity(a, o = {}) {
    const prev = this.activity;
    this.activity = a; this.actT = 0; this.yOff = 0;
    if (prev === 'hang' && a !== 'hang' && this.vine) { this.game.scene.remove(this.vine); this.vine = null; }
    if (a === 'hang') {
      const t = o.tree, ang = Math.random() * 6.28, off = 1.85 * t.s;
      this.anchor = new THREE.Vector3(t.x + Math.cos(ang) * off, t.y + t.crown + 0.4, t.z + Math.sin(ang) * off);
      this.vineLen = 1.4 + Math.random() * 0.8;
      this.vine = new THREE.Mesh(vineGeo, vineMat); this.vine.castShadow = true; this.game.scene.add(this.vine);
      this.pos.set(this.anchor.x, this.anchor.y - this.vineLen, this.anchor.z); this.home.copy(this.pos).setY(0);
    }
    if (a === 'fly') { this.anchor = this.pos.clone(); this.flyR = 5 + Math.random() * 6; this.flyH = 6 + Math.random() * 6; this.flyDir = Math.random() < 0.5 ? 1 : -1; }
    if (a === 'buried') { this.yOff = -0.75 * this.model.userData.scale; }
    if (a === 'play') { this.anchor = o.center.clone(); this.phase = o.phase || 0; this.flyDir = 1; }
    if (a === 'sniff') { this.flower = this.game.world.nearestFlower(this.pos, 14); if (!this.flower) this.activity = 'wander'; }
  }

  wake(kind = 'alert') {
    if (this.activity === 'buried') { this.setActivity('pop'); this.vy = 7.5; this.yOff = -0.75 * this.model.userData.scale; this.say(kind); this.dirtBurst(); this.game.audio?.pop?.(); return; }
    if (this.activity === 'hang') { this.setActivity('fall'); this.say(kind); return; }
    if (this.activity === 'sleep' || this.activity === 'sniff' || this.activity === 'play') { this.setActivity('wander'); this.say(kind); return; }
    if (this.activity === 'fly') { this.setActivity('hover'); return; }
  }

  dirtBurst() {
    this.game.particles.burst(this.pos.clone().add(new THREE.Vector3(0, 0.3, 0)), 22, { color: new THREE.Color(this.sp.type === 'fuego' ? '#ff9a4a' : '#c9a36a'), size: 0.45, spread: 0.6, vel: [0, 4, 0], velRand: 5, grav: 12, life: 0.9 });
  }

  update(dt, night) {
    this.t += dt; this.actT += dt;
    const ud = this.model.userData, b = ud.body, P = ud.parts, g = this.game;
    const moving = this.vel.lengthSq() > 0.5;
    const act = this.state === 'wild' ? this.activity : 'party';
    // cuerpo: rebote, respiración y gestos según la actividad
    let bob;
    if (act === 'sleep') bob = 0;
    else if (act === 'fly' || act === 'hover' || this.floaty) bob = Math.sin(this.t * 2.2) * 0.18 + 0.5;
    else if (act === 'play') bob = Math.abs(Math.sin(this.t * 6 + (this.phase || 0))) * 0.55;
    else bob = Math.abs(Math.sin(this.t * (moving ? 9 : 2.5))) * (moving ? 0.18 : 0.04);
    if (act === 'hang') bob = 0;
    b.position.y = bob;
    const breathe = act === 'sleep' ? Math.sin(this.t * 1.5) * 0.05 : Math.sin(this.t * 3) * 0.025;
    b.scale.set(1 + breathe, (act === 'sleep' ? 0.86 : 1) - breathe, 1);
    if (this.castT > 0) { this.castT -= dt; const k = Math.sin(Math.max(0, 1 - this.castT / 0.6) * Math.PI); b.position.y += k * 0.9; b.scale.multiplyScalar(1 + k * 0.3); }
    b.rotation.z = act === 'hang' ? Math.sin(this.t * 1.6) * 0.12 : act === 'sleep' ? 0.25 : 0;
    b.rotation.x = act === 'sniff' && this.sniffing ? 0.35 + Math.sin(this.t * 8) * 0.05 : 0;
    const flapSpeed = this.sp.form === 'bird' ? (act === 'fly' || act === 'hover' ? 18 : 10) : 4;
    for (const f of P.flaps) f.rotation.z = Math.sin(this.t * flapSpeed) * (this.sp.form === 'bird' ? 0.7 : 0.15) * Math.sign(f.position.x || 1);
    for (const tl of P.tails) tl.rotation.y = Math.sin(this.t * (act === 'play' ? 9 : 4)) * 0.4;
    P.tentacles.forEach((tn, i) => { tn.rotation.x = Math.sin(this.t * 3 + i) * 0.25; tn.rotation.z = Math.cos(this.t * 2.5 + i) * 0.2; });
    if (P.crown) P.crown.rotation.y += dt * 0.8;
    if (P.orbit) { P.orbit.rotation.y += dt * 1.6; P.orbit.position.y = 0.9 + Math.sin(this.t * 2) * 0.1; }
    if (P.halo) P.halo.position.y += Math.sin(this.t * 2.5) * 0.002;
    // parpadeo (y ojos cerrados al dormir)
    this.blinkT -= dt; if (this.blinkT < -0.12) this.blinkT = 1.5 + Math.random() * 3.5;
    const eyeY = act === 'sleep' ? 0.12 : this.blinkT < 0 ? 0.15 : 1;
    for (const e of P.eyes) e.scale.y += (eyeY - e.scale.y) * Math.min(1, dt * 30);
    // icono
    if (this.emoteT > 0) {
      this.emoteT -= dt; const k = 1 - this.emoteT / this.emoteDur;
      const pop = Math.min(1, k * 6); this.emote.scale.setScalar(0.9 * pop * (1 + Math.sin(this.t * 6) * 0.05));
      this.emote.position.y = (this.sp.form === 'jelly' ? 2.3 : 2.0) + k * 0.4;
      this.emote.material.opacity = Math.min(1, this.emoteT * 3);
      if (this.emoteT <= 0) this.emote.visible = false;
    }
    // brillo: siempre visible de día, mucho más de noche
    const pulse = 0.85 + Math.sin(this.t * 3) * 0.15;
    ud.aura.material.opacity = (0.42 + night * 0.58) * pulse * (g.capture && g.capture.spirit === this ? 1.5 : 1) * (act === 'buried' ? 0.5 : 1);
    ud.aura.scale.setScalar((2.9 + night * 1.8) * pulse);
    ud.glowM.emissiveIntensity = 2 + night * 3;
    ud.ring.material.opacity = this.state === 'wild' && this.sp.rarity !== 'comun' ? 0.3 + night * 0.4 : 0;

    // partículas del tipo
    this.emitT = (this.emitT || 0) - dt;
    const rate = (this.state === 'party' ? 0.08 : 0.13) / (0.7 + night);
    if (this.emitT <= 0 && (!g.player || this.pos.distanceToSquared(g.player.pos) < 70 * 70)) {
      this.emitT = rate; if (act !== 'buried' || Math.random() < 0.3) this.emitTypeParticle();
      if (Math.random() < 0.35 + night * 0.4) g.particles.emit(this.pos.clone().add(new THREE.Vector3(0, (0.8 + this.yOff) * ud.scale + 0.4, 0)), { color: new THREE.Color(this.shiny ? '#ffe27a' : this.type.glow), size: 0.18 * ud.scale + 0.08, spread: 1.6 * ud.scale, vel: [0, 0.35, 0], velRand: 0.3, life: 1.4 });
    }

    if (this.state === 'wild') this.updateWild(dt, night);
    else if (this.state === 'party' && !this.evolving) this.updateParty(dt);

    // orientación
    if (this.vel.lengthSq() > 0.05) this.heading = Math.atan2(this.vel.x, this.vel.z);
    const cur = this.model.rotation.y; let d = this.heading - cur; d = Math.atan2(Math.sin(d), Math.cos(d));
    this.model.rotation.y = cur + d * Math.min(1, dt * 8);
    this.model.position.copy(this.pos); this.model.position.y += this.yOff;
    if (this.vine) {
      const top = this.pos.clone().add(new THREE.Vector3(0, 1.25 * ud.scale, 0));
      const dir = this.anchor.clone().sub(top); const len = dir.length();
      this.vine.position.copy(this.anchor); this.vine.scale.set(1, len, 1);
      this.vine.quaternion.setFromUnitVectors(UP, dir.normalize());
    }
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

  lookAt(p) { this.heading = Math.atan2(p.x - this.pos.x, p.z - this.pos.z); }

  updateWild(dt, night) {
    const g = this.game, pl = g.player;
    const dPl = pl ? this.pos.distanceTo(pl.pos) : 999;
    const held = g.capture && g.capture.spirit === this;
    const shy = this.sp.rarity !== 'comun';
    // reacciones al jugador
    if (pl && !held) {
      const loud = pl.running ? 9 : 4.5;
      if (['sleep', 'buried', 'hang'].includes(this.activity) && dPl < loud * (shy ? 1.4 : 1)) this.wake(shy ? 'alert' : 'question');
      if (shy && dPl < 9 && pl.running && this.activity === 'wander' && this.flee <= 0) { this.flee = 2.5; this.say('alert', 1.2); }
    }
    if (held && ['sleep', 'buried', 'fly', 'sniff', 'play'].includes(this.activity)) this.wake('alert');
    this.emoteCd -= dt;

    const a = this.activity;
    if (a === 'hang') {
      const sw = Math.sin(this.t * 1.3 + this.anchor.x) * 0.5;
      this.pos.set(this.anchor.x + sw, this.anchor.y - this.vineLen, this.anchor.z + Math.cos(this.t * 0.9) * 0.2);
      this.vel.set(0, 0, 0);
      if (pl && dPl < 14) this.lookAt(pl.pos);
      if (this.emoteCd <= 0 && dPl < 14) { this.emoteCd = 5 + Math.random() * 5; this.say(Math.random() < 0.5 ? 'note' : 'heart'); }
      return;
    }
    if (a === 'fall') {
      this.vy -= 22 * dt; this.pos.y += this.vy * dt;
      const gy = Math.max(height(this.pos.x, this.pos.z), 0.2);
      if (this.pos.y <= gy) { this.pos.y = gy; this.vy = 0; this.dirtBurst(); this.setActivity('wander'); if (shy) this.flee = 2.5; }
      return;
    }
    if (a === 'pop') {
      this.vy -= 22 * dt; this.pos.y += this.vy * dt; this.yOff = Math.min(0, this.yOff + dt * 3);
      const gy = Math.max(height(this.pos.x, this.pos.z), 0.2);
      if (this.pos.y <= gy && this.vy < 0) { this.pos.y = gy; this.vy = 0; this.setActivity('wander'); if (shy) this.flee = 2.5; }
      return;
    }
    if (a === 'buried') {
      this.vel.set(0, 0, 0); this.pos.y = height(this.pos.x, this.pos.z);
      this.heading += Math.sin(this.t * 0.7) * dt * 0.8;
      if (Math.random() < dt * 0.8) this.game.particles.emit(this.pos.clone().add(new THREE.Vector3(0, 0.15, 0)), { color: new THREE.Color('#c9a36a'), size: 0.3, spread: 0.8, vel: [0, 0.8, 0], grav: 2, life: 0.8 });
      return;
    }
    if (a === 'sleep') {
      this.vel.multiplyScalar(0.8);
      if (this.emoteCd <= 0) { this.emoteCd = 2.8; this.say('zzz', 2.4); }
      if (night < 0.3 && this.actT > 40 && Math.random() < dt * 0.05) this.setActivity('wander');
      return;
    }
    if (a === 'fly' || a === 'hover') {
      if (a === 'fly') {
        const ang = this.t * 0.45 * this.flyDir + (this.anchor.x % 6);
        const want = new THREE.Vector3(this.anchor.x + Math.cos(ang) * this.flyR, height(this.anchor.x, this.anchor.z) + this.flyH + Math.sin(this.t * 0.6) * 2.5, this.anchor.z + Math.sin(ang) * this.flyR);
        this.vel.copy(want).sub(this.pos).multiplyScalar(2);
        this.pos.addScaledVector(this.vel, dt);
        if (this.actT > 25 && Math.random() < dt * 0.1) this.setActivity('land');
      } else { this.vel.multiplyScalar(0.9); if (!held && this.actT > 3) this.setActivity('fly'); }
      return;
    }
    if (a === 'land') {
      const gy = Math.max(height(this.pos.x, this.pos.z), 0.2);
      this.pos.y = Math.max(gy, this.pos.y - dt * 4); this.vel.set(0, 0, 0);
      if (this.pos.y <= gy + 0.01 && this.actT > 8) this.setActivity('fly');
      return;
    }
    if (a === 'float') {
      this.wait -= dt;
      if (this.wait <= 0) { this.wait = 3 + Math.random() * 5; const an = Math.random() * 6.28; this.target.set(this.home.x + Math.cos(an) * 8, 0, this.home.z + Math.sin(an) * 8); if (height(this.target.x, this.target.z) > 0.2) this.target.copy(this.home); }
      const to = this.target.clone().sub(this.pos).setY(0);
      if (to.length() > 0.5) this.vel.lerp(to.normalize().multiplyScalar(1.2), dt * 2); else this.vel.multiplyScalar(1 - dt * 2);
      this.pos.addScaledVector(this.vel, dt);
      this.vy -= 18 * dt; this.yOff = Math.max(0, this.yOff + this.vy * dt);
      if (this.yOff <= 0 && this.vy < 0) { if (this.vy < -4) this.splash(); this.vy = 0; }
      if (this.yOff === 0 && Math.random() < dt * 0.12) this.vy = 6;
      this.pos.y = Math.max(height(this.pos.x, this.pos.z), 0.05);
      return;
    }
    if (a === 'play') {
      this.anchor.y = 0;
      const ang = this.t * 1.8 * this.flyDir + this.phase;
      const want = new THREE.Vector3(this.anchor.x + Math.cos(ang) * 2.6, 0, this.anchor.z + Math.sin(ang) * 2.6);
      this.vel.copy(want).sub(this.pos).setY(0).multiplyScalar(3);
      this.pos.addScaledVector(this.vel, dt); this.pos.y = Math.max(height(this.pos.x, this.pos.z), 0.2);
      if (Math.random() < dt * 0.15) this.flyDir *= -1;
      if (this.emoteCd <= 0) { this.emoteCd = 3 + Math.random() * 4; this.say(Math.random() < 0.6 ? 'note' : 'heart'); }
      return;
    }
    if (a === 'sniff') {
      const f = this.flower; const to = new THREE.Vector3(f.x - this.pos.x, 0, f.z - this.pos.z);
      this.sniffing = to.length() < 0.9;
      if (!this.sniffing) { this.vel.lerp(to.normalize().multiplyScalar(1.6), dt * 3); this.pos.addScaledVector(this.vel, dt); }
      else {
        this.vel.multiplyScalar(0.8); this.heading = Math.atan2(f.x - this.pos.x, f.z - this.pos.z);
        if (Math.random() < dt * 4) this.game.particles.emit(new THREE.Vector3(f.x, f.y + 0.6, f.z), { color: new THREE.Color('#ffe27a'), size: 0.2, spread: 0.3, vel: [0, 0.8, 0], life: 1 });
        if (this.emoteCd <= 0) { this.emoteCd = 4; this.say('heart'); }
        if (this.actT > 7) { this.actT = 0; this.flower = this.game.world.nearestFlower(this.pos, 10) || f; }
      }
      this.pos.y = Math.max(height(this.pos.x, this.pos.z), 0.2);
      return;
    }

    // ----- pasear -----
    this.wait -= dt;
    let speed = 1.6;
    if (this.flee > 0) {
      this.flee -= dt; speed = 6;
      this.target.copy(this.pos).add(this.pos.clone().sub(pl.pos).setY(0).normalize().multiplyScalar(6));
    } else if (this.wait <= 0) {
      this.wait = 2 + Math.random() * 5;
      const an = Math.random() * 6.28, r = Math.random() * (this.wanderR ?? 14);
      this.target.set(this.home.x + Math.cos(an) * r, 0, this.home.z + Math.sin(an) * r);
      if (height(this.target.x, this.target.z) < (this.sp.type === 'agua' ? -3 : 0.6)) this.target.copy(this.home);
      // de vez en cuando cambian de actividad
      if (this.wanderR === undefined && Math.random() < 0.12) this.initActivity(night);
    }
    if (held) speed = shy ? 1.2 : 0;
    // curiosos: los comunes se paran a mirarte
    const curious = pl && !shy && dPl < 7 && !pl.running && this.flee <= 0;
    if (curious) { speed = 0; this.lookAt(pl.pos); if (this.emoteCd <= 0) { this.emoteCd = 6 + Math.random() * 4; this.say(Math.random() < 0.35 * (pl.hero?.friendBonus || 1) ? 'heart' : 'question'); } }
    const to = this.target.clone().sub(this.pos).setY(0);
    const dist = to.length();
    if (dist > 0.6 && speed > 0) this.vel.lerp(to.normalize().multiplyScalar(speed), dt * 3); else this.vel.multiplyScalar(1 - dt * 4);
    this.pos.addScaledVector(this.vel, dt);
    const h = height(this.pos.x, this.pos.z);
    this.pos.y = Math.max(h, this.sp.type === 'agua' ? 0.3 : h);
    if (this.sp.type !== 'agua' && h < 0.4) { this.pos.addScaledVector(this.vel, -dt * 2); this.target.copy(this.home); }
    g.world.collide(this.pos, 0.5);
  }

  splash() {
    const p = this.pos.clone(); p.y = 0.1;
    this.game.particles.burst(p, 18, { color: new THREE.Color('#d8f6ff'), size: 0.35, spread: 0.5, vel: [0, 3.5, 0], velRand: 3.5, grav: 12, life: 0.7 });
  }

  updateParty(dt) {
    const g = this.game, pl = g.player;
    const idx = g.party.indexOf(this);
    const n = Math.max(g.party.length, 1);
    this.emoteCd -= dt;
    const idle = pl.idleT > 5;
    let want;
    if (idle) {
      // el jugador está quieto: juegan a su alrededor
      const ang = this.t * 1.1 + idx * (Math.PI * 2 / n);
      want = pl.pos.clone().add(new THREE.Vector3(Math.cos(ang) * 3, 0, Math.sin(ang) * 3));
      this.model.userData.body.position.y += Math.abs(Math.sin(this.t * 5 + idx)) * 0.35;
      if (this.emoteCd <= 0) { this.emoteCd = 4 + Math.random() * 5; this.say(Math.random() < 0.5 ? 'note' : 'heart'); }
    } else {
      const ang = pl.facing + Math.PI + (idx - (n - 1) / 2) * 0.75;
      const dist = 3.2 + (idx % 2) * 0.6;
      want = pl.pos.clone().add(new THREE.Vector3(Math.sin(ang) * dist, 0, Math.cos(ang) * dist));
    }
    // combate: buscar enemigo cercano
    this.cool -= dt;
    const foe = g.enemies.nearest(this.pos, 16);
    if (foe) {
      const toFoe = foe.pos.clone().sub(this.pos).setY(0);
      if (toFoe.length() > 7) want.copy(this.pos).addScaledVector(toFoe.normalize(), 2);
      if (this.cool <= 0) { this.cool = 1.4 + Math.random() * 0.5; g.combat.spiritShot(this, foe); }
    }
    const to = want.sub(this.pos).setY(0); const d = to.length();
    const sp = Math.min(pl.speedNow * 1.15 + 2, d * 2.5);
    if (d > 0.4) this.vel.lerp(to.normalize().multiplyScalar(sp), Math.min(1, dt * 6)); else this.vel.multiplyScalar(1 - dt * 6);
    if (d > 40) { this.setPos(pl.pos.clone().add(new THREE.Vector3(1, 0, 1))); this.vel.set(0, 0, 0); }
    this.pos.addScaledVector(this.vel, dt);
    if (foe && this.vel.lengthSq() < 1) this.lookAt(foe.pos);
    else if (!idle && this.vel.lengthSq() < 0.3) this.lookAt(pl.pos);
    const h = height(this.pos.x, this.pos.z);
    this.pos.y = Math.max(h, 0.2) + (this.floaty ? 0.6 : 0);
    g.world.collide(this.pos, 0.4);
  }

  dispose() { this.state = 'gone'; this.game.scene.remove(this.model); if (this.vine) { this.game.scene.remove(this.vine); this.vine = null; } }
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
