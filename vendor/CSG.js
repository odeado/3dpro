import * as THREE from './three.module.js';
import { solidBoolean } from './Solid.js';

const EPSILON = 1e-5;
const COPLANAR = 0;
const FRONT = 1;
const BACK = 2;
const SPANNING = 3;

class CSGVertex {
  constructor(pos, normal, uv) {
    this.pos = pos.clone();
    this.normal = normal ? normal.clone() : new THREE.Vector3(0, 1, 0);
    this.uv = uv ? uv.clone() : new THREE.Vector2(0, 0);
  }
  clone() {
    return new CSGVertex(this.pos, this.normal, this.uv);
  }
  flip() {
    this.normal.negate();
  }
  interpolate(other, t) {
    return new CSGVertex(
      this.pos.clone().lerp(other.pos, t),
      this.normal.clone().lerp(other.normal, t).normalize(),
      this.uv.clone().lerp(other.uv, t)
    );
  }
}

class CSGPlane {
  constructor(normal, w) {
    this.normal = normal;
    this.w = w;
  }
  clone() {
    return new CSGPlane(this.normal.clone(), this.w);
  }
  flip() {
    this.normal.negate();
    this.w = -this.w;
  }
  static fromPoints(a, b, c) {
    const n = b.clone().sub(a).cross(c.clone().sub(a));
    const len = n.length();
    if (len < 1e-10) return null;
    n.divideScalar(len);
    return new CSGPlane(n, n.dot(a));
  }
  splitPolygon(polygon, coplanarFront, coplanarBack, front, back) {
    let polygonType = 0;
    const types = [];
    const verts = polygon.vertices;
    for (let i = 0; i < verts.length; i++) {
      const t = this.normal.dot(verts[i].pos) - this.w;
      const type = t < -EPSILON ? BACK : (t > EPSILON ? FRONT : COPLANAR);
      polygonType |= type;
      types.push(type);
    }

    switch (polygonType) {
      case COPLANAR:
        (this.normal.dot(polygon.plane.normal) > 0 ? coplanarFront : coplanarBack).push(polygon);
        break;
      case FRONT:
        front.push(polygon);
        break;
      case BACK:
        back.push(polygon);
        break;
      case SPANNING: {
        const f = [];
        const b = [];
        for (let i = 0; i < verts.length; i++) {
          const j = (i + 1) % verts.length;
          const ti = types[i];
          const tj = types[j];
          const vi = verts[i];
          const vj = verts[j];
          if (ti !== BACK) f.push(vi);
          if (ti !== FRONT) b.push(ti !== BACK ? vi.clone() : vi);
          if ((ti | tj) === SPANNING) {
            const denom = this.normal.dot(vj.pos.clone().sub(vi.pos));
            const t = Math.abs(denom) > 1e-12
              ? Math.max(0, Math.min(1, (this.w - this.normal.dot(vi.pos)) / denom))
              : 0.5;
            const v = vi.interpolate(vj, t);
            f.push(v);
            b.push(v.clone());
          }
        }
        if (f.length >= 3) { const p = new CSGPolygon(f); if (p.plane) front.push(p); } // una astilla sin area hacia caer todo
        if (b.length >= 3) { const p = new CSGPolygon(b); if (p.plane) back.push(p); } // una astilla sin area hacia caer todo
        break;
      }
    }
  }
}

class CSGPolygon {
  constructor(vertices) {
    this.vertices = vertices;
    this.plane = CSGPlane.fromPoints(vertices[0].pos, vertices[1].pos, vertices[2].pos);
  }
  clone() {
    return new CSGPolygon(this.vertices.map(v => v.clone()));
  }
  flip() {
    this.vertices.reverse().forEach(v => v.flip());
    if (this.plane) this.plane.flip();
  }
}

class BSPNode {
  constructor(polygons) {
    this.plane = null;
    this.front = null;
    this.back = null;
    this.polygons = [];
    if (polygons && polygons.length) this.build(polygons);
  }
  clone() {
    const root = new BSPNode();
    const stack = [[this, root]];
    while (stack.length) {
      const [src, dst] = stack.pop();
      dst.plane = src.plane ? src.plane.clone() : null;
      dst.polygons = src.polygons.map(p => p.clone());
      if (src.front) { dst.front = new BSPNode(); stack.push([src.front, dst.front]); }
      if (src.back) { dst.back = new BSPNode(); stack.push([src.back, dst.back]); }
    }
    return root;
  }
  invert() {
    const stack = [this];
    while (stack.length) {
      const node = stack.pop();
      for (let i = 0; i < node.polygons.length; i++) node.polygons[i].flip();
      if (node.plane) node.plane.flip();
      const tmp = node.front;
      node.front = node.back;
      node.back = tmp;
      if (node.front) stack.push(node.front);
      if (node.back) stack.push(node.back);
    }
  }
  clipPolygons(polygons) {
    if (!this.plane) return polygons.slice();
    const out = [];
    const stack = [[this, polygons]];
    while (stack.length) {
      const [node, list] = stack.pop();
      if (!list.length) continue;
      if (!node.plane) {
        for (let i = 0; i < list.length; i++) out.push(list[i]);
        continue;
      }
      const front = [];
      const back = [];
      for (let i = 0; i < list.length; i++) {
        node.plane.splitPolygon(list[i], front, back, front, back);
      }
      if (node.front && front.length) stack.push([node.front, front]);
      else if (!node.front) for (let i = 0; i < front.length; i++) out.push(front[i]);
      if (node.back && back.length) stack.push([node.back, back]);
    }
    return out;
  }
  clipTo(bsp) {
    const stack = [this];
    while (stack.length) {
      const node = stack.pop();
      node.polygons = bsp.clipPolygons(node.polygons);
      if (node.front) stack.push(node.front);
      if (node.back) stack.push(node.back);
    }
  }
  allPolygons() {
    const out = [];
    const stack = [this];
    while (stack.length) {
      const node = stack.pop();
      for (let i = 0; i < node.polygons.length; i++) out.push(node.polygons[i]);
      if (node.front) stack.push(node.front);
      if (node.back) stack.push(node.back);
    }
    return out;
  }
  build(polygons) {
    const stack = [[this, polygons]];
    while (stack.length) {
      const [node, list] = stack.pop();
      if (!list.length) continue;
      if (!node.plane) {
        // Pick a valid polygon near middle to reduce tree imbalance on sorted meshes
        let chosen = null;
        const mid = list.length >> 1;
        for (let off = 0; off < list.length; off++) {
          const cand = list[(mid + off) % list.length];
          if (cand.plane) { chosen = cand.plane.clone(); break; }
        }
        if (!chosen) continue;
        node.plane = chosen;
      }
      const front = [];
      const back = [];
      for (let i = 0; i < list.length; i++) {
        node.plane.splitPolygon(list[i], node.polygons, node.polygons, front, back);
      }
      if (front.length) {
        if (!node.front) node.front = new BSPNode();
        stack.push([node.front, front]);
      }
      if (back.length) {
        if (!node.back) node.back = new BSPNode();
        stack.push([node.back, back]);
      }
    }
  }
}

function geometryToCSGPolygons(geometry, worldMatrix) {
  const posAttr = geometry.attributes.position;
  if (!posAttr || posAttr.count < 3) return [];
  const normAttr = geometry.attributes.normal;
  const uvAttr = geometry.attributes.uv;
  const idxAttr = geometry.index;
  const count = idxAttr ? idxAttr.count : posAttr.count;
  const getIdx = idxAttr ? (i) => idxAttr.getX(i) : (i) => i;

  const normalMat = new THREE.Matrix3().getNormalMatrix(worldMatrix);
  const polygons = [];

  for (let i = 0; i + 2 < count; i += 3) {
    const verts = [];
    for (let k = 0; k < 3; k++) {
      const vi = getIdx(i + k);
      const pos = new THREE.Vector3(posAttr.getX(vi), posAttr.getY(vi), posAttr.getZ(vi)).applyMatrix4(worldMatrix);
      const norm = normAttr
        ? new THREE.Vector3(normAttr.getX(vi), normAttr.getY(vi), normAttr.getZ(vi)).applyMatrix3(normalMat).normalize()
        : new THREE.Vector3(0, 1, 0);
      const uv = uvAttr
        ? new THREE.Vector2(uvAttr.getX(vi), uvAttr.getY(vi))
        : new THREE.Vector2(0, 0);
      verts.push(new CSGVertex(pos, norm, uv));
    }
    const poly = new CSGPolygon(verts);
    if (poly.plane) polygons.push(poly);
  }
  return polygons;
}

function polygonsToGeometry(polygons, invWorldMatrix) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const normalMat = new THREE.Matrix3().getNormalMatrix(invWorldMatrix);

  for (let i = 0; i < polygons.length; i++) {
    const verts = polygons[i].vertices;
    if (verts.length < 3) continue;
    for (let j = 2; j < verts.length; j++) {
      const tri = [verts[0], verts[j - 1], verts[j]];
      for (let k = 0; k < 3; k++) {
        const v = tri[k];
        const p = v.pos.clone().applyMatrix4(invWorldMatrix);
        const n = v.normal.clone().applyMatrix3(normalMat).normalize();
        positions.push(p.x, p.y, p.z);
        normals.push(n.x, n.y, n.z);
        uvs.push(v.uv.x, v.uv.y);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  if (positions.length > 0) geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Performs a CSG Boolean operation ('union' | 'subtract' | 'intersect')
 * between meshA and meshB, returning a BufferGeometry in meshA's local space.
 */
// El metodo propio (abajo) corta cara contra cara: con muchas caras se come
// la memoria y el navegador se cae. Queda solo para mallas abiertas chicas.
const BSP_MAX_TRIS = 16000;
export let booleanTooHeavy = false;
const triCount = g => (g.index ? g.index.count : g.attributes.position.count) / 3;

export function performBooleanCSG(meshA, meshB, op) {
  meshA.updateMatrixWorld(true);
  meshB.updateMatrixWorld(true);
  booleanTooHeavy = false;

  const solid = solidBoolean(meshA, meshB, op);
  if (solid !== undefined) return solid;
  if (triCount(meshA.geometry) + triCount(meshB.geometry) > BSP_MAX_TRIS) {
    booleanTooHeavy = true;
    return null;
  }

  const polysA = geometryToCSGPolygons(meshA.geometry, meshA.matrixWorld);
  const polysB = geometryToCSGPolygons(meshB.geometry, meshB.matrixWorld);
  if (!polysA.length || !polysB.length) return null;

  const a = new BSPNode(polysA);
  const b = new BSPNode(polysB);

  if (op === 'union') {
    a.clipTo(b);
    b.clipTo(a);
    b.invert();
    b.clipTo(a);
    b.invert();
    a.build(b.allPolygons());
  } else if (op === 'subtract') {
    a.invert();
    a.clipTo(b);
    b.clipTo(a);
    b.invert();
    b.clipTo(a);
    b.invert();
    a.build(b.allPolygons());
    a.invert();
  } else if (op === 'intersect') {
    a.invert();
    b.clipTo(a);
    b.invert();
    a.clipTo(b);
    b.clipTo(a);
    a.build(b.allPolygons());
    a.invert();
  } else {
    throw new Error('Unknown boolean op: ' + op);
  }

  const resultPolys = a.allPolygons();
  if (!resultPolys.length) return null;
  const invA = meshA.matrixWorld.clone().invert();
  return polygonsToGeometry(resultPolys, invA);
}

/**
 * Builds a hollow closed cylinder / pipe (outer wall, inner wall, top & bottom ring caps).
 */
export function buildPipeGeometry(outerRadius = 42, innerRadius = 22, height = 70, radialSegments = 32) {
  const rOut = Math.max(2, outerRadius);
  const rIn = Math.max(0.5, Math.min(rOut - 1, innerRadius));
  const halfH = Math.max(1, height) / 2;
  const segs = Math.max(3, Math.round(radialSegments));

  const positions = [];
  const uvs = [];
  const indices = [];

  // 4 rings of vertices:
  // 0..segs: outer top, outer bottom, inner top, inner bottom (for crisp normals we build each quad cleanly)
  const addQuad = (p00, p10, p11, p01, u0, u1, v0, v1) => {
    const base = positions.length / 3;
    positions.push(
      p00.x, p00.y, p00.z,
      p10.x, p10.y, p10.z,
      p11.x, p11.y, p11.z,
      p01.x, p01.y, p01.z
    );
    uvs.push(u0, v0, u1, v0, u1, v1, u0, v1);
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };

  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2;
    const a1 = ((i + 1) / segs) * Math.PI * 2;
    const c0 = Math.cos(a0), s0 = Math.sin(a0);
    const c1 = Math.cos(a1), s1 = Math.sin(a1);
    const u0 = i / segs, u1 = (i + 1) / segs;

    const outTop0 = new THREE.Vector3(c0 * rOut, halfH, s0 * rOut);
    const outTop1 = new THREE.Vector3(c1 * rOut, halfH, s1 * rOut);
    const outBot0 = new THREE.Vector3(c0 * rOut, -halfH, s0 * rOut);
    const outBot1 = new THREE.Vector3(c1 * rOut, -halfH, s1 * rOut);

    const inTop0 = new THREE.Vector3(c0 * rIn, halfH, s0 * rIn);
    const inTop1 = new THREE.Vector3(c1 * rIn, halfH, s1 * rIn);
    const inBot0 = new THREE.Vector3(c0 * rIn, -halfH, s0 * rIn);
    const inBot1 = new THREE.Vector3(c1 * rIn, -halfH, s1 * rIn);

    // Outer wall (outward)
    addQuad(outBot1, outBot0, outTop0, outTop1, u0, u1, 0, 1);
    // Inner wall (inward)
    addQuad(inBot0, inBot1, inTop1, inTop0, u0, u1, 0, 1);
    // Top ring cap (+Y)
    addQuad(outTop1, outTop0, inTop0, inTop1, u0, u1, 0, 1);
    // Bottom ring cap (-Y)
    addQuad(inBot1, inBot0, outBot0, outBot1, u0, u1, 0, 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Smooth Loop-style welded midpoint subdivision surface pass (like C4D Subdivision Surface / Blender Subsurf).
 */
export function subdivideSurfaceGeometry(geometry) {
  const posAttr = geometry.attributes.position;
  if (!posAttr || posAttr.count < 3) return null;
  const idxAttr = geometry.index;
  const uvAttr = geometry.attributes.uv;
  const triCount = Math.floor((idxAttr ? idxAttr.count : posAttr.count) / 3);
  if (triCount > 12000) return null; // guard against excessive memory on dense sculpts
  const getIdx = idxAttr ? (i) => idxAttr.getX(i) : (i) => i;

  // 1. Weld coincident vertices so smoothing pulls across UV/normal seams seamlessly
  const weldMap = new Map();
  const weldedPos = [];
  const vertToWeld = new Int32Array(posAttr.count);
  const keyOf = (x, y, z) => `${Math.round(x * 1000)}_${Math.round(y * 1000)}_${Math.round(z * 1000)}`;

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i), y = posAttr.getY(i), z = posAttr.getZ(i);
    const k = keyOf(x, y, z);
    let wi = weldMap.get(k);
    if (wi === undefined) {
      wi = weldedPos.length;
      weldMap.set(k, wi);
      weldedPos.push(new THREE.Vector3(x, y, z));
    }
    vertToWeld[i] = wi;
  }

  // 2. Build welded adjacency & edge opposite vertices for Loop smoothing
  const neighbors = Array.from({ length: weldedPos.length }, () => new Set());
  const edgeFaces = new Map(); // "a_b" -> [{ opp }]
  const addEdge = (a, b, opp) => {
    const k = a < b ? `${a}_${b}` : `${b}_${a}`;
    let list = edgeFaces.get(k);
    if (!list) { list = []; edgeFaces.set(k, list); }
    list.push(opp);
  };

  for (let t = 0; t < triCount; t++) {
    const a = vertToWeld[getIdx(t * 3)];
    const b = vertToWeld[getIdx(t * 3 + 1)];
    const c = vertToWeld[getIdx(t * 3 + 2)];
    if (a === b || b === c || c === a) continue;
    neighbors[a].add(b); neighbors[a].add(c);
    neighbors[b].add(a); neighbors[b].add(c);
    neighbors[c].add(a); neighbors[c].add(b);
    addEdge(a, b, c);
    addEdge(b, c, a);
    addEdge(c, a, b);
  }

  // 3. Smooth original welded positions (Loop vertex rule)
  const smoothed = weldedPos.map((p, i) => {
    const nbrs = Array.from(neighbors[i]);
    const n = nbrs.length;
    if (n < 2) return p.clone();
    const beta = n === 3 ? 3 / 16 : 3 / (8 * n);
    const out = p.clone().multiplyScalar(1 - n * beta);
    for (let j = 0; j < n; j++) out.addScaledVector(weldedPos[nbrs[j]], beta);
    return out;
  });

  // 4. Compute smoothed edge midpoints (Loop edge rule)
  const edgeMid = (a, b) => {
    const k = a < b ? `${a}_${b}` : `${b}_${a}`;
    const opps = edgeFaces.get(k);
    if (opps && opps.length === 2) {
      return weldedPos[a].clone().add(weldedPos[b]).multiplyScalar(3 / 8)
        .addScaledVector(weldedPos[opps[0]], 1 / 8)
        .addScaledVector(weldedPos[opps[1]], 1 / 8);
    }
    return weldedPos[a].clone().add(weldedPos[b]).multiplyScalar(0.5);
  };

  // 5. Emit 4 subdivided triangles per original triangle (preserving UVs smoothly)
  const outPos = [];
  const outUv = [];
  const pushVert = (v, uv) => {
    outPos.push(v.x, v.y, v.z);
    if (uv) outUv.push(uv.x, uv.y);
  };
  const uvOf = (vi) => uvAttr
    ? new THREE.Vector2(uvAttr.getX(vi), uvAttr.getY(vi))
    : new THREE.Vector2(0, 0);

  for (let t = 0; t < triCount; t++) {
    const i0 = getIdx(t * 3), i1 = getIdx(t * 3 + 1), i2 = getIdx(t * 3 + 2);
    const w0 = vertToWeld[i0], w1 = vertToWeld[i1], w2 = vertToWeld[i2];
    const p0 = smoothed[w0], p1 = smoothed[w1], p2 = smoothed[w2];
    const m01 = edgeMid(w0, w1), m12 = edgeMid(w1, w2), m20 = edgeMid(w2, w0);

    const u0 = uvOf(i0), u1 = uvOf(i1), u2 = uvOf(i2);
    const u01 = u0.clone().add(u1).multiplyScalar(0.5);
    const u12 = u1.clone().add(u2).multiplyScalar(0.5);
    const u20 = u2.clone().add(u0).multiplyScalar(0.5);

    pushVert(p0, u0); pushVert(m01, u01); pushVert(m20, u20);
    pushVert(m01, u01); pushVert(p1, u1); pushVert(m12, u12);
    pushVert(m20, u20); pushVert(m12, u12); pushVert(p2, u2);
    pushVert(m01, u01); pushVert(m12, u12); pushVert(m20, u20);
  }

  const outGeo = new THREE.BufferGeometry();
  outGeo.setAttribute('position', new THREE.Float32BufferAttribute(outPos, 3));
  outGeo.setAttribute('uv', new THREE.Float32BufferAttribute(outUv, 2));
  outGeo.computeVertexNormals();
  outGeo.computeBoundingBox();
  outGeo.computeBoundingSphere();
  return outGeo;
}

/**
 * Builds a Lofted mesh bridging two or more world-space point profiles (splines).
 */
export function buildLoftGeometry(profileList, closedProfile = false, ringSamples = 32) {
  if (!profileList || profileList.length < 2) return null;
  const cols = Math.max(4, ringSamples);
  const resampled = profileList.map(pts => {
    const curve = new THREE.CatmullRomCurve3(pts.map(p => p.clone()), closedProfile);
    const arr = [];
    for (let i = 0; i <= cols; i++) {
      const t = closedProfile ? (i % cols) / cols : i / cols;
      arr.push(curve.getPointAt(t));
    }
    return arr;
  });

  // Align ring winding/start across consecutive profiles to prevent twisting
  for (let r = 1; r < resampled.length; r++) {
    const prev = resampled[r - 1];
    const curr = resampled[r];
    if (closedProfile) {
      let bestShift = 0, bestDist = Infinity;
      for (let shift = 0; shift < cols; shift++) {
        let d = 0;
        for (let i = 0; i < cols; i++) {
          d += prev[i].distanceToSquared(curr[(i + shift) % cols]);
        }
        if (d < bestDist) { bestDist = d; bestShift = shift; }
      }
      if (bestShift !== 0) {
        const rotated = [];
        for (let i = 0; i <= cols; i++) rotated.push(curr[(i + bestShift) % cols].clone());
        resampled[r] = rotated;
      }
    } else {
      const dForward = prev[0].distanceToSquared(curr[0]) + prev[cols].distanceToSquared(curr[cols]);
      const dReverse = prev[0].distanceToSquared(curr[cols]) + prev[cols].distanceToSquared(curr[0]);
      if (dReverse < dForward) resampled[r] = curr.slice().reverse();
    }
  }

  const rows = resampled.length;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let r = 0; r < rows; r++) {
    const vCoord = r / (rows - 1);
    for (let c = 0; c <= cols; c++) {
      const pt = resampled[r][c];
      positions.push(pt.x, pt.y, pt.z);
      uvs.push(c / cols, vCoord);
    }
  }

  const stride = cols + 1;
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols; c++) {
      const a = r * stride + c;
      const b = a + 1;
      const d = (r + 1) * stride + c;
      const e = d + 1;
      indices.push(a, d, b, b, d, e);
    }
  }

  // Optional caps when closed profile
  if (closedProfile) {
    const addCap = (ringIdx, flip) => {
      const center = new THREE.Vector3();
      for (let c = 0; c < cols; c++) center.add(resampled[ringIdx][c]);
      center.divideScalar(cols);
      const centerIdx = positions.length / 3;
      positions.push(center.x, center.y, center.z);
      uvs.push(0.5, 0.5);
      const ringBase = positions.length / 3;
      for (let c = 0; c <= cols; c++) {
        const pt = resampled[ringIdx][c];
        positions.push(pt.x, pt.y, pt.z);
        uvs.push(c / cols, 0.5);
      }
      for (let c = 0; c < cols; c++) {
        if (flip) indices.push(centerIdx, ringBase + c + 1, ringBase + c);
        else indices.push(centerIdx, ringBase + c, ringBase + c + 1);
      }
    };
    addCap(0, true);
    addCap(rows - 1, false);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}
