import sys
p = sys.argv[1]; s = open(p).read()
def rep(a, b, count=1):
    global s
    assert a in s, a[:110]
    s = s.replace(a, b) if count == 0 else s.replace(a, b, count)

# ---- Offene Aufgaben: eigene Aufgaben, Gesprächsimpulse gebündelt, Impulse pausieren; Kader ohne toten Knopf ----

# 1. Gesprächsimpulse pausieren (z. B. Winterpause): bis einschließlich state.impulsPause keine Impulse
rep("function talkNews() {", """const impulsePausiert = () => !!state.impulsPause && TODAY <= state.impulsPause;
function talkNews() {
  if (impulsePausiert()) return [];""")

# 2. Eigene Aufgaben (state.eigeneAufgaben, gespeichert wie alles andere): fällige zählen mit, spätere stehen darunter
rep("const L = [], add = (b, t, titel, sub, a, z = []) => L.push({ b, t, titel, sub, a, z });",
    """const L = [], add = (b, t, titel, sub, a, z = [], extra = {}) => L.push({ b, t, titel, sub, a, z, ...extra });
  eigeneAufgaben().filter(x => !x.faellig || x.faellig <= TODAY).forEach(x => add('woche', 'dashboard', esc(x.titel), eigeneSub(x), '', [], { eigen: x }));""")
# Gesprächsimpulse als Gruppe markieren
rep("""add('team', 'kommunikation|komTab:uebersicht', `Gesprächsimpuls: ${m.title}`, m.sub, `href="${m.href}" ${m.attrs || ''}`, """,
    """add('team', 'kommunikation|komTab:uebersicht', `Gesprächsimpuls: ${m.title}`, m.sub, `href="${m.href}" ${m.attrs || ''}`, """)
rep("""[['kommunikation', `.komgrid a.msg[data-talk="${m.p.id}|${m.code}"]`, 'a']]));""",
    """[['kommunikation', `.komgrid a.msg[data-talk="${m.p.id}|${m.code}"]`, 'a']], { impuls: m }));""")

rep("function aufgabenKarte() {", r"""const eigeneAufgaben = () => (Array.isArray(state.eigeneAufgaben) ? state.eigeneAufgaben : []).filter(x => x && !x.erledigt);
function eigeneSub(x) {
  const f = x.faellig ? (x.faellig < TODAY ? `überfällig seit ${fmt(x.faellig)}` : x.faellig === TODAY ? 'heute fällig' : `fällig ${WD[dt(x.faellig).getDay()]} ${fmt(x.faellig)}`) : 'ohne Datum';
  return `${f}${x.notiz ? ' · ' + esc(x.notiz) : ''}${x.von === 'ki' ? ' · von 11Plan KI' : ''}`;
}
const eigeneZeile = (x, spaeter) => `<div class="aufg eigen ${spaeter ? 'spaeter' : ''}"><input type="checkbox" class="aufg-ok" data-aufgok="${esc(x.id)}" aria-label="Erledigt: ${esc(x.titel)}" title="Erledigt">
  <span><b>${esc(x.titel)}</b><small>${eigeneSub(x)}</small></span><button type="button" class="ib" data-aufgweg="${esc(x.id)}" title="Aufgabe löschen" aria-label="Aufgabe löschen">${ICON.x}</button></div>`;
function aufgabeNeuForm() {
  return state.aufgNeuAuf ? `<div class="aufg-neu"><input type="text" class="f" id="aufg-neu-t" placeholder="Was ist zu tun? z. B. Trikots bestellen" aria-label="Neue Aufgabe">
    <input type="date" class="f" id="aufg-neu-d" value="" aria-label="Fällig am (optional)" title="Fällig am (optional)">
    <button type="button" class="btn small" data-aufgsave="1">Speichern</button><button type="button" class="btn ghost small" data-aufgneu="0">Abbrechen</button></div>` : '';
}
function impulsPauseForm(knapp) {
  if (impulsePausiert()) return `<span class="note">Gesprächsimpulse pausiert bis ${fmt(state.impulsPause)}</span> <button type="button" class="btn ghost small" data-impulsweiter="1">Wieder anzeigen</button>`;
  return `<span class="row impuls-pause" style="gap:6px;flex-wrap:nowrap">${knapp ? '' : '<span class="note">Pause, z. B. Winterpause:</span>'}<label class="visually-hidden" for="impuls-bis">Pausieren bis</label><input type="date" class="f" id="impuls-bis" value="${addDays(TODAY, 21)}" min="${TODAY}" style="width:auto">
    <button type="button" class="btn ghost small" data-impulspause="1">Pausieren</button></span>`;
}
function aufgabenKarte() {
  const A = aufgaben(), sym = k => (ALLE_BEREICHE.find(b => b.k === k) || {}).i || '';
  const eigen = A.filter(x => x.eigen), imp = A.filter(x => x.impuls), rest = A.filter(x => !x.eigen && !x.impuls);
  const spaeter = eigeneAufgaben().filter(x => x.faellig && x.faellig > TODAY).sort((a, b) => a.faellig.localeCompare(b.faellig));
  const link = x => `<a class="aufg" ${x.a} data-aufg11="${esc(ohneTags(x.titel))}"><span class="aufg-i">${sym(AUFG_ICON[x.b])}</span><span><b>${x.titel}</b><small>${x.sub}</small></span><span class="aufg-pfeil">›</span></a>`;
  const n = eigen.length + rest.length;
  const kopf = [n ? (n === 1 ? '1 Aufgabe' : `${n} Aufgaben`) : '', imp.length ? `${imp.length} Gesprächsimpulse` : ''].filter(Boolean).join(' · ');
  const gruppe = imp.length ? `<details class="aufg-gruppe" ${state.impulseAuf ? 'open' : ''}><summary class="aufg"><span class="aufg-i">${sym('team')}</span><span><b>Gesprächsimpulse</b><small>Anregungen aus den Zahlen, wer ein Gespräch brauchen könnte</small></span><span class="pill warn">${imp.length}</span></summary>
      <div class="aufg-liste">${imp.map(x => link({ ...x, titel: x.titel.replace(/^Gesprächsimpuls: /, '') })).join('')}</div>
      <div class="aufg-fuss">${impulsPauseForm(false)}</div></details>`
    : impulsePausiert() ? `<div class="aufg-fuss">${impulsPauseForm(false)}</div>` : '';
  return `<section class="card aufg11"><div class="row between"><h3>Offene Aufgaben</h3><span class="row" style="gap:10px"><span class="note">${kopf}</span>${state.aufgNeuAuf ? '' : '<button type="button" class="btn ghost small" data-aufgneu="1">+ Aufgabe</button>'}</span></div>
    ${aufgabeNeuForm()}
    ${eigen.length || rest.length ? `<div class="aufg-liste">${eigen.map(x => eigeneZeile(x.eigen, false)).join('')}${rest.map(link).join('')}</div>` : (imp.length ? '' : '<p class="sub" style="margin:0">Gerade ist nichts offen. 👍</p>')}
    ${gruppe}
    ${spaeter.length ? `<details class="aufg-spaeter"><summary class="note">Später fällig (${spaeter.length})</summary><div class="aufg-liste">${spaeter.map(x => eigeneZeile(x, true)).join('')}</div></details>` : ''}</section>`;
}
document.addEventListener('toggle', e => { if (e.target.classList && e.target.classList.contains('aufg-gruppe')) state.impulseAuf = e.target.open; }, true);
document.addEventListener('click', e => {
  const t = e.target.closest && e.target.closest('[data-aufgneu],[data-aufgsave],[data-aufgweg],[data-impulspause],[data-impulsweiter]'); if (!t) return;
  const d = t.dataset;
  if (d.aufgneu) { state.aufgNeuAuf = d.aufgneu === '1'; const m = t.closest('details.kz-neu'); if (m) m.open = false; if (state.aufgNeuAuf && location.hash !== '#dashboard') { location.hash = 'dashboard'; setTimeout(() => { const f = document.getElementById('aufg-neu-t'); if (f) f.focus(); }, 50); return; } render(); if (state.aufgNeuAuf) { const f = document.getElementById('aufg-neu-t'); if (f) { f.scrollIntoView({ block: 'center' }); f.focus(); } } }
  else if (d.aufgsave) aufgabeSpeichern();
  else if (d.aufgweg) { const x = (state.eigeneAufgaben || []).find(a => a.id === d.aufgweg); if (x && confirm(`Aufgabe „${x.titel}“ löschen?`)) { state.eigeneAufgaben = state.eigeneAufgaben.filter(a => a !== x); render(); } }
  else if (d.impulspause) { const f = document.getElementById('impuls-bis'); const bis = f && f.value; if (!bis || bis < TODAY) { alert('Bitte ein Datum ab heute wählen.'); return; } state.impulsPause = bis; render(); }
  else if (d.impulsweiter) { delete state.impulsPause; render(); }
});
function aufgabeSpeichern() {
  const t = document.getElementById('aufg-neu-t'), dd = document.getElementById('aufg-neu-d'), titel = t ? t.value.trim() : '';
  if (!titel) { if (t) t.focus(); return; }
  state.eigeneAufgaben = Array.isArray(state.eigeneAufgaben) ? state.eigeneAufgaben : [];
  state.eigeneAufgaben.push({ id: 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), titel: titel.slice(0, 200), faellig: dd && dd.value ? dd.value : '', notiz: '', am: TODAY, von: 'hand' });
  state.aufgNeuAuf = false; render();
}
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target && (e.target.id === 'aufg-neu-t' || e.target.id === 'aufg-neu-d')) { e.preventDefault(); aufgabeSpeichern(); } if (e.key === 'Escape' && e.target && e.target.id === 'aufg-neu-t') { state.aufgNeuAuf = false; render(); } });
document.addEventListener('change', e => {
  const t = e.target; if (!t.dataset || !t.dataset.aufgok) return;
  const x = (state.eigeneAufgaben || []).find(a => a.id === t.dataset.aufgok); if (!x) return;
  const zeile = t.closest('.aufg'); if (zeile) zeile.classList.add('weg');
  setTimeout(() => { x.erledigt = TODAY; render(); }, 350);
});
function alteAufgabenKarte() {""")

# „+ Neu“ im Dashboard: auch eine Aufgabe
rep("neu:[['Termin', `type=\"button\" data-addev=\"${TODAY}\"`]]", "neu:[['Aufgabe', 'type=\"button\" data-aufgneu=\"1\"'], ['Termin', `type=\"button\" data-addev=\"${TODAY}\"`]]")

# 3. Kommunikation › Übersicht: Pause auch dort
rep("""<section class="card"><div class="row between"><h3>Gesprächsimpulse</h3><span class="pill ${imp.length?'warn':''}">${imp.length}</span></div>""",
    """<section class="card"><div class="row between"><h3>Gesprächsimpulse</h3><span class="pill ${imp.length?'warn':''}">${imp.length}</span></div>
      <div class="kom-pause">${impulsPauseForm(true)}</div>""")

# 4. Kader: Knopf ohne Funktion entfernen
rep('<button class="btn">Spieler anlegen</button>', '')

rep(".aufg-blink { animation: aufg11 .9s ease-out 2; }", """.aufg-blink { animation: aufg11 .9s ease-out 2; }
.aufg.eigen { cursor: default; } .aufg.eigen .aufg-ok { width: 20px; height: 20px; margin: 0 4px; accent-color: var(--accent); cursor: pointer; }
.aufg.eigen.spaeter { opacity: .75; } .aufg.weg { opacity: .35; text-decoration: line-through; transition: opacity .3s; }
.aufg-neu { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; margin: 8px 0; } .aufg-neu #aufg-neu-t { flex: 1 1 240px; } .aufg-neu #aufg-neu-d { width: auto; }
.aufg-gruppe { margin-top: 8px; } .aufg-gruppe > summary { list-style: none; cursor: pointer; } .aufg-gruppe > summary::-webkit-details-marker { display: none; }
.aufg-gruppe > summary .pill { margin-left: auto; } .aufg-gruppe[open] > summary { margin-bottom: 6px; }
.aufg-gruppe > .aufg-liste { padding-left: 14px; } .aufg-fuss { margin-top: 8px; display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
.aufg-spaeter { margin-top: 10px; } .aufg-spaeter > summary { cursor: pointer; }
.kom-pause { margin: 4px 0 8px; display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }""")
open(p, 'w').write(s)
