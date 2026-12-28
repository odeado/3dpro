import * as THREE from './three.module.js';
import { applyLayer, removeLayer, layerPlan } from './Layers.js';

/**
 * Material presets ported from Explorador/renderer/scene3d.js (MATS).
 */
export const MATERIAL_PRESETS = {
  custom:  { label: 'Personalizado' },
  gold:    { label: 'Oro',               color: '#ffc35a', metalness: 1.0, roughness: 0.18, clearcoat: 0,   transmission: 0,   glow: 0,   wireframe: false },
  chrome:  { label: 'Cromo',             color: '#ffffff', metalness: 1.0, roughness: 0.03, clearcoat: 0,   transmission: 0,   glow: 0,   wireframe: false },
  silver:  { label: 'Plata',             color: '#e8e8ee', metalness: 1.0, roughness: 0.12, clearcoat: 0,   transmission: 0,   glow: 0,   wireframe: false },
  copper:  { label: 'Cobre',             color: '#d98a5f', metalness: 1.0, roughness: 0.20, clearcoat: 0,   transmission: 0,   glow: 0,   wireframe: false },
  fierro:  { label: 'Fierro',            color: '#777b81', metalness: 1.0, roughness: 0.48, clearcoat: 0,   transmission: 0,   glow: 0,   wireframe: false },
  metal:   { label: 'Metal difuso',      color: '#bfc3c9', metalness: 1.0, roughness: 0.45, clearcoat: 0,   transmission: 0,   glow: 0,   wireframe: false },
  glass:   { label: 'Vidrio / Cristal',  color: '#ffffff', metalness: 0.0, roughness: 0.03, clearcoat: 0.2, transmission: 1.0, ior: 1.5, glow: 0, wireframe: false },
  plastic: { label: 'Plástico brillante', color: '#f2f2f2', metalness: 0.0, roughness: 0.35, clearcoat: 1.0, transmission: 0,   glow: 0,   wireframe: false },
  matte:   { label: 'Plástico mate',     color: '#cfcfcf', metalness: 0.0, roughness: 0.70, clearcoat: 0,   transmission: 0,   glow: 0,   wireframe: false },
  carpaint:{ label: 'Pintura automotriz', color: '#c4151c', metalness: 0.1, roughness: 0.22, clearcoat: 1.0, transmission: 0,   glow: 0,   wireframe: false },
  obsidian:{ label: 'Negro brillante',   color: '#111114', metalness: 0.0, roughness: 0.10, clearcoat: 1.0, transmission: 0,   glow: 0,   wireframe: false },
  neon_w:  { label: 'Luz / Neón blanco', color: '#ffffff', metalness: 0.0, roughness: 0.40, clearcoat: 0,   transmission: 0,   glow: 0.7, glowColor: '#ffffff', wireframe: false },
  neon_g:  { label: 'Luz / Neón verde',  color: '#3aff6a', metalness: 0.0, roughness: 0.40, clearcoat: 0,   transmission: 0,   glow: 0.65, glowColor: '#3aff6a', wireframe: false }
};

/**
 * 18 seamless 512px procedural textures ported from Explorador/renderer/scene3d.js (LIBTEX).
 */
export const PROCEDURAL_TEXTURES = [
  ['', 'Ninguna (sólido)'],
  ['piedra', 'Piedra tallada'],
  ['piedraRugosa', 'Piedra rugosa'],
  ['ladrillo', 'Ladrillo'],
  ['concreto', 'Concreto'],
  ['marmol', 'Mármol'],
  ['madera', 'Madera'],
  ['arena', 'Arena'],
  ['tierra', 'Tierra'],
  ['pasto', 'Pasto'],
  ['metal', 'Metal cepillado'],
  ['tela', 'Tela'],
  ['p_olas', 'Pintado: olas'],
  ['p_espirales', 'Pintado: espirales'],
  ['p_zigzag', 'Pintado: zigzag'],
  ['p_maya', 'Pintado: maya'],
  ['p_rayas', 'Pintado: rayas'],
  ['p_puntos', 'Pintado: lunares'],
  ['p_remolinos', 'Pintado: remolinos']
];

const libCanvasCache = new Map();
const grayTexCache = new Map();
const paintedTexCache = new Map();

function makePaintedCanvas(kind, baseHex, inkHex) {
  const N = 512;
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d');
  if (baseHex !== 'none') {
    g.fillStyle = baseHex || '#e0762f';
    g.fillRect(0, 0, N, N);
  }
  const INK = inkHex || '#281810';
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const tile = (fn) => {
    for (let ox = -N; ox <= N; ox += N) {
      for (let oy = -N; oy <= N; oy += N) {
        g.save();
        g.translate(ox, oy);
        fn();
        g.restore();
      }
    }
  };
  if (kind === 'p_olas') {
    g.strokeStyle = INK;
    g.lineWidth = 16;
    tile(() => {
      for (let k = 0; k < 8; k++) {
        const y0 = k * N / 8 + N / 16;
        g.beginPath();
        for (let x = 0; x <= N; x += 4) {
          const y = y0 + Math.sin(x / N * Math.PI * 4) * 18;
          if (x) g.lineTo(x, y); else g.moveTo(x, y);
        }
        g.stroke();
      }
    });
  } else if (kind === 'p_espirales') {
    g.strokeStyle = INK;
    g.lineWidth = 11;
    tile(() => {
      const n = 3, cell = N / n;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        const cx = (i + 0.5) * cell, cy = (j + 0.5) * cell;
        g.beginPath();
        for (let t = 0; t <= 3.4 * Math.PI * 2; t += 0.08) {
          const r = 4 + t * 4.3;
          const x = cx + Math.cos(t + i) * r, y = cy + Math.sin(t + i) * r;
          if (t) g.lineTo(x, y); else g.moveTo(x, y);
        }
        g.stroke();
      }
    });
  } else if (kind === 'p_zigzag') {
    g.strokeStyle = INK;
    g.lineWidth = 14;
    tile(() => {
      for (let k = 0; k < 6; k++) {
        const y0 = k * N / 6 + 18;
        g.beginPath();
        for (let x = 0; x <= N; x += N / 16) {
          const y = y0 + ((x / (N / 16)) % 2 ? 34 : 0);
          if (x) g.lineTo(x, y); else g.moveTo(x, y);
        }
        g.stroke();
      }
    });
  } else if (kind === 'p_maya') {
    g.strokeStyle = INK;
    g.lineWidth = 13;
    g.lineJoin = 'miter';
    g.lineCap = 'butt';
    tile(() => {
      const n = 4, cell = N / n;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        const x = i * cell + 14, y = j * cell + 14, s = cell - 28;
        g.beginPath();
        g.moveTo(x, y + s);
        g.lineTo(x, y);
        g.lineTo(x + s, y);
        g.lineTo(x + s, y + s * 0.7);
        g.lineTo(x + s * 0.3, y + s * 0.7);
        g.lineTo(x + s * 0.3, y + s * 0.35);
        g.lineTo(x + s * 0.65, y + s * 0.35);
        g.stroke();
      }
    });
  } else if (kind === 'p_rayas') {
    g.fillStyle = INK;
    tile(() => {
      for (let k = -N; k < N * 2; k += 64) {
        g.beginPath();
        g.moveTo(k, 0);
        g.lineTo(k + 32, 0);
        g.lineTo(k + 32 + N, N);
        g.lineTo(k + N, N);
        g.closePath();
        g.fill();
      }
    });
  } else if (kind === 'p_puntos') {
    g.fillStyle = INK;
    tile(() => {
      const n = 8, cell = N / n;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        g.beginPath();
        g.arc((i + (j % 2 ? 1 : 0.5)) * cell, (j + 0.5) * cell, 11, 0, Math.PI * 2);
        g.fill();
      }
    });
  } else {
    g.strokeStyle = INK;
    g.lineWidth = 12;
    tile(() => {
      const n = 2, cell = N / n;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        const cx = (i + 0.5) * cell, cy = (j + 0.5) * cell;
        for (let r = 24; r < cell * 0.46; r += 26) {
          g.beginPath();
          g.arc(cx, cy, r, 0.2 * (r / 20), Math.PI * 1.6 + 0.2 * (r / 20));
          g.stroke();
        }
      }
    });
  }
  return c;
}

function makeLibCanvas(kind) {
  if (libCanvasCache.has(kind)) return libCanvasCache.get(kind);
  const N = 512;
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const cx = c.getContext('2d');
  const img = cx.createImageData(N, N);
  const d = img.data;
  const hash = (i, j, s2) => {
    let h = (i * 374761393 + j * 668265263 + s2 * 1442695041) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h = h ^ (h >>> 16);
    return (h >>> 0) / 4294967295;
  };
  const sm = (t) => t * t * (3 - 2 * t);
  const vn = (u, v, p, s2) => {
    const x = u * p, y = v * p, i = Math.floor(x), j = Math.floor(y);
    const fx = sm(x - i), fy = sm(y - j);
    const g = (a, b) => hash(((a % p) + p) % p, ((b % p) + p) % p, s2);
    return (g(i, j) * (1 - fx) + g(i + 1, j) * fx) * (1 - fy) + (g(i, j + 1) * (1 - fx) + g(i + 1, j + 1) * fx) * fy;
  };
  const fbm = (u, v, p, o, s2) => {
    let a = 0, amp = 0.5, tot = 0;
    for (let k = 0; k < o; k++) { a += vn(u, v, p << k, s2 + k) * amp; tot += amp; amp *= 0.5; }
    return a / tot;
  };
  const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const blocks = (u, v, cols, rows, base1, base2, mortar, rough) => {
    const row = Math.floor(v * rows), off = (row % 2) ? 0.5 / cols : 0;
    const uu = ((u + off) % 1 + 1) % 1, col = Math.floor(uu * cols);
    const lu = uu * cols - col, lv = v * rows - row;
    const id = hash(col, row, 7), n = fbm(u, v, 16, 5, 3), n2 = fbm(u, v, 64, 3, 9);
    let col3 = mixc(base1, base2, id * 0.6 + n * 0.5);
    const sh = 0.78 + n2 * 0.4 + (rough ? (n - 0.5) * 0.5 : 0);
    col3 = col3.map(q => q * sh);
    const m = Math.max(0, 1 - Math.min(lu * cols, (1 - lu) * cols, lv * rows, (1 - lv) * rows) / 0.06);
    return mixc(col3, mortar.map(q => q * (0.7 + n2 * 0.5)), Math.min(1, m * 0.95)).map(q => Math.max(0, Math.min(255, q)));
  };

  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const u = x / N, v = y / N;
      let col;
      if (kind === 'piedra') col = blocks(u, v, 4, 8, [190, 150, 105], [150, 110, 70], [60, 45, 32], true);
      else if (kind === 'ladrillo') col = blocks(u, v, 6, 16, [170, 70, 50], [120, 45, 35], [150, 140, 125], false);
      else if (kind === 'piedraRugosa') { const n = fbm(u, v, 8, 6, 2), sp = hash(x, y, 5); col = mixc([95, 85, 72], [200, 185, 160], n).map(q => q * (0.82 + sp * 0.3)); }
      else if (kind === 'concreto') { const n = fbm(u, v, 8, 6, 4), sp = hash(x, y, 6); col = [150, 150, 148].map(q => q * (0.7 + n * 0.6) * (0.9 + sp * 0.2)); }
      else if (kind === 'marmol') { const w = fbm(u, v, 4, 5, 11), vein = Math.abs(Math.sin((u * 3 + w * 5) * Math.PI)); const t = Math.pow(1 - vein, 6); col = mixc([238, 236, 232], [90, 92, 100], t * 0.8 + fbm(u, v, 16, 3, 5) * 0.12); }
      else if (kind === 'madera') { const w = fbm(u, v * 0.15 + 0.5, 4, 4, 13); const ring = Math.sin((u * 14 + w * 9) * Math.PI * 2) * 0.5 + 0.5; col = mixc([120, 78, 40], [190, 135, 80], ring * 0.8 + fbm(u * 6, v * 0.4, 12, 3, 8) * 0.3); }
      else if (kind === 'arena') { const n = fbm(u, v, 12, 4, 1), sp = hash(x, y, 3); col = [222, 196, 150].map(q => q * (0.82 + n * 0.3) * (0.92 + sp * 0.16)); }
      else if (kind === 'tierra') { const n = fbm(u, v, 10, 6, 21), sp = hash(x, y, 4); col = mixc([70, 48, 30], [140, 102, 66], n).map(q => q * (0.85 + sp * 0.25)); }
      else if (kind === 'pasto') { const n = fbm(u * 2, v * 0.5, 24, 4, 31), sp = hash(x, y, 8); col = mixc([30, 80, 28], [120, 170, 55], n).map(q => q * (0.8 + sp * 0.35)); }
      else if (kind === 'metal') { const n = fbm(u * 0.1 + 0.3, v, 32, 3, 17), sp = hash(0, y, 12); col = [172, 176, 184].map(q => q * (0.82 + n * 0.25 + sp * 0.12)); }
      else { const wv = (Math.floor(u * 64) + Math.floor(v * 64)) % 2, a = Math.sin(u * 64 * Math.PI) * 0.5 + 0.5, b = Math.sin(v * 64 * Math.PI) * 0.5 + 0.5, th = wv ? a : b, n = fbm(u, v, 40, 3, 19); col = [195, 180, 150].map(q => q * (0.55 + th * 0.4 + n * 0.15)); }
      const k = (y * N + x) * 4;
      d[k] = col[0]; d[k + 1] = col[1]; d[k + 2] = col[2]; d[k + 3] = 255;
    }
  }
  cx.putImageData(img, 0, 0);
  libCanvasCache.set(kind, c);
  return c;
}

function getGrayscaleCanvas(srcCanvas) {
  const w = srcCanvas.width, h = srcCanvas.height;
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const cx = cv.getContext('2d', { willReadFrequently: true });
  cx.drawImage(srcCanvas, 0, 0, w, h);
  const id = cx.getImageData(0, 0, w, h);
  const px = id.data;
  let sum = 0;
  for (let i = 0; i < px.length; i += 4) sum += px[i] * 0.299 + px[i + 1] * 0.587 + px[i + 2] * 0.114;
  const mean = Math.max(1, sum / (px.length / 4));
  for (let i = 0; i < px.length; i += 4) {
    const v = Math.max(0, Math.min(255, (px[i] * 0.299 + px[i + 1] * 0.587 + px[i + 2] * 0.114) / mean * 235));
    px[i] = px[i + 1] = px[i + 2] = v;
    px[i + 3] = 255;
  }
  cx.putImageData(id, 0, 0);
  return cv;
}

export function getProceduralTexture(kind, options = {}) {
  if (!kind) return null;
  const isPainted = kind.indexOf('p_') === 0;
  const tiles = Math.max(1, Math.min(20, options.tiles || 1));
  const tint = !!options.tint;
  const baseHex = options.baseColor || '#ffffff';
  const inkHex = options.inkColor || '#281810';

  if (isPainted) {
    const key = `${kind}|${baseHex}|${inkHex}|${tiles}`;
    if (paintedTexCache.has(key)) return paintedTexCache.get(key);
    const canvas = makePaintedCanvas(kind, baseHex, inkHex);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(tiles, tiles);
    tex.anisotropy = 8;
    if (paintedTexCache.size > 64) paintedTexCache.clear();
    paintedTexCache.set(key, tex);
    return tex;
  }

  const key = `${kind}|${tint ? 'gray' : 'color'}|${tiles}`;
  if (grayTexCache.has(key)) return grayTexCache.get(key);
  const baseCanvas = makeLibCanvas(kind);
  const finalCanvas = tint ? getGrayscaleCanvas(baseCanvas) : baseCanvas;
  const tex = new THREE.CanvasTexture(finalCanvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(tiles, tiles);
  tex.anisotropy = 8;
  if (grayTexCache.size > 64) grayTexCache.clear();
  grayTexCache.set(key, tex);
  return tex;
}

// Textura a escala real: el dibujo se proyecta por las caras y mide siempre lo
// mismo en mm, sin importar cuanto mida la pieza. La veta (madera, metal) sigue
// el lado mas largo de cada cara. boxUV() es la misma regla para el GLB.
export function boxTile(entry) {
  if (entry.layer) {
    // Con capa encima, el cuadro horneado manda (una señal usa sus UV de siempre)
    const mm = layerPlan(entry).mm;
    const g = entry.textureDataUrl ? 0 : entry.texLib === 'madera' ? 1 : entry.texLib === 'metal' ? -1 : 0;
    return mm ? { w: mm, h: mm, grain: g, rot: !!entry.texRot } : null;
  }
  if (!entry.texMM) return null;
  const grain = entry.textureDataUrl ? 0 : entry.texLib === 'madera' ? 1 : entry.texLib === 'metal' ? -1 : 0;
  return { w: entry.texMM, h: entry.texMM * (entry.texRatio || 1), grain, rot: !!entry.texRot };
}

export function boxUV(tile, p, n, size) {
  const ax = Math.abs(n[0]), ay = Math.abs(n[1]), az = Math.abs(n[2]);
  let a = 0, b = 1;
  if (ax >= ay && ax >= az) a = 2;
  else if (ay >= az) b = 2;
  let u = p[a], v = p[b];
  if ((tile.grain > 0 && size[a] > size[b]) || (tile.grain < 0 && size[b] > size[a])) [u, v] = [v, u];
  if (tile.rot) [u, v] = [v, u];
  return [u / tile.w, v / tile.h];
}

const BOX_GLSL = `
varying vec3 vBoxPos, vBoxNormal;
uniform vec3 uBoxSize;
uniform vec2 uBoxTile;
uniform float uBoxGrain, uBoxRot;
vec2 boxUv() {
  vec3 n = abs(vBoxNormal);
  vec3 p = vBoxPos;
  vec2 uv, s;
  if (n.x >= n.y && n.x >= n.z) { uv = p.zy; s = uBoxSize.zy; }
  else if (n.y >= n.z) { uv = p.xz; s = uBoxSize.xz; }
  else { uv = p.xy; s = uBoxSize.xy; }
  if ((uBoxGrain > 0.5 && s.x > s.y) || (uBoxGrain < -0.5 && s.y > s.x)) uv = uv.yx;
  if (uBoxRot > 0.5) uv = uv.yx;
  return uv / uBoxTile;
}`;

// Un solo onBeforeCompile para los dos efectos propios: degradado y escala real
const shaderState = new WeakMap();

export function updateBoxSize(entry, mat) {
  const st = shaderState.get(mat);
  const geo = entry.mesh.geometry;
  if (!st || !geo) return;
  if (!geo.boundingBox) geo.computeBoundingBox();
  const sc = entry.mesh.scale, b = geo.boundingBox;
  st.uniforms.uBoxSize.value.set((b.max.x - b.min.x) * Math.abs(sc.x), (b.max.y - b.min.y) * Math.abs(sc.y), (b.max.z - b.min.z) * Math.abs(sc.z));
}

export function syncMaterialShader(mat, entry) {
  const grad = !!entry.gradEnabled;
  const tile = mat.map ? boxTile(entry) : null;
  let st = shaderState.get(mat);
  const key = (grad ? 'g' : '') + (tile ? 'b' : '');
  if (!key && !st) return;
  if (!st) {
    st = { key: '', uniforms: {
      uGA: { value: new THREE.Color() }, uGB: { value: new THREE.Color() }, uGDir: { value: new THREE.Vector2() },
      uGAmt: { value: 1 }, uGMin: { value: new THREE.Vector3() }, uGMax: { value: new THREE.Vector3() },
      uBoxSize: { value: new THREE.Vector3(1, 1, 1) }, uBoxTile: { value: new THREE.Vector2(1, 1) },
      uBoxGrain: { value: 0 }, uBoxRot: { value: 0 } } };
    shaderState.set(mat, st);
  }
  const U = st.uniforms;
  if (grad) {
    const ang = ((entry.gradAng != null ? entry.gradAng : 90) * Math.PI) / 180;
    U.uGA.value.set(entry.gradA || '#ff4fd8');
    U.uGB.value.set(entry.gradB || '#ffd34f');
    U.uGDir.value.set(Math.cos(ang), -Math.sin(ang));
    U.uGAmt.value = Math.max(0, Math.min(1, entry.gradAmt != null ? entry.gradAmt : 1));
    U.uGMin.value.set(-40, -40, -40);
    U.uGMax.value.set(40, 40, 40);
    const geo = entry.mesh && entry.mesh.geometry;
    if (geo) {
      if (!geo.boundingBox) geo.computeBoundingBox();
      U.uGMin.value.copy(geo.boundingBox.min);
      U.uGMax.value.copy(geo.boundingBox.max);
    }
  }
  if (tile) {
    U.uBoxTile.value.set(tile.w, tile.h);
    U.uBoxGrain.value = tile.grain;
    U.uBoxRot.value = tile.rot ? 1 : 0;
    updateBoxSize(entry, mat);
  }
  if (key === st.key) return;
  st.key = key;
  mat.needsUpdate = true;
  if (!key) {
    mat.onBeforeCompile = () => {};
    mat.customProgramCacheKey = () => '';
    return;
  }
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, U);
    let vs = shader.vertexShader, fs = shader.fragmentShader;
    if (grad) {
      vs = vs.replace('#include <common>', '#include <common>\nvarying vec3 vGradLocal;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGradLocal = transformed;');
      fs = fs.replace('#include <common>', '#include <common>\nvarying vec3 vGradLocal;\nuniform vec3 uGA, uGB, uGMin, uGMax;\nuniform vec2 uGDir;\nuniform float uGAmt;')
        .replace('#include <color_fragment>', `#include <color_fragment>
        {
          vec2 hf = max((uGMax.xy - uGMin.xy) * 0.5, vec2(1e-4));
          vec2 gc = (uGMax.xy + uGMin.xy) * 0.5;
          float ext = abs(hf.x * uGDir.x) + abs(hf.y * uGDir.y);
          float gt = clamp(dot(vGradLocal.xy - gc, uGDir) / (2.0 * max(ext, 1e-4)) + 0.5, 0.0, 1.0);
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(uGA, uGB, gt), uGAmt);
        }`);
    }
    if (tile) {
      vs = vs.replace('#include <common>', '#include <common>\nvarying vec3 vBoxPos, vBoxNormal;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
        {
          vec3 sc = vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz));
          vBoxPos = transformed * sc;
          vBoxNormal = objectNormal / max(sc, vec3(1e-6));
        }`);
      fs = fs.replace('#include <common>', '#include <common>\n' + BOX_GLSL)
        .replace('#include <map_fragment>', THREE.ShaderChunk.map_fragment.replaceAll('vMapUv', 'boxUv()'))
        .replace('#include <bumpmap_pars_fragment>', THREE.ShaderChunk.bumpmap_pars_fragment.replaceAll('vBumpMapUv', 'boxUv()'))
        .replace('#include <roughnessmap_fragment>', THREE.ShaderChunk.roughnessmap_fragment.replaceAll('vRoughnessMapUv', 'boxUv()'))
        .replace('#include <metalnessmap_fragment>', THREE.ShaderChunk.metalnessmap_fragment.replaceAll('vMetalnessMapUv', 'boxUv()'))
        .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replaceAll('vNormalMapUv', 'boxUv()'))
        .replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replaceAll('vNormalMapUv', 'boxUv()'));
    }
    shader.vertexShader = vs;
    shader.fragmentShader = fs;
  };
  mat.customProgramCacheKey = () => '3dpro_' + key;
}

/**
 * Syncs all Explorador-inspired material effects (procedural texture, bump,
 * clearcoat, transmission/IOR, glow/emissive, and 2-color gradient) onto an entry's material.
 */
export function syncEntryMaterialFX(entry, getFrontMaterialFn) {
  if (!entry || !entry.mesh || !entry.mesh.material) return;
  const mat = getFrontMaterialFn ? getFrontMaterialFn(entry) : (Array.isArray(entry.mesh.material) ? entry.mesh.material[0] : entry.mesh.material);
  if (!mat) return;
  removeLayer(entry, mat); // todo lo de abajo trabaja sobre la base

  // Clearcoat & Glass Transmission / IOR
  if ('clearcoat' in mat) {
    mat.clearcoat = Math.max(0, Math.min(1, entry.matClearcoat != null ? entry.matClearcoat : 0));
    mat.clearcoatRoughness = 0.08;
  }
  if ('transmission' in mat) {
    const tr = Math.max(0, Math.min(1, entry.matTransmission != null ? entry.matTransmission : 0));
    mat.transmission = tr;
    mat.ior = Math.max(1.0, Math.min(2.3, entry.matIor != null ? entry.matIor : 1.5));
    mat.thickness = tr > 0 ? (entry.matThickness != null ? entry.matThickness * 0.36 : 18) : 0;
  }
  // el vidrio deja pasar la luz: no hace sombra
  if (entry.mesh.isMesh) entry.mesh.castShadow = !(mat.transmission > 0.5);

  // Glow / Emissive (las curvas no tienen luz propia)
  const glow = Math.max(0, Math.min(1, entry.matGlow != null ? entry.matGlow : 0));
  if (!mat.emissive) { /* material de linea */ }
  else if (glow > 0) {
    mat.emissive.set(entry.matGlowColor || ('#' + mat.color.getHexString()));
    mat.emissiveIntensity = glow * glow * 3.5;
  } else {
    mat.emissive.setHex(0x000000);
    mat.emissiveIntensity = 0;
  }

  // Imagen a escala real: tiene que repetirse, y sin relieve de otra textura
  if (entry.textureDataUrl && entry.texMM && mat.map) {
    if (mat.map.wrapS !== THREE.RepeatWrapping) {
      mat.map.wrapS = mat.map.wrapT = THREE.RepeatWrapping;
      mat.map.needsUpdate = true;
    }
    mat.bumpMap = null;
  }

  // Procedural Texture & Bump (only when no custom PNG image texture is loaded)
  if (!entry.textureDataUrl) {
    if (entry.texLib) {
      const isPainted = entry.texLib.indexOf('p_') === 0;
      const tex = getProceduralTexture(entry.texLib, {
        tiles: entry.texMM ? 1 : entry.texTiles || 2,
        tint: !isPainted && entry.texTint !== false,
        baseColor: '#' + mat.color.getHexString(),
        inkColor: entry.texInk || '#281810'
      });
      const prevMap = mat.map;
      mat.map = tex;
      const bump = Math.max(0, Math.min(1, entry.texBump != null ? entry.texBump : 0.35));
      if (bump > 0) {
        mat.bumpMap = tex;
        mat.bumpScale = bump * 3.5;
      } else {
        mat.bumpMap = null;
        mat.bumpScale = 0;
      }
      if (prevMap !== tex) mat.needsUpdate = true;
    } else if (mat.map && mat.map.isCanvasTexture) {
      mat.map = null;
      mat.bumpMap = null;
      mat.bumpScale = 0;
      mat.needsUpdate = true;
    } else {
      mat.bumpMap = null;
      mat.bumpScale = 0;
    }
  }

  mat.transparent = !!entry.textureDataUrl || mat.opacity < 1.0 || (mat.transmission || 0) > 0;
  if ('envMapIntensity' in mat) {
    mat.envMapIntensity = entry.matEnvIntensity != null ? entry.matEnvIntensity : 1.15;
  }
  applyLayer(entry, mat);
  syncMaterialShader(mat, entry);
  mat.needsUpdate = true;
}

export const STUDIO_ENVS = [
  ['studio', 'Estudio (Contraste PBR)'],
  ['studio_warm', 'Estudio Cálido (Oro / Cobre)'],
  ['contrast_dark', 'Alto Contraste (Guitarra / Oscuro)'],
  ['sunset', 'Atardecer Neón'],
  ['daylight', 'Luz de Día'],
  ['none', 'Sin Entorno (Solo Luces)']
];

/**
 * Generates an equirectangular studio reflection map via PMREMGenerator so
 * chrome, gold, glass, obsidian and clearcoat render with crisp studio highlights.
 */
export function createStudioEnvTexture(pmremGenerator, presetKey = 'studio') {
  if (!pmremGenerator || !presetKey || presetKey === 'none') return null;

  const W = 1024, H = 512;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const cx = cv.getContext('2d');

  // Helper: draw glowing rectangular studio softbox with feathered falloff
  const softbox = (x, y, w, h, color, glowRadius, alpha = 1) => {
    cx.save();
    cx.globalAlpha = alpha;
    if (glowRadius > 0) {
      const gx = x + w * 0.5, gy = y + h * 0.5;
      const g = cx.createRadialGradient(gx, gy, Math.min(w, h) * 0.25, gx, gy, Math.max(w, h) * 0.65 + glowRadius);
      g.addColorStop(0, color);
      g.addColorStop(0.55, color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      cx.fillStyle = g;
      cx.fillRect(x - glowRadius, y - glowRadius, w + glowRadius * 2, h + glowRadius * 2);
    }
    cx.fillStyle = color;
    cx.fillRect(x, y, w, h);
    cx.restore();
  };

  if (presetKey === 'daylight') {
    const bg = cx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#3a7ce0');
    bg.addColorStop(0.45, '#a8d5ff');
    bg.addColorStop(0.51, '#f4f8ff');
    bg.addColorStop(0.56, '#6e7682');
    bg.addColorStop(1, '#262b33');
    cx.fillStyle = bg;
    cx.fillRect(0, 0, W, H);
    softbox(W * 0.18, H * 0.12, 90, 90, '#fff9e6', 70, 1);
    softbox(0, H * 0.47, W, 16, '#ffffff', 14, 0.5);
  } else if (presetKey === 'sunset') {
    const bg = cx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#140c2e');
    bg.addColorStop(0.35, '#5a1e5c');
    bg.addColorStop(0.5, '#ff6e48');
    bg.addColorStop(0.56, '#3c1e38');
    bg.addColorStop(1, '#090914');
    cx.fillStyle = bg;
    cx.fillRect(0, 0, W, H);
    softbox(W * 0.2, H * 0.14, 240, 48, '#ffd27d', 45, 0.95);
    softbox(W * 0.65, H * 0.16, 200, 42, '#4ce8ff', 45, 0.9);
    softbox(0, H * 0.48, W, 14, '#ff8d5c', 18, 0.7);
  } else if (presetKey === 'contrast_dark') {
    const bg = cx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#07090e');
    bg.addColorStop(0.47, '#161b24');
    bg.addColorStop(0.52, '#2d3544');
    bg.addColorStop(0.6, '#101318');
    bg.addColorStop(1, '#050608');
    cx.fillStyle = bg;
    cx.fillRect(0, 0, W, H);
    // Razor-sharp studio strip lights (ideal for dark obsidian/chrome guitars)
    softbox(W * 0.08, H * 0.08, 220, 34, '#ffffff', 28, 1);
    softbox(W * 0.42, H * 0.04, 260, 26, '#e8f4ff', 24, 0.95);
    softbox(W * 0.78, H * 0.12, 160, 140, '#dceeff', 32, 0.9);
    softbox(W * 0.25, H * 0.24, 38, 180, '#ffffff', 20, 0.95);
    softbox(W * 0.62, H * 0.22, 34, 170, '#a8d5ff', 22, 0.85);
    softbox(0, H * 0.495, W, 6, '#9cb8d9', 10, 0.55);
  } else if (presetKey === 'studio_warm') {
    const bg = cx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#1e1916');
    bg.addColorStop(0.45, '#4c4138');
    bg.addColorStop(0.5, '#a89682');
    bg.addColorStop(0.57, '#342c26');
    bg.addColorStop(1, '#120f0d');
    cx.fillStyle = bg;
    cx.fillRect(0, 0, W, H);
    softbox(W * 0.06, H * 0.06, 280, 95, '#fff4e0', 55, 1);
    softbox(W * 0.42, H * 0.10, 240, 120, '#ffe2b8', 50, 0.95);
    softbox(W * 0.74, H * 0.16, 170, 145, '#cce4ff', 42, 0.85);
    softbox(0, H * 0.48, W, 14, '#ffe8cb', 18, 0.6);
  } else {
    // 'studio' (default balanced high-contrast studio)
    const bg = cx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#1a202c');
    bg.addColorStop(0.38, '#3d4758');
    bg.addColorStop(0.49, '#93a2b8');
    bg.addColorStop(0.52, '#5c6678');
    bg.addColorStop(0.65, '#252a34');
    bg.addColorStop(1, '#12151a');
    cx.fillStyle = bg;
    cx.fillRect(0, 0, W, H);

    // Overhead main canopy + 4 surround softboxes so all 6 cube faces catch clean metallic reflections
    softbox(W * 0.15, H * 0.02, W * 0.70, 56, '#ffffff', 42, 0.95);
    softbox(W * 0.04, H * 0.14, 195, 130, '#fffaf2', 46, 1);
    softbox(W * 0.30, H * 0.17, 175, 125, '#e8f3ff', 40, 0.95);
    softbox(W * 0.56, H * 0.15, 200, 135, '#ffffff', 45, 1);
    softbox(W * 0.82, H * 0.18, 150, 120, '#cfe5ff', 38, 0.92);
    // Subtle horizon studio strip + soft floor bounce
    softbox(0, H * 0.48, W, 12, '#eef5ff', 16, 0.65);
    softbox(W * 0.1, H * 0.74, W * 0.8, 60, '#5a6578', 40, 0.45);
  }

  const equirect = new THREE.CanvasTexture(cv);
  equirect.mapping = THREE.EquirectangularReflectionMapping;
  equirect.colorSpace = THREE.SRGBColorSpace;
  const rt = pmremGenerator.fromEquirectangular(equirect);
  equirect.dispose();
  return rt;
}
