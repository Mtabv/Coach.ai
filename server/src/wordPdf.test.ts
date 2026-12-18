import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { wordPruefen, wordZuPdf } from './wordPdf';

const office = (() => { try { execFileSync('soffice', ['--version'], { stdio: 'ignore', timeout: 30_000 }); return true; } catch { return false; } })();

describe('Word in PDF umwandeln', () => {
  it('prüft Endung und Anfangsbytes', () => {
    expect(() => wordPruefen(Buffer.from('{\\rtf1 Hallo}'), 'rtf')).not.toThrow();
    expect(() => wordPruefen(Buffer.from('PK\x03\x04'), 'docx')).not.toThrow();
    expect(() => wordPruefen(Buffer.from('%PDF-1.4'), 'docx')).toThrow(/kein gültiges/);
    expect(() => wordPruefen(Buffer.from('MZ'), 'exe')).toThrow(/nicht unterstützt/);
  });

  it('meldet fehlendes LibreOffice verständlich', async () => {
    await expect(wordZuPdf(Buffer.from('{\\rtf1 Hallo}'), 'rtf', 'gibt-es-nicht-11plan')).rejects.toThrow(/LibreOffice fehlt/);
  });

  it.skipIf(!office)('wandelt ein RTF-Dokument in ein PDF um', async () => {
    const pdf = await wordZuPdf(Buffer.from('{\\rtf1\\ansi Rondo 4 gegen 2\\par Aufbau: 10 x 10 m}'), 'rtf');
    expect(pdf.subarray(0, 5).toString('latin1')).toBe('%PDF-');
  }, 120_000);
});
