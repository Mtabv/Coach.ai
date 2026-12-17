import sys
p = sys.argv[1]; s = open(p).read()
def rep(a, b, count=1):
    global s
    assert a in s, a[:110]
    s = s.replace(a, b) if count == 0 else s.replace(a, b, count)

# ---- Taktiktafel Stufe 2: Abläufe in Schritten mit Abspielen (Tafeln und Standards) ----
# b.schritte = [{pos, gpos, ball, pfeile, zonen, texte}], b.schritt = Index des angezeigten Schritts.
# Die „lebenden“ Felder von b (pos, gegner.pos, ball, pfeile, zonen, texte) sind immer der angezeigte Schritt;
# tSync schreibt sie vor jedem Wechsel/Abspielen in b.schritte zurück. Ohne b.schritte gibt es genau einen Schritt.
# Beim Abspielen bewegen sich Spieler, Gegner und Ball von Schritt k nach k+1; die Pfeile aus Schritt k wachsen dabei mit.
rep("function vTaktiktafel() {", r"""const tKopie = v => v == null ? null : JSON.parse(JSON.stringify(v));
const tSnap = b => ({ pos: tKopie(b.pos), gpos: tKopie(b.gegner && b.gegner.pos), ball: tKopie(b.ball), pfeile: tKopie(b.pfeile || []), zonen: tKopie(b.zonen || []), texte: tKopie(b.texte || []) });
function tLaden(b, sn) { b.pos = tKopie(sn.pos); if (b.gegner) b.gegner.pos = tKopie(sn.gpos); b.ball = tKopie(sn.ball); b.pfeile = tKopie(sn.pfeile || []); b.zonen = tKopie(sn.zonen || []); b.texte = tKopie(sn.texte || []); }
function tSync(b) { if (Array.isArray(b.schritte) && b.schritte.length) { const i = Math.min(b.schritt || 0, b.schritte.length - 1); b.schritt = i; b.schritte[i] = tSnap(b); } }
let tAnim = null;
const tEase = u => u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
const tLerp = (a, b2, u) => a + (b2 - a) * u;
/** Bild eines Ablaufs: Schritt k, Bewegung u (0..1) Richtung k+1, Pfeile aus k zu g (0..1) gezeichnet. */
function tBild(b, S, k, u, g) {
  const s0 = S[k], s1 = S[Math.min(k + 1, S.length - 1)], e = tEase(u);
  const posE = sn => sn.pos && sn.pos.length ? sn.pos : tafelF({ f: b.f });
  const gegE = sn => sn.gpos && sn.gpos.length ? sn.gpos : gegnerF({ gegner: { f: (b.gegner || {}).f } });
  const misch = (A, B) => A.map((r, i) => { const z = B[i] || r; return [r[0], tLerp(r[1], z[1], e), tLerp(r[2], z[2], e)]; });
  const ball = s0.ball && s1.ball ? [tLerp(s0.ball[0], s1.ball[0], e), tLerp(s0.ball[1], s1.ball[1], e)] : (u < .5 ? s0.ball : s1.ball);
  const pfeile = g <= 0.03 ? [] : (s0.pfeile || []).map(f => ({ ...f, e: [tLerp(f.a[0], f.e[0], g), tLerp(f.a[1], f.e[1], g)] }));
  return { ...b, pos: misch(posE(s0), posE(s1)), gegner: b.gegner ? { ...b.gegner, pos: misch(gegE(s0), gegE(s1)) } : b.gegner, ball, pfeile, zonen: s0.zonen || [], texte: s0.texte || [] };
}
/** Spielt die Übergänge von Schritt von bis Schritt bis ab (bis = von: nur Pfeile wachsen lassen). */
function tafelAbspielen(key, von, bis) {
  const b = tafelBoard(key); if (!b) return; tSync(b);
  const S = b.schritte && b.schritte.length ? b.schritte : [tSnap(b)];
  const D = { langsam: 2400, normal: 1500, schnell: 850 }[state.tafelTempo || 'normal'], HALT = 450;
  const teile = []; for (let k = von; k <= bis; k++) { teile.push({ k, typ: 'halt', d: HALT }); teile.push({ k, typ: k < bis ? 'zug' : 'wachsen', d: k < bis ? D : D * .6 }); }
  const gesamt = teile.reduce((a, t) => a + t.d, 0), start = performance.now();
  state.tafelWerkzeug = null; state.tafelSpot = null; tAnim = { key, bis }; render();
  const art = (document.querySelector(`.tpitch[data-tboard="${key}"]`) || { dataset: {} }).dataset.tart || null;
  const schritt = k => document.querySelectorAll(`[data-tsch^="${key}|"]`).forEach(x => x.classList.toggle('on', x.dataset.tsch === `${key}|${k}`));
  const frame = now => {
    if (!tAnim || tAnim.key !== key) return;
    let t = now - start, i = 0; while (i < teile.length - 1 && t > teile[i].d) { t -= teile[i].d; i++; }
    const T = teile[i], u = Math.min(1, t / T.d), F = T.typ === 'halt' ? tBild(b, S, T.k, 0, 0) : T.typ === 'zug' ? tBild(b, S, T.k, u, Math.min(1, u * 1.3)) : tBild(b, S, T.k, 0, u);
    schritt(T.typ === 'zug' && u > .5 ? T.k + 1 : T.k);
    const el = document.querySelector(`.tpitch[data-tboard="${key}"]`);
    if (el) { el.outerHTML = tafelFeld(null, F, key, art); const n = document.querySelector(`.tpitch[data-tboard="${key}"]`); if (n) n.classList.add('spielt'); }
    if (now - start < gesamt) requestAnimationFrame(frame);
    else { tAnim = null; if (Array.isArray(b.schritte) && b.schritte.length) { b.schritt = bis; tLaden(b, b.schritte[bis]); } render(); }
  };
  requestAnimationFrame(frame);
}
function tafelSchritte(b, key) {
  const n = Array.isArray(b.schritte) && b.schritte.length ? b.schritte.length : 1, cur = Math.min(b.schritt || 0, n - 1), spielt = tAnim && tAnim.key === key;
  return `<div class="tschritte"><span class="note">Ablauf</span><span class="seg">${Array.from({ length: n }, (_, i) => `<button type="button" class="${i === cur ? 'on' : ''}" data-tsch="${key}|${i}" title="Schritt ${i + 1}${i === cur + 1 ? ' (mit Bewegung)' : ''}">${i + 1}</button>`).join('')}</span>
    <button type="button" class="btn ghost small" data-tschneu="${key}" title="Neuen Schritt nach diesem anlegen: alles wird übernommen, dann verschieben">+ Schritt</button>
    ${n > 1 ? `<button type="button" class="btn ghost small" data-tschweg="${key}" title="Schritt ${cur + 1} löschen">Schritt löschen</button>
    <button type="button" class="btn small" data-tplay="${key}">${spielt ? '■ Stopp' : '▶ Abspielen'}</button>
    <select class="f klein" data-ttempo="1" aria-label="Tempo">${[['langsam', 'langsam'], ['normal', 'normal'], ['schnell', 'schnell']].map(([v, l]) => `<option value="${v}" ${(state.tafelTempo || 'normal') === v ? 'selected' : ''}>${l}</option>`).join('')}</select>` : '<span class="note">Mit „+ Schritt“ einen Ablauf aufbauen.</span>'}</div>`;
}
function vTaktiktafel() {""")
rep("""        ${tafelWerkzeuge(T, 'main')}""", """        ${tafelWerkzeuge(T, 'main')}${tafelSchritte(T, 'main')}""")
rep("""      ${tafelWerkzeuge(h, h.id, true)}${tafelFeld(""", """      ${tafelWerkzeuge(h, h.id, true)}${tafelSchritte(h, h.id)}${tafelFeld(""")

rep("  else if (d.komtab) {", """  else if (d.tsch) { const [key, si] = d.tsch.split('|'), i = +si, b = tafelBoard(key); if (!b || !Array.isArray(b.schritte)) return;
    if (tAnim) { tAnim = null; }
    tSync(b); const cur = b.schritt || 0; if (i === cur) return;
    if (i === cur + 1) { tafelAbspielen(key, cur, i); return; }
    b.schritt = i; tLaden(b, b.schritte[i]); state.tafelSpot = null; render(); }
  else if (d.tschneu) { const b = tafelBoard(d.tschneu); if (!b) return; tAnim = null;
    if (!Array.isArray(b.schritte) || !b.schritte.length) { b.schritte = [tSnap(b)]; b.schritt = 0; }
    tSync(b); const neu = { ...tSnap(b), pfeile: [], texte: [] }; b.schritte.splice(b.schritt + 1, 0, neu); b.schritt++; tLaden(b, neu);
    b.at = TODAY; state.tafelSpot = null; state.flash = `Schritt ${b.schritt + 1} angelegt: Spieler, Gegner und Ball dorthin ziehen, wo sie im nächsten Moment stehen. Pfeile zeichnest du jeweils im Schritt davor.`; render(); }
  else if (d.tschweg) { const b = tafelBoard(d.tschweg); if (!b || !Array.isArray(b.schritte) || b.schritte.length < 2) return;
    if (!confirm(`Schritt ${(b.schritt || 0) + 1} löschen?`)) return; tAnim = null;
    b.schritte.splice(b.schritt || 0, 1); b.schritt = Math.min(b.schritt || 0, b.schritte.length - 1); tLaden(b, b.schritte[b.schritt]);
    if (b.schritte.length === 1) { delete b.schritte; delete b.schritt; } b.at = TODAY; render(); }
  else if (d.tplay) { if (tAnim && tAnim.key === d.tplay) { tAnim = null; const b = tafelBoard(d.tplay); if (b && Array.isArray(b.schritte)) tLaden(b, b.schritte[b.schritt || 0]); render(); return; }
    const b = tafelBoard(d.tplay); if (!b || !Array.isArray(b.schritte)) return; tSync(b); b.schritt = 0; tLaden(b, b.schritte[0]); tafelAbspielen(d.tplay, 0, b.schritte.length - 1); }
  else if (d.komtab) {""")
rep("</body>", """<script>document.addEventListener('change', e => { const t = e.target; if (t && t.dataset && t.dataset.ttempo) state.tafelTempo = t.value; });</script>
</body>""")
rep("</style>", """.tschritte { display: flex; flex-wrap: wrap; gap: 6px 8px; align-items: center; } .tschritte .seg button { min-width: 30px; padding: 3px 8px; font-size: 13px; }
.tschritte select.f.klein { width: auto; }
.tpitch.spielt * { pointer-events: none !important; }
</style>""")
open(p, 'w').write(s)
