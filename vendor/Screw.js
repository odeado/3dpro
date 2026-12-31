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
// lo de adentro de un Booleano esta escondido por capas: no cuenta como pieza
const live = (e) => !!e.mesh?.isMesh && !!e.mesh.geometry?.attributes.position && !SKIP.includes(e.kind) && (e.mesh.layers.mask & 1) !== 0 && shown(e.mesh);
// «Se puede empujar»: no es un tope, el perno la mueve (vendor/Push.js)
const pushed = (sceneObjects, e) => { for (let n = 0; e && n < 50; e = sceneObjects.get(e.parentId), n++) if (e.anim?.push) return true; return false; };
// pieza que hace de perno: rosca por fuera, herraje o helice
const boltPiece = (e) => (e.kind === 'thread' && e.primParams?.side !== 'dentro') || e.kind === 'hardware' || !!helix(e);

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
    if (inside(m, entry.mesh)) { if (live(e)) mine.push(e); }
    else if (shown(m) && !pushed(sceneObjects, e)) others.push(m);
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
  // sin cabeza y ya metido (o por meter) en un agujero: la punta es la que mira a el
  const mate = !headed && mine.some(boltPiece) ? mateOf(sceneObjects, entry, axis, origin, Math.max(low, high), (lo + hi) / 2) : null;
  if (mate) dir = (mate.from + mate.to) / 2 >= (lo + hi) / 2 ? 1 : -1;
  const shaft = Math.max(0.5, dir > 0 ? high : low), head = Math.max(low, high);
  const tip = dir > 0 ? hi : lo;
  let under = dir > 0 ? lo : hi; // donde apoya la cabeza
  if (headed) points.forEach(([s, r]) => { if (r > shaft * 1.25 && s * dir > under * dir) under = s; });
  const length = Math.max(1, Math.abs(tip - under));
  // con cabeza: el tope es donde de verdad choca (puede ser una helice, no un disco)
  const wide = headed ? profile(mine, origin, axis, shaft * 1.15) : [];
  let gap = headed ? contact(wide, origin, axis, dir, others) : ahead(tip, dir, shaft * 0.7);
  const hole = mate || mateOf(sceneObjects, entry, axis, origin, shaft, (lo + hi) / 2);
  if (mate) {
    // entra hasta que la cola queda a ras de la tuerca (o antes, si hay fondo)
    const face = dir > 0 ? mate.from : mate.to;
    const room = (face - under) * dir;
    gap = room > 1 ? Math.min(room, gap > 1 ? gap : Infinity) : 0;
  }
  // Animar: avanza una sola vez y se queda; 'fwd' hasta el tope, 'back' al reves
  const fwd = Number.isFinite(gap) ? (gap > 1 ? gap : 0) : length;
  // al reves: hasta que la punta sale del agujero (o hasta que algo la frene atras)
  const inHole = hole ? (tip - (dir > 0 ? hole.from : hole.to)) * dir : 0;
  let back = inHole > 0 ? inHole + 1 : length;
  if (headed) { const stop = contact(wide, origin, axis, -dir, others); if (stop < back) back = Math.max(0, stop); }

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
    length, headed, fwd, back, inHole: !!hole,
    // para calzar: punta, apoyo de la cabeza, radios y con que se lee el hilo
    tip: origin.clone().addScaledVector(axis, tip), under: origin.clone().addScaledVector(axis, under),
    shaft, head, main, coil: h ? coil.e : null, mine
  };
}

// Contorno de lo que sobresale: por cada radio, el punto mas adelantado hacia cada lado
function profile(pieces, origin, axis, from) {
  const all = [], p = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], v = new THREE.Vector3();
  const add = (w) => {
    v.copy(w).sub(origin);
    const s = v.dot(axis), r = Math.sqrt(Math.max(0, v.lengthSq() - s * s));
    if (r > from) all.push([r, s]);
  };
  pieces.forEach((e) => {
    const pos = e.mesh.geometry.attributes.position, index = e.mesh.geometry.index;
    const count = index ? index.count : pos.count;
    const mid = new THREE.Vector3();
    for (let t = 0; t + 2 < count; t += 3) {
      for (let k = 0; k < 3; k++) p[k].fromBufferAttribute(pos, index ? index.getX(t + k) : t + k).applyMatrix4(e.mesh.matrixWorld);
      p.forEach(add);
      for (let k = 0; k < 3; k++) add(mid.addVectors(p[k], p[(k + 1) % 3]).multiplyScalar(0.5));
      add(mid.addVectors(p[0], p[1]).add(p[2]).divideScalar(3));
    }
  });
  return all;
}

// Cuanto puede correr ese contorno hacia 'dir' antes de tocar algo. Gira mientras
// avanza, asi que se prueba cada radio en toda la vuelta.
function contact(points, origin, axis, dir, others) {
  if (!points.length) return Infinity;
  const max = points.reduce((m, [r]) => Math.max(m, r), 0), min = points.reduce((m, [r]) => Math.min(m, r), max);
  const step = Math.max(0.5, (max - min) / 24), bins = new Map();
  points.forEach(([r, s]) => {
    const k = Math.floor((r - min) / step), old = bins.get(k);
    if (!old || s * dir > old[1] * dir) bins.set(k, [r, s]);
  });
  const ray = new THREE.Raycaster();
  ray.layers.set(0);
  const side = new THREE.Vector3(Math.abs(axis.x) < 0.9 ? 1 : 0, Math.abs(axis.x) < 0.9 ? 0 : 1, 0).cross(axis).normalize();
  const to = axis.clone().multiplyScalar(dir), from = new THREE.Vector3(), out = new THREE.Vector3();
  let best = Infinity;
  bins.forEach(([r, s]) => {
    for (let i = 0; i < 24; i++) {
      out.copy(side).applyAxisAngle(axis, (i / 24) * Math.PI * 2);
      from.copy(origin).addScaledVector(axis, s - dir * 0.5).addScaledVector(out, r - 0.05);
      ray.set(from, to);
      for (const m of others) {
        const hit = ray.intersectObject(m, false)[0];
        if (hit) best = Math.min(best, hit.distance - 0.5);
      }
    }
  });
  return best;
}

// El agujero de otra pieza que esta en el mismo eje: entre que caras va
function mateOf(sceneObjects, entry, axis, origin, radius, middle) {
  let best = null;
  sceneObjects.forEach((e) => {
    if (!live(e) || inside(e.mesh, entry.mesh)) return;
    e.mesh.updateWorldMatrix(true, false);
    let from = Infinity, to = -Infinity;
    holesOf(e.mesh).forEach((h) => {
      if (Math.abs(h.normal.dot(axis)) < 0.98 || h.radius < radius * 0.7 || h.radius > radius * 1.4) return;
      const d = h.center.clone().sub(origin), s = d.dot(axis);
      if (d.addScaledVector(axis, -s).length() > Math.max(1, radius * 0.2)) return;
      from = Math.min(from, s); to = Math.max(to, s);
    });
    const far = Math.abs((from + to) / 2 - middle);
    if (from <= to && (!best || far < best.far)) best = { from, to, far };
  });
  return best;
}

// La tuerca: lo elegido no tiene perno pero si un agujero con un perno adentro.
// Ella gira y corre por el perno, que se queda quieto.
function nutMeasure(sceneObjects, entry) {
  const mine = [...sceneObjects.values()].filter((e) => e.mesh && inside(e.mesh, entry.mesh) && live(e));
  if (!mine.length || mine.some(boltPiece)) return null;
  const holes = [];
  mine.forEach((e) => { e.mesh.updateWorldMatrix(true, false); holes.push(...holesOf(e.mesh)); });
  if (!holes.length) return null;
  let best = null;
  sceneObjects.forEach((piece) => {
    if (!live(piece) || inside(piece.mesh, entry.mesh) || !boltPiece(piece)) return;
    // si el perno es un grupo (cabeza, cuerpo, hilo), se mide el grupo entero
    let bolt = piece;
    const up = sceneObjects.get(piece.parentId);
    if (up?.kind === 'null' && !inside(entry.mesh, up.mesh)) bolt = up;
    bolt.mesh.updateWorldMatrix(true, true);
    const b = measure(sceneObjects, bolt);
    if (!b) return;
    const fits = holes.some((h) => {
      if (Math.abs(h.normal.dot(b.axis)) < 0.98 || h.radius < b.shaft * 0.7 || h.radius > b.shaft * 1.4) return false;
      const d = h.center.clone().sub(b.point);
      return d.addScaledVector(b.axis, -d.dot(b.axis)).length() < Math.max(1, h.radius * 0.2);
    });
    if (!fits) return;
    const at = (p) => p.clone().sub(b.point).dot(b.axis);
    let n0 = Infinity, n1 = -Infinity;
    const v = new THREE.Vector3();
    mine.forEach((e) => {
      const pos = e.mesh.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const s = at(v.fromBufferAttribute(pos, i).applyMatrix4(e.mesh.matrixWorld));
        n0 = Math.min(n0, s); n1 = Math.max(n1, s);
      }
    });
    const under = at(b.under), tip = at(b.tip);
    const off = Math.max(0, under - n1, n0 - tip); // que tan lejos esta del perno
    if (!best || off < best.off) best = { off, b, n0, n1, under, tip };
  });
  if (!best || best.off > 5) return null;
  const { b, n0, n1, under, tip } = best;
  const back = n0 - under, front = tip - n1; // cuanto perno queda a cada lado
  // con cabeza va hacia ella; sin cabeza, hacia donde queda mas perno
  const toward = b.headed ? -1 : front >= back ? 1 : -1;
  const room = toward > 0 ? front : back;
  const travel = room > 1 ? room : Math.max(1, b.headed ? front : back);
  return {
    ahead: b.axis.clone().multiplyScalar(toward), fwd: room > 1 ? room : 0, back: Math.max(0, (toward > 0 ? n1 - under : tip - n0) + 1), inHole: true,
    axis: b.axis.clone().multiplyScalar(room > 1 ? toward : -toward),
    point: b.point, pitch: b.pitch, hand: b.hand,
    // si ya esta al final, parte yendo y volviendo desde el otro lado
    gap: room > 1 ? travel : 0,
    length: travel
  };
}

// Medir cuesta (rayos contra la escena): se guarda mientras nada cambie
function look(sceneObjects, entry) {
  entry.mesh.updateWorldMatrix(true, false);
  const at = entry.mesh.matrixWorld.elements.map((n) => n.toFixed(2)).join();
  let around = '';
  sceneObjects.forEach((e) => {
    if (!live(e) || inside(e.mesh, entry.mesh) || pushed(sceneObjects, e)) return;
    e.mesh.updateWorldMatrix(true, false);
    around += e.mesh.geometry.uuid + e.mesh.geometry.attributes.position.version + e.mesh.matrixWorld.elements.map((n) => n.toFixed(1)).join();
  });
  let c = cache.get(entry);
  const now = performance.now();
  if (!c || c.at !== at || (c.around !== around && now - c.when > 700)) {
    c = { at, around, when: now, m: nutMeasure(sceneObjects, entry) || measure(sceneObjects, entry) };
    cache.set(entry, c);
  }
  return c.m;
}

// Animar: cuanto corre y cuantos segundos tarda (una sola vez, hasta el tope)
function run(s, opts) {
  const pitch = opts.paso > 0 ? opts.paso : s.pitch;
  const travel = opts.reco > 0 ? opts.reco : opts.rev ? s.back : s.fwd;
  return { pitch, travel, go: travel / pitch / Math.max(0.1, opts.rv || 1.5) };
}

export function screwTime(sceneObjects, entry, opts) {
  const s = look(sceneObjects, entry);
  return s ? run(s, opts).go : 0;
}

// t = segundos desde que empezo. opts: paso y reco en mm (0 = solos), rv = vueltas por segundo
export function screwMatrix(sceneObjects, entry, t, opts = {}, source = null) {
  const s = look(sceneObjects, entry);
  if (!s) return null;
  const like = source && source !== entry ? look(sceneObjects, source) : null;
  // un espejo tiene el hilo al reves
  const hand = like ? like.hand * (mirrored(sceneObjects, entry) !== mirrored(sceneObjects, source) ? -1 : 1) : s.hand;
  if (like) s.pitch = like.pitch;
  const turnAbout = (axis, d, pitch) => {
    const q = new THREE.Quaternion().setFromAxisAngle(axis, (hand * Math.PI * 2 * d) / pitch);
    const p = s.point;
    return new THREE.Matrix4().makeTranslation(p.x + axis.x * d, p.y + axis.y * d, p.z + axis.z * d)
      .multiply(new THREE.Matrix4().makeRotationFromQuaternion(q))
      .multiply(new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z));
  };
  if (opts.once) {
    const r = run(s, opts);
    const f = r.go > 0 ? Math.min(1, t / r.go) : 0;
    return turnAbout(s.ahead || s.axis, (opts.rev ? -1 : 1) * r.travel * f, r.pitch);
  }
  const pitch = opts.paso > 0 ? opts.paso : s.pitch;
  const travel = opts.reco > 0 ? opts.reco : s.gap || s.length;
  // siempre parte de donde esta puesto; si ya esta apoyado, primero sale
  const way = s.gap ? travel : -travel;
  const go = travel / pitch / Math.max(0.1, opts.rv || 1.5); // segundos que tarda
  const u = t % (2 * (go + WAIT));
  const f = u < go ? u / go : u < go + WAIT ? 1 : u < 2 * go + WAIT ? 1 - (u - go - WAIT) / go : 0;
  const d = way * f;
  // hilo derecho: al girar en el sentido del avance, entra
  return turnAbout(s.axis, d, pitch);
}

// ---------------- calzar en el agujero mas cercano ----------------

// Agujeros redondos en las caras planas de una malla: centro, cara y radio
function holesOf(mesh) {
  const pos = mesh.geometry.attributes.position, index = mesh.geometry.index;
  const count = index ? index.count : pos.count;
  if (count > 600000) return [];
  const faces = new Map(), p = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const n = new THREE.Vector3(), edge = new THREE.Vector3();
  const id = (v) => `${Math.round(v.x * 50)},${Math.round(v.y * 50)},${Math.round(v.z * 50)}`;
  const flip = mesh.matrixWorld.determinant() < 0;
  for (let t = 0; t + 2 < count; t += 3) {
    for (let k = 0; k < 3; k++) p[k].fromBufferAttribute(pos, index ? index.getX(t + k) : t + k).applyMatrix4(mesh.matrixWorld);
    if (flip) { const s = p[1].clone(); p[1].copy(p[2]); p[2].copy(s); }
    n.subVectors(p[1], p[0]).cross(edge.subVectors(p[2], p[0]));
    if (n.lengthSq() < 1e-8) continue;
    n.normalize();
    const key = `${Math.round(n.x * 100)},${Math.round(n.y * 100)},${Math.round(n.z * 100)},${Math.round(n.dot(p[0]) * 4)}`;
    let f = faces.get(key);
    if (!f) faces.set(key, f = { normal: n.clone(), edges: new Map() });
    for (let k = 0; k < 3; k++) {
      const a = p[k], b = p[(k + 1) % 3], ia = id(a), ib = id(b);
      if (ia === ib) continue;
      // un borde que se recorre en los dos sentidos es interior
      if (f.edges.has(ib + '>' + ia)) f.edges.delete(ib + '>' + ia);
      else f.edges.set(ia + '>' + ib, { ia, ib, a: a.clone(), b: b.clone() });
    }
  }
  const holes = [];
  faces.forEach(({ normal, edges }) => {
    const next = new Map();
    edges.forEach((e) => next.set(e.ia, e));
    while (next.size) {
      const loop = [];
      let e = next.values().next().value;
      const start = e.ia;
      while (e) { next.delete(e.ia); loop.push(e); if (e.ib === start) break; e = next.get(e.ib); }
      if (loop.length < 8 || loop[loop.length - 1].ib !== start) continue;
      const center = new THREE.Vector3();
      let total = 0;
      loop.forEach(({ a, b }) => { const l = a.distanceTo(b); center.addScaledVector(a, l / 2).addScaledVector(b, l / 2); total += l; });
      center.divideScalar(total || 1);
      let min = Infinity, max = 0, area = 0;
      loop.forEach(({ a, b }) => {
        const r = a.distanceTo(center);
        min = Math.min(min, r); max = Math.max(max, r);
        area += new THREE.Vector3().subVectors(a, center).cross(new THREE.Vector3().subVectors(b, center)).dot(normal);
      });
      const radius = (min + max) / 2;
      // hueco (se recorre al reves que el borde de afuera) y redondo
      if (area < 0 && radius > 0.5 && max - min < radius * 0.35) holes.push({ center, normal, radius });
    }
  });
  return holes;
}

// Fase del hilo: angulo que queda fijo a lo largo de la helice (null si no hay)
function phaseOf(points, center, axis, u, pitch, hand) {
  const w = new THREE.Vector3().crossVectors(axis, u), v = new THREE.Vector3();
  const list = points.map((p) => {
    v.subVectors(p, center);
    const s = v.dot(axis), x = v.dot(u), y = v.dot(w);
    return [Math.atan2(y, x) - (hand * Math.PI * 2 * s) / pitch, Math.hypot(x, y)];
  });
  const mean = list.reduce((m, [, r]) => m + r, 0) / (list.length || 1);
  const flat = list.every(([, r]) => Math.abs(r - mean) < 0.05); // una helice dibujada
  let re = 0, im = 0, sum = 0;
  list.forEach(([a, r]) => { const k = flat ? 1 : r - mean; re += k * Math.cos(a); im += k * Math.sin(a); sum += Math.abs(k); });
  return sum && Math.hypot(re, im) > sum * 0.05 ? Math.atan2(im, re) : null;
}

const meshPoints = (e, keep) => {
  const pos = e.mesh.geometry.attributes.position, out = [];
  e.mesh.updateWorldMatrix(true, false);
  for (let i = 0; i < pos.count; i++) {
    const p = new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(e.mesh.matrixWorld);
    if (keep(p)) out.push(p);
  }
  return out;
};

// Se ofrece «Se enrosca» de entrada: una rosca, un perno, o una tuerca puesta en uno
export function screwable(sceneObjects, entry) {
  const mine = [...sceneObjects.values()].filter((e) => e.mesh && inside(e.mesh, entry.mesh) && live(e));
  if (!mine.length || mine.length > 6) return false;
  return mine.some(boltPiece) || !!nutMeasure(sceneObjects, entry);
}

// Un grupo que trae el perno y ademas la tuerca: el que gira es el perno
export function boltInside(sceneObjects, entry) {
  if (entry?.kind !== 'null') return null;
  const parts = [...sceneObjects.values()].filter((e) => e.parentId === entry.id).map((child) => {
    const pieces = [...sceneObjects.values()].filter((e) => e.mesh && inside(e.mesh, child.mesh) && live(e));
    return { child, pieces, bolt: pieces.some(boltPiece) };
  });
  const bolts = parts.filter((p) => p.bolt);
  if (bolts.length !== 1) return null;
  const nut = parts.some((p) => !p.bolt && p.pieces.some((e) => { e.mesh.updateWorldMatrix(true, false); return holesOf(e.mesh).length; }));
  return nut ? bolts[0].child : null;
}

// Ya esta puesto en su agujero (perno) o en su perno (tuerca)?
export function screwedIn(sceneObjects, entry) {
  return !!look(sceneObjects, entry)?.inHole;
}

// El perno que se mueve: ni la Simetria entera ni la copia, sino el original
export function screwSource(sceneObjects, entry) {
  if (!entry) return null;
  const from = entry.symmetrySourceId ?? entry.clonerSourceId;
  if (from != null) return sceneObjects.get(from) || null;
  for (let e = entry, n = 0; e && n < 50; e = sceneObjects.get(e.parentId), n++) {
    if (e.isMirrorOf != null) return sceneObjects.get(e.isMirrorOf) || entry;
  }
  return entry;
}

// Pone el perno centrado y derecho frente al agujero mas cercano, con el hilo
// calzado si el agujero tiene rosca. Devuelve { ok, text }.
export function seatScrew(sceneObjects, picked) {
  const entry = screwSource(sceneObjects, picked);
  if (!entry?.mesh) return { ok: false, text: 'Primero toca el perno (o su grupo).' };
  entry.mesh.updateWorldMatrix(true, true);
  if (nutMeasure(sceneObjects, entry)) return { ok: false, text: 'La tuerca ya está en el perno: elige «Se enrosca» y toca ▶ Ver.' };
  const s = measure(sceneObjects, entry);
  if (!s) return { ok: false, text: 'Primero toca el perno (o su grupo).' };

  // fuera: el mismo perno y sus copias espejo
  const roots = [entry.mesh];
  sceneObjects.forEach((e) => { if (e.isMirrorOf === entry.id) roots.push(e.mesh); });
  const others = [...sceneObjects.values()].filter((e) => e.mesh?.isMesh && e.mesh.geometry?.attributes.position && !roots.some((r) => inside(e.mesh, r)));

  const middle = s.tip.clone().add(s.under).multiplyScalar(0.5);
  let best = null, narrow = null;
  others.forEach((e) => {
    if (SKIP.includes(e.kind) || !shown(e.mesh)) return;
    e.mesh.updateWorldMatrix(true, false);
    holesOf(e.mesh).forEach((hole) => {
      if (hole.radius > s.head * 1.6) return; // demasiado ancho para este perno
      const far = hole.center.distanceTo(middle);
      if (hole.radius < s.shaft * 0.8) { if (!narrow || far < narrow.far) narrow = { far, ...hole }; return; }
      if (!best || far < best.far) best = { far, ...hole };
    });
  });
  if (!best) {
    return { ok: false, text: narrow ? `El agujero más cercano mide ${(narrow.radius * 2).toFixed(1)} mm y el perno ${(s.shaft * 2).toFixed(1)} mm: es muy angosto.` : 'No encontré un agujero redondo cerca para este perno.' };
  }

  // sin cabeza da lo mismo que punta: entra la que ya mira al agujero
  if (!s.headed && best.center.clone().sub(middle).dot(s.axis) < 0) {
    s.axis.negate();
    [s.tip, s.under] = [s.under, s.tip];
  }
  // derecho: la punta mirando hacia adentro; centrado: a 2 mm de la cara
  const into = best.normal.clone().negate();
  const turn = new THREE.Quaternion().setFromUnitVectors(s.axis, into);
  // tiene rosca el agujero? una pieza con hilo en el mismo eje (tuerca, o la que lo recorto)
  let threaded = null;
  others.forEach((e) => {
    if (threaded) return;
    e.mesh.updateWorldMatrix(true, false);
    let h = null;
    if (e.kind === 'thread') {
      e.mesh.geometry.computeBoundingBox();
      const p = e.primParams || {};
      h = {
        origin: e.mesh.geometry.boundingBox.getCenter(new THREE.Vector3()).applyMatrix4(e.mesh.matrixWorld),
        axis: new THREE.Vector3(0, 1, 0).transformDirection(e.mesh.matrixWorld),
        pitch: p.pitch, hand: p.hand === 'izquierda' ? -1 : 1
      };
    } else h = helix(e);
    if (!h?.pitch || Math.abs(h.axis.dot(into)) < 0.98) return;
    const d = h.origin.clone().sub(best.center);
    if (d.addScaledVector(into, -d.dot(into)).length() > Math.max(1, best.radius * 0.15)) return;
    threaded = { e, ...h };
  });
  // el borde de un agujero con rosca es ondulado: su eje de verdad es el de la pieza con hilo
  if (threaded) best.center = threaded.origin.clone().addScaledVector(into, best.center.clone().sub(threaded.origin).dot(into));
  const tipTo = best.center.clone().addScaledVector(into, -2);
  const move = new THREE.Matrix4().makeTranslation(tipTo.x, tipTo.y, tipTo.z)
    .multiply(new THREE.Matrix4().makeRotationFromQuaternion(turn))
    .multiply(new THREE.Matrix4().makeTranslation(-s.tip.x, -s.tip.y, -s.tip.z));

  let text = 'Listo: centrado y derecho frente al agujero.';
  if (threaded) {
    const u = new THREE.Vector3(Math.abs(into.x) < 0.9 ? 1 : 0, Math.abs(into.x) < 0.9 ? 0 : 1, 0);
    u.addScaledVector(into, -u.dot(into)).normalize();
    const radial = (p) => { const v = p.clone().sub(best.center); return v.addScaledVector(into, -v.dot(into)).length(); };
    const wall = threaded.e.splinePoints ? threaded.e.splinePoints.map((p) => p.clone().applyMatrix4(threaded.e.mesh.matrixWorld))
      : meshPoints(threaded.e, (p) => Math.abs(radial(p) - best.radius) < best.radius * 0.25);
    const piece = s.coil || (s.main.kind === 'thread' || s.main.kind === 'hardware' ? s.main : null);
    const near = (p) => { const v = p.clone().sub(s.point); const r = v.addScaledVector(s.axis, -v.dot(s.axis)).length(); return r > s.shaft * 0.6 && r < s.shaft * 1.15; };
    const mine = !piece ? [] : (s.coil ? piece.splinePoints.map((p) => p.clone().applyMatrix4(piece.mesh.matrixWorld)) : meshPoints(piece, near))
      .map((p) => p.applyMatrix4(move));
    const fits = mine.length && Math.abs(threaded.pitch - s.pitch) < threaded.pitch * 0.08 && threaded.hand === s.hand;
    const a = fits ? phaseOf(mine, best.center, into, u, threaded.pitch, threaded.hand) : null;
    const b = fits ? phaseOf(wall, best.center, into, u, threaded.pitch, threaded.hand) : null;
    if (a !== null && b !== null) {
      const c = best.center;
      move.premultiply(new THREE.Matrix4().makeTranslation(c.x, c.y, c.z)
        .multiply(new THREE.Matrix4().makeRotationAxis(into, b - a))
        .multiply(new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z)));
      text = 'Listo: centrado, derecho y con el hilo calzado.';
    } else {
      text = `Centrado y derecho, pero el hilo no calza: perno paso ${s.pitch.toFixed(1)} mm ${s.hand > 0 ? 'derecho' : 'izquierdo'}, agujero paso ${threaded.pitch.toFixed(1)} mm ${threaded.hand > 0 ? 'derecho' : 'izquierdo'}.`;
    }
  }

  const parent = entry.mesh.parent;
  parent.updateWorldMatrix(true, false);
  const local = parent.matrixWorld.clone().invert().multiply(move).multiply(entry.mesh.matrixWorld);
  local.decompose(entry.mesh.position, entry.mesh.quaternion, entry.mesh.scale);
  entry.mesh.updateMatrixWorld(true);
  cache.delete(entry);
  return { ok: true, text, entry };
}
