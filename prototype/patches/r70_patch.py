import sys
p = sys.argv[1]; s = open(p).read()
def rep(a, b, count=1):
    global s
    assert a in s, a[:110]
    s = s.replace(a, b) if count == 0 else s.replace(a, b, count)

# ---- Kader › Taktiktafel: eigene Tafeln zum Ausprobieren, unabhängig von den Aufstellungen am Spieltag ----
# state.tafeln = [{id, name, f, xi:[pid|null], pos:null|[[pos,x,y]], halb:[{id, name, f, xi, pos}], at}]
# Koordinaten wie FORMATIONS: x entlang des Platzes (eigenes Tor bei 0), y quer (rechte Seite bei 100).
# Großes Feld quer, Halbfelder hochkant mit dem gegnerischen Tor oben (die ganze Formation in einer Hälfte).
rep("function vKader() {", """const TAFEL_EXTRA = {
  '4-3-3': [['TW',7,50],['RV',27,82],['IV',23,62],['IV',23,38],['LV',27,18],['ZDM',42,50],['ZM',53,68],['ZM',53,32],['RA',74,84],['ST',81,50],['LA',74,16]],
  '4-1-4-1': [['TW',7,50],['RV',27,82],['IV',23,62],['IV',23,38],['LV',27,18],['ZDM',40,50],['RM',57,85],['ZM',55,62],['ZM',55,38],['LM',57,15],['ST',80,50]],
  '4-4-2 Raute': [['TW',7,50],['RV',27,82],['IV',23,62],['IV',23,38],['LV',27,18],['ZDM',40,50],['RM',52,72],['LM',52,28],['ZOM',63,50],['ST',79,62],['ST',79,38]],
  '3-5-2': [['TW',7,50],['IV',24,75],['IV',22,50],['IV',24,25],['RM',50,88],['ZM',46,64],['ZM',46,36],['LM',50,12],['ZOM',62,50],['ST',79,62],['ST',79,38]],
  '3-4-3': [['TW',7,50],['IV',24,75],['IV',22,50],['IV',24,25],['RM',48,86],['ZM',46,62],['ZM',46,38],['LM',48,14],['RA',74,80],['ST',80,50],['LA',74,20]],
  '5-3-2': [['TW',7,50],['RV',32,88],['IV',22,70],['IV',20,50],['IV',22,30],['LV',32,12],['ZM',48,70],['ZM',46,50],['ZM',48,30],['ST',76,62],['ST',76,38]],
};
const tafelSysteme = () => { const o = {}; for (const [k, v] of Object.entries(FORMATIONS)) if (k !== UNSAVED) o[k] = v; for (const [k, v] of Object.entries(TAFEL_EXTRA)) if (!o[k]) o[k] = v; return o; };
const tafelF = b => Array.isArray(b.pos) && b.pos.length ? b.pos : (tafelSysteme()[b.f] || Object.values(tafelSysteme())[0]);
const tafeln = () => (state.tafeln = Array.isArray(state.tafeln) ? state.tafeln : []);
const tafelAktiv = () => { const L = tafeln(); return L.find(t => t.id === state.tafelAktiv) || L[0] || null; };
const tafelBoard = key => { const T = tafelAktiv(); if (!T) return null; return key === 'main' ? T : (T.halb || []).find(h => h.id === key) || null; };
function tafelFeld(T, b, key, halb) {
  const F = tafelF(b), S = state.tafelSpot, an = S && S.b === key ? S.i : null;
  return `<div class="tpitch ${halb ? 'halb' : 'voll'}" data-tboard="${key}">${halb ? '<div class="t16"></div><div class="t5"></div><div class="tkreis"></div><div class="tpunkt"></div>' : '<div class="circle"></div><div class="box l"></div><div class="box r"></div>'}
    ${F.map(([pos, x, y], i) => { const q = b.xi[i] && P(b.xi[i]); const l = halb ? y : x, o = halb ? 100 - x : y;
      return `<button type="button" class="spot tspot ${an === i ? 'active' : ''} ${q ? '' : 'leer'}" data-tspot="${key}|${i}" style="left:${l}%;top:${o}%"><span class="dot">${q ? (q.nr || pos) : pos}</span><span class="nm">${q ? esc(nachname(q.name)) : pos}</span></button>`; }).join('')}</div>`;
}
function tafelSystemWahl(b, key, klein) {
  const sys = Object.keys(tafelSysteme()), eigen = Array.isArray(b.pos) && b.pos.length;
  return `<select class="f ${klein ? 'klein' : ''}" data-tfsel="${key}" aria-label="Spielsystem">${sys.map(k => `<option value="${esc(k)}" ${!eigen && b.f === k ? 'selected' : ''}>${esc(k)}</option>`).join('')}${eigen ? `<option selected>${esc(b.f)} (verschoben)</option>` : ''}</select>`;
}
function vTaktiktafel() {
  const L = tafeln(), T = tafelAktiv();
  const kopf = `<div class="head"><div><h1>Kader</h1><p>Taktiktafel: Systeme und Aufstellungen ausprobieren und speichern. Unabhängig von den Aufstellungen am Spieltag.</p></div></div>${kaderTabs()}`;
  if (!T) return `${demo}${kopf}<div class="card"><p class="sub">Noch keine Tafel. Lege eine an, stelle ein System ein und ziehe Spieler auf die Positionen. Alles wird automatisch gespeichert.</p><button class="btn" data-tneu="1">Erste Tafel anlegen</button></div>`;
  const S = state.tafelSpot, aktivB = S ? tafelBoard(S.b) : null, aktivBoard = aktivB || T, aktivKey = aktivB ? S.b : 'main';
  const auf = new Set(aktivBoard.xi.filter(Boolean)), bank = aktiveSpieler(TODAY).filter(q => !auf.has(q.id)).sort(posVergleich), abw = id => absentOn(TODAY).find(a => a.pid === id);
  const halb = T.halb || [], offen = state.tafelHalbAuf !== false;
  return `${demo}${kopf}${flashBox()}
  <div class="card">
    <div class="row between" style="gap:8px;flex-wrap:wrap"><div class="tabs ttabs">${L.map(t => `<button type="button" data-tafel="${t.id}" class="${t.id === T.id ? 'on' : ''}">${esc(t.name)}</button>`).join('')}<button type="button" data-tneu="1" title="Neue Tafel">+ Neue Tafel</button></div>
      <div class="row" style="gap:6px"><button type="button" class="btn ghost small" data-tumben="${T.id}">Umbenennen</button><button type="button" class="btn ghost small" data-tkopie="${T.id}">Kopieren</button><button type="button" class="btn ghost small" data-tloesch="${T.id}">Löschen</button></div></div>
    <div class="tafelwrap ${offen ? 'mithalb' : 'zu'}">
      <div class="grid" style="gap:10px">
        <div class="row between" style="gap:8px"><span class="row" style="gap:8px"><b>Großes Feld</b>${tafelSystemWahl(T, 'main')}</span><span class="note">${T.xi.filter(Boolean).length} von ${tafelF(T).length} besetzt · wird automatisch gespeichert</span></div>
        ${tafelFeld(T, T, 'main', false)}
        <p class="sub" style="margin:0">Position antippen, dann einen Spieler unten wählen. Zwei Positionen nacheinander antippen tauscht die Spieler. Positionen lassen sich auf dem Feld verschieben.</p>
        <div class="tbank"><b>${aktivKey === 'main' ? 'Spieler' : `Spieler für „${esc(aktivBoard.name)}“`}</b>${S && aktivBoard.xi[S.i] ? `<button type="button" class="leeren" data-tleeren="1">Position ${esc(tafelF(aktivBoard)[S.i][0])} leeren</button>` : ''}
          ${bank.map(q => { const a = abw(q.id); return `<button type="button" data-tbank="${q.id}" class="${a ? 'abw' : ''}" ${a ? `title="${esc(a.why)}"` : ''}>${av(q, 'sm')}<span>${q.nr ? q.nr + ' ' : ''}${esc(q.name)}</span><span class="note">${esc(q.pos || '')}${a ? ' · fehlt' : ''}</span></button>`; }).join('') || '<span class="note">Alle aktiven Spieler stehen auf dem Feld.</span>'}</div>
      </div>
      <details class="thalbfelder" ${offen ? 'open' : ''}><summary><b>Halbfelder</b> <span class="note">· ${halb.length}</span></summary>
        <div style="display:grid;gap:12px;margin-top:8px">
        ${halb.map(h => `<div class="thalb ${S && S.b === h.id ? 'an' : ''}"><div class="row" style="gap:6px;flex-wrap:nowrap"><input type="text" class="f klein" data-thname="${h.id}" value="${esc(h.name)}" aria-label="Name des Halbfelds">${tafelSystemWahl(h, h.id, true)}<button type="button" class="ib" data-thweg="${h.id}" title="Halbfeld löschen" aria-label="Halbfeld löschen">${ICON.x}</button></div>${tafelFeld(T, h, h.id, true)}</div>`).join('')}
        <button type="button" class="btn ghost small" data-thneu="1">+ Halbfeld</button>
        <p class="note" style="margin:0">Ein halber Platz, gegnerisches Tor oben. Gut für Pressing, Angriffs- oder Abwehrformation. Jedes Halbfeld hat eine eigene Besetzung.</p></div>
      </details>
    </div>
  </div>`;
}
const kaderTabs = () => `<div class="tabs">${[['liste', 'Übersicht'], ['tafel', 'Taktiktafel']].map(([k, l]) => `<button type="button" data-ktab="${k}" class="${(state.kTab || 'liste') === k ? 'on' : ''}">${l}</button>`).join('')}</div>`;
function tafelNeu(name, von) {
  const T = von ? JSON.parse(JSON.stringify(von)) : { f: '4-4-2', xi: [], pos: null, halb: [] };
  T.id = 't' + Date.now().toString(36); T.name = name; T.at = TODAY; (T.halb || []).forEach((h, i) => { h.id = T.id + 'h' + i; });
  tafeln().push(T); state.tafelAktiv = T.id; state.tafelSpot = null; return T;
}
function vKader() {
  if (state.kTab === 'tafel') return vTaktiktafel();""")
rep("""  <div class="card scroll">${zFilter}<table class="ktab">""", """  ${kaderTabs()}
  <div class="card scroll">${zFilter}<table class="ktab">""")

# Klicks
rep("  else if (d.komtab) {", """  else if (d.ktab) { state.kTab = d.ktab; state.tafelSpot = null; render(); }
  else if (d.tneu) { tafelNeu(`Tafel ${tafeln().length + 1}`); render(); }
  else if (d.tafel) { state.tafelAktiv = d.tafel; state.tafelSpot = null; render(); }
  else if (d.tumben) { const T = tafelAktiv(), n = prompt('Name der Tafel', T.name); if (n && n.trim()) { T.name = n.trim().slice(0, 40); T.at = TODAY; render(); } }
  else if (d.tkopie) { const T = tafelAktiv(); tafelNeu(`${T.name} (Kopie)`, T); state.flash = 'Kopie angelegt. Änderungen daran lassen das Original unverändert.'; render(); }
  else if (d.tloesch) { const T = tafelAktiv(); if (confirm(`Tafel „${T.name}“ löschen?`)) { state.tafeln = tafeln().filter(x => x.id !== T.id); state.tafelAktiv = null; state.tafelSpot = null; render(); } }
  else if (d.thneu) { const T = tafelAktiv(); T.halb = T.halb || []; T.halb.push({ id: T.id + 'h' + Date.now().toString(36), name: `Halbfeld ${T.halb.length + 1}`, f: T.f, xi: [...T.xi], pos: T.pos ? JSON.parse(JSON.stringify(T.pos)) : null }); state.tafelHalbAuf = true; T.at = TODAY; render(); }
  else if (d.thweg) { const T = tafelAktiv(), h = tafelBoard(d.thweg); if (h && confirm(`„${h.name}“ löschen?`)) { T.halb = T.halb.filter(x => x.id !== d.thweg); if (state.tafelSpot && state.tafelSpot.b === d.thweg) state.tafelSpot = null; render(); } }
  else if (d.tspot) { if (state.tafelDragged) { state.tafelDragged = false; return; }
    const [key, si] = d.tspot.split('|'), i = +si, S = state.tafelSpot, b = tafelBoard(key); if (!b) return;
    if (S && S.b === key && S.i !== i) { const xi = tafelF(b).map((_, k) => b.xi[k] || null); [xi[S.i], xi[i]] = [xi[i], xi[S.i]]; b.xi = xi; state.tafelSpot = null; tafelAktiv().at = TODAY; }
    else state.tafelSpot = S && S.b === key && S.i === i ? null : { b: key, i };
    render(); }
  else if (d.tbank) { const S = state.tafelSpot, key = S ? S.b : 'main', b = tafelBoard(key); if (!b) return;
    const F = tafelF(b), xi = F.map((_, k) => (b.xi[k] === d.tbank ? null : b.xi[k] || null)); const ziel = S ? S.i : xi.findIndex(x => !x);
    if (ziel < 0) { state.flash = 'Alle Positionen sind besetzt. Erst eine Position antippen, dann den Spieler wählen.'; render(); return; }
    xi[ziel] = d.tbank; b.xi = xi; state.tafelSpot = null; tafelAktiv().at = TODAY; render(); }
  else if (d.tleeren) { const S = state.tafelSpot, b = S && tafelBoard(S.b); if (b) { b.xi[S.i] = null; state.tafelSpot = null; render(); } }
  else if (d.komtab) {""")

# System wählen, Halbfeld umbenennen, auf-/zuklappen, Positionen verschieben
rep("</body>", """<script>
document.addEventListener('change', e => { const t = e.target; if (!t || !t.dataset || !t.dataset.tfsel) return; const b = tafelBoard(t.dataset.tfsel); if (!b || !tafelSysteme()[t.value]) return;
  b.f = t.value; b.pos = null; b.xi = tafelF(b).map((_, k) => b.xi[k] || null); state.tafelSpot = null; tafelAktiv().at = TODAY; render(); });
document.addEventListener('input', e => { const t = e.target; if (t && t.dataset && t.dataset.thname) { const h = tafelBoard(t.dataset.thname); if (h) h.name = t.value.slice(0, 40); } });
document.addEventListener('toggle', e => { const t = e.target; if (t && t.classList && t.classList.contains('thalbfelder')) state.tafelHalbAuf = t.open; }, true);
let tDrag = null;
document.addEventListener('pointerdown', e => { const sp = e.target.closest && e.target.closest('.tspot'); if (!sp) return; const pg = sp.closest('.tpitch');
  tDrag = { key: pg.dataset.tboard, i: +sp.dataset.tspot.split('|')[1], el: sp, x0: e.clientX, y0: e.clientY, moved: false, rect: pg.getBoundingClientRect(), halb: pg.classList.contains('halb') }; });
document.addEventListener('pointermove', e => { if (!tDrag) return; if (!tDrag.moved && Math.hypot(e.clientX - tDrag.x0, e.clientY - tDrag.y0) < 6) return;
  tDrag.moved = true; e.preventDefault();
  const l = Math.min(96, Math.max(4, (e.clientX - tDrag.rect.left) / tDrag.rect.width * 100)), o = Math.min(96, Math.max(4, (e.clientY - tDrag.rect.top) / tDrag.rect.height * 100));
  tDrag.el.style.left = l + '%'; tDrag.el.style.top = o + '%'; tDrag.l = l; tDrag.o = o; });
document.addEventListener('pointerup', () => { if (!tDrag) return; const D = tDrag; tDrag = null; if (!D.moved) return;
  const b = tafelBoard(D.key); if (!b) return;
  if (!Array.isArray(b.pos) || !b.pos.length) b.pos = tafelF(b).map(r => [...r]);
  const x = D.halb ? 100 - D.o : D.l, y = D.halb ? D.l : D.o;
  if (b.pos[D.i]) { b.pos[D.i][1] = Math.round(x); b.pos[D.i][2] = Math.round(y); }
  tafelAktiv().at = TODAY; state.tafelDragged = true; render(); setTimeout(() => { state.tafelDragged = false; }, 0); });
</script>
</body>""")
rep("</style>", """.tafelwrap { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; margin-top: 12px; align-items: start; }
.tafelwrap.mithalb { grid-template-columns: minmax(0, 1fr) minmax(260px, 340px); } .tafelwrap.zu { grid-template-columns: minmax(0, 1fr) auto; }
.tpitch { position: relative; background: var(--pitch); border-radius: 10px; overflow: hidden; touch-action: none; }
.tpitch.voll { aspect-ratio: 105 / 68; }
.tpitch.voll::before { content: ""; position: absolute; inset: 4%; border: 2px solid rgba(255,255,255,.55); border-radius: 2px; }
.tpitch.voll::after { content: ""; position: absolute; left: 50%; top: 4%; bottom: 4%; border-left: 2px solid rgba(255,255,255,.55); }
.tpitch .circle { position: absolute; left: 50%; top: 50%; width: 17%; aspect-ratio: 1; border: 2px solid rgba(255,255,255,.55); border-radius: 50%; transform: translate(-50%, -50%); }
.tpitch .box { position: absolute; top: 25%; bottom: 25%; width: 15%; border: 2px solid rgba(255,255,255,.55); }
.tpitch .box.l { left: 4%; border-left: 0; } .tpitch .box.r { right: 4%; border-right: 0; }
.tpitch.halb { aspect-ratio: 68 / 52.5; }
.tpitch.halb::before { content: ""; position: absolute; inset: 4%; border: 2px solid rgba(255,255,255,.55); }
.tpitch.halb .t16 { position: absolute; left: 20.5%; right: 20.5%; top: 4%; height: 30%; border: 2px solid rgba(255,255,255,.55); border-top: 0; }
.tpitch.halb .t5 { position: absolute; left: 36.5%; right: 36.5%; top: 4%; height: 10%; border: 2px solid rgba(255,255,255,.55); border-top: 0; }
.tpitch.halb .tkreis { position: absolute; left: 50%; bottom: 4%; width: 27%; aspect-ratio: 1; border: 2px solid rgba(255,255,255,.55); border-radius: 50%; transform: translate(-50%, 50%); }
.tpitch.halb .tpunkt { position: absolute; left: 50%; top: 24%; width: 5px; height: 5px; background: rgba(255,255,255,.7); border-radius: 50%; transform: translate(-50%, -50%); }
.tpitch.halb .spot .dot { width: 26px; height: 26px; font-size: 11px; } .tpitch.halb .spot .nm { font-size: 10px; }
.tbank { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; } .tbank > b { width: 100%; }
.tbank button { display: inline-flex; gap: 6px; align-items: center; border: 1px solid var(--line); background: var(--panel); border-radius: 6px; padding: 4px 8px; cursor: pointer; }
.tbank button.abw { opacity: .55; } .tbank .leeren { border-color: var(--warn); color: var(--warn); }
.thalbfelder { min-width: 0; } .thalbfelder summary { cursor: pointer; } .thalb .row > * { min-width: 0; } .thalb { display: grid; gap: 6px; padding: 6px; border-radius: 8px; } .thalb.an { background: var(--accent-soft); }
.thalb .f.klein, select.f.klein { font-size: 13px; padding: 4px 6px; min-width: 0; } .thalb input.f.klein { flex: 1 1 50%; width: auto; } .thalb select.f.klein { flex: 1 1 50%; width: auto; }
.ttabs { margin: 0; flex-wrap: wrap; }
@media (max-width: 900px) { .tafelwrap.mithalb, .tafelwrap.zu { grid-template-columns: minmax(0, 1fr); } }
</style>""")
open(p, 'w').write(s)
