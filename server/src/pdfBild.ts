import { deflateSync, inflateSync } from 'node:zlib';

/**
 * Holt das größte eingebettete Bild aus einem PDF, z. B. die Skizze einer Übung von einer Trainingsplattform.
 * Unterstützt die üblichen Fälle: JPEG (DCTDecode) wird unverändert geliefert, Rohdaten (FlateDecode, RGB oder Grau,
 * 8 Bit, mit oder ohne PNG-Prädiktor) werden als PNG verpackt. Andere Formate werden übersprungen.
 * Ergebnis: Daten-Adresse (data:image/…;base64,…) oder null.
 */
export function pdfBild(pdf: Buffer, minKante = 200): string | null {
  const text = pdf.toString('latin1');
  const objekte = new Map<string, string>();
  const objRe = /(\d+)\s+(\d+)\s+obj\b/g;
  let m: RegExpExecArray | null;
  // Wörterbücher aller Objekte (für indirekte Längen und Farbräume)
  while ((m = objRe.exec(text))) {
    const start = m.index + m[0].length, ende = text.indexOf('endobj', start);
    if (ende < 0) break;
    objekte.set(`${m[1]} ${m[2]}`, text.slice(start, Math.min(ende, start + 4000)));
  }
  const zahl = (dict: string, key: string): number | null => {
    const r = new RegExp(`/${key}\\s+(\\d+)(?:\\s+(\\d+)\\s+R)?`).exec(dict);
    if (!r) return null;
    if (r[2] !== undefined) { const o = objekte.get(`${r[1]} ${r[2]}`); const n = o ? /^\s*(\d+)/.exec(o) : null; return n ? Number(n[1]) : null; }
    return Number(r[1]);
  };
  const kanaele = (dict: string): number | null => {
    if (/\/ColorSpace\s*\/DeviceRGB/.test(dict)) return 3;
    if (/\/ColorSpace\s*\/DeviceGray/.test(dict)) return 1;
    if (/\/ColorSpace\s*\/DeviceCMYK/.test(dict)) return null;
    const icc = /\/ColorSpace\s*\[\s*\/ICCBased\s+(\d+)\s+(\d+)\s+R\s*\]/.exec(dict) || /\/ColorSpace\s+(\d+)\s+(\d+)\s+R/.exec(dict);
    if (icc) {
      const o = objekte.get(`${icc[1]} ${icc[2]}`) ?? '';
      const n = /\/N\s+(\d+)/.exec(o);
      if (n) return Number(n[1]) === 3 ? 3 : Number(n[1]) === 1 ? 1 : null;
      const inner = /\[\s*\/ICCBased\s+(\d+)\s+(\d+)\s+R\s*\]/.exec(o);
      if (inner) { const n2 = /\/N\s+(\d+)/.exec(objekte.get(`${inner[1]} ${inner[2]}`) ?? ''); return n2 && Number(n2[1]) === 3 ? 3 : n2 && Number(n2[1]) === 1 ? 1 : null; }
    }
    return null;
  };

  let bestes: { flaeche: number; url: string } | null = null;
  objRe.lastIndex = 0;
  while ((m = objRe.exec(text))) {
    const start = m.index + m[0].length, s = text.indexOf('stream', start), ende = text.indexOf('endobj', start);
    if (s < 0 || ende < 0 || s > ende) continue;
    const dict = text.slice(start, s);
    if (!/\/Subtype\s*\/Image/.test(dict)) continue;
    const w = zahl(dict, 'Width'), h = zahl(dict, 'Height');
    if (!w || !h || Math.min(w, h) < minKante || (bestes && w * h <= bestes.flaeche)) continue;
    let d0 = s + 'stream'.length;
    if (text[d0] === '\r') d0++;
    if (text[d0] === '\n') d0++;
    const len = zahl(dict, 'Length');
    const d1 = len && d0 + len <= pdf.length ? d0 + len : text.indexOf('endstream', d0);
    if (d1 < 0) continue;
    const daten = pdf.subarray(d0, d1);
    try {
      if (/\/Filter\s*(\[\s*)?\/DCTDecode/.test(dict)) { bestes = { flaeche: w * h, url: `data:image/jpeg;base64,${daten.toString('base64')}` }; continue; }
      if (!/\/Filter\s*(\[\s*)?\/FlateDecode\s*\]?/.test(dict) || /\/Filter\s*\[[^\]]*\/FlateDecode\s+\//.test(dict)) continue;
      const bpc = zahl(dict, 'BitsPerComponent') ?? 8, n = kanaele(dict);
      if (bpc !== 8 || !n) continue;
      const roh = inflateSync(daten), zeile = w * n;
      const praed = zahl(dict, 'Predictor') ?? 1;
      let png: Buffer;
      if (praed >= 10) {
        if (roh.length < (zeile + 1) * h) continue;
        png = pngAus(w, h, n, roh.subarray(0, (zeile + 1) * h));
      } else if (praed === 1) {
        if (roh.length < zeile * h) continue;
        const mitFilter = Buffer.alloc((zeile + 1) * h);
        for (let y = 0; y < h; y++) roh.copy(mitFilter, y * (zeile + 1) + 1, y * zeile, (y + 1) * zeile);
        png = pngAus(w, h, n, mitFilter);
      } else continue;
      bestes = { flaeche: w * h, url: `data:image/png;base64,${png.toString('base64')}` };
    } catch { /* Bild nicht lesbar: überspringen */ }
  }
  return bestes?.url ?? null;
}

const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(b: Buffer): number { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function chunk(typ: string, daten: Buffer): Buffer {
  const len = Buffer.alloc(4); len.writeUInt32BE(daten.length);
  const td = Buffer.concat([Buffer.from(typ, 'latin1'), daten]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
/** PNG aus Zeilen mit vorangestelltem Filterbyte (wie PNG-Prädiktor im PDF). */
function pngAus(w: number, h: number, kanaele: number, zeilen: Buffer): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = kanaele === 3 ? 2 : 0; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(zeilen)), chunk('IEND', Buffer.alloc(0))]);
}
