import sys
p = sys.argv[1]; s = open(p).read()
def rep(a, b, count=1):
    global s
    assert a in s, a[:110]
    s = s.replace(a, b) if count == 0 else s.replace(a, b, count)

# ---- Menü nach Entwurf B: Symbolleiste links (Bereiche), Reiter oben, Suche (Strg+K) und „+ Neu“ auf jeder Seite ----
# Alle Seiten bleiben, wie sie sind; nur der Weg dorthin ändert sich. Alte Links (#kader, #training …) gelten weiter.

rep("""const NAV = [['dashboard','Dashboard'],['training','Training'],['kalender','Kalender'],['spieltag','Spieltag'],['taktik','Taktik'],['kader','Kader'],['kommunikation','Kommunikation'],['analytics','Analytics'],['philosophie','Spielphilosophie']];
const NAV2 = [['einstellungen','Einstellungen'],['spielersicht','Spielersicht (Vorschau)']];
function nav(cur) {
  const top = cur.startsWith('spiel-') ? 'spieltag' : (['einheit','uebung','uebung-neu','einheit-neu','einheit-info'].includes(cur)) ? 'training' : (cur === 'gespraech' || cur === 'gespraeche') ? 'kommunikation' : cur;
  const a = ([k,l]) => `<a href="#${k}" class="${k===top?'on':''}">${l}${k==='spieltag'?'<span class="badge" title="1 Nachbereitung offen">1</span>':''}${k==='kommunikation' && komOpen() ? `<span class="badge" title="offene Gesprächsimpulse und geplante Gespräche">${komOpen()}</span>`:''}</a>`;
  document.getElementById('nav').innerHTML = NAV.map(a).join('') + `<span class="navsep"></span>` + NAV2.map(a).join('');
}""", r"""const NAV = [['dashboard','Dashboard'],['training','Training'],['kalender','Kalender'],['spieltag','Spieltag'],['taktik','Taktik'],['kader','Kader'],['kommunikation','Kommunikation'],['analytics','Analytics'],['philosophie','Spielphilosophie']];
const NAV2 = [['einstellungen','Einstellungen'],['spielersicht','Spielersicht (Vorschau)']];
const SYM = p => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
/** Bereiche der Symbolleiste. tabs: Seiten des Bereichs (oben als Reiter), auch: weitere Seiten, die dazugehören. */
const BEREICHE = [
  { k:'woche', l:'Woche', i:SYM('<rect x="3" y="4.5" width="18" height="16" rx="2"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4M7.5 14h3M13.5 14h3M7.5 17.5h3"/>'), tabs:[['dashboard','Übersicht'],['kalender','Kalender']] },
  { k:'training', l:'Training', i:SYM('<path d="M12 3 5 20h14L12 3z"/><path d="M8.6 12.5h6.8M7.2 16.3h9.6"/>'), tabs:[['training','Training']], auch:['einheit','uebung','uebung-neu','einheit-neu','einheit-info'] },
  { k:'spiele', l:'Spiele', i:SYM('<circle cx="12" cy="12" r="9"/><path d="m12 7.2 3.4 2.5-1.3 4h-4.2l-1.3-4L12 7.2z"/><path d="M12 3v4.2M15.4 9.7l4.2-1.4M14.1 13.7l2.6 3.6M9.9 13.7l-2.6 3.6M8.6 9.7 4.4 8.3"/>'), tabs:[['spieltag','Spieltag'],['spiel-nachbereitung','Nachbereitung']], auch:['spiel-vorbereitung','spiel-dossier','spiel-aufstellung'] },
  { k:'team', l:'Team', i:SYM('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><circle cx="17" cy="9" r="2.6"/><path d="M16.5 14.6c2.6.1 4.4 1.8 5 4.6"/>'), tabs:[['kader','Kader'],['kommunikation','Kommunikation']], auch:['spieler','gespraech','gespraeche'] },
  { k:'methodik', l:'Methodik', i:SYM('<rect x="3" y="4" width="18" height="14" rx="1.5"/><path d="M12 4v14M3 11h3.5M17.5 11H21"/><circle cx="12" cy="11" r="2.2"/><path d="M8 21h8"/>'), tabs:[['philosophie','Spielidee'],['taktik','Taktiktafeln']] },
  { k:'analytics', l:'Analytics', i:SYM('<path d="M4 20V4M4 20h16"/><rect x="7" y="11" width="3" height="6" rx=".5"/><rect x="12" y="7" width="3" height="10" rx=".5"/><rect x="17" y="13" width="3" height="4" rx=".5"/>'), tabs:[['analytics','Analytics']] },
];
const BEREICH_EINST = { k:'einst', l:'Einstellungen', i:SYM('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'), tabs:[['einstellungen','Einstellungen'],['spielersicht','Spielersicht (Vorschau)']], auch:['verwaltung','aenderungen'] };
const ALLE_BEREICHE = [...BEREICHE, BEREICH_EINST];
const bereichVon = k => ALLE_BEREICHE.find(b => b.tabs.some(([t]) => t === k) || (b.auch || []).includes(k)) || null;
/** Seiten, die dieses Konto sehen darf (Betreuer: nur ein Teil, siehe BETREUER_SEITEN). */
const seiteErlaubt = k => !window.BETREUER_SEITEN || window.BETREUER_SEITEN.includes(k);
const bereichTabs = b => b.tabs.filter(([t]) => seiteErlaubt(t));
/** Zuletzt besuchte Seite je Bereich: Klick auf das Symbol führt dorthin zurück. */
const letzteSeite = {};
function nav(cur) {
  const top = cur.startsWith('spiel-') ? 'spieltag' : (['einheit','uebung','uebung-neu','einheit-neu','einheit-info'].includes(cur)) ? 'training' : (cur === 'gespraech' || cur === 'gespraeche') ? 'kommunikation' : cur;
  const B = bereichVon(cur);
  if (B && B.tabs.some(([t]) => t === cur)) letzteSeite[B.k] = cur;
  const badge = k => k==='spiele' ? '<span class="badge" title="1 Nachbereitung offen">1</span>' : k==='team' && komOpen() ? `<span class="badge" title="offene Gesprächsimpulse und geplante Gespräche">${komOpen()}</span>` : '';
  const a = b => { const tabs = bereichTabs(b); if (!tabs.length) return ''; const ziel = letzteSeite[b.k] && seiteErlaubt(letzteSeite[b.k]) ? letzteSeite[b.k] : tabs[0][0];
    return `<a href="#${ziel}" class="nb ${B && B.k===b.k?'on':''}" data-bereich="${b.k}" title="${b.l}" ${B && B.k===b.k?'aria-current="page"':''}>${b.i}<span class="nbl">${b.l}</span>${badge(b.k)}</a>`; };
  const el = document.getElementById('nav');
  el.innerHTML = BEREICHE.map(a).join('') + `<span class="navsep"></span>` + a(BEREICH_EINST);
  void top;
  kontoEinbauen();
}
/** Konto (Angemeldet als, Abmelden, Datenstand): als Knopf unten in der Symbolleiste, öffnet ein kleines Fenster. */
function kontoEinbauen() {
  const side = document.querySelector('.side'); if (!side) return;
  let pop = side.querySelector('.konto-pop');
  if (!pop) {
    const k = document.createElement('button'); k.type = 'button'; k.className = 'konto-knopf'; k.title = 'Konto, Abmelden, Datenstand'; k.setAttribute('aria-label', 'Konto'); k.setAttribute('aria-expanded', 'false');
    k.innerHTML = SYM('<circle cx="12" cy="8" r="4"/><path d="M4 21c.8-4.2 4-6.5 8-6.5s7.2 2.3 8 6.5"/>') + '<span class="nbl">Konto</span>';
    pop = document.createElement('div'); pop.className = 'konto-pop';
    side.append(k, pop);
    // Kommt der Konto-Kasten erst später dazu, wandert er ebenfalls ins Konto-Fenster
    new MutationObserver(() => kontoEinbauen()).observe(side, { childList: true });
    k.addEventListener('click', e => { e.stopPropagation(); const auf = !side.classList.contains('konto-offen'); side.classList.toggle('konto-offen', auf); k.setAttribute('aria-expanded', String(auf)); });
    document.addEventListener('click', e => { if (side.classList.contains('konto-offen') && !pop.contains(e.target)) { side.classList.remove('konto-offen'); k.setAttribute('aria-expanded', 'false'); } });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && side.classList.contains('konto-offen')) { side.classList.remove('konto-offen'); k.setAttribute('aria-expanded', 'false'); k.focus(); } });
  }
  // Konto-Kasten und Legende („zuletzt geändert von“) gehören auf breiten Bildschirmen ins Konto-Fenster
  if (matchMedia('(min-width: 901px)').matches) side.querySelectorAll(':scope > .konto11, :scope > .autor-legende, :scope > .who').forEach(x => pop.appendChild(x));
  const stand = pop.querySelector('[data-k=stand]');
  side.querySelector('.konto-knopf').classList.toggle('warn', !!(stand && /hakt/.test(stand.textContent)));
}
/** Kopfzeile jeder Seite: Reiter des Bereichs, Suche, „+ Neu“. */
function kopfzeile(k) {
  const B = bereichVon(k); if (!B) return '';
  const tabs = bereichTabs(B), aktiv = B.tabs.some(([t]) => t === k) ? k : (k.startsWith('spiel-') && k !== 'spiel-nachbereitung') ? 'spieltag' : ['spieler'].includes(k) ? 'kader' : ['gespraech','gespraeche'].includes(k) ? 'kommunikation' : B.k === 'training' ? 'training' : B.k === 'einst' ? 'einstellungen' : '';
  // Bereiche mit nur einer Seite (Training, Analytics) haben ihre Reiter schon auf der Seite selbst
  const reiter = tabs.length > 1 ? `<span class="kz-bereich">${B.i}</span><nav class="kz-reiter" aria-label="${B.l}">${tabs.map(([t, l]) => `<a href="#${t}" class="${t===aktiv?'on':''}" ${t===aktiv?'aria-current="page"':''}>${l}</a>`).join('')}</nav>` : '';
  return `<div class="kz11"><div class="kz-links">${reiter}</div>
    <div class="kz-rechts"><button type="button" class="kz-suche" data-suche11="1" aria-label="Suchen (Strg+K)">${SYM('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>')}<span>Übung, Spieler, Spiel suchen …</span><kbd>${/Mac|iP/.test(navigator.platform) ? '⌘' : 'Strg'} K</kbd></button>
    <details class="mehr kz-neu"><summary class="btn small">+ Neu</summary><div class="mehr-menu" role="menu">
      <a role="menuitem" href="#uebung-neu">Übung</a><a role="menuitem" href="#einheit-neu" data-nureset="1">Trainingseinheit</a><button role="menuitem" type="button" data-addev="${TODAY}">Termin</button></div></details></div></div>`;
}
// ---- Suche (Strg+K): Seiten, Spieler, Übungen, Einheiten, Spiele ----
const falten11 = t => String(t || '').toLowerCase().replace(/ä/g,'ae').replace(/ö/g,'oe').replace(/ü/g,'ue').replace(/ß/g,'ss');
function suchEintraege() {
  const L = [];
  const seite = (l, href, extra = '', wo = 'Seite') => { const k = href.slice(1); if (seiteErlaubt(k)) L.push({ l, wo, a: `href="${href}" ${extra}` }); };
  ALLE_BEREICHE.forEach(b => b.tabs.forEach(([t, l]) => seite(l === b.l ? l : `${b.l} › ${l}`, `#${t}`)));
  seite('Training › Trainingseinheiten', '#training', 'data-ttabgo="einheiten"'); seite('Training › Übungspool', '#training', 'data-ttabgo="uebungen"'); seite('Training › Periodisierung', '#training', 'data-ttabgo="periode"');
  seite('Team › Spielergespräche', '#kommunikation', 'data-komtab="gespraeche"'); seite('Team › Trainerteam', '#kommunikation', 'data-komtab="trainerteam"');
  seite('Einstellungen › Änderungen', '#aenderungen');
  [['training','Training'],['fristen','Zu- und Absagen'],['spieltag','Spieltag und Dossier'],['team','Mannschaft, Rollen und Rechte'],['spieler','Spielersicht'],['gespraeche','Spielergespräche'],['notify','Benachrichtigungen'],['daten','Datenquellen']].forEach(([k, l]) => seite(`Einstellungen › ${l}`, '#einstellungen', `data-settab="${k}"`));
  if (seiteErlaubt('spieler')) players.forEach(p => L.push({ l: p.name, wo: `Spieler${p.pos ? ' · ' + p.pos : ''}`, a: `href="#spieler" data-spieler="${p.id}"` }));
  if (seiteErlaubt('uebung')) exercises.forEach(x => L.push({ l: x.name, wo: `Übung${x.kind ? ' · ' + x.kind : ''}`, a: `href="#uebung" data-setex="${x.id}"` }));
  if (seiteErlaubt('einheit-info')) units.forEach(u => L.push({ l: u.name, wo: 'Trainingseinheit', a: `href="#einheit-info" data-unitopen="${u.id}"` }));
  if (seiteErlaubt('spieltag')) games().forEach(g => L.push({ l: `${g.home ? 'gegen' : 'bei'} ${g.opp}`, wo: `Spiel · ${fmt(g.date)}${g.res ? '' : ' · kommend'}`, a: g.res ? `href="#spiel-nachbereitung" data-setpost="${g.id}"` : `href="#spiel-vorbereitung" data-setgame="${g.id}"` }));
  return L;
}
let suchHg = null, suchAuswahl = 0;
function sucheZeigen(text) {
  const box = suchHg && suchHg.querySelector('.sk-liste'); if (!box) return;
  const w = falten11(text).split(/\s+/).filter(Boolean);
  const treffer = suchEintraege().filter(e => w.every(x => falten11(e.l + ' ' + e.wo).includes(x))).slice(0, w.length ? 40 : 14);
  const ki = document.querySelector('.fr-knopf:not([hidden])') ? `<button type="button" class="sk-e sk-ki" data-skki="1"><b>✨ 11Plan KI fragen${text.trim() ? `: „${esc(text.trim())}“` : ''}</b><small>Auswertungen, Änderungen, Nachrichten</small></button>` : '';
  box.innerHTML = treffer.map(e => `<a class="sk-e" ${e.a}><b>${esc(e.l)}</b><small>${esc(e.wo)}</small></a>`).join('') + ki || '<p class="note" style="padding:10px">Nichts gefunden.</p>';
  suchAuswahl = 0; sucheMarkieren();
}
function sucheMarkieren() { const el = suchHg ? [...suchHg.querySelectorAll('.sk-e')] : []; el.forEach((e, i) => e.classList.toggle('an', i === suchAuswahl)); if (el[suchAuswahl]) el[suchAuswahl].scrollIntoView({ block: 'nearest' }); }
function sucheZu() { if (suchHg) { suchHg.remove(); suchHg = null; } }
function sucheAuf() {
  if (suchHg) return;
  suchHg = document.createElement('div'); suchHg.className = 'sk-hg';
  suchHg.innerHTML = `<div class="sk" role="dialog" aria-modal="true" aria-label="Suchen"><input type="search" class="sk-in" placeholder="Übung, Spieler, Spiel, Seite suchen …" aria-label="Suchen" autocomplete="off"><div class="sk-liste" role="listbox"></div><p class="note sk-fuss">↑ ↓ auswählen · Enter öffnen · Esc schließen</p></div>`;
  document.body.appendChild(suchHg);
  const inp = suchHg.querySelector('.sk-in');
  inp.addEventListener('input', () => sucheZeigen(inp.value));
  inp.addEventListener('keydown', e => {
    const el = [...suchHg.querySelectorAll('.sk-e')];
    if (e.key === 'ArrowDown') { e.preventDefault(); suchAuswahl = Math.min(el.length - 1, suchAuswahl + 1); sucheMarkieren(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); suchAuswahl = Math.max(0, suchAuswahl - 1); sucheMarkieren(); }
    else if (e.key === 'Enter') { e.preventDefault(); if (el[suchAuswahl]) el[suchAuswahl].click(); }
    else if (e.key === 'Escape') { e.preventDefault(); sucheZu(); }
  });
  suchHg.addEventListener('click', e => {
    if (e.target === suchHg) { sucheZu(); return; }
    if (e.target.closest('[data-skki]')) { sucheZu(); const k = document.querySelector('.fr-knopf'); if (k) k.click(); }
  });
  sucheZeigen(''); inp.focus();
}
// Treffer angeklickt: Suche schließen. Auf window (Erfassungsphase), weil manche Links (z. B. Spieler) das Ereignis früh anhalten.
addEventListener('click', e => {
  const a = suchHg && e.target.closest && e.target.closest('.sk-hg a.sk-e'); if (!a) return;
  const ziel = a.getAttribute('href');
  setTimeout(() => { sucheZu(); if (location.hash === ziel) render(); }, 0);
}, true);
document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'k' && !document.body.classList.contains('spielermodus')) { e.preventDefault(); suchHg ? sucheZu() : sucheAuf(); } });
document.addEventListener('click', e => { if (e.target.closest && e.target.closest('[data-suche11]')) { e.preventDefault(); sucheAuf(); } });""")

# Kopfzeile vor jede Seite
rep("""document.getElementById('main').innerHTML = R[k]() + evDialog();""", """document.getElementById('main').innerHTML = kopfzeile(k) + R[k]() + evDialog();""")

# ---- Aussehen ----
rep(".navsep { display: block; height: 1px; background: var(--line); margin: 8px 4px; }", r""".navsep { display: block; height: 1px; background: var(--line); margin: 8px 4px; }
/* Symbolleiste (Entwurf B) */
@media (min-width: 901px) {
  .app { grid-template-columns: 92px minmax(0, 1fr); background: linear-gradient(to right, var(--panel) 91px, var(--line) 91px 92px, var(--bg) 92px); }
  .side { padding: 14px 8px; align-items: stretch; gap: 2px; overflow: visible; }
  .side .brand { font-size: 22px; text-align: center; padding: 0 0 10px; }
  .side .team { display: none !important; }
  .nav { display: grid; gap: 2px; }
  .nav a.nb { position: relative; display: grid; justify-items: center; gap: 3px; padding: 9px 2px 7px; border-radius: 10px; color: var(--muted); font-size: 12px; font-weight: 600; text-align: center; }
  .nav a.nb:hover { background: var(--accent-soft); color: var(--ink); }
  .nav a.nb.on { background: var(--accent-soft); color: var(--accent); }
  .nav a.nb.on::before { content: ''; position: absolute; left: -8px; top: 10px; bottom: 10px; width: 3px; border-radius: 0 3px 3px 0; background: var(--accent); }
  .nav a.nb .badge { position: absolute; top: 4px; right: 12px; font-size: 11px; padding: 0 5px; }
  .side .konto-knopf { margin-top: auto; display: grid; justify-items: center; gap: 3px; padding: 9px 2px 7px; border: 0; border-radius: 10px; background: none; color: var(--muted); font: 600 12px var(--body, inherit); cursor: pointer; position: relative; }
  .side .konto-knopf:hover, .side.konto-offen .konto-knopf { background: var(--accent-soft); color: var(--ink); }
  .side .konto-knopf.warn::after { content: ''; position: absolute; top: 6px; right: 18px; width: 8px; height: 8px; border-radius: 50%; background: var(--warn); }
  .side .konto-pop { display: none; }
  .side.konto-offen .konto-pop { display: grid; gap: 8px; position: fixed; left: 100px; bottom: 14px; z-index: 950; width: 280px; max-height: calc(100vh - 28px); overflow: auto; background: var(--panel); border: 1px solid var(--line); border-radius: 12px; padding: 12px; box-shadow: 0 14px 40px rgba(0,0,0,.25); }
  .konto-pop .konto11 { border-top: 0; margin-top: 0; padding: 0; }
  .konto-pop .autor-legende { font-size: 13px; color: var(--muted); border-top: 1px solid var(--line); padding-top: 8px; }
  .side > .autor-legende, .side > .konto11 { display: none; }
}
@media (max-width: 900px) {
  .nav a.nb { display: inline-flex; align-items: center; gap: 6px; } .nav a.nb svg { width: 18px; height: 18px; }
  .side .konto-knopf, .side .konto-pop { display: none; }
}
/* Kopfzeile jeder Seite: Reiter, Suche, + Neu */
.kz11 { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; border-bottom: 1px solid var(--line); padding-bottom: 10px; margin-bottom: -6px; }
.kz-links { display: flex; align-items: center; gap: 10px; min-width: 0; flex-wrap: wrap; }
.kz-bereich { display: inline-flex; color: var(--accent); }
.kz-reiter { display: flex; gap: 4px; flex-wrap: wrap; }
.kz-reiter a { padding: 6px 12px; border-radius: 8px; color: var(--muted); text-decoration: none; font-weight: 600; }
.kz-reiter a:hover { background: var(--accent-soft); color: var(--ink); }
.kz-reiter a.on { background: var(--accent-soft); color: var(--accent); }
.kz-rechts { display: flex; align-items: center; gap: 8px; }
.kz-suche { display: inline-flex; align-items: center; gap: 8px; min-width: 260px; padding: 7px 10px; border: 1px solid var(--line); border-radius: 8px; background: var(--panel); color: var(--muted); font: inherit; font-size: 14px; cursor: pointer; text-align: left; }
.kz-suche span { flex: 1; } .kz-suche svg { width: 16px; height: 16px; }
.kz-suche kbd { font: 12px var(--body, inherit); border: 1px solid var(--line); border-radius: 4px; padding: 0 5px; }
.kz-suche:hover { border-color: var(--accent); color: var(--ink); }
details.kz-neu > summary { font-size: 14px; padding: 6px 12px; }
@media (max-width: 900px) { .kz-suche { min-width: 0; } .kz-suche span, .kz-suche kbd { display: none; } .kz-bereich { display: none; } }
body.spielermodus .kz11, body.betreuermodus .kz-neu { display: none !important; }
/* Suchfenster */
.sk-hg { position: fixed; inset: 0; z-index: 1900; background: rgba(10,20,15,.5); display: flex; justify-content: center; align-items: flex-start; padding: 10vh 12px 12px; }
.sk { width: min(620px, 100%); max-height: 76vh; display: flex; flex-direction: column; background: var(--panel); color: var(--ink); border: 1px solid var(--line); border-radius: 14px; box-shadow: 0 24px 60px rgba(0,0,0,.35); overflow: hidden; }
.sk-in { font: inherit; font-size: 17px; padding: 14px 16px; border: 0; border-bottom: 1px solid var(--line); background: transparent; color: var(--ink); outline: none; }
.sk-liste { overflow-y: auto; padding: 6px; display: grid; gap: 2px; }
.sk-e { display: grid; gap: 1px; padding: 8px 10px; border-radius: 8px; text-decoration: none; color: var(--ink); border: 0; background: none; font: inherit; text-align: left; cursor: pointer; }
.sk-e small { color: var(--muted); font-size: 12px; } .sk-e.an, .sk-e:hover { background: var(--accent-soft); }
.sk-fuss { margin: 0; padding: 8px 14px; border-top: 1px solid var(--line); font-size: 12px; }""")
open(p, 'w').write(s)
