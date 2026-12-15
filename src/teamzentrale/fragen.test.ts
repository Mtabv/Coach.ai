import { describe, expect, it } from 'vitest';
import { markdown } from './fragen';

describe('Frag 11Plan: Antwort-Darstellung', () => {
  it('zeigt Tabellen, Listen und Hervorhebungen und escaped HTML', () => {
    const html = markdown('## Hinrunde\n\n| Spieltag | Gegner | Ergebnis |\n|---|---|---|\n| 1 | KSV <b>II</b> | **2:1** |\n\n- Luis: 9 von 12\n- Tim\n\n_Gezählt aus 12 Freitagstrainings._');
    expect(html).toContain('<h4>Hinrunde</h4>');
    expect(html).toContain('<th>Gegner</th>');
    expect(html).toContain('<td>KSV &lt;b&gt;II&lt;/b&gt;</td>');
    expect(html).toContain('<td><b>2:1</b></td>');
    expect(html).toContain('<ul><li>Luis: 9 von 12</li><li>Tim</li></ul>');
    expect(html).toContain('<p><i>Gezählt aus 12 Freitagstrainings.</i></p>');
    expect(markdown('<script>x</script>')).not.toContain('<script>');
  });
});
