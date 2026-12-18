import sys
p = sys.argv[1]; s = open(p).read()
def rep(a, b, count=1):
    global s
    assert a in s, a[:110]
    s = s.replace(a, b) if count == 0 else s.replace(a, b, count)
def zwischen(anfang, ende, neu):
    """Ersetzt alles von `anfang` (inklusive) bis vor `ende` (exklusive)."""
    global s
    i = s.index(anfang); j = s.index(ende, i)
    s = s[:i] + neu + s[j:]

# ---- Menü, Feinschliff: Aufgaben mit roten Zahlen, alle Reiter oben, feste Kopfzeile, „+ Neu“ je Bereich, Dashboard ----

# 1. Banner „Echte Daten …“ auf allen Seiten entfernen (Text bleibt ungenutzt im Code, falls er noch gebraucht wird)
rep("const demo = `", "const demo = '';\nconst demoAlt = `")

# 2. Bereiche mit allen Reitern; ein Reiter: [Seite, Name, Zustandsfeld, Wert]
zwischen("/** Bereiche der Symbolleiste.", "/** Konto (Angemeldet als,", r"""/** Bereiche der Symbolleiste. tabs: Reiter oben [Seite, Name, Zustandsfeld, Wert]; auch: weitere Seiten, die dazugehören. */
const BEREICHE = [
  { k:'woche', l:'Dashboard', i:SYM('<rect x="3" y="3" width="7.5" height="9" rx="1.5"/><rect x="13.5" y="3" width="7.5" height="5.5" rx="1.5"/><rect x="13.5" y="11.5" width="7.5" height="9.5" rx="1.5"/><rect x="3" y="15" width="7.5" height="6" rx="1.5"/>'), tabs:[['dashboard','Übersicht'],['kalender','Kalender']],
    neu:[['Termin', `type="button" data-addev="${TODAY}"`]] },
  { k:'training', l:'Training', i:SYM('<path d="M12 3 5 20h14L12 3z"/><path d="M8.6 12.5h6.8M7.2 16.3h9.6"/>'), tabs:[['training','Aktuell','trainTab','aktuell'],['training','Trainingseinheiten','trainTab','einheiten'],['training','Übungspool','trainTab','uebungen'],['training','Periodisierung','trainTab','periode']], auch:['einheit','uebung','uebung-neu','einheit-neu','einheit-info'],
    neu:[['Übung','href="#uebung-neu"'],['Trainingseinheit','href="#einheit-neu" data-nureset="1"'],['Termin', `type="button" data-addev="${TODAY}"`]] },
  { k:'spiele', l:'Spiele', i:SYM('<circle cx="12" cy="12" r="9"/><path d="m12 7.2 3.4 2.5-1.3 4h-4.2l-1.3-4L12 7.2z"/><path d="M12 3v4.2M15.4 9.7l4.2-1.4M14.1 13.7l2.6 3.6M9.9 13.7l-2.6 3.6M8.6 9.7 4.4 8.3"/>'), tabs:[['spieltag','Spieltag'],['spiel-nachbereitung','Nachbereitung']], auch:['spiel-vorbereitung','spiel-dossier','spiel-aufstellung'] },
  { k:'team', l:'Team', i:SYM('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><circle cx="17" cy="9" r="2.6"/><path d="M16.5 14.6c2.6.1 4.4 1.8 5 4.6"/>'), tabs:[['kader','Kader'],['kommunikation','Kommunikation','komTab','uebersicht'],['kommunikation','Spielergespräche','komTab','gespraeche'],['kommunikation','Trainerteam','komTab','trainerteam']], auch:['spieler','gespraech','gespraeche'],
    neu:[['Spielergespräch','href="#kommunikation" data-kz="komTab:gespraeche" data-neu11="[data-newtalk]"']] },
  { k:'methodik', l:'Methodik', i:SYM('<rect x="3" y="4" width="18" height="14" rx="1.5"/><path d="M12 4v14M3 11h3.5M17.5 11H21"/><circle cx="12" cy="11" r="2.2"/><path d="M8 21h8"/>'), tabs:[['philosophie','Spielidee'],['taktik','Taktiktafeln']],
    neu:[['Prinzip','href="#philosophie" data-neu11="[data-pradd]"'],['Taktiktafel','href="#taktik" data-neu11="[data-bibneu],[data-tneu]" data-neu11klick="1"']] },
  { k:'analytics', l:'Analytics', i:SYM('<path d="M4 20V4M4 20h16"/><rect x="7" y="11" width="3" height="6" rx=".5"/><rect x="12" y="7" width="3" height="10" rx=".5"/><rect x="17" y="13" width="3" height="4" rx=".5"/>'), tabs:[['analytics','Mannschaft','anaTab','team'],['analytics','Spieler','anaTab','spieler'],['analytics','Spielervergleich','anaTab','vergleich']] },
];
const BEREICH_EINST = { k:'einst', l:'Einstellungen', i:SYM('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
  tabs:[['einstellungen','Training','setTab','training'],['einstellungen','Zu- und Absagen','setTab','fristen'],['einstellungen','Spieltag und Dossier','setTab','spieltag'],['einstellungen','Mannschaft, Rollen und Rechte','setTab','team'],['einstellungen','Spielersicht','setTab','spieler'],['einstellungen','Spielergespräche','setTab','gespraeche'],['einstellungen','Benachrichtigungen','setTab','notify'],['einstellungen','Datenquellen','setTab','daten'],['aenderungen','Änderungen'],['spielersicht','Spielersicht (Vorschau)']], auch:['verwaltung'] };
const ALLE_BEREICHE = [...BEREICHE, BEREICH_EINST];
const TAB_VORGABE = { trainTab:'aktuell', komTab:'uebersicht', anaTab:'team', setTab:'training' };
const bereichVon = k => ALLE_BEREICHE.find(b => b.tabs.some(([t]) => t === k) || (b.auch || []).includes(k)) || null;
/** Seiten, die dieses Konto sehen darf (Betreuer: nur ein Teil, siehe BETREUER_SEITEN). */
const seiteErlaubt = k => !window.BETREUER_SEITEN || window.BETREUER_SEITEN.includes(k);
const bereichTabs = b => b.tabs.filter(([t]) => seiteErlaubt(t) && (t !== 'aenderungen' || R.aenderungen));
const tabSchluessel = ([t, , f, w]) => f ? `${t}|${f}:${w}` : t;
const tabAttr = ([t, , f, w]) => `href="#${t}"${f ? ` data-kz="${f}:${w}"` : ''}`;
/** Welcher Reiter gehört zur Seite k (mit den Zuständen trainTab, komTab …)? */
function aktiverTab(B, k) {
  const seite = (k.startsWith('spiel-') && k !== 'spiel-nachbereitung') ? 'spieltag' : k === 'spieler' ? 'kader' : (k === 'gespraech' || k === 'gespraeche') ? 'kommunikation' : (B.auch || []).includes(k) && B.k === 'training' ? 'training' : k === 'verwaltung' ? 'einstellungen' : k;
  if (k === 'gespraeche' || k === 'gespraech') return B.tabs.find(([t, , f, w]) => t === 'kommunikation' && w === 'gespraeche') || null;
  return B.tabs.find(([t, , f, w]) => t === seite && (!f || (state[f] || TAB_VORGABE[f]) === w)) || null;
}

// ---- Aufgaben: was gerade zu tun ist (rote Zahlen an Symbolen und Reitern, Liste im Dashboard) ----
function aufgaben() {
  const L = [], add = (b, t, titel, sub, a) => L.push({ b, t, titel, sub, a });
  try {
    // Spiele: Nachbereitung offen (gespielte Spiele der letzten 3 Wochen)
    games().filter(g => gespielt(g) && g.date >= addDays(TODAY, -21) && !postProgress(g).done)
      .forEach(g => add('spiele', 'spiel-nachbereitung', `Nachbereitung: ${g.home ? 'gegen' : 'bei'} ${esc(g.opp)}`, `Spiel vom ${fmt(g.date)} · ${postLabel(g)}`, `href="#spiel-nachbereitung" data-setpost="${g.id}"`));
    // Spiele: ab 2 Tage vor dem nächsten Spiel, solange es nicht vorbereitet ist
    const nx = games().find(g => !gespielt(g));
    if (nx && addDays(nx.date, -2) <= TODAY) { const pp = prepProgress(nx);
      if (!pp.done && !pp.bereit) add('spiele', 'spieltag', `Spielvorbereitung: ${nx.home ? 'gegen' : 'bei'} ${esc(nx.opp)}`, `${WD[dt(nx.date).getDay()]} ${fmt(nx.date)}, ${nx.time} Uhr · ${prepLabel(nx)}`, `href="#spiel-vorbereitung" data-setgame="${nx.id}"`); }
    // Training: ab einem Tag vorher, solange keine Einheit geplant ist
    trainings().filter(e => e.date >= TODAY && e.date <= addDays(TODAY, 1) && !e.unit && !(e.ex && e.ex.length))
      .forEach(e => add('training', 'training|trainTab:aktuell', `Training ${DAYNAMES[dt(e.date).getDay()]}, ${fmt(e.date)} noch nicht geplant`, `${e.time} Uhr · Einheit wählen oder zusammenstellen`, `href="#einheit" data-settrain="${e.id}"`));
    // Team: Gesprächsimpulse, geplante Gespräche, laufende Gesprächsrunden
    talkNews().filter(m => m.kind === 'Gespräch').forEach(m => add('team', 'kommunikation|komTab:uebersicht', `Gesprächsimpuls: ${m.title}`, m.sub, `href="${m.href}" ${m.attrs || ''}`));
    Object.entries(talks).forEach(([pid, l]) => l.filter(x => x.status === 'geplant').forEach(x => add('team', 'kommunikation|komTab:gespraeche', `Gespräch mit ${esc(P(pid) ? P(pid).name : '')}`, `geplant am ${fmt(x.date)} · ${esc(guideFor(x.code).label)}`, `href="#gespraech" data-talk="${pid}|${x.code}"`)));
    talkSeries.filter(x => x.active).map(x => ({ x, w: seriesWindow(x, TODAY) })).filter(o => o.w && o.w.state !== 'später').forEach(({ x, w }) => {
      const ps = seriesPlayers(x), done = ps.filter(q => seriesStatus(x, w, q.id) === 'geführt').length;
      if (w.state === 'läuft' && done >= ps.length) return;
      add('team', 'kommunikation|komTab:gespraeche', w.state === 'läuft' ? `${esc(x.name)}: ${done} von ${ps.length} geführt` : `${esc(x.name)}: Runde ab ${fmt(w.from)}`, w.state === 'läuft' ? `Zeitraum bis ${fmt(w.to)}` : `${ps.length} Gespräche. Jetzt Termine planen?`, 'href="#kommunikation" data-komtab="gespraeche"'); });
    // Einstellungen: was für Dossier und Spieltag noch fehlt
    if (settings.kit && settings.kit['Auswärts'] && settings.kit['Auswärts'][0] && settings.kit['Auswärts'][0][1] === 'noch offen')
      add('einst', 'einstellungen|setTab:spieltag', 'Auswärtskleidung hinterlegen', 'fehlt noch für das Dossier', 'href="#einstellungen" data-settab="spieltag"');
    if (!String(settings.warmup || '').trim())
      add('einst', 'einstellungen|setTab:spieltag', 'Aufwärmkleidung hinterlegen', 'fehlt noch für das Dossier', 'href="#einstellungen" data-settab="spieltag"');
  } catch (e) { console.warn('Aufgaben', e); }
  return L.filter(x => { const B = ALLE_BEREICHE.find(b => b.k === x.b); return B && bereichTabs(B).length; });
}
const ohneTags = t => String(t).replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const zahl11 = (liste, wort) => liste.length ? `<span class="badge" title="${esc(liste.slice(0, 6).map(x => ohneTags(x.titel)).join('\n') + (liste.length > 6 ? `\n… und ${liste.length - 6} weitere` : ''))}" aria-label="${liste.length} ${wort}">${liste.length}</span>` : '';
const AUFG_ICON = { spiele: 'spiele', training: 'training', team: 'team', einst: 'einst' };
function aufgabenKarte() {
  const L = aufgaben();
  const sym = k => (ALLE_BEREICHE.find(b => b.k === k) || {}).i || '';
  return `<section class="card aufg11"><div class="row between"><h3>Offene Aufgaben</h3><span class="note">${L.length ? (L.length === 1 ? '1 Aufgabe' : `${L.length} Aufgaben`) : ''}</span></div>
    ${L.length ? `<div class="aufg-liste">${L.map(x => `<a class="aufg" ${x.a}><span class="aufg-i">${sym(AUFG_ICON[x.b])}</span><span><b>${x.titel}</b><small>${x.sub}</small></span><span class="aufg-pfeil">›</span></a>`).join('')}</div>`
      : '<p class="sub" style="margin:0">Gerade ist nichts offen. 👍</p>'}</section>`;
}

/** Zuletzt besuchter Reiter je Bereich: Klick auf das Symbol führt dorthin zurück. */
const letzteSeite = {};
function nav(cur) {
  const B = bereichVon(cur), at = B && aktiverTab(B, cur);
  if (B && at) letzteSeite[B.k] = at;
  const A = aufgaben();
  const a = b => { const tabs = bereichTabs(b); if (!tabs.length) return ''; const ziel = letzteSeite[b.k] && tabs.includes(letzteSeite[b.k]) ? letzteSeite[b.k] : tabs[0];
    return `<a ${tabAttr(ziel)} class="nb ${B && B.k===b.k?'on':''}" data-bereich="${b.k}" title="${b.l}" ${B && B.k===b.k?'aria-current="page"':''}><span class="nb-i">${b.i}${zahl11(A.filter(x => x.b === b.k), 'offene Aufgaben')}</span><span class="nbl">${b.l}</span></a>`; };
  const el = document.getElementById('nav');
  el.innerHTML = BEREICHE.map(a).join('') + `<span class="navsep"></span>` + a(BEREICH_EINST);
  kontoEinbauen();
}
""")

# 3. Kopfzeile: alle Reiter des Bereichs, Zahlen an den Reitern, „+ Neu“ nur mit dem, was im Bereich angelegt werden kann
zwischen("/** Kopfzeile jeder Seite:", "// ---- Suche (Strg+K)", r"""/** Kopfzeile jeder Seite: Reiter des Bereichs, Suche, „+ Neu“. Bleibt beim Scrollen oben. */
function kopfzeile(k) {
  const B = bereichVon(k); if (!B) return '';
  const tabs = bereichTabs(B), at = aktiverTab(B, k), A = aufgaben();
  const reiter = tabs.length ? `<span class="kz-bereich">${B.i}</span><nav class="kz-reiter" aria-label="${B.l}">${tabs.map(tb => { const on = tb === at, z = A.filter(x => x.t === tabSchluessel(tb));
    return `<a ${tabAttr(tb)} class="${on?'on':''}" ${on?'aria-current="page"':''}>${tb[1]}${zahl11(z, 'offen')}</a>`; }).join('')}</nav>` : '';
  const neu = (B.neu || []).length && !window.BETREUER_SEITEN ? `<details class="mehr kz-neu"><summary class="btn small">+ Neu</summary><div class="mehr-menu" role="menu">
      ${B.neu.map(([l, attr]) => attr.startsWith('type=') ? `<button role="menuitem" ${attr}>${l}</button>` : `<a role="menuitem" ${attr}>${l}</a>`).join('')}</div></details>` : '';
  return `<div class="kz11"><div class="kz-links">${reiter}</div>
    <div class="kz-rechts"><button type="button" class="kz-suche" data-suche11="1" aria-label="Suchen (Strg+K)">${SYM('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>')}<span>Übung, Spieler, Spiel suchen …</span><kbd>${/Mac|iP/.test(navigator.platform) ? '⌘' : 'Strg'} K</kbd></button>${neu}</div></div>`;
}
/** Reiter mit Zustand (data-kz="trainTab:uebungen"): Zustand setzen; auf derselben Seite sofort neu zeichnen. */
document.addEventListener('click', e => {
  const a = e.target.closest && e.target.closest('a[data-kz]'); if (!a) return;
  const [f, w] = a.dataset.kz.split(':'); state[f] = w; state.flash = null;
  if (a.getAttribute('href') === location.hash) { e.preventDefault(); render(); }
}, true);
/** „+ Neu“ mit Ziel auf einer Seite: hinspringen, Eingabe zeigen (oder den Knopf dort drücken). */
document.addEventListener('click', e => {
  const a = e.target.closest && e.target.closest('a[data-neu11]'); if (!a) return;
  const sel = a.dataset.neu11, klick = a.dataset.neu11klick;
  setTimeout(() => { const el = document.querySelector('#main ' + sel.split(',').join(', #main ')); if (!el) return;
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    if (klick) { el.click(); return; }
    const c = el.closest('.card') || el; c.classList.remove('neu11-blink'); void c.offsetWidth; c.classList.add('neu11-blink');
    const f = c.querySelector('select, input, textarea'); if (f) f.focus({ preventScroll: true }); }, 150);
});
/** Höhe der festen Kopfzeile, damit die Werkzeugleiste der Taktiktafel darunter klebt. */
function kzHoehe() { const k = document.querySelector('.kz11'); document.documentElement.style.setProperty('--kzh', (k && getComputedStyle(k).position === 'sticky' ? k.offsetHeight : 0) + 'px'); }
addEventListener('resize', kzHoehe);
""")
rep("document.getElementById('main').innerHTML = kopfzeile(k) + R[k]() + evDialog();", "document.getElementById('main').innerHTML = kopfzeile(k) + R[k]() + evDialog(); kzHoehe();")

# Taktiktafel: Werkzeugleiste klebt unter der Kopfzeile
rep(".twz { position: sticky; top: 0;", ".twz { position: sticky; top: var(--kzh, 0px);")
rep("w.classList.toggle('klebt', r.top <= 0.5 &&", "w.classList.toggle('klebt', r.top <= (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--kzh')) || 0) + 0.5 &&")

# Suche: Reiter-Einträge aus den Bereichen (statt fester Liste)
zwischen("  ALLE_BEREICHE.forEach(b => b.tabs.forEach(([t, l]) => seite(", "  if (seiteErlaubt('spieler')) players", r"""  ALLE_BEREICHE.forEach(b => bereichTabs(b).forEach(tb => seite(tb[1] === b.l ? tb[1] : `${b.l} › ${tb[1]}`, `#${tb[0]}`, tb[2] ? `data-kz="${tb[2]}:${tb[3]}"` : '')));
""")

# 4. Dashboard: kein „Kalender öffnen“; unter dem Wochenstreifen „Offene Aufgaben“, darunter „Erkenntnisse aus den Zahlen“;
#    Schnelleinstieg und Administratives entfallen (Administratives steckt jetzt in den Aufgaben)
rep("""<a class="btn ghost small" href="#kalender">Kalender öffnen</a></div>""", "</div>")
i = s.index('function vDashboard()'); j = s.index('// ======================= Training =======================', i)
d = s[i:j]
e0 = d.index('<section class="card"><div class="row between"><h3>Erkenntnisse aus den Zahlen</h3>'); e1 = d.index('</section>', e0) + len('</section>')
erk = d[e0:e1]
d = d[:e0] + d[e1:]
k0 = d.index('<div class="dgrid two">\n    <section class="card dbox"><h3>Schnelleinstieg</h3>'); k1 = d.index('<section class="card"><div class="row between"><h3>Trainerteam</h3>', k0)
d = d[:k0] + d[k1:]
anker = "${flashBox()}\n  <div class=\"dgrid\">"
assert anker in d, 'Dashboard-Anker'
d = d.replace(anker, "${flashBox()}\n  ${aufgabenKarte()}\n  " + erk + "\n  <div class=\"dgrid\">", 1)
s = s[:i] + d + s[j:]

# 5. Aussehen
rep("""  .nav a.nb { position: relative; display: grid; justify-items: center; gap: 3px; padding: 9px 2px 7px; border-radius: 10px; color: var(--muted); font-size: 12px; font-weight: 600; text-align: center; }""",
"""  .nav a.nb { position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; padding: 9px 2px 7px; border-radius: 10px; color: var(--muted); font-size: 12px; font-weight: 600; text-align: center; }
  .nav a.nb .nb-i { position: relative; display: inline-flex; }""")
rep("""  .nav a.nb .badge { position: absolute; top: 4px; right: 12px; font-size: 11px; padding: 0 5px; }""",
"""  .nav a.nb .nb-i .badge { position: absolute; top: -7px; left: calc(100% - 7px); min-width: 17px; height: 17px; box-sizing: border-box; display: inline-flex; align-items: center; justify-content: center; font-size: 11px; line-height: 1; padding: 0 4px; border: 2px solid var(--panel); }""")
rep(""".kz11 { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; border-bottom: 1px solid var(--line); padding-bottom: 10px; margin-bottom: -6px; }""",
""".kz11 { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; border-bottom: 1px solid var(--line); padding-bottom: 10px; margin-bottom: -6px; }
@media (min-width: 901px) { .kz11 { position: sticky; top: 0; z-index: 30; background: var(--bg); margin: -20px -28px -6px; padding: 12px 28px 10px; } }
.kz-reiter a { display: inline-flex; align-items: center; gap: 6px; }
.kz-reiter .badge { font-size: 11px; background: var(--game); color: #fff; border-radius: 10px; padding: 0 6px; line-height: 17px; }
#main > .tabs:has(> [data-ttab]), #main > .tabs:has(> [data-komtab]), #main > .tabs:has(> [data-atab]), #main > .tabs:has(> [data-stab]) { display: none; }
.aufg-liste { display: grid; gap: 6px; }
.aufg { display: grid; grid-template-columns: 34px minmax(0, 1fr) auto; gap: 10px; align-items: center; padding: 8px 12px; border: 1px solid var(--line); border-left: 3px solid var(--game); border-radius: 10px; color: var(--ink); text-decoration: none; background: var(--panel); }
.aufg:hover { border-color: var(--accent); border-left-color: var(--game); }
.aufg > span:nth-child(2) { display: grid; gap: 1px; min-width: 0; } .aufg small { color: var(--muted); font-size: 13px; }
.aufg-i { display: inline-flex; justify-content: center; color: var(--game); } .aufg-pfeil { color: var(--muted); font-size: 18px; }
@keyframes neu11 { 0% { box-shadow: 0 0 0 0 var(--accent); } 100% { box-shadow: 0 0 0 10px transparent; } }
.neu11-blink { animation: neu11 .9s ease-out 2; }""")
open(p, 'w').write(s)
