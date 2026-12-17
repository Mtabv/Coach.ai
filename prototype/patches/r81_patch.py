import sys
p = sys.argv[1]; s = open(p).read()
def rep(a, b, count=1):
    global s
    assert a in s, a[:110]
    s = s.replace(a, b) if count == 0 else s.replace(a, b, count)

# ---- Spielphase als eigenes Kriterium für Übungen (ex.ph) und Trainingseinheiten (u.ph) ----
# Eigene Phase hat Vorrang, sonst die Phase des Prinzips. Bestehende Daten werden nicht verändert.
rep("const UE_PHASEN = PHASES;", """const UE_PHASEN = PHASES;
const phaseOf = o => { const p = o ? (o.ph || PR(o.pr).phase) : ''; return PHASES.includes(p) ? p : ''; };
const phOptionen = sel => `<option value="">ohne Spielphase</option>${PHASES.map(p => `<option ${p === sel ? 'selected' : ''}>${p}</option>`).join('')}`;""")

# Übungspool: Filter, Gruppen, Karte
rep("(state.exFilter==='alle'||(e.pr&&PR(e.pr).phase===state.exFilter))", "(state.exFilter==='alle'||phaseOf(e)===state.exFilter)")
rep("[...UE_PHASEN, 'ohne Prinzip'].map(ph=>[ph, list.filter(e=> ph==='ohne Prinzip' ? !e.pr : e.pr && PR(e.pr).phase===ph)])",
    "[...UE_PHASEN, 'Ohne Spielphase'].map(ph=>[ph, list.filter(e=> ph==='Ohne Spielphase' ? !phaseOf(e) : phaseOf(e)===ph)])")
rep("<span class=\"note\">${x.pr ? esc(PR(x.pr).name) : 'Spielform zum Abschluss'}</span>",
    "<span class=\"note\">${esc([phaseOf(x) || 'ohne Spielphase', x.pr && PR(x.pr).phase ? PR(x.pr).name : ''].filter(Boolean).join(' · '))}</span>")

# Formulare „Übung erfassen“ (im Pool) und „Übung bearbeiten“
rep("""<label class="fl" for="ue-p">Prinzip (optional)<select class="f" id="ue-p">${prOptionen('')}</select></label>""",
    """<label class="fl" for="ue-ph">Spielphase<select class="f" id="ue-ph">${phOptionen('')}</select></label>
      <label class="fl" for="ue-p">Prinzip (optional)<select class="f" id="ue-p">${prOptionen('')}</select></label>""")
rep("""<label class="fl" for="ue-p">Prinzip (optional)<select class="f" id="ue-p">${prOptionen(ed ? ed.pr || '' : '')}</select></label>""",
    """<label class="fl" for="ue-ph">Spielphase<select class="f" id="ue-ph">${phOptionen(ed ? ed.ph || '' : '')}</select></label>
      <label class="fl" for="ue-p">Prinzip (optional)<select class="f" id="ue-p">${prOptionen(ed ? ed.pr || '' : '')}</select></label>""")
rep("name, pr: v('ue-p') || null,", "name, ph: v('ue-ph') || null, pr: v('ue-p') || null,", 0)
rep("${PR(v('ue-p')).phase ? ' bei ' + PR(v('ue-p')).phase : ''}",
    "${' bei ' + (phaseOf({ph: v('ue-ph'), pr: v('ue-p')}) || '„Ohne Spielphase“')}")

# Übungsansicht: Phase und Prinzip als Plaketten
rep("${e.pr?`<span class=\"pill\">${PR(e.pr).phase}: ${PR(e.pr).name}</span>`:''}",
    "${phaseOf(e)?`<span class=\"pill\">${phaseOf(e)}</span>`:'<span class=\"pill grey\">ohne Spielphase</span>'}${e.pr&&PR(e.pr).phase?`<span class=\"pill grey\">Prinzip: ${esc(PR(e.pr).name)}</span>`:''}")

# Trainingseinheiten: Liste nach Spielphase
rep("const list=units.filter(u=>ph ? PR(u.pr).phase===ph : !PHASES.includes(PR(u.pr).phase));if(!list.length)return '';return `<div class=\"card\"><h3>${ph || 'Ohne Prinzip'}",
    "const list=units.filter(u=>ph ? phaseOf(u)===ph : !phaseOf(u));if(!list.length)return '';return `<div class=\"card\"><h3>${ph || 'Ohne Spielphase'}")

# Einheit zusammenstellen: Feld Spielphase, Pool-Filter, Speichern
rep("""        <label class="fl" for="nu-pr">Prinzip<select""",
    """        <label class="fl" for="nu-ph">Spielphase<select class="f" id="nu-ph" data-nu="ph">${phOptionen(nu.ph || '')}</select></label>
        <label class="fl" for="nu-pr">Prinzip<select""")
rep("const pool = exercises.filter(x => phs==='alle' || (x.pr && PR(x.pr).phase===phs));", "const pool = exercises.filter(x => phs==='alle' || phaseOf(x)===phs);")
rep("units.push({id, name: nu.name.trim(), pr: nu.pr, ex: [...nu.ex]});",
    "units.push({id, name: nu.name.trim(), ph: (document.getElementById('nu-ph') || {}).value || null, pr: nu.pr, ex: [...nu.ex]});")

# Einheit-Ansicht: Spielphase direkt ändern (auch für bestehende Einheiten)
rep("""min mit Aufwärmen · zuletzt: ${last ? fmt(last.date) : 'noch nie'}${next ? ` · geplant: ${fmt(next.date)}` : ''}</p></div></div>""",
    """min mit Aufwärmen · zuletzt: ${last ? fmt(last.date) : 'noch nie'}${next ? ` · geplant: ${fmt(next.date)}` : ''}</p></div></div>
  <div class="row" style="margin:-6px 0 14px;gap:8px"><label class="row" style="gap:8px" for="ui-ph"><b>Spielphase</b><select class="f" id="ui-ph" data-unitph="${u.id}" style="width:auto">${phOptionen(u.ph || '')}</select></label>${!u.ph && phaseOf(u) ? `<span class="note">jetzt aus dem Prinzip: ${phaseOf(u)}</span>` : ''}</div>""")
rep("function vEinheitNeu() {", """document.addEventListener('change', ev => { const t = ev.target; if (!t || !t.dataset || !t.dataset.unitph) return; const u = U(t.dataset.unitph); if (!u) return;
  if (t.value) u.ph = t.value; else delete u.ph; state.flash = null; render(); });
function vEinheitNeu() {""")

# Weitere Anzeigen, die die Phase einer Einheit/Übung zeigen oder danach sortieren
rep("<span>${U(e.unit).name}</span><span class=\"note\">${PR(U(e.unit).pr).phase}</span>", "<span>${U(e.unit).name}</span><span class=\"note\">${phaseOf(U(e.unit))}</span>")
rep("<b>${u.name}</b><span class=\"pill\">${PR(u.pr).phase}</span>", "<b>${u.name}</b><span class=\"pill\">${phaseOf(u) || 'ohne Spielphase'}</span>")
rep("<span class=\"note\">(${PR(U(e.unit).pr).phase})</span>", "${phaseOf(U(e.unit)) ? `<span class=\"note\">(${phaseOf(U(e.unit))})</span>` : ''}")
rep("(PR(y.pr).phase===fp.phase)-(PR(x.pr).phase===fp.phase)", "(!!fp.phase&&phaseOf(y)===fp.phase)-(!!fp.phase&&phaseOf(x)===fp.phase)")
rep("((y.pr&&PR(y.pr).phase===fp.phase)?1:0)-((x.pr&&PR(x.pr).phase===fp.phase)?1:0)", "((fp.phase&&phaseOf(y)===fp.phase)?1:0)-((fp.phase&&phaseOf(x)===fp.phase)?1:0)")

open(p, 'w').write(s)
