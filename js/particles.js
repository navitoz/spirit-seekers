// Sistema de partículas mágicas (un solo buffer, mezcla aditiva) + textura de brillo para auras.
import * as THREE from 'three';

let glowTex = null;
export function glowTexture() {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.55)');
  gr.addColorStop(0.6, 'rgba(255,255,255,0.12)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  glowTex = new THREE.CanvasTexture(c); glowTex.colorSpace = THREE.SRGBColorSpace;
  return glowTex;
}

export class Particles {
  constructor(scene, max = 4000) {
    this.max = max; this.i = 0;
    this.pos = new Float32Array(max * 3); this.vel = new Float32Array(max * 3);
    this.col = new Float32Array(max * 3); this.size = new Float32Array(max);
    this.life = new Float32Array(max); this.maxLife = new Float32Array(max); this.grav = new Float32Array(max);
    this.alpha = new Float32Array(max);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('size', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('alpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    const m = new THREE.ShaderMaterial({
      uniforms: { map: { value: glowTexture() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute float size; attribute float alpha; attribute vec3 color; varying vec3 vC; varying float vA;
        void main(){ vC=color; vA=alpha; vec4 mv=modelViewMatrix*vec4(position,1.); gl_PointSize=size*300./-mv.z; gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `uniform sampler2D map; varying vec3 vC; varying float vA; void main(){ vec4 t=texture2D(map,gl_PointCoord); gl_FragColor=vec4(vC*1.6,t.a*vA); }`,
    });
    this.points = new THREE.Points(g, m);
    this.points.frustumCulled = false;
    scene.add(this.points);
  }

  emit(p, opt = {}) {
    const i = this.i; this.i = (this.i + 1) % this.max;
    const s = opt.spread ?? 0.3, v = opt.vel || [0, 1, 0], vr = opt.velRand ?? 0.5;
    this.pos[i * 3] = p.x + (Math.random() - 0.5) * s; this.pos[i * 3 + 1] = p.y + (Math.random() - 0.5) * s; this.pos[i * 3 + 2] = p.z + (Math.random() - 0.5) * s;
    this.vel[i * 3] = v[0] + (Math.random() - 0.5) * vr; this.vel[i * 3 + 1] = v[1] + (Math.random() - 0.5) * vr; this.vel[i * 3 + 2] = v[2] + (Math.random() - 0.5) * vr;
    const c = opt.color || new THREE.Color(1, 1, 1);
    this.col[i * 3] = c.r; this.col[i * 3 + 1] = c.g; this.col[i * 3 + 2] = c.b;
    this.size[i] = opt.size ?? 0.4; this.maxLife[i] = this.life[i] = opt.life ?? 1; this.grav[i] = opt.grav ?? 0;
  }
  burst(p, n, opt) { for (let k = 0; k < n; k++) this.emit(p, opt); }

  update(dt) {
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) { this.alpha[i] = 0; continue; }
      this.life[i] -= dt;
      this.vel[i * 3 + 1] -= this.grav[i] * dt;
      this.pos[i * 3] += this.vel[i * 3] * dt; this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt; this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      const t = this.life[i] / this.maxLife[i];
      this.alpha[i] = Math.min(1, t * 2.5) * Math.min(1, (1 - t) * 8);
    }
    const a = this.points.geometry.attributes;
    a.position.needsUpdate = a.color.needsUpdate = a.size.needsUpdate = a.alpha.needsUpdate = true;
  }
}

// Iconos que los espíritus muestran sobre la cabeza (corazón, Zzz, !, nota, ?)
const emoteTex = {};
export function emoteTexture(kind) {
  if (emoteTex[kind]) return emoteTex[kind];
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.lineJoin = 'round'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const outlineText = (t, col, size) => { g.font = `bold ${size}px sans-serif`; g.lineWidth = 12; g.strokeStyle = 'rgba(20,20,40,0.85)'; g.strokeText(t, 64, 68); g.fillStyle = col; g.fillText(t, 64, 68); };
  if (kind === 'heart') {
    g.beginPath(); g.moveTo(64, 108);
    g.bezierCurveTo(10, 70, 14, 22, 46, 22); g.bezierCurveTo(58, 22, 64, 32, 64, 40);
    g.bezierCurveTo(64, 32, 70, 22, 82, 22); g.bezierCurveTo(114, 22, 118, 70, 64, 108); g.closePath();
    g.lineWidth = 10; g.strokeStyle = 'rgba(60,10,30,0.8)'; g.stroke(); g.fillStyle = '#ff5c8a'; g.fill();
    g.fillStyle = 'rgba(255,255,255,0.7)'; g.beginPath(); g.ellipse(44, 42, 10, 7, -0.6, 0, 6.3); g.fill();
  } else if (kind === 'zzz') outlineText('Zz', '#cfe0ff', 74);
  else if (kind === 'alert') outlineText('!', '#ffd84a', 100);
  else if (kind === 'note') outlineText('♪', '#9ff7ff', 96);
  else if (kind === 'question') outlineText('?', '#ffffff', 96);
  else if (kind === 'sparkle') { g.fillStyle = '#fff3a8'; g.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, r = i % 2 ? 16 : 52; g.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); } g.closePath(); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; emoteTex[kind] = t; return t;
}
