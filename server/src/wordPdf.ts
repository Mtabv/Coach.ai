import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/**
 * Word-Dokumente (.docx, .doc, .odt, .rtf) in ein PDF umwandeln (LibreOffice, ohne Oberfläche).
 * Danach läuft der normale PDF-Import. Ohne Shell, mit Zeitlimit, in einem eigenen Temp-Ordner mit eigenem Profil.
 */
export const WORD_ENDUNGEN = ['docx', 'doc', 'odt', 'rtf'] as const;

export class WordFehler extends Error { constructor(public status: number, msg: string) { super(msg); } }

/** Prüft, ob die Datei zur Endung passt (Anfangsbytes), damit nichts anderes an LibreOffice geht. */
export function wordPruefen(daten: Buffer, endung: string): void {
  if (!(WORD_ENDUNGEN as readonly string[]).includes(endung)) throw new WordFehler(400, 'Dieses Dateiformat wird nicht unterstützt.');
  const kopf = daten.subarray(0, 8);
  const ok = endung === 'docx' || endung === 'odt' ? kopf[0] === 0x50 && kopf[1] === 0x4b
    : endung === 'doc' ? kopf.toString('hex') === 'd0cf11e0a1b11ae1'
      : kopf.toString('latin1').startsWith('{\\rtf');
  if (!ok) throw new WordFehler(400, 'Die Datei ist kein gültiges Word-Dokument.');
}

export async function wordZuPdf(daten: Buffer, endung: string, befehl = 'soffice'): Promise<Buffer> {
  wordPruefen(daten, endung);
  const ordner = await mkdtemp(join(tmpdir(), '11plan-word-'));
  try {
    const datei = join(ordner, `dokument.${endung}`);
    await writeFile(datei, daten);
    await new Promise<void>((ok, fehler) => {
      execFile(befehl, ['--headless', '--norestore', '--nolockcheck', `-env:UserInstallation=file://${join(ordner, 'profil')}`, '--convert-to', 'pdf', '--outdir', ordner, datei],
        { timeout: 90_000, maxBuffer: 4 * 1024 * 1024, env: { ...process.env, HOME: ordner } }, (e) => (e ? fehler(e) : ok()));
    });
    const pdf = await readFile(join(ordner, 'dokument.pdf')).catch(() => null);
    if (!pdf || !pdf.subarray(0, 4).toString('latin1').startsWith('%PDF')) throw new WordFehler(422, 'Das Word-Dokument konnte nicht gelesen werden.');
    return pdf;
  } catch (e) {
    if (e instanceof WordFehler) throw e;
    if ((e as NodeJS.ErrnoException)?.code === 'ENOENT') throw new WordFehler(503, 'Word-Dateien kann dieser Server noch nicht umwandeln (LibreOffice fehlt). Bitte als PDF speichern und das PDF hochladen.');
    console.error('Word-Umwandlung', e);
    throw new WordFehler(422, 'Das Word-Dokument konnte nicht umgewandelt werden. Bitte als PDF speichern und das PDF hochladen.');
  } finally {
    await rm(ordner, { recursive: true, force: true }).catch(() => undefined);
  }
}
