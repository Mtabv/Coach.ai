import sys
p = sys.argv[1]; s = open(p).read()
def rep(a, b, count=1):
    global s
    assert a in s, a[:110]
    s = s.replace(a, b) if count == 0 else s.replace(a, b, count)

# ---- Übungen und Trainingseinheiten löschen; Übungsart „Rondos“ heißt jetzt „Rondo“ ----

# 1. „Rondo“ statt „Rondos“, bestehende Übungen werden beim Laden umgestellt
rep("'Fußballspezifische Erwärmung','Rondos','Sonstige'];", "'Fußballspezifische Erwärmung','Rondo','Sonstige'];")
rep(".exthumb.k-Rondos {", ".exthumb.k-Rondo {")
rep("  faktenFuerSpiel();\n", "  exercises.forEach(x => { if (x && x.kind === 'Rondos') x.kind = 'Rondo'; });\n  faktenFuerSpiel();\n")

# 2. Gelöschte Übungen und Einheiten bleiben als Abbild in state, damit Trainings, in denen sie
#    schon eingeplant waren, sie weiter anzeigen (nichts geht verloren, rückgängig über „Änderungen“).
rep("const X = id => exercises.find(e=>e.id===id) || {id,",
    "const X = id => exercises.find(e=>e.id===id) || (typeof state !== 'undefined' && state.geloeschteUebungen && state.geloeschteUebungen[id] ? { ...state.geloeschteUebungen[id], geloescht: true, fehlt: true } : null) || {id,")
rep("const U = id => units.find(u=>u.id===id);",
    "const U = id => units.find(u=>u.id===id) || (typeof state !== 'undefined' && state.geloeschteEinheiten && state.geloeschteEinheiten[id] ? { ...state.geloeschteEinheiten[id], geloescht: true } : undefined);")

rep("function vUebung() {", r"""/** Übung löschen: raus aus dem Pool und aus allen Trainingseinheiten. Vergangene Trainings behalten ihren Ablauf. */
function uebungLoeschen(id) {
  const x = exercises.find(e => e.id === id); if (!x) return;
  const inEinheiten = units.filter(u => u.ex.includes(id));
  const inTrainings = trainings().filter(e => exListOf(e).includes(id));
  const frage = `Übung „${x.name}“ löschen?\n\nSie verschwindet aus dem Übungspool${inEinheiten.length ? ` und aus ${inEinheiten.length === 1 ? 'der Trainingseinheit' : 'den Trainingseinheiten'}: ${inEinheiten.map(u => u.name).join(', ')}` : ''}.`
    + (inTrainings.length ? `\nIn ${inTrainings.length === 1 ? 'einem Training' : inTrainings.length + ' Trainings'}, in denen sie schon eingeplant war, bleibt sie zum Nachlesen stehen.` : '')
    + `\n\nRückgängig machen geht unter Einstellungen › Änderungen.`;
  if (!confirm(frage)) return;
  // Vergangene Trainings mit einer dieser Einheiten: Ablauf festhalten, bevor die Einheit sich ändert
  trainings().filter(e => e.date < TODAY && !e.ex && e.unit && inEinheiten.some(u => u.id === e.unit)).forEach(e => { e.ex = [...U(e.unit).ex]; });
  state.geloeschteUebungen = state.geloeschteUebungen || {};
  state.geloeschteUebungen[id] = JSON.parse(JSON.stringify(x));
  inEinheiten.forEach(u => { u.ex = u.ex.filter(k => k !== id); });
  exercises.splice(exercises.indexOf(x), 1);
  state.exId = null; state.trainTab = 'uebungen';
  state.flashNext = `Übung „${esc(x.name)}“ gelöscht.`;
  location.hash = 'training';
}
/** Trainingseinheit löschen: Die Übungen darin bleiben im Pool; Trainings, die sie nutzen, zeigen sie weiter. */
function einheitLoeschen(id) {
  const u = units.find(x => x.id === id); if (!u) return;
  const kommend = trainings().filter(e => e.unit === id && e.date >= TODAY);
  const frage = `Trainingseinheit „${u.name}“ löschen?\n\nDie ${u.ex.length === 1 ? 'Übung darin bleibt' : u.ex.length + ' Übungen darin bleiben'} im Übungspool.`
    + (kommend.length ? `\nIn ${kommend.length === 1 ? 'einem geplanten Training' : kommend.length + ' geplanten Trainings'} ist sie schon eingeplant, dort bleibt sie stehen.` : '')
    + `\nVergangene Trainings zeigen sie weiter an.\n\nRückgängig machen geht unter Einstellungen › Änderungen.`;
  if (!confirm(frage)) return;
  state.geloeschteEinheiten = state.geloeschteEinheiten || {};
  state.geloeschteEinheiten[id] = JSON.parse(JSON.stringify(u));
  units.splice(units.indexOf(u), 1);
  state.unitId = null; state.trainTab = 'einheiten';
  state.flashNext = `Trainingseinheit „${esc(u.name)}“ gelöscht.`;
  location.hash = 'training';
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-exloeschen],[data-unitloeschen]'); if (!b) return;
  e.preventDefault();
  if (b.dataset.exloeschen) uebungLoeschen(b.dataset.exloeschen); else einheitLoeschen(b.dataset.unitloeschen);
});
function vUebung() {""")

# Knöpfe (nicht für Betreuer)
rep("""    <a class="btn ghost small" href="#uebung-neu" data-exedit="${e.id}">Bearbeiten</a></div>""",
    """    <span class="row" style="gap:8px"><a class="btn ghost small" href="#uebung-neu" data-exedit="${e.id}">Bearbeiten</a>${window.BETREUER_SEITEN ? '' : `<button type="button" class="btn ghost small loeschen11" data-exloeschen="${e.id}">Übung löschen</button>`}</span></div>""")
rep("""  <div class="row" style="margin-top:12px"><a class="btn ghost" href="#training" data-ttabgo="einheiten">Zurück zu den Trainingseinheiten</a></div>`;""",
    """  <div class="row between" style="margin-top:12px"><a class="btn ghost" href="#training" data-ttabgo="einheiten">Zurück zu den Trainingseinheiten</a>${window.BETREUER_SEITEN ? '' : `<button type="button" class="btn ghost small loeschen11" data-unitloeschen="${u.id}">Trainingseinheit löschen</button>`}</div>`;""")

rep(".crumb a { color: var(--accent); }", """.crumb a { color: var(--accent); }
.btn.loeschen11 { color: var(--game); border-color: color-mix(in srgb, var(--game) 45%, transparent); }
.btn.loeschen11:hover { background: color-mix(in srgb, var(--game) 12%, transparent); }""")
open(p, 'w').write(s)
