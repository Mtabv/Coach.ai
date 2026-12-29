/**
 * Motivations-Banner für die Spieler-App.
 *
 * Das Trainerteam legt in Einstellungen › Spielersicht Spruch, Text, Knopf und Bild fest (Standard: Vereinswappen).
 * Spieler sehen das Banner beim Öffnen der App und tippen einmal auf „Ich bin dabei“. Kein Push.
 * Wer schon „dabei“ ist, sieht nur das Trainerteam; der Server gibt Spielern nur den eigenen Haken.
 *
 * Daten: state.motivation = { id, aktiv, titel, text, knopf, danke, bild? }, state.motivationDabei = { [id]: { [pid]: Zeitpunkt } }
 */
import { frage } from './dialog';

type Obj = Record<string, unknown>;
export interface Motivation { id: string; aktiv: boolean; titel: string; text: string; knopf: string; danke: string; bild?: string; dabei?: boolean }

const global = (n: string): unknown => { try { return (0, eval)(n); } catch { return undefined; } };
const state = () => (global('state') ?? {}) as Obj;
const esc = (t: string) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const HEADERS = { 'Content-Type': 'application/json', 'X-CoachAI': '1' };

export const MOTIVATION_STANDARD = {
  titel: 'Klassenerhalt. Jetzt.',
  text: 'Jeder Punkt zählt – und jeder von uns. Wir halten die Klasse. Gemeinsam.',
  knopf: 'Jawohl, ich bin dabei!',
  danke: 'Stark, {vorname}! Wir halten die Klasse. 💪',
};

let cssDa = false;
function css() {
  if (cssDa) return; cssDa = true;
  const s = document.createElement('style');
  s.textContent = `
    .mo-overlay { position: fixed; inset: 0; z-index: 1000; display: grid; place-items: center; padding: 20px;
      background: radial-gradient(120% 90% at 50% 0%, #1f6f4a 0%, #0f3b28 55%, #0a2219 100%); color: #fff; animation: mo-ein .35s ease-out; overflow: hidden; }
    .mo-overlay.weg { animation: mo-aus .45s ease-in forwards; }
    .mo-karte { width: min(440px, 100%); display: grid; justify-items: center; gap: 16px; text-align: center; }
    .mo-bild { width: 132px; height: 132px; object-fit: contain; filter: drop-shadow(0 8px 24px rgba(0,0,0,.45)); animation: mo-puls 2.4s ease-in-out infinite; }
    .mo-bild.init { display: grid; place-items: center; border-radius: 50%; background: #fff; color: #1f6f4a; font: 700 44px var(--display); }
    .mo-vorschau { font: 600 12px var(--body); letter-spacing: .08em; text-transform: uppercase; background: #e7b84a; color: #222; padding: 3px 10px; border-radius: 99px; }
    .mo-titel { margin: 4px 0 0; font: 700 clamp(40px, 12vw, 64px)/0.95 var(--display); text-transform: uppercase; letter-spacing: .01em; color: #fff; }
    .mo-text { margin: 0; font: 400 18px/1.4 var(--body); color: rgba(255,255,255,.88); white-space: pre-line; }
    .mo-knopf { margin-top: 10px; width: 100%; padding: 18px 20px; border: 0; border-radius: 14px; background: #c7f36b; color: #0f3b28;
      font: 700 22px var(--display); letter-spacing: .02em; text-transform: uppercase; cursor: pointer; box-shadow: 0 10px 30px -8px rgba(199,243,107,.6); transition: transform .12s; }
    .mo-knopf:active { transform: scale(.96); } .mo-knopf[disabled] { opacity: .7; }
    .mo-spaeter { background: none; border: 0; color: rgba(255,255,255,.6); font: 400 14px var(--body); cursor: pointer; padding: 6px; }
    .mo-haken { width: 110px; height: 110px; border-radius: 50%; background: #c7f36b; color: #0f3b28; display: grid; place-items: center; font: 700 64px var(--display); animation: mo-pop .45s cubic-bezier(.2,1.6,.4,1); }
    .mo-konfetti { position: absolute; top: -12px; width: 9px; height: 14px; border-radius: 2px; animation: mo-fall linear forwards; pointer-events: none; }
    @keyframes mo-ein { from { opacity: 0; } } @keyframes mo-aus { to { opacity: 0; transform: scale(1.04); } }
    @keyframes mo-puls { 50% { transform: scale(1.06); } } @keyframes mo-pop { from { transform: scale(0); } }
    @keyframes mo-fall { to { transform: translateY(110vh) rotate(720deg); } }
    @media (prefers-reduced-motion: reduce) { .mo-overlay, .mo-bild, .mo-haken { animation: none; } .mo-konfetti { display: none; } }
    .mo-karte-trainer .mo-felder { display: grid; gap: 8px; grid-template-columns: 1fr 1fr; } .mo-karte-trainer .mo-felder .breit { grid-column: 1 / -1; }
    .mo-karte-trainer label.fl { display: grid; gap: 4px; font-size: 13px; color: var(--muted); }
    .mo-karte-trainer .mo-mini { width: 56px; height: 56px; object-fit: contain; border-radius: 10px; background: #0f3b28; padding: 4px; }
    .mo-karte-trainer .mo-namen { columns: 2; font-size: 13px; margin: 6px 0 0; padding: 0; list-style: none; }
    .mo-karte-trainer input:not([type]), .mo-karte-trainer textarea { width: 100%; }
    @media (max-width: 700px) { .mo-karte-trainer .mo-felder { grid-template-columns: 1fr; } .mo-karte-trainer .mo-namen { columns: 1; } }
  `;
  document.head.appendChild(s);
}

/** Vereinswappen aus den fussball.de-/FuPa-Daten der Seite. */
function wappen(): string {
  const real = global('REAL') as { team?: { name?: string }; crests?: Record<string, string> } | undefined;
  const n = real?.team?.name ?? '';
  return (n && real?.crests?.[n]) || '';
}

function bildHtml(m: Pick<Motivation, 'bild'>) {
  const u = m.bild || wappen();
  return u ? `<img class="mo-bild" src="${esc(u)}" alt="">` : '<div class="mo-bild init">TSG</div>';
}

function konfetti(el: HTMLElement) {
  const farben = ['#c7f36b', '#ffffff', '#5cc08e', '#e7b84a', '#1f6f4a'];
  for (let i = 0; i < 70; i++) {
    const k = document.createElement('i'); k.className = 'mo-konfetti';
    k.style.left = `${Math.random() * 100}%`; k.style.background = farben[i % farben.length];
    k.style.animationDuration = `${1.6 + Math.random() * 1.6}s`; k.style.animationDelay = `${Math.random() * 0.4}s`;
    k.style.transform = `rotate(${Math.random() * 360}deg)`;
    el.appendChild(k);
  }
}

/**
 * Banner im Vollbild zeigen. `bestaetigen` schickt den Haken an den Server (true = geklappt);
 * ohne `bestaetigen` ist es die Vorschau für das Trainerteam.
 */
export function bannerZeigen(m: Motivation, vorname: string, bestaetigen?: () => Promise<boolean>) {
  css();
  if (document.querySelector('.mo-overlay')) return;
  const o = document.createElement('div');
  o.className = 'mo-overlay'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', m.titel);
  o.innerHTML = `<div class="mo-karte">${bestaetigen ? '' : '<span class="mo-vorschau">Vorschau · so sehen es die Spieler</span>'}
    ${bildHtml(m)}<h1 class="mo-titel">${esc(m.titel)}</h1>${m.text ? `<p class="mo-text">${esc(m.text)}</p>` : ''}
    <button class="mo-knopf" type="button">${esc(m.knopf || MOTIVATION_STANDARD.knopf)}</button>
    <button class="mo-spaeter" type="button">${bestaetigen ? 'Später' : 'Vorschau schließen'}</button></div>`;
  document.body.appendChild(o);
  const zu = () => { o.classList.add('weg'); setTimeout(() => o.remove(), 450); };
  o.querySelector('.mo-spaeter')!.addEventListener('click', () => { if (bestaetigen) sessionStorage.setItem('mo-spaeter-' + m.id, '1'); zu(); });
  const knopf = o.querySelector<HTMLButtonElement>('.mo-knopf')!;
  knopf.focus();
  knopf.addEventListener('click', async () => {
    knopf.disabled = true;
    if (bestaetigen && !(await bestaetigen())) { knopf.disabled = false; return; }
    navigator.vibrate?.(60);
    const danke = (m.danke || MOTIVATION_STANDARD.danke).replace(/\{vorname\}/g, vorname || 'du').replace(/,\s*du!/, '!');
    o.querySelector('.mo-karte')!.innerHTML = `<div class="mo-haken">✓</div><h1 class="mo-titel" style="font-size:clamp(32px,9vw,46px)">${esc(danke)}</h1>`;
    konfetti(o);
    setTimeout(zu, 2800);
  });
}

/** Spieler-App: nach jedem Laden prüfen, ob ein Banner offen ist. */
export function motivationSpieler(pid: string, daten: Obj, anwenden: (d: Obj) => void) {
  const m = (daten.state as Obj | undefined)?.motivation as Motivation | undefined;
  if (!m || !m.id || m.dabei || sessionStorage.getItem('mo-spaeter-' + m.id)) return;
  const namen = (global('players') ?? []) as { id: string; name: string }[];
  const vorname = (namen.find((p) => p.id === pid)?.name ?? '').split(' ')[0];
  bannerZeigen(m, vorname, async () => {
    const r = await fetch('/api/spieler/aktion', { method: 'POST', headers: HEADERS, credentials: 'same-origin', body: JSON.stringify({ typ: 'motivationDabei', id: m.id }) });
    const b = await r.json().catch(() => ({})) as { daten?: Obj };
    if (!r.ok || !b.daten) return false;
    anwenden(b.daten);
    return true;
  });
}

// ------------------------------------------------------------------------------- Trainerteam

/** Ohne eigene Einstellung ist das Start-Banner an (gleich wie MOTIVATION_START in server/src/rollen.ts). */
const MOTIVATION_START: Motivation = { id: 'm-start', aktiv: true, ...MOTIVATION_STANDARD };
const aktuell = (): Motivation => ({ ...MOTIVATION_START, ...((state().motivation as Motivation | undefined) ?? {}) });

/** Spielersicht (Vorschau) für das Trainerteam: Hinweis auf das Banner mit Vorschau. */
export function motivationVorschauLeiste() {
  if (location.hash !== '#spielersicht') return;
  const main = document.getElementById('main'), ziel = main?.querySelector('.phone');
  if (!main || !ziel || main.querySelector('.mo-leiste')) return;
  css();
  const m = aktuell();
  const l = document.createElement('div'); l.className = 'card mo-leiste';
  l.style.cssText = 'display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:12px';
  l.innerHTML = `<span>🔥 <b>Motivations-Banner</b> <span class="note">· ${m.aktiv ? `an: „${esc(m.titel)}“ – erscheint beim Öffnen der Spieler-App` : 'aus'}</span></span>
    <span class="row" style="gap:6px;margin-left:auto"><button class="btn small" data-mobanner="1">👁 Banner ansehen</button><a class="btn small ghost" href="#einstellungen" data-moeinst="1">Ändern</a></span>`;
  ziel.before(l);
  l.querySelector('[data-mobanner]')!.addEventListener('click', () => bannerZeigen(aktuell(), 'Max'));
  l.querySelector('[data-moeinst]')!.addEventListener('click', () => { state().setTab = 'spieler'; });
}

const neueId = () => 'm' + Date.now().toString(36);

function bildVerkleinern(datei: File): Promise<string> {
  return new Promise((ok, fehler) => {
    const img = new Image();
    img.onload = () => {
      const max = 512, f = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * f); c.height = Math.round(img.height * f);
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      ok(datei.type === 'image/png' ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => fehler(new Error('Bild nicht lesbar'));
    img.src = URL.createObjectURL(datei);
  });
}

/** Karte in Einstellungen › Spielersicht (nur Trainer). */
export function motivationKarte(aktiveSpieler: () => { id: string; name: string }[]) {
  if (location.hash !== '#einstellungen' || (state().setTab ?? 'training') !== 'spieler') return;
  const main = document.getElementById('main');
  if (!main || main.querySelector('.mo-karte-trainer')) return;
  const tabs = main.querySelector(':scope > .tabs'); if (!tabs) return;
  css();
  const st = state();
  const m: Motivation = { ...MOTIVATION_START, ...((st.motivation as Motivation | undefined) ?? {}) };
  const dabei = ((st.motivationDabei as Obj | undefined)?.[m.id] ?? {}) as Record<string, string>;
  const ps = aktiveSpieler(), ja = ps.filter((p) => dabei[p.id]), nein = ps.filter((p) => !dabei[p.id]);
  const k = document.createElement('details');
  k.className = 'card mo-karte-trainer'; k.open = true;
  k.innerHTML = `<summary><b>🔥 Motivations-Banner in der Spieler-App</b> <span class="note">· ${m.aktiv && m.id ? `an · ${ja.length} von ${ps.length} dabei` : 'aus'}</span></summary>
    <p class="sub">Erscheint beim Öffnen der Spieler-App im Vollbild. Ein Tipp auf den Knopf, dann ist es weg. Es gibt keinen Push. Wer schon dabei ist, seht nur ihr als Trainerteam.</p>
    <label class="row" style="margin:6px 0 10px"><input type="checkbox" data-mo="aktiv" ${m.aktiv ? 'checked' : ''}> <b>Banner anzeigen</b></label>
    <div class="mo-felder">
      <label class="fl breit">Überschrift<input data-mo="titel" maxlength="60" value="${esc(m.titel)}"></label>
      <label class="fl breit">Text darunter<textarea rows="2" data-mo="text" maxlength="240">${esc(m.text)}</textarea></label>
      <label class="fl">Knopf<input data-mo="knopf" maxlength="40" value="${esc(m.knopf)}"></label>
      <label class="fl">Nach dem Tippen ({vorname} = Vorname)<input data-mo="danke" maxlength="80" value="${esc(m.danke)}"></label>
      <div class="row breit" style="gap:10px;align-items:center">${(m.bild || wappen()) ? `<img class="mo-mini" src="${esc(m.bild || wappen())}" alt="">` : ''}<span class="note">${m.bild ? 'Eigenes Bild' : 'Vereinswappen'}</span>
        <label class="btn ghost small" style="cursor:pointer">Eigenes Bild wählen<input type="file" accept="image/*" data-mo="bild" hidden></label>${m.bild ? '<button class="btn ghost small" data-moaktion="wappen">Wieder Wappen nehmen</button>' : ''}</div>
    </div>
    <div class="row" style="gap:6px;margin-top:12px"><button class="btn small ghost" data-moaktion="vorschau">👁 Vorschau</button><button class="btn small ghost" data-moaktion="neu" title="Alle Spieler sehen das Banner beim nächsten Öffnen wieder">Als neues Banner starten</button></div>
    ${m.id ? `<div style="margin-top:12px"><b>${ja.length} von ${ps.length} dabei</b>
      ${ja.length ? `<ul class="mo-namen">${ja.map((p) => `<li>✓ ${esc(p.name)} <span class="note">${new Date(dabei[p.id]).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' })}</span></li>`).join('')}</ul>` : ''}
      ${nein.length ? `<p class="note" style="margin:8px 0 0">Noch nicht: ${nein.map((p) => esc(p.name)).join(', ')}</p>` : ''}</div>` : ''}`;
  tabs.after(k);
  const schreiben = (aend: Partial<Motivation>) => {
    const s = state(), alt = { ...MOTIVATION_START, ...((s.motivation as Motivation | undefined) ?? {}) };
    s.motivation = { ...alt, ...aend };
  };
  const neuZeichnen = () => { k.remove(); motivationKarte(aktiveSpieler); };
  k.addEventListener('input', (e) => {
    const t = e.target as HTMLInputElement, f = t.dataset.mo;
    if (f === 'titel' || f === 'text' || f === 'knopf' || f === 'danke') schreiben({ [f]: t.value });
  });
  k.addEventListener('change', async (e) => {
    const t = e.target as HTMLInputElement, f = t.dataset.mo;
    if (f === 'aktiv') { const s = state().motivation as Motivation | undefined; schreiben({ aktiv: t.checked, ...(t.checked && !s?.id ? { id: neueId() } : {}) }); neuZeichnen(); }
    else if (f === 'bild' && t.files?.[0]) {
      try { schreiben({ bild: await bildVerkleinern(t.files[0]) }); } catch { /* Bild nicht lesbar: alles bleibt, wie es war */ }
      neuZeichnen();
    }
  });
  k.addEventListener('click', async (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-moaktion]'); if (!b) return;
    const a = b.dataset.moaktion;
    if (a === 'vorschau') bannerZeigen({ ...MOTIVATION_START, ...((state().motivation as Motivation | undefined) ?? {}) }, 'Max');
    else if (a === 'wappen') { const s = state().motivation as Obj | undefined; if (s) delete s.bild; neuZeichnen(); }
    else if (a === 'neu') {
      if (!(await frage('Als neues Banner starten? Alle Spieler sehen es beim nächsten Öffnen der App wieder und können erneut „dabei“ drücken. Der Zähler beginnt bei 0.', { ja: 'Neu starten' }))) return;
      schreiben({ id: neueId(), aktiv: true }); neuZeichnen();
    }
  });
}
