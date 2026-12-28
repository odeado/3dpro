import * as THREE from './three.module.js';

// Saca un diseño como PNG sin fondo, visto plano (sin perspectiva), y deja
// usarlo de calcomanía. main.js entrega las piezas; aquí se dibujan aparte, en
// una escena propia: la vista de trabajo no se toca.

const VIEWS = { front: 'De frente', top: 'Desde arriba', mine: 'Como lo veo' };

const srgbToLin = new Float32Array(256).map((_, i) => {
  const v = i / 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
});
const linToSrgb = v => Math.round(255 * Math.min(1, v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055));

function viewQuaternion(view, camera) {
  if (view === 'mine') return camera.getWorldQuaternion(new THREE.Quaternion());
  const q = new THREE.Quaternion();
  return view === 'top' ? q.setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2) : q;
}

// "Colores planos": el color elegido tal cual, sin luces ni sombras.
function flatMaterial(m, geometry) {
  return new THREE.MeshBasicMaterial({
    color: m.color ? m.color.clone() : new THREE.Color(0xffffff),
    map: m.map || null, side: m.side, opacity: m.opacity, transparent: m.transparent || m.opacity < 1,
    alphaTest: 0.01, vertexColors: !!(m.vertexColors && geometry.attributes.color),
    polygonOffset: m.polygonOffset, polygonOffsetFactor: m.polygonOffsetFactor, polygonOffsetUnits: m.polygonOffsetUnits
  });
}

// Curva cerrada = figura rellena; curva abierta = trazo grueso.
function curveGeometry(points, closed, turn, width) {
  const back = turn.clone().invert();
  const flat = points.map(p => p.clone().applyQuaternion(back));
  if (closed && flat.length > 1 && flat[0].distanceTo(flat[flat.length - 1]) < 1e-3) flat.pop();
  const pos = [];
  const put = v => { const w = v.clone().applyQuaternion(turn); pos.push(w.x, w.y, w.z); };
  let area = 0;
  if (closed && flat.length > 2) {
    const outline = flat.map(p => new THREE.Vector2(p.x, p.y));
    area = Math.abs(THREE.ShapeUtils.area(outline));
    THREE.ShapeUtils.triangulateShape(outline, []).forEach(tri => tri.forEach(i => put(flat[i])));
  } else {
    const half = width / 2;
    flat.forEach((b, i) => {
      // redondeo en cada punto
      for (let k = 0; k < 16; k++) {
        const a0 = k / 16 * Math.PI * 2, a1 = (k + 1) / 16 * Math.PI * 2;
        put(b);
        put(new THREE.Vector3(b.x + Math.cos(a0) * half, b.y + Math.sin(a0) * half, b.z));
        put(new THREE.Vector3(b.x + Math.cos(a1) * half, b.y + Math.sin(a1) * half, b.z));
      }
      if (!i) return;
      const a = flat[i - 1], n = new THREE.Vector3(a.y - b.y, b.x - a.x, 0);
      if (n.lengthSq() < 1e-10) return;
      n.setLength(half);
      const q = [a.clone().add(n), a.clone().sub(n), b.clone().sub(n), b.clone().add(n)];
      [0, 1, 2, 0, 2, 3].forEach(j => put(q[j]));
    });
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return { geometry, area };
}

// items: { geometry, material, matrix } o { points, closed, color }.
// Devuelve { canvas, widthMm } recortado justo al diseño, o null si no hay nada.
export function renderDesign(renderer, items, { view, camera, flat, size, environment }) {
  const turn = viewQuaternion(view, camera), back = turn.clone().invert();
  const scene = new THREE.Scene();
  const temp = [];
  const box = new THREE.Box3(), v = new THREE.Vector3();
  const grow = (geometry, matrix) => {
    const p = geometry.attributes.position;
    for (let i = 0; i < p.count; i++) box.expandByPoint(v.fromBufferAttribute(p, i).applyMatrix4(matrix).applyQuaternion(back));
  };
  items.filter(it => it.geometry).forEach(it => grow(it.geometry, it.matrix));
  const all = new THREE.Box3().copy(box);
  items.filter(it => it.points).forEach(it => it.points.forEach(p => all.expandByPoint(v.copy(p).applyQuaternion(back))));
  if (all.isEmpty()) return null;
  const span = all.getSize(new THREE.Vector3());
  const stroke = Math.max(span.x, span.y, 1) * 0.012;

  items.forEach(it => {
    if (!it.geometry) return;
    const src = [].concat(it.material);
    const mats = flat ? src.map(m => flatMaterial(m, it.geometry)) : src;
    if (flat) temp.push(...mats);
    const mesh = new THREE.Mesh(it.geometry, Array.isArray(it.material) ? mats : mats[0]);
    mesh.matrixAutoUpdate = false;
    mesh.matrix.copy(it.matrix);
    mesh.renderOrder = it.order || 0;
    scene.add(mesh);
  });
  // Las curvas grandes van abajo y las chicas encima.
  const curves = items.filter(it => it.points && it.points.length > 1)
    .map(it => ({ ...curveGeometry(it.points, it.closed, turn, stroke), color: it.color }))
    .sort((a, b) => b.area - a.area);
  const toward = new THREE.Vector3(0, 0, 1).applyQuaternion(turn);
  curves.forEach((c, i) => {
    const material = new THREE.MeshBasicMaterial({ color: c.color, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(c.geometry, material);
    mesh.position.copy(toward).multiplyScalar(0.02 * (i + 1));
    scene.add(mesh);
    mesh.updateMatrix();
    grow(c.geometry, mesh.matrix);
    temp.push(material, c.geometry);
  });
  if (box.isEmpty()) return null;
  if (!flat) {
    scene.environment = environment || null;
    const sun = new THREE.DirectionalLight(0xffffff, 1.6);
    sun.position.set(0.4, 0.7, 1).applyQuaternion(turn);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x666666, 1.6), sun);
  }

  const dim = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
  const long = Math.max(dim.x, dim.y, 0.1), mmPerPx = long / size;
  const w = Math.max(1, Math.ceil(dim.x / mmPerPx) + 4), h = Math.max(1, Math.ceil(dim.y / mmPerPx) + 4);
  const hw = w * mmPerPx / 2, hh = h * mmPerPx / 2;
  const cam = new THREE.OrthographicCamera(-hw, hw, hh, -hh, 0.1, dim.z + 200);
  cam.quaternion.copy(turn);
  cam.position.set(mid.x, mid.y, box.max.z + 100).applyQuaternion(turn);

  const target = new THREE.WebGLRenderTarget(w, h, { samples: 4 });
  target.texture.colorSpace = THREE.SRGBColorSpace;
  const color = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha(), was = renderer.getRenderTarget();
  const pixels = new Uint8Array(w * h * 4);
  renderer.setRenderTarget(target);
  renderer.setClearColor(0x000000, 0);
  renderer.clear();
  renderer.render(scene, cam);
  renderer.readRenderTargetPixels(target, 0, 0, w, h, pixels);
  renderer.setRenderTarget(was);
  renderer.setClearColor(color, alpha);
  target.dispose();
  temp.forEach(t => t.dispose());

  // Se da vuelta (GL lee de abajo hacia arriba), se corrigen los bordes y se recorta.
  const data = new Uint8ClampedArray(w * h * 4);
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = ((h - 1 - y) * w + x) * 4, o = (y * w + x) * 4, a = pixels[i + 3];
      if (!a) continue;
      for (let k = 0; k < 3; k++) data[o + k] = a === 255 ? pixels[i + k] : linToSrgb(srgbToLin[pixels[i + k]] * 255 / a);
      data[o + 3] = a;
      if (a > 3) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
  }
  if (x1 < 0) return null;
  const full = document.createElement('canvas');
  full.width = w; full.height = h;
  full.getContext('2d').putImageData(new ImageData(data, w, h), 0, 0);
  const canvas = document.createElement('canvas');
  canvas.width = x1 - x0 + 1; canvas.height = y1 - y0 + 1;
  canvas.getContext('2d').drawImage(full, -x0, -y0);
  return { canvas, widthMm: canvas.width * mmPerPx };
}

const style = `
  #designPng .dp-preview { display:flex; align-items:center; justify-content:center; height:min(46vh,360px); border:1px solid #3c3c3c; border-radius:6px;
    background:repeating-conic-gradient(#8c8c8c 0% 25%, #b4b4b4 0% 50%) 0 0 / 20px 20px; }
  #designPng .dp-preview canvas { max-width:96%; max-height:96%; object-fit:contain; }
  #designPng .dp-row { display:flex; flex-wrap:wrap; gap:6px; align-items:center; margin-top:8px; font-size:12px; }
  #designPng .dp-row .context-btn { min-height:34px; justify-content:center; }
  #designPng .dp-main { flex:1 1 200px; min-height:40px !important; }
`;

// ctx: { items(onlyChosen), hasChosen(), guessView(items), render(items, options), use(result), name() }
export function createDesignPng(ctx) {
  const css = document.createElement('style');
  css.textContent = style;
  document.head.appendChild(css);
  const modal = document.createElement('div');
  modal.id = 'designPng';
  modal.className = 'modal-overlay';
  modal.innerHTML = `<div class="modal-box" style="width:min(520px,94vw); max-height:94vh; overflow-y:auto;">
    <div style="font-weight:600; margin-bottom:8px;">PNG sin fondo</div>
    <div class="dp-preview"></div>
    <div class="dp-row" data-row="what"><button class="context-btn" data-what="chosen">Solo lo elegido</button><button class="context-btn" data-what="all">Todo</button></div>
    <div class="dp-row" data-row="view">${Object.entries(VIEWS).map(([k, t]) => `<button class="context-btn" data-view-png="${k}">${t}</button>`).join('')}
      <label style="margin-left:auto; display:flex; gap:5px; align-items:center;"><input type="checkbox" data-flat checked> Colores planos</label></div>
    <div class="dp-row">
      <button class="context-btn dp-main" data-use style="background:#2e2440; border-color:#6b4f9a; color:#d9c2ff;">🏷️ Usar como calcomanía</button>
      <button class="context-btn dp-main" data-save style="background:#1e3424; border-color:#356b43; color:#8ee8a4;">💾 Guardar PNG sin fondo</button>
      <button class="context-btn" data-close>Cerrar</button>
    </div>
  </div>`;
  document.body.appendChild(modal);
  const preview = modal.querySelector('.dp-preview');
  const flat = modal.querySelector('[data-flat]');
  let what = 'all', view = 'front', shown = null;

  const make = size => ctx.render(ctx.items(what === 'chosen'), { view, flat: flat.checked, size });
  function refresh() {
    modal.querySelectorAll('[data-what]').forEach(b => b.classList.toggle('active-cyan', b.dataset.what === what));
    modal.querySelectorAll('[data-view-png]').forEach(b => b.classList.toggle('active-cyan', b.dataset.viewPng === view));
    shown = make(700);
    preview.textContent = shown ? '' : 'No hay nada para dibujar';
    if (shown) preview.appendChild(shown.canvas);
    modal.querySelector('[data-use]').disabled = modal.querySelector('[data-save]').disabled = !shown;
  }
  const close = () => modal.classList.remove('show');
  function save(canvas) {
    canvas.toBlob(blob => {
      const url = URL.createObjectURL(blob), a = document.createElement('a');
      a.href = url;
      a.download = `${ctx.name()}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, 'image/png');
  }
  modal.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (e.target === modal || (b && b.hasAttribute('data-close'))) return close();
    if (!b) return;
    if (b.dataset.what) { what = b.dataset.what; view = ctx.guessView(ctx.items(what === 'chosen')); refresh(); }
    else if (b.dataset.viewPng) { view = b.dataset.viewPng; refresh(); }
    else if (b.hasAttribute('data-save')) { const r = make(2048); if (r) save(r.canvas); }
    else if (b.hasAttribute('data-use')) { const r = make(1024); if (r) { close(); ctx.use(r); } }
  });
  flat.addEventListener('change', refresh);
  window.addEventListener('keydown', e => {
    if (!modal.classList.contains('show')) return;
    e.stopPropagation(); // los atajos del editor no actúan detrás de la ventana
    if (e.key === 'Escape') close();
  }, { capture: true });

  return {
    open() {
      const chosen = ctx.hasChosen();
      what = chosen ? 'chosen' : 'all';
      modal.querySelector('[data-row="what"]').style.display = chosen ? '' : 'none';
      view = ctx.guessView(ctx.items(chosen));
      modal.classList.add('show');
      refresh();
    }
  };
}
