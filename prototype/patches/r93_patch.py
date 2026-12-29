import sys
p = sys.argv[1]; s = open(p).read()
def rep(a, b, count=1):
    global s
    assert a in s, a[:110]
    s = s.replace(a, b) if count == 0 else s.replace(a, b, count)

# ---- Desktop-Kalender: Monat vorblättern blieb hängen ----
# weekStart = Montag vor dem 1.; „+3 Tage“ lag dann oft noch im Vormonat (z. B. 1. Januar 2027 ist ein Freitag).
# Montag der Woche mit dem 4. nehmen: dessen Donnerstag liegt immer im Monat.
rep("  state.weekStart = mondayOf(d.toISOString().slice(0,8)+'01'); render();",
    "  state.weekStart = mondayOf(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-04`); render();")

# ---- Spieler-App › Kalender: Umschalter Termine | Monat ----
rep("""  return `<button class="btn ghost small pw-kalabo" data-kalabo="1">📅 In meinen Kalender übernehmen</button><div class="pw-liste">${tage.map(iso => {
    const evs = events.filter(e => e.date === iso && sichtbar(e)).sort((a, b) => a.time.localeCompare(b.time));
    const ds = duties.filter(d => dienstOk(d) && dienstTage(d).includes(iso));
    return `<div class="pw-ktag ${iso === TODAY ? 'heute' : ''}"><div class="pw-kdatum"><b>${iso === TODAY ? 'Heute' : wochentag(iso)}</b><span class="note">${iso === TODAY ? wochentag(iso) + ', ' : ''}${fmt(iso)}</span></div>
      ${evs.map(e => `<div class="pw-ev t-${e.type}"><span class="pw-zeit">${e.time}</span><span>${e.type === 'gm' ? gameTitleH(e) + (e.res ? ' ' + ergPill(e) : '') : e.type === 'ev' ? esc(e.title) : 'Training'}<span class="note"> · ${esc(String(e.place || '').replace('Sportplatz ', ''))}</span></span>${pill(e)}</div>`).join('')}
      ${ds.map(d => `<div class="pw-ganz ${d.who.includes(ME) ? 'mein' : ''}"><span>${d.who.includes(ME) ? '★ ' : ''}${dienstText(d)}</span></div>`).join('')}
      ${!evs.length && !ds.length ? '<span class="note">Heute steht nichts an.</span>' : ''}</div>`; }).join('')}</div>`;
}""", """  const thema = e => e.type === 'tr' && e.unit && (settings.pv || {}).training && U(e.unit) ? U(e.unit).name : '';
  const tagKarte = iso => {
    const evs = events.filter(e => e.date === iso && sichtbar(e)).sort((a, b) => a.time.localeCompare(b.time));
    const ds = duties.filter(d => dienstOk(d) && dienstTage(d).includes(iso)).sort((a, b) => b.who.includes(ME) - a.who.includes(ME));
    return `<div class="pw-ktag ${iso === TODAY ? 'heute' : ''}"><div class="pw-kdatum"><b>${iso === TODAY ? 'Heute' : wochentag(iso)}</b><span class="note">${iso === TODAY ? wochentag(iso) + ', ' : ''}${fmt(iso)}</span></div>
      ${evs.map(e => `<div class="pw-ev t-${e.type}"><span class="pw-zeit">${e.time}</span><span>${e.type === 'gm' ? gameTitleH(e) + (e.res ? ' ' + ergPill(e) : '') : e.type === 'ev' ? esc(e.title) : 'Training'}${thema(e) ? `<span class="pw-thema">: ${esc(thema(e))}</span>` : ''}<span class="note"> · ${esc(String(e.place || '').replace('Sportplatz ', ''))}</span></span>${e.date >= TODAY ? pill(e) : ''}</div>`).join('')}
      ${ds.map(d => `<div class="pw-ganz ${d.who.includes(ME) ? 'mein' : ''}"><span>${d.who.includes(ME) ? '★ ' : ''}${dienstText(d)}</span>${d.who.includes(ME) ? '<span class="note">dein Dienst</span>' : ''}</div>`).join('')}
      ${!evs.length && !ds.length ? `<span class="note">${iso === TODAY ? 'Heute steht nichts an.' : 'Nichts eingetragen.'}</span>` : ''}</div>`; };
  const sicht = state.pvKalSicht === 'monat' ? 'monat' : 'liste';
  const umschalter = `<div class="seg pw-kalsicht"><button data-pvkalsicht="liste" class="${sicht === 'liste' ? 'on' : ''}">Termine</button><button data-pvkalsicht="monat" class="${sicht === 'monat' ? 'on' : ''}">Monat</button></div>`;
  const abo = `<button class="btn ghost small pw-kalabo" data-kalabo="1">📅 In meinen Kalender übernehmen</button>`;
  if (sicht === 'liste') return `${umschalter}${abo}<div class="pw-liste">${tage.map(tagKarte).join('')}</div>`;
  // Monatsansicht
  const d0 = new Date(TODAY.slice(0, 8) + '01T12:00:00'); d0.setMonth(d0.getMonth() + (state.pvMonat || 0));
  const m0 = `${d0.getFullYear()}-${String(d0.getMonth() + 1).padStart(2, '0')}-01`, mm = m0.slice(0, 7), start = mondayOf(m0);
  const MONATE = ['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'];
  let wahl = state.pvKalTag && state.pvKalTag.slice(0, 7) === mm ? state.pvKalTag : TODAY.slice(0, 7) === mm ? TODAY : null;
  if (!wahl) { for (let x = m0; x.slice(0, 7) === mm; x = addDays(x, 1)) if (events.some(e => e.date === x) || duties.some(d => dienstOk(d) && d.who.includes(ME) && dienstTage(d).includes(x))) { wahl = x; break; } }
  wahl = wahl || m0;
  let zellen = '';
  for (let i = 0; i < 42; i++) {
    const iso = addDays(start, i);
    if (i === 35 && iso.slice(0, 7) !== mm) break;
    const evs = events.filter(e => e.date === iso && sichtbar(e)).sort((a, b) => a.time.localeCompare(b.time));
    const meine = duties.filter(d => dienstOk(d) && d.who.includes(ME) && dienstTage(d).includes(iso));
    const kurz = evs.map(e => `<span class="pw-mchip t-${e.type}">${e.type === 'gm' ? `${(REAL.crests || {})[e.opp] ? crest(e.opp, 'sm') : ''}${esc(e.opp)}` : e.type === 'ev' ? esc(e.title) : esc(thema(e) || 'Training')}</span>`)
      .concat(meine.map(d => `<span class="pw-mchip dienst">★ ${esc(d.title.split(' (')[0])}</span>`));
    const weg = abw(iso);
    zellen += `<button type="button" class="pw-mtag ${iso.slice(0, 7) !== mm ? 'aus' : ''} ${iso === TODAY ? 'heute' : ''} ${iso === wahl ? 'wahl' : ''} ${weg ? 'abw' : ''}" data-pvkaltag="${iso}" aria-label="${wochentag(iso)} ${fmt(iso)}${evs.length ? ', ' + evs.length + ' Termine' : ''}"><span class="pw-mnum">${+iso.slice(8)}</span>${kurz.slice(0, 3).join('')}${kurz.length > 3 ? `<span class="pw-mmehr">+${kurz.length - 3}</span>` : ''}</button>`;
  }
  return `${umschalter}
    <div class="pw-kopf"><button class="ib" data-pvmonat="-1" aria-label="Voriger Monat">‹</button><b>${MONATE[d0.getMonth()]} ${d0.getFullYear()}</b><button class="ib" data-pvmonat="1" aria-label="Nächster Monat">›</button></div>
    <div class="pw-monat">${['Mo','Di','Mi','Do','Fr','Sa','So'].map(x => `<span class="pw-mh">${x}</span>`).join('')}${zellen}</div>
    ${state.pvMonat ? '<button class="btn ghost small" data-pvmonat="0" style="justify-self:start">Zurück zu heute</button>' : ''}
    ${tagKarte(wahl)}${abo}`;
}
document.addEventListener('click', ev => {
  const b = ev.target.closest && ev.target.closest('[data-pvkalsicht],[data-pvmonat],[data-pvkaltag]');
  if (!b) return;
  if (b.dataset.pvkalsicht) state.pvKalSicht = b.dataset.pvkalsicht;
  else if (b.dataset.pvmonat !== undefined) { const n = +b.dataset.pvmonat; state.pvMonat = n === 0 ? 0 : (state.pvMonat || 0) + n; state.pvKalTag = null; }
  else state.pvKalTag = b.dataset.pvkaltag;
  render();
});""")
rep(".pw-liste { display: grid;", """.pw-kalsicht { justify-self: start; } .pw-thema { color: var(--muted); }
.pw-monat { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 3px; }
.pw-mh { font-size: 11px; color: var(--muted); text-align: center; padding-bottom: 2px; }
.pw-mtag { display: flex; flex-direction: column; gap: 2px; align-items: stretch; min-height: 62px; padding: 3px; border: 1px solid var(--line); border-radius: 7px; background: var(--panel); color: inherit; font: inherit; text-align: left; cursor: pointer; overflow: hidden; }
.pw-mtag.aus { opacity: .4; } .pw-mtag.heute { border-color: #86efac; } .pw-mtag.wahl { outline: 2px solid var(--accent); outline-offset: -1px; }
.pw-mtag.abw { background: repeating-linear-gradient(135deg, transparent 0 6px, color-mix(in srgb, var(--muted) 12%, transparent) 6px 8px), var(--panel); }
.pw-mnum { font-size: 11px; font-weight: 700; }
.pw-mchip { display: block; font-size: 9.5px; line-height: 1.25; padding: 1px 3px; border-radius: 3px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; background: color-mix(in srgb, var(--ev) 22%, transparent); }
.pw-mchip.t-tr { background: color-mix(in srgb, var(--tr) 25%, transparent); } .pw-mchip.t-gm { background: color-mix(in srgb, var(--game) 25%, transparent); }
.pw-mchip.dienst { background: color-mix(in srgb, var(--warn) 28%, transparent); }
.pw-mchip .crest { width: 10px !important; height: 10px !important; margin-right: 2px !important; vertical-align: -1px !important; font-size: 0 !important; }
.pw-mmehr { font-size: 9.5px; color: var(--muted); }
.pw-liste { display: grid;""")
open(p, 'w').write(s)
