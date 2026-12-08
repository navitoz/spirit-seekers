// Atmósfera: niebla con altura y luz del sol, rayos de sol, clima dinámico (lluvia, tormenta, niebla,
// arcoíris), auroras, estrellas fugaces y hojas que caen.
import * as THREE from 'three';
import { height, zoneAt } from './world.js';

// ------------------------------------------------------------------
// Niebla mejorada para TODOS los materiales: se acumula en los valles
// y toma el color del sol cuando miras hacia él.
// ------------------------------------------------------------------
export const FOG = {
  a: new Float32Array([0.3, 0.5, 0.3, 0.08]),  // xyz = dirección del sol · w = caída con la altura
  b: new Float32Array([1.0, 0.8, 0.6, 0.6]),   // rgb = color del sol · a = fuerza del brillo
  c: new Float32Array([0.010, 0.0, 0.85, 0]),  // x = densidad · y = altura base · z = máximo
};
(function installFog() {
  const C = THREE.ShaderChunk;
  C.fog_pars_vertex = '#ifdef USE_FOG\n varying float vFogDepth; varying vec3 vFogWorld;\n#endif';
  C.fog_vertex = '#ifdef USE_FOG\n vFogDepth = - mvPosition.z; vFogWorld = cameraPosition + transpose(mat3(viewMatrix)) * mvPosition.xyz;\n#endif';
  C.fog_pars_fragment = `#ifdef USE_FOG
    uniform vec3 fogColor; varying float vFogDepth; varying vec3 vFogWorld;
    uniform vec4 uFogA, uFogB, uFogC;
    #ifdef FOG_EXP2
      uniform float fogDensity;
    #else
      uniform float fogNear; uniform float fogFar;
    #endif
  #endif`;
  C.fog_fragment = `#ifdef USE_FOG
    #ifdef FOG_EXP2
      float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
    #else
      float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
    #endif
    vec3 fv = vFogWorld - cameraPosition; float fd = max(length(fv), 0.001); vec3 rd = fv / fd;
    float k = max(uFogA.w, 0.001);
    float h0 = exp(-k * (cameraPosition.y - uFogC.y));
    float integ = abs(rd.y) > 0.002 ? h0 * (1.0 - exp(-k * rd.y * fd)) / (k * rd.y) : h0 * fd;
    float hf = (1.0 - exp(-uFogC.x * max(integ, 0.0))) * uFogC.z;
    fogFactor = 1.0 - (1.0 - fogFactor) * (1.0 - hf);
    float sunAmt = pow(max(dot(rd, uFogA.xyz), 0.0), 6.0) * uFogB.a;
    vec3 fcol = mix(fogColor, uFogB.rgb, clamp(sunAmt, 0.0, 1.0));
    gl_FragColor.rgb = mix( gl_FragColor.rgb, fcol, fogFactor );
  #endif`;
  const extra = { uFogA: { value: FOG.a }, uFogB: { value: FOG.b }, uFogC: { value: FOG.c } };
  for (const k in THREE.ShaderLib) { const u = THREE.ShaderLib[k].uniforms; if (u && u.fogColor) Object.assign(u, extra); }
  Object.assign(THREE.UniformsLib.fog, extra);
})();

// ------------------------------------------------------------------
// Rayos de sol (luz que se cuela entre árboles y nubes)
// ------------------------------------------------------------------
export function godRaysShader() {
  return {
    uniforms: { tDiffuse: { value: null }, uSun: { value: new THREE.Vector2(0.5, 0.5) }, uStr: { value: 0 }, uCol: { value: new THREE.Color(1, 0.9, 0.7) }, uAspect: { value: 1.7 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 uSun; uniform float uStr, uAspect; uniform vec3 uCol; varying vec2 vUv;
      void main(){
        vec4 base = texture2D(tDiffuse, vUv);
        if (uStr <= 0.001) { gl_FragColor = base; return; }
        vec2 d = (uSun - vUv) / 40.0 * 0.85;
        float j = fract(sin(dot(vUv, vec2(12.9898, 78.233))) * 43758.5453);
        vec2 uv = vUv + d * j; float decay = 1.0; vec3 acc = vec3(0.0);
        for (int i = 0; i < 40; i++) {
          uv += d;
          vec3 s = texture2D(tDiffuse, clamp(uv, 0.0, 1.0)).rgb;
          float l = max(dot(s, vec3(0.3, 0.59, 0.11)) - 0.82, 0.0);
          acc += s * l * decay; decay *= 0.955;
        }
        vec2 q = (vUv - uSun) * vec2(uAspect, 1.0);
        float glare = exp(-dot(q, q) * 9.0) * 0.12;
        gl_FragColor = vec4(base.rgb + (acc / 40.0 * 2.4 + glare) * uCol * uStr, base.a);
      }`,
  };
}

// ------------------------------------------------------------------
// Clima
// ------------------------------------------------------------------
const WEATHERS = {
  despejado: { name: 'Despejado', icon: '☀️', over: 0, rain: 0, mist: 0, w: 4 },
  nublado:   { name: 'Nublado',   icon: '☁️', over: 0.55, rain: 0, mist: 0.1, w: 2.2 },
  lluvia:    { name: 'Lluvia',    icon: '🌧️', over: 0.78, rain: 0.65, mist: 0.25, w: 2 },
  tormenta:  { name: 'Tormenta',  icon: '⛈️', over: 0.95, rain: 1, mist: 0.3, storm: true, w: 0.9 },
  niebla:    { name: 'Niebla',    icon: '🌫️', over: 0.4, rain: 0, mist: 1, w: 1.2 },
};

export class Weather {
  constructor(game) {
    this.game = game; const W = game.world;
    this.cur = 'despejado'; this.timer = 120 + Math.random() * 60;
    this.v = { over: 0, rain: 0, mist: 0 }; this.wet = 0; this.rainbow = 0; this.flash = 0; this.aurora = 0; this.auroraNight = Math.random() < 0.45;
    this.boltT = 8; this.starT = 6; this.lastNight = 0;
    W.uniforms.uOver = W.uniforms.uOver || { value: 0 };
    W.uniforms.uWet = W.uniforms.uWet || { value: 0 };
    this.buildRain(); this.buildBolt(); this.buildLeaves(); this.buildShootingStar();
  }
  get info() { return WEATHERS[this.cur]; }
  set(id) {
    if (!WEATHERS[id] || id === this.cur) return;
    const was = this.cur; this.cur = id; this.timer = 100 + Math.random() * 100;
    const g = this.game;
    if (g.playing && !g.cinematic) {
      const msg = { lluvia: 'Empieza a llover… los espíritus de <b>agua</b> salen a jugar.', tormenta: '¡Se acerca una <b>tormenta</b>! Cuidado con los rayos.', niebla: 'Una <b>niebla</b> espesa cubre el valle…', nublado: 'El cielo se nubla.', despejado: was === 'lluvia' || was === 'tormenta' ? 'Deja de llover. Mira al cielo…' : 'El cielo se despeja.' }[id];
      if (msg) g.ui.toast(`${WEATHERS[id].icon} ${msg}`);
    }
    if (id === 'despejado' && (was === 'lluvia' || was === 'tormenta')) this.rainbowT = 80;
  }
  pick() {
    const night = this.game.world.night;
    const opts = Object.entries(WEATHERS).filter(([k]) => k !== this.cur);
    const tot = opts.reduce((s, [, w]) => s + w.w, 0); let r = Math.random() * tot;
    for (const [k, w] of opts) if ((r -= w.w) <= 0) return k === 'niebla' && night < 0.5 && Math.random() < 0.5 ? 'nublado' : k;
    return 'despejado';
  }

  buildRain() {
    const N = 4000, pos = new Float32Array(N * 2 * 3), tail = new Float32Array(N * 2);
    for (let i = 0; i < N; i++) {
      const x = Math.random() * 70, y = Math.random() * 40, z = Math.random() * 70;
      pos.set([x, y, z, x, y, z], i * 6); tail[i * 2 + 1] = 1;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('tail', new THREE.BufferAttribute(tail, 1));
    this.rainU = { uTime: { value: 0 }, uCenter: { value: new THREE.Vector3() }, uRain: { value: 0 }, uWind: { value: new THREE.Vector2(3, 1) }, uCol: { value: new THREE.Color(0.75, 0.85, 1) } };
    const m = new THREE.ShaderMaterial({
      uniforms: this.rainU, transparent: true, depthWrite: false,
      vertexShader: `attribute float tail; uniform float uTime; uniform vec3 uCenter; uniform vec2 uWind; varying float vT;
        void main(){ vec3 box = vec3(70.0, 40.0, 70.0); vec3 vel = vec3(uWind.x, -32.0, uWind.y);
          vec3 p = position + vel * uTime; vec3 o = uCenter - box * 0.5; p = o + mod(p - o, box);
          p -= normalize(vel) * tail * 1.1; vT = tail;
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
      fragmentShader: `uniform float uRain; uniform vec3 uCol; varying float vT; void main(){ gl_FragColor = vec4(uCol, (0.15 + vT * 0.3) * uRain); }`,
    });
    this.rain = new THREE.LineSegments(g, m); this.rain.frustumCulled = false; this.rain.visible = false; this.rainN = N;
    this.game.scene.add(this.rain);
  }
  buildBolt() {
    this.bolt = new THREE.Line(new THREE.BufferGeometry().setFromPoints(new Array(14).fill(0).map(() => new THREE.Vector3())), new THREE.LineBasicMaterial({ color: 0xdfe8ff, transparent: true, fog: false }));
    this.bolt.visible = false; this.bolt.frustumCulled = false; this.game.scene.add(this.bolt);
  }
  strike() {
    const g = this.game, c = g.camera.position, a = Math.random() * Math.PI * 2, d = 90 + Math.random() * 120;
    const x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d, y0 = Math.max(height(x, z), 0);
    const p = this.bolt.geometry.attributes.position;
    for (let i = 0; i < 14; i++) { const t = i / 13; p.setXYZ(i, x + (Math.random() - 0.5) * 12 * (1 - t * 0.5), y0 + 160 * (1 - t), z + (Math.random() - 0.5) * 12 * (1 - t * 0.5)); }
    p.needsUpdate = true; this.bolt.visible = true; this.boltVis = 0.18; this.flash = 1;
    setTimeout(() => g.audio.thunder?.(), 300 + d * 6);
  }
  buildLeaves() {
    const N = 70, geo = new THREE.SphereGeometry(0.16, 6, 4); geo.scale(1, 0.12, 0.6);
    this.leaves = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), N);
    this.leafD = []; const cols = ['#7fc94a', '#a8d84a', '#f0b042', '#e07a3a', '#f7a8c8'];
    for (let i = 0; i < N; i++) { this.leafD.push({ p: new THREE.Vector3(0, -999, 0), v: Math.random() * 6, s: 0.6 + Math.random() * 0.8, life: 0 }); this.leaves.setColorAt(i, new THREE.Color(cols[i % cols.length])); }
    this.leaves.frustumCulled = false; this.game.scene.add(this.leaves);
  }
  buildShootingStar() {
    const m = new THREE.ShaderMaterial({
      uniforms: { uA: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      vertexShader: 'attribute float t; varying float vT; void main(){ vT=t; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'uniform float uA; varying float vT; void main(){ gl_FragColor=vec4(vec3(1.,.95,.85), vT*uA); }',
    });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3)); g.setAttribute('t', new THREE.BufferAttribute(new Float32Array([0, 1]), 1));
    this.sstar = new THREE.Line(g, m); this.sstar.frustumCulled = false; this.sstar.visible = false; this.game.scene.add(this.sstar);
  }

  update(dt) {
    const g = this.game, W = g.world, on = g.settings.weather !== false;
    this.timer -= dt;
    if (this.timer <= 0) this.set(on ? this.pick() : 'despejado');
    if (!on && this.cur !== 'despejado') this.set('despejado');
    const T = WEATHERS[this.cur];
    // niebla de madrugada aunque esté despejado
    const morning = Math.max(0, 1 - Math.abs(W.time - 0.27) / 0.06);
    const tgt = { over: T.over, rain: T.rain, mist: Math.max(T.mist, morning * 0.8) };
    for (const k in this.v) this.v[k] += (tgt[k] - this.v[k]) * Math.min(1, dt * 0.12);
    this.wet = Math.max(0, Math.min(1, this.wet + (this.v.rain > 0.2 ? dt * 0.06 : -dt * 0.012)));
    this.rainbowT = Math.max(0, (this.rainbowT || 0) - dt);
    const sunUp = Math.max(0, 1 - W.night * 1.5);
    this.rainbow += ((this.rainbowT > 0 ? 1 : 0) * sunUp * (1 - this.v.over) - this.rainbow) * Math.min(1, dt * 0.3);
    // auroras: algunas noches despejadas
    if (W.night > 0.5 && this.lastNight <= 0.5) this.auroraNight = Math.random() < 0.45;
    this.lastNight = W.night;
    this.aurora += ((this.auroraNight ? W.night * (1 - this.v.over) : 0) - this.aurora) * Math.min(1, dt * 0.2);

    // lluvia que sigue a la cámara
    const cam = g.camera.position;
    this.rainU.uTime.value += dt; this.rainU.uCenter.value.copy(cam); this.rainU.uRain.value = this.v.rain;
    this.rain.visible = this.v.rain > 0.02;
    this.rain.geometry.setDrawRange(0, Math.floor(this.rainN * 2 * Math.min(1, this.v.rain * 1.2)));
    this.rainU.uCol.value.setRGB(0.75, 0.85, 1).multiplyScalar(1 - W.night * 0.6);
    if (this.v.rain > 0.05 && g.player) {
      const n = Math.floor(this.v.rain * 30 * dt * 60 / 60 + Math.random());
      for (let i = 0; i < n; i++) {
        const a = Math.random() * 6.28, r = Math.random() * 18, x = cam.x + Math.cos(a) * r, z = cam.z + Math.sin(a) * r;
        const y = Math.max(height(x, z), 0) + 0.05;
        g.particles.emit(new THREE.Vector3(x, y, z), { color: new THREE.Color(0.6, 0.7, 0.85).multiplyScalar(1 - W.night * 0.5), size: 0.14, spread: 0.05, vel: [0, 1.2, 0], velRand: 1.2, grav: 9, life: 0.25 });
      }
    }
    g.audio.setRain?.(this.v.rain);
    // rayos
    if (T.storm && this.v.rain > 0.6) { this.boltT -= dt; if (this.boltT <= 0) { this.boltT = 5 + Math.random() * 10; this.strike(); } }
    this.flash = Math.max(0, this.flash - dt * 3.5);
    if (this.boltVis > 0) { this.boltVis -= dt; this.bolt.material.opacity = Math.random() > 0.3 ? 1 : 0.2; if (this.boltVis <= 0) this.bolt.visible = false; }

    // estrella fugaz
    this.starT -= dt;
    if (this.sstarT > 0) {
      this.sstarT -= dt; const k = 1 - this.sstarT / 0.9;
      const p = this.sstar.geometry.attributes.position, h = this.sstarP;
      const a = h.a.clone().lerp(h.b, k), b = h.a.clone().lerp(h.b, Math.max(0, k - 0.25));
      p.setXYZ(0, b.x, b.y, b.z); p.setXYZ(1, a.x, a.y, a.z); p.needsUpdate = true;
      this.sstar.material.uniforms.uA.value = Math.sin(k * Math.PI) * 0.9;
      if (this.sstarT <= 0) this.sstar.visible = false;
    } else if (this.starT <= 0 && W.night > 0.7 && this.v.over < 0.4) {
      this.starT = 6 + Math.random() * 14; this.sstarT = 0.9; this.sstar.visible = true;
      const az = Math.random() * 6.28, el = 0.35 + Math.random() * 0.4, R = 900;
      const a = new THREE.Vector3(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)).multiplyScalar(R).add(cam);
      const b = a.clone().add(new THREE.Vector3(Math.random() - 0.5, -0.4, Math.random() - 0.5).normalize().multiplyScalar(260));
      this.sstarP = { a, b };
    }

    // hojas que caen cerca de los árboles
    if (g.player) {
      const pp = g.player.pos, dm = new THREE.Object3D(), t = W.uniforms.uTime.value;
      this.leafD.forEach((L, i) => {
        L.life -= dt;
        if (L.life <= 0 || L.p.y < height(L.p.x, L.p.z)) {
          const tr = W.nearestTree?.(pp.clone().add(new THREE.Vector3((Math.random() - 0.5) * 40, 0, (Math.random() - 0.5) * 40)), 14);
          if (tr && tr.kind === 'round') { L.p.set(tr.x + (Math.random() - 0.5) * 4 * tr.s, tr.y + 3.5 * tr.s + Math.random() * 2, tr.z + (Math.random() - 0.5) * 4 * tr.s); L.life = 6 + Math.random() * 6; }
          else { L.p.y = -999; L.life = 1 + Math.random(); }
        } else {
          L.p.x += (Math.sin(t * 1.3 + i) * 0.8 + 0.6 + this.v.rain) * dt; L.p.z += Math.cos(t * 1.1 + i * 2) * 0.6 * dt;
          L.p.y -= (0.9 + this.v.rain * 2) * dt;
        }
        dm.position.copy(L.p); dm.rotation.set(t * 2 + i, t * 1.3 + i * 0.7, Math.sin(t * 3 + i) * 0.8); dm.scale.setScalar(L.s); dm.updateMatrix();
        this.leaves.setMatrixAt(i, dm.matrix);
      });
      this.leaves.instanceMatrix.needsUpdate = true;
    }
  }

  // ajusta el cielo, la luz y la niebla del mundo después de su actualización
  apply() {
    const W = this.game.world, o = this.v.over, n = W.night;
    W.uniforms.uOver.value = o; W.uniforms.uWet.value = this.wet;
    W.skyU.over.value = o; W.skyU.rainbow.value = this.rainbow; W.skyU.aurora.value = this.aurora; W.skyU.flash.value = this.flash;
    const grey = (c, k) => { const l = c.r * 0.3 + c.g * 0.59 + c.b * 0.11; c.lerp(new THREE.Color(l, l, l * 1.05), k); };
    for (const u of [W.skyU.top.value, W.skyU.hor.value, W.skyU.bot.value]) { grey(u, o * 0.75); u.multiplyScalar(1 - o * 0.35); u.addScalar(this.flash * 0.5); }
    grey(W.scene.fog.color, o * 0.7); W.scene.fog.color.multiplyScalar(1 - o * 0.3);
    W.scene.fog.far *= 1 - o * 0.35 - this.v.mist * 0.25; W.scene.fog.near *= 1 - o * 0.4 - this.v.mist * 0.5;
    W.sun.intensity *= 1 - o * 0.72; W.hemi.intensity *= 1 - o * 0.25; W.hemi.intensity += this.flash * 2.5;
    W.cloudMat.color.multiplyScalar(1 - o * 0.45);
    // parámetros de la niebla con altura
    const sd = W.skyU.sunDir.value, day = 1 - n;
    FOG.a[0] = sd.x; FOG.a[1] = sd.y; FOG.a[2] = sd.z; FOG.a[3] = 0.085;
    const sc = W.sun.color; FOG.b[0] = sc.r; FOG.b[1] = sc.g * 0.92; FOG.b[2] = sc.b * 0.8; FOG.b[3] = 0.75 * day * (1 - o * 0.8);
    FOG.c[0] = 0.006 + this.v.mist * 0.05 + o * 0.006 + n * 0.004; FOG.c[1] = 0; FOG.c[2] = 0.55 + this.v.mist * 0.35;
  }
}
