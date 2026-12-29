/**
 * App-Nutzung der Spieler, sparsam: wann der persönliche Link zum ersten Mal geöffnet wurde, wann der Spieler
 * zuletzt aktiv war, an welchen Tagen (nur „war da“, keine Seiten, keine Dauer) und ob die App installiert ist.
 * Sichtbar nur für das Trainerteam.
 */
import type { DatabaseSync } from 'node:sqlite';

type Db = DatabaseSync;
/** Höchstens so oft wird „zuletzt aktiv“ geschrieben. */
const SCHREIB_ABSTAND = 15 * 60 * 1000;
/** Tage werden so lange aufbewahrt. */
const AUFBEWAHREN_TAGE = 120;

const tagBerlin = (ms: number) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date(ms));
const zuletzt = new Map<number, number>();

/** Spieler war gerade aktiv. `installiert`: Seite läuft als App vom Home-Bildschirm (nur „ja“ wird gemerkt). */
export function aktivMerken(db: Db, userId: number, now = Date.now(), installiert = false, sofort = false) {
  const vorher = zuletzt.get(userId) ?? 0;
  if (now - vorher < SCHREIB_ABSTAND && !installiert && !sofort) return;
  zuletzt.set(userId, now);
  db.prepare('UPDATE users SET zuletzt_aktiv = ?, app_installiert = MAX(app_installiert, ?) WHERE id = ?').run(now, installiert ? 1 : 0, userId);
  db.prepare('INSERT OR IGNORE INTO spieler_tage (user_id, tag) VALUES (?, ?)').run(userId, tagBerlin(now));
  if (Math.random() < 0.02) db.prepare('DELETE FROM spieler_tage WHERE tag < ?').run(tagBerlin(now - AUFBEWAHREN_TAGE * 86400000));
}

/** Persönlicher Link wurde benutzt: das erste Mal festhalten. */
export function linkGeoeffnet(db: Db, userId: number, now = Date.now()) {
  db.prepare('UPDATE zugangslinks SET eingeloest_at = ? WHERE user_id = ? AND eingeloest_at IS NULL').run(now, userId);
  aktivMerken(db, userId, now, false, true);
}

export interface Nutzung {
  pid: string; name: string;
  /** Link erzeugt am (ms), null = kein gültiger Link */
  seit: number | null;
  /** Link zum ersten Mal geöffnet (ms); null = nicht bekannt */
  geoeffnet: number | null;
  /** angemeldet (gültige Anmeldung vorhanden) */
  angemeldet: boolean;
  zuletzt: number | null;
  /** Tage mit Nutzung in den letzten 28 Tagen (JJJJ-MM-TT) */
  tage: string[];
  push: number;
  installiert: boolean;
}

export function nutzungListe(db: Db, now = Date.now()): Nutzung[] {
  const ab = tagBerlin(now - 27 * 86400000);
  const rows = db.prepare(`SELECT u.id, u.pid, u.name, u.zuletzt_aktiv AS zuletzt, u.app_installiert AS installiert,
      (SELECT MAX(created_at) FROM zugangslinks z WHERE z.user_id = u.id) AS seit,
      (SELECT MIN(eingeloest_at) FROM zugangslinks z WHERE z.user_id = u.id) AS geoeffnet,
      (SELECT COUNT(*) FROM sessions s WHERE s.user_id = u.id AND s.expires_at > ?) AS sitzungen,
      (SELECT COUNT(*) FROM push_abos p WHERE p.user_id = u.id) AS push
    FROM users u WHERE u.role = 'spieler' AND u.pid IS NOT NULL`).all(now) as unknown as
    { id: number; pid: string; name: string; zuletzt: number | null; installiert: number; seit: number | null; geoeffnet: number | null; sitzungen: number; push: number }[];
  const tage = db.prepare('SELECT tag FROM spieler_tage WHERE user_id = ? AND tag >= ? ORDER BY tag');
  return rows.map((r) => ({
    pid: r.pid, name: r.name, seit: r.seit ?? null, geoeffnet: r.geoeffnet ?? null, angemeldet: r.sitzungen > 0,
    zuletzt: r.zuletzt ?? null, tage: (tage.all(r.id, ab) as { tag: string }[]).map((t) => t.tag), push: r.push, installiert: !!r.installiert,
  }));
}

/** Spieler hat das Dossier-PDF eines Spiels geöffnet. */
export function dossierGeoeffnet(db: Db, userId: number, gid: string, now = Date.now()) {
  db.prepare(`INSERT INTO dossier_gelesen (user_id, gid, erst_at, zuletzt_at, anzahl) VALUES (?, ?, ?, ?, 1)
    ON CONFLICT (user_id, gid) DO UPDATE SET zuletzt_at = excluded.zuletzt_at, anzahl = anzahl + 1`).run(userId, gid, now, now);
  aktivMerken(db, userId, now);
}

/** Je Spiel: welcher Spieler (pid) das Dossier wann geöffnet hat. */
export function dossierLeser(db: Db): Record<string, Record<string, { erst: number; zuletzt: number; anzahl: number }>> {
  const out: Record<string, Record<string, { erst: number; zuletzt: number; anzahl: number }>> = {};
  for (const r of db.prepare("SELECT d.gid, u.pid, d.erst_at AS erst, d.zuletzt_at AS zuletzt, d.anzahl FROM dossier_gelesen d JOIN users u ON u.id = d.user_id WHERE u.role = 'spieler' AND u.pid IS NOT NULL").all() as unknown as { gid: string; pid: string; erst: number; zuletzt: number; anzahl: number }[])
    (out[r.gid] ??= {})[r.pid] = { erst: r.erst, zuletzt: r.zuletzt, anzahl: r.anzahl };
  return out;
}

/** Nur für Tests: Merker für „zuletzt geschrieben“ leeren. */
export function nutzungZuruecksetzen() { zuletzt.clear(); }
