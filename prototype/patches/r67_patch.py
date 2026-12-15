import sys
p = sys.argv[1]; s = open(p).read()
def rep(a, b, count=1):
    global s
    assert a in s, a[:110]
    s = s.replace(a, b) if count == 0 else s.replace(a, b, count)

# ---- Kader: inaktive Spieler unten in einer eigenen, aufklappbaren Gruppe ----
# Wer heute schon inaktiv ist, steht nicht mehr mitten im Kader, sondern ganz unten unter
# „Inaktive Spieler“ (zugeklappt). Wer erst später inaktiv wird, bleibt bis dahin oben.
rep("""  ${list.map(p=>`<tr class="${inaktivAb(p.id) ? (spielerAktiv(p) ? 'wird-inaktiv' : 'inaktiv') : ''}">""",
    """  ${list.filter(p=>spielerAktiv(p)).map(p=>`<tr class="${inaktivAb(p.id) ? (spielerAktiv(p) ? 'wird-inaktiv' : 'inaktiv') : ''}">""")
rep("""  </tbody></table></div>
  <p class="note">Im Kader: wie oft im Spielberichtsbogen""",
    """  </tbody></table></div>
  ${(() => { const weg = list.filter(p=>!spielerAktiv(p)); if (!weg.length) return '';
    return `<details class="card kader-inaktiv" ${state.kaderInaktivAuf ? 'open' : ''}><summary><b>Inaktive Spieler</b> <span class="note">· ${weg.length} Spieler · zählen in Planung und Auswertungen nicht mehr mit</span></summary>
    <div class="scroll"><table class="ktab"><thead><tr><th class="num">Nr.</th><th>Name</th><th>Position</th><th class="num">Im Kader</th><th class="num">Einsätze</th><th class="num">Minuten</th><th class="num">Startelf</th><th class="num">Tore</th><th class="num">Vorlagen</th><th class="num">Ø Note</th></tr></thead><tbody>
    ${weg.map(p=>`<tr class="inaktiv"><td class="num">${p.nr}</td><td><span class="row" style="flex-wrap:nowrap;gap:8px">${av(p)}<a class="plink" href="#spieler" data-spieler="${p.id}"><b>${esc(p.name)}</b></a><span class="pill grey" title="Zählt ab diesem Tag nicht mehr mit">inaktiv seit ${fmt(inaktivAb(p.id))}</span></span></td><td>${p.pos}</td><td class="num">${p.games}</td><td class="num">${p.apps}</td><td class="num">${p.mins}</td><td class="num">${p.starts}</td><td class="num">${p.goals}</td><td class="num">${p.assists??0}</td><td class="num">${p.grade!=null?de(p.grade):'–'}</td></tr>`).join('')}
    </tbody></table></div></details>`; })()}
  <p class="note">Im Kader: wie oft im Spielberichtsbogen""")
# Auf-/zugeklappt merken, damit die Gruppe nach dem nächsten Neuzeichnen nicht wieder zuspringt
rep("</style>", """.kader-inaktiv summary { cursor: pointer; } .kader-inaktiv .scroll { margin-top: 10px; }
</style>""")
rep("</body>", """<script>document.addEventListener('toggle', e => { const t = e.target; if (t && t.classList && t.classList.contains('kader-inaktiv')) state.kaderInaktivAuf = t.open; }, true);</script>
</body>""")
open(p, 'w').write(s)
