import sys
p = sys.argv[1]; s = open(p).read()
def rep(a, b, count=1):
    global s
    assert a in s, a[:110]
    s = s.replace(a, b) if count == 0 else s.replace(a, b, count)

# ---- Taktik als eigener Hauptreiter (zwischen Spieltag und Kader); Anlagedatum, Verwendung in Spielen,
#      Auswahl in der Spielvorbereitung und Bilder fürs Dossier ----

# 1. Navigation und Seite
rep("['spieltag','Spieltag'],['kader','Kader']", "['spieltag','Spieltag'],['taktik','Taktik'],['kader','Kader']")
rep("philosophie:vPhilosophie,", "philosophie:vPhilosophie,taktik:vTaktik,")
rep("""function vPhilosophie() {
  const t = state.phTab || 'philo';
  if (t === 'tafel') return vTaktiktafel();
  if (t === 'bib') return vTafelBib();
  return vPhilosophieBasis();
}""", """function vPhilosophie() { return vPhilosophieBasis(); }
function vTaktik() { tAngelegtNachtragen(); return state.phTab === 'bib' ? vTafelBib() : vTaktiktafel(); }""")
rep("festlegt.</p></div></div>${philoTabs()}", "festlegt.</p></div></div>")
rep("[['philo', 'Philosophie & Prinzipien'], ['tafel', 'Taktiktafel'], ['bib', 'Bibliothek']].map(([k, l]) => `<button type=\"button\" data-phtab=\"${k}\" class=\"${(state.phTab || 'philo') === k",
    "[['tafel', 'Taktiktafel'], ['bib', 'Bibliothek']].map(([k, l]) => `<button type=\"button\" data-phtab=\"${k}\" class=\"${(state.phTab === 'bib' ? 'bib' : 'tafel') === k")
rep("<h1>Spielphilosophie</h1><p>Die Vorarbeit für alles andere. Prinzipien, Taktiktafeln und Standards an einem Ort.</p>",
    "<h1>Taktik</h1><p>Taktiktafeln und Standards: anlegen, ordnen, für Spieltage auswählen und für die Spieler freigeben. Verknüpft mit den Prinzipien der Spielphilosophie.</p>")
rep("if (location.hash !== '#philosophie') location.hash = '#philosophie'; render();", "if (location.hash !== '#taktik') location.hash = '#taktik'; render();")

# 2. Anlagedatum
rep("T.id = 't' + Date.now().toString(36); T.name = name; T.at = TODAY;", "T.id = 't' + Date.now().toString(36); T.name = name; T.at = TODAY; T.angelegt = TODAY; delete T.freigabe; delete T.freigabeAm;")
rep("pos: T && T.pos ? tKopie(T.pos) : null, at: TODAY };", "pos: T && T.pos ? tKopie(T.pos) : null, at: TODAY, angelegt: TODAY };")
rep("pos: T && T.pos ? JSON.parse(JSON.stringify(T.pos)) : null, at: TODAY };", "pos: T && T.pos ? JSON.parse(JSON.stringify(T.pos)) : null, at: TODAY, angelegt: TODAY };")

rep("function vTaktiktafel() {", r"""/** Ältere Tafeln ohne Anlagedatum bekommen einmalig das Datum der letzten Änderung. */
function tAngelegtNachtragen() { for (const b of [...tafeln(), ...standards()]) if (b && !b.angelegt) b.angelegt = b.at || TODAY; }
const spielTaktik = () => (state.spielTaktik = state.spielTaktik && typeof state.spielTaktik === 'object' ? state.spielTaktik : {});
const tVerwendet = id => games().filter(g => (spielTaktik()[g.id] || []).includes(id));
const tSpielKurz = g => `${fmt(g.date)} ${g.home ? 'gegen' : 'bei'} ${g.opp}`;
function tInfo(b) {
  const v = tVerwendet(b.id);
  return `Angelegt ${b.angelegt ? fmt(b.angelegt) : '–'}${v.length ? ` · verwendet: ${v.map(g => esc(tSpielKurz(g))).join(', ')}` : ' · noch in keinem Spiel'}`;
}
const tMini = (b, t, pre) => tafelFeld(null, b, pre + b.id, t === 's' ? (b.art === 'defensiv' ? 'defensiv' : 'offensiv') : 'hoch').replace(/<button\b/g, '<span').replace(/<\/button>/g, '</span>');
const tSuchtext = x => [x.b.name, x.b.f, x.b.phase, x.b.art, x.b.notiz, ...tTags(x.b), ...tPrinz(x.b).map(id => (principles.find(p => p.id === id) || {}).name)].filter(Boolean).join(' ').toLowerCase().replace(/-/g, '');
const tPasst = (x, q) => !q || q.toLowerCase().replace(/-/g, '').split(/\s+/).filter(Boolean).every(w => tSuchtext(x).includes(w));

/** Spielvorbereitung: Taktiktafeln und Standards für dieses Spiel wählen (nur solche mit Haken „Spielvorbereitung“). */
function spielTaktikBox(g) {
  const gid = g.id, gew = spielTaktik()[gid] || [], q = ((state.spTSuche || {})[gid] || '').trim();
  const items = [...tafeln().map(b => ({ b, t: 't' })), ...standards().map(b => ({ b, t: 's' }))];
  const pool = items.filter(x => x.b.spielvorb || gew.includes(x.b.id)), treffer = pool.filter(x => tPasst(x, q));
  const gewaehlt = gew.map(id => items.find(x => x.b.id === id)).filter(Boolean);
  const karte = x => { const an = gew.includes(x.b.id);
    return `<button type="button" class="spt ${an ? 'on' : ''}" data-sptwahl="${gid}|${x.b.id}" aria-pressed="${an}"><span class="spt-bild ${x.t === 's' ? 'halb' : ''}">${tMini(x.b, x.t, 'sv-')}</span>
      <span class="spt-t"><b>${an ? '✓ ' : ''}${esc(x.b.name || 'Ohne Namen')}</b><span class="note">${x.t === 's' ? `Standard ${x.b.art === 'defensiv' ? 'defensiv' : 'offensiv'}` : esc(x.b.f || '')}${x.b.phase ? ' · ' + esc(x.b.phase) : ''}</span>${tTags(x.b).length ? `<span class="note">${tTags(x.b).map(esc).join(', ')}</span>` : ''}</span></button>`; };
  const gruppe = (t, titel) => { const L = treffer.filter(x => x.t === t); return L.length ? `<div class="spt-gr"><b>${titel}</b><div class="spt-liste">${L.map(karte).join('')}</div></div>` : ''; };
  return `<p class="sub" style="margin:0">Schlagwort eingeben, z. B. „3-4-3“, „Pressing“ oder „Ecke“. Zur Auswahl stehen alle Tafeln und Standards mit dem Haken „Für Spielvorbereitung auswählbar“ (Reiter Taktik). Antippen wählt aus. Die gewählten kommen als Folie „Taktik“ ins Dossier.</p>
    <input type="search" class="f" data-sptsuche="${gid}" value="${esc(q)}" placeholder="Schlagwort, System, Tag …" aria-label="Taktiktafeln suchen">
    ${gewaehlt.length ? `<div class="tchips"><span class="note">Für dieses Spiel</span>${gewaehlt.map(x => `<span class="tchip on">${esc(x.b.name || 'Ohne Namen')}<button type="button" data-sptwahl="${gid}|${x.b.id}" aria-label="abwählen">×</button></span>`).join('')}</div>` : ''}
    ${pool.length ? (gruppe('t', 'Taktiktafeln') + gruppe('s', 'Standards') || '<p class="note">Nichts gefunden.</p>')
      : '<p class="note">Noch nichts auswählbar. Im Reiter „Taktik“ bei einer Tafel oder einem Standard den Haken „Für Spielvorbereitung auswählbar“ setzen.</p>'}`;
}

/** Zeichnet ein Bild der Tafel (PNG) für Dossier und PowerPoint – gleiche Geometrie wie auf dem Bildschirm. */
function tafelPng(b, art, breite) {
  const [W, H] = tMass(art), cw = Math.round(breite || 420), sk = cw / W, ch = Math.round(H * sk);
  const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch; const c = cv.getContext('2d');
  const px = (x, y) => { const [l, o] = tMap(art, x, y); return [l / 100 * cw, o / 100 * ch]; };
  c.fillStyle = '#2e7d4f'; c.fillRect(0, 0, cw, ch);
  c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = Math.max(1.5, cw / 230);
  const rect = (x, y, w, h) => c.strokeRect(x * cw, y * ch, w * cw, h * ch);
  if (art === 'hoch') {
    rect(.03, .03, .94, .94); c.beginPath(); c.moveTo(.03 * cw, .5 * ch); c.lineTo(.97 * cw, .5 * ch); c.stroke();
    c.beginPath(); c.arc(.5 * cw, .5 * ch, .13 * cw, 0, 2 * Math.PI); c.stroke();
    rect(.205, .03, .59, .15); rect(.205, .82, .59, .15); rect(.365, .03, .27, .05); rect(.365, .92, .27, .05);
  } else {
    rect(.04, .04, .92, .92); rect(.205, .04, .59, .30); rect(.365, .04, .27, .10);
    c.beginPath(); c.arc(.5 * cw, .96 * ch, .135 * cw, Math.PI, 2 * Math.PI); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.arc(.5 * cw, .24 * ch, Math.max(2, cw / 160), 0, 2 * Math.PI); c.fill();
  }
  for (const z of b.zonen || []) { const [x1, y1] = px(...z.a), [x2, y2] = px(...z.e), col = tFarbeOk(z.farbe) || '#ffd34d';
    c.globalAlpha = .22; c.fillStyle = col; c.fillRect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1));
    c.globalAlpha = 1; c.strokeStyle = col; c.lineWidth = .35 * sk; c.setLineDash([1.2 * sk, .8 * sk]); c.strokeRect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1)); c.setLineDash([]); }
  const std = { lauf: '#ffffff', pass: '#ffffff', dribbling: '#ffd34d' };
  for (const f of b.pfeile || []) { const [x1, y1] = px(...f.a), [x2, y2] = px(...f.e), L = Math.hypot(x2 - x1, y2 - y1); if (L < 2) continue;
    const col = tFarbeOk(f.farbe) || std[f.art] || '#ffffff', ux = (x2 - x1) / L, uy = (y2 - y1) / L, kopf = 1.9 * sk, ende = Math.max(0, L - kopf * .8);
    c.strokeStyle = col; c.fillStyle = col; c.lineWidth = (f.art === 'dribbling' ? .5 : .6) * sk; c.lineCap = 'round'; c.lineJoin = 'round';
    c.setLineDash(f.art === 'lauf' ? [1.6 * sk, 1.1 * sk] : []); c.beginPath();
    if (f.art === 'dribbling') { const n = Math.max(4, Math.round(ende / (.8 * sk))); for (let k = 0; k <= n; k++) { const t = k / n * ende, a = Math.sin(t / (1.6 * sk) * Math.PI) * .9 * sk, X = x1 + ux * t - uy * a, Y = y1 + uy * t + ux * a; k ? c.lineTo(X, Y) : c.moveTo(X, Y); } }
    else { c.moveTo(x1, y1); c.lineTo(x1 + ux * ende, y1 + uy * ende); }
    c.stroke(); c.setLineDash([]);
    c.beginPath(); c.moveTo(x2, y2); c.lineTo(x2 - ux * kopf - uy * kopf * .55, y2 - uy * kopf + ux * kopf * .55); c.lineTo(x2 - ux * kopf + uy * kopf * .55, y2 - uy * kopf - ux * kopf * .55); c.closePath(); c.fill(); }
  const d = cw * (art === 'hoch' ? .068 : .08), r = d / 2, schrift = (g, w) => `${w || 700} ${Math.round(g)}px system-ui, -apple-system, "Segoe UI", Arial, sans-serif`;
  const punkt = (x, y, fill, stroke, ring, gestrichelt) => {
    if (ring) { c.strokeStyle = ring; c.lineWidth = d * .14; c.beginPath(); c.arc(x, y, r + d * .1, 0, 2 * Math.PI); c.stroke(); }
    c.fillStyle = fill; c.strokeStyle = stroke; c.lineWidth = Math.max(1.5, d * .06); c.setLineDash(gestrichelt ? [3, 2] : []);
    c.beginPath(); c.arc(x, y, r, 0, 2 * Math.PI); c.fill(); c.stroke(); c.setLineDash([]); };
  c.textAlign = 'center'; c.textBaseline = 'middle';
  if (b.gegner && b.gegner.an) gegnerF(b).forEach(([pos, x, y], i) => { const [X, Y] = px(x, y); punkt(X, Y, '#c92a2a', '#ffffff', tFarbeOk((b.gringe || {})[i]));
    c.fillStyle = '#fff'; c.font = schrift(d * .3); c.fillText(String(pos).slice(0, 4), X, Y + 1); });
  tafelF(b).forEach(([pos, x, y], i) => { const [X, Y] = px(x, y), q = b.anonym ? null : tafelPerson((b.xi || [])[i]), leer = !q && !(b.anonym && (b.xi || [])[i]);
    c.globalAlpha = leer ? .6 : 1; punkt(X, Y, q && q.probe ? '#e8eefc' : '#ffffff', q && q.probe ? '#3b5bdb' : '#17221d', tFarbeOk((b.ringe || {})[i]), leer);
    c.fillStyle = '#17221d'; c.font = schrift(d * .4); c.fillText(String(q ? (q.nr || pos) : pos).slice(0, 4), X, Y + 1);
    if (!b.anonym) { const nm = q ? nachname(q.name) : pos; c.font = schrift(d * .32); c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,.55)'; c.strokeText(nm, X, Y + r + d * .32); c.fillStyle = '#fff'; c.fillText(nm, X, Y + r + d * .32); }
    c.globalAlpha = 1; });
  for (const x of b.texte || []) { const [X, Y] = px(...x.p), col = tFarbeOk(x.farbe); c.font = schrift(d * .34);
    const zeilen = String(x.t).split('\n'), w = Math.max(...zeilen.map(z => c.measureText(z).width)) + d * .4, h = zeilen.length * d * .42 + d * .2;
    c.fillStyle = 'rgba(255,255,255,.93)'; c.fillRect(X - w / 2, Y - h / 2, w, h); if (col && col !== '#ffffff') { c.strokeStyle = col; c.lineWidth = 2; c.strokeRect(X - w / 2, Y - h / 2, w, h); }
    c.fillStyle = '#17221d'; zeilen.forEach((z, k) => c.fillText(z, X, Y - h / 2 + d * .1 + d * .21 + k * d * .42)); }
  if (Array.isArray(b.ball)) { const [X, Y] = px(...b.ball), br = d * .22; c.fillStyle = '#fff'; c.strokeStyle = '#111'; c.lineWidth = 1.5; c.beginPath(); c.arc(X, Y, br, 0, 2 * Math.PI); c.fill(); c.stroke();
    c.fillStyle = '#111'; c.beginPath(); for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + k * 2 * Math.PI / 5; c[k ? 'lineTo' : 'moveTo'](X + Math.cos(a) * br * .42, Y + Math.sin(a) * br * .42); } c.closePath(); c.fill(); }
  return cv.toDataURL('image/png');
}
/** Für das Dossier: gewählte Tafeln mit Bildern je Variante und Schritt. */
function taktikFuerDossier(gid) {
  const items = [...tafeln().map(b => ({ b, t: 't' })), ...standards().map(b => ({ b, t: 's' }))];
  return (spielTaktik()[gid] || []).map(id => items.find(x => x.b.id === id)).filter(Boolean).map(({ b, t }) => {
    tSync(b); const art = t === 's' ? (b.art === 'defensiv' ? 'defensiv' : 'offensiv') : 'hoch';
    const aktiv = Array.isArray(b.schritte) && b.schritte.length ? b.schritte : [tSnap(b)];
    const V = Array.isArray(b.varianten) && b.varianten.length > 1 ? b.varianten.map((v, i) => ({ name: v.name || '', S: v.id === b.variante ? aktiv : (v.schritte && v.schritte.length ? v.schritte : aktiv) })) : [{ name: '', S: aktiv }];
    return { name: b.name || 'Ohne Namen', art: t === 's' ? (b.art === 'defensiv' ? 'defensiv' : 'offensiv') : 'tafel', system: b.f || '', phase: b.phase || '', tags: tTags(b),
      varianten: V.map(v => ({ name: v.name, schritte: v.S.slice(0, 6).map((_, k) => tafelPng(tBild(b, v.S, k, 0, 1), art, t === 's' ? 520 : 400)) })) };
  });
}
function vTaktiktafel() {""")

# 3. Einordnung: Haken „Spielvorbereitung“, Datum und Verwendung
rep("""      <input type="text" class="f klein ttagin" data-ttagadd="${key}" list="ttagliste" placeholder="+ Tag, z. B. Innenverteidiger" aria-label="Tag hinzufügen"></span>""",
"""      <input type="text" class="f klein ttagin" data-ttagadd="${key}" list="ttagliste" placeholder="+ Tag, z. B. Innenverteidiger" aria-label="Tag hinzufügen"></span>
    <label class="row note tspvorb"><input type="checkbox" data-tspvorb="${key}" ${b.spielvorb ? 'checked' : ''}> Für Spielvorbereitung auswählbar</label>
    <span class="note tinfo">${tInfo(b)}</span>""")
# Bibliothek: Kennzeichen, Info, Ordner „Für Spielvorbereitung“
rep("""<b>${esc(b.name || 'Ohne Namen')}</b>${b.freigabe ? ' <span class="pill">📲 Spieler</span>' : ''}""", """<b>${esc(b.name || 'Ohne Namen')}</b>${b.freigabe ? ' <span class="pill">📲 Spieler</span>' : ''}${b.spielvorb ? ' <span class="pill">⚽ Spieltag</span>' : ''}""")
rep("""${nv ? ` · ${nv} Varianten` : ''}${ns > 1 ? ` · ${ns} Schritte` : ''}</span>""", """${nv ? ` · ${nv} Varianten` : ''}${ns > 1 ? ` · ${ns} Schritte` : ''}</span><span class="note">${tInfo(b)}</span>""")
rep("""      ${ord('alle', 'Alle (Gesamtpool)')}""", """      ${ord('alle', 'Alle (Gesamtpool)')}${ord('vorb', 'Für Spielvorbereitung')}""")
rep("const imOrdner = (x, o) => o === 'alle' ? true : ", "const imOrdner = (x, o) => o === 'alle' ? true : o === 'vorb' ? !!x.b.spielvorb : ")
rep("const titel = O === 'alle' ? 'Alle Tafeln und Standards' : ", "const titel = O === 'alle' ? 'Alle Tafeln und Standards' : O === 'vorb' ? 'Für Spielvorbereitung auswählbar' : ")
rep("""    if (o.startsWith('phase:')) T.phase = o.slice(6); if (o.startsWith('sys:')) T.f = o.slice(4);""", """    if (o.startsWith('phase:')) T.phase = o.slice(6); if (o.startsWith('sys:')) T.f = o.slice(4); if (o === 'vorb') T.spielvorb = true;""")
rep("(!q || q.split(/\\s+/).every(w => text(x).includes(w)))", "tPasst(x, q)")

# 4. Spielvorbereitung: eigener Abschnitt
rep("    ['s-auftrag','Unser Auftrag',", "    ['s-taktik','Taktik und Standards', src('Reiter Taktik'), spielTaktikBox(g)],\n    ['s-auftrag','Unser Auftrag',")

# 5. Klicks und Eingaben
rep("  else if (d.komtab) {", """  else if (d.sptwahl) { const [gid, id] = d.sptwahl.split('|'), m = spielTaktik(), L = m[gid] || []; m[gid] = L.includes(id) ? L.filter(x => x !== id) : [...L, id]; if (!m[gid].length) delete m[gid]; render(); }
  else if (d.komtab) {""")
rep("</body>", r"""<script>
document.addEventListener('change', e => { const t = e.target; if (t && t.dataset && t.dataset.tspvorb) { const b = tafelBoard(t.dataset.tspvorb); if (!b) return; if (t.checked) b.spielvorb = true; else delete b.spielvorb; b.at = TODAY; render(); } });
document.addEventListener('input', e => { const t = e.target; if (t && t.dataset && t.dataset.sptsuche) { state.spTSuche = { ...(state.spTSuche || {}), [t.dataset.sptsuche]: t.value }; const pos = t.selectionStart, k = t.dataset.sptsuche; render(); const n = document.querySelector(`[data-sptsuche="${k}"]`); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (_) {} } } });
(() => { const alt = window.__11planVorbereitung; if (typeof alt !== 'function') return;
  window.__11planVorbereitung = gid => { const r = alt(gid); if (r) { try { r.taktik = taktikFuerDossier(gid); } catch (err) { console.error('Taktik fürs Dossier', err); r.taktik = []; } } return r; }; })();
</script>
</body>""")
rep("</style>", """.tspvorb { gap: 6px; flex-wrap: nowrap; } .tinfo { width: 100%; }
.spt-gr { display: grid; gap: 6px; }
.spt-liste { display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 8px; }
.spt { display: grid; grid-template-columns: 70px minmax(0, 1fr); gap: 8px; align-items: start; text-align: left; border: 1px solid var(--line); border-radius: 10px; background: var(--panel, #fff); color: inherit; padding: 6px; cursor: pointer; }
.spt.on { border-color: var(--accent); box-shadow: 0 0 0 2px var(--accent); }
.spt-t { display: grid; gap: 2px; }
.spt-bild { width: 70px; height: 108px; overflow: hidden; border-radius: 5px; position: relative; display: block; }
.spt-bild.halb { height: 54px; }
.spt-bild > .tpitch { width: 260px !important; max-width: none !important; transform: scale(.27); transform-origin: 0 0; pointer-events: none; }
.spt-bild > .tpitch * { pointer-events: none !important; }
</style>""")
open(p, 'w').write(s)
