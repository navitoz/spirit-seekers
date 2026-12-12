// Ajustes del jugador: controles (sensibilidad, teclas), gráficos y sonido. Se guardan en este navegador.
const KEY = 'spiritseekers.settings.v1';

export const ACTIONS = [
  ['forward', 'Avanzar', 'KeyW'], ['back', 'Retroceder', 'KeyS'], ['left', 'Izquierda', 'KeyA'], ['right', 'Derecha', 'KeyD'],
  ['run', 'Correr', 'ShiftLeft'], ['jump', 'Saltar', 'Space'], ['dodge', 'Esquivar', 'KeyQ'], ['capture', 'Capturar (mantener)', 'KeyE'],
  ['interact', 'Cofre / Hablar / Acariciar', 'KeyF'], ['combo', 'Combo', 'KeyR'],
  ['dance', 'Bailar', 'KeyB'], ['chat', 'Chat de comandos', 'KeyT'],
  ['p1', 'Poder 1', 'Digit1'], ['p2', 'Poder 2', 'Digit2'], ['p3', 'Poder 3', 'Digit3'], ['p4', 'Poder 4', 'Digit4'], ['p5', 'Poder 5', 'Digit5'], ['p6', 'Poder 6', 'Digit6'], ['p7', 'Poder 7', 'Digit7'],
  ['eat', 'Comer (curar)', 'KeyV'], ['bag', 'Mochila', 'KeyI'], ['map', 'Mapa', 'KeyM'], ['hint', 'Mostrar ayuda', 'KeyH'],
];

export const QUALITIES = {
  baja:  { name: 'Baja',  ratio: 0.85, shadows: 0,    bloom: true,  rays: false },
  media: { name: 'Media', ratio: 1,    shadows: 1024, bloom: true,  rays: false },
  alta:  { name: 'Alta',  ratio: 1.5,  shadows: 2048, bloom: true,  rays: true },
  ultra: { name: 'Ultra', ratio: 2,    shadows: 4096, bloom: true,  rays: true },
};

const DEFAULTS = {
  sens: 1, invertY: false, fov: 58, quality: 'alta', style: 'plastilina', perf: false, showFps: false, rays: true, weather: true, shake: true, numbers: true, hint: true,
  vol: 0.8, music: 0.6, sfx: 1, keys: Object.fromEntries(ACTIONS.map(a => [a[0], a[2]])),
};

export function loadSettings() {
  const s = structuredClone(DEFAULTS);
  try { const o = JSON.parse(localStorage.getItem(KEY)); if (o) { Object.assign(s, o, { keys: { ...s.keys, ...(o.keys || {}) } }); } } catch (e) { /* sin ajustes */ }
  if (!QUALITIES[s.quality]) s.quality = 'alta';
  return s;
}
export function saveSettings(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* sin almacenamiento */ } }

export function keyLabel(code) {
  if (!code) return '—';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  return ({ Space: 'Espacio', ShiftLeft: 'Shift izq.', ShiftRight: 'Shift der.', ControlLeft: 'Ctrl izq.', ControlRight: 'Ctrl der.', AltLeft: 'Alt', Tab: 'Tab', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', CapsLock: 'Bloq Mayús', Backquote: 'º', Enter: 'Intro' })[code] || code;
}

const $ = (id) => document.getElementById(id);

// Panel de ajustes
export class SettingsPanel {
  constructor(game) {
    this.game = game; this.tab = 'controles'; this.waiting = null;
    $('setClose').onclick = () => this.open(false);
    document.querySelectorAll('#settings .tabs button').forEach(b => b.onclick = () => { this.tab = b.dataset.tab; this.render(); });
    addEventListener('keydown', (e) => {
      if (!this.waiting) return;
      e.preventDefault(); e.stopImmediatePropagation();
      if (e.code !== 'Escape' && e.code !== 'Tab' && e.code !== 'KeyP') {
        const S = this.game.settings;
        for (const k in S.keys) if (S.keys[k] === e.code) S.keys[k] = S.keys[this.waiting];  // intercambia si ya estaba usada
        S.keys[this.waiting] = e.code;
        this.commit();
      }
      this.waiting = null; this.render();
    }, true);
  }
  open(on = true) {
    $('settings').classList.toggle('hidden', !on);
    this.isOpen = on; this.waiting = null;
    if (on) this.render();
  }
  commit() { saveSettings(this.game.settings); this.game.applySettings(); }
  render() {
    const S = this.game.settings;
    document.querySelectorAll('#settings .tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === this.tab));
    const range = (id, label, min, max, step, val, fmt) => `<label class="row"><span>${label}</span><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${val}"><output>${fmt(val)}</output></label>`;
    const check = (id, label, val, sub = '') => `<label class="row"><span>${label}${sub ? `<small>${sub}</small>` : ''}</span><input type="checkbox" id="${id}" ${val ? 'checked' : ''}><i class="tog"></i></label>`;
    let h = '';
    if (this.tab === 'controles') {
      h += range('sSens', 'Sensibilidad del ratón', 0.2, 3, 0.05, S.sens, v => (+v).toFixed(2) + '×');
      h += check('sInv', 'Invertir eje vertical', S.invertY);
      h += range('sFov', 'Campo de visión', 45, 95, 1, S.fov, v => v + '°');
      h += '<h3>Teclas <small>(haz clic y pulsa la nueva tecla)</small></h3><div class="keys">';
      for (const [id, label] of ACTIONS) h += `<div class="krow"><span>${label}</span><button class="kbtn${this.waiting === id ? ' wait' : ''}" data-k="${id}">${this.waiting === id ? 'Pulsa una tecla…' : keyLabel(S.keys[id])}</button></div>`;
      h += '</div><p class="note">Fijas: ratón para mirar y disparar · clic derecho capturar · Tab enciclopedia · P / Esc pausa · rueda acercar la cámara.</p>';
      h += '<button class="btn small" id="sResetKeys">Restaurar teclas</button>';
    } else if (this.tab === 'graficos') {
      const cur = this.game.styleLoaded || S.style;
      h += '<div class="row"><span>Estilo visual</span><div class="seg">' + [['plastilina', '🧸 Plastilina (rápido)'], ['detallado', '🌿 Detallado']].map(([k, n]) => `<button data-st="${k}" class="${S.style === k ? 'on' : ''}">${n}</button>`).join('') + '</div></div>';
      if (S.style !== cur) h += '<p class="note">El nuevo estilo se aplica al recargar. <button class="btn small" id="sReload">Recargar ahora</button> (tu partida está guardada)</p>';
      h += '<div class="row"><span>Calidad</span><div class="seg">' + Object.entries(QUALITIES).map(([k, q]) => `<button data-q="${k}" class="${S.quality === k ? 'on' : ''}">${q.name}</button>`).join('') + '</div></div>';
      h += check('sPerf', 'Modo rendimiento', S.perf, 'Más FPS con los mismos gráficos: ajusta la resolución según los FPS y optimiza sombras');
      h += check('sFps', 'Mostrar FPS', S.showFps);
      h += check('sRays', 'Rayos de sol', S.rays, 'Luz que se cuela entre los árboles (Alta y Ultra)');
      h += check('sWeather', 'Clima dinámico', S.weather, 'Lluvia, tormentas, niebla y arcoíris');
      h += check('sShake', 'Temblor de cámara', S.shake);
      h += check('sNums', 'Números de daño', S.numbers);
      h += check('sHint', 'Mostrar ayuda de teclas', S.hint);
      h += '<p class="note">El estilo <b>Plastilina</b> es el más fluido. Si aún va lento, activa el <b>Modo rendimiento</b> o prueba <b>Media</b>.</p>';
    } else {
      h += range('sVol', 'Volumen general', 0, 1, 0.05, S.vol, v => Math.round(v * 100) + '%');
      h += range('sMusic', 'Música y ambiente', 0, 1, 0.05, S.music, v => Math.round(v * 100) + '%');
      h += range('sSfx', 'Efectos', 0, 1, 0.05, S.sfx, v => Math.round(v * 100) + '%');
    }
    $('setBody').innerHTML = h;
    const bindR = (id, key, num = true) => { const el = $(id); if (!el) return; el.oninput = () => { S[key] = num ? +el.value : el.value; el.nextElementSibling.textContent = ({ sSens: v => (+v).toFixed(2) + '×', sFov: v => v + '°' }[id] || (v => Math.round(v * 100) + '%'))(el.value); this.commit(); }; };
    const bindC = (id, key) => { const el = $(id); if (!el) return; el.onchange = () => { S[key] = el.checked; this.commit(); }; };
    bindR('sSens', 'sens'); bindR('sFov', 'fov'); bindR('sVol', 'vol'); bindR('sMusic', 'music'); bindR('sSfx', 'sfx');
    bindC('sPerf', 'perf'); bindC('sFps', 'showFps'); bindC('sInv', 'invertY'); bindC('sRays', 'rays'); bindC('sWeather', 'weather'); bindC('sShake', 'shake'); bindC('sNums', 'numbers'); bindC('sHint', 'hint');
    document.querySelectorAll('#setBody .kbtn').forEach(b => b.onclick = () => { this.waiting = b.dataset.k; this.render(); });
    document.querySelectorAll('#setBody .seg button[data-q]').forEach(b => b.onclick = () => { S.quality = b.dataset.q; this.commit(); this.render(); });
    document.querySelectorAll('#setBody .seg button[data-st]').forEach(b => b.onclick = () => { S.style = b.dataset.st; this.commit(); this.render(); });
    const rl = $('sReload'); if (rl) rl.onclick = () => { this.game.writeSave?.(); location.reload(); };
    const rk = $('sResetKeys'); if (rk) rk.onclick = () => { S.keys = Object.fromEntries(ACTIONS.map(a => [a[0], a[2]])); this.commit(); this.render(); };
  }
}
