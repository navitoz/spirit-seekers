// Jugador (Navi / Valo): modelo animado, controles en tercera persona y cámara.
import * as THREE from 'three';
import { buildAnimeHero, updateAnimeHero, applyDance, DANCES } from './heroes.js';
import { height, PLACES, R } from './world.js';
// agua: se nada cuando el fondo está más hondo que esto; el cuerpo flota a esta altura
export const SWIM_DEPTH = 1.5, SWIM_Y = 0.02;

// Navi y Valo: modelos anime chibi hechos con código (heroes.js) sobre el esqueleto animado de Quaternius (CC0)
export const HEROES = {
  navi: {
    name: 'Navi', model: 'Hero_Rig', hide: [],
    walk: 6.5, run: 11.5, jump: 9.5, dodgeCd: 0.55, doubleJump: true, friendBonus: 1, captureBonus: 1,
    perk: 'Mejor movilidad', perkDesc: 'Corre más rápido, salta más alto, doble salto y esquiva más seguido.',
  },
  valo: {
    name: 'Valo', model: 'Hero_Rig', hide: [],
    walk: 6, run: 9.8, jump: 8.5, dodgeCd: 0.9, doubleJump: false, friendBonus: 1.6, captureBonus: 1.25,
    perk: 'Mejor amistad', perkDesc: 'Los espíritus le toman cariño más rápido y se dejan capturar con más facilidad.',
  },
};

export class Player {
  constructor(game, heroId, gltf) {
    this.game = game; this.heroId = heroId; this.hero = HEROES[heroId];
    this.model = buildAnimeHero(gltf, heroId);
    this.hand = this.model.getObjectByName('hand_l');
    // la varita / báculo con cristal hace de extractor
    const HH = this.model.userData.hero;
    this.extractor = HH.wand; this.crystal = HH.wand.userData.tip; this.crystalMat = HH.crystalMat;
    this.mixer = new THREE.AnimationMixer(this.model);
    this.actions = {};
    for (const clip of gltf.animations) this.actions[clip.name] = this.mixer.clipAction(clip);
    for (const n of ['Jump_Full_Short', 'Jump_Land', 'Dodge_Forward', 'Spellcast_Shoot', 'Hit_A', 'Death_A', 'Cheer', 'Interact', 'PickUp', 'Chest_Open', 'Consume', 'Throw']) {
      const a = this.actions[n]; if (a) { a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; }
    }
    // ritmo de algunas animaciones para que encajen con el juego
    const fit = { Dodge_Forward: 0.55, Jump_Full_Short: 0.35, Hit_A: 0.4 };
    for (const [n, d] of Object.entries(fit)) { const a = this.actions[n]; if (a) a.timeScale = a.getClip().duration / d; }
    this.current = null; this.play('Idle');
    this.mixer.addEventListener('finished', (e) => { if (e.action === this.oneShot) { this.oneShot = null; this.lock = 0; } });

    this.pos = PLACES.camp.clone().add(new THREE.Vector3(0, 0, 4)); this.pos.y = height(this.pos.x, this.pos.z);
    this.vy = 0; this.onGround = true; this.jumps = 0; this.facing = Math.PI; this.speedNow = 0; this.running = false;
    this.dodgeT = 0; this.dodgeCd = 0; this.lock = 0; this.hp = 100; this.maxHp = 100; this.inv = 0; this.dead = false; this.regenT = 0;
    this.model.position.copy(this.pos);
    game.scene.add(this.model);

    // cámara
    this.yaw = Math.PI; this.pitch = 0.32; this.dist = 9; this.camPos = new THREE.Vector3();
  }

  // bailar (tecla B): cada pulsación cambia de baile
  dance() {
    if (this.dead || this.swimming || !this.onGround) return;
    const i = this.dancing ? (this.dancing.i + 1) % DANCES.length : 0;
    this.dancing = { i, t: 0 }; this.oneShot = null; this.lock = 0; this.current = null;
    this.game.ui.toast(`💃 Baile: <b>${DANCES[i].name}</b> <small>(B otra vez para cambiar)</small>`);
    this.game.audio.dance?.();
  }

  tip() { const p = new THREE.Vector3(); this.crystal.getWorldPosition(p); return p; }

  play(name, fade = 0.18, once = false) {
    const a = this.actions[name]; if (!a) return;
    if (once) {
      a.reset(); a.setEffectiveWeight(1); a.fadeIn(0.08).play();
      if (this.current && this.current !== a) this.current.fadeOut(0.08);
      this.oneShot = a; this.current = a; return;
    }
    if (this.current === a) return;
    a.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).fadeIn(fade).play();
    if (this.current) this.current.fadeOut(fade);
    this.current = a;
  }

  oneshot(name, lockTime = 0.4) { this.play(name, 0.08, true); this.lock = lockTime; }

  hurt(dmg, from) {
    if (this.dodgeT > 0 && !this.dead) { this.game.onPerfectDodge?.(); return; }
    if (!this.dead && this.game.commands?.blocks(dmg, from)) return;
    this.dancing = null;
    if (this.inv > 0 || this.dead) return;
    dmg = Math.round(dmg);
    this.hp -= dmg; this.inv = 0.6; this.regenT = 6;
    this.game.ui.flashDamage(); this.game.fx?.shake(0.35); this.game.fx?.number(this.pos, dmg, 'hurt');
    this.game.audio.hit();
    if (from) { const k = this.pos.clone().sub(from).setY(0).normalize().multiplyScalar(5); this.knock = k; }
    if (this.hp <= 0) { this.hp = 0; this.dead = true; this.oneshot('Death_A', 99); this.game.onPlayerDeath(); }
    else this.oneshot('Hit_A', 0.3);
  }

  respawn() {
    if (this.game.dungeon?.active) this.game.dungeon.leave(true);
    this.dead = false; this.hp = this.maxHp; this.lock = 0; this.oneShot = null;
    this.pos.copy(PLACES.camp).add(new THREE.Vector3(0, 0, 4)); this.pos.y = height(this.pos.x, this.pos.z);
    this.play('Idle', 0.01);
  }

  update(dt, input) {
    const H = this.hero;
    this.mixer.update(dt);
    this.inv = Math.max(0, this.inv - dt); this.lock = Math.max(0, this.lock - dt); this.dodgeCd = Math.max(0, this.dodgeCd - dt);
    this.regenT -= dt; if (this.regenT <= 0 && this.hp < this.maxHp && !this.dead) this.hp = Math.min(this.maxHp, this.hp + dt * 6);
    this.crystalMat.emissiveIntensity = 1.5 + Math.sin(performance.now() / 200) * 0.4 + (input.capture ? 3 : 0) + (this.glowBonus || 0);

    // cámara
    const S = this.game.settings || {}, sens = S.sens || 1;
    this.yaw -= input.mdx * 0.0026 * sens; this.pitch = THREE.MathUtils.clamp(this.pitch + input.mdy * 0.0022 * sens * (S.invertY ? -1 : 1), -0.25, 1.2);
    this.dist = THREE.MathUtils.clamp(this.dist + input.wheel * 0.01, 4.5, 18);

    if (this.dead || this.game.cinematic) { this.speedNow = 0; this.idleT = 0; this.placeModel(dt); return; }

    // movimiento relativo a la cámara
    const fwd = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
    const mv = new THREE.Vector3().addScaledVector(fwd, input.f).addScaledVector(right, input.r);
    const moving = mv.lengthSq() > 0.01; if (moving) mv.normalize();
    this.running = input.run && moving && !input.capture;
    let speed = moving ? (this.running ? H.run : H.walk) : 0;
    speed *= this.game.shop?.speedMul || 1;
    if (this.swimming) speed *= this.running ? 0.62 : 0.6;
    if (input.capture) speed *= 0.35;
    if (this.lock > 0 && this.onGround && !this.dodgeT) speed *= 0.25;

    // esquivar
    if (input.dodge && this.dodgeCd <= 0 && this.onGround && !this.swimming) {
      this.dodgeT = 0.45; this.dodgeCd = H.dodgeCd + 0.45; this.dodgeDir = (moving ? mv.clone() : new THREE.Vector3(Math.sin(this.facing), 0, Math.cos(this.facing)));
      this.oneshot('Dodge_Forward', 0.45); this.game.audio.whoosh();
    }
    let vel;
    if (this.dodgeT > 0) { this.dodgeT -= dt; vel = this.dodgeDir.clone().multiplyScalar(15); this.facing = Math.atan2(this.dodgeDir.x, this.dodgeDir.z); }
    else vel = mv.multiplyScalar(speed);
    if (this.knock) { vel.add(this.knock); this.knock.multiplyScalar(1 - dt * 6); if (this.knock.lengthSq() < 0.1) this.knock = null; }
    this.speedNow = vel.length();
    this.idleT = (this.speedNow < 0.3 && !input.capture && this.lock <= 0) ? (this.idleT || 0) + dt : 0;

    // salto
    if (input.jump && this.swimming) { if (performance.now() - (this.strokeT || 0) > 500) { this.strokeT = performance.now(); this.game.particles.burst(new THREE.Vector3(this.pos.x, 0.1, this.pos.z), 12, { color: new THREE.Color('#e8fbff'), size: 0.35, spread: 0.8, vel: [0, 3, 0], velRand: 2, life: 0.6 }); } }
    else if (input.jump) {
      if (this.onGround) { this.vy = H.jump; this.onGround = false; this.jumps = 1; this.oneshot('Jump_Full_Short', 0.1); this.game.audio.jump(); }
      else if (H.doubleJump && this.jumps === 1) { this.vy = H.jump * 0.9; this.jumps = 2; this.game.particles.burst(this.pos.clone().add(new THREE.Vector3(0, 0.3, 0)), 14, { color: new THREE.Color('#bff6ff'), size: 0.4, spread: 0.8, vel: [0, -1, 0], velRand: 3, life: 0.5 }); this.game.audio.jump(); }
    }
    this.vy -= 26 * dt;
    const next = this.pos.clone().addScaledVector(vel, dt);
    // no alejarse nadando de la isla
    if (!this.game.commands?.gardenOn && !this.game.dungeon?.active && Math.hypot(next.x, next.z) > R + 34 && Math.hypot(next.x, next.z) > Math.hypot(this.pos.x, this.pos.z)) { next.x = this.pos.x; next.z = this.pos.z; }
    next.y = this.pos.y + this.vy * dt;
    this.game.world.collide(next, 0.55);
    this.game.dungeon?.constrain(next, this.pos);
    const ground = height(next.x, next.z);
    const wasSwim = this.swimming;
    // nadar: cuando el agua cubre más que la cintura
    this.swimming = ground < -SWIM_DEPTH && next.y < SWIM_Y + 0.6;
    if (this.swimming) {
      this.swimT = (this.swimT || 0) + dt;
      const surf = SWIM_Y + Math.sin(this.swimT * 2.4) * 0.06;
      this.vy = 0; next.y += (surf - next.y) * Math.min(1, dt * 6); this.onGround = true; this.jumps = 0;
      if (!wasSwim) { this.game.audio.splash?.(); this.game.particles.burst(new THREE.Vector3(next.x, 0.1, next.z), 26, { color: new THREE.Color('#e8fbff'), size: 0.45, spread: 1.2, vel: [0, 4, 0], velRand: 2.5, life: 0.8 }); this.game.fx?.shake(0.1); }
      if (this.speedNow > 0.5 && Math.random() < dt * 14) this.game.particles.emit(new THREE.Vector3(next.x, 0.12, next.z), { color: new THREE.Color('#ffffff'), size: 0.35, spread: 0.7, vel: [0, 0.8, 0], life: 0.6 });
      if (Math.random() < dt * (this.speedNow > 0.5 ? 6 : 1.5)) this.game.world.ripple?.(next.x, next.z, this.speedNow > 0.5 ? 1.4 : 0.8);
    } else {
      const gy = Math.max(ground, -SWIM_DEPTH - 0.3);
      if (next.y <= gy) { next.y = gy; if (!this.onGround && this.vy < -12) this.game.audio.land(); this.vy = 0; this.onGround = true; this.jumps = 0; }
      else if (next.y > gy + 0.3) this.onGround = false;
    }
    this.pos.copy(next);

    // orientación: hacia donde se mueve, o hacia la cámara si captura/ataca
    let targetFacing = this.facing;
    if (input.capture || this.lock > 0.05 && this.current === this.actions.Spellcast_Shoot) targetFacing = this.aimFacing ?? this.yaw + Math.PI;
    else if (moving) targetFacing = Math.atan2(vel.x, vel.z);
    let d = targetFacing - this.facing; d = Math.atan2(Math.sin(d), Math.cos(d));
    this.facing += d * Math.min(1, dt * 12);

    // se deja de bailar al moverse o hacer otra cosa
    if (this.dancing && (moving || input.jump || input.capture || this.swimming || this.oneShot || !this.onGround)) this.dancing = null;
    // animación base
    if (!this.oneShot) {
      if (this.dancing) this.play(DANCES[this.dancing.i].clip, 0.3);
      else if (this.swimming) this.play(this.speedNow > 0.5 ? 'Swim' : 'Swim_Idle', 0.25);
      else if (input.capture) this.play('Spellcasting', 0.15);
      else if (!this.onGround) this.play('Jump_Idle', 0.2);
      else if (this.speedNow > H.walk + 0.5) this.play('Running_A');
      else if (this.speedNow > 3.2) this.play('Jog');
      else if (this.speedNow > 0.5) this.play('Walking_A');
      else this.play('Idle');
    }
    if (this.current === this.actions.Swim) this.current.setEffectiveTimeScale(0.7 + this.speedNow / 8);
    if (this.extractor) this.extractor.visible = !this.swimming;
    if (this.current === this.actions.Running_A) this.current.setEffectiveTimeScale(this.speedNow / 11);
    if (this.current === this.actions.Jog) this.current.setEffectiveTimeScale(this.speedNow / 6.2);
    if (this.current === this.actions.Walking_A) this.current.setEffectiveTimeScale(this.speedNow / 2.6);
    // polvo al correr
    if (this.running && this.onGround && Math.random() < dt * 20) this.game.particles.emit(this.pos.clone().add(new THREE.Vector3(0, 0.2, 0)), { color: new THREE.Color('#e8e0c8'), size: 0.5, spread: 0.6, vel: [0, 0.6, 0], life: 0.5 });
    this.placeModel(dt);
  }

  placeModel(dt = 0.016) {
    let yaw = 0, bob = 0, side = 0;
    if (this.dancing && !this.dead) {
      this.dancing.t += dt; const o = applyDance(this.model, DANCES[this.dancing.i].fx, this.dancing.t); yaw = o.yaw; bob = o.bob; side = o.side;
      if (Math.random() < dt * 3) this.game.particles.emit(this.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 2, 2.6 + Math.random(), (Math.random() - 0.5) * 2)), { color: new THREE.Color(['#ff8ad8', '#8fd8ff', '#ffe27a'][Math.floor(Math.random() * 3)]), size: 0.35, spread: 0.3, vel: [0, 0.8, 0], life: 1.2 });
    }
    this.model.position.copy(this.pos);
    this.model.position.y += bob; this.model.position.x += Math.cos(this.facing) * side; this.model.position.z -= Math.sin(this.facing) * side;
    this.model.rotation.y = this.facing + yaw;
    updateAnimeHero(this.model, dt, this.speedNow, !!this.dancing || (this.happyT || 0) > 0);
    if (this.happyT > 0) this.happyT -= dt;
    this.model.visible = !(this.inv > 0 && Math.floor(this.inv * 20) % 2 === 0 && !this.dead);
  }

  updateCamera(camera, dt) {
    const target = this.pos.clone().add(new THREE.Vector3(0, 2.1, 0));
    const off = new THREE.Vector3(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch)).multiplyScalar(this.dist);
    let want = target.clone().add(off);
    // la cámara no se mete dentro de los árboles: se acerca al jugador si algo tapa la vista
    const trees = this.game.world?.treeSpots;
    if (trees) {
      const near = [];
      for (const t of trees) { const dx = t.x - target.x, dz = t.z - target.z; if (dx * dx + dz * dz < (this.dist + 5) ** 2) near.push(t); }
      {
        let hitT = 1; const v = new THREE.Vector3();
        for (let k = 1; k <= 20 && hitT === 1; k++) {
          const tt = k / 20; v.copy(target).lerp(want, tt);
          // rocas, tienda y otros obstáculos del mundo
          const gl = this.game.world.grid?.get(`${Math.floor(v.x / 10)},${Math.floor(v.z / 10)}`);
          if (gl) for (const c of gl) { if (Math.hypot(v.x - c.x, v.z - c.z) < c.r + 0.35 && v.y < height(c.x, c.z) + (c.r > 2 ? 4.8 : 3)) { hitT = Math.max(0.12, tt - 0.07); break; } }
          if (hitT < 1) break;
          for (const t of near) {
            const dx = v.x - t.x, dz = v.z - t.z, hd = dx * dx + dz * dz;
            const cy = t.y + 4.4 * t.s, cr = (t.kind === 'pine' ? 2.0 : 2.5) * t.s;
            const dy = v.y - cy;
            if (hd + dy * dy * (t.kind === 'pine' ? 0.35 : 1) < cr * cr || (hd < (0.75 * t.s) ** 2 && v.y < cy)) { hitT = Math.max(0.12, tt - 0.07); break; }
          }
        }
        if (hitT < 1) want = target.clone().lerp(want, hitT);
        this.camBlocked = hitT < 1;
      }
    }
    const gh = height(want.x, want.z) + 0.8;
    if (want.y < gh) want.y = gh;
    want.y = Math.max(want.y, 0.8);
    if (this.game.dungeon?.active) want = this.game.dungeon.fixCamera(target, want);
    if (!this.camInit) { this.camPos.copy(want); this.camInit = true; }
    this.camPos.lerp(want, 1 - Math.exp(-dt * (this.camBlocked ? 30 : 12)));
    camera.position.copy(this.camPos);
    camera.lookAt(target);
  }
}
