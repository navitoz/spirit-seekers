// /13.07.24 — un rincón secreto con cerezos en flor, atardecer y la persona que quieres.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { height, setHeightOverride } from './world.js';
import { leafTex, texturize } from './textures.js';
import { rng, smooth, lerp } from './noise.js';
import { buildAnimeHero, updateAnimeHero } from './heroes.js';
import { MAX_LEVEL } from './spirits.js';

export const SAKURA_C = new THREE.Vector3(0, 0, -1000);
const C = SAKURA_C, DURATION = 30, SUNSET = 0.737;
const BENCH = new THREE.Vector3(C.x - 25, 0, C.z + 1);   // mirando al oeste, hacia el sol
const SIT_Y = 0.12;

function islandR(a) { return 39 + Math.sin(a * 3) * 3.5 + Math.cos(a * 5 + 1) * 2; }
function sakH(x, z) {
  const dx = x - C.x, dz = z - C.z, d = Math.hypot(dx, dz);
  if (d > 90) return null;
  const a = Math.atan2(dz, dx), r = islandR(a);
  const n = Math.sin(dx * 0.13) * Math.cos(dz * 0.11) * 0.25 + Math.sin(dx * 0.05 + dz * 0.07) * 0.35;
  const hill = Math.exp(-((dx - 13) ** 2 + dz * dz) / 180) * 2.4;
  const top = 0.95 + n + hill;
  return lerp(top, -5, smooth(r - 7, r + 4, d));
}

function heartTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  x.translate(32, 34); x.scale(1.6, 1.6);
  x.beginPath(); x.moveTo(0, 10); x.bezierCurveTo(-18, -2, -10, -16, 0, -7); x.bezierCurveTo(10, -16, 18, -2, 0, 10); x.closePath();
  const g = x.createRadialGradient(-3, -4, 1, 0, 0, 16); g.addColorStop(0, '#fff0f6'); g.addColorStop(0.45, '#ff8fbf'); g.addColorStop(1, '#ff4f93');
  x.fillStyle = g; x.shadowColor = '#ff9ccc'; x.shadowBlur = 6; x.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class SakuraWorld {
  constructor(game) { this.game = game; this.active = false; this.timer = 0; this.group = null; this.hearts = []; }

  // ---------------- construcción (una sola vez) ----------------
  build() {
    const G = new THREE.Group(); this.group = G;
    const R = rng(1307);
    // suelo de la isla
    {
      const g = new THREE.PlaneGeometry(120, 120, 160, 160); g.rotateX(-Math.PI / 2);
      const p = g.attributes.position, col = new Float32Array(p.count * 3);
      const grass = new THREE.Color('#8ccf6e'), grass2 = new THREE.Color('#b5df7a'), petal = new THREE.Color('#ffc6dc'), sand = new THREE.Color('#f2dfb4'), wet = new THREE.Color('#8a8f7a'), c = new THREE.Color();
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i) + C.x, z = p.getZ(i) + C.z, h = sakH(x, z) ?? -6; p.setY(i, h);
        const dx = x - C.x, dz = z - C.z, d = Math.hypot(dx, dz);
        const pk = smooth(0.25, 0.75, Math.sin(x * 0.31) * Math.cos(z * 0.27) * 0.5 + Math.sin(x * 0.11 + z * 0.17) * 0.5);
        c.copy(grass).lerp(grass2, 0.5 + Math.sin(x * 0.07 - z * 0.05) * 0.5).lerp(petal, pk * 0.7 * smooth(30, 10, d));
        c.lerp(sand, smooth(0.75, 0.25, h)); c.lerp(wet, smooth(-0.1, -1.2, h));
        col.set([c.r, c.g, c.b], i * 3);
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
      const m = texturize(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), 'moss');
      const ground = new THREE.Mesh(g, m); ground.position.set(C.x, 0, C.z); ground.receiveShadow = true; G.add(ground);
      // espuma de la orilla
      const fg = new THREE.RingGeometry(0.96, 1.04, 128, 1); fg.rotateX(-Math.PI / 2);
      const fp = fg.attributes.position; for (let i = 0; i < fp.count; i++) { const x = fp.getX(i), z = fp.getZ(i), a = Math.atan2(z, x), r = Math.hypot(x, z) * (islandR(a) + 1.2); fp.setXYZ(i, Math.cos(a) * r, 0.04, Math.sin(a) * r); }
      this.foam = new THREE.Mesh(fg, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45, depthWrite: false }));
      this.foam.position.set(C.x, 0, C.z); G.add(this.foam);
    }
    const ground = (x, z) => sakH(x, z) ?? 0;

    // ---------------- cerezos ----------------
    const trees = [];
    const ring = [[-24, -9, 1.15], [-24, 11, 1.1], [-14, -19, 1], [-12, 17, 1.05], [0, -26, 0.95], [2, 25, 1], [13, 0, 1.75], [16, -20, 0.95], [18, 19, 1], [27, -8, 0.9], [27, 9, 0.9], [-3, -9, 0.8], [-4, 8, 0.75], [6, -13, 0.7], [7, 13, 0.7]];
    for (const [x, z, s] of ring) trees.push({ x: C.x + x + (R() - 0.5) * 2, z: C.z + z + (R() - 0.5) * 2, s });
    const seg = (a, b, r0, r1) => {
      const len = a.distanceTo(b), g = new THREE.CylinderGeometry(r1, r0, len, 9, 2);
      g.translate(0, len / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize())); g.translate(a.x, a.y, a.z);
      return g;
    };
    const trunks = [], blobs = [], cardP = [], cardN = [], cardU = [], cardC = [], cardI = [];
    const pinks = ['#ffb3cf', '#ffc9dd', '#ffd9e8', '#ff9fc3', '#fff0f5'].map(c => new THREE.Color(c));
    const v = new THREE.Vector3(), t1 = new THREE.Vector3(), t2 = new THREE.Vector3();
    const addCards = (cx, cy, cz, rad, count, size) => {
      for (let k = 0; k < count; k++) {
        const u = R() * 2 - 1, a = R() * 6.283, q = Math.sqrt(1 - u * u);
        const nn = new THREE.Vector3(q * Math.cos(a), u * 0.75, q * Math.sin(a)).normalize();
        const rr = rad * (0.75 + R() * 0.35);
        v.set(cx + nn.x * rr, cy + nn.y * rr * 0.8, cz + nn.z * rr);
        const fn = nn.clone().add(new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(0.9)).normalize();
        t1.set(0, 1, 0).cross(fn); if (t1.lengthSq() < 0.01) t1.set(1, 0, 0); t1.normalize(); t2.copy(fn).cross(t1).normalize();
        const rot = R() * 6.283, cs = Math.cos(rot), sn = Math.sin(rot);
        const ax = t1.clone().multiplyScalar(cs).addScaledVector(t2, sn), ay = t1.clone().multiplyScalar(-sn).addScaledVector(t2, cs);
        const sz = size * (0.75 + R() * 0.5) * 0.5;
        const col = pinks[Math.floor(R() * pinks.length)].clone().multiplyScalar(0.8 + smooth(cy - rad, cy + rad, v.y) * 0.3);
        const base = cardP.length / 3;
        for (const [sx, sy, uu, vv] of [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, 1, 0, 1]]) {
          cardP.push(v.x + (ax.x * sx + ay.x * sy) * sz, v.y + (ax.y * sx + ay.y * sy) * sz, v.z + (ax.z * sx + ay.z * sy) * sz);
          cardN.push(nn.x, Math.max(nn.y, 0.2), nn.z); cardU.push(uu, vv); cardC.push(col.r, col.g, col.b);
        }
        cardI.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
    };
    for (const T of trees) {
      const s = T.s, y0 = ground(T.x, T.z) - 0.2, lean = R() * 6.28;
      const base = new THREE.Vector3(T.x, y0, T.z);
      const mid = base.clone().add(new THREE.Vector3(Math.cos(lean) * 0.6 * s, 1.9 * s, Math.sin(lean) * 0.6 * s));
      const top = mid.clone().add(new THREE.Vector3(-Math.cos(lean) * 0.4 * s, 1.4 * s, -Math.sin(lean) * 0.4 * s));
      trunks.push(seg(base, mid, 0.42 * s, 0.3 * s), seg(mid, top, 0.3 * s, 0.2 * s));
      const nb = 4 + Math.floor(R() * 2);
      for (let b = 0; b < nb; b++) {
        const a = lean + b / nb * 6.283 + R() * 0.6, from = b % 2 ? mid : top;
        const len = (1.8 + R() * 1.2) * s, end = from.clone().add(new THREE.Vector3(Math.cos(a) * len, (0.9 + R() * 0.9) * s, Math.sin(a) * len));
        trunks.push(seg(from, end, 0.2 * s, 0.08 * s));
        const rad = (1.4 + R() * 0.7) * s;
        const ico = new THREE.IcosahedronGeometry(rad * 0.85, 2); ico.scale(1, 0.72, 1); ico.translate(end.x, end.y + rad * 0.25, end.z); blobs.push(ico);
        addCards(end.x, end.y + rad * 0.25, end.z, rad, Math.round(70 * s * s), 1.05 * s);
      }
      const rad = 2.1 * s; const ico = new THREE.IcosahedronGeometry(rad * 0.85, 2); ico.scale(1, 0.7, 1); ico.translate(top.x, top.y + rad * 0.5, top.z); blobs.push(ico);
      addCards(top.x, top.y + rad * 0.5, top.z, rad, Math.round(110 * s * s), 1.15 * s);
      this.game.world.addCollider?.(T.x, T.z, 0.6 * s);
    }
    const trunkM = texturize(new THREE.MeshStandardMaterial({ color: '#5e3d3a', roughness: 1 }), 'bark');
    const trunkMesh = new THREE.Mesh(mergeGeometries(trunks), trunkM); trunkMesh.castShadow = true; G.add(trunkMesh);
    const blobM = new THREE.MeshStandardMaterial({ color: '#f7a8c8', roughness: 0.9, emissive: '#ff9cc4', emissiveIntensity: 0.28 });
    const blobMesh = new THREE.Mesh(mergeGeometries(blobs), blobM); blobMesh.castShadow = true; G.add(blobMesh);
    const cg = new THREE.BufferGeometry();
    cg.setAttribute('position', new THREE.Float32BufferAttribute(cardP, 3)); cg.setAttribute('normal', new THREE.Float32BufferAttribute(cardN, 3));
    cg.setAttribute('uv', new THREE.Float32BufferAttribute(cardU, 2)); cg.setAttribute('color', new THREE.Float32BufferAttribute(cardC, 3)); cg.setIndex(cardI);
    const cardM = new THREE.MeshStandardMaterial({ map: leafTex('round'), vertexColors: true, roughness: 0.8, alphaTest: 0.45, side: THREE.DoubleSide });
    cardM.onBeforeCompile = (sh) => {
      // las hojas verdes de la textura se vuelven pétalos claros
      sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        diffuseColor.rgb = vec3(dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11))) * 1.9 * vColor;`)
        .replace('#include <color_fragment>', '')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * 0.18;`);
    };
    cardM.customProgramCacheKey = () => 'sakura-cards';
    const cards = new THREE.Mesh(cg, cardM); cards.castShadow = true; G.add(cards);
    this.trees = trees;

    // ---------------- flores, hierba y pétalos en el suelo ----------------
    const dummy = new THREE.Object3D();
    const scatter = (geo, mat, n, test, place, colors) => {
      const im = new THREE.InstancedMesh(geo, mat, n); let k = 0;
      for (let i = 0; i < n * 8 && k < n; i++) {
        const a = R() * 6.283, r = Math.sqrt(R()) * 40, x = C.x + Math.cos(a) * r, z = C.z + Math.sin(a) * r, h = ground(x, z);
        if (!test(x, z, h)) continue;
        dummy.position.set(x, h, z); dummy.rotation.set(0, R() * 6.28, 0); dummy.scale.setScalar(1); place(dummy, R);
        dummy.updateMatrix(); im.setMatrixAt(k, dummy.matrix);
        if (colors) im.setColorAt(k, colors[Math.floor(R() * colors.length)]);
        k++;
      }
      im.count = k; im.receiveShadow = true; G.add(im); return im;
    };
    const tuft = new THREE.ConeGeometry(0.06, 0.38, 4); tuft.translate(0, 0.17, 0);
    const tufts = mergeGeometries([0, 1, 2, 3].map(i => { const g = tuft.clone(); g.rotateZ((i - 1.5) * 0.25); g.translate((i - 1.5) * 0.06, 0, (i % 2) * 0.05); return g; }));
    scatter(tufts, new THREE.MeshStandardMaterial({ color: '#7cc65e', roughness: 1 }), 1800, (x, z, h) => h > 0.5, (d, r) => d.scale.setScalar(0.7 + r() * 0.7));
    const flower = mergeGeometries([new THREE.CylinderGeometry(0.012, 0.015, 0.22, 4).translate(0, 0.11, 0), new THREE.SphereGeometry(0.075, 8, 6).scale(1, 0.45, 1).translate(0, 0.23, 0)].map(g => g.toNonIndexed()));
    const fcols = ['#ffffff', '#ffd1e3', '#ff9ec4', '#fff2a8', '#d9c8ff', '#ffb27a'].map(c => new THREE.Color(c));
    scatter(flower, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, emissive: '#402030', emissiveIntensity: 0.25 }), 1400, (x, z, h) => h > 0.55, (d, r) => d.scale.setScalar(0.8 + r() * 0.9), fcols);
    const petalG = new THREE.CircleGeometry(0.07, 5); petalG.rotateX(-Math.PI / 2); petalG.translate(0, 0.03, 0);
    const petalM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, side: THREE.DoubleSide });
    scatter(petalG, petalM, 2600, (x, z, h) => h > 0.3, (d, r) => { d.scale.set(1, 1, 0.6 + r() * 0.5); d.rotation.x = (r() - 0.5) * 0.4; }, pinks);

    // ---------------- banca, camino y faroles ----------------
    const wood = texturize(new THREE.MeshStandardMaterial({ color: '#a8754e', roughness: 0.9 }), 'wood');
    const iron = new THREE.MeshStandardMaterial({ color: '#3a3340', roughness: 0.6, metalness: 0.4 });
    const bench = new THREE.Group(); bench.position.set(BENCH.x, ground(BENCH.x, BENCH.z), BENCH.z); bench.rotation.y = -Math.PI / 2; G.add(bench);
    const box = (w, h, d, x, y, z, m, rx = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.rotation.x = rx; b.castShadow = b.receiveShadow = true; bench.add(b); return b; };
    for (let i = 0; i < 3; i++) box(2.6, 0.06, 0.17, 0, 0.5, -0.2 + i * 0.19, wood);
    for (let i = 0; i < 2; i++) box(2.6, 0.13, 0.05, 0, 0.78 + i * 0.2, -0.42, wood, -0.12);
    for (const sx of [-1.1, 1.1]) { box(0.07, 0.5, 0.07, sx, 0.25, 0.15, iron); box(0.07, 0.95, 0.07, sx, 0.47, -0.36, iron, -0.12); box(0.07, 0.06, 0.6, sx, 0.62, -0.08, iron); }
    this.benchY = bench.position.y;
    // piedras del camino desde el centro hasta la banca
    const stoneM = texturize(new THREE.MeshStandardMaterial({ color: '#b7aca3', roughness: 1 }), 'rock');
    for (let i = 0; i < 13; i++) {
      const k = i / 12, x = lerp(C.x + 6, BENCH.x + 2.5, k), z = lerp(C.z + 1, BENCH.z, k) + Math.sin(k * 7) * 1.2;
      const s = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.6, 0.16, 9), stoneM); s.position.set(x, ground(x, z) + 0.02, z); s.rotation.y = R() * 3; s.scale.set(1, 1, 0.75 + R() * 0.3); s.receiveShadow = true; G.add(s);
    }
    this.lanternMats = [];
    const lampM = new THREE.MeshStandardMaterial({ color: '#ffe3a8', emissive: '#ffb45a', emissiveIntensity: 2.4 });
    for (const [x, z] of [[-18, -4.5], [-18, 5.5], [-8, -4], [-8, 5], [2, -4], [2, 6]]) {
      const lx = C.x + x, lz = C.z + z, ly = ground(lx, lz);
      const L = new THREE.Group(); L.position.set(lx, ly, lz); G.add(L);
      const part = (geo, m, y) => { const o = new THREE.Mesh(geo, m); o.position.y = y; o.castShadow = true; L.add(o); };
      part(new THREE.CylinderGeometry(0.28, 0.36, 0.2, 8), stoneM, 0.1); part(new THREE.CylinderGeometry(0.1, 0.13, 0.75, 8), stoneM, 0.55);
      part(new THREE.BoxGeometry(0.42, 0.38, 0.42), lampM, 1.1); part(new THREE.ConeGeometry(0.46, 0.3, 4), stoneM, 1.45);
      L.children[3].rotation.y = Math.PI / 4;
    }
    for (const [x, z] of [[-18, 0.5], [-4, 0.5]]) { const l = new THREE.PointLight('#ffb870', 9, 14, 1.6); l.position.set(C.x + x, ground(C.x + x, C.z + z) + 1.6, C.z + z); G.add(l); }
    // arco de bienvenida (rojo bermellón) camino a la banca
    const arch = new THREE.Group(); const ax = C.x - 13, az = C.z + 0.8; arch.position.set(ax, ground(ax, az), az); arch.rotation.y = Math.PI / 2; G.add(arch);
    const red = new THREE.MeshStandardMaterial({ color: '#d9433a', roughness: 0.6 }), darkR = new THREE.MeshStandardMaterial({ color: '#2b2128', roughness: 0.7 });
    for (const sx of [-1.7, 1.7]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 4.2, 12), red); p.position.set(sx, 2.1, 0); p.castShadow = true; arch.add(p); this.game.world.addCollider?.(ax, az + sx, 0.3); }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.3, 0.35), darkR); beam.position.y = 4.25; beam.castShadow = true; arch.add(beam);
    const beam2 = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.2, 0.25), red); beam2.position.y = 3.55; arch.add(beam2);

    // ---------------- montañas lejanas (siluetas) ----------------
    const mtM = new THREE.MeshStandardMaterial({ color: '#7d6a9a', roughness: 1, flatShading: true });
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * 6.283 + R() * 0.2; if (Math.cos(a) < -0.72) continue; // deja libre el horizonte del sol
      const d = 280 + R() * 120, h = 50 + R() * 70;
      const m = new THREE.Mesh(new THREE.ConeGeometry(70 + R() * 50, h, 7), mtM); m.position.set(C.x + Math.cos(a) * d, h / 2 - 8, C.z + Math.sin(a) * d); m.rotation.y = R() * 3; G.add(m);
    }

    // ---------------- pétalos que caen ----------------
    const N = 900, fall = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.13, 0.09), new THREE.MeshStandardMaterial({ color: '#ffc4da', emissive: '#ff8fb8', emissiveIntensity: 0.25, side: THREE.DoubleSide, roughness: 0.8 }), N);
    fall.frustumCulled = false; G.add(fall);
    this.petals = { mesh: fall, p: [] };
    for (let i = 0; i < N; i++) this.petals.p.push({ x: C.x + (R() - 0.5) * 70, y: R() * 11, z: C.z + (R() - 0.5) * 70, s: 0.5 + R() * 0.6, ph: R() * 6.28, sp: 0.5 + R() * 0.6 });

    // corazones flotantes
    this.heartMat = new THREE.SpriteMaterial({ map: heartTexture(), transparent: true, depthWrite: false });
  }

  // ---------------- entrar / salir ----------------
  enter() {
    const g = this.game, pl = g.player;
    if (this.active) { g.commands.say('Ya estás aquí 🌸', 'err'); return false; }
    if (pl.swimming) { g.commands.say('Sal del agua primero 🌊', 'err'); return false; }
    if (g.dungeon?.active) { g.commands.say('Desde la cueva no llega la magia del 13·07·24… sal primero 🌸', 'err'); return false; }
    if (!this.group) this.build();
    this.active = true; this.timer = DURATION; this.t = 0; this.heartT = 0.5;
    this.prev = { pos: pl.pos.clone(), time: g.world.time, wTimer: g.weather?.timer };
    g.scene.add(this.group); setHeightOverride(sakH);
    // fuera monstruos y disparos
    for (const e of g.enemies.list) e.remove = true;
    for (const s of g.combat.shots || []) s.life = 0;
    // llegada
    const spot = new THREE.Vector3(BENCH.x + 3.2, 0, BENCH.z - 1.6); spot.y = height(spot.x, spot.z);
    pl.pos.copy(spot); pl.vel?.set?.(0, 0, 0); pl.knock = null; pl.dancing = null;
    pl.facing = -Math.PI / 2; pl.yaw = Math.PI / 2 - 0.35; pl.pitch = 0.18;
    for (const [i, s] of g.party.entries()) { s.setPos(spot.clone().add(new THREE.Vector3(2 + i * 0.8, 0, 2 + (i % 2) * 1.5))); s.vel?.set?.(0, 0, 0); }
    g.world.time = SUNSET;
    if (g.weather) { g.weather.cur = 'despejado'; g.weather.timer = 999; Object.assign(g.weather.v, { over: 0, rain: 0, mist: 0 }); g.weather.wet = 0; }
    // la otra mitad del corazón: sentada en la banca mirando el atardecer
    const other = g.save.hero === 'valo' ? 'navi' : 'valo';
    const gl = g.gltf.Hero_Rig, m = buildAnimeHero(gl, other);
    m.position.set(BENCH.x - 0.05, this.benchY + SIT_Y, BENCH.z - 0.55); m.rotation.y = -Math.PI / 2;
    const mixer = new THREE.AnimationMixer(m); const clip = gl.animations.find(a => a.name === 'Sit') || gl.animations.find(a => a.name === 'Idle');
    mixer.clipAction(clip).play(); mixer.update(0.01);
    g.scene.add(m); this.partner = { m, mixer, id: other };
    // curación total y +1 nivel a todos los espíritus
    pl.hp = pl.maxHp; pl.dead = false;
    let ups = 0;
    for (const s of [...g.party, ...g.reserve]) if (s.level < MAX_LEVEL) { s.level++; s.xp = 0; ups++; }
    g.ui.renderParty(); g.writeSave?.();
    setTimeout(() => {
      if (!this.active) return;
      g.fx.number(pl.pos.clone().setY(pl.pos.y + 0.8), pl.maxHp, 'heal'); g.audio.levelUp();
      for (const s of g.party) g.particles.burst(s.pos.clone().add(new THREE.Vector3(0, 1, 0)), 30, { color: new THREE.Color('#ffd36a'), size: 0.5, spread: 0.5, vel: [0, 4, 0], velRand: 2, life: 1 });
      g.ui.toast(`🌸 Te curaste por completo${ups ? ` y <b>${ups}</b> espíritu${ups > 1 ? 's' : ''} subi${ups > 1 ? 'eron' : 'ó'} un nivel` : ''} 💖`, true);
    }, 1600);
    g.audio.sakuraStart(); g.audio.duck = true;
    this.overlay(true);
    g.commands.say(`🌸 <b>13·07·24</b> — ${other === 'valo' ? 'Valo' : 'Navi'} te estaba esperando…`, 'pink');
  }
  exit() {
    const g = this.game, pl = g.player;
    this.active = false; setHeightOverride(null);
    g.scene.remove(this.group);
    if (this.partner) { g.scene.remove(this.partner.m); this.partner = null; }
    for (const h of this.hearts) g.scene.remove(h.s); this.hearts = [];
    pl.pos.copy(this.prev.pos); pl.pos.y = height(pl.pos.x, pl.pos.z); pl.knock = null; pl.dancing = null;
    for (const s of g.party) s.setPos(pl.pos.clone().add(new THREE.Vector3(1.5, 0, 1.5)));
    g.world.time = this.prev.time;
    if (g.weather) g.weather.timer = 60 + Math.random() * 60;
    g.audio.sakuraStop(); g.audio.duck = false;
    const fl = document.getElementById('sakuraflash'); if (fl) { fl.classList.remove('go'); void fl.offsetWidth; fl.classList.add('go'); }
    g.ui.toast('Volviste al valle con el corazón lleno 💖');
  }
  overlay() {
    let fl = document.getElementById('sakuraflash');
    if (!fl) { fl = document.createElement('div'); fl.id = 'sakuraflash'; document.body.appendChild(fl); }
    fl.classList.remove('go'); void fl.offsetWidth; fl.classList.add('go');
    let t = document.getElementById('sakuratitle');
    if (!t) { t = document.createElement('div'); t.id = 'sakuratitle'; document.body.appendChild(t); }
    t.innerHTML = '<div class="d">13 · 07 · 24</div><div class="n">Navi <span>♥</span> Valo</div><div class="s">un lugar solo para los dos</div>';
    t.classList.remove('go'); void t.offsetWidth; t.classList.add('go');
  }

  // ---------------- cada frame ----------------
  update(dt) {
    if (!this.active) return;
    const g = this.game, pl = g.player; this.t += dt; this.timer -= dt;
    g.world.time = SUNSET; // el sol se queda quieto en el atardecer
    if (g.weather) { Object.assign(g.weather.v, { rain: 0, mist: 0 }); g.weather.v.over = Math.min(g.weather.v.over, 0.1); }
    pl.hp = Math.min(pl.maxHp, pl.hp + dt * 20);
    // no te puedes ir nadando muy lejos
    const dx = pl.pos.x - C.x, dz = pl.pos.z - C.z, d = Math.hypot(dx, dz);
    if (d > 46) { pl.pos.x = C.x + dx / d * 46; pl.pos.z = C.z + dz / d * 46; }
    // pétalos que caen con el viento
    const P = this.petals, dm = new THREE.Object3D(), wind = Math.sin(this.t * 0.3) * 0.4 + 0.7;
    for (let i = 0; i < P.p.length; i++) {
      const q = P.p[i];
      q.y -= q.sp * dt; q.x += (wind + Math.sin(this.t * 1.3 + q.ph) * 0.5) * dt * 0.9; q.z += Math.cos(this.t * 0.9 + q.ph) * dt * 0.4;
      const gy = sakH(q.x, q.z) ?? -1;
      if (q.y < Math.max(gy, 0) || Math.hypot(q.x - C.x, q.z - C.z) > 48) { q.x = C.x + (Math.random() - 0.6) * 70; q.z = C.z + (Math.random() - 0.5) * 70; q.y = 7 + Math.random() * 5; }
      dm.position.set(q.x, q.y, q.z); dm.rotation.set(this.t * 1.7 + q.ph, this.t * 1.1 + q.ph * 2, Math.sin(this.t * 2 + q.ph)); dm.scale.setScalar(q.s);
      dm.updateMatrix(); P.mesh.setMatrixAt(i, dm.matrix);
    }
    P.mesh.instanceMatrix.needsUpdate = true;
    if (this.foam) this.foam.material.opacity = 0.35 + Math.sin(this.t * 1.6) * 0.12;
    // la pareja
    const pt = this.partner;
    if (pt) {
      pt.mixer.update(dt);
      const near = pl.pos.distanceTo(pt.m.position) < 4.5;
      updateAnimeHero(pt.m, dt, 0, near || Math.sin(this.t * 0.7) > 0.4);
      this.heartT -= dt * (near ? 2.4 : 1);
      if (this.heartT <= 0) {
        this.heartT = 1.1 + Math.random() * 0.6;
        const from = near ? pt.m.position.clone().lerp(pl.pos, 0.5) : pt.m.position.clone();
        const s = new THREE.Sprite(this.heartMat); s.position.copy(from).add(new THREE.Vector3((Math.random() - 0.5) * 0.6, 1.6, (Math.random() - 0.5) * 0.6)); s.scale.setScalar(0.01); g.scene.add(s);
        this.hearts.push({ s, t: 0, v: 0.5 + Math.random() * 0.3, ph: Math.random() * 6 });
      }
    }
    for (const h of this.hearts) {
      h.t += dt; h.s.position.y += h.v * dt; h.s.position.x += Math.sin(h.t * 2.5 + h.ph) * dt * 0.25;
      const k = h.t < 0.4 ? h.t / 0.4 : Math.max(0, 1 - (h.t - 2) / 1); h.s.scale.setScalar(0.38 * k); h.s.material.opacity = 1;
    }
    this.hearts = this.hearts.filter(h => { if (h.t > 3) { g.scene.remove(h.s); return false; } return true; });
    if (this.timer <= 0) this.exit();
  }
}
