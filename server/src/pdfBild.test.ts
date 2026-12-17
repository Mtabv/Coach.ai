import { describe, expect, it } from 'vitest';
import { deflateSync } from 'node:zlib';
import { pdfBild } from './pdfBild.js';

/** Kleines Test-PDF mit einem Bildobjekt (erfundene Daten). */
function pdfMit(bildDict: string, daten: Buffer): Buffer {
  return Buffer.concat([
    Buffer.from(`%PDF-1.4\n1 0 obj\n<< /Type /XObject /Subtype /Image ${bildDict} /Length ${daten.length} >>\nstream\n`, 'latin1'),
    daten,
    Buffer.from('\nendstream\nendobj\n2 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n', 'latin1'),
  ]);
}

describe('pdfBild', () => {
  it('liefert ein JPEG-Bild direkt als data-URL', () => {
    const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 0xff, 0xd9]);
    const url = pdfBild(pdfMit('/Width 400 /Height 300 /BitsPerComponent 8 /ColorSpace /DeviceRGB /Filter /DCTDecode', jpg));
    expect(url).toBe('data:image/jpeg;base64,' + jpg.toString('base64'));
  });

  it('verpackt ein Flate-Bild als PNG', () => {
    const w = 240, h = 210, roh = Buffer.alloc(w * h * 3, 200);
    const url = pdfBild(pdfMit(`/Width ${w} /Height ${h} /BitsPerComponent 8 /ColorSpace /DeviceRGB /Filter /FlateDecode`, deflateSync(roh)));
    expect(url?.startsWith('data:image/png;base64,')).toBe(true);
    const png = Buffer.from(url!.split(',')[1], 'base64');
    expect(png.subarray(1, 4).toString('latin1')).toBe('PNG');
    expect(png.readUInt32BE(16)).toBe(w);
    expect(png.readUInt32BE(20)).toBe(h);
  });

  it('ignoriert kleine Bilder (z. B. QR-Codes, Logos) und PDFs ohne Bild', () => {
    const roh = deflateSync(Buffer.alloc(80 * 80, 0));
    expect(pdfBild(pdfMit('/Width 80 /Height 80 /BitsPerComponent 8 /ColorSpace /DeviceGray /Filter /FlateDecode', roh))).toBeNull();
    expect(pdfBild(Buffer.from('%PDF-1.4\n%%EOF\n'))).toBeNull();
  });
});
