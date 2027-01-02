// Herramientas de Edicion sobre puntos, bordes y caras: mover y cambiar tamaño
// (libre o en un eje, con espejo en X), cortar una vuelta para agregar
// divisiones, elegir la vuelta entera y suavizar (Catmull-Clark).
import * as THREE from './three.module.js';
import { buildFaceGroups, buildGeometryFromTriangles } from './EditMode.js';

const Q = 200; // el mismo redondeo que EditMode: 0.005 mm
export const vertexKey = (p) => `${Math.round(p.x * Q)},${Math.round(p.y * Q)},${Math.round(p.z * Q)}`;
export const edgeId = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);

// Contorno ordenado de una cara: [{ k, v }] (3 si es triangulo, 4 si es cuadro).
export function facePolygon(topo, gid) {
  const g = topo.groups[gid];
  if (!g) return [];
  const dir = [], count = new Map();
  g.tris.forEach(ti => {
    const tr = topo.tris[ti];
    for (let e = 0; e < 3; e++) {
      const a = tr.keys[e], b = tr.keys[(e + 1) % 3];
      dir.push([a, b, tr.verts[e]]);
      count.set(edgeId(a, b), (count.get(edgeId(a, b)) || 0) + 1);
    }
  });
  const next = new Map();
  dir.forEach(([a, b, v]) => { if (count.get(edgeId(a, b)) === 1) next.set(a, { b, v }); });
  const poly = [];
  const start = next.keys().next().value;
  let k = start;
  while (next.has(k) && poly.length < 8) {
    poly.push({ k, v: next.get(k).v });
    k = next.get(k).b;
    if (k === start) break;
  }
  return poly;
}

function surface(topo) {
  const polys = topo.groups.map((_, i) => facePolygon(topo, i));
  const edges = new Map(); // id -> { a, b, va, vb, faces }
  polys.forEach((poly, gid) => poly.forEach((p, i) => {
    const n = poly[(i + 1) % poly.length];
    const id = edgeId(p.k, n.k);
    let e = edges.get(id);
    if (!e) { e = { a: p.k, b: n.k, va: p.v, vb: n.v, faces: [] }; edges.set(id, e); }
    e.faces.push(gid);
  }));
  return { polys, edges };
}
export const meshSurface = surface;

/** La tira de cuadros que cruza el borde (a,b), hacia los dos lados. */
export function faceRing(topo, a, b, surf = surface(topo)) {
  const { polys, edges } = surf;
  const start = edges.get(edgeId(a, b));
  const faces = [], cuts = new Map(); // id -> { a, b } orientados igual en toda la tira
  if (!start) return { faces, cuts };
  cuts.set(edgeId(a, b), { a, b });
  const seen = new Set();
  for (const first of start.faces) {
    let gid = first, ea = a, eb = b;
    while (gid != null && !seen.has(gid)) {
      const poly = polys[gid];
      if (poly.length !== 4) break;
      const i = poly.findIndex((p, n) => edgeId(p.k, poly[(n + 1) % 4].k) === edgeId(ea, eb));
      if (i < 0) break;
      seen.add(gid);
      faces.push(gid);
      // Borde de enfrente, con el punto que queda del mismo lado que "ea" primero.
      const forward = poly[i].k === ea;
      const na = poly[(i + (forward ? 3 : 2)) % 4].k, nb = poly[(i + (forward ? 2 : 3)) % 4].k;
      const id = edgeId(na, nb);
      if (!cuts.has(id)) cuts.set(id, { a: na, b: nb });
      gid = edges.get(id)?.faces.find(f => f !== gid);
      ea = na; eb = nb;
    }
  }
  return { faces, cuts };
}

/** Bordes que siguen derecho desde (a,b): la vuelta de bordes. */
export function edgeLoop(topo, a, b) {
  const { edges } = surface(topo);
  const around = new Map();
  edges.forEach((e, id) => [e.a, e.b].forEach(k => {
    if (!around.has(k)) around.set(k, []);
    around.get(k).push(id);
  }));
  const loop = new Set([edgeId(a, b)]);
  for (const [from, to] of [[a, b], [b, a]]) {
    let prev = edgeId(from, to), at = to;
    for (let guard = 0; guard < 2000; guard++) {
      const list = around.get(at) || [];
      if (list.length !== 4) break;
      const mine = edges.get(prev).faces;
      const next = list.find(id => id !== prev && !edges.get(id).faces.some(f => mine.includes(f)));
      if (!next || loop.has(next)) break;
      loop.add(next);
      const e = edges.get(next);
      at = e.a === at ? e.b : e.a;
      prev = next;
    }
  }
  return loop;
}

function cutFractions(cuts = 1, slide = 0.5) {
  const n = Math.max(1, Math.min(10, Math.round(cuts)));
  const s = Number.isFinite(slide) ? slide : 0.5;
  if (n === 1) return [Math.max(0.05, Math.min(0.95, s))];
  const shift = (s - 0.5) * (0.8 / (n + 1));
  const out = [];
  for (let k = 0; k < n; k++) {
    out.push(Math.max(0.03, Math.min(0.97, (k + 1) / (n + 1) + shift)));
  }
  return out;
}

/**
 * Devuelve pares de puntos [[p1, p2], ...] para previsualizar el corte en anillo
 * (Loop Cut) a 60 FPS sin reconstruir la malla.
 */
export function loopCutPreviewLines(geometry, a, b, cuts = 1, slide = 0.5) {
  const topo = buildFaceGroups(geometry);
  const surf = surface(topo);
  const { faces, cuts: cutEdges } = faceRing(topo, a, b, surf);
  if (!faces.length) return [];
  const tList = cutFractions(cuts, slide);
  const lines = [];
  tList.forEach(t => {
    const points = new Map();
    cutEdges.forEach((c, id) => {
      const e = surf.edges.get(id);
      if (!e) return;
      const va = e.a === c.a ? e.va : e.vb, vb = e.a === c.a ? e.vb : e.va;
      points.set(id, va.clone().lerp(vb, t));
    });
    faces.forEach(gid => {
      const poly = surf.polys[gid];
      if (!poly || poly.length !== 4) return;
      const marked = poly.map((p, i) => points.get(edgeId(p.k, poly[(i + 1) % 4].k)));
      const i = marked.findIndex((m, n) => m && marked[(n + 2) % 4]);
      if (i >= 0) lines.push([marked[i], marked[(i + 2) % 4]]);
    });
  });
  return lines;
}

/**
 * Corta la tira que cruza el borde (a,b) con "cuts" anillos centrados en "slide" (0..1).
 * Devuelve { geometry, lines } (lines: pares de puntos para dibujar el corte).
 */
export function loopCutMulti(geometry, a, b, cuts = 1, slide = 0.5) {
  const topo = buildFaceGroups(geometry);
  const surf = surface(topo);
  const { faces, cuts: cutEdges } = faceRing(topo, a, b, surf);
  if (!faces.length) return null;
  const tList = cutFractions(cuts, slide);
  const edgePts = new Map(); // edgeId -> [Vector3, ...] en orden a->b del corte
  cutEdges.forEach((c, id) => {
    const e = surf.edges.get(id);
    const va = e.a === c.a ? e.va : e.vb, vb = e.a === c.a ? e.vb : e.va;
    edgePts.set(id, tList.map(t => va.clone().lerp(vb, t)));
  });
  // Orientar la lista de puntos de un borde segun el sentido (from -> to) del poligono
  const orientedPts = (fromK, toK) => {
    const id = edgeId(fromK, toK);
    const list = edgePts.get(id);
    if (!list) return null;
    const c = cutEdges.get(id);
    return fromK === c.a ? list : [...list].reverse();
  };
  const tris = [], lines = [];
  const quad = (a1, b1, c1, d1) => { const q = {}; tris.push({ verts: [a1, b1, c1], q }, { verts: [a1, c1, d1], q }); };
  const inRing = new Set(faces);
  surf.polys.forEach((poly, gid) => {
    const marked = poly.map((p, i) => orientedPts(p.k, poly[(i + 1) % poly.length].k));
    if (inRing.has(gid) && poly.length === 4) {
      // Dos bordes enfrentados tienen lista de puntos de corte: el cuadro se parte en (cuts + 1) franjas.
      const i = marked.findIndex((m, n) => m && marked[(n + 2) % 4]);
      if (i >= 0) {
        const p0 = poly[i].v, p1 = poly[(i + 1) % 4].v, p2 = poly[(i + 2) % 4].v, p3 = poly[(i + 3) % 4].v;
        // Edge i va p0 -> p1; edge i+2 va p2 -> p3, asi que invertimos i+2 para que vaya p3 -> p2.
        const railA = [p0, ...marked[i], p1];
        const railB = [p3, ...[...marked[(i + 2) % 4]].reverse(), p2];
        for (let k = 0; k < railA.length - 1; k++) {
          quad(railA[k], railA[k + 1], railB[k + 1], railB[k]);
          if (k > 0) lines.push([railA[k], railB[k]]);
        }
        return;
      }
    }
    if (marked.some(Boolean)) { // vecino de la punta de la tira: sin huecos
      const ring = [];
      poly.forEach((p, i) => { ring.push(p.v); if (marked[i]) ring.push(...marked[i]); });
      const c = ring.reduce((s, v) => s.add(v), new THREE.Vector3()).divideScalar(ring.length);
      ring.forEach((v, i) => tris.push({ verts: [c, v, ring[(i + 1) % ring.length]] }));
      return;
    }
    topo.groups[gid].tris.forEach(ti => tris.push(topo.tris[ti]));
  });
  return { geometry: buildGeometryFromTriangles(tris), lines };
}

/**
 * Corta la tira que cruza el borde (a,b) a la altura t (0 = en "a", 1 = en "b").
 * Devuelve { geometry, lines } (lines: pares de puntos para dibujar el corte).
 */
export function loopCut(geometry, a, b, t) {
  return loopCutMulti(geometry, a, b, 1, t);
}

const mirrorKey = (key) => {
  const [x, y, z] = key.split(',').map(Number);
  return `${-x || 0},${y},${z}`;
};

/** El borde espejo en X de (a,b), si existe en la malla. */
export function mirrorEdge(geometry, a, b) {
  const { edges } = surface(buildFaceGroups(geometry));
  const ma = mirrorKey(a), mb = mirrorKey(b);
  if (edgeId(ma, mb) === edgeId(a, b)) return null;
  return edges.has(edgeId(ma, mb)) ? { a: ma, b: mb } : null;
}

// Puntos unidos entre si por las caras elegidas (cada brazo por su cuenta).
function clustersOf(lists) {
  const parent = new Map();
  const find = (k) => { while (parent.get(k) !== k) { parent.set(k, parent.get(parent.get(k))); k = parent.get(k); } return k; };
  lists.forEach(list => list.forEach(k => { if (!parent.has(k)) parent.set(k, k); }));
  lists.forEach(list => list.forEach(k => parent.set(find(k), find(list[0]))));
  const out = new Map();
  parent.forEach((_, k) => {
    const r = find(k);
    if (!out.has(r)) out.set(r, []);
    out.get(r).push(k);
  });
  return [...out.values()];
}

/**
 * Mueve, rota o cambia el tamaño de los puntos elegidos.
 *   op: { move: Vector3 }, { scale: factor }, { scaleVec: Vector3 } o { rotate: Quaternion };
 *   axis: '', 'x', 'y' o 'z'.
 *   lists: grupos de claves que van juntos; side: lado que manda con Simetria.
 * Devuelve { geometry, moved } (moved: clave vieja -> clave nueva).
 */
export function transformVertices(geometry, lists, op, { sym = false, axis = '', side = 1 } = {}) {
  const topo = buildFaceGroups(geometry);
  const at = new Map();
  topo.tris.forEach(tr => tr.keys.forEach((k, i) => { if (!at.has(k)) at.set(k, tr.verts[i].clone()); }));
  const picked = new Set(lists.flat().filter(k => at.has(k)));
  if (!picked.size) return null;
  const xOf = (k) => at.get(k).x;
  const target = new Map();
  for (const cluster of clustersOf(lists.map(l => l.filter(k => at.has(k))).filter(l => l.length))) {
    // Con Simetria, un grupo entero del otro lado lo dibuja su espejo.
    if (sym && cluster.every(k => xOf(k) * side < -0.25 && picked.has(mirrorKey(k)))) continue;
    const box = new THREE.Box3();
    cluster.forEach(k => box.expandByPoint(at.get(k)));
    const center = box.getCenter(new THREE.Vector3());
    // Con Simetria, un anillo plano en X se separa o junta de su espejo.
    if (sym && axis === 'x' && box.max.x - box.min.x < 0.25) center.x = 0;
    for (const k of cluster) {
      const p = at.get(k).clone();
      if (op.move) {
        const d = op.move.clone();
        if (axis) ['x', 'y', 'z'].forEach(c => { if (c !== axis) d[c] = 0; });
        p.add(d);
      } else if (op.rotate) {
        p.sub(center).applyQuaternion(op.rotate).add(center);
      } else if (op.scaleVec) {
        ['x', 'y', 'z'].forEach(c => { if (!axis || c === axis) p[c] = center[c] + (p[c] - center[c]) * op.scaleVec[c]; });
      } else {
        ['x', 'y', 'z'].forEach(c => { if (!axis || c === axis) p[c] = center[c] + (p[c] - center[c]) * op.scale; });
      }
      if (sym && Math.abs(xOf(k)) <= 0.25) p.x = xOf(k); // el centro no se abre
      target.set(k, p);
    }
  }
  if (sym) {
    [...target].forEach(([k, p]) => {
      const mk = mirrorKey(k);
      if (mk !== k && at.has(mk) && Math.abs(xOf(k)) > 0.25) target.set(mk, new THREE.Vector3(-p.x, p.y, p.z));
    });
  }
  const tris = topo.tris.map(tr => ({ verts: tr.keys.map((k, i) => target.get(k) || tr.verts[i]), q: tr.q }));
  const moved = new Map([...target].map(([k, p]) => [k, vertexKey(p)]));
  return { geometry: buildGeometryFromTriangles(tris), moved };
}

/**
 * Suaviza como el "Subdivision Surface" de Blender: cada cara se parte en
 * cuadros alrededor de su centro. Devuelve null si la malla es muy densa.
 */
export function smoothQuads(geometry) {
  const topo = buildFaceGroups(geometry);
  if (topo.groups.length > 12000) return null;
  const { polys, edges } = surface(topo);
  const at = new Map();
  polys.forEach(poly => poly.forEach(p => at.set(p.k, p.v)));
  const mean = (list) => list.reduce((s, v) => s.add(v), new THREE.Vector3()).divideScalar(list.length);
  const faceP = polys.map(poly => (poly.length ? mean(poly.map(p => p.v)) : null));
  const edgeP = new Map(), around = new Map();
  edges.forEach((e, id) => {
    const mid = mean([e.va, e.vb]);
    edgeP.set(id, e.faces.length === 2 ? mean([e.va, e.vb, faceP[e.faces[0]], faceP[e.faces[1]]]) : mid);
    [e.a, e.b].forEach(k => {
      if (!around.has(k)) around.set(k, []);
      around.get(k).push({ mid, open: e.faces.length !== 2, faces: e.faces });
    });
  });
  const vertP = new Map();
  at.forEach((v, k) => {
    const list = around.get(k), open = list.filter(e => e.open);
    if (open.length) { // borde de un agujero
      vertP.set(k, v.clone().multiplyScalar(2).add(mean(open.map(e => e.mid))).divideScalar(3));
      return;
    }
    const n = list.length;
    const F = mean([...new Set(list.flatMap(e => e.faces))].map(i => faceP[i]));
    const R = mean(list.map(e => e.mid));
    vertP.set(k, F.add(R.multiplyScalar(2)).addScaledVector(v, n - 3).divideScalar(n));
  });
  const tris = [];
  polys.forEach((poly, gid) => poly.forEach((p, i) => {
    const next = poly[(i + 1) % poly.length], prev = poly[(i + poly.length - 1) % poly.length];
    const q = {};
    const a = vertP.get(p.k), b = edgeP.get(edgeId(p.k, next.k)), c = faceP[gid], d = edgeP.get(edgeId(prev.k, p.k));
    tris.push({ verts: [a, b, c], q }, { verts: [a, c, d], q });
  }));
  if (!tris.length) return null;
  const out = buildGeometryFromTriangles(tris);
  // Normales compartidas entre vecinos: se ve redonda y no facetada.
  const normal = new Map(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  const keys = tris.map(t => t.verts.map(vertexKey));
  tris.forEach(({ verts: [a, b, c] }, i) => {
    const n = e1.subVectors(b, a).cross(e2.subVectors(c, a));
    keys[i].forEach(k => {
      if (!normal.has(k)) normal.set(k, new THREE.Vector3());
      normal.get(k).add(n);
    });
  });
  const attr = out.attributes.normal;
  keys.forEach((ks, i) => ks.forEach((k, j) => {
    const n = normal.get(k).clone().normalize();
    attr.setXYZ(i * 3 + j, n.x, n.y, n.z);
  }));
  return out;
}
