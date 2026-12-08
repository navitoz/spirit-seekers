// Spirit Seekers — Parte 1: Valle Verde.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as skClone } from 'three/addons/utils/SkeletonUtils.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { World, height, zoneAt, PLACES, ZONE_NAMES, CHEST_SPOTS } from './world.js';
import { Particles } from './particles.js';
import { Spirit, SPECIES, TYPES, RARITY, rollSpecies, SPIRIT_GLOW } from './spirits.js';
import { Player, HEROES } from './player.js';
import { Enemies, Combat } from './enemies.js';
import { FX, Powers, COMBOS } from './powers.js';
import { Audio } from './audio.js';
import { UI } from './ui.js';

const $ = (id) => document.getElementById(id);
const SAVE_KEY = 'spiritseekers.save.v1';
const esc = (s) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const CHESTS = [
  { id: 'c1', pos: CHEST_SPOTS[0], spirit: 'cuarzon', crystals: 15, hint: 'entre las rocas' },
  { id: 'c2', pos: CHEST_SPOTS[1], spirit: 'marea', crystals: 30, hint: 'en la costa oeste' },
  { id: 'c3', pos: CHEST_SPOTS[2], spirit: 'cefiro', crystals: 20, hint: 'al borde de la pradera' },
];

// Los modelos vienen como glTF en JSON con el búfer en base64; aquí se rearman como GLB en memoria.
function embeddedToGlb(json) {
  const uri = json.buffers[0].uri; delete json.buffers[0].uri;
  const raw = atob(uri.slice(uri.indexOf(',') + 1)); const bin = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bin[i] = raw.charCodeAt(i);
  let js = new TextEncoder().encode(JSON.stringify(json));
  const jpad = (4 - js.length % 4) % 4, bpad = (4 - bin.length % 4) % 4;
  const total = 12 + 8 + js.length + jpad + 8 + bin.length + bpad;
  const out = new ArrayBuffer(total), dv = new DataView(out), u8 = new Uint8Array(out);
  dv.setUint32(0, 0x46546C67, true); dv.setUint32(4, 2, true); dv.setUint32(8, total, true);
  dv.setUint32(12, js.length + jpad, true); dv.setUint32(16, 0x4E4F534A, true); u8.set(js, 20); u8.fill(0x20, 20 + js.length, 20 + js.length + jpad);
  let o = 20 + js.length + jpad;
  dv.setUint32(o, bin.length + bpad, true); dv.setUint32(o + 4, 0x004E4942, true); u8.set(bin, o + 8);
  return out;
}

class Game {
  constructor() {
    this.canvas = $('c');
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(58, 1, 0.1, 3000);
    this.clock = new THREE.Clock();
    this.quality = 'alta';
    this.audio = new Audio();
    this.ui = new UI(this);
    this.input = { f: 0, r: 0, run: false, jump: false, dodge: false, capture: false, shoot: false, mdx: 0, mdy: 0, wheel: 0, keys: new Set() };
    this.party = []; this.reserve = []; this.wild = []; this.maxParty = 3;
    this.dangerLevel = 0; this.cinematic = null; this.playing = false; this.uiOpen = false; this.paused = false;
    this.capture = null;
    this.save = this.loadSave();
    this.resize(); addEventListener('resize', () => this.resize());
  }

  // ---------------- Guardado ----------------
  loadSave() {
    const blank = { v: 1, hero: null, party: [], reserve: [], seen: {}, caught: {}, chests: [], crystals: 0, time: 0.3, intro: false, first: false };
    try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); if (s && s.v === 1) return Object.assign(blank, s); } catch (e) { /* sin guardado */ }
    return blank;
  }
  writeSave() {
    const s = this.save;
    s.party = this.party.map(x => x.toSave()); s.reserve = this.reserve.map(x => x.toSave()); s.time = this.world.time;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch (e) { /* almacenamiento no disponible */ }
  }

  resize() {
    const w = innerWidth, h = innerHeight;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, this.quality === 'alta' ? 1.5 : 1));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    this.composer?.setSize(w, h);
  }

  setQuality(q) {
    this.quality = q;
    this.renderer.shadowMap.enabled = q === 'alta';
    this.scene.traverse(o => { if (o.material) o.material.needsUpdate = true; });
    $('btnQuality').textContent = 'Calidad: ' + (q === 'alta' ? 'Alta' : 'Baja');
    this.resize();
  }

  // ---------------- Carga ----------------
  async load() {
    const loader = new GLTFLoader();
    const files = ['Mage', 'Rogue', 'Skeleton_Minion', 'Skeleton_Warrior'];
    const prog = {}; const upd = () => { const v = Object.values(prog); $('loadbar').style.width = (v.reduce((a, b) => a + b, 0) / files.length * 85) + '%'; };
    const gl = await Promise.all(files.map(async (f) => {
      const json = await (await fetch(`models/${f}.gltf.json`)).json();
      prog[f] = 0.8; upd();
      const res = await new Promise((res, rej) => loader.parse(embeddedToGlb(json), '', res, rej));
      prog[f] = 1; upd();
      return res;
    }));
    this.gltf = Object.fromEntries(files.map((f, i) => [f, gl[i]]));
    $('loadtxt').textContent = 'Creando la isla…';
    await new Promise(r => setTimeout(r, 30));
    this.world = new World(this.scene);
    this.world.time = this.save.time || 0.3;
    this.particles = new Particles(this.scene);
    this.combat = new Combat(this);
    this.fx = new FX(this); this.powers = new Powers(this); this.timeScale = 1;
    this.enemies = new Enemies(this, this.gltf);
    $('loadbar').style.width = '92%'; $('loadtxt').textContent = 'Despertando a los espíritus…';
    await new Promise(r => setTimeout(r, 30));
    this.ui.makeThumbs();
    this.buildChests();
    this.buildBeam();
    this.partyLights = [0, 1, 2].map(() => { const l = new THREE.PointLight(0xffffff, 0, 9, 1.6); this.scene.add(l); return l; });
    // post-proceso (bloom = brillo mágico)
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.55, 0.6, 0.82);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    // gradación de color tipo cine: viñeta, saturación y un toque cálido
    this.grade = new ShaderPass({
      uniforms: { tDiffuse: { value: null }, uNight: { value: 0 }, uTime: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform sampler2D tDiffuse; uniform float uNight, uTime; varying vec2 vUv;
        void main(){ vec4 c = texture2D(tDiffuse, vUv);
          float l = dot(c.rgb, vec3(0.299,0.587,0.114));
          c.rgb = mix(vec3(l), c.rgb, 1.14);
          c.rgb = mix(c.rgb, c.rgb*vec3(1.04,1.0,0.94), 1.0-uNight);
          c.rgb = mix(c.rgb, c.rgb*vec3(0.92,0.96,1.12), uNight);
          vec2 d = vUv-0.5; float v = smoothstep(0.85, 0.25, length(d*vec2(1.1,1.0)));
          c.rgb *= mix(0.72, 1.0, v);
          c.rgb += (fract(sin(dot(vUv*vec2(uTime,uTime*1.3), vec2(12.9898,78.233)))*43758.5453)-0.5)*0.018;
          gl_FragColor = c; }`,
    });
    this.composer.addPass(this.grade);
    this.resize();
    $('loadbar').style.width = '100%';
    this.ui.show('loading', false);
    this.showTitle();
    this.bindInput();
    this.renderer.setAnimationLoop(() => this.frame());
  }

  // ---------------- Pantallas ----------------
  showTitle() {
    this.mode = 'title';
    this.ui.show('title');
    $('btnContinue').classList.toggle('hidden', !this.save.hero);
    $('btnNew').textContent = this.save.hero ? 'Nueva partida' : 'Empezar';
    $('btnContinue').onclick = () => { this.audio.unlock(); this.startGame(this.save.hero, false); };
    $('btnNew').onclick = () => {
      this.audio.unlock();
      if (this.save.hero && !this.confirmNew) { this.confirmNew = true; $('btnNew').textContent = '¿Seguro? Se borra tu partida'; return; }
      this.save = this.loadSave(); Object.assign(this.save, { hero: null, party: [], reserve: [], seen: {}, caught: {}, chests: [], crystals: 0, intro: false, first: false });
      this.showSelect();
    };
    // gente de prueba alrededor del campamento para la pantalla de título
    if (!this.titleSpirits) {
      this.titleSpirits = ['musgoloco', 'pyrron', 'plumin', 'glubulo', 'rocadillo'].map((id, i) => {
        const a = i / 5 * Math.PI * 2;
        const p = PLACES.camp.clone().add(new THREE.Vector3(Math.cos(a) * 6, 0, Math.sin(a) * 6));
        const s = new Spirit(this, id, { pos: p, home: p }); s.wanderR = 2;
        return s;
      });
    }
  }

  showSelect() {
    this.mode = 'select';
    this.ui.show('title', false); this.ui.show('select');
    this.selModels = {};
    for (const [i, s] of (this.titleSpirits || []).entries()) { const p = PLACES.camp.clone().add(new THREE.Vector3((i - 2) * 2.4, 0, -3.5)); s.setPos(p); s.home.copy(p); }
    const base = PLACES.camp.clone().add(new THREE.Vector3(0, 0, 2));
    [['navi', -1.6], ['valo', 1.6]].forEach(([id, x]) => {
      const gl = this.gltf[HEROES[id].model];
      const m = skClone(gl.scene);
      m.traverse(o => { if (o.isMesh) { o.castShadow = true; if (HEROES[id].hide.includes(o.name)) o.visible = false; } });
      m.position.set(base.x + x, height(base.x + x, base.z), base.z); m.rotation.y = 0;
      const mixer = new THREE.AnimationMixer(m); const idle = mixer.clipAction(gl.animations.find(a => a.name === 'Idle')); idle.play();
      this.scene.add(m); this.selModels[id] = { m, mixer, gl, idle };
    });
    document.querySelectorAll('#select .card').forEach(c => {
      c.onmouseenter = () => this.cheer(c.dataset.hero);
      c.onfocus = () => this.cheer(c.dataset.hero);
      c.onclick = () => { this.audio.unlock(); this.startGame(c.dataset.hero, true); };
    });
  }
  cheer(id) {
    const s = this.selModels?.[id]; if (!s) return;
    const a = s.mixer.clipAction(s.gl.animations.find(x => x.name === 'Cheer')); a.setLoop(THREE.LoopOnce); a.reset().play(); a.clampWhenFinished = false;
    s.idle.crossFadeTo(a, 0.2); setTimeout(() => { s.idle.reset().play(); a.crossFadeTo(s.idle, 0.3); }, 1400);
    this.audio.levelUp();
  }

  startGame(heroId, isNew) {
    this.ui.show('title', false); this.ui.show('select', false);
    if (this.selModels) { for (const s of Object.values(this.selModels)) this.scene.remove(s.m); this.selModels = null; }
    if (this.titleSpirits) { this.titleSpirits.forEach(s => s.dispose()); this.titleSpirits = null; }
    this.save.hero = heroId;
    this.player = new Player(this, heroId, this.gltf[HEROES[heroId].model]);
    // restaurar espíritus
    const mk = (d) => new Spirit(this, d.s, { id: d.id, level: d.l, stage: d.st, shiny: !!d.sh, friend: d.f, xp: d.x, state: 'party', pos: this.player.pos.clone().add(new THREE.Vector3(Math.random() * 3 - 1.5, 0, 2 + Math.random() * 2)) });
    this.party = this.save.party.map(mk);
    this.reserve = this.save.reserve.map(d => { const s = mk(d); s.state = 'reserve'; this.scene.remove(s.model); return s; });
    this.ui.renderParty();
    this.playing = true; this.mode = 'play';
    this.ui.show('hud');
    if (isNew || !this.save.intro) this.introCinematic();
    else this.ui.toast(`¡Bienvenido de vuelta, <b>${HEROES[heroId].name}</b>!`);
    this.writeSave();
  }

  // ---------------- Cinemáticas ----------------
  runCinematic(steps, onEnd) {
    // steps: [{dur, cam:(t)=>[pos,look], title, sub}]
    this.cinematic = { steps, i: 0, t: 0, onEnd };
    this.input.capture = false;
    this.ui.letterbox(true);
    document.exitPointerLock?.();
  }
  endCinematic() {
    const c = this.cinematic; if (!c) return;
    this.cinematic = null; this.ui.letterbox(false); this.ui.cineText(null);
    this.player.camInit = false;
    c.onEnd && c.onEnd();
  }
  updateCinematic(dt) {
    const c = this.cinematic; const st = c.steps[c.i];
    if (c.t === 0 && st.title) this.ui.cineText(st.title, st.sub); else if (c.t === 0) this.ui.cineText(null);
    if (c.t === 0 && st.onStart) st.onStart();
    c.t += dt;
    const k = Math.min(1, c.t / st.dur), e = k * k * (3 - 2 * k);
    const [p, l] = st.cam(e);
    p.y = Math.max(p.y, height(p.x, p.z) + 1.3, 0.8);
    this.camera.position.copy(p); this.camera.lookAt(l);
    if (c.t >= st.dur) { c.i++; c.t = 0; if (c.i >= c.steps.length) this.endCinematic(); }
  }

  introCinematic() {
    const camp = PLACES.camp.clone(); camp.y = height(camp.x, camp.z);
    const pl = this.player;
    this.runCinematic([
      { dur: 7, title: 'Valle Verde', sub: 'Mundo 1', cam: (t) => { const a = -0.6 + t * 1.4; return [new THREE.Vector3(Math.cos(a) * 230, 110 - t * 30, Math.sin(a) * 230), new THREE.Vector3(0, 10, 0)]; } },
      { dur: 4.5, title: 'Una isla llena de espíritus', sub: 'Fuego, agua, planta, tierra y viento', cam: (t) => [new THREE.Vector3(PLACES.volcano.x - 60 + t * 30, 60, PLACES.volcano.z + 70), PLACES.volcano.clone().setY(25)] },
      { dur: 4.5, title: 'La Cueva Raíz', sub: 'Sus guardianes esperan a alguien fuerte', cam: (t) => { const d = PLACES.dungeon; return [new THREE.Vector3(d.x + 18 - t * 8, height(d.x, d.z) + 9 - t * 3, d.z + 30 - t * 10), new THREE.Vector3(d.x, height(d.x, d.z) + 5, d.z)]; } },
      { dur: 5, title: `${HEROES[pl.heroId].name}`, sub: 'Buscador de espíritus', cam: (t) => [camp.clone().add(new THREE.Vector3(14 - t * 10, 10 - t * 6, 22 - t * 12)), pl.pos.clone().add(new THREE.Vector3(0, 1.8, 0))], onStart: () => pl.oneshot('Cheer', 1.5) },
    ], () => {
      this.save.intro = true; this.writeSave();
      this.ui.toast('Mira a tu alrededor: hay <b>espíritus</b> cerca. Apúntales y mantén <b>E</b> para capturarlos.', true);
    });
  }

  captureCinematic(sp) {
    const p = sp.pos.clone();
    this.runCinematic([
      { dur: 3.2, title: '¡Tu primer espíritu!', sub: `${sp.sp.name} se une a tu equipo`, cam: (t) => { const a = t * 2.2; return [p.clone().add(new THREE.Vector3(Math.cos(a) * 4.5, 2 + t, Math.sin(a) * 4.5)), p.clone().add(new THREE.Vector3(0, 1, 0))]; } },
    ]);
  }

  chestCinematic(ch, onOpen) {
    const p = ch.group.position.clone();
    const back = this.player.pos.clone().sub(p).setY(0).normalize();
    const side = new THREE.Vector3(-back.z, 0, back.x);
    const a0 = Math.atan2(side.z, side.x);
    this.runCinematic([
      { dur: 1.4, cam: (t) => [p.clone().addScaledVector(side, 6.5 - t * 2).addScaledVector(back, 1.5).add(new THREE.Vector3(0, 4.5 - t * 1.5, 0)), p.clone().add(new THREE.Vector3(0, 0.6, 0))], onStart: () => this.player.oneshot('Interact', 1) },
      { dur: 2.8, title: '¡Cofre secreto!', cam: (t) => { const a = a0 + t * 0.7; return [p.clone().add(new THREE.Vector3(Math.cos(a) * 4.8, 3 + t * 1.5, Math.sin(a) * 4.8)), p.clone().add(new THREE.Vector3(0, 1 + t * 1.2, 0))]; }, onStart: onOpen },
    ]);
  }

  // ---------------- Cofres ----------------
  buildChests() {
    const wood = new THREE.MeshStandardMaterial({ color: 0x8a5a32, roughness: 0.8 });
    const gold = new THREE.MeshStandardMaterial({ color: 0xffcf4a, metalness: 0.8, roughness: 0.25, emissive: 0x553300, emissiveIntensity: 0.6 });
    this.chests = CHESTS.map(c => {
      const g = new THREE.Group();
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.8, 0.9), wood); base.position.y = 0.4;
      const lidPivot = new THREE.Group(); lidPivot.position.set(0, 0.8, -0.45);
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.4, 12, 1, false, 0, Math.PI), wood); lid.rotation.z = Math.PI / 2; lid.rotation.y = 0; lid.position.z = 0.45;
      lidPivot.add(lid);
      for (const x of [-0.55, 0.55]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.84, 0.94), gold); b.position.set(x, 0.4, 0); g.add(b); }
      const lock = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.26, 0.08), gold); lock.position.set(0, 0.7, 0.47);
      g.add(base, lidPivot, lock);
      g.traverse(o => { if (o.isMesh) o.castShadow = true; });
      const y = height(c.pos.x, c.pos.z); g.position.set(c.pos.x, y, c.pos.z); g.rotation.y = Math.random() * 6;
      this.scene.add(g);
      const opened = this.save.chests.includes(c.id);
      if (opened) lidPivot.rotation.x = -1.9;
      this.world.addCollider(c.pos.x, c.pos.z, 0.9);
      return { ...c, group: g, lid: lidPivot, opened };
    });
  }

  openChest(ch) {
    ch.opened = true; this.save.chests.push(ch.id);
    this.chestCinematic(ch, () => {
      this.audio.chest();
      const p = ch.group.position.clone().add(new THREE.Vector3(0, 1, 0));
      let t = 0; const anim = setInterval(() => { t += 0.05; ch.lid.rotation.x = -Math.min(1.9, t * 3); if (t > 0.7) clearInterval(anim); }, 16);
      for (let i = 0; i < 4; i++) setTimeout(() => this.particles.burst(p, 40, { color: new THREE.Color(i % 2 ? '#ffd36a' : '#7ff0ff'), size: 0.6, spread: 0.6, vel: [0, 5, 0], velRand: 5, grav: 4, life: 1.4 }), i * 200);
      this.save.crystals += ch.crystals;
      setTimeout(() => {
        const s = new Spirit(this, ch.spirit, { pos: ch.group.position.clone().add(new THREE.Vector3(2.2, 0, 0)), home: ch.group.position, level: 4 + this.dangerLevel });
        this.wild.push(s); s.fromChest = true;
        this.discover(s);
        this.ui.toast(`¡Del cofre salió <b>${esc(s.sp.name)}</b> (${RARITY[s.sp.rarity].name})! Captúralo antes de que escape. +${ch.crystals} ◆`, true);
      }, 900);
      this.writeSave();
    });
  }

  // ---------------- Captura ----------------
  buildBeam() {
    const m = new THREE.MeshBasicMaterial({ color: 0x7ff0ff, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false });
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.16, 1, 10, 1, true), m);
    this.beam.geometry.translate(0, 0.5, 0); this.beam.geometry.rotateX(Math.PI / 2);
    this.beamCore = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.05, 1, 6, 1, true).translate(0, 0.5, 0).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.beam.visible = this.beamCore.visible = false;
    this.scene.add(this.beam, this.beamCore);
  }

  pickCaptureTarget() {
    const fwd = new THREE.Vector3(); this.camera.getWorldDirection(fwd); fwd.y = 0; fwd.normalize();
    let best = null, bs = Infinity;
    for (const s of this.wild) {
      if (s.state !== 'wild') continue;
      const to = s.pos.clone().sub(this.player.pos); const d = to.length(); if (d > 16) continue;
      to.y = 0; to.normalize();
      const ang = Math.acos(THREE.MathUtils.clamp(to.dot(fwd), -1, 1));
      if (ang > 0.75 && d > 3.5) continue;
      const score = ang * 8 + d;
      if (score < bs) { bs = score; best = s; }
    }
    return best;
  }

  updateCapture(dt) {
    const pl = this.player, inp = this.input;
    if (inp.capture && !this.cinematic && !pl.dead) {
      if (!this.capture || this.capture.spirit.state !== 'wild' || this.capture.spirit.pos.distanceTo(pl.pos) > 19) {
        const t = this.pickCaptureTarget();
        this.capture = t ? { spirit: t, p: 0, tick: 0 } : null;
        if (t) { this.audio.beamStart(); this.discover(t); }
      }
    } else this.capture = null;

    const c = this.capture;
    if (!c) { this.beam.visible = this.beamCore.visible = false; this.ui.setCapture(null); return; }
    const s = c.spirit, R = s.rarity;
    const need = R.capture / pl.hero.captureBonus * (1 + (s.level - 1) * 0.04);
    c.p += dt / need;
    // los raros forcejean
    if (s.sp.rarity !== 'comun' && Math.random() < dt * 1.2) { c.p = Math.max(0, c.p - 0.12); this.particles.burst(s.pos.clone().add(new THREE.Vector3(0, 1, 0)), 10, { color: new THREE.Color(s.type.glow), size: 0.4, spread: 0.4, vel: [0, 2, 0], velRand: 4, life: 0.4 }); }
    pl.aimFacing = Math.atan2(s.pos.x - pl.pos.x, s.pos.z - pl.pos.z);
    // rayo
    const a = pl.tip(), b = s.pos.clone().add(new THREE.Vector3(0, 0.9 * s.model.userData.scale, 0));
    const len = a.distanceTo(b);
    for (const m of [this.beam, this.beamCore]) { m.visible = true; m.position.copy(a); m.lookAt(b); m.scale.set(1 + Math.sin(performance.now() / 40) * 0.25, 1 + Math.sin(performance.now() / 40) * 0.25, len); }
    this.beam.material.color.set(s.type.glow);
    if (Math.random() < dt * 40) {
      const t = Math.random(); const p = a.clone().lerp(b, t);
      this.particles.emit(p, { color: new THREE.Color(s.type.glow), size: 0.3, spread: 0.25, vel: [(a.x - b.x) * 0.8, (a.y - b.y) * 0.8, (a.z - b.z) * 0.8], velRand: 0.4, life: 0.4 });
    }
    c.tick -= dt; if (c.tick <= 0) { c.tick = 0.18; this.audio.beamTick(c.p); }
    const sc = b.clone().project(this.camera);
    this.ui.setCapture({ x: (sc.x * 0.5 + 0.5) * innerWidth, y: (-sc.y * 0.5 + 0.5) * innerHeight }, Math.min(1, c.p), `${s.sp.name}${s.shiny ? ' ✦' : ''} · ${R.name}`);
    if (c.p >= 1) this.completeCapture(s);
  }

  completeCapture(s) {
    this.capture = null; this.beam.visible = this.beamCore.visible = false; this.ui.setCapture(null);
    this.audio.capture();
    const p = s.pos.clone().add(new THREE.Vector3(0, 1, 0));
    this.particles.burst(p, 60, { color: new THREE.Color(s.type.glow), size: 0.55, spread: 0.5, vel: [0, 2, 0], velRand: 7, life: 1.0 });
    this.particles.burst(p, 30, { color: new THREE.Color('#ffffff'), size: 0.4, spread: 0.3, vel: [0, 3, 0], velRand: 4, life: 0.8 });
    this.wild = this.wild.filter(x => x !== s);
    s.setActivity('wander'); s.friend = 5;
    for (const o of this.party) o.say('note');
    this.save.caught[s.speciesId] = (this.save.caught[s.speciesId] || 0) + 1;
    const first = !this.save.first;
    if (this.party.length < this.maxParty) { s.state = 'party'; this.party.push(s); this.ui.toast(`¡Capturaste a <b>${esc(s.sp.name)}</b>${s.shiny ? ' <b>✦ brillante</b>' : ''}! Ahora te acompaña.`, true); }
    else { s.state = 'reserve'; this.scene.remove(s.model); this.reserve.push(s); this.ui.toast(`¡Capturaste a <b>${esc(s.sp.name)}</b>! Tu equipo está lleno: lo guardé en tu <b>reserva</b> (Tab).`, true); }
    this.player.oneshot('Cheer', 1.2);
    this.ui.renderParty();
    if (first) { this.save.first = true; this.captureCinematic(s); }
    this.writeSave();
  }

  discover(s) {
    if (!this.save.seen[s.speciesId]) {
      this.save.seen[s.speciesId] = true;
      if (s.sp.rarity !== 'comun') this.ui.toast(`Nuevo en la enciclopedia: <b>${esc(s.sp.name)}</b> · <span style="color:${RARITY[s.sp.rarity].color}">${RARITY[s.sp.rarity].name}</span>`);
    }
  }

  swapSpirit(id) {
    const ip = this.party.findIndex(s => s.id === id);
    if (ip >= 0) { const [s] = this.party.splice(ip, 1); s.state = 'reserve'; this.scene.remove(s.model); this.reserve.push(s); }
    else {
      if (this.party.length >= this.maxParty) { this.ui.toast(`Solo te pueden seguir <b>${this.maxParty}</b> espíritus. Guarda uno primero.`); return; }
      const ir = this.reserve.findIndex(s => s.id === id); if (ir < 0) return;
      const [s] = this.reserve.splice(ir, 1); s.state = 'party'; s.setPos(this.player.pos.clone().add(new THREE.Vector3(1.5, 0, 1.5))); this.scene.add(s.model); this.party.push(s);
    }
    this.ui.renderParty(); this.writeSave();
  }

  // ---------------- Espíritus salvajes ----------------
  updateWildSpawns(dt) {
    this.wildT = (this.wildT || 0) - dt;
    const pl = this.player, night = this.world.night;
    for (const s of this.wild) if (s.pos.distanceTo(pl.pos) > 95 && !s.fixed) s.gone = true;
    this.wild = this.wild.filter(s => { if (s.gone) { s.dispose(); return false; } return true; });
    if (this.wildT > 0) return;
    this.wildT = 0.6;
    if (this.wild.filter(s => !s.fixed).length < 16) {
      for (let tries = 0; tries < 8; tries++) {
        const a = Math.random() * 6.28, r = 22 + Math.random() * 50;
        const p = pl.pos.clone().add(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r));
        const h = height(p.x, p.z), zn = zoneAt(p.x, p.z);
        if (zn === 'agua' ? (h > 2.5 || h < -4) : h < 1.2) continue;
        const id = rollSpecies(zn, night);
        const lv = () => 1 + Math.floor(Math.random() * 3) + this.dangerLevel;
        if (SPECIES[id].rarity === 'comun' && SPECIES[id].form !== 'jelly' && Math.random() < 0.15 && h > 1.5) {
          // un grupito jugando
          for (let k = 0; k < 3; k++) {
            const s = new Spirit(this, id, { pos: p.clone().add(new THREE.Vector3(Math.cos(k * 2.1) * 2.6, 0, Math.sin(k * 2.1) * 2.6)), home: p, level: lv(), shiny: Math.random() < 1 / 64 });
            s.setActivity('play', { center: p, phase: k * 2.1 }); this.wild.push(s);
          }
          break;
        }
        const s = new Spirit(this, id, { pos: p, home: p, level: lv(), shiny: Math.random() < 1 / 64 });
        s.initActivity(night);
        this.wild.push(s); break;
      }
    }
    // espíritu legendario fijo del claro secreto (solo si no lo tienes)
    const gp = PLACES.grove;
    if (!this.save.caught.silvano && !this.wild.some(s => s.speciesId === 'silvano') && pl.pos.distanceTo(gp) < 80) {
      const s = new Spirit(this, 'silvano', { pos: gp.clone().add(new THREE.Vector3(0, 0, 1)), home: gp, level: 6 }); s.fixed = true; this.wild.push(s);
    }
    // Lumbreón en el cráter, solo de noche
    const vp = PLACES.volcano.clone().add(new THREE.Vector3(14, 0, 10));
    if (night > 0.5 && !this.wild.some(s => s.speciesId === 'lumbreon' && s.fixed) && pl.pos.distanceTo(vp) < 80) {
      const s = new Spirit(this, 'lumbreon', { pos: vp, home: vp, level: 5 }); s.fixed = true; this.wild.push(s);
    }
    if (night < 0.3) for (const s of this.wild) if (s.fixed && s.speciesId === 'lumbreon' && s.state === 'wild' && s.pos.distanceTo(pl.pos) > 25) s.gone = true;
  }

  // ---------------- Combate ----------------
  aimAt() {
    const pl = this.player;
    const fwd = new THREE.Vector3(); this.camera.getWorldDirection(fwd); fwd.y = 0; fwd.normalize();
    let target = null, best = 0.6;
    for (const e of this.enemies.list) {
      if (e.state === 'dead' || e.state === 'spawn') continue;
      const to = e.pos.clone().sub(pl.pos); const d = to.length(); if (d > 30) continue;
      const dot = to.setY(0).normalize().dot(fwd); if (dot > best) { best = dot; target = e; }
    }
    const dir = target ? target.pos.clone().add(new THREE.Vector3(0, 1.2 * target.k.scale, 0)).sub(pl.tip()).normalize() : fwd.clone().add(new THREE.Vector3(0, 0.02, 0)).normalize();
    return { target, dir };
  }
  chargedShot(k) {
    const pl = this.player;
    if (pl.dead || this.cinematic || this.input.capture) return;
    const { target, dir } = this.aimAt();
    pl.aimFacing = Math.atan2(dir.x, dir.z); pl.facing = pl.aimFacing;
    pl.oneshot('Spellcast_Shoot', 0.35);
    this.combat.playerShot(pl.tip(), dir, target, Math.min(1, k));
    this.audio.chargeShot(); this.fx.shake(0.15 + k * 0.25); this.shootCd = 0.3;
    this.particles.burst(pl.tip(), 20 + k * 30, { color: new THREE.Color(k > 0.95 ? '#ffe27a' : '#7ff0ff'), size: 0.5, spread: 0.2, vel: [0, 1, 0], velRand: 5, life: 0.4 });
  }
  onPerfectDodge() {
    if ((this.perfectCd || 0) > 0) return;
    this.perfectCd = 1.5; this.slowMo = 0.5;
    this.fx.number(this.player.pos, 0, 'dodge');
    this.particles.burst(this.player.pos.clone().add(new THREE.Vector3(0, 1, 0)), 30, { color: new THREE.Color('#bff4ff'), size: 0.5, spread: 0.6, vel: [0, 1, 0], velRand: 5, life: 0.6 });
    this.audio.whoosh();
  }
  showComboTitle(name, colors) {
    const el = $('combo'); if (!el) return;
    el.innerHTML = `<small>COMBO</small>${esc(name)}`; el.style.setProperty('--c1', colors[0]); el.style.setProperty('--c2', colors[1]);
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  }
  shoot(quiet) {
    const pl = this.player;
    if (this.shootCd > 0 || pl.dead || this.cinematic || this.input.capture) return;
    this.shootCd = 0.42;
    const { target, dir } = this.aimAt();
    pl.aimFacing = Math.atan2(dir.x, dir.z); pl.facing = pl.aimFacing;
    pl.oneshot('Spellcast_Shoot', 0.35);
    setTimeout(() => { this.combat.playerShot(pl.tip(), dir, target); this.audio.shoot(); }, 120);
  }

  onEnemyKilled(e) {
    const [a, b] = e.k.crystals; const n = a + Math.floor(Math.random() * (b - a + 1));
    this.save.crystals += n;
    this.particles.burst(e.pos.clone().add(new THREE.Vector3(0, 1, 0)), 25, { color: new THREE.Color('#7ff0ff'), size: 0.45, spread: 0.6, vel: [0, 3, 0], velRand: 3, grav: 5, life: 1 });
    for (const s of this.party) {
      s.xp += e.k.xp; s.friend += 1 * this.player.hero.friendBonus;
      const need = s.level * 12;
      if (s.xp >= need) {
        s.xp -= need; s.level++;
        this.audio.levelUp();
        this.particles.burst(s.pos.clone().add(new THREE.Vector3(0, 1, 0)), 30, { color: new THREE.Color('#ffd36a'), size: 0.5, spread: 0.5, vel: [0, 4, 0], velRand: 2, life: 1 });
        this.ui.toast(`<b>${esc(s.name)}</b> subió a nivel <b>${s.level}</b>`);
        this.ui.renderParty();
      }
    }
    if (e.kind === 'captain') {
      this.slowMo = 0.8; this.fx.shake(0.7);
      this.particles.burst(e.pos.clone().add(new THREE.Vector3(0, 2, 0)), 80, { color: new THREE.Color('#ffd36a'), size: 0.7, spread: 1, vel: [0, 5, 0], velRand: 6, grav: 4, life: 1.4 });
      this.ui.toast(`<b>¡Derrotaste al Capitán!</b> +${n} ◆`, true); this.audio.chest();
    }
    this.kills = (this.kills || 0) + 1;
    if (this.kills % 25 === 0) { this.dangerLevel++; this.ui.toast('Los esqueletos se vuelven más fuertes…'); }
  }

  onPlayerDeath() {
    this.audio.death();
    this.input.capture = false;
    setTimeout(() => this.ui.show('death'), 900);
    setTimeout(() => {
      this.ui.show('death', false);
      this.player.respawn(); this.player.camInit = false;
      for (const s of this.party) s.setPos(this.player.pos.clone().add(new THREE.Vector3(Math.random() * 3, 0, 2)));
      for (const e of this.enemies.list) e.remove = true;
    }, 3600);
  }

  inSafeZone(p, r = 14) { return p.distanceTo(PLACES.camp) < r; }

  // ---------------- Entrada ----------------
  bindInput() {
    const I = this.input;
    const key = (e, down) => {
      if (!this.playing) return;
      const k = e.code;
      if (k === 'Tab') { e.preventDefault(); if (down && !this.cinematic) this.ui.toggleCodex(); return; }
      if (this.uiOpen && k !== 'Escape' && k !== 'KeyP') return;
      if (down) I.keys.add(k); else I.keys.delete(k);
      if (down && k === 'Space') { e.preventDefault(); if (this.cinematic) { if (this.cinematic.steps.length > 1 || this.cinematic.skippable !== false) this.endCinematic(); } else I.jump = true; }
      if (down && (k === 'KeyQ' || k === 'ControlLeft')) I.dodge = true;
      if (k === 'KeyE') I.capture = down;
      if (down && k === 'KeyF') this.tryInteract();
      if (down && !e.repeat && /^(Digit|Numpad)[1-7]$/.test(k)) this.powers.use(+k.slice(-1) - 1);
      if (down && !e.repeat && k === 'KeyR') this.powers.combo();
      if (down && k === 'KeyH') $('hint').classList.toggle('hidden');
      if (down && (k === 'KeyP' || k === 'Escape')) this.togglePause();
    };
    addEventListener('keydown', e => key(e, true));
    addEventListener('keyup', e => key(e, false));
    addEventListener('blur', () => { I.keys.clear(); I.capture = false; });
    let drag = null;
    this.canvas.addEventListener('mousedown', (e) => {
      this.audio.unlock();
      if (!this.playing || this.uiOpen || this.paused) return;
      if (document.pointerLockElement !== this.canvas) {
        try { const r = this.canvas.requestPointerLock?.(); r?.catch?.(() => {}); } catch (err) { /* sin bloqueo del puntero */ }
        drag = { x: e.clientX, y: e.clientY, moved: 0, btn: e.button };
        return;
      }
      if (e.button === 0) { this.shoot(true); I.hold = true; I.holdT = 0; }
      if (e.button === 2) I.capture = true;
    });
    addEventListener('mouseup', (e) => {
      if (drag && drag.moved < 6 && drag.btn === 0 && this.playing && document.pointerLockElement !== this.canvas) this.shoot();
      drag = null;
      if (e.button === 0 && I.hold) { I.hold = false; if (this.charge > 0.12) this.chargedShot(this.charge); this.charge = 0; }
      if (e.button === 2) I.capture = I.keys.has('KeyE');
    });
    this.canvas.addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('mousemove', (e) => {
      if (document.pointerLockElement === this.canvas) { I.mdx += e.movementX; I.mdy += e.movementY; }
      else if (drag) { I.mdx += e.clientX - drag.x; I.mdy += e.clientY - drag.y; drag.moved += Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y); drag.x = e.clientX; drag.y = e.clientY; }
    });
    this.canvas.addEventListener('wheel', (e) => { I.wheel += e.deltaY; e.preventDefault(); }, { passive: false });
    document.addEventListener('pointerlockchange', () => this.updateLockHint());
    $('btnResume').onclick = () => this.togglePause(false);
    $('btnQuality').onclick = () => this.setQuality(this.quality === 'alta' ? 'baja' : 'alta');
    $('btnSound').onclick = () => { $('btnSound').textContent = 'Sonido: ' + (this.audio.toggle() ? 'Sí' : 'No'); };
    $('btnSave').onclick = () => { this.writeSave(); this.ui.toast('Partida guardada.'); };
  }

  updateLockHint() { $('lockhint').classList.toggle('hidden', document.pointerLockElement === this.canvas || !!this.cinematic || this.uiOpen || this.lockUsed > 3); }

  togglePause(force) {
    if (this.uiOpen && !this.paused) { this.ui.toggleCodex(false); return; }
    this.paused = force ?? !this.paused;
    this.ui.show('pause', this.paused); this.uiOpen = this.paused;
    if (this.paused) document.exitPointerLock?.();
  }

  tryInteract() {
    const ch = this.nearChest;
    if (ch && !ch.opened && !this.cinematic) this.openChest(ch);
  }

  readMove() {
    const K = this.input.keys, I = this.input;
    I.f = (K.has('KeyW') || K.has('ArrowUp') ? 1 : 0) - (K.has('KeyS') || K.has('ArrowDown') ? 1 : 0);
    I.r = (K.has('KeyD') || K.has('ArrowRight') ? 1 : 0) - (K.has('KeyA') || K.has('ArrowLeft') ? 1 : 0);
    I.run = K.has('ShiftLeft') || K.has('ShiftRight');
  }

  // ---------------- Bucle ----------------
  frame() {
    let dt = Math.min(this.clock.getDelta(), 0.05);
    if (this.slowMo > 0) { this.slowMo -= dt; dt *= 0.35; }
    this.perfectCd = Math.max(0, (this.perfectCd || 0) - dt);
    const W = this.world;
    if (this.paused) { this.render(); return; }
    W.update(dt, this.player ? this.player.pos : PLACES.camp);
    SPIRIT_GLOW.uGlow.value = 0.14 + W.night * 0.24; SPIRIT_GLOW.uRim.value = 0.8 + W.night * 0.8;
    this.particles.update(dt);
    this.audio.setNight(W.night);

    if (this.mode === 'title' || this.mode === 'select') {
      const t = performance.now() / 1000;
      const c = PLACES.camp.clone(); c.y = height(c.x, c.z);
      if (this.mode === 'title') { this.camera.position.set(c.x + Math.cos(t * 0.05) * 34, c.y + 13, c.z + Math.sin(t * 0.05) * 34); this.camera.lookAt(c.x, c.y + 3, c.z); }
      else { this.camera.position.set(c.x, c.y + 2.6, c.z + 9.5); this.camera.lookAt(c.x, c.y + 1.6, c.z + 2); }
      for (const s of this.titleSpirits || []) s.update(dt, W.night);
      for (const s of Object.values(this.selModels || {})) s.mixer.update(dt);
      this.render(); return;
    }
    if (!this.player) { this.render(); return; }

    this.readMove();
    if (this.uiOpen) { this.input.f = this.input.r = 0; }
    this.shootCd = Math.max(0, (this.shootCd || 0) - dt);
    // disparo cargado: mantener el clic izquierdo
    const I = this.input;
    if (I.hold && !this.player.dead && !this.cinematic) {
      I.holdT += dt; const k = Math.max(0, Math.min(1, (I.holdT - 0.28) / 1.1)); this.charge = k;
      if (k > 0) {
        const tip = this.player.tip();
        const a = I.holdT * 9, r = 0.9 - k * 0.6;
        this.particles.emit(tip.clone().add(new THREE.Vector3(Math.cos(a) * r, Math.sin(a * 1.3) * r, Math.sin(a) * r)), { color: new THREE.Color(k > 0.95 ? '#ffe27a' : '#7ff0ff'), size: 0.25 + k * 0.35, spread: 0.05, vel: [0, 0, 0], velRand: 0.3, life: 0.25 });
        this.chargeSnd = (this.chargeSnd || 0) - dt; if (this.chargeSnd <= 0) { this.chargeSnd = 0.12; if (k < 1) this.audio.charge(k); }
        this.player.aimFacing = this.player.facing;
      }
    } else this.charge = 0;
    this.ui.setCharge(this.charge || 0);
    this.powers.update(dt);
    this.player.update(dt, this.input);
    if (this.input.mdx || this.input.mdy) this.lockUsed = (this.lockUsed || 0) + dt;
    this.input.mdx = this.input.mdy = this.input.wheel = 0; this.input.jump = this.input.dodge = false;

    if (!this.cinematic) this.updateWildSpawns(dt);
    for (const s of this.wild) s.update(dt, W.night);
    for (const s of this.party) s.update(dt, W.night);
    this.partyLights.forEach((l, i) => {
      const s = this.party[i];
      if (!s) { l.intensity = 0; return; }
      l.position.copy(s.pos).add(new THREE.Vector3(0, 1.2, 0)); l.color.set(s.shiny ? '#ffe27a' : s.type.glow);
      l.intensity = (0.8 + W.night * 7) * (0.9 + Math.sin(s.t * 3) * 0.1);
    });
    if (!this.cinematic) this.enemies.update(dt, W.night); else for (const e of this.enemies.list) e.mixer.update(dt);
    this.combat.update(dt);
    this.updateCapture(dt);

    // cofres: brillo y aviso
    this.nearChest = null;
    for (const ch of this.chests) {
      if (ch.opened) continue;
      const d = ch.group.position.distanceTo(this.player.pos);
      if (d < 60 && Math.random() < dt * (W.night > 0.5 ? 10 : 4)) this.particles.emit(ch.group.position.clone().add(new THREE.Vector3(0, 1, 0)), { color: new THREE.Color('#ffd36a'), size: 0.35, spread: 1.2, vel: [0, 1, 0], life: 1.4 });
      if (d < 3.2) this.nearChest = ch;
    }
    this.ui.prompt(this.nearChest && !this.cinematic ? 'Pulsa <b>F</b> para abrir el cofre' : (this.player.pos.distanceTo(PLACES.dungeon) < 14 ? '<b>Cueva Raíz</b> · Sellada. Se abrirá en la próxima parte del juego.' : null));

    // zona
    const zn = zoneAt(this.player.pos.x, this.player.pos.z);
    const zname = this.inSafeZone(this.player.pos) ? 'Campamento (zona segura)' : ZONE_NAMES[zn];
    if (zname !== this.lastZone) { this.lastZone = zname; $('zone').textContent = zname; }

    this.fx.update(dt, this.camera);
    if (this.cinematic) this.updateCinematic(dt); else { this.player.updateCamera(this.camera, dt); this.fx.applyShake(this.camera); }
    this.updateLockHint();

    this.hudT = (this.hudT || 0) - dt;
    if (this.hudT <= 0) { this.hudT = 0.1; this.ui.update(); }
    this.saveT = (this.saveT || 0) + dt; if (this.saveT > 15) { this.saveT = 0; this.writeSave(); }
    this.autoQuality(dt);
    this.render();
  }

  autoQuality(dt) {
    if (this.qDone) return;
    this.qT = (this.qT || 0) + dt; this.qF = (this.qF || 0) + 1;
    if (this.qT > 6) {
      this.qDone = true;
      const fps = this.qF / this.qT;
      if (fps < 28 && this.quality === 'alta') { this.setQuality('baja'); this.ui.toast('Bajé la calidad gráfica para que el juego vaya más fluido (cámbialo con <b>P</b>).'); }
    }
  }

  render() {
    if (this.quality === 'alta' && this.composer) {
      this.bloom.strength = 0.42 + this.world.night * 0.45;
      this.grade.uniforms.uNight.value = this.world.night; this.grade.uniforms.uTime.value = (performance.now() % 10000) / 1000 + 1;
      this.composer.render();
    } else this.renderer.render(this.scene, this.camera);
  }
}

let game = null;
try { game = new Game(); } catch (err) {
  $('loadtxt').textContent = 'Tu navegador no pudo iniciar los gráficos 3D (WebGL). Prueba en Chrome o Edge actualizados y con la aceleración por hardware activada.';
}
if (game) {
  window.__game = game; game.Spirit = Spirit; game.height = height; game.__COMBOS = COMBOS;
  game.load().catch(err => { console.error(err); $('loadtxt').textContent = 'No se pudo cargar el juego: ' + err.message; });
}
