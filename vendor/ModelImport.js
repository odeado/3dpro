import * as THREE from './three.module.js';
import { GLTFLoader } from './three-addons/loaders/GLTFLoader.js';
import { OBJLoader } from './three-addons/loaders/OBJLoader.js';
import { mergeGeometries, mergeVertices } from './three-addons/utils/BufferGeometryUtils.js';
import { FBXLoader } from './three-addons/loaders/FBXLoader.js';
import { DRACOLoader } from './three-addons/loaders/DRACOLoader.js';
import { MeshoptDecoder } from './three-addons/libs/meshopt_decoder.module.js';
import { HUMAN_BONES, fitHumanoid } from './RigMode.js';

// Lee un GLB, GLTF o FBX y lo devuelve como piezas de 3DPro: cada una con su
// geometria (centrada), su posicion, su color o textura. Si es un personaje
// con esqueleto, tambien los huesos con los nombres que usa 3DPro.

const SIZE = 200;          // medida mayor del modelo al entrar (mm)
const TEXTURE_MAX = 1024;
const MODEL_RE = /\.(glb|gltf|fbx|obj)$/i;

// Un .obj suele venir sin su archivo de materiales: la imagen de cada material
// se busca por el nombre (reloj_diffuse.jpg va con reloj.obj).
const plain = (s) => String(s).toLowerCase().replace(/\.[^.]+$/, '').replace(/[^a-z0-9]/g, '');
const ALIAS = { watch: 'seiko', chessboard: 'chessboard', grasspatch: 'grass' };
export function textureFor(names, material, objName) {
  const maps = names.map(n => ({ n, key: (/^(.*?)[ _-](diffuse|diffusion|albedo|color|basecolor)\.[a-z]+$/i.exec(n) || [])[1] }))
    .filter(x => x.key).map(x => ({ n: x.n, key: plain(x.key + '.x') }));
  const mat = plain(material + '.x'), obj = plain(objName);
  const hit = maps.find(x => x.key === mat) || maps.find(x => x.key === obj) || maps.find(x => x.key === ALIAS[obj]) ||
    // soda_can usa soda_diffuse (pero la rueda no le presta la llanta al neumatico)
    maps.find(x => obj.startsWith(x.key));
  return hit ? hit.n : null;
}

async function loadObj(main, files, manager) {
  const source = new OBJLoader(manager).parse(await main.text());
  // Todo lo del mismo material en una sola pieza (hay objetos con cientos de partes)
  const byMat = new Map();
  source.traverse(o => {
    if (!o.isMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const groups = o.geometry.groups.length ? o.geometry.groups : [{ start: 0, count: o.geometry.attributes.position.count, materialIndex: 0 }];
    groups.forEach(g => {
      const geo = new THREE.BufferGeometry();
      for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]]) {
        const a = o.geometry.attributes[name];
        const data = a ? a.array.slice(g.start * size, (g.start + g.count) * size) : new Float32Array(g.count * size);
        geo.setAttribute(name, new THREE.BufferAttribute(data, size));
      }
      if (!o.geometry.attributes.normal) geo.computeVertexNormals();
      const key = (mats[g.materialIndex] || mats[0]).name || o.name;
      (byMat.get(key) || byMat.set(key, []).get(key)).push(geo);
    });
  });
  const images = files.filter(f => f !== main);
  const names = images.map(f => f.name);
  const loaded = new Map();
  const root = new THREE.Group();
  for (const [key, list] of byMat) {
    const glass = /glass|vidrio/i.test(key);
    const material = new THREE.MeshStandardMaterial({ color: /trophy/i.test(main.name) ? 0xd4a63c : 0xb8b8b8, roughness: 0.45, metalness: /trophy/i.test(main.name) ? 0.8 : 0.1 });
    const texture = !glass && textureFor(names, key, main.name);
    if (texture) {
      if (!loaded.has(texture)) {
        const url = URL.createObjectURL(images[names.indexOf(texture)]);
        const map = await new THREE.TextureLoader().loadAsync(url);
        map.colorSpace = THREE.SRGBColorSpace;
        loaded.set(texture, map);
        URL.revokeObjectURL(url);
      }
      material.map = loaded.get(texture);
      material.color.set(0xffffff);
    }
    if (glass) { material.color.set(0xdfefff); material.transparent = true; material.opacity = 0.25; material.roughness = 0.05; }
    const mesh = new THREE.Mesh(mergeVertices(mergeGeometries(list)), material);
    mesh.name = byMat.size > 1 ? key : '';
    root.add(mesh);
  }
  return root;
}

const baseOf = (url) => decodeURIComponent(String(url)).split(/[\\/]/).pop().toLowerCase();

export async function loadScene(files) {
  const main = files.find(f => MODEL_RE.test(f.name));
  if (!main) throw new Error('Elige un archivo .glb, .gltf, .fbx u .obj.');
  const blobs = new Map(files.filter(f => f !== main).map(f => [f.name.toLowerCase(), URL.createObjectURL(f)]));
  const manager = new THREE.LoadingManager();
  const missing = new Set();
  manager.setURLModifier(url => (/^(blob|data):/.test(url) ? url : blobs.get(baseOf(url)) || url));
  manager.onError = (url) => { if (!/^blob:/.test(url)) missing.add(baseOf(url)); };
  const done = new Promise(resolve => { manager.onLoad = resolve; });
  manager.itemStart('modelo');
  const draco = new DRACOLoader(manager).setDecoderPath(new URL('./three-addons/libs/draco/', import.meta.url).href);
  try {
    const data = await main.arrayBuffer();
    let root;
    if (/\.obj$/i.test(main.name)) root = await loadObj(main, files, manager);
    else if (/\.fbx$/i.test(main.name)) root = new FBXLoader(manager).parse(data, '');
    else {
      const loader = new GLTFLoader(manager).setDRACOLoader(draco).setMeshoptDecoder(MeshoptDecoder);
      const gltf = await loader.parseAsync(data, '');
      root = gltf.scene;
      root.animations = gltf.animations; // para la vista previa
    }
    manager.itemEnd('modelo');
    await Promise.race([done, new Promise(r => setTimeout(r, 15000))]);
    return { root, missing, name: main.name.replace(MODEL_RE, '') };
  } finally {
    draco.dispose();
    setTimeout(() => blobs.forEach(u => URL.revokeObjectURL(u)), 30000);
  }
}

// --- texturas -------------------------------------------------------------
const textureCache = new Map();

function textureData(map, color) {
  const img = map && map.image;
  if (!img || !img.width || !img.height) return null;
  const tint = '#' + color.getHexString();
  const key = map.source.uuid + tint;
  if (!textureCache.has(key)) {
    const k = Math.min(1, TEXTURE_MAX / Math.max(img.width, img.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.width * k));
    canvas.height = Math.max(1, Math.round(img.height * k));
    const ctx = canvas.getContext('2d');
    try {
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      if (tint !== '#ffffff') { // el color del material tiñe la imagen
        ctx.globalCompositeOperation = 'multiply';
        ctx.fillStyle = tint;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.globalCompositeOperation = 'destination-in';
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      }
      textureCache.set(key, canvas.toDataURL('image/png'));
    } catch { textureCache.set(key, null); }
  }
  return textureCache.get(key);
}

// Muchos colores en una sola pieza (colores por vertice, o el cuerpo de un
// personaje hecho de varios materiales): se pintan como cuadritos de una
// imagen, y cada triangulo apunta a su cuadrito.
function makePalette(hexes) {
  const n = Math.max(1, Math.ceil(Math.sqrt(hexes.length))), cell = 16;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = n * cell;
  const ctx = canvas.getContext('2d');
  hexes.forEach((h, i) => {
    ctx.fillStyle = '#' + h.toString(16).padStart(6, '0');
    ctx.fillRect((i % n) * cell, Math.floor(i / n) * cell, cell, cell);
  });
  return { url: canvas.toDataURL('image/png'), uv: (i) => [((i % n) + 0.5) / n, 1 - (Math.floor(i / n) + 0.5) / n] };
}

// --- mallas ---------------------------------------------------------------
// Normales suaves para una malla ya doblada a su pose, respetando los filos
// que tenia el archivo.
function reNormal(pos, oldNormal, index) {
  const key = (i) => `${pos[i * 3].toFixed(4)},${pos[i * 3 + 1].toFixed(4)},${pos[i * 3 + 2].toFixed(4)}|` +
    (oldNormal ? `${oldNormal.getX(i).toFixed(2)},${oldNormal.getY(i).toFixed(2)},${oldNormal.getZ(i).toFixed(2)}` : '');
  const sums = new Map(), keys = [];
  for (let i = 0; i < pos.length / 3; i++) { keys[i] = key(i); if (!sums.has(keys[i])) sums.set(keys[i], new THREE.Vector3()); }
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let t = 0; t + 2 < index.length; t += 3) {
    a.fromArray(pos, index[t] * 3); b.fromArray(pos, index[t + 1] * 3); c.fromArray(pos, index[t + 2] * 3);
    const n = c.sub(b).cross(a.sub(b));
    for (let k = 0; k < 3; k++) sums.get(keys[index[t + k]]).add(n);
  }
  const out = new Float32Array(pos.length);
  keys.forEach((k, i) => sums.get(k).clone().normalize().toArray(out, i * 3));
  return out;
}

// Una malla del archivo -> un trozo por material, ya en coordenadas del mundo.
function readMesh(mesh, matrix, out, keyOf) {
  const geo = mesh.geometry, P = geo.attributes.position;
  if (!P || !P.count) return;
  const N = geo.attributes.normal, U = geo.attributes.uv, C = geo.attributes.color;
  const skinned = !!mesh.isSkinnedMesh;
  const flip = !skinned && matrix.determinant() < 0;
  const all = new Float32Array(P.count * 3), v = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) {
    if (mesh.isInstancedMesh) v.fromBufferAttribute(P, i); else mesh.getVertexPosition(i, v);
    v.applyMatrix4(matrix).toArray(all, i * 3);
  }
  const index = geo.index ? Array.from(geo.index.array) : Array.from({ length: P.count }, (_, i) => i);
  // El reparto que trae el archivo (cuanto obedece cada vertice a cada hueso),
  // pasado a los huesos de 3DPro: asi el brazo no se lleva la mochila ni la ropa.
  let fileW = null;
  const SI = geo.attributes.skinIndex, SW = geo.attributes.skinWeight;
  if (skinned && keyOf && SI && SW) {
    const keys = mesh.skeleton.bones.map(keyOf), B = HUMAN_BONES.length;
    fileW = new Float32Array(P.count * B);
    for (let i = 0; i < P.count; i++) {
      let sum = 0;
      for (let c = 0; c < 4; c++) {
        const w = SW.getComponent(i, c), k = keys[SI.getComponent(i, c)];
        if (w > 0 && k >= 0) { fileW[i * B + k] += w; sum += w; }
      }
      if (sum > 0) for (let k = 0; k < B; k++) fileW[i * B + k] /= sum;
      else { fileW = null; break; }
    }
  }
  let normals;
  if (skinned || !N) normals = reNormal(all, N, index);
  else {
    const m3 = new THREE.Matrix3().getNormalMatrix(matrix);
    normals = new Float32Array(P.count * 3);
    for (let i = 0; i < P.count; i++) v.fromBufferAttribute(N, i).applyMatrix3(m3).normalize().toArray(normals, i * 3);
  }
  const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  const groups = mats.length > 1 && geo.groups.length ? geo.groups : [{ start: 0, count: index.length, materialIndex: 0 }];
  const byMat = new Map();
  groups.forEach(g => {
    const m = mats[g.materialIndex] || mats[0];
    const list = byMat.get(m) || byMat.set(m, []).get(m);
    for (let i = g.start; i < Math.min(index.length, g.start + g.count); i++) list.push(index[i]);
  });

  byMat.forEach((list, m) => {
    if (!list.length || !m || m.visible === false) return;
    const remap = new Map(), pos = [], nor = [], uv = [], col = [], idx = []; const wts = [];
    const map = m.map && m.map.image ? m.map : null;
    if (map) map.updateMatrix();
    const uvv = new THREE.Vector2();
    list.forEach(i => {
      let j = remap.get(i);
      if (j === undefined) {
        j = remap.size; remap.set(i, j);
        pos.push(all[i * 3], all[i * 3 + 1], all[i * 3 + 2]);
        nor.push(normals[i * 3], normals[i * 3 + 1], normals[i * 3 + 2]);
        if (U) {
          uvv.fromBufferAttribute(U, i);
          if (map) { uvv.applyMatrix3(map.matrix); if (!map.flipY) uvv.y = 1 - uvv.y; }
          uv.push(uvv.x, uvv.y);
        } else uv.push(0, 0);
        if (C && m.vertexColors) col.push(C.getX(i), C.getY(i), C.getZ(i));
        if (fileW) for (let k = 0; k < HUMAN_BONES.length; k++) wts.push(fileW[i * HUMAN_BONES.length + k]);
      }
      idx.push(j);
    });
    if (flip) for (let t = 0; t + 2 < idx.length; t += 3) [idx[t + 1], idx[t + 2]] = [idx[t + 2], idx[t + 1]];

    const color = m.color ? m.color.clone() : new THREE.Color(0xcccccc);
    const metalMap = !!m.metalnessMap;
    const part = {
      name: mesh.name || m.name || '', skinned, pos, nor, uv, idx, wts: fileW ? wts : null,
      color: color.getHex(),
      roughness: m.roughnessMap ? 0.6 : (m.roughness != null ? m.roughness : 0.5),
      metalness: metalMap ? 0.2 : (m.metalness != null ? m.metalness : 0.05),
      opacity: m.transparent && m.opacity != null ? m.opacity : 1,
      transmission: m.transmission || 0,
      textureDataUrl: map ? textureData(map, color) : null
    };
    if (part.textureDataUrl) part.color = 0xffffff;
    else if (col.length) bakeVertexColors(part, col, color);
    out.push(part);
  });
}

function bakeVertexColors(part, col, base) {
  const c = new THREE.Color(), found = new Map(), tri = [];
  for (let t = 0; t + 2 < part.idx.length; t += 3) {
    const [a, b, d] = [part.idx[t], part.idx[t + 1], part.idx[t + 2]];
    c.setRGB(...[0, 1, 2].map(k => (col[a * 3 + k] + col[b * 3 + k] + col[d * 3 + k]) / 3)).multiply(base);
    let hex = c.getHex();
    hex = (hex & 0xf8f8f8) | ((hex >> 5) & 0x070707); // tonos casi iguales, uno solo
    if (!found.has(hex)) found.set(hex, found.size);
    tri.push(hex);
  }
  if (found.size === 1) { part.color = tri[0]; return; }
  if (found.size > 4096) return;
  const pal = makePalette([...found.keys()]);
  const pos = [], nor = [], uv = [], idx = [], wts = [], B = HUMAN_BONES.length;
  part.idx.forEach((i, k) => {
    if (part.wts) for (let j = 0; j < B; j++) wts.push(part.wts[i * B + j]);
    pos.push(...part.pos.slice(i * 3, i * 3 + 3));
    nor.push(...part.nor.slice(i * 3, i * 3 + 3));
    uv.push(...pal.uv(found.get(tri[Math.floor(k / 3)])));
    idx.push(k);
  });
  Object.assign(part, { pos, nor, uv, idx, color: 0xffffff, textureDataUrl: pal.url, wts: part.wts ? wts : null });
}

// El cuerpo de un personaje en una sola pieza, para que el esqueleto lo doble
// entero. null = tiene imagenes distintas y no se pueden juntar.
function mergeBody(parts) {
  if (parts.length === 1) return parts[0];
  const textures = new Set(parts.map(p => p.textureDataUrl));
  let palette = null, colors = null;
  if (textures.size > 1) {
    if ([...textures].some(Boolean)) return null;
  }
  if (!parts[0].textureDataUrl) {
    colors = [...new Set(parts.map(p => p.color))];
    if (colors.length > 1) palette = makePalette(colors);
  }
  const big = parts.reduce((a, b) => (b.idx.length > a.idx.length ? b : a));
  const body = { ...big, name: 'Cuerpo', pos: [], nor: [], uv: [], idx: [], wts: parts.every(p => p.wts) ? [] : null };
  parts.forEach(p => {
    const offset = body.pos.length / 3, sw = palette && palette.uv(colors.indexOf(p.color));
    for (const x of p.pos) body.pos.push(x);
    for (const x of p.nor) body.nor.push(x);
    for (let i = 0; i < p.pos.length / 3; i++) body.uv.push(...(sw || [p.uv[i * 2], p.uv[i * 2 + 1]]));
    for (const i of p.idx) body.idx.push(i + offset);
    if (body.wts) for (const x of p.wts) body.wts.push(x);
  });
  if (palette) { body.color = 0xffffff; body.textureDataUrl = palette.url; }
  return body;
}

// --- esqueleto ------------------------------------------------------------
const JOINTS = {
  hips: ['hips', 'pelvis'], spine: ['spine', 'spine1'], head: ['neck', 'neck1', 'head'],
  arm: ['arm', 'upperarm'], elbow: ['forearm', 'lowerarm'], hand: ['hand'],
  leg: ['upleg', 'upperleg', 'thigh'], knee: ['leg', 'lowerleg', 'calf', 'shin'], foot: ['foot'],
  toe: ['toebase', 'toe', 'ball'], headtop: ['headtopend', 'headtop', 'headend']
};

function findJoints(root) {
  const named = new Map();
  root.traverse(o => {
    if (!o.name) return;
    const n = o.name.toLowerCase().replace(/^.*:/, '').replace(/^(mixamorig\d*|bip\d*|def-)/, '').replace(/_\d+$/, '').replace(/[^a-z0-9]/g, '');
    if (o.isBone && !named.has(n)) named.set(n, o);
  });
  const find = (names) => names.map(n => named.get(n)).find(Boolean);
  const out = {};
  for (const [key, names] of Object.entries(JOINTS)) {
    if (['hips', 'spine', 'head', 'headtop'].includes(key)) { out[key] = find(names); continue; }
    for (const [s, long] of [['l', 'left'], ['r', 'right']]) {
      out[key + '_' + s] = find(names.flatMap(n => [long + n, n + s, s + n]));
    }
  }
  if (HUMAN_BONES.some(b => !out[b.key])) return null;
  const found = Object.entries(out).filter(([, o]) => o);
  // A que hueso de 3DPro va un hueso del archivo: el suyo o el del primer
  // antepasado que tenga uno (dedos -> mano, clavicula -> pecho).
  const index = new Map(found.map(([k, o]) => [o, HUMAN_BONES.findIndex(b => b.key === (k === 'headtop' ? 'head' : k.replace('toe', 'foot')))]));
  const keyOf = (bone) => { for (let o = bone; o; o = o.parent) if (index.has(o)) return index.get(o); return 0; };
  return { at: Object.fromEntries(found.map(([k, o]) => [k, new THREE.Vector3().setFromMatrixPosition(o.matrixWorld)])), keyOf };
}

// Las 4 influencias mas fuertes de cada vertice, en texto para guardarlas en el proyecto.
function packWeights(positions, wts) {
  const B = HUMAN_BONES.length, n = positions.length / 3;
  const index = new Uint8Array(n * 4), weight = new Uint8Array(n * 4), order = Array.from({ length: B }, (_, k) => k);
  for (let i = 0; i < n; i++) {
    order.sort((a, b) => wts[i * B + b] - wts[i * B + a]);
    for (let c = 0; c < 4; c++) { index[i * 4 + c] = order[c]; weight[i * 4 + c] = Math.round(wts[i * B + order[c]] * 255); }
  }
  const text = (a) => { const u = new Uint8Array(a.buffer); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
  return { keys: HUMAN_BONES.map(b => b.key), p: text(new Float32Array(positions)), i: text(index), w: text(weight) };
}

function buildBones(joints, body, center) {
  const tris = [];
  body.idx.forEach(i => tris.push(body.pos[i * 3], body.pos[i * 3 + 1], body.pos[i * 3 + 2]));
  const fitted = fitHumanoid(tris);
  const at = (p) => p.clone().sub(center).toArray();
  let top = -Infinity;
  for (let i = 1; i < body.pos.length; i += 3) top = Math.max(top, body.pos[i]);
  return fitted.map(b => {
    const p = joints[b.key];
    let tip = null;
    if (b.key === 'head') tip = new THREE.Vector3(p.x, top, p.z);
    if (/^hand_/.test(b.key)) tip = p.clone().add(p.clone().sub(joints['elbow_' + b.key.slice(-1)]).multiplyScalar(0.35));
    if (/^foot_/.test(b.key)) tip = joints['toe_' + b.key.slice(-1)] || p.clone().add(new THREE.Vector3(0, -p.y * 0.6, SIZE * 0.06));
    return { ...b, pos: at(p), tip: tip && at(tip), fill: b.fill.map(s => s.map(q => at(new THREE.Vector3().fromArray(q)))) };
  });
}

// --------------------------------------------------------------------------
export async function importModel(files) {
  textureCache.clear();
  const { root, missing, name } = await loadScene(Array.from(files));
  root.updateMatrixWorld(true);
  let parts = [];
  const skeleton = findJoints(root);
  root.traverse(o => {
    if (!o.isMesh) return;
    for (let p = o; p; p = p.parent) if (!p.visible) return;
    if (o.isInstancedMesh) {
      const m = new THREE.Matrix4();
      for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); readMesh(o, o.matrixWorld.clone().multiply(m), parts); }
    } else readMesh(o, o.matrixWorld.clone(), parts, skeleton && skeleton.keyOf);
  });
  if (!parts.length) throw new Error('El archivo no trae ninguna figura.');

  let joints = skeleton && skeleton.at;
  const hasSkin = parts.some(p => p.skinned);
  const warnings = [];
  let body = null;
  if (joints && hasSkin) {
    body = mergeBody(parts.filter(p => p.skinned));
    if (body) parts = [body, ...parts.filter(p => !p.skinned)];
    else { joints = null; warnings.push('tiene varias imágenes, así que entra en piezas y sin huesos'); }
  } else if (hasSkin) warnings.push('su esqueleto usa nombres que no reconozco: ponle uno en Huesos');

  const box = new THREE.Box3(), v = new THREE.Vector3();
  parts.forEach(p => { for (let i = 0; i < p.pos.length; i += 3) box.expandByPoint(v.fromArray(p.pos, i)); });
  const size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
  const k = SIZE / ((body ? size.y : Math.max(size.x, size.y, size.z)) || 1);
  // 3DPro espera al personaje mirando al frente (su izquierda hacia +X).
  const turn = body && joints.arm_l.x < joints.arm_r.x ? -1 : 1;
  const place = (x, y, z) => [(x - mid.x) * k * turn, (y - box.min.y) * k, (z - mid.z) * k * turn];
  parts.forEach(p => {
    for (let i = 0; i < p.pos.length; i += 3) {
      const q = place(p.pos[i], p.pos[i + 1], p.pos[i + 2]);
      p.pos[i] = q[0]; p.pos[i + 1] = q[1]; p.pos[i + 2] = q[2];
      p.nor[i] *= turn; p.nor[i + 2] *= turn;
    }
  });
  if (joints) Object.values(joints).forEach(j => j.fromArray(place(j.x, j.y, j.z)));

  let triangles = 0;
  const out = parts.map((p, n) => {
    const b = new THREE.Box3();
    for (let i = 0; i < p.pos.length; i += 3) b.expandByPoint(v.fromArray(p.pos, i));
    const center = b.getCenter(new THREE.Vector3());
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(p.pos, 3));
    geometry.translate(-center.x, -center.y, -center.z);
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(p.nor, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(p.uv, 2));
    geometry.setIndex(p.idx);
    triangles += p.idx.length / 3;
    return {
      name: p.name.replace(/_/g, ' ').trim() || `Pieza ${n + 1}`, geometry, position: center,
      color: p.color, roughness: p.roughness, metalness: p.metalness, opacity: p.opacity,
      transmission: p.transmission, textureDataUrl: p.textureDataUrl,
      bones: body && p === body ? buildBones(joints, body, center) : null,
      weights: body && p === body && p.wts ? packWeights(geometry.attributes.position.array, p.wts) : null
    };
  });
  if (missing.size) warnings.push(`faltan imágenes (${[...missing].slice(0, 3).join(', ')}): elígelas junto con el modelo`);
  if (triangles > 150000) warnings.push(`es muy pesado (${Math.round(triangles / 1000)} mil triángulos) y 3DPro puede ir lento`);
  return { name, parts: out, warnings };
}
