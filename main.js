// Fase 4: guardar/abrir proyectos (localStorage, sin cuenta todavia),
// exportar imagen PNG transparente, e instalable como PWA (manifest.json +
// sw.js, registrado al final de este archivo). Se suma tambien el Toroide
// como forma (util para bocas/ojos: aplastado con Escalar queda como un
// aro o una media luna).

import * as THREE from 'three';
import { OrbitControls } from './vendor/three-addons/OrbitControls.js';
import { createSmoothNav } from './vendor/SmoothNav.js';
import { initPartFX, addPackFlare } from './vendor/PartFX.js';
import { createSoftbody } from './vendor/Softbody.js';
import { initVideoOut } from './vendor/VideoOut.js';
import { createFur, buildLockGeometry } from './vendor/Fur.js';
import { createGather } from './vendor/Gather.js';
import { createWalk } from './vendor/Walk.js';
import { TransformControls } from './vendor/three-addons/TransformControls.js';
import { FontLoader } from './vendor/three-addons/loaders/FontLoader.js';
import { TextGeometry } from './vendor/three-addons/geometries/TextGeometry.js';
import { buildBevelSolid, buildRoundPrimitive, textShapes, completeSpanish, mergeByPart, ROUND_KINDS } from './vendor/Bevel.js';
import { syncBevelLooks, createBevelColorPanel } from './vendor/BevelColors.js';
import { HDRLoader } from './vendor/three-addons/loaders/HDRLoader.js';
import { exportSceneToFBXBinary } from './vendor/FBXExporter.js';
import { exportSceneToGLBBinary } from './vendor/GLBExporter.js';
import * as SplinePath from './vendor/SplinePath.js';
import { smartSnap } from './vendor/PenGuides.js';
import { buildWallGeometry, wallPieces, wallRange, planeAxis } from './vendor/WallSweep.js';
import { performBooleanCSG, booleanTooHeavy, buildPipeGeometry, subdivideSurfaceGeometry, buildLoftGeometry } from './vendor/CSG.js';
import { MATERIAL_PRESETS, PROCEDURAL_TEXTURES, STUDIO_ENVS, createStudioEnvTexture, syncEntryMaterialFX, updateBoxSize, boxTile, boxUV } from './vendor/MaterialFX.js';
import { initRealRender } from './vendor/RealRender.js';
import { initLooks } from './vendor/Looks.js';
import { createLightBounce } from './vendor/LightBounce.js';
import { initNeonTunnelDemo } from './vendor/NeonTunnelDemo.js';
import { initSceneAtmosphereFX, initInfiniteLoopController, buildLightningObject, tickAllLightning } from './vendor/SceneAtmosphereFX.js';
import { initValueSteppers } from './vendor/ValueStepper.js';
import { computeMiter, buildMiterGeometry, miterAngle, miterLabel } from './vendor/Miter.js';
import { buildRoundedBoardGeometry, mirrorCorners, fitRadii, boxOf, UNIT_BOX, FACE_AXES, CORNER_SIGNS } from './vendor/RoundedBoard.js';
import { syncStickers, stickerGeometry, nearestVertices } from './vendor/Stickers.js';
import { findCenters, drawCenters, createGuideLines } from './vendor/SmartGuides.js';
import { renderDesign, createDesignPng } from './vendor/DesignPng.js';
import { faces, inFront, tiltedFaces, overFace } from './vendor/SnapFaces.js';
import { SPLINE_PRESETS, resolveSplineParams, generateSplinePresetData, sampleMeshClonerAnchors } from './vendor/SplinePresets.js';
import { measureCorners, layoutCorners } from './vendor/CornerCloner.js';
import { createAssembly } from './vendor/Assembly.js';
import { createAnimator } from './vendor/Animate.js';
import { createPickPaint } from './vendor/PickPaint.js';
import { createCameraTour } from './vendor/CameraTour.js';
import { createCameras, buildCamera, CAMERA_DEFAULTS } from './vendor/Cameras.js';
import { createHardware, buildHardwareGeometry } from './vendor/Hardware.js';
import { createOpenings, buildOpeningGeometry, openingPanelMaterial } from './vendor/Openings.js';
import { createThread, buildThreadGeometry, THREADABLE } from './vendor/Thread.js';
import {
  buildFaceGroups,
  extrudeSelectedFaces,
  insetSelectedFaces,
  scaleSelectedFaces,
  deleteSelectedFaces,
  buildEditHighlightGeometry,
  buildEditSelectionBorderGeometry,
  buildCleanQuadWireGeometry
} from './vendor/EditMode.js';
import { vertexKey, edgeId, meshSurface, faceRing, edgeLoop, loopCut, loopCutMulti, loopCutPreviewLines, mirrorEdge, transformVertices, smoothQuads, bevelSelectedFaces, closePolygonHole, bridgeSelectedFaces, weldSelectedVertices, reverseSelectedNormals, splitSelectedFaces } from './vendor/EditTools.js';
import {
  MOVES, MY_MOVE, clipFrames, moveDuration, clonePose, computeWeights, deform, densify, distToBone, dragBone, emptyPose, fitHumanoid,
  handlePoint, isHuman, fileWeights, topWeights, isRestPose, mirrorKey, movePose, nearestBone, skinMatrices, solve
} from './vendor/RigMode.js';
import { SculptMesh } from './vendor/Sculpt.js';
import { initTrim } from './vendor/Trim.js';
import { createPaint } from './vendor/Paint.js';
import { GEN_LABELS, isGenOp, isMaskOp, genName, genBadge, genSymbol, genParams, computeGenerator, createGenPanel, maskCanvas, coarseParams } from './vendor/Generators.js';
import { remesh, surfaceOf, initRemesh } from './vendor/Remesh.js';
import {
  esc, baseName,
  BOARD_PRESETS,
  SHEET_PRESETS,
  EDGE_BAND_OPTIONS,
  computeEdgeBandMeters,
  getSheetForThickness,
  fmtDim,
  getPanelColor,
  extractGroupedPanels,
  buildEditorPlanchaJSON,
  panelSkipReason,
  renderCutSheetSVG
} from './vendor/FurnitureCutList.js';

// --- Notificaciones tipo "toast" (reemplazan los alert() nativos) ---
// Los alert() del navegador bloquean TODO el hilo (incluida la animacion
// 3D) hasta que el usuario aprieta OK -- en una tablet, con las manos
// ocupadas sobre la mesa de trabajo, un dialogo del sistema que hay que
// cerrar con un toque extra molesta mas que un aviso chico que aparece
// arriba, se lee, y se cierra solo. Inspirado en el sistema de
// notificaciones del proyecto de referencia Cinema 4D Web que compartio
// Andres (ver "showNotification" en su App.tsx), reimplementado en CSS/JS
// propio (sin React) -- ver contenedor #toastContainer y estilos .toast en
// index.html.
const toastContainer = document.getElementById('toastContainer');
function showToast(message, type = 'info') {
  if (!toastContainer) { alert(message); return; } // resguardo si el HTML no tiene el contenedor
  const toast = document.createElement('div');
  toast.className = 'toast toast-' + type;
  toast.textContent = message;
  toastContainer.appendChild(toast);
  const remove = () => {
    toast.classList.add('toast-out');
    setTimeout(() => toast.remove(), 200);
  };
  toast.addEventListener('click', remove); // se puede cerrar antes tocandolo
  setTimeout(remove, 4200);
}

const wrap = document.getElementById('canvasWrap');
const layerList = document.getElementById('layerList');
const layerEmpty = document.getElementById('layerEmpty');
const multiSelectToolbar = document.getElementById('multiSelectToolbar');
const multiSelectCountEl = document.getElementById('multiSelectCount');
const groupSelectedBtn = document.getElementById('groupSelectedBtn');
const clearMultiSelectBtn = document.getElementById('clearMultiSelectBtn');
if (groupSelectedBtn) {
  groupSelectedBtn.addEventListener('click', () => {
    groupSelection();
  });
}
if (clearMultiSelectBtn) {
  clearMultiSelectBtn.addEventListener('click', () => { multiSelectedIds.clear(); renderLayerList(); });
}
const propsPanel = document.getElementById('propsPanel');
const propsColor = document.getElementById('propsColor');
const propsRoughness = document.getElementById('propsRoughness');
const propsMetalness = document.getElementById('propsMetalness');
const propsOpacity = document.getElementById('propsOpacity');
const propsWireframe = document.getElementById('propsWireframe');
const alignOriginBtn = document.getElementById('alignOriginBtn');
const alignGroundBtn = document.getElementById('alignGroundBtn');
const topCenterBtn = document.getElementById('topCenterBtn');
const topGroundBtn = document.getElementById('topGroundBtn');
const focusCamBtn = document.getElementById('focusCamBtn');
const exportObjBtn = document.getElementById('exportObjBtn');
const exportFbxBtn = document.getElementById('exportFbxBtn');
const exportGlbBtn = document.getElementById('exportGlbBtn');
const exportJsonBtn = document.getElementById('exportJsonBtn');
const importJsonBtn = document.getElementById('importJsonBtn');
const importJsonInput = document.getElementById('importJsonInput');
const shadowToggle = document.getElementById('shadowToggle');
const toggleSidePanelBtn = document.getElementById('toggleSidePanelBtn');
const rightPanel = document.getElementById('rightPanel');
const symmetryXInput = document.getElementById('symmetryX');
const undoBtn = document.getElementById('undoBtn');
const redoBtn = document.getElementById('redoBtn');
const lightRange = document.getElementById('lightRange');
const saveBtn = document.getElementById('saveBtn');
const openBtn = document.getElementById('openBtn');
const exportBtn = document.getElementById('exportBtn');
const openModal = document.getElementById('openModal');
const closeOpenModal = document.getElementById('closeOpenModal');
const projectListModal = document.getElementById('projectListModal');
const projectListEmpty = document.getElementById('projectListEmpty');
const toolbar = document.getElementById('toolbar');
const brushRow = document.getElementById('brushRow');
const brushSizeInput = document.getElementById('brushSize');
const brushStrengthInput = document.getElementById('brushStrength');
const brushSizeValueEl = document.getElementById('brushSizeValue');
const brushStrengthValueEl = document.getElementById('brushStrengthValue');
const densityBtn = document.getElementById('densityBtn');
const hairRow = document.getElementById('hairRow');
const hairRootRadiusInput = document.getElementById('hairRootRadius');
const hairTipRadiusInput = document.getElementById('hairTipRadius');

// Tab switcher for right inspector panel (mobile) + Blender Properties icon rail
const propIconRailBtns = document.querySelectorAll('.prop-rail-btn[data-prop-cat]');
const propsPanelEl = document.getElementById('propsPanel');
const tabAttributesEl = document.getElementById('tabAttributes');
const tabEnvironmentEl = document.getElementById('tabEnvironment');
const propCatTitleEl = document.getElementById('propCatTitle');
const propCatDotEl = document.getElementById('propCatDot');
const PROP_CAT_META = {
  object: { label: 'Objeto y Transformación', color: 'var(--blender-orange)' },
  modifiers: { label: 'Modificadores y Datos', color: 'var(--blender-blue)' },
  material: { label: 'Material y Texturas', color: '#ff7b7b' },
  fx: { label: 'Efectos y Partículas', color: '#c084fc' },
  environment: { label: 'Entorno e Iluminación', color: 'var(--blender-green)' },
  all: { label: 'Todo del objeto', color: 'var(--accent-bright)' }
};
let activePropCategory = 'object';

function setPropCategory(cat) {
  document.body.classList.remove('panel-list'); // en tablet: deja la lista y muestra propiedades
  activePropCategory = PROP_CAT_META[cat] ? cat : 'object';
  const meta = PROP_CAT_META[activePropCategory];
  if (propCatTitleEl) propCatTitleEl.textContent = meta.label;
  if (propCatDotEl) propCatDotEl.style.background = meta.color;
  propIconRailBtns.forEach(b => b.classList.toggle('active', b.dataset.propCat === activePropCategory));
  if (activePropCategory === 'environment') {
    if (tabAttributesEl) tabAttributesEl.classList.remove('active');
    if (tabEnvironmentEl) tabEnvironmentEl.classList.add('active');
  } else {
    if (tabEnvironmentEl) tabEnvironmentEl.classList.remove('active');
    if (tabAttributesEl) tabAttributesEl.classList.add('active');
    if (propsPanelEl) {
      propsPanelEl.classList.remove('cat-object', 'cat-modifiers', 'cat-material', 'cat-fx');
      if (activePropCategory !== 'all') propsPanelEl.classList.add('cat-' + activePropCategory);
    }
  }
}

propIconRailBtns.forEach(btn => {
  btn.addEventListener('click', () => setPropCategory(btn.dataset.propCat));
});
setPropCategory('object');

// Collapsible Blender property section headers
document.querySelectorAll('.prop-section-header').forEach(hdr => {
  hdr.addEventListener('click', () => {
    const block = hdr.closest('.prop-section-block');
    if (block) block.classList.toggle('collapsed');
  });
});

function closeAllDropdowns() {
  document.querySelectorAll('.dropdown').forEach(d => {
    d.classList.remove('active');
    d.classList.remove('show');
  });
}

// Unified dropdown click + desktop menu-bar hover-switch handler
document.querySelectorAll('.dropbtn').forEach(btn => {
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    const dropdown = btn.closest('.dropdown');
    const wasOpen = dropdown && (dropdown.classList.contains('active') || dropdown.classList.contains('show'));
    closeAllDropdowns();
    if (dropdown && !wasOpen) {
      dropdown.classList.add('active');
      dropdown.classList.add('show');
    }
  });
  btn.addEventListener('pointerenter', (e) => {
    if (e.pointerType !== 'mouse') return;
    const anyOpen = document.querySelector('.dropdown.active, .dropdown.show');
    const dropdown = btn.closest('.dropdown');
    if (anyOpen && dropdown && anyOpen !== dropdown) {
      closeAllDropdowns();
      dropdown.classList.add('active');
      dropdown.classList.add('show');
    }
  });
});

document.querySelectorAll('.dropdown-content button').forEach(itemBtn => {
  itemBtn.addEventListener('click', () => {
    closeAllDropdowns();
    if (typeof itemBtn.blur === 'function') itemBtn.blur();
  });
});

[['menuGroupBtn', () => groupSelection()], ['menuUngroupBtn', () => ungroupSelection()],
 ['menuDuplicateBtn', () => duplicateSelection()], ['menuDeleteBtn', () => deleteSelection()]].forEach(([id, fn]) => {
  const b = document.getElementById(id);
  if (b) b.addEventListener('click', fn);
});

window.addEventListener('pointerdown', (e) => {
  if (!e.target || !e.target.closest || !e.target.closest('.dropdown')) {
    closeAllDropdowns();
  }
  if (quickAddMenu && quickAddMenu.classList.contains('open')) {
    const inQa = e.target && e.target.closest && (
      e.target.closest('#quickAddMenu') ||
      e.target.closest('#quickAddTriggerBtn') ||
      e.target.closest('#leftQuickAddBtn')
    );
    if (!inQa) closeQuickAddMenu();
  }
});

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x2b2f33);

const perspCam = new THREE.PerspectiveCamera(50, wrap.clientWidth / wrap.clientHeight, 0.5, 15000);
perspCam.position.set(180, 160, 260);

// Camara ortografica para las vistas Frente/Atras/Izquierda/Derecha/Arriba/
// Abajo -- sin la distorsion de perspectiva, para que sirvan de verdad para
// alinear cosas ("disenios perfectos"), no solo la vista libre en 3D.
const ORTHO_HALF_HEIGHT = 220;
const orthoCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.5, 15000);

// Camaras fijas para el modo "4 vistas a la vez" (como Cinema4D): a
// diferencia de orthoCam (que se reposiciona segun la vista elegida en modo
// de una sola vista), estas quedan quietas en Frente/Izquierda/Arriba para
// que las cuatro vistas se vean todas juntas y a la vez.
const gridFrontCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.5, 15000);
const gridLeftCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.5, 15000);
const gridTopCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.5, 15000);

let activeCamera = perspCam;
let fourViewMode = false;
let currentViewKey = 'perspective';
let activeQuadrant = 'tl';

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(wrap.clientWidth, wrap.clientHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.outputColorSpace = THREE.SRGBColorSpace;
wrap.appendChild(renderer.domElement);

// Generador de mapas de entorno (HDRI) -- convierte la imagen panoramica
// cargada por el usuario o los estudios procedurales en reflejos/iluminacion PBR.
const pmremGenerator = new THREE.PMREMGenerator(renderer);
pmremGenerator.compileEquirectangularShader();
let currentEnvRenderTarget = null; // HDR externo cargado por el usuario
let currentStudioRenderTarget = null; // Entorno de estudio PBR integrado

// Ejes de colores de los grupos (Vista > Ocultar ejes de colores)
let showGroupAxes = true;
try { showGroupAxes = localStorage.getItem('3dpro-ejes-grupos') !== '0'; } catch { /* sin almacenamiento */ }

const BASE_DIR_INTENSITY = 1.5;
const BASE_FILL_INTENSITY = 0.55;
const BASE_HEMI_INTENSITY = 0.35;
const BASE_AMBIENT_INTENSITY = 0.35;
const dirLight = new THREE.DirectionalLight(0xffffff, BASE_DIR_INTENSITY);
dirLight.position.set(600, 1100, 750);
dirLight.castShadow = true;
dirLight.shadow.mapSize.width = 2048;
dirLight.shadow.mapSize.height = 2048;
dirLight.shadow.camera.near = 1;
dirLight.shadow.camera.far = 5000;
const shadowDist = 2000;
dirLight.shadow.camera.left = -shadowDist;
dirLight.shadow.camera.right = shadowDist;
dirLight.shadow.camera.top = shadowDist;
dirLight.shadow.camera.bottom = -shadowDist;
dirLight.shadow.bias = -0.0005;
scene.add(dirLight);

const fillLight = new THREE.DirectionalLight(0xbcd0ff, BASE_FILL_INTENSITY);
fillLight.position.set(-140, 80, -130);
scene.add(fillLight);

const hemiLight = new THREE.HemisphereLight(0xe4eeff, 0x222630, BASE_HEMI_INTENSITY);
scene.add(hemiLight);

const ambientLight = new THREE.AmbientLight(0xffffff, BASE_AMBIENT_INTENSITY);
scene.add(ambientLight);

const groundGeo = new THREE.PlaneGeometry(10000, 10000);
const groundMat = new THREE.ShadowMaterial({ opacity: 0.25 });
const ground = new THREE.Mesh(groundGeo, groundMat);
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.1;
ground.receiveShadow = true;
scene.add(ground);

// Grilla de 6000 x 6000 mm (6 m x 6 m), cada cuadro = 50 mm (5 cm)
const grid = new THREE.GridHelper(6000, 120, 0x5c626a, 0x363a40);
scene.add(grid);
// Cuadros de 10 mm, solo en las vistas planas y cuando hay zoom para verlos
const fineGrid = new THREE.GridHelper(6000, 600, 0x32363c, 0x32363c);
fineGrid.visible = false;
scene.add(fineGrid);
const gridViewDir = new THREE.Vector3();

// En Frente y en los lados la grilla del piso se ve de canto: se para detras
// de las piezas, mirando a la camara. Arriba y 3D quedan como siempre.
function aimGrid(cam, viewHeight) {
  let axis = 'y', side = -1;
  if (cam && cam.isOrthographicCamera) {
    cam.getWorldDirection(gridViewDir);
    if (Math.abs(gridViewDir.z) > 0.99) { axis = 'z'; side = Math.sign(gridViewDir.z); }
    else if (Math.abs(gridViewDir.x) > 0.99) { axis = 'x'; side = Math.sign(gridViewDir.x); }
  }
  [grid, fineGrid].forEach((g, i) => {
    g.rotation.set(axis === 'z' ? Math.PI / 2 : 0, 0, axis === 'x' ? Math.PI / 2 : 0);
    g.position.set(0, 0, 0);
    if (axis !== 'y') g.position[axis] = side * (3500 + i);
  });
  const flat = !!(cam && cam.isOrthographicCamera) && (axis !== 'y' || Math.abs(gridViewDir.y) > 0.99);
  fineGrid.visible = grid.visible && flat && 10 * cam.zoom * viewHeight / (cam.top - cam.bottom) >= 8;
}

const orbit = new OrbitControls(perspCam, renderer.domElement);
orbit.target.set(0, 20, 0);
orbit.enableDamping = true;
const nav = createSmoothNav({ orbit, canvas: renderer.domElement,
  tamano: () => sceneBox().getSize(new THREE.Vector3()).length() });

const transform = new TransformControls(perspCam, renderer.domElement);
let stickerMoveId = null; // pieza cuya calcomanía se está moviendo
const centerLines = createGuideLines(scene); // guías de centro (como InDesign)
transform.size = 1.3;
const transformHelper = transform.getHelper ? transform.getHelper() : transform;
scene.add(transformHelper);
const editGizmoAnchor = new THREE.Object3D();
editGizmoAnchor.userData.isEditorOverlay = true;
scene.add(editGizmoAnchor);
let editGizmoMode = 'translate';
let editGizmoDrag = null;

// --- Modo Eje Libre (L): mover solo el pivote/eje sin mover la pieza ---
const pivotProxy = new THREE.Object3D();
pivotProxy.userData.isEditorOverlay = true;
pivotProxy.visible = false;
const pivotMarker = new THREE.Mesh(
  new THREE.OctahedronGeometry(3.2, 0),
  new THREE.MeshBasicMaterial({ color: 0xffd23f, depthTest: false, transparent: true, opacity: 0.92 })
);
pivotMarker.userData.isEditorOverlay = true;
pivotMarker.renderOrder = 50;
pivotMarker.raycast = () => {};
pivotProxy.add(pivotMarker);
const pivotCrossGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([
  -7, 0, 0, 7, 0, 0,  0, -7, 0, 0, 7, 0,  0, 0, -7, 0, 0, 7
], 3));
const pivotCross = new THREE.LineSegments(
  pivotCrossGeo,
  new THREE.LineBasicMaterial({ color: 0xffffff, depthTest: false, transparent: true, opacity: 0.95 })
);
pivotCross.userData.isEditorOverlay = true;
pivotCross.renderOrder = 51;
pivotCross.raycast = () => {};
pivotProxy.add(pivotCross);
scene.add(pivotProxy);
let pivotEditMode = false;
let pivotTargetId = null;

transform.addEventListener('dragging-changed', (e) => {
  orbit.enabled = !e.value;
  if (pivotEditMode) {
    if (!e.value && pivotTargetId != null) {
      movePivotToWorldPoint(pivotTargetId, pivotProxy.position.clone());
    }
    return;
  }
  if (toolMode === 'edit') {
    if (e.value) onEditGizmoStart();
    else onEditGizmoEnd();
    return;
  }
  if (!e.value) pushHistory(); // se soltó el gizmo: guardar el estado nuevo para poder deshacerlo
});

const DEFAULT_COLOR = 0xe0762f;

const sceneObjects = new Map(); // id -> { id, kind, mesh, visible }
let gather = null; // formar con particulas (vendor/Gather.js)
let partFX = null; // efectos por pieza y de ambiente (vendor/PartFX.js)
let softbody = null; // tela y cuerda que caen (vendor/Softbody.js)
let fur = null; // pelaje de peluche (vendor/Fur.js)
let animation = null; // linea de tiempo (vendor/Animate.js)
let pickPaint = null; // pinta la pieza elegida (vendor/PickPaint.js)
let objIdCounter = 1;
let selectedId = null;
let toolMode = 'translate'; // 'translate' | 'rotate' | 'scale' | 'sculpt'

// Seleccion multiple en el panel de Objetos (checkboxes), aparte de
// `selectedId` (la seleccion "de edicion", una sola figura a la vez) -- solo
// sirve para juntar varias figuras sueltas en un Nulo nuevo de un solo toque
// (ver createGroupFromIds() mas abajo). Pedido de Andres: "no tener tantos
// simetria [separados]" -- agrupando primero varias figuras y aplicando
// despues UNA Simetria/Clonador sobre el grupo entero (eso ya funciona,
// ver deepCloneSubtree/mirrorEntrySubtreeInPlace).
const multiSelectedIds = new Set();
// Cache del id del Nulo compartido "Pelo" (ver getOrCreateHairGroup() mas
// abajo) -- se resetea a null cada vez que se reconstruye la escena entera
// (rebuildSceneFrom, deshacer/rehacer y guardar/abrir) para que se vuelva a
// buscar por su marca `isHairGroup` en vez de arrastrar un id viejo.
let hairGroupId = null;
// Arrastrar filas del panel de Objetos con el lapiz/dedo (agarre "⠿" en
// Acciones, ver renderRow() mas abajo) -- pedido de Andres para reordenar y
// re-agrupar sin tener que tocar 🔗/🔓/⬆️/⬇️ una por una. `rowDrag` guarda el
// estado del arrastre en curso (null cuando no se esta arrastrando nada);
// ver startRowDrag()/updateDragTarget()/finishRowDrag()/moveEntryTo() mas
// abajo.
let rowDrag = null;

const KIND_LABEL = {
  cloth: 'Tela', rope: 'Cuerda',
  cube: '🧊 Cubo', sphere: '⚪ Esfera', cylinder: '🥫 Cilindro',
  cone: '🔺 Cono', plane: '▭ Plano', torus: '🍩 Toroide',
  capsule: '💊 Cápsula', pipe: '⭕ Tubo Hueco', pyramid: '📐 Pirámide',
  model: '📦 Pieza importada',
  hardware: '🔩 Herraje',
  opening: '🚪 Puerta / Ventana',
  thread: '🌀 Rosca',
  disc: '💿 Disco', platonic: '💎 Platónico', null: '🗂️ Grupo (Nulo)',
  hair: '💇 Pelo', spline: '🧵 Curva', lathe: '🥂 Revolución', tube: '🧴 Tubo',
  extrude: '📐 Extrusión', wall: '🧱 Muro / Marco', text: '🔤 Texto 3D',
  boolean: '✂️ Booleano', subdiv: '✨ Subdividido', loft: '⛵ Loft',
  'light-point': '💡 Luz Puntual', 'light-spot': '🔦 Luz Foco', camera: '🎥 Cámara', decal: '🏷️ Calcomanía'
};

// Una luz (Puntual/Foco) no tiene superficie ni volumen -- igual que un
// Nulo, no cuenta para Lista de Piezas/exportar OBJ, no se puede esculpir,
// y sus tiradores de Escalar no tienen sentido (ya los excluye solo el
// chequeo de "!entry.mesh.geometry" que ya existe en varios lugares, porque
// el nodo de una luz es un THREE.Group sin geometria propia -- igual que un
// Nulo). Centralizado para los lugares que sí necesitan distinguirla a
// propósito de un Nulo (Lista de Piezas, exportar OBJ).
// Las camaras tampoco tienen superficie: quedan fuera de todo lo mismo que las
// luces (despiece, exportar, iman, caminar). isLampKind es solo lo que alumbra.
function isLampKind(kind) {
  return kind === 'light-point' || kind === 'light-spot';
}
function isLightKind(kind) {
  return isLampKind(kind) || kind === 'camera';
}

// El slider de "Intensidad" en Atributos usa numeros comodos y familiares
// (por defecto 60/80, hasta 300) pensados como si esta luz no se apagara
// con la distancia -- pero THREE.PointLight/THREE.SpotLight en esta
// version de three.js SIEMPRE usan unidades fotometricas reales (candela),
// que se dividen por la distancia AL CUADRADO (ley de la inversa del
// cuadrado). Como toda esta app trabaja en milimetros con figuras de
// decenas/cientos de mm, esa division deja practicamente CERO luz visible
// con numeros como 60-300 (Andres las probo en su celular: subio todos los
// sliders al maximo y no vio ningun cambio -- se confirmo con una prueba
// midiendo el color renderizado real, no solo el valor guardado). Esta
// constante convierte el numero "comodo" del slider a las unidades reales
// que necesita el motor 3D, sin tener que exponerle a Andres numeros como
// "12000" en la interfaz. Calibrado a ojo (ver /tmp en el historial de
// pruebas) para que el valor por defecto ya se note claramente a una
// distancia tipica (unas pocas decenas de mm) sin quemar la imagen a blanco.
const LIGHT_INTENSITY_SCALE = 50;

// 'spline' (curva editable, sin generador aplicado todavia) y 'lathe' (ya
// convertida en un solido de revolucion) comparten con 'hair' el mismo
// mecanismo de fondo: su geometria no sale de una formula fija (como un
// cubo o una esfera), sino que hay que guardarla/reconstruirla entera --
// asi que en todos los lugares donde el codigo ya sabia tratar 'hair'
// distinto (clonar, guardar/deshacer, exportar), se trata igual a estos
// tipos ('lathe' y 'tube', ambos generados a partir de una curva). Funcion
// centralizada para no repetir la lista en cada lugar.
function isCustomGeomKind(kind) {
  return kind === 'hair' || kind === 'spline' || kind === 'lathe' || kind === 'tube' || kind === 'extrude' || kind === 'wall' || kind === 'text' || kind === 'boolean' || kind === 'subdiv' || kind === 'loft' || kind === 'model' || kind === 'cloth' || kind === 'rope';
}

// "let" (no "const"): los deslizadores de grosor en la barra de contexto
// del modo Pelo cambian estos valores en vivo (ver hairRootRadiusInput /
// hairTipRadiusInput mas abajo), asi el usuario controla que tan grueso
// sale cada trazo nuevo -- antes estaban fijos y por eso el pelo se veia
// siempre igual de grueso ("como ramas").
let HAIR_ROOT_RADIUS = 4;
let HAIR_TIP_RADIUS = 0.6;
const HAIR_DEFAULT_COLOR = 0x3b2415;
const HAIR_MIN_SPACING = 4; // unidades: no agregar un punto nuevo del trazo si esta muy cerca del anterior
const SPLINE_DEFAULT_COLOR = 0x4fa8e8; // celeste: para distinguir la curva "de guia" de una figura solida
const SPLINE_PREVIEW_RADIUS = 3; // grosor (mm) del tubo delgado que representa la curva antes de aplicar un generador
const TUBE_DEFAULT_ROOT_RADIUS = 14; // grosor por defecto al aplicar el generador Tubo (mango/asa/marco tipico)
const TUBE_DEFAULT_TIP_RADIUS = 14;
const TUBE_DEFAULT_RADIAL_SEGMENTS = 10;
const EXTRUDE_DEFAULT_DEPTH = 18; // el espesor de tablero de siempre
const EXTRUDE_DEFAULT_BEVEL_SIZE = 2;

// --- Texto 3D: varias tipografias para elegir (pedido explicito: "varias
// fuentes para elegir", no una sola por defecto) -- son los clasicos .json
// "typeface" que ya trae three.js de ejemplo, cada uno con su contorno de
// letras ya vectorizado (no hace falta convertir nada nuevo). Se precargan
// todas apenas arranca la app, en paralelo y sin bloquear el resto, para
// que despues cambiar de fuente en Atributos sea instantaneo.
const FONT_SOURCES = {
  helvetiker: { label: 'Redonda', url: './vendor/fonts/helvetiker_regular.typeface.json' },
  helvetiker_bold: { label: 'Redonda Negrita', url: './vendor/fonts/helvetiker_bold.typeface.json' },
  optimer: { label: 'Geométrica', url: './vendor/fonts/optimer_regular.typeface.json' },
  gentilis: { label: 'Clásica', url: './vendor/fonts/gentilis_regular.typeface.json' },
  droid_sans: { label: 'Moderna', url: './vendor/fonts/droid_sans_regular.typeface.json' },
};
const TEXT_DEFAULT_FONT = 'helvetiker';
const TEXT_DEFAULT_TEXT = 'Hola';
const TEXT_DEFAULT_SIZE = 60;
const TEXT_DEFAULT_DEPTH = 20;
const TEXT_DEFAULT_BEVEL_SIZE = 1.5;

const fontLoader = new FontLoader();
const fontCache = {};        // fontKey -> Font ya cargada
const fontLoadPromises = {}; // fontKey -> Promise (para no pedirla dos veces)
function loadFont(key) {
  const src = FONT_SOURCES[key] ? key : TEXT_DEFAULT_FONT;
  if (fontCache[src]) return Promise.resolve(fontCache[src]);
  if (fontLoadPromises[src]) return fontLoadPromises[src];
  fontLoadPromises[src] = new Promise((resolve) => {
    fontLoader.load(FONT_SOURCES[src].url, (font) => { completeSpanish(font); fontCache[src] = font; resolve(font); },
      undefined, (err) => { console.error('No se pudo cargar la tipografia', src, err); resolve(null); });
  });
  return fontLoadPromises[src];
}
Object.keys(FONT_SOURCES).forEach(k => loadFont(k)); // precarga de entrada, en paralelo

// Arma la geometria 3D de un texto con la tipografia ya cargada -- si la
// tipografia pedida todavia no esta lista, devuelve una geometria vacia (el
// llamador se encarga de reconstruir de nuevo cuando termine de cargar).
function buildTextGeometry(text, fontKey, size, depth, bevelEnabled, bevelSize, bevelType, bevelSeg) {
  const font = fontCache[fontKey] || fontCache[TEXT_DEFAULT_FONT];
  if (!font || !text) return new THREE.BufferGeometry();
  const beveled = !!bevelEnabled && bevelSize > 0;
  const geo = beveled
    ? buildBevelSolid(textShapes(font, text, size), depth, { type: bevelType || 'round', size: bevelSize, seg: bevelSeg || 3 })
    : new TextGeometry(text, { font, size, depth, curveSegments: 8, bevelEnabled: false });
  geo.computeBoundingBox();
  // El texto arranca con su origen en la esquina inferior izquierda de la
  // primera letra -- se centra en su propio medio para que el gizmo y los
  // tiradores queden en el centro, igual que en cualquier otra figura.
  const bb = geo.boundingBox;
  geo.translate(-(bb.max.x + bb.min.x) / 2, -(bb.max.y + bb.min.y) / 2, -(bb.max.z + bb.min.z) / 2);
  if (!beveled) geo.computeVertexNormals(); // el biselado ya trae sus normales suaves
  return geo;
}

// Arma un tubo afinado (grueso en la raiz, fino en la punta) que pasa por
// "points" -- mismo metodo que usa THREE.TubeGeometry por dentro
// (computeFrenetFrames para no torcerse), pero con el radio variando a lo
// largo de la curva en vez de ser fijo, para que se vea como un pelo de
// verdad y no como un fideo.
function buildTaperedTubeGeometry(points, rootRadius, tipRadius, radialSegments = 6, path = null) {
  const curve = path || new THREE.CatmullRomCurve3(points);
  const segs = path ? Math.max(48, points.length * 16) : Math.max(6, (points.length - 1) * 3);
  const frames = curve.computeFrenetFrames(segs, false);
  const vertices = [];
  const normals = [];
  const uvs = [];
  const indices = [];
  const P = new THREE.Vector3();
  const normal = new THREE.Vector3();

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    curve.getPointAt(u, P);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const r = rootRadius + (tipRadius - rootRadius) * u;
    for (let j = 0; j <= radialSegments; j++) {
      const v = (j / radialSegments) * Math.PI * 2;
      const sin = Math.sin(v), cos = -Math.cos(v);
      normal.set(cos * N.x + sin * B.x, cos * N.y + sin * B.y, cos * N.z + sin * B.z).normalize();
      normals.push(normal.x, normal.y, normal.z);
      vertices.push(P.x + r * normal.x, P.y + r * normal.y, P.z + r * normal.z);
      uvs.push(u, j / radialSegments);
    }
  }

  for (let j = 1; j <= segs; j++) {
    for (let i = 1; i <= radialSegments; i++) {
      const a = (radialSegments + 1) * (j - 1) + (i - 1);
      const b = (radialSegments + 1) * j + (i - 1);
      const c = (radialSegments + 1) * j + i;
      const d = (radialSegments + 1) * (j - 1) + i;
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeBoundingSphere();
  return geo;
}

// Recorre 'points' (una lista de puntos con .clone(), Vector2 o Vector3)
// tramo por tramo y arma una lista MAS FINA de puntos siguiendo el
// contorno: por defecto pasa LISO (Catmull-Rom, bisel redondo) por cada
// punto, pero si 'sharp[i]' es true para uno de los dos puntos de un
// tramo, ESE tramo sale como linea RECTA -- asi un punto marcado "esquina
// dura" no se redondea, igual que el punto "corner" de un editor de
// vectores tipo Illustrator (a diferencia del punto "smooth" que sigue
// curvando liso). Sirve tanto para la linea guia de la Curva como para el
// contorno que arma la Extrusion -- por eso trabaja en generico, no sabe
// nada de "spline" ni de "extrude".
function sampleCurveWithCorners(points, closed, sharp, samplesPerSeg) {
  const n = points.length;
  if (n < 2) return points.map(p => p.clone());
  samplesPerSeg = samplesPerSeg || 8;
  const at = (i) => closed ? points[((i % n) + n) % n] : points[Math.max(0, Math.min(n - 1, i))];
  const isSharp = (i) => !!(sharp && sharp[((i % n) + n) % n]);
  const segCount = closed ? n : n - 1;
  const out = [];
  for (let i = 0; i < segCount; i++) {
    const p0 = at(i), p1 = at(i + 1);
    if (isSharp(i) || isSharp(i + 1)) {
      // Esquina dura de cualquiera de los dos extremos del tramo: recto.
      out.push(p0.clone());
    } else {
      // Los dos extremos son "lisos": se arma un Catmull-Rom local con los
      // 2 vecinos de cada lado y se toma SOLO el tramo del medio (p0->p1),
      // que corresponde a t en [1/3, 2/3) cuando se le pasan 4 puntos.
      const local = new THREE.CatmullRomCurve3([at(i - 1).clone(), p0.clone(), p1.clone(), at(i + 2).clone()], false);
      for (let s = 0; s < samplesPerSeg; s++) {
        out.push(local.getPoint((1 / 3) + (s / samplesPerSeg) * (1 / 3)));
      }
    }
  }
  out.push((closed ? at(0) : at(segCount)).clone());
  return out;
}

// Una Curva/Spline TODAVIA SIN CONVERTIR no es una figura solida de verdad
// -- es solo una guia, igual que en Cinema4D/Blender se ve como una linea
// finita, no como un tubo grueso. Esta funcion arma esa geometria de linea
// (suavizada con el mismo Catmull-Rom que ya usa el resto del Spline,
// salvo en los puntos marcados como "esquina dura" via 'sharp' -- ver
// sampleCurveWithCorners); "closed" la cierra en loop (para poder usarla
// con el generador de Extrusion). Se usa tanto para el trazo en
// construccion como para el objeto 'spline' ya terminado -- y se vuelve a
// llamar cada vez que se arrastra/agrega/saca un punto o se cambia si un
// punto es esquina dura o lisa.
function buildSplineLineGeometry(points, closed, sharp) {
  if (!points || points.length < 2) {
    const pts = points && points.length === 1 ? [points[0].clone(), points[0].clone()] : [];
    return new THREE.BufferGeometry().setFromPoints(pts);
  }
  const spaced = sampleCurveWithCorners(points, !!closed, sharp, 8);
  return new THREE.BufferGeometry().setFromPoints(spaced);
}

// Crea el objeto THREE.Line de una Curva a partir de su geometria ya armada
// -- centraliza el material para que el trazo en construccion, el objeto
// terminado y la reconstruccion al deshacer/clonar se vean siempre igual.
function buildSplineLineObject(geo, colorHex) {
  const mat = new THREE.LineBasicMaterial({ color: colorHex != null ? colorHex : SPLINE_DEFAULT_COLOR });
  return new THREE.Line(geo, mat);
}

// Un Pelo no tiene una "forma de fabrica" como un cubo o una esfera -- su
// geometria sale entera del trazo dibujado. Para poder reconstruirlo (al
// deshacer/rehacer, abrir un proyecto guardado, o clonarlo) se guarda/
// restaura el buffer completo (posiciones, normales, uvs, indice), no solo
// un puñado de parametros.
function serializeGeometry(geo) {
  return {
    position: Array.from(geo.attributes.position.array),
    // Una Curva/Spline sin convertir se ve ahora como THREE.Line/LineLoop --
    // esa geometria solo tiene atributo "position" (sin normal/uv), a
    // diferencia de un solido de verdad. Se guarda null en ese caso.
    normal: geo.attributes.normal ? Array.from(geo.attributes.normal.array) : null,
    uv: geo.attributes.uv ? Array.from(geo.attributes.uv.array) : null,
    index: geo.index ? Array.from(geo.index.array) : null,
    ...(geo.userData.parts ? { parts: geo.userData.parts } : {}), // cara, bisel y costado
    ...(geo.userData.quads ? { quads: geo.userData.quads } : {}) // que triangulos forman cada cuadro (Edicion)
  };
}

function geometryFromSerialized(data) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(data.position, 3));
  if (data.normal) geo.setAttribute('normal', new THREE.Float32BufferAttribute(data.normal, 3));
  if (data.uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(data.uv, 2));
  if (data.index) geo.setIndex(data.index);
  if (data.parts) geo.userData.parts = data.parts;
  if (data.quads) geo.userData.quads = data.quads;
  geo.computeBoundingSphere();
  return geo;
}

const PRIM_SPECS = {
  thread: { // pieza redonda enroscada (vendor/Thread.js)
    defaults: { pitch: 5, depth: 3, length: 0, from: 'abajo', tip: 'chaflan', shape: 'filo', hand: 'derecha', side: 'fuera' },
    build: (p) => buildThreadGeometry(p),
    fields: []
  },
  opening: { // puertas y ventanas (vendor/Openings.js)
    defaults: { type: 'puerta', w: 900, h: 2050, wall: 100, sill: 0, hinge: 'izquierda' },
    build: (p) => buildOpeningGeometry(p),
    fields: [
      { key: 'wantW', label: 'Ancho (mm)', min: 10, max: 3000, step: 1 },
      { key: 'wantH', label: 'Alto (mm)', min: 10, max: 3000, step: 1 },
      { key: 'sill', label: 'Desde el piso (ventana)', min: 0, max: 2000, step: 1 },
      { key: 'hinge', label: 'Manilla', type: 'select', options: [
        { value: 'izquierda', label: 'a la derecha' },
        { value: 'derecha', label: 'a la izquierda' }
      ]}
    ]
  },
  hardware: { // pernos, tornillos y tapones (vendor/Hardware.js)
    defaults: { type: 'tornillo', d: 4, len: 30, depth: 0 },
    build: (p) => buildHardwareGeometry(p),
    fields: []
  },
  cube: {
    defaults: { segX: 1, segY: 1, segZ: 1 },
    build: (p) => new THREE.BoxGeometry(66, 66, 66, p.segX, p.segY, p.segZ),
    fields: [
      { key: 'segX', label: 'Segmentos X', min: 1, max: 32, step: 1 },
      { key: 'segY', label: 'Segmentos Y', min: 1, max: 32, step: 1 },
      { key: 'segZ', label: 'Segmentos Z', min: 1, max: 32, step: 1 }
    ]
  },
  sphere: {
    defaults: { radius: 42, widthSegs: 48, heightSegs: 36 },
    build: (p) => new THREE.SphereGeometry(p.radius, p.widthSegs, p.heightSegs),
    fields: [
      { key: 'radius', label: 'Radio (mm)', min: 4, max: 200, step: 1 },
      { key: 'widthSegs', label: 'Seg. Ancho', min: 6, max: 64, step: 1 },
      { key: 'heightSegs', label: 'Seg. Alto', min: 4, max: 48, step: 1 }
    ]
  },
  cylinder: {
    defaults: { radiusTop: 36, radiusBottom: 36, height: 78, radialSegs: 24, heightSegs: 1, openEnded: false },
    build: (p) => new THREE.CylinderGeometry(p.radiusTop, p.radiusBottom, p.height, p.radialSegs, p.heightSegs, !!p.openEnded),
    fields: [
      { key: 'radiusTop', label: 'Radio Sup. (mm)', min: 0, max: 200, step: 1 },
      { key: 'radiusBottom', label: 'Radio Inf. (mm)', min: 0, max: 200, step: 1 },
      { key: 'height', label: 'Altura (mm)', min: 2, max: 300, step: 1 },
      { key: 'radialSegs', label: 'Seg. Radiales', min: 3, max: 64, step: 1 },
      { key: 'heightSegs', label: 'Seg. Altura', min: 1, max: 32, step: 1 },
      { key: 'openEnded', label: 'Hueco (sin tapas)', type: 'checkbox' }
    ]
  },
  cone: {
    defaults: { radius: 42, height: 78, radialSegs: 24, heightSegs: 1, openEnded: false },
    build: (p) => new THREE.ConeGeometry(p.radius, p.height, p.radialSegs, p.heightSegs, !!p.openEnded),
    fields: [
      { key: 'radius', label: 'Radio (mm)', min: 2, max: 200, step: 1 },
      { key: 'height', label: 'Altura (mm)', min: 2, max: 300, step: 1 },
      { key: 'radialSegs', label: 'Seg. Radiales', min: 3, max: 64, step: 1 },
      { key: 'heightSegs', label: 'Seg. Altura', min: 1, max: 32, step: 1 },
      { key: 'openEnded', label: 'Sin base', type: 'checkbox' }
    ]
  },
  torus: {
    defaults: { radius: 42, tube: 15, radialSegs: 24, tubularSegs: 64 },
    build: (p) => new THREE.TorusGeometry(p.radius, p.tube, p.radialSegs, p.tubularSegs),
    fields: [
      { key: 'radius', label: 'Radio Mayor (mm)', min: 6, max: 200, step: 1 },
      { key: 'tube', label: 'Grosor Aro (mm)', min: 1, max: 80, step: 1 },
      { key: 'radialSegs', label: 'Seg. Sección', min: 4, max: 48, step: 1 },
      { key: 'tubularSegs', label: 'Seg. Aro', min: 8, max: 96, step: 1 }
    ]
  },
  plane: {
    defaults: { segW: 1, segH: 1 },
    build: (p) => new THREE.PlaneGeometry(90, 90, p.segW, p.segH),
    fields: [
      { key: 'segW', label: 'Subdiv. X', min: 1, max: 64, step: 1 },
      { key: 'segH', label: 'Subdiv. Y', min: 1, max: 64, step: 1 }
    ]
  },
  capsule: {
    defaults: { radius: 22, length: 44, capSegs: 8, radialSegs: 24 },
    build: (p) => new THREE.CapsuleGeometry(p.radius, p.length, p.capSegs, p.radialSegs),
    fields: [
      { key: 'radius', label: 'Radio (mm)', min: 2, max: 150, step: 1 },
      { key: 'length', label: 'Largo Cuerpo (mm)', min: 0, max: 250, step: 1 },
      { key: 'radialSegs', label: 'Seg. Radiales', min: 6, max: 48, step: 1 }
    ]
  },
  pipe: {
    defaults: { outerRadius: 42, innerRadius: 24, height: 70, radialSegs: 32 },
    build: (p) => buildPipeGeometry(p.outerRadius, p.innerRadius, p.height, p.radialSegs),
    fields: [
      { key: 'outerRadius', label: 'Radio Exterior (mm)', min: 4, max: 200, step: 1 },
      { key: 'innerRadius', label: 'Radio Interior (mm)', min: 1, max: 190, step: 1 },
      { key: 'height', label: 'Altura (mm)', min: 2, max: 300, step: 1 },
      { key: 'radialSegs', label: 'Seg. Radiales', min: 3, max: 64, step: 1 }
    ]
  },
  pyramid: {
    defaults: { radius: 44, height: 78, sides: 4 },
    build: (p) => {
      const s = Math.max(3, Math.round(p.sides));
      const g = new THREE.ConeGeometry(p.radius, p.height, s, 1);
      if (s === 4) g.rotateY(Math.PI / 4);
      return g;
    },
    fields: [
      { key: 'radius', label: 'Radio Base (mm)', min: 4, max: 200, step: 1 },
      { key: 'height', label: 'Altura (mm)', min: 2, max: 300, step: 1 },
      { key: 'sides', label: 'Lados', min: 3, max: 12, step: 1 }
    ]
  },
  disc: {
    defaults: { outerRadius: 45, innerRadius: 0, segs: 32 },
    build: (p) => {
      const segs = Math.max(3, Math.round(p.segs));
      const g = p.innerRadius > 0
        ? new THREE.RingGeometry(Math.min(p.innerRadius, p.outerRadius - 1), p.outerRadius, segs)
        : new THREE.CircleGeometry(p.outerRadius, segs);
      g.rotateX(-Math.PI / 2);
      return g;
    },
    fields: [
      { key: 'outerRadius', label: 'Radio Ext. (mm)', min: 4, max: 250, step: 1 },
      { key: 'innerRadius', label: 'Hueco Int. (0=lleno)', min: 0, max: 200, step: 1 },
      { key: 'segs', label: 'Segmentos', min: 3, max: 64, step: 1 }
    ]
  },
  platonic: {
    defaults: { shape: 'icosa', radius: 42, detail: 0 },
    build: (p) => {
      const d = Math.max(0, Math.min(3, Math.round(p.detail)));
      if (p.shape === 'tetra') return new THREE.TetrahedronGeometry(p.radius, d);
      if (p.shape === 'octa') return new THREE.OctahedronGeometry(p.radius, d);
      if (p.shape === 'dodeca') return new THREE.DodecahedronGeometry(p.radius, d);
      return new THREE.IcosahedronGeometry(p.radius, d);
    },
    fields: [
      { key: 'shape', label: 'Poliedro', type: 'select', options: [
        { value: 'tetra', label: 'Tetraedro (4 caras)' },
        { value: 'octa', label: 'Octaedro (8 caras)' },
        { value: 'dodeca', label: 'Dodecaedro (12 caras)' },
        { value: 'icosa', label: 'Icosaedro (20 caras)' }
      ]},
      { key: 'radius', label: 'Radio (mm)', min: 4, max: 200, step: 1 },
      { key: 'detail', label: 'Subdivisión', min: 0, max: 3, step: 1 }
    ]
  }
};

function resolvePrimParams(kind, primParams) {
  const spec = PRIM_SPECS[kind];
  if (!spec) return null;
  return { ...spec.defaults, ...(primParams || {}) };
}

function geometryFor(kind, primParams) {
  if (kind === 'decal') return new THREE.PlaneGeometry(100, 100, 1, 1);
  const spec = PRIM_SPECS[kind] || PRIM_SPECS.cube;
  if (ROUND_KINDS.includes(kind) && primParams && primParams.bevelSize > 0 && !primParams.openEnded) {
    return buildRoundPrimitive(kind, resolvePrimParams(kind, primParams));
  }
  return spec.build(resolvePrimParams(kind in PRIM_SPECS ? kind : 'cube', primParams));
}

// Crea el Object3D (o Mesh) de una figura, mas el objeto que de verdad se
// usa para detectar el toque (pickMesh) -- para una figura normal son lo
// mismo; para un Nulo, "node" es el grupo vacio que se mueve/rota/escala
// (y que arrastra con el a todo lo que se agrupe adentro), y "pickMesh" es
// una esfera invisible mas grande, para poder tocarlo comodo con el dedo.
// Ícono chico (octaedro) que representa a una luz en el visor -- las luces
// de three.js no tienen ninguna geometría visible propia, así que sin esto
// serían invisibles/imposibles de encontrar y seleccionar en la escena.
// Se colorea con el mismo color de la luz para reconocerla de un vistazo.
function buildLightIconMesh(colorHex) {
  const icon = new THREE.Mesh(
    new THREE.OctahedronGeometry(9, 0),
    new THREE.MeshBasicMaterial({ color: colorHex, wireframe: true, depthTest: false })
  );
  icon.renderOrder = 999; // se ve siempre por encima de la figura, como un ícono de UI
  return icon;
}

function buildObject(kind, colorHex, extra) {
  if (kind === 'null') {
    const group = new THREE.Object3D();
    const axes = new THREE.AxesHelper(28);
    axes.userData.groupAxes = true;
    axes.visible = showGroupAxes;
    group.add(axes);
    const hitMesh = new THREE.Mesh(
      new THREE.SphereGeometry(18, 8, 6),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    group.add(hitMesh);
    return { node: group, pickMesh: hitMesh };
  }

  if (kind === 'camera') return buildCamera();

  if (kind === 'light-point' || kind === 'light-spot') {
    const lc = (extra && extra.lightColor != null) ? extra.lightColor : 0xffe9b3;
    const intensity = (extra && extra.lightIntensity != null) ? extra.lightIntensity : (kind === 'light-point' ? 60 : 80);
    const castShadow = extra && extra.lightCastShadow != null ? !!extra.lightCastShadow : false;
    const group = new THREE.Object3D();
    const icon = buildLightIconMesh(lc);
    group.add(icon);
    // Esfera invisible más grande que el ícono, para que sea cómodo tocarla
    // con el dedo/lápiz (mismo criterio que el pickMesh de un Nulo).
    const hitMesh = new THREE.Mesh(
      new THREE.SphereGeometry(16, 8, 6),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    group.add(hitMesh);

    let light;
    if (kind === 'light-point') {
      const distance = (extra && extra.lightDistance != null) ? extra.lightDistance : 0;
      const decay = (extra && extra.lightDecay != null) ? extra.lightDecay : 2;
      light = new THREE.PointLight(lc, intensity * LIGHT_INTENSITY_SCALE, distance, decay);
    } else {
      const distance = (extra && extra.lightDistance != null) ? extra.lightDistance : 0;
      const decay = (extra && extra.lightDecay != null) ? extra.lightDecay : 2;
      const angleDeg = (extra && extra.lightAngle != null) ? extra.lightAngle : 35;
      const penumbra = (extra && extra.lightPenumbra != null) ? extra.lightPenumbra : 0.3;
      light = new THREE.SpotLight(lc, intensity * LIGHT_INTENSITY_SCALE, distance, THREE.MathUtils.degToRad(angleDeg), penumbra, decay);
      // El objetivo (hacia dónde apunta) es un hijo del propio grupo, a una
      // distancia fija "hacia abajo" en su espacio LOCAL -- así, rotar el
      // grupo con el gizmo de Rotar apunta la luz, sin necesitar un target
      // aparte que el usuario tenga que mover a mano (como en three.js por
      // defecto, donde el target vive suelto en (0,0,0) si no se lo mueve).
      const target = new THREE.Object3D();
      target.position.set(0, -100, 0);
      group.add(target);
      light.target = target;
    }
    light.castShadow = castShadow;
    if (castShadow) {
      light.shadow.mapSize.width = 512;
      light.shadow.mapSize.height = 512;
      light.shadow.bias = -0.001;
    }
    group.add(light);
    group.userData.light = light; // acceso directo sin recorrer children
    group.userData.icon = icon; // para poder recolorear el icono en vivo
    return { node: group, pickMesh: hitMesh };
  }

  const roughness = (extra && extra.roughness != null) ? extra.roughness : (kind === 'hair' ? 0.6 : 0.5);
  const metalness = (extra && extra.metalness != null) ? extra.metalness : 0.05;
  const opacity = (extra && extra.opacity != null) ? extra.opacity : 1.0;
  const wireframe = (extra && extra.wireframe != null) ? !!extra.wireframe : false;

  if (kind === 'spline') {
    // Una Curva sin convertir todavia no es un solido -- se ve como una
    // linea fina (THREE.Line), no como una malla con caras. El estado
    // "cerrada" ya viene horneado en la geometria guardada/serializada.
    const geo = extra && extra.geometryData ? geometryFromSerialized(extra.geometryData) : new THREE.BufferGeometry();
    const line = buildSplineLineObject(geo, colorHex);
    return { node: line, pickMesh: line };
  }

  if (isCustomGeomKind(kind)) {
    const geo = extra && extra.geometryData ? geometryFromSerialized(extra.geometryData) : new THREE.BufferGeometry();
    const defaultColor = kind === 'hair' ? HAIR_DEFAULT_COLOR : (kind === 'spline' ? SPLINE_DEFAULT_COLOR : DEFAULT_COLOR);
    const mat = new THREE.MeshPhysicalMaterial({
      color: colorHex != null ? colorHex : defaultColor,
      roughness, metalness, opacity,
      transparent: opacity < 1,
      wireframe,
      side: THREE.DoubleSide
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return { node: mesh, pickMesh: mesh };
  }

  const primParams = extra && extra.primParams ? { ...extra.primParams } : undefined;
  const geo = geometryFor(kind, primParams);
  const openSurface = kind === 'plane' || kind === 'decal' || kind === 'disc' || !!(primParams && primParams.openEnded);
  const mat = new THREE.MeshPhysicalMaterial({
    color: colorHex != null ? colorHex : DEFAULT_COLOR,
    roughness, metalness, opacity,
    transparent: opacity < 1,
    wireframe,
    side: openSurface ? THREE.DoubleSide : THREE.FrontSide
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  if (kind === 'opening') mesh.material = [mat, openingPanelMaterial(resolvePrimParams(kind, primParams))];
  return { node: mesh, pickMesh: mesh };
}

let placeAngle = 0;
let placeCount = 0;
function nextPlacement() {
  if (placeCount === 0) { placeCount++; return { x: 0, y: 0, z: 0 }; }
  placeCount++;
  const radius = 110;
  const p = { x: Math.cos(placeAngle) * radius, y: 0, z: Math.sin(placeAngle) * radius };
  placeAngle += Math.PI / 3;
  return p;
}

function ensureObjectModeForInsert() {
  if (typeof toolMode !== 'undefined' &&
      (toolMode === 'edit' || toolMode === 'rig' || toolMode === 'sculpt' || toolMode === 'spline' || toolMode === 'hair')) {
    setMode(lastObjectTransformMode || 'translate');
  }
}

function addSplinePreset(presetKey) {
  const spec = SPLINE_PRESETS[presetKey];
  if (!spec) return;
  ensureObjectModeForInsert();
  const splineParams = resolveSplineParams(presetKey, {});
  const data = generateSplinePresetData(presetKey, splineParams);
  if (!data) return;

  const geo = buildSplineLineGeometry(data.points, data.closed, data.sharp);
  const mesh = buildSplineLineObject(geo, SPLINE_DEFAULT_COLOR);
  const pos = nextPlacement();
  mesh.position.set(pos.x, pos.y, pos.z);
  scene.add(mesh);

  const id = objIdCounter++;
  mesh.userData.ownerId = id;
  sceneObjects.set(id, {
    id, kind: 'spline', mesh, pickMesh: mesh, visible: true, parentId: null,
    sculpted: false, name: '➰ ' + spec.label, collapsed: false,
    splinePoints: data.points, closed: !!data.closed, splineSharp: data.sharp,
    splinePreset: presetKey, splineParams
  });
  renderLayerList();
  selectObject(id);
  pushHistory();
}

function addBoardPreset(boardKey) {
  const spec = BOARD_PRESETS[boardKey];
  if (!spec) return;
  ensureObjectModeForInsert();
  const built = buildObject('cube', spec.color, { roughness: 0.62, metalness: 0.02, primParams: { segX: 1, segY: 1, segZ: 1 } });
  // BoxGeometry(66, 66, 66) scaled to exact mm dimensions (w, h, d)
  built.node.scale.set(spec.w / 66, spec.h / 66, spec.d / 66);
  const pos = nextPlacement();
  built.node.position.set(pos.x, spec.h * 0.5, pos.z);
  scene.add(built.node);
  const id = objIdCounter++;
  built.pickMesh.userData.ownerId = id;
  sceneObjects.set(id, {
    id, kind: 'cube', mesh: built.node, pickMesh: built.pickMesh,
    visible: true, parentId: null, sculpted: false,
    name: spec.label, collapsed: false,
    primParams: { segX: 1, segY: 1, segZ: 1 },
    texLib: 'madera', texTiles: 2, texBump: 0.18
  });
  const entry = sceneObjects.get(id);
  syncEntryMaterialFX(entry, getFrontMaterial);
  renderLayerList();
  selectObject(id);
  pushHistory();
}

function addLightning() {
  ensureObjectModeForInsert();
  const built = buildLightningObject(0x52ecff, 360, 22);
  const pos = nextPlacement();
  built.node.position.set(pos.x, 110, pos.z);
  scene.add(built.node);
  const id = objIdCounter++;
  built.pickMesh.userData.ownerId = id;
  sceneObjects.set(id, {
    id, kind: 'lightning', mesh: built.node, pickMesh: built.pickMesh,
    visible: true, parentId: null, sculpted: false,
    name: '⚡ Rayo eléctrico', collapsed: false
  });
  renderLayerList();
  selectObject(id);
  pushHistory();
}

function addPrimitive(kind) {
  if (kind === 'lightning') { addLightning(); return; }
  if (kind === 'tela' || kind === 'cortina' || kind === 'cuerda') {
    ensureObjectModeForInsert();
    if (kind === 'tela') softbody.addCloth(); else if (kind === 'cortina') softbody.addCurtain(); else softbody.addRope();
    return;
  }
  if (kind && kind.startsWith('opening-')) { ensureObjectModeForInsert(); openOpenings(kind.slice(8)); return; }
  if (kind && kind.startsWith('herraje-')) openings.hide();
  if (kind === 'herraje-rosca') { ensureObjectModeForInsert(); hardware.hide(); thread.show(); return; }
  if (kind && kind.startsWith('herraje-')) { thread.hide(); }
  if (kind && kind.startsWith('herraje-')) { ensureObjectModeForInsert(); hardware.open(kind.slice(8)); return; }
  if (kind && kind.startsWith('gen-')) { addGenerator(kind.slice(4)); return; }
  if (kind === 'mono-guide') { showMonoGuide(0); return; }
  if (kind === 'mono' || kind === 'mono-cube') { ensureObjectModeForInsert(); addMono(kind); return; }
  if (kind && kind.startsWith('board-')) { addBoardPreset(kind); return; }
  if (kind && kind.startsWith('spline-')) { addSplinePreset(kind); return; }
  ensureObjectModeForInsert();
  if (kind === 'text') { addTextPrimitive(); return; }
  if (kind === 'light-point' || kind === 'light-spot') { addLight(kind); return; }
  if (kind === 'camera') { cameras.create(); return; }
  const primParams = PRIM_SPECS[kind] ? { ...PRIM_SPECS[kind].defaults } : undefined;
  const built = buildObject(kind, undefined, { primParams });
  const pos = nextPlacement();
  built.node.position.set(pos.x, pos.y, pos.z);
  scene.add(built.node);
  const id = objIdCounter++;
  built.pickMesh.userData.ownerId = id;
  sceneObjects.set(id, { id, kind, mesh: built.node, pickMesh: built.pickMesh, visible: true, parentId: null, sculpted: false, name: null, collapsed: false, primParams });
  renderLayerList();
  selectObject(id);
  pushHistory();
}

// Agregar una luz (Puntual o Foco): a diferencia de una primitiva, guarda
// ademas sus propios parametros (color/intensidad/alcance/etc.) sueltos en
// la entry -- igual patron que clonerCount/symAxis en otros modificadores --
// para poder seguir editandolos en vivo desde Atributos despues de creada.
function addLight(kind) {
  // Antes de agregar la luz nueva -- que ya deja seleccionada a ELLA misma
  // al final de esta funcion (ver selectObject(id) mas abajo) -- se guarda
  // que habia seleccionado antes, si habia algo: es el candidato mas
  // probable a ser lo que Andres quiere iluminar.
  const previousSelection = selectedId != null ? sceneObjects.get(selectedId) : null;
  const defaults = kind === 'light-point'
    ? { lightColor: 0xffe9b3, lightIntensity: 60, lightDistance: 0, lightDecay: 2, lightCastShadow: false }
    : { lightColor: 0xffe9b3, lightIntensity: 80, lightDistance: 0, lightDecay: 2, lightAngle: 35, lightPenumbra: 0.3, lightCastShadow: false };
  const built = buildObject(kind, undefined, defaults);
  const pos = nextPlacement();
  pos.y = 120; // arranca en alto, como cualquier lampara -- a ras del piso queda raro/confuso
  built.node.position.set(pos.x, pos.y, pos.z);
  if (kind === 'light-spot') {
    // Una Luz Foco que no apunta a nada es indistinguible de una que no
    // funciona -- antes SIEMPRE arrancaba con la misma rotacion fija
    // (medio hacia abajo/adelante en Z+), que solo por casualidad apuntaba
    // cerca de una figura. Ahora, si habia algo seleccionado antes de
    // agregar la luz, apunta directo hacia ese objeto (el caso normal:
    // seleccionaste la figura que queres iluminar y despues agregaste la
    // luz); si no habia nada seleccionado, mantiene el mismo comportamiento
    // de siempre (hacia abajo/adelante) como punto de partida razonable.
    if (previousSelection && previousSelection.mesh) {
      previousSelection.mesh.updateMatrixWorld(true);
      const aimPoint = new THREE.Vector3();
      previousSelection.mesh.getWorldPosition(aimPoint);
      const dir = aimPoint.sub(built.node.position).normalize();
      if (dir.lengthSq() > 0.0001) {
        // El "adelante" de esta Luz Foco es su eje LOCAL -Y (ver el hijo
        // "target" en buildObject, a (0,-100,0)) -- no el -Z de siempre en
        // three.js -- por eso no se puede usar Object3D.lookAt() directo,
        // hace falta el quaternion que lleva (0,-1,0) hasta la direccion real.
        built.node.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
      } else {
        built.node.rotation.x = -Math.PI / 2.2;
      }
    } else {
      built.node.rotation.x = -Math.PI / 2.2; // apunta medio hacia abajo/adelante, no derecho para abajo
    }
  }
  scene.add(built.node);
  const id = objIdCounter++;
  built.pickMesh.userData.ownerId = id;
  sceneObjects.set(id, {
    id, kind, mesh: built.node, pickMesh: built.pickMesh, visible: true, parentId: null,
    sculpted: false, name: null, collapsed: false, ...defaults
  });
  renderLayerList();
  selectObject(id);
  pushHistory();
}

// El Texto 3D no arma su geometria con una formula fija como un cubo --
// necesita esperar a que la tipografia elegida termine de cargar (async) y
// despues generar el contorno de cada letra con TextGeometry. Por eso tiene
// su propia funcion de creacion en vez de pasar por buildObject() directo.
async function addTextPrimitive() {
  const font = await loadFont(TEXT_DEFAULT_FONT);
  const built = buildObject('text', undefined, {});
  built.node.geometry.dispose();
  built.node.geometry = font
    ? buildTextGeometry(TEXT_DEFAULT_TEXT, TEXT_DEFAULT_FONT, TEXT_DEFAULT_SIZE, TEXT_DEFAULT_DEPTH, false, TEXT_DEFAULT_BEVEL_SIZE)
    : new THREE.BufferGeometry();
  const pos = nextPlacement();
  built.node.position.set(pos.x, pos.y, pos.z);
  scene.add(built.node);
  const id = objIdCounter++;
  built.pickMesh.userData.ownerId = id;
  sceneObjects.set(id, {
    id, kind: 'text', mesh: built.node, pickMesh: built.pickMesh, visible: true, parentId: null, sculpted: false, name: null, collapsed: false,
    text: TEXT_DEFAULT_TEXT, fontKey: TEXT_DEFAULT_FONT, textSize: TEXT_DEFAULT_SIZE, textDepth: TEXT_DEFAULT_DEPTH, textBevel: false, textBevelSize: TEXT_DEFAULT_BEVEL_SIZE
  });
  renderLayerList();
  selectObject(id);
  pushHistory();
}

// --- Texturas de imagen (PNG con canal alpha) ---
// Compartido por dos casos de uso: (a) aplicar una imagen como textura del
// material de CUALQUIER figura ya existente, desde Atributos > Material
// (reemplaza el color solido por la imagen, respetando su transparencia --
// ver applyTextureToMaterial), y (b) crear una Calcomania nueva (un Plano
// pre-cargado con la imagen, para "pegar" un logo suelto en la escena, ver
// addDecalWithFile mas abajo). A diferencia del HDRI (que queda solo en
// memoria de la sesion, ver mas abajo, "Entorno / HDRI"), esta imagen SI se
// guarda embebida en el diseño -- por eso se reduce antes a un maximo de
// 1024px de lado: una foto de varios MB entera desbordaria el localStorage
// que usa "Guardar diseño" (ver saveProjectsMap).
const TEXTURE_MAX_DIM = 1024;
const textureImageCache = {}; // dataURL -> THREE.Texture ya decodificada, para no recrearla si se repite (p.ej. Deshacer/Rehacer)
const textureLoader = new THREE.TextureLoader();

function downscaleImageToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      let width = img.naturalWidth, height = img.naturalHeight;
      const scale = Math.min(1, TEXTURE_MAX_DIM / Math.max(width, height));
      width = Math.max(1, Math.round(width * scale));
      height = Math.max(1, Math.round(height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = width; canvas.height = height;
      canvas.getContext('2d').drawImage(img, 0, 0, width, height);
      resolve({ dataUrl: canvas.toDataURL('image/png'), width, height });
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('No se pudo leer la imagen')); };
    img.src = url;
  });
}

function loadTextureFromDataUrl(dataUrl) {
  if (textureImageCache[dataUrl]) return Promise.resolve(textureImageCache[dataUrl]);
  return new Promise((resolve, reject) => {
    textureLoader.load(dataUrl, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      textureImageCache[dataUrl] = tex;
      resolve(tex);
    }, undefined, reject);
  });
}

// Combina reducir + decodificar -- devuelve todo lo que hace falta tanto
// para guardar (dataUrl, para snapshotEntry) como para mostrar (texture,
// width/height para ajustar la proporcion del plano en una Calcomania).
async function loadTextureFromFile(file) {
  const { dataUrl, width, height } = await downscaleImageToDataUrl(file);
  const texture = await loadTextureFromDataUrl(dataUrl);
  return { dataUrl, width, height, texture };
}

// Deja el color base en blanco (sin tinte) para que la imagen se vea con
// sus colores reales apenas se carga -- el control de Color Base en
// Atributos sigue funcionando despues como un tinte opcional (three.js
// multiplica color * textura). "transparent = true" siempre que haya
// textura, SIN IMPORTAR el valor del slider de Opacidad -- ver el listener
// de propsOpacity mas abajo, que respeta este mismo criterio.
function applyTextureToMaterial(mat, texture) {
  mat.map = texture;
  mat.color.set(0xffffff);
  mat.transparent = true;
  mat.needsUpdate = true;
}

// Un material de una figura puede ser UN solo THREE.Material (la mayoria de
// las figuras) o un ARRAY de dos (una Calcomania extruida: [0]=frente/atras
// con la imagen, [1]=lados solidos, ver "Extrusion de Calcomania" mas abajo).
// Estas dos funciones dejan que el resto del código (panel de Atributos,
// sincronizacion en vivo de Clonador/Simetria, etc.) trate "la" materia
// principal de una figura sin tener que acordarse en cada lugar de si es un
// array o no.
function getFrontMaterial(entry) {
  const m = entry.mesh.material;
  return Array.isArray(m) ? m[0] : m;
}
function getSideMaterial(entry) {
  const m = entry.mesh.material;
  return Array.isArray(m) ? (m[1] || null) : null;
}
function forEachMaterial(entry, fn) {
  const m = entry.mesh.material;
  if (!m) return;
  (Array.isArray(m) ? m : [m]).forEach(fn);
}

async function applyTextureToEntry(entry, file) {
  const { dataUrl, width, height, texture } = await loadTextureFromFile(file);
  entry.textureDataUrl = dataUrl;
  entry.textureAspect = width / height;
  // Una imagen NUEVA invalida cualquier contorno ya trazado de la Extrusion
  // de Calcomania (ver mas abajo) -- si estaba extruida, se vuelve a trazar
  // sola con la imagen nueva la proxima vez que haga falta (applyDecalExtrusion).
  entry._decalShapes = null;
  const mat = getFrontMaterial(entry);
  if (mat) applyTextureToMaterial(mat, texture);
  if (entry.decalExtrusion) applyDecalExtrusion(entry, entry.decalExtrusion);
  return { width, height };
}

function clearEntryTexture(entry) {
  entry.textureDataUrl = null;
  entry.textureAspect = null;
  entry._decalShapes = null;
  const mat = getFrontMaterial(entry);
  if (mat) {
    mat.map = null;
    mat.transparent = mat.opacity < 1.0;
    mat.needsUpdate = true;
  }
  // Sin imagen no hay nada que extruir -- una Calcomania sin textura vuelve
  // a ser un plano comun (mismo criterio que "Quitar Textura" en cualquier
  // otra figura).
  if (entry.decalExtrusion) applyDecalExtrusion(entry, 0);
}

// ===================== Extrusión de Calcomanía (logo 3D sólido) =====================
// Reporte de Andres, con capturas de un Clonador circular sobre una
// Calcomania: "ahora si, podremos agregarle extrude a los logos?" -- pide
// que el logo (hoy un plano con una imagen PNG pegada, ver mas arriba) se
// pueda convertir en una figura 3D SOLIDA con la silueta exacta del logo
// (como cortada con laser y con volumen), en vez de quedar siempre chata.
//
// La idea: trazar el CONTORNO del canal alfa de la imagen (que pixeles son
// "parte del logo" y cuales son fondo transparente) y extruirlo con
// THREE.ExtrudeGeometry -- el mismo generador que ya usa Texto 3D y el
// generador "Extrusion" de un perfil dibujado a mano, solo que el perfil
// aca sale de la imagen en vez de dibujarse con el lapiz.
//
// Trazado ("marching squares" simplificado): en vez de la tabla clasica de
// 16 casos con sus 2 variantes ambiguas, se recorre cada celda "adentro" de
// la mascara y se agrega, por cada lado que da a una celda "afuera" (o al
// borde de la imagen), UN SEGMENTO fijo para ese lado -- esto es mas simple
// de razonar y no tiene casos ambiguos aparte de un pixel tocando a otro
// solo por la diagonal (ver mas abajo), y al recorrer cada segmento a partir
// del anterior arma solo, sin ambigüedad, loops CERRADOS: el contorno
// externo de una isla queda en un sentido y el de un agujero (una letra
// como "O" o "A") sale con el sentido CONTRARIO -- eso es exactamente lo
// que necesita THREE.Shape para saber cual anillo restar de cual (holes).
const DECAL_TRACE_MAX_DIM = 220; // resolucion de la grilla de rastreo -- mas alto = contorno mas fiel, pero mas lento y con mas vertices
const DECAL_ALPHA_THRESHOLD = 60; // 0-255: un pixel con menos alfa que esto cuenta como "afuera" del logo
const DECAL_SIMPLIFY_EPS = 1.4; // en celdas de la grilla de rastreo -- limpia el "escalerita" de los bordes diagonales/curvos
const DECAL_SIDE_DEFAULT_COLOR = 0x27314a; // gris azulado oscuro, se puede cambiar con "Color lateral" en Atributos

function decalTraceMaskToLoops(mask, w, h) {
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h) ? 0 : mask[y * w + x];
  const outgoing = new Map(); // "x,y" -> [{x,y}, ...] (casi siempre 1 solo, 2 en un contacto diagonal)
  const addEdge = (x1, y1, x2, y2) => {
    const k = x1 + ',' + y1;
    let arr = outgoing.get(k);
    if (!arr) { arr = []; outgoing.set(k, arr); }
    arr.push({ x: x2, y: y2 });
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!at(x, y)) continue;
      if (!at(x - 1, y)) addEdge(x, y, x, y + 1);         // borde izquierdo de esta celda
      if (!at(x + 1, y)) addEdge(x + 1, y + 1, x + 1, y); // borde derecho
      if (!at(x, y - 1)) addEdge(x + 1, y, x, y);         // borde de arriba
      if (!at(x, y + 1)) addEdge(x, y + 1, x + 1, y + 1); // borde de abajo
    }
  }
  const edgeKey = (a, b) => a.x + ',' + a.y + '>' + b.x + ',' + b.y;
  const used = new Set();
  const loops = [];
  for (const [startKey, edges] of outgoing) {
    const [sx, sy] = startKey.split(',').map(Number);
    const startPt = { x: sx, y: sy };
    for (const e0 of edges) {
      if (used.has(edgeKey(startPt, e0))) continue;
      const loop = [startPt];
      let next = e0;
      used.add(edgeKey(startPt, next));
      let guard = 0;
      while (!(next.x === startPt.x && next.y === startPt.y)) {
        loop.push(next);
        const opts = outgoing.get(next.x + ',' + next.y) || [];
        let chosen = null;
        for (const cand of opts) { if (!used.has(edgeKey(next, cand))) { chosen = cand; break; } }
        // Un "chosen" nulo (grilla mal formada) no deberia pasar nunca dado
        // como se arman los segmentos arriba, pero cortar el loop en vez de
        // colgarse es la salvaguarda mas simple si algun caso raro se escapa.
        if (!chosen || ++guard > 200000) break;
        used.add(edgeKey(next, chosen));
        next = chosen;
      }
      if (loop.length >= 3) loops.push(loop);
    }
  }
  return loops;
}

function decalPolygonArea(loop) {
  let a = 0;
  for (let i = 0; i < loop.length; i++) {
    const p = loop[i], q = loop[(i + 1) % loop.length];
    a += p.x * q.y - q.x * p.y;
  }
  return a / 2;
}

function decalPointInPolygon(pt, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x, yi = poly[i].y, xj = poly[j].x, yj = poly[j].y;
    const intersect = ((yi > pt.y) !== (yj > pt.y)) &&
      (pt.x < (xj - xi) * (pt.y - yi) / (yj - yi) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

// Agrupa los loops sueltos de decalTraceMaskToLoops en una lista de "shapes"
// { outer, holes:[...] } -- soporta anidamiento de varios niveles (un
// agujero con una islita solida adentro, poco comun pero posible en una
// tipografia fantasiosa) tratando cada nivel PAR de anidamiento como un
// contorno externo nuevo (una figura extra independiente) y cada nivel IMPAR
// como agujero de su padre mas cercano.
function decalClassifyLoopsIntoShapes(loops) {
  const withMeta = loops.map(loop => ({ loop, area: Math.abs(decalPolygonArea(loop)), parent: null, depth: 0 }));
  const byAreaAsc = [...withMeta].sort((a, b) => a.area - b.area);
  byAreaAsc.forEach(cur => {
    const testPt = cur.loop[0];
    let bestParent = null;
    byAreaAsc.forEach(cand => {
      if (cand === cur || cand.area <= cur.area) return;
      if (decalPointInPolygon(testPt, cand.loop) && (!bestParent || cand.area < bestParent.area)) bestParent = cand;
    });
    cur.parent = bestParent;
  });
  withMeta.forEach(n => {
    let d = 0, cur = n, guard = 0;
    while (cur.parent && guard++ < 1000) { d++; cur = cur.parent; }
    n.depth = d;
  });
  const shapesByOuter = new Map();
  withMeta.filter(n => n.depth % 2 === 0).forEach(n => shapesByOuter.set(n, { outer: n.loop, holes: [] }));
  withMeta.filter(n => n.depth % 2 === 1).forEach(n => {
    const parentShape = shapesByOuter.get(n.parent);
    if (parentShape) parentShape.holes.push(n.loop);
  });
  return [...shapesByOuter.values()];
}

function decalPointLineDist(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}
function decalDpSimplifyOpen(points, epsilon) {
  if (points.length < 3) return points.slice();
  let maxDist = -1, maxIdx = -1;
  const a = points[0], b = points[points.length - 1];
  for (let i = 1; i < points.length - 1; i++) {
    const d = decalPointLineDist(points[i], a, b);
    if (d > maxDist) { maxDist = d; maxIdx = i; }
  }
  if (maxDist <= epsilon) return [a, b];
  const left = decalDpSimplifyOpen(points.slice(0, maxIdx + 1), epsilon);
  const right = decalDpSimplifyOpen(points.slice(maxIdx), epsilon);
  return left.slice(0, -1).concat(right);
}
// Douglas-Peucker es para una polilinea ABIERTA -- para un loop CERRADO se
// lo corta en dos mitades (por dos puntos cualquiera, con un loop no importa
// cuales) y se simplifica cada mitad por separado, uniendolas despues.
function decalSimplifyClosedPolygon(loop, epsilon) {
  if (loop.length < 6) return loop.slice();
  const n = loop.length;
  const splitB = Math.floor(n / 2);
  const part1 = loop.slice(0, splitB + 1);
  const part2 = loop.slice(splitB).concat([loop[0]]);
  const s1 = decalDpSimplifyOpen(part1, epsilon);
  const s2 = decalDpSimplifyOpen(part2, epsilon);
  return s1.slice(0, -1).concat(s2.slice(0, -1));
}

// Arma la lista de THREE.Shape (con sus holes) a partir de una imagen ya
// cargada (un <img>/ImageBitmap, como el que ya trae toda textura decodificada
// via loadTextureFromDataUrl) -- las coordenadas quedan en un cuadrado de
// -50..50 (el mismo tamaño base que PlaneGeometry(100,100), ver geometryFor),
// asi el mismo mesh.scale no-uniforme que ya usa la Calcomania chata para
// respetar la proporcion real de la imagen (ver addDecalWithFile) sigue
// funcionando igual sin ningun caso especial.
function buildDecalExtrudeShapes(img) {
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  if (!iw || !ih) return [];
  const scale = Math.min(1, DECAL_TRACE_MAX_DIM / Math.max(iw, ih));
  const tw = Math.max(1, Math.round(iw * scale));
  const th = Math.max(1, Math.round(ih * scale));
  const canvas = document.createElement('canvas');
  canvas.width = tw; canvas.height = th;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, tw, th);
  ctx.drawImage(img, 0, 0, tw, th);
  let data;
  try {
    data = ctx.getImageData(0, 0, tw, th).data;
  } catch (err) {
    console.error('No se pudo leer el canal alfa de la imagen para extruirla:', err);
    return [];
  }
  const mask = new Uint8Array(tw * th);
  for (let i = 0; i < tw * th; i++) mask[i] = data[i * 4 + 3] >= DECAL_ALPHA_THRESHOLD ? 1 : 0;

  const loops = decalTraceMaskToLoops(mask, tw, th).map(l => decalSimplifyClosedPolygon(l, DECAL_SIMPLIFY_EPS));
  if (!loops.length) return [];
  const shapesData = decalClassifyLoopsIntoShapes(loops);

  const toShapeXY = (p) => new THREE.Vector2((p.x / tw) * 100 - 50, ((th - p.y) / th) * 100 - 50);
  return shapesData.map(({ outer, holes }) => {
    const shape = new THREE.Shape(outer.map(toShapeXY));
    holes.forEach(h => shape.holes.push(new THREE.Path(h.map(toShapeXY))));
    return shape;
  });
}

// Prende o apaga la extrusion de una Calcomania -- 0 (o sin textura) vuelve
// a ser el plano chato de siempre (un solo material); mayor a 0 la convierte
// en una figura solida con dos materiales, [0] frente/atras (con la imagen)
// y [1] lados (color solido aparte, ver "Color lateral" en Atributos). El
// contorno trazado se cachea en entry._decalShapes (se invalida solo cuando
// cambia la imagen, ver applyTextureToEntry/clearEntryTexture) para que
// tocar solo la profundidad no tenga que volver a trazar cada vez.
function applyDecalExtrusion(entry, depthMM) {
  const mats = Array.isArray(entry.mesh.material) ? entry.mesh.material : [entry.mesh.material];
  const front0 = mats[0];
  if (!front0) return;
  const snap = {
    map: front0.map || null,
    color: front0.color.getHex(),
    roughness: front0.roughness,
    metalness: front0.metalness,
    opacity: front0.opacity,
    wireframe: !!front0.wireframe
  };
  const depth = depthMM > 0 ? depthMM : 0;

  let newGeo, newMat;
  if (!depth) {
    newGeo = new THREE.PlaneGeometry(100, 100, 1, 1);
    newMat = new THREE.MeshStandardMaterial({
      map: snap.map, color: snap.color, roughness: snap.roughness, metalness: snap.metalness,
      opacity: snap.opacity, transparent: !!snap.map || snap.opacity < 1.0, wireframe: snap.wireframe,
      side: THREE.DoubleSide
    });
  } else {
    let shapes = entry._decalShapes;
    if (!shapes) {
      if (!snap.map || !snap.map.image) return; // sin imagen todavia (p.ej. textura restaurandose) -- se reintenta cuando la textura resuelva
      shapes = buildDecalExtrudeShapes(snap.map.image);
      entry._decalShapes = shapes;
    }
    if (!shapes.length) return; // imagen sin ningun pixel con suficiente alfa -- no hay nada que extruir
    newGeo = new THREE.ExtrudeGeometry(shapes, { depth, bevelEnabled: false, curveSegments: 1 });
    const front = new THREE.MeshStandardMaterial({
      map: snap.map, color: snap.color, roughness: snap.roughness, metalness: snap.metalness,
      opacity: snap.opacity, transparent: snap.opacity < 1.0, wireframe: snap.wireframe,
      side: THREE.FrontSide
    });
    const side = new THREE.MeshStandardMaterial({
      color: entry.decalSideColor != null ? entry.decalSideColor : DECAL_SIDE_DEFAULT_COLOR,
      roughness: snap.roughness, metalness: snap.metalness,
      opacity: snap.opacity, transparent: snap.opacity < 1.0, wireframe: snap.wireframe,
      side: THREE.FrontSide
    });
    newMat = [front, side];
  }

  const oldGeo = entry.mesh.geometry;
  entry.mesh.geometry = newGeo;
  entry.mesh.material = newMat;
  entry.decalExtrusion = depth;
  oldGeo.dispose();
  mats.forEach(m => m.dispose());
}

// La Calcomania pide el PNG de una (ver el manejador de decalFileInput) y
// recien arma la figura cuando la imagen ya esta lista -- mismo patron que
// addTextPrimitive (esperar antes de crear, no crear vacio y rellenar
// despues), asi el Deshacer inicial ya la encuentra completa.
async function addDecalWithFile(file) {
  let loaded;
  try {
    loaded = await loadTextureFromFile(file);
  } catch (err) {
    console.error('No se pudo cargar la imagen de la calcomania:', err);
    showToast('No se pudo cargar esa imagen. ¿Es un PNG válido?', 'error');
    return;
  }
  ensureObjectModeForInsert();
  const built = buildObject('decal');
  applyTextureToMaterial(built.node.material, loaded.texture);
  // El Plano base nace cuadrado (ver geometryFor) -- si la imagen es
  // rectangular, se ajusta UN SOLO eje de escala para no deformarla (mismo
  // mecanismo de "Tamaño" que ya usa cualquier otra figura de este editor).
  const aspect = loaded.width / loaded.height;
  if (aspect >= 1) built.node.scale.y = 1 / aspect;
  else built.node.scale.x = aspect;
  const pos = nextPlacement();
  built.node.position.set(pos.x, pos.y, pos.z);
  scene.add(built.node);
  const id = objIdCounter++;
  built.pickMesh.userData.ownerId = id;
  sceneObjects.set(id, {
    id, kind: 'decal', mesh: built.node, pickMesh: built.pickMesh, visible: true, parentId: null,
    sculpted: false, name: null, collapsed: false,
    textureDataUrl: loaded.dataUrl, textureAspect: aspect,
    decalExtrusion: 0, decalSideColor: null
  });
  renderLayerList();
  selectObject(id);
  pushHistory();
}

// "Adaptar a Curva": en vez de armar el texto recto (una sola TextGeometry
// centrada), ubica y orienta CADA LETRA por separado siguiendo una Curva ya
// dibujada (splinePoints de otra figura tipo Curva/Revolucion/Tubo/
// Extrusion) -- el mismo efecto que ya hace el editor de Andres para el
// otro proyecto (C:\Scripts\Indesing, funcion layoutTextOnSpline), pero
// adaptado aca para que funcione sobre CUALQUIER curva dibujada a mano (no
// solo un circulo perfecto): Indesing usa un plano fijo con una normal
// constante porque su "spline" siempre es un circulo; una curva cualquiera
// en 3D no tiene un plano fijo, asi que en cambio se usa el marco de Frenet
// de la curva en cada punto (computeFrenetFrames) -- la misma tecnica que
// ya usa buildTaperedTubeGeometry para que el Pelo no se retuerza -- para
// que cada letra quede "parada" sobre la curva y girando con ella.
//
// A diferencia de Indesing (que arma un THREE.Group con una TextGeometry
// por letra), aca se funden TODAS las letras en UNA sola BufferGeometry
// (mergeIndexedGeometries, la misma que junta las tapas del Lathe) porque
// el resto de esta app da por sentado que cada figura es UNA sola malla
// (tocar para seleccionar, el cuadro de los tiradores, el gizmo, guardar/
// clonar) -- se pierde poder tocar una letra suelta, pero esta app tampoco
// lo permite para ninguna otra figura compuesta.
//
// Las letras se calculan en el espacio LOCAL del objetivo (entry.splinePoints
// del objetivo ya estan en ese espacio) y despues se copia la posicion/
// rotacion/escala del objetivo entero sobre el propio Texto -- asi mover,
// rotar o escalar la curva mueve el texto pegado con ella (ver el sync en
// vivo dentro de animate()), sin tener que rearmar la geometria letra por
// letra en cada cuadro (solo hace falta rearmarla cuando cambia la FORMA de
// la curva o algun parametro propio del texto/la adaptacion).
function layoutTextOnSpline(entry) {
  const target = sceneObjects.get(entry.textSplineTargetId);
  if (!target || !canEditSplinePoints(target) || !target.splinePoints || target.splinePoints.length < 2) return false;
  const font = fontCache[entry.fontKey] || fontCache[TEXT_DEFAULT_FONT];
  if (!font) return false;

  const rawText = entry.text || '';
  const baseCount = [...rawText].length;
  if (baseCount === 0) return false;
  const letterCount = (entry.textLetterCount != null && entry.textLetterCount > 0) ? Math.round(entry.textLetterCount) : baseCount;
  if (letterCount < 1) return false;
  const chars = [...rawText];

  const closed = !!target.closed;
  const curve = splineCurveOf(target);
  const segs = Math.max(64, (target.splinePoints.length - 1) * 8, letterCount * 4);
  const frames = curve.computeFrenetFrames(segs, closed);
  // El Frenet Frame de three.js elige el signo inicial de "normal" con una
  // heuristica interna (perpendicular al primer tangente, sin preferencia
  // por ningun "arriba") -- para una curva mas o menos horizontal (el caso
  // comun: un aro, una curva ondulada dibujada mirando desde arriba) eso
  // puede hacer que TODAS las letras salgan boca abajo, siempre para el
  // mismo lado (ver reporte visual: "FELIZ CUMPLE" salio invertido letra
  // por letra en un aro). Se corrige una sola vez aca, en base al promedio
  // de hacia donde apunta "normal" en toda la vuelta: si apunta mas para
  // abajo que para arriba, se da vuelta entera (si ya apuntaba para arriba,
  // esto no cambia nada).
  let upBias = 0;
  for (let i = 0; i <= segs; i++) upBias += frames.normals[i].y;
  if (upBias < 0) { for (let i = 0; i <= segs; i++) frames.normals[i].negate(); }

  const startU = (entry.textStartPercent != null ? entry.textStartPercent : 0) / 100;
  const coverage = (entry.textCoveragePercent != null ? entry.textCoveragePercent : 100) / 100;
  // Vuelta completa (curva cerrada + 100% de cobertura): cada letra ocupa
  // una porcion igual, sin que la ultima se pise con la primera. Arco
  // parcial: la primera y la ultima letra caen justo en los dos extremos
  // pedidos (por eso se divide por letterCount-1, no por letterCount).
  const fullLoop = closed && coverage >= 0.999;
  const step = fullLoop ? (coverage / letterCount) : (letterCount > 1 ? coverage / (letterCount - 1) : 0);

  const alignToTangent = entry.textAlignToTangent !== false;
  const flipUp = !!entry.textFlipUp;
  const tiltRad = (entry.textTiltDeg || 0) * Math.PI / 180;
  const reverse = !!entry.textReverseDirection;

  // "Alinear al tangente" apagado: todas las letras conservan la MISMA
  // orientacion (la del primer punto del arco) en vez de ir girando con la
  // curva -- util para un texto que solo sigue la POSICION del trazo pero
  // se lee siempre derecho.
  const fixedIdx = Math.min(segs, Math.max(0, Math.round(((startU % 1 + 1) % 1) * segs)));
  const fixedTangent = frames.tangents[fixedIdx].clone();
  const fixedNormal = frames.normals[fixedIdx].clone();

  const pieces = [];
  const P = new THREE.Vector3();
  const m = new THREE.Matrix4();
  const up = new THREE.Vector3();
  const fwd = new THREE.Vector3();

  for (let i = 0; i < letterCount; i++) {
    const ch = chars[(reverse ? (letterCount - 1 - i) : i) % chars.length];
    let u = startU + i * step;
    u = ((u % 1) + 1) % 1; // vuelta completa: siempre dentro de [0,1)
    if (!closed) u = Math.min(1, Math.max(0, u));
    if (ch === ' ') continue; // el espacio ocupa su lugar en el arco pero no dibuja nada

    curve.getPointAt(u, P);
    const idx = Math.min(segs, Math.max(0, Math.round(u * segs)));
    const tangent = alignToTangent ? frames.tangents[idx] : fixedTangent;
    up.copy(alignToTangent ? frames.normals[idx] : fixedNormal);
    fwd.copy(tangent).cross(up); // binormal: hacia "afuera" de la curva (grosor de la letra)

    if (flipUp) { up.negate(); fwd.negate(); }
    if (tiltRad) {
      const cos = Math.cos(tiltRad), sin = Math.sin(tiltRad);
      const upX = up.x * cos + fwd.x * sin, upY = up.y * cos + fwd.y * sin, upZ = up.z * cos + fwd.z * sin;
      const fwX = -up.x * sin + fwd.x * cos, fwY = -up.y * sin + fwd.y * cos, fwZ = -up.z * sin + fwd.z * cos;
      up.set(upX, upY, upZ);
      fwd.set(fwX, fwY, fwZ);
    }

    const letterGeo = buildTextGeometry(ch, entry.fontKey, entry.textSize, entry.textDepth, entry.textBevel, entry.textBevelSize, entry.bevelType, entry.bevelSeg);
    if (!letterGeo.attributes.position || letterGeo.attributes.position.count === 0) { letterGeo.dispose(); continue; }
    m.makeBasis(tangent, up, fwd);
    m.setPosition(P);
    letterGeo.applyMatrix4(m);
    pieces.push(letterGeo);
  }

  if (pieces.length === 0) return false;
  const merged = mergeByPart(pieces) || mergeIndexedGeometries(pieces);
  pieces.forEach(g => g.dispose());
  entry.mesh.geometry.dispose();
  entry.mesh.geometry = merged;
  entry.mesh.position.copy(target.mesh.position);
  entry.mesh.quaternion.copy(target.mesh.quaternion);
  entry.mesh.scale.copy(target.mesh.scale);
  return true;
}

// Cualquier cambio de forma en una Curva/Revolucion/Tubo/Extrusion tiene
// que actualizar tambien cualquier Texto 3D que este "adaptado" a ella --
// ver regenerateEntryFromPoints (arrastrar puntos, Cerrar curva, Punto
// duro, sliders del generador) y removeObject (si se borra el objetivo).
function relayoutTextsAttachedTo(targetId) {
  sceneObjects.forEach(e => {
    if (e.kind === 'text' && e.textSplineTargetId === targetId) rebuildTextGeometry(e);
  });
}

// Reconstruye la geometria de un Texto 3D ya existente a partir de sus
// parametros actuales (entry.text/fontKey/textSize/textDepth/textBevel...)
// -- se llama cada vez que se toca cualquiera de los controles en vivo de
// Atributos, para que el cambio se vea al instante. Si el texto esta
// "adaptado a curva" (textSplineTargetId), arma las letras siguiendo esa
// curva en cambio -- ver layoutTextOnSpline.
function rebuildTextGeometry(entry) {
  if (!entry || entry.kind !== 'text') return;
  if (entry.textSplineTargetId != null) {
    if (layoutTextOnSpline(entry)) return;
    // El objetivo ya no sirve (se borro, o dejo de tener puntos editables)
    // -- se cae de nuevo a texto recto en vez de dejar la malla vieja o
    // vacia pegada en pantalla.
    entry.textSplineTargetId = null;
  }
  const geo = buildTextGeometry(entry.text, entry.fontKey, entry.textSize, entry.textDepth, entry.textBevel, entry.textBevelSize, entry.bevelType, entry.bevelSeg);
  entry.mesh.geometry.dispose();
  entry.mesh.geometry = geo;
}

function disposeEntry(entry) {
  if (entry._rig) entry._rig.base.dispose();
  entry.mesh.traverse(obj => {
    if (obj.geometry) obj.geometry.dispose();
    // Una Calcomania extruida tiene un ARRAY de 2 materiales (ver
    // applyDecalExtrusion) en vez de uno solo.
    if (obj.material) (Array.isArray(obj.material) ? obj.material : [obj.material]).forEach(m => m.dispose());
  });
}

// =====================================================================
// CAPAS: la regla es una sola -- lo que esta adentro obedece a lo que esta
// arriba. Un Clonador o una Simetria son un "generador": tienen adentro la
// pieza original, y sus copias las maneja el generador (no se listan ni se
// eligen sueltas; siguen contando en el visor, el despiece y al exportar).
// =====================================================================
function isGenerator(entry) {
  return !!entry && (entry.clonerMode != null || entry.symmetrySourceId != null);
}

function generatorSourceId(gen) {
  return gen.clonerMode != null ? gen.clonerSourceId : gen.symmetrySourceId;
}

// Si la figura es (o esta adentro de) una copia automatica, devuelve el id
// del generador mas de afuera que la maneja; si no, null.
function generatorOfCopy(id) {
  let cur = sceneObjects.get(id), found = null, guard = 0;
  while (cur && cur.parentId != null && guard++ < 50) {
    const p = sceneObjects.get(cur.parentId);
    if (!p) break;
    if (p.clonerMode != null ? !!(p.clonerChildIds && p.clonerChildIds.includes(cur.id))
                             : (p.symmetrySourceId != null && cur.isMirrorOf === p.symmetrySourceId)) found = p.id;
    cur = p;
  }
  return found;
}

// --- Activar / desactivar (como el visto de Cinema 4D) ---
// Un Clonador, Simetria o Booleano apagado (genOff) muestra solo lo original.
// Es solo de vista: el despiece, las planchas y la exportacion no cambian.
function isOffCopy(id) {
  for (let cur = sceneObjects.get(id), guard = 0; cur && cur.parentId != null && guard++ < 50; ) {
    const p = sceneObjects.get(cur.parentId);
    if (!p) break;
    if (p.genOff && (p.clonerMode != null ? !!(p.clonerChildIds && p.clonerChildIds.includes(cur.id))
                                          : (p.symmetrySourceId != null && cur.isMirrorOf === p.symmetrySourceId))) return true;
    cur = p;
  }
  return false;
}

// No se ve en pantalla: tampoco se toca ni sirve para imantar.
function isOffView(entry) {
  return isOffCopy(entry.id) || !!(entry.boolOp && entry.genOff);
}

function updateModifierView() {
  sceneObjects.forEach(e => {
    const off = isOffCopy(e.id);
    if (off !== !!e._off) {
      e._off = off;
      e.mesh.visible = !off && e.visible;
    }
  });
}

function toggleModifier(id) {
  const entry = sceneObjects.get(id);
  if (!entry || !(isGenerator(entry) || entry.boolOp)) return;
  entry.genOff = !entry.genOff;
  updateModifierView();
  updateBooleanView();
  selectObject(entry.id);
  renderLayerList();
  pushHistory();
  if (entry.genOff) {
    showToast(isGenOp(entry.boolOp) ? `${genName(entry.boolOp)} apagado: ves solo lo de adentro.` : entry.boolOp ? 'Booleano apagado: ves las piezas sin cortar. El despiece y la exportación no cambian.'
      : 'Apagado: ves solo el original. El despiece y la exportación siguen contando las copias.', 'info');
  }
}

function isLocked(entry) {
  for (let cur = entry, guard = 0; cur && guard++ < 50; cur = cur.parentId != null ? sceneObjects.get(cur.parentId) : null) {
    if (cur.locked) return true;
  }
  return false;
}

function parentNodeOf(parentId) {
  const p = parentId != null ? sceneObjects.get(parentId) : null;
  return p ? p.mesh : scene;
}

// Primer contenedor hacia arriba que no sea un generador (null = la raiz).
function plainParentId(entry) {
  let pid = entry.parentId;
  while (pid != null && isGenerator(sceneObjects.get(pid))) pid = sceneObjects.get(pid).parentId;
  return pid != null ? pid : null;
}

// Cambia de contenedor sin mover la figura de su lugar en el mundo.
function reparentEntry(entry, parentId) {
  const node = parentNodeOf(parentId);
  node.updateWorldMatrix(true, false);
  node.attach(entry.mesh);
  entry.parentId = parentId != null ? parentId : null;
}

function reorderEntry(id, referenceId, insertBefore) {
  const ids = Array.from(sceneObjects.keys()).filter(k => k !== id);
  const refIdx = referenceId != null ? ids.indexOf(referenceId) : -1;
  ids.splice(refIdx === -1 ? ids.length : (insertBefore ? refIdx : refIdx + 1), 0, id);
  const rebuilt = ids.map(k => [k, sceneObjects.get(k)]);
  sceneObjects.clear();
  rebuilt.forEach(([k, e]) => sceneObjects.set(k, e));
}

// Caja en el mundo de una figura con todo lo que tiene adentro, sin contar
// los ejes ni la esfera invisible de los Nulos.
function entryWorldBox(entry, withOff = false) {
  const box = new THREE.Box3(), tmp = new THREE.Box3();
  entry.mesh.updateWorldMatrix(true, true);
  getSubtreeIds(entry.id).forEach(id => {
    const e = sceneObjects.get(id);
    if (!e.mesh.geometry || (id !== entry.id && (!e.visible || (isBoolOperand(e) && !isBoolOperand(entry)) || (!withOff && isOffCopy(id))))) return;
    if (!e.mesh.geometry.boundingBox) e.mesh.geometry.computeBoundingBox();
    box.union(tmp.copy(e.mesh.geometry.boundingBox).applyMatrix4(e.mesh.matrixWorld));
  });
  return box;
}

function moveEntryWorld(entry, x, y, z) {
  const parent = entry.mesh.parent;
  parent.updateWorldMatrix(true, false);
  const inv = new THREE.Matrix3().setFromMatrix4(parent.matrixWorld).invert();
  entry.mesh.position.add(new THREE.Vector3(x, y, z).applyMatrix3(inv));
}

// --- Seleccion unica: una figura activa (selectedId) y, si hay varias, el
// conjunto completo en multiSelectedIds (que siempre incluye a la activa).
function selectionIds() {
  if (multiSelectedIds.size) return Array.from(multiSelectedIds).filter(id => sceneObjects.has(id));
  return selectedId != null ? [selectedId] : [];
}

function dropNested(ids) {
  return ids.filter(id => !ids.some(o => o !== id && isDescendantOf(id, o)));
}

// Para agrupar o borrar, la pieza original de un generador y el generador
// son una sola cosa: se toma el generador entero.
function wholeUnits(ids) {
  const out = new Set();
  ids.forEach(id => {
    const g = generatorOfCopy(id);
    let cur = sceneObjects.get(g != null ? g : id);
    while (cur && isGeneratorSource(cur)) cur = sceneObjects.get(cur.parentId);
    if (cur) out.add(cur.id);
  });
  return dropNested(Array.from(out));
}

function toggleInSelection(id) {
  if (multiSelectedIds.size === 0 && selectedId != null) multiSelectedIds.add(selectedId);
  if (multiSelectedIds.has(id)) {
    multiSelectedIds.delete(id);
    const rest = Array.from(multiSelectedIds);
    selectObject(id === selectedId ? (rest.length ? rest[rest.length - 1] : null) : selectedId);
  } else {
    multiSelectedIds.add(id);
    selectObject(id);
  }
  renderLayerList();
}

function selectMany(ids) {
  multiSelectedIds.clear();
  if (ids.length > 1) ids.forEach(id => multiSelectedIds.add(id));
  selectObject(ids.length ? ids[ids.length - 1] : null);
  renderLayerList();
}

// Saca de la escena una figura con todo lo que tiene adentro (sin historial).
function removeSubtree(rootId) {
  const ids = getSubtreeIds(rootId);
  const gone = new Set(ids);
  if (toolMode === 'edit' && gone.has(editEntryId)) setMode(lastObjectTransformMode || 'translate');
  if (gone.has(rigEntryId)) {
    if (toolMode === 'rig') setMode(lastObjectTransformMode || 'translate');
    rigEntryId = null;
  }
  // Un Texto 3D "adaptado" a una curva que se borra vuelve a ser texto recto.
  sceneObjects.forEach(e => {
    if (e.kind === 'text' && gone.has(e.textSplineTargetId) && !gone.has(e.id)) {
      e.textSplineTargetId = null;
      rebuildTextGeometry(e);
    }
  });
  if (gone.has(selectedId)) selectObject(null);
  const root = sceneObjects.get(rootId);
  root.mesh.removeFromParent();
  disposeEntry(root); // recorre tambien los hijos
  ids.forEach(id => { sceneObjects.delete(id); multiSelectedIds.delete(id); });
}

function deleteEntries(ids) {
  ids = ids.concat(hardware.capsOf(ids)); // la tapita se va con su perno
  const units = wholeUnits(ids);
  const free = units.filter(id => !isLocked(sceneObjects.get(id)));
  if (free.length < units.length) showToast('Hay piezas bloqueadas: desbloquealas con el candado para borrarlas.', 'info');
  if (!free.length) return;
  free.forEach(removeSubtree);
  renderLayerList();
  pushHistory();
}

function deleteSelection() { deleteEntries(selectionIds()); }
function removeObject(id) { if (sceneObjects.has(id)) deleteEntries([id]); }

// Copia una figura entera dejandola en el mismo lugar y en el mismo grupo.
// La copia de una pieza que esta dentro de un Clonador/Simetria sale al lado
// del generador, porque ahi adentro solo va la original.
function cloneInPlace(id, copied) {
  const src = sceneObjects.get(id);
  const newId = deepCloneSubtree(id, copied);
  const clone = sceneObjects.get(newId);
  clone.locked = false;
  parentNodeOf(src.parentId).add(clone.mesh);
  clone.parentId = src.parentId;
  const target = plainParentId(src);
  if (target !== src.parentId) reparentEntry(clone, target);
  clone.name = src.name && !/^(🔁|🪞)/.test(src.name) ? baseName(src.name) + ' (copia)' : src.name;
  reorderEntry(newId, id, false);
  return newId;
}

function duplicateSelection() {
  const ids = dropNested(selectionIds());
  if (!ids.length) return;
  const copied = new Map();
  const copies = ids.map(id => {
    const nid = cloneInPlace(id, copied);
    moveEntryWorld(sceneObjects.get(nid), 24, 0, 24);
    return nid;
  });
  remapJoints(copied);
  copied.forEach(id => { const e = sceneObjects.get(id); if (copied.has(e.hairHost)) e.hairHost = copied.get(e.hairHost); });
  selectMany(copies);
  pushHistory();
}

function groupSelection() {
  const gid = createGroupFromIds(selectionIds());
  if (gid == null) return;
  multiSelectedIds.clear();
  selectObject(gid);
  pushHistory();
  startInlineRename(gid);
}

// Grupo: lo desarma y deja lo de adentro un nivel mas arriba. Pieza suelta
// dentro de un grupo: sale un nivel.
function ungroupSelection() {
  const freed = [];
  dropNested(selectionIds()).forEach(id => {
    const entry = sceneObjects.get(id);
    if (isGenerator(entry)) {
      showToast('Es un Clonador o Simetría: usá "Convertir en piezas" o "Quitar" en su menú.', 'info');
      return;
    }
    if (isLocked(entry)) { showToast('Está bloqueado: desbloquealo con el candado.', 'info'); return; }
    if (entry.boolOp) { releaseBoolean(entry); return; }
    if (entry.kind === 'null') {
      const kids = Array.from(sceneObjects.values()).filter(e => e.parentId === id);
      if (!kids.length) return;
      kids.forEach(k => { reparentEntry(k, entry.parentId); freed.push(k.id); });
      removeSubtree(id);
    } else if (entry.parentId != null) {
      if (takeOut(entry)) freed.push(id);
    }
  });
  if (!freed.length) return;
  selectMany(freed);
  pushHistory();
}

function isGeneratorSource(entry) {
  const p = entry && sceneObjects.get(entry.parentId);
  return isGenerator(p) && generatorSourceId(p) === entry.id;
}

// Saca una pieza (o grupo entero) de lo que la tiene adentro, sin moverla.
// Nunca la deja dentro de un Clonador/Simetria: ahi solo va la original, y
// sacar la original quita el Clonador/Simetria.
function takeOut(entry) {
  const holder = sceneObjects.get(entry.parentId);
  if (!holder) return false;
  if (isLocked(entry)) { showToast('Está bloqueado: desbloquealo con el candado.', 'info'); return false; }
  if (isGeneratorSource(entry)) { releaseSource(holder); return true; }
  reparentEntry(entry, isGenerator(holder) ? plainParentId(entry) : plainParentId(holder));
  reorderEntry(entry.id, holder.id, false);
  return true;
}

function takeOutLabel(entry) {
  const p = sceneObjects.get(entry.parentId);
  if (isGenerator(p)) {
    const what = p.clonerMode != null ? 'Clonador' : 'Simetría';
    return isGeneratorSource(entry) ? 'Sacar (quita ' + (what === 'Clonador' ? 'el ' : 'la ') + what + ')'
      : 'Sacar de' + (what === 'Clonador' ? 'l ' : ' la ') + what;
  }
  return p.boolOp ? 'Sacar del ' + (isGenOp(p.boolOp) ? genName(p.boolOp) : 'Booleano') : 'Sacar del grupo';
}

// "Convertir en piezas": las copias pasan a ser figuras normales en un grupo.
function convertGeneratorToPieces(gen) {
  const src = sceneObjects.get(generatorSourceId(gen));
  sceneObjects.forEach(e => {
    if (e.parentId !== gen.id) return;
    e.isMirrorOf = null;
    e.clonerCloneIndex = null;
    e.clonerCloneTotal = null;
    if (e.name) e.name = baseName(e.name);
  });
  if (!gen.name || /^(🔁|🪞)/.test(gen.name)) gen.name = src ? 'Grupo ' + baseName(getOutlinerDisplayName(src)) : null;
  gen.genOff = false;
  gen.clonerMode = null;
  gen.clonerChildIds = null;
  gen.clonerSourceId = null;
  gen.symmetrySourceId = null;
  selectObject(gen.id);
  renderLayerList();
  pushHistory();
}

// "Quitar": se va el generador con sus copias y queda solo la original.
function releaseSource(gen) {
  const src = sceneObjects.get(generatorSourceId(gen));
  if (!src) return null;
  if (gen.clonerMode != null && gen.clonerOriginLocal && gen.clonerOriginQuat) {
    src.mesh.position.set(gen.clonerOriginLocal.x, gen.clonerOriginLocal.y, gen.clonerOriginLocal.z);
    src.mesh.quaternion.fromArray(gen.clonerOriginQuat);
  }
  gen.mesh.updateWorldMatrix(true, true);
  reparentEntry(src, gen.parentId);
  reorderEntry(src.id, gen.id, true);
  // Lo que haya adentro que no sea copia se conserva: sale junto con la original.
  Array.from(sceneObjects.values())
    .filter(e => e.parentId === gen.id && generatorOfCopy(e.id) == null)
    .forEach(e => { reparentEntry(e, gen.parentId); reorderEntry(e.id, gen.id, true); });
  removeSubtree(gen.id);
  return src;
}

function dissolveGenerator(gen) {
  const src = releaseSource(gen);
  if (!src) return;
  selectObject(src.id);
  renderLayerList();
  pushHistory();
}

// Huella de la pieza original (con todo lo de adentro, menos su propia
// posicion/giro/escala, que ya se siguen en vivo cuadro a cuadro).
function sourceSignature(srcId) {
  if (!sceneObjects.has(srcId)) return null;
  return JSON.stringify(getSubtreeIds(srcId).filter(id => id === srcId || generatorOfCopy(id) == null).map(id => {
    const s = snapshotEntry(sceneObjects.get(id));
    delete s.collapsed; delete s.locked; delete s.clonerChildIds;
    if (id === srcId) ['px', 'py', 'pz', 'rx', 'ry', 'rz', 'sx', 'sy', 'sz', 'parentId'].forEach(k => delete s[k]);
    return s;
  }));
}

function refreshGenerators() {
  const depth = e => { let d = 0; for (let p = e; p && p.parentId != null && d < 50; d++) p = sceneObjects.get(p.parentId); return d; };
  Array.from(sceneObjects.values())
    .filter(e => isGenerator(e) && generatorOfCopy(e.id) == null)
    .sort((a, b) => depth(b) - depth(a))
    .forEach(gen => {
      if (gen.clonerMode != null) syncClonerChildrenLive(gen);
      if (sourceSignature(generatorSourceId(gen)) === gen._sig) return;
      if (gen.clonerMode != null) updateClonerLive(gen);
      else rebuildMirror(gen);
    });
}

function copySculptIfAny(srcEntry, destNode) {
  if (!srcEntry.sculpted || !srcEntry.mesh.geometry || !destNode.geometry) return false;
  // Antes copiaba solo el arreglo de posiciones, y solo si el largo
  // coincidia con el de una figura recien construida sin esculpir. Desde
  // la Subdivision Dinamica del Esculpir (dyntopoSubdivideNearBrush, ver
  // mas abajo) una figura esculpida puede tener MAS vertices/triangulos
  // que la version "de fabrica" de su kind -- clonar la geometria entera
  // (posiciones + UV + indice) es lo unico que sigue siendo correcto sin
  // importar cuanto haya crecido la malla.
  const cloned = srcEntry.mesh.geometry.clone();
  destNode.geometry.dispose();
  destNode.geometry = cloned;
  return true;
}

// Vuelve a armar el espejo de una Simetria a partir de la pieza original.
// Los dos cuelgan del Nulo de la Simetria, asi que se espeja en sus ejes.
function rebuildMirror(sym) {
  const src = sceneObjects.get(sym.symmetrySourceId);
  if (!src) return;
  Array.from(sceneObjects.values())
    .filter(e => e.parentId === sym.id && e.isMirrorOf === src.id)
    .forEach(e => removeSubtree(e.id));
  const mirrorId = deepCloneSubtree(src.id);
  const mirror = sceneObjects.get(mirrorId);
  sym.mesh.add(mirror.mesh);
  mirror.parentId = sym.id;
  mirror.isMirrorOf = src.id;
  mirror.locked = false;
  mirror.name = `${baseName(getOutlinerDisplayName(src))} (Espejo ${(sym.symAxis || 'x').toUpperCase()})`;
  mirrorEntrySubtreeInPlace(mirrorId, symAxisIndex(sym.symAxis));
  syncMirrorTransform(mirror);
  sym._sig = sourceSignature(src.id);
}

function cloneObjectSymmetry(id) {
  const unit = wholeUnits([id])[0];
  const src = sceneObjects.get(unit);
  if (!src) return;
  if (unit !== id) showToast('La pieza ya está en un Clonador o Simetría: se aplica al conjunto.', 'info');

  // El Nulo va en X=0 del mundo (el plano del espejo), en el mismo grupo.
  const nullBuilt = buildObject('null', undefined, {});
  const worldPos = new THREE.Vector3();
  src.mesh.getWorldPosition(worldPos);
  nullBuilt.node.position.set(0, worldPos.y, worldPos.z);
  scene.add(nullBuilt.node);
  const nullId = objIdCounter++;
  nullBuilt.pickMesh.userData.ownerId = nullId;
  const sym = {
    id: nullId, kind: 'null', mesh: nullBuilt.node, pickMesh: nullBuilt.pickMesh,
    visible: true, parentId: null, sculpted: false, name: null, collapsed: false,
    symmetrySourceId: unit, symAxis: 'x' // symmetrySourceId dice cual es la original
  };
  sceneObjects.set(nullId, sym);
  reparentEntry(sym, src.parentId);
  reorderEntry(nullId, unit, true);
  reparentEntry(src, nullId);
  rebuildMirror(sym);

  selectObject(nullId);
  renderLayerList();
  pushHistory();
}

// --- Agrupar / desagrupar (el Nulo funciona como "mango": lo que se mete
// adentro se mueve/rota/escala junto con el cuando se transforma el Nulo) ---
function isDescendantOf(candidateId, ancestorId) {
  let cur = sceneObjects.get(candidateId);
  let guard = 0;
  while (cur && cur.parentId != null && guard++ < 50) {
    if (cur.parentId === ancestorId) return true;
    cur = sceneObjects.get(cur.parentId);
  }
  return false;
}

function groupInto(childId, parentId) {
  if (!moveEntryTo(childId, parentId, null, false)) return;
  renderLayerList();
  pushHistory();
}

// Arma la lista de "raices" (sin padre) y, para cada Nulo, sus hijos
// directos -- en el orden en que aparecen en sceneObjects (que es el mismo
// orden que usan moveObject/reordenar). El panel de capas recorre esto en
// profundidad para que cada figura salga debajo de su grupo, no suelta por
// ahi solo con sangria.
function buildTree() {
  const rootIds = [];
  const childrenOf = new Map();
  sceneObjects.forEach(e => {
    if (generatorOfCopy(e.id) != null) return; // las copias las maneja su generador
    if (e.parentId != null && sceneObjects.has(e.parentId)) {
      if (!childrenOf.has(e.parentId)) childrenOf.set(e.parentId, []);
      childrenOf.get(e.parentId).push(e.id);
    } else {
      rootIds.push(e.id);
    }
  });
  return { rootIds, childrenOf };
}

// Sube o baja una figura un lugar entre sus HERMANOS (misma figura padre,
// o el nivel de arriba de todo si no tiene). El orden se guarda de verdad
// (no es solo visual): se intercambian las dos posiciones dentro del Map
// sceneObjects, asi que el nuevo orden sobrevive deshacer/rehacer y
// guardar el proyecto, porque snapshotScene/rebuildSceneFrom recorren el
// Map en este mismo orden.
function moveObject(id, direction) {
  const entry = sceneObjects.get(id);
  if (!entry) return;
  const parentKey = entry.parentId != null ? entry.parentId : null;
  const siblingIds = Array.from(sceneObjects.values())
    .filter(e => (e.parentId != null ? e.parentId : null) === parentKey && generatorOfCopy(e.id) == null)
    .map(e => e.id);
  const idx = siblingIds.indexOf(id);
  const swapWith = siblingIds[idx + direction];
  if (swapWith == null) return; // ya esta en una punta de la lista
  const ids = Array.from(sceneObjects.keys());
  const i = ids.indexOf(id), j = ids.indexOf(swapWith);
  [ids[i], ids[j]] = [ids[j], ids[i]];
  const rebuilt = ids.map(k => [k, sceneObjects.get(k)]);
  sceneObjects.clear();
  rebuilt.forEach(([k, e]) => sceneObjects.set(k, e));
  renderLayerList();
  pushHistory();
}

// Solo es un estado de VISTA del panel (que carpetas estan abiertas o
// cerradas) -- se guarda igual en el snapshot para que un grupo cerrado
// siga cerrado despues de deshacer/abrir el proyecto, pero no hace falta
// meterlo en el historial de deshacer como una accion en si misma.
function toggleCollapse(id) {
  const entry = sceneObjects.get(id);
  if (!entry) return;
  entry.collapsed = !entry.collapsed;
  renderLayerList();
}

function toggleVisible(id) {
  const entry = sceneObjects.get(id);
  if (!entry) return;
  entry.visible = !entry.visible;
  entry.mesh.visible = entry.visible;
  if (!entry.visible && selectedId != null && (selectedId === id || isDescendantOf(selectedId, id))) selectObject(null);
  renderLayerList();
  pushHistory();
}

function setColor(id, hex) {
  const entry = sceneObjects.get(id);
  if (!entry || !entry.mesh.material) return;
  // En una Calcomania extruida, "Color Base" tiñe el FRENTE (donde va la
  // imagen) -- el color de los LADOS es aparte, ver "Color lateral" y
  // setDecalSideColor mas abajo.
  const mat = getFrontMaterial(entry);
  if (mat) mat.color.set(hex);
}

function setDecalSideColor(id, hex) {
  const entry = sceneObjects.get(id);
  if (!entry) return;
  entry.decalSideColor = new THREE.Color(hex).getHex();
  const side = getSideMaterial(entry);
  if (side) side.color.set(hex);
}

const noSelectionMsg = document.getElementById('noSelectionMsg');
const matSection = document.getElementById('matSection');
const dimRow = document.getElementById('dimRow');
const symPropsSection = document.getElementById('symPropsSection');
const clonerPropsSection = document.getElementById('clonerPropsSection');
const textPropsSection = document.getElementById('textPropsSection');
const lightPropsSection = document.getElementById('lightPropsSection');
const lightPropsTitle = document.getElementById('lightPropsTitle');
const lightColorInput = document.getElementById('lightColorInput');
const lightIntensityInput = document.getElementById('lightIntensityInput');
const lightIntensityVal = document.getElementById('lightIntensityVal');
const lightDistanceInput = document.getElementById('lightDistanceInput');
const lightDistanceVal = document.getElementById('lightDistanceVal');
const lightDecayInput = document.getElementById('lightDecayInput');
const lightDecayVal = document.getElementById('lightDecayVal');
const lightSpotOnlyRow = document.getElementById('lightSpotOnlyRow');
const lightAngleInput = document.getElementById('lightAngleInput');
const lightAngleVal = document.getElementById('lightAngleVal');
const lightPenumbraInput = document.getElementById('lightPenumbraInput');
const lightPenumbraVal = document.getElementById('lightPenumbraVal');
const lightShadowCheck = document.getElementById('lightShadowCheck');
const materialTextureInput = document.getElementById('materialTextureInput');
const materialTextureInfoRow = document.getElementById('materialTextureInfoRow');
const materialTextureClearBtn = document.getElementById('materialTextureClearBtn');
const propsDecalExtrudeRow = document.getElementById('propsDecalExtrudeRow');
const propsDecalExtrusion = document.getElementById('propsDecalExtrusion');
const propsDecalSideColorRow = document.getElementById('propsDecalSideColorRow');
const propsDecalSideColor = document.getElementById('propsDecalSideColor');

// Transform inputs
const posX = document.getElementById('posX');
const posY = document.getElementById('posY');
const posZ = document.getElementById('posZ');
const rotX = document.getElementById('rotX');
const rotY = document.getElementById('rotY');
const rotZ = document.getElementById('rotZ');
const sizeX = document.getElementById('sizeX');
const sizeY = document.getElementById('sizeY');
const sizeZ = document.getElementById('sizeZ');
const exactStepInput = document.getElementById('exactStepInput');
const exactUnitLabel = document.getElementById('exactUnitLabel');
const floorGapInput = document.getElementById('floorGapInput');
const floorUnitLabel = document.getElementById('floorUnitLabel');

// Cuanto agranda el muro a la puerta o ventana que lleva dentro (1 en lo demas)
function parentFactor(entry, axis) {
  if (entry.kind !== 'opening' || !entry.mesh.scale[axis]) return 1;
  entry.mesh.updateWorldMatrix(true, false);
  return Math.abs(new THREE.Vector3().setFromMatrixScale(entry.mesh.matrixWorld)[axis] / entry.mesh.scale[axis]);
}

function updateTransformInputs() {
  if (selectedId == null) return;
  const entry = sceneObjects.get(selectedId);
  if (!entry || !entry.mesh) return;

  const locked = isLocked(entry);
  [posX, posY, posZ, rotX, rotY, rotZ, sizeX, sizeY, sizeZ, floorGapInput].forEach(inp => { if (inp) inp.disabled = locked; });

  syncPointDir(entry, locked);

  if (document.activeElement && [posX, posY, posZ, rotX, rotY, rotZ, sizeX, sizeY, sizeZ, floorGapInput].includes(document.activeElement)) {
    return;
  }

  const p = entry.kind === 'opening' ? entry.mesh.getWorldPosition(new THREE.Vector3()) : entry.mesh.position;
  if (posX) posX.value = p.x.toFixed(1).replace(/\.0$/, '');
  if (posY) posY.value = p.y.toFixed(1).replace(/\.0$/, '');
  if (posZ) posZ.value = p.z.toFixed(1).replace(/\.0$/, '');

  const r = entry.mesh.rotation;
  if (rotX) rotX.value = THREE.MathUtils.radToDeg(r.x).toFixed(1).replace(/\.0$/, '');
  if (rotY) rotY.value = THREE.MathUtils.radToDeg(r.y).toFixed(1).replace(/\.0$/, '');
  if (rotZ) rotZ.value = THREE.MathUtils.radToDeg(r.z).toFixed(1).replace(/\.0$/, '');

  if (entry.mesh.geometry) {
    if (!entry.mesh.geometry.boundingBox) entry.mesh.geometry.computeBoundingBox();
    const bb = entry.mesh.geometry.boundingBox;
    const baseW = Math.max(0.1, bb.max.x - bb.min.x);
    const baseH = Math.max(0.1, bb.max.y - bb.min.y);
    const baseD = Math.max(0.1, bb.max.z - bb.min.z);
    const uDiv = (typeof displayUnit !== 'undefined' && displayUnit === 'cm') ? 10 : 1;
    const [fx, fy, fz] = ['x', 'y', 'z'].map(a => parentFactor(entry, a));
    if (sizeX) sizeX.value = ((baseW * Math.abs(entry.mesh.scale.x) * fx) / uDiv).toFixed(1).replace(/\.0$/, '');
    if (sizeY) sizeY.value = ((baseH * Math.abs(entry.mesh.scale.y) * fy) / uDiv).toFixed(1).replace(/\.0$/, '');
    if (sizeZ) sizeZ.value = ((baseD * Math.abs(entry.mesh.scale.z) * fz) / uDiv).toFixed(1).replace(/\.0$/, '');
    if (floorGapInput) {
      entry.mesh.updateMatrixWorld(true);
      const bWorld = entryWorldBox(entry);
      floorGapInput.value = (bWorld.min.y / uDiv).toFixed(1).replace(/\.0$/, '');
    }
    if (dimRow) dimRow.style.display = 'flex';
  } else {
    if (dimRow) dimRow.style.display = 'none';
  }
}

// Input listeners for Transform & Dimensions
[posX, posY, posZ].forEach((inp, idx) => {
  if (!inp) return;
  const axes = ['x', 'y', 'z'];
  inp.addEventListener('input', () => {
    if (selectedId == null) return;
    const entry = sceneObjects.get(selectedId);
    if (!entry) return;
    const val = parseFloat(inp.value);
    if (!isNaN(val)) {
      if (entry.kind === 'opening') {
        const at = entry.mesh.getWorldPosition(new THREE.Vector3());
        at[axes[idx]] = val;
        entry.mesh.position.copy(entry.mesh.parent.worldToLocal(at));
      } else entry.mesh.position[axes[idx]] = val;
    }
    refreshDependentCloners(entry.id);
  });
  inp.addEventListener('change', () => pushHistory());
});

[rotX, rotY, rotZ].forEach((inp, idx) => {
  if (!inp) return;
  const axes = ['x', 'y', 'z'];
  inp.addEventListener('input', () => {
    if (selectedId == null) return;
    const entry = sceneObjects.get(selectedId);
    if (!entry) return;
    const val = parseFloat(inp.value);
    if (!isNaN(val)) entry.mesh.rotation[axes[idx]] = THREE.MathUtils.degToRad(val);
    refreshDependentCloners(entry.id);
  });
  inp.addEventListener('change', () => pushHistory());
});

[sizeX, sizeY, sizeZ].forEach((inp, idx) => {
  if (!inp) return;
  const axes = ['x', 'y', 'z'];
  inp.addEventListener('input', () => {
    if (selectedId == null) return;
    const entry = sceneObjects.get(selectedId);
    if (!entry || !entry.mesh.geometry) return;
    const rawVal = parseFloat(inp.value);
    const val = (typeof displayUnit !== 'undefined' && displayUnit === 'cm') ? rawVal * 10 : rawVal;
    if (!isNaN(val) && val > 0) {
      if (!entry.mesh.geometry.boundingBox) entry.mesh.geometry.computeBoundingBox();
      const bb = entry.mesh.geometry.boundingBox;
      const baseSizes = [
        Math.max(0.1, bb.max.x - bb.min.x),
        Math.max(0.1, bb.max.y - bb.min.y),
        Math.max(0.1, bb.max.z - bb.min.z)
      ];
      
      const ax = axes[idx];
      const oldScale = entry.mesh.scale[ax];
      const newScale = (val / baseSizes[idx] / parentFactor(entry, ax)) * (oldScale < 0 ? -1 : 1);

      // Crece manteniendo fija la cara de abajo/izquierda/atras, este donde
      // este el pivote y aunque la pieza este girada.
      const dirV = new THREE.Vector3();
      dirV[ax] = 1;
      dirV.applyQuaternion(entry.mesh.quaternion);
      entry.mesh.position.addScaledVector(dirV, bb.min[ax] * (oldScale - newScale));
      entry.mesh.scale[ax] = newScale;

      updateTransformInputs();
      updateHandles(selectedId);
      refreshDependentCloners(entry.id);
    }
  });
  inp.addEventListener('change', () => pushHistory());
});

transform.addEventListener('objectChange', () => {
  if (pivotEditMode) return;
  if (toolMode === 'rig') { onRigGizmoChange(); return; }
  if (toolMode === 'edit') { onEditGizmoChange(); return; }
  if (snapEnabled && selectedId != null) {
    applyLiveFurnitureSnap(selectedId);
  }
  updateTransformInputs();
});

// El gizmo clasico de TransformControls (los brazos de colores) y los
// tiradores directos en mm (las bolitas en el centro de cada cara) hacen
// lo mismo en modo Escalar -- tenerlos prendidos los dos a la vez hacia
// facil agarrar el equivocado sin darse cuenta. Esta funcion decide cual
// gizmo clasico mostrar (o ninguno) segun el modo actual; se usa en vez de
// repetir "transform.attach(...)" suelto en cada lugar que puede cambiar
// la seleccion o el modo.
const primParamsSection = document.getElementById('primParamsSection');
const primParamsTitle = document.getElementById('primParamsTitle');
const primParamsBody = document.getElementById('primParamsBody');
const subdivApplyBtn = document.getElementById('subdivApplyBtn');
const boolPropsSection = document.getElementById('boolPropsSection');
const boolTargetSelect = document.getElementById('boolTargetSelect');
const boolUnionBtn = document.getElementById('boolUnionBtn');
const boolSubBtn = document.getElementById('boolSubBtn');
const boolIntBtn = document.getElementById('boolIntBtn');
const loftPropsRow = document.getElementById('loftPropsRow');
const loftTargetSelect = document.getElementById('loftTargetSelect');
const loftApplyBtn = document.getElementById('loftApplyBtn');

function refreshDependentCloners(targetId) {
  if (targetId == null) return;
  sceneObjects.forEach(c => {
    if ((c.clonerMode === 'object' && c.clonerObjId === targetId) ||
        (c.clonerMode === 'spline' && c.clonerSplineId === targetId)) {
      updateClonerLive(c);
    }
  });
}

function rebuildSplinePresetGeometry(entry) {
  if (!entry || entry.kind !== 'spline' || !entry.splinePreset || !SPLINE_PRESETS[entry.splinePreset]) return;
  const params = resolveSplineParams(entry.splinePreset, entry.splineParams);
  if (!entry.splineParams) entry.splineParams = params;
  else Object.assign(entry.splineParams, params);
  const data = generateSplinePresetData(entry.splinePreset, entry.splineParams);
  if (!data) return;
  entry.splinePoints = data.points;
  entry.splineHandles = null;
  entry.closed = !!data.closed;
  entry.splineSharp = data.sharp;
  const nextGeo = buildSplineLineGeometry(data.points, data.closed, data.sharp);
  if (entry.mesh.geometry) entry.mesh.geometry.dispose();
  entry.mesh.geometry = nextGeo;
  updateTransformInputs();
  updateHandles(entry.id);
  refreshDependentCloners(entry.id);
  if (toolMode === 'edit' && entry.id === editEntryId) {
    editSelectedGroups = new Set();
    editPicked = new Set();
    editPointer = null;
    clearEditHover();
    if (transform.object === editGizmoAnchor) transform.detach();
    refreshEditOverlays();
  }
}

function renderParamFields(fields, getParams, onChange) {
  fields.forEach(f => {
    const curParams = getParams();
    if (f.type === 'checkbox') {
      const row = document.createElement('div');
      row.className = 'prop-row-inline';
      const lbl = document.createElement('label');
      lbl.textContent = f.label;
      const inp = document.createElement('input');
      inp.type = 'checkbox';
      inp.checked = !!curParams[f.key];
      inp.addEventListener('change', () => {
        getParams()[f.key] = inp.checked;
        onChange(true);
      });
      row.appendChild(lbl);
      row.appendChild(inp);
      primParamsBody.appendChild(row);
    } else if (f.type === 'select') {
      const row = document.createElement('div');
      row.className = 'prop-row';
      const lbl = document.createElement('label');
      lbl.textContent = f.label;
      const sel = document.createElement('select');
      sel.className = 'axis-input';
      sel.style.cssText = 'background:var(--bg-input); padding:5px; border:1px solid #3f3f3f; border-radius:4px; text-align:left;';
      f.options.forEach(opt => {
        const o = document.createElement('option');
        o.value = opt.value;
        o.textContent = opt.label;
        sel.appendChild(o);
      });
      sel.value = curParams[f.key];
      sel.addEventListener('change', () => {
        getParams()[f.key] = sel.value;
        onChange(true);
      });
      row.appendChild(lbl);
      row.appendChild(sel);
      primParamsBody.appendChild(row);
    } else {
      const row = document.createElement('div');
      row.className = 'prop-row';
      const lbl = document.createElement('label');
      const valSpan = document.createElement('span');
      valSpan.textContent = String(curParams[f.key]);
      lbl.textContent = f.label + ': ';
      lbl.appendChild(valSpan);
      const inp = document.createElement('input');
      inp.type = 'range';
      inp.min = String(f.min);
      inp.max = String(f.max);
      inp.step = String(f.step);
      inp.value = String(curParams[f.key]);
      inp.addEventListener('input', () => {
        const v = parseFloat(inp.value);
        getParams()[f.key] = v;
        valSpan.textContent = String(v);
        onChange(false);
      });
      inp.addEventListener('change', () => pushHistory());
      row.appendChild(lbl);
      row.appendChild(inp);
      primParamsBody.appendChild(row);
    }
  });
}

function rebuildPrimitiveGeometry(entry) {
  if (!entry || !PRIM_SPECS[entry.kind] || entry.sculpted) return;
  if (entry.kind === 'opening') { openings.settle(entry, { fromParams: true }); renderLayerList(); return; }
  const params = resolvePrimParams(entry.kind, entry.primParams);
  if (!entry.primParams) entry.primParams = params;
  else Object.assign(entry.primParams, params);
  const nextGeo = geometryFor(entry.kind, entry.primParams);
  if (entry.mesh.geometry) entry.mesh.geometry.dispose();
  entry.mesh.geometry = nextGeo;
  if (entry.corners) applyCorners(entry);
  if (entry.mesh.material && !Array.isArray(entry.mesh.material)) {
    const openSurf = entry.kind === 'plane' || entry.kind === 'disc' || !!entry.primParams.openEnded;
    entry.mesh.material.side = openSurf ? THREE.DoubleSide : THREE.FrontSide;
  }
  updateTransformInputs();
  updateHandles(entry.id);
  if (entry.parentId != null) {
    const p = sceneObjects.get(entry.parentId);
    if (p && p.clonerMode) updateClonerLive(p);
  }
  refreshDependentCloners(entry.id);
  if (toolMode === 'edit' && entry.id === editEntryId) {
    editSelectedGroups = new Set();
    editPicked = new Set();
    editPointer = null;
    clearEditHover();
    if (transform.object === editGizmoAnchor) transform.detach();
    refreshEditOverlays();
  }
}

function renderPrimParamsSection(entry) {
  queueMicrotask(() => thread.refresh());
  if (!primParamsSection || !primParamsBody) return;
  const spec = PRIM_SPECS[entry.kind];
  const splineSpec = entry.kind === 'spline' && entry.splinePreset ? SPLINE_PRESETS[entry.splinePreset] : null;
  if (!spec && !splineSpec) {
    primParamsSection.style.display = 'none';
    primParamsBody.innerHTML = '';
    return;
  }
  primParamsSection.style.display = 'flex';
  if (primParamsTitle) primParamsTitle.textContent = 'Parámetros · ' + getOutlinerDisplayName(entry);
  primParamsBody.innerHTML = '';

  if (splineSpec) {
    entry.splineParams = resolveSplineParams(entry.splinePreset, entry.splineParams);
    renderParamFields(splineSpec.fields, () => entry.splineParams, (commit) => {
      rebuildSplinePresetGeometry(entry);
      if (commit) pushHistory();
    });
    return;
  }

  if (entry.sculpted) {
    const note = document.createElement('div');
    note.style.cssText = 'font-size:11px; color:#9e9e9e; line-height:1.35;';
    note.textContent = 'Esta figura fue esculpida o modificada a mano; sus parámetros de primitiva están bloqueados para no perder los cambios.';
    primParamsBody.appendChild(note);
    return;
  }

  entry.primParams = resolvePrimParams(entry.kind, entry.primParams);
  renderParamFields(spec.fields, () => entry.primParams, (commit) => {
    rebuildPrimitiveGeometry(entry);
    if (commit) pushHistory();
  });
}

function isSolidBooleanCandidate(entry) {
  return !!(entry && entry.mesh && entry.mesh.geometry && entry.kind !== 'null' && !isLightKind(entry.kind) && entry.kind !== 'spline' && entry.kind !== 'hair');
}

// =====================================================================
// BOOLEANO VIVO (como el Boole de Cinema 4D): el Booleano es una figura que
// lleva las piezas ADENTRO. La primera es la pieza y las demas la cortan (o
// se le unen). Las de adentro no se dibujan: se ven en rojo transparente al
// elegir el Booleano, y al moverlas o cambiarlas el resultado se rehace.
// Cada cosa de adentro puede ser una pieza o un grupo entero (tambien una
// Simetria o un Clonador): el grupo cuenta como una sola pieza.
// =====================================================================
const BOOL_LABELS = { union: 'Unión', subtract: 'Resta', intersect: 'Intersección', ...GEN_LABELS };

// Las piezas solidas de una cosa de adentro: ella misma o todo su grupo.
// Un Booleano de adentro cuenta por su resultado, no por sus piezas.
function boolLeaves(root, curves) {
  if (!root) return [];
  if (curves ? isCurveLeaf(root) : isSolidBooleanCandidate(root)) return [root];
  if (root.kind !== 'null') return [];
  const out = [];
  sceneObjects.forEach(e => { if (e.parentId === root.id && e.visible) out.push(...boolLeaves(e, curves)); });
  return out;
}

function isBoolPiece(entry, curves) {
  const leaf = curves === true ? isCurveLeaf(entry) : isSolidBooleanCandidate(entry);
  return leaf || !!(entry && entry.kind === 'null' && boolLeaves(entry, curves === true).length);
}

// La cosa de adentro de un Booleano vivo que contiene a esta (o es esta).
function boolOperandRoot(entry) {
  for (let cur = entry, guard = 0; cur && cur.parentId != null && guard++ < 50; ) {
    const p = sceneObjects.get(cur.parentId);
    if (!p) break;
    if (p.boolOp) return isBoolPiece(cur, isMaskOp(p.boolOp)) ? cur : null;
    cur = p;
  }
  return null;
}

function isBoolOperand(entry) {
  return !!boolOperandRoot(entry);
}

function boolOperands(bool) {
  return Array.from(sceneObjects.values()).filter(e => e.parentId === bool.id && isBoolPiece(e, isMaskOp(bool.boolOp)));
}

// =====================================================================
// GENERADORES Metaball, Atomos y Spline Mask (vendor/Generators.js): usan la
// misma regla del Booleano vivo -- lo de adentro manda sobre el resultado.
// =====================================================================
const isCurveLeaf = e => !!(e && e.kind === 'spline' && e.splinePoints && e.splinePoints.length >= 2);
const curvePointsOf = (entry, matrix) => SplinePath.sample(entry.splinePoints, handlesOf(entry), !!entry.closed)
  .map(p => p.applyMatrix4(matrix));

function genInput(op, groups, params) {
  return groups.map(parts => parts.map(p => isMaskOp(op)
    ? { points: curvePointsOf(p.entry, p.matrix) }
    : { geometry: op === 'atom' ? atomSource(p.entry, params) : boolSourceGeometry(p.entry), matrix: p.matrix }));
}

// Atomos usa la figura con menos cortes, para que no quede un monton de bolitas.
const atomSources = new WeakMap();
function atomSource(entry, params) {
  const coarse = coarseParams(entry, params);
  if (!coarse) return boolSourceGeometry(entry);
  const key = entry.kind + JSON.stringify(coarse);
  let made = atomSources.get(entry);
  if (!made || made.key !== key) {
    if (made) made.geo.dispose();
    atomSources.set(entry, made = { key, geo: geometryFor(entry.kind, coarse) });
  }
  return made.geo;
}

const genPanel = createGenPanel(boolPropsSection, {
  setParam(key, v, done) {
    const gen = boolContext(sceneObjects.get(selectedId));
    if (!gen || !isGenOp(gen.boolOp)) return;
    const next = { ...genParams(gen.boolOp, gen.genP), [key]: v };
    const changed = genParams(gen.boolOp, gen.genP)[key] !== v;
    gen.genP = next;
    updateBooleans(done);
    if (done && (changed || gen._genDirty)) { gen._genDirty = false; pushHistory(); }
    else if (changed) gen._genDirty = true;
  },
  setOp(op) {
    const gen = boolContext(sceneObjects.get(selectedId));
    if (!gen) return;
    gen.boolOp = op;
    updateBooleans(true);
    renderLayerList();
    selectObject(selectedId);
    pushHistory();
  },
  addPiece(id) {
    const gen = boolContext(sceneObjects.get(selectedId));
    const piece = sceneObjects.get(id);
    if (!gen || !piece) return;
    if (addBooleanOperand(gen, boolUnit(piece), gen.boolOp)) afterGenChange(gen);
  },
  addBall() {
    const gen = boolContext(sceneObjects.get(selectedId));
    if (!gen) return;
    const box = entryWorldBox(gen);
    const ball = makeGenPrim('sphere', new THREE.Vector3(box.max.x + 14, (box.min.y + box.max.y) / 2, (box.min.z + box.max.z) / 2), 0.7);
    if (addBooleanOperand(gen, ball, gen.boolOp)) {
      afterGenChange(gen);
      selectObject(ball.id); // queda elegida para acomodarla
    }
  },
  release() { const gen = boolContext(sceneObjects.get(selectedId)); if (gen) releaseBoolean(gen); },
  flatten() { const gen = boolContext(sceneObjects.get(selectedId)); if (gen) flattenBoolean(gen); },
  toDecal() { const gen = boolContext(sceneObjects.get(selectedId)); if (gen) maskToDecal(gen); }
});

function afterGenChange(gen) {
  updateBooleanView();
  renderLayerList();
  selectObject(gen.id);
  pushHistory();
}

function updateGenPanel(entry) {
  const found = boolContext(entry);
  const gen = found && isGenOp(found.boolOp) ? found : null;
  const candidates = [];
  if (gen) {
    const curves = isMaskOp(gen.boolOp);
    sceneObjects.forEach(c => {
      if (c === gen || !c.visible || !isBoolPiece(c, curves) || boolUnit(c) !== c || boolOperandRoot(c)) return;
      if (isDescendantOf(c.id, gen.id) || isDescendantOf(gen.id, c.id)) return;
      candidates.push([c.id, getOutlinerDisplayName(c)]);
    });
  }
  genPanel.update(gen, candidates);
}

// Una figura suelta para meter en un generador (no guarda en el historial).
function makeGenPrim(kind, pos, scale) {
  const primParams = PRIM_SPECS[kind] ? { ...PRIM_SPECS[kind].defaults } : undefined;
  const built = buildObject(kind, undefined, { primParams });
  built.node.position.copy(pos);
  built.node.scale.setScalar(scale || 1);
  scene.add(built.node);
  const id = objIdCounter++;
  built.pickMesh.userData.ownerId = id;
  const entry = { id, kind, mesh: built.node, pickMesh: built.pickMesh, visible: true, parentId: null, sculpted: false, name: null, collapsed: false, primParams };
  sceneObjects.set(id, entry);
  return entry;
}

function makeGenCurve(presetKey, pos, scale) {
  const params = resolveSplineParams(presetKey, {});
  const data = generateSplinePresetData(presetKey, params);
  // Se dibuja de frente (plano XY) para que se vea en la vista normal.
  const flat = data.points.every(p => Math.abs(p.y - data.points[0].y) < 1e-6);
  const points = data.points.map(p => (flat ? new THREE.Vector3(p.x, -p.z, 0) : p.clone()).multiplyScalar(scale || 1));
  const mesh = buildSplineLineObject(buildSplineLineGeometry(points, data.closed, data.sharp), SPLINE_DEFAULT_COLOR);
  mesh.position.copy(pos);
  scene.add(mesh);
  const id = objIdCounter++;
  mesh.userData.ownerId = id;
  const spec = SPLINE_PRESETS[presetKey];
  const entry = { id, kind: 'spline', mesh, pickMesh: mesh, visible: true, parentId: null, sculpted: false,
    name: '➰ ' + spec.label, collapsed: false, splinePoints: points, closed: true, splineSharp: data.sharp };
  sceneObjects.set(id, entry);
  return entry;
}

// Mete las piezas dentro de un generador nuevo.
function wrapInGenerator(roots, op) {
  const first = roots[0];
  const curves = isMaskOp(op);
  first.mesh.updateWorldMatrix(true, false);
  const node = parentNodeOf(first.parentId);
  node.updateWorldMatrix(true, false);
  const local = node.matrixWorld.clone().invert().multiply(first.mesh.matrixWorld);
  const pos = new THREE.Vector3(), quat = new THREE.Quaternion(), scl = new THREE.Vector3();
  local.decompose(pos, quat, scl);
  const inv = new THREE.Matrix4().compose(pos, quat, new THREE.Vector3(1, 1, 1)).invert().multiply(node.matrixWorld.clone().invert());
  const groups = roots.map(root => {
    root.mesh.updateWorldMatrix(true, true);
    return boolLeaves(root, curves).filter(e => !isOffCopy(e.id))
      .map(e => ({ entry: e, matrix: inv.clone().multiply(e.mesh.matrixWorld) }));
  });
  const params = genParams(op);
  const geo = computeGenerator(op, params, genInput(op, groups, params));
  if (!geo) { showToast(curves ? 'Las curvas no dejan nada: hacé que se crucen.' : 'No se pudo armar con esas piezas.', 'info'); return null; }
  const snap = snapshotEntry(boolLeaves(first, curves)[0]); // de ahi salen color y material
  Object.assign(snap, { id: objIdCounter++, kind: 'boolean', boolOp: op, genP: params, parentId: first.parentId, name: null,
    px: pos.x, py: pos.y, pz: pos.z, sx: 1, sy: 1, sz: 1, visible: true, collapsed: false, locked: false, xray: null,
    primParams: null, corners: null, rig: null, isMirrorOf: null, splinePreset: null, splineParams: null, hairGeometry: serializeGeometry(geo) });
  const euler = new THREE.Euler().setFromQuaternion(quat);
  Object.assign(snap, { rx: euler.x, ry: euler.y, rz: euler.z });
  ['sculptPositions', 'sculptIndex', 'sculptUv', 'sculptLoose', 'stickers', 'splinePoints', 'splineSharp', 'splineHandles', 'closed'].forEach(k => delete snap[k]);
  geo.dispose();
  const gen = buildEntryFromSnapshot(snap);
  node.add(gen.mesh);
  sceneObjects.set(gen.id, gen);
  reorderEntry(gen.id, first.id, true);
  let previous = null;
  roots.forEach(root => {
    reparentEntry(root, gen.id);
    if (previous) reorderEntry(root.id, previous.id, false);
    previous = root;
    root.visible = true;
    root.mesh.visible = true;
  });
  gen._boolSig = boolSignature(gen, boolGroups(gen));
  return gen;
}

// Boton del menu Agregar: con piezas elegidas las usa; sin nada, arma un ejemplo.
function addGenerator(kind) {
  ensureObjectModeForInsert();
  const op = kind === 'mask' ? 'mask-subtract' : kind;
  const curves = kind === 'mask';
  const picked = Array.from(new Set(selectionIds().map(id => sceneObjects.get(id)).filter(Boolean).map(boolUnit)));
  let roots = picked.filter(e => isBoolPiece(e, curves) && !boolOperandRoot(e) && !isLocked(e));
  roots = roots.filter(r => !roots.some(o => o !== r && isDescendantOf(r.id, o.id)));
  let demo = false;
  if (picked.length && !roots.length) {
    showToast(curves ? 'Spline Mask trabaja con curvas cerradas: elegí curvas, o nada para ver un ejemplo.'
      : 'Elegí figuras o grupos, o nada para ver un ejemplo.', 'info');
    return;
  }
  if (!roots.length) {
    demo = true;
    const at = nextPlacement();
    const spot = new THREE.Vector3(at.x, 60, at.z);
    if (kind === 'meta') roots = [makeGenPrim('sphere', spot, 1), makeGenPrim('sphere', spot.clone().add(new THREE.Vector3(58, 16, 0)), 0.7)];
    else if (kind === 'atom') roots = [makeGenPrim('platonic', spot, 1.3)];
    else roots = [makeGenCurve('spline-circle', spot, 1), makeGenCurve('spline-star', spot, 0.8)];
  }
  if (kind === 'atom') {
    const made = roots.map(r => wrapInGenerator([r], op)).filter(Boolean); // una estructura por figura
    if (!made.length) return;
    afterGenChange(made[made.length - 1]);
  } else {
    const gen = wrapInGenerator(roots, op);
    if (!gen) return;
    multiSelectedIds.clear();
    afterGenChange(gen);
  }
  showToast(demo ? `Ejemplo de ${genName(op)}. Tocá dos veces para mover lo de adentro.`
    : `${genName(op)} listo. Lo de adentro se sigue pudiendo mover.`, 'success');
}

async function maskToDecal(gen) {
  updateBooleans(true);
  const color = gen.mesh.material && gen.mesh.material.color ? '#' + gen.mesh.material.color.getHexString() : '#4fa8e8';
  const art = maskCanvas(genInput(gen.boolOp, boolGroups(gen)).map(g => g.map(x => x.points)), gen.boolOp, color);
  if (!art) { showToast('No queda nada para hacer calcomanía.', 'info'); return; }
  const blob = await new Promise(resolve => art.canvas.toBlob(resolve, 'image/png'));
  // queda justo delante de la figura, del mismo tamaño
  gen.mesh.updateWorldMatrix(true, false);
  const { u, v, n, w } = art.plane;
  const front = w + genParams(gen.boolOp, gen.genP).depth / 2 + 1;
  const local = new THREE.Vector3().addScaledVector(u, art.center.x).addScaledVector(v, art.center.y).addScaledVector(n, front);
  const basis = new THREE.Matrix4().makeBasis(u, v, n);
  const world = gen.mesh.matrixWorld.clone().multiply(basis.setPosition(local));
  const before = objIdCounter;
  await addDecalWithFile(new File([blob], 'spline-mask.png', { type: 'image/png' }));
  const decal = sceneObjects.get(before);
  if (!decal || decal.kind !== 'decal') return;
  world.decompose(decal.mesh.position, decal.mesh.quaternion, decal.mesh.scale);
  decal.mesh.scale.set(art.width / 100, art.height / 100, 1);
  decal.name = 'Calcomanía de Spline Mask';
  renderLayerList();
  selectObject(decal.id);
  history[historyIndex] = snapshotScene();
}

// El Booleano vivo que se esta trabajando: el elegido, o el que lo contiene.
function boolContext(entry) {
  if (!entry) return null;
  const root = boolOperandRoot(entry);
  if (root) return sceneObjects.get(root.parentId);
  return entry.boolOp ? entry : null;
}

// Geometria de una pieza para calcular: un cubo sin retoques va con 6 caras
// planas, que sale mucho mas rapido y limpio que sus caras subdivididas.
let boolPlainBox = null;
function boolSourceGeometry(e) {
  if (e.kind === 'cube' && !e.sculpted && !e.corners && !e._rig) {
    return boolPlainBox || (boolPlainBox = new THREE.BoxGeometry(66, 66, 66));
  }
  return e.mesh.geometry;
}

function boolStandIn(geometry, matrix) {
  const m = new THREE.Mesh(geometry);
  m.matrixAutoUpdate = false;
  m.matrix.copy(matrix);
  return m;
}

// Las piezas de una cosa de adentro, cada una con su lugar medido dentro del
// Booleano.
function boolPartsOf(bool, root) {
  return boolLeaves(root, isMaskOp(bool.boolOp)).filter(e => !isOffCopy(e.id)).map(e => {
    e.mesh.updateMatrix();
    const matrix = e.mesh.matrix.clone();
    for (let p = sceneObjects.get(e.parentId), guard = 0; p && p !== bool && guard++ < 50; p = sceneObjects.get(p.parentId)) {
      p.mesh.updateMatrix();
      matrix.premultiply(p.mesh.matrix);
    }
    return { entry: e, matrix };
  });
}

const BOOL_HEAVY = 'Una pieza tiene demasiadas caras y no es un sólido cerrado: no se puede cortar sin que se caiga la página.';
function boolCombine(acc, geometry, matrix, op) {
  const identity = new THREE.Matrix4();
  const next = performBooleanCSG(boolStandIn(acc, identity), boolStandIn(geometry, matrix), op);
  acc.dispose();
  return next && next.attributes.position && next.attributes.position.count >= 3 ? next : null;
}

// Junta las piezas de un grupo en una sola forma.
function boolMerge(parts) {
  let acc = boolSourceGeometry(parts[0].entry).clone().applyMatrix4(parts[0].matrix);
  for (let i = 1; i < parts.length && acc; i++) acc = boolCombine(acc, boolSourceGeometry(parts[i].entry), parts[i].matrix, 'union');
  return acc;
}

// Resultado en las medidas propias del Booleano. Recibe una lista por cada
// cosa de adentro. null = no quedo nada.
function computeBoolean(groups, op) {
  const used = groups.filter(g => g.length);
  if (!used.length) return null;
  let acc = boolMerge(used[0]);
  const identity = new THREE.Matrix4();
  for (let i = 1; i < used.length && acc; i++) {
    if (op === 'intersect') { // cruzar con el grupo entero, no pieza por pieza
      const tool = boolMerge(used[i]);
      acc = tool ? boolCombine(acc, tool, identity, op) : null;
      if (tool) tool.dispose();
    } else {
      used[i].forEach(p => { if (acc) acc = boolCombine(acc, boolSourceGeometry(p.entry), p.matrix, op); });
    }
  }
  if (!acc) return null;
  acc.computeBoundingBox();
  acc.computeBoundingSphere();
  return acc;
}

// El ojo de una cosa de adentro apaga su corte.
function boolGroups(bool) {
  return boolOperands(bool).filter(p => p.visible).map(p => boolPartsOf(bool, p));
}

function boolSignature(bool, groups) {
  return bool.boolOp + (bool.genP ? JSON.stringify(bool.genP) : '') + groups.map(parts => '/' + parts.map(p => {
    const g = p.entry.mesh.geometry;
    return `|${p.entry.id}:${g.uuid}:${g.attributes.position.version}:${p.matrix.elements.map(v => v.toFixed(4)).join(',')}`;
  }).join('')).join('');
}

// Rehace los Booleanos cuyas piezas cambiaron. Mientras se arrastra va
// espaciando el calculo segun lo que tarda; "force" lo hace en el acto.
function updateBooleans(force) {
  const bools = Array.from(sceneObjects.values()).filter(e => e.boolOp && generatorOfCopy(e.id) == null);
  if (!bools.length) return;
  const depth = e => { let d = 0; for (let p = e; p && p.parentId != null && d < 50; d++) p = sceneObjects.get(p.parentId); return d; };
  bools.sort((a, b) => depth(b) - depth(a)).forEach(bool => {
    const all = boolOperands(bool);
    if (!all.length) { bool.boolOp = null; return; } // sin piezas queda como figura fija
    const groups = boolGroups(bool);
    const sig = boolSignature(bool, groups);
    if (sig === bool._boolSig) return;
    const now = performance.now();
    if (!force && now < (bool._boolNext || 0)) return;
    const geo = isGenOp(bool.boolOp) ? computeGenerator(bool.boolOp, bool.genP, genInput(bool.boolOp, groups, bool.genP)) : computeBoolean(groups, bool.boolOp);
    bool._boolNext = performance.now() + (performance.now() - now) * 3;
    bool._boolSig = sig;
    if (!geo) {
      if (groups.some(g => g.length)) showToast(booleanTooHeavy ? BOOL_HEAVY : `Con las piezas así no queda nada del ${isGenOp(bool.boolOp) ? genName(bool.boolOp) : 'Booleano'}: se muestra la forma anterior.`, 'info');
      return;
    }
    bool.mesh.geometry.dispose();
    bool.mesh.geometry = geo;
    if (selectedId === bool.id) { updateTransformInputs(); updateHandles(bool.id); }
    refreshDependentCloners(bool.id);
  });
}

// Siluetas de las piezas de adentro, para verlas y tocarlas.
const boolGhosts = new THREE.Group();
scene.add(boolGhosts);
const boolGhostMap = new Map();
// Esconde (capa 1: ni se dibuja ni se toca) lo que esta dentro de un
// Booleano, con los ejes y marcas de sus grupos.
function setBoolLayers(entry, layer, entryNodes) {
  const walk = node => {
    node.layers.set(layer);
    node.children.forEach(c => { if (!entryNodes.has(c)) walk(c); });
  };
  walk(entry.mesh);
}

function updateBooleanView() {
  let entryNodes = null;
  sceneObjects.forEach(e => {
    const root = boolOperandRoot(e);
    const hidden = (!!root && !sceneObjects.get(root.parentId).genOff) || !!(e.boolOp && e.genOff);
    if (hidden !== !!e._operand) {
      e._operand = hidden;
      if (!entryNodes) entryNodes = new Set(Array.from(sceneObjects.values(), o => o.mesh));
      setBoolLayers(e, hidden ? 1 : 0, entryNodes);
    }
  });
  const sel = selectedId != null ? sceneObjects.get(selectedId) : null;
  const bool = boolContext(sel);
  const wanted = new Map();
  if (bool && !bool.genOff && toolMode !== 'sculpt' && bool.visible && !isAncestorHidden(bool)) {
    boolOperands(bool).forEach((root, i) => {
      if (!root.visible) return;
      boolPartsOf(bool, root).forEach(({ entry: p }) => {
        // con el Booleano entero elegido no se resalta ninguna: se ve el hueco
        const chosen = selectedId !== bool.id && (selectedId === p.id || isDescendantOf(p.id, selectedId));
        // La pieza base solo se marca cuando es la elegida: si no, taparia todo.
        const gen = isGenOp(bool.boolOp); // ahi todas las piezas son iguales y se tocan
        if (gen || i > 0 || (chosen && selectedId !== bool.id)) wanted.set(p.id, { p, base: gen || i === 0, chosen });
      });
    });
  }
  boolGhostMap.forEach((ghost, id) => {
    if (wanted.has(id)) return;
    boolGhosts.remove(ghost);
    ghost.material.dispose();
    ghost.children[0].geometry.dispose();
    ghost.children[0].material.dispose();
    boolGhostMap.delete(id);
  });
  wanted.forEach(({ p, base, chosen }, id) => {
    let ghost = boolGhostMap.get(id);
    if (!ghost) {
      ghost = p.kind === 'spline'
        ? new THREE.Line(p.mesh.geometry, new THREE.LineBasicMaterial({ transparent: true, depthTest: false }))
        : new THREE.Mesh(p.mesh.geometry, new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false }));
      ghost.add(new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ transparent: true, depthTest: false })));
      ghost.matrixAutoUpdate = false;
      ghost.renderOrder = 5;
      ghost.userData.ownerId = id;
      boolGhosts.add(ghost);
      boolGhostMap.set(id, ghost);
    }
    const lines = ghost.children[0];
    if (ghost.userData.geo !== p.mesh.geometry.uuid) {
      ghost.userData.geo = p.mesh.geometry.uuid;
      ghost.geometry = p.mesh.geometry; // compartida con la pieza: no se libera aca
      lines.geometry.dispose();
      lines.geometry = ghost.isLine ? new THREE.BufferGeometry() : new THREE.EdgesGeometry(p.mesh.geometry, 30);
    }
    const color = base ? 0x4da3ff : 0xff6b6b;
    ghost.material.color.setHex(color);
    ghost.material.opacity = ghost.isLine ? (chosen ? 1 : 0.7) : chosen ? 0.28 : 0.03; // casi solo el contorno: que se vea el hueco
    lines.material.color.setHex(color);
    lines.material.opacity = chosen ? 1 : 0.6;
    p.mesh.updateWorldMatrix(true, false);
    ghost.matrix.copy(p.mesh.matrixWorld);
    ghost.matrixWorldNeedsUpdate = true;
  });
}

function addBooleanOperand(bool, entry, op) {
  if (!moveEntryTo(entry.id, bool.id, null, false)) return false;
  bool.boolOp = op;
  bool.genOff = false;
  entry.visible = true;
  entry.mesh.visible = true;
  updateBooleans(true);
  return true;
}

// Una pieza que es de un Clonador o Simetria entra con su generador entero.
function boolUnit(entry) {
  if (!entry) return entry;
  const g = generatorOfCopy(entry.id);
  let cur = g != null ? sceneObjects.get(g) : entry;
  while (cur.parentId != null && isGenerator(sceneObjects.get(cur.parentId))) cur = sceneObjects.get(cur.parentId);
  return cur;
}

function applyBooleanOp(entryA, entryB, op) {
  entryA = boolUnit(entryA);
  entryB = boolUnit(entryB);
  if (!isBoolPiece(entryA) || !isBoolPiece(entryB) || entryA.id === entryB.id) {
    showToast('Elegí dos figuras o grupos distintos para aplicar el Booleano.', 'error');
    return false;
  }
  entryA = boolContext(entryA) || entryA;
  if (entryA === entryB || isDescendantOf(entryA.id, entryB.id) || isDescendantOf(entryB.id, entryA.id)) {
    showToast('Esa pieza ya está dentro del Booleano.', 'info');
    return false;
  }
  if (isLocked(entryA) || isLocked(entryB)) {
    showToast('Una pieza está bloqueada: desbloqueala con el candado.', 'info');
    return false;
  }
  if (entryA.boolOp && !isGenOp(entryA.boolOp)) {
    if (!addBooleanOperand(entryA, entryB, op)) return false;
  } else {
    // El Booleano nace donde esta la primera pieza, sin escala propia (asi
    // una tabla estirada no deforma lo que se gire adentro).
    entryA.mesh.updateWorldMatrix(true, false);
    entryB.mesh.updateWorldMatrix(true, false);
    const node = parentNodeOf(entryA.parentId);
    node.updateWorldMatrix(true, false);
    const local = node.matrixWorld.clone().invert().multiply(entryA.mesh.matrixWorld);
    const pos = new THREE.Vector3(), quat = new THREE.Quaternion(), scl = new THREE.Vector3();
    local.decompose(pos, quat, scl);
    const inv = new THREE.Matrix4().compose(pos, quat, new THREE.Vector3(1, 1, 1)).invert().multiply(node.matrixWorld.clone().invert());
    const groups = [entryA, entryB].map(root => {
      root.mesh.updateWorldMatrix(true, true);
      return boolLeaves(root).filter(e => !isOffCopy(e.id))
        .map(e => ({ entry: e, matrix: inv.clone().multiply(e.mesh.matrixWorld) }));
    });
    const geo = computeBoolean(groups, op);
    if (!geo) {
      showToast(booleanTooHeavy ? BOOL_HEAVY : 'El Booleano no generó volumen (revisá que las figuras se superpongan).', 'info');
      return false;
    }
    const snap = snapshotEntry(boolLeaves(entryA)[0]); // de ahi salen color y material
    Object.assign(snap, { id: objIdCounter++, kind: 'boolean', boolOp: op, parentId: entryA.parentId, name: null,
      px: pos.x, py: pos.y, pz: pos.z, sx: 1, sy: 1, sz: 1, visible: true, collapsed: false, locked: false,
      primParams: null, corners: null, rig: null, isMirrorOf: null, hairGeometry: serializeGeometry(geo) });
    const euler = new THREE.Euler().setFromQuaternion(quat);
    Object.assign(snap, { rx: euler.x, ry: euler.y, rz: euler.z });
    delete snap.sculptPositions; delete snap.sculptIndex; delete snap.sculptUv; delete snap.sculptLoose; delete snap.stickers; delete snap.genP;
    geo.dispose();
    const bool = buildEntryFromSnapshot(snap);
    node.add(bool.mesh);
    sceneObjects.set(bool.id, bool);
    reorderEntry(bool.id, entryA.id, true);
    reparentEntry(entryA, bool.id);
    reparentEntry(entryB, bool.id);
    reorderEntry(entryB.id, entryA.id, false);
    entryB.visible = true;
    entryB.mesh.visible = true;
    bool._boolSig = boolSignature(bool, boolGroups(bool));
  }
  const bool = boolContext(entryB) || entryA;
  multiSelectedIds.clear();
  updateBooleanView();
  renderLayerList();
  selectObject(bool.id);
  pushHistory();
  showToast(`Booleano (${BOOL_LABELS[op] || op}). Tocá la silueta roja para mover el corte.`, 'success');
  return true;
}

// Deja las piezas sueltas otra vez y borra el resultado.
function releaseBoolean(bool) {
  const parts = Array.from(sceneObjects.values()).filter(e => e.parentId === bool.id);
  parts.slice().reverse().forEach(p => {
    reparentEntry(p, bool.parentId);
    reorderEntry(p.id, bool.id, false);
  });
  removeSubtree(bool.id);
  updateBooleanView();
  selectMany(parts.map(p => p.id));
  pushHistory();
}

// Se queda la forma tal como esta y se van las piezas de adentro.
function flattenBoolean(bool) {
  updateBooleans(true);
  const parts = boolOperands(bool);
  bool.boolOp = null;
  bool.genOff = false;
  parts.forEach(p => removeSubtree(p.id));
  updateBooleanView();
  renderLayerList();
  selectObject(bool.id);
  pushHistory();
}

function boolBlocksEdit(entry) {
  if (!entry || !(entry.boolOp || isBoolOperand(entry))) return false;
  showToast('Es un Booleano o generador: para esculpir o editar la forma, primero usá "Convertir en pieza".', 'info');
  return true;
}

function applySubdivisionSurface(entry) {
  if (!isSolidBooleanCandidate(entry) || boolBlocksEdit(entry)) return false;
  hideRig(entry); // se suaviza la malla sin doblar y el esqueleto se conserva
  const subGeo = subdivideSurfaceGeometry(entry.mesh.geometry);
  if (!subGeo) {
    if (toolMode !== 'edit') showRig(entry, true);
    showToast('No se pudo subdividir (la malla ya tiene demasiados polígonos).', 'info');
    return false;
  }
  entry.mesh.geometry.dispose();
  entry.mesh.geometry = subGeo;
  entry.kind = 'subdiv';
  entry.sculpted = false;
  entry.primParams = undefined;
  if (toolMode !== 'edit') showRig(entry, true);
  renderLayerList();
  selectObject(entry.id);
  pushHistory();
  showToast('Subdivisión suave (Subdivision Surface) aplicada.', 'success');
  return true;
}

function applyLoftFromEntries(splineEntries) {
  const valid = (splineEntries || []).filter(e => e && e.kind === 'spline' && e.splinePoints && e.splinePoints.length >= 2);
  if (valid.length < 2) {
    showToast('Hacen falta al menos 2 Curvas para crear un Loft.', 'error');
    return null;
  }
  const worldProfiles = valid.map(e => {
    e.mesh.updateMatrixWorld(true);
    if (hasHandles(e)) return splineCurveOf(e, e.mesh.matrixWorld).getSpacedPoints(32);
    return e.splinePoints.map(p => p.clone().applyMatrix4(e.mesh.matrixWorld));
  });
  const closedProf = valid.every(e => !!e.closed);
  const loftGeo = buildLoftGeometry(worldProfiles, closedProf, 32);
  if (!loftGeo) return null;

  const built = buildObject('loft', DEFAULT_COLOR, { geometryData: serializeGeometry(loftGeo) });
  loftGeo.dispose();
  built.node.material.side = THREE.DoubleSide;
  scene.add(built.node);
  const id = objIdCounter++;
  built.pickMesh.userData.ownerId = id;
  sceneObjects.set(id, {
    id, kind: 'loft', mesh: built.node, pickMesh: built.pickMesh,
    visible: true, parentId: null, sculpted: false, name: '⛵ Loft', collapsed: false
  });
  renderLayerList();
  selectObject(id);
  pushHistory();
  showToast('Superficie Loft creada entre las curvas.', 'success');
  return id;
}

function syncTransformGizmo(entry) {
  if (pivotEditMode && entry && entry.id === pivotTargetId) {
    pivotProxy.visible = true;
    transform.setMode('translate');
    if (transform.object !== pivotProxy) transform.attach(pivotProxy);
    return;
  }
  // En modo Curva, Edicion de caras, Huesos, Esculpir o Pelo el gizmo clasico
  // del objeto entero no debe superponerse con los controles propios del modo.
  if (entry && !isLocked(entry) && stickerMoveId !== entry.id &&
      toolMode !== 'sculpt' &&
      toolMode !== 'hair' &&
      toolMode !== 'scale' &&
      toolMode !== 'spline' &&
      toolMode !== 'edit' &&
      toolMode !== 'rig') {
    transform.attach(entry.mesh);
  } else if (toolMode !== 'rig') {
    transform.detach();
  }
}

// --- Ver adentro: opacidad de piezas o grupos, solo en pantalla. No toca el
// material (no cambia el color, el despiece ni lo que se exporta). ---
const xrayRow = document.getElementById('xrayRow');
const xrayInput = document.getElementById('xrayInput');
const xrayVal = document.getElementById('xrayVal');

// Opacidad que le toca a una figura: la suya, la de sus grupos y, si es una
// copia de Simetria/Clonador, la de su original.
function xrayOf(entry) {
  let v = 1;
  for (let cur = entry, guard = 0; cur && guard++ < 50; cur = cur.parentId != null ? sceneObjects.get(cur.parentId) : null) {
    const parent = cur.parentId != null ? sceneObjects.get(cur.parentId) : null;
    const srcId = cur.isMirrorOf != null ? cur.isMirrorOf
      : (parent && parent.clonerChildIds && parent.clonerChildIds.includes(cur.id) ? parent.clonerSourceId : null);
    const src = srcId != null ? sceneObjects.get(srcId) : null;
    v = Math.min(v, cur.xray != null ? cur.xray : 1, src && src.xray != null ? src.xray : 1);
  }
  return v;
}

// El material transparente se pone solo mientras se dibuja el cuadro.
const xraySwapped = [];
function xrayMaterial(mesh, m, i, opacity) {
  const cache = mesh.userData.xrayMats || (mesh.userData.xrayMats = []);
  const g = cache[i] || (cache[i] = new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false }));
  if (g.map !== m.map) { g.map = m.map; g.needsUpdate = true; }
  g.color.copy(m.color);
  if (m.emissive) { g.emissive.copy(m.emissive); g.emissiveIntensity = m.emissiveIntensity; }
  g.roughness = m.roughness;
  g.metalness = m.metalness;
  g.wireframe = m.wireframe;
  g.side = m.side;
  g.opacity = opacity * m.opacity;
  return g;
}
function applyXray() {
  sceneObjects.forEach(entry => {
    const mesh = entry.mesh;
    if (!mesh.isMesh || !mesh.material) return;
    const v = xrayOf(entry);
    if (v >= 1) return;
    const original = mesh.material;
    xraySwapped.push([mesh, original]);
    mesh.material = Array.isArray(original)
      ? original.map((m, i) => xrayMaterial(mesh, m, i, v))
      : xrayMaterial(mesh, original, 0, v);
  });
}
function restoreXray() {
  xraySwapped.forEach(([mesh, material]) => { mesh.material = material; });
  xraySwapped.length = 0;
}

function updateXrayUI(entry) {
  if (!xrayRow) return;
  xrayRow.style.display = isLightKind(entry.kind) || entry.kind === 'spline' ? 'none' : '';
  const pct = Math.round((entry.xray != null ? entry.xray : 1) * 100);
  xrayInput.value = pct;
  xrayVal.textContent = pct;
}
if (xrayInput) {
  xrayInput.addEventListener('input', () => {
    const v = parseInt(xrayInput.value, 10) / 100;
    selectionIds().forEach(id => { sceneObjects.get(id).xray = v < 1 ? v : null; });
    xrayVal.textContent = xrayInput.value;
  });
  xrayInput.addEventListener('change', () => { pushHistory(); });
  document.getElementById('xrayResetBtn').addEventListener('click', () => {
    let changed = false;
    sceneObjects.forEach(e => { if (e.xray != null) { e.xray = null; changed = true; } });
    xrayInput.value = 100;
    xrayVal.textContent = 100;
    if (changed) pushHistory();
  });
}

function selectObject(id) {
  const gen = id != null ? generatorOfCopy(id) : null;
  if (gen != null) id = gen; // una copia no se edita suelta: se elige su Clonador/Simetria
  if (pivotEditMode && id !== pivotTargetId) setPivotEditMode(false, false);
  if (id == null || !multiSelectedIds.has(id)) multiSelectedIds.clear();
  selectedId = id;
  const entry = id != null ? sceneObjects.get(id) : null;
  softbody?.select(entry);
  if (entry) {
    expandAncestorsOf(id);
    syncTransformGizmo(entry);
    propsPanel.style.display = 'flex';
    if (noSelectionMsg) noSelectionMsg.style.display = 'none';

    updateXrayUI(entry);
    // Update Transform & Dimensions
    updateTransformInputs();
    renderPrimParamsSection(entry);

    // Material properties + Explorador Material FX
    if (entry.mesh.material) {
      if (matSection) matSection.style.display = 'block';
      const frontMat = getFrontMaterial(entry);
      // Con una capa encima se muestran los valores de la base
      const layer = entry.layer;
      propsColor.value = layer ? layer.color : '#' + frontMat.color.getHexString();
      propsRoughness.value = layer ? layer.rough : frontMat.roughness != null ? frontMat.roughness : 0.5;
      propsMetalness.value = layer ? layer.metal : frontMat.metalness != null ? frontMat.metalness : 0.05;
      propsOpacity.value = frontMat.opacity != null ? frontMat.opacity : 1.0;
      propsWireframe.checked = !!frontMat.wireframe;
      if (materialTextureInfoRow) materialTextureInfoRow.style.display = entry.textureDataUrl ? 'block' : 'none';
      if (typeof syncMaterialFXUI === 'function') syncMaterialFXUI(entry);
      syncStickerUI(entry);
    } else {
      if (matSection) matSection.style.display = 'none';
    }

    // "Extrusion" de Calcomania -- convertir el plano con la imagen en una
    // figura 3D solida con la silueta exacta del logo (ver
    // applyDecalExtrusion). Solo tiene sentido para kind:'decal'.
    if (propsDecalExtrudeRow) {
      const isDecal = entry.kind === 'decal';
      propsDecalExtrudeRow.style.display = isDecal ? 'block' : 'none';
      if (isDecal) {
        propsDecalExtrusion.value = entry.decalExtrusion || 0;
        const sideMat = getSideMaterial(entry);
        const sideHex = sideMat ? sideMat.color.getHex() : (entry.decalSideColor != null ? entry.decalSideColor : DECAL_SIDE_DEFAULT_COLOR);
        propsDecalSideColor.value = '#' + new THREE.Color(sideHex).getHexString();
        if (propsDecalSideColorRow) propsDecalSideColorRow.style.display = entry.decalExtrusion ? 'block' : 'none';
      }
    }

    // Propiedades de Luz (Puntual/Foco) -- no tienen material (mesh.material
    // no existe, es un Group), asi que viven en su propia seccion aparte.
    if (lightPropsSection) {
      const isLight = isLampKind(entry.kind);
      lightPropsSection.style.display = isLight ? 'block' : 'none';
      if (isLight) {
        const light = entry.mesh.userData.light;
        lightPropsTitle.textContent = KIND_LABEL[entry.kind];
        lightColorInput.value = '#' + (new THREE.Color(entry.lightColor != null ? entry.lightColor : 0xffe9b3)).getHexString();
        lightIntensityInput.value = entry.lightIntensity != null ? entry.lightIntensity : (light ? light.intensity / LIGHT_INTENSITY_SCALE : 60);
        lightIntensityVal.textContent = lightIntensityInput.value;
        lightDistanceInput.value = entry.lightDistance != null ? entry.lightDistance : 0;
        lightDistanceVal.textContent = lightDistanceInput.value;
        lightDecayInput.value = entry.lightDecay != null ? entry.lightDecay : 2;
        lightDecayVal.textContent = lightDecayInput.value;
        lightShadowCheck.checked = !!entry.lightCastShadow;
        const isSpot = entry.kind === 'light-spot';
        lightSpotOnlyRow.style.display = isSpot ? 'block' : 'none';
        if (isSpot) {
          lightAngleInput.value = entry.lightAngle != null ? entry.lightAngle : 35;
          lightAngleVal.textContent = lightAngleInput.value;
          lightPenumbraInput.value = entry.lightPenumbra != null ? entry.lightPenumbra : 0.3;
          lightPenumbraVal.textContent = lightPenumbraInput.value;
        }
      }
    }

    // Symmetry modifier properties
    if (symPropsSection) {
      const isSym = entry.symmetrySourceId != null || (entry.parentId && sceneObjects.get(entry.parentId)?.symmetrySourceId != null);
      symPropsSection.style.display = isSym ? 'block' : 'none';
      if (isSym) {
        const symEntry = entry.symmetrySourceId != null ? entry : sceneObjects.get(entry.parentId);
        const symAxisSelect = document.getElementById('symAxisSelect');
        const symOffsetInput = document.getElementById('symOffsetInput');
        if (symAxisSelect) symAxisSelect.value = symEntry.symAxis || 'x';
        if (symOffsetInput) symOffsetInput.value = symEntry.symOffset || 0;
      }
    }

    // Cloner modifier properties
    if (clonerPropsSection) {
      const isCloner = entry.clonerMode != null || (entry.parentId && sceneObjects.get(entry.parentId)?.clonerMode != null);
      clonerPropsSection.style.display = isCloner ? 'block' : 'none';
      if (isCloner) {
        const clonerEntry = entry.clonerMode != null ? entry : sceneObjects.get(entry.parentId);
        const clonerModeSelect = document.getElementById('clonerModeSelect');
        const clonerCountInput = document.getElementById('clonerCountInput');
        const clonerCountVal = document.getElementById('clonerCountVal');
        const clonerSepX = document.getElementById('clonerSepX');
        const clonerSepY = document.getElementById('clonerSepY');
        const clonerSepZ = document.getElementById('clonerSepZ');
        const clonerRadiusInput = document.getElementById('clonerRadiusInput');
        const clonerRadiusVal = document.getElementById('clonerRadiusVal');
        const clonerRotCheck = document.getElementById('clonerRotCheck');
        const clonerRotAxisSelect = document.getElementById('clonerRotAxisSelect');
        const clonerLinearRow = document.getElementById('clonerLinearRow');
        const clonerCircularRow = document.getElementById('clonerCircularRow');
        const clonerGridRow = document.getElementById('clonerGridRow');
        const clonerSplineRow = document.getElementById('clonerSplineRow');
        const clonerSplineSelect = document.getElementById('clonerSplineSelect');
        const clonerSplineAlignCheck = document.getElementById('clonerSplineAlignCheck');
        const clonerObjectRow = document.getElementById('clonerObjectRow');
        const clonerObjSelect = document.getElementById('clonerObjSelect');
        const clonerObjDistSelect = document.getElementById('clonerObjDistSelect');
        const clonerObjOffsetInput = document.getElementById('clonerObjOffsetInput');
        const clonerObjOffsetVal = document.getElementById('clonerObjOffsetVal');
        const clonerObjAlignCheck = document.getElementById('clonerObjAlignCheck');
        const clonerGridXInput = document.getElementById('clonerGridXInput');
        const clonerGridYInput = document.getElementById('clonerGridYInput');
        const clonerGridZInput = document.getElementById('clonerGridZInput');
        const clonerGridSepXInput = document.getElementById('clonerGridSepXInput');
        const clonerGridSepYInput = document.getElementById('clonerGridSepYInput');
        const clonerGridSepZInput = document.getElementById('clonerGridSepZInput');
        const clonerGridRotInput = document.getElementById('clonerGridRotInput');
        const clonerGridRotVal = document.getElementById('clonerGridRotVal');
        const clonerGridRotAxisSelect = document.getElementById('clonerGridRotAxisSelect');

        const modeNow = clonerEntry.clonerMode || 'linear';
        if (clonerModeSelect) clonerModeSelect.value = modeNow;
        const curCount = clonerEntry.clonerCount != null ? clonerEntry.clonerCount : 3;
        if (clonerCountInput) {
          const baseMax = modeNow === 'object' ? 200 : 64;
          clonerCountInput.max = String(Math.max(baseMax, curCount));
          clonerCountInput.value = curCount;
        }
        if (clonerCountVal) clonerCountVal.textContent = curCount;
        if (clonerSepX) clonerSepX.value = clonerEntry.sepX != null ? clonerEntry.sepX : 80;
        if (clonerSepY) clonerSepY.value = clonerEntry.sepY != null ? clonerEntry.sepY : 0;
        if (clonerSepZ) clonerSepZ.value = clonerEntry.sepZ != null ? clonerEntry.sepZ : 0;
        if (clonerRadiusInput) clonerRadiusInput.value = clonerEntry.radius != null ? clonerEntry.radius : 120;
        if (clonerRadiusVal) clonerRadiusVal.textContent = clonerEntry.radius != null ? clonerEntry.radius : 120;
        if (clonerRotCheck) clonerRotCheck.checked = clonerEntry.rotCopies !== false;
        // Eje de giro de cada copia circular: independiente del eje del
        // circulo (clonerAxis) -- si el diseño es viejo y todavia no tiene
        // este campo guardado, se muestra el mismo eje del circulo (el
        // comportamiento de siempre) en vez de forzar "Y".
        if (clonerRotAxisSelect) clonerRotAxisSelect.value = clonerEntry.clonerRotAxis || clonerEntry.clonerAxis || 'y';
        // Cuadricula: hasta ahora estos 6 campos (filas/cols/pisos y su
        // separacion propia) solo se podian fijar UNA vez, en el modal de
        // creacion -- quedaba anotado en "Pendiente" que no habia forma de
        // tocarlos despues desde Atributos, a diferencia de Lineal/Circular.
        // `updateClonerLive()` ya sabia leer `gridX/gridY/gridZ`/`sepX/sepY/sepZ`
        // (los mismos 3 campos de separacion que usa Lineal) para reconstruir
        // la grilla -- solo faltaba esta UI para poder cambiarlos en vivo.
        if (clonerGridXInput) clonerGridXInput.value = clonerEntry.gridX != null ? clonerEntry.gridX : 3;
        if (clonerGridYInput) clonerGridYInput.value = clonerEntry.gridY != null ? clonerEntry.gridY : 1;
        if (clonerGridZInput) clonerGridZInput.value = clonerEntry.gridZ != null ? clonerEntry.gridZ : 3;
        if (clonerGridSepXInput) clonerGridSepXInput.value = clonerEntry.gridSepX != null ? clonerEntry.gridSepX : (clonerEntry.sepX > 0 ? clonerEntry.sepX : 80);
        if (clonerGridSepYInput) clonerGridSepYInput.value = clonerEntry.gridSepY != null ? clonerEntry.gridSepY : (clonerEntry.sepY > 0 ? clonerEntry.sepY : 80);
        if (clonerGridSepZInput) clonerGridSepZInput.value = clonerEntry.gridSepZ != null ? clonerEntry.gridSepZ : (clonerEntry.sepZ > 0 ? clonerEntry.sepZ : 80);
        if (clonerGridRotInput) clonerGridRotInput.value = clonerEntry.gridRotDeg || 0;
        if (clonerGridRotVal) clonerGridRotVal.textContent = clonerEntry.gridRotDeg || 0;
        if (clonerGridRotAxisSelect) clonerGridRotAxisSelect.value = clonerEntry.gridRotAxis || 'y';

        // Efector Aleatorio: valores actuales del clonador seleccionado.
        const clonerRandomPosInput = document.getElementById('clonerRandomPosInput');
        const clonerRandomPosVal = document.getElementById('clonerRandomPosVal');
        const clonerRandomRotInput = document.getElementById('clonerRandomRotInput');
        const clonerRandomRotVal = document.getElementById('clonerRandomRotVal');
        const clonerRandomScaleInput = document.getElementById('clonerRandomScaleInput');
        const clonerRandomScaleVal = document.getElementById('clonerRandomScaleVal');
        if (clonerRandomPosInput) clonerRandomPosInput.value = clonerEntry.randomPos || 0;
        if (clonerRandomPosVal) clonerRandomPosVal.textContent = clonerEntry.randomPos || 0;
        if (clonerRandomRotInput) clonerRandomRotInput.value = clonerEntry.randomRot || 0;
        if (clonerRandomRotVal) clonerRandomRotVal.textContent = clonerEntry.randomRot || 0;
        if (clonerRandomScaleInput) clonerRandomScaleInput.value = clonerEntry.randomScale || 0;
        if (clonerRandomScaleVal) clonerRandomScaleVal.textContent = clonerEntry.randomScale || 0;

        // Escala Progresiva: checkbox + "Invertir" (solo se ve con el
        // checkbox prendido -- no tiene sentido invertir una rampa que no
        // existe) y la etiqueta del slider de arriba cambia de nombre para
        // dejar claro que, en este modo, ese numero es el RANGO de la rampa
        // (grande<->chico) y no una fuerza de variacion al azar.
        const clonerScaleProgressiveInput = document.getElementById('clonerScaleProgressiveInput');
        const clonerScaleProgressiveInvertInput = document.getElementById('clonerScaleProgressiveInvertInput');
        const clonerScaleInvertLabel = document.getElementById('clonerScaleInvertLabel');
        const clonerScaleLabelText = document.getElementById('clonerScaleLabelText');
        if (clonerScaleProgressiveInput) clonerScaleProgressiveInput.checked = !!clonerEntry.scaleProgressive;
        if (clonerScaleProgressiveInvertInput) clonerScaleProgressiveInvertInput.checked = !!clonerEntry.scaleProgressiveInvert;
        if (clonerScaleInvertLabel) clonerScaleInvertLabel.style.display = clonerEntry.scaleProgressive ? 'flex' : 'none';
        if (clonerScaleLabelText) clonerScaleLabelText.textContent = clonerEntry.scaleProgressive ? 'Rango de Escala (Progresivo)' : 'Escala Aleatoria';

        if (clonerSplineSelect) {
          clonerSplineSelect.innerHTML = '<option value="">Elegir curva...</option>';
          sceneObjects.forEach(cand => {
            if (!cand.splinePoints || cand.splinePoints.length < 2) return;
            const opt = document.createElement('option');
            opt.value = String(cand.id);
            opt.textContent = getOutlinerDisplayName(cand);
            clonerSplineSelect.appendChild(opt);
          });
          clonerSplineSelect.value = clonerEntry.clonerSplineId != null ? String(clonerEntry.clonerSplineId) : '';
        }
        if (clonerSplineAlignCheck) clonerSplineAlignCheck.checked = clonerEntry.clonerSplineAlign !== false;

        if (clonerObjSelect) {
          clonerObjSelect.innerHTML = '<option value="">Elegir objeto destino...</option>';
          const blockedIds = new Set(getSubtreeIds(clonerEntry.id));
          sceneObjects.forEach(cand => {
            if (blockedIds.has(cand.id) || !isSolidBooleanCandidate(cand) || cand.clonerMode) return;
            const opt = document.createElement('option');
            opt.value = String(cand.id);
            opt.textContent = getOutlinerDisplayName(cand);
            clonerObjSelect.appendChild(opt);
          });
          clonerObjSelect.value = clonerEntry.clonerObjId != null ? String(clonerEntry.clonerObjId) : '';
        }
        if (clonerObjDistSelect) clonerObjDistSelect.value = clonerEntry.clonerObjDist || 'vertices';
        if (clonerObjOffsetInput) clonerObjOffsetInput.value = clonerEntry.clonerObjOffset || 0;
        if (clonerObjOffsetVal) clonerObjOffsetVal.textContent = clonerEntry.clonerObjOffset || 0;
        if (clonerObjAlignCheck) clonerObjAlignCheck.checked = clonerEntry.clonerObjAlign !== false;

        if (clonerLinearRow) clonerLinearRow.style.display = modeNow === 'linear' ? 'flex' : 'none';
        if (clonerCircularRow) clonerCircularRow.style.display = modeNow === 'circular' ? 'flex' : 'none';
        if (clonerGridRow) clonerGridRow.style.display = modeNow === 'grid' ? 'flex' : 'none';
        if (clonerSplineRow) clonerSplineRow.style.display = modeNow === 'spline' ? 'flex' : 'none';
        if (clonerObjectRow) clonerObjectRow.style.display = modeNow === 'object' ? 'flex' : 'none';
        renderCornerClonerRow(clonerEntry);
      }
    }

    // Subdivision Surface, Booleano CSG y Loft
    if (subdivApplyBtn) {
      subdivApplyBtn.style.display = isSolidBooleanCandidate(entry) ? 'flex' : 'none';
    }
    if (boolPropsSection) {
      const canBool = isBoolPiece(entry);
      const liveBool = boolContext(entry);
      boolPropsSection.style.display = canBool && !(liveBool && isGenOp(liveBool.boolOp)) ? 'block' : 'none';
      document.getElementById('boolLiveRow').style.display = liveBool ? 'block' : 'none';
      [[boolUnionBtn, 'union'], [boolSubBtn, 'subtract'], [boolIntBtn, 'intersect']].forEach(([b, op]) => {
        if (b) b.style.outline = liveBool && liveBool.boolOp === op ? '2px solid #f5a623' : '';
      });
      if (canBool && boolTargetSelect) {
        const prev = boolTargetSelect.value;
        boolTargetSelect.innerHTML = `<option value="">${liveBool ? 'Agregar otra pieza...' : 'Elegir segundo objeto...'}</option>`;
        sceneObjects.forEach(cand => {
          if (cand.id === entry.id || !cand.visible || !isBoolPiece(cand) || boolUnit(cand) !== cand) return;
          if (isDescendantOf(cand.id, entry.id) || isDescendantOf(entry.id, cand.id)) return;
          if (liveBool && (cand === liveBool || isDescendantOf(cand.id, liveBool.id) || isDescendantOf(liveBool.id, cand.id))) return;
          const opt = document.createElement('option');
          opt.value = String(cand.id);
          opt.textContent = getOutlinerDisplayName(cand);
          boolTargetSelect.appendChild(opt);
        });
        if (prev && Array.from(boolTargetSelect.options).some(o => o.value === prev)) boolTargetSelect.value = prev;
      }
    }
    updateGenPanel(entry);
    if (typeof refreshAimConstraintUI === 'function') refreshAimConstraintUI(entry);
    if (loftPropsRow) {
      const isSpline = entry.kind === 'spline';
      loftPropsRow.style.display = isSpline ? 'block' : 'none';
      if (isSpline && loftTargetSelect) {
        const prev = loftTargetSelect.value;
        loftTargetSelect.innerHTML = '<option value="">Elegir otra curva...</option>';
        sceneObjects.forEach(cand => {
          if (cand.id === entry.id || cand.kind !== 'spline') return;
          const opt = document.createElement('option');
          opt.value = String(cand.id);
          opt.textContent = getOutlinerDisplayName(cand);
          loftTargetSelect.appendChild(opt);
        });
        if (prev && Array.from(loftTargetSelect.options).some(o => o.value === prev)) loftTargetSelect.value = prev;
      }
    }

    // Generador de Revolucion (Lathe): el boton para aplicarlo solo tiene
    // sentido sobre una curva ('spline') todavia sin convertir; una vez
    // aplicado, en su lugar aparece el control en vivo de "Segmentos" --
    // mismo patron que Simetria/Clonador (parametros del generador
    // siempre editables despues en Atributos, no solo al crearlo).
    if (latheApplyBtn) latheApplyBtn.style.display = (entry.kind === 'spline') ? 'flex' : 'none';
    const threadBtn = document.getElementById('threadBtn');
    if (threadBtn) threadBtn.style.display = THREADABLE.includes(entry.kind) ? 'flex' : 'none';
    const latheSegmentsRow = document.getElementById('latheSegmentsRow');
    if (latheSegmentsRow) {
      latheSegmentsRow.style.display = (entry.kind === 'lathe') ? 'block' : 'none';
      if (entry.kind === 'lathe') {
        const latheSegmentsInput = document.getElementById('latheSegmentsInput');
        const latheSegmentsVal = document.getElementById('latheSegmentsVal');
        const segs = entry.latheSegments || 32;
        if (latheSegmentsInput) latheSegmentsInput.value = segs;
        if (latheSegmentsVal) latheSegmentsVal.textContent = segs;
        const latheCapsCheckEl = document.getElementById('latheCapsCheck');
        if (latheCapsCheckEl) latheCapsCheckEl.checked = (entry.latheCaps !== false); // por defecto prendido (igual que Cinema4D)
      }
    }

    // Generador de Tubo: mismo patron que Revolucion -- el boton para
    // aplicarlo aparece sobre una curva sin convertir todavia, y una vez
    // aplicado aparecen los 3 controles en vivo (grosor raiz/punta,
    // segmentos radiales) en su lugar.
    const tubeApplyBtnEl = document.getElementById('tubeApplyBtn');
    if (tubeApplyBtnEl) tubeApplyBtnEl.style.display = (entry.kind === 'spline') ? 'flex' : 'none';
    const tubeParamsRow = document.getElementById('tubeParamsRow');
    if (tubeParamsRow) {
      tubeParamsRow.style.display = (entry.kind === 'tube') ? 'block' : 'none';
      if (entry.kind === 'tube') {
        const tubeRootInput = document.getElementById('tubeRootRadiusInput');
        const tubeRootVal = document.getElementById('tubeRootRadiusVal');
        const tubeTipInput = document.getElementById('tubeTipRadiusInput');
        const tubeTipVal = document.getElementById('tubeTipRadiusVal');
        const tubeSegInput = document.getElementById('tubeRadialSegInput');
        const tubeSegVal = document.getElementById('tubeRadialSegVal');
        const root = entry.tubeRootRadius != null ? entry.tubeRootRadius : TUBE_DEFAULT_ROOT_RADIUS;
        const tip = entry.tubeTipRadius != null ? entry.tubeTipRadius : TUBE_DEFAULT_TIP_RADIUS;
        const segs = entry.tubeRadialSegments || TUBE_DEFAULT_RADIAL_SEGMENTS;
        if (tubeRootInput) tubeRootInput.value = root;
        if (tubeRootVal) tubeRootVal.textContent = root;
        if (tubeTipInput) tubeTipInput.value = tip;
        if (tubeTipVal) tubeTipVal.textContent = tip;
        if (tubeSegInput) tubeSegInput.value = segs;
        if (tubeSegVal) tubeSegVal.textContent = segs;
      }
    }

    // Generador de Extrusión: mismo patron -- boton sobre una curva
    // cerrada sin convertir, y una vez aplicado los controles en vivo de
    // profundidad y bisel en su lugar.
    document.getElementById('wallApplyBtn').style.display = (entry.kind === 'spline') ? 'flex' : 'none';
    document.getElementById('wallParamsRow').style.display = (entry.kind === 'wall') ? 'block' : 'none';
    if (entry.kind === 'wall') syncWallInputs(entry);
    const extrudeApplyBtnEl = document.getElementById('extrudeApplyBtn');
    if (extrudeApplyBtnEl) extrudeApplyBtnEl.style.display = (entry.kind === 'spline') ? 'flex' : 'none';
    const extrudeParamsRow = document.getElementById('extrudeParamsRow');
    if (extrudeParamsRow) {
      extrudeParamsRow.style.display = (entry.kind === 'extrude') ? 'block' : 'none';
      if (entry.kind === 'extrude') {
        const extrudeDepthInput = document.getElementById('extrudeDepthInput');
        const extrudeDepthVal = document.getElementById('extrudeDepthVal');
        const extrudeBevelCheck = document.getElementById('extrudeBevelCheck');
        const extrudeBevelSizeInput = document.getElementById('extrudeBevelSizeInput');
        const extrudeBevelSizeVal = document.getElementById('extrudeBevelSizeVal');
        const depth = entry.extrudeDepth != null ? entry.extrudeDepth : EXTRUDE_DEFAULT_DEPTH;
        const bsize = entry.extrudeBevelSize != null ? entry.extrudeBevelSize : EXTRUDE_DEFAULT_BEVEL_SIZE;
        if (extrudeDepthInput) extrudeDepthInput.value = depth;
        if (extrudeDepthVal) extrudeDepthVal.textContent = depth;
        if (extrudeBevelCheck) extrudeBevelCheck.checked = !!entry.extrudeBevel;
        if (extrudeBevelSizeInput) extrudeBevelSizeInput.value = bsize;
        if (extrudeBevelSizeVal) extrudeBevelSizeVal.textContent = bsize;
      }
    }

    // Texto 3D: contenido, tipografia, tamaño, profundidad y bisel, todo
    // editable en vivo (misma regla de siempre: todo parametro del
    // generador queda disponible despues en Atributos, no solo al crearlo).
    if (textPropsSection) {
      textPropsSection.style.display = (entry.kind === 'text') ? 'block' : 'none';
      if (entry.kind === 'text') {
        const textContentInput = document.getElementById('textContentInput');
        const textFontSelect = document.getElementById('textFontSelect');
        const textSizeInput = document.getElementById('textSizeInput');
        const textSizeVal = document.getElementById('textSizeVal');
        const textDepthInput = document.getElementById('textDepthInput');
        const textDepthVal = document.getElementById('textDepthVal');
        const textBevelCheck = document.getElementById('textBevelCheck');
        const textBevelSizeInput = document.getElementById('textBevelSizeInput');
        const textBevelSizeVal = document.getElementById('textBevelSizeVal');
        if (textContentInput) textContentInput.value = entry.text != null ? entry.text : TEXT_DEFAULT_TEXT;
        if (textFontSelect) textFontSelect.value = entry.fontKey || TEXT_DEFAULT_FONT;
        const size = entry.textSize != null ? entry.textSize : TEXT_DEFAULT_SIZE;
        const depth = entry.textDepth != null ? entry.textDepth : TEXT_DEFAULT_DEPTH;
        const bsize = entry.textBevelSize != null ? entry.textBevelSize : TEXT_DEFAULT_BEVEL_SIZE;
        if (textSizeInput) textSizeInput.value = size;
        if (textSizeVal) textSizeVal.textContent = size;
        if (textDepthInput) textDepthInput.value = depth;
        if (textDepthVal) textDepthVal.textContent = depth;
        if (textBevelCheck) textBevelCheck.checked = !!entry.textBevel;
        if (textBevelSizeInput) textBevelSizeInput.value = bsize;
        if (textBevelSizeVal) textBevelSizeVal.textContent = bsize;

        // "Adaptar a Curva": el desplegable se llena de nuevo cada vez que
        // se selecciona este Texto (la lista de Curvas/Revoluciones/Tubos/
        // Extrusiones de la escena puede haber cambiado) -- se ofrece
        // cualquier figura con puntos editables MENOS este mismo texto.
        const textSplineTargetSelect = document.getElementById('textSplineTargetSelect');
        const textSplineParamsRow = document.getElementById('textSplineParamsRow');
        if (textSplineTargetSelect) {
          textSplineTargetSelect.innerHTML = '<option value="">Ninguno (texto recto)</option>';
          sceneObjects.forEach(cand => {
            if (cand.id === entry.id || !canEditSplinePoints(cand)) return;
            const opt = document.createElement('option');
            opt.value = String(cand.id);
            opt.textContent = cand.name || (KIND_LABEL[cand.kind] || cand.kind) + '_' + cand.id;
            textSplineTargetSelect.appendChild(opt);
          });
          textSplineTargetSelect.value = entry.textSplineTargetId != null ? String(entry.textSplineTargetId) : '';
        }
        const attached = entry.textSplineTargetId != null;
        if (textSplineParamsRow) textSplineParamsRow.style.display = attached ? 'block' : 'none';
        if (attached) {
          const letterCountEl = document.getElementById('textLetterCountInput');
          const letterCountVal = document.getElementById('textLetterCountVal');
          const startPercentEl = document.getElementById('textStartPercentInput');
          const startPercentVal = document.getElementById('textStartPercentVal');
          const coveragePercentEl = document.getElementById('textCoveragePercentInput');
          const coveragePercentVal = document.getElementById('textCoveragePercentVal');
          const alignEl = document.getElementById('textAlignToTangentCheck');
          const flipEl = document.getElementById('textFlipUpCheck');
          const reverseEl = document.getElementById('textReverseDirectionCheck');
          const tiltEl = document.getElementById('textTiltDegInput');
          const tiltVal = document.getElementById('textTiltDegVal');
          const letterCount = entry.textLetterCount != null ? entry.textLetterCount : [...(entry.text || '')].length;
          const startPercent = entry.textStartPercent != null ? entry.textStartPercent : 0;
          const coveragePercent = entry.textCoveragePercent != null ? entry.textCoveragePercent : 100;
          const tiltDeg = entry.textTiltDeg != null ? entry.textTiltDeg : 0;
          if (letterCountEl) letterCountEl.value = letterCount;
          if (letterCountVal) letterCountVal.textContent = letterCount;
          if (startPercentEl) startPercentEl.value = startPercent;
          if (startPercentVal) startPercentVal.textContent = startPercent;
          if (coveragePercentEl) coveragePercentEl.value = coveragePercent;
          if (coveragePercentVal) coveragePercentVal.textContent = coveragePercent;
          if (alignEl) alignEl.checked = entry.textAlignToTangent !== false;
          if (flipEl) flipEl.checked = !!entry.textFlipUp;
          if (reverseEl) reverseEl.checked = !!entry.textReverseDirection;
          if (tiltEl) tiltEl.value = tiltDeg;
          if (tiltVal) tiltVal.textContent = tiltDeg;
        }
      }
    }

    // Si estamos en modo Curva, mostrar/ocultar las bolitas de edicion de
    // puntos segun si lo seleccionado tiene puntos editables -- una Curva
    // sin convertir, o una ya convertida en Revolucion/Tubo/Extrusion (se
    // puede volver a entrar a ajustarla en cualquier momento).
    if (toolMode === 'spline') {
      if (canEditSplinePoints(entry)) startSplinePointEdit(id);
      else stopSplinePointEdit();
    }

  } else {
    transform.detach();
    propsPanel.style.display = 'none';
    if (noSelectionMsg) noSelectionMsg.style.display = 'block';
    if (toolMode === 'spline') stopSplinePointEdit();
  }
  updateHandles(id);
  renderLayerList();
  partFX?.syncUI();
  fur?.refresh();
}

function focusCameraOnSelection() {
  if (selectedId == null) return;
  const box = new THREE.Box3();
  selectionIds().forEach(id => {
    const e = sceneObjects.get(id);
    const b = entryWorldBox(e);
    if (b.isEmpty()) b.expandByPoint(e.mesh.getWorldPosition(new THREE.Vector3()));
    box.union(b);
  });
  const offset = activeCamera.position.clone().sub(orbit.target);
  if (offset.lengthSq() < 1) offset.set(120, 100, 160);
  frameCamera(activeCamera, box, offset.normalize());
}

// Acerca la cámara hasta que la caja llene la pantalla, mirando desde `dir`.
// Se mide contra las 8 esquinas (no una esfera): así un mueble largo y bajo
// no queda chico.
function frameCamera(cam, box, dir) {
  const center = box.getCenter(new THREE.Vector3());
  const aspect = wrap.clientWidth / wrap.clientHeight || 1;
  const right = new THREE.Vector3().crossVectors(cam.up, dir).normalize();
  const up = new THREE.Vector3().crossVectors(dir, right);
  const tanV = Math.tan(THREE.MathUtils.degToRad(perspCam.fov / 2)), tanH = tanV * aspect;
  const p = new THREE.Vector3();
  let halfW = 25, halfH = 25, dist = 120;
  for (let i = 0; i < 8; i++) {
    p.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).sub(center);
    const x = Math.abs(p.dot(right)), y = Math.abs(p.dot(up));
    halfW = Math.max(halfW, x);
    halfH = Math.max(halfH, y);
    dist = Math.max(dist, p.dot(dir) + 1.15 * Math.max(x / tanH, y / tanV));
  }
  if (cam.isOrthographicCamera) {
    dist = box.getSize(p).length() / 2 + 5000; // lejos, para que un mueble alto no salga cortado
    cam.zoom = Math.min(ORTHO_HALF_HEIGHT * aspect / halfW, ORTHO_HALF_HEIGHT / halfH) / 1.15;
    cam.updateProjectionMatrix();
  }
  cam.position.copy(center).addScaledVector(dir, dist);
  cam.lookAt(center);
  if (cam === orbit.object) {
    orbit.target.copy(center);
    orbit.update();
  } else {
    cam.userData.target = center;
  }
}

// Caja de todo lo visible en la escena (vacía si no hay nada).
function sceneBox() {
  const box = new THREE.Box3();
  sceneObjects.forEach(e => { if (e.parentId == null && e.visible && e.kind !== 'camera') box.union(entryWorldBox(e)); });
  return box;
}

// Al abrir un proyecto: todas las cámaras quedan encuadrando el mueble.
function frameScene() {
  const box = sceneBox();
  if (box.isEmpty()) return;
  // orthoCam solo si está en uso: si no, setView la encuadra al elegirla.
  const cams = [perspCam, gridFrontCam, gridLeftCam, gridTopCam];
  if (activeCamera === orthoCam) cams.push(orthoCam);
  cams.forEach(cam => {
    const v = cam === perspCam ? VIEWS.perspective : null;
    const dir = v ? new THREE.Vector3(...v.pos).sub(VIEW_TARGET)
      : cam.position.clone().sub((cam === orbit.object ? orbit.target : cam.userData.target) || VIEW_TARGET);
    frameCamera(cam, box, dir.normalize());
  });
}

const propsRoughnessVal = document.getElementById('propsRoughnessVal');
const propsMetalnessVal = document.getElementById('propsMetalnessVal');
const propsOpacityVal = document.getElementById('propsOpacityVal');
const matPresetSelect = document.getElementById('matPresetSelect');
const matClearcoatInput = document.getElementById('matClearcoatInput');
const matClearcoatVal = document.getElementById('matClearcoatVal');
const matTransmissionInput = document.getElementById('matTransmissionInput');
const matTransmissionVal = document.getElementById('matTransmissionVal');
const matIorRow = document.getElementById('matIorRow');
const matIorInput = document.getElementById('matIorInput');
const matThickInput = document.getElementById('matThickInput');
const matThickVal = document.getElementById('matThickVal');
const matThickRow = document.getElementById('matThickRow');
const matIorVal = document.getElementById('matIorVal');
const matGlowInput = document.getElementById('matGlowInput');
const matGlowVal = document.getElementById('matGlowVal');
const matGlowColorRow = document.getElementById('matGlowColorRow');
const matGlowColorInput = document.getElementById('matGlowColorInput');
const matGradCheck = document.getElementById('matGradCheck');
const matGradRows = document.getElementById('matGradRows');
const matGradAInput = document.getElementById('matGradAInput');
const matGradBInput = document.getElementById('matGradBInput');
const matGradAngInput = document.getElementById('matGradAngInput');
const matGradAngVal = document.getElementById('matGradAngVal');
const matGradAmtInput = document.getElementById('matGradAmtInput');
const matGradAmtVal = document.getElementById('matGradAmtVal');
const matTexLibSelect = document.getElementById('matTexLibSelect');
const matTexLibOpts = document.getElementById('matTexLibOpts');
const matTexInkRow = document.getElementById('matTexInkRow');
const matTexInkInput = document.getElementById('matTexInkInput');
const matTexTilesInput = document.getElementById('matTexTilesInput');
const matTexTilesVal = document.getElementById('matTexTilesVal');
const matTexBumpInput = document.getElementById('matTexBumpInput');
const matTexBumpVal = document.getElementById('matTexBumpVal');

if (matTexLibSelect) {
  matTexLibSelect.innerHTML = '';
  PROCEDURAL_TEXTURES.forEach(([val, label]) => {
    const o = document.createElement('option');
    o.value = val;
    o.textContent = label;
    matTexLibSelect.appendChild(o);
  });
}

function syncMaterialFXUI(entry) {
  if (!entry || !entry.mesh || !entry.mesh.material) return;
  const fm = getFrontMaterial(entry);
  if (propsRoughnessVal) propsRoughnessVal.textContent = (fm.roughness != null ? fm.roughness : 0.5).toFixed(2).replace(/\.?0+$/, '') || '0';
  if (propsMetalnessVal) propsMetalnessVal.textContent = (fm.metalness != null ? fm.metalness : 0.05).toFixed(2).replace(/\.?0+$/, '') || '0';
  if (propsOpacityVal) propsOpacityVal.textContent = (fm.opacity != null ? fm.opacity : 1).toFixed(2).replace(/\.?0+$/, '') || '1';
  if (matPresetSelect) matPresetSelect.value = entry.matPreset || 'custom';
  const cc = Math.round((entry.matClearcoat || 0) * 100);
  if (matClearcoatInput) matClearcoatInput.value = cc;
  if (matClearcoatVal) matClearcoatVal.textContent = cc;
  const tr = Math.round((entry.matTransmission || 0) * 100);
  if (matTransmissionInput) matTransmissionInput.value = tr;
  if (matTransmissionVal) matTransmissionVal.textContent = tr;
  if (matIorRow) matIorRow.style.display = tr > 0 ? 'flex' : 'none';
  const ior = entry.matIor != null ? entry.matIor : 1.5;
  if (matIorInput) matIorInput.value = ior;
  const thick = entry.matThickness != null ? entry.matThickness : 50;
  if (matThickInput) matThickInput.value = thick;
  if (matThickVal) matThickVal.textContent = thick;
  if (matThickRow) matThickRow.style.display = entry.matTransmission > 0 ? 'flex' : 'none';
  if (matIorVal) matIorVal.textContent = ior;
  const gw = Math.round((entry.matGlow || 0) * 100);
  if (matGlowInput) matGlowInput.value = gw;
  if (matGlowVal) matGlowVal.textContent = gw;
  if (matGlowColorRow) matGlowColorRow.style.display = gw > 0 ? 'flex' : 'none';
  if (matGlowColorInput) matGlowColorInput.value = entry.matGlowColor || ('#' + fm.color.getHexString());

  const gradOn = !!entry.gradEnabled;
  if (matGradCheck) matGradCheck.checked = gradOn;
  if (matGradRows) matGradRows.style.display = gradOn ? 'flex' : 'none';
  if (matGradAInput) matGradAInput.value = entry.gradA || '#ff4fd8';
  if (matGradBInput) matGradBInput.value = entry.gradB || '#ffd34f';
  const gAng = entry.gradAng != null ? entry.gradAng : 90;
  if (matGradAngInput) matGradAngInput.value = gAng;
  if (matGradAngVal) matGradAngVal.textContent = gAng;
  const gAmt = Math.round((entry.gradAmt != null ? entry.gradAmt : 1) * 100);
  if (matGradAmtInput) matGradAmtInput.value = gAmt;
  if (matGradAmtVal) matGradAmtVal.textContent = gAmt;

  const tl = entry.texLib || '';
  if (matTexLibSelect) matTexLibSelect.value = tl;
  if (matTexLibOpts) matTexLibOpts.style.display = tl ? 'flex' : 'none';
  if (matTexInkRow) matTexInkRow.style.display = (tl && tl.indexOf('p_') === 0) ? 'flex' : 'none';
  if (matTexInkInput) matTexInkInput.value = entry.texInk || '#281810';
  const tiles = entry.texTiles || 2;
  if (matTexTilesInput) matTexTilesInput.value = tiles;
  if (matTexTilesVal) matTexTilesVal.textContent = tiles;
  const bump = Math.round((entry.texBump != null ? entry.texBump : 0.35) * 100);
  if (matTexBumpInput) matTexBumpInput.value = bump;
  if (matTexBumpVal) matTexBumpVal.textContent = bump;
}

if (matPresetSelect) {
  matPresetSelect.addEventListener('change', () => {
    if (selectedId == null) return;
    const entry = sceneObjects.get(selectedId);
    if (!entry || !entry.mesh.material) return;
    const key = matPresetSelect.value;
    entry.matPreset = key;
    const p = MATERIAL_PRESETS[key];
    if (p && key !== 'custom') {
      const fm = getFrontMaterial(entry);
      if (p.color) { fm.color.set(p.color); propsColor.value = p.color; }
      fm.roughness = p.roughness; propsRoughness.value = p.roughness;
      fm.metalness = p.metalness; propsMetalness.value = p.metalness;
      fm.wireframe = !!p.wireframe; propsWireframe.checked = !!p.wireframe;
      entry.matClearcoat = p.clearcoat || 0;
      entry.matTransmission = p.transmission || 0;
      entry.matIor = p.ior || 1.5;
      entry.matThickness = null;
      entry.matGlow = p.glow || 0;
      entry.matGlowColor = p.glowColor || p.color || ('#' + fm.color.getHexString());
      syncEntryMaterialFX(entry, getFrontMaterial);
      syncMaterialFXUI(entry);
      pushHistory();
    }
  });
}

propsColor.addEventListener('input', () => {
  if (selectedId == null) return;
  setColor(selectedId, propsColor.value);
  const entry = sceneObjects.get(selectedId);
  if (entry) {
    entry.matPreset = 'custom';
    if (entry.texLib) syncEntryMaterialFX(entry, getFrontMaterial);
    if (matPresetSelect) matPresetSelect.value = 'custom';
  }
});
propsColor.addEventListener('change', () => { pushHistory(); });

propsRoughness.addEventListener('input', () => {
  if (selectedId != null) {
    const entry = sceneObjects.get(selectedId);
    if (entry && entry.mesh.material) {
      const v = parseFloat(propsRoughness.value);
      forEachMaterial(entry, m => { m.roughness = v; });
      if (propsRoughnessVal) propsRoughnessVal.textContent = v;
      entry.matPreset = 'custom';
      if (matPresetSelect) matPresetSelect.value = 'custom';
    }
  }
});
propsRoughness.addEventListener('change', () => { pushHistory(); });

propsMetalness.addEventListener('input', () => {
  if (selectedId != null) {
    const entry = sceneObjects.get(selectedId);
    if (entry && entry.mesh.material) {
      const v = parseFloat(propsMetalness.value);
      forEachMaterial(entry, m => { m.metalness = v; });
      if (propsMetalnessVal) propsMetalnessVal.textContent = v;
      entry.matPreset = 'custom';
      if (matPresetSelect) matPresetSelect.value = 'custom';
    }
  }
});
propsMetalness.addEventListener('change', () => { pushHistory(); });

propsOpacity.addEventListener('input', () => {
  if (selectedId != null) {
    const entry = sceneObjects.get(selectedId);
    if (entry && entry.mesh) {
      const val = parseFloat(propsOpacity.value);
      if (propsOpacityVal) propsOpacityVal.textContent = val;
      entry.mesh.traverse(child => {
        if (!child.material) return;
        (Array.isArray(child.material) ? child.material : [child.material]).forEach(mat => {
          mat.opacity = val;
          mat.transparent = !!mat.map || val < 1.0 || (mat.transmission || 0) > 0;
          mat.depthWrite = true;
          mat.needsUpdate = true;
        });
      });
    }
  }
});
propsOpacity.addEventListener('change', () => { pushHistory(); });

propsWireframe.addEventListener('change', () => {
  if (selectedId != null) {
    const entry = sceneObjects.get(selectedId);
    if (entry && entry.mesh.material) {
      forEachMaterial(entry, m => { m.wireframe = propsWireframe.checked; });
      pushHistory();
    }
  }
});

// Clearcoat, Transmission, IOR, Glow, Gradient & Procedural Textures listeners
[
  [matClearcoatInput, (e, v) => { e.matClearcoat = v / 100; if (matClearcoatVal) matClearcoatVal.textContent = v; }],
  [matTransmissionInput, (e, v) => { e.matTransmission = v / 100; if (matTransmissionVal) matTransmissionVal.textContent = v; if (matIorRow) matIorRow.style.display = v > 0 ? 'flex' : 'none'; if (matThickRow) matThickRow.style.display = v > 0 ? 'flex' : 'none'; }],
  [matThickInput, (e, v) => { e.matThickness = v; if (matThickVal) matThickVal.textContent = v; }],
  [matIorInput, (e, v) => { e.matIor = v; if (matIorVal) matIorVal.textContent = v; }],
  [matGlowInput, (e, v) => { e.matGlow = v / 100; if (matGlowVal) matGlowVal.textContent = v; if (matGlowColorRow) matGlowColorRow.style.display = v > 0 ? 'flex' : 'none'; }],
  [matGradAngInput, (e, v) => { e.gradAng = v; if (matGradAngVal) matGradAngVal.textContent = v; }],
  [matGradAmtInput, (e, v) => { e.gradAmt = v / 100; if (matGradAmtVal) matGradAmtVal.textContent = v; }],
  [matTexTilesInput, (e, v) => { e.texTiles = v; if (matTexTilesVal) matTexTilesVal.textContent = v; }],
  [matTexBumpInput, (e, v) => { e.texBump = v / 100; if (matTexBumpVal) matTexBumpVal.textContent = v; }]
].forEach(([inp, setter]) => {
  if (!inp) return;
  inp.addEventListener('input', () => {
    if (selectedId == null) return;
    const entry = sceneObjects.get(selectedId);
    if (!entry || !entry.mesh.material) return;
    setter(entry, parseFloat(inp.value) || 0);
    entry.matPreset = 'custom';
    if (matPresetSelect) matPresetSelect.value = 'custom';
    syncEntryMaterialFX(entry, getFrontMaterial);
  });
  inp.addEventListener('change', () => pushHistory());
});

[
  [matGlowColorInput, 'matGlowColor'],
  [matGradAInput, 'gradA'],
  [matGradBInput, 'gradB'],
  [matTexInkInput, 'texInk']
].forEach(([inp, key]) => {
  if (!inp) return;
  inp.addEventListener('input', () => {
    if (selectedId == null) return;
    const entry = sceneObjects.get(selectedId);
    if (!entry || !entry.mesh.material) return;
    entry[key] = inp.value;
    syncEntryMaterialFX(entry, getFrontMaterial);
  });
  inp.addEventListener('change', () => pushHistory());
});

if (matGradCheck) {
  matGradCheck.addEventListener('change', () => {
    if (selectedId == null) return;
    const entry = sceneObjects.get(selectedId);
    if (!entry || !entry.mesh.material) return;
    entry.gradEnabled = matGradCheck.checked;
    if (matGradRows) matGradRows.style.display = entry.gradEnabled ? 'flex' : 'none';
    syncEntryMaterialFX(entry, getFrontMaterial);
    pushHistory();
  });
}

if (matTexLibSelect) {
  matTexLibSelect.addEventListener('change', () => {
    if (selectedId == null) return;
    const entry = sceneObjects.get(selectedId);
    if (!entry || !entry.mesh.material) return;
    entry.texLib = matTexLibSelect.value || '';
    entry.texMM = 0; // la lista del panel usa "Repeticion", no la escala real
    if (entry.texLib) entry.textureDataUrl = null;
    if (materialTextureInfoRow) materialTextureInfoRow.style.display = entry.textureDataUrl ? 'block' : 'none';
    if (matTexLibOpts) matTexLibOpts.style.display = entry.texLib ? 'flex' : 'none';
    if (matTexInkRow) matTexInkRow.style.display = (entry.texLib && entry.texLib.indexOf('p_') === 0) ? 'flex' : 'none';
    syncEntryMaterialFX(entry, getFrontMaterial);
    pushHistory();
  });
}

// --- Textura de imagen (PNG) sobre el material de la figura seleccionada ---
if (materialTextureInput) {
  materialTextureInput.addEventListener('change', async () => {
    const file = materialTextureInput.files && materialTextureInput.files[0];
    materialTextureInput.value = ''; // permite volver a elegir el MISMO archivo despues
    if (!file || selectedId == null) return;
    const entry = sceneObjects.get(selectedId);
    if (!entry || !entry.mesh.material) return;
    try {
      entry.texMM = 0; // imagen puesta desde el panel: cubre la pieza como antes
      await applyTextureToEntry(entry, file);
      syncEntryMaterialFX(entry, getFrontMaterial);
      propsColor.value = '#ffffff'; // refleja el "sin tinte" que aplica applyTextureToMaterial
      if (materialTextureInfoRow) materialTextureInfoRow.style.display = 'block';
      pushHistory();
    } catch (err) {
      console.error('No se pudo cargar la textura:', err);
      showToast('No se pudo cargar esa imagen como textura. ¿Es un PNG válido?', 'error');
    }
  });
}
if (materialTextureClearBtn) {
  materialTextureClearBtn.addEventListener('click', () => {
    if (selectedId == null) return;
    const entry = sceneObjects.get(selectedId);
    if (!entry) return;
    clearEntryTexture(entry);
    if (materialTextureInfoRow) materialTextureInfoRow.style.display = 'none';
    pushHistory();
  });
}

// --- Extrusion de Calcomania (ver applyDecalExtrusion mas arriba) ---
if (propsDecalExtrusion) {
  propsDecalExtrusion.addEventListener('input', () => {
    if (selectedId == null) return;
    const entry = sceneObjects.get(selectedId);
    if (!entry || entry.kind !== 'decal') return;
    const depth = Math.max(0, parseFloat(propsDecalExtrusion.value) || 0);
    applyDecalExtrusion(entry, depth);
    if (propsDecalSideColorRow) propsDecalSideColorRow.style.display = depth ? 'block' : 'none';
    updateHandles(entry.id);
  });
  propsDecalExtrusion.addEventListener('change', () => { pushHistory(); });
}
if (propsDecalSideColor) {
  propsDecalSideColor.addEventListener('input', () => {
    if (selectedId != null) setDecalSideColor(selectedId, propsDecalSideColor.value);
  });
  propsDecalSideColor.addEventListener('change', () => { pushHistory(); });
}

// --- Propiedades de Luz (Puntual/Foco) en vivo ---
function getSelectedLight() {
  if (selectedId == null) return null;
  const entry = sceneObjects.get(selectedId);
  if (!entry || !isLampKind(entry.kind)) return null;
  return { entry, light: entry.mesh.userData.light };
}

lightColorInput.addEventListener('input', () => {
  const sel = getSelectedLight();
  if (!sel) return;
  const hex = parseInt(lightColorInput.value.replace('#', ''), 16);
  sel.entry.lightColor = hex;
  sel.light.color.set(hex);
  if (sel.entry.mesh.userData.icon) sel.entry.mesh.userData.icon.material.color.set(hex);
});
lightColorInput.addEventListener('change', () => { pushHistory(); });

lightIntensityInput.addEventListener('input', () => {
  const sel = getSelectedLight();
  if (!sel) return;
  const val = parseFloat(lightIntensityInput.value);
  sel.entry.lightIntensity = val; // se guarda el numero "comodo" del slider...
  sel.light.intensity = val * LIGHT_INTENSITY_SCALE; // ...y a la luz real se le pasa ya convertido (ver LIGHT_INTENSITY_SCALE)
  lightIntensityVal.textContent = val;
});
lightIntensityInput.addEventListener('change', () => { pushHistory(); });

lightDistanceInput.addEventListener('input', () => {
  const sel = getSelectedLight();
  if (!sel) return;
  const val = parseFloat(lightDistanceInput.value);
  sel.entry.lightDistance = val;
  sel.light.distance = val;
  lightDistanceVal.textContent = val;
});
lightDistanceInput.addEventListener('change', () => { pushHistory(); });

lightDecayInput.addEventListener('input', () => {
  const sel = getSelectedLight();
  if (!sel) return;
  const val = parseFloat(lightDecayInput.value);
  sel.entry.lightDecay = val;
  sel.light.decay = val;
  lightDecayVal.textContent = val;
});
lightDecayInput.addEventListener('change', () => { pushHistory(); });

lightAngleInput.addEventListener('input', () => {
  const sel = getSelectedLight();
  if (!sel || sel.entry.kind !== 'light-spot') return;
  const val = parseFloat(lightAngleInput.value);
  sel.entry.lightAngle = val;
  sel.light.angle = THREE.MathUtils.degToRad(val);
  lightAngleVal.textContent = val;
});
lightAngleInput.addEventListener('change', () => { pushHistory(); });

lightPenumbraInput.addEventListener('input', () => {
  const sel = getSelectedLight();
  if (!sel || sel.entry.kind !== 'light-spot') return;
  const val = parseFloat(lightPenumbraInput.value);
  sel.entry.lightPenumbra = val;
  sel.light.penumbra = val;
  lightPenumbraVal.textContent = val;
});
lightPenumbraInput.addEventListener('change', () => { pushHistory(); });

lightShadowCheck.addEventListener('change', () => {
  const sel = getSelectedLight();
  if (!sel) return;
  sel.entry.lightCastShadow = lightShadowCheck.checked;
  sel.light.castShadow = lightShadowCheck.checked;
  if (lightShadowCheck.checked) {
    sel.light.shadow.mapSize.width = 512;
    sel.light.shadow.mapSize.height = 512;
    sel.light.shadow.bias = -0.001;
    sel.light.shadow.map?.dispose();
    sel.light.shadow.map = null; // fuerza a three.js a rearmar el mapa de sombra con el tamano de arriba
  }
  pushHistory();
});

alignOriginBtn.addEventListener('click', () => {
  if (selectedId == null) return;
  const entry = sceneObjects.get(selectedId);
  if (!entry || isLocked(entry)) return;
  entry.mesh.position.x = 0;
  entry.mesh.position.z = 0;
  updateTransformInputs();
  updateHandles(selectedId); // los tiradores de Escalar quedan pegados a las caras -- si no se refrescan, se quedan flotando en el lugar viejo
  pushHistory();
});

alignGroundBtn.addEventListener('click', () => {
  if (selectedId == null) return;
  const entry = sceneObjects.get(selectedId);
  if (!entry || isLocked(entry)) return;
  const box = entryWorldBox(entry);
  if (box.isEmpty()) return;
  moveEntryWorld(entry, 0, -box.min.y, 0);
  updateTransformInputs();
  updateHandles(selectedId);
  pushHistory();
});

if (topCenterBtn) {
  topCenterBtn.addEventListener('click', () => {
    if (selectedId == null) { showToast('Elegí una pieza primero.', 'info'); return; }
    alignOriginBtn.click();
  });
}
if (topGroundBtn) {
  topGroundBtn.addEventListener('click', () => {
    if (selectedId == null) { showToast('Elegí una pieza primero.', 'info'); return; }
    alignGroundBtn.click();
  });
}

focusCamBtn.addEventListener('click', focusCameraOnSelection);

// --- Ajuste de Pivote / Eje (Base, Centro, Tope, Izquierda, Derecha, Frente) ---
function setPivot(id, alignX, alignY, alignZ) {
  if (id == null) return;
  const entry = sceneObjects.get(id);
  if (!entry) return;
  if (isLocked(entry)) { showToast('Está bloqueado: desbloquealo con el candado.', 'info'); return; }
  if (entry.symmetrySourceId != null) {
    showToast('El eje de una Simetría es su plano de espejo: usá "Separación Centro".', 'info');
    return;
  }

  if (entry.kind === 'null') {
    // Para Nulo / Grupo / Clonador / Simetría
    const children = Array.from(sceneObjects.values()).filter(e => e.parentId === id);
    if (children.length === 0) return;

    const groupBBox = new THREE.Box3();
    children.forEach(c => groupBBox.union(entryWorldBox(c)));

    const targetW = entry.mesh.getWorldPosition(new THREE.Vector3());
    targetW.x = alignX === 'min' ? groupBBox.min.x : (alignX === 'max' ? groupBBox.max.x : (alignX === 'center' ? (groupBBox.min.x + groupBBox.max.x) / 2 : targetW.x));
    targetW.y = alignY === 'min' ? groupBBox.min.y : (alignY === 'max' ? groupBBox.max.y : (alignY === 'center' ? (groupBBox.min.y + groupBBox.max.y) / 2 : targetW.y));
    targetW.z = alignZ === 'min' ? groupBBox.min.z : (alignZ === 'max' ? groupBBox.max.z : (alignZ === 'center' ? (groupBBox.min.z + groupBBox.max.z) / 2 : targetW.z));

    // Desacoplar temporalmente los hijos conservando su posición en el mundo
    const src = entry.clonerMode != null ? sceneObjects.get(entry.clonerSourceId) : null;
    const before = src ? src.mesh.position.clone() : null;
    children.forEach(c => scene.attach(c.mesh));
    entry.mesh.position.copy(entry.mesh.parent.worldToLocal(targetW));
    entry.mesh.updateWorldMatrix(true, false);
    // Re-acoplar los hijos bajo el nuevo centro del Nulo
    children.forEach(c => {
      entry.mesh.attach(c.mesh);
      c.parentId = id;
    });
    if (src && entry.clonerOriginLocal) {
      const o = entry.clonerOriginLocal, now = src.mesh.position;
      entry.clonerOriginLocal = { x: o.x + now.x - before.x, y: o.y + now.y - before.y, z: o.z + now.z - before.z };
      entry._lastSrcPos = null; // el original no se movio: que las copias no "sigan" este cambio
    }

  } else if (entry.mesh.geometry) {
    const geo = entry.mesh.geometry;
    if (!geo.boundingBox) geo.computeBoundingBox();
    const bb = geo.boundingBox;

    // Punto de pivote objetivo en espacio local
    const targetOffset = new THREE.Vector3(
      alignX === 'min' ? bb.min.x : (alignX === 'max' ? bb.max.x : (alignX === 'center' ? (bb.min.x + bb.max.x) / 2 : 0)),
      alignY === 'min' ? bb.min.y : (alignY === 'max' ? bb.max.y : (alignY === 'center' ? (bb.min.y + bb.max.y) / 2 : 0)),
      alignZ === 'min' ? bb.min.z : (alignZ === 'max' ? bb.max.z : (alignZ === 'center' ? (bb.min.z + bb.max.z) / 2 : 0))
    );

    if (targetOffset.lengthSq() > 0.00001) {
      geo.translate(-targetOffset.x, -targetOffset.y, -targetOffset.z);
      if (geo.attributes.position) geo.attributes.position.needsUpdate = true;
      geo.computeBoundingBox();
      geo.computeBoundingSphere();
      geo.computeVertexNormals();
      entry.sculpted = true; // Guarda los vértices modificados en el snapshot

      // Si es una Curva/Revolucion/Tubo/Extrusion, sus puntos de control
      // (entry.splinePoints) tambien estan en espacio LOCAL -- si no se
      // corren junto con la geometria, quedan desalineados del nuevo
      // origen y la proxima vez que se arrastre/agregue/saque un punto
      // (regenerateEntryFromPoints) el solido se reconstruye desde el
      // origen VIEJO, haciendo que la figura "salte" de lugar.
      if (entry.splinePoints) {
        entry.splinePoints.forEach(p => p.sub(targetOffset));
      }

      // Compensar la posición del objeto para que visualmente permanezca en su lugar exacto
      const deltaWorld = targetOffset.clone().multiply(entry.mesh.scale).applyQuaternion(entry.mesh.quaternion);
      entry.mesh.position.add(deltaWorld);
    }
  }

  syncTransformGizmo(entry);
  updateHandles(selectedId); // cambiar el pivote tambien mueve la figura -- refrescar los tiradores igual que en Centrar/Al suelo
  updateTransformInputs();
  pushHistory();
}

const pivotBaseBtn = document.getElementById('pivotBaseBtn');
const pivotCenterBtn = document.getElementById('pivotCenterBtn');
const pivotFreeBtn = document.getElementById('pivotFreeBtn');
const topAxisModeBtn = document.getElementById('topAxisModeBtn');
const aimTargetSelect = document.getElementById('aimTargetSelect');
const aimPairBtn = document.getElementById('aimPairBtn');
const aimClearBtn = document.getElementById('aimClearBtn');

function movePivotToWorldPoint(id, targetWorldPos) {
  if (id == null || !targetWorldPos) return false;
  const entry = sceneObjects.get(id);
  if (!entry || !entry.mesh) return false;
  if (isLocked(entry)) { showToast('Está bloqueado: desbloquealo con el candado.', 'info'); return false; }
  if (entry.symmetrySourceId != null) {
    showToast('El eje de una Simetría es su plano de espejo.', 'info');
    return false;
  }
  entry.mesh.updateWorldMatrix(true, false);
  const localOffset = entry.mesh.worldToLocal(targetWorldPos.clone());
  if (localOffset.lengthSq() < 1e-8) return false;

  const kids = Array.from(sceneObjects.values()).filter(c => c.parentId === id);
  const src = entry.clonerMode != null ? sceneObjects.get(entry.clonerSourceId) : null;
  const before = src ? src.mesh.position.clone() : null;
  kids.forEach(c => scene.attach(c.mesh));

  if (entry.kind !== 'null' && entry.mesh.geometry) {
    const geo = entry.mesh.geometry;
    geo.translate(-localOffset.x, -localOffset.y, -localOffset.z);
    if (geo.attributes.position) geo.attributes.position.needsUpdate = true;
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    geo.computeVertexNormals();
    entry.sculpted = true;
    if (entry.splinePoints) {
      entry.splinePoints.forEach(p => p.sub(localOffset));
    }
  } else if (entry.kind !== 'null' && entry.mesh.children && entry.mesh.children.length > 0) {
    const kidMeshes = new Set(kids.map(c => c.mesh));
    entry.mesh.children.forEach(ch => {
      if (!kidMeshes.has(ch) && !ch.userData?.isEditorOverlay) {
        ch.position.sub(localOffset);
      }
    });
  }

  const nextLocalPos = entry.mesh.parent
    ? entry.mesh.parent.worldToLocal(targetWorldPos.clone())
    : targetWorldPos.clone();
  entry.mesh.position.copy(nextLocalPos);
  entry.mesh.updateWorldMatrix(true, false);

  kids.forEach(c => {
    entry.mesh.attach(c.mesh);
    c.parentId = id;
  });
  if (src && entry.clonerOriginLocal && before) {
    const o = entry.clonerOriginLocal, now = src.mesh.position;
    entry.clonerOriginLocal = { x: o.x + now.x - before.x, y: o.y + now.y - before.y, z: o.z + now.z - before.z };
    entry._lastSrcPos = null;
  }

  updateHandles(id);
  updateTransformInputs();
  refreshDependentCloners(id);
  pushHistory();
  return true;
}

function setPivotEditMode(on, resync = true) {
  if (on) {
    if (selectedId == null) { showToast('Elegí una pieza primero.', 'info'); return false; }
    const entry = sceneObjects.get(selectedId);
    if (!entry || isLocked(entry)) { showToast('Está bloqueado: desbloquealo con el candado.', 'info'); return false; }
    if (entry.symmetrySourceId != null) {
      showToast('El eje de una Simetría es su plano de espejo.', 'info');
      return false;
    }
    if (!['translate', 'rotate', 'scale'].includes(toolMode)) setMode('translate');
    pivotEditMode = true;
    pivotTargetId = entry.id;
    entry.mesh.updateWorldMatrix(true, false);
    pivotProxy.position.copy(entry.mesh.getWorldPosition(new THREE.Vector3()));
    pivotProxy.quaternion.copy(entry.mesh.getWorldQuaternion(new THREE.Quaternion()));
    pivotProxy.scale.set(1, 1, 1);
    pivotProxy.visible = true;
    transform.setMode('translate');
    transform.attach(pivotProxy);
    if (topAxisModeBtn) topAxisModeBtn.classList.add('active');
    if (pivotFreeBtn) pivotFreeBtn.classList.add('active');
    showToast('Modo Eje activo: arrastrá las flechas al perno/bisagra y soltá. Pulsá L para terminar.', 'info');
    return true;
  }
  pivotEditMode = false;
  pivotTargetId = null;
  pivotProxy.visible = false;
  if (topAxisModeBtn) topAxisModeBtn.classList.remove('active');
  if (pivotFreeBtn) pivotFreeBtn.classList.remove('active');
  if (transform.object === pivotProxy) transform.detach();
  if (resync && selectedId != null) {
    const cur = sceneObjects.get(selectedId);
    if (cur) syncTransformGizmo(cur);
  }
  return false;
}

if (topAxisModeBtn) topAxisModeBtn.addEventListener('click', () => setPivotEditMode(!pivotEditMode));
if (pivotFreeBtn) pivotFreeBtn.addEventListener('click', () => setPivotEditMode(!pivotEditMode));

// --- Restricción en vivo: Apuntar a / Pistón hidráulico (Cilindro ↔ Vástago) ---
const _aimPA = new THREE.Vector3();
const _aimPB = new THREE.Vector3();
const _aimDir = new THREE.Vector3();
const _aimCur = new THREE.Vector3();
const _aimQ = new THREE.Quaternion();
const _aimPQ = new THREE.Quaternion();
const _aimSwing = new THREE.Quaternion();

function setAimConstraint(entry, targetId) {
  if (!entry) return false;
  if (!targetId || targetId === entry.id) {
    entry.aimTargetId = null;
    entry.aimLocalAxis = null;
    return true;
  }
  const target = sceneObjects.get(targetId);
  if (!target || !target.mesh) return false;
  scene.updateMatrixWorld(true);
  const pA = entry.mesh.getWorldPosition(_aimPA);
  const pB = target.mesh.getWorldPosition(_aimPB);
  const dirW = _aimDir.subVectors(pB, pA);
  if (dirW.lengthSq() < 1e-6) {
    showToast('Las dos piezas tienen el eje en el mismo punto: separá sus ejes primero.', 'info');
    return false;
  }
  dirW.normalize();
  const invWorldQ = entry.mesh.getWorldQuaternion(_aimQ).invert();
  const localDir = dirW.clone().applyQuaternion(invWorldQ).normalize();
  entry.aimTargetId = targetId;
  entry.aimLocalAxis = [localDir.x, localDir.y, localDir.z];
  return true;
}

function solveAimConstraints() {
  let any = false;
  for (const e of sceneObjects.values()) {
    if (e.aimTargetId != null && e.aimLocalAxis) { any = true; break; }
  }
  if (!any) return;
  for (let pass = 0; pass < 2; pass++) {
    scene.updateMatrixWorld(true);
    sceneObjects.forEach(e => {
      if (e.aimTargetId == null || !e.aimLocalAxis || !e.mesh) return;
      if (pivotEditMode && e.id === pivotTargetId) return;
      const target = sceneObjects.get(e.aimTargetId);
      if (!target || !target.mesh) return;
      const pA = e.mesh.getWorldPosition(_aimPA);
      const pB = target.mesh.getWorldPosition(_aimPB);
      const dirW = _aimDir.subVectors(pB, pA);
      if (dirW.lengthSq() < 1e-6) return;
      dirW.normalize();
      const curWorldQ = e.mesh.getWorldQuaternion(_aimQ);
      const curAimW = _aimCur.fromArray(e.aimLocalAxis).applyQuaternion(curWorldQ).normalize();
      if (curAimW.dot(dirW) >= 0.999999) return;
      _aimSwing.setFromUnitVectors(curAimW, dirW);
      const nextWorldQ = _aimSwing.multiply(curWorldQ).normalize();
      const parentQ = e.mesh.parent ? e.mesh.parent.getWorldQuaternion(_aimPQ) : _aimPQ.identity();
      e.mesh.quaternion.copy(parentQ.invert().multiply(nextWorldQ).normalize());
      e.mesh.updateMatrixWorld(true);
      if (selectedId === e.id && !transform.dragging) updateTransformInputs();
    });
  }
}

function refreshAimConstraintUI(entry) {
  if (!aimTargetSelect) return;
  aimTargetSelect.innerHTML = '<option value="">Ninguno</option>';
  if (!entry) return;
  sceneObjects.forEach(cand => {
    if (cand.id === entry.id || !cand.mesh) return;
    if (isLightKind(cand.kind) || cand.kind === 'camera' || cand.kind === 'hair') return;
    const opt = document.createElement('option');
    opt.value = String(cand.id);
    opt.textContent = getOutlinerDisplayName(cand);
    aimTargetSelect.appendChild(opt);
  });
  aimTargetSelect.value = entry.aimTargetId != null ? String(entry.aimTargetId) : '';
}

if (aimTargetSelect) {
  aimTargetSelect.addEventListener('change', () => {
    if (selectedId == null) return;
    const entry = sceneObjects.get(selectedId);
    if (!entry) return;
    const tid = aimTargetSelect.value ? parseInt(aimTargetSelect.value, 10) : null;
    if (setAimConstraint(entry, tid)) {
      solveAimConstraints();
      pushHistory();
      if (tid) showToast(`🎯 "${getOutlinerDisplayName(entry)}" ahora apunta a "${getOutlinerDisplayName(sceneObjects.get(tid))}".`, 'success');
    } else {
      refreshAimConstraintUI(entry);
    }
  });
}
if (aimPairBtn) {
  aimPairBtn.addEventListener('click', () => {
    if (selectedId == null) { showToast('Elegí una pieza primero.', 'info'); return; }
    const entry = sceneObjects.get(selectedId);
    const tid = aimTargetSelect && aimTargetSelect.value ? parseInt(aimTargetSelect.value, 10) : null;
    if (!entry || !tid) { showToast('Elegí primero la segunda pieza del pistón en el desplegable.', 'info'); return; }
    const target = sceneObjects.get(tid);
    if (!target) return;
    const ok1 = setAimConstraint(entry, tid);
    const ok2 = ok1 && setAimConstraint(target, entry.id);
    if (ok1 && ok2) {
      solveAimConstraints();
      refreshAimConstraintUI(entry);
      pushHistory();
      showToast('🔗 Pistón conectado (ida y vuelta): al mover o girar el brazo, ambos tubos se deslizan juntos.', 'success');
    }
  });
}
if (aimClearBtn) {
  aimClearBtn.addEventListener('click', () => {
    if (selectedId == null) return;
    const entry = sceneObjects.get(selectedId);
    if (!entry) return;
    const prevTid = entry.aimTargetId;
    setAimConstraint(entry, null);
    if (prevTid != null) {
      const other = sceneObjects.get(prevTid);
      if (other && other.aimTargetId === entry.id) setAimConstraint(other, null);
    }
    refreshAimConstraintUI(entry);
    pushHistory();
    showToast('Restricción de apuntado quitada.', 'info');
  });
}
const pivotTopBtn = document.getElementById('pivotTopBtn');
const pivotLeftBtn = document.getElementById('pivotLeftBtn');
const pivotRightBtn = document.getElementById('pivotRightBtn');
const pivotFrontBtn = document.getElementById('pivotFrontBtn');

if (pivotBaseBtn) pivotBaseBtn.addEventListener('click', () => setPivot(selectedId, null, 'min', null));
if (pivotCenterBtn) pivotCenterBtn.addEventListener('click', () => setPivot(selectedId, 'center', 'center', 'center'));
if (pivotTopBtn) pivotTopBtn.addEventListener('click', () => setPivot(selectedId, null, 'max', null));
if (pivotLeftBtn) pivotLeftBtn.addEventListener('click', () => setPivot(selectedId, 'min', null, null));
if (pivotRightBtn) pivotRightBtn.addEventListener('click', () => setPivot(selectedId, 'max', null, null));
if (pivotFrontBtn) pivotFrontBtn.addEventListener('click', () => setPivot(selectedId, null, null, 'max'));

// // =====================================================================
// 3D REAL-TIME DIMENSION & DISTANCE HUD + INTERACTIVE TIRADORES (HANDLES)
// =====================================================================
const dimensionHud = document.getElementById('dimensionHud');

// Línea punteada 3D para medir distancias y holguras
const dashedLinePositions = new Float32Array(6);
const dashedLineGeo = new THREE.BufferGeometry();
dashedLineGeo.setAttribute('position', new THREE.BufferAttribute(dashedLinePositions, 3));
const dashedLineMat = new THREE.LineDashedMaterial({
  color: 0x00e5ff,
  dashSize: 6,
  gapSize: 4,
  depthTest: false,
  transparent: true,
  opacity: 0.95
});
const dashedGuideLine = new THREE.Line(dashedLineGeo, dashedLineMat);
dashedGuideLine.visible = false;
dashedGuideLine.renderOrder = 999;
scene.add(dashedGuideLine);

function setDashedLine(p1, p2) {
  dashedLinePositions[0] = p1.x;
  dashedLinePositions[1] = p1.y;
  dashedLinePositions[2] = p1.z;
  dashedLinePositions[3] = p2.x;
  dashedLinePositions[4] = p2.y;
  dashedLinePositions[5] = p2.z;
  dashedLineGeo.attributes.position.needsUpdate = true;
  dashedGuideLine.computeLineDistances();
  dashedGuideLine.visible = true;
}

function hideDashedLine() {
  if (dashedGuideLine) dashedGuideLine.visible = false;
}

// Proyección de 3D a coordenadas 2D del Canvas
function project3DToScreen(worldPos) {
  if (!worldPos) return { x: -9999, y: -9999, visible: false };
  const p = worldPos.clone().project(activeCamera);
  const full = wrap.getBoundingClientRect();
  const rect = fourViewMode ? quadrantRectDOM(activeQuadrant) : full; // en 4 vistas, el cuadrante en uso
  const x = rect.left - full.left + (p.x * 0.5 + 0.5) * rect.width;
  const y = rect.top - full.top + (-(p.y * 0.5) + 0.5) * rect.height;
  return { x, y, visible: p.z < 1 };
}

let activeHudBadges = [];

function clearDimensionHUD() {
  if (dimensionHud) dimensionHud.innerHTML = '';
  activeHudBadges = [];
  hideDashedLine();
  hideSnapGuides();
  centerLines.clear();
}

function showHudBadge(id, text, worldPos, type = 'size', isTope = false) {
  if (!dimensionHud) return;
  let badge = document.getElementById(`hud_badge_${id}`);
  if (!badge) {
    badge = document.createElement('div');
    badge.id = `hud_badge_${id}`;
    badge.className = `hud-badge hud-badge-${type}`;
    dimensionHud.appendChild(badge);
  }
  badge.className = `hud-badge hud-badge-${type}` + (isTope ? ' tope' : '') + (type === 'size' ? ' active-orange' : '');
  badge.innerHTML = text;
  delete badge.dataset.off;
  badge.dataset.worldX = worldPos.x;
  badge.dataset.worldY = worldPos.y;
  badge.dataset.worldZ = worldPos.z;

  const screen = project3DToScreen(worldPos);
  if (screen.visible) {
    badge.style.display = 'flex';
    badge.style.left = `${screen.x}px`;
    badge.style.top = `${screen.y}px`;
  } else {
    badge.style.display = 'none';
  }

  if (!activeHudBadges.includes(badge)) activeHudBadges.push(badge);
}

function updateHUDPositions() {
  if (activeHudBadges.length === 0) return;
  activeHudBadges.forEach(badge => {
    if (badge.dataset.off) return;
    const wx = parseFloat(badge.dataset.worldX);
    const wy = parseFloat(badge.dataset.worldY);
    const wz = parseFloat(badge.dataset.worldZ);
    if (!isNaN(wx)) {
      const screen = project3DToScreen(new THREE.Vector3(wx, wy, wz));
      if (screen.visible) {
        badge.style.display = 'flex';
        badge.style.left = `${screen.x}px`;
        badge.style.top = `${screen.y}px`;
      } else {
        badge.style.display = 'none';
      }
    }
  });
}

// --- Guías Visuales de Contacto Magnético (Imán Celeste #00e5ff) ---
const snapGuideGeo = new THREE.BoxGeometry(1, 1, 1);
const snapGuideMat = new THREE.MeshBasicMaterial({
  color: 0x00e5ff,
  wireframe: true,
  transparent: true,
  opacity: 0.95,
  depthTest: false
});
const snapGuideMesh = new THREE.Mesh(snapGuideGeo, snapGuideMat);
snapGuideMesh.visible = false;
snapGuideMesh.renderOrder = 999;
scene.add(snapGuideMesh);

const snapPlaneGeo = new THREE.PlaneGeometry(1, 1);
const snapPlaneMat = new THREE.MeshBasicMaterial({
  color: 0x00e5ff,
  transparent: true,
  opacity: 0.45,
  side: THREE.DoubleSide,
  depthTest: false
});
const snapPlaneMesh = new THREE.Mesh(snapPlaneGeo, snapPlaneMat);
snapPlaneMesh.visible = false;
snapPlaneMesh.renderOrder = 998;
scene.add(snapPlaneMesh);

function showSnapGuide(contactBox) {
  const center = new THREE.Vector3();
  const size = new THREE.Vector3();
  contactBox.getCenter(center);
  contactBox.getSize(size);

  snapGuideMesh.position.copy(center);
  snapGuideMesh.scale.set(Math.max(1, size.x), Math.max(1, size.y), Math.max(1, size.z));
  snapGuideMesh.visible = true;

  // La placa se acuesta sobre la cara: el lado más fino de la caja es su normal
  const thin = size.y <= size.x && size.y <= size.z ? 'y' : size.x <= size.z ? 'x' : 'z';
  snapPlaneMesh.position.copy(center);
  snapPlaneMesh.rotation.set(thin === 'y' ? Math.PI / 2 : 0, thin === 'x' ? Math.PI / 2 : 0, 0);
  snapPlaneMesh.scale.set(Math.max(1, thin === 'x' ? size.z : size.x), Math.max(1, thin === 'y' ? size.z : size.y), 1);
  snapPlaneMesh.visible = true;
}

function hideSnapGuides() {
  if (snapGuideMesh) snapGuideMesh.visible = false;
  if (snapPlaneMesh) snapPlaneMesh.visible = false;
}

// =====================================================================
// INTERACTIVE FACE/EDGE HANDLES (TIRADORES 3D DIRECTOS)
// =====================================================================
const handleGroup = new THREE.Group();
handleGroup.renderOrder = 997;
scene.add(handleGroup);

const handleDefinitions = [
  { id: 'handle_right',  axis: 'x', dir: 1,  name: 'Der',   color: 0xeb5757 },
  { id: 'handle_left',   axis: 'x', dir: -1, name: 'Izq',   color: 0xeb5757 },
  { id: 'handle_top',    axis: 'y', dir: 1,  name: 'Arriba',color: 0x27ae60 },
  { id: 'handle_bottom', axis: 'y', dir: -1, name: 'Abajo', color: 0x27ae60 },
  { id: 'handle_front',  axis: 'z', dir: 1,  name: 'Frente',color: 0x2d9cdb },
  { id: 'handle_back',   axis: 'z', dir: -1, name: 'Atrás', color: 0x2d9cdb }
];

const handleMeshes = [];
const handleGeo = new THREE.BoxGeometry(6, 6, 6);

handleDefinitions.forEach(def => {
  const mat = new THREE.MeshBasicMaterial({
    color: def.color,
    depthTest: false,
    transparent: true,
    opacity: 0.95
  });
  const mesh = new THREE.Mesh(handleGeo, mat);
  mesh.userData = { isHandle: true, def };
  
  const wireGeo = new THREE.EdgesGeometry(handleGeo);
  const wireMat = new THREE.LineBasicMaterial({ color: 0xffffff, depthTest: false });
  const wire = new THREE.LineSegments(wireGeo, wireMat);
  mesh.renderOrder = 1000; // siempre por encima del piso y de las figuras
  wire.renderOrder = 1001;
  mesh.add(wire);

  handleGroup.add(mesh);
  handleMeshes.push(mesh);
});

function updateHandles(id) {
  if (id == null) {
    handleGroup.visible = false;
    return;
  }
  // Tiradores SOLO en modo Escalar
  if (toolMode !== 'scale' || stickerMoveId != null) {
    handleGroup.visible = false;
    return;
  }
  const entry = sceneObjects.get(id);
  if (!entry || entry.kind === 'null' || !entry.mesh.geometry || isLocked(entry)) {
    handleGroup.visible = false;
    return;
  }

  const geo = entry.mesh.geometry;
  if (!geo.boundingBox) geo.computeBoundingBox();
  const bb = geo.boundingBox;

  const lCenter = new THREE.Vector3(
    (bb.min.x + bb.max.x) / 2,
    (bb.min.y + bb.max.y) / 2,
    (bb.min.z + bb.max.z) / 2
  );

  entry.mesh.updateMatrixWorld(true);

  handleMeshes.forEach(mesh => {
    const def = mesh.userData.def;
    const lPos = lCenter.clone();
    if (def.axis === 'x') lPos.x = (def.dir === 1 ? bb.max.x : bb.min.x);
    else if (def.axis === 'y') lPos.y = (def.dir === 1 ? bb.max.y : bb.min.y);
    else if (def.axis === 'z') lPos.z = (def.dir === 1 ? bb.max.z : bb.min.z);

    const wPos = lPos.clone().applyMatrix4(entry.mesh.matrixWorld);
    entry.mesh.getWorldQuaternion(mesh.quaternion);
    mesh.userData.face = wPos;
    mesh.userData.out = new THREE.Vector3();
    mesh.userData.out[def.axis] = def.dir;
    mesh.userData.out.applyQuaternion(mesh.quaternion);
  });

  handleGroup.visible = true;
  layoutHandles();
}

// Los tiradores miden siempre lo mismo EN PANTALLA y van un poco separados
// de la cara. Antes eran cubos de 6 mm: en un mueble grande no se podian
// agarrar, y en una tabla fina los de arriba y abajo quedaban encimados.
const COARSE_POINTER = window.matchMedia('(any-pointer: coarse)').matches;
function layoutHandles() {
  if (!handleGroup.visible) return;
  const size = COARSE_POINTER ? 20 : 13;
  const h = (fourViewMode ? quadrantRectDOM(activeQuadrant).height : wrap.clientHeight) || 1;
  handleMeshes.forEach(mesh => {
    const { face, out } = mesh.userData;
    if (!face) return;
    const mmPerPx = activeCamera.isPerspectiveCamera
      ? 2 * activeCamera.position.distanceTo(face) * Math.tan(THREE.MathUtils.degToRad(activeCamera.fov / 2)) / (activeCamera.zoom * h)
      : (activeCamera.top - activeCamera.bottom) / (activeCamera.zoom * h);
    mesh.scale.setScalar(size * mmPerPx / 6);
    mesh.position.copy(face).addScaledVector(out, size * 1.1 * mmPerPx);
  });
}

// Estado de Arrastre de Tiradores
let isDraggingHandle = false;
const dragStartBox = new THREE.Box3(); // la pieza antes de estirarla
let handlePointerId = null;
let handleMoved = false;
let activeDragHandle = null;
let dragStartPointer = { clientX: 0, clientY: 0 };
let dragStartPos = new THREE.Vector3();
let dragStartScale = new THREE.Vector3();
let dragStartSize = 100;
let dragBaseDimensions = { w: 100, h: 100, d: 100 };
let dragScreenDir = new THREE.Vector2();
let dragMmPerPixel = 1;
// Cara OPUESTA a la que se esta arrastrando (ver comentario en
// startHandleDrag): es la que se mantiene fija en su lugar mientras se
// redimensiona, sin importar donde este puesto el pivot en ese momento.
let dragAnchorLocal = 0;
const dragAxisLocal = new THREE.Vector3(); // eje que se estira, en el espacio del padre
let dragWorldAxis = null; // eje del mundo al que apunta el tirador (null si la pieza esta en diagonal)
let dragWorldSign = 1;
const dragDir = new THREE.Vector3(); // hacia dónde crece, en el mundo (sirve inclinada)
let dragParentScale = 1;

function startHandleDrag(handleMesh, clientX, clientY) {
  if (selectedId == null) return;
  const entry = sceneObjects.get(selectedId);
  if (!entry || !entry.mesh.geometry) return;

  isDraggingHandle = true;
  dragStartBox.copy(entryWorldBox(entry));
  activeDragHandle = handleMesh.userData.def;
  orbit.enabled = false;
  transform.detach();

  // Ocultar los otros tiradores durante el arrastre para no saturar la vista
  handleMeshes.forEach(m => {
    m.visible = (m === handleMesh);
  });

  dragStartPointer = { clientX, clientY };
  dragStartPos.copy(entry.mesh.position);
  dragStartScale.copy(entry.mesh.scale);

  const bb = entry.mesh.geometry.boundingBox || new THREE.Box3().setFromBufferAttribute(entry.mesh.geometry.attributes.position);
  dragBaseDimensions = {
    w: Math.max(0.1, bb.max.x - bb.min.x),
    h: Math.max(0.1, bb.max.y - bb.min.y),
    d: Math.max(0.1, bb.max.z - bb.min.z)
  };

  const axis = activeDragHandle.axis;
  const baseSize = axis === 'x' ? dragBaseDimensions.w : (axis === 'y' ? dragBaseDimensions.h : dragBaseDimensions.d);
  dragStartSize = baseSize * Math.abs(dragStartScale[axis]);

  // Cada bolita tiene que redimensionar HACIA SU LADO, dejando fija la cara
  // OPUESTA -- sin importar donde este puesto el pivot actual (Base/Centro/
  // Izq/Der/etc. en "Mover Eje/Pivote"). Antes se dejaba fijo el PIVOT en
  // vez de la cara opuesta: con pivot Centro eso hacia que arrastrar
  // cualquier bolita estirara la figura de los DOS lados a la vez (ya que
  // ambas caras estan a la misma distancia del centro); con el pivot en un
  // costado, la bolita de ESE costado no hacia nada notorio (esa cara
  // coincide con el pivot, que nunca se mueve) y la bolita del otro
  // extremo estiraba raro. Fijar la cara opuesta a la que se arrastra
  // (en vez de fijar el pivot) es lo que se espera de un tirador de
  // redimensionar en cualquier programa de diseño, y funciona igual sin
  // importar el pivot elegido.
  const dir = activeDragHandle.dir;
  dragAnchorLocal = (dir === 1) ? bb.min[axis] : bb.max[axis];
  dragAxisLocal.set(axis === 'x' ? 1 : 0, axis === 'y' ? 1 : 0, axis === 'z' ? 1 : 0).applyQuaternion(entry.mesh.quaternion);

  // Vector unitario 3D del tirador en coordenadas del mundo
  const handleDirWorld = new THREE.Vector3();
  if (axis === 'x') handleDirWorld.set(activeDragHandle.dir, 0, 0);
  else if (axis === 'y') handleDirWorld.set(0, activeDragHandle.dir, 0);
  else handleDirWorld.set(0, 0, activeDragHandle.dir);
  handleDirWorld.applyQuaternion(entry.mesh.getWorldQuaternion(new THREE.Quaternion())).normalize();
  dragDir.copy(handleDirWorld);
  dragWorldAxis = ['x', 'y', 'z'].find(a => Math.abs(handleDirWorld[a]) > 0.9999) || null;
  dragWorldSign = dragWorldAxis ? Math.sign(handleDirWorld[dragWorldAxis]) : 1;
  dragParentScale = entry.mesh.getWorldScale(new THREE.Vector3())[axis] / Math.max(1e-6, Math.abs(dragStartScale[axis]));

  // Proyectar este vector a la pantalla para mapear el movimiento del cursor 1:1 en mm
  const p0 = project3DToScreen(handleMesh.position);
  const p1 = project3DToScreen(handleMesh.position.clone().add(handleDirWorld.clone().multiplyScalar(50)));
  const screenVec = new THREE.Vector2(p1.x - p0.x, p1.y - p0.y);
  const screenLen = screenVec.length();
  if (screenLen > 0.001) {
    dragScreenDir.copy(screenVec).normalize();
    dragMmPerPixel = 50 / screenLen;
  } else {
    dragScreenDir.set(1, 0);
    dragMmPerPixel = 1;
  }
}

function onHandleDrag(clientX, clientY) {
  if (!isDraggingHandle || !activeDragHandle || selectedId == null) return;
  const entry = sceneObjects.get(selectedId);
  if (!entry) return;

  const def = activeDragHandle;
  const axis = def.axis;
  const dir  = def.dir;

  // Delta del mouse proyectado sobre la dirección del eje en pantalla
  const mouseDelta = new THREE.Vector2(
    clientX - dragStartPointer.clientX,
    clientY - dragStartPointer.clientY
  );
  const deltaPixels = mouseDelta.dot(dragScreenDir);
  let deltaMM = deltaPixels * dragMmPerPixel / dragParentScale;

  // Nuevo tamaño crudo
  let newSize = Math.max(1, dragStartSize + deltaMM);
  if (snapEnabled) {
    newSize = Math.max(snapGridStep, Math.round(newSize / snapGridStep) * snapGridStep);
  }

  const baseSize = axis === 'x' ? dragBaseDimensions.w
                 : axis === 'y' ? dragBaseDimensions.h
                 : dragBaseDimensions.d;

  // La cara OPUESTA a la que se arrastra queda fija, este donde este el
  // pivote y aunque la pieza este girada (se corre sobre su propio eje).
  const applySize = (size) => {
    newSize = size;
    const newScale = size / baseSize;
    entry.mesh.scale[axis] = newScale;
    entry.mesh.position.copy(dragStartPos)
      .addScaledVector(dragAxisLocal, dragAnchorLocal * (dragStartScale[axis] - newScale));
    entry.mesh.updateMatrixWorld(true);
  };
  applySize(newSize);

  // Borde activo en el mundo (para HUD y snap): solo tiene sentido si el
  // tirador apunta derecho a un eje del mundo.
  const wa = dragWorldAxis;
  const edgeOf = (box) => dragWorldSign === 1 ? box.max[wa] : box.min[wa];
  const currentEdgePos = wa ? edgeOf(entryWorldBox(entry)) : 0;

  // ── Snap a borde vecino y suelo (siempre usa radio magnético real >= 16 mm con Imán ON) ──
  const stretched = entryWorldBox(entry);
  const snapDist = snapEnabled ? magnetReach(stretched.getCenter(new THREE.Vector3())) : 6;
  let nearestTargetEdge = null;
  let minRemDist = Infinity;
  let bestScore = Infinity;
  let targetGuide = null; // lo que se pinta cuando queda pegado
  let stopped = false;    // hay madera en el camino: el estirado se para ahí
  const hold = snapEnabled ? magnetHold(stretched.getCenter(new THREE.Vector3())) : 0;
  const u = dragDir;
  const AXES3 = ['x', 'y', 'z'];
  const grown = (newSize - dragStartSize) * dragParentScale;
  // Las 4 esquinas de la cara que se estira. En una pieza inclinada no llegan
  // todas juntas: manda la que toca primero.
  const lb = entry.mesh.geometry.boundingBox;
  const side = dir === 1 ? lb.max[axis] : lb.min[axis];
  const [o1, o2] = AXES3.filter(k => k !== axis);
  const corners = [[lb.min[o1], lb.min[o2]], [lb.min[o1], lb.max[o2]], [lb.max[o1], lb.min[o2]], [lb.max[o1], lb.max[o2]]].map(([v1, v2]) => {
    const c = new THREE.Vector3();
    c[axis] = side; c[o1] = v1; c[o2] = v2;
    return c.applyMatrix4(entry.mesh.matrixWorld);
  });
  // "t": cuánto falta (mm, negativo si ya pasó) para llegar al plano
  const reachPlane = (a, at) => {
    if (Math.abs(u[a]) < 0.1) return null; // casi paralela: nunca llega
    const ts = corners.map(c => (at - c[a]) / u[a]);
    const hit = new THREE.Box3().setFromPoints(corners.map((c, i) => c.clone().addScaledVector(u, ts[i])));
    return { t: Math.min(...ts), hit };
  };
  // "touch": la madera está justo enfrente; gana a quedar a ras de otra pieza.
  const tryAt = (t, touch, box) => {
    const rem = Math.abs(t);
    const ahead = t + grown; // desde donde empezó
    const blocks = touch && ahead >= -0.5 && t < 0 && -t <= hold;
    const score = blocks ? -1e7 + ahead : rem + (touch && rem <= snapDist ? 0 : snapDist);
    if (score < bestScore) { bestScore = score; minRemDist = rem; nearestTargetEdge = t; targetGuide = box; stopped = blocks; }
  };
  const slab = (box, a, value) => {
    const g = box.clone();
    g.min[a] = value - 0.5;
    g.max[a] = value + 0.5;
    return g;
  };

  // El suelo (Y = 0) siempre es un tope válido incluso si no hay otros objetos
  if (u.y < -0.1 || wa === 'y') {
    const floor = reachPlane('y', 0);
    if (floor) tryAt(floor.t, true, slab(stretched, 'y', 0));
  }

  sceneObjects.forEach((other, otherId) => {
    if (otherId === selectedId || other.kind === 'null' || isLightKind(other.kind) || !other.visible || isAncestorHidden(other) || isOffView(other)) return;
    if (isDescendantOf(otherId, selectedId) || isDescendantOf(selectedId, otherId)) return;
    if (isOwnCopy(otherId, selectedId)) return;
    other.mesh.updateMatrixWorld(true);
    if (isBoolOperand(other) && boolContext(other) !== boolContext(entry)) return;
    faces(other.mesh).forEach(f => {
      if (f.sign * u[f.axis] >= 0) return; // no mira hacia la pieza
      const r = reachPlane(f.axis, f.at);
      if (r && inFront(r.hit, f.box, f.axis, -0.5)) tryAt(r.t, true, slab(f.box, f.axis, f.at));
    });
    tiltedFaces(other.mesh).forEach(f => {
      const speed = u.dot(f.normal);
      if (speed > -0.1) return;
      const ts = corners.map(c => (f.d - c.dot(f.normal)) / speed);
      if (overFace(corners.map((c, i) => c.clone().addScaledVector(u, ts[i])), f)) tryAt(Math.min(...ts), true, f);
    });
    if (!wa) return; // quedar a ras solo tiene sentido si la pieza está derecha
    const boxB = entryWorldBox(other);
    const ahead = inFront(stretched, boxB, wa, -0.5);
    const rasMin = (boxB.min[wa] - currentEdgePos) * dragWorldSign;
    const rasMax = (boxB.max[wa] - currentEdgePos) * dragWorldSign;
    tryAt(rasMin, ahead && dragWorldSign === 1, slab(boxB, wa, boxB.min[wa]));
    tryAt(rasMax, ahead && dragWorldSign === -1, slab(boxB, wa, boxB.max[wa]));
  });

  let isTope = false;
  if (nearestTargetEdge !== null && (stopped || minRemDist <= snapDist)) {
    isTope = true;
    const snapped = newSize + nearestTargetEdge / dragParentScale;
    if (snapped > 0.1) applySize(snapped);
    minRemDist = 0;
  }

  if (isTope && targetGuide) (targetGuide.normal ? showSnapFace : showSnapGuide)(targetGuide);
  else hideSnapGuides();

  // ── HUD badges ───────────────────────────────────────────────────────────
  entry.mesh.updateMatrixWorld(true);
  const bb = entry.mesh.geometry.boundingBox;
  const handlePos = bb.getCenter(new THREE.Vector3());
  handlePos[axis] = dir === 1 ? bb.max[axis] : bb.min[axis];
  handlePos.applyMatrix4(entry.mesh.matrixWorld);

  showHudBadge('size', `${Math.round(newSize)} <span class="hud-icon">✎</span>`, handlePos, 'size');

  if (nearestTargetEdge !== null) {
    const p1 = handlePos.clone();
    const p2 = handlePos.clone().addScaledVector(dragDir, isTope ? 0 : nearestTargetEdge);
    setDashedLine(p1, p2);
    const midPos = p1.clone().add(p2).multiplyScalar(0.5);
    showHudBadge('rem', isTope ? `0 TOPE` : `${Math.round(minRemDist)} mm`, midPos, 'rem', isTope);
  } else {
    hideDashedLine();
    hideHudBadge('rem');
  }

  updateHandles(selectedId);
  updateTransformInputs();
}

function stopHandleDrag() {
  if (!isDraggingHandle) return;
  isDraggingHandle = false;
  activeDragHandle = null;
  hideSnapGuides();
  orbit.enabled = true;
  handleMeshes.forEach(m => { m.visible = true; });
  clearDimensionHUD();
  if (selectedId != null) {
    const entry = sceneObjects.get(selectedId);
    syncTransformGizmo(entry);
    updateHandles(selectedId);
  }
  pushHistory();
}

// Copia (o espejo) de esta misma pieza: se mueve con ella, asi que no puede
// servirle de tope al iman.
function isOwnCopy(otherId, id) {
  const gen = generatorOfCopy(otherId);
  return gen != null && isDescendantOf(id, gen);
}

let snapPaused = false;
const magnetHeld = new Set(); // ejes en que el imán apoyó cara con cara
// Caras que puede imantar "id": las de piezas visibles que no van con ella.
function magnetTargets(id, entry) {
  const list = [];
  sceneObjects.forEach((other, otherId) => {
    if (otherId === id || other.kind === 'null' || other.kind === 'hardware' || isLightKind(other.kind) || !other.visible || isAncestorHidden(other) || isOffView(other)) return;
    if (isDescendantOf(otherId, id) || isDescendantOf(id, otherId) || isOwnCopy(otherId, id)) return;
    if (isBoolOperand(other) && boolContext(other) !== boolContext(entry)) return;
    list.push(other);
  });
  return list;
}

function boxCorners(mesh) {
  if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
  const b = mesh.geometry.boundingBox;
  return [0, 1, 2, 3, 4, 5, 6, 7].map(i => new THREE.Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).applyMatrix4(mesh.matrixWorld));
}

// Cara inclinada cerca (puerta contra el frente de un esquinero): la pieza toma
// su ángulo y queda apoyada. Solo arrastrando una pieza sola.
function seatOnTilted(id, entry) {
  const mesh = entry.mesh;
  if (!magnetTurn || !mesh.geometry || entry.kind === 'hardware' || multiSelectedIds.size > 1) return false;
  mesh.quaternion.copy(magnetTurn);
  mesh.updateWorldMatrix(true, true);
  const center = entryWorldBox(entry).getCenter(new THREE.Vector3());
  const reach = magnetReach(center), hold = magnetHold(center);
  const world = mesh.getWorldQuaternion(new THREE.Quaternion());
  const size = mesh.geometry.boundingBox || (mesh.geometry.computeBoundingBox(), mesh.geometry.boundingBox);
  const dims = size.getSize(new THREE.Vector3()).multiply(mesh.getWorldScale(new THREE.Vector3()));
  // Los seis costados de la pieza, con su superficie
  const sides = [0, 1, 2].flatMap(i => [1, -1].map(k => ({
    dir: new THREE.Vector3().setComponent(i, k).applyQuaternion(world),
    area: Math.abs(dims.getComponent((i + 1) % 3) * dims.getComponent((i + 2) % 3))
  })));
  const from = boxCorners(mesh);
  let best = null;
  magnetTargets(id, entry).forEach(other => {
    tiltedFaces(other.mesh).forEach(face => {
      const n = face.normal;
      if (center.dot(n) - face.d <= 0) return; // del lado de atrás de la cara
      // Se apoya el costado que mira más de frente; si empatan, el más grande
      const facing = v => -v.dir.dot(n);
      const side = sides.reduce((a, b) => (Math.abs(facing(a) - facing(b)) < 0.02 ? (b.area > a.area ? b : a) : facing(b) > facing(a) ? b : a));
      if (side.dir.angleTo(n.clone().negate()) > Math.PI / 4 + 0.01) return;
      const turn = new THREE.Quaternion().setFromUnitVectors(side.dir, n.clone().negate());
      // Engancha cuando la pieza, tal como se ve, llega a la cara
      const near = Math.min(...from.map(p => p.dot(n))) - face.d;
      if (near > reach) return;
      const points = from.map(p => p.clone().sub(center).applyQuaternion(turn).add(center));
      const gap = Math.min(...points.map(p => p.dot(n))) - face.d; // ya girada
      if (gap < -Math.max(reach, hold)) return; // empujada bien adentro: pasa
      if (!overFace(points, face)) return;
      if (!best || Math.abs(near) < Math.abs(best.near)) best = { near, gap, turn, face };
    });
  });
  if (!best) return false;
  // Girar sobre su centro y correrla hasta la cara
  const parentTurn = mesh.parent.getWorldQuaternion(new THREE.Quaternion());
  mesh.quaternion.copy(parentTurn.invert().multiply(best.turn.clone().multiply(world)));
  mesh.updateWorldMatrix(true, true);
  const moved = center.clone().sub(entryWorldBox(entry).getCenter(new THREE.Vector3()));
  moveEntryWorld(entry, moved.x, moved.y, moved.z);
  const n = best.face.normal, axis = transform.axis;
  const along = axis && axis.length === 1 && Math.abs(n[axis.toLowerCase()]) > 0.3
    ? new THREE.Vector3().setComponent('XYZ'.indexOf(axis), 1) : n;
  const push = along.clone().multiplyScalar(-best.gap / along.dot(n));
  moveEntryWorld(entry, push.x, push.y, push.z);
  mesh.updateWorldMatrix(true, true);
  const box = entryWorldBox(entry);
  if (Math.abs(box.min.y) <= reach) moveEntryWorld(entry, 0, -box.min.y, 0);
  magnetHeld.add('x').add('y').add('z'); // las guías de centro no la despegan
  showSnapFace(best.face);
  return true;
}

function showSnapFace(face) {
  const w = face.u[1] - face.u[0], h = face.v[1] - face.v[0];
  snapGuideMesh.visible = false;
  snapPlaneMesh.position.copy(face.normal).multiplyScalar(face.d)
    .addScaledVector(face.t1, (face.u[0] + face.u[1]) / 2).addScaledVector(face.t2, (face.v[0] + face.v[1]) / 2);
  snapPlaneMesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(face.t1, face.t2, face.normal));
  snapPlaneMesh.scale.set(w, h, 1);
  snapPlaneMesh.visible = true;
}

function applyLiveFurnitureSnap(id) {
  magnetHeld.clear();
  const entry = sceneObjects.get(id);
  // Solo al mover: girando, el iman corria la pieza de su lugar.
  const boxA = entry && !snapPaused && toolMode === 'translate' ? entryWorldBox(entry) : null; // en un grupo, la caja de todo el mueble
  if (!boxA || boxA.isEmpty()) {
    hideSnapGuides();
    return;
  }

  // Radio magnético estilo Moblo 3D:
  // - `magnetDist`: distancia a la que "jala" y pega la cara/borde/centro (~18 mm).
  // - `nearDist`: área de detección en los otros ejes para no exigir que ya estén alineados.
  const centerA = boxA.getCenter(new THREE.Vector3());
  const magnetDist = magnetReach(centerA);
  const nearDist = 120;

  // Puertas y ventanas van metidas en su muro: de eso se encarga Openings
  if (entry.kind === 'opening') { hideSnapGuides(); return; }

  // Pernos, tornillos y tapones: se apoyan en la superficie, no en las cajas
  if (entry.kind === 'hardware') {
    const free = ['x', 'y', 'z'].filter(a => !transform.axis || transform.axis.includes(a.toUpperCase()));
    const at = hardware.seat(entry, free, magnetDist);
    if (at) showSnapGuide(new THREE.Box3().setFromCenterAndSize(at, new THREE.Vector3(10, 10, 10)));
    else hideSnapGuides();
    return;
  }

  if (seatOnTilted(id, entry)) return;

  // Busca el ajuste MÁS CERCANO por eje (contacto cara-cara, bordes a ras y centros).
  let bestX = null; // { absDiff, diff, box }
  let bestY = null;
  let bestZ = null;

  // Apoyarse en una cara que está enfrente gana a quedar a ras o al centro de
  // otra pieza, aunque eso esté un poco más cerca.
  // "stop": tabla atravesada en este arrastre; la primera del camino manda.
  const trySnap = (axis, diff, contactBox, maxDist = magnetDist, touch = false, stop = null) => {
    const absDiff = Math.abs(diff);
    if (stop === null && absDiff > maxDist) return;
    const found = { absDiff, diff, box: contactBox, touch, score: stop === null ? absDiff + (touch ? 0 : magnetDist) : -1e7 + stop };
    if (axis === 'x') {
      if (!bestX || found.score < bestX.score) bestX = found;
    } else if (axis === 'y') {
      if (!bestY || found.score < bestY.score) bestY = found;
    } else {
      if (!bestZ || found.score < bestZ.score) bestZ = found;
    }
  };

  // 1. Snap al suelo (Y = 0)
  trySnap('y', boxA.min.y, new THREE.Box3(
    new THREE.Vector3(boxA.min.x, -0.5, boxA.min.z),
    new THREE.Vector3(boxA.max.x, 0.5, boxA.max.z)
  ), magnetDist, true);

  const hold = magnetHold(centerA);

  // 2. Snap magnético libre (caras, bordes a ras y centros) incluso sin pre-alineación exacta
  sceneObjects.forEach((other, otherId) => {
    if (otherId === id || other.kind === 'null' || isLightKind(other.kind) || !other.visible || isAncestorHidden(other) || isOffView(other)) return;
    if (multiSelectedIds.size && selectionIds().some(s => s === otherId || isDescendantOf(otherId, s))) return; // se mueven juntas
    if (isDescendantOf(otherId, id) || isDescendantOf(id, otherId)) return;
    if (isOwnCopy(otherId, id)) return;
    if (isBoolOperand(other) && boolContext(other) !== boolContext(entry)) return;

    other.mesh.updateMatrixWorld(true);

    // Caras de verdad, también las de adentro (ahuecados, cortes de Booleano)
    faces(other.mesh).forEach(f => {
      const a = f.axis;
      if (!inFront(boxA, f.box, a, -0.5)) return;
      const gap = (f.sign > 0 ? boxA.min[a] : boxA.max[a]) - f.at;
      // ¿La cruzó en este arrastre y todavía no empujó lo suficiente para pasar?
      let stop = null;
      if (magnetFrom && gap * f.sign < 0 && Math.abs(gap) <= hold) {
        const ahead = ((f.sign > 0 ? magnetFrom.min[a] : magnetFrom.max[a]) - f.at) * f.sign;
        if (ahead >= -0.5) stop = ahead;
      }
      if (stop === null && Math.abs(gap) > magnetDist) return;
      const guide = f.box.clone();
      guide.min[a] = f.at - 0.5;
      guide.max[a] = f.at + 0.5;
      trySnap(a, gap, guide, magnetDist, true, stop);
    });

    const boxB = entryWorldBox(other);
    const centerB = boxB.getCenter(new THREE.Vector3());
    const touchX = inFront(boxA, boxB, 'x', -0.5), touchY = inFront(boxA, boxB, 'y', -0.5), touchZ = inFront(boxA, boxB, 'z', -0.5);

    const nearX = (boxA.min.x <= boxB.max.x + nearDist) && (boxA.max.x >= boxB.min.x - nearDist);
    const nearY = (boxA.min.y <= boxB.max.y + nearDist) && (boxA.max.y >= boxB.min.y - nearDist);
    const nearZ = (boxA.min.z <= boxB.max.z + nearDist) && (boxA.max.z >= boxB.min.z - nearDist);

    // Eje X: contacto cara-a-cara, bordes a ras y centro
    if (nearY && nearZ) {
      const y0 = Math.min(boxA.min.y, boxB.min.y), y1 = Math.max(boxA.max.y, boxB.max.y);
      const z0 = Math.min(boxA.min.z, boxB.min.z), z1 = Math.max(boxA.max.z, boxB.max.z);
      const mkX = (x) => new THREE.Box3(new THREE.Vector3(x - 0.5, y0, z0), new THREE.Vector3(x + 0.5, y1, z1));
      trySnap('x', boxA.max.x - boxB.min.x, mkX(boxB.min.x), magnetDist, touchX);
      trySnap('x', boxA.min.x - boxB.max.x, mkX(boxB.max.x), magnetDist, touchX);
      trySnap('x', boxA.min.x - boxB.min.x, mkX(boxB.min.x));
      trySnap('x', boxA.max.x - boxB.max.x, mkX(boxB.max.x));
      trySnap('x', centerA.x - centerB.x, mkX(centerB.x), 10);
    }

    // Eje Y: apilado (min↔max) y alineación superior/inferior a ras (tapa con lateral!)
    if (nearX && nearZ) {
      const x0 = Math.min(boxA.min.x, boxB.min.x), x1 = Math.max(boxA.max.x, boxB.max.x);
      const z0 = Math.min(boxA.min.z, boxB.min.z), z1 = Math.max(boxA.max.z, boxB.max.z);
      const mkY = (y) => new THREE.Box3(new THREE.Vector3(x0, y - 0.5, z0), new THREE.Vector3(x1, y + 0.5, z1));
      trySnap('y', boxA.min.y - boxB.max.y, mkY(boxB.max.y), magnetDist, touchY);
      trySnap('y', boxA.max.y - boxB.min.y, mkY(boxB.min.y), magnetDist, touchY);
      trySnap('y', boxA.max.y - boxB.max.y, mkY(boxB.max.y));
      trySnap('y', boxA.min.y - boxB.min.y, mkY(boxB.min.y));
      trySnap('y', centerA.y - centerB.y, mkY(centerB.y), 10);
    }

    // Eje Z: contacto frente/fondo, bordes a ras y centro
    if (nearX && nearY) {
      const x0 = Math.min(boxA.min.x, boxB.min.x), x1 = Math.max(boxA.max.x, boxB.max.x);
      const y0 = Math.min(boxA.min.y, boxB.min.y), y1 = Math.max(boxA.max.y, boxB.max.y);
      const mkZ = (z) => new THREE.Box3(new THREE.Vector3(x0, y0, z - 0.5), new THREE.Vector3(x1, y1, z + 0.5));
      trySnap('z', boxA.max.z - boxB.min.z, mkZ(boxB.min.z), magnetDist, touchZ);
      trySnap('z', boxA.min.z - boxB.max.z, mkZ(boxB.max.z), magnetDist, touchZ);
      trySnap('z', boxA.min.z - boxB.min.z, mkZ(boxB.min.z));
      trySnap('z', boxA.max.z - boxB.max.z, mkZ(boxB.max.z));
      trySnap('z', centerA.z - centerB.z, mkZ(centerB.z), 10);
    }
  });

  let guideBox = null;
  // Con una flecha del gizmo solo se ajusta ese eje; los otros no se tocan.
  const free = (a) => !transform.axis || transform.axis.includes(a);
  if (bestX && free('X')) { moveEntryWorld(entry, -bestX.diff, 0, 0); guideBox = bestX.box; if (bestX.touch) magnetHeld.add('x'); }
  if (bestY && free('Y')) { moveEntryWorld(entry, 0, -bestY.diff, 0); guideBox = bestY.box; if (bestY.touch) magnetHeld.add('y'); }
  if (bestZ && free('Z')) { moveEntryWorld(entry, 0, 0, -bestZ.diff); guideBox = bestZ.box; if (bestZ.touch) magnetHeld.add('z'); }

  if (guideBox) {
    showSnapGuide(guideBox);
  } else {
    hideSnapGuides();
  }
}

// Hasta dónde "jala" el imán: 18 mm, y más si el mueble se ve chico en
// pantalla (unos 12 px), para no tener que apuntar fino con el lápiz.
function magnetReach(point) {
  const base = snapGridStep > 1 ? Math.max(16, Math.min(35, snapGridStep)) : 18;
  return Math.max(base, Math.min(45, 12 * mmPerPixelAt(point)));
}

// Cuánto hay que seguir empujando para atravesar una tabla (unos 45 px).
function magnetHold(point) {
  return Math.max(60, Math.min(150, 45 * mmPerPixelAt(point)));
}

// --- Modo Imán (Snapping) ---
let snapEnabled = false;
let guidesOn = localStorage.getItem('editor3d.centerGuides') !== 'off';
const guidesToggleBtn = document.getElementById('guidesToggleBtn');
let snapGridStep = 1;
const snapToggleBtn = document.getElementById('snapToggleBtn');
const snapGridSelect = document.getElementById('snapGridSelect');

function updateSnapping() {
  if (snapEnabled) {
    // 0 = movimiento completamente suave (solo imán entre caras/bordes)
    transform.setTranslationSnap(snapGridStep > 0 ? snapGridStep : null);
    transform.setRotationSnap(THREE.MathUtils.degToRad(15));
  } else {
    transform.setTranslationSnap(null);
    transform.setRotationSnap(null);
    hideSnapGuides();
  }
}

if (snapToggleBtn) {
  snapToggleBtn.addEventListener('click', () => {
    snapEnabled = !snapEnabled;
    snapToggleBtn.querySelector('span').textContent = snapEnabled ? 'Imán: ON' : 'Imán: OFF';
    snapToggleBtn.classList.toggle('active-cyan', snapEnabled);
    updateSnapping();
  });
}

if (snapGridSelect) {
  snapGridSelect.addEventListener('change', () => {
    const v = parseFloat(snapGridSelect.value);
    snapGridStep = Number.isFinite(v) ? v : 1;
    updateSnapping();
  });
}

let rulerDragStartPos = null;
let magnetFrom = null; // caja de lo que se mueve, antes de arrastrarlo
let magnetTurn = null; // su giro antes de arrastrarlo: al alejarse de la cara lo recupera

// Mover/rotar varias a la vez: el gizmo mueve la activa y el resto recibe el
// mismo cambio, en el mundo.
let multiDrag = null;
function startMultiDrag() {
  multiDrag = null;
  if (selectedId == null) return;
  const caps = hardware.capsOf(selectionIds()); // van con su perno
  if (multiSelectedIds.size < 2 && !caps.length) return;
  if (toolMode !== 'translate' && toolMode !== 'rotate') return;
  const active = sceneObjects.get(selectedId);
  active.mesh.updateWorldMatrix(true, false);
  multiDrag = {
    inv: active.mesh.matrixWorld.clone().invert(),
    others: dropNested(selectionIds().concat(caps))
      .filter(id => id !== selectedId && !isDescendantOf(selectedId, id) && !isLocked(sceneObjects.get(id)))
      .map(id => {
        const mesh = sceneObjects.get(id).mesh;
        mesh.updateWorldMatrix(true, false);
        return { mesh, world: mesh.matrixWorld.clone() };
      })
  };
}
function applyMultiDrag() {
  if (!multiDrag || selectedId == null) return;
  const active = sceneObjects.get(selectedId).mesh;
  active.updateWorldMatrix(true, false);
  const delta = active.matrixWorld.clone().multiply(multiDrag.inv);
  multiDrag.others.forEach(({ mesh, world }) => {
    mesh.parent.updateWorldMatrix(true, false);
    mesh.parent.matrixWorld.clone().invert().multiply(delta).multiply(world)
      .decompose(mesh.position, mesh.quaternion, mesh.scale);
  });
}

function fmtRulerVal(mmVal) {
  const r = Math.round(mmVal);
  const cm = Math.round(r / 10 * 10) / 10;
  return `${r} mm (${cm % 1 === 0 ? cm : cm.toFixed(1)} cm)`;
}

function hideHudBadge(key) {
  const b = document.getElementById('hud_badge_' + key);
  if (b) { b.style.display = 'none'; b.dataset.off = '1'; } // sin esto volvia a aparecer en el cuadro siguiente
}

transform.addEventListener('dragging-changed', (e) => {
  if (toolMode === 'rig' || toolMode === 'edit' || pivotEditMode) return; // el gizmo esta moviendo un hueso, sub-elementos o el eje
  orbit.enabled = !e.value;
  if (e.value) {
    if (altKeyHeld && selectedId != null && toolMode === 'translate') {
      // Alt + arrastrar: la copia queda en el lugar y se mueve la elegida
      dropNested(selectionIds()).forEach(cloneInPlace);
      renderLayerList();
    }
    startMultiDrag();
    if (selectedId != null) {
      const entry = sceneObjects.get(selectedId);
      if (entry && entry.mesh) rulerDragStartPos = entry.mesh.position.clone();
      magnetFrom = entry && entry.mesh ? entryWorldBox(entry) : null;
      magnetTurn = entry && entry.mesh ? entry.mesh.quaternion.clone() : null;
    }
  } else {
    rulerDragStartPos = null;
    if (snapEnabled && selectedId != null) {
      applyLiveFurnitureSnap(selectedId);
    }
    magnetFrom = magnetTurn = null;
    if (selectedId != null) applyCenterGuides(selectedId);
    applyMultiDrag();
    multiDrag = null;
    if (selectedId != null) refreshDependentCloners(selectedId);
    clearDimensionHUD();
    pushHistory();
  }
});

// Medición de separación en vivo durante el desplazamiento (Regla estilo Moblo 3D)
transform.addEventListener('objectChange', () => {
  if (selectedId == null || toolMode === 'rig' || toolMode === 'edit' || pivotEditMode) return;
  const entry = sceneObjects.get(selectedId);
  if (!entry) return;

  if (snapEnabled) {
    applyLiveFurnitureSnap(selectedId);
  }
  applyCenterGuides(selectedId);
  if (entry.kind === 'opening' && toolMode === 'translate') openings.settle(entry, { reparent: false });
  applyMultiDrag();
  if (entry.kind === 'null') return;
  updateTransformInputs();
  updateHandles(selectedId);

  if (toolMode === 'translate') {
    const boxA = entryWorldBox(entry);
    const centerA = boxA.getCenter(new THREE.Vector3());

    // 1. Regla Δ: cuánto se movió exactamente desde donde empezaste a arrastrar (X, Y o Z)
    if (rulerDragStartPos) {
      const dx = entry.mesh.position.x - rulerDragStartPos.x;
      const dy = entry.mesh.position.y - rulerDragStartPos.y;
      const dz = entry.mesh.position.z - rulerDragStartPos.z;
      const ax = Math.abs(dx), ay = Math.abs(dy), az = Math.abs(dz);
      if (ax > 0.5 || ay > 0.5 || az > 0.5) {
        let arrow = '↕', val = dy;
        if (ax >= ay && ax >= az) { arrow = dx >= 0 ? '→' : '←'; val = dx; }
        else if (az >= ax && az >= ay) { arrow = dz >= 0 ? '↙' : '↗'; val = dz; }
        else { arrow = dy >= 0 ? '↑' : '↓'; val = dy; }
        const sign = val >= 0 ? '+' : '';
        const deltaPos = centerA.clone().add(new THREE.Vector3(0, (boxA.max.y - centerA.y) + 28, 0));
        showHudBadge('delta', `${arrow} ${sign}${fmtRulerVal(val)}`, deltaPos, 'dist');
      } else {
        hideHudBadge('delta');
      }
    } else {
      hideHudBadge('delta');
    }

    let closestDown = Infinity;
    let pointDownStart = null;
    let pointDownEnd = null;
    let closestUp = Infinity;
    let pointUpPos = null;
    let closestSide = Infinity;
    let sideLabel = '';
    let sidePos = null;

    sceneObjects.forEach((other, otherId) => {
      if (otherId === selectedId || other.kind === 'null' || isLightKind(other.kind) || !other.visible || isOffView(other)) return;
      if (isDescendantOf(otherId, selectedId) || isDescendantOf(selectedId, otherId) || isBoolOperand(other)) return;

      const boxB = entryWorldBox(other);
      const overlapXZ = (boxA.min.x < boxB.max.x) && (boxA.max.x > boxB.min.x) && (boxA.min.z < boxB.max.z) && (boxA.max.z > boxB.min.z);
      const overlapYZ = (boxA.min.y < boxB.max.y) && (boxA.max.y > boxB.min.y) && (boxA.min.z < boxB.max.z) && (boxA.max.z > boxB.min.z);
      const touchOrNearX = (boxA.min.x <= boxB.max.x + 25) && (boxA.max.x >= boxB.min.x - 25);

      // Distancia vertical hacia abajo (tabla inferior o suelo)
      if (overlapXZ && boxA.min.y >= boxB.max.y) {
        const gap = boxA.min.y - boxB.max.y;
        if (gap < closestDown) {
          closestDown = gap;
          pointDownStart = new THREE.Vector3(centerA.x, boxB.max.y, centerA.z);
          pointDownEnd = new THREE.Vector3(centerA.x, boxA.min.y, centerA.z);
        }
      }

      // Distancia vertical hacia arriba (debajo de tabla superior o al ras del borde superior de un lateral)
      if (overlapXZ && boxB.min.y >= boxA.max.y) {
        const gap = boxB.min.y - boxA.max.y;
        if (gap < closestUp) {
          closestUp = gap;
          pointUpPos = new THREE.Vector3(centerA.x, (boxA.max.y + boxB.min.y) * 0.5, centerA.z);
        }
      } else if (touchOrNearX && boxB.max.y > boxA.max.y && boxB.min.y < boxA.max.y) {
        const gapTop = boxB.max.y - boxA.max.y;
        if (gapTop > 1 && gapTop < closestUp) {
          closestUp = gapTop;
          pointUpPos = new THREE.Vector3(centerA.x, (boxA.max.y + boxB.max.y) * 0.5, boxA.max.z);
        }
      }

      // Distancia lateral (izquierda / derecha) entre tablas verticales
      if (overlapYZ) {
        if (boxA.min.x >= boxB.max.x) {
          const gap = boxA.min.x - boxB.max.x;
          if (gap > 1 && gap < closestSide) {
            closestSide = gap;
            sideLabel = `← ${fmtRulerVal(gap)}`;
            sidePos = new THREE.Vector3((boxB.max.x + boxA.min.x) * 0.5, centerA.y, centerA.z);
          }
        } else if (boxB.min.x >= boxA.max.x) {
          const gap = boxB.min.x - boxA.max.x;
          if (gap > 1 && gap < closestSide) {
            closestSide = gap;
            sideLabel = `→ ${fmtRulerVal(gap)}`;
            sidePos = new THREE.Vector3((boxA.max.x + boxB.min.x) * 0.5, centerA.y, centerA.z);
          }
        }
      }
    });

    if (!pointDownStart && boxA.min.y > 0) {
      closestDown = boxA.min.y;
      pointDownStart = new THREE.Vector3(centerA.x, 0, centerA.z);
      pointDownEnd = new THREE.Vector3(centerA.x, boxA.min.y, centerA.z);
    }

    if (pointDownStart && pointDownEnd && closestDown > 0.5) {
      setDashedLine(pointDownStart, pointDownEnd);
      const midPos = pointDownStart.clone().add(pointDownEnd).multiplyScalar(0.5);
      showHudBadge('dist', `↓ ${fmtRulerVal(closestDown)}`, midPos, 'dist');
    } else {
      hideDashedLine();
      hideHudBadge('dist');
    }

    if (pointUpPos && closestUp > 0.5 && closestUp < 3000) {
      showHudBadge('dist_top', `↑ ${fmtRulerVal(closestUp)}`, pointUpPos, 'dist');
    } else {
      hideHudBadge('dist_top');
    }

    if (sidePos && closestSide > 0.5 && closestSide < 3000) {
      showHudBadge('dist_side', sideLabel, sidePos, 'dist');
    } else {
      hideHudBadge('dist_side');
    }
  }
});

// --- Modificador Simetría en Vivo ---
const symAxisSelect = document.getElementById('symAxisSelect');
const symOffsetInput = document.getElementById('symOffsetInput');
const symBakeBtn = document.getElementById('symBakeBtn');

// Convierte 'x'/'y'/'z' al indice 0/1/2 que usan .getX/.getY/.getZ, etc.
function symAxisIndex(axis) {
  return axis === 'y' ? 1 : (axis === 'z' ? 2 : 0);
}

// Vuelve a armar la geometria del espejo, invertida sobre el eje elegido en
// symEntry.symAxis, a partir de la geometria ACTUAL de la figura original
// (asi conserva cualquier esculpido que tenga el original, igual que al
// crear la simetria por primera vez). Antes, "Eje de Espejo" solo guardaba
// el valor elegido pero nunca volvia a armar el espejo -- por eso cambiar
// de X a Y o Z no cambiaba nada en pantalla.
// Clona una geometria y la espeja sobre el eje indicado (0=X,1=Y,2=Z),
// invirtiendo tambien el orden de vertices (winding) para que las normales
// sigan apuntando hacia afuera -- espejar sobre CUALQUIER eje invierte la
// orientacion del mismo modo, asi que el arreglo es igual sin importar el
// eje. Compartida por rebuildMirror() (cambio de eje desde Atributos) y
// por syncSymmetryMirrorsFor() (sincronizacion en vivo, cuando la fuente
// cambio de TOPOLOGIA -- por ejemplo por la Subdivision Dinamica del
// Esculpir, ver dyntopoSubdivideNearBrush mas abajo -- y ya no alcanza con
// copiar posiciones por indice porque la cantidad de vertices no coincide).
function buildMirroredGeometry(srcGeo, ax) {
  const geo = srcGeo.clone();
  const posAttr = geo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    if (ax === 0) posAttr.setX(i, -posAttr.getX(i));
    else if (ax === 1) posAttr.setY(i, -posAttr.getY(i));
    else posAttr.setZ(i, -posAttr.getZ(i));
  }
  if (geo.index) {
    const idxArr = geo.index.array;
    for (let i = 0; i < idxArr.length; i += 3) {
      const tmp = idxArr[i + 1];
      idxArr[i + 1] = idxArr[i + 2];
      idxArr[i + 2] = tmp;
    }
    geo.index.needsUpdate = true;
  }
  posAttr.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

if (symAxisSelect) {
  symAxisSelect.addEventListener('change', () => {
    if (selectedId == null) return;
    const entry = sceneObjects.get(selectedId);
    const symEntry = (entry && entry.symmetrySourceId != null) ? entry : (entry?.parentId ? sceneObjects.get(entry.parentId) : null);
    if (symEntry && symEntry.symmetrySourceId != null) {
      symEntry.symAxis = symAxisSelect.value;
      // Cambiar el eje no solo tiene que afectar hacia donde se mueve el
      // espejo en vivo (eso ya lo lee animate() de symEntry.symAxis) -- la
      // FORMA del espejo tambien esta invertida sobre un eje especifico
      // (se armo mirando el eje que estaba elegido en ese momento), asi que
      // hay que rehacer esa geometria mirada desde el eje nuevo.
      rebuildMirror(symEntry);
      renderLayerList();
      pushHistory();
    }
  });
}

if (symOffsetInput) {
  symOffsetInput.addEventListener('input', () => {
    if (selectedId == null) return;
    const entry = sceneObjects.get(selectedId);
    const symEntry = (entry && entry.symmetrySourceId != null) ? entry : (entry?.parentId ? sceneObjects.get(entry.parentId) : null);
    if (symEntry && symEntry.symmetrySourceId != null) {
      symEntry.symOffset = parseFloat(symOffsetInput.value) || 0;
    }
  });
  symOffsetInput.addEventListener('change', () => pushHistory());
}

if (symBakeBtn) {
  symBakeBtn.addEventListener('click', () => {
    if (selectedId == null) return;
    const entry = sceneObjects.get(selectedId);
    const symEntry = (entry && entry.symmetrySourceId != null) ? entry : (entry?.parentId ? sceneObjects.get(entry.parentId) : null);
    if (symEntry && symEntry.symmetrySourceId != null) {
      convertGeneratorToPieces(symEntry);
    }
  });
}

// --- Modificador Clonador en Vivo ---
// Calcula, para el modo Circular del Clonador, la posicion en el MUNDO que
// le toca al item numero `i` (0 = el original, 1..count = las copias) sobre
// el circulo de radio `radius` centrado en `center` (world), en el eje
// dado ('x'/'y'/'z' = alrededor de QUE eje gira el circulo, igual
// convencion que el selector "Eje" del modal de creacion).
function circularSlotPosition(center, axis, radius, angle) {
  const pos = center.clone();
  if (axis === 'x') { pos.y = center.y + Math.cos(angle) * radius; pos.z = center.z + Math.sin(angle) * radius; }
  else if (axis === 'z') { pos.x = center.x + Math.cos(angle) * radius; pos.y = center.y + Math.sin(angle) * radius; }
  else { pos.x = center.x + Math.cos(angle) * radius; pos.z = center.z + Math.sin(angle) * radius; } // 'y' (default)
  return pos;
}

// Gira cada copia del anillo como un cuerpo entero alrededor del eje, en el
// mismo sentido en que avanza por el circulo. Antes se sumaba el angulo a
// rotation.x/y/z (Euler): con un perno acostado las copias se torcian, y en
// el eje Y ademas giraban al reves.
function orientRingCopy(clonerEntry, src, copy) {
  const axis = clonerEntry.clonerRotAxis || clonerEntry.clonerAxis || 'y';
  const index = copy.clonerCloneIndex;
  copy.mesh.quaternion.copy(src.mesh.quaternion);
  if (clonerEntry.rotCopies !== false) {
    const a = (Math.PI * 2 * (index + 1)) / ((copy.clonerCloneTotal || 0) + 1);
    const dir = new THREE.Vector3(axis === 'x' ? 1 : 0, axis === 'y' ? 1 : 0, axis === 'z' ? 1 : 0);
    // circularSlotPosition avanza de X hacia Z, que en el eje Y es girar en negativo
    copy.mesh.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(dir, axis === 'y' ? -a : a));
  }
  const amt = (clonerEntry.randomRot || 0) * Math.PI / 180;
  if (amt) {
    copy.mesh.rotation.x += clonerRandomJitter(clonerEntry.randomSeed, index, 3) * amt;
    copy.mesh.rotation.y += clonerRandomJitter(clonerEntry.randomSeed, index, 4) * amt;
    copy.mesh.rotation.z += clonerRandomJitter(clonerEntry.randomSeed, index, 5) * amt;
  }
}

// --- Efector Aleatorio del Clonador ---
// Pedido de Andres despues de ver el "Random Effector" del proyecto de
// referencia Cinema 4D Web: variacion aleatoria de posicion/rotacion/
// escala por copia, pero DETERMINISTA -- la misma semilla (randomSeed,
// generada una sola vez por clonador) siempre da el mismo numero para la
// misma copia (mismo indice + mismo canal), sin importar cuantas veces se
// recalculen las copias. Por eso cambiar la cantidad de copias en
// Atributos no "revuelve" el desorden ya asignado a las que ya existian:
// cada indice de copia mantiene siempre su propio numero aleatorio, solo
// se agregan o sacan copias del final. channel: 0/1/2 = offset de posicion
// X/Y/Z, 3/4/5 = offset de rotacion X/Y/Z, 6 = factor de escala.
function clonerRandomJitter(seed, index, channel) {
  let h = (seed ^ Math.imul(index + 1, 0x9E3779B1) ^ Math.imul(channel + 1, 0x85EBCA6B)) | 0;
  h = Math.imul(h ^ (h >>> 16), 0x45D9F3B);
  h = Math.imul(h ^ (h >>> 16), 0x45D9F3B);
  h = h ^ (h >>> 16);
  return (((h >>> 0) / 4294967296) * 2) - 1; // [-1, 1)
}

// Factor de escala aleatoria (o progresiva) de una copia ya creada. Se
// RECALCULA (no se guarda en la copia) porque syncClonerChildrenLive() corre
// 60x por segundo y copia la escala del original tal cual sobre cada copia --
// si el factor viviera solo en memoria de la copia, un deshacer/rehacer o
// abrir un proyecto guardado lo perderia hasta el proximo recalculo del
// clonador. Reconstruirlo siempre desde datos guardados (randomSeed,
// randomScale, clonerCloneIndex/clonerCloneTotal) evita ese hueco.
//
// Andres pidio ademas una variante NO aleatoria: una rampa pareja de grande a
// chico (o al reves, con "Invertir") a lo largo de las copias -- como el
// efector "Step"/"Plain" con Scale de Cinema4D/Blender, en vez del "Random".
// Reusa el mismo deslizador "Escala Aleatoria" como el RANGO de la rampa
// (por ejemplo, 40% da copias que van de 1.4x a 0.6x) para no agregar un
// control nuevo -- el checkbox "Progresivo" solo cambia CÓMO se reparte ese
// rango entre las copias (parejo por indice en vez de al azar por hash).
function clonerChildScaleFactor(clonerEntry, child) {
  const amt = (clonerEntry.randomScale || 0) / 100;
  if (!amt || child.clonerCloneIndex == null) return 1;
  if (clonerEntry.scaleProgressive) {
    const total = child.clonerCloneTotal || 1;
    // t va de 0 (primera copia) a 1 (ultima copia); con una sola copia
    // (total 1) no hay "rampa" posible, se deja en el extremo grande.
    const t = total > 1 ? child.clonerCloneIndex / (total - 1) : 0;
    // La rampa SIEMPRE ancla un extremo en 1 (el tamaño del original, que
    // nunca se toca) en vez de ir de 1+amt a 1-amt -- si la primera copia
    // pudiera superar al original, esa copia "grande" queda MAS grande que
    // el original mismo; como la separacion entre copias es fija (no escala
    // con el tamaño de cada una), esa copia se solapa hacia atras sobre el
    // original y las dos se ven fundidas en un solo bloque "atascado" en la
    // punta de la fila -- el bug que reporto Andres ("queda uno al medio").
    // Anclando en 1, ninguna copia supera nunca al original: el rango pedido
    // se aplica entero del lado de achicar.
    const shrunk = Math.max(0.05, 1 - 2 * amt);
    const start = clonerEntry.scaleProgressiveInvert ? shrunk : 1;
    const end = clonerEntry.scaleProgressiveInvert ? 1 : shrunk;
    return start + (end - start) * t;
  }
  if (clonerEntry.randomSeed == null) return 1;
  return 1 + clonerRandomJitter(clonerEntry.randomSeed, child.clonerCloneIndex, 6) * amt;
}

function updateClonerLive(clonerEntry) {
  if (!clonerEntry || !clonerEntry.clonerMode || !sceneObjects.has(clonerEntry.clonerSourceId)) return;
  const node = clonerEntry.mesh;
  node.updateWorldMatrix(true, false);
  if (!clonerEntry.clonerOriginLocal && clonerEntry.circleCenter) { // diseños viejos
    const cc = clonerEntry.circleCenter;
    const lc = node.worldToLocal(new THREE.Vector3(cc.x, cc.y, cc.z));
    clonerEntry.clonerOriginLocal = { x: lc.x, y: lc.y, z: lc.z };
  }
  if (['spline', 'object', 'corners'].includes(clonerEntry.clonerMode)) {
    rebuildClonerCopies(clonerEntry); // siguen a otra figura: se calculan en el mundo
  } else {
    // Fila, circulo y cuadricula se arman en los ejes del propio Clonador:
    // se lo pone un momento derecho en el origen y despues vuelve a su lugar.
    // Antes se calculaba en los ejes del mundo y un Clonador girado perdia
    // el giro al tocar cualquier control.
    const parent = node.parent;
    const pos = node.position.clone(), quat = node.quaternion.clone(), scl = node.scale.clone();
    scene.add(node);
    node.position.set(0, 0, 0); node.quaternion.identity(); node.scale.set(1, 1, 1);
    node.updateMatrixWorld(true);
    try {
      rebuildClonerCopies(clonerEntry);
    } finally {
      parent.add(node);
      node.position.copy(pos); node.quaternion.copy(quat); node.scale.copy(scl);
      node.updateWorldMatrix(true, true);
    }
  }
  clonerEntry._sig = sourceSignature(clonerEntry.clonerSourceId);
  renderLayerList();
}

function rebuildClonerCopies(clonerEntry) {
  const srcId = clonerEntry.clonerSourceId;
  const src = sceneObjects.get(srcId);
  if (!src) return;

  if (clonerEntry.clonerChildIds) {
    clonerEntry.clonerChildIds.forEach(cid => {
      const e = sceneObjects.get(cid);
      if (e) {
        // OJO: estas copias NO son hijas directas de "scene" -- son hijas
        // del Nulo del clonador (clonerEntry.mesh), por eso "scene.remove()"
        // no hacia nada (silenciosamente, sin error): buscaba la copia entre
        // los hijos de scene, no la encontraba ahi, y no la sacaba de donde
        // realmente estaba. Asi, cada vez que se reconstruia el clonador
        // (bajar la cantidad, cambiar separacion o radio, cambiar de modo),
        // las copias "viejas" se borraban del Map de sceneObjects pero
        // seguian colgadas del Nulo y se seguian viendo en pantalla para
        // siempre -- se iban acumulando en vez de reemplazarse.
        // "removeFromParent()" saca al mesh de CUALQUIER padre que tenga
        // en ese momento (el Nulo, en este caso), asi que arregla esto sin
        // importar donde este colgado.
        removeSubtree(cid);
      }
    });
  }
  clonerEntry.clonerChildIds = [];
  clonerEntry._lastSrcPos = null;
  clonerEntry._lastSrcRot = null;

  const mode = clonerEntry.clonerMode || 'linear';
  const count = clonerEntry.clonerCount != null ? clonerEntry.clonerCount : 3;

  // Save/restore the Cloner anchor & base orientation in local Null space so
  // switching between modes (Circular <-> Grid <-> Linear <-> Spline) or adjusting
  // counts never drifts from src's previously displaced corner/rim slot.
  clonerEntry.mesh.updateMatrixWorld(true);
  if (!clonerEntry.clonerOriginLocal) {
    if (clonerEntry.circleCenter) {
      const lc = clonerEntry.mesh.worldToLocal(new THREE.Vector3(clonerEntry.circleCenter.x, clonerEntry.circleCenter.y, clonerEntry.circleCenter.z));
      clonerEntry.clonerOriginLocal = { x: lc.x, y: lc.y, z: lc.z };
    } else {
      clonerEntry.clonerOriginLocal = { x: src.mesh.position.x, y: src.mesh.position.y, z: src.mesh.position.z };
    }
  }
  if (!clonerEntry.clonerOriginQuat) {
    clonerEntry.clonerOriginQuat = src.mesh.quaternion.toArray();
  }
  src.mesh.position.set(clonerEntry.clonerOriginLocal.x, clonerEntry.clonerOriginLocal.y, clonerEntry.clonerOriginLocal.z);
  src.mesh.quaternion.set(
    clonerEntry.clonerOriginQuat[0],
    clonerEntry.clonerOriginQuat[1],
    clonerEntry.clonerOriginQuat[2],
    clonerEntry.clonerOriginQuat[3]
  );
  src.mesh.updateMatrixWorld(true);
  const srcPos = new THREE.Vector3();
  src.mesh.getWorldPosition(srcPos);

  // Efector Aleatorio: semilla fija por clonador (se auto-genera UNA sola
  // vez, igual que circleCenter mas arriba para Circular, para que un
  // diseño guardado ANTES de que existiera este campo no se rompa).
  if (clonerEntry.randomSeed == null) clonerEntry.randomSeed = Math.floor(Math.random() * 1e9);
  const rndSeed = clonerEntry.randomSeed;
  const rndPosAmt = clonerEntry.randomPos || 0;
  const rndRotAmt = (clonerEntry.randomRot || 0) * Math.PI / 180;
  const rndScaleAmt = (clonerEntry.randomScale || 0) / 100;
  let rndIdx = 0;

  if (mode === 'corners') {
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
    const ox = clonerEntry.sepX != null ? clonerEntry.sepX : 80;
    const oy = clonerEntry.sepY != null ? clonerEntry.sepY : 0;
    const oz = clonerEntry.sepZ != null ? clonerEntry.sepZ : 0;
    for (let i = 1; i <= count; i++) {
      const pos = srcPos.clone().add(new THREE.Vector3(ox * i, oy * i, oz * i));
      if (rndPosAmt) {
        pos.x += clonerRandomJitter(rndSeed, rndIdx, 0) * rndPosAmt;
        pos.y += clonerRandomJitter(rndSeed, rndIdx, 1) * rndPosAmt;
        pos.z += clonerRandomJitter(rndSeed, rndIdx, 2) * rndPosAmt;
      }
      const newId = cloneEntryAt(src, pos);
      const e = sceneObjects.get(newId);
      if (e) {
        e.clonerCloneIndex = rndIdx;
        e.clonerCloneTotal = count; // para la Escala Progresiva -- ver clonerChildScaleFactor
        if (rndRotAmt) {
          e.mesh.rotation.x += clonerRandomJitter(rndSeed, rndIdx, 3) * rndRotAmt;
          e.mesh.rotation.y += clonerRandomJitter(rndSeed, rndIdx, 4) * rndRotAmt;
          e.mesh.rotation.z += clonerRandomJitter(rndSeed, rndIdx, 5) * rndRotAmt;
        }
        if (rndScaleAmt) e.mesh.scale.multiplyScalar(clonerChildScaleFactor(clonerEntry, e));
        clonerEntry.mesh.attach(e.mesh);
        e.parentId = clonerEntry.id;
        clonerEntry.clonerChildIds.push(newId);
        rndIdx++;
      }
    }
  } else if (mode === 'circular') {
    // Reporte de Andres (captura: 8 copias, radio 150, "queda una al medio"
    // -- las copias no formaban un circulo parejo, y algo terminaba cerca
    // del centro). Causa real: esta rama usaba la posicion ACTUAL del
    // original (`srcPos`, ya reposicionado sobre el borde del circulo por
    // la creacion inicial -- ver mas abajo en `arrayApplyBtn`) como si
    // fuera el CENTRO del circulo para recalcular las copias, cada vez que
    // se tocaba un control (cantidad/radio) en Atributos. Como el original
    // ya estaba sobre el borde (no en el centro de verdad), cada
    // recalculo armaba un circulo nuevo centrado en ESE punto del borde en
    // vez del centro real -- un circulo corrido, no concentrico con el
    // anterior -- y ademas nunca volvia a mover al original a su lugar en
    // el circulo nuevo (se quedaba pegado en su ultima posicion). Repetido
    // en varios toques de slider, el patron se iba deformando cada vez
    // mas. Se guarda ahora un CENTRO fijo (`clonerEntry.circleCenter`,
    // en espacio mundo, calculado una sola vez al crear el clonador -- ver
    // `arrayApplyBtn`) y el EJE elegido (`clonerEntry.clonerAxis`) para que
    // cualquier recalculo posterior arme el circulo alrededor del mismo
    // centro de siempre, sea cual sea la posicion actual del original -- y
    // se reposiciona el original en cada recalculo (como si fuera un item
    // mas del circulo, en el angulo 0) para que quede de verdad sobre el
    // borde, no solo las copias.
    const radius = clonerEntry.radius != null ? clonerEntry.radius : 120;
    const axis = clonerEntry.clonerAxis || 'y';
    // Reporte de Andres ("deben estar todas girando... mismo sentido, para
    // crear como petalo"): el eje sobre el que gira CADA copia (para que
    // apunte "hacia afuera" del circulo, como un petalo) ahora se puede
    // elegir aparte del eje del PLANO del circulo (`axis`, de arriba) --
    // antes estaban forzados a ser el mismo eje. Un diseño guardado ANTES
    // de que existiera este campo (`clonerRotAxis`) sigue usando el eje del
    // circulo como hacia siempre (mismo resultado que antes, sin sorpresas).
    // Auto-reparacion para clonadores circulares guardados ANTES de que
    // existiera `circleCenter` (diseños viejos): se toma la posicion actual
    // del original como centro esta primera vez y se guarda, para que de
    // ahi en mas ya no siga corriendose con cada edicion.
    const center = srcPos.clone();
    clonerEntry.circleCenter = { x: center.x, y: center.y, z: center.z };
    const total = count + 1;
    const angleStep = (Math.PI * 2) / total;

    // El original ocupa el angulo 0 del circulo -- se reposiciona en cada
    // recalculo (radio/cantidad pueden haber cambiado desde la ultima vez).
    const slot0World = circularSlotPosition(center, axis, radius, 0);
    src.mesh.position.copy(clonerEntry.mesh.worldToLocal(slot0World));

    for (let i = 1; i < total; i++) {
      const a = angleStep * i;
      const pos = circularSlotPosition(center, axis, radius, a);
      if (rndPosAmt) {
        pos.x += clonerRandomJitter(rndSeed, rndIdx, 0) * rndPosAmt;
        pos.y += clonerRandomJitter(rndSeed, rndIdx, 1) * rndPosAmt;
        pos.z += clonerRandomJitter(rndSeed, rndIdx, 2) * rndPosAmt;
      }
      const newId = cloneEntryAt(src, pos);
      const e = sceneObjects.get(newId);
      if (e) {
        e.clonerCloneIndex = rndIdx;
        e.clonerCloneTotal = count; // para la Escala Progresiva -- ver clonerChildScaleFactor
        orientRingCopy(clonerEntry, src, e);
        if (rndScaleAmt) e.mesh.scale.multiplyScalar(clonerChildScaleFactor(clonerEntry, e));
        clonerEntry.mesh.attach(e.mesh);
        e.parentId = clonerEntry.id;
        clonerEntry.clonerChildIds.push(newId);
        rndIdx++;
      }
    }
  } else if (mode === 'grid') {
    const gx = clonerEntry.gridX || 3;
    const gy = clonerEntry.gridY || 1;
    const gz = clonerEntry.gridZ || 3;
    const sx = clonerEntry.gridSepX != null ? clonerEntry.gridSepX : (clonerEntry.sepX > 0 ? clonerEntry.sepX : 80);
    const sy = clonerEntry.gridSepY != null ? clonerEntry.gridSepY : (clonerEntry.sepY > 0 ? clonerEntry.sepY : 80);
    const sz = clonerEntry.gridSepZ != null ? clonerEntry.gridSepZ : (clonerEntry.sepZ > 0 ? clonerEntry.sepZ : 80);
    const rotDeg = clonerEntry.gridRotDeg || 0;
    const rotAxis = clonerEntry.gridRotAxis || 'y';
    const rotRad = rotDeg * Math.PI / 180;
    const startX = srcPos.x - (gx - 1) * sx / 2;
    const startY = srcPos.y;
    const startZ = srcPos.z - (gz - 1) * sz / 2;
    const maxSlots = gx * gy * gz - 1;
    const gridTotalCopies = Math.min(count, maxSlots); // respeta Cantidad de Copias al subir/bajar el slider
    let slot0World = null;
    let first = true;
    let emitted = 0;
    for (let iy = 0; iy < gy; iy++) {
      for (let iz = 0; iz < gz; iz++) {
        for (let ix = 0; ix < gx; ix++) {
          const pos = new THREE.Vector3(startX + ix * sx, startY + iy * sy, startZ + iz * sz);
          if (first) {
            slot0World = pos;
            first = false;
            continue; // el casillero (0,0,0) lo ocupa el original, no un clon extra
          }
          if (emitted >= gridTotalCopies) break;
          if (rndPosAmt) {
            pos.x += clonerRandomJitter(rndSeed, rndIdx, 0) * rndPosAmt;
            pos.y += clonerRandomJitter(rndSeed, rndIdx, 1) * rndPosAmt;
            pos.z += clonerRandomJitter(rndSeed, rndIdx, 2) * rndPosAmt;
          }
          const newId = cloneEntryAt(src, pos);
          const e = sceneObjects.get(newId);
          if (e) {
            if (rotRad) {
              if (rotAxis === 'x') e.mesh.rotation.x = src.mesh.rotation.x + rotRad;
              else if (rotAxis === 'z') e.mesh.rotation.z = src.mesh.rotation.z + rotRad;
              else e.mesh.rotation.y = src.mesh.rotation.y + rotRad;
            }
            e.clonerCloneIndex = rndIdx;
            e.clonerCloneTotal = gridTotalCopies;
            if (rndRotAmt) {
              e.mesh.rotation.x += clonerRandomJitter(rndSeed, rndIdx, 3) * rndRotAmt;
              e.mesh.rotation.y += clonerRandomJitter(rndSeed, rndIdx, 4) * rndRotAmt;
              e.mesh.rotation.z += clonerRandomJitter(rndSeed, rndIdx, 5) * rndRotAmt;
            }
            if (rndScaleAmt) e.mesh.scale.multiplyScalar(clonerChildScaleFactor(clonerEntry, e));
            clonerEntry.mesh.attach(e.mesh);
            e.parentId = clonerEntry.id;
            clonerEntry.clonerChildIds.push(newId);
            rndIdx++;
            emitted++;
          }
        }
        if (emitted >= gridTotalCopies && !first) break;
      }
      if (emitted >= gridTotalCopies && !first) break;
    }
    if (slot0World) {
      src.mesh.position.copy(clonerEntry.mesh.worldToLocal(slot0World.clone()));
      if (rotRad) {
        if (rotAxis === 'x') src.mesh.rotation.x += rotRad;
        else if (rotAxis === 'z') src.mesh.rotation.z += rotRad;
        else src.mesh.rotation.y += rotRad;
      }
    }
  } else if (mode === 'spline') {
    const targetSpline = clonerEntry.clonerSplineId != null ? sceneObjects.get(clonerEntry.clonerSplineId) : null;
    if (targetSpline && targetSpline.splinePoints && targetSpline.splinePoints.length >= 2) {
      targetSpline.mesh.updateMatrixWorld(true);
      const curve = splineCurveOf(targetSpline, targetSpline.mesh.matrixWorld);
      const total = count + 1;
      const align = clonerEntry.clonerSplineAlign !== false;
      const upRef = new THREE.Vector3(0, 1, 0);
      const slot0 = curve.getPointAt(0);
      src.mesh.position.copy(clonerEntry.mesh.worldToLocal(slot0.clone()));
      if (align) {
        const tan0 = curve.getTangentAt(0).normalize();
        const q0 = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), tan0);
        src.mesh.quaternion.copy(q0);
      }
      for (let i = 1; i < total; i++) {
        const t = targetSpline.closed ? i / total : i / (total - 1);
        const pos = curve.getPointAt(Math.min(1, Math.max(0, t)));
        if (rndPosAmt) {
          pos.x += clonerRandomJitter(rndSeed, rndIdx, 0) * rndPosAmt;
          pos.y += clonerRandomJitter(rndSeed, rndIdx, 1) * rndPosAmt;
          pos.z += clonerRandomJitter(rndSeed, rndIdx, 2) * rndPosAmt;
        }
        const newId = cloneEntryAt(src, pos);
        const e = sceneObjects.get(newId);
        if (e) {
          if (align) {
            const tan = curve.getTangentAt(Math.min(1, Math.max(0, t))).normalize();
            if (Math.abs(tan.dot(upRef)) < 0.999) {
              e.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tan);
            }
          }
          e.clonerCloneIndex = rndIdx;
          e.clonerCloneTotal = count;
          if (rndRotAmt) {
            e.mesh.rotation.x += clonerRandomJitter(rndSeed, rndIdx, 3) * rndRotAmt;
            e.mesh.rotation.y += clonerRandomJitter(rndSeed, rndIdx, 4) * rndRotAmt;
            e.mesh.rotation.z += clonerRandomJitter(rndSeed, rndIdx, 5) * rndRotAmt;
          }
          if (rndScaleAmt) e.mesh.scale.multiplyScalar(clonerChildScaleFactor(clonerEntry, e));
          clonerEntry.mesh.attach(e.mesh);
          e.parentId = clonerEntry.id;
          clonerEntry.clonerChildIds.push(newId);
          rndIdx++;
        }
      }
    }
  } else if (mode === 'object') {
    const targetObj = clonerEntry.clonerObjId != null ? sceneObjects.get(clonerEntry.clonerObjId) : null;
    if (targetObj && targetObj.mesh) {
      const distMode = clonerEntry.clonerObjDist || 'vertices';
      const align = clonerEntry.clonerObjAlign !== false;
      const offsetMm = clonerEntry.clonerObjOffset || 0;
      const anchors = sampleMeshClonerAnchors(targetObj.mesh, count + 1, distMode, offsetMm);
      if (anchors.length > 0) {
        const upRef = new THREE.Vector3(0, 1, 0);
        const parentWorldQuat = new THREE.Quaternion();
        clonerEntry.mesh.getWorldQuaternion(parentWorldQuat);
        const parentWorldQuatInv = parentWorldQuat.clone().invert();
        const baseLocalQuat = src.mesh.quaternion.clone();
        const baseWorldQuat = parentWorldQuat.clone().multiply(baseLocalQuat);

        for (let i = 1; i < anchors.length; i++) {
          const anc = anchors[i];
          const pos = anc.position.clone();
          if (rndPosAmt) {
            pos.x += clonerRandomJitter(rndSeed, rndIdx, 0) * rndPosAmt;
            pos.y += clonerRandomJitter(rndSeed, rndIdx, 1) * rndPosAmt;
            pos.z += clonerRandomJitter(rndSeed, rndIdx, 2) * rndPosAmt;
          }
          const newId = cloneEntryAt(src, pos);
          const e = sceneObjects.get(newId);
          if (e) {
            if (align) {
              const qWorld = new THREE.Quaternion().setFromUnitVectors(upRef, anc.normal).multiply(baseWorldQuat);
              e.mesh.quaternion.copy(qWorld);
            }
            e.clonerCloneIndex = rndIdx;
            e.clonerCloneTotal = Math.max(1, anchors.length - 1);
            if (rndRotAmt) {
              e.mesh.rotation.x += clonerRandomJitter(rndSeed, rndIdx, 3) * rndRotAmt;
              e.mesh.rotation.y += clonerRandomJitter(rndSeed, rndIdx, 4) * rndRotAmt;
              e.mesh.rotation.z += clonerRandomJitter(rndSeed, rndIdx, 5) * rndRotAmt;
            }
            if (rndScaleAmt) e.mesh.scale.multiplyScalar(clonerChildScaleFactor(clonerEntry, e));
            clonerEntry.mesh.attach(e.mesh);
            e.parentId = clonerEntry.id;
            clonerEntry.clonerChildIds.push(newId);
            rndIdx++;
          }
        }
        // Place original source in anchor slot 0 after clones copy unrotated base
        const anc0 = anchors[0];
        src.mesh.position.copy(clonerEntry.mesh.worldToLocal(anc0.position.clone()));
        if (align) {
          const qWorld0 = new THREE.Quaternion().setFromUnitVectors(upRef, anc0.normal).multiply(baseWorldQuat);
          src.mesh.quaternion.copy(parentWorldQuatInv.clone().multiply(qWorld0));
        }
      }
    }
  }
}

// Cada cuadro (60x por segundo): mueve/rota/escala/recolorea los hijos ya
// creados de un clonador para que sigan al objeto original en vivo, sin
// tocar clonerChildIds ni recrear nada -- eso es trabajo de updateClonerLive()
// y solo debe pasar cuando el usuario cambia un parametro propio del
// clonador (cantidad, separacion, radio, modo, rotar copias).
// Como el original y todas las copias son hermanos dentro del mismo Null
// (ver groupIds), basta con comparar la posicion/rotacion LOCAL del
// original contra la que tenia el cuadro anterior y aplicar esa misma
// diferencia a cada copia -- así se respeta la formula de cada modo
// (lineal/circular/cuadricula) sin tener que repetirla aqui.
function syncClonerChildrenLive(clonerEntry) {
  const src = sceneObjects.get(clonerEntry.clonerSourceId);
  if (!src || !clonerEntry.clonerChildIds || !clonerEntry.clonerChildIds.length) {
    clonerEntry._lastSrcPos = null;
    clonerEntry._lastSrcRot = null;
    return;
  }

  const curPos = src.mesh.position;
  const curRot = src.mesh.rotation;

  if (clonerEntry.clonerMode === 'corners') {
    // Siempre pegadas a las esquinas, aunque la base cambie de tamaño o lugar
    placeCornerCopies(clonerEntry);
  } else if (!clonerEntry._lastSrcPos) {
    // Primera vez que vemos este clonador (o recien reconstruido): solo
    // guardamos la base, sin mover nada, para no dar un salto visual.
    clonerEntry._lastSrcPos = curPos.clone();
    clonerEntry._lastSrcRot = { x: curRot.x, y: curRot.y, z: curRot.z };
  } else {
    const dx = curPos.x - clonerEntry._lastSrcPos.x;
    const dy = curPos.y - clonerEntry._lastSrcPos.y;
    const dz = curPos.z - clonerEntry._lastSrcPos.z;
    const drx = curRot.x - clonerEntry._lastSrcRot.x;
    const dry = curRot.y - clonerEntry._lastSrcRot.y;
    const drz = curRot.z - clonerEntry._lastSrcRot.z;
    if (dx || dy || dz || drx || dry || drz) {
      clonerEntry.clonerChildIds.forEach(cid => {
        const c = sceneObjects.get(cid);
        if (!c) return;
        c.mesh.position.x += dx; c.mesh.position.y += dy; c.mesh.position.z += dz;
        if (clonerEntry.clonerMode === 'circular') {
          if (drx || dry || drz) orientRingCopy(clonerEntry, src, c);
        } else {
          c.mesh.rotation.x += drx; c.mesh.rotation.y += dry; c.mesh.rotation.z += drz;
        }
      });
      // El punto de partida del Clonador se corre igual, para que rearmar
      // las copias no devuelva la original a donde estaba antes.
      const mode = clonerEntry.clonerMode, o = clonerEntry.clonerOriginLocal;
      if (o && mode !== 'spline' && mode !== 'object') {
        clonerEntry.clonerOriginLocal = { x: o.x + dx, y: o.y + dy, z: o.z + dz };
        const e0 = src.mesh.rotation.clone();
        if (mode === 'grid') e0[clonerEntry.gridRotAxis || 'y'] -= (clonerEntry.gridRotDeg || 0) * Math.PI / 180;
        clonerEntry.clonerOriginQuat = new THREE.Quaternion().setFromEuler(e0).toArray();
      }
      clonerEntry._lastSrcPos.set(curPos.x, curPos.y, curPos.z);
      clonerEntry._lastSrcRot.x = curRot.x; clonerEntry._lastSrcRot.y = curRot.y; clonerEntry._lastSrcRot.z = curRot.z;
    }
  }

  // La escala y el material nunca tienen un offset distinto por copia
  // (cloneEntryAt siempre copia el material y la escala tal cual del
  // original al crear), asi que un copiado directo cada cuadro es exacto
  // y mas simple que llevar otra diferencia acumulada. Una Calcomania
  // extruida tiene DOS materiales (frente y lados, ver applyDecalExtrusion)
  // en vez de uno solo -- se emparejan por indice (front<->front,
  // side<->side) para que cada uno mantenga su PROPIO color.
  const srcMats = src.mesh.material ? (Array.isArray(src.mesh.material) ? src.mesh.material : [src.mesh.material]) : [];
  clonerEntry.clonerChildIds.forEach(cid => {
    const c = sceneObjects.get(cid);
    if (!c) return;
    c.mesh.scale.copy(src.mesh.scale).multiplyScalar(clonerChildScaleFactor(clonerEntry, c));
    c.stickers = src.stickers;
    c.bevelLook = src.bevelLook;
    c.sideLook = src.sideLook;
    if (!srcMats.length || !c.mesh.material) return;
    const dstMats = Array.isArray(c.mesh.material) ? c.mesh.material : [c.mesh.material];
    for (let i = 0; i < srcMats.length && i < dstMats.length; i++) {
      const sm = srcMats[i], dm = dstMats[i];
      dm.color.copy(sm.color);
      dm.roughness = sm.roughness;
      dm.metalness = sm.metalness;
      dm.opacity = sm.opacity;
      if ('clearcoat' in dm && 'clearcoat' in sm) dm.clearcoat = sm.clearcoat;
      if ('transmission' in dm && 'transmission' in sm) {
        dm.transmission = sm.transmission;
        dm.ior = sm.ior;
        dm.thickness = sm.thickness;
      }
      if (dm.emissive && sm.emissive) {
        dm.emissive.copy(sm.emissive);
        dm.emissiveIntensity = sm.emissiveIntensity;
      }
      if (dm.map !== sm.map) { dm.map = sm.map; dm.needsUpdate = true; }
      if (dm.bumpMap !== sm.bumpMap) { dm.bumpMap = sm.bumpMap; dm.bumpScale = sm.bumpScale; dm.needsUpdate = true; }
      dm.transparent = !!sm.map || sm.opacity < 1.0 || (sm.transmission || 0) > 0;
      dm.wireframe = sm.wireframe;
    }
  });
}

// ---- Modo "4 esquinas" ----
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
  const srcBox = entryWorldBox(src, true);
  let best = null;
  cornerBaseCandidates(srcId).forEach(e => {
    const fit = measureCorners(e.mesh, meshes);
    if (!fit.fits) return;
    const box = entryWorldBox(e, true);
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

function getActiveCloner() {
  if (selectedId == null) return null;
  const entry = sceneObjects.get(selectedId);
  if (!entry) return null;
  if (entry.clonerMode != null) return entry;
  if (entry.parentId) {
    const p = sceneObjects.get(entry.parentId);
    if (p && p.clonerMode != null) return p;
  }
  return null;
}

const clonerModeSelect = document.getElementById('clonerModeSelect');
const clonerCountInput = document.getElementById('clonerCountInput');
const clonerCountVal = document.getElementById('clonerCountVal');
const clonerSepX = document.getElementById('clonerSepX');
const clonerSepY = document.getElementById('clonerSepY');
const clonerSepZ = document.getElementById('clonerSepZ');
const clonerRadiusInput = document.getElementById('clonerRadiusInput');
const clonerRadiusVal = document.getElementById('clonerRadiusVal');
const clonerRotCheck = document.getElementById('clonerRotCheck');
const clonerRotAxisSelect = document.getElementById('clonerRotAxisSelect');
const clonerGridXInput = document.getElementById('clonerGridXInput');
const clonerGridYInput = document.getElementById('clonerGridYInput');
const clonerGridZInput = document.getElementById('clonerGridZInput');
const clonerGridSepXInput = document.getElementById('clonerGridSepXInput');
const clonerGridSepYInput = document.getElementById('clonerGridSepYInput');
const clonerGridSepZInput = document.getElementById('clonerGridSepZInput');
const clonerGridRotInput = document.getElementById('clonerGridRotInput');
const clonerGridRotVal = document.getElementById('clonerGridRotVal');
const clonerGridRotAxisSelect = document.getElementById('clonerGridRotAxisSelect');
const clonerBakeBtn = document.getElementById('clonerBakeBtn');

if (clonerModeSelect) {
  clonerModeSelect.addEventListener('change', () => {
    const cloner = getActiveCloner();
    if (!cloner) return;
    if (clonerModeSelect.value === 'corners') {
      if (switchToCorners(cloner)) selectObject(cloner.id);
      else clonerModeSelect.value = cloner.clonerMode;
      return;
    }
    cloner.clonerMode = clonerModeSelect.value;
    renderCornerClonerRow(cloner);
    const clonerLinearRow = document.getElementById('clonerLinearRow');
    const clonerCircularRow = document.getElementById('clonerCircularRow');
    const clonerGridRow = document.getElementById('clonerGridRow');
    const clonerSplineRow = document.getElementById('clonerSplineRow');
    const clonerObjectRow = document.getElementById('clonerObjectRow');
    if (clonerLinearRow) clonerLinearRow.style.display = cloner.clonerMode === 'linear' ? 'flex' : 'none';
    if (clonerCircularRow) clonerCircularRow.style.display = cloner.clonerMode === 'circular' ? 'flex' : 'none';
    if (clonerGridRow) clonerGridRow.style.display = cloner.clonerMode === 'grid' ? 'flex' : 'none';
    if (clonerSplineRow) clonerSplineRow.style.display = cloner.clonerMode === 'spline' ? 'flex' : 'none';
    if (clonerObjectRow) clonerObjectRow.style.display = cloner.clonerMode === 'object' ? 'flex' : 'none';
    if (cloner.clonerMode === 'grid') {
      if (cloner.gridX == null) cloner.gridX = 3;
      if (cloner.gridY == null) cloner.gridY = 1;
      if (cloner.gridZ == null) cloner.gridZ = 3;
      if (cloner.gridSepX == null) cloner.gridSepX = (cloner.sepX > 0 ? cloner.sepX : 80);
      if (cloner.gridSepY == null) cloner.gridSepY = (cloner.sepY > 0 ? cloner.sepY : 80);
      if (cloner.gridSepZ == null) cloner.gridSepZ = (cloner.sepZ > 0 ? cloner.sepZ : 80);
      cloner.clonerCount = Math.max(0, cloner.gridX * cloner.gridY * cloner.gridZ - 1);
      if (clonerGridXInput) clonerGridXInput.value = cloner.gridX;
      if (clonerGridYInput) clonerGridYInput.value = cloner.gridY;
      if (clonerGridZInput) clonerGridZInput.value = cloner.gridZ;
      if (clonerGridSepXInput) clonerGridSepXInput.value = cloner.gridSepX;
      if (clonerGridSepYInput) clonerGridSepYInput.value = cloner.gridSepY;
      if (clonerGridSepZInput) clonerGridSepZInput.value = cloner.gridSepZ;
    } else if (cloner.clonerMode === 'linear') {
      if (cloner.sepX == null) cloner.sepX = 80;
      if (cloner.sepY == null) cloner.sepY = 0;
      if (cloner.sepZ == null) cloner.sepZ = 0;
      if (clonerSepX) clonerSepX.value = cloner.sepX;
      if (clonerSepY) clonerSepY.value = cloner.sepY;
      if (clonerSepZ) clonerSepZ.value = cloner.sepZ;
    } else if (cloner.clonerMode === 'circular') {
      if (cloner.radius == null) cloner.radius = 120;
      if (clonerRadiusInput) clonerRadiusInput.value = cloner.radius;
      if (clonerRadiusVal) clonerRadiusVal.textContent = cloner.radius;
    } else if (cloner.clonerMode === 'spline' && cloner.clonerSplineId == null) {
      const firstCurve = Array.from(sceneObjects.values()).find(c => c.splinePoints && c.splinePoints.length >= 2);
      if (firstCurve) cloner.clonerSplineId = firstCurve.id;
      const sel = document.getElementById('clonerSplineSelect');
      if (sel && firstCurve) sel.value = String(firstCurve.id);
    } else if (cloner.clonerMode === 'object') {
      const blockedIds = new Set(getSubtreeIds(cloner.id));
      const sel = document.getElementById('clonerObjSelect');
      if (sel) {
        sel.innerHTML = '<option value="">Elegir objeto destino...</option>';
        sceneObjects.forEach(cand => {
          if (blockedIds.has(cand.id) || !isSolidBooleanCandidate(cand) || cand.clonerMode) return;
          const opt = document.createElement('option');
          opt.value = String(cand.id);
          opt.textContent = getOutlinerDisplayName(cand);
          sel.appendChild(opt);
        });
      }
      if (cloner.clonerObjId == null) {
        const firstMesh = Array.from(sceneObjects.values()).find(c => !blockedIds.has(c.id) && isSolidBooleanCandidate(c) && !c.clonerMode);
        if (firstMesh) cloner.clonerObjId = firstMesh.id;
      }
      if (sel && cloner.clonerObjId != null) sel.value = String(cloner.clonerObjId);
      if (!cloner.clonerCount || cloner.clonerCount < 12) cloner.clonerCount = 36;
    }
    if (clonerCountInput) {
      const baseMax = cloner.clonerMode === 'object' ? 200 : 64;
      clonerCountInput.max = String(Math.max(baseMax, cloner.clonerCount || 3));
      clonerCountInput.value = cloner.clonerCount != null ? cloner.clonerCount : 3;
    }
    if (clonerCountVal) clonerCountVal.textContent = cloner.clonerCount != null ? cloner.clonerCount : 3;
    const modeLabel = cloner.clonerMode === 'grid' ? 'Cuadrícula' : cloner.clonerMode === 'circular' ? 'Circular' : cloner.clonerMode === 'spline' ? 'Sobre Curva' : cloner.clonerMode === 'object' ? 'Sobre Objeto' : 'Lineal';
    if (cloner.name) cloner.name = cloner.name.replace(/^🔁\s*(4 esquinas|Lineal|Circular|Cuadrícula|Sobre Curva|Sobre Objeto)/, `🔁 ${modeLabel}`);
    updateClonerLive(cloner);
    renderLayerList();
    pushHistory();
  });
}

const clonerObjSelectEl = document.getElementById('clonerObjSelect');
const clonerObjDistEl = document.getElementById('clonerObjDistSelect');
const clonerObjOffsetEl = document.getElementById('clonerObjOffsetInput');
const clonerObjOffsetValEl = document.getElementById('clonerObjOffsetVal');
const clonerObjAlignEl = document.getElementById('clonerObjAlignCheck');

if (clonerObjSelectEl) {
  clonerObjSelectEl.addEventListener('change', () => {
    const cloner = getActiveCloner();
    if (!cloner) return;
    cloner.clonerObjId = clonerObjSelectEl.value ? parseInt(clonerObjSelectEl.value, 10) : null;
    updateClonerLive(cloner);
    pushHistory();
  });
}
if (clonerObjDistEl) {
  clonerObjDistEl.addEventListener('change', () => {
    const cloner = getActiveCloner();
    if (!cloner) return;
    cloner.clonerObjDist = clonerObjDistEl.value;
    updateClonerLive(cloner);
    pushHistory();
  });
}
if (clonerObjOffsetEl) {
  clonerObjOffsetEl.addEventListener('input', () => {
    const cloner = getActiveCloner();
    if (!cloner) return;
    cloner.clonerObjOffset = parseFloat(clonerObjOffsetEl.value) || 0;
    if (clonerObjOffsetValEl) clonerObjOffsetValEl.textContent = cloner.clonerObjOffset;
    updateClonerLive(cloner);
  });
  clonerObjOffsetEl.addEventListener('change', () => pushHistory());
}
if (clonerObjAlignEl) {
  clonerObjAlignEl.addEventListener('change', () => {
    const cloner = getActiveCloner();
    if (!cloner) return;
    cloner.clonerObjAlign = clonerObjAlignEl.checked;
    updateClonerLive(cloner);
    pushHistory();
  });
}

const clonerSplineSelectEl = document.getElementById('clonerSplineSelect');
const clonerSplineAlignEl = document.getElementById('clonerSplineAlignCheck');
const clonerReseedBtn = document.getElementById('clonerReseedBtn');
if (clonerSplineSelectEl) {
  clonerSplineSelectEl.addEventListener('change', () => {
    const cloner = getActiveCloner();
    if (!cloner) return;
    cloner.clonerSplineId = clonerSplineSelectEl.value ? parseInt(clonerSplineSelectEl.value, 10) : null;
    updateClonerLive(cloner);
    pushHistory();
  });
}
if (clonerSplineAlignEl) {
  clonerSplineAlignEl.addEventListener('change', () => {
    const cloner = getActiveCloner();
    if (!cloner) return;
    cloner.clonerSplineAlign = clonerSplineAlignEl.checked;
    updateClonerLive(cloner);
    pushHistory();
  });
}
if (clonerReseedBtn) {
  clonerReseedBtn.addEventListener('click', () => {
    const cloner = getActiveCloner();
    if (!cloner) return;
    cloner.randomSeed = Math.floor(Math.random() * 1e9);
    updateClonerLive(cloner);
    pushHistory();
  });
}

if (subdivApplyBtn) {
  subdivApplyBtn.addEventListener('click', () => {
    if (selectedId == null) return;
    applySubdivisionSurface(sceneObjects.get(selectedId));
  });
}
[
  [boolUnionBtn, 'union'],
  [boolSubBtn, 'subtract'],
  [boolIntBtn, 'intersect']
].forEach(([btn, op]) => {
  if (!btn) return;
  btn.addEventListener('click', () => {
    if (selectedId == null) return;
    const entryA = sceneObjects.get(selectedId);
    const targetId = boolTargetSelect && boolTargetSelect.value ? parseInt(boolTargetSelect.value, 10) : null;
    const entryB = targetId != null ? sceneObjects.get(targetId) : null;
    const bool = boolContext(entryA);
    if (bool && !entryB) { // solo cambia la operacion
      bool.boolOp = op;
      pushHistory();
      selectObject(selectedId);
      return;
    }
    applyBooleanOp(entryA, entryB, op);
  });
});
[['boolReleaseBtn', releaseBoolean], ['boolFlattenBtn', flattenBoolean]].forEach(([id, fn]) => {
  document.getElementById(id).addEventListener('click', () => {
    const bool = selectedId != null ? boolContext(sceneObjects.get(selectedId)) : null;
    if (bool) fn(bool);
  });
});
if (loftApplyBtn) {
  loftApplyBtn.addEventListener('click', () => {
    if (selectedId == null) return;
    const entryA = sceneObjects.get(selectedId);
    const targetId = loftTargetSelect && loftTargetSelect.value ? parseInt(loftTargetSelect.value, 10) : null;
    const entryB = targetId != null ? sceneObjects.get(targetId) : null;
    applyLoftFromEntries([entryA, entryB]);
  });
}

// Cuadricula: filas/columnas/pisos propios (gridX/Y/Z) y su separacion
// (sepX/Y/Z, los mismos 3 campos que ya usa Lineal -- updateClonerLive() ya
// sabia leerlos para la grilla, solo faltaba poder tocarlos desde aca).
[clonerGridXInput, clonerGridYInput, clonerGridZInput].forEach((inp, idx) => {
  if (!inp) return;
  const keys = ['gridX', 'gridY', 'gridZ'];
  const mins = [1, 1, 1];
  inp.addEventListener('input', () => {
    const cloner = getActiveCloner();
    if (!cloner) return;
    cloner[keys[idx]] = Math.max(mins[idx], parseInt(inp.value) || mins[idx]);
    const gx = cloner.gridX || 3, gy = cloner.gridY || 1, gz = cloner.gridZ || 3;
    cloner.clonerCount = Math.max(0, gx * gy * gz - 1);
    if (clonerCountInput) {
      if (cloner.clonerCount > (parseInt(clonerCountInput.max, 10) || 36)) clonerCountInput.max = String(cloner.clonerCount);
      clonerCountInput.value = cloner.clonerCount;
    }
    if (clonerCountVal) clonerCountVal.textContent = cloner.clonerCount;
    updateClonerLive(cloner);
  });
  inp.addEventListener('change', () => pushHistory());
});

[clonerGridSepXInput, clonerGridSepYInput, clonerGridSepZInput].forEach((inp, idx) => {
  if (!inp) return;
  const keys = ['gridSepX', 'gridSepY', 'gridSepZ'];
  inp.addEventListener('input', () => {
    const cloner = getActiveCloner();
    if (!cloner) return;
    cloner[keys[idx]] = parseFloat(inp.value) || 0;
    updateClonerLive(cloner);
  });
  inp.addEventListener('change', () => pushHistory());
});

if (clonerCountInput) {
  clonerCountInput.addEventListener('input', () => {
    const cloner = getActiveCloner();
    if (!cloner) return;
    const raw = parseInt(clonerCountInput.value, 10);
    const val = isNaN(raw) ? 3 : Math.max(0, raw);
    cloner.clonerCount = val;
    if (clonerCountVal) clonerCountVal.textContent = val;
    if (cloner.clonerMode === 'grid') {
      let gx = cloner.gridX || 3, gy = cloner.gridY || 1, gz = cloner.gridZ || 3;
      if (val > gx * gy * gz - 1) {
        // Expande X y Z automáticamente si se sube la cantidad más allá del tamaño actual de la grilla
        const perFloor = Math.ceil((val + 1) / gy);
        gx = Math.max(gx, Math.ceil(Math.sqrt(perFloor)));
        gz = Math.max(gz, Math.ceil(perFloor / gx));
        cloner.gridX = gx;
        cloner.gridZ = gz;
        if (clonerGridXInput) clonerGridXInput.value = gx;
        if (clonerGridZInput) clonerGridZInput.value = gz;
      }
    }
    updateClonerLive(cloner);
  });
  clonerCountInput.addEventListener('change', () => pushHistory());
}

[clonerSepX, clonerSepY, clonerSepZ].forEach((inp, idx) => {
  if (!inp) return;
  const keys = ['sepX', 'sepY', 'sepZ'];
  inp.addEventListener('input', () => {
    const cloner = getActiveCloner();
    if (!cloner) return;
    cloner[keys[idx]] = parseFloat(inp.value) || 0;
    updateClonerLive(cloner);
  });
  inp.addEventListener('change', () => pushHistory());
});

// Efector Aleatorio: 3 sliders (posicion / rotacion / escala) que agregan
// variacion aleatoria (pero determinista, ver clonerRandomJitter mas
// arriba) por copia -- pedido de Andres tras ver el "Random Effector" del
// proyecto de referencia Cinema 4D Web. En 0 (por defecto) no cambia nada
// del comportamiento de siempre.
const clonerRandomPosInput = document.getElementById('clonerRandomPosInput');
const clonerRandomPosVal = document.getElementById('clonerRandomPosVal');
const clonerRandomRotInput = document.getElementById('clonerRandomRotInput');
const clonerRandomRotVal = document.getElementById('clonerRandomRotVal');
const clonerRandomScaleInput = document.getElementById('clonerRandomScaleInput');
const clonerRandomScaleVal = document.getElementById('clonerRandomScaleVal');
[
  [clonerRandomPosInput, clonerRandomPosVal, 'randomPos'],
  [clonerRandomRotInput, clonerRandomRotVal, 'randomRot'],
  [clonerRandomScaleInput, clonerRandomScaleVal, 'randomScale']
].forEach(([inp, out, key]) => {
  if (!inp) return;
  inp.addEventListener('input', () => {
    const cloner = getActiveCloner();
    if (!cloner) return;
    cloner[key] = parseFloat(inp.value) || 0;
    if (out) out.textContent = cloner[key];
    updateClonerLive(cloner);
  });
  inp.addEventListener('change', () => pushHistory());
});

// Escala Progresiva (sept. 2026): checkbox "Progresivo" que cambia el
// significado del slider "Escala Aleatoria" de arriba -- de "variacion al
// azar por copia" a "rango de una rampa pareja grande->chico" (o al reves,
// con "Invertir"). Reconstruye el clonador entero (updateClonerLive) porque
// el reparto de la rampa depende de CUANTAS copias hay en total, no solo del
// valor del slider.
const clonerScaleProgressiveInput = document.getElementById('clonerScaleProgressiveInput');
const clonerScaleProgressiveInvertInput = document.getElementById('clonerScaleProgressiveInvertInput');
const clonerScaleInvertLabel = document.getElementById('clonerScaleInvertLabel');
const clonerScaleLabelText = document.getElementById('clonerScaleLabelText');
if (clonerScaleProgressiveInput) {
  clonerScaleProgressiveInput.addEventListener('change', () => {
    const cloner = getActiveCloner();
    if (!cloner) return;
    cloner.scaleProgressive = clonerScaleProgressiveInput.checked;
    if (clonerScaleInvertLabel) clonerScaleInvertLabel.style.display = cloner.scaleProgressive ? 'flex' : 'none';
    if (clonerScaleLabelText) clonerScaleLabelText.textContent = cloner.scaleProgressive ? 'Rango de Escala (Progresivo)' : 'Escala Aleatoria';
    updateClonerLive(cloner);
    pushHistory();
  });
}
if (clonerScaleProgressiveInvertInput) {
  clonerScaleProgressiveInvertInput.addEventListener('change', () => {
    const cloner = getActiveCloner();
    if (!cloner) return;
    cloner.scaleProgressiveInvert = clonerScaleProgressiveInvertInput.checked;
    updateClonerLive(cloner);
    pushHistory();
  });
}

const latheSegmentsInput = document.getElementById('latheSegmentsInput');
const latheSegmentsVal = document.getElementById('latheSegmentsVal');
if (latheSegmentsInput) {
  latheSegmentsInput.addEventListener('input', () => {
    if (selectedId == null) return;
    const entry = sceneObjects.get(selectedId);
    if (!entry || entry.kind !== 'lathe') return;
    const segs = parseInt(latheSegmentsInput.value) || 32;
    if (latheSegmentsVal) latheSegmentsVal.textContent = segs;
    applyLathe(entry, segs);
  });
  latheSegmentsInput.addEventListener('change', () => pushHistory());
}

// "🔘 Tapas" -- ver applyLathe/buildLatheCapGeometry: si el perfil de la
// curva no toca el eje de Revolucion (radio > 0) en la punta de abajo o de
// arriba, esa punta queda como un circulo ABIERTO (un aro hueco por dentro,
// no un solido) salvo que se cierre con un disco chato -- igual que las
// tapas de Inicio/Fin de un Lathe NURBS en Cinema4D (activadas por defecto
// ahi tambien). Reportado por Andres comparando con una captura de
// Cinema4D del mismo proyecto.
const latheCapsCheck = document.getElementById('latheCapsCheck');
if (latheCapsCheck) latheCapsCheck.addEventListener('change', () => {
  if (selectedId == null) return;
  const entry = sceneObjects.get(selectedId);
  if (!entry || entry.kind !== 'lathe') return;
  entry.latheCaps = latheCapsCheck.checked;
  applyLathe(entry, entry.latheSegments);
  pushHistory();
});

const tubeRootRadiusInput = document.getElementById('tubeRootRadiusInput');
const tubeRootRadiusVal = document.getElementById('tubeRootRadiusVal');
const tubeTipRadiusInput = document.getElementById('tubeTipRadiusInput');
const tubeTipRadiusVal = document.getElementById('tubeTipRadiusVal');
const tubeRadialSegInput = document.getElementById('tubeRadialSegInput');
const tubeRadialSegVal = document.getElementById('tubeRadialSegVal');

function liveTubeUpdate() {
  if (selectedId == null) return;
  const entry = sceneObjects.get(selectedId);
  if (!entry || entry.kind !== 'tube') return;
  const root = parseFloat(tubeRootRadiusInput.value) || 0.5;
  const tip = parseFloat(tubeTipRadiusInput.value) || 0.5;
  const segs = parseInt(tubeRadialSegInput.value) || TUBE_DEFAULT_RADIAL_SEGMENTS;
  if (tubeRootRadiusVal) tubeRootRadiusVal.textContent = root;
  if (tubeTipRadiusVal) tubeTipRadiusVal.textContent = tip;
  if (tubeRadialSegVal) tubeRadialSegVal.textContent = segs;
  applyTube(entry, root, tip, segs);
}
[tubeRootRadiusInput, tubeTipRadiusInput, tubeRadialSegInput].forEach(inp => {
  if (!inp) return;
  inp.addEventListener('input', liveTubeUpdate);
  inp.addEventListener('change', () => pushHistory());
});

const extrudeDepthInput = document.getElementById('extrudeDepthInput');
const extrudeDepthVal = document.getElementById('extrudeDepthVal');
const extrudeBevelCheck = document.getElementById('extrudeBevelCheck');
const extrudeBevelSizeInput = document.getElementById('extrudeBevelSizeInput');
const extrudeBevelSizeVal = document.getElementById('extrudeBevelSizeVal');

function liveExtrudeUpdate() {
  if (selectedId == null) return;
  const entry = sceneObjects.get(selectedId);
  if (!entry || entry.kind !== 'extrude') return;
  const depth = parseFloat(extrudeDepthInput.value) || 1;
  const bevel = !!extrudeBevelCheck.checked;
  const bsize = parseFloat(extrudeBevelSizeInput.value) || 0;
  if (extrudeDepthVal) extrudeDepthVal.textContent = depth;
  if (extrudeBevelSizeVal) extrudeBevelSizeVal.textContent = bsize;
  applyExtrude(entry, depth, bevel, bsize);
}
[extrudeDepthInput, extrudeBevelCheck, extrudeBevelSizeInput].forEach(inp => {
  if (!inp) return;
  inp.addEventListener('input', liveExtrudeUpdate);
  inp.addEventListener('change', () => pushHistory());
});

// --- Texto 3D: contenido, tipografia, tamaño, profundidad, bisel (todo en vivo) ---
const textContentInput = document.getElementById('textContentInput');
const textFontSelect = document.getElementById('textFontSelect');
const textSizeInput = document.getElementById('textSizeInput');
const textSizeVal = document.getElementById('textSizeVal');
const textDepthInput = document.getElementById('textDepthInput');
const textDepthVal = document.getElementById('textDepthVal');
const textBevelCheck = document.getElementById('textBevelCheck');
const textBevelSizeInput = document.getElementById('textBevelSizeInput');
const textBevelSizeVal = document.getElementById('textBevelSizeVal');

function liveTextUpdate() {
  if (selectedId == null) return;
  const entry = sceneObjects.get(selectedId);
  if (!entry || entry.kind !== 'text') return;
  entry.text = textContentInput.value || '';
  entry.textSize = parseFloat(textSizeInput.value) || 1;
  entry.textDepth = parseFloat(textDepthInput.value) || 0.1;
  entry.textBevel = !!textBevelCheck.checked;
  entry.textBevelSize = parseFloat(textBevelSizeInput.value) || 0;
  if (textSizeVal) textSizeVal.textContent = entry.textSize;
  if (textDepthVal) textDepthVal.textContent = entry.textDepth;
  if (textBevelSizeVal) textBevelSizeVal.textContent = entry.textBevelSize;
  rebuildTextGeometry(entry);
  updateHandles(entry.id);
}
[textContentInput, textSizeInput, textDepthInput, textBevelCheck, textBevelSizeInput].forEach(inp => {
  if (!inp) return;
  inp.addEventListener('input', liveTextUpdate);
  inp.addEventListener('change', () => pushHistory());
});
if (textFontSelect) {
  textFontSelect.addEventListener('change', () => {
    if (selectedId == null) return;
    const entry = sceneObjects.get(selectedId);
    if (!entry || entry.kind !== 'text') return;
    const key = textFontSelect.value;
    const entryId = entry.id;
    entry.fontKey = key;
    loadFont(key).then(() => {
      // Puede que el usuario ya haya cambiado de seleccion o de fuente para
      // cuando la tipografia termina de cargar -- se vuelve a buscar la
      // MISMA figura por su id (no por "selectedId", que puede haber
      // cambiado) y se confirma que siga pidiendo esta fuente, para no
      // pisar otra figura ni una eleccion mas nueva del usuario.
      const stillEntry = sceneObjects.get(entryId);
      if (stillEntry && stillEntry.kind === 'text' && stillEntry.fontKey === key) {
        rebuildTextGeometry(stillEntry);
        updateHandles(stillEntry.id);
      }
    });
    pushHistory();
  });
}

// "Adaptar a Curva": elegir el objetivo (u ninguno, para volver a texto
// recto) muestra/oculta los controles de abajo y rearma las letras.
const textSplineTargetSelect = document.getElementById('textSplineTargetSelect');
if (textSplineTargetSelect) {
  textSplineTargetSelect.addEventListener('change', () => {
    if (selectedId == null) return;
    const entry = sceneObjects.get(selectedId);
    if (!entry || entry.kind !== 'text') return;
    const val = textSplineTargetSelect.value;
    entry.textSplineTargetId = val ? parseInt(val, 10) : null;
    rebuildTextGeometry(entry);
    updateHandles(entry.id);
    selectObject(entry.id); // refresca el panel (muestra/oculta textSplineParamsRow)
    pushHistory();
  });
}

function liveTextSplineUpdate() {
  if (selectedId == null) return;
  const entry = sceneObjects.get(selectedId);
  if (!entry || entry.kind !== 'text' || entry.textSplineTargetId == null) return;
  const letterCountEl = document.getElementById('textLetterCountInput');
  const letterCountVal = document.getElementById('textLetterCountVal');
  const startPercentEl = document.getElementById('textStartPercentInput');
  const startPercentVal = document.getElementById('textStartPercentVal');
  const coveragePercentEl = document.getElementById('textCoveragePercentInput');
  const coveragePercentVal = document.getElementById('textCoveragePercentVal');
  const alignEl = document.getElementById('textAlignToTangentCheck');
  const flipEl = document.getElementById('textFlipUpCheck');
  const reverseEl = document.getElementById('textReverseDirectionCheck');
  const tiltEl = document.getElementById('textTiltDegInput');
  const tiltVal = document.getElementById('textTiltDegVal');
  if (letterCountEl) entry.textLetterCount = parseInt(letterCountEl.value, 10) || 1;
  if (startPercentEl) entry.textStartPercent = parseFloat(startPercentEl.value) || 0;
  if (coveragePercentEl) entry.textCoveragePercent = parseFloat(coveragePercentEl.value) || 1;
  if (alignEl) entry.textAlignToTangent = !!alignEl.checked;
  if (flipEl) entry.textFlipUp = !!flipEl.checked;
  if (reverseEl) entry.textReverseDirection = !!reverseEl.checked;
  if (tiltEl) entry.textTiltDeg = parseFloat(tiltEl.value) || 0;
  if (letterCountVal) letterCountVal.textContent = entry.textLetterCount;
  if (startPercentVal) startPercentVal.textContent = entry.textStartPercent;
  if (coveragePercentVal) coveragePercentVal.textContent = entry.textCoveragePercent;
  if (tiltVal) tiltVal.textContent = entry.textTiltDeg;
  rebuildTextGeometry(entry);
  updateHandles(entry.id);
}
[
  'textLetterCountInput', 'textStartPercentInput', 'textCoveragePercentInput',
  'textAlignToTangentCheck', 'textFlipUpCheck', 'textReverseDirectionCheck', 'textTiltDegInput'
].forEach(elId => {
  const inp = document.getElementById(elId);
  if (!inp) return;
  inp.addEventListener('input', liveTextSplineUpdate);
  inp.addEventListener('change', () => pushHistory());
});

if (clonerRadiusInput) {
  clonerRadiusInput.addEventListener('input', () => {
    const cloner = getActiveCloner();
    if (!cloner) return;
    cloner.radius = parseFloat(clonerRadiusInput.value) || 120;
    if (clonerRadiusVal) clonerRadiusVal.textContent = cloner.radius;
    updateClonerLive(cloner);
  });
  clonerRadiusInput.addEventListener('change', () => pushHistory());
}

if (clonerRotCheck) {
  clonerRotCheck.addEventListener('change', () => {
    const cloner = getActiveCloner();
    if (!cloner) return;
    cloner.rotCopies = clonerRotCheck.checked;
    updateClonerLive(cloner);
    pushHistory();
  });
}

if (clonerRotAxisSelect) {
  clonerRotAxisSelect.addEventListener('change', () => {
    const cloner = getActiveCloner();
    if (!cloner) return;
    cloner.clonerRotAxis = clonerRotAxisSelect.value;
    updateClonerLive(cloner);
    pushHistory();
  });
}

if (clonerGridRotInput) {
  clonerGridRotInput.addEventListener('input', () => {
    const cloner = getActiveCloner();
    if (!cloner) return;
    cloner.gridRotDeg = parseFloat(clonerGridRotInput.value) || 0;
    if (clonerGridRotVal) clonerGridRotVal.textContent = cloner.gridRotDeg;
    updateClonerLive(cloner);
  });
  clonerGridRotInput.addEventListener('change', () => pushHistory());
}

if (clonerGridRotAxisSelect) {
  clonerGridRotAxisSelect.addEventListener('change', () => {
    const cloner = getActiveCloner();
    if (!cloner) return;
    cloner.gridRotAxis = clonerGridRotAxisSelect.value;
    updateClonerLive(cloner);
    pushHistory();
  });
}

if (clonerBakeBtn) {
  clonerBakeBtn.addEventListener('click', () => {
    const cloner = getActiveCloner();
    if (!cloner) return;
    convertGeneratorToPieces(cloner);
  });
}

['symRemoveBtn', 'clonerRemoveBtn'].forEach(btnId => {
  const btn = document.getElementById(btnId);
  if (btn) btn.addEventListener('click', () => {
    if (selectedId == null) return;
    const entry = sceneObjects.get(selectedId);
    const gen = isGenerator(entry) ? entry : sceneObjects.get(entry.parentId);
    if (isGenerator(gen)) dissolveGenerator(gen);
  });
});

const cloneSymBtn = document.getElementById('cloneSymBtn');
if (cloneSymBtn) {
  cloneSymBtn.addEventListener('click', () => {
    if (selectedId != null) cloneObjectSymmetry(selectedId);
  });
}

const deleteObjBtn = document.getElementById('deleteObjBtn');
if (deleteObjBtn) {
  deleteObjBtn.addEventListener('click', () => {
    deleteSelection();
  });
}

shadowToggle.addEventListener('change', () => {
  renderer.shadowMap.enabled = shadowToggle.checked;
});

// --- Entorno / HDRI ---
// Nota: el HDRI cargado vive solo en memoria durante esta sesión -- no se
// guarda como parte del diseño en "Guardar diseño" (el archivo .hdr puede
// pesar varios MB, demasiado para el localStorage que usa esta app). Al
// abrir un diseño guardado, hay que volver a cargar el HDRI si se quiere.
const hdriFileInput = document.getElementById('hdriFileInput');
const hdriControlsRow = document.getElementById('hdriControlsRow');
const hdriIntensityInput = document.getElementById('hdriIntensityInput');
const hdriIntensityVal = document.getElementById('hdriIntensityVal');
const hdriBackgroundCheck = document.getElementById('hdriBackgroundCheck');
const hdriClearBtn = document.getElementById('hdriClearBtn');
const hdriLoadingMsg = document.getElementById('hdriLoadingMsg');
const hdriLoader = new HDRLoader();

const studioEnvSelect = document.getElementById('studioEnvSelect');
const studioEnvIntensityInput = document.getElementById('studioEnvIntensityInput');
const studioEnvIntensityVal = document.getElementById('studioEnvIntensityVal');
const studioEnvRotInput = document.getElementById('studioEnvRotInput');
const studioEnvRotVal = document.getElementById('studioEnvRotVal');

if (studioEnvSelect) {
  STUDIO_ENVS.forEach(([key, label]) => {
    const opt = document.createElement('option');
    opt.value = key;
    opt.textContent = label;
    studioEnvSelect.appendChild(opt);
  });
  studioEnvSelect.value = 'studio';
}

function applyStudioEnv(presetKey = 'studio') {
  if (currentEnvRenderTarget) return; // Custom .hdr overrides studio until cleared
  if (currentStudioRenderTarget) {
    currentStudioRenderTarget.dispose();
    currentStudioRenderTarget = null;
  }
  if (!presetKey || presetKey === 'none') {
    scene.environment = null;
    return;
  }
  const rt = createStudioEnvTexture(pmremGenerator, presetKey);
  if (rt) {
    currentStudioRenderTarget = rt;
    scene.environment = rt.texture;
    const inten = studioEnvIntensityInput ? parseFloat(studioEnvIntensityInput.value) : 1.15;
    if ('environmentIntensity' in scene) scene.environmentIntensity = Number.isFinite(inten) ? inten : 1.15;
    const deg = studioEnvRotInput ? parseFloat(studioEnvRotInput.value) || 0 : 0;
    if ('environmentRotation' in scene) scene.environmentRotation.y = THREE.MathUtils.degToRad(deg);
  }
}

if (studioEnvSelect) {
  studioEnvSelect.addEventListener('change', () => {
    if (currentEnvRenderTarget) clearHDRI();
    applyStudioEnv(studioEnvSelect.value);
  });
}
if (studioEnvIntensityInput) {
  studioEnvIntensityInput.addEventListener('input', () => {
    const val = parseFloat(studioEnvIntensityInput.value);
    if (studioEnvIntensityVal) studioEnvIntensityVal.textContent = Number.isFinite(val) ? val.toFixed(2).replace(/\.00$/, '') : '1.15';
    if (!currentEnvRenderTarget && 'environmentIntensity' in scene) scene.environmentIntensity = Number.isFinite(val) ? val : 1.15;
  });
}
if (studioEnvRotInput) {
  studioEnvRotInput.addEventListener('input', () => {
    const deg = parseFloat(studioEnvRotInput.value) || 0;
    if (studioEnvRotVal) studioEnvRotVal.textContent = deg;
    if ('environmentRotation' in scene) scene.environmentRotation.y = THREE.MathUtils.degToRad(deg);
  });
}

// Activate default studio PBR reflections on startup so metals, chrome, gold and glass never render black
applyStudioEnv('studio');

let envSource = null; // el ambiente cargado, por si hay que calcular sus reflejos otra vez
let ownSky = null; // ambiente puesto desde una foto: tambien lo usa el Render
function clearHDRI() {
  envSource = null;
  ownSky = null;
  scene.background = null; // vuelve al color de fondo de siempre
  if (currentEnvRenderTarget) {
    currentEnvRenderTarget.dispose();
    currentEnvRenderTarget = null;
  }
  hdriControlsRow.style.display = 'none';
  applyStudioEnv(studioEnvSelect ? studioEnvSelect.value : 'studio');
}

async function loadHDRIFile(file) {
  hdriLoadingMsg.style.display = 'block';
  const url = URL.createObjectURL(file);
  try {
    const photo = !/\.hdr$/i.test(file.name);
    const texture = photo ? await new THREE.TextureLoader().loadAsync(url) : await hdriLoader.loadAsync(url);
    if (photo) {
      texture.colorSpace = THREE.SRGBColorSpace;
      const c = document.createElement('canvas');
      c.width = 1024; c.height = 512;
      const g = c.getContext('2d');
      g.drawImage(texture.image, 0, 0, 1024, 512);
      ownSky = { data: g.getImageData(0, 0, 1024, 512).data, width: 1024, height: 512 };
      hdriBackgroundCheck.checked = true;
    } else ownSky = null;
    texture.mapping = THREE.EquirectangularReflectionMapping;
    const renderTarget = pmremGenerator.fromEquirectangular(texture);
    envSource = texture;
    texture.dispose();
    if (currentEnvRenderTarget) currentEnvRenderTarget.dispose();
    currentEnvRenderTarget = renderTarget;
    scene.environment = renderTarget.texture;
    if ('environmentIntensity' in scene) scene.environmentIntensity = parseFloat(hdriIntensityInput.value);
    if (hdriBackgroundCheck.checked) scene.background = renderTarget.texture;
    hdriControlsRow.style.display = 'block';
  } catch (err) {
    console.error('No se pudo cargar el HDRI:', err);
    showToast('No se pudo cargar ese archivo como HDRI. ¿Es un archivo .hdr válido?', 'error');
  } finally {
    URL.revokeObjectURL(url);
    hdriLoadingMsg.style.display = 'none';
  }
}

hdriFileInput.addEventListener('change', () => {
  const file = hdriFileInput.files && hdriFileInput.files[0];
  if (file) loadHDRIFile(file);
  hdriFileInput.value = ''; // permite volver a elegir el MISMO archivo despues de "Quitar HDRI"
});

hdriIntensityInput.addEventListener('input', () => {
  hdriIntensityVal.textContent = hdriIntensityInput.value;
  if ('environmentIntensity' in scene) scene.environmentIntensity = parseFloat(hdriIntensityInput.value);
});

hdriBackgroundCheck.addEventListener('change', () => {
  if (!currentEnvRenderTarget) return;
  scene.background = hdriBackgroundCheck.checked ? currentEnvRenderTarget.texture : null;
});

hdriClearBtn.addEventListener('click', clearHDRI);

function updateCanvasDimensions() {
  const w = wrap.clientWidth, h = wrap.clientHeight;
  if (w <= 0 || h <= 0) return;
  renderer.setSize(w, h);
  perspCam.aspect = w / h;
  perspCam.updateProjectionMatrix();
  if (typeof syncQuadrantCameras === 'function' && fourViewMode) {
    syncQuadrantCameras();
  }
}

// Observador automático de tamaño para expandir/contraer el canvas 3D fluidamente
if (window.ResizeObserver) {
  const ro = new ResizeObserver(() => updateCanvasDimensions());
  ro.observe(wrap);
}
window.addEventListener('resize', updateCanvasDimensions);

const headerToggleDockBtn = document.getElementById('headerToggleDockBtn');
function syncPanelToggleUI(collapsed) {
  toggleSidePanelBtn.textContent = collapsed ? '◀' : '▶';
  if (headerToggleDockBtn) headerToggleDockBtn.classList.toggle('active', !collapsed);
}

toggleSidePanelBtn.addEventListener('click', () => {
  const collapsed = rightPanel.classList.toggle('collapsed');
  document.body.classList.toggle('side-collapsed', collapsed);
  syncPanelToggleUI(collapsed);
  updateCanvasDimensions();
  setTimeout(updateCanvasDimensions, 220);
});
if (headerToggleDockBtn) {
  headerToggleDockBtn.addEventListener('click', () => toggleSidePanelBtn.click());
}

// --- Version comoda para celular ---
const panelBackdrop = document.getElementById('panelBackdrop');
if (panelBackdrop) {
  panelBackdrop.addEventListener('click', () => toggleSidePanelBtn.click());
}
if (window.innerWidth <= 720 && !rightPanel.classList.contains('collapsed')) {
  toggleSidePanelBtn.click();
}

const menuUndoBtn = document.getElementById('menuUndoBtn');
const menuRedoBtn = document.getElementById('menuRedoBtn');
if (menuUndoBtn) menuUndoBtn.addEventListener('click', () => undoBtn.click());
if (menuRedoBtn) menuRedoBtn.addEventListener('click', () => redoBtn.click());

// --- Lógica de Pestañas Móviles + Splitter Escritorio ---
const tabBtns = document.querySelectorAll('.tab-btn');
const outlinerPaneEl = document.getElementById('tabObjects');
const propertiesDockEl = document.getElementById('propertiesDock');

function activateRightMobileTab(targetId) {
  tabBtns.forEach(b => b.classList.toggle('active', b.dataset.tab === targetId));
  if (targetId === 'tabObjects') {
    if (outlinerPaneEl) outlinerPaneEl.classList.add('mobile-active');
    if (propertiesDockEl) propertiesDockEl.classList.remove('mobile-active');
  } else if (targetId === 'tabAttributes') {
    if (outlinerPaneEl) outlinerPaneEl.classList.remove('mobile-active');
    if (propertiesDockEl) propertiesDockEl.classList.add('mobile-active');
    if (activePropCategory === 'environment') setPropCategory('object');
  } else if (targetId === 'tabEnvironment') {
    if (outlinerPaneEl) outlinerPaneEl.classList.remove('mobile-active');
    if (propertiesDockEl) propertiesDockEl.classList.add('mobile-active');
    setPropCategory('environment');
  }
}

tabBtns.forEach(btn => {
  btn.addEventListener('click', () => activateRightMobileTab(btn.dataset.tab));
});

// --- Tablet: la Colección o las propiedades, cada una a todo el alto ---
// En pantallas táctiles (sobre 720px) la lista es un cuadrito de la columna.
// En el PC con mouse el panel sigue partido en dos.
const isTablet = /Android|iPad/i.test(navigator.userAgent) || window.matchMedia('(pointer: coarse)').matches;
function syncPanelRail() {
  document.body.classList.toggle('panel-rail', isTablet && window.innerWidth > 720);
}
syncPanelRail();
window.addEventListener('resize', syncPanelRail);
document.body.classList.add('panel-list'); // al abrir se ve la lista
document.getElementById('railListBtn').addEventListener('click', () => document.body.classList.add('panel-list'));

// Resizable splitter between Outliner and Properties
const panelSplitter = document.getElementById('panelSplitter');
if (panelSplitter && outlinerPaneEl && rightPanel) {
  panelSplitter.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    panelSplitter.setPointerCapture(e.pointerId);
    panelSplitter.classList.add('dragging');
    const panelRect = rightPanel.getBoundingClientRect();
    const onMove = (ev) => {
      const relY = ev.clientY - panelRect.top;
      const clamped = Math.max(150, Math.min(panelRect.height - 160, relY));
      outlinerPaneEl.style.height = clamped + 'px';
    };
    const onUp = () => {
      panelSplitter.classList.remove('dragging');
      panelSplitter.removeEventListener('pointermove', onMove);
      panelSplitter.removeEventListener('pointerup', onUp);
      panelSplitter.removeEventListener('pointercancel', onUp);
    };
    panelSplitter.addEventListener('pointermove', onMove);
    panelSplitter.addEventListener('pointerup', onUp);
    panelSplitter.addEventListener('pointercancel', onUp);
  });
  panelSplitter.addEventListener('dblclick', () => {
    outlinerPaneEl.style.height = '';
  });
}

// --- Blender Outliner Helpers ---
const outlinerCountEl = document.getElementById('outlinerCount');
const outlinerSearchInput = document.getElementById('outlinerSearchInput');
const outlinerSearchClear = document.getElementById('outlinerSearchClear');
const outlinerMultiBtn = document.getElementById('outlinerMultiBtn');
const outlinerNewGroupBtn = document.getElementById('outlinerNewGroupBtn');
const outlinerCollapseAllBtn = document.getElementById('outlinerCollapseAllBtn');
const outlinerRootDrop = document.getElementById('outlinerRootDrop');
const outlinerContextMenu = document.getElementById('outlinerContextMenu');

let outlinerSearchQuery = '';
let lastOutlinerClickId = null;
let inlineRenameId = null;

const OUTLINER_CLEAN_NAMES = {
  cube: 'Cubo', sphere: 'Esfera', cylinder: 'Cilindro', cone: 'Cono',
  plane: 'Plano', torus: 'Toroide', capsule: 'Cápsula', pipe: 'Tubo Hueco',
  pyramid: 'Pirámide', disc: 'Disco', platonic: 'Platónico',
  null: 'Grupo', hair: 'Pelo', spline: 'Curva', lathe: 'Revolución',
  tube: 'Tubo', extrude: 'Extrusión', wall: 'Muro / Marco', text: 'Texto 3D',
  boolean: 'Booleano', subdiv: 'Subdividido', loft: 'Loft', thread: 'Rosca', hardware: 'Herraje',
  'light-point': 'Luz Puntual', 'light-spot': 'Luz Foco', camera: 'Cámara', decal: 'Calcomanía'
};

function getOutlinerDisplayName(entry) {
  if (isGenerator(entry) && (!entry.name || /^(🔁|🪞)/.test(entry.name))) {
    return entry.clonerMode != null
      ? `Clonador ×${(entry.clonerChildIds ? entry.clonerChildIds.length : 0) + 1}`
      : `Simetría ${(entry.symAxis || 'x').toUpperCase()}`;
  }
  if (entry.name) return entry.name;
  if (isGenOp(entry.boolOp)) return genName(entry.boolOp);
  return OUTLINER_CLEAN_NAMES[entry.kind] || entry.kind;
}

function getOutlinerTypeMeta(entry) {
  switch (entry.kind) {
    case 'null':        return { icon: 'i-type-null', cls: 'icon-null' };
    case 'sphere':      return { icon: 'i-type-sphere', cls: 'icon-mesh' };
    case 'cylinder':
    case 'capsule':
    case 'pipe':        return { icon: 'i-type-cylinder', cls: 'icon-mesh' };
    case 'cone':
    case 'pyramid':     return { icon: 'i-type-cone', cls: 'icon-mesh' };
    case 'plane':
    case 'disc':        return { icon: 'i-type-plane', cls: 'icon-mesh' };
    case 'torus':       return { icon: 'i-type-torus', cls: 'icon-mesh' };
    case 'spline':      return { icon: 'i-type-spline', cls: 'icon-spline' };
    case 'cloth':       return { icon: 'i-type-plane', cls: 'icon-mesh' };
    case 'rope':        return { icon: 'i-type-spline', cls: 'icon-mesh' };
    case 'text':        return { icon: 'i-type-text', cls: 'icon-text' };
    case 'hair':        return { icon: 'i-hair', cls: 'icon-hair' };
    case 'light-point':
    case 'light-spot':  return { icon: 'i-type-light', cls: 'icon-light' };
    case 'camera':      return { icon: 'i-type-camera', cls: 'icon-light' };
    case 'decal':       return { icon: 'i-type-decal', cls: 'icon-decal' };
    default:            return { icon: 'i-type-mesh', cls: 'icon-mesh' };
  }
}

function isAncestorHidden(entry) {
  let cur = entry;
  let guard = 0;
  while (cur && cur.parentId != null && guard++ < 50) {
    const p = sceneObjects.get(cur.parentId);
    if (!p) break;
    if (!p.visible) return true;
    cur = p;
  }
  return false;
}

function expandAncestorsOf(id) {
  let cur = sceneObjects.get(id);
  let changed = false;
  let guard = 0;
  while (cur && cur.parentId != null && guard++ < 50) {
    const p = sceneObjects.get(cur.parentId);
    if (!p) break;
    if (p.collapsed) { p.collapsed = false; changed = true; }
    cur = p;
  }
  return changed;
}

function makeSvgIcon(symbolId) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  use.setAttribute('href', '#' + symbolId);
  svg.appendChild(use);
  return svg;
}

function startInlineRename(id) {
  const entry = sceneObjects.get(id);
  if (!entry) return;
  inlineRenameId = id;
  renderLayerList();
}

function toggleObjectLock(id) {
  const entry = sceneObjects.get(id);
  if (!entry) return;
  entry.locked = !entry.locked;
  if (selectedId === id) {
    if (entry.locked) {
      transform.detach();
      handleGroup.visible = false;
    } else {
      syncTransformGizmo(entry);
      updateHandles(id);
    }
    updateLockBtn(id);
    updateTransformInputs();
  }
  renderLayerList();
  pushHistory();
}

function closeOutlinerContextMenu() {
  if (outlinerContextMenu) outlinerContextMenu.classList.remove('open');
}

function openOutlinerContextMenu(x, y, id) {
  if (!outlinerContextMenu) return;
  const entry = sceneObjects.get(id);
  if (!entry) return;
  if (selectedId !== id) selectObject(id);

  outlinerContextMenu.innerHTML = '';
  const addItem = (label, kbd, onClick, isDanger = false) => {
    const btn = document.createElement('button');
    btn.className = 'ctx-item' + (isDanger ? ' danger' : '');
    const spanL = document.createElement('span');
    spanL.textContent = label;
    btn.appendChild(spanL);
    if (kbd) {
      const spanK = document.createElement('span');
      spanK.className = 'ctx-kbd';
      spanK.textContent = kbd;
      btn.appendChild(spanK);
    }
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      closeOutlinerContextMenu();
      onClick();
    });
    outlinerContextMenu.appendChild(btn);
  };
  const addSep = () => {
    const d = document.createElement('div');
    d.className = 'ctx-sep';
    outlinerContextMenu.appendChild(d);
  };

  addItem('Renombrar', 'F2', () => startInlineRename(id));
  addItem('Duplicar', 'Shift+D', duplicateSelection);
  addItem('Enfocar en cámara', 'F', () => { selectObject(id); focusCameraOnSelection(); });
  addItem('Exportar selección en FBX', '', exportSelectionToFBX);
  addSep();
  if (entry.parentId != null && sceneObjects.has(entry.parentId)) {
    addItem(takeOutLabel(entry), entry.kind === 'null' ? '' : 'Ctrl+Shift+G', () => {
      if (!takeOut(entry)) return;
      selectMany([id]);
      pushHistory();
    });
  }
  addItem('Agrupar', 'Ctrl+G', groupSelection);
  if (isGenerator(entry) || entry.boolOp) {
    const what = entry.clonerMode != null ? 'Clonador' : isGenOp(entry.boolOp) ? genName(entry.boolOp) : entry.boolOp ? 'Booleano' : 'Simetría';
    addItem((entry.genOff ? 'Activar ' : 'Desactivar ') + what, '', () => toggleModifier(id));
  }
  if (isGenerator(entry)) {
    addItem('Convertir en piezas', '', () => convertGeneratorToPieces(entry));
    addItem(entry.clonerMode != null ? 'Quitar Clonador (deja la original)' : 'Quitar Simetría (deja la original)', '', () => dissolveGenerator(entry));
  } else if (entry.kind === 'null') {
    addItem('Desagrupar', 'Ctrl+Shift+G', ungroupSelection);
  }
  addItem('Subir en lista', '', () => moveObject(id, -1));
  addItem('Bajar en lista', '', () => moveObject(id, 1));
  addSep();
  addItem('Aplicar Simetría', '', () => { selectObject(id); cloneObjectSymmetry(id); });
  addItem('Aplicar Clonador', '', () => { selectObject(id); if (arrayCloneBtn) arrayCloneBtn.click(); });
  addItem(entry.locked ? 'Desbloquear' : 'Bloquear edición', '', () => toggleObjectLock(id));
  addSep();
  addItem('Eliminar', 'Supr', deleteSelection, true);

  outlinerContextMenu.classList.add('open');
  const rect = outlinerContextMenu.getBoundingClientRect();
  const left = Math.min(x, window.innerWidth - rect.width - 8);
  const top = Math.min(y, window.innerHeight - rect.height - 8);
  outlinerContextMenu.style.left = Math.max(8, left) + 'px';
  outlinerContextMenu.style.top = Math.max(8, top) + 'px';
}

window.addEventListener('click', closeOutlinerContextMenu);

if (outlinerSearchInput) {
  outlinerSearchInput.addEventListener('input', () => {
    outlinerSearchQuery = outlinerSearchInput.value.trim().toLowerCase();
    if (outlinerSearchClear) outlinerSearchClear.classList.toggle('visible', outlinerSearchQuery.length > 0);
    renderLayerList();
  });
}
if (outlinerSearchClear) {
  outlinerSearchClear.addEventListener('click', () => {
    outlinerSearchInput.value = '';
    outlinerSearchQuery = '';
    outlinerSearchClear.classList.remove('visible');
    renderLayerList();
  });
}
if (outlinerMultiBtn) {
  outlinerMultiBtn.addEventListener('click', () => {
    const active = document.body.classList.toggle('outliner-multi-mode');
    outlinerMultiBtn.classList.toggle('active', active);
    if (!active && multiSelectedIds.size === 0) updateMultiSelectToolbar();
  });
}
if (outlinerNewGroupBtn) {
  outlinerNewGroupBtn.addEventListener('click', () => {
    if (selectedId != null) {
      groupSelection();
    } else {
      addPrimitive('null');
    }
  });
}
if (outlinerCollapseAllBtn) {
  outlinerCollapseAllBtn.addEventListener('click', () => {
    const { childrenOf } = buildTree();
    const groups = Array.from(sceneObjects.values()).filter(e => e.kind === 'null' || (childrenOf.get(e.id)?.length > 0));
    if (!groups.length) return;
    const anyOpen = groups.some(g => !g.collapsed);
    groups.forEach(g => { g.collapsed = anyOpen; });
    outlinerCollapseAllBtn.textContent = anyOpen ? '▸' : '▾';
    renderLayerList();
  });
}

function curveRow(entry, depth) {
  const row = document.createElement('div');
  row.className = 'curve-row';
  row.style.paddingLeft = (depth * 14 + 46) + 'px';
  row.textContent = `└ ✒ Curva · ${entry.splinePoints.length} puntos`;
  row.title = 'Tocar para cambiar la forma moviendo sus puntos';
  row.addEventListener('click', () => {
    if (isLocked(entry)) { showToast('La pieza está bloqueada: desbloquéala para cambiar su curva.', 'info'); return; }
    if (toolMode === 'spline') setMode('translate');
    lastOutlinerClickId = entry.id;
    multiSelectedIds.clear();
    selectObject(entry.id);
    setMode('spline');
  });
  return row;
}

function renderLayerList() {
  layerList.innerHTML = '';
  Array.from(multiSelectedIds).forEach(id => { if (!sceneObjects.has(id)) multiSelectedIds.delete(id); });
  const items = Array.from(sceneObjects.values()).filter(e => generatorOfCopy(e.id) == null);
  if (outlinerCountEl) outlinerCountEl.textContent = String(items.length);
  layerEmpty.style.display = items.length ? 'none' : 'block';
  const { rootIds, childrenOf } = buildTree();

  // Compute flat visible order for Shift+Click range selection
  const visibleOrder = [];
  function collectOrder(id) {
    const entry = sceneObjects.get(id);
    if (!entry) return;
    visibleOrder.push(id);
    const kids = childrenOf.get(id) || [];
    if ((entry.kind === 'null' || kids.length > 0) && !entry.collapsed) {
      kids.forEach(collectOrder);
    }
  }
  rootIds.forEach(collectOrder);

  // Filter visibility if search query is active
  const matchesSearch = new Set();
  if (outlinerSearchQuery) {
    const hasMatchInSubtree = (id) => {
      const entry = sceneObjects.get(id);
      if (!entry) return false;
      const text = (getOutlinerDisplayName(entry) + ' ' + entry.kind).toLowerCase();
      let hit = text.includes(outlinerSearchQuery);
      const kids = childrenOf.get(id) || [];
      kids.forEach(kid => { if (hasMatchInSubtree(kid)) hit = true; });
      if (hit) matchesSearch.add(id);
      return hit;
    };
    rootIds.forEach(hasMatchInSubtree);
  }

  function renderRow(id, ancestorMore, isLastChild) {
    if (outlinerSearchQuery && !matchesSearch.has(id)) return;
    const entry = sceneObjects.get(id);
    if (!entry) return;
    const kids = (childrenOf.get(entry.id) || []).filter(k => !outlinerSearchQuery || matchesSearch.has(k));
    const isContainer = entry.kind === 'null' || kids.length > 0;
    const isHidden = !entry.visible || isAncestorHidden(entry);

    const row = document.createElement('div');
    row.className = 'layer-row'
      + (entry.id === selectedId ? ' active' : '')
      + (multiSelectedIds.has(entry.id) ? ' multi-selected' : '')
      + (entry.kind === 'null' ? ' is-group' : '')
      + (isHidden ? ' is-hidden-inherited' : '');
    row.dataset.rowId = String(entry.id);

    // Tree guide lines
    if (ancestorMore.length > 0) {
      const guides = document.createElement('div');
      guides.className = 'tree-guides';
      for (let i = 0; i < ancestorMore.length; i++) {
        const seg = document.createElement('span');
        const isCurrentElbow = (i === ancestorMore.length - 1);
        if (isCurrentElbow) {
          seg.className = 'tree-guide-seg is-elbow' + (isLastChild ? ' is-last' : '');
          const h = document.createElement('span');
          h.className = 'tree-elbow-h';
          seg.appendChild(h);
        } else {
          seg.className = 'tree-guide-seg' + (ancestorMore[i] ? ' has-line' : '');
        }
        guides.appendChild(seg);
      }
      row.appendChild(guides);
    }

    // Multi-select checkbox (visible when multi-select mode toggled on, or if items are checked)
    const checkBox = document.createElement('input');
    checkBox.type = 'checkbox';
    checkBox.className = 'layer-check';
    checkBox.checked = multiSelectedIds.has(entry.id) || selectedId === entry.id;
    checkBox.title = 'Seleccionar varias';
    checkBox.addEventListener('click', (e) => e.stopPropagation());
    checkBox.addEventListener('change', () => toggleInSelection(entry.id));
    row.appendChild(checkBox);

    // Collapse/expand caret
    if (isContainer) {
      const collapseBtn = document.createElement('button');
      collapseBtn.className = 'collapse-btn';
      collapseBtn.appendChild(makeSvgIcon((entry.collapsed && !outlinerSearchQuery) ? 'i-chevron-right' : 'i-chevron-down'));
      collapseBtn.title = entry.collapsed ? 'Expandir' : 'Contraer';
      collapseBtn.addEventListener('click', (e) => { e.stopPropagation(); toggleCollapse(entry.id); });
      row.appendChild(collapseBtn);
    } else {
      const sp = document.createElement('span');
      sp.className = 'collapse-spacer';
      row.appendChild(sp);
    }

    // Type icon
    const meta = getOutlinerTypeMeta(entry);
    const typeIcon = document.createElement('span');
    typeIcon.className = 'outliner-type-icon ' + meta.cls;
    typeIcon.appendChild(makeSvgIcon(meta.icon));
    row.appendChild(typeIcon);

    // Dentro de un Booleano: que hace cada pieza.
    if (boolOperandRoot(entry) === entry) {
      const bool = sceneObjects.get(entry.parentId);
      const first = boolOperands(bool)[0] === entry;
      const tag = document.createElement('span');
      tag.textContent = isGenOp(bool.boolOp) ? genSymbol(bool.boolOp) : first ? '●' : { union: '+', subtract: '−', intersect: '∩' }[bool.boolOp];
      tag.title = isGenOp(bool.boolOp) ? 'Dentro de ' + genName(bool.boolOp) : first ? 'Pieza base' : BOOL_LABELS[bool.boolOp] + ' sobre la pieza base';
      tag.style.cssText = `color:${first ? '#4da3ff' : '#ff6b6b'}; font-weight:700; padding:0 3px;`;
      row.appendChild(tag);
    }

    // Label or Inline Rename Input
    if (inlineRenameId === entry.id) {
      const inp = document.createElement('input');
      inp.type = 'text';
      inp.className = 'inline-rename-input';
      inp.value = getOutlinerDisplayName(entry);
      let committed = false;
      const commit = (save) => {
        if (committed) return;
        committed = true;
        inlineRenameId = null;
        if (save) {
          const val = inp.value.trim();
          const defaultLabel = OUTLINER_CLEAN_NAMES[entry.kind] || entry.kind;
          entry.name = (val && val !== defaultLabel) ? val : (val === '' ? null : entry.name);
          if (val && val !== defaultLabel) entry.name = val;
          pushHistory();
        }
        renderLayerList();
      };
      inp.addEventListener('click', (e) => e.stopPropagation());
      inp.addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.key === 'Enter') commit(true);
        else if (e.key === 'Escape') commit(false);
      });
      inp.addEventListener('blur', () => commit(true));
      row.appendChild(inp);
      requestAnimationFrame(() => { inp.focus(); inp.select(); });
    } else {
      const label = document.createElement('span');
      label.className = 'layer-label';
      label.textContent = getOutlinerDisplayName(entry);
      label.title = getOutlinerDisplayName(entry) + ' (Doble clic para renombrar)';
      label.addEventListener('dblclick', (e) => {
        e.stopPropagation();
        startInlineRename(entry.id);
      });
      row.appendChild(label);
    }

    // Modifier badges: tocarlo activa / desactiva
    const mod = entry.clonerMode != null ? ['Clon', 'badge-cloner', 'Clonador']
      : entry.symmetrySourceId != null ? ['Sim', 'badge-sym', 'Simetría']
      : entry.boolOp ? (isGenOp(entry.boolOp) ? [genBadge(entry.boolOp), 'badge-bool', genName(entry.boolOp)] : ['Bool', 'badge-bool', 'Booleano']) : null;
    if (mod) {
      const badge = document.createElement('button');
      badge.type = 'button';
      badge.className = 'layer-badge ' + mod[1] + (entry.genOff ? ' is-off' : '');
      badge.textContent = mod[0];
      badge.title = (entry.genOff ? 'Activar ' : 'Desactivar ') + mod[2];
      badge.setAttribute('aria-pressed', String(!entry.genOff));
      badge.addEventListener('click', (e) => { e.stopPropagation(); toggleModifier(entry.id); });
      badge.addEventListener('dblclick', (e) => e.stopPropagation());
      row.appendChild(badge);
    }

    // Right-aligned Blender Outliner columns: Eye, Lock, Drag Grip, More
    const cols = document.createElement('div');
    cols.className = 'outliner-cols';

    const eyeBtn = document.createElement('button');
    eyeBtn.className = 'layer-btn' + (entry.visible ? '' : ' is-off');
    eyeBtn.appendChild(makeSvgIcon(entry.visible ? 'i-eye-open' : 'i-eye-closed'));
    eyeBtn.title = entry.visible ? 'Ocultar en visor' : 'Mostrar en visor';
    eyeBtn.addEventListener('click', (e) => { e.stopPropagation(); toggleVisible(entry.id); });
    cols.appendChild(eyeBtn);

    const lockBtn = document.createElement('button');
    lockBtn.className = 'layer-btn lock-col' + (entry.locked ? ' is-locked' : '');
    lockBtn.appendChild(makeSvgIcon(entry.locked ? 'i-lock-closed' : 'i-lock-open'));
    lockBtn.title = entry.locked ? 'Desbloquear edición' : 'Bloquear edición';
    lockBtn.addEventListener('click', (e) => { e.stopPropagation(); toggleObjectLock(entry.id); });
    cols.appendChild(lockBtn);

    const dragHandle = document.createElement('button');
    dragHandle.className = 'layer-btn drag-handle';
    dragHandle.appendChild(makeSvgIcon('i-grip'));
    dragHandle.title = 'Arrastrar para reordenar o anidar';
    dragHandle.addEventListener('click', (e) => e.stopPropagation());
    dragHandle.addEventListener('pointerdown', (e) => startRowDrag(e, entry.id, dragHandle));
    cols.appendChild(dragHandle);

    const moreBtn = document.createElement('button');
    moreBtn.className = 'layer-btn';
    moreBtn.appendChild(makeSvgIcon('i-more'));
    moreBtn.title = 'Opciones';
    moreBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const r = moreBtn.getBoundingClientRect();
      openOutlinerContextMenu(r.right - 180, r.bottom + 4, entry.id);
    });
    cols.appendChild(moreBtn);

    row.appendChild(cols);

    // Row click: select, Ctrl/Cmd toggle multi-select, Shift range select
    row.addEventListener('click', (e) => {
      if (e.ctrlKey || e.metaKey || document.body.classList.contains('outliner-multi-mode')) {
        lastOutlinerClickId = entry.id;
        toggleInSelection(entry.id);
        return;
      }
      if (e.shiftKey && lastOutlinerClickId != null) {
        const a = visibleOrder.indexOf(lastOutlinerClickId);
        const b = visibleOrder.indexOf(entry.id);
        if (a !== -1 && b !== -1) {
          const [lo, hi] = a < b ? [a, b] : [b, a];
          selectMany(visibleOrder.slice(lo, hi + 1).filter(v => v !== entry.id).concat(entry.id));
          return;
        }
      }
      lastOutlinerClickId = entry.id;
      multiSelectedIds.clear(); // clic normal: queda solo esta
      selectObject(entry.id);
    });

    // Right click context menu
    row.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (rowHold) return; // dedo o lapiz apoyado: lo maneja holdRow()
      openOutlinerContextMenu(e.clientX, e.clientY, entry.id);
    });

    // Drag directly from row body (mouse/stylus after >5px movement)
    row.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      if (e.target.closest('button, input')) return;
      if (e.pointerType !== 'mouse') { holdRow(e, entry.id, row); return; }
      const startX = e.clientX, startY = e.clientY;
      let started = false;
      const moveCheck = (ev) => {
        if (started) return;
        if (Math.hypot(ev.clientX - startX, ev.clientY - startY) > (ev.pointerType === 'mouse' ? 6 : 14)) {
          started = true;
          cleanupCheck();
          startRowDrag(ev, entry.id, row);
        }
      };
      const cleanupCheck = () => {
        window.removeEventListener('pointermove', moveCheck);
        window.removeEventListener('pointerup', cleanupCheck);
        window.removeEventListener('pointercancel', cleanupCheck);
      };
      window.addEventListener('pointermove', moveCheck);
      window.addEventListener('pointerup', cleanupCheck);
      window.addEventListener('pointercancel', cleanupCheck);
    });

    layerList.appendChild(row);
    // La curva que dio la forma queda a la vista, debajo de su pieza (como una mascara en InDesign)
    if (entry.kind !== 'spline' && canEditSplinePoints(entry)) layerList.appendChild(curveRow(entry, ancestorMore.length));

    if (isContainer && (!entry.collapsed || outlinerSearchQuery)) {
      kids.forEach((kidId, idx) => {
        renderRow(kidId, [...ancestorMore, idx < kids.length - 1], idx === kids.length - 1);
      });
    }
  }

  const visibleRoots = rootIds.filter(rid => !outlinerSearchQuery || matchesSearch.has(rid));
  visibleRoots.forEach((rid, idx) => renderRow(rid, [], idx === visibleRoots.length - 1));
  updateMultiSelectToolbar();

  if (selectedId != null && inlineRenameId == null) {
    const activeRow = layerList.querySelector('[data-row-id="' + selectedId + '"]');
    if (activeRow && activeRow.scrollIntoView) {
      activeRow.scrollIntoView({ block: 'nearest' });
    }
  }
}

const multiBoolSubBtn = document.getElementById('multiBoolSubBtn');
const multiLoftBtn = document.getElementById('multiLoftBtn');
if (multiBoolSubBtn) {
  multiBoolSubBtn.addEventListener('click', () => {
    const entries = Array.from(multiSelectedIds).map(id => sceneObjects.get(id)).filter(isBoolPiece);
    if (entries.length === 2) {
      multiSelectedIds.clear();
      applyBooleanOp(entries[0], entries[1], 'subtract');
    }
  });
}
if (multiLoftBtn) {
  multiLoftBtn.addEventListener('click', () => {
    const curves = Array.from(multiSelectedIds).map(id => sceneObjects.get(id)).filter(e => e && e.kind === 'spline');
    if (curves.length >= 2) {
      multiSelectedIds.clear();
      applyLoftFromEntries(curves);
    }
  });
}

function updateMultiSelectToolbar() {
  if (!multiSelectToolbar) return;
  const n = multiSelectedIds.size;
  multiSelectToolbar.classList.toggle('visible', n > 1);
  if (multiSelectCountEl) multiSelectCountEl.textContent = n === 1 ? '1 elegida' : (n + ' elegidas');
  const selEntries = Array.from(multiSelectedIds).map(id => sceneObjects.get(id)).filter(Boolean);
  if (multiBoolSubBtn) {
    multiBoolSubBtn.style.display = (selEntries.length === 2 && selEntries.every(isBoolPiece)) ? 'inline-block' : 'none';
  }
  if (multiLoftBtn) {
    multiLoftBtn.style.display = (selEntries.length >= 2 && selEntries.every(e => e.kind === 'spline')) ? 'inline-block' : 'none';
  }
}

function createGroupFromIds(ids) {
  const units = wholeUnits(ids.filter(id => sceneObjects.has(id)));
  if (!units.length) return null;
  const order = Array.from(sceneObjects.keys());
  units.sort((a, b) => order.indexOf(a) - order.indexOf(b));

  // El grupo nace donde estaban las piezas: en el contenedor que comparten.
  const chainOf = (id) => {
    const out = [];
    for (let p = sceneObjects.get(id).parentId; p != null && out.length < 50; p = sceneObjects.get(p).parentId) out.push(p);
    return out;
  };
  const chains = units.map(chainOf);
  let parentId = chains[0].find(p => chains.every(ch => ch.includes(p)));
  if (parentId === undefined) parentId = null;

  const box = new THREE.Box3();
  units.forEach(id => {
    const e = sceneObjects.get(id);
    const b = entryWorldBox(e);
    if (b.isEmpty()) b.expandByPoint(e.mesh.getWorldPosition(new THREE.Vector3()));
    box.union(b);
  });

  const built = buildObject('null', undefined, {});
  const node = parentNodeOf(parentId);
  node.updateWorldMatrix(true, false);
  node.add(built.node);
  built.node.position.copy(node.worldToLocal(box.getCenter(new THREE.Vector3())));
  const groupId = objIdCounter++;
  built.pickMesh.userData.ownerId = groupId;
  sceneObjects.set(groupId, {
    id: groupId, kind: 'null', mesh: built.node, pickMesh: built.pickMesh,
    visible: true, parentId, sculpted: false, name: null, collapsed: false
  });
  reorderEntry(groupId, units[0], true);
  units.forEach(id => reparentEntry(sceneObjects.get(id), groupId));
  return groupId;
}

// Dedo o lapiz sobre una fila: deslizar mueve la lista; mantener apretado
// levanta la pieza para arrastrarla, y soltar sin moverla abre su menu.
let rowHold = null;
document.getElementById('outlinerScroll').addEventListener('touchmove', (e) => {
  if (rowDrag && e.cancelable) e.preventDefault();
}, { passive: false });

function holdRow(down, id, row) {
  if (rowHold || rowDrag) return;
  const { pointerId, clientX: x, clientY: y } = down;
  let lifted = false, moved = false;
  const onMove = (ev) => {
    if (ev.pointerId !== pointerId || Math.hypot(ev.clientX - x, ev.clientY - y) <= 12) return;
    moved = true;
    if (!lifted) end();
  };
  const onUp = (ev) => {
    if (ev.pointerId !== pointerId) return;
    const menu = lifted && !moved && ev.type === 'pointerup';
    if (lifted) swallowClick();
    end();
    // despues de que startRowDrag() termine de soltar
    if (menu) setTimeout(() => openOutlinerContextMenu(x, y + 12, id), 0);
  };
  const end = () => {
    clearTimeout(timer);
    rowHold = null;
    window.removeEventListener('pointermove', onMove, true);
    window.removeEventListener('pointerup', onUp, true);
    window.removeEventListener('pointercancel', onUp, true);
  };
  const timer = setTimeout(() => {
    if (!row.isConnected) { end(); return; }
    lifted = true;
    navigator.vibrate?.(30);
    startRowDrag({ pointerId, clientX: x, clientY: y, preventDefault() {}, stopPropagation() {} }, id, row);
  }, 380);
  rowHold = { id };
  window.addEventListener('pointermove', onMove, true);
  window.addEventListener('pointerup', onUp, true);
  window.addEventListener('pointercancel', onUp, true);
}

// El toque que termina un "mantener apretado" no debe elegir ni cerrar nada.
function swallowClick() {
  const eat = (ev) => { ev.stopPropagation(); ev.preventDefault(); };
  window.addEventListener('click', eat, { capture: true, once: true });
  setTimeout(() => window.removeEventListener('click', eat, { capture: true }), 350);
}

function startRowDrag(e, id, handleEl) {
  e.preventDefault();
  e.stopPropagation();
  try { handleEl.setPointerCapture(e.pointerId); } catch (_) {}
  const row = layerList.querySelector('[data-row-id="' + id + '"]');
  const draggedEntry = sceneObjects.get(id);
  rowDrag = { id, pointerId: e.pointerId, overRow: null, zone: null, dropRoot: false };
  if (row) row.classList.add('dragging');
  if (outlinerRootDrop && draggedEntry && draggedEntry.parentId != null) {
    outlinerRootDrop.classList.add('visible');
  }

  const ghost = document.createElement('div');
  ghost.className = 'drag-ghost';
  ghost.textContent = getOutlinerDisplayName(draggedEntry);
  const follow = (x, y) => { ghost.style.left = x + 'px'; ghost.style.top = y + 'px'; };
  follow(e.clientX, e.clientY);
  document.body.appendChild(ghost);
  rowDrag.ghost = ghost;

  const onMove = (ev) => {
    if (!rowDrag || ev.pointerId !== rowDrag.pointerId) return;
    follow(ev.clientX, ev.clientY);
    const scroller = document.getElementById('outlinerScroll');
    const box = scroller.getBoundingClientRect();
    if (ev.clientY < box.top + 28) scroller.scrollTop -= 8;
    else if (ev.clientY > box.bottom - 28) scroller.scrollTop += 8;
    updateDragTarget(ev.clientX, ev.clientY);
  };
  const onUp = (ev) => {
    if (!rowDrag || ev.pointerId !== rowDrag.pointerId) return;
    if (ev.type === 'pointercancel') { rowDrag.overRow = null; rowDrag.dropRoot = false; }
    finishRowDrag();
    handleEl.removeEventListener('pointermove', onMove);
    handleEl.removeEventListener('pointerup', onUp);
    handleEl.removeEventListener('pointercancel', onUp);
  };
  handleEl.addEventListener('pointermove', onMove);
  handleEl.addEventListener('pointerup', onUp);
  handleEl.addEventListener('pointercancel', onUp);
}

function updateDragTarget(clientX, clientY) {
  if (!rowDrag) return;
  clearDragHighlights();
  const el = document.elementFromPoint(clientX, clientY);
  if (outlinerRootDrop && el && el.closest('#outlinerRootDrop')) {
    rowDrag.overRow = null;
    rowDrag.zone = null;
    rowDrag.dropRoot = true;
    outlinerRootDrop.classList.add('drop-root-active');
    return;
  }
  rowDrag.dropRoot = false;
  const row = el ? el.closest('.layer-row') : null;
  if (!row && el && el.closest('#outlinerScroll, .outliner-header') && sceneObjects.get(rowDrag.id)?.parentId != null) {
    rowDrag.overRow = null; rowDrag.zone = null; rowDrag.dropRoot = true;
    outlinerRootDrop.classList.add('drop-root-active');
    return;
  }
  if (!row || !layerList.contains(row)) { rowDrag.overRow = null; rowDrag.zone = null; return; }
  const overId = parseInt(row.dataset.rowId, 10);
  if (overId === rowDrag.id || isDescendantOf(overId, rowDrag.id)) {
    rowDrag.overRow = null; rowDrag.zone = null;
    return;
  }
  const overEntry = sceneObjects.get(overId);
  if (!overEntry) { rowDrag.overRow = null; rowDrag.zone = null; return; }
  const rect = row.getBoundingClientRect();
  const rel = rect.height > 0 ? (clientY - rect.top) / rect.height : 0.5;
  let zone;
  // Allow dropping into Groups (25%-75%) or middle 40% of any object to parent Blender-style
  if ((overEntry.kind === 'null' && rel > 0.24 && rel < 0.76) || (overEntry.kind !== 'null' && rel > 0.34 && rel < 0.66)) {
    zone = 'into';
  } else {
    zone = rel < 0.5 ? 'before' : 'after';
  }
  rowDrag.overRow = overId;
  rowDrag.zone = zone;
  row.classList.add(zone === 'into' ? 'drop-into' : (zone === 'before' ? 'drop-before' : 'drop-after'));
}

function clearDragHighlights() {
  layerList.querySelectorAll('.drop-into, .drop-before, .drop-after').forEach(el => {
    el.classList.remove('drop-into', 'drop-before', 'drop-after');
  });
  if (outlinerRootDrop) outlinerRootDrop.classList.remove('drop-root-active');
}

function finishRowDrag() {
  const drag = rowDrag;
  clearDragHighlights();
  if (outlinerRootDrop) outlinerRootDrop.classList.remove('visible');
  if (drag) {
    const draggedRow = layerList.querySelector('[data-row-id="' + drag.id + '"]');
    if (draggedRow) draggedRow.classList.remove('dragging');
    drag.ghost?.remove();
  }
  rowDrag = null;
  if (!drag) return;
  if (drag.dropRoot) {
    moveEntryTo(drag.id, null, null, false);
    renderLayerList();
    pushHistory();
    return;
  }
  if (drag.overRow == null || drag.zone == null) return;
  const overEntry = sceneObjects.get(drag.overRow);
  if (!overEntry) return;
  if (drag.zone === 'into') {
    overEntry.collapsed = false;
    moveEntryTo(drag.id, drag.overRow, null, false);
  } else {
    const newParentId = overEntry.parentId != null ? overEntry.parentId : null;
    moveEntryTo(drag.id, newParentId, drag.overRow, drag.zone === 'before');
  }
  renderLayerList();
  pushHistory();
}

// Reordena y/o re-empadra una figura para el arrastre de arriba.
// `referenceId` es la fila junto a la que hay que quedar (null = como
// ULTIMO hijo de newParentId, sin ninguna referencia puntual);
// `insertBefore` decide si el resultado queda antes o despues de esa
// referencia. El orden real de hermanos sale del orden de insercion del
// Map `sceneObjects` (ver moveObject() mas arriba) -- para ubicar una
// figura junto a una hermana puntual alcanza con reinsertar su llave en
// esa posicion del Map COMPLETO, sin importar que otras figuras (de otros
// padres) queden de por medio, porque el panel filtra por parentId antes
// de mirar el orden.
function moveEntryTo(id, newParentId, referenceId, insertBefore) {
  const entry = sceneObjects.get(id);
  if (!entry || id === newParentId) return false;
  if (newParentId != null && (!sceneObjects.has(newParentId) || isDescendantOf(newParentId, id))) return false; // no meter un grupo dentro de si mismo
  if (entry.parentId !== newParentId) {
    if (isGenerator(sceneObjects.get(newParentId))) {
      showToast('Un Clonador o Simetría lleva una sola pieza adentro: agrupalas primero (Ctrl+G).', 'info');
      return false;
    }
    if (isGeneratorSource(entry)) {
      const gen = sceneObjects.get(entry.parentId);
      if (newParentId != null && isDescendantOf(newParentId, gen.id)) return false;
      releaseSource(gen);
      showToast('Salió y se quitó ' + (gen.clonerMode != null ? 'el Clonador' : 'la Simetría') + ' (Deshacer la devuelve).', 'info');
      if (referenceId === gen.id) referenceId = undefined; // ya quedo en su lugar
    }
    reparentEntry(entry, newParentId);
  }
  if (referenceId !== undefined) reorderEntry(id, referenceId, insertBefore);
  return true;
}

// --- Luz (un solo slider, sin azimuth/elevación manual) ---
lightRange.addEventListener('input', () => {
  const factor = parseFloat(lightRange.value) || 1;
  dirLight.intensity = BASE_DIR_INTENSITY * factor;
  fillLight.intensity = BASE_FILL_INTENSITY * factor;
  hemiLight.intensity = BASE_HEMI_INTENSITY * factor;
  ambientLight.intensity = BASE_AMBIENT_INTENSITY * factor;
});

// --- Deshacer / rehacer ---
let history = [];
let historyIndex = -1;

function snapshotScene() {
  stopRigPlay(); // que no se guarde un cuadro del medio del movimiento
  fur?.follow(); // los mechones ya en su lugar junto a su pieza
  const back = animation?.suspend(); // se guarda la figura quieta, no un cuadro del medio
  const out = Array.from(sceneObjects.values()).map(snapshotEntry);
  back?.();
  return out;
}

// Convierte UNA figura de sceneObjects a un objeto plano (JSON-friendly),
// con TODOS sus parametros reconstruibles -- separado de snapshotScene()
// (que solo la llama para cada figura de la escena) para poder reusarlo
// tambien en deepCloneSubtree() (clonar un Grupo/Nulo entero, con todo lo
// que tiene adentro, ver mas abajo) sin repetir esta lista larga de campos
// en dos lugares.
function snapshotEntry(e) {
    dropStaleCorners(e);
    // Con esqueleto se guarda la malla sin doblar: la doblada se recalcula.
    // La tela que la linea de tiempo esta balanceando se guarda como estaba.
    const calm = softbody?.rest(e);
    const geometry = e._rig ? e._rig.base : calm ? calm.geo : e.mesh.geometry;
    const s = {
      locked: !!e.locked,
      bevelType: e.bevelType || null,
      bevelSeg: e.bevelSeg || null,
      bevelLook: e.bevelLook ? { ...e.bevelLook } : null,
      sideLook: e.sideLook ? { ...e.sideLook } : null,
      asm: e.asm ? { ...e.asm } : null,
      anim: e.anim ? JSON.parse(JSON.stringify(e.anim)) : null,
      sim: e.sim ? JSON.parse(JSON.stringify(calm && calm.path ? { ...e.sim, path: calm.path } : e.sim)) : null,
      tour: e.tour ? { ...e.tour } : null,
      cam: e.cam ? { ...e.cam } : null,
      aimTargetId: e.aimTargetId != null ? e.aimTargetId : null,
      aimLocalAxis: Array.isArray(e.aimLocalAxis) ? [...e.aimLocalAxis] : null,
      xray: e.xray != null ? e.xray : null,
      id: e.id, kind: e.kind, visible: e.visible, parentId: e.parentId != null ? e.parentId : null,
      name: e.name || null, collapsed: !!e.collapsed, isHairGroup: !!e.isHairGroup,
      px: e.mesh.position.x, py: e.mesh.position.y, pz: e.mesh.position.z,
      rx: e.mesh.rotation.x, ry: e.mesh.rotation.y, rz: e.mesh.rotation.z,
      sx: e.mesh.scale.x, sy: e.mesh.scale.y, sz: e.mesh.scale.z,
      // getFrontMaterial: si es una Calcomania extruida (array [frente,
      // lados], ver applyDecalExtrusion) esto lee SIEMPRE el material de
      // frente -- el color de los lados se guarda aparte, en decalSideColor.
      color: e.mesh.material ? getFrontMaterial(e).color.getHex() : null,
      roughness: e.mesh.material ? getFrontMaterial(e).roughness : null,
      metalness: e.mesh.material ? getFrontMaterial(e).metalness : null,
      opacity: e.mesh.material ? getFrontMaterial(e).opacity : null,
      wireframe: e.mesh.material ? !!getFrontMaterial(e).wireframe : null,
      matPreset: e.matPreset || null,
      matClearcoat: e.matClearcoat || 0,
      matTransmission: e.matTransmission || 0,
      matIor: e.matIor != null ? e.matIor : null,
      matThickness: e.matThickness != null ? e.matThickness : null,
      matGlow: e.matGlow || 0,
      matGlowColor: e.matGlowColor || null,
      fx: e.fx ? JSON.parse(JSON.stringify(e.fx)) : null,
      fur: e.fur ? JSON.parse(JSON.stringify(e.fur)) : null,
      hairHost: e.hairHost,
      gradEnabled: !!e.gradEnabled,
      gradA: e.gradA || null,
      gradB: e.gradB || null,
      gradAng: e.gradAng != null ? e.gradAng : null,
      gradAmt: e.gradAmt != null ? e.gradAmt : null,
      texLib: e.texLib || null,
      texInk: e.texInk || null,
      texTiles: e.texTiles != null ? e.texTiles : null,
      texBump: e.texBump != null ? e.texBump : null,
      texTint: e.texTint === false ? false : null,
      texMM: e.texMM || null,
      texBase: e.texBase || null,
      texRatio: e.texRatio || null,
      texRot: e.texRot || null,
      layer: e.layer ? { ...e.layer } : null,
      textureDataUrl: e.textureDataUrl || null,
      textureAspect: e.textureAspect || null,
      stickers: e.stickers && e.stickers.length ? e.stickers.map(k => ({ ...k })) : null,
      decalExtrusion: e.decalExtrusion || null,
      decalSideColor: e.decalSideColor != null ? e.decalSideColor : null,
      clonerMode: e.clonerMode || null,
      clonerCount: e.clonerCount != null ? e.clonerCount : null,
      clonerSourceId: e.clonerSourceId != null ? e.clonerSourceId : null,
      clonerChildIds: e.clonerChildIds ? [...e.clonerChildIds] : null,
      sepX: e.sepX != null ? e.sepX : null,
      sepY: e.sepY != null ? e.sepY : null,
      sepZ: e.sepZ != null ? e.sepZ : null,
      radius: e.radius != null ? e.radius : null,
      rotCopies: e.rotCopies != null ? e.rotCopies : null,
      clonerAxis: e.clonerAxis || null,
      clonerRotAxis: e.clonerRotAxis || null,
      circleCenter: e.circleCenter ? { x: e.circleCenter.x, y: e.circleCenter.y, z: e.circleCenter.z } : null,
      clonerOriginLocal: e.clonerOriginLocal ? { x: e.clonerOriginLocal.x, y: e.clonerOriginLocal.y, z: e.clonerOriginLocal.z } : null,
      clonerOriginQuat: e.clonerOriginQuat ? [...e.clonerOriginQuat] : null,
      randomPos: e.randomPos || 0,
      randomRot: e.randomRot || 0,
      randomScale: e.randomScale || 0,
      randomSeed: e.randomSeed != null ? e.randomSeed : null,
      // Escala Progresiva (sept. 2026): rampa pareja grande->chico por
      // indice de copia, en vez de la variacion al azar de siempre -- ver
      // clonerChildScaleFactor. clonerCloneTotal viaja junto a cada copia
      // (no solo en el clonador) porque el calculo de la rampa necesita
      // "cuantas copias habia en total" al momento en que ESA copia se creo.
      scaleProgressive: !!e.scaleProgressive,
      scaleProgressiveInvert: !!e.scaleProgressiveInvert,
      clonerCloneTotal: e.clonerCloneTotal != null ? e.clonerCloneTotal : null,
      clonerCloneIndex: e.clonerCloneIndex != null ? e.clonerCloneIndex : null,
      // gridX/Y/Z quedaban SIN guardar antes de este arreglo -- un
      // clonador en modo Cuadricula perdia sus filas/columnas/pisos (volvia
      // a 3x1x3 por defecto) apenas se deshacia (Ctrl+Z) o se guardaba y
      // cargaba el diseño otra vez.
      gridX: e.gridX != null ? e.gridX : null,
      gridY: e.gridY != null ? e.gridY : null,
      gridZ: e.gridZ != null ? e.gridZ : null,
      gridSepX: e.gridSepX != null ? e.gridSepX : null,
      gridSepY: e.gridSepY != null ? e.gridSepY : null,
      gridSepZ: e.gridSepZ != null ? e.gridSepZ : null,
      gridRotDeg: e.gridRotDeg != null ? e.gridRotDeg : null,
      gridRotAxis: e.gridRotAxis || null,
      clonerSplineId: e.clonerSplineId != null ? e.clonerSplineId : null,
      clonerSplineAlign: e.clonerSplineAlign !== false,
      clonerObjId: e.clonerObjId != null ? e.clonerObjId : null,
      cornerAxis: e.cornerAxis != null ? e.cornerAxis : null,
      cornerMargin: e.cornerMargin != null ? e.cornerMargin : null,
      clonerObjDist: e.clonerObjDist || 'vertices',
      clonerObjAlign: e.clonerObjAlign !== false,
      clonerObjOffset: e.clonerObjOffset != null ? e.clonerObjOffset : 0,
      splinePreset: e.splinePreset || null,
      splineParams: e.splineParams ? { ...e.splineParams } : null,
      primParams: e.primParams ? { ...e.primParams } : null,
      corners: e.corners ? { ...e.corners, r: e.corners.r.slice(), box: e.corners.box.slice() } : null,
      boolOp: e.boolOp || null,
      genP: e.genP ? { ...e.genP } : null,
      genOff: !!e.genOff,
      symmetrySourceId: e.symmetrySourceId != null ? e.symmetrySourceId : null,
      symAxis: e.symAxis || null,
      symOffset: e.symOffset != null ? e.symOffset : null,
      isMirrorOf: e.isMirrorOf != null ? e.isMirrorOf : null,
      lightColor: e.lightColor != null ? e.lightColor : null,
      lightIntensity: e.lightIntensity != null ? e.lightIntensity : null,
      lightDistance: e.lightDistance != null ? e.lightDistance : null,
      lightDecay: e.lightDecay != null ? e.lightDecay : null,
      lightAngle: e.lightAngle != null ? e.lightAngle : null,
      lightPenumbra: e.lightPenumbra != null ? e.lightPenumbra : null,
      lightCastShadow: e.lightCastShadow != null ? !!e.lightCastShadow : null
    };
    if (isCustomGeomKind(e.kind) && geometry) {
      s.hairGeometry = serializeGeometry(geometry);
      if (e.splinePoints) {
        s.splinePoints = e.splinePoints.map(p => [p.x, p.y, p.z]);
        s.splineSharp = e.splineSharp ? e.splineSharp.slice() : e.splinePoints.map(() => false);
        s.splineHandles = hasHandles(e) ? SplinePath.packHandles(e.splineHandles) : null;
        s.closed = !!e.closed;
        s.latheSegments = e.latheSegments != null ? e.latheSegments : null;
        s.latheCaps = e.latheCaps !== false;
        s.tubeRootRadius = e.tubeRootRadius != null ? e.tubeRootRadius : null;
        s.tubeTipRadius = e.tubeTipRadius != null ? e.tubeTipRadius : null;
        s.tubeRadialSegments = e.tubeRadialSegments != null ? e.tubeRadialSegments : null;
        s.wallWidth = e.wallWidth != null ? e.wallWidth : null;
        s.wallHeight = e.wallHeight != null ? e.wallHeight : null;
        s.wallAlign = e.wallAlign || null;
        s.extrudeDepth = e.extrudeDepth != null ? e.extrudeDepth : null;
        s.extrudeBevel = e.extrudeBevel != null ? e.extrudeBevel : null;
        s.extrudeBevelSize = e.extrudeBevelSize != null ? e.extrudeBevelSize : null;
      }
      if (e.kind === 'text') {
        s.text = e.text != null ? e.text : null;
        s.fontKey = e.fontKey || null;
        s.textSize = e.textSize != null ? e.textSize : null;
        s.textDepth = e.textDepth != null ? e.textDepth : null;
        s.textBevel = e.textBevel != null ? e.textBevel : null;
        s.textBevelSize = e.textBevelSize != null ? e.textBevelSize : null;
        // "Adaptar a Curva" -- ver layoutTextOnSpline.
        s.textSplineTargetId = e.textSplineTargetId != null ? e.textSplineTargetId : null;
        s.textLetterCount = e.textLetterCount != null ? e.textLetterCount : null;
        s.textStartPercent = e.textStartPercent != null ? e.textStartPercent : null;
        s.textCoveragePercent = e.textCoveragePercent != null ? e.textCoveragePercent : null;
        s.textAlignToTangent = e.textAlignToTangent !== false;
        s.textFlipUp = !!e.textFlipUp;
        s.textReverseDirection = !!e.textReverseDirection;
        s.textTiltDeg = e.textTiltDeg != null ? e.textTiltDeg : null;
      }
    } else if (e.sculpted && !e.corners && geometry && geometry.attributes.position) {
      // Solo se guardan los vertices de las figuras que de verdad se
      // esculpieron -- las demas se reconstruyen con su geometria de
      // siempre, mas liviano para el historial de deshacer/rehacer.
      s.sculptPositions = Array.from(geometry.attributes.position.array, v => Math.round(v * 1e4) / 1e4); // liviano para deshacer
      // Subdivision Dinamica (ver dyntopoSubdivideNearBrush mas abajo)
      // puede haber cambiado la TOPOLOGIA (mas vertices/triangulos que la
      // version "de fabrica" del kind) -- sin guardar tambien el indice
      // (y el UV, si tiene) no habria forma de reconstruir esos triangulos
      // nuevos al deshacer/rehacer o al guardar/abrir el diseño.
      if (geometry.index) {
        s.sculptIndex = Array.from(geometry.index.array);
      } else {
        s.sculptLoose = true; // Edicion de caras: triangulos sueltos, sin indice
      }
      if (geometry.attributes.uv) {
        s.sculptUv = Array.from(geometry.attributes.uv.array);
      }
    }
    if (e.rig) s.rig = { ...copyRig(e.rig), atRest: !e._rig };
    if (e.painted && geometry?.attributes.color) {
      s.paintColors = Array.from(geometry.attributes.color.array, v => Math.round(v * 1000) / 1000);
      s.paintBase = e.paintBase ?? null;
    }
    return s;
}

// Reconstruye UNA figura suelta (sin registrarla en sceneObjects ni
// resolver de que grupo es hijo) a partir de un snapshot armado por
// snapshotEntry() -- separado de rebuildSceneFrom() (deshacer/rehacer,
// abrir diseño) para poder reusarlo tambien en deepCloneSubtree() (clonar
// un Grupo/Nulo entero, ver mas abajo) sin repetir esta lista larga de
// campos en dos lugares. Devuelve la entry lista para agregar a
// sceneObjects/scene y (si corresponde) parentear.
function buildEntryFromSnapshot(s) {
  const extraOpts = {
    roughness: s.roughness,
    metalness: s.metalness,
    opacity: s.opacity,
    wireframe: s.wireframe,
    primParams: s.primParams || undefined,
    geometryData: s.hairGeometry,
    closed: !!s.closed,
    lightColor: s.lightColor != null ? s.lightColor : undefined,
    lightIntensity: s.lightIntensity != null ? s.lightIntensity : undefined,
    lightDistance: s.lightDistance != null ? s.lightDistance : undefined,
    lightDecay: s.lightDecay != null ? s.lightDecay : undefined,
    lightAngle: s.lightAngle != null ? s.lightAngle : undefined,
    lightPenumbra: s.lightPenumbra != null ? s.lightPenumbra : undefined,
    lightCastShadow: s.lightCastShadow != null ? s.lightCastShadow : undefined
  };
  const built = buildObject(s.kind, s.color != null ? s.color : undefined, extraOpts);
  built.node.position.set(s.px, s.py, s.pz);
  built.node.rotation.set(s.rx, s.ry, s.rz);
  built.node.scale.set(s.sx, s.sy, s.sz);
  built.node.visible = s.visible;
  let sculpted = false;
  if (!isCustomGeomKind(s.kind) && s.sculptPositions && built.node.geometry && built.node.geometry.attributes.position) {
    const geo = built.node.geometry;
    // Los diseños guardados antes de "sculptLoose" se reconocen porque la
    // cantidad de vertices no es la de fabrica.
    const loose = s.sculptLoose || (!s.sculptIndex && geo.attributes.position.array.length !== s.sculptPositions.length && s.sculptPositions.length % 9 === 0);
    if (s.sculptIndex || loose) {
      // La topologia pudo haber crecido (Subdivision Dinamica del
      // Esculpir) -- en vez de pisar solo las posiciones de la geometria
      // "de fabrica" recien construida (que ya no tiene la cantidad
      // correcta de vertices/triangulos), se reemplazan posicion+UV+indice
      // enteros por los que quedaron guardados.
      geo.setAttribute('position', new THREE.Float32BufferAttribute(s.sculptPositions, 3));
      if (s.sculptUv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(s.sculptUv, 2));
      else geo.deleteAttribute('uv');
      geo.setIndex(s.sculptIndex || null);
      geo.clearGroups();
      geo.computeVertexNormals();
      geo.computeBoundingSphere();
      sculpted = true;
    } else if (geo.attributes.position.array.length === s.sculptPositions.length) {
      // Dato guardado antes de que existiera Subdivision Dinamica (sin
      // sculptIndex) -- misma cantidad de vertices de siempre, alcanza con
      // pisar el arreglo de posiciones tal cual se hacia antes.
      geo.attributes.position.array.set(s.sculptPositions);
      geo.attributes.position.needsUpdate = true;
      geo.computeVertexNormals();
      geo.computeBoundingSphere();
      sculpted = true;
    }
  }
  built.pickMesh.userData.ownerId = s.id;
  // La textura se restaura de forma ASINCRONICA (decodificar un dataURL
  // pasa por un <img>/onload, aunque sea practicamente instantaneo al ser
  // local) -- por eso no puede ir en "extraOpts" como el resto de las
  // propiedades del material: buildObject() es sincronico y ya devolvio el
  // material armado. Igual que sculptPositions arriba, se aplica ENCIMA del
  // material recien creado; hasta que resuelva, la figura se ve con su
  // color solido nomas (aparece la imagen un instante despues, imperceptible).
  const entry = {
    id: s.id, kind: s.kind, mesh: built.node, pickMesh: built.pickMesh,
    visible: s.visible, parentId: s.parentId != null ? s.parentId : null,
    sculpted, xray: s.xray != null ? s.xray : null, locked: !!s.locked, name: s.name || null, collapsed: !!s.collapsed, isHairGroup: !!s.isHairGroup,
    textureDataUrl: s.textureDataUrl || null,
    matPreset: s.matPreset || null,
    matClearcoat: s.matClearcoat || 0,
    matTransmission: s.matTransmission || 0,
    matIor: s.matIor != null ? s.matIor : 1.5,
    matThickness: s.matThickness != null ? s.matThickness : null,
    matGlow: s.matGlow || 0,
    matGlowColor: s.matGlowColor || null,
    fx: s.fx ? JSON.parse(JSON.stringify(s.fx)) : null,
    fur: s.fur ? JSON.parse(JSON.stringify(s.fur)) : null,
    hairHost: s.hairHost,
    gradEnabled: !!s.gradEnabled,
    gradA: s.gradA || '#ff4fd8',
    gradB: s.gradB || '#ffd34f',
    gradAng: s.gradAng != null ? s.gradAng : 90,
    gradAmt: s.gradAmt != null ? s.gradAmt : 1,
    texLib: s.texLib || '',
    texInk: s.texInk || '#281810',
    texTiles: s.texTiles != null ? s.texTiles : 2,
    texBump: s.texBump != null ? s.texBump : 0.35,
    texTint: s.texTint !== false,
    texMM: s.texMM || 0,
    texBase: s.texBase || 0,
    texRatio: s.texRatio || 1,
    texRot: !!s.texRot,
    layer: s.layer ? { ...s.layer } : null,
    textureAspect: s.textureAspect || null,
    stickers: s.stickers ? s.stickers.map(k => ({ ...k })) : null,
    decalExtrusion: s.decalExtrusion || null,
    rig: s.rig ? copyRig(s.rig) : null,
    asm: s.asm ? { ...s.asm } : null,
    sim: s.sim ? JSON.parse(JSON.stringify(s.sim)) : null,
    tour: s.tour ? { ...s.tour } : null,
    cam: s.cam ? { ...s.cam } : null,
    decalSideColor: s.decalSideColor != null ? s.decalSideColor : null,
    clonerMode: s.clonerMode || null,
    clonerCount: s.clonerCount != null ? s.clonerCount : null,
    clonerSourceId: s.clonerSourceId != null ? s.clonerSourceId : null,
    clonerChildIds: s.clonerChildIds ? [...s.clonerChildIds] : null,
    sepX: s.sepX, sepY: s.sepY, sepZ: s.sepZ,
    radius: s.radius, rotCopies: s.rotCopies,
    clonerAxis: s.clonerAxis || null,
    clonerRotAxis: s.clonerRotAxis || null,
    circleCenter: s.circleCenter ? { x: s.circleCenter.x, y: s.circleCenter.y, z: s.circleCenter.z } : null,
    clonerOriginLocal: s.clonerOriginLocal ? { x: s.clonerOriginLocal.x, y: s.clonerOriginLocal.y, z: s.clonerOriginLocal.z } : null,
    clonerOriginQuat: s.clonerOriginQuat ? [...s.clonerOriginQuat] : null,
    randomPos: s.randomPos || 0,
    randomRot: s.randomRot || 0,
    randomScale: s.randomScale || 0,
    randomSeed: s.randomSeed != null ? s.randomSeed : null,
    scaleProgressive: !!s.scaleProgressive,
    scaleProgressiveInvert: !!s.scaleProgressiveInvert,
    clonerCloneTotal: s.clonerCloneTotal != null ? s.clonerCloneTotal : null,
    clonerCloneIndex: s.clonerCloneIndex != null ? s.clonerCloneIndex : null,
    gridX: s.gridX != null ? s.gridX : null,
    gridY: s.gridY != null ? s.gridY : null,
    gridZ: s.gridZ != null ? s.gridZ : null,
    gridSepX: s.gridSepX != null ? s.gridSepX : null,
    gridSepY: s.gridSepY != null ? s.gridSepY : null,
    gridSepZ: s.gridSepZ != null ? s.gridSepZ : null,
    gridRotDeg: s.gridRotDeg != null ? s.gridRotDeg : null,
    gridRotAxis: s.gridRotAxis || null,
    clonerSplineId: s.clonerSplineId != null ? s.clonerSplineId : null,
    clonerSplineAlign: s.clonerSplineAlign !== false,
    clonerObjId: s.clonerObjId != null ? s.clonerObjId : null,
    cornerAxis: s.cornerAxis != null ? s.cornerAxis : null,
    cornerMargin: s.cornerMargin != null ? s.cornerMargin : null,
    clonerObjDist: s.clonerObjDist || 'vertices',
    clonerObjAlign: s.clonerObjAlign !== false,
    clonerObjOffset: s.clonerObjOffset != null ? s.clonerObjOffset : 0,
    aimTargetId: s.aimTargetId != null ? s.aimTargetId : null,
    aimLocalAxis: Array.isArray(s.aimLocalAxis) ? [...s.aimLocalAxis] : null,
    splinePreset: s.splinePreset || null,
    splineParams: s.splineParams ? { ...s.splineParams } : undefined,
    primParams: s.primParams ? { ...s.primParams } : undefined,
    boolOp: s.boolOp || null,
    genP: s.genP ? { ...s.genP } : null,
    genOff: !!s.genOff,
    symmetrySourceId: s.symmetrySourceId != null ? s.symmetrySourceId : null,
    symAxis: s.symAxis, symOffset: s.symOffset,
    isMirrorOf: s.isMirrorOf != null ? s.isMirrorOf : null,
    lightColor: s.lightColor != null ? s.lightColor : undefined,
    lightIntensity: s.lightIntensity != null ? s.lightIntensity : undefined,
    lightDistance: s.lightDistance != null ? s.lightDistance : undefined,
    lightDecay: s.lightDecay != null ? s.lightDecay : undefined,
    lightAngle: s.lightAngle != null ? s.lightAngle : undefined,
    lightPenumbra: s.lightPenumbra != null ? s.lightPenumbra : undefined,
    lightCastShadow: s.lightCastShadow != null ? !!s.lightCastShadow : undefined,
    splinePoints: s.splinePoints ? s.splinePoints.map(a => new THREE.Vector3(a[0], a[1], a[2])) : undefined,
    splineSharp: s.splineSharp ? s.splineSharp.slice() : undefined,
    splineHandles: s.splineHandles ? SplinePath.unpackHandles(s.splineHandles) : undefined,
    closed: !!s.closed,
    latheSegments: s.latheSegments != null ? s.latheSegments : undefined,
    latheCaps: s.latheCaps !== false,
    tubeRootRadius: s.tubeRootRadius != null ? s.tubeRootRadius : undefined,
    tubeTipRadius: s.tubeTipRadius != null ? s.tubeTipRadius : undefined,
    tubeRadialSegments: s.tubeRadialSegments != null ? s.tubeRadialSegments : undefined,
    wallWidth: s.wallWidth != null ? s.wallWidth : undefined,
    wallHeight: s.wallHeight != null ? s.wallHeight : undefined,
    wallAlign: s.wallAlign || undefined,
    extrudeDepth: s.extrudeDepth != null ? s.extrudeDepth : undefined,
    extrudeBevel: s.extrudeBevel != null ? s.extrudeBevel : undefined,
    extrudeBevelSize: s.extrudeBevelSize != null ? s.extrudeBevelSize : undefined,
    text: s.text != null ? s.text : undefined,
    fontKey: s.fontKey || undefined,
    textSize: s.textSize != null ? s.textSize : undefined,
    textDepth: s.textDepth != null ? s.textDepth : undefined,
    textBevel: s.textBevel != null ? s.textBevel : undefined,
    textBevelSize: s.textBevelSize != null ? s.textBevelSize : undefined,
    textSplineTargetId: s.textSplineTargetId != null ? s.textSplineTargetId : null,
    textLetterCount: s.textLetterCount != null ? s.textLetterCount : undefined,
    textStartPercent: s.textStartPercent != null ? s.textStartPercent : undefined,
    textCoveragePercent: s.textCoveragePercent != null ? s.textCoveragePercent : undefined,
    textAlignToTangent: s.textAlignToTangent !== false,
    textFlipUp: !!s.textFlipUp,
    textReverseDirection: !!s.textReverseDirection,
    textTiltDeg: s.textTiltDeg != null ? s.textTiltDeg : undefined
  };
  if (s.anim) entry.anim = JSON.parse(JSON.stringify(s.anim));
  if (s.bevelType) entry.bevelType = s.bevelType;
  if (s.bevelSeg) entry.bevelSeg = s.bevelSeg;
  if (s.bevelLook) entry.bevelLook = { ...s.bevelLook };
  if (s.sideLook) entry.sideLook = { ...s.sideLook };
  if (s.corners && s.kind === 'cube' && !s.sculptPositions) {
    entry.corners = { axis: s.corners.axis, r: s.corners.r.slice(), box: (s.corners.box || UNIT_BOX).slice(), flat: s.corners.flat || null, miter: s.corners.miter || null, bevel: s.corners.bevel || null };
    entry.sculpted = !!entry.corners.flat;
    applyCorners(entry);
  }
  const painted = built.node.geometry;
  if (s.paintColors && built.node.material && painted && s.paintColors.length === painted.attributes.position.count * 3) {
    painted.setAttribute('color', new THREE.Float32BufferAttribute(s.paintColors, 3));
    built.node.material.vertexColors = true;
    built.node.material.needsUpdate = true;
    entry.painted = true;
    entry.paintBase = s.paintBase;
  }
  // La textura se restaura de forma ASINCRONICA (decodificar un dataURL pasa
  // por un <img>/onload, aunque sea practicamente instantaneo al ser local)
  // -- por eso no puede ir en "extraOpts" como el resto de las propiedades
  // del material: buildObject() es sincronico y ya devolvio el material
  // armado. Igual que sculptPositions arriba, se aplica ENCIMA del material
  // recien creado; hasta que resuelva, la figura se ve con su color solido
  // nomas (aparece la imagen un instante despues, imperceptible). Si ademas
  // esta Calcomania tenia Extrusion puesta, recien ahi (con la imagen ya
  // decodificada, ver getFrontMaterial/applyDecalExtrusion mas arriba) se
  // puede volver a trazar su contorno y reconstruir la figura solida.
  if (s.textureDataUrl && built.node.material) {
    loadTextureFromDataUrl(s.textureDataUrl).then(tex => {
      applyTextureToMaterial(getFrontMaterial(entry), tex);
      if (entry.kind === 'model') dressModelTexture(entry, tex, s.color);
      if (entry.decalExtrusion) applyDecalExtrusion(entry, entry.decalExtrusion);
      syncEntryMaterialFX(entry, getFrontMaterial);
    }).catch(err => console.error('No se pudo restaurar una textura guardada:', err));
  } else if (built.node.material) {
    syncEntryMaterialFX(entry, getFrontMaterial);
  }
  return entry;
}

function rebuildSceneFrom(snap) {
  transform.detach();
  clearEditOverlays();
  stopRigPlay();
  rigEntryId = null;
  animation?.drop();
  sceneObjects.forEach(e => { scene.remove(e.mesh); disposeEntry(e); });
  sceneObjects.clear();
  hairGroupId = null;
  multiSelectedIds.clear();
  let maxId = 0;
  snap.forEach(s => {
    const entry = buildEntryFromSnapshot(s);
    scene.add(entry.mesh);
    sceneObjects.set(s.id, entry);
    if (s.id > maxId) maxId = s.id;
  });
  sceneObjects.forEach(e => {
    if (e.parentId != null && sceneObjects.has(e.parentId)) {
      sceneObjects.get(e.parentId).mesh.add(e.mesh);
    }
  });
  objIdCounter = maxId + 1;
  loadRigs(sceneObjects.values());
  sceneObjects.forEach(e => { if (e.boolOp) e._boolSig = boolSignature(e, boolGroups(e)); });
  updateBooleanView();
  sceneObjects.forEach(e => { if (isGenerator(e)) e._sig = sourceSignature(generatorSourceId(e)); });
  selectObject(null);
  assembly.refresh();
  animation?.refresh();
}

function restoreSnapshot(snap) {
  const prevSelectedId = selectedId;
  const wasEdit = toolMode === 'edit';
  const wasRig = toolMode === 'rig';
  const prevMulti = Array.from(multiSelectedIds);
  rebuildSceneFrom(snap);
  if (prevSelectedId != null && sceneObjects.has(prevSelectedId)) {
    prevMulti.forEach(id => { if (sceneObjects.has(id)) multiSelectedIds.add(id); });
    selectObject(prevSelectedId);
    const restored = sceneObjects.get(prevSelectedId);
    if (wasEdit && restored && isSolidBooleanCandidate(restored)) {
      hideAllRigs();
      editEntryId = restored.id;
      editSelectedGroups = new Set();
      refreshEditOverlays();
    } else if (wasRig && restored && rigBodyFor(restored.id)) {
      enterRigMode(restored);
      rebuildRigOverlay();
      updateRigUI();
    } else if (wasEdit || wasRig) {
      setMode(lastObjectTransformMode || 'translate');
    }
  } else if (wasEdit || wasRig) {
    setMode(lastObjectTransformMode || 'translate');
  }
  updateHistoryButtons();
}

// Devuelve el id de la figura + TODOS sus descendientes (recursivo por
// parentId, sin importar cuantos niveles de grupos haya) -- cada padre
// aparece antes que sus hijos.
function getSubtreeIds(rootId) {
  const ids = [rootId];
  for (let i = 0; i < ids.length; i++) {
    const pid = ids[i];
    sceneObjects.forEach(e => { if (e.parentId === pid) ids.push(e.id); });
  }
  return ids;
}

// Reporte de Andres: "las clonaciones y simetria tambien deben funcionar
// cuando hay grupos hechos, si el grupo ya lleva clonaciones, simetria
// deben funcionar igual". Antes, tanto Duplicar (📋) como el Clonador de
// matriz clonaban un Grupo/Nulo como una cascara VACIA -- ni copiaban lo
// que tenia adentro, ni conservaban que ESE Nulo fuera a su vez un
// Clonador o una Simetria (ver "Pendiente": "Clonar un grupo no clona lo
// que tiene adentro"). Esta funcion clona una figura CUALQUIERA -- y, si
// es un Grupo, TODO su contenido, recursivamente, sin importar cuantos
// niveles de grupos/Clonadores/Simetrias anidados tenga adentro.
//
// Se apoya en snapshotEntry()/buildEntryFromSnapshot() -- el mismo
// mecanismo ya probado a fondo por Deshacer/Rehacer y Guardar/Abrir --
// asi cada figura (con su geometria, parametros de generador, texto, etc.)
// sale identica a como saldria de un Ctrl+Z, sin repetir esa lista larga
// de campos en un tercer lugar.
//
// Devuelve el id de la copia de la RAIZ. Los hijos clonados quedan
// parenteados con `.add()` (no `.attach()`) conservando su transform LOCAL
// tal cual el original -- para que la copia completa se mueva/rote como
// una unidad rigida sin importar donde la reposicione despues quien llamo
// a esta funcion (el Clonador la reubica en su formula de posiciones; la
// Simetria la espeja entera con mirrorEntrySubtreeInPlace, ver abajo). La
// raiz queda SUELTA (agregada directo a `scene`, sin padre) -- reparentarla
// es responsabilidad de quien llama.
// Vuelve a doblar las figuras con esqueleto recien reconstruidas (cuando ya
// estan todas en su grupo).
function loadRigs(entries) {
  Array.from(entries).forEach(e => {
    if (!hasRig(e) || e._rig) return;
    const atRest = !!e.rig.atRest;
    delete e.rig.atRest;
    showRig(e, atRest);
  });
}

// Al duplicar, "cuelga de" y "pivote en" pasan a las piezas copiadas
function remapJoints(oldToNew) {
  oldToNew.forEach(newId => {
    const e = sceneObjects.get(newId), spin = e && e.fx && e.fx.spin;
    if (!spin) return;
    const to = v => v && oldToNew.has(Number(v)) ? String(oldToNew.get(Number(v))) : v;
    e.fx = { ...e.fx, spin: { ...spin, hang: to(spin.hang), pivot: to(spin.pivot) } };
  });
}

function deepCloneSubtree(rootId, copied) {
  const back = animation?.suspend(); // se copia la figura quieta
  try { return cloneSubtree(rootId, copied); } finally { back?.(); }
}

function cloneSubtree(rootId, copied) {
  const ids = getSubtreeIds(rootId);
  const oldToNew = new Map();

  ids.forEach(oldId => {
    const src = sceneObjects.get(oldId);
    const snap = snapshotEntry(src);
    snap.id = objIdCounter++;
    snap.parentId = null; // se resuelve mas abajo, con los ids ya mapeados
    const entry = buildEntryFromSnapshot(snap);
    scene.add(entry.mesh);
    sceneObjects.set(snap.id, entry);
    oldToNew.set(oldId, snap.id);
  });

  // Un Clonador Circular guarda su centro (`circleCenter`) en espacio
  // MUNDO, calculado una sola vez al crearlo (ver circularSlotPosition) --
  // si esta copia entera termina reubicada en otro lugar del mundo (porque
  // la reposiciono el Clonador de matriz, o la espejo la Simetria), ese
  // centro viejo quedaria apuntando al lugar de ANTES de clonar, corriendo
  // el circulo la proxima vez que se toque un control de ESE clonador
  // anidado. Se lo saca de la copia -- `updateClonerLive()` ya sabe
  // auto-repararse tomando la posicion ACTUAL como centro nuevo la primera
  // vez que lo note faltante (el mismo mecanismo ya probado para diseños
  // viejos, ver el bug "queda una al medio"), y para cuando se llega aca la
  // posicion de esta copia ya es la definitiva.
  ids.forEach(oldId => {
    const dst = sceneObjects.get(oldToNew.get(oldId));
    if (dst.clonerMode === 'circular') dst.circleCenter = null;
  });

  // Rearmar el arbol (mismos padres/hijos relativos que el original) y
  // volver a apuntar las referencias cruzadas (Clonador->original/copias,
  // Simetria->espejo, Texto->curva-objetivo) a la copia nueva
  // correspondiente -- SOLO si el objetivo tambien es parte de este mismo
  // grupo clonado. Si algo apuntara a una figura de AFUERA del grupo (por
  // ejemplo un Texto "adaptado a curva" con la curva en otro lado de la
  // escena), el vinculo se CORTA (null), no se deja apuntando a la figura
  // vieja -- mismo criterio ya usado por Duplicar (📋) de siempre: clonar
  // rompe vínculos especiales hacia AFUERA de lo que se esta clonando, para
  // que el clon quede independiente en vez de compartir a escondidas.
  const remap = (v) => (v != null && oldToNew.has(v)) ? oldToNew.get(v) : null;
  ids.forEach(oldId => {
    const src = sceneObjects.get(oldId);
    const dst = sceneObjects.get(oldToNew.get(oldId));
    if (src.parentId != null && oldToNew.has(src.parentId)) {
      sceneObjects.get(oldToNew.get(src.parentId)).mesh.add(dst.mesh);
      dst.parentId = oldToNew.get(src.parentId);
    }
    dst.clonerSourceId = remap(dst.clonerSourceId);
    if (Array.isArray(dst.clonerChildIds)) dst.clonerChildIds = dst.clonerChildIds.map(remap).filter(v => v != null);
    dst.clonerSplineId = remap(dst.clonerSplineId) || dst.clonerSplineId;
    dst.clonerObjId = remap(dst.clonerObjId) || dst.clonerObjId;
    dst.symmetrySourceId = remap(dst.symmetrySourceId);
    dst.isMirrorOf = remap(dst.isMirrorOf);
    dst.textSplineTargetId = remap(dst.textSplineTargetId);
    if (oldToNew.has(dst.hairHost)) dst.hairHost = oldToNew.get(dst.hairHost);
    if (dst.rig) dst.rig.attach = dst.rig.attach.map(a => ({ ...a, id: remap(a.id) })).filter(a => a.id != null);
  });
  loadRigs(Array.from(oldToNew.values()).map(id => sceneObjects.get(id)));
  remapJoints(oldToNew);
  if (copied) oldToNew.forEach((v, k) => copied.set(k, v));

  return oldToNew.get(rootId);
}

// Espeja sobre un eje (0=X, 1=Y, 2=Z), EN EL LUGAR, cada nodo de un grupo ya clonado (ver
// deepCloneSubtree) -- el mismo truco que ya se usaba para espejar una
// sola figura (negar posicion X, negar rotacion Y/Z, invertir el orden de
// los vertices de cada triangulo + recalcular normales si tiene geometria
// propia) pero aplicado a TODOS los niveles de la jerarquia, no solo a la
// raiz. Espejar cada nivel de la misma forma se compone bien a traves de
// una cadena de padres/hijos (es la misma tecnica que usa cualquier
// programa 3D para espejar un grupo/armazon entero, no figura por figura
// a mano) -- asi la Simetria tambien funciona sobre un Grupo completo,
// incluyendo cualquier Clonador/Simetria que ya tuviera adentro.
function mirrorEntrySubtreeInPlace(rootId, ax = 0, keepSymmetric = false) {
  const ids = getSubtreeIds(rootId);
  ids.forEach(id => {
    const e = sceneObjects.get(id);
    bakeRig(e); // el espejo es una copia de lo que se ve; los huesos los lleva la original
    e.mesh.position.setComponent(ax, -e.mesh.position.getComponent(ax));
    const rot = [e.mesh.rotation.x, e.mesh.rotation.y, e.mesh.rotation.z].map((v, i) => (i === ax ? v : -v));
    e.mesh.rotation.set(rot[0], rot[1], rot[2]);
    // El pelo (hair) queda afuera a proposito, igual que en el espejo de
    // una sola figura de siempre: su geometria no se vuelve a espejar (ver
    // "Pendiente" -- limitacion conocida), solo su posicion/rotacion.
    dropStaleCorners(e);
    if (e.corners) {
      e.corners = mirrorCorners(e.corners, ax);
      applyCorners(e);
    } else if (e.kind === 'opening') {
      if (ax === 0) {
        e.primParams = { ...e.primParams, hinge: e.primParams.hinge === 'derecha' ? 'izquierda' : 'derecha' };
        e.mesh.geometry.dispose();
        e.mesh.geometry = buildOpeningGeometry(e.primParams);
      }
    } else if (e.kind !== 'hair' && !(e.kind === 'hardware' && ax !== 1) && e.mesh.geometry && e.mesh.geometry.attributes.position &&
      !(keepSymmetric && looksSameMirrored(e, ax, ids.length === 1))) {
      const geo = e.mesh.geometry;
      const posAttr = geo.attributes.position;
      for (let i = 0; i < posAttr.count; i++) posAttr.setComponent(i, ax, -posAttr.getComponent(i, ax));
      if (ax !== 0) e.sculpted = true; // un cono espejado en Y ya no es "de fabrica": hay que guardar su forma
      if (e.mesh.isLine) {
        // una curva es una linea: no tiene triangulos que dar vuelta
      } else if (geo.index) {
        const idxArr = geo.index.array;
        for (let t = 0; t < idxArr.length; t += 3) {
          const tmp = idxArr[t + 1];
          idxArr[t + 1] = idxArr[t + 2];
          idxArr[t + 2] = tmp;
        }
        geo.index.needsUpdate = true;
      } else {
        // Sin indice (ExtrudeGeometry/TextGeometry -- Texto 3D, el generador
        // "Extrusion" de un perfil, y ahora tambien una Calcomania extruida,
        // ver applyDecalExtrusion mas arriba: cada triangulo son 3 vertices
        // SUELTOS, sin compartir con otros triangulos) -- invertir el
        // sentido de giro aca significa cambiar de lugar los vertices 2 y 3
        // de CADA triangulo en TODOS los atributos a la vez (no solo
        // posicion, que ya se espejo en X arriba), para que uv/normal sigan
        // correspondiendose con la posicion que les toca. Sin este intercambio,
        // una figura solida espejada (Simetria) quedaba con las normales
        // mirando para adentro -- invisible o con la iluminacion invertida.
        Object.keys(geo.attributes).forEach(name => {
          const attr = geo.attributes[name];
          const itemSize = attr.itemSize;
          const arr = attr.array;
          const tmp = new arr.constructor(itemSize);
          for (let t = 0; t < attr.count; t += 3) {
            const i1 = (t + 1) * itemSize, i2 = (t + 2) * itemSize;
            for (let k = 0; k < itemSize; k++) tmp[k] = arr[i1 + k];
            for (let k = 0; k < itemSize; k++) arr[i1 + k] = arr[i2 + k];
            for (let k = 0; k < itemSize; k++) arr[i2 + k] = tmp[k];
          }
          attr.needsUpdate = true;
        });
      }
      posAttr.needsUpdate = true;
      if (!e.mesh.isLine) geo.computeVertexNormals();
      geo.computeBoundingBox();
      geo.computeBoundingSphere();
      if (keepSymmetric) {
        // Que el volteo quede guardado (deshacer, abrir) y que la curva de
        // origen (extrusion, torno, tubo) quede del mismo lado que la forma.
        if (!isCustomGeomKind(e.kind)) e.sculpted = true;
        const flip = v => v.setComponent(ax, -v.getComponent(ax));
        (e.splinePoints || []).forEach(flip);
        if (e.sim) mirrorSim(e.sim, ax);
        if (hasHandles(e)) e.splineHandles.forEach(h => { flip(h.i); flip(h.o); });
      }
    }
  });
}

// La figura es igual a su reflejo sobre `ax`: no hace falta tocar su malla (asi
// una tabla sigue siendo una tabla y conserva sus medidas y opciones).
function looksSameMirrored(e, ax, alone) {
  if (e.textureDataUrl || e.kind === 'decal' || (e.sculpted && !isCustomGeomKind(e.kind))) return false;
  const geo = e.mesh.geometry, pos = geo.attributes.position;
  geo.computeBoundingBox();
  const size = geo.boundingBox.getSize(new THREE.Vector3());
  const tol = Math.max(size.x, size.y, size.z) * 1e-3 || 1e-6;
  const sum = alone ? geo.boundingBox.min.getComponent(ax) + geo.boundingBox.max.getComponent(ax) : 0;
  const cells = new Set(), p = [0, 0, 0];
  const read = i => { for (let k = 0; k < 3; k++) p[k] = pos.getComponent(i, k); };
  for (let i = 0; i < pos.count; i++) { read(i); cells.add(p.map(v => Math.round(v / tol)).join()); }
  for (let i = 0; i < pos.count; i++) {
    read(i);
    p[ax] = sum - p[ax];
    const [x, y, z] = p.map(v => Math.round(v / tol));
    let found = false;
    for (let dx = -1; dx <= 1 && !found; dx++) for (let dy = -1; dy <= 1 && !found; dy++) for (let dz = -1; dz <= 1 && !found; dz++) {
      found = cells.has(`${x + dx},${y + dy},${z + dz}`);
    }
    if (!found) return false;
  }
  return true;
}

// =====================================================================
// VOLTEAR (como en un editor de imagenes): la misma pieza se da vuelta en su
// lugar, izquierda-derecha o arriba-abajo segun como se esta mirando. No usa
// escalas negativas: se espeja la malla y se ajusta el giro.
// =====================================================================
function screenAxis(column) {
  const v = new THREE.Vector3().setFromMatrixColumn(activeCamera.matrixWorld, column);
  const abs = [Math.abs(v.x), Math.abs(v.y), Math.abs(v.z)];
  return abs.indexOf(Math.max(...abs));
}

// Lo que se voltea: lo elegido; de un Clonador o Simetria, su pieza original.
function flipTargets() {
  const ids = dropNested(selectionIds()).map(id => {
    let cur = sceneObjects.get(id);
    for (let guard = 0; cur && isGenerator(cur) && guard++ < 50; ) cur = sceneObjects.get(generatorSourceId(cur));
    return cur ? cur.id : null;
  }).filter(id => id != null);
  return Array.from(new Set(ids));
}

function mirrorStickers(entry, ax, center) {
  entry.stickers = entry.stickers.map(s => {
    const p = s.p.slice(), n = s.n.slice(), u = s.u.slice();
    p[ax] = center - p[ax]; n[ax] = -n[ax]; u[ax] = -u[ax];
    return { ...s, p, n, u, rot: -(s.rot || 0) };
  });
}

function flipEntry(entry, axis, target) {
  entry.mesh.updateWorldMatrix(true, false);
  const worldQuat = entry.mesh.getWorldQuaternion(new THREE.Quaternion());
  const turn = new THREE.Matrix4().makeRotationFromQuaternion(worldQuat);
  // Eje propio de la pieza que mas coincide con el eje del mundo a voltear
  const along = [0, 1, 2].map(k => Math.abs(turn.elements[k * 4 + axis]));
  const local = along.indexOf(Math.max(...along));
  const reflect = i => new THREE.Matrix4().makeScale(i === 0 ? -1 : 1, i === 1 ? -1 : 1, i === 2 ? -1 : 1);
  const flipped = new THREE.Quaternion().setFromRotationMatrix(reflect(axis).multiply(turn).multiply(reflect(local)));
  const position = entry.mesh.position.clone();

  const subtree = getSubtreeIds(entry.id).map(id => sceneObjects.get(id));
  const marked = subtree.filter(e => e.stickers && e.mesh.geometry).map(e => {
    const geo = e.mesh.geometry;
    geo.computeBoundingBox();
    return { e, before: geo.attributes.position.array.slice(),
      sum: geo.boundingBox.min.getComponent(local) + geo.boundingBox.max.getComponent(local) };
  });
  mirrorEntrySubtreeInPlace(entry.id, local, true);
  marked.forEach(({ e, before, sum }) => {
    const now = e.mesh.geometry.attributes.position.array;
    const same = now.length === before.length && now.every((v, j) => v === before[j]);
    mirrorStickers(e, local, same ? sum : 0);
  });
  // Clonador lineal dentro de un grupo: la separacion tambien se voltea
  subtree.forEach(e => {
    const key = 'sep' + 'XYZ'[local];
    if (e.clonerMode === 'linear') e[key] = -(e[key] != null ? e[key] : (local === 0 ? 80 : 0));
  });

  entry.mesh.position.copy(position);
  const parentQuat = entry.mesh.parent.getWorldQuaternion(new THREE.Quaternion());
  entry.mesh.quaternion.copy(parentQuat.invert().multiply(flipped));
  // Vuelve a su lugar: el centro de la figura no se corre
  const after = entryWorldBox(entry);
  if (after.isEmpty() || !target) return;
  const move = target.clone().sub(after.getCenter(new THREE.Vector3()));
  moveEntryWorld(entry, move.x, move.y, move.z);
}

// horizontal = izquierda-derecha de la pantalla; si no, arriba-abajo
function flipSelection(horizontal) {
  const entries = flipTargets().map(id => sceneObjects.get(id));
  if (!entries.length) return;
  if (entries.some(isLocked)) { showToast('Está bloqueado: desbloquealo con el candado.', 'info'); return; }
  if (entries.some(e => getSubtreeIds(e.id).some(id => hasRig(sceneObjects.get(id))))) {
    showToast('Tiene esqueleto: quitalo antes de voltear.', 'info');
    return;
  }
  activeCamera.updateMatrixWorld();
  const axis = screenAxis(horizontal ? 0 : 1);
  // Varias piezas se voltean juntas, alrededor del centro de todas
  const boxes = entries.map(e => entryWorldBox(e));
  const all = new THREE.Box3();
  boxes.forEach(b => all.union(b));
  const middle = all.getCenter(new THREE.Vector3());
  entries.forEach((entry, i) => {
    let target = null;
    if (!boxes[i].isEmpty()) {
      target = boxes[i].getCenter(new THREE.Vector3());
      target.setComponent(axis, 2 * middle.getComponent(axis) - target.getComponent(axis));
    }
    flipEntry(entry, axis, target);
  });
  pushHistory();
  if (selectedId != null) selectObject(selectedId);
}
document.getElementById('flipHBtn').addEventListener('click', () => flipSelection(true));
document.getElementById('flipVBtn').addEventListener('click', () => flipSelection(false));

function pushHistory() {
  animation?.capture(); // lo movido con la linea de tiempo abierta queda como marca
  stopRigPlay();
  dropStaleRigs();
  openings.sync(); // cada puerta o ventana bien metida en su muro
  refreshGenerators();
  updateBooleans(true);
  refreshGenerators(); // si cambio la pieza original, sus copias y espejos cambian con ella
  const nextSnap = snapshotScene();
  if (historyIndex >= 0 && history[historyIndex]) {
    try {
      if (JSON.stringify(nextSnap) === JSON.stringify(history[historyIndex])) {
        updateHistoryButtons();
        return;
      }
    } catch (_) {}
  }
  history = history.slice(0, historyIndex + 1);
  history.push(nextSnap);
  if (history.length > 60) history.shift();
  historyIndex = history.length - 1;
  updateHistoryButtons();
  scheduleAutosave();
}

// Mientras se esta DIBUJANDO un trazo de Curva nuevo (splineEditingId
// todavia null), deshacer/rehacer aplican al trazo en construccion en vez
// de al historial general -- ver splineDraftHistory mas abajo (declarado
// junto al resto del estado de Curva). Esta funcion se llama tanto desde
// el historial general (pushHistory/restoreSnapshot) como desde el
// historial de trazo (pushSplineDraftHistory/restoreSplineDraftState), asi
// los botones (y los atajos Ctrl+Z/Ctrl+Y, que dependen de que el boton NO
// este disabled) siempre reflejan cual de los dos historiales esta activo
// en este momento.
function updateHistoryButtons() {
  const draftMode = (toolMode === 'spline' && splineEditingId == null);
  undoBtn.disabled = (draftMode && splinePoints.length > 0) ? false : (historyIndex <= 0);
  redoBtn.disabled = (draftMode && splineDraftHistoryIndex < splineDraftHistory.length - 1) ? false : (historyIndex >= history.length - 1);
}

undoBtn.addEventListener('click', () => {
  softbody?.finish(); // si algo esta cayendo, primero queda como esta
  if (toolMode === 'spline' && splineEditingId == null && splinePoints.length > 0) {
    undoSplineDraft();
    return;
  }
  if (historyIndex <= 0) return;
  historyIndex--;
  restoreSnapshot(history[historyIndex]);
  scheduleAutosave();
});
redoBtn.addEventListener('click', () => {
  if (toolMode === 'spline' && splineEditingId == null && splineDraftHistoryIndex < splineDraftHistory.length - 1) {
    redoSplineDraft();
    return;
  }
  if (historyIndex >= history.length - 1) return;
  historyIndex++;
  restoreSnapshot(history[historyIndex]);
  scheduleAutosave();
});
window.addEventListener('keydown', (e) => {
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) return;
  const key = e.key.toLowerCase();

  if (e.ctrlKey || e.metaKey) {
    if (key === 'z') { e.preventDefault(); undoBtn.click(); return; }
    if (key === 'y') { e.preventDefault(); redoBtn.click(); return; }
    if (toolMode === 'edit' && key === 'r') { e.preventDefault(); toggleEditArm('cut'); return; }
    if (key === 'g') { e.preventDefault(); if (e.shiftKey) ungroupSelection(); else groupSelection(); return; }
    if (key === '1' || e.code === 'Numpad1') { e.preventDefault(); switchCameraPreset('back'); return; }
    if (key === '3' || e.code === 'Numpad3') { e.preventDefault(); switchCameraPreset('left'); return; }
    if (key === '7' || e.code === 'Numpad7') { e.preventDefault(); switchCameraPreset('bottom'); return; }
    return;
  }

  if (e.shiftKey && key === 'd') {
    e.preventDefault();
    duplicateSelection();
    return;
  }
  if (e.shiftKey && key === 'a') {
    e.preventDefault();
    toggleQuickAddMenu();
    return;
  }

  if (e.key === 'Escape') {
    const menuOpen = (quickAddMenu && quickAddMenu.classList.contains('open')) ||
      (outlinerContextMenu && outlinerContextMenu.classList.contains('open')) ||
      (editContextMenu && editContextMenu.classList.contains('open'));
    closeQuickAddMenu();
    closeOutlinerContextMenu();
    if (typeof closeEditContextMenu === 'function') closeEditContextMenu();
    if (!menuOpen && pivotEditMode) { setPivotEditMode(false); return; }
    // Esc sube un nivel: de la pieza a su grupo, y del grupo a nada
    if (!menuOpen && selectedId != null && ['translate', 'rotate', 'scale'].includes(toolMode)) {
      const p = sceneObjects.get(selectedId).parentId;
      selectObject(multiSelectedIds.size > 1 ? null : (p != null ? p : null));
    }
    return;
  }
  if (e.key === 'F2') {
    if (selectedId != null) { e.preventDefault(); startInlineRename(selectedId); }
    return;
  }
  if (key === 'n') { e.preventDefault(); toggleSidePanelBtn.click(); return; }
  if (key === 'q') { e.preventDefault(); fourViewBtn.click(); return; }
  if (key === '1' || e.code === 'Numpad1') {
    e.preventDefault();
    if (toolMode === 'edit' && !e.code.startsWith('Numpad')) { setEditPickKind('point'); return; }
    switchCameraPreset('front'); return;
  }
  if (key === '2' && toolMode === 'edit' && !e.code.startsWith('Numpad')) {
    e.preventDefault();
    setEditPickKind('edge'); return;
  }
  if (key === '3' || e.code === 'Numpad3') {
    e.preventDefault();
    if (toolMode === 'edit' && !e.code.startsWith('Numpad')) { setEditPickKind('face'); return; }
    switchCameraPreset('right'); return;
  }
  if (key === '7' || e.code === 'Numpad7') { e.preventDefault(); switchCameraPreset('top'); return; }
  if (key === '5' || key === '0' || e.code === 'Numpad5' || e.code === 'Numpad0') { e.preventDefault(); switchCameraPreset('perspective'); return; }

  if (toolMode === 'edit') {
    if (e.key === 'Tab') { e.preventDefault(); setMode(lastObjectTransformMode); return; }
    if ((key === 'x' || key === 'y' || key === 'z') && (editDrag || editArmed === 'move' || editArmed === 'size' || editArmed === 'rotate')) {
      e.preventDefault();
      editAxis = editAxis === key ? '' : key;
      if (editDrag) editDrag.axis = editAxis;
      [...editDragAxes.children].forEach(b => b.classList.toggle('on', b.dataset.eje === editAxis));
      if (editDrag && editDrag.started) previewEditDrag();
      else if (editArmed) showEditDragBox(`${EDIT_OPS[editArmed].name}: ${editAxis ? 'eje ' + editAxis.toUpperCase() : 'libre'}`, null, '', true);
      return;
    }
    if (key === 'g') { e.preventDefault(); editGizmoMode = 'translate'; syncEditGizmo(); if (editCount()) toggleEditArm('move'); return; }
    if (key === 'r') { e.preventDefault(); editGizmoMode = 'rotate'; syncEditGizmo(); if (editCount()) toggleEditArm('rotate'); return; }
    if (key === 's') { e.preventDefault(); editGizmoMode = 'scale'; syncEditGizmo(); if (editCount()) toggleEditArm('size'); return; }
    if (key === 'e') { e.preventDefault(); toggleEditArm('extrude'); return; }
    if (key === 'i') { e.preventDefault(); toggleEditArm('inset'); return; }
    if (key === 'b') { e.preventDefault(); toggleEditArm('bevel'); return; }
    if (key === 'c' || key === 'k') { e.preventDefault(); toggleEditArm('cut'); return; }
    if (key === 'w') { e.preventDefault(); runEditWeld(); return; }
    if (key === 'h') { e.preventDefault(); runEditCloseHole(); return; }
    if (key === 'l') { e.preventDefault(); selectEditLoop(); return; }
    if (key === 'a' && !e.ctrlKey && !e.metaKey) { e.preventDefault(); toggleSelectAllEdit(); return; }
    if (key === 'f') { e.preventDefault(); focusCameraOnSelection(); return; }
    if (e.key === 'Delete' || e.key === 'Backspace') {
      if (editSelectedGroups.size > 0) { e.preventDefault(); runEditDelete(); }
      return;
    }
    return;
  }

  if (key === 'g') { e.preventDefault(); setMode('translate'); }
  else if (key === 'r') { e.preventDefault(); setMode('rotate'); }
  else if (key === 's') { e.preventDefault(); setMode('scale'); }
  else if (key === 'l' && !e.ctrlKey && !e.metaKey) { e.preventDefault(); setPivotEditMode(!pivotEditMode); }
  else if (e.key === 'Tab') {
    e.preventDefault();
    setMode(toolMode === 'edit' ? lastObjectTransformMode : 'edit');
  }
  else if (key === 'f') { e.preventDefault(); focusCameraOnSelection(); }
  else if (e.key === 'Delete' || e.key === 'Backspace') {
    if (selectedId != null) {
      e.preventDefault();
      deleteSelection();
    }
  }
});

// --- Guardar / abrir proyectos (localStorage, sin cuenta por ahora) ---
const STORAGE_KEY = 'editor3d_projects';

function loadProjectsMap() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {}; }
  catch (e) { return {}; }
}
function saveProjectsMap(map) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(map)); return true; }
  catch (e) {
    showToast('No se pudo guardar: la memoria del navegador está llena. Usá "Guardar en PC (.3dpro)".', 'error');
    return false;
  }
}

function getEnvExtras() {
  const nt = (typeof neonTunnel !== 'undefined' && neonTunnel) ? neonTunnel : null;
  const fogOn = !!document.getElementById('envFogToggle')?.checked;
  const mirrorOn = !!document.getElementById('envFloorMirrorToggle')?.checked;
  const loopOn = !!document.getElementById('envLoopToggle')?.checked;
  return {
    neonTunnel: nt ? { active: nt.isActive(), params: nt.getParams() } : null,
    atmosphere: {
      fogEnabled: fogOn,
      fogColor: document.getElementById('envFogColor')?.value || '#1c3140',
      fogDensity: parseFloat(document.getElementById('envFogDensity')?.value) || 0.0008,
      mirrorEnabled: mirrorOn,
      mirrorTint: parseFloat(document.getElementById('envFloorMirrorTint')?.value) || 45
    },
    loop: {
      enabled: loopOn,
      axis: document.getElementById('envLoopAxis')?.value || '-z',
      span: parseFloat(document.getElementById('envLoopSpan')?.value) || 360,
      speed: parseFloat(document.getElementById('envLoopSpeed')?.value) || 140
    }
  };
}

function applyEnvExtras(ext) {
  const e = ext && typeof ext === 'object' ? ext : null;
  // Restaurar Niebla y Piso Espejo
  const atm = e?.atmosphere;
  const fogT = document.getElementById('envFogToggle');
  const fogC = document.getElementById('envFogColor');
  const fogD = document.getElementById('envFogDensity');
  const mirT = document.getElementById('envFloorMirrorToggle');
  const mirTint = document.getElementById('envFloorMirrorTint');
  if (fogT) fogT.checked = !!atm?.fogEnabled;
  if (fogC && atm?.fogColor) fogC.value = atm.fogColor;
  if (fogD && Number.isFinite(atm?.fogDensity)) fogD.value = String(atm.fogDensity);
  if (mirT) mirT.checked = !!atm?.mirrorEnabled;
  if (mirTint && Number.isFinite(atm?.mirrorTint)) mirTint.value = String(atm.mirrorTint);
  if (typeof syncAtmosphereUI === 'function') syncAtmosphereUI();

  // Restaurar Camino Infinito (Loop)
  const lp = e?.loop;
  const loopT = document.getElementById('envLoopToggle');
  const loopA = document.getElementById('envLoopAxis');
  const loopSpan = document.getElementById('envLoopSpan');
  const loopSpd = document.getElementById('envLoopSpeed');
  if (loopT) loopT.checked = !!lp?.enabled;
  if (loopA && lp?.axis) loopA.value = lp.axis;
  if (loopSpan && Number.isFinite(lp?.span)) loopSpan.value = String(lp.span);
  if (loopSpd && Number.isFinite(lp?.speed)) loopSpd.value = String(lp.speed);
  if (typeof syncLoopUI === 'function') syncLoopUI();

  // Restaurar Túnel Neón + sliders
  const nt = (typeof neonTunnel !== 'undefined' && neonTunnel) ? neonTunnel : null;
  const ntData = e?.neonTunnel;
  if (nt) {
    if (ntData && ntData.params) {
      const p = ntData.params;
      const setVal = (id, v) => { const el = document.getElementById(id); if (el && Number.isFinite(v)) el.value = String(v); };
      const flyEl = document.getElementById('neonTunnelFlyCheck');
      if (flyEl && typeof p.fly === 'boolean') flyEl.checked = p.fly;
      if (Number.isFinite(p.glow)) setVal('ntGlowInput', Math.round(p.glow * 100));
      if (Number.isFinite(p.fog)) setVal('ntFogInput', Math.round(p.fog * 100));
      if (Number.isFinite(p.arcThickness)) setVal('ntArcThickInput', p.arcThickness);
      if (Number.isFinite(p.arcIntensity)) setVal('ntArcIntInput', Math.round(p.arcIntensity * 100));
      if (Number.isFinite(p.flySpeed)) setVal('ntSpeedInput', Math.round(p.flySpeed));
      if (Number.isFinite(p.floorOpacity)) setVal('ntFloorInput', Math.round(p.floorOpacity * 100));
      if (typeof syncNeonTunnelParams === 'function') syncNeonTunnelParams();
    }
    if (ntData && ntData.active) {
      nt.start(false);
    } else if (nt.isActive()) {
      nt.stop();
    }
  }
}

function saveProjectAs(name) {
  const map = loadProjectsMap();
  map[name] = { savedAt: Date.now(), data: snapshotScene(), edgeBands: Array.from(panelEdgeBands), planchaPicks: Array.from(panelPicks), fxEnv: partFX?.getEnv(), envExtras: getEnvExtras() };
  return saveProjectsMap(map);
}

// Nombre con el que esta guardado en el navegador el diseño que esta en
// pantalla (null = todavia no se guardo). Sirve para avisar antes de pisar
// OTRO diseño que ya tenga ese nombre.
let openedProjectName = null;

// Como estaba la escena la ultima vez que se guardo o se abrio un diseño,
// para saber si "Nuevo proyecto" tiene que avisar antes de limpiar.
let savedSignature = null;
function projectSignature() {
  return JSON.stringify([snapshotScene(), Array.from(panelEdgeBands), Array.from(panelPicks), partFX?.getEnv(), getEnvExtras()]);
}

// Carga un diseño ya leido (navegador, archivo o autoguardado) y arranca un
// historial de deshacer nuevo -- no tendria sentido "deshacer" hasta el
// diseño anterior, que no tiene nada que ver con este.
function loadProjectData(name, data, edgeBands, planchaPicks, fxEnv, envExtras) {
  partFX?.setEnv(fxEnv);
  rebuildSceneFrom(data);
  setCurrentProjectName(name);
  panelPicks.clear();
  if (Array.isArray(planchaPicks)) planchaPicks.forEach(([k, v]) => panelPicks.set(k, v));
  panelEdgeBands.clear();
  if (Array.isArray(edgeBands)) edgeBands.forEach(([k, v]) => panelEdgeBands.set(k, v));
  applyEnvExtras(envExtras);
  history = [snapshotScene()];
  historyIndex = 0;
  updateHistoryButtons();
  const hasTunnel = !!(envExtras && envExtras.neonTunnel && envExtras.neonTunnel.active);
  if (!hasTunnel || (Array.isArray(data) && data.length > 0)) {
    if (!hasTunnel) frameScene();
  }
  savedSignature = projectSignature();
}

// Deja la escena como recien abierta la app. No toca los diseños guardados.
function newProject() {
  const hasContent = sceneObjects.size > 0 || (typeof neonTunnel !== 'undefined' && neonTunnel && neonTunnel.isActive());
  if (hasContent && projectSignature() !== savedSignature &&
      !confirm('Hay cambios sin guardar y se van a perder. ¿Empezar un proyecto nuevo?')) return;
  setMode('translate');
  loadProjectData('Mi diseño', [], [], [], undefined, null);
  openedProjectName = null;
  if (!fourViewMode) switchCameraPreset('perspective');
  // Con la escena ya vacia no se borra el autoguardado: puede ser el trabajo
  // anterior que todavia se esta ofreciendo recuperar.
  if (hasContent) {
    clearAutosave();
    document.getElementById('recoverBar')?.classList.remove('show');
  }
  showToast('Proyecto nuevo', 'success');
}
document.getElementById('newProjectBtn')?.addEventListener('click', newProject);

// --- Autoguardado (IndexedDB) ---
// Va en IndexedDB y no en localStorage para no gastar el poco espacio de los
// diseños guardados. Guarda solo el ultimo estado, un momento despues de
// cada cambio; al volver a abrir la app se ofrece recuperarlo.
let autosaveTimer = null;

function autosaveStore(mode, run) {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('editor3d', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('autosave');
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const db = req.result;
      const tx = db.transaction('autosave', mode);
      const op = run(tx.objectStore('autosave'));
      tx.oncomplete = () => { db.close(); resolve(op.result); };
      tx.onerror = tx.onabort = () => { db.close(); reject(tx.error); };
    };
  });
}

function writeAutosave() {
  clearTimeout(autosaveTimer);
  autosaveTimer = null;
  const data = history[historyIndex];
  const hasTunnel = (typeof neonTunnel !== 'undefined' && neonTunnel && neonTunnel.isActive());
  if ((!data || !data.length) && !hasTunnel) return Promise.resolve(false); // no pisar lo ultimo con una escena vacia
  const rec = { name: currentProjectName, savedAt: Date.now(), data: data || [], edgeBands: Array.from(panelEdgeBands), planchaPicks: Array.from(panelPicks), fxEnv: partFX?.getEnv(), envExtras: getEnvExtras() };
  return autosaveStore('readwrite', st => st.put(rec, 'last')).then(() => true);
}

const saveCopy = () => { writeAutosave().catch(err => console.error('Autoguardado:', err)); };
function scheduleAutosave() {
  clearTimeout(autosaveTimer);
  autosaveTimer = setTimeout(saveCopy, 800);
}

function clearAutosave() {
  clearTimeout(autosaveTimer);
  autosaveTimer = null;
  // La marca queda al instante; el borrado puede no alcanzar si la app se cierra ya.
  try { localStorage.setItem('editor3d_autosave_done', String(Date.now())); } catch {}
  autosaveStore('readwrite', st => st.delete('last')).catch(err => console.error('Autoguardado:', err));
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden' && autosaveTimer) saveCopy();
});

function offerAutosaveRecovery() {
  autosaveStore('readonly', st => st.get('last')).then(rec => {
    const bar = document.getElementById('recoverBar');
    if (!rec || !Array.isArray(rec.data) || (!rec.data.length && !rec.envExtras?.neonTunnel?.active) || !bar) return;
    if (rec.savedAt <= Number(localStorage.getItem('editor3d_autosave_done') || 0)) return; // ya guardado o descartado
    const when = new Date(rec.savedAt).toLocaleString('es', { dateStyle: 'short', timeStyle: 'short' });
    document.getElementById('recoverText').textContent = `Hay cambios sin guardar de "${rec.name}" (${when}).`;
    bar.classList.add('show');
    document.getElementById('recoverYesBtn').onclick = () => {
      if (sceneObjects.size && !confirm('Esto reemplaza lo que hay ahora en pantalla. ¿Recuperar?')) return;
      loadProjectData(rec.name, rec.data, rec.edgeBands, rec.planchaPicks, rec.fxEnv, rec.envExtras);
      savedSignature = null; // lo recuperado todavia no esta guardado
      openedProjectName = loadProjectsMap()[rec.name] ? rec.name : null;
      scheduleAutosave();
      bar.classList.remove('show');
    };
    // vuelve solo despues de perder la tarjeta grafica: sin preguntar y con la misma vista
    const back = sessionStorage.getItem(BACK_KEY);
    if (back) {
      sessionStorage.removeItem(BACK_KEY);
      document.getElementById('recoverYesBtn').onclick();
      try {
        const { at, to } = JSON.parse(back);
        perspCam.position.fromArray(at);
        orbit.target.fromArray(to);
        orbit.update();
      } catch { /* queda la vista de siempre */ }
      showToast('Tu trabajo volvió tal como estaba.', 'success');
      return;
    }
    document.getElementById('recoverNoBtn').onclick = () => {
      if (!sceneObjects.size) clearAutosave();
      bar.classList.remove('show');
    };
  }).catch(err => console.error('Autoguardado:', err));
}

function renderProjectListModal() {
  const map = loadProjectsMap();
  const names = Object.keys(map).sort((a, b) => (map[b].savedAt || 0) - (map[a].savedAt || 0));
  projectListModal.innerHTML = '';
  projectListEmpty.style.display = names.length ? 'none' : 'block';
  names.forEach(name => {
    const row = document.createElement('div');
    row.className = 'proj-row';

    const label = document.createElement('span');
    label.className = 'proj-name';
    label.textContent = name;
    row.appendChild(label);

    const openRowBtn = document.createElement('button');
    openRowBtn.className = 'layer-btn';
    openRowBtn.textContent = '📂';
    openRowBtn.title = 'Abrir';
    openRowBtn.addEventListener('click', () => {
      loadProjectData(name, map[name].data, map[name].edgeBands, map[name].planchaPicks, map[name].fxEnv, map[name].envExtras);
      openedProjectName = name;
      clearAutosave();
      openModal.classList.remove('show');
    });
    row.appendChild(openRowBtn);

    const addRowBtn = document.createElement('button');
    addRowBtn.className = 'layer-btn';
    addRowBtn.textContent = '➕';
    addRowBtn.title = 'Agregar a la escena actual (sin borrar)';
    addRowBtn.addEventListener('click', () => {
      openModal.classList.remove('show');
      addProject(map[name], name);
    });
    row.appendChild(addRowBtn);

    const delRowBtn = document.createElement('button');
    delRowBtn.className = 'layer-btn';
    delRowBtn.textContent = '🗑';
    delRowBtn.title = 'Borrar guardado';
    delRowBtn.addEventListener('click', () => {
      if (!confirm(`¿Borrar "${name}"? No se puede deshacer.`)) return;
      const m = loadProjectsMap();
      delete m[name];
      saveProjectsMap(m);
      if (openedProjectName === name) openedProjectName = null;
      renderProjectListModal();
    });
    row.appendChild(delRowBtn);

    projectListModal.appendChild(row);
  });
}

let currentProjectName = (() => {
  try { return localStorage.getItem('editor3d_last_project_name') || 'Mi diseño'; }
  catch { return 'Mi diseño'; }
})();

function setCurrentProjectName(name) {
  const clean = String(name || '').trim() || 'Mi diseño';
  currentProjectName = clean;
  try { localStorage.setItem('editor3d_last_project_name', clean); } catch {}
  return clean;
}

saveBtn.addEventListener('click', () => {
  const raw = prompt('Nombre del proyecto (navegador):', currentProjectName);
  if (raw == null) return;
  const clean = String(raw).trim() || 'Mi diseño';
  if (clean !== openedProjectName && loadProjectsMap()[clean] &&
      !confirm(`Ya hay otro diseño guardado como "${clean}". ¿Reemplazarlo?`)) return;
  if (!saveProjectAs(clean)) return;
  setCurrentProjectName(clean);
  openedProjectName = clean;
  savedSignature = projectSignature();
  clearAutosave();
  showToast(`Guardado en navegador: "${clean}"`, 'success');
});
openBtn.addEventListener('click', () => {
  renderProjectListModal();
  openModal.classList.add('show');
});
closeOpenModal.addEventListener('click', () => openModal.classList.remove('show'));
openModal.addEventListener('click', (e) => { if (e.target === openModal) openModal.classList.remove('show'); });

// --- Ambientes de luz, galeria de texturas y foto (vendor/Looks.js) ---
// Foto de la vista 3D sin grilla, flechas ni marcas, al doble de resolucion
function takePhoto() {
  const wasSelected = selectedId;
  selectObject(null);
  const hidden = [];
  const hide = o => { if (o && o.visible) { o.visible = false; hidden.push(o); } };
  [grid, fineGrid, transformHelper, handleGroup, dashedGuideLine, snapGuideMesh, snapPlaneMesh, axisGuideGroup, rigOverlay, boolGhosts, animation?.marks].forEach(hide);
  sceneObjects.forEach(e => {
    if (e.kind === 'spline' || e.kind === 'camera') hide(e.mesh);
    // Luces y nulos: se esconde su dibujo, no la luz ni las piezas de adentro
    else if (e.kind === 'null' || isLightKind(e.kind)) e.mesh.children.forEach(c => { if (c.isLineSegments || (c.isMesh && c.renderOrder === 999)) hide(c); });
  });
  const w = wrap.clientWidth, h = wrap.clientHeight;
  const ratio = renderer.getPixelRatio();
  renderer.setScissorTest(false);
  renderer.setPixelRatio(Math.min(3, ratio * 2));
  renderer.setSize(w, h);
  renderer.setViewport(0, 0, w, h);
  aimGrid(perspCam, h);
  grid.visible = fineGrid.visible = false;
  assembly.apply();
  partFX.applySpin(true);
  partFX.draw(perspCam);
  partFX.restoreSpin();
  assembly.restore();
  const dataUrl = renderer.domElement.toDataURL('image/png');
  renderer.setPixelRatio(ratio);
  renderer.setSize(w, h);
  hidden.forEach(o => { o.visible = true; });
  if (wasSelected != null) selectObject(wasSelected);
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = `foto-3dpro-${Date.now()}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

// --- Exportar 3D OBJ ---
function exportToOBJ() { return openings.withHoles(() => hardware.withHoles(exportToOBJDrilled)); }
function exportToOBJDrilled() {
  let output = `# Exportado desde 3DPro Editor\n# Fecha: ${new Date().toLocaleString()}\n\n`;
  let vertexOffset = 1;
  let normalOffset = 1;
  let uvOffset = 1;

  sceneObjects.forEach((entry, id) => {
    if (!entry.visible || isAncestorHidden(entry) || entry.kind === 'null' || isLightKind(entry.kind) || !entry.mesh || isBoolOperand(entry)) return;

    const mesh = entry.mesh;
    const name = entry.name || (KIND_LABEL[entry.kind] + '_' + id);
    output += `o ${name.replace(/\s+/g, '_')}\n`;

    const geometry = mesh.geometry.clone();
    mesh.updateMatrixWorld(true);
    geometry.applyMatrix4(mesh.matrixWorld);

    const posAttr = geometry.attributes.position;
    const normAttr = geometry.attributes.normal;
    const uvAttr = geometry.attributes.uv;
    const indexAttr = geometry.index;

    if (!posAttr) return;

    for (let i = 0; i < posAttr.count; i++) {
      output += `v ${posAttr.getX(i).toFixed(4)} ${posAttr.getY(i).toFixed(4)} ${posAttr.getZ(i).toFixed(4)}\n`;
    }

    if (normAttr) {
      for (let i = 0; i < normAttr.count; i++) {
        output += `vn ${normAttr.getX(i).toFixed(4)} ${normAttr.getY(i).toFixed(4)} ${normAttr.getZ(i).toFixed(4)}\n`;
      }
    }

    if (uvAttr) {
      for (let i = 0; i < uvAttr.count; i++) {
        output += `vt ${uvAttr.getX(i).toFixed(4)} ${uvAttr.getY(i).toFixed(4)}\n`;
      }
    }

    // ExtrudeGeometry (Texto 3D, el generador "Extrusion" de un perfil, y
    // ahora tambien una Calcomania extruida, ver applyDecalExtrusion mas
    // arriba) no trae indice -- cada 3 vertices SEGUIDOS ya son un triangulo
    // completo, sin compartir nada con el siguiente. Sin este caso, antes se
    // exportaban los vertices pero NINGUNA cara para esas figuras (serían
    // invisibles al abrir el .obj en otro programa/la laminadora 3D).
    const faceCount = indexAttr ? indexAttr.array.length : posAttr.count;
    const idx = indexAttr ? (i) => indexAttr.array[i] : (i) => i;
    for (let i = 0; i < faceCount; i += 3) {
      const v1 = idx(i) + vertexOffset;
      const v2 = idx(i + 1) + vertexOffset;
      const v3 = idx(i + 2) + vertexOffset;
      if (normAttr && uvAttr) {
        const n1 = idx(i) + normalOffset, n2 = idx(i + 1) + normalOffset, n3 = idx(i + 2) + normalOffset;
        const t1 = idx(i) + uvOffset, t2 = idx(i + 1) + uvOffset, t3 = idx(i + 2) + uvOffset;
        output += `f ${v1}/${t1}/${n1} ${v2}/${t2}/${n2} ${v3}/${t3}/${n3}\n`;
      } else if (normAttr) {
        const n1 = idx(i) + normalOffset, n2 = idx(i + 1) + normalOffset, n3 = idx(i + 2) + normalOffset;
        output += `f ${v1}//${n1} ${v2}//${n2} ${v3}//${n3}\n`;
      } else {
        output += `f ${v1} ${v2} ${v3}\n`;
      }
    }

    vertexOffset += posAttr.count;
    if (normAttr) normalOffset += normAttr.count;
    if (uvAttr) uvOffset += uvAttr.count;
    output += `\n`;
  });

  const blob = new Blob([output], { type: 'text/plain' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `mi-modelo-3d-${Date.now()}.obj`;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

exportObjBtn.addEventListener('click', exportToOBJ);

function formatByteSize(bytes) {
  if (bytes >= 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
  if (bytes >= 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return bytes + ' B';
}

function exportToFBX() { return openings.withHoles(() => hardware.withHoles(exportToFBXDrilled)); }
function exportToFBXDrilled() {
  const { bytes, exportedCount } = exportSceneToFBXBinary(new Map([...sceneObjects].filter(([, e]) => !isBoolOperand(e) && e.kind !== 'camera')), {
    getLabel: (e) => getOutlinerDisplayName(e),
    isLightKind
  });
  if (!exportedCount) {
    showToast('No hay objetos visibles para exportar a FBX.', 'info');
    return;
  }
  const blob = new Blob([bytes], { type: 'application/octet-stream' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `mi-modelo-3d-${Date.now()}.fbx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast(`FBX exportado (${formatByteSize(bytes.byteLength)}, ${exportedCount} obj).`, 'success');
}

if (exportFbxBtn) exportFbxBtn.addEventListener('click', exportToFBX);

// --- Exportar en FBX solo lo seleccionado (con todo lo que tiene adentro) ---
function exportSelectionToFBX() { return openings.withHoles(() => hardware.withHoles(exportSelectionToFBXDrilled)); }
function exportSelectionToFBXDrilled() {
  // La original de un Clonador/Simetria sale con sus copias; una pieza de un Booleano, con el Booleano entero.
  const whole = wholeUnits(selectionIds()).map(id => {
    let e = sceneObjects.get(id);
    while (e && isBoolOperand(e)) e = sceneObjects.get(e.parentId);
    return e?.id;
  });
  const roots = dropNested(Array.from(new Set(whole)).filter(id => id != null));
  if (!roots.length) { showToast('Primero selecciona lo que quieres exportar.', 'info'); return; }
  const picked = new Map();
  roots.forEach(rootId => getSubtreeIds(rootId).forEach(id => {
    const e = sceneObjects.get(id);
    if (e && !isBoolOperand(e) && e.kind !== 'camera') picked.set(id, e);
  }));
  // Las piezas de arriba salen sueltas, asi que llevan su posicion real en la escena.
  roots.forEach(id => {
    const e = picked.get(id);
    if (!e) return;
    e.mesh.updateWorldMatrix(true, false);
    const position = new THREE.Vector3(), quaternion = new THREE.Quaternion(), scale = new THREE.Vector3();
    e.mesh.matrixWorld.decompose(position, quaternion, scale);
    const { geometry, material, userData } = e.mesh;
    picked.set(id, { ...e, parentId: null, mesh: { geometry, material, userData, position, quaternion, scale } });
  });
  const { bytes, exportedCount } = exportSceneToFBXBinary(picked, {
    getLabel: (e) => getOutlinerDisplayName(sceneObjects.get(e.id)),
    isLightKind
  });
  if (!exportedCount) { showToast('Lo seleccionado está oculto o no se puede exportar.', 'info'); return; }
  const name = roots.length === 1 ? getOutlinerDisplayName(sceneObjects.get(roots[0])) : 'seleccion';
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/octet-stream' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${name.replace(/[<>:"/\\|?*]+/g, '-').trim() || 'seleccion'}.fbx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast(`FBX de lo seleccionado exportado (${formatByteSize(bytes.byteLength)}, ${exportedCount} obj).`, 'success');
}
document.getElementById('exportSelFbxBtn')?.addEventListener('click', exportSelectionToFBX);
document.getElementById('multiFbxBtn')?.addEventListener('click', exportSelectionToFBX);

function exportToGLB(...args) { return openings.withHoles(() => hardware.withHoles(() => exportToGLBDrilled(...args))); }
function exportToGLBDrilled(objects = sceneObjects, fileName = `mi-modelo-3d-${Date.now()}`, motions = null) {
  stopRigPlay();
  animExport = motions ? null : animation?.exportMotions() || null; // el movimiento de la linea de tiempo
  const { bytes, exportedCount } = packGLB(objects, motions);
  animExport = null;
  if (!exportedCount) {
    showToast('No hay objetos visibles para exportar a GLB.', 'info');
    return;
  }
  const blob = new Blob([bytes], { type: 'model/gltf-binary' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${fileName.replace(/[<>:"/\\|?*]+/g, '-').trim() || 'mono'}.glb`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast(`GLB exportado (${formatByteSize(bytes.byteLength)}, ${exportedCount} obj).`, 'success');
}
function packGLB(objects, motions = null) {
  rigExportCache.clear();
  const moves = motions || animExport?.motions || null;
  const shown = [...objects].filter(([, e]) => !isBoolOperand(e) && e.kind !== 'camera');
  return exportSceneToGLBBinary(new Map([...shown, ...stickerExportEntries(shown), ...fur.exportEntries(shown)]), {
    getLabel: (e) => e.kind === 'sticker' ? 'Calcomania' : e.kind === 'fur' ? 'Pelo de ' + getOutlinerDisplayName(e.host) : getOutlinerDisplayName(e),
    isLightKind,
    getSkin: (e) => e.kind === 'fur' ? fur.exportSkin(e) : stickerSkinForExport(e),
    getMotion: moves && ((e) => moves.get(e.host ? e.host.id : e.id)),
    motionName: animExport ? 'Animación' : 'Armado'
  });
}

if (exportGlbBtn) exportGlbBtn.addEventListener('click', () => exportToGLB());

exportJsonBtn.addEventListener('click', () => {
  const raw = prompt('Nombre del archivo para guardar en tu PC:', currentProjectName);
  if (raw == null) return;
  const clean = setCurrentProjectName(raw);
  const safeFile = clean.replace(/[<>:"/\\|?*]+/g, '-');
  const jsonStr = JSON.stringify({ version: '3dpro-1.0', name: clean, savedAt: Date.now(), data: snapshotScene(), edgeBands: Array.from(panelEdgeBands), planchaPicks: Array.from(panelPicks), fxEnv: partFX?.getEnv(), envExtras: getEnvExtras() }, null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeFile}.3dpro`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  savedSignature = projectSignature();
  showToast(`Descargado en tu PC: "${safeFile}.3dpro"`, 'success');
});

importJsonBtn.addEventListener('click', () => showFiles('open'));

function openProjectFile(file) {
  const reader = new FileReader();
  reader.onload = (evt) => {
    try {
      const parsed = JSON.parse(evt.target.result);
      const data = parsed.data || parsed;
      if (Array.isArray(data)) {
        const baseName = parsed.name || file.name.replace(/\.(3dpro|json)$/i, '');
        loadProjectData(baseName, data, parsed.edgeBands, parsed.planchaPicks, parsed.fxEnv, parsed.envExtras);
        openedProjectName = null;
        showToast(`¡Proyecto "${currentProjectName}" cargado!`, 'success');
      } else {
        showToast('Archivo de proyecto no válido.', 'error');
      }
    } catch (err) {
      showToast('Error al leer el archivo JSON.', 'error');
    }
  };
  reader.readAsText(file);
}
importJsonInput.addEventListener('change', () => {
  const file = importJsonInput.files && importJsonInput.files[0];
  importJsonInput.value = '';
  if (file) openProjectFile(file);
});

// --- Visor propio para Abrir e Importar (vendor/FileViewer.js) ---
let fileViewer = null;
const openFromViewer = (file) => {
  if (sceneObjects.size && projectSignature() !== savedSignature &&
      !confirm('Hay cambios sin guardar y se van a perder. ¿Abrir el otro proyecto?')) return;
  openProjectFile(file);
};
async function showFiles(mode) {
  try {
    // Dentro de ExploradorR se usa su explorador de verdad, con todo el disco
    const { insideExplorer, pickWithExplorer } = await import('./vendor/ExplorerPicker.js');
    if (insideExplorer()) {
      await pickWithExplorer(mode, { openProject: openFromViewer, importFiles });
      return;
    }
    if (!fileViewer) {
      const [{ createFileViewer }, { loadScene }] = await Promise.all([import('./vendor/FileViewer.js'), import('./vendor/ModelImport.js')]);
      fileViewer = createFileViewer({
        THREE, loadModel: loadScene, buildProject: buildProjectPreview, studioEnv: (pm) => createStudioEnvTexture(pm, 'studio'),
        openProject: openFromViewer,
        importFiles, toast: showToast
      });
    }
    fileViewer.open(mode);
  } catch (err) {
    console.error('Visor:', err);
    (mode === 'open' ? importJsonInput : importModelInput).click(); // sin visor, el dialogo de siempre
  }
}

// Las figuras de un .3dpro armadas aparte, solo para mirarlas: no tocan la escena.
async function buildProjectPreview(parsed) {
  const data = parsed && (parsed.data || parsed);
  if (!Array.isArray(data)) throw new Error('no es un proyecto de 3DPro');
  const root = new THREE.Group(), built = new Map(), images = [];
  JSON.parse(JSON.stringify(data)).forEach(s => {
    const entry = buildEntryFromSnapshot(s);
    if (s.kind === 'null') entry.mesh.clear(); // los ejes del grupo no se muestran
    if (isLightKind(s.kind)) entry.mesh.visible = false;
    if (s.textureDataUrl) images.push(loadTextureFromDataUrl(s.textureDataUrl).catch(() => null));
    built.set(s.id, { s, entry });
  });
  built.forEach(({ s, entry }) => {
    const parent = s.parentId != null ? built.get(s.parentId) : null;
    if (parent && parent.s.boolOp) entry.mesh.visible = false; // lo que corta va adentro, escondido
    (parent ? parent.entry.mesh : root).add(entry.mesh);
  });
  await Promise.all(images);
  return { object: root, dispose: () => built.forEach(({ entry }) => disposeEntry(entry)) };
}

// --- Traer otro proyecto (.3dpro) a esta escena ---
// Entra como un grupo con su nombre, sin borrar lo que hay. Los numeros de
// figura se vuelven a repartir y todo lo que apunta a otra figura se traduce.
function mergeProject(parsed, name) {
  const data = parsed && (parsed.data || parsed);
  if (!Array.isArray(data) || !data.length) throw new Error('no es un proyecto de 3DPro o está vacío');
  const snaps = JSON.parse(JSON.stringify(data));
  if (toolMode !== 'translate' && toolMode !== 'rotate' && toolMode !== 'scale') setMode(lastObjectTransformMode || 'translate');
  stopRigPlay();
  const before = sceneBox();

  const built = buildObject('null');
  scene.add(built.node);
  const groupId = objIdCounter++;
  built.pickMesh.userData.ownerId = groupId;
  const group = { id: groupId, kind: 'null', mesh: built.node, pickMesh: built.pickMesh, visible: true, parentId: null, name, collapsed: true };
  sceneObjects.set(groupId, group);

  const ids = new Map(snaps.map(s => [s.id, objIdCounter++]));
  const ref = v => (v != null && ids.has(v) ? ids.get(v) : null);
  const textRef = v => (/^\d+$/.test(v) ? (ids.has(Number(v)) ? String(ids.get(Number(v))) : '') : v); // los efectos guardan el numero como texto
  snaps.forEach(s => {
    s.id = ids.get(s.id);
    s.parentId = s.parentId != null && ids.has(s.parentId) ? ids.get(s.parentId) : groupId;
    ['clonerSourceId', 'clonerSplineId', 'clonerObjId', 'symmetrySourceId', 'isMirrorOf', 'textSplineTargetId']
      .forEach(k => { if (s[k] != null) s[k] = ref(s[k]); });
    if (s.clonerChildIds) s.clonerChildIds = s.clonerChildIds.map(ref).filter(v => v != null);
    if (s.cam) s.cam = { ...s.cam, look: ref(s.cam.look), path: ref(s.cam.path) };
    if (s.rig && s.rig.attach) s.rig.attach = s.rig.attach.map(a => ({ ...a, id: ref(a.id) })).filter(a => a.id != null);
    Object.values(s.fx || {}).forEach(c => {
      if (c) ['to', 'hang', 'pivot'].forEach(k => { if (typeof c[k] === 'string') c[k] = textRef(c[k]); });
    });
  });

  const added = snaps.map(s => {
    const entry = buildEntryFromSnapshot(s);
    sceneObjects.set(s.id, entry);
    return entry;
  });
  added.forEach(e => sceneObjects.get(e.parentId).mesh.add(e.mesh));

  // El grupo se para en el centro de lo que trae, al lado de lo que ya habia.
  const box = entryWorldBox(group, true);
  const c = box.isEmpty() ? new THREE.Vector3() : box.getCenter(new THREE.Vector3());
  const at = new THREE.Vector3(c.x, 0, c.z);
  if (!before.isEmpty() && !box.isEmpty()) at.x = before.max.x + (box.max.x - box.min.x) / 2 + 40;
  added.filter(e => e.parentId === groupId).forEach(e => { e.mesh.position.x -= c.x; e.mesh.position.z -= c.z; });
  group.mesh.position.copy(at);
  group.mesh.updateMatrixWorld(true);
  added.forEach(e => { // el centro de un clonador circular esta medido en la escena
    if (e.circleCenter) { e.circleCenter.x += at.x - c.x; e.circleCenter.z += at.z - c.z; }
  });

  loadRigs(added);
  added.forEach(e => { if (e.boolOp) e._boolSig = boolSignature(e, boolGroups(e)); });
  updateBooleanView();
  added.forEach(e => { if (isGenerator(e)) e._sig = sourceSignature(generatorSourceId(e)); });

  (parsed.edgeBands || []).forEach(([k, v]) => { if (!panelEdgeBands.has(k)) panelEdgeBands.set(k, v); });
  (parsed.planchaPicks || []).forEach(([k, v]) => { if (!panelPicks.has(k)) panelPicks.set(k, v); });
  // Los efectos de toda la escena (niebla, luces de show...) solo si aqui no hay ninguno.
  if (parsed.fxEnv && partFX && !Object.keys(partFX.getEnv()).length) partFX.setEnv(parsed.fxEnv);
  return groupId;
}

function addProject(parsed, name) {
  try {
    const groupId = mergeProject(parsed, name);
    multiSelectedIds.clear();
    assembly.refresh();
    selectObject(groupId);
    pushHistory();
    frameScene();
    showToast(`"${name}" agregado a la escena como grupo.`, 'success');
  } catch (err) {
    console.error('Traer proyecto:', err);
    if (history[historyIndex]) restoreSnapshot(history[historyIndex]); // nada a medias
    showToast(`No se pudo traer "${name}": ${err.message || err}`, 'error');
  }
}

// Lo que llega del boton Importar o arrastrado: proyectos y modelos, mezclados.
async function importFiles(files) {
  const isProject = f => /\.(3dpro|json)$/i.test(f.name), isModel = f => /\.(glb|gltf|fbx|obj)$/i.test(f.name);
  const projects = files.filter(isProject), models = files.filter(isModel);
  const extras = files.filter(f => !isProject(f) && !isModel(f)); // imagenes y .bin de los modelos
  if (!projects.length && !models.length) { showToast('Elige un archivo .3dpro, .glb, .gltf, .fbx u .obj.', 'info'); return; }
  for (const f of projects) {
    let parsed = null;
    try { parsed = JSON.parse(await f.text()); } catch (err) { console.error(err); }
    addProject(parsed, f.name.replace(/\.(3dpro|json)$/i, ''));
  }
  for (const f of models) await importModelFiles([f, ...extras]);
}

// --- Importar modelos (GLB, GLTF, FBX) ---
// Cada parte del archivo entra como una figura suelta dentro de un grupo, asi
// se elige, mueve, gira, agranda y pinta como cualquier otra.
function dressModelTexture(entry, texture, color) {
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.needsUpdate = true;
  const mat = getFrontMaterial(entry);
  if (color != null) mat.color.setHex(color);
  mat.transparent = mat.opacity < 1; // en una figura cerrada, "transparente" la desordena
  mat.alphaTest = 0.5;
  mat.needsUpdate = true;
}

async function importModelFiles(files) {
  if (!files.length) return;
  showToast('Importando…', 'info');
  try {
    const { importModel } = await import('./vendor/ModelImport.js');
    const model = await importModel(files);
    const before = sceneBox(), size = new THREE.Box3();
    model.parts.forEach(p => {
      p.geometry.computeBoundingBox();
      size.union(p.geometry.boundingBox.clone().translate(p.position));
    });
    // Entra al lado de lo que ya hay, sin encimarse.
    const at = new THREE.Vector3(before.isEmpty() ? 0 : before.max.x - size.min.x + 40, 0, 0);
    let groupId = null;
    if (model.parts.length > 1) {
      const built = buildObject('null');
      built.node.position.copy(at);
      scene.add(built.node);
      groupId = objIdCounter++;
      built.pickMesh.userData.ownerId = groupId;
      sceneObjects.set(groupId, { id: groupId, kind: 'null', mesh: built.node, pickMesh: built.pickMesh, visible: true, parentId: null, name: model.name, collapsed: false });
    }
    let lastId = null, riggedId = null;
    const textures = [];
    model.parts.forEach(p => {
      const built = buildObject('model', p.color, { roughness: p.roughness, metalness: p.metalness, opacity: p.opacity });
      built.node.geometry.dispose();
      built.node.geometry = p.geometry;
      built.node.position.copy(p.position);
      if (groupId == null) built.node.position.add(at);
      parentNodeOf(groupId).add(built.node);
      const id = lastId = objIdCounter++;
      built.pickMesh.userData.ownerId = id;
      const entry = { id, kind: 'model', mesh: built.node, pickMesh: built.pickMesh, visible: true, parentId: groupId, sculpted: true,
        name: groupId == null ? model.name : p.name, collapsed: false, textureDataUrl: p.textureDataUrl,
        matTransmission: p.transmission, matIor: 1.5 };
      sceneObjects.set(id, entry);
      syncEntryMaterialFX(entry, getFrontMaterial);
      if (p.textureDataUrl) textures.push(loadTextureFromDataUrl(p.textureDataUrl).then(tex => {
        applyTextureToMaterial(getFrontMaterial(entry), tex);
        dressModelTexture(entry, tex, p.color);
        syncEntryMaterialFX(entry, getFrontMaterial);
      }));
      if (p.bones) { entry.rig = { on: false, bones: p.bones, pose: null, keys: [], attach: [], file: p.weights }; riggedId = id; }
    });
    await Promise.all(textures);
    multiSelectedIds.clear();
    selectObject(riggedId != null ? riggedId : (groupId != null ? groupId : lastId));
    pushHistory();
    frameScene();
    const n = model.parts.length;
    showToast(`"${model.name}" importado: ${n} ${n === 1 ? 'pieza' : 'piezas'}.` +
      (riggedId != null ? ' Trae esqueleto: ve a Huesos y toca Activar.' : '') +
      (model.warnings.length ? ' Ojo: ' + model.warnings.join('; ') + '.' : ''), model.warnings.length ? 'info' : 'success');
  } catch (err) {
    console.error('Importar modelo:', err);
    showToast('No se pudo importar: ' + (err && err.message ? err.message : err), 'error');
  }
}

// --- Mi pack: objetos, ambientes y destellos desde una carpeta del PC ---
let myPack = null;
document.getElementById('myPackBtn').addEventListener('click', async () => {
  if (!myPack) {
    const { initMyPack } = await import('./vendor/MyPack.js');
    myPack = initMyPack({
      importFiles, loadEnv: loadHDRIFile, toast: showToast,
      addFlare(name, image) {
        const entry = sceneObjects.get(selectedId);
        if (!entry || !entry.mesh) { showToast('Primero elige una pieza de la escena.', 'info'); return; }
        const id = addPackFlare(name, image);
        if (!id) { showToast('No hay espacio para guardar más destellos.', 'error'); return; }
        const old = entry.fx && entry.fx.light;
        entry.fx = { ...entry.fx, light: { int: 0, flare: 0, glh: 0, heat: 0, glri: 35, ...(old && old.on ? old : {}), on: true, glry: id } };
        partFX.syncUI();
        pushHistory();
        showToast(`Destello "${name}" puesto. Ajusta su tamaño en ✨ Resplandor.`, 'success');
      }
    });
  }
  myPack.open();
});

const importModelInput = document.getElementById('importModelInput');
document.getElementById('importModelBtn').addEventListener('click', () => showFiles('import'));
importModelInput.addEventListener('change', () => {
  const files = Array.from(importModelInput.files || []);
  importModelInput.value = '';
  if (files.length) importFiles(files);
});
// Tambien se puede soltar el archivo encima de la app.
window.addEventListener('dragover', (e) => { if (e.dataTransfer && e.dataTransfer.types.includes('Files')) e.preventDefault(); });
window.addEventListener('drop', (e) => {
  const files = Array.from(e.dataTransfer ? e.dataTransfer.files : []);
  if (!files.length) return;
  e.preventDefault();
  if (files.some(f => /\.(3dpro|json|glb|gltf|fbx|obj)$/i.test(f.name))) importFiles(files);
});

// --- Separar piezas sueltas ---
// Un archivo suele traer juntas cosas que no se tocan (las 4 ruedas en una
// sola malla): cada isla pasa a ser una pieza aparte.
function looseIslands(geo) {
  const P = geo.attributes.position, idx = geo.index ? geo.index.array : null;
  const count = idx ? idx.length : P.count, seen = new Map(), at = new Int32Array(P.count), up = [];
  for (let i = 0; i < P.count; i++) {
    const key = `${Math.round(P.getX(i) * 100)},${Math.round(P.getY(i) * 100)},${Math.round(P.getZ(i) * 100)}`;
    if (!seen.has(key)) { seen.set(key, up.length); up.push(up.length); }
    at[i] = seen.get(key);
  }
  const root = (a) => { while (up[a] !== a) a = up[a] = up[up[a]]; return a; };
  const vert = (i) => (idx ? idx[i] : i);
  for (let t = 0; t + 2 < count; t += 3) {
    const a = root(at[vert(t)]);
    up[root(at[vert(t + 1)])] = a;
    up[root(at[vert(t + 2)])] = a;
  }
  const islands = new Map();
  for (let t = 0; t + 2 < count; t += 3) {
    const r = root(at[vert(t)]);
    const list = islands.get(r) || islands.set(r, []).get(r);
    list.push(vert(t), vert(t + 1), vert(t + 2));
  }
  return [...islands.values()].sort((a, b) => b.length - a.length);
}

function separateLooseParts() {
  const e = selectedId != null ? sceneObjects.get(selectedId) : null;
  if (!e || !isSolidBooleanCandidate(e)) { showToast('Elige primero una pieza.', 'info'); return; }
  const parent = e.parentId != null ? sceneObjects.get(e.parentId) : null;
  if (e.rig || e.boolOp || isGenerator(e) || (parent && (isGenerator(parent) || parent.boolOp)) ||
      Array.from(sceneObjects.values()).some(o => o.parentId === e.id)) {
    showToast('Esta pieza tiene esqueleto, copias o piezas adentro: no se puede separar así.', 'info');
    return;
  }
  const geo = e.mesh.geometry, islands = looseIslands(geo);
  if (islands.length < 2) { showToast('Esta pieza es de un solo trozo.', 'info'); return; }
  if (islands.length > 80) { showToast(`Serían ${islands.length} trozos: demasiados para separar.`, 'info'); return; }
  const base = snapshotEntry(e);
  ['sculptPositions', 'sculptIndex', 'sculptUv', 'sculptLoose', 'stickers'].forEach(k => delete base[k]);
  e.mesh.updateMatrix();
  const data = serializeGeometry(geo), ids = [];
  islands.forEach((list, n) => {
    const remap = new Map(), part = { position: [], normal: data.normal ? [] : null, uv: data.uv ? [] : null, index: [] };
    list.forEach(i => {
      if (!remap.has(i)) {
        remap.set(i, remap.size);
        part.position.push(...data.position.slice(i * 3, i * 3 + 3));
        if (data.normal) part.normal.push(...data.normal.slice(i * 3, i * 3 + 3));
        if (data.uv) part.uv.push(...data.uv.slice(i * 2, i * 2 + 2));
      }
      part.index.push(remap.get(i));
    });
    const g = geometryFromSerialized(part);
    g.computeBoundingBox();
    const c = g.boundingBox.getCenter(new THREE.Vector3());
    g.translate(-c.x, -c.y, -c.z); // cada pieza gira alrededor de su centro
    if (!part.normal) g.computeVertexNormals();
    const where = c.applyMatrix4(e.mesh.matrix);
    const snap = { ...base, id: objIdCounter++, kind: 'model', name: `${getOutlinerDisplayName(e)} ${n + 1}`,
      px: where.x, py: where.y, pz: where.z, primParams: null, corners: null, rig: null, isMirrorOf: null,
      hairGeometry: serializeGeometry(g) };
    g.dispose();
    const piece = buildEntryFromSnapshot(snap);
    parentNodeOf(e.parentId).add(piece.mesh);
    sceneObjects.set(piece.id, piece);
    ids.push(piece.id);
  });
  transform.detach();
  e.mesh.removeFromParent();
  disposeEntry(e);
  sceneObjects.delete(e.id);
  multiSelectedIds.clear();
  selectObject(ids[0]);
  pushHistory();
  showToast(`Separada en ${ids.length} piezas.`, 'success');
}
document.getElementById('menuSeparateBtn').addEventListener('click', separateLooseParts);

// --- Botones "Agregar" ---
// Curvas: las formas listas van en un solo menú para que la barra quepa en la tablet
const splineShapeSelect = document.getElementById('splineShapeSelect');
document.querySelectorAll('.spline-preset-btn').forEach(b => splineShapeSelect.add(new Option(b.textContent, b.dataset.add)));
splineShapeSelect.addEventListener('change', () => {
  const add = splineShapeSelect.value;
  splineShapeSelect.value = '';
  splineShapeSelect.blur();
  if (add) document.querySelector(`.spline-preset-btn[data-add="${add}"]`).click();
});

document.querySelectorAll('.abtn, .spline-preset-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    // La Calcomania no tiene sentido "en blanco" -- pide el archivo PNG de
    // una vez (mismo criterio que "Cargar HDRI..."), y solo se crea la
    // figura cuando la imagen ya cargo (ver addDecalWithFile).
    if (btn.dataset.add === 'decal') { if (decalFileInput) decalFileInput.click(); return; }
    addPrimitive(btn.dataset.add);
  });
});

const decalFileInput = document.getElementById('decalFileInput');
if (decalFileInput) {
  decalFileInput.addEventListener('change', () => {
    const file = decalFileInput.files && decalFileInput.files[0];
    decalFileInput.value = ''; // permite volver a elegir el MISMO archivo despues
    if (file) addDecalWithFile(file);
  });
}

// Voltear una tela o cuerda: sus alfileres y puntas cambian de lado con ella
function mirrorSim(sim, ax) {
  const flip = (a, from) => { if (a) a[from + ax] = -a[from + ax]; };
  flip(sim.a, 0); flip(sim.b, 0); flip(sim.c, 0);
  (sim.pins || []).forEach(p => flip(p, 2));
  if (sim.path) for (let i = 0; i < sim.path.length; i += 3) flip(sim.path, i);
}

// --- Selección por toque/click en el canvas ---
const raycaster = new THREE.Raycaster();
raycaster.params.Line.threshold = 6; // las Curvas/Splines ahora se ven como una linea fina -- sin esto serian casi imposibles de tocar con el dedo
const pointer = new THREE.Vector2();

// Que se elige al tocar una figura que esta dentro de grupos: un toque elige
// el mueble entero, doble toque entra un nivel. Si ya se esta trabajando
// adentro de un grupo, un toque elige a sus vecinas directamente.
// Clonador y Simetria no cuentan como nivel: un toque elige la pieza (tocar
// una copia o el espejo elige su original). Ellos se eligen en la lista.
let lastPick = { time: 0, x: 0, y: 0 };

// Un grupo que se sale de la vista (estas adentro, o muy encima) es un "lugar",
// no una figura: tocar ahi elige lo que hay dentro, no el grupo entero.
function spillsView(entry, cam) {
  const box = new THREE.Box3(), part = new THREE.Box3();
  entry.mesh.updateWorldMatrix(true, true);
  entry.mesh.traverse(o => {
    const e = o.isMesh && o.visible ? sceneObjects.get(o.userData.ownerId) : null;
    if (!e || e.kind === 'null' || isLightKind(e.kind)) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    box.union(part.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld));
  });
  if (box.isEmpty()) return false;
  cam.updateMatrixWorld();
  if (cam.isPerspectiveCamera && box.containsPoint(cam.getWorldPosition(new THREE.Vector3()))) return true;
  const min = new THREE.Vector2(Infinity, Infinity), max = new THREE.Vector2(-Infinity, -Infinity), v = new THREE.Vector3();
  for (let i = 0; i < 8; i++) {
    v.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).applyMatrix4(cam.matrixWorldInverse);
    if (cam.isPerspectiveCamera && v.z > -cam.near) return true; // parte queda detras de la vista
    v.applyMatrix4(cam.projectionMatrix);
    min.min(v); max.max(v);
  }
  // la pantalla mide 2: se pasa si es bastante mas grande que ella
  return max.x - min.x > 2.6 || max.y - min.y > 2.6;
}

function pickLevel(leafId, isDouble, cam) {
  // una puerta o ventana se elige directo, aunque vaya dentro de su muro
  if (sceneObjects.get(leafId)?.kind === 'opening') return originalOf(leafId);
  const chain = [];
  for (let e = sceneObjects.get(originalOf(leafId)); e && chain.length < 50; e = sceneObjects.get(e.parentId)) {
    if (!isGenerator(e)) chain.unshift(e.id);
  }
  while (cam && chain.length > 1 && spillsView(sceneObjects.get(chain[0]), cam)) chain.shift();
  const at = chain.indexOf(selectedId);
  if (at !== -1) return chain[isDouble ? Math.min(at + 1, chain.length - 1) : at];
  const sel = selectedId != null ? sceneObjects.get(selectedId) : null;
  const level = sel ? plainParentId(sel) : null;
  const near = level != null ? chain.find(id => plainParentId(sceneObjects.get(id)) === level) : undefined;
  return near !== undefined ? near : chain[0];
}

// La pieza original que corresponde a una pieza de una copia o de un espejo.
function originalOf(id) {
  for (let guard = 0; guard < 20; guard++) {
    const genId = generatorOfCopy(id);
    if (genId == null) return id;
    let root = id;
    while (sceneObjects.get(root).parentId !== genId) root = sceneObjects.get(root).parentId;
    const srcId = generatorSourceId(sceneObjects.get(genId));
    if (!sceneObjects.has(srcId)) return genId;
    const twin = getSubtreeIds(srcId)[getSubtreeIds(root).indexOf(id)];
    id = twin != null && sceneObjects.get(twin).kind === sceneObjects.get(id).kind ? twin : srcId;
  }
  return id;
}

// Que hay bajo el dedo o el lapiz. Una pieza le gana a la marca invisible de
// un grupo o de una luz. Con lapiz o dedo, si el toque cae apenas afuera se
// prueba alrededor: el canto de una tabla puede medir muy pocos pixeles.
function pickAt(clientX, clientY, rect, cam, coarse) {
  const all = Array.from(sceneObjects.values()).filter(o => o.visible && !isAncestorHidden(o) && !isOffView(o));
  const solids = all.filter(o => o.kind !== 'null' && !isLightKind(o.kind)).map(o => o.pickMesh);
  const marks = all.filter(o => isLightKind(o.kind) || (o.kind === 'null' && !all.some(c => c.parentId === o.id))).map(o => o.pickMesh);
  const cast = (x, y, meshes) => {
    pointer.x = ((x - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((y - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, cam);
    const hit = raycaster.intersectObjects(meshes, false).find(h => h.object.userData.ownerId != null);
    if (!hit) return null;
    return openings.pickThrough(hit.point) ?? hit.object.userData.ownerId;
  };
  // Las siluetas de un Booleano se dibujan encima: tambien se tocan primero.
  const ghostId = boolGhosts.children.length ? cast(clientX, clientY, boolGhosts.children) : null;
  if (ghostId != null) return ghostId;
  // El dibujito de una luz se ve encima de todo: tocarlo justo la elige.
  pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, cam);
  let lamp = null, lampAt = Infinity;
  all.forEach(o => {
    const icon = isLightKind(o.kind) && o.mesh.userData.icon;
    if (!icon || !icon.visible) return;
    const at = o.mesh.getWorldPosition(new THREE.Vector3()), far = raycaster.ray.origin.distanceTo(at);
    if (far < lampAt && raycaster.ray.distanceToPoint(at) < 9 * o.mesh.getWorldScale(new THREE.Vector3()).x) { lamp = o.id; lampAt = far; }
  });
  if (lamp != null) return lamp;
  // Lo que esta "para ver adentro" se atraviesa: primero se elige lo opaco.
  const opaque = all.filter(o => o.kind !== 'null' && !isLightKind(o.kind) && xrayOf(o) >= 1).map(o => o.pickMesh);
  let id = cast(clientX, clientY, opaque);
  if (id == null) id = cast(clientX, clientY, solids);
  if (id == null) id = cast(clientX, clientY, marks);
  const rings = coarse ? [6, 12] : [4];
  for (let k = 0; id == null && k < rings.length; k++) {
    for (let a = 0; id == null && a < 8; a++) {
      id = cast(clientX + rings[k] * Math.cos(a * Math.PI / 4), clientY + rings[k] * Math.sin(a * Math.PI / 4), solids);
    }
  }
  return id;
}

function boolTapTarget(leafId) {
  const root = boolOperandRoot(sceneObjects.get(leafId));
  if (!root) return leafId;
  const inside = selectedId === root.id || (selectedId != null && isDescendantOf(selectedId, root.id));
  return inside ? originalOf(leafId) : root.id;
}

function onPick(clientX, clientY, ev, keepOnMiss) {
  const now = ev ? ev.timeStamp : performance.now();
  const coarse = !!ev && ev.pointerType !== 'mouse';
  const isDouble = now - lastPick.time < (coarse ? 500 : 380) && Math.hypot(clientX - lastPick.x, clientY - lastPick.y) < (coarse ? 32 : 16);
  lastPick = { time: now, x: clientX, y: clientY };
  let rect, cam;
  if (fourViewMode) {
    const q = quadrantAt(clientX, clientY);
    rect = quadrantRectDOM(q);
    cam = GRID_CAMS[q];
  } else {
    rect = renderer.domElement.getBoundingClientRect();
    cam = activeCamera;
  }
  const ownerId = pickAt(clientX, clientY, rect, cam, coarse);
  if (assembly.pick(ownerId)) return; // con Armado abierto, tocar muestra quien es
  if (softbody.tap(clientX, clientY)) return; // poniendo un alfiler en la tela
  if (miterTap(ownerId)) return; // esperando la segunda tabla de la union a 45°
  if (toolMode !== 'sculpt' && openings.tap(clientX, clientY, rect, cam)) return;
  if (toolMode !== 'sculpt' && hardware.tap(clientX, clientY, rect, cam)) return;
  if (ownerId != null) {
    if (toolMode === 'sculpt') selectObject(ownerId);
    else {
      const target = boolGhostMap.has(ownerId) ? boolTapTarget(ownerId) : pickLevel(ownerId, isDouble, cam);
      if (ev && (ev.ctrlKey || ev.metaKey || ev.shiftKey)) toggleInSelection(target);
      else { multiSelectedIds.clear(); selectObject(target); }
    }
  } else if (toolMode !== 'sculpt' && !keepOnMiss && cornerEntryId == null) {
    // en modo Esculpir, tocar el fondo es para orbitar y ver otro angulo --
    // no tiene que deseleccionar la figura que se esta esculpiendo.
    selectObject(null);
  }
}

// --- Esculpir (empujar / hundir / suavizar / pellizcar la superficie, como
// un mini-ZBrush) ---
let brushType = 'push';
let sculptDragging = false;
// Empujar/Hundir "fijan" la direccion en el PRIMER dab de cada trazo (ver
// applySculptStroke) en vez de recalcularla en cada dab a partir de la
// normal EN VIVO de cada vertice -- null significa "todavia no se fijo
// ninguna para este trazo", se recalcula en el primer dab y se limpia al
// soltar (pointerup) o empezar un trazo nuevo (pointerdown).
let sculptStrokeNormal = null;
// Ultimo punto de contacto del trazo actual, en espacio LOCAL de la figura
// -- lo usa el pincel Arrastrar (ver applySculptStroke) para saber hacia
// donde se movio el lapiz desde el dab anterior. null significa "todavia
// no hay uno para este trazo" (recien empezo, o se solto el puntero).
let sculptLastDragPoint = null;
let pendingSculptPoint = null; // ultimo toque recibido, se aplica una vez por frame
const adjacencyCache = new Map(); // geometry.uuid -> lista de vecinos por vertice (para el pincel de Suavizar)
// geometry.uuid -> Int32Array "indice de vertice -> indice MAESTRO de su
// grupo" para vertices que ocupan el MISMO lugar en la malla ORIGINAL (sin
// esculpir todavia) -- ver getWeldMasterOf() y su uso en applySculptStroke.
const weldGroupsCache = new Map();

function getPointerRayContext(clientX, clientY) {
  if (fourViewMode) {
    const q = quadrantAt(clientX, clientY);
    return { rect: quadrantRectDOM(q), cam: GRID_CAMS[q] };
  }
  return { rect: renderer.domElement.getBoundingClientRect(), cam: activeCamera };
}

// Anillos de puntos alrededor del cursor (en pixeles de pantalla) que se
// prueban SOLO cuando el rayo exacto por el cursor no toca la malla -- ver
// el comentario largo dentro de sculptRayHit.
const SCULPT_RAY_TOLERANCE_OFFSETS = [2, 4, 6, 8].flatMap(r => [
  [r, 0], [-r, 0], [0, r], [0, -r], [r, r], [r, -r], [-r, r], [-r, -r]
]);

function sculptRayHit(entry, clientX, clientY, exact) {
  const { rect, cam } = getPointerRayContext(clientX, clientY);
  function rayAt(px, py) {
    pointer.x = ((px - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((py - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, cam);
    const hits = raycaster.intersectObject(entry.mesh, false);
    return hits.length ? hits[0] : null;
  }
  let hit = rayAt(clientX, clientY);
  if (!hit && !exact) {
    // Partes esculpidas muy finas y alargadas (cuernos, orejas estiradas al
    // maximo) pueden quedar de solo unos pocos pixeles de ancho en
    // pantalla -- un unico rayo exacto por el pixel del cursor las puede
    // fallar por muy poco, aunque el cursor este visualmente encima de la
    // figura. Andres reporto no poder "agarrar" esas puntas con el pincel
    // en absoluto (como si el puntero pasara de largo) -- sept. 2026. Antes
    // de rendirse, se prueba con una pequena espiral de rayos alrededor del
    // cursor (como si el pincel tuviera un nucleo mas grueso SOLO para
    // decidir si el trazo arranca/sigue) y se usa el primero que si pegue,
    // en anillos de radio creciente para no "saltar" a una parte lejana de
    // la figura por error.
    for (let i = 0; i < SCULPT_RAY_TOLERANCE_OFFSETS.length && !hit; i++) {
      const [dx, dy] = SCULPT_RAY_TOLERANCE_OFFSETS[i];
      hit = rayAt(clientX + dx, clientY + dy);
    }
  }
  if (!hit) return null;
  return { point: entry.mesh.worldToLocal(hit.point.clone()), normal: hit.face.normal.clone() };
}

// Vecinos directos de cada vertice (a partir de los triangulos de la
// geometria) -- se arma una sola vez por geometria y se reusa, para que el
// pincel de Suavizar sea rapido (promediar solo los vecinos reales, no
// buscar entre TODOS los vertices cada vez).
let hairDragging = false;
let hairPoints = []; // puntos del trazo en curso, en espacio MUNDO
let hairRefDistance = 200; // profundidad de referencia para cuando el trazo se despega de una superficie
let pendingHairPoint = null;
let hairPreviewMesh = null;

// Las piezas de donde puede nacer pelo (ni otros pelos, ni luces, ni grupos).
function hairSurfaces() {
  return Array.from(sceneObjects.values())
    .filter(o => o.mesh.isMesh && !['hair', 'spline', 'null'].includes(o.kind) && !isLightKind(o.kind) && o.visible && !isAncestorHidden(o) && !isOffView(o))
    .map(o => o.pickMesh);
}
let hairRootRay = null; // con que rayo nacio el trazo (para copiarlo al otro lado)
let hairAirWarned = false;

function nextHairPoint(clientX, clientY) {
  const { rect, cam } = getPointerRayContext(clientX, clientY);
  pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, cam);
  const hits = raycaster.intersectObjects(hairSurfaces(), false);
  if (hits.length) {
    hairRefDistance = hits[0].distance;
    return hits[0].point.clone();
  }
  const p = new THREE.Vector3();
  raycaster.ray.at(hairRefDistance, p);
  return p;
}

// La copia del otro lado solo vale si ahi tambien hay pieza donde nacer.
function mirroredRootOnPiece() {
  if (!hairRootRay) return false;
  const flip = v => new THREE.Vector3(-v.x, v.y, v.z);
  raycaster.set(flip(hairRootRay.origin), flip(hairRootRay.direction));
  const hit = raycaster.intersectObjects(hairSurfaces(), false)[0];
  return !!hit && hit.point.distanceTo(flip(hairPoints[0])) < Math.max(8, HAIR_ROOT_RADIUS * 3);
}

function nextSplineDraftPoint(clientX, clientY) {
  const { rect, cam } = getPointerRayContext(clientX, clientY);
  pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, cam);
  const normal = new THREE.Vector3(0, 1, 0);
  if (cam.isOrthographicCamera) cam.getWorldDirection(normal);
  const p = new THREE.Vector3();
  return raycaster.ray.intersectPlane(new THREE.Plane(normal, 0), p) ? p : nextHairPoint(clientX, clientY);
}

// Cada trazo: un mechon de pelitos finos, o el tubo liso de antes.
function hairGeometryFor(points) {
  const lock = document.getElementById('hairLock');
  return lock && lock.checked
    ? buildLockGeometry(points, HAIR_ROOT_RADIUS, HAIR_TIP_RADIUS)
    : buildTaperedTubeGeometry(points, HAIR_ROOT_RADIUS, HAIR_TIP_RADIUS);
}

function clearHairPreview() {
  if (!hairPreviewMesh) return;
  scene.remove(hairPreviewMesh);
  hairPreviewMesh.geometry.dispose();
  hairPreviewMesh.material.dispose();
  hairPreviewMesh = null;
}

function updateHairPreview() {
  if (hairPoints.length < 2) return;
  const geo = hairGeometryFor(hairPoints);
  if (!hairPreviewMesh) {
    hairPreviewMesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: HAIR_DEFAULT_COLOR, roughness: 0.6, side: THREE.DoubleSide }));
    scene.add(hairPreviewMesh);
  } else {
    hairPreviewMesh.geometry.dispose();
    hairPreviewMesh.geometry = geo;
  }
}

// Busca, entre las figuras YA en la escena, el Nulo compartido de Pelo (el
// que se marco con `isHairGroup` al crearlo) -- se usa cuando `hairGroupId`
// todavia no tiene nada en cache (recien arrancada la app) o cuando la
// escena se acaba de reconstruir entera (deshacer/rehacer, abrir un diseño
// guardado) y el cache viejo puede no ser valido.
function findExistingHairGroup() {
  for (const [id, e] of sceneObjects) {
    if (e.kind === 'null' && e.isHairGroup) return id;
  }
  return null;
}

// Devuelve el id del Nulo "Pelo" compartido, creandolo la primera vez que
// hace falta -- pedido de Andres: que los mechones no queden todos sueltos
// al mismo nivel en el panel de Objetos ("anarquia objeto"), sino juntos en
// una sola capa, sin que el usuario tenga que agruparlos a mano.
function getOrCreateHairGroup() {
  if (hairGroupId != null && sceneObjects.has(hairGroupId)) return hairGroupId;
  const existing = findExistingHairGroup();
  if (existing != null) { hairGroupId = existing; return existing; }
  const nullBuilt = buildObject('null', undefined, {});
  scene.add(nullBuilt.node);
  const id = objIdCounter++;
  nullBuilt.pickMesh.userData.ownerId = id;
  sceneObjects.set(id, {
    id, kind: 'null', mesh: nullBuilt.node, pickMesh: nullBuilt.pickMesh,
    visible: true, parentId: null, sculpted: false, name: 'Pelo', collapsed: false,
    isHairGroup: true
  });
  hairGroupId = id;
  return id;
}

function createHairObjectFromPoints(pts) {
  const origin = pts[0].clone();
  const localPoints = pts.map(p => p.clone().sub(origin));
  const geo = hairGeometryFor(localPoints);
  const mat = new THREE.MeshStandardMaterial({ color: HAIR_DEFAULT_COLOR, roughness: 0.6, metalness: 0.05, side: THREE.DoubleSide });
  mat.castShadow = true; mat.receiveShadow = true;
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true; mesh.receiveShadow = true;
  mesh.position.copy(origin);
  scene.add(mesh);
  const id = objIdCounter++;
  mesh.userData.ownerId = id;
  sceneObjects.set(id, { id, kind: 'hair', mesh, pickMesh: mesh, visible: true, parentId: null, sculpted: false, name: null, collapsed: false });
  // Meter el mechon recien creado adentro del Nulo compartido "Pelo" --
  // attach() recalcula su transformada LOCAL para conservar la posicion en
  // el mundo que ya tiene (la que le dio mesh.position.copy(origin) arriba),
  // asi que esto no lo mueve ni un milimetro.
  const groupId = getOrCreateHairGroup();
  const groupEntry = sceneObjects.get(groupId);
  groupEntry.mesh.attach(mesh);
  sceneObjects.get(id).parentId = groupId;
  return id;
}

function finishHairStroke() {
  clearHairPreview();
  if (hairPoints.length < 2) { hairPoints = []; return; }
  const mainId = createHairObjectFromPoints(hairPoints);

  const mirror = document.getElementById('hairMirror');
  if (mirror && mirror.checked && (document.getElementById('hairAir').checked || mirroredRootOnPiece())) {
    const symPoints = hairPoints.map(p => new THREE.Vector3(-p.x, p.y, p.z));
    createHairObjectFromPoints(symPoints);
  }

  hairPoints = [];
  renderLayerList();
  selectObject(mainId);
  pushHistory();
}

// =====================================================================
// EDITOR DE CURVAS como InDesign: Pluma (toque = punto recto, arrastre =
// curva con tiradores) y Seleccion directa (mover puntos y tiradores,
// tocar la linea para agregar). La matematica esta en vendor/SplinePath.js.
// Los puntos se dibujan encima en un SVG, a tamaño fijo en pantalla.
// =====================================================================
let splinePoints = [];       // world-space, curva EN CONSTRUCCION
let splineDraftHandles = []; // tiradores de esa curva
let splineDraftClosed = false;
let splineEditingId = null;  // objeto (spline/lathe/tube/extrude) que se esta editando
let activeSplinePointIndex = -1;
let splineGesture = null;    // lo que esta haciendo el dedo/lapiz/mouse ahora
let splineHover = null;

// Guia del eje de Revolucion: linea punteada en X=0,Z=0, solo en modo Curva.
const axisGuideGroup = new THREE.Group();
axisGuideGroup.visible = false;
scene.add(axisGuideGroup);
(function buildAxisGuide() {
  const H = 220;
  const lineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, -H, 0), new THREE.Vector3(0, H, 0)]);
  const lineMat = new THREE.LineDashedMaterial({ color: 0xffb020, dashSize: 8, gapSize: 5, transparent: true, opacity: 0.85 });
  const line = new THREE.Line(lineGeo, lineMat);
  line.computeLineDistances();
  axisGuideGroup.add(line);
  const arrowMat = new THREE.MeshBasicMaterial({ color: 0xffb020 });
  const arrowTop = new THREE.Mesh(new THREE.ConeGeometry(4.5, 14, 10), arrowMat);
  arrowTop.position.set(0, H, 0);
  axisGuideGroup.add(arrowTop);
  const arrowBottom = new THREE.Mesh(new THREE.ConeGeometry(4.5, 14, 10), arrowMat);
  arrowBottom.position.set(0, -H, 0);
  arrowBottom.rotation.x = Math.PI;
  axisGuideGroup.add(arrowBottom);
})();
function updateAxisGuideVisibility() {
  axisGuideGroup.visible = (toolMode === 'spline');
}

const splineFinishBtn = document.getElementById('splineFinishBtn');
const splinePointCountEl = document.getElementById('splinePointCount');
const splineClosedCheck = document.getElementById('splineClosedCheck');
const latheApplyBtn = document.getElementById('latheApplyBtn');

function canEditSplinePoints(entry) {
  return !!(entry && entry.splinePoints && (entry.kind === 'spline' || entry.kind === 'lathe' || entry.kind === 'tube' || entry.kind === 'extrude' || entry.kind === 'wall'));
}

function ensureSplineSharpArray(entry) {
  if (!entry || !entry.splinePoints) return;
  if (!entry.splineSharp) { entry.splineSharp = entry.splinePoints.map(() => false); return; }
  while (entry.splineSharp.length < entry.splinePoints.length) entry.splineSharp.push(false);
  if (entry.splineSharp.length > entry.splinePoints.length) entry.splineSharp.length = entry.splinePoints.length;
}

const hasHandles = entry => !!(entry.splineHandles && entry.splineHandles.length === entry.splinePoints.length);
const isClosedCurve = entry => entry.kind === 'extrude' || (entry.kind !== 'tube' && !!entry.closed);

// Los tiradores de una figura; las curvas viejas los calculan sin cambiar de forma
function handlesOf(entry) {
  if (hasHandles(entry)) return entry.splineHandles;
  ensureSplineSharpArray(entry);
  return SplinePath.deriveHandles(entry.splinePoints, !!entry.closed, entry.splineSharp, entry.kind);
}

// Antes de cambiar algo a mano: fija los tiradores (deja de ser forma parametrica)
function ensureHandles(entry) {
  if (!hasHandles(entry)) entry.splineHandles = handlesOf(entry);
  entry.splinePreset = null;
  entry.splineParams = null;
  if (entry.kind === 'extrude') entry.closed = true;
  return entry.splineHandles;
}

// El recorrido de una curva, para clonador / texto / tubo
function splineCurveOf(entry, matrix) {
  const move = v => matrix ? v.clone().applyMatrix4(matrix) : v.clone();
  const points = entry.splinePoints.map(move);
  if (!hasHandles(entry)) return new THREE.CatmullRomCurve3(points, !!entry.closed);
  const off = move(new THREE.Vector3());
  const handles = entry.splineHandles.map(h => ({ i: move(h.i).sub(off), o: move(h.o).sub(off) }));
  return SplinePath.curvePath(points, handles, !!entry.closed);
}

function ensureSolidMeshForGenerator(entry) {
  if (entry.mesh.isMesh) return;
  const oldMesh = entry.mesh;
  const wasEditingTransform = (transform.object === oldMesh);
  const mesh = new THREE.Mesh(
    new THREE.BufferGeometry(),
    new THREE.MeshStandardMaterial({
      color: (oldMesh.material && oldMesh.material.color) ? oldMesh.material.color.getHex() : SPLINE_DEFAULT_COLOR,
      roughness: 0.4, metalness: 0.05, side: THREE.DoubleSide
    })
  );
  mesh.position.copy(oldMesh.position);
  mesh.quaternion.copy(oldMesh.quaternion);
  mesh.scale.copy(oldMesh.scale);
  mesh.castShadow = true; mesh.receiveShadow = true;
  mesh.userData.ownerId = entry.id;
  if (wasEditingTransform) transform.detach();
  (oldMesh.parent || scene).add(mesh);
  oldMesh.removeFromParent();
  oldMesh.geometry.dispose();
  if (oldMesh.material) oldMesh.material.dispose();
  entry.mesh = mesh;
  entry.pickMesh = mesh;
}

function rebuildSplineGeometry(entry) {
  ensureSplineSharpArray(entry);
  const geo = hasHandles(entry)
    ? new THREE.BufferGeometry().setFromPoints(SplinePath.sample(entry.splinePoints, entry.splineHandles, !!entry.closed))
    : buildSplineLineGeometry(entry.splinePoints, entry.closed, entry.splineSharp);
  entry.mesh.geometry.dispose();
  entry.mesh.geometry = geo;
}

// Unico punto por el que pasa cualquier cambio de forma de una curva
function regenerateEntryFromPoints(entry) {
  if (entry.kind === 'lathe') { applyLathe(entry, entry.latheSegments); }
  else if (entry.kind === 'tube') { applyTube(entry, entry.tubeRootRadius, entry.tubeTipRadius, entry.tubeRadialSegments); }
  else if (entry.kind === 'extrude') { applyExtrude(entry, entry.extrudeDepth, entry.extrudeBevel, entry.extrudeBevelSize); }
  else if (entry.kind === 'wall') { applyWall(entry); }
  else { rebuildSplineGeometry(entry); }
  relayoutTextsAttachedTo(entry.id);
}

// --- Deshacer/rehacer MIENTRAS SE DIBUJA un trazo nuevo ---
let splineDraftHistory = [];
let splineDraftHistoryIndex = -1;
function pushSplineDraftHistory() {
  splineDraftHistory = splineDraftHistory.slice(0, splineDraftHistoryIndex + 1);
  splineDraftHistory.push({
    points: splinePoints.map(p => p.clone()), handles: SplinePath.cloneHandles(splineDraftHandles),
    closed: splineDraftClosed, activeIndex: activeSplinePointIndex
  });
  splineDraftHistoryIndex = splineDraftHistory.length - 1;
  updateHistoryButtons();
}
function setSplineDraft(state) {
  splineSmart = null;
  splineHover = null;
  splinePoints = state ? state.points.map(p => p.clone()) : [];
  splineDraftHandles = state ? SplinePath.cloneHandles(state.handles) : [];
  splineDraftClosed = state ? state.closed : false;
  activeSplinePointIndex = state ? state.activeIndex : -1;
  updateSplineBar();
  updateHistoryButtons();
}
function undoSplineDraft() {
  if (splineDraftHistoryIndex < 0) return;
  splineDraftHistoryIndex--;
  setSplineDraft(splineDraftHistory[splineDraftHistoryIndex]);
}
function redoSplineDraft() {
  if (splineDraftHistoryIndex >= splineDraftHistory.length - 1) return;
  splineDraftHistoryIndex++;
  setSplineDraft(splineDraftHistory[splineDraftHistoryIndex]);
}
function discardSplineDraft() {
  splineGesture = null;
  splineDraftHistory = [];
  splineDraftHistoryIndex = -1;
  setSplineDraft(null);
}

function createSplineObjectFromPoints(pts, closed, handles) {
  const origin = pts[0].clone();
  const localPoints = pts.map(p => p.clone().sub(origin));
  const own = SplinePath.cloneHandles(handles);
  const geo = new THREE.BufferGeometry().setFromPoints(SplinePath.sample(localPoints, own, closed));
  const mesh = buildSplineLineObject(geo, SPLINE_DEFAULT_COLOR);
  mesh.position.copy(origin);
  scene.add(mesh);
  const id = objIdCounter++;
  mesh.userData.ownerId = id;
  sceneObjects.set(id, { id, kind: 'spline', mesh, pickMesh: mesh, visible: true, parentId: null, sculpted: false, name: null, collapsed: false, splinePoints: localPoints, closed: !!closed, splineHandles: own, splineSharp: own.map(h => !SplinePath.isSmooth(h)) });
  return id;
}

// Termina el trazo y lo deja elegido, con sus puntos a la vista para ajustarlos
function finishSplineDraw() {
  if (splinePoints.length < 2) { discardSplineDraft(); return; }
  const id = createSplineObjectFromPoints(splinePoints, splineDraftClosed, splineDraftHandles);
  discardSplineDraft();
  renderLayerList();
  selectObject(id);
  pushHistory();
}

function startSplinePointEdit(id) {
  if (splineEditingId !== id) activeSplinePointIndex = -1;
  splineEditingId = id;
  updateSplineBar();
  updateHistoryButtons();
}

function stopSplinePointEdit() {
  splineSmart = null;
  splineHover = null;
  splineEditingId = null;
  activeSplinePointIndex = -1;
  splineGesture = null;
  updateSplineBar();
  updateHistoryButtons();
}

function editedSplineEntry() {
  if (splineEditingId == null) return null;
  const entry = sceneObjects.get(splineEditingId);
  if (!canEditSplinePoints(entry)) { splineEditingId = null; return null; }
  return entry;
}

// --- Plano de la curva y donde se ven los puntos ---
function splinePlaneOf(entry) {
  const pts = SplinePath.sample(entry.splinePoints, handlesOf(entry), isClosedCurve(entry), 6);
  let axis = 'x', range = Infinity;
  ['x', 'y', 'z'].forEach(a => {
    const v = pts.map(p => p[a]);
    const r = Math.max(...v) - Math.min(...v);
    if (r < range) { range = r; axis = a; }
  });
  if (entry.kind === 'wall') {
    axis = planeAxis(pts);
    const v = pts.map(p => p[axis]);
    range = Math.max(...v) - Math.min(...v);
  }
  if (entry.kind !== 'extrude' && range > 1) return null; // curva en 3D (helice, etc.)
  const value = entry.splinePoints.reduce((s, p) => s + p[axis], 0) / entry.splinePoints.length;
  return { axis, value };
}

// En una extrusion los puntos se ven sobre la cara que mira a la camara
function splineFaceValue(entry, plane, cam) {
  if (entry.kind === 'wall') {
    const [lo, hi] = wallRange(plane.axis, entry.wallHeight);
    const from = entry.mesh.worldToLocal(cam.getWorldPosition(new THREE.Vector3()));
    return plane.value + (from[plane.axis] >= plane.value + (lo + hi) / 2 ? hi : lo);
  }
  if (entry.kind !== 'extrude') return plane.value;
  const eye = entry.mesh.worldToLocal(cam.getWorldPosition(new THREE.Vector3()));
  return plane.value + (eye[plane.axis] >= plane.value ? 1 : -1) * (entry.extrudeDepth || EXTRUDE_DEFAULT_DEPTH) / 2;
}

// Todo lo que se ve de la curva en una vista, en pixeles
function splineScreen(rect, cam) {
  const entry = editedSplineEntry();
  let points, handles, closed, plane = null, face = 0;
  if (entry) {
    points = entry.splinePoints; handles = handlesOf(entry); closed = isClosedCurve(entry);
    entry.mesh.updateWorldMatrix(true, false);
    plane = splinePlaneOf(entry);
    if (plane) face = splineFaceValue(entry, plane, cam);
  } else {
    points = splinePoints; handles = splineDraftHandles; closed = splineDraftClosed;
  }
  const toPx = local => {
    const v = local.clone();
    if (entry) {
      if (plane) v[plane.axis] = face + (local[plane.axis] - plane.value);
      v.applyMatrix4(entry.mesh.matrixWorld);
    }
    v.project(cam);
    return { x: rect.left + (v.x + 1) / 2 * rect.width, y: rect.top + (1 - v.y) / 2 * rect.height, ok: v.z < 1 };
  };
  return { entry, points, handles, closed, toPx };
}

// Que hay debajo del toque: tirador, punto o linea
function splineHit(e) {
  const { rect, cam } = getPointerRayContext(e.clientX, e.clientY);
  const view = splineScreen(rect, cam);
  const reach = e.pointerType === 'touch' || e.pointerType === 'pen' ? 24 : 13;
  let best = null;
  const dist = q => q.ok ? Math.hypot(q.x - e.clientX, q.y - e.clientY) : Infinity;
  const offer = (hit, d) => { if (d <= reach && (!best || d < best.d)) best = { ...hit, d }; };
  const k = activeSplinePointIndex;
  if (k >= 0 && k < view.points.length) {
    ['i', 'o'].forEach(side => {
      const h = view.handles[k][side];
      if (h.length() > 0.001) offer({ type: 'handle', index: k, side }, dist(view.toPx(view.points[k].clone().add(h))));
    });
    if (best) return best;
  }
  view.points.forEach((p, i) => offer({ type: 'point', index: i }, dist(view.toPx(p))));
  if (best) return best;
  SplinePath.segments(view.points, view.handles, view.closed).forEach((seg, s) => {
    for (let n = 1; n < 40; n++) offer({ type: 'segment', seg: s, t: n / 40 }, dist(view.toPx(SplinePath.pointAt(seg, n / 40))));
  });
  return best;
}

function splineRay(clientX, clientY) {
  const { rect, cam } = getPointerRayContext(clientX, clientY);
  pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, cam);
  return cam;
}

// Punto (en coordenadas de la figura) bajo el cursor, sobre el plano de la curva
function splineLocalAt(entry, plane, ref, clientX, clientY) {
  const cam = splineRay(clientX, clientY);
  entry.mesh.updateWorldMatrix(true, false);
  const ray = raycaster.ray.clone().applyMatrix4(entry.mesh.matrixWorld.clone().invert());
  const out = new THREE.Vector3();
  if (plane && Math.abs(ray.direction[plane.axis]) > 0.15) {
    const face = splineFaceValue(entry, plane, cam);
    ray.at((face - ray.origin[plane.axis]) / ray.direction[plane.axis], out);
    out[plane.axis] = ref[plane.axis];
    return out;
  }
  const normal = cam.getWorldDirection(new THREE.Vector3());
  const world = ref.clone().applyMatrix4(entry.mesh.matrixWorld);
  if (!raycaster.ray.intersectPlane(new THREE.Plane().setFromNormalAndCoplanarPoint(normal, world), out)) return null;
  entry.mesh.worldToLocal(out);
  if (plane) out[plane.axis] = ref[plane.axis];
  return out;
}

// Lo mismo mientras se dibuja (coordenadas del mundo)
function splineDraftAt(anchor, clientX, clientY) {
  const cam = splineRay(clientX, clientY);
  const normal = new THREE.Vector3(0, 1, 0);
  if (cam.isOrthographicCamera || Math.abs(raycaster.ray.direction.y) < 0.15) cam.getWorldDirection(normal);
  const out = new THREE.Vector3();
  return raycaster.ray.intersectPlane(new THREE.Plane().setFromNormalAndCoplanarPoint(normal, anchor), out) ? out : null;
}

// --- Iman y guias, como en InDesign. Se usan los mismos botones de las piezas:
// "Guias" alinea con otros puntos y piezas; "Iman" + "Paso" cae en la grilla. ---
const AXIS_NAMES = ['x', 'y', 'z'];
let splineSmart = null; // guias magenta, cuadrito de 90 y cartel (en el mundo)

// Con que se puede alinear: el origen, los otros puntos y las piezas
function splineTargets(entry, skip) {
  const list = [new THREE.Vector3()];
  if (entry) {
    entry.mesh.updateWorldMatrix(true, false);
    entry.splinePoints.forEach((p, i) => { if (i !== skip) list.push(p.clone().applyMatrix4(entry.mesh.matrixWorld)); });
  } else splinePoints.forEach((p, i) => { if (i !== skip) list.push(p.clone()); });
  sceneObjects.forEach(o => {
    if (o === entry || !o.mesh.isMesh || !o.visible || isAncestorHidden(o) || isLightKind(o.kind) || isOffView(o)) return;
    o.mesh.updateWorldMatrix(true, false);
    const box = new THREE.Box3().setFromObject(o.mesh);
    if (!box.isEmpty()) list.push(box.min.clone(), box.getCenter(new THREE.Vector3()), box.max.clone());
  });
  return list;
}

// Ajusta p (mundo) como la pluma de InDesign (ver vendor/PenGuides.js).
// "k" es el punto que se pone o se mueve dentro de "pts" (coordenadas del mundo).
function splineSnap(p, { pts, k, closed, axes, free, targets, e }) {
  const { rect, cam } = getPointerRayContext(e.clientX, e.clientY);
  const px = cam.isPerspectiveCamera
    ? 2 * cam.position.distanceTo(p) * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) / (cam.zoom * rect.height)
    : (cam.top - cam.bottom) / (cam.zoom * rect.height);
  const n = pts.length;
  const loop = closed && k < n;
  const at = i => loop ? pts[((i % n) + n) % n] : (i >= 0 && i < n ? pts[i] : null);
  const prev = at(k - 1), before = at(k - 2), next = k < n ? at(k + 1) : null;
  const mids = [], lengths = [];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    if (i === k || (i + 1) % n === k) continue;
    mids.push(a.clone().lerp(b, 0.5));
    lengths.push(Math.hypot(a[axes[0]] - b[axes[0]], a[axes[1]] - b[axes[1]]));
  }
  const smart = smartSnap(p, {
    axes, free, prev, before: before === p ? null : before, next, mids, lengths, targets,
    fixed: AXIS_NAMES.filter(a => !axes.includes(a)),
    points: pts.filter((_, i) => i !== k && i !== 0),
    first: k !== 0 && n > 1 ? pts[0] : null,
    reach: (e.pointerType === 'mouse' ? 8 : 14) * px,
    guides: guidesOn, shift: !!e.shiftKey,
    grid: snapEnabled && snapGridStep > 0 ? snapGridStep : 0,
    unit: displayUnit === 'cm' ? 10 : 1, unitName: displayUnit
  });
  // Sobre la punta de la linea ya terminada no hay nada que "cerrar"
  if (smart.text.startsWith('Cerrar') && (closed || n < 3)) smart.text = smart.text.replace('Cerrar', 'Punto');
  smart.at = smart.point;
  splineSmart = smart;
  return smart.point.clone();
}

// El punto nuevo de un trazo que se esta dibujando
function snapDraftNew(clientX, clientY, e) {
  return splineSnap(nextSplineDraftPoint(clientX, clientY), {
    pts: splinePoints, k: splinePoints.length, closed: false, axes: splineDraftAxes(e),
    targets: splineTargets(null, -1), e
  });
}

// Los dos ejes del mundo en los que esta acostada una figura
function splineEntryAxes(entry, plane, e) {
  if (!plane) return splineDraftAxes(e);
  const normal = new THREE.Vector3();
  normal[plane.axis] = 1;
  normal.applyQuaternion(entry.mesh.getWorldQuaternion(new THREE.Quaternion()));
  const flat = AXIS_NAMES.slice().sort((a, b) => Math.abs(normal[b]) - Math.abs(normal[a]))[0];
  return AXIS_NAMES.filter(a => a !== flat);
}

// Punto de una figura (coordenadas locales): se ajusta en el mundo y vuelve.
// Si "k" es un punto nuevo (al principio o al final), va con su vecino.
function snapSplineLocal(entry, plane, local, start, targets, e, k, atStart) {
  entry.mesh.updateWorldMatrix(true, false);
  const toWorld = v => v.clone().applyMatrix4(entry.mesh.matrixWorld);
  let pts = entry.splinePoints.map(toWorld);
  let closed = isClosedCurve(entry);
  if (atStart) { pts = pts.reverse(); closed = false; }
  if (k == null) k = pts.length;
  const world = toWorld(local), from = toWorld(start);
  const axes = splineEntryAxes(entry, plane, e);
  const free = k < pts.length ? axes.filter(a => Math.abs(world[a] - from[a]) > 1e-4) : axes;
  const out = splineSnap(world, { pts, k, closed, axes, free, targets, e });
  entry.mesh.worldToLocal(out);
  if (plane) out[plane.axis] = start[plane.axis];
  return out;
}

// Vista previa antes de tocar (mouse, o lapiz flotando encima)
function updateSplineHover(e) {
  splineHover = null;
  splineSmart = null;
  if (e.target !== renderer.domElement || e.buttons || e.pointerType === 'touch') return;
  const entry = editedSplineEntry();
  if (!entry) {
    if (splinePoints.length) splineHover = { point: snapDraftNew(e.clientX, e.clientY, e), from: splinePoints.length - 1 };
    return;
  }
  const n = entry.splinePoints.length, k = activeSplinePointIndex;
  if (isClosedCurve(entry) || isLocked(entry) || (k !== n - 1 && k !== 0) || splineHit(e)) return;
  const atStart = k === 0 && n > 1;
  const ref = entry.splinePoints[atStart ? 0 : n - 1];
  const plane = splinePlaneOf(entry);
  const q = splineLocalAt(entry, plane, ref, e.clientX, e.clientY);
  if (q) splineHover = { point: snapSplineLocal(entry, plane, q, ref, splineTargets(entry, -1), e, null, atStart), from: atStart ? 0 : n - 1 };
}

// Los dos ejes que se ven al dibujar (el tercero es la profundidad)
function splineDraftAxes(e) {
  const { cam } = getPointerRayContext(e.clientX, e.clientY);
  if (!cam.isOrthographicCamera) return ['x', 'z'];
  const dir = cam.getWorldDirection(new THREE.Vector3());
  return AXIS_NAMES.filter(a => Math.abs(dir[a]) < 0.5);
}

// Tiradores: con Shift, de 45 en 45; con Guias, se quedan derechos al pasar cerca
function snapSplineHandle(v, e) {
  const len = v.length();
  if (len < 1e-6) return v;
  const order = AXIS_NAMES.slice().sort((a, b) => Math.abs(v[b]) - Math.abs(v[a]));
  const [u, w] = order; // los dos ejes donde esta el tirador
  const angle = Math.atan2(v[w], v[u]);
  const step = Math.PI / 4;
  const near = Math.round(angle / step) * step;
  if (e.shiftKey || (guidesOn && Math.abs(angle - near) < 0.07)) {
    const a = near;
    const flat = Math.hypot(v[u], v[w]);
    v[u] = Math.cos(a) * flat;
    v[w] = Math.sin(a) * flat;
  }
  if (snapEnabled && snapGridStep > 0) v.setLength(Math.max(snapGridStep, Math.round(v.length() / snapGridStep) * snapGridStep));
  return v;
}

// Medidas del punto elegido, en la barra (nada encima del dibujo)
function splineCoords() {
  const entry = editedSplineEntry();
  const points = entry ? entry.splinePoints : splinePoints;
  const p = points[activeSplinePointIndex];
  if (!p) return '';
  const world = p.clone();
  if (entry) world.applyMatrix4(entry.mesh.matrixWorld);
  const plane = entry && splinePlaneOf(entry);
  const skip = plane ? plane.axis : (entry ? null : 'y');
  const unit = displayUnit === 'cm' ? 10 : 1;
  return AXIS_NAMES.filter(a => a !== skip).map(a => a.toUpperCase() + ' ' + Math.round(world[a] / unit * 10) / 10).join(' · ') + ' ' + displayUnit;
}

function commitSplineEdit(entry) {
  entry.splineSharp = entry.splineHandles.map(h => !SplinePath.isSmooth(h));
  regenerateEntryFromPoints(entry);
  updateSplineBar();
  pushHistory();
}

// Tocar otra figura que tenga curva pasa a editar esa
function splineEditableAt(clientX, clientY) {
  splineRay(clientX, clientY);
  const meshes = [];
  sceneObjects.forEach(o => { if (canEditSplinePoints(o) && o.visible && o.mesh.isMesh && !isLocked(o) && !isOffView(o)) meshes.push(o.mesh); });
  const hit = raycaster.intersectObjects(meshes, false)[0];
  return hit ? hit.object.userData.ownerId : null;
}

function cancelSplineGesture() {
  const g = splineGesture;
  splineGesture = null;
  if (g && g.mode === 'draw') setSplineDraft(splineDraftHistory[splineDraftHistoryIndex]);
  orbit.enabled = true;
}

wrap.addEventListener('pointerdown', (e) => {
  if (toolMode !== 'spline' || e.target !== renderer.domElement) return;
  // Segundo dedo: era un gesto de camara, no un punto
  if (splineGesture) { if (e.pointerType === 'touch') cancelSplineGesture(); return; }
  if (e.button !== 0) return;
  const entry = editedSplineEntry();
  if (entry && isLocked(entry)) return;
  const hit = splineHit(e);
  const g = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false, limit: e.pointerType === 'mouse' ? 3 : 7 };

  if (!entry) { // PLUMA: trazo nuevo
    g.mode = 'draw';
    if (hit && hit.type === 'point' && hit.index === 0 && splinePoints.length > 1) {
      splineDraftClosed = true; g.index = 0; g.closing = true;
    } else if (hit && hit.type === 'point') {
      g.mode = 'draftPoint'; g.index = hit.index; g.start = splinePoints[hit.index].clone();
      g.grab = splineDraftAt(g.start, e.clientX, e.clientY) || g.start.clone();
    } else if (hit && hit.type === 'handle') {
      g.mode = 'draftHandle'; g.index = hit.index; g.side = hit.side;
      g.smooth = SplinePath.isSmooth(splineDraftHandles[hit.index]);
    } else {
      splinePoints.push(snapDraftNew(e.clientX, e.clientY, e));
      splineDraftHandles.push(SplinePath.zeroHandle());
      g.index = splinePoints.length - 1;
    }
    activeSplinePointIndex = g.index;
  } else {
    g.plane = splinePlaneOf(entry);
    if (hit && hit.type === 'handle') {
      g.mode = 'handle'; g.index = hit.index; g.side = hit.side;
      g.smooth = SplinePath.isSmooth(handlesOf(entry)[hit.index]);
    } else if (hit) {
      if (hit.type === 'segment') {
        const handles = ensureHandles(entry);
        g.index = SplinePath.insertPoint(entry.splinePoints, handles, isClosedCurve(entry), hit.seg, hit.t);
        g.inserted = true;
      } else g.index = hit.index;
      activeSplinePointIndex = g.index;
      g.mode = 'point';
      g.start = entry.splinePoints[g.index].clone();
      g.grab = splineLocalAt(entry, g.plane, g.start, e.clientX, e.clientY) || g.start.clone();
    } else {
      // Vacio: con la punta de una curva abierta elegida, la pluma sigue dibujando
      const n = entry.splinePoints.length;
      const fromEnd = !isClosedCurve(entry) && (activeSplinePointIndex === n - 1 || activeSplinePointIndex === 0);
      g.mode = fromEnd ? 'extend' : 'empty';
      if (!fromEnd) { splineGesture = g; return; } // deja girar la camara
    }
    updateSplineBar();
  }
  e.stopPropagation();
  orbit.enabled = false;
  splineGesture = g;
  splineHover = null;
  if (g.mode !== 'draw' || g.closing) splineSmart = null;
}, { capture: true });

window.addEventListener('pointermove', (e) => {
  if (toolMode !== 'spline') return;
  const g = splineGesture;
  if (!g) { updateSplineHover(e); return; }
  if (e.pointerId !== g.id) return;
  if (!g.moved && Math.hypot(e.clientX - g.x, e.clientY - g.y) < g.limit) return;
  g.moved = true;
  const entry = editedSplineEntry();
  splineSmart = null;
  if ((g.mode === 'point' || g.mode === 'draftPoint') && !g.targets) g.targets = splineTargets(entry, g.index);
  if (g.mode === 'draw') { // arrastrar al poner el punto saca los tiradores
    const p = splinePoints[g.index];
    const q = splineDraftAt(p, e.clientX, e.clientY);
    if (!q) return;
    const h = splineDraftHandles[g.index];
    if (g.closing) { h.i.copy(p).sub(q); h.o.copy(q).sub(p); }
    else { h.o.copy(snapSplineHandle(q.sub(p), e)); h.i.copy(h.o).negate(); }
  } else if (g.mode === 'draftPoint') {
    const q = splineDraftAt(g.start, e.clientX, e.clientY);
    if (q) {
      const to = q.sub(g.grab).add(g.start);
      const axes = splineDraftAxes(e);
      splinePoints[g.index].copy(splineSnap(to, {
        pts: splinePoints.slice(), k: g.index, closed: splineDraftClosed, axes,
        free: axes.filter(a => Math.abs(to[a] - g.start[a]) > 1e-4), targets: g.targets, e
      }));
    }
  } else if (g.mode === 'draftHandle') {
    const p = splinePoints[g.index];
    const q = splineDraftAt(p, e.clientX, e.clientY);
    if (q) dragSplineHandle(splineDraftHandles[g.index], g, snapSplineHandle(q.sub(p), e), e.altKey);
  } else if (entry && g.mode === 'point') {
    const q = splineLocalAt(entry, g.plane, g.start, e.clientX, e.clientY);
    if (!q) return;
    ensureHandles(entry);
    const to = q.sub(g.grab).add(g.start);
    entry.splinePoints[g.index].copy(snapSplineLocal(entry, g.plane, to, g.start, g.targets, e, g.index));
    regenerateEntryFromPoints(entry);
    updateSplineBar();
  } else if (entry && g.mode === 'handle') {
    const p = entry.splinePoints[g.index];
    const q = splineLocalAt(entry, g.plane, p, e.clientX, e.clientY);
    if (!q) return;
    dragSplineHandle(ensureHandles(entry)[g.index], g, snapSplineHandle(q.sub(p), e), e.altKey);
    regenerateEntryFromPoints(entry);
  }
});

// En un punto curvo el otro tirador acompaña (con Alt se quiebra)
function dragSplineHandle(h, g, value, alt) {
  h[g.side].copy(value);
  if (!g.smooth || alt || value.lengthSq() < 1e-6) return;
  const other = g.side === 'i' ? 'o' : 'i';
  const len = h[other].length();
  h[other].copy(value).normalize().multiplyScalar(-len);
}

function endSplineGesture(e) {
  const g = splineGesture;
  if (!g || e.pointerId !== g.id) return;
  splineGesture = null;
  // Con lapiz no hay vista previa: el cartel queda a la vista despues de poner el punto
  if (g.mode !== 'draw' && g.mode !== 'extend') splineSmart = null;
  orbit.enabled = true;
  if (toolMode !== 'spline') return;
  const entry = editedSplineEntry();
  if (g.mode === 'draw') {
    if (g.closing) finishSplineDraw(); else { updateSplineBar(); pushSplineDraftHistory(); }
  } else if (g.mode === 'draftPoint' || g.mode === 'draftHandle') {
    updateSplineBar();
    if (g.moved) pushSplineDraftHistory();
  } else if (entry && (g.mode === 'point' || g.mode === 'handle')) {
    if (g.moved || g.inserted) commitSplineEdit(entry);
  } else if (entry && g.mode === 'extend' && !g.moved) {
    const atStart = activeSplinePointIndex === 0 && entry.splinePoints.length > 1;
    const ref = entry.splinePoints[atStart ? 0 : entry.splinePoints.length - 1];
    const plane = splinePlaneOf(entry);
    let p = splineLocalAt(entry, plane, ref, e.clientX, e.clientY);
    if (!p) return;
    p = snapSplineLocal(entry, plane, p, ref, splineTargets(entry, -1), e, null, atStart);
    splineHover = null;
    const handles = ensureHandles(entry);
    if (atStart) { entry.splinePoints.unshift(p); handles.unshift(SplinePath.zeroHandle()); }
    else { entry.splinePoints.push(p); handles.push(SplinePath.zeroHandle()); }
    activeSplinePointIndex = atStart ? 0 : entry.splinePoints.length - 1;
    commitSplineEdit(entry);
  } else if (g.mode === 'empty' && !g.moved) {
    const other = splineEditableAt(e.clientX, e.clientY);
    if (other != null && other !== splineEditingId) selectObject(other);
    else { activeSplinePointIndex = -1; updateSplineBar(); }
  }
}
window.addEventListener('pointerup', endSplineGesture);
window.addEventListener('pointercancel', (e) => { if (splineGesture && e.pointerId === splineGesture.id) cancelSplineGesture(); });

// --- Botones: Recto, Curvo, Borrar, Cerrar ---
// Sobre el punto elegido; sin punto elegido, sobre toda la curva
function setSplinePointType(smooth, index = activeSplinePointIndex) {
  const entry = editedSplineEntry();
  const points = entry ? entry.splinePoints : splinePoints;
  if (!points.length) return;
  const handles = entry ? ensureHandles(entry) : splineDraftHandles;
  const closed = entry ? isClosedCurve(entry) : splineDraftClosed;
  const change = smooth ? SplinePath.makeSmooth : SplinePath.makeCorner;
  if (index >= 0 && index < points.length) change(points, handles, closed, index);
  else points.forEach((_, i) => change(points, handles, closed, i));
  if (entry) commitSplineEdit(entry);
  else { updateSplineBar(); pushSplineDraftHistory(); }
}

function deleteSplinePoint() {
  splineSmart = null;
  const k = activeSplinePointIndex;
  const entry = editedSplineEntry();
  const points = entry ? entry.splinePoints : splinePoints;
  if (k < 0 || k >= points.length) return;
  if (entry) {
    const min = entry.kind === 'extrude' ? 3 : 2;
    if (points.length <= min) { showToast('La curva necesita al menos ' + min + ' puntos.', 'info'); return; }
    ensureHandles(entry).splice(k, 1);
    points.splice(k, 1);
    activeSplinePointIndex = -1;
    commitSplineEdit(entry);
    return;
  }
  points.splice(k, 1);
  splineDraftHandles.splice(k, 1);
  if (points.length < 3) splineDraftClosed = false;
  activeSplinePointIndex = -1;
  updateSplineBar();
  pushSplineDraftHistory();
}

function updateSplineBar() {
  const entry = splineEditingId != null ? sceneObjects.get(splineEditingId) : null;
  const editing = canEditSplinePoints(entry);
  const n = editing ? entry.splinePoints.length : splinePoints.length;
  const picked = activeSplinePointIndex >= 0 && activeSplinePointIndex < n;
  const byId = id => document.getElementById(id);
  const show = (id, on) => { byId(id).style.display = on ? '' : 'none'; };
  showGuidesState();
  const splineHelp = editing
    ? (picked ? splineCoords() : 'Arrastra un punto, o toca la línea para agregar uno')
    : (n > 1 ? 'Toca el primer punto para cerrar' : 'Toca: punto recto · Arrastra: curva');
  if (splinePointCountEl.textContent !== splineHelp) {
    // las ayudas se van solas; las medidas del punto elegido se quedan
    splinePointCountEl.classList.remove('se-va');
    void splinePointCountEl.offsetWidth;
    splinePointCountEl.textContent = splineHelp;
    splinePointCountEl.classList.toggle('se-va', !(editing && picked));
  }
  byId('splineCornerBtn').disabled = !n;
  byId('splineCornerBtn').textContent = picked ? '∟ Recto' : '∟ Todo recto';
  byId('splineSmoothBtn').disabled = !n;
  byId('splineSmoothBtn').textContent = picked ? '◠ Curvo' : '◠ Todo curvo';
  byId('splineDeleteBtn').disabled = !picked;
  splineClosedCheck.disabled = editing && entry.kind !== 'spline';
  splineClosedCheck.checked = editing ? isClosedCurve(entry) : splineDraftClosed;
  show('splineFinishBtn', !editing);
  const exitPen = byId('splineExitBtn');
  if (exitPen) exitPen.textContent = editing || n > 1 ? '✓ Terminar y soltar el lápiz (Esc)' : '✕ Salir del lápiz (Esc)';
  show('splineNewBtn', editing);
  ['splineExtrudeBtn', 'splineWallBtn', 'splineLatheBtn', 'splineTubeBtn'].forEach(id => show(id, !editing || entry.kind === 'spline'));
}

document.getElementById('splineCornerBtn').addEventListener('click', () => setSplinePointType(false));
document.getElementById('splineSmoothBtn').addEventListener('click', () => setSplinePointType(true));
document.getElementById('splineDeleteBtn').addEventListener('click', deleteSplinePoint);
document.getElementById('splineNewBtn').addEventListener('click', () => { selectObject(null); stopSplinePointEdit(); });
splineFinishBtn.addEventListener('click', finishSplineDraw);
splineClosedCheck.addEventListener('change', () => {
  const entry = editedSplineEntry();
  if (entry) {
    ensureHandles(entry);
    entry.closed = splineClosedCheck.checked;
    commitSplineEdit(entry);
  } else {
    splineDraftClosed = splineClosedCheck.checked;
    pushSplineDraftHistory();
  }
});

// Doble toque en un punto: cambia entre recto y curvo
wrap.addEventListener('dblclick', (e) => {
  if (toolMode !== 'spline') return;
  const hit = splineHit(e);
  if (!hit || hit.type !== 'point') return;
  const entry = editedSplineEntry();
  const h = (entry ? handlesOf(entry) : splineDraftHandles)[hit.index];
  activeSplinePointIndex = hit.index;
  setSplinePointType(h.i.length() + h.o.length() < 0.001, hit.index);
});

// Soltar el lapiz: guarda el trazo (si tiene 2 puntos o mas) y vuelve a Mover
function leaveSplinePen() {
  if (toolMode !== 'spline') return;
  cancelSplineGesture();
  if (splineEditingId == null) finishSplineDraw();
  setMode('translate');
}
const splineExitBtn = document.createElement('button');
splineExitBtn.id = 'splineExitBtn';
splineExitBtn.className = 'context-btn';
splineExitBtn.style.cssText = 'position:absolute; left:50%; bottom:14px; transform:translateX(-50%); z-index:30; display:none; padding:11px 18px; font-size:14px; white-space:nowrap; background:#1e3424; border:1px solid #356b43; color:#8ee8a4; box-shadow:0 4px 14px rgba(0,0,0,.45);';
splineExitBtn.addEventListener('click', leaveSplinePen);
wrap.appendChild(splineExitBtn);

// Clic derecho sin arrastrar tambien suelta (arrastrando sigue moviendo la vista)
let splineRightDown = null;
window.addEventListener('pointerdown', (e) => {
  splineRightDown = toolMode === 'spline' && e.button === 2 && e.target === renderer.domElement ? { x: e.clientX, y: e.clientY } : null;
}, { capture: true });
window.addEventListener('pointerup', (e) => {
  const from = splineRightDown;
  if (!from || e.button !== 2) return;
  splineRightDown = null;
  if (Math.hypot(e.clientX - from.x, e.clientY - from.y) < 6) leaveSplinePen();
}, { capture: true });

// Botones del lapiz fuera de Esculpir (un toque, sin arrastrar): el de clic
// derecho alterna Mover/Rotar y el de clic central, Mover/Escalar (agrandar).
let penTap = null;
window.addEventListener('pointerdown', (e) => {
  penTap = (e.button === 1 || e.button === 2) && e.target === renderer.domElement &&
    ['translate', 'rotate', 'scale'].includes(toolMode)
    ? { button: e.button, x: e.clientX, y: e.clientY, time: e.timeStamp } : null;
}, { capture: true });
window.addEventListener('pointerup', (e) => {
  const from = penTap;
  if (!from || e.button !== from.button) return;
  penTap = null;
  if (e.timeStamp - from.time > 600 || Math.hypot(e.clientX - from.x, e.clientY - from.y) >= 8) return; // arrastro: movio la vista
  const next = from.button === 2 ? 'rotate' : 'scale';
  setMode(toolMode === next ? 'translate' : next);
}, { capture: true });

// Supr borra el punto elegido (no la figura), Enter termina, Esc suelta el lapiz
window.addEventListener('keydown', (e) => {
  if (toolMode !== 'spline') return;
  const typing = document.activeElement.matches('textarea, select, input:not([type=checkbox]):not([type=range])');
  if (e.key === 'Escape') {
    if (typing || document.querySelector('#quickAddMenu.open, #outlinerContextMenu.open')) return;
    leaveSplinePen();
    e.preventDefault();
    e.stopImmediatePropagation();
    return;
  }
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) return;
  if (e.key === 'Delete' || e.key === 'Backspace') deleteSplinePoint(); // aqui nunca borra la figura
  else if (e.key === 'Enter' && splineEditingId == null) finishSplineDraw();
  else return;
  e.preventDefault();
  e.stopImmediatePropagation();
}, { capture: true });

// --- Dibujo encima de la escena ---
const splineSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
splineSvg.setAttribute('id', 'splineOverlay');
wrap.appendChild(splineSvg);
let splineSvgHtml = '';

function splineOverlayView(rect, wrapRect) {
  const { cam } = getPointerRayContext(rect.left + rect.width / 2, rect.top + rect.height / 2);
  const view = splineScreen(rect, cam);
  if (!view.points.length) return '';
  const xy = q => (q.x - rect.left).toFixed(1) + ' ' + (q.y - rect.top).toFixed(1);
  const px = p => view.toPx(p);
  let d = 'M' + xy(px(view.points[0]));
  SplinePath.segments(view.points, view.handles, view.closed).forEach(s => {
    d += s.straight ? 'L' + xy(px(s.p3)) : 'C' + xy(px(s.c1)) + ' ' + xy(px(s.c2)) + ' ' + xy(px(s.p3));
  });
  let out = `<path d="${d}" class="sp-line"/>`;
  // Linea punteada hasta donde quedaria el punto nuevo, como la pluma de InDesign
  if (!splineGesture && splineHover && view.points[splineHover.from]) {
    const to = px(splineHover.point);
    out += `<path d="M${xy(px(view.points[splineHover.from]))}L${xy(to)}" class="sp-guide"/>` +
      `<circle cx="${(to.x - rect.left).toFixed(1)}" cy="${(to.y - rect.top).toFixed(1)}" r="4" class="sp-next"/>`;
  }
  const smartSvg = splineSmart ? splineSmartSvg(rect, view, xy) : { under: '', over: '' };
  out += smartSvg.under;
  const k = activeSplinePointIndex;
  if (k >= 0 && k < view.points.length) {
    ['i', 'o'].forEach(side => {
      const h = view.handles[k][side];
      if (h.length() < 0.001) return;
      const a = px(view.points[k]), b = px(view.points[k].clone().add(h));
      out += `<path d="M${xy(a)}L${xy(b)}" class="sp-arm"/><circle cx="${(b.x - rect.left).toFixed(1)}" cy="${(b.y - rect.top).toFixed(1)}" r="7" class="sp-knob"/>`;
    });
  }
  view.points.forEach((p, i) => {
    const q = px(p);
    if (!q.ok) return;
    const cls = 'sp-point' + (i === k ? ' on' : '') + (i === 0 && !view.closed ? ' first' : '');
    out += `<rect x="${(q.x - rect.left - 6).toFixed(1)}" y="${(q.y - rect.top - 6).toFixed(1)}" width="12" height="12" class="${cls}"/>`;
  });
  out += smartSvg.over;
  return `<svg x="${rect.left - wrapRect.left}" y="${rect.top - wrapRect.top}" width="${rect.width}" height="${rect.height}">${out}</svg>`;
}

// Guias magenta, cuadrito de 90, circulo al pegarse y cartel con angulo y largo
function splineSmartSvg(rect, view, xy) {
  const px = w => view.toPx(view.entry ? view.entry.mesh.worldToLocal(w.clone()) : w);
  const rel = q => ({ x: q.x - rect.left, y: q.y - rect.top });
  const sm = splineSmart;
  let under = '', over = '';
  sm.lines.forEach(([a, b, extra]) => {
    const s = [px(a), px(b)];
    const dx = s[1].x - s[0].x, dy = s[1].y - s[0].y, len = Math.hypot(dx, dy) || 1;
    const ux = dx / len * 30 * extra, uy = dy / len * 30 * extra;
    under += `<path d="M${xy({ x: s[0].x - ux, y: s[0].y - uy })}L${xy({ x: s[1].x + ux, y: s[1].y + uy })}" class="sp-snap"/>`;
  });
  if (sm.square) {
    const { at, d1, d2 } = sm.square;
    const o = px(at);
    const side = d => {
      const q = px(at.clone().add(d)), l = Math.hypot(q.x - o.x, q.y - o.y) || 1;
      return { x: (q.x - o.x) / l * 16, y: (q.y - o.y) / l * 16 };
    };
    const a = side(d1), b = side(d2);
    under += `<path d="M${xy({ x: o.x + a.x, y: o.y + a.y })}L${xy({ x: o.x + a.x + b.x, y: o.y + a.y + b.y })}L${xy({ x: o.x + b.x, y: o.y + b.y })}" class="sp-right"/>`;
  }
  if (sm.ring) {
    const q = rel(px(sm.ring));
    over += `<circle cx="${q.x.toFixed(1)}" cy="${q.y.toFixed(1)}" r="12" class="sp-ring"/>`;
  }
  if (sm.text) {
    const q = rel(px(sm.at));
    const x = Math.max(4, Math.min(q.x + 18, rect.width - sm.text.length * 7.5 - 4));
    const y = q.y - 20 > 16 ? q.y - 20 : q.y + 32;
    over += `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" class="sp-label">${sm.text}</text>`;
  }
  return { under, over };
}

// Cada cuadro
function tickSplineOverlay() {
  let html = '';
  document.body.classList.toggle('curvas', toolMode === 'spline'); // sin carteles encima de los puntos
  if (toolMode === 'spline') {
    const wrapRect = wrap.getBoundingClientRect();
    const rects = fourViewMode
      ? ['tl', 'tr', 'bl', 'br'].map(q => quadrantRectDOM(q))
      : [renderer.domElement.getBoundingClientRect()];
    rects.forEach(r => { if (r.width > 1 && r.height > 1) html += splineOverlayView(r, wrapRect); });
  }
  if (html !== splineSvgHtml) { splineSvgHtml = html; splineSvg.innerHTML = html; }
}

// =====================================================================
// GENERADOR: REVOLUCION / LATHE -- convierte la curva en un solido
// girandola 360 grados, igual que "Lathe NURBS" en Cinema4D o el
// modificador "Screw"/spin en Blender: sirve para copas, floreros,
// cuencos, botellas -- cualquier figura que sea igual mirada desde
// cualquier lado alrededor de un eje vertical.
// La distancia de cada punto al eje Y (hypot(x,z), sin importar si la
// curva se dibujo en la vista Frente o Izquierda) se usa como radio, y su
// altura (y) como la altura del perfil -- se ordenan de abajo hacia
// arriba, que es como three.js espera el perfil de un LatheGeometry.
// =====================================================================
// Reporte de Andres con una captura de Cinema4D: un perfil en zigzag (sube
// y baja MAS de una vez, como una corona/engranaje visto de costado) salia
// como anillos chatos apilados uno arriba del otro, no como una superficie
// continua zigzagueante -- muy distinto de lo que hace Cinema4D con el
// mismo perfil.
//
// Causa: esta funcion ORDENABA los puntos por altura (`sort by y`) antes
// de armar el perfil -- eso da por sentado que la Curva siempre se dibuja
// de abajo hacia arriba (o de arriba hacia abajo) SIN volver nunca para
// atras, que es el caso mas comun (el pie y el cuello de un florero, por
// ejemplo) pero no el unico: un perfil real de Revolucion es un CAMINO
// (como en Cinema4D), no una funcion de altura, y puede zigzaguear subiendo
// y bajando cuantas veces haga falta (una corona, un tornillo, un perfil
// con varias muescas). Reordenar por altura destruye ese camino: dos
// puntos que deberian conectarse consecutivos (por ejemplo, "baja y
// despues sube") pueden terminar lejos uno del otro en el arreglo
// reordenado, y lo que se arma en cambio son anillos chatos aislados en
// cada altura -- exactamente el "queda apilado en capas" de la captura.
// `THREE.LatheGeometry` en si NO pide que los puntos vengan ordenados por
// altura -- solo conecta el arreglo en el ORDEN que se le da, sea cual sea
// (ver su propia documentacion: solo pide radio > 0), asi que alcanza con
// dejar de ordenar y usar el camino tal cual se dibujo.
function latheProfileFromPoints(points) {
  const profile = points.map(p => new THREE.Vector2(Math.max(0.01, Math.hypot(p.x, p.z)), p.y));
  // Lo unico que sigue haciendo falta separar es un tramo que cae EXACTO a
  // la misma altura que el punto anterior (un escalon recto de verdad,
  // como en la arandela con hendidura) -- ahi si, LatheGeometry no arma
  // bien un radio "saltando" sin ningun cambio de altura entre dos puntos
  // consecutivos. Se separa por una fraccion de mm en la misma direccion
  // en la que ya venia yendo el perfil (hacia arriba si el anterior tambien
  // subia o es el primer punto, hacia abajo si el anterior bajaba), para
  // no forzar el perfil entero a subir de mas cuando en realidad venia
  // bajando (el bug de la version anterior de esta funcion).
  for (let i = 1; i < profile.length; i++) {
    if (profile[i].y === profile[i - 1].y) {
      const goingDown = i >= 2 && profile[i - 1].y < profile[i - 2].y;
      profile[i].y += goingDown ? -0.01 : 0.01;
    }
  }
  // Reporte de Andres (capturas con Cinema4D/Blender de referencia): con un
  // perfil zigzagueante mas elaborado ("tipo casco"), la Revolucion salia
  // con un hueco/media luna oscura bien visible -- "queda abierto?". La
  // malla en si NO tenia ningun agujero real (se verifico contando bordes
  // libres: 0 en todos los casos), asi que el hueco no era un agujero de
  // verdad sino caras que quedaban del lado de ADENTRO -- invisibles contra
  // la luz porque el material usa material.side = FrontSide (una sola
  // cara).
  //
  // La causa real: `THREE.LatheGeometry` arma la normal (tanto la analitica
  // propia como la que se recalcula despues con computeVertexNormals) de
  // forma tal que SOLO da "hacia afuera" cuando el camino se recorre en una
  // direccion global fija (de abajo hacia arriba) -- si el camino se
  // recorre en la direccion contraria (de arriba hacia abajo, por ejemplo
  // si Andres dibujo el casco empezando por la punta de arriba y bajando
  // hasta el borde, como es natural para esa forma), TODA la superficie
  // lateral sale con la normal invertida, y con FrontSide se vuelve
  // invisible desde afuera en las zonas donde no hay otra cara "tapando"
  // por detras -- eso es exactamente la media luna oscura reportada, no un
  // agujero real. Se confirmo armando el mismo perfil y comparando el signo
  // de la normal contra la direccion radial (hacia afuera del eje): con el
  // camino dibujado "de arriba hacia abajo" salia invertido en 297 de 330
  // vertices del lateral; invirtiendo nada mas el ARREGLO completo (sin
  // tocar el zigzag interno, que ya viene bien separado arriba) los 330
  // salen con la normal apuntando bien hacia afuera.
  //
  // La solucion: normalizar la DIRECCION GLOBAL del camino a "de abajo
  // hacia arriba" (el mismo sentido que siempre asumio el codigo viejo al
  // ordenar por altura, pero ahora sin tocar el ORDEN/zigzag interno de los
  // puntos -- solo se decide si hace falta leer el arreglo entero al
  // reves). Se compara el promedio de altura de la primera mitad del
  // camino contra la segunda mitad (mas robusto que comparar solo el
  // primer y ultimo punto, por si esos 2 puntos puntuales quedan a la
  // misma altura por casualidad) -- si la segunda mitad promedia MAS BAJO
  // que la primera, el camino se dibujo "al reves" y se invierte el
  // arreglo completo antes de devolverlo. Cinema4D y Blender no tienen este
  // problema porque sus herramientas de Lathe/Spin recalculan la normal de
  // cada cara a partir de la geometria real (independiente de en que
  // direccion se dibujo el perfil) -- por eso con la MISMA curva ahi salia
  // bien y en la nuestra no.
  if (profile.length > 1) {
    const half = Math.floor(profile.length / 2);
    let sumFirst = 0, sumLast = 0;
    for (let i = 0; i < half; i++) sumFirst += profile[i].y;
    for (let i = profile.length - half; i < profile.length; i++) sumLast += profile[i].y;
    if ((sumLast / half) < (sumFirst / half)) profile.reverse();
  }
  return profile;
}

// Junta varias BufferGeometry INDEXADAS en una sola (posiciones, normales,
// UV e indices, todo desplazado correctamente) -- version chica hecha a
// mano en vez de importar el modulo entero de BufferGeometryUtils, ya que
// solo hace falta para este caso puntual (pegarle las tapas al Lathe).
function mergeIndexedGeometries(geometries) {
  const positions = [], normals = [], uvs = [], indices = [];
  let vertexOffset = 0;
  for (const g of geometries) {
    const posAttr = g.getAttribute('position');
    const normAttr = g.getAttribute('normal');
    const uvAttr = g.getAttribute('uv');
    for (let i = 0; i < posAttr.count; i++) {
      positions.push(posAttr.getX(i), posAttr.getY(i), posAttr.getZ(i));
      if (normAttr) normals.push(normAttr.getX(i), normAttr.getY(i), normAttr.getZ(i));
      if (uvAttr) uvs.push(uvAttr.getX(i), uvAttr.getY(i));
    }
    const idx = g.getIndex();
    if (idx) {
      for (let i = 0; i < idx.count; i++) indices.push(idx.getX(i) + vertexOffset);
    } else {
      for (let i = 0; i < posAttr.count; i++) indices.push(i + vertexOffset);
    }
    vertexOffset += posAttr.count;
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  if (normals.length === positions.length) merged.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  if (uvs.length === (positions.length / 3) * 2) merged.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  merged.setIndex(indices);
  return merged;
}

// Disco chato que tapa una punta del Lathe (arriba o abajo) -- un abanico
// de triangulos desde el centro (0, y, 0) hasta el circulo de radio "radius"
// a esa altura, con la misma cantidad de divisiones ("segs") que el
// costado para que se vea prolijo. "facingUp" decide para que lado mira
// (arriba=+Y, abajo=-Y) -- afecta tanto la normal como el orden de los
// vertices de cada triangulo (si el orden no coincide con la normal, esa
// cara queda invisible de ese lado con material.side=FrontSide).
function buildLatheCapGeometry(radius, y, segs, facingUp) {
  const positions = [0, y, 0];
  const normals = [0, facingUp ? 1 : -1, 0];
  const uvs = [0.5, 0.5];
  for (let i = 0; i <= segs; i++) {
    const theta = (i / segs) * Math.PI * 2;
    const x = Math.cos(theta) * radius, z = Math.sin(theta) * radius;
    positions.push(x, y, z);
    normals.push(0, facingUp ? 1 : -1, 0);
    uvs.push(0.5 + Math.cos(theta) * 0.5, 0.5 + Math.sin(theta) * 0.5);
  }
  const indices = [];
  for (let i = 1; i <= segs; i++) {
    const center = 0, a = i, b = i + 1;
    if (facingUp) indices.push(center, b, a); else indices.push(center, a, b);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

function applyLathe(entry, segments) {
  // Acepta tanto una curva sin convertir todavia ('spline', la primera vez
  // que se aplica el generador) como una ya convertida ('lathe', cuando
  // el slider de "Segmentos" en Atributos la vuelve a generar en vivo con
  // otro valor) -- ambas conservan splinePoints para poder rehacerla.
  if (!entry || (entry.kind !== 'spline' && entry.kind !== 'lathe') || !entry.splinePoints || entry.splinePoints.length < 2) return;
  // El "radio" de cada punto del perfil tiene que medirse desde el EJE DE
  // VERDAD (la linea guia vertical, siempre fija en X=0/Z=0 del mundo,
  // vista mientras se dibuja) -- no desde donde cayo el PRIMER toque al
  // dibujar la curva, que es el origen que usa entry.splinePoints (estan
  // en espacio LOCAL, relativos a entry.mesh.position). Si el primer punto
  // no fue puesto exactamente sobre el eje -- por ejemplo una arandela
  // donde NINGUNA punta del perfil toca el eje, el caso que reporto Andres
  // comparando con Cinema4D -- el radio quedaba mal calculado (la distancia
  // al PRIMER PUNTO, no al eje), y la Revolucion salia colapsada/aplastada
  // ("sin cuerpo, queda plano plano"). Se recentra una sola vez, la PRIMERA
  // vez que se convierte (todavia 'spline'): se mueve el pivote del objeto
  // al eje de verdad y se le suma esa misma distancia a cada punto
  // guardado, asi la posicion ABSOLUTA de cada punto en el mundo no cambia
  // nada (el perfil dibujado se ve identico) pero sus coordenadas LOCALES
  // ahora si representan la distancia real al eje. No se repite en
  // llamados posteriores (ya convertido a 'lathe') para no desarmar el
  // perfil cada vez que se toca el slider de Segmentos, ni si despues se
  // mueve el solido ya terminado a otro lugar de la escena (eso es aparte,
  // y esta bien que solo traslade la figura ya armada).
  if (entry.kind === 'spline' && (entry.mesh.position.x !== 0 || entry.mesh.position.z !== 0)) {
    const offX = entry.mesh.position.x, offZ = entry.mesh.position.z;
    entry.splinePoints.forEach(p => { p.x += offX; p.z += offZ; });
    entry.mesh.position.x = 0;
    entry.mesh.position.z = 0;
  }
  // Un perfil dibujado acostado en el piso (vista 3D) se para solo: lo que
  // estaba mas al fondo queda arriba. Acostado, el torno solo daria un disco.
  if (entry.kind === 'spline') {
    const ys = entry.splinePoints.map(p => p.y);
    if (Math.max(...ys) - Math.min(...ys) < 0.5) {
      const zMax = Math.max(...entry.splinePoints.map(p => p.z));
      entry.splinePoints.forEach(p => { p.y += zMax - p.z; p.z = 0; });
      if (hasHandles(entry)) entry.splineHandles.forEach(h => [h.i, h.o].forEach(v => { v.y = -v.z; v.z = 0; }));
    }
  }
  ensureSolidMeshForGenerator(entry);
  const segs = segments != null ? segments : (entry.latheSegments || 32);
  const profile = latheProfileFromPoints(hasHandles(entry)
    ? SplinePath.sample(entry.splinePoints, entry.splineHandles, !!entry.closed, 16)
        .filter((p, i, all) => !i || p.distanceTo(all[i - 1]) > 0.01)
    : entry.splinePoints);
  const sideGeo = new THREE.LatheGeometry(profile, segs);
  sideGeo.computeVertexNormals();
  // "Tapas" (prendido por defecto, igual que Cinema4D): si el perfil no
  // toca el eje de Revolucion (radio > 0) en la punta de abajo y/o de
  // arriba, esa punta queda como un circulo ABIERTO -- un aro hueco por
  // dentro en vez de un solido de verdad. Reportado por Andres comparando
  // con una captura de Cinema4D del mismo proyecto ("segun mis calculos
  // como esta el spline no deberia crearse como una tapa? si es 360?").
  // Si el radio en esa punta ya es ~0 (el perfil vuelve solo al eje, como
  // el pie de una copa), no hace falta tapa -- ya cierra solo, sin agujero.
  const LATHE_CAP_EPS = 0.05;
  const capsOn = (entry.latheCaps !== false);
  const parts = [sideGeo];
  if (capsOn) {
    const bottom = profile[0], top = profile[profile.length - 1];
    if (bottom.x > LATHE_CAP_EPS) parts.push(buildLatheCapGeometry(bottom.x, bottom.y, segs, false));
    if (top.x > LATHE_CAP_EPS) parts.push(buildLatheCapGeometry(top.x, top.y, segs, true));
  }
  const geo = parts.length > 1 ? mergeIndexedGeometries(parts) : sideGeo;
  entry.mesh.geometry.dispose();
  entry.mesh.geometry = geo;
  entry.mesh.material.side = THREE.FrontSide;
  entry.kind = 'lathe';
  entry.latheSegments = segs;
  renderLayerList();
  updateHandles(entry.id);
}
if (latheApplyBtn) latheApplyBtn.addEventListener('click', () => {
  if (selectedId == null) return;
  const entry = sceneObjects.get(selectedId);
  applyLathe(entry, entry ? entry.latheSegments : undefined);
  selectObject(selectedId); // refresca Atributos: ahora es 'lathe', no 'spline'
  pushHistory();
});

// =====================================================================
// GENERADOR: TUBO / SWEEP -- convierte la curva en un tubo solido con
// grosor ajustable en la raiz y en la punta, igual que el modificador
// "Sweep" de Cinema4D o "Extrude along curve" en Blender: sirve para
// mangos, asas, cuernos, colas, marcos, aros -- cualquier figura larga
// que siga una linea curva. Reusa el mismo builder que ya usa Pelo
// (buildTaperedTubeGeometry), solo que sobre los puntos EDITABLES del
// Spline en vez de un trazo fijo -- por eso, a diferencia del Pelo, sus
// tres parametros quedan siempre editables en vivo desde Atributos.
// =====================================================================
function applyTube(entry, rootRadius, tipRadius, radialSegments) {
  // Igual que applyLathe: acepta una curva sin convertir ('spline', la
  // primera vez que se aplica el generador) o una ya convertida ('tube',
  // cuando los deslizadores de Atributos la regeneran en vivo con otro
  // grosor/segmentos) -- ambas conservan splinePoints para poder rehacerla.
  if (!entry || (entry.kind !== 'spline' && entry.kind !== 'tube') || !entry.splinePoints || entry.splinePoints.length < 2) return;
  ensureSolidMeshForGenerator(entry);
  const root = rootRadius != null ? rootRadius : (entry.tubeRootRadius != null ? entry.tubeRootRadius : TUBE_DEFAULT_ROOT_RADIUS);
  const tip = tipRadius != null ? tipRadius : (entry.tubeTipRadius != null ? entry.tubeTipRadius : TUBE_DEFAULT_TIP_RADIUS);
  const segs = radialSegments != null ? radialSegments : (entry.tubeRadialSegments || TUBE_DEFAULT_RADIAL_SEGMENTS);
  const geo = buildTaperedTubeGeometry(entry.splinePoints, root, tip, segs, hasHandles(entry) ? splineCurveOf(entry) : null);
  entry.mesh.geometry.dispose();
  entry.mesh.geometry = geo;
  entry.kind = 'tube';
  entry.tubeRootRadius = root;
  entry.tubeTipRadius = tip;
  entry.tubeRadialSegments = segs;
  renderLayerList();
  updateHandles(entry.id);
}
const tubeApplyBtn = document.getElementById('tubeApplyBtn');
if (tubeApplyBtn) tubeApplyBtn.addEventListener('click', () => {
  if (selectedId == null) return;
  const entry = sceneObjects.get(selectedId);
  applyTube(entry, TUBE_DEFAULT_ROOT_RADIUS, TUBE_DEFAULT_TIP_RADIUS, TUBE_DEFAULT_RADIAL_SEGMENTS);
  selectObject(selectedId); // refresca Atributos: ahora es 'tube', no 'spline'
  pushHistory();
});

// =====================================================================
// GENERADOR: EXTRUSION -- toma una curva CERRADA (dibujada plana, en
// cualquiera de las 3 vistas ortogonales: Frente, Izquierda o Arriba) y le
// da volumen empujandola derecho hacia adelante, igual que el modificador
// "Extrude" de Cinema4D/Blender: sirve para letras, logos, llaveros,
// estrellas, cualquier forma plana recortada con espesor.
// Como la curva puede haberse dibujado en cualquiera de las 3 vistas, se
// detecta sola cual de los 3 ejes (x/y/z) quedo practicamente constante
// (la "profundidad" de esa vista) -- los otros dos ejes son la forma en 2D,
// y la extrusion avanza sobre el eje detectado. Mismo truco de
// "no importa la vista" que ya usa latheProfileFromPoints.
// =====================================================================
function extrudeProfileFromPoints(anchors, sharp, handles) {
  // Con tiradores el contorno es la curva de pluma; sin ellos, la de siempre
  const points = handles ? SplinePath.sample(anchors, handles, true, 24) : anchors;
  const xs = points.map(p => p.x), ys = points.map(p => p.y), zs = points.map(p => p.z);
  const rangeX = Math.max(...xs) - Math.min(...xs);
  const rangeY = Math.max(...ys) - Math.min(...ys);
  const rangeZ = Math.max(...zs) - Math.min(...zs);
  const avg = arr => arr.reduce((a, b) => a + b, 0) / arr.length;

  let axis, flatValue, shape2D;
  if (rangeX <= rangeY && rangeX <= rangeZ) {
    axis = 'x'; flatValue = avg(anchors.map(p => p.x));
    shape2D = points.map(p => new THREE.Vector2(-p.z, p.y)); // vista Izquierda
  } else if (rangeY <= rangeX && rangeY <= rangeZ) {
    axis = 'y'; flatValue = avg(anchors.map(p => p.y));
    shape2D = points.map(p => new THREE.Vector2(p.x, -p.z)); // vista Arriba
  } else {
    axis = 'z'; flatValue = avg(anchors.map(p => p.z));
    shape2D = points.map(p => new THREE.Vector2(p.x, p.y)); // vista Frente
  }

  if (handles) return { axis, flatValue, points2D: shape2D };

  // Recorre el contorno CERRADO con sampleCurveWithCorners: liso
  // (Catmull-Rom) salvo en los puntos marcados "esquina dura" via 'sharp',
  // que salen rectos -- antes SIEMPRE se suavizaba entero con Catmull-Rom,
  // por eso un perfil rectangular (para hacer, p.ej., un cubo) salia con
  // las esquinas redondeadas sin remedio (reportado: "si creo un cubo me
  // sale redondo").
  const vec3ForShape = shape2D.map(v => new THREE.Vector3(v.x, v.y, 0));
  const smoothCount = Math.max(3, Math.ceil(Math.max(24, shape2D.length * 8) / shape2D.length));
  const sampled = sampleCurveWithCorners(vec3ForShape, true, sharp, smoothCount);
  const points2D = sampled.map(v => new THREE.Vector2(v.x, v.y));
  return { axis, flatValue, points2D };
}

function applyExtrude(entry, depth, bevelEnabled, bevelSize) {
  // Igual que applyLathe/applyTube: acepta 'spline' (primera vez) o
  // 'extrude' (cuando los deslizadores de Atributos la regeneran en vivo).
  if (!entry || (entry.kind !== 'spline' && entry.kind !== 'extrude') || !entry.splinePoints || entry.splinePoints.length < (hasHandles(entry) ? 2 : 3)) return;
  ensureSolidMeshForGenerator(entry);
  const d = depth != null ? depth : (entry.extrudeDepth != null ? entry.extrudeDepth : EXTRUDE_DEFAULT_DEPTH);
  const bevel = bevelEnabled != null ? bevelEnabled : (entry.extrudeBevel != null ? entry.extrudeBevel : false);
  const bsize = bevelSize != null ? bevelSize : (entry.extrudeBevelSize != null ? entry.extrudeBevelSize : EXTRUDE_DEFAULT_BEVEL_SIZE);
  ensureSplineSharpArray(entry);
  const profile = extrudeProfileFromPoints(entry.splinePoints, entry.splineSharp, hasHandles(entry) ? entry.splineHandles : null);

  const shape = new THREE.Shape();
  profile.points2D.forEach((p, i) => { if (i === 0) shape.moveTo(p.x, p.y); else shape.lineTo(p.x, p.y); });
  const beveled = bevel && bsize > 0;
  const geo = beveled
    ? buildBevelSolid([{ outer: profile.points2D }], d, { type: entry.bevelType || 'round', size: bsize, seg: entry.bevelSeg || 3 })
    : new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false, curveSegments: 12 });
  // La extrusion sale siempre sobre el eje local Z (0..depth) -- se rota
  // para que ese eje coincida con el eje real detectado (x/y/z), y se
  // centra sobre el valor original de ese eje para que quede en el mismo
  // lugar donde se dibujo la curva, no pegada a un costado.
  if (profile.axis === 'x') { geo.rotateY(Math.PI / 2); geo.translate(profile.flatValue - d / 2, 0, 0); }
  else if (profile.axis === 'y') { geo.rotateX(-Math.PI / 2); geo.translate(0, profile.flatValue - d / 2, 0); }
  else { geo.translate(0, 0, profile.flatValue - d / 2); }
  if (!beveled) geo.computeVertexNormals();

  entry.mesh.geometry.dispose();
  entry.mesh.geometry = geo;
  entry.mesh.material.side = THREE.FrontSide;
  entry.kind = 'extrude';
  entry.closed = true;
  entry.extrudeDepth = d;
  entry.extrudeBevel = bevel;
  entry.extrudeBevelSize = bsize;
  renderLayerList();
  updateHandles(entry.id);
}
const extrudeApplyBtn = document.getElementById('extrudeApplyBtn');
if (extrudeApplyBtn) extrudeApplyBtn.addEventListener('click', () => {
  if (selectedId == null) return;
  const entry = sceneObjects.get(selectedId);
  if (entry && entry.splinePoints && entry.splinePoints.length < 3) {
    showToast('Hacen falta al menos 3 puntos para cerrar la forma y darle volumen con Extrusión.', 'error');
    return;
  }
  applyExtrude(entry, EXTRUDE_DEFAULT_DEPTH, false, EXTRUDE_DEFAULT_BEVEL_SIZE);
  selectObject(selectedId); // refresca Atributos: ahora es 'extrude', no 'spline'
  pushHistory();
});

// =====================================================================
// GENERADOR: MURO / MARCO -- perfil rectangular (ancho x alto) a lo largo
// de la curva. La geometria esta en vendor/WallSweep.js.
// =====================================================================
function applyWall(entry) {
  if (!entry || (entry.kind !== 'spline' && entry.kind !== 'wall') || !entry.splinePoints || entry.splinePoints.length < 2) return;
  if (entry.kind === 'spline') {
    // En el piso sale como muro (angosto y alto); de frente, como marco
    const floor = planeAxis(SplinePath.sample(entry.splinePoints, handlesOf(entry), !!entry.closed, 6)) === 'y';
    if (entry.wallWidth == null) entry.wallWidth = floor ? 20 : 40;
    if (entry.wallHeight == null) entry.wallHeight = floor ? 100 : 18;
    if (!entry.wallAlign) entry.wallAlign = 'center';
  }
  ensureSolidMeshForGenerator(entry);
  const geo = buildWallGeometry(entry.splinePoints, handlesOf(entry), !!entry.closed, entry.wallWidth, entry.wallHeight, entry.wallAlign);
  entry.mesh.geometry.dispose();
  entry.mesh.geometry = geo;
  entry.mesh.material.side = THREE.FrontSide;
  entry.kind = 'wall';
  renderLayerList();
  updateHandles(entry.id);
}

function wallSelectedSpline() {
  const entry = selectedId != null ? sceneObjects.get(selectedId) : null;
  if (!entry || entry.kind !== 'spline' || !entry.splinePoints || entry.splinePoints.length < 2) return;
  applyWall(entry);
  if (toolMode === 'spline') setMode(lastObjectTransformMode || 'translate');
  selectObject(entry.id);
  pushHistory();
}

// Las mismas medidas estan arriba y en Atributos
const wallInputs = [...document.querySelectorAll('[data-wall]')];
function syncWallInputs(e) {
  const unit = displayUnit === 'cm' ? 10 : 1;
  wallInputs.forEach(inp => {
    const key = inp.dataset.wall;
    const v = key === 'wallAlign' ? (e.wallAlign || 'center') : String(Math.round(e[key] / unit * 10) / 10);
    if (document.activeElement !== inp && inp.value !== v) inp.value = v;
  });
  document.querySelectorAll('.wall-unit').forEach(el => { el.textContent = displayUnit; });
}
function setWallValue(inp, commit) {
  const entry = selectedId != null ? sceneObjects.get(selectedId) : null;
  if (!entry || entry.kind !== 'wall' || isLocked(entry)) return;
  const key = inp.dataset.wall;
  const value = key === 'wallAlign' ? inp.value : parseFloat(inp.value) * (displayUnit === 'cm' ? 10 : 1);
  if (key !== 'wallAlign' && !(value > 0)) return;
  entry[key] = value;
  applyWall(entry);
  refreshDependentCloners(entry.id);
  if (commit) { selectObject(entry.id); pushHistory(); }
}
wallInputs.forEach(inp => {
  inp.addEventListener('scrub', () => setWallValue(inp, false));
  inp.addEventListener('change', () => setWallValue(inp, true));
});
document.getElementById('quickWallBtn').addEventListener('click', wallSelectedSpline);
document.getElementById('wallApplyBtn').addEventListener('click', wallSelectedSpline);
document.getElementById('splineWallBtn').addEventListener('click', () => {
  if (curveForGenerator(2)) wallSelectedSpline();
});

// =====================================================================
// REDONDEAR ESQUINAS de una tabla (cubo): se tocan las bolitas de las
// esquinas que se quieren curvas. El radio queda en mm aunque despues se
// cambie el tamaño, y el despiece sigue midiendo el rectangulo completo.
// =====================================================================
let cornerEntryId = null;
let cornerRadius = 50;
const shapeRow = document.getElementById('shapeRow');
const cornerStartBtn = document.getElementById('cornerStartBtn');
const quickExtrudeBtn = document.getElementById('quickExtrudeBtn');
const quickDepthLabel = document.getElementById('quickDepthLabel');
const quickDepthInput = document.getElementById('quickDepthInput');
const cornerRow = document.getElementById('cornerRow');
const cornerRadiusInput = document.getElementById('cornerRadiusInput');
const cornerRadiusNum = document.getElementById('cornerRadiusNum');
const cornerDots = document.getElementById('cornerDots');
const cornerDotEls = CORNER_SIGNS.map((_, i) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'corner-dot';
  b.title = 'Redondear esta esquina';
  b.addEventListener('click', () => toggleCorner(i));
  cornerDots.appendChild(b);
  return b;
});

// El boton sale en todo cubo o tabla; si no se puede, al tocarlo dice por que
function offersRounding(e) {
  return !!(e && e.kind === 'cube' && !e.rig);
}

const boxCache = new WeakMap(); // malla -> caja, para no medirla en cada cuadro
function boxInfo(geo) {
  const version = geo.attributes.position.version;
  let c = boxCache.get(geo);
  if (!c || c.version !== version) { c = { version, box: boxOf(geo) }; boxCache.set(geo, c); }
  return c.box;
}

function canRound(e) {
  if (!offersRounding(e) || isLocked(e)) return false;
  if (e.corners && e.corners.miter) return false;
  if (e.corners) { dropStaleCorners(e); if (e.corners) return true; }
  return !!boxInfo(e.mesh.geometry);
}

// Si otra herramienta cambio la malla (editar caras, esculpir, un corte),
// manda la forma nueva y las esquinas dejan de ser editables.
function dropStaleCorners(e) {
  if (!e.corners) return;
  if (e.kind === 'cube' && !e.rig && e.mesh.geometry === e._cornerGeo &&
      e._cornerGeo.attributes.position.version === e._cornerVer) return;
  if (e.kind === 'cube') e.sculpted = true; // para que su forma se guarde
  e.corners = null;
}

function worldScaleOf(e) {
  e.mesh.updateWorldMatrix(true, false);
  return new THREE.Vector3().setFromMatrixScale(e.mesh.matrixWorld);
}

function cornerKey(e, sc) {
  return [sc.x.toFixed(4), sc.y.toFixed(4), sc.z.toFixed(4), e.corners.axis, ...e.corners.r, JSON.stringify(e.corners.miter || null), JSON.stringify(e.corners.bevel || null)].join('|');
}

function applyCorners(e) {
  const sc = worldScaleOf(e);
  const geo = e.corners.miter
    ? buildMiterGeometry(sc, e.corners.miter, e.corners.box)
    : buildRoundedBoardGeometry(sc, e.corners.axis, e.corners.r, e.corners.box, e.corners.bevel);
  e.mesh.geometry.dispose();
  e.mesh.geometry = geo;
  e._cornerGeo = geo;
  e._cornerVer = geo.attributes.position.version;
  e._cornerKey = cornerKey(e, sc);
}

// Si se quitan todas, vuelve a ser el cubo de siempre
function setCorners(e, axis, r) {
  // La primera vez se recuerda como era la caja, para poder volver
  const base = e.corners || {
    box: boxInfo(e.mesh.geometry),
    flat: e.sculpted ? serializeGeometry(e.mesh.geometry) : null
  };
  if (r.some(v => v > 0) || base.bevel) {
    e.corners = { axis, r, box: base.box, flat: base.flat, bevel: base.bevel || null };
    applyCorners(e);
  } else if (e.corners) {
    e.corners = null;
    e.mesh.geometry.dispose();
    e.mesh.geometry = base.flat ? geometryFromSerialized(base.flat) : geometryFor('cube', e.primParams);
  }
  refreshDependentCloners(e.id);
  updateCornerUI();
}

function thinnestAxis(e) {
  const s = worldScaleOf(e);
  const b = cornerBox(e);
  const size = { x: Math.abs(s.x) * (b[3] - b[0]), y: Math.abs(s.y) * (b[4] - b[1]), z: Math.abs(s.z) * (b[5] - b[2]) };
  return ['z', 'x', 'y'].reduce((best, a) => (size[a] < size[best] - 1e-6 ? a : best), 'z');
}

function cornerBox(e) {
  return e.corners ? e.corners.box : (boxInfo(e.mesh.geometry) || UNIT_BOX);
}

// Medidas (mm) de la cara que se esta redondeando
function faceHalves(e, axis) {
  const box = cornerBox(e);
  const s = worldScaleOf(e);
  const sc = [Math.abs(s.x), Math.abs(s.y), Math.abs(s.z)];
  const [iu, iv] = FACE_AXES[axis];
  return [(box[iu + 3] - box[iu]) / 2 * sc[iu], (box[iv + 3] - box[iv]) / 2 * sc[iv]];
}

let cornerAxis = 'z';

function startCornerMode() {
  const e = sceneObjects.get(selectedId);
  if (!offersRounding(e)) return;
  if (!canRound(e)) {
    showToast(isLocked(e)
      ? 'La pieza está bloqueada: desbloqueala con el candado.'
      : e.corners && e.corners.miter ? 'Esta tabla tiene las puntas cortadas en ángulo: quita el corte primero.'
      : 'Esta pieza ya no es una caja de caras planas, por eso no tiene esquinas para redondear.', 'info');
    return;
  }
  cornerEntryId = e.id;
  cornerAxis = e.corners ? e.corners.axis : thinnestAxis(e);
  const [hu, hv] = faceHalves(e, cornerAxis);
  const used = e.corners ? Math.max(...e.corners.r) : 0;
  cornerRadius = used || Math.max(1, Math.round(Math.min(50, Math.min(hu, hv) / 2)));
  document.body.classList.add('corner-mode');
  transform.detach();
  handleGroup.visible = false;
  updateCornerUI();
}

function exitCornerMode() {
  if (cornerEntryId == null) return;
  cornerEntryId = null;
  document.body.classList.remove('corner-mode');
  const e = selectedId != null ? sceneObjects.get(selectedId) : null;
  if (e) { syncTransformGizmo(e); updateHandles(selectedId); }
}

function toggleCorner(i) {
  const e = sceneObjects.get(cornerEntryId);
  if (!e) return;
  const r = e.corners ? e.corners.r.slice() : [0, 0, 0, 0];
  r[i] = r[i] > 0 ? 0 : cornerRadius;
  setCorners(e, cornerAxis, r);
  pushHistory();
}

function setCornerRadius(mm) {
  const e = sceneObjects.get(cornerEntryId);
  if (!e || !Number.isFinite(mm) || mm <= 0) return;
  cornerRadius = mm;
  if (e.corners) setCorners(e, cornerAxis, e.corners.r.map(v => (v > 0 ? mm : 0)));
  else updateCornerUI();
}

function updateCornerUI() {
  const e = sceneObjects.get(cornerEntryId);
  if (!e) return;
  const unit = displayUnit === 'cm' ? 10 : 1;
  const [hu, hv] = faceHalves(e, cornerAxis);
  cornerRadiusInput.max = String(Math.max(2, Math.floor(Math.min(2 * hu, 2 * hv))));
  cornerRadiusInput.value = String(cornerRadius);
  if (document.activeElement !== cornerRadiusNum) cornerRadiusNum.value = String(Math.round(cornerRadius / unit * 10) / 10);
  document.getElementById('cornerUnit').textContent = displayUnit;
  const fitted = fitRadii(e.corners ? e.corners.r : [0, 0, 0, 0], hu, hv);
  cornerDotEls.forEach((b, i) => {
    b.classList.toggle('on', fitted[i] > 0);
    b.setAttribute('aria-pressed', fitted[i] > 0 ? 'true' : 'false');
  });
}

// Las bolitas son botones HTML: miden siempre lo mismo y son faciles de tocar
function layoutCornerDots(e) {
  const cam = fourViewMode ? GRID_CAMS[activeQuadrant] : activeCamera;
  const view = wrap.getBoundingClientRect();
  const rect = fourViewMode ? quadrantRectDOM(activeQuadrant) : view;
  const [iu, iv, iw] = FACE_AXES[cornerAxis];
  e.mesh.updateWorldMatrix(true, false);
  cam.updateMatrixWorld();
  // La cara que mira hacia la camara
  const box = cornerBox(e);
  const localCam = e.mesh.worldToLocal(cam.getWorldPosition(new THREE.Vector3()));
  const mid = (k) => (box[k] + box[k + 3]) / 2;
  const center = new THREE.Vector3(mid(0), mid(1), mid(2));
  center.setComponent(iw, box[localCam.getComponent(iw) >= mid(iw) ? iw + 3 : iw]);
  const toScreen = (p) => {
    const v = p.clone().applyMatrix4(e.mesh.matrixWorld).project(cam);
    return { x: rect.left - view.left + (v.x + 1) / 2 * rect.width, y: rect.top - view.top + (1 - v.y) / 2 * rect.height, z: v.z };
  };
  const c = toScreen(center);
  CORNER_SIGNS.forEach(([su, sv], i) => {
    const p = center.clone().setComponent(iu, box[su > 0 ? iu + 3 : iu]).setComponent(iv, box[sv > 0 ? iv + 3 : iv]);
    const q = toScreen(p);
    // Un poco hacia afuera de la esquina, para no tapar la curva
    const dx = q.x - c.x, dy = q.y - c.y, len = Math.hypot(dx, dy) || 1;
    const b = cornerDotEls[i];
    b.style.display = q.z < 1 ? '' : 'none';
    b.style.transform = `translate(${(q.x + dx / len * 16).toFixed(1)}px, ${(q.y + dy / len * 16).toFixed(1)}px) translate(-50%, -50%)`;
  });
}

function quickShapeEntry() {
  return selectedId != null && multiSelectedIds.size < 2 ? sceneObjects.get(selectedId) : null;
}

// =====================================================================
// UNIR A 45°: dos tablas que se juntan en la esquina de un marco. Se elige
// una, se toca el boton y despues la otra (o se eligen las dos antes). Las
// puntas quedan cortadas y calzadas; el largo es hasta la punta.
// =====================================================================
let miterFirstId = null; // esperando que se toque la segunda tabla
const miterBtn = document.getElementById('miterBtn');
const miterOffBtn = document.getElementById('miterOffBtn');

const isBoardCandidate = (e) => !!(e && e.kind === 'cube' && !e.rig);

function miterProblem(e) {
  if (!isBoardCandidate(e)) return 'La unión a 45° es para dos tablas (cubos).';
  if (isLocked(e)) return 'La pieza está bloqueada: desbloqueala con el candado.';
  dropStaleCorners(e);
  if (e.corners && e.corners.r.some(v => v > 0)) return 'Esa tabla tiene esquinas redondeadas: quítalas primero (Redondear esquinas › Ninguna).';
  if (!e.corners && !boxInfo(e.mesh.geometry)) return 'Esa pieza ya no es una tabla de caras derechas.';
  return '';
}

function miterInput(e) {
  e.mesh.updateWorldMatrix(true, false);
  return { matrix: e.mesh.matrixWorld.clone(), box: cornerBox(e) };
}

// Alarga o recorta la tabla (la otra punta no se mueve) y le pone el corte
function applyMiterEnd(e, m) {
  const old = e.corners && e.corners.miter;
  const flat = e.corners ? e.corners.flat : (e.sculpted ? serializeGeometry(e.mesh.geometry) : null);
  const box = cornerBox(e).slice();
  const same = old && old.len === m.len && old.wid === m.wid;
  const ends = same ? old.ends.slice() : [null, null];
  ends[m.end] = m.cut;

  e.mesh.updateWorldMatrix(true, false);
  const mid = new THREE.Vector3((box[0] + box[3]) / 2, (box[1] + box[4]) / 2, (box[2] + box[5]) / 2);
  const center = mid.clone().applyMatrix4(e.mesh.matrixWorld).add(m.shift);
  const length = (box[m.len + 3] - box[m.len]) * Math.abs(worldScaleOf(e).getComponent(m.len));
  e.mesh.scale.setComponent(m.len, e.mesh.scale.getComponent(m.len) * m.length / length);
  e.mesh.updateWorldMatrix(true, false);
  const delta = center.clone();
  const now = mid.clone().applyMatrix4(e.mesh.matrixWorld);
  const parent = e.mesh.parent;
  if (parent) { parent.updateWorldMatrix(true, false); parent.worldToLocal(delta); parent.worldToLocal(now); }
  e.mesh.position.add(delta.sub(now));

  e.corners = { axis: e.corners ? e.corners.axis : 'z', r: [0, 0, 0, 0], box, flat, miter: { len: m.len, wid: m.wid, ends } };
  applyCorners(e);
  refreshDependentCloners(e.id);
}

function joinMiter(idA, idB) {
  const a = sceneObjects.get(idA), b = sceneObjects.get(idB);
  if (!a || !b || a === b) return false;
  // Una copia de Simetria/Clonador sigue a su original: solo sirve de guia
  const copyA = generatorOfCopy(idA) != null, copyB = generatorOfCopy(idB) != null;
  const problem = (copyA ? '' : miterProblem(a)) || (copyB ? '' : miterProblem(b));
  if (problem) { showToast(problem, 'info'); return false; }
  if ((!copyA || !copyB) && (boxInfo(a.mesh.geometry) || a.corners) && (boxInfo(b.mesh.geometry) || b.corners)) {
    const res = computeMiter(miterInput(a), miterInput(b));
    if (res.error) { showToast(res.error, 'info'); return false; }
    if (!copyA) applyMiterEnd(a, res.a);
    if (!copyB) applyMiterEnd(b, res.b);
  } else {
    showToast('Toca una de las tablas originales, no dos copias.', 'info');
    return false;
  }
  const angle = Math.round(miterAngle(a.corners && a.corners.miter ? a.corners.miter.ends.find(Boolean) : b.corners.miter.ends.find(Boolean)));
  showToast('Esquina unida (' + angle + '°). El despiece usa el largo hasta la punta.', 'success');
  return true;
}

function cancelMiter() { miterFirstId = null; }

// Devuelve true si el toque era para elegir la segunda tabla
function miterTap(ownerId) {
  if (miterFirstId == null) return false;
  const first = miterFirstId;
  if (ownerId == null || ownerId === first) return true; // tocar el fondo no cancela
  cancelMiter();
  if (joinMiter(first, ownerId)) {
    selectObject(first);
    pushHistory();
  }
  return true;
}

miterBtn.addEventListener('click', () => {
  if (miterFirstId != null) { cancelMiter(); return; }
  const ids = selectionIds();
  if (ids.length === 2) {
    if (joinMiter(ids[0], ids[1])) { updateTransformInputs(); updateHandles(selectedId); if (selectedId != null) syncTransformGizmo(sceneObjects.get(selectedId)); pushHistory(); }
    return;
  }
  const e = sceneObjects.get(selectedId);
  const problem = miterProblem(e);
  if (problem) { showToast(problem, 'info'); return; }
  miterFirstId = selectedId;
  showToast('Ahora toca la otra tabla de la esquina.', 'info');
});

miterOffBtn.addEventListener('click', () => {
  const e = sceneObjects.get(selectedId);
  if (!e || !e.corners || !e.corners.miter || isLocked(e)) return;
  setCorners(e, e.corners.axis, [0, 0, 0, 0]);
  pushHistory();
});
window.addEventListener('keydown', (e) => { if (e.key === 'Escape') cancelMiter(); });

function tickMiter(objectMode) {
  const ids = selectionIds();
  if (miterFirstId != null && (!objectMode || selectedId !== miterFirstId)) cancelMiter();
  const one = ids.length === 1 ? sceneObjects.get(ids[0]) : null;
  const pair = ids.length === 2 && ids.every(id => isBoardCandidate(sceneObjects.get(id)));
  const join = objectMode && cornerEntryId == null && (pair || (isBoardCandidate(one) && sceneObjects.size > 1));
  const off = objectMode && cornerEntryId == null && !!(one && one.corners && one.corners.miter);
  const label = miterFirstId != null ? '✕ Toca la otra tabla' : '◣ Unir a 45°';
  if (miterBtn.textContent !== label) miterBtn.textContent = label;
  const show = (el, on) => { const d = on ? 'flex' : 'none'; if (el.style.display !== d) el.style.display = d; };
  show(miterBtn, join);
  show(miterOffBtn, off);
  return join || off;
}

// Cada cuadro: mantiene el radio en mm y muestra los botones que corresponden
function tickShapes() {
  sceneObjects.forEach(e => {
    if (!e.corners) return;
    dropStaleCorners(e);
    if (e.corners && cornerKey(e, worldScaleOf(e)) !== e._cornerKey) applyCorners(e);
  });
  const objectMode = toolMode === 'translate' || toolMode === 'rotate' || toolMode === 'scale';
  if (cornerEntryId != null) {
    const e = sceneObjects.get(cornerEntryId);
    if (!objectMode || selectedId !== cornerEntryId || !canRound(e)) exitCornerMode();
    else {
      if (transform.object) transform.detach();
      handleGroup.visible = false;
      cornerAxis = e.corners ? e.corners.axis : cornerAxis;
      layoutCornerDots(e);
    }
  }
  const e = quickShapeEntry();
  const active = cornerEntryId != null;
  const round = !active && objectMode && offersRounding(e);
  const spline = !active && objectMode && !!e && e.kind === 'spline' && !isLocked(e) && !!e.splinePoints && e.splinePoints.length >= (hasHandles(e) ? 2 : 3);
  const extruded = !active && objectMode && !!e && e.kind === 'extrude' && !isLocked(e);
  const show = (el, on, how) => { const d = on ? how : 'none'; if (el.style.display !== d) el.style.display = d; };
  if (bevelEntryId != null && (!objectMode || selectedId !== bevelEntryId || !sceneObjects.has(bevelEntryId))) exitBevelMode();
  const beveling = bevelEntryId != null;
  const bevelable = !active && !beveling && objectMode && offersBevel(e);
  show(bevelRow, beveling, 'flex');
  show(bevelStartBtn, bevelable, 'flex');
  show(cornerRow, active, 'flex');
  cornerDots.classList.toggle('on', active);
  const corner4 = !active && objectMode && !!e && sceneObjects.size > 1 && (e.clonerMode != null ? e.clonerMode !== 'corners' : isSolidBooleanCandidate(e));
  const curve = !active && objectMode && !!e && !isLocked(e) && canEditSplinePoints(e);
  const flip = !active && objectMode && selectionIds().length > 0;
  const miter = !active && tickMiter(objectMode);
  const wall = !active && objectMode && !!e && e.kind === 'wall' && !isLocked(e);
  const wallable = !active && objectMode && !!e && e.kind === 'spline' && !isLocked(e) && !!e.splinePoints && e.splinePoints.length >= 2;
  show(shapeRow, !beveling && (round || spline || wallable || extruded || wall || corner4 || curve || flip || miter || bevelable), 'flex');
  show(document.getElementById('quickWallBtn'), wallable, 'flex');
  show(document.getElementById('quickWallGroup'), wall, 'flex');
  show(document.getElementById('quickOpeningGroup'), wall, 'flex');
  if (wall) syncWallInputs(e);
  show(document.getElementById('flipHBtn'), flip, 'flex');
  show(document.getElementById('flipVBtn'), flip, 'flex');
  show(document.getElementById('quickCurveBtn'), curve, 'flex');
  show(document.getElementById('quickCornerCloneBtn'), corner4, 'flex');
  show(cornerStartBtn, round, 'flex');
  show(quickExtrudeBtn, spline, 'flex');
  show(quickDepthLabel, extruded, 'flex');
  if (extruded && document.activeElement !== quickDepthInput) {
    const unit = displayUnit === 'cm' ? 10 : 1;
    const v = String(Math.round(e.extrudeDepth / unit * 10) / 10);
    if (quickDepthInput.value !== v) quickDepthInput.value = v;
    document.getElementById('quickDepthUnit').textContent = displayUnit;
  }
}

function extrudeSelectedSpline() {
  const entry = selectedId != null ? sceneObjects.get(selectedId) : null;
  if (!entry || entry.kind !== 'spline') return;
  if (!entry.splinePoints || entry.splinePoints.length < (hasHandles(entry) ? 2 : 3)) {
    showToast('Hacen falta al menos 3 puntos para cerrar la forma y darle volumen.', 'error');
    return;
  }
  applyExtrude(entry, EXTRUDE_DEFAULT_DEPTH, false, EXTRUDE_DEFAULT_BEVEL_SIZE);
  if (toolMode === 'spline') setMode(lastObjectTransformMode || 'translate');
  selectObject(entry.id);
  pushHistory();
}

cornerStartBtn.addEventListener('click', startCornerMode);
quickExtrudeBtn.addEventListener('click', extrudeSelectedSpline);
document.getElementById('quickCurveBtn').addEventListener('click', () => setMode('spline'));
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
// Vista en vivo al arrastrar o usar las flechitas (el 'change' final guarda)
quickDepthInput.addEventListener('scrub', () => {
  const entry = selectedId != null ? sceneObjects.get(selectedId) : null;
  const mm = parseFloat(quickDepthInput.value) * (displayUnit === 'cm' ? 10 : 1);
  if (!entry || entry.kind !== 'extrude' || !(mm > 0)) return;
  applyExtrude(entry, mm);
  refreshDependentCloners(entry.id);
  if (toolMode === 'edit' && entry.id === editEntryId) {
    editSelectedGroups = new Set();
    editPicked = new Set();
    editPointer = null;
    clearEditHover();
    if (transform.object === editGizmoAnchor) transform.detach();
    refreshEditOverlays();
  }
});
cornerRadiusNum.addEventListener('scrub', () => {
  setCornerRadius(parseFloat(cornerRadiusNum.value) * (displayUnit === 'cm' ? 10 : 1));
});
quickDepthInput.addEventListener('change', () => {
  const entry = selectedId != null ? sceneObjects.get(selectedId) : null;
  const mm = parseFloat(quickDepthInput.value) * (displayUnit === 'cm' ? 10 : 1);
  if (!entry || entry.kind !== 'extrude' || !(mm > 0)) return;
  applyExtrude(entry, mm);
  selectObject(entry.id);
  refreshDependentCloners(entry.id);
  pushHistory();
});
cornerRadiusInput.addEventListener('input', () => setCornerRadius(parseFloat(cornerRadiusInput.value)));
cornerRadiusInput.addEventListener('change', () => pushHistory());
cornerRadiusNum.addEventListener('change', () => {
  setCornerRadius(parseFloat(cornerRadiusNum.value) * (displayUnit === 'cm' ? 10 : 1));
  pushHistory();
});
document.getElementById('cornerAllBtn').addEventListener('click', () => {
  const e = sceneObjects.get(cornerEntryId);
  if (e) { setCorners(e, cornerAxis, [1, 1, 1, 1].map(() => cornerRadius)); pushHistory(); }
});
document.getElementById('cornerNoneBtn').addEventListener('click', () => {
  const e = sceneObjects.get(cornerEntryId);
  if (e && e.corners) { setCorners(e, cornerAxis, [0, 0, 0, 0]); pushHistory(); }
});
document.getElementById('cornerFaceBtn').addEventListener('click', () => {
  const e = sceneObjects.get(cornerEntryId);
  if (!e) return;
  cornerAxis = { x: 'y', y: 'z', z: 'x' }[cornerAxis];
  if (e.corners) { setCorners(e, cornerAxis, e.corners.r.slice()); pushHistory(); }
  else updateCornerUI();
});
document.getElementById('cornerDoneBtn').addEventListener('click', exitCornerMode);
// Elegir otra herramienta sale de las esquinas
document.querySelectorAll('.tbtn[data-mode]').forEach(b => b.addEventListener('click', exitCornerMode));
window.addEventListener('keydown', (e) => { if (e.key === 'Escape') exitCornerMode(); });

// =====================================================================
// BISEL: un solo boton para texto, extrusiones, tablas y figuras redondas.
// Queda siempre editable (tipo, tamaño y suavidad) y no cambia las medidas.
// =====================================================================
let bevelEntryId = null;
const bevelRow = document.getElementById('bevelRow');
const bevelStartBtn = document.getElementById('bevelStartBtn');
const bevelSizeInput = document.getElementById('bevelSizeInput');

const bevelSegInput = document.getElementById('bevelSegInput');

function offersBevel(e) {
  if (!e || e.rig) return false;
  return e.kind === 'text' || e.kind === 'extrude' || e.kind === 'cube' || ROUND_KINDS.includes(e.kind)
    || e.kind === 'boolean' || e.kind === 'subdiv' || e.kind === 'pyramid';
}

// Por que no se puede (o '' si se puede)
function bevelBlocked(e) {
  if (isLocked(e)) return 'La pieza está bloqueada: desbloqueala con el candado.';
  if (e.kind === 'boolean') return 'El Booleano no se bisela entero: biselá las piezas de adentro y el resultado se rehace solo.';
  if (e.kind === 'subdiv' || e.kind === 'pyramid') return 'Esta figura todavía no tiene bisel.';
  if (e.kind === 'cube' && e.corners && e.corners.miter) return 'Esta tabla tiene las puntas cortadas en ángulo: quita el corte primero.';
  if (e.kind === 'cube' && !canRound(e)) return 'Esta pieza ya no es una caja de caras planas (se editó o esculpió), por eso todavía no tiene bisel.';
  if (ROUND_KINDS.includes(e.kind) && (e.sculpted || (e.primParams && e.primParams.openEnded))) return 'Solo se biselan las figuras cerradas que no se esculpieron.';
  return '';
}

function getBevel(e) {
  if (e.kind === 'text') return { type: e.bevelType || 'round', size: e.textBevel ? e.textBevelSize : 0, seg: e.bevelSeg || 3 };
  if (e.kind === 'extrude') return { type: e.bevelType || 'round', size: e.extrudeBevel ? e.extrudeBevelSize : 0, seg: e.bevelSeg || 3 };
  if (e.kind === 'cube') return (e.corners && e.corners.bevel) || { type: 'round', size: 0, seg: 3 };
  const p = e.primParams || {};
  return { type: p.bevelType || 'round', size: p.bevelSize || 0, seg: p.bevelSeg || 3 };
}

// El bisel mas grande que tiene sentido para el tamaño de la pieza (mm)
function bevelMax(e) {
  let max;
  if (e.kind === 'text') max = Math.min((e.textDepth || 1) / 2, (e.textSize || 60) / 10);
  else if (e.kind === 'extrude') max = (e.extrudeDepth || 1) / 2;
  else {
    const s = worldScaleOf(e);
    if (!e.mesh.geometry.boundingBox) e.mesh.geometry.computeBoundingBox();
    const size = e.mesh.geometry.boundingBox.getSize(new THREE.Vector3()).multiply(new THREE.Vector3(Math.abs(s.x), Math.abs(s.y), Math.abs(s.z)));
    max = Math.min(size.x, size.y, size.z) / 2;
    if (e.kind === 'pipe') {
      const p = resolvePrimParams('pipe', e.primParams);
      max = Math.min(max, ((p.outerRadius - p.innerRadius) / 2) * Math.abs(s.x));
    }
  }
  return Math.max(0.2, Math.floor(max * 0.98 * 10) / 10);
}

function setBevel(e, bevel) {
  if (e.kind === 'text') {
    e.bevelType = bevel.type;
    e.bevelSeg = bevel.seg;
    e.textBevel = bevel.size > 0;
    if (bevel.size > 0) e.textBevelSize = bevel.size;
    rebuildTextGeometry(e);
    updateHandles(e.id);
  } else if (e.kind === 'extrude') {
    e.bevelType = bevel.type;
    e.bevelSeg = bevel.seg;
    applyExtrude(e, e.extrudeDepth, bevel.size > 0, bevel.size > 0 ? bevel.size : e.extrudeBevelSize);
  } else if (e.kind === 'cube') {
    const axis = e.corners ? e.corners.axis : thinnestAxis(e);
    const r = e.corners ? e.corners.r.slice() : [0, 0, 0, 0];
    const base = e.corners || { box: boxInfo(e.mesh.geometry), flat: e.sculpted ? serializeGeometry(e.mesh.geometry) : null };
    if (bevel.size > 0 || r.some(v => v > 0)) {
      e.corners = { ...base, axis, r, bevel: bevel.size > 0 ? bevel : null };
      applyCorners(e);
    } else if (e.corners) {
      e.corners.bevel = null;
      setCorners(e, axis, r);
    }
  } else {
    e.primParams = { ...resolvePrimParams(e.kind, e.primParams), bevelType: bevel.type, bevelSize: bevel.size, bevelSeg: bevel.seg };
    rebuildPrimitiveGeometry(e);
  }
  refreshDependentCloners(e.id);
  updateBevelUI();
}

function changeBevel(change) {
  const e = sceneObjects.get(bevelEntryId);
  if (e) setBevel(e, { ...getBevel(e), ...change });
}

const bevelColors = createBevelColorPanel({
  button: document.getElementById('bevelColorBtn'),
  getEntry: () => sceneObjects.get(bevelEntryId),
  apply: (e, key, look) => {
    e[key] = look;
    // Sin bisel, o una pieza guardada antes de esto: se rearma para saber que es cada cara
    const b = getBevel(e);
    if (look && !(b.size > 0 && e.mesh.geometry.userData.parts)) {
      setBevel(e, { ...b, size: b.size > 0 ? b.size : Math.min(2, bevelMax(e)) });
    }
    syncBevelLooks(e);
  },
  done: () => pushHistory()
});

function updateBevelUI() {
  const e = sceneObjects.get(bevelEntryId);
  if (!e) return;
  const b = getBevel(e);
  bevelSizeInput.max = String(bevelMax(e));
  bevelSizeInput.value = String(b.size);
  bevelSegInput.value = String(b.seg);
  document.getElementById('bevelSegLabel').style.display = b.type === 'round' ? 'flex' : 'none';
  document.querySelectorAll('[data-bevel-type]').forEach(btn => btn.classList.toggle('active', b.size > 0 && btn.dataset.bevelType === b.type));
}

function startBevelMode() {
  const e = sceneObjects.get(selectedId);
  if (!offersBevel(e)) return;
  const why = bevelBlocked(e);
  if (why) { showToast(why, 'info'); return; }
  bevelEntryId = e.id;
  document.body.classList.add('bevel-mode');
  // Al entrar ya se ve: un bisel redondo chico
  if (!(getBevel(e).size > 0)) {
    setBevel(e, { ...getBevel(e), size: Math.min(e.kind === 'text' ? 1.5 : 3, bevelMax(e)) });
    pushHistory();
  } else updateBevelUI();
}

function exitBevelMode() {
  if (bevelEntryId == null) return;
  bevelEntryId = null;
  bevelColors.close();
  document.body.classList.remove('bevel-mode');
}

bevelStartBtn.addEventListener('click', startBevelMode);
document.querySelectorAll('[data-bevel-type]').forEach(btn => btn.addEventListener('click', () => {
  const e = sceneObjects.get(bevelEntryId);
  if (!e) return;
  changeBevel({ type: btn.dataset.bevelType, size: getBevel(e).size || Math.min(2, bevelMax(e)) });
  pushHistory();
}));
bevelSizeInput.addEventListener('input', () => changeBevel({ size: parseFloat(bevelSizeInput.value) || 0 }));
bevelSegInput.addEventListener('input', () => changeBevel({ seg: parseInt(bevelSegInput.value, 10) || 3 }));
[bevelSizeInput, bevelSegInput].forEach(i => i.addEventListener('change', () => pushHistory()));
document.getElementById('bevelNoneBtn').addEventListener('click', () => { changeBevel({ size: 0 }); pushHistory(); });
document.getElementById('bevelDoneBtn').addEventListener('click', exitBevelMode);
document.querySelectorAll('.tbtn[data-mode]').forEach(b => b.addEventListener('click', exitBevelMode));
window.addEventListener('keydown', (e) => { if (e.key === 'Escape') exitBevelMode(); });

// La mano apoyada mientras se usa el lapiz no cuenta como toque.
let penId = null, penUpAt = -Infinity;
const palmIds = new Set();
['pointerdown', 'pointermove', 'pointerup', 'pointercancel'].forEach(type => {
  window.addEventListener(type, (e) => {
    const ended = type === 'pointerup' || type === 'pointercancel';
    if (e.pointerType === 'pen') {
      if (type === 'pointerdown') penId = e.pointerId;
      else if (ended && e.pointerId === penId) { penId = null; penUpAt = performance.now(); }
      return;
    }
    if (e.pointerType !== 'touch') return;
    if (type === 'pointerdown' && wrap.contains(e.target) && (penId != null || performance.now() - penUpAt < 300)) palmIds.add(e.pointerId);
    if (!palmIds.has(e.pointerId)) return;
    if (ended) palmIds.delete(e.pointerId);
    e.stopImmediatePropagation();
  }, { capture: true });
});

// Interacción de Tiradores Directos (Push-Pull Handles)
// El tirador mas cercano al toque, medido en pantalla: con el lapiz alcanza
// con tocar cerca. Si dos quedan encimados gana el de adelante.
function handleAt(e) {
  const { rect, cam } = getPointerRayContext(e.clientX, e.clientY);
  const reach = e.pointerType === 'mouse' ? 17 : 26;
  let best = null;
  handleMeshes.forEach(mesh => {
    if (!mesh.visible) return;
    const p = mesh.position.clone().project(cam);
    if (p.z >= 1) return;
    const d = Math.hypot(rect.left + (p.x + 1) / 2 * rect.width - e.clientX, rect.top + (1 - p.y) / 2 * rect.height - e.clientY);
    if (d > reach) return;
    if (!best || d < best.d - 4 || (d < best.d + 4 && p.z < best.z)) best = { mesh, d, z: p.z };
  });
  return best ? best.mesh : null;
}
wrap.addEventListener('pointerdown', (e) => {
  if (handleGroup.visible && selectedId != null && !transform.dragging && toolMode !== 'sculpt' && toolMode !== 'hair') {
    const mesh = e.button === 0 && !isDraggingHandle ? handleAt(e) : null;
    if (mesh) {
      e.stopPropagation();
      handlePointerId = e.pointerId;
      handleMoved = false;
      startHandleDrag(mesh, e.clientX, e.clientY); // ← pasar coordenadas
      return;
    }
  }
}, { capture: true });

wrap.addEventListener('pointerdown', (e) => {
  if (toolMode !== 'hair' || e.target !== renderer.domElement) return;
  // si el trazo parte en el aire, que quede a la altura de lo que se mira (no pegado a la camara)
  hairRefDistance = activeCamera.position.distanceTo(orbit.target);
  clearHairPreview();
  const root = nextHairPoint(e.clientX, e.clientY); // deja el rayo apuntando aqui
  const onPiece = raycaster.intersectObjects(hairSurfaces(), false).length > 0;
  if (!onPiece && !document.getElementById('hairAir').checked) {
    // fuera de una pieza no nace pelo: ese arrastre gira la vista
    if (!hairAirWarned) showToast('El pelo sale de una pieza: empieza el trazo encima de ella.', 'info');
    hairAirWarned = true;
    hairPoints = [];
    return;
  }
  hairRootRay = raycaster.ray.clone();
  hairPoints = [root];
  hairDragging = true;
  orbit.enabled = false;
  pendingHairPoint = { clientX: e.clientX, clientY: e.clientY };
}, { capture: true });

window.addEventListener('pointermove', (e) => {
  if (isDraggingHandle) {
    if (e.pointerId !== handlePointerId) return;
    // el pulso al apoyar no cambia la medida
    if (!handleMoved && Math.hypot(e.clientX - dragStartPointer.clientX, e.clientY - dragStartPointer.clientY) < (e.pointerType === 'mouse' ? 2 : 5)) return;
    handleMoved = true;
    onHandleDrag(e.clientX, e.clientY);
    return;
  }
  if (!hairDragging && !sculptDragging && handleGroup.visible && selectedId != null) {
    const mesh = handleAt(e);
    if (mesh) {
      const def = mesh.userData.def;
      wrap.style.cursor = def.axis === 'y' ? 'ns-resize' : (def.axis === 'x' ? 'ew-resize' : 'nwse-resize');
    } else {
      wrap.style.cursor = 'default';
    }
  }
  if (!hairDragging) return;
  pendingHairPoint = { clientX: e.clientX, clientY: e.clientY };
});

window.addEventListener('pointercancel', () => { if (isDraggingHandle) stopHandleDrag(); });
window.addEventListener('pointerup', (e) => {
  if (isDraggingHandle && e.pointerId === handlePointerId) {
    stopHandleDrag();
  }
  if (!hairDragging) return;
  hairDragging = false;
  pendingHairPoint = null;
  orbit.enabled = true;
  finishHairStroke();
});

function getAdjacency(geometry) {
  let adj = adjacencyCache.get(geometry.uuid);
  if (adj) return adj;
  const count = geometry.attributes.position.count;
  adj = new Array(count);
  for (let i = 0; i < count; i++) adj[i] = new Set();
  const index = geometry.index;
  if (index) {
    const arr = index.array;
    for (let i = 0; i < arr.length; i += 3) {
      const a = arr[i], b = arr[i + 1], c = arr[i + 2];
      adj[a].add(b); adj[a].add(c);
      adj[b].add(a); adj[b].add(c);
      adj[c].add(a); adj[c].add(b);
    }
  }
  adjacencyCache.set(geometry.uuid, adj);
  return adj;
}

// THREE.SphereGeometry (y cualquier geometria con costura de UV) duplica a
// PROPOSITO los vertices del polo y de la costura: varios indices distintos
// que ocupan el MISMO lugar, para poder pintar UV distinta a cada lado. Se
// calcula UNA sola vez por figura (la primera vez que se esculpe, cuando la
// malla todavia esta en su forma original sin tocar) que grupos de indices
// comparten lugar, y se cachea -- esto se usa despues de cada trazo para
// "volver a pegar" esos grupos si el esculpido los separo (ver
// applySculptStroke), evitando que se abra una grieta ahi.
function getWeldMasterOf(geo) {
  let masterOf = weldGroupsCache.get(geo.uuid);
  if (masterOf) return masterOf;
  const pos = geo.attributes.position;
  const count = pos.count;
  masterOf = new Int32Array(count);
  const posToMaster = new Map();
  for (let v = 0; v < count; v++) {
    const key = Math.round(pos.getX(v) * 1000) + '_' + Math.round(pos.getY(v) * 1000) + '_' + Math.round(pos.getZ(v) * 1000);
    let m = posToMaster.get(key);
    if (m === undefined) { m = v; posToMaster.set(key, m); }
    masterOf[v] = m;
  }
  weldGroupsCache.set(geo.uuid, masterOf);
  return masterOf;
}

// Vuelve a pegar en el mismo lugar exacto cualquier grupo de vertices
// "duplicados a proposito" (ver getWeldMasterOf) que el trazo de escultura
// haya separado -- Empujar/Hundir/Pellizcar/Suavizar/Aplanar mueven cada
// vertice segun SU PROPIA posicion/vecinos, y dos indices que arrancaron en
// el mismo lugar (polo de una esfera, costura de UV) pueden terminar en
// lugares apenas distintos despues de un trazo (mas notorio todavia con el
// relajado automatico, que promedia vecinos DISTINTOS para cada copia). Si
// eso pasa, la Subdivision Dinamica ya no los reconoce como "la misma
// arista" y puede dejar una grieta -- pegarlos de nuevo aca, antes de
// subdividir, lo evita de raiz.
function weldDuplicatePositions(geo) {
  const masterOf = getWeldMasterOf(geo);
  const pos = geo.attributes.position;
  const n = masterOf.length;
  for (let v = 0; v < n; v++) {
    const m = masterOf[v];
    if (m === v) continue;
    pos.setXYZ(v, pos.getX(m), pos.getY(m), pos.getZ(m));
  }
}

function syncSymmetryMirrorsFor(srcId) {
  const srcEntry = sceneObjects.get(srcId);
  if (!srcEntry || !srcEntry.mesh || !srcEntry.mesh.geometry) return;
  sceneObjects.forEach(e => {
    if (e.isMirrorOf === srcId && e.mesh && e.mesh.geometry) {
      // Igual que en animate(): que eje espejar lo dice symAxis del Nulo de
      // Simetria (padre de este espejo), no siempre X. El orden de los
      // triangulos (winding) ya quedo arreglado una vez al crear/rearmar el
      // espejo (rebuildMirror) y no cambia al esculpir, asi que aca solo
      // hace falta invertir la componente del eje correcto por vertice.
      const symEntry = e.parentId != null ? sceneObjects.get(e.parentId) : null;
      const ax = symAxisIndex(symEntry ? symEntry.symAxis : 'x');
      const srcPos = srcEntry.mesh.geometry.attributes.position;
      const dstPos = e.mesh.geometry.attributes.position;
      if (srcPos && dstPos && srcPos.count === dstPos.count) {
        // Camino rapido de siempre: misma cantidad de vertices (la
        // topologia no cambio desde la ultima sincronizacion), alcanza con
        // copiar posiciones espejadas por indice.
        for (let i = 0; i < srcPos.count; i++) {
          const vx = srcPos.getX(i), vy = srcPos.getY(i), vz = srcPos.getZ(i);
          dstPos.setXYZ(i, ax === 0 ? -vx : vx, ax === 1 ? -vy : vy, ax === 2 ? -vz : vz);
        }
        dstPos.needsUpdate = true;
        e.mesh.geometry.computeVertexNormals();
        e.mesh.geometry.computeBoundingSphere();
        e.sculpted = true;
      } else if (srcPos) {
        // La cantidad de vertices ya NO coincide -- la fuente se
        // subdividio dinamicamente (Subdivision Dinamica del Esculpir, ver
        // dyntopoSubdivideNearBrush mas abajo) desde la ultima vez que se
        // sincronizo este espejo. Copiar por indice ya no tiene sentido
        // con topologias distintas -- se clona la geometria ACTUAL de la
        // fuente entera y se la vuelve a espejar de cero, mismo mecanismo
        // que rebuildMirror() usa al cambiar de eje.
        const geo = buildMirroredGeometry(srcEntry.mesh.geometry, ax);
        e.mesh.geometry.dispose();
        e.mesh.geometry = geo;
        e.sculpted = true;
      }
    }
  });
}

// --- Subdivision Dinamica del Esculpir (Dyntopo-lite, sept. 2026) ---
// Andres mando capturas de Nomad Sculpt (una app de esculpir en iPad) y
// pidio que la superficie se mantenga lisa/densa sin importar cuanto se
// estire, en vez de dejar "aletas" finitas como pasaba antes (ver seccion
// "Esculpir se rompia..." mas arriba, que solo mitigaba el problema con un
// relajado automatico, sin agregar malla nueva de verdad). Nomad logra esto
// con "voxel remeshing"; ac\u00e1 se implement\u00f3 la variante mucho m\u00e1s liviana
// que usan los editores de terreno/FEM ("subdivision adaptativa por
// arista"): mientras se esculpe, cualquier arista que quede mas ESTIRADA
// que un largo objetivo (proporcional al tama\u00f1o del pincel) se corta al
// medio, agregando triangulos nuevos justo donde hacen falta -- sin volver
// a mallar toda la figura de cero en cada trazo.
const DYNTOPO_MAX_TRIS = 50000; // limite de seguridad por figura (evita crecer sin fin)
const DYNTOPO_DETAIL_DIVISOR = 5; // largo de arista objetivo = radio del pincel / esto

// Subdivide TODA la malla seleccionada una vez (cada triangulo -> 4), sin
// importar donde este el pincel -- el boton "+ Densidad Malla" que pidio
// Andres viendo Nomad Sculpt, sept. 2026. A diferencia de la Subdivision
// Dinamica automatica (dyntopoSubdivideNearBrush, que solo refina CERCA de
// donde se esta esculpiendo en ese momento), esto se usa ANTES de esculpir,
// para dejar mas malla disponible en TODA la figura de una sola vez (por
// ejemplo, antes de intentar estirar una oreja bien fina y larga).
function subdivideMeshUniform(entry) {
  const geo = entry.mesh.geometry;
  const index = geo.index;
  if (!index) return false; // geometria no indexada (no deberia pasar con los kinds esculpibles)
  const triCount = index.count / 3;
  if (triCount * 4 > DYNTOPO_MAX_TRIS) {
    showToast('Esta figura ya está cerca del límite de detalle del Esculpir', 'info');
    return false;
  }

  const posAttr = geo.attributes.position;
  const uvAttr = geo.attributes.uv;
  const idxArr = index.array;
  const posArr = posAttr.array;

  // Misma canonicalizacion por POSICION que dyntopoSubdivideNearBrush (ver
  // el comentario largo ahi): evita que el polo/costura de UV de una
  // esfera -- vertices DISTINTOS que ocupan el MISMO lugar -- terminen con
  // dos vertices-medio distintos para lo que es, en el espacio, la misma
  // arista real (eso es justo lo que dejaba una grieta angosta apenas se
  // subdividia cerca del polo).
  const vertCount = posArr.length / 3;
  const canonOf = new Int32Array(vertCount);
  {
    const posToCanon = new Map();
    for (let v = 0; v < vertCount; v++) {
      const key = Math.round(posArr[v * 3] * 1000) + '_' + Math.round(posArr[v * 3 + 1] * 1000) + '_' + Math.round(posArr[v * 3 + 2] * 1000);
      let c = posToCanon.get(key);
      if (c === undefined) { c = v; posToCanon.set(key, c); }
      canonOf[v] = c;
    }
  }
  function edgeKey(p, q) {
    const cp = canonOf[p], cq = canonOf[q];
    return cp < cq ? (cp + '_' + cq) : (cq + '_' + cp);
  }

  // Acá se subdivide CADA arista (a diferencia de dyntopoSubdivideNearBrush,
  // que solo subdivide las que superan un largo objetivo), asi que cada
  // triangulo original siempre termina en el caso clasico 1 -> 4 -- no hace
  // falta el manejo especial de 1->2/1->3 de la version adaptativa.
  const px = Array.from(posArr);
  const uv = uvAttr ? Array.from(uvAttr.array) : null;
  const edgeMidVertex = new Map();
  for (let t = 0; t < triCount; t++) {
    const a = idxArr[t * 3], b = idxArr[t * 3 + 1], c = idxArr[t * 3 + 2];
    [[a, b], [b, c], [c, a]].forEach(([p, q]) => {
      const key = edgeKey(p, q);
      if (edgeMidVertex.has(key)) return;
      const mIdx = px.length / 3;
      px.push((posArr[p * 3] + posArr[q * 3]) / 2, (posArr[p * 3 + 1] + posArr[q * 3 + 1]) / 2, (posArr[p * 3 + 2] + posArr[q * 3 + 2]) / 2);
      if (uv) uv.push((uvAttr.array[p * 2] + uvAttr.array[q * 2]) / 2, (uvAttr.array[p * 2 + 1] + uvAttr.array[q * 2 + 1]) / 2);
      edgeMidVertex.set(key, mIdx);
    });
  }

  const newIdx = [];
  for (let t = 0; t < triCount; t++) {
    const a = idxArr[t * 3], b = idxArr[t * 3 + 1], c = idxArr[t * 3 + 2];
    const mAB = edgeMidVertex.get(edgeKey(a, b));
    const mBC = edgeMidVertex.get(edgeKey(b, c));
    const mCA = edgeMidVertex.get(edgeKey(c, a));
    newIdx.push(a, mAB, mCA);
    newIdx.push(mAB, b, mBC);
    newIdx.push(mCA, mBC, c);
    newIdx.push(mAB, mBC, mCA);
  }

  geo.setAttribute('position', new THREE.Float32BufferAttribute(px, 3));
  if (uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(newIdx);
  adjacencyCache.delete(geo.uuid); // la topologia cambio -- la adyacencia vieja (Suavizar/relajado) ya no sirve
  // OJO: weldGroupsCache NO se borra a proposito -- los vertices
  // ORIGINALES quedan en los mismos indices/lugares de siempre (solo se
  // agregaron vertices nuevos al final), asi que los grupos ya calculados
  // siguen valiendo (ver getWeldMasterOf).
  weldDuplicatePositions(geo);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  entry.sculpted = true;
  syncSymmetryMirrorsFor(entry.id);
  return true;
}

// El trazo: junta los toques del puntero y los reparte parejo sobre la
// superficie (por distancia en pantalla, asi dejar el lapiz quieto no infla).
const sculptMoreBtn = document.getElementById('sculptMoreBtn');
const sculptMore = document.getElementById('sculptMore');
const sculptPressure = document.getElementById('sculptPressure');
const sculptDetail = document.getElementById('sculptDetail');
let sculptStroke = null;

const sculptable = (entry) => !!(entry && entry.kind !== 'null' && entry.mesh.geometry && entry.mesh.geometry.attributes.normal);

// Se puede agregar malla solo si nada depende del orden de los vertices.
const sculptCanRefine = (entry) => sculptDetail.checked && !Array.isArray(entry.mesh.material) && !(entry.rig && entry.rig.file);

// La malla preparada se guarda entre trazos: armarla en cada toque demoraba el
// comienzo en figuras densas. Si otra cosa cambio la geometria, se rehace.
const sculptCache = new WeakMap();
const sculptStamp = (geo, s) => [geo.attributes.color, geo.attributes.position, geo.attributes.position.version, geo.index, s.x, s.y, s.z];

function sculptSession(entry) {
  const geo = entry.mesh.geometry, s = entry.mesh.getWorldScale(new THREE.Vector3());
  const hit = sculptCache.get(geo), stamp = sculptStamp(geo, s);
  if (hit && hit.stamp.every((v, i) => v === stamp[i])) return hit.sm;
  const sm = new SculptMesh(geo, [s.x, s.y, s.z]);
  sculptCache.set(geo, { sm, stamp });
  return sm;
}

function sculptCenters(sm, local) {
  const c = [local.x * sm.s[0], local.y * sm.s[1], local.z * sm.s[2]];
  return symmetryXInput.checked ? [c, [-c[0], c[1], c[2]]] : [c];
}

function sculptCommit(entry, sm) {
  if (!sm.changed) return;
  sm.write(THREE);
  sm.changed = false;
  sculptCache.set(sm.geo, { sm, stamp: sculptStamp(sm.geo, entry.mesh.getWorldScale(new THREE.Vector3())) });
  entry.sculpted = true;
  entry.corners = null; // una tabla redondeada esculpida ya es una forma libre
  syncSymmetryMirrorsFor(entry.id);
}

// Un toque suelto (lo usan las pruebas).
function applySculptStroke(entry, localPoint, brush, size, strength) {
  if (entry.boolOp || isBoolOperand(entry) || !sculptable(entry)) return;
  const sm = sculptSession(entry);
  sm.dab(brush, sculptCenters(sm, localPoint), size, Math.min(1, strength / 10), { detail: sculptCanRefine(entry) });
  sculptCommit(entry, sm);
}

// Con raiz: apretando suave ya se nota, y no hay que clavar el lapiz.
const sculptForce = (e) => (e.pointerType === 'pen' && sculptPressure.checked)
  ? (e.pressure > 0 ? Math.min(1, 0.55 + 0.65 * Math.sqrt(e.pressure)) : 0.6) : 1;

// Cuanto se movio el puntero, llevado a milimetros sobre la figura (a la
// profundidad donde empezo el trazo).
function sculptScreenMove(st, dx, dy) {
  const { rect, cam } = st.view, p = st.anchor.clone().project(cam);
  p.x += dx / rect.width * 2;
  p.y -= dy / rect.height * 2;
  const d = p.unproject(cam).sub(st.anchor);
  const v = d.applyMatrix3(st.toLocal);
  return [v.x * st.sm.s[0], v.y * st.sm.s[1], v.z * st.sm.s[2]];
}

const mirrorMove = (move) => symmetryXInput.checked ? [move, [-move[0], move[1], move[2]]] : [move];

// Se llama una vez por cuadro mientras se esculpe. Recorre todos los puntos
// por donde paso el lapiz: si la tablet viene lenta el trazo no se salta.
function sculptStep(all) {
  const st = sculptStroke, entry = st && sceneObjects.get(st.id);
  if (!entry || !pendingSculptPoint || entry.mesh.geometry !== st.sm.geo) return;
  if (st.waiting) return; // boton del lapiz apretado en el aire: falta apoyar la punta
  if (st.brush === 'grab') st.queue.length = 0; // solo importa donde esta ahora
  const t0 = performance.now();
  while (st.queue.length && (all || performance.now() - t0 < 24)) sculptAt(st, entry, st.queue.shift());
  if (!st.queue.length) sculptAt(st, entry, pendingSculptPoint);
  sculptCommit(entry, st.sm);
  if (st.spot) { setBrushSpot(entry, st.spot); st.spot = null; }
}

const paint = createPaint(THREE);
const paintColorInput = document.getElementById('paintColor');

function sculptAt(st, entry, at) {
  if (st.brush === 'grab' || st.brush === 'snake') {
    const moved = Math.hypot(at.clientX - st.x, at.clientY - st.y);
    if (st.brush === 'grab') {
      st.sm.grabMove(mirrorMove(sculptScreenMove(st, at.clientX - st.x0, at.clientY - st.y0)));
      st.x = at.clientX; st.y = at.clientY;
    } else if (moved >= 1) {
      const steps = Math.min(12, Math.ceil(moved / Math.max(3, st.radiusPx * 0.15)));
      const move = sculptScreenMove(st, (at.clientX - st.x) / steps, (at.clientY - st.y) / steps);
      for (let i = 0; i < steps; i++) {
        st.sm.dab('snake', st.centers, st.R, 1, { detail: st.detail, moves: mirrorMove(move) });
        st.centers = st.centers.map((c, ci) => c.map((v, j) => v + mirrorMove(move)[ci][j]));
      }
      st.x = at.clientX; st.y = at.clientY;
    }
    brushOnFigure = false;
    return;
  }
  const hit = sculptRayHit(entry, at.clientX, at.clientY);
  brushOnFigure = !!hit;
  if (!hit) { st.last = null; return; }
  const spacing = Math.max(2, st.radiusPx * 0.1);
  const opts = { invert: st.invert, detail: st.detail };
  // Las que sacan o hunden pegan casi el doble: antes habia que pasar muchas veces.
  const gain = ['push', 'pull', 'inflate', 'clay', 'crease'].includes(st.brush) ? 1.45 : 1;
  const dabAt = (local, force) => {
    const centers = sculptCenters(st.sm, local);
    if (st.brush !== 'paint') { st.sm.dab(st.brush, centers, st.R, st.strength * gain * force, opts); return; }
    const alpha = Math.min(1, st.strength * 2.5 * force);
    if (st.paintOn === 'texture') paint.texture(entry, st.sm.s, centers, st.R, st.color, alpha);
    else st.sm.paint(centers, st.R, new THREE.Color(st.color).toArray(), alpha, st.detail);
  };
  if (!st.last) {
    dabAt(hit.point, at.force);
    st.last = { x: at.clientX, y: at.clientY, point: hit.point, force: at.force };
  } else {
    const a = st.last, dist = Math.hypot(at.clientX - a.x, at.clientY - a.y);
    const steps = Math.min(24, Math.floor(dist / spacing));
    if (steps) {
      for (let i = 1; i <= steps; i++) {
        const t = i * spacing / dist;
        dabAt(a.point.clone().lerp(hit.point, t), a.force + (at.force - a.force) * t);
      }
      const t = steps * spacing / dist;
      st.last = { x: a.x + (at.clientX - a.x) * t, y: a.y + (at.clientY - a.y) * t, point: a.point.clone().lerp(hit.point, t), force: at.force };
    }
  }
  st.spot = hit;
}

// Detectar el inicio de un trazo de escultura ANTES de que OrbitControls/
// TransformControls procesen el mismo toque (mismo truco que ya se usa
// para el enrutado de cuadrantes en "4 vistas": un listener en fase de
// "captura" sobre #canvasWrap, un ancestro del canvas).
wrap.addEventListener('pointerdown', (e) => {
  if (toolMode !== 'sculpt' || selectedId == null || e.target !== renderer.domElement) return;
  if (sculptStroke) {
    if (e.pointerType === 'touch') {
      // un segundo dedo apenas empezado el trazo es un zoom: se deshace
      if (e.timeStamp - sculptStroke.time < 300) cancelSculptStroke();
      return;
    }
    endSculptStroke(); // se perdio el "soltar" del trazo anterior: no queda trabado
  }
  const eraser = e.pointerType === 'pen' && (e.button === 5 || (e.buttons & 32) !== 0);
  const side = e.button === 2; // boton del lapiz (clic derecho): suaviza sobre la figura
  if (e.button !== 0 && !eraser && !side) return; // rueda o boton del medio: mover la vista
  if (sculptOrbit) return; // Girar encendido: la vista se mueve
  const entry = sceneObjects.get(selectedId);
  // Recortar: la linea puede empezar fuera de la figura.
  if (brushType === 'cut' && !side && !eraser && !e.shiftKey) {
    if (trimDrawing()) { if (e.pointerType === 'touch') trimTool.cancel(); return; } // dos dedos: zoom
    if (sculptable(entry)) trimTool.start(e, entry);
    return;
  }
  if (!sculptable(entry)) return; // un Nulo no tiene superficie para esculpir
  const hit = sculptRayHit(entry, e.clientX, e.clientY);
  if (!hit) return; // el toque no cayo sobre la figura seleccionada -- que orbite el fondo como siempre
  if (entry.boolOp || isBoolOperand(entry)) { showToast('Las piezas de un Booleano no se esculpen.', 'info'); return; }
  softbody?.finish();
  const view = getPointerRayContext(e.clientX, e.clientY);
  const brush = e.shiftKey || eraser || side ? 'smooth' : brushType;
  const R = parseFloat(brushSizeInput.value), strength = parseFloat(brushStrengthInput.value) / 100;
  let paintOn = null;
  if (brush === 'paint') {
    paintOn = paint.prepare(entry);
    if (!paintOn) { showToast('Esta figura tiene una textura de la galeria: quitala para pintar.', 'info'); return; }
    entry.painted = true;
    if (paintOn === 'vertex') { entry.sculpted = true; entry.corners = null; }
  }
  const sm = sculptSession(entry);
  entry.mesh.updateWorldMatrix(true, false);
  const anchor = hit.point.clone().applyMatrix4(entry.mesh.matrixWorld);
  const edge = new THREE.Vector3().setFromMatrixColumn(view.cam.matrixWorld, 0).setLength(R).add(anchor);
  const a = anchor.clone().project(view.cam), b = edge.project(view.cam);
  sculptStroke = {
    id: entry.id, pointer: e.pointerId, time: e.timeStamp, brush, R, strength, sm, view, anchor,
    invert: e.ctrlKey || e.metaKey,
    detail: sculptCanRefine(entry),
    radiusPx: Math.hypot((b.x - a.x) * view.rect.width / 2, (b.y - a.y) * view.rect.height / 2),
    toLocal: new THREE.Matrix3().setFromMatrix4(entry.mesh.matrixWorld).invert(),
    centers: sculptCenters(sm, hit.point),
    x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, last: null,
    paintOn, color: paintColorInput.value,
    queue: [], spot: null, waiting: side && e.pointerType === 'pen' && !(e.pressure > 0)
  };
  if (brush === 'grab') { sm.grabStart(sculptStroke.centers, R, sculptStroke.detail); sculptCommit(entry, sm); }
  setBrushSpot(entry, hit);
  sculptDragging = true;
  orbit.enabled = false;
  pendingSculptPoint = { clientX: e.clientX, clientY: e.clientY, force: sculptForce(e) };
  sculptStroke.queued = pendingSculptPoint;
  sculptStep(); // el primer toque marca al instante
}, { capture: true });

window.addEventListener('pointermove', (e) => {
  const st = sculptStroke;
  if (!st || e.pointerId !== st.pointer) return;
  if (e.buttons === 0) { endSculptStroke(e); return; } // ya se solto y no llego el aviso
  if (st.waiting) {
    if (!(e.pressure > 0)) return;
    st.waiting = false;
  }
  pendingSculptPoint = { clientX: e.clientX, clientY: e.clientY, force: sculptForce(e) };
  if (st.brush !== 'grab' && st.brush !== 'snake') {
    const a = st.steady || st.queued, q = pendingSculptPoint;
    st.steady = { clientX: a.clientX + (q.clientX - a.clientX) * 0.55, clientY: a.clientY + (q.clientY - a.clientY) * 0.55, force: q.force };
    pendingSculptPoint = st.steady;
    st.raw = q;
  }
  if (st.queue.length < 300 && Math.hypot(pendingSculptPoint.clientX - st.queued.clientX, pendingSculptPoint.clientY - st.queued.clientY) >= 3) {
    st.queue.push(pendingSculptPoint);
    st.queued = pendingSculptPoint;
  }
});

function releaseSculptStroke() {
  const st = sculptStroke;
  sculptStroke = null;
  sculptDragging = false;
  pendingSculptPoint = null;
  orbit.enabled = true;
  return st;
}

function cancelSculptStroke() {
  releaseSculptStroke();
  if (historyIndex >= 0) restoreSnapshot(history[historyIndex]);
}

function endSculptStroke(e) {
  if (!sculptStroke || (e && e.pointerId !== sculptStroke.pointer)) return;
  const st = sculptStroke;
  if (st.raw) { st.queue.push(pendingSculptPoint); pendingSculptPoint = st.raw; } // el final llega hasta donde se solto
  sculptStep(true); // lo que falte del ultimo cuadro
  releaseSculptStroke();
  const done = st.paintOn === 'texture' && sceneObjects.get(st.id);
  if (done) paint.commitTexture(done);
  pushHistory(); // guarda el estado esculpido para poder deshacerlo
}
window.addEventListener('pointerup', endSculptStroke);
window.addEventListener('pointercancel', endSculptStroke); // la tablet puede cortar el toque sin avisar con pointerup

// Recortar (vendor/Trim.js): una linea y se va la parte mas chica.
const trimTool = initTrim({
  wrap,
  view: (x, y) => getPointerRayContext(x, y),
  entry: () => (selectedId != null ? sceneObjects.get(selectedId) : null),
  blocked(entry) {
    if (entry.boolOp || isBoolOperand(entry)) return 'Las piezas de un Booleano no se recortan.';
    if (isLocked(entry)) return 'Está bloqueada: desbloquéala con el candado.';
    if (entry.rig) return 'Tiene huesos: recórtala antes de ponerle el esqueleto.';
    if (isCustomGeomKind(entry.kind) || Array.isArray(entry.mesh.material)) return 'Primero usa Más ▾ > Unir o rehacer malla, y luego recorta.';
    return null;
  },
  mirror: () => symmetryXInput.checked,
  apply(entry, geometry, replace) {
    entry.mesh.geometry.dispose();
    entry.mesh.geometry = geometry;
    if (entry.pickMesh !== entry.mesh && entry.pickMesh.geometry) entry.pickMesh.geometry = geometry;
    entry.sculpted = true;
    entry.corners = null;
    syncSymmetryMirrorsFor(entry.id);
    selectObject(entry.id);
    if (replace && historyIndex > 0) historyIndex--; // cambiar de lado no suma otro paso
    pushHistory();
  },
  lock(on) { sculptDragging = on; orbit.enabled = !on; },
  toast: showToast
});
function trimDrawing() { return !!trimTool.drawing; }

// Menu "Mas": lo que no hace falta tener siempre a la vista.
function closeSculptMore() { sculptMore.classList.remove('open'); }
sculptMoreBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  const box = sculptMoreBtn.getBoundingClientRect();
  sculptMore.style.top = (box.bottom + 4) + 'px';
  sculptMore.style.left = Math.max(4, Math.min(box.left, window.innerWidth - 244)) + 'px';
  sculptMore.classList.toggle('open');
});
sculptMore.addEventListener('click', (e) => e.stopPropagation());
window.addEventListener('click', closeSculptMore);
wrap.addEventListener('pointerdown', closeSculptMore);
document.getElementById('sculptSmoothAll').addEventListener('click', () => {
  const entry = selectedId != null ? sceneObjects.get(selectedId) : null;
  if (!sculptable(entry) || entry.boolOp || isBoolOperand(entry)) return;
  const sm = sculptSession(entry);
  sm.smoothAll();
  sculptCommit(entry, sm);
  pushHistory();
});

// El menu del clic derecho (boton del lapiz, o dejarlo apoyado) cortaba el trazo.
wrap.addEventListener('contextmenu', (e) => { if (toolMode === 'sculpt') e.preventDefault(); });

// [ y ] achican y agrandan la brocha, como en Blender.
window.addEventListener('keydown', (e) => {
  if (toolMode !== 'sculpt' || e.ctrlKey || e.metaKey || (e.key !== '[' && e.key !== ']')) return;
  brushSizeInput.value = parseFloat(brushSizeInput.value) * (e.key === ']' ? 1.15 : 1 / 1.15);
  brushSizeInput.dispatchEvent(new Event('input'));
});

// --- Brocha visible del Esculpir ---
// Un circulo apoyado sobre la figura marca donde esta el lapiz y cuanto
// abarca el Radio; el circulo chico de adentro es la Fuerza. Con Simetria X
// aparece otro, mas suave, del lado espejado. El color dice que hace:
// verde saca, azul hunde, blanco acomoda. Punteado = ahi no se esculpe
// (fondo, u otra figura sin elegir). Muchas tablets no avisan donde esta el
// lapiz hasta que toca: por eso, sin puntero, queda suave en el ultimo lugar.
// Se dibuja en un SVG encima de la vista: no sale en las imagenes exportadas.
const BRUSH_COLORS = { push: '#7dff6a', clay: '#7dff6a', inflate: '#7dff6a', pull: '#4db8ff', crease: '#4db8ff' };
const BRUSH_SEGMENTS = 56;
const BRUSH_HOVER_MAX_TRIS = 20000; // en mallas mas pesadas, al pasar por encima no se prueba alrededor del puntero
const BRUSH_REST_OPACITY = 0.6;
const brushSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
brushSvg.id = 'brushCursor';
const [brushMirrorMark, brushMark] = [0, 1].map(() => {
  const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  const mark = { g };
  ['halo', 'ring', 'force', 'dot'].forEach(name => {
    mark[name] = document.createElementNS('http://www.w3.org/2000/svg', name === 'dot' ? 'circle' : 'path');
    mark[name].setAttribute('class', name);
    g.appendChild(mark[name]);
  });
  mark.dot.setAttribute('r', '3');
  brushSvg.appendChild(g);
  return mark;
});
wrap.appendChild(brushSvg);

let brushHover = null;      // { clientX, clientY } mientras el puntero pasa por encima sin apretar
let brushHoverMoved = false;
let brushOnFigure = false;  // el puntero esta sobre la figura elegida
let brushSpot = null;       // ultimo lugar tocado: { id, geo, point, normal }, en el espacio propio de la figura
let brushShowUntil = 0;     // al mover Radio o Fuerza se ve fuerte un momento
let brushHoverSelected = null;
const brushHoverView = new THREE.Matrix4();

wrap.addEventListener('pointermove', (e) => {
  if (toolMode !== 'sculpt' || sculptDragging) return;
  brushHover = e.buttons === 0 && e.target === renderer.domElement ? { clientX: e.clientX, clientY: e.clientY } : null;
  brushHoverMoved = true;
});
wrap.addEventListener('pointerdown', () => { brushHover = null; });
wrap.addEventListener('pointerleave', () => { brushHover = null; });
[brushSizeInput, brushStrengthInput].forEach(input => {
  if (input) input.addEventListener('input', () => { brushShowUntil = performance.now() + 1200; });
});

// La direccion de la superficie se promedia en la zona: con la de un solo
// triangulo el circulo temblaria al pasar de una cara a la otra.
function setBrushSpot(entry, hit) {
  const geo = entry.mesh.geometry, P = geo.attributes.position, N = geo.attributes.normal;
  const reach = (parseFloat(brushSizeInput.value) * 0.5) ** 2, n = hit.normal, sum = n.clone();
  const s = entry.mesh.getWorldScale(new THREE.Vector3());
  for (let i = 0; N && i < P.count; i++) {
    const dx = (P.getX(i) - hit.point.x) * s.x, dy = (P.getY(i) - hit.point.y) * s.y, dz = (P.getZ(i) - hit.point.z) * s.z;
    if (dx * dx + dy * dy + dz * dz > reach) continue;
    const nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i);
    if (nx * n.x + ny * n.y + nz * n.z > 0.2) { sum.x += nx; sum.y += ny; sum.z += nz; }
  }
  brushSpot = { id: entry.id, geo, point: hit.point, normal: sum.normalize() };
}

function hoverBrush(entry, view) {
  const { clientX, clientY } = brushHover;
  const { rect, cam } = view;
  pointer.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
  raycaster.setFromCamera(pointer, cam);
  const solids = Array.from(sceneObjects.values()).filter(o => o.visible && o.kind !== 'null' && !isAncestorHidden(o) && !isOffView(o)).map(o => o.pickMesh);
  const front = raycaster.intersectObjects(solids, false).find(h => h.object.userData.ownerId != null);
  brushOnFigure = false;
  if (!entry || (front && front.object.userData.ownerId !== entry.id)) return; // otra figura delante: tocar la elige
  const geo = entry.mesh.geometry;
  const tris = (geo.index ? geo.index.count : geo.attributes.position.count) / 3;
  const hit = sculptRayHit(entry, clientX, clientY, tris > BRUSH_HOVER_MAX_TRIS);
  if (hit) { setBrushSpot(entry, hit); brushOnFigure = true; }
}

// Sin un ultimo lugar (recien se entra a Esculpir, o se deshizo algo): el
// centro de la figura tal como se ve.
function restBrushSpot(entry, view) {
  if (brushSpot && brushSpot.id === entry.id && brushSpot.geo === entry.mesh.geometry) return;
  const c = entryWorldBox(entry).getCenter(new THREE.Vector3()).project(view.cam);
  const hit = sculptRayHit(entry, view.rect.left + (c.x + 1) / 2 * view.rect.width, view.rect.top + (1 - c.y) / 2 * view.rect.height);
  if (hit) setBrushSpot(entry, hit);
}

function drawBrushMark(mark, center, u, v, view, off) {
  const toScreen = (p) => {
    p.project(view.cam);
    return p.z < 1 ? [(p.x + 1) / 2 * view.rect.width, (1 - p.y) / 2 * view.rect.height] : null;
  };
  const circle = (k) => {
    let d = '';
    for (let i = 0; i < BRUSH_SEGMENTS; i++) {
      const a = i / BRUSH_SEGMENTS * Math.PI * 2;
      const q = toScreen(center.clone().addScaledVector(u, Math.cos(a) * k).addScaledVector(v, Math.sin(a) * k));
      if (!q) return '';
      d += (i ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1);
    }
    return d + 'Z';
  };
  const c = toScreen(center.clone()), outer = circle(1);
  mark.g.style.display = c && outer ? '' : 'none';
  if (!c || !outer) return;
  mark.g.classList.toggle('off', off);
  mark.halo.setAttribute('d', outer);
  mark.ring.setAttribute('d', outer);
  mark.force.setAttribute('d', off ? '' : circle(parseFloat(brushStrengthInput.value) / 100));
  mark.dot.setAttribute('cx', c[0].toFixed(1));
  mark.dot.setAttribute('cy', c[1].toFixed(1));
}

function updateBrushCursor() {
  const sculpting = toolMode === 'sculpt';
  renderer.domElement.style.cursor = sculpting ? 'crosshair' : '';
  // Como en Blender, al esculpir el boton del medio (el otro del lapiz) gira la
  // vista, aunque la figura llene la pantalla.
  orbit.mouseButtons.MIDDLE = !sculpting ? THREE.MOUSE.DOLLY : orbit.enableRotate ? THREE.MOUSE.ROTATE : THREE.MOUSE.PAN;
  wrap.classList.toggle('sculpting', sculpting);
  if (!sculpting) setSculptOrbit(false);
  trimTool.check(sculpting && brushType === 'cut');
  if (!sculpting) { brushSvg.style.display = 'none'; brushHover = null; brushSpot = null; return; }
  const chosen = selectedId != null ? sceneObjects.get(selectedId) : null;
  const entry = chosen && chosen.kind !== 'null' && chosen.mesh.geometry && chosen.visible && !isAncestorHidden(chosen) ? chosen : null;
  const at = sculptDragging ? pendingSculptPoint : brushHover;
  const view = at ? getPointerRayContext(at.clientX, at.clientY)
    : fourViewMode ? { rect: quadrantRectDOM(activeQuadrant), cam: GRID_CAMS[activeQuadrant] }
    : { rect: renderer.domElement.getBoundingClientRect(), cam: activeCamera };
  view.cam.updateMatrixWorld();

  if (at && !sculptDragging) {
    const now = new THREE.Matrix4().multiplyMatrices(view.cam.projectionMatrix, view.cam.matrixWorldInverse);
    if (brushHoverMoved || brushHoverSelected !== selectedId || !now.equals(brushHoverView)) hoverBrush(entry, view);
    brushHoverMoved = false;
    brushHoverSelected = selectedId;
    brushHoverView.copy(now);
  }
  if (!at && entry) restBrushSpot(entry, view);

  const size = parseFloat(brushSizeInput.value);
  if (brushType === 'cut') { brushSvg.style.display = 'none'; return; }
  const onFigure = entry && brushSpot && brushSpot.id === entry.id && (!at || brushOnFigure);
  if (!onFigure && !at) { brushSvg.style.display = 'none'; return; }

  const base = wrap.getBoundingClientRect();
  brushSvg.style.display = 'block';
  brushSvg.style.left = (view.rect.left - base.left) + 'px';
  brushSvg.style.top = (view.rect.top - base.top) + 'px';
  brushSvg.style.width = view.rect.width + 'px';
  brushSvg.style.height = view.rect.height + 'px';
  brushSvg.style.opacity = at || performance.now() < brushShowUntil ? 1 : BRUSH_REST_OPACITY;
  brushSvg.style.setProperty('--brush-color', onFigure ? (BRUSH_COLORS[sculptStroke ? (sculptStroke.invert && sculptStroke.brush === 'push' ? 'pull' : sculptStroke.brush) : brushType] || '#ffffff') : '#c8c8c8');

  if (onFigure) {
    // El radio se mide en el espacio propio de la figura, igual que en
    // applySculptStroke: si esta estirada, el circulo se estira con ella.
    entry.mesh.updateWorldMatrix(true, false);
    const M = entry.mesh.matrixWorld;
    const s = entry.mesh.getWorldScale(new THREE.Vector3()), inv = new THREE.Vector3(1 / (s.x || 1), 1 / (s.y || 1), 1 / (s.z || 1));
    const draw = (mark, point, localNormal) => {
      const normal = localNormal.clone().multiply(inv).normalize();
      const side = Math.abs(normal.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
      const u = side.cross(normal).normalize(), v = normal.clone().cross(u);
      const center = point.clone().applyMatrix4(M);
      const axis = (d) => d.clone().multiply(inv).multiplyScalar(size).add(point).applyMatrix4(M).sub(center);
      drawBrushMark(mark, center, axis(u), axis(v), view, false);
    };
    draw(brushMark, brushSpot.point, brushSpot.normal);
    if (symmetryXInput && symmetryXInput.checked) {
      const flip = new THREE.Vector3(-1, 1, 1);
      draw(brushMirrorMark, brushSpot.point.clone().multiply(flip), brushSpot.normal.clone().multiply(flip));
      brushMirrorMark.g.style.opacity = 0.55;
    } else brushMirrorMark.g.style.display = 'none';
    return;
  }

  // Fuera de la figura: circulo plano bajo el puntero, a la distancia de la
  // figura elegida para que el tamano no salte al entrar en ella.
  brushMirrorMark.g.style.display = 'none';
  const depth = (entry ? entryWorldBox(entry).getCenter(new THREE.Vector3()) : orbit.target.clone()).project(view.cam).z;
  const center = new THREE.Vector3(((at.clientX - view.rect.left) / view.rect.width) * 2 - 1, -((at.clientY - view.rect.top) / view.rect.height) * 2 + 1, Math.min(depth, 0.9999)).unproject(view.cam);
  const r = size;
  const u = new THREE.Vector3().setFromMatrixColumn(view.cam.matrixWorld, 0).setLength(r);
  const v = new THREE.Vector3().setFromMatrixColumn(view.cam.matrixWorld, 1).setLength(r);
  drawBrushMark(brushMark, center, u, v, view, true);
}


const brushButtons = document.querySelectorAll('#brushRow [data-brush], #sculptMore [data-brush]');
// Girar la vista sin salir de Esculpir: mientras esta encendido no se esculpe.
let sculptOrbit = false;
const sculptOrbitBtn = document.getElementById('sculptOrbitBtn');
function setSculptOrbit(on) {
  sculptOrbit = on;
  sculptOrbitBtn.classList.toggle('active', on);
}
sculptOrbitBtn.addEventListener('click', () => setSculptOrbit(!sculptOrbit));

// Los botones del lapiz en la tablet (Redmi/Xiaomi) no son "clics": llegan como
// las teclas RePag y AvPag. Esculpiendo ponen y sacan Suavizar o Girar; fuera de
// Esculpir, Rotar/Mover y Escalar/Mover.
let brushBeforeSmooth = 'push';
const pickBrush = (name) => [...brushButtons].find(b => b.dataset.brush === name)?.click();
window.addEventListener('keydown', (e) => {
  if (e.key !== 'PageUp' && e.key !== 'PageDown') return;
  if (document.activeElement.matches('textarea, select, input[type=text], input[type=number], input[type=search]')) return;
  const moving = ['translate', 'rotate', 'scale'].includes(toolMode);
  if (!moving && toolMode !== 'sculpt') return;
  e.preventDefault(); // tambien para que no mueva una barra o un panel
  e.stopPropagation();
  if (e.repeat) return;
  if (moving) {
    const next = e.key === 'PageUp' ? 'rotate' : 'scale';
    setMode(toolMode === next ? 'translate' : next);
  } else if (e.key === 'PageDown') {
    setSculptOrbit(!sculptOrbit);
  } else if (brushType === 'smooth') {
    pickBrush(brushBeforeSmooth);
  } else {
    brushBeforeSmooth = brushType;
    pickBrush('smooth');
  }
}, { capture: true });

// Dejar apretado no debe abrir el menu de pagina del navegador (salvo al escribir).
window.addEventListener('contextmenu', (e) => {
  if (!e.target.closest?.('textarea, input[type=text], input[type=number], input[type=search]')) e.preventDefault();
}, { capture: true });
brushButtons.forEach(b => {
  b.addEventListener('click', () => {
    brushType = b.dataset.brush;
    setSculptOrbit(false);
    brushButtons.forEach(bb => bb.classList.toggle('active', bb === b));
    // si la brocha elegida esta guardada en "Mas", el boton lo muestra
    const hidden = !!b.closest('#sculptMore');
    sculptMoreBtn.classList.toggle('active', hidden);
    sculptMoreBtn.textContent = (hidden ? b.textContent : 'Más') + ' ▾';
    closeSculptMore();
  });
});

// Mostrar el valor actual al lado de Tamaño/Fuerza (pedido por Andres
// viendo Nomad Sculpt, sept. 2026: sus sliders siempre muestran el numero,
// no solo la posicion de la perilla). Fuerza ahora es un slider de 1 a 100
// (en vez de 1 a 10 entero) para que se sienta mas suave/continuo al
// arrastrarlo -- se muestra como porcentaje y se divide /10 antes de
// pasarla a applySculptStroke, asi el rango real que usan las formulas de
// los pinceles (1-10) no cambia, solo la resolucion del control.
function updateBrushSizeLabel() {
  if (brushSizeValueEl) brushSizeValueEl.textContent = parseFloat(brushSizeInput.value).toFixed(1).replace(/\.0$/, '') + ' mm';
}
function updateBrushStrengthLabel() {
  if (brushStrengthValueEl) brushStrengthValueEl.textContent = Math.round(parseFloat(brushStrengthInput.value)) + '%';
}
// La barra Radio que se ve avanza de a poco en los tamanos chicos (donde se
// afina) y mas rapido en los grandes. El valor en mm sigue en #brushSize.
const brushSizeBar = document.getElementById('brushSizeBar');
const sizeRange = [parseFloat(brushSizeInput.min), parseFloat(brushSizeInput.max)];
const barToSize = (t) => Math.round(sizeRange[0] * Math.pow(sizeRange[1] / sizeRange[0], t / 1000) * 2) / 2;
const sizeToBar = (mm) => Math.round(1000 * Math.log(mm / sizeRange[0]) / Math.log(sizeRange[1] / sizeRange[0]));
let fromBar = false;
brushSizeBar.addEventListener('input', () => {
  fromBar = true;
  brushSizeInput.value = barToSize(parseFloat(brushSizeBar.value));
  brushSizeInput.dispatchEvent(new Event('input'));
  fromBar = false;
});
// las teclas [ ] cambian el valor por fuera de la barra: que la barra lo siga
brushSizeInput.addEventListener('input', () => { if (!fromBar) brushSizeBar.value = sizeToBar(parseFloat(brushSizeInput.value)); });
brushSizeBar.value = sizeToBar(parseFloat(brushSizeInput.value));

if (brushSizeInput) {
  brushSizeInput.addEventListener('input', updateBrushSizeLabel);
  updateBrushSizeLabel();
}
if (brushStrengthInput) {
  brushStrengthInput.addEventListener('input', updateBrushStrengthLabel);
  updateBrushStrengthLabel();
}

if (densityBtn) {
  densityBtn.addEventListener('click', () => {
    if (selectedId == null) return;
    const entry = sceneObjects.get(selectedId);
    if (!entry || entry.kind === 'null') return; // un Nulo no tiene superficie para esculpir
    const before = entry.mesh.geometry.index ? entry.mesh.geometry.index.count / 3 : 0;
    const ok = subdivideMeshUniform(entry);
    if (ok) {
      const after = entry.mesh.geometry.index.count / 3;
      showToast(`Malla más densa: ${before} → ${after} triángulos`, 'success');
      pushHistory(); // que Ctrl+Z pueda deshacer el aumento de densidad
    }
  });
}

if (hairRootRadiusInput) {
  hairRootRadiusInput.addEventListener('input', () => {
    HAIR_ROOT_RADIUS = parseFloat(hairRootRadiusInput.value);
    updateHairPreview(); // si hay un trazo en curso, se ve el grosor nuevo al toque
  });
}
if (hairTipRadiusInput) {
  hairTipRadiusInput.addEventListener('input', () => {
    HAIR_TIP_RADIUS = parseFloat(hairTipRadiusInput.value);
    updateHairPreview();
  });
}

// La pieza se elige al SOLTAR, y solo si fue un toque: antes se elegia al
// apoyar, y con el lapiz cada giro de la vista cambiaba la seleccion.
let tap = null;
const TAP_SLOP = { mouse: 5, pen: 10, touch: 12 };
// timeStamp es el momento real del toque, aunque la tablet venga lenta dibujando
const isTap = (t, up) => t.travel <= (TAP_SLOP[t.type] || 10) &&
  up.timeStamp - t.time < (t.onGizmo ? 350 : t.type === 'mouse' ? Infinity : 700);

renderer.domElement.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  if (tap && tap.id !== e.pointerId) { tap = null; return; } // dos dedos: es zoom, no un toque
  if (['translate', 'rotate', 'scale'].includes(toolMode)) {
    tap = { id: e.pointerId, type: e.pointerType, x: e.clientX, y: e.clientY, travel: 0, time: e.timeStamp, onGizmo: transform.dragging };
    return;
  }
  if (transform.dragging) return;
  if (toolMode === 'hair' || toolMode === 'spline') return; // en modo Pelo/Curva, tocar dibuja -- no selecciona
  if (toolMode === 'edit') {
    if (editEntryId == null || !sceneObjects.has(editEntryId)) {
      setMode(lastObjectTransformMode || 'translate');
      onPick(e.clientX, e.clientY);
      return;
    }
    // La cara se elige al soltar y solo si fue un toque: elegirla al apoyar
    // hacia que girar la camara borrara las caras ya elegidas.
    tap = { id: e.pointerId, type: e.pointerType, x: e.clientX, y: e.clientY, travel: 0, time: e.timeStamp, onGizmo: false, face: true };
    return;
  }
  if (toolMode === 'rig') {
    if (rigEntryId == null || !sceneObjects.has(rigEntryId)) {
      setMode(lastObjectTransformMode || 'translate');
      onPick(e.clientX, e.clientY);
      return;
    }
    handleRigModePick(e.clientX, e.clientY);
    return;
  }
  onPick(e.clientX, e.clientY, e);
});
window.addEventListener('pointermove', (e) => {
  if (tap && e.pointerId === tap.id) tap.travel = Math.max(tap.travel, Math.hypot(e.clientX - tap.x, e.clientY - tap.y));
}, { capture: true });
// Un toque corto sobre el gizmo no es un arrastre: la pieza vuelve a su
// lugar exacto (el pulso del lapiz la corria) y se elige lo que hay debajo.
window.addEventListener('pointerup', (e) => {
  if (tap && e.pointerId === tap.id && tap.onGizmo && transform.dragging && !altKeyHeld && isTap(tap, e)) {
    snapPaused = true;
    transform.reset();
  }
}, { capture: true });
window.addEventListener('pointerup', (e) => {
  snapPaused = false;
  if (!tap || e.pointerId !== tap.id) return;
  const t = tap;
  tap = null;
  if (!isTap(t, e) || (t.onGizmo && altKeyHeld)) return;
  if (t.face) { if (toolMode === 'edit') handleEditModePick(t.x, t.y, e); return; }
  if (!fur?.painting()) onPick(t.x, t.y, e, t.onGizmo);
});
window.addEventListener('pointercancel', () => { tap = null; snapPaused = false; });

// En modo "4 vistas", antes de que OrbitControls/TransformControls procesen
// el mismo toque hay que decidir a que camara (cuadrante) corresponde --
// por eso este listener va en la fase de "captura" sobre #canvasWrap (un
// ancestro del canvas), que se dispara ANTES de que el evento llegue al
// canvas donde estan enganchados esos controles.
wrap.addEventListener('pointerdown', (e) => {
  if (!fourViewMode) return;
  // Si ya hay un dedo abajo (por ejemplo, arrastrando/orbitando en otro
  // cuadrante) y llega un SEGUNDO toque simultaneo (un pellizco de zoom, o
  // un dedo de mas apoyado sin querer junto al lapiz), ese segundo toque
  // NO es "isPrimary" -- no debe cambiar de camara activa a mitad de un
  // gesto que todavia esta en curso. Cambiarla ahi (reasignando
  // orbit.object) deja pendiente el giro/paneo que se estaba acumulando
  // para la camara VIEJA y se lo aplica de golpe a la camara NUEVA cuando
  // useCamera() llama a orbit.update() -- eso desalineaba para siempre una
  // de las camaras fijas (Frente/Izquierda/Arriba), que no se supone que
  // roten nunca.
  if (!e.isPrimary) return;
  const q = quadrantAt(e.clientX, e.clientY);
  if (q !== activeQuadrant) setActiveQuadrant(q);
}, { capture: true });

// --- Botonera de modos (mover / rotar / escalar / esculpir / pelo) ---
const modeButtons = document.querySelectorAll('.tbtn[data-mode]');
const defaultToolOptions = document.getElementById('defaultToolOptions');
const statusInfo = document.getElementById('statusInfo');
const activeModeText = document.getElementById('activeModeText');
const activeModeDot = document.querySelector('.active-mode-dot');
const workspaceTabs = document.querySelectorAll('.ws-tab');
const quickAddMenu = document.getElementById('quickAddMenu');
const quickAddTriggerBtn = document.getElementById('quickAddTriggerBtn');
const leftQuickAddBtn = document.getElementById('leftQuickAddBtn');
const leftFocusBtn = document.getElementById('leftFocusBtn');

function closeQuickAddMenu() {
  if (quickAddMenu) quickAddMenu.classList.remove('open');
}
function toggleQuickAddMenu(forceOpen) {
  if (!quickAddMenu) return;
  const open = forceOpen != null ? forceOpen : !quickAddMenu.classList.contains('open');
  quickAddMenu.classList.toggle('open', open);
}
if (quickAddTriggerBtn) {
  quickAddTriggerBtn.addEventListener('click', (e) => { e.stopPropagation(); toggleQuickAddMenu(); });
}
if (leftQuickAddBtn) {
  leftQuickAddBtn.addEventListener('click', (e) => { e.stopPropagation(); toggleQuickAddMenu(); });
}
if (leftFocusBtn) {
  leftFocusBtn.addEventListener('click', focusCameraOnSelection);
}
if (quickAddMenu) {
  quickAddMenu.querySelectorAll('.qa-item').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const kind = btn.dataset.qaAdd;
      closeQuickAddMenu();
      if (kind === 'decal') { if (decalFileInput) decalFileInput.click(); return; }
      addPrimitive(kind);
    });
  });
}
window.addEventListener('click', closeQuickAddMenu);

const MODE_NAMES = {
  translate: 'Mover (G)',
  rotate: 'Rotar (R)',
  scale: 'Escalar (S)',
  edit: 'Edición (Caras / Tab)',
  rig: 'Huesos & Pose',
  sculpt: 'Esculpir (Pincel)',
  hair: 'Dibujar Pelo',
  spline: 'Curva / Spline'
};

// --- Huesos: ponerle un esqueleto a un "mono", moverlo y mandarlo al video ---
// Una figura con esqueleto guarda en entry.rig: { on, bones, pose, keys, attach }
//   on      = esta activado (la malla se dobla)
//   bones   = articulaciones, en las medidas propias de la figura
//   pose    = como esta parado ahora; keys = poses guardadas de "Mi movimiento"
//   attach  = piezas sueltas del mismo grupo (ojos, gorro...) y que hueso siguen
// entry._rig es lo calculado (no se guarda): la malla sin doblar, la doblada y
// cuanto obedece cada vertice. Al editar o esculpir se vuelve a la malla sin
// doblar, y al salir se recalcula solo.
const rigRow = document.getElementById('rigRow');
const rigStatusLabel = document.getElementById('rigStatusLabel');
const rigMoveSelect = document.getElementById('rigMoveSelect');
const rigPlayBtn = document.getElementById('rigPlayBtn');
const rigSymX = document.getElementById('rigSymX');

let rigEntryId = null;
let selectedRigBone = null;
let rigAddJointMode = false;
let rigPlay = null;   // { name, start }
let rigDrag = null;

const rigEntry = () => (rigEntryId != null ? sceneObjects.get(rigEntryId) || null : null);
const hasRig = (entry) => !!(entry && entry.rig);
// Un modelo importado sin el reparto de su archivo (por ejemplo, uno traido
// antes de que 3DPro lo guardara) calcula los pesos por la forma, y el brazo se
// puede llevar la ropa. No se puede arreglar solo: el dato esta en el archivo.
const lacksFileWeights = (entry) => !!(entry && entry.kind === 'model' && entry.rig && !entry.rig.file);
const REIMPORT_MSG = 'Ojo: esta figura no trae el reparto de huesos de su archivo y el brazo puede arrastrar el cuerpo. Bórrala y vuelve a importar el archivo.';
// Copia para deshacer y guardar. El reparto del archivo es grande y nunca
// cambia, asi que las copias comparten el mismo.
function copyRig({ file, ...rest }) { return { ...JSON.parse(JSON.stringify(rest)), ...(file ? { file } : {}) }; }

// --- calculo ---
function rigScaleOf(entry) { return entry.mesh.scale; }

// Huesos y poses guardadas, ya con la escala de la figura aplicada.
function rigBody(entry) {
  const s = rigScaleOf(entry).toArray(), mul = v => v && v.map((x, k) => x * s[k]);
  return {
    bones: entry.rig.bones.map(b => ({ ...b, pos: mul(b.pos), tip: mul(b.tip), fill: (b.fill || []).map(s => s.map(mul)) })),
    keys: entry.rig.keys.map(k => ({ q: k.q, p: mul(k.p) }))
  };
}
function rigPoseBody(entry) {
  const s = rigScaleOf(entry).toArray(), p = entry.rig.pose || emptyPose();
  return { q: p.q, p: p.p.map((x, k) => x * s[k]) };
}
function setRigPose(entry, bodyPose) {
  const s = rigScaleOf(entry).toArray(), pose = clonePose(bodyPose);
  pose.p = pose.p.map((x, k) => x / (s[k] || 1));
  entry.rig.pose = pose;
}

// Ejes de la figura sin su escala: el espacio donde viven los huesos.
function rigBodyMatrix(entry) {
  entry.mesh.updateWorldMatrix(true, false);
  const s = rigScaleOf(entry);
  return entry.mesh.matrixWorld.clone().scale(new THREE.Vector3(1 / (s.x || 1), 1 / (s.y || 1), 1 / (s.z || 1)));
}

// Piezas sueltas que acompañan al cuerpo: las del mismo grupo.
function rigPieces(entry) {
  const parent = entry.parentId != null ? sceneObjects.get(entry.parentId) : null;
  return Array.from(sceneObjects.values()).filter(e => e.id !== entry.id && !isLightKind(e.kind) &&
    (e.parentId === entry.id || (parent && !isGenerator(parent) && e.parentId === parent.id && !hasRig(e))));
}

function syncRigAttach(entry) {
  const rig = entry.rig, known = new Map(rig.attach.map(a => [a.id, a])), pieces = rigPieces(entry);
  const inv = rigBodyMatrix(entry).invert(), bones = rigBody(entry).bones, mats = entry._rig ? entry._rig.mats : null;
  rig.attach = pieces.map(p => {
    if (known.has(p.id)) return known.get(p.id);
    const c = entryWorldBox(p).getCenter(new THREE.Vector3()).applyMatrix4(inv);
    // Si el mono ya esta en una pose, se busca el hueso donde esta ahora.
    if (mats) {
      let best = 0, d = Infinity;
      mats.forEach((m, i) => {
        const r = c.clone().applyMatrix4(m.clone().invert());
        const q = distToBone(bones, i, r.toArray());
        if (q < d) { d = q; best = i; }
      });
      return { id: p.id, key: bones[best].key };
    }
    return { id: p.id, key: bones[nearestBone(bones, c.toArray())].key };
  });
}

const rigCache = new Map(); // los ultimos calculos, para que deshacer sea inmediato
function rigCompute(entry) {
  const geo = entry.mesh.geometry, s = rigScaleOf(entry), P = geo.attributes.position.array, bones = rigBody(entry).bones;
  let hash = 0;
  for (let i = 0; i < P.length; i++) hash = (hash * 31 + Math.round(P[i] * 100)) | 0;
  if (geo.index) for (let i = 0; i < geo.index.count; i++) hash = (hash * 31 + geo.index.getX(i)) | 0;
  const key = `${hash}|${P.length}|${s.toArray().map(v => v.toFixed(4))}|${bones.map(b => b.key + b.pos.map(v => v.toFixed(2)) + (b.tip || []).map(v => v.toFixed(2))).join(';')}`;
  let hit = rigCache.get(key);
  if (hit && hit.file !== entry.rig.file) hit = null;
  if (!hit) {
    if (!geo.boundingBox) geo.computeBoundingBox();
    const size = geo.boundingBox.getSize(new THREE.Vector3()).multiply(s);
    // Un modelo importado trae su propio reparto; si no, se calcula por la forma.
    const own = entry.rig.file ? fileWeights(geo, entry.rig.file, bones) : null;
    const src = own ? geo.clone().setAttribute('rigW', own) : geo;
    const dense = densify(src, s, Math.max(Math.abs(size.x), Math.abs(size.y), Math.abs(size.z)) / 24);
    if (src !== geo) src.dispose();
    const body = new Float32Array(dense.attributes.position.array);
    for (let i = 0; i < body.length; i += 3) { body[i] *= s.x; body[i + 1] *= s.y; body[i + 2] *= s.z; }
    hit = { dense, rest: { position: dense.attributes.position.array, normal: dense.attributes.normal.array }, skin: own ? topWeights(dense.attributes.rigW) : computeWeights(body, bones), file: entry.rig.file };
    dense.deleteAttribute('rigW');
    rigCache.set(key, hit);
    if (rigCache.size > 4) rigCache.delete(rigCache.keys().next().value);
  }
  return hit;
}

// Pasa a mostrar la malla doblada. `atRest`: las piezas sueltas estan todavia
// en su lugar de reposo (y no en el de la pose guardada).
function showRig(entry, atRest = false) {
  if (!hasRig(entry) || !entry.rig.on || entry._rig) return;
  const c = rigCompute(entry), bones = rigBody(entry).bones;
  const base = entry.mesh.geometry, geo = c.dense.clone();
  entry._rig = { base, geo, rest: c.rest, skin: c.skin, mats: skinMatrices(bones, atRest ? null : rigPoseBody(entry)) };
  entry.mesh.geometry = geo;
  syncRigAttach(entry);
  applyRigPose(entry);
}

// Vuelve a la malla sin doblar (para editarla), con sus piezas en reposo.
function hideRig(entry) {
  if (!entry._rig) return;
  applyRigPose(entry, emptyPose());
  const rt = entry._rig;
  entry._rig = null;
  if (entry.mesh.geometry === rt.geo) entry.mesh.geometry = rt.base;
  rt.geo.dispose();
}
function hideAllRigs() { sceneObjects.forEach(hideRig); }
function showAllRigs() { sceneObjects.forEach(e => showRig(e, true)); }

function applyRigPose(entry, bodyPose, live = false) {
  const rt = entry._rig;
  if (!rt) return;
  const bones = rigBody(entry).bones, mats = skinMatrices(bones, bodyPose || rigPoseBody(entry)), body = rigBodyMatrix(entry), inv = body.clone().invert();
  entry.rig.attach.forEach(a => {
    const piece = sceneObjects.get(a.id), k = bones.findIndex(b => b.key === a.key);
    if (!piece || k < 0) return;
    piece.mesh.updateWorldMatrix(true, false);
    const now = inv.clone().multiply(piece.mesh.matrixWorld), last = rt.last && rt.last.get(a.id);
    // Donde va en reposo; si la movieron a mano, vale el lugar nuevo.
    const rest = last && now.elements.every((v, i) => Math.abs(v - last.set.elements[i]) < 1e-4) ? last.rest : rt.mats[k].clone().invert().multiply(now);
    const next = mats[k].clone().multiply(rest);
    new THREE.Matrix4().copy(piece.mesh.parent.matrixWorld).invert().multiply(body).multiply(next).decompose(piece.mesh.position, piece.mesh.quaternion, piece.mesh.scale);
    piece.mesh.updateWorldMatrix(true, true);
    (rt.last || (rt.last = new Map())).set(a.id, { set: next, rest });
  });
  rt.mats = mats;
  deform(rt.geo, rt.rest, rt.skin, mats, rigScaleOf(entry));
  if (live) {
    if (!rt.geo.boundingSphere) rt.geo.computeBoundingSphere();
    rt.geo.boundingSphere.radius = Math.max(rt.geo.boundingSphere.radius, 1e5); // en movimiento no se recorta de la vista
  } else {
    rt.geo.computeBoundingBox();
    rt.geo.computeBoundingSphere();
  }
}

// La malla doblada pasa a ser la figura y el esqueleto se va.
function bakeRig(entry) {
  if (!hasRig(entry)) return;
  if (entry._rig) { if (entry.mesh.geometry === entry._rig.geo) entry._rig.base.dispose(); entry._rig = null; }
  entry.rig = null;
  entry.sculpted = true;
  entry.primParams = undefined;
}

// Si otra herramienta cambio la malla mientras estaba doblada (un corte, un
// booleano), lo que se ve es lo que queda: el esqueleto ya no le corresponde.
function dropStaleRigs() {
  sceneObjects.forEach(e => {
    if (!e._rig || e.mesh.geometry === e._rig.geo) return;
    e._rig.base.dispose();
    e._rig = null;
    e.rig = null;
    showToast('La figura cambió de forma: ponle el esqueleto de nuevo en Huesos.', 'info');
    updateRigUI();
  });
}

// --- bolitas y palitos ---
const rigOverlay = new THREE.Group();
rigOverlay.userData.isEditorOverlay = true;
rigOverlay.matrixAutoUpdate = false;
rigOverlay.visible = false;
scene.add(rigOverlay);
const rigProxy = new THREE.Object3D(); // lo que agarra el gizmo de girar
rigOverlay.add(rigProxy);
const rigBallGeo = new THREE.SphereGeometry(1, 18, 14);
const rigLines = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xffffff, depthTest: false, transparent: true, opacity: 0.75 }));
rigLines.renderOrder = 19;
rigLines.frustumCulled = false;
rigLines.raycast = () => {};
rigOverlay.add(rigLines);
let rigBalls = [];

function shownRigPose(entry) {
  if (!entry.rig.on) return null;
  return rigPlay && entry.id === rigEntryId ? movePoseOf(entry) : rigPoseBody(entry);
}

function rebuildRigOverlay() {
  rigBalls.forEach(b => { b.removeFromParent(); b.material.dispose(); });
  rigBalls = [];
  const entry = rigEntry();
  rigOverlay.visible = toolMode === 'rig' && hasRig(entry);
  if (!hasRig(entry)) return;
  rigBalls = entry.rig.bones.map(b => {
    const m = new THREE.Mesh(rigBallGeo, new THREE.MeshBasicMaterial({ depthTest: false, transparent: true, opacity: 0.95 }));
    m.renderOrder = 20;
    m.raycast = () => {};
    m.userData.rigKey = b.key;
    rigOverlay.add(m);
    return m;
  });
  updateRigOverlay();
}

function updateRigOverlay() {
  const entry = rigEntry();
  if (!rigOverlay.visible || !hasRig(entry)) return;
  const { bones } = rigBody(entry), at = solve(bones, shownRigPose(entry)), body = rigBodyMatrix(entry), pts = [];
  rigOverlay.matrix.copy(body);
  rigOverlay.matrixWorldNeedsUpdate = true;
  bones.forEach((b, i) => {
    const ball = rigBalls[i];
    if (!ball) return;
    ball.position.copy(entry.rig.on ? handlePoint(bones, at, b) : at.get(b.key).pos);
    const on = b.key === selectedRigBone;
    ball.material.color.setHex(on ? 0xff5252 : b.parent == null ? 0xffd54f : 0x00e5ff);
    const px = (on ? 10 : 7.5) * rigPixelSize(ball.position.clone().applyMatrix4(body));
    ball.scale.setScalar(px / (body.getMaxScaleOnAxis() || 1));
    if (b.parent != null) pts.push(at.get(b.parent).pos, at.get(b.key).pos);
    if (b.tip) pts.push(at.get(b.key).pos, new THREE.Vector3().fromArray(b.tip).sub(at.get(b.key).rest).applyQuaternion(at.get(b.key).quat).add(at.get(b.key).pos));
  });
  if (rigLines.geometry.attributes.position && rigLines.geometry.attributes.position.count === pts.length) rigLines.geometry.setFromPoints(pts);
  else { rigLines.geometry.dispose(); rigLines.geometry = new THREE.BufferGeometry().setFromPoints(pts); }
  if (selectedRigBone && !transform.dragging) placeRigProxy(entry, at);
}

// Milimetros que mide un pixel de pantalla a la altura de un punto.
function rigPixelSize(world) {
  const cam = activeCamera, hpx = renderer.domElement.clientHeight || 600;
  if (cam.isOrthographicCamera) return (cam.top - cam.bottom) / (cam.zoom || 1) / hpx;
  const depth = Math.max(1, -world.clone().applyMatrix4(cam.matrixWorldInverse).z);
  return 2 * depth * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) / (cam.zoom || 1) / hpx;
}

function placeRigProxy(entry, at) {
  const s = at.get(selectedRigBone);
  if (!s) return;
  rigProxy.position.copy(s.pos);
  rigProxy.quaternion.copy(s.quat);
}

function selectRigBone(key) {
  selectedRigBone = key;
  const entry = rigEntry();
  if (key == null || !hasRig(entry) || toolMode !== 'rig') { transform.detach(); }
  else {
    updateRigOverlay();
    transform.setMode(entry.rig.on ? 'rotate' : 'translate');
    transform.attach(rigProxy);
  }
  updateRigUI();
}

// El gizmo movio el proxy: pasarlo al hueso.
function onRigGizmoChange() {
  const entry = rigEntry();
  if (!hasRig(entry) || !selectedRigBone || !transform.dragging) return;
  if (!entry.rig.on) { moveRigJoint(entry, selectedRigBone, rigProxy.position); updateRigOverlay(); return; }
  const { bones } = rigBody(entry), pose = clonePose(rigPoseBody(entry)), bone = bones.find(b => b.key === selectedRigBone);
  const up = bone.parent != null ? solve(bones, pose).get(bone.parent).quat : new THREE.Quaternion();
  pose.q[bone.key] = up.clone().invert().multiply(rigProxy.quaternion).normalize().toArray();
  setRigPose(entry, pose);
  applyRigPose(entry);
  updateRigOverlay();
}

// Acomodar una articulacion antes de activar (con su par del otro lado).
function moveRigJoint(entry, key, bodyPos) {
  const s = rigScaleOf(entry).toArray(), bones = entry.rig.bones, bone = bones.find(b => b.key === key);
  const next = bodyPos.toArray().map((v, k) => v / (s[k] || 1));
  const shift = (b, d) => {
    const add = p => p.map((v, k) => v + d[k]);
    b.pos = add(b.pos);
    if (b.tip) b.tip = add(b.tip);
    if (b.fill) b.fill = b.fill.map(s => s.map(add));
  };
  const d = next.map((v, k) => v - bone.pos[k]);
  const other = rigSymX.checked && mirrorKey(key) ? bones.find(b => b.key === mirrorKey(key)) : null;
  shift(bone, d);
  if (other) {
    const cx = (bones.find(b => b.parent == null) || bone).pos[0];
    shift(other, [2 * cx - bone.pos[0] - other.pos[0], bone.pos[1] - other.pos[1], bone.pos[2] - other.pos[2]]);
  }
}

// --- tocar y arrastrar las bolitas ---
function rigBallAt(clientX, clientY, type) {
  const entry = rigEntry();
  if (!hasRig(entry) || !rigOverlay.visible) return null;
  const { rect, cam } = getPointerRayContext(clientX, clientY);
  cam.updateMatrixWorld();
  let best = null, reach = type === 'mouse' ? 13 : 24;
  rigBalls.forEach(b => {
    const p = b.position.clone().applyMatrix4(rigOverlay.matrix).project(cam);
    const d = Math.hypot(rect.left + (p.x + 1) / 2 * rect.width - clientX, rect.top + (1 - p.y) / 2 * rect.height - clientY);
    if (d < reach) { reach = d; best = b; }
  });
  return best;
}

function rigPointOnPlane(clientX, clientY, plane) {
  const { rect, cam } = getPointerRayContext(clientX, clientY);
  pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, cam);
  return raycaster.ray.intersectPlane(plane, new THREE.Vector3());
}

wrap.addEventListener('pointerdown', (e) => {
  if (toolMode !== 'rig' || rigAddJointMode || rigDrag || e.button !== 0 || !e.isPrimary || e.target !== renderer.domElement) return;
  const ball = rigBallAt(e.clientX, e.clientY, e.pointerType);
  if (!ball) return;
  // La bolita gana: ni el gizmo ni el giro de la vista ven este toque.
  e.stopPropagation();
  e.preventDefault();
  stopRigPlay();
  const { cam } = getPointerRayContext(e.clientX, e.clientY), world = ball.position.clone().applyMatrix4(rigOverlay.matrix);
  const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(cam.getWorldDirection(new THREE.Vector3()), world);
  const hit = rigPointOnPlane(e.clientX, e.clientY, plane) || world.clone();
  rigDrag = { id: e.pointerId, key: ball.userData.rigKey, plane, grab: world.clone().sub(hit), x: e.clientX, y: e.clientY, slop: e.pointerType === 'mouse' ? 3 : 7, moved: false };
  orbit.enabled = false;
}, { capture: true });

window.addEventListener('pointermove', (e) => {
  if (!rigDrag || e.pointerId !== rigDrag.id) return;
  const entry = rigEntry();
  if (!hasRig(entry)) return;
  if (!rigDrag.moved) {
    if (Math.hypot(e.clientX - rigDrag.x, e.clientY - rigDrag.y) < rigDrag.slop) return;
    rigDrag.moved = true;
    selectRigBone(null);
    selectedRigBone = rigDrag.key;
  }
  const p = rigPointOnPlane(e.clientX, e.clientY, rigDrag.plane);
  if (!p) return;
  p.add(rigDrag.grab).applyMatrix4(rigOverlay.matrix.clone().invert());
  if (entry.rig.on) {
    setRigPose(entry, dragBone(rigBody(entry).bones, rigPoseBody(entry), rigDrag.key, p));
    applyRigPose(entry);
  } else moveRigJoint(entry, rigDrag.key, p);
  updateRigOverlay();
});
function endRigDrag(e) {
  if (!rigDrag || e.pointerId !== rigDrag.id) return;
  const d = rigDrag;
  rigDrag = null;
  orbit.enabled = true;
  selectRigBone(d.key);
  if (d.moved) pushHistory();
}
window.addEventListener('pointerup', endRigDrag);
window.addEventListener('pointercancel', endRigDrag);

// "Añadir punto": un hueso mas (una cola, una oreja), por dentro de la figura.
function handleRigModePick(clientX, clientY) {
  const entry = rigEntry();
  if (!rigAddJointMode || !entry) return false;
  const { rect, cam } = getPointerRayContext(clientX, clientY);
  pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, cam);
  const front = raycaster.intersectObject(entry.mesh, false)[0];
  if (!front) return false;
  const dir = raycaster.ray.direction.clone();
  raycaster.set(front.point.clone().addScaledVector(dir, 1e5), dir.negate());
  const back = raycaster.intersectObject(entry.mesh, false)[0];
  const p = entry.mesh.worldToLocal(back ? front.point.clone().add(back.point).multiplyScalar(0.5) : front.point.clone());
  if (!hasRig(entry)) entry.rig = { on: false, bones: [], pose: null, keys: [], attach: [] };
  const bones = entry.rig.bones;
  const n = bones.reduce((m, b) => Math.max(m, /^x\d+$/.test(b.key) ? +b.key.slice(1) : 0), 0) + 1;
  const parent = bones.length ? (bones.some(b => b.key === selectedRigBone) ? selectedRigBone : bones[0].key) : null;
  bones.push({ key: 'x' + n, name: 'Punto ' + n, bone: 'Punto' + n, parent, pos: p.toArray(), tip: null });
  selectedRigBone = 'x' + n;
  rebuildRigOverlay();
  updateRigUI();
  pushHistory();
  return true;
}

// --- entrar y salir ---
// Que figura lleva el esqueleto: la elegida, o el cuerpo de su grupo.
function rigBodyFor(id) {
  const entry = sceneObjects.get(id);
  if (!entry) return null;
  if (hasRig(entry)) return entry;
  const volume = e => { const s = entryWorldBox(e).getSize(new THREE.Vector3()); return s.x * s.y * s.z; };
  const parent = entry.kind === 'null' ? entry : (entry.parentId != null ? sceneObjects.get(entry.parentId) : null);
  if (!parent || isGenerator(parent)) return isSolidBooleanCandidate(entry) ? entry : null;
  const mates = Array.from(sceneObjects.values()).filter(e => e.parentId === parent.id && isSolidBooleanCandidate(e));
  const rigged = mates.find(hasRig);
  if (rigged) return rigged;
  const largest = mates.sort((a, b) => volume(b) - volume(a))[0] || null;
  return isSolidBooleanCandidate(entry) && largest && volume(entry) > volume(largest) * 0.25 ? entry : largest;
}

function enterRigMode(entry) {
  const body = entry ? rigBodyFor(entry.id) : null;
  if (!body) {
    showToast('Toca primero tu mono. Si no tienes, usa Agregar > Mono listo.', 'info');
    return false;
  }
  if (isLocked(body)) { showToast('Está bloqueado: desbloquéalo con el candado.', 'info'); return false; }
  rigEntryId = body.id;
  selectedRigBone = null;
  rigAddJointMode = false;
  if (body._rig) syncRigAttach(body);
  if (lacksFileWeights(body) && body.rig.on) showToast(REIMPORT_MSG, 'error');
  return true;
}

function exitRigMode() {
  stopRigPlay();
  transform.detach();
  rigDrag = null;
  rigAddJointMode = false;
  selectedRigBone = null;
  rigOverlay.visible = false;
}

function updateRigUI() {
  if (!rigRow) return;
  const entry = rigEntry(), rig = entry && entry.rig, state = !rig ? 'none' : rig.on ? 'on' : 'fit';
  rigRow.querySelectorAll('[data-rig-state]').forEach(el => { el.style.display = el.dataset.rigState.split(' ').includes(state) ? '' : 'none'; });
  document.getElementById('rigAddJointBtn').classList.toggle('active', rigAddJointMode);
  if (rig) {
    const human = isHuman(rig.bones), names = [...(rig.keys.length > 1 ? [MY_MOVE] : []), ...(human ? MOVES.map(m => m[0]) : [])], cur = rigMoveSelect.value;
    if (Array.from(rigMoveSelect.options).map(o => o.value).join() !== names.join()) {
      rigMoveSelect.replaceChildren(...names.map(n => new Option(n, n)));
      if (names.includes(cur)) rigMoveSelect.value = cur;
    }
    rigMoveSelect.disabled = rigPlayBtn.disabled = !names.length;
    document.getElementById('rigKeyBtn').textContent = `＋ Guardar pose${rig.keys.length ? ` (${rig.keys.length})` : ''}`;
    document.getElementById('rigKeysClearBtn').style.display = state === 'on' && rig.keys.length ? '' : 'none';
  }
  rigPlayBtn.textContent = rigPlay ? '■ Parar' : '▶ Probar';
  rigPlayBtn.classList.toggle('active', !!rigPlay);
  const sel = rig && rig.bones.find(b => b.key === selectedRigBone);
  rigStatusLabel.textContent = state === 'none' ? 'Tu mono de pie, mirando al frente' : lacksFileWeights(entry) ? '⚠ Vuelve a importar su archivo' : sel ? sel.name :
    state === 'fit' ? 'Arrastra la bolita que quedó corrida' : 'Arrastra manos, pies o cabeza';
}

// --- movimiento ---
function movePoseOf(entry) {
  return movePose(rigBody(entry), rigPlay.name, (performance.now() - rigPlay.start) / 1000);
}
function startRigPlay(name) {
  const entry = rigEntry();
  if (!entry || !entry._rig || !name) return;
  selectRigBone(null);
  rigPlay = { name, start: performance.now() };
  updateRigUI();
}
function stopRigPlay() {
  if (!rigPlay) return;
  rigPlay = null;
  const entry = rigEntry();
  if (entry) applyRigPose(entry);
  updateRigOverlay();
  updateRigUI();
}
function tickRig() { // cada cuadro, desde animate()
  if (toolMode !== 'rig') return;
  const entry = rigEntry();
  if (rigPlay && entry && entry._rig) applyRigPose(entry, movePoseOf(entry), true);
  updateRigOverlay();
}

// --- botones ---
// Triangulos del cuerpo y sus piezas, en el espacio de los huesos.
function rigTriangles(entry) {
  const inv = rigBodyMatrix(entry).invert(), out = [], v = new THREE.Vector3();
  const ids = [entry.id, ...rigPieces(entry).flatMap(p => getSubtreeIds(p.id))];
  ids.map(id => sceneObjects.get(id)).filter(e => isSolidBooleanCandidate(e)).forEach(e => {
    e.mesh.updateWorldMatrix(true, false);
    const m = inv.clone().multiply(e.mesh.matrixWorld), P = e.mesh.geometry.attributes.position, idx = e.mesh.geometry.index;
    for (let i = 0, n = idx ? idx.count : P.count; i < n; i++) { v.fromBufferAttribute(P, idx ? idx.getX(i) : i).applyMatrix4(m); out.push(v.x, v.y, v.z); }
  });
  return out;
}

function placeSkeleton(entry) {
  const s = rigScaleOf(entry).toArray(), div = v => v && v.map((x, k) => x / (s[k] || 1));
  const bones = fitHumanoid(rigTriangles(entry)).map(b => ({ ...b, pos: div(b.pos), tip: div(b.tip), fill: b.fill.map(s => s.map(div)) }));
  entry.rig = { on: false, bones, pose: null, keys: [], attach: [], file: entry.rig && entry.rig.file };
}

function activateRig(entry) {
  entry.rig.on = true;
  entry.rig.pose = entry.rig.pose || emptyPose();
  entry.sculpted = true; // la forma queda guardada tal cual, no como "cubo de fabrica"
  showRig(entry, true);
}

const onRigClick = (id, run) => {
  const b = document.getElementById(id);
  if (b) b.addEventListener('click', () => { const entry = rigEntry(); if (entry) run(entry); });
};
const rigChanged = () => { rebuildRigOverlay(); selectRigBone(null); pushHistory(); };

onRigClick('rigQuickBtn', (entry) => {
  rigAddJointMode = false;
  placeSkeleton(entry);
  rigChanged();
  showToast('Esqueleto puesto. Si las bolitas están en su lugar, toca "Activar".', 'success');
});
onRigClick('rigAddJointBtn', () => {
  rigAddJointMode = !rigAddJointMode;
  updateRigUI();
  if (rigAddJointMode) showToast('Toca la figura donde va el hueso nuevo. Sale del que esté elegido.', 'info');
});
onRigClick('rigBindBtn', (entry) => {
  if (!hasRig(entry) || !entry.rig.bones.length) return;
  rigAddJointMode = false;
  activateRig(entry);
  rigChanged();
  if (lacksFileWeights(entry)) showToast(REIMPORT_MSG, 'error');
  else showToast('¡Listo! Arrastra una mano o un pie, o toca "Probar".', 'success');
});
onRigClick('rigAdjustBtn', (entry) => {
  stopRigPlay();
  hideRig(entry);
  entry.rig.on = false;
  rigChanged();
});
onRigClick('rigResetBtn', (entry) => {
  stopRigPlay();
  entry.rig.pose = emptyPose();
  applyRigPose(entry);
  rigChanged();
});
onRigClick('rigKeyBtn', (entry) => {
  stopRigPlay();
  entry.rig.keys.push(clonePose(entry.rig.pose));
  pushHistory();
  updateRigUI();
  if (entry.rig.keys.length > 1) rigMoveSelect.value = MY_MOVE;
  showToast(entry.rig.keys.length > 1 ? 'Pose guardada. Toca "Probar" para ver tu movimiento.' : 'Primera pose guardada. Cambia la postura y guarda otra.', 'success');
});
onRigClick('rigKeysClearBtn', (entry) => {
  stopRigPlay();
  entry.rig.keys = [];
  pushHistory();
  updateRigUI();
});
onRigClick('rigBakeBtn', (entry) => {
  stopRigPlay();
  bakeRig(entry);
  setMode(lastObjectTransformMode);
  pushHistory();
  showToast('La pose quedó fija y el mono ya no tiene huesos.', 'success');
});
onRigClick('rigClearBtn', (entry) => {
  stopRigPlay();
  hideRig(entry);
  entry.rig = null;
  rigChanged();
});
onRigClick('rigVideoBtn', (entry) => { stopRigPlay(); exportMonoForVideo(entry); });
rigPlayBtn.addEventListener('click', () => { if (rigPlay) stopRigPlay(); else startRigPlay(rigMoveSelect.value); });
rigMoveSelect.addEventListener('change', () => { if (rigPlay) startRigPlay(rigMoveSelect.value); });
document.getElementById('rigExitBtn').addEventListener('click', () => setMode(lastObjectTransformMode));

// --- exportar con esqueleto ---
// Lo que necesita el exportador GLB para una figura que se mueve con huesos
// (el cuerpo, o una pieza suelta pegada a un hueso). null = figura normal.
const rigExportCache = new Map();
let animExport = null; // lo que se movio en la linea de tiempo, mientras se exporta
function rigSkinForExport(entry) {
  let owner = entry._rig ? entry : null, bone = -1, unit = null;
  if (!owner) {
    for (const e of sceneObjects.values()) {
      if (!e._rig) continue;
      for (let cur = entry; cur; cur = cur.parentId != null ? sceneObjects.get(cur.parentId) : null) {
        const a = e.rig.attach.find(x => x.id === cur.id);
        if (a) { owner = e; unit = cur; bone = e.rig.bones.findIndex(b => b.key === a.key); break; }
      }
      if (owner) break;
    }
  }
  // un mechon dibujado obedece a lo mismo que la pieza donde nace
  if (!owner && entry.kind === 'hair' && sceneObjects.has(entry.hairHost)) {
    const host = sceneObjects.get(entry.hairHost);
    if (host._rig) { owner = host; bone = fur.boneOf(entry); }
    else for (const e of sceneObjects.values()) {
      const a = e._rig && e.rig.attach.find(x => x.id === host.id);
      if (a) { owner = e; bone = e.rig.bones.findIndex(b => b.key === a.key); break; }
    }
    if (bone < 0) owner = null;
  }
  if (!owner) return null;
  const body = rigBodyMatrix(owner);
  if (!rigExportCache.has(owner.id)) {
    const rigged = rigBody(owner), bones = rigged.bones, prefix = 'mixamorig' + (rigExportCache.size || '') + ':';
    const turn = new THREE.Quaternion(), pos = new THREE.Vector3(), scl = new THREE.Vector3();
    body.decompose(pos, turn, scl);
    const back = turn.clone().invert(), world = p => new THREE.Vector3().fromArray(p).applyMatrix4(body).toArray();
    const frame = (t, pose) => ({
      t, root: world(bones[0].pos.map((v, k) => v + pose.p[k])),
      q: bones.map(b => turn.clone().multiply(new THREE.Quaternion().fromArray(pose.q[b.key] || [0, 0, 0, 1])).multiply(back).toArray())
    });
    const clips = [];
    if (rigged.keys.length > 1) clips.push({ name: MY_MOVE, frames: clipFrames(rigged).map(f => frame(f.t, f.pose)) });
    const now = rigPoseBody(owner);
    if (!isRestPose(now)) clips.push({ name: 'Mi pose', frames: [frame(0, now), frame(1, now)] });
    // la linea de tiempo: la pose de cada cuadro y la figura entera en su lugar (va primera)
    const unit = animExport && animExport.unitOf(owner);
    if (unit) {
      const s = rigScaleOf(owner).toArray(), top = Math.max(0, bones.findIndex(b => !b.parent));
      const move = new THREE.Vector3(), rot = new THREE.Quaternion(), size = new THREE.Vector3();
      clips.unshift({ name: 'Animación', frames: animExport.times.map((t, i) => {
        const pose = unit.poses[i], f = frame(t, { q: pose.q, p: pose.p.map((x, k) => x * s[k]) });
        unit.deltas[i].decompose(move, rot, size);
        f.root = new THREE.Vector3().fromArray(f.root).applyMatrix4(unit.deltas[i]).toArray();
        f.q[top] = rot.clone().multiply(new THREE.Quaternion().fromArray(f.q[top])).toArray();
        f.s = size.toArray();
        return f;
      }) });
    }
    rigExportCache.set(owner.id, { bones: bones.map(b => ({ name: prefix + b.bone, parent: bones.findIndex(q => q.key === b.parent), pos: world(b.pos) })), clips });
  }
  const rig = rigExportCache.get(owner.id);
  if (entry === owner) {
    const rest = new THREE.BufferGeometry();
    rest.setAttribute('position', new THREE.BufferAttribute(owner._rig.rest.position, 3));
    rest.setAttribute('normal', new THREE.BufferAttribute(owner._rig.rest.normal, 3));
    if (owner._rig.geo.attributes.uv) rest.setAttribute('uv', owner._rig.geo.attributes.uv);
    return { rig, geometry: rest, matrix: owner.mesh.matrixWorld.clone(), index: owner._rig.skin.index, weight: owner._rig.skin.weight };
  }
  // Pieza suelta: vuelve a su lugar de reposo y obedece a un solo hueso.
  const geometry = entry.mesh.geometry, n = geometry.attributes.position.count, index = new Uint16Array(n * 4), weight = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { index[i * 4] = bone; weight[i * 4] = 1; }
  entry.mesh.updateWorldMatrix(true, false);
  const matrix = body.clone().multiply(owner._rig.mats[bone].clone().invert()).multiply(body.clone().invert()).multiply(entry.mesh.matrixWorld);
  return { rig, geometry, matrix, index, weight };
}

function exportMonoForVideo(entry) {
  const ids = [entry.id, ...rigPieces(entry).flatMap(p => getSubtreeIds(p.id))];
  const group = entry.parentId != null ? sceneObjects.get(entry.parentId) : null;
  exportToGLB(new Map(ids.map(id => [id, sceneObjects.get(id)])), baseName(getOutlinerDisplayName(group || entry)));
}

// --- monos para empezar ---
// El cuerpo del "Mono listo" sale de las mismas extrusiones que enseña la guia.
function monoCubeGeometry() {
  return new THREE.BoxGeometry(66, 66, 40, 3, 3, 1);
}
function buildMonoGeometry() {
  let geo = monoCubeGeometry(), sel = null;
  const pick = (nx, ny, nz, best) => {
    const list = buildFaceGroups(geo).groups.filter(g => g.normal.x * nx + g.normal.y * ny + g.normal.z * nz > 0.9);
    sel = new Set([list.sort((a, b) => best(b) - best(a))[0].id]);
  };
  const step = (fn, ...a) => { const r = fn(geo, sel, ...a, true); geo.dispose(); geo = r.geometry; sel = r.selectedGroupIds; };
  pick(0, -1, 0, g => g.center.x); step(extrudeSelectedFaces, 42); step(extrudeSelectedFaces, 14); // piernas
  pick(0, 0, 1, g => g.center.x - g.center.y * 10); step(extrudeSelectedFaces, 12);  // pies
  pick(1, 0, 0, g => g.center.y); step(scaleSelectedFaces, 0.82); step(extrudeSelectedFaces, 56); // brazos
  pick(0, 1, 0, g => -Math.abs(g.center.x)); step(extrudeSelectedFaces, 8);           // cuello
  step(extrudeSelectedFaces, 6); step(scaleSelectedFaces, 2.1);                      // cabeza
  step(extrudeSelectedFaces, 44); step(scaleSelectedFaces, 0.82);
  return geo;
}

function addSolid(geometry, color, position, name, parentId = null) {
  const built = buildObject('cube', color, {});
  built.node.geometry.dispose();
  built.node.geometry = geometry;
  built.node.position.copy(position);
  parentNodeOf(parentId).add(built.node);
  const id = objIdCounter++;
  built.pickMesh.userData.ownerId = id;
  sceneObjects.set(id, { id, kind: 'cube', mesh: built.node, pickMesh: built.pickMesh, visible: true, parentId, sculpted: true, name, collapsed: false });
  return id;
}

function addMono(kind) {
  const at = nextPlacement();
  if (kind === 'mono-cube') {
    // En el aire, para que las piernas lleguen justo al piso.
    selectObject(addSolid(monoCubeGeometry(), 0x4f9d8f, new THREE.Vector3(at.x, 89, at.z), 'Cuerpo'));
  } else {
    const ids = [addSolid(buildMonoGeometry(), 0x4f9d8f, new THREE.Vector3(at.x, 89, at.z), 'Cuerpo')];
    [[-1, 'Ojo der'], [1, 'Ojo izq']].forEach(([s, name]) => ids.push(addSolid(new THREE.SphereGeometry(5.5, 20, 14), 0x1c1c22, new THREE.Vector3(at.x + s * 11, 89 + 72, at.z + 38), name)));
    const gid = createGroupFromIds(ids);
    sceneObjects.get(gid).name = 'Mono';
    selectObject(gid);
  }
  renderLayerList();
  focusCameraOnSelection();
  pushHistory();
}

const MONO_STEPS = [
  ['Pon el cubo', 'Toca <b>Agregar › Cubo para mono</b>. Ya viene con las caras cortadas para sacar brazos y piernas.'],
  ['Entra a Edición', 'Con el cubo elegido, toca la pestaña <b>Edición</b>. Deja marcada <b>Simetría X</b>: lo que haces en un lado se hace en el otro.'],
  ['Piernas', 'Gira la vista para verlo por abajo. Toca <b>una cara de la orilla</b>, pon <b>Dist en 42</b> y toca <b>Extruir</b>. Salen las dos piernas. Baja a 14 y extruye otra vez.'],
  ['Pies', 'Toca la cara de adelante <b>de más abajo</b> y extruye 12.'],
  ['Brazos', 'Toca la cara <b>de arriba del costado</b> toca <b>Esc−</b> para que salga más delgado y extruye 56.'],
  ['Cuello y cabeza', 'Toca la cara <b>del centro de arriba</b>. Extruye 8 para el cuello y 6 más. Toca <b>Esc+</b> cuatro veces para ensanchar, y extruye 44 para la cabeza.'],
  ['Ojos y gorro (si quieres)', 'Agrega esferas y ponlas en la cara. Marca todo y toca <b>Agrupar</b>: después siguen a la cabeza solas.'],
  ['Esqueleto', 'Toca tu mono, abre la pestaña <b>Huesos</b> y toca <b>Poner esqueleto</b>. Si una bolita quedó corrida, arrástrala.'],
  ['¡A moverlo!', 'Toca <b>Activar</b>. Arrastra una mano o un pie, o elige un movimiento y toca <b>Probar</b>.'],
  ['Al editor de video', 'Toca <b>Para el video</b>: baja un archivo .glb. Ábrelo en tu editor y elige ahí el movimiento.']
];
let monoStep = 0;
const monoGuide = document.getElementById('monoGuide');
function showMonoGuide(step) {
  if (step == null) { monoGuide.style.display = 'none'; return; }
  monoStep = Math.max(0, Math.min(MONO_STEPS.length - 1, step));
  monoGuide.style.display = 'block';
  document.getElementById('monoGuideTitle').textContent = `${monoStep + 1} de ${MONO_STEPS.length} · ${MONO_STEPS[monoStep][0]}`;
  document.getElementById('monoGuideText').innerHTML = MONO_STEPS[monoStep][1];
  document.getElementById('monoGuidePrev').disabled = monoStep === 0;
  document.getElementById('monoGuideNext').textContent = monoStep === MONO_STEPS.length - 1 ? 'Terminar' : 'Siguiente';
}
document.getElementById('monoGuidePrev').addEventListener('click', () => showMonoGuide(monoStep - 1));
document.getElementById('monoGuideNext').addEventListener('click', () => showMonoGuide(monoStep === MONO_STEPS.length - 1 ? null : monoStep + 1));
document.getElementById('monoGuideClose').addEventListener('click', () => showMonoGuide(null));

// --- Edit Mode (Caras / Quads / Extrusión / Inset) ---
const editRow = document.getElementById('editRow');
const editExtrudeBtn = document.getElementById('editExtrudeBtn');
const editMoveBtn = document.getElementById('editMoveBtn');
const editRotateBtn = document.getElementById('editRotateBtn');
const editSizeBtn = document.getElementById('editSizeBtn');
const editInsetBtn = document.getElementById('editInsetBtn');
const editBevelBtn = document.getElementById('editBevelBtn');
const editMoreMenuBtn = document.getElementById('editMoreMenuBtn');
const editContextMenu = document.getElementById('editContextMenu');
const editModePointBtn = document.getElementById('editModePointBtn');
const editModeEdgeBtn = document.getElementById('editModeEdgeBtn');
const editModeFaceBtn = document.getElementById('editModeFaceBtn');
const editPickMode = document.getElementById('editPickMode');
const editPaintBtn = document.getElementById('editPaintBtn');
const editLoopBtn = document.getElementById('editLoopBtn');
const editCutBtn = document.getElementById('editCutBtn');
const editSmooth = document.getElementById('editSmooth');
const editSubdivBtn = document.getElementById('editSubdivBtn');
const editDeleteFaceBtn = document.getElementById('editDeleteFaceBtn');
const editSymX = document.getElementById('editSymX');
const editSelCount = document.getElementById('editSelCount');
const editExitBtn = document.getElementById('editExitBtn');

let editEntryId = null;
let editTopo = null;
let editSelectedGroups = new Set();
let editWireMesh = null;
let editHighlightMesh = null;
let editBorderMesh = null;
let editHoverMesh = null;
let editCutCount = 1;
let editLastHoverPt = null;
let editPickKind = 'face';     // 'face' | 'edge' | 'point'
let editPicked = new Set();    // bordes (id) o puntos (clave) elegidos
let editPointer = null;        // lo ultimo tocado, para "Vuelta"
let editSmoothMesh = null;
let editSurface = null;

function clearEditHover() {
  if (!editHoverMesh) return;
  editHoverMesh.removeFromParent();
  editHoverMesh.traverse?.(o => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) o.material.dispose();
  });
  if (editHoverMesh.geometry) editHoverMesh.geometry.dispose();
  if (editHoverMesh.material) editHoverMesh.material.dispose();
  editHoverMesh = null;
}

function clearEditSmooth() {
  if (!editSmoothMesh) return;
  const owner = editSmoothMesh.parent;
  if (owner) [owner.material].flat().forEach(m => { m.visible = true; });
  editSmoothMesh.removeFromParent();
  editSmoothMesh.geometry.dispose();
  editSmoothMesh = null;
}

function clearEditOverlays() {
  clearEditSmooth();
  clearEditHover();
  if (editWireMesh) {
    editWireMesh.removeFromParent();
    if (editWireMesh.geometry) editWireMesh.geometry.dispose();
    if (editWireMesh.material) editWireMesh.material.dispose();
    editWireMesh = null;
  }
  if (editHighlightMesh) {
    editHighlightMesh.removeFromParent();
    if (editHighlightMesh.geometry) editHighlightMesh.geometry.dispose();
    if (editHighlightMesh.material) editHighlightMesh.material.dispose();
    editHighlightMesh = null;
  }
  if (editBorderMesh) {
    editBorderMesh.removeFromParent();
    if (editBorderMesh.geometry) editBorderMesh.geometry.dispose();
    if (editBorderMesh.material) editBorderMesh.material.dispose();
    editBorderMesh = null;
  }
}

function updateEditSelLabel() {
  if (!editSelCount) return;
  const n = editPickKind === 'face' ? editSelectedGroups.size : editPicked.size;
  const [one, many] = { face: ['cara', 'caras'], edge: ['borde', 'bordes'], point: ['punto', 'puntos'] }[editPickKind];
  editSelCount.textContent = `${n} ${n === 1 ? one : many}`;
}

function refreshEditOverlays(updateGizmo = true) {
  clearEditOverlays();
  if (toolMode !== 'edit' || editEntryId == null) {
    if (updateGizmo && transform.object === editGizmoAnchor) transform.detach();
    updateEditSelLabel();
    return;
  }
  const entry = sceneObjects.get(editEntryId);
  if (!entry || !entry.mesh || !entry.mesh.geometry) {
    if (updateGizmo && transform.object === editGizmoAnchor) transform.detach();
    updateEditSelLabel();
    return;
  }

  editTopo = buildFaceGroups(entry.mesh.geometry);
  editSurface = null;
  const sym = editSymX ? editSymX.checked : true;

  // "Ver suave": se ve la pieza suavizada y encima la malla que se edita.
  if (editSmooth?.checked) {
    let smooth = smoothQuads(entry.mesh.geometry);
    const twice = smooth && smoothQuads(smooth);
    if (twice) { smooth.dispose(); smooth = twice; }
    const material = [entry.mesh.material].flat()[0];
    if (smooth && material) {
      const copy = material.clone();
      editSmoothMesh = new THREE.Mesh(smooth, copy);
      editSmoothMesh.userData.isEditorOverlay = true;
      editSmoothMesh.raycast = () => {};
      entry.mesh.add(editSmoothMesh);
      [entry.mesh.material].flat().forEach(m => { m.visible = false; });
    }
  }

  const wireGeo = buildCleanQuadWireGeometry(editTopo);
  const wireMat = new THREE.LineBasicMaterial({ color: 0x161920, transparent: true, opacity: 0.85, depthTest: true });
  editWireMesh = new THREE.LineSegments(wireGeo, wireMat);
  editWireMesh.userData.isEditorOverlay = true;
  editWireMesh.renderOrder = 10;
  editWireMesh.raycast = () => {};
  entry.mesh.add(editWireMesh);

  if (editPickKind !== 'face') drawEditPicked(entry, sym);
  if (editPickKind === 'face' && editSelectedGroups.size > 0) {
    const hiGeo = buildEditHighlightGeometry(editTopo, editSelectedGroups, sym);
    const hiMat = new THREE.MeshBasicMaterial({
      color: 0x00e5ff,
      transparent: true,
      opacity: 0.56,
      side: THREE.DoubleSide,
      depthTest: true,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2
    });
    editHighlightMesh = new THREE.Mesh(hiGeo, hiMat);
    editHighlightMesh.userData.isEditorOverlay = true;
    editHighlightMesh.renderOrder = 11;
    editHighlightMesh.raycast = () => {};
    entry.mesh.add(editHighlightMesh);

    const bGeo = buildEditSelectionBorderGeometry(editTopo, editSelectedGroups, sym);
    const bMat = new THREE.LineBasicMaterial({ color: 0xffffff, depthTest: true });
    editBorderMesh = new THREE.LineSegments(bGeo, bMat);
    editBorderMesh.userData.isEditorOverlay = true;
    editBorderMesh.renderOrder = 12;
    editBorderMesh.raycast = () => {};
    entry.mesh.add(editBorderMesh);
  }
  updateEditSelLabel();
  if (updateGizmo) syncEditGizmo();
}

function getEditSelectionCenterLocal(entry) {
  if (!entry || !editTopo) return null;
  const set = editSet();
  if (!set.size) return null;
  const at = new Map();
  editTopo.tris.forEach(tr => tr.keys.forEach((k, i) => { if (!at.has(k)) at.set(k, tr.verts[i]); }));
  const keys = new Set();
  if (editPickKind === 'face') {
    set.forEach(gid => {
      const g = editTopo.groups[gid];
      if (g) g.tris.forEach(ti => editTopo.tris[ti].keys.forEach(k => keys.add(k)));
    });
  } else {
    set.forEach(id => id.split('|').forEach(k => keys.add(k)));
  }
  if (!keys.size) return null;
  const box = new THREE.Box3();
  keys.forEach(k => { const v = at.get(k); if (v) box.expandByPoint(v); });
  return box.isEmpty() ? null : box.getCenter(new THREE.Vector3());
}

function syncEditGizmo() {
  if (toolMode !== 'edit' || editEntryId == null || editArmed || editDrag || editGizmoDrag) {
    if (transform.object === editGizmoAnchor) transform.detach();
    return;
  }
  const entry = sceneObjects.get(editEntryId);
  if (!entry || !entry.mesh || !editCount()) {
    if (transform.object === editGizmoAnchor) transform.detach();
    return;
  }
  const centerLocal = getEditSelectionCenterLocal(entry);
  if (!centerLocal) {
    if (transform.object === editGizmoAnchor) transform.detach();
    return;
  }
  entry.mesh.updateWorldMatrix(true, false);
  const worldPos = centerLocal.clone().applyMatrix4(entry.mesh.matrixWorld);
  const worldQuat = entry.mesh.getWorldQuaternion(new THREE.Quaternion());
  editGizmoAnchor.position.copy(worldPos);
  editGizmoAnchor.quaternion.copy(worldQuat);
  editGizmoAnchor.scale.set(1, 1, 1);
  editGizmoAnchor.updateMatrixWorld(true);
  transform.setMode(editGizmoMode);
  if (transform.object !== editGizmoAnchor) transform.attach(editGizmoAnchor);
}

function onEditGizmoStart() {
  const entry = editEntryId != null ? sceneObjects.get(editEntryId) : null;
  if (!entry || !entry.mesh || !editTopo || !editCount()) { editGizmoDrag = null; return; }
  entry.mesh.updateWorldMatrix(true, false);
  const set = editSet();
  const ids = [...set];
  const sym = editSym();
  const centerLocal = getEditSelectionCenterLocal(entry) || new THREE.Vector3();
  const side = Math.sign(centerLocal.x) || 1;
  const linear = new THREE.Matrix3().setFromMatrix4(entry.mesh.matrixWorld);
  const invLinear = linear.clone().invert();
  const meshWorldQuat = entry.mesh.getWorldQuaternion(new THREE.Quaternion());
  const meshWorldQuatInv = meshWorldQuat.clone().invert();
  const worldScale = entry.mesh.getWorldScale(new THREE.Vector3());
  editGizmoDrag = {
    entry,
    mode: editGizmoMode,
    base: entry.mesh.geometry,
    previewGeo: null,
    baseSel: new Set(set),
    pick: editPickKind,
    ids: new Set(ids),
    lists: editLists(ids, side),
    sym,
    side,
    startPos: editGizmoAnchor.position.clone(),
    startQuatInv: editGizmoAnchor.quaternion.clone().invert(),
    startScale: editGizmoAnchor.scale.clone(),
    invLinear,
    meshWorldQuat,
    meshWorldQuatInv,
    mmScale: Math.max(1e-4, (Math.abs(worldScale.x) + Math.abs(worldScale.y) + Math.abs(worldScale.z)) / 3)
  };
  clearEditHover();
}

function onEditGizmoChange() {
  const g = editGizmoDrag;
  if (!g || !transform.dragging) return;
  let op = null;
  let readout = null;
  if (g.mode === 'translate') {
    const worldDelta = editGizmoAnchor.position.clone().sub(g.startPos);
    if (worldDelta.lengthSq() < 1e-8) return;
    const localDelta = worldDelta.clone().applyMatrix3(g.invLinear);
    op = { move: localDelta };
    readout = ['Mover', Math.round(worldDelta.length()), 'mm', false];
  } else if (g.mode === 'scale') {
    const sx = Math.max(0.01, editGizmoAnchor.scale.x / (g.startScale.x || 1));
    const sy = Math.max(0.01, editGizmoAnchor.scale.y / (g.startScale.y || 1));
    const sz = Math.max(0.01, editGizmoAnchor.scale.z / (g.startScale.z || 1));
    op = { scaleVec: new THREE.Vector3(sx, sy, sz) };
    const avgPct = Math.round(((sx + sy + sz) / 3) * 100);
    readout = ['Escalar', avgPct, '%', false];
  } else if (g.mode === 'rotate') {
    const worldDeltaQ = editGizmoAnchor.quaternion.clone().multiply(g.startQuatInv);
    const localQ = g.meshWorldQuatInv.clone().multiply(worldDeltaQ).multiply(g.meshWorldQuat).normalize();
    op = { rotate: localQ };
    const angleDeg = Math.round(2 * Math.acos(Math.max(-1, Math.min(1, localQ.w))) * 180 / Math.PI);
    readout = ['Rotar', angleDeg, '°', false];
  }
  if (!op) return;
  const res = transformVertices(g.base, g.lists, op, { sym: g.sym, side: g.side });
  if (!res) return;
  clearEditOverlays();
  if (g.previewGeo && g.previewGeo !== g.base) g.previewGeo.dispose();
  g.previewGeo = res.geometry;
  g.entry.mesh.geometry = res.geometry;
  const now = (k) => res.moved.get(k) || k;
  const nextSel = g.pick === 'face' ? new Set(g.baseSel)
    : new Set([...g.baseSel].map(id => { const [a, b] = id.split('|'); return b ? edgeId(now(a), now(b)) : now(a); }));
  if (g.pick === 'face') editSelectedGroups = nextSel;
  else editPicked = nextSel;
  refreshEditOverlays(false);
  if (readout) showEditDragBox(readout[0], readout[1], readout[2], readout[3]);
}

function onEditGizmoEnd() {
  const g = editGizmoDrag;
  editGizmoDrag = null;
  if (!g) return;
  if (g.previewGeo && g.previewGeo !== g.base) {
    g.base.dispose();
    g.entry.sculpted = true;
    g.entry.primParams = undefined;
    renderPrimParamsSection(g.entry);
    updateTransformInputs();
    updateHandles(g.entry.id);
    refreshDependentCloners(g.entry.id);
    pushHistory();
  }
  hideEditDragBox();
  syncEditGizmo();
}

function enterEditMode(entry) {
  if (boolBlocksEdit(entry)) return false;
  if (!entry || !isSolidBooleanCandidate(entry)) {
    showToast('Elegí una figura sólida (Cubo, Esfera, Cilindro...) para entrar en Edición.', 'info');
    return false;
  }
  editEntryId = entry.id;
  editSelectedGroups = new Set();
  refreshEditOverlays();
  return true;
}

function exitEditMode() {
  if (typeof closeEditContextMenu === 'function') closeEditContextMenu();
  cancelEditDrag();
  editGizmoDrag = null;
  if (transform.object === editGizmoAnchor) transform.detach();
  armEditDrag(null);
  hideEditDragBox();
  clearEditOverlays();
  editEntryId = null;
  editTopo = null;
  editSelectedGroups = new Set();
  editPicked = new Set();
  editPointer = null;
  updateEditSelLabel();
}

function applyEditResult(res, label) {
  if (!res || editEntryId == null) return false;
  const entry = sceneObjects.get(editEntryId);
  if (!entry || !entry.mesh) return false;
  if (entry.mesh.geometry) entry.mesh.geometry.dispose();
  entry.mesh.geometry = res.geometry;
  entry.sculpted = true;
  entry.primParams = undefined;
  editSelectedGroups = res.selectedGroupIds || new Set();
  refreshEditOverlays();
  renderPrimParamsSection(entry);
  updateTransformInputs();
  updateHandles(entry.id);
  refreshDependentCloners(entry.id);
  pushHistory();
  if (label) showToast(label, 'success');
  return true;
}

function runEditInset() {
  if (toolMode !== 'edit' || editEntryId == null) return;
  const entry = sceneObjects.get(editEntryId);
  if (!entry || !editSelectedGroups.size) { showToast('Tocá al menos una cara para hacer Inset.', 'info'); return; }
  const sym = editSymX ? editSymX.checked : true;
  const res = insetSelectedFaces(entry.mesh.geometry, editSelectedGroups, 5, sym, { inMm: true, worldScale: entry.mesh.getWorldScale(new THREE.Vector3()) });
  applyEditResult(res, 'Inset aplicado');
}

function runEditDelete() {
  if (toolMode !== 'edit' || editEntryId == null) return;
  const entry = sceneObjects.get(editEntryId);
  if (!entry || !editSelectedGroups.size) return;
  const sym = editSymX ? editSymX.checked : true;
  const res = deleteSelectedFaces(entry.mesh.geometry, editSelectedGroups, sym);
  applyEditResult(res, 'Caras borradas');
}

function runEditSubdiv() {
  if (toolMode !== 'edit' || editEntryId == null) return;
  const entry = sceneObjects.get(editEntryId);
  if (!entry) return;
  const smooth = smoothQuads(entry.mesh.geometry);
  if (!smooth) { showToast('La malla ya tiene demasiados polígonos.', 'info'); return; }
  editPicked = new Set();
  hideEditDragBox();
  applyEditResult({ geometry: smooth, selectedGroupIds: new Set() }, 'Subdividida');
}

// ---- Extruir / Mover / Tamaño arrastrando ----
// Como en Blender: se elige la herramienta y la cara sigue al lapiz. Con lapiz o
// mouse, arrastrar desde algo ya elegido lo extruye (o lo mueve, si son bordes
// o puntos) y arrastrar desde algo sin elegir va eligiendo por donde pasa.
// Con el dedo y sin herramienta elegida, arrastrar sigue girando la vista.
const EDIT_OPS = {
  extrude: { name: 'Extruir', unit: 'mm', btn: editExtrudeBtn },
  inset: { name: 'Inset', unit: 'mm', btn: editInsetBtn },
  bevel: { name: 'Biselar', unit: 'mm', btn: editBevelBtn },
  move: { name: 'Mover', unit: 'mm', btn: editMoveBtn },
  rotate: { name: 'Rotar', unit: '°', btn: editRotateBtn },
  size: { name: 'Tamaño', unit: '%', btn: editSizeBtn },
  cut: { name: 'Cortar', unit: '%', btn: editCutBtn },
  paint: { name: 'Pasar', unit: '', btn: editPaintBtn }
};
let editArmed = null;  // herramienta esperando un arrastre
let editDrag = null;   // el arrastre en curso
let editLast = null;   // lo ultimo hecho, para corregir el numero
let editAxis = '';     // Mover y Tamaño: libre o en un eje

const editDragBox = document.createElement('div');
editDragBox.id = 'editDragBox';
editDragBox.innerHTML = '<span></span><input type="number" step="1"><span></span><span class="eje"><button type="button" data-eje="">Libre</button><button type="button" data-eje="x">X</button><button type="button" data-eje="y">Y</button><button type="button" data-eje="z">Z</button></span>';
wrap.appendChild(editDragBox);
const editDragText = editDragBox.children[0];
const editDragInput = editDragBox.querySelector('input');
const editDragUnit = editDragBox.children[2];
const editDragAxes = editDragBox.querySelector('.eje');

function showEditDragBox(text, value, unit, axes) {
  editDragBox.style.display = 'flex';
  editDragText.textContent = text;
  const withValue = value != null;
  // Las flechitas envuelven al campo: se esconde todo junto.
  const field = editDragInput.parentElement === editDragBox ? editDragInput : editDragInput.parentElement;
  field.style.display = editDragUnit.style.display = withValue ? '' : 'none';
  if (withValue) { editDragInput.value = value; editDragUnit.textContent = unit; }
  editDragAxes.style.display = axes ? '' : 'none';
  [...editDragAxes.children].forEach(b => b.classList.toggle('on', b.dataset.eje === editAxis));
}
const showEditOp = (kind, value) => {
  editDragInput.step = (kind === 'inset' || kind === 'bevel') ? '0.5' : '1';
  showEditDragBox(EDIT_OPS[kind].name, value, EDIT_OPS[kind].unit, kind === 'move' || kind === 'size' || kind === 'rotate');
};
function hideEditDragBox() {
  editDragBox.style.display = 'none';
  editLast = null;
}

const editSym = () => (editSymX ? editSymX.checked : true);
const editSurfaceNow = () => (editSurface ||= meshSurface(editTopo));
const editCount = () => (editPickKind === 'face' ? editSelectedGroups.size : editPicked.size);
const editSet = () => (editPickKind === 'face' ? editSelectedGroups : editPicked);

function armEditDrag(kind) {
  editArmed = kind;
  if (kind) editAxis = '';
  if (kind === 'cut') editCutCount = 1;
  else clearEditHover();
  Object.entries(EDIT_OPS).forEach(([k, op]) => op.btn?.classList.toggle('active', k === kind));
  syncEditGizmo();
}
function toggleEditArm(kind) {
  if (toolMode !== 'edit') return;
  if (editPickKind !== 'face' && (kind === 'extrude' || kind === 'inset' || kind === 'bevel')) return;
  if (editPickKind === 'point' && kind === 'cut') return;
  if (editArmed === kind) { armEditDrag(null); hideEditDragBox(); return; }
  armEditDrag(kind);
  editLast = null;
  const hint = kind === 'cut' ? `pasa sobre un borde (${editCutCount} corte · Rueda = cant.)`
    : kind === 'paint' ? 'pasa por encima de lo que quieres elegir'
    : editCount() ? 'arrastra' : 'arrastra desde la pieza';
  showEditDragBox(`${EDIT_OPS[kind].name}: ${hint}`, null, '', kind === 'move' || kind === 'size' || kind === 'rotate');
}

// ---- Que hay bajo el lapiz ----
function editCamera(clientX, clientY) {
  const entry = sceneObjects.get(editEntryId);
  const { rect, cam } = getPointerRayContext(clientX, clientY);
  entry.mesh.updateWorldMatrix(true, false);
  const toScreen = (v) => { // de coordenadas de la pieza a la pantalla
    const p = v.clone().applyMatrix4(entry.mesh.matrixWorld).project(cam);
    return new THREE.Vector2((p.x + 1) * rect.width / 2 + rect.left, (1 - p.y) * rect.height / 2 + rect.top);
  };
  return { entry, rect, cam, toScreen };
}
const segmentT = (p, a, b) => {
  const d = b.clone().sub(a);
  return d.lengthSq() ? Math.max(0, Math.min(1, p.clone().sub(a).dot(d) / d.lengthSq())) : 0;
};

// { group, id, point } de la cara, borde o punto que se toca; null si nada.
function editHit(clientX, clientY) {
  const entry = sceneObjects.get(editEntryId);
  if (!entry || !entry.mesh || !editTopo) return null;
  const { rect, cam, toScreen } = editCamera(clientX, clientY);
  pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, cam);
  const hit = raycaster.intersectObject(entry.mesh, false)[0];
  const at = new THREE.Vector2(clientX, clientY);
  const group = hit && hit.faceIndex != null ? editTopo.triToGroup[hit.faceIndex] : null;
  if (editPickKind === 'face') return group == null ? null : { group, id: group, point: hit.point };
  const surf = editSurfaceNow();
  // Dentro de una cara: lo mas cercano de esa cara. Apenas afuera: lo mas cercano a la vista.
  let best = null, bestDist = group == null ? 18 : Infinity;
  const polys = group == null ? surf.polys : [surf.polys[group]];
  polys.forEach(poly => poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length];
    const a = toScreen(p.v);
    let d, id;
    if (editPickKind === 'point') { d = a.distanceTo(at); id = p.k; }
    else { const b = toScreen(q.v); d = a.clone().lerp(b, segmentT(at, a, b)).distanceTo(at); id = edgeId(p.k, q.k); }
    if (d < bestDist) { bestDist = d; best = { group, id }; }
  }));
  return best;
}

// En mouse: clic reemplaza, Shift+clic alterna, Alt+clic elige vuelta entera.
// En tablet/lápiz (sin Shift): tocar suma o quita. Clic afuera suelta todo.
function handleEditModePick(clientX, clientY, ev = null) {
  if (editEntryId == null) return false;
  const hit = editHit(clientX, clientY);
  const set = editSet();
  if (!hit) {
    set.clear();
    editPointer = null;
    refreshEditOverlays();
    return false;
  }
  const isMouse = !ev || ev.pointerType === 'mouse' || ev.pointerType === '';
  if (ev && ev.altKey && editPickKind !== 'point') {
    editPointer = { x: clientX, y: clientY, id: hit.id };
    if (!ev.shiftKey) set.clear();
    set.add(hit.id);
    selectEditLoop();
    return true;
  }
  if (isMouse && !(ev && ev.shiftKey)) {
    set.clear();
    set.add(hit.id);
    editPointer = { x: clientX, y: clientY, id: hit.id };
  } else {
    if (set.has(hit.id)) set.delete(hit.id);
    else { set.add(hit.id); editPointer = { x: clientX, y: clientY, id: hit.id }; }
  }
  refreshEditOverlays();
  return true;
}

// Lo elegido de bordes y puntos, dibujado encima de la malla.
function drawEditPicked(entry, sym) {
  const surf = editSurfaceNow();
  const at = new Map();
  editTopo.tris.forEach(tr => tr.keys.forEach((k, i) => at.set(k, tr.verts[i])));
  const mirrored = (k) => {
    const [x, y, z] = k.split(',').map(Number);
    return `${-x || 0},${y},${z}`;
  };
  const dots = [], lines = [];
  const push = (list, k) => { const v = at.get(k); if (v) list.push(v.x, v.y, v.z); };
  editPicked.forEach(id => {
    if (editPickKind === 'point') { push(dots, id); if (sym) push(dots, mirrored(id)); return; }
    const e = surf.edges.get(id);
    if (!e) return;
    const pairs = [[e.a, e.b]];
    if (sym && surf.edges.has(edgeId(mirrored(e.a), mirrored(e.b)))) pairs.push([mirrored(e.a), mirrored(e.b)]);
    pairs.forEach(([a, b]) => { push(lines, a); push(lines, b); push(dots, a); push(dots, b); });
  });
  const group = new THREE.Group();
  const geoOf = (data) => new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(data, 3));
  const add = (obj) => { obj.userData.isEditorOverlay = true; obj.raycast = () => {}; obj.renderOrder = 13; group.add(obj); };
  if (editPickKind === 'point') {
    add(new THREE.Points(geoOf([...at.values()].flatMap(v => [v.x, v.y, v.z])), new THREE.PointsMaterial({ color: 0x101216, size: 6, sizeAttenuation: false })));
  }
  if (lines.length) add(new THREE.LineSegments(geoOf(lines), new THREE.LineBasicMaterial({ color: 0x00e5ff, depthTest: false })));
  if (dots.length) add(new THREE.Points(geoOf(dots), new THREE.PointsMaterial({ color: 0x00e5ff, size: 10, sizeAttenuation: false, depthTest: false })));
  group.userData.isEditorOverlay = true;
  group.raycast = () => {};
  entry.mesh.add(group);
  editHighlightMesh = group;
}

// Puntos de cada cosa elegida (para mover y cambiar tamaño).
function editLists(ids, side) {
  if (editPickKind === 'face') {
    return ids.map(i => [...new Set(editTopo.groups[i].tris.flatMap(t => editTopo.tris[t].keys))]);
  }
  const keys = [...new Set(ids.flatMap(id => id.split('|')))];
  const x = (k) => Number(k.split(',')[0]) / 200;
  if (editSym() && keys.every(k => Math.abs(x(k)) > 0.25)) {
    return [keys.filter(k => x(k) * side > 0), keys.filter(k => x(k) * side < 0)].filter(l => l.length);
  }
  return [keys];
}

// ---- Cortar: que borde y a que altura ----
function startEditCut(d) {
  const hit = d.hit;
  if (!hit || hit.group == null) return false;
  const surf = editSurfaceNow();
  const poly = surf.polys[hit.group];
  if (poly.length !== 4) { showToast('Ahí no hay un cuadro para cortar.', 'info'); return false; }
  const { toScreen } = editCamera(d.x, d.y);
  const at = new THREE.Vector2(d.x, d.y);
  let best = null;
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % 4], a = toScreen(p.v), b = toScreen(q.v);
    const t = segmentT(at, a, b), dist = a.clone().lerp(b, t).distanceTo(at);
    if (!best || dist < best.dist) best = { dist, a: p.k, b: q.k, sa: a, sb: b };
  });
  Object.assign(d, best, {
    entry: sceneObjects.get(editEntryId), base: sceneObjects.get(editEntryId).mesh.geometry,
    sym: editSym(), baseSel: new Set(editSelectedGroups), cuts: editCutCount, started: true
  });
  d.value = cutValue(d, d.x, d.y);
  return true;
}
function cutValue(d, x, y) {
  const t = Math.round(segmentT(new THREE.Vector2(x, y), d.sa, d.sb) * 100);
  return Math.abs(t - 50) <= 8 ? 50 : Math.max(5, Math.min(95, t)); // se pega al medio
}

// Prepara las cuentas para pasar del arrastre en pantalla a milimetros.
function startEditDrag(d) {
  if (d.kind === 'paint') { d.started = true; d.px = d.x; d.py = d.y; paintEditAt(d, d.x, d.y); return true; }
  if (d.kind === 'cut') return startEditCut(d);
  const entry = sceneObjects.get(editEntryId);
  if (!entry || !entry.mesh || !editTopo) return false;
  const set = editSet();
  if (!set.size) {
    if (!d.hit) return false;
    set.add(d.hit.id);
  }
  const sym = editSym();
  const ids = [...set];
  const touched = d.hit && set.has(d.hit.id) ? d.hit.id : null;
  const center = new THREE.Vector3(), normal = new THREE.Vector3();
  let side = 1;
  if (editPickKind === 'face') {
    const ref = touched != null ? editTopo.groups[touched] : null;
    const faces = ref ? [ref] : ids.map(i => editTopo.groups[i]);
    faces.forEach(g => { center.add(g.center); normal.add(g.normal); });
    center.divideScalar(faces.length);
    normal.divideScalar(faces.length);
    side = Math.sign((ref || faces[0]).center.x) || 1;
  } else {
    const keys = (touched || ids[0]).split('|');
    const at = new Map();
    editTopo.tris.forEach(tr => tr.keys.forEach((k, i) => at.set(k, tr.verts[i])));
    keys.forEach(k => center.add(at.get(k) || new THREE.Vector3()));
    center.divideScalar(keys.length);
    side = Math.sign(center.x) || 1;
  }

  const { rect, cam, toScreen } = editCamera(d.x, d.y);
  const c2 = toScreen(center);
  const world = center.clone().applyMatrix4(entry.mesh.matrixWorld);
  const onScreen = (v) => {
    const p = v.clone().project(cam);
    return new THREE.Vector2((p.x + 1) * rect.width / 2 + rect.left, (1 - p.y) * rect.height / 2 + rect.top);
  };
  const right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0).normalize();
  const up = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1).normalize();
  const pxPerMm = Math.max(1e-6, onScreen(world.clone().addScaledVector(right, 10)).distanceTo(c2) / 10);
  const linear = new THREE.Matrix3().setFromMatrix4(entry.mesh.matrixWorld);
  const inverse = linear.clone().invert();
  const clear = normal.length() > 0.3; // caras enfrentadas (dos brazos) no tienen "un" frente
  const worldNormal = normal.clone().normalize().applyMatrix3(linear);
  const mmPerLocal = clear ? worldNormal.length() || 1 : entry.mesh.getWorldScale(new THREE.Vector3()).x || 1;
  worldNormal.normalize();
  const along = onScreen(world.clone().addScaledVector(worldNormal, 10)).sub(c2).divideScalar(10);

  Object.assign(d, {
    entry, sym, side, pick: editPickKind, ids: new Set(ids), lists: editLists(ids, side),
    baseSel: new Set(set), base: entry.mesh.geometry, c2, right, up, pxPerMm, inverse, along, mmPerLocal, clear,
    worldScale: entry.mesh.getWorldScale(new THREE.Vector3()),
    camDirLocal: cam.getWorldDirection(new THREE.Vector3()).applyMatrix3(inverse).normalize(),
    value: d.kind === 'size' ? 100 : (d.kind === 'inset' ? 5 : d.kind === 'bevel' ? 4 : 0), moveVec: new THREE.Vector3(), moveLength: 0, started: true
  });
  return true;
}

// La operacion sobre la malla de partida. value: mm, % de tamaño o % del corte.
// Devuelve { geometry, select } o null si no cambia nada.
function editOpResult(op, value) {
  if (op.kind === 'cut') {
    const cuts = op.cuts || 1;
    const first = loopCutMulti(op.base, op.a, op.b, cuts, value / 100);
    if (!first) return null;
    let geometry = first.geometry;
    const mirror = op.sym && mirrorEdge(geometry, op.a, op.b);
    const second = mirror && loopCutMulti(geometry, mirror.a, mirror.b, cuts, value / 100);
    if (second) { geometry.dispose(); geometry = second.geometry; }
    return { geometry, select: new Set() };
  }
  if (op.kind === 'extrude') {
    const res = extrudeSelectedFaces(op.base, op.ids, value / op.mmPerLocal, op.sym);
    return res && { geometry: res.geometry, select: res.selectedGroupIds };
  }
  if (op.kind === 'inset') {
    if (!(value > 0)) return null;
    const res = insetSelectedFaces(op.base, op.ids, value, op.sym, { inMm: true, worldScale: op.worldScale });
    return res && { geometry: res.geometry, select: res.selectedGroupIds };
  }
  if (op.kind === 'bevel') {
    if (!(value > 0)) return null;
    const depthLocal = (value * 0.75) / op.mmPerLocal;
    const res = bevelSelectedFaces(op.base, op.ids, value, depthLocal, op.sym, { inMm: true, worldScale: op.worldScale });
    return res && { geometry: res.geometry, select: res.selectedGroupIds };
  }
  let change;
  if (op.kind === 'size') {
    if (value === 100) return null;
    change = { scale: Math.max(0, value) / 100 };
  } else if (op.kind === 'rotate') {
    if (!value) return null;
    const ax = op.axis === 'x' ? new THREE.Vector3(1, 0, 0)
      : op.axis === 'y' ? new THREE.Vector3(0, 1, 0)
      : op.axis === 'z' ? new THREE.Vector3(0, 0, 1)
      : (op.camDirLocal ? op.camDirLocal.clone().normalize() : new THREE.Vector3(0, 0, 1));
    change = { rotate: new THREE.Quaternion().setFromAxisAngle(ax, value * Math.PI / 180) };
  } else {
    if (!value || !op.moveLength) return null;
    change = { move: op.moveVec.clone().multiplyScalar(value / op.moveLength) };
  }
  const res = transformVertices(op.base, op.lists, change, { sym: op.sym, axis: op.axis, side: op.side });
  if (!res) return null;
  // Las caras conservan su numero; bordes y puntos se buscan en su lugar nuevo.
  const now = (k) => res.moved.get(k) || k;
  const select = op.pick === 'face' ? new Set(op.baseSel)
    : new Set([...op.baseSel].map(id => { const [a, b] = id.split('|'); return b ? edgeId(now(a), now(b)) : now(a); }));
  return { geometry: res.geometry, select };
}

function dragValue(d, x, y) {
  if (d.kind === 'cut') return cutValue(d, x, y);
  if (d.kind === 'inset') return Math.max(0.5, Math.round((5 + ((d.x - x) + (y - d.y)) / Math.max(0.4, d.pxPerMm * 1.2)) * 2) / 2);
  if (d.kind === 'bevel') return Math.max(0.5, Math.round((4 + ((d.x - x) + (y - d.y)) / Math.max(0.4, d.pxPerMm * 1.2)) * 2) / 2);
  if (d.kind === 'rotate') return Math.round((x - d.x) * 0.6);
  if (d.kind === 'size') {
    const pull = (x - d.x) - (y - d.y); // derecha o arriba agranda
    // En un eje, achicar llega hasta 0 para poder aplanar.
    const pct = d.axis && pull < 0 ? 100 + pull / 2 : 100 * Math.exp(pull / 200);
    return Math.round(Math.max(d.axis ? 0 : 5, Math.min(1000, pct)));
  }
  const delta = new THREE.Vector2(x - d.x, y - d.y);
  if (d.kind === 'move') {
    const w = new THREE.Vector3().addScaledVector(d.right, delta.x / d.pxPerMm).addScaledVector(d.up, -delta.y / d.pxPerMm);
    w.applyMatrix3(d.inverse);
    if (d.axis) ['x', 'y', 'z'].forEach(c => { if (c !== d.axis) w[c] = 0; });
    const mm = Math.round(w.length() * d.mmPerLocal);
    d.moveLength = mm;
    d.moveVec.copy(w.setLength(mm / d.mmPerLocal));
    return mm;
  }
  if (!d.clear) { // dos lados opuestos: alejarse del centro saca, acercarse mete
    return Math.round((Math.hypot(x - d.c2.x, y - d.c2.y) - Math.hypot(d.x - d.c2.x, d.y - d.c2.y)) / d.pxPerMm);
  }
  const len = d.along.length();
  // Cara mirando a la camara: su frente no se ve en pantalla, arriba saca y abajo mete.
  if (len < d.pxPerMm * 0.25) return Math.round(-delta.y / d.pxPerMm);
  return Math.round(delta.dot(d.along) / (len * len));
}

function showEditGeometry(d, res) {
  const old = d.entry.mesh.geometry;
  clearEditOverlays(); // "Ver suave" vuelve a mostrar el material antes de cambiar la malla
  d.entry.mesh.geometry = res ? res.geometry : d.base;
  if (old !== d.base) old.dispose();
}

function previewEditDrag() {
  const d = editDrag;
  if (!d || !d.started || d.kind === 'paint') return;
  d.frame = 0;
  const res = editOpResult(d, d.value);
  showEditGeometry(d, res);
  const keep = res ? res.select : new Set(d.baseSel);
  if (editPickKind === 'face') editSelectedGroups = keep; else editPicked = keep;
  refreshEditOverlays();
}

// Deja la pieza como estaba antes del arrastre.
function restoreEditDrag(d) {
  if (d.frame) cancelAnimationFrame(d.frame);
  if (!d.started || d.kind === 'paint') return;
  showEditGeometry(d, null);
  if (editPickKind === 'face') editSelectedGroups = new Set(d.baseSel); else editPicked = new Set(d.baseSel);
}

function cancelEditDrag() {
  const d = editDrag;
  if (!d) return;
  editDrag = null;
  restoreEditDrag(d);
  if (d.started) refreshEditOverlays();
}

function commitEditOp(op) {
  const base = op.base.clone(); // applyEditResult descarta la malla vieja
  const res = editOpResult(op, op.value);
  if (!res) return false;
  if (editPickKind !== 'face') editPicked = res.select;
  applyEditResult({ geometry: res.geometry, selectedGroupIds: editPickKind === 'face' ? res.select : new Set() });
  editLast = { ...op, base, result: res.geometry, entryId: editEntryId };
  showEditOp(op.kind, op.value);
  return true;
}

// Corregir el numero o el eje despues de soltar: rehace lo ultimo.
function redoEditLast(changes) {
  const op = editLast;
  const entry = op && sceneObjects.get(op.entryId);
  if (!entry || entry.mesh.geometry !== op.result) { hideEditDragBox(); return; }
  const next = { ...op, ...changes };
  const res = editOpResult(next, next.value);
  clearEditOverlays();
  entry.mesh.geometry.dispose();
  entry.mesh.geometry = res ? res.geometry : op.base.clone();
  const keep = res ? res.select : new Set(op.baseSel);
  if (editPickKind === 'face') editSelectedGroups = keep; else editPicked = keep;
  refreshEditOverlays();
  pushHistory();
  editLast = { ...next, result: entry.mesh.geometry };
  showEditOp(next.kind, next.value);
}
editDragInput.addEventListener('change', () => {
  const value = parseFloat(editDragInput.value);
  if (Number.isFinite(value) && editLast) redoEditLast({ value });
});
editDragAxes.addEventListener('click', (e) => {
  const axis = e.target.dataset.eje;
  if (axis === undefined) return;
  editAxis = axis;
  [...editDragAxes.children].forEach(b => b.classList.toggle('on', b.dataset.eje === axis));
  if (!editLast) return;
  // Con un eje, mover se queda solo con lo que habia en esa direccion.
  const changes = { axis };
  if (editLast.kind === 'move' && axis) {
    const v = editLast.moveVec.clone();
    ['x', 'y', 'z'].forEach(c => { if (c !== axis) v[c] = 0; });
    const mm = Math.round(v.length() * editLast.mmPerLocal);
    Object.assign(changes, { moveVec: v, moveLength: mm, value: mm });
  }
  redoEditLast(changes);
});

// Pasar el lapiz: va sumando todo lo que se cruza.
function paintEditAt(d, x, y) {
  const set = editSet();
  const before = set.size;
  const steps = Math.max(1, Math.ceil(Math.hypot(x - d.px, y - d.py) / 5));
  for (let i = 1; i <= steps; i++) {
    const hit = editHit(d.px + (x - d.px) * i / steps, d.py + (y - d.py) * i / steps);
    if (hit) { set.add(hit.id); editPointer = { x, y, id: hit.id }; }
  }
  d.px = x; d.py = y;
  if (set.size !== before && !d.frame) d.frame = requestAnimationFrame(() => { d.frame = 0; refreshEditOverlays(); });
}

function updateEditHoverPreview(clientX, clientY) {
  clearEditHover();
  if (toolMode !== 'edit' || editEntryId == null || editDrag || transform.dragging) return;
  const entry = sceneObjects.get(editEntryId);
  if (!entry || !entry.mesh || !editTopo) return;
  editLastHoverPt = { x: clientX, y: clientY };

  if (editArmed === 'cut') {
    const { rect, cam, toScreen } = editCamera(clientX, clientY);
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, cam);
    const hit = raycaster.intersectObject(entry.mesh, false)[0];
    if (!hit || hit.faceIndex == null) return;
    const gid = editTopo.triToGroup[hit.faceIndex];
    const surf = editSurfaceNow();
    const poly = surf.polys[gid];
    if (!poly || poly.length !== 4) return;
    const at = new THREE.Vector2(clientX, clientY);
    let best = null;
    poly.forEach((p, i) => {
      const q = poly[(i + 1) % 4], a = toScreen(p.v), b = toScreen(q.v);
      const t = segmentT(at, a, b), dist = a.clone().lerp(b, t).distanceTo(at);
      if (!best || dist < best.dist) best = { dist, a: p.k, b: q.k, t };
    });
    if (!best) return;
    const tVal = Math.abs(best.t - 0.5) <= 0.08 ? 0.5 : Math.max(0.05, Math.min(0.95, best.t));
    const lines = loopCutPreviewLines(entry.mesh.geometry, best.a, best.b, editCutCount, tVal);
    if (editSym()) {
      const m = mirrorEdge(entry.mesh.geometry, best.a, best.b);
      if (m) lines.push(...loopCutPreviewLines(entry.mesh.geometry, m.a, m.b, editCutCount, tVal));
    }
    if (!lines.length) return;
    const pts = [];
    lines.forEach(([p1, p2]) => pts.push(p1.x, p1.y, p1.z, p2.x, p2.y, p2.z));
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const mat = new THREE.LineBasicMaterial({ color: 0xffdd33, depthTest: false, transparent: true, opacity: 0.95 });
    editHoverMesh = new THREE.LineSegments(geo, mat);
    editHoverMesh.userData.isEditorOverlay = true;
    editHoverMesh.renderOrder = 20;
    editHoverMesh.raycast = () => {};
    entry.mesh.add(editHoverMesh);
    showEditDragBox(`Cortar anillo (${editCutCount} ${editCutCount === 1 ? 'corte' : 'cortes'}) · Rueda = cant.`, null, '', false);
    return;
  }

  if (transform.axis || editArmed) return;
  const h = editHit(clientX, clientY);
  if (!h) return;
  if (editPickKind === 'face') {
    const g = editTopo.groups[h.group];
    if (!g) return;
    const pos = [];
    g.tris.forEach(ti => {
      const tr = editTopo.tris[ti];
      const push = tr.normal.clone().multiplyScalar(0.22);
      tr.verts.forEach(v => pos.push(v.x + push.x, v.y + push.y, v.z + push.z));
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    editHoverMesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
      color: 0xffd08a, transparent: true, opacity: 0.24, side: THREE.DoubleSide,
      depthTest: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1
    }));
  } else if (editPickKind === 'edge') {
    const surf = editSurfaceNow();
    const e = surf.edges.get(h.id);
    if (!e) return;
    const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([
      e.va.x, e.va.y, e.va.z, e.vb.x, e.vb.y, e.vb.z
    ], 3));
    editHoverMesh = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xffd08a, depthTest: false }));
  } else {
    let v = null;
    for (const tr of editTopo.tris) {
      const i = tr.keys.indexOf(h.id);
      if (i >= 0) { v = tr.verts[i]; break; }
    }
    if (!v) return;
    const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([v.x, v.y, v.z], 3));
    editHoverMesh = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffd08a, size: 11, sizeAttenuation: false, depthTest: false }));
  }
  editHoverMesh.userData.isEditorOverlay = true;
  editHoverMesh.renderOrder = 14;
  editHoverMesh.raycast = () => {};
  entry.mesh.add(editHoverMesh);
}

// En captura sobre #canvasWrap: llega antes que la camara y que el toque comun.
wrap.addEventListener('pointerdown', (e) => {
  if (toolMode !== 'edit' || e.target !== renderer.domElement) return;
  if (transform.axis || transform.dragging) return;
  if (editDrag) { // otro dedo o la palma mientras se arrastra
    e.stopPropagation();
    if (editDrag.type === 'touch') cancelEditDrag();
    return;
  }
  if (e.button !== 0 || e.altKey || editEntryId == null) return;
  const hit = editHit(e.clientX, e.clientY);
  const kind = editArmed;
  if (!kind) return;
  const startsOnPiece = kind === 'paint' || kind === 'cut';
  if (!hit && (startsOnPiece || !editCount())) return;
  e.stopPropagation();
  e.preventDefault();
  clearEditHover();
  editDrag = { kind, id: e.pointerId, type: e.pointerType, x: e.clientX, y: e.clientY, hit, axis: editAxis, started: false, frame: 0 };
}, { capture: true });

wrap.addEventListener('pointermove', (e) => {
  if (toolMode !== 'edit' || editDrag || transform.dragging || e.target !== renderer.domElement) return;
  updateEditHoverPreview(e.clientX, e.clientY);
});

wrap.addEventListener('wheel', (e) => {
  if (toolMode !== 'edit' || editArmed !== 'cut') return;
  e.preventDefault();
  e.stopPropagation();
  const delta = e.deltaY < 0 ? 1 : -1;
  editCutCount = Math.max(1, Math.min(10, editCutCount + delta));
  showEditDragBox(`Cortar anillo (${editCutCount} ${editCutCount === 1 ? 'corte' : 'cortes'}) · Rueda = cant.`, null, '', false);
  if (editLastHoverPt) updateEditHoverPreview(editLastHoverPt.x, editLastHoverPt.y);
}, { passive: false, capture: true });

window.addEventListener('pointermove', (e) => {
  const d = editDrag;
  if (!d || e.pointerId !== d.id) return;
  if (!d.started) {
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) <= (TAP_SLOP[d.type] || 10)) return;
    if (!startEditDrag(d)) { editDrag = null; return; }
  }
  if (d.kind === 'paint') { paintEditAt(d, e.clientX, e.clientY); return; }
  d.value = dragValue(d, e.clientX, e.clientY);
  showEditOp(d.kind, d.value);
  if (!d.frame) d.frame = requestAnimationFrame(previewEditDrag);
});

window.addEventListener('pointerup', (e) => {
  const d = editDrag;
  if (!d || e.pointerId !== d.id) return;
  editDrag = null;
  if (!d.started) {
    // Un toque: con Cortar corta ahi mismo; si no, elige o suelta.
    if (d.kind !== 'cut' || !startEditCut(d)) { handleEditModePick(d.x, d.y); return; }
    d.value = cutValue(d, d.x, d.y);
  }
  if (d.kind === 'paint') { refreshEditOverlays(); return; }
  if (d.kind !== 'cut') d.value = dragValue(d, e.clientX, e.clientY);
  restoreEditDrag(d);
  if (d.kind !== 'cut') armEditDrag(null); // un uso: despues el dedo vuelve a girar la vista
  if (!commitEditOp(d)) { refreshEditOverlays(); hideEditDragBox(); }
});
window.addEventListener('pointercancel', (e) => { if (editDrag && e.pointerId === editDrag.id) cancelEditDrag(); });
window.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || toolMode !== 'edit') return;
  cancelEditDrag();
  armEditDrag(null);
  hideEditDragBox();
});

// ---- La vuelta entera desde lo ultimo que se toco ----
function selectEditLoop() {
  if (!editPointer || !editTopo) { showToast('Primero toca un borde o una cara.', 'info'); return; }
  const set = editSet();
  if (editPickKind === 'face') {
    // La tira que cruza el borde de la cara mas cercano a donde se toco.
    const surf = editSurfaceNow();
    const poly = surf.polys[editPointer.id];
    if (!poly || poly.length !== 4) { showToast('La vuelta sale desde un cuadro.', 'info'); return; }
    const { toScreen } = editCamera(editPointer.x, editPointer.y);
    const at = new THREE.Vector2(editPointer.x, editPointer.y);
    // Con dos caras vecinas elegidas, sigue la direccion de esas dos.
    const other = [...set].find(g => g !== editPointer.id && surf.polys[g]?.filter(p => poly.some(q => q.k === p.k)).length === 2);
    let best = null;
    poly.forEach((p, i) => {
      const q = poly[(i + 1) % 4];
      const shared = other != null && surf.edges.get(edgeId(p.k, q.k))?.faces.includes(other);
      const a = toScreen(p.v), b = toScreen(q.v);
      const dist = shared ? -1 : a.clone().lerp(b, segmentT(at, a, b)).distanceTo(at);
      if (!best || dist < best.dist) best = { dist, a: p.k, b: q.k };
    });
    faceRing(editTopo, best.a, best.b, surf).faces.forEach(g => set.add(g));
  } else if (editPickKind === 'edge') {
    const [a, b] = editPointer.id.split('|');
    edgeLoop(editTopo, a, b).forEach(id => set.add(id));
  } else {
    showToast('La vuelta es para caras o bordes.', 'info');
    return;
  }
  refreshEditOverlays();
}

function setEditPickKind(kind) {
  if (!['point', 'edge', 'face'].includes(kind)) return;
  editPickKind = kind;
  editSelectedGroups = new Set();
  editPicked = new Set();
  editPointer = null;
  armEditDrag(null);
  hideEditDragBox();
  clearEditHover();
  if (editPickMode) editPickMode.value = kind;
  if (editModePointBtn) editModePointBtn.classList.toggle('active', kind === 'point');
  if (editModeEdgeBtn) editModeEdgeBtn.classList.toggle('active', kind === 'edge');
  if (editModeFaceBtn) editModeFaceBtn.classList.toggle('active', kind === 'face');
  for (const id of ['editExtrudeBtn', 'editInsetBtn', 'editBevelBtn', 'editDeleteFaceBtn']) {
    const el = document.getElementById(id);
    if (el) el.style.display = kind === 'face' ? '' : 'none';
  }
  if (editCutBtn) editCutBtn.style.display = kind === 'point' ? 'none' : '';
  if (editLoopBtn) editLoopBtn.style.display = kind === 'point' ? 'none' : '';
  refreshEditOverlays();
}

function runEditCloseHole() {
  if (toolMode !== 'edit' || editEntryId == null) return;
  const entry = sceneObjects.get(editEntryId);
  if (!entry) return;
  const res = closePolygonHole(entry.mesh.geometry, editSet(), editPickKind);
  if (!res) { showToast('No hay huecos abiertos (o elige 3–4 puntos).', 'info'); return; }
  applyEditResult({ geometry: res.geometry, selectedGroupIds: new Set() }, `Hueco cerrado (${res.filledCount})`);
}

function runEditBridge() {
  if (toolMode !== 'edit' || editEntryId == null) return;
  const entry = sceneObjects.get(editEntryId);
  if (!entry || editPickKind !== 'face' || editSelectedGroups.size < 2) {
    showToast('Elige 2 caras separadas para crear un puente.', 'info');
    return;
  }
  const res = bridgeSelectedFaces(entry.mesh.geometry, editSelectedGroups);
  if (!res) { showToast('No se pudo crear puente: elige 2 islas con igual número de bordes.', 'info'); return; }
  applyEditResult(res, 'Puente creado');
}

function runEditWeld() {
  if (toolMode !== 'edit' || editEntryId == null) return;
  const entry = sceneObjects.get(editEntryId);
  if (!entry || !editCount()) { showToast('Elige 2 o más puntos, bordes o caras para soldar.', 'info'); return; }
  const ids = [...editSet()];
  const lists = editLists(ids, 1);
  const res = weldSelectedVertices(entry.mesh.geometry, lists, editSym());
  if (!res) { showToast('No hay vértices suficientes para soldar.', 'info'); return; }
  editPicked = new Set();
  editSelectedGroups = new Set();
  applyEditResult({ geometry: res.geometry, selectedGroupIds: new Set() }, 'Vértices soldados');
}

function runEditReverseNormals() {
  if (toolMode !== 'edit' || editEntryId == null) return;
  const entry = sceneObjects.get(editEntryId);
  if (!entry || editPickKind !== 'face' || !editSelectedGroups.size) {
    showToast('Elige al menos una cara para invertir normales.', 'info');
    return;
  }
  const res = reverseSelectedNormals(entry.mesh.geometry, editSelectedGroups, editSym());
  if (!res) return;
  applyEditResult(res, 'Normales invertidas');
}

function runEditSplit() {
  if (toolMode !== 'edit' || editEntryId == null) return;
  const entry = sceneObjects.get(editEntryId);
  if (!entry || editPickKind !== 'face' || !editSelectedGroups.size) {
    showToast('Elige al menos una cara para separar.', 'info');
    return;
  }
  const res = splitSelectedFaces(entry.mesh.geometry, editSelectedGroups, editSym());
  if (!res) { showToast('No puedes separar todas las caras del objeto.', 'info'); return; }
  const srcMat = Array.isArray(entry.mesh.material) ? entry.mesh.material[0] : entry.mesh.material;
  const newMat = srcMat ? srcMat.clone() : new THREE.MeshStandardMaterial({ color: DEFAULT_COLOR });
  const newMesh = new THREE.Mesh(res.splitGeometry, newMat);
  newMesh.castShadow = true;
  newMesh.receiveShadow = true;
  newMesh.position.copy(entry.mesh.position);
  newMesh.rotation.copy(entry.mesh.rotation);
  newMesh.scale.copy(entry.mesh.scale);
  const pNode = parentNodeOf(entry.parentId);
  pNode.add(newMesh);
  const newId = objIdCounter++;
  newMesh.userData.ownerId = newId;
  sceneObjects.set(newId, {
    id: newId, kind: entry.kind || 'cube', mesh: newMesh, pickMesh: newMesh,
    visible: true, parentId: entry.parentId, sculpted: true,
    name: `${getOutlinerDisplayName(entry)} (Separado)`, collapsed: false
  });
  editSelectedGroups = new Set();
  applyEditResult({ geometry: res.keptGeometry, selectedGroupIds: new Set() }, 'Separado en pieza nueva');
  renderLayerList();
}

function closeEditContextMenu() {
  if (editContextMenu) editContextMenu.classList.remove('open');
}

function openEditContextMenu(x, y) {
  if (!editContextMenu || toolMode !== 'edit') return;
  const isFace = editPickKind === 'face';
  const isEdge = editPickKind === 'edge';
  const isPoint = editPickKind === 'point';
  const cnt = editCount();

  editContextMenu.innerHTML = '';
  const addCat = (title) => {
    const d = document.createElement('div');
    d.className = 'ed-ctx-cat';
    d.textContent = title;
    editContextMenu.appendChild(d);
  };
  const addSep = () => {
    const d = document.createElement('div');
    d.className = 'ed-ctx-sep';
    editContextMenu.appendChild(d);
  };
  const addItem = (iconId, label, kbd, onClick, opts = {}) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ed-ctx-item' + (opts.cls ? ' ' + opts.cls : '') + (opts.disabled ? ' disabled' : '');
    btn.innerHTML = `<svg aria-hidden="true"><use href="#${iconId}"/></svg><span>${label}</span>${kbd ? `<kbd>${kbd}</kbd>` : ''}`;
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      closeEditContextMenu();
      onClick();
    });
    editContextMenu.appendChild(btn);
  };

  addCat('Selección');
  addItem('i-ed-loop', 'Vuelta entera (Loop)', 'L', selectEditLoop, { cls: 'ed-cyan', disabled: isPoint });
  addItem('i-ed-brush', 'Brocha de selección', '', () => toggleEditArm('paint'), { cls: 'ed-cyan' });
  addItem('i-ed-face', 'Seleccionar todo / nada', 'A', toggleSelectAllEdit, { cls: 'ed-cyan' });

  addSep();
  addCat('Modelado');
  addItem('i-ed-extrude', 'Extruir', 'E', () => toggleEditArm('extrude'), { disabled: !isFace });
  addItem('i-ed-inset', 'Inset (Extruir interior)', 'I', () => toggleEditArm('inset'), { disabled: !isFace });
  addItem('i-ed-bevel', 'Biselar (Bevel)', 'B', () => toggleEditArm('bevel'), { disabled: !isFace });
  addItem('i-ed-cut', 'Cortar anillo (Loop Cut)', 'Ctrl+R', () => toggleEditArm('cut'), { disabled: isPoint });

  addSep();
  addCat('Unir y Cerrar');
  addItem('i-ed-bridge', 'Puente (Bridge)', '', runEditBridge, { disabled: !isFace || cnt < 2 });
  addItem('i-ed-hole', 'Cerrar hueco', 'H', runEditCloseHole);
  addItem('i-ed-weld', 'Soldar al centro (Weld)', 'W', runEditWeld, { disabled: cnt === 0 });

  addSep();
  addCat('Malla');
  addItem('i-ed-subdiv', 'Subdividir (Catmull-Clark)', '', runEditSubdiv, { cls: 'ed-blue' });
  addItem('i-ed-split', 'Separar en pieza nueva (Split)', '', runEditSplit, { cls: 'ed-blue', disabled: !isFace || cnt === 0 });
  addItem('i-ed-normals', 'Invertir normales', '', runEditReverseNormals, { cls: 'ed-blue', disabled: !isFace || cnt === 0 });
  addItem('i-ed-delete', 'Borrar caras', 'Supr', runEditDelete, { cls: 'danger', disabled: !isFace || cnt === 0 });

  editContextMenu.classList.add('open');
  const rect = editContextMenu.getBoundingClientRect();
  const left = Math.min(x, window.innerWidth - rect.width - 8);
  const top = Math.min(y, window.innerHeight - rect.height - 8);
  editContextMenu.style.left = Math.max(8, left) + 'px';
  editContextMenu.style.top = Math.max(8, top) + 'px';
}

window.addEventListener('click', closeEditContextMenu);
let editRightClickDown = null;
wrap.addEventListener('pointerdown', (e) => {
  if (toolMode === 'edit' && e.button === 2) editRightClickDown = { x: e.clientX, y: e.clientY };
  else editRightClickDown = null;
});
wrap.addEventListener('contextmenu', (e) => {
  if (toolMode !== 'edit') return;
  if (editRightClickDown && Math.hypot(e.clientX - editRightClickDown.x, e.clientY - editRightClickDown.y) < 6) {
    e.preventDefault();
    e.stopPropagation();
    openEditContextMenu(e.clientX, e.clientY);
  }
  editRightClickDown = null;
});

function toggleSelectAllEdit() {
  if (toolMode !== 'edit' || !editTopo) return;
  const set = editSet();
  if (editPickKind === 'face') {
    if (set.size >= editTopo.groups.length) set.clear();
    else editTopo.groups.forEach(g => set.add(g.id));
  } else if (editPickKind === 'edge') {
    const surf = editSurfaceNow();
    if (set.size >= surf.edges.size) set.clear();
    else surf.edges.forEach((_, id) => set.add(id));
  } else {
    const allKeys = new Set();
    editTopo.tris.forEach(tr => tr.keys.forEach(k => allKeys.add(k)));
    if (set.size >= allKeys.size) set.clear();
    else allKeys.forEach(k => set.add(k));
  }
  refreshEditOverlays();
}

if (editModePointBtn) editModePointBtn.addEventListener('click', () => setEditPickKind('point'));
if (editModeEdgeBtn) editModeEdgeBtn.addEventListener('click', () => setEditPickKind('edge'));
if (editModeFaceBtn) editModeFaceBtn.addEventListener('click', () => setEditPickKind('face'));
if (editPickMode) editPickMode.addEventListener('change', () => {
  setEditPickKind(editPickMode.value);
  editPickMode.blur();
});
if (editLoopBtn) editLoopBtn.addEventListener('click', selectEditLoop);
if (editSmooth) editSmooth.addEventListener('change', refreshEditOverlays);
if (editPaintBtn) editPaintBtn.addEventListener('click', () => toggleEditArm('paint'));
if (editCutBtn) editCutBtn.addEventListener('click', () => toggleEditArm('cut'));
if (editExtrudeBtn) editExtrudeBtn.addEventListener('click', () => toggleEditArm('extrude'));
if (editMoveBtn) editMoveBtn.addEventListener('click', () => { editGizmoMode = 'translate'; toggleEditArm('move'); });
if (editRotateBtn) editRotateBtn.addEventListener('click', () => { editGizmoMode = 'rotate'; toggleEditArm('rotate'); });
if (editSizeBtn) editSizeBtn.addEventListener('click', () => { editGizmoMode = 'scale'; toggleEditArm('size'); });
if (editInsetBtn) editInsetBtn.addEventListener('click', () => toggleEditArm('inset'));
if (editBevelBtn) editBevelBtn.addEventListener('click', () => toggleEditArm('bevel'));
if (editMoreMenuBtn) editMoreMenuBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  if (editContextMenu && editContextMenu.classList.contains('open')) { closeEditContextMenu(); return; }
  const r = editMoreMenuBtn.getBoundingClientRect();
  openEditContextMenu(r.left, r.bottom + 4);
});
if (editSubdivBtn) editSubdivBtn.addEventListener('click', runEditSubdiv);
if (editDeleteFaceBtn) editDeleteFaceBtn.addEventListener('click', runEditDelete);
if (editSymX) editSymX.addEventListener('change', refreshEditOverlays);
if (editExitBtn) editExitBtn.addEventListener('click', () => setMode(lastObjectTransformMode));

let lastObjectTransformMode = 'translate';

function syncCanvasTop() {
  handleResize();
}

function setMode(mode) {
  const prevMode = toolMode;
  if (pivotEditMode && !['translate', 'rotate', 'scale'].includes(mode)) setPivotEditMode(false, false);
  const exitPen = document.getElementById('splineExitBtn');
  if (exitPen) exitPen.style.display = mode === 'spline' ? '' : 'none';
  if (mode !== 'translate') fur?.stopPainting();
  if (prevMode === 'edit' && mode !== 'edit') {
    exitEditMode();
  }
  if (prevMode === 'rig' && mode !== 'rig') {
    exitRigMode();
  }
  if (mode === 'sculpt' && selectedId != null && boolBlocksEdit(sceneObjects.get(selectedId))) return;
  // Editar y esculpir trabajan sobre la malla sin doblar.
  if (mode === 'edit' || mode === 'sculpt') hideAllRigs();
  else showAllRigs();
  if (prevMode === 'spline' && mode !== 'spline') {
    discardSplineDraft();
    stopSplinePointEdit();
  }
  if (mode === 'edit') {
    const entry = selectedId != null ? sceneObjects.get(selectedId) : null;
    if (!enterEditMode(entry)) { if (prevMode !== 'sculpt') showAllRigs(); return; }
  }
  if (mode === 'rig') {
    const entry = selectedId != null ? sceneObjects.get(selectedId) : null;
    if (!enterRigMode(entry)) return;
  }
  toolMode = mode;
  if (mode === 'edit') refreshEditOverlays(); // la malla se ve apenas entras
  showGuidesState();
  if (mode === 'translate' || mode === 'rotate' || mode === 'scale') {
    lastObjectTransformMode = mode;
  }
  modeButtons.forEach(b => b.classList.toggle('active', b.dataset.mode === mode));
  const wsTarget = (mode === 'edit' || mode === 'rig' || mode === 'sculpt' || mode === 'spline' || mode === 'hair') ? mode : 'object';
  workspaceTabs.forEach(t => t.classList.toggle('active', t.dataset.ws === wsTarget));
  if (activeModeText) activeModeText.textContent = MODE_NAMES[mode] || mode;
  if (activeModeDot) {
    activeModeDot.style.background =
      mode === 'edit' ? '#00e5ff' :
      mode === 'rig' ? '#ffd54f' :
      mode === 'sculpt' ? '#ff6b9d' :
      mode === 'spline' ? '#6cd48c' :
      mode === 'hair' ? '#e0b458' : '#e8944a';
  }
  if (statusInfo) statusInfo.textContent = `Editor 3D - Modo ${MODE_NAMES[mode] || mode}`;

  if (editRow) editRow.style.display = mode === 'edit' ? 'flex' : 'none';
  if (rigRow) rigRow.style.display = mode === 'rig' ? 'flex' : 'none';

  if (mode === 'rig') { rebuildRigOverlay(); updateRigUI(); }

  if (mode === 'edit' || mode === 'rig') {
    transform.detach();
    brushRow.style.display = 'none';
    if (hairRow) hairRow.style.display = 'none';
    if (splineFinishBtn) splineFinishBtn.parentElement.style.display = 'none';
    if (defaultToolOptions) defaultToolOptions.style.display = 'none';
  } else if (mode === 'sculpt') {
    transform.detach();
    brushRow.style.display = 'flex';
    if (hairRow) hairRow.style.display = 'none';
    if (splineFinishBtn) splineFinishBtn.parentElement.style.display = 'none';
    if (defaultToolOptions) defaultToolOptions.style.display = 'none';
  } else if (mode === 'hair') {
    transform.detach();
    brushRow.style.display = 'none';
    if (hairRow) hairRow.style.display = 'flex';
    if (splineFinishBtn) splineFinishBtn.parentElement.style.display = 'none';
    if (defaultToolOptions) defaultToolOptions.style.display = 'none';
  } else if (mode === 'spline') {
    transform.detach();
    brushRow.style.display = 'none';
    if (hairRow) hairRow.style.display = 'none';
    if (splineFinishBtn) splineFinishBtn.parentElement.style.display = 'flex';
    if (defaultToolOptions) defaultToolOptions.style.display = 'flex'; // Guias, Iman y Paso
    if (selectedId != null) {
      const entry = sceneObjects.get(selectedId);
      if (canEditSplinePoints(entry)) startSplinePointEdit(selectedId);
      else stopSplinePointEdit();
    } else {
      stopSplinePointEdit();
    }
  } else if (mode === 'scale') {
    transform.detach();
    brushRow.style.display = 'none';
    if (hairRow) hairRow.style.display = 'none';
    if (splineFinishBtn) splineFinishBtn.parentElement.style.display = 'none';
    if (defaultToolOptions) defaultToolOptions.style.display = 'flex';
  } else {
    brushRow.style.display = 'none';
    if (hairRow) hairRow.style.display = 'none';
    if (splineFinishBtn) splineFinishBtn.parentElement.style.display = 'none';
    if (defaultToolOptions) defaultToolOptions.style.display = 'flex';
    transform.setMode(mode);
    if (selectedId != null) {
      const entry = sceneObjects.get(selectedId);
      if (entry) syncTransformGizmo(entry);
    }
  }
  updateHandles(selectedId);
  updateAxisGuideVisibility();
  syncCanvasTop();
}
modeButtons.forEach(b => b.addEventListener('click', () => setMode(b.dataset.mode)));
workspaceTabs.forEach(tab => {
  tab.addEventListener('click', () => {
    const ws = tab.dataset.ws;
    setMode(ws === 'object' ? lastObjectTransformMode : ws);
  });
});
setMode('translate');

// --- Vistas de camara (Frente/Atras/Izquierda/Derecha/Arriba/Abajo + 3D) ---
// "3D" usa la camara de perspectiva de siempre (rotar libre con el dedo).
// Las otras seis usan la camara ortografica -- sin distorsion de
// perspectiva, para que sirvan para alinear cosas con precision (por eso
// las pidio Andres: "diseños perfectos"). Se puede seguir orbitando desde
// cualquiera de ellas, no quedan bloqueadas; el boton solo las encuadra.
const VIEW_TARGET = new THREE.Vector3(0, 20, 0);
const VIEWS = {
  perspective: { ortho: false, pos: [180, 160, 260], up: [0, 1, 0] },
  front:       { ortho: true,  pos: [0, 20, 5000],   up: [0, 1, 0] },
  back:        { ortho: true,  pos: [0, 20, -5000],  up: [0, 1, 0] },
  left:        { ortho: true,  pos: [-5000, 20, 0],  up: [0, 1, 0] },
  right:       { ortho: true,  pos: [5000, 20, 0],   up: [0, 1, 0] },
  top:         { ortho: true,  pos: [0, 5000, 0.001], up: [0, 0, -1] },
  bottom:      { ortho: true,  pos: [0, -5000, 0.001], up: [0, 0, 1] }
};

const viewButtons = document.querySelectorAll('.vbtn');

// Reasigna la camara "activa" (la que usan el orbitado, el gizmo y la
// seleccion por toque) -- centraliza el ajuste del _quat/_quatInverse de
// OrbitControls que antes vivia solo dentro de setView(), para poder
// reusarlo tambien cuando se cambia de cuadrante en modo "4 vistas".
function useCamera(cam) {
  // Cada camara recuerda hacia donde estaba mirando (despues de desplazarla o
  // hacer zoom hacia el mouse), para que no se tuerza al volver a ella.
  if (orbit.object !== cam) orbit.object.userData.target = orbit.target.clone();
  activeCamera = cam;
  orbit.object = cam;
  // OrbitControls calcula su matematica de orbita en un espacio donde
  // "arriba" siempre es +Y, usando una rotacion (_quat/_quatInverse) que
  // arma UNA SOLA VEZ en el constructor a partir del up de la camara
  // original -- no se recalcula sola si despues le cambiamos el objeto o
  // el up (como pasa en Arriba/Abajo, que usan un up distinto para no caer
  // justo en el "polo"). Se rearma a mano ahora, replicando lo mismo que
  // hace el constructor, para que orbitar desde esas vistas no se sienta
  // raro/inestable.
  orbit._quat.setFromUnitVectors(cam.up, new THREE.Vector3(0, 1, 0));
  orbit._quatInverse.copy(orbit._quat).invert();
  orbit.target.copy(cam.userData.target || VIEW_TARGET);
  // Con "enableDamping" prendido (para que orbitar se sienta suave),
  // OrbitControls NUNCA descarta de golpe el giro/paneo/zoom que quedo "en
  // el aire" al soltar el dedo (_sphericalDelta/_panOffset/_scale) -- los
  // va apagando de a poco, multiplicandolos por (1-dampingFactor) en CADA
  // cuadro de animate(), durante varios cuadros mas despues de soltar. Si
  // se cambia de camara ANTES de que ese resto termine de apagarse (por
  // ejemplo: orbitar la vista 3D, soltar, y enseguida tocar el cuadrante
  // Izquierda para trabajar ahi -- un gesto de lo mas normal), la porcion
  // de giro/paneo que todavia quedaba pendiente de la camara VIEJA se le
  // aplica de golpe a la camara NUEVA en el proximo cuadro -- y como las
  // camaras fijas (Frente/Izquierda/Arriba/etc.) nunca se vuelven a
  // reposicionar solas, quedan desalineadas PARA SIEMPRE con ese empujon,
  // aunque nunca se las haya tocado a proposito (bug reportado: "el
  // izquierdo aun se mueve"). Ya se habia arreglado un caso parecido de
  // esto mismo (un segundo dedo simultaneo cambiando de cuadrante a mitad
  // de gesto, ver mas abajo) pero ese arreglo no cubria ESTE camino, mucho
  // mas comun, de un giro ya TERMINADO (dedo levantado) cuyo resto por
  // amortiguar todavia no llego a cero. Se descarta ese resto de una vez
  // (en vez de dejar que seguir decayendo solo) cada vez que se cambia de
  // camara, para que un cambio de vista/cuadrante siempre arranque "limpio".
  orbit._sphericalDelta.set(0, 0, 0);
  orbit._panOffset.set(0, 0, 0);
  orbit._scale = 1;
  nav.stop();
  orbit.update();
  transform.camera = cam;

  // Las camaras ortograficas (Frente/Izquierda/Arriba/Atras/Derecha/Abajo)
  // son vistas "planas" para alinear con precision -- no tiene sentido
  // poder rotarlas fuera de ese encuadre, si no dejan de servir para eso.
  // Solo la camara de perspectiva (vista libre) se puede orbitar; en las
  // demas, arrastrar con un dedo desplaza la vista (pan) en vez de
  // rotarla, y el pellizco/rueda sigue haciendo zoom igual que antes.
  const isPersp = (cam === perspCam);
  orbit.enableRotate = isPersp;
  orbit.touches.ONE = isPersp ? THREE.TOUCH.ROTATE : THREE.TOUCH.PAN;
  orbit.mouseButtons.LEFT = isPersp ? THREE.MOUSE.ROTATE : THREE.MOUSE.PAN;
  if (toolMode === 'sculpt') orbit.mouseButtons.MIDDLE = orbit.mouseButtons.LEFT;
}

const camPillBtns = document.querySelectorAll('.vp-pill-btn[data-cam-pill]');
const vpQuadBtn = document.getElementById('vpQuadBtn');
const vpFocusBtn = document.getElementById('vpFocusBtn');
const axisGizmoSvg = document.getElementById('axisGizmoSvg');
const gizmoAxisBtns = Array.from(document.querySelectorAll('.gizmo-axis-btn'));
const _gizmoInvQuat = new THREE.Quaternion();
const _gizmoVec = new THREE.Vector3();
const GIZMO_AXES_SPEC = [
  { view: 'left',   dir: [-1,  0,  0], color: '#5b3030', line: false },
  { view: 'bottom', dir: [ 0, -1,  0], color: '#39572a', line: false },
  { view: 'back',   dir: [ 0,  0, -1], color: '#2b476b', line: false },
  { view: 'right',  dir: [ 1,  0,  0], color: '#e35c5c', line: true  },
  { view: 'top',    dir: [ 0,  1,  0], color: '#77c247', line: true  },
  { view: 'front',  dir: [ 0,  0,  1], color: '#4a90e2', line: true  }
];

function updateAxisGizmo() {
  if (!axisGizmoSvg || fourViewMode || !activeCamera) return;
  _gizmoInvQuat.copy(activeCamera.quaternion).invert();
  const cx = 38, cy = 38, r = 24;
  const projected = GIZMO_AXES_SPEC.map((spec, idx) => {
    _gizmoVec.set(spec.dir[0], spec.dir[1], spec.dir[2]).applyQuaternion(_gizmoInvQuat);
    return {
      idx,
      spec,
      sx: cx + _gizmoVec.x * r,
      sy: cy - _gizmoVec.y * r,
      z: _gizmoVec.z
    };
  });
  projected.sort((a, b) => a.z - b.z);
  let linesHtml = '';
  projected.forEach(p => {
    if (p.spec.line) {
      linesHtml += `<line x1="${cx}" y1="${cy}" x2="${p.sx.toFixed(1)}" y2="${p.sy.toFixed(1)}" stroke="${p.spec.color}" stroke-width="2" stroke-linecap="round" opacity="0.9"/>`;
    }
    const btn = gizmoAxisBtns[p.idx];
    if (btn) {
      btn.style.left = p.sx.toFixed(1) + 'px';
      btn.style.top = p.sy.toFixed(1) + 'px';
      btn.style.zIndex = String(Math.round((p.z + 1) * 10) + 1);
      btn.style.opacity = p.z < -0.15 ? '0.65' : '1';
    }
  });
  axisGizmoSvg.innerHTML = linesHtml;
}

function switchCameraPreset(viewKey) {
  cameras?.leave();
  if (fourViewMode) {
    fourViewMode = false;
    wrap.classList.remove('four-view');
    if (fourViewBtn) fourViewBtn.classList.remove('active');
    if (vpQuadBtn) vpQuadBtn.classList.remove('active');
    restoreQuadView();
  }
  setView(viewKey);
}

function setView(key) {
  const v = VIEWS[key];
  if (!v) return;
  const cam = v.ortho ? orthoCam : perspCam;
  cam.up.set(v.up[0], v.up[1], v.up[2]);
  cam.position.set(v.pos[0], v.pos[1], v.pos[2]);
  cam.lookAt(VIEW_TARGET);
  delete cam.userData.target; // vista recien puesta: mira al centro

  transform.viewport = null;
  useCamera(cam);
  currentViewKey = key;
  const box = sceneBox(); // la vista nueva sale enfocada en el mueble
  if (!box.isEmpty()) frameCamera(cam, box, new THREE.Vector3(...v.pos).sub(VIEW_TARGET).normalize());

  viewButtons.forEach(b => b.classList.toggle('active', b.dataset.view === key));
  camPillBtns.forEach(b => b.classList.toggle('active', b.dataset.camPill === key));
}

viewButtons.forEach(b => b.addEventListener('click', () => switchCameraPreset(b.dataset.view)));
camPillBtns.forEach(b => b.addEventListener('click', () => switchCameraPreset(b.dataset.camPill)));
gizmoAxisBtns.forEach(b => b.addEventListener('click', (e) => {
  e.stopPropagation();
  switchCameraPreset(b.dataset.gizmoView);
}));
if (vpFocusBtn) vpFocusBtn.addEventListener('click', focusCameraOnSelection);
if (vpQuadBtn) vpQuadBtn.addEventListener('click', () => { if (fourViewBtn) fourViewBtn.click(); });

// --- Modo "4 vistas a la vez" (como Cinema4D): Perspectiva / Frente /
// Izquierda / Arriba, todas dibujadas juntas en un solo canvas dividido en
// cuatro. Las camaras de Frente/Izquierda/Arriba quedan fijas (no son las
// mismas que usa el boton de una sola vista); tocar dentro de un cuadrante
// hace que ese pase a ser el "activo" para orbitar/seleccionar/mover.
function setupGridCam(cam, viewKey) {
  const v = VIEWS[viewKey];
  cam.up.set(v.up[0], v.up[1], v.up[2]);
  cam.position.set(v.pos[0], v.pos[1], v.pos[2]);
  cam.lookAt(VIEW_TARGET);
}
setupGridCam(gridFrontCam, 'front');
setupGridCam(gridLeftCam, 'left');
setupGridCam(gridTopCam, 'top');

const GRID_CAMS = { tl: perspCam, tr: gridFrontCam, bl: gridLeftCam, br: gridTopCam };

// Si no es null, ESE cuadrante ocupa todo el canvas (los otros 3 quedan
// escondidos, no destruidos) -- el boton "⛶" de cada cuadrante lo prende,
// "Volver a 4 vistas" lo apaga. Sigue siendo "modo 4 vistas" por dentro
// (fourViewMode no cambia), solo que se dibuja/toca uno solo por vez.
let maximizedQuadrant = null;

function quadrantAt(clientX, clientY) {
  if (maximizedQuadrant) return maximizedQuadrant;
  const rect = wrap.getBoundingClientRect();
  const isRight = (clientX - rect.left) >= rect.width / 2;
  const isBottom = (clientY - rect.top) >= rect.height / 2;
  if (!isRight && !isBottom) return 'tl';
  if (isRight && !isBottom) return 'tr';
  if (!isRight && isBottom) return 'bl';
  return 'br';
}

function quadrantRectDOM(q) {
  const rect = wrap.getBoundingClientRect();
  if (maximizedQuadrant) return { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
  const halfW = rect.width / 2, halfH = rect.height / 2;
  const left = (q === 'tr' || q === 'br') ? rect.left + halfW : rect.left;
  const top = (q === 'bl' || q === 'br') ? rect.top + halfH : rect.top;
  return { left, top, width: halfW, height: halfH };
}

// Mismo rectangulo que quadrantRectDOM pero en el sistema de coordenadas
// que usan renderer.setViewport/setScissor y TransformControls.viewport:
// pixeles CSS con origen abajo-izquierda (WebGL), no arriba-izquierda
// (DOM). Se comparte entre el render de las 4 vistas y el ajuste de
// TransformControls para que nunca queden desincronizados.
function quadrantGLRect(q, w, h) {
  if (maximizedQuadrant) return { x: 0, y: 0, w, h };
  const hw = Math.round(w / 2), hh = Math.round(h / 2);
  switch (q) {
    case 'tl': return { x: 0,  y: hh, w: hw,     h: h - hh };
    case 'tr': return { x: hw, y: hh, w: w - hw, h: h - hh };
    case 'bl': return { x: 0,  y: 0,  w: hw,     h: hh };
    default:   return { x: hw, y: 0,  w: w - hw, h: hh }; // 'br'
  }
}

function setActiveQuadrant(q) {
  const cam = GRID_CAMS[q];
  if (!cam) return;
  activeQuadrant = q;
  useCamera(cam);
  // TransformControls trae de fabrica una propiedad "viewport" pensada
  // justo para esto (varias camaras compartiendo un canvas con
  // setViewport/setScissor) -- sin ella, calcula donde toca el dedo usando
  // el canvas COMPLETO, entonces el gizmo se arrastraba mal en cualquier
  // cuadrante que no fuera el canvas entero.
  const r = quadrantGLRect(q, wrap.clientWidth, wrap.clientHeight);
  transform.viewport = new THREE.Vector4(r.x, r.y, r.w, r.h);
  // El gizmo (TransformControls) recalcula la posicion/escala REAL de sus
  // manijas (la que se usa para detectar el arrastre) recien cuando se lo
  // renderiza -- eso pasa una vez por cuadro, en el prox requestAnimationFrame.
  // Si el dedo toca justo el gizmo en el MISMO toque que cambia de
  // cuadrante (antes de que corra ese proximo cuadro), todavia estaria
  // calibrado para el cuadrante ANTERIOR y el arrastre fallaria o agarraria
  // el eje que no es. Se fuerza el recalculo aca mismo, en el momento de
  // cambiar de cuadrante (este listener corre en fase de captura, ANTES
  // que TransformControls procese el mismo toque), para que ya este listo.
  if (transformHelper.parent !== scene) scene.add(transformHelper);
  transformHelper.updateMatrixWorld();
}

// OrbitControls calcula cuanto paneas dividiendo el arrastre del dedo por
// el ANCHO/ALTO COMPLETO del canvas (asume que la camara siempre llena toda
// la pantalla). En el modo "4 vistas" cada camara solo dibuja en un cuarto
// del canvas, asi que sin corregir esto el paneo queda mucho mas duro/lento
// de lo que se ve en pantalla (a veces ni se nota que se movio). Se "parcha"
// _pan (metodo privado, pero accesible, mismo truco que ya se usa con
// _quat/_quatInverse) para escalarlo segun el tamano real del cuadrante
// activo.
const orbitPanOriginal = orbit._pan.bind(orbit);
orbit._pan = function (deltaX, deltaY) {
  if (!fourViewMode) { orbitPanOriginal(deltaX, deltaY); return; }
  const r = quadrantGLRect(activeQuadrant, wrap.clientWidth, wrap.clientHeight);
  orbitPanOriginal(deltaX * (wrap.clientWidth / r.w), deltaY * (wrap.clientHeight / r.h));
};

// La rueda actua sobre la vista que esta bajo el mouse, sin tocarla antes
// (como en Blender y Cinema 4D). Va en captura sobre #canvasWrap para elegir
// la camara ANTES de que OrbitControls reciba la rueda en el canvas. Con un
// boton apretado (arrastrando algo) no se cambia de vista.
wrap.addEventListener('wheel', (e) => {
  if (!fourViewMode || e.buttons || e.target !== renderer.domElement) return;
  const q = quadrantAt(e.clientX, e.clientY);
  if (q !== activeQuadrant) setActiveQuadrant(q);
}, { capture: true, passive: true });

// Zoom hacia donde apunta el mouse. OrbitControls mide el puntero contra el
// canvas completo; en "4 vistas" hay que medirlo contra el cuadrante activo.
orbit.zoomToCursor = true;
const orbitZoomParamsOriginal = orbit._updateZoomParameters.bind(orbit);
orbit._updateZoomParameters = function (x, y) {
  if (fourViewMode) {
    const q = quadrantRectDOM(activeQuadrant), c = renderer.domElement.getBoundingClientRect();
    x = c.left + (x - q.left) * (c.width / q.width);
    y = c.top + (y - q.top) * (c.height / q.height);
  }
  orbitZoomParamsOriginal(x, y);
};

const fourViewBtn = document.getElementById('fourViewBtn');
fourViewBtn.addEventListener('click', () => {
  fourViewMode = !fourViewMode;
  wrap.classList.toggle('four-view', fourViewMode);
  fourViewBtn.classList.toggle('active', fourViewMode);
  if (vpQuadBtn) vpQuadBtn.classList.toggle('active', fourViewMode);
  if (fourViewMode) {
    viewButtons.forEach(b => b.classList.remove('active'));
    camPillBtns.forEach(b => b.classList.remove('active'));
    setActiveQuadrant('tl');
  } else {
    restoreQuadView();
    setView(currentViewKey);
  }
});

// Boton "⛶" en la esquina de cada cuadrante: lo agranda a pantalla
// completa sin salir del modo 4 vistas (las otras 3 camaras siguen ahi,
// solo escondidas) -- "Volver a 4 vistas" deshace esto.
document.querySelectorAll('.vp-max-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const q = btn.dataset.q;
    maximizedQuadrant = q;
    wrap.classList.add('quad-maximized');
    setActiveQuadrant(q);
    handleResize(); // recalcula transform.viewport para el rect a pantalla completa
  });
});
function restoreQuadView() {
  if (!maximizedQuadrant) return;
  maximizedQuadrant = null;
  wrap.classList.remove('quad-maximized');
  handleResize(); // vuelve transform.viewport al cuarto que le toca al cuadrante activo
}
const quadRestoreBtn = document.getElementById('quadRestoreBtn');
if (quadRestoreBtn) quadRestoreBtn.addEventListener('click', restoreQuadView);

// --- Resize ---
function handleResize() {
  const w = wrap.clientWidth, h = wrap.clientHeight;
  const aspect = w / h;
  perspCam.aspect = aspect;
  perspCam.updateProjectionMatrix();
  // Los cuadrantes del modo "4 vistas" miden la mitad de ancho y la mitad
  // de alto que el canvas completo, asi que conservan el mismo aspect --
  // por eso orthoCam y las tres camaras fijas de la grilla usan el mismo
  // calculo de encuadre.
  [orthoCam, gridFrontCam, gridLeftCam, gridTopCam].forEach(cam => {
    cam.left = -ORTHO_HALF_HEIGHT * aspect;
    cam.right = ORTHO_HALF_HEIGHT * aspect;
    cam.top = ORTHO_HALF_HEIGHT;
    cam.bottom = -ORTHO_HALF_HEIGHT;
    cam.updateProjectionMatrix();
  });
  renderer.setSize(w, h);
  if (fourViewMode) {
    const r = quadrantGLRect(activeQuadrant, w, h);
    transform.viewport = new THREE.Vector4(r.x, r.y, r.w, r.h);
  }
}
window.addEventListener('resize', handleResize);

// El gizmo de mover/rotar/escalar (TransformControls) es UN SOLO objeto
// compartido -- no hay una copia independiente por camara. Su geometria de
// verdad (la que se usa para detectar el arrastre, no solo como se dibuja)
// se recalcula cada vez que se lo renderiza, segun la camara que tenga
// asignada en ESE instante (`transform.camera`). El bug original (arreglado
// antes) era que ese `transform.camera` se REASIGNABA a cada una de las 4
// camaras por turno dentro de este mismo barrido de render -- asi que al
// terminar el cuadro, siempre quedaba calibrado para la ULTIMA camara del
// barrido fijo ('br' = "Arriba"), sin importar en que cuadrante estuviera
// tocando el dedo. `setActiveQuadrant()` es el UNICO lugar que cambia
// `transform.camera` ahora (ver esa funcion) -- por eso ya no hace falta
// sacar el gizmo de la escena durante este barrido para evitar que se
// recalibre mal: como `transform.camera` nunca se toca aca, se lo puede
// dejar SIEMPRE en la escena y que las 4 camaras lo dibujen, sin volver a
// romper el arrastre (que sigue funcionando solo en el cuadrante activo,
// que es el unico al que _pan/viewport/transform.camera estan calibrados).
// Antes (sept. 2026) el gizmo se sacaba de la escena en los otros 3
// cuadrantes como forma de garantizar la calibracion -- pero eso lo hacia
// "desaparecer" cada vez que se miraba un cuadrante que no fuera el activo,
// que es justo lo que Andres reporto como molesto ("se sale", "no se ve en
// todas las camaras a la vez"). Como la calibracion ya no depende de este
// barrido, mostrarlo en los 4 a la vez es seguro.
function renderFourView(onlyActive) { // onlyActive: las otras vistas quedan como estaban
  const w = wrap.clientWidth, h = wrap.clientHeight;
  if (maximizedQuadrant) {
    // Un cuadrante "maximizado" dibuja solo, a pantalla completa -- las
    // otras 3 camaras ni se renderizan (no hace falta scissor de sobra).
    const cam = GRID_CAMS[maximizedQuadrant];
    transform.camera = cam;
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, w, h);
    aimGrid(cam, h);
    partFX.draw(cam);
    if (transform.camera !== activeCamera) {
      transform.camera = activeCamera;
      transformHelper.updateMatrixWorld();
    }
    return;
  }
  renderer.setScissorTest(true);
  (onlyActive ? [activeQuadrant] : ['tl', 'tr', 'bl', 'br']).forEach(q => {
    const r = quadrantGLRect(q, w, h);
    const cam = GRID_CAMS[q];
    // Calibra el gizmo para la camara de ESTE cuadrante al dibujarlo, asi
    // ningun cuadrante hereda ejes ocultos o escala de otro (ej. X oculto
    // en Izquierda desapareciendo tambien en 3D, Frente y Arriba).
    transform.camera = cam;
    renderer.setViewport(r.x, r.y, r.w, r.h);
    renderer.setScissor(r.x, r.y, r.w, r.h);
    aimGrid(cam, r.h);
    partFX.draw(cam);
  });
  renderer.setScissorTest(false);
  renderer.setViewport(0, 0, w, h);
  // Restaura inmediatamente la camara del cuadrante activo y sus matrices
  // antes de que termine el cuadro, para que el arrastre/picking siga
  // calibrado solo al cuadrante activo.
  transform.camera = activeCamera;
  transformHelper.updateMatrixWorld();
}

function syncMirrorTransform(entry) {
  const srcEntry = sceneObjects.get(entry.isMirrorOf);
  // El Nulo de Simetria (padre de este espejo) guarda que eje usar
  // (symAxis) y cuanta separacion extra del centro pedir (symOffset) --
  // antes esto se leia en ningun lado y siempre se espejaba fijo sobre X
  // sin separacion, por eso "Eje de Espejo" y "Separacion Centro" no
  // hacian nada visible.
  const symEntry = entry.parentId != null ? sceneObjects.get(entry.parentId) : null;
  const ax = symAxisIndex(symEntry ? symEntry.symAxis : 'x');
  const offset = (symEntry && symEntry.symOffset) ? symEntry.symOffset : 0;
  // Mirror position: invertir SOLO el eje elegido, y sumarle la separacion
  // pedida hacia el mismo lado en el que ya esta el original (o hacia +
  // si el original esta justo en el centro, offset 0 en ese eje).
  const srcP = [srcEntry.mesh.position.x, srcEntry.mesh.position.y, srcEntry.mesh.position.z];
  const side = Math.sign(srcP[ax]) || 1;
  const mirrorP = srcP.slice();
  mirrorP[ax] = -srcP[ax] - side * offset;
  entry.mesh.position.set(mirrorP[0], mirrorP[1], mirrorP[2]);
  // Mirror rotation: negar los DOS componentes que no son el eje elegido
  // (el mismo truco que antes, pero generalizado: espejar sobre X negaba
  // Y/Z, espejar sobre Y negaria X/Z, espejar sobre Z negaria X/Y).
  const srcR = [srcEntry.mesh.rotation.x, srcEntry.mesh.rotation.y, srcEntry.mesh.rotation.z];
  const mirrorR = srcR.map((v, i) => (i === ax ? v : -v));
  entry.mesh.rotation.set(mirrorR[0], mirrorR[1], mirrorR[2]);
  // Mirror scale: positive scale (no negative scale culling)
  entry.mesh.scale.set(
    srcEntry.mesh.scale.x,
    srcEntry.mesh.scale.y,
    srcEntry.mesh.scale.z
  );
}

// ===================== Guías de centro (estilo InDesign) =====================
function showGuidesState() {
  const name = toolMode === 'spline' ? 'Guías' : 'Centros';
  guidesToggleBtn.querySelector('span').textContent = name + (guidesOn ? ': ON' : ': OFF');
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
    if (otherId === id || other.kind === 'null' || other.kind === 'spline' || isLightKind(other.kind) || !other.visible || isAncestorHidden(other) || isOffView(other)) return;
    if (multiSelectedIds.size && selectionIds().some(s => s === otherId || isDescendantOf(otherId, s))) return;
    if (isDescendantOf(otherId, id) || isDescendantOf(id, otherId) || isOwnCopy(otherId, id) || isBoolOperand(other)) return;
    other.mesh.updateMatrixWorld(true);
    others.push(entryWorldBox(other));
  });
  let free = ['x', 'y', 'z'].filter(a => !transform.axis || transform.axis.includes(a.toUpperCase()));
  // El centro no puede despegar ni hundir lo que el imán acaba de apoyar
  if (snapEnabled) free = free.filter(a => !magnetHeld.has(a));
  if (entry.kind === 'hardware') {
    // Se centra sobre la cara, pero no a lo largo de su eje: quedaria hundido
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(entry.mesh.getWorldQuaternion(new THREE.Quaternion()));
    free = free.filter(a => Math.abs(up[a]) < 0.7);
  }
  const px = mmPerPixelAt(boxA.getCenter(new THREE.Vector3()));
  const found = findCenters(boxA, others, free, (COARSE_POINTER ? 14 : 9) * px);
  const move = new THREE.Vector3();
  Object.keys(found).forEach(a => { move[a] = -found[a].diff; });
  moveEntryWorld(entry, move.x, move.y, move.z);
  drawCenters(centerLines, boxA.translate(move), found, px, activeCamera.position);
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
    // Derecha como la pieza; en la tapa de arriba o abajo, como se la mira.
    const up = new THREE.Vector3(0, 1, 0);
    const out = n.clone().applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld)).normalize();
    if (Math.abs(out.y) > 0.9) {
      up.applyQuaternion(cam.quaternion).setY(0);
      if (Math.abs(up.x) > Math.abs(up.z)) up.set(Math.sign(up.x), 0, 0); else up.set(0, 0, Math.sign(up.z) || -1);
    }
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
  addSticker(entry, loaded, spot);
});

// widthMm: tamaño real del diseño, si se conoce; se respeta cuando cabe.
function addSticker(entry, loaded, spot, widthMm) {
  if (!entry.mesh.geometry.boundingBox) entry.mesh.geometry.computeBoundingBox();
  const scale = stickerScale(entry.mesh), size = entry.mesh.geometry.boundingBox.getSize(new THREE.Vector3());
  const face = ['x', 'y', 'z']
    .filter((a, i) => i !== spot.n.map(Math.abs).indexOf(Math.max(...spot.n.map(Math.abs))))
    .map(a => size[a] * Math.abs(scale[a]));
  const aspect = loaded.width / loaded.height;
  const small = Math.min(face[0], face[1]), big = Math.max(face[0], face[1]);
  const fits = widthMm && Math.max(widthMm, widthMm / aspect) <= big * 0.95 && Math.min(widthMm, widthMm / aspect) <= small * 0.95;
  const width = Math.max(1, Math.round(fits ? widthMm : small * 0.6 * Math.min(aspect, big / small)));
  const sticker = { id: Date.now(), src: loaded.dataUrl, aspect, size: width, rot: 0, ...spot };
  entry.stickers = [...(entry.stickers || []), sticker];
  stickerActive = sticker.id;
  startStickerMove(entry);
  pushHistory();
}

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

// ===================== Diseño a PNG sin fondo (vendor/DesignPng.js) =====================
function designChosenIds() {
  return new Set(selectionIds().flatMap(id => getSubtreeIds(id)));
}

// Lo que se dibuja: las piezas visibles con sus calcomanías, y las curvas.
function designItems(onlyChosen) {
  updateStickers();
  const chosen = onlyChosen ? designChosenIds() : null;
  const out = [];
  sceneObjects.forEach(entry => {
    if (chosen && !chosen.has(entry.id)) return;
    if (!entry.visible || isAncestorHidden(entry) || isBoolOperand(entry) || entry.kind === 'null' || isLightKind(entry.kind)) return;
    const mesh = entry.mesh;
    mesh.updateWorldMatrix(true, false);
    if (entry.kind === 'spline') {
      if (!entry.splinePoints || entry.splinePoints.length < 2) return;
      let points;
      if (hasHandles(entry)) points = SplinePath.sample(entry.splinePoints, entry.splineHandles, !!entry.closed);
      else {
        const p = mesh.geometry.attributes.position;
        points = Array.from({ length: p.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(p, i));
      }
      out.push({ points: points.map(p => p.clone().applyMatrix4(mesh.matrixWorld)), closed: !!entry.closed, color: mesh.material.color.clone() });
      return;
    }
    if (!mesh.isMesh || !mesh.geometry || !mesh.geometry.attributes.position) return;
    out.push({ geometry: mesh.geometry, material: mesh.material, matrix: mesh.matrixWorld.clone() });
    const state = mesh.userData.stickerState;
    if (state) state.meshes.forEach(s => {
      if (!s.material.map) return;
      s.updateWorldMatrix(true, false);
      out.push({ geometry: s.geometry, material: s.material, matrix: s.matrixWorld.clone(), order: 1 });
    });
  });
  return out;
}

// Acostado en el piso se mira desde arriba; parado, de frente.
function designGuessView(items) {
  const box = new THREE.Box3(), v = new THREE.Vector3();
  items.forEach(it => {
    if (it.points) it.points.forEach(p => box.expandByPoint(p));
    else {
      const p = it.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) box.expandByPoint(v.fromBufferAttribute(p, i).applyMatrix4(it.matrix));
    }
  });
  const s = box.getSize(new THREE.Vector3());
  return s.y < s.z * 0.5 ? 'top' : 'front';
}

let pendingDesign = null; // calcomanía hecha, esperando que se toque una pieza
let designTap = null;
const designRow = document.getElementById('designRow');

function cancelDesign() {
  if (!pendingDesign) return;
  pendingDesign = designTap = null;
  designRow.style.display = 'none';
  document.getElementById('defaultToolOptions').style.display = '';
}

const designPng = createDesignPng({
  items: designItems,
  hasChosen: () => designItems(true).length > 0,
  guessView: designGuessView,
  render: (items, options) => renderDesign(renderer, items, { ...options, camera: activeCamera, environment: scene.environment }),
  name() {
    const e = selectedId != null ? sceneObjects.get(selectedId) : null;
    return (e ? getOutlinerDisplayName(e) : 'diseno').replace(/[<>:"/\\|?*]+/g, '-').trim() || 'diseno';
  },
  async use({ canvas, widthMm }) {
    const src = canvas.toDataURL('image/png');
    await loadTextureFromDataUrl(src);
    stopStickerMove();
    selectObject(null);
    if (!['translate', 'rotate', 'scale'].includes(toolMode)) setMode('translate');
    pendingDesign = { loaded: { dataUrl: src, width: canvas.width, height: canvas.height }, widthMm };
    designRow.style.display = '';
    document.getElementById('defaultToolOptions').style.display = 'none';
  }
});
function openDesignPng() {
  cancelDesign();
  stopStickerMove();
  designPng.open();
}
exportBtn.addEventListener('click', openDesignPng);
document.getElementById('vpPngBtn').addEventListener('click', openDesignPng);
document.getElementById('designCancelBtn').addEventListener('click', cancelDesign);
window.addEventListener('keydown', (e) => { if (e.key === 'Escape') cancelDesign(); });

// Un toque sobre una pieza pega ahí el diseño; arrastrar sigue girando la vista.
wrap.addEventListener('pointerdown', (e) => {
  if (!pendingDesign || e.target !== renderer.domElement || e.button !== 0 || !e.isPrimary) return;
  designTap = { id: e.pointerId, x: e.clientX, y: e.clientY };
}, { capture: true });
window.addEventListener('pointerup', (e) => {
  const t = designTap;
  if (!pendingDesign || !t || e.pointerId !== t.id) return;
  designTap = null;
  if (Math.hypot(e.clientX - t.x, e.clientY - t.y) > (e.pointerType === 'mouse' ? 4 : 10)) return;
  tap = null; // este toque no elige: pega
  let best = null;
  sceneObjects.forEach(entry => {
    if (!takesStickers(entry) || !entry.visible || isAncestorHidden(entry) || isBoolOperand(entry) || isLocked(entry)) return;
    const found = stickerHit(entry, t.x, t.y);
    if (found && (!best || found.hit.distance < best.found.hit.distance)) best = { entry, found };
  });
  if (!best) return;
  const { loaded, widthMm } = pendingDesign;
  cancelDesign();
  selectObject(best.entry.id);
  addSticker(best.entry, loaded, stickerSpot(best.entry, best.found), widthMm);
  centerLines.clear();
}, { capture: true });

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

// Al reproducir la animacion se ve a la misma nitidez de siempre. Solo si va a
// saltos (y bajarla de verdad ayuda) se baja un escalon; despues se recupera.
const preview = { on: false, level: 0 };
const viewRatio = () => Math.min(window.devicePixelRatio, 2);
const previewSteps = () => [viewRatio(), ...[1, 0.75, 0.55].filter(r => r < viewRatio() - 0.01)];
function setViewRatio(ratio) {
  if (renderer.getPixelRatio() === ratio) return;
  renderer.setPixelRatio(ratio);
  renderer.setSize(wrap.clientWidth, wrap.clientHeight);
}
// Se decide con la mediana de 20 cuadros: un tiron suelto no cuenta
function previewMeasure(ms, now) {
  const p = preview;
  if (p.skip > 0) { p.skip--; return; }
  p.times.push(Math.min(ms, 200));
  if (p.times.length < 20) return;
  const median = p.times.sort((a, b) => a - b)[10];
  p.times = [];
  if (p.check) { // recien bajada: si no mejoro, el problema no es la nitidez
    const before = p.check;
    p.check = 0;
    if (median > before * 0.85) { p.level--; p.useless = true; p.skip = 3; return; }
  }
  p.slow = median > 36 ? p.slow + 1 : 0; // menos de unos 28 cuadros por segundo
  p.fast = median < 22 ? p.fast + 1 : 0;
  if (p.slow >= 2 && !p.useless && p.level < previewSteps().length - 1) {
    p.level++;
    p.check = median;
    p.retry = now + p.wait;
    p.wait *= 2;
  } else if (p.fast >= 2 && p.level > 0 && now > p.retry) {
    p.level--;
  } else return;
  p.slow = p.fast = 0;
  p.skip = 3;
}
function previewQuality() {
  const playing = !!animation?.playing(), now = performance.now();
  if (!playing) {
    if (preview.on) { preview.on = false; setViewRatio(viewRatio()); }
    return;
  }
  if (!preview.on) Object.assign(preview, { on: true, level: 0, last: now, times: [], skip: 10, slow: 0, fast: 0, check: 0, useless: false, retry: 0, wait: 5000 });
  else previewMeasure(now - preview.last, now);
  preview.last = now;
  setViewRatio(previewSteps()[Math.min(preview.level, previewSteps().length - 1)]);
}

function animate() {
  requestAnimationFrame(animate);
  if (realRender.isOpen() || videoOut.busy()) return; // la tarjeta grafica queda libre para el render
  nav.step();
  orbit.update();
  tickRig();
  animation?.tick();
  solveAimConstraints();
  previewQuality();
  if (sculptDragging) sculptStep();
  if (hairDragging && pendingHairPoint) {
    const p = nextHairPoint(pendingHairPoint.clientX, pendingHairPoint.clientY);
    const last = hairPoints[hairPoints.length - 1];
    if (!last || last.distanceTo(p) >= HAIR_MIN_SPACING) {
      hairPoints.push(p);
      updateHairPreview();
    }
  }
  // Live symmetry: for every mirror object, track the original's local transform
  sceneObjects.forEach(entry => {
    if (!entry.isMirrorOf) return;
    const srcEntry = sceneObjects.get(entry.isMirrorOf);
    if (!srcEntry) return;
    syncMirrorTransform(entry);
    entry.stickers = srcEntry.stickers;
    entry.bevelLook = srcEntry.bevelLook;
    entry.sideLook = srcEntry.sideLook;
    if (srcEntry.mesh.material && entry.mesh.material) {
      // Una Calcomania extruida tiene DOS materiales (frente y lados, ver
      // applyDecalExtrusion) -- se emparejan por indice para que cada uno
      // mantenga su PROPIO color (el "DoubleSide" de siempre solo aplica al
      // caso de un solo material: una figura solida ya tiene sus dos caras
      // reales, forzar DoubleSide ahi no hace falta).
      const srcMats = Array.isArray(srcEntry.mesh.material) ? srcEntry.mesh.material : [srcEntry.mesh.material];
      const dstMats = Array.isArray(entry.mesh.material) ? entry.mesh.material : [entry.mesh.material];
      if (!Array.isArray(entry.mesh.material)) entry.mesh.material.side = THREE.DoubleSide;
      for (let i = 0; i < srcMats.length && i < dstMats.length; i++) {
        const sm = srcMats[i], dm = dstMats[i];
        dm.opacity = sm.opacity;
        dm.transparent = !!sm.map || sm.opacity < 1.0;
        dm.color.copy(sm.color);
        dm.roughness = sm.roughness;
        dm.metalness = sm.metalness;
        dm.wireframe = sm.wireframe;
      }
    }
  });

  // Live clonador: los hijos existentes del clonador (matriz/lineal/circular)
  // siguen al objeto original en posicion/rotacion/escala/material SIN
  // destruir y recrear nada -- eso queda solo para cuando se toca un
  // parametro propio del clonador (cantidad, separacion, radio, modo).
  sceneObjects.forEach(entry => {
    if (entry.clonerMode == null) return;
    syncClonerChildrenLive(entry);
  });

  // Color propio del bisel y del costado (no hace nada si no se eligio)
  sceneObjects.forEach(syncBevelLooks);

  // Live "adaptar a curva": si el objetivo se mueve/rota/escala con el
  // gizmo (no que cambie de FORMA, eso ya lo cubre regenerateEntryFromPoints
  // -> relayoutTextsAttachedTo), el Texto 3D pegado a el lo sigue al
  // instante sin rearmar las letras en cada cuadro.
  sceneObjects.forEach(entry => {
    if (entry.kind !== 'text' || entry.textSplineTargetId == null) return;
    const target = sceneObjects.get(entry.textSplineTargetId);
    if (!target) return;
    entry.mesh.position.copy(target.mesh.position);
    entry.mesh.quaternion.copy(target.mesh.quaternion);
    entry.mesh.scale.copy(target.mesh.scale);
  });

  updateBooleans(false);
  updateModifierView();
  updateBooleanView();
  updateStickers();
  applyXray();
  openings.drill(); // huecos de puertas y ventanas
  softbody.tick(); // tela y cuerda cayendo
  looks.tick();
  sceneObjects.forEach(e => { if (e.texMM) updateBoxSize(e, getFrontMaterial(e)); });
  hardware.drill(); // agujeros bajo tornillos y pernos (antes de que Armado mueva las piezas)
  assembly.apply();
  const walkCam = walk.frame();
  const tourCam = tour.frame();
  cameras.tick(!!(tourCam || walkCam));
  fur.update();
  partFX.tick();
  partFX.applySpin(!!(tourCam || walkCam));
  fur.sync();
  gather?.apply();
  if (typeof neonTunnel !== 'undefined' && neonTunnel) neonTunnel.tick();
  if (typeof infiniteLoop !== 'undefined' && infiniteLoop) infiniteLoop.tick();
  tickAllLightning(sceneObjects, performance.now() * 0.001);
  // Las sombras no dependen de la camara: mientras solo se mueve, se reusan.
  // Quieta, se calculan una vez por cuadro (no una por cada vista).
  const moving = !tourCam && !transform.dragging && nav.moving(activeCamera, fourViewMode + ' ' + maximizedQuadrant + ' ' + !!walkCam);
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = !moving;
  if (!tourCam && !walkCam && !preview.on && !gather?.playing) pickPaint?.show();
  const unseen = preview.on ? [transformHelper, handleGroup].filter(o => o.visible) : [];
  unseen.forEach(o => { o.visible = false; });
  if (tourCam || walkCam) {
    renderTour(tourCam || walkCam);
  } else if (fourViewMode) {
    renderFourView(moving);
    transform.camera = activeCamera; // deja la camara "activa" lista para el picking/gizmo del cuadrante tocado
  } else {
    aimGrid(activeCamera, wrap.clientHeight);
    partFX.draw(activeCamera);
    updateAxisGizmo();
  }
  renderer.shadowMap.autoUpdate = true; // los demas dibujos (fotos, export) como siempre
  pickPaint?.hide(); // solo se ve en el visor: nunca en videos ni exportados
  unseen.forEach(o => { o.visible = true; });
  gather?.restore();
  partFX.restoreSpin();
  assembly.restore();
  restoreXray();
  tickShapes();
  tickSplineOverlay();
  updateHUDPositions();
  updateBrushCursor();
}

// Recorrido de camara (vendor/CameraTour.js)
// Dibuja la escena sin grilla, flechas, curvas ni marcas
function hideEditorMarks() {
  const hidden = [];
  const hide = o => { if (o && o.visible) { o.visible = false; hidden.push(o); } };
  [grid, fineGrid, transformHelper, handleGroup, dashedGuideLine, snapGuideMesh, snapPlaneMesh, axisGuideGroup, rigOverlay, boolGhosts, animation?.marks].forEach(hide);
  sceneObjects.forEach(e => {
    if (e.kind === 'spline' || e.kind === 'camera') hide(e.mesh);
    else if (e.kind === 'null' || isLightKind(e.kind)) e.mesh.children.forEach(c => { if (c.isLineSegments || (c.isMesh && c.renderOrder === 999)) hide(c); });
  });
  return hidden;
}
function renderTour(cam) {
  const hidden = hideEditorMarks();
  renderer.setScissorTest(false);
  const size = renderer.getSize(new THREE.Vector2());
  renderer.setViewport(0, 0, size.x, size.y);
  partFX.draw(cam);
  hidden.forEach(o => { o.visible = true; });
}
function tourCurves() {
  return Array.from(sceneObjects.values())
    .filter(e => e.kind === 'spline' && e.splinePoints && e.splinePoints.length > 1 && generatorOfCopy(e.id) == null)
    .map((e, i) => ({
      id: e.id, entry: e, name: e.name || `Curva ${i + 1}`,
      points: () => {
        e.mesh.updateWorldMatrix(true, false);
        return SplinePath.sample(e.splinePoints, handlesOf(e), isClosedCurve(e), 24)
          .map(p => p.clone().applyMatrix4(e.mesh.matrixWorld));
      }
    }));
}
const tour = createCameraTour({
  wrap,
  renderer,
  bar: document.querySelector('#viewportControls .vp-overlay-bar'),
  curves: () => tourCurves(),
  selectedCurveId: () => (sceneObjects.get(selectedId) && sceneObjects.get(selectedId).kind === 'spline' ? selectedId : null),
  begin: () => {
    cameras.close();
    if (fourViewMode && fourViewBtn) fourViewBtn.click();
    setMode('translate');
    selectMany([]);
  },
  drawPath: () => {
    selectMany([]);
    switchCameraPreset('top');
    setMode('spline');
  },
  save: () => pushHistory(),
  realVideo: (info) => { selectMany([]); realRender.openVideo(info); },
  saveVideo: info => { selectMany([]); saveVideo(info); },
  showToast
});

// Camaras como figuras (vendor/Cameras.js)
const cameras = createCameras({
  wrap,
  orbit,
  perspCam,
  sceneObjects,
  bar: document.querySelector('#viewportControls .vp-overlay-bar'),
  curves: () => tourCurves(),
  targets: () => Array.from(sceneObjects.values())
    .filter(e => !isLightKind(e.kind) && e.kind !== 'spline' && generatorOfCopy(e.id) == null)
    .map(e => ({ id: e.id, name: getOutlinerDisplayName(e) })),
  center: entry => {
    const box = entryWorldBox(entry);
    return box.isEmpty() ? entry.mesh.getWorldPosition(new THREE.Vector3()) : box.getCenter(new THREE.Vector3());
  },
  create: (pos, quat, cam) => {
    const built = buildObject('camera');
    built.node.position.copy(pos);
    built.node.quaternion.copy(quat);
    scene.add(built.node);
    const id = objIdCounter++;
    built.pickMesh.userData.ownerId = id;
    let n = 1;
    const names = new Set(Array.from(sceneObjects.values(), e => e.name));
    while (names.has(`Cámara ${n}`)) n++;
    sceneObjects.set(id, { id, kind: 'camera', mesh: built.node, pickMesh: built.pickMesh, visible: true, parentId: null, sculpted: false, name: `Cámara ${n}`, collapsed: false, cam });
    renderLayerList();
    return id;
  },
  selected: () => selectedId,
  select: id => selectMany([id]),
  deselect: () => selectMany([]),
  beforeView: () => {
    tour.close();
    if (fourViewMode && fourViewBtn) fourViewBtn.click();
    if (activeCamera !== perspCam) setView('perspective');
    setMode('translate');
  },
  isFree: () => !fourViewMode && activeCamera === perspCam,
  closeOthers: () => tour.close(),
  calm: () => { orbit._sphericalDelta.set(0, 0, 0); orbit._panOffset.set(0, 0, 0); orbit._scale = 1; },
  mmPerPx: point => mmPerPixelAt(point),
  drawPath: () => {
    selectMany([]);
    switchCameraPreset('top');
    setMode('spline');
  },
  save: () => pushHistory(),
  realVideo: info => { selectMany([]); realRender.openVideo(info); },
  saveVideo: info => { selectMany([]); saveVideo(info); },
  toast: showToast
});

// Modo Caminar (vendor/Walk.js)
const walk = createWalk({
  THREE,
  wrap,
  orbit,
  camera: perspCam,
  bar: document.querySelector('#viewportControls .vp-overlay-bar'),
  begin: () => {
    cameras.close();
    if (fourViewMode && fourViewBtn) fourViewBtn.click();
    if (activeCamera !== perspCam) switchCameraPreset('perspective');
    setMode('translate');
    selectMany([]);
  },
  stillValid: () => !fourViewMode && activeCamera === perspCam,
  sceneBox,
  solids: () => Array.from(sceneObjects.values())
    .filter(o => o.kind !== 'null' && o.kind !== 'spline' && !isLightKind(o.kind) && o.visible && !isAncestorHidden(o))
    .map(o => { o.mesh.updateWorldMatrix(true, true); return o.pickMesh; }),
  showToast
});

// Animacion de armado (vendor/Assembly.js)
// Las filas desde la raiz hasta una figura, con los mismos nombres que las capas
function assemblyPath(id) {
  const path = [];
  for (let e = sceneObjects.get(id); e && path.length < 50; e = sceneObjects.get(e.parentId)) {
    const base = e.boolOp && !e.name ? boolOperands(e)[0] : null; // hay varios "Booleano": decir de que
    path.unshift({ id: e.id, entry: e, name: getOutlinerDisplayName(e) + (base ? ` (${getOutlinerDisplayName(base)})` : '') });
  }
  return path;
}
const assembly = createAssembly({
  wrap,
  bar: document.querySelector('#viewportControls .vp-overlay-bar'),
  overlays: [transformHelper, handleGroup],
  view: () => (!fourViewMode && activeCamera === perspCam ? { camera: perspCam, target: orbit.target } : null),
  getPieces: () => Array.from(sceneObjects.values())
    .filter(e => e.visible && e.mesh.isMesh && e.kind !== 'null' && e.kind !== 'spline' && !isLightKind(e.kind) &&
      e.mesh.geometry.attributes.position && !isAncestorHidden(e) && !isBoolOperand(e))
    .map(e => ({
      id: e.id, entry: e, name: getOutlinerDisplayName(e), round: ['cylinder', 'cone', 'pipe', 'capsule', 'hardware', 'thread'].includes(e.kind),
      path: assemblyPath(originalOf(e.id))
    })),
  scene,
  deselect: () => selectMany([]),
  save: () => pushHistory(),
  exportGLB: (motions) => exportToGLB(sceneObjects, `armado-${Date.now()}`, motions),
  showToast
});

// LINEA DE TIEMPO (vendor/Animate.js)
const rigNames = body => [...(body.rig.keys.length > 1 ? [MY_MOVE] : []), ...(isHuman(body.rig.bones) ? MOVES.map(m => m[0]) : [])];
// punto de la pantalla -> rayo de la vista donde se trabaja
function viewRay(clientX, clientY) {
  const { cam, rect } = activeView(), box = wrap.getBoundingClientRect();
  const ray = new THREE.Raycaster();
  ray.setFromCamera(new THREE.Vector2((clientX - box.left - rect.x) / rect.w * 2 - 1, 1 - (clientY - box.top - rect.y) / rect.h * 2), cam);
  return ray.ray;
}
// Tres engranajes y un aspa: el del medio es grande y el primero es el motor
function motorDemo() {
  const taken = new THREE.Box3();
  sceneObjects.forEach(e => { const b = entryWorldBox(e, true); if (!b.isEmpty()) taken.union(b); });
  const z = taken.isEmpty() ? 0 : taken.max.z + 180; // adelante de lo que ya hay
  const gear = (teeth, x, color) => makeGear({ teeth, radius: teeth * 5 + 5, depth: 10, color, at: new THREE.Vector3(x, 0, z), thick: 20 });
  const a = gear(10, -170, 0xe2574c);
  gear(24, 0, 0x4c8fe2);
  gear(12, 180, 0x5cc27a);
  a.name = '⚙️ Engranaje motor';
  const blade = makeBlock('Aspa', 0xf2c14e, 130, 10, 18, 180, 15, z);
  renderLayerList();
  pushHistory();
  // mirarlo entero, un poco arriba para que la barra de Animar no lo tape
  selectMany([...sceneObjects.keys()].filter(id => id >= a.id && id <= blade.id));
  focusCameraOnSelection();
  const back = activeCamera.position.clone().sub(orbit.target).multiplyScalar(1.6);
  const down = new THREE.Vector3(0, 1, 0).applyQuaternion(activeCamera.quaternion).multiplyScalar(-back.length() * 0.14);
  orbit.target.add(down);
  activeCamera.position.copy(orbit.target).add(back);
  orbit.update();
  return a.id;
}
animation = createAnimator({
  scene, sceneObjects, wrap,
  addGear: makeGear,
  motorDemo,
  moveBy(e, delta) {
    const to = e.mesh.getWorldPosition(new THREE.Vector3()).add(delta);
    e.mesh.parent.updateWorldMatrix(true, false);
    e.mesh.position.copy(e.mesh.parent.worldToLocal(to));
    e.mesh.updateMatrixWorld(true);
  },
  canvas: renderer.domElement,
  bar: document.querySelector('#viewportControls .vp-overlay-bar'),
  selectedId: () => selectedId,
  selectionIds: () => Array.from(selectionIds()),
  select: id => selectMany([id]),
  // las que ya siguen solas a otra pieza no llevan marcas propias
  follows: e => e.isMirrorOf != null || (e.kind === 'hair' && sceneObjects.has(e.hairHost)) || (e.kind === 'text' && e.textSplineTargetId != null),
  subtreeIds: getSubtreeIds,
  worldBox: e => entryWorldBox(e),
  isLight: isLightKind,
  getPose: body => clonePose(body.rig.pose || emptyPose()),
  setPose(body, pose) { body.rig.pose = clonePose(pose); applyRigPose(body); },
  movePose(body, name, t) {
    const s = rigScaleOf(body).toArray(), pose = clonePose(movePose(rigBody(body), name, t));
    pose.p = pose.p.map((x, k) => x / (s[k] || 1));
    return pose;
  },
  moveSeconds: (body, name) => moveDuration(rigBody(body), name),
  moveNames: rigNames,
  group(ids) {
    const id = createGroupFromIds(ids);
    if (id != null) { renderLayerList(); pushHistory(); }
    return id;
  },
  editing: () => ['edit', 'sculpt', 'spline'].includes(toolMode),
  holdView(on) { orbit.enabled = !on; },
  mmPerPx: point => mmPerPixelAt(point),
  screenRight: () => new THREE.Vector3().setFromMatrixColumn(activeView().cam.matrixWorld, 0),
  screenOf(point) {
    const { cam, rect } = activeView(), box = wrap.getBoundingClientRect();
    const v = point.clone().project(cam);
    if (v.z < -1 || v.z > 1) return null;
    return { x: box.left + rect.x + (v.x + 1) / 2 * rect.w, y: box.top + rect.y + (1 - v.y) / 2 * rect.h };
  },
  // donde cae el dedo, a la altura y (en vistas de frente o de lado, a la misma hondura)
  onFloor(clientX, clientY, y, near) {
    const ray = viewRay(clientX, clientY);
    if (Math.abs(ray.direction.y) > 0.15) {
      const k = (y - ray.origin.y) / ray.direction.y;
      return ray.origin.clone().addScaledVector(ray.direction, k);
    }
    const p = ray.origin.clone().addScaledVector(ray.direction, near.clone().sub(ray.origin).dot(ray.direction));
    p.y = y;
    return p;
  },
  // altura donde apoyarse: encima de otra pieza si hay una; si no, el piso
  heightUnder(point, root, foot) {
    const own = new Set(getSubtreeIds(root.id));
    const solids = Array.from(sceneObjects.values())
      .filter(e => !own.has(e.id) && e.visible && e.mesh.isMesh && !['spline', 'camera', 'null', 'hair', 'decal'].includes(e.kind) && !isLightKind(e.kind) && !isAncestorHidden(e))
      .map(e => { e.mesh.updateWorldMatrix(true, false); return e.mesh; });
    const down = (x, z, from) => {
      const hit = new THREE.Raycaster(new THREE.Vector3(x, from, z), new THREE.Vector3(0, -1, 0)).intersectObjects(solids, false)[0];
      return hit ? hit.point.y : null;
    };
    const top = down(point.x, point.z, 1e5);
    if (top != null) return top;
    const under = down(foot.x, foot.z, foot.y + 1);
    const resting = Math.abs(foot.y) < 2 || (under != null && foot.y - under < 2);
    return resting ? 0 : foot.y;
  },
  nameOf: getOutlinerDisplayName,
  // para que la figura siga un camino: las mismas curvas del Recorrido
  curves: () => tourCurves(),
  drawPath() {
    selectMany([]);
    switchCameraPreset('top');
    setMode('spline');
  },
  endDraw() {
    setMode('translate');
    switchCameraPreset('perspective');
  },
  closeOthers() { assembly.close(); tour.close(); },
  // aleja la vista (sin girarla) hasta que la caja quepa; en 4 vistas no se toca
  frame(box) {
    if (fourViewMode || activeCamera !== perspCam) return;
    const sphere = box.getBoundingSphere(new THREE.Sphere()), back = perspCam.position.clone().sub(orbit.target);
    const half = THREE.MathUtils.degToRad(perspCam.fov) / 2;
    const covered = Math.min(0.4, 200 / (wrap.clientHeight || 1)); // lo que tapa el panel de abajo
    const need = sphere.radius / Math.sin(Math.atan(Math.tan(half) * Math.min(1 - covered, perspCam.aspect * 0.8))) * 1.1;
    const far = Math.max(need, back.length());
    // se mira un poco mas abajo para que la figura quede sobre el panel
    const up = new THREE.Vector3().setFromMatrixColumn(perspCam.matrixWorld, 1);
    orbit.target.copy(sphere.center).addScaledVector(up, -far * Math.tan(half) * covered);
    perspCam.position.copy(orbit.target).add(back.setLength(far));
  },
  refresh() {
    if (selectedId == null || !sceneObjects.has(selectedId)) return;
    updateTransformInputs();
    updateHandles(selectedId);
  },
  save: () => pushHistory(),
  saveVideo({ seconds }) {
    selectMany([]);
    const view = perspCam.clone();
    saveVideo({ seconds, newCamera: () => view, cameraAt() {} });
  },
  exportGLB: () => exportToGLB(),
  showToast
});
// Armar y Recorrido usan el mismo lugar de abajo
document.querySelector('#viewportControls .vp-overlay-bar').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (b && /^(Armar|Recorrido)/.test(b.textContent.trim())) animation.close();
});

// PINTAR LA ELEGIDA (vendor/PickPaint.js): un grupo cuenta por lo que tiene adentro
// Tocar una copia elige su original: se pintan tambien las copias, para que
// quede marcado justo lo que tocaste. Se recalcula solo al cambiar algo.
let paintedKey = '', painted = [];
function withCopies(selected) {
  const key = `${selected.join()}|${sceneObjects.size}|${objIdCounter}`;
  if (key !== paintedKey) {
    paintedKey = key;
    const ids = new Set(selected.flatMap(id => getSubtreeIds(id)));
    const gens = ids.size ? Array.from(sceneObjects.values()).filter(isGenerator) : [];
    for (let before = -1; before !== ids.size && ids.size < 600;) {
      before = ids.size;
      gens.forEach(gen => {
        const src = generatorSourceId(gen);
        if (!sceneObjects.has(src)) return;
        const from = getSubtreeIds(src);
        if (!from.some(id => ids.has(id))) return;
        sceneObjects.forEach(c => {
          if (c.parentId !== gen.id || c.id === src || generatorOfCopy(c.id) == null) return;
          getSubtreeIds(c.id).forEach((id, k) => { if (ids.has(from[k])) ids.add(id); });
        });
      });
    }
    painted = Array.from(ids);
  }
  return painted.map(id => sceneObjects.get(id)).filter(Boolean);
}
pickPaint = createPickPaint({
  scene,
  bar: document.querySelector('#viewportControls .vp-overlay-bar'),
  active: () => ['translate', 'rotate', 'scale'].includes(toolMode),
  pieces: () => withCopies(Array.from(selectionIds()).filter(id => sceneObjects.has(id))),
  isLight: isLightKind,
  isHidden: e => !e.visible || isAncestorHidden(e) || isBoolOperand(e)
});

// ROSCA (vendor/Thread.js): la pieza pasa a 'thread' y recuerda como era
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
  wrap, sceneObjects, showToast,
  isAncestorHidden, isBoolOperand, boolOperands, isGenerator, generatorOfCopy, refreshGenerators,
  sourceGeometry: boolSourceGeometry,
  subtreeIds: getSubtreeIds,
  selectionIds,
  deselect: () => selectMany([]),
  save: () => { renderLayerList(); if (selectedId != null) selectObject(selectedId); pushHistory(); },
  finish: () => { selectMany([]); renderLayerList(); pushHistory(); },
  originalOf,
  reselect: (ids) => selectMany(ids),
  remove: (id) => removeSubtree(id),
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
const openings = createOpenings({
  wrap, sceneObjects, showToast, isAncestorHidden, isBoolOperand, generatorOfCopy, isLocked,
  sourceGeometry: boolSourceGeometry,
  reparent: (entry, parentId) => { reparentEntry(entry, parentId); renderLayerList(); },
  rebuild: (entry) => {
    entry.mesh.geometry.dispose();
    entry.mesh.geometry = buildOpeningGeometry(entry.primParams);
    updateHandles(entry.id);
  },
  add: (hostId, piece) => {
    const built = buildObject('opening', piece.color, { primParams: piece.params, roughness: 0.55 });
    const id = objIdCounter++;
    built.pickMesh.userData.ownerId = id;
    const node = parentNodeOf(hostId);
    node.updateWorldMatrix(true, false);
    new THREE.Matrix4().compose(piece.position, piece.quaternion, new THREE.Vector3(1, 1, 1))
      .premultiply(node.matrixWorld.clone().invert())
      .decompose(built.node.position, built.node.quaternion, built.node.scale);
    node.add(built.node);
    sceneObjects.set(id, { id, kind: 'opening', mesh: built.node, pickMesh: built.pickMesh, visible: true, parentId: hostId,
      sculpted: false, name: piece.name, collapsed: false, primParams: { ...piece.params } });
    multiSelectedIds.clear();
    renderLayerList();
    selectObject(id);
    pushHistory();
  }
});
function openOpenings(type) {
  hardware.hide();
  thread.hide();
  setMode('translate');
  openings.open(type);
}
document.querySelectorAll('[data-open-opening]').forEach(b => b.addEventListener('click', () => openOpenings(b.dataset.openOpening)));
document.getElementById('threadBtn')?.addEventListener('click', () => openings.hide());
scene.onBeforeRender = () => { openings.showHoles(); hardware.showHoles(); };
scene.onAfterRender = () => { hardware.hideHoles(); openings.hideHoles(); };
const looks = initLooks({
  wrap, scene, renderer, ground, sceneObjects,
  lights: { sun: dirLight, fill: fillLight, hemi: hemiLight, ambient: ambientLight },
  lookChosen: () => partFX?.lookChosen(),
  applyStudio(preset, intensity, turnDeg) {
    if (currentEnvRenderTarget) clearHDRI();
    if (studioEnvSelect) studioEnvSelect.value = preset;
    if (studioEnvIntensityInput) studioEnvIntensityInput.value = intensity;
    if (studioEnvIntensityVal) studioEnvIntensityVal.textContent = intensity;
    if (studioEnvRotInput) studioEnvRotInput.value = (turnDeg + 360) % 360;
    if (studioEnvRotVal) studioEnvRotVal.textContent = (turnDeg + 360) % 360;
    applyStudioEnv(preset);
  },
  // Las piezas elegidas; un grupo, clonador o simetria cuenta por lo que tiene adentro
  getTargets() {
    const ids = multiSelectedIds.size ? Array.from(multiSelectedIds) : selectedId != null ? [selectedId] : [];
    const all = new Set(ids.filter(id => sceneObjects.has(id)).flatMap(id => getSubtreeIds(id)));
    return Array.from(all, id => sceneObjects.get(id)).filter(e => e && generatorOfCopy(e.id) == null &&
      e.mesh.isMesh && e.mesh.material && !['spline', 'decal'].includes(e.kind) && !isLightKind(e.kind));
  },
  sync: e => syncEntryMaterialFX(e, getFrontMaterial),
  setColor: (e, hex) => getFrontMaterial(e).color.set(hex),
  setImage(e, dataUrl, aspect, texture) {
    e.textureDataUrl = dataUrl;
    e.textureAspect = aspect;
    applyTextureToMaterial(getFrontMaterial(e), texture);
  },
  clearImage(e) { if (e.textureDataUrl) clearEntryTexture(e); },
  loadTexture: loadTextureFromDataUrl,
  readImage: loadTextureFromFile,
  refresh() { if (selectedId != null && multiSelectedIds.size < 2) selectObject(selectedId); },
  pushHistory, takePhoto, toast: showToast
});

// Tela y cuerda (vendor/Softbody.js)
softbody = createSoftbody({
  THREE, wrap, sceneObjects,
  panel: propsPanel,
  toast: showToast,
  view: () => activeView(),
  isHidden: e => !e.visible || isAncestorHidden(e),
  locked: isLocked,
  dragging: () => transform.dragging,
  objectMode: () => ['translate', 'rotate', 'scale'].includes(toolMode),
  posing: () => !!animation?.posing(),
  isCopy: e => generatorOfCopy(e.id) != null,
  isLight: e => isLightKind(e.kind) || e.kind === 'camera',
  saveVideo({ seconds }) {
    selectMany([]);
    const view = perspCam.clone();
    saveVideo({ seconds, newCamera: () => view, cameraAt() {} });
  },
  nextPlace: nextPlacement,
  selectedIds: selectionIds,
  subtreeIds: getSubtreeIds,
  add(kind, name, geometry, at, color, extra) {
    const built = buildObject(kind, color, { roughness: extra.roughness });
    built.node.geometry.dispose();
    built.node.geometry = geometry;
    built.node.position.copy(at);
    scene.add(built.node);
    const id = objIdCounter++;
    built.pickMesh.userData.ownerId = id;
    const entry = { id, kind, mesh: built.node, pickMesh: built.pickMesh, visible: true, parentId: null, sculpted: false, name, collapsed: false, sim: extra.sim };
    sceneObjects.set(id, entry);
    renderLayerList();
    multiSelectedIds.clear();
    selectObject(id);
    return entry;
  },
  changed(entry, amend) {
    if (entry.id === selectedId) { updateTransformInputs(); updateHandles(entry.id); }
    refreshDependentCloners(entry.id);
    // lo que se asienta despues de moverla no cuenta como otro paso de Deshacer
    if (amend && historyIndex > 0 && historyIndex === history.length - 1) {
      history[historyIndex] = snapshotScene();
      scheduleAutosave();
    } else pushHistory();
  }
});

// Efectos por pieza y de ambiente (vendor/PartFX.js)
const selectedEntries = () => (multiSelectedIds.size ? Array.from(multiSelectedIds) : selectedId != null ? [selectedId] : [])
  .map(id => sceneObjects.get(id)).filter(e => e && !isLightKind(e.kind) && e.kind !== 'spline');
const fxSourceOf = e => {
  if (e.isMirrorOf != null) return sceneObjects.get(e.isMirrorOf) || null;
  const p = e.parentId != null ? sceneObjects.get(e.parentId) : null;
  return p && p.clonerChildIds && p.clonerChildIds.includes(e.id) ? sceneObjects.get(p.clonerSourceId) || null : null;
};
// camara y rectangulo (en pixeles de la vista, desde arriba) donde se esta trabajando
function activeView() {
  const w = wrap.clientWidth, h = wrap.clientHeight;
  if (!fourViewMode) return { cam: activeCamera, rect: { x: 0, y: 0, w, h } };
  const r = quadrantGLRect(activeQuadrant, w, h);
  return { cam: GRID_CAMS[activeQuadrant], rect: { x: r.x, y: h - r.y - r.h, w: r.w, h: r.h } };
}
const lightBounce = createLightBounce(renderer); // rebote de luz en vivo
lightBounce.mount(looks.photoButton);
// Motor y engranajes (vendor/Gears.js): crear engranajes, moverlos y el ejemplo
function makeGear({ teeth, radius, depth, axis, at, thick = 20, color }) {
  ensureObjectModeForInsert();
  const splineParams = resolveSplineParams('spline-cog', { teeth, outerRadius: radius, toothDepth: depth });
  const data = generateSplinePresetData('spline-cog', splineParams);
  const mesh = buildSplineLineObject(buildSplineLineGeometry(data.points, data.closed, data.sharp), SPLINE_DEFAULT_COLOR);
  scene.add(mesh);
  const id = objIdCounter++;
  mesh.userData.ownerId = id;
  const entry = { id, kind: 'spline', mesh, pickMesh: mesh, visible: true, parentId: null, sculpted: false,
    name: '⚙️ Engranaje ' + teeth, collapsed: false, splinePoints: data.points, closed: true,
    splineSharp: data.sharp, splinePreset: 'spline-cog', splineParams };
  sceneObjects.set(id, entry);
  applyExtrude(entry, thick, false);
  if (color != null) getFrontMaterial(entry).color.set(color);
  if (axis) entry.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis);
  if (at) entry.mesh.position.copy(at);
  entry.mesh.updateMatrixWorld(true);
  renderLayerList();
  return entry;
}
function makeBlock(name, color, w, h, d, x, y, z) {
  const built = buildObject('cube', color, { roughness: 0.6, metalness: 0.05, primParams: { segX: 1, segY: 1, segZ: 1 } });
  built.node.scale.set(w / 66, h / 66, d / 66);
  built.node.position.set(x, y, z);
  scene.add(built.node);
  const id = objIdCounter++;
  built.pickMesh.userData.ownerId = id;
  const entry = { id, kind: 'cube', mesh: built.node, pickMesh: built.pickMesh, visible: true, parentId: null,
    sculpted: false, name, collapsed: false, primParams: { segX: 1, segY: 1, segZ: 1 } };
  sceneObjects.set(id, entry);
  syncEntryMaterialFX(entry, getFrontMaterial);
  return entry;
}
partFX = initPartFX({
  bounce: lightBounce,
  look: () => looks.current().id,
  THREE, scene, renderer, sceneObjects, isLightKind: isLampKind,
  bar: document.querySelector('#viewportControls .vp-overlay-bar'),
  after: document.getElementById('matSection'),
  toast: showToast,
  camera: () => activeCamera,
  focusDistance: cam => cam.position.distanceTo(orbit.target),
  marks: () => [grid, fineGrid, transformHelper, handleGroup, dashedGuideLine, snapGuideMesh, snapPlaneMesh, axisGuideGroup, rigOverlay, boolGhosts, ground],
  backdrop: () => [grid, fineGrid, ground],
  busy: () => ['edit', 'sculpt', 'rig', 'spline'].includes(toolMode),
  held: () => new Set(transform.dragging ? selectionIds().map(id => sceneObjects.get(id)) : []),
  sourceOf: fxSourceOf,
  selected: selectedEntries,
  // las figuras de lo elegido (un grupo cuenta por lo que tiene adentro)
  targets: () => Array.from(new Set(selectedEntries().flatMap(e => getSubtreeIds(e.id))), id => sceneObjects.get(id))
    .filter(e => e && !fxSourceOf(e) && e.mesh.isMesh && e.mesh.material && !['spline', 'decal', 'null'].includes(e.kind) && !isLightKind(e.kind)),
  nameOf: e => e.name || `${KIND_LABEL[e.kind] || e.kind} ${e.id}`,
  wrap,
  // las piezas sueltas de lo elegido (para armar sus pivotes solos)
  // (con una sola pieza elegida que esta en un grupo, vale el grupo entero)
  parts() {
    let ids = selectionIds();
    const one = ids.length === 1 && sceneObjects.get(ids[0]);
    if (one && one.kind !== 'null' && one.parentId != null) ids = [one.parentId];
    return Array.from(new Set(ids.flatMap(id => getSubtreeIds(id))), id => sceneObjects.get(id))
      .filter(e => e && !fxSourceOf(e) && e.mesh.isMesh && e.mesh.material && !['spline', 'decal', 'null'].includes(e.kind) && !isLightKind(e.kind));
  },
  worldBox: e => entryWorldBox(e, true),
  // punto del mundo -> lugar en la pantalla (en 4 vistas, en el cuadro activo)
  screenOf(point) {
    const { cam, rect } = activeView();
    const v = point.clone().project(cam);
    if (v.z < -1 || v.z > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1) return null;
    return { x: rect.x + (v.x + 1) / 2 * rect.w, y: rect.y + (1 - v.y) / 2 * rect.h };
  },
  // lugar en la pantalla -> punto del mundo, a la misma profundidad que `near`
  pointAt(clientX, clientY, near) {
    const { cam, rect } = activeView();
    const box = wrap.getBoundingClientRect();
    const z = near.clone().project(cam).z;
    return new THREE.Vector3((clientX - box.left - rect.x) / rect.w * 2 - 1, 1 - (clientY - box.top - rect.y) / rect.h * 2, z).unproject(cam);
  },
  // recorrido por dentro de una pieza, en sus propias coordenadas
  pathOf(e) {
    if (e.splinePoints && e.splinePoints.length > 1 && (e.kind === 'tube' || e.kind === 'spline'))
      return SplinePath.sample(e.splinePoints, handlesOf(e), isClosedCurve(e), 24);
    const g = e.mesh.geometry;
    if (!g.boundingBox) g.computeBoundingBox();
    const b = g.boundingBox, c = b.getCenter(new THREE.Vector3());
    if (e.kind === 'torus') {
      const size = b.getSize(new THREE.Vector3());
      const flat = ['x', 'y', 'z'].reduce((a, k) => size[k] < size[a] ? k : a, 'x');
      const [u, v] = ['x', 'y', 'z'].filter(k => k !== flat);
      const r = (size[u] - size[flat]) / 2;
      return Array.from({ length: 65 }, (_, i) => {
        const p = c.clone();
        p[u] += Math.cos(i / 64 * Math.PI * 2) * r;
        p[v] += Math.sin(i / 64 * Math.PI * 2) * r;
        return p;
      });
    }
    if (['pipe', 'cylinder', 'capsule'].includes(e.kind))
      return [new THREE.Vector3(c.x, b.min.y, c.z), new THREE.Vector3(c.x, b.max.y, c.z)];
    return null;
  },
  radiusOf: e => e.kind === 'tube' ? (e.tubeRootRadius || 0) * 0.8 : 0,
  makeSeeThrough(list) {
    list.forEach(e => forEachMaterial(e, m => { m.opacity = 0.28; m.transparent = true; m.depthWrite = false; m.needsUpdate = true; }));
    if (selectedId != null) selectObject(selectedId);
    pushHistory();
  },
  envChanged: () => scheduleAutosave(),
  saveView({ seconds, size }) {
    selectMany([]);
    const view = perspCam.clone();
    saveVideo({ seconds, size, newCamera: () => view, cameraAt() {} });
  },
  pushHistory
});

// Pelaje de peluche (vendor/Fur.js)
fur = createFur({
  scene, sceneObjects, wrap,
  canvas: renderer.domElement,
  panelAfter: document.getElementById('matSection'),
  toast: showToast,
  targets: () => Array.from(new Set(selectedEntries().flatMap(e => getSubtreeIds(e.id))), id => sceneObjects.get(id))
    .filter(e => e && !fxSourceOf(e) && e.mesh.isMesh && e.mesh.material && !['spline', 'decal', 'null', 'hair'].includes(e.kind) && !isLightKind(e.kind)),
  sourceOf: fxSourceOf,
  isHidden: e => !e.visible || isAncestorHidden(e) || isBoolOperand(e),
  editing: () => ['edit', 'sculpt', 'spline'].includes(toolMode),
  dragging: () => transform.dragging,
  colorOf: e => getFrontMaterial(e).color,
  view: () => activeView(),
  beginBrush() { setMode('translate'); transform.detach(); handleGroup.visible = false; },
  endBrush() { if (selectedId != null) selectObject(selectedId); },
  holdView(on) { orbit.enabled = !on; },
  skinForExport: host => rigSkinForExport(host),
  // como movieron los huesos cada parte de una pieza (para los mechones)
  rig(host) {
    if (!host._rig) return null;
    const bones = rigBody(host).bones, body = rigBodyMatrix(host), mats = host._rig.mats;
    return {
      count: bones.length,
      matrix: k => body.clone().multiply(mats[k]).multiply(body.clone().invert()),
      distance: (k, p) => distToBone(bones, k, p.applyMatrix4(body.clone().invert()).toArray())
    };
  },
  pushHistory
});

// Desde el modo Pelo: lleva a los dibujos de Pelaje
document.getElementById('hairPlushBtn')?.addEventListener('click', () => {
  setMode('translate');
  const section = document.getElementById('furSection');
  if (!section || section.style.display === 'none') { showToast('Primero elige en la lista la pieza que quieres peluda.', 'info'); return; }
  if (rightPanel.classList.contains('collapsed')) toggleSidePanelBtn?.click();
  document.querySelector('.tab-btn[data-tab="tabAttributes"]')?.click();
  document.body.classList.remove('panel-list');
  section.classList.remove('collapsed');
  section.scrollIntoView({ behavior: 'smooth', block: 'start' });
});

// Formar con particulas (vendor/Gather.js): lo elegido (o todo) armado por puntos
gather = createGather({
  scene,
  panelAfter: document.getElementById('matSection'),
  toast: showToast,
  targets() {
    const ids = selectionIds();
    const all = ids.length ? new Set(ids.flatMap(id => getSubtreeIds(id))) : sceneObjects.keys();
    return Array.from(all, id => sceneObjects.get(id)).filter(e => e && e.mesh.isMesh && e.mesh.geometry && e.mesh.material &&
      !['null', 'hair', 'spline', 'decal'].includes(e.kind) && !isLightKind(e.kind) && e.visible && !isAncestorHidden(e) && !isBoolOperand(e))
      .map(e => e.mesh);
  },
  marks: () => [transformHelper, handleGroup],
  saveVideo({ seconds }) {
    selectMany([]);
    const view = perspCam.clone();
    saveVideo({ seconds, newCamera: () => view, cameraAt() {} });
  }
});

// Unir en una sola (vendor/Remesh.js). Entran las piezas elegidas y lo que
// tengan adentro (grupos, Simetrias, Clonadores); no entran las escondidas.
function remeshPieces() {
  const all = new Set(wholeUnits(selectionIds()).flatMap(id => getSubtreeIds(id)));
  return Array.from(all, id => sceneObjects.get(id)).filter(e => e && e.mesh.isMesh && e.mesh.geometry && e.mesh.material &&
    !['null', 'hair', 'spline', 'decal'].includes(e.kind) && !isLightKind(e.kind) && e.visible && !isAncestorHidden(e) && !isBoolOperand(e));
}

function remeshSelection(options) {
  const entries = remeshPieces();
  if (!entries.length) return;
  if (entries.some(isLocked)) { showToast('Hay piezas bloqueadas: desbloquéalas con el candado.', 'info'); return; }
  setMode('translate');
  const v = new THREE.Vector3();
  const pieces = entries.map(e => {
    e.mesh.updateWorldMatrix(true, false);
    const geo = e.mesh.geometry, P = e._rig ? e._rig.rest.position : geo.attributes.position.array;
    const M = e.mesh.matrixWorld, positions = new Float64Array(P.length);
    for (let i = 0; i < P.length; i += 3) v.set(P[i], P[i + 1], P[i + 2]).applyMatrix4(M).toArray(positions, i);
    const index = geo.index ? Array.from(geo.index.array) : Array.from({ length: P.length / 3 }, (_, i) => i);
    if (M.determinant() < 0) for (let i = 0; i < index.length; i += 3) [index[i + 1], index[i + 2]] = [index[i + 2], index[i + 1]];
    return { positions, index };
  });
  const out = remesh(pieces, options);
  if (!out || !out.index.length) { showToast('Esas piezas no tienen volumen para unir.', 'info'); return; }

  const sizes = pieces.map(surfaceOf), main = entries[sizes.indexOf(Math.max(...sizes))];
  const mat = getFrontMaterial(main);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(out.positions, 3));
  geo.setIndex(out.index);
  geo.computeBoundingBox();
  const center = geo.boundingBox.getCenter(new THREE.Vector3());
  geo.translate(-center.x, -center.y, -center.z);
  geo.computeVertexNormals();

  const units = wholeUnits(entries.map(e => e.id));
  const parents = new Set(units.map(id => sceneObjects.get(id).parentId));
  const parentId = parents.size === 1 ? [...parents][0] : null;
  const built = buildObject('cube', main.painted && main.paintBase != null ? main.paintBase : mat.color.getHex(), { roughness: mat.roughness, metalness: mat.metalness, opacity: mat.opacity });
  built.node.geometry.dispose();
  built.node.geometry = geo;
  built.node.position.copy(center);
  scene.add(built.node);
  const id = objIdCounter++;
  built.pickMesh.userData.ownerId = id;
  const name = entries.length === 1 ? getOutlinerDisplayName(main) : 'Pieza unida';
  const entry = { id, kind: 'cube', mesh: built.node, pickMesh: built.pickMesh, visible: true, parentId: null, sculpted: true, name, collapsed: false };
  if (main.fur) entry.fur = JSON.parse(JSON.stringify(main.fur));
  sceneObjects.set(id, entry);
  reparentEntry(entry, parentId);

  // Se van solo las piezas que entraron (y lo que quede vacio); lo que
  // estaba escondido o no se puede unir se conserva.
  const merged = new Set(entries.map(e => e.id));
  const keep = (rootId) => getSubtreeIds(rootId).some(i => { const e = sceneObjects.get(i); return !merged.has(i) && e.kind !== 'null'; });
  const drop = (rootId) => {
    const e = sceneObjects.get(rootId);
    if (!e) return;
    if (!keep(rootId)) { removeSubtree(rootId); return; }
    getSubtreeIds(rootId).filter(i => i !== rootId && sceneObjects.get(i)?.parentId === rootId).forEach(drop);
    if (!merged.has(rootId)) return;
    Array.from(sceneObjects.values()).filter(c => c.parentId === rootId).forEach(c => reparentEntry(c, e.parentId));
    removeSubtree(rootId);
  };
  units.forEach(drop);

  multiSelectedIds.clear();
  renderLayerList();
  selectObject(id);
  pushHistory();
  if (out.parts > 1) showToast('Unidas. Ojo: algunas partes no se tocan; júntalas y vuelve a unir.', 'info');
  else if (out.empty) showToast('Unidas. Las piezas planas o abiertas no tienen volumen y no entraron bien.', 'info');
  else showToast(`Unidas en una sola pieza (${out.index.length / 3} triángulos).`, 'success');
}

initRemesh({ count: () => remeshPieces().length, run: remeshSelection, toast: showToast });

// Video cuadro a cuadro con los efectos (vendor/VideoOut.js)
let videoHidden = [];
const videoOut = initVideoOut({
  canvas: renderer.domElement,
  toast: showToast,
  begin(width, height) {
    partFX.quiet();
    videoHidden = hideEditorMarks();
    renderer.setScissorTest(false);
    renderer.setPixelRatio(1);
    renderer.setSize(width, height, false);
    renderer.setViewport(0, 0, width, height);
  },
  end() {
    animation?.videoEnd();
    gather?.videoEnd();
    videoHidden.forEach(o => { o.visible = true; });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(wrap.clientWidth, wrap.clientHeight);
  }
});
function saveVideo({ seconds, size = partFX.videoSize(), newCamera, cameraAt }) {
  const [width, height] = size.split('x').map(Number);
  const camera = newCamera();
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  videoOut.save({
    seconds, width, height, name: '3dpro-video', song: partFX.song(),
    frame(t, dt) {
      cameraAt(t, camera);
      animation?.videoFrame(t);
      softbody.step(dt || 1 / 30); // telas y cuerdas se balancean tambien en el video
      looks.tick();
      assembly.apply();
      fur.update();
      partFX.tick({ t, dt });
      partFX.applySpin(true);
      fur.sync(dt);
      gather?.videoFrame(t);
      gather?.apply();
      partFX.draw(camera);
      gather?.restore();
      partFX.restoreSpin();
      assembly.restore();
    }
  });
}

// Si el equipo le quita la tarjeta grafica a 3DPro (pasa en tablets), la vista queda en blanco.
// Lo normal es que vuelva sola; si no vuelve, se recarga con el trabajo tal como estaba.
const viewLost = () => renderer.getContext().isContextLost();
const BACK_KEY = 'editor3d_volver';
let lostTimer = 0;
function comeBack() {
  if (!viewLost()) return;
  if (realRender.isOpen() || videoOut.busy() || document.hidden) { lostTimer = setTimeout(comeBack, 1500); return; }
  const last = Number(sessionStorage.getItem(BACK_KEY + '_hora') || 0);
  if (Date.now() - last < 60000) { // recien paso: que decida la persona, para no recargar sin parar
    showToast('La tablet se quedó sin memoria gráfica. Cierra otras apps y vuelve a abrir 3DPro: tu trabajo está guardado.', 'error');
    return;
  }
  writeAutosave().then(saved => {
    if (!viewLost()) return;
    sessionStorage.setItem(BACK_KEY + '_hora', String(Date.now()));
    if (saved) sessionStorage.setItem(BACK_KEY, JSON.stringify({ at: perspCam.position.toArray(), to: orbit.target.toArray() }));
    location.reload();
  }).catch(err => {
    console.error('Autoguardado:', err);
    showToast('La vista 3D se perdió y no pude guardar una copia. Usa Archivo > Guardar antes de volver a abrir 3DPro.', 'error');
  });
}
renderer.domElement.addEventListener('webglcontextlost', () => {
  console.warn('Vista 3D: el equipo quito la tarjeta grafica');
  showToast('La vista 3D se quedó sin memoria gráfica. Recuperándola…', 'error');
  clearTimeout(lostTimer);
  lostTimer = setTimeout(comeBack, 4000);
});
renderer.domElement.addEventListener('webglcontextrestored', () => {
  clearTimeout(lostTimer);
  // los reflejos se calcularon en la tarjeta: hay que hacerlos de nuevo
  if (envSource && currentEnvRenderTarget) {
    const old = currentEnvRenderTarget, back = scene.background === old.texture;
    currentEnvRenderTarget = pmremGenerator.fromEquirectangular(envSource);
    envSource.dispose();
    old.dispose();
    scene.environment = currentEnvRenderTarget.texture;
    if (back) scene.background = currentEnvRenderTarget.texture;
  } else applyStudioEnv(studioEnvSelect ? studioEnvSelect.value : 'studio');
  partFX.viewRestored();
  showToast('Listo, la vista 3D volvió.', 'success');
});

// Render realista: imagen y video (vendor/RealRender.js)
const realRender = initRealRender({
  ownSky: () => ownSky && { ...ownSky, intensity: parseFloat(hdriIntensityInput.value) || 1 },
  bar: document.querySelector('#viewportControls .vp-overlay-bar'),
  scene, sceneObjects, boxTile, boxUV,
  viewCamera: () => cameras.fix(perspCam.clone()),
  // El modelo quieto, para mostrarlo girando en ControlCasa mientras se renderiza
  modelGLB: () => openings.withHoles(() => hardware.withHoles(() => packGLB(sceneObjects).bytes)),
  // Los efectos (rayos, particulas, humo, glow...) encima de la imagen calculada.
  // Con fixed = { t, dt } avanzan, para el video. Devuelve el lienzo con todo.
  drawEffects(camera, image, width, height, fixed) {
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    renderer.setScissorTest(false);
    if (size.x !== width || size.y !== height) {
      renderer.setPixelRatio(1);
      renderer.setSize(width, height, false);
    }
    renderer.setViewport(0, 0, width, height);
    const hidden = hideEditorMarks();
    if (ground.visible) { ground.visible = false; hidden.push(ground); }
    openings.showHoles();
    hardware.showHoles();
    assembly.apply();
    if (fixed) partFX.tick(fixed);
    try {
      partFX.applySpin(true, true);
      fur.sync(0);
      partFX.draw(camera, image);
    } finally {
      partFX.restoreSpin();
      assembly.restore();
      hardware.hideHoles();
      openings.hideHoles();
      hidden.forEach(o => { o.visible = true; });
    }
    return renderer.domElement;
  },
  viewLost,
  hasEffects: camera => partFX.hasEffects(camera),
  // en la tablet la vista 3D suelta memoria mientras se calcula el render
  restView() {
    renderer.setPixelRatio(1);
    renderer.setSize(2, 2, false);
  },
  effectsDone() {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(wrap.clientWidth, wrap.clientHeight);
  },
  // La escena tal como se ve en una foto: sin marcas, con huecos y agujeros
  withSceneReady(fn) {
    selectMany([]);
    const hidden = hideEditorMarks();
    if (ground.visible) { ground.visible = false; hidden.push(ground); }
    const undoFx = partFX.forRender();
    openings.showHoles();
    hardware.showHoles();
    assembly.apply();
    fur.update(true);
    fur.sync();
    const undress = partFX.dressHolo(); // el holograma va con los efectos, no como pieza solida
    try {
      fn();
    } finally {
      undress();
      assembly.restore();
      hardware.hideHoles();
      openings.hideHoles();
      undoFx();
      hidden.forEach(o => { o.visible = true; });
    }
  },
  lightState() {
    const look = looks.current();
    return { sun: dirLight, sky: look.sky, studio: look.id === 'estudio', skyPower: look.sky ? 1 : 0.7, mood: partFX.mood(),
      exposure: renderer.toneMappingExposure };
  }
});

const sceneAtmosphere = initSceneAtmosphereFX(scene, { grid });
const envFogToggle = document.getElementById('envFogToggle');
const envFogOpts = document.getElementById('envFogOpts');
const envFogColor = document.getElementById('envFogColor');
const envFogDensity = document.getElementById('envFogDensity');
const envFogDensityVal = document.getElementById('envFogDensityVal');
const envFloorMirrorToggle = document.getElementById('envFloorMirrorToggle');
const envFloorMirrorOpts = document.getElementById('envFloorMirrorOpts');
const envFloorMirrorTint = document.getElementById('envFloorMirrorTint');
const envFloorMirrorTintVal = document.getElementById('envFloorMirrorTintVal');

const syncAtmosphereUI = () => {
  const on = !!(envFogToggle && envFogToggle.checked);
  if (envFogOpts) envFogOpts.style.display = on ? 'flex' : 'none';
  const d = envFogDensity ? parseFloat(envFogDensity.value) : 0.0008;
  if (envFogDensityVal) envFogDensityVal.textContent = d.toFixed(4);
  sceneAtmosphere.setFog(on, envFogColor ? envFogColor.value : '#1c3140', d);

  const mOn = !!(envFloorMirrorToggle && envFloorMirrorToggle.checked);
  if (envFloorMirrorOpts) envFloorMirrorOpts.style.display = mOn ? 'block' : 'none';
  const tintPct = envFloorMirrorTint ? parseFloat(envFloorMirrorTint.value) : 45;
  if (envFloorMirrorTintVal) envFloorMirrorTintVal.textContent = String(Math.round(tintPct));
  sceneAtmosphere.setFloorMirror(mOn, tintPct / 100);
};
[envFogToggle, envFogColor, envFogDensity, envFloorMirrorToggle, envFloorMirrorTint].forEach(el => {
  if (!el) return;
  el.addEventListener('input', syncAtmosphereUI);
  el.addEventListener('change', syncAtmosphereUI);
});

const infiniteLoop = initInfiniteLoopController(() => activeCamera, orbit);
const envLoopToggle = document.getElementById('envLoopToggle');
const envLoopOpts = document.getElementById('envLoopOpts');
const envLoopAxis = document.getElementById('envLoopAxis');
const envLoopSpan = document.getElementById('envLoopSpan');
const envLoopSpeed = document.getElementById('envLoopSpeed');

const syncLoopUI = () => {
  const on = !!(envLoopToggle && envLoopToggle.checked);
  if (envLoopOpts) envLoopOpts.style.display = on ? 'flex' : 'none';
  infiniteLoop.setConfig({
    enabled: on,
    axis: envLoopAxis ? envLoopAxis.value : '-z',
    span: envLoopSpan ? parseFloat(envLoopSpan.value) : 360,
    speed: envLoopSpeed ? parseFloat(envLoopSpeed.value) : 140
  });
};
[envLoopToggle, envLoopAxis, envLoopSpan, envLoopSpeed].forEach(el => {
  if (!el) return;
  el.addEventListener('input', syncLoopUI);
  el.addEventListener('change', syncLoopUI);
});

const neonTunnel = initNeonTunnelDemo(scene, activeCamera, orbit, {
  grid,
  onStep: (msg) => showToast(msg, 'info')
});
window.neonTunnel = neonTunnel;
const neonTunnelStartBtn = document.getElementById('neonTunnelStartBtn');
const neonTunnelStepsBtn = document.getElementById('neonTunnelStepsBtn');
const neonTunnelBuildRealBtn = document.getElementById('neonTunnelBuildRealBtn');
const neonTunnelStopBtn = document.getElementById('neonTunnelStopBtn');
const neonTunnelFlyCheck = document.getElementById('neonTunnelFlyCheck');

function buildRealNeonTunnel() {
  ensureObjectModeForInsert();
  if (neonTunnel.isActive()) neonTunnel.stop();

  const makeGroup = (name, parentId, px = 0, py = 0, pz = 0, collapsed = false) => {
    const built = buildObject('null', undefined, {});
    const pNode = parentNodeOf(parentId);
    built.node.position.set(px, py, pz);
    pNode.add(built.node);
    const id = objIdCounter++;
    built.pickMesh.userData.ownerId = id;
    sceneObjects.set(id, {
      id, kind: 'null', mesh: built.node, pickMesh: built.pickMesh,
      visible: true, parentId, sculpted: false, name, collapsed
    });
    return id;
  };

  const makeBox = (name, parentId, w, h, d, px, py, pz, color, opts = {}) => {
    const primParams = { segX: 1, segY: 1, segZ: 1 };
    const built = buildObject('cube', color, { primParams });
    built.node.scale.set(w / 66, h / 66, d / 66);
    built.node.position.set(px, py, pz);
    const mat = built.node.material;
    if (mat) {
      if (opts.roughness != null) mat.roughness = opts.roughness;
      if (opts.metalness != null) mat.metalness = opts.metalness;
      if (opts.emissive != null) {
        mat.emissive = new THREE.Color(opts.emissive);
        mat.emissiveIntensity = opts.emissiveIntensity ?? 1.5;
      }
    }
    const pNode = parentNodeOf(parentId);
    pNode.add(built.node);
    const id = objIdCounter++;
    built.pickMesh.userData.ownerId = id;
    sceneObjects.set(id, {
      id, kind: 'cube', mesh: built.node, pickMesh: built.pickMesh,
      visible: true, parentId, sculpted: false, name, collapsed: false, primParams
    });
    return id;
  };

  const makeCyl = (name, parentId, rTop, rBot, h, px, py, pz, color, opts = {}) => {
    const primParams = { radiusTop: rTop, radiusBottom: rBot, height: h, radialSegs: opts.seg || 20, heightSegs: 1, openEnded: false };
    const built = buildObject('cylinder', color, { primParams });
    built.node.position.set(px, py, pz);
    if (opts.rx) built.node.rotation.x = opts.rx;
    if (opts.ry) built.node.rotation.y = opts.ry;
    if (opts.rz) built.node.rotation.z = opts.rz;
    const mat = built.node.material;
    if (mat) {
      if (opts.roughness != null) mat.roughness = opts.roughness;
      if (opts.metalness != null) mat.metalness = opts.metalness;
      if (opts.emissive != null) {
        mat.emissive = new THREE.Color(opts.emissive);
        mat.emissiveIntensity = opts.emissiveIntensity ?? 1.8;
      }
    }
    const pNode = parentNodeOf(parentId);
    pNode.add(built.node);
    const id = objIdCounter++;
    built.pickMesh.userData.ownerId = id;
    sceneObjects.set(id, {
      id, kind: 'cylinder', mesh: built.node, pickMesh: built.pickMesh,
      visible: true, parentId, sculpted: false, name, collapsed: false, primParams
    });
    return id;
  };

  const makeBeam = (name, parentId, p1, p2, r, color, emissive, intensity = 2.2) => {
    const dir = new THREE.Vector3().subVectors(p2, p1);
    const len = dir.length();
    const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
    const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    const id = makeCyl(name, parentId, r, r, len, mid.x, mid.y, mid.z, color, {
      seg: 12, roughness: 0.15, metalness: 0, emissive, emissiveIntensity: intensity
    });
    const entry = sceneObjects.get(id);
    if (entry) entry.mesh.quaternion.copy(quat);
    return id;
  };

  const makeBolt = (name, parentId, px, py, pz, len = 340) => {
    const built = buildLightningObject(0x52ecff, len, 18);
    built.node.position.set(px, py, pz);
    const pNode = parentNodeOf(parentId);
    pNode.add(built.node);
    const id = objIdCounter++;
    built.pickMesh.userData.ownerId = id;
    sceneObjects.set(id, {
      id, kind: 'lightning', mesh: built.node, pickMesh: built.pickMesh,
      visible: true, parentId, sculpted: false, name, collapsed: false
    });
    return id;
  };

  const makeCorridorLight = (name, parentId, px, py, pz, colorHex, intensity = 160, distance = 900) => {
    const defaults = { lightColor: colorHex, lightIntensity: intensity, lightDistance: distance, lightDecay: 1.5, lightCastShadow: false };
    const built = buildObject('light-point', undefined, defaults);
    built.node.position.set(px, py, pz);
    const pNode = parentNodeOf(parentId);
    pNode.add(built.node);
    const id = objIdCounter++;
    built.pickMesh.userData.ownerId = id;
    sceneObjects.set(id, {
      id, kind: 'light-point', mesh: built.node, pickMesh: built.pickMesh,
      visible: true, parentId, sculpted: false, name, collapsed: false, ...defaults
    });
    return id;
  };

  const bays = 6;
  const baySpacing = 260;
  const halfW = 190;
  const height = 310;
  const totalLen = bays * baySpacing + 420;
  const zMid = -totalLen * 0.5 + 160;

  const rootId = makeGroup('Túnel Neón', null, 0, 0, 0, false);

  // 1) Estructura (Piso, Techo, Paredes, Fondo)
  const structId = makeGroup('Estructura', rootId, 0, 0, 0, true);
  makeBox('Piso corredor', structId, 480, 12, totalLen, 0, -6, zMid, 0x0f1822, { roughness: 0.12, metalness: 0.78 });
  makeBox('Techo', structId, 480, 16, totalLen, 0, height + 8, zMid, 0x18212b, { roughness: 0.55, metalness: 0.45 });
  makeBox('Pared Izquierda', structId, 16, height, totalLen, -248, height * 0.5, zMid, 0x182530, { roughness: 0.42, metalness: 0.55 });
  makeBox('Pared Derecha', structId, 16, height, totalLen, 248, height * 0.5, zMid, 0x182530, { roughness: 0.42, metalness: 0.55 });
  makeBox('Fondo luminoso', structId, 480, height, 10, 0, height * 0.5, -totalLen + 165, 0x8ef3ff, {
    roughness: 0.2, metalness: 0, emissive: 0x5be8ff, emissiveIntensity: 1.4
  });

  // 2) Tramos editables (columnas dobles, bases/topes cromados, láseres X y rayos)
  for (let i = 0; i < bays; i++) {
    const z = -i * baySpacing;
    const bayId = makeGroup(`Tramo ${i + 1}`, rootId, 0, 0, 0, i > 0);
    [-1, 1].forEach(side => {
      const sLbl = side < 0 ? 'Izq' : 'Der';
      const x = side * halfW;
      makeCyl(`Base ${sLbl}`, bayId, 34, 48, 38, x, 19, z, 0x2a333c, { roughness: 0.18, metalness: 0.92 });
      makeCyl(`Tope ${sLbl}`, bayId, 42, 30, 32, x, height - 16, z, 0x2a333c, { roughness: 0.18, metalness: 0.92 });
      makeCyl(`Anillo Base ${sLbl}`, bayId, 36, 36, 4, x, 39, z, 0xcdfaff, { emissive: 0x4ae8ff, emissiveIntensity: 2.0 });
      makeCyl(`Anillo Tope ${sLbl}`, bayId, 32, 32, 4, x, height - 33, z, 0xcdfaff, { emissive: 0x4ae8ff, emissiveIntensity: 2.0 });
      makeCyl(`Columna ${sLbl} A`, bayId, 13, 13, height - 72, x - 11, height * 0.5 + 3, z, 0xe8fdff, { emissive: 0x7ef2ff, emissiveIntensity: 1.9 });
      makeCyl(`Columna ${sLbl} B`, bayId, 13, 13, height - 72, x + 11, height * 0.5 + 3, z, 0xe8fdff, { emissive: 0x7ef2ff, emissiveIntensity: 1.9 });
      // Láser lateral en pared
      makeBeam(
        `Láser Pared ${sLbl}`, bayId,
        new THREE.Vector3(side * 234, height - 24, z - 10),
        new THREE.Vector3(side * 234, 118, z - 115),
        4.2, 0xffe6eb, 0xff496e, 2.2
      );
    });
    // Láseres X en el techo
    makeBeam(
      `Láser X1`, bayId,
      new THREE.Vector3(-halfW + 10, height - 20, z),
      new THREE.Vector3(halfW - 10, height - 20, z - baySpacing * 0.96),
      4.5, 0xffe6eb, 0xff496e, 2.4
    );
    makeBeam(
      `Láser X2`, bayId,
      new THREE.Vector3(halfW - 10, height - 20, z),
      new THREE.Vector3(-halfW + 10, height - 20, z - baySpacing * 0.96),
      4.5, 0xffe6eb, 0xff496e, 2.4
    );
    // Rayo eléctrico real animado entre columnas
    makeBolt(`⚡ Rayo ${i + 1}`, bayId, 0, 108, z, halfW * 2 - 22);
  }

  // 3) Luces reales dentro del pasillo
  const lightsId = makeGroup('Luces Túnel', rootId, 0, 0, 0, true);
  for (let i = 0; i < 3; i++) {
    const z = -i * baySpacing * 2 - 80;
    makeCorridorLight(`Luz Cian ${i + 1}`, lightsId, 0, 115, z, 0x62eeff, 260, 950);
    makeCorridorLight(`Luz Roja ${i + 1}`, lightsId, 0, height - 35, z - 120, 0xff4f70, 180, 800);
  }

  // Activar niebla y piso espejo reales para que luzca al instante
  const fogT = document.getElementById('envFogToggle');
  const fogC = document.getElementById('envFogColor');
  const fogD = document.getElementById('envFogDensity');
  const mirT = document.getElementById('envFloorMirrorToggle');
  const mirTint = document.getElementById('envFloorMirrorTint');
  if (fogT) fogT.checked = true;
  if (fogC) fogC.value = '#162d3d';
  if (fogD) fogD.value = '0.0009';
  if (mirT) mirT.checked = true;
  if (mirTint) mirTint.value = '45';
  syncAtmosphereUI();

  // Posicionar cámara dentro del corredor
  if (activeCamera) activeCamera.position.set(0, 130, 260);
  if (orbit) { orbit.target.set(0, 130, -350); orbit.update(); }

  renderLayerList();
  selectObject(rootId);
  pushHistory();
  showToast('¡Túnel Neón creado con piezas reales en Colección de Escena! Ya puedes editar, guardar y exportar.', 'success');
}

if (neonTunnelBuildRealBtn) {
  neonTunnelBuildRealBtn.addEventListener('click', buildRealNeonTunnel);
}
const ntGlowInput = document.getElementById('ntGlowInput');
const ntGlowVal = document.getElementById('ntGlowVal');
const ntFogInput = document.getElementById('ntFogInput');
const ntFogVal = document.getElementById('ntFogVal');
const ntArcThickInput = document.getElementById('ntArcThickInput');
const ntArcThickVal = document.getElementById('ntArcThickVal');
const ntArcIntInput = document.getElementById('ntArcIntInput');
const ntArcIntVal = document.getElementById('ntArcIntVal');
const ntSpeedInput = document.getElementById('ntSpeedInput');
const ntSpeedVal = document.getElementById('ntSpeedVal');
const ntFloorInput = document.getElementById('ntFloorInput');
const ntFloorVal = document.getElementById('ntFloorVal');

const syncNeonTunnelParams = () => {
  const glow = ntGlowInput ? parseFloat(ntGlowInput.value) / 100 : 1.35;
  const fog = ntFogInput ? parseFloat(ntFogInput.value) / 100 : 1.0;
  const arcThickness = ntArcThickInput ? parseFloat(ntArcThickInput.value) : 3.2;
  const arcIntensity = ntArcIntInput ? parseFloat(ntArcIntInput.value) / 100 : 1.1;
  const flySpeed = ntSpeedInput ? parseFloat(ntSpeedInput.value) : 145;
  const floorOpacity = ntFloorInput ? parseFloat(ntFloorInput.value) / 100 : 0.48;
  if (ntGlowVal) ntGlowVal.textContent = String(Math.round(glow * 100));
  if (ntFogVal) ntFogVal.textContent = String(Math.round(fog * 100));
  if (ntArcThickVal) ntArcThickVal.textContent = arcThickness.toFixed(1);
  if (ntArcIntVal) ntArcIntVal.textContent = String(Math.round(arcIntensity * 100));
  if (ntSpeedVal) ntSpeedVal.textContent = String(Math.round(flySpeed));
  if (ntFloorVal) ntFloorVal.textContent = String(Math.round(floorOpacity * 100));
  neonTunnel.setParams({
    fly: neonTunnelFlyCheck ? neonTunnelFlyCheck.checked : true,
    glow,
    fog,
    arcThickness,
    arcIntensity,
    flySpeed,
    floorOpacity
  });
};
[ntGlowInput, ntFogInput, ntArcThickInput, ntArcIntInput, ntSpeedInput, ntFloorInput].forEach(el => {
  if (!el) return;
  el.addEventListener('input', syncNeonTunnelParams);
  el.addEventListener('change', syncNeonTunnelParams);
});

if (neonTunnelStartBtn) {
  neonTunnelStartBtn.addEventListener('click', () => {
    syncNeonTunnelParams();
    neonTunnel.start(false);
    showToast('Túnel Neón activado (ajusta los sliders en la pestaña Entorno).', 'success');
  });
}
if (neonTunnelStepsBtn) {
  neonTunnelStepsBtn.addEventListener('click', () => {
    syncNeonTunnelParams();
    neonTunnel.start(true);
  });
}
if (neonTunnelStopBtn) {
  neonTunnelStopBtn.addEventListener('click', () => {
    neonTunnel.stop();
    showToast('Túnel Neón quitado.', 'info');
  });
}
if (neonTunnelFlyCheck) {
  neonTunnelFlyCheck.addEventListener('change', () => syncNeonTunnelParams());
}
const _demoParam = new URLSearchParams(location.search).get('demo');
if (_demoParam === 'tunnel') {
  setTimeout(() => neonTunnel.start(false), 80);
} else if (_demoParam === 'tunnel-steps') {
  setTimeout(() => neonTunnel.start(true), 80);
}

animate();

syncCanvasTop(); // deja el alto del canvas acorde a la barra de arriba (2 o 3 filas) y los limites de orthoCam listos
setView('perspective');
pushHistory(); // estado inicial (escena vacía), para poder deshacer hasta el principio
offerAutosaveRecovery();

// --- PWA: registrar el service worker para que se pueda instalar ---
if ('serviceWorker' in navigator && location.hostname !== 'xr.localhost') { // dentro de ExploradorR no hace falta
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

// =====================================================================
// CLONADOR DE MATRIZ (Linear / Circular / Grid)
// =====================================================================
const arrayModal   = document.getElementById('arrayModal');
const arrayMode    = document.getElementById('arrayMode');
const arrayCount   = document.getElementById('arrayCount');
const arrayLinearOpts   = document.getElementById('arrayLinearOpts');
const arrayCircularOpts = document.getElementById('arrayCircularOpts');
const arrayGridOpts     = document.getElementById('arrayGridOpts');
const arraySplineOpts   = document.getElementById('arraySplineOpts');
const arraySplineTarget = document.getElementById('arraySplineTarget');
const arraySplineAlign  = document.getElementById('arraySplineAlign');
const arrayObjectOpts   = document.getElementById('arrayObjectOpts');
const arrayObjTarget    = document.getElementById('arrayObjTarget');
const arrayObjDist      = document.getElementById('arrayObjDist');
const arrayObjAlign     = document.getElementById('arrayObjAlign');
const arrayApplyBtn  = document.getElementById('arrayApplyBtn');
const arrayCancelBtn = document.getElementById('arrayCancelBtn');
const arrayCloneBtn  = document.getElementById('arrayCloneBtn');

// Show/hide sub-options when mode changes
if (arrayMode) {
  arrayMode.addEventListener('change', () => {
    arrayLinearOpts.style.display   = arrayMode.value === 'linear'   ? 'flex' : 'none';
    arrayCircularOpts.style.display = arrayMode.value === 'circular' ? 'flex' : 'none';
    arrayGridOpts.style.display     = arrayMode.value === 'grid'     ? 'flex' : 'none';
    document.getElementById('arrayCountField').style.display = arrayMode.value === 'corners' ? 'none' : '';
    if (arraySplineOpts) arraySplineOpts.style.display = arrayMode.value === 'spline' ? 'flex' : 'none';
    if (arrayObjectOpts) arrayObjectOpts.style.display = arrayMode.value === 'object' ? 'flex' : 'none';
    if (arrayCount) {
      arrayCount.max = arrayMode.value === 'object' ? '250' : '100';
      if (arrayMode.value === 'object' && parseInt(arrayCount.value, 10) <= 8) arrayCount.value = '36';
    }
  });
}

if (arrayCloneBtn) {
  arrayCloneBtn.addEventListener('click', () => {
    if (selectedId == null) return;
    const existing = getActiveCloner();
    if (existing) {
      if (existing.id !== selectedId) selectObject(existing.id);
      setPropCategory('modifiers');
      activateRightMobileTab('tabAttributes');
      showToast('Esta figura ya tiene un Clonador aplicado. Editá sus parámetros en Modificadores.', 'info');
      return;
    }
    if (arraySplineTarget) {
      arraySplineTarget.innerHTML = '';
      let hasCurve = false;
      sceneObjects.forEach(cand => {
        if (!cand.splinePoints || cand.splinePoints.length < 2) return;
        hasCurve = true;
        const opt = document.createElement('option');
        opt.value = String(cand.id);
        opt.textContent = getOutlinerDisplayName(cand);
        arraySplineTarget.appendChild(opt);
      });
      if (!hasCurve) {
        const opt = document.createElement('option');
        opt.value = '';
        opt.textContent = 'No hay curvas en la escena';
        arraySplineTarget.appendChild(opt);
      }
    }
    if (arrayObjTarget) {
      arrayObjTarget.innerHTML = '';
      const blockedIds = new Set(getSubtreeIds(selectedId));
      let hasTarget = false;
      sceneObjects.forEach(cand => {
        if (blockedIds.has(cand.id) || !isSolidBooleanCandidate(cand) || generatorOfCopy(cand.id) != null) return;
        hasTarget = true;
        const opt = document.createElement('option');
        opt.value = String(cand.id);
        opt.textContent = getOutlinerDisplayName(cand);
        arrayObjTarget.appendChild(opt);
      });
      if (!hasTarget) {
        const opt = document.createElement('option');
        opt.value = '';
        opt.textContent = 'No hay otro objeto sólido';
        arrayObjTarget.appendChild(opt);
      }
    }
    arrayModal.classList.add('show');
  });
}
if (arrayCancelBtn) arrayCancelBtn.addEventListener('click', () => arrayModal.classList.remove('show'));
arrayModal && arrayModal.addEventListener('click', e => { if (e.target === arrayModal) arrayModal.classList.remove('show'); });

// Helper: deep-clone a sceneObject entry into the scene
function cloneEntryAt(src, positionWorld) {
  // Reporte de Andres: el Clonador de matriz (Lineal/Circular/Cuadricula)
  // usa esta funcion para cada copia -- si `src` era un Grupo (Nulo), antes
  // solo se creaba una cascara vacia (ver "Pendiente" y deepCloneSubtree(),
  // definida junto a snapshotEntry/buildEntryFromSnapshot mas arriba en el
  // archivo), asi que clonar circularmente/en grilla/en fila un grupo que
  // ya tenia figuras (o un Clonador/Simetria) adentro no mostraba nada
  // nuevo. Ahora clona TODO el contenido -- para una figura suelta sin
  // hijos, el resultado es identico a como funcionaba antes (de paso, de
  // yapa, tambien quedan copiadas splinePoints/parametros de generador que
  // antes esta funcion en particular no copiaba, ver nota tecnica sobre el
  // Clonador de matriz).
  const newId = deepCloneSubtree(src.id);
  const clone = sceneObjects.get(newId);
  clone.mesh.position.copy(positionWorld);
  clone.name = src.name ? baseName(src.name) + ' (copia)' : clone.name;
  return newId;
}

// Crea el Clonador en el mismo grupo donde estaba la pieza, con la pieza
// adentro, y arma las copias.
function createCloner(srcId, meta) {
  const src = sceneObjects.get(srcId);
  const built = buildObject('null', undefined, {});
  parentNodeOf(src.parentId).add(built.node);
  built.node.position.copy(src.mesh.position);
  const id = objIdCounter++;
  built.pickMesh.userData.ownerId = id;
  const cloner = {
    id, kind: 'null', mesh: built.node, pickMesh: built.pickMesh,
    visible: true, parentId: src.parentId, sculpted: false, name: null, collapsed: false,
    clonerSourceId: srcId, clonerChildIds: [], ...meta
  };
  sceneObjects.set(id, cloner);
  reorderEntry(id, srcId, true);
  reparentEntry(src, id);
  const p = src.mesh.position;
  cloner.clonerOriginLocal = { x: p.x, y: p.y, z: p.z };
  cloner.clonerOriginQuat = src.mesh.quaternion.toArray();
  updateClonerLive(cloner);
  selectObject(id);
  pushHistory();
}

function numField(id, fallback) {
  const v = parseFloat(document.getElementById(id).value);
  return Number.isFinite(v) ? v : fallback; // 0 es un valor valido
}

if (arrayApplyBtn) {
  arrayApplyBtn.addEventListener('click', () => {
    arrayModal.classList.remove('show');
    const srcId = selectedId != null ? wholeUnits([selectedId])[0] : null;
    if (srcId == null) return;
    const mode = arrayMode.value;
    const meta = { clonerMode: mode, clonerCount: Math.max(1, Math.min(250, parseInt(arrayCount.value) || 3)) };
    if (mode === 'corners') {
      const settings = cornerSettings(srcId);
      if (settings) createCloner(srcId, { ...meta, ...settings });
      return;
    }

    if (mode === 'linear') {
      meta.sepX = numField('arrayOffsetX', 80);
      meta.sepY = numField('arrayOffsetY', 0);
      meta.sepZ = numField('arrayOffsetZ', 0);
      if (!meta.sepX && !meta.sepY && !meta.sepZ) {
        showToast('Poné una separación en X, Y o Z: con todo en 0 las copias quedan encimadas.', 'error');
        arrayModal.classList.add('show');
        return;
      }
    } else if (mode === 'circular') {
      meta.radius = numField('arrayRadius', 120);
      meta.clonerAxis = document.getElementById('arrayAxis').value;
      meta.rotCopies = document.getElementById('arrayRotateCopies').checked;
      const rotAxisEl = document.getElementById('arrayRotAxis');
      meta.clonerRotAxis = rotAxisEl ? rotAxisEl.value : meta.clonerAxis;
    } else if (mode === 'grid') {
      meta.gridX = Math.max(1, Math.round(numField('arrayGridX', 3)));
      meta.gridY = Math.max(1, Math.round(numField('arrayGridY', 1)));
      meta.gridZ = Math.max(1, Math.round(numField('arrayGridZ', 3)));
      meta.gridSepX = numField('arrayGridSepX', 80);
      meta.gridSepY = numField('arrayGridSepY', 80);
      meta.gridSepZ = numField('arrayGridSepZ', 80);
      meta.gridRotDeg = numField('arrayGridRotDeg', 0);
      meta.gridRotAxis = document.getElementById('arrayGridRotAxis').value;
      meta.clonerCount = meta.gridX * meta.gridY * meta.gridZ - 1;
    } else if (mode === 'spline') {
      const target = sceneObjects.get(parseInt(arraySplineTarget && arraySplineTarget.value, 10));
      if (!target || !target.splinePoints || target.splinePoints.length < 2) {
        showToast('Dibujá primero una Curva para clonar sobre ella.', 'error');
        return;
      }
      meta.clonerSplineId = target.id;
      meta.clonerSplineAlign = arraySplineAlign ? arraySplineAlign.checked : true;
    } else if (mode === 'object') {
      const target = sceneObjects.get(parseInt(arrayObjTarget && arrayObjTarget.value, 10));
      if (!target) {
        showToast('Elegí otro objeto sólido (ej: Esfera) para clonar encima.', 'error');
        return;
      }
      meta.clonerObjId = target.id;
      meta.clonerObjDist = arrayObjDist ? arrayObjDist.value : 'vertices';
      meta.clonerObjAlign = arrayObjAlign ? arrayObjAlign.checked : true;
      meta.clonerObjOffset = 0;
    }
    createCloner(srcId, meta);
  });
}

// =====================================================================
// FEATURE 1: BLOQUEAR / DESBLOQUEAR OBJETO
// =====================================================================
const lockToggleBtn = document.getElementById('lockToggleBtn');

function updateLockBtn(id) {
  if (!lockToggleBtn) return;
  const entry = id != null ? sceneObjects.get(id) : null;
  if (!entry) { lockToggleBtn.textContent = '🔓 Libre'; lockToggleBtn.style.color = ''; lockToggleBtn.style.borderColor = ''; return; }
  lockToggleBtn.textContent  = entry.locked ? '🔒 Bloqueado' : '🔓 Libre';
  lockToggleBtn.style.color  = entry.locked ? '#f87171' : '';
  lockToggleBtn.style.borderColor = entry.locked ? '#ef4444' : '';
}

if (lockToggleBtn) {
  lockToggleBtn.addEventListener('click', () => { if (selectedId != null) toggleObjectLock(selectedId); });
}

transform.addEventListener('mouseDown', () => {
  if (toolMode === 'edit' || pivotEditMode) return;
  if (selectedId == null) return;
  const entry = sceneObjects.get(selectedId);
  if (entry && entry.locked) { transform.detach(); }
});

// =====================================================================
// FEATURE 2: W/H/D BADGE PERMANENTE AL SELECCIONAR
// =====================================================================
function updateWHDBadge() {
  if (selectedId == null || isDraggingHandle) {
    hideHudBadge('whd');
    return;
  }
  const entry = sceneObjects.get(selectedId);
  if (!entry || entry.kind === 'null' || !entry.mesh.geometry) {
    hideHudBadge('whd');
    return;
  }
  entry.mesh.updateMatrixWorld(true);
  const box = entryWorldBox(entry);
  const sz  = box.getSize(new THREE.Vector3());
  const topPos = box.getCenter(new THREE.Vector3());
  topPos.y = box.max.y + 10;
  showHudBadge('whd', `\u25a0 ${Math.round(sz.x)} \xd7 ${Math.round(sz.y)} \xd7 ${Math.round(sz.z)} mm`, topPos, 'whd');
}

// Rectangulo en pantalla que ocupan la figura elegida, su gizmo y sus tiradores.
function selectionScreenRect(entry) {
  const pts = [];
  const box = entryWorldBox(entry);
  if (box && !box.isEmpty()) {
    for (let i = 0; i < 8; i++) {
      pts.push(new THREE.Vector3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z));
    }
  }
  if (transform.object) {
    const o = transform.object.getWorldPosition(new THREE.Vector3());
    const cam = activeCamera;
    const reach = 0.62 * transform.size / 4 * (cam.isPerspectiveCamera
      ? o.distanceTo(cam.position) * Math.min(1.9 * Math.tan(Math.PI * cam.fov / 360) / cam.zoom, 7)
      : (cam.top - cam.bottom) / cam.zoom);
    ['x', 'y', 'z'].forEach(a => [-1, 1].forEach(d => { const v = o.clone(); v[a] += d * reach; pts.push(v); }));
  }
  if (handleGroup.visible) handleMeshes.forEach(m => pts.push(m.position));
  const r = { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity };
  pts.forEach(v => {
    const p = project3DToScreen(v);
    if (!p.visible) return;
    r.left = Math.min(r.left, p.x); r.right = Math.max(r.right, p.x);
    r.top = Math.min(r.top, p.y); r.bottom = Math.max(r.bottom, p.y);
  });
  return r.left <= r.right ? r : null;
}

// Los mensajes van AFUERA de la figura: medidas y lo que sube, arriba; lo que
// baja, abajo; lo lateral, a su lado. Si no entran en la vista, se juntan en
// la esquina de arriba a la izquierda. Nunca encima del gizmo o un tirador.
function layoutHudBadges() {
  const shown = activeHudBadges.filter(b => b.isConnected && b.style.display !== 'none');
  const entry = selectedId != null ? sceneObjects.get(selectedId) : null;
  if (!shown.length || !entry) return;
  const W = wrap.clientWidth, H = wrap.clientHeight, GAP = 24, ROW = 25, TOP = 58;
  const byId = (id) => shown.find(b => b.id === 'hud_badge_' + id);
  const put = (b, x, y) => { b.style.left = `${Math.round(x)}px`; b.style.top = `${Math.round(y)}px`; };
  const clampX = (b, x) => Math.max(b.offsetWidth / 2 + 6, Math.min(W - b.offsetWidth / 2 - 6, x));

  if (isDraggingHandle) {
    const handle = handleMeshes.find(m => m.visible);
    const p = handle ? project3DToScreen(handle.position) : null;
    ['size', 'rem'].map(byId).filter(Boolean).forEach((b, i) => {
      if (!p) return;
      const out = 46 + b.offsetWidth / 2 * Math.abs(dragScreenDir.x);
      const x = clampX(b, p.x + dragScreenDir.x * out);
      let y = p.y + dragScreenDir.y * out;
      // contra el borde de la vista no queda lugar al costado: va arriba o abajo
      if (Math.abs(x - p.x) < b.offsetWidth / 2 + 30 && Math.abs(Math.max(TOP, Math.min(H - 46, y)) - p.y) < 40) y = p.y > H / 2 ? p.y - 75 : p.y + 50;
      put(b, x, Math.max(TOP, Math.min(H - 46, y)) + i * ROW);
    });
    return;
  }

  const r = selectionScreenRect(entry);
  if (!r) return;
  const cx = (r.left + r.right) / 2, cy = (r.top + r.bottom) / 2;
  const corner = [];
  const top = ['whd', 'delta', 'dist_top'].map(byId).filter(Boolean);
  if (r.top - GAP - (top.length - 1) * ROW >= TOP) top.forEach((b, i) => put(b, clampX(b, cx), r.top - GAP - i * ROW));
  else corner.push(...top);
  const down = byId('dist');
  if (down) {
    if (r.bottom + GAP <= H - 16) put(down, clampX(down, cx), r.bottom + GAP);
    else corner.push(down);
  }
  const side = byId('dist_side');
  if (side) {
    const half = side.offsetWidth / 2;
    const x = side.textContent.startsWith('←') ? r.left - GAP - half : r.right + GAP + half;
    if (x - half >= 6 && x + half <= W - 6) put(side, x, Math.max(TOP, Math.min(H - 16, cy)));
    else corner.push(side);
  }
  corner.forEach((b, i) => put(b, b.offsetWidth / 2 + 10, TOP + i * ROW));
}

const _origUpdateHUDPos = updateHUDPositions;
updateHUDPositions = function() {
  layoutHandles();
  _origUpdateHUDPos();
  updateWHDBadge();
  layoutHudBadges();
  updateLockBtn(selectedId);
};

// =====================================================================
// FEATURE 3: ALT + DRAG PARA DUPLICAR
// =====================================================================
const altDragTooltip = document.getElementById('altDragTooltip');
let altKeyHeld = false;

window.addEventListener('keydown', e => {
  if (e.key === 'Alt') {
    altKeyHeld = true;
    if (selectedId != null && altDragTooltip) altDragTooltip.style.display = 'block';
    e.preventDefault();
  }
});
window.addEventListener('keyup', e => {
  if (e.key === 'Alt') {
    altKeyHeld = false;
    if (altDragTooltip) altDragTooltip.style.display = 'none';
  }
});

// =====================================================================
// FEATURE 4: LISTA DE PIEZAS
// =====================================================================
const partsListModal      = document.getElementById('partsListModal');
const partsListContent    = document.getElementById('partsListContent');
const partsListBtn        = document.getElementById('partsListBtn');
const partsListCopyBtn    = document.getElementById('partsListCopyBtn');
const partsListCloseBtn   = document.getElementById('partsListCloseBtn');
const partsUnitBtn        = document.getElementById('partsUnitBtn');
const partsExportPlanchaBtn = document.getElementById('partsExportPlanchaBtn');
const planchaPresetSelect = document.getElementById('planchaPresetSelect');
const planchaLargoInput   = document.getElementById('planchaLargoInput');
const planchaAnchoInput   = document.getElementById('planchaAnchoInput');
const planchaKerfInput    = document.getElementById('planchaKerfInput');
const planchaGrainCheck   = document.getElementById('planchaGrainCheck');
const planchaGroupByThickCheck = document.getElementById('planchaGroupByThickCheck');
const planchaEdgeSummary  = document.getElementById('planchaEdgeSummary');
const planchaCalcBtn      = document.getElementById('planchaCalcBtn');
const partsPrintBtn       = document.getElementById('partsPrintBtn');
const planchaResultSummary = document.getElementById('planchaResultSummary');
const planchaSvgContainer = document.getElementById('planchaSvgContainer');
const panelEdgeBands = new Map(); // panelKey -> edge band id ('none', '1L', '2L', '1L1A', '2L1A', 'all')
const panelPicks = new Map(); // panelKey -> true/false: lo que el usuario marco a mano para las planchas

function panelBandKey(p) {
  return `${p.etiqueta.toLowerCase()}|${Math.round(p.largoMm)}|${Math.round(p.anchoMm)}|${Math.round(p.espesorMm)}`;
}

function panelPickKey(p) {
  return panelBandKey(p) + (p.glass ? '|vidrio' : '');
}

function panelInPlancha(p) {
  const pick = panelPicks.get(panelPickKey(p));
  return pick === undefined ? !panelSkipReason(p) : pick;
}

/** Solo las filas marcadas: son las que se cortan de las planchas. */
function planchaPanels() {
  return extractGroupedPanels(buildPartsList()).filter(panelInPlancha);
}

function updateEdgeBandSummary(grouped) {
  if (!planchaEdgeSummary) return;
  let totalM = 0;
  grouped.forEach(p => {
    const mode = panelEdgeBands.get(panelBandKey(p)) || 'none';
    totalM += computeEdgeBandMeters(p, mode);
  });
  if (totalM > 0.001) {
    const withWaste = totalM * 1.1;
    planchaEdgeSummary.innerHTML = `Tapacanto total: <strong>${totalM.toFixed(2)} m</strong> <span style="color:#b8b8b8;">(+10% holgura: ${withWaste.toFixed(2)} m)</span>`;
  } else {
    planchaEdgeSummary.textContent = '';
  }
}

let displayUnit = 'mm';
let partsUnit = 'cm';

const dimUnitToggleBtn = document.getElementById('dimUnitToggleBtn');
const dimUnitLabel = document.getElementById('dimUnitLabel');

if (planchaPresetSelect) {
  SHEET_PRESETS.forEach(s => {
    const opt = document.createElement('option');
    opt.value = s.id;
    opt.textContent = s.label;
    planchaPresetSelect.appendChild(opt);
  });
  planchaPresetSelect.addEventListener('change', () => {
    const found = SHEET_PRESETS.find(s => s.id === planchaPresetSelect.value);
    if (found && found.id !== 'custom') {
      if (planchaLargoInput) planchaLargoInput.value = found.largo;
      if (planchaAnchoInput) planchaAnchoInput.value = found.ancho;
    }
  });
}

if (dimUnitToggleBtn) {
  dimUnitToggleBtn.addEventListener('click', () => {
    const prevUnit = displayUnit;
    displayUnit = displayUnit === 'mm' ? 'cm' : 'mm';
    if (dimUnitLabel) dimUnitLabel.textContent = displayUnit;
    if (exactUnitLabel) exactUnitLabel.textContent = displayUnit;
    if (floorUnitLabel) floorUnitLabel.textContent = displayUnit;
    if (exactStepInput) {
      const cur = parseFloat(exactStepInput.value);
      if (Number.isFinite(cur)) {
        const next = displayUnit === 'cm' ? cur / 10 : cur * 10;
        exactStepInput.value = String(Math.round(next * 10) / 10);
      }
    }
    dimUnitToggleBtn.textContent = displayUnit === 'mm' ? 'mm → cm' : 'cm → mm';
    if (prevUnit !== displayUnit) updateTransformInputs();
  });
}

// Botones de desplazamiento exacto (X± Y± Z±) y altura exacta desde el suelo
document.querySelectorAll('.exact-nudge-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    if (selectedId == null) return;
    const entry = sceneObjects.get(selectedId);
    if (!entry || isLocked(entry)) return;
    const axis = btn.dataset.nudgeAxis;
    const dir = parseFloat(btn.dataset.nudgeDir) || 1;
    const rawStep = parseFloat(exactStepInput && exactStepInput.value);
    if (!Number.isFinite(rawStep) || rawStep <= 0) return;
    const stepMm = (displayUnit === 'cm' ? rawStep * 10 : rawStep) * dir;
    dropNested(selectionIds()).map(id => sceneObjects.get(id)).filter(e => !isLocked(e))
      .forEach(e => { e.mesh.position[axis] += stepMm; });
    updateTransformInputs();
    updateHandles(selectedId);
    refreshDependentCloners(entry.id);
    pushHistory();
  });
});

// --- Apunta hacia: la parte de arriba de la pieza mira al eje elegido ---
// Como "Orientación" en las figuras de Cinema 4D. La pieza gira en su lugar
// y queda apoyada a la misma altura que tenía.
const POINT_ANGLES = { // [giro X, giro Z] en grados
  'x1': [0, -90], 'x-1': [0, 90], 'y1': [0, 0], 'y-1': [180, 0], 'z1': [90, 0], 'z-1': [-90, 0]
};
// Luces, cámaras, puertas y ventanas tienen su propia manera de orientarse.
function canPoint(entry) {
  return !!entry && !/^(light|camera|opening)/.test(entry.kind);
}
function syncPointDir(entry, locked) {
  const row = document.getElementById('pointDirRow');
  if (!row) return;
  row.style.display = canPoint(entry) ? '' : 'none';
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(entry.mesh.getWorldQuaternion(new THREE.Quaternion()));
  row.querySelectorAll('.point-dir-btn').forEach(btn => {
    const on = up[btn.dataset.pointAxis] * Number(btn.dataset.pointDir) > 0.999;
    btn.disabled = locked;
    btn.style.background = on ? 'var(--accent-bright)' : '';
    btn.style.fontWeight = on ? '700' : '';
    btn.style.filter = on ? 'brightness(1.2)' : '';
  });
}
function pointEntry(entry, axis, dir) {
  const [ax, az] = POINT_ANGLES[axis + dir].map(THREE.MathUtils.degToRad);
  const mesh = entry.mesh;
  const before = entryWorldBox(entry);
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(ax, 0, az));
  if (mesh.parent) q.premultiply(mesh.parent.getWorldQuaternion(new THREE.Quaternion()).invert());
  mesh.quaternion.copy(q);
  const after = entryWorldBox(entry);
  if (before.isEmpty() || after.isEmpty()) return;
  const a = before.getCenter(new THREE.Vector3());
  const b = after.getCenter(new THREE.Vector3());
  moveEntryWorld(entry, a.x - b.x, before.min.y - after.min.y, a.z - b.z);
}
document.querySelectorAll('.point-dir-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    if (selectedId == null) return;
    const entry = sceneObjects.get(selectedId);
    if (!entry || isLocked(entry)) return;
    dropNested(selectionIds()).map(id => sceneObjects.get(id))
      .filter(e => canPoint(e) && !isLocked(e))
      .forEach(e => { pointEntry(e, btn.dataset.pointAxis, btn.dataset.pointDir); refreshDependentCloners(e.id); });
    updateTransformInputs();
    updateHandles(selectedId);
    pushHistory();
  });
});

if (floorGapInput) {
  const applyFloorHeight = () => {
    if (selectedId == null) return;
    const entry = sceneObjects.get(selectedId);
    if (!entry || isLocked(entry)) return;
    const raw = parseFloat(floorGapInput.value);
    if (!Number.isFinite(raw)) return;
    const targetMinY = displayUnit === 'cm' ? raw * 10 : raw;
    const box = entryWorldBox(entry);
    if (box.isEmpty()) return;
    moveEntryWorld(entry, 0, targetMinY - box.min.y, 0);
    updateTransformInputs();
    updateHandles(selectedId);
    refreshDependentCloners(entry.id);
  };
  floorGapInput.addEventListener('input', applyFloorHeight);
  floorGapInput.addEventListener('change', () => { applyFloorHeight(); pushHistory(); });
}

function buildPartsList() {
  const rows = [];
  sceneObjects.forEach(entry => {
    if (!entry.visible || isAncestorHidden(entry) || isBoolOperand(entry)) return;
    if (entry.kind === 'null' || isLightKind(entry.kind) || entry.kind === 'hair' || entry.kind === 'spline') return;
    if (entry.kind === 'model') return; // un mono o un camion importado no son tablas
    if (entry.kind === 'hardware') return; // pernos, tornillos y tapones no se cortan
    if (entry.kind === 'opening') return; // puertas y ventanas no salen de la plancha
    if (entry.kind === 'cloth' || entry.kind === 'rope') return; // telas y cuerdas no son tablas
    if (!entry.mesh.geometry) return;
    // Se mide en los ejes de la propia tabla: con la caja del mundo, una
    // repisa girada salia mas grande de lo que es.
    entry.mesh.updateWorldMatrix(true, false);
    if (!entry.mesh.geometry.boundingBox) entry.mesh.geometry.computeBoundingBox();
    const ws = new THREE.Vector3().setFromMatrixScale(entry.mesh.matrixWorld);
    const sz = entry.mesh.geometry.boundingBox.getSize(new THREE.Vector3()).multiply(ws);
    // Una copia se llama como su original, para que salgan juntas en la lista
    const parent = entry.parentId != null ? sceneObjects.get(entry.parentId) : null;
    const named = (isGenerator(parent) && sceneObjects.get(generatorSourceId(parent))) || (entry.boolOp && boolOperands(entry)[0]) || entry;
    if (entry.kind === 'wall') { // cada lado recto es una pieza cortada a 45
      wallPieces(entry.splinePoints, handlesOf(entry), !!entry.closed, entry.wallWidth, entry.wallHeight, entry.wallAlign).forEach(len => {
        rows.push({ name: named.name || 'Marco', w: Math.round(len * ws.x * 10) / 10, h: Math.round(entry.wallWidth * ws.y * 10) / 10, d: Math.round(entry.wallHeight * ws.z * 10) / 10, glass: (entry.matTransmission || 0) > 0, bool: !!entry.boolOp });
      });
      return;
    }
    rows.push({ name: named.name || KIND_LABEL[named.kind] || named.kind, w: Math.round(sz.x * 10) / 10, h: Math.round(sz.y * 10) / 10, d: Math.round(sz.z * 10) / 10, glass: (named.matTransmission || entry.matTransmission || 0) > 0, bool: !!entry.boolOp, cut: miterLabel(entry.corners && entry.corners.miter) });
  });
  return rows;
}

let selectedPlanchaPanelId = null;
let planchaStale = false; // se pidio calcular pero no habia nada marcado

function applyPlanchaHighlight(panelId) {
  const activeId = panelId != null ? String(panelId) : (selectedPlanchaPanelId != null ? String(selectedPlanchaPanelId) : null);
  document.querySelectorAll('#partsTable tr.parts-row').forEach(tr => {
    tr.classList.toggle('active-panel', activeId != null && tr.dataset.panelId === activeId);
  });
  document.querySelectorAll('#planchaSvgContainer .plancha-piece').forEach(g => {
    const match = activeId != null && g.dataset.panelId === activeId;
    g.classList.toggle('highlighted', match);
    g.classList.toggle('dimmed', activeId != null && !match);
  });
}

function wirePartsTableHighlight() {
  document.querySelectorAll('#partsTable tr.parts-row').forEach(tr => {
    const pid = tr.dataset.panelId;
    tr.addEventListener('mouseenter', () => applyPlanchaHighlight(pid));
    tr.addEventListener('mouseleave', () => applyPlanchaHighlight(null));
    tr.addEventListener('click', () => {
      selectedPlanchaPanelId = (selectedPlanchaPanelId === pid) ? null : pid;
      applyPlanchaHighlight(null);
    });
  });
}

function wirePlanchaSvgHighlight() {
  document.querySelectorAll('#planchaSvgContainer .plancha-piece').forEach(g => {
    const pid = g.dataset.panelId;
    g.addEventListener('mouseenter', () => applyPlanchaHighlight(pid));
    g.addEventListener('mouseleave', () => applyPlanchaHighlight(null));
    g.addEventListener('click', () => {
      selectedPlanchaPanelId = (selectedPlanchaPanelId === pid) ? null : pid;
      applyPlanchaHighlight(null);
    });
  });
}

function showPartsList() {
  if (!partsListModal || !partsListContent) return;
  const grouped = extractGroupedPanels(buildPartsList());
  if (!grouped.length) {
    partsListContent.innerHTML = '<p style="color:#8a929e;font-size:13px;">No hay piezas en la escena.</p>';
    updateEdgeBandSummary([]);
  } else {
    const u = partsUnit;
    let totalPieces = 0;
    let totalRows = 0;
    const edgeOptsHtml = (cur) => EDGE_BAND_OPTIONS.map(o => `<option value="${o.id}"${o.id === cur ? ' selected' : ''}>${o.label}</option>`).join('');
    let html = `<table id="partsTable"><thead><tr><th title="Marcar o desmarcar todas"><input type="checkbox" class="parts-pick-all"></th><th>#</th><th>Pieza</th><th>Cant.</th><th>L (${u})</th><th>A (${u})</th><th>Esp.</th><th>Canto</th></tr></thead><tbody>`;
    grouped.forEach((p, i) => {
      const inPlancha = panelInPlancha(p);
      if (inPlancha) { totalPieces += p.cantidad; totalRows += 1; }
      const why = inPlancha ? '' : (panelSkipReason(p) || 'fuera');
      const tag = (p.cut ? ` <span class="parts-tag">${p.cut}</span>` : '') + (p.bool ? ' <span class="parts-tag">booleano</span>' : '') + (why ? ` <span class="parts-tag parts-tag-out">${why}</span>` : '');
      const col = getPanelColor(p.id);
      const bk = panelBandKey(p);
      const curBand = panelEdgeBands.get(bk) || 'none';
      html += `<tr class="parts-row${inPlancha ? '' : ' parts-out'}" data-panel-id="${p.id}"><td class="parts-pick-cell" title="Va en la plancha"><input type="checkbox" class="parts-pick" data-pick-key="${esc(panelPickKey(p))}"${inPlancha ? ' checked' : ''}></td><td>${i+1}</td><td><span class="parts-color-dot" style="background:${col.fill};border-color:${col.stroke};"></span>${esc(p.etiqueta)}${tag}</td><td class="parts-total">×${p.cantidad}</td><td class="parts-total">${fmtDim(p.largoMm, u)}</td><td class="parts-total">${fmtDim(p.anchoMm, u)}</td><td class="parts-total">${Math.round(p.espesorMm)}</td><td><select class="parts-band-select" data-band-key="${esc(bk)}" style="background:#1c1f24;color:#e0e0e0;border:1px solid #3f4652;border-radius:4px;font-size:10.5px;padding:2px 3px;">${edgeOptsHtml(curBand)}</select></td></tr>`;
    });
    html += `</tbody></table><div style="font-size:11.5px; color:#9e9e9e; margin-top:4px;">A las planchas: <strong>${totalPieces}</strong> piezas en <strong>${totalRows}</strong> medidas. <span style="color:#777;">(Desmarca lo que no se corta de la plancha)</span></div>`;
    partsListContent.innerHTML = html;
    wirePartsTableHighlight();
    partsListContent.querySelectorAll('.parts-band-select').forEach(sel => {
      sel.addEventListener('click', (e) => e.stopPropagation());
      sel.addEventListener('change', () => {
        panelEdgeBands.set(sel.dataset.bandKey, sel.value);
        scheduleAutosave();
        updateEdgeBandSummary(planchaPanels());
        if (document.querySelector('#planchaSvgContainer svg')) runPlanchaOptimization();
      });
    });
    const picks = Array.from(partsListContent.querySelectorAll('.parts-pick'));
    const pickAll = partsListContent.querySelector('.parts-pick-all');
    const applyPicks = (boxes) => {
      boxes.forEach(box => panelPicks.set(box.dataset.pickKey, box.checked));
      scheduleAutosave();
      selectedPlanchaPanelId = null;
      const hadPlan = !!document.querySelector('#planchaSvgContainer svg');
      showPartsList();
      // Sin nada marcado el plano queda vacio, pero vuelve solo al marcar algo
      if (hadPlan || planchaStale) runPlanchaOptimization();
    };
    picks.forEach(box => box.addEventListener('change', () => applyPicks([box])));
    // Tocar la casilla (o su celda) no debe resaltar la fila
    partsListContent.querySelectorAll('.parts-pick-cell').forEach(td => td.addEventListener('click', (e) => {
      e.stopPropagation();
      const box = td.querySelector('input');
      if (e.target !== box) box.click();
    }));
    if (pickAll) {
      const on = picks.filter(b => b.checked).length;
      pickAll.checked = on === picks.length;
      pickAll.indeterminate = on > 0 && on < picks.length;
      pickAll.addEventListener('change', () => {
        picks.forEach(b => { b.checked = pickAll.checked; });
        applyPicks(picks);
      });
    }
    updateEdgeBandSummary(grouped.filter(panelInPlancha));
  }
  if (partsUnitBtn) partsUnitBtn.textContent = `Unidad: ${partsUnit}`;
  partsListModal.classList.add('show');
  applyPlanchaHighlight(null);
}

function runPlanchaOptimization() {
  if (!planchaResultSummary || !planchaSvgContainer) return;
  const grouped = planchaPanels();
  planchaStale = !grouped.length;
  if (!grouped.length) {
    planchaResultSummary.textContent = 'Agrega tablas a la escena o marca alguna pieza de la lista.';
    planchaSvgContainer.innerHTML = '';
    updateEdgeBandSummary([]);
    return;
  }
  if (!window.CuttingEngine) {
    planchaResultSummary.textContent = 'Motor EditorPlancha no cargado.';
    return;
  }
  updateEdgeBandSummary(grouped);

  const preset = SHEET_PRESETS.find(s => s.id === (planchaPresetSelect ? planchaPresetSelect.value : 'melamina18')) || SHEET_PRESETS[0];
  const mainSheetDef = {
    label: preset.label,
    material: preset.material,
    largo: parseFloat(planchaLargoInput && planchaLargoInput.value) || 183,
    ancho: parseFloat(planchaAnchoInput && planchaAnchoInput.value) || 250
  };
  const edgeBandsByPanelId = {};
  grouped.forEach(p => {
    edgeBandsByPanelId[p.id] = panelEdgeBands.get(panelBandKey(p)) || 'none';
  });
  const baseOpts = {
    kerf: parseFloat(planchaKerfInput && planchaKerfInput.value) || 0,
    considerarGrano: !!(planchaGrainCheck && planchaGrainCheck.checked),
    unit: partsUnit,
    edgeBandsByPanelId
  };

  const splitByThick = !(planchaGroupByThickCheck && !planchaGroupByThickCheck.checked);
  const buckets = [];
  if (splitByThick) {
    const map = new Map();
    grouped.forEach(p => {
      const t = Math.round(p.espesorMm);
      if (!map.has(t)) map.set(t, []);
      map.get(t).push(p);
    });
    Array.from(map.keys()).sort((a, b) => b - a).forEach(t => {
      buckets.push({ title: `Espesor ${t} mm`, sheetDef: getSheetForThickness(t, mainSheetDef), items: map.get(t) });
    });
  } else {
    buckets.push({ title: '', sheetDef: mainSheetDef, items: grouped });
  }

  let totalSheets = 0;
  let totalCuts = 0;
  let totalUsedArea = 0;
  let totalSheetArea = 0;
  let totalUnplaced = 0;
  const blocksHtml = [];

  buckets.forEach(bucket => {
    const project = buildEditorPlanchaJSON(bucket.items, bucket.sheetDef, baseOpts);
    // Conserva el ID original del panel para que color, canto y resaltado coincidan 1:1 con la tabla
    project.panels = bucket.items.map(p => ({ id: p.id, largo: p.largo, ancho: p.ancho, cantidad: p.cantidad, etiqueta: p.etiqueta, material: '', activo: true }));
    const res = window.CuttingEngine.computeBestLayout(project.panels, project.sheets, project.options);

    totalSheets += res.globalStats.sheetCount;
    totalCuts += res.globalStats.totalCuts;
    totalUsedArea += res.globalStats.areaTotalUsed;
    totalSheetArea += res.globalStats.areaTotalSheets;
    totalUnplaced += res.unplaced.length;

    const bucketHead = splitByThick
      ? `<div style="font-size:11px; font-weight:700; color:#8ef0ff; margin:2px 0 4px;">${bucket.title} · ${bucket.sheetDef.largo}×${bucket.sheetDef.ancho} cm (${res.globalStats.sheetCount} plancha${res.globalStats.sheetCount === 1 ? '' : 's'})</div>`
      : '';
    res.sheets.forEach((sh, i) => {
      blocksHtml.push(`
        <div style="background:#22262d; border:1px solid #353b45; border-radius:6px; padding:6px;">
          ${i === 0 ? bucketHead : ''}
          <div style="font-size:11px; color:#b8c0cc; margin-bottom:4px;">Plancha ${i + 1} — ${sh.placements.length} piezas (${Math.round(sh.stats.areaUsedPct * 100)}% aprovechado)</div>
          ${renderCutSheetSVG(sh, { ...project.options, unit: partsUnit, edgeBandsByPanelId })}
        </div>
      `);
    });
  });

  const usedPct = totalSheetArea > 0 ? Math.round((totalUsedArea / totalSheetArea) * 1000) / 10 : 0;
  const wastePct = totalSheetArea > 0 ? Math.round((100 - usedPct) * 10) / 10 : 0;
  const unplacedTxt = totalUnplaced ? ` · <span style="color:#ff8a80;">${totalUnplaced} sin caber</span>` : '';
  planchaResultSummary.innerHTML =
    `Planchas totales: <strong style="color:#8ef0ff;">${totalSheets}</strong> · Uso: <strong>${usedPct}%</strong> · ` +
    `Desperdicio: <strong>${wastePct}%</strong> · Cortes: <strong>${totalCuts}</strong>${unplacedTxt}`;

  planchaSvgContainer.innerHTML = blocksHtml.join('');
  wirePlanchaSvgHighlight();
  applyPlanchaHighlight(null);
}

if (planchaGroupByThickCheck) {
  planchaGroupByThickCheck.addEventListener('change', () => {
    if (document.querySelector('#planchaSvgContainer svg')) runPlanchaOptimization();
  });
}

if (partsPrintBtn) {
  partsPrintBtn.addEventListener('click', () => {
    const all = extractGroupedPanels(buildPartsList());
    const grouped = all.filter(panelInPlancha);
    const out = all.filter(p => !panelInPlancha(p));
    if (!all.length) { showToast('No hay piezas para imprimir.', 'info'); return; }
    if (!document.querySelector('#planchaSvgContainer svg')) runPlanchaOptimization();
    const u = partsUnit;
    let totalBandM = 0;
    const rowsHtml = grouped.map((p, i) => {
      const mode = panelEdgeBands.get(panelBandKey(p)) || 'none';
      const opt = EDGE_BAND_OPTIONS.find(o => o.id === mode) || EDGE_BAND_OPTIONS[0];
      totalBandM += computeEdgeBandMeters(p, mode);
      return `<tr><td>${i+1}</td><td>${esc(p.etiqueta)}</td><td>×${p.cantidad}</td><td>${fmtDim(p.largoMm, u)}</td><td>${fmtDim(p.anchoMm, u)}</td><td>${Math.round(p.espesorMm)} mm</td><td>${opt.label}</td></tr>`;
    }).join('');
    const outHtml = out.length ? `<h2>No van en plancha</h2><table><thead><tr><th>Pieza</th><th>Cant.</th><th>Largo (${u})</th><th>Ancho (${u})</th><th>Espesor</th></tr></thead><tbody>${out.map(p => `<tr><td>${esc(p.etiqueta)}</td><td>×${p.cantidad}</td><td>${fmtDim(p.largoMm, u)}</td><td>${fmtDim(p.anchoMm, u)}</td><td>${Math.round(p.espesorMm)} mm</td></tr>`).join('')}</tbody></table>` : '';
    const svgsHtml = !grouped.length ? '' : planchaSvgContainer ? planchaSvgContainer.innerHTML : '';
    const summaryTxt = grouped.length && planchaResultSummary ? planchaResultSummary.textContent : '';
    const win = window.open('', '_blank', 'width=960,height=780');
    if (!win) { showToast('Permite ventanas emergentes para imprimir/PDF.', 'info'); return; }
    win.document.write(`<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><title>Despiece - ${esc(currentProjectName)}</title>
      <style>
        body { font-family: Arial, sans-serif; color: #111; margin: 20px; }
        h1 { font-size: 20px; margin: 0 0 6px; }
        .sub { font-size: 12px; color: #444; margin-bottom: 14px; }
        table { width: 100%; border-collapse: collapse; margin-bottom: 16px; font-size: 12px; }
        th, td { border: 1px solid #bbb; padding: 6px 8px; text-align: left; }
        th { background: #f0f2f5; }
        svg { max-width: 100% !important; max-height: none !important; background: #fff !important; margin-bottom: 12px; }
        @media print { button { display: none; } body { margin: 8mm; } }
      </style></head><body>
      <h1>Despiece y Plano de Corte — ${esc(currentProjectName)}</h1>
      <div class="sub">${summaryTxt}${totalBandM > 0 ? ` · Tapacanto: ${totalBandM.toFixed(2)} m (+10%: ${(totalBandM * 1.1).toFixed(2)} m)` : ''}</div>
      <table><thead><tr><th>#</th><th>Pieza</th><th>Cant.</th><th>Largo (${u})</th><th>Ancho (${u})</th><th>Espesor</th><th>Tapacanto</th></tr></thead><tbody>${rowsHtml}</tbody></table>
      ${outHtml}
      ${svgsHtml}
      <script>window.onload = () => { setTimeout(() => window.print(), 250); };</script>
      </body></html>`);
    win.document.close();
  });
}

if (partsUnitBtn) {
  partsUnitBtn.addEventListener('click', () => {
    partsUnit = partsUnit === 'cm' ? 'mm' : 'cm';
    showPartsList();
    if (document.querySelector('#planchaSvgContainer svg')) runPlanchaOptimization();
  });
}
if (planchaCalcBtn) planchaCalcBtn.addEventListener('click', runPlanchaOptimization);
if (partsExportPlanchaBtn) {
  partsExportPlanchaBtn.addEventListener('click', () => {
    const grouped = planchaPanels();
    if (!grouped.length) { showToast('No hay piezas marcadas para exportar.', 'info'); return; }
    const preset = SHEET_PRESETS.find(s => s.id === (planchaPresetSelect ? planchaPresetSelect.value : 'melamina18')) || SHEET_PRESETS[0];
    const sheetDef = {
      label: preset.label,
      material: preset.material,
      largo: parseFloat(planchaLargoInput && planchaLargoInput.value) || 183,
      ancho: parseFloat(planchaAnchoInput && planchaAnchoInput.value) || 250
    };
    const opts = {
      kerf: parseFloat(planchaKerfInput && planchaKerfInput.value) || 0,
      considerarGrano: !!(planchaGrainCheck && planchaGrainCheck.checked)
    };
    const json = JSON.stringify(buildEditorPlanchaJSON(grouped, sheetDef, opts), null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `editorplancha-mueble-${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(`JSON listo para importar en EditorPlancha (${grouped.length} medidas).`, 'success');
  });
}

if (partsListBtn)      partsListBtn.addEventListener('click', showPartsList);
if (partsListCloseBtn) partsListCloseBtn.addEventListener('click', () => partsListModal.classList.remove('show'));
if (partsListModal)    partsListModal.addEventListener('click', e => { if (e.target === partsListModal) partsListModal.classList.remove('show'); });
if (partsListCopyBtn) {
  partsListCopyBtn.addEventListener('click', () => {
    const all = extractGroupedPanels(buildPartsList());
    const u = partsUnit;
    const line = (p, i) => `${i+1}\t${p.etiqueta}\t${p.cantidad}\t${fmtDim(p.largoMm, u)}\t${fmtDim(p.anchoMm, u)}\t${Math.round(p.espesorMm)}`;
    const out = all.filter(p => !panelInPlancha(p));
    const txt = ['#\tPieza\tCant.\tLargo ('+u+')\tAncho ('+u+')\tEsp. (mm)',
      ...all.filter(panelInPlancha).map(line),
      ...(out.length ? ['', 'No van en plancha:', ...out.map(line)] : [])
    ].join('\n');
    navigator.clipboard.writeText(txt).then(() => {
      partsListCopyBtn.textContent = '✅ Copiado';
      setTimeout(() => { partsListCopyBtn.textContent = '📋 Copiar texto'; }, 2000);
    });
  });
}

// =====================================================================
// FEATURE 5: EXPORTAR OBJ
// =====================================================================
// Nota (sept. 2026): aca vivia una SEGUNDA funcion de exportar a OBJ
// (exportSceneAsOBJ) enganchada al MISMO boton "exportObjBtn" que ya usa
// exportToOBJ() (mas arriba en el archivo) -- restos de un refactor viejo
// que nunca se limpiaron. El boton tenia DOS listeners a la vez: cada click
// en "Exportar 3D (.OBJ)" descargaba DOS archivos .obj (uno de cada
// funcion). Se saca esta copia duplicada -- exportToOBJ ya hace lo mismo
// (y de yapa exporta tambien las coordenadas UV, que esta no traia) y ya
// quedo arreglada para geometrias SIN indice (Texto 3D, el generador
// "Extrusion", y ahora tambien una Calcomania extruida) al mismo tiempo
// que esta duplicada, asi que no se perdia ningun arreglo al sacarla.


// --- Gancho temporal de QA (Grupos/Pelo + regresion Escala Progresiva /
// Efector Aleatorio / Dyntopo, sept. 2026) -- nunca se envia al dispositivo,
// solo a las copias de prueba en la nube (/home/claude/work3dpro y la copia
// espejada en /mnt/user-data/uploads/3DPro para los tests que corren en el
// puerto 8791). Superset acumulado de lo que necesitan todas las baterias
// de Playwright de esta ronda y las anteriores.
window.__dbg = {
  get partFX() { return partFX; },
  get gather() { return gather; },
  sceneObjects,
  THREE,
  get selectedId() { return selectedId; },
  set selectedId(v) { selectedId = v; },
  get hairPoints() { return hairPoints; },
  set hairPoints(v) { hairPoints = v; },
  setMode,
  finishHairStroke,
  addPrimitive,
  getActiveCloner,
  updateClonerLive,
  clonerRandomJitter,
  pushHistory,
  removeObject,
  saveProjectAs,
  rebuildSceneFrom,
  loadProjectsMap,
  loadProjectByName(name) {
    const map = loadProjectsMap();
    if (!map[name]) return false;
    rebuildSceneFrom(map[name].data);
    return true;
  },
  applySculptStroke,
  subdivideMeshUniform,
  cloneObjectSymmetry,
  copySculptIfAny,
  deepCloneSubtree,
  DYNTOPO_MAX_TRIS,
  createGroupFromIds,
  groupInto,
  moveEntryTo,
  isDescendantOf,
  renderLayerList,
  exportToFBX,
  exportSceneToFBXBinary,
  get multiSelectedIds() { return multiSelectedIds; },
  sculptRayHit,
  sculptStep,
  renderer,
  perspCam,
  scene,
};

initValueSteppers();

// --- Vista > Mostrar/Ocultar ejes de colores de los grupos ---
const groupAxesBtn = document.getElementById('groupAxesBtn');
function applyGroupAxes() {
  scene.traverse(o => { if (o.userData.groupAxes) o.visible = showGroupAxes; });
  if (groupAxesBtn) groupAxesBtn.textContent = showGroupAxes ? 'Ocultar ejes de colores' : 'Mostrar ejes de colores';
}
if (groupAxesBtn) groupAxesBtn.addEventListener('click', () => {
  showGroupAxes = !showGroupAxes;
  try { localStorage.setItem('3dpro-ejes-grupos', showGroupAxes ? '1' : '0'); } catch { /* sin almacenamiento */ }
  applyGroupAxes();
});
applyGroupAxes();
