import * as THREE from './three.module.js';
import { DecalGeometry } from './three-addons/geometries/DecalGeometry.js';

// Calcomanías: un PNG pegado ENCIMA del color de una pieza. Donde el PNG es
// transparente se sigue viendo la pieza. Cada calcomanía es:
//   { id, src, aspect, size (ancho en mm), rot (grados),
//     p, n, u }  <- punto, normal y "arriba" en las coordenadas de la figura
// Se dibuja como una malla hija de la pieza, así la sigue al moverla o girarla.

const safe = (v) => (Math.abs(v) < 1e-6 ? 1e-6 : v);

export function stickerGeometry(source, scale, s) {
  const pos = source.attributes.position;
  if (!pos) return null;
  if (!source.attributes.normal) source.computeVertexNormals();
  const nor = source.attributes.normal;
  const k = [safe(scale.x), safe(scale.y), safe(scale.z)];

  // Se proyecta sobre una copia ya escalada: el tamaño queda en mm de verdad.
  const p = new Float32Array(pos.count * 3), n = new Float32Array(pos.count * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    p[i * 3] = pos.getX(i) * k[0]; p[i * 3 + 1] = pos.getY(i) * k[1]; p[i * 3 + 2] = pos.getZ(i) * k[2];
    v.set(nor.getX(i) / k[0], nor.getY(i) / k[1], nor.getZ(i) / k[2]).normalize();
    n[i * 3] = v.x; n[i * 3 + 1] = v.y; n[i * 3 + 2] = v.z;
  }
  const scaled = new THREE.BufferGeometry();
  scaled.setAttribute('position', new THREE.BufferAttribute(p, 3));
  scaled.setAttribute('normal', new THREE.BufferAttribute(n, 3));
  if (source.index) scaled.setIndex(source.index);

  const center = new THREE.Vector3(s.p[0] * k[0], s.p[1] * k[1], s.p[2] * k[2]);
  const N = new THREE.Vector3(s.n[0] / k[0], s.n[1] / k[1], s.n[2] / k[2]).normalize();
  const U = new THREE.Vector3(s.u[0] * k[0], s.u[1] * k[1], s.u[2] * k[2]);
  U.addScaledVector(N, -U.dot(N));
  if (U.lengthSq() < 1e-8) U.set(0, 0, -1).addScaledVector(N, N.z);
  U.normalize().applyAxisAngle(N, THREE.MathUtils.degToRad(s.rot || 0));
  const X = new THREE.Vector3().crossVectors(U, N);
  const turn = new THREE.Euler().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, U, N));
  const w = Math.max(0.5, s.size), h = w / (s.aspect || 1), big = Math.max(w, h);
  const decal = new DecalGeometry(new THREE.Mesh(scaled), center, turn, new THREE.Vector3(w, h, big * 0.6));

  // Solo las caras que miran hacia la calcomanía (no los costados ni el revés).
  const dp = decal.attributes.position, dn = decal.attributes.normal, duv = decal.attributes.uv;
  const outP = [], outN = [], outUv = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3();
  for (let t = 0; dp && dn && t + 2 < dp.count; t += 3) {
    let facing = 0, depth = 0;
    for (let i = t; i < t + 3; i++) {
      facing += a.fromBufferAttribute(dn, i).dot(N) / 3;
      depth += b.fromBufferAttribute(dp, i).sub(center).dot(N) / 3;
    }
    if (facing < 0.2 || depth < -(big * 0.25 + 1)) continue;
    for (let i = t; i < t + 3; i++) {
      a.fromBufferAttribute(dp, i).addScaledVector(N, 0.15); // apenas despegada, para que no parpadee
      outP.push(a.x / k[0], a.y / k[1], a.z / k[2]);
      a.fromBufferAttribute(dn, i);
      a.set(a.x * k[0], a.y * k[1], a.z * k[2]).normalize();
      outN.push(a.x, a.y, a.z);
      outUv.push(duv.getX(i), duv.getY(i));
    }
  }
  decal.dispose();
  scaled.dispose();
  if (!outP.length) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(outP, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(outN, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(outUv, 2));
  return geo;
}

// Vértice de "rest" más cercano a cada punto de la calcomanía.
export function nearestVertices(geo, rest) {
  const a = geo.attributes.position.array, out = new Uint32Array(a.length / 3);
  for (let i = 0; i < out.length; i++) {
    let best = Infinity;
    for (let j = 0, v = 0; j < rest.length; j += 3, v++) {
      const d = (rest[j] - a[i * 3]) ** 2 + (rest[j + 1] - a[i * 3 + 1]) ** 2 + (rest[j + 2] - a[i * 3 + 2]) ** 2;
      if (d < best) { best = d; out[i] = v; }
    }
  }
  return out;
}

function drop(mesh) {
  const state = mesh.userData.stickerState;
  if (!state) return;
  state.meshes.forEach(m => { mesh.remove(m); m.geometry.dispose(); m.material.dispose(); });
  delete mesh.userData.stickerState;
}

// Se llama en cada cuadro: rehace las calcomanías solo si algo cambió.
// restPosition: posiciones en reposo de un cuerpo con huesos (o null).
export function syncStickers(mesh, list, { scale, getTexture, opacity, restPosition }) {
  if (!list || !list.length) { drop(mesh); return; }
  const geo = mesh.geometry;
  const key = [geo.uuid, restPosition ? 'rest' : geo.attributes.position.version, scale.x, scale.y, scale.z]
    .concat(list.map(s => [s.id, s.size, s.rot, s.p, s.n, s.u].join(','))).join('|');
  let state = mesh.userData.stickerState;
  if (!state || state.key !== key) {
    drop(mesh);
    state = mesh.userData.stickerState = { key, meshes: [], version: -1 };
    let base = geo;
    if (restPosition) {
      base = new THREE.BufferGeometry();
      base.setAttribute('position', new THREE.BufferAttribute(restPosition, 3));
      if (geo.index) base.setIndex(geo.index);
    }
    list.forEach((s, i) => {
      const g = stickerGeometry(base, scale, s);
      if (!g) return;
      const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({
        transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 - i
      }));
      m.material.userData.sticker = true;
      m.material.visible = false; // hasta que cargue la imagen
      m.renderOrder = i - 10; // antes que el piso transparente, que si no la tapa bajo y=0
      m.raycast = () => {}; // no estorba al tocar la pieza
      m.userData = { sticker: s, follow: restPosition ? { near: nearestVertices(g, restPosition), still: g.attributes.position.array.slice() } : null };
      mesh.add(m);
      state.meshes.push(m);
    });
  }
  const host = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
  state.meshes.forEach(m => {
    const mat = m.material;
    if (!mat.map) {
      const tex = getTexture(m.userData.sticker.src);
      if (tex) { mat.map = tex; mat.visible = true; mat.needsUpdate = true; }
    }
    mat.roughness = host.roughness;
    mat.metalness = host.metalness;
    mat.opacity = host.opacity * opacity;
  });
  // Cuerpo con huesos en una pose: la calcomanía acompaña a la piel.
  if (restPosition && state.version !== geo.attributes.position.version) {
    state.version = geo.attributes.position.version;
    const cur = geo.attributes.position.array;
    state.meshes.forEach(m => {
      const { near, still } = m.userData.follow, a = m.geometry.attributes.position;
      for (let i = 0; i < near.length; i++) {
        const j = near[i] * 3;
        a.array[i * 3] = still[i * 3] + cur[j] - restPosition[j];
        a.array[i * 3 + 1] = still[i * 3 + 1] + cur[j + 1] - restPosition[j + 1];
        a.array[i * 3 + 2] = still[i * 3 + 2] + cur[j + 2] - restPosition[j + 2];
      }
      a.needsUpdate = true;
      m.geometry.computeBoundingSphere();
    });
  }
}
