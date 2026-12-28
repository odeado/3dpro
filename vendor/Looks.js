// "Ambientes" (luz lista con un toque), "Texturas" (galeria a escala real) y
// "Sacar foto". main.js entrega lo que necesita en initLooks().
import * as THREE from './three.module.js';
import { getProceduralTexture, MATERIAL_PRESETS } from './MaterialFX.js';
import { LAYERS, layerStale, layerThumb } from './Layers.js';

// dir: de donde viene el sol (giro en grados, altura en grados)
const AMBIENTES = [
  { id: 'clasico', label: 'Normal', env: 'studio', ei: 1.15, exp: 1.15, turn: 39, high: 49, sun: [0xffffff, 1.5], fill: [0xbcd0ff, 0.55], hemi: [0xe4eeff, 0x222630, 0.35], amb: 0.35, sky: null, shadow: 0.25 },
  { id: 'estudio', label: 'Estudio de foto', env: 'studio', ei: 1.1, exp: 1.05, turn: 35, high: 55, sun: [0xfff6ea, 1.9], fill: [0xdfe8ff, 0.7], hemi: [0xffffff, 0x8a8580, 0.45], amb: 0.15, sky: ['#f4f4f2', '#b9bcc1'], shadow: 0.22 },
  { id: 'dia', label: 'Día de sol', env: 'daylight', ei: 0.9, exp: 1.0, turn: 50, high: 48, sun: [0xfff1d6, 2.8], fill: [0xaecbff, 0.45], hemi: [0xbcd8ff, 0x8a7a62, 0.6], amb: 0.1, sky: ['#6ea8ee', '#e8f2fb'], shadow: 0.38 },
  { id: 'tarde', label: 'Atardecer', env: 'studio_warm', ei: 0.85, exp: 1.05, turn: 70, high: 18, sun: [0xff9a45, 2.8], fill: [0x6d7cc4, 0.55], hemi: [0xffc9a0, 0x3a2c38, 0.45], amb: 0.1, sky: ['#3d3b72', '#f2a065'], shadow: 0.34 },
  { id: 'calida', label: 'Sala cálida', env: 'studio_warm', ei: 0.9, exp: 1.05, turn: 25, high: 62, sun: [0xffd9a6, 1.7], fill: [0xffc58a, 0.45], hemi: [0xffe6c7, 0x4a362a, 0.55], amb: 0.2, sky: ['#5a4636', '#2a211c'], shadow: 0.28 },
  { id: 'noche', label: 'Noche', env: 'contrast_dark', ei: 0.7, exp: 1.0, turn: -40, high: 40, sun: [0x8fb0ff, 0.9], fill: [0x33407a, 0.4], hemi: [0x3d4a80, 0x0c0c14, 0.35], amb: 0.08, sky: ['#05070f', '#1b2440'], shadow: 0.4 },
];

// Cuanto mide en la vida real (mm) un cuadro de cada textura, y su alto / ancho
const TEXTURAS = [
  { kind: 'madera', label: 'Madera', mm: 500 },
  { kind: 'madera', label: 'Roble claro', mm: 500, color: '#e6c393' },
  { kind: 'madera', label: 'Nogal', mm: 500, color: '#8a5a3c' },
  { kind: 'madera', label: 'Blanca', mm: 500, color: '#eeeae2' },
  { kind: 'madera', label: 'Negra', mm: 500, color: '#3d3a38' },
  { kind: 'ladrillo', label: 'Ladrillo', mm: 1440, ratio: 0.83 },
  { kind: 'piedra', label: 'Piedra tallada', mm: 1200 },
  { kind: 'piedraRugosa', label: 'Piedra rugosa', mm: 800 },
  { kind: 'concreto', label: 'Concreto', mm: 1200 },
  { kind: 'marmol', label: 'Mármol', mm: 1000 },
  { kind: 'metal', label: 'Metal cepillado', mm: 400 },
  { kind: 'tela', label: 'Tela', mm: 150 },
  { kind: 'arena', label: 'Arena', mm: 600 },
  { kind: 'tierra', label: 'Tierra', mm: 800 },
  { kind: 'pasto', label: 'Pasto', mm: 600 },
  { kind: 'p_rayas', label: 'Rayas', mm: 400 },
  { kind: 'p_puntos', label: 'Lunares', mm: 400 },
  { kind: 'p_olas', label: 'Olas', mm: 400 },
  { kind: 'p_zigzag', label: 'Zigzag', mm: 400 },
  { kind: 'p_espirales', label: 'Espirales', mm: 400 },
  { kind: 'p_maya', label: 'Maya', mm: 400 },
  { kind: 'p_remolinos', label: 'Remolinos', mm: 400 },
];

const PREF_KEY = '3dpro-ambiente';

const MATERIALES = ['chrome', 'silver', 'gold', 'copper', 'fierro', 'metal', 'glass', 'plastic', 'matte', 'obsidian', 'carpaint', 'neon_w', 'neon_g'];

// ---- "Crear mi textura": dibujos simples hechos con dos colores ----
// mm: cuanto mide un cuadro del dibujo. fit: cubre la cara entera (señales).
const DISENOS = {
  diagonal: { label: 'Franjas diagonales', mm: 200, a: '#f7c600', b: '#111111' },
  rayas: { label: 'Franjas derechas', mm: 200, a: '#d01c1f', b: '#ffffff' },
  cuadros: { label: 'Cuadros (ajedrez)', mm: 600, a: '#ffffff', b: '#222222' },
  baldosas: { label: 'Baldosas / cerámica', mm: 600, a: '#d8d2c4', b: '#8d877b' },
  alfombra: { label: 'Alfombra / moteado', mm: 400, a: '#c4231f', b: '#7d1210' },
  salida: { label: 'Señal: salida →', fit: true, a: '#10934a', b: '#ffffff', text: 'SALIDA' },
  nofumar: { label: 'Señal: no fumar', fit: true, a: '#ffffff', b: '#c8141b', text: 'NO FUMAR' },
  riesgo: { label: 'Señal: riesgo eléctrico', fit: true, a: '#f7c600', b: '#111111', text: 'RIESGO' },
  letrero: { label: 'Letrero con texto', fit: true, a: '#1d3f8f', b: '#ffffff', text: 'MI LETRERO' },
};

function drawDesign(canvas, kind, a, b, text) {
  const N = canvas.width = canvas.height = 512;
  const g = canvas.getContext('2d');
  g.fillStyle = a;
  g.fillRect(0, 0, N, N);
  g.fillStyle = b;
  g.strokeStyle = b;
  const words = (y, size) => {
    if (!text) return;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `bold ${size}px Arial, sans-serif`;
    g.fillText(text, N / 2, y, N - 40);
  };
  const poly = pts => {
    g.beginPath();
    pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
    g.closePath();
  };
  if (kind === 'diagonal') {
    for (let x = -N; x < N * 2; x += 256) { poly([[x, 0], [x + 128, 0], [x + 128 - N, N], [x - N, N]]); g.fill(); }
  } else if (kind === 'rayas') {
    for (let x = 0; x < N; x += 256) g.fillRect(x, 0, 128, N);
  } else if (kind === 'cuadros') {
    g.fillRect(0, 0, 256, 256);
    g.fillRect(256, 256, 256, 256);
  } else if (kind === 'baldosas') {
    g.lineWidth = 8;
    for (let i = 0; i <= N; i += 256) { g.fillRect(i - 4, 0, 8, N); g.fillRect(0, i - 4, N, 8); }
  } else if (kind === 'alfombra') {
    let r = 7;
    const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 9000; i++) g.fillRect(rnd() * N, rnd() * N, 4, 4);
  } else if (kind === 'salida') {
    poly([[90, 180], [280, 180], [280, 110], [430, 230], [280, 350], [280, 280], [90, 280]]);
    g.fill();
    words(430, 100);
  } else if (kind === 'nofumar') {
    g.fillStyle = '#222';
    g.fillRect(130, 210, 210, 40);
    g.fillRect(352, 210, 14, 40);
    g.fillRect(376, 210, 14, 40);
    g.lineWidth = 34;
    g.beginPath(); g.arc(N / 2, 220, 180, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.moveTo(130, 93); g.lineTo(382, 347); g.stroke();
    g.fillStyle = b;
    words(455, 76);
  } else if (kind === 'riesgo') {
    g.lineWidth = 26;
    g.lineJoin = 'round';
    poly([[256, 45], [470, 390], [42, 390]]);
    g.stroke();
    poly([[285, 130], [200, 270], [255, 270], [225, 360], [325, 220], [265, 220]]);
    g.fill();
    words(455, 86);
  } else {
    g.lineWidth = 18;
    g.strokeRect(24, 24, N - 48, N - 48);
    words(N / 2, 90);
  }
}

const CSS = `
  .looks-panel { position: absolute; left: 8px; top: 48px; bottom: 48px; width: 232px; z-index: 40; display: none;
    flex-direction: column; background: rgba(34,34,36,0.96); border: 1px solid rgba(255,255,255,0.12); border-radius: 8px;
    box-shadow: 0 8px 28px rgba(0,0,0,0.5); color: #ddd; font-size: 12px; }
  .looks-panel.open { display: flex; }
  .looks-head { display: flex; align-items: center; justify-content: space-between; padding: 7px 8px 7px 11px; font-weight: 700; border-bottom: 1px solid #444; }
  .looks-x { background: none; border: none; color: #bbb; font-size: 17px; cursor: pointer; padding: 2px 8px; }
  .looks-body { overflow-y: auto; padding: 9px; display: flex; flex-direction: column; gap: 9px; touch-action: pan-y; }
  .looks-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
  .looks-grid.three { grid-template-columns: 1fr 1fr 1fr; }
  .looks-card { background: #2e2e31; border: 2px solid transparent; border-radius: 7px; color: #ddd; cursor: pointer;
    padding: 3px; display: flex; flex-direction: column; align-items: center; gap: 3px; font-size: 10.5px; line-height: 1.15; position: relative; }
  .looks-card.on { border-color: var(--accent, #4772b3); background: #39393f; }
  .looks-sw { width: 100%; aspect-ratio: 1.5; border-radius: 4px; display: block; }
  .looks-grid.three .looks-sw { aspect-ratio: 1; }
  .looks-row { display: flex; flex-direction: column; gap: 3px; }
  .looks-row input[type=range] { width: 100%; }
  .looks-ends { display: flex; justify-content: space-between; font-size: 10px; color: #999; }
  .looks-btn { background: #3a3a40; border: 1px solid #55555c; color: #eee; border-radius: 6px; padding: 8px; cursor: pointer; font-size: 12px; text-align: center; }
  .looks-btn.big { background: #2c4a33; border-color: #47804f; font-weight: 700; }
  .looks-note { color: #9aa0a8; font-size: 10.5px; line-height: 1.35; }
  .looks-del { position: absolute; top: 2px; right: 2px; background: rgba(0,0,0,0.65); border-radius: 4px; padding: 0 5px; font-size: 12px; }
  @media (max-width: 720px) { .looks-panel { top: auto; height: 45%; bottom: 8px; width: min(232px, 70vw); } }
`;

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}

export function initLooks(ctx) {
  const { wrap, scene, renderer, lights, ground } = ctx;
  const style = el('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  scene.add(lights.sun.target);

  // ---------------------------------------------------------- Ambientes
  let state = { id: 'clasico', bright: 0, warm: 0, turn: null };
  try { Object.assign(state, JSON.parse(localStorage.getItem(PREF_KEY))); } catch { /* sin preferencia */ }
  const current = () => AMBIENTES.find(a => a.id === state.id) || AMBIENTES[0];
  const save = () => { try { localStorage.setItem(PREF_KEY, JSON.stringify(state)); } catch { /* sin almacenamiento */ } };

  const skies = new Map();
  const skyTexture = (top, bottom) => {
    const key = top + bottom;
    if (!skies.has(key)) {
      const c = el('canvas');
      c.width = 4; c.height = 256;
      const g = c.getContext('2d');
      const grad = g.createLinearGradient(0, 0, 0, 256);
      grad.addColorStop(0, top);
      grad.addColorStop(1, bottom);
      g.fillStyle = grad;
      g.fillRect(0, 0, 4, 256);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      skies.set(key, t);
    }
    return skies.get(key);
  };
  const baseBackground = scene.background;

  // El sol y su sombra se acomodan al tamaño de lo que hay en la escena
  const box = new THREE.Box3(), piece = new THREE.Box3(), center = new THREE.Vector3(), size = new THREE.Vector3();
  let fitted = '';
  function fitSun(force) {
    box.makeEmpty();
    for (const e of ctx.sceneObjects.values()) {
      if (!e.visible || !e.mesh.isMesh || e.kind === 'spline' || !e.mesh.geometry.attributes.position) continue;
      box.union(piece.setFromObject(e.mesh));
    }
    if (box.isEmpty()) box.set(new THREE.Vector3(-150, 0, -150), new THREE.Vector3(150, 150, 150));
    box.getCenter(center);
    const radius = Math.max(120, box.getSize(size).length() / 2);
    const a = current();
    const turn = THREE.MathUtils.degToRad(state.turn == null ? a.turn : state.turn);
    const high = THREE.MathUtils.degToRad(a.high);
    const key = [center.x, center.y, center.z, radius].map(Math.round).join() + turn + high;
    if (!force && key === fitted) return;
    fitted = key;
    const sun = lights.sun;
    sun.target.position.copy(center);
    sun.position.set(Math.sin(turn) * Math.cos(high), Math.sin(high), Math.cos(turn) * Math.cos(high))
      .multiplyScalar(radius * 4).add(center);
    // Sombras largas (atardecer) necesitan un cuadro más grande que las piezas
    const half = radius * Math.min(4, 1 + 0.6 / Math.tan(high));
    Object.assign(sun.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 1, far: radius * 9 });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.normalBias = half / 1500;
  }

  function apply() {
    const a = current();
    ctx.applyStudio(a.env, a.ei, state.turn == null ? 0 : state.turn - a.turn);
    const warm = state.warm / 100;
    const tint = hex => new THREE.Color(hex).multiply(new THREE.Color(1 + 0.12 * warm, 1, 1 - 0.28 * warm));
    lights.sun.color.copy(tint(a.sun[0])); lights.sun.intensity = a.sun[1];
    lights.fill.color.copy(tint(a.fill[0])); lights.fill.intensity = a.fill[1];
    lights.hemi.color.copy(tint(a.hemi[0])); lights.hemi.groundColor.copy(tint(a.hemi[1])); lights.hemi.intensity = a.hemi[2];
    lights.ambient.color.copy(tint(0xffffff)); lights.ambient.intensity = a.amb;
    renderer.toneMappingExposure = a.exp * Math.pow(2, state.bright / 100);
    scene.background = a.sky ? skyTexture(a.sky[0], a.sky[1]) : baseBackground;
    ground.material.opacity = a.shadow;
    fitSun(true);
  }

  // ---------------------------------------------------------- Paneles
  const panels = [];
  function makePanel(title) {
    const p = el('div', 'looks-panel');
    const head = el('div', 'looks-head');
    const x = el('button', 'looks-x', '✕');
    x.title = 'Cerrar';
    head.append(el('span', null, title), x);
    const body = el('div', 'looks-body');
    p.append(head, body);
    // Lo que se toca en el panel no debe mover la cámara ni soltar la selección
    ['pointerdown', 'pointerup', 'click', 'wheel', 'dblclick', 'contextmenu', 'touchstart'].forEach(t =>
      p.addEventListener(t, ev => ev.stopPropagation()));
    x.addEventListener('click', () => p.classList.remove('open'));
    wrap.appendChild(p);
    panels.push(p);
    return { panel: p, body };
  }
  function toggle(p) {
    const open = !p.classList.contains('open');
    panels.forEach(q => q.classList.remove('open'));
    p.classList.toggle('open', open);
    return open;
  }
  function slider(label, min, max, ends, onInput) {
    const row = el('div', 'looks-row');
    const input = el('input');
    Object.assign(input, { type: 'range', min, max, step: 1 });
    input.dataset.nobox = '1';
    const legend = el('div', 'looks-ends');
    legend.append(el('span', null, ends[0]), el('span', null, ends[1]));
    row.append(el('label', null, label), input, legend);
    input.addEventListener('input', () => onInput(Number(input.value)));
    return { row, input };
  }

  const amb = makePanel('💡 Ambientes de luz');
  const ambGrid = el('div', 'looks-grid');
  const cards = AMBIENTES.map(a => {
    const card = el('button', 'looks-card');
    const sw = el('span', 'looks-sw');
    const [top, bottom] = a.sky || ['#2b2f33', '#2b2f33'];
    const hex = '#' + new THREE.Color(a.sun[0]).getHexString();
    sw.style.background = `radial-gradient(circle at 72% 30%, ${hex} 0 14%, transparent 22%), linear-gradient(${top}, ${bottom})`;
    card.append(sw, el('span', null, a.label));
    card.addEventListener('click', () => {
      state = { id: a.id, bright: 0, warm: 0, turn: null };
      save(); apply(); syncAmbUI();
      ctx.lookChosen?.();
    });
    ambGrid.appendChild(card);
    return card;
  });
  const bright = slider('Claridad', -100, 100, ['más oscuro', 'más claro'], v => { state.bright = v; save(); apply(); });
  const warm = slider('Color de la luz', -100, 100, ['más frío', 'más cálido'], v => { state.warm = v; save(); apply(); });
  const turn = slider('De dónde viene', -180, 180, ['girar sombra', ''], v => { state.turn = v; save(); apply(); });
  const photo = el('button', 'looks-btn big', '📷 Sacar foto');
  photo.addEventListener('click', () => ctx.takePhoto());
  amb.body.append(ambGrid, bright.row, warm.row, turn.row, photo,
    el('div', 'looks-note', 'La foto sale sin grilla ni flechas, tal como se ve la vista 3D.'));
  function syncAmbUI() {
    cards.forEach((c, i) => c.classList.toggle('on', AMBIENTES[i].id === current().id));
    bright.input.value = state.bright;
    warm.input.value = state.warm;
    turn.input.value = state.turn == null ? current().turn : state.turn;
  }

  // ---------------------------------------------------------- Texturas
  const tex = makePanel('🎨 Texturas');
  const texGrid = el('div', 'looks-grid three');
  const myGrid = el('div', 'looks-grid three');
  const fileInput = el('input');
  Object.assign(fileInput, { type: 'file', accept: 'image/png,image/jpeg,image/webp', multiple: true });
  fileInput.style.display = 'none';
  const addBtn = el('button', 'looks-btn', '➕ Agregar mis imágenes');
  addBtn.addEventListener('click', () => fileInput.click());
  // 0 = tamaño real; cada 50 es el doble o la mitad
  const sizeCtl = slider('Tamaño del dibujo', -100, 100, ['más chico', 'más grande'], v => {
    const factor = Math.pow(2, v / 50);
    for (const e of targets(true)) {
      if (!e.texMM) continue;
      e.texBase = e.texBase || e.texMM;
      e.texMM = e.texBase * factor;
      ctx.sync(e);
    }
  });
  sizeCtl.input.addEventListener('change', () => ctx.pushHistory());
  const turnBtn = el('button', 'looks-btn', '↻ Girar el dibujo');
  turnBtn.addEventListener('click', () => {
    const list = targets().filter(e => e.texMM);
    list.forEach(e => { e.texRot = !e.texRot; ctx.sync(e); });
    if (list.length) ctx.pushHistory();
  });
  const noneBtn = el('button', 'looks-btn', 'Quitar textura');
  noneBtn.addEventListener('click', () => {
    const list = targets();
    list.forEach(e => {
      ctx.clearImage(e);
      Object.assign(e, { texLib: '', texMM: 0, texBase: 0, texRot: false });
      ctx.sync(e);
    });
    if (list.length) { ctx.refresh(); ctx.pushHistory(); }
  });
  const matGrid = el('div', 'looks-grid three');
  MATERIALES.forEach(key => {
    const m = MATERIAL_PRESETS[key];
    const card = el('button', 'looks-card');
    const ball = el('span', 'looks-sw');
    ball.style.cssText = 'aspect-ratio:1;width:70%;border-radius:50%;' + (key === 'glass'
      ? 'background:radial-gradient(circle at 35% 30%,#fff,rgba(180,220,255,.35) 30%,rgba(180,220,255,.15) 70%,rgba(255,255,255,.55));'
      : `background:radial-gradient(circle at 35% 30%,#fff ${m.roughness < 0.3 ? '4%' : '0'},${m.color} ${m.roughness < 0.3 ? '28%' : '45%'},${m.metalness ? '#1a1a1a' : '#333'} 100%);`);
    card.append(ball, el('span', null, m.label.replace('Luz / ', '')));
    card.addEventListener('click', () => applyMaterial(key));
    matGrid.appendChild(card);
  });

  function setSurface(e, p) {
    const mat = Array.isArray(e.mesh.material) ? e.mesh.material[0] : e.mesh.material;
    mat.roughness = p.roughness;
    mat.metalness = p.metalness;
    Object.assign(e, { matClearcoat: p.clearcoat || 0, matTransmission: p.transmission || 0, matIor: p.ior || 1.5,
      matGlow: p.glow || 0, matGlowColor: p.glowColor || null });
  }
  function applyMaterial(key) {
    const p = MATERIAL_PRESETS[key];
    const list = targets();
    list.forEach(e => {
      ctx.clearImage(e);
      Object.assign(e, { texLib: '', texMM: 0, texBase: 0, texRot: false, matPreset: key });
      ctx.setColor(e, p.color);
      setSurface(e, p);
      ctx.sync(e);
    });
    if (list.length) done(list);
  }

  // ---- Crear mi textura ----
  const maker = el('div', 'looks-row');
  maker.style.cssText = 'display:none;gap:7px;border:1px solid #555;border-radius:7px;padding:8px;';
  const kindSel = el('select');
  Object.entries(DISENOS).forEach(([k, d]) => kindSel.add(new Option(d.label, k)));
  const colorA = el('input'), colorB = el('input'), words = el('input');
  colorA.type = colorB.type = 'color';
  words.type = 'text';
  words.maxLength = 18;
  words.placeholder = 'Texto';
  const colors = el('div');
  colors.style.cssText = 'display:flex;gap:8px;align-items:center;';
  colors.append(el('span', null, 'Colores'), colorA, colorB);
  const preview = el('canvas', 'looks-sw');
  preview.style.aspectRatio = '1';
  const redraw = () => drawDesign(preview, kindSel.value, colorA.value, colorB.value, words.value);
  const pickDesign = () => {
    const d = DISENOS[kindSel.value];
    colorA.value = d.a; colorB.value = d.b; words.value = d.text || '';
    words.style.display = d.fit ? '' : 'none';
    redraw();
  };
  kindSel.addEventListener('change', pickDesign);
  [colorA, colorB, words].forEach(i => i.addEventListener('input', redraw));
  // Escribir en el panel no debe disparar los atajos del teclado
  maker.addEventListener('keydown', ev => ev.stopPropagation());
  const saveBtn = el('button', 'looks-btn big', 'Guardar y poner');
  saveBtn.addEventListener('click', async () => {
    const d = DISENOS[kindSel.value];
    const item = { id: String(Date.now()), name: (d.fit && words.value) || d.label, dataUrl: preview.toDataURL('image/png'),
      aspect: 1, mm: d.mm || 0, fit: !!d.fit };
    try { await store('readwrite', s => s.put(item)); } catch (err) { console.warn(err); ctx.toast('No se pudo guardar en "Mis texturas".', 'error'); }
    maker.style.display = 'none';
    renderMine();
    if (ctx.getTargets().length) applyImage(item);
    else ctx.toast('Guardada en "Mis texturas". Toca una pieza y luego la textura.', 'success');
  });
  maker.append(kindSel, colors, words, preview, saveBtn);
  const makeBtn = el('button', 'looks-btn big', '✏️ Crear mi textura');
  makeBtn.addEventListener('click', () => {
    const open = maker.style.display === 'none';
    maker.style.display = open ? 'flex' : 'none';
    if (open) { pickDesign(); maker.scrollIntoView({ block: 'nearest' }); }
  });

  // ---- Capa encima (oxido, pintura saltada...): su propia ventana, al costado
  // para que la pieza se vea cambiar mientras se ajusta ----
  const over = makePanel('🧱 Capa encima');
  const overGrid = el('div', 'looks-grid three');
  const overOpts = el('div', 'looks-row');
  overOpts.style.gap = '12px';
  const layered = () => ctx.getTargets().filter(e => e.layer);
  const baseMat = e => (Array.isArray(e.mesh.material) ? e.mesh.material[0] : e.mesh.material);
  function pieceSize(e) {
    const s = new THREE.Box3().setFromObject(e.mesh).getSize(new THREE.Vector3());
    return Math.round(Math.max(40, Math.min(1200, Math.max(s.x, s.y, s.z) * 0.8)));
  }
  function putLayer(type) {
    const list = targets();
    list.forEach(e => {
      if (!type) e.layer = null;
      else {
        const old = e.layer, mm = old ? old.base : pieceSize(e);
        e.layer = { ...(old || {}), type, cover: LAYERS[type].cover || 45, relief: 60, base: mm, mm: old ? old.mm : mm,
          seed: old ? old.seed : 1, tint: type === 'pintura' ? '#2f6db5' : '' };
      }
      ctx.sync(e);
    });
    if (list.length) { done(list); syncLayerUI(); }
  }
  const thumbs = [];
  const overCards = [...Object.entries(LAYERS).map(([k, d]) => [k, d.label]), ['', 'Quitar capa']].map(([key, label]) => {
    const card = el('button', 'looks-card');
    const c = el('canvas', 'looks-sw');
    c.width = c.height = 96;
    thumbs.push([key, c]);
    card.append(c, el('span', null, label));
    card.addEventListener('click', () => putLayer(key));
    overGrid.appendChild(card);
    return [key, card];
  });
  let overThumbsBuilt = false;
  function buildOverThumbs() {
    if (overThumbsBuilt) return;
    overThumbsBuilt = true;
    const pending = thumbs.slice();
    const next = () => {
      const item = pending.shift();
      if (!item) return;
      const [key, c] = item, g = c.getContext('2d');
      if (key) g.drawImage(layerThumb(key), 0, 0, 96, 96);
      else { g.fillStyle = '#c9ccd2'; g.fillRect(0, 0, 96, 96); }
      setTimeout(next, 0);
    };
    setTimeout(next, 0);
  }
  // Mientras se arrastra se rehace a lo mas una vez por cuadro
  let pending = null;
  function change(fn) {
    layered().forEach(e => fn(e.layer));
    if (pending) return;
    pending = requestAnimationFrame(() => { pending = null; layered().forEach(e => ctx.sync(e)); });
  }
  const coverCtl = slider('Cuánto cubre', 0, 100, ['poco', 'todo'], v => change(l => { l.cover = v; }));
  const spotCtl = slider('Tamaño de las manchas', -100, 100, ['chicas', 'grandes'], v => change(l => { l.mm = l.base * Math.pow(2, v / 50); }));
  const reliefCtl = slider('Relieve', 0, 100, ['liso', 'marcado'], v => change(l => { l.relief = v; }));
  const more = el('details');
  more.style.cssText = 'display:flex;flex-direction:column;';
  const summary = el('summary', null, 'Más opciones');
  summary.style.cssText = 'cursor:pointer;padding:6px 0;color:#9aa0a8;';
  const tintRow = el('div');
  tintRow.style.cssText = 'display:flex;gap:8px;align-items:center;margin:4px 0 8px;';
  const tintIn = el('input');
  tintIn.type = 'color';
  tintRow.append(el('span', null, 'Color de la capa'), tintIn);
  tintIn.addEventListener('input', () => change(l => { l.tint = tintIn.value; }));
  const seedBtn = el('button', 'looks-btn', '🎲 Cambiar las manchas de lugar');
  seedBtn.style.width = '100%';
  seedBtn.addEventListener('click', () => { change(l => { l.seed = (l.seed || 1) % 97 + 1; }); requestAnimationFrame(() => ctx.pushHistory()); });
  more.append(summary, tintRow, seedBtn);
  [coverCtl.input, spotCtl.input, reliefCtl.input, tintIn].forEach(i => i.addEventListener('change', () => requestAnimationFrame(() => ctx.pushHistory())));
  overOpts.append(coverCtl.row, spotCtl.row, reliefCtl.row, more);
  const overNote = el('div', 'looks-note');
  over.body.append(overNote, overGrid, overOpts);
  function syncLayerUI() {
    const e = layered()[0];
    overNote.textContent = ctx.getTargets().length ? '1. Toca una capa.  2. Ajusta abajo.' : 'Primero toca una pieza en la escena.';
    overCards.forEach(([key, card]) => card.classList.toggle('on', !!e && e.layer.type === key));
    overOpts.style.display = e ? 'flex' : 'none';
    if (!e) return;
    const l = e.layer;
    coverCtl.input.value = l.cover;
    spotCtl.input.value = Math.round(50 * Math.log2(l.mm / l.base));
    reliefCtl.input.value = l.relief;
    tintIn.value = l.tint || LAYERS[l.type].colors[1];
  }
  function openOver() {
    if (!toggle(over.panel)) return;
    buildOverThumbs();
    syncLayerUI();
    if (layered().length) overOpts.scrollIntoView({ block: 'nearest' });
  }
  const overBtn = el('button', 'looks-btn big', '🧱 Óxido, rayones, polvo… encima');
  overBtn.addEventListener('click', openOver);

  tex.body.append(el('div', 'looks-note', 'Elige una pieza (o varias) y toca una textura o un material. Las texturas quedan en tamaño real.'),
    overBtn, makeBtn, maker, el('strong', null, 'Materiales'), matGrid, el('strong', null, 'Texturas'), texGrid, el('strong', null, 'Mis texturas'), myGrid, addBtn, fileInput, sizeCtl.row, turnBtn, noneBtn);

  function targets(quiet) {
    const list = ctx.getTargets();
    if (!list.length && !quiet) ctx.toast('Primero toca una pieza para elegirla.', 'info');
    return list;
  }
  function sizeSliderValue() {
    const e = ctx.getTargets()[0];
    return e && e.texMM && e.texBase ? Math.round(50 * Math.log2(e.texMM / e.texBase)) : 0;
  }
  function done(list) {
    ctx.refresh();
    ctx.pushHistory();
    sizeCtl.input.value = sizeSliderValue();
  }

  function applyBuiltIn(t) {
    const list = targets();
    list.forEach(e => {
      ctx.clearImage(e);
      const painted = t.kind.startsWith('p_');
      Object.assign(e, { texLib: t.kind, texTint: !!t.color, texTiles: 1, texRot: false, texMM: t.mm, texBase: t.mm, texRatio: t.ratio || 1,
        texBump: painted ? 0 : 0.18, matPreset: 'custom' });
      setSurface(e, { roughness: 0.6, metalness: 0.02 });
      // En las pintadas el color de la pieza es el fondo del dibujo
      ctx.setColor(e, t.color || (painted ? '#e8dcc4' : '#ffffff'));
      ctx.sync(e);
    });
    if (list.length) done(list);
  }

  let thumbsBuilt = false;
  function buildThumbs() {
    if (thumbsBuilt) return;
    thumbsBuilt = true;
    const pending = TEXTURAS.map(t => {
      const card = el('button', 'looks-card');
      const c = el('canvas', 'looks-sw');
      c.width = c.height = 64;
      card.append(c, el('span', null, t.label));
      card.addEventListener('click', () => applyBuiltIn(t));
      texGrid.appendChild(card);
      return [t, c];
    });
    // De a una, para que el panel abra al tiro
    const next = () => {
      const item = pending.shift();
      if (!item) return;
      const [t, c] = item;
      const painted = t.kind.startsWith('p_');
      const src = getProceduralTexture(t.kind, { tiles: 1, tint: !!t.color, baseColor: '#e8dcc4' }).image;
      const g = c.getContext('2d');
      g.drawImage(src, 0, 0, painted ? 512 : 256, painted ? 512 : 256, 0, 0, 64, 64);
      if (t.color) {
        g.globalCompositeOperation = 'multiply';
        g.fillStyle = t.color;
        g.fillRect(0, 0, 64, 64);
      }
      setTimeout(next, 0);
    };
    setTimeout(next, 0);
  }

  // Imagenes propias: quedan guardadas en este navegador (IndexedDB)
  let dbPromise = null;
  const db = () => dbPromise || (dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open('3dpro-texturas', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('t', { keyPath: 'id' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  }));
  const store = async (mode, fn) => {
    const d = await db();
    return new Promise((resolve, reject) => {
      const tx = d.transaction('t', mode);
      const req = fn(tx.objectStore('t'));
      tx.oncomplete = () => resolve(req.result);
      tx.onerror = () => reject(tx.error);
    });
  };

  async function applyImage(item) {
    const list = targets();
    if (!list.length) return;
    const texture = await ctx.loadTexture(item.dataUrl);
    list.forEach(e => {
      // Las señales cubren la cara entera; lo demas se repite a escala real
      const mm = item.fit ? 0 : item.mm || 600;
      Object.assign(e, { texLib: '', texRot: false, texMM: mm, texBase: mm, texRatio: 1 / item.aspect, matPreset: 'custom' });
      setSurface(e, { roughness: 0.6, metalness: 0.02 });
      ctx.setImage(e, item.dataUrl, item.aspect, texture);
      ctx.sync(e);
    });
    done(list);
  }

  async function renderMine() {
    let items = [];
    try { items = await store('readonly', s => s.getAll()); } catch (err) { console.warn('Sin almacén de texturas', err); }
    myGrid.replaceChildren(...items.map(item => {
      const card = el('button', 'looks-card');
      const img = el('img', 'looks-sw');
      img.src = item.dataUrl;
      img.style.objectFit = 'cover';
      const del = el('span', 'looks-del', '✕');
      del.title = 'Borrar de mis texturas';
      del.addEventListener('click', async ev => {
        ev.stopPropagation();
        if (!confirm(`¿Borrar "${item.name}" de tus texturas?`)) return;
        await store('readwrite', s => s.delete(item.id));
        renderMine();
      });
      card.append(img, el('span', null, item.name.slice(0, 14)), del);
      card.addEventListener('click', () => applyImage(item));
      return card;
    }));
  }

  fileInput.addEventListener('change', async () => {
    const files = [...fileInput.files];
    fileInput.value = '';
    for (const file of files) {
      try {
        const { dataUrl, width, height } = await ctx.readImage(file);
        const item = { id: Date.now() + '-' + Math.random().toString(36).slice(2, 7), name: file.name.replace(/\.[^.]+$/, ''), dataUrl, aspect: width / height };
        await store('readwrite', s => s.put(item));
      } catch (err) {
        console.error(err);
        ctx.toast(`No se pudo agregar "${file.name}".`, 'error');
      }
    }
    renderMine();
  });

  // ---------------------------------------------------------- Botones
  const bar = document.querySelector('#viewportControls .vp-overlay-bar');
  const button = (id, text, title, onClick) => {
    const b = el('button', 'vp-pill-btn', text);
    b.id = id;
    b.title = title;
    b.addEventListener('click', onClick);
    return b;
  };
  bar.append(el('div', 'vp-pill-sep'),
    button('looksLightBtn', '💡 Luz', 'Ambientes de luz', () => { if (toggle(amb.panel)) syncAmbUI(); }),
    button('looksOverBtn', '🧱 Capas', 'Óxido, rayones, polvo… encima del material', openOver),
    button('looksTexBtn', '🎨 Texturas', 'Galería de texturas', () => {
      if (!toggle(tex.panel)) return;
      buildThumbs(); renderMine(); sizeCtl.input.value = sizeSliderValue();
    }));

  if (state.id !== 'clasico' || state.bright || state.warm || state.turn != null) apply();
  else fitSun(true);
  syncAmbUI();

  let frame = 0, shown = null;
  return {
    tick() {
      // Color o brillo cambiados desde otro panel: rehacer la capa sobre la base nueva
      for (const e of ctx.sceneObjects.values()) {
        if (e.layer && e.mesh.material && layerStale(e, baseMat(e))) ctx.sync(e);
      }
      if (++frame % 30 === 0) {
        fitSun(false);
        if (over.panel.classList.contains('open') && ctx.getTargets()[0] !== shown) { shown = ctx.getTargets()[0]; syncLayerUI(); }
      }
    },
    current,
    photoButton: photo
  };
}
