// EMPUJAR: las piezas marcadas «Se puede empujar» tienen peso: caen, chocan y
// las empuja lo que se mueve en Animar. Se calcula todo el tiempo de una vez
// (motor Rapier, Apache 2.0), asi la linea de tiempo, el video y el GLB salen
// iguales. No mueve nada: devuelve cuanto se movio cada pieza en cada cuadro.

const S = 0.01; // el motor trabaja en unidades de 100 mm
const SUB = 8;  // pasos por cuadro: para que nada atraviese a nada
let R = null, loading = null;

export const physicsReady = () => !!R;
export function loadPhysics() {
  if (!loading) {
    loading = import('./rapier/rapier.mjs').then(async (m) => {
      const lib = m.default || m;
      await lib.init();
      R = lib;
    });
    loading.catch(() => { loading = null; });
  }
  return loading;
}

// triangulos de una malla en el mundo, con los vertices repetidos unidos
function shapeOf(THREE, { geometry, matrix }, center) {
  const pos = geometry.attributes.position, index = geometry.index;
  const count = index ? index.count : pos.count;
  const ids = new Map(), verts = [], tris = [], v = new THREE.Vector3();
  const id = (i) => {
    v.fromBufferAttribute(pos, i).applyMatrix4(matrix).sub(center).multiplyScalar(S);
    const key = `${Math.round(v.x * 5000)},${Math.round(v.y * 5000)},${Math.round(v.z * 5000)}`;
    let n = ids.get(key);
    if (n === undefined) { ids.set(key, n = verts.length / 3); verts.push(v.x, v.y, v.z); }
    return n;
  };
  for (let t = 0; t + 2 < count; t += 3) {
    const a = id(index ? index.getX(t) : t), b = id(index ? index.getX(t + 1) : t + 1), c = id(index ? index.getX(t + 2) : t + 2);
    if (a !== b && b !== c && a !== c) tris.push(a, b, c);
  }
  return { verts: new Float32Array(verts), tris: new Uint32Array(tris) };
}

// un eslabon o aro: cerrado y con un hoyo que lo atraviesa
export function isRing(THREE, geometry) {
  const { verts, tris } = shapeOf(THREE, { geometry, matrix: new THREE.Matrix4() }, new THREE.Vector3());
  const edges = new Map(), n = verts.length / 3;
  for (let t = 0; t < tris.length; t += 3) {
    for (let k = 0; k < 3; k++) {
      const a = tris[t + k], b = tris[t + (k + 1) % 3], key = a < b ? a * n + b : b * n + a;
      edges.set(key, (edges.get(key) || 0) + 1);
    }
  }
  if (!edges.size || [...edges.values()].some((uses) => uses !== 2)) return false;
  return n - edges.size + tris.length / 3 === 0; // Euler de una rosquilla
}

// un Toroide se arma con capsulas en ronda: el hoyo queda exacto y no se traba
function ringOf(THREE, { matrix, ring }, center) {
  const n = 24, s = new THREE.Vector3().setFromMatrixScale(matrix), radius = ring.tube * ((s.x + s.y + s.z) / 3) * S;
  const at = (i) => new THREE.Vector3(Math.cos((i / n) * Math.PI * 2) * ring.radius, Math.sin((i / n) * Math.PI * 2) * ring.radius, 0)
    .applyMatrix4(matrix).sub(center).multiplyScalar(S);
  const up = new THREE.Vector3(0, 1, 0);
  return Array.from({ length: n }, (_, i) => {
    const a = at(i), b = at(i + 1), d = b.clone().sub(a), len = d.length(), mid = a.add(b).multiplyScalar(0.5);
    return R.ColliderDesc.capsule(len / 2, radius).setTranslation(mid.x, mid.y, mid.z)
      .setRotation(new THREE.Quaternion().setFromUnitVectors(up, d.divideScalar(len || 1)));
  });
}

// centro, eje, radios y vuelta de un Toroide puesto en el mundo
function circleOf(THREE, { matrix, ring }) {
  const s = new THREE.Vector3().setFromMatrixScale(matrix), grow = (s.x + s.y + s.z) / 3;
  return {
    center: new THREE.Vector3().setFromMatrixPosition(matrix),
    normal: new THREE.Vector3(0, 0, 1).transformDirection(matrix),
    hole: Math.max(0, ring.radius - ring.tube) * grow, radius: ring.radius * grow,
    points: Array.from({ length: 48 }, (_, i) => new THREE.Vector3(Math.cos(i / 48 * Math.PI * 2) * ring.radius, Math.sin(i / 48 * Math.PI * 2) * ring.radius, 0).applyMatrix4(matrix))
  };
}

// dos aros estan enganchados si uno pasa una sola vez por el hoyo del otro
function linked(a, b) {
  if (a.center.distanceTo(b.center) > a.radius + b.radius) return false;
  let through = 0;
  for (let i = 0; i < b.points.length; i++) {
    const p = b.points[i], q = b.points[(i + 1) % b.points.length];
    const dp = p.clone().sub(a.center).dot(a.normal), dq = q.clone().sub(a.center).dot(a.normal);
    if ((dp > 0) === (dq > 0)) continue;
    if (p.clone().lerp(q, dp / (dp - dq)).distanceTo(a.center) < a.radius) through++;
  }
  return through === 1;
}

// sin hoyos ni entradas? (caja, cilindro, bola): se choca como solido lleno
function isConvex({ verts, tris }) {
  const n = tris.length / 3, nv = verts.length / 3;
  const every = Math.max(1, Math.floor(n / 300)), skip = Math.max(1, Math.floor(nv / 600));
  for (let t = 0; t < n; t += every) {
    const a = tris[t * 3] * 3, b = tris[t * 3 + 1] * 3, c = tris[t * 3 + 2] * 3;
    const ux = verts[b] - verts[a], uy = verts[b + 1] - verts[a + 1], uz = verts[b + 2] - verts[a + 2];
    const wx = verts[c] - verts[a], wy = verts[c + 1] - verts[a + 1], wz = verts[c + 2] - verts[a + 2];
    let x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx;
    const len = Math.hypot(x, y, z);
    if (len < 1e-10) continue;
    x /= len; y /= len; z /= len;
    let lo = 0, hi = 0;
    for (let i = 0; i < nv; i += skip) {
      const d = x * (verts[i * 3] - verts[a]) + y * (verts[i * 3 + 1] - verts[a + 1]) + z * (verts[i * 3 + 2] - verts[a + 2]);
      if (d < lo) lo = d; else if (d > hi) hi = d;
    }
    if (hi > 0.003 && lo < -0.003) return false;
  }
  return true;
}

// lo quieto y lo que manda (choca con su forma exacta)
function exact(shape) {
  if (!shape.tris.length) return null;
  return (isConvex(shape) && R.ColliderDesc.convexHull(shape.verts)) || R.ColliderDesc.trimesh(shape.verts, shape.tris);
}

// lo que se empuja: solido; con hoyos se parte en trozos para que el hoyo quede
function solid(shape) {
  if (!shape.tris.length) return null;
  let desc = null;
  if (!isConvex(shape) && shape.tris.length < 60000) desc = R.ColliderDesc.convexDecomposition(shape.verts, shape.tris);
  return desc || R.ColliderDesc.convexHull(shape.verts);
}

/*
 bodies: [{ parts: [{ geometry, matrix, ring? }] }]    lo que se puede empujar
 others: [{ geometry, frames: [Matrix4 por cuadro], ring? }]  todo lo demas
 ring = { radius, tube } cuando es un Toroide
 Devuelve, por cada cuerpo, una Matrix4 por cuadro: de donde estaba a donde quedo.
*/
export function simulate({ THREE, bodies, others, frames, fps }) {
  const world = new R.World({ x: 0, y: -9810 * S, z: 0 });
  world.timestep = 1 / (fps * SUB);
  world.numSolverIterations = 24; // para que una cadena con peso no se estire
  try {
    let floor = 0;
    const rings = []; // para que los eslabones enganchados no se suelten
    const units = bodies.map(({ parts }) => {
      const box = new THREE.Box3(), part = new THREE.Box3();
      parts.forEach(({ geometry, matrix }) => box.union(part.setFromBufferAttribute(geometry.attributes.position).applyMatrix4(matrix)));
      if (box.isEmpty()) return null;
      floor = Math.min(floor, box.min.y);
      const c = box.getCenter(new THREE.Vector3());
      const body = world.createRigidBody(R.RigidBodyDesc.dynamic()
        .setTranslation(c.x * S, c.y * S, c.z * S).setCcdEnabled(true).setLinearDamping(0.15).setAngularDamping(0.9));
      parts.forEach((p) => {
        const descs = p.ring ? ringOf(THREE, p, c) : [solid(shapeOf(THREE, p, c))];
        if (p.ring) rings.push({ ...circleOf(THREE, p), body, origin: c, free: true });
        descs.forEach((desc) => desc && world.createCollider(desc.setFriction(p.ring ? 0.4 : 0.7).setRestitution(p.ring ? 0 : 0.15), body));
      });
      return { body, c };
    });

    world.createCollider(R.ColliderDesc.cuboid(2000, 1, 2000).setTranslation(0, floor * S - 1, 0).setFriction(0.7));

    const movers = [];
    others.forEach(({ geometry, frames: at, ring }) => {
      const first = at[0];
      const moves = at.some((m) => m.elements.some((e, i) => Math.abs(e - first.elements[i]) > 1e-4));
      const c = new THREE.Box3().setFromBufferAttribute(geometry.attributes.position).applyMatrix4(first).getCenter(new THREE.Vector3());
      const descs = (ring ? ringOf(THREE, { matrix: first, ring }, c) : [exact(shapeOf(THREE, { geometry, matrix: first }, c))]).filter(Boolean);
      if (!descs.length) return;
      const body = world.createRigidBody((moves ? R.RigidBodyDesc.kinematicPositionBased() : R.RigidBodyDesc.fixed())
        .setTranslation(c.x * S, c.y * S, c.z * S));
      if (ring) rings.push({ ...circleOf(THREE, { matrix: first, ring }), body, origin: c, free: false });
      descs.forEach((desc) => world.createCollider(desc.setFriction(0.7), body));
      if (!moves) return;
      const inverse = first.clone().invert(), D = new THREE.Matrix4(), k = new THREE.Vector3();
      geometry.computeBoundingSphere();
      movers.push({
        body,
        radius: geometry.boundingSphere.radius * first.getMaxScaleOnAxis() * S,
        path: at.map((m) => {
          D.multiplyMatrices(m, inverse);
          const p = c.clone().applyMatrix4(D).multiplyScalar(S), q = new THREE.Quaternion();
          D.decompose(new THREE.Vector3(), q, k);
          return { p, q };
        })
      });
    });

    // los enganchados: nunca mas lejos de lo que da la cadena
    let chained = false;
    for (let i = 0; i < rings.length; i++) {
      for (let j = i + 1; j < rings.length; j++) {
        const a = rings[i], b = rings[j];
        if ((!a.free && !b.free) || a.body === b.body || !linked(a, b)) continue;
        const length = Math.max(a.center.distanceTo(b.center), a.hole + b.hole) * S;
        const anchor = (r) => r.center.clone().sub(r.origin).multiplyScalar(S);
        world.createImpulseJoint(R.JointData.rope(length, anchor(a), anchor(b)), a.body, b.body, true);
        chained = true;
      }
    }
    // una cadena necesita pasos mas finos
    const steps = chained ? SUB * 2 : SUB;
    world.timestep = 1 / (fps * steps);

    // tope de velocidad: algo atrapado entre dos piezas no sale disparado
    let quick = 0;
    movers.forEach(({ path, radius }) => {
      for (let f = 1; f < path.length; f++) quick = Math.max(quick, (path[f].p.distanceTo(path[f - 1].p) + path[f].q.angleTo(path[f - 1].q) * radius) * fps);
    });
    const limit = Math.max(8, quick * 1.8);
    const calm = (body) => {
      const v = body.linvel(), flat = Math.hypot(v.x, v.z), k = flat > limit ? limit / flat : 1;
      if (k < 1 || v.y > limit) body.setLinvel({ x: v.x * k, y: Math.min(v.y, limit), z: v.z * k }, true);
    };

    const out = units.map(() => []);
    const p = new THREE.Vector3(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
    const record = () => units.forEach((u, i) => {
      if (!u) return out[i].push(new THREE.Matrix4());
      const t = u.body.translation(), r = u.body.rotation();
      out[i].push(new THREE.Matrix4()
        .compose(p.set(t.x / S, t.y / S, t.z / S), q.set(r.x, r.y, r.z, r.w), one)
        .multiply(new THREE.Matrix4().makeTranslation(-u.c.x, -u.c.y, -u.c.z)));
    });
    record();
    for (let f = 1; f < frames; f++) {
      for (let s = 1; s <= steps; s++) {
        movers.forEach(({ body, path }) => {
          const a = path[f - 1], b = path[f];
          p.lerpVectors(a.p, b.p, s / steps);
          q.slerpQuaternions(a.q, b.q, s / steps);
          body.setNextKinematicTranslation(p);
          body.setNextKinematicRotation(q);
        });
        units.forEach((u) => u?.body.wakeUp());
        world.step();
        units.forEach((u) => u && calm(u.body));
      }
      record();
    }
    return out;
  } finally {
    world.free();
  }
}
