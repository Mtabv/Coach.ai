import Anthropic from '@anthropic-ai/sdk';
import { VORSCHLAG_WERKZEUG } from './kiAktionen.js';
import { DatabaseSync } from 'node:sqlite';
import { KI_MODELL, KiFehler } from './ki.js';

/**
 * „11Plan KI“: Trainer stellen Fragen zu den Daten der Teamzentrale („Wie oft war Luis freitags beim Training?“).
 *
 * - Die Daten werden für jede Frage frisch in eine kleine SQLite-Datenbank im Arbeitsspeicher übertragen
 *   (Spieler, Termine, Teilnahme, Abwesenheiten, Noten, Gespräche, Dienste, Spielberichte).
 * - Claude bekommt nur zwei Werkzeuge zum LESEN: eine SQL-Abfrage auf diese Tabellen und einen Blick in die
 *   übrigen gespeicherten Bereiche. Ändern kann die KI nichts; die Datenbank im Speicher hat keine Verbindung
 *   zur echten Datenbank.
 * - Zahlen werden gezählt, nicht geschätzt: Claude muss jede Zahl über eine Abfrage holen.
 */

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => Object.prototype.toString.call(v) === '[object Object]';
const arr = <T = Obj>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
const s = (v: unknown) => (v === undefined || v === null ? null : String(v));
const falten = (t: string) => t.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const WOCHENTAGE = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
export const wochentag = (iso: string) => WOCHENTAGE[new Date(`${iso}T12:00:00Z`).getUTCDay()] ?? '';

/** Alles, was die KI lesen darf: die gespeicherten Eingaben der Teamzentrale und (falls vorhanden) die Daten von fussball.de/FuPa. */
export interface Quelle {
  daten: Obj; real?: Obj | null; heute: string;
  /** Vorschlag für Änderungen/Nachrichten speichern (wird erst nach Bestätigung ausgeführt); Antwort für Claude. */
  vorschlagen?: (eingabe: unknown) => string;
}

// ---------------------------------------------------------------- Tabellen

const SCHEMA = `
CREATE TABLE spieler (id TEXT PRIMARY KEY, name TEXT, position TEXT, rueckennummer TEXT, inaktiv_ab TEXT, kapitaen INTEGER);
CREATE TABLE termine (id TEXT PRIMARY KEY, datum TEXT, wochentag TEXT, uhrzeit TEXT, art TEXT, titel TEXT, gegner TEXT, heimspiel INTEGER,
  ergebnis TEXT, tore_wir INTEGER, tore_gegner INTEGER, wettbewerb TEXT, spielart TEXT, spieltag INTEGER, ort TEXT, einheit TEXT, schwerpunkt TEXT, vergangen INTEGER);
CREATE TABLE teilnahme (termin_id TEXT, spieler_id TEXT, dabei INTEGER, grund TEXT, quelle TEXT);
CREATE TABLE gastspieler (termin_id TEXT, name TEXT, mannschaft TEXT, notiz TEXT);
CREATE TABLE abwesenheiten (spieler_id TEXT, von TEXT, bis TEXT, grund TEXT, verletzung INTEGER);
CREATE TABLE noten (termin_id TEXT, spieler_id TEXT, note TEXT, note_zahl REAL);
CREATE TABLE gespraeche (spieler_id TEXT, datum TEXT, anlass TEXT, ziel TEXT, notizen TEXT, vereinbart TEXT, status TEXT, von TEXT);
CREATE TABLE zusagen (spieler_id TEXT, saison TEXT, antwort TEXT, kommentar TEXT, geaendert_am TEXT);
CREATE TABLE dienste (dienst_id TEXT, titel TEXT, von TEXT, bis TEXT, termin_id TEXT, plaetze INTEGER, spieler_id TEXT);
CREATE TABLE spielbericht_einsatz (termin_id TEXT, spieler_id TEXT, spieler_name TEXT, rolle TEXT, eingewechselt_minute INTEGER, ausgewechselt_minute INTEGER);
CREATE TABLE spielbericht_tore (termin_id TEXT, minute TEXT, eigenes_tor INTEGER, beschreibung TEXT, spielstand TEXT);
CREATE TABLE spieler_statistik (spieler_id TEXT, spieler_name TEXT, einsaetze INTEGER, minuten INTEGER, im_kader INTEGER, startelf INTEGER, tore INTEGER, vorlagen INTEGER);
`;

/** Beschreibung der Tabellen für Claude (steht im Werkzeug, bleibt bei jeder Anfrage gleich). */
export const TABELLEN_TEXT = `Tabellen (SQLite):
- spieler(id, name, position, rueckennummer, inaktiv_ab, kapitaen): aktueller Kader. kapitaen 1/2/3 = 1., 2., 3. Kapitän, 0 = kein Kapitän. position: TW, ABW, MF, ST. inaktiv_ab 'JJJJ-MM-TT' oder leer: ab diesem Tag gehört der Spieler nicht mehr zum aktiven Kader (davor zählt er normal). Für „aktuelle Spieler“ nur inaktiv_ab IS NULL OR inaktiv_ab > heute.
- termine(id, datum 'JJJJ-MM-TT', wochentag z. B. 'Freitag', uhrzeit, art 'Training'|'Spiel'|'Termin', titel, gegner, heimspiel 0/1, ergebnis aus unserer Sicht z. B. '3:1', tore_wir, tore_gegner, wettbewerb z. B. 'Gruppenliga, 7. Spieltag', spielart 'liga'|'pokal'|'test', spieltag, ort, einheit (Name der Trainingseinheit), schwerpunkt (Prinzip), vergangen 0/1 (1 = heute oder früher)).
- teilnahme(termin_id, spieler_id, dabei 0/1, grund, quelle): eine Zeile je Spieler und Termin (nur Spieler, die an dem Tag aktiv sind). quelle: 'Absage' (vom Trainerteam eingetragen), 'Abwesenheit' (eingetragener Zeitraum), 'Zusage' (ausdrücklich dabei) oder 'keine Absage' (Standard: dabei).
- gastspieler(termin_id, name, mannschaft, notiz): Gäste im Training.
- abwesenheiten(spieler_id, von, bis, grund, verletzung 0/1).
- noten(termin_id, spieler_id, note, note_zahl): Spielernoten aus der Nachbereitung (Schulnoten, kleiner ist besser).
- gespraeche(spieler_id, datum, anlass, ziel, notizen, vereinbart, status, von): Spielergespräche.
- zusagen(spieler_id, saison z. B. '2027/28', antwort 'ja'|'nein'|'vielleicht' oder leer (noch offen), kommentar, geaendert_am): Zusage für die kommende Saison, abgefragt im Halbserien-Gespräch. Spieler ohne Zeile haben noch nicht geantwortet.
- dienste(dienst_id, titel, von, bis, termin_id, plaetze, spieler_id): eine Zeile je eingeteiltem Spieler (spieler_id leer = noch niemand).
- spielbericht_einsatz(termin_id, spieler_id, spieler_name, rolle 'Startelf'|'Bank', eingewechselt_minute, ausgewechselt_minute): aus dem offiziellen Spielbericht (fussball.de), nur Pflichtspiele.
- spielbericht_tore(termin_id, minute, eigenes_tor 0/1, beschreibung, spielstand): Tore laut Spielbericht.
- spieler_statistik(spieler_id, spieler_name, einsaetze, minuten, im_kader, startelf, tore, vorlagen): Saisonwerte laut fussball.de/FuPa.`;

const istVerletzung = (a: Obj) => (a.kind ? a.kind === 'verletzung' : /^(verletz|krank|angeschlagen)/i.test(String(a.why ?? '')));
const ART: Record<string, string> = { tr: 'Training', gm: 'Spiel', ev: 'Termin' };

/** Baut die Tabellen im Arbeitsspeicher. Danach ist die Datenbank nur noch lesbar. */
export function datenbankBauen(q: Quelle): DatabaseSync {
  const db = new DatabaseSync(':memory:');
  db.exec(SCHEMA);
  const d = q.daten, st = isObj(d.state) ? d.state : {}, real = isObj(q.real) ? q.real : {};
  const ins = (tab: string, n: number) => db.prepare(`INSERT INTO ${tab} VALUES (${Array(n).fill('?').join(',')})`);
  db.exec('BEGIN');

  // Spieler: Kennung → Name aus der Teamzentrale, Position und Nummer von FuPa (über den Namen zugeordnet)
  const kader = isObj(d.kaderNamen) ? (d.kaderNamen as Record<string, string>) : {};
  const realSpieler = arr(real.players);
  const perName = new Map(realSpieler.map((p) => [falten(String(p.name ?? '')), p]));
  const idVonName = new Map(Object.entries(kader).map(([id, n]) => [falten(String(n)), id]));
  const inaktiv = isObj(st.inaktiv) ? (st.inaktiv as Obj) : {};
  // Rückennummer und Kapitäne: vom Trainerteam festgelegt (state.rueckennummern, state.kapitaene), sonst FuPa
  const nummern = isObj(st.rueckennummern) ? (st.rueckennummern as Obj) : {};
  const kapitaene = isObj(st.kapitaene) ? (st.kapitaene as Obj) : null;
  const rang = (id: string, fupa: unknown) => kapitaene ? Number(Object.entries(kapitaene).find(([, v]) => v === id)?.[0] ?? 0) : (fupa ? 1 : 0);
  const spielerIns = ins('spieler', 6);
  for (const [id, name] of Object.entries(kader)) { const r = perName.get(falten(String(name))); spielerIns.run(id, String(name), s(r?.pos), s(nummern[id] ?? r?.nr), s(inaktiv[id]), rang(id, r?.captain)); }
  const statIns = ins('spieler_statistik', 8);
  for (const p of realSpieler) statIns.run(idVonName.get(falten(String(p.name ?? ''))) ?? null, s(p.name), Number(p.apps) || 0, Number(p.mins) || 0, Number(p.kader) || 0, Number(p.starts) || 0, Number(p.goals) || 0, Number(p.assists) || 0);

  // Termine
  const einheiten = new Map(arr(d.units).map((u) => [String(u.id), String(u.name ?? '')]));
  const prinzipien = new Map(arr(d.principles).map((p) => [String(p.id), String(p.name ?? p.title ?? p.id)]));
  const events = arr(d.events).filter((e) => typeof e.date === 'string' && typeof e.id !== 'undefined');
  const terminIns = ins('termine', 18);
  for (const e of events) {
    const res = typeof e.res === 'string' ? e.res : null, m = res ? /^(\d+)\s*:\s*(\d+)/.exec(res) : null;
    const comp = s(e.comp), tag = comp ? /(\d+)\.\s*Spieltag/.exec(comp) : null;
    terminIns.run(String(e.id), e.date as string, wochentag(e.date as string), s(e.time), ART[String(e.type)] ?? s(e.type), s(e.title), s(e.opp),
      e.type === 'gm' ? (e.home ? 1 : 0) : null, res, m ? Number(m[1]) : null, m ? Number(m[2]) : null, comp, s(e.kind), tag ? Number(tag[1]) : null, s(e.place),
      e.unit ? einheiten.get(String(e.unit)) ?? String(e.unit) : null, e.focus ? prinzipien.get(String(e.focus)) ?? String(e.focus) : null, (e.date as string) <= q.heute ? 1 : 0);
  }

  // Teilnahme: dieselbe Regel wie in der App (attendance): Eintrag des Trainerteams > Abwesenheit > Standard „dabei“
  const abw = arr(d.absences).filter((a) => typeof a.pid === 'string' && typeof a.from === 'string');
  const att = isObj(st.att) ? st.att : {};
  const teilIns = ins('teilnahme', 5);
  for (const e of events) {
    if (!ART[String(e.type)]) continue;
    const m = isObj(att[String(e.id)]) ? (att[String(e.id)] as Obj) : {};
    for (const pid of Object.keys(kader)) {
      if (typeof inaktiv[pid] === 'string' && (e.date as string) >= (inaktiv[pid] as string)) continue;
      const t = isObj(m[pid]) ? (m[pid] as Obj) : null;
      if (t?.s === 'ja') { teilIns.run(String(e.id), pid, 1, null, 'Zusage'); continue; }
      if (t?.s === 'nein') { teilIns.run(String(e.id), pid, 0, s(t.why) ?? 'ohne Angabe', 'Absage'); continue; }
      const a = abw.find((x) => x.pid === pid && (x.from as string) <= (e.date as string) && (e.date as string) <= String(x.to ?? x.from) && (e.type === 'ev' ? !istVerletzung(x) : true));
      if (a) teilIns.run(String(e.id), pid, 0, s(a.why), 'Abwesenheit');
      else teilIns.run(String(e.id), pid, 1, null, 'keine Absage');
    }
  }
  const gastIns = ins('gastspieler', 4);
  if (isObj(st.guests)) for (const [eid, liste] of Object.entries(st.guests)) for (const g of arr(liste)) gastIns.run(eid, s(g.name), s(g.team), s(g.note));

  const abwIns = ins('abwesenheiten', 5);
  for (const a of abw) abwIns.run(a.pid as string, a.from as string, String(a.to ?? a.from), s(a.why), istVerletzung(a) ? 1 : 0);

  const notenIns = ins('noten', 4);
  if (isObj(st.grades)) for (const [gid, je] of Object.entries(st.grades)) if (isObj(je)) for (const [pid, n] of Object.entries(je)) {
    const z = Number(String(n).replace(',', '.'));
    notenIns.run(gid, pid, s(n), Number.isFinite(z) ? z : null);
  }

  const zIns = ins('zusagen', 5);
  for (const [saison, je] of Object.entries(isObj(st.zusage) ? (st.zusage as Obj) : {}))
    for (const [pid, z] of Object.entries(isObj(je) ? (je as Obj) : {})) if (isObj(z)) zIns.run(pid, saison, s(z.w), s(z.k), s(z.am));
  const gIns = ins('gespraeche', 8);
  const gespr = (pid: string, g: Obj) => gIns.run(pid, s(g.date), s(g.anlass ?? g.code), s(g.ziel), s(g.notizen), s(g.vereinbart), s(g.status), s(g.who));
  if (isObj(d.talks)) { for (const [pid, l] of Object.entries(d.talks)) for (const g of arr(l)) gespr(pid, g); }
  else for (const g of arr(d.talks)) if (typeof g.pid === 'string') gespr(g.pid, g);

  const dIns = ins('dienste', 7);
  for (const x of arr(d.duties)) {
    const wer = arr<string>(x.who);
    for (const pid of wer.length ? wer : [null]) dIns.run(s(x.id), s(x.title), s(x.from), s(x.to), s(x.ev), Number(x.slots) || null, pid);
  }

  // Spielberichte von fussball.de (Namen → Kennung über den Namen)
  const eIns = ins('spielbericht_einsatz', 6);
  if (isObj(real.lineups)) for (const [gid, lu] of Object.entries(real.lineups)) {
    if (!isObj(lu)) continue;
    const subs = arr(lu.subs), rein = new Map(subs.map((x) => [falten(String(x.inn ?? '')), Number(x.min) || null])), raus = new Map(subs.map((x) => [falten(String(x.out ?? '')), Number(x.min) || null]));
    for (const [rolle, liste] of [['Startelf', lu.xi], ['Bank', lu.bench]] as const) for (const n of arr<string>(liste)) {
      const f = falten(String(n));
      eIns.run(gid, idVonName.get(f) ?? null, String(n), rolle, rein.get(f) ?? null, raus.get(f) ?? null);
    }
  }
  const tIns = ins('spielbericht_tore', 5);
  if (isObj(real.timeline)) for (const [gid, l] of Object.entries(real.timeline)) for (const t of arr(l)) tIns.run(gid, s(t.min), t.own ? 1 : 0, s(t.who), s(t.score));

  db.exec('COMMIT');
  db.exec('PRAGMA query_only = ON');
  return db;
}

// ---------------------------------------------------------------- Werkzeuge

const VERBOTEN = /\b(attach|detach|pragma|vacuum|load_extension|insert|update|delete|create|drop|alter|recursive|reindex|analyze|savepoint|release|begin|commit|rollback)\b/i;

/** Eine lesende Abfrage ausführen; Ergebnis als knapper Text (höchstens 200 Zeilen). */
export function sqlAusfuehren(db: DatabaseSync, sql: unknown): string {
  if (typeof sql !== 'string' || !sql.trim()) return 'Fehler: Keine Abfrage.';
  const q = sql.trim().replace(/;\s*$/, '');
  if (q.length > 4000) return 'Fehler: Abfrage zu lang.';
  if (!/^(select|with)\b/i.test(q) || q.includes(';')) return 'Fehler: Nur eine einzelne SELECT-Abfrage ist erlaubt.';
  if (VERBOTEN.test(q)) return 'Fehler: Nur lesende Abfragen ohne PRAGMA, ATTACH oder RECURSIVE sind erlaubt.';
  let zeilen: Record<string, unknown>[];
  try { zeilen = db.prepare(q).all() as Record<string, unknown>[]; } catch (e) { return `Fehler in der Abfrage: ${(e as Error).message}`; }
  if (!zeilen.length) return '0 Zeilen.';
  const spalten = Object.keys(zeilen[0]);
  const zeile = (r: Record<string, unknown>) => spalten.map((k) => { const v = r[k]; return v === null || v === undefined ? '' : String(v).replace(/[\t\n]/g, ' '); }).join('\t');
  let out = `${zeilen.length} Zeile${zeilen.length === 1 ? '' : 'n'}\n${spalten.join('\t')}\n`;
  for (const [i, r] of zeilen.entries()) {
    const z = zeile(r) + '\n';
    if (i >= 200 || out.length + z.length > 20000) { out += `… gekürzt (${zeilen.length - i} weitere Zeilen). Bitte genauer filtern oder zusammenfassen.\n`; break; }
    out += z;
  }
  return out;
}

/** Bilder und andere große Daten-URLs nicht an die KI schicken. */
const ohneBilder = (v: unknown): unknown => {
  if (typeof v === 'string') return v.startsWith('data:') ? '[Bild]' : v;
  if (Array.isArray(v)) return v.map(ohneBilder);
  if (isObj(v)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, ohneBilder(x)]));
  return v;
};
const NICHT_ZEIGEN = new Set(['imgs', 'kitPhoto']);

/** Übrige gespeicherte Bereiche (z. B. Texte der Spielvorbereitung, Bewertungen, Prinzipien) als JSON. */
export function rohdatenLesen(q: Quelle, bereich: unknown, suche?: unknown): string {
  const d = q.daten, st = isObj(d.state) ? d.state : {}, real = isObj(q.real) ? q.real : {};
  const bereiche: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(d)) if (k !== 'state' && k !== 'kaderNamen') bereiche[k] = v;
  for (const [k, v] of Object.entries(st)) if (!NICHT_ZEIGEN.has(k)) bereiche[`state.${k}`] = v;
  for (const k of ['table', 'team', 'games', 'tiles', 'bins']) if (k in real) bereiche[`fussballde.${k}`] = real[k];
  const name = typeof bereich === 'string' ? bereich.trim() : '';
  if (!name || name === 'übersicht' || name === 'uebersicht' || !(name in bereiche)) {
    const liste = Object.entries(bereiche).map(([k, v]) => `${k} (${JSON.stringify(ohneBilder(v) ?? null).length} Zeichen)`).join('\n');
    return `${name && name !== 'übersicht' && name !== 'uebersicht' ? `Den Bereich „${name}“ gibt es nicht. ` : ''}Verfügbare Bereiche:\n${liste}`;
  }
  let text = JSON.stringify(ohneBilder(bereiche[name]));
  const such = typeof suche === 'string' ? suche.trim().toLowerCase() : '';
  if (such && isObj(bereiche[name])) {
    const treffer = Object.fromEntries(Object.entries(bereiche[name] as Obj).filter(([k, v]) => k.toLowerCase().includes(such) || JSON.stringify(v).toLowerCase().includes(such)));
    text = JSON.stringify(ohneBilder(treffer));
  } else if (such && Array.isArray(bereiche[name])) {
    text = JSON.stringify(ohneBilder((bereiche[name] as unknown[]).filter((v) => JSON.stringify(v).toLowerCase().includes(such))));
  }
  return text.length > 30000 ? `${text.slice(0, 30000)} … gekürzt (insgesamt ${text.length} Zeichen; mit „suche“ eingrenzen)` : text;
}

const WERKZEUGE: Anthropic.Beta.BetaTool[] = [
  {
    name: 'sql_abfrage',
    description: `Führt genau eine lesende SQL-Abfrage (SQLite, nur SELECT oder WITH) auf den Daten der Mannschaft aus und gibt höchstens 200 Zeilen als Tabelle zurück. Für alle Zahlen und Listen verwenden.\n\n${TABELLEN_TEXT}`,
    input_schema: { type: 'object', properties: { sql: { type: 'string', description: 'Eine SELECT-Abfrage.' } }, required: ['sql'], additionalProperties: false },
    strict: true,
  },
  {
    name: 'rohdaten',
    description: 'Liest einen gespeicherten Bereich der Teamzentrale als JSON, der nicht in den Tabellen steht – z. B. Texte der Spielvorbereitung und Nachbereitung (state.texts), Bewertungen, Spielphilosophie (principles), Trainingseinheiten (units), Übungen, Aufstellungen, Tabelle von fussball.de (fussballde.table). Mit bereich "übersicht" kommt die Liste aller Bereiche. Optional "suche" filtert Einträge, die den Text enthalten.',
    input_schema: { type: 'object', properties: { bereich: { type: 'string' }, suche: { type: 'string' } }, required: ['bereich'], additionalProperties: false },
  },
  VORSCHLAG_WERKZEUG as Anthropic.Beta.BetaTool,
];

const SYSTEM = `Du bist „11Plan KI“, der Assistent im Trainerteam einer Amateur-Fußballmannschaft (Herren). Die Trainer fragen dich nach Auswertungen aus ihrer App (Trainingsbeteiligung, Spiele, Noten, Abwesenheiten, Gespräche, Dienste), lassen Daten ändern (z. B. Trainings löschen, Termine anlegen, Abwesenheiten eintragen, Spieler inaktiv setzen, eigene Aufgaben/Erinnerungen fürs Trainerteam anlegen) und Nachrichten an Spieler schicken.

Auswerten:
- Hol jede Zahl, Liste und Aussage über die Werkzeuge. Rechne und zähle mit SQL, nicht im Kopf, und erfinde nichts.
- Finde Spieler über spieler.name (Vorname oder Nachname, z. B. name LIKE '%Luis%'). Passen mehrere, nenne sie und frag nach, wen der Trainer meint.
- Teilnahme: In 11Plan gilt jeder Spieler als dabei, solange keine Absage oder Abwesenheit eingetragen ist. „dabei = 1“ heißt also „keine Absage eingetragen“, nicht „sicher anwesend“. Sag das kurz dazu, wenn du Trainingsbeteiligung auswertest. Zähle nur vergangene Termine (vergangen = 1), außer der Trainer fragt nach der Zukunft.
- Inaktive Spieler (spieler.inaktiv_ab) zählen ab diesem Tag nicht mehr; die Tabelle teilnahme berücksichtigt das schon. Spieler, die erst später dazugekommen sind, stehen auch bei älteren Terminen in der Teilnahme (ohne Absage); weise darauf hin, wenn es das Ergebnis verfälschen könnte.
- Hinrunde und Rückrunde beziehen sich auf die Ligaspiele (spielart = 'liga'). Pokal- und Testspiele nur, wenn danach gefragt wird.
- Ergebnisse stehen immer aus unserer Sicht (tore_wir:tore_gegner).
- Gesprächsnotizen und Verletzungen darfst du nennen; die Fragen kommen nur vom Trainerteam.

Ändern und Nachrichten:
- Dafür gibt es nur das Werkzeug aenderung_vorschlagen. Es ändert nichts sofort: Der Trainer sieht eine Vorschau mit Knöpfen und bestätigt selbst. Schreib deshalb nie, dass etwas erledigt oder verschickt ist, sondern dass der Vorschlag unten zum Bestätigen bereitliegt.
- Hol vorher die genauen ids per SQL (termine, spieler) und prüfe den Zeitraum. Bei „alle Trainings bis …“ nur künftige Trainings (vergangen = 0), außer der Trainer sagt etwas anderes.
- Ist der Auftrag unklar (welcher Spieler, welcher Zeitraum), frag kurz nach, statt zu raten.
- Nachrichten an Spieler schreibst du im Namen des Trainerteams: kurz, freundlich, per „ihr“ an die Mannschaft bzw. „du“ an einzelne Spieler, ohne Floskeln, gern mit einem passenden Emoji. Halte dich an das, was der Trainer sagen will.
- Bei reinen Datenänderungen schlägst du in „mitteilung“ eine kurze Info ans Team vor, wenn die Spieler davon betroffen sind (z. B. ausfallende Trainings). Ob sie rausgeht, entscheidet der Trainer.

So antwortest du:
- Auf Deutsch, kurz und direkt: zuerst die Antwort, dann bei Bedarf eine Tabelle oder Liste. Markdown ist erlaubt (Überschriften, **fett**, Listen, Tabellen mit |).
- Bei Auswertungen am Ende eine Zeile in kursiv, worauf die Antwort beruht, z. B. „_Gezählt aus 14 Freitagstrainings vom 8.8. bis 12.12._“
- Daten als TT.MM. bzw. TT.MM.JJJJ schreiben.
- Wenn die Daten etwas nicht hergeben, sag das ehrlich und was fehlt.`;

// ---------------------------------------------------------------- Ablauf einer Frage

export type Nachricht = Anthropic.Beta.BetaMessageParam;
export interface FrageErgebnis { antwort: string; nachrichten: Nachricht[] }
export type FragenDienst = (bisher: Nachricht[], frage: string, quelle: () => Quelle) => Promise<FrageErgebnis>;

const MAX_RUNDEN = 12;

/** Kontext zur Frage: Datum und Hinrunde. Steht in der Nachricht des Trainers, damit der feste Teil zwischengespeichert bleibt. */
export function kontext(q: Quelle): string {
  const n = arr(isObj(q.real) ? (q.real as Obj).table : undefined).length;
  const tag = new Date(`${q.heute}T12:00:00Z`);
  return `[Heute ist ${wochentag(q.heute)}, ${tag.getUTCDate()}.${tag.getUTCMonth() + 1}.${tag.getUTCFullYear()}.${n > 2 ? ` Die Liga hat ${n} Mannschaften, die Hinrunde sind die Spieltage 1 bis ${n - 1}.` : ''}]`;
}

export function fragenDienst(apiKey: string, baseURL?: string): FragenDienst {
  const client = new Anthropic({ apiKey, ...(baseURL ? { baseURL } : {}), maxRetries: 2, timeout: 120_000 });
  return async function fragen(bisher, frage, quelle) {
    if (typeof frage !== 'string' || !frage.trim()) throw new KiFehler(400, 'Keine Frage.');
    if (frage.length > 4000) throw new KiFehler(413, 'Die Frage ist zu lang.');
    const q = quelle();
    let db: DatabaseSync | null = null;
    const nachrichten: Nachricht[] = [...bisher, { role: 'user', content: `${kontext(q)}\n\n${frage.trim()}` }];
    try {
      for (let runde = 0; runde < MAX_RUNDEN; runde++) {
        let r: Anthropic.Beta.BetaMessage;
        try {
          r = await client.beta.messages.create({
            model: KI_MODELL,
            max_tokens: 16000,
            system: [{ type: 'text', text: SYSTEM, cache_control: { type: 'ephemeral' } }],
            tools: WERKZEUGE,
            messages: nachrichten,
            thinking: { type: 'adaptive' },
            // Mehrere Abfragen hintereinander: mittlere Gründlichkeit reicht und hält die Kosten bei wenigen Cent.
            output_config: { effort: 'medium' },
            // Lehnt das Modell eine Anfrage fälschlich ab, übernimmt automatisch ein anderes Modell.
            betas: ['server-side-fallback-2026-07-01'],
            fallbacks: 'default',
          });
        } catch (e) { throw kiFehlerAus(e); }
        if (r.stop_reason === 'refusal') throw new KiFehler(422, 'Die KI hat diese Frage nicht beantwortet.');
        if (r.stop_reason === 'max_tokens') throw new KiFehler(422, 'Die Antwort wurde zu lang. Bitte die Frage enger fassen.');
        nachrichten.push({ role: 'assistant', content: r.content });
        if (r.stop_reason === 'pause_turn') continue;
        const aufrufe = r.content.filter((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === 'tool_use');
        if (r.stop_reason !== 'tool_use' || !aufrufe.length) {
          const antwort = r.content.filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === 'text').map((b) => b.text).join('\n').trim();
          if (!antwort) throw new KiFehler(502, 'Die KI hat keine Antwort geliefert. Bitte erneut versuchen.');
          return { antwort, nachrichten };
        }
        db ??= datenbankBauen(q);
        const ergebnisse: Anthropic.Beta.BetaToolResultBlockParam[] = aufrufe.map((a) => {
          const input = isObj(a.input) ? a.input : {};
          const text = a.name === 'sql_abfrage' ? sqlAusfuehren(db!, input.sql) : a.name === 'rohdaten' ? rohdatenLesen(q, input.bereich, input.suche)
            : a.name === VORSCHLAG_WERKZEUG.name ? (q.vorschlagen ? q.vorschlagen(input) : 'Fehler: Ändern ist hier nicht möglich.') : `Unbekanntes Werkzeug ${a.name}.`;
          return { type: 'tool_result', tool_use_id: a.id, content: text, ...(text.startsWith('Fehler') ? { is_error: true } : {}) };
        });
        nachrichten.push({ role: 'user', content: ergebnisse });
      }
      throw new KiFehler(422, 'Die Frage war zu umfangreich. Bitte in kleinere Fragen aufteilen.');
    } finally { db?.close(); }
  };
}

function kiFehlerAus(e: unknown): KiFehler {
  // Originalmeldung von Anthropic ins Server-Protokoll (docker compose logs app), ohne Schlüssel oder Daten
  if (e instanceof Anthropic.APIError) console.error(`Anthropic-Fehler ${e.status ?? ''}: ${String(e.message).slice(0, 300)}`);
  const text = e instanceof Error ? e.message.toLowerCase() : '';
  if (/credit balance|billing|purchase credits/.test(text)) return new KiFehler(503, 'Das Guthaben bei Anthropic ist aufgebraucht. Bitte in der Anthropic-Konsole unter „Billing“ aufladen, danach geht die KI sofort wieder.');
  if (/spend limit|usage limit|workspace limit|monthly limit/.test(text)) return new KiFehler(503, 'Das Ausgabenlimit bei Anthropic ist erreicht. Bitte in der Anthropic-Konsole unter „Limits“ erhöhen, danach geht die KI sofort wieder.');
  if (e instanceof Anthropic.AuthenticationError) return new KiFehler(503, 'Der API-Schlüssel von Anthropic ist ungültig oder abgelaufen. Bitte in deploy/.env prüfen.');
  if (e instanceof Anthropic.PermissionDeniedError) return new KiFehler(503, 'Anthropic hat die Anfrage abgelehnt (Berechtigung). Bitte das Konto prüfen.');
  if (e instanceof Anthropic.RateLimitError) return new KiFehler(429, 'Zu viele KI-Anfragen gerade. Bitte in einer Minute erneut.');
  if (e instanceof Anthropic.BadRequestError) return new KiFehler(502, `Anthropic hat die Anfrage nicht angenommen. Oft ist das Guthaben aufgebraucht oder das Monatslimit erreicht – bitte in der Konsole prüfen. (Meldung von Anthropic: ${String((e as Error).message).replace(/^\d{3}\s*/, '').slice(0, 200)})`);
  return new KiFehler(502, 'Die KI ist gerade nicht erreichbar. Bitte später erneut.');
}

/** Daten von fussball.de/FuPa aus der gebauten Teamzentrale („const REAL = {…};“). */
export function realAusHtml(html: string): Obj | null {
  const a = html.indexOf('const REAL = ');
  if (a < 0) return null;
  const start = a + 'const REAL = '.length, ende = html.indexOf(';\n', start);
  if (ende < 0) return null;
  try { const v = JSON.parse(html.slice(start, ende)); return isObj(v) ? v : null; } catch { return null; }
}
