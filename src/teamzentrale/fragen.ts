/**
 * „Frag 11Plan“: eigener Bereich in der Teamzentrale für freigeschaltete Trainer.
 * Fragen tippen oder diktieren, die Antwort kommt vom Server (Claude mit Lesezugriff auf die Daten).
 * Jede Frage wird mit Nachfragen gespeichert und lässt sich später wieder öffnen.
 */
import { MIC_SVG, aufnahmeStarten, anhaengen, dauer, diktatMoeglich, inText, type Aufnahme } from '../sprache/aufnahme';

type Obj = Record<string, unknown>;
interface Eintrag { frage: string; antwort: string; am: string }
interface Gespraech { id: number; titel: string; verlauf: Eintrag[] }
interface Kurz { id: number; titel: string; am: string }

const global = (n: string): unknown => { try { return (0, eval)(n); } catch { return undefined; } };
const HEADERS = { 'Content-Type': 'application/json', 'X-CoachAI': '1' };
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const neuZeichnen = () => { const r = global('render'); if (typeof r === 'function') r(); };

const BEISPIELE = [
  'Wie oft war Luis dieses Jahr freitags beim Training und wie oft nicht?',
  'Mach mir eine Übersicht unserer Spiele in der Hinrunde.',
  'Wer hat seit Oktober am häufigsten im Training abgesagt – und warum?',
  'Welche Spieler haben in der Nachbereitung im Schnitt die besten Noten?',
  'Wer ist gerade verletzt und seit wann?',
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

function nachUnten() { requestAnimationFrame(() => { const c = document.querySelector('.fr-verlauf'); if (c) c.scrollTop = c.scrollHeight; }); }

// ---------------------------------------------------------------- Ansicht

const datum = (iso: string) => { const d = new Date(iso.includes('T') ? iso : `${iso.replace(' ', 'T')}Z`); return isNaN(+d) ? '' : `${d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' })} ${d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}`; };

function ansicht(): string {
  if (!frei) return '<div class="head"><div><h1>Frag 11Plan</h1><p>Für dein Konto nicht freigeschaltet. Das geht unter Einstellungen › Mannschaft › Team &amp; Zugänge.</p></div></div>';
  const verlauf = aktiv?.verlauf ?? [];
  const mic = diktatMoeglich()
    ? `<button class="btn ghost fr-mic${aufnahme ? ' rec' : ''}" data-fmic="1" title="${aufnahme ? 'Aufnahme beenden' : 'Frage diktieren'}" aria-label="${aufnahme ? 'Aufnahme beenden' : 'Frage diktieren'}" ${wandelt ? 'disabled' : ''}>${aufnahme ? `⏹ <span data-fuhr>${dauer(Date.now() - aufnahme.start)}</span>` : wandelt ? '…' : MIC_SVG}</button>`
    : '';
  return `<div class="head"><div><h1>Frag 11Plan</h1><p>Fragen zu Training, Spielen, Noten, Abwesenheiten und Gesprächen – die Antwort kommt direkt aus euren Daten.</p></div>
    <div class="row"><button class="btn ghost" data-fneu="1">+ Neue Frage</button></div></div>
  <div class="fr-raster">
    <section class="card fr-chat">
      <div class="fr-verlauf">
        ${!verlauf.length && !wartet ? `<div class="fr-leer"><p class="sub">Zum Beispiel:</p><div class="fr-bsp">${BEISPIELE.map((b) => `<button class="btn ghost small" data-fbsp="${esc(b)}">${esc(b)}</button>`).join('')}</div></div>` : ''}
        ${verlauf.map((e) => `<div class="fr-frage">${esc(e.frage)}</div><div class="fr-antwort">${markdown(e.antwort)}</div>`).join('')}
        ${wartet ? `<div class="fr-frage">${esc(wartet)}</div><div class="fr-antwort fr-laedt"><span class="fr-punkte"><i></i><i></i><i></i></span> Ich schaue in eure Daten …</div>` : ''}
        ${fehler ? `<div class="fr-fehler" role="alert">${esc(fehler)}</div>` : ''}
      </div>
      <form class="fr-eingabe" data-fform="1">
        <textarea id="fr-text" rows="2" placeholder="${verlauf.length ? 'Nachfrage stellen …' : 'Frage eingeben oder diktieren …'}" aria-label="Frage">${esc(entwurf)}</textarea>
        <div class="fr-knoepfe">${mic}<button class="btn" type="submit" ${wartet ? 'disabled' : ''}>Fragen</button></div>
      </form>
      <p class="note">Antworten beruhen auf den Einträgen in 11Plan. „Dabei“ heißt: keine Absage eingetragen. Wichtige Zahlen bitte kurz gegenprüfen.</p>
    </section>
    <aside class="card fr-liste">
      <h3>Gespeicherte Fragen</h3>
      ${liste.length ? liste.map((f) => `<div class="fr-item${aktiv?.id === f.id ? ' on' : ''}"><button class="fr-auf" data-fauf="${f.id}"><span>${esc(f.titel)}</span><small>${datum(f.am)}</small></button><button class="ib" data-fweg="${f.id}" title="Löschen" aria-label="Frage löschen">✕</button></div>`).join('') : '<p class="note">Noch keine. Jede Frage wird hier automatisch gespeichert.</p>'}
    </aside>
  </div>`;
}

const CSS = `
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
    const t = document.getElementById('fr-text') as HTMLTextAreaElement | null; t?.focus();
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
    if (location.hash !== '#frag') return;
    const b = (ev.target as HTMLElement).closest<HTMLElement>('[data-fneu],[data-fbsp],[data-fauf],[data-fweg],[data-fmic]');
    if (!b) return;
    ev.preventDefault();
    if (b.dataset.fneu) { aktiv = null; entwurf = ''; fehler = ''; neuZeichnen(); document.getElementById('fr-text')?.focus(); }
    else if (b.dataset.fbsp) { entwurf = b.dataset.fbsp; neuZeichnen(); const t = document.getElementById('fr-text') as HTMLTextAreaElement | null; t?.focus(); t?.setSelectionRange(t.value.length, t.value.length); }
    else if (b.dataset.fauf) {
      try { aktiv = await anfrage<Gespraech>(`/api/ki/fragen/${b.dataset.fauf}`); fehler = ''; } catch (e) { fehler = (e as Error).message; }
      neuZeichnen(); nachUnten();
    } else if (b.dataset.fweg) {
      if (!confirm('Diese Frage mit allen Antworten löschen?')) return;
      try { await anfrage(`/api/ki/fragen/${b.dataset.fweg}`, 'DELETE'); if (aktiv?.id === Number(b.dataset.fweg)) aktiv = null; await listeLaden(); } catch (e) { fehler = (e as Error).message; }
      neuZeichnen();
    } else if (b.dataset.fmic) await mikrofon();
  });
  document.addEventListener('submit', (ev) => {
    const f = (ev.target as HTMLElement).closest('[data-fform]'); if (!f) return;
    ev.preventDefault();
    void senden((document.getElementById('fr-text') as HTMLTextAreaElement | null)?.value ?? entwurf);
  });
  document.addEventListener('input', (ev) => { const t = ev.target as HTMLElement; if (t.id === 'fr-text') entwurf = (t as HTMLTextAreaElement).value; });
  // Enter schickt ab, Umschalt+Enter macht eine neue Zeile
  document.addEventListener('keydown', (ev) => {
    const t = ev.target as HTMLElement;
    if (t.id === 'fr-text' && ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing) { ev.preventDefault(); void senden((t as HTMLTextAreaElement).value); }
  });
}

// ---------------------------------------------------------------- Einbau

let eingebaut = false;

/** Fragt den Server, ob „Frag 11Plan“ für dieses Konto freigeschaltet ist, und blendet den Bereich ein oder aus. */
export async function fragenPruefen() {
  const st = await fetch('/api/ki/status', { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : {})).catch(() => ({})) as { fragen?: boolean };
  frei = !!st.fragen;
  const NAV = global('NAV') as [string, string][] | undefined, R = global('R') as Record<string, () => string> | undefined;
  if (!NAV || !R) return;
  const i = NAV.findIndex(([k]) => k === 'frag');
  let geaendert = location.hash === '#frag';
  if (frei && i < 0) { const a = NAV.findIndex(([k]) => k === 'analytics'); NAV.splice(a < 0 ? NAV.length : a + 1, 0, ['frag', 'Frag 11Plan']); geaendert = true; }
  if (!frei && i >= 0) { NAV.splice(i, 1); geaendert = true; }
  if (frei) await listeLaden().catch(() => {});
  if (!eingebaut) {
    eingebaut = true;
    R.frag = ansicht;
    const css = document.createElement('style'); css.textContent = CSS; document.head.appendChild(css);
    ereignisse();
  }
  if (geaendert) neuZeichnen();
}
