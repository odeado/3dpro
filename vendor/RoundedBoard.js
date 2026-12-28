/**
 * RoundedBoard.js — Tabla (cubo) con las esquinas redondeadas que se elijan.
 *
 * Las esquinas son las 4 de una cara; `axis` es el eje que atraviesa esa cara
 * (normalmente el espesor). La geometria queda en el espacio local del cubo de
 * 66 (igual que la caja normal), asi el tamaño lo sigue dando la escala y el
 * despiece mide exactamente lo mismo que antes de redondear.
 */
import * as THREE from './three.module.js';
import { buildBevelSolid, faceOutline } from './Bevel.js';
import { mirrorMiter } from './Miter.js';

const HALF = 33;
const ARC_STEPS = 16;

// u, v = ejes de la cara; w = eje que la atraviesa (terna derecha)
export const FACE_AXES = { x: [1, 2, 0], y: [2, 0, 1], z: [0, 1, 2] };

// Orden de las esquinas en (u, v)
export const CORNER_SIGNS = [[-1, -1], [1, -1], [1, 1], [-1, 1]];

/** Radios en mm que de verdad caben en una cara de 2*hu x 2*hv. */
export function fitRadii(radii, hu, hv) {
  const max = Math.min(2 * hu, 2 * hv);
  const r = [0, 1, 2, 3].map(i => Math.max(0, Math.min(max, Number(radii && radii[i]) || 0)));
  // Dos esquinas vecinas no pueden sumar mas que el lado que comparten
  const sides = [[0, 1, 2 * hu], [1, 2, 2 * hv], [2, 3, 2 * hu], [3, 0, 2 * hv]];
  let k = 1;
  sides.forEach(([a, b, len]) => { if (r[a] + r[b] > len) k = Math.min(k, len / (r[a] + r[b])); });
  return r.map(v => v * k);
}

// La veta se apoya igual que en la caja sin redondear (mismas UV que BoxGeometry)
function boxUV([x, y, z], [nx, ny, nz]) {
  const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
  const t = (v) => v / (2 * HALF) + 0.5;
  if (ax >= ay && ax >= az) return [t(nx > 0 ? -z : z), t(y)];
  if (ay >= az) return [t(x), t(ny > 0 ? -z : z)];
  return [t(nz > 0 ? x : -x), t(y)];
}

export const UNIT_BOX = [-HALF, -HALF, -HALF, HALF, HALF, HALF];

/**
 * [minX, minY, minZ, maxX, maxY, maxZ] si la malla sigue siendo una caja de
 * caras planas (aunque tenga las caras cortadas, como el cubo para mono).
 * null si ya tiene otra forma.
 */
export function boxOf(geo) {
  const pos = geo && geo.attributes.position;
  if (!pos || pos.count < 8) return null;
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < pos.count; i++) {
    for (let k = 0; k < 3; k++) {
      const v = pos.getComponent(i, k);
      if (v < min[k]) min[k] = v;
      if (v > max[k]) max[k] = v;
    }
  }
  const size = [0, 1, 2].map(k => max[k] - min[k]);
  if (size.some(v => !(v > 1e-6))) return null;
  const eps = Math.max(...size) * 1e-4;
  for (let i = 0; i < pos.count; i++) {
    const onFace = [0, 1, 2].some(k => {
      const v = pos.getComponent(i, k);
      return v - min[k] < eps || max[k] - v < eps;
    });
    if (!onFace) return null;
  }
  // La superficie tiene que ser la de la caja: ni huecos ni caras de mas
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const count = geo.index ? geo.index.count : pos.count;
  let area = 0;
  for (let i = 0; i < count; i += 3) {
    const n = (j) => (geo.index ? geo.index.getX(i + j) : i + j);
    a.fromBufferAttribute(pos, n(0));
    b.fromBufferAttribute(pos, n(1)).sub(a);
    c.fromBufferAttribute(pos, n(2)).sub(a);
    area += b.cross(c).length() / 2;
  }
  const full = 2 * (size[0] * size[1] + size[1] * size[2] + size[2] * size[0]);
  return Math.abs(area - full) < full * 0.005 ? [...min, ...max] : null;
}

// Tabla con bisel en los bordes (mas las esquinas elegidas, si las hay)
function buildBeveledBoard(scale, axis, radii, box, bevel) {
  const [iu, iv, iw] = FACE_AXES[axis] || FACE_AXES.z;
  const s = [scale.x, scale.y, scale.z].map(v => Math.max(1e-6, Math.abs(v)));
  const half = [0, 1, 2].map(k => (box[k + 3] - box[k]) / 2 * s[k]);
  const hu = half[iu], hv = half[iv], hw = half[iw];
  const size = Math.min(bevel.size, hu * 0.98, hv * 0.98, hw * 0.98);
  const shaped = { ...bevel, size };
  const geo = buildBevelSolid([{ outer: faceOutline(hu, hv, fitRadii(radii, hu, hv), shaped) }], 2 * hw, shaped);
  const pos = geo.attributes.position, nor = geo.attributes.normal, uv = geo.attributes.uv;
  const mid = [0, 1, 2].map(k => (box[k] + box[k + 3]) / 2);
  for (let i = 0; i < pos.count; i++) {
    const p = [0, 0, 0], n = [0, 0, 0];
    p[iu] = pos.getX(i) / s[iu]; p[iv] = pos.getY(i) / s[iv]; p[iw] = (pos.getZ(i) - hw) / s[iw];
    n[iu] = nor.getX(i) * s[iu]; n[iv] = nor.getY(i) * s[iv]; n[iw] = nor.getZ(i) * s[iw];
    const len = Math.hypot(...n) || 1;
    pos.setXYZ(i, p[0] + mid[0], p[1] + mid[1], p[2] + mid[2]);
    nor.setXYZ(i, n[0] / len, n[1] / len, n[2] / len);
  }
  // La veta: cada triangulo usa la cara de la caja hacia la que mira mas
  for (let i = 0; i < pos.count; i += 3) {
    const n = [0, 1, 2].map(k => nor.getComponent(i, k) + nor.getComponent(i + 1, k) + nor.getComponent(i + 2, k));
    for (let j = i; j < i + 3; j++) uv.setXY(j, ...boxUV([0, 1, 2].map(k => pos.getComponent(j, k) - mid[k]), n));
  }
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

export function buildRoundedBoardGeometry(scale, axis, radii, box = UNIT_BOX, bevel = null) {
  if (bevel && bevel.size > 0) return buildBeveledBoard(scale, axis, radii, box, bevel);
  const [iu, iv, iw] = FACE_AXES[axis] || FACE_AXES.z;
  const s = [scale.x, scale.y, scale.z].map(v => Math.max(1e-6, Math.abs(v)));
  const half = [0, 1, 2].map(k => (box[k + 3] - box[k]) / 2);
  const hu = half[iu] * s[iu], hv = half[iv] * s[iv], hw = half[iw] * s[iw];
  const r = fitRadii(radii, hu, hv);

  // Contorno en mm, en sentido antihorario, con la normal de cada punto
  const outline = [];
  CORNER_SIGNS.forEach(([su, sv], i) => {
    const start = Math.PI + i * Math.PI / 2;
    const steps = r[i] > 0.01 ? ARC_STEPS : 1;
    for (let k = 0; k <= steps; k++) {
      const a = start + (Math.PI / 2) * (k / steps);
      const rad = r[i] > 0.01 ? r[i] : 0;
      outline.push({
        u: su * (hu - rad) + Math.cos(a) * rad,
        v: sv * (hv - rad) + Math.sin(a) * rad,
        nu: Math.cos(a), nv: Math.sin(a)
      });
    }
  });
  const n = outline.length;

  const pos = [], nor = [], uv = [], index = [];
  const push = (u, v, w, nu, nv, nw) => {
    const p = [0, 0, 0], q = [0, 0, 0];
    p[iu] = u / s[iu]; p[iv] = v / s[iv]; p[iw] = w / s[iw];
    // normal en local: se multiplica por la escala para que al dibujar quede bien
    q[iu] = nu * s[iu]; q[iv] = nv * s[iv]; q[iw] = nw * s[iw];
    const len = Math.hypot(q[0], q[1], q[2]) || 1;
    pos.push(p[0], p[1], p[2]);
    nor.push(q[0] / len, q[1] / len, q[2] / len);
    uv.push(...boxUV(p, q));
    return pos.length / 3 - 1;
  };

  // Las dos caras (el contorno es convexo: abanico desde el centro)
  [1, -1].forEach(side => {
    const center = push(0, 0, side * hw, 0, 0, side);
    const ring = outline.map(p => push(p.u, p.v, side * hw, 0, 0, side));
    for (let i = 0; i < n; i++) {
      const a = ring[i], b = ring[(i + 1) % n];
      if (side > 0) index.push(center, a, b); else index.push(center, b, a);
    }
  });

  // El canto
  for (let i = 0; i < n; i++) {
    const a = outline[i], b = outline[(i + 1) % n];
    if (Math.hypot(b.u - a.u, b.v - a.v) < 1e-6) continue;
    const straight = Math.abs(a.nu - b.nu) < 1e-6 && Math.abs(a.nv - b.nv) < 1e-6;
    // En una esquina en punta las dos normales son perpendiculares: el tramo
    // entre esquinas es plano y usa la normal que comparten sus extremos.
    const a0 = push(a.u, a.v, -hw, a.nu, a.nv, 0);
    const b0 = push(b.u, b.v, -hw, straight ? a.nu : b.nu, straight ? a.nv : b.nv, 0);
    const b1 = push(b.u, b.v, hw, straight ? a.nu : b.nu, straight ? a.nv : b.nv, 0);
    const a1 = push(a.u, a.v, hw, a.nu, a.nv, 0);
    index.push(a0, b0, b1, a0, b1, a1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  geo.translate((box[0] + box[3]) / 2, (box[1] + box[4]) / 2, (box[2] + box[5]) / 2);
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

// La caja original guardada (para volver a "Ninguna") tambien se espeja
function mirrorFlat(flat, ax) {
  if (!flat) return null;
  const flip = (arr) => arr && arr.map((v, i) => (i % 3 === ax ? -v : v));
  // Espejar invierte el sentido de los triangulos: se dan vuelta
  const swap = (arr, size) => {
    const out = arr.slice();
    for (let t = 0; t + 3 * size <= out.length; t += 3 * size) {
      for (let k = 0; k < size; k++) [out[t + size + k], out[t + 2 * size + k]] = [out[t + 2 * size + k], out[t + size + k]];
    }
    return out;
  };
  const position = flip(flat.position), normal = flip(flat.normal);
  if (flat.index) return { ...flat, position, normal, index: swap(flat.index, 1) };
  return { position: swap(position, 3), normal: normal && swap(normal, 3), uv: flat.uv && swap(flat.uv, 2), index: null };
}

/** Al espejar la pieza sobre el eje local `ax`, las esquinas cambian de lado. */
export function mirrorCorners(corners, ax) {
  const [iu, iv] = FACE_AXES[corners.axis] || FACE_AXES.z;
  const r = corners.r;
  const box = (corners.box || UNIT_BOX).slice();
  [box[ax], box[ax + 3]] = [-box[ax + 3], -box[ax]];
  let next = r.slice();
  if (ax === iu) next = [r[1], r[0], r[3], r[2]];
  else if (ax === iv) next = [r[3], r[2], r[1], r[0]];
  return { axis: corners.axis, r: next, box, flat: mirrorFlat(corners.flat, ax), miter: mirrorMiter(corners.miter, ax), bevel: corners.bevel || null };
}
