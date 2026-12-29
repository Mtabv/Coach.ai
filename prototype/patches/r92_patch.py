import sys
p = sys.argv[1]; s = open(p).read()
def rep(a, b, count=1):
    global s
    assert a in s, a[:110]
    s = s.replace(a, b) if count == 0 else s.replace(a, b, count)

# ---- Spieler-App: Wappen bei allen Spielen, Zeitplan erst, wenn der Treffpunkt steht ----
i = s.index("function pvKalender"); j = s.index("<div class=\"head\"><div><h1>Spielersicht (Vorschau)</h1>", i)
teil = s[i:j]
n = teil.count("gameTitle(")
assert n >= 5, n
teil = teil.replace("gameTitle(", "gameTitleH(")
s = s[:i] + teil + s[j:]

rep("""        <span class="note" style="white-space:pre-line">${esc(state.texts['zeitplan-'+ng.id] ?? flowText(ng))}</span>""",
    """        ${String(state.texts['treffpunkt-'+ng.id] || '').trim() ? `<span class="note" style="white-space:pre-line">${esc(state.texts['zeitplan-'+ng.id] ?? flowText(ng))}</span>` : '<span class="note">Der Zeitplan kommt, sobald der Treffpunkt feststeht.</span>'}""")
rep(".pt { background: var(--panel);", """.phone .crest, .pw-fahrt .crest { width: 18px; height: 18px; vertical-align: -4px; margin-right: 4px; }
.phone .crest.init { font-size: 8px; }
.pt { background: var(--panel);""")
open(p, 'w').write(s)
