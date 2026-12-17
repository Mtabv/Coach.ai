import sys
p = sys.argv[1]; s = open(p).read()
def rep(a, b, count=1):
    global s
    assert a in s, a[:110]
    s = s.replace(a, b) if count == 0 else s.replace(a, b, count)

# ---- Taktiktafel: Spieler und Gegenspieler farbig markieren (Ring um den Punkt) ----
# Werkzeug „Färben“ + Farbe wählen, dann Spieler oder Gegner antippen. Gespeichert je Position:
# b.ringe = { index: farbe } (eigene), b.gringe = { index: farbe } (Gegner). Farbe „Standard“ nimmt den Ring weg.
rep("function tafelFeld(T, b, key, art) {", """const tRingK = (m, i) => tFarbeOk((m || {})[i]) ? ' ring' : '';
const tRingS = (m, i) => { const c = tFarbeOk((m || {})[i]); return c ? `;--ring:${c}` : ''; };
function tafelFeld(T, b, key, art) {""")
rep("""class="spot gspot" data-gspot="${key}|${i}" style="left:${l}%;top:${o}%\"""", """class="spot gspot${tRingK(b.gringe, i)}" data-gspot="${key}|${i}" style="left:${l}%;top:${o}%${tRingS(b.gringe, i)}\"""")
rep("""'leer'}" data-tspot="${key}|${i}" style="left:${l}%;top:${o}%\"""", """'leer'}${tRingK(b.ringe, i)}" data-tspot="${key}|${i}" style="left:${l}%;top:${o}%${tRingS(b.ringe, i)}\"""")
# Färben: auch Spieler und Gegner
rep("""  if (wz === 'faerben') { const tx = e.target.closest('.ttext'), z = e.target.closest('[data-tzeich]'), b = tafelBoard(key); if (!b || (!tx && !z)) return; const c = state.tafelFarbe || null;""",
"""  if (wz === 'faerben') { const sp = e.target.closest('.tspot, .gspot'); if (sp) { const b = tafelBoard(key); if (!b) return; const c = state.tafelFarbe || null;
      const eigen = sp.classList.contains('tspot'), i = +(eigen ? sp.dataset.tspot : sp.dataset.gspot).split('|')[1], f = eigen ? 'ringe' : 'gringe';
      const m = { ...(b[f] || {}) }; if (c) m[i] = c; else delete m[i]; if (Object.keys(m).length) b[f] = m; else delete b[f];
      state.tafelDragged = true; setTimeout(() => { state.tafelDragged = false; }, 400); b.at = TODAY; render(); return; }
    const tx = e.target.closest('.ttext'), z = e.target.closest('[data-tzeich]'), b = tafelBoard(key); if (!b || (!tx && !z)) return; const c = state.tafelFarbe || null;""")
# Radierer: Gegner löschen verschiebt die Ringe der folgenden Gegner
rep("""      else { const g = b.gegner; g.pos = gegnerF(b).map(r => [...r]); g.pos.splice(+gs.dataset.gspot.split('|')[1], 1); }""",
"""      else { const g = b.gegner, gi = +gs.dataset.gspot.split('|')[1]; g.pos = gegnerF(b).map(r => [...r]); g.pos.splice(gi, 1);
        if (b.gringe) { const m = {}; for (const [k, v] of Object.entries(b.gringe)) { const n = +k; if (n < gi) m[n] = v; else if (n > gi) m[n - 1] = v; } if (Object.keys(m).length) b.gringe = m; else delete b.gringe; } }""")
rep("<button type=\"button\" class=\"${wz === w ? 'on' : ''}\" data-twz", "<button type=\"button\" class=\"${wz === w ? 'on' : ''}\" data-twz")
rep("'Färben: Pfeil, Zone oder Text antippen, bekommt die gewählte Farbe'", "'Färben: Pfeil, Zone, Text, Spieler oder Gegner antippen, bekommt die gewählte Farbe (Farbe „Standard“ nimmt sie wieder weg)'")
rep("const modus = wz === 'radier' || wz === 'faerben' ? 'radier' :", "const modus = wz === 'radier' || wz === 'faerben' ? 'radier' + (wz === 'faerben' ? ' faerben' : '') :")
rep("</style>", """.spot.ring .dot { border-color: var(--ring); box-shadow: 0 0 0 3px var(--ring), 0 1px 4px rgba(0,0,0,.4); }
.tpitch.halb .spot.ring .dot { box-shadow: 0 0 0 2px var(--ring), 0 1px 3px rgba(0,0,0,.4); }
.tpitch.faerben .tspot { pointer-events: auto; cursor: pointer; }
</style>""")
open(p, 'w').write(s)
