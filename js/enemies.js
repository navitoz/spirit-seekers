// Mobs: monstruos variados (hongos, babas, brujos, fantasmas, orcos…) que persiguen al jugador (más y más agresivos de noche) + proyectiles de combate.
import * as THREE from 'three';
import { clone as skClone } from 'three/addons/utils/SkeletonUtils.js';
import { height, zoneAt, PLACES } from './world.js';
import { glowTexture } from './particles.js';

// familias de animaciones de los monstruos (Quaternius, CC0)
const FAM = {
  blob: { idle: 'Idle', idleC: 'Idle', walk: 'Walk', run: 'Walk', atk: 'Bite_Front', heavy: 'Bite_Front', taunt: 'Jump', cast: 'Bite_Front', hit: 'HitRecieve', death: 'Death', spawn: 'Jump' },
  fly:  { idle: 'Flying_Idle', idleC: 'Flying_Idle', walk: 'Flying_Idle', run: 'Fast_Flying', atk: 'Headbutt', heavy: 'Punch', taunt: 'Punch', cast: 'Punch', hit: 'HitReact', death: 'Death', spawn: 'Flying_Idle' },
  hum:  { idle: 'Idle', idleC: 'Idle', walk: 'Walk', run: 'Run', atk: 'Weapon', heavy: 'Weapon', taunt: 'Jump', cast: 'Punch', hit: 'HitReact', death: 'Death', spawn: 'Jump' },
};
// scale = tamaño (1 ≈ 2 m de alto); hover = vuela a esa altura
export const KINDS = {
  hongo:     { name: 'Hongo saltarín',   model: 'Mushnub',          fam: 'blob', hp: 30, dmg: 8,  speed: 4.0, chase: 3.6, range: 1.7, xp: 6,  scale: 0.62, crystals: [1, 2] },
  pinchudo:  { name: 'Pinchudo',         model: 'Green_Spiky_Blob', fam: 'blob', hp: 44, dmg: 10, speed: 3.6, chase: 3.3, range: 1.8, xp: 8,  scale: 0.6,  crystals: [1, 3] },
  baba:      { name: 'Baba rosa',        model: 'Pink_Slime',       fam: 'blob', hp: 26, dmg: 8,  speed: 4.4, chase: 3.9, range: 1.6, xp: 5,  scale: 0.5,  crystals: [1, 2] },
  murcielago:{ name: 'Murcielaguito',    model: 'Goleling',         fam: 'fly',  hp: 22, dmg: 7,  speed: 5.2, chase: 5.0, range: 1.7, xp: 6,  scale: 0.45, crystals: [1, 2], hover: 1.3 },
  diablillo: { name: 'Diablillo',        model: 'Demon',            fam: 'fly',  hp: 34, dmg: 10, speed: 5.0, chase: 4.6, range: 1.9, xp: 9,  scale: 0.7,  crystals: [2, 3], hover: 0.8 },
  fantasma:  { name: 'Fantasma',         model: 'Ghost',            fam: 'fly',  hp: 46, dmg: 12, speed: 4.2, chase: 4.0, range: 2.0, xp: 12, scale: 0.85, crystals: [2, 4], hover: 0.5, ghost: true },
  brujo:     { name: 'Brujito',          model: 'Wizard',           fam: 'blob', hp: 30, dmg: 11, speed: 4.0, chase: 3.8, range: 13, xp: 12, scale: 0.72, crystals: [2, 3], ranged: true },
  mascara:   { name: 'Máscara tribal',   model: 'Tribal',           fam: 'fly',  hp: 34, dmg: 12, speed: 4.2, chase: 4.0, range: 13, xp: 13, scale: 0.85, crystals: [2, 4], ranged: true, hover: 0.7 },
  sapo:      { name: 'Sapo guerrero',    model: 'Frog',             fam: 'hum',  hp: 88, dmg: 15, speed: 4.6, chase: 4.2, range: 2.1, xp: 18, scale: 0.9,  crystals: [3, 5], heavy: 0.35, slam: 3.2 },
  duende:    { name: 'Duende del garrote', model: 'Blue_Demon',     fam: 'hum',  hp: 92, dmg: 16, speed: 4.8, chase: 4.4, range: 2.2, xp: 18, scale: 1.0,  crystals: [3, 5], heavy: 0.35, slam: 3.2 },
  orco:      { name: 'Orco',             model: 'Orc',              fam: 'hum',  hp: 110, dmg: 18, speed: 4.6, chase: 4.2, range: 2.3, xp: 22, scale: 1.1, crystals: [4, 6], heavy: 0.4, slam: 3.4 },
  reyhongo:  { name: 'Rey Hongo',        model: 'Mushroom_King',    fam: 'hum',  hp: 340, dmg: 22, speed: 5.0, chase: 4.6, range: 2.9, xp: 70, scale: 1.65, crystals: [14, 20], heavy: 0.5, slam: 4.4, elite: true, title: 'Rey Hongo' },
  corrupto:  { name: 'Espíritu corrompido', model: 'Ghost',        fam: 'fly',  hp: 58, dmg: 12, speed: 4.6, chase: 4.4, range: 1.9, xp: 14, scale: 0.6, crystals: [2, 4], hover: 0.35, dungeon: true },
  titan:     { name: 'Orco Titán',       model: 'Orc',              fam: 'hum',  hp: 900, dmg: 26, speed: 4.4, chase: 4.0, range: 4.2, xp: 120, scale: 2.6, crystals: [25, 35], heavy: 0.55, slam: 6.0, elite: true, title: 'Orco Titán', tint: '#9a86c8', dungeon: true },
  reycorrupto: { name: 'Rey Hongo Corrompido', model: 'Mushroom_King', fam: 'hum', hp: 2300, dmg: 26, speed: 3.4, chase: 3.4, range: 6, xp: 300, scale: 4.2, crystals: [0, 0], elite: true, boss: true, title: 'Rey Hongo Corrompido', tint: '#9a7ac8', dungeon: true },
  jefeorco:  { name: 'Jefe Orco',        model: 'Orc',              fam: 'hum',  hp: 380, dmg: 24, speed: 5.2, chase: 4.8, range: 3.0, xp: 80, scale: 1.75, crystals: [16, 22], heavy: 0.5, slam: 4.6, elite: true, title: 'Jefe Orco', tint: '#c8a0ff' },
};
export const MONSTER_MODELS = [...new Set(Object.values(KINDS).map(k => k.model))];
// qué monstruos aparecen en cada zona (de noche se suman los fantasmas y murciélagos)
const POOL = {
  planta: ['hongo', 'hongo', 'pinchudo', 'brujo', 'duende'],
  agua:   ['baba', 'baba', 'sapo', 'brujo', 'hongo'],
  fuego:  ['diablillo', 'diablillo', 'mascara', 'orco'],
  tierra: ['pinchudo', 'pinchudo', 'orco', 'duende', 'brujo'],
  viento: ['murcielago', 'pinchudo', 'mascara', 'duende'],
};
const NIGHT_POOL = ['fantasma', 'fantasma', 'murcielago'];
const SIZE = {};   // altura del modelo original (para escalar a cada monstruo)
const STATUS_COL = { burn: new THREE.Color('#ff7a2a'), slow: new THREE.Color('#7fdcff'), stun: new THREE.Color('#fff36a') };

export class Enemy {
  constructor(game, kind, gltf, pos) {
    this.game = game; this.k = KINDS[kind]; this.kind = kind; this.A = FAM[this.k.fam];
    if (!SIZE[this.k.model]) { const b = new THREE.Box3().setFromObject(gltf.scene); SIZE[this.k.model] = { h: b.max.y - b.min.y, y0: b.min.y }; }
    const sz = SIZE[this.k.model], sc = this.k.scale * 2 / sz.h;
    this.inner = skClone(gltf.scene); this.inner.scale.setScalar(sc); this.inner.position.y = -sz.y0 * sc;
    this.model = new THREE.Group(); this.model.add(this.inner); this.hover = this.k.hover || 0;
    // materiales propios por enemigo (para el destello al recibir golpes y los tintes de cada clase)
    this.mats = [];
    this.model.traverse(o => {
      if (!o.isMesh) return;
      o.castShadow = true; o.frustumCulled = false;
      if (!o.material) return;
      const list = (Array.isArray(o.material) ? o.material : [o.material]).map(m => {
        m = m.clone();
        if (this.k.tint) m.color.multiply(new THREE.Color(this.k.tint));
        if (this.k.ghost) { m.transparent = true; m.opacity = 0.78; m.emissive = new THREE.Color('#6a5aa8'); m.emissiveIntensity = 0.5; }
        if (m.emissive) this.mats.push(m);
        return m;
      });
      o.material = Array.isArray(o.material) ? list : list[0];
    });
    this.flash = 0; this.st = { burn: 0, slow: 0, stun: 0, burnDps: 0 }; this.timers = []; this.atkN = 0;
    this.mixer = new THREE.AnimationMixer(this.inner); this.actions = {};
    // nombres de clips genéricos -> clips reales del modelo
    const A = this.A, roles = { Idle: A.idle, Idle_Combat: A.idleC, Walking_D_Skeletons: A.walk, Running_C: A.run, '1H_Melee_Attack_Chop': A.atk, Taunt: A.taunt, Unarmed_Melee_Attack_Punch_A: A.cast, Hit_A: A.hit, Death_C_Skeletons: A.death, Spawn_Ground_Skeletons: A.spawn };
    const byName = Object.fromEntries(gltf.animations.map(c => [c.name, c]));
    for (const [role, real] of Object.entries(roles)) { const c = byName[real] || byName[A.idle] || gltf.animations[0]; this.actions[role] = this.mixer.clipAction(c, this.inner); }
    for (const n of ['1H_Melee_Attack_Chop', 'Hit_A', 'Death_C_Skeletons', 'Spawn_Ground_Skeletons', 'Taunt', 'Unarmed_Melee_Attack_Punch_A']) { const a = this.actions[n]; if (a && n !== 'Spawn_Ground_Skeletons' || (a && A.spawn !== A.idle)) { a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; } }
    this.mixer.addEventListener('finished', (e) => { if (e.action === this.oneShot) this.oneShot = null; });
    this.pos = pos.clone(); this.pos.y = height(pos.x, pos.z); this.home = pos.clone();
    this.hp = this.k.hp * (1 + game.dangerLevel * 0.15); this.maxHp = this.hp; this.state = 'spawn'; this.t = 0; this.atkCd = 1; this.facing = Math.random() * 6;
    this.vel = new THREE.Vector3(); this.wanderT = 0; this.wanderTarget = this.pos.clone();
    this.model.position.copy(this.pos);
    game.scene.add(this.model);
    if (this.A.spawn !== this.A.idle) this.play('Spawn_Ground_Skeletons', true); else this.play('Idle'); this.lock = 0.9; this.spawnPop = 0;
    game.particles?.burst(this.pos.clone().add(new THREE.Vector3(0, 0.6, 0)), 18, { color: new THREE.Color('#d8c8ff'), size: 0.6, spread: 0.6, vel: [0, 2, 0], velRand: 2, life: 0.6 });
    // barra de vida
    const bg = new THREE.SpriteMaterial({ color: 0x000000, opacity: 0.5, transparent: true, depthTest: false });
    const fg = new THREE.SpriteMaterial({ color: 0xff4a4a, depthTest: false });
    this.bar = new THREE.Group(); this.barBg = new THREE.Sprite(bg); this.barFg = new THREE.Sprite(fg);
    this.barBg.scale.set(1.4, 0.14, 1); this.barFg.scale.set(1.36, 0.1, 1); this.barFg.center.set(0, 0.5); this.barFg.position.x = -0.68;
    this.bar.add(this.barBg, this.barFg); this.bar.visible = false; this.bar.renderOrder = 10; game.scene.add(this.bar);
    if (this.k.elite) {
      this.barBg.scale.set(2.6, 0.2, 1); this.barFg.scale.set(2.54, 0.15, 1); this.barFg.position.x = -1.27; fg.color.set('#ffb020');
      const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d');
      x.font = 'bold 34px sans-serif'; x.textAlign = 'center'; x.lineWidth = 7; x.strokeStyle = 'rgba(30,10,0,.9)'; x.strokeText(this.k.title, 128, 42); x.fillStyle = '#ffd36a'; x.fillText(this.k.title, 128, 42);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
      const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true })); tag.scale.set(2.4, 0.6, 1); tag.position.y = 0.45; this.bar.add(tag);
      this.bar.visible = true;
      // aura de élite
      this.aura = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xff9a20, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.5 }));
      this.aura.scale.setScalar(4 * this.k.scale); this.aura.position.y = 1.0 * this.k.scale; this.model.add(this.aura);
    }
  }
  later(t, fn) { this.timers.push({ t, fn }); }
  applyStatus(kind, t, v) {
    if (!t || t <= 0 || this.state === 'dead') return;
    if (this.k.elite && kind === 'stun') t *= 0.5;
    this.st[kind] = Math.max(this.st[kind], t);
    if (kind === 'burn' && v) this.st.burnDps = Math.max(this.st.burnDps * (this.st.burn > 0 ? 1 : 0), v);
    if (kind === 'stun') { this.lock = Math.max(this.lock || 0, t); this.cancelHeavy(); }
  }
  cancelHeavy() { if (this.tele) { this.tele.cancel = true; this.tele = null; this.heavyPending = false; } }
  play(n, once = false, fade = 0.2) {
    const a = this.actions[n]; if (!a || (this.cur === a && !once)) return;
    a.reset().fadeIn(fade).play(); if (this.cur && this.cur !== a) this.cur.fadeOut(fade); this.cur = a; if (once) this.oneShot = a;
  }
  hit(dmg, from, o = {}) {
    if (this.state === 'dead') return;
    dmg = Math.max(1, Math.round(dmg));
    this.hp -= dmg; this.bar.visible = true; this.aggro = true; this.flash = 1;
    this.game.fx?.number(this.pos.clone().setY(this.pos.y + (this.k.scale - 1) * 1.5 + this.hover), dmg, o.crit ? 'crit' : o.dot ? 'dot' : 'hit');
    const k = this.pos.clone().sub(from).setY(0); if (k.lengthSq() < 0.01) k.set(Math.random() - 0.5, 0, Math.random() - 0.5);
    const kb = (o.knock ?? 4) * (this.k.elite ? 0.3 : 1); if (kb > 0) this.knock = k.normalize().multiplyScalar(kb);
    if (o.lift && !this.k.elite) this.lift = Math.max(this.lift || 0, o.lift);
    if (o.dot) { if (this.hp <= 0) this.die(); return; }
    this.game.particles.burst(this.pos.clone().add(new THREE.Vector3(0, 1.4, 0)), 10, { color: new THREE.Color('#fff2d0'), size: 0.35, spread: 0.6, vel: [0, 2, 0], velRand: 4, grav: 8, life: 0.5 });
    if (this.hp <= 0) this.die(); else if (!this.heavyPending || !this.k.elite) { this.play('Hit_A', true, 0.05); this.lock = Math.max(this.lock || 0, this.k.elite ? 0.15 : 0.35); if (!this.k.elite) this.cancelHeavy(); }
  }
  die() {
    this.state = 'dead'; this.t = 0; this.play('Death_C_Skeletons', true, 0.05); this.bar.visible = false; this.cancelHeavy();
    if (this.aura) this.aura.visible = false;
    this.game.onEnemyKilled(this);
  }
  update(dt, night) {
    this.mixer.update(dt * (this.st.slow > 0 ? 0.55 : 1) * (this.st.stun > 0 ? 0.15 : 1)); this.t += dt; this.lock = Math.max(0, (this.lock || 0) - dt); this.atkCd -= dt;
    for (const tm of this.timers) { tm.t -= dt; if (tm.t <= 0) { tm.done = true; if (this.state !== 'dead') tm.fn(); } }
    if (this.timers.length) this.timers = this.timers.filter(tm => !tm.done);
    // destello blanco al recibir golpes
    if (this.flash > 0 || this.flashOn) {
      this.flash = Math.max(0, this.flash - dt * 6); this.flashOn = this.flash > 0;
      for (const m of this.mats) { m.emissive.setRGB(1, 1, 1); m.emissiveIntensity = this.flash * 0.9; }
    }
    // estados alterados
    const P = this.game.particles, head = this.pos.clone().add(new THREE.Vector3(0, 1.8 * this.k.scale + this.hover, 0));
    for (const kk of ['burn', 'slow', 'stun']) if (this.st[kk] > 0) this.st[kk] = Math.max(0, this.st[kk] - dt);
    if (this.state !== 'dead') {
      if (this.st.burn > 0) {
        this.burnAcc = (this.burnAcc || 0) + this.st.burnDps * dt;
        if (Math.random() < dt * 14) P.emit(this.pos.clone().add(new THREE.Vector3(0, 0.6 + Math.random() * 1.4, 0)), { color: STATUS_COL.burn, size: 0.5, spread: 0.8, vel: [0, 2.5, 0], velRand: 0.6, life: 0.5 });
        if (this.burnAcc >= 3) { const d = Math.floor(this.burnAcc); this.burnAcc -= d; this.hit(d, this.pos, { dot: true }); }
      }
      if (this.st.slow > 0 && Math.random() < dt * 6) P.emit(this.pos.clone().add(new THREE.Vector3(0, 0.3, 0)), { color: STATUS_COL.slow, size: 0.4, spread: 1, vel: [0, 0.6, 0], velRand: 0.3, life: 0.6 });
      if (this.st.stun > 0 && Math.random() < dt * 10) { const a = this.t * 6; P.emit(head.clone().add(new THREE.Vector3(Math.cos(a) * 0.5, 0, Math.sin(a) * 0.5)), { color: STATUS_COL.stun, size: 0.35, spread: 0.05, vel: [0, 0, 0], velRand: 0.2, life: 0.35 }); }
    }
    if (this.aura) this.aura.material.opacity = 0.35 + Math.sin(this.t * 3) * 0.12;
    if (this.state === 'dead') {
      if (this.t > 2.2) { this.model.position.y -= dt * 1.2; }
      if (this.t > 4) this.remove = true;
      return;
    }
    if (this.state === 'spawn' && this.lock <= 0) this.state = 'idle';
    // las frutitas de la Frutipandilla distraen a los monstruos: si hay una cerca, la persiguen a ella
    const PL = this.game.player, pl = this.game.commands?.decoy(this) || PL;
    const d = this.pos.distanceTo(pl.pos);
    const sight = (night > 0.5 ? 34 : 22) + (this.aggro ? 20 : 0);
    let move = new THREE.Vector3();
    if (this.state !== 'spawn' && !pl.dead && d < sight && !this.game.inSafeZone(PL.pos)) {
      this.state = 'chase';
      const to = pl.pos.clone().sub(this.pos).setY(0);
      this.facing = Math.atan2(to.x, to.z);
      const nightK = night > 0.5 ? 1.2 : 1, spd = this.k.chase * (night > 0.5 ? 1.25 : 1);
      if (this.k.ranged) {
        // mago: mantiene la distancia, se mueve de lado y lanza orbes
        const dir = to.clone().normalize(), side = new THREE.Vector3(-dir.z, 0, dir.x).multiplyScalar(Math.sin(this.t * 0.7 + this.home.x) > 0 ? 1 : -1);
        if (d > 15) move = dir.multiplyScalar(spd);
        else if (d < 8) move = dir.multiplyScalar(-spd * 0.9);
        else move = side.multiplyScalar(1.6);
        if (d < 18 && this.atkCd <= 0 && this.lock <= 0 && this.st.stun <= 0) {
          this.atkCd = 2.6 + Math.random() * 0.8; this.play('Unarmed_Melee_Attack_Punch_A', true, 0.05); this.lock = 0.7;
          this.game.particles.burst(head, 14, { color: new THREE.Color('#c06aff'), size: 0.45, spread: 0.3, vel: [0, 1, 0], velRand: 2, life: 0.5 });
          this.later(0.35, () => this.game.combat.enemyShot(this.pos.clone().add(new THREE.Vector3(0, 1.6, 0)).addScaledVector(dir.clone().normalize(), 0.6), this.k.dmg * nightK));
        }
      } else if (d > this.k.range && !this.heavyPending) move = to.normalize().multiplyScalar(spd);
      else if (this.atkCd <= 0 && this.lock <= 0 && this.st.stun <= 0) {
        this.atkN++;
        if (this.k.heavy && (Math.random() < this.k.heavy || this.atkN % 3 === 0)) {
          // golpe fuerte: aviso rojo en el suelo y luego el impacto
          const wind = this.k.elite ? 1.0 : 0.85, R = this.k.slam, c = this.pos.clone().addScaledVector(to.clone().normalize(), R * 0.45);
          this.atkCd = 2.4; this.heavyPending = true; this.lock = wind + 0.5;
          this.tele = this.game.fx.telegraph(c, R, wind);
          this.play('Taunt', true, 0.1);
          this.later(wind - 0.35, () => { if (this.heavyPending) this.play('1H_Melee_Attack_Chop', true, 0.05); });
          this.later(wind, () => {
            if (!this.heavyPending) return; this.heavyPending = false; this.tele = null;
            const fx = this.game.fx; fx.wave(c, R + 0.6, 0xff7a4a, 0.4); fx.shake(this.k.elite ? 0.8 : 0.5);
            this.game.particles.burst(c.clone().setY(c.y + 0.3), 40, { color: new THREE.Color('#c8a070'), size: 0.7, spread: 1.4, vel: [0, 3, 0], velRand: 6, grav: 8, life: 0.7 });
            this.game.audio.boom();
            if (Math.hypot(pl.pos.x - c.x, pl.pos.z - c.z) < R && pl.pos.y - c.y < 1.6) pl.hurt(this.k.dmg * 1.8 * nightK, c);
          });
        } else {
          this.atkCd = 1.5; this.play('1H_Melee_Attack_Chop', true, 0.05); this.lock = 0.9;
          this.later(0.42, () => { if (this.pos.distanceTo(pl.pos) < this.k.range + 0.8) pl.hurt(this.k.dmg * nightK, this.pos); });
        }
      }
    } else if (this.state !== 'spawn') {
      this.state = 'idle'; this.wanderT -= dt;
      if (this.wanderT <= 0) { this.wanderT = 3 + Math.random() * 4; const a = Math.random() * 6.28; this.wanderTarget.set(this.home.x + Math.cos(a) * 10, 0, this.home.z + Math.sin(a) * 10); }
      const to = this.wanderTarget.clone().sub(this.pos).setY(0);
      if (to.length() > 1) { move = to.normalize().multiplyScalar(1.4); this.facing = Math.atan2(move.x, move.z); }
    }
    if (this.lock > 0 || this.st.stun > 0) move.multiplyScalar(this.st.stun > 0 ? 0 : 0.1);
    if (this.st.slow > 0) move.multiplyScalar(0.45);
    if (this.knock) { move.add(this.knock); this.knock.multiplyScalar(1 - dt * 7); if (this.knock.lengthSq() < 0.05) this.knock = null; }
    this.vel.lerp(move, Math.min(1, dt * 8));
    const nx = this.pos.clone().addScaledVector(this.vel, dt);
    if (height(nx.x, nx.z) > 0.3) this.pos.copy(nx);
    this.game.world.collide(this.pos, 0.5);
    // separación entre enemigos
    for (const o of this.game.enemies.list) if (o !== this && o.state !== 'dead') { const dd = this.pos.distanceTo(o.pos); if (dd < 1.2 && dd > 0.01) this.pos.addScaledVector(this.pos.clone().sub(o.pos).setY(0).normalize(), (1.2 - dd) * 0.5); }
    const gy = height(this.pos.x, this.pos.z);
    if (this.lift > 0 || this.airY > 0) {
      if (this.lift > 0) { this.vyAir = this.lift; this.lift = 0; }
      this.airY = (this.airY || 0) + this.vyAir * dt; this.vyAir -= 26 * dt;
      if (this.airY <= 0) { this.airY = 0; this.vyAir = 0; }
    }
    this.pos.y = gy + (this.airY || 0);
    if (!this.oneShot) {
      const sp = this.vel.length();
      if (this.st.stun > 0) this.play('Idle_Combat'); else this.play(sp > 3 ? 'Running_C' : sp > 0.4 ? 'Walking_D_Skeletons' : (this.state === 'chase' ? 'Idle_Combat' : 'Idle'));
    }
    this.model.position.copy(this.pos);
    if (this.hover && this.state !== 'dead') this.model.position.y += this.hover + Math.sin(this.t * 2.2) * 0.15;
    if (this.spawnPop < 1) { this.spawnPop = Math.min(1, this.spawnPop + dt * 2.5); const k = this.spawnPop; this.model.scale.setScalar(k < 1 ? Math.max(0.05, k) * (1 + Math.sin(k * Math.PI) * 0.25) : 1); }
    const cur = this.model.rotation.y; let dr = this.facing - cur; dr = Math.atan2(Math.sin(dr), Math.cos(dr)); this.model.rotation.y = cur + dr * Math.min(1, dt * 10);
    this.bar.position.copy(this.pos).add(new THREE.Vector3(0, 2.3 * this.k.scale + 0.5 + this.hover, 0));
    this.barFg.scale.x = (this.k.elite ? 2.54 : 1.36) * Math.max(0, this.hp / this.maxHp);
  }
  dispose() { this.cancelHeavy(); this.game.scene.remove(this.model); this.game.scene.remove(this.bar); }
}

export class Enemies {
  constructor(game, gltfs) { this.game = game; this.gltfs = gltfs; this.list = []; this.spawnT = 3; }
  nearest(p, r) {
    let best = null, bd = r;
    for (const e of this.list) { if (e.state === 'dead' || e.state === 'spawn') continue; const d = e.pos.distanceTo(p); if (d < bd) { bd = d; best = e; } }
    return best;
  }
  spawn(kind, pos) { const e = new Enemy(this.game, kind, this.gltfs[KINDS[kind].model], pos); this.list.push(e); return e; }
  update(dt, night) {
    const g = this.game, pl = g.player;
    this.spawnT -= dt; this.capT = Math.max(0, (this.capT || 0) - dt);
    const alive = this.list.filter(e => e.state !== 'dead').length;
    const max = Math.round(night > 0.5 ? 11 : 5);
    if (this.spawnT <= 0 && !g.cinematic && !g.commands?.gardenOn && !g.dungeon?.active) {
      this.spawnT = night > 0.5 ? 4 : 8;
      if (alive < max) {
        for (let tries = 0; tries < 10; tries++) {
          const a = Math.random() * 6.28, r = 26 + Math.random() * 22;
          const p = pl.pos.clone().add(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r));
          if (height(p.x, p.z) < 1.5 || g.inSafeZone(p, 34)) continue;
          const zn = zoneAt(p.x, p.z), pool = [...(POOL[zn] || POOL.planta), ...(night > 0.5 ? NIGHT_POOL : [])];
          const st = g.story;
          if (st?.built && !st.isCorrupt(zn) && Math.random() < 0.4) break;          // zona purificada: más tranquila
          if (st?.built && st.isCorrupt(zn) && (st.S.main > 0) && Math.random() < 0.22) { const ce = st.spawnCorrupt(p, zn); void ce; break; }
          let kind = pool[Math.floor(Math.random() * pool.length)];
          const hasCap = this.list.some(e => e.k.elite && e.state !== 'dead');
          if (night > 0.5 && !hasCap && (this.capT || 0) <= 0 && Math.random() < 0.14) {
            kind = zn === 'planta' || zn === 'agua' ? 'reyhongo' : 'jefeorco'; this.capT = 90;
            g.ui.toast(`<b>¡${KINDS[kind].title}</b> ronda en la noche!`, true); g.audio.alarm?.();
          }
          const e = this.spawn(kind, p);
          // los más pequeños vienen en grupitos
          if (KINDS[kind].scale < 0.65 && Math.random() < (night > 0.5 ? 0.5 : 0.3)) this.spawn(kind, p.clone().add(new THREE.Vector3(2, 0, 1.5)));
          void e;
          break;
        }
      }
    }
    for (const e of this.list) {
      if (!e.k.dungeon && e.pos.distanceTo(pl.pos) > (e.k.elite ? 160 : 110) && e.state !== 'dead') e.remove = true;
      e.update(dt, night);
    }
    this.list = this.list.filter(e => { if (e.remove) { e.dispose(); return false; } return true; });
  }
}

// ------------------------------------------------------------------
// Proyectiles (disparo del extractor y ataques de espíritus)
// ------------------------------------------------------------------
export class Combat {
  constructor(game) { this.game = game; this.shots = []; }
  makeOrb(color, size) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    s.scale.setScalar(size); this.game.scene.add(s); return s;
  }
  // charge: 0 = disparo normal, 1 = cargado al máximo (más daño, atraviesa y explota)
  playerShot(from, dir, target, charge = 0) {
    const c = new THREE.Color(charge > 0.95 ? '#ffe27a' : '#7ff0ff');
    const base = (14 + this.game.dangerLevel * 2 + (this.game.player.level || 0)) * (this.game.shop?.dmgMul || 1);
    this.shots.push({ obj: this.makeOrb(c, 1.4 + charge * 2.2), pos: from.clone(), vel: dir.clone().multiplyScalar(30 + charge * 14), life: 1.2, dmg: base * (1 + charge * 2.6), color: c, target, homing: charge > 0.95 ? 2 : 6, owner: 'player', charge, pierce: charge > 0.95 ? 3 : 0, hitSet: new Set(), size: 0.35 + charge * 0.4 });
  }
  spiritShot(sp, foe) {
    const c = new THREE.Color(sp.type.glow);
    const from = sp.pos.clone().add(new THREE.Vector3(0, 1 * sp.model.userData.scale, 0));
    const dir = foe.pos.clone().add(new THREE.Vector3(0, 1.2, 0)).sub(from).normalize();
    this.shots.push({ obj: this.makeOrb(c, 1.1), pos: from, vel: dir.multiplyScalar(20), life: 1.5, dmg: sp.power, color: c, target: foe, homing: 10, owner: sp, type: sp.sp.type, hitSet: new Set(), size: 0.35 });
    this.game.audio.zap(sp.sp.type);
  }
  enemyShot(from, dmg) {
    const g = this.game, c = new THREE.Color('#c06aff');
    const to = g.player.pos.clone().add(new THREE.Vector3(0, 1.1, 0));
    const dir = to.sub(from).normalize();
    this.shots.push({ obj: this.makeOrb(c, 1.6), pos: from.clone(), vel: dir.multiplyScalar(13), life: 2.6, dmg, color: c, target: null, homing: 0, owner: 'enemy', hitSet: new Set(), size: 0.45, seek: 1.2 });
    g.audio.enemyCast?.();
  }
  update(dt) {
    const g = this.game, pl = g.player;
    for (const s of this.shots) {
      s.life -= dt;
      if (s.owner === 'enemy') {
        // persigue un poco al jugador
        const want = pl.pos.clone().add(new THREE.Vector3(0, 1.1, 0)).sub(s.pos).normalize().multiplyScalar(s.vel.length());
        s.vel.lerp(want, Math.min(1, dt * s.seek));
        s.pos.addScaledVector(s.vel, dt); s.obj.position.copy(s.pos);
        s.obj.material.rotation += dt * 6;
        g.particles.emit(s.pos, { color: s.color, size: 0.45, spread: 0.2, vel: [0, 0, 0], velRand: 0.8, life: 0.4 });
        if (!pl.dead && pl.pos.clone().add(new THREE.Vector3(0, 1.1, 0)).distanceTo(s.pos) < 1.0) {
          pl.hurt(s.dmg, s.pos); s.life = 0;
          g.particles.burst(s.pos, 20, { color: s.color, size: 0.5, spread: 0.3, vel: [0, 1, 0], velRand: 5, life: 0.5 });
        }
        if (s.pos.y < height(s.pos.x, s.pos.z)) s.life = 0;
        continue;
      }
      if (s.target && s.target.state !== 'dead' && !s.hitSet.has(s.target)) {
        const want = s.target.pos.clone().add(new THREE.Vector3(0, 1.3, 0)).sub(s.pos).normalize().multiplyScalar(s.vel.length());
        s.vel.lerp(want, Math.min(1, dt * s.homing));
      }
      s.pos.addScaledVector(s.vel, dt); s.obj.position.copy(s.pos);
      g.particles.emit(s.pos, { color: s.color, size: s.size, spread: 0.15 + (s.charge || 0) * 0.3, vel: [0, 0, 0], velRand: 0.6, life: 0.35 });
      for (const e of g.enemies.list) {
        if (e.state === 'dead' || s.hitSet.has(e)) continue;
        if (e.pos.clone().add(new THREE.Vector3(0, 1.2 * e.k.scale, 0)).distanceTo(s.pos) < 1.3 * Math.max(1, e.k.scale * 0.85) + (s.charge || 0) * 0.5) {
          s.hitSet.add(e);
          e.hit(s.dmg, s.pos, { crit: s.charge > 0.95, knock: s.charge > 0.5 ? 9 : 4 });
          g.particles.burst(s.pos, 18 + (s.charge || 0) * 30, { color: s.color, size: 0.5 + (s.charge || 0) * 0.4, spread: 0.3, vel: [0, 1, 0], velRand: 6 + (s.charge || 0) * 4, life: 0.5 });
          if (s.owner && s.owner.friend !== undefined) s.owner.friend += 0.4 * g.player.hero.friendBonus;
          if (s.charge > 0.95) {
            // explosión del disparo cargado
            for (const o of g.enemies.list) if (o !== e && o.state !== 'dead' && o.pos.distanceTo(e.pos) < 3.5) o.hit(s.dmg * 0.5, s.pos, { knock: 7 });
            g.fx.wave(e.pos, 3.8, 0xffe27a, 0.35); g.fx.shake(0.35);
          }
          g.audio.impact();
          if (s.pierce > 0) { s.pierce--; s.target = null; } else s.life = 0;
          break;
        }
      }
      if (s.pos.y < height(s.pos.x, s.pos.z)) s.life = 0;
    }
    this.shots = this.shots.filter(s => { if (s.life <= 0) { g.scene.remove(s.obj); s.obj.material.dispose(); return false; } return true; });
  }
}
