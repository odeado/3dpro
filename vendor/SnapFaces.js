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
