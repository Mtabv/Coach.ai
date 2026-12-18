import sys
p = sys.argv[1]; s = open(p).read()
def rep(a, b, count=1):
    global s
    assert a in s, a[:110]
    s = s.replace(a, b) if count == 0 else s.replace(a, b, count)

L = "{ja: 'Löschen', gefahr: true}"

# ======== Punkt 7: Knöpfe einheitlich, ohne Unterstreichung ========
rep(".btn.ghost { background: transparent; color: var(--accent); }",
    """.btn.ghost { background: transparent; color: var(--accent); }
a.btn, a.btn:hover, label.btn, summary.btn { text-decoration: none; }
.btn { font: inherit; line-height: 1.3; display: inline-flex; align-items: center; justify-content: center; gap: 6px; }
.btn.small { font-size: 14px; }
.btn:hover { filter: brightness(1.08); } .btn.ghost:hover { background: var(--accent-soft); filter: none; }
.btn.gefahr { background: var(--warn); border-color: var(--warn); color: #fff; }""")

# ======== Punkt 5a: Hinweise als Meldung unten rechts, verschwinden von selbst ========
rep("const flashBox = () => state.flash ? `<div class=\"flash\">${state.flash}</div>` : '';",
r"""const flashBox = () => state.flash ? `<div class="flash toast" role="status"><div class="toast-text">${state.flash}</div><button type="button" class="toast-x" aria-label="Hinweis schließen" title="Schließen">✕</button></div>` : '';
let toastText = null, toastUhr = null;
function toastWeg() { state.flash = null; toastText = null; clearTimeout(toastUhr); document.querySelectorAll('.flash.toast').forEach(n => n.remove()); }
function toastPlanen() {
  if (!document.querySelector('.flash.toast')) { if (!state.flash) toastText = null; return; }
  const txt = state.flash; if (txt === toastText) return; toastText = txt; clearTimeout(toastUhr);
  const dauer = Math.min(15000, 5000 + String(txt || '').replace(/<[^>]*>/g, '').length * 45);
  const tick = () => { if (state.flash !== txt) return; const n = document.querySelector('.flash.toast'); if (n && n.matches(':hover, :focus-within')) { toastUhr = setTimeout(tick, 1500); return; } toastWeg(); };
  toastUhr = setTimeout(tick, dauer);
}
new MutationObserver(toastPlanen).observe(document.documentElement, { childList: true, subtree: true });
document.addEventListener('click', e => { if (e.target.closest && e.target.closest('.toast-x')) { e.stopPropagation(); e.preventDefault(); toastWeg(); } }, true);

// ======== Punkt 5b: eigene Nachfrage- und Eingabefenster statt der grauen Browser-Fenster ========
function frage(text, o = {}) {
  return new Promise(res => {
    const mitEingabe = o.eingabe !== undefined, hg = document.createElement('div'); hg.className = 'dlg-hg';
    hg.innerHTML = `<div class="dlg" role="alertdialog" aria-modal="true" aria-labelledby="dlg-t"><p id="dlg-t">${esc(text).replace(/\n/g, '<br>')}</p>
      ${mitEingabe ? `<input type="text" class="f dlg-in" value="${esc(o.eingabe)}" aria-label="${esc(text)}">` : ''}
      <div class="dlg-k">${o.nurOk ? '' : `<button type="button" class="btn ghost" data-dlg="0">${esc(o.nein || 'Abbrechen')}</button>`}<button type="button" class="btn ${o.gefahr ? 'gefahr' : ''}" data-dlg="1">${esc(o.ja || 'OK')}</button></div></div>`;
    const wert = ok => mitEingabe ? (ok ? hg.querySelector('.dlg-in').value : null) : ok;
    const zu = v => { hg.remove(); document.removeEventListener('keydown', taste, true); if (vorher && vorher.focus && document.contains(vorher)) try { vorher.focus(); } catch (_) {} res(v); };
    const taste = e => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); zu(wert(false)); }
      else if (e.key === 'Enter' && !(document.activeElement && document.activeElement.dataset && document.activeElement.dataset.dlg === '0')) { e.preventDefault(); e.stopPropagation(); zu(wert(true)); }
      else if (e.key === 'Tab') { const f = [...hg.querySelectorAll('input, button')]; const i = f.indexOf(document.activeElement); e.preventDefault(); f[(i + (e.shiftKey ? f.length - 1 : 1)) % f.length].focus(); }
    };
    const vorher = document.activeElement;
    hg.addEventListener('click', e => { e.stopPropagation(); const b = e.target.closest('[data-dlg]'); if (b) zu(wert(b.dataset.dlg === '1')); else if (e.target === hg) zu(wert(false)); });
    ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'input', 'change'].forEach(n => hg.addEventListener(n, e => e.stopPropagation()));
    document.addEventListener('keydown', taste, true); document.body.appendChild(hg);
    const f = hg.querySelector('.dlg-in') || hg.querySelector('[data-dlg="1"]'); f.focus(); if (f.select) f.select();
  });
}
const eingabe = (text, vorgabe = '', o = {}) => frage(text, { ...o, eingabe: vorgabe == null ? '' : String(vorgabe), ja: o.ja || 'Übernehmen' });
window.frage = frage; window.eingabe = eingabe;""")

rep(".flash { background: var(--accent-soft); color: var(--accent); border-radius: 8px; padding: 8px 12px; font-size: 14px; }",
""".flash { background: var(--accent-soft); color: var(--accent); border-radius: 8px; padding: 8px 12px; font-size: 14px; }
.flash.toast { position: fixed; right: 20px; bottom: 20px; z-index: 1500; max-width: min(460px, calc(100vw - 40px)); display: flex; gap: 10px; align-items: flex-start;
  background: var(--panel); color: var(--ink); border: 1px solid var(--line); border-left: 4px solid var(--accent); box-shadow: 0 10px 30px rgba(0,0,0,.22); padding: 12px 12px 12px 14px; animation: toastRein .18s ease-out; }
.flash.toast .toast-text { flex: 1; line-height: 1.4; } .flash.toast a { color: var(--accent); }
.toast-x { border: 0; background: none; color: var(--muted); cursor: pointer; font-size: 15px; padding: 0 2px; line-height: 1; }
@keyframes toastRein { from { transform: translateY(12px); opacity: 0; } to { transform: none; opacity: 1; } }
@media (max-width: 760px) { .flash.toast { left: 10px; right: 10px; bottom: 10px; max-width: none; } }
.dlg-hg { position: fixed; inset: 0; z-index: 2000; background: rgba(10,20,15,.5); display: grid; place-items: center; padding: 16px; }
.dlg { background: var(--panel); color: var(--ink); border: 1px solid var(--line); border-radius: 12px; box-shadow: 0 20px 60px rgba(0,0,0,.35); width: min(440px, 100%); padding: 20px; display: grid; gap: 14px; animation: toastRein .15s ease-out; }
.dlg p { margin: 0; line-height: 1.45; font-size: 15px; }
.dlg-in { width: 100%; box-sizing: border-box; }
.dlg-k { display: flex; justify-content: flex-end; gap: 8px; flex-wrap: wrap; }""")

# ---- Nachfragen im Seitenskript ----
rep("if (G.varianten.length > 1 && confirm(`Aufstellung „${G.varianten[G.aktiv].name}“ löschen?`)) { G.varianten.splice(G.aktiv, 1); G.aktiv = Math.max(0, G.aktiv - 1); render(); }",
    "if (G.varianten.length > 1) frage(`Aufstellung „${G.varianten[G.aktiv].name}“ löschen?`, %s).then(ok => { if (!ok || G.varianten.length < 2) return; G.varianten.splice(G.aktiv, 1); G.aktiv = Math.max(0, G.aktiv - 1); render(); });" % L)
rep("if (i >= 0 && confirm(`Dienst „${duties[i].title}“ löschen?`)) { duties.splice(i, 1); render(); } }",
    "if (i >= 0) { const did = d.dutydel; frage(`Dienst „${duties[i].title}“ löschen?`, %s).then(ok => { const j = duties.findIndex(x => x.id === did); if (!ok || j < 0) return; duties.splice(j, 1); render(); }); } }" % L)
rep("    if (!confirm(`Prinzip „${x.name}“ löschen?${nutz ? `\\n\\n${nutz} Einheiten oder Übungen sind ihm zugeordnet; sie bleiben erhalten, nur ohne Prinzip.` : ''}`)) return;\n    principles.splice(principles.indexOf(x), 1);",
    "    frage(`Prinzip „${x.name}“ löschen?${nutz ? `\\n\\n${nutz} Einheiten oder Übungen sind ihm zugeordnet; sie bleiben erhalten, nur ohne Prinzip.` : ''}`, %s).then(ok => { if (!ok) return;\n    const pix = principles.indexOf(x); if (pix < 0) return; principles.splice(pix, 1);" % L)
rep("    state.flash = `Prinzip „${x.name}“ gelöscht.`; render(); }", "    state.flash = `Prinzip „${x.name}“ gelöscht.`; render(); }); }")
rep("if (i >= 0 && confirm('Termin wirklich löschen?')) { const t = events[i]; events.splice(i, 1);",
    "if (i >= 0) { const eid = d.evdel; frage('Termin wirklich löschen?', %s).then(ok => { const i = events.findIndex(x => x.id === eid); if (!ok || i < 0) return; const t = events[i]; events.splice(i, 1);" % L)
rep("state.evForm = null; state.flash = `„${t.title}“ gelöscht.`; render(); } }", "state.evForm = null; state.flash = `„${t.title}“ gelöscht.`; render(); }); } }")
rep("if (confirm(`Tafel „${T.name}“ löschen?`)) { state.tafeln = tafeln().filter(x => x.id !== T.id); state.tafelAktiv = null; state.tafelSpot = null; render(); } }",
    "frage(`Tafel „${T.name}“ löschen?`, %s).then(ok => { if (!ok) return; state.tafeln = tafeln().filter(x => x.id !== T.id); state.tafelAktiv = null; state.tafelSpot = null; render(); }); }" % L)
rep("if (h && confirm(`Standard „${h.name}“ löschen?`)) { state.standards = standards().filter(x => x.id !== d.stdweg); if (state.tafelSpot && state.tafelSpot.b === d.stdweg) state.tafelSpot = null; render(); } }",
    "if (h) { const sid = d.stdweg; frage(`Standard „${h.name}“ löschen?`, %s).then(ok => { if (!ok) return; state.standards = standards().filter(x => x.id !== sid); if (state.tafelSpot && state.tafelSpot.b === sid) state.tafelSpot = null; render(); }); } }" % L)
rep("""if (x && confirm(`Probespieler „${x.name}“ entfernen? Er verschwindet auch von allen Tafeln und Standards.`)) {
    state.probespieler = probespieler().filter(y => y.id !== d.probeweg);
    for (const b of [...tafeln(), ...standards()]) b.xi = (b.xi || []).map(id => (id === d.probeweg ? null : id));
    render(); } }""",
    """if (x) { const pw = d.probeweg; frage(`Probespieler „${x.name}“ entfernen? Er verschwindet auch von allen Tafeln und Standards.`, {ja: 'Entfernen', gefahr: true}).then(ok => { if (!ok) return;
    state.probespieler = probespieler().filter(y => y.id !== pw);
    for (const b of [...tafeln(), ...standards()]) b.xi = (b.xi || []).map(id => (id === pw ? null : id));
    render(); }); } }""")
rep("if (b && confirm('Alle Pfeile, Zonen und Texte auf diesem Feld löschen?')) { b.pfeile = []; b.zonen = []; b.texte = []; b.at = TODAY; render(); } }",
    "if (b) frage('Alle Pfeile, Zonen und Texte auf diesem Feld löschen?', %s).then(ok => { if (!ok) return; b.pfeile = []; b.zonen = []; b.texte = []; b.at = TODAY; render(); }); }" % L)
rep("""    if (!confirm(`Schritt ${(b.schritt || 0) + 1} löschen?`)) return; tAnim = null;
    b.schritte.splice(b.schritt || 0, 1); b.schritt = Math.min(b.schritt || 0, b.schritte.length - 1); tLaden(b, b.schritte[b.schritt]);
    if (b.schritte.length === 1) { delete b.schritte; delete b.schritt; } b.at = TODAY; render(); }""",
    """    frage(`Schritt ${(b.schritt || 0) + 1} löschen?`, %s).then(ok => { if (!ok || !Array.isArray(b.schritte) || b.schritte.length < 2) return; tAnim = null;
    b.schritte.splice(b.schritt || 0, 1); b.schritt = Math.min(b.schritt || 0, b.schritte.length - 1); tLaden(b, b.schritte[b.schritt]);
    if (b.schritte.length === 1) { delete b.schritte; delete b.schritt; } b.at = TODAY; render(); }); }""" % L)
rep("""    if (!confirm(`Variante ${tVarBuchst(i)}${b.varianten[i].name ? ' („' + b.varianten[i].name + '“)' : ''} mit ihrem ganzen Ablauf löschen?`)) return; tAnim = null;
    const aktiv = id === b.variante; b.varianten.splice(i, 1);
    if (aktiv) tVarLaden(b, b.varianten[Math.max(0, i - 1)]);
    if (b.varianten.length < 2) { delete b.varianten; delete b.variante; }
    b.at = TODAY; render(); }""",
    """    frage(`Variante ${tVarBuchst(i)}${b.varianten[i].name ? ' („' + b.varianten[i].name + '“)' : ''} mit ihrem ganzen Ablauf löschen?`, %s).then(ok => {
    const i = Array.isArray(b.varianten) ? b.varianten.findIndex(x => x.id === id) : -1; if (!ok || i < 0) return; tAnim = null;
    const aktiv = id === b.variante; b.varianten.splice(i, 1);
    if (aktiv) tVarLaden(b, b.varianten[Math.max(0, i - 1)]);
    if (b.varianten.length < 2) { delete b.varianten; delete b.variante; }
    b.at = TODAY; render(); }); }""" % L)
rep("if (b.freigabe) { if (!confirm(`Freigabe für „${b.name || 'Ohne Namen'}“ zurücknehmen? Die Spieler sehen es dann nicht mehr.`)) return; delete b.freigabe; delete b.freigabeAm; b.at = TODAY; render(); return; }",
    "if (b.freigabe) { frage(`Freigabe für „${b.name || 'Ohne Namen'}“ zurücknehmen? Die Spieler sehen es dann nicht mehr.`, {ja: 'Zurücknehmen'}).then(ok => { if (!ok) return; delete b.freigabe; delete b.freigabeAm; b.at = TODAY; render(); }); return; }")
rep("else if (confirm(`„${b.name || 'Ohne Namen'}“ für die Spieler freigeben?`)) ok(); }",
    "else frage(`„${b.name || 'Ohne Namen'}“ für die Spieler freigeben?`, {ja: 'Freigeben'}).then(j => { if (j) ok(); }); }")

# ---- Eingabefenster (statt prompt) ----
rep("else if (d.tumben) { const T = tafelAktiv(), n = prompt('Name der Tafel', T.name); if (n && n.trim()) { T.name = n.trim().slice(0, 40); T.at = TODAY; render(); } }",
    "else if (d.tumben) { const T = tafelAktiv(); eingabe('Name der Tafel', T.name).then(n => { if (n && n.trim()) { T.name = n.trim().slice(0, 40); T.at = TODAY; render(); } }); }")
rep("""    const neuName = prompt('Name der neuen Variante (z. B. „Pass zum Innenverteidiger“):', ''); if (neuName === null) return;
    if (!Array.isArray(b.varianten) || !b.varianten.length) {
      const alt = prompt('Und wie heißt der bisherige Ablauf (Variante A)?', ''); if (alt === null) return;""",
    """    (async () => {
    const neuName = await eingabe('Name der neuen Variante (z. B. „Pass zum Innenverteidiger“):', '', {ja: 'Anlegen'}); if (neuName === null) return;
    if (!Array.isArray(b.varianten) || !b.varianten.length) {
      const alt = await eingabe('Und wie heißt der bisherige Ablauf (Variante A)?', ''); if (alt === null) return;""")
rep("Jetzt Pfeile zeichnen und mit „+ Schritt“ den Ablauf aufbauen.`; render(); }", "Jetzt Pfeile zeichnen und mit „+ Schritt“ den Ablauf aufbauen.`; render(); })(); }")
rep("const n = prompt('Name der Variante:', v.name || ''); if (n === null) return; v.name = n.trim(); b.at = TODAY; render(); }",
    "eingabe('Name der Variante:', v.name || '').then(n => { if (n === null) return; v.name = n.trim(); b.at = TODAY; render(); }); }")
rep("""    const n = prompt('Name der neuen Tafel:', ''); if (n === null) return;
    const T = tafelNeu((n.trim() || `Tafel ${tafeln().length + 1}`).slice(0, 40));
    if (o.startsWith('phase:')) T.phase = o.slice(6); if (o.startsWith('sys:')) T.f = o.slice(4); if (o === 'vorb') T.spielvorb = true;
    bibOeffnen('t', T.id); }""",
    """    eingabe('Name der neuen Tafel:', '', {ja: 'Anlegen'}).then(n => { if (n === null) return;
    const T = tafelNeu((n.trim() || `Tafel ${tafeln().length + 1}`).slice(0, 40));
    if (o.startsWith('phase:')) T.phase = o.slice(6); if (o.startsWith('sys:')) T.f = o.slice(4); if (o === 'vorb') T.spielvorb = true;
    bibOeffnen('t', T.id); }); }""")
rep("""    const n = prompt(`Neue Taktiktafel zum Prinzip „${p.name}“ – Name:`, p.name); if (n === null) return;""",
    """    eingabe(`Neue Taktiktafel zum Prinzip „${p.name}“ – Name:`, p.name, {ja: 'Anlegen'}).then(n => { if (n === null) return;""")
rep("if (PH4.includes(p.phase)) T.phase = p.phase; bibOeffnen('t', T.id); }", "if (PH4.includes(p.phase)) T.phase = p.phase; bibOeffnen('t', T.id); }); }")
rep(""", t = prompt('Text auf dem Feld', '');
    if (t && t.trim()) {""", """;
    eingabe('Text auf dem Feld', '').then(t => { if (t && t.trim()) {""")
rep("...(state.tafelFarbe ? { farbe: state.tafelFarbe } : {}) }); b.at = TODAY; render(); } } return; }",
    "...(state.tafelFarbe ? { farbe: state.tafelFarbe } : {}) }); b.at = TODAY; render(); } } }); return; }")
rep("""      const t = prompt('Text ändern (leer lassen zum Löschen)', x.t); if (t === null) return;
      if (t.trim()) x.t = t.trim().slice(0, 120); else b.texte = b.texte.filter(q => q !== x); b.at = TODAY; render(); } return; }""",
    """      eingabe('Text ändern (leer lassen zum Löschen)', x.t).then(t => { if (t === null) return;
      if (t.trim()) x.t = t.trim().slice(0, 120); else b.texte = b.texte.filter(q => q !== x); b.at = TODAY; render(); }); } return; }""")
assert 'confirm(' not in s and 'prompt(' not in s, 'noch Browser-Fenster übrig'

# ======== Punkt 3: Trainingskarte mit einer Hauptaktion, der Rest im „⋯“-Menü ========
rep("""`<span class="row" style="gap:6px"><a class="btn ghost small" href="#einheit" data-settrain="${e.id}">Training öffnen</a><a class="btn ghost small" href="#training" data-pickfor="${e.id}">Übung hinzufügen</a></span><div class="tc-ctl"><select""",
    """`<div class="tc-ctl"><select""")
rep("""      <button class="btn ghost small" data-suggest="${e.id}">${ICON.spark} KI-Vorschlag</button></div>`}""",
    """      <details class="mehr"><summary class="btn ghost small" aria-label="Weitere Aktionen" title="Weitere Aktionen">⋯</summary><div class="mehr-menu" role="menu">
        <a role="menuitem" href="#einheit" data-settrain="${e.id}">Training öffnen</a><a role="menuitem" href="#training" data-pickfor="${e.id}">Übung hinzufügen</a><button role="menuitem" type="button" data-suggest="${e.id}">${ICON.spark} KI-Vorschlag</button></div></details></div>`}""")
rep(".tc-ctl select { width: 100%; min-width: 0; }",
""".tc-ctl select { width: 100%; min-width: 0; }
details.mehr { position: relative; } details.mehr > summary { list-style: none; min-width: 36px; font-size: 18px; line-height: 1; padding: 4px 10px; }
details.mehr > summary::-webkit-details-marker { display: none; }
.mehr-menu { position: absolute; right: 0; top: calc(100% + 4px); z-index: 30; min-width: 200px; display: grid; padding: 6px; background: var(--panel); border: 1px solid var(--line); border-radius: 10px; box-shadow: 0 10px 30px rgba(0,0,0,.18); }
.mehr-menu > a, .mehr-menu > button { display: flex; gap: 8px; align-items: center; text-align: left; padding: 8px 10px; border: 0; border-radius: 6px; background: none; color: var(--ink); font: inherit; font-size: 14px; text-decoration: none; cursor: pointer; }
.mehr-menu > a:hover, .mehr-menu > button:hover { background: var(--accent-soft); }
.mehr-menu svg { width: 14px; height: 14px; }""")
rep("function trainingCard(e) {", """document.addEventListener('click', e => { document.querySelectorAll('details.mehr[open]').forEach(m => { if (!m.contains(e.target) || e.target.closest('.mehr-menu')) m.open = false; }); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') document.querySelectorAll('details.mehr[open]').forEach(m => { m.open = false; }); });
function trainingCard(e) {""")

open(p, 'w').write(s)
