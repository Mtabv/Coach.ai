import { describe, expect, it } from 'vitest';
import { aktiveSpieler, vorschlagAnwenden, vorschlagPruefen, VorschlagsFehler } from './kiAktionen';

const DATEN = {
  kaderNamen: { 'p-a': 'Anton Adler', 'p-b': 'Ben Bauer', 'p-c': 'Carl Christ' },
  settings: { rhythm: [{ wd: 2, time: '19:00', dur: 90, place: 'Sportplatz' }] },
  events: [
    { id: 'e2026-12-18', date: '2026-12-18', type: 'tr', time: '19:00', dur: 90 },
    { id: 'e2027-01-08', date: '2027-01-08', type: 'tr', time: '19:00', dur: 90 },
    { id: 'g1', date: '2026-12-20', type: 'gm', opp: 'SV Nord' },
  ],
  duties: [{ id: 'd1', ev: 'e2026-12-18', title: 'Bälle' }],
  absences: [],
  state: { inaktiv: { 'p-c': '2026-12-01' } },
};
const HEUTE = '2026-12-15';

describe('Vorschläge von 11Plan KI', () => {
  it('Winterpause: Trainings löschen mit Vorschau, Team-Info nur wenn bestätigt', () => {
    const { vorschlag, vorschau } = vorschlagPruefen({ titel: 'Winterpause', schritte: [{ art: 'termin_loeschen', termin_ids: ['e2026-12-18', 'e2027-01-08'] }], mitteilung: 'Training fällt bis 24.01. aus.' }, DATEN, HEUTE);
    expect(vorschau).toEqual({ punkte: ['Löschen: Training Fr 18.12., 19:00', 'Löschen: Training Fr 08.01., 19:00'], nachrichten: [], aendertDaten: true, teamFrage: true });
    const still = vorschlagAnwenden(vorschlag, DATEN, HEUTE, null);
    expect(still.events.map((e: any) => e.id)).toEqual(['g1']);
    expect(still.duties).toEqual([]);
    expect(still.state.notices ?? []).toEqual([]);
    const mitInfo = vorschlagAnwenden(vorschlag, DATEN, HEUTE, 'Training fällt bis 24.01. aus.');
    // nur aktive Spieler (Carl ist inaktiv)
    expect(mitInfo.state.notices.map((n: any) => n.to)).toEqual(['p-a', 'p-b']);
    expect(mitInfo.sentMsgs[0]).toMatchObject({ title: 'Info ans Team: Winterpause', channel: 'Push an 2 Spieler' });
    expect(DATEN.events).toHaveLength(3); // Original unverändert
  });

  it('Eigene Aufgabe fürs Trainerteam: ohne Frage nach Team-Nachricht, landet in state.eigeneAufgaben', () => {
    const { vorschlag, vorschau } = vorschlagPruefen({ titel: 'Trikots bestellen', schritte: [{ art: 'aufgabe_anlegen', titel: 'Trikots bei Sport Müller bestellen', datum: '2026-12-21', notiz: 'Größen M und L' }] }, DATEN, HEUTE);
    expect(vorschau).toEqual({ punkte: ['Aufgabe: Trikots bei Sport Müller bestellen (fällig Mo 21.12.) · Größen M und L'], nachrichten: [], aendertDaten: true, teamFrage: false });
    const d = vorschlagAnwenden(vorschlag, DATEN, HEUTE, null);
    expect(d.state.eigeneAufgaben).toMatchObject([{ titel: 'Trikots bei Sport Müller bestellen', faellig: '2026-12-21', notiz: 'Größen M und L', am: HEUTE, von: 'ki' }]);
    expect(d.state.notices ?? []).toEqual([]);
    expect(() => vorschlagPruefen({ titel: 'x', schritte: [{ art: 'aufgabe_anlegen' }] }, DATEN, HEUTE)).toThrow(VorschlagsFehler);
    // gemischt mit Termin: dann wird nach der Team-Nachricht gefragt
    expect(vorschlagPruefen({ titel: 'x', schritte: [{ art: 'aufgabe_anlegen', titel: 'A' }, { art: 'termin_anlegen', typ: 'Training', datum: '2027-01-05' }] }, DATEN, HEUTE).vorschau.teamFrage).toBe(true);
  });

  it('Weihnachtsgruß an alle, Nachricht an einzelne Spieler, mit bearbeitetem Text', () => {
    const { vorschlag, vorschau } = vorschlagPruefen({ titel: 'Frohe Weihnachten', schritte: [{ art: 'nachricht', an_alle: true, text: 'Frohe Weihnachten! 🎄' }, { art: 'nachricht', spieler_ids: ['p-b'], text: 'Gute Besserung' }] }, DATEN, HEUTE);
    expect(vorschau.aendertDaten).toBe(false);
    expect(vorschau.nachrichten).toEqual([{ schritt: 0, an: 'alle aktiven Spieler', anzahl: 2, text: 'Frohe Weihnachten! 🎄' }, { schritt: 1, an: 'Ben Bauer', anzahl: 1, text: 'Gute Besserung' }]);
    const d = vorschlagAnwenden(vorschlag, DATEN, HEUTE, null, { 0: 'Frohe Weihnachten & guten Rutsch <3' });
    expect(d.state.notices.map((n: any) => [n.to, n.text])).toEqual([['p-a', 'Frohe Weihnachten &amp; guten Rutsch &lt;3'], ['p-b', 'Frohe Weihnachten &amp; guten Rutsch &lt;3'], ['p-b', 'Gute Besserung']]);
  });

  it('legt Termine an, ändert sie, trägt Abwesenheiten ein und setzt Spieler inaktiv', () => {
    const { vorschlag } = vorschlagPruefen({ titel: 'Mix', schritte: [
      { art: 'termin_anlegen', typ: 'Termin', titel: 'Weihnachtsfeier', datum: '2026-12-19', uhrzeit: '19:00', ort: 'Vereinsheim' },
      { art: 'termin_anlegen', typ: 'Training', datum: '2027-01-12', uhrzeit: '18:30' },
      { art: 'termin_aendern', termin_id: 'e2027-01-08', uhrzeit: '18:00', ort: 'Halle' },
      { art: 'abwesenheit_eintragen', spieler_ids: ['p-a'], von: '2026-12-20', bis: '2027-01-05', grund: 'Urlaub' },
      { art: 'spieler_inaktiv', spieler_ids: ['p-b'], datum: '2027-01-01' },
      { art: 'spieler_aktiv', spieler_ids: ['p-c'] },
    ] }, DATEN, HEUTE);
    const d = vorschlagAnwenden(vorschlag, DATEN, HEUTE, null);
    expect(d.events.find((e: any) => e.title === 'Weihnachtsfeier')).toMatchObject({ type: 'ev', date: '2026-12-19', place: 'Vereinsheim', rsvp: true });
    expect(d.events.find((e: any) => e.date === '2027-01-12')).toMatchObject({ type: 'tr', time: '18:30', dur: 90, place: 'Sportplatz', extra: true });
    expect(d.events.find((e: any) => e.id === 'e2027-01-08')).toMatchObject({ time: '18:00', place: 'Halle' });
    expect(d.absences).toEqual([{ pid: 'p-a', from: '2026-12-20', to: '2027-01-05', why: 'Urlaub', kind: 'abwesend', src: 'trainer' }]);
    expect(d.state.inaktiv).toEqual({ 'p-b': '2027-01-01' });
    expect(aktiveSpieler(d, '2027-01-02')).toEqual(['p-a', 'p-c']);
  });

  it('lehnt Unsinn mit einer Erklärung ab', () => {
    const f = (v: unknown) => { try { vorschlagPruefen(v, DATEN, HEUTE); return ''; } catch (e) { expect(e).toBeInstanceOf(VorschlagsFehler); return (e as Error).message; } };
    expect(f({ titel: 'x', schritte: [{ art: 'termin_loeschen', termin_ids: ['g1'] }] })).toMatch(/Spiel von fussball.de/);
    expect(f({ titel: 'x', schritte: [{ art: 'termin_loeschen', termin_ids: ['gibtsnicht'] }] })).toMatch(/gibt es nicht/);
    expect(f({ titel: 'x', schritte: [{ art: 'nachricht', spieler_ids: ['p-zz'], text: 'Hi' }] })).toMatch(/Spieler p-zz/);
    expect(f({ titel: 'x', schritte: [{ art: 'abwesenheit_eintragen', spieler_ids: ['p-a'], von: '2026-12-20', bis: '2026-12-01' }] })).toMatch(/bis liegt vor von/);
    expect(f({ titel: 'x', schritte: [] })).toMatch(/Keine Schritte/);
  });
});
