// Unir en una sola (como el Remesh de Blender): cada pieza se convierte en un
// campo de distancias sobre una rejilla, se juntan y se saca una piel nueva,
// cerrada y pareja, lista para esculpir, ponerle pelaje y huesos.

const MAX_TRIS = 56000; // bajo el limite del Esculpir

// Distancia al cuadrado de un punto a un triangulo (Ericson).
function dist2(px, py, pz, t) {
  const [ax, ay, az, bx, by, bz, cx, cy, cz] = t;
  const abx = bx - ax, aby = by - ay, abz = bz - az, acx = cx - ax, acy = cy - ay, acz = cz - az;
  const apx = px - ax, apy = py - ay, apz = pz - az;
  const d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz;
  let v = 0, w = 0;
  if (!(d1 <= 0 && d2 <= 0)) {
    const bpx = px - bx, bpy = py - by, bpz = pz - bz;
    const d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz;
    const cpx = px - cx, cpy = py - cy, cpz = pz - cz;
    const d5 = abx * cpx + aby * cpy + abz * cpz, d6 = acx * cpx + acy * cpy + acz * cpz;
    const vc = d1 * d4 - d3 * d2, vb = d5 * d2 - d1 * d6, va = d3 * d6 - d5 * d4;
    if (d3 >= 0 && d4 <= d3) v = 1;
    else if (d6 >= 0 && d5 <= d6) w = 1;
    else if (vc <= 0 && d1 >= 0 && d3 <= 0) v = d1 / (d1 - d3);
    else if (vb <= 0 && d2 >= 0 && d6 <= 0) w = d2 / (d2 - d6);
    else if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { w = (d4 - d3) / ((d4 - d3) + (d5 - d6)); v = 1 - w; }
    else { const s = 1 / (va + vb + vc || 1); v = vb * s; w = vc * s; }
  }
  const x = apx - abx * v - acx * w, y = apy - aby * v - acy * w, z = apz - abz * v - acz * w;
  return x * x + y * y + z * z;
}

const triangles = (piece) => {
  const P = piece.positions, I = piece.index, n = I ? I.length : P.length / 3, out = [];
  for (let i = 0; i + 2 < n; i += 3) {
    const t = [];
    for (let k = 0; k < 3; k++) { const v = (I ? I[i + k] : i + k) * 3; t.push(P[v], P[v + 1], P[v + 2]); }
    out.push(t);
  }
  return out;
};

const triArea = (t) => {
  const ux = t[3] - t[0], uy = t[4] - t[1], uz = t[5] - t[2], vx = t[6] - t[0], vy = t[7] - t[1], vz = t[8] - t[2];
  return Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
};

export const surfaceOf = (piece) => triangles(piece).reduce((a, t) => a + triArea(t), 0);

/**
 * pieces: [{ positions (mm, en el mundo), index }]. target: triangulos
 * buscados. blend: redondear las uniones.
 */
export function remesh(pieces, { target = 26000, blend = true } = {}) {
  const tris = pieces.map(triangles);
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  let area = 0;
  tris.forEach(list => list.forEach(t => {
    area += triArea(t);
    for (let i = 0; i < 9; i++) { min[i % 3] = Math.min(min[i % 3], t[i]); max[i % 3] = Math.max(max[i % 3], t[i]); }
  }));
  if (!area) return null;
  const vol = max.reduce((a, v, i) => a * (v - min[i] + 1), 1);
  let h = Math.max(Math.sqrt(2.3 * area / target), Math.cbrt(vol / 4e6), 0.2);
  let out = build(tris, min, max, h, blend);
  for (let i = 0; i < 3 && out.index.length / 3 > MAX_TRIS; i++) out = build(tris, min, max, h *= 1.2, blend);
  return out;
}

function build(tris, min, max, h, blend) {
  const k = blend ? h * 3 : 0, band = h * 2 + k;
  const origin = min.map(v => v - band - h);
  const [nx, ny, nz] = max.map((v, i) => Math.ceil((v + band + h - origin[i]) / h) + 1);
  const at = (i, j, l) => i + nx * (j + ny * l);
  const field = new Float32Array(nx * ny * nz).fill(band);
  let empty = 0;

  tris.forEach(list => {
    const near = new Float32Array(field.length).fill(band * band);
    const rows = new Map(); // fila (j, l) -> cruces [x, sentido]
    // las filas van apenas corridas para no pasar justo por una arista
    const jy = h * 1.37e-3, jz = h * 2.11e-3;
    for (const t of list) {
      const lo = [0, 1, 2].map(a => Math.min(t[a], t[a + 3], t[a + 6])), hi = [0, 1, 2].map(a => Math.max(t[a], t[a + 3], t[a + 6]));
      const from = lo.map((v, a) => Math.max(0, Math.floor((v - band - origin[a]) / h)));
      const to = hi.map((v, a) => Math.min([nx, ny, nz][a] - 1, Math.ceil((v + band - origin[a]) / h)));
      for (let l = from[2]; l <= to[2]; l++) for (let j = from[1]; j <= to[1]; j++) for (let i = from[0]; i <= to[0]; i++) {
        const c = at(i, j, l), d = dist2(origin[0] + i * h, origin[1] + j * h, origin[2] + l * h, t);
        if (d < near[c]) near[c] = d;
      }
      const det = (t[4] - t[1]) * (t[8] - t[2]) - (t[5] - t[2]) * (t[7] - t[1]);
      if (Math.abs(det) < 1e-12) continue;
      for (let l = Math.ceil((lo[2] - origin[2] - jz) / h); origin[2] + l * h + jz <= hi[2]; l++) {
        for (let j = Math.ceil((lo[1] - origin[1] - jy) / h); origin[1] + j * h + jy <= hi[1]; j++) {
          const y = origin[1] + j * h + jy - t[1], z = origin[2] + l * h + jz - t[2];
          const u = (y * (t[8] - t[2]) - z * (t[7] - t[1])) / det, v = (z * (t[4] - t[1]) - y * (t[5] - t[2])) / det;
          if (u < 0 || v < 0 || u + v > 1) continue;
          const key = j + ny * l;
          if (!rows.has(key)) rows.set(key, []);
          rows.get(key).push([t[0] + u * (t[3] - t[0]) + v * (t[6] - t[0]), Math.sign(det)]);
        }
      }
    }
    const inside = new Uint8Array(field.length);
    let filled = 0;
    rows.forEach((hits, key) => {
      hits.sort((a, b) => a[0] - b[0]);
      let wind = 0, p = 0;
      for (let i = 0; i < nx; i++) {
        const x = origin[0] + i * h;
        while (p < hits.length && hits[p][0] < x) wind += hits[p++][1];
        if (wind !== 0) { inside[i + nx * key] = 1; filled++; }
      }
    });
    if (!filled) empty++;
    for (let c = 0; c < field.length; c++) {
      let d = Math.sqrt(near[c]);
      if (inside[c]) d = -d;
      const f = field[c];
      if (!k) { if (d < f) field[c] = d; continue; }
      const m = Math.max(k - Math.abs(f - d), 0) / k;
      field[c] = Math.min(f, d) - m * m * k / 4;
    }
  });

  // Red de superficie: un vertice por celda que cruza la piel.
  const cell = new Int32Array(field.length).fill(-1), pos = [], index = [];
  const corner = [0, 1, 2, 3, 4, 5, 6, 7].map(c => [c & 1, (c >> 1) & 1, (c >> 2) & 1]);
  const edges = [];
  for (let a = 0; a < 8; a++) for (const bit of [1, 2, 4]) if (!(a & bit)) edges.push([a, a | bit]);
  const val = new Float32Array(8);
  for (let l = 0; l < nz - 1; l++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let mask = 0;
    for (let c = 0; c < 8; c++) { val[c] = field[at(i + corner[c][0], j + corner[c][1], l + corner[c][2])]; if (val[c] < 0) mask++; }
    if (mask === 0 || mask === 8) continue;
    let x = 0, y = 0, z = 0, n = 0;
    for (const [a, b] of edges) {
      if ((val[a] < 0) === (val[b] < 0)) continue;
      const s = val[a] / (val[a] - val[b]);
      x += corner[a][0] + (corner[b][0] - corner[a][0]) * s;
      y += corner[a][1] + (corner[b][1] - corner[a][1]) * s;
      z += corner[a][2] + (corner[b][2] - corner[a][2]) * s;
      n++;
    }
    cell[at(i, j, l)] = pos.length / 3;
    pos.push(origin[0] + (i + x / n) * h, origin[1] + (j + y / n) * h, origin[2] + (l + z / n) * h);
  }
  const step = [1, nx, nx * ny];
  for (let l = 1; l < nz - 1; l++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const c = at(i, j, l), here = field[c] < 0;
    for (let a = 0; a < 3; a++) {
      if (here === (field[c + step[a]] < 0)) continue;
      const u = step[(a + 1) % 3], v = step[(a + 2) % 3];
      const q = [cell[c - u - v], cell[c - v], cell[c], cell[c - u]];
      if (!here) q.reverse();
      index.push(q[0], q[1], q[2], q[0], q[2], q[3]);
    }
  }
  smooth(pos, index, 3);
  return { positions: pos, index, voxel: h, empty, parts: countParts(pos.length / 3, index) };
}

// Alisado de Taubin: quita los escalones de la rejilla sin encoger la figura.
function smooth(pos, index, times) {
  const near = Array.from({ length: pos.length / 3 }, () => new Set());
  for (let t = 0; t < index.length; t += 3) {
    for (let e = 0; e < 3; e++) { const a = index[t + e], b = index[t + (e + 1) % 3]; near[a].add(b); near[b].add(a); }
  }
  for (let pass = 0; pass < times * 2; pass++) {
    const f = pass % 2 ? -0.53 : 0.5, old = pos.slice();
    near.forEach((set, i) => {
      if (!set.size) return;
      for (let a = 0; a < 3; a++) {
        let sum = 0;
        set.forEach(j => { sum += old[j * 3 + a]; });
        pos[i * 3 + a] += (sum / set.size - old[i * 3 + a]) * f;
      }
    });
  }
}

function countParts(n, index) {
  const root = Array.from({ length: n }, (_, i) => i);
  const find = (i) => { while (root[i] !== i) i = root[i] = root[root[i]]; return i; };
  for (let t = 0; t < index.length; t += 3) { root[find(index[t])] = find(index[t + 1]); root[find(index[t + 1])] = find(index[t + 2]); }
  return new Set(index.map(find)).size;
}

const LEVELS = [['Poco', 12000], ['Medio', 26000], ['Mucho', 48000]];

/**
 * La ventana y los botones. ctx: { count(): cuantas piezas se unirian,
 * run(opciones), toast(texto, tipo) }.
 */
export function initRemesh(ctx) {
  const style = document.createElement('style');
  style.textContent = `
    #remeshBox { position: fixed; inset: 0; z-index: 80; display: none; align-items: center; justify-content: center; background: rgba(0,0,0,0.45); }
    #remeshBox.open { display: flex; }
    #remeshBox > div { width: min(300px, 92vw); background: #262626; border: 1px solid #444; border-radius: 8px; padding: 14px; color: #ddd;
      font-size: 12px; display: flex; flex-direction: column; gap: 10px; box-shadow: 0 12px 32px rgba(0,0,0,0.6); }
    #remeshBox b { font-size: 13px; }
    #remeshBox p { margin: 0; color: #999; font-size: 11px; line-height: 1.4; }
    #remeshBox label { display: flex; align-items: center; gap: 8px; }
    #remeshBox input[type=range] { flex: 1; }
    #remeshBox .rm-row { display: flex; justify-content: flex-end; gap: 6px; }
    #remeshBox .rm-row button { padding: 7px 14px; }
    #remeshBox .stepper-slider > .stepper { display: none; }
    #multiRemeshBtn { background: #2f4f7a; color: #fff; border: none; border-radius: 3px; padding: 3px 8px; font-size: 10.5px; font-weight: 600; cursor: pointer; }`;
  document.head.appendChild(style);
  const box = document.createElement('div');
  box.id = 'remeshBox';
  box.innerHTML = `<div>
    <b id="remeshTitle"></b>
    <p>Quedan como una sola pieza, con el color de la más grande. Se deshace con Ctrl+Z o la flecha de arriba.</p>
    <label>Detalle <input id="remeshDetail" type="range" min="0" max="2" step="1" value="1"><span id="remeshDetailName">Medio</span></label>
    <label><input id="remeshBlend" type="checkbox" checked> Redondear las uniones</label>
    <div class="rm-row"><button id="remeshNo" class="context-btn">Cancelar</button><button id="remeshGo" class="context-btn active">Unir</button></div>
  </div>`;
  document.body.appendChild(box);
  const $ = (id) => box.querySelector('#' + id);
  const close = () => box.classList.remove('open');
  $('remeshDetail').addEventListener('input', () => { $('remeshDetailName').textContent = LEVELS[$('remeshDetail').value][0]; });
  $('remeshNo').addEventListener('click', close);
  box.addEventListener('click', (e) => { e.stopPropagation(); if (e.target === box) close(); });
  box.addEventListener('keydown', (e) => e.stopPropagation());
  $('remeshGo').addEventListener('click', () => {
    const go = $('remeshGo');
    go.textContent = 'Uniendo…';
    go.disabled = true;
    // un respiro para que se vea el aviso antes de calcular
    setTimeout(() => {
      try { ctx.run({ target: LEVELS[$('remeshDetail').value][1], blend: $('remeshBlend').checked }); }
      catch (err) { console.error(err); ctx.toast('No se pudieron unir estas piezas.', 'error'); }
      go.textContent = 'Unir';
      go.disabled = false;
      close();
    }, 60);
  });

  const open = () => {
    const n = ctx.count();
    if (!n) { ctx.toast('Elige las piezas que quieres unir (en la lista, con Ctrl, o un grupo).', 'info'); return; }
    $('remeshTitle').textContent = n === 1 ? 'Rehacer la malla de esta pieza' : `Unir ${n} piezas en una sola`;
    box.classList.add('open');
  };
  const button = (id, text, cls) => {
    const b = document.createElement('button');
    b.id = id;
    b.type = 'button';
    b.textContent = text;
    if (cls) b.className = cls;
    b.title = 'Funde las piezas elegidas en una sola malla (Remesh)';
    b.addEventListener('click', (e) => { e.stopPropagation(); document.getElementById('sculptMore')?.classList.remove('open'); open(); });
    return b;
  };
  document.getElementById('menuUngroupBtn')?.after(button('menuRemeshBtn', 'Unir en una sola (remallar)'));
  document.getElementById('groupSelectedBtn')?.before(button('multiRemeshBtn', 'Unir en una'));
  document.getElementById('sculptSmoothAll')?.after(button('sculptRemeshBtn', 'Unir o rehacer malla…', 'context-btn'));
  return { open };
}
