// Mundo 1: Valle Verde — terreno, agua, vegetación, cielo y ciclo día/noche.
import * as THREE from 'three';
import { fbm, perlin, rng, smooth, lerp, clamp } from './noise.js';

export const R = 190;           // radio de la isla
export const SIZE = 480;        // tamaño del terreno
export const PLACES = {
  camp:    new THREE.Vector3(18, 0, 52),
  volcano: new THREE.Vector3(105, 0, -75),
  lake:    new THREE.Vector3(-72, 0, 48),
  rocks:   new THREE.Vector3(-92, 0, -78),
  meadow:  new THREE.Vector3(85, 0, 92),
  forest:  new THREE.Vector3(-5, 0, -25),
  dungeon: new THREE.Vector3(0, 0, -118),
  grove:   new THREE.Vector3(-128, 0, -12),   // claro secreto
};

const d2 = (x, z, p) => Math.hypot(x - p.x, z - p.z);
export const CHEST_SPOTS = [new THREE.Vector3(-104, 0, -92), new THREE.Vector3(-150, 0, 70), new THREE.Vector3(118, 0, 128)];
const nearChest = (x, z, r = 7) => CHEST_SPOTS.some(c => d2(x, z, c) < r);

const chestBase = [];
export function height(x, z) {
  let h = baseHeight(x, z);
  if (!chestBase.length) for (const c of CHEST_SPOTS) chestBase.push(Math.max(baseHeight(c.x, c.z), 1.5));
  for (let i = 0; i < CHEST_SPOTS.length; i++) { const c = CHEST_SPOTS[i]; const d = d2(x, z, c); if (d < 12) h = lerp(h, chestBase[i], smooth(12, 5, d)); }
  return h;
}

function baseHeight(x, z) {
  const d = Math.hypot(x, z) / R;
  let h = fbm(x * 0.011, z * 0.011, 5) * 16 + fbm(x * 0.05 + 40, z * 0.05, 3) * 1.6;
  const mask = smooth(1.02, 0.72, d);
  h = h * mask + mask * 5.5 - (1 - mask) * 9;
  // volcán con cráter
  const vd = d2(x, z, PLACES.volcano);
  h += 34 * Math.exp(-vd * vd / 1300) - 16 * Math.exp(-vd * vd / 70);
  // lago
  const ld = d2(x, z, PLACES.lake);
  h -= 12 * Math.exp(-ld * ld / 700);
  // colinas rocosas
  const rd = d2(x, z, PLACES.rocks);
  const ridge = 1 - Math.abs(perlin(x * 0.04, z * 0.04));
  h += Math.exp(-rd * rd / 2600) * (ridge * ridge * 22 + 4);
  // pradera del viento (meseta suave)
  const md = d2(x, z, PLACES.meadow);
  h = lerp(h, 9 + fbm(x * 0.02, z * 0.02) * 3, smooth(48, 20, md) * 0.85);
  // campamento y entrada del calabozo aplanados
  const cd = d2(x, z, PLACES.camp);
  h = lerp(h, 4.2, smooth(22, 9, cd));
  const dd = d2(x, z, PLACES.dungeon);
  h = lerp(h, 6.5, smooth(20, 10, dd));
  const gd = d2(x, z, PLACES.grove);
  h = lerp(h, 5, smooth(18, 8, gd));
  return h;
}

export function zoneAt(x, z) {
  if (d2(x, z, PLACES.volcano) < 62) return 'fuego';
  if (d2(x, z, PLACES.lake) < 46) return 'agua';
  if (d2(x, z, PLACES.rocks) < 62) return 'tierra';
  if (d2(x, z, PLACES.meadow) < 55) return 'viento';
  if (height(x, z) < 1.6) return 'agua';
  return 'planta';
}
export const ZONE_NAMES = { fuego: 'Cumbre Ardiente', agua: 'Lago Espejo', tierra: 'Colinas Pétreas', viento: 'Pradera Susurrante', planta: 'Bosque Raíz' };

export function slopeAt(x, z) {
  const e = 0.8;
  return Math.hypot(height(x + e, z) - height(x - e, z), height(x, z + e) - height(x, z - e)) / (2 * e);
}

const C = (h) => new THREE.Color(h);
const COL = {
  grassA: C('#6cc24a'), grassB: C('#3f9a3c'), forest: C('#2f7d39'), sand: C('#ecd9a0'),
  rock: C('#8b8a80'), rockDark: C('#5d5b57'), ash: C('#4a3530'), lavaRim: C('#a8452b'),
  meadow: C('#a6d65a'), meadowB: C('#d7e37a'), wet: C('#4f8f5a'), under: C('#c9b27a'),
};

export class World {
  constructor(scene) {
    this.scene = scene;
    this.time = 0.30;            // 0..1 (0.25 amanecer, 0.5 mediodía, 0.75 atardecer)
    this.dayLength = 480;        // segundos por día completo
    this.colliders = [];         // {x,z,r}
    this.grid = new Map();
    this.uniforms = { uTime: { value: 0 }, uNight: { value: 0 } };
    this.buildTerrain();
    this.buildWater();
    this.buildSky();
    this.buildLights();
    this.buildVegetation();
    this.buildLandmarks();
    this.buildFireflies();
  }

  // ---------- Terreno ----------
  buildTerrain() {
    const seg = 240;
    const g = new THREE.PlaneGeometry(SIZE, SIZE, seg, seg);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position, cols = new Float32Array(pos.count * 3);
    const c = new THREE.Color(), tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const h = height(x, z);
      pos.setY(i, h);
      const s = slopeAt(x, z), n = fbm(x * 0.06, z * 0.06, 3) * 0.5 + 0.5;
      c.copy(COL.grassA).lerp(COL.grassB, n);
      const vd = d2(x, z, PLACES.volcano), rd = d2(x, z, PLACES.rocks), md = d2(x, z, PLACES.meadow);
      c.lerp(COL.forest, smooth(70, 25, d2(x, z, PLACES.forest)) * 0.6);
      c.lerp(tmp.copy(COL.meadow).lerp(COL.meadowB, n), smooth(55, 25, md));
      c.lerp(COL.rock, smooth(60, 25, rd) * 0.75);
      c.lerp(COL.ash, smooth(60, 22, vd));
      c.lerp(COL.lavaRim, smooth(16, 8, vd));
      c.lerp(tmp.copy(COL.rock).lerp(COL.rockDark, n), smooth(0.7, 1.4, s));
      c.lerp(COL.wet, smooth(2.6, 1.6, h) * 0.6);
      c.lerp(COL.sand, smooth(1.5, 0.6, h));
      c.lerp(COL.under, smooth(-0.2, -2.5, h));
      cols.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    g.computeVertexNormals();
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
    this.terrain = new THREE.Mesh(g, m);
    this.terrain.receiveShadow = true;
    this.scene.add(this.terrain);
  }

  // ---------- Agua ----------
  buildWater() {
    const g = new THREE.PlaneGeometry(2400, 2400, 1, 1);
    g.rotateX(-Math.PI / 2);
    const m = new THREE.MeshStandardMaterial({ color: 0x2f9bc4, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.82 });
    const u = this.uniforms;
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = u.uTime; sh.uniforms.uNight = u.uNight;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvW = (modelMatrix*vec4(transformed,1.)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;uniform float uTime;uniform float uNight;')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          float w1 = sin(vW.x*0.35+uTime*1.3)+sin(vW.z*0.42-uTime*1.1)+sin((vW.x+vW.z)*0.21+uTime*0.7);
          float w2 = cos(vW.x*0.31-uTime*1.0)+cos(vW.z*0.27+uTime*1.4);
          normal = normalize(normal + vec3(w1*0.05, 0.0, w2*0.05));`)
        .replace('#include <dithering_fragment>', `#include <dithering_fragment>
          float dc = length(vW.xz);
          float shore = smoothstep(${(R * 0.86).toFixed(1)}, ${(R * 1.18).toFixed(1)}, dc);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb*vec3(0.55,0.7,0.95), shore*0.6);
          float sp = pow(max(0.0, sin(vW.x*1.7+uTime*2.)*sin(vW.z*1.9-uTime*1.7)), 24.0);
          gl_FragColor.rgb += sp*0.25*(1.0-uNight*0.7);`);
    };
    this.water = new THREE.Mesh(g, m);
    this.water.position.y = 0;
    this.scene.add(this.water);
  }

  // ---------- Cielo ----------
  buildSky() {
    const g = new THREE.SphereGeometry(1400, 32, 16);
    this.skyU = {
      top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, bot: { value: new THREE.Color() },
      sunDir: { value: new THREE.Vector3(0, 1, 0) }, night: { value: 0 },
    };
    const m = new THREE.ShaderMaterial({
      uniforms: this.skyU, side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: `varying vec3 vD; void main(){ vD=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `uniform vec3 top,hor,bot,sunDir; uniform float night; varying vec3 vD;
        void main(){ float y=vD.y; vec3 c = y>0. ? mix(hor,top,pow(y,0.55)) : mix(hor,bot,pow(-y,0.4));
          float sd=max(dot(vD,sunDir),0.); c += vec3(1.,.85,.6)*pow(sd,900.)*6.*(1.-night) + vec3(1.,.7,.4)*pow(sd,8.)*.35*(1.-night);
          float md=max(dot(vD,-sunDir),0.); c += vec3(.85,.9,1.)*smoothstep(.9994,.9997,md)*2.5*night + vec3(.4,.5,.9)*pow(md,30.)*.25*night;
          gl_FragColor=vec4(c,1.); }`,
    });
    this.sky = new THREE.Mesh(g, m);
    this.sky.renderOrder = -1;
    this.scene.add(this.sky);

    // estrellas
    const r = rng(7), n = 2200, sp = new Float32Array(n * 3), ss = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const u = r() * 2 - 1, t = r() * Math.PI * 2, y = Math.abs(u) * 0.95 + 0.05, q = Math.sqrt(1 - y * y);
      sp.set([Math.cos(t) * q * 1200, y * 1200, Math.sin(t) * q * 1200], i * 3); ss[i] = r();
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    sg.setAttribute('seed', new THREE.BufferAttribute(ss, 1));
    this.starMat = new THREE.ShaderMaterial({
      uniforms: { uTime: this.uniforms.uTime, uNight: this.uniforms.uNight }, transparent: true, depthWrite: false, fog: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `attribute float seed; varying float vA; uniform float uTime,uNight; void main(){ vA=uNight*(0.45+0.55*sin(uTime*2.+seed*60.)); gl_PointSize=1.5+seed*2.5; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `varying float vA; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(vec3(1.,.97,.9),vA*smoothstep(.5,0.,d)); }`,
    });
    this.stars = new THREE.Points(sg, this.starMat);
    this.stars.renderOrder = -1;
    this.scene.add(this.stars);

    // nubes
    this.clouds = new THREE.Group();
    const cm = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.92, emissive: 0x222233 });
    const cg = new THREE.IcosahedronGeometry(1, 2);
    for (let i = 0; i < 18; i++) {
      const cl = new THREE.Group();
      const k = 3 + Math.floor(r() * 4);
      for (let j = 0; j < k; j++) {
        const b = new THREE.Mesh(cg, cm);
        const s = 6 + r() * 7; b.scale.set(s * 1.4, s * 0.7, s);
        b.position.set((j - k / 2) * 8 + r() * 4, r() * 3, r() * 6 - 3);
        cl.add(b);
      }
      const a = r() * Math.PI * 2, rad = 60 + r() * 260;
      cl.position.set(Math.cos(a) * rad, 70 + r() * 35, Math.sin(a) * rad);
      cl.userData.v = 1.5 + r() * 2;
      this.clouds.add(cl);
    }
    this.cloudMat = cm;
    this.scene.add(this.clouds);
  }

  buildLights() {
    this.hemi = new THREE.HemisphereLight(0xcfe8ff, 0x5c7a3a, 1.2);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffffff, 2.6);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera; sc.left = -55; sc.right = 55; sc.top = 55; sc.bottom = -55; sc.near = 1; sc.far = 260;
    this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.04;
    this.scene.add(this.sun, this.sun.target);
    this.scene.fog = new THREE.Fog(0xbfe3f2, 90, 520);
  }

  // ---------- Vegetación ----------
  buildVegetation() {
    const r = rng(42);
    const dummy = new THREE.Object3D();
    const leafMat = new THREE.MeshStandardMaterial({ roughness: 0.85, flatShading: true });
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7a5236, roughness: 1, flatShading: true });
    this.addWind(leafMat, 0.12);

    // Geometrías estilizadas
    const trunkG = new THREE.CylinderGeometry(0.28, 0.45, 3.2, 7); trunkG.translate(0, 1.6, 0);
    const blobG = new THREE.IcosahedronGeometry(1.9, 1); blobG.translate(0, 4.4, 0);
    const blob2 = new THREE.IcosahedronGeometry(1.4, 1); blob2.translate(1.0, 3.6, 0.4);
    const blob3 = new THREE.IcosahedronGeometry(1.25, 1); blob3.translate(-0.9, 3.8, -0.5);
    const roundCrown = mergeGeoms([blobG, blob2, blob3]);
    const pineG = mergeGeoms([
      new THREE.ConeGeometry(2.2, 3, 8).translate(0, 3.2, 0),
      new THREE.ConeGeometry(1.75, 2.6, 8).translate(0, 4.6, 0),
      new THREE.ConeGeometry(1.2, 2.2, 8).translate(0, 5.9, 0),
    ]);
    const deadG = mergeGeoms([
      new THREE.CylinderGeometry(0.08, 0.22, 2.2, 5).rotateZ(0.7).translate(0.7, 3.3, 0),
      new THREE.CylinderGeometry(0.08, 0.2, 1.8, 5).rotateZ(-0.8).translate(-0.6, 3.6, 0.1),
    ]);

    const spots = { round: [], pine: [], dead: [] };
    for (let i = 0; i < 9000 && spots.round.length + spots.pine.length + spots.dead.length < 1400; i++) {
      const x = (r() - 0.5) * SIZE * 0.82, z = (r() - 0.5) * SIZE * 0.82;
      const h = height(x, z); if (h < 2 || slopeAt(x, z) > 0.9) continue;
      if (Math.hypot(x - PLACES.camp.x, z - PLACES.camp.z) < 20) continue;
      if (Math.hypot(x - PLACES.dungeon.x, z - PLACES.dungeon.z) < 16) continue;
      if (Math.hypot(x - PLACES.grove.x, z - PLACES.grove.z) < 12 || nearChest(x, z)) continue;
      const zn = zoneAt(x, z);
      const dens = fbm(x * 0.02 + 9, z * 0.02, 3) * 0.5 + 0.5;
      let p = { planta: 0.75, tierra: 0.25, viento: 0.06, fuego: 0.18, agua: 0.25 }[zn] * smooth(0.25, 0.6, dens + (zn === 'planta' ? 0.15 : 0));
      if (r() > p) continue;
      const s = 0.8 + r() * 0.7;
      const kind = zn === 'fuego' ? 'dead' : (zn === 'tierra' || h > 14) ? (r() < 0.8 ? 'pine' : 'round') : (r() < 0.2 ? 'pine' : 'round');
      spots[kind].push({ x, z, y: h - 0.2, s, rot: r() * 6.28, zn });
      this.addCollider(x, z, 0.6 * s);
    }
    this.treeSpots = [...spots.round.map(t => ({ ...t, kind: 'round', crown: 3.6 * t.s })), ...spots.pine.map(t => ({ ...t, kind: 'pine', crown: 3.0 * t.s }))];
    const leafColors = {
      round: ['#4fa83d', '#5cb845', '#3f9437', '#77c04a', '#e3a23b', '#d9654a'],
      pine: ['#2f7a4a', '#2a6b45', '#3d8a52'],
    };
    const makeInst = (geom, mat, list, colorFn, shadow = true) => {
      const im = new THREE.InstancedMesh(geom, mat, list.length);
      list.forEach((t, i) => {
        dummy.position.set(t.x, t.y, t.z); dummy.rotation.set(0, t.rot, 0); dummy.scale.setScalar(t.s); dummy.updateMatrix();
        im.setMatrixAt(i, dummy.matrix);
        if (colorFn) im.setColorAt(i, colorFn(t));
      });
      im.castShadow = shadow; im.receiveShadow = true;
      this.scene.add(im); return im;
    };
    const pick = (arr) => new THREE.Color(arr[Math.floor(r() * arr.length)]);
    const all = [...spots.round, ...spots.pine, ...spots.dead];
    makeInst(trunkG, trunkMat, all);
    makeInst(roundCrown, leafMat, spots.round, (t) => {
      const c = pick(leafColors.round.slice(0, t.zn === 'planta' && r() < 0.12 ? 6 : 4));
      return c.offsetHSL((r() - 0.5) * 0.03, 0, (r() - 0.5) * 0.06);
    });
    makeInst(pineG, leafMat, spots.pine, () => pick(leafColors.pine));
    makeInst(deadG, new THREE.MeshStandardMaterial({ color: 0x3b2a24, flatShading: true }), spots.dead);

    // Rocas
    const rockG = new THREE.DodecahedronGeometry(1, 0);
    const rp = rockG.attributes.position;
    for (let i = 0; i < rp.count; i++) rp.setXYZ(i, rp.getX(i) * (0.85 + Math.sin(i * 3.1) * 0.15), rp.getY(i) * 0.75, rp.getZ(i));
    rockG.computeVertexNormals();
    const rocks = [];
    for (let i = 0; i < 4000 && rocks.length < 420; i++) {
      const x = (r() - 0.5) * SIZE * 0.85, z = (r() - 0.5) * SIZE * 0.85, h = height(x, z);
      if (h < -1 || nearChest(x, z, 6)) continue;
      const zn = zoneAt(x, z);
      const p = { tierra: 0.6, fuego: 0.4, viento: 0.06, planta: 0.08, agua: 0.12 }[zn];
      if (r() > p) continue;
      const s = 0.5 + r() * (zn === 'tierra' ? 3.2 : 1.6);
      rocks.push({ x, z, y: h - s * 0.2, s, rot: r() * 6.28, zn });
      if (s > 1.2) this.addCollider(x, z, s * 0.85);
    }
    makeInst(rockG, new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true }), rocks,
      (t) => new THREE.Color(t.zn === 'fuego' ? '#3a2b28' : '#9a978c').offsetHSL(0, 0, (r() - 0.5) * 0.12));

    // Hierba con viento
    const bladeG = new THREE.BufferGeometry();
    const bv = [], bc = [];
    for (let k = 0; k < 4; k++) {
      const a = k * 1.3 + 0.3, ox = Math.cos(a) * 0.12, oz = Math.sin(a) * 0.12, w = 0.05, hgt = 0.32 + (k % 2) * 0.2;
      const px = Math.cos(a + 1.57) * w, pz = Math.sin(a + 1.57) * w;
      bv.push(ox - px, 0, oz - pz, ox + px, 0, oz + pz, ox + Math.cos(a) * 0.1, hgt, oz + Math.sin(a) * 0.1);
      bc.push(0.55, 0.55, 0.55, 0.55, 0.55, 0.55, 1, 1, 1);
    }
    bladeG.setAttribute('position', new THREE.Float32BufferAttribute(bv, 3));
    bladeG.setAttribute('color', new THREE.Float32BufferAttribute(bc, 3));
    bladeG.computeVertexNormals();
    const grassMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    this.addWind(grassMat, 0.35);
    const grass = [];
    for (let i = 0; i < 90000 && grass.length < 26000; i++) {
      const x = (r() - 0.5) * SIZE * 0.8, z = (r() - 0.5) * SIZE * 0.8, h = height(x, z);
      if (h < 1.8) continue;
      const zn = zoneAt(x, z);
      if (zn === 'fuego' || (zn === 'tierra' && r() < 0.7) || slopeAt(x, z) > 0.8) continue;
      grass.push({ x, z, y: h - 0.05, s: 0.7 + r() * 0.7, rot: r() * 6.28, zn });
    }
    makeInst(bladeG, grassMat, grass, (t) => new THREE.Color(t.zn === 'viento' ? '#b5d95c' : '#5fb446').offsetHSL((r() - 0.5) * 0.05, 0, (r() - 0.5) * 0.1), false);

    // Flores que brillan de noche
    const flowerG = mergeGeoms([new THREE.CylinderGeometry(0.03, 0.03, 0.6, 4).translate(0, 0.3, 0), new THREE.IcosahedronGeometry(0.16, 0).translate(0, 0.65, 0)]);
    this.flowerMat = new THREE.MeshStandardMaterial({ emissive: 0xffffff, emissiveIntensity: 0.05, roughness: 0.6 });
    this.flowerMat.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance *= diffuseColor.rgb;');
    };
    this.addWind(this.flowerMat, 0.25);
    const fl = [];
    for (let i = 0; i < 20000 && fl.length < 2600; i++) {
      const x = (r() - 0.5) * SIZE * 0.8, z = (r() - 0.5) * SIZE * 0.8, h = height(x, z);
      const zn = zoneAt(x, z);
      if (h < 2 || zn === 'fuego' || zn === 'tierra') continue;
      if (r() > (zn === 'viento' ? 0.9 : 0.25)) continue;
      fl.push({ x, z, y: h, s: 0.45 + r() * 0.4, rot: r() * 6, zn });
    }
    this.flowerSpots = fl;
    makeInst(flowerG, this.flowerMat, fl, () => pick(['#ff7ab8', '#ffd84a', '#8fd0ff', '#c58cff', '#ffffff', '#ff9a5a']), false);
  }

  addWind(mat, amount) {
    const u = this.uniforms;
    mat.onBeforeCompile = ((prev) => (sh) => {
      prev && prev(sh);
      sh.uniforms.uTime = u.uTime;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          #ifdef USE_INSTANCING
            vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
          #else
            vec3 ip = vec3(0.);
          #endif
          float sway = sin(uTime*1.6 + ip.x*0.15 + ip.z*0.1) * 0.6 + sin(uTime*3.1 + ip.z*0.3) * 0.25;
          transformed.x += sway * ${amount.toFixed(3)} * max(position.y, 0.) * (position.y > 2.5 ? 0.25 : 1.0);
          transformed.z += sway * ${(amount * 0.6).toFixed(3)} * max(position.y, 0.) * (position.y > 2.5 ? 0.25 : 1.0);`);
    })(mat.onBeforeCompile && mat.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile ? mat.onBeforeCompile : null);
    mat.customProgramCacheKey = () => 'wind-' + mat.uuid;
  }

  // ---------- Lugares ----------
  buildLandmarks() {
    const stone = new THREE.MeshStandardMaterial({ color: 0xa8a294, roughness: 0.9, flatShading: true });
    const mossy = new THREE.MeshStandardMaterial({ color: 0x7f9a6a, roughness: 0.9, flatShading: true });

    // Campamento: círculo de piedras, fogata y tienda
    const camp = new THREE.Group();
    const cp = PLACES.camp; cp.y = height(cp.x, cp.z); camp.position.copy(cp);
    for (let i = 0; i < 10; i++) {
      const a = i / 10 * Math.PI * 2;
      const hh = 2.4 + (i % 3) * 0.7;
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.7, hh, 5, 1), i % 2 ? stone : mossy);
      m.position.set(Math.cos(a) * 9, hh / 2 - 0.2, Math.sin(a) * 9); m.rotation.set((i % 2 - 0.5) * 0.12, -a + i, (i % 3 - 1) * 0.08); m.castShadow = true; camp.add(m);
      const cap = new THREE.Mesh(new THREE.DodecahedronGeometry(0.5, 0), mossy); cap.scale.set(1, 0.45, 1); cap.position.set(Math.cos(a) * 9, hh - 0.15, Math.sin(a) * 9); camp.add(cap);
      this.addCollider(cp.x + Math.cos(a) * 9, cp.z + Math.sin(a) * 9, 0.8);
    }
    const logs = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const l = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 1.6, 6), new THREE.MeshStandardMaterial({ color: 0x5b3a22 }));
      l.rotation.z = Math.PI / 2; l.rotation.y = i * 0.8; l.position.y = 0.15; logs.add(l);
    }
    this.fire = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.3, 7), new THREE.MeshStandardMaterial({ color: 0xff8a2a, emissive: 0xff6a10, emissiveIntensity: 3, transparent: true, opacity: 0.9 }));
    this.fire.position.y = 0.75; logs.add(this.fire);
    this.fireLight = new THREE.PointLight(0xff8a3a, 10, 22, 1.6);
    this.fireLight.position.y = 1.6; logs.add(this.fireLight);
    camp.add(logs);
    this.firePos = cp.clone().add(new THREE.Vector3(0, 1, 0));
    const tent = new THREE.Mesh(new THREE.ConeGeometry(2.4, 3, 4), new THREE.MeshStandardMaterial({ color: 0xd9a35a, flatShading: true }));
    tent.position.set(4.5, 1.5, -3); tent.rotation.y = 0.6; tent.castShadow = true; camp.add(tent);
    this.addCollider(cp.x + 4.5, cp.z - 3, 2);
    this.scene.add(camp);

    // Entrada del calabozo (bloqueada por ahora): arco de piedra con runas
    const dg = new THREE.Group(); const dp = PLACES.dungeon; dp.y = height(dp.x, dp.z); dg.position.copy(dp);
    const pillarG = new THREE.BoxGeometry(2, 9, 2);
    for (const sx of [-4.5, 4.5]) {
      const p = new THREE.Mesh(pillarG, mossy); p.position.set(sx, 4.5, 0); p.castShadow = true; dg.add(p);
      this.addCollider(dp.x + sx, dp.z, 1.6);
    }
    const lint = new THREE.Mesh(new THREE.BoxGeometry(12, 1.8, 2.4), stone); lint.position.y = 9.6; lint.castShadow = true; dg.add(lint);
    this.portalMat = new THREE.MeshBasicMaterial({ color: 0x7b4dff, transparent: true, opacity: 0.35, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
    const portal = new THREE.Mesh(new THREE.PlaneGeometry(7, 8.6), this.portalMat); portal.position.y = 4.4; dg.add(portal);
    const roots = new THREE.MeshStandardMaterial({ color: 0x4a3324, flatShading: true });
    for (let i = 0; i < 7; i++) {
      const rt = new THREE.Mesh(new THREE.TorusGeometry(2 + i * 0.3, 0.25, 5, 10, Math.PI), roots);
      rt.position.set((i - 3) * 0.9, 1 + i * 0.9, 0.3); rt.rotation.set(0.2 * i, 0, 0.4 * (i - 3)); dg.add(rt);
    }
    this.addCollider(dp.x, dp.z, 3.2);
    this.scene.add(dg);
    this.dungeonGate = dg;

    // Lava en el cráter
    const vp = PLACES.volcano;
    this.lavaMat = new THREE.MeshStandardMaterial({ color: 0xff5a1a, emissive: 0xff4a10, emissiveIntensity: 2.4, roughness: 0.4 });
    const lava = new THREE.Mesh(new THREE.CircleGeometry(9, 24), this.lavaMat);
    lava.rotation.x = -Math.PI / 2; lava.position.set(vp.x, height(vp.x, vp.z) + 1.4, vp.z);
    this.scene.add(lava);
    const lavaLight = new THREE.PointLight(0xff5a20, 40, 60, 1.4); lavaLight.position.set(vp.x, lava.position.y + 6, vp.z); this.scene.add(lavaLight);

    // Claro secreto: anillo de setas brillantes
    const gp = PLACES.grove; const gy = height(gp.x, gp.z);
    this.mushMat = new THREE.MeshStandardMaterial({ color: 0x7ff0ff, emissive: 0x30d0ff, emissiveIntensity: 0.6 });
    const stemM = new THREE.MeshStandardMaterial({ color: 0xf2ead8 });
    for (let i = 0; i < 14; i++) {
      const a = i / 14 * Math.PI * 2, rr = 6 + Math.sin(i * 2.3) * 0.8;
      const m = new THREE.Group();
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 0.9, 6), stemM); st.position.y = 0.45;
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), this.mushMat); cap.position.y = 0.85;
      m.add(st, cap); m.position.set(gp.x + Math.cos(a) * rr, gy, gp.z + Math.sin(a) * rr); m.scale.setScalar(0.8 + (i % 3) * 0.4);
      this.scene.add(m);
    }
  }

  // ---------- Luciérnagas ----------
  buildFireflies() {
    const n = 900, r = rng(99), p = new Float32Array(n * 3), s = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      let x, z; do { x = (r() - 0.5) * SIZE * 0.75; z = (r() - 0.5) * SIZE * 0.75; } while (height(x, z) < 2);
      p.set([x, height(x, z) + 0.6 + r() * 3, z], i * 3); s[i] = r();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('seed', new THREE.BufferAttribute(s, 1));
    const m = new THREE.ShaderMaterial({
      uniforms: { uTime: this.uniforms.uTime, uNight: this.uniforms.uNight }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute float seed; uniform float uTime,uNight; varying float vA;
        void main(){ vec3 p=position; float t=uTime*0.6+seed*40.; p.x+=sin(t)*1.6; p.y+=sin(t*1.7)*0.6; p.z+=cos(t*0.8)*1.6;
          vA=uNight*(0.5+0.5*sin(uTime*3.+seed*90.)); vec4 mv=modelViewMatrix*vec4(p,1.); gl_PointSize=min(60., 220./-mv.z); gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `varying float vA; void main(){ float d=length(gl_PointCoord-.5); float a=smoothstep(.5,.0,d); gl_FragColor=vec4(vec3(1.,.95,.45)*(1.+pow(a,4.)*2.),a*a*vA); }`,
    });
    this.fireflies = new THREE.Points(g, m);
    this.scene.add(this.fireflies);
  }

  // ---------- Colisiones ----------
  nearestTree(p, maxD = 30, kind = 'round') {
    let best = null, bd = maxD;
    for (const t of this.treeSpots) { if (kind && t.kind !== kind) continue; const d = Math.hypot(t.x - p.x, t.z - p.z); if (d < bd) { bd = d; best = t; } }
    return best;
  }
  nearestFlower(p, maxD = 14) {
    let best = null, bd = maxD;
    for (const f of this.flowerSpots) { const d = Math.hypot(f.x - p.x, f.z - p.z); if (d < bd && d > 1) { bd = d; best = f; } }
    return best;
  }

  addCollider(x, z, r) {
    const c = { x, z, r }; this.colliders.push(c);
    const k = `${Math.floor(x / 10)},${Math.floor(z / 10)}`;
    if (!this.grid.has(k)) this.grid.set(k, []); this.grid.get(k).push(c);
  }
  collide(pos, radius) {
    const gx = Math.floor(pos.x / 10), gz = Math.floor(pos.z / 10);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const list = this.grid.get(`${gx + i},${gz + j}`); if (!list) continue;
      for (const c of list) {
        const dx = pos.x - c.x, dz = pos.z - c.z, d = Math.hypot(dx, dz), m = c.r + radius;
        if (d < m && d > 1e-4) { pos.x = c.x + dx / d * m; pos.z = c.z + dz / d * m; }
      }
    }
  }

  // ---------- Día / noche ----------
  get night() { return this.uniforms.uNight.value; }
  get clockText() {
    const h = (this.time * 24 + 0) % 24; const hh = Math.floor(h), mm = Math.floor((h - hh) * 60);
    return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  }
  update(dt, focus) {
    this.time = (this.time + dt / this.dayLength) % 1;
    this.uniforms.uTime.value += dt;
    const ang = (this.time - 0.25) * Math.PI * 2;               // 0.25 = sale el sol
    const sunY = Math.sin(ang), sunX = Math.cos(ang);
    const night = smooth(0.08, -0.12, sunY);
    this.uniforms.uNight.value = night;
    const sunDir = new THREE.Vector3(sunX, sunY, 0.35).normalize();
    this.skyU.sunDir.value.copy(sunDir);
    this.skyU.night.value = night;
    const dusk = smooth(0.35, 0.0, Math.abs(sunY)) * (1 - night * 0.6);
    const top = new THREE.Color('#4aa3e8').lerp(new THREE.Color('#2b4a8a'), dusk * 0.4).lerp(new THREE.Color('#0a1030'), night);
    const hor = new THREE.Color('#bfe6f5').lerp(new THREE.Color('#ffae6b'), dusk).lerp(new THREE.Color('#1c2350'), night);
    const bot = new THREE.Color('#9ccbd8').lerp(new THREE.Color('#0b1022'), night);
    this.skyU.top.value.copy(top); this.skyU.hor.value.copy(hor); this.skyU.bot.value.copy(bot);
    this.scene.fog.color.copy(hor).lerp(top, 0.25);
    this.scene.fog.near = lerp(90, 40, night); this.scene.fog.far = lerp(520, 300, night);

    // la luz principal sigue al sol de día y a la luna de noche
    const lightDir = sunY > -0.05 ? sunDir : sunDir.clone().negate();
    const f = focus || new THREE.Vector3();
    this.sun.position.copy(f).addScaledVector(lightDir, 120);
    this.sun.target.position.copy(f);
    this.sun.color.set('#fff4e0').lerp(new THREE.Color('#ffb070'), dusk).lerp(new THREE.Color('#9db4ff'), night);
    this.sun.intensity = lerp(2.8, 0.45, night) * (1 - dusk * 0.35);
    this.hemi.intensity = lerp(1.25, 0.38, night);
    this.hemi.color.set('#d6ecff').lerp(new THREE.Color('#4a5aa8'), night);
    this.hemi.groundColor.set('#5c7a3a').lerp(new THREE.Color('#1a2040'), night);
    this.cloudMat.color.set('#ffffff').lerp(new THREE.Color('#ffc8a0'), dusk).lerp(new THREE.Color('#2a3058'), night);
    this.flowerMat.emissiveIntensity = 0.05 + night * 0.55;
    this.mushMat.emissiveIntensity = 0.6 + night * 2.2;
    this.portalMat.opacity = 0.25 + Math.sin(this.uniforms.uTime.value * 2) * 0.1;
    this.lavaMat.emissiveIntensity = 2.2 + Math.sin(this.uniforms.uTime.value * 1.3) * 0.4;
    this.fire.scale.y = 1 + Math.sin(this.uniforms.uTime.value * 13) * 0.12;
    this.fireLight.intensity = 9 + Math.sin(this.uniforms.uTime.value * 17) * 2 + night * 12;
    this.sky.position.copy(f); this.stars.position.copy(f);
    for (const c of this.clouds.children) { c.position.x += c.userData.v * dt; if (c.position.x > 340) c.position.x = -340; }
  }
}

function mergeGeoms(list) {
  // fusiona geometrías no indexadas sencillas (posición + normal)
  const parts = list.map(g => g.index ? g.toNonIndexed() : g);
  let n = 0; parts.forEach(g => n += g.attributes.position.count);
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
  let o = 0;
  for (const g of parts) {
    g.computeVertexNormals();
    pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  return out;
}
export { mergeGeoms };
