/**
 * CornerCloner.js — Modo "4 esquinas" del Clonador: reparte una pieza en las
 * cuatro esquinas de otra (la base), todas a la misma distancia del borde.
 */
import * as THREE from './three.module.js';

const AXES = [0, 1, 2];
const tmp = new THREE.Vector3();

// Caja de la base en sus propios ejes (sirve aunque este girada o escalada).
function baseFrame(baseMesh) {
  baseMesh.updateWorldMatrix(true, false);
  const geo = baseMesh.geometry;
  if (!geo.boundingBox) geo.computeBoundingBox();
  const center = geo.boundingBox.getCenter(new THREE.Vector3()).applyMatrix4(baseMesh.matrixWorld);
  const size = geo.boundingBox.getSize(new THREE.Vector3());
  const dirs = AXES.map(i => new THREE.Vector3().setFromMatrixColumn(baseMesh.matrixWorld, i));
  const half = dirs.map((d, i) => size.getComponent(i) * d.length() / 2);
  dirs.forEach(d => d.normalize());
  return { center, dirs, half };
}

// Centro y medio tamaño de la pieza (con todo lo de adentro) en esos ejes.
function extents(meshes, frame) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  meshes.forEach(m => {
    m.updateWorldMatrix(true, false);
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    const b = m.geometry.boundingBox;
    for (let c = 0; c < 8; c++) {
      tmp.set(c & 1 ? b.max.x : b.min.x, c & 2 ? b.max.y : b.min.y, c & 4 ? b.max.z : b.min.z)
        .applyMatrix4(m.matrixWorld).sub(frame.center);
      AXES.forEach(i => {
        const v = tmp.dot(frame.dirs[i]);
        if (v < min[i]) min[i] = v;
        if (v > max[i]) max[i] = v;
      });
    }
  });
  return { mid: AXES.map(i => (min[i] + max[i]) / 2), half: AXES.map(i => (max[i] - min[i]) / 2) };
}

// Elige la cara de la base donde va la pieza y una distancia al borde.
export function measureCorners(baseMesh, meshes) {
  const frame = baseFrame(baseMesh);
  const piece = extents(meshes, frame);
  const out = AXES.map(i => Math.abs(piece.mid[i]) - frame.half[i]);
  let axis = out.indexOf(Math.max(...out));
  if (out[axis] <= 0) axis = frame.half.indexOf(Math.min(...frame.half));
  const plane = AXES.filter(i => i !== axis);
  const room = Math.min(...plane.map(i => frame.half[i] - piece.half[i]));
  const now = Math.min(...plane.map(i => frame.half[i] - piece.half[i] - Math.abs(piece.mid[i])));
  const nearEdge = now >= 0 && now <= room * 0.35;
  const margin = Math.round(Math.max(0, Math.min(nearEdge ? now : 10, room)));
  return {
    axis, margin,
    fits: room > 0,
    inside: plane.every(i => Math.abs(piece.mid[i]) <= frame.half[i]),
    area: frame.half[plane[0]] * frame.half[plane[1]]
  };
}

// Mueve la pieza a su esquina (la mas cercana) y las 3 copias a las otras.
// Solo corre los dos ejes de la cara: la altura queda como la dejo el usuario.
export function layoutCorners(baseMesh, srcNode, meshes, copyNodes, axis, margin) {
  const frame = baseFrame(baseMesh);
  const piece = extents(meshes, frame);
  const [u, v] = AXES.filter(i => i !== axis);
  const reach = i => Math.max(0, frame.half[i] - piece.half[i] - margin);
  const su = piece.mid[u] < -0.001 ? -1 : 1;
  const sv = piece.mid[v] < -0.001 ? -1 : 1;
  const ru = reach(u), rv = reach(v);

  srcNode.updateWorldMatrix(true, false);
  const start = srcNode.getWorldPosition(new THREE.Vector3())
    .addScaledVector(frame.dirs[u], su * ru - piece.mid[u])
    .addScaledVector(frame.dirs[v], sv * rv - piece.mid[v]);
  const place = (node, world) => {
    node.parent.updateWorldMatrix(true, false);
    node.position.copy(node.parent.worldToLocal(world));
  };
  place(srcNode, start.clone());

  [[-su, sv], [su, -sv], [-su, -sv]].forEach(([a, b], k) => {
    const node = copyNodes[k];
    if (!node) return;
    place(node, start.clone()
      .addScaledVector(frame.dirs[u], (a - su) * ru)
      .addScaledVector(frame.dirs[v], (b - sv) * rv));
    node.quaternion.copy(srcNode.quaternion);
  });
}
