import sys
p = sys.argv[1]; s = open(p).read()
def rep(a, b, count=1):
    global s
    assert a in s, a[:110]
    s = s.replace(a, b) if count == 0 else s.replace(a, b, count)

# ---- Spieler ab einem Datum inaktiv (state.inaktiv[pid] = 'JJJJ-MM-TT') ----
# Bis zum Vortag zählt der Spieler ganz normal, ab dem Datum nirgends mehr: Teilnahme, Zu- und Absagen,
# Verfügbarkeit, Spieltagskader, Dienste, Gesprächsimpulse. Im Kader bleibt er sichtbar (grau, „inaktiv ab …“).
rep("const absentOn = iso => absences.filter(a=>a.from<=iso && iso<=a.to);",
    """/** Inaktiv ab (Datum) oder null; ab diesem Tag zählt der Spieler nicht mehr mit. */
const inaktivAb = pid => ((typeof state !== 'undefined' && state.inaktiv) || {})[pid] || null;
const spielerAktiv = (p, iso) => { const ab = inaktivAb(typeof p === 'string' ? p : p.id); return !ab || (iso || TODAY) < ab; };
const aktiveSpieler = iso => players.filter(p => spielerAktiv(p, iso));
const absentOn = iso => absences.filter(a=>a.from<=iso && iso<=a.to && spielerAktiv(a.pid, iso));""")
rep("const availOn = iso => players.length - new Set(absentOn(iso).map(a=>a.pid)).size;",
    "const availOn = iso => aktiveSpieler(iso).length - new Set(absentOn(iso).map(a=>a.pid)).size;")
rep("""  const tw = players.filter(isTW), fp = players.filter(p=>!isTW(p));
  return { tw: tw.filter(p=>!out.has(p.id)).length""",
    """  const ak = aktiveSpieler(iso), tw = ak.filter(isTW), fp = ak.filter(p=>!isTW(p));
  return { tw: tw.filter(p=>!out.has(p.id)).length""")
rep("""  players.forEach(p => {
    const t = attEntry(e.id, p.id);""", """  aktiveSpieler(e.date).forEach(p => {
    const t = attEntry(e.id, p.id);""")
rep("""  for (const p of players) {
    const q = roleSeq(p), last6""", """  for (const p of aktiveSpieler(TODAY)) {
    const q = roleSeq(p), last6""")
rep("function seriesPlayers(x) { return x.who==='alle' ? players : x.who==='kapitaen' ? players.filter(q=>q.captain) : x.who==='tw' ? players.filter(isTW) : players.filter(q=>(x.pick||[]).includes(q.id)); }",
    "function seriesPlayers(x) { const ak = aktiveSpieler(TODAY); return x.who==='alle' ? ak : x.who==='kapitaen' ? ak.filter(q=>q.captain) : x.who==='tw' ? ak.filter(isTW) : ak.filter(q=>(x.pick||[]).includes(q.id)); }")
rep("  const squad = players.filter(p=>!out.has(p.id)).map(p=>p.name.split(' ')[1]).join(', ');",
    "  const squad = aktiveSpieler(g.date).filter(p=>!out.has(p.id)).map(p=>p.name.split(' ')[1]).join(', ');")
rep("ids = new Set(read.map(r=>r[0])), not = players.filter(p=>!ids.has(p.id));",
    "ids = new Set(read.map(r=>r[0])), not = aktiveSpieler(TODAY).filter(p=>!ids.has(p.id));")
rep("""<div class="pickgrid">${players.map(p => { const a = abw(p.id);""", """<div class="pickgrid">${aktiveSpieler(g.date).map(p => { const a = abw(p.id);""")
rep("      const frei = players.filter(p => !d.who.includes(p.id) && !abwesendAm(p.id, TODAY));",
    "      const frei = aktiveSpieler(TODAY).filter(p => !d.who.includes(p.id) && !abwesendAm(p.id, TODAY));")
rep("const verfuegbarFuer = d => { const tage = dienstTage(d).filter(iso => iso >= TODAY); return players.filter(p => p.id !== ME",
    "const verfuegbarFuer = d => { const tage = dienstTage(d).filter(iso => iso >= TODAY); return players.filter(p => tage.every(iso => spielerAktiv(p, iso)) && p.id !== ME")

# Kader: Anzahl aktiver Spieler, inaktive grau mit Datum
rep("<h1>Kader</h1><p>${players.length} Spieler laut FuPa.",
    "<h1>Kader</h1><p>${aktiveSpieler(TODAY).length} aktive Spieler laut FuPa${players.length > aktiveSpieler(TODAY).length ? `, ${players.length - aktiveSpieler(TODAY).length} inaktiv` : ''}.")
rep("""  ${list.map(p=>`<tr><td class="num">${p.nr}</td><td><span class="row" style="flex-wrap:nowrap;gap:8px">${av(p)}<a class="plink" href="#spieler" data-spieler="${p.id}"><b>${esc(p.name)}</b></a>""",
    """  ${list.map(p=>`<tr class="${inaktivAb(p.id) ? (spielerAktiv(p) ? 'wird-inaktiv' : 'inaktiv') : ''}"><td class="num">${p.nr}</td><td><span class="row" style="flex-wrap:nowrap;gap:8px">${av(p)}<a class="plink" href="#spieler" data-spieler="${p.id}"><b>${esc(p.name)}</b></a>${inaktivAb(p.id) ? `<span class="pill grey" title="Zählt ab diesem Tag nicht mehr mit">inaktiv ab ${fmt(inaktivAb(p.id))}</span>` : ''}""")

# Spielerprofil: Status und „Inaktiv setzen“ mit Datum
rep("""<div><h1>${esc(p.name)}</h1><p>${p.nr?`Nr. ${p.nr} · `:''}${p.pos}${p.captain?' · Kapitän':''}</p></div></div>
    <div class="row">""", """<div><h1>${esc(p.name)}</h1><p>${p.nr?`Nr. ${p.nr} · `:''}${p.pos}${p.captain?' · Kapitän':''}${inaktivAb(p.id) ? ` · <span class="pill grey">inaktiv ab ${fmt(inaktivAb(p.id))}${inaktivAb(p.id).slice(0,4)}</span>` : ''}</p></div></div>
    <div class="row">${state.inaktivForm === p.id ? `<span class="row inaktivform" style="gap:6px"><label class="note" for="inaktiv-ab">Inaktiv ab</label><input type="date" class="f" id="inaktiv-ab" value="${inaktivAb(p.id) || TODAY}" style="width:auto"><button class="btn small" data-inaktivsave="${p.id}">Speichern</button><button class="btn ghost small" data-inaktivform="">Abbrechen</button></span>`
      : inaktivAb(p.id) ? `<button class="btn ghost small" data-inaktivform="${p.id}">Datum ändern</button><button class="btn ghost small" data-aktiv="${p.id}">Wieder aktiv setzen</button>` : `<button class="btn ghost small" data-inaktivform="${p.id}">Inaktiv setzen</button>`}""")
rep("  else if (d.komtab) {", """  else if (d.inaktivform !== undefined) { state.inaktivForm = d.inaktivform || null; render(); if (d.inaktivform) setTimeout(() => { const i = document.getElementById('inaktiv-ab'); if (i) i.focus(); }, 0); }
  else if (d.inaktivsave) { const v = (document.getElementById('inaktiv-ab') || {}).value || '', name = (P(d.inaktivsave) || {}).name || 'Der Spieler';
    if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(v)) { alert('Bitte ein Datum wählen.'); return; }
    state.inaktiv = state.inaktiv || {}; state.inaktiv[d.inaktivsave] = v; state.inaktivForm = null;
    state.flash = `${name} ist ab ${fmt(v)}${v.slice(0,4)} inaktiv. Bis dahin zählt er ganz normal mit, ab dann nicht mehr in Teilnahme, Absagen und Auswertungen.`; render(); }
  else if (d.aktiv) { if (state.inaktiv) delete state.inaktiv[d.aktiv]; state.flash = `${(P(d.aktiv) || {}).name || 'Der Spieler'} ist wieder aktiv.`; render(); }
  else if (d.komtab) {""")
rep("</style>", """tr.inaktiv td { opacity: .5; } tr.inaktiv td:nth-child(2) { opacity: .8; }
</style>""")

open(p, 'w').write(s)
print('ok')
