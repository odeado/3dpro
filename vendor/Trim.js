// Recortar (como el Trim Curve de ZBrush): se dibuja una linea sobre la vista y
// se va la parte mas chica de la figura, con el corte tapado. Sirve para dejar
// una esfera parecida a una cabeza antes de esculpirla.
import * as THREE from './three.module.js';
import { solidModule } from './Solid.js';
import { SculptMesh } from './Sculpt.js';
import { mergeVertices, toCreasedNormals } from './three-addons/utils/BufferGeometryUtils.js';

// El trazo en pantalla -> el contorno de uno de sus dos lados.
function sides(stroke, rect) {
  const first = stroke[0], last = stroke[stroke.length - 1];
  const length = stroke.reduce((a, p, i) => i ? a + Math.hypot(p[0] - stroke[i - 1][0], p[1] - stroke[i - 1][1]) : 0, 0);
  const gap = Math.hypot(last[0] - first[0], last[1] - first[1]);
  const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
  const R = 3 * Math.hypot(rect.width, rect.height);
  if (gap < Math.max(30, length * 0.12) && length > 90) {
    // lazo cerrado: adentro, o todo lo de afuera
    const box = [[cx - R, cy - R], [cx + R, cy - R], [cx + R, cy + R], [cx - R, cy + R]];
    return [[stroke], [box, stroke]];
  }
  // linea abierta: las puntas siguen derecho hasta fuera de la pantalla
  const heading = (end, step) => {
    let i = end;
    while (i + step >= 0 && i + step < stroke.length && Math.hypot(stroke[i][0] - stroke[end][0], stroke[i][1] - stroke[end][1]) < 30) i += step;
    const dx = stroke[end][0] - stroke[i][0], dy = stroke[end][1] - stroke[i][1], l = Math.hypot(dx, dy) || 1;
    return [dx / l, dy / l];
  };
  const far = (p, [dx, dy]) => {
    const ox = p[0] - cx, oy = p[1] - cy, b = ox * dx + oy * dy;
    const t = -b + Math.sqrt(b * b - (ox * ox + oy * oy) + R * R);
    return [p[0] + dx * t, p[1] + dy * t];
  };
  const a = far(first, heading(0, 1)), b = far(last, heading(stroke.length - 1, -1));
  const from = Math.atan2(b[1] - cy, b[0] - cx), to = Math.atan2(a[1] - cy, a[0] - cx);
  const turn = (to - from + Math.PI * 4) % (Math.PI * 2);
  return [turn, turn - Math.PI * 2].map(sweep => {
    const arc = [];
    for (let i = 1; i < 24; i++) {
      const t = from + sweep * i / 24;
      arc.push([cx + R * Math.cos(t), cy + R * Math.sin(t)]);
    }
    return [[a, ...stroke, b, ...arc]];
  });
}

const inside = (x, y, polys) => {
  let odd = false;
  for (const poly of polys) {
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i], [xj, yj] = poly[j];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) odd = !odd;
    }
  }
  return odd;
};

// Que parte de la silueta (area vista en pantalla) cae en ese lado.
function share(geo, world, cam, rect, polys) {
  const P = geo.attributes.position, I = geo.index, n = I ? I.count : P.count, v = new THREE.Vector3();
  const at = (i) => {
    v.fromBufferAttribute(P, I ? I.getX(i) : i).applyMatrix4(world).project(cam);
    return [rect.left + (v.x + 1) / 2 * rect.width, rect.top + (1 - v.y) / 2 * rect.height];
  };
  let all = 0, got = 0;
  for (let i = 0; i + 2 < n; i += 3) {
    const a = at(i), b = at(i + 1), c = at(i + 2);
    const area = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
    all += area;
    if (inside((a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, polys)) got += area;
  }
  return all ? got / all : 0;
}

// Largo tipico de las aristas, para partir la tapa a la misma medida.
function edgeSize(geo, s) {
  const P = geo.attributes.position, I = geo.index, n = I ? I.count : P.count, lengths = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3();
  for (let i = 0; i + 2 < n; i += 3 * Math.max(1, Math.floor(n / 3000))) {
    a.fromBufferAttribute(P, I ? I.getX(i) : i).multiply(s);
    b.fromBufferAttribute(P, I ? I.getX(i + 1) : i + 1).multiply(s);
    lengths.push(a.distanceTo(b));
  }
  lengths.sort((x, y) => x - y);
  return lengths[lengths.length >> 1] || 1;
}

/**
 * geo: geometria de la figura. world: su matrixWorld. scale: su escala.
 * cam y rect: la vista donde se dibujo. stroke: [[clientX, clientY], ...].
 * mirror: cortar igual al otro lado (Simetria X). other: quitar el otro lado.
 * Devuelve { geometry } o { error }.
 */
export function trim(geo, world, scale, { cam, rect, stroke, mirror, other }) {
  const lib = solidModule();
  if (!lib) return { error: 'Todavía está cargando. Prueba de nuevo en un momento.' };
  const s = new THREE.Vector3(Math.abs(scale.x) || 1, Math.abs(scale.y) || 1, Math.abs(scale.z) || 1);

  const options = sides(stroke, rect);
  const first = share(geo, world, cam, rect, options[0]);
  let pick = first <= 0.5 ? 0 : 1;
  if (Math.min(first, 1 - first) < 0.002) return { error: 'La línea no corta la figura: crúzala de un lado a otro.' };
  if (other) pick = 1 - pick;

  // La figura como solido, en milimetros y con sus colores y UV.
  const P = geo.attributes.position, uv = geo.attributes.uv, color = geo.attributes.color, I = geo.index;
  const np = 3 + (uv ? 2 : 0) + (color ? 3 : 0);
  const ids = new Map(), verts = [], tris = [];
  const vertex = (i) => {
    const x = P.getX(i) * s.x, y = P.getY(i) * s.y, z = P.getZ(i) * s.z;
    const key = `${Math.round(x * 500)},${Math.round(y * 500)},${Math.round(z * 500)}`;
    let id = ids.get(key);
    if (id === undefined) {
      id = verts.length / np;
      ids.set(key, id);
      verts.push(x, y, z);
      if (uv) verts.push(uv.getX(i), uv.getY(i));
      if (color) verts.push(color.getX(i), color.getY(i), color.getZ(i));
    }
    return id;
  };
  const count = I ? I.count : P.count;
  for (let i = 0; i + 2 < count; i += 3) {
    const [a, b, c] = [0, 1, 2].map(k => vertex(I ? I.getX(i + k) : i + k));
    if (a !== b && b !== c && a !== c) tris.push(a, b, c);
  }

  // Milimetros de la figura <-> mundo. El cortador sigue los rayos de la camara.
  const toWorld = world.clone().multiply(new THREE.Matrix4().makeScale(1 / s.x, 1 / s.y, 1 / s.z));
  const toMM = toWorld.clone().invert();
  const forward = cam.getWorldDirection(new THREE.Vector3()), eye = new THREE.Vector3().setFromMatrixPosition(cam.matrixWorld);
  geo.computeBoundingBox();
  const box = geo.boundingBox, corner = new THREE.Vector3();
  let near = Infinity, far = -Infinity;
  for (let i = 0; i < 8; i++) {
    corner.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).applyMatrix4(world);
    const d = corner.sub(eye).dot(forward);
    near = Math.min(near, d); far = Math.max(far, d);
  }
  const pad = (far - near) * 0.5 + 1;
  near -= pad; far += pad;
  if (cam.isPerspectiveCamera) near = Math.max(near, cam.near);
  const o = new THREE.Vector3(), d = new THREE.Vector3();
  const point = (px, py, depth) => {
    const x = (px - rect.left) / rect.width * 2 - 1, y = 1 - (py - rect.top) / rect.height * 2;
    o.set(x, y, -1).unproject(cam);
    d.set(x, y, 1).unproject(cam).sub(o).normalize();
    const t = (depth - o.clone().sub(eye).dot(forward)) / d.dot(forward);
    return o.clone().addScaledVector(d, t).applyMatrix4(toMM);
  };
  // con la figura espejada el orden de las caras se da vuelta
  const ySign = toMM.determinant() < 0 ? 1 : -1;

  const made = [];
  const keep = (x) => { made.push(x); return x; };
  try {
    const solid = keep(new lib.Manifold(new lib.Mesh({ numProp: np, vertProperties: new Float32Array(verts), triVerts: new Uint32Array(tris) })));
    if (solid.status() !== 'NoError') throw new Error('abierta');
    // Manifold llena segun el sentido: el borde de afuera antihorario, los huecos al reves.
    const outline = options[pick].map((poly, hole) => {
      const pts = poly.map(([x, y]) => [x, ySign * y]);
      const area = pts.reduce((a, [x, y], i) => { const [u, v] = pts[(i + 1) % pts.length]; return a + x * v - u * y; }, 0);
      return (area < 0) === !hole ? pts.reverse() : pts;
    });
    const section = keep(new lib.CrossSection(outline, 'NonZero'));
    let cutter = keep(keep(section.extrude(1)).warp(v => {
      const p = point(v[0], ySign * v[1], v[2] > 0.5 ? near : far);
      v[0] = p.x; v[1] = p.y; v[2] = p.z;
    }));
    if (mirror) cutter = keep(cutter.add(keep(cutter.mirror([1, 0, 0]))));
    const out = keep(solid.subtract(cutter));
    const mesh = out.getMesh();
    if (!mesh.triVerts.length) return { error: mirror ? 'Con Simetría X eso borraba toda la figura. Apágala o corta menos.' : 'Eso borraba toda la figura.' };

    const positions = [], uvs = [], colors = [];
    for (const id of mesh.triVerts) {
      let k = id * mesh.numProp;
      const V = mesh.vertProperties;
      positions.push(V[k], V[k + 1], V[k + 2]);
      k += 3;
      if (uv) { uvs.push(V[k], V[k + 1]); k += 2; }
      if (color) colors.push(V[k], V[k + 1], V[k + 2]);
    }
    const raw = new THREE.BufferGeometry();
    raw.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    if (uv) raw.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    if (color) raw.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    // en milimetros: liso lo curvo y marcado el canto del corte
    const geometry = mergeVertices(toCreasedNormals(raw, Math.PI / 6), 1e-3);

    // La tapa sale en triangulos enormes: se parten para poder esculpirla.
    const sm = new SculptMesh(geometry, [1, 1, 1]);
    geometry.computeBoundingBox();
    const size = geometry.boundingBox.getSize(new THREE.Vector3()).length();
    const target = Math.max(size / 70, Math.min(size / 30, edgeSize(geo, s) * 1.6));
    sm.refine([[0, 0, 0]], 1e9, target);
    if (sm.changed) sm.write(THREE);
    geometry.scale(1 / s.x, 1 / s.y, 1 / s.z);
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return { geometry };
  } catch (err) {
    console.warn('Recortar:', err);
    return { error: 'Esta figura está abierta. Primero usa Más ▾ > Unir o rehacer malla.' };
  } finally {
    made.forEach(x => x.delete());
  }
}

/**
 * El dibujo de la linea y el aviso para cambiar de lado. ctx: { wrap, canvas,
 * view(x, y), entry(), blocked(entry) -> texto|null, mirror(), apply(entry,
 * geometry, otroLado), lock(bool), toast(texto, tipo) }.
 */
export function initTrim(ctx) {
  const style = document.createElement('style');
  style.textContent = `
    #trimLine { position: fixed; inset: 0; width: 100vw; height: 100vh; pointer-events: none; z-index: 40; display: none; }
    #trimLine polyline, #trimLine line { fill: none; stroke-linecap: round; stroke-linejoin: round; }
    #trimBar { position: absolute; left: 50%; bottom: 14px; transform: translateX(-50%); z-index: 20; display: none; gap: 6px;
      align-items: center; white-space: nowrap; background: rgba(30,30,30,0.92); border: 1px solid #444; border-radius: 8px; padding: 6px 8px; color: #ddd; font-size: 12px; }
    #trimBar button { padding: 7px 12px; }`;
  document.head.appendChild(style);
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.id = 'trimLine';
  const shape = (tag, color, width, dash) => {
    const el = document.createElementNS(NS, tag);
    el.setAttribute('stroke', color);
    el.setAttribute('stroke-width', width);
    if (dash) el.setAttribute('stroke-dasharray', dash);
    svg.appendChild(el);
    return el;
  };
  const halo = shape('polyline', 'rgba(0,0,0,0.65)', 5), line = shape('polyline', '#fff', 2, '7 5');
  document.body.appendChild(svg);
  const bar = document.createElement('div');
  bar.id = 'trimBar';
  bar.innerHTML = '<span>Recortado</span><button type="button" class="context-btn" id="trimOther">⇄ Quitar el otro lado</button><button type="button" class="context-btn" id="trimDone">Listo</button>';
  ctx.wrap.appendChild(bar);
  ['pointerdown', 'click'].forEach(t => bar.addEventListener(t, (e) => e.stopPropagation()));

  let stroke = null, last = null; // last: lo necesario para cambiar de lado
  const hideBar = () => { bar.style.display = 'none'; last = null; };

  function run(entry, source, opts) {
    entry.mesh.updateWorldMatrix(true, false);
    const result = trim(source, entry.mesh.matrixWorld, entry.mesh.getWorldScale(new THREE.Vector3()), opts);
    if (result.error) { ctx.toast(result.error, 'info'); return false; }
    return result.geometry;
  }

  function start(e, entry) {
    const blocked = ctx.blocked(entry);
    if (blocked) { ctx.toast(blocked, 'info'); return; }
    hideBar();
    const view = ctx.view(e.clientX, e.clientY);
    stroke = { pointer: e.pointerId, time: e.timeStamp, id: entry.id, view, points: [[e.clientX, e.clientY]] };
    ctx.lock(true);
    halo.setAttribute('points', '');
    line.setAttribute('points', '');
    svg.style.display = 'block';
  }

  function cancel() {
    stroke = null;
    svg.style.display = 'none';
    ctx.lock(false);
  }

  window.addEventListener('pointermove', (e) => {
    if (!stroke || e.pointerId !== stroke.pointer) return;
    const p = stroke.points[stroke.points.length - 1];
    if (Math.hypot(e.clientX - p[0], e.clientY - p[1]) < 4) return;
    stroke.points.push([e.clientX, e.clientY]);
    const text = stroke.points.join(' ');
    halo.setAttribute('points', text);
    line.setAttribute('points', text);
  });

  window.addEventListener('pointercancel', (e) => { if (stroke && e.pointerId === stroke.pointer) cancel(); });
  window.addEventListener('pointerup', (e) => {
    if (!stroke || e.pointerId !== stroke.pointer) return;
    const done = stroke;
    cancel();
    const entry = ctx.entry();
    const p = done.points;
    if (!entry || entry.id !== done.id || p.length < 3) return; // un toque no corta
    const cam = done.view.cam.clone();
    cam.updateMatrixWorld();
    const opts = { cam, rect: done.view.rect, stroke: p, mirror: ctx.mirror() };
    const before = entry.mesh.geometry.clone();
    const geometry = run(entry, before, opts);
    if (!geometry) return;
    ctx.apply(entry, geometry, false);
    last = { id: entry.id, before, opts, other: false, geometry };
    bar.style.display = 'flex';
  });

  bar.querySelector('#trimDone').addEventListener('click', hideBar);
  bar.querySelector('#trimOther').addEventListener('click', () => {
    const entry = ctx.entry();
    if (!last || !entry || entry.id !== last.id || entry.mesh.geometry !== last.geometry) { hideBar(); return; }
    const geometry = run(entry, last.before, { ...last.opts, other: !last.other });
    if (!geometry) return;
    ctx.apply(entry, geometry, true);
    last.other = !last.other;
    last.geometry = geometry;
  });

  return {
    start, cancel, hide: hideBar,
    get drawing() { return stroke; },
    // se esconde si ya no corresponde (se deshizo, se cambio de figura o de brocha)
    check(active) {
      if (!last) return;
      const entry = ctx.entry();
      if (!active || !entry || entry.id !== last.id || entry.mesh.geometry !== last.geometry) hideBar();
    }
  };
}
