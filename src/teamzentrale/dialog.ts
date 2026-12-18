/**
 * Nachfragen im Stil der Seite statt der grauen Browser-Fenster.
 * Die Seite stellt `window.frage` bereit (Patch r83); fehlt sie, fällt es auf das Browser-Fenster zurück.
 */
export interface FrageOptionen { ja?: string; nein?: string; gefahr?: boolean; nurOk?: boolean }
type FrageFn = (text: string, o?: FrageOptionen) => Promise<boolean>;

export function frage(text: string, o: FrageOptionen = {}): Promise<boolean> {
  const f = (window as unknown as { frage?: FrageFn }).frage;
  if (typeof f === 'function') return f(text, o);
  if (o.nurOk) { alert(text); return Promise.resolve(true); }
  return Promise.resolve(confirm(text));
}

/** Nur eine Mitteilung mit „OK“. */
export const melden = (text: string) => frage(text, { nurOk: true }).then(() => undefined);
