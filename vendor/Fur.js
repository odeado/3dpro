// Pelaje de peluche: miles de pelitos finos sobre una pieza, y mechones para
// el modo Pelo. Los ajustes viven en entry.fur (se guardan, se deshacen y se
// copian con la pieza); los pelos se vuelven a calcular solos a partir de ellos.
//
// entry.fur = { style, len (mm), count, fluff, fall, curl, clump, thick,
//               color, color2, tip, pattern, shine, seed, marks: [[x, y, z, radioMM, devolver]] }
// pattern: 'pieza' (color, degradado o textura de la pieza), 'liso', 'fade',
// 'arco', 'rayas' o 'manchas'.
//
// Los pelos NO son hijos de la pieza: van aparte y copian su lugar, para no
// agrandar sus medidas ni estorbar al tocarla.

import * as THREE from 'three';

export const FUR_STYLES = {
  peluche:  { label: 'Peluche',  lenK: 0.042, count: 22000, fluff: 0.55, fall: 0.3, curl: 0,    clump: 0.1,  thick: 1.1 },
  pomposo:  { label: 'Pomposo',  lenK: 0.095, count: 19000, fluff: 0.7,  fall: 0.3, curl: 0.14, clump: 0.3,  thick: 1.1 },
  cortito:  { label: 'Cortito',  lenK: 0.022, count: 24000, fluff: 0.25, fall: 0,    curl: 0,    clump: 0,    thick: 1.1 },
  liso:     { label: 'Liso',     lenK: 0.18,  count: 15000, fluff: 0.12, fall: 0.85,  curl: 0,    clump: 0.2,  thick: 0.9 },
  rizado:   { label: 'Rizado',   lenK: 0.085, count: 13000, fluff: 0.5,  fall: 0.2,  curl: 0.85, clump: 0.35, thick: 1 },
  mechones: { label: 'Mechones', lenK: 0.11,  count: 16000, fluff: 0.4,  fall: 0.45, curl: 0,    clump: 0.85, thick: 1.15 }
};
const MAX_HAIRS = 45000;

// Colores listos (los dibujos de la segunda tira).
export const FUR_COLORS = {
  pieza:    { label: 'De la pieza', pattern: 'pieza' },
  caramelo: { label: 'Caramelo', pattern: 'liso', color: '#c9772e', tip: '#ffd08a' },
  choco:    { label: 'Chocolate', pattern: 'liso', color: '#5a3320', tip: '#9a6440' },
  nieve:    { label: 'Nieve', pattern: 'liso', color: '#e9e6f0', tip: '#ffffff' },
  chicle:   { label: 'Chicle', pattern: 'liso', color: '#ff4fa3', tip: '#ffc2e0' },
  cielo:    { label: 'Cielo', pattern: 'liso', color: '#2f9df4', tip: '#b8f0ff' },
  menta:    { label: 'Menta', pattern: 'liso', color: '#25c99a', tip: '#c8ffe6' },
  oro:      { label: 'Oro', pattern: 'liso', color: '#d99a12', tip: '#fff2a8' },
  noche:    { label: 'Noche', pattern: 'liso', color: '#15131c', tip: '#4a4668' },
  algodon:  { label: 'Algodón', pattern: 'fade', color: '#ff7ac8', color2: '#6fc8ff' },
  fuego:    { label: 'Fuego', pattern: 'fade', color: '#ffe14a', color2: '#e8261c' },
  arco:     { label: 'Arcoíris', pattern: 'arco', color: '#ff4f4f' },
  tigre:    { label: 'Tigre', pattern: 'rayas', color: '#e8861f', color2: '#241409' },
  leopardo: { label: 'Leopardo', pattern: 'manchas', color: '#e3b15a', color2: '#2a1a10' }
};

// El color de cada pelo segun el dibujo. `at` va de 0 a 1 dentro de la pieza.
function patternColor(out, fur, at, colorA, colorB, root) {
  if (fur.pattern === 'fade') return out.copy(colorB).lerp(colorA, THREE.MathUtils.smoothstep(at.y, 0.2, 0.8));
  if (fur.pattern === 'arco') return out.setHSL(((1 - at.y) * 0.83 + 1) % 1, 0.85, 0.56, THREE.SRGBColorSpace);
  if (fur.pattern === 'rayas') {
    const wave = Math.sin((at.y + 0.05 * Math.sin(at.x * 17) + 0.04 * Math.sin(at.z * 13)) * Math.PI * 13);
    return out.copy(wave > 0.55 ? colorB : colorA);
  }
  if (fur.pattern === 'manchas') {
    // anillos oscuros repartidos al azar
    const cell = root.cell, gx = Math.floor(root.x / cell), gy = Math.floor(root.y / cell), gz = Math.floor(root.z / cell);
    let best = 9;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
      const x = gx + i, y = gy + j, z = gz + k;
      const dx = root.x / cell - x - hash3(x, y, z, 1), dy = root.y / cell - y - hash3(x, y, z, 2), dz = root.z / cell - z - hash3(x, y, z, 3);
      best = Math.min(best, Math.hypot(dx, dy, dz));
    }
    return out.copy(best > 0.24 && best < 0.4 ? colorB : colorA);
  }
  return out.copy(colorA);
}

// Lee el color de la piel (color, degradado o textura) en un punto.
const pixels = new WeakMap();
function textureReader(map) {
  const image = map && map.image;
  if (!image || !image.width || image.complete === false) return null;
  let data = pixels.get(image);
  if (!data || data.version !== map.version) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 256;
    const g = cv.getContext('2d', { willReadFrequently: true });
    try { g.drawImage(image, 0, 0, 256, 256); data = { px: g.getImageData(0, 0, 256, 256).data, version: map.version }; }
    catch (err) { return null; }
    pixels.set(image, data);
  }
  const wrap = v => ((v % 1) + 1) % 1;
  return (out, u, v) => {
    const tu = wrap(u * map.repeat.x + map.offset.x), tv = wrap(v * map.repeat.y + map.offset.y);
    const i = (Math.min(255, Math.floor((map.flipY ? 1 - tv : tv) * 256)) * 256 + Math.min(255, Math.floor(tu * 256))) * 4;
    return out.setRGB(data.px[i] / 255, data.px[i + 1] / 255, data.px[i + 2] / 255, THREE.SRGBColorSpace);
  };
}

function rng(seed) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t = (t + Math.imul(t ^ (t >>> 7), t | 61)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hash3 = (x, y, z, k) => {
  const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + k * 19.19) * 43758.5453;
  return v - Math.floor(v);
};

// Area (mm2) de una geometria con la escala de la pieza.
export function surfaceArea(geo, s) {
  const P = geo.attributes.position, I = geo.index, n = I ? I.count : P.count;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  let area = 0;
  for (let t = 0; t + 2 < n; t += 3) {
    a.fromBufferAttribute(P, I ? I.getX(t) : t).multiply(s);
    b.fromBufferAttribute(P, I ? I.getX(t + 1) : t + 1).multiply(s);
    c.fromBufferAttribute(P, I ? I.getX(t + 2) : t + 2).multiply(s);
    area += b.sub(a).cross(c.sub(a)).length() / 2;
  }
  return area;
}

// Arma los pelos sobre `geo`. `s`: escala de la pieza. `down`: "abajo" visto
// desde la pieza. Devuelve la geometria (en coordenadas de la pieza) y, por
// pelo, de que triangulo salio (para seguir a los huesos).
export function buildFur(geo, s, down, fur, marks, skin) {
  const P = geo.attributes.position, I = geo.index;
  if (!geo.attributes.normal) geo.computeVertexNormals();
  const N = geo.attributes.normal;
  const corners = I ? I.count : P.count;
  const sx = s.x || 1e-6, sy = s.y || 1e-6, sz = s.z || 1e-6;
  const area = surfaceArea(geo, s);
  if (!(area > 0)) return null;
  const count = Math.max(1, Math.min(MAX_HAIRS, Math.round(fur.count)));
  const spacing = Math.sqrt(area / count);
  const radius = Math.min(spacing * 0.42 * (fur.thick || 1), Math.max(0.05, fur.len * 0.12));
  const segs = fur.curl > 0.15 ? 6 : 4;           // anillos antes de la punta
  const perHair = segs * 3 + 1;
  const trisPerHair = (segs - 1) * 6 + 3;
  const cap = count + 2;
  const pos = new Float32Array(cap * perHair * 3);
  const nor = new Float32Array(cap * perHair * 3);
  const col = new Float32Array(cap * perHair * 3);
  const index = new Uint32Array(cap * trisPerHair * 3);
  const tri = new Uint32Array(cap * 3);
  const bary = new Float32Array(cap * 2);
  const base = new Float32Array(cap * 3);        // raiz en mm
  const baseN = new Float32Array(cap * 3);

  const colorA = new THREE.Color(fur.color || '#8a5a34');
  const colorB = new THREE.Color(fur.color2 || '#2a1a10');
  const white = new THREE.Color(1, 1, 1);
  const own = fur.tip && fur.pattern === 'liso' ? new THREE.Color(fur.tip) : null;
  const color = new THREE.Color(), tipColor = new THREE.Color(), rootColor = new THREE.Color(), texel = new THREE.Color();
  const fromSkin = fur.pattern === 'pieza' && skin ? skin : null;
  const uv = fromSkin && fromSkin.map ? fromSkin.uv : null;
  const read = uv ? textureReader(fromSkin.map) : null;
  const shine = fur.shine || 0;
  if (!geo.boundingBox) geo.computeBoundingBox();
  const bmin = geo.boundingBox.min, bsize = geo.boundingBox.getSize(new THREE.Vector3());
  const at = new THREE.Vector3(), rootAt = new THREE.Vector3();
  rootAt.cell = Math.max(bsize.x * sx, bsize.y * sy, bsize.z * sz) * 0.13 || 1;
  const rnd = rng(fur.seed || 7);

  const va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3();
  const na = new THREE.Vector3(), nb = new THREE.Vector3(), nc = new THREE.Vector3();
  const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), face = new THREE.Vector3();
  const root = new THREE.Vector3(), n = new THREE.Vector3(), d = new THREE.Vector3();
  const u = new THREE.Vector3(), w = new THREE.Vector3(), p = new THREE.Vector3(), prev = new THREE.Vector3();
  const tan = new THREE.Vector3(), c = new THREE.Vector3(), pull = new THREE.Vector3();
  const radial = new THREE.Vector3(), nn = new THREE.Vector3(), mixed = new THREE.Color();
  const pts = [];
  for (let k = 0; k <= segs; k++) pts.push(new THREE.Vector3());

  const covered = (q) => {
    for (let i = marks.length - 1; i >= 0; i--) {
      const m = marks[i];
      const dx = q.x - m[0] * sx, dy = q.y - m[1] * sy, dz = q.z - m[2] * sz;
      if (dx * dx + dy * dy + dz * dz < m[3] * m[3]) return !!m[4];
    }
    return true;
  };

  // en los cantos el pelo se abre parejo: se promedian las normales de cada punto
  const smooth = new Map();
  const keyOf = i => `${Math.round(P.getX(i) * sx * 20)},${Math.round(P.getY(i) * sy * 20)},${Math.round(P.getZ(i) * sz * 20)}`;
  const one = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) {
    const k = keyOf(i);
    if (!smooth.has(k)) smooth.set(k, new THREE.Vector3());
    smooth.get(k).add(one.set(N.getX(i) / sx, N.getY(i) / sy, N.getZ(i) / sz).normalize());
  }
  const normalAt = (out, i) => out.copy(smooth.get(keyOf(i))).normalize();

  let hairs = 0, carry = 0.5, v = 0, ix = 0;
  for (let t = 0; t + 2 < corners; t += 3) {
    const i0 = I ? I.getX(t) : t, i1 = I ? I.getX(t + 1) : t + 1, i2 = I ? I.getX(t + 2) : t + 2;
    va.fromBufferAttribute(P, i0).multiply(s);
    vb.fromBufferAttribute(P, i1).multiply(s);
    vc.fromBufferAttribute(P, i2).multiply(s);
    face.copy(e1.subVectors(vb, va)).cross(e2.subVectors(vc, va));
    const a2 = face.length();
    if (!(a2 > 1e-9)) continue;
    face.divideScalar(a2);
    carry += a2 / 2 / area * count;
    let here = Math.floor(carry);
    carry -= here;
    if (!here) continue;
    normalAt(na, i0); normalAt(nb, i1); normalAt(nc, i2);
    for (; here > 0 && hairs < cap; here--) {
      const r1 = Math.sqrt(rnd()), r2 = rnd();
      const wa = 1 - r1, wb = r1 * (1 - r2), wc = r1 * r2;
      // los sorteos se hacen siempre, para que borrar una zona no mueva el resto
      const q1 = rnd() * 2 - 1, q2 = rnd() * 2 - 1, q3 = rnd() * 2 - 1;
      const short = rnd(), shade = 0.86 + rnd() * 0.28, phase = rnd() * Math.PI * 2;
      root.set(0, 0, 0).addScaledVector(va, wa).addScaledVector(vb, wb).addScaledVector(vc, wc);
      if (marks.length && !covered(root)) continue;
      n.set(0, 0, 0).addScaledVector(na, wa).addScaledVector(nb, wb).addScaledVector(nc, wc);
      if (n.lengthSq() < 1e-8) n.copy(face);
      n.normalize();

      at.set((root.x / sx - bmin.x) / (bsize.x || 1), (root.y / sy - bmin.y) / (bsize.y || 1), (root.z / sz - bmin.z) / (bsize.z || 1));
      if (fromSkin) {
        color.copy(fromSkin.color);
        if (read) color.multiply(read(texel, uv.getX(i0) * wa + uv.getX(i1) * wb + uv.getX(i2) * wc, uv.getY(i0) * wa + uv.getY(i1) * wb + uv.getY(i2) * wc));
        else if (fromSkin.gradient) fromSkin.gradient(color, at, bsize);
      } else patternColor(color, fur, at, colorA, colorB, rootAt.set(root.x, root.y, root.z));
      if (own) tipColor.copy(own);
      else tipColor.copy(color).lerp(white, 0.16);
      rootColor.copy(color).multiplyScalar(0.55);

      // uno de cada tres es pelusa corta: tapa la piel por debajo
      const under = short < 0.34;
      const L = fur.len * (under ? 0.45 : 1 - (short - 0.34) * 0.5 * (0.3 + fur.fluff));
      d.copy(n).addScaledVector(radial.set(q1, q2, q3), fur.fluff * 0.95).addScaledVector(down, fur.fall * 0.25).normalize();
      if (d.dot(n) < 0.08) d.addScaledVector(n, 0.5).normalize();
      // la pelusa va casi acostada: es la que de verdad tapa
      if (under) d.addScaledVector(n, -d.dot(n)).normalize().addScaledVector(n, 0.22).normalize();
      u.set(Math.abs(d.y) < 0.9 ? 0 : 1, Math.abs(d.y) < 0.9 ? 1 : 0, 0).cross(d).normalize();
      w.copy(d).cross(u);
      pull.set(0, 0, 0);
      if (fur.clump > 0) {
        const cell = spacing * 5;
        const gx = Math.floor(root.x / cell), gy = Math.floor(root.y / cell), gz = Math.floor(root.z / cell);
        pull.set(
          (gx + 0.2 + 0.6 * hash3(gx, gy, gz, 1)) * cell - root.x,
          (gy + 0.2 + 0.6 * hash3(gx, gy, gz, 2)) * cell - root.y,
          (gz + 0.2 + 0.6 * hash3(gx, gy, gz, 3)) * cell - root.z
        );
        pull.addScaledVector(n, -pull.dot(n)).multiplyScalar(fur.clump);
      }
      for (let k = 0; k <= segs; k++) {
        const f = k / segs, q = pts[k];
        q.copy(root).addScaledVector(d, L * f)
          .addScaledVector(down, fur.fall * L * f * f * 0.95)
          .addScaledVector(pull, f * f)
          .addScaledVector(u, Math.cos(phase) * L * 0.22 * fur.fluff * f * f)
          .addScaledVector(w, Math.sin(phase) * L * 0.22 * fur.fluff * f * f);
        if (fur.curl > 0) {
          const r = fur.curl * L * 0.16 * Math.min(1, f * 2.5), ang = phase + f * fur.curl * Math.PI * 4;
          q.addScaledVector(u, Math.cos(ang) * r).addScaledVector(w, Math.sin(ang) * r);
        }
        // que no se meta dentro de la pieza
        const h = tan.subVectors(q, root).dot(n), min = L * 0.14 * f;
        if (h < min) q.addScaledVector(n, min - h);
      }

      const first = v;
      for (let k = 0; k <= segs; k++) {
        const f = k / segs, q = pts[k];
        tan.subVectors(pts[Math.min(segs, k + 1)], pts[Math.max(0, k - 1)]).normalize();
        u.set(Math.abs(tan.y) < 0.9 ? 0 : 1, Math.abs(tan.y) < 0.9 ? 1 : 0, 0).cross(tan).normalize();
        w.copy(tan).cross(u);
        mixed.copy(rootColor).lerp(color, Math.min(1, f * 2)).lerp(tipColor, Math.max(0, f * 2 - 1)).multiplyScalar(shade);
        // el brillo del pelo: una franja clara a media altura
        if (shine > 0) mixed.lerp(white, shine * 0.3 * Math.exp(-Math.pow((f - 0.62) / 0.2, 2)) * (0.3 + 0.7 * Math.max(0, n.dot(down) * -0.5 + 0.5)));
        const ring = k === segs ? 1 : 3;
        const rad = radius * (under ? 2.2 : 1) * (1 - f * 0.85);
        for (let j = 0; j < ring; j++) {
          const ang = j / 3 * Math.PI * 2;
          radial.set(0, 0, 0);
          if (ring > 1) radial.addScaledVector(u, Math.cos(ang)).addScaledVector(w, Math.sin(ang));
          p.copy(q).addScaledVector(radial, rad);
          // la luz sigue mas a la piel que a cada pelito: se ve suave
          nn.copy(n).addScaledVector(radial, 0.55).normalize();
          pos[v * 3] = p.x / sx; pos[v * 3 + 1] = p.y / sy; pos[v * 3 + 2] = p.z / sz;
          nn.set(nn.x * sx, nn.y * sy, nn.z * sz).normalize();
          nor[v * 3] = nn.x; nor[v * 3 + 1] = nn.y; nor[v * 3 + 2] = nn.z;
          col[v * 3] = mixed.r; col[v * 3 + 1] = mixed.g; col[v * 3 + 2] = mixed.b;
          v++;
        }
      }
      for (let k = 0; k < segs - 1; k++) {
        for (let j = 0; j < 3; j++) {
          const a = first + k * 3 + j, b = first + k * 3 + (j + 1) % 3;
          index[ix++] = a; index[ix++] = b; index[ix++] = a + 3;
          index[ix++] = b; index[ix++] = b + 3; index[ix++] = a + 3;
        }
      }
      for (let j = 0; j < 3; j++) {
        index[ix++] = first + (segs - 1) * 3 + j;
        index[ix++] = first + (segs - 1) * 3 + (j + 1) % 3;
        index[ix++] = first + segs * 3;
      }
      tri.set([i0, i1, i2], hairs * 3);
      bary.set([wa, wb], hairs * 2);
      base.set([root.x, root.y, root.z], hairs * 3);
      baseN.set([n.x, n.y, n.z], hairs * 3);
      hairs++;
    }
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos.slice(0, v * 3), 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor.slice(0, v * 3), 3));
  out.setAttribute('color', new THREE.BufferAttribute(col.slice(0, v * 3), 3));
  out.setIndex(new THREE.BufferAttribute(index.slice(0, ix), 1));
  out.computeBoundingSphere();
  return { geometry: out, hairs, perHair, tri, bary, base, baseN };
}

// Mueve los pelos ya armados cuando la piel se dobla (huesos).
function followSkin(built, geo, s, restPos, restNor) {
  const P = geo.attributes.position.array, N = geo.attributes.normal.array;
  const out = built.geometry.attributes.position.array, outN = built.geometry.attributes.normal.array;
  const { hairs, perHair, tri, bary, base, baseN } = built;
  const sx = s.x || 1e-6, sy = s.y || 1e-6, sz = s.z || 1e-6;
  const q = new THREE.Quaternion(), from = new THREE.Vector3(), to = new THREE.Vector3(), v = new THREE.Vector3();
  for (let h = 0; h < hairs; h++) {
    const a = tri[h * 3] * 3, b = tri[h * 3 + 1] * 3, c = tri[h * 3 + 2] * 3;
    const wa = bary[h * 2], wb = bary[h * 2 + 1], wc = 1 - wa - wb;
    const rx = (P[a] * wa + P[b] * wb + P[c] * wc) * sx;
    const ry = (P[a + 1] * wa + P[b + 1] * wb + P[c + 1] * wc) * sy;
    const rz = (P[a + 2] * wa + P[b + 2] * wb + P[c + 2] * wc) * sz;
    from.fromArray(baseN, h * 3);
    to.set((N[a] * wa + N[b] * wb + N[c] * wc) / sx, (N[a + 1] * wa + N[b + 1] * wb + N[c + 1] * wc) / sy,
      (N[a + 2] * wa + N[b + 2] * wb + N[c + 2] * wc) / sz).normalize();
    q.setFromUnitVectors(from, to);
    for (let k = 0, o = h * perHair * 3; k < perHair; k++, o += 3) {
      v.set(restPos[o] * sx - base[h * 3], restPos[o + 1] * sy - base[h * 3 + 1], restPos[o + 2] * sz - base[h * 3 + 2]).applyQuaternion(q);
      out[o] = (v.x + rx) / sx; out[o + 1] = (v.y + ry) / sy; out[o + 2] = (v.z + rz) / sz;
      v.set(restNor[o] / sx, restNor[o + 1] / sy, restNor[o + 2] / sz).applyQuaternion(q);
      v.set(v.x * sx, v.y * sy, v.z * sz).normalize();
      outN[o] = v.x; outN[o + 1] = v.y; outN[o + 2] = v.z;
    }
  }
  built.geometry.attributes.position.needsUpdate = true;
  built.geometry.attributes.normal.needsUpdate = true;
}

// Un trazo del modo Pelo como mechon: muchos pelitos que se juntan en la punta.
export function buildLockGeometry(points, rootRadius, tipRadius) {
  const curve = new THREE.CatmullRomCurve3(points);
  const segs = Math.max(5, Math.min(10, points.length - 1));
  const frames = curve.computeFrenetFrames(segs, false);
  const rnd = rng(Math.round((points[0].x * 31 + points[0].y * 57 + points[0].z * 91) * 10) || 3);
  const pos = [], nor = [], index = [];
  const c = new THREE.Vector3(), p = new THREE.Vector3(), radial = new THREE.Vector3(), off = new THREE.Vector3();
  const strands = 18, thin = rootRadius * 0.2;
  for (let h = 0; h < strands; h++) {
    const ang0 = rnd() * Math.PI * 2, dist = Math.sqrt(rnd()) * rootRadius * 1.3;
    const ang1 = ang0 + (rnd() - 0.5) * 2, spread = Math.sqrt(rnd()) * (tipRadius * 3 + rootRadius * 0.35);
    const end = 0.78 + rnd() * 0.22, wave = rnd() * Math.PI * 2;
    const first = pos.length / 3;
    for (let i = 0; i <= segs; i++) {
      const f = i / segs, t = f * end;
      curve.getPointAt(t, c);
      const k = Math.min(segs, Math.round(t * segs));
      const B = frames.binormals[k], Nn = frames.normals[k];
      const r = dist * (1 - f) + spread * f;
      const a = ang0 + (ang1 - ang0) * f;
      off.set(0, 0, 0).addScaledVector(Nn, Math.cos(a) * r + Math.sin(wave + f * 6) * rootRadius * 0.12 * f)
        .addScaledVector(B, Math.sin(a) * r);
      c.add(off);
      const ring = i === segs ? 1 : 3;
      for (let j = 0; j < ring; j++) {
        radial.set(0, 0, 0);
        if (ring > 1) radial.addScaledVector(Nn, Math.cos(j / 3 * Math.PI * 2)).addScaledVector(B, Math.sin(j / 3 * Math.PI * 2));
        p.copy(c).addScaledVector(radial, thin * (1 - f * 0.7));
        pos.push(p.x, p.y, p.z);
        if (ring > 1) nor.push(radial.x, radial.y, radial.z);
        else { const tg = frames.tangents[k]; nor.push(tg.x, tg.y, tg.z); }
      }
    }
    for (let i = 0; i < segs - 1; i++) {
      for (let j = 0; j < 3; j++) {
        const a = first + i * 3 + j, b = first + i * 3 + (j + 1) % 3;
        index.push(a, b, a + 3, b, b + 3, a + 3);
      }
    }
    for (let j = 0; j < 3; j++) index.push(first + (segs - 1) * 3 + j, first + (segs - 1) * 3 + (j + 1) % 3, first + segs * 3);
  }
  const geo = new THREE.BufferGeometry();
  const round = a => a.map(v => Math.round(v * 1000) / 1000); // archivo mas liviano
  geo.setAttribute('position', new THREE.Float32BufferAttribute(round(pos), 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(round(nor), 3));
  geo.setIndex(index);
  geo.computeBoundingSphere();
  return geo;
}

// ---------- movimiento: resortes que se quedan un poco atras ----------
const CLUSTERS = 96; // grupos de pelos que se mecen juntos (barato tambien en tablet)

function swayMaterial(base, hug) {
  const m = base.clone();
  const uniforms = { uLag: { value: Array.from({ length: CLUSTERS }, () => new THREE.Vector3()) }, uHug: { value: hug } };
  patchSway(m, uniforms);
  return { material: m, uniforms };
}
function patchSway(material, uniforms) {
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = `attribute float aLag;\nattribute float aBend;\nuniform vec3 uLag[${CLUSTERS}];\nuniform float uHug;\n` +
      shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      {
        vec3 o = uLag[int(aLag + 0.5)] * aBend;
        vec3 nn = normalize(normal);
        o -= nn * min(dot(o, nn), 0.0) * 0.85 * uHug; // que no se meta en la pieza
        transformed += o;
      }`);
  };
  material.customProgramCacheKey = () => 'pelo-con-movimiento';
  material.needsUpdate = true;
}

// Reparte los pelos en grupos cercanos y deja anotado cuanto se dobla cada vertice.
function clusterHairs(built) {
  const { hairs, perHair, base } = built;
  const n = Math.min(CLUSTERS, hairs);
  const reps = [], step = Math.max(1, Math.floor(hairs / 1500));
  const dist2 = (a, b) => (base[a * 3] - base[b * 3]) ** 2 + (base[a * 3 + 1] - base[b * 3 + 1]) ** 2 + (base[a * 3 + 2] - base[b * 3 + 2]) ** 2;
  const sample = [];
  for (let h = 0; h < hairs; h += step) sample.push(h);
  const far = sample.map(() => Infinity);
  let next = 0;
  while (reps.length < n && sample.length) {
    const r = sample[next];
    reps.push(r);
    let best = -1;
    sample.forEach((h, i) => { far[i] = Math.min(far[i], dist2(h, r)); if (far[i] > best) { best = far[i]; next = i; } });
  }
  const verts = built.geometry.attributes.position.count;
  const lag = new Float32Array(verts), bend = new Float32Array(verts), segs = (perHair - 1) / 3;
  for (let h = 0; h < hairs; h++) {
    let c = 0, best = Infinity;
    for (let i = 0; i < reps.length; i++) { const d = dist2(h, reps[i]); if (d < best) { best = d; c = i; } }
    for (let k = 0; k < perHair; k++) {
      const f = Math.floor(k / 3) / segs;
      lag[h * perHair + k] = c;
      bend[h * perHair + k] = f * f;
    }
  }
  built.geometry.setAttribute('aLag', new THREE.BufferAttribute(lag, 1));
  built.geometry.setAttribute('aBend', new THREE.BufferAttribute(bend, 1));
  return reps.map(h => h * perHair);
}

// Un paso de los resortes. `verts`: vertices guia; `max`: cuanto se pueden atrasar (mm).
const tmpT = new THREE.Vector3(), tmpO = new THREE.Vector3(), tmpM = new THREE.Matrix3();
function swing(state, mesh, verts, uniforms, sway, max, dt) {
  const n = verts.length, out = uniforms.uLag.value, pos = mesh.geometry.attributes.position;
  const fresh = !state.x || state.x.length !== n * 3;
  if (fresh) { state.x = new Float64Array(n * 3); state.v = new Float64Array(n * 3); }
  tmpM.setFromMatrix4(mesh.matrixWorld).invert();
  const stiff = 260 - 190 * sway, drag = 2 * 0.2 * Math.sqrt(stiff);
  const steps = Math.max(1, Math.ceil(dt / (1 / 120))), h = dt / steps;
  const { x, v } = state;
  for (let i = 0; i < n; i++) {
    tmpT.fromBufferAttribute(pos, verts[i]).applyMatrix4(mesh.matrixWorld);
    const t = [tmpT.x, tmpT.y, tmpT.z], o = i * 3;
    for (let a = 0; a < 3; a++) {
      if (fresh || !(sway > 0)) { x[o + a] = t[a]; v[o + a] = 0; continue; }
      for (let q = 0; q < steps; q++) {
        v[o + a] += (stiff * (t[a] - x[o + a]) - drag * v[o + a]) * h;
        x[o + a] += v[o + a] * h;
      }
    }
    tmpO.set(x[o] - t[0], x[o + 1] - t[1], x[o + 2] - t[2]);
    const len = tmpO.length(), limit = max * Math.min(1, sway * 2);
    if (len > limit) {
      tmpO.multiplyScalar(limit / len);
      for (let a = 0; a < 3; a++) { x[o + a] = t[a] + tmpO.getComponent(a); v[o + a] *= 0.7; }
    }
    out[i].copy(tmpO).applyMatrix3(tmpM);
  }
}

// Muestra dibujada de cada estilo, para los botones.
function thumbnail(style) {
  const st = FUR_STYLES[style], cv = document.createElement('canvas');
  cv.width = cv.height = 72;
  const g = cv.getContext('2d'), rnd = rng(11);
  const len = 5 + st.lenK * 90;
  g.fillStyle = '#7a4a2a';
  g.beginPath(); g.arc(36, 38, 19, 0, Math.PI * 2); g.fill();
  g.lineCap = 'round';
  for (let i = 0; i < 520; i++) {
    const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * 20;
    const x = 36 + Math.cos(a) * r, y = 38 + Math.sin(a) * r;
    const dir = a + (rnd() - 0.5) * st.fluff * 2.4, L = len * (0.4 + 0.6 * r / 20) * (0.7 + rnd() * 0.5);
    let ex = x + Math.cos(dir) * L, ey = y + Math.sin(dir) * L + st.fall * L * 0.9;
    if (st.clump > 0.5) { ex = (ex + Math.round(ex / 11) * 11) / 2; ey = (ey + Math.round(ey / 11) * 11) / 2; }
    g.strokeStyle = `hsl(27 55% ${30 + rnd() * 32}%)`;
    g.lineWidth = 1;
    g.beginPath(); g.moveTo(x, y);
    if (st.curl > 0.5) {
      for (let k = 1; k <= 8; k++) {
        const f = k / 8;
        g.lineTo(x + (ex - x) * f + Math.cos(f * 11) * 2.4, y + (ey - y) * f + Math.sin(f * 11) * 2.4);
      }
    } else g.quadraticCurveTo(x + Math.cos(dir) * L * 0.6, y + Math.sin(dir) * L * 0.6, ex, ey);
    g.stroke();
  }
  return cv.toDataURL();
}

function swatch(c) {
  if (c.pattern === 'pieza') return 'conic-gradient(#888,#ccc,#888,#ccc,#888)';
  if (c.pattern === 'fade') return `linear-gradient(${c.color},${c.color2})`;
  if (c.pattern === 'arco') return 'linear-gradient(#ff5050,#ffc83c,#50d25a,#3ca0ff,#a05aff)';
  if (c.pattern === 'rayas') return `repeating-linear-gradient(170deg,${c.color} 0 7px,${c.color2} 7px 11px)`;
  if (c.pattern === 'manchas') return `radial-gradient(circle,${c.color2} 0 2px,transparent 3px) 0 0/11px 11px,${c.color}`;
  return `linear-gradient(${c.tip},${c.color})`;
}

const CSS = `
#furSection .fur-grid { display:grid; grid-template-columns:repeat(3,1fr); gap:6px; }
#furSection .fur-style { display:flex; flex-direction:column; align-items:center; gap:2px; padding:4px; background:#2b2b2e; border:1px solid #47474d; border-radius:8px; color:#ddd; font:11px system-ui,sans-serif; cursor:pointer; touch-action:manipulation; }
#furSection .fur-style img { width:56px; height:56px; }
#furSection .fur-style.active { border-color:#e0b458; background:#3a3222; }
#furSection .fur-colors { grid-template-columns:repeat(4,1fr); }
#furSection .fur-style i { display:block; width:32px; height:32px; border-radius:50%; box-shadow:inset 0 7px 9px rgba(255,255,255,.45), inset 0 -8px 10px rgba(0,0,0,.35); }
#furSection .fur-row { display:flex; align-items:center; gap:8px; font-size:12px; color:#cfd3da; }
#furSection .fur-row > span:first-child { width:74px; flex:none; }
#furSection .fur-row input[type=range] { flex:1; min-width:0; }
#furSection .fur-row input[type=color] { width:44px; height:28px; border:0; background:none; padding:0; }
#furSection .fur-buttons { display:flex; flex-wrap:wrap; gap:6px; }
#furSection .fur-buttons button, #furChip button { background:#35353b; border:1px solid #55555c; color:#eee; border-radius:6px; padding:8px 10px; font:12px system-ui,sans-serif; cursor:pointer; }
#furSection .fur-buttons button.active { border-color:#e0b458; background:#4a3f26; }
#furSection summary { cursor:pointer; font-size:12px; color:#9aa0a8; padding:4px 0; }
#furSection .fur-note { font-size:11px; color:#9aa0a8; line-height:1.4; }
#furChip { position:absolute; top:52px; left:50%; transform:translateX(-50%); z-index:30; display:none; gap:8px; align-items:center; background:rgba(30,30,33,.94); border:1px solid #e0b458; border-radius:20px; padding:5px 6px 5px 14px; color:#eee; font:12px system-ui,sans-serif; white-space:nowrap; }
`;

export function createFur(ctx) {
  const { scene, sceneObjects, wrap, canvas, panelAfter, toast } = ctx;
  const group = new THREE.Group();
  group.name = 'Pelaje';
  scene.add(group);
  const items = new Map(); // id -> { mesh, built, sig, poseSig, at, rest }
  const materials = new Map(); // uno por cada nivel de brillo
  function materialFor(shine = 0) {
    const k = Math.round(shine * 20);
    if (!materials.has(k)) {
      materials.set(k, new THREE.MeshPhysicalMaterial({ vertexColors: true, metalness: 0, side: THREE.DoubleSide,
        roughness: 0.85 - 0.6 * k / 20, clearcoat: 0.35 * k / 20, clearcoatRoughness: 0.3 }));
    }
    return materials.get(k);
  }

  // Lo que "De la pieza" copia: color, textura o degradado.
  function lookOf(e, uv) {
    const src = ctx.sourceOf(e) || e;
    const m = Array.isArray(src.mesh.material) ? src.mesh.material[0] : src.mesh.material;
    const map = m.map || null;
    let gradient = null;
    if (src.gradEnabled) {
      const a = new THREE.Color(src.gradA || '#ff4fd8'), b = new THREE.Color(src.gradB || '#ffd34f');
      const ang = THREE.MathUtils.degToRad(src.gradAng != null ? src.gradAng : 90);
      const dx = Math.cos(ang), dy = -Math.sin(ang);
      const amt = Math.max(0, Math.min(1, src.gradAmt != null ? src.gradAmt : 1));
      const mixed = new THREE.Color();
      gradient = (out, at, size) => {
        const hx = size.x / 2 || 1e-4, hy = size.y / 2 || 1e-4;
        const t = Math.max(0, Math.min(1, ((at.x - 0.5) * size.x * dx + (at.y - 0.5) * size.y * dy) / (2 * Math.max(1e-4, Math.abs(hx * dx) + Math.abs(hy * dy))) + 0.5));
        out.lerp(mixed.copy(a).lerp(b, t), amt);
      };
    }
    const sig = [m.color.getHex(), map ? `${map.uuid}.${map.version}.${map.image && map.image.width}.${map.repeat.x}.${map.repeat.y}` : '',
      src.gradEnabled ? [src.gradA, src.gradB, src.gradAng, src.gradAmt].join() : ''].join('|');
    return { color: m.color, map, uv, gradient, sig };
  }
  const scaleOf = e => {
    e.mesh.updateWorldMatrix(true, false);
    const s = new THREE.Vector3();
    e.mesh.matrixWorld.decompose(new THREE.Vector3(), new THREE.Quaternion(), s);
    return s.set(Math.abs(s.x), Math.abs(s.y), Math.abs(s.z));
  };
  const downOf = e => {
    const q = new THREE.Quaternion();
    e.mesh.matrixWorld.decompose(new THREE.Vector3(), q, new THREE.Vector3());
    return new THREE.Vector3(0, -1, 0).applyQuaternion(q.invert());
  };

  // Una copia de Simetria o Clonador lleva el pelaje de su original.
  function furOf(e) {
    const src = ctx.sourceOf(e);
    if (!src) return e.fur ? { fur: e.fur, marks: e.fur.marks || [] } : null;
    if (!src.fur) return null;
    let marks = src.fur.marks || [];
    const parent = sceneObjects.get(e.parentId);
    if (e.isMirrorOf != null && parent && parent.symAxis) {
      const ax = { x: 0, y: 1, z: 2 }[parent.symAxis] || 0;
      marks = marks.map(m => m.map((v, i) => (i === ax ? -v : v)));
    }
    return { fur: src.fur, marks };
  }

  // La piel sin doblar (de ahi salen los pelos) y la que se esta viendo.
  function skinOf(e) {
    const shown = e.mesh.geometry;
    if (!e._rig) return { rest: shown, shown };
    const rest = new THREE.BufferGeometry();
    rest.setAttribute('position', new THREE.BufferAttribute(e._rig.rest.position, 3));
    rest.setAttribute('normal', new THREE.BufferAttribute(e._rig.rest.normal, 3));
    rest.setIndex(shown.index);
    if (shown.attributes.uv) rest.setAttribute('uv', shown.attributes.uv);
    return { rest, shown };
  }

  function shapeSig(geo) {
    const a = geo.attributes.position.array, step = Math.max(1, Math.floor(a.length / 97));
    let h = 0;
    for (let i = 0; i < a.length; i += step) h = (h * 31 + Math.round(a[i] * 50)) | 0;
    return `${a.length}:${geo.index ? geo.index.count : 0}:${h}`;
  }

  function drop(id) {
    const it = items.get(id);
    if (!it) return;
    group.remove(it.mesh);
    it.mesh.geometry.dispose();
    it.mesh.material.dispose();
    items.delete(id);
  }

  const shownInTree = e => {
    if (ctx.isHidden(e)) return false;
    for (let o = e.mesh; o; o = o.parent) if (!o.visible) return false;
    return true;
  };

  // Arma o mueve los pelos que hagan falta.
  function update(force = false) {
    const editing = ctx.editing();
    items.forEach((it, id) => { if (!sceneObjects.has(id)) drop(id); });
    const now = performance.now();
    sceneObjects.forEach((e, id) => {
      if (!e.mesh.isMesh) return;
      const own = furOf(e);
      if (!own || editing || !e.mesh.geometry.attributes.position) { drop(id); return; }
      let it = items.get(id);
      if (!shownInTree(e)) { if (it) it.mesh.visible = false; return; }
      const fur = own.fur, s = scaleOf(e);
      const { rest, shown } = skinOf(e);
      const down = fur.fall > 0 ? downOf(e) : new THREE.Vector3(0, -1, 0);
      const look = fur.pattern === 'pieza' ? lookOf(e, rest.attributes.uv) : null;
      const sig = JSON.stringify([fur.len, fur.count, fur.fluff, fur.fall, fur.curl, fur.clump, fur.thick, fur.color, fur.color2, fur.tip, fur.pattern, fur.shine, look && look.sig, fur.seed, own.marks,
        s.toArray().map(v => v.toFixed(3)), down.toArray().map(v => Math.round(v * 12)), shapeSig(rest)]);
      // mientras se arrastra no se rearma (va pegado a la pieza igual)
      if (!it || (it.sig !== sig && (force || (!ctx.dragging() && now - it.at > 90)))) {
        const built = buildFur(rest, s, down, fur, own.marks, look);
        if (!built) { drop(id); return; }
        if (!it) {
          const mesh = new THREE.Mesh(built.geometry);
          mesh.matrixAutoUpdate = false;
          mesh.receiveShadow = true;
          mesh.raycast = () => {};
          group.add(mesh);
          it = { mesh };
          items.set(id, it);
        } else {
          it.mesh.geometry.dispose();
          it.mesh.geometry = built.geometry;
        }
        Object.assign(it, { built, sig, at: now, poseSig: null, restPos: null, reps: clusterHairs(built), shine: null });
      }
      it.mesh.visible = true;
      if (it.shine !== (fur.shine || 0)) {
        if (it.uniforms) it.mesh.material.dispose();
        const made = swayMaterial(materialFor(fur.shine), 1);
        it.mesh.material = made.material;
        it.uniforms = made.uniforms;
        it.shine = fur.shine || 0;
      }
      it.sway = fur.sway != null ? fur.sway : 0.5;
      it.len = fur.len;
      if (e._rig) {
        const poseSig = `${shown.uuid}:${shown.attributes.position.version}`;
        if (it.poseSig !== poseSig) {
          const g = it.built.geometry;
          if (!it.restPos) {
            it.restPos = g.attributes.position.array.slice();
            it.restNor = g.attributes.normal.array.slice();
          }
          followSkin(it.built, shown, s, it.restPos, it.restNor);
          it.mesh.frustumCulled = false;
          it.poseSig = poseSig;
        }
      }
    });
  }

  // Justo antes de dibujar: cada pelaje en el lugar de su pieza, y se mece.
  let last = 0;
  function sync(step) {
    const now = performance.now();
    const dt = step != null ? step : Math.min(0.05, last ? (now - last) / 1000 : 0);
    last = now;
    follow();
    items.forEach((it, id) => {
      const e = sceneObjects.get(id);
      if (!e) return;
      e.mesh.updateWorldMatrix(true, false);
      it.mesh.matrix.copy(e.mesh.matrixWorld);
      it.mesh.matrixWorld.copy(e.mesh.matrixWorld);
      it.mesh.matrixWorldNeedsUpdate = true;
      if (it.uniforms) swing(it, it.mesh, it.reps, it.uniforms, it.sway, it.len * 1.1, dt);
    });
    sceneObjects.forEach(e => { if (e.kind === 'hair' && e.visible) swingLock(e, dt); });
  }

  // ---------- mechones dibujados: pegados a su pieza, y se mecen ----------
  const tri = new THREE.Triangle(), near = new THREE.Vector3();
  function nearestPiece(point) {
    let found = null, best = 8; // mm
    const box = new THREE.Box3();
    sceneObjects.forEach(e => {
      if (!e.mesh.isMesh || e.mesh.material.visible === false || ['hair', 'spline', 'decal'].includes(e.kind)) return;
      const geo = e.mesh.geometry, P = geo.attributes.position;
      if (!P) return;
      if (!geo.boundingBox) geo.computeBoundingBox();
      e.mesh.updateWorldMatrix(true, false);
      if (box.copy(geo.boundingBox).applyMatrix4(e.mesh.matrixWorld).distanceToPoint(point) > best) return;
      const I = geo.index, n = I ? I.count : P.count;
      for (let t = 0; t + 2 < n; t += 3) {
        [tri.a, tri.b, tri.c].forEach((v, k) => v.fromBufferAttribute(P, I ? I.getX(t + k) : t + k).applyMatrix4(e.mesh.matrixWorld));
        const d = tri.closestPointToPoint(point, near).distanceTo(point);
        if (d < best) { best = d; found = e.id; }
      }
    });
    return found;
  }

  const same = (a, b) => a.elements.every((v, i) => Math.abs(v - b.elements[i]) < 2e-3);
  // Cuanto se movio la piel (por los huesos) donde nace el mechon.
  function boneMove(host, bone) {
    const rig = ctx.rig(host);
    return rig && bone >= 0 ? rig.matrix(bone) : new THREE.Matrix4();
  }
  function boneNear(host, point) {
    const rig = ctx.rig(host);
    if (!rig) return -1;
    let best = 0, d = Infinity;
    for (let k = 0; k < rig.count; k++) {
      const q = rig.distance(k, point.clone().applyMatrix4(rig.matrix(k).invert()));
      if (q < d) { d = q; best = k; }
    }
    return best;
  }

  function follow() {
    sceneObjects.forEach(e => {
      if (e.kind !== 'hair') return;
      e.mesh.updateWorldMatrix(true, false);
      // los de antes (y los nuevos) se pegan a la pieza donde nacen
      if (e.hairHost === undefined) e.hairHost = nearestPiece(new THREE.Vector3().setFromMatrixPosition(e.mesh.matrixWorld));
      const host = e.hairHost != null && sceneObjects.get(e.hairHost);
      if (!host) return;
      host.mesh.updateWorldMatrix(true, false);
      let f = e._follow;
      const rigged = !!ctx.rig(host);
      // primera vez, o si movieron el mechon a mano: se anota donde va
      if (!f || f.host !== host || f.rigged !== rigged || !same(e.mesh.matrixWorld, f.last)) {
        const moved = f && f.host === host && f.rigged === rigged;
        const bone = moved ? f.bone : boneNear(host, new THREE.Vector3().setFromMatrixPosition(e.mesh.matrixWorld));
        const rest = host.mesh.matrixWorld.clone().invert()
          .multiply(boneMove(host, bone).invert()).multiply(e.mesh.matrixWorld);
        // al entrar o salir de los huesos vale lo ya anotado
        const keep = f && f.host === host && f.rigged !== rigged && same(e.mesh.matrixWorld, f.last);
        f = e._follow = { host, rigged, bone, rest: keep ? f.rest : rest, last: e.mesh.matrixWorld.clone() };
        if (!keep) return;
      }
      const want = boneMove(host, f.bone).multiply(host.mesh.matrixWorld).multiply(f.rest);
      if (same(want, e.mesh.matrixWorld)) return;
      const parent = e.mesh.parent;
      parent.updateWorldMatrix(true, false);
      parent.matrixWorld.clone().invert().multiply(want).decompose(e.mesh.position, e.mesh.quaternion, e.mesh.scale);
      e.mesh.updateWorldMatrix(false, false);
      f.last.copy(e.mesh.matrixWorld);
    });
  }

  function swingLock(e, dt) {
    const geo = e.mesh.geometry, material = e.mesh.material;
    if (!geo.attributes.position || !material || Array.isArray(material)) return;
    if (!geo.userData.tip) {
      const P = geo.attributes.position, v = new THREE.Vector3();
      let max = 0, tip = 0;
      const far = new Float32Array(P.count);
      for (let i = 0; i < P.count; i++) {
        far[i] = v.fromBufferAttribute(P, i).length(); // el mechon nace en su origen
        if (far[i] > max) { max = far[i]; tip = i; }
      }
      geo.setAttribute('aLag', new THREE.BufferAttribute(new Float32Array(P.count), 1));
      geo.setAttribute('aBend', new THREE.BufferAttribute(far.map(d => (d / (max || 1)) ** 2), 1));
      geo.userData.tip = { vertex: tip, length: max };
    }
    let st = material.userData.sway;
    if (!st || !st.uniforms) {
      const uniforms = { uLag: { value: Array.from({ length: CLUSTERS }, () => new THREE.Vector3()) }, uHug: { value: 0 } };
      patchSway(material, uniforms);
      st = {};
      // fuera de userData al copiar: no es parte del material guardado
      Object.defineProperty(material.userData, 'sway', { value: { uniforms, state: st }, configurable: true, writable: true });
      st = material.userData.sway;
    }
    e.mesh.updateWorldMatrix(true, false);
    swing(st.state, e.mesh, [geo.userData.tip.vertex], st.uniforms, 0.55, geo.userData.tip.length * 0.45, dt);
  }

  // ---------- ponerlo y ajustarlo ----------
  const targets = () => ctx.targets().filter(e => e.mesh.isMesh && e.mesh.geometry.attributes.position);
  const furred = () => targets().filter(e => e.fur);
  const sizeOf = e => {
    const g = e.mesh.geometry;
    g.computeBoundingBox();
    const b = g.boundingBox.getSize(new THREE.Vector3()).multiply(scaleOf(e));
    return Math.max(b.x, b.y, b.z);
  };

  function setStyle(key) {
    let list = targets();
    if (!list.length) { toast('Primero elige la pieza que quieres peluda.', 'info'); return; }
    // al vestir un mono entero, los ojos, la nariz y la boca quedan sin pelo
    if (list.length > 1) list = list.filter(e => e.fur || !/^(ojo|pupila|nariz|boca|diente|lengua)/i.test(e.name || ''));
    const st = FUR_STYLES[key];
    // En un mono de varias piezas: mismo largo y la cantidad repartida segun tamaño
    const size = Math.max(...list.map(sizeOf));
    const len = Math.round(Math.max(1.5, size * st.lenK) * 10) / 10;
    const areas = list.map(e => surfaceArea(e.mesh.geometry, scaleOf(e)));
    const total = st.count * Math.min(2.2, list.length);
    const sum = areas.reduce((a, b) => a + b, 0) || 1;
    list.forEach((e, i) => {
      const old = e.fur || {};
      e.fur = {
        style: key,
        len,
        count: list.length === 1 ? st.count : Math.round(Math.max(500, total * areas[i] / sum)),
        fluff: st.fluff, fall: st.fall, curl: st.curl, clump: st.clump, thick: st.thick,
        color: old.color || '#' + ctx.colorOf(e).getHexString(),
        color2: old.color2 || null,
        tip: old.tip || null,
        pattern: old.pattern || 'pieza',
        shine: old.shine != null ? old.shine : 0.45,
        sway: old.sway != null ? old.sway : 0.5,
        seed: old.seed || 1 + Math.floor(Math.random() * 1e6),
        marks: old.marks || []
      };
    });
    ctx.pushHistory();
    refresh();
  }

  function change(apply, save) {
    furred().forEach(e => { e.fur = { ...e.fur }; apply(e.fur); });
    if (save) ctx.pushHistory();
    else refresh(true);
  }

  function setColor(key) {
    const c = FUR_COLORS[key];
    if (!furred().length) setStyle('peluche');
    change(f => {
      f.pattern = c.pattern;
      f.colorKey = key;
      if (c.color) f.color = c.color;
      f.color2 = c.color2 || null;
      f.tip = c.tip || null;
    }, true);
    refresh();
  }

  // ---------- pincel para quitar o devolver pelo ----------
  let brush = null; // 'quitar' | 'devolver'
  let stroke = null;
  const prefs = { size: 0, both: true };
  const ray = new THREE.Raycaster();

  const chip = document.createElement('div');
  chip.id = 'furChip';
  chip.innerHTML = '<span></span><button type="button">✓ Listo</button>';
  wrap.appendChild(chip);
  chip.querySelector('button').addEventListener('click', () => setBrush(null));
  chip.addEventListener('pointerdown', e => e.stopPropagation());

  function setBrush(mode) {
    if (mode && !furred().length) { toast('Ponle pelaje a la pieza primero.', 'info'); return; }
    brush = brush === mode ? null : mode;
    if (brush) {
      ctx.beginBrush();
      if (!prefs.size) prefs.size = Math.round(Math.max(3, Math.max(...furred().map(sizeOf)) * 0.09));
    } else ctx.endBrush();
    chip.style.display = brush ? 'flex' : 'none';
    chip.querySelector('span').textContent = brush === 'quitar' ? '✂️ Pasa el lápiz donde NO quieres pelo' : '🖌️ Pasa el lápiz donde vuelve el pelo';
    refresh();
  }

  function paintAt(ev) {
    const { cam, rect } = ctx.view();
    const box = wrap.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2((ev.clientX - box.left - rect.x) / rect.w * 2 - 1, 1 - (ev.clientY - box.top - rect.y) / rect.h * 2), cam);
    const list = furred();
    const hit = ray.intersectObjects(list.map(e => e.mesh), false)[0];
    if (!hit) return false;
    const e = list.find(x => x.mesh === hit.object);
    // el punto en la piel sin doblar
    const point = e.mesh.worldToLocal(hit.point.clone());
    if (e._rig && hit.face) {
      const shown = e.mesh.geometry.attributes.position, rest = new THREE.BufferAttribute(e._rig.rest.position, 3);
      const corners = [hit.face.a, hit.face.b, hit.face.c];
      const w = THREE.Triangle.getBarycoord(point, ...corners.map(i => new THREE.Vector3().fromBufferAttribute(shown, i)), new THREE.Vector3());
      if (w) {
        point.set(0, 0, 0);
        [w.x, w.y, w.z].forEach((k, i) => point.addScaledVector(new THREE.Vector3().fromBufferAttribute(rest, corners[i]), k));
      }
    }
    const back = brush === 'devolver' ? 1 : 0;
    const s = scaleOf(e);
    const marks = e.fur.marks || [];
    const r = prefs.size;
    const add = p => {
      const near = stroke.last.some(q => Math.hypot((q[0] - p.x) * s.x, (q[1] - p.y) * s.y, (q[2] - p.z) * s.z) < r * 0.4);
      if (near) return;
      const m = [+p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2), r, back];
      stroke.last.push(m);
      marks.push(m);
      stroke.painted = true;
    };
    add(point);
    if (prefs.both && Math.abs(point.x * s.x) > r * 0.3) add(point.clone().setX(-point.x));
    e.fur = { ...e.fur, marks: marks.slice() };
    return true;
  }

  wrap.addEventListener('pointerdown', ev => {
    if (!brush || ev.target !== canvas || ev.button > 0 || !ev.isPrimary) return;
    stroke = { id: ev.pointerId, last: [], painted: false };
    if (!paintAt(ev)) { stroke = null; return; } // fuera de la pieza se gira la vista
    ev.stopPropagation();
    ev.preventDefault();
    ctx.holdView(true);
  }, { capture: true });
  window.addEventListener('pointermove', ev => { if (stroke && ev.pointerId === stroke.id) paintAt(ev); });
  const endStroke = ev => {
    if (!stroke || ev.pointerId !== stroke.id) return;
    const painted = stroke.painted;
    stroke = null;
    ctx.holdView(false);
    if (painted) ctx.pushHistory();
  };
  window.addEventListener('pointerup', endStroke);
  window.addEventListener('pointercancel', endStroke);

  // ---------- panel ----------
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const section = document.createElement('div');
  section.id = 'furSection';
  section.className = 'prop-section-block prop-cat-material';
  const slider = (key, label, min, max, step) =>
    `<label class="fur-row"><span>${label}</span><input type="range" data-k="${key}" min="${min}" max="${max}" step="${step}"></label>`;
  section.innerHTML = `
    <div class="prop-section-header"><span>🧸 Pelaje</span><span class="prop-section-caret">▼</span></div>
    <div class="prop-group">
      <div class="fur-grid">${Object.entries(FUR_STYLES).map(([k, st]) =>
        `<button type="button" class="fur-style" data-style="${k}"><img alt="" src="${thumbnail(k)}"><span>${st.label}</span></button>`).join('')}</div>
      <div class="fur-note" data-off>Toca un dibujo para ponerle pelo a lo que tienes elegido.</div>
      <div class="fur-grid fur-colors">${Object.entries(FUR_COLORS).map(([k, c]) =>
        `<button type="button" class="fur-style" data-color="${k}"><i style="background:${swatch(c)}"></i><span>${c.label}</span></button>`).join('')}</div>
      <div data-on style="display:flex; flex-direction:column; gap:8px;">
        ${slider('len', 'Largo', 1, 120, 0.5)}
        ${slider('count', 'Cantidad', 1000, 40000, 500)}
        ${slider('fluff', 'Esponjoso', 0, 1, 0.05)}
        ${slider('shine', 'Brillo', 0, 1, 0.05)}
        ${slider('fall', 'Gravedad', 0, 1, 0.05)}
        ${slider('sway', 'Movimiento', 0, 1, 0.05)}
        <label class="fur-row"><span>Color</span><input type="color" data-c="color"><span style="margin-left:8px;">Puntas</span><input type="color" data-c="tip"></label>
        <div class="fur-buttons">
          <button type="button" data-brush="quitar">✂️ Quitar donde pinte</button>
          <button type="button" data-brush="devolver">🖌️ Devolver</button>
          <button type="button" data-act="none">✖ Sin pelo</button>
        </div>
        <details>
          <summary>Más opciones</summary>
          <div style="display:flex; flex-direction:column; gap:8px; padding-top:6px;">
            ${slider('curl', 'Rulos', 0, 1, 0.05)}
            ${slider('clump', 'Mechones', 0, 1, 0.05)}
            ${slider('thick', 'Grosor', 0.3, 2.5, 0.05)}
            <label class="fur-row"><span>Pincel (mm)</span><input type="range" data-p="size" min="2" max="80" step="1"></label>
            <label class="fur-row"><input type="checkbox" data-p="both" checked> Pintar los dos lados</label>
            <div class="fur-buttons"><button type="button" data-act="seed">🎲 Peinar distinto</button><button type="button" data-act="fill">Pelo en todo de nuevo</button></div>
          </div>
        </details>
        <div class="fur-note">El color de la pieza es la piel que se ve donde quitas pelo. Se ve en ✨ Render y sale en GLB (no en FBX ni OBJ).</div>
      </div>
    </div>`;
  panelAfter.after(section);
  section.querySelector('.prop-section-header').addEventListener('click', () => section.classList.toggle('collapsed'));

  section.querySelectorAll('[data-style]').forEach(b => b.addEventListener('click', () => setStyle(b.dataset.style)));
  section.querySelectorAll('[data-color]').forEach(b => b.addEventListener('click', () => setColor(b.dataset.color)));
  section.querySelectorAll('[data-k]').forEach(input => {
    const k = input.dataset.k;
    const set = save => {
      const v = parseFloat(input.value);
      change(f => {
        if (k !== 'count' || furred().length === 1) f[k] = v;
        else f[k] = Math.max(500, Math.round(v * f.count / (input._from || f.count)));
      }, save);
      if (k === 'count') input._from = save ? null : v;
    };
    input.addEventListener('pointerdown', () => { if (k === 'count') input._from = +input.value; });
    input.addEventListener('input', () => set(false));
    input.addEventListener('change', () => set(true));
  });
  section.querySelectorAll('[data-c]').forEach(input => {
    const set = save => change(f => {
      f[input.dataset.c] = input.value;
      // elegir un color suelta el "de la pieza" y el arcoiris
      if (f.pattern === 'pieza' || f.pattern === 'arco' || input.dataset.c === 'tip') f.pattern = 'liso';
      delete f.colorKey;
    }, save);
    input.addEventListener('input', () => set(false));
    input.addEventListener('change', () => set(true));
  });
  section.querySelectorAll('[data-brush]').forEach(b => b.addEventListener('click', () => setBrush(b.dataset.brush)));
  section.querySelector('[data-p="size"]').addEventListener('input', ev => { prefs.size = +ev.target.value; });
  section.querySelector('[data-p="both"]').addEventListener('change', ev => { prefs.both = ev.target.checked; });
  section.querySelector('[data-act="seed"]').addEventListener('click', () => change(f => { f.seed = 1 + Math.floor(Math.random() * 1e6); }, true));
  section.querySelector('[data-act="fill"]').addEventListener('click', () => change(f => { f.marks = []; }, true));
  section.querySelector('[data-act="none"]').addEventListener('click', () => {
    if (brush) setBrush(null);
    targets().forEach(e => { delete e.fur; });
    ctx.pushHistory();
    refresh();
  });

  // Pone el panel al dia con lo elegido.
  function refresh(quiet = false) {
    const list = targets();
    section.style.display = list.length ? '' : 'none';
    const first = list.find(e => e.fur);
    section.querySelector('[data-on]').style.display = first ? 'flex' : 'none';
    section.querySelector('[data-off]').style.display = first ? 'none' : '';
    section.querySelectorAll('[data-style]').forEach(b => b.classList.toggle('active', !!first && first.fur.style === b.dataset.style));
    section.querySelectorAll('[data-brush]').forEach(b => b.classList.toggle('active', brush === b.dataset.brush));
    const colorKey = first && (first.fur.pattern === 'pieza' ? 'pieza' : first.fur.colorKey);
    section.querySelectorAll('[data-color]').forEach(b => b.classList.toggle('active', colorKey === b.dataset.color));
    if (!first || quiet) return;
    section.querySelectorAll('[data-k]').forEach(i => { if (i !== document.activeElement || i.type !== 'range') i.value = first.fur[i.dataset.k] != null ? first.fur[i.dataset.k] : 0.5; });
    section.querySelector('[data-c="color"]').value = first.fur.color;
    section.querySelector('[data-c="tip"]').value = first.fur.tip || '#' + new THREE.Color(first.fur.color).lerp(new THREE.Color(1, 1, 1), 0.16).getHexString();
    section.querySelector('[data-p="size"]').value = prefs.size || 12;
  }

  // Para exportar GLB: los pelos como piezas mas (con los mismos huesos).
  const skins = new Map();
  function exportEntries(objects) {
    const out = [];
    skins.clear();
    objects.forEach(([id, host]) => {
      const own = host.mesh.isMesh && host.visible && furOf(host);
      if (!own) return;
      const s = scaleOf(host);
      const skin = ctx.skinForExport(host);
      const source = skin ? skin.geometry : host.mesh.geometry;
      const look = own.fur.pattern === 'pieza' ? lookOf(host, host.mesh.geometry.attributes.uv && source.attributes.position.count === host.mesh.geometry.attributes.position.count ? host.mesh.geometry.attributes.uv : source.attributes.uv) : null;
      // el archivo lleva menos pelos, algo mas gruesos: pesa bastante menos
      const light = { ...own.fur, count: own.fur.count * 0.6, thick: (own.fur.thick || 1) * 1.3 };
      const built = buildFur(source, s, downOf(host), light, own.marks, look);
      if (!built) return;
      const mesh = new THREE.Mesh(built.geometry, materialFor(own.fur.shine));
      host.mesh.updateWorldMatrix(true, false);
      mesh.matrixAutoUpdate = false;
      mesh.matrix.copy(host.mesh.matrixWorld);
      mesh.matrixWorld.copy(host.mesh.matrixWorld);
      mesh.updateMatrixWorld = () => {};
      const entry = { id: `${id}-pelo`, kind: 'fur', visible: true, mesh, host };
      if (skin) {
        const verts = built.geometry.attributes.position.count;
        const index = new Uint16Array(verts * 4), weight = new Float32Array(verts * 4);
        for (let h = 0; h < built.hairs; h++) {
          const wa = built.bary[h * 2], wb = built.bary[h * 2 + 1], wc = 1 - wa - wb;
          const root = built.tri[h * 3 + (wa >= wb && wa >= wc ? 0 : wb >= wc ? 1 : 2)];
          for (let k = 0; k < built.perHair; k++) {
            for (let j = 0; j < 4; j++) {
              index[(h * built.perHair + k) * 4 + j] = skin.index[root * 4 + j];
              weight[(h * built.perHair + k) * 4 + j] = skin.weight[root * 4 + j];
            }
          }
        }
        skins.set(entry.id, { geometry: built.geometry, index, weight, rig: skin.rig, matrix: skin.matrix });
      }
      out.push([entry.id, entry]);
    });
    return out;
  }

  refresh();
  return {
    update, sync, follow, refresh, exportEntries,
    boneOf: e => (e._follow ? e._follow.bone : -1),
    exportSkin: entry => skins.get(entry.id) || null,
    painting: () => !!brush,
    stopPainting: () => { if (brush) setBrush(null); }
  };
}
