/**
 * Import aus Datei: Ein PDF, ein Word-Dokument (.docx, .doc, .odt, .rtf) oder ein oder mehrere Fotos/Bilder
 * (eine Übung oder eine ganze Trainingseinheit) werden von der KI gelesen. Die Dateiart wird automatisch erkannt:
 * Word wandelt der Server in ein PDF um, Fotos verkleinert der Browser und schickt sie direkt.
 * Fenster mit Reitern: „Übersicht“ (alle erkannten Übungen mit Haken, optional als Trainingseinheit zusammenfassen)
 * und ein Reiter je Übung zum Prüfen und Ändern. Die Skizzen schneidet der Browser aus den gezeichneten Seiten aus.
 * Gespeichert wird erst mit „Übernehmen“: Übungen einzeln in den Übungspool, auf Wunsch dazu die Einheit
 * (öffnet „Trainingseinheit zusammenstellen“ mit diesen Übungen; dort Prinzip und Training wählen und speichern).
 */
import { ausschneiden, seiteLaden, skizzeFinden, type Rahmen } from './pdfSkizzen';
import { frage, melden } from './dialog';

export interface KiFeldInfo { key: string; label: string; hinweis?: string; optionen?: { wert: string; label: string }[] }
interface Analyse {
  thema: string; uebungen: { seite: number; phase: string; skizze: { seite: number; rahmen: Rahmen | null } | null; felder: Record<string, string> }[];
  /** Vom Server gezeichnete Seiten (Nummer → JPEG als Daten-Adresse). */
  seiten?: Record<string, string>; seitenFehler?: string;
}
interface Eintrag { an: boolean; phase: string; f: Record<string, string>; bild: string | null; seite: number }

const g = <T,>(n: string): T | undefined => { try { return (0, eval)(n) as T; } catch { return undefined; } };
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

/** Textfelder je Übung, in der Reihenfolge der Maske „Übung erfassen“. */
const TEXTE: [string, string, number][] = [['aufbau', 'Aufbau', 4], ['ablauf', 'Ablauf', 5], ['ziel', 'Ziel', 2], ['coaching', 'Coaching-Schwerpunkte', 4], ['variationen', 'Variationen', 3]];

/** Welche Art von Datei? Nach Typ und Endung. */
export type DateiArt = 'pdf' | 'word' | 'bild' | null;
const BILD_ENDUNG = /\.(jpe?g|png|gif|webp|bmp|heic|heif|avif)$/i, WORD_ENDUNG = /\.(docx|doc|odt|rtf)$/i;
export function dateiArt(f: File): DateiArt {
  if (f.type === 'application/pdf' || /\.pdf$/i.test(f.name)) return 'pdf';
  if (WORD_ENDUNG.test(f.name) || /msword|wordprocessingml|opendocument\.text|rtf/.test(f.type)) return 'word';
  if (f.type.startsWith('image/') || BILD_ENDUNG.test(f.name)) return 'bild';
  return null;
}
/** Prüft eine Auswahl von Dateien. Liefert die Art oder eine verständliche Meldung. */
export function auswahlPruefen(dateien: File[]): { art: 'pdf' | 'word' | 'bild' } | { fehler: string } {
  if (!dateien.length) return { fehler: 'Keine Datei ausgewählt.' };
  const arten = dateien.map(dateiArt);
  if (arten.includes(null)) return { fehler: `„${dateien[arten.indexOf(null)].name}“ wird nicht unterstützt. Möglich sind PDF, Word (.docx, .doc, .odt, .rtf) und Bilder (JPEG, PNG, Handyfotos).` };
  if (arten.every((a) => a === 'bild')) return dateien.length > 20 ? { fehler: 'Bitte höchstens 20 Bilder auf einmal.' } : { art: 'bild' };
  if (dateien.length > 1) return { fehler: 'PDF- und Word-Dateien bitte einzeln hochladen. Mehrere Dateien auf einmal gehen nur bei Fotos und Bildern.' };
  return { art: arten[0] as 'pdf' | 'word' };
}

let lage: {
  art: 'pdf' | 'word' | 'bild';
  datei: string; status: 'lesen' | 'fertig' | 'fehler'; text: string; thema: string; liste: Eintrag[];
  reiter: number; einheit: boolean; hinweis?: string; einheitName: string; prOpt: string; artOpt: string; phOpt: string; seiten: Map<number, HTMLCanvasElement>;
} | null = null;
let fenster: HTMLElement | null = null;

function stil() {
  if (document.getElementById('pi-stil')) return;
  const s = document.createElement('style'); s.id = 'pi-stil';
  s.textContent = `
  .pi-hg { position: fixed; inset: 0; z-index: 900; background: rgba(10,20,15,.55); display: flex; align-items: flex-start; justify-content: center; padding: 3vh 12px; overflow: auto; }
  .pi { background: var(--panel, #fff); color: var(--ink, #17221d); border: 1px solid var(--line, #d9e0dc); width: min(1080px, 100%); border-radius: 14px; box-shadow: 0 20px 60px rgba(0,0,0,.3); display: flex; flex-direction: column; max-height: 94vh; }
  .pi-kopf { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 16px 20px 8px; }
  .pi-kopf h2 { margin: 0; font-size: 20px; }
  .pi-kopf small { display: block; color: var(--muted, #5b6a63); font-size: 13px; font-weight: 400; }
  .pi-reiter { display: flex; gap: 4px; padding: 0 20px; border-bottom: 1px solid var(--line, #d9e0dc); overflow-x: auto; }
  .pi-reiter button { border: 0; background: none; padding: 10px 12px; font: inherit; font-size: 14px; cursor: pointer; border-bottom: 3px solid transparent; white-space: nowrap; color: var(--muted, #5b6a63); }
  .pi-reiter button.on { border-bottom-color: var(--accent, #1f6f4a); color: var(--ink, #17221d); font-weight: 600; }
  .pi-reiter button.aus { text-decoration: line-through; opacity: .6; }
  .pi-inhalt { padding: 16px 20px; overflow: auto; flex: 1; }
  .pi-fuss { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; padding: 12px 20px 16px; border-top: 1px solid var(--line, #d9e0dc); }
  .pi-fuss .note { flex: 1; min-width: 200px; }
  .pi-liste { display: grid; gap: 8px; }
  .pi-zeile { display: grid; grid-template-columns: 28px 120px 1fr auto; gap: 12px; align-items: center; padding: 8px; border: 1px solid var(--line, #d9e0dc); border-radius: 10px; }
  .pi-zeile.aus { opacity: .55; }
  .pi-zeile input[type=checkbox], .pi-einheit input[type=checkbox] { width: 20px; height: 20px; }
  .pi-zeile img, .pi-zeile .pi-leer { width: 120px; height: 80px; object-fit: contain; background: var(--bg, #f3f5f4); border-radius: 6px; display: block; }
  .pi-zeile .pi-leer { display: grid; place-items: center; font-size: 12px; color: var(--muted, #5b6a63); }
  .pi-zeile b { display: block; } .pi-zeile small { color: var(--muted, #5b6a63); }
  .pi-einheit { margin-top: 16px; padding: 12px; border-radius: 10px; background: var(--accent-soft, #e2f0e8); display: grid; gap: 8px; }
  .pi-einheit label.pi-haken { display: flex; gap: 10px; align-items: center; font-weight: 600; }
  .pi-form { display: grid; gap: 10px; }
  .pi-g3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
  .pi-g2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .pi-form label { display: grid; gap: 4px; font-size: 13px; }
  .pi-form input, .pi-form select, .pi-form textarea, .pi-einheit input[type=text] { font: inherit; font-size: 14px; width: 100%; box-sizing: border-box; background: var(--bg, #fff); color: var(--ink, #17221d); border: 1px solid var(--line, #d9e0dc); border-radius: 8px; padding: 8px 10px; }
  .pi-form input[type=checkbox] { width: 20px; padding: 0; }
  .pi .note { color: var(--muted, #5b6a63); }
  .pi-bild img { width: 100%; border-radius: 8px; display: block; background: var(--bg, #f3f5f4); }
  .pi-bild .row { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
  .pi-warten { display: flex; align-items: center; gap: 12px; padding: 30px 0; }
  .pi-kreis { width: 20px; height: 20px; border-radius: 50%; border: 3px solid currentColor; border-right-color: transparent; animation: diktatDreh .8s linear infinite; }
  @keyframes diktatDreh { to { transform: rotate(360deg); } }
  @media (max-width: 720px) { .pi-g3, .pi-g2 { grid-template-columns: 1fr; } .pi-zeile { grid-template-columns: 28px 80px 1fr; } .pi-zeile img, .pi-zeile .pi-leer { width: 80px; height: 56px; } .pi-zeile > :last-child { grid-column: 2 / -1; } .pi-hg { padding: 0; } .pi { border-radius: 0; max-height: 100vh; min-height: 100vh; } }
  `;
  document.head.appendChild(s);
}

function alsBase64(b: ArrayBuffer): string {
  const u = new Uint8Array(b); let s = '';
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
  return btoa(s);
}

function bildVerkleinern(f: File, max = 1600): Promise<string> {
  return new Promise((ok, fehler) => {
    const url = URL.createObjectURL(f), img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      const x = c.getContext('2d')!; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url); ok(c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => { URL.revokeObjectURL(url); fehler(new Error('Bild nicht lesbar')); };
    img.src = url;
  });
}

/** Import starten: Fenster öffnen, Datei(en) an die KI schicken, Skizzen ausschneiden. */
export async function pdfImportOeffnen(auswahl: File | File[], felder: KiFeldInfo[], optionen: { prinzip: string; art: string; spielphase?: string }) {
  const dateien = Array.isArray(auswahl) ? auswahl : [auswahl], p = auswahlPruefen(dateien);
  if ('fehler' in p) { void melden(p.fehler); return; }
  const art = p.art, datei = dateien[0], wort = art === 'bild' ? (dateien.length > 1 ? 'die Bilder' : 'das Bild') : art === 'word' ? 'das Dokument' : 'das PDF';
  stil();
  lage = { art, datei: dateien.length > 1 ? `${dateien.length} Bilder` : datei.name, status: 'lesen', text: `${wort[0].toUpperCase()}${wort.slice(1)} wird gelesen …`, thema: '', liste: [], reiter: -1, einheit: false, einheitName: '', prOpt: optionen.prinzip, artOpt: optionen.art, phOpt: optionen.spielphase || '<option value="">ohne Spielphase</option>', seiten: new Map() };
  fenster?.remove();
  fenster = document.createElement('div');
  fenster.className = 'pi-hg';
  fenster.innerHTML = '<div class="pi" role="dialog" aria-modal="true" aria-label="Übungen aus Datei übernehmen"></div>';
  document.body.appendChild(fenster);
  fenster.addEventListener('click', klick);
  fenster.addEventListener('input', eingabe);
  fenster.addEventListener('change', eingabe);
  zeichnen();
  const meine = lage;
  try {
    let inhalt: Record<string, unknown>;
    if (art === 'bild') {
      // Fotos im Browser verkleinern (lange Seite höchstens 2000 Pixel, JPEG) und direkt schicken.
      const bilder: string[] = [];
      for (const f of dateien) {
        const url = await bildVerkleinern(f, 2000).catch(() => { throw new Error(`„${f.name}“ konnte nicht gelesen werden.${/\.hei[cf]$/i.test(f.name) ? ' HEIC-Fotos bitte als JPEG speichern (am iPhone: Einstellungen › Kamera › Formate › „Maximale Kompatibilität“).' : ''}`); });
        bilder.push(url.split(',')[1]);
      }
      if (bilder.reduce((n, x) => n + x.length, 0) > 22 * 1024 * 1024) throw new Error('Die Bilder sind zusammen zu groß. Bitte weniger auf einmal.');
      inhalt = { bilder };
    } else {
      if (datei.size > 18 * 1024 * 1024) throw new Error(`${art === 'word' ? 'Das Dokument' : 'Das PDF'} ist zu groß (höchstens 18 MB).`);
      const b64 = alsBase64(await datei.arrayBuffer());
      inhalt = art === 'word' ? { word: b64, endung: datei.name.split('.').pop()?.toLowerCase() ?? '' } : { pdf: b64 };
    }
    meine.text = `Die KI liest ${wort} und erkennt die Übungen … Bei mehreren Übungen kann das bis zu einer Minute dauern.`; zeichnen();
    const r = await fetch('/api/ki/pdf-analyse', {
      method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-CoachAI': '1' },
      body: JSON.stringify({ ...inhalt, felder }),
    });
    const b = await r.json().catch(() => ({})) as Partial<Analyse> & { fehler?: string };
    if (!r.ok || !Array.isArray(b.uebungen)) throw new Error(b.fehler || 'Die KI ist gerade nicht erreichbar. Bitte später erneut.');
    if (lage !== meine) return;
    if (!b.uebungen.length) throw new Error(`${art === 'bild' ? (dateien.length > 1 ? 'Auf den Bildern' : 'Auf dem Bild') : art === 'word' ? 'Im Dokument' : 'Im PDF'} wurde keine Übung erkannt.`);
    meine.thema = b.thema || '';
    meine.einheitName = b.thema || (dateien.length > 1 ? '' : datei.name.replace(/\.[a-z0-9]{2,5}$/i, ''));
    meine.einheit = b.uebungen.length > 1;
    meine.liste = b.uebungen.map((u) => ({ an: true, phase: u.phase, f: { ...u.felder }, bild: null, seite: u.skizze?.seite || u.seite || 0 }));
    meine.text = 'Skizzen werden ausgeschnitten …'; zeichnen();
    const seiten = b.seiten ?? {};
    for (const [i, u] of b.uebungen.entries()) {
      const nr = u.skizze?.seite || 0, url = seiten[nr];
      if (!nr || !url) continue;
      meine.liste[i].seite = nr;
      try {
        let c = meine.seiten.get(nr);
        if (!c) { c = await seiteLaden(url); meine.seiten.set(nr, c); }
        const bereich = skizzeFinden(c, u.skizze?.rahmen ?? null);
        if (bereich) meine.liste[i].bild = ausschneiden(c, bereich);
      } catch (e) { console.warn('Skizze', e); }
    }
    if (!meine.liste.some((e) => e.bild)) {
      meine.hinweis = b.seitenFehler ? `${b.seitenFehler} Skizzen bitte als eigenes Bild hinzufügen.`
        : `Es wurden keine Skizzen gefunden. Im Reiter der Übung kannst du ${art === 'bild' ? '„Ganzes Bild nehmen“' : '„Ganze Seite nehmen“'} oder ein eigenes Bild wählen.`;
    }
    meine.status = 'fertig';
    meine.reiter = meine.liste.length === 1 ? 0 : -1;
    zeichnen();
  } catch (e) {
    if (lage !== meine) return;
    meine.status = 'fehler'; meine.text = (e as Error).message; zeichnen();
  }
}

function schliessen() { fenster?.remove(); fenster = null; lage = null; }

function optionenMit(html: string, wert: string) {
  const t = document.createElement('select'); t.innerHTML = html;
  for (const o of t.options) o.selected = (o.value || o.text) === wert;
  if (!wert && t.options.length) t.options[0].selected = true;
  return t.innerHTML;
}

function uebersicht(): string {
  const L = lage!;
  const n = L.liste.filter((e) => e.an).length;
  return `${L.thema ? `<p style="margin-top:0"><b>Thema:</b> ${esc(L.thema)}</p>` : ''}
    ${L.hinweis ? `<div class="warnbox">${esc(L.hinweis)}</div>` : ''}
    <p class="note" style="margin-top:0">${L.liste.length === 1 ? '1 Übung' : `${L.liste.length} Übungen`} erkannt. Haken weg = wird nicht übernommen. Antippen öffnet die Übung zum Prüfen.</p>
    <div class="pi-liste">${L.liste.map((e, i) => `<div class="pi-zeile ${e.an ? '' : 'aus'}">
      <input type="checkbox" data-pi-an="${i}" ${e.an ? 'checked' : ''} aria-label="Übung übernehmen">
      ${e.bild ? `<img src="${e.bild}" alt="">` : '<span class="pi-leer">keine Skizze</span>'}
      <div><b>${esc(e.f.name || 'Ohne Namen')}</b><small>${[e.f.spielphase || 'ohne Spielphase', e.phase, e.f.art, e.f.spieler && `${e.f.spieler} Spieler`, e.f.feld, e.f.dauer && `${e.f.dauer} min`].filter(Boolean).map((x) => esc(String(x))).join(' · ')}</small></div>
      <button class="btn ghost small" data-pi-reiter="${i}">Prüfen ›</button></div>`).join('')}</div>
    <div class="pi-einheit">
      <label class="pi-haken"><input type="checkbox" data-pi-einheit="1" ${L.einheit ? 'checked' : ''}> Zu einer Trainingseinheit zusammenfassen</label>
      ${L.einheit ? `<label class="fl">Name der Einheit<input type="text" class="f" data-pi-ename="1" value="${esc(L.einheitName)}"></label>
      <span class="note">Die ${n} Übungen kommen in dieser Reihenfolge in die Einheit. Nach „Übernehmen“ öffnet sich „Trainingseinheit zusammenstellen“: dort Spielphase, Prinzip und Training prüfen und speichern.</span>` : '<span class="note">Sonst landen die Übungen nur einzeln im Übungspool.</span>'}
    </div>`;
}

function uebungsReiter(i: number): string {
  const e = lage!.liste[i], f = e.f;
  const ein = (k: string, label: string, typ = 'text') => `<label>${label}<input class="f" type="${typ}" data-pi-feld="${k}" value="${esc(typ === 'number' ? (/\d+/.exec(f[k] || '')?.[0] ?? '20') : f[k] || '')}"${typ === 'number' ? ' min="5" step="5"' : ''}></label>`;
  return `<div class="pi-form">
    <label class="pi-haken" style="display:flex;gap:10px;align-items:center"><input type="checkbox" data-pi-an="${i}" ${e.an ? 'checked' : ''} style="width:20px;height:20px"> Diese Übung übernehmen${e.phase ? ` <span class="note">(${esc(e.phase)}${e.seite ? `, ${lage!.art === 'bild' ? 'Bild' : 'Seite'} ${e.seite}` : ''})</span>` : ''}</label>
    <div class="pi-g3">${ein('name', 'Name *')}
      <label>Spielphase<select class="f" data-pi-feld="spielphase">${optionenMit(lage!.phOpt, f.spielphase || '')}</select></label>
      <label>Prinzip (optional)<select class="f" data-pi-feld="prinzip">${optionenMit(lage!.prOpt, f.prinzip || '')}</select></label>
      <label>Art<select class="f" data-pi-feld="art">${optionenMit(lage!.artOpt, f.art || '')}</select></label>
      ${ein('spieler', 'Spieler')}${ein('feld', 'Feld')}${ein('dauer', 'Dauer in Minuten', 'number')}</div>
    <div class="pi-g2">
      <div style="display:grid;gap:10px">${TEXTE.slice(0, 3).map(([k, l, z]) => `<label>${l}<textarea class="f" rows="${z}" data-pi-feld="${k}">${esc(f[k] || '')}</textarea></label>`).join('')}</div>
      <div class="pi-bild"><span style="font-size:13px">Skizze</span>${e.bild ? `<img src="${e.bild}" alt="Skizze">` : '<p class="note">Keine Skizze erkannt.</p>'}
        <div class="row">${e.bild ? `<button class="btn ghost small" data-pi-bildweg="${i}">Entfernen</button>` : ''}
          ${e.seite && lage!.seiten.has(e.seite) ? `<button class="btn ghost small" data-pi-seite="${i}">${lage!.art === 'bild' ? (/^\d+ Bilder$/.test(lage!.datei) ? `Ganzes Bild ${e.seite} nehmen` : 'Ganzes Bild nehmen') : `Ganze Seite ${e.seite} nehmen`}</button>` : ''}
          <label class="btn ghost small" style="cursor:pointer">Eigenes Bild<input type="file" accept="image/*" hidden data-pi-bild="${i}"></label></div></div>
    </div>
    <div class="pi-g2">${TEXTE.slice(3).map(([k, l, z]) => `<label>${l}<textarea class="f" rows="${z}" data-pi-feld="${k}">${esc(f[k] || '')}</textarea></label>`).join('')}</div>
  </div>`;
}

function zeichnen() {
  const L = lage, box = fenster?.querySelector<HTMLElement>('.pi');
  if (!L || !box) return;
  const kopf = `<div class="pi-kopf"><h2>Übungen aus Datei übernehmen<small>${esc(L.datei)}</small></h2><button class="ib" data-pi-zu="1" aria-label="Schließen" style="font-size:22px;background:none;border:0;cursor:pointer;color:inherit">✕</button></div>`;
  if (L.status !== 'fertig') {
    box.innerHTML = `${kopf}<div class="pi-inhalt">${L.status === 'lesen' ? `<div class="pi-warten"><span class="pi-kreis"></span><span>${esc(L.text)}</span></div>` : `<div class="warnbox">${esc(L.text)}</div>`}</div>
      <div class="pi-fuss"><span class="note"></span><button class="btn ghost" data-pi-zu="1">${L.status === 'fehler' ? 'Schließen' : 'Abbrechen'}</button></div>`;
    return;
  }
  const n = L.liste.filter((e) => e.an).length, fehlt = L.liste.some((e) => e.an && !(e.f.name || '').trim());
  const pos = box.querySelector('.pi-inhalt')?.scrollTop ?? 0, gleicherReiter = box.dataset.reiter === String(L.reiter);
  box.dataset.reiter = String(L.reiter);
  box.innerHTML = `${kopf}
    <div class="pi-reiter" role="tablist">${L.liste.length > 1 ? `<button role="tab" class="${L.reiter === -1 ? 'on' : ''}" data-pi-reiter="-1">Übersicht</button>` : ''}${L.liste.map((e, i) => `<button role="tab" class="${L.reiter === i ? 'on' : ''} ${e.an ? '' : 'aus'}" data-pi-reiter="${i}">${i + 1}. ${esc((e.f.name || 'Ohne Namen').slice(0, 28))}</button>`).join('')}</div>
    <div class="pi-inhalt">${L.reiter === -1 ? uebersicht() : uebungsReiter(L.reiter)}</div>
    <div class="pi-fuss"><span class="note">${fehlt ? 'Bitte jeder Übung einen Namen geben.' : 'Gespeichert wird erst mit „Übernehmen“.'}</span>
      <button class="btn ghost" data-pi-zu="1">Abbrechen</button>
      <button class="btn" data-pi-los="1" ${!n || fehlt ? 'disabled' : ''}>${n === 1 ? '1 Übung' : `${n} Übungen`} übernehmen${L.einheit && n ? ' + Einheit' : ''}</button></div>`;
  if (gleicherReiter) { const inh = box.querySelector('.pi-inhalt'); if (inh) inh.scrollTop = pos; }
}

/** Fußzeile und Reiter-Titel aktualisieren, ohne die Felder neu zu zeichnen (Fokus bleibt). */
function fussAktualisieren() {
  const L = lage!, box = fenster!;
  const n = L.liste.filter((e) => e.an).length, fehlt = L.liste.some((e) => e.an && !(e.f.name || '').trim());
  const los = box.querySelector<HTMLButtonElement>('[data-pi-los]');
  if (los) { los.disabled = !n || fehlt; los.textContent = `${n === 1 ? '1 Übung' : `${n} Übungen`} übernehmen${L.einheit && n ? ' + Einheit' : ''}`; }
  const note = box.querySelector('.pi-fuss .note'); if (note) note.textContent = fehlt ? 'Bitte jeder Übung einen Namen geben.' : 'Gespeichert wird erst mit „Übernehmen“.';
  if (L.reiter >= 0) { const t = box.querySelector<HTMLElement>(`.pi-reiter [data-pi-reiter="${L.reiter}"]`); if (t) t.textContent = `${L.reiter + 1}. ${(L.liste[L.reiter].f.name || 'Ohne Namen').slice(0, 28)}`; }
}

function eingabe(ev: Event) {
  const el = ev.target as HTMLInputElement, L = lage;
  if (!L) return;
  const d = el.dataset;
  if (d.piFeld && L.reiter >= 0) { L.liste[L.reiter].f[d.piFeld] = el.value; fussAktualisieren(); return; }
  if (d.piEname !== undefined) { L.einheitName = el.value; return; }
  if (ev.type !== 'change') return;
  if (d.piAn !== undefined) { L.liste[+d.piAn].an = el.checked; zeichnen(); return; }
  if (d.piEinheit !== undefined) { L.einheit = el.checked; zeichnen(); return; }
  if (d.piBild !== undefined && el.files?.[0]) {
    const i = +d.piBild;
    void bildVerkleinern(el.files[0]).then((url) => { if (lage === L) { L.liste[i].bild = url; zeichnen(); } }).catch(() => void melden('Das Bild konnte nicht gelesen werden.'));
  }
}

function klick(ev: Event) {
  const L = lage, t = ev.target as HTMLElement;
  if (!L) return;
  if (t === fenster) return; // Klick daneben schließt nicht (Eingaben sollen nicht verloren gehen)
  const b = t.closest<HTMLElement>('button, [data-pi-reiter]');
  if (!b) return;
  const d = b.dataset;
  if (d.piZu) { if (L.status !== 'fertig') schliessen(); else void frage('Import abbrechen? Es wird nichts übernommen.', { ja: 'Abbrechen', nein: 'Weiter prüfen' }).then((ok) => { if (ok && lage === L) schliessen(); }); return; }
  if (d.piReiter !== undefined) { L.reiter = +d.piReiter; zeichnen(); return; }
  if (d.piBildweg !== undefined) { L.liste[+d.piBildweg].bild = null; zeichnen(); return; }
  if (d.piSeite !== undefined) { const e = L.liste[+d.piSeite], c = L.seiten.get(e.seite); if (c) { e.bild = ausschneiden(c, { x0: 0, y0: 0, x1: c.width, y1: c.height }); zeichnen(); } return; }
  if (d.piLos) uebernehmen();
}

function uebernehmen() {
  const L = lage!;
  const ex = g<Record<string, unknown>[]>('exercises'), exd = g<Record<string, string[]>>('EXD'), state = g<Record<string, unknown>>('state');
  if (!Array.isArray(ex) || !exd || !state) { void melden('Übungspool nicht gefunden. Bitte die Seite neu laden.'); return; }
  const imgs = (state.imgs && typeof state.imgs === 'object' ? state.imgs : (state.imgs = {})) as Record<string, string>;
  const artStd = (() => { const s = document.createElement('select'); s.innerHTML = L.artOpt; return s.options[0]?.value || s.options[0]?.text || 'Spielform'; })();
  const ids: string[] = [], basis = Date.now();
  L.liste.filter((e) => e.an).forEach((e, i) => {
    const f = e.f, id = 'xn' + (basis + i);
    ex.push({ id, name: (f.name || '').trim().slice(0, 120), ph: f.spielphase || null, pr: f.prinzip || null, kind: f.art || artStd, players: (f.spieler || '').trim() || '–', field: (f.feld || '').trim() || '–', min: Number(/\d+/.exec(f.dauer || '')?.[0]) || 20, src: 'Trainer' });
    exd[id] = [f.ziel || '', f.aufbau || '', f.ablauf || '', f.coaching || '', f.variationen || ''];
    if (e.bild) imgs['ex-' + id] = e.bild;
    ids.push(id);
  });
  const einheit = L.einheit && ids.length > 0, name = L.einheitName.trim() || L.thema || (L.art === 'bild' ? 'Einheit aus Fotos' : L.art === 'word' ? 'Einheit aus Word' : 'Einheit aus PDF');
  schliessen();
  const nach = (hash: string) => { if (location.hash === '#' + hash) { const r = g<() => void>('render'); if (typeof r === 'function') r(); } else location.hash = hash; };
  if (einheit) {
    const prs = ex.filter((x) => ids.includes(String(x.id))).map((x) => x.pr).filter(Boolean) as string[];
    // Prinzip nur, wenn die Übungen eins haben – sonst „ohne Prinzip“ (kein Ersatz).
    const pr = prs[0] || null;
    // Spielphase der Einheit nur, wenn alle Übungen dieselbe haben.
    const phs = [...new Set(L.liste.filter((e) => e.an).map((e) => e.f.spielphase || ''))];
    state.nu = { name, ph: phs.length === 1 && phs[0] ? phs[0] : null, pr, ex: ids, date: '' };
    state.nuPhase = 'alle';
    state.flash = `${ids.length} Übungen sind jetzt im Übungspool. Hier die Einheit prüfen, Prinzip und Training wählen und speichern.`;
    nach('einheit-neu');
  } else {
    state.trainTab = 'uebungen';
    state.flash = `${ids.length === 1 ? '1 Übung' : `${ids.length} Übungen`} aus ${L.art === 'bild' ? (/^\d+ Bilder$/.test(L.datei) ? 'den Bildern' : 'dem Bild') : L.art === 'word' ? 'dem Dokument' : 'dem PDF'} in den Übungspool übernommen.`;
    nach('training');
  }
}
