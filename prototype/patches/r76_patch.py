import sys
p = sys.argv[1]; s = open(p).read()
def rep(a, b, count=1):
    global s
    assert a in s, a[:110]
    s = s.replace(a, b) if count == 0 else s.replace(a, b, count)

# ---- Taktiktafel zieht in die Spielphilosophie: Reiter Philosophie | Taktiktafel | Bibliothek ----
# Jede Tafel / jeder Standard bekommt eine Einordnung: b.phase (eine der 4 Spielphasen, nur Tafeln), b.prinzipien = [Prinzip-ids],
# b.tags = ['Gesamtmannschaft', 'Innenverteidiger', …]. Das System (b.f) ordnet Tafeln automatisch unter „Systeme“ ein.

# 1. Kader: kein Reiter Taktiktafel mehr
rep("const kaderTabs = () => `<div class=\"tabs\">${[['liste', 'Übersicht'], ['tafel', 'Taktiktafel']]", "const kaderTabsAlt = () => `<div class=\"tabs\">${[['liste', 'Übersicht'], ['tafel', 'Taktiktafel']]")
rep("function tafelNeu(name, von) {", "const kaderTabs = () => '';\nfunction tafelNeu(name, von) {")
rep("  if (state.kTab === 'tafel') return vTaktiktafel();", "  if (state.kTab === 'tafel') state.kTab = 'liste';")

# 2. Spielphilosophie mit Reitern
rep("function vPhilosophie() {", r"""const PH4 = PHASES.filter(x => x !== 'Standards');
const philoTabs = () => `<div class="tabs">${[['philo', 'Philosophie & Prinzipien'], ['tafel', 'Taktiktafel'], ['bib', 'Bibliothek']].map(([k, l]) => `<button type="button" data-phtab="${k}" class="${(state.phTab || 'philo') === k ? 'on' : ''}">${l}</button>`).join('')}</div>`;
const philoKopf = () => `<div class="head"><div><h1>Spielphilosophie</h1><p>Die Vorarbeit für alles andere. Prinzipien, Taktiktafeln und Standards an einem Ort.</p></div></div>${philoTabs()}`;
function vPhilosophie() {
  const t = state.phTab || 'philo';
  if (t === 'tafel') return vTaktiktafel();
  if (t === 'bib') return vTafelBib();
  return vPhilosophieBasis();
}
function vPhilosophieBasis() {""")
rep("festlegt.</p></div></div>\n  <div class=\"card\"><div class=\"chain\">", "festlegt.</p></div></div>${philoTabs()}\n  <div class=\"card\"><div class=\"chain\">")
rep("""  const kopf = `<div class="head"><div><h1>Kader</h1><p>Taktiktafel: Systeme und Standards ausprobieren und speichern. Unabhängig von den Aufstellungen am Spieltag.</p></div></div>${kaderTabs()}`;""",
    """  const kopf = philoKopf();""")

# 3. Prinzipien zeigen ihre Tafeln, „+ Taktiktafel“
rep("${nEx(p.id)} Übungen</span>", "${nEx(p.id)} Übungen</span>${prinzipTafeln(p)}")

# 4. Einordnung im Editor
rep("        ${tafelWerkzeuge(T, 'main')}${tafelVarianten(T, 'main')}", "        ${tafelEinordnung(T, 'main')}${tafelWerkzeuge(T, 'main')}${tafelVarianten(T, 'main')}")
rep("      ${tafelWerkzeuge(h, h.id, true)}${tafelVarianten(h, h.id)}", "      ${tafelEinordnung(h, h.id, true)}${tafelWerkzeuge(h, h.id, true)}${tafelVarianten(h, h.id)}")

rep("function vTaktiktafel() {", r"""const TAG_VORSCHLAG = ['Gesamtmannschaft', 'Torwart', 'Abwehr', 'Innenverteidiger', 'Außenverteidiger', 'Mittelfeld', 'Sechser', 'Zehner', 'Flügel', 'Sturm', 'Pressing', 'Spielaufbau', 'Ecke', 'Freistoß', 'Einwurf', 'Anstoß'];
const tTags = b => Array.isArray(b.tags) ? b.tags : [];
const tPrinz = b => Array.isArray(b.prinzipien) ? b.prinzipien : [];
const alleTags = () => [...new Set([...tafeln(), ...standards()].flatMap(tTags))].sort((a, c) => a.localeCompare(c, 'de'));
function tafelEinordnung(b, key, std) {
  const P2 = tPrinz(b).map(id => principles.find(q => q.id === id)).filter(Boolean);
  return `<div class="teinord">
    ${std ? '' : `<label class="row note" style="gap:6px">Spielphase<select class="f klein" data-tphase="${key}" aria-label="Spielphase"><option value="">–</option>${PH4.map(x => `<option ${b.phase === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>`}
    <span class="tchips"><span class="note">Prinzip</span>${P2.map(q => `<span class="tchip pr">${esc(q.name)}<button type="button" data-tprweg="${key}|${q.id}" aria-label="Prinzip entfernen">×</button></span>`).join('')}
      <select class="f klein" data-tpradd="${key}" aria-label="Prinzip verknüpfen"><option value="">+ Prinzip</option>${principles.filter(q => !tPrinz(b).includes(q.id)).map(q => `<option value="${q.id}">${esc(q.phase)}: ${esc(q.name)}</option>`).join('')}</select></span>
    <span class="tchips"><span class="note">Tags</span>${tTags(b).map(t => `<span class="tchip">${esc(t)}<button type="button" data-ttagweg="${key}|${esc(t)}" aria-label="Tag entfernen">×</button></span>`).join('')}
      <input type="text" class="f klein ttagin" data-ttagadd="${key}" list="ttagliste" placeholder="+ Tag, z. B. Innenverteidiger" aria-label="Tag hinzufügen"></span>
  </div>`;
}
function prinzipTafeln(p) {
  const L = [...tafeln().map(b => ['t', b]), ...standards().map(b => ['s', b])].filter(([, b]) => tPrinz(b).includes(p.id));
  return `<div class="prtafeln">${L.map(([t, b]) => `<button type="button" class="tchip link" data-bibopen="${t}|${b.id}" title="Öffnen">📋 ${esc(b.name || 'Ohne Namen')}</button>`).join('')}<button type="button" class="tchip neu" data-prtafel="${p.id}">+ Taktiktafel</button></div>`;
}
function stdNeuAnlegen(art, name) {
  const T = tafelAktiv(), h = { id: 's' + Date.now().toString(36), name: name || `${art === 'offensiv' ? 'Offensiv' : 'Defensiv'} ${standards().filter(x => x.art === art).length + 1}`, art, f: T ? T.f : '4-4-2', xi: T ? [...T.xi] : [], pos: T && T.pos ? tKopie(T.pos) : null, at: TODAY };
  standards().push(h); state.stdAuf = { ...(state.stdAuf || {}), [h.id]: true }; state.tafelHalbAuf = true; state.tafelSpot = null; return h;
}
function bibOeffnen(t, id) {
  state.phTab = 'tafel'; state.tafelSpot = null; tAnim = null;
  if (t === 't') state.tafelAktiv = id; else { state.stdAuf = { ...(state.stdAuf || {}), [id]: true }; state.tafelHalbAuf = true; }
  if (location.hash !== '#philosophie') location.hash = '#philosophie'; render();
  setTimeout(() => { const el = t === 't' ? document.querySelector('.tpitch[data-tboard="main"]') : document.querySelector(`details.tstd[data-std="${id}"]`); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 30);
}
function vTafelBib() {
  const O = state.bibOrdner || 'alle', q = (state.bibSuche || '').trim().toLowerCase(), TG = state.bibTags || [];
  const items = [...tafeln().map(b => ({ b, t: 't' })), ...standards().map(b => ({ b, t: 's' }))];
  const sysListe = [...new Set([...Object.keys(tafelSysteme()), ...tafeln().map(b => b.f)])];
  const imOrdner = (x, o) => o === 'alle' ? true : o.startsWith('phase:') ? x.t === 't' && x.b.phase === o.slice(6) : o.startsWith('sys:') ? x.t === 't' && x.b.f === o.slice(4) : o.startsWith('std:') ? x.t === 's' && (x.b.art === 'defensiv' ? 'defensiv' : 'offensiv') === o.slice(4) : false;
  const anz = o => items.filter(x => imOrdner(x, o)).length;
  const text = x => [x.b.name, x.b.f, x.b.phase, x.b.art, x.b.notiz, ...tTags(x.b), ...tPrinz(x.b).map(id => (principles.find(p => p.id === id) || {}).name)].filter(Boolean).join(' ').toLowerCase();
  const treffer = items.filter(x => imOrdner(x, O) && (!q || q.split(/\s+/).every(w => text(x).includes(w))) && TG.every(t => tTags(x.b).includes(t)));
  const ord = (o, l) => `<button type="button" class="tbo ${O === o ? 'on' : ''}" data-bibordner="${esc(o)}"><span>${esc(l)}</span><span class="note">${anz(o)}</span></button>`;
  const titel = O === 'alle' ? 'Alle Tafeln und Standards' : O.startsWith('phase:') ? `Spielphilosophie › ${O.slice(6)}` : O.startsWith('sys:') ? `Systeme › ${O.slice(4)}` : `Standards › ${O.slice(4) === 'defensiv' ? 'Defensiv' : 'Offensiv'}`;
  const karte = x => { const b = x.b, art = x.t === 's' ? (b.art === 'defensiv' ? 'defensiv' : 'offensiv') : 'hoch';
    const pr = tPrinz(b).map(id => principles.find(p => p.id === id)).filter(Boolean);
    const nv = Array.isArray(b.varianten) && b.varianten.length > 1 ? b.varianten.length : 0, ns = Array.isArray(b.schritte) ? b.schritte.length : 0;
    return `<div class="tbk"><button type="button" class="tbk-bild ${x.t === 's' ? 'halb' : ''}" data-bibopen="${x.t}|${b.id}" aria-label="${esc(b.name || 'Ohne Namen')} öffnen">${tafelFeld(null, b, 'vs-' + b.id, art).replace(/<button\b/g, '<span').replace(/<\/button>/g, '</span>')}</button>
      <div class="tbk-t"><b>${esc(b.name || 'Ohne Namen')}</b>${b.freigabe ? ' <span class="pill">📲 Spieler</span>' : ''}
        <span class="note">${x.t === 's' ? `Standard ${b.art === 'defensiv' ? 'defensiv' : 'offensiv'}` : 'Taktiktafel'} · ${esc(b.f || '')}${b.phase ? ' · ' + esc(b.phase) : ''}${nv ? ` · ${nv} Varianten` : ''}${ns > 1 ? ` · ${ns} Schritte` : ''}</span>
        ${pr.length ? `<span class="note">Prinzip: ${pr.map(p => esc(p.name)).join(', ')}</span>` : ''}
        <span class="tchips">${tTags(b).map(t => `<button type="button" class="tchip ${TG.includes(t) ? 'on' : ''}" data-bibtag="${esc(t)}">${esc(t)}</button>`).join('')}</span>
        <button type="button" class="btn ghost small" data-bibopen="${x.t}|${b.id}" style="justify-self:start">Öffnen</button></div></div>`; };
  const neuL = O.startsWith('std:') ? `+ Standard ${O.slice(4) === 'defensiv' ? 'defensiv' : 'offensiv'}` : '+ Neue Tafel hier';
  return `${demo}${philoKopf()}${flashBox()}
  <div class="tbib">
    <nav class="card tbib-ord" aria-label="Ordner">
      ${ord('alle', 'Alle (Gesamtpool)')}
      <b class="tbo-h">Spielphilosophie</b>${PH4.map(x => ord('phase:' + x, x)).join('')}
      <b class="tbo-h">Systeme</b>${sysListe.map(x => ord('sys:' + x, x)).join('')}
      <b class="tbo-h">Standards</b>${ord('std:offensiv', 'Offensiv')}${ord('std:defensiv', 'Defensiv')}
    </nav>
    <div class="card tbib-inhalt">
      <div class="row between" style="gap:8px"><h3 style="margin:0">${esc(titel)}</h3><button type="button" class="btn small" data-bibneu="${esc(O)}">${neuL}</button></div>
      <input type="search" class="f" data-bibsuche="1" value="${esc(state.bibSuche || '')}" placeholder="Suchen: Name, Tag, Prinzip, System, Notiz …" aria-label="Bibliothek durchsuchen">
      ${alleTags().length ? `<span class="tchips"><span class="note">Tags</span>${alleTags().map(t => `<button type="button" class="tchip ${TG.includes(t) ? 'on' : ''}" data-bibtag="${esc(t)}">${esc(t)}</button>`).join('')}${TG.length ? '<button type="button" class="tchip" data-bibtag="">× alle Tags</button>' : ''}</span>` : ''}
      <span class="note">${treffer.length} von ${items.length}</span>
      <div class="tbk-liste">${treffer.map(karte).join('') || `<p class="note">Nichts gefunden.${O !== 'alle' ? ' Lege hier eine neue Tafel an oder schau unter „Alle“.' : ''}</p>`}</div>
    </div>
  </div>`;
}
function vTaktiktafel() {""")

# 5. Klicks
rep("  else if (d.komtab) {", r"""  else if (d.phtab) { state.phTab = d.phtab; state.tafelSpot = null; tAnim = null; render(); }
  else if (d.bibordner) { state.bibOrdner = d.bibordner; render(); }
  else if (d.bibtag !== undefined) { const L = state.bibTags || []; state.bibTags = d.bibtag === '' ? [] : L.includes(d.bibtag) ? L.filter(x => x !== d.bibtag) : [...L, d.bibtag]; if (state.phTab !== 'bib') state.phTab = 'bib'; render(); }
  else if (d.bibopen) { const [t, id] = d.bibopen.split('|'); bibOeffnen(t, id); }
  else if (d.bibneu) { const o = d.bibneu;
    if (o.startsWith('std:')) { const h = stdNeuAnlegen(o.slice(4)); bibOeffnen('s', h.id); return; }
    const n = prompt('Name der neuen Tafel:', ''); if (n === null) return;
    const T = tafelNeu((n.trim() || `Tafel ${tafeln().length + 1}`).slice(0, 40));
    if (o.startsWith('phase:')) T.phase = o.slice(6); if (o.startsWith('sys:')) T.f = o.slice(4);
    bibOeffnen('t', T.id); }
  else if (d.prtafel) { const p = principles.find(q => q.id === d.prtafel); if (!p) return;
    const n = prompt(`Neue Taktiktafel zum Prinzip „${p.name}“ – Name:`, p.name); if (n === null) return;
    if (p.phase === 'Standards') { const h = stdNeuAnlegen('offensiv', n.trim().slice(0, 40) || p.name); h.prinzipien = [p.id]; bibOeffnen('s', h.id); return; }
    const T = tafelNeu((n.trim() || p.name).slice(0, 40)); T.prinzipien = [p.id]; if (PH4.includes(p.phase)) T.phase = p.phase; bibOeffnen('t', T.id); }
  else if (d.tprweg) { const [key, id] = d.tprweg.split('|'), b = tafelBoard(key); if (!b) return; b.prinzipien = tPrinz(b).filter(x => x !== id); if (!b.prinzipien.length) delete b.prinzipien; b.at = TODAY; render(); }
  else if (d.ttagweg) { const i = d.ttagweg.indexOf('|'), key = d.ttagweg.slice(0, i), t = d.ttagweg.slice(i + 1), b = tafelBoard(key); if (!b) return; b.tags = tTags(b).filter(x => x !== t); if (!b.tags.length) delete b.tags; b.at = TODAY; render(); }
  else if (d.komtab) {""")
rep("</body>", r"""<datalist id="ttagliste"></datalist>
<script>
document.addEventListener('change', e => { const t = e.target; if (!t || !t.dataset) return; const d = t.dataset;
  if (d.tphase) { const b = tafelBoard(d.tphase); if (!b) return; if (t.value) b.phase = t.value; else delete b.phase; b.at = TODAY; render(); }
  else if (d.tpradd) { const b = tafelBoard(d.tpradd); if (!b || !t.value) return; b.prinzipien = [...tPrinz(b), t.value]; b.at = TODAY; render(); }
  else if (d.ttagadd) { const b = tafelBoard(d.ttagadd); if (!b) return; const neu = t.value.split(',').map(x => x.trim().slice(0, 30)).filter(Boolean); if (!neu.length) return;
    b.tags = [...new Set([...tTags(b), ...neu])]; b.at = TODAY; t.value = ''; render(); setTimeout(() => { const i = document.querySelector(`[data-ttagadd="${d.ttagadd}"]`); if (i) i.focus(); }, 0); } });
document.addEventListener('input', e => { const t = e.target; if (t && t.dataset && t.dataset.bibsuche) { state.bibSuche = t.value; const pos = t.selectionStart; render(); const n = document.querySelector('[data-bibsuche]'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (_) {} } } });
document.addEventListener('focusin', e => { const t = e.target; if (t && t.dataset && t.dataset.ttagadd) { const dl = document.getElementById('ttagliste'); if (dl) dl.innerHTML = [...new Set([...TAG_VORSCHLAG, ...alleTags()])].map(x => `<option value="${esc(x)}">`).join(''); } });
</script>
</body>""")
rep("</style>", """.teinord { display: flex; flex-wrap: wrap; gap: 6px 14px; align-items: center; padding: 6px 8px; border-radius: 8px; background: var(--accent-soft); }
.tchips { display: inline-flex; flex-wrap: wrap; gap: 4px 6px; align-items: center; }
.tchip { display: inline-flex; align-items: center; gap: 4px; border: 1px solid var(--line); background: var(--panel, #fff); color: inherit; border-radius: 999px; padding: 2px 10px; font-size: 12px; cursor: pointer; }
.tchip button { border: 0; background: transparent; cursor: pointer; padding: 0 0 0 2px; color: inherit; opacity: .7; font-size: 14px; line-height: 1; }
.tchip.pr { border-color: var(--accent); }
.tchip.on { background: var(--accent); border-color: var(--accent); color: #fff; }
.tchip.neu { border-style: dashed; color: var(--accent); }
.ttagin.f.klein { width: 210px; }
.teinord select.f.klein { width: auto; max-width: 260px; }
.teinord label.row { flex-wrap: nowrap; }
.prtafeln { display: flex; flex-wrap: wrap; gap: 4px 6px; margin-top: 4px; }
.tbib { display: grid; grid-template-columns: 230px minmax(0, 1fr); gap: 14px; align-items: start; }
@media (max-width: 800px) { .tbib { grid-template-columns: 1fr; } }
.tbib-ord { display: grid; gap: 2px; padding: 10px; }
.tbo-h { margin: 10px 0 2px; font-size: 12px; text-transform: uppercase; letter-spacing: .04em; color: var(--muted); }
.tbo { display: flex; justify-content: space-between; gap: 8px; border: 0; background: transparent; color: inherit; text-align: left; padding: 5px 8px; border-radius: 6px; cursor: pointer; font-size: 14px; }
.tbo:hover { background: var(--accent-soft); } .tbo.on { background: var(--accent); color: #fff; } .tbo.on .note { color: #fff; }
.tbib-inhalt { display: grid; gap: 10px; }
.tbk-liste { display: grid; grid-template-columns: repeat(auto-fill, minmax(330px, 1fr)); gap: 10px; }
.tbk { display: grid; grid-template-columns: 130px minmax(0, 1fr); gap: 10px; border: 1px solid var(--line); border-radius: 10px; padding: 8px; }
.tbk-t { display: grid; gap: 4px; align-content: start; }
.tbk-bild { border: 0; padding: 0; background: transparent; cursor: pointer; width: 130px; height: 201px; overflow: hidden; position: relative; border-radius: 6px; }
.tbk-bild.halb { height: 100px; }
.tbk-bild > .tpitch { width: 260px !important; max-width: none !important; transform: scale(.5); transform-origin: 0 0; pointer-events: none; }
.tbk-bild > .tpitch * { pointer-events: none !important; }
</style>""")
open(p, 'w').write(s)
