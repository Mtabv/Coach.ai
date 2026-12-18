/**
 * „11Plan KI“: eigener Bereich in der Teamzentrale für freigeschaltete Trainer.
 * Fragen tippen oder diktieren, die Antwort kommt vom Server (Claude mit Lesezugriff auf die Daten).
 * Änderungen und Nachrichten an Spieler schlägt die KI nur vor: Sie erscheinen als Karte mit Vorschau,
 * ausgeführt wird erst nach Klick – bei Datenänderungen immer mit der Entscheidung, ob das Team eine Nachricht bekommt.
 * Jede Frage wird mit Nachfragen gespeichert und lässt sich später wieder öffnen.
 * Zusätzlich auf jeder Seite: der ✨-Knopf unten rechts öffnet dasselbe Gespräch in einem Seitenfenster rechts.
 * Die KI sieht dabei immer alle Daten von 11Plan, egal auf welcher Seite man sie öffnet.
 */
import { MIC_SVG, aufnahmeStarten, anhaengen, dauer, diktatMoeglich, inText, type Aufnahme } from '../sprache/aufnahme';
import { frage } from './dialog';

type Obj = Record<string, unknown>;
interface Eintrag { frage: string; antwort: string; am: string; vorschlaege?: number[] }
interface VS { id: number; titel: string; punkte: string[]; nachrichten: { schritt: number; an: string; anzahl: number; text: string }[]; aendertDaten: boolean; teamFrage?: boolean; mitteilung: string | null; status: 'offen' | 'ausgefuehrt' | 'verworfen' }
interface Gespraech { id: number; titel: string; verlauf: Eintrag[]; vorschlaege?: Record<number, VS> }
interface Kurz { id: number; titel: string; am: string }

const global = (n: string): unknown => { try { return (0, eval)(n); } catch { return undefined; } };
const HEADERS = { 'Content-Type': 'application/json', 'X-CoachAI': '1' };
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const seiteNeu = () => { const r = global('render'); if (typeof r === 'function') r(); };
/** Bereich #ki und (falls offen) das Seitenfenster neu zeichnen. */
const neuZeichnen = () => { if (location.hash === '#ki') seiteNeu(); panelZeichnen(); };
/** Eingabefeld im Bereich, in dem zuletzt geklickt oder getippt wurde (Seite oder Seitenfenster). */
let box: HTMLElement | null = null;
const textFeld = () => (box?.isConnected ? box : document.querySelector<HTMLElement>('.fr-box'))?.querySelector<HTMLTextAreaElement>('.fr-text') ?? null;

const BEISPIELE = [
  'Wie war die Trainingsbeteiligung im November, dienstags und freitags getrennt?',
  'Mach mir eine Übersicht unserer Spiele in der Hinrunde.',
  'Wer hat seit Oktober am häufigsten im Training abgesagt – und warum?',
  'Welche Spieler haben in der Nachbereitung im Schnitt die besten Noten?',
  'Wer ist gerade verletzt und seit wann?',
  'Winterpause: Lösch alle Trainings bis zum 24.01.',
  'Schreib allen Spielern frohe Weihnachten und einen guten Rutsch.',
];

let frei = false;
let liste: Kurz[] = [];
let aktiv: Gespraech | null = null;
let entwurf = '';
let wartet: string | null = null;
let fehler = '';
let aufnahme: Aufnahme | null = null;
let uhr: ReturnType<typeof setInterval> | null = null;
let wandelt = false;
/** Bearbeitete Texte in Vorschlagskarten („vid|team“, „vid|schrittnummer“), laufende Ausführung, Fehler je Karte. */
const vsTexte: Record<string, string> = {};
let vsLaeuft: number | null = null;
const vsFehler: Record<number, string> = {};

// ---------------------------------------------------------------- Markdown (nur das Nötige, alles escaped)

function inline(t: string): string {
  return esc(t)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
    .replace(/(^|[\s(])_([^_]+)_(?=[\s.,;:!?)]|$)/g, '$1<i>$2</i>')
    .replace(/(^|[\s(])\*([^*]+)\*(?=[\s.,;:!?)]|$)/g, '$1<i>$2</i>');
}

export function markdown(md: string): string {
  const zeilen = md.replace(/\r/g, '').split('\n'), out: string[] = [];
  let i = 0;
  const zellen = (z: string) => z.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
  while (i < zeilen.length) {
    const z = zeilen[i];
    if (!z.trim()) { i++; continue; }
    // Tabelle: Kopfzeile, Trennzeile mit ---
    if (z.trim().startsWith('|') && i + 1 < zeilen.length && /^\s*\|?\s*:?-{2,}/.test(zeilen[i + 1])) {
      const kopf = zellen(z), rumpf: string[][] = [];
      i += 2;
      while (i < zeilen.length && zeilen[i].trim().startsWith('|')) { rumpf.push(zellen(zeilen[i])); i++; }
      out.push(`<div class="fr-tab"><table><thead><tr>${kopf.map((c) => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${rumpf.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
      continue;
    }
    const h = /^(#{1,4})\s+(.*)$/.exec(z);
    if (h) { out.push(`<h4>${inline(h[2])}</h4>`); i++; continue; }
    if (/^\s*([-*•]|\d+\.)\s+/.test(z)) {
      const nummer = /^\s*\d+\./.test(z), punkte: string[] = [];
      while (i < zeilen.length && /^\s*([-*•]|\d+\.)\s+/.test(zeilen[i])) { punkte.push(zeilen[i].replace(/^\s*([-*•]|\d+\.)\s+/, '')); i++; }
      out.push(`<${nummer ? 'ol' : 'ul'}>${punkte.map((p) => `<li>${inline(p)}</li>`).join('')}</${nummer ? 'ol' : 'ul'}>`);
      continue;
    }
    const absatz: string[] = [];
    while (i < zeilen.length && zeilen[i].trim() && !zeilen[i].trim().startsWith('|') && !/^#{1,4}\s/.test(zeilen[i]) && !/^\s*([-*•]|\d+\.)\s+/.test(zeilen[i])) { absatz.push(zeilen[i]); i++; }
    out.push(`<p>${absatz.map(inline).join('<br>')}</p>`);
  }
  return out.join('');
}

// ---------------------------------------------------------------- Server

async function anfrage<T>(url: string, method = 'GET', body?: Obj): Promise<T> {
  const r = await fetch(url, { method, headers: HEADERS, credentials: 'same-origin', body: body ? JSON.stringify(body) : undefined });
  const b = await r.json().catch(() => ({})) as T & { fehler?: string };
  if (!r.ok) throw new Error(b.fehler || 'Das hat nicht geklappt.');
  return b;
}
async function listeLaden() { liste = (await anfrage<{ fragen: Kurz[] }>('/api/ki/fragen')).fragen; }

async function senden(text: string) {
  const frage = text.trim();
  if (!frage || wartet) return;
  wartet = frage; fehler = ''; entwurf = '';
  neuZeichnen(); nachUnten();
  try {
    const g = await anfrage<Gespraech>('/api/ki/fragen', 'POST', { frage, ...(aktiv ? { id: aktiv.id } : {}) });
    aktiv = g;
    await listeLaden().catch(() => {});
  } catch (e) {
    fehler = (e as Error).message; entwurf = frage;
  } finally { wartet = null; }
  neuZeichnen(); nachUnten();
}

async function ausfuehren(vid: number, team: 'nein' | 'ja' | 'ohne') {
  const v = aktiv?.vorschlaege?.[vid];
  if (!v || vsLaeuft) return;
  const texte: Record<number, string> = {};
  for (const n of v.nachrichten) { const t = vsTexte[`${vid}|${n.schritt}`]; if (t !== undefined) texte[n.schritt] = t; }
  const teamText = team === 'ja' ? (vsTexte[`${vid}|team`] ?? v.mitteilung ?? '').trim() : null;
  if (team === 'ja' && !teamText) { vsFehler[vid] = 'Bitte einen Text für die Nachricht ans Team eintragen.'; neuZeichnen(); return; }
  vsLaeuft = vid; delete vsFehler[vid]; neuZeichnen();
  try {
    await anfrage(`/api/ki/vorschlaege/${vid}/ausfuehren`, 'POST', { ...((v.teamFrage ?? v.aendertDaten) ? { team: teamText } : {}), texte });
    v.status = 'ausgefuehrt';
    document.dispatchEvent(new Event('11plan:holen'));
  } catch (e) { vsFehler[vid] = (e as Error).message; } finally { vsLaeuft = null; }
  neuZeichnen();
}
async function verwerfen(vid: number) {
  const v = aktiv?.vorschlaege?.[vid];
  if (!v) return;
  try { await anfrage(`/api/ki/vorschlaege/${vid}/verwerfen`, 'POST'); v.status = 'verworfen'; } catch (e) { vsFehler[vid] = (e as Error).message; }
  neuZeichnen();
}

function karte(v: VS): string {
  const offen = v.status === 'offen', laeuft = vsLaeuft === v.id;
  const viele = v.punkte.length > 8;
  const punkte = v.punkte.length ? `<ul class="fr-vs-punkte">${(viele ? v.punkte.slice(0, 6) : v.punkte).map((p) => `<li>${esc(p)}</li>`).join('')}</ul>${viele ? `<details><summary class="note">alle ${v.punkte.length} anzeigen</summary><ul class="fr-vs-punkte">${v.punkte.slice(6).map((p) => `<li>${esc(p)}</li>`).join('')}</ul></details>` : ''}` : '';
  const nachrichten = v.nachrichten.map((n) => `<div class="fr-vs-n"><span class="note">Nachricht an <b>${esc(n.an)}</b>${n.anzahl > 1 ? ` (${n.anzahl})` : ''} · Push und Spieler-App</span>
    ${offen ? `<textarea class="f" rows="3" data-vstext="${v.id}|${n.schritt}" aria-label="Nachricht">${esc(vsTexte[`${v.id}|${n.schritt}`] ?? n.text)}</textarea>` : `<p>${esc(vsTexte[`${v.id}|${n.schritt}`] ?? n.text)}</p>`}</div>`).join('');
  const frage = v.teamFrage ?? v.aendertDaten;
  const team = frage && offen ? `<div class="fr-vs-team"><b>Soll das Team benachrichtigt werden?</b> <span class="note">Dann bekommen alle aktiven Spieler diese Nachricht als Push:</span>
    <textarea class="f" rows="2" data-vstext="${v.id}|team" placeholder="z. B. Das Training fällt bis 24.01. aus." aria-label="Nachricht ans Team">${esc(vsTexte[`${v.id}|team`] ?? v.mitteilung ?? '')}</textarea></div>` : '';
  const knoepfe = !offen ? '' : v.aendertDaten && !frage
    ? `<button class="btn ghost small" data-vsweg="${v.id}" ${laeuft ? 'disabled' : ''}>Verwerfen</button><button class="btn small" data-vsaus="${v.id}" data-team="nein" ${laeuft ? 'disabled' : ''}>Übernehmen</button>`
    : v.aendertDaten
    ? `<button class="btn ghost small" data-vsweg="${v.id}" ${laeuft ? 'disabled' : ''}>Verwerfen</button><button class="btn ghost small" data-vsaus="${v.id}" data-team="nein" ${laeuft ? 'disabled' : ''}>Ausführen, ohne Nachricht ans Team</button><button class="btn small" data-vsaus="${v.id}" data-team="ja" ${laeuft ? 'disabled' : ''}>Ausführen und Team benachrichtigen</button>`
    : `<button class="btn ghost small" data-vsweg="${v.id}" ${laeuft ? 'disabled' : ''}>Verwerfen</button><button class="btn small" data-vsaus="${v.id}" data-team="ohne" ${laeuft ? 'disabled' : ''}>${v.nachrichten.length > 1 ? 'Nachrichten senden' : 'Nachricht senden'}</button>`;
  const stand = v.status === 'ausgefuehrt' ? `<span class="pill">✓ ${v.aendertDaten ? 'Ausgeführt' : 'Verschickt'}</span>${v.aendertDaten ? ' <a class="note" href="#aenderungen">rückgängig machen unter Änderungen</a>' : ''}` : v.status === 'verworfen' ? '<span class="pill grey">Verworfen</span>' : laeuft ? '<span class="note">Wird ausgeführt …</span>' : '<span class="pill warn">Wartet auf deine Bestätigung</span>';
  return `<div class="fr-vs fr-vs-${v.status}"><div class="fr-vs-k"><b>${esc(v.titel)}</b>${stand}</div>${punkte}${nachrichten}${team}
    ${vsFehler[v.id] ? `<div class="fr-fehler" role="alert">${esc(vsFehler[v.id])}</div>` : ''}${knoepfe ? `<div class="fr-vs-knoepfe">${knoepfe}</div>` : ''}</div>`;
}

function nachUnten() { requestAnimationFrame(() => { document.querySelectorAll<HTMLElement>('.fr-verlauf').forEach((c) => { c.scrollTop = c.scrollHeight; }); }); }

// ---------------------------------------------------------------- Ansicht

const datum = (iso: string) => { const d = new Date(iso.includes('T') ? iso : `${iso.replace(' ', 'T')}Z`); return isNaN(+d) ? '' : `${d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' })} ${d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}`; };

function chat(): string {
  const verlauf = aktiv?.verlauf ?? [];
  const mic = diktatMoeglich()
    ? `<button class="btn ghost fr-mic${aufnahme ? ' rec' : ''}" data-fmic="1" title="${aufnahme ? 'Aufnahme beenden' : 'Frage diktieren'}" aria-label="${aufnahme ? 'Aufnahme beenden' : 'Frage diktieren'}" ${wandelt ? 'disabled' : ''}>${aufnahme ? `⏹ <span data-fuhr>${dauer(Date.now() - aufnahme.start)}</span>` : wandelt ? '…' : MIC_SVG}</button>`
    : '';
  return `<div class="fr-verlauf">
        ${!verlauf.length && !wartet ? `<div class="fr-leer"><p class="sub">Zum Beispiel:</p><div class="fr-bsp">${BEISPIELE.map((b) => `<button class="btn ghost small" data-fbsp="${esc(b)}">${esc(b)}</button>`).join('')}</div></div>` : ''}
        ${verlauf.map((e) => `<div class="fr-frage">${esc(e.frage)}</div><div class="fr-antwort">${markdown(e.antwort)}</div>${(e.vorschlaege ?? []).map((id) => aktiv?.vorschlaege?.[id]).filter((v): v is VS => !!v).map(karte).join('')}`).join('')}
        ${wartet ? `<div class="fr-frage">${esc(wartet)}</div><div class="fr-antwort fr-laedt"><span class="fr-punkte"><i></i><i></i><i></i></span> Ich schaue in eure Daten …</div>` : ''}
        ${fehler ? `<div class="fr-fehler" role="alert">${esc(fehler)}</div>` : ''}
      </div>
      <form class="fr-eingabe" data-fform="1">
        <textarea class="fr-text" rows="2" placeholder="${verlauf.length ? 'Nachfrage oder nächster Auftrag …' : 'Frage oder Auftrag eingeben oder diktieren …'}" aria-label="Frage">${esc(entwurf)}</textarea>
        <div class="fr-knoepfe">${mic}<button class="btn" type="submit" ${wartet ? 'disabled' : ''}>Fragen</button></div>
      </form>
      <p class="note">Antworten beruhen auf den Einträgen in 11Plan. „Dabei“ heißt: keine Absage eingetragen. Wichtige Zahlen bitte kurz gegenprüfen. Ausgeführte Änderungen lassen sich unter Einstellungen › Änderungen zurückdrehen.</p>`;
}

function verlaufListe(): string {
  return liste.length ? liste.map((f) => `<div class="fr-item${aktiv?.id === f.id ? ' on' : ''}"><button class="fr-auf" data-fauf="${f.id}"><span>${esc(f.titel)}</span><small>${datum(f.am)}</small></button><button class="ib" data-fweg="${f.id}" title="Löschen" aria-label="Frage löschen">✕</button></div>`).join('') : '<p class="note">Noch keine. Jede Frage wird hier automatisch gespeichert.</p>';
}

function ansicht(): string {
  if (!frei) return '<div class="head"><div><h1>11Plan KI</h1><p>Für dein Konto nicht freigeschaltet. Das geht unter Einstellungen › Mannschaft › Team &amp; Zugänge.</p></div></div>';
  return `<div class="fr-box"><div class="head"><div><h1>11Plan KI</h1><p>Auswerten, Daten ändern, Nachrichten an Spieler schicken. Geändert oder verschickt wird erst, wenn du einen Vorschlag bestätigst. Tipp: Über den ✨-Knopf unten rechts geht das auch von jeder anderen Seite aus.</p></div>
    <div class="row"><button class="btn ghost" data-fneu="1" title="Neues Gespräch zu einem neuen Thema beginnen. Das bisherige bleibt im Verlauf gespeichert.">+ Neues Gespräch</button></div></div>
  <div class="fr-raster">
    <section class="card fr-chat">${chat()}</section>
    <aside class="card fr-liste"><h3>Verlauf</h3>${verlaufListe()}</aside>
  </div></div>`;
}

// ---------------------------------------------------------------- Seitenfenster (✨ auf jeder Seite)

let panelOffen = false, panelVerlauf = false;
let knopf: HTMLButtonElement | null = null, panel: HTMLElement | null = null;

function panelZeichnen() {
  if (!panel) return;
  if (!panelOffen || !frei) { panel.classList.remove('offen'); panel.setAttribute('aria-hidden', 'true'); panel.innerHTML = ''; return; }
  panel.classList.add('offen'); panel.removeAttribute('aria-hidden');
  panel.innerHTML = `<div class="fr-box fr-pbox">
    <div class="fr-pkopf"><b>✨ 11Plan KI</b><span class="fr-pk">
      <button class="btn ghost small" data-fneu="1" title="Neues Gespräch zu einem neuen Thema beginnen. Das bisherige bleibt unter „Verlauf“ gespeichert.">+ Neues Gespräch</button>
      <button class="ib fr-pzu" data-fzu="1" title="Schließen (Esc)" aria-label="KI-Fenster schließen">✕</button></span></div>
    <p class="note fr-phinweis">Fragen, Änderungen, Nachrichten – die KI sieht dabei alle Daten von 11Plan, nicht nur diese Seite.</p>
    <details class="fr-pverlauf" ${panelVerlauf ? 'open' : ''}><summary>Verlauf${liste.length ? ` (${liste.length})` : ''}</summary><div class="fr-pliste">${verlaufListe()}</div></details>
    <div class="fr-pchat">${chat()}</div></div>`;
}

function panelSchalten(auf = !panelOffen) {
  panelOffen = auf && frei;
  panelZeichnen();
  knopf?.setAttribute('aria-expanded', String(panelOffen));
  if (panelOffen) { nachUnten(); requestAnimationFrame(() => { box = panel; textFeld()?.focus(); }); } else knopf?.focus();
}

function knopfZeigen() {
  if (!knopf) return;
  const sichtbar = frei && location.hash !== '#ki';
  knopf.hidden = !sichtbar;
  document.body.classList.toggle('fr-mitknopf', sichtbar);
  if (!sichtbar && panelOffen) { panelOffen = false; panelZeichnen(); }
}

function panelEinbauen() {
  if (knopf) return;
  knopf = document.createElement('button');
  knopf.type = 'button'; knopf.className = 'fr-knopf'; knopf.innerHTML = '<span aria-hidden="true">✨</span>';
  knopf.title = '11Plan KI fragen – von jeder Seite aus'; knopf.setAttribute('aria-label', '11Plan KI öffnen'); knopf.setAttribute('aria-expanded', 'false');
  knopf.addEventListener('click', (e) => { e.stopPropagation(); panelSchalten(); });
  panel = document.createElement('aside');
  panel.className = 'fr-panel'; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', '11Plan KI'); panel.setAttribute('aria-hidden', 'true');
  panel.addEventListener('toggle', (e) => { if ((e.target as HTMLElement).classList.contains('fr-pverlauf')) panelVerlauf = (e.target as HTMLDetailsElement).open; }, true);
  document.body.append(knopf, panel);
  window.addEventListener('hashchange', knopfZeigen);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && panelOffen && !document.querySelector('.dlg-hg') && !aufnahme) { e.preventDefault(); panelSchalten(false); }
  });
}

const CSS = `
  .fr-knopf { position: fixed; right: 20px; bottom: 20px; z-index: 1100; display: inline-flex; align-items: center; justify-content: center; width: 52px; height: 52px; padding: 0; border-radius: 50%; border: 0; cursor: pointer;
    background: var(--accent); color: #fff; font: 600 15px var(--body, inherit); box-shadow: 0 6px 18px rgba(0,0,0,.22); }
  .fr-knopf span { font-size: 24px; line-height: 1; }
  .fr-knopf:hover { filter: brightness(1.08); } .fr-knopf:focus-visible { outline: 3px solid var(--accent-soft); outline-offset: 2px; }
  .fr-knopf[aria-expanded="true"] { display: none; }
  body.fr-mitknopf .flash.toast { bottom: 80px; }
  .fr-panel { position: fixed; top: 0; right: 0; z-index: 1200; height: 100vh; height: 100dvh; width: min(460px, 100vw); box-sizing: border-box; background: var(--panel); color: var(--ink);
    border-left: 1px solid var(--line); box-shadow: -12px 0 32px rgba(0,0,0,.18); transform: translateX(105%); transition: transform .22s ease; visibility: hidden; }
  .fr-panel.offen { transform: none; visibility: visible; }
  .fr-pbox { display: flex; flex-direction: column; height: 100%; padding: 14px 16px; gap: 8px; box-sizing: border-box; }
  .fr-pkopf { display: flex; align-items: center; justify-content: space-between; gap: 8px; } .fr-pkopf b { font-family: var(--display, inherit); font-size: 20px; }
  .fr-pk { display: inline-flex; gap: 6px; align-items: center; } .fr-pzu { font-size: 18px; background: none; border: 0; cursor: pointer; color: inherit; padding: 4px 6px; }
  .fr-phinweis { margin: 0; font-size: 13px; }
  .fr-pverlauf summary { cursor: pointer; font-size: 14px; color: var(--muted); } .fr-pliste { max-height: 30vh; overflow-y: auto; margin-top: 4px; }
  .fr-pchat { display: flex; flex-direction: column; gap: 10px; flex: 1; min-height: 0; }
  .fr-pchat .fr-verlauf { flex: 1; max-height: none; min-height: 0; align-content: start; }
  .fr-pchat .fr-eingabe { grid-template-columns: 1fr; } .fr-pchat .fr-knoepfe { justify-content: flex-end; }
  .fr-pchat > .note { margin: 0; font-size: 12px; }
  .fr-pchat .fr-frage { max-width: 92%; }
  @media (prefers-reduced-motion: reduce) { .fr-panel { transition: none; } }
  @media (max-width: 720px) { .fr-knopf { right: 14px; bottom: 14px; } .fr-panel { border-left: 0; } }
  .fr-raster { display: grid; grid-template-columns: minmax(0, 1fr) 280px; gap: 16px; margin-top: 14px; align-items: start; }
  .fr-chat { gap: 12px; }
  .fr-verlauf { display: grid; gap: 10px; max-height: calc(100vh - 330px); min-height: 220px; overflow-y: auto; padding-right: 4px; }
  .fr-frage { justify-self: end; max-width: 85%; background: var(--accent); color: #fff; padding: 8px 12px; border-radius: 12px 12px 2px 12px; white-space: pre-wrap; }
  .fr-antwort { justify-self: start; max-width: 100%; background: var(--bg); border: 1px solid var(--line); padding: 10px 14px; border-radius: 12px 12px 12px 2px; line-height: 1.45; }
  .fr-antwort p { margin: 0 0 8px; } .fr-antwort p:last-child { margin-bottom: 0; }
  .fr-antwort h4 { margin: 10px 0 6px; font-size: 15px; } .fr-antwort ul, .fr-antwort ol { margin: 0 0 8px; padding-left: 20px; }
  .fr-antwort i { color: var(--muted); }
  .fr-tab { overflow-x: auto; margin: 4px 0 8px; } .fr-tab table { border-collapse: collapse; font-size: 14px; min-width: 60%; }
  .fr-tab th, .fr-tab td { border-bottom: 1px solid var(--line); padding: 4px 10px 4px 0; text-align: left; vertical-align: top; } .fr-tab th { font-weight: 600; white-space: nowrap; }
  .fr-laedt { color: var(--muted); display: flex; align-items: center; gap: 8px; }
  .fr-punkte { display: inline-flex; gap: 3px; } .fr-punkte i { width: 6px; height: 6px; border-radius: 50%; background: var(--accent); animation: frp 1s infinite ease-in-out; }
  .fr-punkte i:nth-child(2) { animation-delay: .15s; } .fr-punkte i:nth-child(3) { animation-delay: .3s; }
  .fr-vs { justify-self: stretch; border: 1px solid var(--accent); background: var(--panel); border-radius: 10px; padding: 10px 12px; display: grid; gap: 8px; }
  .fr-vs-ausgefuehrt, .fr-vs-verworfen { border-color: var(--line); }
  .fr-vs-verworfen { opacity: .65; }
  .fr-vs-k { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; }
  .fr-vs-punkte { margin: 0; padding-left: 18px; font-size: 14px; } .fr-vs details summary { cursor: pointer; }
  .fr-vs-n, .fr-vs-team { display: grid; gap: 4px; } .fr-vs-n p { margin: 0; white-space: pre-wrap; }
  .fr-vs textarea { width: 100%; box-sizing: border-box; resize: vertical; font: inherit; }
  .fr-vs-knoepfe { display: flex; gap: 6px; justify-content: flex-end; flex-wrap: wrap; }
  @media (max-width: 900px) { .fr-vs-knoepfe .btn { flex: 1 1 100%; } }
  @keyframes frp { 0%, 80%, 100% { opacity: .25; } 40% { opacity: 1; } }
  .fr-fehler { background: var(--game-soft, #fdece4); color: var(--ink); border: 1px solid var(--game, #e07a4f); padding: 8px 12px; border-radius: 8px; }
  .fr-leer .fr-bsp { display: flex; flex-wrap: wrap; gap: 6px; } .fr-leer .btn { text-align: left; white-space: normal; }
  .fr-eingabe { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 8px; align-items: end; }
  .fr-eingabe textarea { width: 100%; resize: vertical; min-height: 54px; font: inherit; padding: 8px 10px; border: 1px solid var(--line); border-radius: 8px; background: var(--panel); color: var(--ink); box-sizing: border-box; }
  .fr-knoepfe { display: flex; gap: 6px; } .fr-mic { display: inline-flex; align-items: center; gap: 4px; } .fr-mic.rec { background: #c0392b; border-color: #c0392b; color: #fff; }
  .fr-liste { gap: 4px; } .fr-liste h3 { margin: 0 0 6px; }
  .fr-item { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 4px; border-radius: 8px; }
  .fr-item.on { background: var(--accent-soft); }
  .fr-auf { all: unset; cursor: pointer; display: grid; gap: 1px; padding: 6px 8px; min-width: 0; }
  .fr-auf span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 14px; } .fr-auf small { color: var(--muted); font-size: 12px; }
  .fr-auf:focus-visible { outline: 2px solid var(--accent); border-radius: 6px; }
  @media (max-width: 900px) {
    .fr-raster { grid-template-columns: 1fr; } .fr-liste { order: 2; }
    .fr-verlauf { max-height: none; min-height: 0; }
    .fr-frage { max-width: 92%; }
    .fr-eingabe { grid-template-columns: 1fr; } .fr-knoepfe { justify-content: flex-end; }
  }
`;

// ---------------------------------------------------------------- Ereignisse

async function mikrofon() {
  if (aufnahme) {
    const a = aufnahme; aufnahme = null; if (uhr) clearInterval(uhr); uhr = null;
    wandelt = true; neuZeichnen();
    try { const blob = await a.stoppen(); entwurf = anhaengen(entwurf, await inText(blob, 'Frage an die Daten einer Fußballmannschaft')); fehler = ''; }
    catch (e) { fehler = `Diktat: ${(e as Error).message}`; }
    finally { wandelt = false; }
    neuZeichnen();
    textFeld()?.focus();
    return;
  }
  try {
    aufnahme = await aufnahmeStarten();
    uhr = setInterval(() => { const el = document.querySelector('[data-fuhr]'); if (el && aufnahme) el.textContent = dauer(Date.now() - aufnahme.start); }, 500);
  } catch (e) { fehler = (e as Error).message; }
  neuZeichnen();
}

function ereignisse() {
  document.addEventListener('click', async (ev) => {
    const hier = (ev.target as HTMLElement).closest<HTMLElement>('.fr-box');
    if (!hier) return;
    const b = (ev.target as HTMLElement).closest<HTMLElement>('[data-fneu],[data-fbsp],[data-fauf],[data-fweg],[data-fmic],[data-vsaus],[data-vsweg],[data-fzu]');
    if (!b) return;
    ev.preventDefault();
    box = hier.closest<HTMLElement>('.fr-panel') ?? null;
    if (b.dataset.fzu) { panelSchalten(false); return; }
    if (b.dataset.fneu) { aktiv = null; entwurf = ''; fehler = ''; neuZeichnen(); textFeld()?.focus(); }
    else if (b.dataset.fbsp) { entwurf = b.dataset.fbsp; neuZeichnen(); const t = textFeld(); t?.focus(); t?.setSelectionRange(t.value.length, t.value.length); }
    else if (b.dataset.fauf) {
      try { aktiv = await anfrage<Gespraech>(`/api/ki/fragen/${b.dataset.fauf}`); fehler = ''; panelVerlauf = false; } catch (e) { fehler = (e as Error).message; }
      neuZeichnen(); nachUnten();
    } else if (b.dataset.fweg) {
      if (!(await frage('Diese Frage mit allen Antworten löschen?', { ja: 'Löschen', gefahr: true }))) return;
      try { await anfrage(`/api/ki/fragen/${b.dataset.fweg}`, 'DELETE'); if (aktiv?.id === Number(b.dataset.fweg)) aktiv = null; await listeLaden(); } catch (e) { fehler = (e as Error).message; }
      neuZeichnen();
    } else if (b.dataset.fmic) await mikrofon();
    else if (b.dataset.vsaus) await ausfuehren(Number(b.dataset.vsaus), b.dataset.team as 'ja' | 'nein' | 'ohne');
    else if (b.dataset.vsweg) await verwerfen(Number(b.dataset.vsweg));
  });
  document.addEventListener('submit', (ev) => {
    const f = (ev.target as HTMLElement).closest<HTMLElement>('[data-fform]'); if (!f) return;
    ev.preventDefault();
    box = f.closest<HTMLElement>('.fr-panel');
    void senden(f.querySelector<HTMLTextAreaElement>('.fr-text')?.value ?? entwurf);
  });
  document.addEventListener('input', (ev) => {
    const t = ev.target as HTMLElement;
    if (t.classList.contains('fr-text')) entwurf = (t as HTMLTextAreaElement).value;
    else if (t.dataset.vstext) vsTexte[t.dataset.vstext] = (t as HTMLTextAreaElement).value;
  });
  // Enter schickt ab, Umschalt+Enter macht eine neue Zeile
  document.addEventListener('keydown', (ev) => {
    const t = ev.target as HTMLElement;
    if (t.classList?.contains('fr-text') && ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing) { ev.preventDefault(); void senden((t as HTMLTextAreaElement).value); }
  });
}

// ---------------------------------------------------------------- Einbau

let eingebaut = false;

/** Fragt den Server, ob „11Plan KI“ für dieses Konto freigeschaltet ist, und blendet den Bereich ein oder aus. */
export async function fragenPruefen() {
  const st = await fetch('/api/ki/status', { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : {})).catch(() => ({})) as { fragen?: boolean };
  frei = !!st.fragen;
  const R = global('R') as Record<string, () => string> | undefined;
  if (!R) return;
  // Kein eigener Menüpunkt mehr: Die KI öffnet sich über den ✨-Knopf auf jeder Seite (#ki geht weiterhin).
  const geaendert = location.hash === '#ki';
  if (!frei && panelOffen) { panelOffen = false; panelZeichnen(); }
  if (frei) await listeLaden().catch(() => {});
  if (!eingebaut) {
    eingebaut = true;
    R.ki = ansicht;
    const css = document.createElement('style'); css.textContent = CSS; document.head.appendChild(css);
    ereignisse();
    panelEinbauen();
  }
  knopfZeigen();
  if (geaendert) seiteNeu();
}
