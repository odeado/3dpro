import * as THREE from './three.module.js';

/**
 * Lightweight Blender-style Face / Quad Edit Mode engine for 3DPro.
 * Works on any BufferGeometry (Box, Sphere, Cylinder, Subdivided, Custom) by
 * grouping adjacent coplanar triangles into Quads and welding shared corner
 * positions so Extrude, Inset, Move, Scale and Delete keep meshes watertight.
 */

const Q_SCALE = 200; // quantization factor for vertex welding (0.005 mm)

function vKey(x, y, z) {
  return `${Math.round(x * Q_SCALE)},${Math.round(y * Q_SCALE)},${Math.round(z * Q_SCALE)}`;
}

function edgeKey(a, b) {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

function getTrianglesFromGeometry(geometry) {
  const posAttr = geometry.attributes.position;
  if (!posAttr) return [];
  const idx = geometry.index;
  const triCount = idx ? Math.floor(idx.count / 3) : Math.floor(posAttr.count / 3);
  const tris = [];
  for (let t = 0; t < triCount; t++) {
    const i0 = idx ? idx.getX(t * 3) : t * 3;
    const i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
    const i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
    const a = new THREE.Vector3(posAttr.getX(i0), posAttr.getY(i0), posAttr.getZ(i0));
    const b = new THREE.Vector3(posAttr.getX(i1), posAttr.getY(i1), posAttr.getZ(i1));
    const c = new THREE.Vector3(posAttr.getX(i2), posAttr.getY(i2), posAttr.getZ(i2));
    const ab = new THREE.Vector3().subVectors(b, a);
    const ac = new THREE.Vector3().subVectors(c, a);
    const normal = new THREE.Vector3().crossVectors(ab, ac);
    if (normal.lengthSq() > 1e-10) normal.normalize();
    else normal.set(0, 1, 0);
    const center = new THREE.Vector3().add(a).add(b).add(c).multiplyScalar(1 / 3);
    tris.push({
      index: t,
      verts: [a, b, c],
      keys: [vKey(a.x, a.y, a.z), vKey(b.x, b.y, b.z), vKey(c.x, c.y, c.z)],
      normal,
      center
    });
  }
  return tris;
}

// Los dos triangulos con la misma marca "q" son un cuadro: se anota para que
// siga siendolo aunque despues se tuerza.
export function buildGeometryFromTriangles(tris) {
  const positions = new Float32Array(tris.length * 9);
  for (let i = 0; i < tris.length; i++) {
    const [a, b, c] = tris[i].verts;
    const o = i * 9;
    positions[o] = a.x; positions[o + 1] = a.y; positions[o + 2] = a.z;
    positions[o + 3] = b.x; positions[o + 4] = b.y; positions[o + 5] = b.z;
    positions[o + 6] = c.x; positions[o + 7] = c.y; positions[o + 8] = c.z;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  const quads = new Array(tris.length).fill(-1), first = new Map();
  tris.forEach((t, i) => {
    if (!t.q) return;
    const j = first.get(t.q);
    if (j === undefined) first.set(t.q, i);
    else { quads[i] = j; quads[j] = i; }
  });
  geo.userData.quads = quads;
  return geo;
}

/**
 * Pairs adjacent coplanar triangles sharing a diagonal edge into quad faces
 * so clicking a side of a Cube or subdivided mesh selects the full quad.
 */
export function buildFaceGroups(geometry) {
  const tris = getTrianglesFromGeometry(geometry);
  const edgeToTris = new Map();
  tris.forEach(tr => {
    const [k0, k1, k2] = tr.keys;
    [[k0, k1], [k1, k2], [k2, k0]].forEach(([ea, eb]) => {
      const ek = edgeKey(ea, eb);
      let list = edgeToTris.get(ek);
      if (!list) { list = []; edgeToTris.set(ek, list); }
      list.push(tr.index);
    });
  });

  const used = new Uint8Array(tris.length);
  const groups = [];
  const triToGroup = new Int32Array(tris.length);

  const known = geometry.userData.quads?.length === tris.length ? geometry.userData.quads : null;

  for (let i = 0; i < tris.length; i++) {
    if (used[i]) continue;
    used[i] = 1;
    const tA = tris[i];
    let paired = -1;
    let bestEdgeLenSq = -1;
    const [k0, k1, k2] = tA.keys;
    const edges = [
      [k0, k1, tA.verts[0].distanceToSquared(tA.verts[1])],
      [k1, k2, tA.verts[1].distanceToSquared(tA.verts[2])],
      [k2, k0, tA.verts[2].distanceToSquared(tA.verts[0])]
    ];
    const kept = known ? known[i] : -1;
    if (kept >= 0 && !used[kept] && tris[kept].keys.filter(k => tA.keys.includes(k)).length === 2) paired = kept;
    for (const [ea, eb, lenSq] of (known ? [] : edges)) {
      const list = edgeToTris.get(edgeKey(ea, eb));
      if (!list || list.length !== 2) continue;
      const other = list[0] === i ? list[1] : list[0];
      if (used[other]) continue;
      const tB = tris[other];
      // Must be coplanar with matching winding normal; prefer longest shared edge (quad diagonal)
      if (tA.normal.dot(tB.normal) > 0.992 && lenSq > bestEdgeLenSq) {
        bestEdgeLenSq = lenSq;
        paired = other;
      }
    }
    const gid = groups.length;
    if (paired >= 0) {
      used[paired] = 1;
      const tB = tris[paired];
      const center = new THREE.Vector3().add(tA.center).add(tB.center).multiplyScalar(0.5);
      const normal = new THREE.Vector3().add(tA.normal).add(tB.normal).normalize();
      tA.q = tB.q = groups[gid] || { gid };
      groups.push({ id: gid, tris: [i, paired], center, normal });
      triToGroup[i] = gid;
      triToGroup[paired] = gid;
    } else {
      groups.push({ id: gid, tris: [i], center: tA.center.clone(), normal: tA.normal.clone() });
      triToGroup[i] = gid;
    }
  }

  return { tris, groups, triToGroup };
}

export function findMirrorGroupIndices(groups, selectedSet) {
  const result = new Set(selectedSet);
  for (const gid of selectedSet) {
    const g = groups[gid];
    if (!g) continue;
    if (Math.abs(g.center.x) < 0.25) continue; // center-straddling face has no separate mirror
    const tx = -g.center.x, ty = g.center.y, tz = g.center.z;
    let best = -1, bestDist = 4.0;
    for (let i = 0; i < groups.length; i++) {
      if (i === gid) continue;
      const c = groups[i].center;
      const dx = c.x - tx, dy = c.y - ty, dz = c.z - tz;
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    }
    if (best >= 0) result.add(best);
  }
  return result;
}

function getEffectiveTriSet(topo, selectedGroupIds, symX) {
  const effGroups = symX ? findMirrorGroupIndices(topo.groups, selectedGroupIds) : new Set(selectedGroupIds);
  const triSet = new Set();
  for (const gid of effGroups) {
    const g = topo.groups[gid];
    if (g) g.tris.forEach(t => triSet.add(t));
  }
  return { effGroups, triSet };
}

// Splits a set of triangle indices into edge-connected components so symmetric
// arms/eyes extrude and scale independently around their own centers/normals.
function splitIntoComponents(tris, triSet) {
  const keyToTris = new Map();
  for (const ti of triSet) {
    for (const k of tris[ti].keys) {
      let arr = keyToTris.get(k);
      if (!arr) { arr = []; keyToTris.set(k, arr); }
      arr.push(ti);
    }
  }
  const visited = new Set();
  const components = [];
  for (const start of triSet) {
    if (visited.has(start)) continue;
    const comp = new Set();
    const stack = [start];
    visited.add(start);
    while (stack.length > 0) {
      const cur = stack.pop();
      comp.add(cur);
      for (const k of tris[cur].keys) {
        const neighbors = keyToTris.get(k);
        if (!neighbors) continue;
        for (const nb of neighbors) {
          if (!visited.has(nb)) {
            visited.add(nb);
            stack.push(nb);
          }
        }
      }
    }
    components.push(comp);
  }
  return components;
}

// Separa lo elegido por lados: caras que comparten borde y casi miran igual van
// juntas (un cilindro, una zona plana); en una esquina marcada (90° de un cubo)
// se separan, y cada lado sale hacia su propio frente.
const SHARP_COS = Math.cos(80 * Math.PI / 180);
function splitIntoSides(tris, triSet) {
  const edgeToTris = new Map();
  const edgesOf = (ti) => [0, 1, 2].map(e => edgeKey(tris[ti].keys[e], tris[ti].keys[(e + 1) % 3]));
  for (const ti of triSet) {
    for (const ek of edgesOf(ti)) {
      let arr = edgeToTris.get(ek);
      if (!arr) { arr = []; edgeToTris.set(ek, arr); }
      arr.push(ti);
    }
  }
  const visited = new Set();
  const sides = [];
  for (const start of triSet) {
    if (visited.has(start)) continue;
    const side = new Set();
    const stack = [start];
    visited.add(start);
    while (stack.length > 0) {
      const cur = stack.pop();
      side.add(cur);
      for (const ek of edgesOf(cur)) {
        for (const nb of edgeToTris.get(ek)) {
          if (!visited.has(nb) && tris[cur].normal.dot(tris[nb].normal) > SHARP_COS) {
            visited.add(nb);
            stack.push(nb);
          }
        }
      }
    }
    sides.push(side);
  }
  return sides;
}

// Cuánto se mueve cada punto para que todas las caras elegidas que lo tocan
// avancen "distance" hacia su frente (en una esquina sale en diagonal).
function vertexOffsets(tris, comp, distance) {
  const normals = new Map();
  for (const ti of comp) {
    const n = tris[ti].normal;
    for (const k of tris[ti].keys) {
      let list = normals.get(k);
      if (!list) { list = []; normals.set(k, list); }
      if (!list.some(m => m.dot(n) > 0.999)) list.push(n);
    }
  }
  const offsets = new Map();
  normals.forEach((list, k) => {
    const o = new THREE.Vector3();
    for (let it = 0; it < 40; it++) {
      for (const n of list) o.addScaledVector(n, distance - o.dot(n));
    }
    o.clampLength(0, Math.abs(distance) * 3);
    offsets.set(k, o);
  });
  return offsets;
}

function getBoundaryDirectedEdges(tris, comp) {
  const counts = new Map();
  const directed = [];
  for (const ti of comp) {
    const tr = tris[ti];
    for (let e = 0; e < 3; e++) {
      const a = e, b = (e + 1) % 3;
      const ka = tr.keys[a], kb = tr.keys[b];
      const ek = edgeKey(ka, kb);
      counts.set(ek, (counts.get(ek) || 0) + 1);
      directed.push({ ka, kb, va: tr.verts[a], vb: tr.verts[b], ek });
    }
  }
  return directed.filter(d => counts.get(d.ek) === 1);
}

/**
 * Extrudes selected face(s): every side goes out along its own front.
 * Returns { geometry, selectedGroupIds } with the new cap faces selected.
 */
export function extrudeSelectedFaces(geometry, selectedGroupIds, distance = 20, symX = false) {
  if (!selectedGroupIds || selectedGroupIds.size === 0 || Math.abs(distance) < 1e-4) {
    return null;
  }
  const topo = buildFaceGroups(geometry);
  const { triSet } = getEffectiveTriSet(topo, selectedGroupIds, symX);
  if (triSet.size === 0) return null;

  const components = splitIntoSides(topo.tris, triSet);
  const newTris = [];
  // Keep all untouched triangles
  for (let i = 0; i < topo.tris.length; i++) {
    if (!triSet.has(i)) newTris.push(topo.tris[i]);
  }

  const capCenters = [];
  for (const comp of components) {
    const offsets = vertexOffsets(topo.tris, comp, distance);
    const moved = (pt) => pt.clone().add(offsets.get(vKey(pt.x, pt.y, pt.z)));

    // Side wall quads connecting old boundary edges to extruded boundary edges
    const boundary = getBoundaryDirectedEdges(topo.tris, comp);
    for (const edge of boundary) {
      const a0 = edge.va.clone();
      const b0 = edge.vb.clone();
      const a1 = moved(a0);
      const b1 = moved(b0);
      const q = {};
      newTris.push({ verts: [a0, b0, b1], q });
      newTris.push({ verts: [a0, b1, a1], q });
    }

    // Extruded cap faces
    for (const ti of comp) {
      const [a, b, c] = topo.tris[ti].verts;
      const na = moved(a);
      const nb = moved(b);
      const nc = moved(c);
      newTris.push({ verts: [na, nb, nc], q: topo.tris[ti].q });
      capCenters.push(new THREE.Vector3().add(na).add(nb).add(nc).multiplyScalar(1 / 3));
    }
  }

  const nextGeo = buildGeometryFromTriangles(newTris);
  const nextTopo = buildFaceGroups(nextGeo);
  const nextSel = selectGroupsMatchingCenters(nextTopo, capCenters);
  return { geometry: nextGeo, selectedGroupIds: nextSel };
}

/**
 * Insets selected face(s) toward each component centroid, creating a clean ring
 * of quad side faces ready to be extruded inward (mouth/eye) or outward (limb).
 */
export function insetSelectedFaces(geometry, selectedGroupIds, amount = 0.25, symX = false, opts = null) {
  if (!selectedGroupIds || selectedGroupIds.size === 0) return null;
  const inMm = !!(opts && opts.inMm);
  const r = inMm ? 0 : Math.max(0.05, Math.min(0.85, amount));
  const distMm = inMm ? Math.max(0.05, amount) : 0;
  const wsRaw = (opts && opts.worldScale) || { x: 1, y: 1, z: 1 };
  const wsX = Math.abs(wsRaw.x) > 1e-5 ? Math.abs(wsRaw.x) : 1;
  const wsY = Math.abs(wsRaw.y) > 1e-5 ? Math.abs(wsRaw.y) : 1;
  const wsZ = Math.abs(wsRaw.z) > 1e-5 ? Math.abs(wsRaw.z) : 1;
  const toWorld = (p) => new THREE.Vector3(p.x * wsX, p.y * wsY, p.z * wsZ);
  const toLocal = (p) => new THREE.Vector3(p.x / wsX, p.y / wsY, p.z / wsZ);

  const topo = buildFaceGroups(geometry);
  const { triSet } = getEffectiveTriSet(topo, selectedGroupIds, symX);
  if (triSet.size === 0) return null;

  const components = splitIntoSides(topo.tris, triSet);
  const newTris = [];
  for (let i = 0; i < topo.tris.length; i++) {
    if (!triSet.has(i)) newTris.push(topo.tris[i]);
  }

  const innerCenters = [];
  for (const comp of components) {
    const center = new THREE.Vector3();
    let count = 0;
    const uniqueVerts = new Map();
    for (const ti of comp) {
      const tr = topo.tris[ti];
      for (let v = 0; v < 3; v++) {
        if (!uniqueVerts.has(tr.keys[v])) {
          uniqueVerts.set(tr.keys[v], tr.verts[v]);
          center.add(tr.verts[v]);
          count++;
        }
      }
    }
    if (count > 0) center.multiplyScalar(1 / count);
    const boundary = getBoundaryDirectedEdges(topo.tris, comp);

    let shrink;
    if (inMm) {
      const wCenter = toWorld(center);
      const faceNormal = new THREE.Vector3();
      for (const ti of comp) {
        const tn = topo.tris[ti].normal;
        faceNormal.x += tn.x / wsX;
        faceNormal.y += tn.y / wsY;
        faceNormal.z += tn.z / wsZ;
      }
      if (faceNormal.lengthSq() > 1e-10) faceNormal.normalize();
      else faceNormal.set(0, 1, 0);

      let minCenterDist = Infinity;
      const vertInwards = new Map();
      const pushInward = (k, dir) => {
        let list = vertInwards.get(k);
        if (!list) { list = []; vertInwards.set(k, list); }
        if (!list.some(d => d.dot(dir) > 0.995)) list.push(dir);
      };

      for (const edge of boundary) {
        const wA = toWorld(edge.va);
        const wB = toWorld(edge.vb);
        const wE = wB.clone().sub(wA);
        if (wE.lengthSq() < 1e-10) continue;
        const inward = new THREE.Vector3().crossVectors(faceNormal, wE);
        if (inward.lengthSq() < 1e-10) continue;
        inward.normalize();
        const dist = Math.abs(wCenter.clone().sub(wA).dot(inward));
        if (dist > 1e-4 && dist < minCenterDist) minCenterDist = dist;
        pushInward(edge.ka, inward);
        pushInward(edge.kb, inward);
      }

      const effMm = Number.isFinite(minCenterDist)
        ? Math.min(distMm, Math.max(0.05, minCenterDist * 0.92))
        : distMm;

      const localOffsets = new Map();
      vertInwards.forEach((dirs, k) => {
        const o = new THREE.Vector3();
        for (let it = 0; it < 30; it++) {
          for (const d of dirs) o.addScaledVector(d, effMm - o.dot(d));
        }
        o.clampLength(0, effMm * 2.5);
        localOffsets.set(k, toLocal(o));
      });

      shrink = (pt) => {
        const off = localOffsets.get(vKey(pt.x, pt.y, pt.z));
        return off ? pt.clone().add(off) : pt.clone();
      };
    } else {
      shrink = (pt) => pt.clone().lerp(center, r);
    }

    for (const edge of boundary) {
      const a0 = edge.va.clone();
      const b0 = edge.vb.clone();
      const a1 = shrink(a0);
      const b1 = shrink(b0);
      const q = {};
      newTris.push({ verts: [a0, b0, b1], q });
      newTris.push({ verts: [a0, b1, a1], q });
    }

    for (const ti of comp) {
      const [a, b, c] = topo.tris[ti].verts;
      const na = shrink(a), nb = shrink(b), nc = shrink(c);
      newTris.push({ verts: [na, nb, nc], q: topo.tris[ti].q });
      innerCenters.push(new THREE.Vector3().add(na).add(nb).add(nc).multiplyScalar(1 / 3));
    }
  }

  const nextGeo = buildGeometryFromTriangles(newTris);
  const nextTopo = buildFaceGroups(nextGeo);
  const nextSel = selectGroupsMatchingCenters(nextTopo, innerCenters);
  return { geometry: nextGeo, selectedGroupIds: nextSel };
}

/**
 * Scales vertices of selected face(s) around each component's center.
 */
export function scaleSelectedFaces(geometry, selectedGroupIds, factor = 0.85, symX = false) {
  if (!selectedGroupIds || selectedGroupIds.size === 0) return null;
  const topo = buildFaceGroups(geometry);
  const { triSet } = getEffectiveTriSet(topo, selectedGroupIds, symX);
  if (triSet.size === 0) return null;

  const components = splitIntoComponents(topo.tris, triSet);
  const keyOffsets = new Map();

  for (const comp of components) {
    const center = new THREE.Vector3();
    const vertsMap = new Map();
    for (const ti of comp) {
      const tr = topo.tris[ti];
      for (let v = 0; v < 3; v++) {
        if (!vertsMap.has(tr.keys[v])) {
          vertsMap.set(tr.keys[v], tr.verts[v]);
          center.add(tr.verts[v]);
        }
      }
    }
    center.multiplyScalar(1 / Math.max(1, vertsMap.size));
    vertsMap.forEach((pt, k) => {
      const moved = pt.clone().sub(center).multiplyScalar(factor).add(center);
      keyOffsets.set(k, moved);
    });
  }

  topo.tris.forEach(tr => {
    for (let v = 0; v < 3; v++) {
      const repl = keyOffsets.get(tr.keys[v]);
      if (repl) tr.verts[v].copy(repl);
    }
  });

  const nextGeo = buildGeometryFromTriangles(topo.tris);
  return { geometry: nextGeo, selectedGroupIds: new Set(selectedGroupIds) };
}

/**
 * Moves selected face(s) along their own fronts.
 */
export function nudgeSelectedFacesNormal(geometry, selectedGroupIds, distance = 5, symX = false) {
  if (!selectedGroupIds || selectedGroupIds.size === 0) return null;
  const topo = buildFaceGroups(geometry);
  const { triSet } = getEffectiveTriSet(topo, selectedGroupIds, symX);
  if (triSet.size === 0) return null;

  const keyDeltas = vertexOffsets(topo.tris, triSet, distance);

  topo.tris.forEach(tr => {
    for (let v = 0; v < 3; v++) {
      const d = keyDeltas.get(tr.keys[v]);
      if (d) tr.verts[v].add(d);
    }
  });

  return { geometry: buildGeometryFromTriangles(topo.tris), selectedGroupIds: new Set(selectedGroupIds) };
}

/**
 * Moves vertices of selected face(s) along world/local XYZ axes (mirroring X if symX).
 */
export function moveSelectedFaces(geometry, selectedGroupIds, dx = 0, dy = 0, dz = 0, symX = false) {
  if (!selectedGroupIds || selectedGroupIds.size === 0) return null;
  const topo = buildFaceGroups(geometry);
  const primaryTris = new Set();
  for (const gid of selectedGroupIds) {
    const g = topo.groups[gid];
    if (g) g.tris.forEach(t => primaryTris.add(t));
  }
  const mirrorGroups = symX ? findMirrorGroupIndices(topo.groups, selectedGroupIds) : new Set(selectedGroupIds);
  const keyDeltas = new Map();

  for (const gid of mirrorGroups) {
    const g = topo.groups[gid];
    if (!g) continue;
    const isMirrorOnly = symX && !selectedGroupIds.has(gid);
    const delta = new THREE.Vector3(isMirrorOnly ? -dx : dx, dy, dz);
    for (const ti of g.tris) {
      for (const k of topo.tris[ti].keys) keyDeltas.set(k, delta);
    }
  }

  topo.tris.forEach(tr => {
    for (let v = 0; v < 3; v++) {
      const d = keyDeltas.get(tr.keys[v]);
      if (d) tr.verts[v].add(d);
    }
  });

  return { geometry: buildGeometryFromTriangles(topo.tris), selectedGroupIds: new Set(selectedGroupIds) };
}

/**
 * Deletes selected face(s) from the mesh (opens a hole/cavity).
 */
export function deleteSelectedFaces(geometry, selectedGroupIds, symX = false) {
  if (!selectedGroupIds || selectedGroupIds.size === 0) return null;
  const topo = buildFaceGroups(geometry);
  const { triSet } = getEffectiveTriSet(topo, selectedGroupIds, symX);
  const kept = topo.tris.filter(tr => !triSet.has(tr.index));
  if (kept.length === 0) return null;
  return { geometry: buildGeometryFromTriangles(kept), selectedGroupIds: new Set() };
}

function selectGroupsMatchingCenters(topo, centers) {
  const sel = new Set();
  for (let t = 0; t < topo.tris.length; t++) {
    const tc = topo.tris[t].center;
    for (const c of centers) {
      if (tc.distanceToSquared(c) < 0.25) {
        sel.add(topo.triToGroup[t]);
        break;
      }
    }
  }
  return sel;
}

/**
 * Builds visual wireframe + orange face highlight overlays matching Blender's Edit Mode.
 */
export function buildEditHighlightGeometry(topo, selectedGroupIds, symX = false) {
  const { triSet } = getEffectiveTriSet(topo, selectedGroupIds, symX);
  const pos = new Float32Array(triSet.size * 9);
  let ptr = 0;
  for (const ti of triSet) {
    const tr = topo.tris[ti];
    const push = tr.normal.clone().multiplyScalar(0.28);
    for (let v = 0; v < 3; v++) {
      pos[ptr++] = tr.verts[v].x + push.x;
      pos[ptr++] = tr.verts[v].y + push.y;
      pos[ptr++] = tr.verts[v].z + push.z;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  return geo;
}

export function buildEditSelectionBorderGeometry(topo, selectedGroupIds, symX = false) {
  const { triSet } = getEffectiveTriSet(topo, selectedGroupIds, symX);
  const edgeCounts = new Map();
  const edges = [];
  for (const ti of triSet) {
    const tr = topo.tris[ti];
    const push = tr.normal.clone().multiplyScalar(0.36);
    for (let e = 0; e < 3; e++) {
      const a = e, b = (e + 1) % 3;
      const ek = edgeKey(tr.keys[a], tr.keys[b]);
      edgeCounts.set(ek, (edgeCounts.get(ek) || 0) + 1);
      edges.push({
        ek,
        ax: tr.verts[a].x + push.x, ay: tr.verts[a].y + push.y, az: tr.verts[a].z + push.z,
        bx: tr.verts[b].x + push.x, by: tr.verts[b].y + push.y, bz: tr.verts[b].z + push.z
      });
    }
  }
  const pts = [];
  for (const edge of edges) {
    if (edgeCounts.get(edge.ek) === 1) {
      pts.push(edge.ax, edge.ay, edge.az, edge.bx, edge.by, edge.bz);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  return geo;
}

export function buildCleanQuadWireGeometry(topo) {
  // Draws the outline of every selectable face; only the diagonal inside a quad is hidden
  const edgeData = new Map();
  topo.tris.forEach(tr => {
    for (let e = 0; e < 3; e++) {
      const a = e, b = (e + 1) % 3;
      const ka = tr.keys[a], kb = tr.keys[b];
      const ek = edgeKey(ka, kb);
      let rec = edgeData.get(ek);
      if (!rec) {
        edgeData.set(ek, { a: tr.verts[a], b: tr.verts[b], g1: topo.triToGroup[tr.index], g2: -1 });
      } else {
        rec.g2 = topo.triToGroup[tr.index];
      }
    }
  });
  const pts = [];
  edgeData.forEach(rec => {
    if (rec.g2 === rec.g1) return;
    pts.push(rec.a.x, rec.a.y, rec.a.z, rec.b.x, rec.b.y, rec.b.z);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  return geo;
}
