// Curvas tipo pluma (InDesign): cada punto tiene dos tiradores, i (entra) y
// o (sale), guardados como distancia desde el punto. Tirador en cero = recto.
import * as THREE from './three.module.js';

const ZERO = 0.001;
export const zeroHandle = () => ({ i: new THREE.Vector3(), o: new THREE.Vector3() });
export const cloneHandles = h => h.map(x => ({ i: x.i.clone(), o: x.o.clone() }));
export const packHandles = h => h.map(x => [x.i.x, x.i.y, x.i.z, x.o.x, x.o.y, x.o.z]);
export const unpackHandles = a => a.map(v => ({ i: new THREE.Vector3(v[0], v[1], v[2]), o: new THREE.Vector3(v[3], v[4], v[5]) }));

// Tiradores que dibujan EXACTAMENTE la misma forma que tenian las curvas
// guardadas antes (Catmull-Rom centripeto, con "punto duro" = tramo recto).
export function deriveHandles(points, closed, sharp, kind) {
  const n = points.length;
  const out = points.map(zeroHandle);
  if (n < 2 || kind === 'lathe') return out; // el torno unia los puntos con rectas
  const tube = kind === 'tube';
  if (tube) closed = false;
  if (kind === 'extrude') closed = true;
  const at = i => {
    if (closed) return points[((i % n) + n) % n];
    if (i >= 0 && i < n) return points[i];
    if (!tube) return points[i < 0 ? 0 : n - 1];
    return i < 0 ? points[0].clone().multiplyScalar(2).sub(points[1])
      : points[n - 1].clone().multiplyScalar(2).sub(points[n - 2]);
  };
  const isSharp = i => !tube && !!(sharp && sharp[((i % n) + n) % n]);
  for (let s = 0; s < (closed ? n : n - 1); s++) {
    if (isSharp(s) || isSharp(s + 1)) continue;
    const p0 = at(s - 1), p1 = at(s), p2 = at(s + 1), p3 = at(s + 2);
    let d0 = Math.pow(p0.distanceToSquared(p1), 0.25);
    let d1 = Math.pow(p1.distanceToSquared(p2), 0.25);
    let d2 = Math.pow(p2.distanceToSquared(p3), 0.25);
    if (d1 < 1e-4) d1 = 1;
    if (d0 < 1e-4) d0 = d1;
    if (d2 < 1e-4) d2 = d1;
    for (const k of ['x', 'y', 'z']) {
      const m1 = ((p1[k] - p0[k]) / d0 - (p2[k] - p0[k]) / (d0 + d1) + (p2[k] - p1[k]) / d1) * d1;
      const m2 = ((p2[k] - p1[k]) / d1 - (p3[k] - p1[k]) / (d1 + d2) + (p3[k] - p2[k]) / d2) * d1;
      out[s].o[k] = m1 / 3;
      out[(s + 1) % n].i[k] = -m2 / 3;
    }
  }
  return out;
}

export function segments(points, handles, closed) {
  const n = points.length, list = [];
  if (n < 2) return list;
  for (let s = 0; s < (closed ? n : n - 1); s++) {
    const a = s, b = (s + 1) % n;
    const p0 = points[a], p3 = points[b];
    list.push({
      a, b, p0, p3,
      c1: p0.clone().add(handles[a].o), c2: p3.clone().add(handles[b].i),
      straight: handles[a].o.length() < ZERO && handles[b].i.length() < ZERO
    });
  }
  return list;
}

export function pointAt(seg, t) {
  if (seg.straight) return seg.p0.clone().lerp(seg.p3, t);
  const u = 1 - t;
  return seg.p0.clone().multiplyScalar(u * u * u)
    .addScaledVector(seg.c1, 3 * u * u * t)
    .addScaledVector(seg.c2, 3 * u * t * t)
    .addScaledVector(seg.p3, t * t * t);
}

// Lista de puntos sobre la curva; si es cerrada, el ultimo repite el primero
export function sample(points, handles, closed, perSeg = 24) {
  if (points.length < 2) return points.map(p => p.clone());
  const out = [points[0].clone()];
  segments(points, handles, closed).forEach(seg => {
    const n = seg.straight ? 1 : perSeg;
    for (let k = 1; k <= n; k++) out.push(pointAt(seg, k / n));
  });
  return out;
}

export function curvePath(points, handles, closed) {
  const path = new THREE.CurvePath();
  segments(points, handles, closed).forEach(s => {
    if (s.straight && s.p0.distanceTo(s.p3) < ZERO) return;
    path.add(s.straight ? new THREE.LineCurve3(s.p0.clone(), s.p3.clone())
      : new THREE.CubicBezierCurve3(s.p0.clone(), s.c1, s.c2, s.p3.clone()));
  });
  return path;
}

// Agrega un punto en medio de un tramo sin cambiar la forma (de Casteljau)
export function insertPoint(points, handles, closed, s, t) {
  const seg = segments(points, handles, closed)[s];
  const h = zeroHandle();
  let p;
  if (seg.straight) p = pointAt(seg, t);
  else {
    const l = (a, b) => a.clone().lerp(b, t);
    const q0 = l(seg.p0, seg.c1), q1 = l(seg.c1, seg.c2), q2 = l(seg.c2, seg.p3);
    const r0 = l(q0, q1), r1 = l(q1, q2);
    p = l(r0, r1);
    handles[seg.a].o.copy(q0).sub(seg.p0);
    handles[seg.b].i.copy(q2).sub(seg.p3);
    h.i.copy(r0).sub(p);
    h.o.copy(r1).sub(p);
  }
  points.splice(s + 1, 0, p);
  handles.splice(s + 1, 0, h);
  return s + 1;
}

export function isSmooth(h) {
  const a = h.i.length(), b = h.o.length();
  return a > ZERO && b > ZERO && h.i.dot(h.o) / (a * b) < -0.995;
}

const neighbors = (n, k, closed) => ({
  prev: k > 0 ? k - 1 : (closed ? n - 1 : null),
  next: k < n - 1 ? k + 1 : (closed ? 0 : null)
});

// Recto: los dos tramos que tocan el punto quedan como lineas
export function makeCorner(points, handles, closed, k) {
  const { prev, next } = neighbors(points.length, k, closed);
  handles[k].i.set(0, 0, 0);
  handles[k].o.set(0, 0, 0);
  if (prev != null) handles[prev].o.set(0, 0, 0);
  if (next != null) handles[next].i.set(0, 0, 0);
}

export function makeSmooth(points, handles, closed, k) {
  const { prev, next } = neighbors(points.length, k, closed);
  const p = points[k];
  const a = prev != null ? points[prev] : p, b = next != null ? points[next] : p;
  const dir = b.clone().sub(a).normalize();
  if (dir.lengthSq() < ZERO) return;
  handles[k].i.copy(dir).multiplyScalar(-p.distanceTo(a) / 3);
  handles[k].o.copy(dir).multiplyScalar(p.distanceTo(b) / 3);
}
