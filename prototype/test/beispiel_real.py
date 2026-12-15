"""Erfundene Mannschaftsdaten für Tests der Teamzentrale (keine echten Personen).
Aufruf: python3 prototype/test/beispiel_real.py <arbeitsordner>  ->  <arbeitsordner>/real/data.js
Danach: NUR_BAUEN=1 prototype/bauen.sh <arbeitsordner> (ohne fetch/build) bzw. die Patches direkt."""
import json, sys, os
from datetime import date, timedelta

W = sys.argv[1]
os.makedirs(f'{W}/real', exist_ok=True)
heute = date.today()
namen = ['Anton Adler', 'Ben Bauer', 'Carl Christ', 'David Dorn', 'Emil Eck', 'Felix Fink', 'Gustav Gras', 'Hannes Holm',
         'Ilias Iske', 'Jonas Jost', 'Kai Kern', 'Lukas Lind', 'Moritz Mohn', 'Niklas Nord', 'Oskar Ost', 'Paul Pfeil', 'Quentin Quast', 'Rafael Rost']
pos = ['TW', 'TW'] + ['IV'] * 4 + ['AV'] * 3 + ['ZM'] * 4 + ['AM'] * 2 + ['ST'] * 3
players = [dict(name=n, pos=pos[i], nr=i + 1, apps=8, mins=600, kader=10, starts=6, goals=i % 4, assists=i % 3, photo=None, captain=i == 5) for i, n in enumerate(namen)]
gegner = ['SV Nordstadt', 'FC Waldtal', 'TuS Bergheim', 'SC Auental', 'VfL Seeburg', 'SG Talhof', 'FSV Kirchberg', 'TSV Lindenau']
games, lineups, timeline = [], {}, {}
for i, opp in enumerate(gegner):
    d = heute + timedelta(days=(i - 5) * 7 + (6 - heute.weekday()))
    gid = f'g{i + 1}'
    gespielt = d < heute
    g = dict(id=gid, date=d.isoformat(), time='15:00', opp=opp, home=i % 2 == 0, comp=f'Gruppenliga, {i + 1}. Spieltag', kind='liga',
             gf=(i % 3) if gespielt else None, ga=(i % 2) if gespielt else None, res='x' if gespielt else None, bericht='vollständig' if gespielt else None)
    games.append(g)
    if gespielt:
        lineups[gid] = dict(xi=namen[:11], bench=namen[11:16], subs=[dict(min=60, inn=namen[11], out=namen[10])])
        timeline[gid] = [dict(min="30'", own=True, who=namen[15], score='1:0')] if g['gf'] else []
table = [dict(pl=i + 1, team=t, own=t == 'TSG Beispiel', opp=False, form='S U N', sp=5, s=2, u=1, n=2, gf=8, ga=7, pts=7)
         for i, t in enumerate(['TSG Beispiel'] + gegner)]
blocks = [dict(label='Treffen', startOffsetMin=-75, endOffsetMin=-60), dict(label='Aufwärmen', startOffsetMin=-45, endOffsetMin=-5)]
REAL = dict(
    crests={}, league_bins_raw=[], departure='Sportplatz',
    team=dict(name='TSG Beispiel', league='Gruppenliga', short='Gruppenliga Beispiel', venue=dict(name='Sportplatz Beispiel', address='Beispielweg 1'), coaches=['Trainer A'],
              zones=dict(promotion=1, promotionPlayoff=0, relegation=2), deduction=None),
    games=games, players=players, lineups=lineups, timeline=timeline, table=table,
    tiles=dict(ppg=1.4, lppg=1.4, gpg=1.6, lgpg=1.5, gapg=1.4, place=4, teams=9, home=6, homeG=3, away=1, awayG=2, games=5, points=7),
    bins=dict(own_for=[1] * 6, own_against=[1] * 6, league=[1] * 6, full=[1] * 6, league_full=[1] * 6, league_games=20),
    facts=dict(opp=[], own=[]), insights=dict(opp=['Gegner trifft oft spät.', 'Gegner stark bei Standards.', 'Gegner presst hoch.'], own=['Wir treffen oft früh.', 'Viele Ecken.', 'Gute Bilanz zu Hause.']),
    next=next(g['id'] for g in games if not g['res']),
    schedule=dict(home=dict(blocks=blocks), away=dict(departurePoint='Sportplatz', meetingBeforeDepartureMin=10, blocks=blocks)),
    kit=dict(home=dict(shirt='grün', shorts='weiß', socks='grün'), images={}, sets=[dict(shirt='grün', shorts='weiß', socks='grün', images={})]),
    asks=['Wie gehen wir in die ersten 15 Minuten?'], ask='Wie gehen wir in die ersten 15 Minuten?', prep_answers={}, mission=None,
)
open(f'{W}/real/data.js', 'w').write('const REAL = ' + json.dumps(REAL, ensure_ascii=False) + ';\n')
print('Beispieldaten:', f'{W}/real/data.js')
