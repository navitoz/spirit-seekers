// Texturas del mundo generadas por código (sin archivos externos): pasto, tierra, roca, arena,
// corteza, tela y madera en escala de grises (multiplican el color de cada objeto), y hojas con transparencia.
// texturize(mat, tipo) aplica la textura "triplanar" (proyectada desde 3 lados) con relieve.
import * as THREE from 'three';

// ---------- ruido tileable ----------
function hash(i, j, s) { const h = Math.sin(i * 127.1 + j * 311.7 + s * 74.7) * 43758.5453; return h - Math.floor(h); }
function vnoise(x, y, per, s) {
  const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const w = (a) => ((a % per) + per) % per;
  const a = hash(w(i), w(j), s), b = hash(w(i + 1), w(j), s), c = hash(w(i), w(j + 1), s), d = hash(w(i + 1), w(j + 1), s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y, per, oct, s) { let t = 0, a = 0.5, f = 1, n = 0; for (let o = 0; o < oct; o++) { t += vnoise(x * f, y * f, per * f, s + o) * a; n += a; a *= 0.5; f *= 2; } return t / n; }

function canvas(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
// pinta una función de valor (0..1) en escala de grises
function field(N, M, fn) {
  const [c, ctx] = canvas(N, M); const img = ctx.createImageData(N, M);
  for (let y = 0; y < M; y++) for (let x = 0; x < N; x++) { const v = Math.max(0, Math.min(255, fn(x, y) * 255)); const k = (y * N + x) * 4; img.data[k] = img.data[k + 1] = img.data[k + 2] = v; img.data[k + 3] = 255; }
  ctx.putImageData(img, 0, 0); return [c, ctx];
}
// dibuja con repetición en los bordes para que la textura no tenga costuras
function wrapDraw(ctx, N, M, x, y, r, fn) { for (const dx of [-N, 0, N]) for (const dy of [-M, 0, M]) { if (x + dx < -r || x + dx > N + r || y + dy < -r || y + dy > M + r) continue; fn(x + dx, y + dy); } }
function toTex(c, srgb = false) {
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.needsUpdate = true; return t;
}

// ---------- texturas en gris (media ≈ 0.6) ----------
const BUILD = {
  grass() {
    const N = 512, r = rng(11);
    const [c, ctx] = field(N, N, (x, y) => 0.5 + (fbm(x / 64, y / 64, 8, 4, 1) - 0.5) * 0.5 + (vnoise(x / 10, y / 10, 512 / 10, 3) - 0.5) * 0.1);
    ctx.lineCap = 'round';
    for (let i = 0; i < 5200; i++) {
      const x = r() * N, y = r() * N, len = 5 + r() * 12, a = -Math.PI / 2 + (r() - 0.5) * 1.1, l = r();
      ctx.strokeStyle = l < 0.5 ? `rgba(255,255,255,${0.05 + r() * 0.1})` : `rgba(0,0,0,${0.05 + r() * 0.1})`; ctx.lineWidth = 1.5 + r() * 2;
      wrapDraw(ctx, N, N, x, y, len, (px, py) => { ctx.beginPath(); ctx.moveTo(px, py); ctx.quadraticCurveTo(px + Math.cos(a) * len * 0.5 + (r() - 0.5) * 3, py + Math.sin(a) * len * 0.5, px + Math.cos(a) * len, py + Math.sin(a) * len); ctx.stroke(); });
    }
    return c;
  },
  dirt() {
    const N = 512, r = rng(23);
    const [c, ctx] = field(N, N, (x, y) => 0.52 + (fbm(x / 48, y / 48, 512 / 48, 4, 5) - 0.5) * 0.4 + (vnoise(x / 3, y / 3, 512 / 3, 9) - 0.5) * 0.06);
    for (let i = 0; i < 900; i++) {
      const x = r() * N, y = r() * N, rad = 1.5 + r() * r() * 7, l = 0.55 + r() * 0.35;
      wrapDraw(ctx, N, N, x, y, rad + 2, (px, py) => {
        ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(px + 1, py + 1.5, rad, rad * 0.75, 0, 0, 6.29); ctx.fill();
        ctx.fillStyle = `rgb(${l * 255},${l * 255},${l * 255})`; ctx.beginPath(); ctx.ellipse(px, py, rad, rad * 0.75, r() * 3, 0, 6.29); ctx.fill();
      });
    }
    return c;
  },
  rock() {
    const N = 512;
    const [c] = field(N, N, (x, y) => {
      const n = fbm(x / 80, y / 80, 512 / 80, 5, 7);
      const ridge = 1 - Math.abs(fbm(x / 40, y / 40, 512 / 40, 3, 13) * 2 - 1);          // grietas
      const strata = Math.sin((y / 512) * 6.283 * 6 + n * 5) * 0.5 + 0.5;
      return 0.58 + (n - 0.5) * 0.45 - Math.pow(ridge, 14) * 0.45 + (strata - 0.5) * 0.08 + (vnoise(x / 3, y / 3, 512 / 3, 3) - 0.5) * 0.06;
    });
    return c;
  },
  sand() {
    const N = 256;
    const [c] = field(N, N, (x, y) => 0.6 + (Math.sin((x * 0.3 + y) / N * 6.283 * 9 + fbm(x / 32, y / 32, 8, 2, 4) * 6) * 0.5) * 0.08 + (vnoise(x / 2, y / 2, 128, 1) - 0.5) * 0.12);
    return c;
  },
  bark() {
    const N = 256, M = 512;
    const [c] = field(N, M, (x, y) => {
      const f = fbm(x / 18, y / 90, N / 18, 4, 21);
      const fiss = 1 - Math.abs(Math.sin((x / N) * 6.283 * 7 + f * 7));       // surcos verticales
      return 0.62 + (f - 0.5) * 0.4 - Math.pow(fiss, 6) * 0.4 + (vnoise(x / 3, y / 6, 256 / 3, 2) - 0.5) * 0.05;
    });
    return c;
  },
  wood() {
    const N = 256;
    const [c] = field(N, N, (x, y) => { const f = fbm(x / 40, y / 10, N / 40, 3, 31); return 0.6 + Math.sin((y / N) * 6.283 * 10 + f * 8) * 0.1 + (f - 0.5) * 0.25; });
    return c;
  },
  fabric() {
    const N = 128;
    const [c] = field(N, N, (x, y) => { const wx = Math.sin(x * 6.283 / 4) * 0.5 + 0.5, wy = Math.sin(y * 6.283 / 4) * 0.5 + 0.5; const over = ((Math.floor(x / 4) + Math.floor(y / 4)) % 2) ? wx : wy; return 0.5 + over * 0.18 + (fbm(x / 16, y / 16, 8, 2, 41) - 0.5) * 0.2; });
    return c;
  },
  moss() {
    const N = 256, r = rng(51);
    const [c, ctx] = field(N, N, (x, y) => 0.55 + (fbm(x / 20, y / 20, N / 20, 4, 61) - 0.5) * 0.6);
    for (let i = 0; i < 1800; i++) { const x = r() * N, y = r() * N, l = r() < 0.5 ? 255 : 0; ctx.fillStyle = `rgba(${l},${l},${l},0.18)`; wrapDraw(ctx, N, N, x, y, 3, (px, py) => { ctx.beginPath(); ctx.arc(px, py, 0.8 + r() * 1.8, 0, 6.29); ctx.fill(); }); }
    return c;
  },
};
// hojas: un racimo de hojas con nervio (gris) y transparencia
function leavesCanvas(kind) {
  const N = 256, [c, ctx] = canvas(N), r = rng(kind === 'pine' ? 71 : 77);
  if (kind === 'pine') {
    // agujas que caen desde una rama central
    ctx.strokeStyle = '#6b6b6b'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(N / 2, 8); ctx.lineTo(N / 2, N - 10); ctx.stroke();
    for (let i = 0; i < 260; i++) {
      const t = r(), y = 10 + t * (N - 24), side = r() < 0.5 ? -1 : 1, len = (1 - t * 0.55) * (40 + r() * 60);
      const l = 150 + r() * 105; ctx.strokeStyle = `rgb(${l},${l},${l})`; ctx.lineWidth = 2 + r() * 1.5;
      ctx.beginPath(); ctx.moveTo(N / 2, y); ctx.lineTo(N / 2 + side * len, y + len * (0.45 + r() * 0.3)); ctx.stroke();
    }
  } else {
    for (let i = 0; i < 22; i++) {
      const a = r() * 6.283, d = Math.sqrt(r()) * 78, x = N / 2 + Math.cos(a) * d, y = N / 2 + Math.sin(a) * d;
      const len = 34 + r() * 26, w = len * (0.42 + r() * 0.12), rot = a + Math.PI / 2 + (r() - 0.5) * 1.2, l = 170 + r() * 85;
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
      const g = ctx.createLinearGradient(-w, 0, w, 0); g.addColorStop(0, `rgb(${l * 0.78},${l * 0.78},${l * 0.78})`); g.addColorStop(0.5, `rgb(${l},${l},${l})`); g.addColorStop(1, `rgb(${l * 0.7},${l * 0.7},${l * 0.7})`);
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, -len); ctx.quadraticCurveTo(w, -len * 0.3, 0, len * 0.55); ctx.quadraticCurveTo(-w, -len * 0.3, 0, -len); ctx.fill();
      ctx.strokeStyle = `rgba(255,255,255,0.45)`; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(0, -len * 0.9); ctx.lineTo(0, len * 0.5); ctx.stroke();
      ctx.strokeStyle = `rgba(255,255,255,0.22)`; ctx.lineWidth = 1;
      for (let k = -3; k <= 3; k++) { if (!k) continue; const yy = k * len * 0.12; ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(Math.sign(k) * w * 0.55, yy - len * 0.15); ctx.moveTo(0, yy); ctx.lineTo(-Math.sign(k) * w * 0.55, yy - len * 0.15); ctx.stroke(); }
      ctx.restore();
    }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = true; return t;
}

const cache = {};
export function detailTex(kind) { return cache[kind] || (cache[kind] = toTex(BUILD[kind]())); }
export function leafTex(kind = 'round') { const k = 'leaf_' + kind; return cache[k] || (cache[k] = leavesCanvas(kind)); }

// ---------- shader triplanar con relieve ----------
export const TRI_GLSL = `
  float triS(sampler2D t, vec3 p, vec3 n){ vec3 w = pow(abs(n), vec3(4.0)); w /= (w.x + w.y + w.z + 1e-5);
    return texture2D(t, p.zy).r * w.x + texture2D(t, p.xz).r * w.y + texture2D(t, p.xy).r * w.z; }
  vec3 triBump(vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float fd) {
    vec3 sx = dFdx(surf_pos), sy = dFdy(surf_pos); vec3 R1 = cross(sy, surf_norm), R2 = cross(surf_norm, sx);
    float det = dot(sx, R1) * fd; vec3 grad = sign(det) * (dHdxy.x * R1 + dHdxy.y * R2);
    return normalize(abs(det) * surf_norm - grad); }`;
export const TRI_VERT = `
  vec4 triP = vec4(transformed, 1.0); vec3 triN = objectNormal;
  #ifdef USE_INSTANCING
    triP = instanceMatrix * triP; triN = mat3(instanceMatrix) * triN;
  #endif
  vTW = (modelMatrix * triP).xyz; vTN = normalize(mat3(modelMatrix) * triN);`;

const KINDS = {
  rock:   { tex: 'rock',   scale: 0.22, amt: 0.5,  bump: 0.03 },
  bark:   { tex: 'bark',   scale: 0.45, amt: 0.6,  bump: 0.035 },
  wood:   { tex: 'wood',   scale: 0.6,  amt: 0.6,  bump: 0.02 },
  fabric: { tex: 'fabric', scale: 1.6,  amt: 0.5,  bump: 0.012 },
  moss:   { tex: 'moss',   scale: 0.5,  amt: 0.5,  bump: 0.025 },
  leaf:   { tex: 'moss',   scale: 0.6,  amt: 0.4,  bump: 0.02 },
  ground: { tex: 'dirt',   scale: 0.4,  amt: 0.6,  bump: 0.02 },
};

// Añade textura proyectada en coordenadas del mundo a un material estándar (sirve con instancias).
// estilo visual global: 'clay' = plastilina (rápido), si no = detallado
export const STYLE = { clay: true };
export function texturize(mat, kind) {
  if (STYLE.clay) return mat;
  const K = KINDS[kind]; if (!K || mat.userData.tex) return mat;
  mat.userData.tex = kind;
  const tex = detailTex(K.tex);
  const prev = mat.onBeforeCompile && mat.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile ? mat.onBeforeCompile : null;
  mat.onBeforeCompile = (sh, r) => {
    prev && prev(sh, r);
    sh.uniforms.tDetail = { value: tex };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vTW; varying vec3 vTN;')
      .replace('#include <project_vertex>', TRI_VERT + '\n#include <project_vertex>');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTW; varying vec3 vTN; uniform sampler2D tDetail; float triD;' + TRI_GLSL)
      .replace('#include <color_fragment>', `#include <color_fragment>
        triD = triS(tDetail, vTW * ${K.scale.toFixed(3)}, vTN);
        diffuseColor.rgb *= mix(1.0, triD / 0.6, ${K.amt.toFixed(2)});`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { float fade = smoothstep(70.0, 8.0, length(vViewPosition));
          normal = triBump(-vViewPosition, normal, vec2(dFdx(triD), dFdy(triD)) * ${K.bump.toFixed(3)} * 40.0 * fade, faceDirection); }`);
  };
  const prevKey = mat.customProgramCacheKey !== THREE.Material.prototype.customProgramCacheKey ? mat.customProgramCacheKey.bind(mat) : () => '';
  mat.customProgramCacheKey = () => prevKey() + '|tri-' + kind;
  mat.needsUpdate = true;
  return mat;
}
