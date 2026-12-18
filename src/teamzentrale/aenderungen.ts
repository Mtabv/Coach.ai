/**
 * Seite „Änderungen“ (Einstellungen › Änderungen, nur Trainer): wer hat was wann geändert.
 * Jede Zeile und jede ganze Speicherung lässt sich zurückdrehen; der Server prüft, ob die Stelle
 * danach noch einmal geändert wurde, und fragt dann nach.
 */
import { frage as frageDialog } from './dialog';
type Obj = Record<string, unknown>;
interface Zeile { id: number; gruppe: number; quelle: string; titel: string | null; am: string; text: string; zurueckAm: string | null; von: string | null; zurueckVon: string | null }

const global = (n: string): unknown => { try { return (0, eval)(n); } catch { return undefined; } };
const HEADERS = { 'Content-Type': 'application/json', 'X-CoachAI': '1' };
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const neuZeichnen = () => { const r = global('render'); if (typeof r === 'function') r(); };

let liste: Zeile[] = [];
let mehr = true;
let laedt = false;
let person = '';
let suche = '';

function hinweis(text: string) {
  const el = document.createElement('div');
  el.className = 'hinweis11'; el.setAttribute('role', 'status'); el.textContent = text;
  document.body.appendChild(el); setTimeout(() => el.remove(), 5000);
}

async function laden(weiter = false) {
  if (laedt) return;
  laedt = true;
  try {
    const vor = weiter && liste.length ? `&vor=${liste[liste.length - 1].id}` : '';
    const r = await fetch(`/api/aenderungen?limit=200${vor}`, { credentials: 'same-origin' });
    if (!r.ok) return;
    const neu = (await r.json() as { aenderungen: Zeile[] }).aenderungen;
    liste = weiter ? [...liste, ...neu] : neu;
    mehr = neu.length === 200;
  } finally { laedt = false; }
  if (location.hash === '#aenderungen') neuZeichnen();
}

const zeit = (iso: string) => {
  const d = new Date(iso), heute = new Date(), gestern = new Date(Date.now() - 864e5);
  const tag = d.toDateString() === heute.toDateString() ? 'Heute' : d.toDateString() === gestern.toDateString() ? 'Gestern'
    : d.toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' });
  return `${tag} ${d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}`;
};
const QUELLE: Record<string, string> = { spieler: 'über die Spieler-App', automatisch: 'automatisch', ki: 'über 11Plan KI', rueckgaengig: '' };

function ansicht(): string {
  const leute = [...new Set(liste.map((z) => z.von ?? 'Automatisch'))].sort();
  const s = suche.trim().toLowerCase();
  const sichtbar = liste.filter((z) => (!person || (z.von ?? 'Automatisch') === person) && (!s || z.text.toLowerCase().includes(s) || (z.titel ?? '').toLowerCase().includes(s)));
  // Zeilen einer Speicherung zusammen zeigen
  const gruppen: Zeile[][] = [];
  for (const z of sichtbar) { const g = gruppen[gruppen.length - 1]; if (g && g[0].gruppe === z.gruppe) g.push(z); else gruppen.push([z]); }
  const zeileHtml = (z: Zeile) => `<div class="ae-z${z.zurueckAm ? ' weg' : ''}"><span>${esc(z.text)}</span>${z.zurueckAm
    ? `<span class="note">zurückgedreht${z.zurueckVon ? ` von ${esc(z.zurueckVon)}` : ''}, ${zeit(z.zurueckAm)}</span>`
    : `<button class="btn ghost small" data-aez="${z.id}" data-aetext="${esc(z.text)}">Rückgängig</button>`}</div>`;
  return `<div class="head"><div><h1>Änderungen</h1><p>Wer hat was wann geändert. Einzelne Änderungen oder alles aus einem Speichern lassen sich zurückdrehen – spätere Änderungen an anderen Stellen bleiben erhalten. Aufbewahrt werden 90 Tage.</p></div>
    <div class="row"><a class="btn ghost" href="#einstellungen">‹ Einstellungen</a></div></div>
  <div class="card ae">
    <div class="row ae-filter"><select class="f" data-aeperson aria-label="Person"><option value="">Alle Personen</option>${leute.map((p) => `<option${p === person ? ' selected' : ''}>${esc(p)}</option>`).join('')}</select>
      <input type="search" class="f" data-aesuche placeholder="Suchen, z. B. Luis oder 19.12." value="${esc(suche)}" aria-label="Suchen"></div>
    ${gruppen.length ? gruppen.map((g) => {
      const offen = g.filter((z) => !z.zurueckAm).length, k = g[0];
      const wer = k.von ?? 'Automatisch', q = QUELLE[k.quelle] ?? '';
      return `<div class="ae-g"><div class="ae-k"><span><b>${esc(wer)}</b> <span class="note">· ${zeit(k.am)}${q ? ` · ${q}` : ''}</span>${k.titel ? `<br><span class="ae-titel">${esc(k.titel)}</span>` : ''}</span>
        ${g.length > 1 && offen ? `<button class="btn ghost small" data-aeg="${k.gruppe}" data-aeanzahl="${offen}">Alle ${offen} rückgängig</button>` : ''}</div>
        ${g.map(zeileHtml).join('')}</div>`;
    }).join('') : `<p class="note">${laedt ? 'Wird geladen …' : 'Noch keine Änderungen aufgezeichnet.'}</p>`}
    ${mehr && liste.length ? '<button class="btn ghost small" data-aemehr="1">Ältere laden</button>' : ''}
  </div>`;
}

const CSS = `
  .ae { gap: 10px; }
  .ae-filter { gap: 8px; flex-wrap: wrap; } .ae-filter select { width: auto; } .ae-filter input { flex: 1; min-width: 180px; }
  .ae-g { border-top: 1px solid var(--line); padding-top: 8px; display: grid; gap: 2px; }
  .ae-k { display: flex; justify-content: space-between; align-items: flex-start; gap: 8px; margin-bottom: 2px; }
  .ae-titel { font-size: 13px; color: var(--accent); }
  .ae-z { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 3px 0 3px 10px; border-left: 2px solid var(--line); }
  .ae-z.weg > span:first-child { text-decoration: line-through; color: var(--muted); }
  .ae-z .btn { flex-shrink: 0; }
  @media (max-width: 900px) { .ae-k, .ae-z { flex-wrap: wrap; } }
`;

async function zurueck(body: Obj, frage: string) {
  if (!(await frageDialog(frage, { ja: 'Zurückdrehen' }))) return;
  let r = await fetch('/api/aenderungen/rueckgaengig', { method: 'POST', headers: HEADERS, credentials: 'same-origin', body: JSON.stringify(body) });
  let b = await r.json().catch(() => ({})) as { fehler?: string; konflikt?: boolean; anzahl?: number };
  if (r.status === 409 && b.konflikt) {
    if (!(await frageDialog(`${b.fehler}\n\nTrotzdem auf den alten Stand zurücksetzen? Die spätere Änderung an dieser Stelle geht dann verloren.`, { ja: 'Trotzdem zurücksetzen', gefahr: true }))) return;
    r = await fetch('/api/aenderungen/rueckgaengig', { method: 'POST', headers: HEADERS, credentials: 'same-origin', body: JSON.stringify({ ...body, trotzdem: true }) });
    b = await r.json().catch(() => ({}));
  }
  if (!r.ok) { hinweis(b.fehler || 'Das hat nicht geklappt.'); return; }
  hinweis(b.anzahl && b.anzahl > 1 ? `${b.anzahl} Änderungen zurückgedreht.` : 'Zurückgedreht.');
  document.dispatchEvent(new Event('11plan:holen'));
  await laden();
}

/** Einstiegspunkt für Trainer: Seite anmelden und in den Einstellungen einen Reiter „Änderungen“ zeigen. */
export function aenderungenStarten() {
  const R = global('R') as Record<string, () => string> | undefined;
  if (!R) return;
  R.aenderungen = () => { if (!liste.length && mehr && !laedt) void laden(); return ansicht(); };
  const css = document.createElement('style'); css.textContent = CSS; document.head.appendChild(css);
  // Reiter in Einstellungen
  const reiter = () => {
    if (location.hash !== '#einstellungen') return;
    const tabs = document.querySelector('#main .tabs');
    if (!tabs || tabs.querySelector('[data-aereiter]')) return;
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.aereiter = '1'; b.textContent = 'Änderungen';
    b.addEventListener('click', () => { location.hash = 'aenderungen'; });
    tabs.appendChild(b);
  };
  let geplant = false;
  new MutationObserver(() => { if (geplant) return; geplant = true; requestAnimationFrame(() => { geplant = false; reiter(); }); }).observe(document.body, { childList: true, subtree: true });
  window.addEventListener('hashchange', () => { if (location.hash === '#aenderungen') void laden(); });

  document.addEventListener('click', (e) => {
    if (location.hash !== '#aenderungen') return;
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-aez],[data-aeg],[data-aemehr]');
    if (!b) return;
    e.preventDefault();
    if (b.dataset.aez) void zurueck({ ids: [Number(b.dataset.aez)] }, `„${b.dataset.aetext}“ rückgängig machen?`);
    else if (b.dataset.aeg) void zurueck({ gruppe: Number(b.dataset.aeg) }, `Alle ${b.dataset.aeanzahl} Änderungen dieses Speicherns rückgängig machen?`);
    else void laden(true);
  });
  document.addEventListener('change', (e) => {
    const t = e.target as HTMLElement;
    if (t.matches('[data-aeperson]')) { person = (t as HTMLSelectElement).value; neuZeichnen(); }
  });
  document.addEventListener('input', (e) => {
    const t = e.target as HTMLInputElement;
    if (!t.matches('[data-aesuche]')) return;
    suche = t.value;
    const pos = t.selectionStart;
    neuZeichnen();
    const n = document.querySelector<HTMLInputElement>('[data-aesuche]');
    if (n) { n.focus(); if (pos !== null) n.setSelectionRange(pos, pos); }
  });
}
