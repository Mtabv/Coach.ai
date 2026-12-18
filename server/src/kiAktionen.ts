/**
 * Änderungen und Nachrichten, die „11Plan KI“ vorschlägt.
 *
 * Claude ruft das Werkzeug „aenderung_vorschlagen“ auf; der Server prüft den Vorschlag gegen die aktuellen Daten,
 * speichert ihn und zeigt dem Trainer eine Vorschau. Ausgeführt wird erst nach dessen Klick – auf den dann
 * aktuellen Stand, als ein Eintrag im Änderungsprotokoll (zurückdrehbar).
 */
type Obj = Record<string, unknown>;
export type Daten = Obj & { state?: Obj };

export const ARTEN = ['termin_loeschen', 'termin_anlegen', 'termin_aendern', 'abwesenheit_eintragen', 'spieler_inaktiv', 'spieler_aktiv', 'nachricht', 'aufgabe_anlegen'] as const;
export type Art = typeof ARTEN[number];
export interface Schritt {
  art: Art;
  termin_ids?: string[];
  termin_id?: string;
  typ?: 'Training' | 'Termin';
  datum?: string;
  uhrzeit?: string;
  dauer_minuten?: number;
  ort?: string;
  titel?: string;
  notiz?: string;
  spieler_ids?: string[];
  an_alle?: boolean;
  von?: string;
  bis?: string;
  grund?: string;
  verletzung?: boolean;
  text?: string;
}
export interface Vorschlag { titel: string; schritte: Schritt[]; mitteilung?: string }
/** Für die Vorschau: was passiert, an wen geht welche Nachricht, ob Daten geändert werden. */
export interface Vorschau { punkte: string[]; nachrichten: { schritt: number; an: string; anzahl: number; text: string }[]; aendertDaten: boolean; /** Frage „Team benachrichtigen?“ – nicht bei reinen Aufgaben fürs Trainerteam. */ teamFrage?: boolean }

export class VorschlagsFehler extends Error {}

const isObj = (v: unknown): v is Obj => Object.prototype.toString.call(v) === '[object Object]';
const arr = <T = Obj>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
const kopie = <T>(v: T): T => JSON.parse(JSON.stringify(v ?? null));
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const DATUM = /^\d{4}-\d{2}-\d{2}$/, ZEIT = /^\d{1,2}:\d{2}$/;
const WT = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const tag = (iso: string) => `${WT[new Date(`${iso}T12:00:00Z`).getUTCDay()]} ${iso.slice(8, 10)}.${iso.slice(5, 7)}.`;
const fehler = (t: string): never => { throw new VorschlagsFehler(t); };

/** Das Werkzeug für Claude. */
export const VORSCHLAG_WERKZEUG = {
  name: 'aenderung_vorschlagen',
  description: `Schlägt dem Trainer Änderungen an den Daten und/oder Nachrichten an Spieler vor. Es wird NICHTS sofort geändert oder verschickt: Der Trainer sieht eine Vorschau und bestätigt selbst mit einem Knopf (und entscheidet dabei, ob das Team zusätzlich benachrichtigt wird). Mehrere Schritte gehören in einen Vorschlag.
Schritte (Feld "art"):
- termin_loeschen: termin_ids (Liste). Nur Trainings und Termine, keine Spiele (die kommen von fussball.de). Die ids vorher per SQL aus termine holen.
- termin_anlegen: typ 'Training'|'Termin', datum, uhrzeit, optional dauer_minuten (Standard 90), ort, titel (bei Termin Pflicht, z. B. 'Weihnachtsfeier'), notiz.
- termin_aendern: termin_id und die neuen Werte (datum, uhrzeit, dauer_minuten, ort, titel, notiz). Keine Spiele.
- abwesenheit_eintragen: spieler_ids, von, bis, grund (z. B. 'Urlaub'), verletzung true/false.
- spieler_inaktiv: spieler_ids, datum (ab diesem Tag zählt der Spieler nicht mehr mit). spieler_aktiv: spieler_ids (wieder aktiv).
- aufgabe_anlegen: titel (kurz, z. B. 'Trikots bei Sport Müller bestellen'), optional datum (fällig am, JJJJ-MM-TT) und notiz. Eine Aufgabe/Erinnerung nur fürs Trainerteam; sie erscheint im Dashboard unter „Offene Aufgaben“ (ab dem Fälligkeitstag mit roter Zahl). Spieler bekommen davon nichts mit.
- nachricht: text (an die Spieler, kommt als Push und in der Spieler-App) und entweder an_alle true (alle aktiven Spieler) oder spieler_ids.
"mitteilung": optionaler Vorschlag für eine kurze Nachricht an das ganze Team zu den Datenänderungen (z. B. "Winterpause: Das Training fällt bis 24.01. aus."). Leer lassen, wenn eine Info ans Team nicht nötig scheint; der Trainer entscheidet ohnehin selbst.`,
  input_schema: {
    type: 'object' as const,
    properties: {
      titel: { type: 'string', description: 'Kurze Überschrift, z. B. "Winterpause: Trainings bis 24.01. löschen".' },
      schritte: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            art: { type: 'string', enum: [...ARTEN] },
            termin_ids: { type: 'array', items: { type: 'string' } },
            termin_id: { type: 'string' },
            typ: { type: 'string', enum: ['Training', 'Termin'] },
            datum: { type: 'string', description: 'JJJJ-MM-TT' },
            uhrzeit: { type: 'string', description: 'HH:MM' },
            dauer_minuten: { type: 'integer' },
            ort: { type: 'string' },
            titel: { type: 'string' },
            notiz: { type: 'string' },
            spieler_ids: { type: 'array', items: { type: 'string' } },
            an_alle: { type: 'boolean' },
            von: { type: 'string', description: 'JJJJ-MM-TT' },
            bis: { type: 'string', description: 'JJJJ-MM-TT' },
            grund: { type: 'string' },
            verletzung: { type: 'boolean' },
            text: { type: 'string' },
          },
          required: ['art'],
          additionalProperties: false,
        },
      },
      mitteilung: { type: 'string' },
    },
    required: ['titel', 'schritte'],
    additionalProperties: false,
  },
};

function namen(d: Daten): Obj { return isObj(d.kaderNamen) ? d.kaderNamen : {}; }
const inaktivAb = (d: Daten, pid: string) => { const m = isObj(d.state?.inaktiv) ? d.state!.inaktiv as Obj : {}; return typeof m[pid] === 'string' ? m[pid] as string : null; };
/** Aktive Spieler an einem Tag (Kennungen). */
export const aktiveSpieler = (d: Daten, iso: string) => Object.keys(namen(d)).filter((pid) => { const ab = inaktivAb(d, pid); return !ab || iso < ab; });

function terminText(e: Obj) {
  if (e.type === 'tr') return `Training ${tag(String(e.date))}${e.time ? `, ${e.time}` : ''}`;
  if (e.type === 'gm') return `Spiel gegen ${e.opp} (${tag(String(e.date))})`;
  return `„${e.title ?? 'Termin'}“ ${tag(String(e.date))}${e.time ? `, ${e.time}` : ''}`;
}

/** Prüft einen Vorschlag gegen die Daten. Wirft VorschlagsFehler mit einer Erklärung für Claude. */
export function vorschlagPruefen(v: unknown, d: Daten, heute: string): { vorschlag: Vorschlag; vorschau: Vorschau } {
  if (!isObj(v)) fehler('Vorschlag fehlt.');
  const o = v as Obj;
  const titel = typeof o.titel === 'string' && o.titel.trim() ? o.titel.trim().slice(0, 120) : fehler('titel fehlt.');
  const schritte = arr<Schritt>(o.schritte);
  if (!schritte.length) fehler('Keine Schritte.');
  if (schritte.length > 60) fehler('Zu viele Schritte auf einmal (höchstens 60).');
  const events = arr(d.events), kader = namen(d);
  const ev = (id: unknown) => events.find((e) => String(e.id) === String(id)) ?? fehler(`Termin ${String(id)} gibt es nicht. ids bitte per SQL aus termine holen.`);
  const spieler = (ids: unknown) => { const l = arr<string>(ids); if (!l.length) fehler('spieler_ids fehlen.'); for (const p of l) if (!(p in kader)) fehler(`Spieler ${p} gibt es nicht. ids bitte per SQL aus spieler holen.`); return l; };
  const datum = (x: unknown, feld: string) => (typeof x === 'string' && DATUM.test(x) ? x : fehler(`${feld} muss JJJJ-MM-TT sein.`));
  const name = (p: string) => String(kader[p] ?? p);
  const punkte: string[] = [], nachrichten: Vorschau['nachrichten'] = [];
  let aendertDaten = false;
  const nurAufgaben = schritte.every((x) => x.art === 'aufgabe_anlegen');
  for (const [nr, s] of schritte.entries()) {
    switch (s.art) {
      case 'termin_loeschen': {
        const ids = arr<string>(s.termin_ids ?? (s.termin_id ? [s.termin_id] : []));
        if (!ids.length) fehler('termin_ids fehlen.');
        for (const id of ids) { const e = ev(id); if (e.type === 'gm') fehler(`${terminText(e)} ist ein Spiel von fussball.de und lässt sich nicht löschen.`); punkte.push(`Löschen: ${terminText(e)}`); }
        aendertDaten = true; break;
      }
      case 'termin_anlegen': {
        const dt = datum(s.datum, 'datum');
        if (s.uhrzeit && !ZEIT.test(s.uhrzeit)) fehler('uhrzeit muss HH:MM sein.');
        if (s.typ !== 'Training' && !s.titel?.trim()) fehler('Ein Termin braucht einen titel.');
        punkte.push(`Anlegen: ${s.typ === 'Training' ? `${s.titel?.trim() || 'Training'}` : `„${s.titel!.trim()}“`} ${tag(dt)}${s.uhrzeit ? `, ${s.uhrzeit}` : ''}${s.ort ? ` · ${s.ort}` : ''}`);
        aendertDaten = true; break;
      }
      case 'termin_aendern': {
        const e = ev(s.termin_id);
        if (e.type === 'gm') fehler('Spiele kommen von fussball.de und lassen sich hier nicht ändern.');
        if (s.datum) datum(s.datum, 'datum');
        if (s.uhrzeit && !ZEIT.test(s.uhrzeit)) fehler('uhrzeit muss HH:MM sein.');
        const neu = [s.datum && `Datum ${tag(s.datum)}`, s.uhrzeit && `Beginn ${s.uhrzeit}`, s.dauer_minuten && `${s.dauer_minuten} min`, s.ort && `Ort ${s.ort}`, s.titel && `Titel „${s.titel}“`, s.notiz && 'Notiz'].filter(Boolean);
        if (!neu.length) fehler('termin_aendern ohne neue Werte.');
        punkte.push(`Ändern: ${terminText(e)} → ${neu.join(', ')}`);
        aendertDaten = true; break;
      }
      case 'abwesenheit_eintragen': {
        const l = spieler(s.spieler_ids), von = datum(s.von, 'von'), bis = datum(s.bis ?? s.von, 'bis');
        if (bis < von) fehler('bis liegt vor von.');
        punkte.push(`${s.verletzung ? 'Verletzung' : 'Abwesenheit'} ${tag(von)}–${tag(bis)}${s.grund ? ` (${s.grund})` : ''}: ${l.map(name).join(', ')}`);
        aendertDaten = true; break;
      }
      case 'spieler_inaktiv': {
        const l = spieler(s.spieler_ids), ab = datum(s.datum, 'datum');
        punkte.push(`Inaktiv ab ${tag(ab)}${ab.slice(0, 4)}: ${l.map(name).join(', ')}`);
        aendertDaten = true; break;
      }
      case 'spieler_aktiv': {
        const l = spieler(s.spieler_ids);
        punkte.push(`Wieder aktiv: ${l.map(name).join(', ')}`);
        aendertDaten = true; break;
      }
      case 'aufgabe_anlegen': {
        const t = typeof s.titel === 'string' ? s.titel.trim() : '';
        if (!t) fehler('Eine Aufgabe braucht einen titel.');
        if (s.datum) datum(s.datum, 'datum');
        punkte.push(`Aufgabe: ${t.slice(0, 200)}${s.datum ? ` (fällig ${tag(s.datum)})` : ''}${s.notiz ? ` · ${s.notiz.trim()}` : ''}`);
        aendertDaten = true; break;
      }
      case 'nachricht': {
        const text = typeof s.text === 'string' ? s.text.trim() : '';
        if (!text) fehler('Nachricht ohne text.');
        if (text.length > 1500) fehler('Nachricht zu lang (höchstens 1500 Zeichen).');
        const an = s.an_alle ? aktiveSpieler(d, heute) : spieler(s.spieler_ids);
        if (!an.length) fehler('Keine Empfänger.');
        nachrichten.push({ schritt: nr, an: s.an_alle ? 'alle aktiven Spieler' : an.map(name).join(', '), anzahl: an.length, text });
        break;
      }
      default: fehler(`Unbekannte art „${String((s as unknown as Obj).art)}“.`);
    }
  }
  const mitteilung = typeof o.mitteilung === 'string' && o.mitteilung.trim() ? o.mitteilung.trim().slice(0, 1500) : undefined;
  return { vorschlag: { titel, schritte, ...(mitteilung ? { mitteilung } : {}) }, vorschau: { punkte, nachrichten, aendertDaten, teamFrage: aendertDaten && !nurAufgaben } };
}

function mitteilen(d: Daten, an: string[], text: string, titel: string, now: Date) {
  d.state = isObj(d.state) ? d.state : {};
  const liste = arr<Obj>(d.state.notices);
  const html = esc(text).replace(/\n/g, '<br>');
  an.forEach((pid, i) => liste.push({ id: `n${now.getTime()}${i}${Math.random().toString(36).slice(2, 6)}`, to: pid, text: html, at: now.toISOString() }));
  d.state.notices = liste;
  const gesendet = arr<Obj>(d.sentMsgs);
  const zeit = new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(now).replace(',', '');
  gesendet.unshift({ title: titel, text, when: zeit, channel: `Push an ${an.length} Spieler` });
  d.sentMsgs = gesendet;
}

/**
 * Wendet einen geprüften Vorschlag auf eine Kopie der Daten an.
 * `teamText`: zusätzliche Nachricht an alle aktiven Spieler (vom Trainer bestätigt), sonst null.
 * `texte`: vom Trainer bearbeitete Nachrichtentexte je Schritt-Index.
 */
export function vorschlagAnwenden(v: Vorschlag, voll: Daten, heute: string, teamText: string | null, texte: Record<number, string> = {}, now = new Date()): Daten {
  const d = kopie(voll);
  d.state = isObj(d.state) ? d.state : {};
  const events = arr(d.events); d.events = events;
  const duties = arr(d.duties); d.duties = duties;
  const absences = arr(d.absences); d.absences = absences;
  const settings = isObj(d.settings) ? d.settings : {};
  const standardOrt = String((arr(settings.rhythm)[0] as Obj | undefined)?.place ?? '');
  const ev = (id: unknown) => events.find((e) => String(e.id) === String(id)) ?? fehler(`Termin ${String(id)} gibt es inzwischen nicht mehr.`);
  const minuten = (z: string) => { const [h, m] = z.split(':').map(Number); return h * 60 + m; };
  const ende = (z: string, dur: number) => { const t = (minuten(z) + dur) % 1440; return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; };
  v.schritte.forEach((s, i) => {
    switch (s.art) {
      case 'termin_loeschen':
        for (const id of arr<string>(s.termin_ids ?? (s.termin_id ? [s.termin_id] : []))) {
          const k = events.findIndex((e) => String(e.id) === String(id));
          if (k < 0) continue; // schon weg
          events.splice(k, 1);
          for (let j = duties.length - 1; j >= 0; j--) if (duties[j].ev === id) duties.splice(j, 1);
        }
        break;
      case 'termin_anlegen': {
        const zeit = s.uhrzeit ?? '19:00', dur = s.dauer_minuten && s.dauer_minuten > 0 ? s.dauer_minuten : 90;
        const rnd = `${now.getTime() % 100000}${i}`;
        if (s.typ === 'Training') events.push({ id: `e${s.datum}x${rnd}`, date: s.datum, type: 'tr', time: zeit, dur, place: s.ort || standardOrt, unit: null, title: s.titel?.trim() || 'Zusatztraining', extra: true, ...(s.notiz ? { note: s.notiz } : {}) });
        else events.push({ id: `v${now.getTime()}${i}`, date: s.datum, type: 'ev', time: s.uhrzeit ?? '00:00', end: s.uhrzeit ? ende(zeit, dur) : '', title: s.titel!.trim(), kind: 'Sonstiges', place: s.ort || 'noch offen', note: s.notiz ?? '', rsvp: true });
        break;
      }
      case 'termin_aendern': {
        const e = ev(s.termin_id);
        if (s.datum) e.date = s.datum;
        if (s.uhrzeit) { e.time = s.uhrzeit; if (e.type === 'ev' && e.end) e.end = ende(s.uhrzeit, Number(e.dur) || 90); }
        if (s.dauer_minuten) { if (e.type === 'tr') e.dur = s.dauer_minuten; else e.end = ende(String(e.time ?? '19:00'), s.dauer_minuten); }
        if (s.ort) e.place = s.ort;
        if (s.titel) e.title = s.titel;
        if (s.notiz) e.note = s.notiz;
        break;
      }
      case 'abwesenheit_eintragen':
        for (const pid of arr<string>(s.spieler_ids)) absences.push({ pid, from: s.von, to: s.bis ?? s.von, why: s.grund?.trim() || (s.verletzung ? 'Verletzung' : 'Abwesend'), kind: s.verletzung ? 'verletzung' : 'abwesend', src: 'trainer' });
        break;
      case 'spieler_inaktiv': {
        const m = (isObj(d.state!.inaktiv) ? d.state!.inaktiv : (d.state!.inaktiv = {})) as Obj;
        for (const pid of arr<string>(s.spieler_ids)) m[pid] = s.datum;
        break;
      }
      case 'spieler_aktiv':
        if (isObj(d.state!.inaktiv)) for (const pid of arr<string>(s.spieler_ids)) delete (d.state!.inaktiv as Obj)[pid];
        break;
      case 'aufgabe_anlegen': {
        const liste = arr<Obj>(d.state!.eigeneAufgaben);
        liste.push({ id: `k${now.getTime().toString(36)}${i}`, titel: String(s.titel ?? '').trim().slice(0, 200), faellig: s.datum && DATUM.test(s.datum) ? s.datum : '', notiz: s.notiz?.trim().slice(0, 300) ?? '', am: heute, von: 'ki' });
        d.state!.eigeneAufgaben = liste;
        break;
      }
      case 'nachricht': {
        const text = (texte[i] ?? s.text ?? '').trim();
        if (!text) break;
        const an = s.an_alle ? aktiveSpieler(d, heute) : arr<string>(s.spieler_ids).filter((p) => p in namen(d));
        mitteilen(d, an, text, v.titel, now);
        break;
      }
    }
  });
  if (teamText && teamText.trim()) mitteilen(d, aktiveSpieler(d, heute), teamText.trim(), `Info ans Team: ${v.titel}`, now);
  return d;
}
