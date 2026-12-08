// Interfaz: HUD, mensajes, enciclopedia, cinemáticas (barras y títulos).
import * as THREE from 'three';
import { SPECIES, TYPES, RARITY, buildSpiritModel, evoNeeds, xpNeed, MAX_LEVEL, speciesStageName } from './spirits.js';
import { POWERS } from './powers.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export class UI {
  constructor(game) {
    this.game = game; this.thumbs = {}; this.codexTab = 'species';
    document.querySelectorAll('#codex .tabs button').forEach(b => b.onclick = () => { this.codexTab = b.dataset.tab; this.renderCodex(); });
    $('codexClose').onclick = () => this.toggleCodex(false);
  }

  // Miniaturas 3D de cada especie (se generan una vez)
  makeThumbs() {
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.setSize(200, 160); r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping;
    const s = new THREE.Scene();
    s.add(new THREE.HemisphereLight(0xffffff, 0x445566, 2.2));
    const d = new THREE.DirectionalLight(0xffffff, 2.2); d.position.set(2, 4, 5); s.add(d);
    const cam = new THREE.PerspectiveCamera(30, 200 / 160, 0.1, 50);
    this.thumbR = { r, s, cam };
    for (const id of Object.keys(SPECIES)) for (const shiny of [false, true]) this.renderThumb(id, 0, shiny);
  }
  renderThumb(id, stage, shiny) {
    const key = id + (stage ? '#' + stage : '') + (shiny ? '*' : '');
    if (this.thumbs[key]) return this.thumbs[key];
    if (!this.thumbR) return '';
    const { r, s, cam } = this.thumbR;
    const m = buildSpiritModel(SPECIES[id], stage, shiny); m.userData.aura.visible = false; m.userData.ring.visible = false;
    m.scale.setScalar(1); m.rotation.y = 0.5; s.add(m);
    const box = new THREE.Box3().setFromObject(m), c = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3()).length();
    cam.position.set(c.x + sz * 0.3, c.y + sz * 0.22, c.z + sz * 1.2); cam.lookAt(c);
    r.render(s, cam);
    this.thumbs[key] = r.domElement.toDataURL();
    s.remove(m);
    return this.thumbs[key];
  }
  thumb(sp) { return this.renderThumb(sp.speciesId, sp.stage || 0, sp.shiny); }
  flash() { const f = $('flash'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); }

  show(id, on = true) { $(id).classList.toggle('hidden', !on); }

  toast(html, big = false) {
    const t = document.createElement('div'); t.className = 'toast' + (big ? ' big' : ''); t.innerHTML = html;
    $('toasts').appendChild(t);
    setTimeout(() => { t.style.transition = 'opacity .5s'; t.style.opacity = 0; setTimeout(() => t.remove(), 500); }, big ? 4500 : 3200);
    while ($('toasts').children.length > 5) $('toasts').firstChild.remove();
  }

  flashDamage() { const d = $('dmg'); d.classList.add('on'); setTimeout(() => d.classList.remove('on'), 60); }

  update() {
    const g = this.game, p = g.player;
    $('hpbar').style.width = (p.hp / p.maxHp * 100) + '%';
    $('hptxt').textContent = `${Math.ceil(p.hp)} / ${p.maxHp}`;
    $('clock').textContent = g.world.clockText;
    $('sunmoon').className = g.world.night > 0.5 ? 'moon' : 'sun';
    if (g.weather) { const w = g.weather.info; $('wx').textContent = w.icon; $('wx').title = w.name; }
    $('crystals').textContent = g.save.crystals;
    this.updatePowers();
  }

  renderParty() {
    const g = this.game, el = $('party');
    let h = '';
    for (let i = 0; i < g.maxParty; i++) {
      const s = g.party[i];
      if (!s) { h += `<div class="slot empty">Espacio libre</div>`; continue; }
      const T = TYPES[s.sp.type], P = POWERS[s.sp.type];
      h += `<div class="slot" data-i="${i}"><span class="key">${i + 1}</span><span class="dot" style="background:${T.color}55;border:2px solid ${RARITY[s.sp.rarity].color}"><img src="${this.thumb(s)}" alt="" style="width:40px;height:32px;object-fit:contain"><i class="cd"></i><em class="cdt"></em></span>
        <span class="info"><b>${esc(s.name)}${s.shiny ? ' ✦' : ''}</b><small>Nv ${s.level} · ${P.icon} ${P.name}</small>
        <span class="xp"><i style="width:${s.level >= MAX_LEVEL ? 100 : Math.min(100, s.xp / xpNeed(s.level) * 100)}%"></i></span><span class="hearts">${'♥'.repeat(s.hearts)}<em>${'♥'.repeat(5 - s.hearts)}</em>${g.canEvolve(s) ? '<span class="evo">▲</span>' : ''}</span></span></div>`;
    }
    el.innerHTML = h; el.classList.toggle('many', g.maxParty > 4); el.classList.toggle('lots', g.maxParty > 5);
    this.updatePowers();
  }
  updatePowers() {
    const g = this.game; if (!g.powers) return;
    document.querySelectorAll('#party .slot[data-i]').forEach(el => {
      const s = g.party[+el.dataset.i]; if (!s) return;
      const k = (s.skillCd || 0) / g.powers.cdMax(s);
      el.querySelector('.cd').style.background = k > 0 ? `conic-gradient(rgba(10,14,30,.72) ${k * 360}deg, transparent 0)` : 'none';
      el.querySelector('.cdt').textContent = k > 0 ? Math.ceil(s.skillCd) : '';
      el.classList.toggle('ready', !(k > 0));
    });
    const av = g.powers.available(), c = $('combochip');
    if (!av) c.classList.add('hidden');
    else {
      c.classList.remove('hidden');
      const cd = g.powers.comboCd;
      c.classList.toggle('ready', cd <= 0);
      c.innerHTML = `<span class="key">R</span> <b>${esc(av.combo.name)}</b> <small>${esc(av.a.sp.name)} + ${esc(av.b.sp.name)}</small>${cd > 0 ? `<em>${Math.ceil(cd)}s</em>` : ''}`;
      c.style.setProperty('--c1', av.combo.colors[0]); c.style.setProperty('--c2', av.combo.colors[1]);
    }
  }
  setCharge(k) {
    const r = $('charge'); if (!r) return;
    if (k <= 0) { if (!r.classList.contains('hidden')) r.classList.add('hidden'); return; }
    r.classList.remove('hidden'); r.classList.toggle('full', k > 0.95);
    $('chargearc').style.strokeDashoffset = String(176 * (1 - k));
  }

  setCapture(screen, progress, name) {
    const r = $('capring');
    if (!screen) { r.classList.add('hidden'); return; }
    r.classList.remove('hidden'); r.style.left = screen.x + 'px'; r.style.top = screen.y + 'px';
    $('caparc').style.strokeDashoffset = String(264 * (1 - progress));
    $('capname').textContent = name;
  }

  prompt(html) { const p = $('prompt'); if (!html) p.classList.add('hidden'); else { p.classList.remove('hidden'); p.innerHTML = html; } }

  toggleCodex(force) {
    const open = force ?? $('codex').classList.contains('hidden');
    this.show('codex', open); this.game.uiOpen = open;
    if (open) { document.exitPointerLock?.(); this.renderCodex(); }
  }

  renderCodex() {
    const g = this.game, S = g.save;
    document.querySelectorAll('#codex .tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === this.codexTab));
    const ids = Object.keys(SPECIES);
    $('codexCount').textContent = `${ids.filter(i => S.caught[i]).length} / ${ids.length} capturados`;
    let h = '';
    if (this.codexTab === 'species') {
      for (const id of ids) {
        const sp = SPECIES[id], T = TYPES[sp.type], R = RARITY[sp.rarity], seen = S.seen[id], got = S.caught[id];
        if (!seen) { h += `<div class="entry unknown"><div class="pic">?</div><b>???</b><div class="r" style="color:${R.color}">${R.name}</div><p>Aún no descubierto.</p></div>`; continue; }
        h += `<div class="entry"><div class="pic" style="background:radial-gradient(circle,${T.color}55,transparent 70%)"><img src="${this.thumbs[id]}" alt="${esc(sp.name)}" style="max-height:110px"></div>
          <b>${esc(sp.name)}</b> <span class="r" style="color:${R.color}">${R.name}</span>
          <div class="r" style="color:${T.color}">${T.name}</div><p>${esc(sp.desc)}</p><p>${got ? `Capturados: ${got}${S.ess?.[id] ? ` · Esencias: ${S.ess[id]}` : ''}` : 'Visto, sin capturar'}</p></div>`;
      }
    } else {
      const all = [...g.party.map(s => ({ s, inParty: true })), ...g.reserve.map(s => ({ s, inParty: false }))];
      if (!all.length) h = '<p>Todavía no tienes espíritus. Acércate a uno, apúntale y mantén <b>E</b>.</p>';
      for (const { s, inParty } of all) {
        const T = TYPES[s.sp.type], R = RARITY[s.sp.rarity];
        const nx = evoNeeds(s.sp, s.stage), ess = S.ess?.[s.speciesId] || 0, ok = (c) => c ? '<i class="ok">✓</i>' : '<i class="no">✗</i>';
        const evo = nx ? `<div class="req"><b>Evolución → ${esc(speciesStageName(s.speciesId, s.stage + 1))}</b>
            ${ok(s.level >= nx.level)} Nivel ${nx.level} &nbsp; ${ok(s.hearts >= nx.hearts)} ${'♥'.repeat(nx.hearts)} &nbsp; ${ok(ess >= nx.ess)} Esencias ${ess}/${nx.ess}</div>
            <button class="evobtn" data-id="${esc(s.id)}" ${g.canEvolve(s) ? '' : 'disabled'}>✦ Evolucionar</button>` : '<div class="req"><b>Etapa final</b> · ¡máximo poder!</div>';
        h += `<div class="entry${g.canEvolve(s) ? ' canevo' : ''}"><div class="pic" style="background:radial-gradient(circle,${T.color}55,transparent 70%)"><img src="${this.thumb(s)}" alt="" style="max-height:110px"><span class="stage">${['I', 'II', 'III'][s.stage]}</span></div>
          <b>${esc(s.name)}${s.shiny ? ' ✦ brillante' : ''}</b> <span class="r" style="color:${R.color}">${R.name}</span>
          <p>Nivel ${s.level}${s.level >= MAX_LEVEL ? ' (máx.)' : ''} · Poder <b>${s.power}</b></p>
          <div class="xpbar"><i style="width:${s.level >= MAX_LEVEL ? 100 : Math.min(100, s.xp / xpNeed(s.level) * 100)}%"></i><span>${s.level >= MAX_LEVEL ? 'MAX' : `${Math.floor(s.xp)} / ${xpNeed(s.level)} XP`}</span></div>
          <p class="hearts big">${'♥'.repeat(s.hearts)}<em>${'♥'.repeat(5 - s.hearts)}</em> <small>amistad</small></p>
          ${evo}
          <button class="act" data-id="${esc(s.id)}">${inParty ? 'Guardar en la reserva' : 'Llevar conmigo'}</button></div>`;
      }
    }
    $('codexBody').innerHTML = h;
    $('codexBody').querySelectorAll('.act').forEach(b => b.onclick = () => { g.swapSpirit(b.dataset.id); this.renderCodex(); });
    $('codexBody').querySelectorAll('.evobtn').forEach(b => b.onclick = () => { const sp = [...g.party, ...g.reserve].find(x => x.id === b.dataset.id); if (sp) g.evolve(sp); });
  }

  letterbox(on) { $('letter').classList.toggle('on', on); this.show('hud', !on && this.game.playing); }
  cineText(title, sub) {
    const c = $('cine');
    if (!title) { c.classList.remove('on'); return; }
    $('cineTitle').textContent = title; $('cineSub').textContent = sub || ''; c.classList.add('on');
  }
}
