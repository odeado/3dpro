import * as THREE from './three.module.js';

/**
 * Self-contained binary glTF 2.0 (.glb) exporter for 3DPro.
 * Preserves world transforms, normals, UVs, PBR metallic-roughness, emissive,
 * clearcoat, transmission/IOR, and embedded PNG textures (procedural or image).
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

  const convertMaterial = (mat) => {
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
      baseColorFactor: [c.r, c.g, c.b, opacity],
      metallicFactor: mat.metalness != null ? mat.metalness : 0,
      roughnessFactor: mat.roughness != null ? mat.roughness : 0.5
    };

    if (mat.map) {
      const tIdx = getTextureIndex(mat.map);
      if (tIdx >= 0) pbr.baseColorTexture = { index: tIdx };
    }

    const gltfMat = {
      name: mat.name || 'Material',
      pbrMetallicRoughness: pbr
    };

    if (mat.side === THREE.DoubleSide) {
      gltfMat.doubleSided = true;
    }
    if (mat.transparent && opacity < 0.999) {
      gltfMat.alphaMode = 'BLEND';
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

    const srcGeo = mesh.geometry;
    const posAttr = srcGeo.attributes.position;
    if (!posAttr || posAttr.count === 0) return;

    mesh.updateMatrixWorld(true);
    const mw = mesh.matrixWorld;
    normalMat.getNormalMatrix(mw);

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

    // UVs (flip V from Three.js bottom-left to glTF top-left)
    const uvAttr = srcGeo.attributes.uv;
    if (uvAttr && uvAttr.count === count) {
      const uvs = new Float32Array(count * 2);
      for (let i = 0; i < count; i++) {
        uvs[i * 2] = uvAttr.getX(i);
        uvs[i * 2 + 1] = 1 - uvAttr.getY(i);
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

    // Indices
    const prim = { attributes };
    if (srcGeo.index && srcGeo.index.count > 0) {
      const idxCount = srcGeo.index.count;
      const useU32 = count > 65535;
      const idxArr = useU32 ? new Uint32Array(idxCount) : new Uint16Array(idxCount);
      for (let i = 0; i < idxCount; i++) idxArr[i] = srcGeo.index.getX(i);
      const idxBv = appendBytes(new Uint8Array(idxArr.buffer, idxArr.byteOffset, idxArr.byteLength), 34963);
      const idxAcc = accessors.length;
      accessors.push({
        bufferView: idxBv,
        componentType: useU32 ? 5125 : 5123, // UNSIGNED_INT / UNSIGNED_SHORT
        count: idxCount,
        type: 'SCALAR'
      });
      prim.indices = idxAcc;
    }

    const frontMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    prim.material = convertMaterial(frontMat);

    const meshName = String(getLabel(entry) || `Mesh_${entry.id}`);
    const meshIdx = meshes.length;
    meshes.push({ name: meshName, primitives: [prim] });
    nodes.push({ name: meshName, mesh: meshIdx });
    exportedCount++;
  });

  if (exportedCount === 0) {
    return { bytes: new Uint8Array(0), exportedCount: 0 };
  }

  const gltf = {
    asset: { version: '2.0', generator: '3DPro GLBExporter' },
    scene: 0,
    scenes: [{ nodes: nodes.map((_, i) => i) }],
    nodes,
    meshes,
    materials,
    accessors,
    bufferViews,
    buffers: [{ byteLength: binOffset }]
  };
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
