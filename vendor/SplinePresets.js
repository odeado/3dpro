import * as THREE from './three.module.js';

function mapPlane2D(u, v, plane) {
  if (plane === 'xy') return new THREE.Vector3(u, v, 0);
  if (plane === 'yz') return new THREE.Vector3(0, v, u);
  return new THREE.Vector3(u, 0, v); // 'xz' horizontal (default)
}

const PLANE_FIELD = {
  key: 'plane',
  label: 'Plano',
  type: 'select',
  options: [
    { value: 'xz', label: 'Horizontal (XZ)' },
    { value: 'xy', label: 'Frontal (XY)' },
    { value: 'yz', label: 'Lateral (YZ)' }
  ]
};

/**
 * Parametric 2D/3D Spline presets modeled after Cinema 4D's Spline palette.
 * Each returns { points: Vector3[], closed: boolean, sharp: boolean[] } compatible
 * with 3DPro's splinePoints system (Extrude, Lathe, Sweep/Tube, Loft, Cloner).
 */
export const SPLINE_PRESETS = {
  'spline-circle': {
    label: 'Círculo',
    defaults: { radius: 45, segments: 24, plane: 'xz' },
    fields: [
      { key: 'radius', label: 'Radio (mm)', min: 4, max: 250, step: 1 },
      { key: 'segments', label: 'Puntos', min: 6, max: 64, step: 1 },
      PLANE_FIELD
    ],
    build(p) {
      const segs = Math.max(6, Math.round(p.segments || 24));
      const r = Math.max(2, p.radius || 45);
      const pts = [];
      for (let i = 0; i < segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        pts.push(mapPlane2D(Math.cos(a) * r, Math.sin(a) * r, p.plane));
      }
      return { points: pts, closed: true, sharp: pts.map(() => false) };
    }
  },
  'spline-rect': {
    label: 'Rectángulo',
    defaults: { width: 90, height: 60, cornerRadius: 8, plane: 'xz' },
    fields: [
      { key: 'width', label: 'Ancho (mm)', min: 6, max: 350, step: 1 },
      { key: 'height', label: 'Alto / Prof. (mm)', min: 6, max: 350, step: 1 },
      { key: 'cornerRadius', label: 'Redondeo Esquinas', min: 0, max: 80, step: 1 },
      PLANE_FIELD
    ],
    build(p) {
      const hw = Math.max(2, (p.width || 90) * 0.5);
      const hh = Math.max(2, (p.height || 60) * 0.5);
      const cr = Math.max(0, Math.min(hw - 0.5, hh - 0.5, p.cornerRadius || 0));
      const pts = [];
      const sharp = [];
      if (cr <= 0.25) {
        [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].forEach(([u, v]) => {
          pts.push(mapPlane2D(u, v, p.plane));
          sharp.push(true);
        });
      } else {
        const arcSteps = 4;
        const corners = [
          [hw - cr, hh - cr, 0, Math.PI * 0.5],
          [-hw + cr, hh - cr, Math.PI * 0.5, Math.PI],
          [-hw + cr, -hh + cr, Math.PI, Math.PI * 1.5],
          [hw - cr, -hh + cr, Math.PI * 1.5, Math.PI * 2]
        ];
        corners.forEach(([cx, cy, a0, a1]) => {
          for (let i = 0; i <= arcSteps; i++) {
            const a = a0 + ((a1 - a0) * i) / arcSteps;
            pts.push(mapPlane2D(cx + Math.cos(a) * cr, cy + Math.sin(a) * cr, p.plane));
            sharp.push(i === 0 || i === arcSteps);
          }
        });
      }
      return { points: pts, closed: true, sharp };
    }
  },
  'spline-star': {
    label: 'Estrella',
    defaults: { points: 5, outerRadius: 55, innerRadius: 24, plane: 'xz' },
    fields: [
      { key: 'points', label: 'Puntas', min: 3, max: 24, step: 1 },
      { key: 'outerRadius', label: 'Radio Exterior (mm)', min: 6, max: 250, step: 1 },
      { key: 'innerRadius', label: 'Radio Interior (mm)', min: 2, max: 240, step: 1 },
      PLANE_FIELD
    ],
    build(p) {
      const n = Math.max(3, Math.round(p.points || 5));
      const rOut = Math.max(4, p.outerRadius || 55);
      const rIn = Math.max(1, Math.min(rOut - 1, p.innerRadius || 24));
      const pts = [];
      for (let i = 0; i < n * 2; i++) {
        const a = (i / (n * 2)) * Math.PI * 2 - Math.PI * 0.5;
        const r = i % 2 === 0 ? rOut : rIn;
        pts.push(mapPlane2D(Math.cos(a) * r, Math.sin(a) * r, p.plane));
      }
      return { points: pts, closed: true, sharp: pts.map(() => true) };
    }
  },
  'spline-ngon': {
    label: 'Polígono',
    defaults: { sides: 6, radius: 48, plane: 'xz' },
    fields: [
      { key: 'sides', label: 'Lados', min: 3, max: 24, step: 1 },
      { key: 'radius', label: 'Radio (mm)', min: 4, max: 250, step: 1 },
      PLANE_FIELD
    ],
    build(p) {
      const n = Math.max(3, Math.round(p.sides || 6));
      const r = Math.max(2, p.radius || 48);
      const pts = [];
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 - Math.PI * 0.5;
        pts.push(mapPlane2D(Math.cos(a) * r, Math.sin(a) * r, p.plane));
      }
      return { points: pts, closed: true, sharp: pts.map(() => true) };
    }
  },
  'spline-arc': {
    label: 'Arco',
    defaults: { radius: 50, startAngle: 0, endAngle: 180, segments: 24, plane: 'xz' },
    fields: [
      { key: 'radius', label: 'Radio (mm)', min: 4, max: 250, step: 1 },
      { key: 'startAngle', label: 'Ángulo Inicio (°)', min: -360, max: 360, step: 5 },
      { key: 'endAngle', label: 'Ángulo Fin (°)', min: -360, max: 360, step: 5 },
      { key: 'segments', label: 'Puntos', min: 4, max: 64, step: 1 },
      PLANE_FIELD
    ],
    build(p) {
      const segs = Math.max(4, Math.round(p.segments || 24));
      const r = Math.max(2, p.radius || 50);
      const a0 = ((p.startAngle != null ? p.startAngle : 0) * Math.PI) / 180;
      const a1 = ((p.endAngle != null ? p.endAngle : 180) * Math.PI) / 180;
      const pts = [];
      for (let i = 0; i <= segs; i++) {
        const a = a0 + ((a1 - a0) * i) / segs;
        pts.push(mapPlane2D(Math.cos(a) * r, Math.sin(a) * r, p.plane));
      }
      return { points: pts, closed: false, sharp: pts.map(() => false) };
    }
  },
  'spline-helix': {
    label: 'Hélice',
    defaults: { startRadius: 42, endRadius: 42, height: 110, turns: 3, segsPerTurn: 18 },
    fields: [
      { key: 'startRadius', label: 'Radio Inicio (mm)', min: 2, max: 200, step: 1 },
      { key: 'endRadius', label: 'Radio Final (mm)', min: 2, max: 200, step: 1 },
      { key: 'height', label: 'Altura (mm)', min: 10, max: 350, step: 2 },
      { key: 'turns', label: 'Vueltas', min: 1, max: 12, step: 0.5 },
      { key: 'segsPerTurn', label: 'Resolución/Vuelta', min: 8, max: 36, step: 2 }
    ],
    build(p) {
      const turns = Math.max(0.5, p.turns || 3);
      const spt = Math.max(8, Math.round(p.segsPerTurn || 18));
      const steps = Math.max(8, Math.round(turns * spt));
      const r0 = Math.max(1, p.startRadius != null ? p.startRadius : 42);
      const r1 = Math.max(1, p.endRadius != null ? p.endRadius : 42);
      const h = p.height != null ? p.height : 110;
      const pts = [];
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const a = t * turns * Math.PI * 2;
        const r = r0 + (r1 - r0) * t;
        pts.push(new THREE.Vector3(Math.cos(a) * r, (t - 0.5) * h, Math.sin(a) * r));
      }
      return { points: pts, closed: false, sharp: pts.map(() => false) };
    }
  },
  'spline-flower': {
    label: 'Flor',
    defaults: { petals: 6, outerRadius: 52, innerRadius: 24, plane: 'xz' },
    fields: [
      { key: 'petals', label: 'Pétalos', min: 3, max: 20, step: 1 },
      { key: 'outerRadius', label: 'Radio Pétalo (mm)', min: 6, max: 250, step: 1 },
      { key: 'innerRadius', label: 'Radio Centro (mm)', min: 2, max: 220, step: 1 },
      PLANE_FIELD
    ],
    build(p) {
      const k = Math.max(3, Math.round(p.petals || 6));
      const rOut = Math.max(4, p.outerRadius || 52);
      const rIn = Math.max(1, Math.min(rOut - 1, p.innerRadius || 24));
      const steps = Math.max(24, k * 10);
      const pts = [];
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const wave = 0.5 + 0.5 * Math.cos(k * a);
        const r = rIn + (rOut - rIn) * wave;
        pts.push(mapPlane2D(Math.cos(a) * r, Math.sin(a) * r, p.plane));
      }
      return { points: pts, closed: true, sharp: pts.map(() => false) };
    }
  },
  'spline-cog': {
    label: 'Engranaje',
    defaults: { teeth: 10, outerRadius: 52, toothDepth: 10, plane: 'xz' },
    fields: [
      { key: 'teeth', label: 'Dientes', min: 4, max: 32, step: 1 },
      { key: 'outerRadius', label: 'Radio Ext. (mm)', min: 8, max: 250, step: 1 },
      { key: 'toothDepth', label: 'Prof. Diente (mm)', min: 2, max: 60, step: 1 },
      PLANE_FIELD
    ],
    build(p) {
      const n = Math.max(4, Math.round(p.teeth || 10));
      const rOut = Math.max(8, p.outerRadius || 52);
      const depth = Math.max(1, Math.min(rOut * 0.65, p.toothDepth || 10));
      const rIn = rOut - depth;
      const pts = [];
      const sector = (Math.PI * 2) / n;
      for (let i = 0; i < n; i++) {
        const aBase = i * sector;
        const angles = [
          [aBase + sector * 0.05, rIn],
          [aBase + sector * 0.16, rOut],
          [aBase + sector * 0.44, rOut],
          [aBase + sector * 0.55, rIn]
        ];
        angles.forEach(([a, r]) => pts.push(mapPlane2D(Math.cos(a) * r, Math.sin(a) * r, p.plane)));
      }
      return { points: pts, closed: true, sharp: pts.map(() => true) };
    }
  }
};

export function resolveSplineParams(presetKey, params) {
  const spec = SPLINE_PRESETS[presetKey];
  if (!spec) return null;
  return { ...spec.defaults, ...(params || {}) };
}

export function generateSplinePresetData(presetKey, params) {
  const spec = SPLINE_PRESETS[presetKey];
  if (!spec) return null;
  const resolved = resolveSplineParams(presetKey, params);
  return spec.build(resolved);
}

// Low-discrepancy Halton sequence for uniform, non-clumping triangle sampling
function halton(index, base) {
  let result = 0;
  let f = 1 / base;
  let i = index;
  while (i > 0) {
    result += f * (i % base);
    i = Math.floor(i / base);
    f /= base;
  }
  return result;
}

/**
 * Samples world-space anchor positions and outward unit normals across a target
 * Object3D / Mesh for Cloner -> "Sobre un Objeto" (Surface or Vertex mode).
 */
export function sampleMeshClonerAnchors(targetObj, count, distMode = 'vertices', offsetMm = 0) {
  if (!targetObj || count <= 0) return [];
  targetObj.updateMatrixWorld(true);

  const meshes = [];
  const walk = (obj) => {
    if (!obj || (obj.userData && obj.userData.isEditorOverlay)) return;
    if (obj.isMesh && obj.geometry && obj.geometry.attributes && obj.geometry.attributes.position) {
      meshes.push(obj);
    }
    if (obj.children) obj.children.forEach(walk);
  };
  walk(targetObj);
  if (!meshes.length) return [];

  if (distMode === 'surface') {
    // Area-weighted deterministic Halton sampling over all triangles
    const triangles = [];
    const vA = new THREE.Vector3(), vB = new THREE.Vector3(), vC = new THREE.Vector3();
    const cb = new THREE.Vector3(), ab = new THREE.Vector3();
    let totalArea = 0;

    for (const m of meshes) {
      const posAttr = m.geometry.attributes.position;
      const idx = m.geometry.index;
      const triCount = idx ? Math.floor(idx.count / 3) : Math.floor(posAttr.count / 3);
      const mat = m.matrixWorld;
      for (let t = 0; t < triCount; t++) {
        const i0 = idx ? idx.getX(t * 3) : t * 3;
        const i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
        const i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
        vA.fromBufferAttribute(posAttr, i0).applyMatrix4(mat);
        vB.fromBufferAttribute(posAttr, i1).applyMatrix4(mat);
        vC.fromBufferAttribute(posAttr, i2).applyMatrix4(mat);
        cb.subVectors(vC, vB);
        ab.subVectors(vA, vB);
        const cross = new THREE.Vector3().crossVectors(cb, ab);
        const area = cross.length() * 0.5;
        if (area > 1e-8) {
          totalArea += area;
          triangles.push({
            cum: totalArea,
            a: vA.clone(),
            b: vB.clone(),
            c: vC.clone(),
            n: cross.normalize()
          });
        }
      }
    }
    if (!triangles.length) return [];

    const anchors = [];
    for (let i = 0; i < count; i++) {
      const target = halton(i + 1, 2) * totalArea;
      // Binary search cumulative area
      let lo = 0, hi = triangles.length - 1;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (triangles[mid].cum < target) lo = mid + 1;
        else hi = mid;
      }
      const tri = triangles[lo];
      let r1 = halton(i + 1, 3);
      let r2 = halton(i + 1, 5);
      if (r1 + r2 > 1) { r1 = 1 - r1; r2 = 1 - r2; }
      const r0 = 1 - r1 - r2;
      const pos = new THREE.Vector3()
        .addScaledVector(tri.a, r0)
        .addScaledVector(tri.b, r1)
        .addScaledVector(tri.c, r2);
      if (offsetMm) pos.addScaledVector(tri.n, offsetMm);
      anchors.push({ position: pos, normal: tri.n.clone() });
    }
    return anchors;
  }

  // Default: 'vertices' — welded spatial positions with averaged outward normals
  const welded = new Map();
  const ordered = [];
  const vp = new THREE.Vector3();
  const vn = new THREE.Vector3();
  const normMat = new THREE.Matrix3();

  for (const m of meshes) {
    const geo = m.geometry;
    if (!geo.attributes.normal) geo.computeVertexNormals();
    const posAttr = geo.attributes.position;
    const normAttr = geo.attributes.normal;
    normMat.getNormalMatrix(m.matrixWorld);

    for (let i = 0; i < posAttr.count; i++) {
      vp.fromBufferAttribute(posAttr, i).applyMatrix4(m.matrixWorld);
      vn.fromBufferAttribute(normAttr, i).applyMatrix3(normMat).normalize();
      const key = `${Math.round(vp.x * 50)},${Math.round(vp.y * 50)},${Math.round(vp.z * 50)}`;
      let rec = welded.get(key);
      if (!rec) {
        rec = { position: vp.clone(), normal: vn.clone() };
        welded.set(key, rec);
        ordered.push(rec);
      } else {
        rec.normal.add(vn);
      }
    }
  }
  if (!ordered.length) return [];

  ordered.forEach(r => {
    if (r.normal.lengthSq() > 1e-8) r.normal.normalize();
    else r.normal.set(0, 1, 0);
  });

  const outCount = Math.min(count, ordered.length);
  const anchors = [];
  for (let i = 0; i < outCount; i++) {
    const idx = outCount === ordered.length
      ? i
      : Math.min(ordered.length - 1, Math.floor(((i + 0.5) * ordered.length) / outCount));
    const rec = ordered[idx];
    const pos = rec.position.clone();
    if (offsetMm) pos.addScaledVector(rec.normal, offsetMm);
    anchors.push({ position: pos, normal: rec.normal.clone() });
  }
  return anchors;
}
