// Mobs: esqueletos que persiguen al jugador (más y más agresivos de noche) + proyectiles de combate.
import * as THREE from 'three';
import { clone as skClone } from 'three/addons/utils/SkeletonUtils.js';
import { height, zoneAt, PLACES } from './world.js';
import { glowTexture } from './particles.js';

const KINDS = {
  minion:  { model: 'Skeleton_Minion',  hp: 34, dmg: 9,  speed: 4.2, chase: 3.6, range: 1.9, xp: 6,  scale: 1.0, crystals: [1, 2] },
  warrior: { model: 'Skeleton_Warrior', hp: 90, dmg: 16, speed: 4.8, chase: 4.4, range: 2.2, xp: 18, scale: 1.25, crystals: [3, 5] },
};

class Enemy {
  constructor(game, kind, gltf, pos) {
    this.game = game; this.k = KINDS[kind]; this.kind = kind;
    this.model = skClone(gltf.scene); this.model.scale.setScalar(this.k.scale);
    this.model.traverse(o => { if (o.isMesh) { o.castShadow = true; if (/Arrow|Crossbow|Quiver|Staff|Shield_Large/.test(o.name)) o.visible = false; if (o.material && /Eyes/.test(o.name)) { o.material = o.material.clone(); o.material.emissive = new THREE.Color('#ff3a2a'); o.material.emissiveIntensity = 3; } } });
    this.mixer = new THREE.AnimationMixer(this.model); this.actions = {};
    for (const c of gltf.animations) this.actions[c.name] = this.mixer.clipAction(c);
    for (const n of ['1H_Melee_Attack_Chop', 'Hit_A', 'Death_C_Skeletons', 'Spawn_Ground_Skeletons', 'Taunt']) { const a = this.actions[n]; if (a) { a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; } }
    this.mixer.addEventListener('finished', (e) => { if (e.action === this.oneShot) this.oneShot = null; });
    this.pos = pos.clone(); this.pos.y = height(pos.x, pos.z); this.home = pos.clone();
    this.hp = this.k.hp * (1 + game.dangerLevel * 0.15); this.maxHp = this.hp; this.state = 'spawn'; this.t = 0; this.atkCd = 1; this.facing = Math.random() * 6;
    this.vel = new THREE.Vector3(); this.wanderT = 0; this.wanderTarget = this.pos.clone();
    this.model.position.copy(this.pos);
    game.scene.add(this.model);
    this.play('Spawn_Ground_Skeletons', true); this.lock = 1.6;
    // barra de vida
    const bg = new THREE.SpriteMaterial({ color: 0x000000, opacity: 0.5, transparent: true, depthTest: false });
    const fg = new THREE.SpriteMaterial({ color: 0xff4a4a, depthTest: false });
    this.bar = new THREE.Group(); this.barBg = new THREE.Sprite(bg); this.barFg = new THREE.Sprite(fg);
    this.barBg.scale.set(1.4, 0.14, 1); this.barFg.scale.set(1.36, 0.1, 1); this.barFg.center.set(0, 0.5); this.barFg.position.x = -0.68;
    this.bar.add(this.barBg, this.barFg); this.bar.visible = false; this.bar.renderOrder = 10; game.scene.add(this.bar);
  }
  play(n, once = false, fade = 0.2) {
    const a = this.actions[n]; if (!a || (this.cur === a && !once)) return;
    a.reset().fadeIn(fade).play(); if (this.cur && this.cur !== a) this.cur.fadeOut(fade); this.cur = a; if (once) this.oneShot = a;
  }
  hit(dmg, from) {
    if (this.state === 'dead') return;
    this.hp -= dmg; this.bar.visible = true; this.aggro = true;
    const k = this.pos.clone().sub(from).setY(0).normalize(); this.knock = k.multiplyScalar(4);
    this.game.particles.burst(this.pos.clone().add(new THREE.Vector3(0, 1.4, 0)), 10, { color: new THREE.Color('#fff2d0'), size: 0.35, spread: 0.6, vel: [0, 2, 0], velRand: 4, grav: 8, life: 0.5 });
    if (this.hp <= 0) this.die(); else { this.play('Hit_A', true, 0.05); this.lock = 0.35; }
  }
  die() {
    this.state = 'dead'; this.t = 0; this.play('Death_C_Skeletons', true, 0.05); this.bar.visible = false;
    this.game.onEnemyKilled(this);
  }
  update(dt, night) {
    this.mixer.update(dt); this.t += dt; this.lock = Math.max(0, (this.lock || 0) - dt); this.atkCd -= dt;
    if (this.state === 'dead') {
      if (this.t > 2.2) { this.model.position.y -= dt * 1.2; }
      if (this.t > 4) this.remove = true;
      return;
    }
    if (this.state === 'spawn' && this.lock <= 0) this.state = 'idle';
    const pl = this.game.player;
    const d = this.pos.distanceTo(pl.pos);
    const sight = (night > 0.5 ? 34 : 22) + (this.aggro ? 20 : 0);
    let move = new THREE.Vector3();
    if (this.state !== 'spawn' && !pl.dead && d < sight && !this.game.inSafeZone(pl.pos)) {
      this.state = 'chase';
      const to = pl.pos.clone().sub(this.pos).setY(0);
      this.facing = Math.atan2(to.x, to.z);
      if (d > this.k.range) move = to.normalize().multiplyScalar(this.k.chase * (night > 0.5 ? 1.25 : 1));
      else if (this.atkCd <= 0 && this.lock <= 0) {
        this.atkCd = 1.5; this.play('1H_Melee_Attack_Chop', true, 0.05); this.lock = 0.9;
        setTimeout(() => { if (this.state !== 'dead' && this.pos.distanceTo(pl.pos) < this.k.range + 0.8) pl.hurt(this.k.dmg * (night > 0.5 ? 1.2 : 1), this.pos); }, 420);
      }
    } else if (this.state !== 'spawn') {
      this.state = 'idle'; this.wanderT -= dt;
      if (this.wanderT <= 0) { this.wanderT = 3 + Math.random() * 4; const a = Math.random() * 6.28; this.wanderTarget.set(this.home.x + Math.cos(a) * 10, 0, this.home.z + Math.sin(a) * 10); }
      const to = this.wanderTarget.clone().sub(this.pos).setY(0);
      if (to.length() > 1) { move = to.normalize().multiplyScalar(1.4); this.facing = Math.atan2(move.x, move.z); }
    }
    if (this.lock > 0) move.multiplyScalar(0.1);
    if (this.knock) { move.add(this.knock); this.knock.multiplyScalar(1 - dt * 7); if (this.knock.lengthSq() < 0.05) this.knock = null; }
    this.vel.lerp(move, Math.min(1, dt * 8));
    const nx = this.pos.clone().addScaledVector(this.vel, dt);
    if (height(nx.x, nx.z) > 0.3) this.pos.copy(nx);
    this.game.world.collide(this.pos, 0.5);
    // separación entre enemigos
    for (const o of this.game.enemies.list) if (o !== this && o.state !== 'dead') { const dd = this.pos.distanceTo(o.pos); if (dd < 1.2 && dd > 0.01) this.pos.addScaledVector(this.pos.clone().sub(o.pos).setY(0).normalize(), (1.2 - dd) * 0.5); }
    this.pos.y = height(this.pos.x, this.pos.z);
    if (!this.oneShot) {
      const sp = this.vel.length();
      this.play(sp > 3 ? 'Running_C' : sp > 0.4 ? 'Walking_D_Skeletons' : (this.state === 'chase' ? 'Idle_Combat' : 'Idle'));
    }
    this.model.position.copy(this.pos);
    const cur = this.model.rotation.y; let dr = this.facing - cur; dr = Math.atan2(Math.sin(dr), Math.cos(dr)); this.model.rotation.y = cur + dr * Math.min(1, dt * 10);
    this.bar.position.copy(this.pos).add(new THREE.Vector3(0, 2.9 * this.k.scale, 0));
    this.barFg.scale.x = 1.36 * Math.max(0, this.hp / this.maxHp);
  }
  dispose() { this.game.scene.remove(this.model); this.game.scene.remove(this.bar); }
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
    this.spawnT -= dt;
    const alive = this.list.filter(e => e.state !== 'dead').length;
    const max = Math.round(night > 0.5 ? 11 : 5);
    if (this.spawnT <= 0 && !g.cinematic) {
      this.spawnT = night > 0.5 ? 4 : 8;
      if (alive < max) {
        for (let tries = 0; tries < 10; tries++) {
          const a = Math.random() * 6.28, r = 26 + Math.random() * 22;
          const p = pl.pos.clone().add(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r));
          if (height(p.x, p.z) < 1.5 || g.inSafeZone(p, 34)) continue;
          const kind = (night > 0.5 && Math.random() < 0.2) || (zoneAt(p.x, p.z) === 'fuego' && Math.random() < 0.3) ? 'warrior' : 'minion';
          this.spawn(kind, p);
          break;
        }
      }
    }
    for (const e of this.list) {
      if (e.pos.distanceTo(pl.pos) > 110 && e.state !== 'dead') e.remove = true;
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
  playerShot(from, dir, target) {
    const c = new THREE.Color('#7ff0ff');
    this.shots.push({ obj: this.makeOrb(c, 1.4), pos: from.clone(), vel: dir.clone().multiplyScalar(30), life: 1.2, dmg: 14 + this.game.dangerLevel * 2, color: c, target, homing: 6, owner: 'player' });
  }
  spiritShot(sp, foe) {
    const c = new THREE.Color(sp.type.glow);
    const from = sp.pos.clone().add(new THREE.Vector3(0, 1 * sp.model.userData.scale, 0));
    const dir = foe.pos.clone().add(new THREE.Vector3(0, 1.2, 0)).sub(from).normalize();
    this.shots.push({ obj: this.makeOrb(c, 1.1), pos: from, vel: dir.multiplyScalar(20), life: 1.5, dmg: sp.power, color: c, target: foe, homing: 10, owner: sp, type: sp.sp.type });
    this.game.audio.zap(sp.sp.type);
  }
  update(dt) {
    const g = this.game;
    for (const s of this.shots) {
      s.life -= dt;
      if (s.target && s.target.state !== 'dead') {
        const want = s.target.pos.clone().add(new THREE.Vector3(0, 1.3, 0)).sub(s.pos).normalize().multiplyScalar(s.vel.length());
        s.vel.lerp(want, Math.min(1, dt * s.homing));
      }
      s.pos.addScaledVector(s.vel, dt); s.obj.position.copy(s.pos);
      g.particles.emit(s.pos, { color: s.color, size: 0.35, spread: 0.15, vel: [0, 0, 0], velRand: 0.6, life: 0.35 });
      for (const e of g.enemies.list) {
        if (e.state === 'dead') continue;
        if (e.pos.clone().add(new THREE.Vector3(0, 1.2, 0)).distanceTo(s.pos) < 1.3) {
          e.hit(s.dmg, s.pos); s.life = 0;
          g.particles.burst(s.pos, 18, { color: s.color, size: 0.5, spread: 0.3, vel: [0, 1, 0], velRand: 6, life: 0.5 });
          if (s.owner && s.owner.friend !== undefined) s.owner.friend += 0.4 * g.player.hero.friendBonus;
          g.audio.impact();
          break;
        }
      }
      if (s.pos.y < height(s.pos.x, s.pos.z)) s.life = 0;
    }
    this.shots = this.shots.filter(s => { if (s.life <= 0) { g.scene.remove(s.obj); s.obj.material.dispose(); return false; } return true; });
  }
}
