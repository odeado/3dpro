import * as THREE from './three.module.js';

// ENROSCAR: un perno (una pieza o un grupo) gira y avanza por su eje, una
// vuelta = un paso del hilo, hasta que la cabeza apoya en lo que tiene delante;
// espera y vuelve a salir. Lo usan el giro de Efectos (PartFX) y el de Animar.
// No mueve nada: devuelve la matriz del mundo que hay que ponerle encima.

const ROUND = ['thread', 'hardware', 'cylinder', 'cone', 'pipe', 'capsule', 'lathe'];
const SKIP = ['spline', 'decal', 'camera', 'light-point', 'light-spot', 'hair', 'null'];
const WAIT = 1; // segundos quieto en cada punta
const IN = 25.4;
const TPI = { 6: 10, 8: 9, 10: 7, 13: 6 }; // perno soberbio: diametro (mm) -> hilos por pulgada
const cache = new WeakMap();

const inside = (mesh, root) => { for (let m = mesh; m; m = m.parent) if (m === root) return true; return false; };
const shown = (mesh) => { for (let m = mesh; m; m = m.parent) if (!m.visible) return false; return true; };

// Un Tubo (o curva) en helice hecho a mano: da el eje, el paso y el sentido
function helix(e) {
  if (!['tube', 'spline'].includes(e.kind) || !(e.splinePoints?.length > 8)) return null;
  const m = e.mesh.matrixWorld;
  const box = new THREE.Box3().setFromPoints(e.splinePoints);
  const mid = box.getCenter(new THREE.Vector3());
  let best = null;
  for (let k = 0; k < 3; k++) {
    const i = (k + 1) % 3, j = (k + 2) % 3;
    let turned = 0, last = null;
    for (const p of e.splinePoints) {
      const a = Math.atan2(p.getComponent(j) - mid.getComponent(j), p.getComponent(i) - mid.getComponent(i));
      if (last !== null) turned += Math.atan2(Math.sin(a - last), Math.cos(a - last));
      last = a;
    }
    if (!best || Math.abs(turned) > Math.abs(best.turned)) best = { k, turned };
  }
  const turns = Math.abs(best.turned) / (Math.PI * 2);
  const rise = e.splinePoints[e.splinePoints.length - 1].getComponent(best.k) - e.splinePoints[0].getComponent(best.k);
  const height = box.max.getComponent(best.k) - box.min.getComponent(best.k);
  if (turns < 1.4 || Math.abs(rise) < height * 0.6 || height < 1e-3) return null; // circulo, espiral plana...
  const axis = new THREE.Vector3().setComponent(best.k, 1).transformDirection(m);
  const unit = new THREE.Vector3().setComponent(best.k, 1).applyMatrix3(new THREE.Matrix3().setFromMatrix4(m)).length();
  return {
    axis, turns,
    // el centro sale de la malla: la copia espejo de una Simetria no voltea los puntos
    origin: (e.mesh.geometry.computeBoundingBox(), e.mesh.geometry.boundingBox.getCenter(new THREE.Vector3()).applyMatrix4(m)),
    pitch: (Math.abs(rise) * unit) / turns,
    // derecha: da vueltas hacia el mismo lado al que sube (un espejo lo invierte)
    hand: Math.sign(best.turned) * Math.sign(rise) * (Math.sign(m.determinant()) || 1)
  };
}

// Esta del lado reflejado de una Simetria?
function mirrored(sceneObjects, entry) {
  let odd = false;
  for (let e = entry, n = 0; e && n < 50; e = sceneObjects.get(e.parentId), n++) if (e.isMirrorOf != null) odd = !odd;
  return odd;
}

function measure(sceneObjects, entry) {
  const mine = [], others = [];
  sceneObjects.forEach((e) => {
    const m = e.mesh;
    if (!m || !m.isMesh || !m.geometry?.attributes.position || SKIP.includes(e.kind)) return;
    if (inside(m, entry.mesh)) mine.push(e);
    else if (shown(m)) others.push(m);
  });
  if (!mine.length) return null;
  mine.forEach((e) => e.mesh.updateWorldMatrix(true, false));
  others.forEach((m) => m.updateWorldMatrix(true, false));

  const sizeOf = (e) => new THREE.Box3().setFromBufferAttribute(e.mesh.geometry.attributes.position)
    .applyMatrix4(e.mesh.matrixWorld).getSize(new THREE.Vector3()).length();
  const biggest = (list) => list.sort((a, b) => sizeOf(b) - sizeOf(a))[0];
  // La pieza que manda el eje: la que tiene hilo; si no, la redonda mas grande
  const coil = mine.map((e) => ({ e, h: helix(e) })).filter((c) => c.h).sort((a, b) => b.h.turns - a.h.turns)[0];
  const real = biggest(mine.filter((e) => e.kind === 'thread' || e.kind === 'hardware'));
  const main = real || coil?.e
    || biggest(mine.filter((e) => ROUND.includes(e.kind))) || biggest(mine.slice());
  const axis = new THREE.Vector3(0, 1, 0).applyQuaternion(main.mesh.getWorldQuaternion(new THREE.Quaternion())).normalize();
  main.mesh.geometry.computeBoundingBox();
  const origin = main.mesh.geometry.boundingBox.getCenter(new THREE.Vector3()).applyMatrix4(main.mesh.matrixWorld);
  const h = !real && coil?.h;
  if (h) { axis.copy(h.axis); origin.copy(h.origin); }
  else if (!ROUND.includes(main.kind)) {
    const size = new THREE.Box3().setFromObject(entry.mesh).getSize(new THREE.Vector3());
    axis.set(0, 0, 0).setComponent([0, 1, 2].sort((a, b) => size.getComponent(b) - size.getComponent(a))[0], 1);
  }

  // Cada punto como (cuanto a lo largo, cuanto lejos del eje)
  const points = [], v = new THREE.Vector3();
  mine.forEach((e) => {
    const pos = e.mesh.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(e.mesh.matrixWorld).sub(origin);
      const s = v.dot(axis);
      points.push([s, Math.sqrt(Math.max(0, v.lengthSq() - s * s))]);
    }
  });
  let lo = Infinity, hi = -Infinity;
  points.forEach(([s]) => { lo = Math.min(lo, s); hi = Math.max(hi, s); });
  const edge = (hi - lo) * 0.15;
  const widest = (from, to) => points.reduce((m, [s, r]) => (s >= from && s <= to ? Math.max(m, r) : m), 0);
  const low = widest(lo, lo + edge), high = widest(hi - edge, hi);

  const ray = new THREE.Raycaster();
  ray.layers.set(0);
  const side = new THREE.Vector3(Math.abs(axis.x) < 0.9 ? 1 : 0, Math.abs(axis.x) < 0.9 ? 0 : 1, 0).cross(axis).normalize();
  // Distancia desde 'at' (sobre el eje) hasta lo primero que haya por delante,
  // mirando en un anillo para no colarse por el agujero
  const ahead = (at, dir, radius) => {
    const to = axis.clone().multiplyScalar(dir);
    let best = Infinity;
    for (let i = 0; i < 16; i++) {
      const from = origin.clone().addScaledVector(axis, at - dir * 0.5)
        .addScaledVector(side.clone().applyAxisAngle(axis, (i / 16) * Math.PI * 2), radius);
      ray.set(from, to);
      for (const m of others) {
        const hit = ray.intersectObject(m, false)[0];
        if (hit) best = Math.min(best, hit.distance - 0.5);
      }
    }
    return best;
  };

  // dir = hacia la punta (lejos de la cabeza)
  let dir, headed = Math.max(low, high) > Math.min(low, high) * 1.25;
  if (main.kind === 'hardware') { dir = -1; headed = true; }
  else if (headed) dir = low > high ? 1 : -1;
  else dir = ahead(hi, 1, low * 0.7) <= ahead(lo, -1, low * 0.7) ? 1 : -1;
  const shaft = Math.max(0.5, dir > 0 ? high : low), head = Math.max(low, high);
  const tip = dir > 0 ? hi : lo;
  let under = dir > 0 ? lo : hi; // donde apoya la cabeza
  if (headed) points.forEach(([s, r]) => { if (r > shaft * 1.25 && s * dir > under * dir) under = s; });
  const length = Math.max(1, Math.abs(tip - under));
  const gap = headed ? ahead(under, dir, shaft + (head - shaft) * 0.6) : ahead(tip, dir, shaft * 0.7);

  const p = main.primParams || {};
  let pitch = main.kind === 'thread' ? p.pitch
    : main.kind === 'hardware' ? (p.type === 'perno' ? IN / (TPI[Math.round(p.d)] || 8) : p.d * 0.5) : 0;
  if (h) pitch = h.pitch;
  pitch = pitch || Math.min(8, Math.max(1, shaft * 0.24));

  return {
    axis: axis.clone().multiplyScalar(dir),
    point: origin,
    pitch,
    hand: h ? h.hand : main.kind === 'thread' && p.hand === 'izquierda' ? -1 : 1,
    // separado: avanza desde donde esta hasta apoyar; ya puesto: sale y vuelve
    gap: Number.isFinite(gap) && gap > 1 ? gap : 0,
    length
  };
}

// Medir cuesta (rayos contra la escena): se guarda un rato
function look(sceneObjects, entry) {
  entry.mesh.updateWorldMatrix(true, false);
  const at = entry.mesh.matrixWorld.elements.map((n) => n.toFixed(2)).join();
  let c = cache.get(entry);
  const now = performance.now();
  if (!c || c.at !== at || now - c.when > 700) {
    c = { at, when: now, m: measure(sceneObjects, entry) };
    cache.set(entry, c);
  }
  return c.m;
}

// t = segundos desde que empezo. opts: paso y reco en mm (0 = solos), rv = vueltas por segundo
export function screwMatrix(sceneObjects, entry, t, opts = {}, source = null) {
  const s = look(sceneObjects, entry);
  if (!s) return null;
  const like = source && source !== entry ? look(sceneObjects, source) : null;
  // un espejo tiene el hilo al reves
  const hand = like ? like.hand * (mirrored(sceneObjects, entry) !== mirrored(sceneObjects, source) ? -1 : 1) : s.hand;
  if (like) s.pitch = like.pitch;
  const pitch = opts.paso > 0 ? opts.paso : s.pitch;
  const travel = opts.reco > 0 ? opts.reco : s.gap || s.length;
  const from = s.gap ? 0 : -travel;
  const go = travel / pitch / Math.max(0.1, opts.rv || 1.5); // segundos que tarda
  const u = t % (2 * (go + WAIT));
  const f = u < go ? u / go : u < go + WAIT ? 1 : u < 2 * go + WAIT ? 1 - (u - go - WAIT) / go : 0;
  const d = from + travel * f;
  // hilo derecho: al girar en el sentido del avance, entra
  const q = new THREE.Quaternion().setFromAxisAngle(s.axis, (hand * Math.PI * 2 * d) / pitch);
  const p = s.point;
  return new THREE.Matrix4().makeTranslation(p.x + s.axis.x * d, p.y + s.axis.y * d, p.z + s.axis.z * d)
    .multiply(new THREE.Matrix4().makeRotationFromQuaternion(q))
    .multiply(new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z));
}
