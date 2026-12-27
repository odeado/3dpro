import re,sys,io
root=sys.argv[1]
def load(n):
    s=io.open(root+'/'+n,encoding='utf-8',newline='').read()
    crlf='\r\n' in s
    return s.replace('\r\n','\n'),crlf
def save(n,s,crlf):
    io.open(root+'/'+n,'w',encoding='utf-8',newline='').write(s.replace('\n','\r\n') if crlf else s)
m,mc=load('main.js'); h,hc=load('index.html'); w,wc=load('sw.js')
if 'CornerCloner' in m: sys.exit('ya aplicado')
def rep(s,old,new,n=1):
    c=s.count(old)
    if c!=n: sys.exit('ancla %d != %d: %r'%(c,n,old))
    return s.replace(old,new)

imp="import { SPLINE_PRESETS, resolveSplineParams, generateSplinePresetData, sampleMeshClonerAnchors } from './vendor/SplinePresets.js';\n"
m=rep(m,imp,imp+"import { measureCorners, layoutCorners } from './vendor/CornerCloner.js';\n")

# guardado / deshacer
m=rep(m,"      clonerObjId: e.clonerObjId != null ? e.clonerObjId : null,\n","      clonerObjId: e.clonerObjId != null ? e.clonerObjId : null,\n      cornerAxis: e.cornerAxis != null ? e.cornerAxis : null,\n      cornerMargin: e.cornerMargin != null ? e.cornerMargin : null,\n")
m=rep(m,"    clonerObjId: s.clonerObjId != null ? s.clonerObjId : null,\n","    clonerObjId: s.clonerObjId != null ? s.clonerObjId : null,\n    cornerAxis: s.cornerAxis != null ? s.cornerAxis : null,\n    cornerMargin: s.cornerMargin != null ? s.cornerMargin : null,\n")

# se arma en el mundo, como los que siguen a otra figura
m=rep(m,"if (clonerEntry.clonerMode === 'spline' || clonerEntry.clonerMode === 'object') {","if (['spline', 'object', 'corners'].includes(clonerEntry.clonerMode)) {")

m=rep(m,"  if (mode === 'linear') {\n    const ox","""  if (mode === 'corners') {
    for (let i = 0; i < 3; i++) {
      const newId = cloneEntryAt(src, srcPos);
      const e = sceneObjects.get(newId);
      if (!e) continue;
      e.clonerCloneIndex = i;
      e.clonerCloneTotal = 3;
      clonerEntry.mesh.attach(e.mesh);
      e.parentId = clonerEntry.id;
      clonerEntry.clonerChildIds.push(newId);
    }
    placeCornerCopies(clonerEntry);
  } else if (mode === 'linear') {
    const ox""")

m=rep(m,"""  if (!clonerEntry._lastSrcPos) {
    // Primera""","""  if (clonerEntry.clonerMode === 'corners') {
    // Siempre pegadas a las esquinas, aunque la base cambie de tamaño o lugar
    placeCornerCopies(clonerEntry);
  } else if (!clonerEntry._lastSrcPos) {
    // Primera""")

# helpers
m=rep(m,"function getActiveCloner() {",r"""// ---- Modo "4 esquinas" ----
function cornerMeshes(srcId) {
  return getSubtreeIds(srcId).map(id => sceneObjects.get(id))
    .filter(e => e.mesh.geometry && e.kind !== 'null' && (e.id === srcId || (e.visible && !isBoolOperand(e))))
    .map(e => e.mesh);
}

function placeCornerCopies(cloner) {
  const src = sceneObjects.get(cloner.clonerSourceId);
  const base = sceneObjects.get(cloner.clonerObjId);
  if (!src || !base || !base.mesh.geometry || cloner.cornerAxis == null) return;
  const meshes = cornerMeshes(src.id);
  if (!meshes.length) return;
  const copies = (cloner.clonerChildIds || []).map(id => sceneObjects.get(id)?.mesh);
  layoutCorners(base.mesh, src.mesh, meshes, copies, cloner.cornerAxis, cloner.cornerMargin || 0);
  const p = src.mesh.position;
  cloner.clonerOriginLocal = { x: p.x, y: p.y, z: p.z };
}

// Piezas que pueden ser la base: solidas, visibles y ajenas al Clonador
function cornerBaseCandidates(srcId) {
  const own = new Set(getSubtreeIds(srcId));
  const src = sceneObjects.get(srcId);
  if (src && src.parentId != null && sceneObjects.get(src.parentId)?.clonerMode != null) {
    getSubtreeIds(src.parentId).forEach(id => own.add(id));
  }
  return Array.from(sceneObjects.values()).filter(e => !own.has(e.id) && e.visible && isSolidBooleanCandidate(e) &&
    !isBoolOperand(e) && generatorOfCopy(e.id) == null);
}

// La base que se adivina: la que tiene la pieza encima o mas cerca
function findCornerBase(srcId) {
  const src = sceneObjects.get(srcId), meshes = cornerMeshes(srcId);
  if (!src || !meshes.length) return null;
  const srcBox = entryWorldBox(src);
  let best = null;
  cornerBaseCandidates(srcId).forEach(e => {
    const fit = measureCorners(e.mesh, meshes);
    if (!fit.fits) return;
    const box = entryWorldBox(e);
    const gap = Math.round(['x', 'y', 'z'].reduce((g, a) => Math.max(g, box.min[a] - srcBox.max[a], srcBox.min[a] - box.max[a]), 0));
    const score = [fit.inside ? 0 : 1, gap, -fit.area];
    const diff = best ? score.map((s, i) => s - best.score[i]).find(d => d !== 0) : -1;
    if (diff < 0) best = { id: e.id, score, ...fit };
  });
  return best;
}

function cornerSettings(srcId) {
  const base = findCornerBase(srcId);
  if (!base) {
    showToast('Para las 4 esquinas hace falta otra pieza más grande que haga de base.', 'error');
    return null;
  }
  return { clonerObjId: base.id, cornerAxis: base.axis, cornerMargin: base.margin, clonerCount: 3, randomPos: 0, randomRot: 0, randomScale: 0 };
}

function switchToCorners(cloner) {
  const settings = cornerSettings(cloner.clonerSourceId);
  if (!settings) return false;
  Object.assign(cloner, settings, { clonerMode: 'corners' });
  updateClonerLive(cloner);
  pushHistory();
  return true;
}

// Boton de un toque: crea el Clonador (o cambia el que ya hay) a 4 esquinas
function applyCornerCloner() {
  if (selectedId == null) return;
  const existing = getActiveCloner();
  if (existing) {
    if (existing.clonerMode !== 'corners' && !switchToCorners(existing)) return;
    selectObject(existing.id);
  } else {
    const srcId = wholeUnits([selectedId])[0];
    const settings = srcId != null ? cornerSettings(srcId) : null;
    if (!settings) return;
    createCloner(srcId, { clonerMode: 'corners', ...settings });
  }
  setPropCategory('modifiers');
}

function renderCornerClonerRow(cloner) {
  const on = cloner.clonerMode === 'corners';
  document.getElementById('clonerCornersRow').style.display = on ? 'flex' : 'none';
  document.getElementById('clonerCountRow').style.display = on ? 'none' : 'flex';
  document.getElementById('clonerEffectorBlock').style.display = on ? 'none' : '';
  if (!on) return;
  const sel = document.getElementById('clonerCornerBaseSelect');
  sel.innerHTML = '';
  cornerBaseCandidates(cloner.clonerSourceId).forEach(cand => {
    const opt = document.createElement('option');
    opt.value = String(cand.id);
    opt.textContent = getOutlinerDisplayName(cand);
    sel.appendChild(opt);
  });
  sel.value = String(cloner.clonerObjId);
  const unit = displayUnit === 'cm' ? 10 : 1;
  const input = document.getElementById('clonerCornerMargin');
  if (document.activeElement !== input) input.value = Math.round((cloner.cornerMargin || 0) / unit * 10) / 10;
  document.getElementById('clonerCornerUnit').textContent = displayUnit;
}

document.getElementById('clonerCornerBaseSelect').addEventListener('change', ev => {
  const cloner = getActiveCloner();
  const base = cloner && sceneObjects.get(parseInt(ev.target.value, 10));
  if (!base) return;
  const fit = measureCorners(base.mesh, cornerMeshes(cloner.clonerSourceId));
  cloner.clonerObjId = base.id;
  cloner.cornerAxis = fit.axis;
  placeCornerCopies(cloner);
  pushHistory();
});
['input', 'change'].forEach(type => document.getElementById('clonerCornerMargin').addEventListener(type, ev => {
  const cloner = getActiveCloner();
  const v = parseFloat(ev.target.value);
  if (!cloner || !Number.isFinite(v)) return;
  cloner.cornerMargin = Math.max(0, v * (displayUnit === 'cm' ? 10 : 1));
  placeCornerCopies(cloner);
  if (type === 'change') pushHistory();
}));
document.getElementById('cornerCloneBtn').addEventListener('click', applyCornerCloner);
document.getElementById('quickCornerCloneBtn').addEventListener('click', applyCornerCloner);

function getActiveCloner() {""")

# panel
m=rep(m,"        if (clonerObjectRow) clonerObjectRow.style.display = modeNow === 'object' ? 'flex' : 'none';\n","        if (clonerObjectRow) clonerObjectRow.style.display = modeNow === 'object' ? 'flex' : 'none';\n        renderCornerClonerRow(clonerEntry);\n")

# cambio de modo desde el panel
m=rep(m,"""    if (!cloner) return;
    cloner.clonerMode = clonerModeSelect.value;
""","""    if (!cloner) return;
    if (clonerModeSelect.value === 'corners') {
      if (switchToCorners(cloner)) selectObject(cloner.id);
      else clonerModeSelect.value = cloner.clonerMode;
      return;
    }
    cloner.clonerMode = clonerModeSelect.value;
    renderCornerClonerRow(cloner);
""")
m=rep(m,"const modeLabel = cloner.clonerMode === 'grid'","const modeLabel = cloner.clonerMode === 'grid'",1)
m=m.replace("/^🔁\\s*(Lineal|","/^🔁\\s*(4 esquinas|Lineal|")

# ventana "+ Modificador Clonador"
m=rep(m,"    const meta = { clonerMode: mode, clonerCount: Math.max(1, Math.min(250, parseInt(arrayCount.value) || 3)) };\n","""    const meta = { clonerMode: mode, clonerCount: Math.max(1, Math.min(250, parseInt(arrayCount.value) || 3)) };
    if (mode === 'corners') {
      const settings = cornerSettings(srcId);
      if (settings) createCloner(srcId, { ...meta, ...settings });
      return;
    }
""")
m=rep(m,"    arrayGridOpts.style.display     = arrayMode.value === 'grid'     ? 'flex' : 'none';\n","""    arrayGridOpts.style.display     = arrayMode.value === 'grid'     ? 'flex' : 'none';
    document.getElementById('arrayCountField').style.display = arrayMode.value === 'corners' ? 'none' : '';
""")

# boton de la barra de arriba
m=rep(m,"  show(shapeRow, round || spline || extruded, 'flex');\n","""  const corner4 = !active && objectMode && !!e && sceneObjects.size > 1 && (e.clonerMode != null ? e.clonerMode !== 'corners' : isSolidBooleanCandidate(e));
  show(shapeRow, round || spline || extruded || corner4, 'flex');
  show(document.getElementById('quickCornerCloneBtn'), corner4, 'flex');
""")

# --- index.html
h=rep(h,'<button id="quickExtrudeBtn"','<button id="quickCornerCloneBtn" class="context-btn" style="display:none; background:#1f3224; border-color:#34603d; color:#8ee8a4;" title="Repetir esta pieza en las 4 esquinas de la base">⛶ 4 esquinas</button>\n        <button id="quickExtrudeBtn"')
h=rep(h,'<button id="arrayCloneBtn"','<button id="cornerCloneBtn" class="context-btn" style="justify-content:center; background:#1f3224; border-color:#34603d; color:#8ee8a4;" title="Repetir esta pieza en las 4 esquinas de la base">⛶ Repartir en las 4 esquinas</button>\n                <button id="arrayCloneBtn"')
h=rep(h,'<option value="linear">Lineal</option>','<option value="corners">4 esquinas</option>\n                    <option value="linear">Lineal</option>')
h=rep(h,'''                <div class="prop-row">
                  <label>Cantidad de Copias: <span id="clonerCountVal">''','''                <div class="prop-row" id="clonerCornersRow" style="display:none;">
                  <label>Base (dónde van las esquinas)</label>
                  <select id="clonerCornerBaseSelect" class="axis-input" style="background:var(--bg-input); padding:5px; border:1px solid #3f3f3f; border-radius:4px; text-align:left;"></select>
                  <label style="margin-top:6px; display:block;">Distancia al borde (<span id="clonerCornerUnit">mm</span>)</label>
                  <input id="clonerCornerMargin" data-len class="axis-input" style="background:var(--bg-input); padding:5px; border:1px solid #3f3f3f; border-radius:4px;" type="number" inputmode="decimal" min="0" step="1">
                </div>
                <div class="prop-row" id="clonerCountRow">
                  <label>Cantidad de Copias: <span id="clonerCountVal">''')
h=rep(h,'<div class="cloner-effector-block">','<div class="cloner-effector-block" id="clonerEffectorBlock">')
h=rep(h,'<option value="linear">Lineal (fila)</option>','<option value="linear">Lineal (fila)</option>\n          <option value="corners">4 esquinas de otra pieza</option>')
h=rep(h,'''      <div class="modal-field">
        <label>Cantidad de copias</label>''','''      <div class="modal-field" id="arrayCountField">
        <label>Cantidad de copias</label>''')

# --- sw.js
w=rep(w,"'./vendor/RoundedBoard.js',","'./vendor/RoundedBoard.js', './vendor/CornerCloner.js',")
v=int(re.search(r"editor3d-v(\d+)",w).group(1))
w=w.replace('editor3d-v%d'%v,'editor3d-v%d'%(v+1))
save('main.js',m,mc); save('index.html',h,hc); save('sw.js',w,wc)
print('ok v%d'%(v+1), mc, hc, wc)
