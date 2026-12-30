# Server-Betrieb, Version 1 (Trainerteam)

11Plan läuft auf einem eigenen Hetzner-Server, getrennt vom Server mit dem digitalen Assistenten. Die Schritt-für-Schritt-Anleitung zum Einrichten steht in `docs/hetzner-anleitung.html`.

## Servergröße

Hetzner Cloud **CPX22** (2 vCPU, 4 GB RAM). Der Server baut bei jedem Update die App selbst; mit 2 GB (CPX12) kann das knapp werden. Hochstufen geht später in der Cloud Console unter „Rescale“ mit einem Neustart.

## Bausteine

| Container | Aufgabe | Von außen erreichbar |
|---|---|---|
| `caddy` | HTTPS mit automatischem Zertifikat für die eigene Domain | ja, Port 80 und 443 |
| `app` | Oberfläche, Login, gemeinsamer Datenstand (SQLite), Weiterleitung zum Datendienst | nein, nur über Caddy |
| `datendienst` | Abruf von fussball.de und FuPa mit Zwischenspeicher | nein |
| `teamzentrale` | baut die Teamzentrale mit den aktuellen Daten | nein |
| `sprachdienst` | Diktieren: Sprachaufnahme in Text (Whisper, läuft auf dem eigenen Server) | nein |

Alle Dateien liegen in `deploy/`. Die Einstellungen stehen in `deploy/.env`, die nur auf dem Server existiert (Vorlage: `deploy/.env.beispiel`).

## Teamzentrale

Nach der Anmeldung zeigt 11Plan die Teamzentrale mit den echten Daten der Mannschaft. Der Container `teamzentrale` baut sie **alle 6 Stunden selbst neu** (`deploy/teamzentrale-bauen.sh` mit `prototype/bauen.sh`):

1. Spielplan, Ergebnisse, Tabelle, Spielberichte und Kader über den internen Datendienst (fussball.de, FuPa).
2. Auswertungen, Fahrzeiten (OpenStreetMap), Fotos und Wappen.
3. Fertige Seite nach `/daten/teamzentrale.html` im Daten-Volume der App. Schlägt ein Lauf fehl, bleibt die bisherige Seite.

**Nur Neues laden:** Jeder Lauf holt Tabelle, Spielplan und FuPa-Kader neu (je ein Abruf) und nur die Spielberichte von Spielen, die seit dem letzten Lauf gespielt wurden, dazu die noch offenen Spieltage. Alte Spielberichte, Fotos, Wappen, Vereinssuche und Fahrzeiten liegen im Zwischenspeicher (`/arbeit/real/raw.json`, `/arbeit/real/cache.json`). Ein normaler Lauf dauert damit Sekunden statt Minuten; ein Lauf ohne Zwischenspeicher liefert nachweislich dieselben Daten.

**Nach dem Abpfiff:** Zwei Stunden nach Anstoß gilt ein Spiel als gespielt (Nachbereitung statt Vorbereitung), auch wenn fussball.de noch nichts hat. Solange Ergebnis oder Spielbericht fehlen oder unvollständig sind (Abpfiff, beide Aufstellungen, alle Torschützen), fragt der Server alle 15 Minuten nach statt alle 6 Stunden. Der Knopf „Daten aktualisieren“ legt `/daten/neu-bauen` ab; der Bau-Container startet dann sofort, die Seite lädt danach von selbst neu.

**Selbstkontrolle:** Der Datendienst prüft sich jede Minute selbst (`deploy/datendienst-start.sh`). Antwortet er dreimal nicht, beendet er sich und Docker startet ihn neu. `docker compose ps` zeigt für `app` und `datendienst` „healthy“ oder „unhealthy“.

**Datenstand:** Unten in der Seitenleiste steht „Daten von fussball.de und FuPa: heute 13:04“. Ist der letzte erfolgreiche Lauf älter als einen Tag, erscheint dort ein Hinweis.

Die Seite enthält Namen und Fotos und liegt deshalb **nur auf dem Server**, nie im Repository. Datum, Woche, nächstes Spiel und nächstes Training richten sich nach dem aktuellen Tag.

**Einmalig** braucht der Container das Mannschaftsprofil (Zeitplan am Spieltag, Spielkleidung, Wappen):

```bash
# Auf dem Laptop
scp ~/Downloads/seed-state-all.json root@116.203.28.104:/root/
# Auf dem Server
cd /opt/coachai/deploy && docker compose cp /root/seed-state-all.json teamzentrale:/arbeit/seed-state-all.json
```

Nützlich:

```bash
docker compose logs -f teamzentrale     # Was macht der Bau gerade?
docker compose restart teamzentrale     # Sofort neu bauen, z. B. direkt nach einem Spiel
```

Der Server passt die Seite beim Ausliefern an: dunkler Modus, Schriften vom eigenen Server, Kontomenü mit „Trainer einladen“ und „Abmelden“. Solange noch keine Seite gebaut ist, erscheint die ältere Oberfläche.

### Menü (Symbolleiste und Reiter)

Links eine schmale Symbolleiste mit den Bereichen, oben eine feste Kopfzeile mit allen Reitern des Bereichs (Patches `r85`, `r86`). Die Reiterzeilen auf den Seiten selbst sind ausgeblendet.

| Symbol | Reiter oben | „+ Neu“ |
|---|---|---|
| Dashboard | Übersicht · Kalender | Termin |
| Training | Aktuell · Trainingseinheiten · Übungspool · Periodisierung | Übung, Trainingseinheit, Termin |
| Spiele | Spieltag · Nachbereitung | – |
| Team | Kader · Kommunikation · Spielergespräche · Trainerteam | Spielergespräch |
| Methodik | Spielidee · Taktiktafeln | Prinzip, Taktiktafel |
| Analytics | Mannschaft · Spieler · Spielervergleich | – |
| Einstellungen (unten) | Training · Zu- und Absagen · Spieltag und Dossier · Mannschaft · Spielersicht · Spielergespräche · Benachrichtigungen · Datenquellen · Änderungen · Spielersicht (Vorschau) | – |

- Ein Symbol führt zum zuletzt besuchten Reiter des Bereichs. Alle alten Links gelten weiter.
- Kopfzeile bleibt beim Scrollen oben (am Computer); die Werkzeugleiste der Taktiktafel klebt direkt darunter.
- **Suche** (Strg+K bzw. ⌘K) über Seiten, Reiter, Spieler, Übungen, Einheiten und Spiele.
- **Offene Aufgaben** (rote Zahlen an Symbol und Reiter, Liste auf dem Dashboard unter dem Wochenstreifen; beim Drüberfahren über die Zahl steht, was offen ist):
  - Spiele: Nachbereitung offen (gespielte Spiele der letzten 3 Wochen); ab 2 Tage vor dem nächsten Spiel die Spielvorbereitung, solange sie nicht eingetragen oder das Dossier abgeschlossen ist.
  - Training: ab einem Tag vorher, solange keine Einheit geplant ist.
  - Team: Gesprächsimpulse, geplante Spielergespräche, laufende Gesprächsrunden.
  - Einstellungen: Auswärts- oder Aufwärmkleidung fehlt (für das Dossier).
- **Liste im Dashboard** (Patch `r88`): oben eigene Aufgaben, dann Spiele, Training, Team, Einstellungen. Die Gesprächsimpulse stehen gebündelt darunter als eine aufklappbare Zeile „Gesprächsimpulse“ (höchstens 5), damit sie den Rest nicht verdrängen.
- **Eigene Aufgaben**: „+ Aufgabe“ in der Liste oder „+ Neu › Aufgabe“ im Dashboard; Titel und optional „fällig am“. Ab dem Fälligkeitstag (oder sofort, ohne Datum) zählen sie mit roter Zahl am Dashboard-Symbol, spätere stehen unter „Später fällig“. Abhaken mit dem Kästchen, löschen mit ×. Gespeichert in `state.eigeneAufgaben` (für das ganze Trainerteam). Auch über 11Plan KI: „Erinner mich am Montag, Trikots zu bestellen“ → Vorschlag `aufgabe_anlegen`, mit „Übernehmen“ bestätigen (keine Frage nach einer Team-Nachricht).
- **Gesprächsimpulse pausieren** (z. B. Winterpause): in der Gruppe im Dashboard oder unter Kommunikation › Übersicht ein Datum wählen; bis einschließlich diesem Tag gibt es keine Impulse und keine Zahlen dafür. „Wieder anzeigen“ hebt die Pause auf. Ohne Pause gilt weiter: immer die 5 wichtigsten; weggeklickte kommen nach 21 Tagen wieder, wenn der Anlass noch besteht.
- **Wo genau?** (Patch `r87`) Auf den Seiten einer offenen Aufgabe ist der Kasten, in dem etwas fehlt, rot-orange umrandet (Farbe der Zahl), z. B. „Spielkleidung Auswärts“, die fehlenden Folien der Gegnervorbereitung, Noten oder Fragebogen der Nachbereitung, die Trainingskarte, der Gesprächsimpuls. Ein Klick auf eine Aufgabe im Dashboard springt genau zu diesem Kasten, lässt ihn kurz aufleuchten und setzt den Cursor ins erste leere Feld.
- **Unterseiten** (Übung, Einheit, Training, Spiel, Spieler, Gespräch) haben oben einen Pfad und, sobald es eine vorige Seite in 11Plan gibt, „‹ Zurück“. Beim Gespräch zeigt der Pfad, woher man kam (Kommunikation, Spielergespräche, Kader, Dashboard).
- Dashboard: Wochenstreifen, Offene Aufgaben, Erkenntnisse aus den Zahlen, dann Spiel, Training, Kommunikation, Trainerteam.
- „Konto“ unten in der Leiste: Angemeldet als, Kalender abonnieren, Abmelden, Datenstand (gelber Punkt, wenn die Daten von fussball.de/FuPa älter als ein Tag sind).
- Betreuer sehen nur die Bereiche und Reiter, die sie öffnen dürfen, und kein „+ Neu“. Am Handy stehen die Bereiche oben in einer wischbaren Zeile.

### Spieltagsdossier als Reiter der Spielvorbereitung

Die Spielvorbereitung hat die Reiter „Gegnervorbereitung“, „Aufstellung“ und „Dossier“. Der Reiter „Dossier“ zeigt das Spieltagsdossier (`/?dossier=1&tz=<Spiel>`) eingebettet, ohne eigenes Fenster und ohne eigene Kopfzeile, in drei Schritten: Daten von fussball.de laden, Folien ansehen und anpassen, abschließen und exportieren (PDF über die Druckansicht, PowerPoint).

- Das Dossier übernimmt bei jedem Öffnen, was in der Gegnervorbereitung steht (`src/ui/zugang/vorbereitung.ts`): Gegnerbeobachtung und Plan nach Spielphasen (gleiche Frage-Kennungen), drei Botschaften (je Zeile eine), Leitmotiv, Merksätze (leer = keine), Kleidung und Kader. Leere Felder ändern im Dossier nichts. Den eigenen Fragebogen des Dossiers gibt es eingebettet nicht mehr.
- „Spieltagsdossier abschließen“ am Ende der Gegnervorbereitung springt direkt zum Abschluss. Der Abschluss friert die Version ein und meldet ihn an die Teamzentrale (`postMessage`, nur gleiche Adresse); dort steht dann „Dossier ✓“ und das Spiel gilt als vorbereitet.
- Damit das Einbetten klappt, erlaubt Caddy Rahmen nur von der eigenen Adresse (`X-Frame-Options SAMEORIGIN`).
- Daten je Spiel: Hinter dem Spieltitel steht „✓ Daten geladen · Stand“ mit „aktualisieren“ oder „Daten noch nicht geladen – jetzt laden“. Geladen wird über das Dossier (unsichtbar im Hintergrund, `&laden=1`); es meldet den Stand erst, wenn er auf dem Server gespeichert ist. Beim ersten Öffnen lädt das Dossier die Daten selbst.
- Wappen: Die Teamzentrale ordnet die FuPa-Wappen über den Vereinsnamen zu (Abkürzungen wie „KS“, „Eintr.“), nicht über den Tabellenplatz – FuPa und fussball.de sind oft unterschiedlich weit.
- Den Startstand (Mannschaftsprofil) legt der Container `teamzentrale` als `/daten/dossier-start.json` ab, solange auf dem Server noch kein Dossier-Stand gespeichert ist.

### Speichern in der Teamzentrale

`src/teamzentrale/sync.ts` wird in die Seite eingebunden und speichert die Eingaben als Dokument `teamzentrale` auf dem Server (`/api/dokumente/teamzentrale`, die letzten 50 Stände bleiben erhalten):

- Etwa 1,5 Sekunden nach einer Änderung wird gespeichert; der Stand steht unten in der Seitenleiste.
- Alle 15 Sekunden und beim Zurückkehren in den Tab werden Änderungen der anderen Trainer geholt. Während jemand tippt, wartet der neue Stand, bis das Feld verlassen wird.
- Haben zwei Trainer gleichzeitig gespeichert, werden beide Änderungen zusammengeführt (`src/teamzentrale/merge.ts`). Nur wenn beide genau dieselbe Angabe unterschiedlich geändert haben, gilt die zuletzt gespeicherte.
- Kommt eine neue Datei mit neueren Daten von fussball.de und FuPa, bleiben die Eingaben erhalten und werden über die neuen Daten gelegt.

### Wer hat was geändert?

`src/teamzentrale/autoren.ts` merkt sich bei jedem Speichern, welche Einträge **der angemeldete Trainer** seit dem letzten Abgleich geändert hat (Texte, Noten, Bewertungen, Trainingseinheiten, Übungen, Kader je Spiel …), und legt Name und Zeit in `state.autoren` ab. Änderungen des anderen Trainers kommen mit dessen Stempel herein. Anzeige: farbiger Rand am Feld und „✎ Name · Zeit“ darunter, „Zuletzt bearbeitet von … am … um …“ in Training und Übung, Name mit Farbpunkt an den Trainingskarten in Kalender und Dashboard, Farb-Legende in der Seitenleiste. Vorbelegungen der Seite (z. B. Kleidung, Gesprächsanlass) zählen nicht als Änderung.

### Neue Daten nach einem Spiel

Gesprächsimpulse und KI-Erkenntnisse werden aus den Daten des letzten Baus berechnet. Die Seite fragt alle 5 Minuten nach, ob der Server neu gebaut hat; dann erscheint „Neue Daten … – Jetzt neu laden“, und beim nächsten Zurückkehren zur Seite lädt sie selbst neu, wenn alles gespeichert ist. Noten aus den Nachbereitungen zählen für die Impulse „zuletzt schwächere/starke Noten“. Die KI-Erkenntnisse gehören zum nächsten Spiel: Beim nächsten Gegner wird neu ausgewählt, Handänderungen verfallen. „Gespräch nicht nötig“ blendet einen Impuls für drei Wochen aus. Weitere Anlässe: Note 5 oder schlechter in einem Spiel der letzten drei Wochen (höchste Priorität), Gruppengespräche mit Abwehr (viele Gegentore), Angriff (wenig oder viele Tore), Mannschaft (Niederlagen- oder Siegesserie, späte Gegentore). Damit immer mindestens vier Impulse da sind, gibt es Ersatz-Anlässe: kurze Mannschaftsrunde nach dem letzten Spiel und Feedback-Gespräche mit Stammspielern ohne Gespräch in den letzten 60 Tagen. Angezeigt werden die fünf wichtigsten; wird einer weggeklickt, rückt der nächste nach.

### Rollen: Trainer, Betreuer, Spieler

- **Trainer** (Rolle `trainer`): alles. Laden ein über „Trainer einladen“ / „Betreuer einladen“ in der Seitenleiste.
- **Betreuer** (Rolle `betreuer`, Einladung wie Trainer, Passwort): Kalender, Training (nur ansehen), Kader, Spielersicht. Der Server liefert ihm das Dokument ohne Noten, Bewertungen, Gespräche, Spieltagstexte und Bearbeitungsstempel (`server/src/rollen.ts`, `betreuerSicht`) und übernimmt beim Speichern nur Termine (ohne Trainingsplanung), Dienste, Abwesenheiten, Anwesenheit, Gäste, Fahrgemeinschaften und Mitteilungen (`betreuerUebernehmen`). Kein Zugriff auf das Spieltagsdossier.
- **Teammanager** ist der Anzeigename der Rolle `betreuer` (intern unverändert). Zusätzlich zu oben: Reiter Spiele › „Dossiers“ (alle freigegebenen Dossier-PDFs), in der Kaderliste „Nachricht an Spieler“ (an alle oder eine Auswahl, in der Spieler-App und per Push). Im Dashboard nur Aufgaben, die er selbst erledigen kann. Die App-Nutzung der Spieler sieht er nicht (Reiter ausgeblendet, `GET /api/spieler/links` nur für Trainer).
- **Vorstand** (Rolle `vorstand`, Einladung unter Einstellungen › Team & Zugänge, Patch `r97`): nur lesen, Start im Kalender. Sieht Dashboard › Kalender (Trainings antippen zeigt Ablauf und Teilnahme, ohne Nachbereitung, Gastspieler-Formular und Änderungsknöpfe), Spiele › Dossiers, Team › Kader (ohne Dienste und Ø Note, kein Spielerprofil), Analytics komplett ohne Noten und Gespräche, mit Monatsbericht. Methodik und alle anderen Reiter sind ausgeblendet. Alle Bedienelemente außer Blättern, Filtern, Sortieren und Herunterladen sind gesperrt; gespeichert wird nie (`vorstandSicht` in `rollen.ts`: Termine, Spiele, Einheiten, Übungen, Anwesenheit, Abwesenheiten mit Grund ohne Notiz).
  - Konto des Vorstands: nur Kalender abonnieren, Benachrichtigungen, Abmelden und der Datenstand. Einstellungen sind für ihn ausgeblendet; „Daten aktualisieren“ und „zuletzt geändert von“ ebenfalls.
  - Vorschau für Trainer: Einstellungen › Team & Zugänge › „👁 Vorstandsansicht ansehen“ öffnet `/teamzentrale?vorschau=vorstand` in einem neuen Tab. Der Server liefert dort dieselbe gefilterte Sicht wie dem Vorstand (`GET /api/dokumente/teamzentrale?sicht=vorstand`, nur für Trainer), es wird nichts gespeichert. Oben steht ein gelber Balken mit „Vorschau beenden“. Genauso für den Teammanager: „👁 Teammanager-Ansicht ansehen“ öffnet `/teamzentrale?vorschau=teammanager` (Daten über `?sicht=teammanager`, gleiche Sicht wie `betreuerSicht`). Auch dort wird nichts gespeichert, und „Nachricht an Spieler“ verschickt nichts.
- **Monatsbericht** (Analytics › Monatsbericht, Tabelle `monatsberichte`): je Spieler Trainings, anwesend, abgesagt, Quote und Gründe, dazu im Kader, Startelf, eingewechselt, ausgewechselt, Minuten, Tore; darunter die Spiele mit Torschützen und Wechseln. Quelle: Kalender, Zu- und Absagen, Abwesenheiten, abgehakte Anwesenheit, Spielberichte von fussball.de.
  - Datenquelle: Spiele, Aufstellungen, Wechsel, Tore und Minuten laut Spielbericht fussball.de (90 je Spiel ohne Nachspielzeit). FuPa liefert nur, was fussball.de nicht führt: Kaderliste mit Rückennummer, Position und Foto, Vorlagen, Wappen. Steht ein Name im Spielbericht, aber nicht im Kader, bekommt er trotzdem eine eigene Zeile (Name laut Spielbericht).
  - Zeitraum frei wählbar (Von/Bis, Monat, Vormonat, Dieser Monat, Saison). Freigegeben wird weiter je Monat (Karte „Freigabe für den Vorstand (je Monat)“, nur Trainer). Umfasst der Zeitraum einen Monat mit Trainings oder Spielen, der nicht oder nur in einem älteren Stand freigegeben ist, steht über der Auswertung „Achtung: Der Zeitraum umfasst Daten, die noch nicht vom Trainerteam freigegeben sind“ mit den betroffenen Monaten; sonst „Vom Trainerteam freigegeben“. CSV und PDF tragen denselben Hinweis. Die Prüfhinweise zur Datenlage sieht nur das Trainerteam.
  - Wettbewerbe anhakbar (Liga, Pokal, Freundschaftsspiele; dieselbe Auswahl wie in Analytics). Sie wirken nur auf die Spiele; Trainings zählen immer. Freigegeben wird je Monat immer mit allen Spielen.
  - Umschalter „Kadersicht“ (ein Wert je Spieler für den ganzen Zeitraum) und „Wochensicht“ (je Kalenderwoche Montag bis Sonntag: Trainings, Spiel mit Gegner und Ergebnis, je Spieler Trainings, Quote, Gründe, Kader, Startelf, Wechsel, Minuten, Tore). CSV und PDF folgen der gewählten Sicht (der Excel-Knopf nennt sie); auf breiten Bildschirmen bleibt die Leiste mit Zeitraum, Wettbewerben, Sicht, Export und Freigabestand beim Scrollen oben; die Wochen-CSV hat eine Zeile je Spieler und Woche mit KW, von, bis und Spiel.
  - Für den Vorstand heißt der Bereich „Dashboard“ „Kalender“.
  - Hinweise zur Datenlage vor der Freigabe: Trainings ohne abgehakte Anwesenheit, Spiele ohne Aufstellung.
  - Ab dem 1. des Folgemonats steht im Dashboard „Monatsbericht … für den Vorstand freigeben“. Mit „Für den Vorstand freigeben“ bestätigt der Trainer, dass die Daten vollständig und korrekt sind; dann wird der Stand gespeichert (`PUT /api/monatsberichte/JJJJ-MM`) und der Vorstand bekommt einen Push „Neue Auswertung … ist da“. Später geänderte Daten zeigen „seit der Freigabe geändert“ und lassen sich erneut freigeben; die Freigabe lässt sich zurücknehmen.
  - Herunterladen: „Excel (CSV)“ (Semikolon, öffnet in Excel) und „PDF / Drucken“ (Druckansicht, als PDF speichern). Der Vorstand sieht genau den freigegebenen Stand.
  - Push für Trainer, Teammanager und Vorstand: unter dem Konto „🔔 Benachrichtigungen“ auf dem jeweiligen Gerät einschalten.
- **Spieler** (Rolle `spieler`, an den Kader gebunden über `users.pid`): kein Passwort, sondern ein persönlicher Link `https://11plan.de/s/<token>` (Team › „App-Nutzung“ oder im Spielerprofil: Link erzeugen, per WhatsApp schicken, neuer Link macht den alten und alle Anmeldungen ungültig, sperren). Anmeldung gilt ein Jahr. Der Spieler sieht nur die Spieler-App; der Server liefert eigene Abwesenheiten mit Grund, bei anderen nur „abwesend“, nur eigene Mitteilungen (`/api/spieler/stand`). Ändern geht nur über einzelne Aktionen (`/api/spieler/aktion`: Zu-/Absage, Abwesenheit, Dienst nehmen/austragen/abgeben, Fahrgemeinschaft, Mitteilung gelesen).
- **App-Nutzung** (Team › Reiter „App-Nutzung“ und Karte im Spielerprofil, nur Trainer und Co-Trainer; `server/src/nutzung.ts`, Patch `r90`): je Spieler Link erzeugt, Link erstmals geöffnet, zuletzt aktiv, aktive Tage der letzten 4 Wochen (Kästchen), Benachrichtigungen an/aus, als App installiert. Ampel: grün aktiv in den letzten 7 Tagen, gelb 8–21 Tage, rot Link nie geöffnet oder länger weg, grau noch kein Link. „Neuer Link“ / „Link erzeugen“ und Sperren direkt dort.
  - Gemessen wird nur, ob und wann jemand die App nutzt (höchstens alle 15 Minuten ein Eintrag „zuletzt aktiv“, je Tag ein Eintrag „war da“, 120 Tage aufbewahrt), nicht welche Seiten. Gezählt wird nur, wenn die App sichtbar ist. In der Spieler-App steht das in einem Satz unter der Ansicht.
  - Wer seinen Link vor dem Einbau geöffnet hat, steht als „angemeldet (vor Beginn der Messung)“ da, bis er die App wieder nutzt.
  - Offene Aufgabe im Dashboard: „N Spieler haben den App-Link noch nicht geöffnet“, wenn ein Link seit 3 Tagen ungeöffnet ist.
- **Spieler-App › Kalender** (Patch `r93`): oben „Termine | Monat“. Monat: Kalender zum Durchblättern mit Trainingsthema (wenn in Spielersicht freigegeben), Spielen mit Wappen, Events und eigenen Diensten (★); Antippen eines Tages zeigt die Einzelheiten darunter.
- **Beim Öffnen der Teamzentrale** bleibt der Inhalt verborgen, bis der gespeicherte Stand geladen ist (Server fügt `#tz-laden` ein, `sync.ts` entfernt es; spätestens nach 10 Sekunden). Vorher blitzten kurz die Daten aus der Datei auf („Geistereinheiten“).
- **Wer das Spieltagsdossier geöffnet hat** (Patch `r91`, Tabelle `dossier_gelesen`, `GET /api/dossier-gelesen` nur Trainerteam): Öffnet ein Spieler das freigegebene Dossier-PDF, merkt sich der Server erstes und letztes Öffnen und wie oft. Der Kasten in der Spielvorbereitung zeigt „geöffnet von X von Y verfügbaren Spielern“ mit drei Listen: Geöffnet, Noch nicht, Nicht verfügbar.
  - Verfügbar heißt: am Spieltag aktiv, keine Abwesenheit oder Verletzung eingetragen und nicht abgesagt. Wer nicht verfügbar ist, zählt nicht mit.
  - „Erinnern“ schickt nur den verfügbaren Spielern, die es noch nicht geöffnet haben, eine Nachricht (Text änderbar) in der Spieler-App und per Push, wenn eingeschaltet.
  - Ab dem Tag vor dem Spiel steht im Dashboard „N Spieler haben das Dossier noch nicht geöffnet“. Im Spielerprofil: „Spieltagsdossiers geöffnet: X von Y“.
- Datenbank: Migration 3 baut die Tabelle `users` um (Rollen, `pid`) und legt `zugangslinks`, `push_abos`, `erledigt` an. Vor jedem Umbau liegt eine Sicherung `coachai.db.vor-vN` im Datenordner.

### Push und Zeitplan

- Web Push mit eigenen Schlüsseln (`/daten/vapid.json`, erzeugt der Server beim ersten Start), Service Worker `public/sw.js`, App-Beschreibung `public/manifest.webmanifest`. In der Spieler-App „🔔 Benachrichtigungen einschalten“; auf dem iPhone nur, wenn 11Plan über „Zum Home-Bildschirm“ geöffnet wird (iOS 16.4+).
- Jede neue Mitteilung im Dokument (Dienst zugewiesen oder übergeben, Fahrgemeinschaft) geht als Push an den betroffenen Spieler.
- Zeitplan im Server (jede Minute, Uhrzeit Europe/Berlin): **15 Uhr** Erinnerung an heutige Dienste (bei Abwesenheit: „noch nicht umgelegt“), **17 Uhr** Dienste von Abwesenden automatisch an einen anwesenden Spieler (fest je Dienst und Tag), mit Mitteilung und Push an beide. Jeweils einmal am Tag (`erledigt`). Die Seite springt bei Trainern ab 17:05 als Rückfall ein.

### Spielersicht (Vorschau)

Unter „Spielersicht (Vorschau)“ sehen Trainer die Handy-Ansicht eines Spielers („Vorschau als“ wählt den Spieler). Reiter: **Start** (Wochenkalender mit Terminen und eigener Zu-/Absage, Dienste über die ganze Woche wie der Materialdienst oben, Dienste an Terminen am Tag, Schnelleinstieg „Abwesenheit eintragen“, Hinweis auf die eigene Mitfahrt), Termine, **Mitfahrten** (zu den nächsten zwei Auswärtsspielen: Mitfahrt anbieten mit Plätzen und Abfahrt, Mitfahrt suchen, Fahrer nimmt Suchende mit; gespeichert in `state.rides`), Dienste, Kalender, Spiel, Analytics. Ohne Antwort gilt „dabei“. Eigene Zugänge für Spieler (Rollen Spieler/Betreuer) gibt es noch nicht; Aktionen in der Vorschau werden echt gespeichert.

### Mitfahrten (Trainer und Teammanager)

In Spiele › Spieltag hat jedes kommende Auswärtsspiel den Knopf „🚗 Mitfahrten“ (mit Anzahl Suchender bzw. Fahrer). Er öffnet `#mitfahrten` für dieses Spiel (`state.mfGame`, nur Ansicht). Die Seite zeigt Treffpunkt, Ziel, Fahrer mit Plätzen und Abfahrt, Mitfahrer, Suchende, „Kommt selbst hin“ und wer noch nicht eingetragen ist. Wer in Frage kommt: der Spieltagskader, solange keiner steht, alle, die nicht abgesagt haben. Trainer und Teammanager können Fahrer eintragen, Plätze und Abfahrt ändern, Suchende einem Fahrer zuteilen (beide bekommen eine Nachricht in der App) und alle Offenen erinnern (Nachricht in der App, Push wie bei „Nachricht an Spieler“). In der Woche vor dem Spiel erscheint eine Aufgabe, solange jemand sucht. Daten wie in der Spieler-App: `state.rides[gid]` mit `fahrer`, `suche`, neu `selbst` und `erinnert`. Der Teammanager sieht unter Spieltag nur die Spiele und den Mitfahrten-Knopf, keine Spielvorbereitung.

### Dienste beim Termin

Im Fenster „Termin anlegen“ (Trainer und Teammanager) hat jeder Dienst eine Auswahl „Gleich einteilen“: Spieler, die an dem Tag da sind, als Kästchen; Abwesende sind ausgegraut. Eingeteilte bekommen eine Nachricht in der App (mit Push). Ist das Häkchen „Anfrage an alle anderen schicken“ gesetzt (Standard) und sind Plätze frei, bekommen alle anderen, die da sind, die Nachricht „Hilfe gesucht“ und können den Dienst in der App übernehmen. In der Dienste-Tabelle (Kader) gibt es für offene Dienste „Anfrage schicken“ bzw. „Nochmal anfragen“ (`angefragt` am Dienst).

### Motivations-Banner (Spieler-App)

In Einstellungen › Spielersicht legt das Trainerteam ein Banner an: Überschrift, Text, Knopf, Danke-Text (`{vorname}` wird ersetzt) und Bild (Standard: Vereinswappen; ein eigenes Bild wird auf 512 px verkleinert). Solange nichts eingestellt ist, ist das Start-Banner („Klassenerhalt. Jetzt.“, Kennung `m-start`) eingeschaltet. In „Spielersicht (Vorschau)“ steht darüber eine Leiste mit „Banner ansehen“ und „Ändern“. Ist es eingeschaltet, erscheint es beim Öffnen der Spieler-App im Vollbild. Ein Tipp auf den Knopf zeigt kurz Haken und Konfetti, danach kommt das Banner bei diesem Spieler nicht wieder. „Später“ blendet es bis zum nächsten Öffnen aus. Es gibt keinen Push. „Als neues Banner starten“ vergibt eine neue Kennung: Alle sehen es wieder, der Zähler beginnt bei 0. Gespeichert in `state.motivation` und `state.motivationDabei[id][pid]` (Zeitpunkt). Spieler bekommen nur das aktive Banner und ihren eigenen Haken (`dabei`), nie die Liste der anderen. Code: `src/teamzentrale/motivation.ts`, Aktion `motivationDabei` in `server/src/rollen.ts`.

### Diktieren

Pro Eingabemaske gibt es **ein** Mikrofon („Diktieren“, oben rechts auf der Seite bzw. im Kopf eines offenen Dialogs): antippen, alles für diese Seite am Stück erzählen, „Fertig“. Whisper macht Text daraus, die KI (siehe unten) verteilt ihn auf alle Textfelder der Maske; Textfelder bekommen den Text angehängt, einzeilige Felder werden nur gefüllt, wenn sie leer sind. Ohne KI-Schlüssel landet der Text im zuletzt benutzten Feld. In „Übung erfassen“ heißt der Knopf „Ganze Übung diktieren“ und kennt die Felder genauer. Karten mit Auswahlfeldern bekommen einen eigenen Knopf, zuerst „Noten diktieren“ in der Nachbereitung (Note 1–6 und Begründung je Spieler, z. B. „Max Muster eine Zwei, sicher im Aufbau“). Gemeinsamer Code: `src/sprache/aufnahme.ts`, `src/sprache/maskenKi.ts`; Teamzentrale `src/teamzentrale/maskenDiktat.ts`, Dossier `src/ui/sprache/MaskenDiktatKnopf.tsx`.

- Die Aufnahme geht über `/api/sprache` (nur angemeldet) an den Container `sprachdienst` (`tools/sprachdienst/`, faster-whisper). Sie verlässt den Server nicht und wird nicht gespeichert; es gibt kein Protokoll mit Inhalten.
- Modell: `small` (etwa 460 MB, einmal beim ersten Start geladen und im Volume `sprach-modelle` abgelegt). Anderes Modell über `WHISPER_MODELL` in `deploy/.env`: `base` ist schneller, `medium` genauer, braucht aber deutlich mehr Speicher.
- Speichergrenze des Containers 2 GB. Das Modell wird mit einer eigenen Sperre geladen (früher konnte es beim Start doppelt geladen werden, dann beendete Docker den Container wegen Speichermangels und die App meldete „Sprachdienst nicht erreichbar“).
- Das Modell belegt im Betrieb etwa 0,8 GB Arbeitsspeicher und wird nach 20 Minuten ohne Diktat wieder freigegeben. 30 Sekunden Sprache brauchen je nach Serverauslastung etwa 10 bis 20 Sekunden.
- Damit Namen richtig geschrieben werden, schickt die Seite die Spielernamen aus dem Kader als Hinweis mit.
- Der Browser fragt beim ersten Mal nach dem Mikrofon. Das geht nur über HTTPS (also auf der echten Adresse).

### KI-Verteilung („Ganze Übung diktieren“)

In „Übung erfassen“ (Übungspool und eigene Seite) steht „Ganze Übung diktieren“: frei erzählen, „Fertig“ antippen. Whisper macht daraus Text (eigener Server), Claude Sonnet 5.5 verteilt ihn auf Name, Art, Prinzip, Spieler, Feld, Dauer, Aufbau, Ablauf, Ziel, Coaching und Variationen. Die Felder werden nur vorausgefüllt und grün markiert; gespeichert wird erst mit „Übung speichern“. Steht in einem Textfeld schon etwas, wird angehängt.

- Einschalten: `ANTHROPIC_API_KEY=…` in `deploy/.env`, dann `docker compose up -d`. Ohne Schlüssel meldet der Knopf „KI noch nicht eingerichtet“; alles andere läuft normal.
- Server: `server/src/ki.ts` (offizielle Anthropic-Bibliothek, Antwort als festes JSON-Schema mit genau den Feldern der Maske, Auswahlfelder nur mit erlaubten Werten), Endpunkte `GET /api/ki/status` und `POST /api/ki/verteilen` (nur angemeldet, höchstens 60 je Trainer und Stunde).
- Fällt die KI aus (Guthaben leer, Limit erreicht, Schlüssel falsch), steht der erkannte Text im Feld „Ablauf“ und eine verständliche Meldung erscheint.
- Datenschutz und Kosten: `docs/datenschutz/avv-anthropic.md`, `docs/kosten.md`.

### Übungen aus Datei übernehmen (PDF, Word, Fotos)

Daneben steht „📄 Aus Datei übernehmen“ (geht auch ohne Mikrofon, Dateien lassen sich auch auf den Knopf ziehen). Eine Datei mit einer Übung oder einer ganzen Trainingseinheit hochladen (z. B. von einer Trainingsplattform oder vom Verband). Die Art wird automatisch erkannt:

- **PDF:** wie unten beschrieben.
- **Word** (`.docx`, `.doc`, `.odt`, `.rtf`): Der Server wandelt das Dokument mit LibreOffice in ein PDF um (`server/src/wordPdf.ts`, im App-Container installiert: `libreoffice-writer-nogui`), danach läuft alles wie beim PDF.
- **Fotos und Bilder** (JPEG, PNG, Handyfotos, Screenshots; bis zu 20 auf einmal): Der Browser verkleinert sie (lange Seite höchstens 2000 Pixel) und schickt sie direkt an die KI. Jedes Bild zählt wie eine Seite; ist ein Bild nur die Skizze, wird das ganze Bild genommen. HEIC-Fotos gehen, wenn der Browser sie lesen kann (Safari); sonst als JPEG speichern.
- Mehrere Dateien auf einmal gehen nur bei Bildern. PDF und Word bitte einzeln.

1. Die KI liest das PDF und erkennt Thema und Übungen (Phase wie „Aufwärmen 1“, Überschrift, Organisation → Aufbau, Ablauf, Tipps → Coaching, Variationen) und sagt grob, wo die Skizze jeder Übung liegt.
2. Der Server zeichnet die betroffenen Seiten als Bilder (Poppler: `pdfinfo`, `pdftoppm`, im App-Container installiert), der Browser schneidet daraus die Skizzen genau aus. Das klappt bei eingebetteten Bildern und bei gezeichneten Skizzen und auf jedem Gerät. Nennt die KI keine Seite und steht eine Übung je Seite, gilt die Reihenfolge.
3. Fenster mit Reitern: **Übersicht** (alle Übungen mit Haken und Vorschau, Haken „Zu einer Trainingseinheit zusammenfassen“ mit Namen, vorbelegt mit dem Thema) und ein **Reiter je Übung** zum Prüfen und Ändern (Skizze entfernen, ganze Seite nehmen oder eigenes Bild).
4. „Übernehmen“: Die Übungen landen einzeln im Übungspool. Mit Haken öffnet sich danach „Trainingseinheit zusammenstellen“ mit genau diesen Übungen in PDF-Reihenfolge; dort Prinzip und Training wählen und speichern.

- Server: `POST /api/ki/pdf-analyse` (nur Trainer, zählt zum Stundenlimit der KI, `kiPdfDienst` in `server/src/ki.ts`). Seiten zeichnen: `server/src/pdfSeiten.ts`. Browser: `src/teamzentrale/pdfImport.ts` (Fenster), `src/teamzentrale/pdfSkizzen.ts` (Skizze suchen und ausschneiden). PDF und Word höchstens 18 MB.
- Die Datei selbst wird nicht gespeichert, nur die übernommenen Texte und die verkleinerten Skizzen. Bei fremden Inhalten gelten deren Nutzungsbedingungen (nur für die eigene Mannschaft verwenden).

### 11Plan KI (Auswerten, Ändern, Nachrichten)

Eigener Bereich „11Plan KI“ in der Navigation, nur für Trainer-Konten, die freigeschaltet sind. Freischalten: Einstellungen › Mannschaft › Team & Zugänge, Haken „11Plan KI“ beim jeweiligen Trainer (Standard: aus; wird ein Konto Betreuer, ist der Haken automatisch weg).

- **Auswerten:** z. B. „Wie oft war Luis freitags beim Training?“, „Übersicht unserer Spiele in der Hinrunde“. Claude Sonnet 5.5 liest über Werkzeuge: SQL (nur SELECT) auf eine Kopie im Arbeitsspeicher (Spieler, Termine, Teilnahme, Abwesenheiten, Noten, Gespräche, Dienste, Aufstellungen, Tore, Statistik) und Rohdaten-Lesen.
- **Ändern und Nachrichten:** z. B. „Winterpause: lösch alle Trainings bis 24.01.“, „Schreib allen frohe Weihnachten“, „Trag Ben vom 20.12. bis 5.1. Urlaub ein“, „Setz Paul ab 1.1. inaktiv“. Die KI schlägt nur vor (Werkzeug `aenderung_vorschlagen`, `server/src/kiAktionen.ts`): Unter der Antwort erscheint eine Karte mit Vorschau. Ausgeführt wird erst nach Klick. Bei Datenänderungen gibt es immer zwei Knöpfe: „Ausführen, ohne Nachricht ans Team“ oder „Ausführen und Team benachrichtigen“ (Text vorgeschlagen, änderbar). Nachrichten gehen als Mitteilung in die Spieler-App und als Push (wer Push erlaubt hat), Empfänger: alle aktiven Spieler oder einzelne. Erlaubt: Trainings und Termine löschen, anlegen, ändern (keine Spiele von fussball.de), Abwesenheiten eintragen, Spieler inaktiv/aktiv setzen, Nachrichten.
- **Von jeder Seite aus:** Unten rechts steht der runde Knopf „✨“ (nur für freigeschaltete Trainer). Er öffnet dasselbe Gespräch in einem Fenster, das von rechts hereinschiebt; die Seite darunter bleibt, wie sie ist, und man kann weiter navigieren. Schließen mit ✕ oder Esc. Die KI sieht dabei immer alle Daten von 11Plan, nicht nur die gerade offene Seite.
- **Keine Websuche:** Die KI liest nur, was in 11Plan gespeichert ist – dazu gehören auch die von fussball.de/FuPa übernommenen Daten (Spielplan, Tabelle, Spielberichte, Saisonstatistik) im Stand der letzten Aktualisierung. Sie sucht nicht selbst im Internet.
- Ausgeführte Vorschläge stehen im Änderungsprotokoll („über 11Plan KI“) und lassen sich dort mit einem Klick zurückdrehen. Verschickte Push-Nachrichten lassen sich nicht zurückholen.
- Jede Frage wird je Konto gespeichert (Verlauf rechts bzw. unten) und lässt sich wieder öffnen oder löschen; Vorschläge behalten ihren Stand (wartet, ausgeführt, verworfen).
- Endpunkte: `GET/POST /api/ki/fragen`, `GET/DELETE /api/ki/fragen/:id`, `POST /api/ki/vorschlaege/:id/ausfuehren|verwerfen`, Freigabe `PUT /api/team/:id/ki` (höchstens 40 Fragen je Trainer und Stunde).
- Teilnahme zählt wie in der Teamzentrale: „dabei“ heißt „keine Absage eingetragen“. Gesprächsnotizen und Verletzungen sind bewusst enthalten; sie gehen dafür an Anthropic (siehe `docs/datenschutz/avv-anthropic.md`).
- Braucht denselben `ANTHROPIC_API_KEY` wie die KI-Verteilung. Bei Ablehnung durch Sicherheitsfilter springt automatisch ein Ersatzmodell ein (serverseitiger Fallback).

### Änderungsprotokoll (Einstellungen › Änderungen)

Jedes Speichern der Teamzentrale wird in einzelne Änderungen zerlegt (`server/src/protokoll.ts`): wer, wann, was, Wert vorher und nachher, z. B. „Training Fr 19.12. gelöscht“, „Zu- und Absagen Spiel gegen KSV geändert“, „Abwesenheit Luis … eingetragen“. Tippen an derselben Stelle innerhalb von 10 Minuten wird zu einer Zeile. Aufbewahrt 90 Tage (Tabelle `aenderungen`).

- „Rückgängig“ dreht eine Zeile zurück, „Alle n rückgängig“ alles aus einem Speichern (z. B. eine ganze KI-Aktion). Spätere Änderungen an anderen Stellen bleiben erhalten. Wurde dieselbe Stelle danach noch einmal geändert, fragt 11Plan nach („Trotzdem zurücksetzen?“).
- Nur Trainer. Das Zurückdrehen selbst steht wieder im Protokoll und lässt sich ebenso zurückdrehen.
- Nicht im Protokoll: Mitteilungen an Spieler, Autorenstempel, Bilder, Kader von FuPa. Für den Notfall bleiben die Sicherungen (siehe unten).

### Termine löschen mit „Team benachrichtigen?“

Unten in jedem Training (#einheit) steht „Dieses Training löschen“; „Termin löschen“ im Terminformular fragt genauso (`src/teamzentrale/loeschen.ts`): Abbrechen, „Löschen, ohne Nachricht“ oder „Löschen und Team benachrichtigen“ (Text änderbar, geht an alle aktiven Spieler als Mitteilung und Push, steht unter Kommunikation › Verschickte Nachrichten).

**Übungen und Trainingseinheiten löschen** (Patch `r89`): „Übung löschen“ oben auf der Seite einer Übung, „Trainingseinheit löschen“ unten auf der Seite einer Einheit (nicht für Betreuer). Vorher kommt eine Rückfrage, die zeigt, wo das Element verwendet wird.
- Eine gelöschte Übung verschwindet aus dem Übungspool und aus allen Trainingseinheiten. Vergangene Trainings behalten ihren Ablauf (die Übung bleibt dort zum Nachlesen stehen).
- Eine gelöschte Trainingseinheit verschwindet aus der Liste; ihre Übungen bleiben im Pool. Trainings, in denen sie schon eingeplant war, zeigen sie weiter an.
- Ein Abbild bleibt in `state.geloeschteUebungen` bzw. `state.geloeschteEinheiten`; rückgängig machen über Einstellungen › Änderungen.
- Übungsart „Rondos“ heißt jetzt „Rondo“; bestehende Übungen werden beim Laden umgestellt.

### Spieler inaktiv setzen

Im Spielerprofil (Kader › Spieler) „Inaktiv setzen“ mit Datum (`state.inaktiv`, Patch r66). Bis zum Vortag zählt der Spieler normal, ab dem Datum nicht mehr: Teilnahme, Zu- und Absagen, Verfügbarkeit, Spieltagskader, Dienste (auch automatisches Umlegen), Gesprächsimpulse, Nachrichten „an alle“ und Auswertungen von 11Plan KI. Im Kader bleibt er grau mit „inaktiv ab …“ sichtbar; „Wieder aktiv setzen“ hebt es auf.

## Taktik (eigener Hauptreiter zwischen Spieltag und Kader: Taktiktafel / Bibliothek)

Hauptreiter „Taktik“ (`#taktik`, Reiter Bibliothek (Einstieg) und Taktiktafel; `state.phTab`). Die Spielphilosophie zeigt nur noch
bei jedem Prinzip die verknüpften Tafeln und „+ Taktiktafel“. Jede Tafel hat ein **Anlagedatum** (`b.angelegt`; ältere
bekamen einmalig das Datum der letzten Änderung) und zeigt, **in welchen Spielen** sie verwendet wurde
(`state.spielTaktik = {Spiel-id: [Tafel-ids]}`). Haken **„Für Spielvorbereitung auswählbar“** (`b.spielvorb`); Bibliotheksordner
„Für Spielvorbereitung“. In der **Spielvorbereitung** gibt es den Abschnitt „Taktik und Standards“: Schlagwort (z. B. 343,
Ecke, Pressing; Bindestriche egal) filtert die auswählbaren Tafeln, Antippen wählt sie für das Spiel. Die gewählten gehen
über `window.__11planVorbereitung(gid).taktik` als PNG-Bilder je Variante und Schritt (gezeichnet mit `tafelPng`, Canvas) an das
Dossier (`prep.taktik`): je Tafel und Variante eine Folie „Taktik · Name“ mit den Schritten nebeneinander (höchstens 6), in
Vorschau, PDF und PowerPoint. Animiert geht es im PDF nicht; der Ablauf läuft animiert in der Spieler-App (Reiter „Taktik“). Jede Tafel und jeder Standard hat eine **Einordnung**: Spielphase (`b.phase`, nur Tafeln, eine der vier
Spielphasen), Prinzipien (`b.prinzipien`, ids aus `principles`) und Tags (`b.tags`, frei, mit Vorschlägen wie Gesamtmannschaft,
Innenverteidiger). Jedes Prinzip zeigt seine Tafeln und hat „+ Taktiktafel“ (übernimmt Prinzip und Phase; Prinzipien der Phase
„Standards“ legen einen Standard an). Die **Bibliothek** hat Ordner: Alle (Gesamtpool), Spielphilosophie › 4 Spielphasen,
Systeme › je System (nach `b.f`, automatisch), Standards › Offensiv/Defensiv; dazu Suche (Name, Tag, Prinzip, System, Notiz)
und Tag-Filter (alle gewählten Tags müssen passen). „+ Neue Tafel hier“ legt im gewählten Ordner an (Phase bzw. System vorbelegt).

Eigene Tafeln zum Ausprobieren von Systemen und Besetzungen, unabhängig von den Aufstellungen am Spieltag
(gespeichert in state.tafeln). Position antippen und Spieler wählen, zwei Positionen nacheinander antippen tauscht,
Positionen lassen sich verschieben. Tafeln lassen sich anlegen, umbenennen, kopieren und löschen; gespeichert wird automatisch.
Zur Auswahl stehen 4-2-3-1, 4-4-2, 4-3-3, 4-1-4-1, 4-4-2 Raute, 3-5-2, 3-4-3, 5-3-2 und eigene, am Spieltag gespeicherte Systeme.

Darunter (aufklappbar) die **Standards**: einzeln gespeicherte Halbfelder (state.standards), getrennt nach offensiv
(gegnerisches Tor oben) und defensiv (eigenes Tor oben), jedes mit Name, System und eigener Besetzung, kopierbar und
löschbar, unabhängig von den Tafeln. Ein neuer Standard übernimmt zunächst die Besetzung der gerade offenen Tafel.

**Gegner, Ball, Pfeile, Zonen** (auf Tafeln und Standards, je Feld eine Werkzeugleiste): „+ Gegner“ blendet eine
gegnerische Mannschaft in Rot ein (eigenes System, gespiegelt, Positionen verschiebbar), „+ Gegenspieler“ einen einzelnen
Gegner („G“), „+ Ball“ einen verschiebbaren Fußball. „Namen ausblenden“ zeigt statt Nummer und Name nur die Position
(je Tafel/Standard gespeichert), um eine Idee zu zeigen, ohne festzulegen, wer wo spielt.
Werkzeuge: Spieler (setzen/verschieben), Pass (durchgezogener Pfeil), Lauf (gestrichelt), Dribbling (Wellenlinie), Zone
(Rechteck aufziehen), Text (aufs Feld tippen; ziehen verschiebt, antippen ändert), Radierer (Pfeil, Zone, Text oder einzelnen
Gegenspieler antippen). Unter jedem Feld ein Notizfeld.
Farben (z. B. für Szenario A/B): Farbfelder in der Werkzeugleiste (Standard, Weiß, Gelb, Rot, Blau, Lila, Orange, Schwarz)
gelten für neue Pfeile, Zonen und Texte; „Färben“ gibt einem vorhandenen Pfeil, einer Zone oder einem Text die gewählte Farbe. „Zeichnungen löschen“ entfernt alle Pfeile und Zonen des Feldes.
Das große Feld steht hochkant (gegnerisches Tor oben, Spielerliste daneben); „↔ Quer“ schaltet auf quer um.

**Abläufe (Animation)**, auf Tafeln und Standards: Schrittleiste „Ablauf 1 2 3 · + Schritt · Schritt löschen ·
▶ Abspielen · Tempo“. „+ Schritt“ übernimmt Positionen von Spielern, Gegnern und Ball (ohne Pfeile und Texte, Zonen bleiben);
dann verschieben. Pfeile und Texte gehören zum Schritt, in dem sie gezeichnet wurden, und wachsen beim Abspielen mit,
während sich alles zum nächsten Schritt bewegt. Die nächste Schrittnummer antippen spielt nur diesen Übergang ab.
Gespeichert in b.schritte/b.schritt; die sichtbaren Felder einer Tafel sind immer der angezeigte Schritt.
**Varianten**, auf Tafeln und Standards: Leiste „Varianten A – … · B – … · + Variante“ über dem Ablauf. „+ Variante“ fragt nach
einem Namen (z. B. „Pass zum Innenverteidiger“), übernimmt die Ausgangslage (Schritt 1 der angezeigten Variante, ohne Pfeile
und Texte) und hat einen eigenen Ablauf mit eigenen Schritten. Beim ersten Mal wird auch nach dem Namen des bisherigen Ablaufs
(Variante A) gefragt. Antippen einer Variante wechselt dorthin und spielt ihren Ablauf ab; ✎ benennt um, × löscht.
Gespeichert in b.varianten = [{id, name, schritte, schritt}] und b.variante; die angezeigte Variante liegt wie bisher in
b.schritte (ihr Eintrag hat schritte: null). Bleibt nur eine Variante übrig, entfällt die Leiste.
**Farbe** wird im Dropdown neben den Werkzeugen gewählt und gilt für alle neuen Pfeile, Zonen und Texte, bis man sie ändert
(`state.tafelFarbe`, nur Ansicht).
**Spieler und Gegner einfärben:** „Färben“ + Farbe wählen, dann einen Spieler oder Gegner antippen: der Punkt bekommt einen
farbigen Ring (Farbe „Standard“ nimmt ihn weg). Gespeichert je Position in b.ringe / b.gringe ({index: farbe}).
**Für Spieler freigeben** (Knopf neben „Löschen“ bzw. bei jedem Standard): fragt wie beim Löschen, ob das Team eine
Mitteilung mit Push bekommt (`window.__11planFreigabe` aus `src/teamzentrale/loeschen.ts`). Gesetzt wird `b.freigabe = true`;
nochmals antippen nimmt die Freigabe zurück. Die Spieler-App zeigt dann den Reiter **„Taktik“**: freigegebene Tafeln und
Standards, Varianten und Ablauf zum Abspielen, nichts änderbar. Der Server (`spielerSicht` in `server/src/rollen.ts`) schickt
nur freigegebene Tafeln/Standards, ohne Notiz, und nur Probespieler, die darauf stehen. Spätere Änderungen sehen die Spieler sofort.

**Probespieler** (state.probespieler) lassen sich mit Name und Position hinzufügen und stehen nur in Taktiktafel und
Standards zur Verfügung, nicht im Kader und nicht am Spieltag. Entfernen nimmt sie auch von allen Tafeln und Standards.

## Rückennummer und Kapitäne

Nummer und Kapitän kommen zunächst von FuPa. Im Spielerprofil (Kader › Spieler › „Nummer & Kapitän“) lassen sich
beide festlegen: Nummer und 1., 2. oder 3. Kapitän. Diese Angaben liegen in den gespeicherten Daten (state.rueckennummern,
state.kapitaene) und werden vom regelmäßigen FuPa-Abgleich (alle 6 Stunden) nicht überschrieben. Sobald einmal ein Kapitän
festgelegt wurde, gilt nur noch die eigene Liste; der FuPa-Kapitän zählt dann nicht mehr. Wer schon 1. Kapitän war und
ersetzt wird, verliert den Platz automatisch.

## Zusage für die kommende Saison

Im Halbserien-Gespräch (Kommunikation › Gespräche, Anlass „Halbserien-Gespräch“) gibt es unter „Nach dem Gespräch“
die Frage „Zusage für die Saison 2027/28“ mit Ja / Vielleicht / Nein und einem Kommentarfeld. Nochmal auf die
gewählte Antwort tippen setzt sie wieder auf „offen“. Im Kader steht die Antwort in der Spalte „27/28“
(💬 = Kommentar, beim Darüberfahren sichtbar), darüber lässt sich filtern: Alle, Zugesagt, Vielleicht, Abgesagt, Offen.
Die Saison wechselt automatisch: ab Juli wird nach der übernächsten Saison gefragt. Auch die 11Plan KI kennt die Zusagen.

## Login

Es gibt keinen fremden Anmeldedienst. 11Plan verwaltet die Konten selbst. Alle im Trainerteam heißen „Trainer“ und haben dieselben Rechte.

1. **Erstes Konto:** Beim ersten Aufruf der Adresse fragt 11Plan nach dem Einrichtungsschlüssel aus `deploy/.env`. Nur wer Zugang zum Server hat, kennt ihn. Danach ist diese Maske für immer zu.
2. **Weitere Trainer:** Ein angemeldeter Trainer klickt oben rechts auf den Kreis mit seinen Initialen, dann auf „Trainer einladen“, und schickt den Link weiter. Der Link gilt 7 Tage und nur einmal. Der Eingeladene legt darüber sein eigenes Konto mit eigenem Passwort an.
3. **Anmelden:** E-Mail und Passwort. Die Anmeldung gilt 30 Tage auf diesem Gerät. Nach 8 falschen Versuchen in 15 Minuten wird gebremst.

Technisch:

- Passwörter werden nur als scrypt-Hash gespeichert.
- Das Sitzungs-Cookie ist `HttpOnly`, `Secure` und `SameSite=Strict`.
- Ändernde Anfragen brauchen zusätzlich einen eigenen Kopf (`X-CoachAI`), damit fremde Seiten nichts auslösen können.

## Gemeinsamer Datenstand

- Beide Konten arbeiten auf demselben Stand. Gespeichert wird automatisch etwa eine Sekunde nach der letzten Änderung.
- Jeder Speichervorgang trägt die Version, auf der er beruht. Hat ein anderer Trainer inzwischen gespeichert, wird nichts überschrieben. 11Plan zeigt dann einen Hinweis mit „Neuesten Stand laden“.
- Neue Stände der anderen Trainer werden alle 30 Sekunden und beim Zurückkehren in den Tab geholt.
- Die letzten 50 Stände bleiben in der Datenbank erhalten.
- Ist der Server beim ersten Anmelden noch leer, übernimmt 11Plan die vorhandenen Daten aus diesem Browser.

## Sicherungen

- **Hetzner-Backups:** täglich, ganzer Server, 7 Stände (in der Cloud Console einschalten).
- **11Plan selbst:** alle 6 Stunden, eine Datei je Tag, 14 Tage. Ort im Container `app`: `/daten/sicherungen/`.

Eine Sicherung auf den Laptop holen:

```bash
docker compose cp app:/daten/sicherungen ./sicherungen
```

## Aktualisieren

Freigabe heißt: Änderungen werden in den Zweig `main` übernommen. Dann prüft GitHub Actions (`.github/workflows/deploy.yml`) Typen und Tests und spielt per SSH auf den Server:

```bash
git reset --hard origin/main
docker compose up -d --build
```

Dafür braucht es die Repository-Secrets `DEPLOY_HOST`, `DEPLOY_USER` und `DEPLOY_SSH_KEY`. `DEPLOY_KNOWN_HOSTS` ist optional und enthält den Fingerabdruck des Servers. Ohne `DEPLOY_HOST` wird nur geprüft, nicht aufgespielt.

Von Hand auf dem Server:

```bash
cd /opt/coachai && git pull && cd deploy && docker compose up -d --build
```

## Nachsehen, wenn etwas hakt

```bash
cd /opt/coachai/deploy
docker compose ps            # laufen alle drei?
docker compose logs -f app   # Meldungen der App
docker compose logs caddy    # Zertifikat und Domain
```

## Lokal entwickeln

- `npm run dev`: Oberfläche ohne Server. Speichert im Browser, wie bisher.
- `npm run build && npm run build:server`, dann `COACHAI_HTTPS=0 COACHAI_FRONTEND=dist COACHAI_EINRICHTUNGSSCHLUESSEL=test npm run server`: App mit Login auf Port 3000.

## Absicherung

Angriffsversuche lassen sich bei einem Server im Internet nicht verhindern: Jede öffentliche Adresse wird innerhalb von Minuten automatisch abgetastet. Ziel ist, dass diese Versuche ins Leere laufen.

| Ebene | Maßnahme |
|---|---|
| Netz | Hetzner-Firewall vor dem Server: eingehend nur 22, 80, 443 (TCP) und 443 (UDP). Docker kann diese Firewall nicht umgehen, weil sie außerhalb des Servers liegt. Nur Caddy hat Ports nach außen; App und Datendienst sind nur intern erreichbar. |
| Zugang zum Server | Nur mit SSH-Schlüssel, Passwort-Login aus. Rateversuche gegen Port 22 sind damit aussichtslos und stehen nur im Protokoll. |
| Updates | Sicherheitsupdates automatisch, Neustart bei Bedarf nachts um 4 Uhr. |
| Konten | Zwei-Faktor-Anmeldung bei Hetzner und GitHub. |
| 11Plan | HTTPS mit HSTS, Passwörter als scrypt-Hash, Bremse nach 8 Fehlversuchen, Cookies `HttpOnly`/`Secure`/`SameSite=Strict`, Schutzkopf gegen fremde Seiten, erstes Konto nur mit Einrichtungsschlüssel. |
| Ernstfall | Hetzner-Backups (7 Tage) und eigene Datenbanksicherung (14 Tage). |

Bewusst nicht gemacht:
- **SSH nur von der eigenen IP:** Die Adresse zu Hause wechselt, und GitHub braucht für das Aufspielen ebenfalls Port 22.
- **fail2ban:** Bei reinem Schlüssel-Login bringt es kaum zusätzlichen Schutz.
