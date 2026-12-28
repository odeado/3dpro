import * as THREE from './three.module.js';
import { boxTile, boxUV } from './MaterialFX.js';

/**
 * Self-contained binary glTF 2.0 (.glb) exporter for 3DPro.
 * Preserves world transforms, normals, UVs, PBR metallic-roughness, emissive,
 * clearcoat, transmission/IOR, and embedded PNG textures (procedural or image).
 * Figures with a skeleton (options.getSkin) keep it, with their own animations.
 */

function align4(n) {
  return (n + 3) & ~3;
}

function dataUrlToUint8Array(dataUrl) {
  const comma = dataUrl.indexOf(',');
  if (comma === -1) return null;
  const binStr = atob(dataUrl.slice(comma + 1));
  const out = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i++) out[i] = binStr.charCodeAt(i);
  return out;
}

// ¿La imagen tiene zonas transparentes? Sin declararlo, los visores pintan
// lo transparente del PNG como un rectángulo negro.
function hasAlpha(tex) {
  const img = tex && tex.image;
  if (!img || !img.width || !img.height || typeof document === 'undefined') return false;
  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0);
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  for (let i = 3; i < data.length; i += 4) if (data[i] < 250) return true;
  return false;
}

function textureToPngBytes(tex) {
  if (!tex || !tex.image) return null;
  try {
    const img = tex.image;
    let canvas = null;
    if (typeof HTMLCanvasElement !== 'undefined' && img instanceof HTMLCanvasElement) {
      canvas = img;
    } else if (typeof document !== 'undefined' && img.width > 0 && img.height > 0) {
      canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0);
    }
    if (!canvas || typeof canvas.toDataURL !== 'function') return null;
    return dataUrlToUint8Array(canvas.toDataURL('image/png'));
  } catch {
    return null;
  }
}

// El degradado de 2 colores se dibuja con un shader que el GLB no puede llevar:
// se guarda como color por vertice (mismo calculo que en MaterialFX).
function gradientColors(entry, mat, geo) {
  const pos = geo.attributes.position;
  geo.computeBoundingBox();
  const { min, max } = geo.boundingBox;
  const colA = new THREE.Color(entry.gradA || '#ff4fd8');
  const colB = new THREE.Color(entry.gradB || '#ffd34f');
  const ang = ((entry.gradAng != null ? entry.gradAng : 90) * Math.PI) / 180;
  const dx = Math.cos(ang), dy = -Math.sin(ang);
  const amt = Math.max(0, Math.min(1, entry.gradAmt != null ? entry.gradAmt : 1));
  const hx = Math.max((max.x - min.x) / 2, 1e-4), hy = Math.max((max.y - min.y) / 2, 1e-4);
  const cx = (max.x + min.x) / 2, cy = (max.y + min.y) / 2;
  const ext = Math.max(Math.abs(hx * dx) + Math.abs(hy * dy), 1e-4);
  // Con textura el color del material la multiplica; sin ella va dentro del vertice.
  const base = mat.map ? new THREE.Color(0xffffff) : mat.color;
  const out = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const t = Math.max(0, Math.min(1, ((pos.getX(i) - cx) * dx + (pos.getY(i) - cy) * dy) / (2 * ext) + 0.5));
    c.copy(colA).lerp(colB, t);
    c.setRGB(base.r + (c.r - base.r) * amt, base.g + (c.g - base.g) * amt, base.b + (c.b - base.b) * amt);
    out.set([c.r, c.g, c.b], i * 3);
  }
  // El color mas claro queda en el material y los vertices lo matizan: un
  // visor que no lea colores por vertice muestra ese color y no blanco.
  const factor = [0, 0, 0];
  for (let i = 0; i < out.length; i++) factor[i % 3] = Math.max(factor[i % 3], out[i]);
  for (let i = 0; i < out.length; i++) out[i] = factor[i % 3] ? out[i] / factor[i % 3] : 0;
  return { colors: out, factor };
}

export function exportSceneToGLBBinary(sceneObjects, options = {}) {
  const getLabel = options.getLabel || ((e) => e.name || e.kind || `Obj_${e.id}`);
  const isLightKind = options.isLightKind || ((k) => k === 'light-point' || k === 'light-spot');

  const binChunks = [];
  let binOffset = 0;

  const appendBytes = (u8, target) => {
    const start = binOffset;
    binChunks.push(u8);
    binOffset += u8.byteLength;
    const pad = align4(binOffset) - binOffset;
    if (pad > 0) {
      binChunks.push(new Uint8Array(pad));
      binOffset += pad;
    }
    const bv = { buffer: 0, byteOffset: start, byteLength: u8.byteLength };
    if (target) bv.target = target;
    bufferViews.push(bv);
    return bufferViews.length - 1;
  };

  const bufferViews = [];
  const accessors = [];
  const images = [];
  const textures = [];
  const materials = [];
  const meshes = [];
  const nodes = [];
  const skins = [];
  const animations = [];
  const roots = [];
  const getSkin = options.getSkin || (() => null);
  const getMotion = options.getMotion || (() => null);
  const assembly = { name: 'Armado', samplers: [], channels: [] };

  const appendAccessor = (array, componentType, type, extra = {}) => {
    const bufferView = appendBytes(new Uint8Array(array.buffer, array.byteOffset, array.byteLength), extra.target);
    const size = { SCALAR: 1, VEC3: 3, VEC4: 4, MAT4: 16 }[type];
    const acc = { bufferView, componentType, count: array.length / size, type };
    if (extra.min) { acc.min = extra.min; acc.max = extra.max; }
    accessors.push(acc);
    return accessors.length - 1;
  };

  // A file with a skeleton is written 1 unit tall, feet on the floor and
  // centred. The video editor's character window resizes a model after reading
  // its skeleton, so any other size makes it vanish when a move is applied.
  const fit = new THREE.Matrix4();
  const fitPoint = (p) => new THREE.Vector3().fromArray(p).applyMatrix4(fit).toArray();
  const exportable = (entry) => !!(entry && entry.visible && entry.kind !== 'null' && !isLightKind(entry.kind) && entry.kind !== 'spline' &&
    entry.mesh && entry.mesh.isMesh && entry.mesh.geometry && entry.mesh.geometry.attributes.position);
  const all = Array.from(sceneObjects.values()).filter(exportable);
  if (all.some(e => getSkin(e))) {
    const box = new THREE.Box3(), p = new THREE.Vector3();
    all.forEach(entry => {
      const skin = getSkin(entry);
      entry.mesh.updateMatrixWorld(true);
      const pos = (skin ? skin.geometry : entry.mesh.geometry).attributes.position;
      const m = skin ? skin.matrix : entry.mesh.matrixWorld;
      for (let i = 0; i < pos.count; i++) box.expandByPoint(p.fromBufferAttribute(pos, i).applyMatrix4(m));
    });
    const c = box.getCenter(new THREE.Vector3()), k = 1 / (box.max.y - box.min.y || 1);
    fit.makeScale(k, k, k).multiply(new THREE.Matrix4().makeTranslation(-c.x, -box.min.y, -c.z));
  }

  // One skin per skeleton: joint nodes in rest position (no rotation), so each
  // inverse bind matrix is just the opposite translation.
  const skinCache = new Map();
  const getSkinIndex = (rig) => {
    if (skinCache.has(rig)) return skinCache.get(rig);
    const first = nodes.length;
    const inverse = new Float32Array(rig.bones.length * 16);
    const joint = rig.bones.map(b => fitPoint(b.pos));
    rig.bones.forEach((b, i) => {
      const up = b.parent >= 0 ? joint[b.parent] : [0, 0, 0];
      nodes.push({ name: b.name, translation: joint[i].map((v, k) => v - up[k]) });
      if (b.parent >= 0) (nodes[first + b.parent].children || (nodes[first + b.parent].children = [])).push(first + i);
      else roots.push(first + i);
      inverse.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -joint[i][0], -joint[i][1], -joint[i][2], 1], i * 16);
    });
    const joints = rig.bones.map((_, i) => first + i);
    skins.push({ joints, skeleton: first, inverseBindMatrices: appendAccessor(inverse, 5126, 'MAT4') });
    rig.clips.forEach(clip => {
      const times = new Float32Array(clip.frames.map(f => f.t));
      const input = appendAccessor(times, 5126, 'SCALAR', { min: [times[0]], max: [times[times.length - 1]] });
      const samplers = [], channels = [];
      const track = (node, path, values, type) => {
        samplers.push({ input, output: appendAccessor(new Float32Array(values), 5126, type), interpolation: 'LINEAR' });
        channels.push({ sampler: samplers.length - 1, target: { node, path } });
      };
      track(first, 'translation', clip.frames.flatMap(f => fitPoint(f.root)), 'VEC3');
      rig.bones.forEach((_, i) => track(first + i, 'rotation', clip.frames.flatMap(f => f.q[i]), 'VEC4'));
      if (clip.frames[0].s) track(first, 'scale', clip.frames.flatMap(f => f.s), 'VEC3');
      animations.push({ name: clip.name, samplers, channels });
    });
    skinCache.set(rig, skins.length - 1);
    return skins.length - 1;
  };
  const extensionsUsed = new Set();

  const imageCache = new Map();
  const getTextureIndex = (tex) => {
    if (!tex) return -1;
    if (imageCache.has(tex)) return imageCache.get(tex);
    const pngBytes = textureToPngBytes(tex);
    if (!pngBytes) return -1;
    const bvIdx = appendBytes(pngBytes, 0);
    const imgIdx = images.length;
    images.push({ bufferView: bvIdx, mimeType: 'image/png' });
    const texIdx = textures.length;
    textures.push({ source: imgIdx });
    imageCache.set(tex, texIdx);
    return texIdx;
  };

  const convertMaterial = (mat, gradient) => {
    if (!mat) {
      const idx = materials.length;
      materials.push({
        name: 'Default',
        pbrMetallicRoughness: { baseColorFactor: [0.8, 0.8, 0.8, 1], metallicFactor: 0.05, roughnessFactor: 0.5 }
      });
      return idx;
    }

    // THREE.Color is linear internally; glTF baseColorFactor expects linear RGB
    const c = mat.color ? mat.color : new THREE.Color(0xffffff);
    const opacity = mat.opacity != null ? mat.opacity : 1;
    const pbr = {
      baseColorFactor: !gradient ? [c.r, c.g, c.b, opacity]
        : mat.map ? [c.r * gradient[0], c.g * gradient[1], c.b * gradient[2], opacity]
        : [...gradient, opacity],
      metallicFactor: mat.metalness != null ? mat.metalness : 0,
      roughnessFactor: mat.roughness != null ? mat.roughness : 0.5
    };

    if (mat.map) {
      const tIdx = getTextureIndex(mat.map);
      if (tIdx >= 0) pbr.baseColorTexture = { index: tIdx };
    }
    if (mat.roughnessMap) {
      const tIdx = getTextureIndex(mat.roughnessMap);
      if (tIdx >= 0) pbr.metallicRoughnessTexture = { index: tIdx };
    }

    const gltfMat = {
      name: mat.name || 'Material',
      pbrMetallicRoughness: pbr
    };
    if (mat.normalMap) {
      const tIdx = getTextureIndex(mat.normalMap);
      if (tIdx >= 0) gltfMat.normalTexture = { index: tIdx };
    }

    if (mat.side === THREE.DoubleSide) {
      gltfMat.doubleSided = true;
    }
    if ((mat.userData && mat.userData.sticker) || (mat.transparent && opacity < 0.999)) {
      gltfMat.alphaMode = 'BLEND';
    } else if (hasAlpha(mat.map)) {
      gltfMat.alphaMode = 'MASK';
      gltfMat.alphaCutoff = 0.5;
    }

    const exts = {};
    if (mat.emissive && mat.emissiveIntensity > 0) {
      const ec = mat.emissive;
      const strength = mat.emissiveIntensity;
      gltfMat.emissiveFactor = [
        Math.min(1, ec.r),
        Math.min(1, ec.g),
        Math.min(1, ec.b)
      ];
      if (strength > 1) {
        exts.KHR_materials_emissive_strength = { emissiveStrength: strength };
        extensionsUsed.add('KHR_materials_emissive_strength');
      }
    }

    if (mat.clearcoat && mat.clearcoat > 0) {
      exts.KHR_materials_clearcoat = {
        clearcoatFactor: Math.min(1, Math.max(0, mat.clearcoat)),
        clearcoatRoughnessFactor: mat.clearcoatRoughness != null ? mat.clearcoatRoughness : 0.08
      };
      extensionsUsed.add('KHR_materials_clearcoat');
    }

    if (mat.transmission && mat.transmission > 0) {
      exts.KHR_materials_transmission = {
        transmissionFactor: Math.min(1, Math.max(0, mat.transmission))
      };
      extensionsUsed.add('KHR_materials_transmission');
      if (mat.ior != null && mat.ior !== 1.5) {
        exts.KHR_materials_ior = { ior: mat.ior };
        extensionsUsed.add('KHR_materials_ior');
      }
    }

    if (Object.keys(exts).length > 0) {
      gltfMat.extensions = exts;
    }

    const idx = materials.length;
    materials.push(gltfMat);
    return idx;
  };

  let exportedCount = 0;
  const normalMat = new THREE.Matrix3();
  const v = new THREE.Vector3();

  sceneObjects.forEach((entry) => {
    if (!entry || !entry.visible) return;
    if (entry.kind === 'null' || isLightKind(entry.kind) || entry.kind === 'spline') return;
    const mesh = entry.mesh;
    if (!mesh || !mesh.isMesh || !mesh.geometry) return;

    const skin = getSkin(entry);
    let srcGeo = skin ? skin.geometry : mesh.geometry;
    const tile = !skin && boxTile(entry);
    // Escala real: cada triangulo necesita sus propios vertices para las UV
    if (tile && srcGeo.index) srcGeo = srcGeo.toNonIndexed();
    const posAttr = srcGeo.attributes.position;
    if (!posAttr || posAttr.count === 0) return;

    mesh.updateMatrixWorld(true);
    const mw = fit.clone().multiply(skin ? skin.matrix : mesh.matrixWorld);
    normalMat.getNormalMatrix(mw);

    // Una pieza del armado se escribe alrededor de su centro, que es lo que se mueve
    const motion = skin ? null : getMotion(entry);
    const pivot = motion ? fitPoint(motion.pivot) : [0, 0, 0];
    if (motion) mw.premultiply(new THREE.Matrix4().makeTranslation(-pivot[0], -pivot[1], -pivot[2]));

    // Positions (world space)
    const count = posAttr.count;
    const positions = new Float32Array(count * 3);
    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    for (let i = 0; i < count; i++) {
      v.fromBufferAttribute(posAttr, i).applyMatrix4(mw);
      positions[i * 3] = v.x;
      positions[i * 3 + 1] = v.y;
      positions[i * 3 + 2] = v.z;
      if (v.x < minX) minX = v.x;
      if (v.y < minY) minY = v.y;
      if (v.z < minZ) minZ = v.z;
      if (v.x > maxX) maxX = v.x;
      if (v.y > maxY) maxY = v.y;
      if (v.z > maxZ) maxZ = v.z;
    }

    const posBv = appendBytes(new Uint8Array(positions.buffer, positions.byteOffset, positions.byteLength), 34962);
    const posAcc = accessors.length;
    accessors.push({
      bufferView: posBv,
      componentType: 5126, // FLOAT
      count,
      type: 'VEC3',
      min: [minX, minY, minZ],
      max: [maxX, maxY, maxZ]
    });

    const attributes = { POSITION: posAcc };

    // Normals (world space)
    const normAttr = srcGeo.attributes.normal;
    if (normAttr && normAttr.count === count) {
      const normals = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        v.fromBufferAttribute(normAttr, i).applyMatrix3(normalMat).normalize();
        normals[i * 3] = v.x;
        normals[i * 3 + 1] = v.y;
        normals[i * 3 + 2] = v.z;
      }
      const normBv = appendBytes(new Uint8Array(normals.buffer, normals.byteOffset, normals.byteLength), 34962);
      const normAcc = accessors.length;
      accessors.push({
        bufferView: normBv,
        componentType: 5126,
        count,
        type: 'VEC3'
      });
      attributes.NORMAL = normAcc;
    }

    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];

    // UVs (flip V from Three.js bottom-left to glTF top-left).
    // Las veces que se repite la textura van dentro de las UV, para que
    // cualquier visor la vea del mismo tamano.
    const map = mats[0] && mats[0].map;
    const rep = map && map.repeat ? map.repeat : { x: 1, y: 1 };
    const off = map && map.offset ? map.offset : { x: 0, y: 0 };
    const uvAttr = srcGeo.attributes.uv;
    let real = null;
    if (tile && map && normAttr && normAttr.count === count) {
      srcGeo.computeBoundingBox();
      const sc = mesh.getWorldScale(new THREE.Vector3()), b = srcGeo.boundingBox;
      const s = [Math.abs(sc.x), Math.abs(sc.y), Math.abs(sc.z)];
      const size = [(b.max.x - b.min.x) * s[0], (b.max.y - b.min.y) * s[1], (b.max.z - b.min.z) * s[2]];
      const p = [0, 0, 0], n = [0, 0, 0];
      real = [];
      for (let i = 0; i < count; i++) {
        for (let k = 0; k < 3; k++) {
          p[k] = posAttr.getComponent(i, k) * s[k];
          n[k] = normAttr.getComponent(i, k) / (s[k] || 1);
        }
        real.push(boxUV(tile, p, n, size));
      }
    }
    if (real || (uvAttr && uvAttr.count === count)) {
      const uvs = new Float32Array(count * 2);
      for (let i = 0; i < count; i++) {
        uvs[i * 2] = real ? real[i][0] : uvAttr.getX(i) * rep.x + off.x;
        uvs[i * 2 + 1] = 1 - (real ? real[i][1] : uvAttr.getY(i) * rep.y + off.y);
      }
      const uvBv = appendBytes(new Uint8Array(uvs.buffer, uvs.byteOffset, uvs.byteLength), 34962);
      const uvAcc = accessors.length;
      accessors.push({
        bufferView: uvBv,
        componentType: 5126,
        count,
        type: 'VEC2'
      });
      attributes.TEXCOORD_0 = uvAcc;
    }

    if (skin) {
      attributes.JOINTS_0 = appendAccessor(skin.index, 5123, 'VEC4', { target: 34962 });
      attributes.WEIGHTS_0 = appendAccessor(skin.weight, 5126, 'VEC4', { target: 34962 });
    }

    let gradient = null;
    if (entry.gradEnabled && mats[0] && mats[0].color) {
      const { colors, factor } = gradientColors(entry, mats[0], srcGeo);
      attributes.COLOR_0 = appendAccessor(colors, 5126, 'VEC3', { target: 34962 });
      gradient = factor;
    }

    // Color por vertice (pelaje)
    if (!gradient && mats[0] && mats[0].vertexColors && srcGeo.attributes.color) {
      const c = srcGeo.attributes.color, colors = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) colors.set([c.getX(i), c.getY(i), c.getZ(i)], i * 3);
      attributes.COLOR_0 = appendAccessor(colors, 5126, 'VEC3', { target: 34962 });
    }

    // Indices
    const addIndices = (idxArr) => {
      const idxBv = appendBytes(new Uint8Array(idxArr.buffer, idxArr.byteOffset, idxArr.byteLength), 34963);
      accessors.push({
        bufferView: idxBv,
        componentType: idxArr instanceof Uint32Array ? 5125 : 5123, // UNSIGNED_INT / UNSIGNED_SHORT
        count: idxArr.length,
        type: 'SCALAR'
      });
      return accessors.length - 1;
    };
    const index = srcGeo.index && srcGeo.index.count > 0 ? srcGeo.index : null;
    const total = index ? index.count : count;
    const IndexArray = count > 65535 ? Uint32Array : Uint16Array;
    const slice = (start, length) => {
      const arr = new IndexArray(length);
      for (let i = 0; i < length; i++) arr[i] = index ? index.getX(start + i) : start + i;
      return arr;
    };
    // Piezas con un material por zona (calcomania extruida: cara y cantos)
    const groups = mats.length > 1 ? srcGeo.groups.filter(g => g.start < total) : [];
    let prims;
    if (groups.length) {
      const converted = new Map();
      prims = groups.map(g => {
        const m = mats[g.materialIndex] || mats[0];
        if (!converted.has(m)) converted.set(m, convertMaterial(m, m === mats[0] ? gradient : null));
        // el degradado es solo de la pieza, no del bisel de otro color
        const { COLOR_0, ...plain } = attributes;
        const own = gradient && m !== mats[0] ? plain : attributes;
        return { attributes: own, indices: addIndices(slice(g.start, Math.min(g.count, total - g.start))), material: converted.get(m) };
      });
    } else {
      const prim = { attributes, material: convertMaterial(mats[0], gradient) };
      if (index) prim.indices = addIndices(slice(0, total));
      prims = [prim];
    }

    const meshName = String(getLabel(entry) || `Mesh_${entry.id}`);
    const meshIdx = meshes.length;
    meshes.push({ name: meshName, primitives: prims });
    const node = { name: meshName, mesh: meshIdx };
    if (skin) node.skin = getSkinIndex(skin.rig);
    if (motion) {
      node.translation = pivot;
      const times = new Float32Array(motion.frames.map(f => f.t));
      const input = appendAccessor(times, 5126, 'SCALAR', { min: [times[0]], max: [times[times.length - 1]] });
      const track = (path, values, type) => {
        assembly.samplers.push({ input, output: appendAccessor(new Float32Array(values), 5126, type), interpolation: 'LINEAR' });
        assembly.channels.push({ sampler: assembly.samplers.length - 1, target: { node: nodes.length, path } });
      };
      track('translation', motion.frames.flatMap(f => fitPoint(motion.pivot.map((v, k) => v + f.p[k]))), 'VEC3');
      track('rotation', motion.frames.flatMap(f => f.q), 'VEC4');
      if (motion.frames[0].s) track('scale', motion.frames.flatMap(f => f.s), 'VEC3');
    }
    nodes.push(node);
    roots.push(nodes.length - 1);
    exportedCount++;
  });

  if (exportedCount === 0) {
    return { bytes: new Uint8Array(0), exportedCount: 0 };
  }

  const gltf = {
    asset: { version: '2.0', generator: '3DPro GLBExporter' },
    scene: 0,
    scenes: [{ nodes: roots }],
    nodes,
    meshes,
    materials,
    accessors,
    bufferViews,
    buffers: [{ byteLength: binOffset }]
  };
  if (skins.length > 0) gltf.skins = skins;
  if (assembly.channels.length > 0) {
    assembly.name = options.motionName || assembly.name;
    // con huesos, las piezas sueltas van en la misma animacion del mono
    const same = animations.find(a => a.name === assembly.name);
    if (same) {
      const first = same.samplers.length;
      same.samplers.push(...assembly.samplers);
      same.channels.push(...assembly.channels.map(c => ({ ...c, sampler: c.sampler + first })));
    } else animations.push(assembly);
  }
  if (animations.length > 0) gltf.animations = animations;
  if (images.length > 0) gltf.images = images;
  if (textures.length > 0) gltf.textures = textures;
  if (extensionsUsed.size > 0) gltf.extensionsUsed = Array.from(extensionsUsed);

  const enc = new TextEncoder();
  const jsonRaw = enc.encode(JSON.stringify(gltf));
  const jsonPaddedLen = align4(jsonRaw.byteLength);
  const jsonChunk = new Uint8Array(jsonPaddedLen);
  jsonChunk.set(jsonRaw, 0);
  for (let i = jsonRaw.byteLength; i < jsonPaddedLen; i++) jsonChunk[i] = 0x20; // space padding per spec

  const totalLength = 12 + 8 + jsonPaddedLen + 8 + binOffset;
  const out = new Uint8Array(totalLength);
  const dv = new DataView(out.buffer);

  // Header
  dv.setUint32(0, 0x46546c67, true); // 'glTF'
  dv.setUint32(4, 2, true);          // version 2
  dv.setUint32(8, totalLength, true);

  // Chunk 0: JSON
  dv.setUint32(12, jsonPaddedLen, true);
  dv.setUint32(16, 0x4e4f534a, true); // 'JSON'
  out.set(jsonChunk, 20);

  // Chunk 1: BIN
  const binHeaderPos = 20 + jsonPaddedLen;
  dv.setUint32(binHeaderPos, binOffset, true);
  dv.setUint32(binHeaderPos + 4, 0x004e4942, true); // 'BIN\0'
  let writePos = binHeaderPos + 8;
  for (const chunk of binChunks) {
    out.set(chunk, writePos);
    writePos += chunk.byteLength;
  }

  return { bytes: out, exportedCount };
}
