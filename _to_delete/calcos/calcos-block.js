// ===================== Guías de centro (estilo InDesign) =====================
let guidesOn = localStorage.getItem('editor3d.centerGuides') !== 'off';
const guidesToggleBtn = document.getElementById('guidesToggleBtn');
function showGuidesState() {
  guidesToggleBtn.querySelector('span').textContent = guidesOn ? 'Centros: ON' : 'Centros: OFF';
  guidesToggleBtn.classList.toggle('active-cyan', guidesOn);
}
guidesToggleBtn.addEventListener('click', () => {
  guidesOn = !guidesOn;
  localStorage.setItem('editor3d.centerGuides', guidesOn ? 'on' : 'off');
  centerLines.clear();
  showGuidesState();
});
showGuidesState();

// Cuántos mm mide un píxel a la altura de "point".
function mmPerPixelAt(point) {
  const h = (fourViewMode ? quadrantRectDOM(activeQuadrant).height : wrap.clientHeight) || 1;
  const cam = activeCamera;
  return cam.isPerspectiveCamera
    ? 2 * cam.position.distanceTo(point) * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) / (cam.zoom * h)
    : (cam.top - cam.bottom) / (cam.zoom * h);
}

function applyCenterGuides(id) {
  const entry = sceneObjects.get(id);
  centerLines.clear();
  if (!guidesOn || !entry || snapPaused || toolMode !== 'translate' || isLightKind(entry.kind)) return;
  const boxA = entryWorldBox(entry);
  if (boxA.isEmpty()) return;
  const others = [];
  sceneObjects.forEach((other, otherId) => {
    if (otherId === id || other.kind === 'null' || other.kind === 'spline' || isLightKind(other.kind) || !other.visible || isAncestorHidden(other)) return;
    if (multiSelectedIds.size && selectionIds().some(s => s === otherId || isDescendantOf(otherId, s))) return;
    if (isDescendantOf(otherId, id) || isDescendantOf(id, otherId) || isOwnCopy(otherId, id) || isBoolOperand(other)) return;
    other.mesh.updateMatrixWorld(true);
    others.push(entryWorldBox(other));
  });
  const free = ['x', 'y', 'z'].filter(a => !transform.axis || transform.axis.includes(a.toUpperCase()));
  const px = mmPerPixelAt(boxA.getCenter(new THREE.Vector3()));
  const found = findCenters(boxA, others, free, (COARSE_POINTER ? 14 : 9) * px);
  const move = new THREE.Vector3();
  Object.keys(found).forEach(a => { move[a] = -found[a].diff; });
  moveEntryWorld(entry, move.x, move.y, move.z);
  drawCenters(centerLines, boxA.translate(move), found, px);
}

// ===================== Calcomanías sobre el color =====================
const stickerInput = document.getElementById('stickerInput');
const stickerBlock = document.getElementById('stickerBlock');
const stickerEdit = document.getElementById('stickerEdit');
const stickerList = document.getElementById('stickerList');
const stickerSize = document.getElementById('stickerSize');
const stickerRot = document.getElementById('stickerRot');
const stickerMoveBtn = document.getElementById('stickerMoveBtn');
const stickerDelBtn = document.getElementById('stickerDelBtn');
const stickerRow = document.getElementById('stickerRow');
let stickerActive = null; // id de la calcomanía que editan los controles
let stickerDrag = null;
const stickerLoading = new Set();

const takesStickers = (e) => !!(e && e.mesh.isMesh && e.mesh.material && e.mesh.geometry && e.mesh.geometry.attributes.position &&
  e.kind !== 'null' && e.kind !== 'spline' && e.kind !== 'decal' && !isLightKind(e.kind));

function stickerTexture(src) {
  if (textureImageCache[src]) return textureImageCache[src];
  if (!stickerLoading.has(src)) {
    stickerLoading.add(src);
    loadTextureFromDataUrl(src).catch(err => console.error('No se pudo cargar la calcomanía:', err));
  }
  return null;
}

// Escala acumulada de la pieza y sus grupos (sin mezclar los giros).
function stickerScale(mesh) {
  const s = mesh.scale.clone();
  for (let p = mesh.parent; p && p !== scene; p = p.parent) s.multiply(p.scale);
  return s;
}

function updateStickers() {
  if (stickerMoveId != null) {
    const e = sceneObjects.get(stickerMoveId);
    if (selectedId !== stickerMoveId || !e || !e.stickers || !e.stickers.length || !['translate', 'rotate', 'scale'].includes(toolMode)) stopStickerMove();
  }
  sceneObjects.forEach(entry => {
    if (!entry.mesh.isMesh || (!entry.stickers && !entry.mesh.userData.stickerState)) return;
    syncStickers(entry.mesh, entry.stickers, {
      scale: stickerScale(entry.mesh),
      getTexture: stickerTexture,
      opacity: xrayOf(entry),
      restPosition: entry._rig ? entry._rig.rest.position : null
    });
  });
}

function activeSticker(entry) {
  const list = (entry && entry.stickers) || [];
  return list.find(k => k.id === stickerActive) || list[list.length - 1] || null;
}

// Las listas se comparten con las copias de Clonador/Simetría: se reemplazan, no se tocan.
function changeSticker(entry, changes) {
  const cur = activeSticker(entry);
  if (cur) entry.stickers = entry.stickers.map(k => (k === cur ? { ...k, ...changes } : k));
}

function syncStickerUI(entry) {
  stickerBlock.style.display = takesStickers(entry) ? 'flex' : 'none';
  const cur = activeSticker(entry);
  stickerEdit.style.display = cur ? 'flex' : 'none';
  stickerList.textContent = '';
  if (!cur) return;
  stickerActive = cur.id;
  if (entry.stickers.length > 1) entry.stickers.forEach(k => {
    const b = document.createElement('button');
    b.type = 'button';
    b.style.cssText = `width:40px;height:40px;padding:2px;border-radius:4px;cursor:pointer;background:#555;border:2px solid ${k === cur ? '#c79bff' : '#333'};`;
    const img = document.createElement('img');
    img.src = k.src;
    img.alt = 'Calcomanía';
    img.style.cssText = 'width:100%;height:100%;object-fit:contain;';
    b.appendChild(img);
    b.addEventListener('click', () => { stickerActive = k.id; syncStickerUI(entry); });
    stickerList.appendChild(b);
  });
  const cm = typeof displayUnit !== 'undefined' && displayUnit === 'cm';
  document.getElementById('stickerUnit').textContent = cm ? 'cm' : 'mm';
  if (document.activeElement !== stickerSize) stickerSize.value = +(cm ? cur.size / 10 : cur.size).toFixed(1);
  stickerRot.value = cur.rot;
  stickerMoveBtn.textContent = stickerMoveId === entry.id ? '✓ Listo' : '✥ Mover calcomanía';
}

function startStickerMove(entry) {
  if (isLocked(entry)) return;
  if (!['translate', 'rotate', 'scale'].includes(toolMode)) setMode('translate');
  stickerMoveId = entry.id;
  transform.detach();
  updateHandles(entry.id);
  stickerRow.style.display = '';
  document.getElementById('defaultToolOptions').style.display = 'none';
  syncStickerUI(entry);
}

function stopStickerMove() {
  if (stickerMoveId == null) return;
  stickerMoveId = null;
  stickerDrag = null;
  orbit.enabled = true;
  centerLines.clear();
  stickerRow.style.display = 'none';
  document.getElementById('defaultToolOptions').style.display = '';
  const entry = selectedId != null ? sceneObjects.get(selectedId) : null;
  if (entry) {
    syncTransformGizmo(entry);
    updateHandles(entry.id);
    syncStickerUI(entry);
  }
}

function stickerHit(entry, clientX, clientY) {
  const { rect, cam } = getPointerRayContext(clientX, clientY);
  pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, cam);
  entry.mesh.updateWorldMatrix(true, false);
  const hit = raycaster.intersectObject(entry.mesh, false)[0];
  return hit ? { hit, cam } : null;
}

// Punto, normal y "arriba" de la calcomanía donde se tocó. Cerca del centro
// de la cara se pega ahí y muestra las guías.
function stickerSpot(entry, { hit, cam }, previous) {
  const mesh = entry.mesh;
  const p = mesh.worldToLocal(hit.point.clone());
  const n = hit.face.normal.clone().normalize();
  centerLines.clear();
  if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
  const box = mesh.geometry.boundingBox, center = box.getCenter(new THREE.Vector3());
  const axes = ['x', 'y', 'z'];
  const k = axes.reduce((a, b) => (Math.abs(n[b]) > Math.abs(n[a]) ? b : a));
  const px = mmPerPixelAt(hit.point), scale = stickerScale(mesh);
  const snapped = p.clone(), on = [];
  axes.filter(a => a !== k).forEach(a => {
    if (guidesOn && Math.abs(p[a] - center[a]) * Math.abs(scale[a]) < 9 * px) { snapped[a] = center[a]; on.push(a); }
  });
  if (on.length) {
    // Solo si ese punto sigue estando sobre la pieza.
    const out = n.clone().applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld)).normalize();
    const at = mesh.localToWorld(snapped.clone());
    raycaster.set(at.clone().addScaledVector(out, 5), out.clone().negate());
    const again = raycaster.intersectObject(mesh, false)[0];
    if (again && Math.abs(again.distance - 5) < 1) {
      p.copy(snapped);
      on.forEach(a => {
        const t = axes.find(o => o !== k && o !== a);
        const from = p.clone(), to = p.clone();
        from[t] = box.min[t];
        to[t] = box.max[t];
        centerLines.line(mesh.localToWorld(from).addScaledVector(out, 0.5), mesh.localToWorld(to).addScaledVector(out, 0.5), px);
      });
    }
  }
  let u;
  if (previous && previous.n && n.dot(new THREE.Vector3().fromArray(previous.n)) > 0.95) {
    u = previous.u;
  } else {
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion);
    u = up.applyMatrix3(new THREE.Matrix3().setFromMatrix4(mesh.matrixWorld).invert()).normalize().toArray();
  }
  return { p: p.toArray(), n: n.toArray(), u };
}

stickerInput.addEventListener('change', async () => {
  const file = stickerInput.files && stickerInput.files[0];
  stickerInput.value = '';
  const entry = selectedId != null ? sceneObjects.get(selectedId) : null;
  if (!file || !takesStickers(entry)) return;
  let loaded;
  try {
    loaded = await loadTextureFromFile(file);
  } catch (err) {
    console.error('No se pudo cargar la calcomanía:', err);
    showToast('No se pudo cargar esa imagen. ¿Es un PNG válido?', 'error');
    return;
  }
  // Primero va a la cara que se está mirando, al centro.
  entry.mesh.updateWorldMatrix(true, false);
  if (!entry.mesh.geometry.boundingBox) entry.mesh.geometry.computeBoundingBox();
  const box = entry.mesh.geometry.boundingBox;
  const target = entry.mesh.localToWorld(box.getCenter(new THREE.Vector3()));
  const s = target.clone().project(activeCamera);
  const rect = fourViewMode ? quadrantRectDOM(activeQuadrant) : renderer.domElement.getBoundingClientRect();
  const found = stickerHit(entry, rect.left + (s.x + 1) / 2 * rect.width, rect.top + (1 - s.y) / 2 * rect.height);
  let spot;
  if (found) {
    // Centrada en la cara aunque la cámara la mire de costado.
    const n = found.hit.face.normal, k = ['x', 'y', 'z'].reduce((a, b) => (Math.abs(n[b]) > Math.abs(n[a]) ? b : a));
    const mid = box.getCenter(new THREE.Vector3());
    mid[k] = entry.mesh.worldToLocal(found.hit.point.clone())[k];
    const out = n.clone().applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(entry.mesh.matrixWorld)).normalize();
    raycaster.set(entry.mesh.localToWorld(mid).addScaledVector(out, 5), out.clone().negate());
    const centred = raycaster.intersectObject(entry.mesh, false)[0];
    spot = stickerSpot(entry, { hit: centred && Math.abs(centred.distance - 5) < 1 ? centred : found.hit, cam: found.cam });
    centerLines.clear();
  } else {
    spot = { p: [(box.min.x + box.max.x) / 2, (box.min.y + box.max.y) / 2, box.max.z], n: [0, 0, 1], u: [0, 1, 0] };
  }
  // Tamaño inicial: algo más de la mitad de la cara.
  const scale = stickerScale(entry.mesh), size = box.getSize(new THREE.Vector3());
  const face = ['x', 'y', 'z']
    .filter((a, i) => i !== spot.n.map(Math.abs).indexOf(Math.max(...spot.n.map(Math.abs))))
    .map(a => size[a] * Math.abs(scale[a]));
  const aspect = loaded.width / loaded.height;
  const width = Math.max(1, Math.round(Math.min(face[0], face[1]) * 0.6 * Math.min(1, aspect)));
  const sticker = { id: Date.now(), src: loaded.dataUrl, aspect, size: width, rot: 0, ...spot };
  entry.stickers = [...(entry.stickers || []), sticker];
  stickerActive = sticker.id;
  startStickerMove(entry);
  pushHistory();
});

function selectedStickerEntry() {
  const entry = selectedId != null ? sceneObjects.get(selectedId) : null;
  return entry && entry.stickers && entry.stickers.length ? entry : null;
}
stickerSize.addEventListener('input', () => {
  const entry = selectedStickerEntry(), v = parseFloat(stickerSize.value);
  if (!entry || !(v > 0)) return;
  changeSticker(entry, { size: typeof displayUnit !== 'undefined' && displayUnit === 'cm' ? v * 10 : v });
});
stickerRot.addEventListener('input', () => {
  const entry = selectedStickerEntry();
  if (entry) changeSticker(entry, { rot: parseFloat(stickerRot.value) || 0 });
});
[stickerSize, stickerRot].forEach(inp => inp.addEventListener('change', () => pushHistory()));
stickerMoveBtn.addEventListener('click', () => {
  const entry = selectedStickerEntry();
  if (!entry) return;
  if (stickerMoveId === entry.id) stopStickerMove(); else startStickerMove(entry);
});
document.getElementById('stickerDoneBtn').addEventListener('click', stopStickerMove);
stickerDelBtn.addEventListener('click', () => {
  const entry = selectedStickerEntry();
  if (!entry) return;
  const cur = activeSticker(entry);
  entry.stickers = entry.stickers.filter(k => k !== cur);
  if (!entry.stickers.length) stopStickerMove();
  syncStickerUI(entry);
  pushHistory();
});

// Arrastrar sobre la pieza mueve la calcomanía; fuera de ella, la vista gira como siempre.
wrap.addEventListener('pointerdown', (e) => {
  if (stickerMoveId == null || e.target !== renderer.domElement || e.button !== 0 || !e.isPrimary) return;
  const entry = sceneObjects.get(stickerMoveId);
  const found = entry && stickerHit(entry, e.clientX, e.clientY);
  if (!found) return;
  e.stopPropagation();
  orbit.enabled = false;
  stickerDrag = { pointer: e.pointerId };
  changeSticker(entry, stickerSpot(entry, found, activeSticker(entry)));
}, { capture: true });
window.addEventListener('pointermove', (e) => {
  if (!stickerDrag || e.pointerId !== stickerDrag.pointer) return;
  const entry = sceneObjects.get(stickerMoveId);
  const found = entry && stickerHit(entry, e.clientX, e.clientY);
  if (found) changeSticker(entry, stickerSpot(entry, found, activeSticker(entry)));
});
['pointerup', 'pointercancel'].forEach(type => window.addEventListener(type, (e) => {
  if (!stickerDrag || e.pointerId !== stickerDrag.pointer) return;
  stickerDrag = null;
  orbit.enabled = true;
  centerLines.clear();
  pushHistory();
}));

// Para "Para el video" y Exportar GLB: cada calcomanía sale como una malla más.
function stickerExportEntries(objects) {
  updateStickers();
  const out = [];
  objects.forEach(([id, host]) => {
    const state = host.mesh.userData.stickerState;
    if (!host.visible || !state) return;
    state.meshes.forEach((mesh, i) => {
      if (mesh.material.map) out.push([`${id}-s${i}`, { id: `${id}-s${i}`, kind: 'sticker', visible: true, mesh, host }]);
    });
  });
  return out;
}

const stickerSkinCache = new Map();
function stickerSkinForExport(entry) {
  if (entry.kind !== 'sticker') return rigSkinForExport(entry);
  const skin = rigSkinForExport(entry.host);
  if (!skin) return null;
  if (!stickerSkinCache.has(entry.mesh)) {
    // Sobre el cuerpo en reposo, con los mismos huesos que la piel de abajo.
    const host = skin.geometry;
    const base = new THREE.BufferGeometry();
    base.setAttribute('position', host.attributes.position);
    if (host.attributes.normal) base.setAttribute('normal', host.attributes.normal);
    base.setIndex(entry.host.mesh.geometry.index);
    const geometry = stickerGeometry(base, stickerScale(entry.host.mesh), entry.mesh.userData.sticker) || entry.mesh.geometry;
    const near = nearestVertices(geometry, host.attributes.position.array);
    const index = new Uint16Array(near.length * 4), weight = new Float32Array(near.length * 4);
    near.forEach((v, i) => {
      for (let j = 0; j < 4; j++) { index[i * 4 + j] = skin.index[v * 4 + j]; weight[i * 4 + j] = skin.weight[v * 4 + j]; }
    });
    stickerSkinCache.set(entry.mesh, { geometry, index, weight });
  }
  return { ...stickerSkinCache.get(entry.mesh), rig: skin.rig, matrix: skin.matrix };
}
