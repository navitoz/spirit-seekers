// Mundo 1: Valle Verde — terreno, agua, vegetación, cielo y ciclo día/noche.
import * as THREE from 'three';
import { fbm, perlin, rng, smooth, lerp, clamp } from './noise.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { detailTex, leafTex, texturize, TRI_GLSL, TRI_VERT, STYLE } from './textures.js';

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
// zonas especiales fuera de la isla (p. ej. el Jardín de las Luciérnagas o la cueva) pueden dar su propia altura
let heightOverride = null;
export function setHeightOverride(fn) { heightOverride = fn; }
export function height(x, z) {
  if (heightOverride) { const o = heightOverride(x, z); if (o !== null) return o; }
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


// Caminos de tierra que unen el campamento con cada zona
export const PATHS = [
  [[18, 52], [12, 30], [6, 0], [2, -40], [-2, -80], [0, -112]],
  [[18, 52], [-8, 60], [-30, 58], [-44, 54]],
  [[18, 52], [42, 66], [62, 80], [76, 88]],
  [[12, 30], [40, 10], [62, -22], [82, -48]],
  [[6, 0], [-28, -24], [-56, -50], [-78, -68]],
];
function segDist(px, pz, ax, az, bx, bz) {
  const vx = bx - ax, vz = bz - az, wx = px - ax, wz = pz - az;
  const t = Math.max(0, Math.min(1, (wx * vx + wz * vz) / (vx * vx + vz * vz)));
  return Math.hypot(px - (ax + vx * t), pz - (az + vz * t));
}
export function pathDist(x, z) {
  let d = 1e9;
  for (const p of PATHS) for (let i = 0; i < p.length - 1; i++) d = Math.min(d, segDist(x, z, p[i][0], p[i][1], p[i + 1][0], p[i + 1][1]));
  // ondulación natural del borde
  return d + perlin(x * 0.15, z * 0.15) * 1.2;
}

const C = (h) => new THREE.Color(h);
const COL = {
  grassA: C('#74c94e'), grassB: C('#459e3e'), forest: C('#2f7d39'), sand: C('#efdca6'),
  rock: C('#8f8c82'), rockDark: C('#605d58'), ash: C('#4a3530'), lavaRim: C('#a8452b'),
  meadow: C('#a9d85c'), meadowB: C('#dfe680'), wet: C('#4f8f5a'), under: C('#c9b27a'), path: C('#c8a06a'), pathB: C('#a9824f'),
};

export function colorAt(x, z, out = new THREE.Color()) {
  const h = height(x, z), s = slopeAt(x, z), n = fbm(x * 0.06, z * 0.06, 3) * 0.5 + 0.5;
  const tmp = new THREE.Color();
  out.copy(COL.grassA).lerp(COL.grassB, n);
  const vd = d2(x, z, PLACES.volcano), rd = d2(x, z, PLACES.rocks), md = d2(x, z, PLACES.meadow);
  out.lerp(COL.forest, smooth(70, 25, d2(x, z, PLACES.forest)) * 0.55);
  out.lerp(tmp.copy(COL.meadow).lerp(COL.meadowB, n), smooth(55, 25, md));
  out.lerp(COL.rock, smooth(60, 25, rd) * 0.7);
  out.lerp(COL.ash, smooth(60, 22, vd));
  out.lerp(COL.lavaRim, smooth(16, 8, vd));
  out.lerp(tmp.copy(COL.rock).lerp(COL.rockDark, n), smooth(0.7, 1.4, s));
  const pd = pathDist(x, z);
  out.lerp(tmp.copy(COL.path).lerp(COL.pathB, n), smooth(3.2, 1.6, pd) * (h > 1.4 ? 1 : 0));
  out.lerp(COL.wet, smooth(2.6, 1.6, h) * 0.6);
  out.lerp(COL.sand, smooth(1.5, 0.6, h));
  out.lerp(COL.under, smooth(-0.2, -2.5, h));
  return out;
}

export class World {
  constructor(scene) {
    this.scene = scene;
    this.time = 0.30;            // 0..1 (0.25 amanecer, 0.5 mediodía, 0.75 atardecer)
    this.dayLength = 480;        // segundos por día completo
    this.colliders = [];         // {x,z,r}
    this.grid = new Map();
    this.skyRef = { hor: { value: new THREE.Color() }, top: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3(0, 1, 0) } };
    this.uniforms = { uTime: { value: 0 }, uNight: { value: 0 }, uOver: { value: 0 }, uWet: { value: 0 }, uPlayer: { value: new THREE.Vector3(0, -99, 0) } };
    this.buildTerrain();
    this.buildWater();
    this.buildSky();
    this.buildLights();
    this.buildVegetation();
    this.buildLandmarks();
    this.buildFireflies();
    this.buildAmbience();
  }

  // ---------- Terreno ----------
  buildTerrain() {
    const seg = 260;
    const g = new THREE.PlaneGeometry(SIZE, SIZE, seg, seg);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position, cols = new Float32Array(pos.count * 3);
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      pos.setY(i, height(x, z));
      colorAt(x, z, c);
      cols.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    g.computeVertexNormals();
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: STYLE.clay ? 0.78 : 0.92, metalness: 0 });
    // detalle: variación de color suave para que el suelo no se vea plano
    const U = this.uniforms;
    if (!STYLE.clay) m.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = U.uTime; sh.uniforms.uNight = U.uNight; sh.uniforms.uOver = U.uOver; sh.uniforms.uWet = U.uWet;
      sh.uniforms.tGrass = { value: detailTex('grass') }; sh.uniforms.tDirt = { value: detailTex('dirt') }; sh.uniforms.tRock = { value: detailTex('rock') }; sh.uniforms.tSand = { value: detailTex('sand') };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vTW; varying vec3 vTN;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvW = (modelMatrix*vec4(transformed,1.)).xyz;')
        .replace('#include <project_vertex>', TRI_VERT + '\n#include <project_vertex>');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vW; varying vec3 vTW; varying vec3 vTN; uniform float uTime, uNight, uOver, uWet; float gPuddle, triD;
        uniform sampler2D tGrass, tDirt, tRock, tSand; ${TRI_GLSL}
        float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hh(i),hh(i+vec2(1,0)),f.x), mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x), f.y); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          float d1 = vn(vW.xz*0.28), d2 = vn(vW.xz*1.7);
          diffuseColor.rgb *= 0.88 + 0.2*d1 + 0.08*d2;
          // capas de textura: pasto, tierra, arena y roca en las pendientes
          { vec3 bc = diffuseColor.rgb;
            float gD = texture2D(tGrass, vW.xz*0.21).r*0.7 + texture2D(tGrass, vW.xz*0.047 + 0.3).r*0.3;
            float dD = texture2D(tDirt, vW.xz*0.26).r*0.7 + texture2D(tDirt, vW.xz*0.06).r*0.3;
            float rD = triS(tRock, vW*0.1, vTN);
            float sD = texture2D(tSand, vW.xz*0.45).r;
            float grassy = smoothstep(0.0, 0.09, bc.g - bc.r);
            float rocky = smoothstep(0.42, 0.62, 1.0 - vTN.y);
            float sandy = smoothstep(1.7, 0.7, vW.y) * (1.0 - rocky);
            triD = mix(dD, gD, grassy); triD = mix(triD, sD, sandy); triD = mix(triD, rD, rocky);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.55, 0.52, 0.47) * (0.75 + d1*0.4), rocky * 0.75);
            diffuseColor.rgb *= mix(1.0, triD / 0.6, 0.5);
            // luz que ondula en el fondo del agua (cáusticas)
            float uw = smoothstep(-0.05, -0.8, vW.y);
            vec2 cq = vW.xz*0.55;
            float ca = pow(1.0 - abs(vn(cq + uTime*0.35) - vn(cq*1.3 - uTime*0.28 + 5.0)), 7.0);
            diffuseColor.rgb += vec3(0.6, 0.9, 1.0) * ca * 0.35 * uw * (1.0 - uNight*0.8) * smoothstep(-9.0, -1.0, vW.y); }
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(1.08,1.04,0.86), smoothstep(0.55,0.8,d1)*0.5);
          // sombras de nubes que se mueven por el suelo
          vec2 cp = vW.xz*0.010 + uTime*vec2(0.010, 0.004);
          float cn = vn(cp)*0.6 + vn(cp*2.3 + 7.0)*0.4;
          diffuseColor.rgb *= 1.0 - smoothstep(0.48, 0.68, cn) * 0.3 * (1.0-uNight) * (1.0-uOver);
          // suelo mojado y charcos
          gPuddle = smoothstep(0.58, 0.72, vn(vW.xz*0.09 + 3.0)) * smoothstep(0.3, 1.0, uWet);
          diffuseColor.rgb *= 1.0 - uWet*0.28 - gPuddle*0.25;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.32,0.38,0.42)*0.6, gPuddle*0.35);`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          { float fade = smoothstep(60.0, 6.0, length(vViewPosition));
            normal = triBump(-vViewPosition, normal, vec2(dFdx(triD), dFdy(triD)) * 0.8 * fade * (1.0 - gPuddle), faceDirection); }`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
          roughnessFactor = mix(roughnessFactor, 0.55, uWet*0.6); roughnessFactor = mix(roughnessFactor, 0.06, gPuddle);`);
    };
    m.customProgramCacheKey = () => 'terrain-v4';
    this.terrain = new THREE.Mesh(g, m);
    this.terrain.receiveShadow = true;
    this.scene.add(this.terrain);

    // mapa de alturas para la espuma del agua
    const N = 256, data = new Uint8Array(N * N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = (i + 0.5) / N * SIZE - SIZE / 2, z = (j + 0.5) / N * SIZE - SIZE / 2;
      data[j * N + i] = Math.max(0, Math.min(255, Math.round((height(x, z) + 20) / 60 * 255)));
    }
    this.heightTex = new THREE.DataTexture(data, N, N, THREE.RedFormat, THREE.UnsignedByteType);
    this.heightTex.magFilter = this.heightTex.minFilter = THREE.LinearFilter; this.heightTex.needsUpdate = true;
  }

  // ---------- Agua con orilla, espuma y profundidad ----------
  buildWater() {
    const g = new THREE.PlaneGeometry(2400, 2400, 1, 1);
    g.rotateX(-Math.PI / 2);
    const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.08, metalness: 0.05, transparent: true, opacity: 0.9 });
    const u = this.uniforms, ht = this.heightTex;
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = u.uTime; sh.uniforms.uNight = u.uNight; sh.uniforms.uHeight = { value: ht };
      sh.uniforms.uWet = u.uWet; sh.uniforms.uOver = u.uOver; sh.uniforms.uSkyHor = this.skyRef.hor; sh.uniforms.uSkyTop = this.skyRef.top; sh.uniforms.uSunDir = this.skyRef.sunDir;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvW = (modelMatrix*vec4(transformed,1.)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
          varying vec3 vW; uniform float uTime, uNight, uWet, uOver; uniform sampler2D uHeight; uniform vec3 uSkyHor, uSkyTop, uSunDir;
          float wh(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
          float wn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(wh(i),wh(i+vec2(1,0)),f.x), mix(wh(i+vec2(0,1)),wh(i+vec2(1,1)),f.x), f.y); }
          vec2 wDet;
          float terrH(){ vec2 uv = vW.xz/${SIZE.toFixed(1)} + 0.5; if (uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.) return -20.; return texture2D(uHeight, uv).r*60. - 20.; }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          float depth = max(0.0, -terrH());
          vec3 shallow = vec3(0.36, 0.86, 0.84), mid = vec3(0.13, 0.6, 0.78), deep = vec3(0.06, 0.3, 0.55);
          vec3 wc = mix(shallow, mid, smoothstep(0.0, 3.0, depth));
          wc = mix(wc, deep, smoothstep(3.0, 14.0, depth));
          float n = wn(vW.xz*0.6 + vec2(uTime*0.3, uTime*0.2)) * 0.5 + wn(vW.xz*1.7 - uTime*0.4) * 0.5;
          float foam = smoothstep(0.9, 0.0, depth + (n-0.5)*0.7) * (0.6 + 0.4*sin(depth*9.0 - uTime*2.5));
          foam = max(foam, smoothstep(0.82, 0.95, n) * smoothstep(1.5, 0.3, depth));
          diffuseColor.rgb = mix(wc, vec3(1.0), clamp(foam, 0.0, 1.0));
          diffuseColor.a = mix(0.55, 0.93, smoothstep(0.0, 4.0, depth)) + foam*0.3;`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          float w1 = sin(vW.x*0.35+uTime*1.3)+sin(vW.z*0.42-uTime*1.1)+sin((vW.x+vW.z)*0.21+uTime*0.7);
          float w2 = cos(vW.x*0.31-uTime*1.0)+cos(vW.z*0.27+uTime*1.4);
          // gotas de lluvia: pequeñas ondas
          vec2 rc = floor(vW.xz*1.3), rf = fract(vW.xz*1.3) - 0.5;
          float rt = fract(uTime*0.9 + wh(rc)*7.0), rr = length(rf);
          float ring = sin((rr - rt*0.5)*40.0) * smoothstep(0.5, 0.0, abs(rr - rt*0.5)*6.0) * (1.0 - rt) * step(0.35, wh(rc + 3.1));
          // ondas pequeñas que se mueven en dos direcciones (detalle cercano)
          vec2 q1 = vW.xz*1.6 + vec2(uTime*0.45, uTime*0.3), q2 = vW.xz*3.1 - vec2(uTime*0.35, -uTime*0.5);
          float e = 0.15;
          vec2 g1 = vec2(wn(q1 + vec2(e,0.)) - wn(q1 - vec2(e,0.)), wn(q1 + vec2(0.,e)) - wn(q1 - vec2(0.,e)));
          vec2 g2 = vec2(wn(q2 + vec2(e,0.)) - wn(q2 - vec2(e,0.)), wn(q2 + vec2(0.,e)) - wn(q2 - vec2(0.,e)));
          vec2 gg = (g1*0.9 + g2*0.6) * smoothstep(80.0, 5.0, length(vViewPosition));
          wDet = gg;
          normal = normalize(normal + vec3(w1*0.04 + rf.x*ring*0.6*uWet + gg.x*0.5, 0.0, w2*0.04 + rf.y*ring*0.6*uWet + gg.y*0.5));`)
        .replace('#include <dithering_fragment>', `#include <dithering_fragment>
          float sp = pow(max(0.0, sin(vW.x*1.7+uTime*2.)*sin(vW.z*1.9-uTime*1.7)), 24.0);
          gl_FragColor.rgb += sp*0.22*(1.0-uNight*0.7)*(1.0-uOver);
          // reflejo del cielo (más fuerte al mirar de lado) y brillo del sol sobre las olas
          vec3 V = normalize(cameraPosition - vW);
          vec3 Nw = normalize(vec3(w1*0.06 + wDet.x*0.9, 1.0, w2*0.06 + wDet.y*0.9));
          float fres = pow(1.0 - clamp(dot(V, Nw), 0.0, 1.0), 4.0);
          vec3 R = reflect(-V, Nw);
          vec3 skyC = mix(uSkyHor, uSkyTop, clamp(R.y*1.6, 0.0, 1.0));
          gl_FragColor.rgb = mix(gl_FragColor.rgb, skyC, fres*0.65);
          float glint = pow(max(dot(R, normalize(uSunDir)), 0.0), 220.0);
          gl_FragColor.rgb += vec3(1.0,0.9,0.7) * glint * 4.0 * (1.0-uNight) * (1.0-uOver) * step(0.0, uSunDir.y);
          gl_FragColor.a = max(gl_FragColor.a, fres*0.9);`);
    };
    m.customProgramCacheKey = () => 'water-v4';
    this.water = new THREE.Mesh(g, m);
    this.water.position.y = 0;
    this.scene.add(this.water);
  }

  // ondas circulares sobre el agua (al nadar, cuando algo cae al agua)
  ripple(x, z, size = 1) {
    if (!this.ripples) { this.ripples = []; this.rippleGeo = new THREE.RingGeometry(0.82, 1, 40).rotateX(-Math.PI / 2); }
    let rp = this.ripples.find(q => q.t >= q.life);
    if (!rp) {
      if (this.ripples.length > 40) return;
      const m = new THREE.Mesh(this.rippleGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
      m.renderOrder = 2; this.scene.add(m); rp = { m, t: 0, life: 1 }; this.ripples.push(rp);
    }
    rp.m.position.set(x, 0.04, z); rp.t = 0; rp.life = 1.1 + size * 0.4; rp.size = size; rp.m.visible = true;
  }
  updateRipples(dt) {
    if (!this.ripples) return;
    for (const q of this.ripples) {
      if (q.t >= q.life) { q.m.visible = false; continue; }
      q.t += dt; const k = q.t / q.life;
      q.m.scale.setScalar(0.3 + k * 2.2 * q.size); q.m.material.opacity = (1 - k) * 0.55;
    }
  }

  // ---------- Cielo ----------
  buildSky() {
    const g = new THREE.SphereGeometry(1400, 32, 16);
    this.skyU = {
      top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, bot: { value: new THREE.Color() },
      sunDir: this.skyRef.sunDir, night: { value: 0 },
      over: { value: 0 }, rainbow: { value: 0 }, aurora: { value: 0 }, flash: { value: 0 }, uTime: this.uniforms.uTime,
    };
    this.skyU.top = this.skyRef.top; this.skyU.hor = this.skyRef.hor;
    const m = new THREE.ShaderMaterial({
      uniforms: this.skyU, side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: `varying vec3 vD; void main(){ vD=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `uniform vec3 top,hor,bot,sunDir; uniform float night, over, rainbow, aurora, flash, uTime; varying vec3 vD;
        vec3 hue(float h){ return clamp(abs(mod(h*6.0+vec3(0.,4.,2.),6.)-3.)-1., 0., 1.); }
        void main(){ float y=vD.y; vec3 c = y>0. ? mix(hor,top,pow(y,0.5)) : mix(hor,bot,pow(-y,0.4));
          float sd=max(dot(vD,sunDir),0.); c += (vec3(1.,.85,.6)*pow(sd,900.)*6.*(1.-over) + vec3(1.,.72,.45)*pow(sd,6.)*.4*(1.-over*.6))*(1.-night);
          // arcoíris alrededor del punto opuesto al sol
          float ang = degrees(acos(clamp(dot(vD,-sunDir),-1.,1.)));
          float rb = (ang - 40.0) / 3.0;
          c += hue(clamp(1.0 - rb, 0.0, 1.0)*0.8) * smoothstep(0.0,0.15,rb) * smoothstep(1.0,0.85,rb) * rainbow * 0.5 * smoothstep(-0.02, 0.12, y);
          // aurora boreal
          if (aurora > 0.01 && y > 0.05) {
            float a = atan(vD.z, vD.x);
            float band = sin(a*3.0 + sin(a*5.0 + uTime*0.15)*1.2 + uTime*0.04);
            float cur = smoothstep(0.2, 1.0, band) * smoothstep(0.1, 0.28, y) * smoothstep(0.8, 0.35, y);
            float streak = 0.55 + 0.45*sin(a*90.0 + sin(a*13.0)*4.0 + uTime*0.6);
            vec3 ac = mix(vec3(0.15,1.0,0.6), vec3(0.65,0.35,1.0), smoothstep(0.2, 0.55, y));
            c += ac * cur * streak * aurora * 0.55;
          }
          c += vec3(0.7,0.75,1.0) * flash * 0.6;
          float md=max(dot(vD,-sunDir),0.); c += vec3(.85,.9,1.)*smoothstep(.9994,.9997,md)*2.5*night + vec3(.4,.5,.9)*pow(md,30.)*.25*night;
          c += vec3(.25,.15,.45)*pow(1.-abs(y),6.)*night*.5;
          gl_FragColor=vec4(c,1.); }`,
    });
    this.sky = new THREE.Mesh(g, m);
    this.sky.renderOrder = -1;
    this.scene.add(this.sky);

    const r = rng(7), n = 2600, sp = new Float32Array(n * 3), ss = new Float32Array(n);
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
      vertexShader: `attribute float seed; varying float vA; varying float vS; uniform float uTime,uNight; void main(){ vS=seed; vA=uNight*(0.45+0.55*sin(uTime*2.+seed*60.)); gl_PointSize=1.5+seed*2.8; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `varying float vA; varying float vS; void main(){ float d=length(gl_PointCoord-.5); vec3 c = mix(vec3(1.,.95,.85), vec3(.75,.85,1.), vS); gl_FragColor=vec4(c,vA*smoothstep(.5,0.,d)); }`,
    });
    this.stars = new THREE.Points(sg, this.starMat);
    this.stars.renderOrder = -1;
    this.scene.add(this.stars);

    // nubes esponjosas
    this.clouds = new THREE.Group();
    const cm = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: true, opacity: 0.95, emissive: 0x6070a0, emissiveIntensity: 0.25 });
    const cg = new THREE.SphereGeometry(1, 16, 12);
    for (let i = 0; i < 20; i++) {
      const cl = new THREE.Group();
      const k = 4 + Math.floor(r() * 4);
      for (let j = 0; j < k; j++) {
        const b = new THREE.Mesh(cg, cm);
        const s = 5 + r() * 7 + (j === Math.floor(k / 2) ? 4 : 0); b.scale.set(s * 1.3, s * 0.75, s);
        b.position.set((j - k / 2) * 7 + r() * 3, r() * 2.5 - (s > 10 ? -2 : 0), r() * 6 - 3);
        cl.add(b);
      }
      const a = r() * Math.PI * 2, rad = 60 + r() * 260;
      cl.position.set(Math.cos(a) * rad, 75 + r() * 35, Math.sin(a) * rad);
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
    const sc = this.sun.shadow.camera; sc.left = -60; sc.right = 60; sc.top = 60; sc.bottom = -60; sc.near = 1; sc.far = 280;
    this.sun.shadow.bias = -0.0005; this.sun.shadow.normalBias = 0.05; this.sun.shadow.radius = 3;
    this.scene.add(this.sun, this.sun.target);
    this.scene.fog = new THREE.Fog(0xbfe3f2, 90, 520);
  }

  // ---------- Vegetación ----------
  buildVegetation() {
    const r = rng(42);
    const dummy = new THREE.Object3D();
    const onPath = (x, z, w = 3.5) => pathDist(x, z) < w;

    // copa de árbol suave: varias esferas deformadas con degradado (oscuro abajo, claro arriba)
    const blob = (rad, x, y, z, seed) => {
      const g = STYLE.clay ? new THREE.SphereGeometry(rad, 9, 7) : new THREE.SphereGeometry(rad, 14, 10);
      const p = g.attributes.position, col = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) {
        const v = new THREE.Vector3().fromBufferAttribute(p, i);
        const n = perlin(v.x * 1.3 + seed, v.y * 1.3 + v.z * 1.1) * 0.22 + perlin(v.x * 3 + seed, v.z * 3) * 0.06;
        v.multiplyScalar(1 + n); v.y *= 0.88;
        p.setXYZ(i, v.x + x, v.y + y, v.z + z);
        const k = 0.62 + smooth(-rad, rad, v.y) * 0.5 + n * 0.4;
        col.set([k, k, k * 0.95], i * 3);
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      g.deleteAttribute('uv'); g.computeVertexNormals();
      return g;
    };
    const CROWN = [[2.0, 0, 4.5, 0], [1.5, 1.1, 3.7, 0.5], [1.4, -1.0, 3.9, -0.5], [1.25, 0.2, 5.6, -0.4], [1.2, -0.3, 3.5, 1.1]];
    const darken = (g, k) => { const c = g.attributes.color.array; for (let i = 0; i < c.length; i++) c[i] *= k; return g; };
    const roundCrown = darken(mergeGeoms(CROWN.map(([rad, x, y, z], i) => blob(rad * 0.92, x, y, z, i + 1))), 0.72);
    // racimos de hojas: tarjetas con textura de hojas repartidas por la superficie de la copa
    const leafCards = (blobs, count, size, seed, opts = {}) => {
      const R = rng(seed), P = [], N = [], U = [], Cc = [], I = [];
      const tot = blobs.reduce((a, b) => a + b[0] * b[0], 0);
      const v = new THREE.Vector3(), t1 = new THREE.Vector3(), t2 = new THREE.Vector3(), nn = new THREE.Vector3();
      for (let k = 0; k < count; k++) {
        let pick = R() * tot, b = blobs[0]; for (const bb of blobs) { pick -= bb[0] * bb[0]; if (pick <= 0) { b = bb; break; } }
        const [rad, bx, by, bz] = b;
        const u = R() * 2 - 1, a = R() * 6.283, q = Math.sqrt(1 - u * u);
        nn.set(q * Math.cos(a), opts.flatY ? u * 0.6 : u, q * Math.sin(a)).normalize();
        if (opts.down) nn.y = Math.min(nn.y, -0.1);
        const rr = rad * (0.78 + R() * 0.3);
        v.set(bx + nn.x * rr, by + nn.y * rr * 0.88, bz + nn.z * rr);
        // orientación: casi de frente a la normal, con giro al azar
        const fn = nn.clone().add(new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(0.9)).normalize();
        t1.set(0, 1, 0).cross(fn); if (t1.lengthSq() < 0.01) t1.set(1, 0, 0); t1.normalize(); t2.copy(fn).cross(t1).normalize();
        const rot = R() * 6.283, cs = Math.cos(rot), sn = Math.sin(rot);
        const ax = t1.clone().multiplyScalar(cs).addScaledVector(t2, sn), ay = t1.clone().multiplyScalar(-sn).addScaledVector(t2, cs);
        const sz = size * (0.75 + R() * 0.5) * 0.5;
        const kcol = (0.55 + smooth(by - rad, by + rad, v.y) * 0.55) * (0.9 + R() * 0.2);
        const base = P.length / 3;
        for (const [sx, sy, uu, vv] of [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, 1, 0, 1]]) {
          P.push(v.x + (ax.x * sx + ay.x * sy) * sz, v.y + (ax.y * sx + ay.y * sy) * sz, v.z + (ax.z * sx + ay.z * sy) * sz);
          N.push(nn.x, nn.y, nn.z); U.push(uu, vv); Cc.push(kcol, kcol, kcol * 0.96);
        }
        I.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3)); g.setIndex(I);
      return g;
    };
    const roundCards = leafCards(CROWN, 150, 1.55, 3);
    const cone = (r0, h, y) => {
      const g = new THREE.ConeGeometry(r0, h, 14, 3, true); g.translate(0, y, 0);
      const p = g.attributes.position, col = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) {
        const yy = p.getY(i) - y; const k = 0.6 + smooth(-h / 2, h / 2, yy) * 0.55;
        // borde inferior ondulado y caído
        if (yy < -h / 2 + 0.01) { const a = Math.atan2(p.getZ(i), p.getX(i)); p.setY(i, p.getY(i) - 0.25 - Math.sin(a * 7) * 0.12); }
        col.set([k, k, k], i * 3);
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.deleteAttribute('uv'); g.computeVertexNormals();
      return g;
    };
    const PINE = [[2.3, 3.0, 3.0], [1.85, 2.7, 4.5], [1.35, 2.3, 5.9], [0.8, 1.8, 7.1]];
    const pineG = darken(mergeGeoms(PINE.map(([a, b, c]) => cone(a * 0.9, b, c))), 0.8);
    // ramas de agujas colgando del borde de cada piso del pino
    const pineCards = (() => {
      const R = rng(9), P = [], N = [], U = [], Cc = [], I = [];
      for (const [r0, h, y] of PINE) {
        const n = Math.round(r0 * 13);
        for (let k = 0; k < n * 2; k++) {
          const a = (k / n) * 3.1416 + R() * 0.3, lower = k < n;
          const rr = r0 * (lower ? 0.55 : 0.3), yy = y + (lower ? -h * 0.45 : h * 0.02);
          const out = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), side = new THREE.Vector3(-out.z, 0, out.x);
          const len = r0 * (lower ? 0.75 : 0.6) * (0.85 + R() * 0.3), w = len * 0.38, droop = lower ? -0.55 : -0.25;
          const root = new THREE.Vector3(out.x * rr, yy, out.z * rr);
          const dir = out.clone().multiplyScalar(len); dir.y = droop * len;
          const base = P.length / 3, nn = out.clone().multiplyScalar(0.5).add(new THREE.Vector3(0, 1, 0)).normalize();
          for (const [s1, t, uu, vv] of [[-1, 0, 0, 1], [1, 0, 1, 1], [1, 1, 1, 0], [-1, 1, 0, 0]]) {
            P.push(root.x + side.x * s1 * w + dir.x * t, root.y + dir.y * t + (t ? 0 : 0.15), root.z + side.z * s1 * w + dir.z * t);
            N.push(nn.x, nn.y, nn.z); U.push(uu, vv); const kc = (0.6 + (y / 8) * 0.5) * (0.9 + R() * 0.2); Cc.push(kc, kc, kc);
          }
          I.push(base, base + 1, base + 2, base, base + 2, base + 3);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3)); g.setIndex(I);
      return g;
    })();
    const trunkG = (() => {
      const g = new THREE.CylinderGeometry(0.26, 0.5, 3.6, 10, 4); g.translate(0, 1.8, 0);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) + Math.sin(y * 0.9) * 0.12); if (y < 0.4) { p.setX(i, p.getX(i) * 1.35); p.setZ(i, p.getZ(i) * 1.35); } }
      g.computeVertexNormals(); g.deleteAttribute('uv');
      const col = new Float32Array(p.count * 3).fill(1); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      return g;
    })();
    const deadG = mergeGeoms([
      new THREE.CylinderGeometry(0.08, 0.22, 2.2, 6).rotateZ(0.7).translate(0.7, 3.3, 0),
      new THREE.CylinderGeometry(0.08, 0.2, 1.8, 6).rotateZ(-0.8).translate(-0.6, 3.6, 0.1),
    ].map(g => { g.deleteAttribute('uv'); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); return g; }));

    const leafMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
    // luz que atraviesa las hojas (falso subsurface) para que las copas se vean suaves y vivas
    leafMat.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float rim = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 2.0);
        totalEmissiveRadiance += diffuseColor.rgb * (0.08 + rim * 0.22);`);
    };
    this.addWind(leafMat, 0.1);
    texturize(leafMat, 'leaf');
    // material de las hojas sueltas (con transparencia recortada)
    const cardMat = (tex) => {
      const m = new THREE.MeshStandardMaterial({ map: tex, vertexColors: true, roughness: 0.8, alphaTest: 0.45, side: THREE.DoubleSide });
      m.onBeforeCompile = (sh) => {
        sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          totalEmissiveRadiance += diffuseColor.rgb * 0.12;`);
      };
      this.addWind(m, 0.12);
      return m;
    };
    const roundLeafMat = cardMat(leafTex('round')), pineLeafMat = cardMat(leafTex('pine'));
    const trunkMat = texturize(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, vertexColors: true }), 'bark');

    const spots = { round: [], pine: [], dead: [] };
    for (let i = 0; i < 9000 && spots.round.length + spots.pine.length + spots.dead.length < 1400; i++) {
      const x = (r() - 0.5) * SIZE * 0.82, z = (r() - 0.5) * SIZE * 0.82;
      const h = height(x, z); if (h < 2 || slopeAt(x, z) > 0.9) continue;
      if (Math.hypot(x - PLACES.camp.x, z - PLACES.camp.z) < 20) continue;
      if (Math.hypot(x - PLACES.dungeon.x, z - PLACES.dungeon.z) < 16) continue;
      if (Math.hypot(x - PLACES.grove.x, z - PLACES.grove.z) < 12 || nearChest(x, z) || onPath(x, z, 4)) continue;
      const zn = zoneAt(x, z);
      const dens = fbm(x * 0.02 + 9, z * 0.02, 3) * 0.5 + 0.5;
      const p = { planta: 0.75, tierra: 0.25, viento: 0.06, fuego: 0.18, agua: 0.25 }[zn] * smooth(0.25, 0.6, dens + (zn === 'planta' ? 0.15 : 0));
      if (r() > p) continue;
      const s = 0.8 + r() * 0.7;
      const kind = zn === 'fuego' ? 'dead' : (zn === 'tierra' || h > 14) ? (r() < 0.8 ? 'pine' : 'round') : (r() < 0.2 ? 'pine' : 'round');
      spots[kind].push({ x, z, y: h - 0.2, s, rot: r() * 6.28, zn });
      this.addCollider(x, z, 0.6 * s);
    }
    this.treeSpots = [...spots.round.map(t => ({ ...t, kind: 'round', crown: 3.6 * t.s })), ...spots.pine.map(t => ({ ...t, kind: 'pine', crown: 3.0 * t.s }))];
    const leafColors = {
      round: ['#5cb043', '#68bf4b', '#4a9e3c', '#80c94f', '#f0b042', '#e0704f', '#f7a8c8'],
      pine: ['#2f7a4a', '#2a6b45', '#3d8a52'],
    };
    const makeInst = (geom, mat, list, colorFn, shadow = true) => {
      const im = new THREE.InstancedMesh(geom, mat, list.length);
      list.forEach((t, i) => {
        dummy.position.set(t.x, t.y, t.z); dummy.rotation.set(t.tilt || 0, t.rot, 0); dummy.scale.setScalar(t.s); if (t.sy) dummy.scale.y *= t.sy; dummy.updateMatrix();
        im.setMatrixAt(i, dummy.matrix);
        if (colorFn) im.setColorAt(i, colorFn(t));
      });
      im.castShadow = shadow; im.receiveShadow = true;
      this.scene.add(im); return im;
    };
    const pick = (arr) => new THREE.Color(arr[Math.floor(r() * arr.length)]);
    const all = [...spots.round, ...spots.pine, ...spots.dead];
    makeInst(trunkG, trunkMat, all, () => new THREE.Color('#9a6a45').offsetHSL(0, 0, (r() - 0.5) * 0.1));
    for (const t of spots.round) { const rr = r(); t.col = pick(leafColors.round.slice(0, t.zn === 'planta' && rr < 0.14 ? 7 : 4)).offsetHSL((r() - 0.5) * 0.03, 0, (r() - 0.5) * 0.06); }
    for (const t of spots.pine) t.col = pick(leafColors.pine);
    makeInst(roundCrown, leafMat, spots.round, (t) => t.col);
    if (!STYLE.clay) makeInst(roundCards, roundLeafMat, spots.round, (t) => t.col);
    makeInst(pineG, leafMat, spots.pine, (t) => t.col);
    if (!STYLE.clay) makeInst(pineCards, pineLeafMat, spots.pine, (t) => t.col.clone().multiplyScalar(1.1));
    makeInst(deadG, texturize(new THREE.MeshStandardMaterial({ color: 0x3b2a24, vertexColors: true }), 'bark'), spots.dead);

    // Arbustos
    const bushG = mergeGeoms([blob(0.9, 0, 0.55, 0, 7), blob(0.7, 0.7, 0.45, 0.2, 8), blob(0.65, -0.6, 0.4, -0.2, 9)]);
    const bushes = [];
    for (let i = 0; i < 8000 && bushes.length < 900; i++) {
      const x = (r() - 0.5) * SIZE * 0.8, z = (r() - 0.5) * SIZE * 0.8, h = height(x, z);
      if (h < 1.8 || onPath(x, z) || nearChest(x, z) || Math.hypot(x - PLACES.camp.x, z - PLACES.camp.z) < 12) continue;
      const zn = zoneAt(x, z); if (zn === 'fuego') continue;
      if (r() > { planta: 0.5, viento: 0.25, agua: 0.35, tierra: 0.15 }[zn]) continue;
      bushes.push({ x, z, y: h - 0.15, s: 0.6 + r() * 0.8, rot: r() * 6.28, zn, sy: 0.8 + r() * 0.4 });
    }
    for (const b of bushes) b.col = pick(b.zn === 'viento' ? ['#8fcf4f', '#a3d95a'] : ['#3f9a3c', '#4fa843', '#5cb043', '#3a8a46']).offsetHSL(0, 0, (r() - 0.5) * 0.06);
    darken(bushG, 0.8);
    makeInst(bushG, leafMat, bushes, (t) => t.col, !STYLE.clay);
    if (!STYLE.clay) makeInst(leafCards([[0.9, 0, 0.55, 0], [0.7, 0.7, 0.45, 0.2], [0.65, -0.6, 0.4, -0.2]], 46, 0.95, 21, { flatY: true }), roundLeafMat, bushes, (t) => t.col, false);
    // bayas en algunos arbustos
    const berryG = new THREE.SphereGeometry(0.09, 8, 6);
    const berries = [];
    for (const b of bushes) if (r() < 0.3) for (let k = 0; k < 5; k++) { const a = r() * 6.28; berries.push({ x: b.x + Math.cos(a) * 0.7 * b.s, z: b.z + Math.sin(a) * 0.7 * b.s, y: b.y + (0.5 + r() * 0.6) * b.s, s: 1, rot: 0 }); }
    makeInst(berryG, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, emissive: 0x401010 }), berries, () => pick(['#ff4a6a', '#ff7a3a', '#c05aff']), false);

    // Rocas redondeadas con musgo
    const rockGeo = (moss) => {
      const g = new THREE.SphereGeometry(1, 14, 10); const p = g.attributes.position, col = new Float32Array(p.count * 3);
      const mossC = new THREE.Color('#6fae4a'), base = new THREE.Color(1, 1, 1), tc = new THREE.Color();
      for (let i = 0; i < p.count; i++) {
        const v = new THREE.Vector3().fromBufferAttribute(p, i);
        const n = perlin(v.x * 1.6 + 3, v.z * 1.6 + v.y) * 0.28 + perlin(v.x * 4, v.y * 4) * 0.06;
        v.multiplyScalar(1 + n); v.y = v.y * 0.62; p.setXYZ(i, v.x * 1.1, v.y, v.z);
        tc.copy(base).multiplyScalar(0.8 + n);
        if (moss) tc.lerp(mossC, smooth(0.25, 0.5, v.y + n * 0.3));
        col.set([tc.r, tc.g, tc.b], i * 3);
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.deleteAttribute('uv'); g.computeVertexNormals(); return g;
    };
    const rocksM = [], rocksF = [];
    for (let i = 0; i < 4000 && rocksM.length + rocksF.length < 420; i++) {
      const x = (r() - 0.5) * SIZE * 0.85, z = (r() - 0.5) * SIZE * 0.85, h = height(x, z);
      if (h < -1 || nearChest(x, z, 6) || onPath(x, z, 2.5)) continue;
      const zn = zoneAt(x, z);
      const p = { tierra: 0.6, fuego: 0.4, viento: 0.06, planta: 0.08, agua: 0.12 }[zn];
      if (r() > p) continue;
      const s = 0.5 + r() * (zn === 'tierra' ? 3.2 : 1.6);
      (zn === 'fuego' ? rocksF : rocksM).push({ x, z, y: h - s * 0.15, s, rot: r() * 6.28, zn });
      if (s > 1.2) this.addCollider(x, z, s * 0.9);
    }
    const rockMat = texturize(new THREE.MeshStandardMaterial({ roughness: 0.95, vertexColors: true }), 'rock');
    makeInst(rockGeo(true), rockMat, rocksM, () => new THREE.Color('#a19d92').offsetHSL(0, 0, (r() - 0.5) * 0.12));
    makeInst(rockGeo(false), rockMat, rocksF, () => new THREE.Color('#3a2b28').offsetHSL(0, 0, (r() - 0.5) * 0.08));

    // Setas del bosque
    const mushG = mergeGeoms([
      (() => { const g = new THREE.CylinderGeometry(0.06, 0.09, 0.35, 8).translate(0, 0.17, 0); g.deleteAttribute('uv'); const c = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < c.length; i += 3) c.set([0.95, 0.9, 0.8], i); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; })(),
      (() => { const g = new THREE.SphereGeometry(0.22, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.7, 1).translate(0, 0.33, 0); g.deleteAttribute('uv'); const c = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < c.length; i += 3) c.set([0.9, 0.28, 0.22], i); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; })(),
    ]);
    const mush = [];
    for (let i = 0; i < 6000 && mush.length < 500; i++) {
      const x = (r() - 0.5) * SIZE * 0.8, z = (r() - 0.5) * SIZE * 0.8, h = height(x, z);
      if (h < 2 || zoneAt(x, z) !== 'planta' || onPath(x, z)) continue;
      const c = this.treeSpots[Math.floor(r() * this.treeSpots.length)];
      if (r() < 0.5 && c) { const a = r() * 6.28; mush.push({ x: c.x + Math.cos(a) * 1.4, z: c.z + Math.sin(a) * 1.4, y: height(c.x + Math.cos(a) * 1.4, c.z + Math.sin(a) * 1.4), s: 0.7 + r() * 1.2, rot: r() * 6 }); }
      else mush.push({ x, z, y: h, s: 0.6 + r() * 1, rot: r() * 6 });
    }
    makeInst(mushG, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), mush, null, false);

    // Hierba que se mezcla con el color del suelo
    const bladeG = new THREE.BufferGeometry();
    const bv = [], bc = [];
    for (let k = 0; k < 5; k++) {
      const a = k * 1.26 + 0.3, ox = Math.cos(a) * 0.12, oz = Math.sin(a) * 0.12, w = 0.045, hgt = 0.3 + (k % 3) * 0.12;
      const px = Math.cos(a + 1.57) * w, pz = Math.sin(a + 1.57) * w;
      bv.push(ox - px, 0, oz - pz, ox + px, 0, oz + pz, ox + Math.cos(a) * 0.12, hgt, oz + Math.sin(a) * 0.12);
      bc.push(0.7, 0.7, 0.7, 0.7, 0.7, 0.7, 1.25, 1.3, 1.05);
    }
    bladeG.setAttribute('position', new THREE.Float32BufferAttribute(bv, 3));
    bladeG.setAttribute('color', new THREE.Float32BufferAttribute(bc, 3));
    bladeG.setAttribute('normal', new THREE.Float32BufferAttribute(bv.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
    const grassMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    this.addWind(grassMat, 0.35, 1.8);
    const grass = [];
    const tc = new THREE.Color();
    for (let i = 0; i < 120000 && grass.length < (STYLE.clay ? 11000 : 34000); i++) {
      const x = (r() - 0.5) * SIZE * 0.8, z = (r() - 0.5) * SIZE * 0.8, h = height(x, z);
      if (h < 1.8) continue;
      const zn = zoneAt(x, z);
      if (zn === 'fuego' || (zn === 'tierra' && r() < 0.7) || slopeAt(x, z) > 0.8 || onPath(x, z, 2.2)) continue;
      grass.push({ x, z, y: h - 0.05, s: 0.8 + r() * 0.8, rot: r() * 6.28, zn });
    }
    makeInst(bladeG, grassMat, grass, (t) => colorAt(t.x, t.z, tc).clone().multiplyScalar(1.05).offsetHSL((r() - 0.5) * 0.03, 0.05, (r() - 0.5) * 0.06), false);

    // Flores que brillan de noche
    const flowerG = mergeGeoms([
      (() => { const g = new THREE.CylinderGeometry(0.03, 0.03, 0.6, 5).translate(0, 0.3, 0); g.deleteAttribute('uv'); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(0.35), 3)); return g; })(),
      (() => { const g = new THREE.SphereGeometry(0.17, 10, 6).scale(1, 0.55, 1).translate(0, 0.65, 0); g.deleteAttribute('uv'); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); return g; })(),
    ]);
    this.flowerMat = new THREE.MeshStandardMaterial({ vertexColors: true, emissive: 0xffffff, emissiveIntensity: 0.05, roughness: 0.6 });
    this.flowerMat.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance *= diffuseColor.rgb;');
    };
    this.addWind(this.flowerMat, 0.25);
    const fl = [];
    for (let i = 0; i < 20000 && fl.length < 3200; i++) {
      const x = (r() - 0.5) * SIZE * 0.8, z = (r() - 0.5) * SIZE * 0.8, h = height(x, z);
      const zn = zoneAt(x, z);
      if (h < 2 || zn === 'fuego' || zn === 'tierra' || onPath(x, z, 2.5)) continue;
      if (r() > (zn === 'viento' ? 0.9 : 0.25)) continue;
      fl.push({ x, z, y: h, s: 0.45 + r() * 0.4, rot: r() * 6, zn });
    }
    this.flowerSpots = fl;
    makeInst(flowerG, this.flowerMat, fl, () => pick(['#ff7ab8', '#ffd84a', '#8fd0ff', '#c58cff', '#ffffff', '#ff9a5a']), false);
  }

  addWind(mat, amount, push = 0) {
    const u = this.uniforms;
    mat.onBeforeCompile = ((prev) => (sh) => {
      prev && prev(sh);
      sh.uniforms.uTime = u.uTime; sh.uniforms.uPlayer = u.uPlayer; sh.uniforms.uWet = u.uWet;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime, uWet; uniform vec3 uPlayer;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          #ifdef USE_INSTANCING
            vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
          #else
            vec3 ip = vec3(0.);
          #endif
          float sway = sin(uTime*1.6 + ip.x*0.15 + ip.z*0.1) * 0.6 + sin(uTime*3.1 + ip.z*0.3) * 0.25;
          transformed.x += sway * ${amount.toFixed(3)} * max(position.y, 0.) * (position.y > 2.5 ? 0.25 : 1.0);
          transformed.z += sway * ${(amount * 0.6).toFixed(3)} * max(position.y, 0.) * (position.y > 2.5 ? 0.25 : 1.0);
          ${push ? `// la hierba se aparta al pasar
          vec2 pd = ip.xz - uPlayer.xz; float pl = length(pd);
          float pk = smoothstep(${push.toFixed(2)}, 0.0, pl) * max(position.y, 0.) * step(abs(ip.y - uPlayer.y), 2.5);
          transformed.xz += normalize(pd + 0.0001) * pk * 0.9; transformed.y -= pk * 0.35;` : ''}`);
    })(mat.onBeforeCompile && mat.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile ? mat.onBeforeCompile : null);
    mat.customProgramCacheKey = () => 'wind-' + mat.uuid;
  }

  // ---------- Ambiente: polen dorado, mariposas, humo del volcán ----------
  buildAmbience() {
    const r = rng(5);
    // motas de polen alrededor del jugador
    const n = 420, p = new Float32Array(n * 3), sd = new Float32Array(n);
    for (let i = 0; i < n; i++) { p.set([r() * 60 - 30, r() * 10, r() * 60 - 30], i * 3); sd[i] = r(); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('seed', new THREE.BufferAttribute(sd, 1));
    this.motesU = { uTime: this.uniforms.uTime, uNight: this.uniforms.uNight, uFocus: { value: new THREE.Vector3() } };
    const m = new THREE.ShaderMaterial({
      uniforms: this.motesU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute float seed; uniform float uTime, uNight; uniform vec3 uFocus; varying float vA;
        void main(){ vec3 q = position + vec3(sin(uTime*0.3+seed*20.)*2., uTime*(0.15+seed*0.2), cos(uTime*0.25+seed*13.)*2.);
          q.xz = mod(q.xz - uFocus.xz + 30., 60.) - 30. + uFocus.xz; q.y = mod(q.y, 10.) + uFocus.y - 2.;
          vA = (0.55 - uNight*0.4) * (0.5+0.5*sin(uTime*2.+seed*40.));
          vec4 mv = modelViewMatrix*vec4(q,1.); gl_PointSize = min(18., 90./-mv.z); gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `varying float vA; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(1.,.92,.6, vA*smoothstep(.5,0.,d)); }`,
    });
    this.motes = new THREE.Points(g, m); this.motes.frustumCulled = false; this.scene.add(this.motes);

    // mariposas
    this.butterflies = [];
    const wingG = new THREE.CircleGeometry(0.22, 10).scale(1, 0.75, 1);
    for (let i = 0; i < 70; i++) {
      const f = this.flowerSpots[Math.floor(r() * this.flowerSpots.length)];
      const col = new THREE.Color(['#ffb03a', '#7fd0ff', '#ff7ab8', '#ffffff', '#c58cff', '#ffe066'][i % 6]);
      const wm = new THREE.MeshStandardMaterial({ color: col, side: THREE.DoubleSide, emissive: col, emissiveIntensity: 0.25, roughness: 0.6 });
      const b = new THREE.Group();
      const w1 = new THREE.Mesh(wingG, wm), w2 = new THREE.Mesh(wingG, wm);
      w1.position.x = 0.2; w2.position.x = -0.2; const p1 = new THREE.Group(), p2 = new THREE.Group(); p1.add(w1); p2.add(w2);
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.22, 3, 6), new THREE.MeshStandardMaterial({ color: 0x2a2030 })); body.rotation.x = Math.PI / 2;
      b.add(p1, p2, body);
      b.userData = { p1, p2, home: new THREE.Vector3(f.x, f.y + 1, f.z), seed: r() * 100 };
      b.position.copy(b.userData.home);
      this.scene.add(b); this.butterflies.push(b);
    }

    // humo del volcán
    this.smoke = [];
    const smokeTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); return t; })();
    const vp = PLACES.volcano, vy = height(vp.x, vp.z) + 2;
    for (let i = 0; i < 26; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, color: 0x5a5258, transparent: true, depthWrite: false, opacity: 0.5 }));
      s.userData = { t: i / 26, base: new THREE.Vector3(vp.x, vy, vp.z) };
      this.scene.add(s); this.smoke.push(s);
    }
  }

  updateAmbience(dt, f) {
    const t = this.uniforms.uTime.value, night = this.night;
    this.motesU.uFocus.value.copy(f);
    for (const b of this.butterflies) {
      const u = b.userData;
      const vis = night < 0.6 && b.position.distanceToSquared(f) < 90 * 90;
      b.visible = vis; if (!vis) continue;
      const k = t * 0.6 + u.seed;
      const want = u.home.clone().add(new THREE.Vector3(Math.sin(k) * 3 + Math.sin(k * 2.3) * 1.2, Math.sin(k * 1.7) * 0.6 + 0.3, Math.cos(k * 0.8) * 3));
      const prev = b.position.clone();
      b.position.lerp(want, Math.min(1, dt * 2));
      const d = b.position.clone().sub(prev); if (d.lengthSq() > 1e-6) b.rotation.y = Math.atan2(d.x, d.z);
      const flap = Math.sin(t * 22 + u.seed) * 0.9;
      u.p1.rotation.z = flap; u.p2.rotation.z = -flap;
    }
    for (const s of this.smoke) {
      const u = s.userData; u.t = (u.t + dt * 0.04) % 1;
      s.position.copy(u.base).add(new THREE.Vector3(Math.sin(u.t * 9 + t * 0.2) * 3 + u.t * 18, u.t * 55, Math.cos(u.t * 7) * 3));
      s.scale.setScalar(6 + u.t * 26);
      s.material.opacity = Math.sin(u.t * Math.PI) * (0.45 - night * 0.2);
      s.material.color.set(night > 0.5 ? '#3a2a30' : '#6a6268').lerp(new THREE.Color('#ff7a3a'), (1 - u.t) * 0.35 * (0.4 + night));
    }
  }

  // ---------- Lugares ----------
  buildLandmarks() {
    const stone = texturize(new THREE.MeshStandardMaterial({ color: 0xa8a294, roughness: 0.9, flatShading: true }), 'rock');
    const mossy = texturize(new THREE.MeshStandardMaterial({ color: 0x7f9a6a, roughness: 0.9, flatShading: true }), 'moss');

    // Campamento: círculo de piedras, fogata y tienda
    const camp = new THREE.Group();
    const cp = PLACES.camp; cp.y = height(cp.x, cp.z); camp.position.copy(cp);
    // menhires redondeados con musgo y runas que brillan de noche
    const menG = (() => {
      const g = new THREE.SphereGeometry(1, 20, 16); const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        const w = 0.55 + 0.12 * Math.sin(y * 3 + x * 2);
        p.setXYZ(i, x * w * (y < 0 ? 1.1 : 0.8 + 0.2 * (1 - y)), y * 1.6 + 1.3, z * w * 0.85);
      }
      g.computeVertexNormals(); return g;
    })();
    const mossCap = new THREE.SphereGeometry(0.62, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.45);
    this.runeMat = new THREE.MeshBasicMaterial({ color: 0x7ff0ff, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false });
    const runeG = new THREE.PlaneGeometry(0.5, 0.9);
    const smooth1 = texturize(new THREE.MeshStandardMaterial({ color: 0xb3ad9f, roughness: 0.85 }), 'rock');
    const mossM = texturize(new THREE.MeshStandardMaterial({ color: 0x6fa055, roughness: 1 }), 'moss');
    for (let i = 0; i < 10; i++) {
      const a = i / 10 * Math.PI * 2, sc = 0.9 + (i % 3) * 0.18;
      const g = new THREE.Group(); g.position.set(Math.cos(a) * 9, -0.3, Math.sin(a) * 9); g.rotation.set((i % 2 - 0.5) * 0.1, -a + Math.PI / 2, (i % 3 - 1) * 0.07); g.scale.setScalar(sc);
      const m = new THREE.Mesh(menG, smooth1); m.castShadow = true; m.receiveShadow = true; g.add(m);
      const mc = new THREE.Mesh(mossCap, mossM); mc.position.y = 2.75; mc.scale.set(0.9, 0.6, 0.75); g.add(mc);
      const rn = new THREE.Mesh(runeG, this.runeMat); rn.position.set(0, 1.4, 0.53); g.add(rn);
      camp.add(g);
      this.addCollider(cp.x + Math.cos(a) * 9, cp.z + Math.sin(a) * 9, 0.8);
    }
    const logs = new THREE.Group();
    const logM = texturize(new THREE.MeshStandardMaterial({ color: 0x6b4428, roughness: 1 }), 'bark');
    for (let i = 0; i < 5; i++) {
      const l = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 1.3, 4, 10), logM);
      l.rotation.z = Math.PI / 2 - 0.5; l.rotation.y = i * 1.26; l.position.set(Math.cos(i * 1.26) * 0.35, 0.35, -Math.sin(i * 1.26) * 0.35); logs.add(l);
    }
    const ringStones = new THREE.SphereGeometry(0.28, 10, 8);
    for (let i = 0; i < 11; i++) { const st = new THREE.Mesh(ringStones, smooth1); const a = i / 11 * Math.PI * 2; st.position.set(Math.cos(a) * 1.05, 0.08, Math.sin(a) * 1.05); st.scale.set(1, 0.65, 1.1); logs.add(st); }
    this.fire = new THREE.Mesh((() => { const g = new THREE.SphereGeometry(0.45, 18, 14); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 0.45, k = y > 0 ? 1 - y * 0.85 : 1; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } g.computeVertexNormals(); return g; })(), new THREE.MeshStandardMaterial({ color: 0xff8a2a, emissive: 0xff6a10, emissiveIntensity: 3, transparent: true, opacity: 0.85 }));
    this.fire.scale.set(1, 1.7, 1); this.fire.position.y = 0.75; logs.add(this.fire);
    this.fireLight = new THREE.PointLight(0xff8a3a, 10, 22, 1.6);
    this.fireLight.position.y = 1.6; logs.add(this.fireLight);
    camp.add(logs);
    this.firePos = cp.clone().add(new THREE.Vector3(0, 1, 0));
    // tienda redonda de tela con banderines y faroles
    const tent = new THREE.Group(); tent.position.set(5.5, 0, -4); tent.rotation.y = 0.6;
    const cloth = texturize(new THREE.MeshStandardMaterial({ color: 0xe8c48a, roughness: 0.9, side: THREE.DoubleSide }), 'fabric');
    const stripe = texturize(new THREE.MeshStandardMaterial({ color: 0xc8574a, roughness: 0.9 }), 'fabric');
    const body = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.5, 1.8, 28, 1, true), cloth); body.position.y = 0.9; tent.add(body);
    const roofG = new THREE.ConeGeometry(2.8, 2.4, 28, 4); { const p = roofG.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); const k = 1 - (y + 1.2) / 2.4; p.setX(i, p.getX(i) * (0.85 + 0.15 * Math.sqrt(Math.max(0, k)) + 0.04 * Math.sin(Math.atan2(p.getZ(i), p.getX(i)) * 8) * k)); p.setZ(i, p.getZ(i) * (0.85 + 0.15 * Math.sqrt(Math.max(0, k)) + 0.04 * Math.sin(Math.atan2(p.getZ(i), p.getX(i)) * 8) * k)); } roofG.computeVertexNormals(); }
    const roof = new THREE.Mesh(roofG, stripe); roof.position.y = 3.0; tent.add(roof);
    const door = new THREE.Mesh(new THREE.CircleGeometry(0.8, 20, 0, Math.PI), texturize(new THREE.MeshStandardMaterial({ color: 0x3a2418 }), 'wood')); door.position.set(0, 0.02, 2.51); door.rotation.z = 0; door.scale.y = 1.9; tent.add(door);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.6, 6), logM); pole.position.y = 4.8; tent.add(pole);
    this.flag = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.5, 8, 1), new THREE.MeshStandardMaterial({ color: 0x7ff0ff, emissive: 0x2a8a9a, side: THREE.DoubleSide })); this.flag.position.set(0.47, 5.3, 0); tent.add(this.flag);
    tent.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    camp.add(tent);
    // guirnalda de faroles entre menhires
    this.lanterns = [];
    const lanG = new THREE.SphereGeometry(0.16, 12, 10);
    for (let k = 0; k < 3; k++) {
      const a0 = (k * 3 + 1) / 10 * Math.PI * 2, a1 = (k * 3 + 2) / 10 * Math.PI * 2;
      const A = new THREE.Vector3(Math.cos(a0) * 9, 2.6, Math.sin(a0) * 9), B = new THREE.Vector3(Math.cos(a1) * 9, 2.6, Math.sin(a1) * 9);
      const pts = []; for (let t = 0; t <= 12; t++) { const v = A.clone().lerp(B, t / 12); v.y -= Math.sin(t / 12 * Math.PI) * 0.7; pts.push(v); }
      camp.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x3a2a1a })));
      for (let t = 2; t <= 10; t += 2) {
        const c = new THREE.Color().setHSL((k * 0.27 + t * 0.07) % 1, 0.8, 0.62);
        const lm = new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.6 });
        const l = new THREE.Mesh(lanG, lm); l.position.copy(pts[t]); l.position.y -= 0.18; camp.add(l); this.lanterns.push(lm);
      }
    }
    this.addCollider(cp.x + 5.5 * Math.cos(0) , cp.z - 4, 2.6);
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
    const roots = texturize(new THREE.MeshStandardMaterial({ color: 0x4a3324, flatShading: true }), 'bark');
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
    this.updateRipples(dt);
    this.time = (this.time + dt / this.dayLength) % 1;
    if (focus) this.uniforms.uPlayer.value.copy(focus);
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
    this.cloudMat.emissive.set('#6070a0').lerp(new THREE.Color('#ff9a6a'), dusk).lerp(new THREE.Color('#101530'), night);
    this.flowerMat.emissiveIntensity = 0.05 + night * 0.55;
    this.mushMat.emissiveIntensity = 0.6 + night * 2.2;
    this.portalMat.opacity = 0.25 + Math.sin(this.uniforms.uTime.value * 2) * 0.1;
    this.lavaMat.emissiveIntensity = 2.2 + Math.sin(this.uniforms.uTime.value * 1.3) * 0.4;
    const ut = this.uniforms.uTime.value;
    this.fire.scale.y = 1.7 + Math.sin(ut * 13) * 0.2; this.fire.scale.x = this.fire.scale.z = 1 + Math.sin(ut * 9.3) * 0.08;
    this.runeMat.opacity = night * (0.55 + Math.sin(ut * 1.7) * 0.2);
    for (let i = 0; i < this.lanterns.length; i++) this.lanterns[i].emissiveIntensity = 0.5 + night * (2.2 + Math.sin(ut * 2 + i) * 0.4);
    { const fp = this.flag.geometry.attributes.position; for (let i = 0; i < fp.count; i++) { const x = fp.getX(i) + 0.45; fp.setZ(i, Math.sin(ut * 5 - x * 6) * 0.08 * x); } fp.needsUpdate = true; }
    this.fireLight.intensity = 9 + Math.sin(this.uniforms.uTime.value * 17) * 2 + night * 12;
    this.sky.position.copy(f); this.stars.position.copy(f);
    for (const c of this.clouds.children) { c.position.x += c.userData.v * dt; if (c.position.x > 340) c.position.x = -340; }
    this.updateAmbience(dt, f);
  }
}


function mergeGeoms(list) {
  const g = mergeGeometries(list, false);
  if (!g.attributes.normal) g.computeVertexNormals();
  return g;
}
export { mergeGeoms };
