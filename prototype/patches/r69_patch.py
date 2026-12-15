import sys
p = sys.argv[1]; s = open(p).read()
def rep(a, b, count=1):
    global s
    assert a in s, a[:110]
    s = s.replace(a, b) if count == 0 else s.replace(a, b, count)

# ---- Rückennummer und Kapitäne selbst festlegen ----
# FuPa liefert Nummer und Kapitän; das Trainerteam kann beides im Spielerprofil überschreiben:
# state.rueckennummern = {pid: '11'}, state.kapitaene = {'1': pid, '2': pid, '3': pid}.
# Sobald state.kapitaene existiert, gilt nur noch diese Liste (der FuPa-Kapitän zählt dann nicht mehr).
rep("const _renderOhneNoten = render;", """function spielerInfoAnwenden() {
  const nr = state.rueckennummern || {}, K = state.kapitaene;
  for (const p of players) {
    if (p._fupa === undefined) p._fupa = {nr: p.nr, captain: !!p.captain};
    p.nr = nr[p.id] != null && nr[p.id] !== '' ? String(nr[p.id]) : p._fupa.nr;
    const rang = K ? +(Object.entries(K).find(([, id]) => id === p.id) || [0])[0] : (p._fupa.captain ? 1 : 0);
    p.kapitaen = rang; p.captain = rang > 0;
  }
}
const _renderOhneNoten = render;""")
rep("""render = function () {
  const sum = {}, n = {};""", """render = function () {
  spielerInfoAnwenden();
  const sum = {}, n = {};""")
rep("${p.captain?' · Kapitän':''}", "${p.captain?` · ${p.kapitaen > 1 ? p.kapitaen + '. ' : ''}Kapitän`:''}", 0)
rep("""${p.captain?' <span class="pill">C</span>':''}</span></td><td>${p.pos}</td><td>${zusagePill(p.id)}</td>""",
    """${p.captain?` <span class="pill" title="${p.kapitaen}. Kapitän">C${p.kapitaen > 1 ? p.kapitaen : ''}</span>`:''}</span></td><td>${p.pos}</td><td>${zusagePill(p.id)}</td>""")

# Profil: Knopf „Nummer & Kapitän“ mit kleinem Formular
rep("""    <div class="row">${state.inaktivForm === p.id ?""", """    <div class="row">${state.infoForm === p.id ? `<span class="row infoform" style="gap:6px;align-items:center"><label class="note" for="info-nr">Nr.</label><input type="text" inputmode="numeric" class="f" id="info-nr" value="${esc(p.nr || '')}" style="width:64px">
        <label class="note" for="info-kap">Kapitän</label><select class="f" id="info-kap" style="width:auto">${[[0, 'nein'], [1, '1. Kapitän'], [2, '2. Kapitän'], [3, '3. Kapitän']].map(([r, l]) => `<option value="${r}" ${p.kapitaen === r ? 'selected' : ''}>${l}</option>`).join('')}</select>
        <button class="btn small" data-infosave="${p.id}">Speichern</button><button class="btn ghost small" data-infoform="">Abbrechen</button></span>`
      : `<button class="btn ghost small" data-infoform="${p.id}">Nummer & Kapitän</button>`}${state.inaktivForm === p.id ?""")
rep("  else if (d.komtab) {", """  else if (d.infoform !== undefined) { state.infoForm = d.infoform || null; render(); }
  else if (d.infosave) { const pid = d.infosave, q = P(pid), nr = ((document.getElementById('info-nr') || {}).value || '').trim(), rang = +((document.getElementById('info-kap') || {}).value || 0);
    if (nr && !/^\\d{1,3}$/.test(nr)) { alert('Bitte eine Nummer von 1 bis 999 eingeben.'); return; }
    state.rueckennummern = state.rueckennummern || {};
    if (nr && nr !== String(q._fupa.nr || '')) state.rueckennummern[pid] = nr; else delete state.rueckennummern[pid];
    if (!state.kapitaene) { state.kapitaene = {}; const alt = players.find(x => x._fupa.captain); if (alt) state.kapitaene['1'] = alt.id; }
    for (const [r, id] of Object.entries(state.kapitaene)) if (id === pid) delete state.kapitaene[r];
    const vorher = rang ? state.kapitaene[String(rang)] : null;
    if (rang) state.kapitaene[String(rang)] = pid;
    state.infoForm = null;
    const doppelt = nr && players.find(x => x.id !== pid && String(x.nr) === nr && spielerAktiv(x));
    state.flash = `Gespeichert: ${q.name}${nr ? `, Nr. ${nr}` : ''}${rang ? `, ${rang}. Kapitän` : ''}.${vorher && vorher !== pid ? ` ${(P(vorher) || {}).name || ''} ist dafür nicht mehr ${rang}. Kapitän.` : ''}${doppelt ? ` Achtung: Die Nr. ${nr} hat auch ${doppelt.name}.` : ''}`;
    render(); }
  else if (d.komtab) {""")
open(p, 'w').write(s)
