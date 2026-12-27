import sys,re
def sub(f,old,new,count=1):
    s=open(f,encoding='utf-8',newline='').read()
    crlf='\r\n' in s
    if crlf: old=old.replace('\n','\r\n'); new=new.replace('\n','\r\n')
    n=s.count(old)
    assert n==count,(f,old,n)
    open(f,'w',encoding='utf-8',newline='').write(s.replace(old,new))
m='main.js'
sub(m,"import { createHardware, buildHardwareGeometry } from './vendor/Hardware.js';","import { createHardware, buildHardwareGeometry } from './vendor/Hardware.js';\nimport { createThread, buildThreadGeometry, THREADABLE } from './vendor/Thread.js';")
sub(m,"  hardware: '🔩 Herraje',\n","  hardware: '🔩 Herraje',\n  thread: '🌀 Rosca',\n")
sub(m,"const PRIM_SPECS = {\n","const PRIM_SPECS = {\n  thread: { // pieza redonda enroscada (vendor/Thread.js)\n    defaults: { pitch: 5, depth: 3, length: 0, from: 'abajo', tip: 'chaflan', shape: 'filo', hand: 'derecha', side: 'fuera' },\n    build: (p) => buildThreadGeometry(p),\n    fields: []\n  },\n")
sub(m,"  if (kind && kind.startsWith('herraje-')) {","  if (kind === 'herraje-rosca') { ensureObjectModeForInsert(); hardware.hide(); thread.show(); return; }\n  if (kind && kind.startsWith('herraje-')) { thread.hide(); }\n  if (kind && kind.startsWith('herraje-')) {")
sub(m,"    if (latheApplyBtn) latheApplyBtn.style.display = (entry.kind === 'spline') ? 'flex' : 'none';\n","    if (latheApplyBtn) latheApplyBtn.style.display = (entry.kind === 'spline') ? 'flex' : 'none';\n    const threadBtn = document.getElementById('threadBtn');\n    if (threadBtn) threadBtn.style.display = THREADABLE.includes(entry.kind) ? 'flex' : 'none';\n")
sub(m,"function renderPrimParamsSection(entry) {\n","function renderPrimParamsSection(entry) {\n  queueMicrotask(() => thread.refresh());\n")
sub(m,"['cylinder', 'cone', 'pipe', 'capsule', 'hardware'].includes(e.kind)","['cylinder', 'cone', 'pipe', 'capsule', 'hardware', 'thread'].includes(e.kind)")
sub(m,"const hardware = createHardware({\n","""// ROSCA (vendor/Thread.js): la pieza pasa a 'thread' y recuerda como era
const threadSplineKeys = ['splinePoints', 'splineHandles', 'splineSharp', 'closed', 'latheSegments', 'latheCaps', 'splinePreset', 'splineParams'];
const thread = createThread({
  wrap, showToast,
  selected: () => Array.from(selectionIds()).map(id => sceneObjects.get(id)).filter(e => e && generatorOfCopy(e.id) == null),
  worldScale: (entry) => { entry.mesh.updateWorldMatrix(true, false); return entry.mesh.getWorldScale(new THREE.Vector3()); },
  rebuild: (entry) => { entry.sculpted = false; rebuildPrimitiveGeometry(entry); refreshGenerators(); },
  convert: (entry, params) => {
    const orig = { kind: entry.kind, sculpted: !!entry.sculpted, primParams: entry.primParams ? { ...entry.primParams } : null,
      corners: entry.corners || null };
    if (entry.kind === 'lathe' || entry.sculpted || entry.corners) orig.geo = serializeGeometry(entry.mesh.geometry);
    if (entry.splinePoints) {
      threadSplineKeys.forEach(k => { orig[k] = entry[k]; });
      orig.splinePoints = entry.splinePoints.map(p => [p.x, p.y, p.z]);
      orig.splineHandles = hasHandles(entry) ? SplinePath.packHandles(entry.splineHandles) : null;
    }
    entry.kind = 'thread';
    entry.corners = null;
    entry.sculpted = false;
    entry.primParams = { ...params, orig };
    rebuildPrimitiveGeometry(entry);
    getFrontMaterial(entry).side = THREE.FrontSide;
    refreshGenerators();
  },
  revert: (entry) => {
    const orig = entry.primParams.orig;
    if (!orig) return;
    entry.kind = orig.kind;
    entry.sculpted = orig.sculpted;
    entry.corners = orig.corners;
    entry.primParams = orig.primParams ? { ...orig.primParams } : undefined;
    if (orig.splinePoints) {
      threadSplineKeys.forEach(k => { entry[k] = orig[k]; });
      entry.splinePoints = orig.splinePoints.map(a => new THREE.Vector3(a[0], a[1], a[2]));
      entry.splineHandles = orig.splineHandles ? SplinePath.unpackHandles(orig.splineHandles) : undefined;
    }
    entry.mesh.geometry.dispose();
    entry.mesh.geometry = orig.geo ? geometryFromSerialized(orig.geo) : geometryFor(orig.kind, entry.primParams);
    refreshDependentCloners(entry.id);
    refreshGenerators();
  },
  finish: () => { renderLayerList(); if (selectedId != null) selectObject(selectedId); pushHistory(); }
});
document.getElementById('threadBtn')?.addEventListener('click', () => { hardware.hide(); thread.show(); });

const hardware = createHardware({
""")
h='index.html'
sub(h,'<button class="abtn" data-add="herraje-tapon">🔘 Tapón</button>','<button class="abtn" data-add="herraje-tapon">🔘 Tapón</button>\n          <button class="abtn" data-add="herraje-rosca">🌀 Rosca (enroscar pieza)</button>')
sub(h,'<button id="latheApplyBtn" class="context-btn"','<button id="threadBtn" class="context-btn" style="display:none; justify-content:center;">🌀 Rosca</button>\n                <button id="latheApplyBtn" class="context-btn"')
sub('sw.js',"editor3d-v92","editor3d-v93")
sub('sw.js',"'./vendor/Hardware.js', ","'./vendor/Hardware.js', './vendor/Thread.js', ")
