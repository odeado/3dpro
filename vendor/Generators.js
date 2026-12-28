// Tres generadores como los de Cinema 4D, sobre la misma base del Booleano vivo:
// lo de adentro queda escondido, se toca su silueta para moverlo y el resultado
// se rehace solo.
//   meta  = Metaball: las piezas se funden al acercarse.
//   atom  = Atomos: barras en las lineas y bolitas en los puntos.
//   mask-* = Spline Mask: sumar, restar o cruzar curvas cerradas.
import * as THREE from './three.module.js';
import polygonClipping from './PolygonClipping.js';

export const GEN_LABELS = {
  meta: 'Metaball', atom: 'Átomos',
  'mask-union': 'Spline Mask · Unir', 'mask-subtract': 'Spline Mask · Restar', 'mask-intersect': 'Spline Mask · Cruzar'
};
export const isGenOp = op => Object.prototype.hasOwnProperty.call(GEN_LABELS, op);
export const isMaskOp = op => typeof op === 'string' && op.startsWith('mask-');
export const genName = op => (op === 'meta' ? 'Metaball' : op === 'atom' ? 'Átomos' : 'Spline Mask');
export const genBadge = op => (op === 'meta' ? 'Meta' : op === 'atom' ? 'Átom' : 'Mask');
export const genSymbol = op => ({ meta: '◉', atom: '⬡', 'mask-union': '+', 'mask-subtract': '−', 'mask-intersect': '∩' }[op]);

export const GEN_DEFAULTS = {
  meta: { blend: 16, detail: 2 },
  atom: { bar: 3, ball: 8, lines: 1 },
  mask: { depth: 12 }
};
export const genParams = (op, p) => ({ ...GEN_DEFAULTS[isMaskOp(op) ? 'mask' : op], ...(p || {}) });

// ---------------------------------------------------------------------------
// METABALL: distancia a cada pieza en una grilla, union suave y superficie.
// ---------------------------------------------------------------------------
const fieldCache = new Map(); // clave de la pieza -> campo de distancias

function worldPositions(geometry, matrix) {
  const pos = geometry.attributes.position, index = geometry.index;
  const count = index ? index.count : pos.count;
  const out = new Float32Array(count * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    v.fromBufferAttribute(pos, index ? index.getX(i) : i).applyMatrix4(matrix);
    out[i * 3] = v.x; out[i * 3 + 1] = v.y; out[i * 3 + 2] = v.z;
  }
  return out;
}

// Distancia al cuadrado de un punto a un triangulo (Ericson).
function triDist2(px, py, pz, t, o) {
  const ax = t[o], ay = t[o + 1], az = t[o + 2];
  const abx = t[o + 3] - ax, aby = t[o + 4] - ay, abz = t[o + 5] - az;
  const acx = t[o + 6] - ax, acy = t[o + 7] - ay, acz = t[o + 8] - az;
  const apx = px - ax, apy = py - ay, apz = pz - az;
  const d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz;
  let u = 0, v = 0;
  if (!(d1 <= 0 && d2 <= 0)) {
    const bpx = apx - abx, bpy = apy - aby, bpz = apz - abz;
    const d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz;
    const cpx = apx - acx, cpy = apy - acy, cpz = apz - acz;
    const d5 = abx * cpx + aby * cpy + abz * cpz, d6 = acx * cpx + acy * cpy + acz * cpz;
    const vc = d1 * d4 - d3 * d2, vb = d5 * d2 - d1 * d6, va = d3 * d6 - d5 * d4;
    if (d3 >= 0 && d4 <= d3) u = 1;
    else if (d6 >= 0 && d5 <= d6) v = 1;
    else if (vc <= 0 && d1 >= 0 && d3 <= 0) u = d1 / (d1 - d3);
    else if (vb <= 0 && d2 >= 0 && d6 <= 0) v = d2 / (d2 - d6);
    else if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { v = (d4 - d3) / ((d4 - d3) + (d5 - d6)); u = 1 - v; }
    else { const den = va + vb + vc; if (den !== 0) { u = vb / den; v = vc / den; } }
  }
  const dx = apx - abx * u - acx * v, dy = apy - aby * u - acy * v, dz = apz - abz * u - acz * v;
  return dx * dx + dy * dy + dz * dz;
}

// Distancia con signo de UNA pieza, en los puntos i*cell de la grilla comun.
function pieceField(part, cell, band) {
  const g = part.geometry;
  const key = `${g.uuid}:${g.attributes.position.version}:${part.matrix.elements.map(v => v.toFixed(3)).join(',')}:${cell}:${band.toFixed(2)}`;
  const cached = fieldCache.get(key);
  if (cached) { fieldCache.delete(key); fieldCache.set(key, cached); return cached; }

  const t = worldPositions(g, part.matrix);
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < t.length; i++) {
    const a = i % 3;
    if (t[i] < min[a]) min[a] = t[i];
    if (t[i] > max[a]) max[a] = t[i];
  }
  const lo = min.map(v => Math.floor((v - band) / cell));
  const [nx, ny, nz] = max.map((v, a) => Math.ceil((v + band) / cell) - lo[a] + 1);
  const nxy = nx * ny;
  const d = new Float32Array(nxy * nz).fill(band);

  // 1) Cerca de cada triangulo, la distancia exacta.
  const near = cell * 1.5;
  for (let o = 0; o < t.length; o += 9) {
    const from = [0, 1, 2].map(a => Math.max(0, Math.floor((Math.min(t[o + a], t[o + 3 + a], t[o + 6 + a]) - near) / cell) - lo[a]));
    const to = [0, 1, 2].map(a => Math.min([nx, ny, nz][a] - 1, Math.ceil((Math.max(t[o + a], t[o + 3 + a], t[o + 6 + a]) + near) / cell) - lo[a]));
    for (let k = from[2]; k <= to[2]; k++) for (let j = from[1]; j <= to[1]; j++) for (let i = from[0]; i <= to[0]; i++) {
      const id = i + j * nx + k * nxy;
      const d2 = triDist2((i + lo[0]) * cell, (j + lo[1]) * cell, (k + lo[2]) * cell, t, o);
      if (d2 < d[id] * d[id]) d[id] = Math.sqrt(d2);
    }
  }
  // 2) Mas lejos se propaga desde las vecinas (dos barridos).
  const steps = [];
  for (let dk = -1; dk <= 0; dk++) for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
    if (dk < 0 || dj < 0 || (dj === 0 && di < 0)) steps.push([di, dj, dk, Math.hypot(di, dj, dk) * cell]);
  }
  for (const dir of [1, -1]) {
    for (let kk = 0; kk < nz; kk++) for (let jj = 0; jj < ny; jj++) for (let ii = 0; ii < nx; ii++) {
      const i = dir > 0 ? ii : nx - 1 - ii, j = dir > 0 ? jj : ny - 1 - jj, k = dir > 0 ? kk : nz - 1 - kk;
      const id = i + j * nx + k * nxy;
      let best = d[id];
      for (const s of steps) {
        const x = i + s[0] * dir, y = j + s[1] * dir, z = k + s[2] * dir;
        if (x < 0 || y < 0 || z < 0 || x >= nx || y >= ny || z >= nz) continue;
        const v = d[x + y * nx + z * nxy] + s[3];
        if (v < best) best = v;
      }
      d[id] = best;
    }
  }
  // 3) Signo: se cuenta cuantas veces un rayo en X cruza la pieza.
  const hits = Array.from({ length: ny * nz }, () => []);
  const jy = cell * 1.37e-3, jz = cell * 0.91e-3; // corrido, para no dar justo en una arista
  for (let o = 0; o < t.length; o += 9) {
    const ax = t[o], ay = t[o + 1], az = t[o + 2], bx = t[o + 3], by = t[o + 4], bz = t[o + 5], cx = t[o + 6], cy = t[o + 7], cz = t[o + 8];
    const den = (by - ay) * (cz - az) - (bz - az) * (cy - ay);
    if (Math.abs(den) < 1e-12) continue;
    const j0 = Math.max(0, Math.ceil((Math.min(ay, by, cy) - jy) / cell) - lo[1]), j1 = Math.min(ny - 1, Math.floor((Math.max(ay, by, cy) - jy) / cell) - lo[1]);
    const k0 = Math.max(0, Math.ceil((Math.min(az, bz, cz) - jz) / cell) - lo[2]), k1 = Math.min(nz - 1, Math.floor((Math.max(az, bz, cz) - jz) / cell) - lo[2]);
    for (let k = k0; k <= k1; k++) for (let j = j0; j <= j1; j++) {
      const py = (j + lo[1]) * cell + jy, pz = (k + lo[2]) * cell + jz;
      const u = ((py - ay) * (cz - az) - (pz - az) * (cy - ay)) / den;
      const v = ((by - ay) * (pz - az) - (bz - az) * (py - ay)) / den;
      if (u < 0 || v < 0 || u + v > 1) continue;
      hits[j + k * ny].push(ax + u * (bx - ax) + v * (cx - ax));
    }
  }
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) {
    const row = hits[j + k * ny];
    if (!row.length) continue;
    row.sort((a, b) => a - b);
    let n = 0;
    for (let i = 0; i < nx; i++) {
      const x = (i + lo[0]) * cell;
      while (n < row.length && row[n] < x) n++;
      // impar de los dos lados: una pieza abierta no "se derrama"
      if (n % 2 === 1 && (row.length - n) % 2 === 1) d[i + j * nx + k * nxy] *= -1;
    }
  }

  const field = { d, lo, n: [nx, ny, nz] };
  fieldCache.set(key, field);
  let total = 0;
  fieldCache.forEach(f => { total += f.d.length; });
  for (const k of fieldCache.keys()) {
    if (total <= 6e6 || k === key) break;
    total -= fieldCache.get(k).d.length;
    fieldCache.delete(k);
  }
  return field;
}

// Promedia cada punto con sus vecinos: borra las ondas de la distancia aproximada.
function soften(f, [nx, ny, nz], passes) {
  const next = f.slice(), nxy = nx * ny;
  for (let p = 0; p < passes; p++) {
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) {
      let i = 1 + j * nx + k * nxy;
      for (const end = i + nx - 2; i < end; i++) {
        next[i] = (f[i] * 2 + f[i - 1] + f[i + 1] + f[i - nx] + f[i + nx] + f[i - nxy] + f[i + nxy]) / 8;
      }
    }
    f.set(next);
  }
}

// Normales sacadas del campo (mas lisas que las de las caras de la grilla).
function fieldNormals(positions, f, [nx, ny, nz], lo, cell) {
  const out = new Float32Array(positions.length), nxy = nx * ny, stride = [1, nx, nxy];
  const clamp = (v, max) => Math.min(max - 3, Math.max(1, v));
  for (let o = 0; o < positions.length; o += 3) {
    const g = [0, 1, 2].map(a => positions[o + a] / cell - lo[a]);
    const b = [clamp(Math.floor(g[0]), nx), clamp(Math.floor(g[1]), ny), clamp(Math.floor(g[2]), nz)];
    const t = b.map((v, a) => g[a] - v);
    let x = 0, y = 0, z = 0;
    for (let c = 0; c < 8; c++) {
      const w = (c & 1 ? t[0] : 1 - t[0]) * (c & 2 ? t[1] : 1 - t[1]) * (c & 4 ? t[2] : 1 - t[2]);
      const id = b[0] + (c & 1) + (b[1] + ((c >> 1) & 1)) * nx + (b[2] + (c >> 2)) * nxy;
      x += w * (f[id + stride[0]] - f[id - stride[0]]);
      y += w * (f[id + stride[1]] - f[id - stride[1]]);
      z += w * (f[id + stride[2]] - f[id - stride[2]]);
    }
    const len = Math.hypot(x, y, z) || 1;
    out[o] = x / len; out[o + 1] = y / len; out[o + 2] = z / len;
  }
  return out;
}

// Superficie donde el campo vale 0 ("surface nets"): un punto por celda cruzada.
function surfaceNets(f, n, lo, cell) {
  const [nx, ny, nz] = n, nxy = nx * ny;
  const vert = new Int32Array(f.length).fill(-1);
  const positions = [], index = [];
  const corner = [0, 1, nx, nx + 1, nxy, nxy + 1, nxy + nx, nxy + nx + 1];
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const val = new Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const id = i + j * nx + k * nxy;
    let mask = 0;
    for (let c = 0; c < 8; c++) { val[c] = f[id + corner[c]]; if (val[c] < 0) mask |= 1 << c; }
    if (mask === 0 || mask === 255) continue;
    let x = 0, y = 0, z = 0, count = 0;
    for (const [a, b] of edges) {
      if ((val[a] < 0) === (val[b] < 0)) continue;
      const s = val[a] / (val[a] - val[b]);
      x += (a & 1) + s * ((b & 1) - (a & 1));
      y += ((a >> 1) & 1) + s * (((b >> 1) & 1) - ((a >> 1) & 1));
      z += (a >> 2) + s * ((b >> 2) - (a >> 2));
      count++;
    }
    vert[id] = positions.length / 3;
    positions.push((lo[0] + i + x / count) * cell, (lo[1] + j + y / count) * cell, (lo[2] + k + z / count) * cell);
  }
  const stride = [1, nx, nxy];
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const id = i + j * nx + k * nxy, at = [i, j, k], inside = f[id] < 0;
    for (let a = 0; a < 3; a++) {
      const b = (a + 1) % 3, c = (a + 2) % 3;
      if (at[a] >= n[a] - 1 || at[b] === 0 || at[c] === 0 || at[b] >= n[b] - 1 || at[c] >= n[c] - 1) continue;
      if (inside === (f[id + stride[a]] < 0)) continue;
      const q = [vert[id - stride[b] - stride[c]], vert[id - stride[c]], vert[id], vert[id - stride[b]]];
      if (q.some(v => v < 0)) continue;
      if (!inside) q.reverse();
      index.push(q[0], q[1], q[2], q[0], q[2], q[3]);
    }
  }
  return { positions, index };
}

function finishGeometry(positions, index, normals) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(index);
  if (normals) geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  else geo.computeVertexNormals();
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(positions.length / 3 * 2), 2));
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

// parts: [{ geometry, matrix }]
function computeMeta(parts, params) {
  if (!parts.length) return null;
  const box = new THREE.Box3(), all = new THREE.Box3(), size = new THREE.Vector3();
  let biggest = 0;
  parts.forEach(p => {
    if (!p.geometry.boundingBox) p.geometry.computeBoundingBox();
    box.copy(p.geometry.boundingBox).applyMatrix4(p.matrix);
    all.union(box);
    box.getSize(size);
    biggest = Math.max(biggest, size.x, size.y, size.z);
  });
  const blend = Math.max(0.01, params.blend);
  const perPiece = [0, 18, 28, 44][params.detail] || 28;
  all.getSize(size);
  const roughest = Math.cbrt((size.x + 2 * blend) * (size.y + 2 * blend) * (size.z + 2 * blend) / 1.8e6);
  // en escalones, para que mover una pieza no obligue a rehacer las demas
  const cell = +Math.pow(1.12, Math.ceil(Math.log(Math.max(biggest / perPiece, roughest, 0.2)) / Math.log(1.12))).toFixed(4);
  const band = blend + cell * 3;

  const fields = parts.map(p => pieceField(p, cell, band));
  const lo = [0, 1, 2].map(a => Math.min(...fields.map(f => f.lo[a])));
  const n = [0, 1, 2].map(a => Math.max(...fields.map(f => f.lo[a] + f.n[a])) - lo[a]);
  if (n[0] * n[1] * n[2] > 8e6) return null; // piezas demasiado separadas
  const total = new Float32Array(n[0] * n[1] * n[2]).fill(band);
  fields.forEach(f => {
    for (let k = 0; k < f.n[2]; k++) for (let j = 0; j < f.n[1]; j++) {
      let from = (j + k * f.n[1]) * f.n[0];
      let to = (f.lo[0] - lo[0]) + (f.lo[1] - lo[1] + j) * n[0] + (f.lo[2] - lo[2] + k) * n[0] * n[1];
      for (let i = 0; i < f.n[0]; i++, from++, to++) {
        const a = total[to], b = f.d[from];
        const h = Math.max(blend - Math.abs(a - b), 0) / blend;
        total[to] = Math.min(a, b) - h * h * blend * 0.25;
      }
    }
  });
  soften(total, n, 3);
  const { positions, index } = surfaceNets(total, n, lo, cell);
  return index.length ? finishGeometry(positions, index, fieldNormals(positions, total, n, lo, cell)) : null;
}

// ---------------------------------------------------------------------------
// ATOMOS: barras en las lineas de la malla y bolitas en las puntas.
// ---------------------------------------------------------------------------
const MAX_BARS = 6000;

// Cuantos cortes usar en cada figura de fabrica con "Pocas" y "Más" lineas.
const COARSE = {
  cube: [{ segX: 1, segY: 1, segZ: 1 }, { segX: 3, segY: 3, segZ: 3 }],
  sphere: [{ widthSegs: 12, heightSegs: 8 }, { widthSegs: 24, heightSegs: 16 }],
  cylinder: [{ radialSegs: 12, heightSegs: 1 }, { radialSegs: 24, heightSegs: 4 }],
  cone: [{ radialSegs: 12, heightSegs: 1 }, { radialSegs: 24, heightSegs: 4 }],
  torus: [{ radialSegs: 8, tubularSegs: 18 }, { radialSegs: 12, tubularSegs: 36 }],
  capsule: [{ capSegs: 2, radialSegs: 10 }, { capSegs: 4, radialSegs: 18 }],
  pipe: [{ radialSegs: 12 }, { radialSegs: 24 }],
  disc: [{ segs: 12 }, { segs: 24 }],
  plane: [{ segW: 3, segH: 3 }, { segW: 8, segH: 8 }]
};

// Parametros con menos cortes para una figura sin retoques (null = usar su malla).
export function coarseParams(entry, params) {
  const level = genParams('atom', params).lines;
  if (level > 2 || entry.sculpted || entry.corners || entry._rig || !COARSE[entry.kind]) return null;
  const cut = COARSE[entry.kind][level - 1];
  const out = { ...(entry.primParams || {}) };
  for (const k in cut) out[k] = out[k] != null ? Math.min(out[k], cut[k]) : cut[k];
  return out;
}

// Lineas de una malla sin las diagonales de cada cuadrado.
function meshLines(t) {
  const ids = new Map(), points = [], edges = new Map();
  const vid = o => {
    const key = `${Math.round(t[o] * 100)},${Math.round(t[o + 1] * 100)},${Math.round(t[o + 2] * 100)}`;
    let id = ids.get(key);
    if (id === undefined) { ids.set(key, id = points.length); points.push(new THREE.Vector3(t[o], t[o + 1], t[o + 2])); }
    return id;
  };
  const ab = new THREE.Vector3(), ac = new THREE.Vector3();
  for (let o = 0; o < t.length; o += 9) {
    const tri = [vid(o), vid(o + 3), vid(o + 6)];
    if (tri[0] === tri[1] || tri[1] === tri[2] || tri[0] === tri[2]) continue;
    const normal = new THREE.Vector3().crossVectors(ab.subVectors(points[tri[1]], points[tri[0]]), ac.subVectors(points[tri[2]], points[tri[0]]));
    if (normal.lengthSq() < 1e-8) continue;
    normal.normalize();
    const len = [0, 1, 2].map(i => points[tri[i]].distanceTo(points[tri[(i + 1) % 3]]));
    const longest = Math.max(...len);
    for (let i = 0; i < 3; i++) {
      const a = tri[i], b = tri[(i + 1) % 3];
      const key = a < b ? a * 1e7 + b : b * 1e7 + a;
      let e = edges.get(key);
      if (!e) edges.set(key, e = { a, b, normals: [], longest: 0 });
      e.normals.push(normal);
      if (len[i] >= longest - 1e-3) e.longest++;
    }
  }
  const list = [...edges.values()];
  let lines = list.filter(e => !(e.normals.length === 2 && e.longest === 2 && e.normals[0].dot(e.normals[1]) > 0.9));
  // Demasiado densa: quedan solo los bordes marcados.
  if (lines.length > MAX_BARS) lines = list.filter(e => e.normals.length !== 2 || e.normals[0].dot(e.normals[1]) < 0.966);
  return { points, lines: lines.slice(0, MAX_BARS) };
}

function computeAtom(parts, params) {
  const positions = [], normals = [], index = [];
  const rod = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const v = new THREE.Vector3(), nm = new THREE.Matrix3(), dir = new THREE.Vector3(), mid = new THREE.Vector3(), scale = new THREE.Vector3();
  const add = (geo, matrix) => {
    const p = geo.attributes.position, nn = geo.attributes.normal, base = positions.length / 3;
    nm.getNormalMatrix(matrix);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(matrix);
      positions.push(v.x, v.y, v.z);
      v.fromBufferAttribute(nn, i).applyMatrix3(nm).normalize();
      normals.push(v.x, v.y, v.z);
    }
    if (geo.index) for (let i = 0; i < geo.index.count; i++) index.push(base + geo.index.getX(i));
    else for (let i = 0; i < p.count; i++) index.push(base + i);
  };
  parts.forEach(part => {
    const { points, lines } = meshLines(worldPositions(part.geometry, part.matrix));
    const used = new Set();
    const detail = points.length > 1500 ? 0 : 1;
    const ball = new THREE.SphereGeometry(1, detail ? 12 : 6, detail ? 8 : 4);
    lines.forEach(e => {
      used.add(e.a); used.add(e.b);
      if (params.bar <= 0) return;
      dir.subVectors(points[e.b], points[e.a]);
      const length = dir.length();
      q.setFromUnitVectors(up, dir.divideScalar(length));
      mid.addVectors(points[e.a], points[e.b]).multiplyScalar(0.5);
      add(rod, m.compose(mid, q, scale.set(params.bar / 2, length, params.bar / 2)));
    });
    if (params.ball > 0) used.forEach(i => add(ball, m.makeScale(params.ball / 2, params.ball / 2, params.ball / 2).setPosition(points[i])));
    ball.dispose();
  });
  rod.dispose();
  return index.length ? finishGeometry(positions, index, normals) : null;
}

// ---------------------------------------------------------------------------
// SPLINE MASK: operaciones entre curvas cerradas, en el plano de la primera.
// ---------------------------------------------------------------------------
// Plano de una curva: ejes u, v (como se ve de frente) y la normal n.
function planeOf(points) {
  const n = new THREE.Vector3(), c = new THREE.Vector3();
  points.forEach((a, i) => {
    const b = points[(i + 1) % points.length];
    n.x += (a.y - b.y) * (a.z + b.z);
    n.y += (a.z - b.z) * (a.x + b.x);
    n.z += (a.x - b.x) * (a.y + b.y);
    c.add(a);
  });
  c.divideScalar(points.length);
  if (n.lengthSq() < 1e-9) n.set(0, 0, 1);
  n.normalize();
  const abs = [Math.abs(n.x), Math.abs(n.y), Math.abs(n.z)];
  const main = abs.indexOf(Math.max(...abs));
  if (abs[main] > 0.995) n.set(0, 0, 0).setComponent(main, 1);
  else if (n.getComponent(main) < 0) n.negate();
  const u = main === 0 ? new THREE.Vector3(0, 0, -1) : new THREE.Vector3(1, 0, 0);
  u.addScaledVector(n, -u.dot(n)).normalize();
  const v = new THREE.Vector3().crossVectors(n, u);
  return { u, v, n, w: c.dot(n) };
}

// groups: una lista por cada cosa de adentro; cada una con curvas [Vector3...]
export function maskPolygons(groups, op) {
  const used = groups.map(g => g.filter(c => c.length >= 3)).filter(g => g.length);
  if (!used.length) return null;
  const plane = planeOf(used[0][0]);
  const r = x => Math.round(x * 1e3) / 1e3;
  const shapes = used.map(curves => {
    const polys = curves.map(pts => [pts.map(p => [r(p.dot(plane.u)), r(p.dot(plane.v))])]);
    return polygonClipping.union(polys[0], ...polys.slice(1));
  });
  let out = shapes[0];
  if (shapes.length > 1) {
    const rest = shapes.slice(1);
    if (op === 'mask-subtract') out = polygonClipping.difference(out, ...rest);
    else if (op === 'mask-intersect') out = polygonClipping.intersection(out, ...rest);
    else out = polygonClipping.union(out, ...rest);
  }
  return out.length ? { polygons: out, plane } : null;
}

function computeMask(groups, op, params) {
  let result;
  try { result = maskPolygons(groups, op); } catch (err) { console.warn('Spline Mask:', err); return null; }
  if (!result) return null;
  const { polygons, plane } = result;
  const vec = ring => ring.slice(0, -1).map(([x, y]) => new THREE.Vector2(x, y));
  const shapes = polygons.map(([outer, ...holes]) => {
    const shape = new THREE.Shape(vec(outer));
    shape.holes = holes.map(h => new THREE.Path(vec(h)));
    return shape;
  });
  const depth = Math.max(0.5, params.depth);
  const geo = new THREE.ExtrudeGeometry(shapes, { depth, bevelEnabled: false });
  geo.translate(0, 0, plane.w - depth / 2);
  geo.applyMatrix4(new THREE.Matrix4().makeBasis(plane.u, plane.v, plane.n));
  geo.clearGroups();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

// Dibujo plano del resultado, para hacerlo calcomania. Devuelve tambien su tamaño.
export function maskCanvas(groups, op, color) {
  const result = maskPolygons(groups, op);
  if (!result) return null;
  const all = result.polygons.flatMap(p => p[0]);
  const xs = all.map(p => p[0]), ys = all.map(p => p[1]);
  const x0 = Math.min(...xs), y1 = Math.max(...ys), w = Math.max(...xs) - x0, h = y1 - Math.min(...ys);
  if (!(w > 0 && h > 0)) return null;
  const k = 1024 / Math.max(w, h);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w * k));
  canvas.height = Math.max(1, Math.round(h * k));
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = color;
  ctx.beginPath();
  result.polygons.forEach(poly => poly.forEach(ring => {
    ring.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo']((x - x0) * k, (y1 - y) * k));
    ctx.closePath();
  }));
  ctx.fill('evenodd');
  return { canvas, width: w, height: h, plane: result.plane, center: { x: x0 + w / 2, y: y1 - h / 2 } };
}

// groups: [[{ entry, matrix, geometry, points }]]
export function computeGenerator(op, params, groups) {
  const p = genParams(op, params);
  if (isMaskOp(op)) return computeMask(groups.map(g => g.map(x => x.points)), op, p);
  const parts = groups.flat();
  return op === 'meta' ? computeMeta(parts, p) : computeAtom(parts, p);
}

// ---------------------------------------------------------------------------
// Panel de Atributos
// ---------------------------------------------------------------------------
export function createGenPanel(anchor, actions) {
  const box = document.createElement('div');
  box.id = 'genPropsSection';
  box.style.display = 'none';
  box.className = anchor.className;
  anchor.parentNode.insertBefore(box, anchor);
  let shown = '';

  const style = document.createElement('style');
  style.textContent = `
    #genPropsSection h4 { margin: 0 0 6px; font-size: 11px; }
    #genPropsSection label { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin: 4px 0; font-size: 11px; }
    #genPropsSection input, #genPropsSection select { width: 110px; background: #1d1d1d; color: #eee; border: 1px solid #444; border-radius: 3px; padding: 3px 5px; }
    #genPropsSection button.gen-btn { display: block; width: 100%; margin-top: 5px; padding: 6px; border: 0; border-radius: 3px; background: #3a3a3a; color: #eee; font-size: 11px; cursor: pointer; }
    #genPropsSection p { margin: 6px 0 0; font-size: 10.5px; opacity: .65; line-height: 1.35; }
  `;
  document.head.appendChild(style);

  const el = (tag, props, ...kids) => {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...kids);
    return node;
  };
  const field = (label, control) => el('label', {}, el('span', { textContent: label }), control);
  const number = (key, value, min, max, step) => {
    const input = el('input', { type: 'number', min, max, step, value });
    input.dataset.key = key;
    const read = () => Math.min(max, Math.max(min, parseFloat(input.value)));
    const apply = done => { const v = read(); if (Number.isFinite(v)) actions.setParam(key, v, done); };
    input.addEventListener('input', () => apply(false));
    input.addEventListener('scrub', () => apply(false));
    input.addEventListener('change', () => apply(true));
    return input;
  };
  const select = (options, value, onChange) => {
    const s = el('select', {}, ...options.map(([v, t]) => el('option', { value: v, textContent: t })));
    s.value = String(value);
    s.addEventListener('change', () => onChange(s.value));
    return s;
  };
  const button = (text, fn) => {
    const b = el('button', { type: 'button', className: 'gen-btn', textContent: text });
    b.addEventListener('click', fn);
    return b;
  };

  return {
    // gen: el generador en uso (o null); candidates: [[id, nombre]] que se pueden meter
    update(gen, candidates) {
      if (!gen) { box.style.display = 'none'; shown = ''; return; }
      box.style.display = 'block';
      const op = gen.boolOp, p = genParams(op, gen.genP);
      const sig = `${gen.id}|${op}|${JSON.stringify(candidates)}`;
      // mientras se arrastra un valor no se rearma el panel
      if (sig === shown) {
        box.querySelectorAll('input[data-key]').forEach(i => { if (document.activeElement !== i) i.value = p[i.dataset.key]; });
        return;
      }
      shown = sig;
      box.replaceChildren(el('h4', { textContent: genName(op) }));
      if (op === 'meta') {
        box.append(
          field('Fusión (mm)', number('blend', p.blend, 0, 80, 1)),
          field('Detalle', select([[1, 'Rápido'], [2, 'Normal'], [3, 'Fino']], p.detail, v => actions.setParam('detail', +v, true))),
          button('➕ Agregar bola', actions.addBall));
      } else if (op === 'atom') {
        box.append(
          field('Barras (mm)', number('bar', p.bar, 0, 40, 0.5)),
          field('Bolitas (mm)', number('ball', p.ball, 0, 60, 0.5)),
          field('Líneas', select([[1, 'Pocas'], [2, 'Más'], [3, 'Todas']], p.lines, v => actions.setParam('lines', +v, true))));
      } else {
        box.append(
          field('Operación', select([['mask-subtract', 'Restar'], ['mask-union', 'Unir'], ['mask-intersect', 'Cruzar']], op, actions.setOp)),
          field('Grosor (mm)', number('depth', p.depth, 0.5, 500, 1)),
          button('🏷️ Hacer calcomanía', actions.toDecal));
      }
      if (candidates.length) {
        box.append(field(isMaskOp(op) ? 'Meter curva' : 'Meter pieza',
          select([['', 'Elegir...'], ...candidates], '', v => { if (v) actions.addPiece(+v); })));
      }
      box.append(
        button('Soltar piezas', actions.release),
        button('Convertir en pieza', actions.flatten),
        el('p', { textContent: 'Toca el resultado y vuelve a tocar para mover lo de adentro.' }));
    }
  };
}
