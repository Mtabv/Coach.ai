import { describe, expect, it } from 'vitest';
import { aenderungenErmitteln, beschreiben, lesen, setzen } from './protokoll';

const alt = {
  kaderNamen: { 'p-luis': 'Luis Beispiel' },
  events: [{ id: 'a', date: '2026-12-18', type: 'tr' }, { id: 'b', date: '2026-12-19', type: 'ev', title: 'Weihnachtsfeier' }],
  absences: [],
  talks: { 'p-luis': [{ date: '2026-12-01', notizen: 'x' }] },
  state: { att: { a: { 'p-luis': { s: 'ja' } } }, autoren: { x: 1 }, imgs: { y: 'data:…' }, texts: { 'kleidung-g1': 'rot' } },
};

describe('Änderungsprotokoll', () => {
  it('zerlegt ein Speichern in einzelne, lesbare Änderungen und lässt Stempel und Bilder weg', () => {
    const neu = JSON.parse(JSON.stringify(alt));
    neu.events.splice(0, 1);
    neu.absences.push({ id: 'x1', pid: 'p-luis', from: '2026-12-20', to: '2026-12-24', why: 'Urlaub' });
    neu.talks['p-luis'][0].notizen = 'y';
    neu.state.att.a['p-luis'].s = 'nein';
    neu.state.autoren = { x: 2 }; neu.state.imgs = { y: 'data:neu' }; neu.kaderNamen = { 'p-luis': 'Luis B.' };
    const liste = aenderungenErmitteln(alt, neu);
    expect(liste.map((x) => beschreiben(x, alt, neu))).toEqual([
      'Training Fr 18.12. gelöscht',
      'Abwesenheit Luis B. So 20.12.–Do 24.12. eingetragen',
      'Gespräche mit Luis B. geändert',
      'Zu- und Absagen Training Fr 18.12. geändert',
    ]);
    expect(liste[0]).toMatchObject({ pfad: ['events', { id: 'a' }], index: 0 });
  });

  it('setzt gelöschte Einträge an der alten Stelle wieder ein und entfernt angelegte', () => {
    const d = JSON.parse(JSON.stringify(alt));
    setzen(d, ['events', { id: 'a' }], undefined);
    expect(d.events.map((e: { id: string }) => e.id)).toEqual(['b']);
    setzen(d, ['events', { id: 'a' }], alt.events[0], 0);
    expect(d.events.map((e: { id: string }) => e.id)).toEqual(['a', 'b']);
    setzen(d, ['state', 'grades', 'g1'], { 'p-luis': 2 });
    expect(lesen(d, ['state', 'grades', 'g1', 'p-luis'])).toBe(2);
    setzen(d, ['state', 'texts', 'kleidung-g1'], undefined);
    expect(d.state.texts).toEqual({});
  });
});
