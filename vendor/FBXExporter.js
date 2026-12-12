import * as THREE from './three.module.js';

const TEXT_ENCODER = new TextEncoder();

const FBX_HEADER_MAGIC = 'Kaydara FBX Binary  \x00';
const FBX_VERSION = 7400;
const FBX_FOOTER_MAGIC = new Uint8Array([
  0xf8, 0x5a, 0x8c, 0x6a, 0xde, 0xf5, 0xd9, 0x7e,
  0xec, 0xe9, 0x0c, 0xe3, 0x75, 0x8f, 0x29, 0x0b
]);
const FBX_FOOTER_ID = new Uint8Array([
  0xfa, 0xbc, 0xab, 0x09, 0xd0, 0xc8, 0xd4, 0x66,
  0xb1, 0x76, 0xfb, 0x83, 0x1c, 0xf7, 0x26, 0x7e
]);

/**
 * Low-level binary writer for Autodesk FBX 7.4 Binary format.
 */
class FBXBinaryWriter {
  constructor(initialCapacity = 65536) {
    this.buf = new Uint8Array(initialCapacity);
    this.view = new DataView(this.buf.buffer);
    this.pos = 0;
  }

  ensure(extraBytes) {
    const needed = this.pos + extraBytes;
    if (needed <= this.buf.length) return;
    let nextCap = this.buf.length * 2;
    while (nextCap < needed) nextCap *= 2;
    const next = new Uint8Array(nextCap);
    next.set(this.buf.subarray(0, this.pos));
    this.buf = next;
    this.view = new DataView(this.buf.buffer);
  }

  writeU8(v) {
    this.ensure(1);
    this.buf[this.pos++] = v & 0xff;
  }

  writeI16(v) {
    this.ensure(2);
    this.view.setInt16(this.pos, v, true);
    this.pos += 2;
  }

  writeU32(v) {
    this.ensure(4);
    this.view.setUint32(this.pos, v >>> 0, true);
    this.pos += 4;
  }

  writeI32(v) {
    this.ensure(4);
    this.view.setInt32(this.pos, v | 0, true);
    this.pos += 4;
  }

  writeF32(v) {
    this.ensure(4);
    this.view.setFloat32(this.pos, v, true);
    this.pos += 4;
  }

  writeF64(v) {
    this.ensure(8);
    this.view.setFloat64(this.pos, v, true);
    this.pos += 8;
  }

  writeI64(v) {
    this.ensure(8);
    this.view.setBigInt64(this.pos, BigInt(v), true);
    this.pos += 8;
  }

  writeBytes(bytes) {
    this.ensure(bytes.length);
    this.buf.set(bytes, this.pos);
    this.pos += bytes.length;
  }

  writeZeros(count) {
    this.ensure(count);
    this.buf.fill(0, this.pos, this.pos + count);
    this.pos += count;
  }

  writeHeader() {
    this.writeBytes(TEXT_ENCODER.encode(FBX_HEADER_MAGIC));
    this.writeU8(0x1a);
    this.writeU8(0x00);
    this.writeU32(FBX_VERSION);
  }

  writeProperty(prop) {
    const { type, value } = prop;
    this.writeU8(type.charCodeAt(0));
    switch (type) {
      case 'Y': this.writeI16(value); break;
      case 'C': this.writeU8(value ? 1 : 0); break;
      case 'I': this.writeI32(value); break;
      case 'F': this.writeF32(value); break;
      case 'D': this.writeF64(value); break;
      case 'L': this.writeI64(value); break;
      case 'S': {
        const bytes = typeof value === 'string' ? TEXT_ENCODER.encode(value) : value;
        this.writeU32(bytes.length);
        this.writeBytes(bytes);
        break;
      }
      case 'R': {
        const bytes = value instanceof Uint8Array ? value : new Uint8Array(value);
        this.writeU32(bytes.length);
        this.writeBytes(bytes);
        break;
      }
      case 'i': {
        const len = value.length;
        this.writeU32(len);
        this.writeU32(0); // uncompressed
        this.writeU32(len * 4);
        this.ensure(len * 4);
        for (let i = 0; i < len; i++) {
          this.view.setInt32(this.pos + i * 4, value[i] | 0, true);
        }
        this.pos += len * 4;
        break;
      }
      case 'd': {
        const len = value.length;
        this.writeU32(len);
        this.writeU32(0); // uncompressed
        this.writeU32(len * 8);
        this.ensure(len * 8);
        for (let i = 0; i < len; i++) {
          this.view.setFloat64(this.pos + i * 8, value[i], true);
        }
        this.pos += len * 8;
        break;
      }
      case 'f': {
        const len = value.length;
        this.writeU32(len);
        this.writeU32(0);
        this.writeU32(len * 4);
        this.ensure(len * 4);
        for (let i = 0; i < len; i++) {
          this.view.setFloat32(this.pos + i * 4, value[i], true);
        }
        this.pos += len * 4;
        break;
      }
      default:
        throw new Error('Unsupported FBX property type: ' + type);
    }
  }

  writeNode(name, props = [], children = [], forceBlock = false) {
    const headerPos = this.pos;
    this.writeU32(0); // placeholder for endOffset
    this.writeU32(props.length);
    this.writeU32(0); // placeholder for propertyListLen

    const nameBytes = TEXT_ENCODER.encode(name);
    this.writeU8(nameBytes.length);
    this.writeBytes(nameBytes);

    const propsStart = this.pos;
    for (let i = 0; i < props.length; i++) {
      this.writeProperty(props[i]);
    }
    const propsLen = this.pos - propsStart;
    this.view.setUint32(headerPos + 8, propsLen, true);

    if (children.length > 0 || forceBlock) {
      for (let i = 0; i < children.length; i++) {
        const c = children[i];
        this.writeNode(c.name, c.props, c.children, c.forceBlock);
      }
      this.writeZeros(13); // null sentinel closing child block
    }

    const endOffset = this.pos;
    this.view.setUint32(headerPos, endOffset, true);
  }

  finish() {
    // Root null sentinel
    this.writeZeros(13);
    // Standard FBX 7.4 footer
    this.writeBytes(FBX_FOOTER_ID);
    const pad = ((this.pos + 15) & ~15) - this.pos;
    if (pad > 0) this.writeZeros(pad);
    this.writeU32(0);
    this.writeU32(FBX_VERSION);
    this.writeZeros(120);
    this.writeBytes(FBX_FOOTER_MAGIC);
    return this.buf.slice(0, this.pos);
  }
}

// Node & Property builder helpers
const n = (name, props = [], children = [], forceBlock = false) => ({ name, props, children, forceBlock });
const pY = (value) => ({ type: 'Y', value });
const pC = (value) => ({ type: 'C', value });
const pI = (value) => ({ type: 'I', value });
const pD = (value) => ({ type: 'D', value });
const pL = (value) => ({ type: 'L', value });
const pS = (value) => ({ type: 'S', value });
const pR = (value) => ({ type: 'R', value });
const pArrI = (value) => ({ type: 'i', value });
const pArrD = (value) => ({ type: 'd', value });

function fbxObjName(displayName, fbxClass) {
  return `${displayName}\x00\x01${fbxClass}`;
}

function prop70(name, type1, type2, flags, ...values) {
  return n('P', [pS(name), pS(type1), pS(type2), pS(flags), ...values]);
}

function buildHeaderExtension() {
  const now = new Date();
  const ts = [
    n('Version', [pI(1000)]),
    n('Year', [pI(now.getFullYear())]),
    n('Month', [pI(now.getMonth() + 1)]),
    n('Day', [pI(now.getDate())]),
    n('Hour', [pI(now.getHours())]),
    n('Minute', [pI(now.getMinutes())]),
    n('Second', [pI(now.getSeconds())]),
    n('Millisecond', [pI(now.getMilliseconds())])
  ];
  return n('FBXHeaderExtension', [], [
    n('FBXHeaderVersion', [pI(1003)]),
    n('FBXVersion', [pI(FBX_VERSION)]),
    n('EncryptionType', [pI(0)]),
    n('CreationTimeStamp', [], ts),
    n('Creator', [pS('3DPro Editor FBX Exporter')])
  ]);
}

function buildGlobalSettings() {
  // 3DPro uses 1 scene unit = 1 millimeter; FBX base unit is 1 cm -> UnitScaleFactor = 0.1
  return n('GlobalSettings', [], [
    n('Version', [pI(1000)]),
    n('Properties70', [], [
      prop70('UpAxis', 'int', 'Integer', '', pI(1)),
      prop70('UpAxisSign', 'int', 'Integer', '', pI(1)),
      prop70('FrontAxis', 'int', 'Integer', '', pI(2)),
      prop70('FrontAxisSign', 'int', 'Integer', '', pI(1)),
      prop70('CoordAxis', 'int', 'Integer', '', pI(0)),
      prop70('CoordAxisSign', 'int', 'Integer', '', pI(1)),
      prop70('OriginalUpAxis', 'int', 'Integer', '', pI(1)),
      prop70('OriginalUpAxisSign', 'int', 'Integer', '', pI(1)),
      prop70('UnitScaleFactor', 'double', 'Number', '', pD(0.1)),
      prop70('OriginalUnitScaleFactor', 'double', 'Number', '', pD(0.1)),
      prop70('AmbientColor', 'ColorRGB', 'Color', '', pD(0), pD(0), pD(0)),
      prop70('DefaultCamera', 'KString', '', '', pS('Producer Perspective')),
      prop70('TimeMode', 'enum', '', '', pI(11)),
      prop70('TimeSpanStart', 'KTime', 'Time', '', pL(0)),
      prop70('TimeSpanStop', 'KTime', 'Time', '', pL(46186158000))
    ])
  ]);
}

function buildDocuments(docId) {
  return n('Documents', [], [
    n('Count', [pI(1)]),
    n('Document', [pL(docId), pS('Scene'), pS('Scene')], [
      n('Properties70', [], [
        prop70('SourceObject', 'object', '', ''),
        prop70('ActiveAnimStackName', 'KString', '', '', pS(''))
      ]),
      n('RootNode', [pL(0)])
    ])
  ]);
}

function buildDefinitions(counts) {
  const types = [];
  let total = 0;
  const addType = (name, count, propTemplate) => {
    if (count <= 0) return;
    total += count;
    const children = [n('Count', [pI(count)])];
    if (propTemplate) children.push(propTemplate);
    types.push(n('ObjectType', [pS(name)], children));
  };
  addType('GlobalSettings', 1, null);
  addType('Model', counts.Model, null);
  addType('Geometry', counts.Geometry, null);
  addType('Material', counts.Material, null);
  addType('NodeAttribute', counts.NodeAttribute, null);
  addType('Texture', counts.Texture, null);
  addType('Video', counts.Video, null);

  return n('Definitions', [], [
    n('Version', [pI(100)]),
    n('Count', [pI(total)]),
    ...types
  ]);
}

function decodeDataUrlBytes(dataUrl) {
  if (!dataUrl || typeof dataUrl !== 'string') return null;
  const comma = dataUrl.indexOf(',');
  if (comma === -1) return null;
  try {
    const bin = atob(dataUrl.slice(comma + 1));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  } catch (_) {
    return null;
  }
}

function buildGeometryNode(geomId, displayName, threeGeom, materialCount) {
  const posAttr = threeGeom.attributes.position;
  if (!posAttr || posAttr.count === 0) return null;

  const vertCount = posAttr.count;
  const vertices = new Float64Array(vertCount * 3);
  for (let i = 0; i < vertCount; i++) {
    vertices[i * 3] = posAttr.getX(i);
    vertices[i * 3 + 1] = posAttr.getY(i);
    vertices[i * 3 + 2] = posAttr.getZ(i);
  }

  const indexAttr = threeGeom.index;
  const triVertCount = indexAttr ? indexAttr.count : vertCount;
  const triCount = Math.floor(triVertCount / 3);
  if (triCount === 0) return null;

  const getIdx = indexAttr ? (k) => indexAttr.getX(k) : (k) => k;
  const polyIndices = new Int32Array(triCount * 3);
  for (let t = 0; t < triCount; t++) {
    const base = t * 3;
    polyIndices[base] = getIdx(base);
    polyIndices[base + 1] = getIdx(base + 1);
    polyIndices[base + 2] = -(getIdx(base + 2) + 1); // FBX negative end-of-polygon marker
  }

  // Ensure normals exist
  let normAttr = threeGeom.attributes.normal;
  let tempGeom = null;
  if (!normAttr) {
    tempGeom = threeGeom.clone();
    tempGeom.computeVertexNormals();
    normAttr = tempGeom.attributes.normal;
  }
  const normals = new Float64Array(triCount * 3 * 3);
  for (let i = 0; i < triCount * 3; i++) {
    const vi = getIdx(i);
    normals[i * 3] = normAttr.getX(vi);
    normals[i * 3 + 1] = normAttr.getY(vi);
    normals[i * 3 + 2] = normAttr.getZ(vi);
  }
  if (tempGeom) tempGeom.dispose();

  const layerElements = [
    n('LayerElementNormal', [pI(0)], [
      n('Version', [pI(101)]),
      n('Name', [pS('')]),
      n('MappingInformationType', [pS('ByPolygonVertex')]),
      n('ReferenceInformationType', [pS('Direct')]),
      n('Normals', [pArrD(normals)])
    ])
  ];
  const layerRefs = [
    n('LayerElement', [], [
      n('Type', [pS('LayerElementNormal')]),
      n('TypedIndex', [pI(0)])
    ])
  ];

  // UV layer if present
  const uvAttr = threeGeom.attributes.uv;
  if (uvAttr && uvAttr.count > 0) {
    const uvs = new Float64Array(uvAttr.count * 2);
    for (let i = 0; i < uvAttr.count; i++) {
      uvs[i * 2] = uvAttr.getX(i);
      uvs[i * 2 + 1] = uvAttr.getY(i);
    }
    const uvIndices = new Int32Array(triCount * 3);
    for (let i = 0; i < triCount * 3; i++) {
      uvIndices[i] = getIdx(i);
    }
    layerElements.push(
      n('LayerElementUV', [pI(0)], [
        n('Version', [pI(101)]),
        n('Name', [pS('UVMap')]),
        n('MappingInformationType', [pS('ByPolygonVertex')]),
        n('ReferenceInformationType', [pS('IndexToDirect')]),
        n('UV', [pArrD(uvs)]),
        n('UVIndex', [pArrI(uvIndices)])
      ])
    );
    layerRefs.push(
      n('LayerElement', [], [
        n('Type', [pS('LayerElementUV')]),
        n('TypedIndex', [pI(0)])
      ])
    );
  }

  // Material assignment layer
  if (materialCount > 1 && threeGeom.groups && threeGeom.groups.length > 0) {
    const matIndices = new Int32Array(triCount);
    for (let g = 0; g < threeGeom.groups.length; g++) {
      const grp = threeGeom.groups[g];
      const startTri = Math.floor(grp.start / 3);
      const endTri = Math.min(triCount, Math.floor((grp.start + grp.count) / 3));
      const mIdx = Math.min(materialCount - 1, Math.max(0, grp.materialIndex || 0));
      for (let t = startTri; t < endTri; t++) matIndices[t] = mIdx;
    }
    layerElements.push(
      n('LayerElementMaterial', [pI(0)], [
        n('Version', [pI(101)]),
        n('Name', [pS('')]),
        n('MappingInformationType', [pS('ByPolygon')]),
        n('ReferenceInformationType', [pS('IndexToDirect')]),
        n('Materials', [pArrI(matIndices)])
      ])
    );
    layerRefs.push(
      n('LayerElement', [], [
        n('Type', [pS('LayerElementMaterial')]),
        n('TypedIndex', [pI(0)])
      ])
    );
  } else if (materialCount >= 1) {
    layerElements.push(
      n('LayerElementMaterial', [pI(0)], [
        n('Version', [pI(101)]),
        n('Name', [pS('')]),
        n('MappingInformationType', [pS('AllSame')]),
        n('ReferenceInformationType', [pS('IndexToDirect')]),
        n('Materials', [pArrI(new Int32Array([0]))])
      ])
    );
    layerRefs.push(
      n('LayerElement', [], [
        n('Type', [pS('LayerElementMaterial')]),
        n('TypedIndex', [pI(0)])
      ])
    );
  }

  return n('Geometry', [pL(geomId), pS(fbxObjName(displayName, 'Geometry')), pS('Mesh')], [
    n('Vertices', [pArrD(vertices)]),
    n('PolygonVertexIndex', [pArrI(polyIndices)]),
    n('GeometryVersion', [pI(124)]),
    ...layerElements,
    n('Layer', [pI(0)], [
      n('Version', [pI(100)]),
      ...layerRefs
    ])
  ]);
}

function buildModelNode(modelId, displayName, modelSubType, meshObj) {
  const pos = meshObj.position;
  const euler = new THREE.Euler().setFromQuaternion(meshObj.quaternion, 'XYZ');
  const degX = THREE.MathUtils.radToDeg(euler.x);
  const degY = THREE.MathUtils.radToDeg(euler.y);
  const degZ = THREE.MathUtils.radToDeg(euler.z);
  const scl = meshObj.scale;

  const props70 = [
    prop70('RotationOrder', 'enum', '', '', pI(0)), // eEulerXYZ
    prop70('Lcl Translation', 'Lcl Translation', '', 'A', pD(pos.x), pD(pos.y), pD(pos.z)),
    prop70('Lcl Rotation', 'Lcl Rotation', '', 'A', pD(degX), pD(degY), pD(degZ)),
    prop70('Lcl Scaling', 'Lcl Scaling', '', 'A', pD(scl.x), pD(scl.y), pD(scl.z)),
    prop70('InheritType', 'enum', '', '', pI(1))
  ];

  return n('Model', [pL(modelId), pS(fbxObjName(displayName, 'Model')), pS(modelSubType)], [
    n('Version', [pI(232)]),
    n('Properties70', [], props70),
    n('Shading', [pC(1)]),
    n('Culling', [pS('CullingOff')])
  ]);
}

function buildMaterialNode(matId, displayName, threeMat) {
  const col = threeMat && threeMat.color ? threeMat.color : new THREE.Color(0xcccccc);
  const rough = threeMat && threeMat.roughness != null ? threeMat.roughness : 0.5;
  const metal = threeMat && threeMat.metalness != null ? threeMat.metalness : 0.05;
  const opacity = threeMat && threeMat.opacity != null ? threeMat.opacity : 1.0;
  // Map PBR roughness (0..1) to Phong ShininessExponent (2..100) for Blender/FBX readers
  const shininess = Math.max(2, Math.round((1 - rough) * 98 + 2));

  return n('Material', [pL(matId), pS(fbxObjName(displayName, 'Material')), pS('')], [
    n('Version', [pI(102)]),
    n('ShadingModel', [pS('phong')]),
    n('MultiLayer', [pI(0)]),
    n('Properties70', [], [
      prop70('DiffuseColor', 'Color', '', 'A', pD(col.r), pD(col.g), pD(col.b)),
      prop70('DiffuseFactor', 'Number', '', 'A', pD(1.0)),
      prop70('SpecularColor', 'Color', '', 'A', pD(0.2 + metal * 0.8), pD(0.2 + metal * 0.8), pD(0.2 + metal * 0.8)),
      prop70('SpecularFactor', 'Number', '', 'A', pD(0.25 + (1 - rough) * 0.6)),
      prop70('ShininessExponent', 'Number', '', 'A', pD(shininess)),
      prop70('Opacity', 'Number', '', 'A', pD(opacity)),
      prop70('TransparencyFactor', 'Number', '', 'A', pD(1.0 - opacity))
    ])
  ]);
}

function buildLightAttributeNode(attrId, displayName, entry) {
  const threeLight = entry.mesh && entry.mesh.userData ? entry.mesh.userData.light : null;
  const col = threeLight && threeLight.color ? threeLight.color : new THREE.Color(0xffe9b3);
  const isSpot = entry.kind === 'light-spot';
  const intensity = entry.lightIntensity != null ? entry.lightIntensity : 60;
  const angle = entry.lightAngle != null ? entry.lightAngle : 35;

  return n('NodeAttribute', [pL(attrId), pS(fbxObjName(displayName, 'NodeAttribute')), pS('Light')], [
    n('TypeFlags', [pS('Light')]),
    n('Properties70', [], [
      prop70('LightType', 'enum', '', '', pI(isSpot ? 2 : 0)),
      prop70('Color', 'Color', '', 'A', pD(col.r), pD(col.g), pD(col.b)),
      prop70('Intensity', 'Number', '', 'A', pD(intensity * 10)),
      prop70('OuterAngle', 'Number', '', 'A', pD(angle * 2)),
      prop70('InnerAngle', 'Number', '', 'A', pD(angle))
    ])
  ]);
}

/**
 * Exports the visible 3DPro scene hierarchy to a Binary FBX 7.4 Uint8Array.
 * Preserves Null/Group hierarchy, mesh geometry (indexed & non-indexed),
 * normals, UVs, multi-materials, embedded PNG textures, and lights.
 *
 * @param {Map<number, object>} sceneObjects
 * @param {object} [options]
 * @param {function(object): string} [options.getLabel]
 * @param {function(string): boolean} [options.isLightKind]
 * @returns {{ bytes: Uint8Array, exportedCount: number }}
 */
export function exportSceneToFBXBinary(sceneObjects, options = {}) {
  const getLabel = options.getLabel || ((e) => e.name || `${e.kind}_${e.id}`);
  const isLightKind = options.isLightKind || ((k) => k === 'light-point' || k === 'light-spot');

  let nextId = 1000001;
  const allocId = () => nextId++;
  const docId = allocId();

  // Visibility check respecting ancestor visibility
  const isEntryVisible = (entry) => {
    let cur = entry;
    let guard = 0;
    while (cur && guard++ < 50) {
      if (!cur.visible) return false;
      cur = cur.parentId != null ? sceneObjects.get(cur.parentId) : null;
    }
    return true;
  };

  const objectNodes = [];
  const connections = [];
  const counts = { Model: 0, Geometry: 0, Material: 0, NodeAttribute: 0, Texture: 0, Video: 0 };
  const modelIdByEntryId = new Map();
  const entriesToExport = [];

  sceneObjects.forEach((entry) => {
    if (!entry || !entry.mesh || !isEntryVisible(entry)) return;
    if (entry.kind === 'null' || isLightKind(entry.kind) || entry.mesh.geometry) {
      entriesToExport.push(entry);
    }
  });

  // First pass: create Model + Geometry/Light/Material/Texture nodes
  entriesToExport.forEach((entry) => {
    const rawName = String(getLabel(entry)).replace(/[\x00-\x1f]/g, '').trim() || `Object_${entry.id}`;
    const modelId = allocId();
    modelIdByEntryId.set(entry.id, modelId);

    if (entry.kind === 'null') {
      objectNodes.push(buildModelNode(modelId, rawName, 'Null', entry.mesh));
      counts.Model++;
      return;
    }

    if (isLightKind(entry.kind)) {
      const attrId = allocId();
      objectNodes.push(buildModelNode(modelId, rawName, 'Light', entry.mesh));
      objectNodes.push(buildLightAttributeNode(attrId, rawName, entry));
      counts.Model++;
      counts.NodeAttribute++;
      connections.push(n('C', [pS('OO'), pL(attrId), pL(modelId)]));
      return;
    }

    const mats = entry.mesh.material
      ? (Array.isArray(entry.mesh.material) ? entry.mesh.material : [entry.mesh.material])
      : [null];

    const geomId = allocId();
    const geomNode = buildGeometryNode(geomId, rawName, entry.mesh.geometry, mats.length);
    if (!geomNode) {
      modelIdByEntryId.delete(entry.id);
      return;
    }

    objectNodes.push(buildModelNode(modelId, rawName, 'Mesh', entry.mesh));
    objectNodes.push(geomNode);
    counts.Model++;
    counts.Geometry++;
    connections.push(n('C', [pS('OO'), pL(geomId), pL(modelId)]));

    mats.forEach((mat, mIdx) => {
      const matId = allocId();
      const matName = mats.length > 1 ? `${rawName}_Mat_${mIdx}` : `${rawName}_Mat`;
      objectNodes.push(buildMaterialNode(matId, matName, mat));
      counts.Material++;
      connections.push(n('C', [pS('OO'), pL(matId), pL(modelId)]));

      // Attach embedded PNG texture on primary material if present
      if (mIdx === 0 && entry.textureDataUrl) {
        const pngBytes = decodeDataUrlBytes(entry.textureDataUrl);
        if (pngBytes && pngBytes.length > 0) {
          const texId = allocId();
          const vidId = allocId();
          const texFileName = `${rawName.replace(/[^a-zA-Z0-9_-]/g, '_')}_tex.png`;
          objectNodes.push(
            n('Texture', [pL(texId), pS(fbxObjName(texFileName, 'Texture')), pS('')], [
              n('Type', [pS('TextureVideoClip')]),
              n('Version', [pI(202)]),
              n('TextureName', [pS(fbxObjName(texFileName, 'Texture'))]),
              n('Properties70', [], [
                prop70('UseMaterial', 'bool', '', '', pI(1)),
                prop70('UVSet', 'KString', '', '', pS('UVMap'))
              ]),
              n('Media', [pS(fbxObjName(texFileName, 'Video'))]),
              n('FileName', [pS(texFileName)]),
              n('RelativeFilename', [pS(texFileName)]),
              n('ModelUVTranslation', [pD(0), pD(0)]),
              n('ModelUVScaling', [pD(1), pD(1)]),
              n('Texture_Alpha_Source', [pS('None')])
            ])
          );
          objectNodes.push(
            n('Video', [pL(vidId), pS(fbxObjName(texFileName, 'Video')), pS('Clip')], [
              n('Type', [pS('Clip')]),
              n('Properties70', [], [
                prop70('Path', 'KString', 'XRefUrl', '', pS(texFileName))
              ]),
              n('UseMipMap', [pI(0)]),
              n('Filename', [pS(texFileName)]),
              n('RelativeFilename', [pS(texFileName)]),
              n('Content', [pR(pngBytes)])
            ])
          );
          counts.Texture++;
          counts.Video++;
          connections.push(n('C', [pS('OO'), pL(vidId), pL(texId)]));
          connections.push(n('C', [pS('OP'), pL(texId), pL(matId), pS('DiffuseColor')]));
        }
      }
    });
  });

  // Second pass: parent-child hierarchy connections
  entriesToExport.forEach((entry) => {
    const modelId = modelIdByEntryId.get(entry.id);
    if (!modelId) return;
    const parentModelId = entry.parentId != null && modelIdByEntryId.has(entry.parentId)
      ? modelIdByEntryId.get(entry.parentId)
      : 0;
    connections.push(n('C', [pS('OO'), pL(modelId), pL(parentModelId)]));
  });

  const writer = new FBXBinaryWriter();
  writer.writeHeader();

  const rootNodes = [
    buildHeaderExtension(),
    buildGlobalSettings(),
    buildDocuments(docId),
    n('References', [], [], true),
    buildDefinitions(counts),
    n('Objects', [], objectNodes, true),
    n('Connections', [], connections, true),
    n('Takes', [], [n('Current', [pS('')])])
  ];

  for (let i = 0; i < rootNodes.length; i++) {
    const rn = rootNodes[i];
    writer.writeNode(rn.name, rn.props, rn.children, rn.forceBlock);
  }

  return {
    bytes: writer.finish(),
    exportedCount: modelIdByEntryId.size
  };
}
