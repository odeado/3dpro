// Motor del Esculpir. Trabaja en milimetros (la geometria por su escala), para
// que la brocha sea redonda aunque la figura este estirada. Los vertices que
// ocupan el mismo lugar (cantos de un cubo, costura de una esfera) se mueven
// como uno solo, asi la malla no se abre. No toca el DOM.

export const SCULPT_MAX_TRIS = 80000;
const REFINE = new Set(['push', 'pull', 'clay', 'inflate', 'crease', 'snake']);
const falloff = (t) => t * t * (3 - 2 * t);

export class SculptMesh {
  constructor(geometry, scale) {
    this.geo = geometry;
    this.s = scale.map(v => Math.abs(v) > 1e-9 ? v : 1);
    this.flip = Math.sign(this.s[0] * this.s[1] * this.s[2]);
    const P = geometry.attributes.position, n = P.count;
    this.extra = Object.entries(geometry.attributes)
      .filter(([name]) => name !== 'position' && name !== 'normal')
      .map(([name, a]) => ({ name, size: a.itemSize, Type: a.array.constructor, normalized: a.normalized, data: Array.from(a.array) }));
    this.idx = geometry.index ? Array.from(geometry.index.array) : Array.from({ length: n }, (_, i) => i);
    this.rv2w = [];
    this.pos = [];
    const seen = new Map();
    for (let i = 0; i < n; i++) {
      const x = P.getX(i) * this.s[0], y = P.getY(i) * this.s[1], z = P.getZ(i) * this.s[2];
      const key = Math.round(x * 500) + ',' + Math.round(y * 500) + ',' + Math.round(z * 500);
      let w = seen.get(key);
      if (w === undefined) { w = this.pos.length / 3; seen.set(key, w); this.pos.push(x, y, z); }
      this.rv2w.push(w);
    }
    this.changed = false;
    this.topologyChanged = false;
    this.invalidate();
  }

  get triCount() { return this.idx.length / 3; }
  invalidate() { this._adj = null; this._nor = null; }

  get adj() {
    if (this._adj) return this._adj;
    const adj = Array.from({ length: this.pos.length / 3 }, () => []);
    const add = (a, b) => { if (a !== b && !adj[a].includes(b)) adj[a].push(b); };
    const I = this.idx, W = this.rv2w;
    for (let t = 0; t < I.length; t += 3) {
      const a = W[I[t]], b = W[I[t + 1]], c = W[I[t + 2]];
      add(a, b); add(b, a); add(b, c); add(c, b); add(c, a); add(a, c);
    }
    return (this._adj = adj);
  }

  get nor() {
    if (this._nor) return this._nor;
    const P = this.pos, N = new Float64Array(P.length), I = this.idx, W = this.rv2w;
    for (let t = 0; t < I.length; t += 3) {
      const a = W[I[t]] * 3, b = W[I[t + 1]] * 3, c = W[I[t + 2]] * 3;
      const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2];
      const vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      for (const k of [a, b, c]) { N[k] += nx; N[k + 1] += ny; N[k + 2] += nz; }
    }
    for (let i = 0; i < N.length; i += 3) {
      const l = (Math.hypot(N[i], N[i + 1], N[i + 2]) || 1) * this.flip;
      N[i] /= l; N[i + 1] /= l; N[i + 2] /= l;
    }
    return (this._nor = N);
  }

  /** Vertices dentro de la brocha: [indice, peso, indice, peso...] */
  within(c, R) {
    const P = this.pos, out = [], R2 = R * R;
    for (let i = 0; i < P.length; i += 3) {
      const dx = P[i] - c[0], dy = P[i + 1] - c[1], dz = P[i + 2] - c[2], d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < R2) out.push(i / 3, falloff(1 - Math.sqrt(d2) / R));
    }
    return out;
  }

  /** Centro y direccion media de la superficie bajo la brocha. */
  area(hits) {
    const P = this.pos, N = this.nor, p = [0, 0, 0], n = [0, 0, 0];
    let total = 0;
    for (let k = 0; k < hits.length; k += 2) {
      const i = hits[k] * 3, w = hits[k + 1];
      for (let j = 0; j < 3; j++) { p[j] += P[i + j] * w; n[j] += N[i + j] * w; }
      total += w;
    }
    const l = Math.hypot(n[0], n[1], n[2]) || 1;
    return { p: p.map(v => v / (total || 1)), n: n.map(v => v / l) };
  }

  /** Parte al medio las aristas largas de los triangulos que toca la brocha. */
  refine(centers, R, target) {
    let did = false;
    for (let pass = 0; pass < 5 && this.triCount < SCULPT_MAX_TRIS; pass++) {
      if (!this.refinePass(centers, R, target)) break;
      did = true;
    }
    if (did) { this.changed = this.topologyChanged = true; }
    return did;
  }

  refinePass(centers, R, target) {
    const P = this.pos, I = this.idx, W = this.rv2w, T2 = target * target;
    const N = P.length / 3, key = (a, b) => a < b ? a * 1e7 + b : b * 1e7 + a;
    const split = new Map(); // arista (lugares) -> lugar nuevo
    let budget = SCULPT_MAX_TRIS - this.triCount;
    for (let t = 0; t < I.length && budget > 0; t += 3) {
      const v = [W[I[t]] * 3, W[I[t + 1]] * 3, W[I[t + 2]] * 3];
      // caja del triangulo contra la brocha: un triangulo grande cuenta
      // aunque ninguna de sus puntas quede adentro
      const near = centers.some(c => {
        let d2 = 0;
        for (let j = 0; j < 3; j++) {
          const lo = Math.min(P[v[0] + j], P[v[1] + j], P[v[2] + j]), hi = Math.max(P[v[0] + j], P[v[1] + j], P[v[2] + j]);
          const d = c[j] < lo ? lo - c[j] : (c[j] > hi ? c[j] - hi : 0);
          d2 += d * d;
        }
        return d2 < R * R;
      });
      if (!near) continue;
      for (let e = 0; e < 3; e++) {
        const a = v[e] / 3, b = v[(e + 1) % 3] / 3, k = key(a, b);
        if (split.has(k)) continue;
        const dx = P[a * 3] - P[b * 3], dy = P[a * 3 + 1] - P[b * 3 + 1], dz = P[a * 3 + 2] - P[b * 3 + 2];
        if (dx * dx + dy * dy + dz * dz <= T2) continue;
        split.set(k, -1);
        budget--;
      }
    }
    if (!split.size) return false;
    split.forEach((_, k) => {
      const a = Math.floor(k / 1e7), b = k % 1e7;
      split.set(k, P.length / 3);
      P.push((P[a * 3] + P[b * 3]) / 2, (P[a * 3 + 1] + P[b * 3 + 1]) / 2, (P[a * 3 + 2] + P[b * 3 + 2]) / 2);
    });
    const mids = new Map(); // arista (vertices de dibujo) -> vertice nuevo, respeta costuras de UV
    const mid = (ra, rb) => {
      const w = split.get(key(W[ra], W[rb]));
      if (w === undefined) return null;
      const k = key(ra, rb);
      let m = mids.get(k);
      if (m === undefined) {
        m = W.length;
        W.push(w);
        this.extra.forEach(x => { for (let j = 0; j < x.size; j++) x.data.push((x.data[ra * x.size + j] + x.data[rb * x.size + j]) / 2); });
        mids.set(k, m);
      }
      return m;
    };
    const out = [];
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t], b = I[t + 1], c = I[t + 2];
      const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
      const n = (ab !== null) + (bc !== null) + (ca !== null);
      if (n === 0) out.push(a, b, c);
      else if (n === 3) out.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
      else if (n === 1) {
        if (ab !== null) out.push(a, ab, c, ab, b, c);
        else if (bc !== null) out.push(a, b, bc, a, bc, c);
        else out.push(a, b, ca, ca, b, c);
      } else if (ab !== null && bc !== null) out.push(ab, b, bc, a, ab, bc, a, bc, c);
      else if (bc !== null && ca !== null) out.push(bc, c, ca, b, bc, ca, b, ca, a);
      else out.push(ca, a, ab, c, ca, ab, c, ab, b);
    }
    this.idx = out;
    this.invalidate();
    return true;
  }

  smoothVerts(weights) {
    const P = this.pos, adj = this.adj, moves = [];
    weights.forEach((k, i) => {
      const near = adj[i];
      if (!near.length) return;
      let x = 0, y = 0, z = 0;
      for (const j of near) { x += P[j * 3]; y += P[j * 3 + 1]; z += P[j * 3 + 2]; }
      const c = near.length, f = Math.min(1, k);
      moves.push(i, (x / c - P[i * 3]) * f, (y / c - P[i * 3 + 1]) * f, (z / c - P[i * 3 + 2]) * f);
    });
    for (let m = 0; m < moves.length; m += 4) {
      const i = moves[m] * 3;
      P[i] += moves[m + 1]; P[i + 1] += moves[m + 2]; P[i + 2] += moves[m + 3];
    }
    if (moves.length) { this.changed = true; this._nor = null; }
  }

  /**
   * Un toque de la brocha. centers: puntos en milimetros (dos con simetria),
   * R: radio, k: fuerza de 0 a 1, move: corrimiento de cada centro (Estirar).
   */
  dab(brush, centers, R, k, { invert = false, detail = true, moves = null } = {}) {
    if (detail && REFINE.has(brush)) this.refine(centers, R * 1.15, Math.max(R * 0.14, 0.55));
    const P = this.pos;
    if (brush === 'smooth') {
      const w = new Map();
      centers.forEach(c => { const h = this.within(c, R); for (let i = 0; i < h.length; i += 2) w.set(h[i], Math.max(w.get(h[i]) || 0, h[i + 1] * k)); });
      this.smoothVerts(w);
      return;
    }
    const N = this.nor, sum = new Map(); // lugar -> [dx, dy, dz, pesoTotal, pesoMax]
    const sign = (brush === 'pull') !== invert ? -1 : 1;
    centers.forEach((c, ci) => {
      const h = this.within(c, R);
      if (!h.length) return;
      const area = this.area(h), n = area.n;
      for (let m = 0; m < h.length; m += 2) {
        const i = h[m], w = h[m + 1], x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
        const plane = (o) => (x - area.p[0] - n[0] * o) * n[0] + (y - area.p[1] - n[1] * o) * n[1] + (z - area.p[2] - n[2] * o) * n[2];
        let dx = 0, dy = 0, dz = 0;
        if (brush === 'push' || brush === 'pull') {
          const a = w * R * 0.11 * k * sign;
          dx = n[0] * a; dy = n[1] * a; dz = n[2] * a;
        } else if (brush === 'inflate') {
          const a = w * R * 0.09 * k * sign;
          dx = N[i * 3] * a; dy = N[i * 3 + 1] * a; dz = N[i * 3 + 2] * a;
        } else if (brush === 'clay') {
          // rellena hasta un plano un poco por encima: deja capas parejas
          const d = plane(sign * R * 0.2);
          if (d * sign < 0) { const a = -d * w * k * 0.45; dx = n[0] * a; dy = n[1] * a; dz = n[2] * a; }
        } else if (brush === 'flatten') {
          const a = -plane(0) * w * k * 0.6;
          dx = n[0] * a; dy = n[1] * a; dz = n[2] * a;
        } else if (brush === 'pinch' || brush === 'crease') {
          let tx = c[0] - x, ty = c[1] - y, tz = c[2] - z;
          const along = tx * n[0] + ty * n[1] + tz * n[2];
          tx -= n[0] * along; ty -= n[1] * along; tz -= n[2] * along;
          const q = w * k * (brush === 'pinch' ? 0.2 * (invert ? -1 : 1) : 0.12);
          dx = tx * q; dy = ty * q; dz = tz * q;
          if (brush === 'crease') {
            const a = -w * w * R * 0.09 * k * (invert ? -1 : 1);
            dx += n[0] * a; dy += n[1] * a; dz += n[2] * a;
          }
        } else if (brush === 'snake') {
          dx = moves[ci][0] * w; dy = moves[ci][1] * w; dz = moves[ci][2] * w;
        }
        let e = sum.get(i);
        if (!e) sum.set(i, e = [0, 0, 0, 0, 0]);
        e[0] += dx; e[1] += dy; e[2] += dz; e[3] += w; e[4] = Math.max(e[4], w);
      }
    });
    const relax = new Map();
    sum.forEach((e, i) => {
      // donde se pisan la brocha y su espejo no se empuja el doble
      const f = brush === 'snake' || !e[3] ? 1 : e[4] / e[3];
      P[i * 3] += e[0] * f; P[i * 3 + 1] += e[1] * f; P[i * 3 + 2] += e[2] * f;
      if (brush === 'push' || brush === 'pull' || brush === 'clay' || brush === 'inflate') relax.set(i, e[4] * 0.06);
      else if (brush === 'snake') relax.set(i, e[4] * 0.12);
    });
    if (sum.size) { this.changed = true; this._nor = null; }
    this.smoothVerts(relax);
    // Reparte los vertices sobre la superficie sin aplanarla: los bordes salen parejos.
    if (brush !== 'snake') this.tangentRelax(sum);
  }

  tangentRelax(touched) {
    const P = this.pos, N = this.nor, adj = this.adj, moves = [];
    touched.forEach((e, i) => {
      const near = adj[i];
      if (!near.length) return;
      let x = 0, y = 0, z = 0;
      for (const j of near) { x += P[j * 3]; y += P[j * 3 + 1]; z += P[j * 3 + 2]; }
      let dx = x / near.length - P[i * 3], dy = y / near.length - P[i * 3 + 1], dz = z / near.length - P[i * 3 + 2];
      const out = dx * N[i * 3] + dy * N[i * 3 + 1] + dz * N[i * 3 + 2], f = 0.35 * e[4];
      moves.push(i, (dx - N[i * 3] * out) * f, (dy - N[i * 3 + 1] * out) * f, (dz - N[i * 3 + 2] * out) * f);
    });
    for (let m = 0; m < moves.length; m += 4) {
      const i = moves[m] * 3;
      P[i] += moves[m + 1]; P[i + 1] += moves[m + 2]; P[i + 2] += moves[m + 3];
    }
    if (moves.length) this._nor = null;
  }

  /** Pinta el color de los vertices (rgb lineal) bajo la brocha. */
  paint(centers, R, rgb, alpha, detail) {
    if (detail) this.refine(centers, R * 1.15, Math.max(R * 0.14, 0.55));
    const color = this.extra.find(x => x.name === 'color');
    if (!color) return;
    const P = this.pos, W = this.rv2w;
    for (let i = 0; i < W.length; i++) {
      let w = 0;
      for (const c of centers) {
        const d = Math.hypot(P[W[i] * 3] - c[0], P[W[i] * 3 + 1] - c[1], P[W[i] * 3 + 2] - c[2]);
        if (d < R) w = Math.max(w, Math.min(1, (1 - d / R) / 0.2));
      }
      if (!w) continue;
      for (let j = 0; j < 3; j++) color.data[i * 3 + j] += (rgb[j] - color.data[i * 3 + j]) * w * alpha;
      this.changed = this.colorDirty = true;
    }
  }

  /** Arrastrar: agarra lo que hay bajo la brocha al apoyar y lo lleva. */
  grabStart(centers, R, detail) {
    if (detail) this.refine(centers, R * 1.15, Math.max(R * 0.2, 0.8));
    const w = new Map();
    centers.forEach((c, ci) => {
      const h = this.within(c, R);
      for (let m = 0; m < h.length; m += 2) {
        let e = w.get(h[m]);
        if (!e) w.set(h[m], e = { p: this.pos.slice(h[m] * 3, h[m] * 3 + 3), w: centers.map(() => 0) });
        e.w[ci] = h[m + 1];
      }
    });
    this.grabbed = w;
  }

  grabMove(moves) {
    this.grabbed.forEach((e, i) => {
      const total = e.w.reduce((a, b) => a + b, 0), f = total ? Math.max(...e.w) / total : 0;
      for (let j = 0; j < 3; j++) this.pos[i * 3 + j] = e.p[j] + e.w.reduce((a, w, ci) => a + moves[ci][j] * w, 0) * f;
    });
    if (this.grabbed.size) { this.changed = true; this._nor = null; }
  }

  smoothAll(times = 2, k = 0.5) {
    const all = new Map();
    for (let i = 0; i < this.pos.length / 3; i++) all.set(i, k);
    for (let t = 0; t < times; t++) this.smoothVerts(all);
  }

  /** Vuelca el resultado en la geometria que se dibuja. */
  write(THREE) {
    const geo = this.geo, P = this.pos, W = this.rv2w, n = W.length;
    if (geo.attributes.position.count !== n) {
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    }
    if (this.topologyChanged) {
      this.extra.forEach(x => geo.setAttribute(x.name, new THREE.BufferAttribute(x.Type.from(x.data), x.size, x.normalized)));
      geo.setIndex(this.idx);
      geo.clearGroups();
      this.topologyChanged = false;
    }
    if (this.colorDirty) {
      geo.attributes.color.array.set(this.extra.find(x => x.name === 'color').data);
      geo.attributes.color.needsUpdate = true;
      this.colorDirty = false;
    }
    const out = geo.attributes.position.array;
    for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) out[i * 3 + j] = P[W[i] * 3 + j] / this.s[j];
    geo.attributes.position.needsUpdate = true;
    geo.computeVertexNormals();
    // donde las copias de un vertice miran casi igual (costura) se promedian;
    // en un canto vivo quedan separadas y el canto sigue marcado
    const N = geo.attributes.normal.array, first = new Map();
    const groups = new Map();
    for (let i = 0; i < n; i++) {
      const f = first.get(W[i]);
      if (f === undefined) { first.set(W[i], i); continue; }
      let g = groups.get(W[i]);
      if (!g) groups.set(W[i], g = [f]);
      g.push(i);
    }
    groups.forEach(g => {
      const a = g[0] * 3;
      const soft = g.every(i => N[i * 3] * N[a] + N[i * 3 + 1] * N[a + 1] + N[i * 3 + 2] * N[a + 2] > 0.75);
      if (!soft) return;
      let x = 0, y = 0, z = 0;
      g.forEach(i => { x += N[i * 3]; y += N[i * 3 + 1]; z += N[i * 3 + 2]; });
      const l = Math.hypot(x, y, z) || 1;
      g.forEach(i => { N[i * 3] = x / l; N[i * 3 + 1] = y / l; N[i * 3 + 2] = z / l; });
    });
    geo.attributes.normal.needsUpdate = true;
    geo.boundingBox = null;
    geo.computeBoundingSphere();
  }
}
