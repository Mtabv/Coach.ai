import sys
p = sys.argv[1]; s = open(p).read()
def rep(a, b, count=1):
    global s
    assert a in s, a[:110]
    s = s.replace(a, b) if count == 0 else s.replace(a, b, count)

# ---- Taktiktafel: Varianten (mehrere Abläufe aus derselben Ausgangslage) ----
# b.varianten = [{id, name, schritte, schritt}], b.variante = id der angezeigten Variante.
# Die angezeigte Variante steckt wie bisher in b.schritte / den lebenden Feldern (ihr Eintrag hat schritte: null);
# die anderen Varianten halten ihre Schritte selbst. Ohne b.varianten gibt es genau eine (unbenannte) Variante.
rep("function vTaktiktafel() {", r"""const tVarBuchst = i => String.fromCharCode(65 + (i % 26));
function tVarSichern(b) {
  if (!Array.isArray(b.varianten)) return; tSync(b);
  const v = b.varianten.find(x => x.id === b.variante); if (!v) return;
  v.schritte = tKopie(Array.isArray(b.schritte) && b.schritte.length ? b.schritte : [tSnap(b)]); v.schritt = b.schritt || 0;
}
function tVarLaden(b, v) {
  const S = Array.isArray(v.schritte) && v.schritte.length ? v.schritte : [tSnap(b)];
  b.variante = v.id;
  if (S.length > 1) { b.schritte = tKopie(S); b.schritt = 0; } else { delete b.schritte; delete b.schritt; }
  tLaden(b, S[0]); v.schritte = null; v.schritt = 0;
}
function tafelVarianten(b, key) {
  const V = Array.isArray(b.varianten) ? b.varianten : [];
  if (V.length < 2) return `<div class="tschritte tvarianten"><span class="note">Varianten</span>
    <button type="button" class="btn ghost small" data-tvarneu="${key}" title="Von derselben Ausgangslage einen zweiten Ablauf anlegen, z. B. „Pass zum Innenverteidiger“">+ Variante</button>
    <span class="note">Mehrere Lösungen aus derselben Ausgangslage, z. B. A: Pass zum Innenverteidiger, B: Pass zum Sechser.</span></div>`;
  return `<div class="tschritte tvarianten"><span class="note">Varianten</span>${V.map((v, i) => {
    const an = v.id === b.variante, txt = `${tVarBuchst(i)}${v.name ? ' – ' + esc(v.name) : ''}`;
    return `<span class="tvar ${an ? 'on' : ''}"><button type="button" data-tvar="${key}|${v.id}" title="${an ? 'Ablauf dieser Variante abspielen' : 'Zu dieser Variante wechseln und abspielen'}">${an ? '▶ ' : ''}${txt}</button>${an ? `<button type="button" class="tvarx" data-tvarname="${key}|${v.id}" title="Umbenennen">✎</button><button type="button" class="tvarx" data-tvarweg="${key}|${v.id}" title="Variante löschen">×</button>` : ''}</span>`;
  }).join('')}<button type="button" class="btn ghost small" data-tvarneu="${key}">+ Variante</button></div>`;
}
function vTaktiktafel() {""")
rep("${tafelSchritte(T, 'main')}", "${tafelVarianten(T, 'main')}${tafelSchritte(T, 'main')}")
rep("${tafelSchritte(h, h.id)}", "${tafelVarianten(h, h.id)}${tafelSchritte(h, h.id)}")

rep("  else if (d.komtab) {", """  else if (d.tvarneu) { const key = d.tvarneu, b = tafelBoard(key); if (!b) return; tAnim = null; tSync(b);
    const neuName = prompt('Name der neuen Variante (z. B. „Pass zum Innenverteidiger“):', ''); if (neuName === null) return;
    if (!Array.isArray(b.varianten) || !b.varianten.length) {
      const alt = prompt('Und wie heißt der bisherige Ablauf (Variante A)?', ''); if (alt === null) return;
      b.varianten = [{ id: 'v' + Date.now().toString(36), name: alt.trim(), schritte: null, schritt: 0 }]; b.variante = b.varianten[0].id;
    }
    tVarSichern(b);
    const alt = b.varianten.find(x => x.id === b.variante), start = (alt && alt.schritte && alt.schritte[0]) || tSnap(b);
    const v = { id: 'v' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name: neuName.trim(), schritte: [{ ...tKopie(start), pfeile: [], texte: [] }], schritt: 0 };
    b.varianten.push(v); tVarLaden(b, v); b.at = TODAY; state.tafelSpot = null;
    state.flash = `Variante ${tVarBuchst(b.varianten.length - 1)} angelegt – gleiche Ausgangslage, ohne Pfeile. Jetzt Pfeile zeichnen und mit „+ Schritt“ den Ablauf aufbauen.`; render(); }
  else if (d.tvar) { const [key, id] = d.tvar.split('|'), b = tafelBoard(key); if (!b || !Array.isArray(b.varianten)) return;
    const v = b.varianten.find(x => x.id === id); if (!v) return; tAnim = null;
    if (id !== b.variante) { tVarSichern(b); tVarLaden(b, v); state.tafelSpot = null; }
    if (Array.isArray(b.schritte) && b.schritte.length > 1) { b.schritt = 0; tLaden(b, b.schritte[0]); tafelAbspielen(key, 0, b.schritte.length - 1); }
    else tafelAbspielen(key, 0, 0); }
  else if (d.tvarname) { const [key, id] = d.tvarname.split('|'), b = tafelBoard(key); const v = b && (b.varianten || []).find(x => x.id === id); if (!v) return;
    const n = prompt('Name der Variante:', v.name || ''); if (n === null) return; v.name = n.trim(); b.at = TODAY; render(); }
  else if (d.tvarweg) { const [key, id] = d.tvarweg.split('|'), b = tafelBoard(key); if (!b || !Array.isArray(b.varianten)) return;
    const i = b.varianten.findIndex(x => x.id === id); if (i < 0) return;
    if (!confirm(`Variante ${tVarBuchst(i)}${b.varianten[i].name ? ' („' + b.varianten[i].name + '“)' : ''} mit ihrem ganzen Ablauf löschen?`)) return; tAnim = null;
    const aktiv = id === b.variante; b.varianten.splice(i, 1);
    if (aktiv) tVarLaden(b, b.varianten[Math.max(0, i - 1)]);
    if (b.varianten.length < 2) { delete b.varianten; delete b.variante; }
    b.at = TODAY; render(); }
  else if (d.komtab) {""")
rep("</style>", """.tvarianten { padding-bottom: 2px; }
.tvar { display: inline-flex; align-items: stretch; border: 1px solid var(--line, #d0d5dd); border-radius: 999px; overflow: hidden; background: var(--card, #fff); }
.tvar button { border: 0; background: transparent; padding: 4px 11px; font-size: 13px; cursor: pointer; color: inherit; }
.tvar.on { border-color: var(--accent, #1f6f43); background: var(--accent, #1f6f43); }
.tvar.on button { color: #fff; font-weight: 600; }
.tvar .tvarx { padding: 4px 7px; opacity: .85; border-left: 1px solid rgba(255,255,255,.35); }
</style>""")
open(p, 'w').write(s)
