import * as THREE from './three.module.js';
import Module from './manifold/manifold.js';
import { toCreasedNormals } from './three-addons/utils/BufferGeometryUtils.js';

// Booleano de solidos con la libreria Manifold (vendor/manifold, licencia
// Apache 2.0). Aguanta piezas con miles de caras (roscas) sin quedarse sin
// memoria. Si la libreria aun no carga o una pieza no es un solido cerrado,
// devuelve undefined y CSG.js usa su metodo de siempre.
let lib = null;
export const solidReady = Module().then(m => { m.setup(); lib = m; return true; })
  .catch(err => { console.warn('No cargó Manifold:', err); return false; });

// La libreria ya cargada (la usa tambien Recortar), o null.
export const solidModule = () => lib;

// Vertices en coordenadas del mundo, soldando los que estan en el mismo lugar.
function weld(mesh) {
  const pos = mesh.geometry.attributes.position, uv = mesh.geometry.attributes.uv, index = mesh.geometry.index;
  const m = mesh.matrixWorld, flip = m.determinant() < 0; // espejada: se dan vuelta las caras
  const ids = new Map(), verts = [], tris = [], v = new THREE.Vector3();
  const count = index ? index.count : pos.count;
  const vertex = i => {
    v.fromBufferAttribute(pos, i).applyMatrix4(m);
    const key = `${Math.round(v.x * 1e4)},${Math.round(v.y * 1e4)},${Math.round(v.z * 1e4)}`;
    let id = ids.get(key);
    if (id === undefined) {
      id = verts.length / 5;
      ids.set(key, id);
      verts.push(v.x, v.y, v.z, uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0);
    }
    return id;
  };
  for (let i = 0; i + 2 < count; i += 3) {
    const [a, b, c] = [0, 1, 2].map(k => vertex(index ? index.getX(i + k) : i + k));
    if (a === b || b === c || a === c) continue;
    tris.push(a, flip ? c : b, flip ? b : c);
  }
  return { verts, tris };
}

// Tapa los extremos abiertos (un tubo sin tapas, por ejemplo) con un abanico.
function close({ verts, tris }) {
  const edges = new Set();
  for (let i = 0; i < tris.length; i += 3) {
    for (let k = 0; k < 3; k++) edges.add(tris[i + k] + '>' + tris[i + (k + 1) % 3]);
  }
  const next = new Map();
  edges.forEach(e => {
    const [a, b] = e.split('>').map(Number);
    if (!edges.has(b + '>' + a)) next.set(b, a); // borde abierto, recorrido al reves
  });
  while (next.size) {
    let cur = next.keys().next().value;
    const loop = [];
    while (next.has(cur)) {
      loop.push(cur);
      const to = next.get(cur);
      next.delete(cur);
      cur = to;
    }
    if (cur !== loop[0] || loop.length < 3) continue; // no es un borde que cierre
    const center = [0, 0, 0, 0, 0];
    loop.forEach(id => { for (let k = 0; k < 5; k++) center[k] += verts[id * 5 + k] / loop.length; });
    const c = verts.length / 5;
    verts.push(...center);
    loop.forEach((id, i) => tris.push(id, loop[(i + 1) % loop.length], c));
  }
  return { verts, tris };
}

function toSolid(mesh) {
  const { verts, tris } = close(weld(mesh));
  if (!tris.length) return null;
  const solid = new lib.Manifold(new lib.Mesh({ numProp: 5, vertProperties: new Float32Array(verts), triVerts: new Uint32Array(tris) }));
  if (solid.status() !== 'NoError') { solid.delete(); return null; }
  return solid;
}

// meshA y meshB con matrixWorld al dia. Devuelve la geometria en las medidas
// de meshA, null si no queda nada, o undefined si no pudo calcularlo.
export function solidBoolean(meshA, meshB, op) {
  if (!lib) return undefined;
  let a = null, b = null, out = null;
  try {
    a = toSolid(meshA);
    b = a && toSolid(meshB);
    if (!a || !b) return undefined;
    out = op === 'union' ? a.add(b) : op === 'intersect' ? a.intersect(b) : a.subtract(b);
    const mesh = out.getMesh();
    if (!mesh.triVerts.length) return null;
    const np = mesh.numProp, positions = [], uvs = [];
    for (const id of mesh.triVerts) {
      const o = id * np;
      positions.push(mesh.vertProperties[o], mesh.vertProperties[o + 1], mesh.vertProperties[o + 2]);
      uvs.push(mesh.vertProperties[o + 3], mesh.vertProperties[o + 4]);
    }
    const raw = new THREE.BufferGeometry();
    raw.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    raw.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    const geo = toCreasedNormals(raw, Math.PI / 6); // liso lo curvo, marcados los cantos
    geo.applyMatrix4(meshA.matrixWorld.clone().invert());
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    return geo;
  } catch (err) {
    console.warn('Manifold no pudo con esta pieza:', err);
    return undefined;
  } finally {
    [a, b, out].forEach(s => s && s.delete());
  }
}
