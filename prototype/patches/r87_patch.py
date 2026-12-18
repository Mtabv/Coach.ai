import sys
p = sys.argv[1]; s = open(p).read()
def rep(a, b, count=1):
    global s
    assert a in s, a[:110]
    s = s.replace(a, b) if count == 0 else s.replace(a, b, count)

# ---- Aufgaben zeigen, wo genau etwas zu tun ist ----
# Jede Aufgabe kennt ihre Stellen: [Seiten, Auswahl, umrandeter Kasten]. Auf diesen Seiten wird der Kasten
# rot-orange umrandet (Farbe der Zahl). Ein Klick auf die Aufgabe im Dashboard springt genau dorthin.

rep("const L = [], add = (b, t, titel, sub, a) => L.push({ b, t, titel, sub, a });",
    "const L = [], add = (b, t, titel, sub, a, z = []) => L.push({ b, t, titel, sub, a, z });")

# Nachbereitung: Noten, Fragebogen/Prinzipien – je nachdem, was fehlt; im Spieltag die Spielkarte
rep("""`href="#spiel-nachbereitung" data-setpost="${g.id}"`));""",
    """`href="#spiel-nachbereitung" data-setpost="${g.id}"`, (() => { const pp = postProgress(g), z = [['spieltag', `[data-setpost="${g.id}"]`, 'details.gd']];
        const hier = 'spiel-nachbereitung', zeigt = () => { const e = EV(state.post); return (e && gespielt(e) ? e : letztesSpiel() || {}).id === g.id; };
        if (pp.noten < Math.max(1, Math.ceil(pp.einsatz * 0.8))) z.push([hier, '#pub', '.card', zeigt]);
        if (!pp.frage && !pp.prinz) { z.push([hier, `[data-text="nb-sp-${g.id}"]`, '.card', zeigt]); z.push([hier, `[data-rate^="${g.id}|"]`, '.card', zeigt]); }
        return z; })()));""")

# Vorbereitung: Kader, Auftrag, Fragebogen – je nachdem, was fehlt; im Spieltag die Spielkarte
rep("""`href="#spiel-vorbereitung" data-setgame="${nx.id}"`); }""",
    """`href="#spiel-vorbereitung" data-setgame="${nx.id}"`, (() => { const z = [['spieltag', `[data-setgame="${nx.id}"]`, 'details.gd']];
        const hier = 'spiel-vorbereitung', zeigt = () => { const e = EV(state.game); return (e && !gespielt(e) ? e : nextGame() || {}).id === nx.id; };
        const leer = k => !String(state.texts[k + '-' + nx.id] ?? '').trim();
        if (QA.some(([k]) => leer('a-' + k))) z.push([hier, '#inc-s-gegner', '.slide', zeigt]);
        if (QE.filter(([k]) => k !== 'u1_grundordnung').some(([k]) => leer('e-' + k))) z.push([hier, '#inc-s-plan', '.slide', zeigt]);
        if (leer('d-botschaft') || leer('d-motto')) z.push([hier, '#inc-s-auftrag', '.slide', zeigt]);
        if (!pp.kader) z.push([hier, '#inc-s-kader', '.slide', zeigt]);
        return z; })()); }""")

# Training: Karte im Reiter „Aktuell“, Termin im Kalender, Einheit auf der Trainingsseite
rep("""`href="#einheit" data-settrain="${e.id}"`));""",
    """`href="#einheit" data-settrain="${e.id}"`, [['training', `.tcard [data-settrain="${e.id}"]`, '.tcard'], ['training|woche|dashboard|kalender', `.ev.tr[data-open="${e.id}"]`, '.ev'],
        ['einheit', `[data-suggest="${e.id}"]`, '.card']]));""")

# Gesprächsimpulse, geplante Gespräche, Gesprächsrunden
rep("""`Gesprächsimpuls: ${m.title}`, m.sub, `href="${m.href}" ${m.attrs || ''}`));""",
    """`Gesprächsimpuls: ${m.title}`, m.sub, `href="${m.href}" ${m.attrs || ''}`, [['kommunikation', `.komgrid a.msg[data-talk="${m.p.id}|${m.code}"]`, 'a']]));""")
rep("""`href="#gespraech" data-talk="${pid}|${x.code}"`)));""",
    """`href="#gespraech" data-talk="${pid}|${x.code}"`, [['kommunikation|gespraeche', `[data-talk="${pid}|${x.code}"]`, 'a']])));""")
rep("""`${ps.length} Gespräche. Jetzt Termine planen?`, 'href="#kommunikation" data-komtab="gespraeche"'); });""",
    """`${ps.length} Gespräche. Jetzt Termine planen?`, 'href="#kommunikation" data-komtab="gespraeche"', [['kommunikation|gespraeche', `[data-talk$="|serie-${x.id}"]`, '.card']]); });""")

# Einstellungen: Kleidung
rep("""'Auswärtskleidung hinterlegen', 'fehlt noch für das Dossier', 'href="#einstellungen" data-settab="spieltag"');""",
    """'Auswärtskleidung hinterlegen', 'fehlt noch für das Dossier', 'href="#einstellungen" data-settab="spieltag"', [['einstellungen', '[data-kit="Auswärts"]', '.card']]);""")
rep("""'Aufwärmkleidung hinterlegen', 'fehlt noch für das Dossier', 'href="#einstellungen" data-settab="spieltag"');""",
    """'Aufwärmkleidung hinterlegen', 'fehlt noch für das Dossier', 'href="#einstellungen" data-settab="spieltag"', [['einstellungen', '[data-warm]', '.card']]);""")

# Aufwärmkleidung „noch nicht hinterlegt“ zählt auch als offen
rep("if (!String(settings.warmup || '').trim())", "if (!String(settings.warmup || '').trim() || /^noch nicht/.test(String(settings.warmup)))")

# Liste im Dashboard: Klick merkt sich die Aufgabe, damit die Zielseite dorthin springt
rep("""${L.map(x => `<a class="aufg" ${x.a}>""", """${L.map(x => `<a class="aufg" ${x.a} data-aufg11="${esc(ohneTags(x.titel))}">""")

rep("/** Zuletzt besuchter Reiter je Bereich:", r"""/** Stellen offener Aufgaben auf der aktuellen Seite rot-orange umranden; nach Klick auf eine Aufgabe dorthin springen. */
let aufgSprung = null;
function aufgStellen(k, nur) {
  const out = [];
  aufgaben().forEach(x => { if (nur && ohneTags(x.titel) !== nur) return;
    (x.z || []).forEach(([seiten, sel, nah, wenn]) => {
      if (!seiten.split('|').includes(k) || (wenn && !wenn())) return;
      let els = []; try { els = [...document.querySelectorAll('#main ' + sel)]; } catch (e) { return; }
      els.filter(el => !el.closest('.kz11, .aufg11')).forEach(el => { const c = (nah && el.closest(nah)) || el; if (!out.some(o => o.c === c)) out.push({ c, el, titel: ohneTags(x.titel) }); });
    }); });
  return out;
}
function zieleMarkieren(k) {
  if (k === 'dashboard' && !aufgSprung) return;
  const L = aufgStellen(k);
  L.forEach(({ c, titel }) => { c.classList.add('aufg-ziel'); if (!c.title) c.title = 'Offene Aufgabe: ' + titel; });
  if (!aufgSprung) return;
  const t = aufgSprung; aufgSprung = null;
  const hin = aufgStellen(k, t)[0]; if (!hin) return;
  const c = hin.c;
  // Ein zugeklapptes Spiel im Spieltag aufklappen
  if (c.tagName === 'DETAILS') c.open = true;
  setTimeout(() => {
    c.scrollIntoView({ block: 'center', behavior: 'smooth' });
    c.classList.remove('aufg-blink'); void c.offsetWidth; c.classList.add('aufg-blink');
    const felder = [...c.querySelectorAll('input:not([type=checkbox]):not([type=color]):not([type=file]), textarea, select')].filter(f => !f.disabled && f.offsetParent);
    const f = felder.find(f => !String(f.value || '').trim() || f.value === '–' || /^noch (offen|nicht)/.test(f.value)) || (c.matches('a, .ev') ? null : felder[0]);
    if (f) { f.focus({ preventScroll: true }); if (f.select && /^noch (offen|nicht)/.test(f.value)) f.select(); }
  }, 60);
}
document.addEventListener('click', e => {
  const a = e.target.closest && e.target.closest('a[data-aufg11]'); if (!a) return;
  aufgSprung = a.dataset.aufg11;
  // Gleiche Adresse: es gibt keinen Seitenwechsel, also selbst neu zeichnen
  if (a.getAttribute('href') === location.hash) setTimeout(() => render(), 0);
}, true);

/** Zuletzt besuchter Reiter je Bereich:""")

rep("document.getElementById('main').innerHTML = kopfzeile(k) + R[k]() + evDialog(); kzHoehe();",
    "document.getElementById('main').innerHTML = kopfzeile(k) + R[k]() + evDialog(); kzHoehe(); try { zieleMarkieren(k); } catch (e) { console.warn('Aufgaben-Stellen', e); }")

rep(".neu11-blink { animation: neu11 .9s ease-out 2; }", """.neu11-blink { animation: neu11 .9s ease-out 2; }
/* Kasten mit offener Aufgabe: rot-orange wie die Zahl */
.aufg-ziel { outline: 2px solid var(--game) !important; outline-offset: 2px; }
a.dlink.aufg-ziel, a.aufg-ziel, .ev.aufg-ziel { outline-offset: 0; }
@keyframes aufg11 { 0% { box-shadow: 0 0 0 0 var(--game); } 100% { box-shadow: 0 0 0 12px transparent; } }
.aufg-blink { animation: aufg11 .9s ease-out 2; }""")

# ---- Unterseiten: richtiger Pfad oben und „‹ Zurück“ ----
# Gespräch: Pfad danach, woher man kam (Übersicht der Kommunikation, Spielergespräche, Kader, Dashboard)
rep("if (d.talk) { const [pid, code] = d.talk.split('|'); state.talk = {pid, code}; state.flash = null; }",
    "if (d.talk) { const [pid, code] = d.talk.split('|'); state.talk = {pid, code}; state.flash = null; state.talkVon = (location.hash.slice(1) === 'kommunikation' && (state.komTab || 'uebersicht') === 'uebersicht') ? 'uebersicht' : location.hash.slice(1); }")
rep("""<div class="crumb"><a href="#kommunikation" data-komtab="gespraeche">Kommunikation</a> › ${p.gruppe ? 'Gespräch mit' : 'Spielergespräch mit'} ${esc(p.name)}</div>""",
    """<div class="crumb">${({uebersicht: '<a href="#kommunikation" data-komtab="uebersicht">Kommunikation</a>', dashboard: '<a href="#dashboard">Dashboard</a>', kader: '<a href="#kader">Kader</a>', spieler: '<a href="#kader">Kader</a> › <a href="#spieler">' + esc(p.name) + '</a>'})[state.talkVon] || '<a href="#kommunikation" data-komtab="gespraeche">Spielergespräche</a>'} › ${p.gruppe ? 'Gespräch mit' : 'Spielergespräch mit'} ${esc(p.name)}</div>""")
# Reiter oben passend dazu: aus der Übersicht kommend ist „Kommunikation“ aktiv
rep("if (k === 'gespraeche' || k === 'gespraech') return B.tabs.find(([t, , f, w]) => t === 'kommunikation' && w === 'gespraeche') || null;",
    "if (k === 'gespraeche' || k === 'gespraech') return B.tabs.find(([t, , f, w]) => t === 'kommunikation' && w === (k === 'gespraech' && state.talkVon === 'uebersicht' ? 'uebersicht' : 'gespraeche')) || null;")

# „‹ Zurück“ vor jedem Pfad, sobald es innerhalb von 11Plan eine vorige Seite gibt
rep("window.addEventListener('hashchange', render);", r"""const seitenVerlauf = [location.hash];
window.addEventListener('hashchange', () => { const h = location.hash, n = seitenVerlauf.length;
  if (n > 1 && seitenVerlauf[n - 2] === h) seitenVerlauf.pop(); else seitenVerlauf.push(h); });
window.addEventListener('hashchange', render);
document.addEventListener('click', e => { if (e.target.closest && e.target.closest('[data-zurueck11]')) { e.preventDefault(); history.back(); } });""")
rep("try { zieleMarkieren(k); } catch (e) { console.warn('Aufgaben-Stellen', e); }",
    "try { zieleMarkieren(k); } catch (e) { console.warn('Aufgaben-Stellen', e); } { const cr = document.querySelector('#main .crumb'); if (cr && typeof seitenVerlauf !== 'undefined' && seitenVerlauf.length > 1) cr.insertAdjacentHTML('afterbegin', '<button type=\"button\" class=\"crumb-zurueck\" data-zurueck11=\"1\">‹ Zurück</button>'); }")
rep(".crumb a { color: var(--accent); }", """.crumb a { color: var(--accent); }
.crumb-zurueck { font: inherit; font-size: 13px; border: 1px solid var(--line); background: var(--panel); color: var(--ink); border-radius: 8px; padding: 2px 10px; margin-right: 10px; cursor: pointer; }
.crumb-zurueck:hover { border-color: var(--accent); color: var(--accent); }""")

open(p, 'w').write(s)
