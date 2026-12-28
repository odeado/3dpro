/**
 * Bevel.js — Bisel (bordes redondeados o rectos) para texto, extrusiones,
 * tablas y figuras redondas. El bisel siempre come hacia ADENTRO: las medidas
 * exteriores (y el despiece) no cambian.
 */
import * as THREE from './three.module.js';
import { toCreasedNormals } from './three-addons/utils/BufferGeometryUtils.js';

const CREASE = THREE.MathUtils.degToRad(40);

/** Pasos del perfil del borde: cuanto entra (inset) y cuanto baja desde la cara (drop). */
function profile(type, size, seg) {
  if (type === 'flat') return [[size, 0], [0, size]];
  const n = Math.max(3, Math.round(seg || 3));
  const out = [];
  for (let k = 0; k <= n; k++) {
    const a = (k / n) * Math.PI / 2;
    out.push([size * (1 - Math.sin(a)), size * (1 - Math.cos(a))]);
  }
  return out;
}

function clean(points) {
  const out = [];
  points.forEach(p => {
    const q = out[out.length - 1];
    if (!q || Math.hypot(p.x - q.x, p.y - q.y) > 1e-4) out.push(Object.assign(new THREE.Vector2(p.x, p.y), { c: p.c }));
  });
  while (out.length > 2 && out[0].distanceTo(out[out.length - 1]) <= 1e-4) out.pop();
  return out;
}

// Quita los puntos en medio de un tramo recto: partido en trocitos, el bisel
// quedaria limitado al largo de cada trocito (la estrella salia sin bisel).
function straighten(points) {
  const out = points.slice();
  for (let i = 0; i < out.length && out.length > 3;) {
    const n = out.length, a = out[(i + n - 1) % n], p = out[i], b = out[(i + 1) % n];
    const len = a.distanceTo(b);
    const onLine = len > 1e-6 && Math.abs(cross(b.x - a.x, b.y - a.y, p.x - a.x, p.y - a.y)) / len < 2e-3
      && (p.x - a.x) * (b.x - p.x) + (p.y - a.y) * (b.y - p.y) >= 0;
    if (onLine) out.splice(i, 1); else i++;
  }
  return out;
}

const cross = (ax, ay, bx, by) => ax * by - ay * bx;

function segmentsCross(a, b, c, d) {
  const d1 = cross(b.x - a.x, b.y - a.y, c.x - a.x, c.y - a.y);
  const d2 = cross(b.x - a.x, b.y - a.y, d.x - a.x, d.y - a.y);
  const d3 = cross(d.x - c.x, d.y - c.y, a.x - c.x, a.y - c.y);
  const d4 = cross(d.x - c.x, d.y - c.y, b.x - c.x, b.y - c.y);
  return d1 * d2 < -1e-12 && d3 * d4 < -1e-12;
}

/**
 * Para cada punto: hacia donde entra (m, por cada mm de bisel) y cuanto puede
 * entrar sin cruzarse con otro borde (limit). Asi las letras finas y los huecos
 * no se enredan aunque se pida un bisel grande.
 */
function prepare(loops, size) {
  const edges = [];
  loops.forEach((loop, l) => loop.forEach((p, i) => edges.push({ l, i, a: p, b: loop[(i + 1) % loop.length] })));
  const data = loops.map((loop, l) => {
    const n = loop.length;
    const normals = loop.map((p, i) => {
      const q = loop[(i + 1) % n];
      const len = Math.hypot(q.x - p.x, q.y - p.y) || 1;
      return new THREE.Vector2(-(q.y - p.y) / len, (q.x - p.x) / len); // hacia el material
    });
    const turn = [];
    const m = loop.map((p, i) => {
      const a = normals[(i + n - 1) % n], b = normals[i];
      turn[i] = Math.atan2(cross(a.x, a.y, b.x, b.y), a.dot(b));
      const d = Math.max(0.15, 1 + a.dot(b));
      return new THREE.Vector2((a.x + b.x) / d, (a.y + b.y) / d);
    });
    const limit = loop.map((p, i) => {
      const len = m[i].length();
      if (len < 1e-6) return 0;
      const dx = m[i].x / len, dy = m[i].y / len;
      let near = Infinity;
      edges.forEach(e => {
        if (e.l === l && (e.i === i || e.i === (i + n - 1) % n)) return;
        const ex = e.b.x - e.a.x, ey = e.b.y - e.a.y;
        const den = cross(dx, dy, ex, ey);
        if (Math.abs(den) < 1e-12) return;
        const t = cross(e.a.x - p.x, e.a.y - p.y, ex, ey) / den;
        const u = cross(e.a.x - p.x, e.a.y - p.y, dx, dy) / den;
        if (t > 1e-6 && u >= -1e-6 && u <= 1 + 1e-6 && t < near) near = t;
      });
      return Math.min(size, (near * 0.48) / len);
    });
    // El ancho del trazo, medido de frente desde cada tramo: cada lado come menos de la mitad
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const p = loop[i], q = loop[j], nx = normals[i].x, ny = normals[i].y;
      [[0.04, [i]], [0.5, [i, j]], [0.96, [j]]].forEach(([f, who]) => {
        const ox = p.x + (q.x - p.x) * f, oy = p.y + (q.y - p.y) * f;
        let near = Infinity;
        edges.forEach(e => {
          // Los tramos vecinos (puntas agudas) ya los cuida la regla de abajo
          if (e.l === l && (e.i === i || e.i === j || e.i === (i + n - 1) % n)) return;
          const ex = e.b.x - e.a.x, ey = e.b.y - e.a.y;
          const den = cross(nx, ny, ex, ey);
          if (Math.abs(den) < 1e-12) return;
          const t = cross(e.a.x - ox, e.a.y - oy, ex, ey) / den;
          const u = cross(e.a.x - ox, e.a.y - oy, nx, ny) / den;
          if (t > 0.05 && u >= -1e-6 && u <= 1 + 1e-6 && t < near) near = t;
        });
        who.forEach(v => { limit[v] = Math.min(limit[v], near * 0.47); });
      });
    }
    // Un tramo que se achica no puede darse vuelta
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const shrink = Math.tan(turn[i] / 2) + Math.tan(turn[j] / 2);
      if (shrink > 0.02) {
        const max = (loop[i].distanceTo(loop[j]) / shrink) * 0.98;
        limit[i] = Math.min(limit[i], max);
        limit[j] = Math.min(limit[j], max);
      }
    }
    // Los tramos rectos largos entran parejo en las dos puntas (no se tuercen)
    for (let pass = 0; pass < 4; pass++) {
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        if (loop[i].distanceTo(loop[j]) > size) limit[i] = limit[j] = Math.min(limit[i], limit[j]);
      }
    }
    // Sin escalones: de un punto al siguiente el limite cambia de a poco
    for (let k = 0; k < 2 * n; k++) {
      const i = k % n, j = (i + 1) % n;
      limit[j] = Math.min(limit[j], limit[i] + loop[i].distanceTo(loop[j]));
    }
    for (let k = 2 * n; k > 0; k--) {
      const i = k % n, j = (i + n - 1) % n;
      limit[j] = Math.min(limit[j], limit[i] + loop[i].distanceTo(loop[j]));
    }
    return { m, limit };
  });

  // Comprobacion final: si algun borde todavia se cruza, se achica todo
  let k = 1;
  for (let tries = 0; tries < 10; tries++) {
    const inner = loops.map((loop, l) => loop.map((p, i) => offsetPoint(p, data[l], i, size, k)));
    const list = [];
    inner.forEach(loop => loop.forEach((p, i) => {
      const q = loop[(i + 1) % loop.length];
      if (p.distanceTo(q) > 1e-4) list.push([p, q, Math.min(p.x, q.x), Math.max(p.x, q.x)]);
    }));
    list.sort((a, b) => a[2] - b[2]);
    // Ningun tramo puede quedar mirando al reves
    let bad = inner.some((loop, l) => loop.some((p, i) => {
      const j = (i + 1) % loop.length, a = loops[l][i], b = loops[l][j];
      return (loop[j].x - p.x) * (b.x - a.x) + (loop[j].y - p.y) * (b.y - a.y) < -1e-6;
    }));
    for (let i = 0; i < list.length && !bad; i++) {
      for (let j = i + 1; j < list.length && list[j][2] <= list[i][3]; j++) {
        if (segmentsCross(list[i][0], list[i][1], list[j][0], list[j][1])) { bad = true; break; }
      }
    }
    if (!bad) break;
    k *= 0.7;
  }
  data.forEach(d => { d.k = k; });
  return data;
}

function offsetPoint(p, d, i, inset, k = d.k) {
  const t = Math.min(inset, d.limit[i] * k);
  return new THREE.Vector2(p.x + d.m[i].x * t, p.y + d.m[i].y * t);
}

// El triangulador saltea los puntos en linea recta y dejaria rendijas contra el
// canto: se triangula sin ellos y despues se parten los triangulos en esos puntos.
function capFaces(rings) {
  const pts = rings.flat();
  const chains = [];
  let base = 0;
  const kept = rings.map(ring => {
    const n = ring.length;
    let keep = ring.map((p, i) => {
      const a = ring[(i + n - 1) % n], b = ring[(i + 1) % n];
      const len = a.distanceTo(b);
      return len < 1e-6 || Math.abs(cross(b.x - a.x, b.y - a.y, p.x - a.x, p.y - a.y)) / len > 1e-3
        || (p.x - a.x) * (b.x - p.x) + (p.y - a.y) * (b.y - p.y) < 0;
    });
    let ids = ring.map((_, i) => i).filter(i => keep[i]);
    if (ids.length < 3) ids = ring.map((_, i) => i);
    ids.forEach((from, k) => {
      const to = ids[(k + 1) % ids.length];
      const mid = [];
      for (let i = (from + 1) % n; i !== to; i = (i + 1) % n) mid.push(base + i);
      if (mid.length) chains.push([base + from, base + to, mid]);
    });
    const out = ids.map(i => base + i);
    base += n;
    return out;
  });
  const order = kept.flat();
  const faces = THREE.ShapeUtils.triangulateShape(kept[0].map(i => pts[i]), kept.slice(1).map(h => h.map(i => pts[i])))
    .map(face => face.map(i => order[i]));
  chains.forEach(([a, b, mid]) => {
    for (let f = 0; f < faces.length; f++) {
      const face = faces[f];
      const e = [0, 1, 2].find(k => (face[k] === a && face[(k + 1) % 3] === b) || (face[k] === b && face[(k + 1) % 3] === a));
      if (e === undefined) continue;
      const c = face[(e + 2) % 3];
      const line = face[e] === a ? [a, ...mid, b] : [b, ...mid.slice().reverse(), a];
      faces.splice(f, 1, ...line.slice(1).map((p, k) => [line[k], p, c]));
      return;
    }
  });
  return { faces, pts };
}

/**
 * Prisma biselado de z=0 a z=depth (como THREE.ExtrudeGeometry).
 * shapes: [{ outer: [Vector2], holes: [[Vector2]] }]
 */
export function buildBevelSolid(shapes, depth, bevel) {
  // cara, bisel y costado por separado, para poder pintarlos distinto
  const bins = [0, 1, 2].map(() => ({ pos: [], uv: [] }));
  let part = 0;
  const size = Math.max(0, Math.min(Number(bevel.size) || 0, depth * 0.49));
  const steps = size > 0 ? profile(bevel.type, size, bevel.seg) : [[0, 0]];
  // Niveles de atras hacia adelante
  const levels = [
    ...steps.map(([inset, drop]) => ({ inset, z: drop })),
    ...steps.slice().reverse().map(([inset, drop]) => ({ inset, z: depth - drop }))
  ];
  const tri = (a, b, c, ua, ub, uc) => {
    const abx = b[0] - a[0], aby = b[1] - a[1], abz = b[2] - a[2];
    const acx = c[0] - a[0], acy = c[1] - a[1], acz = c[2] - a[2];
    if (Math.hypot(aby * acz - abz * acy, abz * acx - abx * acz, abx * acy - aby * acx) < 1e-10) return;
    bins[part].pos.push(...a, ...b, ...c);
    bins[part].uv.push(...ua, ...ub, ...uc);
  };
  shapes.forEach(shape => {
    const outer = straighten(clean(shape.outer));
    if (outer.length < 3) return;
    if (THREE.ShapeUtils.isClockWise(outer)) outer.reverse();
    const holes = (shape.holes || []).map(h => straighten(clean(h))).filter(h => h.length >= 3);
    holes.forEach(h => { if (!THREE.ShapeUtils.isClockWise(h)) h.reverse(); });
    const loops = [outer, ...holes];
    const data = prepare(loops, size);
    const ringsOf = (inset) => loops.map((loop, l) => loop.map((p, i) => offsetPoint(p, data[l], i, inset)));
    const rings = levels.map(level => ({ z: level.z, loops: ringsOf(level.inset) }));

    for (let n = 0; n < rings.length - 1; n++) {
      const a = rings[n], b = rings[n + 1];
      loops.forEach((loop, l) => {
        for (let i = 0; i < loop.length; i++) {
          const j = (i + 1) % loop.length;
          const p0 = a.loops[l][i], p1 = a.loops[l][j], q0 = b.loops[l][i], q1 = b.loops[l][j];
          const alongX = Math.abs(loop[i].y - loop[j].y) < Math.abs(loop[i].x - loop[j].x);
          const u = (p, z) => [alongX ? p.x : p.y, 1 - z];
          // el tramo del medio es el costado, salvo las esquinas que redondea el bisel
          const corner = loop[i].c !== undefined && loop[i].c === loop[j].c;
          part = size <= 0 || (n === steps.length - 1 && !corner) ? 2 : 1;
          tri([p0.x, p0.y, a.z], [p1.x, p1.y, a.z], [q1.x, q1.y, b.z], u(p0, a.z), u(p1, a.z), u(q1, b.z));
          tri([p0.x, p0.y, a.z], [q1.x, q1.y, b.z], [q0.x, q0.y, b.z], u(p0, a.z), u(q1, b.z), u(q0, b.z));
        }
      });
    }

    // Las dos tapas, sin los puntos que el bisel junto en uno solo
    const cap = ringsOf(size).map(clean).filter(r => r.length >= 3);
    if (!cap.length) return;
    const { faces, pts: flat } = capFaces(cap);
    part = 0;
    faces.forEach(face => {
      let [a, b, c] = face.map(i => flat[i]);
      if (cross(b.x - a.x, b.y - a.y, c.x - a.x, c.y - a.y) < 0) [b, c] = [c, b];
      tri([a.x, a.y, depth], [b.x, b.y, depth], [c.x, c.y, depth], [a.x, a.y], [b.x, b.y], [c.x, c.y]);
      tri([a.x, a.y, 0], [c.x, c.y, 0], [b.x, b.y, 0], [a.x, a.y], [c.x, c.y], [b.x, b.y]);
    });
  });
  const geo = new THREE.BufferGeometry();
  const pos = [], uv = [], parts = [];
  bins.forEach((bin, i) => {
    if (bin.pos.length) parts.push([pos.length / 3, bin.pos.length / 3, i]);
    for (const v of bin.pos) pos.push(v);
    for (const v of bin.uv) uv.push(v);
  });
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  if (!pos.length) return geo;
  geo.computeVertexNormals();
  const done = toCreasedNormals(geo, CREASE);
  done.userData.parts = parts;
  return done;
}

/** Texto: cada letra con sus huecos, desde la tipografia. */
export function textShapes(font, text, size, curveSegments = 8) {
  return font.generateShapes(text, size).map(shape => {
    const pts = shape.extractPoints(curveSegments);
    return { outer: pts.shape, holes: pts.holes };
  });
}

// Recorta las esquinas de un perfil (radio/corte en mm). points: [[x, y, redondear]]
function softenProfile(points, size, type, seg) {
  const n = Math.max(3, Math.round(seg || 3));
  const out = [];
  points.forEach((p, i) => {
    if (!p[2]) { out.push(new THREE.Vector2(p[0], p[1])); return; }
    const prev = points[(i + points.length - 1) % points.length], next = points[(i + 1) % points.length];
    const V = new THREE.Vector2(p[0], p[1]);
    const A = new THREE.Vector2(prev[0], prev[1]).sub(V), B = new THREE.Vector2(next[0], next[1]).sub(V);
    const la = A.length(), lb = B.length();
    A.normalize(); B.normalize();
    const half = Math.acos(THREE.MathUtils.clamp(A.dot(B), -1, 1)) / 2;
    const cut = Math.min(size / Math.tan(half || 1), la * 0.49, lb * 0.49);
    const from = V.clone().addScaledVector(A, cut), to = V.clone().addScaledVector(B, cut);
    if (type === 'flat') { from.c = to.c = i; out.push(from, to); return; }
    const center = V.clone().addScaledVector(A.clone().add(B).normalize(), cut / Math.cos(half));
    const a0 = Math.atan2(from.y - center.y, from.x - center.x);
    let turn = Math.atan2(to.y - center.y, to.x - center.x) - a0;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    const r = center.distanceTo(from);
    for (let k = 0; k <= n; k++) {
      const a = a0 + turn * (k / n);
      out.push(Object.assign(new THREE.Vector2(center.x + Math.cos(a) * r, center.y + Math.sin(a) * r), { c: i }));
    }
  });
  return out;
}

export const ROUND_KINDS = ['cylinder', 'cone', 'pipe'];

/** Cilindro, cono y tubo hueco con los cantos biselados (perfil girado). */
export function buildRoundPrimitive(kind, p) {
  const size = Number(p.bevelSize) || 0;
  const h = p.height / 2;
  let points, closed = false;
  if (kind === 'pipe') {
    const ro = p.outerRadius, ri = Math.min(p.innerRadius, ro - 0.5);
    points = [[ri, -h, 1], [ro, -h, 1], [ro, h, 1], [ri, h, 1]];
    closed = true;
  } else {
    const top = kind === 'cone' ? 0 : p.radiusTop;
    const bottom = kind === 'cone' ? p.radius : p.radiusBottom;
    points = [[0, -h, 0], [bottom, -h, bottom > 0 ? 1 : 0], [top, h, top > 0 ? 1 : 0], [0, h, 0]];
    if (top <= 0) points.pop();
  }
  const line = softenProfile(points, size, p.bevelType, p.bevelSeg);
  if (closed) line.push(line[0].clone());
  const lathe = new THREE.LatheGeometry(line, Math.max(3, Math.round(p.radialSegs || 32)));
  // tapas (0), bisel (1) y costado (2): se ordenan los triangulos por parte
  const around = Math.max(3, Math.round(p.radialSegs || 32)), across = line.length - 1;
  const old = lathe.index.array, sorted = [], parts = [];
  [0, 1, 2].forEach(part => {
    const start = sorted.length;
    for (let j = 0; j < across; j++) {
      const a = line[j], b = line[j + 1];
      const own = a.c !== undefined && a.c === b.c ? 1 : Math.abs(a.y - b.y) < 1e-6 ? 0 : 2;
      if (own !== part) continue;
      for (let i = 0; i < around; i++) {
        const at = (i * across + j) * 6;
        for (let k = 0; k < 6; k++) sorted.push(old[at + k]);
      }
    }
    if (sorted.length > start) parts.push([start, sorted.length - start, part]);
  });
  lathe.setIndex(sorted);
  const geo = toCreasedNormals(lathe, CREASE);
  lathe.dispose();
  geo.userData = { parts };
  return geo;
}

/** Contorno de una cara rectangular (2hu x 2hv) con sus esquinas, para el prisma. */
export function faceOutline(hu, hv, radii, bevel) {
  const size = bevel.size;
  const out = [];
  [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([su, sv], i) => {
    // Los cantos que atraviesan la cara tambien se biselan
    const own = radii[i] > 0.01;
    const r = own ? Math.max(radii[i], bevel.type === 'flat' ? 0 : size) : Math.min(size, hu * 0.98, hv * 0.98);
    const steps = r <= 0.01 ? 0 : (!own && bevel.type === 'flat') ? 1 : own ? 16 : Math.max(3, Math.round(bevel.seg || 3));
    const start = Math.PI + i * Math.PI / 2;
    const cu = su * (hu - r), cv = sv * (hv - r);
    for (let k = 0; k <= steps; k++) {
      const a = start + (Math.PI / 2) * (steps ? k / steps : 0);
      const point = steps ? new THREE.Vector2(cu + Math.cos(a) * r, cv + Math.sin(a) * r) : new THREE.Vector2(su * hu, sv * hv);
      // una esquina redondeada por el usuario es costado; la que hace el bisel, bisel
      if (!own && steps) point.c = i;
      out.push(point);
    }
  });
  return out;
}

// ---------------------------------------------------------------- Español
// Las tipografias Redonda y Geometrica no traen ñ, acentos ni ¿¡ (salian como
// "?"). Se arman con la letra base y la marca que la tipografia si tiene.
function readOutline(o) {
  const t = (o || '').trim().split(/\s+/);
  const out = [];
  const count = { m: 2, l: 2, q: 4, b: 6, z: 0 };
  for (let i = 0; i < t.length;) {
    const cmd = t[i++];
    const n = count[cmd] || 0;
    out.push({ cmd, n: t.slice(i, i + n).map(Number) });
    i += n;
  }
  return out;
}
const writeOutline = (cmds) => cmds.map(c => [c.cmd, ...c.n.map(v => Math.round(v))].join(' ')).join(' ') + ' ';
const moveOutline = (cmds, fx, fy) => cmds.map(c => ({ cmd: c.cmd, n: c.n.map((v, i) => (i % 2 ? fy(v) : fx(v))) }));
function outlineBox(cmds) {
  const xs = [], ys = [];
  cmds.forEach(c => c.n.forEach((v, i) => (i % 2 ? ys : xs).push(v)));
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
}

export function completeSpanish(font) {
  const g = font && font.data && font.data.glyphs;
  if (!g || !g.x || !g.x.o) return font;
  const xh = outlineBox(readOutline(g.x.o)).y1;
  const marks = { '´': 'áéíóúÁÉÍÓÚ', '~': 'ñÑ', '¨': 'üÜ' };
  const bases = 'aeiouAEIOUnNuU';
  Object.entries(marks).forEach(([mark, chars]) => {
    if (!g[mark]) return;
    [...chars].forEach(ch => {
      const base = ch.normalize('NFD')[0];
      if (g[ch] || !g[base] || !bases.includes(base)) return;
      let body = readOutline(g[base].o);
      if (ch === 'í') { // sin el punto de la i
        const parts = [];
        body.forEach(c => { if (c.cmd === 'm' || !parts.length) parts.push([]); parts[parts.length - 1].push(c); });
        body = parts.filter(p => outlineBox(p).y0 < xh).flat();
      }
      let m = readOutline(g[mark].o);
      // En helvetiker el acento es un palo derecho: se inclina para que se lea como tilde.
      if (mark === '´' && m.every(c => c.cmd === 'm' || c.cmd === 'l')) {
        const y0 = outlineBox(m).y0;
        m = m.map(c => ({ cmd: c.cmd, n: c.n.map((v, i) => (i % 2 ? v : v + (c.n[i + 1] - y0) * 0.55)) }));
      }
      const b = outlineBox(body), mb = outlineBox(m);
      const dx = (b.x0 + b.x1) / 2 - (mb.x0 + mb.x1) / 2;
      const dy = b.y1 + (mb.y1 - mb.y0) * 0.15 + xh * 0.1 - mb.y0;
      g[ch] = { ...g[base], o: writeOutline([...body, ...moveOutline(m, x => x + dx, y => y + dy)]) };
    });
  });
  [['¿', '?'], ['¡', '!']].forEach(([ch, from]) => {
    if (g[ch] || !g[from]) return;
    const cmds = readOutline(g[from].o), b = outlineBox(cmds);
    g[ch] = { ...g[from], o: writeOutline(moveOutline(cmds, x => b.x0 + b.x1 - x, y => xh - y)) };
  });
  return font;
}

/** Junta varias piezas biseladas dejando juntos los triangulos de cada parte. */
export function mergeByPart(pieces) {
  if (!pieces.every(g => g.userData.parts && !g.index)) return null;
  const pos = [], nor = [], uv = [], parts = [];
  [0, 1, 2].forEach(part => {
    const start = pos.length / 3;
    pieces.forEach(g => g.userData.parts.filter(p => p[2] === part).forEach(([from, count]) => {
      for (let i = from; i < from + count; i++) {
        for (let k = 0; k < 3; k++) { pos.push(g.attributes.position.getComponent(i, k)); nor.push(g.attributes.normal.getComponent(i, k)); }
        uv.push(g.attributes.uv.getX(i), g.attributes.uv.getY(i));
      }
    }));
    if (pos.length / 3 > start) parts.push([start, pos.length / 3 - start, part]);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.userData.parts = parts;
  return geo;
}
