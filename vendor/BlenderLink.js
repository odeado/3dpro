// Puente con el motor de Blender que corre en este mismo computador
// (MotorBlender.bat y blender/motor.py). Le manda la escena ya copiada por
// RealRender.js y recibe la imagen en luz lineal.
import * as THREE from './three.module.js';

const URL_BASE = 'http://127.0.0.1:3917';

async function ask(path, body, signal) {
  const answer = await fetch(URL_BASE + path, body ? { method: 'POST', body, headers: { 'content-type': 'application/octet-stream' }, signal } : { signal, cache: 'no-store' });
  if (!answer.ok) throw new Error((await answer.json().catch(() => ({}))).error || 'el motor de Blender no aceptó el pedido');
  return answer;
}

// null si no esta abierto
export async function blenderState(wait = 1500) {
  try {
    const s = await (await ask('/estado', null, AbortSignal.timeout(wait))).json();
    return s.motor === '3dpro' ? s : null;
  } catch { return null; }
}

// Abre el motor (funciona despues de haber usado MotorBlender.bat una vez)
export function openBlender() {
  // dentro de ExploradorR lo abre el mismo, sin permiso del navegador
  if (window.__TAURI_INTERNALS__ && window.api && window.api.openPath) { window.api.openPath('motor3dpro://abrir').catch(() => {}); return; }
  const frame = document.createElement('iframe');
  frame.style.display = 'none';
  frame.src = 'motor3dpro://abrir';
  document.body.appendChild(frame);
  setTimeout(() => frame.remove(), 4000);
}

async function pngOf(texture) {
  const image = texture.image, canvas = document.createElement('canvas');
  canvas.width = image.width || image.videoWidth;
  canvas.height = image.height || image.videoHeight;
  const pen = canvas.getContext('2d');
  if (image.data) {
    pen.putImageData(new ImageData(new Uint8ClampedArray(image.data.buffer, image.data.byteOffset, canvas.width * canvas.height * 4), canvas.width, canvas.height), 0, 0);
  } else {
    if (!texture.flipY) { pen.translate(0, canvas.height); pen.scale(1, -1); }
    pen.drawImage(image, 0, 0);
  }
  return new Uint8Array(await (await new Promise(done => canvas.toBlob(done, 'image/png'))).arrayBuffer());
}

async function pack(built, { fill }) {
  const blobs = [], images = [], imageOf = new Map(), materials = [], materialOf = new Map();
  let at = 0;
  const put = data => {
    const bytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength), ref = { o: at, n: data.length };
    blobs.push(bytes);
    at += bytes.byteLength;
    const rest = (16 - at % 16) % 16;
    if (rest) { blobs.push(new Uint8Array(rest)); at += rest; }
    return ref;
  };
  const imageIndex = async (texture, kind) => {
    if (!texture || !texture.image) return null;
    const key = `${texture.source.uuid} ${texture.flipY} ${/^(map|emissiveMap)$/.test(kind)}`;
    if (!imageOf.has(key)) { imageOf.set(key, images.length); images.push(put(await pngOf(texture))); }
    return imageOf.get(key);
  };
  const materialIndex = async m => {
    if (materialOf.has(m)) return materialOf.get(m);
    const out = { color: m.color.toArray(), vertexColors: !!m.vertexColors, roughness: m.roughness, metalness: m.metalness, opacity: m.opacity, transparent: !!m.transparent,
      alphaTest: m.alphaTest || 0, transmission: m.transmission || 0, ior: m.ior || 1.5, clearcoat: m.clearcoat || 0, clearcoatRoughness: m.clearcoatRoughness || 0,
      emissive: m.emissive.clone().multiplyScalar(m.emissiveIntensity).toArray(), normalScale: m.normalScale ? Math.abs(m.normalScale.x) : 1 };
    for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'alphaMap', 'emissiveMap']) out[k] = await imageIndex(m[k], k);
    materialOf.set(m, materials.push(out) - 1);
    return materialOf.get(m);
  };

  const meshes = [];
  for (const o of built.scene.children) {
    if (!o.isMesh) continue;
    if (o.matrixAutoUpdate) o.updateMatrix();
    const g = o.geometry, list = [o.material].flat(), first = list[0];
    const textured = list.some(m => m.map || m.normalMap || m.roughnessMap || m.metalnessMap || m.alphaMap || m.emissiveMap);
    const all = [{ start: 0, count: g.index.count, materialIndex: 0 }];
    const item = { matrix: o.matrix.toArray(), pos: put(g.attributes.position.array), nor: put(g.attributes.normal.array), tri: put(Uint32Array.from(g.index.array)), groups: [] };
    for (const s of Array.isArray(o.material) && g.groups.length ? g.groups : all) {
      const m = list[s.materialIndex || 0] || first;
      item.groups.push([s.start, Math.min(s.count, g.index.count - s.start), await materialIndex(m)]);
    }
    if (textured) {
      const uv = g.attributes.uv.array.slice(), map = list.map(m => m.map || m.normalMap || m.roughnessMap).find(Boolean), v = new THREE.Vector2();
      if (map) {
        map.updateMatrix();
        for (let i = 0; i < uv.length; i += 2) { v.set(uv[i], uv[i + 1]).applyMatrix3(map.matrix); uv[i] = v.x; uv[i + 1] = v.y; }
      }
      item.uv = put(uv);
    }
    if (list.some(m => m.vertexColors)) item.col = put(g.attributes.color.array);
    const lamp = o.userData.lamp;
    if (lamp) item.lamp = { color: lamp.color.toArray(), power: lamp.intensity, seen: first.emissiveIntensity };
    meshes.push(item);
  }

  const lights = [];
  for (const l of built.lights) {
    if (l.userData.box) continue; // va como pieza que alumbra
    const at3 = (l.userData.home || l.userData.dir || l.position).toArray();
    const way = l.isDirectionalLight ? l.userData.dir.clone().negate() : l.isSpotLight ? l.target.position.clone().sub(l.position).normalize() : null;
    lights.push({ type: l.isDirectionalLight ? 'sun' : l.isSpotLight ? 'spot' : 'point', color: l.color.toArray(), power: l.intensity, at: at3, dir: way && way.toArray(),
      soft: 8, decay: l.decay ?? 2, angle: l.angle || 0, penumbra: l.penumbra || 0 });
  }
  const sky = built.scene.environment, pixels = sky.image.data, back = built.scene.background;
  const floats = new Float32Array(pixels.length);
  for (let i = 0; i < pixels.length; i++) floats[i] = pixels instanceof Uint16Array ? THREE.DataUtils.fromHalfFloat(pixels[i]) : pixels[i];
  const info = { meshes, materials, images, lights, fill, reach: built.reach,
    sky: { w: sky.image.width, h: sky.image.height, data: put(floats), power: built.scene.environmentIntensity, see: built.scene.backgroundIntensity ?? 1, back: back && back.isColor ? back.toArray() : null } };
  const text = new TextEncoder().encode(JSON.stringify(info));
  const head = 4 + text.length, start = new Uint8Array(Math.ceil(head / 16) * 16);
  new DataView(start.buffer).setUint32(0, text.length, true);
  start.set(text, 4);
  return new Blob([start, ...blobs]);
}

// Corta el render en curso (el motor se reinicia solo en unos segundos)
let stoppedAt = -1e9;
export function stopBlender() {
  stoppedAt = performance.now();
  return ask('/parar', '{}', AbortSignal.timeout(3000)).catch(() => {});
}
export const blenderRestarting = () => performance.now() - stoppedAt < 15000;

// Deja una copia del render en Imagenes/3DPro: sale en la ventanita junto al reloj
export const saveRender = (blob, name) => ask(`/guardar?nombre=${encodeURIComponent(name)}`, blob).then(() => true, () => false);

export const sendScene = async (built, options) => { await ask('/escena', await pack(built, options)); };

// Devuelve una textura en luz lineal, como la del render del navegador
export async function blenderFrame(camera, w, h, samples, noise, signal) {
  camera.updateMatrixWorld();
  const body = JSON.stringify({ w, h, samples, noise, fov: camera.fov / (camera.zoom || 1), near: camera.near, far: camera.far, matrix: camera.matrixWorld.toArray() });
  const data = new Uint16Array(await (await ask('/cuadro', body, signal)).arrayBuffer());
  const texture = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.HalfFloatType);
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}
