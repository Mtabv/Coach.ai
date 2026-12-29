import sys
p = sys.argv[1]; s = open(p).read()
def rep(a, b, count=1):
    global s
    assert a in s, a[:110]
    s = s.replace(a, b) if count == 0 else s.replace(a, b, count)

# ---- Spieler-App: Reiter „App“ mit den Regeln (Absagefrist usw.), Fristen live aus den Einstellungen ----
rep("['analytics','Analytics',pv.analyticsTeam||pv.analyticsSelf]].filter(t=>t[2]);",
    "['analytics','Analytics',pv.analyticsTeam||pv.analyticsSelf],['app','App',true]].filter(t=>t[2]);")
rep("    analytics: () => `<div class=\"ptabs\">", "    app: () => pvRegeln(),\n    analytics: () => `<div class=\"ptabs\">")
rep("function pvKalender() {", r"""/** Absagefrist in Worten, z. B. „bis 6 Stunden vor Beginn“. */
function fristText(t) {
  const d = (settings.deadline || {})[t] || {};
  if (d.mode === 'hours') return `bis ${+d.val || 0} ${+d.val === 1 ? 'Stunde' : 'Stunden'} vor Beginn`;
  if (d.mode === 'sameday') return `bis ${d.val || '00:00'} Uhr am Tag selbst`;
  if (d.mode === 'prevday') return `bis ${d.val || '00:00'} Uhr am Vortag`;
  return 'bis Beginn';
}
function pvRegeln() {
  const naechst = t => events.filter(e => e.type === t && e.date >= TODAY).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))[0];
  const bsp = [['tr', 'Training'], ['gm', 'Spiel'], ['ev', 'Event']].map(([t, l]) => { const e = naechst(t);
    return `<li><b>${l}:</b> ${fristText(t)}${e ? `<br><span class="note">Nächstes ${l === 'Event' ? 'Event' : l}: ${t === 'gm' ? esc(gameTitle(e)) : t === 'ev' ? esc(e.title) : 'Training'} am ${wochentag(e.date)} ${fmt(e.date)}, ${e.time} Uhr – absagen bis ${fmtDT(deadlineOf(e))} Uhr</span>` : ''}</li>`; }).join('');
  const tel = settings.phone ? ` (${esc(settings.phone)})` : '';
  const abschnitt = (titel, inhalt) => `<details class="pt pw-regel"><summary><b>${titel}</b></summary>${inhalt}</details>`;
  return `<p style="margin:0">So funktioniert 11Plan, und diese Regeln gelten bei uns.</p>
  ${abschnitt('✅ Zu- und Absagen', `<ul class="pw-regeln">
    <li>Du bist bei Trainings und Spielen <b>automatisch dabei</b>. Du musst nur etwas tun, wenn du <b>nicht</b> kannst.</li>
    <li>Absagen geht in der App über „Nicht dabei“, immer <b>mit Grund</b> (${REASONS.join(', ')}). Eine Notiz kannst du dazuschreiben.</li>
    <li><b>Absagefrist</b>, bis dahin kannst du selbst in der App absagen:<ul>${bsp}</ul></li>
    <li><b>Nach der Frist</b> geht Absagen in der App nicht mehr. Du bekommst den Hinweis: <i>„Absagefrist vorbei – bitte beim Trainer anrufen${tel}.“</i> Dann bitte <b>persönlich beim Trainer</b> absagen.</li>
    <li>Deine Absage kannst du bis zur Frist wieder zurücknehmen („Dabei“).</li></ul>`)}
  ${abschnitt('🗓️ Abwesenheiten (Urlaub, Verletzung …)', `<ul class="pw-regeln">
    <li>Bist du länger weg, trag eine <b>Abwesenheit</b> von–bis ein (Start › „Abwesenheit eintragen“). Dann giltst du für alle Termine in dem Zeitraum automatisch als „nicht dabei“, ohne jeden Termin einzeln abzusagen.</li>
    <li><b>Verletzung oder Krankheit</b> sagt alle Trainings und Spiele im Zeitraum ab. <b>Jede andere Abwesenheit</b> (z. B. Urlaub) zusätzlich auch Events und Dienste.</li>
    <li>Den Grund sieht nur das Trainerteam (und die Betreuer). Deine Mitspieler sehen nur, dass du nicht da bist.</li></ul>`)}
  ${abschnitt('🧺 Dienste', `<ul class="pw-regeln">
    <li>Deine Dienste (z. B. Materialdienst) siehst du unter „Dienste“, auf der Startseite und im Kalender (★).</li>
    <li>Ein Materialdienst für eine Woche gilt an allen Trainings- und Spieltagen dieser Woche.</li>
    <li>Kannst du nicht, <b>gib den Dienst ab</b> an jemanden, der an dem Tag da ist. Er bekommt eine Mitteilung.</li>
    <li>Offene Plätze kannst du mit „Ich übernehme“ selbst übernehmen.</li>
    <li>Um <b>15 Uhr</b> am Diensttag kommt eine Erinnerung. Bist du an dem Tag abwesend und hast den Dienst nicht abgegeben, wird er um <b>17 Uhr automatisch</b> an einen anwesenden Mitspieler vergeben. Ihr beide bekommt eine Mitteilung.</li></ul>`)}
  ${abschnitt('🚗 Fahrgemeinschaften', `<ul class="pw-regeln">
    <li>Für Auswärtsspiele: Wer fährt, bietet Plätze an. Wer eine Mitfahrt braucht, trägt sich als suchend ein.</li>
    <li>Fahrer nehmen Suchende mit, beide sehen dann, wer mit wem fährt.</li>
    <li>Treffpunkt und Ziel kommen aus der Spielvorbereitung des Trainers.</li></ul>`)}
  ${abschnitt('⚽ Spieltag', `<ul class="pw-regeln">
    <li>Unter „Spiel“ stehen Anstoß, Treffpunkt und Kleidung. Der <b>Zeitplan</b> erscheint, sobald der Treffpunkt feststeht.</li>
    <li>Das <b>Spieltagsdossier</b> zum Gegner gibt der Trainer vor dem Spiel frei. Bitte vor dem Spiel anschauen.</li></ul>`)}
  ${abschnitt('🔔 Benachrichtigungen und App', `<ul class="pw-regeln">
    <li>Schalte die Benachrichtigungen ein, dann bekommst du Dienste, Fahrgemeinschaften, Erinnerungen und Nachrichten vom Trainer direkt aufs Handy.</li>
    <li>Am besten 11Plan als App auf den Home-Bildschirm legen (iPhone: „Teilen“ › „Zum Home-Bildschirm“, Android: Menü › „App installieren“).</li>
    <li>Mit „In meinen Kalender übernehmen“ (unter Kalender) erscheinen alle Termine in deinem Handykalender.</li></ul>`)}
  ${abschnitt('🔒 Dein Zugang und deine Daten', `<ul class="pw-regeln">
    <li>Dein Link ist <b>persönlich</b>. Bitte nicht weitergeben. Neues Handy oder Link weg? Der Trainer schickt dir einen neuen, der alte gilt dann nicht mehr.</li>
    <li>Das Trainerteam sieht, ob und wann du 11Plan zuletzt genutzt hast und ob du das Spieltagsdossier geöffnet hast, nicht was du dir sonst anschaust.</li>
    <li>Deine Zu- und Absagen, Abwesenheiten und Dienste sieht das Trainerteam.</li></ul>`)}`;
}
function pvKalender() {""")
rep(".pw-liste { display: grid;", """.pw-regel summary { cursor: pointer; list-style: none; } .pw-regel summary::-webkit-details-marker { display: none; }
.pw-regel summary::after { content: '›'; float: right; color: var(--muted); transition: transform .15s; } .pw-regel[open] summary::after { transform: rotate(90deg); }
.pw-regeln { margin: 0; padding-left: 18px; display: grid; gap: 7px; font-size: 14px; line-height: 1.4; } .pw-regeln ul { margin: 6px 0 0; padding-left: 16px; display: grid; gap: 6px; }
.pw-liste { display: grid;""")
open(p, 'w').write(s)
