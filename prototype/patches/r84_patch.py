import sys
p = sys.argv[1]; s = open(p).read()
def rep(a, b, count=1):
    global s
    assert a in s, a[:110]
    s = s.replace(a, b) if count == 0 else s.replace(a, b, count)

# ---- Taktiktafel: Werkzeugleiste bleibt beim Scrollen oben sichtbar, Feld passt in die Bildschirmhöhe ----
rep(".tfeldzeile { grid-template-columns: minmax(0, 520px) minmax(220px, 1fr); }",
""".tfeldzeile { grid-template-columns: minmax(0, 520px) minmax(220px, 1fr); }
.twz { position: sticky; top: 0; z-index: 25; background: var(--panel); padding: 8px 0; }
.twz.klebt { box-shadow: 0 6px 16px rgba(0,0,0,.14); border-bottom: 1px solid var(--line); }
.tfeldzeile > .tpitch.hoch { width: min(100%, calc((100vh - 96px) * 68 / 105)); }
.tfeldzeile > .tpitch.voll { width: min(100%, calc((100vh - 96px) * 105 / 68)); }
.tstd .tpitch.halb { width: min(100%, calc((100vh - 96px) * 68 / 52.5)); }""")
rep("function tafelWerkzeuge(b, key, klein) {", """// Schatten unter der Werkzeugleiste, sobald sie oben am Rand klebt
addEventListener('scroll', () => { document.querySelectorAll('.twz').forEach(w => { const r = w.getBoundingClientRect(); w.classList.toggle('klebt', r.top <= 0.5 && r.bottom > 0 && scrollY > 0); }); }, { passive: true });
function tafelWerkzeuge(b, key, klein) {""")
open(p, 'w').write(s)
