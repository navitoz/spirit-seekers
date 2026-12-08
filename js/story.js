// Parte 6 — Historia, misiones, mapa y tutorial.
// La corrupción del Rey Hongo hizo brotar un tótem corrompido en cada zona del valle.
// La Abuela Brisa guía la historia; Rufo el explorador da encargos; el mapa (M) y la brújula muestran el camino.
import * as THREE from 'three';
import { height, PLACES, colorAt, slopeAt, zoneAt } from './world.js';
import { toon, OUTLINE } from './heroes.js';
import { Spirit, SPECIES, TYPES } from './spirits.js';
import { glowTexture } from './particles.js';

const $ = (id) => document.getElementById(id);
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---------------- los cinco tótems ----------------
export const TOTEMS = [
  { id: 'forest',  zone: 'planta', place: 'forest',  name: 'Bosque Raíz',        mobs: ['hongo', 'pinchudo', 'brujo'],        elite: 'reyhongo' },
  { id: 'lake',    zone: 'agua',   place: 'lake',    name: 'Lago Espejo',        mobs: ['baba', 'sapo', 'brujo'],             elite: 'reyhongo' },
  { id: 'rocks',   zone: 'tierra', place: 'rocks',   name: 'Colinas Pétreas',    mobs: ['pinchudo', 'orco', 'duende'],        elite: 'jefeorco' },
  { id: 'volcano', zone: 'fuego',  place: 'volcano', name: 'Cumbre Ardiente',    mobs: ['diablillo', 'mascara', 'orco'],      elite: 'jefeorco' },
  { id: 'meadow',  zone: 'viento', place: 'meadow',  name: 'Pradera Susurrante', mobs: ['murcielago', 'mascara', 'duende'],   elite: 'jefeorco' },
];
const ZONE_TOTEM = Object.fromEntries(TOTEMS.map(t => [t.zone, t]));

// ---------------- misiones principales (Abuela Brisa) ----------------
export const MAIN = [
  { id: 'hablar', title: 'La guardiana del valle', desc: 'Habla con la <b>Abuela Brisa</b> en el campamento.', type: 'talk', n: 1,
    end: ['¡Ah, por fin llega alguien con un extractor de espíritus! Soy la <b>Abuela Brisa</b>, guardiana de este valle.',
      'Hace unas lunas, el <b>Rey Hongo</b> despertó en lo profundo de la Cueva Raíz… y su corrupción empezó a subir por las raíces.',
      'En cada zona ha brotado un <b>tótem corrompido</b>. Los espíritus que lo tocan se vuelven oscuros y furiosos.',
      'Si purificas los <b>cinco tótems</b> y derrotas al Rey Hongo, el valle volverá a florecer. ¿Nos ayudarás?'],
    reward: { cr: 10 } },
  { id: 'cap3', title: 'Amigos para el viaje', desc: 'Captura <b>3 espíritus</b> (apunta y mantén E).', type: 'capture', n: 3,
    start: ['Nadie viaja solo por este valle. Captura <b>3 espíritus</b>: apúntales y mantén <b>E</b>.', 'Si capturas uno repetido, se convierte en <b>esencia</b> para evolucionar al que ya tienes.'],
    end: ['¡Mira qué equipo tan bonito! Se nota que ya te quieren.'], reward: { cr: 30 } },
  { id: 'tito', title: 'Bien preparado', desc: 'Compra algo en la <b>tienda de Tito</b>.', type: 'buy', n: 1,
    start: ['Antes de enfrentarte a la corrupción, pasa por la tienda de <b>Tito</b>. Su comida cura y sus amuletos te dejan llevar más espíritus.'],
    end: ['Tito siempre tiene algo útil… aunque cobra caro, el muy pícaro.'], reward: { cr: 20, inv: { bollo: 1 } } },
  { id: 'tot1', title: 'La primera raíz', desc: 'Purifica el <b>tótem del Bosque Raíz</b>.', type: 'purify', zones: ['forest'], n: 1,
    start: ['El tótem más cercano está en el <b>Bosque Raíz</b>. Acércate y pulsa <b>F</b> para empezar el ritual.', 'Los espíritus corrompidos lo defenderán. Al vencerlos se purifican… ¡y podrás capturarlos!'],
    end: ['¿Lo sientes? El bosque respira otra vez. ¡Las flores ya están brotando!'], reward: { cr: 50 } },
  { id: 'lvl6', title: 'Crecer juntos', desc: 'Lleva a un espíritu a <b>nivel 6</b>.', type: 'level', n: 6,
    start: ['Los próximos tótems están mejor protegidos. Entrena a tu equipo: lleva a un espíritu a <b>nivel 6</b>.', 'Pelear, capturar y acariciarlos (F) les da experiencia y cariño.'],
    end: ['¡Qué fuerza! Ya están listos para lo que viene.'], reward: { cr: 30, inv: { galleta: 1 } } },
  { id: 'tot2', title: 'Agua y piedra', desc: 'Purifica los tótems del <b>Lago Espejo</b> y las <b>Colinas Pétreas</b>.', type: 'purify', zones: ['lake', 'rocks'], n: 2,
    start: ['Ahora el <b>Lago Espejo</b> y las <b>Colinas Pétreas</b>. Ahí la corrupción llamó a guardianes más grandes.', 'Abre el mapa con <b>M</b> si te pierdes.'],
    end: ['El agua vuelve a brillar y las piedras ya no lloran. Vas muy bien.'], reward: { cr: 80 } },
  { id: 'tot3', title: 'Fuego y viento', desc: 'Purifica los tótems de la <b>Cumbre Ardiente</b> y la <b>Pradera Susurrante</b>.', type: 'purify', zones: ['volcano', 'meadow'], n: 2,
    start: ['Quedan los más difíciles: la <b>Cumbre Ardiente</b> y la <b>Pradera Susurrante</b>.', 'Lleva comida y un buen equipo. El fuego no perdona.'],
    end: ['¡Los cinco tótems están limpios! Solo queda la raíz de todo…'], reward: { cr: 100 } },
  { id: 'rey', title: 'El corazón de la corrupción', desc: 'Entra a la <b>Cueva Raíz</b> y derrota al <b>Rey Hongo Corrompido</b>.', type: 'boss', n: 1,
    start: ['La <b>Cueva Raíz</b> está al norte del bosque. Allí te espera el <b>Rey Hongo Corrompido</b>.', 'Cuando sus ondas moradas recorran el suelo… ¡salta!'],
    end: ['Lo lograste. El valle entero vuelve a cantar.', 'Pero esa corrupción no nació aquí… venía de mucho más lejos. Descansa, que pronto te necesitaremos otra vez.'],
    reward: { cr: 150, inv: { pastel: 1 } } },
];

// ---------------- encargos de Rufo ----------------
const SIDE = [
  { type: 'kill', n: [6, 10], text: (n) => `Derrota <b>${n} monstruos</b>`, cr: 25 },
  { type: 'capture', n: [2, 3], text: (n) => `Captura <b>${n} espíritus</b>`, cr: 25 },
  { type: 'captureType', n: [1, 2], text: (n, t) => `Captura <b>${n}</b> espíritu${n > 1 ? 's' : ''} de <b>${TYPES[t].icon} ${TYPES[t].name}</b>`, cr: 30 },
  { type: 'corrupt', n: [2, 3], text: (n) => `Purifica <b>${n} espíritus corrompidos</b>`, cr: 35 },
  { type: 'power', n: [6, 10], text: (n) => `Usa <b>${n} poderes</b> de tus espíritus`, cr: 20 },
  { type: 'elite', n: [1, 1], text: () => 'Derrota a un <b>monstruo élite</b> (rondan de noche)', cr: 60 },
  { type: 'eat', n: [2, 2], text: (n) => `Come <b>${n} comidas</b>`, cr: 15 },
  { type: 'night', n: [1, 1], text: () => 'Captura un espíritu <b>de noche</b>', cr: 35 },
];
const SIDE_FOOD = ['baya', 'bollo', 'te', 'galleta', 'caramelo'];

// ---------------- tutorial ----------------
const TUT = [
  { text: 'Muévete con <b>W A S D</b> · mantén <b>Shift</b> para correr' },
  { text: 'Haz <b>clic</b> en el juego y mueve el <b>ratón</b> para mirar alrededor' },
  { text: 'Salta con <b>Espacio</b>' },
  { text: 'Hay espíritus cerca. <b>Apunta</b> a uno y mantén <b>E</b> hasta capturarlo' },
  { text: '¡Un monstruo! Dispárale con <b>clic izquierdo</b> (mantén para un disparo cargado)' },
  { text: 'Usa el poder de tu espíritu con la tecla <b>1</b>' },
  { text: 'Abre el <b>mapa</b> con la tecla <b>M</b>' },
  { text: 'Habla con la <b>Abuela Brisa</b> en el campamento (<b>F</b>)' },
];

// ---------------- modelos de los personajes (diseños originales) ----------------
function part(parent, geo, mat, p, s = [1, 1, 1], outline = true) {
  const m = new THREE.Mesh(geo, mat); m.position.set(...p); m.scale.set(...s); m.castShadow = true;
  if (outline) m.add(new THREE.Mesh(geo, OUTLINE)); parent.add(m); return m;
}
const flat = (c, o = {}) => new THREE.MeshBasicMaterial({ color: c, ...o });
const S = (r) => new THREE.SphereGeometry(r, 28, 20);

// Abuela Brisa: lechuza anciana con chal, gafitas redondas y bastón con cristal de viento
function buildBrisa() {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const feath = toon('#e8e2f0'), chest = toon('#fffaf2'), shawl = toon('#7a5ab0'), dark = flat('#1e1626'), white = flat('#ffffff'), beak = toon('#f2b04a'), wood = toon('#8a5a32');
  part(body, S(0.55), feath, [0, 0.62, 0], [1, 1.05, 0.92]);
  part(body, S(0.4), chest, [0, 0.55, 0.22], [1, 1.1, 0.6], false);
  for (let i = 0; i < 5; i++) part(body, new THREE.TorusGeometry(0.09, 0.012, 4, 10, Math.PI), toon('#d8d0e0'), [(i - 2) * 0.12, 0.45 + (i % 2) * 0.12, 0.44], [1, 1, 1], false).rotation.z = Math.PI;
  // chal morado con borde dorado
  const sh = part(body, new THREE.TorusGeometry(0.42, 0.12, 10, 24), shawl, [0, 0.98, 0], [1, 1, 0.8]); sh.rotation.x = Math.PI / 2;
  part(body, S(0.07), toon('#ffd36a'), [0, 0.92, 0.38], [1, 1, 0.6]);
  const head = new THREE.Group(); head.position.set(0, 1.28, 0.02); body.add(head);
  part(head, S(0.42), feath, [0, 0, 0], [1.08, 0.92, 1]);
  part(head, S(0.3), chest, [0, -0.04, 0.2], [1.25, 0.9, 0.6], false);
  for (const sx of [-1, 1]) {
    const tuft = part(head, new THREE.ConeGeometry(0.1, 0.26, 10), feath, [sx * 0.27, 0.36, -0.02]); tuft.rotation.z = -sx * 0.45;
    const e = part(head, S(0.075), dark, [sx * 0.15, 0.04, 0.36], [0.9, 1.1, 0.5], false);
    part(e, S(0.028), white, [-0.3, 0.35, 0.8], [1, 1, 1], false);
    // gafitas
    part(head, new THREE.TorusGeometry(0.11, 0.014, 6, 20), toon('#c8a050'), [sx * 0.15, 0.04, 0.4], [1, 1, 1], false);
    part(head, new THREE.CircleGeometry(0.06, 14), flat('#ffa8c8', { transparent: true, opacity: 0.55, depthWrite: false }), [sx * 0.3, -0.12, 0.31], [1.2, 0.7, 1], false).rotation.y = sx * 0.6;
  }
  part(head, new THREE.CylinderGeometry(0.008, 0.008, 0.12, 4), toon('#c8a050'), [0, 0.04, 0.42], [1, 1, 1], false).rotation.z = Math.PI / 2;
  const bk = part(head, new THREE.ConeGeometry(0.06, 0.14, 10), beak, [0, -0.1, 0.42]); bk.rotation.x = Math.PI / 2 + 0.6;
  // alas
  const arms = [];
  for (const sx of [-1, 1]) {
    const piv = new THREE.Group(); piv.position.set(sx * 0.5, 0.9, 0); body.add(piv);
    part(piv, S(0.28), feath, [sx * 0.08, -0.25, 0], [0.45, 1, 0.8]).rotation.z = sx * 0.25; arms.push(piv);
    part(body, S(0.11), beak, [sx * 0.18, 0.08, 0.1], [1.1, 0.5, 1.3]);
  }
  // bastón con cristal
  const staff = new THREE.Group(); staff.position.set(0.62, 0.1, 0.18); body.add(staff);
  part(staff, new THREE.CylinderGeometry(0.035, 0.04, 1.6, 8), wood, [0, 0.75, 0], [1, 1, 1], false);
  part(staff, new THREE.TorusGeometry(0.1, 0.03, 6, 14), wood, [0, 1.58, 0], [1, 1, 1], false);
  const gem = part(staff, new THREE.OctahedronGeometry(0.1, 0), new THREE.MeshStandardMaterial({ color: '#c8f4ff', emissive: '#7fdcff', emissiveIntensity: 2.2 }), [0, 1.58, 0], [1, 1.5, 1], false);
  root.userData = { body, head, arms, gem };
  return root;
}
// Rufo: panda rojo explorador con sombrero, mapa y catalejo
function buildRufo() {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const fur = toon('#d8642a'), cream = toon('#fff0dc'), darkF = toon('#5a2a1a'), dark = flat('#1e1626'), white = flat('#ffffff'), hatM = toon('#a8844a'), band = toon('#5a3a22');
  part(body, S(0.42), fur, [0, 0.5, 0], [1, 1, 0.9]);
  part(body, S(0.3), darkF, [0, 0.42, 0.14], [1, 1, 0.6], false);
  const head = new THREE.Group(); head.position.set(0, 1.0, 0.04); body.add(head);
  part(head, S(0.38), fur, [0, 0, 0], [1.12, 0.92, 1]);
  part(head, S(0.18), cream, [0, -0.1, 0.27], [1.3, 0.8, 0.6], false);
  part(head, S(0.045), dark, [0, -0.04, 0.37], [1.3, 0.9, 1], false);
  for (const sx of [-1, 1]) {
    part(head, S(0.12), fur, [sx * 0.3, 0.25, -0.02], [1, 1, 0.5]);
    part(head, S(0.07), cream, [sx * 0.3, 0.25, 0.03], [1, 1, 0.3], false);
    part(head, S(0.1), cream, [sx * 0.17, 0.12, 0.27], [1, 0.8, 0.5], false);
    const e = part(head, S(0.065), dark, [sx * 0.15, 0.04, 0.33], [0.9, 1.15, 0.5], false);
    part(e, S(0.025), white, [-0.3, 0.35, 0.8], [1, 1, 1], false);
  }
  // sombrero de explorador
  part(head, new THREE.CylinderGeometry(0.42, 0.42, 0.04, 24), hatM, [0, 0.3, 0], [1, 1, 1]);
  part(head, new THREE.CylinderGeometry(0.24, 0.27, 0.2, 20), hatM, [0, 0.41, 0], [1, 1, 1]);
  part(head, new THREE.CylinderGeometry(0.272, 0.272, 0.05, 20), band, [0, 0.34, 0], [1, 1, 1], false);
  // brazos, patas y cola anillada
  const arms = [];
  for (const sx of [-1, 1]) {
    const piv = new THREE.Group(); piv.position.set(sx * 0.36, 0.66, 0.04); body.add(piv);
    part(piv, new THREE.CapsuleGeometry(0.07, 0.2, 6, 10), darkF, [sx * 0.04, -0.15, 0.02]).rotation.z = sx * 0.3; arms.push(piv);
    part(body, S(0.11), darkF, [sx * 0.17, 0.07, 0.05], [1.1, 0.6, 1.3]);
  }
  const tail = new THREE.Group(); tail.position.set(0, 0.3, -0.35); body.add(tail);
  for (let i = 0; i < 5; i++) part(tail, S(0.13 - i * 0.008), i % 2 ? cream : fur, [0, 0.08 * i, -0.13 * i], [1, 1, 1.2]);
  // mapa enrollado y catalejo
  part(body, new THREE.CylinderGeometry(0.07, 0.07, 0.5, 12), toon('#f4e4b8'), [0.12, 0.62, -0.38], [1, 1, 1]).rotation.z = 1.2;
  part(arms[0], new THREE.CylinderGeometry(0.04, 0.05, 0.32, 10), toon('#c8a050'), [-0.08, -0.3, 0.12], [1, 1, 1]).rotation.x = 1.3;
  root.userData = { body, head, arms, tail };
  return root;
}
function markTexture(ch, col) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.font = 'bold 104px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.lineWidth = 14; x.strokeStyle = 'rgba(40,20,0,.9)'; x.strokeText(ch, 64, 70); x.fillStyle = col; x.fillText(ch, 64, 70);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function discTexture(inner, outer) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  const g = x.createRadialGradient(128, 128, 10, 128, 128, 128); g.addColorStop(0, inner); g.addColorStop(0.6, inner.replace(/[\d.]+\)$/, '0.5)')); g.addColorStop(1, outer);
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 40; i++) { x.strokeStyle = 'rgba(140,60,220,.25)'; x.lineWidth = 2; x.beginPath(); const a = Math.random() * 6.28; x.moveTo(128, 128); x.lineTo(128 + Math.cos(a) * (60 + Math.random() * 60), 128 + Math.sin(a) * (60 + Math.random() * 60)); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ======================================================================
export class Story {
  constructor(game) {
    this.game = game; this.t = 0; this.dlg = null; this.mapOpen = false; this.totems = []; this.ritual = null; this.npcs = {};
    this.buildUI();
    addEventListener('keydown', (e) => this.onKey(e), true);
  }
  get S() {
    const s = this.game.save;
    if (!s.story) s.story = { tut: 0, main: 0, prog: 0, ready: false, side: null, sideDone: 0, purified: {}, sideMet: false };
    return s.story;
  }
  // partida nueva: tutorial · partida vieja: directo con la Abuela Brisa
  // al salir al lobby: cerrar ventanas y cancelar el ritual
  reset() {
    const g = this.game;
    if (this.mapOpen) this.toggleMap(false);
    this.dlg = null; this.ritual = null; this.lastQ = null;
    for (const id of ['dlg', 'map', 'compass', 'tut', 'quest']) document.getElementById(id)?.classList.add('hidden');
    if (this.beam) this.beam.visible = false;
    g.uiOpen = false;
  }
  init(isNew) {
    const S = this.S, g = this.game;
    if (!isNew && S.tut === 0 && (g.party.length || g.reserve.length)) {
      S.tut = 99; setTimeout(() => g.ui.toast('📜 <b>¡Novedad!</b> La <b>Abuela Brisa</b> te espera en el campamento. Abre el mapa con <b>M</b>.', true), 4000);
    }
    if (!this.built) this.build();
    this.syncTotems(); this.renderTracker(); this.renderTut();
    this.tutStart = { pos: g.player.pos.clone(), yaw: g.player.yaw };
  }

  // ---------------- construcción del mundo de la historia ----------------
  build() {
    this.built = true; const g = this.game, cp = PLACES.camp;
    const put = (m, x, z, ry) => { m.position.set(x, height(x, z), z); m.rotation.y = ry; g.scene.add(m); g.world.addCollider?.(x, z, 0.6); return m; };
    this.npcs.brisa = { m: put(buildBrisa(), cp.x + 7.6, cp.z - 0.8, -1.45), name: 'Abuela Brisa', icon: '🦉' };
    this.npcs.rufo = { m: put(buildRufo(), cp.x - 1.5, cp.z + 7, Math.PI - 0.3), name: 'Rufo el explorador', icon: '🧭' };
    for (const n of Object.values(this.npcs)) {
      n.mark = new THREE.Sprite(new THREE.SpriteMaterial({ map: markTexture('!', '#ffd84a'), depthTest: false, transparent: true }));
      n.mark.scale.setScalar(0.8); n.mark.renderOrder = 12; g.scene.add(n.mark);
      n.pos = n.m.position.clone();
    }
    this.markTex = { '!': this.npcs.brisa.mark.material.map, '?': markTexture('?', '#bfe6ff'), '✓': markTexture('✓', '#7dff9a') };
    // tótems
    for (const T of TOTEMS) this.totems.push(this.buildTotem(T));
    // haz de luz que marca el objetivo de la misión
    const bm = new THREE.MeshBasicMaterial({ color: 0xffe07a, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 80, 16, 1, true), bm); this.beam.visible = false; g.scene.add(this.beam);
  }
  findSpot(c) {
    const W = this.game.world;
    for (let r = 0; r < 60; r += 2) for (let k = 0; k < 16; k++) {
      const a0 = k / 16 * 6.283 + r;
      const x = c.x + Math.cos(a0) * r, z = c.z + Math.sin(a0) * r, h = height(x, z);
      if (h < 1.2 || h > 40 || slopeAt(x, z) > 0.45) continue;
      // lejos de árboles, rocas y casas (las copas de los árboles son grandes)
      if ((W.colliders || []).some(c => Math.hypot(c.x - x, c.z - z) - c.r < 6.5)) continue;
      return V3(x, h, z);
    }
    return V3(c.x, height(c.x, c.z), c.z);
  }
  buildTotem(T) {
    const g = this.game, p = this.findSpot(PLACES[T.place]), G = new THREE.Group(); G.position.copy(p); g.scene.add(G);
    g.world.addCollider?.(p.x, p.z, 1.3);
    // mancha de corrupción en el suelo (se adapta al terreno)
    const R = 11, dg = new THREE.CircleGeometry(R, 48, 0, Math.PI * 2); dg.rotateX(-Math.PI / 2);
    const dp = dg.attributes.position; for (let i = 0; i < dp.count; i++) dp.setY(i, height(p.x + dp.getX(i), p.z + dp.getZ(i)) - p.y + 0.08);
    const disc = new THREE.Mesh(dg, new THREE.MeshBasicMaterial({ map: discTexture('rgba(40,10,60,.75)', 'rgba(40,10,60,0)'), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    G.add(disc);
    // raíces retorcidas
    const rootM = new THREE.MeshStandardMaterial({ color: '#3a2440', roughness: 1, emissive: '#6a2aa8', emissiveIntensity: 0.35 });
    for (let k = 0; k < 7; k++) {
      const a = k / 7 * 6.283 + 0.3, len = 3 + (k % 3) * 1.4;
      const pts = [V3(Math.cos(a) * 0.5, 2.2, Math.sin(a) * 0.5), V3(Math.cos(a) * 1.6, 1.4, Math.sin(a) * 1.6), V3(Math.cos(a) * (len - 0.8), 0.5, Math.sin(a) * (len - 0.8)), V3(Math.cos(a + 0.2) * len, -0.2, Math.sin(a + 0.2) * len)];
      for (const q of pts) q.y += height(p.x + q.x, p.z + q.z) - p.y;
      const t = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 14, 0.22 - k * 0.012, 7), rootM); t.castShadow = true; G.add(t);
    }
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.8, 2.6, 9), rootM); stem.position.y = 1.2; stem.castShadow = true; G.add(stem);
    // cristal flotante
    const crysM = new THREE.MeshStandardMaterial({ color: '#7a3ab8', emissive: '#a04aff', emissiveIntensity: 1.6, roughness: 0.2 });
    const crys = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 0), crysM); crys.scale.set(1, 1.7, 1); crys.position.y = 4; crys.castShadow = true; G.add(crys);
    const aura = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0x9a4aff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.6 }));
    aura.scale.setScalar(7); aura.position.y = 4; G.add(aura);
    // flores que aparecerán al purificar
    const fl = new THREE.InstancedMesh(new THREE.SphereGeometry(0.12, 7, 5), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: '#403020', emissiveIntensity: 0.3 }), 220);
    const dm = new THREE.Object3D(), cols = ['#ffffff', '#ffd1e3', '#fff2a8', TYPES[T.zone].glow, '#c8b6ff'].map(c => new THREE.Color(c));
    for (let i = 0; i < 220; i++) {
      const a = Math.random() * 6.283, r = 2 + Math.sqrt(Math.random()) * 12, x = Math.cos(a) * r, z = Math.sin(a) * r;
      dm.position.set(x, height(p.x + x, p.z + z) - p.y + 0.15, z); dm.scale.set(1, 0.55, 1); dm.updateMatrix(); fl.setMatrixAt(i, dm.matrix); fl.setColorAt(i, cols[i % cols.length]);
    }
    fl.visible = false; G.add(fl);
    return { T, G, pos: p, disc, rootM, crys, crysM, aura, flowers: fl, ph: Math.random() * 6 };
  }
  syncTotems() {
    for (const t of this.totems) {
      const done = !!this.S.purified[t.T.id];
      t.disc.visible = !done; t.flowers.visible = done;
      t.crysM.color.set(done ? '#bfffd8' : '#7a3ab8'); t.crysM.emissive.set(done ? '#5affa8' : '#a04aff');
      t.rootM.color.set(done ? '#5a7a3a' : '#3a2440'); t.rootM.emissive.set(done ? '#3a8a2a' : '#6a2aa8'); t.rootM.emissiveIntensity = done ? 0.15 : 0.35;
      t.aura.material.color.set(done ? 0x7affb0 : 0x9a4aff);
    }
  }
  get purifiedCount() { return Object.keys(this.S.purified).length; }
  isCorrupt(zone) { const T = ZONE_TOTEM[zone]; return T && !this.S.purified[T.id]; }

  // ---------------- interfaz ----------------
  buildUI() {
    const mk = (id, cls, html = '') => { const d = document.createElement('div'); d.id = id; d.className = cls; d.innerHTML = html; document.body.appendChild(d); return d; };
    mk('quest', 'quest hidden'); mk('compass', 'compass hidden', '<div class="strip" id="cstrip"></div><i class="mid"></i>');
    mk('tut', 'tut hidden'); mk('dlg', 'dlg hidden', '<div class="who"><span id="dlgicon"></span><b id="dlgname"></b></div><p id="dlgtxt"></p><small>F / Espacio para continuar</small>');
    mk('map', 'mapw hidden', '<div class="mapbox"><header><h2>🗺️ Mapa del Valle Verde</h2><span id="mapprog"></span><button class="x" id="mapClose">Cerrar (M)</button></header><div class="mapbody"><canvas id="mapcv" width="620" height="620"></canvas><div class="legend" id="maplegend"></div></div></div>');
    $('dlg').addEventListener('click', () => this.next());
    $('mapClose').onclick = () => this.toggleMap(false);
  }
  onKey(e) {
    if (this.dlg && e.type === 'keydown' && ['KeyF', 'Space', 'Enter', 'NumpadEnter', 'Escape'].includes(e.code)) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) this.next(); return; }
    if (this.mapOpen && ['KeyM', 'Escape', this.game.settings.keys.map].includes(e.code)) { e.preventDefault(); e.stopImmediatePropagation(); this.toggleMap(false); return; }
    if (!this.dlg && !this.mapOpen && this.S && this.S.tut < TUT.length && e.code === 'KeyK' && this.game.playing && !this.game.uiOpen && !this.game.commands?.isOpen) { this.S.tut = 99; this.renderTut(); this.game.ui.toast('Tutorial saltado. La <b>Abuela Brisa</b> te espera en el campamento.'); }
  }
  say(npc, lines, onEnd) {
    const g = this.game, n = this.npcs[npc];
    this.dlg = { n, lines: [...lines], onEnd }; g.uiOpen = true; g.input.keys.clear(); document.exitPointerLock?.();
    $('dlg').classList.remove('hidden'); this.showLine();
  }
  showLine() {
    const d = this.dlg; $('dlgicon').textContent = d.n.icon; $('dlgname').textContent = d.n.name; $('dlgtxt').innerHTML = d.lines[0];
    this.game.audio.tone(d.n === this.npcs.brisa ? 520 : 760, 0.08, 'triangle', 0.04, 120);
  }
  next() {
    const d = this.dlg; if (!d) return;
    d.lines.shift();
    if (d.lines.length) { this.showLine(); return; }
    this.dlg = null; $('dlg').classList.add('hidden'); this.game.uiOpen = false; this.game.player.camInit = false;
    d.onEnd?.();
  }

  // ---------------- misiones ----------------
  get quest() { return MAIN[this.S.main] || null; }
  progressOf(q) {
    const S = this.S, g = this.game;
    if (!q) return 0;
    if (q.type === 'purify') return q.zones.filter(z => S.purified[z]).length;
    if (q.type === 'level') return Math.min(q.n, Math.max(0, ...[...g.party, ...g.reserve].map(s => s.level)));
    if (q.type === 'boss') return (g.save.dungeon?.cleared || 0) > 0 ? 1 : 0;
    return S.prog;
  }
  checkQuest() {
    const S = this.S, q = this.quest; if (!q || S.ready || q.type === 'talk') return;
    if (this.progressOf(q) >= q.n) {
      S.ready = true; this.game.audio.levelUp?.();
      this.game.ui.toast(`✅ <b>¡Misión cumplida!</b> ${q.title} · Vuelve con la <b>Abuela Brisa</b> 🦉`, true);
      this.renderTracker(); this.game.writeSave?.();
    }
  }
  give(rw) {
    const g = this.game, inv = g.save.inv = g.save.inv || {}; let txt = '';
    if (rw.cr) { g.save.crystals += rw.cr; txt += ` +${rw.cr} ◆`; }
    for (const [k, v] of Object.entries(rw.inv || {})) { inv[k] = (inv[k] || 0) + v; txt += ` · ${({ bollo: '🍯', galleta: '🍪', pastel: '🍰', baya: '🍓', te: '🍵', caramelo: '🍬' })[k] || '🎁'}×${v}`; }
    g.audio.chest(); return txt;
  }
  talkBrisa() {
    const S = this.S, g = this.game, q = this.quest;
    if (!q) { this.say('brisa', ['El valle está en paz gracias a ti. Pronto te contaré más… algo se mueve más allá del mar. 🌊']); return; }
    if (q.type === 'talk' || S.ready) {
      const lines = [...(q.end || [])];
      this.say('brisa', lines, () => {
        const txt = this.give(q.reward || {});
        g.ui.toast(`🎁 Recompensa: <b>${q.title}</b>${txt}`, true);
        S.main++; S.prog = 0; S.ready = false;
        if (S.tut < TUT.length) S.tut = 99;
        this.renderTut();
        const nq = this.quest;
        if (nq) { setTimeout(() => { this.say('brisa', nq.start || [nq.desc]); this.checkQuest(); this.renderTracker(); }, 350); }
        else this.chapterEnd();
        this.renderTracker(); g.writeSave?.();
      });
      return;
    }
    this.say('brisa', [`${q.desc.replace(/\.$/, '')}. ¡Confío en ti!`, ...(q.type === 'purify' ? ['Los tótems corrompidos aparecen en el mapa (<b>M</b>) con un ☠.'] : [])]);
  }
  chapterEnd() {
    const g = this.game;
    g.dungeon?.titleCard?.('Capítulo 1 completo', 'El Valle Verde vuelve a florecer');
    g.audio.levelUp(); g.fx.shake(0.3);
    for (const s of g.party) g.particles.burst(s.pos.clone().add(V3(0, 1, 0)), 40, { color: new THREE.Color('#ffd36a'), size: 0.6, spread: 0.6, vel: [0, 4, 0], velRand: 3, life: 1.2 });
    setTimeout(() => g.ui.toast('🌟 <b>¡Gracias por jugar el Capítulo 1!</b> Sigue capturando, evolucionando y haciendo encargos de Rufo. Pronto: nuevos calabozos y fusiones.', true), 4200);
  }
  // encargos de Rufo
  newSide() {
    const g = this.game, opts = SIDE.slice();
    const T = SIDE[Math.floor(Math.random() * opts.length)];
    const n = T.n[0] + Math.floor(Math.random() * (T.n[1] - T.n[0] + 1));
    const ty = Object.keys(TYPES)[Math.floor(Math.random() * 5)];
    return { type: T.type, n, t: ty, prog: 0, cr: T.cr + n * 3, food: SIDE_FOOD[Math.floor(Math.random() * SIDE_FOOD.length)], idx: SIDE.indexOf(T) };
  }
  sideText(sd) { return SIDE[sd.idx].text(sd.n, sd.t); }
  talkRufo() {
    const S = this.S, g = this.game;
    const first = !S.sideMet; S.sideMet = true;
    if (S.side && S.side.prog >= S.side.n) {
      const sd = S.side, txt = this.give({ cr: sd.cr, inv: { [sd.food]: 1 } }); S.sideDone++; S.side = this.newSide();
      this.say('rufo', [`¡Encargo cumplido! Aquí tienes tu paga, socio.`, `Siguiente encargo: ${this.sideText(S.side)}.`]);
      g.ui.toast(`🧭 Encargo de Rufo completado${txt}`, true); this.renderTracker(); g.writeSave?.(); return;
    }
    if (!S.side) {
      S.side = this.newSide();
      this.say('rufo', [...(first ? ['¡Ey, hola! Soy <b>Rufo</b>, explorador. Siempre tengo encargos… y pago bien en cristales.'] : []), `Tu encargo: ${this.sideText(S.side)}. ¡Vuelve cuando lo tengas!`]);
      this.renderTracker(); g.writeSave?.(); return;
    }
    this.say('rufo', [`Sigo esperando: ${this.sideText(S.side)} (${S.side.prog}/${S.side.n}).`, 'Si se te complica, ¡pide ayuda a tus espíritus!']);
  }
  // eventos del juego
  emit(type, data) {
    const S = this.S, g = this.game; if (!g.playing) return;
    const q = this.quest;
    if (q && !S.ready && q.type === type && (type === 'capture' || type === 'buy')) { S.prog++; this.checkQuest(); }
    if (type === 'capture' && S.tut === 3) this.tutNext();
    if (type === 'kill' && S.tut === 4) this.tutNext();
    if (type === 'power' && S.tut === 5) this.tutNext();
    if (type === 'map' && S.tut === 6) this.tutNext();
    const sd = S.side;
    if (sd && sd.prog < sd.n) {
      let hit = false;
      if (sd.type === type && ['kill', 'capture', 'corrupt', 'power', 'eat'].includes(type)) hit = true;
      if (sd.type === 'captureType' && type === 'capture' && data?.sp?.type === sd.t) hit = true;
      if (sd.type === 'elite' && type === 'kill' && data?.k?.elite) hit = true;
      if (sd.type === 'night' && type === 'capture' && g.world.night > 0.5) hit = true;
      if (hit) { sd.prog++; if (sd.prog >= sd.n) g.ui.toast('🧭 <b>¡Encargo listo!</b> Vuelve con <b>Rufo</b> en el campamento.', true); this.renderTracker(); }
    }
    this.renderTracker();
  }

  // ---------------- ritual de purificación ----------------
  startRitual(t) {
    const g = this.game, T = t.T;
    if (this.ritual) return;
    const strong = this.purifiedCount >= 1;
    this.ritual = { t, wave: 1, list: [], strong };
    g.dungeon?.titleCard?.('Ritual de purificación', `Tótem del ${T.name}`, true);
    g.audio.roar?.(); g.fx.shake(0.5); g.fx.wave(t.pos, 12, 0xa04aff, 0.8);
    g.ui.toast('⚔️ <b>¡La corrupción despierta!</b> Derrota a los guardianes del tótem.', true);
    this.ritual.list = this.spawnWave(t, 1);
  }
  spawnWave(t, n) {
    const g = this.game, T = t.T, out = [], R = this.ritual;
    const list = n === 1 ? [['corrupto', 3], [T.mobs[0], 2]] : [['corrupto', 2], [T.mobs[1], 1], [T.mobs[2], 1], ...(R.strong ? [[T.elite, 1]] : [])];
    for (const [kind, c] of list) for (let i = 0; i < c; i++) {
      let p = null;
      for (let k = 0; k < 20; k++) { const a = Math.random() * 6.283, r = 6 + Math.random() * 6; const x = t.pos.x + Math.cos(a) * r, z = t.pos.z + Math.sin(a) * r; if (height(x, z) > 0.8) { p = V3(x, 0, z); break; } }
      if (!p) continue;
      const e = kind === 'corrupto' ? this.spawnCorrupt(p, T.zone) : g.enemies.spawn(kind, p);
      e.aggro = true; e.ritual = true; out.push(e);
      g.particles.burst(p.clone().setY(height(p.x, p.z) + 0.5), 24, { color: new THREE.Color('#9a4aff'), size: 0.7, spread: 0.6, vel: [0, 3, 0], velRand: 2, life: 0.8 });
    }
    return out;
  }
  spawnCorrupt(p, zone) {
    const g = this.game;
    const pool = Object.entries(SPECIES).filter(([, s]) => s.type === zone && (s.rarity === 'comun' || s.rarity === 'raro') && !s.noSpawn).map(([k]) => k);
    const e = g.dungeon.spawnCorrupt(p, pool[Math.floor(Math.random() * pool.length)] || undefined);
    e.k.dungeon = false; return e;
  }
  updateRitual(dt) {
    const R = this.ritual; if (!R) return;
    const g = this.game, pl = g.player, t = R.t;
    t.crys.rotation.y += dt * 4;
    if (Math.random() < dt * 20) g.particles.emit(t.pos.clone().add(V3((Math.random() - 0.5) * 6, 0.5, (Math.random() - 0.5) * 6)), { color: new THREE.Color('#a04aff'), size: 0.5, spread: 0.3, vel: [0, 3, 0], velRand: 1, life: 1 });
    if (pl.pos.distanceTo(t.pos) > 45 || pl.dead) {
      g.ui.toast('El ritual se interrumpió… vuelve al tótem y pulsa <b>F</b> para intentarlo otra vez.', true);
      for (const e of R.list) if (e.state !== 'dead') e.remove = true;
      this.ritual = null; return;
    }
    const alive = R.list.some(e => e.state !== 'dead' && !e.remove);
    if (alive) return;
    if (R.wave === 1) { R.wave = 2; R.list = this.spawnWave(t, 2); g.ui.toast('¡Llegan más guardianes!' + (R.strong ? ' ¡Cuidado con el élite!' : '')); g.audio.roar?.(); return; }
    this.purifyTotem(t); this.ritual = null;
  }
  purifyTotem(t) {
    const g = this.game, S = this.S, T = t.T;
    S.purified[T.id] = true; this.syncTotems();
    g.slowMo = 0.7; g.fx.shake(0.6); g.fx.wave(t.pos, 16, 0x7affb0, 1.2); g.audio.levelUp(); g.audio.chest();
    g.dungeon?.flash?.('#c8ffd8');
    for (let i = 0; i < 5; i++) setTimeout(() => g.particles.burst(t.pos.clone().add(V3(0, 3, 0)), 50, { color: new THREE.Color(i % 2 ? '#7affb0' : '#fff4c0'), size: 0.7, spread: 2, vel: [0, 4, 0], velRand: 6, life: 1.4 }), i * 180);
    const cr = 25 + this.purifiedCount * 5; g.save.crystals += cr;
    for (const s of g.party) g.gainXp(s, 40);
    g.dungeon?.titleCard?.(`${T.name} purificado`, `${this.purifiedCount} / 5 tótems · el valle florece`);
    g.ui.toast(`🌸 <b>¡Tótem purificado!</b> ${T.name} vuelve a florecer · +${cr} ◆ · +40 XP al equipo`, true);
    this.checkQuest(); this.renderTracker(); g.writeSave?.();
  }
  purifySpirit(e) {
    const g = this.game, id = e.corrupt; if (!id) return;
    const p = e.pos.clone();
    g.particles.burst(p.clone().add(V3(0, 1, 0)), 50, { color: new THREE.Color('#fff4c0'), size: 0.6, spread: 0.6, vel: [0, 3, 0], velRand: 3, life: 1.1 });
    g.fx.wave(p, 3, 0xfff0a0, 0.6); g.audio.capture();
    const s = new Spirit(g, id, { pos: p, home: p, level: 2 + g.dangerLevel + Math.floor(Math.random() * 4), shiny: Math.random() < 1 / 40 });
    g.wild.push(s);
    g.ui.toast(`✨ ¡Purificaste a <b>${esc(SPECIES[id].name)}</b>! Ahora puedes capturarlo (<b>E</b>).`);
    this.emit('corrupt');
  }

  // ---------------- tutorial ----------------
  tutNext() { const S = this.S; if (S.tut >= TUT.length) return; S.tut++; this.game.audio.tone(880, 0.12, 'sine', 0.06, 300); this.game.audio.tone(1320, 0.15, 'sine', 0.05, 0, 0.1); this.onTutStep(); this.renderTut(); }
  onTutStep() {
    const S = this.S, g = this.game, pl = g.player;
    if (S.tut === 3 && (g.party.length || g.reserve.length)) { this.tutNext(); return; }
    if (S.tut === 4) { const f = V3(Math.sin(pl.facing), 0, Math.cos(pl.facing)); const e = g.enemies.spawn('hongo', pl.pos.clone().addScaledVector(f, 9)); e.aggro = true; e.k = { ...e.k, dungeon: true }; this.tutFoe = e; }
    if (S.tut === 5 && !g.party.length) { this.tutNext(); return; }
  }
  updateTut() {
    const S = this.S, g = this.game, pl = g.player; if (S.tut >= TUT.length || !this.tutStart) return;
    if (S.tut === 0 && pl.pos.distanceTo(this.tutStart.pos) > 6) this.tutNext();
    else if (S.tut === 1 && Math.abs(pl.yaw - this.tutStart.yaw) > 1.2) this.tutNext();
    else if (S.tut === 1) { /* esperando */ }
    else if (S.tut === 2 && !pl.onGround && pl.vy > 2) this.tutNext();
    else if (S.tut === 3 && (g.party.length || g.reserve.length)) this.tutNext();
    else if (S.tut === 4 && this.tutFoe && (this.tutFoe.state === 'dead' || this.tutFoe.remove)) { this.tutFoe = null; this.tutNext(); }
    else if (S.tut === 4 && !this.tutFoe) this.onTutStep();
    else if (S.tut === 7 && S.main > 0) this.tutNext();
  }
  renderTut() {
    const S = this.S, el = $('tut'); if (!el) return;
    if (S.tut >= TUT.length || !this.game.playing) { el.classList.add('hidden'); return; }
    el.classList.remove('hidden');
    const dots = TUT.map((_, i) => `<i class="${i < S.tut ? 'done' : i === S.tut ? 'cur' : ''}"></i>`).join('');
    el.innerHTML = `<div class="th">🎓 Tutorial <span>${S.tut + 1}/${TUT.length}</span></div><p>${TUT[S.tut].text}</p><div class="dots">${dots}</div><small>Pulsa <b>K</b> para saltar el tutorial</small>`;
  }

  // ---------------- marcador de misión, brújula y seguimiento ----------------
  target() {
    const S = this.S, q = this.quest, g = this.game;
    if (S.tut < TUT.length && S.tut < 7) return null;
    if (this.ritual) return { pos: this.ritual.t.pos, label: 'Tótem' };
    if (!q || S.ready || q.type === 'talk') return { pos: this.npcs.brisa.pos, label: 'Abuela Brisa' };
    if (q.type === 'buy') return { pos: g.shop.stallPos, label: 'Tito' };
    if (q.type === 'purify') {
      let best = null, bd = 1e9;
      for (const t of this.totems) if (q.zones.includes(t.T.id) && !S.purified[t.T.id]) { const d = t.pos.distanceTo(g.player.pos); if (d < bd) { bd = d; best = t; } }
      if (best) return { pos: best.pos, label: 'Tótem · ' + best.T.name };
    }
    if (q.type === 'boss') return { pos: PLACES.dungeon, label: 'Cueva Raíz' };
    if (S.side && S.side.prog >= S.side.n) return { pos: this.npcs.rufo.pos, label: 'Rufo' };
    return null;
  }
  renderTracker() {
    const el = $('quest'), S = this.S, g = this.game; if (!el || !g.playing) return;
    const q = this.quest;
    let h = '';
    if (q) {
      const pr = this.progressOf(q);
      h += `<div class="qh">📜 ${q.title}</div><div class="qd">${S.ready ? '✅ Vuelve con la <b>Abuela Brisa</b>' : q.desc}</div>`;
      if (q.n > 1 && !S.ready) h += `<div class="qbar"><i style="width:${Math.min(100, pr / q.n * 100)}%"></i><span>${pr}/${q.n}</span></div>`;
    } else h += '<div class="qh">🌟 Capítulo 1 completo</div><div class="qd">Explora, captura y ayuda a Rufo.</div>';
    if (S.side) h += `<div class="qs">🧭 ${S.side.prog >= S.side.n ? '✅ Vuelve con <b>Rufo</b>' : this.sideText(S.side) + ` <em>${S.side.prog}/${S.side.n}</em>`}</div>`;
    else if (S.main > 0) h += '<div class="qs">🧭 <b>Rufo</b> tiene encargos en el campamento</div>';
    h += `<div class="qp">🌸 Valle purificado: <b>${this.purifiedCount}/5</b> · Mapa <b>M</b></div>`;
    if (h !== this.lastQ) { el.innerHTML = h; this.lastQ = h; }
  }
  updateCompass() {
    const g = this.game, el = $('compass'), strip = $('cstrip');
    const hide = !g.playing || g.cinematic || g.dungeon?.active || g.commands?.gardenOn;
    el.classList.toggle('hidden', !!hide); if (hide) return;
    const dir = new THREE.Vector3(); g.camera.getWorldDirection(dir); const head = Math.atan2(dir.x, dir.z);
    const W = 360, marks = [];
    const add = (ang, html, cls = '') => { let r = ang - head; r = Math.atan2(Math.sin(r), Math.cos(r)); let deg = r * 180 / Math.PI; if (Math.abs(deg) > 95) { if (cls !== 'goal') return; html = deg > 0 ? '◀ ' + html : html + ' ▶'; deg = Math.sign(deg) * 80; } marks.push(`<span class="cm ${cls}" style="left:${W / 2 - deg / 95 * (W / 2)}px">${html}</span>`); };
    add(Math.PI, 'N', 'card'); add(0, 'S', 'card'); add(Math.PI / 2, 'E', 'card'); add(-Math.PI / 2, 'O', 'card');
    const pl = g.player.pos, bear = (p) => Math.atan2(p.x - pl.x, p.z - pl.z);
    add(bear(PLACES.camp), '⛺');
    const tg = this.target();
    if (tg) { const d = Math.round(Math.hypot(tg.pos.x - pl.x, tg.pos.z - pl.z)); add(bear(tg.pos), `⭐<em>${d} m</em>`, 'goal'); }
    for (const t of this.totems) if (!this.S.purified[t.T.id] && t.pos.distanceTo(pl) < 120) add(bear(t.pos), '☠', 'bad');
    strip.innerHTML = marks.join('');
    // haz de luz sobre el objetivo
    if (tg && Math.hypot(tg.pos.x - pl.x, tg.pos.z - pl.z) > 14) { this.beam.visible = true; this.beam.position.set(tg.pos.x, height(tg.pos.x, tg.pos.z) + 40, tg.pos.z); this.beam.material.opacity = 0.16 + Math.sin(this.t * 3) * 0.05; }
    else this.beam.visible = false;
  }

  // ---------------- mapa ----------------
  toggleMap(force) {
    const g = this.game, open = force ?? !this.mapOpen;
    if (open && (g.uiOpen || g.cinematic || g.dungeon?.active || g.commands?.gardenOn)) { if (g.dungeon?.active || g.commands?.gardenOn) g.ui.toast('El mapa solo funciona en el valle 🗺️'); return; }
    this.mapOpen = open; $('map').classList.toggle('hidden', !open); g.uiOpen = open;
    if (open) { g.input.keys.clear(); document.exitPointerLock?.(); this.drawMap(); this.emit('map'); g.audio.tone(660, 0.1, 'triangle', 0.05, 200); }
  }
  // ---------------- mapa ilustrado ----------------
  // el terreno se calcula poco a poco (sin tirones) y luego se pinta una vez en alta resolución
  mapBaseStep(budget = 6) {
    const G = 256, EXT = 185;
    if (!this.mapGen) this.mapGen = { G, EXT, row: 0, H: new Float32Array((G + 1) * (G + 1)), C: new Uint8ClampedArray(G * G * 4) };
    const M = this.mapGen, c = new THREE.Color(), t0 = performance.now();
    while (M.row <= G && performance.now() - t0 < budget) {
      const j = M.row, wz = -EXT + j / G * 2 * EXT;
      for (let i = 0; i <= G; i++) M.H[j * (G + 1) + i] = height(-EXT + i / G * 2 * EXT, wz);
      if (j < G) for (let i = 0; i < G; i++) {
        const wx = -EXT + (i + 0.5) / G * 2 * EXT, wzc = -EXT + (j + 0.5) / G * 2 * EXT, o = (j * G + i) * 4;
        colorAt(wx, wzc, c); M.C[o] = c.r * 255; M.C[o + 1] = c.g * 255; M.C[o + 2] = c.b * 255; M.C[o + 3] = 255;
      }
      M.row++;
    }
    if (M.row > G && !this.mapBase) this.paintMapBase();
    return !!this.mapBase;
  }
  paintMapBase() {
    const { G, EXT, H, C } = this.mapGen, W = 1280, k = W / (2 * EXT), g = this.game;
    const hAt = (i, j) => H[Math.max(0, Math.min(G, j)) * (G + 1) + Math.max(0, Math.min(G, i))];
    const rnd = (n) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
    // 1) color + relieve con luz del noroeste, a baja resolución y suavizado
    const lo = document.createElement('canvas'); lo.width = lo.height = G; const lx = lo.getContext('2d'), img = lx.createImageData(G, G);
    for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
      const h = (hAt(i, j) + hAt(i + 1, j) + hAt(i, j + 1) + hAt(i + 1, j + 1)) / 4, o = (j * G + i) * 4;
      if (h < 0.15) {
        const d = Math.min(1, Math.max(0, -h / 9)), e = d * d * (3 - 2 * d);
        img.data[o] = 96 - e * 62; img.data[o + 1] = 190 - e * 92; img.data[o + 2] = 214 - e * 46; img.data[o + 3] = 255; continue;
      }
      const dx = hAt(i + 1, j) - hAt(i - 1, j), dz = hAt(i, j + 1) - hAt(i, j - 1);
      const sh = Math.max(0.62, Math.min(1.3, 1 - (dx + dz) * 0.11 + h * 0.004));
      const P = [236, 222, 190];   // tono de pergamino para que parezca pintado
      for (let q = 0; q < 3; q++) img.data[o + q] = Math.min(255, (C[o + q] * 0.86 + P[q] * 0.14) * sh);
      img.data[o + 3] = 255;
    }
    lx.putImageData(img, 0, 0);
    const cv = document.createElement('canvas'); cv.width = cv.height = W; const x = cv.getContext('2d');
    x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(lo, 0, 0, W, W);
    // 2) líneas de nivel nítidas (marching squares): costa, ecos en el mar y curvas del relieve
    const contour = (level) => {
      const P2 = new Path2D(), s = W / G;
      for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
        const a = hAt(i, j) - level, b = hAt(i + 1, j) - level, c2 = hAt(i + 1, j + 1) - level, d = hAt(i, j + 1) - level;
        const idx = (a > 0 ? 8 : 0) | (b > 0 ? 4 : 0) | (c2 > 0 ? 2 : 0) | (d > 0 ? 1 : 0);
        if (idx === 0 || idx === 15) continue;
        const T = [(i + a / (a - b)) * s, j * s], Rr = [(i + 1) * s, (j + b / (b - c2)) * s], B = [(i + d / (d - c2)) * s, (j + 1) * s], L = [i * s, (j + a / (a - d)) * s];
        const seg = (p, q) => { P2.moveTo(p[0], p[1]); P2.lineTo(q[0], q[1]); };
        switch (idx) {
          case 1: case 14: seg(L, B); break; case 2: case 13: seg(B, Rr); break; case 3: case 12: seg(L, Rr); break;
          case 4: case 11: seg(T, Rr); break; case 6: case 9: seg(T, B); break; case 7: case 8: seg(L, T); break;
          case 5: seg(L, T); seg(B, Rr); break; case 10: seg(T, Rr); seg(L, B); break;
        }
      }
      return P2;
    };
    x.lineCap = x.lineJoin = 'round';
    for (const [lv, w, col] of [[-3.2, 1.2, 'rgba(220,245,255,.22)'], [-1.4, 1.6, 'rgba(230,250,255,.38)']]) { x.strokeStyle = col; x.lineWidth = w; x.stroke(contour(lv)); }
    const coast = contour(0.15);
    x.strokeStyle = 'rgba(255,250,230,.85)'; x.lineWidth = 5; x.stroke(coast);
    x.strokeStyle = 'rgba(90,70,45,.75)'; x.lineWidth = 1.6; x.stroke(coast);
    for (let lv = 8; lv < 60; lv += 8) { x.strokeStyle = `rgba(70,50,30,${lv % 16 ? 0.12 : 0.2})`; x.lineWidth = lv % 16 ? 0.8 : 1.2; x.stroke(contour(lv)); }
    const toP = (wx, wz) => [(wx + EXT) * k, (wz + EXT) * k];
    // 3) olitas en el mar abierto
    x.strokeStyle = 'rgba(225,245,255,.45)'; x.lineWidth = 1.6;
    for (let n = 0, c3 = 0; n < 900 && c3 < 70; n++) {
      const wx = (rnd(n) - 0.5) * 2 * EXT, wz = (rnd(n + 500) - 0.5) * 2 * EXT, h = height(wx, wz);
      if (h > -5) continue; c3++;
      const [px, py] = toP(wx, wz), r = 5 + rnd(n + 9) * 4;
      x.beginPath(); x.arc(px - r, py, r, Math.PI * 1.15, Math.PI * 1.9); x.arc(px + r * 0.9, py, r, Math.PI * 1.1, Math.PI * 1.85); x.stroke();
    }
    // 4) caminos de tierra
    const PATHS2 = [[[18, 52], [12, 30], [6, 0], [2, -40], [-2, -80], [0, -112]], [[18, 52], [-8, 60], [-30, 58], [-44, 54]], [[18, 52], [42, 66], [62, 80], [76, 88]], [[12, 30], [40, 10], [62, -22], [82, -48]], [[6, 0], [-28, -24], [-56, -50], [-78, -68]]];
    const curve = (pts) => { x.beginPath(); let [px, py] = toP(...pts[0]); x.moveTo(px, py); for (let n = 1; n < pts.length - 1; n++) { const [ax, ay] = toP(...pts[n]), [bx, by] = toP(...pts[n + 1]); x.quadraticCurveTo(ax, ay, (ax + bx) / 2, (ay + by) / 2); } const [ex, ey] = toP(...pts[pts.length - 1]); x.lineTo(ex, ey); };
    for (const pts of PATHS2) { curve(pts); x.strokeStyle = 'rgba(240,222,180,.9)'; x.lineWidth = 7; x.stroke(); }
    for (const pts of PATHS2) { curve(pts); x.strokeStyle = 'rgba(120,82,45,.8)'; x.lineWidth = 1.8; x.setLineDash([7, 6]); x.stroke(); }
    x.setLineDash([]);
    // 5) cráter del volcán
    { const [vx, vy] = toP(PLACES.volcano.x, PLACES.volcano.z), gr = x.createRadialGradient(vx, vy, 2, vx, vy, 34); gr.addColorStop(0, 'rgba(255,230,120,.95)'); gr.addColorStop(0.35, 'rgba(255,110,40,.8)'); gr.addColorStop(1, 'rgba(120,30,10,0)'); x.fillStyle = gr; x.beginPath(); x.arc(vx, vy, 34, 0, 6.3); x.fill(); }
    // 6) árboles dibujados (de atrás hacia delante)
    const pal = { planta: ['#3f8a3f', '#4d9a45', '#5aa64c'], viento: ['#78b84e', '#8cc65a'], agua: ['#4f9c58', '#5fae62'], tierra: ['#3e7a55', '#4c8a5c'], fuego: ['#6b6b3a'] };
    const trees = [...(g.world.treeSpots || [])].sort((a, b2) => a.z - b2.z);
    for (const [n, t] of trees.entries()) {
      const [px, py] = toP(t.x, t.z), cols = pal[t.zn] || pal.planta, col = cols[n % cols.length];
      if (t.kind === 'pine') {
        const h = 4 + t.s * 4, w = h * 0.55;
        x.fillStyle = 'rgba(30,40,20,.35)'; x.beginPath(); x.ellipse(px + 1.5, py + 1, w * 0.7, w * 0.35, 0, 0, 6.3); x.fill();
        x.fillStyle = '#2d6b45'; x.beginPath(); x.moveTo(px, py - h); x.lineTo(px + w, py + 1); x.lineTo(px - w, py + 1); x.closePath(); x.fill();
        x.fillStyle = 'rgba(255,255,255,.14)'; x.beginPath(); x.moveTo(px, py - h); x.lineTo(px, py + 1); x.lineTo(px - w, py + 1); x.closePath(); x.fill();
      } else {
        const r = 2.4 + t.s * 2.2;
        x.fillStyle = 'rgba(30,40,20,.35)'; x.beginPath(); x.arc(px + 1.6, py + 1.6, r, 0, 6.3); x.fill();
        x.fillStyle = col; x.beginPath(); x.arc(px, py, r, 0, 6.3); x.fill();
        x.fillStyle = 'rgba(255,255,220,.28)'; x.beginPath(); x.arc(px - r * 0.35, py - r * 0.35, r * 0.45, 0, 6.3); x.fill();
      }
    }
    // 7) nombres de las zonas, estilo mapa antiguo
    const names = [['forest', 'Bosque Raíz'], ['lake', 'Lago Espejo'], ['rocks', 'Colinas Pétreas'], ['volcano', 'Cumbre Ardiente'], ['meadow', 'Pradera Susurrante']];
    x.textAlign = 'center'; x.textBaseline = 'middle';
    for (const [id, nm] of names) {
      const [px, py] = toP(PLACES[id].x, PLACES[id].z - 26);
      x.font = 'italic 700 34px Georgia, "Times New Roman", serif';
      x.lineWidth = 7; x.strokeStyle = 'rgba(255,246,222,.92)'; x.strokeText(nm, px, py);
      x.fillStyle = '#4a2c12'; x.fillText(nm, px, py);
    }
    // 8) textura de papel y viñeta
    const pn = document.createElement('canvas'); pn.width = pn.height = 160; const nx = pn.getContext('2d'), ni = nx.createImageData(160, 160);
    for (let n = 0; n < 160 * 160; n++) { const v = 200 + rnd(n * 1.37) * 55; ni.data.set([v, v * 0.95, v * 0.85, 255], n * 4); }
    nx.putImageData(ni, 0, 0);
    x.globalCompositeOperation = 'multiply'; x.globalAlpha = 0.18; x.fillStyle = x.createPattern(pn, 'repeat'); x.fillRect(0, 0, W, W);
    x.globalAlpha = 1;
    const vg = x.createRadialGradient(W / 2, W / 2, W * 0.36, W / 2, W / 2, W * 0.75); vg.addColorStop(0, 'rgba(255,255,255,1)'); vg.addColorStop(1, 'rgba(150,110,70,1)');
    x.fillStyle = vg; x.fillRect(0, 0, W, W); x.globalCompositeOperation = 'source-over';
    // 9) rosa de los vientos
    const cx = W - 84, cy = W - 96;
    x.save(); x.translate(cx, cy);
    x.fillStyle = 'rgba(255,248,228,.7)'; x.beginPath(); x.arc(0, 0, 56, 0, 6.3); x.fill();
    x.strokeStyle = 'rgba(90,60,30,.7)'; x.lineWidth = 2; x.beginPath(); x.arc(0, 0, 56, 0, 6.3); x.stroke(); x.beginPath(); x.arc(0, 0, 44, 0, 6.3); x.stroke();
    for (let q = 0; q < 8; q++) {
      const big = q % 2 === 0, L = big ? 50 : 30, w = big ? 9 : 6; x.save(); x.rotate(q * Math.PI / 4);
      x.fillStyle = q === 0 ? '#c0392b' : '#7a5230'; x.beginPath(); x.moveTo(0, -L); x.lineTo(w, 0); x.lineTo(0, 0); x.closePath(); x.fill();
      x.fillStyle = q === 0 ? '#e8705f' : '#c9a37a'; x.beginPath(); x.moveTo(0, -L); x.lineTo(-w, 0); x.lineTo(0, 0); x.closePath(); x.fill(); x.restore();
    }
    x.fillStyle = '#5a3a1a'; x.font = 'bold 20px Georgia, serif'; x.fillText('N', 0, -70); x.restore();
    this.mapBase = cv;
  }

  // iconos dibujados a mano para el mapa y la leyenda
  mapIcon(x, kind, px, py, s = 1, on) {
    x.save(); x.translate(px, py); x.scale(s, s);
    const badge = (fill, ring) => {
      x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = 6; x.shadowOffsetY = 2;
      x.fillStyle = fill; x.beginPath(); x.arc(0, 0, 13, 0, 6.3); x.fill();
      x.shadowColor = 'transparent'; x.lineWidth = 2.5; x.strokeStyle = ring; x.stroke();
    };
    if (kind === 'camp') {
      badge('#fff4dc', '#b5651d');
      x.fillStyle = '#d2452f'; x.beginPath(); x.moveTo(0, -8); x.lineTo(8, 6); x.lineTo(-8, 6); x.closePath(); x.fill();
      x.fillStyle = '#7a1f12'; x.beginPath(); x.moveTo(0, -1); x.lineTo(2.8, 6); x.lineTo(-2.8, 6); x.closePath(); x.fill();
    } else if (kind === 'cave') {
      badge('#e9dfcf', on ? '#3fbf6a' : '#8e44ad');
      x.fillStyle = '#8a7a66'; x.beginPath(); x.moveTo(-10, 7); x.quadraticCurveTo(-9, -9, 0, -9); x.quadraticCurveTo(9, -9, 10, 7); x.closePath(); x.fill();
      x.fillStyle = '#1d1426'; x.beginPath(); x.moveTo(-5, 7); x.quadraticCurveTo(-5, -3, 0, -3); x.quadraticCurveTo(5, -3, 5, 7); x.closePath(); x.fill();
    } else if (kind === 'totem') {
      badge(on ? '#eafff0' : '#efe6f7', on ? '#3fbf6a' : '#8e44ad');
      if (on) { for (let q = 0; q < 5; q++) { x.fillStyle = '#ff8fc0'; x.beginPath(); x.ellipse(Math.cos(q * 1.2566) * 4.5, Math.sin(q * 1.2566) * 4.5, 4, 2.6, q * 1.2566, 0, 6.3); x.fill(); } x.fillStyle = '#ffd84a'; x.beginPath(); x.arc(0, 0, 2.6, 0, 6.3); x.fill(); }
      else { x.fillStyle = '#7d3cb5'; x.beginPath(); x.moveTo(0, -10); x.lineTo(6, -1); x.lineTo(0, 9); x.lineTo(-6, -1); x.closePath(); x.fill(); x.fillStyle = '#c59bff'; x.beginPath(); x.moveTo(0, -10); x.lineTo(-6, -1); x.lineTo(0, 1); x.closePath(); x.fill(); }
    } else if (kind === 'brisa') {
      badge('#f3e2c4', '#8a6238');
      x.fillStyle = '#c9a77c'; x.beginPath(); x.arc(0, 1, 9, 0, 6.3); x.fill();
      x.fillStyle = '#c9a77c'; x.beginPath(); x.moveTo(-8, -4); x.lineTo(-6, -11); x.lineTo(-2, -6); x.fill(); x.beginPath(); x.moveTo(8, -4); x.lineTo(6, -11); x.lineTo(2, -6); x.fill();
      x.fillStyle = '#fff'; x.beginPath(); x.arc(-3.6, -0.5, 3.4, 0, 6.3); x.arc(3.6, -0.5, 3.4, 0, 6.3); x.fill();
      x.fillStyle = '#222'; x.beginPath(); x.arc(-3.6, -0.5, 1.5, 0, 6.3); x.arc(3.6, -0.5, 1.5, 0, 6.3); x.fill();
      x.fillStyle = '#f0a030'; x.beginPath(); x.moveTo(-1.5, 2.5); x.lineTo(1.5, 2.5); x.lineTo(0, 5); x.fill();
    } else if (kind === 'rufo') {
      badge('#fbe3cf', '#c0552a');
      x.fillStyle = '#d9622b'; x.beginPath(); x.arc(-6.5, -6, 3.6, 0, 6.3); x.arc(6.5, -6, 3.6, 0, 6.3); x.fill();
      x.beginPath(); x.arc(0, 1, 9, 0, 6.3); x.fill();
      x.fillStyle = '#fff'; x.beginPath(); x.ellipse(0, 4, 5.5, 4, 0, 0, 6.3); x.fill();
      x.fillStyle = '#222'; x.beginPath(); x.arc(-3.5, -0.5, 1.4, 0, 6.3); x.arc(3.5, -0.5, 1.4, 0, 6.3); x.arc(0, 2.6, 1.3, 0, 6.3); x.fill();
    } else if (kind === 'chest') {
      x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = 4; x.shadowOffsetY = 1.5;
      x.fillStyle = '#9a6034'; x.fillRect(-7, -3, 14, 9); x.shadowColor = 'transparent';
      x.fillStyle = '#b8743f'; x.beginPath(); x.moveTo(-7, -3); x.quadraticCurveTo(0, -10, 7, -3); x.closePath(); x.fill();
      x.fillStyle = '#ffd34a'; x.fillRect(-1.6, -3, 3.2, 4.5); x.fillRect(-7, -3.5, 14, 1.4);
    } else if (kind === 'player') {
      x.fillStyle = '#ffffff'; x.strokeStyle = '#1d3a6e'; x.lineWidth = 2.2;
      x.beginPath(); x.moveTo(12, 0); x.lineTo(-8, -8); x.lineTo(-3.5, 0); x.lineTo(-8, 8); x.closePath(); x.fill(); x.stroke();
    }
    x.restore();
  }

  drawMap() {
    const cv = $('mapcv'), g = this.game, S = this.S, N = 620, EXT = 185;
    if (!this.mapBase) { while (!this.mapBaseStep(50)) { /* terminar de calcular el terreno */ } }
    const dpr = Math.min(2, window.devicePixelRatio || 1), px2 = Math.round(N * dpr);
    if (cv.width !== px2) { cv.width = cv.height = px2; }
    const x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0);
    x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
    const toPx = (wx, wz) => [(wx + EXT) / (2 * EXT) * N, (wz + EXT) / (2 * EXT) * N];
    x.drawImage(this.mapBase, 0, 0, N, N);
    const t = this.t;
    // corrupción (niebla morada que se mueve) o zona purificada (brillo verde)
    for (const tt of this.totems) {
      const [px, pz] = toPx(tt.pos.x, tt.pos.z), done = S.purified[tt.T.id];
      const R = done ? 46 : 54 + Math.sin(t * 1.5 + px) * 3, gr = x.createRadialGradient(px, pz, 4, px, pz, R);
      if (done) { gr.addColorStop(0, 'rgba(160,255,190,.5)'); gr.addColorStop(1, 'rgba(160,255,190,0)'); }
      else { gr.addColorStop(0, 'rgba(90,20,140,.55)'); gr.addColorStop(0.7, 'rgba(70,15,110,.3)'); gr.addColorStop(1, 'rgba(60,10,90,0)'); }
      x.fillStyle = gr; x.beginPath(); x.arc(px, pz, R, 0, 6.3); x.fill();
      if (!done) { x.strokeStyle = 'rgba(160,90,220,.55)'; x.lineWidth = 1.5; x.setLineDash([4, 5]); x.lineDashOffset = -t * 8; x.beginPath(); x.arc(px, pz, 36, 0, 6.3); x.stroke(); x.setLineDash([]); }
    }
    const tg = this.target(), pl = g.player, [ppx, ppz] = toPx(pl.pos.x, pl.pos.z);
    // ruta punteada hasta el objetivo
    if (tg) {
      const [tx, tz] = toPx(tg.pos.x, tg.pos.z);
      if (Math.hypot(tx - ppx, tz - ppz) > 20) { x.strokeStyle = 'rgba(255,216,74,.95)'; x.lineWidth = 2.5; x.setLineDash([2, 7]); x.lineCap = 'round'; x.lineDashOffset = -t * 14; x.beginPath(); x.moveTo(ppx, ppz); x.lineTo(tx, tz); x.stroke(); x.setLineDash([]); }
    }
    // iconos
    for (const ch of g.chests || []) if (!ch.opened) { const [px, pz] = toPx(ch.group.position.x, ch.group.position.z); this.mapIcon(x, 'chest', px, pz, 0.9); }
    const cp = toPx(PLACES.camp.x, PLACES.camp.z), dp = toPx(PLACES.dungeon.x, PLACES.dungeon.z);
    this.mapIcon(x, 'cave', dp[0], dp[1], 1.05, !!g.save.dungeon?.cleared);
    for (const tt of this.totems) { const [px, pz] = toPx(tt.pos.x, tt.pos.z); this.mapIcon(x, 'totem', px, pz, 1, !!S.purified[tt.T.id]); }
    this.mapIcon(x, 'brisa', cp[0] + 17, cp[1] - 13, 0.72);
    this.mapIcon(x, 'rufo', cp[0] - 17, cp[1] + 13, 0.72);
    this.mapIcon(x, 'camp', cp[0], cp[1], 1.1);
    if (tg) {
      const [tx, tz] = toPx(tg.pos.x, tg.pos.z), r = 19 + Math.sin(t * 4) * 2.5;
      x.strokeStyle = '#ffd84a'; x.lineWidth = 3; x.shadowColor = 'rgba(255,200,60,.9)'; x.shadowBlur = 10;
      x.beginPath(); x.arc(tx, tz, r, 0, 6.3); x.stroke(); x.shadowBlur = 0; x.shadowColor = 'transparent';
    }
    // jugador: cono de visión + flecha con brillo
    const dir = new THREE.Vector3(); g.camera.getWorldDirection(dir); const a = Math.atan2(dir.z, dir.x);
    const cone = x.createRadialGradient(ppx, ppz, 4, ppx, ppz, 60); cone.addColorStop(0, 'rgba(255,255,255,.55)'); cone.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = cone; x.beginPath(); x.moveTo(ppx, ppz); x.arc(ppx, ppz, 60, a - 0.5, a + 0.5); x.closePath(); x.fill();
    const pr = 10 + (Math.sin(t * 3) * 0.5 + 0.5) * 6; x.strokeStyle = `rgba(127,240,255,${0.9 - (pr - 10) / 8})`; x.lineWidth = 2; x.beginPath(); x.arc(ppx, ppz, pr, 0, 6.3); x.stroke();
    x.save(); x.translate(ppx, ppz); x.rotate(a); x.shadowColor = 'rgba(0,0,0,.5)'; x.shadowBlur = 5; this.mapIcon(x, 'player', 0, 0, 1); x.restore();
    $('mapprog').innerHTML = `🌸 Valle purificado: <b>${this.purifiedCount}/5</b>`;
    // leyenda (con los mismos iconos dibujados)
    if (!this.legendIcons) {
      this.legendIcons = {};
      for (const [k2, on] of [['camp'], ['brisa'], ['rufo'], ['cave'], ['totem', false, 'totemC'], ['totem', true, 'totemP'], ['chest'], ['player']].map(v => [v[0], v[1], v[2] || v[0]])) {
        const c = document.createElement('canvas'); c.width = c.height = 56; const cx = c.getContext('2d'); cx.scale(2, 2);
        this.mapIcon(cx, k2, 14, 14, k2 === 'player' ? 0.9 : 0.95, on); this.legendIcons[on === undefined ? k2 : (on ? 'totemP' : 'totemC')] = c.toDataURL();
      }
    }
    const I = (k2) => `<img class="mi" src="${this.legendIcons[k2]}" alt="">`;
    const q = this.quest;
    let lg = `<h3>📜 Misión</h3><p>${q ? `<b>${q.title}</b><br>${S.ready ? '✅ Vuelve con la Abuela Brisa' : q.desc}` : 'Capítulo 1 completo 🌟'}</p>`;
    if (tg) lg += `<p class="gl">⭐ Objetivo: <b>${tg.label}</b></p>`;
    lg += '<h3>Tótems</h3><ul>' + this.totems.map(tt => `<li class="${S.purified[tt.T.id] ? 'ok' : ''}">${I(S.purified[tt.T.id] ? 'totemP' : 'totemC')} ${tt.T.name}</li>`).join('') + '</ul>';
    lg += `<h3>Leyenda</h3><ul class="lg"><li>${I('player')} Tú</li><li>${I('camp')} Campamento</li><li>${I('brisa')} Abuela Brisa</li><li>${I('rufo')} Rufo</li><li>${I('cave')} Cueva Raíz</li><li>${I('chest')} Cofre</li></ul>`;
    if (lg !== this.lastLegend) { $('maplegend').innerHTML = lg; this.lastLegend = lg; }
  }

  // ---------------- interacción ----------------
  prompt() {
    const g = this.game, pl = g.player; if (!pl || g.dungeon?.active || g.commands?.gardenOn) return null;
    for (const [id, n] of Object.entries(this.npcs)) if (pl.pos.distanceTo(n.pos) < 3.6) return `Pulsa <b>F</b> para hablar con <b>${id === 'brisa' ? 'la Abuela Brisa' : 'Rufo'}</b> ${n.icon}`;
    for (const t of this.totems) if (!this.S.purified[t.T.id] && !this.ritual && pl.pos.distanceTo(t.pos) < 7.5) return `Pulsa <b>F</b> para empezar el <b>ritual de purificación</b> ☠️→🌸`;
    return null;
  }
  interact() {
    const g = this.game, pl = g.player; if (!pl || g.cinematic || g.dungeon?.active || g.commands?.gardenOn) return false;
    if (pl.pos.distanceTo(this.npcs.brisa.pos) < 3.6) { this.talkBrisa(); return true; }
    if (pl.pos.distanceTo(this.npcs.rufo.pos) < 3.6) { if (this.S.main === 0) { this.say('rufo', ['¡Hola! Primero ve a saludar a la <b>Abuela Brisa</b>, que te está esperando. Luego vuelve conmigo 😉']); return true; } this.talkRufo(); return true; }
    for (const t of this.totems) if (!this.S.purified[t.T.id] && !this.ritual && pl.pos.distanceTo(t.pos) < 7.5) {
      if (!g.party.length) { g.ui.toast('Necesitas al menos <b>un espíritu</b> para el ritual.'); g.audio.fail(); return true; }
      this.startRitual(t); return true;
    }
    return false;
  }

  // ---------------- cada frame ----------------
  update(dt) {
    const g = this.game; if (!g.playing || !this.built) return;
    this.t += dt; const pl = g.player, S = this.S;
    // personajes: respiran, miran al jugador y muestran ! o ?
    for (const [id, n] of Object.entries(this.npcs)) {
      const U = n.m.userData, d = pl.pos.distanceTo(n.pos);
      U.body.position.y = Math.abs(Math.sin(this.t * 2 + (id === 'rufo' ? 1 : 0))) * 0.03;
      const lp = n.m.worldToLocal(pl.pos.clone().setY(pl.pos.y + 1));
      U.head.rotation.y += ((d < 12 ? THREE.MathUtils.clamp(Math.atan2(lp.x, lp.z), -0.9, 0.9) : 0) - U.head.rotation.y) * Math.min(1, dt * 4);
      U.head.rotation.z = Math.sin(this.t * 1.2 + (id === 'rufo' ? 2 : 0)) * 0.06;
      U.arms[0].rotation.z = d < 6 && !this.dlg ? -2.3 + Math.sin(this.t * 9) * 0.4 : Math.sin(this.t * 1.5) * 0.05;
      if (U.tail) U.tail.rotation.y = Math.sin(this.t * 3) * 0.3;
      if (U.gem) { U.gem.rotation.y += dt * 2; U.gem.material.emissiveIntensity = 1.8 + Math.sin(this.t * 4) * 0.4 + g.world.night * 2; }
      let mk = null;
      if (id === 'brisa') { const q = this.quest; if (S.main > 0 || S.tut >= 7) mk = !q ? null : (S.ready || q.type === 'talk') ? '!' : '?'; }
      else if (S.main > 0) mk = !S.side ? '!' : S.side.prog >= S.side.n ? '✓' : '?';
      n.mark.visible = !!mk && !g.dungeon?.active && !g.commands?.gardenOn;
      if (mk) { n.mark.material.map = this.markTex[mk]; n.mark.position.copy(n.pos).add(V3(0, (id === 'brisa' ? 2.5 : 2.2) + Math.sin(this.t * 3) * 0.1, 0)); }
    }
    // tótems
    for (const t of this.totems) {
      const done = S.purified[t.T.id];
      t.crys.rotation.y += dt * (done ? 0.6 : 1.4); t.crys.position.y = 4 + Math.sin(this.t * 1.6 + t.ph) * 0.25;
      t.aura.material.opacity = 0.45 + Math.sin(this.t * 2 + t.ph) * 0.15;
      if (!done && pl.pos.distanceTo(t.pos) < 70 && Math.random() < dt * 6) g.particles.emit(t.pos.clone().add(V3((Math.random() - 0.5) * 16, 0.3, (Math.random() - 0.5) * 16)), { color: new THREE.Color('#8a3aff'), size: 0.45, spread: 0.2, vel: [0, 1.4, 0], velRand: 0.4, life: 1.6 });
      if (done && pl.pos.distanceTo(t.pos) < 50 && Math.random() < dt * 3) g.particles.emit(t.pos.clone().add(V3((Math.random() - 0.5) * 18, 0.4, (Math.random() - 0.5) * 18)), { color: new THREE.Color('#fff7b0'), size: 0.3, spread: 0.2, vel: [0, 0.8, 0], velRand: 0.3, life: 2 });
    }
    this.updateRitual(dt);
    // espíritus corrompidos vencidos en el valle: se purifican
    if (!g.dungeon?.active) for (const e of g.enemies.list) if (e.corrupt && e.state === 'dead' && !e._pur) { e._pur = true; this.purifySpirit(e); }
    this.updateTut();
    this.slowT = (this.slowT || 0) - dt;
    if (this.slowT <= 0) { this.slowT = 0.5; this.checkQuest(); this.renderTracker(); $('quest').classList.toggle('hidden', !!g.commands?.gardenOn || S.tut < TUT.length && S.tut < 7); }
    this.updateCompass();
    if (this.mapOpen) { this.mapT = (this.mapT || 0) - dt; if (this.mapT <= 0) { this.mapT = 1 / 30; this.drawMap(); } }
    else if (!this.mapBase && g.playing && !g.cinematic && !g.dungeon?.active && !g.commands?.gardenOn) this.mapBaseStep(3);
  }
}
