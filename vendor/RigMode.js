import * as THREE from './three.module.js';

// Esqueleto para personajes ("monos"). Aca vive solo la matematica: donde va
// cada hueso, cuanto obedece cada vertice a cada hueso, y como queda la malla
// en una pose. La parte de botones y arrastres esta en main.js.
//
// Los huesos llevan los nombres de Mixamo porque el editor de video
// (ExploradorR) y casi cualquier programa 3D reconocen a una persona por esos
// nombres. El personaje mira hacia +Z, asi que SU izquierda esta en +X.
//
// Todo se calcula en "espacio del cuerpo": los ejes de la figura con su escala
// ya aplicada, para que un cubo estirado no deforme los brazos al girarlos.

const SIDES = [['l', 'Left', 'izq'], ['r', 'Right', 'der']];
export const HUMAN_BONES = [
  { key: 'hips', name: 'Cadera', bone: 'Hips', parent: null },
  { key: 'spine', name: 'Pecho', bone: 'Spine', parent: 'hips' },
  { key: 'head', name: 'Cabeza', bone: 'Head', parent: 'spine' },
  ...SIDES.flatMap(([s, en, es]) => [
    { key: 'arm_' + s, name: 'Hombro ' + es, bone: en + 'Arm', parent: 'spine' },
    { key: 'elbow_' + s, name: 'Codo ' + es, bone: en + 'ForeArm', parent: 'arm_' + s },
    { key: 'hand_' + s, name: 'Mano ' + es, bone: en + 'Hand', parent: 'elbow_' + s },
    { key: 'leg_' + s, name: 'Pierna ' + es, bone: en + 'UpLeg', parent: 'hips' },
    { key: 'knee_' + s, name: 'Rodilla ' + es, bone: en + 'Leg', parent: 'leg_' + s },
    { key: 'foot_' + s, name: 'Pie ' + es, bone: en + 'Foot', parent: 'knee_' + s }
  ])
];

export const mirrorKey = (key) => /_l$/.test(key) ? key.slice(0, -1) + 'r' : /_r$/.test(key) ? key.slice(0, -1) + 'l' : null;

// ---------------------------------------------------------------- acomodar
// Corta la figura a una altura (o a un ancho) y devuelve los tramos macizos,
// de menor a mayor: [{ a, b, z }], con z = centro en profundidad.
function sliceIntervals(tris, axis, level) {
  const other = axis === 1 ? 0 : 1;
  const segs = [];
  for (let t = 0; t < tris.length; t += 9) {
    const pts = [];
    for (let e = 0; e < 3; e++) {
      const i = t + e * 3, j = t + ((e + 1) % 3) * 3;
      const da = tris[i + axis] - level, db = tris[j + axis] - level;
      if ((da < 0) === (db < 0)) continue;
      const f = da / (da - db);
      pts.push([tris[i + other] + (tris[j + other] - tris[i + other]) * f, tris[i + 2] + (tris[j + 2] - tris[i + 2]) * f]);
    }
    if (pts.length === 2) segs.push({ a: Math.min(pts[0][0], pts[1][0]), b: Math.max(pts[0][0], pts[1][0]), z0: Math.min(pts[0][1], pts[1][1]), z1: Math.max(pts[0][1], pts[1][1]) });
  }
  segs.sort((p, q) => p.a - q.a);
  const out = [];
  segs.forEach(s => {
    const last = out[out.length - 1];
    if (last && s.a <= last.b + 1e-3) { last.b = Math.max(last.b, s.b); last.z0 = Math.min(last.z0, s.z0); last.z1 = Math.max(last.z1, s.z1); }
    else out.push({ ...s });
  });
  return out.map(s => ({ a: s.a, b: s.b, z: (s.z0 + s.z1) / 2, z1: s.z1 }));
}

/**
 * Mira la silueta de la figura y decide donde va cada articulacion.
 * `tris`: 9 numeros por triangulo, en espacio del cuerpo.
 */
export function fitHumanoid(tris) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < tris.length; i++) { const a = i % 3; if (tris[i] < min[a]) min[a] = tris[i]; if (tris[i] > max[a]) max[a] = tris[i]; }
  const h = Math.max(1e-3, max[1] - min[1]), w = Math.max(1e-3, max[0] - min[0]);
  const cx = (min[0] + max[0]) / 2, cz = (min[2] + max[2]) / 2;
  const Y = f => min[1] + h * f;
  const N = 80, rows = [];
  for (let i = 0; i < N; i++) {
    const y = Y((i + 0.5) / N + 1e-5), iv = sliceIntervals(tris, 1, y);
    const mid = iv.find(s => s.a <= cx + w * 0.01 && s.b >= cx - w * 0.01) || null;
    rows.push({ y, iv, mid, half: mid ? Math.max(mid.b - cx, cx - mid.a) : 0 });
  }
  const rightOf = (row) => row.iv.filter(s => s.a > cx);

  // Entrepierna: la primera altura donde ya hay cuerpo en el centro.
  let c = rows.findIndex(r => r.mid);
  const hasLegs = c >= N * 0.06 && c < N * 0.75;
  const crotch = hasLegs ? rows[c].y : Y(0.38);
  if (!hasLegs) c = Math.round(N * 0.38);
  const body = rows.slice(c).filter(r => r.mid);
  const widths = body.map(r => r.half).sort((a, b) => a - b);
  const reach = Math.max(max[0] - cx, cx - min[0]);
  // Medio ancho del tronco: justo encima de la entrepierna.
  const low = rows.slice(c, c + Math.max(3, Math.round(N * 0.08))).filter(r => r.mid).map(r => r.half).sort((a, b) => a - b);
  const torso = low.length ? low[low.length >> 1] : (widths[widths.length >> 1] || w * 0.25);

  // Brazos. Abajo y separados del cuerpo: aparecen como un tramo aparte.
  let shoulder = null, hand = null;
  let apart = [], run = [];
  rows.forEach((r, i) => {
    // por encima de los hombros no se buscan brazos: ahi estan las orejas
    run = i >= c && r.y < Y(0.7) && r.mid && rightOf(r).length ? [...run, i] : [];
    if (run.length > apart.length) apart = run; // el tramo mas largo: el brazo, no una punta del hombro
  });
  if (apart.length > N * 0.08) {
    const topI = apart[apart.length - 1];
    const outer = r => { const v = rightOf(r); return v[v.length - 1]; };
    let lowI = topI, cur = outer(rows[topI]), handX = (cur.a + cur.b) / 2, handZ = cur.z;
    const at = { x: handX, z: handZ };
    for (let i = topI - 1; i >= 0; i--) {
      const s = rightOf(rows[i]).filter(q => q.a < cur.b && q.b > cur.a).pop();
      if (!s || (!rows[i].mid && rightOf(rows[i]).length < 2)) break;
      cur = s; lowI = i; handX = (s.a + s.b) / 2; handZ = s.z;
    }
    const r = Math.max(h * 0.02, (cur.b - cur.a) / 2);
    shoulder = [Math.min(at.x - cx, reach - r), rows[topI].y + r * 0.6, at.z];
    hand = [handX - cx, rows[lowI].y, handZ];
  } else if (reach > torso * 1.22) {
    // Brazos abiertos: se mira la figura de costado, cortando a lo ancho.
    const cut = f => { const s = sliceIntervals(tris, 0, cx + f).filter(q => (q.a + q.b) / 2 < Y(0.72)); return s.length ? s.reduce((p, q) => (q.b - q.a < p.b - p.a ? q : p)) : null; };
    const tip = cut(torso + (reach - torso) * 0.93), near = cut(torso + (reach - torso) * 0.12);
    if (tip && near && near.b - near.a < h * 0.45) {
      shoulder = [torso * 0.92, (near.a + near.b) / 2, near.z];
      hand = [reach, (tip.a + tip.b) / 2, tip.z];
    }
  }
  // Cuello: lo mas angosto entre los hombros y la coronilla.
  const from = shoulder ? shoulder[1] + h * 0.03 : Y(0.6);
  const upper = body.filter(r => r.y > from && r.y < Y(0.93));
  let neck = shoulder ? shoulder[1] + (max[1] - shoulder[1]) * 0.2 : Y(0.7);
  if (upper.length > 2) {
    const thin = Math.min(...upper.map(r => r.half)), wide = Math.max(...upper.map(r => r.half));
    if (thin < wide * 0.85) { const nk = upper.filter(r => r.half <= thin * 1.04); neck = nk[nk.length - 1].y; }
  }
  if (!shoulder) { shoulder = [Math.min(torso, reach) * 0.86, neck - h * 0.05, cz]; hand = [reach * 0.94, crotch + h * 0.02, cz]; }
  neck = Math.max(neck, shoulder[1]);

  // Piernas: el centro de cada una, abajo y a media altura.
  const legAt = (f) => {
    if (!hasLegs) return null;
    const r = rows[Math.max(0, Math.min(c - 1, Math.round((c - 1) * f)))], v = rightOf(r);
    return v.length ? v[0] : null;
  };
  const hipCut = legAt(0.9), kneeCut = legAt(0.5), ankleCut = legAt(0.22), soleCut = legAt(0);
  const legX = s => (s ? (s.a + s.b) / 2 - cx : torso * 0.5);
  const footY = min[1] + Math.min(h * 0.08, (crotch - min[1]) * 0.2);
  const pelvis = crotch + Math.min(h * 0.08, (shoulder[1] - crotch) * 0.25);
  const midZ = (y) => { const r = body.reduce((p, q) => (Math.abs(q.y - y) < Math.abs(p.y - y) ? q : p), body[0]); return r ? r.mid.z : cz; };

  const pos = {
    hips: [cx, pelvis, midZ(pelvis)],
    spine: [cx, pelvis + (shoulder[1] - pelvis) * 0.4, midZ((pelvis + shoulder[1]) / 2)],
    head: [cx, neck, midZ(neck)]
  };
  const tip = { head: [cx, max[1], midZ(Y(0.95))] };
  const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  SIDES.forEach(([s], i) => {
    const m = i ? -1 : 1, side = p => [cx + m * p[0], p[1], p[2]];
    const wrist = lerp(shoulder, hand, 0.86);
    pos['arm_' + s] = side(shoulder);
    pos['elbow_' + s] = side(lerp(shoulder, hand, 0.45));
    pos['hand_' + s] = side(wrist);
    tip['hand_' + s] = side(hand);
    pos['leg_' + s] = side([legX(hipCut), crotch, hipCut ? hipCut.z : cz]);
    pos['knee_' + s] = side([legX(kneeCut || hipCut), (crotch + footY) / 2, kneeCut ? kneeCut.z : cz]);
    pos['foot_' + s] = side([legX(ankleCut || hipCut), footY, ankleCut ? ankleCut.z : cz]);
    tip['foot_' + s] = side([legX(soleCut || hipCut), min[1] + (footY - min[1]) * 0.4, soleCut ? soleCut.z1 : cz]);
  });
  // Una cabeza ancha se reclama a lo ancho: si no, sus esquinas de abajo
  // quedan mas cerca del hombro que del hueso del centro.
  const top = max[1] - neck, fill = [0.22, 0.5, 0.8].map(f => {
    const y = neck + top * f, r = body.filter(q => q.y > neck).reduce((p, q) => (!p || Math.abs(q.y - y) < Math.abs(p.y - y) ? q : p), null);
    return r ? [[cx - r.half * 0.75, y, r.mid.z], [cx + r.half * 0.75, y, r.mid.z]] : null;
  }).filter(Boolean);
  return HUMAN_BONES.map(b => ({ key: b.key, name: b.name, bone: b.bone, parent: b.parent, pos: pos[b.key], tip: tip[b.key] || null, fill: b.key === 'head' ? fill : [] }));
}

// ------------------------------------------------------------------- malla
/**
 * Copia sin indice con los triangulos largos partidos, para que haya vertices
 * donde doblar. La forma no cambia, y dos caras vecinas parten su borde comun
 * en el mismo lugar, asi que no se abren grietas.
 */
export function densify(geometry, scale, maxEdge, maxTris = 24000) {
  const src = geometry.index ? geometry.toNonIndexed() : geometry;
  if (!src.attributes.normal) src.computeVertexNormals();
  const P = src.attributes.position, N = src.attributes.normal, U = src.attributes.uv;
  const E = src.attributes.rigW; // reparto del archivo: se parte junto con los triangulos
  const read = i => [P.getX(i), P.getY(i), P.getZ(i), N.getX(i), N.getY(i), N.getZ(i), U ? U.getX(i) : 0, U ? U.getY(i) : 0,
    ...(E ? E.array.subarray(i * E.itemSize, (i + 1) * E.itemSize) : [])];
  const len = (a, b) => Math.hypot((a[0] - b[0]) * scale.x, (a[1] - b[1]) * scale.y, (a[2] - b[2]) * scale.z);
  const mid = (a, b) => a.map((v, i) => (v + b[i]) / 2);
  const ranges = src.groups.length ? src.groups.map(g => ({ ...g })) : [{ start: 0, count: P.count, materialIndex: 0 }];
  let parts = ranges.map(g => { const l = []; for (let i = g.start; i + 2 < Math.min(P.count, g.start + g.count); i += 3) l.push([read(i), read(i + 1), read(i + 2)]); return l; });
  for (let pass = 0; pass < 7; pass++) {
    let total = 0, split = false;
    const next = parts.map(l => {
      const o = [];
      l.forEach(([a, b, c]) => {
        const ab = len(a, b) > maxEdge, bc = len(b, c) > maxEdge, ca = len(c, a) > maxEdge;
        if (!ab && !bc && !ca) { o.push([a, b, c]); return; }
        split = true;
        const x = ab && mid(a, b), y = bc && mid(b, c), z = ca && mid(c, a);
        if (ab && bc && ca) o.push([a, x, z], [x, b, y], [z, y, c], [x, y, z]);
        else if (ab && bc) o.push([x, b, y], [a, x, y], [a, y, c]);
        else if (bc && ca) o.push([y, c, z], [b, y, z], [b, z, a]);
        else if (ca && ab) o.push([z, a, x], [c, z, x], [c, x, b]);
        else if (ab) o.push([a, x, c], [x, b, c]);
        else if (bc) o.push([b, y, a], [y, c, a]);
        else o.push([c, z, b], [z, a, b]);
      });
      total += o.length;
      return o;
    });
    if (!split || total > maxTris) break;
    parts = next;
  }
  const n = parts.reduce((s, l) => s + l.length, 0) * 3;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = U ? new Float32Array(n * 2) : null;
  const geo = new THREE.BufferGeometry();
  const ext = E ? new Float32Array(n * E.itemSize) : null;
  let v = 0;
  parts.forEach((l, g) => {
    const start = v;
    l.forEach(t => t.forEach(q => { pos.set(q.slice(0, 3), v * 3); nor.set(q.slice(3, 6), v * 3); if (uv) uv.set(q.slice(6, 8), v * 2); if (ext) ext.set(q.slice(8), v * E.itemSize); v++; }));
    if (src.groups.length) geo.addGroup(start, v - start, ranges[g].materialIndex);
  });
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  if (uv) geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  if (ext) geo.setAttribute('rigW', new THREE.BufferAttribute(ext, E.itemSize));
  return geo;
}

// Tramos que "posee" cada hueso, para medir distancias.
function boneSegments(bones) {
  const index = new Map(bones.map((b, i) => [b.key, i]));
  const segs = bones.map(() => []);
  bones.forEach((b, i) => {
    if (b.tip) segs[i].push([b.pos, b.tip]);
    if (b.fill) segs[i].push(...b.fill);
    const p = b.parent != null ? index.get(b.parent) : null;
    if (p == null) return;
    // La cadera y el pecho llegan casi hasta la pierna o el hombro: asi el
    // tronco no se va detras del brazo cuando este sube.
    const wide = bones[p].key === 'hips' || bones[p].key === 'spine' ? (/^(leg|arm)_/.test(b.key) ? 0.72 : 1) : 1;
    segs[p].push([bones[p].pos, bones[p].pos.map((v, k) => v + (b.pos[k] - v) * wide)]);
  });
  segs.forEach((s, i) => { if (!s.length) s.push([bones[i].pos, bones[i].pos]); });
  return segs;
}

function distToSegment(p, [a, b]) {
  let dot = 0, len = 0;
  for (let k = 0; k < 3; k++) { dot += (p[k] - a[k]) * (b[k] - a[k]); len += (b[k] - a[k]) ** 2; }
  const t = len > 1e-9 ? Math.max(0, Math.min(1, dot / len)) : 0;
  return Math.hypot(...a.map((v, k) => p[k] - v - (b[k] - v) * t));
}

export const distToBone = (bones, i, p) => Math.min(...boneSegments(bones)[i].map(s => distToSegment(p, s)));

export function nearestBone(bones, p) {
  let best = 0, d = Infinity;
  boneSegments(bones).forEach((list, i) => list.forEach(s => { const q = distToSegment(p, s); if (q < d) { d = q; best = i; } }));
  return best;
}

/**
 * Cuanto obedece cada vertice a cada hueso. La distancia se mide caminando POR
 * DENTRO de la figura (en una grilla de cubitos): una mano pegada a la pierna
 * sigue siendo del brazo, y una cabeza grande no se engancha del hombro.
 * `P`: vertices sueltos de a 3 por triangulo, en espacio del cuerpo.
 */
export function computeWeights(P, bones) {
  const count = P.length / 3, B = bones.length;
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < P.length; i++) { const a = i % 3; if (P[i] < min[a]) min[a] = P[i]; if (P[i] > max[a]) max[a] = P[i]; }
  const big = Math.max(max[0] - min[0], max[1] - min[1], max[2] - min[2], 1e-3), cell = big / 56;
  const org = min.map(v => v - cell * 1.37), dim = max.map((v, k) => Math.ceil((v - org[k]) / cell) + 2);
  const [nx, ny, nz] = dim, size = nx * ny * nz, solid = new Uint8Array(size);
  const cellOf = (x, y, z) => Math.floor((x - org[0]) / cell) + nx * (Math.floor((y - org[1]) / cell) + ny * Math.floor((z - org[2]) / cell));

  // Cascara, y cruces de cada columna para rellenar el interior.
  const cross = new Map();
  for (let t = 0; t < P.length; t += 9) {
    const [ax, ay, az, bx, by, bz, qx, qy, qz] = P.subarray(t, t + 9);
    const edge = Math.max(Math.hypot(bx - ax, by - ay, bz - az), Math.hypot(qx - bx, qy - by, qz - bz), Math.hypot(ax - qx, ay - qy, az - qz));
    const n = Math.max(1, Math.ceil(edge / (cell * 0.7)));
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) {
      const u = i / n, v = j / n, w = 1 - u - v;
      solid[cellOf(ax * w + bx * u + qx * v, ay * w + by * u + qy * v, az * w + bz * u + qz * v)] = 1;
    }
    const area = (bx - ax) * (qy - ay) - (by - ay) * (qx - ax);
    if (Math.abs(area) < 1e-9) continue;
    const i0 = Math.max(0, Math.floor((Math.min(ax, bx, qx) - org[0]) / cell - 0.5)), i1 = Math.min(nx - 1, Math.ceil((Math.max(ax, bx, qx) - org[0]) / cell));
    const j0 = Math.max(0, Math.floor((Math.min(ay, by, qy) - org[1]) / cell - 0.5)), j1 = Math.min(ny - 1, Math.ceil((Math.max(ay, by, qy) - org[1]) / cell));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = org[0] + (i + 0.50317) * cell, y = org[1] + (j + 0.49271) * cell;
      const u = ((x - ax) * (qy - ay) - (y - ay) * (qx - ax)) / area, v = ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / area;
      if (u < 0 || v < 0 || u + v > 1) continue;
      const k = i + nx * j;
      let l = cross.get(k);
      if (!l) cross.set(k, l = []);
      l.push([az + (bz - az) * u + (qz - az) * v, area > 0 ? -1 : 1]);
    }
  }
  cross.forEach((l, k) => {
    l.sort((p, q) => p[0] - q[0]);
    let wind = 0;
    for (let i = 0; i + 1 < l.length; i++) {
      wind += l[i][1];
      if (wind <= 0) continue;
      const z0 = Math.ceil((l[i][0] - org[2]) / cell - 0.5), z1 = Math.floor((l[i + 1][0] - org[2]) / cell - 0.5);
      for (let z = Math.max(0, z0); z <= Math.min(nz - 1, z1); z++) solid[k + nx * ny * z] = 1;
    }
  });

  const steps = [];
  for (let z = -1; z <= 1; z++) for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) {
    const m = Math.abs(x) + Math.abs(y) + Math.abs(z);
    if (m) steps.push([x + nx * (y + ny * z), m === 1 ? 10 : m === 2 ? 14 : 17]);
  }
  // El borde de la grilla nunca es macizo (hay un margen), asi que sumar un
  // paso no se sale del arreglo.
  const segs = boneSegments(bones), dist = [];
  const FAR = 60000;
  for (let b = 0; b < B; b++) {
    const D = new Uint16Array(size).fill(FAR), buckets = [];
    const put = (c, d) => { if (d < D[c]) { D[c] = d; (buckets[d] || (buckets[d] = [])).push(c); } };
    segs[b].forEach(([p, q]) => {
      const n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) / (cell * 0.6)));
      for (let i = 0; i <= n; i++) {
        const c = p.map((v, k) => Math.floor((v + (q[k] - v) * i / n - org[k]) / cell));
        // Si el punto cae fuera de la figura, entra por el cubito mas cercano.
        let best = -1, bd = Infinity;
        for (let r = 0; r <= 7 && best < 0; r++) for (let z = -r; z <= r; z++) for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
          if (Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) !== r) continue;
          const X = c[0] + x, Y = c[1] + y, Z = c[2] + z;
          if (X < 0 || Y < 0 || Z < 0 || X >= nx || Y >= ny || Z >= nz) continue;
          const k = X + nx * (Y + ny * Z), dd = Math.hypot(x, y, z);
          if (solid[k] && dd < bd) { bd = dd; best = k; }
        }
        if (best >= 0) put(best, Math.round(bd * 10));
      }
    });
    for (let d = 0; d < buckets.length; d++) {
      const l = buckets[d];
      if (!l) continue;
      for (let i = 0; i < l.length; i++) {
        const c = l[i];
        if (D[c] !== d) continue;
        for (let s = 0; s < 26; s++) { const k = c + steps[s][0]; if (solid[k]) put(k, d + steps[s][1]); }
      }
    }
    dist.push(D);
  }

  // Vertices repetidos (uno por cara) comparten cuenta.
  const ids = new Map(), weld = new Uint32Array(count), first = [];
  for (let i = 0; i < count; i++) {
    const k = `${Math.round(P[i * 3] / cell * 200)},${Math.round(P[i * 3 + 1] / cell * 200)},${Math.round(P[i * 3 + 2] / cell * 200)}`;
    let id = ids.get(k);
    if (id === undefined) { id = first.length; ids.set(k, id); first.push(i); }
    weld[i] = id;
  }
  const M = first.length, soft = big * 0.035;
  let W = new Float32Array(M * B);
  const row = new Float64Array(B);
  for (let m = 0; m < M; m++) {
    const i = first[m] * 3, p = [P[i], P[i + 1], P[i + 2]];
    const g = p.map((v, k) => (v - org[k]) / cell - 0.5), c = g.map(Math.floor), f = g.map((v, k) => v - c[k]);
    let near = Infinity;
    for (let b = 0; b < B; b++) {
      let sum = 0, wsum = 0;
      for (let q = 0; q < 8; q++) {
        const x = q & 1, y = (q >> 1) & 1, z = q >> 2, k = c[0] + x + nx * (c[1] + y + ny * (c[2] + z));
        if (!solid[k] || dist[b][k] >= FAR) continue;
        const w = (x ? f[0] : 1 - f[0]) * (y ? f[1] : 1 - f[1]) * (z ? f[2] : 1 - f[2]) + 1e-4;
        sum += dist[b][k] * w; wsum += w;
      }
      // Trozo suelto, sin camino por dentro: distancia en linea recta.
      row[b] = wsum ? sum / wsum / 10 * cell : Math.min(...segs[b].map(s => distToSegment(p, s))) * 1.5;
      if (row[b] < near) near = row[b];
    }
    let total = 0;
    for (let b = 0; b < B; b++) { row[b] = (soft / (soft + row[b] - near)) ** 4; total += row[b]; }
    for (let b = 0; b < B; b++) W[m * B + b] = row[b] / total;
  }
  // Suavizado sobre la malla, para que el doblez no quede escalonado.
  const links = Array.from({ length: M }, () => new Set());
  for (let i = 0; i < count; i += 3) for (let e = 0; e < 3; e++) { const a = weld[i + e], b = weld[i + (e + 1) % 3]; if (a !== b) { links[a].add(b); links[b].add(a); } }
  for (let pass = 0; pass < 3; pass++) {
    const S = new Float32Array(W.length);
    for (let m = 0; m < M; m++) {
      const l = links[m], k = l.size ? 0.5 / l.size : 0;
      for (let b = 0; b < B; b++) S[m * B + b] = W[m * B + b] * (l.size ? 0.5 : 1);
      l.forEach(o => { for (let b = 0; b < B; b++) S[m * B + b] += W[o * B + b] * k; });
    }
    W = S;
  }
  const index = new Uint16Array(count * 4), weight = new Float32Array(count * 4), order = Array.from({ length: B }, (_, b) => b);
  const topI = new Uint16Array(M * 4), topW = new Float32Array(M * 4);
  for (let m = 0; m < M; m++) {
    order.sort((a, b) => W[m * B + b] - W[m * B + a]);
    let sum = 0;
    for (let k = 0; k < Math.min(4, B); k++) sum += W[m * B + order[k]];
    for (let k = 0; k < Math.min(4, B); k++) { topI[m * 4 + k] = order[k]; topW[m * 4 + k] = W[m * B + order[k]] / sum; }
  }
  for (let i = 0; i < count; i++) for (let k = 0; k < 4; k++) { index[i * 4 + k] = topI[weld[i] * 4 + k]; weight[i * 4 + k] = topW[weld[i] * 4 + k]; }
  return { index, weight };
}

// ------------------------------------------------- reparto que trae el archivo
const bytes = (text) => Uint8Array.from(atob(text), c => c.charCodeAt(0));

/**
 * El reparto guardado al importar, puesto en los vertices de `geometry` y en el
 * orden de `bones`: un atributo de `bones.length` numeros por vertice. null = no
 * sirve (la forma se edito o hay puntos agregados) y hay que calcularlo.
 */
export function fileWeights(geometry, file, bones) {
  if (!file || bones.some(b => !file.keys.includes(b.key))) return null;
  const to = file.keys.map(k => bones.findIndex(b => b.key === k)), B = bones.length;
  const at = new Float32Array(bytes(file.p).buffer), I = bytes(file.i), W = bytes(file.w);
  const P = geometry.attributes.position, out = new Float32Array(P.count * B), cell = 0.5, grid = new Map();
  const key = (x, y, z) => `${x},${y},${z}`;
  for (let j = 0; j < at.length / 3; j++) {
    const k = key(Math.floor(at[j * 3] / cell), Math.floor(at[j * 3 + 1] / cell), Math.floor(at[j * 3 + 2] / cell));
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push(j);
  }
  const dist = (i, j) => Math.hypot(P.getX(i) - at[j * 3], P.getY(i) - at[j * 3 + 1], P.getZ(i) - at[j * 3 + 2]);
  let lost = 0;
  for (let i = 0; i < P.count; i++) {
    let best = i * 3 < at.length && dist(i, i) < 0.02 ? i : -1; // misma forma: mismo orden
    if (best < 0) {
      const c = [P.getX(i), P.getY(i), P.getZ(i)].map(v => Math.floor(v / cell));
      let d = cell;
      for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
        (grid.get(key(c[0] + x, c[1] + y, c[2] + z)) || []).forEach(j => { const q = dist(i, j); if (q < d) { d = q; best = j; } });
      }
    }
    if (best < 0) { lost++; continue; }
    let sum = 0;
    for (let c = 0; c < 4; c++) sum += W[best * 4 + c];
    for (let c = 0; c < 4; c++) if (W[best * 4 + c] && to[I[best * 4 + c]] >= 0) out[i * B + to[I[best * 4 + c]]] += W[best * 4 + c] / sum;
  }
  return lost > P.count * 0.02 ? null : new THREE.BufferAttribute(out, B);
}

/** Las 4 influencias de cada vertice, de un atributo como el de `fileWeights`. */
export function topWeights(attr) {
  const B = attr.itemSize, W = attr.array, n = attr.count;
  const index = new Uint16Array(n * 4), weight = new Float32Array(n * 4), order = Array.from({ length: B }, (_, b) => b);
  for (let i = 0; i < n; i++) {
    order.sort((a, b) => W[i * B + b] - W[i * B + a]);
    let sum = 0;
    for (let k = 0; k < 4; k++) sum += W[i * B + order[k]];
    if (!sum) { weight[i * 4] = 1; continue; }
    for (let k = 0; k < 4; k++) { index[i * 4 + k] = order[k]; weight[i * 4 + k] = W[i * B + order[k]] / sum; }
  }
  return { index, weight };
}

// -------------------------------------------------------------------- pose
// Una pose es { q: { hueso: [x,y,z,w] }, p: [x,y,z] }: el giro de cada hueso
// respecto del anterior y cuanto se corrio la cadera.
export const emptyPose = () => ({ q: {}, p: [0, 0, 0] });
export const clonePose = (pose) => (pose ? { q: Object.fromEntries(Object.entries(pose.q).map(([k, v]) => [k, v.slice()])), p: pose.p.slice() } : emptyPose());
export const isRestPose = (pose) => !pose || (pose.p.every(v => Math.abs(v) < 1e-4) && Object.values(pose.q).every(q => Math.abs(q[3]) > 0.999999));

const qOf = (pose, key) => (pose && pose.q[key] ? new THREE.Quaternion().fromArray(pose.q[key]) : new THREE.Quaternion());

/** Posicion y giro de cada hueso en espacio del cuerpo. */
export function solve(bones, pose) {
  const at = new Map();
  bones.forEach(b => {
    const rest = new THREE.Vector3().fromArray(b.pos), up = b.parent != null ? at.get(b.parent) : null;
    const local = qOf(pose, b.key);
    if (!up) at.set(b.key, { rest, pos: rest.clone().add(new THREE.Vector3().fromArray(pose ? pose.p : [0, 0, 0])), quat: local });
    else at.set(b.key, { rest, pos: rest.clone().sub(up.rest).applyQuaternion(up.quat).add(up.pos), quat: up.quat.clone().multiply(local) });
  });
  return at;
}

/** Matriz que lleva un punto en reposo a su lugar en la pose, por hueso. */
export function skinMatrices(bones, pose) {
  const at = solve(bones, pose), one = new THREE.Vector3(1, 1, 1);
  return bones.map(b => {
    const s = at.get(b.key);
    return new THREE.Matrix4().compose(s.pos, s.quat, one).multiply(new THREE.Matrix4().makeTranslation(-s.rest.x, -s.rest.y, -s.rest.z));
  });
}

/** Escribe en `geo` la malla `rest` doblada. `scale` = escala de la figura. */
export function deform(geo, rest, skin, mats, scale) {
  const M = mats.map(m => m.elements), P = geo.attributes.position.array, N = geo.attributes.normal.array;
  const s = [scale.x || 1e-6, scale.y || 1e-6, scale.z || 1e-6], I = skin.index, W = skin.weight, e = new Float64Array(12);
  for (let i = 0, n = P.length / 3; i < n; i++) {
    e.fill(0);
    for (let k = 0; k < 4; k++) {
      const w = W[i * 4 + k];
      if (!w) continue;
      const m = M[I[i * 4 + k]];
      for (let c = 0; c < 4; c++) for (let r = 0; r < 3; r++) e[c * 3 + r] += m[c * 4 + r] * w;
    }
    const o = i * 3, x = rest.position[o] * s[0], y = rest.position[o + 1] * s[1], z = rest.position[o + 2] * s[2];
    const a = rest.normal[o] / s[0], b = rest.normal[o + 1] / s[1], c = rest.normal[o + 2] / s[2];
    let l = 0;
    for (let r = 0; r < 3; r++) {
      P[o + r] = (e[r] * x + e[3 + r] * y + e[6 + r] * z + e[9 + r]) / s[r];
      const v = (e[r] * a + e[3 + r] * b + e[6 + r] * c) * s[r];
      N[o + r] = v; l += v * v;
    }
    l = Math.sqrt(l) || 1;
    N[o] /= l; N[o + 1] /= l; N[o + 2] /= l;
  }
  geo.attributes.position.needsUpdate = true;
  geo.attributes.normal.needsUpdate = true;
}

// Punto que representa a cada hueso en pantalla: la bolita que se agarra. La
// cabeza se agarra por el medio y el pecho por arriba, que es lo que se mueve.
export function handlePoint(bones, at, bone) {
  const s = at.get(bone.key);
  let p = null;
  if (bone.key === 'head' && bone.tip) p = bone.pos.map((v, k) => (v + bone.tip[k]) / 2);
  else if (bone.key === 'spine') { const h = bones.find(b => b.key === 'head'); if (h) p = h.pos; }
  if (!p) return s.pos.clone();
  return new THREE.Vector3().fromArray(p).sub(s.rest).applyQuaternion(s.quat).add(s.pos);
}

/**
 * Lleva la bolita de un hueso hacia `target` (espacio del cuerpo). Manos y
 * pies arrastran el brazo o la pierna entera; el resto gira donde nace.
 */
export function dragBone(bones, pose, key, target) {
  const out = clonePose(pose), at = solve(bones, pose), get = k => bones.find(b => b.key === k), bone = get(key);
  const setWorld = (k, q) => {
    const p = get(k).parent, up = p != null ? solve(bones, out).get(p).quat : new THREE.Quaternion();
    out.q[k] = up.clone().invert().multiply(q).toArray();
  };
  // Gira el hueso k para que lo que en reposo apuntaba a `rest` apunte a `dir`.
  const aim = (k, rest, dir) => {
    const p = get(k).parent, up = p != null ? solve(bones, out).get(p).quat : new THREE.Quaternion();
    const from = rest.clone().applyQuaternion(up).normalize();
    setWorld(k, new THREE.Quaternion().setFromUnitVectors(from, dir.clone().normalize()).multiply(up));
  };
  const restDir = (a, b) => new THREE.Vector3().fromArray(b).sub(new THREE.Vector3().fromArray(a));
  if (bone.parent == null) {
    out.p = target.clone().sub(at.get(key).rest).toArray();
    return out;
  }
  if (key === 'head' || key === 'spine') {
    const grip = handlePoint(bones, solve(bones, null), bone).toArray();
    const dir = target.clone().sub(at.get(key).pos);
    if (dir.lengthSq() > 1e-6) aim(key, restDir(bone.pos, grip), dir);
    return out;
  }
  const mid = get(bone.parent), top = mid && mid.parent != null ? get(mid.parent) : null;
  if (/^(hand|foot)_/.test(key) && top) {
    const S = at.get(top.key).pos, a = restDir(top.pos, mid.pos).length(), b = restDir(mid.pos, bone.pos).length();
    const d = target.clone().sub(S), D = Math.max(Math.abs(a - b) + 1e-3, Math.min((a + b) * 0.9999, d.length()));
    if (d.lengthSq() < 1e-8) return out;
    d.normalize();
    // El codo sigue para el lado al que ya doblaba; estirado, codo hacia
    // atras y rodilla hacia adelante.
    const side = at.get(mid.key).pos.clone().sub(S);
    side.addScaledVector(d, -side.dot(d));
    if (side.length() < (a + b) * 0.04) {
      side.set(0, /^hand/.test(key) ? -0.4 : 0, /^hand/.test(key) ? -1 : 1);
      side.addScaledVector(d, -side.dot(d));
      if (side.lengthSq() < 1e-6) side.set(0, -1, 0).addScaledVector(d, d.y);
    }
    side.normalize();
    const along = (a * a - b * b + D * D) / (2 * D), up = Math.sqrt(Math.max(0, a * a - along * along));
    const E = S.clone().addScaledVector(d, along).addScaledVector(side, up);
    aim(top.key, restDir(top.pos, mid.pos), E.clone().sub(S));
    aim(mid.key, restDir(mid.pos, bone.pos), S.clone().addScaledVector(d, D).sub(E));
    return out;
  }
  if (/^(arm|leg)_/.test(key)) return out; // hombro y pierna nacen del tronco: se giran con los aros
  const dir = target.clone().sub(at.get(mid.key).pos);
  if (dir.lengthSq() > 1e-6) aim(mid.key, restDir(mid.pos, bone.pos), dir);
  return out;
}

// ------------------------------------------------------------- movimientos
// Los mismos movimientos, con los mismos nombres y formulas, que la biblioteca
// del editor de video (ExploradorR, model-anim.js): [nombre, segundos].
export const MOVES = [['Saludar', 1.6], ['Caminar', 1], ['Saltar', 1.2], ['Bailar', 2], ['Respirar', 2.4], ['Rebote', 1], ['Paso lado', 2],
  ['Aplaudir', 1], ['Robot', 2.4], ['Disco', 2], ['Brazos al aire', 1], ['Dedo arriba', 2.4], ['Victoria', 2.4], ['Héroe', 2.4], ['Señalar', 2.4], ['Dab', 2.4]];
export const MY_MOVE = 'Mi movimiento';
const KEY_TIME = 0.6;

// Muñeco invisible que hace el movimiento; despues se copia a los huesos.
const doll = (() => {
  const joint = (parent, x, y) => { const j = new THREE.Object3D(); j.position.set(x, y, 0); if (parent) parent.add(j); return j; };
  const root = joint(null, 0, 0), hipY = 0.41, hips = joint(root, 0, hipY), torso = joint(hips, 0, 0), neck = joint(torso, 0, 0.525);
  const arm = s => { const sh = joint(torso, s * 0.27, 0.39); return { s, sh, el: joint(sh, 0, -0.19) }; };
  const leg = s => { const hp = joint(hips, s * 0.144, 0.04); return { s, hp, kn: joint(hp, 0, -0.17) }; };
  return { root, hipY, hips, torso, neck, AR: arm(1), AL: arm(-1), LR: leg(1), LL: leg(-1) };
})();

function poseDoll(name, t) {
  const { root, hipY, hips, torso, neck, AR, AL, LR, LL } = doll, mv = MOVES.find(m => m[0] === name);
  const u = mv ? ((t / mv[1]) % 1 + 1) % 1 : 0, w = Math.PI * 2 * u, sin = Math.sin, cos = Math.cos, abs = Math.abs;
  const arms = [AR, AL], legs = [LR, LL];
  root.position.set(0, 0, 0);
  hips.position.set(0, hipY, 0);
  [hips, torso, neck].forEach(j => j.rotation.set(0, 0, 0));
  arms.forEach(a => { a.sh.rotation.set(0, 0, a.s * 0.42); a.el.rotation.set(0, 0, -a.s * 0.12); });
  legs.forEach(l => { l.hp.rotation.set(0, 0, 0); l.kn.rotation.set(0, 0, 0); });
  if (name === 'Saludar') {
    AR.sh.rotation.z = 2.35; AR.el.rotation.z = 0.35 + 0.6 * sin(w * 2); AR.sh.rotation.x = -0.15;
    neck.rotation.z = -0.12 * sin(w); torso.rotation.z = -0.05 * sin(w); hips.position.y += 0.012 * sin(w * 2);
  } else if (name === 'Caminar') {
    [[LR, 0], [LL, Math.PI]].forEach(([l, f]) => { l.hp.rotation.x = -0.6 * sin(w + f); l.kn.rotation.x = 0.9 * Math.max(0, cos(w + f)); });
    AR.sh.rotation.x = 0.55 * sin(w); AL.sh.rotation.x = -0.55 * sin(w); arms.forEach(a => { a.el.rotation.x = -0.35; });
    hips.position.y += 0.035 * abs(cos(w)) - 0.02; torso.rotation.y = 0.12 * sin(w); torso.rotation.z = 0.04 * sin(w); neck.rotation.y = -0.08 * sin(w);
  } else if (name === 'Saltar') {
    const air = u > 0.25 && u < 0.75 ? (u - 0.25) / 0.5 : -1, up = air < 0 ? 0 : 4 * air * (1 - air);
    const crouch = u < 0.25 ? sin(Math.PI * u / 0.25) : u >= 0.75 ? sin(Math.PI * (u - 0.75) / 0.25) : 0;
    root.position.y = 0.42 * up; hips.position.y -= 0.09 * crouch;
    legs.forEach(l => { l.hp.rotation.x = -0.75 * crouch - 0.35 * up; l.kn.rotation.x = 1.5 * crouch + 0.8 * up; });
    arms.forEach(a => { a.sh.rotation.z = a.s * (0.42 + 2.1 * up - 0.15 * crouch); });
    neck.rotation.x = 0.18 * crouch - 0.12 * up;
  } else if (name === 'Bailar') {
    const b = abs(sin(w * 2));
    hips.position.x = 0.09 * sin(w); hips.position.y += 0.05 * b - 0.05; hips.rotation.z = -0.1 * sin(w);
    legs.forEach(l => { l.hp.rotation.x = -0.35 * (1 - b); l.kn.rotation.x = 0.7 * (1 - b); l.hp.rotation.z = 0.1 * sin(w); });
    torso.rotation.z = 0.2 * sin(w); torso.rotation.y = 0.35 * sin(w); neck.rotation.z = -0.28 * sin(w); neck.rotation.x = 0.12 * b;
    AR.sh.rotation.z = 1.5 + 1.1 * sin(w); AL.sh.rotation.z = -1.5 + 1.1 * sin(w); AR.el.rotation.z = 0.8 * sin(w * 2); AL.el.rotation.z = -0.8 * sin(w * 2);
  } else if (name === 'Respirar') {
    neck.rotation.y = 0.25 * sin(w); arms.forEach(a => { a.sh.rotation.z = a.s * (0.42 + 0.06 * sin(w)); });
  } else if (name === 'Rebote') {
    const c = 0.5 + 0.5 * cos(2 * w);
    hips.position.y -= 0.06 * c; legs.forEach(l => { l.hp.rotation.x = -0.33 * c; l.kn.rotation.x = 0.66 * c; });
    arms.forEach(a => { a.sh.rotation.z = a.s * (0.45 + 0.15 * (1 - c)); a.el.rotation.x = -0.5 - 0.3 * c; }); neck.rotation.x = 0.14 * c;
  } else if (name === 'Paso lado') {
    const x = sin(w);
    hips.position.x = 0.11 * x; hips.position.y -= 0.03 * abs(cos(w));
    legs.forEach(l => { const lift = Math.max(0, -l.s * x) * abs(sin(2 * w)); l.hp.rotation.z = 0.16 * x; l.hp.rotation.x = -0.4 * lift; l.kn.rotation.x = 0.8 * lift; });
    arms.forEach(a => { a.sh.rotation.x = -0.35 - a.s * 0.35 * x; a.el.rotation.x = -0.9; }); torso.rotation.z = -0.07 * x; neck.rotation.z = -0.08 * x;
  } else if (name === 'Aplaudir') {
    const open = abs(sin(w));
    arms.forEach(a => { a.sh.rotation.x = -1.25; a.sh.rotation.z = a.s * (-0.38 + 0.9 * open); a.el.rotation.z = -a.s * 0.35 * (1 - open); });
    hips.position.y -= 0.03 * (1 - open); legs.forEach(l => { l.hp.rotation.x = -0.18 * (1 - open); l.kn.rotation.x = 0.36 * (1 - open); }); neck.rotation.x = 0.1 * (1 - open);
  } else if (name === 'Robot') {
    const POS = [[1.5, 1.6, 0.2, 0], [1.5, -1.6, 1.5, 1.6], [0.3, 0, 1.5, -1.6], [2.6, 0, 0.3, 0], [1.5, 1.6, 1.5, 1.6], [0.3, -1.6, 2.6, 0], [1.5, 0, 1.5, 0], [0.3, 1.6, 0.3, 1.6]];
    const q = u * 8, i = Math.floor(q) % 8, f = Math.min(1, (q - Math.floor(q)) / 0.25), v = n => POS[(i + 7) % 8][n] + (POS[i][n] - POS[(i + 7) % 8][n]) * f;
    AR.sh.rotation.z = v(0); AR.el.rotation.z = v(1); AL.sh.rotation.z = -v(2); AL.el.rotation.z = -v(3);
    torso.rotation.y = (i % 4) < 2 ? 0.3 : -0.3; neck.rotation.y = (i % 4) < 2 ? -0.45 : 0.45;
  } else if (name === 'Disco') {
    const q = 0.5 + 0.5 * cos(2 * w);
    AR.sh.rotation.z = -0.35 + 2.85 * q; AR.sh.rotation.x = -0.5 * (1 - q); AL.sh.rotation.z = -0.95; AL.el.rotation.z = 1.75;
    hips.position.x = 0.07 * sin(2 * w); hips.rotation.z = -0.08 * sin(2 * w); torso.rotation.y = 0.3 * (q - 0.5); neck.rotation.z = 0.2 * (q - 0.5);
    hips.position.y -= 0.03 * abs(sin(2 * w)); legs.forEach(l => { l.hp.rotation.z = 0.12 * l.s; });
  } else if (name === 'Brazos al aire') {
    const x = sin(w), c = 0.5 + 0.5 * cos(2 * w);
    arms.forEach(a => { a.sh.rotation.z = a.s * 2.6 + 0.35 * x; a.el.rotation.z = 0.25 * x; });
    hips.position.y += 0.07 * (1 - c) - 0.05 * c; legs.forEach(l => { l.hp.rotation.x = -0.3 * c; l.kn.rotation.x = 0.6 * c; }); torso.rotation.z = -0.12 * x; neck.rotation.z = -0.15 * x;
  } else if (name === 'Dedo arriba') {
    AR.sh.rotation.z = 1.25; AR.el.rotation.z = 1.85; AL.sh.rotation.z = -0.95; AL.el.rotation.z = 1.75; LR.hp.rotation.z = -0.2; LL.hp.rotation.z = 0.17; LR.hp.rotation.x = -0.14; neck.rotation.z = 0.12; hips.rotation.z = -0.07;
  } else if (name === 'Victoria') {
    arms.forEach(a => { a.sh.rotation.z = a.s * 2.55; }); legs.forEach(l => { l.hp.rotation.z = 0.17 * l.s; }); neck.rotation.x = -0.15;
  } else if (name === 'Héroe') {
    arms.forEach(a => { a.sh.rotation.z = a.s * 0.95; a.el.rotation.z = -a.s * 1.75; }); legs.forEach(l => { l.hp.rotation.z = 0.2 * l.s; }); neck.rotation.x = -0.1;
  } else if (name === 'Señalar') {
    AR.sh.rotation.z = 1.9; AR.sh.rotation.x = -0.35; AL.sh.rotation.z = -0.95; AL.el.rotation.z = 1.75; hips.rotation.z = 0.08; neck.rotation.z = -0.15;
  } else if (name === 'Dab') {
    AR.sh.rotation.z = 2.25; AL.sh.rotation.z = 1.85; AL.sh.rotation.x = -0.6; AL.el.rotation.z = 0.5; neck.rotation.set(0.4, 0, -0.35); torso.rotation.z = -0.14; legs.forEach(l => { l.hp.rotation.z = 0.14 * l.s; });
  }
  root.updateMatrixWorld(true);
}

export const isHuman = (bones) => HUMAN_BONES.every(h => bones.some(b => b.key === h.key));
export const moveDuration = (rig, name) => (name === MY_MOVE ? Math.max(1, rig.keys.length) * KEY_TIME : (MOVES.find(m => m[0] === name) || [0, 1])[1]);

/** Pose del movimiento `name` en el segundo `t`. */
export function movePose(rig, name, t) {
  const bones = rig.bones;
  if (name === MY_MOVE) {
    const K = rig.keys, n = K.length;
    if (!n) return emptyPose();
    const u = ((t / KEY_TIME) % n + n) % n, i = Math.floor(u) % n, f = u - Math.floor(u), k = f * f * (3 - 2 * f), A = K[i], B = K[(i + 1) % n];
    const out = { q: {}, p: A.p.map((v, j) => v + (B.p[j] - v) * k) };
    new Set([...Object.keys(A.q), ...Object.keys(B.q)]).forEach(key => { out.q[key] = qOf(A, key).slerp(qOf(B, key), k).toArray(); });
    return out;
  }
  if (!isHuman(bones)) return emptyPose();
  poseDoll(name, t);
  const P = Object.fromEntries(bones.map(b => [b.key, new THREE.Vector3().fromArray(b.pos)])), world = {}, out = emptyPose();
  const wq = j => j.getWorldQuaternion(new THREE.Quaternion());
  const limb = (key, next, joint) => {
    const rest = P[next].clone().sub(P[key]).normalize();
    world[key] = new THREE.Quaternion().setFromUnitVectors(rest, new THREE.Vector3(0, -1, 0).applyQuaternion(wq(joint)));
  };
  world.hips = wq(doll.hips); world.spine = wq(doll.torso); world.head = wq(doll.neck);
  [['l', doll.AR, doll.LR], ['r', doll.AL, doll.LL]].forEach(([s, a, l]) => {
    limb('arm_' + s, 'elbow_' + s, a.sh); limb('elbow_' + s, 'hand_' + s, a.el);
    limb('leg_' + s, 'knee_' + s, l.hp); limb('knee_' + s, 'foot_' + s, l.kn);
  });
  const legs = Math.max(1e-3, P.hips.y - P.foot_l.y);
  out.p = doll.hips.getWorldPosition(new THREE.Vector3()).sub(new THREE.Vector3(0, doll.hipY, 0)).multiplyScalar(legs / doll.hipY).toArray();
  bones.forEach(b => {
    if (!world[b.key]) return;
    const up = b.parent != null && world[b.parent] ? world[b.parent] : new THREE.Quaternion();
    out.q[b.key] = up.clone().invert().multiply(world[b.key]).toArray();
  });
  return out;
}

/** Cuadros sueltos de "Mi movimiento" para guardarlo dentro del archivo. */
export function clipFrames(rig) {
  const dur = moveDuration(rig, MY_MOVE), n = Math.max(2, Math.round(dur * 20));
  return Array.from({ length: n + 1 }, (_, i) => ({ t: dur * i / n, pose: movePose(rig, MY_MOVE, i === n ? 0 : dur * i / n) }));
}
