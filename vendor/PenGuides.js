// Guias inteligentes de la pluma, como InDesign: punto/medio/cerrar, 0-45-90
// grados respecto al tramo anterior o a la pantalla, alineado con otros puntos
// y piezas, mismo largo y paso de grilla. Todo en mm del mundo, sobre los dos
// ejes visibles (ctx.axes); el tercero no se toca.
const RAD = Math.PI / 180;

export function smartSnap(p, ctx) {
  const [u, w] = ctx.axes;
  const reach = ctx.reach;
  const out = p.clone();
  const res = { point: out, lines: [], square: null, ring: null, text: '' };
  const dist = t => Math.hypot(t[u] - out[u], t[w] - out[w]);
  const fmt = mm => (Math.round(mm / ctx.unit * 10) / 10) + ' ' + ctx.unitName;

  // 1) Pegarse justo a un punto: primero (cerrar), puntos y medios
  if (ctx.guides && !ctx.shift) {
    let hit = null;
    const offer = (t, name, r) => { const d = dist(t); if (d <= r && (!hit || d < hit.d)) hit = { d, t, name }; };
    if (ctx.first) offer(ctx.first, 'Cerrar', reach * 1.4);
    (ctx.points || []).forEach(t => offer(t, 'Punto', reach));
    (ctx.mids || []).forEach(t => offer(t, 'Medio', reach));
    if (hit) {
      out[u] = hit.t[u]; out[w] = hit.t[w];
      res.ring = out.clone(); res.text = hit.name;
      describe(res, ctx, out, fmt);
      return res;
    }
  }

  const free = ctx.free || ctx.axes;
  const prev = ctx.prev;
  // 2) Angulo desde el punto anterior
  let ray = null;
  if (prev && (ctx.guides || ctx.shift)) {
    const du = out[u] - prev[u], dw = out[w] - prev[w], len = Math.hypot(du, dw);
    if (len > 1e-6) {
      const ang = Math.atan2(dw, du);
      const bases = [0];
      if (ctx.before) {
        const bu = prev[u] - ctx.before[u], bw = prev[w] - ctx.before[w];
        if (Math.hypot(bu, bw) > 1e-6) bases.unshift(Math.atan2(bw, bu)); // perpendicular o seguir derecho
      }
      let best = null;
      const offer = (a, rank) => {
        const diff = Math.abs(Math.atan2(Math.sin(a - ang), Math.cos(a - ang)));
        const off = len * Math.sin(Math.min(diff, Math.PI / 2));
        const ok = ctx.shift || (diff < 7 * RAD && off <= reach * 1.6);
        const score = diff + rank * 0.5 * RAD;
        if (ok && (!best || score < best.score)) best = { a, score };
      };
      if (ctx.shift) for (let k = 0; k < 8; k++) offer(k * 45 * RAD, 0);
      else {
        bases.forEach((b, i) => [0, 90, -90].forEach(s => offer(b + s * RAD, i)));
        [45, 135, -45, -135].forEach(s => offer(s * RAD, 2));
      }
      if (best) {
        const cu = Math.cos(best.a), cw = Math.sin(best.a);
        const along = du * cu + dw * cw;
        ray = { cu, cw, len: along };
      }
    }
  }

  const align = ctx.guides ? (ctx.targets || []) : [];
  const nearest = (axis, value) => {
    let best = null;
    align.forEach(t => {
      const d = Math.abs(t[axis] - value);
      const far = dist(t);
      if (d <= reach && (!best || d < best.d - 0.01 || (d < best.d + 0.01 && far < best.far))) best = { d, far, t };
    });
    return best;
  };

  if (ray) {
    // 3) Sobre la linea del angulo: cruce con una alineacion, mismo largo o paso
    let len = null, from = null;
    [[u, ray.cu], [w, ray.cw]].forEach(([axis, c]) => {
      if (Math.abs(c) < 0.2) return; // esa alineacion no corta el rayo
      const hit = nearest(axis, prev[axis] + c * ray.len);
      if (!hit) return;
      const l = (hit.t[axis] - prev[axis]) / c;
      if (Math.abs(l - ray.len) <= reach * 1.5 && (len === null || Math.abs(l - ray.len) < Math.abs(len - ray.len))) { len = l; from = { axis, t: hit.t }; }
    });
    let same = false;
    if (len === null && ctx.guides) {
      (ctx.lengths || []).forEach(l => {
        if (Math.abs(l - ray.len) <= reach && (len === null || Math.abs(l - ray.len) < Math.abs(len - ray.len))) { len = l; same = true; }
      });
    }
    if (len === null) len = ctx.grid > 0 ? Math.round(ray.len / ctx.grid) * ctx.grid : ray.len;
    out[u] = prev[u] + ray.cu * len;
    out[w] = prev[w] + ray.cw * len;
    const tail = prev.clone(), head = out.clone();
    res.lines.push([tail, head, 0.12]);
    if (from) {
      const a = from.t.clone();
      ctx.axes.forEach(k => { a[k] = k === from.axis ? out[k] : from.t[k]; });
      ctx.fixed.forEach(k => { a[k] = out[k]; });
      res.lines.push([a, out.clone(), 1]);
    }
    if (same) res.text = 'Mismo largo';
  } else {
    // 4) Sin angulo: cada eje se alinea por su cuenta o cae en la grilla
    const found = [];
    free.forEach(axis => {
      const hit = nearest(axis, out[axis]);
      if (hit) { out[axis] = hit.t[axis]; found.push({ axis, t: hit.t }); }
      else if (ctx.grid > 0) out[axis] = Math.round(out[axis] / ctx.grid) * ctx.grid;
    });
    found.forEach(f => {
      const a = out.clone();
      ctx.axes.forEach(k => { if (k !== f.axis) a[k] = f.t[k]; });
      res.lines.push([a, out.clone(), 1]);
    });
    // 5) Al mover un punto entre dos: esquina de 90 en el mismo punto
    if (ctx.guides && !found.length && prev && ctx.next) {
      const mu = (prev[u] + ctx.next[u]) / 2, mw = (prev[w] + ctx.next[w]) / 2;
      const r = Math.hypot(prev[u] - mu, prev[w] - mw), d = Math.hypot(out[u] - mu, out[w] - mw);
      if (d > 1e-6 && Math.abs(d - r) <= reach) {
        out[u] = mu + (out[u] - mu) * r / d;
        out[w] = mw + (out[w] - mw) * r / d;
      }
    }
  }
  describe(res, ctx, out, fmt);
  return res;
}

// Cartel: angulo de la esquina (o de la linea) y largo; cuadrito si es 90
function describe(res, ctx, out, fmt) {
  const [u, w] = ctx.axes;
  const prev = ctx.prev;
  if (!prev) return;
  const du = out[u] - prev[u], dw = out[w] - prev[w], len = Math.hypot(du, dw);
  if (len < 1e-6) return;
  const corner = (at, a, b) => {
    const au = a[u] - at[u], aw = a[w] - at[w], bu = b[u] - at[u], bw = b[w] - at[w];
    const la = Math.hypot(au, aw), lb = Math.hypot(bu, bw);
    if (la < 1e-6 || lb < 1e-6) return null;
    const deg = Math.acos(Math.max(-1, Math.min(1, (au * bu + aw * bw) / la / lb))) / RAD;
    const right = Math.abs(deg - 90) < 0.05;
    if (right) {
      const d1 = at.clone(), d2 = at.clone();
      d1[u] = au / la; d1[w] = aw / la; d2[u] = bu / lb; d2[w] = bw / lb;
      ctx.fixed.forEach(k => { d1[k] = 0; d2[k] = 0; });
      res.square = { at: at.clone(), d1, d2 };
    }
    return deg;
  };
  let deg = null;
  if (ctx.next) deg = corner(out, prev, ctx.next);
  if (!res.square && ctx.before) deg = corner(prev, ctx.before, out);
  if (deg === null) deg = Math.abs(Math.atan2(dw, du)) / RAD; // contra la horizontal
  const shown = (Math.round(deg * 10) / 10) + '°';
  res.text = [res.text, shown, fmt(len)].filter(Boolean).join(' · ');
}
