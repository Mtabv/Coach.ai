import type { IncomingMessage, ServerResponse } from 'node:http';
import { createReadStream, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import type { Db } from './db.js';
import {
  checkPasswordRules, clearAttempts, countUsers, createInvite, createSession, createUser, deleteSession, findUserByEmail,
  hashPassword, noteAttempt, openInvite, tooManyAttempts, useInvite, userForSession, verifyPassword, type User,
  istTrainer, spielerKonto, spielerLinkErzeugen, spielerLinkEinloesen, spielerSessionTage,
} from './auth.js';
import { AktionsFehler, betreuerSicht, betreuerUebernehmen, vorstandSicht, dienstErinnerungen, dienstUmlegen, neueMitteilungen, spielerAktion, spielerSicht, type Daten } from './rollen.js';
import { reinerText, type PushDienst } from './push.js';
import { pdfSeitenZeichnen } from './pdfSeiten.js';
import { WordFehler, wordZuPdf } from './wordPdf.js';
import { KiFehler, KI_MODELL, type KiAnfrage, type PdfAnalyse } from './ki.js';
import { realAusHtml, type FragenDienst, type Nachricht } from './kiFragen.js';
import { aktivMerken, dossierGeoeffnet, dossierLeser, linkGeoeffnet, nutzungListe } from './nutzung.js';
import { vorschlagAnwenden, vorschlagPruefen, VorschlagsFehler, type Vorschlag, type Vorschau } from './kiAktionen.js';
import { kalenderIcs } from './kalender.js';
import { aenderungenErmitteln, beschreiben, gleich, lesen, setzen, type Schritt } from './protokoll.js';
import { randomBytes } from 'node:crypto';

export interface Config {
  /** Ordner mit dem gebauten Frontend (index.html, assets/). */
  publicDir: string;
  /** Einmal-Schlüssel für das erste Konto. Steht nur in der .env auf dem Server. */
  setupToken: string;
  /** Interner Datendienst (fussball.de, FuPa) und sein Schlüssel. Der Schlüssel erreicht nie den Browser. */
  datendienstUrl: string;
  datendienstKey: string;
  /** Hinter HTTPS (Caddy): Cookie nur über HTTPS senden. */
  secureCookies: boolean;
  /** Öffentliche Adresse für Einladungslinks, z. B. https://coach.example.de */
  publicUrl: string;
  /**
   * Gebaute Teamzentrale (prototype/bauen.sh) mit den echten Mannschaftsdaten. Liegt nur auf dem Server,
   * nie im Repository. Wird nach der Anmeldung unter /teamzentrale ausgeliefert.
   */
  teamzentrale?: string;
  /** Startstand für das Spieltagsdossier (Mannschaftsprofil), solange auf dem Server noch nichts gespeichert ist. */
  dossierStart?: string;
  /** Merkzettel für den Bau-Container: Teamzentrale sofort neu bauen (Knopf „Jetzt aktualisieren“). */
  aktualisierenDatei?: string;
  /** Interner PDF-Dienst (Chrome): rendert Dossier-Folien zu einer PDF-Datei. */
  pdfUrl?: string;
  /** Ordner für die freigegebenen Spieltagsdossiers als PDF (je Spiel eine Datei), für Spieler zum Ansehen. */
  dossierOrdner?: string;
  /** Interner Sprachdienst (Whisper auf dem eigenen Server): Aufnahme rein, Text raus. */
  spracheUrl?: string;
  /** KI-Verteilung auf Felder (Anthropic), nur wenn ANTHROPIC_API_KEY in der .env steht. */
  ki?: (a: KiAnfrage) => Promise<Record<string, string>>;
  /** PDF mit einer oder mehreren Übungen lesen (Thema, Übungen, Skizzen-Rahmen). */
  kiPdf?: (a: { pdf?: string; bilder?: string[]; felder: KiAnfrage['felder']; kontext?: string }) => Promise<PdfAnalyse>;
  /** Word → PDF (Standard: LibreOffice); in Tests ersetzbar. */
  wordPdf?: (daten: Buffer, endung: string) => Promise<Buffer>;
  /** „11Plan KI“: Fragen der Trainer zu den Daten (Anthropic), nur mit ANTHROPIC_API_KEY. */
  fragen?: FragenDienst;
  /** Push-Nachrichten (Web Push); ohne: keine Benachrichtigungen. */
  push?: PushDienst;
}

const COOKIE = 'coachai_session';
const MAX_BODY = 25 * 1024 * 1024; // Zustand mit Wappen und Bildern als Daten-URLs
const HISTORY_KEEP = 50;
const MAX_PDF = 40 * 1024 * 1024;
const MAX_AUDIO = 20 * 1024 * 1024; // etwa eine Viertelstunde Sprache
const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.json': 'application/json', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };

class HttpError extends Error { constructor(public status: number, message: string) { super(message); } }

function send(res: ServerResponse, status: number, body: unknown, headers: Record<string, string> = {}) {
  const json = JSON.stringify(body);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  res.end(json);
}

function cookies(req: IncomingMessage): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of (req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

async function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  let size = 0; const chunks: Buffer[] = [];
  for await (const c of req) { size += (c as Buffer).length; if (size > MAX_BODY) throw new HttpError(413, 'Die Daten sind zu groß.'); chunks.push(c as Buffer); }
  if (!chunks.length) return {};
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { throw new HttpError(400, 'Ungültige Daten.'); }
}

const str = (v: unknown, field: string, max = 200): string => {
  if (typeof v !== 'string' || !v.trim()) throw new HttpError(400, `${field} fehlt.`);
  if (v.length > max) throw new HttpError(400, `${field} ist zu lang.`);
  return v.trim();
};
const email = (v: unknown) => { const e = str(v, 'E-Mail'); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) throw new HttpError(400, 'Die E-Mail-Adresse ist ungültig.'); return e; };
const ip = (req: IncomingMessage) => String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
const publicUser = (u: User) => ({ id: u.id, name: u.name, email: u.role === 'spieler' ? '' : u.email, role: u.role, pid: u.pid ?? null });

export function createHandler(db: Db, cfg: Config) {
  const sessionCookie = (t: string, maxAge: number) => `${COOKIE}=${encodeURIComponent(t)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${cfg.secureCookies ? '; Secure' : ''}`;
  const clearCookie = `${COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${cfg.secureCookies ? '; Secure' : ''}`;

  const kiNutzung = new Map<number, number[]>();
  const fragenNutzung = new Map<number, number[]>();
  /** „11Plan KI“ ist je Konto freigeschaltet und nur für Trainer. */
  const kiFrei = (u: User) => istTrainer(u) && !!(db.prepare('SELECT ki_frei FROM users WHERE id = ?').get(u.id) as { ki_frei: number } | undefined)?.ki_frei;
  function requireFragen(req: IncomingMessage): User {
    const u = requireTrainer(req);
    if (!kiFrei(u)) throw new HttpError(403, '„11Plan KI“ ist für dein Konto nicht freigeschaltet. Das geht unter Einstellungen › Team & Zugänge.');
    return u;
  }
  // Daten von fussball.de/FuPa stehen in der gebauten Teamzentrale; nur neu lesen, wenn die Datei neu gebaut wurde.
  let realStand = { mtime: 0, real: null as Record<string, unknown> | null };
  function realLesen(): Record<string, unknown> | null {
    if (!cfg.teamzentrale || !existsSync(cfg.teamzentrale)) return null;
    const m = statSync(cfg.teamzentrale).mtimeMs;
    if (m !== realStand.mtime) realStand = { mtime: m, real: realAusHtml(readFileSync(cfg.teamzentrale, 'utf8')) };
    return realStand.real;
  }
  const heuteIso = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date());
  function currentUser(req: IncomingMessage): User | null { return userForSession(db, cookies(req)[COOKIE]); }
  function requireUser(req: IncomingMessage): User { const u = currentUser(req); if (!u) throw new HttpError(401, 'Bitte anmelden.'); return u; }
  /** Nur Trainer (volle Rechte). */
  function requireTrainer(req: IncomingMessage): User { const u = requireUser(req); if (!istTrainer(u)) throw new HttpError(403, 'Nur für das Trainerteam.'); return u; }
  /** Trainer oder Betreuer (Organisation). */
  function requireStab(req: IncomingMessage): User { const u = requireUser(req); if (!istTrainer(u) && u.role !== 'betreuer') throw new HttpError(403, 'Nicht freigegeben.'); return u; }

  // ---------- Gemeinsame Dokumente lesen und schreiben (mit Verlauf und Push für neue Mitteilungen) ----------
  type DocRow = { version: number; json: string; updated_at: string; von: string | null };
  const docLesen = (name: string) => db.prepare('SELECT version, json, updated_at, u.name AS von FROM docs LEFT JOIN users u ON u.id = updated_by WHERE docs.name = ?').get(name) as DocRow | undefined;
  type Quelle = 'app' | 'spieler' | 'automatisch' | 'rueckgaengig' | 'ki';
  /** Änderungen eines Speicherns ins Protokoll schreiben. Mehrere Speicherungen derselben Stelle durch dieselbe Person kurz hintereinander (Tippen) werden zu einer Zeile. */
  function protokollieren(alt: Daten, neu: Daten, userId: number | null, gruppe: number, info: { quelle: Quelle; titel?: string }) {
    const jetzt = new Date(), am = jetzt.toISOString();
    const js = (v: unknown) => (v === undefined ? null : JSON.stringify(v));
    const einf = db.prepare('INSERT INTO aenderungen (gruppe, user_id, quelle, titel, am, pfad, pos, vorher, nachher, text) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
    for (const x of aenderungenErmitteln(alt, neu)) {
      const pfad = JSON.stringify(x.pfad), nachher = js(x.nachher);
      if ((nachher?.length ?? 0) > 2_000_000 || (js(x.vorher)?.length ?? 0) > 2_000_000) continue;
      if (info.quelle === 'app' && userId) {
        const l = db.prepare('SELECT id, user_id, quelle, am, zurueck_am, vorher, pos FROM aenderungen WHERE pfad = ? ORDER BY id DESC LIMIT 1').get(pfad) as { id: number; user_id: number | null; quelle: string; am: string; zurueck_am: string | null; vorher: string | null; pos: number | null } | undefined;
        if (l && l.user_id === userId && l.quelle === 'app' && !l.zurueck_am && jetzt.getTime() - Date.parse(l.am) < 10 * 60_000) {
          if (l.vorher === nachher) db.prepare('DELETE FROM aenderungen WHERE id = ?').run(l.id);
          else {
            const text = beschreiben({ pfad: x.pfad, vorher: l.vorher === null ? undefined : JSON.parse(l.vorher), nachher: x.nachher }, alt, neu);
            db.prepare('UPDATE aenderungen SET nachher = ?, text = ?, am = ? WHERE id = ?').run(nachher, text, am, l.id);
          }
          continue;
        }
      }
      einf.run(gruppe, userId, info.quelle, info.titel ?? null, am, pfad, x.index ?? null, js(x.vorher), nachher, beschreiben(x, alt, neu));
    }
    db.prepare('DELETE FROM aenderungen WHERE am < ?').run(new Date(jetzt.getTime() - 90 * 864e5).toISOString());
  }
  function docSchreiben(name: string, inhalt: unknown, userId: number | null, version: number, info: { quelle: Quelle; titel?: string } = { quelle: 'app' }): number {
    const json = JSON.stringify(inhalt), next = version + 1;
    const vorher = docLesen(name);
    db.exec('BEGIN');
    try {
      if (name === 'teamzentrale' && vorher) {
        const alt = (JSON.parse(vorher.json) as { daten?: Daten }).daten, neu = (inhalt as { daten?: Daten }).daten;
        if (alt && neu) protokollieren(alt, neu, userId, next, info);
      }
      db.prepare("INSERT INTO docs (name, version, json, updated_by, updated_at) VALUES (?, ?, ?, ?, datetime('now')) ON CONFLICT(name) DO UPDATE SET version = excluded.version, json = excluded.json, updated_by = excluded.updated_by, updated_at = excluded.updated_at").run(name, next, json, userId);
      db.prepare("INSERT INTO docs_history (name, version, json, updated_by, updated_at) VALUES (?, ?, ?, ?, datetime('now'))").run(name, next, json, userId);
      db.prepare('DELETE FROM docs_history WHERE name = ? AND version <= ?').run(name, next - HISTORY_KEEP);
      db.exec('COMMIT');
    } catch (e) { db.exec('ROLLBACK'); throw e; }
    if (name === 'teamzentrale') {
      const alt = vorher ? (JSON.parse(vorher.json) as { daten?: Daten }).daten ?? null : null;
      const neu = (inhalt as { daten?: Daten }).daten;
      if (neu) void mitteilungenPushen(neueMitteilungen(alt, neu));
    }
    return next;
  }
  /** Neue Mitteilungen als Push an die betroffenen Spieler schicken. */
  async function mitteilungenPushen(liste: { to: string; text: string }[]) {
    if (!cfg.push || !liste.length) return;
    for (const n of liste) {
      const ids = (db.prepare('SELECT id FROM users WHERE pid = ?').all(n.to) as { id: number }[]).map((r) => r.id);
      if (ids.length) await cfg.push.senden(ids, { title: '11Plan', body: reinerText(n.text), url: '/teamzentrale' }).catch(() => 0);
    }
  }
  const tzDaten = (): { version: number; basis: unknown; daten: Daten } => {
    const r = docLesen('teamzentrale');
    if (!r) return { version: 0, basis: null, daten: {} };
    const j = JSON.parse(r.json) as { basis?: unknown; daten?: Daten };
    return { version: r.version, basis: j.basis ?? null, daten: j.daten ?? {} };
  };

  async function api(req: IncomingMessage, res: ServerResponse, path: string) {
    const m = req.method || 'GET';
    // Schutz gegen fremde Seiten, die Anfragen im Namen des Nutzers schicken: Änderungen nur mit diesem Kopf.
    if (m !== 'GET' && req.headers['x-coachai'] !== '1') throw new HttpError(403, 'Anfrage abgelehnt.');

    if (path === '/api/status' && m === 'GET') {
      const u = currentUser(req);
      return send(res, 200, { eingerichtet: countUsers(db) > 0, nutzer: u ? publicUser(u) : null, teamzentrale: !!cfg.teamzentrale && existsSync(cfg.teamzentrale) });
    }
    if (path === '/api/einrichten' && m === 'POST') {
      if (countUsers(db) > 0) throw new HttpError(409, '11Plan ist bereits eingerichtet.');
      const b = await readJson(req);
      if (!cfg.setupToken || b.einrichtungsschluessel !== cfg.setupToken) throw new HttpError(403, 'Der Einrichtungsschlüssel stimmt nicht.');
      const pwErr = checkPasswordRules(b.passwort); if (pwErr) throw new HttpError(400, pwErr);
      const u = createUser(db, { email: email(b.email), name: str(b.name, 'Name'), role: 'trainer', password: b.passwort as string });
      const s = createSession(db, u.id);
      return send(res, 201, { nutzer: publicUser(u) }, { 'Set-Cookie': sessionCookie(s.token, s.maxAge) });
    }
    if (path === '/api/anmelden' && m === 'POST') {
      const b = await readJson(req);
      const e = email(b.email), key = `${ip(req)}|${e.toLowerCase()}`;
      if (tooManyAttempts(db, key)) throw new HttpError(429, 'Zu viele Versuche. Bitte in 15 Minuten erneut probieren.');
      const u = findUserByEmail(db, e);
      if (!u || typeof b.passwort !== 'string' || !verifyPassword(b.passwort, u.pw_hash)) { noteAttempt(db, key); throw new HttpError(401, 'E-Mail oder Passwort stimmen nicht.'); }
      clearAttempts(db, key);
      const s = createSession(db, u.id);
      return send(res, 200, { nutzer: publicUser(u) }, { 'Set-Cookie': sessionCookie(s.token, s.maxAge) });
    }
    if (path === '/api/abmelden' && m === 'POST') {
      deleteSession(db, cookies(req)[COOKIE]);
      return send(res, 200, { ok: true }, { 'Set-Cookie': clearCookie });
    }
    if (path === '/api/passwort' && m === 'POST') {
      const u = requireUser(req), b = await readJson(req);
      const full = findUserByEmail(db, u.email)!;
      if (typeof b.alt !== 'string' || !verifyPassword(b.alt, full.pw_hash)) throw new HttpError(400, 'Das bisherige Passwort stimmt nicht.');
      const pwErr = checkPasswordRules(b.neu); if (pwErr) throw new HttpError(400, pwErr);
      db.prepare('UPDATE users SET pw_hash = ? WHERE id = ?').run(hashPassword(b.neu as string), u.id);
      return send(res, 200, { ok: true });
    }
    if (path === '/api/einladungen' && m === 'POST') {
      const u = requireTrainer(req), b = await readJson(req).catch(() => ({} as Record<string, unknown>));
      // Alle im Trainerteam sind gleichberechtigt und dürfen Trainer oder Betreuer einladen.
      const rolle = b.rolle === 'betreuer' ? 'betreuer' : b.rolle === 'vorstand' ? 'vorstand' : 'trainer';
      const t = createInvite(db, u.id, rolle);
      return send(res, 201, { link: `${cfg.publicUrl.replace(/\/$/, '')}/#einladung/${t}`, gueltigTage: 7, rolle });
    }
    const inv = /^\/api\/einladungen\/([A-Za-z0-9_-]{20,})$/.exec(path);
    if (inv && m === 'GET') {
      return send(res, 200, { gueltig: !!openInvite(db, inv[1]) });
    }
    const acc = /^\/api\/einladungen\/([A-Za-z0-9_-]{20,})\/annehmen$/.exec(path);
    if (acc && m === 'POST') {
      const i = openInvite(db, acc[1]); if (!i) throw new HttpError(410, 'Die Einladung ist abgelaufen oder wurde schon benutzt.');
      const b = await readJson(req);
      const pwErr = checkPasswordRules(b.passwort); if (pwErr) throw new HttpError(400, pwErr);
      const e = email(b.email); if (findUserByEmail(db, e)) throw new HttpError(409, 'Mit dieser E-Mail gibt es schon ein Konto.');
      const u = createUser(db, { email: e, name: str(b.name, 'Name'), role: i.role, password: b.passwort as string });
      useInvite(db, acc[1]);
      const s = createSession(db, u.id);
      return send(res, 201, { nutzer: publicUser(u) }, { 'Set-Cookie': sessionCookie(s.token, s.maxAge) });
    }
    if (path === '/api/team' && m === 'GET') {
      requireStab(req);
      return send(res, 200, { nutzer: db.prepare("SELECT id, name, email, role FROM users WHERE role <> 'spieler' ORDER BY id").all() });
    }
    // ---------- Team & Zugänge: Konten des Trainerteams verwalten (nur Trainer) ----------
    if (path === '/api/team/verwaltung' && m === 'GET') {
      const ich = requireTrainer(req), jetzt = Date.now();
      const nutzer = db.prepare(`SELECT u.id, u.name, u.email, u.role, u.created_at AS seit, u.ki_frei AS ki,
        (SELECT COUNT(*) FROM sessions s WHERE s.user_id = u.id AND s.expires_at > ?) AS angemeldet,
        (SELECT COUNT(*) FROM push_abos p WHERE p.user_id = u.id) AS push
        FROM users u WHERE u.role <> 'spieler' ORDER BY CASE WHEN u.role IN ('trainer','co-trainer') THEN 0 ELSE 1 END, u.name`).all(jetzt);
      const einladungen = db.prepare(`SELECT i.rowid AS id, i.role, i.expires_at AS bis, u.name AS von FROM invites i LEFT JOIN users u ON u.id = i.created_by
        WHERE i.used_at IS NULL AND i.expires_at > ? ORDER BY i.expires_at`).all(jetzt);
      return send(res, 200, { ich: ich.id, nutzer, einladungen, kiBereit: !!cfg.fragen });
    }
    // „11Plan KI“ für ein Trainerkonto freischalten oder sperren (auch das eigene)
    const teamKi = /^\/api\/team\/(\d{1,9})\/ki$/.exec(path);
    if (teamKi && m === 'PUT') {
      requireTrainer(req);
      const ziel = db.prepare('SELECT id, role FROM users WHERE id = ?').get(Number(teamKi[1])) as { id: number; role: string } | undefined;
      if (!ziel) throw new HttpError(404, 'Dieses Konto gibt es nicht.');
      const b = await readJson(req), frei = b.frei === true;
      if (frei && ziel.role !== 'trainer' && ziel.role !== 'co-trainer') throw new HttpError(400, '„11Plan KI“ gibt es nur für Trainer.');
      db.prepare('UPDATE users SET ki_frei = ? WHERE id = ?').run(frei ? 1 : 0, ziel.id);
      return send(res, 200, { ok: true });
    }
    const teamKonto = /^\/api\/team\/(\d{1,9})$/.exec(path);
    if (teamKonto && (m === 'PATCH' || m === 'DELETE')) {
      const ich = requireTrainer(req), id = Number(teamKonto[1]);
      const ziel = db.prepare("SELECT id, name, role FROM users WHERE id = ? AND role <> 'spieler'").get(id) as { id: number; name: string; role: string } | undefined;
      if (!ziel) throw new HttpError(404, 'Dieses Konto gibt es nicht.');
      if (ziel.id === ich.id) throw new HttpError(400, 'Das eigene Konto kann man hier nicht ändern – das muss ein anderer Trainer machen.');
      const trainer = (db.prepare("SELECT COUNT(*) AS n FROM users WHERE role IN ('trainer','co-trainer')").get() as { n: number }).n;
      const istT = ziel.role === 'trainer' || ziel.role === 'co-trainer';
      if (m === 'PATCH') {
        const b = await readJson(req), rolle = b.rolle === 'betreuer' || b.rolle === 'vorstand' || b.rolle === 'trainer' ? b.rolle : '';
        if (!rolle) throw new HttpError(400, 'Unbekannte Rolle.');
        if (istT && rolle !== 'trainer' && trainer <= 1) throw new HttpError(400, 'Es muss mindestens ein Trainer bleiben.');
        db.prepare("UPDATE users SET role = ?, ki_frei = CASE WHEN ? <> 'trainer' THEN 0 ELSE ki_frei END WHERE id = ?").run(rolle, rolle, id);
        return send(res, 200, { ok: true });
      }
      if (istT && trainer <= 1) throw new HttpError(400, 'Es muss mindestens ein Trainer bleiben.');
      db.exec('BEGIN');
      try {
        // Verweise lösen: Speicherstände bleiben erhalten, nur der Name „gespeichert von“ fällt weg.
        db.prepare('UPDATE docs SET updated_by = NULL WHERE updated_by = ?').run(id);
        db.prepare('UPDATE app_state SET updated_by = NULL WHERE updated_by = ?').run(id);
        db.prepare('UPDATE invites SET created_by = ? WHERE created_by = ?').run(ich.id, id);
        db.prepare('DELETE FROM users WHERE id = ?').run(id);
        db.exec('COMMIT');
      } catch (e) { db.exec('ROLLBACK'); throw e; }
      return send(res, 200, { ok: true });
    }
    const einladungWeg = /^\/api\/einladungen\/offen\/(\d{1,9})$/.exec(path);
    if (einladungWeg && m === 'DELETE') {
      requireTrainer(req);
      db.prepare('DELETE FROM invites WHERE rowid = ? AND used_at IS NULL').run(Number(einladungWeg[1]));
      return send(res, 200, { ok: true });
    }
    // ---------- Spieler-Zugänge (persönliche Links) ----------
    if (path === '/api/spieler/links' && m === 'GET') {
      requireStab(req); // Trainerteam und Teammanager (nur ansehen; Links erzeugen nur Trainer)
      return send(res, 200, { zugaenge: nutzungListe(db) });
    }
    if (path === '/api/spieler/links' && m === 'POST') {
      requireTrainer(req);
      const b = await readJson(req), pid = str(b.pid, 'Spieler', 80), nm = str(b.name, 'Name');
      const kader = tzDaten().daten.kaderNamen as Record<string, string> | undefined;
      if (kader && !(pid in kader)) throw new HttpError(400, 'Dieser Spieler steht nicht im Kader.');
      const konto = spielerKonto(db, pid, nm), t = spielerLinkErzeugen(db, konto.id);
      return send(res, 201, { link: `${cfg.publicUrl.replace(/\/$/, '')}/s/${t}` });
    }
    const linkWeg = /^\/api\/spieler\/links\/([A-Za-z0-9_-]{1,80})$/.exec(path);
    if (linkWeg && m === 'DELETE') {
      requireTrainer(req);
      const u = db.prepare('SELECT id FROM users WHERE pid = ?').get(linkWeg[1]) as { id: number } | undefined;
      if (u) { db.prepare('DELETE FROM zugangslinks WHERE user_id = ?').run(u.id); db.prepare('DELETE FROM sessions WHERE user_id = ?').run(u.id); }
      return send(res, 200, { ok: true });
    }
    // ---------- Spieler: eigene Sicht und Aktionen ----------
    if (path === '/api/spieler/stand' && m === 'GET') {
      const u = requireUser(req);
      if (u.role !== 'spieler' || !u.pid) throw new HttpError(403, 'Nur für Spieler.');
      // Nur zählen, wenn die App sichtbar ist (die App fragt im Hintergrund nicht nach)
      const q = new URL(req.url || '/', 'http://x').searchParams;
      if (q.get('sichtbar') !== '0') aktivMerken(db, u.id, Date.now(), q.get('app') === '1');
      const t = tzDaten();
      return send(res, 200, { version: t.version, daten: spielerSicht(t.daten, u.pid), pid: u.pid });
    }
    if (path === '/api/spieler/aktion' && m === 'POST') {
      const u = requireUser(req);
      if (u.role !== 'spieler' || !u.pid) throw new HttpError(403, 'Nur für Spieler.');
      aktivMerken(db, u.id);
      const b = await readJson(req);
      for (let versuch = 0; versuch < 3; versuch++) {
        const t = tzDaten();
        let neu: Daten;
        try { neu = spielerAktion(t.daten, u.pid, b); } catch (e) { if (e instanceof AktionsFehler) throw new HttpError(400, e.message); throw e; }
        const cur = docLesen('teamzentrale')?.version ?? 0;
        if (cur !== t.version) continue; // gleichzeitig gespeichert: neu lesen
        const v = docSchreiben('teamzentrale', { basis: t.basis, daten: neu }, u.id, cur, { quelle: 'spieler' });
        return send(res, 200, { version: v, daten: spielerSicht(neu, u.pid) });
      }
      throw new HttpError(409, 'Gerade wird viel gespeichert. Bitte gleich nochmal.');
    }
    // ---------- Push ----------
    if (path === '/api/push/schluessel' && m === 'GET') {
      requireUser(req);
      if (!cfg.push) throw new HttpError(503, 'Push ist nicht eingerichtet.');
      return send(res, 200, { schluessel: cfg.push.schluessel });
    }
    if (path === '/api/push/abo' && m === 'POST') {
      const u = requireUser(req);
      if (!cfg.push) throw new HttpError(503, 'Push ist nicht eingerichtet.');
      const b = await readJson(req);
      try { cfg.push.abonnieren(u.id, b.abo); } catch { throw new HttpError(400, 'Ungültiges Abo.'); }
      return send(res, 201, { ok: true });
    }
    if (path === '/api/push/abo' && m === 'DELETE') {
      requireUser(req);
      const b = await readJson(req);
      if (cfg.push && typeof b.endpoint === 'string') cfg.push.abbestellen(b.endpoint);
      return send(res, 200, { ok: true });
    }
    if (path === '/api/push/test' && m === 'POST') {
      const u = requireUser(req);
      if (!cfg.push) throw new HttpError(503, 'Push ist nicht eingerichtet.');
      const n = await cfg.push.senden([u.id], { title: '11Plan', body: 'Benachrichtigungen sind eingeschaltet.', url: '/teamzentrale' });
      return send(res, 200, { gesendet: n });
    }
    if (path === '/api/aktualisieren') {
      if (m === 'POST') requireStab(req); else requireUser(req);
      if (!cfg.aktualisierenDatei) throw new HttpError(404, 'Nicht verfügbar.');
      if (m === 'POST') writeFileSync(cfg.aktualisierenDatei, new Date().toISOString());
      else if (m !== 'GET') throw new HttpError(405, 'Nicht erlaubt.');
      const stand = cfg.teamzentrale && existsSync(cfg.teamzentrale) ? statSync(cfg.teamzentrale).mtime.toISOString() : null;
      return send(res, 200, { angefordert: existsSync(cfg.aktualisierenDatei), stand });
    }
    if (path === '/api/ki/status' && m === 'GET') {
      requireUser(req);
      const u = requireUser(req);
      return send(res, 200, { bereit: !!cfg.ki, modell: cfg.ki ? KI_MODELL : null, fragen: !!cfg.fragen && kiFrei(u) });
    }
    // ---------- „11Plan KI“: Fragen zu den eigenen Daten, gespeichert je Trainer ----------
    // ---------- Änderungsprotokoll ----------
    if (path === '/api/aenderungen' && m === 'GET') {
      requireTrainer(req);
      const q = new URL(req.url || '/', 'http://x').searchParams, vor = Number(q.get('vor')) || 2 ** 53, limit = Math.min(Number(q.get('limit')) || 150, 500);
      const zeilen = db.prepare(`SELECT a.id, a.gruppe, a.quelle, a.titel, a.am, a.text, a.zurueck_am AS zurueckAm, u.name AS von, z.name AS zurueckVon
        FROM aenderungen a LEFT JOIN users u ON u.id = a.user_id LEFT JOIN users z ON z.id = a.zurueck_von WHERE a.id < ? ORDER BY a.id DESC LIMIT ?`).all(vor, limit);
      return send(res, 200, { aenderungen: zeilen });
    }
    if (path === '/api/aenderungen/rueckgaengig' && m === 'POST') {
      const u = requireTrainer(req), b = await readJson(req);
      const ids = Array.isArray(b.ids) ? b.ids.map(Number).filter(Number.isInteger).slice(0, 500) : [];
      type Zeile = { id: number; gruppe: number; pfad: string; pos: number | null; vorher: string | null; nachher: string | null; text: string; zurueck_am: string | null };
      let liste: Zeile[] = Number.isInteger(b.gruppe)
        ? db.prepare('SELECT id, gruppe, pfad, pos, vorher, nachher, text, zurueck_am FROM aenderungen WHERE gruppe = ? ORDER BY id DESC').all(Number(b.gruppe)) as Zeile[]
        : ids.map((id: number) => db.prepare('SELECT id, gruppe, pfad, pos, vorher, nachher, text, zurueck_am FROM aenderungen WHERE id = ?').get(id) as Zeile | undefined).filter((x: Zeile | undefined): x is Zeile => !!x).sort((x: Zeile, y: Zeile) => y.id - x.id);
      liste = liste.filter((x) => !x.zurueck_am);
      if (!liste.length) throw new HttpError(404, 'Nichts mehr rückgängig zu machen.');
      const wert = (v: string | null) => (v === null ? undefined : JSON.parse(v));
      for (let versuch = 0; versuch < 3; versuch++) {
        const t = tzDaten(), d = JSON.parse(JSON.stringify(t.daten)) as Daten;
        const konflikte: string[] = [];
        for (const x of liste) {
          const pfad = JSON.parse(x.pfad) as Schritt[];
          if (!gleich(lesen(d, pfad), wert(x.nachher))) {
            const spaeter = db.prepare('SELECT u.name AS von FROM aenderungen a LEFT JOIN users u ON u.id = a.user_id WHERE a.pfad = ? AND a.id > ? ORDER BY a.id DESC LIMIT 1').get(x.pfad, x.id) as { von: string | null } | undefined;
            konflikte.push(`„${x.text}“ wurde danach noch einmal geändert${spaeter?.von ? ` (von ${spaeter.von})` : ''}.`);
            if (!b.trotzdem) continue;
          }
          setzen(d, pfad, wert(x.vorher), x.pos ?? undefined);
        }
        if (konflikte.length && !b.trotzdem) return send(res, 409, { fehler: konflikte.join(' '), konflikt: true });
        if ((docLesen('teamzentrale')?.version ?? 0) !== t.version) continue;
        const titel = `Rückgängig: ${liste.length === 1 ? liste[0].text : `${liste.length} Änderungen`}`;
        const v = docSchreiben('teamzentrale', { basis: t.basis, daten: d }, u.id, t.version, { quelle: 'rueckgaengig', titel });
        const jetzt = new Date().toISOString();
        for (const x of liste) db.prepare('UPDATE aenderungen SET zurueck_am = ?, zurueck_von = ? WHERE id = ?').run(jetzt, u.id, x.id);
        return send(res, 200, { ok: true, version: v, anzahl: liste.length });
      }
      throw new HttpError(409, 'Gerade wird viel gespeichert. Bitte gleich nochmal.');
    }
    // Vorschläge von 11Plan KI zu einer Liste von Kennungen (für die Karten unter den Antworten)
    type VRow = { id: number; titel: string; schritte: string; mitteilung: string | null; status: string; gruppe: number | null };
    const vorschlaegeLesen = (uid: number, verlauf: { vorschlaege?: number[] }[]) => {
      const ids = verlauf.flatMap((x) => x.vorschlaege ?? []), out: Record<number, unknown> = {};
      for (const vid of ids) {
        const r = db.prepare('SELECT id, titel, schritte, mitteilung, status, gruppe FROM ki_vorschlaege WHERE id = ? AND user_id = ?').get(vid, uid) as VRow | undefined;
        if (r) { const j = JSON.parse(r.schritte) as { vorschau: Vorschau }; out[r.id] = { id: r.id, titel: r.titel, ...j.vorschau, mitteilung: r.mitteilung, status: r.status }; }
      }
      return out;
    };
    const kiVorschlag = /^\/api\/ki\/vorschlaege\/(\d{1,9})\/(ausfuehren|verwerfen)$/.exec(path);
    if (kiVorschlag && m === 'POST') {
      const u = requireFragen(req), vid = Number(kiVorschlag[1]), b = await readJson(req);
      const r = db.prepare('SELECT id, titel, schritte, mitteilung, status, gruppe FROM ki_vorschlaege WHERE id = ? AND user_id = ?').get(vid, u.id) as VRow | undefined;
      if (!r) throw new HttpError(404, 'Diesen Vorschlag gibt es nicht mehr.');
      if (r.status !== 'offen') throw new HttpError(409, r.status === 'ausgefuehrt' ? 'Dieser Vorschlag wurde schon ausgeführt.' : 'Dieser Vorschlag wurde verworfen.');
      if (kiVorschlag[2] === 'verwerfen') { db.prepare("UPDATE ki_vorschlaege SET status = 'verworfen' WHERE id = ?").run(vid); return send(res, 200, { status: 'verworfen' }); }
      const { vorschlag, vorschau } = JSON.parse(r.schritte) as { vorschlag: Vorschlag; vorschau: Vorschau };
      // Bei Datenänderungen entscheidet der Trainer immer ausdrücklich, ob das Team eine Nachricht bekommt.
      if ((vorschau.teamFrage ?? vorschau.aendertDaten) && !('team' in b)) throw new HttpError(400, 'Bitte entscheiden, ob das Team benachrichtigt wird.');
      const team = typeof b.team === 'string' && b.team.trim() ? b.team.trim().slice(0, 1500) : null;
      const texte: Record<number, string> = {};
      if (b.texte && typeof b.texte === 'object') for (const [k, v] of Object.entries(b.texte as Record<string, unknown>)) if (typeof v === 'string') texte[Number(k)] = v.slice(0, 1500);
      for (let versuch = 0; versuch < 3; versuch++) {
        const t = tzDaten(), heute = heuteIso();
        let neu: Daten;
        try { vorschlagPruefen(vorschlag, t.daten, heute); neu = vorschlagAnwenden(vorschlag, t.daten, heute, team, texte); }
        catch (e) { if (e instanceof VorschlagsFehler) throw new HttpError(409, `Inzwischen hat sich etwas geändert: ${e.message} Bitte 11Plan KI noch einmal fragen.`); throw e; }
        if ((docLesen('teamzentrale')?.version ?? 0) !== t.version) continue;
        const v = docSchreiben('teamzentrale', { basis: t.basis, daten: neu }, u.id, t.version, { quelle: 'ki', titel: `11Plan KI: ${r.titel}` });
        db.prepare("UPDATE ki_vorschlaege SET status = 'ausgefuehrt', gruppe = ? WHERE id = ?").run(v, vid);
        return send(res, 200, { status: 'ausgefuehrt', version: v });
      }
      throw new HttpError(409, 'Gerade wird viel gespeichert. Bitte gleich nochmal.');
    }
    if (path === '/api/ki/fragen' && m === 'GET') {
      const u = requireFragen(req);
      return send(res, 200, { fragen: db.prepare('SELECT id, titel, updated_at AS am FROM ki_fragen WHERE user_id = ? ORDER BY updated_at DESC, id DESC LIMIT 200').all(u.id) });
    }
    const kiFrage = /^\/api\/ki\/fragen\/(\d{1,9})$/.exec(path);
    if (kiFrage && (m === 'GET' || m === 'DELETE')) {
      const u = requireFragen(req), id = Number(kiFrage[1]);
      const row = db.prepare('SELECT id, titel, verlauf, updated_at AS am FROM ki_fragen WHERE id = ? AND user_id = ?').get(id, u.id) as { id: number; titel: string; verlauf: string; am: string } | undefined;
      if (!row) throw new HttpError(404, 'Diese Frage gibt es nicht mehr.');
      if (m === 'DELETE') { db.prepare('DELETE FROM ki_fragen WHERE id = ?').run(id); return send(res, 200, { ok: true }); }
      const verlauf = JSON.parse(row.verlauf) as { vorschlaege?: number[] }[];
      return send(res, 200, { id: row.id, titel: row.titel, am: row.am, verlauf, vorschlaege: vorschlaegeLesen(u.id, verlauf) });
    }
    if (path === '/api/ki/fragen' && m === 'POST') {
      const u = requireFragen(req);
      if (!cfg.fragen) throw new HttpError(503, 'KI noch nicht eingerichtet: ANTHROPIC_API_KEY fehlt in deploy/.env.');
      // Schutz vor Kosten: höchstens 40 Fragen je Trainer und Stunde.
      const stunde = Date.now() - 3600e3, l = (fragenNutzung.get(u.id) ?? []).filter((t) => t > stunde);
      if (l.length >= 40) throw new HttpError(429, 'Stundengrenze für Fragen erreicht. Bitte später erneut.');
      fragenNutzung.set(u.id, [...l, Date.now()]);
      const b = await readJson(req), frage = str(b.frage, 'Frage', 4000);
      const id = typeof b.id === 'number' ? b.id : null;
      const alt = id ? db.prepare('SELECT id, titel, verlauf, nachrichten FROM ki_fragen WHERE id = ? AND user_id = ?').get(id, u.id) as { id: number; titel: string; verlauf: string; nachrichten: string } | undefined : undefined;
      if (id && !alt) throw new HttpError(404, 'Diese Frage gibt es nicht mehr.');
      let erg;
      const neueVorschlaege: number[] = [];
      try {
        erg = await cfg.fragen(alt ? JSON.parse(alt.nachrichten) as Nachricht[] : [], frage, () => {
          const daten = tzDaten().daten, heute = heuteIso();
          return {
            daten, real: realLesen(), heute,
            vorschlagen: (eingabe: unknown) => {
              try {
                const { vorschlag, vorschau } = vorschlagPruefen(eingabe, daten, heute);
                const vid = Number(db.prepare('INSERT INTO ki_vorschlaege (user_id, frage_id, titel, schritte, mitteilung) VALUES (?, ?, ?, ?, ?)').run(u.id, alt?.id ?? null, vorschlag.titel, JSON.stringify({ vorschlag, vorschau }), vorschlag.mitteilung ?? null).lastInsertRowid);
                neueVorschlaege.push(vid);
                return `Vorschlag Nr. ${vid} liegt dem Trainer jetzt als Karte mit Vorschau und Knöpfen unter deiner Antwort vor. Noch ist nichts geändert oder verschickt. Sag in ein bis drei Sätzen, was der Vorschlag macht, und dass er unten bestätigt werden kann; die Liste nicht wiederholen.\nVorschau:\n${vorschau.punkte.map((p) => `- ${p}`).join('\n')}${vorschau.nachrichten.map((n) => `\n- Nachricht an ${n.an} (${n.anzahl}): ${n.text}`).join('')}`;
              } catch (e) {
                if (e instanceof VorschlagsFehler) return `Fehler: ${e.message}`;
                throw e;
              }
            },
          };
        });
      } catch (e) {
        if (e instanceof KiFehler) throw new HttpError(e.status, e.message);
        throw e;
      }
      const verlauf = [...(alt ? JSON.parse(alt.verlauf) as { vorschlaege?: number[] }[] : []), { frage, antwort: erg.antwort, am: new Date().toISOString(), ...(neueVorschlaege.length ? { vorschlaege: neueVorschlaege } : {}) }];
      let neueId = alt?.id ?? 0;
      if (alt) db.prepare("UPDATE ki_fragen SET verlauf = ?, nachrichten = ?, updated_at = datetime('now') WHERE id = ?").run(JSON.stringify(verlauf), JSON.stringify(erg.nachrichten), alt.id);
      else neueId = Number(db.prepare('INSERT INTO ki_fragen (user_id, titel, verlauf, nachrichten) VALUES (?, ?, ?, ?)').run(u.id, frage.replace(/\s+/g, ' ').slice(0, 90), JSON.stringify(verlauf), JSON.stringify(erg.nachrichten)).lastInsertRowid);
      for (const vid of neueVorschlaege) db.prepare('UPDATE ki_vorschlaege SET frage_id = ? WHERE id = ?').run(neueId, vid);
      return send(res, 200, { id: neueId, titel: alt?.titel ?? frage.replace(/\s+/g, ' ').slice(0, 90), verlauf, vorschlaege: vorschlaegeLesen(u.id, verlauf) });
    }
    if (path === '/api/ki/verteilen' && m === 'POST') {
      const u = requireStab(req);
      if (!cfg.ki) throw new HttpError(503, 'KI noch nicht eingerichtet: ANTHROPIC_API_KEY fehlt in deploy/.env.');
      // Schutz vor Fehlbedienung und Kosten: höchstens 60 Verteilungen je Trainer und Stunde.
      const stunde = Date.now() - 3600e3, l = (kiNutzung.get(u.id) ?? []).filter((t) => t > stunde);
      if (l.length >= 60) throw new HttpError(429, 'Stundengrenze für die KI erreicht. Bitte später erneut.');
      kiNutzung.set(u.id, [...l, Date.now()]);
      const b = await readJson(req);
      try {
        const felder = await cfg.ki({ maske: String(b.maske ?? '').slice(0, 60), text: b.text as string, felder: b.felder as KiAnfrage['felder'], kontext: typeof b.kontext === 'string' ? b.kontext : undefined });
        return send(res, 200, { felder });
      } catch (e) {
        if (e instanceof KiFehler) throw new HttpError(e.status, e.message);
        throw e;
      }
    }
    if (path === '/api/ki/pdf-analyse' && m === 'POST') {
      // PDF, Word oder Fotos mit Übungen: Die KI erkennt Thema und Übungen und sagt, wo die Skizzen liegen.
      // Word wird vorher in ein PDF umgewandelt. Der Server zeichnet die betroffenen PDF-Seiten als Bilder (Poppler),
      // Fotos kommen schon als Bilder. Ausgeschnitten wird im Browser.
      const u = requireStab(req);
      if (!cfg.kiPdf) throw new HttpError(503, 'KI noch nicht eingerichtet: ANTHROPIC_API_KEY fehlt in deploy/.env.');
      const stunde = Date.now() - 3600e3, l = (kiNutzung.get(u.id) ?? []).filter((t) => t > stunde);
      if (l.length >= 60) throw new HttpError(429, 'Stundengrenze für die KI erreicht. Bitte später erneut.');
      kiNutzung.set(u.id, [...l, Date.now()]);
      const b = await readJson(req);
      try {
        const kontext = typeof b.kontext === 'string' ? b.kontext : undefined;
        if (Array.isArray(b.bilder)) {
          const bilder = b.bilder.map((x) => (typeof x === 'string' ? x : ''));
          const analyse = await cfg.kiPdf({ bilder, felder: b.felder as KiAnfrage['felder'], kontext });
          const zahl = bilder.length, jeBild = zahl === analyse.uebungen.length;
          analyse.uebungen.forEach((u, i) => {
            if (u.skizze && u.skizze.seite > zahl) u.skizze = null;
            if (!u.skizze && jeBild) u.skizze = { seite: i + 1, rahmen: null };
            u.seite = u.skizze?.seite ?? 0;
          });
          const seiten: Record<number, string> = {};
          for (const n of new Set(analyse.uebungen.map((u) => u.seite).filter((n) => n > 0))) {
            const x = bilder[n - 1];
            seiten[n] = `data:${Buffer.from(x.slice(0, 12), 'base64').toString('hex').startsWith('89504e47') ? 'image/png' : 'image/jpeg'};base64,${x}`;
          }
          return send(res, 200, { ...analyse, seitenzahl: zahl, seiten });
        }
        let pdf = typeof b.pdf === 'string' ? b.pdf : '';
        if (typeof b.word === 'string') {
          const endung = String(b.endung ?? '').toLowerCase().replace(/^\./, '');
          if (b.word.length > 24 * 1024 * 1024) throw new HttpError(413, 'Das Dokument ist zu groß (höchstens 18 MB).');
          try { pdf = (await (cfg.wordPdf ?? wordZuPdf)(Buffer.from(b.word, 'base64'), endung)).toString('base64'); } catch (e) {
            if (e instanceof WordFehler) throw new HttpError(e.status, e.message);
            throw e;
          }
        }
        const analyse = await cfg.kiPdf({ pdf, felder: b.felder as KiAnfrage['felder'], kontext });
        const bilder = await pdfSeitenZeichnen(Buffer.from(pdf, 'base64'), (zahl) => {
          // Ohne Seitenangabe der KI: bei „eine Übung je Seite“ die Seite aus der Reihenfolge nehmen.
          const jeSeite = zahl === analyse.uebungen.length;
          analyse.uebungen.forEach((u, i) => {
            if (u.skizze && u.skizze.seite > zahl) u.skizze = null;
            if (!u.skizze && jeSeite) u.skizze = { seite: i + 1, rahmen: null };
            u.seite = u.skizze?.seite ?? 0;
          });
          return analyse.uebungen.map((u) => u.seite).filter((n) => n > 0);
        });
        return send(res, 200, { ...analyse, seitenzahl: bilder.seitenzahl, seiten: bilder.seiten, ...(bilder.fehler ? { seitenFehler: bilder.fehler } : {}) });
      } catch (e) {
        if (e instanceof KiFehler) throw new HttpError(e.status, e.message);
        throw e;
      }
    }
    // ---------- Kalender-Abo (iCal): persönlicher Link zum Einbinden in den eigenen Kalender ----------
    if (path === '/api/kalender/link' && (m === 'POST' || m === 'DELETE')) {
      const u = requireUser(req), b = m === 'POST' ? await readJson(req).catch(() => ({} as Record<string, unknown>)) : {};
      const vorhanden = db.prepare('SELECT token FROM kalender_abos WHERE user_id = ?').get(u.id) as { token: string } | undefined;
      if (m === 'DELETE' || b.neu === true) db.prepare('DELETE FROM kalender_abos WHERE user_id = ?').run(u.id);
      if (m === 'DELETE') return send(res, 200, { ok: true });
      let t = b.neu === true ? undefined : vorhanden?.token;
      if (!t) { t = randomBytes(24).toString('base64url'); db.prepare('INSERT INTO kalender_abos (token, user_id, created_at) VALUES (?, ?, ?)').run(t, u.id, Date.now()); }
      const https = `${cfg.publicUrl.replace(/\/$/, '')}/kalender/${t}.ics`;
      return send(res, 200, { https, webcal: https.replace(/^https?:/, 'webcal:') });
    }
    // ---------- PDF-Export: Folien wie in der Vorschau, als fertige Datei ----------
    if (path === '/api/dossier/pdf' && m === 'POST') {
      requireStab(req);
      if (!cfg.pdfUrl) throw new HttpError(503, 'Der PDF-Export ist auf diesem Server nicht eingerichtet.');
      let size = 0; const chunks: Buffer[] = [];
      for await (const c of req) { size += (c as Buffer).length; if (size > MAX_PDF) throw new HttpError(413, 'Das Dossier ist zu groß.'); chunks.push(c as Buffer); }
      let r: Response;
      try {
        r = await fetch(cfg.pdfUrl.replace(/\/$/, '') + '/pdf', { method: 'POST', body: Buffer.concat(chunks), headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(120_000) });
      } catch { throw new HttpError(502, 'Der PDF-Dienst ist gerade nicht erreichbar. Bitte gleich noch einmal versuchen.'); }
      if (!r.ok) throw new HttpError(502, 'Die PDF konnte nicht erzeugt werden. Bitte noch einmal versuchen.');
      const datei = Buffer.from(await r.arrayBuffer());
      res.writeHead(200, { 'Content-Type': 'application/pdf', 'Content-Length': datei.length, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
      return res.end(datei);
    }
    // ---------- Spieltagsdossier als PDF: Trainer gibt frei, alle Angemeldeten können es ansehen ----------
    // ---------- Monatsberichte: Trainer gibt frei, Vorstand bekommt Push und lädt herunter ----------
    if (path === '/api/monatsberichte' && m === 'GET') {
      const u = requireUser(req);
      if (!istTrainer(u) && u.role !== 'vorstand') throw new HttpError(403, 'Nicht freigegeben.');
      const rows = db.prepare('SELECT b.monat, b.json, b.freigegeben_at AS am, u.name AS von FROM monatsberichte b LEFT JOIN users u ON u.id = b.freigegeben_von ORDER BY b.monat DESC').all() as { monat: string; json: string; am: number; von: string | null }[];
      return send(res, 200, { berichte: rows.map((r) => ({ monat: r.monat, am: r.am, von: r.von, bericht: JSON.parse(r.json) })) });
    }
    const mb = /^\/api\/monatsberichte\/(\d{4}-\d{2})$/.exec(path);
    if (mb && m === 'PUT') {
      const u = requireTrainer(req), b = await readJson(req);
      if (!b.bericht || typeof b.bericht !== 'object') throw new HttpError(400, 'Bericht fehlt.');
      const json = JSON.stringify(b.bericht);
      if (json.length > 2_000_000) throw new HttpError(413, 'Der Bericht ist zu groß.');
      const neu = !db.prepare('SELECT 1 FROM monatsberichte WHERE monat = ?').get(mb[1]);
      db.prepare('INSERT INTO monatsberichte (monat, json, freigegeben_von, freigegeben_at) VALUES (?, ?, ?, ?) ON CONFLICT (monat) DO UPDATE SET json = excluded.json, freigegeben_von = excluded.freigegeben_von, freigegeben_at = excluded.freigegeben_at').run(mb[1], json, u.id, Date.now());
      const vorstand = (db.prepare("SELECT id FROM users WHERE role = 'vorstand'").all() as { id: number }[]).map((x) => x.id);
      const name = new Date(`${mb[1]}-15T12:00:00Z`).toLocaleDateString('de-DE', { month: 'long', year: 'numeric', timeZone: 'Europe/Berlin' });
      let gepusht = 0;
      if (vorstand.length && cfg.push) gepusht = await cfg.push.senden(vorstand, { title: '11Plan', body: neu ? `Neue Auswertung ${name} ist da.` : `Die Auswertung ${name} wurde aktualisiert.`, url: '/teamzentrale#monatsbericht' }).catch(() => 0);
      return send(res, 200, { ok: true, vorstand: vorstand.length, gepusht });
    }
    if (mb && m === 'DELETE') {
      requireTrainer(req);
      db.prepare('DELETE FROM monatsberichte WHERE monat = ?').run(mb[1]);
      return send(res, 200, { ok: true });
    }
    if (path === '/api/dossier-gelesen' && m === 'GET') {
      requireTrainer(req);
      return send(res, 200, { gelesen: dossierLeser(db) });
    }
    if (path === '/api/dossier-pdf' && m === 'GET') {
      requireUser(req);
      const ord = cfg.dossierOrdner, liste: Record<string, { am: string; kb: number }> = {};
      if (ord && existsSync(ord)) for (const f of readdirSync(ord)) { const x = /^([A-Za-z0-9_-]{1,80})\.pdf$/.exec(f); if (x) { const st = statSync(join(ord, f)); liste[x[1]] = { am: st.mtime.toISOString(), kb: Math.round(st.size / 1024) }; } }
      return send(res, 200, { pdfs: liste });
    }
    const dpdf = /^\/api\/dossier-pdf\/([A-Za-z0-9_-]{1,80})$/.exec(path);
    if (dpdf) {
      if (!cfg.dossierOrdner) throw new HttpError(503, 'Auf diesem Server nicht eingerichtet.');
      const datei = join(cfg.dossierOrdner, `${dpdf[1]}.pdf`);
      if (m === 'GET') {
        const u = requireUser(req);
        if (!existsSync(datei)) throw new HttpError(404, 'Für dieses Spiel ist noch kein Dossier freigegeben.');
        if (u.role === 'spieler') dossierGeoeffnet(db, u.id, dpdf[1]);
        res.writeHead(200, { 'Content-Type': 'application/pdf', 'Content-Length': statSync(datei).size, 'Content-Disposition': `inline; filename="Spieltagsdossier-${dpdf[1]}.pdf"`, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
        createReadStream(datei).pipe(res); return;
      }
      if (m === 'PUT') {
        requireTrainer(req);
        let size = 0; const chunks: Buffer[] = [];
        for await (const c of req) { size += (c as Buffer).length; if (size > MAX_PDF) throw new HttpError(413, 'Die PDF ist zu groß (höchstens 40 MB).'); chunks.push(c as Buffer); }
        const buf = Buffer.concat(chunks);
        if (buf.subarray(0, 5).toString('latin1') !== '%PDF-') throw new HttpError(400, 'Das ist keine PDF-Datei.');
        mkdirSync(cfg.dossierOrdner, { recursive: true });
        writeFileSync(datei + '.neu', buf); renameSync(datei + '.neu', datei);
        return send(res, 200, { ok: true, kb: Math.round(size / 1024) });
      }
      if (m === 'DELETE') { requireTrainer(req); if (existsSync(datei)) unlinkSync(datei); return send(res, 200, { ok: true }); }
    }
    if (path === '/api/sprache' && m === 'POST') {
      requireUser(req);
      if (!cfg.spracheUrl) throw new HttpError(503, 'Diktieren ist auf diesem Server nicht eingerichtet.');
      let size = 0; const chunks: Buffer[] = [];
      for await (const c of req) { size += (c as Buffer).length; if (size > MAX_AUDIO) throw new HttpError(413, 'Die Aufnahme ist zu lang.'); chunks.push(c as Buffer); }
      if (!size) throw new HttpError(400, 'Keine Aufnahme.');
      const hinweis = String(req.headers['x-hinweis'] || '').slice(0, 1500);
      let r: Response;
      try {
        r = await fetch(cfg.spracheUrl.replace(/\/$/, '') + '/text', {
          method: 'POST', body: Buffer.concat(chunks), headers: { 'Content-Type': 'application/octet-stream', ...(hinweis ? { 'X-Hinweis': hinweis } : {}) },
          signal: AbortSignal.timeout(300_000),
        });
      } catch (e) {
        if ((e as Error).name === 'TimeoutError') throw new HttpError(504, 'Die Umwandlung hat zu lange gedauert. Bitte kürzer aufnehmen oder gleich nochmal versuchen.');
        throw new HttpError(502, 'Der Sprachdienst ist gerade nicht erreichbar (startet vielleicht gerade neu). Bitte in einer Minute nochmal.');
      }
      const b = await r.json().catch(() => ({})) as { text?: string; fehler?: string };
      if (!r.ok || typeof b.text !== 'string') throw new HttpError(r.status === 413 ? 413 : 502, b.fehler || 'Die Aufnahme konnte nicht umgewandelt werden.');
      return send(res, 200, { text: b.text });
    }
    const doc = /^\/api\/dokumente\/([a-z0-9-]{1,40})$/.exec(path);
    if (doc && m === 'GET') {
      const u = requireUser(req);
      if (u.role === 'vorstand' || (istTrainer(u) && new URL(req.url ?? '/', 'http://x').searchParams.get('sicht') === 'vorstand')) {
        // Vorstand: nur lesen, nur was er braucht
        if (doc[1] !== 'teamzentrale') throw new HttpError(403, 'Nur für das Trainerteam.');
        const row = docLesen(doc[1]);
        if (!row) return send(res, 200, { version: 0, inhalt: null });
        const t = JSON.parse(row.json) as { basis?: Daten; daten?: Daten };
        return send(res, 200, { version: row.version, inhalt: { basis: t.basis ? vorstandSicht(t.basis) : t.basis, daten: vorstandSicht(t.daten ?? {}) }, geaendertAm: row.updated_at, geaendertVon: row.von });
      }
      requireStab(req);
      if (!istTrainer(u) && doc[1] !== 'teamzentrale') throw new HttpError(403, 'Nur für das Trainerteam.');
      const row = docLesen(doc[1]);
      if (!row) return send(res, 200, { version: 0, inhalt: null });
      let inhalt = JSON.parse(row.json) as { basis?: Daten; daten?: Daten };
      // Vorschau der Teammanager-Ansicht für Trainer: dieselben Daten wie der Teammanager
      if (!istTrainer(u) || new URL(req.url ?? '/', 'http://x').searchParams.get('sicht') === 'teammanager') inhalt = { basis: inhalt.basis ? betreuerSicht(inhalt.basis) : inhalt.basis, daten: betreuerSicht(inhalt.daten ?? {}) };
      return send(res, 200, { version: row.version, inhalt, geaendertAm: row.updated_at, geaendertVon: row.von });
    }
    if (doc && m === 'PUT') {
      const u = requireStab(req), b = await readJson(req);
      if (!istTrainer(u) && doc[1] !== 'teamzentrale') throw new HttpError(403, 'Nur für das Trainerteam.');
      if (!b.inhalt || typeof b.inhalt !== 'object') throw new HttpError(400, 'Inhalt fehlt.');
      const cur = docLesen(doc[1])?.version ?? 0;
      if (Number(b.basisVersion) !== cur) return send(res, 409, { fehler: 'Inzwischen hat jemand anderes gespeichert.', version: cur });
      let inhalt = b.inhalt as { basis?: unknown; daten?: Daten };
      if (!istTrainer(u)) {
        // Betreuer: nur die erlaubten Teile übernehmen, alles andere bleibt wie gespeichert.
        const t = tzDaten();
        inhalt = { basis: t.basis ?? inhalt.basis, daten: betreuerUebernehmen(t.daten, inhalt.daten ?? {}) };
      }
      return send(res, 200, { version: docSchreiben(doc[1], inhalt, u.id, cur) });
    }
    if (path === '/api/zustand' && m === 'GET') {
      requireTrainer(req);
      const row = db.prepare('SELECT version, json, updated_at, u.name AS von FROM app_state LEFT JOIN users u ON u.id = updated_by WHERE app_state.id = 1').get() as { version: number; json: string; updated_at: string; von: string | null } | undefined;
      if (row) return send(res, 200, { version: row.version, zustand: JSON.parse(row.json), geaendertAm: row.updated_at, geaendertVon: row.von });
      let start: unknown = null;
      if (cfg.dossierStart && existsSync(cfg.dossierStart)) { try { const d = JSON.parse(readFileSync(cfg.dossierStart, 'utf8')); start = d.state ?? d; } catch { start = null; } }
      return send(res, 200, { version: 0, zustand: start });
    }
    if (path === '/api/zustand' && m === 'PUT') {
      const u = requireTrainer(req), b = await readJson(req);
      const base = Number(b.basisVersion);
      if (!b.zustand || typeof b.zustand !== 'object') throw new HttpError(400, 'Zustand fehlt.');
      const cur = (db.prepare('SELECT version FROM app_state WHERE id = 1').get() as { version: number } | undefined)?.version ?? 0;
      // Optimistische Sperre: Wer auf einem veralteten Stand speichert, bekommt den aktuellen zurück.
      if (base !== cur) return send(res, 409, { fehler: 'Inzwischen hat jemand anderes gespeichert.', version: cur });
      const json = JSON.stringify(b.zustand), next = cur + 1;
      db.exec('BEGIN');
      try {
        db.prepare("INSERT INTO app_state (id, version, json, updated_by, updated_at) VALUES (1, ?, ?, ?, datetime('now')) ON CONFLICT(id) DO UPDATE SET version = excluded.version, json = excluded.json, updated_by = excluded.updated_by, updated_at = excluded.updated_at").run(next, json, u.id);
        db.prepare("INSERT INTO app_state_history (version, json, updated_by, updated_at) VALUES (?, ?, ?, datetime('now'))").run(next, json, u.id);
        db.prepare('DELETE FROM app_state_history WHERE version <= ?').run(next - HISTORY_KEEP);
        db.exec('COMMIT');
      } catch (e) { db.exec('ROLLBACK'); throw e; }
      return send(res, 200, { version: next });
    }
    throw new HttpError(404, 'Nicht gefunden.');
  }

  /** Weiterleitung an den internen Datendienst. Nur für angemeldete Nutzer, der Schlüssel wird hier ergänzt. */
  async function proxy(req: IncomingMessage, res: ServerResponse, path: string, query: string) {
    requireStab(req);
    if (req.method !== 'GET') throw new HttpError(405, 'Nur Abrufe erlaubt.');
    const target = cfg.datendienstUrl.replace(/\/$/, '') + path.replace(/^\/datenquelle\/fussballde/, '') + query;
    let r: Response;
    try { r = await fetch(target, { headers: { 'X-API-Key': cfg.datendienstKey }, signal: AbortSignal.timeout(300_000) }); }
    catch { throw new HttpError(502, 'Der Datendienst ist gerade nicht erreichbar.'); }
    const buf = Buffer.from(await r.arrayBuffer());
    res.writeHead(r.status, { 'Content-Type': r.headers.get('content-type') || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(buf);
  }

  /** Teamzentrale nur für Angemeldete. Schriften vom eigenen Server, dunkler Modus, Kontomenü in der Seitenleiste. */
  let tzCache: { mtime: number; script: string | null; html: string } | null = null;
  /** Name der gebauten Abgleich-Datei laut Vite-Manifest, z. B. assets/teamzentrale-AbC123.js. */
  const syncScript = (): string | null => {
    try {
      const m = JSON.parse(readFileSync(join(cfg.publicDir, '.vite', 'manifest.json'), 'utf8')) as Record<string, { file: string }>;
      return m['src/teamzentrale/sync.ts']?.file ?? null;
    } catch { return null; }
  };
  function serveTeamzentrale(req: IncomingMessage, res: ServerResponse) {
    const file = cfg.teamzentrale, u = currentUser(req);
    if (!u || !file || !existsSync(file)) { res.writeHead(302, { Location: '/' }); return res.end(); }
    const mtime = statSync(file).mtimeMs, script = syncScript();
    if (!tzCache || tzCache.mtime !== mtime || tzCache.script !== script) tzCache = { mtime, script, html: prepareTeamzentrale(readFileSync(file, 'utf8'), script) };
    // Rolle für die Oberfläche (Spieler-App, Betreuer-Ansicht). Die Daten filtert ohnehin der Server.
    // Vorschau: Trainer sehen die App so, wie der Vorstand bzw. der Teammanager sie sieht (?vorschau=vorstand|teammanager). Gespeichert wird dabei nichts.
    const vs = new URL(req.url ?? '/', 'http://x').searchParams.get('vorschau');
    const vorschau = istTrainer(u) && (vs === 'vorstand' || vs === 'teammanager');
    const rolle = vorschau ? (vs === 'vorstand' ? 'vorstand' : 'betreuer') : istTrainer(u) ? 'trainer' : u.role;
    const info = JSON.stringify({ rolle, pid: u.pid ?? null, name: u.name, ...(vorschau ? { vorschau: true } : {}) }).replace(/</g, '\\u003c');
    res.writeHead(200, { 'Content-Type': TYPES['.html'], 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin' });
    // Bis der gespeicherte Stand angewendet ist, den Inhalt verbergen (sonst blitzen kurz die Daten aus der Datei auf).
    const laden = '<style id="tz-laden">#main{visibility:hidden}</style><script>setTimeout(function(){var s=document.getElementById("tz-laden");if(s)s.remove();},10000);</script>';
    res.end(tzCache.html.replace('<head>', `<head><script>window.__11plan=${info};</script>${laden}`));
  }

  function serveStatic(res: ServerResponse, path: string) {
    const root = resolve(cfg.publicDir);
    let file = normalize(join(root, decodeURIComponent(path)));
    if (!file.startsWith(root)) return send(res, 400, { fehler: 'Ungültiger Pfad.' });
    if (!existsSync(file) || statSync(file).isDirectory()) file = join(root, 'index.html');
    if (!existsSync(file)) return send(res, 404, { fehler: 'Frontend nicht gebaut.' });
    const ext = extname(file);
    // Service Worker (Push) und App-Beschreibung nie lange zwischenspeichern
    if (/\/(sw\.js|manifest\.webmanifest)$/.test(file)) {
      res.writeHead(200, { 'Content-Type': TYPES[ext] || 'application/octet-stream', 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' });
      return createReadStream(file).pipe(res);
    }
    res.writeHead(200, { 'Content-Type': TYPES[ext] || 'application/octet-stream', 'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin' });
    createReadStream(file).pipe(res);
  }

  /** Einmal je Schlüssel (z. B. „erinnerung|2026-11-20“): true beim ersten Aufruf. */
  const einmal = (key: string) => Number(db.prepare('INSERT OR IGNORE INTO erledigt (key, at) VALUES (?, ?)').run(key, Date.now()).changes) === 1;
  /** Jede Minute: um 15 Uhr Dienst-Erinnerungen per Push, um 17 Uhr Dienste von Abwesenden automatisch umlegen. */
  async function zeitplanTick(now = new Date()) {
    const teile = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hour12: false }).formatToParts(now).map((p) => [p.type, p.value]));
    const heute = `${teile.year}-${teile.month}-${teile.day}`, stunde = Number(teile.hour) % 24;
    if (stunde >= 15 && stunde < 17 && einmal(`erinnerung|${heute}`)) {
      const t = tzDaten();
      for (const n of dienstErinnerungen(t.daten, heute)) await mitteilungenPushen([n]);
    }
    if (stunde >= 17 && stunde < 23 && einmal(`umlegen|${heute}`)) {
      for (let versuch = 0; versuch < 3; versuch++) {
        const t = tzDaten(), neu = dienstUmlegen(t.daten, heute, now);
        if (!neu) break;
        if ((docLesen('teamzentrale')?.version ?? 0) !== t.version) continue;
        docSchreiben('teamzentrale', { basis: t.basis, daten: neu }, null, t.version, { quelle: 'automatisch', titel: 'Dienste automatisch umgelegt' });
        break;
      }
    }
  }

  const handle = async function handle(req: IncomingMessage, res: ServerResponse) {
    const url = new URL(req.url || '/', 'http://localhost');
    try {
      if (url.pathname.startsWith('/api/')) return await api(req, res, url.pathname);
      if (url.pathname.startsWith('/datenquelle/fussballde/')) return await proxy(req, res, url.pathname, url.search);
      if (url.pathname === '/teamzentrale') return serveTeamzentrale(req, res);
      const kal = /^\/kalender\/([A-Za-z0-9_-]{20,})\.ics$/.exec(url.pathname);
      if (kal) {
        const u = db.prepare('SELECT u.id, u.role, u.pid FROM kalender_abos k JOIN users u ON u.id = k.user_id WHERE k.token = ?').get(kal[1]) as { id: number; role: string; pid: string | null } | undefined;
        if (!u) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Dieser Kalender-Link gilt nicht mehr.'); }
        const d = tzDaten().daten;
        const sicht = u.role === 'spieler' && u.pid ? spielerSicht(d, u.pid) : u.role === 'betreuer' ? betreuerSicht(d) : u.role === 'vorstand' ? vorstandSicht(d) : d;
        const ics = kalenderIcs(sicht, { pid: u.role === 'spieler' ? u.pid : null, name: '11Plan' });
        res.writeHead(200, { 'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': 'inline; filename="11plan.ics"', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' });
        return res.end(ics);
      }
      const sl = /^\/s\/([A-Za-z0-9_-]{20,})$/.exec(url.pathname);
      if (sl) {
        // Persönlicher Spieler-Link: anmelden (ein Jahr) und zur Spieler-App
        const u = spielerLinkEinloesen(db, sl[1]);
        if (!u) { res.writeHead(302, { Location: '/?link=ungueltig' }); return res.end(); }
        linkGeoeffnet(db, u.id);
        const sess = createSession(db, u.id, Date.now(), spielerSessionTage());
        // Kurze Zwischenseite statt direkter Weiterleitung: Das Anmelde-Cookie (SameSite=Strict) wird erst bei
        // einer Navigation von der eigenen Seite mitgeschickt – beim Antippen aus WhatsApp sonst nicht.
        res.writeHead(200, { 'Content-Type': TYPES['.html'], 'Set-Cookie': sessionCookie(sess.token, sess.maxAge), 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' });
        return res.end('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta http-equiv="refresh" content="0;url=/teamzentrale"><title>11Plan</title><p style="font-family:sans-serif">Du wirst angemeldet … <a href="/teamzentrale">weiter</a></p>');
      }
      return serveStatic(res, url.pathname);
    } catch (e) {
      if (e instanceof HttpError) return send(res, e.status, { fehler: e.message });
      console.error(e);
      return send(res, 500, { fehler: 'Interner Fehler.' });
    }
  };
  return Object.assign(handle, { zeitplanTick });
}

/** Passt die gebaute Teamzentrale für den Server an, ohne die Datei selbst zu verändern. */
export function prepareTeamzentrale(html: string, syncScript: string | null): string {
  const einbinden = syncScript ? `<script type="module" src="/${syncScript}"></script>` : '';
  return html
    .replace(/<link[^>]*fonts\.googleapis\.com[^>]*>\s*/g, '')
    .replace(' Die Seite speichert noch nichts.', '')
    .replace('</head>', '<link rel="stylesheet" href="/schriften/schriften.css">\n<link rel="manifest" href="/manifest.webmanifest">\n<link rel="apple-touch-icon" href="/apple-touch-icon.png">\n<meta name="theme-color" content="#111816">\n<meta name="apple-mobile-web-app-capable" content="yes">\n<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">\n<meta name="apple-mobile-web-app-title" content="11Plan">\n</head>')
    .replace(/<html lang="de"( data-theme="[a-z]+")?>/, '<html lang="de" data-theme="dark">')
    .replace(/<\/body>(?![\s\S]*<\/body>)/, () => einbinden + '\n</body>');
}
