import os
os.chdir(os.path.expanduser('~/mnt/3DPro'))
def load(f):
    t=open(f,encoding='utf-8',newline='').read()
    return t.replace('\r\n','\n'), '\r\n' in t
def save(f,t,cr):
    open(f,'w',encoding='utf-8',newline='').write(t.replace('\n','\r\n') if cr else t)
m,mcr=load('main.js')
ed=open(os.path.expanduser('~/work/editor.js'),encoding='utf-8').read()
def rep(old,new):
    global m
    assert m.count(old)==1,(old,m.count(old))
    m=m.replace(old,new)
a=m.index('let splinePoints = [];      // world-space')
lines=m[:a].split('\n')
k=len(lines)-1
while k>0 and (lines[k-1].startswith('//') or lines[k-1]==''): k-=1
a0=len('\n'.join(lines[:k]))+1
b=m.index('// GENERADOR: REVOLUCION / LATHE'); b=m.rfind('// ====',0,b)
m=m[:a0]+'\n'+ed+m[b:]
rep("import { performBooleanCSG","import * as SplinePath from './vendor/SplinePath.js';\nimport { performBooleanCSG")
rep("""  if (splineDragging) {
    onSplinePointDrag(e.clientX, e.clientY);
    return;
  }
""","")
rep("""  if (splineDragging) {
    stopSplinePointDrag();
  }
""","")
rep("""    clearSplinePreview();
    splinePoints = [];
    splineDraftSharp = [];
    splineDraftHistory = [];
    splineDraftHistoryIndex = -1;
    stopSplinePointEdit();""","""    discardSplineDraft();
    stopSplinePointEdit();""")
rep("""      else { syncSplineClosedCheckbox(); updateHistoryButtons(); }
    } else {
      syncSplineClosedCheckbox();
      updateHistoryButtons();
    }""","""      else stopSplinePointEdit();
    } else {
      stopSplinePointEdit();
    }""")
rep("  const profile = latheProfileFromPoints(entry.splinePoints);","""  const profile = latheProfileFromPoints(hasHandles(entry)
    ? SplinePath.sample(entry.splinePoints, entry.splineHandles, !!entry.closed, 16)
        .filter((p, i, all) => !i || p.distanceTo(all[i - 1]) > 0.01)
    : entry.splinePoints);""")
rep("function buildTaperedTubeGeometry(points, rootRadius, tipRadius, radialSegments = 6) {\n  const curve = new THREE.CatmullRomCurve3(points);\n  const segs = Math.max(6, (points.length - 1) * 3);",
    "function buildTaperedTubeGeometry(points, rootRadius, tipRadius, radialSegments = 6, path = null) {\n  const curve = path || new THREE.CatmullRomCurve3(points);\n  const segs = path ? Math.max(48, points.length * 16) : Math.max(6, (points.length - 1) * 3);")
rep("buildTaperedTubeGeometry(entry.splinePoints, root, tip, segs);","buildTaperedTubeGeometry(entry.splinePoints, root, tip, segs, hasHandles(entry) ? splineCurveOf(entry) : null);")
rep("""function extrudeProfileFromPoints(points, sharp) {
  const xs""","""function extrudeProfileFromPoints(anchors, sharp, handles) {
  // Con tiradores el contorno es la curva de pluma; sin ellos, la de siempre
  const points = handles ? SplinePath.sample(anchors, handles, true, 24) : anchors;
  const xs""")
for ax in 'xyz':
    rep("axis = '%s'; flatValue = avg(%ss);"%(ax,ax),"axis = '%s'; flatValue = avg(anchors.map(p => p.%s));"%(ax,ax))
rep("  // Recorre el contorno CERRADO con sampleCurveWithCorners","  if (handles) return { axis, flatValue, points2D: shape2D };\n\n  // Recorre el contorno CERRADO con sampleCurveWithCorners")
rep("(entry.kind !== 'spline' && entry.kind !== 'extrude') || !entry.splinePoints || entry.splinePoints.length < 3) return;",
    "(entry.kind !== 'spline' && entry.kind !== 'extrude') || !entry.splinePoints || entry.splinePoints.length < (hasHandles(entry) ? 2 : 3)) return;")
rep("extrudeProfileFromPoints(entry.splinePoints, entry.splineSharp);","extrudeProfileFromPoints(entry.splinePoints, entry.splineSharp, hasHandles(entry) ? entry.splineHandles : null);")
rep("  entry.kind = 'extrude';\n  entry.extrudeDepth = d;","  entry.kind = 'extrude';\n  entry.closed = true;\n  entry.extrudeDepth = d;")
rep("  entry.splinePoints = data.points;\n","  entry.splinePoints = data.points;\n  entry.splineHandles = null;\n")
rep("        s.splineSharp = e.splineSharp ? e.splineSharp.slice() : e.splinePoints.map(() => false);\n",
    "        s.splineSharp = e.splineSharp ? e.splineSharp.slice() : e.splinePoints.map(() => false);\n        s.splineHandles = hasHandles(e) ? SplinePath.packHandles(e.splineHandles) : null;\n")
rep("    splineSharp: s.splineSharp ? s.splineSharp.slice() : undefined,\n",
    "    splineSharp: s.splineSharp ? s.splineSharp.slice() : undefined,\n    splineHandles: s.splineHandles ? SplinePath.unpackHandles(s.splineHandles) : undefined,\n")
rep("const curve = new THREE.CatmullRomCurve3(target.splinePoints, closed);","const curve = splineCurveOf(target);")
rep("""      const worldPts = targetSpline.splinePoints.map(p => p.clone().applyMatrix4(targetSpline.mesh.matrixWorld));
      const curve = new THREE.CatmullRomCurve3(worldPts, !!targetSpline.closed);""","      const curve = splineCurveOf(targetSpline, targetSpline.mesh.matrixWorld);")
rep("    return e.splinePoints.map(p => p.clone().applyMatrix4(e.mesh.matrixWorld));","""    if (hasHandles(e)) return splineCurveOf(e, e.mesh.matrixWorld).getSpacedPoints(32);
    return e.splinePoints.map(p => p.clone().applyMatrix4(e.mesh.matrixWorld));""")
rep("  show(shapeRow, round || spline || extruded || corner4, 'flex');","""  const curve = !active && objectMode && !!e && !isLocked(e) && canEditSplinePoints(e);
  show(shapeRow, round || spline || extruded || corner4 || curve, 'flex');
  show(document.getElementById('quickCurveBtn'), curve, 'flex');""")
a=m.index("// En la barra de Curvas: termina el trazo")
b=m.index("// Vista en vivo al arrastrar o usar las flechitas",a)
m=m[:a]+"""document.getElementById('quickCurveBtn').addEventListener('click', () => setMode('spline'));
// En la barra de Curvas: termina el trazo (si hay uno) y le aplica Extruir / Torno / Tubo
function curveForGenerator(min) {
  if (splineEditingId == null && splinePoints.length) {
    const bezier = splineDraftHandles.some(h => h.i.lengthSq() + h.o.lengthSq() > 0);
    if (splinePoints.length < (bezier ? 2 : min)) { showToast('Hacen falta al menos ' + min + ' puntos.', 'info'); return null; }
    finishSplineDraw();
  }
  const entry = selectedId != null ? sceneObjects.get(selectedId) : null;
  if (!entry || entry.kind !== 'spline') { showToast('Primero dibuja una curva o elige una.', 'info'); return null; }
  return entry;
}
document.getElementById('splineExtrudeBtn').addEventListener('click', () => {
  if (curveForGenerator(3)) extrudeSelectedSpline();
});
[['splineLatheBtn', applyLathe], ['splineTubeBtn', applyTube]].forEach(([id, apply]) => {
  document.getElementById(id).addEventListener('click', () => {
    const entry = curveForGenerator(2);
    if (!entry) return;
    apply(entry);
    selectObject(entry.id); // queda en Curvas: la figura sigue a los puntos
    pushHistory();
  });
});
"""+m[b:]
rep("  if (!entry.splinePoints || entry.splinePoints.length < 3) {\n    showToast('Hacen falta al menos 3 puntos para cerrar",
    "  if (!entry.splinePoints || entry.splinePoints.length < (hasHandles(entry) ? 2 : 3)) {\n    showToast('Hacen falta al menos 3 puntos para cerrar")
rep("e.kind === 'spline' && !isLocked(e) && !!e.splinePoints && e.splinePoints.length >= 3;","e.kind === 'spline' && !isLocked(e) && !!e.splinePoints && e.splinePoints.length >= (hasHandles(e) ? 2 : 3);")
rep("  tickShapes();\n  updateHUDPositions();","  tickShapes();\n  tickSplineOverlay();\n  updateHUDPositions();")
for bad in ['splineDraftSharp','splinePointMeshes','splinePointGroup','refreshSplinePointHandles','syncSplineClosedCheckbox','syncSplineSharpCheckbox','clearSplinePreview','updateSplinePreview','splineSharpCheck','rebuildSplineEditHandles','draggingSplinePointIndex','splinePreviewMesh']:
    for i,l in enumerate(m.split('\n')):
        if bad in l: print(bad,i+1,l.strip())
save('main.js',m,mcr)

h,hcr=load('index.html')
a=h.index('      <div id="splineRow"'); b=h.index('<span id="splinePointCount"'); b=h.index('      </div>',b)
presets=''.join(l+'\n' for l in h[a:b].split('\n') if 'spline-preset-btn' in l)
row='''      <div id="splineRow" class="context-group" style="display:none;">
        <button id="splineCornerBtn" class="context-btn" title="Punto recto (o doble toque en el punto)">∟ Todo recto</button>
        <button id="splineSmoothBtn" class="context-btn" title="Punto curvo, con tiradores (o doble toque en el punto)">◠ Todo curvo</button>
        <button id="splineDeleteBtn" class="context-btn" title="Borrar el punto elegido (Supr)">✕ Borrar punto</button>
        <label class="context-slider"><input id="splineClosedCheck" type="checkbox"> Cerrar</label>
        <button id="splineFinishBtn" class="context-btn" style="background:#1e3424; border-color:#356b43; color:#8ee8a4;" title="Terminar la curva (Enter)">✓ Listo</button>
        <button id="splineNewBtn" class="context-btn" title="Dibujar otra curva">＋ Nueva curva</button>
        <button id="splineExtrudeBtn" class="context-btn" style="background:#1f3025; border-color:#336143; color:#85e3a8;" title="Dar volumen a la curva">⬆ Extruir</button>
        <button id="splineLatheBtn" class="context-btn" style="background:#312134; border-color:#613669; color:#e4a1f0;" title="Girar la curva 360° alrededor del eje">🥂 Torno</button>
        <button id="splineTubeBtn" class="context-btn" style="background:#1e2b36; border-color:#33536b; color:#8fd0f0;" title="Tubo que sigue la curva">🧴 Tubo</button>
        <span id="splinePointCount" style="color:#8a929e; font-size:11px; white-space:nowrap;"></span>
        <span style="color:#9e9e9e; font-size:11px; margin-left:8px;">Formas:</span>
'''+presets
h=h[:a]+row+h[b:]
anchor='        <label id="quickDepthLabel"'
assert h.count(anchor)==1
h=h.replace(anchor,'        <button id="quickCurveBtn" class="context-btn" style="display:none; background:#1d2c42; border-color:#3b6ea8; color:#9fd0ff;" title="Cambiar la forma moviendo sus puntos">✒ Editar curva</button>\n'+anchor)
css='''  #splineOverlay { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; overflow: hidden; z-index: 4; }
  #splineOverlay .sp-line { fill: none; stroke: #2f9bff; stroke-width: 2; }
  #splineOverlay .sp-guide { fill: none; stroke: #2f9bff; stroke-width: 1; stroke-dasharray: 4 4; }
  #splineOverlay .sp-arm { stroke: #2f9bff; stroke-width: 1.5; }
  #splineOverlay .sp-knob { fill: #2f9bff; stroke: #fff; stroke-width: 2; }
  #splineOverlay .sp-point { fill: #fff; stroke: #1673d1; stroke-width: 2; }
  #splineOverlay .sp-point.first { stroke: #2fbf5b; stroke-width: 3; }
  #splineOverlay .sp-point.on { fill: #1673d1; stroke: #fff; }
  #splineRow .context-btn:disabled { opacity: .4; }
'''
i=h.index('</style>'); h=h[:i]+css+h[i:]
save('index.html',h,hcr)
s,scr=load('sw.js')
assert 'editor3d-v83' in s and "'./vendor/SplinePresets.js'," in s
s=s.replace('editor3d-v83','editor3d-v84').replace("'./vendor/SplinePresets.js',","'./vendor/SplinePresets.js', './vendor/SplinePath.js',")
save('sw.js',s,scr)
