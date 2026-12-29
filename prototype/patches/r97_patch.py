import sys
p = sys.argv[1]; s = open(p).read()
def rep(a, b, count=1):
    global s
    assert a in s, a[:110]
    s = s.replace(a, b) if count == 0 else s.replace(a, b, count)

# ---- Rollen Teammanager und Vorstand: Seiten „Dossiers“ und „Monatsbericht“ ----
# Daten vom Server (rolle.ts): window.DOSSIER_PDFS (freigegebene PDFs), window.MONATSBERICHTE (freigegebene Berichte),
# window.VORSTAND (nur lesen, Analytics ohne Noten und Gespräche).

rep("tabs:[['spieltag','Spieltag'],['spiel-nachbereitung','Nachbereitung']]",
    "tabs:[['spieltag','Spieltag'],['spiel-nachbereitung','Nachbereitung'],['dossiers','Dossiers']]")
rep("['analytics','Spielervergleich','anaTab','vergleich']] }",
    "['analytics','Spielervergleich','anaTab','vergleich'],['monatsbericht','Monatsbericht']] }")
# App-Nutzung: Teammanager darf ansehen, Vorstand nicht
rep("!(w === 'nutzung' && window.BETREUER_SEITEN)", "!(w === 'nutzung' && window.VORSTAND)")
rep("(state.kTab === 'nutzung' && window.BETREUER_SEITEN)", "(state.kTab === 'nutzung' && window.VORSTAND)")

# Analytics für den Vorstand: keine Gespräche, keine Noten, keine Coaching-Fragen
rep("${ALS_SPIELER ? '' : `<div class=\"card\"><div class=\"row between\"><h3>Gespräche</h3>",
    "${ALS_SPIELER || window.VORSTAND ? '' : `<div class=\"card\"><div class=\"row between\"><h3>Gespräche</h3>")
rep("${ALS_SPIELER ? '' : `<div class=\"card\"><h3>Spielphasen im Verlauf</h3>",
    "${ALS_SPIELER || window.VORSTAND ? '' : `<div class=\"card\"><h3>Spielphasen im Verlauf</h3>")
rep("      ${full?askBox('ana', [", "      ${full && !window.VORSTAND?askBox('ana', [")

# Training mit gelöschter Einheit: Seite nicht abstürzen lassen
rep("const exListOf = e => e.ex || (e.unit ? U(e.unit).ex : []);", "const exListOf = e => e.ex || (e.unit ? (U(e.unit) || {}).ex || [] : []);")
rep("${ALS_SPIELER ? '' : tile('–','Ø Note','noch keine Nachbereitung')}", "${ALS_SPIELER || window.VORSTAND ? '' : tile('–','Ø Note','noch keine Nachbereitung')}")
rep("${th('grade','Ø Note',true)}", "${window.VORSTAND ? '' : th('grade','Ø Note',true)}")
rep("<td class=\"num\">${p.grade!=null?de(p.grade):'–'}</td></tr>`).join('')}", "${window.VORSTAND ? '' : `<td class=\"num\">${p.grade!=null?de(p.grade):'–'}</td>`}</tr>`).join('')}", 0)
rep("function dutyTable() {\n", "function dutyTable() {\n  if (window.VORSTAND) return '';\n")
rep("function vAnalytics() {", r"""// ======================= Dossiers (für Teammanager, Vorstand und Trainer) =======================
function vDossiers() {
  const pdfs = window.DOSSIER_PDFS || {}, gs = games().filter(g => pdfs[g.id]).reverse();
  return `${demo}<div class="head"><div><h1>Spieltagsdossiers</h1><p>Alle freigegebenen Dossiers zum Gegner, das neueste oben.</p></div></div>
  <div class="card">${gs.length ? `<ul class="list dossierliste">${gs.map(g => `<li><span><span class="note">${wochentag(g.date)} ${fmt(g.date)} · ${esc(g.comp || '')}</span><br><b>${gameTitleH(g)}</b>${g.res ? ' ' + ergPill(g) : ''}</span>
      <a class="btn small" href="/api/dossier-pdf/${encodeURIComponent(g.id)}" target="_blank" rel="noopener">📄 Ansehen</a></li>`).join('')}</ul>`
    : `<p class="sub" style="margin:0">${window.DOSSIER_PDFS ? 'Noch kein Dossier freigegeben.' : 'Wird geladen …'}</p>`}</div>`;
}

// ======================= Monatsbericht für den Vorstand (Trainingsbeteiligung, Einsätze, Tore) =======================
const MONATE_LANG = ['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'];
const monatName = m => `${MONATE_LANG[+m.slice(5, 7) - 1]} ${m.slice(0, 4)}`;
const vormonat = () => { const d = new Date(TODAY.slice(0, 8) + '01T12:00:00'); d.setMonth(d.getMonth() - 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
const grundKat = w => { const x = String(w || '').toLowerCase(); return /verletz|krank|angeschlagen/.test(x) ? 'Verletzt/krank' : /urlaub/.test(x) ? 'Urlaub' : /arbeit|schicht|beruf/.test(x) ? 'Arbeit' : /uni|schule|studium|prüfung/.test(x) ? 'Uni/Schule' : /familie/.test(x) ? 'Familie' : 'Sonstiges'; };
const GRUND_KATS = ['Verletzt/krank','Urlaub','Arbeit','Uni/Schule','Familie','Sonstiges'];
/** Bericht für einen Monat (JJJJ-MM) aus Kalender, Anwesenheit und Spielberichten. */
function monatsBericht(mon) {
  const imMonat = e => e.date.slice(0, 7) === mon && e.date < TODAY;
  const trs = trainings().filter(imMonat), gs = games().filter(g => imMonat(g) && gespielt(g));
  const zeile = new Map();
  const Z = p => { if (!zeile.has(p.id)) zeile.set(p.id, { pid: p.id, name: p.name, ...(p.fremd ? { fremd: true } : {}), nr: p.nr || '', pos: p.pos || '', tr: { moeglich: 0, da: 0, ab: 0, gruende: {} }, sp: { kader: 0, start: 0, ein: 0, aus: 0, min: 0, tore: 0 } }); return zeile.get(p.id); };
  const trainingsListe = trs.map(t => {
    const a = attendance(t), erfasst = !!(state.att && state.att[t.id] && Object.keys(state.att[t.id]).length);
    a.yes.forEach(p => { const z = Z(p); z.tr.moeglich++; z.tr.da++; });
    a.no.forEach(([p, why]) => { const z = Z(p); z.tr.moeglich++; z.tr.ab++; const k = grundKat(why); z.tr.gruende[k] = (z.tr.gruende[k] || 0) + 1; });
    return { id: t.id, date: t.date, time: t.time, da: a.yes.length, ab: a.no.length, erfasst };
  });
  const fremd = new Map(); // Name laut fussball.de -> Ersatz-Eintrag
  const fd = n => { if (!n) return null; const p = findPlayer(n); if (p) return p; const k = String(n).trim(); if (!fremd.has(k)) fremd.set(k, { id: 'fd:' + k, name: k, fremd: true }); return fremd.get(k); };
  const spieleListe = gs.map(g => {
    const lu = REAL.lineups[g.id], tl = (REAL.timeline[g.id] || []).filter(x => x.own);
    const tore = tl.map(x => { const p = findPlayer(x.who) || fremd.get(String(x.who || '').trim()); if (p) Z(p).sp.tore++; return `${x.min}′ ${p ? p.name : (x.who || '?')}`; });
    const wechsel = [];
    if (lu) { const outs = Object.fromEntries((lu.subs || []).map(x => [x.out, x.min]));
      lu.xi.forEach(n => { const p = fd(n); if (!p) return; const z = Z(p); z.sp.kader++; z.sp.start++; z.sp.min += Math.min(90, outs[n] ?? 90); if (outs[n] != null) z.sp.aus++; });
      lu.bench.forEach(n => { const p = fd(n); if (p) Z(p).sp.kader++; });
      (lu.subs || []).forEach(x => { const p = fd(x.inn); if (p) { const z = Z(p); z.sp.ein++; z.sp.min += Math.max(0, 90 - Math.min(90, x.min)); }
        const pi = findPlayer(x.inn), po = findPlayer(x.out); wechsel.push(`${x.min}′ ${pi ? pi.name : x.inn} für ${po ? po.name : x.out}`); }); }
    return { id: g.id, date: g.date, titel: gameTitle(g), comp: g.comp || '', kind: g.kind || '', res: g.res || '', aufstellung: !!lu, tore, wechsel };
  });
  const spieler = [...zeile.values()].filter(z => z.tr.moeglich || z.sp.kader || z.sp.tore)
    .map(z => ({ ...z, quote: z.tr.moeglich ? Math.round(z.tr.da / z.tr.moeglich * 100) : null }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const hinweise = [];
  const nichtErfasst = trainingsListe.filter(t => !t.erfasst);
  if (nichtErfasst.length) hinweise.push(`${nichtErfasst.length} von ${trainingsListe.length} Trainings ohne kontrollierte Anwesenheit (${nichtErfasst.map(t => fmt(t.date)).join(', ')}): Dort zählt, wer nicht abgesagt hat, als anwesend.`);
  if (fremd.size) hinweise.push(`${fremd.size} Name${fremd.size > 1 ? 'n' : ''} aus den Spielberichten von fussball.de passt zu keinem Spieler im Kader (${[...fremd.keys()].join(', ')}). Die Einsätze stehen trotzdem in der Tabelle, markiert mit „fussball.de“.`);
  const ohneAuf = spieleListe.filter(g => !g.aufstellung);
  if (ohneAuf.length) hinweise.push(`${ohneAuf.length} Spiel${ohneAuf.length > 1 ? 'e' : ''} ohne Aufstellung im Spielbericht (${ohneAuf.map(g => fmt(g.date) + ' ' + g.titel).join(', ')}): Einsätze und Minuten fehlen dort.`);
  return { monat: mon, titel: monatName(mon), mannschaft: `${REAL.team.name || 'TSG'} · ${REAL.team.short || ''}`, erstellt: new Date().toISOString(), trainings: trainingsListe, spiele: spieleListe, spieler, hinweise };
}
window.monatsBericht = monatsBericht;
const berichtKern = b => JSON.stringify([b.trainings, b.spiele, b.spieler.map(z => ({ ...z, tr: { ...z.tr, gruende: null } }))]);
function berichtTabelle(b) {
  const th = '<tr><th>Spieler</th><th class="num" title="Trainings, bei denen er im Kader war">Trainings</th><th class="num">da</th><th class="num">abgesagt</th><th class="num">Quote</th><th>Gründe der Absagen</th><th class="num" title="Im Spielberichtsbogen">Kader</th><th class="num">Startelf</th><th class="num">ein&shy;gewechselt</th><th class="num">aus&shy;gewechselt</th><th class="num">Minuten</th><th class="num">Tore</th></tr>';
  const rows = b.spieler.map(z => `<tr><td><b>${esc(z.name)}</b>${z.fremd ? ' <span class="pill grey" title="Name nur im Spielbericht von fussball.de, nicht im Kader">fussball.de</span>' : ''}</td><td class="num">${z.tr.moeglich}</td><td class="num">${z.tr.da}</td><td class="num">${z.tr.ab}</td>
    <td class="num"><b>${z.quote == null ? '–' : z.quote + ' %'}</b></td><td class="note">${GRUND_KATS.filter(k => z.tr.gruende[k]).map(k => `${k} ${z.tr.gruende[k]}`).join(', ') || ''}</td>
    <td class="num">${z.sp.kader}</td><td class="num">${z.sp.start}</td><td class="num">${z.sp.ein}</td><td class="num">${z.sp.aus}</td><td class="num">${z.sp.min}</td><td class="num">${z.sp.tore || ''}</td></tr>`).join('');
  return `<div class="scroll"><table class="mb-tab"><thead>${th}</thead><tbody>${rows || '<tr><td colspan="12" class="note">Keine Daten in diesem Monat.</td></tr>'}</tbody></table></div>`;
}
function berichtSpiele(b) {
  if (!b.spiele.length) return '<p class="note" style="margin:0">Keine Spiele in diesem Monat.</p>';
  return `<ul class="list mb-spiele">${b.spiele.map(g => `<li><span><span class="note">${fmt(g.date)} · ${esc(g.comp)}</span><br><b>${esc(g.titel)}</b> ${esc(g.res)}${g.tore.length ? `<br><span class="note">⚽ ${esc(g.tore.join(', '))}</span>` : ''}${g.wechsel.length ? `<br><span class="note">🔁 ${esc(g.wechsel.join(', '))}</span>` : ''}${g.aufstellung ? '' : '<br><span class="note" style="color:var(--warn)">Aufstellung fehlt im Spielbericht</span>'}</span></li>`).join('')}</ul>`;
}
function berichtCsv(b, frei) {
  const q = v => { const t = String(v ?? ''); return /[;"\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
  const L = [[`Monatsbericht ${b.titel}`], [b.mannschaft], [frei ? `Vom Trainerteam freigegeben am ${new Date(frei.am).toLocaleDateString('de-DE')}${frei.von ? ' von ' + frei.von : ''}` : `Noch nicht vom Trainerteam freigegeben (Stand ${new Date().toLocaleDateString('de-DE')})`], [], ['Spieler', 'Trainings', 'anwesend', 'abgesagt', 'Quote %', ...GRUND_KATS.map(k => `Absage ${k}`), 'im Kader', 'Startelf', 'eingewechselt', 'ausgewechselt', 'Minuten', 'Tore']];
  b.spieler.forEach(z => L.push([z.name, z.tr.moeglich, z.tr.da, z.tr.ab, z.quote ?? '', ...GRUND_KATS.map(k => z.tr.gruende[k] || 0), z.sp.kader, z.sp.start, z.sp.ein, z.sp.aus, z.sp.min, z.sp.tore]));
  L.push([], ['Quelle: Spiele, Aufstellungen, Wechsel, Tore und Minuten laut Spielbericht fussball.de; Training laut 11Plan']);
  L.push([], ['Spiele'], ['Datum', 'Wettbewerb', 'Spiel', 'Ergebnis', 'Tore', 'Wechsel']);
  b.spiele.forEach(g => L.push([fmt(g.date), g.comp, g.titel, g.res, g.tore.join(', '), g.wechsel.join(', ')]));
  L.push([], ['Trainings'], ['Datum', 'Uhrzeit', 'anwesend', 'abgesagt', 'Anwesenheit kontrolliert']);
  b.trainings.forEach(t => L.push([fmt(t.date), t.time, t.da, t.ab, t.erfasst ? 'ja' : 'nein']));
  if (b.hinweise.length) { L.push([], ['Hinweise']); b.hinweise.forEach(h => L.push([h])); }
  return '\ufeff' + L.map(r => r.map(q).join(';')).join('\r\n');
}
function berichtLaden(b, frei) {
  const url = URL.createObjectURL(new Blob([berichtCsv(b, frei)], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a'); a.href = url; a.download = `11Plan-Monatsbericht-${b.monat}.csv`; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
function berichtDrucken(b, frei) {
  const w = window.open('', '_blank'); if (!w) return;
  w.document.write(`<!doctype html><html lang="de"><head><meta charset="utf-8"><title>Monatsbericht ${esc(b.titel)}</title><style>
    body{font:12px/1.4 system-ui,sans-serif;color:#111;margin:24px} h1{font-size:20px;margin:0} h2{font-size:15px;margin:18px 0 6px} .note{color:#555}
    table{border-collapse:collapse;width:100%} th,td{border-bottom:1px solid #ccc;padding:3px 5px;text-align:left} th{background:#eee} .num{text-align:right}
    ul{padding-left:16px} li{margin:4px 0} @page{size:A4 landscape;margin:12mm}</style></head><body>
    <h1>Monatsbericht ${esc(b.titel)}</h1><p class="note">${esc(b.mannschaft)}${frei ? ` · freigegeben am ${new Date(frei.am).toLocaleDateString('de-DE')}${frei.von ? ' von ' + esc(frei.von) : ''}` : ` · Noch nicht vom Trainerteam freigegeben (Stand ${new Date().toLocaleDateString('de-DE')})`}</p>
    <h2>Spieler</h2>${berichtTabelle(b).replace(/<div class="scroll">|<\/div>$/g, '')}
    <h2>Spiele</h2>${berichtSpiele(b)}
    ${b.hinweise.length ? `<h2>Hinweise</h2><ul>${b.hinweise.map(h => `<li>${esc(h)}</li>`).join('')}</ul>` : ''}
    <script>setTimeout(function(){window.print()},300)<\/script></body></html>`);
  w.document.close();
}
function vMonatsbericht() {
  const VS = !!window.VORSTAND, liste = window.MONATSBERICHTE, frei = liste ? Object.fromEntries(liste.map(x => [x.monat, x])) : {};
  const mon = state.mbMonat || vormonat(), live = monatsBericht(mon), x = frei[mon];
  const gleich = !!x && berichtKern(x.bericht) === berichtKern(live);
  // Freigegeben und unverändert: der Vorstand sieht genau den freigegebenen Stand (mit den Absagegründen des Trainerteams)
  const b = VS && gleich ? x.bericht : live;
  const monate = []; { const d = new Date(TODAY.slice(0, 8) + '01T12:00:00'); for (let i = 0; i < 12; i++) { monate.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`); d.setMonth(d.getMonth() - 1); } }
  const am = x ? `${new Date(x.am).toLocaleDateString('de-DE')}${x.von ? ' von ' + esc(x.von) : ''}` : '';
  const badge = !liste ? '<span class="pill grey">Freigabe wird geladen …</span>'
    : !x ? '<span class="pill warn mb-badge">Noch nicht vom Trainerteam freigegeben</span>'
    : gleich ? `<span class="pill ok mb-badge">Vom Trainerteam freigegeben</span><span class="note">am ${am}</span>`
    : `<span class="pill warn mb-badge">Seit der Freigabe geändert</span><span class="note">freigegeben am ${am}, neue Freigabe steht aus</span>`;
  const erkl = VS ? (!x ? 'Die Zahlen sind vorläufig: Das Trainerteam prüft den Monat noch. Sobald er freigegeben ist, bekommst du eine Benachrichtigung.'
      : gleich ? 'Das Trainerteam hat bestätigt, dass die Daten des Monats vollständig und korrekt erfasst sind.'
      : 'Nach der Freigabe wurde noch etwas nachgetragen. Die Zahlen unten sind der aktuelle Stand.')
    : 'Der Vorstand sieht den Bericht jederzeit, bis zur Freigabe mit dem Hinweis „Noch nicht vom Trainerteam freigegeben“. Mit der Freigabe bestätigst du, dass der Monat vollständig und korrekt erfasst ist; der Vorstand bekommt dann eine Benachrichtigung.';
  return `${demo}<div class="head"><div><h1>Monatsbericht ${esc(b.titel)}</h1><p>Trainingsbeteiligung, Einsätze, Wechsel, Minuten und Tore. Spiele, Aufstellungen, Wechsel und Tore laut Spielbericht von fussball.de.</p></div>
    <div class="row"><label class="row note" for="mb-monat">Monat <select class="f" id="mb-monat" style="width:auto">${monate.map(m => `<option value="${m}" ${m === mon ? 'selected' : ''}>${esc(monatName(m))}${frei[m] ? ' ✓' : ''}</option>`).join('')}</select></label>
    <button class="btn ${VS ? '' : 'ghost '}small" data-mbcsv="${mon}">⬇ Excel (CSV)</button><button class="btn ghost small" data-mbdruck="${mon}">PDF / Drucken</button></div></div>
  ${flashBox()}
  <div class="card mb-frei"><div class="row between"><div class="row" style="gap:8px">${badge}</div>
    ${VS ? '' : `<div class="row" style="gap:6px">${x ? `<button class="btn ghost small" data-mbweg="${mon}">Freigabe zurücknehmen</button>` : ''}${x && gleich ? '' : `<button class="btn small" data-mbfrei="${mon}" ${b.spieler.length ? '' : 'disabled'}>${x ? 'Erneut freigeben' : 'Für den Vorstand freigeben'}</button>`}</div>`}</div>
    <p class="note" style="margin:8px 0 0">${erkl}</p>
    ${b.hinweise.length ? `<div class="mb-hinweise"><b>${VS ? 'Hinweise zur Datenlage' : 'Bitte vor der Freigabe prüfen'}</b><ul>${b.hinweise.map(h => `<li>${esc(h)}</li>`).join('')}</ul></div>` : VS ? '' : '<p class="note" style="margin:8px 0 0">Keine Auffälligkeiten in den Daten gefunden.</p>'}
    <p class="note" style="margin:8px 0 0">Anwesenheit: Wer nicht abgesagt hat und nicht abwesend eingetragen ist, zählt als da. Kontrolliert ist ein Training, wenn das Trainerteam dort die Anwesenheit abgehakt hat. Minuten: 90 je Spiel ohne Nachspielzeit, Wechselminute laut fussball.de.</p></div>
  <div class="card">${berichtTabelle(b)}</div>
  <div class="card"><h3>Spiele</h3>${berichtSpiele(b)}</div>`;
}
document.addEventListener('click', ev => { const a = ev.target.closest && ev.target.closest('[data-mbmonat]'); if (a) state.mbMonat = a.dataset.mbmonat; }, true);
document.addEventListener('change', ev => { if (ev.target.id === 'mb-monat') { state.mbMonat = ev.target.value; render(); } });
document.addEventListener('click', ev => {
  const b = ev.target.closest && ev.target.closest('[data-mbcsv],[data-mbdruck]'); if (!b) return;
  const mon = b.dataset.mbcsv || b.dataset.mbdruck, x = (window.MONATSBERICHTE || []).find(y => y.monat === mon);
  const live = monatsBericht(mon), gleich = !!x && berichtKern(x.bericht) === berichtKern(live);
  const bericht = window.VORSTAND && gleich ? x.bericht : live;
  if (b.dataset.mbcsv) berichtLaden(bericht, gleich ? x : null); else berichtDrucken(bericht, gleich ? x : null);
});

function vAnalytics() {""")
rep("const R = {spieler:vSpieler,", "const R = {dossiers:vDossiers,monatsbericht:vMonatsbericht,spieler:vSpieler,")

# Aufgabe: Monatsbericht des Vormonats freigeben (nur Trainerteam)
rep("    const AN = window.APP_NUTZUNG;", """    if (window.MONATSBERICHTE && !window.BETREUER_SEITEN) { const vm = vormonat();
      if (!window.MONATSBERICHTE.some(x => x.monat === vm) && trainings().some(t => t.date.slice(0, 7) === vm))
        add('analytics', 'monatsbericht', `Monatsbericht ${monatName(vm)} für den Vorstand freigeben`, 'Daten prüfen (Anwesenheit, Spielberichte) und freigeben, dann bekommt der Vorstand Bescheid', `href="#monatsbericht" data-mbmonat="${vm}"`); }
    const AN = window.APP_NUTZUNG;""")
rep(".aufg-blink { animation: aufg11 .9s ease-out 2; }", """.aufg-blink { animation: aufg11 .9s ease-out 2; }
.mb-tab th, .mb-tab td { white-space: nowrap; } .mb-tab td.note { white-space: normal; min-width: 140px; }
.mb-hinweise { margin-top: 10px; padding: 10px 12px; border-radius: 8px; border: 1px solid var(--warn); background: color-mix(in srgb, var(--warn) 10%, transparent); }
.mb-hinweise ul { margin: 6px 0 0; padding-left: 18px; display: grid; gap: 4px; }
.dossierliste li { align-items: center; gap: 10px; }
.dlg p { white-space: pre-line; }""")
rep("function aufgaben() {\n", "function aufgaben() {\n  if (window.VORSTAND) return []; // Vorstand: nur lesen, keine Aufgaben\n")
# Teammanager: nur Aufgaben, deren Seite er auch öffnen darf
rep("  return L.filter(x => { const B = ALLE_BEREICHE.find(b => b.k === x.b); return B && bereichTabs(B).length; });\n}",
    "  return L.filter(x => { const B = ALLE_BEREICHE.find(b => b.k === x.b); return B && bereichTabs(B).length && seiteErlaubt(String(x.t).split('|')[0]) && !(window.BETREUER_SEITEN && x.b === 'training'); });\n}")
open(p, 'w').write(s)
