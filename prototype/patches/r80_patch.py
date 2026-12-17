import sys
p = sys.argv[1]; s = open(p).read()
def rep(a, b, count=1):
    global s
    assert a in s, a[:110]
    s = s.replace(a, b) if count == 0 else s.replace(a, b, count)

# ---- Trainingseinheit öffnen: Überschrift in der Liste führt zur Ansicht mit allen Übungen ----
rep("""        <div class="row between"><b>${u.name}</b><span class="note">${unitMin(u)} min</span></div>""",
    """        <div class="row between"><a class="unit-titel" href="#einheit-info" data-unitopen="${u.id}"><b>${esc(u.name)}</b></a><span class="note">${unitMin(u)} min</span></div>""")
rep("  if (d.ttabgo) state.trainTab = d.ttabgo;\n",
    "  if (d.ttabgo) state.trainTab = d.ttabgo;\n  if (d.unitopen) { state.unitId = d.unitopen; state.picked = null; }\n")
rep("(['einheit','uebung','uebung-neu','einheit-neu'].includes(cur))", "(['einheit','uebung','uebung-neu','einheit-neu','einheit-info'].includes(cur))")
rep("'einheit-neu':vEinheitNeu,", "'einheit-neu':vEinheitNeu,'einheit-info':vEinheitInfo,")
rep("function vEinheitNeu() {", r"""/** Eine Trainingseinheit mit allen Übungen (Reihenfolge, Dauer, Skizzen, Texte). */
function vEinheitInfo() {
  const u = U(state.unitId);
  const crumb = `<div class="crumb"><a href="#training" data-ttabgo="einheiten">Trainingseinheiten</a>${u ? ` › ${esc(u.name)}` : ''}</div>`;
  if (!u) return `${demo}${crumb}<div class="card"><p class="sub" style="margin:0">Diese Einheit gibt es nicht mehr.</p></div>`;
  const tr = trainings(), last = tr.filter(t => t.unit === u.id && t.date < TODAY).pop(), next = tr.find(t => t.unit === u.id && t.date >= TODAY);
  const TEXTE = [['Ziel', 0], ['Aufbau', 1], ['Ablauf', 2], ['Coaching-Schwerpunkte', 3], ['Variationen', 4]];
  let min = 0;
  const zeilen = u.ex.map((id, i) => {
    const x = X(id), d = EXD[id] || [], img = state.imgs['ex-' + id], start = min; min += x.min || 0;
    const texte = TEXTE.filter(([, k]) => (d[k] || '').trim()).map(([l, k]) => `<div class="ui-text"><span class="note">${l}</span><div>${esc(d[k])}</div></div>`).join('');
    return `<div class="card ui-ex"><div class="ui-kopf"><span class="ui-nr">${i + 1}</span><div><h3 style="margin:0">${x.fehlt ? esc(x.name) : exLink(id)}</h3>
        <span class="note">${[x.kind, x.players && x.players !== '–' ? x.players + ' Spieler' : '', x.field && x.field !== '–' ? x.field : '', (x.min || 0) + ' min', 'ab Minute ' + (15 + start)].filter(Boolean).map(esc).join(' · ')}</span></div></div>
      ${img || texte ? `<div class="ui-inhalt ${img ? 'mit-bild' : ''}">${img ? `<a href="#uebung" data-setex="${id}"><img src="${img}" alt="Skizze"></a>` : ''}<div class="ui-texte">${texte || '<p class="note" style="margin:0">Keine Beschreibung hinterlegt.</p>'}</div></div>` : ''}</div>`;
  }).join('');
  return `${demo}${crumb}
  <div class="head"><div><h1>${esc(u.name)}</h1><p>Prinzip: ${esc(PR(u.pr).phase ? PR(u.pr).phase + ': ' + PR(u.pr).name : 'ohne Prinzip')} · ${u.ex.length} ${u.ex.length === 1 ? 'Übung' : 'Übungen'} · ${unitMin(u)} min mit Aufwärmen · zuletzt: ${last ? fmt(last.date) : 'noch nie'}${next ? ` · geplant: ${fmt(next.date)}` : ''}</p></div></div>
  ${noteLine(unitNotes[u.id], 'unit')}
  <div class="grid" style="gap:12px">
    <div class="card ui-ex warm"><div class="ui-kopf"><span class="ui-nr">–</span><div><h3 style="margin:0">Aufwärmen</h3><span class="note">15 min</span></div></div></div>
    ${zeilen || '<div class="card"><p class="sub" style="margin:0">Diese Einheit hat noch keine Übungen.</p></div>'}
  </div>
  <div class="row" style="margin-top:12px"><a class="btn ghost" href="#training" data-ttabgo="einheiten">Zurück zu den Trainingseinheiten</a></div>`;
}
function vEinheitNeu() {""")
rep(".tl-thumb {", """.unit-titel { color: inherit; text-decoration: none; } .unit-titel:hover b, .unit-titel:focus b { text-decoration: underline; }
.ui-kopf { display: flex; gap: 12px; align-items: flex-start; }
.ui-nr { flex: none; width: 30px; height: 30px; border-radius: 50%; background: var(--accent-soft); color: var(--accent); display: grid; place-items: center; font-weight: 700; }
.ui-ex.warm { opacity: .85; }
.ui-inhalt { display: grid; gap: 14px; margin-top: 12px; }
.ui-inhalt.mit-bild { grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr); }
.ui-inhalt img { width: 100%; border-radius: 8px; border: 1px solid var(--line); display: block; background: #fff; }
.ui-texte { display: grid; gap: 10px; align-content: start; }
.ui-text > div { white-space: pre-line; }
@media (max-width: 760px) { .ui-inhalt.mit-bild { grid-template-columns: 1fr; } }
.tl-thumb {""")
open(p, 'w').write(s)
