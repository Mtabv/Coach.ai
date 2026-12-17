/**
 * Termine löschen mit der Frage „Team benachrichtigen?“.
 *
 * - In der Trainingseinheit (#einheit) steht unten „Diese Trainingseinheit löschen“.
 * - „Termin löschen“ im Terminformular fragt ebenfalls nach.
 * Benachrichtigen heißt: Mitteilung an jeden Spieler im Kader; der Server schickt daraus eine Push-Nachricht.
 */
type Obj = Record<string, unknown>;
interface Termin { id: string; date: string; time?: string; type: string; title?: string; opp?: string; home?: boolean }

const global = (n: string): unknown => { try { return (0, eval)(n); } catch { return undefined; } };
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const state = () => (global('state') ?? {}) as Obj;
const neuZeichnen = () => { const r = global('render'); if (typeof r === 'function') r(); };
const WT = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const tag = (iso: string) => `${WT[new Date(`${iso}T12:00:00`).getDay()]} ${iso.slice(8, 10)}.${iso.slice(5, 7)}.`;

function hinweis(text: string) {
  const el = document.createElement('div');
  el.className = 'hinweis11'; el.setAttribute('role', 'status'); el.textContent = text;
  document.body.appendChild(el); setTimeout(() => el.remove(), 5000);
}

export function terminName(e: Termin) {
  if (e.type === 'tr') return `Training ${tag(e.date)}${e.time ? `, ${e.time} Uhr` : ''}`;
  if (e.type === 'gm') return `Spiel ${e.home === false ? 'bei' : 'gegen'} ${e.opp ?? ''} am ${tag(e.date)}`;
  return `„${e.title ?? 'Termin'}“ am ${tag(e.date)}`;
}

/** Aktive Spieler am Datum (ohne inaktiv gesetzte), für Mitteilungen. */
export function spielerIds(iso?: string): string[] {
  const players = (global('players') as { id: string }[] | undefined) ?? [];
  const aktiv = global('spielerAktiv') as ((p: { id: string }, iso?: string) => boolean) | undefined;
  return players.filter((p) => (typeof aktiv === 'function' ? aktiv(p, iso) : true)).map((p) => String(p.id));
}

/** Mitteilung an die genannten Spieler in den Stand schreiben; beim Speichern geht sie per Push raus. */
export function mitteilen(an: string[], text: string, titel = 'Nachricht an das Team') {
  const gesendet = global('sentMsgs') as Obj[] | undefined;
  if (Array.isArray(gesendet)) {
    const d = new Date();
    gesendet.unshift({ title: titel, text, when: `${d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' })}. ${d.toTimeString().slice(0, 5)}`.replace('..', '.'), channel: `Push an ${an.length} Spieler` });
  }
  const st = state();
  const liste = (Array.isArray(st.notices) ? st.notices : (st.notices = [])) as Obj[];
  const html = esc(text).replace(/\n/g, '<br>');
  for (const pid of an) liste.push({ id: 'n' + Date.now() + Math.random().toString(36).slice(2, 6), to: pid, text: html, at: new Date().toISOString() });
}

/**
 * Fragt, ob gelöscht werden soll und ob das Team eine Nachricht bekommt.
 * Ergebnis: null = abgebrochen, sonst der Nachrichtentext (leer = niemand benachrichtigen).
 */
export function loeschenFragen(titel: string, erklaerung: string, vorschlag: string, knopf = 'Löschen'): Promise<string | null> {
  return new Promise((fertig) => {
    const bg = document.createElement('div');
    bg.className = 'tz-dialog-bg';
    bg.innerHTML = `<div class="tz-dialog card" role="dialog" aria-modal="true" aria-labelledby="tzd-t">
      <h3 id="tzd-t">${esc(titel)}</h3>
      <p class="sub">${esc(erklaerung)}</p>
      <p><b>Soll das Team benachrichtigt werden?</b> Dann bekommen alle Spieler diese Nachricht in der Spieler-App und als Push:</p>
      <textarea class="f" rows="3" aria-label="Nachricht an das Team">${esc(vorschlag)}</textarea>
      <div class="tz-dialog-k">
        <button class="btn ghost" data-w="abbrechen">Abbrechen</button>
        <button class="btn ghost" data-w="still">${esc(knopf)}, ohne Nachricht</button>
        <button class="btn" data-w="info">${esc(knopf)} und Team benachrichtigen</button>
      </div></div>`;
    const zu = (wert: string | null) => { bg.remove(); document.removeEventListener('keydown', taste); fertig(wert); };
    const taste = (e: KeyboardEvent) => { if (e.key === 'Escape') zu(null); };
    document.addEventListener('keydown', taste);
    bg.addEventListener('click', (e) => {
      if (e.target === bg) return zu(null);
      const w = (e.target as HTMLElement).closest<HTMLElement>('[data-w]')?.dataset.w;
      if (w === 'abbrechen') zu(null);
      else if (w === 'still') zu('');
      else if (w === 'info') {
        const t = bg.querySelector('textarea')!.value.trim();
        if (!t) { bg.querySelector('textarea')!.focus(); return; }
        zu(t);
      }
    });
    document.body.appendChild(bg);
    (bg.querySelector('[data-w=still]') as HTMLElement).focus();
  });
}

/** Termin aus dem Kalender nehmen, mit seinen Diensten (wie „Termin löschen“ im Formular). */
function terminEntfernen(id: string): Termin | null {
  const events = global('events') as Termin[] | undefined, duties = global('duties') as { ev?: string }[] | undefined;
  if (!events) return null;
  const i = events.findIndex((x) => x.id === id);
  if (i < 0) return null;
  const [t] = events.splice(i, 1);
  if (duties) for (let j = duties.length - 1; j >= 0; j--) if (duties[j].ev === id) duties.splice(j, 1);
  return t;
}

async function loeschen(id: string, danach: () => void) {
  const events = global('events') as Termin[] | undefined;
  const e = events?.find((x) => x.id === id);
  if (!e) return;
  const name = terminName(e);
  const text = await loeschenFragen(`${name} löschen?`, 'Der Termin verschwindet aus dem Kalender, der Trainingsplanung und der Spieler-App. Über Einstellungen › Änderungen lässt er sich wiederherstellen.',
    e.type === 'tr' ? `Das ${name} fällt aus.` : `${name.replace(/^„/, 'Der Termin „')} fällt aus.`);
  if (text === null) return;
  terminEntfernen(id);
  if (text) mitteilen(spielerIds(e.date), text, `${name} fällt aus`);
  danach();
  hinweis(`${name} gelöscht${text ? ', das Team wird benachrichtigt' : ''}.`);
}

const CSS = `
  .tz-dialog-bg { position: fixed; inset: 0; background: rgba(0,0,0,.45); z-index: 1000; display: grid; place-items: center; padding: 16px; }
  .tz-dialog { max-width: 520px; width: 100%; gap: 10px; box-shadow: 0 10px 40px rgba(0,0,0,.3); }
  .tz-dialog h3 { margin: 0; } .tz-dialog p { margin: 0; }
  .tz-dialog textarea { width: 100%; box-sizing: border-box; resize: vertical; font: inherit; }
  .tz-dialog-k { display: flex; gap: 8px; justify-content: flex-end; flex-wrap: wrap; }
  .tz-loeschen { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; margin-top: 14px; }
  @media (max-width: 900px) { .tz-dialog-k .btn { flex: 1 1 100%; } }
`;

export function loeschenStarten() {
  // Für die Taktiktafel: „Für Spieler freigeben“ mit der Frage, ob das Team benachrichtigt wird
  (window as unknown as { __11planFreigabe?: unknown }).__11planFreigabe = async (was: string): Promise<boolean> => {
    const t = await loeschenFragen(`„${was}“ für die Spieler freigeben?`, 'Die Spieler sehen es dann in der Spieler-App unter „Taktik“ und können die Abläufe abspielen, aber nichts ändern. Die Notiz bleibt beim Trainerteam.',
      `Neu in der Spieler-App unter „Taktik“: ${was}. Schaut es euch bitte vor dem nächsten Training an.`, 'Freigeben');
    if (t === null) return false;
    if (t) mitteilen(spielerIds(), t, 'Neue Taktik freigegeben');
    return true;
  };
  const R = global('R') as Record<string, () => string> | undefined;
  if (!R || typeof R.einheit !== 'function') return;
  const css = document.createElement('style'); css.textContent = CSS; document.head.appendChild(css);
  const einheit = R.einheit;
  R.einheit = () => {
    const html = einheit();
    const EV = global('EV') as ((id: unknown) => Termin | undefined) | undefined, naechste = global('nextTrainings') as ((n: number) => Termin[]) | undefined;
    const e = EV?.(state().trainEv) ?? naechste?.(1)[0];
    if (!e) return html;
    return `${html}<div class="card tz-loeschen"><span class="note">Fällt das Training aus oder ist es doppelt angelegt?</span><button class="btn ghost small" data-tzevloeschen="${esc(e.id)}">Diese Trainingseinheit löschen</button></div>`;
  };
  // Erfassen vor der Seite: eigene Abfrage statt der einfachen Bestätigung
  document.addEventListener('click', (ev) => {
    const b = (ev.target as HTMLElement).closest<HTMLElement>('[data-tzevloeschen],[data-evdel]');
    if (!b) return;
    ev.preventDefault(); ev.stopImmediatePropagation();
    if (b.dataset.tzevloeschen) {
      void loeschen(b.dataset.tzevloeschen, () => {
        const naechste = global('nextTrainings') as ((n: number) => Termin[]) | undefined;
        state().trainEv = naechste?.(1)[0]?.id ?? null;
        location.hash = 'training'; neuZeichnen();
      });
    } else void loeschen(b.dataset.evdel!, () => { state().evForm = null; neuZeichnen(); });
  }, true);
}
