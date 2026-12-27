import * as THREE from './three.module.js';

// Guías de centro, como las guías inteligentes de InDesign: al mover una pieza
// cerca del centro de otra se pega ahí y aparecen líneas magenta.

const AXES = ['x', 'y', 'z'];
const NEAR_MM = 150; // hasta qué distancia se mira la otra pieza

// boxA: caja de lo que se mueve. others: cajas de las demás piezas.
// free: ejes que se pueden corregir. reach: cuánto "jala" el centro, en mm.
export function findCenters(boxA, others, free, reach) {
  const cA = boxA.getCenter(new THREE.Vector3());
  const found = {};
  others.forEach(boxB => {
    const cB = boxB.getCenter(new THREE.Vector3());
    const gap = {};
    AXES.forEach(a => { gap[a] = Math.max(0, boxA.min[a] - boxB.max[a], boxB.min[a] - boxA.max[a]); });
    free.forEach(a => {
      const diff = cA[a] - cB[a];
      if (Math.abs(diff) > reach) return;
      if (AXES.some(o => o !== a && gap[o] > NEAR_MM)) return;
      // Gana la pieza que se está tocando; a igual distancia, el centro más cercano.
      const score = Math.round(gap.x + gap.y + gap.z) * 1000 + Math.abs(diff);
      if (!found[a] || score < found[a].score) found[a] = { diff, box: boxB, score };
    });
  });
  return found;
}

export function createGuideLines(scene) {
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mat = new THREE.MeshBasicMaterial({ color: 0xff2bd6, depthTest: false, transparent: true });
  const pool = [];
  let used = 0;
  const next = () => {
    let m = pool[used];
    if (!m) {
      m = new THREE.Mesh(geo, mat);
      m.renderOrder = 1002;
      m.raycast = () => {};
      scene.add(m);
      pool.push(m);
    }
    used++;
    m.visible = true;
    return m;
  };
  return {
    clear() { pool.forEach(m => { m.visible = false; }); used = 0; },
    // Línea de "from" a "to". px: mm por píxel.
    line(from, to, px) {
      const m = next(), t = px * 1.6, d = new THREE.Vector3().subVectors(to, from), len = d.length();
      m.position.addVectors(from, to).multiplyScalar(0.5);
      if (len > 1e-6) m.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), d.divideScalar(len));
      m.scale.set(len + t, t, t);
    },
    dot(at, px) {
      const m = next();
      m.position.copy(at);
      m.quaternion.identity();
      m.scale.setScalar(px * 7);
    }
  };
}

// Dibuja las líneas de los ejes alineados. boxA ya está en su lugar final.
// eye: posición de la cámara, para poner la línea larga del lado que se ve.
export function drawCenters(lines, boxA, found, px, eye) {
  lines.clear();
  const cA = boxA.getCenter(new THREE.Vector3());
  Object.keys(found).forEach(a => {
    const boxB = found[a].box;
    const cB = boxB.getCenter(new THREE.Vector3());
    const sA = boxA.getSize(new THREE.Vector3()), sB = boxB.getSize(new THREE.Vector3());
    // n: hacia dónde está una pieza de la otra; t: a lo largo de la cara.
    const apart = (o) => Math.abs(cA[o] - cB[o]) / Math.max(1, (sA[o] + sB[o]) / 2);
    const rest = AXES.filter(o => o !== a);
    const n = apart(rest[0]) >= apart(rest[1]) ? rest[0] : rest[1];
    const t = rest.find(o => o !== n);
    const face = cB[n] + (cA[n] >= cB[n] ? 1 : -1) * sB[n] / 2;
    const from = cB.clone(), to = cB.clone();
    from[n] = to[n] = face;
    from[t] = Math.min(boxA.min[t], boxB.min[t]) - 14 * px;
    to[t] = Math.max(boxA.max[t], boxB.max[t]) + 14 * px;
    lines.line(from, to, px);
    const center = cB.clone();
    center[n] = face;
    lines.dot(center, px);
    // Línea larga por los dos centros, de punta a punta de ambas piezas.
    const low = cB.clone();
    low[t] = eye[t] >= cB[t] ? Math.max(boxA.max[t], boxB.max[t]) : Math.min(boxA.min[t], boxB.min[t]);
    const high = low.clone();
    low[n] = Math.min(boxA.min[n], boxB.min[n]) - 14 * px;
    high[n] = Math.max(boxA.max[n], boxB.max[n]) + 14 * px;
    lines.line(low, high, px);
  });
}
