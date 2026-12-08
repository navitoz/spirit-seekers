// Navi y Valo en estilo anime chibi: piezas modeladas con código sobre el esqueleto animado
// (Universal Animation Library de Quaternius, CC0). Cara dibujada (ojos grandes con brillo),
// pelo con mechones, ropa de mago viajero, sombreado de dibujo animado y contorno.
import * as THREE from 'three';
import { clone as skClone } from 'three/addons/utils/SkeletonUtils.js';

export const HERO_SCALE = 1.5;
const LEG = 0.52;            // piernas más cortas (chibi)

// ---------- materiales ----------
let gradTex;
function toonGrad() {
  if (gradTex) return gradTex;
  gradTex = new THREE.DataTexture(new Uint8Array([95, 95, 95, 255, 175, 175, 175, 255, 255, 255, 255, 255]), 3, 1, THREE.RGBAFormat);
  gradTex.minFilter = gradTex.magFilter = THREE.NearestFilter; gradTex.needsUpdate = true; return gradTex;
}
export const OUTLINE = new THREE.MeshBasicMaterial({ color: 0x2a1f2e, side: THREE.BackSide });
OUTLINE.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\n#ifdef USE_SKINNING\ntransformed += normalize(objectNormal) * 0.011;\n#else\ntransformed += normalize(normal) * 0.011;\n#endif'); };
OUTLINE.customProgramCacheKey = () => 'hero-outline';
export function toon(color, opts = {}) {
  const m = new THREE.MeshToonMaterial({ color, gradientMap: toonGrad(), ...opts });
  // luz de borde suave, típica del anime
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float rimH = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 3.0);
      totalEmissiveRadiance += diffuseColor.rgb * (0.12 + rimH * 0.35);`);
  };
  m.customProgramCacheKey = () => 'hero-toon';
  return m;
}

// ---------- geometrías ----------
const V = (x, y, z) => new THREE.Vector3(x, y, z);
function capsuleBetween(a, b, r0, r1 = r0, seg = 14) {
  const len = a.distanceTo(b);
  const g = new THREE.CylinderGeometry(r1, r0, len, seg, 3, false);
  const top = new THREE.SphereGeometry(r1, seg, 6, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, len / 2, 0);
  const bot = new THREE.SphereGeometry(r0, seg, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).translate(0, -len / 2, 0);
  const geo = mergeSimple([g, top, bot]);
  geo.translate(0, len / 2, 0);
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize());
  geo.applyQuaternion(q); geo.translate(a.x, a.y, a.z);
  return geo;
}
function mergeSimple(list) {
  const pos = [], nor = [], uv = [], idx = []; let off = 0;
  for (const g0 of list) {
    const g = g0.index ? g0 : g0; const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); uv.push(u ? u.getX(i) : 0, u ? u.getY(i) : 0); }
    if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(g.index.getX(i) + off); else for (let i = 0; i < p.count; i++) idx.push(i + off);
    off += p.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); out.setIndex(idx);
  return out;
}
// mechón de pelo: tubo aplanado que se afina hasta la punta, siguiendo una curva
function strandGeo(pts, w, th, segs = 10, rad = 6, tip = 0) {
  const curve = new THREE.CatmullRomCurve3(pts);
  const P = [], N = [], I = [];
  const fr = curve.computeFrenetFrames(segs, false);
  for (let i = 0; i <= segs; i++) {
    const t = i / segs, c = curve.getPointAt(t), k = (Math.pow(1 - t, 0.8) * (1 - tip) + tip) * (i === segs ? 0.35 : 1) + 0.04 * (1 - t);
    const nrm = fr.normals[i], bin = fr.binormals[i];
    for (let j = 0; j < rad; j++) {
      const a = j / rad * Math.PI * 2, cx = Math.cos(a) * w * k, cy = Math.sin(a) * th * k;
      const v = c.clone().addScaledVector(bin, cx).addScaledVector(nrm, cy); P.push(v.x, v.y, v.z);
      const nn = bin.clone().multiplyScalar(Math.cos(a) * th).addScaledVector(nrm, Math.sin(a) * w).normalize(); N.push(nn.x, nn.y, nn.z);
    }
  }
  for (let i = 0; i < segs; i++) for (let j = 0; j < rad; j++) { const a = i * rad + j, b = i * rad + (j + 1) % rad, c = a + rad, d = b + rad; I.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I);
  g.computeVertexNormals();
  return g;
}
function lathe(profile, seg = 28, phiStart = 0, phiLen = Math.PI * 2) {
  return new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), seg, phiStart, phiLen);
}

// ---------- cara anime dibujada ----------
function faceTexture(o) {
  const W = 512, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  const frame = (oy, closed) => {
    const ey = oy + 150, ex = [178, 334];
    // mejillas sonrojadas
    for (const cx of [130, 382]) { const g = x.createRadialGradient(cx, oy + 205, 2, cx, oy + 205, 34); g.addColorStop(0, 'rgba(255,120,150,0.55)'); g.addColorStop(1, 'rgba(255,120,150,0)'); x.fillStyle = g; x.fillRect(cx - 40, oy + 170, 80, 70); }
    // cejas
    x.strokeStyle = o.brow; x.lineCap = 'round'; x.lineWidth = 6;
    for (const [i, cx] of ex.entries()) { const s = i ? 1 : -1; x.beginPath(); x.moveTo(cx - 30 * s * -1 - 0, oy + 82 + (i ? 4 : 4)); x.quadraticCurveTo(cx, oy + 70, cx + 32 * (i ? 1 : -1), oy + 84); x.stroke(); }
    if (closed) {
      // ojos felices ^ ^
      x.lineWidth = 9; x.strokeStyle = '#2a1f2e';
      for (const cx of ex) { x.beginPath(); x.moveTo(cx - 34, ey + 14); x.quadraticCurveTo(cx, ey - 30, cx + 34, ey + 14); x.stroke(); }
    } else {
      for (const [i, cx] of ex.entries()) {
        const s = i ? 1 : -1;
        // blanco del ojo
        x.fillStyle = '#ffffff'; x.beginPath(); x.ellipse(cx, ey, 38, 50, 0, 0, Math.PI * 2); x.fill();
        // iris con degradado
        const g = x.createLinearGradient(0, ey - 46, 0, ey + 46); g.addColorStop(0, o.irisTop); g.addColorStop(0.55, o.iris); g.addColorStop(1, o.irisBot);
        x.fillStyle = g; x.beginPath(); x.ellipse(cx + s * 2, ey + 4, 31, 44, 0, 0, Math.PI * 2); x.fill();
        x.strokeStyle = 'rgba(40,20,50,0.6)'; x.lineWidth = 3; x.stroke();
        // pupila
        x.fillStyle = o.pupil; x.beginPath(); x.ellipse(cx + s * 2, ey + 6, 14, 22, 0, 0, Math.PI * 2); x.fill();
        // anillo de luz inferior
        x.strokeStyle = 'rgba(255,255,255,0.35)'; x.lineWidth = 4; x.beginPath(); x.ellipse(cx + s * 2, ey + 12, 22, 26, 0, 0.3, Math.PI - 0.3); x.stroke();
        // brillos
        x.fillStyle = '#ffffff'; x.beginPath(); x.ellipse(cx - 11, ey - 16, 11, 14, -0.3, 0, Math.PI * 2); x.fill();
        x.beginPath(); x.arc(cx + 12, ey + 20, 5, 0, Math.PI * 2); x.fill();
        // pestañas superiores gruesas
        x.strokeStyle = '#2a1f2e'; x.lineWidth = 10; x.beginPath(); x.ellipse(cx, ey + 4, 42, 54, 0, Math.PI * 1.08, Math.PI * 1.92); x.stroke();
        x.lineWidth = 6; x.beginPath(); x.moveTo(cx + s * 40, ey - 18); x.lineTo(cx + s * 52, ey - 30); x.stroke();
        if (o.lashes) { x.beginPath(); x.moveTo(cx + s * 34, ey - 34); x.lineTo(cx + s * 46, ey - 46); x.stroke(); }
        // línea inferior
        x.lineWidth = 3; x.strokeStyle = 'rgba(42,31,46,0.7)'; x.beginPath(); x.ellipse(cx, ey + 2, 36, 50, 0, Math.PI * 0.25, Math.PI * 0.75); x.stroke();
      }
    }
    // boca pequeña
    x.strokeStyle = '#7a3a4a'; x.lineWidth = 5; x.beginPath();
    if (closed) { x.fillStyle = '#c0505f'; x.moveTo(236, oy + 222); x.quadraticCurveTo(256, oy + 250, 276, oy + 222); x.closePath(); x.fill(); }
    else { x.moveTo(242, oy + 228); x.quadraticCurveTo(256, oy + 238, 270, oy + 228); x.stroke(); }
  };
  frame(0, false); frame(256, true);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.repeat.set(1, 0.5); t.offset.set(0, 0.5); t.anisotropy = 4;
  return t;
}

// ---------- diseños ----------
const STYLE = {
  navi: {
    skin: '#ffe0cc', hair: '#2b3a63', hairHi: '#4a64a8', eyes: { iris: '#3a8cff', irisTop: '#1a3a8a', irisBot: '#8fe0ff', pupil: '#0d1a3a', brow: '#24304f' },
    coat: '#2f8f9d', coat2: '#1f6470', shirt: '#f4efe6', pants: '#2c3350', boots: '#7a4a2c', belt: '#5a3a22', scarf: '#e0504a', gold: '#f0c24a', crystal: '#7fe8ff',
  },
  valo: {
    skin: '#ffe6d6', hair: '#d8cbec', hairHi: '#d2c2fa', eyes: { iris: '#9a5cff', irisTop: '#4a2a8a', irisBot: '#ffb0f0', pupil: '#2a0d3a', brow: '#b8a6d0', lashes: true },
    coat: '#f6f2fb', coat2: '#8a6ad8', shirt: '#ffffff', pants: '#3a2f55', boots: '#6a4a8a', belt: '#c9a24a', scarf: '#8a6ad8', gold: '#f0c24a', crystal: '#ff8ae6',
  },
};

// prepara los clips una vez: la pelvis baja con las piernas cortas
export function prepareHeroClips(clips) {
  for (const c of clips) {
    if (c.userData?.chibi) continue; c.userData = { ...(c.userData || {}), chibi: true };
    for (const t of c.tracks) if (/pelvis\.position$/.test(t.name)) for (let i = 0; i < t.values.length; i++) t.values[i] *= LEG;
  }
  return clips;
}

export function buildAnimeHero(rig, id) {
  const S = STYLE[id];
  const model = skClone(rig.scene);
  const B = (n) => model.getObjectByName(n);
  // proporciones chibi
  const sc = (n, k) => { const b = B(n); if (b) b.position.multiplyScalar(k); };
  for (const s of ['_l', '_r']) { sc('calf' + s, LEG); sc('foot' + s, LEG); sc('ball' + s, 0.75); sc('lowerarm' + s, 0.6); sc('hand' + s, 0.58); sc('upperarm' + s, 0.85); sc('clavicle' + s, 0.82);
    for (const f of ['index', 'middle', 'ring', 'pinky', 'thumb']) for (let k = 1; k <= 4; k++) sc(`${f}_0${k}${k === 4 ? '_leaf' : ''}${s}`, 0.7); }
  for (const n of ['spine_01', 'spine_02', 'spine_03']) sc(n, 0.72);
  sc('neck_01', 0.5); sc('Head', 0.6);
  const pel = B('pelvis'); pel.position.z *= LEG; pel.position.y *= LEG;
  model.updateMatrixWorld(true);
  const W = (n) => B(n).getWorldPosition(new THREE.Vector3());
  const parts = []; const sway = []; const glowMats = [];
  const add = (bone, geo, mat, outline = true, shadow = true) => {
    const m = new THREE.Mesh(geo, mat); m.castShadow = shadow;
    if (outline) { const o = new THREE.Mesh(geo, OUTLINE); o.castShadow = false; m.add(o); }
    model.add(m); B(bone).attach(m); parts.push(m); return m;
  };
  const M = {
    skin: toon(S.skin), hair: toon(S.hair), hairHi: toon(S.hairHi), coat: toon(S.coat), coat2: toon(S.coat2), shirt: toon(S.shirt),
    pants: toon(S.pants), boots: toon(S.boots), belt: toon(S.belt), scarf: toon(S.scarf, { side: THREE.DoubleSide }), gold: toon(S.gold),
    crystal: new THREE.MeshStandardMaterial({ color: S.crystal, emissive: S.crystal, emissiveIntensity: 1.6, roughness: 0.1 }),
  };
  glowMats.push(M.crystal);

  // --- cabeza ---
  const neck = W('neck_01'), headB = W('Head');
  const R = 0.27, hc = headB.clone().add(V(0, 0.16, 0.02));
  const headG = new THREE.SphereGeometry(R, 32, 24); headG.scale(1, 0.94, 0.96); headG.translate(hc.x, hc.y, hc.z);
  add('Head', headG, M.skin);
  add('neck_01', capsuleBetween(neck.clone().add(V(0, -0.02, 0)), hc.clone().add(V(0, -0.12, -0.02)), 0.055), M.skin, false);
  // cara
  const faceT = faceTexture(S.eyes);
  const faceG = new THREE.SphereGeometry(R * 1.004, 32, 24, Math.PI / 2 - 0.95, 1.9, 0.95, 1.25); faceG.scale(1, 0.94, 0.96); faceG.translate(hc.x, hc.y, hc.z);
  const face = add('Head', faceG, new THREE.MeshBasicMaterial({ map: faceT, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), false, false);
  face.renderOrder = 1;
  // orejas (Valo: orejas de elfa)
  for (const s of [-1, 1]) {
    if (id === 'valo') {
      const e = new THREE.ConeGeometry(0.045, 0.2, 10); e.rotateZ(-s * 1.25); e.rotateY(s * 0.35); e.translate(hc.x + s * (R + 0.04), hc.y + 0.02, hc.z - 0.02);
      add('Head', e, M.skin);
    } else {
      const e = new THREE.SphereGeometry(0.05, 12, 8); e.scale(0.6, 1, 0.8); e.translate(hc.x + s * R * 0.98, hc.y - 0.01, hc.z); add('Head', e, M.skin);
    }
  }

  // --- pelo ---
  const capG = new THREE.SphereGeometry(R * 1.07, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.62); capG.scale(1.02, 1, 1.04); capG.rotateX(-0.42); capG.translate(hc.x, hc.y + 0.015, hc.z - 0.02);
  add('Head', capG, M.hair);
  const top = hc.clone().add(V(0, R * 0.95, 0));
  const strand = (pts, w, th, mat = M.hair, bone = 'Head', sw = 0, tip = 0) => { const m = add(bone, strandGeo(pts.map(p => hc.clone().add(p)), w, th, 12, 8, tip), mat); if (sw) sway.push({ obj: m, amt: sw, base: m.rotation.clone() }); return m; };
  // flequillo
  const bangs = id === 'navi'
    ? [[-0.2, 0.06], [-0.1, 0.0], [0.0, -0.03], [0.1, 0.01], [0.19, 0.07], [0.05, -0.02]]
    : [[-0.2, 0.0], [-0.12, -0.06], [-0.04, -0.08], [0.04, -0.08], [0.12, -0.06], [0.2, 0.0], [0.0, -0.05]];
  for (const [bx, drop] of bangs) {
    const sx = Math.sign(bx) || 1;
    strand([V(bx * 0.4, R * 0.95, 0.06), V(bx * 0.85, R * 0.75, R * 0.85), V(bx * 1.05 + sx * 0.02, R * 0.32 + drop, R * 1.04), V(bx * 1.1 + sx * 0.04, R * 0.08 + drop * 1.6, R * 0.98)], 0.075, 0.03);
  }
  if (id === 'navi') {
    // mechones de puntas hacia atrás y un pelo rebelde arriba (ahoge)
    for (let i = 0; i < 7; i++) {
      const a = -1.2 + i * 0.4, sx = Math.sin(a), cz = -Math.cos(a);
      strand([V(sx * 0.1, R * 0.9, -0.05), V(sx * R * 0.9, R * 0.65, cz * R * 0.8 - 0.05), V(sx * R * 1.15, R * 0.2, cz * R * 1.1 - 0.06), V(sx * R * 1.2, -R * 0.15, cz * R * 1.15 - 0.1)], 0.085, 0.035);
    }
    for (const s of [-1, 1]) strand([V(s * R * 0.8, R * 0.55, R * 0.35), V(s * R * 1.04, R * 0.1, R * 0.4), V(s * R * 1.0, -R * 0.35, R * 0.42)], 0.06, 0.028);
    strand([V(0.02, R * 0.98, 0.02), V(0.04, R * 1.35, 0.05), V(0.1, R * 1.48, 0.12), V(0.16, R * 1.38, 0.15)], 0.03, 0.018, M.hair, 'Head', 0.25);
  } else {
    // pelo largo y liso que cae por la espalda, mechones a los lados y una trenza
    for (let i = 0; i < 13; i++) {
      const a = -1.45 + i * 0.2417, sx = Math.sin(a), cz = -Math.cos(a);
      const len = 0.5 + Math.cos(a) * 0.1 + (i % 2) * 0.05;
      strand([V(sx * 0.08, R * 0.92, -0.06), V(sx * R * 1.0, R * 0.45, cz * R * 0.95 - 0.04), V(sx * R * 1.06, -R * 0.35, cz * R * 1.05 - 0.06), V(sx * R * 0.92, -R * 0.4 - len * 0.6, cz * R * 0.95 - 0.08), V(sx * R * 0.75, -R * 0.4 - len, cz * R * 0.8 - 0.06)], 0.12, 0.04, i % 3 ? M.hair : M.hairHi, 'Head', 0, 0.25);
    }
    for (const s of [-1, 1]) strand([V(s * R * 0.75, R * 0.6, R * 0.4), V(s * R * 1.05, R * 0.05, R * 0.5), V(s * R * 1.02, -R * 0.6, R * 0.45), V(s * R * 0.9, -R * 1.15, R * 0.38)], 0.075, 0.032, M.hair, 'Head', 0, 0.2);
    // capa de pelo detrás para que no se vean huecos
    const curtain = new THREE.CylinderGeometry(R * 1.02, R * 0.9, 0.62, 24, 4, true, Math.PI - 1.35, 2.7);
    { const p = curtain.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y < -0.2) { p.setX(i, p.getX(i) * 0.92); } } curtain.computeVertexNormals(); }
    curtain.translate(hc.x, hc.y - R * 0.2 - 0.31 + 0.12, hc.z - 0.02);
    add('Head', curtain, toon(S.hair, { side: THREE.DoubleSide }));
    // diadema dorada con gema
    const circ = new THREE.TorusGeometry(R * 1.03, 0.012, 6, 40, Math.PI * 1.1); circ.rotateZ(Math.PI * -0.05); circ.rotateX(Math.PI / 2 - 0.5); circ.translate(hc.x, hc.y + R * 0.42, hc.z - 0.02);
    add('Head', circ, M.gold, false);
    const gem = new THREE.OctahedronGeometry(0.035, 0); gem.scale(1, 1.4, 0.6); gem.translate(hc.x, hc.y + R * 0.76, hc.z + R * 0.72); add('Head', gem, M.crystal, false);
    // flor en el pelo
    for (let k = 0; k < 5; k++) { const p = new THREE.SphereGeometry(0.03, 8, 6); p.scale(1, 0.5, 1); const a = k / 5 * 6.28; p.translate(hc.x + R * 0.85 + Math.cos(a) * 0.03, hc.y + R * 0.55 + Math.sin(a) * 0.03, hc.z + 0.02); add('Head', p, M.coat2, false); }
  }

  // --- cuerpo ---
  const sp1 = W('spine_01'), sp3 = W('spine_03'), pelvis = W('pelvis');
  const chestY = sp3.y, waistY = sp1.y, hipY = pelvis.y;
  const torso = lathe([[0.001, neck.y - 0.01], [0.09, neck.y - 0.02], [0.17, chestY + 0.02], [0.175, chestY - 0.06], [0.15, waistY], [0.16, hipY + 0.02], [0.001, hipY - 0.02]]);
  torso.scale(1, 1, 0.78); torso.translate(0, 0, pelvis.z);
  add('spine_02', torso, id === 'navi' ? M.coat : M.coat);
  // cuello de la camisa / capa corta
  if (id === 'navi') {
    const col = lathe([[0.075, neck.y + 0.03], [0.11, neck.y - 0.03], [0.16, chestY - 0.01]], 24); col.scale(1, 1, 0.8); col.translate(0, 0, pelvis.z); add('spine_03', col, M.shirt);
    // bufanda roja con colas que se mueven
    const sc1 = new THREE.TorusGeometry(0.1, 0.045, 10, 24); sc1.rotateX(Math.PI / 2); sc1.scale(1, 1, 0.85); sc1.translate(0, neck.y - 0.01, pelvis.z + 0.01); add('spine_03', sc1, M.scarf);
    for (const s of [-1, 1]) {
      const tail = strandGeo([V(s * 0.05, neck.y - 0.03, pelvis.z - 0.08), V(s * 0.09, neck.y - 0.12, pelvis.z - 0.15), V(s * 0.08, neck.y - 0.3, pelvis.z - 0.2)], 0.05, 0.012, 6, 6);
      const t = add('spine_03', tail, M.scarf); sway.push({ obj: t, amt: 0.35, base: t.rotation.clone(), back: true });
    }
  } else {
    const cape = lathe([[0.07, neck.y + 0.01], [0.15, neck.y - 0.03], [0.24, chestY - 0.06], [0.26, waistY - 0.0]], 32); cape.scale(1, 1, 0.85); cape.translate(0, 0, pelvis.z);
    const c = add('spine_03', cape, toon(S.coat2, { side: THREE.DoubleSide })); sway.push({ obj: c, amt: 0.08, base: c.rotation.clone(), back: true });
    const trim = new THREE.TorusGeometry(0.26, 0.012, 6, 40); trim.rotateX(Math.PI / 2); trim.scale(1, 1, 0.85); trim.translate(0, waistY, pelvis.z); add('spine_03', trim, M.gold, false);
    const brooch = new THREE.OctahedronGeometry(0.03, 0); brooch.translate(0, neck.y - 0.05, pelvis.z + 0.13); add('spine_03', brooch, M.crystal, false);
  }
  // cinturón
  const belt = new THREE.TorusGeometry(0.155, 0.025, 8, 32); belt.rotateX(Math.PI / 2); belt.scale(1, 1, 0.8); belt.translate(0, waistY - 0.02, pelvis.z); add('pelvis', belt, M.belt, false);
  const buckle = new THREE.BoxGeometry(0.06, 0.05, 0.02); buckle.translate(0, waistY - 0.02, pelvis.z + 0.13); add('pelvis', buckle, M.gold, false);
  if (id === 'navi') { const pouch = new THREE.BoxGeometry(0.07, 0.08, 0.05); pouch.translate(0.15, waistY - 0.06, pelvis.z + 0.04); add('pelvis', pouch, M.belt); }
  // falda / faldón del abrigo
  const skirt = id === 'navi'
    ? lathe([[0.15, waistY - 0.02], [0.2, hipY - 0.06], [0.24, hipY - 0.16]], 28, Math.PI * 0.62, Math.PI * 1.76)
    : lathe([[0.15, waistY - 0.02], [0.22, hipY - 0.06], [0.3, hipY - 0.2], [0.31, hipY - 0.22]], 32);
  skirt.scale(1, 1, 0.85); skirt.translate(0, 0, pelvis.z);
  add('pelvis', skirt, toon(id === 'navi' ? S.coat2 : S.coat, { side: THREE.DoubleSide }));
  if (id === 'valo') { const hem = new THREE.TorusGeometry(0.31, 0.012, 6, 40); hem.rotateX(Math.PI / 2); hem.scale(1, 1, 0.85); hem.translate(0, hipY - 0.22, pelvis.z); add('pelvis', hem, M.gold, false); }

  // --- brazos ---
  for (const s of ['_l', '_r']) {
    const sh = W('upperarm' + s), el = W('lowerarm' + s), wr = W('hand' + s), mid = W('middle_01' + s);
    add('upperarm' + s, capsuleBetween(sh, el, 0.058, 0.05), M.coat);
    add('upperarm' + s, new THREE.SphereGeometry(0.075, 14, 10).translate(sh.x, sh.y, sh.z), M.coat);
    if (id === 'valo') {
      // manga acampanada
      const d = wr.clone().sub(el), sl = new THREE.CylinderGeometry(0.06, 0.1, d.length() * 0.95, 16, 1, true);
      sl.translate(0, d.length() * 0.47, 0); sl.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize())); sl.translate(el.x, el.y, el.z);
      add('lowerarm' + s, sl, toon(S.coat, { side: THREE.DoubleSide }));
      add('lowerarm' + s, capsuleBetween(el, wr, 0.04, 0.034), M.skin, false);
    } else {
      add('lowerarm' + s, capsuleBetween(el, wr, 0.05, 0.044), M.coat);
      const cuff = new THREE.TorusGeometry(0.048, 0.014, 6, 16); cuff.rotateX(Math.PI / 2); cuff.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), wr.clone().sub(el).normalize())); cuff.translate(wr.x * 0.85 + el.x * 0.15, wr.y * 0.85 + el.y * 0.15, wr.z * 0.85 + el.z * 0.15);
      add('lowerarm' + s, cuff, M.coat2, false);
    }
    // mano (estilo manopla redondita)
    const hc2 = wr.clone().lerp(mid, 0.9);
    const hg = new THREE.SphereGeometry(0.05, 14, 10); hg.scale(1, 1.2, 0.8); hg.translate(hc2.x, hc2.y, hc2.z); add('hand' + s, hg, id === 'navi' ? M.belt : M.skin);
    const th = W('thumb_02' + s); add('hand' + s, new THREE.SphereGeometry(0.022, 10, 8).translate(th.x, th.y, th.z), id === 'navi' ? M.belt : M.skin, false);
  }
  // --- piernas ---
  for (const s of ['_l', '_r']) {
    const hip = W('thigh' + s), kn = W('calf' + s), an = W('foot' + s), ball = W('ball' + s);
    add('thigh' + s, capsuleBetween(hip, kn, 0.07, 0.058), M.pants);
    add('calf' + s, capsuleBetween(kn, an, 0.058, 0.05), M.pants);
    // bota
    const bt = capsuleBetween(kn.clone().lerp(an, 0.35), an, 0.066, 0.062); add('calf' + s, bt, M.boots);
    const cuffB = new THREE.TorusGeometry(0.07, 0.016, 6, 16); cuffB.rotateX(Math.PI / 2); cuffB.translate(0, 0, 0); cuffB.translate(kn.x * 0.62 + an.x * 0.38, kn.y * 0.62 + an.y * 0.38, kn.z * 0.62 + an.z * 0.38); add('calf' + s, cuffB, id === 'navi' ? M.belt : M.gold, false);
    const toe = ball.clone().add(V(0, 0, 0.03)); add('foot' + s, capsuleBetween(an.clone().add(V(0, -0.02, -0.03)), toe, 0.06, 0.055), M.boots);
  }

  // --- varita / báculo con cristal (es el extractor) ---
  const hand = B('hand_l');
  const wand = new THREE.Group();
  if (id === 'valo') {
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 1.15, 8), toon('#8a5a3a')); stick.position.y = 0.05; wand.add(stick);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.014, 8, 24, Math.PI * 1.6), M.gold); ring.position.y = 0.68; ring.rotation.z = Math.PI * 0.7; wand.add(ring);
    const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.055, 1), M.crystal); orb.position.y = 0.68; wand.add(orb);
    wand.userData.tip = orb;
  } else {
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 0.42, 8), toon('#3a2a4a')); stick.position.y = 0.1; wand.add(stick);
    const guard = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.01, 6, 16), M.gold); guard.position.y = 0.3; guard.rotation.x = Math.PI / 2; wand.add(guard);
    const cr = new THREE.Mesh(new THREE.OctahedronGeometry(0.05, 0), M.crystal); cr.position.y = 0.37; cr.scale.set(0.8, 1.5, 0.8); wand.add(cr);
    wand.userData.tip = cr;
  }
  [...wand.children].forEach(o => { o.castShadow = true; if (o.material !== M.crystal) o.add(new THREE.Mesh(o.geometry, OUTLINE)); });
  // la varita sale de la mano, apuntando "hacia arriba" del puño
  const wp = W('hand_l').clone().lerp(W('middle_01_l'), 0.8);
  model.add(wand); wand.position.copy(wp); wand.quaternion.setFromUnitVectors(V(0, 1, 0), W('middle_01_l').sub(W('hand_l')).normalize().add(V(0, 0, 0.6)).normalize());
  hand.attach(wand);

  // amuleto del vínculo: colgante en el pecho (aparece al comprarlo en la tienda)
  const gemMat = toon('#7fe8ff', { emissive: new THREE.Color('#7fe8ff'), emissiveIntensity: 0.6 });
  const amuZ = pelvis.z + 0.175, amuY = chestY - 0.03;
  const cord = new THREE.TorusGeometry(0.085, 0.005, 6, 28, Math.PI); cord.rotateZ(Math.PI); cord.scale(1, 1.15, 1); cord.translate(0, neck.y - 0.005, pelvis.z + 0.1); cord.rotateX(0);
  const frame = new THREE.TorusGeometry(0.042, 0.01, 8, 20); frame.translate(0, amuY, amuZ);
  const gem = new THREE.OctahedronGeometry(0.04, 0); gem.scale(0.85, 1.25, 0.7); gem.translate(0, amuY, amuZ + 0.008);
  const amulet = [add('spine_03', cord, M.belt, false), add('spine_03', frame, M.gold, false), add('spine_03', gem, gemMat, false)];
  amulet.forEach(m => { m.visible = false; });

  model.traverse(o => { o.frustumCulled = false; });
  model.scale.setScalar(HERO_SCALE);
  model.userData.hero = { face: faceT, sway, wand, crystalMat: M.crystal, blinkT: 2, happy: 0, amulet, gemMat };
  return model;
}

// parpadeo, cara feliz y movimiento del pelo / bufanda / capa
export function updateAnimeHero(model, dt, speed = 0, happy = false) {
  const H = model.userData.hero; if (!H) return;
  H.blinkT -= dt; if (H.blinkT < -0.12) H.blinkT = 2 + Math.random() * 3;
  const closed = happy || H.blinkT < 0;
  H.face.offset.y = closed ? 0 : 0.5;
  const t = performance.now() / 1000;
  for (const s of H.sway) {
    const k = Math.min(1, speed / 9);
    s.obj.rotation.x = s.base.x + (s.back ? -1 : 1) * (Math.sin(t * (4 + speed)) * s.amt * (0.3 + k) + k * s.amt * 1.5) * (s.back ? 1 : 0.6);
    s.obj.rotation.z = s.base.z + Math.sin(t * 2.3 + s.amt * 10) * s.amt * 0.3;
  }
}

// ---------- bailes ----------
// 'Fiesta' usa la animación de baile; los otros se hacen moviendo huesos encima de la pose de reposo.
export const DANCES = [
  { name: 'Fiesta', clip: 'Dance' },
  { name: 'Brazos arriba', clip: 'Idle', fx: 'arms' },
  { name: 'Giro mágico', clip: 'Idle', fx: 'spin' },
  { name: 'Paso lateral', clip: 'Idle', fx: 'side' },
];
const _q = new THREE.Quaternion(), _qp = new THREE.Quaternion(), _qm = new THREE.Quaternion(), _ax = new THREE.Vector3();
// gira un hueso alrededor de un eje del cuerpo (x: lado, y: arriba, z: frente), sin depender de sus ejes locales
function rotM(model, bone, axis, ang) {
  bone.parent.updateWorldMatrix(true, false);
  bone.parent.getWorldQuaternion(_qp); model.getWorldQuaternion(_qm);
  _qp.premultiply(_qm.invert());                       // padre relativo al modelo
  _ax.copy(axis).applyQuaternion(_qp.clone().invert());
  bone.quaternion.premultiply(_q.setFromAxisAngle(_ax.normalize(), ang));
}
const AX = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) };
export function applyDance(model, fx, t) {
  const out = { yaw: 0, bob: 0, side: 0 };
  if (!fx) return out;
  const B = (n) => model.getObjectByName(n);
  const r = (n, a, ang) => rotM(model, B(n), AX[a], ang);
  const beat = t * Math.PI * 2 * 1.9;  // ~114 bpm
  let yaw = 0, bob = 0, side = 0;
  if (fx === 'arms') {
    // brazos arriba moviéndose de lado a lado
    r('upperarm_l', 'z', 2.1 + Math.sin(beat) * 0.3); r('upperarm_r', 'z', -2.1 + Math.sin(beat) * 0.3);
    r('lowerarm_l', 'z', 0.3 + Math.sin(beat * 2) * 0.3); r('lowerarm_r', 'z', -0.3 - Math.sin(beat * 2) * 0.3);
    r('spine_02', 'z', Math.sin(beat) * 0.18); r('Head', 'z', Math.sin(beat + 0.6) * 0.22);
    bob = Math.abs(Math.sin(beat)) * 0.09;
  } else if (fx === 'spin') {
    r('upperarm_l', 'z', 1.25 + Math.sin(beat * 2) * 0.12); r('upperarm_r', 'z', -1.25 - Math.sin(beat * 2) * 0.12);
    r('Head', 'x', -0.12);
    bob = Math.abs(Math.sin(beat)) * 0.07;
    yaw = t * Math.PI * 1.6;
  } else if (fx === 'side') {
    const k = Math.sin(beat * 0.5);
    side = k * 0.12; r('spine_02', 'z', -k * 0.22); r('Head', 'z', k * 0.18);
    r('upperarm_l', 'x', -0.9 - Math.sin(beat) * 0.6); r('upperarm_r', 'x', -0.9 + Math.sin(beat) * 0.6);
    r('upperarm_l', 'z', 0.5); r('upperarm_r', 'z', -0.5);
    bob = Math.abs(Math.sin(beat)) * 0.05;
  }
  out.yaw = yaw; out.bob = bob; out.side = side; return out;
}

// muestra el amuleto del vínculo según su nivel (0 = sin amuleto)
const AMULET_COL = ['#7fe8ff', '#7fe8ff', '#c08cff', '#ffd36a'];
export function setAmulet(model, tier) {
  const H = model.userData.hero; if (!H?.amulet) return;
  for (const m of H.amulet) m.visible = tier > 0;
  const c = new THREE.Color(AMULET_COL[tier] || AMULET_COL[0]); H.gemMat.color.copy(c); H.gemMat.emissive.copy(c);
  H.gemMat.emissiveIntensity = 0.5 + tier * 0.35;
}
