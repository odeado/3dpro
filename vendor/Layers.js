// "Textura encima": una capa (oxido, pintura saltada, polvo...) sobre el material
// o la textura de la pieza, con relieve. Se hornea en tres imagenes normales
// (color, brillo/metal y relieve) para que se vea igual en la vista, en el
// Render y en el GLB. La pieza guarda la capa en entry.layer.
import * as THREE from './three.module.js';

// colors: de oscuro a claro. rough / metal: como brilla la capa. high: cuanto sobresale
export const LAYERS = {
  oxido:   { label: 'Óxido', colors: ['#4a1d08', '#8d3f12', '#c66a22'], rough: 0.92, metal: 0.15, high: 1, grain: 0.55, edge: 0.05 },
  pintura: { label: 'Pintura saltada', colors: ['#2f6db5', '#2f6db5', '#2f6db5'], rough: 0.38, metal: 0, high: 0.8, grain: 0, edge: 0.008, cover: 70 },
  polvo:   { label: 'Polvo', colors: ['#a8967a', '#bcab8d', '#d3c6ad'], rough: 1, metal: 0, high: 0.25, grain: 0.35, edge: 0.22, alpha: 0.85 },
  rayones: { label: 'Rayones', colors: ['#c9ccd1', '#e4e6ea', '#f4f5f7'], rough: 0.3, metal: 0.9, high: -0.7, grain: 0, scratches: true },
  barro:   { label: 'Barro', colors: ['#33200f', '#59391f', '#7d5a36'], rough: 0.75, metal: 0, high: 1, grain: 0.3, edge: 0.02 },
  moho:    { label: 'Moho / musgo', colors: ['#23380f', '#466b1f', '#7f9c3c'], rough: 0.97, metal: 0, high: 0.8, grain: 0.8, edge: 0.07 },
};

const N = 512;
const SENTINEL_COLOR = 0xfefefe, SENTINEL = 0.9999;

// Cuanto mide el cuadro horneado y cuantas veces entran la base y las manchas
export function layerPlan(entry) {
  const size = entry.layer.mm || 300;
  // Una señal cubre la cara entera: la capa va sobre las mismas UV
  if (entry.textureDataUrl && !entry.texMM) return { mm: 0, baseX: 1, baseY: 1, spots: 1 };
  if (!entry.texMM) return { mm: size, baseX: 1, baseY: 1, spots: 1 };
  const mm = Math.max(size, entry.texMM);
  const times = v => Math.max(1, Math.min(8, Math.round(mm / v)));
  return { mm, baseX: times(entry.texMM), baseY: times(entry.texMM * (entry.texRatio || 1)), spots: times(size) };
}

// ---------------------------------------------------------------- Manchas
function noiseField(seed, period, octaves) {
  const out = new Float32Array(N * N);
  const hash = (i, j, s) => {
    let h = (i * 374761393 + j * 668265263 + s * 1442695041) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  };
  let amp = 0.5, total = 0;
  for (let o = 0; o < octaves; o++) {
    const p = period << o;
    const grid = new Float32Array(p * p);
    for (let j = 0; j < p; j++) for (let i = 0; i < p; i++) grid[j * p + i] = hash(i, j, seed * 31 + o);
    for (let y = 0; y < N; y++) {
      const fy0 = y / N * p, j = Math.floor(fy0), ty = fy0 - j, sy = ty * ty * (3 - 2 * ty);
      const r0 = (j % p) * p, r1 = ((j + 1) % p) * p;
      for (let x = 0; x < N; x++) {
        const fx0 = x / N * p, i = Math.floor(fx0), tx = fx0 - i, sx = tx * tx * (3 - 2 * tx);
        const a = i % p, b = (i + 1) % p;
        out[y * N + x] += amp * ((grid[r0 + a] * (1 - sx) + grid[r0 + b] * sx) * (1 - sy) + (grid[r1 + a] * (1 - sx) + grid[r1 + b] * sx) * sy);
      }
    }
    total += amp;
    amp *= 0.55;
  }
  for (let i = 0; i < out.length; i++) out[i] /= total;
  return out;
}

const fields = new Map();
const cached = (map, key, make, max) => {
  if (!map.has(key)) {
    if (map.size >= max) map.delete(map.keys().next().value);
    map.set(key, make());
  }
  return map.get(key);
};
const field = (seed, period, octaves) => cached(fields, `${seed},${period},${octaves}`, () => noiseField(seed, period, octaves), 8);

function scratchMask(seed, cover) {
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d', { willReadFrequently: true });
  let r = seed * 7919 + 13;
  const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  g.lineCap = 'round';
  const count = Math.round(8 + cover * 2.4);
  for (let n = 0; n < count; n++) {
    const x = rnd() * N, y = rnd() * N, angle = rnd() * 0.9 - 0.45 + (rnd() < 0.2 ? 1.6 : 0.5), len = 30 + rnd() * rnd() * 260;
    g.strokeStyle = `rgba(255,255,255,${0.45 + rnd() * 0.55})`;
    g.lineWidth = 0.8 + rnd() * rnd() * 3.5;
    for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) {
      g.beginPath();
      g.moveTo(x + ox, y + oy);
      g.lineTo(x + ox + Math.cos(angle) * len, y + oy + Math.sin(angle) * len);
      g.stroke();
    }
  }
  const data = g.getImageData(0, 0, N, N).data;
  const out = new Float32Array(N * N);
  for (let i = 0; i < out.length; i++) out[i] = data[i * 4 + 3] / 255;
  return out;
}

// Donde hay capa (0 a 1), de modo que tape "cover" % de la superficie
function coverage(def, seed, spots, cover) {
  if (cover <= 0) return new Float32Array(N * N);
  if (def.scratches) return scratchMask(seed, cover);
  const base = field(seed, 4 * spots, 6);
  const bins = new Uint32Array(1024);
  for (let i = 0; i < base.length; i++) bins[Math.min(1023, (base[i] * 1024) | 0)]++;
  const wanted = base.length * cover / 100;
  let k = 1023, seen = 0;
  while (k > 0 && seen < wanted) seen += bins[k--];
  const level = cover >= 100 ? -1 : (k + 1) / 1024;
  const out = new Float32Array(N * N);
  for (let i = 0; i < out.length; i++) {
    const t = Math.max(0, Math.min(1, (base[i] - level) / def.edge * 0.5 + 0.5));
    out[i] = t * t * (3 - 2 * t);
  }
  return out;
}

// ---------------------------------------------------------------- Horneado
const baked = new Map();

function canvasTexture(data, srgb) {
  const c = document.createElement('canvas');
  c.width = c.height = N;
  c.getContext('2d').putImageData(data, 0, 0);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  t.userData.layer = true;
  return t;
}

function bake(entry, plan, base) {
  const L = entry.layer, def = LAYERS[L.type];
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = N;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  g.fillStyle = L.color;
  g.fillRect(0, 0, N, N);
  if (base.image) {
    g.globalCompositeOperation = 'multiply';
    const w = N / plan.baseX, h = N / plan.baseY;
    for (let y = 0; y < plan.baseY; y++) for (let x = 0; x < plan.baseX; x++) g.drawImage(base.image, x * w, y * h, w, h);
    g.globalCompositeOperation = 'source-over';
  }
  const color = g.getImageData(0, 0, N, N);
  const orm = g.createImageData(N, N), normal = g.createImageData(N, N);
  const mask = coverage(def, L.seed || 1, plan.spots, L.cover);
  const tone = field((L.seed || 1) + 50, 8 * plan.spots, 4);
  const fine = field((L.seed || 1) + 90, 64, 3);
  const colors = def.colors.map((c, i) => new THREE.Color(L.tint || c).convertLinearToSRGB().multiplyScalar(L.tint ? 0.8 + i * 0.2 : 1).toArray());
  const height = new Float32Array(N * N);
  const relief = L.relief / 100;
  const px = color.data;
  for (let i = 0; i < N * N; i++) {
    const o = i * 4;
    let a = mask[i];
    // Motas sueltas alrededor y huecos adentro, segun la capa
    if (def.grain && a > 0 && a < 1) a = Math.max(0, Math.min(1, a + (fine[i] - 0.5) * def.grain * 3));
    const bumpBase = base.bump ? (px[o] * 0.3 + px[o + 1] * 0.6 + px[o + 2] * 0.1) / 255 * base.bump : 0;
    if (a > 0) {
      const t = Math.max(0, Math.min(1, (tone[i] - 0.5) * 3 + 0.5 + (fine[i] - 0.5) * def.grain * 2)) * 2;
      const c0 = colors[t < 1 ? 0 : 1], c1 = colors[t < 1 ? 1 : 2], f = t < 1 ? t : t - 1;
      const mix = a * (def.alpha || 1);
      for (let c = 0; c < 3; c++) px[o + c] += ((c0[c] + (c1[c] - c0[c]) * f) * 255 - px[o + c]) * mix;
    }
    const m = a * (def.alpha || 1);
    orm.data[o] = 255;
    orm.data[o + 1] = 255 * (base.rough + (def.rough - base.rough) * m);
    orm.data[o + 2] = 255 * (base.metal + (def.metal - base.metal) * m);
    orm.data[o + 3] = 255;
    height[i] = bumpBase + a * def.high * relief * (1 + (fine[i] - 0.5) * def.grain * 2.5 + (tone[i] - 0.5) * def.grain);
  }
  const strength = 5;
  for (let y = 0; y < N; y++) {
    const up = ((y + N - 1) % N) * N, down = ((y + 1) % N) * N, row = y * N;
    for (let x = 0; x < N; x++) {
      const dx = (height[row + (x + 1) % N] - height[row + (x + N - 1) % N]) * strength;
      const dy = (height[down + x] - height[up + x]) * strength;
      const len = Math.hypot(dx, dy, 1), o = (row + x) * 4;
      normal.data[o] = (-dx / len * 0.5 + 0.5) * 255;
      normal.data[o + 1] = (dy / len * 0.5 + 0.5) * 255;
      normal.data[o + 2] = (1 / len * 0.5 + 0.5) * 255;
      normal.data[o + 3] = 255;
    }
  }
  const ormTexture = canvasTexture(orm, false);
  return { map: canvasTexture(color, true), orm: ormTexture, normal: canvasTexture(normal, false) };
}

// ------------------------------------------------------------- Material
// Mientras hay capa, el material guarda estos valores "marca"; los de la base
// quedan en entry.layer. Si la persona cambia color o brillo desde el panel, el
// valor deja de ser la marca y pasa a ser la nueva base.
const bases = new WeakMap();

export function layerStale(entry, mat) {
  return mat.color.getHex() !== SENTINEL_COLOR || mat.roughness !== SENTINEL || mat.metalness !== SENTINEL || !(mat.map && mat.map.userData.layer);
}

// Deja el material como estaba sin la capa
export function removeLayer(entry, mat) {
  const L = entry.layer;
  if (mat.color.getHex() === SENTINEL_COLOR && mat.roughness === SENTINEL) {
    mat.color.set(L && L.color ? L.color : '#ffffff');
  }
  if (mat.roughness === SENTINEL) mat.roughness = L && L.rough != null ? L.rough : 0.5;
  if (mat.metalness === SENTINEL) mat.metalness = L && L.metal != null ? L.metal : 0.05;
  if (mat.map && mat.map.userData.layer) {
    mat.map = bases.get(mat) || null;
    mat.needsUpdate = true;
  }
  if (mat.normalMap && mat.normalMap.userData.layer) {
    mat.normalMap = mat.roughnessMap = mat.metalnessMap = null;
    mat.needsUpdate = true;
  }
}

export function applyLayer(entry, mat) {
  const L = entry.layer;
  if (!L || !LAYERS[L.type] || !('roughness' in mat)) return;
  L.color = '#' + mat.color.getHexString();
  L.rough = mat.roughness;
  L.metal = mat.metalness;
  const map = mat.map;
  bases.set(mat, map);
  const image = map && map.image && map.image.width ? map.image : null;
  const plan = layerPlan(entry);
  const bump = entry.texLib && mat.bumpMap ? (entry.texBump != null ? entry.texBump : 0.35) * 0.5 : 0;
  const key = [L.type, L.cover, L.relief, L.mm, L.seed, L.tint, L.color, L.rough, L.metal, map && map.uuid, bump, plan.mm, plan.baseX, plan.baseY, plan.spots].join('|');
  const t = cached(baked, key, () => bake(entry, plan, { image, bump, rough: L.rough, metal: L.metal }), 24);
  mat.map = t.map;
  mat.normalMap = t.normal;
  mat.roughnessMap = mat.metalnessMap = t.orm;
  mat.bumpMap = null;
  mat.color.setHex(SENTINEL_COLOR);
  mat.roughness = mat.metalness = SENTINEL;
  mat.needsUpdate = true;
}

// Dibujito para elegir la capa: la capa de verdad sobre un gris metalico
export function layerThumb(type) {
  const layer = { type, cover: LAYERS[type].cover || 40, relief: 60, seed: 3, color: '#c9ccd2', tint: type === 'pintura' ? '#2f6db5' : '' };
  const t = bake({ layer }, { mm: 1, baseX: 1, baseY: 1, spots: 1 }, { image: null, bump: 0, rough: 0.1, metal: 1 });
  return t.map.image;
}
