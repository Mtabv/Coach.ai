import sys
p = sys.argv[1]; s = open(p).read()
def rep(a, b, count=1):
    global s
    assert a in s, a[:110]
    s = s.replace(a, b) if count == 0 else s.replace(a, b, count)

# ---- Neue Übungsart „Rondos“ (nur zusätzlich auswählbar, bestehende Übungen bleiben unverändert) ----
rep("const KINDS = ['Spielform','Übungsform','Standard','Athletik','Fußballspezifische Erwärmung','Sonstige'];",
    "const KINDS = ['Spielform','Übungsform','Standard','Athletik','Fußballspezifische Erwärmung','Rondos','Sonstige'];")
rep(".exthumb.k-Sonstige {", ".exthumb.k-Rondos { background: var(--tr-soft); color: var(--accent); }\n.exthumb.k-Sonstige {")
open(p, 'w').write(s)
