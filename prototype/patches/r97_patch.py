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
rep("!(w === 'nutzung' && window.BETREUER_SEITEN)", "!(w === 'nutzung' && (window.VORSTAND || window.TEAMMANAGER))")
rep("(state.kTab === 'nutzung' && window.BETREUER_SEITEN)", "(state.kTab === 'nutzung' && (window.VORSTAND || window.TEAMMANAGER))")

# Analytics für den Vorstand: keine Gespräche, keine Noten, keine Coaching-Fragen
rep("${ALS_SPIELER ? '' : `<div class=\"card\"><div class=\"row between\"><h3>Gespräche</h3>",
    "${ALS_SPIELER || window.VORSTAND || window.TEAMMANAGER ? '' : `<div class=\"card\"><div class=\"row between\"><h3>Gespräche</h3>")
rep("${ALS_SPIELER ? '' : `<div class=\"card\"><h3>Spielphasen im Verlauf</h3>",
    "${ALS_SPIELER || window.VORSTAND || window.TEAMMANAGER ? '' : `<div class=\"card\"><h3>Spielphasen im Verlauf</h3>")
rep("      ${full?askBox('ana', [", "      ${full && !window.VORSTAND?askBox('ana', [")

# Training mit gelöschter Einheit: Seite nicht abstürzen lassen
rep("const exListOf = e => e.ex || (e.unit ? U(e.unit).ex : []);", "const exListOf = e => e.ex || (e.unit ? (U(e.unit) || {}).ex || [] : []);")
rep("${ALS_SPIELER ? '' : tile('–','Ø Note','noch keine Nachbereitung')}", "${ALS_SPIELER || window.VORSTAND || window.TEAMMANAGER ? '' : tile('–','Ø Note','noch keine Nachbereitung')}")
rep("${th('grade','Ø Note',true)}", "${window.VORSTAND || window.TEAMMANAGER ? '' : th('grade','Ø Note',true)}")
rep("<td class=\"num\">${p.grade!=null?de(p.grade):'–'}</td></tr>`).join('')}", "${window.VORSTAND || window.TEAMMANAGER ? '' : `<td class=\"num\">${p.grade!=null?de(p.grade):'–'}</td>`}</tr>`).join('')}", 0)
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
const isoTag = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const monatsEnde = m => { const d = new Date(m + '-01T12:00:00'); d.setMonth(d.getMonth() + 1); d.setDate(0); return isoTag(d); };
const datumLang = iso => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}`;
const saisonStart = () => `${+TODAY.slice(0, 4) - (+TODAY.slice(5, 7) < 7 ? 1 : 0)}-07-01`;
/** Monate (JJJJ-MM), die der Zeitraum berührt – nur bis heute. */
function monateIn(von, bis) {
  const out = [], ende = (bis < TODAY ? bis : TODAY).slice(0, 7);
  for (let m = von.slice(0, 7); m <= ende; ) { out.push(m); const d = new Date(m + '-15T12:00:00'); d.setMonth(d.getMonth() + 1); m = isoTag(d).slice(0, 7); }
  return out;
}
/** Auswertung für einen Zeitraum (von, bis: JJJJ-MM-TT) aus Kalender, Anwesenheit und Spielberichten. */
/** arten: welche Spiele zählen ({liga, pokal, test}); ohne Angabe alle (so wird je Monat freigegeben). */
function berichtFuer(von, bis, arten) {
  const drin = e => e.date >= von && e.date <= bis && e.date < TODAY;
  const trs = trainings().filter(drin), gs = games().filter(g => drin(g) && gespielt(g) && (!arten || arten[g.kind || 'liga']));
  const zeile = new Map(), wochen = new Map();
  const leer = p => ({ pid: p.id, name: p.name, nr: p.nr || '', pos: p.pos || '', tr: { moeglich: 0, da: 0, ab: 0, gruende: {} }, sp: { kader: 0, start: 0, ein: 0, aus: 0, min: 0, tore: 0 } });
  // Woche (Montag bis Sonntag) eines Termins, mit eigener Zeile je Spieler
  const W = iso => { const mo = mondayOf(iso); if (!wochen.has(mo)) wochen.set(mo, { mo, so: addDays(mo, 6), kw: KW(mo), trainings: [], spiele: [], zeilen: new Map() }); return wochen.get(mo); };
  let wo = null;
  // Gesamtzeile und Wochenzeile gemeinsam hochzählen
  const plus = (p, f) => { if (!zeile.has(p.id)) zeile.set(p.id, leer(p)); f(zeile.get(p.id)); if (wo) { if (!wo.zeilen.has(p.id)) wo.zeilen.set(p.id, leer(p)); f(wo.zeilen.get(p.id)); } };
  const trainingsListe = trs.map(t => {
    wo = W(t.date); wo.trainings.push(t.id);
    const a = attendance(t), erfasst = !!(state.att && state.att[t.id] && Object.keys(state.att[t.id]).length);
    a.yes.forEach(p => plus(p, z => { z.tr.moeglich++; z.tr.da++; }));
    a.no.forEach(([p, why]) => { const k = grundKat(why); plus(p, z => { z.tr.moeglich++; z.tr.ab++; z.tr.gruende[k] = (z.tr.gruende[k] || 0) + 1; }); });
    return { id: t.id, date: t.date, time: t.time, da: a.yes.length, ab: a.no.length, erfasst };
  });
  // Wer im Spielbericht von fussball.de steht, zählt – auch ohne passenden Kaderspieler (eigene Zeile mit dem Namen laut Spielbericht)
  const fremd = new Map();
  const fd = n => { if (!n) return null; const p = findPlayer(n); if (p) return p; const k = String(n).trim(); if (!fremd.has(k)) fremd.set(k, { id: 'fd:' + k, name: k }); return fremd.get(k); };
  const spieleListe = gs.map(g => {
    wo = W(g.date);
    const lu = REAL.lineups[g.id], tl = (REAL.timeline[g.id] || []).filter(x => x.own);
    const wechsel = [];
    if (lu) { const outs = Object.fromEntries((lu.subs || []).map(x => [x.out, x.min]));
      lu.xi.forEach(n => { const p = fd(n); if (!p) return; const m = Math.min(90, outs[n] ?? 90), raus = outs[n] != null; plus(p, z => { z.sp.kader++; z.sp.start++; z.sp.min += m; if (raus) z.sp.aus++; }); });
      lu.bench.forEach(n => { const p = fd(n); if (p) plus(p, z => { z.sp.kader++; }); });
      (lu.subs || []).forEach(x => { const p = fd(x.inn); if (p) { const m = Math.max(0, 90 - Math.min(90, x.min)); plus(p, z => { z.sp.ein++; z.sp.min += m; }); }
        const pi = findPlayer(x.inn), po = findPlayer(x.out); wechsel.push(`${x.min}′ ${pi ? pi.name : x.inn} für ${po ? po.name : x.out}`); }); }
    const tore = tl.map(x => { const p = findPlayer(x.who) || fremd.get(String(x.who || '').trim()); if (p) plus(p, z => { z.sp.tore++; }); return `${x.min}′ ${p ? p.name : (x.who || '?')}`; });
    const sp = { id: g.id, date: g.date, titel: gameTitle(g), comp: g.comp || '', kind: g.kind || '', res: g.res || '', aufstellung: !!lu, tore, wechsel };
    wo.spiele.push(sp);
    return sp;
  });
  wo = null;
  const quote = z => ({ ...z, quote: z.tr.moeglich ? Math.round(z.tr.da / z.tr.moeglich * 100) : null });
  const nachName = (a, b) => a.name.localeCompare(b.name);
  const wochenListe = [...wochen.values()].sort((a, b) => a.mo.localeCompare(b.mo))
    .map(w => ({ mo: w.mo, so: w.so, kw: w.kw, trainings: w.trainings.length, spiele: w.spiele, spieler: [...w.zeilen.values()].filter(z => z.tr.moeglich || z.sp.kader || z.sp.tore).map(quote).sort(nachName) }));
  const spieler = [...zeile.values()].filter(z => z.tr.moeglich || z.sp.kader || z.sp.tore).map(quote).sort(nachName);
  const hinweise = [];
  const nichtErfasst = trainingsListe.filter(t => !t.erfasst);
  if (nichtErfasst.length) hinweise.push(`${nichtErfasst.length} von ${trainingsListe.length} Trainings ohne kontrollierte Anwesenheit (${nichtErfasst.map(t => fmt(t.date)).join(', ')}): Dort zählt, wer nicht abgesagt hat, als anwesend.`);
  const ohneAuf = spieleListe.filter(g => !g.aufstellung);
  if (ohneAuf.length) hinweise.push(`${ohneAuf.length} Spiel${ohneAuf.length > 1 ? 'e' : ''} ohne Aufstellung im Spielbericht (${ohneAuf.map(g => fmt(g.date) + ' ' + g.titel).join(', ')}): Einsätze und Minuten fehlen dort.`);
  const ganzerMonat = von.slice(8) === '01' && bis === monatsEnde(von.slice(0, 7));
  return { von, bis, ...(ganzerMonat ? { monat: von.slice(0, 7) } : {}), titel: ganzerMonat ? monatName(von.slice(0, 7)) : `${datumLang(von)} – ${datumLang(bis)}`,
    mannschaft: `${REAL.team.name || 'TSG'} · ${REAL.team.short || ''}`, erstellt: new Date().toISOString(), trainings: trainingsListe, spiele: spieleListe, spieler, wochen: wochenListe, hinweise };
}
/** Bericht für einen Monat (JJJJ-MM): das ist, was das Trainerteam freigibt. */
const monatsBericht = mon => berichtFuer(mon + '-01', monatsEnde(mon));
window.monatsBericht = monatsBericht;
const berichtKern = b => JSON.stringify([b.trainings, b.spiele, b.spieler.map(z => ({ ...z, tr: { ...z.tr, gruende: null } }))]);
/** Freigabestand je Monat im Zeitraum: frei (freigegeben, unverändert), geaendert, offen. Monate ohne Training und Spiel zählen nicht. */
function freigabeStand(von, bis) {
  const liste = window.MONATSBERICHTE || [], frei = Object.fromEntries(liste.map(x => [x.monat, x]));
  return monateIn(von, bis).map(m => { const b = monatsBericht(m); if (!b.trainings.length && !b.spiele.length) return null;
    const x = frei[m]; return { monat: m, x, bericht: b, status: !x ? 'offen' : berichtKern(x.bericht) === berichtKern(b) ? 'frei' : 'geaendert' }; }).filter(Boolean);
}
const freigabeText = st => st.length && st.every(y => y.status === 'frei')
  ? `Vom Trainerteam freigegeben (${st.map(y => `${monatName(y.monat)} am ${new Date(y.x.am).toLocaleDateString('de-DE')}`).join(', ')})`
  : `Achtung: Der Zeitraum umfasst Daten, die noch nicht vom Trainerteam freigegeben sind${st.some(y => y.status !== 'frei') ? ` (${st.filter(y => y.status !== 'frei').map(y => monatName(y.monat) + (y.status === 'geaendert' ? ', seit der Freigabe geändert' : '')).join('; ')})` : ''}. Stand ${new Date().toLocaleDateString('de-DE')}.`;
const BT_KOPF = '<tr><th>Spieler</th><th class="num" title="Trainings, bei denen er im Kader war">Trainings</th><th class="num">da</th><th class="num">abgesagt</th><th class="num">Quote</th><th>Gründe der Absagen</th><th class="num" title="Im Spielberichtsbogen">Kader</th><th class="num">Startelf</th><th class="num">ein&shy;gewechselt</th><th class="num">aus&shy;gewechselt</th><th class="num">Minuten</th><th class="num">Tore</th></tr>';
const btZeile = (z, ohneSpiel) => `<tr><td><b>${esc(z.name)}</b></td><td class="num">${z.tr.moeglich}</td><td class="num">${z.tr.da}</td><td class="num">${z.tr.ab}</td>
    <td class="num"><b>${z.quote == null ? '–' : z.quote + ' %'}</b></td><td class="note">${GRUND_KATS.filter(k => z.tr.gruende[k]).map(k => `${k} ${z.tr.gruende[k]}`).join(', ') || ''}</td>
    ${ohneSpiel ? '<td class="num note" colspan="6">kein Spiel</td>' : `<td class="num">${z.sp.kader ? '✓' + (z.sp.kader > 1 ? ' ' + z.sp.kader : '') : '–'}</td><td class="num">${z.sp.start || '–'}</td><td class="num">${z.sp.ein || '–'}</td><td class="num">${z.sp.aus || '–'}</td><td class="num">${z.sp.min || '–'}</td><td class="num">${z.sp.tore || ''}</td>`}</tr>`;
function berichtWochen(b) {
  if (!b.wochen.length) return '<div class="card"><p class="note" style="margin:0">Keine Trainings und Spiele in diesem Zeitraum.</p></div>';
  return b.wochen.map(w => `<div class="card mb-woche"><div class="row between"><h3>KW ${w.kw} <span class="note">· ${wochentag(w.mo)} ${fmt(w.mo)} – ${wochentag(w.so)} ${datumLang(w.so)}</span></h3>
      <span class="note">${w.trainings} Training${w.trainings === 1 ? '' : 's'}</span></div>
    <p class="mb-wspiel">${w.spiele.length ? w.spiele.map(g => `⚽ <b>${wochentag(g.date)} ${fmt(g.date)} ${esc(g.titel)}</b> ${esc(g.res)} <span class="note">· ${esc(g.comp)}</span>`).join('<br>') : '<span class="note">Kein Spiel in dieser Woche.</span>'}</p>
    <div class="scroll"><table class="mb-tab"><thead>${BT_KOPF}</thead><tbody>${w.spieler.map(z => btZeile(z, !w.spiele.length)).join('')}</tbody></table></div></div>`).join('');
}
function berichtTabelle(b) {
  const th = '<tr><th>Spieler</th><th class="num" title="Trainings, bei denen er im Kader war">Trainings</th><th class="num">da</th><th class="num">abgesagt</th><th class="num">Quote</th><th>Gründe der Absagen</th><th class="num" title="Im Spielberichtsbogen">Kader</th><th class="num">Startelf</th><th class="num">ein&shy;gewechselt</th><th class="num">aus&shy;gewechselt</th><th class="num">Minuten</th><th class="num">Tore</th></tr>';
  const rows = b.spieler.map(z => `<tr><td><b>${esc(z.name)}</b></td><td class="num">${z.tr.moeglich}</td><td class="num">${z.tr.da}</td><td class="num">${z.tr.ab}</td>
    <td class="num"><b>${z.quote == null ? '–' : z.quote + ' %'}</b></td><td class="note">${GRUND_KATS.filter(k => z.tr.gruende[k]).map(k => `${k} ${z.tr.gruende[k]}`).join(', ') || ''}</td>
    <td class="num">${z.sp.kader}</td><td class="num">${z.sp.start}</td><td class="num">${z.sp.ein}</td><td class="num">${z.sp.aus}</td><td class="num">${z.sp.min}</td><td class="num">${z.sp.tore || ''}</td></tr>`).join('');
  void th;
  return `<div class="scroll"><table class="mb-tab"><thead>${th}</thead><tbody>${rows || '<tr><td colspan="12" class="note">Keine Daten in diesem Zeitraum.</td></tr>'}</tbody></table></div>`;
}
function berichtSpiele(b) {
  if (!b.spiele.length) return '<p class="note" style="margin:0">Keine Spiele in diesem Zeitraum.</p>';
  return `<ul class="list mb-spiele">${b.spiele.map(g => `<li><span><span class="note">${fmt(g.date)} · ${esc(g.comp)}</span><br><b>${esc(g.titel)}</b> ${esc(g.res)}${g.tore.length ? `<br><span class="note">⚽ ${esc(g.tore.join(', '))}</span>` : ''}${g.wechsel.length ? `<br><span class="note">🔁 ${esc(g.wechsel.join(', '))}</span>` : ''}${g.aufstellung || window.VORSTAND ? '' : '<br><span class="note" style="color:var(--warn)">Aufstellung fehlt im Spielbericht</span>'}</span></li>`).join('')}</ul>`;
}
function berichtCsv(b, stand, woche) {
  const q = v => { const t = String(v ?? ''); return /[;"\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
  const L = [[`Auswertung ${b.titel}`], [b.mannschaft], [stand], [], ['Spieler', 'Trainings', 'anwesend', 'abgesagt', 'Quote %', ...GRUND_KATS.map(k => `Absage ${k}`), 'im Kader', 'Startelf', 'eingewechselt', 'ausgewechselt', 'Minuten', 'Tore']];
  const zahlen = z => [z.tr.moeglich, z.tr.da, z.tr.ab, z.quote ?? '', ...GRUND_KATS.map(k => z.tr.gruende[k] || 0), z.sp.kader, z.sp.start, z.sp.ein, z.sp.aus, z.sp.min, z.sp.tore];
  if (woche) { L[L.length - 1] = ['KW', 'von', 'bis', 'Spiel', ...L[L.length - 1]];
    b.wochen.forEach(w => { const sp = w.spiele.map(g => `${fmt(g.date)} ${g.titel} ${g.res}`.trim()).join(' / ') || 'kein Spiel';
      w.spieler.forEach(z => L.push([w.kw, datumLang(w.mo), datumLang(w.so), sp, z.name, ...zahlen(z)])); }); }
  else b.spieler.forEach(z => L.push([z.name, ...zahlen(z)]));
  L.push([], ['Quelle: Spiele, Aufstellungen, Wechsel, Tore und Minuten laut Spielbericht fussball.de; Training laut 11Plan']);
  L.push([], ['Spiele'], ['Datum', 'Wettbewerb', 'Spiel', 'Ergebnis', 'Tore', 'Wechsel']);
  b.spiele.forEach(g => L.push([fmt(g.date), g.comp, g.titel, g.res, g.tore.join(', '), g.wechsel.join(', ')]));
  L.push([], ['Trainings'], ['Datum', 'Uhrzeit', 'anwesend', 'abgesagt', 'Anwesenheit kontrolliert']);
  b.trainings.forEach(t => L.push([fmt(t.date), t.time, t.da, t.ab, t.erfasst ? 'ja' : 'nein']));
  return '\ufeff' + L.map(r => r.map(q).join(';')).join('\r\n');
}
function berichtLaden(b, stand, woche) {
  const url = URL.createObjectURL(new Blob([berichtCsv(b, stand, woche)], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a'); a.href = url; a.download = `11Plan-Auswertung-${b.monat || b.von + '_' + b.bis}${woche ? '-Wochen' : ''}.csv`; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
function berichtDrucken(b, stand, woche) {
  const w = window.open('', '_blank'); if (!w) return;
  w.document.write(`<!doctype html><html lang="de"><head><meta charset="utf-8"><title>Auswertung ${esc(b.titel)}</title><style>
    body{font:12px/1.4 system-ui,sans-serif;color:#111;margin:24px} h1{font-size:20px;margin:0} h2{font-size:15px;margin:18px 0 6px} .note{color:#555}
    table{border-collapse:collapse;width:100%} th,td{border-bottom:1px solid #ccc;padding:3px 5px;text-align:left} th{background:#eee} .num{text-align:right}
    ul{padding-left:16px} li{margin:4px 0} h3{font-size:14px;margin:16px 0 2px;break-after:avoid} table{break-inside:auto} @page{size:A4 landscape;margin:12mm}</style></head><body>
    <h1>Auswertung ${esc(b.titel)}</h1><p class="note">${esc(b.mannschaft)} · ${esc(stand)}</p>
    ${woche ? berichtWochen(b).replace(/<div class="scroll">|<div class="card mb-woche">|<\/div>/g, '').replace(/<div class="row between">/g, '') : `<h2>Spieler</h2>${berichtTabelle(b).replace(/<div class="scroll">|<\/div>$/g, '')}`}
    <h2>Spiele</h2>${berichtSpiele(b)}
    <p class="note">Quelle: Spiele, Aufstellungen, Wechsel, Tore und Minuten laut Spielbericht fussball.de (90 Minuten je Spiel ohne Nachspielzeit); Training laut 11Plan.</p>
    <script>setTimeout(function(){window.print()},300)<\/script></body></html>`);
  w.document.close();
}
const mbZeitraum = () => { let von = state.mbVon || vormonat() + '-01', bis = state.mbBis || monatsEnde(vormonat()); if (bis < von) [von, bis] = [bis, von]; return [von, bis]; };
function vMonatsbericht() {
  const VS = !!window.VORSTAND, liste = window.MONATSBERICHTE, [von, bis] = mbZeitraum(), b = berichtFuer(von, bis, state.comp), st = liste ? freigabeStand(von, bis) : [];
  const sicht = state.mbSicht === 'woche' ? 'woche' : 'kader';
  const vm = vormonat(), dm = TODAY.slice(0, 7), ss = saisonStart();
  const voreinst = [['Vormonat', vm + '-01', monatsEnde(vm)], ['Dieser Monat', dm + '-01', monatsEnde(dm)], ['Saison', ss, TODAY]];
  const monate = []; { const d = new Date(TODAY.slice(0, 8) + '01T12:00:00'); for (let i = 0; i < 12; i++) { monate.push(isoTag(d).slice(0, 7)); d.setMonth(d.getMonth() - 1); } }
  const istMonat = b.monat || '';
  const alleFrei = st.length && st.every(y => y.status === 'frei');
  const status = !liste ? '<span class="pill grey">Freigaben werden geladen …</span>'
    : !st.length ? '<span class="note">Im Zeitraum gibt es keine Trainings und Spiele.</span>'
    : alleFrei ? `<div class="mb-ok"><span class="pill ok mb-badge">Vom Trainerteam freigegeben</span> <span class="note">${st.map(y => `${esc(monatName(y.monat))} am ${new Date(y.x.am).toLocaleDateString('de-DE')}${y.x.von ? ' von ' + esc(y.x.von) : ''}`).join(' · ')}</span></div>`
    : `<div class="mb-hinweise mb-badge"><b>Achtung: Der Zeitraum umfasst Daten, die noch nicht vom Trainerteam freigegeben sind.</b><ul>${st.filter(y => y.status !== 'frei').map(y => `<li>${esc(monatName(y.monat))}: ${y.status === 'offen' ? 'noch nicht freigegeben' : 'seit der Freigabe geändert'}</li>`).join('')}</ul></div>`;
  const freigabe = VS || !liste ? '' : `<div class="card mb-frei"><h3>Freigabe für den Vorstand (je Monat)</h3>
    <p class="note" style="margin:0 0 8px">Der Vorstand kann jeden Zeitraum auswerten. Enthält er Monate, die ihr noch nicht freigegeben habt, sieht er den Hinweis „Achtung: Der Zeitraum umfasst Daten, die noch nicht vom Trainerteam freigegeben sind“. Mit der Freigabe bestätigt ihr, dass der Monat vollständig und korrekt erfasst ist; der Vorstand bekommt dann eine Benachrichtigung.</p>
    ${st.length ? `<ul class="list mb-monate">${st.map(y => `<li><span><b>${esc(monatName(y.monat))}</b> <span class="pill ${y.status === 'frei' ? 'ok' : y.status === 'geaendert' ? 'warn' : 'grey'}">${y.status === 'frei' ? 'freigegeben' : y.status === 'geaendert' ? 'seit der Freigabe geändert' : 'noch nicht freigegeben'}</span>${y.x ? ` <span class="note">am ${new Date(y.x.am).toLocaleDateString('de-DE')}${y.x.von ? ' von ' + esc(y.x.von) : ''}</span>` : ''}
        ${y.bericht.hinweise.length && y.status !== 'frei' ? `<br><span class="note" style="color:var(--warn)">Bitte prüfen: ${esc(y.bericht.hinweise.join(' '))}</span>` : ''}</span>
        <span class="row" style="gap:6px;flex-wrap:nowrap">${y.x ? `<button class="btn ghost small" data-mbweg="${y.monat}">Zurücknehmen</button>` : ''}${y.status === 'frei' ? '' : `<button class="btn small" data-mbfrei="${y.monat}">${y.x ? 'Erneut freigeben' : 'Freigeben'}</button>`}</span></li>`).join('')}</ul>` : '<p class="note" style="margin:0">Im Zeitraum gibt es keine Trainings und Spiele.</p>'}</div>`;
  return `${demo}<div class="head"><div><h1>${b.monat ? 'Monatsbericht' : 'Auswertung'} ${esc(b.titel)}</h1><p>Trainingsbeteiligung, Einsätze, Wechsel, Minuten und Tore. Spiele, Aufstellungen, Wechsel und Tore laut Spielbericht von fussball.de.</p></div></div>
  ${flashBox()}
  <div class="card mb-zeitraum"><div class="row" style="gap:10px;align-items:end">
    <label class="fl" for="mb-von">Von<input type="date" class="f" id="mb-von" value="${von}"></label>
    <label class="fl" for="mb-bis">Bis<input type="date" class="f" id="mb-bis" value="${bis}"></label>
    <label class="fl" for="mb-monat">Monat<select class="f" id="mb-monat" style="width:auto"><option value="">–</option>${monate.map(m => `<option value="${m}" ${m === istMonat ? 'selected' : ''}>${esc(monatName(m))}${(liste || []).some(x => x.monat === m) ? ' ✓' : ''}</option>`).join('')}</select></label>
    <span class="seg">${voreinst.map(([l, a, z]) => `<button data-mbpreset="${a}|${z}" class="${a === von && z === bis ? 'on' : ''}">${l}</button>`).join('')}</span>
    <span class="row mb-export" style="gap:6px;margin-left:auto"><button class="btn ${VS ? '' : 'ghost '}small" data-mbcsv="1" title="Exportiert die gewählte Sicht">⬇ Excel (CSV) · ${sicht === 'woche' ? 'Wochensicht' : 'Kadersicht'}</button><button class="btn ghost small" data-mbdruck="1" title="Druckt die gewählte Sicht">PDF / Drucken</button></span></div>
    <div class="row" style="gap:14px;margin-top:10px;align-items:center">${compBox()}<span class="seg mb-sicht"><button data-mbsicht="kader" class="${sicht === 'kader' ? 'on' : ''}">Kadersicht</button><button data-mbsicht="woche" class="${sicht === 'woche' ? 'on' : ''}">Wochensicht</button></span></div>
    <div class="mb-kurz">${!liste || !st.length ? '' : alleFrei ? '<span class="pill ok">Zeitraum vom Trainerteam freigegeben</span>' : '<span class="pill warn">Achtung: enthält noch nicht freigegebene Daten</span>'} <span class="note">${esc(b.titel)} · ${sicht === 'woche' ? `${b.wochen.length} Woche${b.wochen.length === 1 ? '' : 'n'}` : `${b.spieler.length} Spieler`} · ${b.spiele.length} Spiel${b.spiele.length === 1 ? '' : 'e'}</span></div></div>
  <div class="mb-status">${status}</div>
  ${freigabe}
  ${sicht === 'woche' ? berichtWochen(b) : `<div class="card">${berichtTabelle(b)}</div>
  <div class="card"><h3>Spiele</h3>${berichtSpiele(b)}</div>`}
  <p class="note">Wochen von Montag bis Sonntag. Anwesenheit: Wer nicht abgesagt hat und nicht abwesend eingetragen ist, zählt als da. Minuten: 90 je Spiel ohne Nachspielzeit, Wechselminute laut fussball.de.</p>`;
}
const mbMonatSetzen = m => { state.mbVon = m + '-01'; state.mbBis = monatsEnde(m); };
document.addEventListener('click', ev => { const a = ev.target.closest && ev.target.closest('[data-mbmonat]'); if (a) mbMonatSetzen(a.dataset.mbmonat); }, true);
document.addEventListener('click', ev => { const a = ev.target.closest && ev.target.closest('[data-mbsicht]'); if (a) { state.mbSicht = a.dataset.mbsicht; render(); } });
document.addEventListener('click', ev => { const a = ev.target.closest && ev.target.closest('[data-mbpreset]'); if (!a) return; [state.mbVon, state.mbBis] = a.dataset.mbpreset.split('|'); render(); });
document.addEventListener('change', ev => {
  const id = ev.target.id;
  if (id === 'mb-monat' && ev.target.value) { mbMonatSetzen(ev.target.value); render(); }
  else if ((id === 'mb-von' || id === 'mb-bis') && /^\d{4}-\d\d-\d\d$/.test(ev.target.value)) { const [v, z] = mbZeitraum(); state.mbVon = v; state.mbBis = z; state[id === 'mb-von' ? 'mbVon' : 'mbBis'] = ev.target.value; render(); }
});
document.addEventListener('click', ev => {
  const k = ev.target.closest && ev.target.closest('[data-mbcsv],[data-mbdruck]'); if (!k) return;
  const [von, bis] = mbZeitraum(), b = berichtFuer(von, bis, state.comp), stand = freigabeText(freigabeStand(von, bis)), woche = state.mbSicht === 'woche';
  if (k.dataset.mbcsv) berichtLaden(b, stand, woche); else berichtDrucken(b, stand, woche);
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
rep('title="${b.l}" ${B && B.k===b.k?\'aria-current="page"\':\'\'}><span class="nb-i">${b.i}${zahl11(A.filter(x => x.b === b.k), \'offene Aufgaben\')}</span><span class="nbl">${b.l}</span>',
    'title="${bLabel(b)}" ${B && B.k===b.k?\'aria-current="page"\':\'\'}><span class="nb-i">${b.i}${zahl11(A.filter(x => x.b === b.k), \'offene Aufgaben\')}</span><span class="nbl">${bLabel(b)}</span>')
rep("function nav(cur) {", "/** Anzeigename eines Bereichs (Vorstand: „Dashboard“ enthält nur den Kalender und heißt deshalb so). */\nconst bLabel = b => window.VORSTAND && b.k === 'woche' ? 'Kalender' : b.l;\nfunction nav(cur) {")
rep(".dlg p { white-space: pre-line; }", ".dlg p { white-space: pre-line; }\n.mb-zeitraum .fl { display: grid; gap: 4px; font-size: 13px; color: var(--muted); } .mb-zeitraum input[type=date] { width: auto; }\n.mb-monate li { align-items: center; gap: 10px; }\n.mb-zeitraum .compbox { margin: 0; }\n@media (min-width: 901px) { .mb-zeitraum { position: sticky; top: var(--kzh, 0px); z-index: 25; box-shadow: 0 6px 14px -10px rgba(0,0,0,.6); } }\n.mb-status { margin: 0 0 14px; } .mb-status:empty { display: none; } .mb-kurz { margin-top: 10px; display: flex; gap: 8px; align-items: center; flex-wrap: wrap; } .mb-woche h3 { margin: 0; } .mb-wspiel { margin: 6px 0 10px; }")

# ---- Mitfahrten (Trainer und Teammanager): je Auswärtsspiel Fahrer, Plätze, Suchende zuteilen, erinnern ----
# Daten wie in der Spieler-App: state.rides[gid] = { fahrer: [{ pid, plaetze, ab, mit: [] }], suche: [pid], selbst: [pid], erinnert }
# Aufruf über den Knopf „Mitfahrten“ in der Spielkarte (Spiele › Spieltag); state.mfGame wählt das Spiel.
rep("auch:['spiel-vorbereitung','spiel-dossier','spiel-aufstellung']", "auch:['spiel-vorbereitung','spiel-dossier','spiel-aufstellung','mitfahrten']")
rep("const R = {dossiers:vDossiers,", "const R = {mitfahrten:vMitfahrten,dossiers:vDossiers,")
rep("""<a class="btn ghost small" href="#spiel-aufstellung" data-setgame="${g.id}">Aufstellung</a>${availPill(g.date,'gm')}`}""",
    """<a class="btn ghost small" href="#spiel-aufstellung" data-setgame="${g.id}">Aufstellung</a>${g.home ? '' : mfKnopf(g)}${availPill(g.date,'gm')}`}""")
rep("    // Training: ab einem Tag vorher, solange keine Einheit geplant ist",
r"""    // Spiele: Mitfahrten – in der Woche vor einem Auswärtsspiel, solange jemand eine Mitfahrt sucht
    mfSpiele().filter(g => addDays(g.date, -7) <= TODAY).forEach(g => { const n = mfStand(g).suche.length;
      if (n) add('spiele', 'mitfahrten', `${n} ${n === 1 ? 'Spieler sucht' : 'Spieler suchen'} noch eine Mitfahrt`, `bei ${esc(g.opp)}, ${WD[dt(g.date).getDay()]} ${fmt(g.date)} · einem Fahrer zuteilen`, `href="#mitfahrten" data-mfgame="${g.id}"`); });
    // Training: ab einem Tag vorher, solange keine Einheit geplant ist""")
rep("function vSpielersicht() {", r"""// ---- Mitfahrten für Trainer und Teammanager ----
const mfSpiele = () => games().filter(g => !g.home && !gespielt(g) && g.date >= TODAY);
const mfName = pid => (P(pid) || {}).name || 'Unbekannt';
const mfWann = g => `${WD[dt(g.date).getDay()]} ${fmt(g.date)}`;
/** Wer für das Spiel eine Fahrt braucht: der Spieltagskader, solange keiner steht alle, die nicht abgesagt haben. */
function mfBenoetigt(g) {
  const sq = state.squad && state.squad[g.id] instanceof Set && state.squad[g.id].size ? state.squad[g.id] : null;
  return sq ? players.filter(p => sq.has(p.id)) : attendance(g).yes;
}
function mfStand(g) {
  const F = fahrten(g.id); F.selbst = Array.isArray(F.selbst) ? F.selbst : [];
  const mit = new Set(F.fahrer.flatMap(f => f.mit)), fahrer = new Set(F.fahrer.map(f => f.pid));
  const suche = F.suche.filter(pid => !mit.has(pid) && !fahrer.has(pid));
  const selbst = F.selbst.filter(pid => !mit.has(pid) && !fahrer.has(pid) && !suche.includes(pid));
  const offen = mfBenoetigt(g).filter(p => !fahrer.has(p.id) && !mit.has(p.id) && !suche.includes(p.id) && !selbst.includes(p.id));
  const frei = F.fahrer.reduce((a, f) => a + Math.max(0, f.plaetze - f.mit.length), 0);
  return { F, suche, selbst, offen, frei };
}
function mfKnopf(g) {
  const { F, suche, offen } = mfStand(g), n = suche.length;
  return `<a class="btn ghost small" href="#mitfahrten" data-mfgame="${g.id}">🚗 Mitfahrten${n ? ` · ${n} ${n === 1 ? 'sucht' : 'suchen'}` : F.fahrer.length ? ` · ${F.fahrer.length} Fahrer` : ''}</a>`;
}
/** Nachricht in der Spieler-App (und per Push), wie „Nachricht an Spieler“. */
function mfNachricht(pids, text) {
  state.notices = Array.isArray(state.notices) ? state.notices : [];
  pids.forEach(pid => state.notices.push({ id: 'n' + Date.now() + Math.random().toString(36).slice(2, 6), to: pid, text: esc(text), at: new Date().toISOString() }));
}
function vMitfahrten() {
  const liste = mfSpiele();
  const g = liste.find(x => x.id === state.mfGame) || liste[0];
  const kopf = `${demo}<div class="crumb"><a href="#spieltag">Spieltag</a> › Mitfahrten</div>
    <div class="head"><div><h1>Mitfahrten</h1><p>Fahrgemeinschaften zu den Auswärtsspielen. Die Spieler tragen sich in ihrer App ein. Hier seht ihr alles und könnt Fahrer und Mitfahrer eintragen. Wer zugeteilt wird, bekommt eine Nachricht in der App.</p></div></div>`;
  if (!g) return kopf + '<div class="card"><p class="note" style="margin:0">Gerade steht kein Auswärtsspiel an.</p></div>';
  const { F, suche, selbst, offen, frei } = mfStand(g);
  const rg = REAL.games.find(x => x.id === g.id) || {};
  const ziel = (rg.venue && rg.address && rg.venue.includes(rg.address) ? rg.venue : [rg.venue, rg.address].filter(Boolean).join(', ')) || g.place || '';
  const tp = String(state.texts['treffpunkt-' + g.id] || '').trim();
  const kandidaten = [...suche.map(pid => [pid, 'sucht']), ...offen.map(p => [p.id, 'noch offen'])];
  const opt = l => l.map(([pid, w]) => `<option value="${pid}">${esc(mfName(pid))} (${w})</option>`).join('');
  const wahl = liste.length > 1 ? `<div class="seg mf-spiele">${liste.slice(0, 6).map(x => `<button data-mfgame="${x.id}" class="${x.id === g.id ? 'on' : ''}">${mfWann(x)} · ${esc(x.opp)}</button>`).join('')}</div>` : '';
  const fahrerHtml = F.fahrer.map(f => { const voll = f.mit.length >= f.plaetze;
    return `<div class="mf-fahrer"><div class="row between"><b>🚗 ${esc(mfName(f.pid))}</b>
        <label class="note row" style="gap:4px">Plätze <select class="f" data-mfplaetze="${g.id}|${f.pid}" style="width:auto">${[1,2,3,4,5,6,7,8].map(n => `<option ${n === f.plaetze ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>
      <input class="f" data-mfab="${g.id}|${f.pid}" value="${esc(f.ab || '')}" placeholder="Abfahrt, z. B. 12:30 am Sportplatz" aria-label="Abfahrt bei ${esc(mfName(f.pid))}">
      ${f.mit.map(pid => `<div class="row between mf-mit"><span>✓ ${esc(mfName(pid))}</span><button class="ib" data-mfmitweg="${g.id}|${f.pid}|${pid}" title="Austragen" aria-label="${esc(mfName(pid))} austragen">${ICON.x}</button></div>`).join('') || '<span class="note">Noch niemand dabei.</span>'}
      ${voll ? '<span class="note">Auto voll.</span>' : kandidaten.length ? `<div class="row mf-zu"><select class="f" id="mfzu-${g.id}-${f.pid}" aria-label="Mitfahrer für ${esc(mfName(f.pid))}">${opt(kandidaten)}</select><button class="btn small" data-mfzu="${g.id}|${f.pid}">Mitnehmen</button></div>` : `<span class="note">${f.plaetze - f.mit.length} ${f.plaetze - f.mit.length === 1 ? 'Platz' : 'Plätze'} frei.</span>`}
      <button class="btn ghost small" data-mffahrerweg="${g.id}|${f.pid}" style="justify-self:start">Als Fahrer austragen</button></div>`; }).join('');
  const zeile = (titel, l, attr) => l.length ? `<div class="mf-gruppe"><b>${titel} (${l.length})</b>${l.map(pid => `<div class="row between mf-mit"><span>${esc(mfName(pid))}</span><button class="ib" data-${attr}="${g.id}|${pid}" title="Austragen" aria-label="${esc(mfName(pid))} austragen">${ICON.x}</button></div>`).join('')}</div>` : '';
  const alle = [...new Set([...offen.map(p => p.id), ...suche, ...selbst])];
  return kopf + wahl + `<div class="card mf-karte">
    <span class="note">${esc(g.comp || '')}</span><h3 style="margin:2px 0">${gameTitleH(g)}</h3><span class="note">${mfWann(g)} · Anstoß ${g.time}</span>
    <div class="mf-route"><span>🕑 <b>Treffpunkt:</b> ${tp ? esc(tp) : '<span class="note">noch offen</span>'}</span>${ziel ? `<span>📍 <b>Ziel:</b> ${esc(ziel)} <a href="https://www.openstreetmap.org/search?query=${encodeURIComponent(ziel)}" target="_blank" rel="noopener">Karte ›</a></span>` : ''}</div>
    <div class="mf-zahlen"><span class="pill">${F.fahrer.length} Fahrer</span><span class="pill ${frei ? 'ok' : ''}">${frei} ${frei === 1 ? 'Platz' : 'Plätze'} frei</span><span class="pill ${suche.length ? 'warn' : ''}">${suche.length} ${suche.length === 1 ? 'sucht' : 'suchen'}</span><span class="pill grey">${offen.length} noch nicht eingetragen</span></div>
    ${suche.length > frei ? `<p class="note warn-text" style="margin:0">Es fehlen ${suche.length - frei} ${suche.length - frei === 1 ? 'Platz' : 'Plätze'}.</p>` : ''}
    <div class="mf-raster">${fahrerHtml || '<p class="note" style="margin:0">Noch kein Fahrer eingetragen.</p>'}</div>
    ${zeile('🙋 Sucht eine Mitfahrt', suche, 'mfsucheweg')}${zeile('Kommt selbst hin', selbst, 'mfselbstweg')}
    ${offen.length ? `<div class="mf-gruppe"><b>Noch nicht eingetragen (${offen.length})</b><span class="note">${offen.map(p => esc(p.name)).join(', ')}</span>
      <div class="row"><button class="btn ghost small" data-mferinnern="${g.id}">🔔 ${offen.length === 1 ? 'Ihn' : 'Alle ' + offen.length} erinnern</button>${F.erinnert ? `<span class="note">zuletzt erinnert am ${fmt(F.erinnert)}</span>` : ''}</div></div>` : ''}
    ${alle.length ? `<div class="mf-gruppe mf-neu"><b>Spieler eintragen</b><div class="row"><select class="f" id="mfwer-${g.id}" aria-label="Spieler">${alle.map(pid => `<option value="${pid}">${esc(mfName(pid))}</option>`).join('')}</select>
      <select class="f" id="mfpl-${g.id}" style="width:auto" aria-label="Freie Plätze">${[1,2,3,4,5,6].map(n => `<option value="${n}" ${n === 3 ? 'selected' : ''}>${n} ${n === 1 ? 'Platz' : 'Plätze'}</option>`).join('')}</select></div>
      <div class="row"><button class="btn small" data-mfneu="${g.id}|fahrer">Fährt (bietet Plätze)</button><button class="btn ghost small" data-mfneu="${g.id}|suche">Sucht Mitfahrt</button><button class="btn ghost small" data-mfneu="${g.id}|selbst">Kommt selbst hin</button></div></div>` : ''}
  </div>`;
}
document.addEventListener('click', async ev => {
  const b = ev.target.closest && ev.target.closest('[data-mfgame],[data-mfzu],[data-mfmitweg],[data-mffahrerweg],[data-mfsucheweg],[data-mfselbstweg],[data-mfneu],[data-mferinnern]'); if (!b) return;
  const d = b.dataset;
  if (d.mfgame) { state.mfGame = d.mfgame; if (b.tagName === 'BUTTON') render(); return; }
  const [gid, x, y] = (d.mfzu || d.mfmitweg || d.mffahrerweg || d.mfsucheweg || d.mfselbstweg || d.mfneu || d.mferinnern).split('|');
  const g = EV(gid); if (!g) return;
  const F = fahrten(gid); F.selbst = Array.isArray(F.selbst) ? F.selbst : [];
  const ohne = pid => { F.suche = F.suche.filter(q => q !== pid); F.selbst = F.selbst.filter(q => q !== pid); F.fahrer.forEach(f => { f.mit = f.mit.filter(q => q !== pid); }); };
  const spiel = `Spiel bei ${g.opp}, ${mfWann(g)}`;
  if (d.mfzu) {
    const f = F.fahrer.find(q => q.pid === x), sel = document.getElementById(`mfzu-${gid}-${x}`), pid = sel && sel.value;
    if (!f || !pid || f.mit.length >= f.plaetze) return;
    ohne(pid); f.mit.push(pid);
    mfNachricht([pid], `🚗 Mitfahrt zum ${spiel}: Du fährst bei ${mfName(f.pid)} mit.${f.ab ? ' Abfahrt: ' + f.ab : ''}`);
    mfNachricht([f.pid], `🚗 ${mfName(pid)} fährt beim ${spiel} bei dir mit.`);
    state.flash = `${mfName(pid)} fährt bei ${mfName(f.pid)} mit. Beide bekommen eine Nachricht in der App.`;
  } else if (d.mfmitweg) { const f = F.fahrer.find(q => q.pid === x); if (f) f.mit = f.mit.filter(q => q !== y); if (!F.suche.includes(y)) F.suche.push(y); }
  else if (d.mffahrerweg) {
    const f = F.fahrer.find(q => q.pid === x); if (!f) return;
    if (f.mit.length && !(await (window.frage ? window.frage(`${mfName(x)} als Fahrer austragen? ${f.mit.map(mfName).join(', ')} ${f.mit.length === 1 ? 'sucht' : 'suchen'} dann wieder eine Mitfahrt.`, { ja: 'Austragen' }) : Promise.resolve(confirm('Als Fahrer austragen?'))))) return;
    f.mit.forEach(pid => { if (!F.suche.includes(pid)) F.suche.push(pid); });
    if (f.mit.length) mfNachricht(f.mit, `🚗 Mitfahrt zum ${spiel}: ${mfName(x)} fährt doch nicht. Du suchst wieder eine Mitfahrt.`);
    F.fahrer = F.fahrer.filter(q => q !== f);
  }
  else if (d.mfsucheweg) F.suche = F.suche.filter(q => q !== y);
  else if (d.mfselbstweg) F.selbst = F.selbst.filter(q => q !== y);
  else if (d.mfneu) {
    const pid = (document.getElementById('mfwer-' + gid) || {}).value; if (!pid) return;
    ohne(pid);
    if (x === 'fahrer') { if (!F.fahrer.some(q => q.pid === pid)) F.fahrer.push({ pid, plaetze: +((document.getElementById('mfpl-' + gid) || {}).value) || 1, ab: '', mit: [] }); }
    else if (x === 'suche') F.suche.push(pid);
    else F.selbst.push(pid);
  } else if (d.mferinnern) {
    const o = mfStand(g).offen.map(p => p.id); if (!o.length) return;
    if (!(await (window.frage ? window.frage(`${o.length} ${o.length === 1 ? 'Spieler' : 'Spieler'} in der App erinnern, sich für die Mitfahrt zum ${spiel} einzutragen?`, { ja: 'Erinnern' }) : Promise.resolve(confirm('Erinnern?'))))) return;
    mfNachricht(o, `🚗 Mitfahrt zum ${spiel}: Bitte trag in der App unter „Mitfahrten“ ein, ob du fährst (mit freien Plätzen) oder eine Mitfahrt suchst.`);
    F.erinnert = TODAY; state.flash = `${o.length} Spieler erinnert.`;
  }
  render();
});
document.addEventListener('change', ev => {
  const t = ev.target, d = t && t.dataset; if (!d || !(d.mfab || d.mfplaetze)) return;
  const [gid, pid] = (d.mfab || d.mfplaetze).split('|'), f = fahrten(gid).fahrer.find(q => q.pid === pid); if (!f) return;
  if (d.mfab) f.ab = t.value.trim().slice(0, 80);
  else { f.plaetze = +t.value || 1; if (f.mit.length > f.plaetze) { const zu = f.mit.splice(f.plaetze); const F = fahrten(gid); zu.forEach(q => { if (!F.suche.includes(q)) F.suche.push(q); }); } render(); }
});
function vSpielersicht() {""")
rep(".dlg p { white-space: pre-line; }", r""".dlg p { white-space: pre-line; }
.mf-spiele { margin: 0 0 12px; flex-wrap: wrap; } .mf-karte { display: grid; gap: 10px; }
.mf-route { display: grid; gap: 4px; font-size: 14px; } .mf-zahlen { display: flex; gap: 6px; flex-wrap: wrap; }
.mf-raster { display: grid; gap: 10px; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); }
.mf-fahrer, .mf-gruppe { display: grid; gap: 6px; padding: 10px 12px; border: 1px solid var(--line); border-radius: 10px; }
.mf-mit { padding: 2px 0; } .mf-zu, .mf-neu .row { flex-wrap: wrap; gap: 6px; } .mf-zu select, .mf-neu select:first-child { flex: 1; min-width: 150px; }
@media (max-width: 700px) { .mf-karte .btn { padding: 9px 12px; } .mf-raster { grid-template-columns: 1fr; } }""")


# ---- Dienste beim Termin: Spieler gleich einteilen oder Anfrage an alle (Nachricht in der App und Push) ----
rep("""<button class="ib" data-evdutydel="${i}" aria-label="Dienst entfernen">${ICON.x}</button></div>`).join('')}</div>""",
    """<button class="ib" data-evdutydel="${i}" aria-label="Dienst entfernen">${ICON.x}</button></div>${evdWer(f, d, i)}`).join('')}</div>""")
rep("""f.duties.filter(x=>x.title.trim()).forEach((x,i)=>duties.push({id: t.id+'d'+Date.now()+i, title: x.title.trim(), ev: t.id, slots: +x.slots || 1, who: []})); }
      state.evForm = null; state.flash = `„${f.title.trim()}“ geändert.`;""",
    """var dnE = f.duties.filter(x=>x.title.trim()).map((x,i)=>dienstAusForm(t, x, t.id+'d'+Date.now()+i)); }
      state.evForm = null; state.flash = `„${f.title.trim()}“ geändert.${dienstFlash(dnE || [])}`;""")
rep("""f.duties.filter(x=>x.title.trim()).forEach((x,i)=>duties.push({id: id+'d'+i, title: x.title.trim(), ev: id, slots: +x.slots || 1, who: []}));
    state.evForm = null; state.showEv = true; state.flash = `„${f.title.trim()}“ am ${fmt(f.date)} angelegt.${f.rsvp ? ' Die Spieler sehen den Termin und können zu- oder absagen.' : ''}`;""",
    """const dn = f.duties.filter(x=>x.title.trim()).map((x,i)=>dienstAusForm(EV(id), x, id+'d'+i));
    state.evForm = null; state.showEv = true; state.flash = `„${f.title.trim()}“ am ${fmt(f.date)} angelegt.${f.rsvp ? ' Die Spieler sehen den Termin und können zu- oder absagen.' : ''}${dienstFlash(dn)}`;""")
rep("""<td><button class="ib" data-dutydel="${d.id}" title="Dienst löschen" aria-label="Dienst löschen">${ICON.x}</button>""",
    """<td>${dienstAnfrageKnopf(d, open)}<button class="ib" data-dutydel="${d.id}" title="Dienst löschen" aria-label="Dienst löschen">${ICON.x}</button>""")
rep("function vSpielersicht() {", r"""// ---- Dienste beim Termin: einteilen und anfragen ----
/** Spieler, die am Tag in Frage kommen (aktiv, nicht abwesend). */
const dienstVerfuegbar = iso => aktiveSpieler(iso).filter(p => !abwesendAm(p.id, iso));
function evdWer(f, d, i) {
  d.who = Array.isArray(d.who) ? d.who : [];
  const da = dienstVerfuegbar(f.date), weg = aktiveSpieler(f.date).filter(p => abwesendAm(p.id, f.date));
  const frei = Math.max(0, (+d.slots || 1) - d.who.length);
  return `<div class="evd-wer"><span class="note">Gleich einteilen (optional), ${d.who.length} von ${+d.slots || 1}:</span>
    <div class="evd-chips">${da.map(p => `<label class="evd-chip"><input type="checkbox" data-evdwho="${i}" value="${p.id}" ${d.who.includes(p.id) ? 'checked' : ''}> ${esc(p.name)}</label>`).join('')}
      ${weg.map(p => `<span class="evd-chip aus" title="an dem Tag abwesend">${esc(p.name)}</span>`).join('')}</div>
    <label class="row note"><input type="checkbox" data-evdanfrage="${i}" ${d.anfrage === false ? '' : 'checked'}> ${frei ? `Für ${frei === 1 ? 'den freien Platz' : `die ${frei} freien Plätze`} eine Anfrage an alle anderen schicken` : 'Anfrage an alle anderen schicken, falls Plätze frei sind'}</label></div>`;
}
const dienstWann = du => dutyWhen(du).replace(/\.$/, '');
function dienstAnfragen(du) {
  const tag = (dienstTage(du).find(x => x >= TODAY)) || TODAY, frei = du.slots - du.who.length;
  const an = dienstVerfuegbar(tag).filter(p => !du.who.includes(p.id)).map(p => p.id);
  an.forEach(pid => mitteilen(pid, `🙋 Hilfe gesucht: <b>${esc(du.title.split(' (')[0])}</b>, ${dienstWann(du)}. Noch ${frei} ${frei === 1 ? 'Platz' : 'Plätze'} frei – bitte in der App unter „Dienste“ übernehmen.`));
  du.angefragt = TODAY;
  return an.length;
}
/** Dienst aus dem Terminfenster anlegen: Eingeteilte bekommen eine Nachricht, freie Plätze auf Wunsch eine Anfrage an alle anderen. */
function dienstAusForm(ev, x, id) {
  const who = (Array.isArray(x.who) ? x.who : []).filter((q, k, a) => a.indexOf(q) === k);
  const du = { id, title: x.title.trim(), ev: ev.id, slots: Math.max(+x.slots || 1, who.length), who };
  duties.push(du);
  who.forEach(pid => mitteilen(pid, `Du bist eingeteilt: <b>${esc(du.title)}</b>, ${dienstWann(du)}. Wenn du nicht kannst, gib den Dienst in der App unter „Dienste“ an jemanden ab.`));
  du.anfrageAn = du.slots > who.length && x.anfrage !== false ? dienstAnfragen(du) : 0;
  return du;
}
function dienstFlash(dn) {
  if (!dn.length) return '';
  const ein = dn.reduce((a, du) => a + du.who.length, 0), an = Math.max(0, ...dn.map(du => du.anfrageAn || 0));
  dn.forEach(du => { delete du.anfrageAn; });
  return ` ${dn.length === 1 ? 'Dienst' : dn.length + ' Dienste'} angelegt${ein ? `, ${ein} ${ein === 1 ? 'Spieler' : 'Spieler'} eingeteilt` : ''}${an ? `, Anfrage an ${an} Spieler geschickt` : ''}.`;
}
function dienstAnfrageKnopf(du, open) {
  if (window.VORSTAND || open <= 0 || !dienstTage(du).some(x => x >= TODAY)) return '';
  return `<button class="btn ghost small" data-dutyfrage="${du.id}" title="Nachricht an alle, die an dem Tag da sind und noch nicht eingeteilt sind">🙋 ${du.angefragt ? 'Nochmal anfragen' : 'Anfrage schicken'}</button>${du.angefragt ? `<span class="note"> angefragt am ${fmt(du.angefragt)}</span>` : ''}`;
}
document.addEventListener('change', ev => {
  const t = ev.target, d = t && t.dataset; if (!d || !state.evForm) return;
  if (d.evdwho !== undefined) { const x = state.evForm.duties[+d.evdwho]; x.who = Array.isArray(x.who) ? x.who : [];
    x.who = t.checked ? [...new Set([...x.who, t.value])] : x.who.filter(q => q !== t.value);
    if (x.who.length > (+x.slots || 1)) x.slots = x.who.length; render(); }
  else if (d.evdanfrage !== undefined) { state.evForm.duties[+d.evdanfrage].anfrage = t.checked; }
});
document.addEventListener('click', async ev => {
  const b = ev.target.closest && ev.target.closest('[data-dutyfrage]'); if (!b) return;
  const du = duties.find(x => x.id === b.dataset.dutyfrage); if (!du) return;
  const frei = du.slots - du.who.length; if (frei <= 0) return;
  const ok = await (window.frage ? window.frage(`Anfrage für „${du.title.split(' (')[0]}“ (${dienstWann(du)}) an alle schicken, die da sind und noch nicht eingeteilt sind? Noch ${frei} ${frei === 1 ? 'Platz' : 'Plätze'} frei.`, { ja: 'Anfrage schicken' }) : Promise.resolve(confirm('Anfrage schicken?')));
  if (!ok) return;
  const n = dienstAnfragen(du); state.flash = `Anfrage an ${n} Spieler geschickt. Sie sehen sie in der App und können den Dienst übernehmen.`; render();
});
function vSpielersicht() {""")
rep(".dlg p { white-space: pre-line; }", r""".dlg p { white-space: pre-line; }
.evd-wer { display: grid; gap: 6px; margin: 4px 0 10px; padding: 8px 10px; border: 1px dashed var(--line); border-radius: 10px; }
.evd-chips { display: flex; flex-wrap: wrap; gap: 6px; } .evd-chip { display: inline-flex; gap: 6px; align-items: center; padding: 4px 10px; border: 1px solid var(--line); border-radius: 99px; font-size: 13px; cursor: pointer; }
.evd-chip:has(input:checked) { background: color-mix(in srgb, var(--accent) 20%, transparent); border-color: var(--accent); } .evd-chip input { margin: 0; }
.evd-chip.aus { opacity: .45; cursor: default; text-decoration: line-through; }""")


# ---- Termin anlegen: Ende = Beginn + 2 Stunden (Training: Trainingsdauer), solange das Ende nicht selbst geändert wurde ----
rep("function vSpielersicht() {", r"""document.addEventListener('input', ev => {
  const t = ev.target, k = t && t.dataset && t.dataset.evf, f = state.evForm; if (!k || !f) return;
  if (k === 'end') { f.endEigen = true; return; }
  if ((k !== 'time' && k !== 'kind') || f.edit || f.endEigen) return;
  // Dieser Zuhörer läuft vor dem, der state.evForm füllt: Werte deshalb direkt aus dem Feld nehmen
  const zeit = k === 'time' ? t.value : f.time, art = k === 'kind' ? t.value : f.kind;
  if (!/^\d{1,2}:\d{2}$/.test(zeit || '')) return;
  const r = settings.rhythm && settings.rhythm[0];
  f.end = endTime(zeit, art === 'Training' ? (r ? r.dur : 90) : 120);
  const el = document.getElementById('evf-end'); if (el) el.value = f.end;
});
function vSpielersicht() {""")
rep("""else if (d.addev) { state.evForm = {date: d.addev, kind: 'Training',""", """else if (d.addev) { state.evForm = {endEigen: false, date: d.addev, kind: 'Training',""")


# ---- Teammanager/Vorstand: keine Noten auf der Spielerseite und in der Tabelle der Inaktiven ----
rep("${tile('Vorlagen', p.assists??0)}${tile('Ø Note', p.grade!=null?de(p.grade):'–')}", "${tile('Vorlagen', p.assists??0)}${window.VORSTAND || window.TEAMMANAGER ? '' : tile('Ø Note', p.grade!=null?de(p.grade):'–')}")
rep('<th class="num">Vorlagen</th><th class="num">Ø Note</th></tr></thead><tbody>\n    ${weg.map', '<th class="num">Vorlagen</th>${window.VORSTAND || window.TEAMMANAGER ? \'\' : \'<th class="num">Ø Note</th>\'}</tr></thead><tbody>\n    ${weg.map')

# ---- Vorstand/Teammanager: kein Hinweis auf Spielergespräche im Kader ----
rep('<span class="note">Zusage abfragen im Halbserien-Gespräch.</span>', '${window.VORSTAND || window.TEAMMANAGER ? \'\' : \'<span class="note">Zusage abfragen im Halbserien-Gespräch.</span>\'}')

open(p, 'w').write(s)
