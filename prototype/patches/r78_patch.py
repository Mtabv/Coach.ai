import sys
p = sys.argv[1]; s = open(p).read()
def rep(a, b, count=1):
    global s
    assert a in s, a[:110]
    s = s.replace(a, b) if count == 0 else s.replace(a, b, count)

# ---- Taktik: Einstieg über die Bibliothek (Reiter Bibliothek zuerst, Taktiktafel danach) ----
rep("[['tafel', 'Taktiktafel'], ['bib', 'Bibliothek']].map(([k, l]) => `<button type=\"button\" data-phtab=\"${k}\" class=\"${(state.phTab === 'bib' ? 'bib' : 'tafel') === k",
    "[['bib', 'Bibliothek'], ['tafel', 'Taktiktafel']].map(([k, l]) => `<button type=\"button\" data-phtab=\"${k}\" class=\"${(state.phTab === 'tafel' ? 'tafel' : 'bib') === k")
rep("return state.phTab === 'bib' ? vTafelBib() : vTaktiktafel(); }", "return state.phTab === 'tafel' ? vTaktiktafel() : vTafelBib(); }")
open(p, 'w').write(s)
