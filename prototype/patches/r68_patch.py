import sys
p = sys.argv[1]; s = open(p).read()
def rep(a, b, count=1):
    global s
    assert a in s, a[:110]
    s = s.replace(a, b) if count == 0 else s.replace(a, b, count)

# ---- Zusage für die kommende Saison (state.zusage['2027/28'][pid] = {w:'ja'|'nein'|'vielleicht'|null, k:'Kommentar', am:'JJJJ-MM-TT'}) ----
# Abgefragt im Halbserien-Gespräch, sichtbar und filterbar im Kader.
rep("function vGespraech() {", """/** Kommende Saison, ab Juli die übernächste: im Dezember 2026 also „2027/28“. */
const zusageSaison = (iso = TODAY) => { const y = +iso.slice(0,4), m = +iso.slice(5,7), a = m >= 7 ? y + 1 : y; return `${a}/${String(a + 1).slice(2)}`; };
const zusageKurz = () => zusageSaison().replace(/^20/, '');
const zusageVon = pid => (((state.zusage || {})[zusageSaison()] || {})[pid]) || null;
const ZUSAGE = {ja: ['Ja', 'ok'], vielleicht: ['Vielleicht', 'warn'], nein: ['Nein', 'game']};
function zusagePill(pid) { const z = zusageVon(pid), w = z && z.w;
  return w ? `<span class="pill ${ZUSAGE[w][1]}" ${z.k ? `title="${esc(z.k)}"` : ''}>${ZUSAGE[w][0]}${z.k ? ' 💬' : ''}</span>` : `<span class="note" ${z && z.k ? `title="${esc(z.k)}"` : ''}>offen${z && z.k ? ' 💬' : ''}</span>`; }
function zusageBox(pid) { const z = zusageVon(pid) || {};
  return `<div class="tb zusagebox"><span class="tbh"><span>Zusage für die Saison ${zusageSaison()}</span><span class="note">erscheint im Kader${z.am ? ` · zuletzt geändert ${fmt(z.am)}` : ''}</span></span>
    <div class="seg" role="group" aria-label="Zusage Saison ${zusageSaison()}">${Object.entries(ZUSAGE).map(([w, [l]]) => `<button type="button" class="${z.w === w ? 'on' : ''}" data-zusage="${pid}|${w}" aria-pressed="${z.w === w}">${l}</button>`).join('')}</div>
    <textarea class="f" rows="2" data-zusagetext="${pid}" aria-label="Kommentar zur Zusage" placeholder="Kommentar, z. B. Bedingungen, Wechselgedanken, Rückmeldung bis …" style="margin-top:8px">${esc(z.k || '')}</textarea></div>`; }
function zusageSetzen(pid, feld, wert) {
  const S = zusageSaison(); state.zusage = state.zusage || {}; state.zusage[S] = state.zusage[S] || {};
  const z = state.zusage[S][pid] = Object.assign({w: null, k: ''}, state.zusage[S][pid]); z[feld] = wert; z.am = TODAY;
  if (!z.w && !z.k) delete state.zusage[S][pid];
}
function vGespraech() {""")
rep("""      <div class="card"><h3>Nach dem Gespräch</h3>
        ${textBox(k('notizen')""", """      <div class="card"><h3>Nach dem Gespräch</h3>
        ${!p.gruppe && (t.code === 'serie-hs' || zusageVon(p.id)) ? zusageBox(p.id) : ''}
        ${textBox(k('notizen')""")

# Klick auf Ja/Nein/Vielleicht (nochmal tippen = wieder offen), Kommentar beim Tippen merken
rep("  else if (d.komtab) {", """  else if (d.zusage) { const [pid, w] = d.zusage.split('|'); zusageSetzen(pid, 'w', (zusageVon(pid) || {}).w === w ? null : w); render(); }
  else if (d.kzus !== undefined) { state.kZusage = d.kzus || null; render(); }
  else if (d.komtab) {""")
rep("</body>", """<script>document.addEventListener('input', e => { const t = e.target; if (t && t.dataset && t.dataset.zusagetext) zusageSetzen(t.dataset.zusagetext, 'k', t.value); });</script>
</body>""")

# Kader: Spalte „27/28“, sortierbar, und Filter darüber
rep("grade: p=>p.grade??99};", "grade: p=>p.grade??99, zusage: p=>({ja:0, vielleicht:1, nein:3})[(zusageVon(p.id)||{}).w] ?? 2};")
rep("""  return `${demo}
  <div class="head"><div><h1>Kader</h1>""", """  const ZF = state.kZusage, zw = p => (zusageVon(p.id) || {}).w || 'offen', akt = list.filter(p=>spielerAktiv(p));
  const zAnz = w => akt.filter(p => zw(p) === w).length;
  const zFilter = `<div class="row kzus" style="gap:8px;align-items:center;margin:0 0 10px"><span class="note">Saison ${zusageSaison()}:</span><span class="seg">${[['', 'Alle', akt.length], ['ja', 'Zugesagt', zAnz('ja')], ['vielleicht', 'Vielleicht', zAnz('vielleicht')], ['nein', 'Abgesagt', zAnz('nein')], ['offen', 'Offen', zAnz('offen')]].map(([w, l, n]) => `<button type="button" class="${(ZF || '') === w ? 'on' : ''}" data-kzus="${w}">${l} (${n})</button>`).join('')}</span><span class="note">Zusage abfragen im Halbserien-Gespräch.</span></div>`;
  return `${demo}
  <div class="head"><div><h1>Kader</h1>""")
rep("${th('pos','Position')}${th('games','Im Kader',true,", "${th('pos','Position')}${th('zusage', zusageKurz(), false, 'Zusage für die Saison ' + zusageSaison())}${th('games','Im Kader',true,")
rep("""  ${list.filter(p=>spielerAktiv(p)).map(p=>""", """  ${list.filter(p=>spielerAktiv(p) && (!ZF || zw(p) === ZF)).map(p=>""")
rep("""</span></td><td>${p.pos}</td><td class="num">${p.games}</td><td class="num">${p.apps}</td><td class="num">${p.mins}</td><td class="num">${p.starts}</td><td class="num">${p.goals}</td><td class="num">${p.assists??0}</td><td class="num">${p.grade!=null?de(p.grade):'–'}</td></tr>`).join('')}
  </tbody></table></div>
  ${(() =>""", """</span></td><td>${p.pos}</td><td>${zusagePill(p.id)}</td><td class="num">${p.games}</td><td class="num">${p.apps}</td><td class="num">${p.mins}</td><td class="num">${p.starts}</td><td class="num">${p.goals}</td><td class="num">${p.assists??0}</td><td class="num">${p.grade!=null?de(p.grade):'–'}</td></tr>`).join('')}
  </tbody></table></div>
  ${(() =>""")
rep("""  <div class="card scroll"><table class="ktab"><thead>""", """  <div class="card scroll">${zFilter}<table class="ktab"><thead>""")
rep("</style>", """.kzus .seg button { font-size: 13px; padding: 4px 10px; } .zusagebox .seg { margin-top: 4px; width: max-content; justify-self: start; }
</style>""")
open(p, 'w').write(s)
