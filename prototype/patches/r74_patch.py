import sys, re
p = sys.argv[1]; s = open(p).read()
def rep(a, b, count=1):
    global s
    assert a in s, a[:110]
    s = s.replace(a, b) if count == 0 else s.replace(a, b, count)

# ---- 1. Farbauswahl als Dropdown (die gewählte Farbe bleibt, bis man sie ändert: state.tafelFarbe) ----
alt = re.findall(r'<span class="tfarben" role="group".*?\.join\(\'\'\)\}</span>', s)
assert len(alt) == 1, len(alt)
s = s.replace(alt[0], """<label class="tfarbwahl" title="Farbe für neue Pfeile, Zonen und Texte – bleibt, bis du sie änderst"><span class="tfa ${state.tafelFarbe ? '' : 'std'}" style="${state.tafelFarbe ? `--tf:${state.tafelFarbe}` : ''}"></span><select class="f klein" data-tfarbsel="${key}" aria-label="Farbe für neue Pfeile, Zonen und Texte"><option value="" ${!state.tafelFarbe ? 'selected' : ''}>Farbe: Standard</option>${TFARBEN.map(([h, n]) => `<option value="${h}" ${state.tafelFarbe === h ? 'selected' : ''}>Farbe: ${n}</option>`).join('')}</select></label>""", 1)
rep("</body>", """<script>document.addEventListener('change', e => { const t = e.target; if (t && t.dataset && t.dataset.tfarbsel !== undefined) { state.tafelFarbe = tFarbeOk(t.value) || null; render(); } });</script>
</body>""")

# ---- 2. Freigabe für die Spieler-App ----
rep("const tafelBoard = key => key === 'main' ? tafelAktiv() : ", "const tafelBoard = key => String(key).startsWith('pv~') ? pvTafelFinde(String(key).slice(3)) : key === 'main' ? tafelAktiv() : ")
rep("function vTaktiktafel() {", r"""function pvTafelFinde(id) { return [...(Array.isArray(state.tafeln) ? state.tafeln : []), ...(Array.isArray(state.standards) ? state.standards : [])].find(b => b && b.id === id) || null; }
const tFreiKnopf = (b, key) => `<button type="button" class="btn ${b.freigabe ? 'ghost' : ''} small tfrei" data-tfrei="${key}" title="${b.freigabe ? 'Die Spieler sehen das in der Spieler-App unter „Taktik“. Antippen, um die Freigabe zurückzunehmen.' : 'In der Spieler-App unter „Taktik“ zeigen (nur ansehen und abspielen)'}">${b.freigabe ? '📲 Für Spieler sichtbar ✓' : '📲 Für Spieler freigeben'}</button>`;
function pvTafelListe() {
  const fr = l => (Array.isArray(l) ? l : []).filter(b => b && b.freigabe);
  return [...fr(state.tafeln).map(b => ({ b, art: 'hoch', gr: 'Taktik' })),
    ...fr(state.standards).filter(b => b.art !== 'defensiv').map(b => ({ b, art: 'offensiv', gr: 'Standards offensiv' })),
    ...fr(state.standards).filter(b => b.art === 'defensiv').map(b => ({ b, art: 'defensiv', gr: 'Standards defensiv' }))];
}
function pvTaktik() {
  const L = pvTafelListe(); if (!L.length) return '<p class="note">Das Trainerteam hat noch nichts freigegeben.</p>';
  const akt = L.find(x => x.b.id === state.pvTafel) || L[0], b = akt.b, key = 'pv~' + b.id;
  const gruppen = [...new Set(L.map(x => x.gr))];
  const V = Array.isArray(b.varianten) && b.varianten.length > 1 ? b.varianten : null;
  const n = Array.isArray(b.schritte) && b.schritte.length ? b.schritte.length : 1, cur = Math.min(b.schritt || 0, n - 1), spielt = tAnim && tAnim.key === key;
  return `${gruppen.map(g => `<div class="pwt-gr"><span class="note">${g}</span><div class="pwt-chips">${L.filter(x => x.gr === g).map(x => `<button type="button" class="${x.b.id === b.id ? 'on' : ''}" data-pvtafel="${x.b.id}">${esc(x.b.name || 'Ohne Namen')}</button>`).join('')}</div></div>`).join('')}
    <div class="pt pwtafel-k"><b>${esc(b.name || 'Ohne Namen')}</b>
      ${V ? `<div class="pwt-chips pwt-var">${V.map((v, i) => `<button type="button" class="${v.id === b.variante ? 'on' : ''}" data-tvar="${key}|${v.id}">${v.id === b.variante ? '▶ ' : ''}${tVarBuchst(i)}${v.name ? ' – ' + esc(v.name) : ''}</button>`).join('')}</div>` : ''}
      ${n > 1 ? `<div class="tschritte"><span class="note">Ablauf</span><span class="seg">${Array.from({ length: n }, (_, i) => `<button type="button" class="${i === cur ? 'on' : ''}" data-tsch="${key}|${i}">${i + 1}</button>`).join('')}</span><button type="button" class="btn small" data-tplay="${key}">${spielt ? '■ Stopp' : '▶ Abspielen'}</button></div>` : ''}
      <div class="pwtafel">${tafelFeld(null, b, key, akt.art)}</div>
      <span class="note">${V ? 'Tipp auf eine Variante, dann siehst du ihren Ablauf.' : n > 1 ? '▶ Abspielen zeigt den Ablauf Schritt für Schritt.' : ''}${akt.art === 'offensiv' ? ' Gegnerisches Tor oben.' : akt.art === 'defensiv' ? ' Eigenes Tor oben.' : ''}</span></div>`;
}
function vTaktiktafel() {""")
rep("""<button type="button" class="btn ghost small" data-tloesch="${T.id}">Löschen</button>""", """<button type="button" class="btn ghost small" data-tloesch="${T.id}">Löschen</button>${tFreiKnopf(T, 'main')}""")
rep("""<button type="button" class="btn ghost small" data-stdkopie="${h.id}">Kopieren</button>""", """<button type="button" class="btn ghost small" data-stdkopie="${h.id}">Kopieren</button>${tFreiKnopf(h, h.id)}""")
rep("""<summary><b>${esc(h.name || 'Ohne Namen')}</b> <span class="note">""", """<summary><b>${esc(h.name || 'Ohne Namen')}</b>${h.freigabe ? ' <span class="pill">📲 Spieler</span>' : ''} <span class="note">""")
rep("  else if (d.komtab) {", """  else if (d.tfrei) { const b = tafelBoard(d.tfrei); if (!b) return;
    if (b.freigabe) { if (!confirm(`Freigabe für „${b.name || 'Ohne Namen'}“ zurücknehmen? Die Spieler sehen es dann nicht mehr.`)) return; delete b.freigabe; delete b.freigabeAm; b.at = TODAY; render(); return; }
    const ok = () => { b.freigabe = true; b.freigabeAm = TODAY; b.at = TODAY; state.flash = `„${b.name || 'Ohne Namen'}“ ist freigegeben. Spätere Änderungen sehen die Spieler sofort mit.`; render(); };
    if (typeof window.__11planFreigabe === 'function') window.__11planFreigabe(b.name || 'Taktiktafel').then(j => { if (j) ok(); });
    else if (confirm(`„${b.name || 'Ohne Namen'}“ für die Spieler freigeben?`)) ok(); }
  else if (d.pvtafel) { tAnim = null; state.pvTafel = d.pvtafel; render(); }
  else if (d.komtab) {""")

# ---- 3. Reiter „Taktik“ in der Spieler-App ----
rep("['spiel','Spiel',pv.vorbereitung||pv.nachbereitung],", "['spiel','Spiel',pv.vorbereitung||pv.nachbereitung],['taktik','Taktik',pvTafelListe().length>0],")
rep("    mitfahrt: () => pvMitfahrt(me),", "    mitfahrt: () => pvMitfahrt(me),\n    taktik: () => pvTaktik(),")

rep("</style>", """.tfarbwahl { display: inline-flex; align-items: center; gap: 6px; }
.tfarbwahl select.f.klein { width: auto; }
.tfarbwahl .tfa { pointer-events: none; }
.tfrei:not(.ghost) { white-space: nowrap; }
.pwt-gr { display: grid; gap: 4px; margin-bottom: 8px; }
.pwt-chips { display: flex; flex-wrap: wrap; gap: 6px; }
.pwt-chips button { border: 1px solid var(--line); background: var(--panel, #fff); color: inherit; border-radius: 999px; padding: 5px 12px; font-size: 13px; cursor: pointer; }
.pwt-chips button.on { background: var(--accent); border-color: var(--accent); color: #fff; font-weight: 600; }
.pwtafel-k { display: grid; gap: 8px; }
.pwtafel .tpitch { width: 100%; max-width: 100%; pointer-events: none; }
.pwtafel .tpitch * { pointer-events: none !important; }
</style>""")
open(p, 'w').write(s)
