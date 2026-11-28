import sys
p = sys.argv[1]; s = open(p).read()
def rep(a, b, count=1):
    global s
    assert a in s, a[:110]
    s = s.replace(a, b) if count == 0 else s.replace(a, b, count)

# ---- Jede Aufstellung hat ihre eigenen Positionen (v.pos); kein gemeinsames „Eigenes System“ mehr ----
# Vorher lagen verschobene Positionen in FORMATIONS['Eigenes System'] – geteilt von allen Aufstellungen und Spielen.
rep("const aufst = gid => { const A = aufstGruppe(gid); return A.varianten[A.aktiv]; };",
    """const aufst = gid => { const A = aufstGruppe(gid); return A.varianten[A.aktiv]; };
/** Positionen einer Aufstellung: eigene (nach Verschieben) oder die des gewählten Systems. */
const varF = v => (v && Array.isArray(v.pos) && v.pos.length ? v.pos : FORMATIONS[v && v.f] || FORMATIONS[Object.keys(FORMATIONS).find(k => k !== UNSAVED)]);
const systemName = v => (v && Array.isArray(v.pos) && v.pos.length && !FORMATIONS[v.f] ? 'Eigenes System' : v.f);""")
# Älteren Stand übernehmen: Aufstellungen mit „Eigenes System“ bekommen eine eigene Kopie der Positionen
rep("""  if (!(A.aktiv >= 0 && A.aktiv < A.varianten.length)) A.aktiv = 0;
  return state.aufst[gid] = A;""",
    """  if (!(A.aktiv >= 0 && A.aktiv < A.varianten.length)) A.aktiv = 0;
  for (const v of A.varianten) if (v.f === UNSAVED && !Array.isArray(v.pos)) v.pos = (FORMATIONS[UNSAVED] || FORMATIONS[Object.keys(FORMATIONS)[0]]).map(r => [...r]);
  return state.aufst[gid] = A;""")
rep("""const A = aufst(g.id), F = FORMATIONS[A.f] || FORMATIONS[Object.keys(FORMATIONS)[0]], squad""", """const A = aufst(g.id), F = varF(A), squad""")
rep("""<span class="note">${v.xi.filter(Boolean).length}/${(FORMATIONS[v.f] || []).length}</span>""", """<span class="note">${v.xi.filter(Boolean).length}/${varF(v).length}</span>""")
rep("""${Object.keys(FORMATIONS).map(f => `<button data-form="${esc(f)}" class="${A.f === f ? 'on' : ''}">${esc(f)}</button>`).join('')}</div></div>""",
    """${Object.keys(FORMATIONS).filter(f => f !== UNSAVED).map(f => `<button data-form="${esc(f)}" class="${A.f === f && !(A.pos && A.pos.length) ? 'on' : ''}">${esc(f)}</button>`).join('')}${A.pos && A.pos.length ? '<button class="on" disabled>Eigenes System</button>' : ''}</div></div>""")
rep("""${A.f === UNSAVED ? `<div class="row q"><span>Eigenes System. Unter welchem Namen speichern?</span>""",
    """${A.pos && A.pos.length ? `<div class="row q"><span>Eigenes System dieser Aufstellung. Als System für später speichern?</span>""")
rep("""const F = FORMATIONS[A.f] || [];
    const ziel""", """const F = varF(A);
    const ziel""")
rep("""    aufstellung: (() => { if (!(state.aufst || {})[gid]) return null; const liste = aufstGruppe(gid).varianten.map(v => { const F = FORMATIONS[v.f] || []; return { name: v.name, system: v.f,""",
    """    aufstellung: (() => { if (!(state.aufst || {})[gid]) return null; const liste = aufstGruppe(gid).varianten.map(v => { const F = varF(v) || []; return { name: v.name, system: systemName(v),""")
# System wählen: Positionen des Systems, eigene Positionen verwerfen
rep("""if (A) A.f = d.form; else state.formation = d.form;""", """if (A) { A.f = d.form; A.pos = null; } else state.formation = d.form;""")
# Neue Aufstellung: vollständige, unabhängige Kopie (Spieler und Positionen)
rep("""G.varianten.push({ name: `Aufstellung ${G.varianten.length + 1}`, f: v.f, xi: [...v.xi] });""",
    """G.varianten.push({ name: `Aufstellung ${G.varianten.length + 1}`, f: v.f, xi: [...v.xi], pos: Array.isArray(v.pos) ? v.pos.map(r => [...r]) : null });""")
# Verschieben: nur die Positionen dieser einen Aufstellung ändern
rep("""    const pg = document.getElementById('pitch'), A = pg && pg.dataset.gid ? aufst(pg.dataset.gid) : null, akt = A ? A.f : state.formation;
    if (akt !== UNSAVED) { FORMATIONS[UNSAVED] = FORMATIONS[akt].map(r=>[...r]); if (A) A.f = UNSAVED; else state.formation = UNSAVED; }
    FORMATIONS[UNSAVED][drag.i][1] = Math.round(drag.x); FORMATIONS[UNSAVED][drag.i][2] = Math.round(drag.y);""",
    """    const pg = document.getElementById('pitch'), A = pg && pg.dataset.gid ? aufst(pg.dataset.gid) : null;
    if (A) {
      if (!Array.isArray(A.pos) || !A.pos.length) A.pos = varF(A).map(r => [...r]);
      if (A.pos[drag.i]) { A.pos[drag.i][1] = Math.round(drag.x); A.pos[drag.i][2] = Math.round(drag.y); }
    }""")
# Eigenes System speichern: aus den Positionen dieser Aufstellung
rep("""    FORMATIONS[n] = FORMATIONS[UNSAVED].map(r=>[...r]); delete FORMATIONS[UNSAVED]; const pg = document.getElementById('pitch'); if (pg && pg.dataset.gid) aufst(pg.dataset.gid).f = n; else state.formation = n; state.sysName = ''; render(); }""",
    """    const pg = document.getElementById('pitch'), A = pg && pg.dataset.gid ? aufst(pg.dataset.gid) : null;
    if (A && Array.isArray(A.pos) && A.pos.length) { FORMATIONS[n] = A.pos.map(r => [...r]); A.f = n; A.pos = null; } state.sysName = ''; state.flash = `System „${n}“ gespeichert – auch für andere Aufstellungen wählbar.`; render(); }""")
open(p, 'w').write(s); print('ok')
