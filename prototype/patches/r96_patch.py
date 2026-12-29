import sys
p = sys.argv[1]; s = open(p).read()
def rep(a, b, count=1):
    global s
    assert a in s, a[:110]
    s = s.replace(a, b) if count == 0 else s.replace(a, b, count)

# ---- Spieler-App: Reihenfolge der Reiter – „App“ in die erste Zeile, „Spiel“ und „Analytics“ unten ----
rep("const tabs = [['start','Start',true],['mitfahrt','Fahrgemeinschaft',true],['dienste','Dienste',true],['kalender','Kalender',pv.kalender],['spiel','Spiel',pv.vorbereitung||pv.nachbereitung],['taktik','Taktik',pvTafelListe().length>0],['analytics','Analytics',pv.analyticsTeam||pv.analyticsSelf],['app','App',true]].filter(t=>t[2]);",
    "const tabs = [['start','Start',true],['mitfahrt','Fahrgemeinschaft',true],['dienste','Dienste',true],['kalender','Kalender',pv.kalender],['app','App',true],['spiel','Spiel',pv.vorbereitung||pv.nachbereitung],['analytics','Analytics',pv.analyticsTeam||pv.analyticsSelf],['taktik','Taktik',pvTafelListe().length>0]].filter(t=>t[2]);")
rep('<div class="ptabs">${tabs.map(([k,l])=>`<button data-pvtab="${k}" class="${state.pvTab===k?\'on\':\'\'}">${l}</button>`).join(\'\')}</div>',
    '<div class="ptabs">${tabs.map(([k,l])=>`${k===\'spiel\'?\'<span class="ptabs-bruch"></span>\':\'\'}<button data-pvtab="${k}" class="${state.pvTab===k?\'on\':\'\'}">${l}</button>`).join(\'\')}</div>')
rep(".ptabs { display: flex; gap: 4px; flex-wrap: wrap; }", ".ptabs { display: flex; gap: 4px; flex-wrap: wrap; }\n.ptabs-bruch { flex-basis: 100%; height: 0; }")
open(p, 'w').write(s)
