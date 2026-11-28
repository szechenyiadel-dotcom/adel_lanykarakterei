/* ✦ ADÉL LÁNY KARAKTEREI · szerkesztő (csak a tulajdonosnak)
   Jelszóval nyílik: a jelszó a titkosított tervező-adatokat (vault) nyitja ki.
   Mentés: közvetlenül a GitHub-repóba (személyes GitHub-kulccsal, ami csak ebben a böngészőben van), vagy letöltés fájlként. */
(() => {
'use strict';
const KT = window.KT; if (!KT || !KT.S) return;
const S = KT.S;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[„”“"'*]/g, '').trim();
const LS = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
  del(k) { try { localStorage.removeItem(k); } catch (e) {} }
};
const enc = new TextEncoder(), dec = new TextDecoder();
const b64e = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
const b64d = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const DRAFT = 'kt-draft-v1', GH = 'kt-gh', PASS = 'kt-pass';
const REPO = 'szechenyiadel-dotcom/adel_lanykarakterei';
let VK = null, CH = 0, UNDO = [];
KT.changes = () => CH;

/* ───────── titkosítás ───────── */
async function deriveKey(pass, salt, it) {
  const base = await crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: it, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function openWithKey(v, key) { const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64d(v.iv) }, key, b64d(v.ct)); return JSON.parse(dec.decode(pt)); }
async function openVault(v, pass) { const it = v.it || 250000, key = await deriveKey(pass, b64d(v.salt), it); const obj = await openWithKey(v, key); return { obj, vk: { key, salt: v.salt, it } }; }
async function sealVault() {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, VK.key, enc.encode(JSON.stringify(S.priv))));
  return { v: 1, it: VK.it, salt: VK.salt, iv: b64e(iv), ct: b64e(ct) };
}

/* ───────── belépés ───────── */
KT.openLock = () => {
  if (!window.crypto || !crypto.subtle) { KT.toast('Ez a böngésző itt nem tud titkosítani. Nyisd meg az oldalt a https-es címén.', 'bad'); return; }
  const el = $('#lock');
  el.innerHTML = `<div class="scrim" data-x></div><form class="dlg" id="lkf"><h3>Szerkesztő mód</h3>
    <p>A szerkesztés és a tervező csak a jelszavaddal nyílik. A tervező adatai titkosítva vannak a fájlban, így más akkor sem látja őket, ha belenéz.</p>
    <label class="fld"><span>Jelszó</span><input type="password" id="lkp" autocomplete="current-password" required></label>
    <label class="chk"><input type="checkbox" id="lkr"> Maradjak belépve ezen az eszközön</label>
    <div class="err" id="lke"></div>
    <div class="acts"><button type="button" class="btn" data-x>Mégse</button><button class="btn gold" id="lkg">Belépés</button></div></form>`;
  el.querySelectorAll('[data-x]').forEach(b => b.onclick = () => KT.closeOv('lock'));
  $('#lkf').onsubmit = async e => {
    e.preventDefault(); const p = $('#lkp').value, g = $('#lkg'); g.disabled = true; $('#lke').textContent = '';
    try { const r = await openVault(S.data.vault, p); await become(r, p, $('#lkr').checked); KT.closeOv('lock', 1); }
    catch (err) { KT.SND.play('error'); $('#lke').textContent = 'Hibás jelszó.'; const d = $('#lkf'); d.classList.remove('shake'); void d.offsetWidth; d.classList.add('shake'); }
    g.disabled = false;
  };
  KT.openOv('lock'); KT.SND.play('open'); setTimeout(() => $('#lkp').focus(), 40);
};
async function become(r, pass, remember, quiet) {
  VK = r.vk; S.priv = Object.assign({ p: {}, notes: {}, owners: [] }, r.obj);
  S.owner = true; if (remember) LS.set(PASS, pass);
  KT.rerender();
  if (!quiet) { KT.SND.play('win'); KT.toast('Szerkesztő mód bekapcsolva', 'ok'); }
  if (S.pendingView) { const v = S.pendingView; S.pendingView = null; KT.go(v); }
  await checkDraft();
}
function logout() {
  S.owner = false; S.priv = null; VK = null; LS.del(PASS);
  S.data = JSON.parse(JSON.stringify(S.base)); CH = 0; UNDO = [];
  KT.go('fomenu'); KT.rerender(); KT.toast('Kiléptél a szerkesztő módból');
}

/* ───────── vázlat, visszavonás ───────── */
const saveDraft = (() => { let t; return () => { clearTimeout(t); t = setTimeout(async () => { try { const d = JSON.parse(JSON.stringify(S.data)); d.vault = await sealVault(); LS.set(DRAFT, { at: Date.now(), ch: CH, data: d }); } catch (e) {} }, 500); }; })();
async function checkDraft() {
  const d = LS.get(DRAFT, null); if (!d || !d.data) return;
  const ok = await KT.ask({ title: 'Van egy mentetlen vázlatod', text: `${new Date(d.at).toLocaleString('hu-HU')} · ${d.ch} változás, ami még nincs fent a GitHubon. Visszatöltöd?`, yes: 'Visszatöltöm', no: 'Elvetem' });
  if (!ok) { LS.del(DRAFT); return; }
  try { const p = await openWithKey(d.data.vault, VK.key); S.data = d.data; S.priv = Object.assign({ p: {}, notes: {}, owners: [] }, p); CH = d.ch || 1; KT.rerender(); KT.toast('Vázlat visszatöltve', 'ok'); }
  catch (e) { KT.toast('A vázlat egy másik jelszóval készült, ezért nem tudom megnyitni.', 'bad'); }
}
function mutate(fn, soft) {
  UNDO.push(JSON.stringify({ data: S.data, priv: S.priv })); if (UNDO.length > 40) UNDO.shift();
  fn(); CH++; saveDraft();
  if (soft) { KT.derive(); refreshBar(); KT.hints(); } else KT.rerender();
}
function refreshBar() {
  const b = $('.ownbar b'); if (b) b.textContent = CH ? CH + ' mentetlen változás' : 'Minden fent van a GitHubon';
  const u = $('#mUndo'); if (u) u.disabled = !UNDO.length;
  const p = $('#mPub'); if (p) p.disabled = !CH;
}
function undo() {
  const s = UNDO.pop(); if (!s) { KT.toast('Nincs mit visszavonni'); return; }
  const o = JSON.parse(s); S.data = o.data; S.priv = o.priv; CH = Math.max(0, CH - 1); saveDraft(); if (!CH) LS.del(DRAFT); KT.rerender(); KT.toast('Visszavonva');
}
KT.setPriv = (id, patch) => mutate(() => { const p = S.priv.p[id] || (S.priv.p[id] = {}); Object.assign(p, patch); Object.keys(p).forEach(k => { if (!p[k]) delete p[k]; }); if (!Object.keys(p).length) delete S.priv.p[id]; });

/* ───────── karakter szerkesztése ───────── */
const slug = s => norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'karakter';
const F = (id, label, val, o = {}) => `<label class="fld"><span>${label}${o.hint ? ` <em>${o.hint}</em>` : ''}</span>${o.area ? `<textarea id="${id}" rows="${o.rows || 5}">${esc(val)}</textarea>` : `<input id="${id}" type="${o.type || 'text'}" value="${esc(val == null ? '' : val)}"${o.ph ? ` placeholder="${esc(o.ph)}"` : ''}${o.req ? ' required' : ''}>`}</label>`;
KT.edit = (id, world) => {
  if (!S.owner) { KT.openLock(); return; }
  const c = id ? S.byId.get(id) : { id: '', world: world || 'human', n: '', fc: '', t: [], d: '', cf: 2, big: '', ready: '' };
  if (!c) return;
  const p = (id && S.priv.p[id]) || {}, note = (id && S.priv.notes[id]) || '', O = S.priv.owners || [];
  const el = $('#ed');
  el.innerHTML = `<div class="scrim" data-x></div><form class="drawer" id="edf">
    <div class="dhead"><h3>${id ? esc(c.n) : 'Új lány'}</h3><button type="button" class="ib" data-x aria-label="Bezárás">×</button></div>
    <div class="dbody">
      <div class="two"><label class="fld"><span>Világ</span><select id="e-world"><option value="human"${c.world === 'human' ? ' selected' : ''}>Embervilág</option><option value="magic"${c.world === 'magic' ? ' selected' : ''}>Varázsvilág</option></select></label>
        <label class="fld"><span>Cserefaktor</span><select id="e-cf">${KT.TIERS.map(t => `<option value="${t.cf}"${+c.cf === t.cf ? ' selected' : ''}>${esc(t.rn + ' · ' + t.name)}</option>`).join('')}</select></label></div>
      ${F('e-n', 'Név', c.n, { req: 1 })}${F('e-fc', 'Face claim', c.fc)}
      <label class="chk"><input type="checkbox" id="e-gold"${c.gold ? ' checked' : ''}> ★ Kiemelten fix (a kincstár lányai közé kerül)</label>
      <div class="three">${F('e-b', 'Születés', c.b, { ph: 'ÉÉÉÉ-HH-NN' })}${F('e-h', 'Magasság (cm)', c.h, { type: 'number' })}${F('e-w', 'Súly (kg)', c.w, { type: 'number' })}</div>
      ${F('e-home', 'Lakhely', c.home)}
      ${F('e-t', 'Csapatok, hovatartozás', (c.t || []).join(', '), { hint: 'vesszővel elválasztva' })}
      ${F('e-d', 'Leírás', c.d, { area: 1, rows: 8 })}
      <h4>Képek</h4>
      <div class="prev" id="e-prev"></div>
      ${F('e-ready', 'READY-kép', c.ready, { hint: 'a kártyán és a READY-képernyőn' })}
      ${F('e-big', 'Nagy kép', c.big, { hint: 'az adatlap tetején' })}
      ${F('e-gif', 'GIF', c.gif, { hint: 'nem kötelező, rámutatáskor mozog' })}
      ${F('e-alt', 'További skinek', (c.alt || []).join('\n'), { area: 1, rows: 3, hint: 'soronként egy link' })}
      <h4>Linkek</h4>
      ${F('e-link', 'Karakterlap', c.link, { ph: (S.data.settings && S.data.settings.sheetBase) || 'https://' })}
      ${F('e-tt', 'Videó-edit', c.tt, { hint: 'TikTok, YouTube vagy .mp4' })}
      <h4>Extrák</h4>
      <div class="two">${F('e-book', 'Könyv', c.book, { hint: 'ha könyves karakter' })}${F('e-sp', 'Faj', c.sp, { hint: 'pl. tribrid' })}</div>
      <div class="two">${F('e-tr', 'Átváltozás kora', c.tr, { type: 'number', hint: 'vámpíroknál' })}${F('e-trBy', 'Ki vagy mi által', c.trBy)}</div>
      ${F('e-blood', 'Származás megjegyzés', c.blood)}${F('e-q', 'Idézet', c.q)}
      <h4>Csak neked · titkosítva</h4>
      ${O.length ? `<div class="seg" id="e-own">${O.map((o, i) => `<button type="button" data-i="${i}" class="${(p.nita ? 0 : 1) === i ? 'on' : ''}">${esc(o.icon + ' ' + (o.to || o.name))}</button>`).join('')}</div>` : ''}
      <label class="chk"><input type="checkbox" id="e-x"${p.x ? ' checked' : ''}> Még nincs karakterlapja</label>
      ${F('e-note', 'Privát jegyzet', note, { area: 1, rows: 3 })}
    </div>
    <div class="dfoot">${id ? `<button type="button" class="btn danger" id="e-del"><svg><use href="#i-trash"/></svg>Törlés</button>` : ''}<span class="grow"></span><button type="button" class="btn" data-x>Mégse</button><button class="btn gold">Mentés</button></div></form>`;
  let own = p.nita ? 0 : 1;
  const prev = () => { $('#e-prev').innerHTML = [['e-ready', 'READY'], ['e-big', 'nagy'], ['e-gif', 'GIF']].map(([k, l]) => { const u = $('#' + k).value.trim(); return /^https?:/.test(u) ? `<div><img src="${esc(u)}" alt="" onerror="this.remove()"><small>${l}</small></div>` : ''; }).join(''); };
  prev(); ['e-ready', 'e-big', 'e-gif'].forEach(k => $('#' + k).addEventListener('change', prev));
  el.querySelectorAll('[data-x]').forEach(b => b.onclick = () => KT.closeOv('ed'));
  const os = $('#e-own'); if (os) os.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (!b) return; own = +b.dataset.i; $$('#e-own button').forEach(x => x.classList.toggle('on', x === b)); });
  const del = $('#e-del'); if (del) del.onclick = async () => {
    if (!(await KT.ask({ title: 'Törlöd ' + c.n + ' lapját?', text: 'A törlés a feltöltéskor kerül a GitHubra; addig a Visszavonással visszahozhatod.', yes: 'Törlés', danger: 1 }))) return;
    mutate(() => { S.data.characters = S.data.characters.filter(x => x.id !== id); delete S.priv.p[id]; delete S.priv.notes[id]; });
    KT.closeOv('ed', 1); KT.closeOv('pf', 1); KT.toast(c.n + ' törölve · a Szerkesztőben töltheted fel');
  };
  $('#edf').onsubmit = e => {
    e.preventDefault();
    const v = k => $('#e-' + k).value.trim(), num = k => { const x = parseInt(v(k), 10); return isNaN(x) ? null : x; };
    const n = v('n'); if (!n) { $('#e-n').focus(); return; }
    const o = { world: v('world'), n, fc: v('fc'), t: v('t').split(',').map(s => s.trim()).filter(Boolean), d: v('d'), cf: +v('cf'), big: v('big'), ready: v('ready') || v('big') };
    const opt = { b: v('b'), h: num('h'), w: num('w'), home: v('home'), link: v('link'), tt: v('tt'), gif: v('gif'), book: v('book'), sp: v('sp'), tr: num('tr'), trBy: v('trBy'), blood: v('blood'), q: v('q') };
    const alt = v('alt').split('\n').map(s => s.trim()).filter(Boolean);
    const gold = $('#e-gold').checked, x = $('#e-x').checked, nt = v('note');
    let cid = id;
    mutate(() => {
      let t = id ? S.data.characters.find(q => q.id === id) : null;
      if (!t) {
        let s0 = slug(n), s1 = s0, k = 2; while (S.data.characters.some(q => q.id === s1)) s1 = s0 + '-' + k++;
        t = { id: s1 }; cid = s1;
        const L = S.data.characters; let at = -1; L.forEach((q, i) => { if (q.world === o.world) at = i; });
        L.splice(at + 1, 0, t);
      }
      Object.assign(t, o);
      Object.keys(opt).forEach(k => { if (opt[k] === null || opt[k] === '') delete t[k]; else t[k] = opt[k]; });
      if (alt.length) t.alt = alt; else delete t.alt;
      if (gold) t.gold = true; else delete t.gold;
      const p2 = S.priv.p[cid] || {}; if (own === 0 && (S.priv.owners || []).length) p2.nita = 1; else delete p2.nita; if (x) p2.x = 1; else delete p2.x;
      if (Object.keys(p2).length) S.priv.p[cid] = p2; else delete S.priv.p[cid];
      if (nt) S.priv.notes[cid] = nt; else delete S.priv.notes[cid];
    });
    KT.closeOv('ed', 1); KT.SND.play('save');
    KT.toast((id ? 'Mentve' : 'Hozzáadva') + ' a vázlatba · a Szerkesztőben töltheted fel a GitHubra', 'ok');
    if (!id) KT.openProfile(cid);
  };
  KT.openOv('ed'); KT.SND.play('open'); setTimeout(() => $('#e-n').focus(), 60);
};

/* ───────── fájl és GitHub ───────── */
const HEAD = '/* ✦ ADÉL LÁNY KARAKTEREI · ADATOK ✦\n   Ezt a fájlt az app szerkesztője írja (Szerkesztő → Feltöltés a GitHubra). Kézzel is szerkeszthető, de vigyázz a JSON-formára.\n   A „vault” rész titkosított (Tervező: ki kihez megy, kinek nincs még lapja) – csak a jelszóval nyitható. */\n';
function serialize(d) { const j = JSON.stringify(d).replace(/</g, '\\u003c'); return HEAD + 'window.KT_DATA=' + j.replace(/,"(characters|reserved|books|vault)":/g, ',\n"$1":').replace(/\},\{"id":/g, '},\n{"id":') + ';\n'; }
async function buildFile() { const d = JSON.parse(JSON.stringify(S.data)); d.updated = new Date().toISOString().slice(0, 10); d.vault = await sealVault(); return { d, text: serialize(d) }; }
const ghCfg = () => Object.assign({ token: '', repo: REPO, branch: 'main', path: 'data/karakterek.js' }, LS.get(GH, {}));
const ghHead = t => ({ Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + t, 'X-GitHub-Api-Version': '2022-11-28' });
const ghErr = (st, what) => ({ 401: 'A GitHub-kulcs érvénytelen vagy lejárt. Készíts újat, és másold be a GitHub-kapcsolat fülön.', 403: 'A kulcsnak nincs írási joga ehhez a repóhoz. A kulcsnál a Contents jog legyen „Read and write”.', 404: 'Nem találom a repót, az ágat vagy a fájlt. Nézd át a GitHub-kapcsolat adatait.', 409: 'Közben valahonnan más is mentett. Nyomd meg újra a feltöltést.', 422: 'A GitHub nem fogadta el a fájlt. Nyomd meg újra a feltöltést.' }[st] || `A GitHub hibát jelzett (${st}) ${what || ''}.`);
async function publish(btn) {
  const g = ghCfg();
  if (!g.token) { KT.toast('Előbb add meg a GitHub-kulcsot a GitHub-kapcsolat fülön.', 'bad'); S.mTab = 'gh'; KT.rerender(); return; }
  if (btn) { btn.disabled = true; btn.lastChild.textContent = 'Feltöltés…'; }
  try {
    const { d, text } = await buildFile();
    const api = `https://api.github.com/repos/${g.repo}/contents/${g.path.split('/').map(encodeURIComponent).join('/')}`;
    let sha;
    const r1 = await fetch(api + '?ref=' + encodeURIComponent(g.branch), { headers: ghHead(g.token), cache: 'no-store' });
    if (r1.ok) sha = (await r1.json()).sha; else if (r1.status !== 404) throw new Error(ghErr(r1.status));
    const r2 = await fetch(api, { method: 'PUT', headers: Object.assign({ 'Content-Type': 'application/json' }, ghHead(g.token)), body: JSON.stringify({ message: `Karaktertár frissítése a szerkesztőből (${CH} változás)`, content: b64e(enc.encode(text)), sha, branch: g.branch }) });
    if (!r2.ok) throw new Error(ghErr(r2.status));
    S.data = d; S.base = JSON.parse(JSON.stringify(d)); CH = 0; UNDO = []; LS.del(DRAFT);
    KT.SND.play('save'); KT.toast('Feltöltve a GitHubra. Kb. egy perc, és mindenkinél frissül.', 'ok'); KT.rerender();
  } catch (e) {
    KT.SND.play('error'); KT.toast(e && e.message && !/fetch/i.test(e.message) ? e.message : 'Nincs kapcsolat a GitHubbal. Nézd meg az internetet, és próbáld újra.', 'bad');
    if (btn) { btn.disabled = false; btn.lastChild.textContent = 'Feltöltés a GitHubra'; }
  }
}
async function download() {
  const { text } = await buildFile();
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/javascript' })); a.download = 'karakterek.js';
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 800);
  KT.toast('Letöltve: karakterek.js · ezt a fájlt a repó data mappájába kell feltölteni.');
}
async function importFile(f) {
  const t = await f.text(); let d;
  try { const i = t.indexOf('{'), j = t.lastIndexOf('}'); d = JSON.parse(t.slice(i, j + 1)); } catch (e) { KT.toast('Ez a fájl nem karaktertár-adat.', 'bad'); return; }
  if (!d || !Array.isArray(d.characters)) { KT.toast('Ebben a fájlban nincs karakterlista.', 'bad'); return; }
  if (!(await KT.ask({ title: 'Betöltöd ezt a mentést?', text: `${d.characters.length} karakter, ${(d.reserved || []).length} foglalt FC, ${(d.books || []).length} könyv. A mostani vázlatod helyére kerül; a Visszavonással visszaléphetsz.`, yes: 'Betöltöm' }))) return;
  let p = null; if (d.vault) { try { p = await openWithKey(d.vault, VK.key); } catch (e) {} }
  mutate(() => { S.data = Object.assign({ reserved: [], books: [] }, d); if (p) S.priv = Object.assign({ p: {}, notes: {}, owners: [] }, p); });
  KT.toast(p ? 'Mentés betöltve' : 'Mentés betöltve (a tervező-adatai más jelszóval készültek, ezért a mostaniak maradtak)', 'ok');
}
async function changePass(a, b) {
  if (a.length < 8) { KT.toast('A jelszó legalább 8 karakter legyen.', 'bad'); return false; }
  if (a !== b) { KT.toast('A két jelszó nem egyezik.', 'bad'); return false; }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  VK = { key: await deriveKey(a, salt, 250000), salt: b64e(salt), it: 250000 };
  if (LS.get(PASS, null)) LS.set(PASS, a);
  mutate(() => {});
  KT.toast('Új jelszó beállítva. A következő feltöltéstől ez nyitja a szerkesztőt.', 'ok'); return true;
}

/* ───────── SZERKESZTŐ nézet ───────── */
const TABS = [['chars', 'Karakterek'], ['res', 'Foglalt FC-k'], ['books', 'Könyvtár'], ['gh', 'GitHub-kapcsolat'], ['sec', 'Jelszó és mentések']];
KT.viewManage = el => {
  if (!S.owner) { el.innerHTML = '<div class="v pad"><p class="empty">A szerkesztőhöz lépj be a lakat gombbal.</p></div>'; return; }
  const tab = S.mTab || 'chars', g = ghCfg();
  el.innerHTML = `<div class="v pad">
    <div class="rhead"><div><div class="stage">Csak neked</div><h2 class="h-disp">Szerkesztő</h2><p class="sub">Amit itt módosítasz, az előbb a vázlatodba kerül. A „Feltöltés a GitHubra” gombbal lesz mindenkié.</p></div></div>
    <div class="ownbar"><b>${CH ? CH + ' mentetlen változás' : 'Minden fent van a GitHubon'}</b><span class="sub">${g.token ? 'GitHub-kulcs beállítva' : 'GitHub-kulcs még nincs megadva'}</span><span class="grow"></span>
      <button class="btn sm" data-nav id="mUndo"${UNDO.length ? '' : ' disabled'}><svg><use href="#i-undo"/></svg>Visszavonás</button>
      <button class="btn sm" data-nav id="mDl"><svg><use href="#i-down"/></svg>Letöltés</button>
      <button class="btn sm gold" data-nav id="mPub"${CH ? '' : ' disabled'}><svg><use href="#i-cloud"/></svg><span>Feltöltés a GitHubra</span></button></div>
    <div class="seg" id="mseg" style="margin-top:16px">${TABS.map(([k, l]) => `<button data-k="${k}" class="${tab === k ? 'on' : ''}">${l}</button>`).join('')}</div>
    <div id="mbody" style="margin-top:16px"></div></div>`;
  $('#mUndo').onclick = undo; $('#mDl').onclick = download; $('#mPub').onclick = e => publish(e.currentTarget);
  $('#mseg').addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (!b) return; S.mTab = b.dataset.k; KT.viewManage(el); KT.SND.play('tab'); });
  ({ chars: tChars, res: tRes, books: tBooks, gh: tGh, sec: tSec })[tab]($('#mbody'));
};
function tChars(b) {
  const q = S.mq || '';
  b.innerHTML = `<div class="rhead" style="padding-top:0"><button class="btn gold sm" data-nav data-new="human"><svg><use href="#i-plus"/></svg>Új lány · Embervilág</button><button class="btn gold sm" data-nav data-new="magic"><svg><use href="#i-plus"/></svg>Új lány · Varázsvilág</button><span class="grow"></span>
    <label class="fsearch"><svg><use href="#i-search"/></svg><input id="mq" placeholder="Keresés" value="${esc(q)}" aria-label="Keresés a karakterek között"></label></div><section class="panel"><div id="mlist"></div></section>`;
  const fill = () => {
    const v = norm($('#mq').value); S.mq = $('#mq').value;
    const L = S.data.characters.filter(c => !v || norm(c.n + ' ' + c.fc).includes(v));
    $('#mlist').innerHTML = L.map(c => { const t = KT.tierOf(c.cf); return `<div class="li"><span class="av"><span class="mono">${esc((c.n || '?')[0])}</span>${KT.img(c.ready || c.big, 76, 76)}</span><span><b>${esc(c.n)}</b><small>${esc(c.fc)} · ${c.world === 'magic' ? 'Varázsvilág' : 'Embervilág'} · ${esc(t.rn + ' ' + t.name)}</small></span><span class="tg"><button data-nav data-open="${esc(c.id)}">Adatlap</button><button data-nav data-edit="${esc(c.id)}" class="on">Szerkesztés</button></span></div>`; }).join('') || '<p class="empty">Nincs találat.</p>';
  };
  fill(); $('#mq').addEventListener('input', fill);
  b.addEventListener('click', e => { const n = e.target.closest('[data-new]'); if (n) KT.edit(null, n.dataset.new); });
}
const tierOpts = cf => KT.TIERS.map(t => `<option value="${t.cf}"${+cf === t.cf ? ' selected' : ''}>${esc(t.rn + ' · ' + t.name)}</option>`).join('');
function tRes(b) {
  b.innerHTML = `<div class="rhead" style="padding-top:0"><button class="btn gold sm" data-nav id="rAdd"><svg><use href="#i-plus"/></svg>Új foglalt FC</button><span class="grow"></span><label class="fsearch"><svg><use href="#i-search"/></svg><input id="rq2" placeholder="FC neve" aria-label="Keresés"></label></div>
    <section class="panel"><div class="trow" style="font-size:12px;font-weight:800;color:var(--faint)"><span>FC neve</span><span>Cserefaktor</span><span class="u">Kép link</span><span>Sorira vár</span><span></span></div><div id="rrows"></div></section>`;
  const fill = () => {
    const v = norm($('#rq2').value);
    $('#rrows').innerHTML = S.data.reserved.map((r, i) => ({ r, i })).filter(x => !v || norm(x.r.fc).includes(v)).map(({ r, i }) => `<div class="trow" data-i="${i}"><input class="inp" data-f="fc" value="${esc(r.fc)}" aria-label="FC neve"><select class="inp" data-f="cf" aria-label="Cserefaktor">${tierOpts(r.cf)}</select><input class="inp u" data-f="img" value="${esc(r.img)}" placeholder="https://…" aria-label="Kép link"><label class="chk" style="margin:0"><input type="checkbox" data-f="wait"${r.wait ? ' checked' : ''}> igen</label><button class="del" data-del aria-label="Törlés"><svg width="18" height="18"><use href="#i-trash"/></svg></button></div>`).join('');
  };
  fill(); $('#rq2').addEventListener('input', fill);
  $('#rAdd').onclick = () => { mutate(() => S.data.reserved.unshift({ fc: 'Új FC', cf: 2, img: '' })); setTimeout(() => { const f = $('#rrows .inp'); if (f) { f.focus(); f.select(); } }, 30); };
  b.addEventListener('change', e => { const row = e.target.closest('.trow[data-i]'), f = e.target.dataset.f; if (!row || !f) return; const i = +row.dataset.i; mutate(() => { const r = S.data.reserved[i]; if (f === 'wait') { if (e.target.checked) r.wait = true; else delete r.wait; } else if (f === 'cf') r.cf = +e.target.value; else r[f] = e.target.value.trim(); }, 1); });
  b.addEventListener('click', async e => { const d = e.target.closest('[data-del]'); if (!d) return; const i = +d.closest('.trow').dataset.i, r = S.data.reserved[i]; if (await KT.ask({ title: 'Törlöd: ' + r.fc + '?', yes: 'Törlés', danger: 1 })) mutate(() => S.data.reserved.splice(i, 1)); });
}
const KINDS = [['wait', 'Sorira / filmre vár'], ['ad', 'Adaptációs foglalás'], ['noad', 'Nincs (még) adaptáció']];
function tBooks(b) {
  b.innerHTML = `<div class="rhead" style="padding-top:0"><button class="btn gold sm" data-nav id="bAdd"><svg><use href="#i-plus"/></svg>Új könyv</button><span class="grow"></span><label class="fsearch"><svg><use href="#i-search"/></svg><input id="bq2" placeholder="Könyv vagy hősnő" aria-label="Keresés"></label></div><div id="brows"></div>`;
  const fill = () => {
    const v = norm($('#bq2').value);
    $('#brows').innerHTML = S.data.books.map((k, i) => ({ k, i })).filter(x => !v || norm(x.k.book + ' ' + x.k.items.map(t => t.n + ' ' + t.fc).join(' ')).includes(v)).map(({ k, i }) => `<div class="bkrow" data-b="${i}">
      <div class="bh"><input class="inp" data-f="book" value="${esc(k.book)}" aria-label="Könyv címe"><select class="inp" data-f="kind" aria-label="Foglalás típusa">${KINDS.map(([a, l]) => `<option value="${a}"${k.kind === a ? ' selected' : ''}>${l}</option>`).join('')}</select><button class="del ib" data-delb aria-label="Könyv törlése"><svg><use href="#i-trash"/></svg></button></div>
      ${k.items.map((t, j) => `<div class="it" data-j="${j}"><input class="inp" data-g="n" value="${esc(t.n)}" placeholder="Hősnő neve" aria-label="Hősnő neve"><input class="inp" data-g="fc" value="${esc(t.fc)}" placeholder="FC" aria-label="FC"><input class="inp" data-g="img" value="${esc(t.img)}" placeholder="Kép link" aria-label="Kép link"><button class="del ib" data-deli aria-label="Hősnő törlése"><svg><use href="#i-trash"/></svg></button></div>`).join('')}
      <button class="btn sm" data-addi><svg><use href="#i-plus"/></svg>Hősnő a könyvhöz</button></div>`).join('');
  };
  fill(); $('#bq2').addEventListener('input', fill);
  $('#bAdd').onclick = () => { mutate(() => S.data.books.unshift({ book: 'Új könyv', kind: 'noad', items: [{ n: '', fc: '', img: '' }] })); setTimeout(() => { const f = $('#brows .inp'); if (f) { f.focus(); f.select(); } }, 30); };
  b.addEventListener('change', e => {
    const bk = e.target.closest('[data-b]'); if (!bk) return; const i = +bk.dataset.b;
    if (e.target.dataset.f) mutate(() => { S.data.books[i][e.target.dataset.f] = e.target.value.trim(); }, 1);
    else if (e.target.dataset.g) { const j = +e.target.closest('[data-j]').dataset.j; mutate(() => { S.data.books[i].items[j][e.target.dataset.g] = e.target.value.trim(); }, 1); }
  });
  b.addEventListener('click', async e => {
    const bk = e.target.closest('[data-b]'); if (!bk) return; const i = +bk.dataset.b, B = S.data.books[i];
    if (e.target.closest('[data-addi]')) { mutate(() => B.items.push({ n: '', fc: '', img: '' })); return; }
    if (e.target.closest('[data-deli]')) { const j = +e.target.closest('[data-j]').dataset.j; mutate(() => B.items.splice(j, 1)); return; }
    if (e.target.closest('[data-delb]') && await KT.ask({ title: 'Törlöd a könyvet: ' + B.book + '?', text: B.items.length + ' hősnő is törlődik vele.', yes: 'Törlés', danger: 1 })) mutate(() => S.data.books.splice(i, 1));
  });
}
function tGh(b) {
  const g = ghCfg();
  b.innerHTML = `<div class="pgrid" style="margin-top:0"><section class="panel"><h3>GitHub-kapcsolat</h3><p>A kulcs csak ebben a böngészőben tárolódik, a fájlba és a repóba nem kerül bele. Ezzel a kulccsal mented a változásokat a repóba; nélküle senki nem tud írni bele.</p>
      <form id="ghf">${F('g-token', 'GitHub-kulcs (fine-grained token)', g.token, { type: 'password', ph: 'github_pat_…' })}${F('g-repo', 'Repó', g.repo)}<div class="two">${F('g-branch', 'Ág', g.branch)}${F('g-path', 'Adatfájl', g.path)}</div>
      <div class="acts" style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn gold sm">Beállítás mentése</button><button type="button" class="btn sm" id="ghT">Kapcsolat tesztelése</button><button type="button" class="btn sm danger" id="ghD">Kulcs törlése innen</button></div></form><p id="ghR" style="margin-top:12px"></p></section>
    <section class="panel"><h3>Így készíts kulcsot</h3><p>Egyszer kell megcsinálni, kb. két perc.</p><ol style="margin:0;padding-left:20px;line-height:1.8;color:var(--mute)">
      <li>Nyisd meg: <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">github.com/settings/personal-access-tokens/new</a></li>
      <li>Token name: például „Karaktertár szerkesztő”, Expiration: amennyi időre szeretnéd (pl. 1 év).</li>
      <li>Repository access: <b>Only select repositories</b> → <b>adel_lanykarakterei</b>.</li>
      <li>Permissions → Repository permissions → <b>Contents: Read and write</b>.</li>
      <li>Generate token, majd a kapott <b>github_pat_…</b> kódot másold ide balra, és mentsd.</li></ol></section></div>`;
  $('#ghf').onsubmit = e => { e.preventDefault(); LS.set(GH, { token: $('#g-token').value.trim(), repo: $('#g-repo').value.trim() || REPO, branch: $('#g-branch').value.trim() || 'main', path: $('#g-path').value.trim() || 'data/karakterek.js' }); KT.toast('GitHub-beállítás elmentve ebben a böngészőben', 'ok'); KT.rerender(); };
  $('#ghD').onclick = () => { const c = ghCfg(); c.token = ''; LS.set(GH, c); KT.toast('Kulcs törölve ebből a böngészőből'); KT.rerender(); };
  $('#ghT').onclick = async () => {
    const t = $('#g-token').value.trim(), r = $('#g-repo').value.trim() || REPO, o = $('#ghR'); o.textContent = 'Ellenőrzés…';
    try { const x = await fetch('https://api.github.com/repos/' + r, { headers: ghHead(t) }); if (!x.ok) { o.textContent = ghErr(x.status); return; } const j = await x.json(); o.textContent = j.permissions && j.permissions.push ? '✓ Minden rendben: a kulccsal tudsz írni ebbe a repóba.' : 'A repót látom, de a kulccsal nem lehet írni bele. Nézd meg a Contents jogot.'; }
    catch (e) { o.textContent = 'Nincs kapcsolat a GitHubbal.'; }
  };
}
function tSec(b) {
  b.innerHTML = `<div class="pgrid" style="margin-top:0"><section class="panel"><h3>Jelszó csere</h3><p>A jelszó nyitja a szerkesztőt és a tervező titkosított adatait. Ha elfelejted, a tervező adatai nem állíthatók vissza, ezért írd fel valahova.</p>
      <form id="pwf">${F('p-a', 'Új jelszó', '', { type: 'password' })}${F('p-b', 'Új jelszó még egyszer', '', { type: 'password' })}<button class="btn gold sm">Jelszó beállítása</button></form></section>
    <section class="panel"><h3>Biztonsági mentés</h3><p>A Letöltés gomb a teljes karaktertárat egy fájlba menti. Egy korábbi mentést itt tölthetsz vissza.</p>
      <label class="btn sm" style="cursor:pointer"><svg><use href="#i-down"/></svg>Mentés betöltése fájlból<input type="file" id="imp" accept=".js,.json,text/javascript,application/json" hidden></label></section>
    <section class="panel"><h3>Kilépés</h3><p>Ezen az eszközön ${LS.get(PASS, null) ? 'be vagy jelentkezve tartósan.' : 'csak erre a látogatásra vagy belépve.'} Kilépéskor a mentetlen vázlat megmarad, legközelebb visszatöltheted.</p><button class="btn sm danger" id="lo">Kilépés a szerkesztő módból</button></section></div>`;
  $('#pwf').onsubmit = async e => { e.preventDefault(); if (await changePass($('#p-a').value, $('#p-b').value)) { $('#p-a').value = ''; $('#p-b').value = ''; } };
  $('#imp').onchange = e => { const f = e.target.files[0]; if (f) importFile(f); e.target.value = ''; };
  $('#lo').onclick = logout;
}

/* ───────── automatikus belépés ezen az eszközön ───────── */
(async () => {
  const p = LS.get(PASS, null);
  if (p && S.data.vault && window.crypto && crypto.subtle) {
    try { const r = await openVault(S.data.vault, p); await become(r, p, true, true); return; } catch (e) { LS.del(PASS); }
  }
  if (S.pendingView) KT.openLock();
})();
window.addEventListener('beforeunload', e => { if (CH && S.owner) { saveDraft(); } });
if (S.view === 'szerkeszto') KT.rerender();
})();
