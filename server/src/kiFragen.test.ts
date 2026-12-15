import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createServer, type Server } from 'node:http';
import { datenbankBauen, fragenDienst, kontext, realAusHtml, rohdatenLesen, sqlAusfuehren, wochentag, type Quelle } from './kiFragen';
import { KI_MODELL } from './ki';

/** Kleine Mannschaft: drei Freitags- und ein Dienstagstraining, ein Spiel, eine Abwesenheit, eine Absage. */
const QUELLE: Quelle = {
  heute: '2026-12-12',
  daten: {
    kaderNamen: { 'p-luis-maier': 'Luis Maier', 'p-tom-berg': 'Tom Berg' },
    events: [
      { id: 'e1', date: '2026-11-20', type: 'tr', time: '19:30' },
      { id: 'e2', date: '2026-11-27', type: 'tr', time: '19:30', unit: 'u1', focus: 'pr1' },
      { id: 'e3', date: '2026-12-04', type: 'tr', time: '19:30' },
      { id: 'e4', date: '2026-12-01', type: 'tr', time: '19:30' },
      { id: 'e5', date: '2026-12-18', type: 'tr', time: '19:30' },
      { id: 'g1', date: '2026-11-29', type: 'gm', opp: 'SV Beispiel', home: true, res: '3:1', comp: 'Gruppenliga, 15. Spieltag', kind: 'liga' },
      { id: 'v1', date: '2026-11-27', type: 'ev', title: 'Weihnachtsfeier' },
    ],
    absences: [{ pid: 'p-luis-maier', from: '2026-11-26', to: '2026-11-29', why: 'Verletzung', kind: 'verletzung' }],
    units: [{ id: 'u1', name: 'Gegenpressing' }],
    principles: [{ id: 'pr1', name: 'Hoch anlaufen' }],
    talks: { 'p-tom-berg': [{ date: '2026-11-30', anlass: 'Einsatzzeit', notizen: 'will mehr spielen', status: 'erledigt' }] },
    duties: [{ id: 'd1', title: 'Material', from: '2026-11-23', to: '2026-11-29', slots: 1, who: ['p-tom-berg'] }],
    state: {
      att: { e3: { 'p-luis-maier': { s: 'nein', why: 'Arbeit' } } },
      grades: { g1: { 'p-luis-maier': '2,5', 'p-tom-berg': '3' } },
      guests: { e1: [{ id: 'x', name: 'Max Gast', team: 'A-Jugend' }] },
      imgs: { a: 'data:image/png;base64,AAAA' },
      texts: { 'vorb-g1': 'Gegner presst hoch', foto: 'data:image/png;base64,BBBB' },
    },
  },
  real: {
    players: [{ name: 'Luis Maier', pos: 'MF', nr: 8, apps: 10, mins: 800, kader: 12, starts: 9, goals: 3, assists: 2 }],
    lineups: { g1: { xi: ['Luis Maier'], bench: ['Tom Berg'], subs: [{ min: 70, inn: 'Tom Berg', out: 'Luis Maier' }] } },
    timeline: { g1: [{ min: "12'", own: true, who: 'Luis Maier', score: '1:0' }] },
    table: Array.from({ length: 16 }, (_, i) => ({ platz: i + 1 })),
  },
};

describe('Inaktive Spieler', () => {
  it('zählen bis zum Vortag normal, ab dem Datum nicht mehr', () => {
    const q: Quelle = { ...QUELLE, daten: { ...QUELLE.daten, state: { ...(QUELLE.daten.state as object), inaktiv: { 'p-tom-berg': '2026-12-01' } } } };
    const db = datenbankBauen(q);
    const tom = sqlAusfuehren(db, "SELECT GROUP_CONCAT(termin_id) FROM (SELECT termin_id FROM teilnahme WHERE spieler_id = 'p-tom-berg' ORDER BY termin_id)").trim().split('\n')[2];
    expect(tom).toBe('e1,e2,g1,v1');
    expect(sqlAusfuehren(db, "SELECT inaktiv_ab FROM spieler WHERE id = 'p-tom-berg'")).toContain('2026-12-01');
  });
});

describe('Zusagen für die kommende Saison', () => {
  it('stehen in der Tabelle zusagen', () => {
    const q: Quelle = { ...QUELLE, daten: { ...QUELLE.daten, state: { ...(QUELLE.daten.state as object), zusage: { '2027/28': { 'p-tom-berg': { w: 'vielleicht', k: 'Job', am: '2026-12-15' } } } } } };
    const r = sqlAusfuehren(datenbankBauen(q), 'SELECT spieler_id, saison, antwort, kommentar FROM zusagen');
    expect(r).toContain('p-tom-berg\t2027/28\tvielleicht\tJob');
  });
});

describe('Daten für 11Plan KI', () => {
  const db = datenbankBauen(QUELLE);
  const zahl = (sql: string) => Number(sqlAusfuehren(db, sql).trim().split('\n')[2]);

  it('zählt die Trainingsbeteiligung nach derselben Regel wie die App', () => {
    expect(wochentag('2026-11-20')).toBe('Freitag');
    // Freitage in der Vergangenheit: e1 (dabei), e2 (verletzt), e3 (Absage)
    const sql = "SELECT SUM(t.dabei) FROM teilnahme t JOIN termine e ON e.id = t.termin_id JOIN spieler s ON s.id = t.spieler_id WHERE s.name LIKE '%Luis%' AND e.art = 'Training' AND e.wochentag = 'Freitag' AND e.vergangen = 1";
    expect(zahl(sql)).toBe(1);
    const gruende = sqlAusfuehren(db, "SELECT termin_id, grund, quelle FROM teilnahme WHERE spieler_id = 'p-luis-maier' AND dabei = 0 ORDER BY termin_id");
    expect(gruende).toContain('e2\tVerletzung\tAbwesenheit');
    expect(gruende).toContain('e3\tArbeit\tAbsage');
    expect(gruende).toContain('g1\tVerletzung\tAbwesenheit');
    // Verletzung sagt Training und Spiel ab, aber nicht die Weihnachtsfeier
    expect(gruende).not.toContain('v1');
  });

  it('übernimmt Spiele, Noten, Gespräche, Dienste und Spielberichte', () => {
    expect(sqlAusfuehren(db, "SELECT gegner, heimspiel, tore_wir, tore_gegner, spieltag, spielart FROM termine WHERE art = 'Spiel'")).toContain('SV Beispiel\t1\t3\t1\t15\tliga');
    expect(sqlAusfuehren(db, "SELECT einheit, schwerpunkt FROM termine WHERE id = 'e2'")).toContain('Gegenpressing\tHoch anlaufen');
    expect(zahl("SELECT note_zahl FROM noten WHERE spieler_id = 'p-luis-maier'")).toBe(2.5);
    expect(sqlAusfuehren(db, 'SELECT notizen FROM gespraeche')).toContain('will mehr spielen');
    expect(sqlAusfuehren(db, 'SELECT spieler_id FROM dienste')).toContain('p-tom-berg');
    expect(sqlAusfuehren(db, 'SELECT name, mannschaft FROM gastspieler')).toContain('Max Gast\tA-Jugend');
    expect(sqlAusfuehren(db, 'SELECT spieler_id, rolle, ausgewechselt_minute FROM spielbericht_einsatz WHERE rolle = \'Startelf\'')).toContain('p-luis-maier\tStartelf\t70');
    expect(sqlAusfuehren(db, 'SELECT position, rueckennummer FROM spieler WHERE id = \'p-luis-maier\'')).toContain('MF\t8');
    expect(zahl('SELECT tore FROM spieler_statistik')).toBe(3);
  });

  it('lässt nur lesende Abfragen zu', () => {
    expect(sqlAusfuehren(db, "DELETE FROM spieler")).toMatch(/^Fehler/);
    expect(sqlAusfuehren(db, "WITH x AS (SELECT 1) DELETE FROM spieler")).toMatch(/^Fehler/);
    expect(sqlAusfuehren(db, "SELECT 1; DROP TABLE spieler")).toMatch(/^Fehler/);
    expect(sqlAusfuehren(db, "ATTACH DATABASE '/tmp/x.db' AS x")).toMatch(/^Fehler/);
    expect(sqlAusfuehren(db, 'WITH RECURSIVE n(x) AS (SELECT 1 UNION ALL SELECT x + 1 FROM n) SELECT x FROM n')).toMatch(/^Fehler/);
    expect(sqlAusfuehren(db, 'SELECT * FROM gibtsnicht')).toMatch(/^Fehler in der Abfrage/);
    expect(zahl('SELECT COUNT(*) FROM spieler')).toBe(2);
  });

  it('zeigt übrige Bereiche ohne Bilder', () => {
    expect(rohdatenLesen(QUELLE, 'übersicht')).toContain('state.texts');
    expect(rohdatenLesen(QUELLE, 'übersicht')).not.toContain('state.imgs');
    const t = rohdatenLesen(QUELLE, 'state.texts');
    expect(t).toContain('Gegner presst hoch');
    expect(t).not.toContain('base64');
    expect(rohdatenLesen(QUELLE, 'state.texts', 'vorb')).not.toContain('foto');
    expect(rohdatenLesen(QUELLE, 'gibtsnicht')).toMatch(/^Den Bereich/);
  });

  it('nennt Datum und Hinrunde im Kontext und liest die Daten aus der gebauten Seite', () => {
    expect(kontext(QUELLE)).toBe('[Heute ist Samstag, 12.12.2026. Die Liga hat 16 Mannschaften, die Hinrunde sind die Spieltage 1 bis 15.]');
    expect(realAusHtml('<script>let a = 1;\nconst REAL = {"games":[1]};\nconst P = 2;</script>')).toEqual({ games: [1] });
    expect(realAusHtml('<p>ohne</p>')).toBeNull();
  });
});

/** Nachgebauter Anthropic-Server: erst eine SQL-Abfrage als Werkzeugaufruf, dann die Antwort. */
let srv: Server, url = '';
const anfragen: Record<string, any>[] = [];
beforeAll(async () => {
  srv = createServer((req, res) => {
    let b = ''; req.on('data', (c) => { b += c; }); req.on('end', () => {
      const body = JSON.parse(b || '{}'); anfragen.push({ body, kopf: req.headers });
      const letzte = body.messages[body.messages.length - 1];
      const ergebnis = Array.isArray(letzte.content) ? letzte.content.find((c: any) => c.type === 'tool_result') : null;
      const content = ergebnis
        ? [{ type: 'text', text: `Luis war bei ${ergebnis.content.trim().split('\n')[2]} von 3 Freitagstrainings dabei.` }]
        : [{ type: 'thinking', thinking: '', signature: 'sig' }, { type: 'tool_use', id: 'tu_1', name: 'sql_abfrage', input: { sql: "SELECT SUM(t.dabei) FROM teilnahme t JOIN termine e ON e.id = t.termin_id WHERE t.spieler_id = 'p-luis-maier' AND e.wochentag = 'Freitag' AND e.vergangen = 1 AND e.art = 'Training'" } }];
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ id: 'msg', type: 'message', role: 'assistant', model: KI_MODELL, content, stop_reason: ergebnis ? 'end_turn' : 'tool_use', stop_sequence: null, usage: { input_tokens: 10, output_tokens: 10 } }));
    });
  });
  await new Promise<void>((r) => srv.listen(0, r));
  url = `http://127.0.0.1:${(srv.address() as { port: number }).port}`;
});
afterAll(() => srv.close());

describe('Frage an Claude', () => {
  it('fragt mit Werkzeugen nach, gibt die Antwort zurück und behält den ganzen Verlauf', async () => {
    const fragen = fragenDienst('test-key', url);
    const r = await fragen([], 'Wie oft war Luis freitags beim Training?', () => QUELLE);
    expect(r.antwort).toBe('Luis war bei 1 von 3 Freitagstrainings dabei.');
    expect(anfragen).toHaveLength(2);
    const erste = anfragen[0].body;
    expect(erste.model).toBe(KI_MODELL);
    expect(erste.tools.map((t: { name: string }) => t.name)).toEqual(['sql_abfrage', 'rohdaten', 'aenderung_vorschlagen']);
    expect(erste.thinking).toEqual({ type: 'adaptive' });
    expect(erste.fallbacks).toBe('default');
    expect(String(anfragen[0].kopf['anthropic-beta'])).toContain('server-side-fallback-2026-07-01');
    expect(erste.messages[0].content).toContain('Heute ist Samstag, 12.12.2026.');
    // Denkblöcke und Werkzeugaufruf gehen unverändert zurück
    expect(anfragen[1].body.messages[1].content[0]).toEqual({ type: 'thinking', thinking: '', signature: 'sig' });
    expect(r.nachrichten).toHaveLength(4);
    // Nachfrage: bisheriger Verlauf wird mitgeschickt
    anfragen.length = 0;
    await fragen(r.nachrichten, 'Und dienstags?', () => QUELLE);
    expect(anfragen[0].body.messages.slice(0, 4)).toEqual(JSON.parse(JSON.stringify(r.nachrichten)));
  });

  it('lehnt leere Fragen ab', async () => {
    await expect(fragenDienst('k', url)([], '  ', () => QUELLE)).rejects.toThrow('Keine Frage.');
  });
});
