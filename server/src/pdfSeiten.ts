import { execFile } from 'node:child_process';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/**
 * PDF-Seiten als Bilder zeichnen (Poppler: pdfinfo, pdftoppm). Damit schneidet der Browser die Skizzen aus,
 * unabhängig davon, ob er selbst PDFs zeichnen kann. Läuft ohne Shell, mit Zeitlimit, in einem eigenen Temp-Ordner.
 */
const lauf = (cmd: string, args: string[], timeout = 60_000) => new Promise<string>((ok, fehler) => {
  execFile(cmd, args, { timeout, maxBuffer: 4 * 1024 * 1024 }, (e, out) => (e ? fehler(e) : ok(String(out))));
});

/** Anzahl der Seiten, oder null, wenn Poppler fehlt oder das PDF nicht lesbar ist. */
export async function pdfSeitenzahl(datei: string): Promise<number | null> {
  try { const m = /^Pages:\s+(\d+)/m.exec(await lauf('pdfinfo', [datei], 20_000)); return m ? Number(m[1]) : null; } catch { return null; }
}

export interface Seitenbilder { seitenzahl: number | null; seiten: Record<number, string>; fehler?: string }

/**
 * Zeichnet die gewünschten Seiten (1-basiert) als JPEG, Breite `breite` Pixel.
 * `seitenWaehlen` bekommt die Seitenzahl und liefert die Seiten, die gebraucht werden.
 */
export async function pdfSeitenZeichnen(pdf: Buffer, seitenWaehlen: (seitenzahl: number) => number[], breite = 2000): Promise<Seitenbilder> {
  const ordner = await mkdtemp(join(tmpdir(), '11plan-pdf-'));
  try {
    const datei = join(ordner, 'eingabe.pdf');
    await writeFile(datei, pdf);
    const seitenzahl = await pdfSeitenzahl(datei);
    if (!seitenzahl) return { seitenzahl: null, seiten: {}, fehler: 'Die PDF-Seiten konnten auf dem Server nicht gezeichnet werden (Poppler fehlt oder das PDF ist nicht lesbar).' };
    const liste = [...new Set(seitenWaehlen(seitenzahl))].filter((n) => Number.isInteger(n) && n >= 1 && n <= seitenzahl).sort((a, b) => a - b).slice(0, 30);
    const seiten: Record<number, string> = {};
    for (const n of liste) {
      const ziel = join(ordner, `s${n}`);
      await lauf('pdftoppm', ['-f', String(n), '-l', String(n), '-scale-to-x', String(breite), '-scale-to-y', '-1', '-jpeg', '-jpegopt', 'quality=85', datei, ziel]);
      const name = (await readdir(ordner)).find((f) => f.startsWith(`s${n}-`) && f.endsWith('.jpg'));
      if (name) seiten[n] = `data:image/jpeg;base64,${(await readFile(join(ordner, name))).toString('base64')}`;
    }
    return { seitenzahl, seiten };
  } catch (e) {
    console.error('PDF-Seiten', e);
    return { seitenzahl: null, seiten: {}, fehler: 'Die PDF-Seiten konnten auf dem Server nicht gezeichnet werden.' };
  } finally {
    await rm(ordner, { recursive: true, force: true }).catch(() => undefined);
  }
}
