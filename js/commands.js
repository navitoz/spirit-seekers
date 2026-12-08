// Chat de comandos secretos (tecla T): Nubi la ballena-nube, la Frutipandilla y el Jardín de las Luciérnagas.
import * as THREE from 'three';
import { toon, OUTLINE } from './heroes.js';
import { height } from './world.js';
import { SecretGarden } from './garden.js';

const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const COOLDOWN = { nubi: 60, frutis: 45, jardin: 600 };
const fmt = (v) => { v = Math.ceil(v); return v >= 60 ? `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}` : `${v} s`; };

function addPart(parent, geo, mat, [x, y, z], [sx, sy, sz] = [1, 1, 1], outline = true) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true;
  if (outline) m.add(new THREE.Mesh(geo, OUTLINE));
  parent.add(m); return m;
}
const flat = (c, o = {}) => new THREE.MeshBasicMaterial({ color: c, ...o });

// ---------------- Nubi, la ballena-nube gigante ----------------
function buildWhale() {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body); body.position.y = 1.7;
  const S = (r) => new THREE.SphereGeometry(r, 36, 26);
  const sky = toon('#86ccff'), belly = toon('#f2f9ff'), cloud = toon('#ffffff'), dark = flat('#1b1633'), white = flat('#ffffff');
  addPart(body, S(1), sky, [0, 0, 0], [1.05, 0.92, 1.5]);
  addPart(body, S(0.9), belly, [0, -0.3, 0.2], [0.92, 0.62, 1.25], false);
  // rayas de la panza
  for (let i = 0; i < 4; i++) addPart(body, new THREE.TorusGeometry(0.62 - i * 0.04, 0.025, 6, 30, Math.PI * 0.9), toon('#cfe8ff'), [0, -0.52, 0.75 - i * 0.32], [1, 0.55, 1], false).rotation.set(Math.PI / 2, 0, Math.PI * 0.05);
  const head = new THREE.Group(); head.position.set(0, 0.05, 1.0); body.add(head);
  const eyes = [];
  for (const sx of [-1, 1]) {
    const e = addPart(head, S(0.16), dark, [sx * 0.62, 0.12, 0.2], [0.6, 1.2, 0.9], false); e.rotation.y = sx * 0.9;
    addPart(e, S(0.06), white, [-0.1, 0.35, 0.75], [1, 1, 1], false); eyes.push(e);
    addPart(head, new THREE.CircleGeometry(0.16, 20), flat('#ff9fcb', { transparent: true, opacity: 0.6, depthWrite: false }), [sx * 0.7, -0.12, 0.12], [1, 0.65, 1], false).rotation.y = sx * 1.1;
  }
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.025, 6, 18, Math.PI), dark); mouth.position.set(0, -0.12, 0.42); mouth.rotation.z = Math.PI; head.add(mouth);
  // aletas laterales y cola
  const wings = [];
  for (const sx of [-1, 1]) {
    const piv = new THREE.Group(); piv.position.set(sx * 0.95, -0.25, 0.35); body.add(piv);
    const f = addPart(piv, S(0.4), sky, [sx * 0.35, 0, 0], [1.1, 0.18, 0.55]); f.rotation.y = sx * 0.4; wings.push(piv);
  }
  const tail = new THREE.Group(); tail.position.set(0, 0.25, -1.45); body.add(tail);
  addPart(tail, S(0.3), sky, [0, 0, -0.1], [0.55, 0.55, 0.9]);
  for (const sx of [-1, 1]) { const t = addPart(tail, S(0.42), sky, [sx * 0.42, 0.18, -0.35], [1.1, 0.16, 0.6]); t.rotation.set(0.3, sx * 0.5, sx * 0.25); }
  // nubecita encima y chorrito de agua brillante
  const puff = new THREE.Group(); puff.position.set(0, 0.95, 0.15); body.add(puff);
  for (const [x, y, z, r] of [[0, 0, 0, 0.32], [0.3, -0.05, 0.05, 0.24], [-0.3, -0.05, -0.02, 0.25], [0.05, 0.18, -0.12, 0.22]]) addPart(puff, S(r), cloud, [x, y, z]);
  root.userData = { body, head, eyes, wings, tail, mouth, puff };
  return root;
}

// ---------------- Frutipandilla: cinco frutitas valientes ----------------
const FRUTIS = [
  { name: 'Fresi', kind: 'fresa', col: '#ff5a6e' }, { name: 'Limo', kind: 'limon', col: '#ffe14a' }, { name: 'Uvi', kind: 'uva', col: '#9a6ad8' },
  { name: 'Mango', kind: 'mango', col: '#ffaa3a' }, { name: 'Kiwi', kind: 'kiwi', col: '#9a7a52' },
];
function buildFruti(info) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const S = (r) => new THREE.SphereGeometry(r, 24, 18), col = info.col, k = info.kind;
  const skin = toon(col), dark = flat('#1d1630'), white = flat('#ffffff'), green = toon('#5fcf5a'), feet = toon(new THREE.Color(col).multiplyScalar(0.75));
  if (k === 'fresa') {
    const g = new THREE.SphereGeometry(0.22, 24, 18); const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i), f = 1 - Math.max(0, -y) * 1.6; p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f); }
    g.computeVertexNormals(); addPart(body, g, skin, [0, 0.3, 0], [1, 1.1, 1]);
    for (let i = 0; i < 14; i++) { const a = i * 2.4, y = 0.2 + (i % 4) * 0.06, r = 0.2 - Math.abs(y - 0.3) * 0.6; addPart(body, S(0.012), flat('#fff3a0'), [Math.cos(a) * r, y, Math.sin(a) * r], [1, 1.6, 1], false); }
  } else if (k === 'limon') {
    addPart(body, S(0.21), skin, [0, 0.3, 0], [1.25, 1, 1]);
    for (const sx of [-1, 1]) addPart(body, S(0.05), skin, [sx * 0.27, 0.3, 0], [1, 0.8, 0.8]);
  } else if (k === 'uva') {
    addPart(body, S(0.2), skin, [0, 0.29, 0]);
    for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28; addPart(body, S(0.085), toon(new THREE.Color(col).offsetHSL(0, 0, (i % 2) * 0.06)), [Math.cos(a) * 0.15, 0.44 + (i % 2) * 0.04, Math.sin(a) * 0.15 - 0.03]); }
  } else if (k === 'mango') {
    addPart(body, S(0.22), skin, [0, 0.3, 0], [1, 1.12, 0.92]);
    addPart(body, S(0.18), toon('#ff6a4a'), [0.02, 0.43, -0.07], [1.05, 0.7, 0.9], false);
  } else {
    addPart(body, S(0.21), skin, [0, 0.3, 0], [1, 1.05, 1]);
    addPart(body, new THREE.CircleGeometry(0.15, 24), toon('#8fd65a'), [0, 0.3, 0.205], [1, 1.05, 1], false);
    addPart(body, new THREE.CircleGeometry(0.05, 16), toon('#f4f0c8'), [0, 0.3, 0.208], [1, 1, 1], false);
    for (let i = 0; i < 10; i++) { const a = i / 10 * 6.28; addPart(body, S(0.008), dark, [Math.cos(a) * 0.08, 0.3 + Math.sin(a) * 0.08, 0.209], [1, 1, 0.3], false); }
  }
  const face = k === 'kiwi' ? 0.215 : 0.2, eyeY = k === 'kiwi' ? 0.4 : 0.34;
  const eyes = [];
  for (const sx of [-1, 1]) {
    const e = addPart(body, S(0.05), dark, [sx * 0.075, eyeY, face], [0.95, 1.2, 0.55], false);
    addPart(e, S(0.02), white, [-0.25, 0.35, 0.75], [1, 1, 1], false); eyes.push(e);
    if (k !== 'kiwi') addPart(body, new THREE.CircleGeometry(0.03, 12), flat('#ff7fae', { transparent: true, opacity: 0.6, depthWrite: false }), [sx * 0.13, eyeY - 0.05, face - 0.02], [1.3, 0.8, 1], false).rotation.y = sx * 0.6;
    addPart(body, S(0.045), skin, [sx * 0.22, 0.26, 0.02], [0.8, 1.1, 0.8]);
    addPart(body, S(0.055), feet, [sx * 0.08, 0.04, 0.03], [1, 0.55, 1.3]);
  }
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.006, 6, 14, Math.PI), dark); mouth.position.set(0, eyeY - 0.06, face + 0.01); mouth.rotation.z = Math.PI; body.add(mouth);
  // hojitas o tallo arriba
  const sprout = new THREE.Group(); sprout.position.set(0, k === 'uva' ? 0.56 : 0.52, 0); body.add(sprout);
  addPart(sprout, new THREE.CylinderGeometry(0.01, 0.014, 0.09, 6), toon('#6a4a2a'), [0, 0.03, 0], [1, 1, 1], false);
  const nl = k === 'fresa' ? 5 : 2;
  for (let i = 0; i < nl; i++) { const a = i / nl * 6.28; const l = addPart(sprout, S(0.05), green, [Math.cos(a) * 0.05, k === 'fresa' ? -0.02 : 0.07, Math.sin(a) * 0.05], [1.3, 0.3, 0.7]); l.rotation.y = -a; l.rotation.z = 0.4; }
  root.userData = { body, eyes, sprout };
  return root;
}

class HpBar {
  constructor(scene, w = 0.5) {
    this.w = w;
    this.bg = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0x2a1f2e, depthTest: false, transparent: true, opacity: 0.8 }));
    this.fg = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0x7dffb0, depthTest: false }));
    this.bg.scale.set(w, 0.07, 1); this.fg.scale.set(w, 0.05, 1); this.bg.renderOrder = 10; this.fg.renderOrder = 11;
    scene.add(this.bg, this.fg); this.set(1);
  }
  set(f) { f = Math.max(0.001, f); this.fg.scale.x = this.w * f; this.fg.center.set(0.5 / f, 0.5); this.fg.material.color.set(f > 0.5 ? 0x7dffb0 : f > 0.25 ? 0xffd36a : 0xff6a6a); }
  place(p, show) { this.bg.position.copy(p); this.fg.position.copy(p); this.bg.visible = this.fg.visible = show; }
  dispose(scene) { scene.remove(this.bg, this.fg); }
}

class Fruti {
  constructor(game, info, pos, idx) {
    this.game = game; this.name = info.name; this.col = info.col; this.idx = idx; this.hp = this.maxHp = 60; this.dead = false;
    this.model = buildFruti(info); this.pos = pos.clone(); this.vel = new THREE.Vector3(); this.t = Math.random() * 9; this.atkCd = 0; this.facing = 0;
    this.squash = 0; this.hitT = 0; this.blink = 2 + Math.random() * 3; this.spawnT = 0;
    this.model.scale.setScalar(0.01); game.scene.add(this.model);
    this.bar = new HpBar(game.scene, 0.42);
  }
  hurt(dmg, from) {
    if (this.dead) return;
    dmg = Math.max(1, Math.round(dmg * 0.6)); // son pequeñitas pero duras como semillas
    this.hp -= dmg; this.hitT = 0.25; this.squash = 1;
    this.game.fx?.number(this.pos.clone().setY(this.pos.y + 0.6), dmg, 'hit');
    if (from) this.vel.add(this.pos.clone().sub(from).setY(0).normalize().multiplyScalar(4));
    this.game.audio.tone(900, 0.12, 'triangle', 0.05, -400);
    if (this.hp <= 0) this.die();
  }
  die() {
    this.dead = true; const g = this.game;
    g.particles.burst(this.pos.clone().add(new THREE.Vector3(0, 0.35, 0)), 26, { color: new THREE.Color(this.col), size: 0.45, spread: 0.3, vel: [0, 2.5, 0], velRand: 3, life: 0.8 });
    g.audio.tone(700, 0.4, 'sine', 0.06, -380);
    g.commands.say(`💫 <b>${esc(this.name)}</b> se cansó y volvió al frutero. ¡Gracias, pequeñín!`);
    g.scene.remove(this.model); this.bar.dispose(g.scene);
  }
  update(dt, foe, slot) {
    const g = this.game, pl = g.player; this.t += dt; this.atkCd -= dt; this.spawnT += dt;
    const sc = Math.min(1, this.spawnT * 3); this.model.scale.setScalar(1.25 * (sc < 1 ? 1 + Math.sin(sc * Math.PI) * 0.4 : 1));
    let want = new THREE.Vector3(), atk = false;
    if (foe) {
      const to = foe.pos.clone().sub(this.pos).setY(0), d = to.length();
      if (d > 0.95) want = to.normalize().multiplyScalar(6.5); else atk = true;
      this.facing = Math.atan2(to.x, to.z);
      if (atk && this.atkCd <= 0) {
        this.atkCd = 0.9; this.squash = 0.8;
        foe.hit(4, this.pos, { knock: 1.4 });
        g.audio.tone(1300 + this.idx * 90, 0.07, 'sine', 0.05, 500);
      }
    } else {
      const d = this.pos.distanceTo(pl.pos);
      if (d > 30) { this.pos.copy(pl.pos).add(new THREE.Vector3((Math.random() - 0.5) * 2, 0, (Math.random() - 0.5) * 2)); }
      const a = pl.facing + Math.PI + (slot - 2) * 0.42, r = 2.1 + (slot % 2) * 0.5;
      const spot = pl.pos.clone().add(new THREE.Vector3(Math.sin(a) * r, 0, Math.cos(a) * r));
      const to = spot.sub(this.pos).setY(0), dd = to.length();
      if (dd > 0.35) { want = to.normalize().multiplyScalar(Math.min(8, 1.5 + dd * 2.2)); this.facing = Math.atan2(want.x, want.z); }
      else { const tp = pl.pos.clone().sub(this.pos); this.facing = Math.atan2(tp.x, tp.z); }
    }
    this.vel.lerp(want, Math.min(1, dt * 7));
    this.pos.addScaledVector(this.vel, dt); g.world.collide(this.pos, 0.2);
    // se separan entre ellas
    for (const o of g.commands.frutis) if (o !== this && !o.dead) { const dd = this.pos.distanceTo(o.pos); if (dd < 0.5 && dd > 0.01) this.pos.addScaledVector(this.pos.clone().sub(o.pos).setY(0).normalize(), (0.5 - dd) * 0.5); }
    const gy = height(this.pos.x, this.pos.z), sp = this.vel.length();
    this.pos.y = Math.max(gy, 0.05);
    // saltitos de frutita
    const U = this.model.userData, hop = sp > 0.4 ? Math.abs(Math.sin(this.t * 14)) * 0.09 : Math.abs(Math.sin(this.t * 2.5)) * 0.015;
    this.squash = Math.max(0, this.squash - dt * 4);
    this.model.position.copy(this.pos); this.model.position.y += hop + (this.pos.y < 0.1 && gy < -0.3 ? Math.sin(this.t * 3) * 0.04 : 0);
    let dr = this.facing - this.model.rotation.y; dr = Math.atan2(Math.sin(dr), Math.cos(dr)); this.model.rotation.y += dr * Math.min(1, dt * 10);
    U.body.rotation.z = sp > 0.4 ? Math.sin(this.t * 14) * 0.16 : Math.sin(this.t * 1.7) * 0.04;
    U.body.scale.set(1 + this.squash * 0.18, 1 - this.squash * 0.2, 1 + this.squash * 0.18);
    U.sprout.rotation.z = Math.sin(this.t * 6) * 0.25;
    this.blink -= dt; const closed = this.blink < 0.12 || this.hitT > 0; if (this.blink < 0) this.blink = 2 + Math.random() * 3;
    this.hitT -= dt; for (const e of U.eyes) e.scale.y = closed ? 0.15 : 1.2;
    this.bar.set(this.hp / this.maxHp); this.bar.place(this.pos.clone().setY(this.pos.y + 1.0), this.hp < this.maxHp);
  }
}

// ---------------- Escudo burbuja de Nubi ----------------
function shieldMat() {
  return new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uHit: { value: 0 }, uA: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec3 vN, vV, vP; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); vP = position; gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform float uT, uHit, uA; varying vec3 vN, vV, vP;
      void main(){ float f = pow(1.0 - abs(dot(vN, vV)), 2.4);
        float hex = smoothstep(0.92, 1.0, abs(sin(vP.x*9.0 + uT) * sin(vP.y*9.0 - uT*0.7) * sin(vP.z*9.0)));
        vec3 c = vec3(0.45, 0.82, 1.0) * (f * 1.3 + 0.05 + hex * 0.25 + uHit * 0.6);
        gl_FragColor = vec4(c, (f * 0.9 + 0.05 + uHit * 0.35) * uA); }`,
  });
}

export class Commands {
  constructor(game) {
    this.game = game; this.isOpen = false; this.cd = { nubi: 0, frutis: 0, jardin: 0 };
    this.whale = null; this.frutis = []; this.garden = new SecretGarden(game);
    this.buildUI();
  }
  get gardenOn() { return this.garden.active; }

  buildUI() {
    const el = document.createElement('div'); el.id = 'chat'; el.className = 'chat';
    el.innerHTML = '<div class="chatlog" id="chatlog"></div><div class="chatrow hidden" id="chatrow"><span class="chatp">›</span><input id="chatin" maxlength="40" autocomplete="off" spellcheck="false" placeholder="Escribe un comando… (Enter / Esc)"></div>';
    document.body.appendChild(el);
    const buffs = document.createElement('div'); buffs.id = 'cmdbuffs'; buffs.className = 'cmdbuffs'; document.body.appendChild(buffs);
    this.el = el; this.log = el.querySelector('#chatlog'); this.row = el.querySelector('#chatrow'); this.input = el.querySelector('#chatin'); this.buffs = buffs;
    this.input.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.code === 'Enter' || e.code === 'NumpadEnter') { e.preventDefault(); const v = this.input.value; this.close(); this.run(v); }
      else if (e.code === 'Escape') { e.preventDefault(); this.close(); }
    });
    this.input.addEventListener('keyup', e => e.stopPropagation());
    this.input.addEventListener('blur', () => { if (this.isOpen) setTimeout(() => this.isOpen && this.close(), 0); });
  }
  open() {
    if (this.isOpen) return;
    this.isOpen = true; this.row.classList.remove('hidden'); this.el.classList.add('open');
    document.exitPointerLock?.();
    this.input.value = ''; this.input.focus();
  }
  close() {
    if (!this.isOpen) return;
    this.isOpen = false; this.row.classList.add('hidden'); this.el.classList.remove('open'); this.input.blur();
  }
  say(html, cls = '') {
    const d = document.createElement('div'); d.className = 'line ' + cls; d.innerHTML = html; this.log.appendChild(d);
    while (this.log.children.length > 7) this.log.firstChild.remove();
    setTimeout(() => d.classList.add('fade'), 9000); setTimeout(() => d.remove(), 10500);
  }

  run(raw) {
    const t = raw.trim().toLowerCase().replace(/\s+/g, '');
    if (!t) return;
    this.say(`<span class="me">${esc(raw.trim())}</span>`, 'mine');
    const g = this.game;
    const cmds = {
      '/nubiballena': ['nubi', () => this.summonWhale()],
      '/frutipandilla': ['frutis', () => this.summonFrutis()],
      '/luz.777': ['jardin', () => this.garden.enter()],
    };
    if (t === '/ayuda' || t === '/help') { this.say('Comandos: <b>/nubiballena</b> · <b>/frutipandilla</b> · y un código secreto que empieza por <b>/luz</b>…', 'sys'); return; }
    const c = cmds[t];
    if (!c) { this.say('❔ Comando desconocido. Prueba <b>/ayuda</b>', 'err'); g.audio.fail(); return; }
    const [key, fn] = c;
    if (!g.playing || g.player.dead || g.cinematic) { this.say('Ahora no se puede usar eso.', 'err'); return; }
    if (this.cd[key] > 0) { this.say(`⏳ Aún no está listo: espera <b>${fmt(this.cd[key])}</b>.`, 'err'); g.audio.fail(); return; }
    if (fn() !== false) this.cd[key] = COOLDOWN[key];
  }

  // --------- /nubiballena ---------
  summonWhale() {
    const g = this.game, pl = g.player;
    if (this.whale) this.whale.life = 15;
    else {
      const m = buildWhale(); m.scale.setScalar(0.01); g.scene.add(m);
      const sh = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), shieldMat()); sh.renderOrder = 5; g.scene.add(sh);
      const pos = pl.pos.clone().add(new THREE.Vector3(Math.sin(pl.facing + 2.2) * 3.4, 0, Math.cos(pl.facing + 2.2) * 3.4));
      this.whale = { m, sh, pos, vel: new THREE.Vector3(), life: 15, t: 0, atkCd: 1, facing: pl.facing, jump: 0, jumpFrom: null, jumpTo: null, chirp: 2, hit: 0, blink: 2 };
      g.particles.burst(pos.clone().add(new THREE.Vector3(0, 2, 0)), 60, { color: new THREE.Color('#9fd8ff'), size: 0.9, spread: 1.6, vel: [0, 3, 0], velRand: 5, life: 1 });
    }
    g.fx.wave(pl.pos, 5, 0x9fd8ff, 0.6); g.audio.whale();
    this.say('🐋 ¡<b>Nubi, la ballena-nube</b> llegó flotando a protegerte por <b>15 s</b>!', 'ok');
  }
  blocks(dmg, from) {
    const c = this.whale; if (!c || c.life <= 0) return false;
    const g = this.game; c.hit = 1;
    g.fx?.number(g.player.pos.clone().setY(g.player.pos.y + 0.6), '¡Protegido!', 'block');
    g.audio.tone(1500, 0.12, 'sine', 0.05, 400);
    // Nubi se enoja con quien te atacó
    if (from) { const e = g.enemies.nearest(from, 3); if (e) c.target = e; }
    return true;
  }
  updateWhale(dt) {
    const c = this.whale; if (!c) return;
    const g = this.game, pl = g.player, U = c.m.userData; c.t += dt; c.life -= dt; c.atkCd -= dt; c.hit = Math.max(0, c.hit - dt * 3);
    const grow = Math.min(1, c.t * 2.2), end = c.life < 0.5 ? Math.max(0, c.life / 0.5) : 1;
    c.m.scale.setScalar(1.9 * (grow < 1 ? 1 + Math.sin(grow * Math.PI) * 0.25 : 1) * Math.max(0.01, grow) * end);
    // escudo burbuja
    c.sh.position.copy(pl.pos).add(new THREE.Vector3(0, 1.05, 0)); c.sh.scale.setScalar(1.45 + Math.sin(c.t * 4) * 0.03 + c.hit * 0.15);
    c.sh.material.uniforms.uT.value = c.t; c.sh.material.uniforms.uHit.value = c.hit; c.sh.material.uniforms.uA.value = Math.min(1, c.t * 2) * end;
    if (c.life <= 0) {
      g.particles.burst(c.pos.clone().add(new THREE.Vector3(0, 2, 0)), 70, { color: new THREE.Color('#bfe6ff'), size: 0.9, spread: 1.8, vel: [0, 3, 0], velRand: 5, life: 1.1 });
      g.scene.remove(c.m, c.sh); this.whale = null; g.audio.whale(); this.say('🐋 Nubi vuelve a las nubes… ¡fiuuu! 💙', 'sys'); return;
    }
    // objetivo: el monstruo que te ataca o el más cercano a ti
    if (c.target && (c.target.state === 'dead' || c.target.pos.distanceTo(pl.pos) > 14)) c.target = null;
    if (!c.target) c.target = g.enemies.nearest(pl.pos, 10);
    let want = new THREE.Vector3(), moving = false;
    if (c.jump > 0) {
      // picada desde el cielo
      c.jump += dt / 0.55; const k = Math.min(1, c.jump);
      c.pos.lerpVectors(c.jumpFrom, c.jumpTo, k);
      if (k >= 1) {
        c.jump = 0; const p = c.pos.clone();
        g.fx.wave(p, 4, 0x9fd8ff, 0.45); g.fx.shake(0.35); g.audio.boom(); g.audio.splash();
        g.particles.burst(p.clone().setY(p.y + 0.3), 40, { color: new THREE.Color('#dff3ff'), size: 0.7, spread: 1.6, vel: [0, 3, 0], velRand: 5, grav: 8, life: 0.7 });
        for (const e of g.enemies.list) if (e.state !== 'dead' && e.pos.distanceTo(p) < 3.6) e.hit(18, p, { knock: 8, lift: 5 });
      }
    } else if (c.target) {
      const to = c.target.pos.clone().sub(c.pos).setY(0), d = to.length();
      c.facing = Math.atan2(to.x, to.z);
      if (d < 7 && c.atkCd <= 0) { c.atkCd = 1.5; c.jump = 0.001; c.jumpFrom = c.pos.clone(); c.jumpTo = c.target.pos.clone().sub(to.normalize().multiplyScalar(1.2)); }
      else if (d > 2.5) { want = to.normalize().multiplyScalar(9); moving = true; }
    } else {
      const spot = pl.pos.clone().add(new THREE.Vector3(Math.sin(pl.facing + 2.4) * 3.6, 0, Math.cos(pl.facing + 2.4) * 3.6));
      const to = spot.sub(c.pos).setY(0), d = to.length();
      if (d > 30) c.pos.copy(pl.pos);
      if (d > 0.6) { want = to.normalize().multiplyScalar(Math.min(11, 2 + d * 2)); moving = true; c.facing = Math.atan2(want.x, want.z); }
      else { const tp = pl.pos.clone().sub(c.pos); c.facing = Math.atan2(tp.x, tp.z) * 0.3 + pl.facing * 0.7; }
    }
    if (c.jump <= 0) { c.vel.lerp(want, Math.min(1, dt * 6)); c.pos.addScaledVector(c.vel, dt); g.world.collide(c.pos, 1.4); }
    const gy = Math.max(height(c.pos.x, c.pos.z), -0.2);
    const jy = c.jump > 0 ? Math.sin(Math.min(1, c.jump) * Math.PI) * 3.2 - Math.min(1, c.jump) * 1.2 : 0;
    const hop = 1.2 + Math.sin(c.t * 1.8) * 0.35;   // flota en el aire
    c.pos.y = gy; c.m.position.copy(c.pos); c.m.position.y += jy + hop;
    let dr = c.facing - c.m.rotation.y; dr = Math.atan2(Math.sin(dr), Math.cos(dr)); c.m.rotation.y += dr * Math.min(1, dt * 6);
    const fl = moving || c.jump > 0 ? Math.sin(c.t * 7) * 0.45 : Math.sin(c.t * 2) * 0.15;
    U.wings[0].rotation.z = -0.1 - fl; U.wings[1].rotation.z = 0.1 + fl;
    U.tail.rotation.x = Math.sin(c.t * (moving ? 6 : 2)) * 0.3;
    U.body.rotation.x = c.jump > 0 ? 0.5 * Math.sin(Math.min(1, c.jump) * Math.PI) : Math.sin(c.t * 1.8 + 1) * 0.06;
    U.body.rotation.z = Math.sin(c.t * 1.3) * 0.05;
    U.puff.scale.setScalar(1 + Math.sin(c.t * 3) * 0.08);
    c.chirp -= dt; if (c.chirp <= 0) { c.chirp = 4 + Math.random() * 4; c.open = 0.6; g.audio.whale(0, 0.5); g.particles.burst(c.m.position.clone().add(new THREE.Vector3(0, 3.6, 0)), 14, { color: new THREE.Color('#bfe6ff'), size: 0.35, spread: 0.2, vel: [0, 4, 0], velRand: 1.5, grav: 6, life: 0.8 }); }
    c.open = Math.max(0, (c.open || 0) - dt); U.mouth.scale.y = c.open > 0 ? 2.2 : 1;
    c.blink -= dt; const closed = c.blink < 0.13; if (c.blink < 0) c.blink = 2.5 + Math.random() * 3;
    for (const e of U.eyes) e.scale.y = closed ? 0.15 : 1.25;
  }

  // --------- /frutipandilla ---------
  summonFrutis() {
    const g = this.game, pl = g.player;
    this.frutis = this.frutis.filter(p => !p.dead);
    if (this.frutis.length >= 10) { this.say('Ya tienes a toda la Frutipandilla contigo 🍓', 'err'); return false; }
    FRUTIS.forEach((info, i) => {
      const a = pl.facing + Math.PI + (i - 2) * 0.5;
      const p = new Fruti(g, info, pl.pos.clone().add(new THREE.Vector3(Math.sin(a) * 2, 0, Math.cos(a) * 2)), i);
      p.spawnT = -i * 0.12; this.frutis.push(p);
      g.particles.burst(p.pos.clone().add(new THREE.Vector3(0, 0.4, 0)), 14, { color: new THREE.Color(info.col), size: 0.4, spread: 0.3, vel: [0, 2, 0], velRand: 2, life: 0.6 });
    });
    g.audio.frutis();
    this.say('🍓 ¡La <b>Frutipandilla</b> llegó: <b>Fresi, Limo, Uvi, Mango y Kiwi</b>! ¡A defenderte!', 'ok');
  }
  decoy(e) {
    let best = null, bd = 7;
    for (const p of this.frutis) { if (p.dead) continue; const d = p.pos.distanceTo(e.pos); if (d < bd) { bd = d; best = p; } }
    return best;
  }
  updateFrutis(dt) {
    if (!this.frutis.length) return;
    const g = this.game, pl = g.player;
    let slot = 0;
    for (const p of this.frutis) {
      if (p.dead) continue;
      // cada frutita busca al monstruo más cercano (cerca de ti o de ella)
      let foe = null, bd = 9;
      for (const e of g.enemies.list) { if (e.state === 'dead' || e.state === 'spawn') continue; const d = Math.min(e.pos.distanceTo(pl.pos), e.pos.distanceTo(p.pos)); if (d < bd) { bd = d; foe = e; } }
      p.update(dt, foe, slot++);
    }
    this.frutis = this.frutis.filter(p => !p.dead);
  }

  update(dt) {
    for (const k in this.cd) this.cd[k] = Math.max(0, this.cd[k] - dt);
    if (!this.game.player) return;
    this.updateWhale(dt); this.updateFrutis(dt); this.garden.update(dt);
    this.hudT = (this.hudT || 0) - dt;
    if (this.hudT <= 0) {
      this.hudT = 0.25; const b = [];
      if (this.whale) b.push(`<div class="buff blue">🐋 Nubi guardiana <b>${Math.ceil(this.whale.life)} s</b></div>`);
      const np = this.frutis.length; if (np) b.push(`<div class="buff yel">🍓 Frutipandilla <b>×${np}</b></div>`);
      if (this.garden.active) b.push(`<div class="buff pink">✨ Jardín de las Luciérnagas <b>${Math.ceil(this.garden.timer)} s</b></div>`);
      const html = b.join('') + (this.game.shop?.buffHtml() || ''); if (html !== this.lastBuffs) { this.buffs.innerHTML = html; this.lastBuffs = html; }
    }
  }
}
