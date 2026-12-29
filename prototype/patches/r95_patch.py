import sys
p = sys.argv[1]; s = open(p).read()
def rep(a, b, count=1):
    global s
    assert a in s, a[:110]
    s = s.replace(a, b) if count == 0 else s.replace(a, b, count)

# ---- Spieler-App › Spiel: Datum und Anstoß in eigener Zeile unter den Mannschaften (vorher Umbruch mitten im Titel) ----
rep("<b>${gameTitleH(ng)}, ${fmt(ng.date)} ${ng.time}</b>",
    "<b class=\"pw-spieltitel\">${gameTitleH(ng)}</b><span class=\"pw-anstoss\">📅 ${wochentag(ng.date)} ${fmt(ng.date)} · Anstoß ${ng.time} Uhr${ng.place ? ` · ${esc(String(ng.place).replace('Sportplatz ', ''))}` : ''}</span>")
rep(".pw-liste { display: grid;", """.pw-spieltitel .gt { gap: 2px 4px; } .pw-anstoss { font-size: 14px; margin-top: -4px; }
.pw-liste { display: grid;""")
open(p, 'w').write(s)
