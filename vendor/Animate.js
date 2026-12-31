import * as THREE from './three.module.js';
import { screwMatrix, seatScrew, screwable, screwTime, boltInside, screwedIn } from './Screw.js';
import { buildTrain, gearMatrix, isGear, teethOf, worldAxis, gearCenter, addNext, joinNearest } from './Gears.js';
import { loadPhysics, physicsReady, simulate, isRing } from './Push.js';

// ANIMAR: linea de tiempo abajo y guia del salto.
// Lo que se anima es la figura entera (la raiz: un grupo, un mono, una pieza
// suelta). Todo se guarda como DIFERENCIA con la figura quieta:
//   entry.anim = { len, keys: [{ t, p, q, s }], jump: { pts, h, air, squash, face }, move }
//   entry.anim.poses = [{ t, pose }]   (en el cuerpo con huesos)
//   entry.anim.path = { id, pts, rev }  (sigue la forma de una curva; dura `len`)
//   entry.anim.spin = { mode: 'spin'|'roll', speed, dir, axis, g }   (cualquier
//   pieza: gira sobre su centro, o rueda segun lo que avanza la figura)
// En el segundo 0 la figura es la de siempre: moverla ahi mueve todo el
// recorrido. Antes de guardar o deshacer se vuelve a dejar quieta, asi lo
// guardado nunca queda con un cuadro del medio.

const FPS = 30, SNAP = 0.06, AUTO_POSE = 'Saltar';
const V = (a) => new THREE.Vector3().fromArray(a);
const Q = (a) => new THREE.Quaternion().fromArray(a);
const UP = new THREE.Vector3(0, 1, 0);
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const ease = (x) => x * x * (3 - 2 * x);
// lo que no choca: guias, luces, camaras y telas (tienen lo suyo)
const NO_HIT = ['spline', 'decal', 'camera', 'light-point', 'light-spot', 'hair', 'null', 'cloth', 'rope'];
const AXES = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) };

// ---------------------------------------------------------------- el salto
// Cada salto: se agacha (aplasta), vuela en arco (estira), cae (aplasta).
const CROUCH = 0.18, LAND = 0.82;
const jumpTime = (j) => (j.pts.length - 1) * j.air;

export function jumpAt(j, t) {
  const n = j.pts.length - 1, S = j.squash * 0.45;
  if (n < 1) return { d: [0, 0, 0], k: 1, hop: 0, u: 0 };
  if (t >= n * j.air) {
    const after = t - n * j.air, end = j.pts[n].slice();
    // un rebotito al final
    if (after < 0.35) { const a = after / 0.35; end[1] += j.h * 0.14 * 4 * a * (1 - a); return { d: end, k: 1, hop: n - 1, u: 1 }; }
    const b = clamp01((after - 0.35) / 0.2);
    return { d: end, k: 1 - S * 0.35 * Math.sin(Math.PI * b), hop: n - 1, u: 1 };
  }
  const i = Math.max(0, Math.floor(t / j.air)), u = clamp01(t / j.air - i), A = j.pts[i], B = j.pts[i + 1];
  if (u < CROUCH) return { d: A.slice(), k: 1 - S * 0.8 * Math.sin(Math.PI * u / CROUCH), hop: i, u };
  if (u > LAND) return { d: B.slice(), k: 1 - S * Math.sin(Math.PI * (u - LAND) / (1 - LAND)), hop: i, u };
  const a = (u - CROUCH) / (LAND - CROUCH);
  const d = A.map((v, k) => v + (B[k] - v) * a);
  d[1] += j.h * 4 * a * (1 - a);
  return { d, k: 1 + S * 0.7 * Math.sin(Math.PI * a) * Math.abs(Math.cos(Math.PI * a)), hop: i, u };
}

// Hacia donde mira en cada momento: la direccion del salto que esta dando.
function headingAt(j, t, rest) {
  const n = j.pts.length - 1;
  const yawOf = (i) => {
    const dx = j.pts[i + 1][0] - j.pts[i][0], dz = j.pts[i + 1][2] - j.pts[i][2];
    return Math.hypot(dx, dz) < 1e-3 ? null : Math.atan2(dx, dz);
  };
  if (n < 1) return 0;
  const i = Math.min(n - 1, Math.max(0, Math.floor(t / j.air))), u = clamp01(t / j.air - i);
  const turn = (a, b, f) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * f;
  let from = 0;
  for (let k = 0; k < i; k++) { const y = yawOf(k); if (y != null) from = y - rest; }
  const y = yawOf(i);
  return y == null ? from : turn(from, y - rest, ease(clamp01(u / CROUCH)));
}

// Entre dos marcas, con salida y llegada suaves. Sin marca en 0 parte quieta.
function between(list, t, zero, mix) {
  if (!list || !list.length) return zero;
  const all = list[0].t > SNAP ? [{ ...zero, t: 0 }, ...list] : list;
  let i = 0;
  while (i < all.length - 1 && all[i + 1].t <= t) i++;
  const A = all[i], B = all[i + 1];
  return !B || t <= A.t ? A : mix(A, B, ease((t - A.t) / (B.t - A.t)));
}
const mixKey = (A, B, f) => ({
  p: A.p.map((v, k) => v + (B.p[k] - v) * f),
  q: Q(A.q).slerp(Q(B.q), f).toArray(),
  s: A.s.map((v, k) => v + (B.s[k] - v) * f)
});
const mixPose = (A, B, f) => {
  const q = {};
  new Set([...Object.keys(A.pose.q), ...Object.keys(B.pose.q)]).forEach((key) => {
    q[key] = Q(A.pose.q[key] || [0, 0, 0, 1]).slerp(Q(B.pose.q[key] || [0, 0, 0, 1]), f).toArray();
  });
  return { pose: { q, p: A.pose.p.map((v, k) => v + (B.pose.p[k] - v) * f) } };
};

// ---------------------------------------------------------------- camino
// pts: puntos a la misma distancia entre si, contados desde el primero
function pathAt(path, len, t) {
  const P = path.pts, n = P.length - 1;
  // parte y llega suave, parejo al medio
  const x = clamp01(t / len), edge = 0.12, v = 1 / (1 - edge);
  const u = x < edge ? (v * x * x) / (2 * edge) : x > 1 - edge ? 1 - (v * (1 - x) * (1 - x)) / (2 * edge) : v * (x - edge / 2);
  const at = (f) => {
    const k = Math.min(n - 1, Math.floor(clamp01(f) * n)), r = clamp01(f) * n - k;
    return V(P[k]).lerp(V(P[k + 1]), r);
  };
  const yaw = (f) => {
    const d = at(Math.min(1, f + 0.02)).sub(at(Math.max(0, f - 0.02)));
    return Math.atan2(d.x, d.z);
  };
  return { d: at(u), turn: yaw(u) - yaw(0) };
}

// Donde queda la figura en el segundo t. rest = { p, q, s, h0, yaw, cx, cz }
export function evaluate(anim, rest, t) {
  const key = between(anim.keys, t, { p: [0, 0, 0], q: [0, 0, 0, 1], s: [1, 1, 1] }, mixKey);
  const j = anim.jump;
  const jump = j ? jumpAt(j, t) : { d: [0, 0, 0], k: 1 };
  const q = Q(key.q);
  if (j && j.face) q.multiply(new THREE.Quaternion().setFromAxisAngle(UP, headingAt(j, t, rest.yaw)));
  const road = anim.path && anim.path.pts.length > 1 ? pathAt(anim.path, anim.len || 5, t) : null;
  const bend = new THREE.Quaternion().setFromAxisAngle(UP, road ? road.turn : 0);
  q.premultiply(bend).multiply(rest.q);
  const side = 1 / Math.sqrt(jump.k);
  const s = rest.s.clone().multiply(V(key.s)).multiply(new THREE.Vector3(side, jump.k, side));
  const p = rest.p.clone().add(V(key.p)).add(V(jump.d));
  p.y += (jump.k - 1) * rest.h0; // se aplasta apoyado, no desde el medio
  if (road) {
    // dobla sobre su centro, no sobre el origen de la figura
    const arm = new THREE.Vector3(rest.cx || 0, 0, rest.cz || 0);
    p.add(road.d).add(arm).sub(arm.applyQuaternion(bend));
  }
  return { p, q, s };
}

const hasMotion = (a) => !!(a && ((a.keys && a.keys.length) || a.jump || a.move || a.path));
const same = (a, b) => a.p.distanceTo(b.p) < 1e-3 && a.s.distanceTo(b.s) < 1e-5 && Math.abs(a.q.dot(b.q)) > 0.9999999;
const read = (o) => ({ p: o.position.clone(), q: o.quaternion.clone(), s: o.scale.clone() });
const write = (o, v) => { o.position.copy(v.p); o.quaternion.copy(v.q); o.scale.copy(v.s); o.updateMatrixWorld(true); };

const CSS = `
#animPanel { position:absolute; left:8px; right:8px; bottom:8px; z-index:42; display:none; flex-direction:column; gap:6px;
  padding:8px 10px; box-sizing:border-box; background:rgba(30,32,38,0.97); border:1px solid #454545; border-radius:8px;
  color:#e4e4e4; font-size:12px; user-select:none; -webkit-user-select:none; }
#animPanel.on { display:flex; }
#animPanel .row { display:flex; gap:6px; align-items:center; flex-wrap:wrap; }
#animPanel button, #animPanel select { background:#3a3d44; color:#eee; border:1px solid #50535b; border-radius:5px;
  min-height:34px; padding:3px 10px; font-size:12px; cursor:pointer; }
#animPanel button.on { background:#4772b3; border-color:#5e8ed6; }
#animPanel button.main { background:#c96a1b; border-color:#e8872f; font-weight:700; }
#animPanel .grow { flex:1; min-width:0; }
#animPanel .time { font-weight:700; font-size:14px; min-width:52px; font-variant-numeric:tabular-nums; }
#animPanel label { display:flex; align-items:center; gap:5px; }
#animPanel input[type=range] { width:90px; accent-color:#4772b3; }
#animTrack { position:relative; height:48px; background:#1c1d21; border:1px solid #454545; border-radius:5px; touch-action:none; cursor:ew-resize; }
#animTrack .tick { position:absolute; top:0; bottom:0; width:1px; background:#34363d; pointer-events:none; }
#animTrack .tick span { position:absolute; left:3px; top:2px; font-size:10px; color:#8b8f99; }
#animTrack .hop { position:absolute; bottom:3px; height:7px; border-radius:4px; background:#c96a1b; opacity:0.75; pointer-events:none; }
#animTrack .head { position:absolute; top:-3px; bottom:-3px; width:3px; margin-left:-1.5px; background:#ff9f1a; pointer-events:none; }
#animTrack .head::after { content:''; position:absolute; left:-6px; top:-2px; border:7.5px solid transparent; border-top-color:#ff9f1a; }
#animTrack .key { position:absolute; top:19px; width:15px; height:15px; margin-left:-7.5px; transform:rotate(45deg);
  background:#6fd3ff; border:1px solid #0d2a38; border-radius:2px; cursor:grab; }
#animTrack .key.on { background:#fff; }
#canvasWrap.animating.four-view #viewportControls { bottom: var(--anim-h, 170px); }
body.animating #toastContainer { bottom: calc(var(--status-h) + var(--anim-h, 170px) + 14px); }
`;

export function createAnimator(app) {
  let open = false, playing = false, time = 0, last = 0, len = 5, dragging = null, fromVideo = false;
  const spun = new Map();    // id -> { entry, turn, c }  (giro puesto encima)
  let loop = true, lap = 0;  // el motor sigue girando al llegar al final
  let hand = null;           // { g: grupos de giro, deg }: movido con la barra
  let driven = new Map();    // engranajes que mueve el motor (vendor/Gears.js)
  let baked = null;          // lo empujado, ya calculado (vendor/Push.js)
  let baking = false, frozen = false;
  const posed = new Map();   // id -> { entry, parent, rest, shown }
  const poses = new Map();   // id -> { entry, rest, shown }  (huesos)

  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);

  const entries = () => Array.from(app.sceneObjects.values());
  const roots = () => entries().filter((e) => e.parentId == null && !app.follows(e));
  const rootOf = (e) => { while (e && e.parentId != null) e = app.sceneObjects.get(e.parentId); return e; };
  const subtree = (root) => app.subtreeIds(root.id).map((id) => app.sceneObjects.get(id)).filter(Boolean);
  const bodyOf = (root) => subtree(root).find((e) => e._rig) || null;
  const sceneLength = () => entries().reduce((m, e) => Math.max(m, (e.anim && e.anim.len) || 0), 0);
  const spinners = () => entries().filter((e) => e.anim && e.anim.spin);
  const animated = () => entries().some((e) => hasMotion(e.anim) || (e.anim && (e.anim.spin || e.anim.push || (e.anim.poses && e.anim.poses.length))));
  // lo que se puede empujar (una pieza o un grupo entero)
  const pushRoot = (e) => {
    let found = null;
    for (; e; e = app.sceneObjects.get(e.parentId)) if (e.anim && e.anim.push) found = e;
    return found;
  };
  const pushers = () => entries().filter((e) => e.anim && e.anim.push && pushRoot(e) === e);

  // La figura que se esta animando: la elegida (entera) o la unica que hay
  function actor() {
    const e = app.sceneObjects.get(app.selectedId());
    if (e) return rootOf(e);
    const moving = roots().filter((r) => hasMotion(r.anim));
    return moving.length === 1 ? moving[0] : null;
  }

  function restOf(entry) {
    const rest = read(entry.mesh);
    const box = app.worldBox(entry);
    rest.h0 = box.isEmpty() ? 0 : entry.mesh.getWorldPosition(new THREE.Vector3()).y - box.min.y;
    const front = new THREE.Vector3(0, 0, 1).applyQuaternion(rest.q);
    rest.yaw = Math.atan2(front.x, front.z);
    const origin = entry.mesh.getWorldPosition(new THREE.Vector3()), mid = box.isEmpty() ? origin : box.getCenter(new THREE.Vector3());
    rest.cx = mid.x - origin.x;
    rest.cz = mid.z - origin.z;
    return rest;
  }

  // La pose de los huesos en el segundo t (null = la suya de siempre)
  function poseAt(body, root, t) {
    const anim = root.anim || {};
    if (anim.move) return app.movePose(body, anim.move, t);
    if (body.anim && body.anim.poses && body.anim.poses.length) {
      const zero = { pose: (poses.get(body.id) || {}).rest || app.getPose(body) };
      return between(body.anim.poses, t, zero, mixPose).pose;
    }
    const j = anim.jump;
    if (!j || t >= jumpTime(j)) return null;
    // con huesos, dobla las rodillas y sube los brazos al compas de cada salto
    const { u } = jumpAt(j, t);
    const m = u < CROUCH ? (u / CROUCH) * 0.25 : u > LAND ? 0.75 + ((u - LAND) / (1 - LAND)) * 0.25 : 0.25 + ((u - CROUCH) / (LAND - CROUCH)) * 0.5;
    const pose = app.movePose(body, AUTO_POSE, m * app.moveSeconds(body, AUTO_POSE));
    pose.p[1] = Math.min(0, pose.p[1]); // el vuelo ya lo da la guia
    return pose;
  }

  // ---------------------------------------------------------------- giro
  // Caja de la pieza (con lo que tenga adentro) en sus propios ejes
  function localBox(entry) {
    entry.mesh.updateWorldMatrix(true, true);
    const inverse = entry.mesh.matrixWorld.clone().invert(), box = new THREE.Box3(), part = new THREE.Box3(), rel = new THREE.Matrix4();
    subtree(entry).forEach((e) => {
      const g = e.mesh.isMesh && e.mesh.geometry;
      if (!g || !g.attributes.position) return;
      if (!g.boundingBox) g.computeBoundingBox();
      // de una vez: en dos pasos una pieza girada se ve mas gorda de lo que es
      box.union(part.copy(g.boundingBox).applyMatrix4(rel.multiplyMatrices(inverse, e.mesh.matrixWorld)));
    });
    return box.isEmpty() ? box.set(new THREE.Vector3(), new THREE.Vector3()) : box;
  }

  // Centro, eje y radio: una rueda gira por su lado mas delgado
  function shapeOf(entry) {
    const box = localBox(entry), c = box.getCenter(new THREE.Vector3());
    const scale = entry.mesh.getWorldScale(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3()).multiply(scale).toArray().map(Math.abs);
    let axis = entry.anim.spin.axis;
    if (!AXES[axis]) {
      const thin = [0, 1, 2].sort((a, b) => size[a] - size[b]);
      const group = subtree(entry).length > 1 && entry.parentId == null; // la figura entera: como un plato
      axis = !group && size[thin[0]] < size[thin[1]] * 0.85 ? 'xyz'[thin[0]] : 'y';
    }
    const others = size.filter((_, i) => i !== 'xyz'.indexOf(axis));
    return { c, axis: AXES[axis], radius: Math.max(1e-3, (others[0] + others[1]) / 4) };
  }

  // Cuanto rodo hasta el segundo t: lo avanzado dividido por el radio
  function rolled(entry, shape, t) {
    const root = rootOf(entry);
    if (!hasMotion(root.anim)) return 0;
    const state = posed.get(root.id), rest = state ? state.rest : restOf(root);
    const unrest = new THREE.Matrix4().compose(rest.p, rest.q, rest.s).invert();
    // centro y eje de la rueda con la figura quieta
    const chain = new THREE.Matrix4();
    for (let e = entry; e !== root; e = app.sceneObjects.get(e.parentId)) {
      e.mesh.updateMatrix();
      chain.premultiply(e.mesh.matrix);
    }
    const atRest = new THREE.Matrix4().compose(rest.p, rest.q, rest.s).multiply(chain);
    const center = shape.c.clone().applyMatrix4(atRest);
    const axis = shape.axis.clone().transformDirection(atRest);
    const steps = Math.ceil(t * FPS), D = new THREE.Matrix4(), turn = new THREE.Quaternion(), p = new THREE.Vector3(), k = new THREE.Vector3();
    let last = center.clone(), angle = 0;
    for (let i = 1; i <= steps; i++) {
      const v = evaluate(root.anim, rest, (t * i) / steps);
      D.compose(v.p, v.q, v.s).multiply(unrest);
      const now = center.clone().applyMatrix4(D);
      D.decompose(p, turn, k);
      angle += new THREE.Vector3().crossVectors(UP, now.clone().sub(last)).dot(axis.clone().applyQuaternion(turn)) / shape.radius;
      last = now;
    }
    return angle;
  }

  // Desde donde gira: su centro, o una de sus puntas (una pala, un brazo)
  function pivotOf(entry, shape) {
    const side = entry.anim.spin.pivot;
    if (side !== 'a' && side !== 'b') {
      return isGear(entry) ? entry.mesh.worldToLocal(gearCenter(entry)) : shape.c;
    }
    const box = localBox(entry), size = box.getSize(new THREE.Vector3()).multiply(entry.mesh.getWorldScale(new THREE.Vector3()));
    const free = ['x', 'y', 'z'].filter((k) => !AXES[k].equals(shape.axis)).sort((p, q) => Math.abs(size[q]) - Math.abs(size[p]));
    const c = shape.c.clone();
    c[free[0]] = side === 'a' ? box.min[free[0]] : box.max[free[0]];
    return c;
  }

  function angleOf(entry, shape) {
    const spin = entry.anim.spin, clock = time + lap * len;
    if (hand && hand.g.has(spin.g)) return (spin.dir * hand.deg * Math.PI) / 180;
    if (spin.mode === 'swing') return (spin.dir * Math.sin(Math.PI * spin.speed * clock) * (spin.max || 45) * Math.PI) / 180;
    return spin.dir * (spin.mode === 'roll' ? rolled(entry, shape, time) : Math.PI * 2 * spin.speed * clock);
  }

  // El giro es una capa encima de como este la pieza: se quita y se pone
  function layer(mesh, c, turn, back) {
    const arm = c.clone().multiply(mesh.scale);
    const before = arm.clone().applyQuaternion(mesh.quaternion);
    mesh.quaternion.multiply(back ? turn.clone().invert() : turn);
    mesh.position.add(before).sub(arm.applyQuaternion(mesh.quaternion));
    mesh.updateMatrixWorld(true);
  }
  function unwind() {
    spun.forEach(({ entry, c, turn, step }) => {
      if (app.sceneObjects.get(entry.id) !== entry) return;
      if (step) shift(entry.mesh, step.clone().invert());
      else layer(entry.mesh, c, turn, true);
    });
    spun.clear();
  }
  const screwOpts = (e) => ({ once: true, rv: e.anim.spin.speed, rev: e.anim.spin.dir < 0 });
  // «Dura» se alarga solo para que el perno alcance a llegar (con la pieza quieta)
  function fitLen() {
    const need = spinners().filter((e) => e.anim.spin.mode === 'screw')
      .reduce((m, e) => Math.max(m, screwTime(app.sceneObjects, e, screwOpts(e))), 0);
    if (need > 0 && Math.ceil(need) + 1 > len) setLength(Math.ceil(need) + 1);
  }
  // solo pernos: llega una vez y se queda («Sin parar» lo vuelve a poner si quieren)
  function onceOnly() {
    const all = spinners();
    if (all.length && all.every((e) => e.anim.spin.mode === 'screw')) loop = false;
  }
  // una marca puesta a mano mueve ademas la pieza: se avisa
  function warnMarks() {
    for (const e of spinners().filter((x) => x.anim.spin.mode === 'screw')) {
      for (let p = e; p; p = app.sceneObjects.get(p.parentId)) {
        const key = p.parentId == null && p.anim?.keys?.[0];
        if (key) return app.showToast(`Ojo: hay una marca puesta a mano en el segundo ${+key.t.toFixed(1)} que también mueve «${app.nameOf(p)}». Si no la quieres: toca ese punto en la línea y «✕ Marca».`, 'info');
      }
    }
  }
  // Si el giro quedo en el grupo que trae perno y tuerca, pasa al perno
  function toBolt(e) {
    const bolt = e.anim?.spin?.mode === 'screw' && boltInside(app.sceneObjects, e);
    if (!bolt) return;
    (bolt.anim || (bolt.anim = { keys: [] })).spin = e.anim.spin;
    bolt.anim.len = len;
    delete e.anim.spin;
    if (app.selectedId() === e.id) app.select(bolt.id);
  }
  // Enroscar: gira y avanza; 'step' es el movimiento en el espacio del padre
  function shift(mesh, step) {
    mesh.updateMatrix();
    step.clone().multiply(mesh.matrix).decompose(mesh.position, mesh.quaternion, mesh.scale);
    mesh.updateMatrixWorld(true);
  }
  function wind() {
    const motors = spinners().filter((e) => e.anim.spin.mode !== 'screw');
    driven = buildTrain(app.sceneObjects, motors.filter((e) => e.mesh.isMesh)); // con todo quieto
    const turned = new Map(), side = new Map(); // cuanto lleva cada motor y hacia donde
    motors.forEach((e) => {
      if (driven.has(e)) side.set(e, Math.sign(shapeOf(e).axis.clone().transformDirection(e.mesh.matrixWorld).dot(worldAxis(e))) || 1);
    });
    spinners().forEach((entry) => {
      if (entry.anim.spin.mode === 'screw') {
        const world = screwMatrix(app.sceneObjects, entry, time, screwOpts(entry)); // sin vueltas: al repetir, desde el comienzo
        if (world) move(entry, world);
        return;
      }
      const shape = shapeOf(entry), c = pivotOf(entry, shape), angle = angleOf(entry, shape);
      const turn = new THREE.Quaternion().setFromAxisAngle(shape.axis, angle);
      turned.set(entry, angle);
      layer(entry.mesh, c, turn, false);
      spun.set(entry.id, { entry, c, turn });
    });
    // los engranajes que toca: al reves y segun sus dientes
    driven.forEach((link, entry) => {
      if (entry === link.driver || entry.anim?.spin) return;
      for (let p = app.sceneObjects.get(entry.parentId); p; p = app.sceneObjects.get(p.parentId)) {
        if (driven.has(p) || p.anim?.spin) return; // ya lo lleva lo de arriba
      }
      if (pushRoot(entry)) return; // lo mueve el choque
      move(entry, gearMatrix(link, turned.get(link.driver) * side.get(link.driver)));
    });
  }
  // ---------------------------------------------------------------- empujar
  const solidMesh = (e) => {
    const m = e.mesh;
    if (!m.isMesh || !m.geometry?.attributes.position?.count || NO_HIT.includes(e.kind) || !(m.layers.mask & 1)) return false;
    for (let p = m; p; p = p.parent) if (!p.visible) return false;
    return true;
  };
  // En un clonador (una cadena) cada aro va suelto; lo demas, cada copia entera
  function linkOf(e, root) {
    if (isRing(THREE, e.mesh.geometry)) return e;
    for (let p = e; p && p !== root; p = app.sceneObjects.get(p.parentId)) {
      if (app.sceneObjects.get(p.parentId)?.clonerChildIds) return p;
    }
    return root;
  }
  // con todo quieto: si nada cambio, sirve lo calculado
  function signature() {
    let sig = String(len);
    entries().forEach((e) => {
      e.mesh.updateWorldMatrix(true, false);
      const g = e.mesh.geometry;
      sig += `|${e.id},${e.mesh.visible},${e.mesh.matrixWorld.elements.map((n) => n.toFixed(2))},${g?.uuid},${e._rig ? '' : g?.attributes.position?.version},${e.anim ? JSON.stringify(e.anim) : ''}`;
    });
    return sig;
  }
  // todo el tiempo de una vez: primero por donde va lo que se mueve, despues la fisica
  function ensureBake() {
    if (baking || !physicsReady()) return;
    if (!pushers().length) { baked = null; return; }
    const was = { time, lap, hand };
    baking = true;
    try {
      unpose();
      const sig = signature();
      if (baked && baked.sig === sig) return;
      hand = null;
      lap = 0;
      const list = pushers(), solids = entries().filter(solidMesh);
      const units = new Map(), others = [], chains = new Set(list.filter((root) => subtree(root).some((e) => e.clonerChildIds)));
      const ringData = (e) => (e.kind === 'torus' && e.primParams ? { radius: e.primParams.radius, tube: e.primParams.tube } : null);
      solids.forEach((e) => {
        const root = pushRoot(e), ring = ringData(e);
        if (!root) return others.push({ e, ring, geometry: e.mesh.geometry, frames: [] });
        const unit = chains.has(root) ? linkOf(e, root) : root;
        if (!units.has(unit)) units.set(unit, []);
        units.get(unit).push({ geometry: e.mesh.geometry, matrix: e.mesh.matrixWorld.clone(), ring });
      });
      const moving = [...units.keys()], parts = moving.map((unit) => ({ parts: units.get(unit) }));
      const rest = moving.map((e) => { e.mesh.updateWorldMatrix(true, false); return e.mesh.matrixWorld.clone(); });
      const frames = Math.round(len * FPS) + 1;
      for (let f = 0; f < frames; f++) {
        time = f / FPS;
        if (f) pose();
        others.forEach((o) => { o.e.mesh.updateWorldMatrix(true, false); o.frames.push(o.e.mesh.matrixWorld.clone()); });
      }
      unpose();
      const moved = simulate({ THREE, bodies: parts, others, frames, fps: FPS });
      baked = { sig, tracks: moving.map((entry, i) => ({ entry, rest: rest[i], frames: moved[i] })) };
    } catch (error) {
      console.error('Empujar:', error);
      baked = null;
      app.showToast('No pude calcular el empuje de estas piezas.', 'error');
    } finally {
      time = was.time; lap = was.lap; hand = was.hand;
      baking = false;
    }
  }
  const depth = (e) => { let n = 0; while (e && e.parentId != null) { e = app.sceneObjects.get(e.parentId); n++; } return n; };
  // poner cada pieza empujada donde quedo en este segundo
  function pushLayer() {
    if (baking || hand || !baked) return;
    [...baked.tracks].sort((a, b) => depth(a.entry) - depth(b.entry)).forEach(({ entry, rest, frames }) => {
      if (app.sceneObjects.get(entry.id) !== entry || !pushRoot(entry)) return;
      const at = Math.min(frames.length - 1, Math.max(0, time * FPS)), i = Math.floor(at), j = Math.min(frames.length - 1, i + 1);
      const p = [new THREE.Vector3(), new THREE.Vector3()], q = [new THREE.Quaternion(), new THREE.Quaternion()], k = new THREE.Vector3();
      [i, j].forEach((n, x) => frames[n].clone().multiply(rest).decompose(p[x], q[x], k));
      entry.mesh.updateWorldMatrix(true, false);
      const target = new THREE.Matrix4().compose(p[0].lerp(p[1], at - i), q[0].slerp(q[1], at - i), k);
      move(entry, target.multiply(entry.mesh.matrixWorld.clone().invert()));
    });
  }
  // el motor de fisica se carga recien cuando hace falta
  function withPhysics(then) {
    loadPhysics().then(then, (error) => {
      console.error('Empujar:', error);
      app.showToast('No pude cargar la física (revisa la conexión y vuelve a probar).', 'error');
    });
  }
  const needsPhysics = () => !physicsReady() && pushers().length > 0;

  // poner un movimiento del mundo encima de la pieza
  function move(entry, world) {
    entry.mesh.parent.updateWorldMatrix(true, false);
    const up = entry.mesh.parent.matrixWorld;
    const step = up.clone().invert().multiply(world).multiply(up);
    shift(entry.mesh, step);
    spun.set(entry.id, { entry, step });
  }

  // ---------------------------------------------------------------- camino
  // La forma de la curva, en 160 tramos iguales desde su primer punto
  function sampleCurve(curve, reverse) {
    const raw = curve.points();
    if (reverse) raw.reverse();
    const at = [0];
    for (let i = 1; i < raw.length; i++) at.push(at[i - 1] + raw[i].distanceTo(raw[i - 1]));
    const total = at[at.length - 1];
    if (!(total > 1e-3)) return null;
    let k = 0;
    const pts = Array.from({ length: 161 }, (_, i) => {
      const want = (total * i) / 160;
      while (k < raw.length - 2 && at[k + 1] < want) k++;
      const f = clamp01((want - at[k]) / (at[k + 1] - at[k] || 1));
      return raw[k].clone().lerp(raw[k + 1], f);
    });
    const start = pts[0].clone();
    return { start, pts: pts.map((p) => p.sub(start).toArray().map((v) => Math.round(v * 100) / 100)) };
  }

  // si editaron la curva, el camino la sigue (si la borraron, queda el ultimo)
  function refreshPaths() {
    const moving = entries().filter((e) => e.anim && e.anim.path);
    if (!moving.length) return;
    const curves = app.curves();
    moving.forEach((e) => {
      const curve = curves.find((c) => c.id === e.anim.path.id);
      const fresh = curve && sampleCurve(curve, e.anim.path.rev);
      if (fresh) e.anim.path.pts = fresh.pts;
    });
  }

  // ---- quieta <-> en el segundo t ----
  function unpose() {
    unwind();
    posed.forEach(({ entry, rest }) => { if (app.sceneObjects.get(entry.id) === entry) write(entry.mesh, rest); });
    posed.clear();
    poses.forEach(({ entry, rest }) => { if (app.sceneObjects.get(entry.id) === entry) app.setPose(entry, rest); });
    poses.clear();
  }

  function pose() {
    if (!playing && !frozen && !baking) ensureBake();
    unwind();
    if (!playing) refreshPaths(); // reproduciendo la curva no cambia
    const list = roots();
    // primero los huesos (con la figura quieta) y despues se mueve entera
    list.forEach((root) => {
      const body = bodyOf(root);
      if (!body) return;
      if (!poses.has(body.id)) poses.set(body.id, { entry: body, rest: app.getPose(body), shown: app.getPose(body) });
    });
    posed.forEach(({ entry, rest }) => write(entry.mesh, rest));
    list.forEach((entry) => {
      if (!posed.has(entry.id)) posed.set(entry.id, { entry, rest: restOf(entry), shown: read(entry.mesh) });
    });
    poses.forEach((state) => {
      const root = rootOf(state.entry);
      app.setPose(state.entry, poseAt(state.entry, root, time) || state.rest);
      state.shown = app.getPose(state.entry);
    });
    posed.forEach((state) => {
      if (hasMotion(state.entry.anim) && state.entry.anim.spin?.mode !== 'screw') write(state.entry.mesh, evaluate(state.entry.anim, state.rest, time));
      state.shown = read(state.entry.mesh);
    });
    wind();
    pushLayer();
  }

  // Lo que el usuario movio en este segundo queda como marca
  function capture() {
    if (!posed.size && !poses.size) return;
    if (playing) return;
    const turning = spun.size > 0;
    unwind();
    const put = (list, mark) => {
      const i = list.findIndex((k) => Math.abs(k.t - time) < SNAP);
      if (i >= 0) list[i] = { ...mark, t: list[i].t };
      else list.push(mark);
      list.sort((a, b) => a.t - b.t);
    };
    posed.forEach((state) => {
      const { entry, rest } = state;
      if (app.sceneObjects.get(entry.id) !== entry || entry.parentId != null) { posed.delete(entry.id); return; }
      const now = read(entry.mesh);
      if (same(now, state.shown)) return;
      const anim = entry.anim || (entry.anim = { keys: [] });
      anim.len = len;
      // la marca es lo que falta sobre lo que ya pone el salto
      const base = evaluate({ jump: anim.jump }, rest, time);
      const s = now.s.clone().divide(base.s);
      const dq = now.q.clone().multiply(base.q.clone().invert()).normalize();
      put(anim.keys || (anim.keys = []), { t: time, p: now.p.clone().sub(base.p).toArray(), q: dq.toArray(), s: s.toArray() });
      state.shown = now;
      renderTrack();
    });
    poses.forEach((state) => {
      const now = app.getPose(state.entry);
      if (JSON.stringify(now) === JSON.stringify(state.shown)) return;
      const anim = state.entry.anim || (state.entry.anim = { keys: [] });
      anim.len = len;
      const root = rootOf(state.entry);
      if (root.anim && root.anim.move) delete root.anim.move;
      put(anim.poses || (anim.poses = []), { t: time, pose: now });
      state.shown = now;
      renderTrack();
    });
    if (turning) { wind(); pushLayer(); }
  }

  function goto(t, keepPosed = false) {
    time = Math.min(len, Math.max(0, t));
    if (!keepPosed) { hand = null; lap = 0; }
    if (time <= 1e-6 && !keepPosed) { time = 0; unpose(); } else pose();
    updateHead();
    app.refresh();
  }

  function stop() {
    if (!playing) return;
    playing = false;
    playBtn.textContent = '▶ Ver';
    goto(time);
  }

  function play() {
    if (playing) return stop();
    if (needsPhysics()) { app.showToast('Cargando la física…', 'info'); return withPhysics(play); }
    capture();
    if (!animated()) return app.showToast('Todavía no hay movimiento: toca 🦘 Saltar o 🔁 Girar, o elige un segundo y mueve la figura.', 'info');
    if (time >= len - 0.02) time = 0;
    // desde el segundo 0 los motores tambien parten de cero
    if (time === 0) { unpose(); lap = 0; fitLen(); warnMarks(); }
    ensureBake();
    playing = true;
    last = performance.now();
    playBtn.textContent = '■ Parar';
    goto(time, true);
  }

  // ---------------------------------------------------------------- panel
  const panel = document.createElement('div');
  panel.id = 'animPanel';
  panel.innerHTML = `
    <div class="row">
      <button data-a="start" title="Volver al segundo 0">⏮</button>
      <button data-a="play">▶ Ver</button>
      <span class="time" data-time>0.0 s</span>
      <label>Dura <select data-len><option value="3">3 s</option><option value="5" selected>5 s</option><option value="8">8 s</option><option value="12">12 s</option><option value="20">20 s</option><option value="30">30 s</option></select></label>
      <button data-a="jump" class="main">🦘 Saltar</button>
      <button data-a="spin" class="main" title="Vueltas de 360° a lo elegido">🔁 Girar</button>
      <button data-a="demo" title="Arma un motor con engranajes para probar">⚙️ Ejemplo</button>
      <button data-a="path" class="main" title="Seguir un camino dibujado con curva">🛣️ Camino</button>
      <button data-a="push" title="Lo elegido pesa: cae y lo empuja lo que se mueve">🤜 Se puede empujar</button>
      <label data-rig>Movimiento <select data-move></select></label>
      <button data-a="delkey" title="Borrar la marca de este segundo">✕ Marca</button>
      <button data-a="clear" title="Quitar todo el movimiento de la figura elegida">Quitar animación</button>
      <span class="grow"></span>
      <button data-a="video">🎬 Guardar video</button>
      <button data-a="glb">📦 GLB</button>
      <button data-a="close" title="Cerrar">✕</button>
    </div>
    <div id="animTrack"></div>
    <div class="row" data-jumprow>
      <span>Saltos</span><button data-a="less">−</button><b data-hops>2</b><button data-a="more">+</button>
      <label>Alto <input type="range" data-nobox data-j="h" min="0" max="1000" step="5"></label>
      <label>Lento <input type="range" data-nobox data-j="air" min="0.35" max="1.8" step="0.05"></label>
      <label>Aplastón <input type="range" data-nobox data-j="squash" min="0" max="1" step="0.05"></label>
      <button data-a="face">Mirar hacia donde salta</button>
      <button data-a="nojump">Quitar salto</button>
    </div>
    <div class="row" data-pathrow>
      <label>Camino <select data-curve></select></label>
      <button data-a="draw">✏️ Dibujar otro</button>
      <button data-a="quarter" title="Si no mira hacia donde avanza">↻ Girar la figura 90°</button>
      <button data-a="back">↔ Partir del otro extremo</button>
      <button data-a="nopath">Quitar camino</button>
    </div>
    <div class="row" data-spinrow>
      <b data-spinname></b>
      <select data-mode title="Cómo gira"><option value="spin">Vueltas solas</option><option value="roll">Rueda al avanzar</option><option value="screw">Se enrosca (gira y avanza)</option><option value="swing">Sube y baja (pala)</option></select>
      <label data-maxrow>Hasta <input type="range" data-nobox data-max min="5" max="150" step="5"> <span data-maxtext></span></label>
      <label>Gira desde <select data-pivot><option value="center">Su centro</option><option value="a">Una punta</option><option value="b">La otra punta</option></select></label>
      <label>Mover a mano <input type="range" data-nobox data-hand min="-180" max="180" step="1"></label>
      <button data-a="loop" title="Al llegar al final sigue girando">🔁 Sin parar</button>
      <label data-speedrow>Velocidad <input type="range" data-nobox data-speed min="0.25" max="3" step="0.25"> <span data-speedtext></span></label>
      <button data-a="reverse">↔ Al revés</button>
      <label>Eje <select data-axis><option value="auto">Automático</option><option value="x">X</option><option value="y">Y</option><option value="z">Z</option></select></label>
      <button data-a="twins"></button>
      <button data-a="nospin">Quitar giro</button>
      <button data-a="seat" title="Centrado y derecho frente al agujero más cercano, con el hilo calzado si tiene rosca">🔩 Calzar en el agujero</button>
    </div>
    <div class="row" data-gearrow>
      <b data-gearname></b>
      <button data-a="gear10">➕ Engranaje chico</button>
      <button data-a="gear20">➕ Engranaje grande</button>
      <button data-a="join">🧲 Juntar con el más cercano</button>
    </div>
    <div class="row grow" data-hint></div>`;
  app.wrap.appendChild(panel);
  const track = panel.querySelector('#animTrack');
  const playBtn = panel.querySelector('[data-a=play]');
  const lenSel = panel.querySelector('[data-len]');
  const moveSel = panel.querySelector('[data-move]');
  const hint = panel.querySelector('[data-hint]');
  ['pointerdown', 'pointerup', 'wheel', 'dblclick'].forEach((n) => panel.addEventListener(n, (e) => e.stopPropagation()));

  const openBtn = document.createElement('button');
  openBtn.className = 'vp-pill-btn';
  openBtn.textContent = '🎞️ Animar';
  openBtn.title = 'Línea de tiempo: mover, saltar y guardar video';
  app.bar.appendChild(openBtn);

  // ---- la guia del salto en la escena ----
  const marks = new THREE.Group();
  marks.userData.isEditorOverlay = true;
  marks.visible = false;
  app.scene.add(marks);
  const line = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xff9f1a, depthTest: false, transparent: true }));
  line.renderOrder = 30;
  line.frustumCulled = false;
  line.raycast = () => {};
  marks.add(line);
  const road = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x6fd3ff, depthTest: false, transparent: true }));
  road.renderOrder = 30;
  road.frustumCulled = false;
  road.raycast = () => {};
  marks.add(road);
  const ballGeo = new THREE.SphereGeometry(1, 16, 12);
  const ball = (color) => {
    const m = new THREE.Mesh(ballGeo, new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true }));
    m.renderOrder = 31;
    m.raycast = () => {};
    marks.add(m);
    return m;
  };
  let balls = [];

  // el punto de apoyo de la figura quieta: de ahi sale la guia
  function footOf(root) {
    const state = posed.get(root.id);
    const rest = state ? state.rest : restOf(root);
    const base = root.mesh.parent.localToWorld(rest.p.clone());
    base.y -= rest.h0;
    return base;
  }

  function handles(root) {
    const j = root.anim.jump, foot = footOf(root), out = [];
    j.pts.forEach((p, i) => { if (i) out.push({ type: 'land', i, at: foot.clone().add(V(p)) }); });
    for (let i = 0; i < j.pts.length - 1; i++) {
      const at = V(j.pts[i]).add(V(j.pts[i + 1])).multiplyScalar(0.5).add(foot);
      at.y += j.h;
      out.push({ type: 'high', i, at });
    }
    return out;
  }

  function drawGuide() {
    const root = open && !playing && !fromVideo ? actor() : null;
    const j = root && root.anim && root.anim.jump, path = root && root.anim && root.anim.path;
    marks.visible = !!(j || path);
    road.visible = !!path;
    line.visible = !!j;
    if (!marks.visible) return;
    const foot = footOf(root), pts = [];
    if (path) {
      const state = posed.get(root.id), rest = state ? state.rest : restOf(root);
      const from = foot.clone().add(new THREE.Vector3(rest.cx, 0, rest.cz));
      road.geometry.dispose();
      road.geometry = new THREE.BufferGeometry().setFromPoints(path.pts.map((p) => V(p).add(from)));
    }
    if (!j) { balls.forEach((b) => { b.visible = false; }); return; }
    for (let i = 0; i < j.pts.length - 1; i++) {
      for (let k = 0; k <= 24; k++) {
        const a = k / 24, p = V(j.pts[i]).lerp(V(j.pts[i + 1]), a).add(foot);
        p.y += j.h * 4 * a * (1 - a);
        pts.push(p);
      }
    }
    if (line.geometry.attributes.position && line.geometry.attributes.position.count === pts.length) line.geometry.setFromPoints(pts);
    else { line.geometry.dispose(); line.geometry = new THREE.BufferGeometry().setFromPoints(pts); }
    const list = [{ type: 'start', at: foot }, ...handles(root)];
    while (balls.length < list.length) balls.push(ball(0xffffff));
    balls.forEach((b, i) => {
      const h = list[i];
      b.visible = !!h;
      if (!h) return;
      b.position.copy(h.at);
      b.material.color.setHex(h.type === 'land' ? 0xff9f1a : h.type === 'high' ? 0x6fd3ff : 0xffffff);
      b.scale.setScalar(app.mmPerPx(h.at) * (h.type === 'start' ? 5 : 10));
    });
  }

  // arrastrar los puntos (con dedo, lapiz o mouse)
  app.wrap.addEventListener('pointerdown', (e) => {
    if (!open || playing || dragging || e.button > 0 || e.target !== app.canvas) return;
    const root = actor(), j = root && root.anim && root.anim.jump;
    if (!j) return;
    let best = null, dist = 26;
    handles(root).forEach((h) => {
      const s = app.screenOf(h.at);
      if (!s) return;
      const d = Math.hypot(s.x - e.clientX, s.y - e.clientY);
      if (d < dist) { dist = d; best = h; }
    });
    if (!best) return;
    e.stopPropagation();
    e.preventDefault();
    if (time) goto(0);
    const id = e.pointerId, foot = footOf(root);
    const h0 = j.h, y0 = e.clientY, perPx = app.mmPerPx(best.at);
    dragging = best;
    app.holdView(true);
    const move = (ev) => {
      if (ev.pointerId !== id) return;
      if (best.type === 'high') j.h = Math.max(0, h0 + (y0 - ev.clientY) * perPx);
      else {
        const p = app.onFloor(ev.clientX, ev.clientY, best.at.y);
        if (!p) return;
        j.pts[best.i] = [p.x - foot.x, app.heightUnder(p, root, foot) - foot.y, p.z - foot.z];
      }
      syncJumpRow();
    };
    const done = (ev) => {
      if (ev.pointerId !== id) return;
      window.removeEventListener('pointermove', move, true);
      window.removeEventListener('pointerup', done, true);
      window.removeEventListener('pointercancel', done, true);
      dragging = null;
      app.holdView(false);
      app.save();
    };
    window.addEventListener('pointermove', move, true);
    window.addEventListener('pointerup', done, true);
    window.addEventListener('pointercancel', done, true);
  }, { capture: true });

  // ---- linea de tiempo ----
  let headEl = null;
  function updateHead() {
    if (headEl) headEl.style.left = (time / len) * 100 + '%';
    panel.querySelector('[data-time]').textContent = time.toFixed(1) + ' s';
    const k = keyHere();
    panel.querySelector('[data-a=delkey]').style.display = k ? '' : 'none';
    track.querySelectorAll('.key').forEach((el) => el.classList.toggle('on', Math.abs(+el.dataset.t - time) < SNAP));
  }

  const keyLists = (root) => (root ? [root.anim && root.anim.keys, ...subtree(root).map((e) => e.anim && e.anim.poses)].filter(Boolean) : []);
  const keyTimes = (root) => Array.from(new Set(keyLists(root).flatMap((l) => l.map((k) => k.t)))).sort((a, b) => a - b);
  const keyHere = () => keyTimes(actor()).find((t) => Math.abs(t - time) < SNAP) != null;

  function retime(root, from, to) {
    keyLists(root).forEach((list) => {
      const k = list.find((x) => Math.abs(x.t - from) < SNAP);
      if (!k) return;
      k.t = to;
      list.sort((a, b) => a.t - b.t);
    });
  }

  function renderTrack() {
    track.textContent = '';
    const div = (cls, left, parent = track) => {
      const d = document.createElement('div');
      d.className = cls;
      d.style.left = (left / len) * 100 + '%';
      parent.appendChild(d);
      return d;
    };
    const every = len > 12 ? 5 : 1;
    for (let s = 0; s < len; s += every) div('tick', s).innerHTML = `<span>${s}s</span>`;
    const root = actor(), j = root && root.anim && root.anim.jump;
    if (j) for (let i = 0; i < j.pts.length - 1; i++) div('hop', i * j.air).style.width = `calc(${(j.air / len) * 100}% - 2px)`;
    keyTimes(root).forEach((t) => { const k = div('key', t); k.dataset.t = t; });
    headEl = div('head', time);
    updateHead();
  }

  track.addEventListener('pointerdown', (e) => {
    if (e.button > 0) return;
    e.preventDefault();
    stop();
    capture();
    const id = e.pointerId, root = actor(), x0 = e.clientX;
    let key = e.target.classList.contains('key') ? +e.target.dataset.t : null, moved = false;
    const at = (ev) => {
      const r = track.getBoundingClientRect();
      return Math.round(clamp01((ev.clientX - r.left) / r.width) * len * 10) / 10;
    };
    track.setPointerCapture(id);
    if (key == null) goto(at(e)); else goto(key);
    const move = (ev) => {
      if (ev.pointerId !== id) return;
      if (key == null) return goto(at(ev));
      if (!moved && Math.abs(ev.clientX - x0) < 6) return;
      moved = true;
      const to = Math.max(0.1, at(ev));
      if (keyTimes(root).some((t) => Math.abs(t - key) >= SNAP && Math.abs(t - to) < SNAP)) return;
      unpose();
      retime(root, key, to);
      key = to;
      goto(to);
      renderTrack();
    };
    const done = (ev) => {
      if (ev.pointerId !== id) return;
      track.removeEventListener('pointermove', move);
      track.removeEventListener('pointerup', done);
      track.removeEventListener('pointercancel', done);
      if (moved) app.save();
      sync();
    };
    track.addEventListener('pointermove', move);
    track.addEventListener('pointerup', done);
    track.addEventListener('pointercancel', done);
  });

  function setLength(v) {
    len = v;
    if (![...lenSel.options].some((o) => +o.value === v)) lenSel.add(new Option(v.toFixed(1) + ' s', v));
    lenSel.value = String(v);
    entries().forEach((e) => { if (e.anim) e.anim.len = v; });
  }

  function syncJumpRow() {
    const root = actor(), j = root && root.anim && root.anim.jump;
    panel.querySelector('[data-jumprow]').style.display = j ? '' : 'none';
    if (!j) return;
    panel.querySelector('[data-hops]').textContent = j.pts.length - 1;
    panel.querySelectorAll('[data-j]').forEach((i) => {
      if (i.dataset.j === 'h') i.max = Math.max(1000, Math.ceil(j.h * 1.5));
      i.value = j[i.dataset.j];
    });
    panel.querySelector('[data-a=face]').classList.toggle('on', !!j.face);
  }

  // Lo elegido y sus compañeras de giro (las que se pusieron juntas)
  const picked = () => app.selectionIds().map((id) => app.sceneObjects.get(id)).filter((e) => e && !app.isLight(e.kind) && !['spline', 'camera'].includes(e.kind));
  function spinSet() {
    const chosen = picked().filter((e) => e.anim && e.anim.spin), groups = new Set(chosen.map((e) => e.anim.spin.g));
    return { chosen, all: spinners().filter((e) => groups.has(e.anim.spin.g)) };
  }
  // otras piezas con el mismo nombre de pila ("Rueda ...") en el mismo grupo
  const word = (e) => app.nameOf(e).trim().split(/[\s_.(]+/)[0].toLowerCase();
  function twinsOf(e) {
    if (e.parentId == null) return [];
    return entries().filter((x) => x.id !== e.id && x.parentId === e.parentId && word(x) === word(e) && !(x.anim && x.anim.spin) && !app.follows(x));
  }

  const gearPicked = () => picked().find((e) => e.mesh.isMesh && isGear(e));
  function syncGearRow() {
    const e = gearPicked();
    panel.querySelector('[data-gearrow]').style.display = e ? '' : 'none';
    if (e) panel.querySelector('[data-gearname]').textContent = `Engranaje de ${teethOf(e)} dientes`;
  }
  function gearAction(a) {
    stop();
    capture();
    goto(0);
    if (a === 'demo') {
      app.select(app.motorDemo());
      return addSpin();
    }
    const e = gearPicked();
    if (!e) return;
    if (a === 'join') {
      if (!joinNearest(app, e)) return app.showToast('No hay otro engranaje mirando para el mismo lado.', 'info');
      app.select(e.id);
    } else app.select(addNext(app, e, a === 'gear10' ? 10 : 20).id);
    app.save();
    sync();
  }

  function seat() {
    stop();
    capture();
    goto(0);
    unpose();
    const result = seatScrew(app.sceneObjects, spinSet().chosen[0] || picked()[0]);
    app.showToast(result.text, result.ok ? 'success' : 'info');
    if (result.ok) app.save();
    sync();
  }

  function syncSpinRow() {
    syncGearRow();
    const { chosen, all } = spinSet();
    panel.querySelector('[data-a=seat]').style.display = chosen.some((e) => e.anim.spin.mode === 'screw') ? '' : 'none';
    panel.querySelector('[data-spinrow]').style.display = chosen.length ? '' : 'none';
    if (!chosen.length) return;
    const first = chosen[0], spin = first.anim.spin;
    panel.querySelector('[data-spinname]').textContent = all.length > 1 ? `Giran ${all.length} piezas` : 'Gira: ' + app.nameOf(first);
    panel.querySelector('[data-mode]').value = spin.mode;
    panel.querySelector('[data-axis]').value = spin.axis;
    panel.querySelector('[data-axis]').parentNode.style.display = spin.mode === 'screw' ? 'none' : '';
    panel.querySelector('[data-speed]').value = spin.speed;
    panel.querySelector('[data-speedtext]').textContent = `${spin.speed} ${spin.speed === 1 ? 'vuelta' : 'vueltas'} por s`;
    panel.querySelector('[data-speedrow]').style.display = spin.mode !== 'roll' ? '' : 'none';
    const turns = spin.mode === 'spin' || spin.mode === 'swing';
    panel.querySelector('[data-maxrow]').style.display = spin.mode === 'swing' ? '' : 'none';
    panel.querySelector('[data-max]').value = spin.max || 45;
    panel.querySelector('[data-maxtext]').textContent = `${spin.max || 45}°`;
    panel.querySelector('[data-pivot]').parentNode.style.display = turns ? '' : 'none';
    panel.querySelector('[data-pivot]').value = spin.pivot || 'center';
    const bar = panel.querySelector('[data-hand]');
    bar.parentNode.style.display = turns ? '' : 'none';
    bar.min = spin.mode === 'swing' ? -(spin.max || 45) : -180;
    bar.max = spin.mode === 'swing' ? spin.max || 45 : 180;
    bar.value = hand ? hand.deg : 0;
    panel.querySelector('[data-a=loop]').classList.toggle('on', loop);
    const extra = [...driven].filter(([e, l]) => all.includes(l.driver) && !(e.anim && e.anim.spin)).length;
    if (extra > 0) panel.querySelector('[data-spinname]').textContent += ` · mueve ${extra} más`;
    if ([...driven.values()].some((l) => l.jam)) panel.querySelector('[data-spinname]').textContent += ' · ⚠️ trabado';
    panel.querySelector('[data-a=reverse]').classList.toggle('on', spin.dir < 0);
    const more = twinsOf(first).length;
    const twins = panel.querySelector('[data-a=twins]');
    twins.style.display = more ? '' : 'none';
    twins.textContent = `＋ Las otras «${app.nameOf(first).trim().split(/[\s_.(]+/)[0]}» (${more})`;
  }

  function changeSpin(change) {
    stop();
    capture();
    goto(0);
    const all = spinSet().all;
    all.forEach((e) => change(e.anim.spin, e));
    all.forEach(toBolt);
    if (all.some((e) => e.anim?.spin?.mode === 'screw') || spinners().some((e) => e.anim.spin.mode === 'screw')) onceOnly();
    fitLen();
    app.save();
    sync();
  }

  // marcar o desmarcar lo elegido como empujable
  function togglePush() {
    stop();
    capture();
    goto(0);
    // tocar un eslabon de un clonador marca la cadena entera
    const whole = (e) => {
      for (let p = e; p; p = app.sceneObjects.get(p.parentId)) if (p.clonerChildIds) e = p;
      return e;
    };
    const list = [...new Set(picked().map(whole))];
    if (!list.length) return app.showToast('Primero toca la pieza que quieres que se pueda empujar (o su grupo).', 'info');
    if (list.every((e) => pushRoot(e))) {
      list.forEach((e) => { const root = pushRoot(e); if (root) delete root.anim.push; });
      app.save();
      sync();
      return app.showToast('Ya no se puede empujar: se queda firme.', 'info');
    }
    list.forEach((e) => {
      subtree(e).forEach((x) => { if (x.anim) delete x.anim.push; });
      const anim = e.anim || (e.anim = { keys: [] });
      anim.len = len;
      anim.push = true;
      delete anim.spin; // lo mueve el choque, no un motor
    });
    app.save();
    sync();
    const moves = spinners().length || entries().some((e) => hasMotion(e.anim));
    app.showToast(moves ? 'Listo: pesa y se puede empujar.' : 'Listo: al tocar ▶ Ver cae con su peso. Para empujarla, pon algo en 🔁 Girar o muévelo en la línea.', 'success');
    withPhysics(() => { if (moves && !playing) { goto(0); play(); } });
  }
  function syncPush() {
    const list = picked();
    panel.querySelector('[data-a=push]').classList.toggle('on', !!list.length && list.every((e) => pushRoot(e) || subtreeHasPush(e)));
  }
  const subtreeHasPush = (e) => { let p = e; while (p.parentId != null) p = app.sceneObjects.get(p.parentId); return subtree(p).some((x) => x.clonerChildIds && x.anim?.push); };

  function addSpin() {
    stop();
    capture();
    goto(0);
    let list = picked();
    if (!list.length) return app.showToast('Primero toca la pieza que va a girar (una rueda, por ejemplo).', 'info');
    list = list.map((e) => (e.anim && e.anim.spin ? e : boltInside(app.sceneObjects, e) || e));
    if (list.every((e) => e.anim && e.anim.spin)) {
      // tenia «Vueltas solas» y ya esta metido en su agujero: se enrosca
      const stuck = list.filter((e) => e.anim.spin.mode === 'spin' && (boltInside(app.sceneObjects, e) || (screwable(app.sceneObjects, e) && screwedIn(app.sceneObjects, e))));
      stuck.forEach((e) => { e.anim.spin.mode = 'screw'; toBolt(e); });
      if (stuck.length) { onceOnly(); app.save(); sync(); }
      return play();
    }
    const g = 1 + spinners().reduce((m, e) => Math.max(m, e.anim.spin.g || 0), 0);
    list.forEach((e) => {
      if (e.anim && e.anim.spin) return;
      const anim = e.anim || (e.anim = { keys: [] });
      anim.len = len;
      // si la figura ya avanza, la rueda rueda con ella
      anim.spin = { mode: e.parentId != null && hasMotion(rootOf(e).anim) ? 'roll' : screwable(app.sceneObjects, e) ? 'screw' : 'spin', speed: 1, dir: 1, axis: 'auto', g };
    });
    onceOnly();
    fitLen();
    app.save();
    sync();
    play();
  }

  panel.querySelector('[data-mode]').addEventListener('change', (ev) => changeSpin((s, e) => {
    s.mode = ev.target.value;
    if (s.mode !== 'swing' || s.axis !== 'auto') return;
    // una pala sube y baja: eje acostado, cruzado a su lado largo, desde una punta
    const size = localBox(e).getSize(new THREE.Vector3()).multiply(e.mesh.getWorldScale(new THREE.Vector3()));
    s.axis = Math.abs(size.x) >= Math.abs(size.z) ? 'z' : 'x';
    s.pivot = s.pivot || 'a';
  }));
  panel.querySelector('[data-axis]').addEventListener('change', (ev) => changeSpin((s) => { s.axis = ev.target.value; }));
  panel.querySelector('[data-speed]').addEventListener('change', (ev) => changeSpin((s) => { s.speed = +ev.target.value; }));
  panel.querySelector('[data-max]').addEventListener('change', (ev) => changeSpin((s) => { s.max = +ev.target.value; }));
  panel.querySelector('[data-pivot]').addEventListener('change', (ev) => changeSpin((s) => { s.pivot = ev.target.value; }));
  panel.querySelector('[data-hand]').addEventListener('input', (ev) => {
    stop();
    const chosen = spinSet().chosen;
    if (!chosen.length) return;
    hand = { g: new Set(chosen.map((e) => e.anim.spin.g)), deg: +ev.target.value };
    pose();
    app.refresh();
  });

  let lastActor = null;
  function sync() {
    if (!open) return;
    const root = actor(), body = root && bodyOf(root), j = root && root.anim && root.anim.jump;
    lastActor = app.selectedId();
    syncJumpRow();
    syncPathRow();
    syncSpinRow();
    syncPush();
    panel.querySelector('[data-rig]').style.display = body ? '' : 'none';
    if (body) {
      const names = app.moveNames(body);
      moveSel.replaceChildren(new Option('El mío (marcas)', ''), ...names.map((n) => new Option(n, n)));
      moveSel.value = (root.anim && root.anim.move) || '';
    }
    panel.querySelector('[data-a=clear]').style.display = root && (hasMotion(root.anim) || keyLists(root).some((l) => l.length) || subtree(root).some((e) => e.anim && (e.anim.spin || e.anim.push))) ? '' : 'none';
    hint.textContent = !root ? 'Toca la figura que quieres mover.'
      : root.anim && root.anim.path ? (subtree(root).some((e) => e.anim && e.anim.spin) ? 'Toca ▶ Ver. Si mira hacia el lado equivocado, usa ↻ Girar la figura 90°.' : 'Para que las ruedas rueden: toca una rueda y 🔁 Girar.')
      : j ? 'Arrastra los puntos naranjos (dónde cae) y los celestes (qué tan alto).'
      : time === 0 ? '1) Toca un segundo en la línea. 2) Mueve o gira la figura. 3DPro rellena el resto. O toca 🦘 Saltar.'
      : 'Mueve o gira la figura: queda marcado en este segundo.';
    renderTrack();
    app.wrap.style.setProperty('--anim-h', panel.offsetHeight + 16 + 'px');
    document.body.style.setProperty('--anim-h', panel.offsetHeight + 16 + 'px');
  }

  // ---------------------------------------------------------------- camino (panel)
  let drawing = null; // { id de la figura, curvas que ya habia }

  // Deja la figura quieta en la partida del camino, mirando hacia donde sale
  function place(root, curve, reverse) {
    const road = sampleCurve(curve, reverse);
    if (!road) return false;
    const anim = root.anim || (root.anim = { keys: [] });
    const old = anim.path;
    delete anim.path;
    const box = app.worldBox(root), mid = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
    const headOf = (pts) => Math.atan2(pts[4][0], pts[4][2]);
    let turn;
    if (old) turn = headOf(road.pts) - headOf(old.pts); // sigue mirando igual respecto del camino
    else {
      // el lado largo queda a lo largo del camino, girando lo menos posible
      const long = size.x > size.z ? Math.PI / 2 : 0, gap = headOf(road.pts) - long;
      turn = Math.atan2(Math.sin(gap), Math.cos(gap));
      if (turn > Math.PI / 2) turn -= Math.PI;
      if (turn < -Math.PI / 2) turn += Math.PI;
    }
    spin90(root, mid, turn);
    root.mesh.position.x += road.start.x - mid.x;
    root.mesh.position.z += road.start.z - mid.z;
    root.mesh.updateMatrixWorld(true);
    anim.len = len;
    anim.path = { id: curve.id, pts: road.pts, rev: !!reverse };
    return true;
  }

  // gira la figura quieta alrededor de la vertical que pasa por `mid`
  function spin90(root, mid, angle) {
    const turn = new THREE.Quaternion().setFromAxisAngle(UP, angle);
    root.mesh.position.sub(mid).applyQuaternion(turn).add(mid);
    root.mesh.quaternion.premultiply(turn);
    root.mesh.updateMatrixWorld(true);
  }

  function attach(root, curve) {
    if (len < 8) setLength(8);
    delete (root.anim || {}).path;
    if (!place(root, curve, false)) return app.showToast('Esa curva es muy corta para ser un camino.', 'info');
    // las ruedas que ya giraban pasan a rodar
    subtree(root).forEach((e) => { if (e !== root && e.anim && e.anim.spin) e.anim.spin.mode = 'roll'; });
    app.save();
    app.select(root.id);
    frameRoad(root);
    sync();
    play();
  }

  function frameRoad(root) {
    const box = app.worldBox(root), path = box.clone();
    root.anim.path.pts.forEach((p) => path.union(box.clone().translate(V(p))));
    app.frame(path);
  }

  function draw(root) {
    drawing = { id: root.id, known: new Set(app.curves().map((c) => c.id)) };
    panel.classList.remove('on');
    app.drawPath();
    app.showToast('Dibuja el camino visto desde arriba y termina la curva: la figura la sigue sola.', 'info');
  }

  function addPath() {
    stop();
    capture();
    goto(0);
    const root = actorForJump();
    if (!root) return app.showToast('Primero toca la figura que va a andar.', 'info');
    if (root.anim && root.anim.path) return play();
    const curves = app.curves().filter((c) => rootOf(c.entry) !== root);
    if (!curves.length) return draw(root);
    attach(root, curves[curves.length - 1]);
  }

  // mientras se dibuja: en cuanto aparece la curva nueva, se le pone
  function watchDrawing() {
    if (!drawing) return;
    const curve = app.curves().find((c) => !drawing.known.has(c.id));
    const stillDrawing = app.editing();
    if (!curve && stillDrawing) return;
    const root = app.sceneObjects.get(drawing.id);
    drawing = null;
    panel.classList.add('on');
    app.endDraw();
    if (curve && root) attach(root, curve);
    else sync();
  }

  function editPath(change) {
    const root = actor();
    if (!root || !root.anim || !root.anim.path) return;
    stop();
    capture();
    goto(0);
    change(root, root.anim.path, app.curves());
    app.save();
    sync();
  }

  function syncPathRow() {
    const root = actor(), path = root && root.anim && root.anim.path;
    panel.querySelector('[data-pathrow]').style.display = path ? '' : 'none';
    if (!path) return;
    const sel = panel.querySelector('[data-curve]');
    sel.replaceChildren(...app.curves().map((c) => new Option(c.name, c.id)));
    sel.value = String(path.id);
  }

  panel.querySelector('[data-curve]').addEventListener('change', (ev) => editPath((root, path, curves) => {
    const curve = curves.find((c) => String(c.id) === ev.target.value);
    if (curve) place(root, curve, false);
  }));

  // Junta lo elegido en una sola figura si son varias piezas sueltas
  function actorForJump() {
    const picked = Array.from(new Set(app.selectionIds().map((id) => rootOf(app.sceneObjects.get(id))).filter(Boolean)));
    if (picked.length > 1) {
      const id = app.group(picked.map((e) => e.id));
      if (id != null) app.showToast('Junté las piezas en un grupo para que salten juntas.', 'info');
      return app.sceneObjects.get(id) || null;
    }
    if (picked.length) return picked[0];
    const list = roots().filter((e) => e.mesh.isMesh || subtree(e).length > 1).filter((e) => !['spline', 'camera'].includes(e.kind) && !app.isLight(e.kind));
    return list.length === 1 ? list[0] : actor();
  }

  function addJump() {
    stop();
    capture();
    goto(0);
    const root = actorForJump();
    if (!root) return app.showToast('Primero toca la figura que va a saltar.', 'info');
    if (root.anim && root.anim.jump) return play();
    const box = app.worldBox(root), size = box.getSize(new THREE.Vector3());
    const body = bodyOf(root);
    // hacia un lado de la pantalla, que se vea entero (el mono se gira solo)
    const dir = app.screenRight();
    dir.y = 0;
    if (dir.lengthSq() < 1e-6) dir.set(1, 0, 0);
    dir.normalize();
    const step = Math.max(size.x, size.z, 20) * 1.3, foot = footOf(root);
    const pts = [0, 1, 2].map((i) => {
      const p = foot.clone().addScaledVector(dir, step * i);
      return [p.x - foot.x, i ? app.heightUnder(p, root, foot) - foot.y : 0, p.z - foot.z];
    });
    const anim = root.anim || (root.anim = { keys: [] });
    delete anim.move;
    anim.jump = { pts, h: Math.round(Math.max(size.y * 0.9, 30)), air: 0.8, squash: 0.6, face: false };
    fit(anim.jump);
    // que se vea el recorrido entero
    const path = box.clone();
    pts.forEach((p) => path.union(box.clone().translate(V(p))));
    path.max.y += anim.jump.h;
    app.frame(path);
    app.save();
    app.select(root.id);
    sync();
    play();
  }

  // que la linea alcance para todos los saltos y el rebote final
  function fit(j) {
    const need = Math.ceil(jumpTime(j) + 0.8);
    if (need > len) setLength(need);
    else setLength(len);
  }

  function editJump(change) {
    const root = actor(), j = root && root.anim && root.anim.jump;
    if (!j) return;
    stop();
    goto(0);
    change(j, root);
    fit(j);
    app.save();
    sync();
  }

  panel.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const a = b.dataset.a;
    if (a === 'play') play();
    else if (a === 'start') { stop(); capture(); goto(0); sync(); }
    else if (a === 'jump') addJump();
    else if (a === 'spin') addSpin();
    else if (a === 'push') togglePush();
    else if (a === 'seat') seat();
    else if (a === 'demo' || a === 'join' || a === 'gear10' || a === 'gear20') gearAction(a);
    else if (a === 'loop') { loop = !loop; sync(); }
    else if (a === 'path') addPath();
    else if (a === 'draw') { stop(); capture(); goto(0); const root = actor(); if (root) draw(root); }
    else if (a === 'quarter') editPath((root) => { spin90(root, app.worldBox(root).getCenter(new THREE.Vector3()), Math.PI / 2); });
    else if (a === 'back') editPath((root, path, curves) => {
      const curve = curves.find((c) => c.id === path.id);
      if (curve) place(root, curve, !path.rev);
    });
    else if (a === 'nopath') editPath((root) => { delete root.anim.path; });
    else if (a === 'reverse') changeSpin((s) => { s.dir = -s.dir; });
    else if (a === 'nospin') changeSpin((s, x) => { delete x.anim.spin; });
    else if (a === 'twins') {
      stop();
      capture();
      goto(0);
      const first = spinSet().chosen[0];
      if (!first) return;
      twinsOf(first).forEach((x) => {
        const anim = x.anim || (x.anim = { keys: [] });
        anim.len = len;
        anim.spin = { ...first.anim.spin };
      });
      app.save();
      sync();
      play();
    }
    else if (a === 'close') close();
    else if (a === 'more') editJump((j, root) => {
      const n = j.pts.length, A = j.pts[n - 1], B = j.pts[n - 2], foot = footOf(root);
      const p = foot.clone().add(new THREE.Vector3(2 * A[0] - B[0], A[1], 2 * A[2] - B[2]));
      j.pts.push([p.x - foot.x, app.heightUnder(p, root, foot) - foot.y, p.z - foot.z]);
    });
    else if (a === 'less') editJump((j) => { if (j.pts.length > 2) j.pts.pop(); });
    else if (a === 'face') editJump((j) => { j.face = !j.face; });
    else if (a === 'nojump') editJump((j, root) => { delete root.anim.jump; });
    else if (a === 'delkey') {
      stop();
      const root = actor(), at = time;
      unpose();
      keyLists(root).forEach((list) => {
        const i = list.findIndex((k) => Math.abs(k.t - at) < SNAP);
        if (i >= 0) list.splice(i, 1);
      });
      goto(at);
      app.save();
      sync();
    } else if (a === 'clear') {
      stop();
      const root = actor();
      if (!root) return;
      goto(0);
      subtree(root).forEach((x) => { delete x.anim; });
      app.save();
      sync();
      app.showToast('Animación quitada (Ctrl+Z la devuelve).', 'info');
    } else if (a === 'video') {
      if (needsPhysics()) return withPhysics(() => b.click());
      stop(); capture(); goto(0);
      if (!animated()) return app.showToast('Todavía no hay movimiento que grabar.', 'info');
      app.saveVideo({ seconds: len });
    } else if (a === 'glb') {
      if (needsPhysics()) return withPhysics(() => b.click());
      stop(); capture(); goto(0);
      app.exportGLB();
    }
  });

  panel.querySelectorAll('[data-j]').forEach((input) => {
    input.addEventListener('input', () => {
      const root = actor(), j = root && root.anim && root.anim.jump;
      if (!j) return;
      stop();
      if (time) goto(0);
      j[input.dataset.j] = +input.value;
      fit(j);
      renderTrack();
    });
    input.addEventListener('change', () => { app.save(); sync(); });
  });

  lenSel.addEventListener('change', () => {
    stop();
    capture();
    setLength(+lenSel.value);
    goto(Math.min(time, len));
    app.save();
    sync();
  });

  moveSel.addEventListener('change', () => {
    const root = actor();
    if (!root) return;
    stop();
    capture();
    goto(0);
    const anim = root.anim || (root.anim = { keys: [] });
    anim.len = len;
    if (moveSel.value) anim.move = moveSel.value; else delete anim.move;
    app.save();
    sync();
    if (moveSel.value) play();
  });

  window.addEventListener('keydown', (e) => {
    if (!open || e.code !== 'Space' || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    play();
  }, { capture: true });

  function close() {
    drawing = null;
    stop();
    capture();
    goto(0);
    open = false;
    marks.visible = false;
    panel.classList.remove('on');
    openBtn.classList.remove('active');
    app.wrap.classList.remove('animating');
    document.body.classList.remove('animating');
  }

  openBtn.addEventListener('click', () => {
    if (open) return close();
    app.closeOthers();
    open = true;
    time = 0;
    setLength(sceneLength() || len);
    panel.classList.add('on');
    openBtn.classList.add('active');
    app.wrap.classList.add('animating');
    document.body.classList.add('animating');
    sync();
    sync(); // la altura del panel ya con todo puesto
    if (needsPhysics()) withPhysics(() => {});
  });

  // ---------------------------------------------------------------- GLB
  // Muestras de la animacion completa, con la escena quieta antes y despues
  function exportMotions() {
    if (!animated()) return null;
    goto(0);
    setLength(sceneLength() || len);
    ensureBake();
    const total = sceneLength() || len, n = Math.max(1, Math.round(total * FPS));
    const times = Array.from({ length: n + 1 }, (_, i) => (total * i) / n);
    // con huesos: lo que se mueve la figura entera y su pose en cada cuadro
    const units = roots().filter((r) => bodyOf(r)).map((root) => {
      const body = bodyOf(root);
      const rest = restOf(root);
      const poseList = times.map((t) => poseAt(body, root, t) || app.getPose(body));
      if (!hasMotion(root.anim) && poseList.every((p) => JSON.stringify(p) === JSON.stringify(poseList[0]))) return null;
      root.mesh.updateWorldMatrix(true, true);
      const inverse = root.mesh.matrixWorld.clone().invert();
      const deltas = times.map((t) => {
        if (!hasMotion(root.anim)) return new THREE.Matrix4();
        const v = evaluate(root.anim, rest, t);
        return new THREE.Matrix4().compose(v.p, v.q, v.s).premultiply(root.mesh.parent.matrixWorld).multiply(inverse);
      });
      return { root, body, deltas, poses: poseList };
    }).filter(Boolean);

    // lo demas: se pone la escena en cada cuadro y se mira donde quedo cada malla
    const meshes = entries().filter((e) => e.mesh.isMesh);
    const links = buildTrain(app.sceneObjects, spinners().filter((e) => e.mesh.isMesh && e.anim.spin.mode !== 'screw'));
    const still = meshes.map((e) => { e.mesh.updateWorldMatrix(true, false); return e.mesh.matrixWorld.clone(); });
    const tracks = meshes.map((e) => {
      // gira sobre el centro de lo que gira; si no, desde el apoyo de la figura
      let owner = e;
      while (owner && !(owner.anim && owner.anim.spin)) owner = app.sceneObjects.get(owner.parentId);
      let pivot;
      if (owner) pivot = localBox(owner).getCenter(new THREE.Vector3()).applyMatrix4(owner.mesh.matrixWorld);
      else if (links.has(e)) pivot = links.get(e).center.clone();
      else {
        const box = app.worldBox(rootOf(e));
        pivot = box.getCenter(new THREE.Vector3());
        pivot.y = box.min.y;
      }
      return { pivot, frames: [], moved: false };
    });
    const D = new THREE.Matrix4();
    frozen = true;
    times.forEach((t) => {
      time = t;
      pose();
      meshes.forEach((e, i) => {
        e.mesh.updateWorldMatrix(true, false);
        D.copy(still[i]).invert().premultiply(e.mesh.matrixWorld);
        const track = tracks[i], p = new THREE.Vector3(), q = new THREE.Quaternion(), k = new THREE.Vector3();
        D.decompose(p, q, k);
        const at = track.pivot.clone().applyMatrix4(D).sub(track.pivot);
        if (at.length() > 1e-3 || Math.abs(q.w) < 0.999999 || k.distanceTo(new THREE.Vector3(1, 1, 1)) > 1e-4) track.moved = true;
        track.frames.push({ t, p: at.toArray(), q: q.toArray(), s: k.toArray() });
      });
    });
    frozen = false;
    time = 0;
    unpose();
    const motions = new Map();
    meshes.forEach((e, i) => { if (tracks[i].moved) motions.set(e.id, { pivot: tracks[i].pivot.toArray(), frames: tracks[i].frames }); });
    // los mechones dibujados van con la pieza donde nacen
    entries().forEach((e) => { if (e.kind === 'hair' && !motions.has(e.id) && motions.has(e.hairHost)) motions.set(e.id, motions.get(e.hairHost)); });
    return { motions, times, unitOf: (body) => units.find((u) => u.body === body) || null };
  }

  renderTrack();

  return {
    marks,
    capture,
    exportMotions,
    stop,
    // antes de guardar la escena: dejarla quieta; devuelve como volver
    suspend() {
      if (!posed.size && !poses.size && !spun.size) return null;
      capture();
      unpose();
      return pose;
    },
    // la escena se va a rehacer (deshacer, abrir): lo puesto ya no sirve
    drop() {
      spun.clear();
      posed.clear();
      poses.clear();
    },
    refresh() {
      if (playing) { playing = false; playBtn.textContent = '▶ Ver'; }
      setLength(sceneLength() || len);
      if (needsPhysics()) withPhysics(() => {});
      if (!open) { time = 0; return; }
      goto(Math.min(time, len));
      sync();
    },
    playing: () => playing,
    // la escena esta puesta en otro segundo (lo que se ve no es la figura quieta)
    posing: () => fromVideo || playing || (open && (time > 1e-6 || !!hand)),
    // cada cuadro, antes de dibujar
    tick() {
      if (!open) return;
      watchDrawing();
      if (app.editing()) { if (time || playing) { playing = false; playBtn.textContent = '▶ Ver'; goto(0); } marks.visible = false; return; }
      if (playing) {
        const now = performance.now();
        let t = time + Math.min(0.1, (now - last) / 1000);
        last = now;
        if (t >= len && loop && spinners().length && !pushers().length) { t -= len; lap++; }
        time = Math.min(len, t);
        pose();
        updateHead();
        app.refresh();
        if (t >= len) { playing = false; playBtn.textContent = '▶ Ver'; sync(); }
      }
      if (app.selectedId() !== lastActor && !dragging) {
        if (hand) goto(time);
        sync();
      }
      drawGuide();
    },
    // al grabar cualquier video: la animacion en el segundo t
    videoFrame(t) {
      if (!animated()) return;
      if (!fromVideo) { stop(); capture(); unpose(); setLength(sceneLength() || len); ensureBake(); fromVideo = true; marks.visible = false; }
      time = Math.min(sceneLength() || len, t);
      lap = 0;
      hand = null;
      frozen = true;
      pose();
      frozen = false;
    },
    videoEnd() {
      if (!fromVideo) return;
      fromVideo = false;
      goto(0);
      if (open) sync();
    },
    close
  };
}
