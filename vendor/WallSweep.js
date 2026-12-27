// Muro / Marco: un perfil rectangular (ancho x alto) que sigue una curva.
// "Ancho" va en el plano del dibujo y "alto" sale de ese plano. Las esquinas
// rectas quedan cerradas en inglete. Sobre el piso el muro se para encima de
// la linea; dibujado de frente o de lado queda centrado en ella.
import * as THREE from './three.module.js';
import * as SplinePath from './SplinePath.js';

const AXES = ['x', 'y', 'z'];
const MAX_MITER = 5; // para que una punta muy cerrada no salga disparada

// Eje que sale del plano del dibujo
export function planeAxis(points) {
  const range = a => {
    const v = points.map(p => p[a]);
    return Math.max(...v) - Math.min(...v);
  };
  const [x, y, z] = AXES.map(range);
  if (y <= Math.max(1, Math.min(x, z) + 0.5)) return 'y'; // en el piso, o curva en 3D baja
  if (Math.min(x, z) > 1) return 'y'; // curva en 3D (helice): sube parada
  return z <= x ? 'z' : 'x';
}

// Desde donde hasta donde llega el alto, medido desde la linea
export const wallRange = (axis, height) => axis === 'y' ? [0, height] : [-height / 2, height / 2];

function layout(points, handles, closed, width, align) {
  const pts = SplinePath.sample(points, handles, closed, 24)
    .filter((p, i, all) => !i || p.distanceTo(all[i - 1]) > 0.01);
  if (closed && pts.length > 2 && pts[0].distanceTo(pts[pts.length - 1]) < 0.01) pts.pop();
  const axis = planeAxis(pts);
  const n = new THREE.Vector3();
  n[axis] = 1;
  const count = pts.length;
  const isClosed = closed && count > 2;
  const sides = [];
  for (let s = 0; s < (isClosed ? count : count - 1); s++) {
    const d = pts[(s + 1) % count].clone().sub(pts[s]);
    const side = n.clone().cross(d);
    sides.push(side.lengthSq() > 1e-8 ? side.normalize() : null);
  }
  // Un tramo que va derecho hacia arriba usa el lado del tramo vecino
  let last = sides.find(Boolean);
  if (!last) return null;
  for (let s = 0; s < sides.length; s++) {
    if (sides[s]) last = sides[s];
    else sides[s] = last;
  }
  const miter = pts.map((p, i) => {
    const a = isClosed || i > 0 ? sides[(i - 1 + sides.length) % sides.length] : sides[0];
    const b = isClosed || i < count - 1 ? sides[i % sides.length] : sides[sides.length - 1];
    const sum = a.clone().add(b);
    const k = 1 + a.dot(b);
    if (k < 1e-4) return b.clone();
    sum.divideScalar(k);
    return sum.length() > MAX_MITER ? sum.setLength(MAX_MITER) : sum;
  });
  // "Adentro" / "afuera" segun para que lado gira la figura
  let area = 0;
  for (let i = 0; i < count; i++) area += pts[i].clone().cross(pts[(i + 1) % count]).dot(n);
  const inward = area >= 0 ? 1 : -1;
  let o0 = -width / 2, o1 = width / 2;
  if (align === 'in') { o0 = inward > 0 ? 0 : -width; o1 = o0 + width; }
  else if (align === 'out') { o0 = inward > 0 ? -width : 0; o1 = o0 + width; }
  return { pts, axis, n, miter, o0, o1, closed: isClosed };
}

export function buildWallGeometry(points, handles, closed, width, height, align) {
  const L = layout(points, handles, closed, width, align);
  const geo = new THREE.BufferGeometry();
  if (!L) return geo;
  const { pts, axis, n, miter, o0, o1 } = L;
  const [h0, h1] = wallRange(axis, height);
  const corner = (i, o, h) => pts[i].clone().addScaledVector(miter[i], o).addScaledVector(n, h);
  // A, B abajo y C, D arriba del corte en el punto i
  const cut = pts.map((p, i) => ({ A: corner(i, o0, h0), B: corner(i, o1, h0), C: corner(i, o1, h1), D: corner(i, o0, h1) }));
  const pos = [], uv = [];
  const quad = (v, t) => [0, 1, 2, 0, 2, 3].forEach(k => {
    pos.push(v[k].x, v[k].y, v[k].z);
    uv.push(t[k][0] / 100, t[k][1] / 100);
  });
  const w = o1 - o0, h = h1 - h0;
  let run = 0;
  for (let s = 0; s < (L.closed ? pts.length : pts.length - 1); s++) {
    const i = s, j = (s + 1) % pts.length;
    const a = cut[i], b = cut[j];
    const u0 = run, u1 = run += pts[i].distanceTo(pts[j]);
    const strip = size => [[u0, 0], [u1, 0], [u1, size], [u0, size]];
    quad([a.D, b.D, b.C, a.C], strip(w)); // arriba
    quad([a.B, b.B, b.A, a.A], strip(w)); // abajo
    quad([a.B, a.C, b.C, b.B], [[u0, 0], [u0, h], [u1, h], [u1, 0]]);
    quad([a.A, b.A, b.D, a.D], strip(h));
  }
  if (!L.closed) {
    const cap = [[0, 0], [0, h], [w, h], [w, 0]];
    const first = cut[0], end = cut[cut.length - 1];
    quad([first.A, first.D, first.C, first.B], cap);
    quad([end.A, end.B, end.C, end.D], [[0, 0], [w, 0], [w, h], [0, h]]);
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

// Largo de corte de cada lado recto (la punta larga del inglete), para el despiece
export function wallPieces(points, handles, closed, width, height, align) {
  const L = layout(points, handles, closed, width, align);
  if (!L) return [];
  const segs = SplinePath.segments(points, handles, closed);
  const near = p => L.pts.reduce((best, q, i) => q.distanceTo(p) < L.pts[best].distanceTo(p) ? i : best, 0);
  return segs.filter(s => s.straight && s.p0.distanceTo(s.p3) > 0.5).map(s => {
    const i = near(s.p0), j = near(s.p3);
    return Math.max(...[L.o0, L.o1].map(o =>
      L.pts[i].clone().addScaledVector(L.miter[i], o).distanceTo(L.pts[j].clone().addScaledVector(L.miter[j], o))));
  });
}
