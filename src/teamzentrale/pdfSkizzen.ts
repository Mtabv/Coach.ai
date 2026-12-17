/**
 * Skizzen aus einem PDF ausschneiden: Die Seite wird im Browser gezeichnet (pdf.js), danach wird der Bereich
 * der Skizze gesucht. So klappt es mit eingebetteten Bildern und mit gezeichneten Skizzen (Vektorgrafik).
 * Die KI liefert einen ungefähren Rahmen; der genaue Rand kommt aus dem Seitenbild selbst
 * (Blöcke, die durch weiße Streifen getrennt sind).
 */

export interface Rahmen { links: number; oben: number; rechts: number; unten: number }
interface Block { x0: number; y0: number; x1: number; y1: number }
type PdfDok = { numPages: number; getPage(n: number): Promise<{ getViewport(o: { scale: number }): { width: number; height: number }; render(o: object): { promise: Promise<void> } }> };

let pdfjsLaden: Promise<{ getDocument(o: object): { promise: Promise<PdfDok> } }> | null = null;

/** pdf.js erst bei Bedarf laden (groß, wird nur beim Import gebraucht). */
async function pdfjs() {
  pdfjsLaden ??= (async () => {
    const [lib, worker] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')]);
    lib.GlobalWorkerOptions.workerSrc = worker.default;
    return lib as unknown as { getDocument(o: object): { promise: Promise<PdfDok> } };
  })();
  return pdfjsLaden;
}

export async function pdfOeffnen(daten: ArrayBuffer): Promise<PdfDok> {
  const lib = await pdfjs();
  return lib.getDocument({ data: new Uint8Array(daten.slice(0)), isEvalSupported: false }).promise;
}

/** Seite als Bild zeichnen (Breite in Pixeln). */
export async function seiteZeichnen(dok: PdfDok, nr: number, breite = 2000): Promise<HTMLCanvasElement> {
  const seite = await dok.getPage(nr);
  const v1 = seite.getViewport({ scale: 1 }), vp = seite.getViewport({ scale: breite / v1.width });
  const c = document.createElement('canvas');
  c.width = Math.round(vp.width); c.height = Math.round(vp.height);
  const x = c.getContext('2d')!;
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
  await seite.render({ canvasContext: x, canvas: c, viewport: vp }).promise;
  return c;
}

/** Tinte = nicht (fast) weiß. */
function tinte(c: HTMLCanvasElement): Uint8Array {
  const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data, m = new Uint8Array(c.width * c.height);
  for (let i = 0, j = 0; j < m.length; i += 4, j++) m[j] = Math.min(d[i], d[i + 1], d[i + 2]) < 232 ? 1 : 0;
  return m;
}

/** Läufe mit Tinte, getrennt durch mindestens `luecke` leere Zeilen/Spalten. */
function laeufe(profil: number[], luecke: number): [number, number][] {
  const out: [number, number][] = [];
  let start = -1, leer = 0;
  profil.forEach((v, i) => {
    if (v) { if (start < 0) start = i; leer = 0; }
    else if (start >= 0 && ++leer >= luecke) { out.push([start, i - leer + 1]); start = -1; leer = 0; }
  });
  if (start >= 0) out.push([start, profil.length - leer]);
  return out;
}

/** Seite in Blöcke zerlegen (abwechselnd waagerecht und senkrecht an weißen Streifen schneiden). */
export function bloecke(m: Uint8Array, w: number, h: number, luecke = Math.max(10, Math.round(w / 110))): Block[] {
  const out: Block[] = [];
  const schneiden = (b: Block, tiefe: number) => {
    const bw = b.x1 - b.x0, bh = b.y1 - b.y0, min = 1 + Math.floor(bw * 0.002);
    const zeilen: number[] = [];
    for (let y = b.y0; y < b.y1; y++) { let n = 0; for (let x = b.x0, i = y * w + b.x0; x < b.x1; x++, i++) n += m[i]; zeilen.push(n >= min ? 1 : 0); }
    const z = laeufe(zeilen, luecke);
    if (!z.length) return;
    if (z.length > 1 && tiefe < 14) { for (const [a, e] of z) schneiden({ ...b, y0: b.y0 + a, y1: b.y0 + e }, tiefe + 1); return; }
    const y0 = b.y0 + z[0][0], y1 = b.y0 + z[0][1], minS = 1 + Math.floor((y1 - y0) * 0.002);
    const spalten: number[] = [];
    for (let x = b.x0; x < b.x1; x++) { let n = 0; for (let y = y0, i = y0 * w + x; y < y1; y++, i += w) n += m[i]; spalten.push(n >= minS ? 1 : 0); }
    const s = laeufe(spalten, luecke);
    if (!s.length) return;
    if (s.length > 1 && tiefe < 14) { for (const [a, e] of s) schneiden({ x0: b.x0 + a, x1: b.x0 + e, y0, y1 }, tiefe + 1); return; }
    if (bh > 0) out.push({ x0: b.x0 + s[0][0], x1: b.x0 + s[0][1], y0, y1 });
  };
  schneiden({ x0: 0, y0: 0, x1: w, y1: h }, 0);
  return out;
}

const flaeche = (b: Block) => Math.max(0, b.x1 - b.x0) * Math.max(0, b.y1 - b.y0);
const schnitt = (a: Block, b: Block): Block => ({ x0: Math.max(a.x0, b.x0), y0: Math.max(a.y0, b.y0), x1: Math.min(a.x1, b.x1), y1: Math.min(a.y1, b.y1) });

/** Rand auf die Tinte zuschneiden. */
function zuschneiden(m: Uint8Array, w: number, b: Block): Block | null {
  let x0 = b.x1, y0 = b.y1, x1 = b.x0, y1 = b.y0;
  for (let y = b.y0; y < b.y1; y++) for (let x = b.x0, i = y * w + b.x0; x < b.x1; x++, i++) if (m[i]) { if (x < x0) x0 = x; if (x >= x1) x1 = x + 1; if (y < y0) y0 = y; if (y >= y1) y1 = y + 1; }
  return x1 > x0 && y1 > y0 ? { x0, y0, x1, y1 } : null;
}

/**
 * Bereich der Skizze auf einer gezeichneten Seite finden.
 * Bevorzugt den Block (Bild oder Zeichnung), der am besten zum Rahmen der KI passt; sonst den Rahmen selbst, auf die Tinte zugeschnitten.
 */
export function skizzeFinden(c: HTMLCanvasElement, r: Rahmen | null): Block | null {
  const w = c.width, h = c.height, m = tinte(c);
  const seite = w * h;
  const kandidaten = bloecke(m, w, h).filter((b) => flaeche(b) >= seite * 0.012 && (b.x1 - b.x0) > w * 0.12 && (b.y1 - b.y0) > h * 0.05)
    .map((b) => { let n = 0; for (let y = b.y0; y < b.y1; y += 2) for (let x = b.x0, i = y * w + b.x0; x < b.x1; x += 2, i += 2) n += m[i]; return { b, dichte: n / (flaeche(b) / 4) }; });
  if (!r) {
    // Ohne Rahmen: größter dichter Block (Bild oder gefüllte Zeichnung)
    const d = kandidaten.filter((k) => k.dichte > 0.45).sort((a, b) => flaeche(b.b) - flaeche(a.b))[0];
    return d?.b ?? null;
  }
  const k: Block = { x0: Math.round(r.links / 100 * w), y0: Math.round(r.oben / 100 * h), x1: Math.round(r.rechts / 100 * w), y1: Math.round(r.unten / 100 * h) };
  let best: Block | null = null, bestWert = 0;
  for (const { b } of kandidaten) {
    const s = flaeche(schnitt(b, k)), iou = s / (flaeche(b) + flaeche(k) - s);
    if (iou > bestWert) { bestWert = iou; best = b; }
  }
  if (best && bestWert >= 0.4) return best;
  // Liegt der Rahmen der KI daneben: dichter Block (Bild, gefüllte Zeichnung), der den Rahmen am meisten überlappt
  const dicht = kandidaten.filter((x) => x.dichte > 0.45).map((x) => ({ b: x.b, s: flaeche(schnitt(x.b, k)) })).sort((a, b) => b.s - a.s)[0];
  if (dicht && dicht.s > 0) return dicht.b;
  // Rahmen leicht vergrößern und auf die Tinte zuschneiden
  const rand = Math.round(Math.min(w, h) * 0.015);
  const gross = { x0: Math.max(0, k.x0 - rand), y0: Math.max(0, k.y0 - rand), x1: Math.min(w, k.x1 + rand), y1: Math.min(h, k.y1 + rand) };
  return zuschneiden(m, w, gross);
}

/** Ausschnitt als JPEG (längste Kante höchstens `max`). */
export function ausschneiden(c: HTMLCanvasElement, b: Block, max = 1600): string {
  const bw = b.x1 - b.x0, bh = b.y1 - b.y0, f = Math.min(1, max / Math.max(bw, bh));
  const z = document.createElement('canvas');
  z.width = Math.max(1, Math.round(bw * f)); z.height = Math.max(1, Math.round(bh * f));
  const x = z.getContext('2d')!;
  x.fillStyle = '#fff'; x.fillRect(0, 0, z.width, z.height);
  x.drawImage(c, b.x0, b.y0, bw, bh, 0, 0, z.width, z.height);
  return z.toDataURL('image/jpeg', 0.85);
}
