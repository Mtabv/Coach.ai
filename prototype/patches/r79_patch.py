import sys
p = sys.argv[1]; s = open(p).read()
def rep(a, b, count=1):
    global s
    assert a in s, a[:110]
    s = s.replace(a, b) if count == 0 else s.replace(a, b, count)

# ---- Einheiten und Übungen ohne Prinzip: als „ohne Prinzip“ anzeigen, nie ein Ersatz-Prinzip setzen ----
# Fehlendes oder gelöschtes Prinzip: Platzhalter „ohne Prinzip“ statt Absturz
rep("const PR = id => principles.find(p=>p.id===id) || (id === 'ath' ? ATH : id ? {id, phase:'', name:'(gelöschtes Prinzip)', hist:[]} : undefined);",
    "const PR = id => principles.find(p=>p.id===id) || (id === 'ath' ? ATH : {id: id || '', phase:'', name:'ohne Prinzip', hist:[]});")
rep("${PR(v('ue-p')) ? ' bei ' + PR(v('ue-p')).phase : ''}", "${PR(v('ue-p')).phase ? ' bei ' + PR(v('ue-p')).phase : ''}")
# Schwerpunkt ohne laufenden Block: keiner (statt Fehler)
rep("const focusPr = () => state.weekFocus || currentFocus.pr;",
    "const focusPr = () => state.weekFocus || (currentFocus && currentFocus.pr) || '';")
# Neue Einheit: Auswahl „ohne Prinzip“, gespeichert wird genau das Angezeigte
rep("""<select class="f" id="nu-pr" data-nu="pr">${principles.map(p=>""",
    """<select class="f" id="nu-pr" data-nu="pr"><option value="" ${PR(nu.pr).phase ? '' : 'selected'}>ohne Prinzip</option>${principles.map(p=>""")
rep("    const id = 'un' + Date.now(); units.push({id, name: nu.name.trim(), pr: nu.pr, ex: [...nu.ex]});",
    "    nu.pr = (document.getElementById('nu-pr') || {}).value || null;\n    const id = 'un' + Date.now(); units.push({id, name: nu.name.trim(), pr: nu.pr, ex: [...nu.ex]});")
# Trainingseinheiten: eigene Gruppe „Ohne Prinzip“ (vorher unsichtbar)
rep("""  const phs = state.unitFilter==='alle' ? PHASES : [state.unitFilter];""",
    """  const phs = state.unitFilter==='alle' ? [...PHASES, ''] : [state.unitFilter];""")
rep("""${phs.map(ph=>{const list=units.filter(u=>PR(u.pr).phase===ph);if(!list.length)return '';return `<div class="card"><h3>${ph} <span""",
    """${phs.map(ph=>{const list=units.filter(u=>ph ? PR(u.pr).phase===ph : !PHASES.includes(PR(u.pr).phase));if(!list.length)return '';return `<div class="card"><h3>${ph || 'Ohne Prinzip'} <span""")
# Fehlende Übung in einer Einheit: anzeigen statt Absturz (nichts wird gelöscht)
rep("const X = id => exercises.find(e=>e.id===id);",
    "const X = id => exercises.find(e=>e.id===id) || {id, name:'(Übung fehlt)', kind:'Sonstige', players:'–', field:'–', min:0, pr:null, fehlt:true};")
rep("  const e = X(state.exId) || exercises[0], d = EXD[e.id] || ['','','','',''];",
    "  const e = !X(state.exId).fehlt ? X(state.exId) : exercises[0], d = EXD[e.id] || ['','','','',''];")
# Rücknahme: Die Reparatur vom 17.12. hat Einheiten ohne Prinzip auf „Athletik“ (ath) gesetzt.
# Einheiten können „ath“ sonst nicht bekommen (Auswahl enthält es nicht) – daher zurück auf „ohne Prinzip“.
rep("function render() {\n  toteBilderEntfernen();",
    "function render() {\n  units.forEach(u => { if (u.pr === 'ath') u.pr = null; });\n  toteBilderEntfernen();")

# ---- Seitenleiste: Inhalt länger als der Bildschirm → in sich scrollen, Kasten reicht bis unten ----
rep(".side { background: var(--panel); border-right: 1px solid var(--line); padding: 18px 12px; display: flex; flex-direction: column; gap: 4px; position: sticky; top: 0; height: 100vh; }",
    ".side { background: var(--panel); border-right: 1px solid var(--line); padding: 18px 12px; display: flex; flex-direction: column; gap: 4px; position: sticky; top: 0; height: 100vh; overflow-y: auto; box-sizing: border-box; }")
open(p, 'w').write(s)
