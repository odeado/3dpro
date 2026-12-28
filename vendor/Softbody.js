// Tela y cuerda que caen, cuelgan y se apoyan en las piezas (como Cloth de
// Blender / Cinema 4D). La forma que queda es una malla normal: se guarda, se
// deshace y se exporta como cualquier pieza. Los ajustes viven en entry.sim.
//
// Simulacion: puntos unidos por distancias (Verlet), en mm y en el mundo.

import { makeFall } from './Drop.js';

const G = 9810;           // mm/s2
const SUB = 8;            // sub-pasos por cuadro
const DT = 1 / 60 / SUB;
const DETAIL = { baja: 28, media: 44, alta: 68 };
const FABRIC = {
  seda:    { bend: 0.015, damp: 0.9965, friction: 0.25 },
  algodon: { bend: 0.09,  damp: 0.996,  friction: 0.45 },
  lona:    { bend: 0.38,  damp: 0.995,  friction: 0.6 }
};

// ---------- choques: arbol de cajas sobre los triangulos de las piezas ----------
export function buildCollider(tris) { // Float32Array, 9 numeros por triangulo (mundo)
  const n = tris.length / 9;
  const order = new Int32Array(n), lo = new Float32Array(n * 3), hi = new Float32Array(n * 3);
  for (let t = 0; t < n; t++) {
    order[t] = t;
    for (let k = 0; k < 3; k++) {
      const a = tris[t * 9 + k], b = tris[t * 9 + 3 + k], c = tris[t * 9 + 6 + k];
      lo[t * 3 + k] = Math.min(a, b, c); hi[t * 3 + k] = Math.max(a, b, c);
    }
  }
  const nodes = [];
  const build = (from, to) => {
    const node = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity], from, to, a: null, b: null };
    for (let i = from; i < to; i++) {
      const t = order[i] * 3;
      for (let k = 0; k < 3; k++) {
        node.min[k] = Math.min(node.min[k], lo[t + k]); node.max[k] = Math.max(node.max[k], hi[t + k]);
      }
    }
    if (to - from > 6) {
      let axis = 0;
      for (let k = 1; k < 3; k++) if (node.max[k] - node.min[k] > node.max[axis] - node.min[axis]) axis = k;
      const part = Array.from(order.subarray(from, to)).sort((p, q) => (lo[p * 3 + axis] + hi[p * 3 + axis]) - (lo[q * 3 + axis] + hi[q * 3 + axis]));
      order.set(part, from);
      const mid = (from + to) >> 1;
      node.a = build(from, mid); node.b = build(mid, to);
    }
    nodes.push(node);
    return node;
  };
  const root = n ? build(0, n) : null;
  return { tris, order, root };
}

const stack = [];
function query(col, x0, y0, z0, x1, y1, z1, fn) {
  if (!col.root) return;
  stack.length = 0; stack.push(col.root);
  while (stack.length) {
    const q = stack.pop();
    if (x1 < q.min[0] || x0 > q.max[0] || y1 < q.min[1] || y0 > q.max[1] || z1 < q.min[2] || z0 > q.max[2]) continue;
    if (q.a) stack.push(q.a, q.b);
    else for (let i = q.from; i < q.to; i++) fn(col.order[i] * 9);
  }
}

// punto del triangulo mas cercano a p (Ericson)
const cp = [0, 0, 0];
function closest(T, o, px, py, pz) {
  const ax = T[o], ay = T[o + 1], az = T[o + 2];
  const abx = T[o + 3] - ax, aby = T[o + 4] - ay, abz = T[o + 5] - az;
  const acx = T[o + 6] - ax, acy = T[o + 7] - ay, acz = T[o + 8] - az;
  const set = (v, w) => { cp[0] = ax + abx * v + acx * w; cp[1] = ay + aby * v + acy * w; cp[2] = az + abz * v + acz * w; };
  const apx = px - ax, apy = py - ay, apz = pz - az;
  const d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz;
  if (d1 <= 0 && d2 <= 0) return set(0, 0);
  const bpx = apx - abx, bpy = apy - aby, bpz = apz - abz;
  const d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz;
  if (d3 >= 0 && d4 <= d3) return set(1, 0);
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) return set(d1 / (d1 - d3), 0);
  const cpx = apx - acx, cpy = apy - acy, cpz = apz - acz;
  const d5 = abx * cpx + aby * cpy + abz * cpz, d6 = acx * cpx + acy * cpy + acz * cpz;
  if (d6 >= 0 && d5 <= d6) return set(0, 1);
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) return set(0, d2 / (d2 - d6));
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / ((d4 - d3) + (d5 - d6)); return set(1 - w, w); }
  const den = 1 / (va + vb + vc);
  set(vb * den, vc * den);
}

// ---------- el cuerpo blando ----------
export function makeBody({ pos, links, th, damp, friction, collider, floorY, grid }) {
  const n = pos.length / 3;
  return {
    n, pos, old: Float32Array.from(pos), start: Float32Array.from(pos), links, th, damp, friction, collider, floorY, grid,
    pins: new Map(),   // indice -> [x, y, z]
    tethers: [],       // [punto, ancla, largo maximo]
    tick: 0
  };
}

function solveLinks(b) {
  const P = b.pos, L = b.links;
  for (let i = 0; i < L.length; i += 4) {
    const a = L[i] * 3, c = L[i + 1] * 3, rest = L[i + 2], k = L[i + 3];
    const dx = P[c] - P[a], dy = P[c + 1] - P[a + 1], dz = P[c + 2] - P[a + 2];
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (d < 1e-6) continue;
    const wa = b.pins.has(L[i]) ? 0 : 1, wc = b.pins.has(L[i + 1]) ? 0 : 1;
    if (!(wa + wc)) continue;
    const f = (d - rest) / d * k / (wa + wc);
    P[a] += dx * f * wa; P[a + 1] += dy * f * wa; P[a + 2] += dz * f * wa;
    P[c] -= dx * f * wc; P[c + 1] -= dy * f * wc; P[c + 2] -= dz * f * wc;
  }
}

// ningun punto puede alejarse de su alfiler mas que el largo de la tela
function solveTethers(b) {
  const P = b.pos;
  for (const [i, pin, max] of b.tethers) {
    const at = b.pins.get(pin);
    if (!at || b.pins.has(i)) continue;
    const a = i * 3, dx = P[a] - at[0], dy = P[a + 1] - at[1], dz = P[a + 2] - at[2];
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (d <= max) continue;
    const f = max / d;
    P[a] = at[0] + dx * f; P[a + 1] = at[1] + dy * f; P[a + 2] = at[2] + dz * f;
  }
}

function solveSelf(b) {
  const g = b.grid;
  if (!g) return;
  const P = b.pos, r = g.self, cells = new Map();
  const key = (x, y, z) => (x * 73856093) ^ (y * 19349663) ^ (z * 83492791);
  for (let i = 0; i < b.n; i++) {
    const x = Math.floor(P[i * 3] / r), y = Math.floor(P[i * 3 + 1] / r), z = Math.floor(P[i * 3 + 2] / r);
    const iu = i % g.cols, iv = (i / g.cols) | 0;
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
      const list = cells.get(key(x + dx, y + dy, z + dz));
      if (!list) continue;
      for (const j of list) {
        if (Math.abs(j % g.cols - iu) <= 2 && Math.abs(((j / g.cols) | 0) - iv) <= 2) continue;
        const ex = P[i * 3] - P[j * 3], ey = P[i * 3 + 1] - P[j * 3 + 1], ez = P[i * 3 + 2] - P[j * 3 + 2];
        const d = Math.sqrt(ex * ex + ey * ey + ez * ez);
        if (d >= r || d < 1e-6) continue;
        const f = (r - d) / d * 0.25;
        const wi = b.pins.has(i) ? 0 : f, wj = b.pins.has(j) ? 0 : f;
        P[i * 3] += ex * wi; P[i * 3 + 1] += ey * wi; P[i * 3 + 2] += ez * wi;
        P[j * 3] -= ex * wj; P[j * 3 + 1] -= ey * wj; P[j * 3 + 2] -= ez * wj;
      }
    }
    const k = key(x, y, z), here = cells.get(k);
    if (here) here.push(i); else cells.set(k, [i]);
  }
}

// saca el punto p (que venia de s) de los triangulos; devuelve la normal si toco
function pushOut(col, s, p, th) {
  const T = col.tris;
  let normal = null;
  query(col,
    Math.min(p[0], s[0]) - th, Math.min(p[1], s[1]) - th, Math.min(p[2], s[2]) - th,
    Math.max(p[0], s[0]) + th, Math.max(p[1], s[1]) + th, Math.max(p[2], s[2]) + th,
    o => {
      const ux = T[o + 3] - T[o], uy = T[o + 4] - T[o + 1], uz = T[o + 5] - T[o + 2];
      const vx = T[o + 6] - T[o], vy = T[o + 7] - T[o + 1], vz = T[o + 8] - T[o + 2];
      let fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx;
      const len = Math.hypot(fx, fy, fz);
      if (len < 1e-9) return;
      fx /= len; fy /= len; fz /= len;
      const d0 = (s[0] - T[o]) * fx + (s[1] - T[o + 1]) * fy + (s[2] - T[o + 2]) * fz;
      const d1 = (p[0] - T[o]) * fx + (p[1] - T[o + 1]) * fy + (p[2] - T[o + 2]) * fz;
      const side = d0 >= 0 ? 1 : -1;
      // lo atraveso en este paso: vuelve al lado de donde venia
      if (d0 * d1 < 0) {
        const t = d0 / (d0 - d1);
        const hx = s[0] + (p[0] - s[0]) * t, hy = s[1] + (p[1] - s[1]) * t, hz = s[2] + (p[2] - s[2]) * t;
        closest(T, o, hx, hy, hz);
        if (Math.hypot(cp[0] - hx, cp[1] - hy, cp[2] - hz) < 0.05) {
          const push = side * th - d1;
          p[0] += fx * push; p[1] += fy * push; p[2] += fz * push;
          normal = [fx * side, fy * side, fz * side];
          return;
        }
      }
      closest(T, o, p[0], p[1], p[2]);
      let ex = p[0] - cp[0], ey = p[1] - cp[1], ez = p[2] - cp[2];
      const d = Math.hypot(ex, ey, ez);
      if (d >= th) return;
      if (d > 1e-5) { ex /= d; ey /= d; ez /= d; } else { ex = fx * side; ey = fy * side; ez = fz * side; }
      p[0] = cp[0] + ex * th; p[1] = cp[1] + ey * th; p[2] = cp[2] + ez * th;
      normal = [ex, ey, ez];
    });
  return normal;
}

function collide(b) {
  const P = b.pos, S = b.start, O = b.old, th = b.th;
  const s = [0, 0, 0], p = [0, 0, 0];
  for (let i = 0; i < b.n; i++) {
    if (b.pins.has(i)) continue;
    const a = i * 3;
    for (let k = 0; k < 3; k++) { s[k] = S[a + k]; p[k] = P[a + k]; }
    let n = pushOut(b.collider, s, p, th);
    if (p[1] < b.floorY + th) { p[1] = b.floorY + th; n = [0, 1, 0]; }
    if (!n) continue;
    P[a] = p[0]; P[a + 1] = p[1]; P[a + 2] = p[2];
    // apoyado: se le quita la velocidad hacia la pieza y se frena (roce)
    let vx = p[0] - O[a], vy = p[1] - O[a + 1], vz = p[2] - O[a + 2];
    const vn = vx * n[0] + vy * n[1] + vz * n[2];
    vx -= n[0] * vn; vy -= n[1] * vn; vz -= n[2] * vn;
    const keep = 1 - b.friction;
    O[a] = p[0] - vx * keep; O[a + 1] = p[1] - vy * keep; O[a + 2] = p[2] - vz * keep;
  }
}

function subStep(b, f, from, aim) {
  const P = b.pos, S = b.start, O = b.old;
  // los alfileres que se mueven avanzan de a poco, sin saltos
  for (const [i, to] of aim) {
    const at = from.get(i), last = b.last && b.last.get(i) || at;
    b.pins.set(i, [last[0] + (to[0] - last[0]) * f, last[1] + (to[1] - last[1]) * f, last[2] + (to[2] - last[2]) * f]);
  }
  for (let i = 0; i < b.n; i++) {
    const a = i * 3, pin = b.pins.get(i);
    S[a] = P[a]; S[a + 1] = P[a + 1]; S[a + 2] = P[a + 2];
    if (pin) { P[a] = O[a] = pin[0]; P[a + 1] = O[a + 1] = pin[1]; P[a + 2] = O[a + 2] = pin[2]; continue; }
    const vx = (P[a] - O[a]) * b.damp, vy = (P[a + 1] - O[a + 1]) * b.damp, vz = (P[a + 2] - O[a + 2]) * b.damp;
    O[a] = P[a]; O[a + 1] = P[a + 1]; O[a + 2] = P[a + 2];
    P[a] += vx; P[a + 1] += vy - G * DT * DT; P[a + 2] += vz;
  }
  for (let it = 0; it < 2; it++) solveLinks(b);
  solveTethers(b);
  if (b.tick++ % 4 === 0) solveSelf(b);
  collide(b);
}

// Un cuadro de varias telas y piezas que caen, todas a la vez. Devuelve cuanto
// se movio cada tela (mm).
export function stepWorld(cloths, falls) {
  const jobs = cloths.map(b => ({ b, before: Float32Array.from(b.pos), from: new Map(b.pins), aim: new Map(b.pins) }));
  for (let s = 0; s < SUB; s++) {
    for (const j of jobs) subStep(j.b, (s + 1) / SUB, j.from, j.aim);
    for (const r of falls) r.integrate(DT);
    for (const r of falls) {
      r.contactStatic();
      for (const other of falls) if (other !== r) r.contactBody(other);
      for (const j of jobs) r.contactCloth(j.b);
    }
    for (const r of falls) r.velocities(DT);
  }
  return jobs.map(({ b, before, aim }) => {
    b.pins = aim;
    b.last = new Map(aim);
    const P = b.pos;
    let max = 0;
    for (let i = 0; i < P.length; i += 3) max = Math.max(max, Math.abs(P[i] - before[i]) + Math.abs(P[i + 1] - before[i + 1]) + Math.abs(P[i + 2] - before[i + 2]));
    return max;
  });
}

export function stepBody(b) { return stepWorld([b], [])[0]; }

// ---------- la tela y la cuerda como piezas ----------
export function clothGridSize(sim) {
  const res = DETAIL[sim.detail] || DETAIL.media, big = Math.max(sim.w, sim.l);
  return { nu: Math.max(4, Math.round(res * sim.w / big)), nv: Math.max(4, Math.round(res * sim.l / big)) };
}

export function clothDefaultPins(sim) { // [u, v, x, y, z] en coordenadas de la pieza
  const [cx, cy, cz] = sim.c, w = sim.w / 2, l = sim.l / 2;
  if (sim.hold === 'cortina') {
    const span = sim.w / (1 + sim.folds / 100), rings = Math.max(3, Math.round(sim.w / 140) + 1);
    return Array.from({ length: rings }, (_, i) => {
      const u = i / (rings - 1);
      return [u, 0, cx + (u - 0.5) * span, cy, cz];
    });
  }
  if (sim.hold === 'cuatro') return [[0, 0, cx - w, cy, cz - l], [1, 0, cx + w, cy, cz - l], [0, 1, cx - w, cy, cz + l], [1, 1, cx + w, cy, cz + l]];
  if (sim.hold === 'dos') return [[0, 0, cx - w, cy, cz - l], [1, 0, cx + w, cy, cz - l]];
  return [];
}

// forma de partida: estirada (acostada sobre las piezas, o colgando si es cortina)
export function clothLayout(sim) {
  const { nu, nv } = clothGridSize(sim), out = [];
  const [cx, cy, cz] = sim.c;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = i / nu, v = j / nv;
    if (sim.hold === 'cortina') {
      const squeeze = 1 + sim.folds / 100, rings = Math.max(3, Math.round(sim.w / 140) + 1);
      const amp = squeeze > 1 ? (sim.w / (rings - 1) / squeeze) * 0.3 * Math.min(1, squeeze - 1) : 2;
      out.push(cx + (u - 0.5) * sim.w / squeeze, cy - v * sim.l, cz + Math.sin(u * (rings - 1) * Math.PI) * amp);
    } else {
      // una onda minima para que los pliegues no salgan perfectamente iguales
      out.push(cx + (u - 0.5) * sim.w, cy + Math.sin(i * 1.7 + j * 2.3) * 0.6, cz + (v - 0.5) * sim.l);
    }
  }
  return out;
}

export function clothLinks(sim, su, sv) { // su, sv: escala de la pieza a lo ancho y a lo largo
  const { nu, nv } = clothGridSize(sim), cols = nu + 1, L = [];
  const du = sim.w / nu * su, dv = sim.l / nv * sv, diag = Math.hypot(du, dv);
  const bend = (FABRIC[sim.fabric] || FABRIC.algodon).bend;
  const id = (i, j) => j * cols + i;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    if (i < nu) L.push(id(i, j), id(i + 1, j), du, 1);
    if (j < nv) L.push(id(i, j), id(i, j + 1), dv, 1);
    if (i < nu && j < nv) L.push(id(i, j), id(i + 1, j + 1), diag, 0.35, id(i + 1, j), id(i, j + 1), diag, 0.35);
    if (i < nu - 1) L.push(id(i, j), id(i + 2, j), du * 2, bend);
    if (j < nv - 1) L.push(id(i, j), id(i, j + 2), dv * 2, bend);
  }
  return { links: Float32Array.from(L), cols, nu, nv, du, dv };
}

function clothIndexUv(sim) {
  const { nu, nv } = clothGridSize(sim), cols = nu + 1, index = [], uv = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) uv.push(i / nu, 1 - j / nv);
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * cols + i, b = a + 1, c = a + cols, d = c + 1;
    index.push(a, c, b, b, c, d);
  }
  return { index, uv };
}

export function clothGeometry(THREE, sim, points) {
  const { index, uv } = clothIndexUv(sim);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

const ROPE_SIDES = 10;
export function ropeSegments(length, radius) { return Math.max(12, Math.min(160, Math.round(length / Math.max(6, radius * 1.5)))); }

// tubo con tapas a lo largo de los puntos; con textura trenzada lista en las uv
export function ropeGeometry(THREE, points, radius) {
  const pts = [];
  for (let i = 0; i < points.length; i += 3) pts.push(new THREE.Vector3(points[i], points[i + 1], points[i + 2]));
  const n = pts.length, pos = [], uv = [], index = [];
  const tan = new THREE.Vector3(), nor = new THREE.Vector3(), bin = new THREE.Vector3(), q = new THREE.Quaternion(), prev = new THREE.Vector3();
  let length = 0;
  for (let i = 0; i < n; i++) {
    tan.subVectors(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)]).normalize();
    if (i === 0) {
      nor.set(0, 0, 1);
      if (Math.abs(tan.dot(nor)) > 0.9) nor.set(1, 0, 0);
    } else { q.setFromUnitVectors(prev, tan); nor.applyQuaternion(q); length += pts[i].distanceTo(pts[i - 1]); }
    nor.addScaledVector(tan, -nor.dot(tan)).normalize();
    bin.crossVectors(tan, nor);
    prev.copy(tan);
    for (let s = 0; s <= ROPE_SIDES; s++) {
      const a = s / ROPE_SIDES * Math.PI * 2, c = Math.cos(a) * radius, d = Math.sin(a) * radius;
      pos.push(pts[i].x + nor.x * c + bin.x * d, pts[i].y + nor.y * c + bin.y * d, pts[i].z + nor.z * c + bin.z * d);
      uv.push(length / (radius * 6), s / ROPE_SIDES);
    }
  }
  const row = ROPE_SIDES + 1;
  for (let i = 0; i < n - 1; i++) for (let s = 0; s < ROPE_SIDES; s++) {
    const a = i * row + s, b = a + 1, c = a + row, d = c + 1;
    index.push(a, b, c, b, d, c);
  }
  for (const [end, flip] of [[0, true], [n - 1, false]]) {
    const center = pos.length / 3;
    pos.push(pts[end].x, pts[end].y, pts[end].z); uv.push(0, 0);
    for (let s = 0; s < ROPE_SIDES; s++) {
      const a = end * row + s;
      if (flip) index.push(center, a + 1, a); else index.push(center, a, a + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

// ---------- la parte de la aplicacion: botones, alfileres y animacion ----------
export function createSoftbody(app) {
  const { THREE, wrap, sceneObjects } = app;
  const isSoft = e => !!(e && e.sim && (e.kind === 'cloth' || e.kind === 'rope'));
  const runs = new Map();   // entry -> simulacion en marcha
  const seen = new WeakMap(); // entry -> donde estaba en el cuadro anterior
  const rest = new Map();   // entry -> forma guardada mientras la animacion la mueve
  let pinning = false;  // "poner alfiler": el siguiente toque sobre la tela
  const v3 = a => new THREE.Vector3(a[0], a[1], a[2]);
  const toWorld = (entry, a) => v3(a).applyMatrix4(entry.mesh.matrixWorld);

  // --- piezas contra las que choca ---
  function solids(self) {
    const list = [];
    // lo que va cayendo choca aparte (se mueve y empuja la tela)
    const moving = new Set(Array.from(falls.keys(), f => app.subtreeIds(f.id)).flat());
    sceneObjects.forEach(e => {
      if (moving.has(e.id)) return;
      const m = e.mesh;
      if (e === self || !m.isMesh || !m.geometry || !m.geometry.attributes.position) return;
      if (!m.visible || app.isHidden(e) || e.kind === 'decal' || e.kind === 'hair') return;
      list.push(e);
    });
    return list;
  }
  function colliderFor(self) {
    const tris = [], p = new THREE.Vector3();
    let floorY = 0;
    for (const e of solids(self)) {
      e.mesh.updateWorldMatrix(true, false);
      const geo = e.mesh.geometry, pos = geo.attributes.position, idx = geo.index;
      const count = idx ? idx.count : pos.count;
      if (count > 600000) continue; // una malla enorme dejaria la app pegada
      for (let i = 0; i + 2 < count; i += 3) for (let k = 0; k < 3; k++) {
        p.fromBufferAttribute(pos, idx ? idx.getX(i + k) : i + k).applyMatrix4(e.mesh.matrixWorld);
        tris.push(p.x, p.y, p.z);
        floorY = Math.min(floorY, p.y);
      }
    }
    return { collider: buildCollider(Float32Array.from(tris)), floorY };
  }

  // la misma forma con otra cantidad de puntos (al cambiar largo o grosor)
  function resample(path, n) {
    const m = path.length / 3, out = new Array(n * 3);
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1) * (m - 1), k = Math.min(m - 2, Math.floor(t)), f = t - k;
      for (let c = 0; c < 3; c++) out[i * 3 + c] = path[k * 3 + c] * (1 - f) + path[(k + 1) * 3 + c] * f;
    }
    return out;
  }

  // --- arrancar, avanzar, parar ---
  const centroidOf = geo => {
    const p = geo.attributes.position.array, c = [0, 0, 0];
    for (let i = 0; i < p.length; i += 3) { c[0] += p[i]; c[1] += p[i + 1]; c[2] += p[i + 2]; }
    return new THREE.Vector3(c[0], c[1], c[2]).divideScalar(p.length / 3 || 1);
  };
  function remember(entry) {
    entry.mesh.updateWorldMatrix(true, false);
    const local = centroidOf(entry.mesh.geometry);
    seen.set(entry, { matrix: entry.mesh.matrixWorld.clone(), local, world: local.clone().applyMatrix4(entry.mesh.matrixWorld) });
  }
  const worldPoints = (local, m) => {
    const out = new Float32Array(local.length), p = new THREE.Vector3();
    for (let i = 0; i < local.length; i += 3) { p.set(local[i], local[i + 1], local[i + 2]).applyMatrix4(m); out[i] = p.x; out[i + 1] = p.y; out[i + 2] = p.z; }
    return out;
  };
  // huella de donde estan las piezas contra las que choca
  function solidStamp(self) {
    let sum = 0;
    for (const e of solids(self)) if (!isSoft(e)) {
      e.mesh.updateWorldMatrix(true, false);
      const m = e.mesh.matrixWorld.elements;
      for (let i = 0; i < 16; i++) sum += m[i] * (i + 1.37);
      sum += e.id;
    }
    return sum;
  }

  // matrix: donde esta (o estaba, si la acaban de mover) la forma actual
  function build(entry, fromFlat, matrix) {
    const sim = entry.sim, m = matrix;
    const scale = new THREE.Vector3().setFromMatrixScale(m);
    const { collider, floorY } = colliderFor(entry);
    const fabric = FABRIC[sim.fabric] || FABRIC.algodon;
    const at = a => v3(a).applyMatrix4(m);
    let body, pinList;
    if (entry.kind === 'cloth') {
      const g = clothLinks(sim, scale.x, sim.hold === 'cortina' ? scale.y : scale.z);
      const current = entry.mesh.geometry.attributes.position;
      const keep = !fromFlat && current && current.count === (g.nu + 1) * (g.nv + 1);
      const spacing = Math.min(g.du, g.dv);
      body = makeBody({
        pos: worldPoints(keep ? current.array : clothLayout(sim), m), links: g.links, collider, floorY,
        th: Math.max(2.5, Math.min(8, spacing * 0.5)), damp: fabric.damp, friction: fabric.friction,
        grid: { cols: g.cols, self: spacing * 0.75 }
      });
      if (!keep) entry.mesh.geometry.dispose(), entry.mesh.geometry = clothGeometry(THREE, sim, clothLayout(sim));
      pinList = sim.pins.map(([u, v, ...p]) => [Math.round(v * g.nv) * g.cols + Math.round(u * g.nu), p]);
      // largo maximo desde cada alfiler mas cercano
      for (let i = 0; i < body.n; i++) {
        const iu = i % g.cols, iv = (i / g.cols) | 0;
        let best = null, far = Infinity;
        for (const [pin] of pinList) {
          const d = Math.hypot((pin % g.cols - iu) * g.du, (((pin / g.cols) | 0) - iv) * g.dv);
          if (d < far) { far = d; best = pin; }
        }
        if (best != null && best !== i) body.tethers.push([i, best, far * 1.04 + 1]);
      }
      body.shape = { cols: g.cols, nu: g.nu, nv: g.nv, du: g.du, dv: g.dv };
    } else {
      const radius = sim.radius * (scale.x + scale.y + scale.z) / 3;
      const a = at(sim.a), b = at(sim.b);
      const length = Math.max(20, a.distanceTo(b) * (1 + sim.slack / 100));
      const n = ropeSegments(length, radius) + 1, seg = length / (n - 1);
      let pos;
      if (!fromFlat && sim.path && sim.path.length >= 6) pos = worldPoints(resample(sim.path, n), m);
      else {
        pos = new Float32Array(n * 3);
        const p = new THREE.Vector3();
        for (let i = 0; i < n; i++) {
          const t = i / (n - 1);
          p.lerpVectors(a, b, t); p.y -= Math.sin(t * Math.PI) * radius * 2;
          pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z;
        }
      }
      const links = [];
      for (let i = 0; i < n - 1; i++) links.push(i, i + 1, seg, 1);
      for (let i = 0; i < n - 2; i++) links.push(i, i + 2, seg * 2, 0.04);
      body = makeBody({ pos, links: Float32Array.from(links), collider, floorY, th: radius + 0.3, damp: 0.996, friction: 0.5, grid: null });
      body.radius = radius;
      body.seg = seg;
      pinList = [];
      if (sim.pinA) pinList.push([0, sim.a]);
      if (sim.pinB) pinList.push([n - 1, sim.b]);
      for (const [pin] of pinList) for (let i = 0; i < n; i++) if (i !== pin) body.tethers.push([i, pin, Math.abs(i - pin) * seg * 1.01]);
    }
    for (const [i, local] of pinList) body.pins.set(i, at(local).toArray());
    const run = { entry, body, pinList, frames: 0, still: 0, held: false, grip: null, gripFrames: 0, scale, stamp: solidStamp(entry) };
    runs.set(entry, run);
    return run;
  }

  function start(entry, fromFlat) {
    if (app.posing()) { app.toast('Vuelve al segundo 0 de la línea de tiempo para cambiar la tela', 'info'); return null; }
    finish(entry);
    entry.mesh.updateWorldMatrix(true, false);
    const run = build(entry, fromFlat, entry.mesh.matrixWorld.clone());
    write(run);
    remember(entry);
    renderPanel();
    return run;
  }

  function write(run) {
    const { entry, body } = run;
    entry.mesh.updateWorldMatrix(true, false);
    const local = worldPoints(body.pos, entry.mesh.matrixWorld.clone().invert());
    const geo = entry.mesh.geometry;
    if (entry.kind === 'cloth') {
      geo.attributes.position.array.set(local);
      geo.attributes.position.needsUpdate = true;
      geo.computeVertexNormals();
      geo.computeBoundingBox();
      geo.computeBoundingSphere();
    } else {
      entry.sim.path = Array.from(local, x => Math.round(x * 100) / 100);
      entry.mesh.geometry = ropeGeometry(THREE, local, entry.sim.radius);
      geo.dispose();
    }
  }

  const alive = entry => sceneObjects.get(entry.id) === entry;

  // deja el centro de la pieza en el centro de la forma (para que el gizmo quede encima)
  function recenter(entry) {
    if (entry.mesh.children.length) return;
    const geo = entry.mesh.geometry;
    geo.computeBoundingBox();
    const d = geo.boundingBox.getCenter(new THREE.Vector3());
    if (d.lengthSq() < 0.01) return;
    geo.translate(-d.x, -d.y, -d.z);
    geo.computeBoundingSphere();
    entry.mesh.position.add(d.clone().multiply(entry.mesh.scale).applyQuaternion(entry.mesh.quaternion));
    entry.mesh.updateWorldMatrix(true, false);
    shiftSim(entry.sim, d.negate());
  }
  function shiftSim(sim, d) {
    const move = a => [a[0] + d.x, a[1] + d.y, a[2] + d.z];
    if (sim.c) sim.c = move(sim.c);
    if (sim.pins) sim.pins = sim.pins.map(([u, v, ...at]) => [u, v, ...move(at)]);
    if (sim.a) { sim.a = move(sim.a); sim.b = move(sim.b); }
    if (sim.path) sim.path = sim.path.map((x, i) => x + d.getComponent(i % 3));
  }

  // amend: viene de moverla, el asentarse va en el mismo paso de Deshacer
  function end(run, amend) {
    const { entry } = run;
    runs.delete(entry);
    if (!alive(entry) || rest.has(entry) || app.posing()) return;
    recenter(entry);
    remember(entry);
    app.changed(entry, amend);
    renderPanel();
  }
  function finish(only) {
    if (!only) endFalls(!app.posing());
    for (const run of Array.from(runs.values())) if (!only || run.entry === only) end(run, run.follow);
  }

  // --- dejar caer una pieza (rigida): contra las piezas, el piso y las telas ---
  const falls = new Map();   // entry -> caida en marcha
  const dropOpts = { weight: 'normal', bounce: 'poco' };
  let lastDrop = null;       // como estaba antes de la ultima caida (para el video)
  const WEIGHT = { liviana: 150, normal: 600, pesada: 1800 };
  const BOUNCE = { nada: 0, poco: 0.35, mucho: 0.7 };
  const canDrop = e => !!(e && !isSoft(e) && !app.isCopy(e) && !app.isLight(e) && e.kind !== 'spline' && e.kind !== 'hair' && meshesOf(e).length);
  function meshesOf(entry) {
    return app.subtreeIds(entry.id).map(id => sceneObjects.get(id))
      .filter(e => e && e.mesh.isMesh && e.mesh.geometry && e.mesh.geometry.attributes.position && !app.isHidden(e) && e.kind !== 'hair' && e.kind !== 'decal' && !isSoft(e));
  }
  function trianglesOf(list) {
    const tris = [], p = new THREE.Vector3();
    for (const e of list) {
      e.mesh.updateWorldMatrix(true, false);
      const pos = e.mesh.geometry.attributes.position, idx = e.mesh.geometry.index, count = idx ? idx.count : pos.count;
      if (count > 150000) continue;
      for (let i = 0; i + 2 < count; i += 3) for (let k = 0; k < 3; k++) {
        p.fromBufferAttribute(pos, idx ? idx.getX(i + k) : i + k).applyMatrix4(e.mesh.matrixWorld);
        tris.push(p.x, p.y, p.z);
      }
    }
    return tris;
  }

  function drop(entries) {
    finish();
    if (app.posing()) return app.toast('Vuelve al segundo 0 de la línea de tiempo para dejar caer', 'info');
    const list = entries.filter(canDrop);
    if (!list.length) return app.toast('Toca la pieza que quieres dejar caer', 'info');
    const moving = new Set(list.flatMap(e => app.subtreeIds(e.id)));
    const still = [];
    sceneObjects.forEach(e => {
      if (moving.has(e.id) || isSoft(e) || !e.mesh.isMesh || !e.mesh.geometry || !e.mesh.geometry.attributes.position) return;
      if (!e.mesh.visible || app.isHidden(e) || e.kind === 'decal' || e.kind === 'hair') return;
      still.push(e);
    });
    const tris = Float32Array.from(trianglesOf(still));
    let floorY = 0;
    for (let i = 1; i < tris.length; i += 3) floorY = Math.min(floorY, tris[i]);
    const collider = buildCollider(tris);
    lastDrop = { items: [], cloths: [], frames: 0 };
    for (const entry of list) {
      entry.mesh.updateWorldMatrix(true, false);
      const fall = makeFall({
        THREE, tris: trianglesOf(meshesOf(entry)), collider, floorY, mass: WEIGHT[dropOpts.weight], bounce: BOUNCE[dropOpts.bounce],
        buildCollider, pushOut
      });
      if (!fall) continue;
      fall.entry = entry;
      fall.matrix0 = entry.mesh.matrixWorld.clone();
      fall.written = entry.mesh.matrixWorld.clone();
      fall.frames = 0;
      fall.quiet = 0;
      falls.set(entry, fall);
      lastDrop.items.push({ entry, position: entry.mesh.position.clone(), quaternion: entry.mesh.quaternion.clone() });
    }
    renderPanel();
  }

  function place(fall) {
    const { entry } = fall;
    const world = fall.matrix().multiply(fall.matrix0);
    const parent = entry.mesh.parent;
    parent.updateWorldMatrix(true, false);
    const local = parent.matrixWorld.clone().invert().multiply(world);
    const scale = new THREE.Vector3();
    local.decompose(entry.mesh.position, entry.mesh.quaternion, scale);
    entry.mesh.updateWorldMatrix(true, true);
    fall.written.copy(entry.mesh.matrixWorld);
  }

  // las telas que la caida va a tocar despiertan
  function wakeCloths(fall) {
    const reach = fall.box(0.1);
    sceneObjects.forEach(e => {
      if (!isSoft(e) || app.isCopy(e) || app.isHidden(e)) return;
      let run = runs.get(e);
      if (!run) {
        e.mesh.updateWorldMatrix(true, false);
        if (!new THREE.Box3().setFromObject(e.mesh).intersectsBox(reach)) return;
        if (lastDrop && !lastDrop.cloths.some(c => c.entry === e)) lastDrop.cloths.push({ entry: e, geo: e.mesh.geometry.clone(), path: e.sim.path && e.sim.path.slice() });
        run = build(e, false, e.mesh.matrixWorld.clone());
      }
      run.coupled = true;
    });
  }

  function endFalls(push) {
    if (!falls.size) return;
    const done = Array.from(falls.values());
    falls.clear();
    for (const run of Array.from(runs.values())) if (run.coupled) { runs.delete(run.entry); if (alive(run.entry)) { recenter(run.entry); remember(run.entry); } }
    if (push) for (const f of done) if (alive(f.entry)) app.changed(f.entry);
    renderPanel();
  }

  // grabar la caida: todo vuelve a como estaba y cae de nuevo mientras se graba
  function filmDrop() {
    finish();
    const d = lastDrop;
    if (!d || !d.items.every(i => alive(i.entry))) return app.toast('Primero usa ⬇️ Dejar caer', 'info');
    const seconds = Math.min(10, Math.max(3, d.frames / 60 + 1));
    for (const i of d.items) { i.entry.mesh.position.copy(i.position); i.entry.mesh.quaternion.copy(i.quaternion); }
    for (const k of d.cloths) if (alive(k.entry)) {
      k.entry.mesh.geometry.dispose();
      k.entry.mesh.geometry = k.geo.clone();
      if (k.path) k.entry.sim.path = k.path.slice();
      remember(k.entry);
    }
    drop(d.items.map(i => i.entry));
    lastDrop = d;
    app.saveVideo({ seconds });
  }

  // --- moverla: sigue el movimiento y la gravedad hace el resto ---
  function release(run) {
    if (!run.grip) return;
    for (const i of run.grip.keys()) run.body.pins.delete(i);
    run.body.last = null;
    run.body.tethers = run.body.tethers.filter(t => !run.grip.has(t[1]));
    run.grip = null;
  }

  // una tela o cuerda sin alfileres se toma del medio mientras se mueve
  function gripMiddle(run) {
    const { body, entry } = run;
    const mid = [];
    if (entry.kind === 'cloth') {
      const { cols, nu, nv } = body.shape, ci = nu >> 1, cj = nv >> 1;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) mid.push((cj + dj) * cols + ci + di);
    } else mid.push(body.n >> 1);
    run.grip = new Map();
    for (const i of mid) {
      const at = [body.pos[i * 3], body.pos[i * 3 + 1], body.pos[i * 3 + 2]];
      run.grip.set(i, at);
      body.pins.set(i, at);
    }
  }

  function follow(entry, before) {
    let run = runs.get(entry);
    const now = entry.mesh.matrixWorld;
    const scale = new THREE.Vector3().setFromMatrixScale(now);
    if (run && scale.distanceTo(run.scale) > 0.001) { runs.delete(entry); run = null; before = now.clone(); }
    if (!run) { run = build(entry, false, before); run.follow = true; if (entry.id === shown) queueMicrotask(renderPanel); }
    const { body } = run;
    if (!run.grip && !body.pins.size) gripMiddle(run);
    const delta = now.clone().multiply(before.clone().invert());
    const p = new THREE.Vector3();
    // saltos grandes (escribir un numero): lo que sobra se traslada de una
    const limit = 25;
    for (let i = 0; i < body.n; i++) {
      const a = i * 3;
      p.set(body.pos[a], body.pos[a + 1], body.pos[a + 2]).applyMatrix4(delta);
      const dx = p.x - body.pos[a], dy = p.y - body.pos[a + 1], dz = p.z - body.pos[a + 2];
      const d = Math.hypot(dx, dy, dz);
      if (d <= limit) continue;
      const f = 1 - limit / d;
      body.pos[a] += dx * f; body.pos[a + 1] += dy * f; body.pos[a + 2] += dz * f;
      body.old[a] += dx * f; body.old[a + 1] += dy * f; body.old[a + 2] += dz * f;
      body.last = null;
    }
    for (const [i, local] of run.pinList) body.pins.set(i, v3(local).applyMatrix4(now).toArray());
    if (run.grip) {
      for (const [i, at] of run.grip) {
        const to = v3(at).applyMatrix4(delta).toArray();
        run.grip.set(i, to);
        body.pins.set(i, to);
      }
      run.gripFrames = 12;
    }
    run.follow = true;
    run.frames = 0;
    run.still = 0;
  }

  // mientras la linea de tiempo mueve la escena, la forma guardada no se toca
  function stash(entry) {
    if (rest.has(entry)) return;
    rest.set(entry, { geo: entry.mesh.geometry.clone(), path: entry.sim.path ? entry.sim.path.slice() : null });
    const run = runs.get(entry);
    if (run) run.follow = true;
  }
  function restore(entry) {
    const kept = rest.get(entry);
    rest.delete(entry);
    runs.delete(entry);
    if (!alive(entry)) return;
    entry.mesh.geometry.dispose();
    entry.mesh.geometry = kept.geo;
    if (kept.path) entry.sim.path = kept.path;
    remember(entry);
  }

  // un cuadro de movimiento. dt en segundos (el video va a su propio paso)
  function step(dt) {
    const posing = app.posing();
    for (const entry of Array.from(rest.keys())) if (!posing || !alive(entry)) restore(entry);
    for (const entry of Array.from(runs.keys())) if (!alive(entry)) runs.delete(entry);
    sceneObjects.forEach(entry => {
      if (!isSoft(entry) || app.isCopy(entry)) return;
      entry.mesh.updateWorldMatrix(true, false);
      const was = seen.get(entry);
      if (!was || app.isHidden(entry)) { remember(entry); return; }
      if (entry.mesh.matrixWorld.equals(was.matrix)) return;
      const local = centroidOf(entry.mesh.geometry);
      const moved = local.clone().applyMatrix4(entry.mesh.matrixWorld).distanceTo(was.world);
      // cambiar el punto de giro corre la malla y la pieza al reves: no se movio
      if (moved < 0.05 && local.distanceTo(was.local) > 0.05) { shiftSim(entry.sim, local.clone().sub(was.local)); remember(entry); return; }
      const before = was.matrix;
      remember(entry);
      if (entry.sim.live === false) return;
      if (posing) stash(entry);
      follow(entry, before);
    });
    const times = Math.max(1, Math.min(3, Math.round(dt * 60)));
    for (const [entry, fall] of Array.from(falls)) {
      if (!alive(entry)) { falls.delete(entry); continue; }
      entry.mesh.updateWorldMatrix(true, false);
      if (!entry.mesh.matrixWorld.equals(fall.written)) { falls.delete(entry); continue; } // la movieron a mano
      wakeCloths(fall);
    }
    const awake = Array.from(runs.values()).filter(run => !app.isHidden(run.entry));
    for (const run of Array.from(runs.values())) if (app.isHidden(run.entry)) end(run, run.follow);
    for (const run of awake) {
      const { entry, body } = run;
      if (run.grip && !app.dragging() && (run.gripFrames -= times) <= 0) release(run);
      const stamp = solidStamp(entry);
      if (stamp !== run.stamp) {
        run.stamp = stamp;
        const fresh = colliderFor(entry);
        body.collider = fresh.collider; body.floorY = fresh.floorY;
      }
    }
    if (!awake.length && !falls.size) return;
    let moved = [];
    for (let i = 0; i < times; i++) moved = stepWorld(awake.map(r => r.body), Array.from(falls.values()));
    for (const fall of falls.values()) {
      place(fall);
      fall.frames += times;
      fall.quiet = fall.speed() < 12 ? fall.quiet + times : 0;
    }
    if (falls.size && lastDrop) lastDrop.frames = Math.max(...Array.from(falls.values(), f => f.frames));
    awake.forEach((run, i) => {
      const { entry } = run;
      write(run);
      remember(entry);
      run.frames += times;
      run.still = moved[i] < 0.25 ? run.still + 1 : 0;
      if (!run.coupled && !run.held && !run.grip && !(run.follow && app.dragging()) && ((run.frames > 60 && run.still > 20) || run.frames > 600)) end(run, run.follow);
    });
    const list = Array.from(falls.values());
    if (list.length && !posing && list.every(f => (f.frames > 60 && f.quiet > 40) || f.frames > 720)) endFalls(true);
  }

  function resample(path, n) { // la misma forma con otra cantidad de puntos
    const m = path.length / 3, out = new Array(n * 3);
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1) * (m - 1), k = Math.min(m - 2, Math.floor(t)), f = t - k;
      for (let c = 0; c < 3; c++) out[i * 3 + c] = path[k * 3 + c] * (1 - f) + path[(k + 1) * 3 + c] * f;
    }
    return out;
  }

  let lastTime = 0;
  function tick() {
    const now = performance.now();
    step(lastTime ? (now - lastTime) / 1000 : 1 / 60);
    lastTime = now;
    tickDots();
  }

  // --- crear ---
  function chosenSolids() {
    return app.selectedIds().flatMap(id => app.subtreeIds(id)).map(id => sceneObjects.get(id))
      .filter(e => e && e.mesh.isMesh && !isSoft(e));
  }
  function boxOf(list) {
    const box = new THREE.Box3();
    list.forEach(e => { e.mesh.updateWorldMatrix(true, true); box.expandByObject(e.mesh); });
    return box;
  }
  const round10 = x => Math.round(x / 10) * 10;

  function addCloth(mode) {
    finish();
    if (app.posing()) return app.toast('Vuelve al segundo 0 para agregar una tela', 'info');
    const under = chosenSolids();
    const sim = { w: 600, l: 600, detail: 'media', fabric: 'algodon', hold: 'nada', folds: 80, c: [0, 0, 0], pins: [] };
    let at;
    if (mode === 'cortina') {
      Object.assign(sim, { hold: 'cortina', w: 900, l: 800 });
      const p = app.nextPlace();
      at = new THREE.Vector3(p.x, 900, p.z);
      sim.c = [0, 0, 0];
    } else if (under.length) {
      const box = boxOf(under), size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
      const drop = Math.max(80, Math.min(400, (box.max.y - Math.min(0, box.min.y)) * 0.6));
      sim.w = round10(size.x + drop * 2); sim.l = round10(size.z + drop * 2);
      at = new THREE.Vector3(mid.x, box.max.y + 30, mid.z);
    } else {
      const p = app.nextPlace();
      at = new THREE.Vector3(p.x, 300, p.z);
    }
    if (sim.hold === 'cortina') sim.pins = clothDefaultPins(sim);
    const geo = clothGeometry(THREE, sim, clothLayout(sim));
    const entry = app.add('cloth', mode === 'cortina' ? '🧵 Cortina' : '🧵 Tela', geo, at, mode === 'cortina' ? 0x9b2f3a : 0xd9d2c3, { sim, roughness: 0.85 });
    start(entry, true);
    if (mode !== 'cortina' && !under.length) app.toast('Tip: elige una pieza antes de agregar la tela y le cae encima', 'info');
  }

  function addRope() {
    finish();
    if (app.posing()) return app.toast('Vuelve al segundo 0 para agregar una cuerda', 'info');
    const picked = app.selectedIds().map(id => sceneObjects.get(id)).filter(e => e && !isSoft(e));
    const two = picked.slice(0, 2).map(e => boxOf(app.subtreeIds(e.id).map(id => sceneObjects.get(id)).filter(x => x && x.mesh.isMesh))).filter(b => !b.isEmpty());
    const radius = 6;
    let a, b;
    if (two.length === 2) [a, b] = two.map(box => { const c = box.getCenter(new THREE.Vector3()); c.y = box.max.y + radius; return c; });
    else {
      const p = app.nextPlace();
      a = new THREE.Vector3(p.x - 300, 500, p.z); b = new THREE.Vector3(p.x + 300, 500, p.z);
    }
    const mid = a.clone().add(b).multiplyScalar(0.5);
    const sim = { radius, slack: 15, pinA: true, pinB: true, a: a.clone().sub(mid).toArray(), b: b.clone().sub(mid).toArray() };
    const geo = ropeGeometry(THREE, [...sim.a, ...sim.b], radius);
    const entry = app.add('rope', '🪢 Cuerda', geo, mid, 0xb08d57, { sim, roughness: 0.9 });
    start(entry, true);
    app.toast('Arrastra los puntos naranjas para colgarla donde quieras', 'info');
  }

  // --- panel en Atributos ---
  const style = document.createElement('style');
  style.textContent = `
    #softSection .soft-btns { display:flex; gap:4px; flex-wrap:wrap; }
    #softSection .soft-btns button { flex:1; justify-content:center; }
    #softSection .soft-note { font-size:11px; color:#9e9e9e; line-height:1.35; }
    #softSection button.on { background:#e0762f; color:#111; }
    #softDots { position:absolute; inset:0; pointer-events:none; overflow:hidden; z-index:6; }
    .soft-dot { position:absolute; width:34px; height:34px; margin:-17px 0 0 -17px; border:0; padding:0; background:transparent; pointer-events:auto; touch-action:none; cursor:grab; }
    .soft-dot::after { content:''; position:absolute; left:9px; top:9px; width:16px; height:16px; box-sizing:border-box; border-radius:50%; border:2px solid #e0762f; background:rgba(0,0,0,.35); }
    .soft-dot.on::after { background:#e0762f; border-color:#fff; }`;
  document.head.appendChild(style);
  const section = document.createElement('div');
  section.id = 'softSection';
  section.className = 'prop-section-block prop-cat-object';
  section.style.display = 'none';
  section.innerHTML = '<div class="prop-section-header"><span></span><span class="prop-section-caret">▼</span></div><div class="prop-group"></div>';
  app.panel.prepend(section);
  section.firstChild.addEventListener('click', () => section.classList.toggle('collapsed'));
  const title = section.querySelector('span'), body = section.lastChild;
  let shown = null;

  const el = (tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text) x.textContent = text; return x; };
  function button(text, click, on) {
    const b = el('button', 'context-btn' + (on ? ' on' : ''), text);
    b.type = 'button';
    b.addEventListener('click', click);
    return b;
  }
  function row(label, input) {
    const r = el('div', 'prop-row');
    r.append(el('label', '', label), input);
    return r;
  }
  function select(label, value, options, change) {
    const s = el('select', 'axis-input');
    s.style.cssText = 'background:var(--bg-input); padding:5px; border:1px solid #3f3f3f; border-radius:4px; text-align:left;';
    options.forEach(([v, t]) => { const o = el('option', '', t); o.value = v; s.appendChild(o); });
    s.value = value;
    s.addEventListener('change', () => change(s.value));
    return row(label, s);
  }
  function number(label, value, min, max, step, change) {
    const i = el('input', 'axis-input');
    Object.assign(i, { type: 'number', min, max, step, value });
    i.addEventListener('change', () => {
      const v = Math.max(min, Math.min(max, parseFloat(i.value)));
      if (Number.isFinite(v)) change(v);
    });
    return row(label, i);
  }

  // cambia un ajuste y vuelve a simular. flat: desde estirada otra vez
  function change(entry, patch, flat) {
    finish(entry);
    Object.assign(entry.sim, patch);
    start(entry, flat);
  }

  function renderPanel() {
    const entry = shown != null ? sceneObjects.get(shown) : null;
    const rigid = canDrop(entry);
    section.style.display = isSoft(entry) || rigid ? 'flex' : 'none';
    body.innerHTML = '';
    if (rigid) {
      title.textContent = 'Gravedad';
      const falling = falls.size > 0;
      const go = el('div', 'soft-btns');
      go.append(falling ? button('⏹ Dejar así', () => finish()) : button('⬇️ Dejar caer', () => drop(app.selectedIds().map(id => sceneObjects.get(id)).filter(Boolean))));
      go.append(button('🎬 Video', filmDrop));
      body.append(go,
        select('Peso', dropOpts.weight, [['liviana', 'Liviana'], ['normal', 'Normal'], ['pesada', 'Pesada']], v => { dropOpts.weight = v; }),
        select('Rebote', dropOpts.bounce, [['nada', 'Nada'], ['poco', 'Poco'], ['mucho', 'Mucho']], v => { dropOpts.bounce = v; }),
        el('div', 'soft-note', 'Cae sobre las telas, el piso y las otras piezas. Con Deshacer vuelve arriba.'));
      return;
    }
    if (!isSoft(entry)) return;
    const sim = entry.sim, running = runs.has(entry);
    const btns = el('div', 'soft-btns');
    btns.append(
      running ? button('⏹ Dejar así', () => finish(entry)) : button('▶ Seguir', () => start(entry, false)),
      button('↺ Soltar de nuevo', () => start(entry, true)));
    body.append(btns);
    const live = el('div', 'prop-row-inline'), box = el('input');
    box.type = 'checkbox';
    box.checked = sim.live !== false;
    box.addEventListener('change', () => { finish(entry); sim.live = box.checked; app.changed(entry); });
    live.append(el('label', '', '🌬️ Gravedad al moverla'), box);
    body.append(live);
    if (entry.kind === 'cloth') {
      title.textContent = 'Tela';
      // otro largo/ancho/sujecion: los alfileres vuelven a su lugar de fabrica
      const reshape = patch => { finish(entry); Object.assign(sim, patch); sim.pins = clothDefaultPins(sim); start(entry, true); };
      body.append(
        select('Tipo', sim.fabric, [['seda', 'Seda (suave)'], ['algodon', 'Algodón'], ['lona', 'Lona / cuero (firme)']], v => change(entry, { fabric: v }, true)),
        select('Sujeta', sim.hold, [['nada', 'Suelta (cae)'], ['cuatro', '4 esquinas'], ['dos', '2 esquinas (colgada)'], ['cortina', 'Cortina (por arriba)']], v => reshape({ hold: v })),
        number('Ancho (mm)', Math.round(sim.w), 50, 6000, 10, v => reshape({ w: v })),
        number(sim.hold === 'cortina' ? 'Alto (mm)' : 'Largo (mm)', Math.round(sim.l), 50, 6000, 10, v => reshape({ l: v })));
      if (sim.hold === 'cortina') body.append(number('Frunce (%)', sim.folds, 0, 200, 10, v => reshape({ folds: v })));
      body.append(select('Detalle', sim.detail, [['baja', 'Bajo (rápido)'], ['media', 'Medio'], ['alta', 'Alto (más pliegues)']], v => change(entry, { detail: v }, true)));
      const pins = el('div', 'soft-btns');
      pins.append(button('📌 Poner alfiler', () => { pinning = !pinning; renderPanel(); }, pinning));
      if (sim.pins.length) pins.append(button('Soltar todo', () => change(entry, { pins: [], hold: 'nada' }, false)));
      body.append(pins, el('div', 'soft-note', pinning
        ? 'Toca la tela donde quieres sujetarla.'
        : 'Puntos naranjas: arrástralos para tirar la tela. Un toque los suelta o los fija.'));
    } else {
      title.textContent = 'Cuerda';
      body.append(
        number('Holgura (%)', sim.slack, 0, 300, 5, v => change(entry, { slack: v }, false)),
        number('Grosor (mm)', sim.radius * 2, 1, 200, 1, v => change(entry, { radius: v / 2 }, false)),
        el('div', 'soft-note', 'Puntos naranjas: arrastra cada punta. Sobre una pieza se engancha en ella. Un toque suelta o fija la punta.'));
    }
  }

  // --- puntos naranjas sobre la vista ---
  const dots = document.createElement('div');
  dots.id = 'softDots';
  wrap.appendChild(dots);
  let drag = null;

  function handles(entry) { // {local, on, key}
    if (entry.kind === 'rope') return [{ key: 'a', local: entry.sim.a, on: entry.sim.pinA }, { key: 'b', local: entry.sim.b, on: entry.sim.pinB }];
    const list = entry.sim.pins.map(([u, v, ...at]) => ({ key: u + ':' + v, u, v, local: at, on: true }));
    const pos = entry.mesh.geometry.attributes.position, { nu, nv } = clothGridSize(entry.sim);
    for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      if (list.some(h => h.u === u && h.v === v)) continue;
      const i = Math.round(v * nv) * (nu + 1) + Math.round(u * nu);
      if (i < pos.count) list.push({ key: u + ':' + v, u, v, local: [pos.getX(i), pos.getY(i), pos.getZ(i)], on: false });
    }
    // las puntas sueltas de la cortina no estorban: solo sus argollas
    return entry.sim.hold === 'cortina' ? list.filter(h => h.on || h.v === 1) : list;
  }

  function freeEndLocal(entry, h) { // una punta suelta de cuerda se muestra donde quedo
    const path = entry.sim.path;
    if (entry.kind !== 'rope' || h.on || !path) return h.local;
    return h.key === 'a' ? path.slice(0, 3) : path.slice(-3);
  }

  function screenOf(world) {
    const { cam, rect } = app.view();
    const p = world.clone().project(cam);
    return { x: rect.x + (p.x + 1) / 2 * rect.w, y: rect.y + (1 - p.y) / 2 * rect.h, ok: p.z < 1 && Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1 };
  }

  function tickDots() {
    const entry = shown != null ? sceneObjects.get(shown) : null;
    const visible = isSoft(entry) && app.objectMode() && !app.isHidden(entry) && !app.dragging() && !app.locked(entry) && !app.posing();
    const list = visible ? handles(entry) : [];
    for (const dot of Array.from(dots.children)) if (!list.some(h => h.key === dot.dataset.key)) dot.remove();
    if (!visible) return;
    entry.mesh.updateWorldMatrix(true, false);
    for (const h of list) {
      let dot = dots.querySelector(`[data-key="${h.key}"]`);
      if (!dot) {
        dot = el('button', 'soft-dot');
        dot.dataset.key = h.key;
        dot.title = 'Arrastrar para mover; un toque suelta o fija';
        dot.addEventListener('pointerdown', onDown);
        dot.addEventListener('pointermove', onMove);
        dot.addEventListener('pointerup', onUp);
        dot.addEventListener('pointercancel', onUp);
        dots.appendChild(dot);
      }
      const s = screenOf(toWorld(entry, freeEndLocal(entry, h)));
      dot.style.display = s.ok ? 'block' : 'none';
      dot.style.left = s.x + 'px';
      dot.style.top = s.y + 'px';
      dot.classList.toggle('on', h.on);
    }
  }

  function setPin(entry, h, local) { // local = null: soltar
    const sim = entry.sim;
    if (entry.kind === 'rope') {
      const end = h.key === 'a' ? 'pinA' : 'pinB';
      sim[end] = !!local;
      if (local) sim[h.key] = local;
    } else {
      sim.pins = sim.pins.filter(p => !(p[0] === h.u && p[1] === h.v));
      if (local) sim.pins.push([h.u, h.v, ...local]);
    }
  }

  function rayAt(clientX, clientY) {
    const { cam, rect } = app.view(), box = wrap.getBoundingClientRect();
    const ndc = new THREE.Vector2((clientX - box.left - rect.x) / rect.w * 2 - 1, -((clientY - box.top - rect.y) / rect.h * 2 - 1));
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, cam);
    return { ray, cam };
  }

  function onDown(ev) {
    ev.preventDefault(); ev.stopPropagation();
    const entry = sceneObjects.get(shown);
    const h = handles(entry).find(x => x.key === ev.currentTarget.dataset.key);
    if (!h) return;
    ev.currentTarget.setPointerCapture(ev.pointerId);
    entry.mesh.updateWorldMatrix(true, false);
    drag = { entry, h, x: ev.clientX, y: ev.clientY, moved: false, at: toWorld(entry, freeEndLocal(entry, h)) };
  }

  function onMove(ev) {
    if (!drag) return;
    ev.preventDefault();
    const { entry, h } = drag;
    if (!drag.moved) {
      if (Math.hypot(ev.clientX - drag.x, ev.clientY - drag.y) < 6) return;
      drag.moved = true;
      // se agarra: queda como alfiler donde esta y la tela sigue el puntero
      entry.mesh.updateWorldMatrix(true, false);
      finish(entry);
      entry.mesh.updateWorldMatrix(true, false);
      setPin(entry, h, drag.at.clone().applyMatrix4(entry.mesh.matrixWorld.clone().invert()).toArray());
      const started = start(entry, false);
      if (started) started.held = true;
      drag.plane = new THREE.Plane().setFromNormalAndCoplanarPoint(app.view().cam.getWorldDirection(new THREE.Vector3()), drag.at);
      drag.targets = solids(entry).map(e => e.mesh);
    }
    const run = runs.get(entry);
    if (!run) return;
    const { ray } = rayAt(ev.clientX, ev.clientY);
    const hit = ray.intersectObjects(drag.targets, false)[0];
    const to = new THREE.Vector3();
    if (hit) {
      to.copy(hit.point).addScaledVector(ray.ray.direction, -(run.body.th + 1));
    } else if (!ray.ray.intersectPlane(drag.plane, to)) return;
    const local = to.clone().applyMatrix4(entry.mesh.matrixWorld.clone().invert()).toArray();
    setPin(entry, h, local);
    const { body } = run;
    let index;
    if (entry.kind === 'rope') index = h.key === 'a' ? 0 : body.n - 1;
    else { const { nu, nv } = clothGridSize(entry.sim); index = Math.round(h.v * nv) * (nu + 1) + Math.round(h.u * nu); }
    body.pins.set(index, to.toArray());
    run.pinList = run.pinList.filter(p => p[0] !== index).concat([[index, local]]);
    body.tethers = body.tethers.filter(t => t[1] !== index); // al tirar, la tela viene detras
    run.frames = 0;
  }

  function onUp() {
    if (!drag) return;
    const { entry, h, moved } = drag;
    drag = null;
    if (moved) {
      if (runs.has(entry)) start(entry, false);
      return;
    }
    // un toque: fijar o soltar (finish puede correr el centro de la pieza)
    finish(entry);
    const now = handles(entry).find(x => x.key === h.key) || h;
    setPin(entry, h, h.on ? null : freeEndLocal(entry, now).slice());
    start(entry, false);
  }

  return {
    addCloth: () => addCloth('tela'),
    addCurtain: () => addCloth('cortina'),
    addRope,
    tick,
    isPinning: () => pinning,
    // toque en la vista con "poner alfiler": devuelve true si lo uso
    tap(clientX, clientY) {
      const entry = shown != null ? sceneObjects.get(shown) : null;
      if (!pinning || !entry || entry.kind !== 'cloth') return false;
      const { ray } = rayAt(clientX, clientY);
      const hit = ray.intersectObject(entry.mesh, false)[0];
      if (!hit) return false;
      pinning = false;
      finish(entry);
      entry.mesh.updateWorldMatrix(true, false);
      const pos = entry.mesh.geometry.attributes.position, p = new THREE.Vector3();
      let best = 0, far = Infinity;
      for (let i = 0; i < pos.count; i++) {
        const d = p.fromBufferAttribute(pos, i).applyMatrix4(entry.mesh.matrixWorld).distanceToSquared(hit.point);
        if (d < far) { far = d; best = i; }
      }
      const { nu, nv } = clothGridSize(entry.sim);
      const u = (best % (nu + 1)) / nu, v = Math.floor(best / (nu + 1)) / nv;
      setPin(entry, { u, v }, [pos.getX(best), pos.getY(best), pos.getZ(best)]);
      start(entry, false);
      return true;
    },
    select(entry) {
      const id = entry ? entry.id : null;
      if (id !== shown) pinning = false;
      shown = id;
      renderPanel();
    },
    finish: () => finish(),
    // para el video: un cuadro de t segundos
    step,
    drop,
    // lo que hay que guardar de una pieza que la linea de tiempo esta moviendo
    rest: entry => rest.get(entry) || null
  };
}
