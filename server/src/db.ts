import { DatabaseSync } from 'node:sqlite';
import { existsSync, mkdirSync, readdirSync, unlinkSync } from 'node:fs';
import { dirname, join } from 'node:path';

/**
 * Eine SQLite-Datei für alles. Reicht für ein Trainerteam (und später einige Spieler) gut aus
 * und lässt sich als einzelne Datei sichern.
 */
export type Db = DatabaseSync;

const MIGRATIONS: string[] = [
  `CREATE TABLE users (
     id INTEGER PRIMARY KEY,
     email TEXT NOT NULL UNIQUE COLLATE NOCASE,
     name TEXT NOT NULL,
     role TEXT NOT NULL CHECK (role IN ('trainer','co-trainer')),
     pw_hash TEXT NOT NULL,
     created_at TEXT NOT NULL DEFAULT (datetime('now'))
   );
   CREATE TABLE sessions (
     token_hash TEXT PRIMARY KEY,
     user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     expires_at INTEGER NOT NULL
   );
   CREATE TABLE invites (
     token_hash TEXT PRIMARY KEY,
     role TEXT NOT NULL,
     created_by INTEGER NOT NULL REFERENCES users(id),
     expires_at INTEGER NOT NULL,
     used_at INTEGER
   );
   CREATE TABLE login_attempts (
     key TEXT NOT NULL,
     at INTEGER NOT NULL
   );
   CREATE INDEX login_attempts_key ON login_attempts(key, at);
   CREATE TABLE app_state (
     id INTEGER PRIMARY KEY CHECK (id = 1),
     version INTEGER NOT NULL,
     json TEXT NOT NULL,
     updated_by INTEGER REFERENCES users(id),
     updated_at TEXT NOT NULL DEFAULT (datetime('now'))
   );
   CREATE TABLE app_state_history (
     version INTEGER PRIMARY KEY,
     json TEXT NOT NULL,
     updated_by INTEGER,
     updated_at TEXT NOT NULL
   );`,
  // Weitere gemeinsame Dokumente, z. B. die Eingaben in der Teamzentrale.
  `CREATE TABLE docs (
     name TEXT PRIMARY KEY,
     version INTEGER NOT NULL,
     json TEXT NOT NULL,
     updated_by INTEGER REFERENCES users(id),
     updated_at TEXT NOT NULL DEFAULT (datetime('now'))
   );
   CREATE TABLE docs_history (
     name TEXT NOT NULL,
     version INTEGER NOT NULL,
     json TEXT NOT NULL,
     updated_by INTEGER,
     updated_at TEXT NOT NULL,
     PRIMARY KEY (name, version)
   );`,
  // Rollen Betreuer und Spieler (Spieler hängen über pid am Kader), persönliche Zugangslinks, Push.
  // Neuaufbau der Tabelle users nach dem SQLite-Verfahren (Verweise werden danach geprüft).
  `CREATE TABLE users_neu (
     id INTEGER PRIMARY KEY,
     email TEXT NOT NULL UNIQUE COLLATE NOCASE,
     name TEXT NOT NULL,
     role TEXT NOT NULL CHECK (role IN ('trainer','co-trainer','betreuer','spieler')),
     pw_hash TEXT NOT NULL,
     created_at TEXT NOT NULL DEFAULT (datetime('now')),
     pid TEXT
   );
   INSERT INTO users_neu (id, email, name, role, pw_hash, created_at) SELECT id, email, name, role, pw_hash, created_at FROM users;
   DROP TABLE users;
   ALTER TABLE users_neu RENAME TO users;
   CREATE UNIQUE INDEX users_pid ON users(pid) WHERE pid IS NOT NULL;
   CREATE TABLE zugangslinks (
     token_hash TEXT PRIMARY KEY,
     user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     created_at INTEGER NOT NULL
   );
   CREATE TABLE push_abos (
     endpoint TEXT PRIMARY KEY,
     user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     json TEXT NOT NULL,
     created_at INTEGER NOT NULL
   );
   CREATE TABLE erledigt (
     key TEXT PRIMARY KEY,
     at INTEGER NOT NULL
   );`,
  // Kalender-Abo: ein geheimer Link je Person (nur Lesen, daher zum erneuten Anzeigen im Klartext).
  `CREATE TABLE kalender_abos (
     token TEXT PRIMARY KEY,
     user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
     created_at INTEGER NOT NULL
   );`,
  // „11Plan KI“: Freigabe je Konto (nur Trainer) und gespeicherte Fragen mit ganzem Verlauf.
  `ALTER TABLE users ADD COLUMN ki_frei INTEGER NOT NULL DEFAULT 0;
   CREATE TABLE ki_fragen (
     id INTEGER PRIMARY KEY,
     user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     titel TEXT NOT NULL,
     verlauf TEXT NOT NULL,
     nachrichten TEXT NOT NULL,
     created_at TEXT NOT NULL DEFAULT (datetime('now')),
     updated_at TEXT NOT NULL DEFAULT (datetime('now'))
   );
   CREATE INDEX ki_fragen_user ON ki_fragen(user_id, updated_at);`,
  // Änderungsprotokoll der Teamzentrale (90 Tage): je Änderung Pfad, Wert vorher/nachher; zurückdrehbar.
  // Vorschläge von „11Plan KI“ zum Ändern, die erst nach Bestätigung ausgeführt werden.
  `CREATE TABLE aenderungen (
     id INTEGER PRIMARY KEY,
     gruppe INTEGER NOT NULL,
     user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
     quelle TEXT NOT NULL,
     titel TEXT,
     am TEXT NOT NULL,
     pfad TEXT NOT NULL,
     pos INTEGER,
     vorher TEXT,
     nachher TEXT,
     text TEXT NOT NULL,
     zurueck_am TEXT,
     zurueck_von INTEGER REFERENCES users(id) ON DELETE SET NULL
   );
   CREATE INDEX aenderungen_am ON aenderungen(am);
   CREATE INDEX aenderungen_gruppe ON aenderungen(gruppe);
   CREATE INDEX aenderungen_pfad ON aenderungen(pfad, id);
   CREATE TABLE ki_vorschlaege (
     id INTEGER PRIMARY KEY,
     user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     frage_id INTEGER REFERENCES ki_fragen(id) ON DELETE CASCADE,
     titel TEXT NOT NULL,
     schritte TEXT NOT NULL,
     mitteilung TEXT,
     status TEXT NOT NULL DEFAULT 'offen',
     gruppe INTEGER,
     created_at TEXT NOT NULL DEFAULT (datetime('now'))
   );`,
  // App-Nutzung der Spieler (nur fürs Trainerteam): Link zum ersten Mal geöffnet, zuletzt aktiv, Tage mit Nutzung.
  `ALTER TABLE zugangslinks ADD COLUMN eingeloest_at INTEGER;
   ALTER TABLE users ADD COLUMN zuletzt_aktiv INTEGER;
   ALTER TABLE users ADD COLUMN app_installiert INTEGER NOT NULL DEFAULT 0;
   CREATE TABLE spieler_tage (
     user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     tag TEXT NOT NULL,
     PRIMARY KEY (user_id, tag)
   );`,
  // Wer das freigegebene Spieltagsdossier geöffnet hat (nur Spieler, nur fürs Trainerteam sichtbar).
  `CREATE TABLE dossier_gelesen (
     user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     gid TEXT NOT NULL,
     erst_at INTEGER NOT NULL,
     zuletzt_at INTEGER NOT NULL,
     anzahl INTEGER NOT NULL DEFAULT 1,
     PRIMARY KEY (user_id, gid)
   );`,
  // Rolle Vorstand (nur lesen) und Monatsberichte, die das Trainerteam für den Vorstand freigibt.
  `CREATE TABLE users_neu (
     id INTEGER PRIMARY KEY,
     email TEXT NOT NULL UNIQUE COLLATE NOCASE,
     name TEXT NOT NULL,
     role TEXT NOT NULL CHECK (role IN ('trainer','co-trainer','betreuer','spieler','vorstand')),
     pw_hash TEXT NOT NULL,
     created_at TEXT NOT NULL DEFAULT (datetime('now')),
     pid TEXT,
     ki_frei INTEGER NOT NULL DEFAULT 0,
     zuletzt_aktiv INTEGER,
     app_installiert INTEGER NOT NULL DEFAULT 0
   );
   INSERT INTO users_neu (id, email, name, role, pw_hash, created_at, pid, ki_frei, zuletzt_aktiv, app_installiert)
     SELECT id, email, name, role, pw_hash, created_at, pid, ki_frei, zuletzt_aktiv, app_installiert FROM users;
   DROP TABLE users;
   ALTER TABLE users_neu RENAME TO users;
   CREATE UNIQUE INDEX users_pid ON users(pid) WHERE pid IS NOT NULL;
   CREATE TABLE monatsberichte (
     monat TEXT PRIMARY KEY,
     json TEXT NOT NULL,
     freigegeben_von INTEGER REFERENCES users(id) ON DELETE SET NULL,
     freigegeben_at INTEGER NOT NULL
   );`,
];

export function openDb(file: string): Db {
  if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
  db.exec('CREATE TABLE IF NOT EXISTS schema_version (v INTEGER NOT NULL)');
  const row = db.prepare('SELECT v FROM schema_version').get() as { v: number } | undefined;
  let v = row?.v ?? 0;
  if (!row) db.prepare('INSERT INTO schema_version (v) VALUES (0)').run();
  // Vor jedem Umbau einer bestehenden Datenbank eine vollständige Sicherung daneben legen.
  if (v > 0 && v < MIGRATIONS.length && file !== ':memory:') {
    const ziel = `${file}.vor-v${v + 1}`;
    if (!existsSync(ziel)) db.exec(`VACUUM INTO '${ziel.replace(/'/g, "''")}'`);
  }
  // Während der Umbauten Verweise nicht sofort prüfen (Tabellen-Neuaufbau), danach vollständig prüfen.
  if (v < MIGRATIONS.length) db.exec('PRAGMA foreign_keys = OFF');
  for (; v < MIGRATIONS.length; v++) {
    db.exec('BEGIN');
    try {
      db.exec(MIGRATIONS[v]);
      if ((db.prepare('PRAGMA foreign_key_check').all() as unknown[]).length) throw new Error('Verweise nach Migration ungültig');
      db.prepare('UPDATE schema_version SET v = ?').run(v + 1);
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      db.exec('PRAGMA foreign_keys = ON');
      throw e;
    }
  }
  db.exec('PRAGMA foreign_keys = ON');
  return db;
}

/** Sicherung als eigene Datei (konsistent auch während des Betriebs). Behält die letzten `keep` Tage. */
export function backup(db: Db, dir: string, keep = 14, now = new Date()): string {
  mkdirSync(dir, { recursive: true });
  const day = now.toISOString().slice(0, 10);
  const file = join(dir, `coachai-${day}.db`);
  if (!existsSync(file)) db.exec(`VACUUM INTO '${file.replace(/'/g, "''")}'`);
  const old = readdirSync(dir).filter((f) => /^coachai-\d{4}-\d{2}-\d{2}\.db$/.test(f)).sort().reverse().slice(keep);
  for (const f of old) unlinkSync(join(dir, f));
  return file;
}
