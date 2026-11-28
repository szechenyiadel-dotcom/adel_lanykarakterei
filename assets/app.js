/* ✦ ADÉL LÁNY KARAKTEREI · konzolos kiadás — a lap motorja
   A karakterek adatai a data/karakterek.js fájlban vannak; a szerkesztő (szerkeszto.js) azt írja. */
(() => {
'use strict';
const SRC = window.KT_DATA;
const KT = window.KT = {};

/* ───────── apróságok ───────── */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[„”“"'*]/g, '').replace(/\s+/g, ' ').trim();
const clone = o => JSON.parse(JSON.stringify(o));
const ini = s => { const p = String(s || '?').replace(/\(.*?\)|[„”"&]/g, '').trim().split(/[\s-]+/).filter(Boolean); return ((p[0] || '?')[0] + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase(); };
const hsh = s => { let h = 2166136261; s = String(s || ''); for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
const url = u => { u = String(u || '').trim(); return /^https?:\/\//i.test(u) ? u : ''; };
const LS = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
  del(k) { try { localStorage.removeItem(k); } catch (e) {} }
};
const debounce = (f, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => f(...a), ms); }; };
const LITE = /iPhone|iPod|Android.+Mobile|Windows Phone/i.test(navigator.userAgent || '');
if (LITE) document.documentElement.classList.add('lite');

if (!SRC || !Array.isArray(SRC.characters)) {
  document.body.insertAdjacentHTML('beforeend', '<div class="fatal">A karaktertár adatai nem olvashatók (data/karakterek.js).\nNézd meg, hogy a fájl hiánytalanul fel van-e töltve.</div>');
  return;
}

/* ───────── állapot ───────── */
const S = KT.S = {
  data: clone(SRC), base: clone(SRC),
  owner: false, priv: null, view: '', stack: [],
  cur: LS.get('kt-cur', {}), filt: {}, pad: false,
  recent: LS.get('kt-recent', []), zodiac: '', calM: null, bookKind: 'all', resKind: 'all', tradeKind: 'char'
};
const STAR = (SRC.settings && SRC.settings.starNote) || { rovid: 'csillaghullásnyi esély', hosszu: 'Szinte teljesen esélytelen: csupán egy csillaghullásnyi esély marad.' };

const TIERS = KT.TIERS = [
  { cf: .5, rn: '♛', name: 'Kiemelten fix', sub: 'Semmi esetre sem · az arany kedvencek', col: '#ffe39a', fr: 'dia' },
  { cf: 1, rn: 'I', name: 'Esélytelen', sub: 'Zárolva · a kulcsa csak egy másik zárban rejlik', col: '#ffd66b', fr: 'dia' },
  { cf: 1.5, rn: 'I+', name: 'Szinte teljesen esélytelen', sub: STAR.hosszu, col: '#ff6688', fr: 'holo' },
  { cf: 2, rn: 'II', name: 'Egyelőre nem cserélem', sub: 'Egyelőre fix nem', col: '#ffb35c', fr: 'holo' },
  { cf: 3, rn: 'III', name: 'Kemény dió', sub: 'Acélkemény héj · nagyon-nagyon nehezen · szinte fix, alig cserélem', col: '#d98e5a', fr: 'holo' },
  { cf: 3.5, rn: 'III+', name: 'Nagyon-nagyon nehezen cserélem', sub: 'A legnehezebben cserélhető arcok', col: '#bb7cd4', fr: 'gli' },
  { cf: 4, rn: 'IV', name: 'Nagyon nehezen cserélem', sub: 'Nagyon nehezen cserélhető · alig cserélem', col: '#a98bff', fr: 'gli' },
  { cf: 5, rn: 'V', name: 'Nehezen cserélem', sub: '', col: '#66d3ff', fr: 'gli' },
  { cf: 6, rn: 'VI', name: 'Cserélem', sub: 'Szabad a csere', col: '#9aa6ba', fr: 'gli' },
  { cf: 7, rn: 'VII', name: 'Könnyen cserélem', sub: 'Kifejezetten könnyen cserélhető', col: '#70e1bd', fr: 'gli' }
];
const tierOf = KT.tierOf = cf => TIERS.find(t => t.cf === +cf) || TIERS[3];
const FRAME = { dia: 'Gyémánt keret', holo: 'Holo keret', gli: 'Csillogós keret' };

const VIEWS = KT.VIEWS = {
  fomenu: { key: 'home', label: 'Főmenü' },
  ember: { key: 'human', label: 'Embervilág', stage: 'Stage 01', sub: 'Beacon Falls · choose your fighter', wc: '#ff7aa6', text: 'Beacon Falls lányai: egyetem, diákszövetség, Riot Club, pogue-ok és kookok a kisváros minden szegletéből.' },
  varazs: { key: 'magic', label: 'Varázsvilág', stage: 'Stage 02 · Roxfort', sub: 'Lumos · a Nagyterem gyertyái alatt', wc: '#e9c77b', text: 'Roxforti házak, aranyvérű dinasztiák, aurorok, halálfalók és a Pandemonium vámpírjai.' },
  konyvtar: { key: 'book', label: 'Könyvtár', stage: 'Stage 03', sub: 'Ex libris · lapok közül előlépő hősnők', wc: '#dcaa6e', text: 'Könyvenként a lefoglalt hősnők: akik sorira vagy filmre várnak, akiknek már van adaptációja, és akiknek még nincs.' },
  foglalt: { key: 'res', label: 'Foglalt FC-k', stage: 'Stage 04', sub: 'Casting · on hold', wc: '#a6cdff', text: 'Lefoglalt arcok, akikhez még nincs karakter, cserefaktor szerint rendezve.' },
  cserek: { key: 'trade', label: 'Cserék', stage: 'Bonus stage', sub: 'Csere-tőzsde · minden ajánlat egy helyen', wc: '#7fe6c4', text: 'Ki mennyire cserélhető: a kiemelten fixektől a könnyen cserélhetőkig, egy táblán.' },
  tarak: { key: 'star', label: 'Tárak', stage: 'Bonus stage', sub: 'Ahogy fent, úgy lent', wc: '#cfa8ff', text: 'A lányok csillagjegyek szerint: tűz, föld, levegő és víz.' },
  naptar: { key: 'cal', label: 'Naptár', stage: 'Születésnapok', sub: 'Ki mikor ünnepel', wc: '#ffb867', text: 'Születésnap-naptár havonta, a közelgő ünnepeltekkel.' },
  tervezo: { key: 'plan', label: 'Tervező', own: 1, stage: 'Csak neked', sub: 'Ki kihez megy · kinek nincs még lapja', wc: '#ffd36b', text: 'A zárolt tervező: kinek szánod a lányokat, és kinek hiányzik még a karakterlapja.' },
  szerkeszto: { key: 'manage', label: 'Szerkesztő', own: 1, stage: 'Csak neked', sub: 'Szerkesztés és mentés a GitHubra', wc: '#ffd36b', text: 'Új lányok, módosítások, foglalt FC-k és könyvek – egy gombbal fel a GitHubra.' }
};
const ORDER = ['fomenu', 'ember', 'varazs', 'konyvtar', 'foglalt', 'cserek', 'tarak', 'naptar'];
const order = () => S.owner ? ORDER.concat(['tervezo', 'szerkeszto']) : ORDER;
const WORLD_VIEW = { human: 'ember', magic: 'varazs' };

const TEAM_HUE = { 'Mardekár': 150, 'Griffendél': 355, 'Hollóhát': 215, 'Hugrabug': 46, 'Riot Club': 0, 'Borderland': 330, 'S.H.I.E.L.D.': 205, 'HYDRA': 352, 'Serpent': 135, 'Pogue': 190, 'Kook': 38, 'Wasabi': 95, 'Cobra Kai': 52, 'Iron Dragons': 14, 'Miyagi-Fang': 275, 'La Marsielle': 318, 'Sirens': 342, 'Mamba': 88, 'Diákszövetség': 258, 'Pompon': 300, 'Halálfaló': 120, 'Főnix Rendje': 22, 'Vámpír': 350, 'Vérfarkas': 30, 'Auror': 198, 'Aranyvérű': 45, 'Bosszúállók': 220, 'Arkham': 170 };
const hue = t => TEAM_HUE[t] != null ? TEAM_HUE[t] : hsh(t) % 360;
const chip = t => `<span class="chip" style="--h:${hue(t)}">${esc(t)}</span>`;

/* ───────── származtatott adatok ───────── */
function derive() {
  const D = S.data;
  S.byId = new Map(D.characters.map(c => [c.id, c]));
  S.list = { human: D.characters.filter(c => c.world === 'human'), magic: D.characters.filter(c => c.world === 'magic') };
  S.all = D.characters;
}
KT.derive = derive;
const MONTHS = ['január', 'február', 'március', 'április', 'május', 'június', 'július', 'augusztus', 'szeptember', 'október', 'november', 'december'];
const ZOD = [
  ['Bak', '♑', 12, 22, 'Föld'], ['Vízöntő', '♒', 1, 20, 'Levegő'], ['Halak', '♓', 2, 19, 'Víz'], ['Kos', '♈', 3, 21, 'Tűz'],
  ['Bika', '♉', 4, 20, 'Föld'], ['Ikrek', '♊', 5, 21, 'Levegő'], ['Rák', '♋', 6, 21, 'Víz'], ['Oroszlán', '♌', 7, 23, 'Tűz'],
  ['Szűz', '♍', 8, 23, 'Föld'], ['Mérleg', '♎', 9, 23, 'Levegő'], ['Skorpió', '♏', 10, 23, 'Víz'], ['Nyilas', '♐', 11, 22, 'Tűz']
];
const ZRANGE = { 'Bak': 'dec. 22 – jan. 19', 'Vízöntő': 'jan. 20 – febr. 18', 'Halak': 'febr. 19 – márc. 20', 'Kos': 'márc. 21 – ápr. 19', 'Bika': 'ápr. 20 – máj. 20', 'Ikrek': 'máj. 21 – jún. 20', 'Rák': 'jún. 21 – júl. 22', 'Oroszlán': 'júl. 23 – aug. 22', 'Szűz': 'aug. 23 – szept. 22', 'Mérleg': 'szept. 23 – okt. 22', 'Skorpió': 'okt. 23 – nov. 21', 'Nyilas': 'nov. 22 – dec. 21' };
const pb = b => { const m = /^(\d{1,4})(?:-(\d{1,2})-(\d{1,2}))?/.exec(String(b || '').trim()); return m ? { y: +m[1], m: m[2] ? +m[2] : 0, d: m[3] ? +m[3] : 0 } : null; };
const zodiac = b => { const p = pb(b); if (!p || !p.m) return null; const md = p.m * 100 + p.d; let z = ZOD[0]; for (const q of ZOD) { if (q[2] === 12) continue; if (md >= q[2] * 100 + q[3]) z = q; } if (md >= 1222) z = ZOD[0]; return { name: z[0], sym: z[1], el: z[4] }; };
const today = () => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); };
const ageOf = b => { const p = pb(b); if (!p || !p.y) return null; const t = today(); let a = t.getFullYear() - p.y; if (p.m && (t.getMonth() + 1 < p.m || (t.getMonth() + 1 === p.m && t.getDate() < p.d))) a--; return a; };
const daysTo = b => { const p = pb(b); if (!p || !p.m) return 999; const t = today(); let n = new Date(t.getFullYear(), p.m - 1, p.d); if (n < t) n = new Date(t.getFullYear() + 1, p.m - 1, p.d); return Math.round((n - t) / 864e5); };
const fmtDate = b => { const p = pb(b); if (!p) return ''; return p.m ? `${p.y}. ${MONTHS[p.m - 1]} ${p.d}.` : `${p.y}`; };
const when = d => d === 0 ? 'ma' : d === 1 ? 'holnap' : d + ' nap';
const HOL = { '1-1': 'Újév', '2-14': 'Valentin-nap', '3-15': 'Március 15.', '10-31': 'Halloween', '12-6': 'Mikulás', '12-24': 'Szenteste', '12-25': 'Karácsony', '12-31': 'Szilveszter' };

/* ───────── tulajdonosi (titkos) adatok ───────── */
const owners = () => (S.priv && S.priv.owners) || [];
const privOf = c => (S.priv && S.priv.p && S.priv.p[c.id]) || {};
const ownerOf = c => { const o = owners(); if (!o.length) return null; return privOf(c).nita ? o[0] : o[1] || o[0]; };
KT.privOf = privOf; KT.ownerOf = ownerOf; KT.owners = owners;

/* ───────── képek ───────── */
let proxyOk = LS.get('kt-wsrv', true) !== false, imgFails = 0;
const DPR = Math.min(window.devicePixelRatio || 1, 2);
function th(u, w, h) {
  u = url(u); if (!u) return '';
  if (!proxyOk || /\.gif(\?|#|$)/i.test(u)) return u;
  return 'https://wsrv.nl/?url=' + encodeURIComponent(u) + '&w=' + Math.round(w * DPR) + (h ? '&h=' + Math.round(h * DPR) + '&fit=cover&a=top' : '') + '&output=webp&q=82';
}
const img = (u, w, h, cls, eager) => { const o = url(u); if (!o) return ''; return `<img class="${cls || ''}" src="${esc(th(o, w, h))}" data-o="${esc(o)}" alt="" ${eager ? '' : 'loading="lazy" '}decoding="async" onerror="KT.imgErr(this)">`; };
KT.imgErr = el => {
  const o = el.getAttribute('data-o');
  if (o && el.getAttribute('src') !== o) { if (++imgFails > 8 && proxyOk) { proxyOk = false; } el.src = o; return; }
  el.remove();
};
KT.th = th; KT.img = img;
const av = c => `<span class="av"><span class="mono">${esc(ini(c.n || c.fc))}</span>${img(c.ready || c.big || c.img, 76, 76)}</span>`;

/* ───────── hang ───────── */
const SND = KT.SND = {
  ctx: null, on: LS.get('kt-sfx', true), music: LS.get('kt-music', false), last: 0,
  init() {
    if (this.ctx) return;
    try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); this.g = this.ctx.createGain(); this.g.gain.value = .32; this.g.connect(this.ctx.destination); } catch (e) { this.ctx = null; }
  },
  tone(f, d, type, v, at, to) {
    const c = this.ctx, t = c.currentTime + (at || 0), o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v || .2, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    o.connect(g); g.connect(this.g); o.start(t); o.stop(t + d + .05);
  },
  noise(d, f1, f2, v) {
    const c = this.ctx, t = c.currentTime, n = c.sampleRate * d, b = c.createBuffer(1, n, c.sampleRate), a = b.getChannelData(0);
    for (let i = 0; i < n; i++) a[i] = Math.random() * 2 - 1;
    const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
    s.buffer = b; fl.type = 'bandpass'; fl.Q.value = 1.4; fl.frequency.setValueAtTime(f1, t); fl.frequency.exponentialRampToValueAtTime(f2, t + d);
    g.gain.setValueAtTime(v || .16, t); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    s.connect(fl); fl.connect(g); g.connect(this.g); s.start(t);
  },
  play(n) {
    if (!this.on || !this.ctx) return;
    if (this.ctx.state === 'suspended') this.ctx.resume();
    const now = performance.now();
    try {
      switch (n) {
        case 'move': if (now - this.last < 35) return; this.last = now; this.tone(1560, .045, 'sine', .07); break;
        case 'select': this.tone(784, .1, 'triangle', .18); this.tone(1175, .16, 'triangle', .14, .06); break;
        case 'back': this.tone(620, .08, 'sine', .13); this.tone(440, .12, 'sine', .1, .05); break;
        case 'open': this.noise(.32, 600, 3200, .09); this.tone(523, .2, 'sine', .07, .02, 784); break;
        case 'close': this.noise(.25, 2600, 500, .07); break;
        case 'tab': this.tone(990, .06, 'triangle', .12); break;
        case 'tick': this.tone(1900, .025, 'square', .025); break;
        case 'ready': [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, .7 - i * .08, 'triangle', .13, i * .07)); this.noise(.9, 1800, 8000, .05); break;
        case 'win': [784, 988, 1175, 1568].forEach((f, i) => this.tone(f, .3, 'triangle', .14, i * .06)); break;
        case 'error': this.tone(180, .18, 'square', .08); this.tone(140, .2, 'square', .06, .09); break;
        case 'save': [659, 880, 1319].forEach((f, i) => this.tone(f, .22, 'sine', .14, i * .07)); break;
      }
    } catch (e) {}
  }
};
const music = $('#music');
function setMusic(on) {
  SND.music = on; LS.set('kt-music', on);
  $('#tMusic').classList.toggle('on', on);
  if (on) { music.volume = .45; const p = music.play(); if (p && p.catch) p.catch(() => {}); } else music.pause();
}
function setSfx(on) { SND.on = on; LS.set('kt-sfx', on); const b = $('#tSfx'); b.classList.toggle('on', on); b.querySelector('use').setAttribute('href', on ? '#i-sound' : '#i-mute'); }

/* ───────── háttér ───────── */
let bgCur = '', bgFlip = false;
const setBg = debounce(u => {
  u = url(u); if (u === bgCur) return; bgCur = u;
  const a = $('#bgA'), b = $('#bgB'), on = bgFlip ? a : b, off = bgFlip ? b : a; bgFlip = !bgFlip;
  if (!u) { a.classList.remove('on'); b.classList.remove('on'); return; }
  const src = th(u, 420, 0), pre = new Image();
  pre.onload = () => { on.style.backgroundImage = `url("${src}")`; on.classList.add('on'); off.classList.remove('on'); };
  pre.onerror = () => { on.style.backgroundImage = `url("${u}")`; on.classList.add('on'); off.classList.remove('on'); };
  pre.src = src;
}, 170);
KT.setBg = setBg;
(function dust() {
  let h = ''; for (let i = 0; i < (LITE ? 0 : 26); i++) h += `<i style="--x:${(Math.random() * 100).toFixed(1)}%;--y:${(30 + Math.random() * 70).toFixed(1)}%;--s:${(2 + Math.random() * 5).toFixed(1)}px;--t:${(9 + Math.random() * 12).toFixed(1)}s;--d:${(-Math.random() * 20).toFixed(1)}s"></i>`;
  $('#dust').innerHTML = h;
})();

/* ───────── értesítő és kérdés ───────── */
function toast(msg, kind) {
  const t = document.createElement('div'); t.className = 'toast ' + (kind || ''); t.textContent = msg;
  $('#toasts').appendChild(t); setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 450); }, kind === 'bad' ? 6000 : 3600);
}
KT.toast = toast;
function ask(o) {
  return new Promise(res => {
    const el = $('#ask');
    el.innerHTML = `<div class="scrim" data-x></div><div class="dlg"><h3>${esc(o.title)}</h3><p>${esc(o.text || '')}</p><div class="acts"><button class="btn" data-nav data-no>${esc(o.no || 'Mégse')}</button><button class="btn ${o.danger ? 'danger' : 'gold'}" data-nav data-yes>${esc(o.yes || 'Rendben')}</button></div></div>`;
    const done = v => { closeOv('ask'); res(v); };
    el.querySelector('[data-yes]').onclick = () => done(true);
    el.querySelector('[data-no]').onclick = () => done(false);
    el.querySelector('[data-x]').onclick = () => done(false);
    el._close = () => res(false);
    openOv('ask'); setTimeout(() => el.querySelector('[data-yes]').focus(), 30);
  });
}
KT.ask = ask;

/* ───────── rétegek (overlay) kezelése ───────── */
function openOv(id) {
  const el = document.getElementById(id); if (!el) return;
  if (!S.stack.includes(id)) S.stack.push(id);
  el.classList.add('open'); hints();
}
function closeOv(id, quiet) {
  const el = document.getElementById(id); if (!el || !el.classList.contains('open')) return;
  el.classList.remove('open'); S.stack = S.stack.filter(x => x !== id);
  if (el._onclose) { const f = el._onclose; el._onclose = null; f(); }
  if (id === 'cine') el.innerHTML = '';
  if (!quiet) SND.play('close');
  hints();
}
KT.openOv = openOv; KT.closeOv = closeOv;
function back() {
  const top = S.stack[S.stack.length - 1];
  if (top) { const el = document.getElementById(top); if (el._close) el._close(); closeOv(top); return true; }
  if (S.view !== 'fomenu') { go('fomenu'); SND.play('back'); return true; }
  return false;
}

/* ───────── navigáció ───────── */
function renderNav() {
  $('#nav').innerHTML = order().map(k => `<a href="#${k}" class="${S.view === k ? 'on' : ''}${VIEWS[k].own ? ' own' : ''}" data-v="${k}">${esc(VIEWS[k].label)}</a>`).join('');
  const on = $('#nav a.on'); if (on) on.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
function go(v) { if (location.hash !== '#' + v) location.hash = v; else show(v); }
KT.go = go;
function route() {
  const h = decodeURIComponent(location.hash.slice(1));
  if (h.startsWith('k-')) { if (!S.view) show('fomenu', true); const c = S.byId.get(h.slice(2)); if (c) openProfile(c.id); return; }
  show(VIEWS[h] ? h : 'fomenu');
}
function show(v, keepHash) {
  if (VIEWS[v].own && !S.owner) { S.pendingView = v; v = 'fomenu'; setTimeout(() => KT.openLock && KT.openLock(), 60); }
  const changed = S.view !== v; S.view = v;
  $('#app').dataset.world = VIEWS[v].key;
  document.body.dataset.world = VIEWS[v].key;
  renderView();
  renderNav(); hints();
  if (changed) SND.play('tab');
  if (!keepHash && location.hash.slice(1) !== v && !location.hash.startsWith('#k-')) history.replaceState(null, '', '#' + v);
}
KT.show = show;
function renderView() {
  const el = $('#view'), v = S.view;
  const fn = { fomenu: viewHome, ember: () => viewWorld('human'), varazs: () => viewWorld('magic'), konyvtar: viewBooks, foglalt: viewRes, cserek: viewTrade, tarak: viewStars, naptar: viewCal, tervezo: viewPlan, szerkeszto: () => KT.viewManage ? KT.viewManage(el) : (el.innerHTML = '<div class="v pad"><p class="empty">A szerkesztő betöltése…</p></div>') }[v];
  fn();
}
KT.rerender = () => { derive(); renderView(); renderNav(); hints(); if (S.stack.includes('pf') && S.pfId) renderProfile(); };

/* ───────── FŐMENÜ ───────── */
function pickDaily(arr, salt) { if (!arr.length) return null; const d = today(); return arr[hsh(salt + d.toDateString()) % arr.length]; }
function tileArt(k) {
  const L = S.list;
  if (k === 'ember') return pickDaily(L.human.filter(c => c.gold).concat(L.human.filter(c => c.cf <= 1)), 'h');
  if (k === 'varazs') return pickDaily(L.magic.filter(c => c.gold || c.cf <= 1.5), 'm') || L.magic[0];
  if (k === 'konyvtar') { const it = S.data.books.flatMap(b => b.items).filter(i => url(i.img)); const p = pickDaily(it, 'b'); return p && { big: p.img, n: p.n }; }
  if (k === 'foglalt') { const r = pickDaily(S.data.reserved.filter(r => url(r.img)), 'r'); return r && { big: r.img, n: r.fc }; }
  if (k === 'cserek') return pickDaily(S.all.filter(c => c.cf >= 3), 't');
  if (k === 'naptar') return upcoming(1)[0];
  if (k === 'tarak') return null;
  if (k === 'tervezo' || k === 'szerkeszto') return pickDaily(S.all.filter(c => c.gold), k);
  return null;
}
function upcoming(n) { return S.all.filter(c => pb(c.b) && pb(c.b).m).map(c => [c, daysTo(c.b)]).sort((a, b) => a[1] - b[1]).slice(0, n).map(x => x[0]); }
function stats(k) {
  const D = S.data;
  switch (k) {
    case 'ember': return [[S.list.human.length, 'lány'], [S.list.human.filter(c => c.gold).length, 'kiemelten fix'], [S.list.human.filter(c => c.link).length, 'karakterlap']];
    case 'varazs': return [[S.list.magic.length, 'lány'], [S.list.magic.filter(c => c.gold).length, 'kiemelten fix'], [new Set(S.list.magic.flatMap(c => c.t).filter(t => ['Mardekár', 'Griffendél', 'Hollóhát', 'Hugrabug'].includes(t))).size, 'ház']];
    case 'konyvtar': return [[D.books.length, 'könyv'], [D.books.reduce((a, b) => a + b.items.length, 0), 'hősnő'], [D.books.filter(b => b.kind === 'wait').length, 'adaptációra vár']];
    case 'foglalt': return [[D.reserved.length, 'foglalt arc'], [D.reserved.filter(r => r.wait).length, 'sorit / filmet vár']];
    case 'cserek': return [[S.all.filter(c => c.cf <= 1).length, 'esélytelen'], [S.all.filter(c => c.cf >= 4).length, 'nehezen cserélhető']];
    case 'tarak': { const z = zodiac(today().getFullYear() + '-' + (today().getMonth() + 1) + '-' + today().getDate()); return [[12, 'csillagjegy'], [S.all.filter(c => (zodiac(c.b) || {}).name === z.name).length, z.name + ' a lányok közt']]; }
    case 'naptar': { const u = upcoming(1)[0]; return u ? [[when(daysTo(u.b)), 'a következő: ' + u.n]] : []; }
    case 'tervezo': return [[S.all.filter(c => privOf(c).x).length, 'lap nélkül']];
    case 'szerkeszto': return [[S.all.length, 'karakter'], [KT.changes ? KT.changes() : 0, 'mentetlen változás']];
  }
  return [];
}
function viewHome() {
  const keys = order().filter(k => k !== 'fomenu');
  const focus = keys.includes(S.homeTile) ? S.homeTile : 'ember';
  const tiles = keys.map(k => {
    const a = tileArt(k), V = VIEWS[k];
    const z = k === 'tarak' ? zodiac('2000-' + (today().getMonth() + 1) + '-' + today().getDate()) : null;
    return `<a class="tile${k === focus ? ' big' : ''}${V.own ? ' own' : ''}" href="#${k}" data-nav data-tile="${k}" style="--wc:${V.wc}" aria-label="${esc(V.label)}">
      <span class="tin"><span class="tic">${z ? z.sym + '︎' : esc(V.label[0])}</span>${a ? img(a.ready || a.big, 300, 300, '', true) : ''}</span>
      <span class="tl">${esc(V.label)}<small>${esc(V.stage || '')}</small></span></a>`;
  }).join('');
  const gold = S.all.filter(c => c.gold), up = upcoming(14), rec = S.recent.map(id => S.byId.get(id)).filter(Boolean).slice(0, 12);
  const mini = (c, badge, cls) => `<button class="mini" data-nav data-open="${esc(c.id)}"><span class="mi"><span class="mono">${esc(ini(c.n))}</span>${img(c.ready || c.big, 132, 198)}${badge ? `<span class="bd ${cls || ''}">${esc(badge)}</span>` : ''}</span><b>${esc(c.n)}</b><small>${esc(c.fc || '')}</small></button>`;
  $('#view').innerHTML = `<div class="v"><div class="home">
    <div class="tiles" id="tiles">${tiles}</div>
    <div class="hero" id="hero"></div>
    ${rec.length ? `<section class="row"><h3>Folytatás <small>akiket legutóbb néztél</small></h3><div class="rail">${rec.map(c => mini(c)).join('')}</div></section>` : ''}
    <section class="row"><h3><span class="star">★</span> A kincstár lányai <small>${gold.length} kiemelten fix</small></h3><div class="rail">${gold.map(c => mini(c)).join('')}</div></section>
    <section class="row"><h3>Közelgő szülinapok <small>a következő két hét és tovább</small></h3><div class="rail">${up.map(c => { const d = daysTo(c.b); return mini(c, when(d), d === 0 ? 'today' : ''); }).join('')}</div></section>
  </div></div>`;
  homeFocus(focus, true);
  const tl = $('#tiles');
  tl.addEventListener('focusin', e => { const t = e.target.closest('[data-tile]'); if (t) homeFocus(t.dataset.tile); });
  tl.addEventListener('pointerover', e => { const t = e.target.closest('[data-tile]'); if (t && !LITE) homeFocus(t.dataset.tile); });
}
function homeFocus(k, init) {
  if (S.homeTile === k && !init) return; S.homeTile = k;
  $$('#tiles .tile').forEach(t => t.classList.toggle('big', t.dataset.tile === k));
  const V = VIEWS[k], a = tileArt(k);
  $('#hero').innerHTML = `<div><div class="stage">${esc(V.stage || '')}</div><h1 class="foil">${esc(V.label)}</h1><p>${esc(V.text || V.sub || '')}</p>
    <div class="acts"><a class="btn gold" href="#${k}" data-nav>Belépés</a><button class="btn" data-nav data-rand="${k === 'varazs' ? 'magic' : k === 'ember' ? 'human' : 'all'}"><svg><use href="#i-dice"/></svg>Véletlen lány</button></div></div>
    <div class="hstats">${stats(k).map(s => `<div class="hstat"><b class="foil">${esc(s[0])}</b><span>${esc(s[1])}</span></div>`).join('')}</div>`;
  $('#app').dataset.world = init ? 'home' : VIEWS[k].key;
  setBg(a ? (a.big || a.ready) : '');
  if (!init) SND.play('move');
}

/* ───────── VILÁG: karakterválasztó ───────── */
const SORTS = [['orig', 'Eredeti sorrend'], ['name', 'Név szerint'], ['cf', 'Cserefaktor szerint'], ['bday', 'Közelgő szülinap'], ['age', 'Életkor szerint']];
function worldList(w) {
  const f = S.filt[w] || (S.filt[w] = { tag: '', sort: 'orig', q: '' });
  let L = S.list[w].slice();
  if (f.tag === '★') L = L.filter(c => c.gold);
  else if (f.tag) L = L.filter(c => c.t.includes(f.tag));
  if (f.q) { const q = norm(f.q); L = L.filter(c => norm([c.n, c.fc, c.home, c.t.join(' '), c.book].join(' ')).includes(q)); }
  const by = { name: (a, b) => a.n.localeCompare(b.n, 'hu'), cf: (a, b) => a.cf - b.cf || a.n.localeCompare(b.n, 'hu'), bday: (a, b) => daysTo(a.b) - daysTo(b.b), age: (a, b) => (ageOf(a.b) || 0) - (ageOf(b.b) || 0) }[f.sort];
  if (by) L.sort(by);
  return L;
}
function cardHTML(c) {
  const t = tierOf(c.cf), im = c.ready || c.big;
  return `<button class="card f-${t.fr}" data-nav data-id="${esc(c.id)}" style="--tc:${t.col}" aria-label="${esc(c.n + (c.fc ? ', ' + c.fc : ''))}">
    <span class="p1t">P1</span><span class="ci"><span class="mono">${esc(ini(c.n))}</span>${img(im, 220, 330, 'ph')}</span>
    <span class="rn" title="${esc(t.name)}">${esc(t.rn)}</span>${c.gold ? '<span class="gs star" title="Kiemelten fix">★</span>' : ''}
    <span class="cn"><b>${esc(c.n)}</b><small>${esc(c.fc || '')}</small></span></button>`;
}
KT.cardHTML = cardHTML;
function viewWorld(w) {
  const V = VIEWS[WORLD_VIEW[w]], f = S.filt[w] || (S.filt[w] = { tag: '', sort: 'orig', q: '' });
  const cnt = {}; S.list[w].forEach(c => c.t.forEach(t => cnt[t] = (cnt[t] || 0) + 1));
  const tags = Object.entries(cnt).filter(x => x[1] > 1).sort((a, b) => b[1] - a[1]).map(x => x[0]);
  $('#view').innerHTML = `<div class="v sel">
    <aside class="spot" id="spot"></aside>
    <section class="roster">
      <div class="rhead"><div><div class="stage">${esc(V.stage)}</div><h2 class="h-disp">${esc(V.label)}</h2></div><span class="grow"></span>
        <label class="fsearch"><svg><use href="#i-search"/></svg><input id="fq" placeholder="Szűrés: név, FC, csapat" value="${esc(f.q)}" aria-label="Szűrés"></label>
        <select class="sel2" id="fsort" aria-label="Rendezés">${SORTS.map(s => `<option value="${s[0]}"${f.sort === s[0] ? ' selected' : ''}>${s[1]}</option>`).join('')}</select>
        ${S.owner ? `<button class="btn sm gold" id="fnew"><svg><use href="#i-plus"/></svg>Új lány</button>` : ''}
        <span class="count" id="fcount"></span></div>
      <div class="tagbar" id="tagbar"><button class="chip plain${!f.tag ? ' on' : ''}" data-tag="">Mind</button><button class="chip plain${f.tag === '★' ? ' on' : ''}" data-tag="★">★ Kiemelten fix</button>${tags.map(t => `<button class="chip${f.tag === t ? ' on' : ''}" style="--h:${hue(t)}" data-tag="${esc(t)}">${esc(t)}</button>`).join('')}</div>
      <div class="grid" id="grid"></div>
    </section></div>`;
  const fill = () => {
    const L = worldList(w);
    $('#grid').innerHTML = L.length ? L.map(cardHTML).join('') : '<p class="empty">Nincs ilyen lány ebben a szűrésben.</p>';
    $('#fcount').textContent = L.length + ' / ' + S.list[w].length;
    const cur = L.find(c => c.id === S.cur[w]) || L[0];
    if (cur) spotlight(cur, true); else $('#spot').innerHTML = '';
  };
  fill();
  $('#fq').addEventListener('input', debounce(e => { f.q = e.target.value; fill(); }, 140));
  $('#fsort').addEventListener('change', e => { f.sort = e.target.value; fill(); SND.play('tab'); });
  $('#tagbar').addEventListener('click', e => { const b = e.target.closest('[data-tag]'); if (!b) return; f.tag = b.dataset.tag; $$('#tagbar .chip').forEach(x => x.classList.toggle('on', x === b)); fill(); SND.play('tab'); });
  const nb = $('#fnew'); if (nb) nb.onclick = () => KT.edit && KT.edit(null, w);
  const g = $('#grid');
  g.addEventListener('focusin', e => { const c = e.target.closest('.card'); if (c) spotlight(S.byId.get(c.dataset.id)); });
  g.addEventListener('pointerover', e => { const c = e.target.closest('.card'); if (c && !LITE) { spotlight(S.byId.get(c.dataset.id)); gifOn(c); } });
  g.addEventListener('pointerout', e => { const c = e.target.closest('.card'); if (c && !c.contains(e.relatedTarget)) gifOff(c); });
  g.addEventListener('click', e => { const c = e.target.closest('.card'); if (c) { SND.play('select'); openProfile(c.dataset.id, worldList(w).map(x => x.id)); } });
}
function gifOn(card) { const c = S.byId.get(card.dataset.id); if (!c || !url(c.gif)) return; const im = card.querySelector('img.ph'); if (im && !im.dataset.still) { im.dataset.still = im.src; im.src = c.gif; } }
function gifOff(card) { const im = card.querySelector('img.ph'); if (im && im.dataset.still) { im.src = im.dataset.still; delete im.dataset.still; } }
let spotId = '';
function spotlight(c, force) {
  if (!c || (!force && spotId === c.id)) return; spotId = c.id;
  S.cur[c.world] = c.id; LS.set('kt-cur', S.cur);
  $$('#grid .card.cur').forEach(x => x.classList.remove('cur'));
  const card = $(`#grid .card[data-id="${CSS.escape(c.id)}"]`); if (card) card.classList.add('cur');
  const t = tierOf(c.cf), sp = $('#spot'); if (!sp) return;
  const old = sp.querySelector('.spot-art img');
  const html = `<div class="spot-art">${img(c.ready || c.big, 700, 0, 'out', true)}</div>
    <div class="spot-info">
      <span class="tier" style="--tc:${t.col}"><span class="medal">${esc(t.rn)}</span>${esc(t.name)}${c.gold ? ' <span class="star">★</span>' : ''}</span>
      <h2 class="spot-name"><span>${esc(c.n)}</span></h2>
      <p class="spot-fc">${c.fc ? `arcát kölcsönzi <b>${esc(c.fc)}</b>` : ''}${ageOf(c.b) != null && !c.tr ? ` · ${ageOf(c.b)} éves` : ''}</p>
      <div class="spot-tags">${c.t.slice(0, 5).map(chip).join('')}</div>
      <p class="spot-d">${esc(c.d)}</p>
      <div class="spot-act"><button class="btn gold" data-nav data-pick="${esc(c.id)}">Kiválasztom</button><button class="btn" data-nav data-open="${esc(c.id)}">Adatlap</button>${S.owner ? `<button class="btn" data-nav data-edit="${esc(c.id)}"><svg><use href="#i-pen"/></svg>Szerkesztés</button>` : ''}</div>
    </div>`;
  const put = () => { sp.innerHTML = html; const im = sp.querySelector('.spot-art img'); if (im) requestAnimationFrame(() => requestAnimationFrame(() => im.classList.remove('out'))); };
  if (old && !force) { old.classList.add('out'); setTimeout(put, 140); } else put();
  setBg(c.big || c.ready);
}

/* ───────── KÖNYVTÁR ───────── */
const BKIND = { wait: 'Sorira / filmre vár', ad: 'Adaptációs foglalás', noad: 'Nincs (még) adaptáció', world: 'A világokban' };
function bookGroups() {
  const g = S.data.books.map((b, bi) => ({ book: b.book, kind: b.kind, bi, items: b.items.map((it, ii) => ({ ...it, bi, ii })) }));
  const w = {}; S.all.filter(c => c.book).forEach(c => (w[c.book] = w[c.book] || []).push({ n: c.n, fc: c.fc, img: c.ready || c.big, id: c.id }));
  Object.keys(w).forEach(k => g.push({ book: k, kind: 'world', items: w[k] }));
  return g;
}
function viewBooks() {
  const all = bookGroups();
  $('#view').innerHTML = `<div class="v pad">
    <div class="rhead"><div><div class="stage">${esc(VIEWS.konyvtar.stage)}</div><h2 class="h-disp">Könyvtár</h2><p class="sub">${esc(VIEWS.konyvtar.sub)}</p></div><span class="grow"></span>
      <label class="fsearch"><svg><use href="#i-search"/></svg><input id="bq" placeholder="Könyv vagy hősnő" aria-label="Keresés a könyvtárban"></label></div>
    <div class="seg" id="bseg">${[['all', 'Mind']].concat(Object.entries(BKIND)).map(([k, l]) => `<button data-k="${k}" class="${S.bookKind === k ? 'on' : ''}">${esc(l)}</button>`).join('')}</div>
    <div class="lib" id="lib"></div></div>`;
  const fill = () => {
    const q = norm($('#bq').value);
    const G = all.filter(g => (S.bookKind === 'all' || g.kind === S.bookKind) && (!q || norm(g.book + ' ' + g.items.map(i => i.n + ' ' + i.fc).join(' ')).includes(q)));
    $('#lib').innerHTML = G.map(g => `<article class="bk"><span class="bkk">${esc(BKIND[g.kind])}</span><h3>${esc(g.book)}</h3><span class="bkc">${g.items.length} hősnő</span>
      <div class="rail">${g.items.map(i => `<button class="bki" data-nav ${i.id ? `data-open="${esc(i.id)}"` : `data-bk="${i.bi}:${i.ii}"`}><span class="bc"><span class="mono">${esc(ini(i.n))}</span>${img(i.img, 104, 156)}</span><b>${esc(i.n)}</b><small>${esc(i.fc || 'FC még nincs')}</small></button>`).join('')}</div></article>`).join('') || '<p class="empty">Nincs találat a könyvtárban.</p>';
    const f = G.flatMap(g => g.items).find(i => url(i.img)); setBg(f ? f.img : '');
  };
  fill();
  $('#bq').addEventListener('input', debounce(fill, 140));
  $('#bseg').addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (!b) return; S.bookKind = b.dataset.k; $$('#bseg button').forEach(x => x.classList.toggle('on', x === b)); fill(); SND.play('tab'); });
}

/* ───────── FOGLALT FC-K ───────── */
function viewRes() {
  $('#view').innerHTML = `<div class="v pad">
    <div class="rhead"><div><div class="stage">${esc(VIEWS.foglalt.stage)}</div><h2 class="h-disp">Foglalt FC-k</h2><p class="sub">${esc(VIEWS.foglalt.sub)} · még nincs hozzájuk karakter</p></div><span class="grow"></span>
      <label class="fsearch"><svg><use href="#i-search"/></svg><input id="rq" placeholder="FC neve" aria-label="Keresés a foglalt FC-k között"></label></div>
    <div class="seg" id="rseg">${[['all', 'Mind'], ['wait', 'Sorit / filmet várok'], ['plain', 'Csak foglalt arc']].map(([k, l]) => `<button data-k="${k}" class="${S.resKind === k ? 'on' : ''}">${l}</button>`).join('')}</div>
    <div id="rlist"></div></div>`;
  const fill = () => {
    const q = norm($('#rq').value);
    const R = S.data.reserved.map((r, i) => ({ ...r, i })).filter(r => (S.resKind === 'all' || (S.resKind === 'wait') === !!r.wait) && (!q || norm(r.fc).includes(q)));
    $('#rlist').innerHTML = TIERS.map(t => { const L = R.filter(r => +r.cf === t.cf); if (!L.length) return ''; return `<section class="sect"><h3><span class="tier" style="--tc:${t.col}"><span class="medal">${esc(t.rn)}</span>${esc(t.name)}</span><small>${L.length} arc</small></h3>
      <div class="fgrid">${L.map(r => `<button class="fcc" data-nav data-res="${r.i}"><span class="fi"><span class="mono">${esc(ini(r.fc))}</span>${img(r.img, 160, 213)}<span class="rib">FOGLALT</span>${r.wait ? '<span class="wt">sorit / filmet vár</span>' : ''}</span><span class="ft"><b>${esc(r.fc)}</b><small>${esc(t.name)}</small></span></button>`).join('')}</div></section>`; }).join('') || '<p class="empty">Nincs találat.</p>';
    const f = R.find(r => url(r.img)); setBg(f ? f.img : '');
  };
  fill();
  $('#rq').addEventListener('input', debounce(fill, 140));
  $('#rseg').addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (!b) return; S.resKind = b.dataset.k; $$('#rseg button').forEach(x => x.classList.toggle('on', x === b)); fill(); SND.play('tab'); });
}

/* ───────── CSERÉK ───────── */
function viewTrade() {
  $('#view').innerHTML = `<div class="v pad">
    <div class="rhead"><div><div class="stage">${esc(VIEWS.cserek.stage)}</div><h2 class="h-disp">Csere-tőzsde</h2><p class="sub">Cserefaktor szerint, a legfixebbtől a legkönnyebben cserélhetőig</p></div></div>
    <div class="seg" id="tseg">${[['char', 'Karakterek'], ['res', 'Foglalt FC-k'], ['all', 'Mind']].map(([k, l]) => `<button data-k="${k}" class="${S.tradeKind === k ? 'on' : ''}">${l}</button>`).join('')}</div>
    <div class="board" id="board"></div></div>`;
  const fill = () => {
    const k = S.tradeKind;
    $('#board').innerHTML = TIERS.map(t => {
      const C = k === 'res' ? [] : S.all.filter(c => +c.cf === t.cf);
      const R = k === 'char' ? [] : S.data.reserved.map((r, i) => ({ ...r, i })).filter(r => +r.cf === t.cf);
      if (!C.length && !R.length) return '';
      return `<section class="col" style="--tc:${t.col}"><header><span class="medal">${esc(t.rn)}</span><div><b>${esc(t.name)}</b><small>${esc(t.sub)}</small></div><span class="count" style="margin-left:auto">${C.length + R.length}</span></header>
        <div class="cl">${C.map(c => `<button class="li" data-nav data-open="${esc(c.id)}">${av(c)}<span><b>${esc(c.n)}${c.gold ? ' <span class="star">★</span>' : ''}</b><small>${esc(c.fc)}</small></span><span class="wi">${c.world === 'magic' ? 'Varázs' : 'Ember'}</span></button>`).join('')}
        ${R.map(r => `<button class="li" data-nav data-res="${r.i}"><span class="av"><span class="mono">${esc(ini(r.fc))}</span>${img(r.img, 76, 76)}</span><span><b>${esc(r.fc)}</b><small>foglalt FC${r.wait ? ' · sorit / filmet vár' : ''}</small></span></button>`).join('')}</div></section>`;
    }).join('');
  };
  fill(); setBg((pickDaily(S.all.filter(c => c.gold), 'tr') || {}).big);
  $('#tseg').addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (!b) return; S.tradeKind = b.dataset.k; $$('#tseg button').forEach(x => x.classList.toggle('on', x === b)); fill(); SND.play('tab'); });
}

/* ───────── TÁRAK (csillagjegyek) ───────── */
function viewStars() {
  const by = {}; S.all.forEach(c => { const z = zodiac(c.b); if (z) (by[z.name] = by[z.name] || []).push(c); });
  const signs = ZOD.slice(1).concat([ZOD[0]]);
  if (!S.zodiac) S.zodiac = zodiac('2000-' + (today().getMonth() + 1) + '-' + today().getDate()).name;
  $('#view').innerHTML = `<div class="v pad">
    <div class="rhead"><div><div class="stage">${esc(VIEWS.tarak.stage)}</div><h2 class="h-disp">Tárak</h2><p class="sub">${esc(VIEWS.tarak.sub)} · a lányok csillagjegyek szerint</p></div></div>
    <div class="zgrid" id="zg">${signs.map(z => { const L = by[z[0]] || []; return `<button class="zt${S.zodiac === z[0] ? ' on' : ''}" data-nav data-z="${z[0]}"><span class="zs">${z[1]}︎</span><span class="zc">${L.length}</span><b>${z[0]}</b><small>${ZRANGE[z[0]]} · ${z[4]}</small><span class="stack">${L.slice(0, 6).map(av).join('')}</span></button>`; }).join('')}</div>
    <section class="sect"><h3 id="zh"></h3><div class="grid" id="zl" style="overflow:visible;padding:0"></div></section></div>`;
  const fill = () => {
    const L = by[S.zodiac] || []; const z = ZOD.find(x => x[0] === S.zodiac);
    $('#zh').innerHTML = `${z[1]}︎ ${esc(z[0])} <small>${L.length} lány · ${esc(z[4])}</small>`;
    $('#zl').innerHTML = L.map(cardHTML).join('') || '<p class="empty">Ebben a jegyben még nincs lány.</p>';
    $$('#zg .zt').forEach(x => x.classList.toggle('on', x.dataset.z === S.zodiac));
    setBg(L[0] ? L[0].big : '');
  };
  fill();
  $('#zg').addEventListener('click', e => { const b = e.target.closest('[data-z]'); if (!b) return; S.zodiac = b.dataset.z; fill(); SND.play('tab'); });
  $('#zl').addEventListener('click', e => { const c = e.target.closest('.card'); if (c) { SND.play('select'); openProfile(c.dataset.id, (by[S.zodiac] || []).map(x => x.id)); } });
}

/* ───────── NAPTÁR ───────── */
function viewCal() {
  const t = today(); if (!S.calM) S.calM = { y: t.getFullYear(), m: t.getMonth() };
  $('#view').innerHTML = `<div class="v pad">
    <div class="rhead"><div><div class="stage">${esc(VIEWS.naptar.stage)}</div><h2 class="h-disp">Születésnap-naptár</h2></div></div>
    <div class="cal"><div><div class="calh"><button class="ib" data-nav id="cp" aria-label="Előző hónap">‹</button><h3 id="cm"></h3><button class="ib" data-nav id="cn" aria-label="Következő hónap">›</button><button class="btn sm" data-nav id="ct">Ma</button></div>
      <div class="cgrid" id="cg"></div></div>
      <aside class="side"><h4>Közelgő szülinapok</h4><div>${upcoming(12).map(c => { const d = daysTo(c.b), a = ageOf(c.b); return `<button class="li" data-nav data-open="${esc(c.id)}">${av(c)}<span><b>${esc(c.n)}</b><small>${esc(MONTHS[pb(c.b).m - 1])} ${pb(c.b).d}.${a != null && !c.tr ? ' · ' + (a + (d === 0 ? 0 : 1)) + ' éves lesz' : ''}</small></span><em>${when(d)}</em></button>`; }).join('')}</div></aside></div></div>`;
  const fill = () => {
    const { y, m } = S.calM, first = new Date(y, m, 1), off = (first.getDay() + 6) % 7, dim = new Date(y, m + 1, 0).getDate();
    $('#cm').textContent = y + '. ' + MONTHS[m];
    let h = ['H', 'K', 'Sze', 'Cs', 'P', 'Szo', 'V'].map(d => `<div class="dw">${d}</div>`).join('');
    for (let i = 0; i < off; i++) h += '<div class="day x"></div>';
    for (let d = 1; d <= dim; d++) {
      const L = S.all.filter(c => { const p = pb(c.b); return p && p.m === m + 1 && p.d === d; });
      const isT = y === t.getFullYear() && m === t.getMonth() && d === t.getDate(), hol = HOL[(m + 1) + '-' + d];
      h += `<div class="day${isT ? ' today' : ''}"><span class="dn">${d}</span>${hol ? `<span class="hol">${esc(hol)}</span>` : ''}<span class="dl">${L.map(c => `<button data-nav data-open="${esc(c.id)}" title="${esc(c.n)}" aria-label="${esc(c.n)}">${av(c)}</button>`).join('')}</span></div>`;
    }
    $('#cg').innerHTML = h;
  };
  fill();
  $('#cp').onclick = () => { S.calM.m--; if (S.calM.m < 0) { S.calM.m = 11; S.calM.y--; } fill(); SND.play('tab'); };
  $('#cn').onclick = () => { S.calM.m++; if (S.calM.m > 11) { S.calM.m = 0; S.calM.y++; } fill(); SND.play('tab'); };
  $('#ct').onclick = () => { S.calM = { y: t.getFullYear(), m: t.getMonth() }; fill(); };
  const u = upcoming(1)[0]; setBg(u ? u.big : '');
}

/* ───────── TERVEZŐ (csak tulajdonos) ───────── */
function viewPlan() {
  const O = owners();
  const row = c => { const p = privOf(c), o = ownerOf(c); return `<div class="li" data-pid="${esc(c.id)}">${av(c)}<button data-nav data-open="${esc(c.id)}" style="text-align:left"><b>${esc(c.n)}</b><small>${esc(c.fc)} · ${c.world === 'magic' ? 'Varázsvilág' : 'Embervilág'}${c.link ? ' · van lapja' : p.x ? ' · nincs még lapja' : ''}</small></button>
    <span class="tg">${O.map((q, i) => `<button data-own="${i}" class="${o === q ? 'on' : ''}" style="--oc:${esc(q.color)}" title="${esc(q.name)}">${esc(q.icon)} ${esc(q.name)}</button>`).join('')}<button data-x class="${p.x ? 'on' : ''}" style="--oc:#ff97a8" title="Még nincs karakterlapja">nincs lap</button></span></div>`; };
  const pan = (title, sub, L) => `<section class="panel"><h3>${title}<span class="count">${L.length}</span></h3><p>${esc(sub)}</p><div class="plist">${L.map(row).join('') || '<p class="empty">Senki.</p>'}</div></section>`;
  const A = S.all;
  $('#view').innerHTML = `<div class="v pad">
    <div class="rhead"><div><div class="stage">Csak neked · titkosítva</div><h2 class="h-disp">Tervező</h2><p class="sub">Ki kihez megy, és kinek nincs még karakterlapja. A gombokkal egy kattintással átállíthatod.</p></div><span class="grow"></span><button class="btn gold" data-nav data-rand="all"><svg><use href="#i-dice"/></svg>Sorsoló</button></div>
    <div class="pgrid">
      ${O.map(q => pan(`${esc(q.icon)} ${esc(q.to || q.name)} megy`, `Akiket ${q.dat || q.name} szánsz.`, A.filter(c => ownerOf(c) === q))).join('')}
      ${pan('Még nincs karakterlapja', 'Ők még lap nélkül vannak.', A.filter(c => privOf(c).x))}
      ${pan('Van karakterlapja', 'Linkkel együtt.', A.filter(c => c.link))}
      ${pan('Lap van, link hiányzik', 'Nincs jelölve lap nélkülinek, de link sincs megadva.', A.filter(c => !c.link && !privOf(c).x))}
    </div></div>`;
  $('#view').querySelector('.pgrid').addEventListener('click', e => {
    const r = e.target.closest('[data-pid]'); if (!r || !KT.setPriv) return;
    const b = e.target.closest('[data-own],[data-x]'); if (!b) return;
    const c = S.byId.get(r.dataset.pid), p = privOf(c);
    if (b.hasAttribute('data-x')) KT.setPriv(c.id, { x: p.x ? 0 : 1 });
    else KT.setPriv(c.id, { nita: +b.dataset.own === 0 ? 1 : 0 });
    SND.play('tab'); viewPlan();
  });
}

/* ───────── ADATLAP ───────── */
function addRecent(id) { S.recent = [id].concat(S.recent.filter(x => x !== id)).slice(0, 16); LS.set('kt-recent', S.recent); }
function openProfile(id, list) {
  const c = S.byId.get(id); if (!c) return;
  S.pfId = id; S.pfSkin = 0;
  if (list) S.pfList = list; else if (!S.pfList || !S.pfList.includes(id)) S.pfList = (S.list[c.world] || []).map(x => x.id);
  addRecent(id); renderProfile();
  if (!S.stack.includes('pf')) { openOv('pf'); SND.play('open'); }
  history.replaceState(null, '', '#k-' + id);
  $('#pf')._onclose = () => { history.replaceState(null, '', '#' + S.view); if (S.view === 'fomenu') viewHome(); };
  setTimeout(() => { const b = $('#pf [data-pick]'); if (b) b.focus({ preventScroll: true }); }, 60);
}
KT.openProfile = openProfile;
function skins(c) { const s = [c.big, c.ready].concat(c.alt || []).map(url).filter(Boolean); return s.filter((u, i) => s.indexOf(u) === i); }
function renderProfile() {
  const c = S.byId.get(S.pfId); if (!c) { closeOv('pf'); return; }
  const t = tierOf(c.cf), z = zodiac(c.b), a = ageOf(c.b), sk = skins(c), big = sk[S.pfSkin] || sk[0] || '';
  const V = VIEWS[WORLD_VIEW[c.world]];
  $('#app').dataset.world = c.world; document.body.dataset.world = c.world;
  const st = [];
  if (c.b) st.push(['Születés', fmtDate(c.b)]);
  if (c.tr) st.push(['Kor', `örökké ${c.tr} éves${a != null ? ' · valójában ' + a : ''}`]); else if (a != null) st.push(['Kor', a + ' éves']);
  if (z) st.push(['Csillagjegy', `${z.sym}︎ ${z.name} · ${z.el}`]);
  if (c.h) st.push(['Magasság', c.h + ' cm']);
  if (c.w) st.push(['Súly', c.w + ' kg']);
  if (c.sp) st.push(['Faj', c.sp]);
  if (c.trBy) st.push(['Átváltoztatta', c.trBy]);
  if (c.home) st.push(['Lakhely', c.home, 1]);
  if (c.blood) st.push(['Származás', c.blood, 1]);
  const i = S.pfList.indexOf(c.id), n = S.pfList.length;
  const o = S.owner ? ownerOf(c) : null, p = S.owner ? privOf(c) : {};
  const note = S.owner && S.priv && S.priv.notes ? S.priv.notes[c.id] : '';
  $('#pf').innerHTML = `<div class="scrim"></div><div class="pf">
    <div class="pf-art"><div class="glow" style="background-image:url('${esc(th(big, 360, 0))}')"></div>${img(big, 900, 0, 'big', true)}
      ${sk.length > 1 ? `<div class="pf-skins" aria-label="Skinek">${sk.map((u, k) => `<button data-skin="${k}" class="${k === S.pfSkin ? 'on' : ''}" aria-label="Skin ${k + 1}">${img(u, 52, 70)}</button>`).join('')}</div>` : ''}</div>
    <div class="pf-body">
      <div class="stage">${esc(V.label)} · ${esc(FRAME[t.fr])}${c.book ? ' · ' + esc(c.book) : ''}</div>
      <h1 class="pf-name foil">${esc(c.n)}</h1>
      <div class="pf-fc">${c.fc ? `arcát kölcsönzi <b>${esc(c.fc)}</b>` : 'FC még nincs megadva'}</div>
      <div class="pf-tier" style="--tc:${t.col}"><span class="medal">${esc(t.rn)}</span><div><b>${esc(t.name)}${c.gold ? ' <span class="star">★ Kiemelten fix</span>' : ''}</b>${t.sub ? `<small>${esc(t.sub)}</small>` : ''}</div></div>
      <div class="pf-act">
        <button class="btn gold" data-nav data-pick="${esc(c.id)}">Kiválasztom</button>
        ${url(c.link) ? `<a class="btn" data-nav href="${esc(url(c.link))}" target="_blank" rel="noopener"><svg><use href="#i-link"/></svg>Karakterlap</a>` : ''}
        ${url(c.tt) ? `<button class="btn" data-nav data-vid="${esc(c.id)}"><svg><use href="#i-play"/></svg>Edit</button>` : ''}
        ${S.owner ? `<button class="btn" data-nav data-edit="${esc(c.id)}"><svg><use href="#i-pen"/></svg>Szerkesztés</button>` : ''}
      </div>
      <dl class="stats">${st.map(s => `<div class="${s[2] ? 'wide' : ''}"><dt>${esc(s[0])}</dt><dd>${esc(s[1])}</dd></div>`).join('')}</dl>
      <div class="pf-tags">${c.t.map(chip).join('')}</div>
      ${c.q ? `<blockquote class="pf-q">${esc(c.q)}</blockquote>` : ''}
      <p class="pf-d">${esc(c.d)}</p>
      ${S.owner ? `<section class="panel pf-own"><h3>Csak neked</h3><p>${o ? `${esc(o.icon)} ${esc(o.to || o.name)} megy` : ''} · ${c.link ? 'van karakterlapja' : p.x ? 'még nincs karakterlapja' : 'lap van, link hiányzik'}</p>${note ? `<p>${esc(note)}</p>` : ''}</section>` : ''}
    </div>
    ${n > 1 ? `<button class="pf-nav l" data-step="-1" aria-label="Előző lány">‹</button><button class="pf-nav r" data-step="1" aria-label="Következő lány">›</button>` : ''}
    <button class="x" data-close aria-label="Bezárás">×</button></div>`;
  setBg(big);
}
function pfStep(d) {
  const L = S.pfList || [], i = L.indexOf(S.pfId); if (L.length < 2) return;
  S.pfId = L[(i + d + L.length) % L.length]; S.pfSkin = 0; addRecent(S.pfId); renderProfile(); SND.play('move');
  history.replaceState(null, '', '#k-' + S.pfId);
}
$('#pf').addEventListener('click', e => {
  if (e.target.closest('[data-close]') || e.target.classList.contains('scrim')) { closeOv('pf'); return; }
  const s = e.target.closest('[data-step]'); if (s) { pfStep(+s.dataset.step); return; }
  const k = e.target.closest('[data-skin]'); if (k) { S.pfSkin = +k.dataset.skin; renderProfile(); SND.play('tab'); }
});

/* ───────── könyves hősnő / foglalt FC lap ───────── */
function openMini(kind, ref) {
  let nm, sub, im, t, extra = '', tag = '';
  if (kind === 'bk') { const [bi, ii] = ref.split(':').map(Number), b = S.data.books[bi], it = b && b.items[ii]; if (!it) return; nm = it.n; im = it.img; tag = BKIND[b.kind]; sub = it.fc ? `arcát kölcsönzi <b>${esc(it.fc)}</b>` : 'FC még nincs'; extra = `<dl class="stats"><div class="wide"><dt>Könyv</dt><dd>${esc(b.book)}</dd></div><div class="wide"><dt>Foglalás</dt><dd>${esc(BKIND[b.kind])}</dd></div></dl>${it.q ? `<blockquote class="pf-q">${esc(it.q)}</blockquote>` : ''}`; $('#app').dataset.world = 'book'; }
  else { const r = S.data.reserved[+ref]; if (!r) return; nm = r.fc; im = r.img; t = tierOf(r.cf); tag = 'Foglalt FC'; sub = r.wait ? 'Sorit / filmet várok vele' : 'Még nincs hozzá karakter'; extra = `<div class="pf-tier" style="--tc:${t.col}"><span class="medal">${esc(t.rn)}</span><div><b>${esc(t.name)}</b>${t.sub ? `<small>${esc(t.sub)}</small>` : ''}</div></div>`; $('#app').dataset.world = 'res'; }
  $('#pf').innerHTML = `<div class="scrim"></div><div class="pf"><div class="pf-art">${url(im) ? `<div class="glow" style="background-image:url('${esc(th(im, 360, 0))}')"></div>${img(im, 900, 0, 'big', true)}` : `<span class="mono" style="font-size:140px">${esc(ini(nm))}</span>`}</div>
    <div class="pf-body"><div class="stage">${esc(tag)}</div><h1 class="pf-name foil">${esc(nm)}</h1><div class="pf-fc">${sub}</div>${extra}
    ${S.owner ? `<div class="pf-act"><a class="btn" data-nav href="#szerkeszto" data-close><svg><use href="#i-pen"/></svg>Szerkesztés a Szerkesztőben</a></div>` : ''}</div>
    <button class="x" data-close aria-label="Bezárás">×</button></div>`;
  S.pfId = null; openOv('pf'); SND.play('open'); setBg(im);
  $('#pf')._onclose = () => { $('#app').dataset.world = VIEWS[S.view].key; };
  setTimeout(() => { const b = $('#pf .x'); if (b) b.focus(); }, 40);
}

/* ───────── READY ───────── */
function openReady(id) {
  const c = S.byId.get(id); if (!c) return;
  const r = url(c.ready || c.big), g = url(c.big || c.ready);
  $('#ready').innerHTML = `<div class="rd"><div class="rg" style="background-image:url('${esc(th(g, 400, 0))}')"></div>${img(r, 1100, 0, 'ri', true)}<div class="sweep"></div><div class="bars"></div>
    <div class="rt"><div class="p1r"><span class="pb">P1</span>Kiválasztottad</div><div class="big">READY</div><div class="who">${esc(c.n)}</div><div class="sub">${esc(c.fc || '')}</div>
    <div class="ra">${url(c.tt) ? `<button class="btn gold" data-nav data-vid="${esc(c.id)}"><svg><use href="#i-play"/></svg>Start game</button>` : `<button class="btn" disabled>Edit hamarosan</button>`}<button class="btn" data-nav data-open="${esc(c.id)}">Adatlap</button><button class="btn" data-nav data-close>Vissza</button></div></div></div>`;
  openOv('ready'); SND.play('ready');
  setTimeout(() => { const b = $('#ready [data-vid]') || $('#ready [data-open]'); if (b) b.focus(); }, 900);
}
$('#ready').addEventListener('click', e => { if (e.target.closest('[data-close]')) closeOv('ready'); });

/* ───────── videó-edit ───────── */
function embedOf(u) {
  u = url(u); if (!u) return null;
  let m = /tiktok\.com\/.*\/video\/(\d+)/.exec(u); if (m) return { src: 'https://www.tiktok.com/embed/v2/' + m[1], tall: 1 };
  m = /(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|shorts\/|embed\/))([\w-]{6,})/.exec(u); if (m) return { src: 'https://www.youtube.com/embed/' + m[1] + '?autoplay=1&rel=0', tall: /shorts/.test(u) };
  if (/\.(mp4|webm|mov)(\?|$)/i.test(u)) return { video: u, tall: 1 };
  return null;
}
function openVideo(id) {
  const c = S.byId.get(id); if (!c || !url(c.tt)) return;
  const e = embedOf(c.tt), u = url(c.tt);
  $('#cine').innerHTML = `<div class="scrim" data-close></div><div class="cv"><div><div class="frame${e && !e.tall ? ' wide' : ''}">${e ? (e.video ? `<video src="${esc(e.video)}" controls autoplay playsinline></video>` : `<iframe src="${esc(e.src)}" allow="autoplay; encrypted-media; fullscreen" allowfullscreen title="${esc(c.n)} edit"></iframe>`) : `<div class="empty">Ezt a linket itt nem lehet lejátszani.</div>`}</div>
    <div class="cvl"><a class="btn sm" href="${esc(u)}" target="_blank" rel="noopener" data-nav>Megnyitás új lapon</a></div></div></div><button class="x" data-close aria-label="Bezárás">×</button>`;
  openOv('cine'); SND.play('open');
}
$('#cine').addEventListener('click', e => { if (e.target.closest('[data-close]')) closeOv('cine'); });

/* ───────── KERESŐ ───────── */
function openSearch() {
  $('#search').innerHTML = `<div class="scrim" data-close></div><div class="sbox"><label class="sin"><svg><use href="#i-search"/></svg><input id="sq" placeholder="Kit keresel?" autocomplete="off" spellcheck="false" aria-label="Keresés"><span class="k">Esc</span></label><div class="sres" id="sres"></div></div>`;
  openOv('search'); SND.play('open');
  const q = $('#sq'), r = $('#sres');
  const run = () => {
    const v = norm(q.value);
    if (!v) { r.innerHTML = `<h5>Legutóbb nézted</h5>` + (S.recent.map(id => S.byId.get(id)).filter(Boolean).slice(0, 8).map(c => `<button class="li" data-nav data-open="${esc(c.id)}">${av(c)}<span><b>${esc(c.n)}</b><small>${esc(c.fc)}</small></span></button>`).join('') || '<p class="empty">Írj be egy nevet, FC-t, csapatot vagy könyvet.</p>'); return; }
    const C = S.all.filter(c => norm([c.n, c.fc, c.home, c.t.join(' '), c.book].join(' ')).includes(v)).slice(0, 30);
    const R = S.data.reserved.map((x, i) => ({ ...x, i })).filter(x => norm(x.fc).includes(v)).slice(0, 12);
    const B = []; S.data.books.forEach((b, bi) => b.items.forEach((it, ii) => { if (norm(b.book + ' ' + it.n + ' ' + it.fc).includes(v)) B.push({ ...it, book: b.book, k: bi + ':' + ii }); }));
    r.innerHTML = (C.length ? `<h5>Lányok · ${C.length}</h5>` + C.map(c => `<button class="li" data-nav data-open="${esc(c.id)}">${av(c)}<span><b>${esc(c.n)}</b><small>${esc(c.fc)} · ${c.world === 'magic' ? 'Varázsvilág' : 'Embervilág'}</small></span><span class="wi">${esc(tierOf(c.cf).rn)}</span></button>`).join('') : '')
      + (R.length ? `<h5>Foglalt FC-k · ${R.length}</h5>` + R.map(x => `<button class="li" data-nav data-res="${x.i}"><span class="av"><span class="mono">${esc(ini(x.fc))}</span>${img(x.img, 76, 76)}</span><span><b>${esc(x.fc)}</b><small>${esc(tierOf(x.cf).name)}</small></span></button>`).join('') : '')
      + (B.length ? `<h5>Könyvtár · ${B.length}</h5>` + B.slice(0, 14).map(x => `<button class="li" data-nav data-bk="${x.k}"><span class="av"><span class="mono">${esc(ini(x.n))}</span>${img(x.img, 76, 76)}</span><span><b>${esc(x.n)}</b><small>${esc(x.book)}${x.fc ? ' · ' + esc(x.fc) : ''}</small></span></button>`).join('') : '')
      || '<p class="empty">Nincs találat. Próbáld a face claim nevével vagy egy csapattal.</p>';
  };
  run(); q.addEventListener('input', run); setTimeout(() => q.focus(), 30);
  q.addEventListener('keydown', e => { if (e.key === 'ArrowDown') { e.preventDefault(); const f = r.querySelector('[data-nav]'); if (f) f.focus(); } if (e.key === 'Enter') { const f = r.querySelector('[data-nav]'); if (f) f.click(); } });
}
$('#search').addEventListener('click', e => { if (e.target.closest('[data-close]')) closeOv('search'); });

/* ───────── SORSOLÓ ───────── */
function openRandom(scope) {
  S.rScope = scope || (S.view === 'varazs' ? 'magic' : S.view === 'ember' ? 'human' : 'all');
  const own = S.owner && owners().length;
  $('#rnd').innerHTML = `<div class="scrim" data-close></div><div class="rb">
    <div class="seg" id="rsc">${[['all', 'Mindkét világ'], ['human', 'Embervilág'], ['magic', 'Varázsvilág']].map(([k, l]) => `<button data-k="${k}" class="${S.rScope === k ? 'on' : ''}">${l}</button>`).join('')}</div>
    ${own ? `<div class="seg" id="rown">${[['', 'Bárki']].concat(owners().map((o, i) => [String(i), o.icon + ' ' + (o.dat || o.name)])).map(([k, l]) => `<button data-k="${k}" class="${(S.rOwn || '') === k ? 'on' : ''}">${esc(l)}</button>`).join('')}<button data-x class="${S.rNoSheet ? 'on' : ''}">csak lap nélküliek</button></div>` : ''}
    <div class="reel" id="reel"><div class="ri2"><span class="mono" id="rmono"></span><img id="rimg" alt=""></div></div>
    <div class="rname" id="rname"><small>Pörgetés…</small></div>
    <div class="racts" id="racts"></div></div><button class="x" data-close aria-label="Bezárás">×</button>`;
  openOv('rnd'); spin();
}
function rPool() {
  let L = S.rScope === 'all' ? S.all : S.list[S.rScope];
  if (S.owner && S.rOwn !== undefined && S.rOwn !== '') { const o = owners()[+S.rOwn]; L = L.filter(c => ownerOf(c) === o); }
  if (S.owner && S.rNoSheet) L = L.filter(c => privOf(c).x);
  return L;
}
function spin() {
  const L = rPool(), reel = $('#reel'), im = $('#rimg'), nm = $('#rname'), ac = $('#racts');
  clearTimeout(S.rT);
  if (!L.length) { nm.innerHTML = '<small>Ebben a szűrésben nincs lány.</small>'; ac.innerHTML = ''; return; }
  const win = L[Math.floor(Math.random() * L.length)], steps = 22; let k = 0;
  reel.classList.add('spin'); reel.classList.remove('done'); ac.innerHTML = ''; nm.innerHTML = '<small>Pörgetés…</small>';
  const step = () => {
    const c = k >= steps ? win : L[Math.floor(Math.random() * L.length)];
    $('#rmono').textContent = ini(c.n); im.style.visibility = 'visible'; im.onerror = () => { im.style.visibility = 'hidden'; }; im.src = th(c.ready || c.big, 300, 450);
    SND.play('tick');
    if (k++ < steps) { S.rT = setTimeout(step, 45 + 360 * Math.pow(k / steps, 3)); return; }
    reel.classList.remove('spin'); reel.classList.add('done'); SND.play('win');
    nm.innerHTML = `<b class="foil">${esc(win.n)}</b><small>${esc(win.fc)} · ${esc(tierOf(win.cf).name)}</small>`;
    ac.innerHTML = `<button class="btn" data-nav data-again><svg><use href="#i-dice"/></svg>Újra</button><button class="btn" data-nav data-open="${esc(win.id)}">Adatlap</button><button class="btn gold" data-nav data-pick="${esc(win.id)}">Kiválasztom</button>`;
    setBg(win.big); setTimeout(() => { const b = ac.querySelector('[data-pick]'); if (b) b.focus(); }, 30);
  };
  step();
}
$('#rnd').addEventListener('click', e => {
  if (e.target.closest('[data-close]')) { clearTimeout(S.rT); closeOv('rnd'); return; }
  if (e.target.closest('[data-again]')) { spin(); return; }
  const a = e.target.closest('#rsc [data-k]'); if (a) { S.rScope = a.dataset.k; $$('#rsc button').forEach(x => x.classList.toggle('on', x === a)); spin(); return; }
  const o = e.target.closest('#rown [data-k]'); if (o) { S.rOwn = o.dataset.k; $$('#rown [data-k]').forEach(x => x.classList.toggle('on', x === o)); spin(); return; }
  const x = e.target.closest('#rown [data-x]'); if (x) { S.rNoSheet = !S.rNoSheet; x.classList.toggle('on', S.rNoSheet); spin(); }
});

/* ───────── közös kattintások ───────── */
document.addEventListener('click', e => {
  const t = e.target;
  let b = t.closest('[data-pick]'); if (b) { e.preventDefault(); closeOv('rnd', 1); openReady(b.dataset.pick); return; }
  b = t.closest('[data-open]'); if (b) { e.preventDefault(); closeOv('ready', 1); closeOv('rnd', 1); closeOv('search', 1); SND.play('select'); openProfile(b.dataset.open, b.closest('#pf') ? S.pfList : null); return; }
  b = t.closest('[data-vid]'); if (b) { e.preventDefault(); openVideo(b.dataset.vid); return; }
  b = t.closest('[data-edit]'); if (b) { e.preventDefault(); KT.edit && KT.edit(b.dataset.edit); return; }
  b = t.closest('[data-bk]'); if (b) { e.preventDefault(); closeOv('search', 1); openMini('bk', b.dataset.bk); return; }
  b = t.closest('[data-res]'); if (b) { e.preventDefault(); closeOv('search', 1); openMini('res', b.dataset.res); return; }
  b = t.closest('[data-rand]'); if (b) { e.preventDefault(); openRandom(b.dataset.rand); return; }
  b = t.closest('#pf [data-close]'); if (b) { closeOv('pf'); }
});
$('#tSearch').onclick = openSearch;
$('#tRandom').onclick = () => openRandom();
$('#tMusic').onclick = () => { SND.init(); setMusic(!SND.music); toast(SND.music ? 'Háttérzene bekapcsolva' : 'Háttérzene kikapcsolva'); };
$('#tSfx').onclick = () => { SND.init(); setSfx(!SND.on); SND.play('select'); };
$('#tLock').onclick = () => { if (S.owner) go('szerkeszto'); else KT.openLock && KT.openLock(); };
$('#nav').addEventListener('click', () => SND.init());

/* ───────── térbeli navigáció (nyilak, kontroller) ───────── */
const visible = el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && el.offsetParent !== null; };
function scope() { const top = S.stack[S.stack.length - 1]; return top ? document.getElementById(top) : $('#app'); }
function navMove(dir) {
  const sc = scope(), els = $$('[data-nav]', sc).filter(visible);
  if (!els.length) return;
  let cur = document.activeElement;
  if (!els.includes(cur)) { const f = sc.querySelector('.card.cur') || sc.querySelector('.tile.big') || els[0]; focusEl(f); return; }
  const r = cur.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, H = dir === 'left' || dir === 'right';
  let best = null, bd = Infinity;
  for (const e of els) {
    if (e === cur) continue;
    const q = e.getBoundingClientRect(), dx = q.left + q.width / 2 - cx, dy = q.top + q.height / 2 - cy;
    if ((dir === 'left' && dx > -4) || (dir === 'right' && dx < 4) || (dir === 'up' && dy > -4) || (dir === 'down' && dy < 4)) continue;
    const main = H ? Math.abs(dx) : Math.abs(dy), cross = H ? Math.abs(dy) : Math.abs(dx);
    const d = main + cross * (H ? 3 : 1.6);
    if (d < bd) { bd = d; best = e; }
  }
  if (best) focusEl(best);
}
function focusEl(el) { if (!el) return; el.focus({ preventScroll: true }); el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); SND.play('move'); }
function cycleView(d) { const o = order(), i = o.indexOf(S.view); go(o[(i + d + o.length) % o.length]); }
const typing = () => { const a = document.activeElement; return a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable); };
document.addEventListener('keydown', e => {
  if (!$('#start').hidden && !$('#start').classList.contains('bye')) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); startGame(true); } return; }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key;
  if (k === 'Escape') { if (typing() && document.activeElement.id !== 'sq') { document.activeElement.blur(); return; } e.preventDefault(); back(); return; }
  if (typing()) return;
  const top = S.stack[S.stack.length - 1];
  if (top === 'ed' || top === 'lock' || top === 'ask') { const m2 = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' }; if (m2[k] && top === 'ask') { e.preventDefault(); navMove(m2[k]); } return; }
  const map = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };
  if (map[k]) { e.preventDefault(); if (S.stack.includes('pf') && !S.stack.includes('ed') && S.stack[S.stack.length - 1] === 'pf' && (k === 'ArrowLeft' || k === 'ArrowRight') && !document.activeElement.closest('.pf-act,.pf-skins')) { pfStep(k === 'ArrowLeft' ? -1 : 1); return; } navMove(map[k]); return; }
  if (k === 'Backspace') { e.preventDefault(); back(); return; }
  if (k === '/' || k === 'f' || k === 'F') { e.preventDefault(); openSearch(); return; }
  if (k === 'r' || k === 'R') { e.preventDefault(); openRandom(); return; }
  if (k === 'm' || k === 'M') { setSfx(!SND.on); return; }
  if (S.stack.length) { if ((k === 'c' || k === 'C') && S.stack.includes('pf')) { const c = S.byId.get(S.pfId); if (c) { S.pfSkin = (S.pfSkin + 1) % Math.max(1, skins(c).length); renderProfile(); } } return; }
  if (k === 'q' || k === 'Q' || k === 'PageUp') { e.preventDefault(); cycleView(-1); return; }
  if (k === 'e' || k === 'E' || k === 'PageDown') { e.preventDefault(); cycleView(1); return; }
  if (k === 'h' || k === 'H') { go('fomenu'); }
});
/* kontroller (Xbox / PlayStation) */
const PAD = { prev: [], t: {}, raf: 0 };
function padLoop() {
  const ps = navigator.getGamepads ? Array.from(navigator.getGamepads()).filter(Boolean) : [];
  if (!ps.length) { PAD.raf = 0; return; }
  const g = ps[0], now = performance.now(), b = i => !!(g.buttons[i] && g.buttons[i].pressed);
  const ax = g.axes[0] || 0, ay = g.axes[1] || 0;
  const dirs = { up: b(12) || ay < -.55, down: b(13) || ay > .55, left: b(14) || ax < -.55, right: b(15) || ax > .55 };
  for (const d in dirs) {
    if (dirs[d]) { const t = PAD.t[d]; if (!t) { PAD.t[d] = now + 320; padUse(); padDir(d); } else if (now > t) { PAD.t[d] = now + 105; padDir(d); } }
    else PAD.t[d] = 0;
  }
  const btn = [0, 1, 2, 3, 4, 5, 9].map(b);
  const was = PAD.prev; PAD.prev = btn;
  const press = i => btn[i] && !was[i];
  if (press(0)) { padUse(); if (!$('#start').classList.contains('bye')) startGame(true); else { const a = document.activeElement; if (a && a !== document.body) a.click(); else navMove('down'); } }
  if (press(1)) { padUse(); back(); }
  if (press(2)) { padUse(); openSearch(); }
  if (press(3)) { padUse(); openRandom(); }
  if (press(4) && !S.stack.length) { padUse(); cycleView(-1); }
  if (press(5) && !S.stack.length) { padUse(); cycleView(1); }
  if (press(6)) { padUse(); go('fomenu'); }
  PAD.raf = requestAnimationFrame(padLoop);
}
function padDir(d) { if (S.stack[S.stack.length - 1] === 'pf' && (d === 'left' || d === 'right') && !document.activeElement.closest('.pf-act')) { pfStep(d === 'left' ? -1 : 1); return; } navMove(d); }
function padUse() { if (!S.pad) { S.pad = true; hints(); } }
window.addEventListener('gamepadconnected', () => { toast('Kontroller csatlakoztatva · jó játékot!', 'ok'); if (!PAD.raf) PAD.raf = requestAnimationFrame(padLoop); });
window.addEventListener('mousemove', () => { if (S.pad) { S.pad = false; hints(); } }, { passive: true });

/* ───────── gombsúgó ───────── */
function hints() {
  const P = S.pad, k = (a, b) => P ? `<span class="k pad ${a}">${b}</span>` : `<span class="k">${a}</span>`;
  const pf = S.stack.includes('pf');
  const items = P ? [[k('pa', 'A'), 'Kiválaszt'], [k('pb', 'B'), 'Vissza'], [k('px', 'X'), 'Keresés'], [k('py', 'Y'), 'Véletlen'], ['<span class="k">LB</span><span class="k">RB</span>', 'Világváltás']]
    : [['<span class="k">←</span><span class="k">→</span><span class="k">↑</span><span class="k">↓</span>', 'Lépkedés'], [k('Enter'), 'Kiválaszt'], [k('Esc'), 'Vissza'], [k('/'), 'Keresés'], [k('R'), 'Véletlen'], [pf ? k('C') : '<span class="k">Q</span><span class="k">E</span>', pf ? 'Skin' : 'Világváltás']];
  const end = S.owner ? `<span class="end" style="color:#ffd36b">Szerkesztő mód${KT.changes && KT.changes() ? ' · ' + KT.changes() + ' mentetlen változás' : ''}</span>` : `<span class="end">${S.all.length} lány · ${S.data.reserved.length} foglalt FC · ${S.data.books.length} könyv</span>`;
  $('#hints').innerHTML = items.map(x => `<span>${x[0]}${x[1]}</span>`).join('') + end;
  const p1 = $('#p1'); p1.classList.toggle('owner', S.owner);
  const lk = $('#tLock'); lk.querySelector('use').setAttribute('href', S.owner ? '#i-unlock' : '#i-lock'); lk.classList.toggle('on', S.owner); lk.title = S.owner ? 'Szerkesztő' : 'Szerkesztő mód';
}
KT.hints = hints;

/* ───────── kezdőképernyő ───────── */
function startWall() {
  const pool = S.all.filter(c => url(c.ready || c.big)), rows = [];
  for (let r = 0; r < 3; r++) { const pick = []; for (let i = 0; i < 12; i++) pick.push(pool[(hsh('w' + r + i + today().toDateString()) % pool.length)]); rows.push(pick.concat(pick)); }
  $('#stWall').innerHTML = LITE ? '' : rows.map(r => `<div class="st-row">${r.map(c => `<img src="${esc(th(c.ready || c.big, 150, 225))}" alt="" loading="lazy" onerror="this.remove()">`).join('')}</div>`).join('');
  $('#stCount').textContent = `${S.all.length} lány · ${S.data.books.length} könyv · ${S.data.reserved.length} foglalt FC`;
}
function startGame(withSound) {
  const st = $('#start'); if (st.classList.contains('bye')) return;
  if (withSound) { SND.init(); SND.play('ready'); if (SND.music) setMusic(true); }
  st.classList.add('bye'); try { sessionStorage.setItem('kt-started', '1'); } catch (e) {}
  setTimeout(() => { st.hidden = true; const f = $('#view [data-nav]'); if (f) f.focus({ preventScroll: true }); }, 700);
}
$('#stGo').onclick = () => startGame(true);
$('#stMute').onclick = () => { SND.on = false; SND.music = false; $('#tSfx').classList.remove('on'); startGame(false); };

/* ───────── indulás ───────── */
derive();
setSfx(SND.on); $('#tMusic').classList.toggle('on', SND.music);
window.addEventListener('hashchange', route);
route();
startWall();
let started = false; try { started = sessionStorage.getItem('kt-started') === '1'; } catch (e) {}
if (started || location.hash.startsWith('#k-')) { $('#start').classList.add('bye'); $('#start').hidden = true; }
else setTimeout(() => $('#stGo').focus(), 100);
document.addEventListener('pointerdown', () => SND.init(), { once: true });
const sc = document.createElement('script'); sc.src = 'assets/szerkeszto.js?v=1'; document.body.appendChild(sc);
})();
