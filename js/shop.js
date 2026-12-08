// Parte 4 — Equipo: la tienda de Tito (amuletos, comida, mejoras del extractor) y la mochila.
import * as THREE from 'three';
import { toon, OUTLINE, setAmulet } from './heroes.js';
import { height, PLACES } from './world.js';

const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const $ = (id) => document.getElementById(id);

export const AMULETS = [
  null,
  { name: 'Amuleto del Vínculo I',   icon: '🔷', slots: 4, price: 60,  desc: 'Un espíritu más puede seguirte: <b>4 en total</b>.' },
  { name: 'Amuleto del Vínculo II',  icon: '🔮', slots: 5, price: 160, desc: 'Lazo más fuerte: <b>5 espíritus</b> a tu lado.' },
  { name: 'Amuleto del Vínculo III', icon: '🌟', slots: 7, price: 360, desc: 'El vínculo legendario: <b>7 espíritus</b> te acompañan.' },
];
export const FOODS = {
  baya:     { name: 'Baya dulce',          icon: '🍓', price: 5,  desc: 'Cura <b>30</b> de vida.', heal: 30 },
  bollo:    { name: 'Bollo de miel',       icon: '🍯', price: 12, desc: 'Cura <b>70</b> de vida.', heal: 70 },
  pastel:   { name: 'Pastel estelar',      icon: '🍰', price: 30, desc: 'Cura <b>toda</b> la vida y regenera durante 20 s.', heal: 999, regen: 20 },
  te:       { name: 'Té de pétalos',       icon: '🍵', price: 15, desc: 'Corres <b>25% más rápido</b> durante 60 s.', speed: 60 },
  galleta:  { name: 'Galleta de espíritu', icon: '🍪', price: 25, desc: 'Tus espíritus del equipo ganan <b>60 XP</b>.', xp: 60 },
  caramelo: { name: 'Caramelo de amistad', icon: '🍬', price: 20, desc: 'Tus espíritus del equipo te quieren más (<b>+½ corazón</b>).', friend: 10 },
};
export const UPGRADES = {
  dmg: { name: 'Núcleo potente', icon: '💥', max: 5, prices: [40, 80, 140, 220, 320], desc: (l) => `Disparos <b>+${15 * l}%</b> de daño` },
  cap: { name: 'Rayo amable',    icon: '🌀', max: 5, prices: [40, 80, 140, 220, 320], desc: (l) => `Capturas <b>${15 * l}%</b> más rápidas` },
  chg: { name: 'Carga rápida',   icon: '⚡', max: 3, prices: [60, 130, 240],          desc: (l) => `El disparo cargado se llena <b>${12 * l}%</b> antes` },
  rng: { name: 'Lente lejana',   icon: '🔭', max: 3, prices: [50, 110, 200],          desc: (l) => `Alcance de captura <b>+${3 * l} m</b>` },
};
const SLOTS = [3, 4, 5, 7];

// ---------------- Tito, el mercader viajero (diseño original) ----------------
function part(parent, geo, mat, p, s = [1, 1, 1], outline = true) {
  const m = new THREE.Mesh(geo, mat); m.position.set(...p); m.scale.set(...s); m.castShadow = true;
  if (outline) m.add(new THREE.Mesh(geo, OUTLINE)); parent.add(m); return m;
}
const flat = (c, o = {}) => new THREE.MeshBasicMaterial({ color: c, ...o });
function buildTito() {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const S = (r) => new THREE.SphereGeometry(r, 28, 20);
  const fur = toon('#c98b5a'), cream = toon('#f6e2c4'), dark = flat('#1e1626'), white = flat('#ffffff'), leaf = toon('#6cc56a'), bagM = toon('#7a5a8a'), strap = toon('#5a3a22');
  part(body, S(0.5), fur, [0, 0.55, 0], [1, 0.95, 0.92]);
  part(body, S(0.36), cream, [0, 0.5, 0.2], [1, 1, 0.6], false);
  const head = new THREE.Group(); head.position.set(0, 1.08, 0.04); body.add(head);
  part(head, S(0.36), fur, [0, 0, 0], [1.05, 0.95, 1]);
  part(head, S(0.2), cream, [0, -0.08, 0.24], [1.2, 0.8, 0.7], false);
  part(head, S(0.05), dark, [0, -0.02, 0.36], [1.2, 0.9, 1], false);  // naricita
  for (const sx of [-1, 1]) {
    part(head, S(0.11), fur, [sx * 0.26, 0.26, -0.02], [1, 1, 0.6]);
    part(head, S(0.06), cream, [sx * 0.26, 0.26, 0.03], [1, 1, 0.4], false);
    const e = part(head, S(0.07), dark, [sx * 0.13, 0.05, 0.3], [0.9, 1.15, 0.5], false);
    part(e, S(0.025), white, [-0.3, 0.35, 0.8], [1, 1, 1], false);
    part(head, new THREE.CircleGeometry(0.06, 14), flat('#ff9ab8', { transparent: true, opacity: 0.6, depthWrite: false }), [sx * 0.23, -0.1, 0.29], [1.2, 0.7, 1], false).rotation.y = sx * 0.6;
  }
  // gorrito de hoja
  const hat = part(head, new THREE.ConeGeometry(0.2, 0.22, 16), leaf, [0.05, 0.36, 0]); hat.rotation.z = -0.25;
  part(head, new THREE.CylinderGeometry(0.008, 0.008, 0.12, 5), strap, [0.1, 0.5, 0], [1, 1, 1], false).rotation.z = -0.5;
  // bracitos y patas
  const arms = [];
  for (const sx of [-1, 1]) {
    const piv = new THREE.Group(); piv.position.set(sx * 0.42, 0.72, 0.05); body.add(piv);
    part(piv, new THREE.CapsuleGeometry(0.08, 0.2, 6, 10), fur, [sx * 0.05, -0.15, 0.02]).rotation.z = sx * 0.3;
    arms.push(piv);
    part(body, S(0.12), fur, [sx * 0.2, 0.08, 0.05], [1.1, 0.6, 1.3]);
  }
  // mochila gigante con cosas
  const bag = part(body, new THREE.BoxGeometry(0.75, 0.85, 0.42), bagM, [0, 0.82, -0.48]); bag.rotation.x = 0.08;
  part(body, new THREE.CylinderGeometry(0.16, 0.16, 0.9, 16), toon('#d65a4a'), [0, 1.36, -0.48], [1, 1, 1]).rotation.z = Math.PI / 2;
  part(body, S(0.13), toon('#ffd36a'), [0.28, 1.32, -0.3], [1, 1, 1]);
  part(body, new THREE.CylinderGeometry(0.09, 0.11, 0.22, 12), toon('#6ab0d8'), [-0.3, 1.33, -0.32]);
  for (const sx of [-1, 1]) { const st = part(body, new THREE.BoxGeometry(0.06, 0.6, 0.04), strap, [sx * 0.24, 0.82, 0.38], [1, 1, 1], false); st.rotation.x = -0.2; }
  // farolillo en un palito
  const stick = new THREE.Group(); stick.position.set(0.48, 0.55, 0.15); body.add(stick);
  part(stick, new THREE.CylinderGeometry(0.02, 0.02, 1.2, 6), strap, [0, 0.4, 0], [1, 1, 1], false);
  const lamp = part(stick, S(0.1), new THREE.MeshStandardMaterial({ color: '#ffe0a0', emissive: '#ffb050', emissiveIntensity: 2.2 }), [0.12, 0.92, 0], [1, 1.2, 1], false);
  root.userData = { body, head, arms, lamp };
  return root;
}
function signTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 160; const x = c.getContext('2d');
  x.fillStyle = '#7a4f2e'; x.fillRect(0, 0, 512, 160); x.strokeStyle = '#4a2e18'; x.lineWidth = 14; x.strokeRect(7, 7, 498, 146);
  x.font = 'bold 66px sans-serif'; x.textAlign = 'center'; x.fillStyle = '#ffe9b0'; x.fillText('Tienda de Tito', 256, 98);
  x.font = '30px sans-serif'; x.fillStyle = '#ffd36a'; x.fillText('◆ amuletos · comida · mejoras ◆', 256, 138);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class Shop {
  constructor(game) {
    this.game = game; this.isOpen = false; this.tab = 'amuletos'; this.near = false; this.t = 0;
    this.buff = { speed: 0, regen: 0 }; this.eatCd = 0;
    this.buildStall(); this.buildUI();
  }
  get save() { const s = this.game.save; s.inv = s.inv || {}; s.gear = s.gear || { amulet: 0, ext: {} }; s.gear.ext = s.gear.ext || {}; return s; }
  lvl(k) { return this.save.gear.ext[k] || 0; }
  // multiplicadores que usa el resto del juego
  get dmgMul() { return 1 + this.lvl('dmg') * 0.15; }
  get capMul() { return 1 + this.lvl('cap') * 0.15; }
  get chargeMul() { return 1 - this.lvl('chg') * 0.12; }
  get capRange() { return 19 + this.lvl('rng') * 3; }
  get speedMul() { return this.buff.speed > 0 ? 1.25 : 1; }

  // ---------------- el puesto en el campamento ----------------
  buildStall() {
    const g = this.game, cp = PLACES.camp;
    const G = new THREE.Group(); const sx = cp.x - 6.8, sz = cp.z - 2.2; G.position.set(sx, height(sx, sz), sz); G.rotation.y = 1.15; g.scene.add(G);
    this.stallPos = new THREE.Vector3(sx, height(sx, sz), sz);
    const wood = new THREE.MeshStandardMaterial({ color: '#a8754e', roughness: 0.9 }), woodD = new THREE.MeshStandardMaterial({ color: '#6e4a30', roughness: 0.9 });
    const box = (w, h, d, x, y, z, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; G.add(b); return b; };
    box(2.8, 0.12, 0.9, 0, 0.95, 0.4, wood); box(2.7, 0.9, 0.8, 0, 0.45, 0.4, woodD);
    for (const x of [-1.35, 1.35]) { box(0.12, 2.6, 0.12, x, 1.3, 0.85, woodD); box(0.12, 2.6, 0.12, x, 1.3, -0.4, woodD); }
    // toldo de rayas
    const c = document.createElement('canvas'); c.width = 256; c.height = 32; const x = c.getContext('2d');
    for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#fff4dc' : '#2fa39a'; x.fillRect(i * 32, 0, 32, 32); }
    const tt = new THREE.CanvasTexture(c); tt.colorSpace = THREE.SRGBColorSpace;
    const aw = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 1.6), new THREE.MeshStandardMaterial({ map: tt, side: THREE.DoubleSide, roughness: 0.9 }));
    aw.position.set(0, 2.55, 0.3); aw.rotation.x = -Math.PI / 2 + 0.35; aw.castShadow = true; G.add(aw);
    const fr = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 0.28), aw.material); fr.position.set(0, 2.15, 1.05); G.add(fr);
    // cartel
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.6), new THREE.MeshStandardMaterial({ map: signTexture(), roughness: 0.8 })); sign.position.set(0, 2.62, 1.12); sign.rotation.x = -0.15; G.add(sign);
    // mercancía: frutas, frascos y cajas
    const fruitM = [toon('#ff5a6a'), toon('#ffd36a'), toon('#ff9a3a'), toon('#a8e070')];
    for (let i = 0; i < 14; i++) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), fruitM[i % 4]); f.position.set(-1.1 + (i % 7) * 0.13, 1.08 + Math.floor(i / 7) * 0.09, 0.15 + Math.floor(i / 7) * 0.12); G.add(f); }
    const jarM = new THREE.MeshStandardMaterial({ color: '#bfe6ff', transparent: true, opacity: 0.7, roughness: 0.2 });
    for (let i = 0; i < 3; i++) { const j = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.26, 12), jarM); j.position.set(0.35 + i * 0.28, 1.14, 0.3); G.add(j); const h = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), toon(['#ffb02a', '#ff7ab0', '#8a6ad8'][i])); h.position.copy(j.position).setY(1.1); G.add(h); }
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), new THREE.MeshStandardMaterial({ color: '#7fe8ff', emissive: '#3ad0ff', emissiveIntensity: 1.6 })); gem.position.set(1.15, 1.25, 0.4); G.add(gem); this.gem = gem;
    box(0.5, 0.5, 0.5, 1.75, 0.25, 0.6, wood).rotation.y = 0.3; box(0.4, 0.4, 0.4, 1.7, 0.7, 0.55, woodD).rotation.y = -0.2;
    g.world.addCollider?.(sx, sz, 1.7);
    // Tito detrás del mostrador
    this.tito = buildTito(); this.tito.position.set(0, 0, -0.55); this.tito.scale.setScalar(1.05); G.add(this.tito);
    this.stall = G;
    const light = new THREE.PointLight('#ffc070', 4, 9, 1.8); light.position.set(0.5, 2, 1); G.add(light); this.light = light;
  }

  // ---------------- interfaz ----------------
  buildUI() {
    const p = document.createElement('div'); p.id = 'shop'; p.className = 'panel hidden shop';
    p.innerHTML = `<header><h2 id="shopTitle">Tienda de Tito</h2><span class="crys">◆ <b id="shopCrys">0</b></span><button class="x" id="shopClose">Cerrar (Esc)</button></header>
      <div class="tabs" id="shopTabs"></div><div id="shopSay" class="shopsay"></div><div id="shopBody" class="shopgrid"></div>`;
    document.body.appendChild(p);
    $('shopClose').onclick = () => this.close();
    p.addEventListener('click', (e) => {
      const b = e.target.closest('[data-act]'); if (!b) return;
      const [act, id] = b.dataset.act.split(':');
      if (act === 'tab') { this.tab = id; this.render(); return; }
      if (act === 'amulet') this.buyAmulet();
      if (act === 'food') this.buyFood(id, e.shiftKey ? 5 : 1);
      if (act === 'up') this.buyUpgrade(id);
      if (act === 'eat') this.eat(id);
    });
    const chip = document.createElement('div'); chip.id = 'foodchip'; chip.className = 'foodchip'; document.querySelector('#hud .tl')?.appendChild(chip); this.chip = chip;
  }
  open(bagOnly = false) {
    const g = this.game; if (this.isOpen || g.cinematic) return;
    this.isOpen = true; this.bagOnly = bagOnly; if (bagOnly) this.tab = 'mochila'; else if (this.tab === 'mochila') this.tab = 'amuletos';
    g.uiOpen = true; document.exitPointerLock?.(); $('shop').classList.remove('hidden');
    this.sayLine = bagOnly ? '' : ['¡Hola, explorador! Pasa, pasa… todo fresquito 🍓', '¿Buscas algo para tus espíritus? 💫', 'Los cristales ◆ los sueltan los monstruos y los cofres.', 'Con un buen amuleto te siguen más amigos ✨'][Math.floor(Math.random() * 4)];
    if (!bagOnly) { g.audio.tone(660, 0.12, 'triangle', 0.06, 200); g.audio.tone(990, 0.14, 'triangle', 0.05, 0, 0.1); }
    this.render();
  }
  close() { if (!this.isOpen) return; this.isOpen = false; this.game.uiOpen = false; $('shop').classList.add('hidden'); this.game.writeSave?.(); }
  render() {
    const g = this.game, S = this.save;
    $('shopTitle').textContent = this.bagOnly ? 'Mochila' : 'Tienda de Tito';
    $('shopCrys').textContent = S.crystals;
    const tabs = this.bagOnly ? [['mochila', '🎒 Mochila']] : [['amuletos', '🔮 Amuletos'], ['comida', '🍰 Comida'], ['extractor', '✨ Extractor'], ['mochila', '🎒 Mochila']];
    $('shopTabs').innerHTML = tabs.map(([k, n]) => `<button data-act="tab:${k}" class="${this.tab === k ? 'on' : ''}">${n}</button>`).join('');
    $('shopSay').innerHTML = this.sayLine ? `<span class="tito">🦝</span> ${this.sayLine}` : '';
    let h = '';
    const card = (icon, name, desc, btn, cls = '') => `<div class="item ${cls}"><div class="ic">${icon}</div><div class="tx"><b>${name}</b><small>${desc}</small></div>${btn}</div>`;
    const buy = (act, price, ok = true, label = 'Comprar') => `<button class="buy" data-act="${act}" ${S.crystals >= price && ok ? '' : 'disabled'}>${label} <span>◆ ${price}</span></button>`;
    if (this.tab === 'amuletos') {
      const cur = S.gear.amulet || 0;
      for (let t = 1; t < AMULETS.length; t++) {
        const A = AMULETS[t];
        const btn = t <= cur ? '<span class="own">✔ Tienes</span>' : t === cur + 1 ? buy('amulet', A.price) : '<span class="lock">🔒 Antes el anterior</span>';
        h += card(A.icon, A.name, A.desc, btn, t <= cur ? 'owned' : '');
      }
      h += `<p class="note">Ahora te pueden seguir <b>${g.maxParty}</b> espíritus. Los poderes de los nuevos espíritus se usan con las teclas <b>4 5 6 7</b>.</p>`;
    } else if (this.tab === 'comida') {
      for (const [id, F] of Object.entries(FOODS)) h += card(F.icon, `${F.name} <em>×${S.inv[id] || 0}</em>`, F.desc, buy('food:' + id, F.price));
      h += '<p class="note">Consejo: <b>Shift + clic</b> compra 5 de golpe. Come desde la <b>Mochila (I)</b> o pulsa <b>V</b> para comer algo que cure.</p>';
    } else if (this.tab === 'extractor') {
      for (const [id, U] of Object.entries(UPGRADES)) {
        const l = this.lvl(id), max = l >= U.max;
        const pips = '<span class="pips">' + Array.from({ length: U.max }, (_, i) => `<i class="${i < l ? 'on' : ''}"></i>`).join('') + '</span>';
        h += card(U.icon, `${U.name} ${pips}`, l ? U.desc(l) + (max ? ' · <b>¡máximo!</b>' : ` → siguiente: ${U.desc(l + 1)}`) : U.desc(1), max ? '<span class="own">★ Máximo</span>' : buy('up:' + id, U.prices[l], true, 'Mejorar'));
      }
    } else {
      const items = Object.entries(FOODS).filter(([id]) => (S.inv[id] || 0) > 0);
      if (!items.length) h += '<p class="note">Tu mochila está vacía. Compra comida a Tito o derrota monstruos: a veces sueltan bayas y bollos.</p>';
      for (const [id, F] of items) h += card(F.icon, `${F.name} <em>×${S.inv[id]}</em>`, F.desc, `<button class="buy eat" data-act="eat:${id}">Comer</button>`);
      const A = AMULETS[S.gear.amulet || 0];
      const ups = Object.entries(UPGRADES).map(([id, U]) => `${U.icon} ${U.name} <b>${this.lvl(id)}/${U.max}</b>`).join(' · ');
      h += `<div class="gear"><b>Equipo</b><span>${A ? `${A.icon} ${A.name}` : 'Sin amuleto'} · ${g.maxParty} espíritus</span><span>Extractor: ${ups}</span></div>`;
    }
    $('shopBody').innerHTML = h;
  }
  pay(price) {
    const S = this.save; if (S.crystals < price) { this.game.audio.fail(); this.sayLine = '¡Uy! Te faltan cristales ◆'; this.render(); return false; }
    S.crystals -= price; this.game.story?.emit('buy'); this.game.audio.tone(1320, 0.1, 'sine', 0.06, 0); this.game.audio.tone(1760, 0.16, 'sine', 0.05, 0, 0.08); return true;
  }
  buyAmulet() {
    const S = this.save, t = (S.gear.amulet || 0) + 1, A = AMULETS[t]; if (!A || !this.pay(A.price)) return;
    S.gear.amulet = t; this.applyGear();
    const g = this.game; g.audio.chest(); g.player && g.particles.burst(g.player.pos.clone().add(new THREE.Vector3(0, 1.4, 0)), 40, { color: new THREE.Color('#bfe6ff'), size: 0.5, spread: 0.4, vel: [0, 3, 0], velRand: 3, life: 1 });
    g.ui.toast(`${A.icon} <b>${A.name}</b> · ¡Ahora te pueden seguir <b>${A.slots}</b> espíritus!`, true);
    this.sayLine = '¡Te queda precioso! Mira cómo brilla ✨'; this.render(); g.writeSave?.();
  }
  buyFood(id, n = 1) {
    const F = FOODS[id]; n = Math.max(1, Math.min(n, Math.floor(this.save.crystals / F.price)));
    if (!this.pay(F.price * n)) return;
    this.save.inv[id] = (this.save.inv[id] || 0) + n; this.sayLine = n > 1 ? `¡${n} ${F.name.toLowerCase()}! Buen apetito 😋` : `¡Una ${F.name.toLowerCase()}! Recién hecha 😋`; this.render();
  }
  buyUpgrade(id) {
    const U = UPGRADES[id], l = this.lvl(id); if (l >= U.max || !this.pay(U.prices[l])) return;
    this.save.gear.ext[id] = l + 1; this.applyGear();
    const g = this.game; g.audio.levelUp(); g.player && g.particles.burst(g.player.tip(), 30, { color: new THREE.Color('#7ff0ff'), size: 0.45, spread: 0.2, vel: [0, 2, 0], velRand: 3, life: 0.7 });
    g.ui.toast(`${U.icon} <b>${U.name}</b> nivel ${l + 1} · ${U.desc(l + 1)}`);
    this.sayLine = 'Listo, ¡tu extractor quedó como nuevo! 🔧'; this.render(); g.writeSave?.();
  }
  // aplica amuleto y mejoras (también al cargar la partida)
  applyGear() {
    const g = this.game, S = this.save;
    g.maxParty = SLOTS[S.gear.amulet || 0] || 3;
    const pl = g.player;
    if (pl?.model) {
      setAmulet(pl.model, S.gear.amulet || 0);
      const tot = Object.values(S.gear.ext).reduce((a, b) => a + b, 0);
      if (pl.crystal) pl.crystal.scale.setScalar(1 + tot * 0.05);
      pl.glowBonus = tot * 0.15;
    }
    g.ui.renderParty();
  }

  // ---------------- comer ----------------
  eat(id, quiet = false) {
    const g = this.game, pl = g.player, S = this.save, F = FOODS[id];
    if (!F || !(S.inv[id] > 0) || !pl || pl.dead || g.cinematic || this.eatCd > 0) return false;
    if (F.heal && !F.regen && pl.hp >= pl.maxHp) { if (!quiet) g.ui.toast('Ya tienes la vida llena 💚'); return false; }
    S.inv[id]--; this.eatCd = 0.8; g.story?.emit('eat');
    if (F.heal) { const h = Math.min(pl.maxHp - pl.hp, F.heal); pl.hp += h; if (h > 0) g.fx.number(pl.pos.clone().setY(pl.pos.y + 0.6), h, 'heal'); }
    if (F.regen) this.buff.regen = F.regen;
    if (F.speed) this.buff.speed = F.speed;
    if (F.xp) for (const s of g.party) g.gainXp(s, F.xp);
    if (F.friend) { for (const s of g.party) { s.friend += F.friend; s.say?.('heart', 1.6); } g.ui.renderParty(); }
    if (!pl.swimming && !pl.dancing) pl.oneshot('Consume', 0.5);
    g.audio.noise(0.12, 0.12, 900); g.audio.noise(0.12, 0.1, 700, 0.16); g.audio.tone(880, 0.2, 'sine', 0.04, 300, 0.3);
    g.particles.burst(pl.pos.clone().add(new THREE.Vector3(0, 1.6, 0)), 14, { color: new THREE.Color(F.heal ? '#7dffb0' : F.speed ? '#bfe6ff' : '#ffd36a'), size: 0.35, spread: 0.3, vel: [0, 2, 0], velRand: 2, life: 0.6 });
    if (!quiet) g.ui.toast(`${F.icon} Comiste <b>${F.name}</b>`);
    if (this.isOpen) this.render();
    return true;
  }
  quickEat() {
    const g = this.game, pl = g.player; if (!pl) return;
    const miss = pl.maxHp - pl.hp, inv = this.save.inv;
    if (miss <= 0) { g.ui.toast('Ya tienes la vida llena 💚'); return; }
    const order = miss >= 60 ? ['bollo', 'pastel', 'baya'] : miss >= 28 ? ['baya', 'bollo', 'pastel'] : ['baya', 'bollo', 'pastel'];
    const id = order.find(k => inv[k] > 0);
    if (!id) { g.ui.toast('No tienes comida que cure 🍓 · Cómprala a <b>Tito</b> en el campamento'); g.audio.fail(); return; }
    this.eat(id);
  }
  // botín de los monstruos
  drop(e) {
    const g = this.game, S = this.save, got = [];
    const add = (id, n = 1) => { S.inv[id] = (S.inv[id] || 0) + n; got.push(`${FOODS[id].icon}${n > 1 ? '×' + n : ''}`); };
    if (e.k.elite) { add('pastel'); add('bollo', 2); }
    else { const r = Math.random(); if (r < 0.05) add('bollo'); else if (r < 0.19) add('baya'); else if (r < 0.21) add('galleta'); }
    if (got.length) {
      g.fx.number(e.pos.clone().setY(e.pos.y + 1.4), got.join(' '), 'loot');
      g.audio.tone(1175, 0.1, 'triangle', 0.05, 200, 0.15);
    }
  }

  buffHtml() {
    let h = '';
    if (this.buff.speed > 0) h += `<div class="buff blue">🍵 Velocidad <b>${Math.ceil(this.buff.speed)} s</b></div>`;
    if (this.buff.regen > 0) h += `<div class="buff yel">🍰 Regeneración <b>${Math.ceil(this.buff.regen)} s</b></div>`;
    return h;
  }

  update(dt) {
    const g = this.game, pl = g.player; this.t += dt; this.eatCd = Math.max(0, this.eatCd - dt);
    // Tito: respira, parpadea y saluda cuando te acercas
    const T = this.tito.userData, d = pl ? pl.pos.distanceTo(this.stallPos) : 99;
    this.near = !!pl && d < 4.2 && !g.commands?.gardenOn;
    T.body.position.y = Math.abs(Math.sin(this.t * 2)) * 0.03; T.body.scale.y = 1 + Math.sin(this.t * 2) * 0.015;
    const wave = d < 7 ? Math.sin(this.t * 9) * 0.5 : 0;
    T.arms[0].rotation.z = d < 7 ? -2.4 + wave : -0.1 + Math.sin(this.t * 1.5) * 0.05; T.arms[1].rotation.z = 0.1;
    if (pl) { const lp = this.tito.worldToLocal(pl.pos.clone().setY(pl.pos.y + 1)); T.head.rotation.y = THREE.MathUtils.clamp(Math.atan2(lp.x, lp.z), -0.8, 0.8) * (d < 12 ? 1 : 0); }
    T.head.rotation.z = Math.sin(this.t * 1.1) * 0.06;
    T.lamp.material.emissiveIntensity = 1.8 + Math.sin(this.t * 5) * 0.3 + g.world.night * 2;
    this.light.intensity = 2 + g.world.night * 10;
    this.gem.rotation.y += dt * 1.5; this.gem.position.y = 1.25 + Math.sin(this.t * 2) * 0.05;
    // efectos de la comida
    if (pl) {
      if (this.buff.speed > 0) { this.buff.speed -= dt; if (pl.speedNow > 1 && Math.random() < dt * 12) g.particles.emit(pl.pos.clone().add(new THREE.Vector3(0, 0.3, 0)), { color: new THREE.Color('#bfe6ff'), size: 0.3, spread: 0.3, vel: [0, 0.5, 0], life: 0.4 }); }
      if (this.buff.regen > 0) { this.buff.regen -= dt; if (!pl.dead) pl.hp = Math.min(pl.maxHp, pl.hp + dt * 6); }
    }
    // chip de comida en el HUD
    this.chipT = (this.chipT || 0) - dt;
    if (this.chipT <= 0 && this.chip) {
      this.chipT = 0.3; const inv = this.save.inv, n = (inv.baya || 0) + (inv.bollo || 0) + (inv.pastel || 0);
      const html = `<span class="key">V</span> 🍓 <b>${n}</b> <small>· I mochila</small>`;
      if (html !== this.chipHtml) { this.chip.innerHTML = html; this.chipHtml = html; }
    }
  }
}
