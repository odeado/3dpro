import * as THREE from './three.module.js';

// Caras derechas (mirando a X, Y o Z) de la geometría real de una pieza. La
// caja que la envuelve no sirve para el imán cuando la madera está por dentro:
// el fondo de un cajón ahuecado, el corte de un Booleano, un escalón.

const AXES = ['x', 'y', 'z'];
const MAX_TRIANGLES = 60000; // mallas enormes (importadas, esculpidas): solo la caja
const cache = new WeakMap();
const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();

function read(mesh) {
  const geo = mesh.geometry, pos = geo.attributes.position, idx = geo.index;
  const count = (idx ? idx.count : pos.count) / 3;
  const planes = new Map();
  if (count > MAX_TRIANGLES) return [];
  for (let t = 0; t < count; t++) {
    const i = t * 3;
    a.fromBufferAttribute(pos, idx ? idx.getX(i) : i).applyMatrix4(mesh.matrixWorld);
    b.fromBufferAttribute(pos, idx ? idx.getX(i + 1) : i + 1).applyMatrix4(mesh.matrixWorld);
    c.fromBufferAttribute(pos, idx ? idx.getX(i + 2) : i + 2).applyMatrix4(mesh.matrixWorld);
    n.subVectors(c, b).cross(n.clone().subVectors(a, b));
    if (n.lengthSq() < 1e-6) continue;
    n.normalize();
    if (mesh.matrixWorld.determinant() < 0) n.negate(); // copia en espejo
    const axis = AXES.find((k) => Math.abs(n[k]) > 0.999);
    if (!axis) continue;
    const sign = Math.sign(n[axis]);
    const key = axis + sign + ':' + Math.round(a[axis] * 2);
    let p = planes.get(key);
    if (!p) planes.set(key, p = { axis, sign, at: a[axis], box: new THREE.Box3() });
    p.box.expandByPoint(a).expandByPoint(b).expandByPoint(c);
  }
  return Array.from(planes.values());
}

// [{ axis, sign (hacia dónde mira), at (mm en ese eje), box (lo que abarca) }]
export function faces(mesh) {
  const geo = mesh.geometry;
  if (!geo || !geo.attributes.position) return [];
  mesh.updateWorldMatrix(true, false);
  const stamp = geo.attributes.position.version + ':' + mesh.matrixWorld.elements.map((v) => Math.round(v * 1000)).join(',');
  let byMesh = cache.get(geo);
  if (!byMesh) cache.set(geo, byMesh = new WeakMap());
  let hit = byMesh.get(mesh);
  if (!hit || hit.stamp !== stamp) byMesh.set(mesh, hit = { stamp, list: read(mesh) });
  return hit.list;
}

// ¿Las dos cajas quedan una frente a otra mirando por "axis"? m: holgura en mm.
export function inFront(box, other, axis, m) {
  return AXES.every((o) => o === axis || (box.min[o] < other.max[o] + m && box.max[o] > other.min[o] - m));
}

// Caras planas inclinadas (piezas giradas, chaflanes). No cuenta las tiras de
// una curva (cilindros, esquinas redondeadas): son caras con otra casi igual al
// lado, y el imán iría girando la pieza de tira en tira.
const tiltedCache = new WeakMap();

function readTilted(mesh) {
  const geo = mesh.geometry, pos = geo.attributes.position, idx = geo.index;
  const count = (idx ? idx.count : pos.count) / 3;
  if (count > MAX_TRIANGLES) return [];
  const flip = mesh.matrixWorld.determinant() < 0;
  const planes = new Map();
  for (let t = 0; t < count; t++) {
    const i = t * 3;
    const p = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(pos, idx ? idx.getX(i + k) : i + k).applyMatrix4(mesh.matrixWorld));
    n.subVectors(p[2], p[1]).cross(c.subVectors(p[0], p[1]));
    if (n.lengthSq() < 1e-6) continue;
    n.normalize();
    if (flip) n.negate();
    const d = n.dot(p[0]);
    const key = [n.x, n.y, n.z].map((v) => Math.round(v * 200)).join(',') + ':' + Math.round(d * 2);
    let f = planes.get(key);
    if (!f) planes.set(key, f = { normal: n.clone(), d, points: [], box: new THREE.Box3() });
    f.points.push(...p);
    p.forEach((v) => f.box.expandByPoint(v));
  }
  const all = Array.from(planes.values());
  const near = Math.cos(THREE.MathUtils.degToRad(20)), same = Math.cos(THREE.MathUtils.degToRad(1));
  return all.filter((f) => {
    if (AXES.some((k) => Math.abs(f.normal[k]) > 0.999)) return false;
    const grown = f.box.clone().expandByScalar(0.5);
    if (all.some((o) => o !== f && o.normal.dot(f.normal) > near && o.normal.dot(f.normal) < same && o.box.intersectsBox(grown))) return false;
    // Rectángulo que ocupa, en sus dos direcciones
    const t1 = new THREE.Vector3(0, 1, 0).cross(f.normal);
    if (t1.lengthSq() < 1e-4) t1.set(1, 0, 0);
    t1.normalize();
    const t2 = new THREE.Vector3().crossVectors(f.normal, t1);
    f.t1 = t1; f.t2 = t2;
    f.u = span(f.points, t1); f.v = span(f.points, t2);
    delete f.points;
    return f.u[1] - f.u[0] > 8 && f.v[1] - f.v[0] > 8;
  });
}

function span(points, dir) {
  let lo = Infinity, hi = -Infinity;
  points.forEach((p) => { const s = p.dot(dir); if (s < lo) lo = s; if (s > hi) hi = s; });
  return [lo, hi];
}

// [{ normal, d (normal·punto), t1, t2, u, v }]
export function tiltedFaces(mesh) {
  const geo = mesh.geometry;
  if (!geo || !geo.attributes.position) return [];
  mesh.updateWorldMatrix(true, false);
  const stamp = geo.attributes.position.version + ':' + mesh.matrixWorld.elements.map((v) => Math.round(v * 1000)).join(',');
  let hit = tiltedCache.get(mesh);
  if (!hit || hit.stamp !== stamp || hit.geo !== geo) tiltedCache.set(mesh, hit = { stamp, geo, list: readTilted(mesh) });
  return hit.list;
}

// ¿Esos puntos caen (al menos en parte) sobre el rectángulo de la cara?
export function overFace(points, face) {
  const u = span(points, face.t1), v = span(points, face.t2);
  return u[0] < face.u[1] - 0.5 && u[1] > face.u[0] + 0.5 && v[0] < face.v[1] - 0.5 && v[1] > face.v[0] + 0.5;
}
