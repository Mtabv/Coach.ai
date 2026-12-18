import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createServer, type Server } from 'node:http';
import { kiDienst, kiPdfDienst, KI_MODELL, schemaFuer, type KiFeld } from './ki';

/** Nachgebauter Anthropic-Server: merkt sich die Anfrage und antwortet wie die Messages-API. */
let srv: Server, url = '', letzte: Record<string, any> = {}, antwort: { status: number; body: unknown } = { status: 200, body: {} };
beforeAll(async () => {
  srv = createServer((req, res) => {
    let b = ''; req.on('data', (c) => { b += c; }); req.on('end', () => {
      letzte = { pfad: req.url, kopf: req.headers, body: JSON.parse(b || '{}') };
      res.writeHead(antwort.status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(antwort.body));
    });
  });
  await new Promise<void>((r) => srv.listen(0, r));
  url = `http://127.0.0.1:${(srv.address() as { port: number }).port}`;
});
afterAll(() => srv.close());

const FELDER: KiFeld[] = [
  { key: 'name', label: 'Name' },
  { key: 'art', label: 'Art', optionen: [{ wert: 'Spielform', label: 'Spielform' }, { wert: 'Athletik', label: 'Athletik' }] },
  { key: 'aufbau', label: 'Aufbau' },
  { key: 'ziel', label: 'Ziel' },
];
const msg = (text: string, stop = 'end_turn') => ({ id: 'msg_1', type: 'message', role: 'assistant', model: KI_MODELL, content: [{ type: 'text', text }], stop_reason: stop, stop_sequence: null, usage: { input_tokens: 10, output_tokens: 10 } });

describe('KI-Verteilung', () => {
  it('baut ein Schema mit genau den Feldern, Auswahl nur aus erlaubten Werten', () => {
    const s = schemaFuer(FELDER) as any;
    expect(s.required).toEqual(['name', 'art', 'aufbau', 'ziel']);
    expect(s.properties.art.enum).toEqual(['', 'Spielform', 'Athletik']);
    expect(s.additionalProperties).toBe(false);
  });

  it('schickt Sonnet 5.5 mit Schema und Schlüssel vom Server und übernimmt nur bekannte Felder', async () => {
    antwort = { status: 200, body: msg(JSON.stringify({ name: 'Doppelter Sechzehner', art: 'Fußballtennis', aufbau: 'Zwei Strafräume', ziel: '', extra: 'nein' })) };
    const f = await kiDienst('sk-test', url)({ maske: 'Übung erfassen', text: 'Doppelter Sechzehner, zwei Strafräume …', felder: FELDER, kontext: 'Max Muster' });
    expect(letzte.pfad).toBe('/v1/messages');
    expect(letzte.kopf.authorization).toBe('Bearer sk-test');
    expect(letzte.body.model).toBe('claude-sonnet-5-5');
    expect(letzte.body.output_config.format.type).toBe('json_schema');
    expect(letzte.body.messages[0].content).toContain('Doppelter Sechzehner, zwei Strafräume');
    expect(letzte.body.messages[0].content).toContain('Max Muster');
    expect(f).toEqual({ name: 'Doppelter Sechzehner', art: '', aufbau: 'Zwei Strafräume', ziel: '' });
  });

  it('erkennt mehrere Übungen im PDF samt Skizzen-Rahmen', async () => {
    const u = (name: string, seite: number) => ({ phase: 'Hauptteil 1', skizze: { seite, links: 4, oben: 15, rechts: 50, unten: 39 }, felder: { name, art: 'Spielform', aufbau: 'Feld', ziel: '' } });
    antwort = { status: 200, body: msg(JSON.stringify({ thema: 'Spielaufbau', uebungen: [u('Erste', 1), { ...u('Zweite', 0), skizze: { seite: 0, links: 0, oben: 0, rechts: 0, unten: 0 } }, u('', 3), { ...u('Vierte', 4), skizze: { seite: 4, links: 0.05, oben: 0.15, rechts: 0.5, unten: 0.4 } }, { ...u('Fünfte', 5), skizze: { seite: 5, links: 0, oben: 0, rechts: 0, unten: 0 } }] })) };
    const pdf = Buffer.from('%PDF-1.4\n%%EOF\n').toString('base64');
    const r = await kiPdfDienst('sk', url)({ pdf, felder: FELDER });
    const inhalt = letzte.body.messages[0].content;
    expect(inhalt[0]).toEqual({ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: pdf } });
    expect(letzte.body.output_config.format.schema.properties.uebungen.type).toBe('array');
    expect(r.thema).toBe('Spielaufbau');
    expect(r.uebungen.map((x) => x.felder.name)).toEqual(['Erste', 'Zweite', '', 'Vierte', 'Fünfte']);
    expect(r.uebungen[0].skizze).toEqual({ seite: 1, rahmen: { links: 4, oben: 15, rechts: 50, unten: 39 } });
    expect(r.uebungen[1].skizze).toBeNull();
    expect(r.uebungen[3].skizze).toEqual({ seite: 4, rahmen: { links: 5, oben: 15, rechts: 50, unten: 40 } });
    expect(r.uebungen[4].skizze).toEqual({ seite: 5, rahmen: null });
    await expect(kiPdfDienst('sk', url)({ pdf: Buffer.from('kein pdf').toString('base64'), felder: FELDER })).rejects.toThrow(/kein PDF/);
  });

  it('erkennt Übungen auf Fotos: jedes Bild mit Nummer, Typ aus den Anfangsbytes', async () => {
    antwort = { status: 200, body: msg(JSON.stringify({ thema: '', uebungen: [{ phase: '', skizze: { seite: 2, links: 0, oben: 0, rechts: 100, unten: 100 }, felder: { name: 'Rondo 4 gegen 2', art: '', aufbau: '', ziel: '' } }] })) };
    const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]).toString('base64'), png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).toString('base64');
    const r = await kiPdfDienst('sk', url)({ bilder: [jpg, png], felder: FELDER });
    const inhalt = letzte.body.messages[0].content;
    expect(inhalt[0]).toEqual({ type: 'text', text: 'Bild 1:' });
    expect(inhalt[1]).toEqual({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: jpg } });
    expect(inhalt[3].source.media_type).toBe('image/png');
    expect(inhalt[4].text).toContain('in den 2 beigefügten Bildern');
    expect(r.uebungen[0].skizze).toEqual({ seite: 2, rahmen: { links: 0, oben: 0, rechts: 100, unten: 100 } });
    await expect(kiPdfDienst('sk', url)({ bilder: [Buffer.from('GIF89a').toString('base64')], felder: FELDER })).rejects.toThrow(/unbekanntes Format/);
    await expect(kiPdfDienst('sk', url)({ bilder: [], felder: FELDER })).rejects.toThrow(/1 bis 20/);
  });

  it('meldet verständliche Fehler', async () => {
    antwort = { status: 401, body: { type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } } };
    await expect(kiDienst('falsch', url)({ maske: 'x', text: 'a', felder: FELDER })).rejects.toThrow(/Schlüssel/);
    antwort = { status: 200, body: msg('', 'refusal') };
    await expect(kiDienst('sk', url)({ maske: 'x', text: 'a', felder: FELDER })).rejects.toThrow(/nicht verarbeitet/);
    await expect(kiDienst('sk', url)({ maske: 'x', text: '  ', felder: FELDER })).rejects.toThrow(/Kein Text/);
  });
});
