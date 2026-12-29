import sys
p = sys.argv[1]; s = open(p).read()
def rep(a, b, count=1):
    global s
    assert a in s, a[:110]
    s = s.replace(a, b) if count == 0 else s.replace(a, b, count)
def zwischen(anfang, ende, neu):
    global s
    i = s.index(anfang); j = s.index(ende, i)
    s = s[:i] + neu + s[j:]

# ---- Spieltagsdossier: wer es geöffnet hat (echte Zahlen vom Server), nur verfügbare Spieler zählen, Erinnern per Push ----
# window.DOSSIER_GELESEN = { gid: { pid: {erst, zuletzt, anzahl} } } kommt aus src/teamzentrale/rolle.ts (nur Trainerteam).

zwischen("function readBox(g) {", "function factCard(f) {", r"""/** Wer am Spieltag verfügbar ist: aktiv, keine Abwesenheit/Verletzung, nicht abgesagt. */
function verfuegbarAm(g) {
  return aktiveSpieler(g.date).map(p => { const t = attEntry(g.id, p.id), a = absentFor(p.id, g.date, 'gm');
    return { p, grund: t && t.s === 'nein' ? `abgesagt${t.why ? ': ' + t.why : ''}` : a ? a.why : '' }; });
}
/** Freigegeben: Haken in der Vorbereitung oder Dossier-PDF hochgeladen. */
const dossierFrei = g => !!(state.released[g.id] || (window.DOSSIER_PDFS || {})[g.id]);
const dossierLeserVon = g => (window.DOSSIER_GELESEN || {})[g.id] || {};
const leseZeit = ms => { const d = new Date(ms); return `${WD[d.getDay()]} ${d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' })}. ${d.toTimeString().slice(0, 5)}`.replace('..', '.'); };
function dossierOffen(g) { const G = dossierLeserVon(g); return verfuegbarAm(g).filter(x => !x.grund && !G[x.p.id]); }
/** Für das Spielerprofil: freigegebene Dossiers, für die der Spieler verfügbar war, und wie viele er geöffnet hat. */
window.dossierBilanz = pid => { const gs = games().filter(dossierFrei); let von = 0, auf = 0;
  gs.forEach(g => { const v = verfuegbarAm(g).find(x => x.p.id === pid); if (!v || v.grund) return; von++; if (dossierLeserVon(g)[pid]) auf++; }); return { von, auf }; };
function readBox(g) {
  if (!dossierFrei(g)) return `<div class="card readbox"><div class="row between"><div><h3>Für Spieler freigeben</h3><p class="sub">Noch nicht freigegeben. Spieler sehen das Dossier erst nach der Freigabe.</p></div><button class="btn small" data-release="${g.id}">Freigeben</button></div></div>`;
  if (!window.DOSSIER_GELESEN) return `<div class="card readbox"><h3>Dossier freigegeben</h3><p class="sub" style="margin:0">Wer es geöffnet hat, sieht nur das Trainerteam.</p></div>`;
  const G = dossierLeserVon(g), V = verfuegbarAm(g), ver = V.filter(x => !x.grund), weg = V.filter(x => x.grund);
  const auf = ver.filter(x => G[x.p.id]), offen = ver.filter(x => !G[x.p.id]), push = (window.APP_NUTZUNG || {}).push || {};
  const vor = `${g.home ? 'gegen' : 'bei'} ${g.opp}`, bis = `${WD[dt(g.date).getDay()]} ${fmt(g.date)}`;
  const text = `Das Spieltagsdossier ${vor} ist da. Bitte bis ${bis} anschauen: in 11Plan unter „Spiel“.`;
  return `<details class="card readbox" ${state.readboxAuf ? 'open' : ''}><summary class="row between"><div><h3>Dossier freigegeben · geöffnet von ${auf.length} von ${ver.length} verfügbaren Spielern</h3><p class="sub">Tippen für die Namen. Gezählt wird, wer das Dossier-PDF in seiner App geöffnet hat. Wer im Urlaub, verletzt oder abgesagt ist, muss nicht.</p></div>
      <div class="readbar" aria-hidden="true"><span style="width:${ver.length ? Math.round(auf.length / ver.length * 100) : 0}%"></span></div></summary>
    <div class="grid g3 readlisten"><div><b>Geöffnet (${auf.length})</b><ul class="list">${auf.map(({ p }) => `<li><span>${esc(p.name)}</span><span class="note">${leseZeit(G[p.id].erst)}${G[p.id].anzahl > 1 ? ` · ${G[p.id].anzahl}×` : ''}</span></li>`).join('') || '<li class="note">noch niemand</li>'}</ul></div>
      <div><b>Noch nicht (${offen.length})</b><ul class="list">${offen.map(({ p }) => `<li><span>${esc(p.name)}</span><span class="note">${push[p.id] ? '🔔' : 'nur in der App'}</span></li>`).join('') || '<li class="note">alle haben es geöffnet 👍</li>'}</ul>
        ${offen.length ? `<button type="button" class="btn ghost small" data-dossiererinnern="${g.id}" data-an="${offen.map(x => x.p.id).join(',')}" data-text="${esc(text)}">${offen.length === 1 ? 'Erinnern' : `Alle ${offen.length} erinnern`}</button>` : ''}</div>
      <div><b>Nicht verfügbar (${weg.length})</b><ul class="list">${weg.map(({ p, grund }) => `<li><span>${esc(p.name)}</span><span class="note">${esc(grund)}${G[p.id] ? ' · hat es trotzdem geöffnet' : ''}</span></li>`).join('') || '<li class="note">niemand</li>'}</ul></div></div></details>`;
}
document.addEventListener('toggle', e => { if (e.target.classList && e.target.classList.contains('readbox')) state.readboxAuf = e.target.open; }, true);
""")

# Aufgabe ab dem Tag vor dem Spiel
rep("    // Training: ab einem Tag vorher, solange keine Einheit geplant ist",
    """    if (nx && dossierFrei(nx) && window.DOSSIER_GELESEN && addDays(nx.date, -1) <= TODAY) { const o = dossierOffen(nx);
      if (o.length) add('spiele', 'spieltag', `${o.length} ${o.length === 1 ? 'Spieler hat' : 'Spieler haben'} das Dossier noch nicht geöffnet`, `${nx.home ? 'gegen' : 'bei'} ${esc(nx.opp)}, ${WD[dt(nx.date).getDay()]} ${fmt(nx.date)} · ${esc(o.slice(0, 4).map(x => x.p.name).join(', '))}${o.length > 4 ? ' …' : ''}`,
        `href="#spiel-vorbereitung" data-setgame="${nx.id}"`, [['spiel-vorbereitung', '.readbox', '.readbox']]); }
    // Training: ab einem Tag vorher, solange keine Einheit geplant ist""")
rep(".aufg-blink { animation: aufg11 .9s ease-out 2; }", """.aufg-blink { animation: aufg11 .9s ease-out 2; }
.readlisten { align-items: start; margin-top: 10px; } .readlisten .list li { gap: 8px; }""")
open(p, 'w').write(s)
