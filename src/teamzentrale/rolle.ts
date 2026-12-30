/**
 * Oberfläche je Rolle in der Teamzentrale. Welche Daten jemand bekommt, entscheidet der Server;
 * hier wird nur die Ansicht passend gemacht.
 *
 * - Spieler: nur die Spieler-App (Spielersicht im Vollbild), Aktionen gehen einzeln an den Server.
 * - Betreuer: Kalender, Training (nur ansehen), Kader, Spielersicht; keine Spieltagsvorbereitung, Noten, Gespräche.
 * - Trainer: alles, dazu „Spieler-Zugänge“ (persönliche Links) im Kader.
 */
import { fragenPruefen } from './fragen';
import { frage } from './dialog';
import { mitteilen } from './loeschen';
import { motivationKarte, motivationSpieler, motivationVorschauLeiste } from './motivation';

type Obj = Record<string, unknown>;
export interface Rolle { rolle: 'trainer' | 'betreuer' | 'spieler' | 'vorstand'; pid: string | null; name: string; vorschau?: boolean }
export const rolle: Rolle = (window as unknown as { __11plan?: Rolle }).__11plan ?? { rolle: 'trainer', pid: null, name: '' };

const global = (n: string): unknown => { try { return (0, eval)(n); } catch { return undefined; } };
const HEADERS = { 'Content-Type': 'application/json', 'X-CoachAI': '1' };
const neuZeichnen = () => { const r = global('render'); if (typeof r === 'function') r(); };
const state = () => (global('state') ?? {}) as Obj;
const wert = (id: string) => ((document.getElementById(id) as HTMLInputElement | null)?.value ?? '').trim();
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

function hinweis(text: string) {
  const el = document.createElement('div');
  el.className = 'hinweis11'; el.setAttribute('role', 'status'); el.textContent = text;
  document.body.appendChild(el); setTimeout(() => el.remove(), 5000);
}

// =====================================================================================================
// Spieler
// =====================================================================================================

/** Start der Spieler-App: eigene Daten laden, nur die Spielersicht zeigen, Aktionen an den Server. */
export async function spielerStarten(anwenden: (d: Obj) => void) {
  document.body.classList.add('spielermodus');
  const css = document.createElement('style');
  css.textContent = `
    body.spielermodus .app { grid-template-columns: 1fr; background: var(--bg); }
    body.spielermodus .side, body.spielermodus #main > .demo, body.spielermodus #main > .head, body.spielermodus #main > .row,
    body.spielermodus #main > .grid > .card, body.spielermodus .masken-diktat, body.spielermodus .md-meldung { display: none !important; }
    body.spielermodus main { padding: 12px 10px 40px; }
    body.spielermodus #main > .grid { display: block !important; }
    body.spielermodus .phone { border: 0; border-radius: 0; max-width: 620px; margin: 0 auto; padding: 4px 2px; background: transparent; }
    body.spielermodus .phone-h b { font-size: 20px; }
    /* Kopfzeile mit Reitern bleibt oben stehen */
    body.spielermodus .phone-h { position: sticky; top: 0; z-index: 6; background: var(--bg); padding: 10px 2px 6px; margin: -10px -2px 0; }
    body.spielermodus .phone > .ptabs { position: sticky; top: var(--kopf-h, 44px); z-index: 6; background: var(--bg); padding: 2px 0 8px; box-shadow: 0 6px 8px -8px rgba(0,0,0,.6); }
    body.spielermodus .phone-h [data-spieler] { cursor: default; }
    .push-karte { display: grid; gap: 6px; }
  `;
  document.head.appendChild(css);
  const laden = async () => {
    // Für die App-Nutzung (nur fürs Trainerteam): sichtbar? als App vom Home-Bildschirm gestartet?
    const app = window.matchMedia?.('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
    const r = await fetch(`/api/spieler/stand?sichtbar=${document.hidden ? 0 : 1}&app=${app ? 1 : 0}`, { credentials: 'same-origin' });
    if (r.status === 401) { location.href = '/'; return; }
    const b = await r.json() as { daten: Obj; pid: string };
    anwenden(b.daten);
    (0, eval)(`ME = ${JSON.stringify(b.pid)}`);
    const st = state(); st.pvMe = b.pid;
    if (location.hash !== '#spielersicht') location.hash = 'spielersicht'; else neuZeichnen();
    motivationSpieler(b.pid, b.daten, anwenden);
  };
  window.addEventListener('hashchange', () => { if (location.hash !== '#spielersicht') location.hash = 'spielersicht'; });
  await laden();
  // Andere Änderungen (Trainer, Mitspieler) regelmäßig holen – nicht, während jemand tippt
  setInterval(() => { const a = document.activeElement; if (!document.hidden && (!a || !a.matches('input, textarea, select'))) void laden(); }, 30_000);
  // Profil oben (und andere Spieler-Verweise) führen in der Spieler-App nirgendwohin – sonst blitzt kurz die Trainerseite auf
  window.addEventListener('click', (e) => { const t = (e.target as HTMLElement).closest('[data-spieler], a[href="#spieler"]'); if (t) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  // Höhe der Kopfzeile für die fixierten Reiter
  const kopfMessen = () => { const k = document.querySelector<HTMLElement>('#main .phone-h'); if (k) document.documentElement.style.setProperty('--kopf-h', `${k.offsetHeight}px`); };
  new MutationObserver(kopfMessen).observe(document.getElementById('main') ?? document.body, { childList: true });
  window.addEventListener('resize', kopfMessen); kopfMessen();
  // Was das Trainerteam über die Nutzung sieht, steht im Reiter „App“ › „Dein Zugang und deine Daten“.
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void laden(); });

  // Aktionen der Spielersicht abfangen und einzeln an den Server schicken
  document.addEventListener('click', (ev) => {
    const t = (ev.target as HTMLElement).closest<HTMLElement>('[data-reply],[data-decline],[data-abssave],[data-absdel],[data-dutyjoin],[data-dutyleave],[data-dutygive],[data-noticeok],[data-rideoffer],[data-rideseek],[data-ridetake],[data-ridedrop],[data-rideoff],[data-rideleave]');
    if (!t) return;
    const d = t.dataset, st = state();
    let a: Obj | null = null;
    if (d.reply) { if (d.v === 'nein') return; a = { typ: 'zusage', eid: d.reply }; }
    else if (d.decline) {
      if (!wert('rs-' + d.decline)) { document.getElementById('rs-' + d.decline)?.classList.add('need'); ev.stopPropagation(); return; }
      a = { typ: 'absage', eid: d.decline, why: wert('rs-' + d.decline), note: wert('rn-' + d.decline) }; st.declining = null;
    }
    else if (d.abssave) { a = { typ: 'abwesenheit', from: wert('af-from'), to: wert('af-to'), why: wert('af-why'), note: wert('af-note') }; st.absForm = false; }
    else if (d.absdel) { const x = (global('absences') as Obj[] | undefined)?.[Number(d.absdel)]; if (x) a = { typ: 'abwesenheitWeg', from: x.from, to: x.to, why: x.why }; }
    else if (d.dutyjoin) a = { typ: 'dienstNehmen', did: d.dutyjoin };
    else if (d.dutyleave) a = { typ: 'dienstAustragen', did: d.dutyleave };
    else if (d.dutygive) { if (!wert('dg-' + d.dutygive)) { ev.stopPropagation(); return; } a = { typ: 'dienstAbgeben', did: d.dutygive, an: wert('dg-' + d.dutygive) }; }
    else if (d.noticeok) a = { typ: 'mitteilungOk', id: d.noticeok };
    else if (d.rideoffer) { a = { typ: 'fahrtAnbieten', gid: d.rideoffer, plaetze: Number(wert('rideseats-' + d.rideoffer)) || 1, ab: '' }; state().rideForm = null; }
    else if (d.rideseek) a = { typ: 'fahrtSuchen', gid: d.rideseek };
    else if (d.ridetake) { if (!wert('ridepick-' + d.ridetake)) { ev.stopPropagation(); return; } a = { typ: 'fahrtMitnehmen', gid: d.ridetake, mit: wert('ridepick-' + d.ridetake) }; }
    else if (d.ridedrop) { const [gid, mit] = d.ridedrop.split('|'); a = { typ: 'fahrtEntfernen', gid, mit }; }
    else if (d.rideoff) a = { typ: 'fahrtZurueck', gid: d.rideoff };
    else if (d.rideleave) a = { typ: 'fahrtVerlassen', gid: d.rideleave };
    if (!a) return;
    ev.stopPropagation(); ev.preventDefault();
    t.setAttribute('disabled', '');
    void (async () => {
      const r = await fetch('/api/spieler/aktion', { method: 'POST', headers: HEADERS, credentials: 'same-origin', body: JSON.stringify(a) });
      const b = await r.json().catch(() => ({})) as { daten?: Obj; fehler?: string };
      if (!r.ok || !b.daten) { hinweis(b.fehler || 'Das hat nicht geklappt. Bitte gleich nochmal.'); t.removeAttribute('disabled'); return; }
      anwenden(b.daten);
      neuZeichnen();
    })();
  }, true);

  pushKarte();
}

// =====================================================================================================
// Push: Benachrichtigungen einschalten (Spieler-App, auf Wunsch auch Trainer)
// =====================================================================================================

const pushMoeglich = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const iosOhneStartbildschirm = () => /iPhone|iPad|iPod/.test(navigator.userAgent) && !(navigator as unknown as { standalone?: boolean }).standalone && !matchMedia('(display-mode: standalone)').matches;
const schluessel = (b64: string) => { const p = '='.repeat((4 - (b64.length % 4)) % 4), raw = atob((b64 + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from([...raw].map((c) => c.charCodeAt(0))); };

export async function pushEinschalten(): Promise<string> {
  if (!pushMoeglich()) return iosOhneStartbildschirm() ? 'Auf dem iPhone zuerst unten auf „Teilen“ › „Zum Home-Bildschirm“ tippen und 11Plan von dort öffnen.' : 'Dieser Browser kann keine Benachrichtigungen.';
  const reg = await navigator.serviceWorker.register('/sw.js');
  const erlaubt = await Notification.requestPermission();
  if (erlaubt !== 'granted') return 'Benachrichtigungen wurden nicht erlaubt. Das lässt sich in den Einstellungen des Handys ändern.';
  const k = await (await fetch('/api/push/schluessel', { credentials: 'same-origin' })).json() as { schluessel?: string };
  if (!k.schluessel) return 'Push ist auf dem Server noch nicht eingerichtet.';
  const abo = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: schluessel(k.schluessel) });
  const r = await fetch('/api/push/abo', { method: 'POST', headers: HEADERS, credentials: 'same-origin', body: JSON.stringify({ abo: abo.toJSON() }) });
  if (!r.ok) return 'Anmelden für Benachrichtigungen hat nicht geklappt.';
  await fetch('/api/push/test', { method: 'POST', headers: HEADERS, credentials: 'same-origin' });
  localStorage.setItem('11plan-push', 'an');
  return '';
}

function pushKarte() {
  const zeigen = () => {
    const phone = document.querySelector('.phone');
    if (!phone || phone.querySelector('.push-karte')) return;
    if (localStorage.getItem('11plan-push') === 'an' && 'Notification' in window && Notification.permission === 'granted') return;
    if (localStorage.getItem('11plan-push') === 'nein') return;
    const k = document.createElement('div');
    k.className = 'pt push-karte';
    const ios = iosOhneStartbildschirm();
    k.innerHTML = `<b>🔔 Benachrichtigungen</b><span class="note">${ios ? 'Damit dich 11Plan an Dienste und Fahrgemeinschaften erinnern kann: unten auf „Teilen“ (Viereck mit Pfeil) › „Zum Home-Bildschirm“ tippen, 11Plan dort öffnen und hier einschalten.' : 'Bei neuen Diensten, Fahrgemeinschaften und Erinnerungen am Spieltag.'}</span>
      <div class="row">${ios ? '' : '<button class="btn small" data-k="an">Einschalten</button>'}<button class="btn ghost small" data-k="nein">Nicht jetzt</button></div><span class="note" data-k="info"></span>`;
    k.addEventListener('click', async (e) => {
      const was = (e.target as HTMLElement).getAttribute('data-k');
      if (was === 'nein') { localStorage.setItem('11plan-push', 'nein'); k.remove(); }
      if (was === 'an') { const f = await pushEinschalten().catch(() => 'Das hat nicht geklappt.'); if (f) k.querySelector<HTMLElement>('[data-k=info]')!.textContent = f; else k.innerHTML = '<b>🔔 Benachrichtigungen sind an.</b>'; }
    });
    const kopf = phone.querySelector('.ptabs');
    if (kopf) kopf.after(k); else phone.prepend(k);
  };
  zeigen();
  new MutationObserver(() => zeigen()).observe(document.body, { childList: true, subtree: true });
}

// =====================================================================================================
// Betreuer
// =====================================================================================================

const BETREUER_SEITEN = ['kalender', 'kader', 'spieler', 'training', 'einheit', 'uebung', 'spielersicht', 'spieltag', 'mitfahrten', 'dossiers'];
const VORSTAND_SEITEN = ['kalender', 'einheit', 'dossiers', 'kader', 'analytics', 'monatsbericht'];
/** Bedienelemente, die der Vorstand benutzen darf: nur Ansicht wechseln, blättern, filtern, herunterladen. */
const VS_ERLAUBT = [
  '[data-kz]', '[data-zurueck11]', '[data-suche11]', '.suche11', '[data-cal]', '[data-wk]', '[data-mon]', '#absbox', '#evbox', '[data-open]',
  '[data-atab]', '[data-comp]', '#anap', '[id^=cmp-]', '[data-anap]', '[data-cmp]', '[data-kzus]', '[data-ksort]', '#mb-monat', '#mb-von', '#mb-bis', '[data-mbpreset]', '[data-mbsicht]', '[data-mbcsv]', '[data-mbdruck]',
  '[data-anatab]', '[data-period]', '[data-zeitraum]', 'summary', '.dlg-hg button',
].join(',');
/** Reine Änderungsknöpfe: beim Vorstand ausgeblendet. */
const VS_WEG = [
  '[data-addev]', '[data-aufgneu]', '[data-dutynew]', '[data-suggest]', '[data-rvsave]', '[data-guestadd]', '[data-tzevloeschen]', 'label[data-imgdrop]',
  'input[type=file]', '[data-assign]', '.md-knopf', '.masken-diktat', '[data-pdfhoch]', '.kz-neu', '.ki-leiste', '.askbox', '[data-talk]',
  '[data-komtab]', '[data-flash]', '.att2 + .guests', '.guestform', '.attbtns', '.tz-loeschen', '.card:has([data-imgdrop])', '.nb-training',
  '.unitview aside', '.exdrop', '[data-pickfor]', '[data-exup]', '[data-exremove]', '[data-take]', '[data-useunit]', '[data-exadd]', '.side-pick',
  '.att2 ~ p.note', '.card:has(> .att2) > p.note',
].map((x) => `body.vorstandmodus ${x}`).join(',');

/** Nur bestimmte Seiten zeigen (Teammanager, Vorstand). */
function seitenBeschraenken(seiten: string[], start: string, klasse: string) {
  document.body.classList.add(klasse);
  (window as unknown as { BETREUER_SEITEN?: string[] }).BETREUER_SEITEN = seiten;
  const nav = seiten.map((s) => `:not([href="#${s}"])`).join('');
  const css = document.createElement('style');
  css.textContent = `body.${klasse} #nav a${nav} { display: none !important; } body.${klasse} #nav .navsep { display: none; }`;
  document.head.appendChild(css);
  const pruefen = () => { const h = location.hash.slice(1) || 'dashboard'; if (!seiten.includes(h)) location.hash = start; };
  window.addEventListener('hashchange', pruefen);
  pruefen();
}

/** Vorstand: nur lesen – Kalender, Training ansehen, Dossiers, Kader, Analytics mit Monatsbericht. */
export function vorstandAnpassen() {
  (window as unknown as { VORSTAND?: boolean }).VORSTAND = true;
  seitenBeschraenken(VORSTAND_SEITEN, 'kalender', 'vorstandmodus');
  const css = document.createElement('style');
  css.textContent = `${VS_WEG} { display: none !important; }
    body.vorstandmodus .cal-legend span:has(i[style*="--warn"]) { display: none !important; }
    body.vorstandmodus .autor-legende, body.vorstandmodus .autor-zeile, body.vorstandmodus [data-aktualisieren] { display: none !important; }
    .vs-vorschau { position: sticky; top: 0; z-index: 60; display: flex; flex-wrap: wrap; gap: 8px 14px; align-items: center; justify-content: center; padding: 8px 14px; background: var(--warn); color: #111; font-size: 14px; }
    .vs-vorschau a { color: #111; font-weight: 600; }
    body.vorstandmodus #main [data-vsgesperrt] { cursor: default !important; }
    body.vorstandmodus #main select[data-vsgesperrt], body.vorstandmodus #main textarea[data-vsgesperrt], body.vorstandmodus #main input[data-vsgesperrt] { opacity: 1; pointer-events: none; }
    body.vorstandmodus .ev[data-gopen], body.vorstandmodus [data-evopen] { cursor: default !important; box-shadow: none !important; }
    body.vorstandmodus .unitview { grid-template-columns: 1fr !important; }
    body.vorstandmodus .ev.gm a, body.vorstandmodus .ev.gm .open-link { display: none !important; }
    body.vorstandmodus .kader-inaktiv .ktab tr > :last-child { display: none; }
    body.vorstandmodus #main .plink, body.vorstandmodus #main a[href="#uebung"], body.vorstandmodus .crumb a { pointer-events: none; color: inherit; text-decoration: none; }`;
  document.head.appendChild(css);
  const imBereich = (el: Element) => !!el.closest('#main, .dlg-hg');
  const erlaubt = (el: Element) => el.matches(VS_ERLAUBT) || !!el.closest('[data-kz], summary');
  // Klicks auf alles, was etwas ändert, abfangen (vor den Seiten-Handlern)
  window.addEventListener('click', (e) => {
    const t = e.target as HTMLElement; if (!t.closest || !imBereich(t)) return;
    const a = t.closest('a[href^="#"]');
    if (a) { const ziel = a.getAttribute('href')!.slice(1).split('?')[0]; if ((ziel && !VORSTAND_SEITEN.includes(ziel)) || a.hasAttribute('data-spieler')) { e.preventDefault(); e.stopImmediatePropagation(); } return; }
    const el = t.closest('button, input, select, textarea, label, [data-evopen], [data-gopen], [data-spieler], [contenteditable]');
    if (!el || erlaubt(el)) return;
    if (el.tagName === 'LABEL') { const c = (el as HTMLLabelElement).control; if (c && erlaubt(c)) return; }
    e.preventDefault(); e.stopImmediatePropagation();
  }, true);
  for (const typ of ['input', 'change', 'keydown', 'dragstart', 'drop', 'paste']) window.addEventListener(typ, (e) => {
    const t = e.target as HTMLElement; if (!t.closest || !imBereich(t) || erlaubt(t)) return;
    if (typ === 'keydown' && !t.matches('input, textarea, [contenteditable]')) return;
    e.preventDefault(); e.stopImmediatePropagation();
  }, true);
  // Eingabefelder sichtbar lassen (zeigen ja den Stand), aber sperren
  const sperren = () => document.querySelectorAll<HTMLElement>('#main input, #main select, #main textarea, #main [contenteditable=true]').forEach((el) => {
    if (erlaubt(el) || el.dataset.vsgesperrt) return;
    el.dataset.vsgesperrt = '1'; el.setAttribute('tabindex', '-1');
    if (el.matches('input, textarea')) (el as HTMLInputElement).readOnly = true;
    if (el.isContentEditable) el.setAttribute('contenteditable', 'false');
  });
  new MutationObserver(sperren).observe(document.getElementById('main') ?? document.body, { childList: true, subtree: true });
  vorschauLeiste('der Vorstand');
  void monatsberichteLaden();
  const r = (window as unknown as { render?: () => void }).render; if (typeof r === 'function') r();
}

/** Gelbe Leiste oben, wenn ein Trainer die Ansicht einer anderen Rolle ansieht. */
function vorschauLeiste(wer: string) {
  if (!rolle.vorschau) return;
  const css = document.createElement('style');
  css.textContent = `.vs-vorschau { position: sticky; top: 0; z-index: 60; display: flex; flex-wrap: wrap; gap: 8px 14px; align-items: center; justify-content: center; padding: 8px 14px; background: var(--warn); color: #111; font-size: 14px; }
    .vs-vorschau a { color: #111; font-weight: 600; }`;
  document.head.appendChild(css);
  const leiste = document.createElement('div'); leiste.className = 'vs-vorschau'; leiste.setAttribute('role', 'status');
  leiste.innerHTML = `<span><b>Vorschau:</b> So sieht ${wer} die App. Es wird nichts gespeichert und nichts verschickt.</span><a href="/teamzentrale#einstellungen">Vorschau beenden</a>`;
  document.body.prepend(leiste);
}

export function betreuerAnpassen() {
  seitenBeschraenken(BETREUER_SEITEN, 'kalender', 'betreuermodus');
  vorschauLeiste('der Teammanager');
  // App-Nutzung sieht nur das Trainerteam
  (window as unknown as { TEAMMANAGER?: boolean }).TEAMMANAGER = true;
  if (state().kTab === 'nutzung') state().kTab = 'liste';
  new MutationObserver(() => { nachrichtKarte(); }).observe(document.getElementById('main') ?? document.body, { childList: true });
  const css = document.createElement('style');
  css.textContent = `
    body.betreuermodus [data-zg], body.betreuermodus [data-zgsperren] { display: none !important; }
    /* Gespräche und Einstellungen sind nur fürs Trainerteam */
    body.betreuermodus [data-komtab="gespraeche"], body.betreuermodus a[href="#einstellungen"] { display: none !important; }
    body.betreuermodus .cal-legend span:has(i[style*="--warn"]) { display: none !important; }
    /* Spieltag: nur die Spiele und die Mitfahrten, keine Spielvorbereitung */
    body.betreuermodus .gd .steps, body.betreuermodus .gd a[href="#spiel-vorbereitung"], body.betreuermodus .gd a[href="#spiel-aufstellung"],
    body.betreuermodus .gd a[href="#spiel-nachbereitung"], body.betreuermodus .gd .gd-state .pill.warn, body.betreuermodus .gd .gd-state .okpill { display: none !important; }
    /* Training nur ansehen */
    body.betreuermodus [data-assign], body.betreuermodus [data-exremove], body.betreuermodus [data-exup], body.betreuermodus .exdrop,
    body.betreuermodus [data-pickfor], body.betreuermodus [data-suggest], body.betreuermodus [data-take], body.betreuermodus [data-useunit],
    body.betreuermodus [data-exadd], body.betreuermodus a[href="#uebung-neu"], body.betreuermodus a[href="#einheit-neu"],
    body.betreuermodus [data-exedit], body.betreuermodus .nb-training, body.betreuermodus .tr-focus, body.betreuermodus .ki-leiste,
    body.betreuermodus .side-pick, body.betreuermodus .unitview aside, body.betreuermodus [data-trainadd] { display: none !important; }
    body.betreuermodus .unitview { grid-template-columns: 1fr !important; }
  `;
  document.head.appendChild(css);
  const r = (window as unknown as { render?: () => void }).render; if (typeof r === 'function') r();
}

/** Teammanager: Nachricht an Spieler (in der Spieler-App und per Push), oben in der Kaderliste. */
function nachrichtKarte() {
  const main = document.getElementById('main');
  if (!main || location.hash !== '#kader' || (state().kTab ?? 'liste') !== 'liste' || main.querySelector('.tm-nachricht')) return;
  const kopf = main.querySelector('.head'); if (!kopf) return;
  const ps = aktiveSpieler();
  const k = document.createElement('details'); k.className = 'card tm-nachricht';
  k.innerHTML = `<summary><b>✉️ Nachricht an Spieler</b> <span class="note">· erscheint in der Spieler-App und als Push</span></summary>
    <div class="grid" style="gap:8px;margin-top:10px">
      <div class="row" style="gap:12px"><label class="row"><input type="radio" name="tm-an" value="alle" checked> Alle (${ps.length})</label><label class="row"><input type="radio" name="tm-an" value="auswahl"> Auswahl</label></div>
      <div class="tm-auswahl" hidden>${ps.map((p) => `<label class="row note"><input type="checkbox" value="${esc(p.id)}"> ${esc(p.name)}</label>`).join('')}</div>
      <textarea class="f" rows="3" placeholder="z. B. Denkt bitte an die Zusage für Sonntag." aria-label="Nachricht"></textarea>
      <div class="row"><button class="btn small" data-tmsenden="1">Senden</button></div></div>`;
  kopf.after(k);
  k.addEventListener('change', () => { (k.querySelector('.tm-auswahl') as HTMLElement).hidden = k.querySelector<HTMLInputElement>('input[name=tm-an]:checked')?.value !== 'auswahl'; });
  k.addEventListener('click', async (e) => {
    if (!(e.target as HTMLElement).closest('[data-tmsenden]')) return;
    const text = k.querySelector('textarea')!.value.trim();
    if (!text) { hinweis('Bitte eine Nachricht schreiben.'); return; }
    const alle = k.querySelector<HTMLInputElement>('input[name=tm-an]:checked')?.value === 'alle';
    const an = alle ? ps.map((p) => p.id) : [...k.querySelectorAll<HTMLInputElement>('.tm-auswahl input:checked')].map((x) => x.value);
    if (!an.length) { hinweis('Bitte mindestens einen Spieler wählen.'); return; }
    if (rolle.vorschau) { hinweis('Vorschau: Hier würde die Nachricht jetzt verschickt. In der Vorschau geht nichts raus.'); return; }
    if (!(await frage(`Nachricht an ${alle ? 'alle' : an.length} Spieler senden?`, { ja: 'Senden' }))) return;
    mitteilen(an, text, 'Nachricht vom Teammanager');
    k.querySelector('textarea')!.value = ''; k.open = false; neuZeichnen();
    hinweis(`Nachricht an ${an.length} Spieler geschickt.`);
  });
}

// =====================================================================================================
// Monatsberichte (Trainer geben frei, Vorstand liest)
// =====================================================================================================

async function monatsberichteLaden() {
  const r = await fetch('/api/monatsberichte', { credentials: 'same-origin' });
  if (!r.ok) return;
  (window as unknown as { MONATSBERICHTE?: unknown }).MONATSBERICHTE = (await r.json() as { berichte: unknown }).berichte;
  neuZeichnen();
}
const monatText = (m: string) => new Date(`${m}-15T12:00:00`).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });
document.addEventListener('click', (e) => {
  const t = (e.target as HTMLElement).closest<HTMLElement>('[data-mbfrei],[data-mbweg]'); if (!t) return;
  e.preventDefault();
  void (async () => {
    if (t.dataset.mbfrei) {
      const m = t.dataset.mbfrei;
      const f = (window as unknown as { monatsBericht?: (m: string) => Obj }).monatsBericht; if (typeof f !== 'function') return;
      const bericht = f(m);
      const hw = (bericht.hinweise as string[] | undefined)?.length ?? 0;
      if (!(await frage(`Monatsbericht ${monatText(m)} freigeben?\n\nIch bestätige: Die Daten für ${monatText(m)} sind vollständig und korrekt erfasst (Anwesenheit, Absagen, Spielberichte).${hw ? `\n\nAchtung: Es gibt noch ${hw} Hinweis${hw > 1 ? 'e' : ''} zur Datenlage.` : ''}\n\nDer Vorstand sieht den Bericht dann und bekommt eine Benachrichtigung.`, { ja: 'Bestätigen und freigeben' }))) return;
      const r = await fetch(`/api/monatsberichte/${m}`, { method: 'PUT', headers: HEADERS, credentials: 'same-origin', body: JSON.stringify({ bericht }) });
      const b = await r.json().catch(() => ({})) as { vorstand?: number; gepusht?: number; fehler?: string };
      if (!r.ok) { hinweis(b.fehler || 'Freigeben hat nicht geklappt.'); return; }
      hinweis(b.vorstand ? `Freigegeben. Der Vorstand wurde benachrichtigt${b.gepusht ? '' : ' (sobald er Benachrichtigungen eingeschaltet hat, kommt auch ein Push)'}.` : 'Freigegeben. Noch hat niemand die Rolle Vorstand – lade ihn unter Einstellungen › Team & Zugänge ein.');
    } else {
      if (!(await frage(`Freigabe für ${monatText(t.dataset.mbweg!)} zurücknehmen? Der Vorstand sieht den Bericht dann nicht mehr.`, { ja: 'Zurücknehmen', gefahr: true }))) return;
      await fetch(`/api/monatsberichte/${t.dataset.mbweg}`, { method: 'DELETE', headers: HEADERS, credentials: 'same-origin' });
      hinweis('Freigabe zurückgenommen.');
    }
    await monatsberichteLaden();
  })();
});

// =====================================================================================================
// Trainer: Spieler-Zugänge (persönliche Links) im Kader
// =====================================================================================================

const neueLinks = new Map<string, string>();
interface Nutzung { pid: string; name: string; seit: number | null; geoeffnet: number | null; angemeldet: boolean; zuletzt: number | null; tage: string[]; push: number; installiert: boolean }
let zugaenge: Record<string, Nutzung> = {};
const TAG = 86400000;

/** Wer welches Spieltagsdossier geöffnet hat (für den Kasten in der Spielvorbereitung). */
async function dossierLeserLaden() {
  const [r, q] = await Promise.all([fetch('/api/dossier-gelesen', { credentials: 'same-origin' }), fetch('/api/dossier-pdf', { credentials: 'same-origin' })]);
  if (q.ok) (window as unknown as { DOSSIER_PDFS?: unknown }).DOSSIER_PDFS = (await q.json() as { pdfs: unknown }).pdfs;
  if (!r.ok) return;
  (window as unknown as { DOSSIER_GELESEN?: unknown }).DOSSIER_GELESEN = (await r.json() as { gelesen: unknown }).gelesen;
}
/** Fenster mit änderbarem Text; Ergebnis null = abgebrochen. */
function erinnernFragen(anzahl: number, vorschlag: string): Promise<string | null> {
  return new Promise((fertig) => {
    const bg = document.createElement('div'); bg.className = 'tz-dialog-bg';
    bg.innerHTML = `<div class="tz-dialog card" role="dialog" aria-modal="true" aria-labelledby="tze-t"><h3 id="tze-t">${anzahl} ${anzahl === 1 ? 'Spieler' : 'Spieler'} ans Dossier erinnern?</h3>
      <p class="sub">Nur die verfügbaren Spieler, die das Dossier noch nicht geöffnet haben. Sie bekommen die Nachricht in der Spieler-App und, wenn eingeschaltet, als Push.</p>
      <textarea class="f" rows="3" aria-label="Nachricht">${esc(vorschlag)}</textarea>
      <div class="tz-dialog-k"><button class="btn ghost" data-w="nein">Abbrechen</button><button class="btn" data-w="ja">Erinnern</button></div></div>`;
    const zu = (w: string | null) => { bg.remove(); document.removeEventListener('keydown', taste); fertig(w); };
    const taste = (e: KeyboardEvent) => { if (e.key === 'Escape') zu(null); };
    document.addEventListener('keydown', taste);
    bg.addEventListener('click', (e) => { const w = (e.target as HTMLElement).closest<HTMLElement>('[data-w]')?.dataset.w; if (e.target === bg || w === 'nein') zu(null); else if (w === 'ja') zu(bg.querySelector('textarea')!.value.trim() || null); });
    document.body.appendChild(bg); bg.querySelector('textarea')!.focus();
  });
}
document.addEventListener('click', (e) => {
  const t = (e.target as HTMLElement).closest<HTMLElement>('[data-dossiererinnern]'); if (!t) return;
  e.preventDefault();
  const an = (t.dataset.an || '').split(',').filter(Boolean);
  void erinnernFragen(an.length, t.dataset.text || '')
    .then((text) => { if (!text) return; mitteilen(an, text, 'Erinnerung Spieltagsdossier'); neuZeichnen(); hinweis(`Erinnerung an ${an.length} Spieler geschickt.`); });
});

async function zugaengeLaden() {
  const r = await fetch('/api/spieler/links', { credentials: 'same-origin' });
  if (!r.ok) return;
  const b = await r.json() as { zugaenge: Nutzung[] };
  zugaenge = Object.fromEntries(b.zugaenge.map((z) => [z.pid, z]));
  // Für „Offene Aufgaben“: Link seit mindestens 3 Tagen da, aber nie geöffnet
  const jetzt = Date.now();
  (window as unknown as { APP_NUTZUNG?: unknown }).APP_NUTZUNG = {
    push: Object.fromEntries(b.zugaenge.filter((z) => z.push).map((z) => [z.pid, true])),
    nichtGeoeffnet: aktiveSpieler().filter((p) => { const z = zugaenge[p.id]; return z?.seit && !z.geoeffnet && !z.angemeldet && jetzt - z.seit >= 3 * TAG; }).map((p) => p.name),
  };
}

type Spieler = { id: string; name: string; pos: string; nr?: string };
function aktiveSpieler(): Spieler[] {
  const players = (global('players') ?? []) as Spieler[];
  const aktiv = global('spielerAktiv') as ((p: Spieler) => boolean) | undefined;
  return players.filter((p) => (typeof aktiv === 'function' ? aktiv(p) : true));
}

const datumKurz = (ms: number) => new Date(ms).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: '2-digit' });
function wannText(ms: number | null) {
  if (!ms) return '–';
  const h = new Date(); h.setHours(0, 0, 0, 0);
  const tage = Math.floor((h.getTime() - new Date(ms).setHours(0, 0, 0, 0)) / TAG);
  const uhr = new Date(ms).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  return tage <= 0 ? `heute, ${uhr}` : tage === 1 ? `gestern, ${uhr}` : tage < 7 ? `vor ${tage} Tagen` : datumKurz(ms);
}
/** Ampel: grün aktiv ≤ 7 Tage, gelb 8–21 Tage, rot nie geöffnet oder länger weg, grau kein Link. */
function ampel(z: Nutzung | undefined): ['gruen' | 'gelb' | 'rot' | 'grau', string] {
  if (!z || !z.seit) return ['grau', 'noch kein Link'];
  if (!z.geoeffnet && !z.angemeldet && !z.zuletzt) return ['rot', 'Link noch nicht geöffnet'];
  if (!z.zuletzt) return ['gruen', 'angemeldet (vor Beginn der Messung)'];
  const tage = (Date.now() - z.zuletzt) / TAG;
  return tage <= 7 ? ['gruen', 'aktiv'] : tage <= 21 ? ['gelb', `seit ${Math.floor(tage)} Tagen nicht da`] : ['rot', `seit ${Math.floor(tage)} Tagen nicht da`];
}
/** 28 Kästchen, rechts heute. */
function tagePunkte(z: Nutzung | undefined) {
  const set = new Set(z?.tage ?? []), out: string[] = [];
  for (let i = 27; i >= 0; i--) {
    const d = new Date(Date.now() - i * TAG), iso = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(d);
    out.push(`<i class="${set.has(iso) ? 'an' : ''}" title="${d.toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' })}${set.has(iso) ? ': aktiv' : ''}"></i>`);
  }
  return `<span class="nz-tage" aria-label="an ${set.size} von 28 Tagen aktiv">${out.join('')}</span>`;
}
function linkFeld(p: Spieler) {
  const l = neueLinks.get(p.id); if (!l) return '';
  const text = `Hallo ${p.name.split(' ')[0]}, hier ist dein persönlicher Zugang zu 11Plan (Termine, Zu- und Absagen, Dienste, Fahrgemeinschaften): ${l}\nAm besten öffnen und auf dem Handy „Zum Home-Bildschirm“ hinzufügen. Bitte nicht weitergeben.`;
  return `<span class="zg-link"><input type="text" readonly value="${esc(l)}" aria-label="Link für ${esc(p.name)}"><a class="btn small" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(text)}">Per WhatsApp</a></span>`;
}
const linkKnoepfe = (p: Spieler, z: Nutzung | undefined) => `<span class="row" style="gap:6px;flex-wrap:nowrap"><button type="button" class="btn ghost small" data-zg="${esc(p.id)}" data-zgname="${esc(p.name)}">${z?.seit ? 'Neuer Link' : 'Link erzeugen'}</button>${z?.seit ? `<button type="button" class="ib" data-zgsperren="${esc(p.id)}" title="Zugang sperren" aria-label="Zugang sperren">✕</button>` : ''}</span>`;

function nutzungListe(): string {
  const ps = aktiveSpieler(), Z = ps.map((p) => ({ p, z: zugaenge[p.id], a: ampel(zugaenge[p.id]) }));
  const mitLink = Z.filter((x) => x.z?.seit).length, angemeldet = Z.filter((x) => x.z && (x.z.geoeffnet || x.z.angemeldet || x.z.zuletzt)).length;
  const woche = Z.filter((x) => x.z?.zuletzt && Date.now() - x.z.zuletzt <= 7 * TAG).length, nie = Z.filter((x) => x.a[0] === 'rot' && !x.z?.geoeffnet && !x.z?.zuletzt).length;
  const ord = { rot: 0, gelb: 1, grau: 2, gruen: 3 } as const;
  Z.sort((a, b) => ord[a.a[0]] - ord[b.a[0]] || a.p.name.localeCompare(b.p.name));
  const kachel = (v: number | string, l: string, cls = '') => `<div class="tile ${cls}"><span class="note">${l}</span><div class="v num">${v}</div></div>`;
  return `<div class="tiles nz-kacheln">${kachel(`${angemeldet} / ${ps.length}`, 'angemeldet')}${kachel(woche, 'aktiv in den letzten 7 Tagen')}${kachel(nie, 'Link noch nicht geöffnet', nie ? 'warn' : '')}${kachel(ps.length - mitLink, 'noch kein Link')}${kachel(Z.filter((x) => x.z?.push).length, 'mit Benachrichtigungen')}</div>
    <div class="card"><p class="sub" style="margin-top:0">Jeder Spieler bekommt einen persönlichen Link ohne Passwort, z. B. per WhatsApp. „Neuer Link“ macht den alten ungültig (z. B. bei neuem Handy oder wenn ein Link weitergegeben wurde). Gemessen wird nur, ob und wann jemand die App nutzt, nicht was er sich anschaut. Nur das Trainerteam sieht das.</p>
    <div class="scroll"><table class="nz-tab"><thead><tr><th>Spieler</th><th>Status</th><th>Link erzeugt</th><th>Erstmals geöffnet</th><th>Zuletzt aktiv</th><th>Aktive Tage (4 Wochen)</th><th title="Benachrichtigungen">🔔</th><th title="Als App auf dem Handy installiert">📱</th><th></th></tr></thead><tbody>
    ${Z.map(({ p, z, a }) => `<tr class="nz-zeile ${a[0]}"><td><a href="#spieler" data-spieler="${esc(p.id)}"><b>${esc(p.name)}</b></a>${linkFeld(p)}</td><td><span class="nz-ampel ${a[0]}"></span>${esc(a[1])}</td>
      <td class="num">${z?.seit ? datumKurz(z.seit) : '–'}</td><td class="num">${z?.geoeffnet ? wannText(z.geoeffnet) : z?.angemeldet ? 'vor Messbeginn' : '–'}</td><td class="num">${wannText(z?.zuletzt ?? null)}</td>
      <td>${z?.seit || z?.tage.length ? `${tagePunkte(z)} <span class="note">${z?.tage.length ?? 0}</span>` : '–'}</td><td>${z?.push ? '✓' : ''}</td><td>${z?.installiert ? '✓' : ''}</td><td>${linkKnoepfe(p, z)}</td></tr>`).join('')}
    </tbody></table></div></div>`;
}
function nutzungProfil(pid: string): string {
  const p = aktiveSpieler().find((x) => x.id === pid) ?? ((global('players') ?? []) as Spieler[]).find((x) => x.id === pid);
  if (!p) return '';
  const z = zugaenge[pid], a = ampel(z);
  return `<div class="card nz-profil"><div class="row between"><h3 style="margin:0">App-Nutzung</h3><span class="note">nur für das Trainerteam sichtbar</span></div>
    <div class="nz-profil-zeile"><span><span class="nz-ampel ${a[0]}"></span><b>${esc(a[1])}</b></span>
      <span class="note">Link erzeugt: ${z?.seit ? datumKurz(z.seit) : '–'} · erstmals geöffnet: ${z?.geoeffnet ? wannText(z.geoeffnet) : z?.angemeldet ? 'vor Messbeginn' : '–'} · zuletzt aktiv: ${wannText(z?.zuletzt ?? null)} · Benachrichtigungen ${z?.push ? 'an' : 'aus'} · App ${z?.installiert ? 'installiert' : 'nicht installiert'}</span></div>
    <div class="nz-profil-zeile"><span class="note">Aktive Tage in den letzten 4 Wochen: <b>${z?.tage.length ?? 0}</b></span>${tagePunkte(z)}</div>
    ${dossierZeile(pid)}
    <div class="nz-profil-zeile">${linkKnoepfe(p, z)}${linkFeld(p)}<a class="note" href="#kader" data-kz="kTab:nutzung">Alle Spieler ansehen ›</a></div></div>`;
}

function dossierZeile(pid: string) {
  const f = (window as unknown as { dossierBilanz?: (pid: string) => { von: number; auf: number } }).dossierBilanz;
  if (typeof f !== 'function' || !(window as unknown as { DOSSIER_GELESEN?: unknown }).DOSSIER_GELESEN) return '';
  const { von, auf } = f(pid);
  return `<div class="nz-profil-zeile"><span class="note">Spieltagsdossiers geöffnet: <b>${auf} von ${von}</b> (freigegebene Spiele, bei denen er verfügbar war)</span></div>`;
}

async function linkKlick(t: HTMLElement) {
  if (t.dataset.zg) {
    if (zugaenge[t.dataset.zg]?.seit && !(await frage('Neuen Link erzeugen? Der bisherige Link gilt dann nicht mehr, der Spieler muss den neuen öffnen.', { ja: 'Neuer Link' }))) return;
    const r = await fetch('/api/spieler/links', { method: 'POST', headers: HEADERS, credentials: 'same-origin', body: JSON.stringify({ pid: t.dataset.zg, name: t.dataset.zgname }) });
    const b = await r.json() as { link?: string; fehler?: string };
    if (!b.link) { hinweis(b.fehler || 'Link konnte nicht erzeugt werden.'); return; }
    neueLinks.set(t.dataset.zg, b.link);
    if (navigator.clipboard) void navigator.clipboard.writeText(b.link).then(() => hinweis('Link kopiert. Jetzt z. B. per WhatsApp schicken.')).catch(() => {});
  } else if (t.dataset.zgsperren) {
    if (!(await frage('Zugang sperren? Der Spieler kommt mit seinem Link nicht mehr hinein.', { ja: 'Sperren', gefahr: true }))) return;
    await fetch(`/api/spieler/links/${encodeURIComponent(t.dataset.zgsperren)}`, { method: 'DELETE', headers: HEADERS, credentials: 'same-origin' });
    neueLinks.delete(t.dataset.zgsperren);
  }
  await zugaengeLaden();
  document.querySelectorAll('[data-nutzung11]').forEach((el) => { (el as HTMLElement).dataset.html = ''; });
  zugaengeKarte();
}
document.addEventListener('click', (e) => {
  const t = (e.target as HTMLElement).closest<HTMLElement>('[data-nutzung11] [data-zg], [data-nutzung11] [data-zgsperren]'); if (!t) return;
  e.preventDefault(); void linkKlick(t);
});

/** Füllt den Reiter „App-Nutzung“ und die Karte im Spielerprofil. */
function zugaengeKarte() {
  const main = document.getElementById('main'); if (!main) return;
  const liste = main.querySelector<HTMLElement>('[data-nutzung11="liste"]');
  if (liste) { const h = nutzungListe(); if (liste.dataset.html !== h) { liste.dataset.html = h; liste.innerHTML = h; } }
  if (location.hash === '#spieler') {
    const pid = String(state().spieler || ((global('players') ?? []) as Spieler[])[0]?.id || '');
    let box = main.querySelector<HTMLElement>('[data-nutzung11]:not([data-nutzung11="liste"])');
    if (!box || box.dataset.nutzung11 !== pid) {
      box?.remove();
      const kopf = main.querySelector('.head'); if (!kopf) return;
      box = document.createElement('div'); box.dataset.nutzung11 = pid; kopf.after(box);
    }
    const h = nutzungProfil(pid); if (box.dataset.html !== h) { box.dataset.html = h; box.innerHTML = h; }
  }
}

// =====================================================================================================
// Trainer: Team & Zugänge (Trainer und Betreuer verwalten, offene Einladungen)
// =====================================================================================================

interface Konto { id: number; name: string; email: string; role: string; seit: string; angemeldet: number; push: number; ki?: number }
interface Einladung { id: number; role: string; bis: number; von: string | null }
let team: { ich: number; nutzer: Konto[]; einladungen: Einladung[]; kiBereit?: boolean } | null = null;
let neueEinladung = '';
const istTrainerRolle = (r: string) => r === 'trainer' || r === 'co-trainer';
/** Anzeige-Namen der Rollen (intern heißt der Teammanager weiter „betreuer“). */
export const ROLLEN_NAME: Record<string, string> = { trainer: 'Trainer', 'co-trainer': 'Trainer', betreuer: 'Teammanager', vorstand: 'Vorstand', spieler: 'Spieler' };
const ROLLEN_KURZ: Record<string, string> = { trainer: 'TR', 'co-trainer': 'TR', betreuer: 'TM', vorstand: 'VS' };
const rolleWahl = (id: number, r: string, name: string) => `<select class="f" data-tzrolle="${id}" aria-label="Rolle von ${esc(name)}">${[['trainer', 'Trainer'], ['betreuer', 'Teammanager'], ['vorstand', 'Vorstand']].map(([k, l]) => `<option value="${k}"${(istTrainerRolle(r) ? 'trainer' : r) === k ? ' selected' : ''}>${l}</option>`).join('')}</select>`;
const ROLLEN_TEXT: Record<string, string> = { trainer: 'Trainer und sieht dann alles', betreuer: 'Teammanager und sieht dann keine Noten, Gespräche und Spielvorbereitung', vorstand: 'Vorstand und sieht dann nur Analytics, Dossiers und freigegebene Monatsberichte (nur lesen)' };

async function teamLaden() {
  const r = await fetch('/api/team/verwaltung', { credentials: 'same-origin' });
  team = r.ok ? await r.json() : null;
}

async function teamAnfrage(url: string, method: string, body?: Obj): Promise<boolean> {
  const r = await fetch(url, { method, headers: HEADERS, credentials: 'same-origin', body: body ? JSON.stringify(body) : undefined });
  if (r.ok) return true;
  const b = await r.json().catch(() => ({})) as { fehler?: string };
  hinweis(b.fehler || 'Das hat nicht geklappt.');
  return false;
}

const teamSeite = () => location.hash === '#einstellungen' && (state().setTab ?? 'training') === 'team';
function teamKarte() {
  if (!teamSeite() || !team) return;
  const main = document.getElementById('main');
  if (!main || main.querySelector('.teamzugaenge')) return;
  const karte = document.createElement('details');
  karte.className = 'card teamzugaenge';
  karte.id = 'team-zugaenge';
  karte.open = true;
  const t = team, trainer = t.nutzer.filter((n) => istTrainerRolle(n.role)), betreuer = t.nutzer.filter((n) => n.role === 'betreuer'), vorstand = t.nutzer.filter((n) => n.role === 'vorstand');
  const zeile = (n: Konto) => {
    const ich = n.id === t.ich, tr = istTrainerRolle(n.role);
    return `<div class="zg tz-konto"><span class="posb">${ROLLEN_KURZ[n.role] ?? 'TM'}</span><span><b>${esc(n.name)}</b>${ich ? ' <span class="pill">du</span>' : ''}<span class="note"> · ${esc(n.email)} · ${n.angemeldet ? 'angemeldet' : 'nicht angemeldet'}${n.push ? ' · 🔔' : ''}</span></span>
      <span class="row" style="gap:6px;flex-wrap:nowrap">${tr && t.kiBereit ? `<label class="note tz-ki" title="Zugang zum KI-Bereich „11Plan KI“"><input type="checkbox" data-tzki="${n.id}" ${n.ki ? 'checked' : ''}> 11Plan KI</label>` : ''}${ich ? '<span class="note">eigenes Konto</span>' : `${rolleWahl(n.id, n.role, n.name)}<button class="ib" data-tzweg="${n.id}" data-tzname="${esc(n.name)}" title="Zugang entfernen" aria-label="Zugang von ${esc(n.name)} entfernen">✕</button>`}</span></div>`;
  };
  karte.innerHTML = `<summary><b>Team &amp; Zugänge</b> <span class="note">· ${trainer.length} Trainer · ${betreuer.length} Teammanager${vorstand.length ? ` · ${vorstand.length} Vorstand` : ''}${t.einladungen.length ? ` · ${t.einladungen.length} offene Einladung${t.einladungen.length > 1 ? 'en' : ''}` : ''}</span></summary>
    <p class="sub"><b>Trainer</b> sehen und bearbeiten alles. <b>Teammanager</b> organisieren: Kalender, Dienste, Fahrgemeinschaften, Anwesenheit, Kader, Nachrichten an Spieler und Dossiers, Training nur ansehen – keine Noten, Gespräche, Bewertungen, App-Nutzung oder Spielvorbereitung. <b>Vorstand</b> sieht nur, ändert nichts: Analytics (ohne Noten und Gespräche), Dossiers und die Monatsberichte, die ihr freigebt. Eine geänderte Rolle gilt beim nächsten Öffnen der Seite. Spieler bekommen ihren persönlichen Link im Kader bei „Spieler-Zugänge“.${t.kiBereit ? ' Mit dem Haken <b>11Plan KI</b> schaltest du einzelnen Trainern den KI-Bereich frei: Auswertungen aus euren Daten (auch Gespräche und Verletzungen), Änderungen in großen Mengen und Nachrichten an Spieler – geändert oder verschickt wird immer erst nach Bestätigung.' : ''}</p>
    <div class="zg-liste">${[...trainer, ...betreuer, ...vorstand].map(zeile).join('')}</div>
    <div class="row" style="gap:6px;margin-top:10px"><button class="btn small ghost" data-tzneu="trainer">+ Trainer einladen</button><button class="btn small ghost" data-tzneu="betreuer">+ Teammanager einladen</button><button class="btn small ghost" data-tzneu="vorstand">+ Vorstand einladen</button><a class="btn small ghost" href="/teamzentrale?vorschau=teammanager#kalender" target="_blank" rel="noopener" title="Öffnet die App so, wie der Teammanager sie sieht. Es wird nichts gespeichert.">👁 Teammanager-Ansicht ansehen</a><a class="btn small ghost" href="/teamzentrale?vorschau=vorstand#kalender" target="_blank" rel="noopener" title="Öffnet die App so, wie der Vorstand sie sieht. Es wird nichts gespeichert.">👁 Vorstandsansicht ansehen</a></div>
    ${neueEinladung ? `<div class="zg-link"><input type="text" readonly value="${esc(neueEinladung)}" aria-label="Einladungslink"><a class="btn small" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent('Hier ist deine Einladung zu 11Plan (7 Tage und nur einmal gültig): ' + neueEinladung)}">Per WhatsApp</a></div><p class="note">Link kopiert. Er gilt 7 Tage und nur einmal.</p>` : ''}
    ${t.einladungen.length ? `<p class="note" style="margin-top:10px"><b>Offene Einladungen</b></p>${t.einladungen.map((e) => `<div class="zg"><span class="posb">${ROLLEN_KURZ[e.role] ?? 'TM'}</span><span>${ROLLEN_NAME[e.role] ?? e.role}<span class="note"> · gültig bis ${new Date(e.bis).toLocaleDateString('de-DE')}${e.von ? ` · von ${esc(e.von)}` : ''}</span></span><button class="btn ghost small" data-tzinvweg="${e.id}">Zurückziehen</button></div>`).join('')}` : ''}`;
  // In Einstellungen › Mannschaft, Rollen und Rechte: oben vor den übrigen Karten des Reiters
  const rechte = [...main.querySelectorAll('.card')].find((c) => c.querySelector('h3')?.textContent?.trim() === 'Rollen und Rechte');
  if (rechte) rechte.before(karte); else main.append(karte);
  const neu = async () => { await teamLaden(); karte.remove(); teamKarte(); };
  karte.addEventListener('change', async (e) => {
    const ki = (e.target as HTMLElement).closest<HTMLInputElement>('[data-tzki]');
    if (ki) {
      if (await teamAnfrage(`/api/team/${ki.dataset.tzki}/ki`, 'PUT', { frei: ki.checked })) {
        hinweis(ki.checked ? '11Plan KI freigeschaltet.' : '11Plan KI gesperrt.');
        if (Number(ki.dataset.tzki) === t.ich) void fragenPruefen();
      }
      await neu(); return;
    }
    const sel = (e.target as HTMLElement).closest<HTMLSelectElement>('[data-tzrolle]'); if (!sel) return;
    const n = t.nutzer.find((x) => x.id === Number(sel.dataset.tzrolle));
    if (!(await frage(`${n?.name ?? 'Diese Person'} wird ${ROLLEN_TEXT[sel.value] ?? sel.value}. Fortfahren?`, { ja: 'Rolle ändern' }))) { sel.value = istTrainerRolle(n?.role ?? '') ? 'trainer' : n?.role ?? 'betreuer'; return; }
    if (await teamAnfrage(`/api/team/${sel.dataset.tzrolle}`, 'PATCH', { rolle: sel.value })) hinweis('Rolle geändert.');
    await neu();
  });
  karte.addEventListener('click', async (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-tzweg],[data-tzneu],[data-tzinvweg]'); if (!b) return;
    if (b.dataset.tzweg) {
      if (!(await frage(`Zugang von ${b.dataset.tzname} entfernen? Die Person wird sofort abgemeldet und kommt nicht mehr hinein. Ihre Einträge in Training, Kalender usw. bleiben erhalten.`, { ja: 'Entfernen', gefahr: true }))) return;
      if (await teamAnfrage(`/api/team/${b.dataset.tzweg}`, 'DELETE')) hinweis('Zugang entfernt.');
    } else if (b.dataset.tzneu) {
      const r = await fetch('/api/einladungen', { method: 'POST', headers: HEADERS, credentials: 'same-origin', body: JSON.stringify({ rolle: b.dataset.tzneu }) });
      const d = await r.json() as { link?: string; fehler?: string };
      if (!d.link) { hinweis(d.fehler || 'Einladung konnte nicht erzeugt werden.'); return; }
      neueEinladung = d.link;
      if (navigator.clipboard) void navigator.clipboard.writeText(d.link).catch(() => {});
    } else if (b.dataset.tzinvweg) {
      if (!(await frage('Einladung zurückziehen? Der Link funktioniert dann nicht mehr.', { ja: 'Zurückziehen', gefahr: true }))) return;
      await teamAnfrage(`/api/einladungen/offen/${b.dataset.tzinvweg}`, 'DELETE');
    }
    await neu();
  });
}

export async function trainerZugaenge() {
  const css = document.createElement('style');
  css.textContent = `
    .zg-link { display: flex; gap: 6px; margin-top: 4px; } .zg-link input { flex: 1; font-size: 12px; min-width: 160px; }
    .nz-kacheln { margin-bottom: 14px; } .nz-kacheln .tile.warn .v { color: var(--game); }
    .nz-tab td { vertical-align: middle; } .nz-tab td:first-child { min-width: 170px; }
    .nz-ampel { display: inline-block; width: 10px; height: 10px; border-radius: 50%; margin-right: 7px; vertical-align: 0; background: var(--line); }
    .nz-ampel.gruen { background: #2e9d5b; } .nz-ampel.gelb { background: #e0a526; } .nz-ampel.rot { background: var(--game); }
    .nz-tage { display: inline-grid; grid-template-columns: repeat(28, 7px); gap: 2px; vertical-align: middle; }
    .nz-tage i { width: 7px; height: 12px; border-radius: 2px; background: var(--line); } .nz-tage i.an { background: var(--accent); }
    .nz-profil { display: grid; gap: 10px; margin-bottom: 14px; } .nz-profil-zeile { display: flex; gap: 10px 16px; align-items: center; flex-wrap: wrap; }
  `;
  document.head.appendChild(css);
  await Promise.all([zugaengeLaden(), teamLaden(), dossierLeserLaden(), monatsberichteLaden()]);
  neuZeichnen(); // Aufgabe „Link noch nicht geöffnet“ im Dashboard
  // Nutzung alle 5 Minuten neu holen, solange die Seite offen ist
  setInterval(() => { if (!document.hidden) void Promise.all([zugaengeLaden(), dossierLeserLaden()]).then(() => { neuZeichnen(); document.querySelectorAll<HTMLElement>('[data-nutzung11]').forEach((el) => { el.dataset.html = ''; }); zugaengeKarte(); }); }, 5 * 60_000);
  const karten = () => { zugaengeKarte(); teamKarte(); motivationKarte(aktiveSpieler); motivationVorschauLeiste(); };
  let geplant = false;
  new MutationObserver(() => { if (geplant) return; geplant = true; requestAnimationFrame(() => { geplant = false; karten(); }); }).observe(document.body, { childList: true, subtree: true });
  window.addEventListener('hashchange', () => setTimeout(karten, 30));
  karten();
}

// =====================================================================================================
// Spieltagsdossier als PDF: Trainer gibt es frei (Dossier-Reiter), alle sehen es unter „Spiel“
// =====================================================================================================

let pdfs: Record<string, { am: string; kb: number }> | null = null;
async function pdfsLaden() {
  const r = await fetch('/api/dossier-pdf', { credentials: 'same-origin' }).catch(() => null);
  pdfs = r && r.ok ? (await r.json() as { pdfs: typeof pdfs }).pdfs : {};
  (window as unknown as { DOSSIER_PDFS?: unknown }).DOSSIER_PDFS = pdfs;
  if (location.hash === '#dossiers') neuZeichnen();
}

function pdfFeld(el: HTMLElement) {
  if (!pdfs) return;
  const gid = el.dataset.gid!, p = pdfs[gid], freigeben = el.dataset.modus === 'freigeben' && rolle.rolle === 'trainer';
  const url = `/api/dossier-pdf/${encodeURIComponent(gid)}`;
  const stand = p ? `${new Date(p.am).toLocaleDateString('de-DE')} um ${new Date(p.am).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr` : '';
  const html = p
    ? `<div class="row"><a class="btn small" href="${url}" target="_blank" rel="noopener">📄 Dossier als PDF ansehen</a>${freigeben ? '<label class="btn ghost small">Neue Fassung hochladen<input type="file" accept="application/pdf" class="visually-hidden" data-pdfhoch="1"></label><button class="btn ghost small" data-pdfweg="1">Freigabe zurücknehmen</button>' : ''}</div><span class="note">Stand ${stand}</span>`
    : freigeben
      ? `<span class="note">Noch nicht freigegeben. So geht es: Im Dossier unten „Druckansicht öffnen · Als PDF speichern“, die PDF sichern und hier hochladen.</span><div class="row"><label class="btn small">PDF hochladen<input type="file" accept="application/pdf" class="visually-hidden" data-pdfhoch="1"></label></div>`
      : '<span class="note">Das Dossier zu diesem Spiel ist noch nicht freigegeben.</span>';
  if (el.dataset.html === html) return;
  el.dataset.html = html; el.innerHTML = html;
}

function pdfFelder() { document.querySelectorAll<HTMLElement>('.dossier-pdf[data-gid]').forEach(pdfFeld); }

/** Für alle Rollen: Felder füllen, sobald sie auf der Seite erscheinen; Trainer laden hoch. */
export async function dossierPdfStarten() {
  await pdfsLaden();
  let geplant = false;
  new MutationObserver(() => { if (geplant) return; geplant = true; requestAnimationFrame(() => { geplant = false; pdfFelder(); }); }).observe(document.body, { childList: true, subtree: true });
  pdfFelder();
  if (rolle.rolle !== 'trainer') return;
  document.addEventListener('change', async (e) => {
    const inp = (e.target as HTMLElement).closest<HTMLInputElement>('[data-pdfhoch]'); if (!inp?.files?.[0]) return;
    const feld = inp.closest<HTMLElement>('.dossier-pdf')!, datei = inp.files[0];
    if (datei.type && datei.type !== 'application/pdf') { hinweis('Bitte eine PDF-Datei wählen.'); return; }
    feld.querySelector('.note')?.replaceChildren(document.createTextNode('Wird hochgeladen …'));
    const r = await fetch(`/api/dossier-pdf/${encodeURIComponent(feld.dataset.gid!)}`, { method: 'PUT', headers: { 'X-CoachAI': '1', 'Content-Type': 'application/pdf' }, credentials: 'same-origin', body: datei });
    const b = await r.json().catch(() => ({})) as { fehler?: string };
    hinweis(r.ok ? 'Dossier freigegeben – die Spieler sehen es jetzt unter „Spiel“.' : b.fehler || 'Hochladen hat nicht geklappt.');
    await pdfsLaden(); pdfFelder(); if (rolle.rolle === 'trainer') void dossierLeserLaden().then(neuZeichnen);
  });
  document.addEventListener('click', async (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-pdfweg]'); if (!b) return;
    const feld = b.closest<HTMLElement>('.dossier-pdf')!;
    if (!(await frage('Freigabe zurücknehmen? Die Spieler sehen das Dossier dann nicht mehr.', { ja: 'Zurücknehmen' }))) return;
    await fetch(`/api/dossier-pdf/${encodeURIComponent(feld.dataset.gid!)}`, { method: 'DELETE', headers: HEADERS, credentials: 'same-origin' });
    await pdfsLaden(); pdfFelder(); if (rolle.rolle === 'trainer') void dossierLeserLaden().then(neuZeichnen);
  });
}

// =====================================================================================================
// Kalender-Abo (iCal): Termine im eigenen Kalender (iPhone, Android/Google, Outlook)
// =====================================================================================================

async function kalenderFenster(neu = false) {
  const r = await fetch('/api/kalender/link', { method: 'POST', headers: HEADERS, credentials: 'same-origin', body: JSON.stringify({ neu }) });
  const b = await r.json().catch(() => ({})) as { https?: string; webcal?: string; fehler?: string };
  if (!b.https || !b.webcal) { hinweis(b.fehler || 'Der Kalender-Link konnte nicht erzeugt werden.'); return; }
  document.querySelector('.kalabo-fenster')?.remove();
  const f = document.createElement('div');
  f.className = 'kalabo-fenster';
  f.innerHTML = `<div class="kalabo-box" role="dialog" aria-modal="true" aria-label="Kalender abonnieren">
    <div class="row between"><b>📅 In meinen Kalender übernehmen</b><button class="ib" data-kalzu="1" aria-label="Schließen">✕</button></div>
    <p class="note">Trainings, Spiele (mit Treffpunkt) und Dienste erscheinen dann in deinem normalen Kalender und aktualisieren sich von selbst.</p>
    <a class="btn" href="${esc(b.webcal)}">iPhone, Mac oder Outlook: Kalender abonnieren</a>
    <a class="btn ghost" href="https://calendar.google.com/calendar/r?cid=${encodeURIComponent(b.webcal)}" target="_blank" rel="noopener">Android / Google Kalender</a>
    <label class="note" for="kalabo-link">Oder den Link in einem anderen Kalender als „Abo“ / „aus dem Internet“ einfügen:</label>
    <div class="row" style="flex-wrap:nowrap;gap:6px"><input type="text" id="kalabo-link" readonly value="${esc(b.https)}"><button class="btn ghost small" data-kalkopie="1">Kopieren</button></div>
    <p class="note">Der Link ist persönlich – bitte nicht weitergeben. Neuer Abruf im Kalender: je nach App alle 15 Minuten bis einige Stunden (Google bis zu einem Tag).</p>
    <button class="btn ghost small" data-kalneu="1" style="justify-self:start">Link erneuern (der alte gilt dann nicht mehr)</button></div>`;
  document.body.appendChild(f);
  f.addEventListener('click', async (e) => {
    const t = e.target as HTMLElement;
    if (t === f || t.closest('[data-kalzu]')) f.remove();
    else if (t.closest('[data-kalkopie]')) { const i = f.querySelector<HTMLInputElement>('#kalabo-link')!; i.select(); void navigator.clipboard?.writeText(i.value).then(() => hinweis('Link kopiert.'), () => {}); }
    else if (t.closest('[data-kalneu]') && await frage('Neuen Link erzeugen? Kalender, die den alten Link abonniert haben, bekommen dann keine Termine mehr.', { ja: 'Neuer Link' })) void kalenderFenster(true);
  });
}

/** Für alle Rollen: Knöpfe [data-kalabo] öffnen das Fenster. */
export function kalenderAboStarten() {
  const css = document.createElement('style');
  css.textContent = `
    .kalabo-fenster { position: fixed; inset: 0; z-index: 1000; background: rgb(0 0 0 / .6); display: grid; place-items: center; padding: 16px; }
    .kalabo-box { background: var(--card, #161b19); border: 1px solid var(--line); border-radius: 14px; padding: 16px; max-width: 460px; width: 100%; display: grid; gap: 10px; }
    .kalabo-box .btn { text-align: center; } .kalabo-box input { flex: 1; font-size: 12px; }
  `;
  document.head.appendChild(css);
  document.addEventListener('click', (e) => { if ((e.target as HTMLElement).closest?.('[data-kalabo]')) { e.preventDefault(); void kalenderFenster(); } });
}
