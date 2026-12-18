import Anthropic from '@anthropic-ai/sdk';

/**
 * KI-Verteilung: Ein diktierter Text wird auf die Felder einer Maske verteilt (z. B. „Übung erfassen“).
 * Nur der Text geht an Anthropic, nie die Tonaufnahme. Der Schlüssel steht nur in der .env auf dem Server.
 * Es wird nichts gespeichert; der Trainer prüft die vorausgefüllten Felder und speichert selbst.
 */
export const KI_MODELL = 'claude-sonnet-5-5';

export interface KiFeld {
  /** Kennung des Feldes, z. B. „aufbau“. */
  key: string;
  /** Beschriftung, wie der Trainer sie sieht, z. B. „Aufbau“. */
  label: string;
  /** Kurze Erklärung, was hineingehört. */
  hinweis?: string;
  /** Auswahlfeld: nur einer dieser Werte (oder leer). */
  optionen?: { wert: string; label: string }[];
}

export interface KiAnfrage {
  maske: string;
  text: string;
  felder: KiFeld[];
  /** Zusätzlicher Rahmen, z. B. Spielernamen für die Schreibweise. */
  kontext?: string;
}

export class KiFehler extends Error { constructor(public status: number, message: string) { super(message); } }

const SYSTEM = `Du bist Assistent im Trainerteam einer Amateur-Fußballmannschaft (Herren, Gruppenliga). Ein Trainer hat frei gesprochen; der Text kommt aus einer automatischen Spracherkennung. Deine Aufgabe: den Text auf die Felder einer Eingabemaske verteilen.

Regeln:
- Verwende nur, was der Trainer gesagt hat. Erfinde nichts dazu, ergänze keine eigenen Ideen, Übungen, Zahlen oder Coachingpunkte.
- Was zu einem Feld nicht gesagt wurde, bleibt leer ("").
- Behalte die Worte des Trainers bei. Entferne nur Füllwörter („äh“, „also“, „sozusagen“), Wiederholungen und Selbstkorrekturen. Schreibe vollständige, knappe Sätze; Aufzählungen als Zeilen mit „- “.
- Korrigiere offensichtliche Erkennungsfehler bei Fußballbegriffen und Namen (z. B. „Sechzehner“, „Gegenpressing“, „Halbraum“), wenn der Sinn eindeutig ist.
- Bei Auswahlfeldern nimm genau einen der erlaubten Werte, wenn er klar passt, sonst "".
- Jeder Satz gehört in höchstens ein Feld. Wenn unklar ist, wohin etwas gehört, nimm das naheliegendste Feld.
- Antworte auf Deutsch.`;

function pruefen(a: KiAnfrage) {
  if (typeof a.text !== 'string' || !a.text.trim()) throw new KiFehler(400, 'Kein Text.');
  if (a.text.length > 12000) throw new KiFehler(413, 'Der Text ist zu lang.');
  felderPruefen(a);
}

function felderPruefen(a: { felder: KiFeld[]; kontext?: string }) {
  if (!Array.isArray(a.felder) || !a.felder.length || a.felder.length > 40) throw new KiFehler(400, 'Felder fehlen.');
  for (const f of a.felder) {
    if (!f || typeof f.key !== 'string' || !/^[a-z][a-z0-9_]{0,30}$/.test(f.key)) throw new KiFehler(400, 'Ungültiges Feld.');
    if (typeof f.label !== 'string' || f.label.length > 80) throw new KiFehler(400, 'Ungültiges Feld.');
    if (f.hinweis !== undefined && (typeof f.hinweis !== 'string' || f.hinweis.length > 300)) throw new KiFehler(400, 'Ungültiges Feld.');
    if (f.optionen !== undefined && (!Array.isArray(f.optionen) || f.optionen.length > 60 || f.optionen.some((o) => typeof o?.wert !== 'string' || typeof o?.label !== 'string' || o.wert.length > 60 || o.label.length > 120))) throw new KiFehler(400, 'Ungültige Auswahl.');
  }
  if (a.kontext !== undefined && (typeof a.kontext !== 'string' || a.kontext.length > 3000)) throw new KiFehler(400, 'Ungültiger Kontext.');
}

/** JSON-Schema der Antwort: genau die Felder der Maske, alle Pflicht, Auswahlfelder als Liste erlaubter Werte. */
export function schemaFuer(felder: KiFeld[]) {
  const properties: Record<string, unknown> = {};
  for (const f of felder) properties[f.key] = f.optionen ? { type: 'string', enum: ['', ...new Set(f.optionen.map((o) => o.wert))] } : { type: 'string' };
  return { type: 'object', properties, required: felder.map((f) => f.key), additionalProperties: false };
}

function auftrag(a: KiAnfrage): string {
  const zeilen = a.felder.map((f) => {
    const opt = f.optionen ? ` Erlaubte Werte: ${f.optionen.map((o) => `"${o.wert}" (${o.label})`).join(', ')}.` : '';
    return `- ${f.key}: ${f.label}${f.hinweis ? ` – ${f.hinweis}` : ''}.${opt}`;
  });
  return `Maske: ${a.maske}\n\nFelder:\n${zeilen.join('\n')}\n\n${a.kontext ? `Hinweise zur Schreibweise: ${a.kontext}\n\n` : ''}Gesprochener Text des Trainers:\n"""\n${a.text.trim()}\n"""`;
}

export function kiDienst(apiKey: string, baseURL?: string) {
  const client = new Anthropic({ apiKey, ...(baseURL ? { baseURL } : {}), maxRetries: 2, timeout: 90_000 });
  return async function verteilen(a: KiAnfrage): Promise<Record<string, string>> {
    pruefen(a);
    const roh = await jsonAntwort(client, {
      model: KI_MODELL,
      max_tokens: 4000,
      system: SYSTEM,
      messages: [{ role: 'user', content: auftrag(a) }],
      // Einfache Zuordnung: wenig Nachdenken genügt und hält die Kosten bei rund einem Cent.
      output_config: { effort: 'low', format: { type: 'json_schema', schema: schemaFuer(a.felder) } },
    }, 'Der Text war zu lang für eine Verteilung. Bitte in kürzeren Teilen diktieren.');
    return felderAus(a.felder, roh);
  };
}

/** Anfrage stellen, Fehler verständlich machen, JSON-Antwort zurückgeben. */
async function jsonAntwort(client: Anthropic, p: Anthropic.MessageCreateParamsNonStreaming, zuLang: string): Promise<Record<string, unknown>> {
    let r: Anthropic.Message;
    try {
      r = await client.messages.create(p);
    } catch (e) {
      if (e instanceof Anthropic.AuthenticationError) throw new KiFehler(503, 'Der API-Schlüssel von Anthropic ist ungültig. Bitte in deploy/.env prüfen.');
      if (e instanceof Anthropic.PermissionDeniedError) throw new KiFehler(503, 'Anthropic hat die Anfrage abgelehnt (Berechtigung). Bitte das Konto prüfen.');
      if (e instanceof Anthropic.RateLimitError) throw new KiFehler(429, 'Zu viele KI-Anfragen gerade. Bitte in einer Minute erneut.');
      if (e instanceof Anthropic.BadRequestError) throw new KiFehler(502, 'Anthropic hat die Anfrage nicht angenommen. Oft ist das Guthaben aufgebraucht oder das Monatslimit erreicht – bitte in der Konsole prüfen.');
      if (e instanceof Anthropic.APIError) throw new KiFehler(502, 'Die KI ist gerade nicht erreichbar. Bitte später erneut.');
      throw new KiFehler(502, 'Die KI ist gerade nicht erreichbar. Bitte später erneut.');
    }
    if (r.stop_reason === 'refusal') throw new KiFehler(422, 'Die KI hat diesen Text nicht verarbeitet.');
    if (r.stop_reason === 'max_tokens') throw new KiFehler(422, zuLang);
    const text = r.content.filter((b): b is Anthropic.TextBlock => b.type === 'text').map((b) => b.text).join('');
    let roh: unknown;
    try { roh = JSON.parse(text); } catch { throw new KiFehler(502, 'Die Antwort der KI war unvollständig. Bitte erneut versuchen.'); }
    if (!roh || typeof roh !== 'object') throw new KiFehler(502, 'Die Antwort der KI war unvollständig. Bitte erneut versuchen.');
    return roh as Record<string, unknown>;
}

/** Nur bekannte Felder, nur Text, Auswahlfelder nur mit erlaubten Werten. */
function felderAus(felder: KiFeld[], roh: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  for (const f of felder) {
    const v = roh && typeof roh === 'object' ? (roh as Record<string, unknown>)[f.key] : undefined;
    const s = typeof v === 'string' ? v.trim() : '';
    out[f.key] = f.optionen && s && !f.optionen.some((o) => o.wert === s) ? '' : s;
  }
  return out;
}

// ---------------------------------------------------------------- PDF mit einer oder mehreren Übungen

const SYSTEM_PDF = `Du bist Assistent im Trainerteam einer Amateur-Fußballmannschaft (Herren, Gruppenliga). Der Trainer hat ein PDF oder Fotos/Bilder hochgeladen (z. B. Screenshots, abfotografierte Seiten oder eine Skizze von Hand), meist von einer Trainingsplattform oder einem Verband: eine einzelne Übung oder eine ganze Trainingseinheit mit mehreren Übungen (oft ein Thema, dann je Übung eine Phase wie „Aufwärmen 1“ oder „Hauptteil 2“, eine Überschrift, eine Skizze und Abschnitte wie „Organisation“, „Ablauf“, „Variationen“, „Tipps und Korrekturen“). Deine Aufgabe: jede Übung erkennen und ihren Inhalt auf die Felder der Eingabemaske übertragen.

Regeln:
- Jede eigenständige Übung oder Spielform ist ein Eintrag in „uebungen“, in der Reihenfolge des PDFs. Meist steht eine Übung auf einer Seite, manchmal mehrere auf einer Seite oder eine über zwei Seiten.
- „thema“: das übergeordnete Thema der Einheit, wenn das PDF eines nennt (sonst "").
- „phase“: die Angabe wie „Aufwärmen 1“, „Hauptteil 2“, „Schlussteil“, sonst "".
- „name“: die Überschrift der Übung (normal geschrieben, nicht in Großbuchstaben).
- „skizze“: wo die Zeichnung oder das Bild der Übung liegt. „seite“ = Seitenzahl im PDF (1 = erste Seite); bei Bildern die Nummer des Bildes (1 = erstes Bild, steht jeweils als „Bild n“ davor). Der Rahmen in Prozent der Seiten- bzw. Bildbreite und -höhe, gemessen von der linken oberen Ecke, je 0 bis 100: „links“ und „rechts“ waagerecht, „oben“ und „unten“ senkrecht. Beispiel: Skizze in der oberen linken Seitenhälfte → links 5, oben 15, rechts 50, unten 40. Nur die Skizze selbst, ohne Text daneben. Ist ein Bild selbst nur die Skizze, nimm das ganze Bild (0, 0, 100, 100). Gibt es keine Skizze, „seite“ 0 und alle Werte 0.
- Art: für Aufwärmen „Fußballspezifische Erwärmung“, sonst die passende Art, falls erlaubt.
- „Tipps und Korrekturen“ gehören zu den Coaching-Schwerpunkten.
- Dauer nur, wenn das PDF sie nennt (nur die Zahl in Minuten), sonst "".
- Übernimm den Text des PDFs möglichst wörtlich. Erfinde nichts dazu.
- „Organisation“ gehört zum Aufbau, „Ablauf“/„Durchführung“ zum Ablauf, „Coaching“/„Tipps“ zu den Coaching-Schwerpunkten, „Variationen“/„Varianten“ zu den Variationen, „Ziel“/„Lernziel“ zum Ziel.
- Spieler: Anzahl aus dem PDF (Feldspieler und Torhüter, z. B. „14 + 2 Torhüter“). Feld: Feldgröße, wenn genannt (z. B. „50 × 40 m“), sonst die Angabe wie „halbes Feld“.
- Aufzählungen als Zeilen mit „- “.
- Was im PDF nicht steht, bleibt leer (""). Ein Ziel nur, wenn es im PDF steht oder sich eindeutig aus Überschrift und Ablauf ergibt (ein knapper Satz).
- Bei Auswahlfeldern nimm genau einen der erlaubten Werte, wenn er klar passt, sonst "".
- Ignoriere Werbung, QR-Codes, Seitenzahlen und Altersklassen-Angaben der Plattform.
- Antworte auf Deutsch.`;

export interface PdfUebung { seite: number; phase: string; skizze: { seite: number; rahmen: { links: number; oben: number; rechts: number; unten: number } | null } | null; felder: Record<string, string> }
export interface PdfAnalyse { thema: string; uebungen: PdfUebung[] }

/** Schema für die PDF-Analyse: Thema und eine Liste von Übungen mit Skizzen-Rahmen und den Feldern der Maske. */
export function pdfSchema(felder: KiFeld[]) {
  const zahl = { type: 'number' };
  return {
    type: 'object', additionalProperties: false, required: ['thema', 'uebungen'],
    properties: {
      thema: { type: 'string' },
      uebungen: { type: 'array', items: {
        type: 'object', additionalProperties: false, required: ['phase', 'skizze', 'felder'],
        properties: {
          phase: { type: 'string' },
          skizze: { type: 'object', additionalProperties: false, required: ['seite', 'links', 'oben', 'rechts', 'unten'], properties: { seite: { type: 'integer' }, links: zahl, oben: zahl, rechts: zahl, unten: zahl } },
          felder: schemaFuer(felder),
        },
      } },
    },
  };
}

export function kiPdfDienst(apiKey: string, baseURL?: string) {
  const client = new Anthropic({ apiKey, ...(baseURL ? { baseURL } : {}), maxRetries: 1, timeout: 240_000 });
  return async function analysieren(a: { pdf?: string; bilder?: string[]; felder: KiFeld[]; kontext?: string }): Promise<PdfAnalyse> {
    const b64 = (x: unknown): x is string => typeof x === 'string' && /^[A-Za-z0-9+/=]+$/.test(x.slice(0, 200));
    let quelle: Anthropic.ContentBlockParam[], was: string;
    if (Array.isArray(a.bilder)) {
      // Fotos oder Bilder: der Browser schickt sie verkleinert als JPEG (oder PNG).
      if (!a.bilder.length || a.bilder.length > 20) throw new KiFehler(400, 'Bitte 1 bis 20 Bilder auf einmal.');
      if (a.bilder.reduce((n, x) => n + (typeof x === 'string' ? x.length : 0), 0) > 24 * 1024 * 1024) throw new KiFehler(413, 'Die Bilder sind zusammen zu groß.');
      quelle = a.bilder.flatMap((x, i) => {
        if (!b64(x)) throw new KiFehler(400, 'Ungültiges Bild.');
        const kopf = Buffer.from(x.slice(0, 12), 'base64').toString('hex');
        const typ = kopf.startsWith('ffd8ff') ? 'image/jpeg' as const : kopf.startsWith('89504e47') ? 'image/png' as const : null;
        if (!typ) throw new KiFehler(400, 'Ein Bild hat ein unbekanntes Format.');
        return [{ type: 'text' as const, text: `Bild ${i + 1}:` }, { type: 'image' as const, source: { type: 'base64' as const, media_type: typ, data: x } }];
      });
      was = a.bilder.length === 1 ? 'im beigefügten Bild' : `in den ${a.bilder.length} beigefügten Bildern (zusammen eine Einheit oder einzelne Übungen)`;
    } else {
      if (!b64(a.pdf)) throw new KiFehler(400, 'Ungültiges PDF.');
      if (a.pdf.length > 24 * 1024 * 1024) throw new KiFehler(413, 'Das PDF ist zu groß (höchstens 18 MB).');
      if (!Buffer.from(a.pdf.slice(0, 8), 'base64').toString('latin1').startsWith('%PDF')) throw new KiFehler(400, 'Das ist kein PDF.');
      quelle = [{ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: a.pdf } }];
      was = 'im beigefügten PDF';
    }
    felderPruefen(a);
    const feldListe = a.felder.map((f) => `- ${f.key}: ${f.label}${f.hinweis ? ` – ${f.hinweis}` : ''}.${f.optionen ? ` Erlaubte Werte: ${f.optionen.map((o) => `"${o.wert}" (${o.label})`).join(', ')}.` : ''}`).join('\n');
    const roh = await jsonAntwort(client, {
      model: KI_MODELL,
      max_tokens: 16000,
      system: SYSTEM_PDF,
      messages: [{ role: 'user', content: [
        ...quelle,
        { type: 'text', text: `Maske: Übung erfassen\n\nFelder je Übung:\n${feldListe}\n\n${a.kontext ? `Hinweise: ${a.kontext}\n\n` : ''}Erkenne alle Übungen ${was}.` },
      ] }],
      output_config: { effort: 'low', format: { type: 'json_schema', schema: pdfSchema(a.felder) } },
    }, 'Die Datei ist zu umfangreich. Bitte in kleineren Teilen hochladen.');
    const z = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(100, Math.max(0, v)) : 0);
    const liste = Array.isArray(roh.uebungen) ? roh.uebungen.slice(0, 40) : [];
    return {
      thema: typeof roh.thema === 'string' ? roh.thema.trim().slice(0, 200) : '',
      uebungen: liste.map((u: Record<string, unknown>) => {
        const k = (u?.skizze ?? {}) as Record<string, unknown>, seite = typeof k.seite === 'number' && k.seite >= 1 ? Math.floor(k.seite) : 0;
        // Manche Antworten kommen als Anteil (0 bis 1) statt in Prozent: umrechnen.
        const roh4 = [k.links, k.oben, k.rechts, k.unten].map((v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0));
        const faktor = Math.max(...roh4) > 0 && Math.max(...roh4) <= 1 ? 100 : 1;
        const [links, oben, rechts, unten] = roh4.map((v) => z(v * faktor));
        const rahmen = rechts - links >= 3 && unten - oben >= 3 ? { links, oben, rechts, unten } : null;
        return { seite, phase: typeof u?.phase === 'string' ? u.phase.trim().slice(0, 60) : '', skizze: seite > 0 ? { seite, rahmen } : null, felder: felderAus(a.felder, u?.felder) };
      }).filter((u) => u.felder.name || u.felder.ablauf || u.felder.aufbau),
    };
  };
}
