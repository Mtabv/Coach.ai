import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { pdfSeitenZeichnen } from './pdfSeiten';

/** Kleines PDF mit `n` Seiten, je ein grünes Rechteck (erfundener Inhalt). */
function testPdf(n: number): Buffer {
  const obj: string[] = [];
  const kids = Array.from({ length: n }, (_, i) => `${3 + i * 2} 0 R`).join(' ');
  obj.push('<< /Type /Catalog /Pages 2 0 R >>', `<< /Type /Pages /Kids [${kids}] /Count ${n} >>`);
  for (let i = 0; i < n; i++) {
    const inhalt = '0 0.6 0.4 rg 30 500 250 180 re f';
    obj.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents ${4 + i * 2} 0 R >>`, `<< /Length ${inhalt.length} >>\nstream\n${inhalt}\nendstream`);
  }
  let out = '%PDF-1.4\n'; const pos: number[] = [];
  obj.forEach((o, i) => { pos.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const x = out.length;
  out += `xref\n0 ${obj.length + 1}\n0000000000 65535 f \n${pos.map((p) => `${String(p).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${obj.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF\n`;
  return Buffer.from(out, 'latin1');
}

const poppler = (() => { try { execFileSync('pdfinfo', ['-v'], { stdio: 'ignore' }); return true; } catch { return false; } })();

describe('PDF-Seiten zeichnen', () => {
  it.skipIf(!poppler)('zeichnet nur die gewünschten Seiten als JPEG', async () => {
    let gesehen = 0;
    const r = await pdfSeitenZeichnen(testPdf(3), (zahl) => { gesehen = zahl; return [3, 1, 1, 7]; }, 400);
    expect(gesehen).toBe(3);
    expect(r.seitenzahl).toBe(3);
    expect(Object.keys(r.seiten)).toEqual(['1', '3']);
    const jpg = Buffer.from(r.seiten[1].split(',')[1], 'base64');
    expect(jpg[0]).toBe(0xff); expect(jpg[1]).toBe(0xd8);
  });

  it('meldet einen verständlichen Fehler bei kaputten PDFs', async () => {
    const r = await pdfSeitenZeichnen(Buffer.from('%PDF-1.4 kaputt'), () => [1]);
    expect(r.seiten).toEqual({});
    expect(r.fehler).toMatch(/nicht gezeichnet/);
  });
});
