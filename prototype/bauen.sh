#!/usr/bin/env bash
# Baut den klickbaren Entwurf mit echten Mannschaftsdaten.
# Aufruf:  prototype/bauen.sh <arbeitsordner>
# Der Arbeitsordner liegt außerhalb des Repositorys (personenbezogene Daten) und enthält:
#   fdkey.txt            Schlüssel des lokalen Datendienstes (tools/fussballde-dienst, Port 8000)
#   seed-state-all.json  Export des App-Zustands (Mannschaftsprofil mit Zeitplan, Spielkleidung, Wappen)
# Ergebnis: <arbeitsordner>/coach-ai-tsg.html
# Mit NUR_BAUEN=1 werden vorhandene Daten (real/data.js) ohne neuen Abruf verwendet.
set -euo pipefail
W="$(cd "$1" && pwd)"; D="$(cd "$(dirname "$0")" && pwd)"
mkdir -p "$W/real"
if [ "${NUR_BAUEN:-0}" != "1" ]; then
  python3 "$D/daten/fetch.py" "$W"     # Spielplan, Tabelle, Spielberichte, Kader von fussball.de und FuPa
  python3 "$D/daten/build.py" "$W"     # Auswertungen, Fakten, Fahrzeiten, Fotos und Wappen -> real/data.js
fi
python3 "$D/patches/r7_real.py" "$D/entwurf/basis.html" "$W/real/data.js" "$W/coach-ai-tsg.html"
for n in 9 10 11 12 13 14 15 16 17 18 19 20 21 22 23 24 25 26 27 28 29 30 31 32 33 34 35 36 37 38 39 40 41 42 43 44 45 46 47 48 49 50 51 52 53 54 55 56 57 58 59 60 61 62 63 64 65 66 67 68 69 70 71 72 73 74 75 76 77 78 79 80 81 82 83 84 85 86 87 88 89 90 91 92 93 94 95 96 97; do
  python3 "$D/patches/r${n}_patch.py" "$W/coach-ai-tsg.html" > /dev/null
done
echo "Fertig: $W/coach-ai-tsg.html"
