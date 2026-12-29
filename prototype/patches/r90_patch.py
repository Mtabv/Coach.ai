import sys
p = sys.argv[1]; s = open(p).read()
def rep(a, b, count=1):
    global s
    assert a in s, a[:110]
    s = s.replace(a, b) if count == 0 else s.replace(a, b, count)

# ---- Team › App-Nutzung: wer den Spieler-Link geöffnet hat und wer die App nutzt (nur Trainerteam) ----
# Inhalt kommt von src/teamzentrale/rolle.ts (Daten vom Server), hier nur Reiter, Platzhalter und Aufgabe.

rep("tabs:[['kader','Kader'],['kommunikation','Kommunikation','komTab','uebersicht']",
    "tabs:[['kader','Kader','kTab','liste'],['kader','App-Nutzung','kTab','nutzung'],['kommunikation','Kommunikation','komTab','uebersicht']")
rep("const TAB_VORGABE = { trainTab:'aktuell', komTab:'uebersicht', anaTab:'team', setTab:'training' };",
    "const TAB_VORGABE = { trainTab:'aktuell', komTab:'uebersicht', anaTab:'team', setTab:'training', kTab:'liste' };")
# Betreuer sehen den Reiter nicht
rep("const bereichTabs = b => b.tabs.filter(([t]) => seiteErlaubt(t) && (t !== 'aenderungen' || R.aenderungen));",
    "const bereichTabs = b => b.tabs.filter(([t, , f, w]) => seiteErlaubt(t) && (t !== 'aenderungen' || R.aenderungen) && !(w === 'nutzung' && window.BETREUER_SEITEN));")
# Alter Zustand „tafel“ (Taktiktafel lag früher im Kader)
rep("  exercises.forEach(x => { if (x && x.kind === 'Rondos') x.kind = 'Rondo'; });\n",
    "  exercises.forEach(x => { if (x && x.kind === 'Rondos') x.kind = 'Rondo'; });\n  if (state.kTab === 'tafel' || (state.kTab === 'nutzung' && window.BETREUER_SEITEN)) state.kTab = 'liste';\n")

rep("function vKader() {", """function vAppNutzung() {
  return `${demo}<div class="head"><div><h1>App-Nutzung</h1><p>Wer seinen persönlichen Link geöffnet hat und wer 11Plan nutzt. Nur für das Trainerteam sichtbar.</p></div></div>
  <div data-nutzung11="liste"><p class="sub">Wird geladen …</p></div>`;
}
function vKader() {
  if (state.kTab === 'nutzung') return vAppNutzung();""")

# Aufgabe: Link seit 3 Tagen da, aber nie geöffnet
rep("    // Einstellungen: was für Dossier und Spieltag noch fehlt",
    """    const AN = window.APP_NUTZUNG;
    if (AN && AN.nichtGeoeffnet && AN.nichtGeoeffnet.length) { const n = AN.nichtGeoeffnet.length;
      add('team', 'kader|kTab:nutzung', `${n} ${n === 1 ? 'Spieler hat' : 'Spieler haben'} den App-Link noch nicht geöffnet`, esc(AN.nichtGeoeffnet.slice(0, 4).join(', ') + (n > 4 ? ` und ${n - 4} weitere` : '')) + ' · erinnern oder neuen Link schicken',
        'href="#kader" data-kz="kTab:nutzung"'); }
    // Einstellungen: was für Dossier und Spieltag noch fehlt""")
open(p, 'w').write(s)
