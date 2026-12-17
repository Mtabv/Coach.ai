/**
 * Änderungsprotokoll der Teamzentrale.
 *
 * Bei jedem Speichern wird der alte mit dem neuen Stand verglichen und in einzelne Änderungen zerlegt:
 * ein Termin, eine Abwesenheit, die Zu- und Absagen eines Termins, die Noten eines Spiels, ein Text …
 * Jede Änderung hat einen Pfad, den Wert vorher und nachher. Damit lässt sie sich einzeln zurückdrehen,
 * ohne spätere Änderungen an anderen Stellen anzufassen.
 */
type Obj = Record<string, unknown>;
export type Daten = Obj & { state?: Obj };

/** Ein Schritt im Pfad: Schlüssel eines Objekts oder Eintrag einer Liste mit dieser id. */
export type Schritt = string | { id: string };
export interface Aenderung {
  pfad: Schritt[];
  /** undefined = gab es vorher nicht */
  vorher?: unknown;
  /** undefined = gibt es nachher nicht mehr */
  nachher?: unknown;
  /** Position in der Liste (für das Wiederherstellen gelöschter Einträge) */
  index?: number;
}

const isObj = (v: unknown): v is Obj => Object.prototype.toString.call(v) === '[object Object]';
const arr = <T = Obj>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
export const gleich = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const kopie = <T>(v: T): T => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
const hatIds = (v: unknown): v is Obj[] => Array.isArray(v) && v.length > 0 && v.every((x) => isObj(x) && (typeof x.id === 'string' || typeof x.id === 'number'));

/** Nicht protokolliert: Kader (kommt von FuPa), Autorenstempel, Mitteilungen, Bilder. */
const OHNE = new Set(['kaderNamen', 'players']);
const OHNE_STATE = new Set(['autoren', 'notices', 'imgs', 'kitPhoto']);

function listeVergleichen(pfad: Schritt[], a: unknown, b: unknown, out: Aenderung[]) {
  const alt = arr(a), neu = arr(b);
  const am = new Map(alt.map((x, i) => [String(x.id), { x, i }])), nm = new Map(neu.map((x, i) => [String(x.id), { x, i }]));
  for (const [id, { x, i }] of am) if (!nm.has(id)) out.push({ pfad: [...pfad, { id }], vorher: kopie(x), index: i });
  for (const [id, { x, i }] of nm) {
    const v = am.get(id);
    if (!v) out.push({ pfad: [...pfad, { id }], nachher: kopie(x), index: i });
    else if (!gleich(v.x, x)) out.push({ pfad: [...pfad, { id }], vorher: kopie(v.x), nachher: kopie(x) });
  }
}

/** Vergleicht einen Wert; `tiefe` sagt, wie viele Ebenen von Objekten noch aufgeteilt werden. */
function vergleichen(pfad: Schritt[], a: unknown, b: unknown, tiefe: number, out: Aenderung[]) {
  if (gleich(a, b)) return;
  if (a !== undefined && b !== undefined && (hatIds(a) || hatIds(b)) && Array.isArray(a) && Array.isArray(b) && (a.length === 0 || hatIds(a)) && (b.length === 0 || hatIds(b))) {
    listeVergleichen(pfad, a, b, out); return;
  }
  if (tiefe > 0 && isObj(a) && isObj(b)) {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) vergleichen([...pfad, k], a[k], b[k], tiefe - 1, out);
    return;
  }
  out.push({ pfad, ...(a === undefined ? {} : { vorher: kopie(a) }), ...(b === undefined ? {} : { nachher: kopie(b) }) });
}

/** Alle Änderungen zwischen zwei Ständen der Teamzentrale. */
export function aenderungenErmitteln(alt: Daten | null, neu: Daten): Aenderung[] {
  const out: Aenderung[] = [];
  const a: Daten = alt ?? {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(neu)])) {
    if (OHNE.has(k)) continue;
    if (k === 'state') {
      const sa = isObj(a.state) ? a.state : {}, sn = isObj(neu.state) ? neu.state : {};
      for (const s of new Set([...Object.keys(sa), ...Object.keys(sn)])) if (!OHNE_STATE.has(s)) vergleichen(['state', s], sa[s], sn[s], 1, out);
    } else vergleichen([k], a[k], neu[k], 1, out);
  }
  return out;
}

// ---------------------------------------------------------------- Lesen und Setzen über einen Pfad

export function lesen(d: unknown, pfad: Schritt[]): unknown {
  let cur: unknown = d;
  for (const s of pfad) {
    if (typeof s === 'string') cur = isObj(cur) ? cur[s] : undefined;
    else cur = arr(cur).find((x) => String(x.id) === s.id);
    if (cur === undefined) return undefined;
  }
  return cur;
}

/** Setzt den Wert am Pfad (undefined = entfernen). Fehlende Zwischenstufen werden angelegt. */
export function setzen(d: Obj, pfad: Schritt[], wert: unknown, index?: number) {
  let cur: unknown = d;
  for (let i = 0; i < pfad.length - 1; i++) {
    const s = pfad[i], next = pfad[i + 1], leer = () => (typeof next === 'string' ? {} : []);
    if (typeof s === 'string') {
      const o = cur as Obj;
      if (!isObj(o[s]) && !Array.isArray(o[s])) o[s] = leer();
      cur = o[s];
    } else {
      const l = cur as Obj[];
      let x = l.find((y) => String(y.id) === s.id);
      if (!x) { x = { id: s.id }; l.push(x); }
      cur = x;
    }
  }
  const s = pfad[pfad.length - 1];
  if (typeof s === 'string') {
    const o = cur as Obj;
    if (wert === undefined) delete o[s]; else o[s] = kopie(wert);
    return;
  }
  const l = cur as Obj[], i = l.findIndex((y) => String(y.id) === s.id);
  if (wert === undefined) { if (i >= 0) l.splice(i, 1); return; }
  if (i >= 0) l[i] = kopie(wert) as Obj;
  else l.splice(Math.min(index ?? l.length, l.length), 0, kopie(wert) as Obj);
}

// ---------------------------------------------------------------- Beschreibung in normaler Sprache

const WT = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
export const tagText = (iso: unknown) => {
  const s = String(iso ?? '');
  if (!/^\d{4}-\d{2}-\d{2}/.test(s)) return s;
  return `${WT[new Date(`${s.slice(0, 10)}T12:00:00Z`).getUTCDay()]} ${s.slice(8, 10)}.${s.slice(5, 7)}.`;
};

/** „Training Fr 19.12.“, „Spiel gegen KSV (So 14.12.)“, „Termin „Weihnachtsfeier“ (Sa 20.12.)“ */
export function terminText(e: Obj | undefined, id?: string): string {
  if (!e) return id ? `Termin ${id}` : 'Termin';
  if (e.type === 'tr') return `${e.extra && e.title ? `„${e.title}“` : 'Training'} ${tagText(e.date)}`;
  if (e.type === 'gm') return `Spiel ${e.home === false ? 'bei' : 'gegen'} ${e.opp ?? '?'} (${tagText(e.date)})`;
  return `Termin „${e.title ?? ''}“ (${tagText(e.date)})`;
}

const BEREICHE: Record<string, string> = {
  att: 'Zu- und Absagen', grades: 'Noten', guests: 'Gastspieler', rides: 'Fahrgemeinschaften', squad: 'Kader',
  aufst: 'Aufstellung', review: 'Nachbereitung', trRating: 'Trainingsbewertung', plan: 'Spieltagsplan', travel: 'Anreise',
  released: 'Freigabe', pv: 'Spielersicht', texts: 'Text', zusage: 'Zusagen für die Saison', rueckennummern: 'Rückennummer', kapitaene: 'Kapitäne', tafeln: 'Taktiktafel', standards: 'Standards (Taktiktafel)', probespieler: 'Probespieler', inaktiv: 'Inaktive Spieler',
};
const LISTEN: Record<string, string> = {
  absences: 'Abwesenheit', duties: 'Dienst', units: 'Einheit', exercises: 'Übung', principles: 'Prinzip', todos: 'Aufgabe',
  comments: 'Kommentar', blocks: 'Block', facts: 'Fakt', sentMsgs: 'Nachricht', talkSeries: 'Gesprächsreihe',
};

/** Kurzer Satz für eine Änderung, z. B. „Training Fr 19.12. gelöscht“. Namen und Termine aus beiden Ständen. */
export function beschreiben(x: Aenderung, alt: Daten | null, neu: Daten): string {
  const verb = x.vorher === undefined ? 'angelegt' : x.nachher === undefined ? 'gelöscht' : 'geändert';
  const wert = (x.nachher ?? x.vorher) as Obj | undefined;
  const ev = (id: string) => (arr(neu.events).find((e) => String(e.id) === id) ?? arr(alt?.events).find((e) => String(e.id) === id)) as Obj | undefined;
  const namen = { ...(isObj(alt?.kaderNamen) ? alt!.kaderNamen : {}), ...(isObj(neu.kaderNamen) ? neu.kaderNamen : {}) } as Obj;
  const spieler = (pid: unknown) => String(namen[String(pid)] ?? pid ?? '');
  const [a, b] = x.pfad;
  if (a === 'events' && typeof b === 'object') return `${terminText(wert, b.id)} ${verb}`;
  if (a === 'state' && typeof b === 'string') {
    const k = x.pfad[2], name = BEREICHE[b] ?? `Bereich „${b}“`;
    if (typeof k === 'string') {
      if (b === 'texts') return `Text „${k}“ ${verb}`;
      const e = ev(k);
      return `${name}${e ? ` ${terminText(e)}` : ` (${k})`} ${verb}`;
    }
    return `${name} ${verb}`;
  }
  if (a === 'talks' && typeof b === 'string') return `Gespräche mit ${spieler(b)} ${verb === 'angelegt' ? 'eingetragen' : verb}`;
  if (typeof a === 'string' && typeof b === 'object' && wert && isObj(wert)) {
    const nomen = LISTEN[a] ?? `Eintrag in „${a}“`;
    if (a === 'absences') return `${nomen} ${spieler(wert.pid)} ${tagText(wert.from)}–${tagText(wert.to)} ${verb === 'angelegt' ? 'eingetragen' : verb}`;
    const titel = wert.title ?? wert.name ?? wert.text;
    return `${nomen}${titel ? ` „${String(titel).replace(/<[^>]+>/g, '').slice(0, 60)}“` : ''} ${verb}`;
  }
  if (a === 'settings') return `Einstellungen${typeof b === 'string' ? ` (${b})` : ''} ${verb}`;
  const GANZ: Record<string, string> = {
    absences: 'Abwesenheiten', sentMsgs: 'Liste „Verschickte Nachrichten“', duties: 'Dienste', comments: 'Notizen im Trainerteam', todos: 'Aufgaben',
    planHistory: 'Planungsverlauf', lineup: 'Aufstellung', FORMATIONS: 'Spielsysteme', exNotes: 'Notizen zu Übungen', unitNotes: 'Notizen zu Einheiten',
    dossierRead: 'Dossier gelesen', units: 'Einheiten', exercises: 'Übungen', principles: 'Spielphilosophie', blocks: 'Periodisierung', facts: 'Fakten', EXD: 'Übungsdetails',
  };
  if (typeof a === 'string' && GANZ[a]) return `${GANZ[a]}${typeof b === 'string' ? ` (${b})` : ''} ${verb}`;
  return `${String(a)}${typeof b === 'string' ? ` › ${b}` : ''} ${verb}`;
}
