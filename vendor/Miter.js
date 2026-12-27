/**
 * Miter.js — Unir dos tablas en la esquina con corte en angulo (marco de
 * puerta o ventana: dos puntas que se juntan).
 *
 * El corte se guarda como pendiente, no como medidas: en cada punta {k, s},
 * donde k = cuanto se acorta por cada mm de ancho (1 = 45°) y s = el lado
 * (-1/+1) del ancho donde queda la punta larga. Asi, al alargar o ensanchar
 * la tabla el angulo se mantiene, y el largo de la caja es siempre el largo
 * de corte hasta la punta.
 */
import * as THREE from './three.module.js';

/** Grados del corte respecto de un corte derecho. */
export function miterAngle(end) { return Math.atan(end.k) * 180 / Math.PI; }

/** Texto para el despiece: "45° en las 2 puntas". */
export function miterLabel(miter) {
  if (!miter) return '';
  const a = miter.ends.filter(Boolean).map(e => Math.round(miterAngle(e) * 10) / 10);
  if (!a.length) return '';
  if (a.length === 1) return `corte ${a[0]}° en 1 punta`;
  return a[0] === a[1] ? `corte ${a[0]}° en 2 puntas` : `corte ${Math.min(...a)}° y ${Math.max(...a)}°`;
}

/** Al espejar la pieza sobre el eje local `ax`. */
export function mirrorMiter(miter, ax) {
  if (!miter) return miter;
  let ends = miter.ends;
  if (ax === miter.len) ends = [ends[1], ends[0]];
  else if (ax === miter.wid) ends = ends.map(e => e && { k: e.k, s: -e.s });
  return { len: miter.len, wid: miter.wid, ends };
}

function describe(p) {
  const e = p.matrix.elements;
  const axes = [0, 1, 2].map(i => new THREE.Vector3(e[i * 4], e[i * 4 + 1], e[i * 4 + 2]));
  const scale = axes.map(v => Math.max(1e-9, v.length()));
  axes.forEach((v, i) => v.divideScalar(scale[i]));
  const size = [0, 1, 2].map(i => (p.box[i + 3] - p.box[i]) * scale[i]);
  const mid = [0, 1, 2].map(i => (p.box[i + 3] + p.box[i]) / 2);
  const center = new THREE.Vector3(...mid).applyMatrix4(p.matrix);
  return { axes, size, center };
}

// El plano del marco: el eje que ambas tablas comparten y en el que mejor
// coinciden. En ese plano, el largo de cada una es su lado mas grande.
function framePlane(A, B) {
  let best = null;
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    const n = A.axes[i];
    if (Math.abs(n.dot(B.axes[j])) < 0.995) continue;
    const longest = (P, skip) => [0, 1, 2].filter(k => k !== skip).sort((x, y) => P.size[y] - P.size[x]);
    const [la, wa] = longest(A, i), [lb, wb] = longest(B, j);
    if (Math.abs(A.axes[la].dot(B.axes[lb])) > 0.94) continue; // van en la misma direccion
    const ca = A.center.dot(n), cb = B.center.dot(n), ha = A.size[i] / 2, hb = B.size[j] / 2;
    const over = Math.min(ca + ha, cb + hb) - Math.max(ca - ha, cb - hb);
    if (over < Math.min(ha, hb)) continue;
    const score = over / (2 * Math.max(ha, hb));
    if (!best || score > best.score) best = { score, n: n.clone(), la, wa, lb, wb };
  }
  return best;
}

/**
 * a y b = { matrix (mundo), box [min.., max..] local }. Devuelve para cada
 * una: largo nuevo (mm), cuanto se mueve su centro (mundo) y el corte de la
 * punta que va en la esquina. O { error }.
 */
export function computeMiter(a, b) {
  const A = describe(a), B = describe(b);
  const pl = framePlane(A, B);
  if (!pl) return { error: 'Para unirlas, las dos tablas tienen que estar en el mismo plano y en direcciones distintas (como los lados de un marco).' };

  const flat = (v) => v.clone().addScaledVector(pl.n, -v.dot(pl.n));
  const side = (P, l, w) => ({ c: flat(P.center), d: flat(P.axes[l]).normalize(), half: P.size[l] / 2, hw: P.size[w] / 2, len: l, wid: w, P });
  const sa = side(A, pl.la, pl.wa), sb = side(B, pl.lb, pl.wb);

  const u = sa.d.clone(), v = pl.n.clone().cross(u).normalize();
  const to2 = (p) => ({ x: p.dot(u), y: p.dot(v) });
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  // Donde se cruzan dos rectas (punto + direccion), como distancia sobre la primera
  const hit = (p, d, q, e) => cross({ x: q.x - p.x, y: q.y - p.y }, e) / cross(d, e);

  const da = to2(sa.d), db = to2(sb.d), ca = to2(sa.c), cb = to2(sb.c);
  const tx = hit(ca, da, cb, db);
  const X = { x: ca.x + da.x * tx, y: ca.y + da.y * tx };
  const reach = 2 * Math.max(sa.hw, sb.hw) * 2 + 100;

  for (const s of [sa, sb]) {
    const d = to2(s.d), c = to2(s.c);
    const t = (X.x - c.x) * d.x + (X.y - c.y) * d.y; // la esquina, medida desde el centro
    s.sign = t >= 0 ? 1 : -1; // que punta va a la esquina
    if (Math.abs(Math.abs(t) - s.half) > reach) return { error: 'Las puntas están lejos: acerca las dos tablas a la esquina y vuelve a probar.' };
    s.in = { x: -d.x * s.sign, y: -d.y * s.sign }; // desde la esquina hacia el resto de la tabla
    s.far = (c.x - X.x) * s.in.x + (c.y - X.y) * s.in.y + s.half; // la otra punta, desde X
  }
  // Perpendicular de cada tabla que mira hacia adentro del marco
  for (const [s, o] of [[sa, sb], [sb, sa]]) {
    let p = { x: -s.in.y, y: s.in.x };
    if (p.x * o.in.x + p.y * o.in.y < 0) p = { x: -p.x, y: -p.y };
    s.p = p;
  }
  const line = (s, k) => ({ x: X.x + s.p.x * s.hw * k, y: X.y + s.p.y * s.hw * k });
  const outer = [line(sa, -1), line(sb, -1)], inner = [line(sa, 1), line(sb, 1)];
  const O = (() => { const t = hit(outer[0], sa.in, outer[1], sb.in); return { x: outer[0].x + sa.in.x * t, y: outer[0].y + sa.in.y * t }; })();
  const I = (() => { const t = hit(inner[0], sa.in, inner[1], sb.in); return { x: inner[0].x + sa.in.x * t, y: inner[0].y + sa.in.y * t }; })();

  const out = [];
  for (const s of [sa, sb]) {
    const along = (q) => (q.x - X.x) * s.in.x + (q.y - X.y) * s.in.y;
    const tip = along(O), heel = along(I);
    const length = s.far - tip;
    if (!(length > heel - tip + 1)) return { error: 'Una tabla es muy corta para este corte.' };
    const inDir = u.clone().multiplyScalar(s.in.x).addScaledVector(v, s.in.y);
    const pDir = u.clone().multiplyScalar(s.p.x).addScaledVector(v, s.p.y);
    out.push({
      len: s.len, wid: s.wid, length,
      // la otra punta se queda donde esta: el centro se corre la mitad
      shift: inDir.clone().multiplyScalar((tip + s.far) / 2 - (s.far - s.half)),
      end: s.P.axes[s.len].dot(inDir) < 0 ? 1 : 0,
      cut: { k: Math.round((heel - tip) / (2 * s.hw) * 1e6) / 1e6, s: s.P.axes[s.wid].dot(pDir) < 0 ? 1 : -1 }
    });
  }
  return { a: out[0], b: out[1] };
}

export function buildMiterGeometry(scale, miter, box) {
  const L = miter.len, W = miter.wid, T = 3 - L - W;
  const s = [scale.x, scale.y, scale.z].map(x => Math.max(1e-6, Math.abs(x)));
  const half = [0, 1, 2].map(k => (box[k + 3] - box[k]) / 2 * s[k]);
  const mid = [0, 1, 2].map(k => (box[k + 3] + box[k]) / 2);
  const inset = (end, w) => end ? Math.min(end.k * Math.abs(w - end.s * half[W]), 2 * half[L] - 0.1) : 0;
  const point = (atMax, w, t) => {
    const p = [0, 0, 0];
    p[L] = atMax ? half[L] - inset(miter.ends[1], w) : inset(miter.ends[0], w) - half[L];
    p[W] = w; p[T] = t;
    return p;
  };
  // 8 puntas en mm: [largo][ancho][espesor]
  const c = [0, 1].map(i => [0, 1].map(j => [0, 1].map(k => point(i, (j ? 1 : -1) * half[W], (k ? 1 : -1) * half[T]))));
  const faces = [
    [c[0][0][0], c[0][0][1], c[0][1][1], c[0][1][0]], [c[1][0][0], c[1][1][0], c[1][1][1], c[1][0][1]],
    [c[0][0][0], c[1][0][0], c[1][0][1], c[0][0][1]], [c[0][1][0], c[0][1][1], c[1][1][1], c[1][1][0]],
    [c[0][0][0], c[0][1][0], c[1][1][0], c[1][0][0]], [c[0][0][1], c[1][0][1], c[1][1][1], c[0][1][1]]
  ];
  const pos = [], nor = [], uv = [], index = [];
  const centre = new THREE.Vector3();
  c.flat(2).forEach(p => centre.add(new THREE.Vector3(...p)));
  centre.divideScalar(8);
  faces.forEach(f => {
    const q = f.map(p => new THREE.Vector3(...p));
    // con las diagonales sirve aunque una punta quede en cero de ancho
    const n = q[2].clone().sub(q[0]).cross(q[3].clone().sub(q[1])).normalize();
    const flip = n.dot(q[0].clone().add(q[2]).multiplyScalar(0.5).sub(centre)) < 0;
    if (flip) n.negate();
    // normal en local: se multiplica por la escala para que al dibujar quede bien
    const ln = new THREE.Vector3(n.x * s[0], n.y * s[1], n.z * s[2]).normalize();
    const start = pos.length / 3;
    (flip ? [q[0], q[3], q[2], q[1]] : q).forEach(p => {
      const local = [0, 1, 2].map(k => p.getComponent(k) / s[k]);
      pos.push(...local.map((x, k) => x + mid[k]));
      nor.push(ln.x, ln.y, ln.z);
      const t = local.map(x => x / 66 + 0.5);
      const ax = Math.abs(ln.x), ay = Math.abs(ln.y), az = Math.abs(ln.z);
      uv.push(...(ax >= ay && ax >= az ? [ln.x > 0 ? 1 - t[2] : t[2], t[1]]
        : ay >= az ? [t[0], ln.y > 0 ? 1 - t[2] : t[2]]
          : [ln.z > 0 ? t[0] : 1 - t[0], t[1]]));
    });
    index.push(start, start + 1, start + 2, start, start + 2, start + 3);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}
