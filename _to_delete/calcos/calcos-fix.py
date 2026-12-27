import io
def patch(path, edits):
    s = io.open(path, encoding='utf-8', newline='').read()
    crlf = '\r\n' in s
    if crlf: s = s.replace('\r\n', '\n')
    for old, new in edits:
        assert s.count(old) == 1, (path, old[:60], s.count(old))
        s = s.replace(old, new)
    io.open(path, 'w', encoding='utf-8', newline='').write(s.replace('\n', '\r\n') if crlf else s)
patch('vendor/SmartGuides.js', [
 ('// Dibuja las líneas de los ejes alineados. boxA ya está en su lugar final.\nexport function drawCenters(lines, boxA, found, px) {', '// Dibuja las líneas de los ejes alineados. boxA ya está en su lugar final.\n// eye: posición de la cámara, para poner la línea larga del lado que se ve.\nexport function drawCenters(lines, boxA, found, px, eye) {'),
 ('''    const up = center.clone();
    up[n] = cA[n];
    lines.line(center, up, px);
    lines.dot(center, px);
''', '''    lines.dot(center, px);
    // Línea larga por los dos centros, de punta a punta de ambas piezas.
    const low = cB.clone();
    low[t] = eye[t] >= cB[t] ? Math.max(boxA.max[t], boxB.max[t]) : Math.min(boxA.min[t], boxB.min[t]);
    const high = low.clone();
    low[n] = Math.min(boxA.min[n], boxB.min[n]) - 14 * px;
    high[n] = Math.max(boxA.max[n], boxB.max[n]) + 14 * px;
    lines.line(low, high, px);
'''),
])
patch('main.js', [
 ('  drawCenters(centerLines, boxA.translate(move), found, px);\n', '  drawCenters(centerLines, boxA.translate(move), found, px, activeCamera.position);\n'),
 ('''    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion);
    u = up.applyMatrix3(''', '''    // Derecha como la pieza; en la tapa de arriba o abajo, como se la mira.
    const up = new THREE.Vector3(0, 1, 0);
    const out = n.clone().applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld)).normalize();
    if (Math.abs(out.y) > 0.9) {
      up.applyQuaternion(cam.quaternion).setY(0);
      if (Math.abs(up.x) > Math.abs(up.z)) up.set(Math.sign(up.x), 0, 0); else up.set(0, 0, Math.sign(up.z) || -1);
    }
    u = up.applyMatrix3('''),
])
print('ok')
