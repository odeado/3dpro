"""Cambios puntuales para sumar los herrajes. Uso: python3 patch.py <carpeta de la app>
Cada reemplazo exige una sola coincidencia; si algo no calza no se escribe nada."""
import sys, os

root = sys.argv[1]
files = {}


def load(name):
    if name not in files:
        with open(os.path.join(root, name), encoding='utf-8', newline='') as f:
            text = f.read()
        files[name] = [text.replace('\r\n', '\n'), '\r\n' in text]
    return files[name]


def swap(name, old, new):
    item = load(name)
    if new in item[0]:
        return
    n = item[0].count(old)
    if n != 1:
        sys.exit(f'{name}: {n} coincidencias para {old[:70]!r}')
    item[0] = item[0].replace(old, new)


M = 'main.js'
swap(M, "import { createAssembly } from './vendor/Assembly.js';\n",
     "import { createAssembly } from './vendor/Assembly.js';\nimport { createHardware, buildHardwareGeometry } from './vendor/Hardware.js';\n")
swap(M, "const PRIM_SPECS = {\n  cube: {",
     "const PRIM_SPECS = {\n  hardware: { // pernos, tornillos y tapones (vendor/Hardware.js)\n    defaults: { type: 'tornillo', d: 4, len: 30, depth: 0 },\n    build: (p) => buildHardwareGeometry(p),\n    fields: []\n  },\n  cube: {")
swap(M, "  model: '📦 Pieza importada',\n", "  model: '📦 Pieza importada',\n  hardware: '🔩 Herraje',\n")
swap(M, "  if (kind === 'mono-guide') { showMonoGuide(0); return; }\n",
     "  if (kind && kind.startsWith('herraje-')) { ensureObjectModeForInsert(); hardware.open(kind.slice(8)); return; }\n  if (kind === 'mono-guide') { showMonoGuide(0); return; }\n")
swap(M, "  if (assembly.pick(ownerId)) return; // con Armado abierto, tocar muestra quien es\n",
     "  if (assembly.pick(ownerId)) return; // con Armado abierto, tocar muestra quien es\n  if (toolMode !== 'sculpt' && hardware.tap(clientX, clientY, rect, cam)) return;\n")
swap(M, "    if (entry.kind === 'model') return; // un mono o un camion importado no son tablas\n",
     "    if (entry.kind === 'model') return; // un mono o un camion importado no son tablas\n    if (entry.kind === 'hardware') return; // pernos, tornillos y tapones no se cortan\n")
swap(M, "    } else if (e.kind !== 'hair' && e.mesh.geometry && e.mesh.geometry.attributes.position) {",
     "    } else if (e.kind !== 'hair' && !(e.kind === 'hardware' && ax !== 1) && e.mesh.geometry && e.mesh.geometry.attributes.position) {")
swap(M, "round: ['cylinder', 'cone', 'pipe', 'capsule'].includes(e.kind),",
     "round: ['cylinder', 'cone', 'pipe', 'capsule', 'hardware'].includes(e.kind),")
swap(M, "  showToast\n});\nanimate();\n", """  showToast
});

const hardware = createHardware({
  wrap, sceneObjects, showToast,
  isAncestorHidden, isBoolOperand, boolOperands, isGenerator, generatorOfCopy, refreshGenerators,
  sourceGeometry: boolSourceGeometry,
  subtreeIds: getSubtreeIds,
  selectionIds,
  deselect: () => selectMany([]),
  save: () => { renderLayerList(); if (selectedId != null) selectObject(selectedId); pushHistory(); },
  finish: () => { selectMany([]); renderLayerList(); pushHistory(); },
  addGroup: (name, parentId) => {
    const built = buildObject('null');
    const id = objIdCounter++;
    built.pickMesh.userData.ownerId = id;
    const entry = { id, kind: 'null', mesh: built.node, pickMesh: built.pickMesh, visible: true, parentId, sculpted: false, name, collapsed: true };
    parentNodeOf(parentId).add(built.node);
    sceneObjects.set(id, entry);
    return entry;
  },
  addPiece: (group, piece) => {
    const built = buildObject('hardware', piece.color, { primParams: piece.hw, roughness: piece.roughness, metalness: piece.metalness });
    const id = objIdCounter++;
    built.pickMesh.userData.ownerId = id;
    const node = parentNodeOf(group.id);
    node.updateWorldMatrix(true, false);
    new THREE.Matrix4().compose(piece.position, piece.quaternion, new THREE.Vector3(1, 1, 1))
      .premultiply(node.matrixWorld.clone().invert())
      .decompose(built.node.position, built.node.quaternion, built.node.scale);
    node.add(built.node);
    sceneObjects.set(id, { id, kind: 'hardware', mesh: built.node, pickMesh: built.pickMesh, visible: true, parentId: group.id,
      sculpted: false, name: piece.name, collapsed: false, primParams: { ...piece.hw } });
  },
  restyle: (entry, look) => {
    rebuildPrimitiveGeometry(entry);
    const mat = getFrontMaterial(entry);
    if (look.color != null) mat.color.setHex(look.color);
    mat.roughness = look.roughness;
    mat.metalness = look.metalness;
  }
});
animate();
""")

A = 'vendor/Assembly.js'
swap(A, "    it.screw = asm.screw != null ? asm.screw : SCREW_NAME.test(it.name) || biggest < diag * 0.05;\n",
     "    const hw = it.entry.kind === 'hardware' ? it.entry.primParams : null; // ya sabe para donde sale: su eje Y\n"
     "    it.screw = asm.screw != null ? asm.screw : !!hw || SCREW_NAME.test(it.name) || biggest < diag * 0.05;\n")
swap(A, "      if (dir.dot(away) < -1e-6 || (Math.abs(dir.dot(away)) <= 1e-6 && dir.y < 0)) dir.negate();\n",
     "      if (!hw && (dir.dot(away) < -1e-6 || (Math.abs(dir.dot(away)) <= 1e-6 && dir.y < 0))) dir.negate();\n")
swap(A, "    node.onlyScrews = node.all.every((p) => p.screw);\n",
     "    node.onlyScrews = node.all.every((p) => p.screw);\n"
     "    node.cap = node.all.every((p) => p.entry.kind === 'hardware' && p.entry.primParams.type === 'tapon'); // tapan al final\n")
swap(A, "      a.onlyScrews - b.onlyScrews || a.minY - b.minY",
     "      a.cap - b.cap || a.onlyScrews - b.onlyScrews || a.minY - b.minY")

H = 'index.html'
swap(H, '          <button class="abtn" data-add="board-plinth">📏 Zócalo (18mm)</button>\n          <div class="dropdown-divider"></div>\n',
     '          <button class="abtn" data-add="board-plinth">📏 Zócalo (18mm)</button>\n          <div class="dropdown-divider"></div>\n'
     '          <button class="abtn" data-add="herraje-perno">🔩 Perno soberbio</button>\n'
     '          <button class="abtn" data-add="herraje-tornillo">🪛 Tornillo para madera</button>\n'
     '          <button class="abtn" data-add="herraje-tapon">🔘 Tapón</button>\n'
     '          <div class="dropdown-divider"></div>\n')

# sw.js: agregar el modulo y subir la version (sobre lo que haya ahora)
S = load('sw.js')
if './vendor/Hardware.js' not in S[0]:
    import re
    swap('sw.js', "'./vendor/Assembly.js',", "'./vendor/Assembly.js', './vendor/Hardware.js',")
    S[0], n = re.subn(r"editor3d-v(\d+)", lambda m: f'editor3d-v{int(m.group(1)) + 1}', S[0], count=1)
    if n != 1:
        sys.exit('sw.js: sin version')

for name, (text, crlf) in files.items():
    with open(os.path.join(root, name), 'w', encoding='utf-8', newline='') as f:
        f.write(text.replace('\n', '\r\n') if crlf else text)
print('OK', ', '.join(files))
