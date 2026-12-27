import io, sys
def load(p): return io.open(p, encoding='utf-8', newline='').read()
def save(p, s): io.open(p, 'w', encoding='utf-8', newline='').write(s)
def patch(path, edits):
    s = load(path)
    crlf = '\r\n' in s
    if crlf: s = s.replace('\r\n', '\n')
    for old, new, count in edits:
        n = s.count(old)
        if n != count: sys.exit('%s: se esperaba %d de %r, hay %d' % (path, count, old[:70], n))
        s = s.replace(old, new)
    save(path, s.replace('\n', '\r\n') if crlf else s)

BLOCK = load(sys.argv[1]).replace('\r\n', '\n')
main = [
 ("from './vendor/RoundedBoard.js';\n", "from './vendor/RoundedBoard.js';\nimport { syncStickers, stickerGeometry, nearestVertices } from './vendor/Stickers.js';\nimport { findCenters, drawCenters, createGuideLines } from './vendor/SmartGuides.js';\n", 1),
 ("const transform = new TransformControls(perspCam, renderer.domElement);\n", "const transform = new TransformControls(perspCam, renderer.domElement);\nlet stickerMoveId = null; // pieza cuya calcomanía se está moviendo\nconst centerLines = createGuideLines(scene); // guías de centro (como InDesign)\n", 1),
 ("  if (entry && !isLocked(entry) &&\n      toolMode !== 'sculpt' &&", "  if (entry && !isLocked(entry) && stickerMoveId !== entry.id &&\n      toolMode !== 'sculpt' &&", 1),
 ("  if (toolMode !== 'scale') {\n    handleGroup.visible = false;\n", "  if (toolMode !== 'scale' || stickerMoveId != null) {\n    handleGroup.visible = false;\n", 1),
 ("  hideDashedLine();\n  hideSnapGuides();\n}\n", "  hideDashedLine();\n  hideSnapGuides();\n  centerLines.clear();\n}\n", 1),
 ("    if (snapEnabled && selectedId != null) {\n      applyLiveFurnitureSnap(selectedId);\n    }\n    applyMultiDrag();\n    multiDrag = null;\n", "    if (snapEnabled && selectedId != null) {\n      applyLiveFurnitureSnap(selectedId);\n    }\n    if (selectedId != null) applyCenterGuides(selectedId);\n    applyMultiDrag();\n    multiDrag = null;\n", 1),
 ("    applyLiveFurnitureSnap(selectedId);\n  }\n  applyMultiDrag();\n  if (entry.kind === 'null') return;\n", "    applyLiveFurnitureSnap(selectedId);\n  }\n  applyCenterGuides(selectedId);\n  applyMultiDrag();\n  if (entry.kind === 'null') return;\n", 1),
 ("      textureAspect: e.textureAspect || null,\n", "      textureAspect: e.textureAspect || null,\n      stickers: e.stickers && e.stickers.length ? e.stickers.map(k => ({ ...k })) : null,\n", 1),
 ("    textureAspect: s.textureAspect || null,\n", "    textureAspect: s.textureAspect || null,\n    stickers: s.stickers ? s.stickers.map(k => ({ ...k })) : null,\n", 1),
 ("delete snap.sculptLoose;", "delete snap.sculptLoose; delete snap.stickers;", 1),
 ("    syncMirrorTransform(entry);\n", "    syncMirrorTransform(entry);\n    entry.stickers = srcEntry.stickers;\n", 1),
 ("    c.mesh.scale.copy(src.mesh.scale).multiplyScalar(clonerChildScaleFactor(clonerEntry, c));\n", "    c.mesh.scale.copy(src.mesh.scale).multiplyScalar(clonerChildScaleFactor(clonerEntry, c));\n    c.stickers = src.stickers;\n", 1),
 ("      if (typeof syncMaterialFXUI === 'function') syncMaterialFXUI(entry);\n", "      if (typeof syncMaterialFXUI === 'function') syncMaterialFXUI(entry);\n      syncStickerUI(entry);\n", 1),
 ("  const { bytes, exportedCount } = exportSceneToGLBBinary(new Map([...objects].filter(([, e]) => !isBoolOperand(e))), {\n    getLabel: (e) => getOutlinerDisplayName(e),\n    isLightKind,\n    getSkin: rigSkinForExport\n  });\n", "  const shown = [...objects].filter(([, e]) => !isBoolOperand(e));\n  const { bytes, exportedCount } = exportSceneToGLBBinary(new Map([...shown, ...stickerExportEntries(shown)]), {\n    getLabel: (e) => e.kind === 'sticker' ? 'Calcomania' : getOutlinerDisplayName(e),\n    isLightKind,\n    getSkin: stickerSkinForExport\n  });\n", 1),
 ("  updateBooleans(false);\n  updateBooleanView();\n  applyXray();\n", "  updateBooleans(false);\n  updateBooleanView();\n  updateStickers();\n  applyXray();\n", 1),
 ("function animate() {\n  requestAnimationFrame(animate);\n", BLOCK + "\nfunction animate() {\n  requestAnimationFrame(animate);\n", 1),
]
patch('main.js', main)

html = load('index.html').replace('\r\n', '\n')
UI = '''                <div id="stickerBlock" style="border-top:1px dashed #3e3e3e; padding-top:8px; margin-top:2px; display:flex; flex-direction:column; gap:6px;">
                  <label class="context-btn" style="justify-content:center; cursor:pointer; background:#2e2440; border-color:#6b4f9a; color:#d9c2ff;">
                    🏷️ Pegar calcomanía (PNG)...
                    <input id="stickerInput" type="file" accept=".png,image/png" style="display:none;">
                  </label>
                  <div id="stickerEdit" style="display:none; flex-direction:column; gap:6px;">
                    <div id="stickerList" style="display:flex; flex-wrap:wrap; gap:6px;"></div>
                    <div class="prop-row">
                      <label>Tamaño (<span id="stickerUnit">mm</span>)</label>
                      <input id="stickerSize" data-len type="number" inputmode="decimal" min="0.1" step="1" class="axis-input">
                    </div>
                    <div class="prop-row">
                      <label>Giro (grados)</label>
                      <input id="stickerRot" type="range" min="-180" max="180" step="5" value="0">
                    </div>
                    <button id="stickerMoveBtn" class="context-btn" style="justify-content:center;">✥ Mover calcomanía</button>
                    <button id="stickerDelBtn" class="context-btn btn-danger" style="justify-content:center;">Quitar calcomanía</button>
                  </div>
                </div>
'''
patch('index.html', [
 ('                <div id="propsDecalExtrudeRow" style="display:none;">\n', UI + '                <div id="propsDecalExtrudeRow" style="display:none;">\n', 1),
 ('Cargar Textura Propia (PNG)...', 'Textura que cubre la pieza (PNG)...', 1),
 ('      <div id="defaultToolOptions" class="context-group">\n', '''      <div id="stickerRow" class="context-group" style="display:none;">
        <span style="font-size:11px; color:#d9c2ff;">Arrastrá la calcomanía sobre la pieza</span>
        <button id="stickerDoneBtn" class="context-btn" style="background:#1e3424; border-color:#356b43; color:#8ee8a4;">✓ Listo</button>
      </div>

      <div id="defaultToolOptions" class="context-group">
''', 1),
 ('        <button id="snapToggleBtn"', '        <button id="guidesToggleBtn" class="context-btn active-cyan" title="Guías de centro: al mover, se pega al centro de otra pieza"><span>Centros: ON</span></button>\n        <button id="snapToggleBtn"', 1),
])
ALPHA = r'''// ¿La imagen tiene zonas transparentes? Sin declararlo, los visores pintan
// lo transparente del PNG como un rectángulo negro.
function hasAlpha(tex) {
  const img = tex && tex.image;
  if (!img || !img.width || !img.height || typeof document === 'undefined') return false;
  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0);
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  for (let i = 3; i < data.length; i += 4) if (data[i] < 250) return true;
  return false;
}

'''
patch('vendor/GLBExporter.js', [
 ("function textureToPngBytes(tex) {\n", ALPHA + "function textureToPngBytes(tex) {\n", 1),
 ("    if (mat.transparent && opacity < 0.999) {\n      gltfMat.alphaMode = 'BLEND';\n    }\n", "    if ((mat.userData && mat.userData.sticker) || (mat.transparent && opacity < 0.999)) {\n      gltfMat.alphaMode = 'BLEND';\n    } else if (hasAlpha(mat.map)) {\n      gltfMat.alphaMode = 'MASK';\n      gltfMat.alphaCutoff = 0.5;\n    }\n", 1),
])
patch('sw.js', [
 ("'editor3d-v80'", "'editor3d-v81'", 1),
 ("'./vendor/FurnitureCutList.js',", "'./vendor/FurnitureCutList.js',\n  './vendor/Stickers.js', './vendor/SmartGuides.js', './vendor/three-addons/geometries/DecalGeometry.js',", 1),
])
print('ok')
