import sys
p = sys.argv[1]; s = open(p).read()
def rep(a, b, count=1):
    global s
    assert a in s, a[:110]
    s = s.replace(a, b) if count == 0 else s.replace(a, b, count)

# ---- Taktiktafel Stufe 1: Gegner, Ball, Pfeile (Lauf, Pass, Dribbling) und Zonen, auf Tafeln und Standards ----
# Je Tafel/Standard b: b.gegner = {an, f, pos}, b.ball = [x,y] | null, b.pfeile = [{id, art, a:[x,y], e:[x,y]}], b.zonen = [{id, a, e}]
# Alle Koordinaten wie bei den Spielern (x entlang des Platzes, eigenes Tor bei 0; y quer), dargestellt je nach Feld.
a0 = s.index("function tafelFeld(T, b, key, art) {"); a1 = s.index("function tafelSystemWahl(")
s = s[:a0] + r"""/** Platzkoordinaten -> Prozent auf dem Feld (quer, Halbfeld offensiv oder defensiv) und zurück. */
// art: null = großes Feld quer, 'hoch' = großes Feld hochkant (gegnerisches Tor oben), 'offensiv'/'defensiv' = Halbfeld
const tMap = (art, x, y) => art === 'offensiv' || art === 'hoch' ? [y, 100 - x] : art === 'defensiv' ? [100 - y, x] : [x, y];
const tUnmap = (art, l, o) => art === 'offensiv' || art === 'hoch' ? [100 - o, l] : art === 'defensiv' ? [o, 100 - l] : [l, o];
const tMass = art => art === 'hoch' ? [68, 105] : art ? [68, 52.5] : [105, 68];
/** Gegner: gespiegelte Formation (spielt auf unser Tor) oder verschobene Positionen. */
const gegnerF = b => { const g = b.gegner || {}; if (Array.isArray(g.pos) && g.pos.length) return g.pos;
  const sys = tafelSysteme(); return (sys[g.f] || sys['4-4-2'] || Object.values(sys)[0]).map(([q, x, y]) => [q, 100 - x, 100 - y]); };
/** Farben für Pfeile, Zonen und Texte (z. B. Szenario A/B). Ohne Farbe: Pass/Lauf weiß, Dribbling und Zone gelb, Text weiß. */
const TFARBEN = [['#ffffff', 'Weiß'], ['#ffd34d', 'Gelb'], ['#ff6b6b', 'Rot'], ['#4dabf7', 'Blau'], ['#cc5de8', 'Lila'], ['#ff922b', 'Orange'], ['#111111', 'Schwarz']];
const tFarbeOk = c => TFARBEN.some(([h]) => h === c) ? c : null;
function tafelZeichnung(b, key, art, vorschau) {
  const [W, H] = tMass(art), pt = (x, y) => { const [l, o] = tMap(art, x, y); return [+(l / 100 * W).toFixed(2), +(o / 100 * H).toFixed(2)]; };
  const farbe = { lauf: '#ffffff', pass: '#ffffff', dribbling: '#ffd34d' };
  const marker = TFARBEN.map(([c]) => `<marker id="tm-${key}-${c.slice(1)}" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4" markerHeight="4" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="${c}"/></marker>`).join('');
  const zonen = [...(b.zonen || []), ...(vorschau && vorschau.art === 'zone' ? [vorschau] : [])].map(z => { const [x1, y1] = pt(...z.a), [x2, y2] = pt(...z.e);
    const c = tFarbeOk(z.farbe) || '#ffd34d';
    return `<rect data-tzeich="${key}|zone|${z.id || ''}" class="tzone" fill="${c}" stroke="${c}" x="${Math.min(x1, x2)}" y="${Math.min(y1, y2)}" width="${Math.abs(x2 - x1)}" height="${Math.abs(y2 - y1)}" rx="1"/>`; }).join('');
  const pfeile = [...(b.pfeile || []), ...(vorschau && vorschau.art !== 'zone' ? [vorschau] : [])].map(f => { const [x1, y1] = pt(...f.a), [x2, y2] = pt(...f.e), L = Math.hypot(x2 - x1, y2 - y1) || 1;
    let d = `M${x1},${y1} L${x2},${y2}`;
    if (f.art === 'dribbling') { const ux = (x2 - x1) / L, uy = (y2 - y1) / L, ende = Math.max(0, L - 2.5), n = Math.max(4, Math.round(ende / 0.8)), pts = [];
      for (let k = 0; k <= n; k++) { const t = k / n * ende, a = Math.sin(t / 1.6 * Math.PI) * 0.9; pts.push(`${(x1 + ux * t - uy * a).toFixed(2)},${(y1 + uy * t + ux * a).toFixed(2)}`); }
      pts.push(`${x2},${y2}`); d = 'M' + pts.join(' L'); }
    const c = tFarbeOk(f.farbe) || farbe[f.art] || '#ffffff';
    return `<g data-tzeich="${key}|pfeil|${f.id || ''}"><path d="${d}" class="tpf ${f.art}" stroke="${c}" marker-end="url(#tm-${key}-${c.slice(1)})"/><path d="${d}" class="thit"/></g>`; }).join('');
  return `<svg class="tsvg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><defs>${marker}</defs>${zonen}${pfeile}</svg>`;
}
function tafelFeld(T, b, key, art) {
  const halb = art === 'offensiv' || art === 'defensiv', F = tafelF(b), S = state.tafelSpot, an = S && S.b === key ? S.i : null, W = state.tafelWerkzeug, wz = W && W.b === key ? W.w : null;
  const modus = wz === 'radier' || wz === 'faerben' ? 'radier' : wz ? 'zeichnen' : '';
  const linien = halb ? '<div class="t16"></div><div class="t5"></div><div class="tkreis"></div><div class="tpunkt"></div>'
    : art === 'hoch' ? '<div class="circle"></div><div class="bo"></div><div class="bu"></div><div class="b5o"></div><div class="b5u"></div>' : '<div class="circle"></div><div class="box l"></div><div class="box r"></div>';
  return `<div class="tpitch ${halb ? 'halb' : art === 'hoch' ? 'hoch' : 'voll'} ${modus}" data-tboard="${key}" data-tart="${art || ''}">${linien}
    ${tafelZeichnung(b, key, art)}
    ${b.gegner && b.gegner.an ? gegnerF(b).map(([pos, x, y], i) => { const [l, o] = tMap(art, x, y); return `<button type="button" class="spot gspot" data-gspot="${key}|${i}" style="left:${l}%;top:${o}%" title="Gegner ${esc(pos)}"><span class="dot">${esc(pos)}</span></button>`; }).join('') : ''}
    ${F.map(([pos, x, y], i) => { const q = b.anonym ? null : tafelPerson(b.xi[i]); const [l, o] = tMap(art, x, y);
      return `<button type="button" class="spot tspot ${an === i ? 'active' : ''} ${q || (b.anonym && b.xi[i]) ? '' : 'leer'}" data-tspot="${key}|${i}" style="left:${l}%;top:${o}%"><span class="dot ${q && q.probe ? 'probe' : ''}">${q ? (q.nr || pos) : pos}</span>${b.anonym ? '' : `<span class="nm">${q ? esc(nachname(q.name)) : pos}</span>`}</button>`; }).join('')}
    ${(b.texte || []).map(x => { const [l, o] = tMap(art, ...x.p); const c = tFarbeOk(x.farbe); return `<span class="ttext ${c && c !== '#ffffff' ? 'farbig' : ''}" data-ttext="${key}|${x.id}" style="left:${l}%;top:${o}%;${c ? `--tf:${c};` : ''}" title="Ziehen zum Verschieben, antippen zum Ändern">${esc(x.t)}</span>`; }).join('')}
    ${Array.isArray(b.ball) ? (() => { const [l, o] = tMap(art, ...b.ball); return `<span class="tballel" data-tballpos="${key}" style="left:${l}%;top:${o}%" title="Ball – zum Verschieben ziehen"></span>`; })() : ''}</div>`;
}
const tafelNotiz = (b, key) => `<textarea class="f tnotiz" rows="2" data-tnotiz="${key}" aria-label="Notiz" placeholder="Notiz, z. B. Ablauf, Kommandos, worauf es ankommt …">${esc(b.notiz || '')}</textarea>`;
function tafelWerkzeuge(b, key, klein) {
  const W = state.tafelWerkzeug, wz = W && W.b === key ? W.w : 'hand', g = b.gegner || {}, eigen = Array.isArray(g.pos) && g.pos.length;
  const knopf = (w, l, t) => `<button type="button" class="${wz === w ? 'on' : ''}" data-twz="${key}|${w}" title="${t}" aria-pressed="${wz === w}">${l}</button>`;
  return `<div class="twz ${klein ? 'klein' : ''}"><span class="seg">${knopf('hand', 'Spieler', 'Spieler setzen und verschieben')}${knopf('pass', '➝ Pass', 'Pass zeichnen: auf dem Feld ziehen')}${knopf('lauf', '⇢ Lauf', 'Laufweg zeichnen (gestrichelt)')}${knopf('dribbling', '〰 Dribbling', 'Dribbling zeichnen (Wellenlinie)')}${knopf('zone', '▭ Zone', 'Zone markieren: Rechteck aufziehen')}${knopf('text', 'T Text', 'Text aufs Feld setzen: auf das Feld tippen')}${knopf('faerben', '🎨 Färben', 'Färben: Pfeil, Zone oder Text antippen, bekommt die gewählte Farbe')}${knopf('radier', '⌫ Radierer', 'Radierer: Pfeil, Zone, Text oder Gegenspieler antippen')}</span>
    <span class="tfarben" role="group" aria-label="Farbe für neue Pfeile, Zonen und Texte"><button type="button" class="tfa std ${!state.tafelFarbe ? 'on' : ''}" data-tfarbe="" title="Standardfarben"></button>${TFARBEN.map(([h, n]) => `<button type="button" class="tfa ${state.tafelFarbe === h ? 'on' : ''}" data-tfarbe="${h}" style="--tf:${h}" title="${n}" aria-label="${n}"></button>`).join('')}</span>
    <span class="row" style="gap:6px"><button type="button" class="btn ghost small" data-tgegner="${key}" title="${g.an ? 'Alle Gegner ausblenden' : 'Gegnerische Mannschaft mit System einblenden'}">${g.an ? 'Gegner ausblenden' : '+ Gegner (Mannschaft)'}</button><button type="button" class="btn ghost small" data-tgegner1="${key}" title="Einen einzelnen Gegenspieler hinzufügen">+ Gegenspieler</button>${g.an ? `<select class="f klein" data-tgsel="${key}" aria-label="System des Gegners">${Object.keys(tafelSysteme()).map(k => `<option value="${esc(k)}" ${!eigen && (g.f || '4-4-2') === k ? 'selected' : ''}>${esc(k)}</option>`).join('')}${eigen ? `<option selected>${esc(g.f || '4-4-2')} (angepasst)</option>` : ''}</select>` : ''}
    <button type="button" class="btn ghost small ${b.anonym ? 'on' : ''}" data-tanonym="${key}" title="Namen und Nummern ein- oder ausblenden, z. B. um eine Idee zu zeigen, ohne dass feststeht, wer wo spielt">${b.anonym ? '👁 Namen einblenden' : '🙈 Namen ausblenden'}</button>
    <button type="button" class="btn ghost small" data-tballan="${key}">${Array.isArray(b.ball) ? 'Ball weg' : '+ Ball'}</button>
    ${(b.pfeile || []).length || (b.zonen || []).length || (b.texte || []).length ? `<button type="button" class="btn ghost small" data-tzleer="${key}">Zeichnungen löschen</button>` : ''}</span></div>`;
}
""" + s[a1:]
rep("""        ${tafelFeld(T, T, 'main', null)}""", """        ${tafelWerkzeuge(T, 'main')}""")
# Hochkant (Standard) oder quer; Feld und Spielerliste nebeneinander
rep("""        ${bankBlock}${probeBlock}</div>`
    : `<div class="grid" style="gap:10px"><p class="sub">Noch keine Tafel.""", """      </div>`
    : `<div class="grid" style="gap:10px"><p class="sub">Noch keine Tafel.""")
rep("""        <p class="sub" style="margin:0">Position antippen, dann einen Spieler unten wählen.""", """        <div class="tfeldzeile ${state.tafelQuer ? 'quer' : ''}">${tafelFeld(T, T, 'main', state.tafelQuer ? null : 'hoch')}<div class="tseite">${bankBlock}${probeBlock}</div></div>
        ${tafelNotiz(T, 'main')}
        <p class="sub" style="margin:0">Position antippen, dann einen Spieler wählen.""")
rep("""<b>Großes Feld</b>${tafelSystemWahl(T, 'main')}</span>""", """<b>Großes Feld</b>${tafelSystemWahl(T, 'main')}<button type="button" class="btn ghost small" data-tquer="1" title="Ausrichtung des Feldes">${state.tafelQuer ? '↕ Hochkant' : '↔ Quer'}</button></span>""")
rep("""      ${tafelFeld(null, h, h.id, h.art === 'defensiv' ? 'defensiv' : 'offensiv')}""", """      ${tafelWerkzeuge(h, h.id, true)}${tafelFeld(null, h, h.id, h.art === 'defensiv' ? 'defensiv' : 'offensiv')}${tafelNotiz(h, h.id)}""")
rep("""Positionen lassen sich auf dem Feld verschieben. Das gilt genauso für die Standards rechts.""", """Positionen, Gegner und Ball lassen sich auf dem Feld verschieben. Zum Zeichnen ein Werkzeug wählen und auf dem Feld ziehen; „Spieler“ schaltet zurück. Das gilt genauso für die Standards unten.""")

# Klicks
rep("  else if (d.komtab) {", """  else if (d.tquer) { state.tafelQuer = !state.tafelQuer; render(); }
  else if (d.twz) { const [key, w] = d.twz.split('|'); state.tafelWerkzeug = w === 'hand' ? null : { b: key, w }; state.tafelSpot = null; render(); }
  else if (d.tgegner) { const b = tafelBoard(d.tgegner); if (b) { b.gegner = b.gegner || { f: '4-4-2', pos: null }; b.gegner.an = !b.gegner.an; b.at = TODAY; render(); } }
  else if (d.tgegner1) { const b = tafelBoard(d.tgegner1); if (!b) return; const g = b.gegner = b.gegner || { f: '4-4-2', pos: null };
    if (!g.an) { g.an = true; g.pos = []; } else g.pos = gegnerF(b).map(r => [...r]);
    const n = g.pos.length; g.pos.push(['G', 60 + (n % 4) * 5, 30 + (n % 5) * 10]); b.at = TODAY;
    state.flash = 'Gegenspieler hinzugefügt (in der Mitte der gegnerischen Hälfte). Einfach dorthin ziehen, wo er stehen soll.'; render(); }
  else if (d.tanonym) { const b = tafelBoard(d.tanonym); if (b) { if (b.anonym) delete b.anonym; else b.anonym = true; b.at = TODAY; render(); } }
  else if (d.tfarbe !== undefined) { state.tafelFarbe = tFarbeOk(d.tfarbe); render(); }
  else if (d.tballan) { const b = tafelBoard(d.tballan); if (b) { b.ball = Array.isArray(b.ball) ? null : [50, 50]; b.at = TODAY; render(); } }
  else if (d.tzleer) { const b = tafelBoard(d.tzleer); if (b && confirm('Alle Pfeile, Zonen und Texte auf diesem Feld löschen?')) { b.pfeile = []; b.zonen = []; b.texte = []; b.at = TODAY; render(); } }
  else if (d.komtab) {""")

# Ziehen, Zeichnen, Radieren (ersetzt das bisherige Verschieben)
a0 = s.index("let tDrag = null;")
a1 = s.index("setTimeout(() => { state.tafelDragged = false; }, 0); });", a0) + len("setTimeout(() => { state.tafelDragged = false; }, 0); });")
s = s[:a0] + r"""document.addEventListener('input', e => { const t = e.target; if (t && t.dataset && t.dataset.tnotiz) { const b = tafelBoard(t.dataset.tnotiz); if (b) { b.notiz = t.value.slice(0, 2000); b.at = TODAY; } } });
document.addEventListener('change', e => { const t = e.target; if (!t || !t.dataset || !t.dataset.tgsel) return; const b = tafelBoard(t.dataset.tgsel); if (!b || !tafelSysteme()[t.value]) return;
  b.gegner = { ...(b.gegner || {}), an: true, f: t.value, pos: null }; b.at = TODAY; render(); });
let tDrag = null, tZeichnen = null;
const tPunkt = (pg, e) => { const r = pg.getBoundingClientRect(); return [Math.min(97, Math.max(3, (e.clientX - r.left) / r.width * 100)), Math.min(97, Math.max(3, (e.clientY - r.top) / r.height * 100))]; };
document.addEventListener('pointerdown', e => {
  const pg = e.target.closest && e.target.closest('.tpitch'); if (!pg) return;
  const key = pg.dataset.tboard, art = pg.dataset.tart || null, W = state.tafelWerkzeug, wz = W && W.b === key ? W.w : null;
  if (wz === 'faerben') { const tx = e.target.closest('.ttext'), z = e.target.closest('[data-tzeich]'), b = tafelBoard(key); if (!b || (!tx && !z)) return; const c = state.tafelFarbe || null;
    const setz = o => { if (!o) return; if (c) o.farbe = c; else delete o.farbe; };
    if (tx) setz((b.texte || []).find(x => x.id === tx.dataset.ttext.split('|')[1]));
    else { const [, typ, id] = z.dataset.tzeich.split('|'); setz((typ === 'zone' ? b.zonen || [] : b.pfeile || []).find(x => x.id === id)); }
    b.at = TODAY; render(); return; }
  if (wz === 'radier') { const tx = e.target.closest('.ttext'), gs = e.target.closest('.gspot');
    if (tx || gs) { const b = tafelBoard(key); if (!b) return;
      if (tx) { const id = tx.dataset.ttext.split('|')[1]; b.texte = (b.texte || []).filter(x => x.id !== id); }
      else { const g = b.gegner; g.pos = gegnerF(b).map(r => [...r]); g.pos.splice(+gs.dataset.gspot.split('|')[1], 1); }
      b.at = TODAY; render(); return; }
    const z = e.target.closest('[data-tzeich]'); if (!z) return; const [k, typ, id] = z.dataset.tzeich.split('|'), b = tafelBoard(k); if (!b) return;
    if (typ === 'zone') b.zonen = (b.zonen || []).filter(x => x.id !== id); else b.pfeile = (b.pfeile || []).filter(x => x.id !== id); b.at = TODAY; render(); return; }
  if (wz === 'text') { e.preventDefault(); const p0 = tUnmap(art, ...tPunkt(pg, e)).map(Math.round), t = prompt('Text auf dem Feld', '');
    if (t && t.trim()) { const b = tafelBoard(key); if (b) { (b.texte = b.texte || []).push({ id: 'x' + Date.now().toString(36), t: t.trim().slice(0, 120), p: p0, ...(state.tafelFarbe ? { farbe: state.tafelFarbe } : {}) }); b.at = TODAY; render(); } } return; }
  if (wz) { e.preventDefault(); const a = tUnmap(art, ...tPunkt(pg, e)); tZeichnen = { pg, key, art, w: wz, a, e: a }; return; }
  const el = e.target.closest('.tspot, .gspot, .tballel, .ttext'); if (!el) return;
  const typ = el.classList.contains('gspot') ? 'gegner' : el.classList.contains('tballel') ? 'ball' : el.classList.contains('ttext') ? 'text' : 'spot';
  const i = typ === 'spot' ? +el.dataset.tspot.split('|')[1] : typ === 'gegner' ? +el.dataset.gspot.split('|')[1] : typ === 'text' ? el.dataset.ttext.split('|')[1] : 0;
  tDrag = { key, art, typ, i, el, pg, x0: e.clientX, y0: e.clientY, moved: false };
});
document.addEventListener('pointermove', e => {
  if (tZeichnen) { e.preventDefault(); const Z = tZeichnen; Z.e = tUnmap(Z.art, ...tPunkt(Z.pg, e)); const b = tafelBoard(Z.key), alt = Z.pg.querySelector('.tsvg');
    if (b && alt) alt.outerHTML = tafelZeichnung(b, Z.key, Z.art, { art: Z.w, a: Z.a, e: Z.e, farbe: state.tafelFarbe }); return; }
  if (!tDrag) return; if (!tDrag.moved && Math.hypot(e.clientX - tDrag.x0, e.clientY - tDrag.y0) < 6) return;
  tDrag.moved = true; e.preventDefault(); const [l, o] = tPunkt(tDrag.pg, e);
  tDrag.el.style.left = l + '%'; tDrag.el.style.top = o + '%'; tDrag.l = l; tDrag.o = o; });
document.addEventListener('pointerup', () => {
  if (tZeichnen) { const Z = tZeichnen; tZeichnen = null; const b = tafelBoard(Z.key); if (!b) return;
    if (Math.hypot(Z.e[0] - Z.a[0], Z.e[1] - Z.a[1]) < 3) { render(); return; }
    const id = 'z' + Date.now().toString(36), r = v => v.map(n => Math.round(n * 10) / 10);
    const fa = state.tafelFarbe ? { farbe: state.tafelFarbe } : {};
    if (Z.w === 'zone') (b.zonen = b.zonen || []).push({ id, a: r(Z.a), e: r(Z.e), ...fa }); else (b.pfeile = b.pfeile || []).push({ id, art: Z.w, a: r(Z.a), e: r(Z.e), ...fa });
    b.at = TODAY; render(); return; }
  if (!tDrag) return; const D = tDrag; tDrag = null;
  if (!D.moved) { if (D.typ === 'text') { const b = tafelBoard(D.key), x = b && (b.texte || []).find(q => q.id === D.i); if (!x) return;
      const t = prompt('Text ändern (leer lassen zum Löschen)', x.t); if (t === null) return;
      if (t.trim()) x.t = t.trim().slice(0, 120); else b.texte = b.texte.filter(q => q !== x); b.at = TODAY; render(); } return; }
  const b = tafelBoard(D.key); if (!b) return; const [x, y] = tUnmap(D.art, D.l, D.o).map(Math.round);
  if (D.typ === 'spot') { if (!Array.isArray(b.pos) || !b.pos.length) b.pos = tafelF(b).map(r => [...r]); if (b.pos[D.i]) { b.pos[D.i][1] = x; b.pos[D.i][2] = y; } }
  else if (D.typ === 'gegner') { const g = b.gegner = b.gegner || { an: true, f: '4-4-2' }; if (!Array.isArray(g.pos) || !g.pos.length) g.pos = gegnerF(b).map(r => [...r]); if (g.pos[D.i]) { g.pos[D.i][1] = x; g.pos[D.i][2] = y; } }
  else if (D.typ === 'text') { const t = (b.texte || []).find(q => q.id === D.i); if (t) t.p = [x, y]; }
  else b.ball = [x, y];
  b.at = TODAY; state.tafelDragged = true; render(); setTimeout(() => { state.tafelDragged = false; }, 0); });""" + s[a1:]

rep("</style>", """.twz { display: flex; flex-wrap: wrap; gap: 6px 10px; align-items: center; } .twz .seg button { font-size: 13px; padding: 4px 9px; }
.twz.klein .seg button { font-size: 12px; padding: 3px 6px; } .twz.klein .btn.small { font-size: 12px; padding: 3px 7px; }
.tsvg { position: absolute; inset: 0; width: 100%; height: 100%; z-index: 0; pointer-events: none; overflow: visible; }
.tpf { fill: none; stroke-width: .6; stroke-linecap: round; stroke-linejoin: round; } .tpf.lauf { stroke-dasharray: 1.6 1.1; } .tpf.dribbling { stroke-width: .5; }
.thit { fill: none; stroke: transparent; stroke-width: 3.5; }
.tzone { fill-opacity: .22; stroke-width: .35; stroke-dasharray: 1.2 .8; }
.tpitch.zeichnen { cursor: crosshair; } .tpitch.zeichnen .spot, .tpitch.zeichnen .tballel, .tpitch.radier .spot, .tpitch.radier .tballel { pointer-events: none; }
.tpitch.radier .tsvg { pointer-events: auto; } .tpitch.radier .thit { pointer-events: stroke; cursor: pointer; } .tpitch.radier .tzone { pointer-events: all; cursor: pointer; } .tpitch.radier .tpf { pointer-events: none; }
.gspot .dot { background: #c92a2a; color: #fff; border-color: #fff; font-size: 11px; }
.tpitch.halb .gspot .dot { font-size: 9px; }
.tballel { position: absolute; z-index: 2; width: 20px; height: 20px; transform: translate(-50%, -50%); border-radius: 50%; cursor: grab; touch-action: none;
  background: center / 100% 100% no-repeat url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='-50 -50 100 100'%3E%3Cdefs%3E%3CclipPath id='c'%3E%3Ccircle r='47'/%3E%3C/clipPath%3E%3C/defs%3E%3Ccircle r='47' fill='%23fff'/%3E%3Cg clip-path='url(%23c)' fill='%23111' stroke='%23111' stroke-width='3' stroke-linejoin='round'%3E%3Cpolygon points='0,-17 16.2,-5.3 10,13.8 -10,13.8 -16.2,-5.3'/%3E%3Cpolygon points='0,-58 22,-43 14,-38 0,-41 -14,-38 -22,-43'/%3E%3Cpolygon points='55,-18 52,8 44,4 40,-9 44,-22'/%3E%3Cpolygon points='34,47 10,54 10,45 20,35 32,36'/%3E%3Cpolygon points='-34,47 -10,54 -10,45 -20,35 -32,36'/%3E%3Cpolygon points='-55,-18 -52,8 -44,4 -40,-9 -44,-22'/%3E%3Cline x1='0' y1='-17' x2='0' y2='-40' fill='none'/%3E%3Cline x1='16.2' y1='-5.3' x2='41' y2='-12' fill='none'/%3E%3Cline x1='10' y1='13.8' x2='24' y2='35' fill='none'/%3E%3Cline x1='-10' y1='13.8' x2='-24' y2='35' fill='none'/%3E%3Cline x1='-16.2' y1='-5.3' x2='-41' y2='-12' fill='none'/%3E%3C/g%3E%3Ccircle r='47' fill='none' stroke='%23111' stroke-width='3'/%3E%3C/svg%3E");
  box-shadow: 0 1px 4px rgba(0,0,0,.55); }
.tpitch.halb .tballel { width: 15px; height: 15px; }
.ttext { position: absolute; z-index: 3; transform: translate(-50%, -50%); background: rgba(255,255,255,.92); color: #17221d; font-size: 12px; font-weight: 600; line-height: 1.25;
  padding: 2px 6px; border-radius: 4px; max-width: 45%; white-space: pre-wrap; text-align: center; cursor: grab; touch-action: none; box-shadow: 0 1px 3px rgba(0,0,0,.35); }
.tpitch.halb .ttext { font-size: 10px; } .tpitch.zeichnen .ttext { pointer-events: none; }
.tpitch.radier .gspot { pointer-events: auto; cursor: pointer; } .tpitch.radier .ttext { cursor: pointer; }
.tnotiz { font-size: 13px; }
.ttext.farbig { border: 2px solid var(--tf); box-shadow: inset 4px 0 0 var(--tf), 0 1px 3px rgba(0,0,0,.35); }
.tfarben { display: inline-flex; gap: 4px; align-items: center; }
.tfa { width: 22px; height: 22px; border-radius: 50%; border: 2px solid var(--line); background: var(--tf); cursor: pointer; padding: 0; }
.tfa.std { background: conic-gradient(#fff 0 50%, #ffd34d 50% 100%); }
.tfa.on { outline: 2px solid var(--accent); outline-offset: 2px; border-color: #fff; }
.twz.klein .tfa { width: 18px; height: 18px; }
.tbank { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 6px; } .tbank > b, .tbank > .note, .tbank > .row { grid-column: 1 / -1; }
.tseite .tbank { grid-template-columns: minmax(0, 1fr); }
.tbank button { width: 100%; min-height: 36px; justify-content: flex-start; text-align: left; } .tbank button .note { margin-left: auto; }
.tprobe .tpr { display: flex; gap: 4px; } .tprobe .tpr button:first-child { flex: 1; min-width: 0; } .tprobe .tpr .ib { width: auto; flex: none; }
.twz select.f.klein { width: auto; } .twz .row { flex-wrap: wrap; }
.tfeldzeile { display: grid; grid-template-columns: minmax(0, 460px) minmax(200px, 1fr); gap: 14px; align-items: start; }
.tfeldzeile.quer { grid-template-columns: minmax(0, 1fr); } .tseite { display: grid; gap: 12px; align-content: start; }
.tpitch.hoch { aspect-ratio: 68 / 105; }
.tpitch.hoch::before { content: ""; position: absolute; inset: 3%; border: 2px solid rgba(255,255,255,.55); }
.tpitch.hoch::after { content: ""; position: absolute; top: 50%; left: 3%; right: 3%; border-top: 2px solid rgba(255,255,255,.55); }
.tpitch.hoch .circle { width: 26%; }
.tpitch.hoch .bo, .tpitch.hoch .bu { position: absolute; left: 20.5%; right: 20.5%; height: 15%; border: 2px solid rgba(255,255,255,.55); }
.tpitch.hoch .bo { top: 3%; border-top: 0; } .tpitch.hoch .bu { bottom: 3%; border-bottom: 0; }
.tpitch.hoch .b5o, .tpitch.hoch .b5u { position: absolute; left: 36.5%; right: 36.5%; height: 5%; border: 2px solid rgba(255,255,255,.55); }
.tpitch.hoch .b5o { top: 3%; border-top: 0; } .tpitch.hoch .b5u { bottom: 3%; border-bottom: 0; }
@media (max-width: 900px) { .tfeldzeile { grid-template-columns: minmax(0, 1fr); } }
/* Standards unter dem großen Feld, nebeneinander als Kacheln */
.tafelwrap.mithalb, .tafelwrap.zu { grid-template-columns: minmax(0, 1fr); }
.thalbfelder { border-top: 1px solid var(--line); padding-top: 12px; }
.tstdgr { display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 10px; align-items: start; }
.tstdgr > .row, .tstdgr > .note { grid-column: 1 / -1; }
.tfeldzeile { grid-template-columns: minmax(0, 520px) minmax(220px, 1fr); }
</style>""")
open(p, 'w').write(s)
