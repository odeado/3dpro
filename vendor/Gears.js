import * as THREE from './three.module.js';

// ENGRANAJES. El motor es el giro de Animar: todo engranaje que toque a la
// pieza que gira lo hace al reves y segun sus dientes, y lo que comparte eje
// (un aspa apoyada al centro, un cilindro) gira igual. Los dientes se miden de
// la figura misma: sirve con cualquier engranaje. Aqui no se mueve nada.

const TAU = Math.PI * 2;
const BINS = 360;
const SKIP = ['spline', 'decal', 'camera', 'light-point', 'light-spot', 'hair', 'null'];
const ROUND = ['cylinder', 'cone', 'pipe', 'capsule', 'thread', 'hardware', 'torus', 'lathe'];
const V = () => new THREE.Vector3();
const shown = (m) => { for (; m; m = m.parent) if (!m.visible) return false; return true; };
const cache = new WeakMap();

// Contorno de la figura visto a lo largo del eje local k: radio maximo por grado
function profile(geo, k) {
  const pos = geo.attributes.position, index = geo.index;
  if (!geo.boundingBox) geo.computeBoundingBox();
  const mid = geo.boundingBox.getCenter(V());
  const i = (k + 1) % 3, j = (k + 2) % 3;
  let cx = mid.getComponent(i), cy = mid.getComponent(j);
  const count = index ? index.count : pos.count;
  const at = (n) => (index ? index.getX(n) : n);
  const get = [(v) => pos.getX(v), (v) => pos.getY(v), (v) => pos.getZ(v)];
  const r = new Float32Array(BINS);
  const skip = Math.max(1, Math.floor(count / 30000)) * 3;
  for (let pass = 0; pass < 4; pass++) {
    r.fill(0);
    for (let t = 0; t + 2 < count; t += skip) {
      for (let s = 0; s < 3; s++) {
        const a = at(t + s), b = at(t + (s + 1) % 3);
        const ax = get[i](a) - cx, ay = get[j](a) - cy, bx = get[i](b) - cx, by = get[j](b) - cy;
        const turn = Math.abs(Math.atan2(ax * by - ay * bx, ax * bx + ay * by));
        const steps = Math.min(90, Math.max(1, Math.ceil(turn / TAU * BINS * 1.5)));
        for (let q = 0; q <= steps; q++) {
          const x = ax + (bx - ax) * q / steps, y = ay + (by - ay) * q / steps;
          const bin = Math.floor((Math.atan2(y, x) / TAU + 1) * BINS) % BINS;
          const d = Math.hypot(x, y);
          if (d > r[bin]) r[bin] = d;
        }
      }
    }
    // el centro de verdad (con dientes impares la caja queda corrida)
    let dx = 0, dy = 0;
    for (let b = 0; b < BINS; b++) { const a = (b + 0.5) / BINS * TAU; dx += r[b] * Math.cos(a); dy += r[b] * Math.sin(a); }
    if (pass < 3) { cx += dx / BINS; cy += dy / BINS; }
  }
  const center = mid.clone().setComponent(i, cx).setComponent(j, cy);
  const sorted = Array.from(r).sort((a, b) => a - b);
  const lo = sorted[Math.floor(BINS * 0.03)], hi = sorted[Math.floor(BINS * 0.97)];
  // dientes: cuantas veces sube del fondo a la punta en una vuelta
  const up = lo + (hi - lo) * 0.65, down = lo + (hi - lo) * 0.35;
  let teeth = 0, high = r[BINS - 1] > up;
  for (let n = 0; n < BINS * 2; n++) {
    const v = r[n % BINS];
    if (!high && v > up) { high = true; if (n >= BINS) teeth++; } else if (high && v < down) high = false;
  }
  let re = 0, im = 0;
  for (let b = 0; b < BINS; b++) { const a = (b + 0.5) / BINS * TAU; re += r[b] * Math.cos(teeth * a); im += r[b] * Math.sin(teeth * a); }
  const peak = teeth ? Math.atan2(im, re) / teeth : 0;
  return { k, center, teeth, lo, hi, peak, depth: hi > 0 ? (hi - lo) / hi : 0 };
}

// Que es esta figura: su eje local y, si es un engranaje, sus dientes
function shape(e) {
  const geo = e.mesh.geometry;
  const key = geo.uuid + ':' + geo.attributes.position.version;
  let c = cache.get(e);
  if (c && c.key === key) return c;
  if (!geo.boundingBox) geo.computeBoundingBox();
  const size = geo.boundingBox.getSize(V());
  const thin = [0, 1, 2].sort((a, b) => size.getComponent(a) - size.getComponent(b));
  const named = e.splinePreset === 'spline-cog' || /engrana/i.test(e.name || '');
  let gear = null;
  if (!ROUND.includes(e.kind)) {
    for (const k of thin) {
      const p = profile(geo, k);
      if (p.teeth >= (named ? 4 : 7) && p.teeth <= 80 && p.depth >= 0.05 && p.depth <= 0.7) { gear = p; break; }
    }
  }
  const k = gear ? gear.k : ROUND.includes(e.kind) ? 1 : thin[0];
  c = { key, gear, k, center: gear ? gear.center : geo.boundingBox.getCenter(V()) };
  cache.set(e, c);
  return c;
}

// La pieza puesta en el mundo (en su sitio de reposo)
function place(e) {
  e.mesh.updateWorldMatrix(true, false);
  const m = e.mesh.matrixWorld, s = shape(e), g = e.mesh.geometry;
  const axis = V().setComponent(s.k, 1).transformDirection(m);
  const big = [0, 1, 2].reduce((a, b) => Math.abs(axis.getComponent(a)) > Math.abs(axis.getComponent(b)) ? a : b);
  if (axis.getComponent(big) < 0) axis.negate(); // siempre hacia el mismo lado
  const center = s.center.clone().applyMatrix4(m);
  const box = new THREE.Box3().copy(g.boundingBox).applyMatrix4(m);
  const half = box.getSize(V()).multiplyScalar(0.5), mid = box.getCenter(V()).sub(center);
  const along = mid.dot(axis), thick = Math.abs(axis.x) * half.x + Math.abs(axis.y) * half.y + Math.abs(axis.z) * half.z;
  const i = (s.k + 1) % 3, j = (s.k + 2) % 3;
  const scale = (n) => V().setFromMatrixColumn(m, n).length();
  const rs = (scale(i) + scale(j)) / 2;
  const size = g.boundingBox.getSize(V());
  const radius = s.gear ? s.gear.hi * rs : Math.max(size.getComponent(i) * scale(i), size.getComponent(j) * scale(j)) / 2;
  const out = { e, axis, center, from: along - thick, to: along + thick, radius, round: !!s.gear || ROUND.includes(e.kind), gear: null };
  if (s.gear) {
    const dir = V().setComponent(i, Math.cos(s.gear.peak)).setComponent(j, Math.sin(s.gear.peak)).transformDirection(m);
    out.gear = { teeth: s.gear.teeth, outer: s.gear.hi * rs, inner: s.gear.lo * rs, tooth: dir };
  }
  return out;
}

const basis = (axis) => {
  const u = V().set(Math.abs(axis.x) < 0.9 ? 1 : 0, Math.abs(axis.x) < 0.9 ? 0 : 1, 0);
  u.addScaledVector(axis, -u.dot(axis)).normalize();
  return [u, V().crossVectors(axis, u)];
};
// separacion de dos piezas: de lado (entre ejes) y a lo largo del eje de la primera
function apart(a, b) {
  const d = b.center.clone().sub(a.center), along = d.dot(a.axis);
  const side = d.addScaledVector(a.axis, -along);
  const sign = Math.sign(a.axis.dot(b.axis)) || 1;
  const from = along + Math.min(b.from * sign, b.to * sign), to = along + Math.max(b.from * sign, b.to * sign);
  return { side, dist: side.length(), from, to, overlap: Math.min(a.to, to) - Math.max(a.from, from), parallel: Math.abs(a.axis.dot(b.axis)) > 0.95 };
}
const meshing = (a, b, s) => {
  if (!a.gear || !b.gear || !s.parallel || s.overlap < -0.5) return false;
  const tooth = Math.min(a.gear.outer - a.gear.inner, b.gear.outer - b.gear.inner), sum = a.gear.outer + b.gear.outer;
  return s.dist <= sum + 3 && s.dist >= sum - tooth * 1.8;
};
// gira con el eje: centrada en el y tocandolo (no una base mucho mas grande)
const sameShaft = (a, b, s) => !!(a.gear || a.round) && (!b.round || s.parallel) && s.overlap > -2
  && s.dist <= Math.max(3, a.radius * 0.15) && b.radius <= a.radius * 2.5;

const usable = (e) => e.mesh && e.mesh.isMesh && e.mesh.geometry?.attributes.position && !SKIP.includes(e.kind) && shown(e.mesh);
// Lo que mueven las piezas que giran (drivers): entry -> { driver, ratio, phase, axis, center, jam }
export function buildTrain(sceneObjects, drivers) {
  const links = new Map();
  if (!drivers.length) return links;
  const spots = [];
  sceneObjects.forEach((e) => { if (usable(e)) spots.push(place(e)); });
  const spot = new Map(spots.map((p) => [p.e, p]));
  const own = new Set(drivers);
  drivers.forEach((driver) => {
    const first = spot.get(driver);
    if (!first || links.has(driver)) return;
    links.set(driver, { driver, ratio: 1, phase: 0, axis: first.axis.clone(), center: first.center });
    const queue = [first];
    let jam = false;
    while (queue.length) {
      const a = queue.shift(), from = links.get(a.e);
      for (const b of spots) {
        if (b === a || own.has(b.e)) continue;
        const s = apart(a, b);
        let ratio, phase = 0;
        if (meshing(a, b, s)) {
          const [u, v] = basis(from.axis);
          const angle = (d) => Math.atan2(d.dot(v), d.dot(u));
          const nA = a.gear.teeth, nB = b.gear.teeth, phi = angle(s.side);
          ratio = (-from.ratio * nA) / nB;
          // calzar: donde se tocan, un diente frente a un hueco
          const fa = ((phi - angle(a.gear.tooth) - from.phase) * nA) / TAU;
          phase = phi + Math.PI - angle(b.gear.tooth) - ((0.5 - fa) * TAU) / nB;
          const step = TAU / nB;
          phase -= Math.round(phase / step) * step;
        } else if (sameShaft(a, b, s)) { ratio = from.ratio; phase = from.phase; }
        else continue;
        const old = links.get(b.e);
        if (old) { if (old.driver === driver && Math.abs(old.ratio - ratio) > 1e-6) jam = true; continue; }
        links.set(b.e, { driver, ratio, phase, axis: from.axis, center: b.center });
        queue.push(b);
      }
    }
    if (jam) links.forEach((l) => { if (l.driver === driver) l.jam = true; });
  });
  return links;
}

// La vuelta de una pieza movida cuando su motor lleva 'angle' radianes
export function gearMatrix(link, angle) {
  const q = new THREE.Quaternion().setFromAxisAngle(link.axis, link.jam ? link.phase : angle * link.ratio + link.phase);
  const p = link.center;
  return new THREE.Matrix4().makeTranslation(p.x, p.y, p.z)
    .multiply(new THREE.Matrix4().makeRotationFromQuaternion(q))
    .multiply(new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z));
}
export const worldAxis = (e) => place(e).axis;
export const gearCenter = (e) => place(e).center;
export const isGear = (e) => usable(e) && !!shape(e).gear;
export const teethOf = (e) => shape(e).gear.teeth;

// Un engranaje nuevo calzado con este, en el primer lado libre
export function addNext(app, e, teeth) {
  const p = place(e), g = p.gear;
  const depth = g.outer - g.inner, pitch = (TAU * (g.outer - depth / 2)) / g.teeth;
  const radius = (pitch * teeth) / TAU;
  const dist = g.outer - depth / 2 + radius;
  const [u, v] = basis(p.axis);
  const others = [];
  app.sceneObjects.forEach((o) => { if (o !== e && usable(o)) others.push(place(o)); });
  let best = null;
  for (let n = 0; n < 12; n++) {
    const a = (n / 12) * TAU;
    const at = p.center.clone().addScaledVector(u, Math.cos(a) * dist).addScaledVector(v, -Math.sin(a) * dist);
    const room = others.reduce((m, o) => Math.min(m, o.center.distanceTo(at) - o.radius - radius - depth / 2), Infinity);
    if (!best || room > best.room + 1) best = { at, room };
    if (room >= 0) break;
  }
  return app.addGear({ teeth, radius: radius + depth / 2, depth, axis: p.axis, at: best.at, thick: Math.max(2, p.to - p.from) });
}

// Acercar un engranaje puesto a mano hasta que calce con el mas cercano
export function joinNearest(app, e) {
  const a = place(e);
  let best = null;
  app.sceneObjects.forEach((o) => {
    if (o === e || !isGear(o)) return;
    const b = place(o), s = apart(b, a);
    if (!s.parallel) return;
    const gap = Math.abs(s.dist - a.gear.outer - b.gear.outer) + Math.abs((s.from + s.to) / 2 - (b.from + b.to) / 2);
    if (!best || gap < best.gap) best = { b, s, gap };
  });
  if (!best) return false;
  const { b, s } = best;
  const dist = (a.gear.outer + a.gear.inner) / 2 + (b.gear.outer + b.gear.inner) / 2;
  const side = s.dist > 0.01 ? s.side.clone().normalize() : basis(b.axis)[0];
  // al costado del otro y a su misma altura
  const level = a.center.clone().sub(b.center).dot(b.axis) + (b.from + b.to) / 2 - (s.from + s.to) / 2;
  app.moveBy(e, b.center.clone().addScaledVector(side, dist).addScaledVector(b.axis, level).sub(a.center));
  return true;
}
