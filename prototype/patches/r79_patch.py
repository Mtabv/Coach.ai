import sys
p = sys.argv[1]; s = open(p).read()
def rep(a, b, count=1):
    global s
    assert a in s, a[:110]
    s = s.replace(a, b) if count == 0 else s.replace(a, b, count)

# ---- Trainingseinheiten: immer mit Prinzip (ohne Prinzip stürzte die Trainingsansicht ab) ----
# Schwerpunkt ohne laufenden Block: erstes Prinzip statt Fehler
rep("const focusPr = () => state.weekFocus || currentFocus.pr;",
    "const focusPr = () => state.weekFocus || (currentFocus && currentFocus.pr) || (principles[0] || {}).id || 'ath';")
# Speichern: das angezeigte Prinzip übernehmen, auch wenn es nicht aktiv gewählt wurde
rep("    const id = 'un' + Date.now(); units.push({id, name: nu.name.trim(), pr: nu.pr, ex: [...nu.ex]});",
    "    if (!nu.pr) nu.pr = (document.getElementById('nu-pr') || {}).value || focusPr();\n    const id = 'un' + Date.now(); units.push({id, name: nu.name.trim(), pr: nu.pr, ex: [...nu.ex]});")
# Reparatur: gespeicherte Einheiten ohne Prinzip bekommen eins, Verweise auf fehlende Übungen fallen weg
rep("function render() {\n  toteBilderEntfernen();",
    """/** Einheiten ohne Prinzip oder mit gelöschten Übungen würden die Trainingsansicht abstürzen lassen: reparieren. */
function einheitenPruefen() {
  units.forEach(u => {
    if (!u.pr) u.pr = focusPr();
    if (!Array.isArray(u.ex)) u.ex = [];
    if (u.ex.some(id => !X(id))) u.ex = u.ex.filter(id => X(id));
  });
}
function render() {
  einheitenPruefen();
  toteBilderEntfernen();""")
open(p, 'w').write(s)
