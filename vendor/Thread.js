import * as THREE from './three.module.js';

// ROSCA: enrosca cualquier pieza redonda (cilindro, cono, torno, tubo...).
// La pieza pasa a ser kind 'thread' y guarda en primParams su perfil
// (radio segun la altura), las medidas en mm y como era antes, para poder
// cambiarla o quitarla. La forma se rearma desde eso al abrir o deshacer.

export const THREADABLE = ['cylinder', 'cone', 'pipe', 'capsule', 'lathe', 'thread'];

const SEG = 72;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// Radio de afuera (y de adentro, si es hueca) en cada altura donde la forma
// cambia. Entre dos alturas es recto, asi que con eso basta.
export function readProfile(geo, hollow) {
  const pos = geo.attributes.position, index = geo.index;
  const count = index ? index.count : pos.count;
  const at = (i) => (index ? index.getX(i) : i);
  const ys = [];
  for (let i = 0; i < pos.count; i++) ys.push(pos.getY(i));
  ys.sort((a, b) => a - b);
  const min = ys[0], max = ys[ys.length - 1];
  const eps = Math.max(1e-4, (max - min) * 1e-4);
  const levels = ys.filter((y, i) => !i || y - ys[i - 1] > eps * 3);
  // Figuras redondas a lo alto (capsula) traen suficientes niveles; si no, se rellena
  const tris = [];
  for (let i = 0; i + 2 < count; i += 3) {
    const t = [0, 1, 2].map((k) => { const v = at(i + k); return [pos.getX(v), pos.getY(v), pos.getZ(v)]; });
    tris.push({ t, lo: Math.min(t[0][1], t[1][1], t[2][1]), hi: Math.max(t[0][1], t[1][1], t[2][1]) });
  }
  const slice = (y) => {
    const radii = [];
    tris.forEach(({ t, lo, hi }) => {
      if (y < lo || y > hi || hi - lo < eps) return;
      for (let k = 0; k < 3; k++) {
        const a = t[k], b = t[(k + 1) % 3];
        if ((a[1] - y) * (b[1] - y) > 0 || a[1] === b[1]) continue;
        const f = (y - a[1]) / (b[1] - a[1]);
        radii.push(Math.hypot(a[0] + (b[0] - a[0]) * f, a[2] + (b[2] - a[2]) * f));
      }
    });
    const out = radii.reduce((m, r) => Math.max(m, r), 0);
    const inn = hollow ? radii.reduce((m, r) => (r < out * 0.93 ? Math.max(m, r) : m), 0) : 0;
    return [y, out, inn];
  };
  const rows = [];
  levels.forEach((y) => {
    if (y - eps > min) rows.push(slice(y - eps));
    if (y + eps < max) rows.push(slice(y + eps));
  });
  // Se quitan los puntos que caen en linea recta
  const flat = (a, b, c) => [1, 2].every((k) => Math.abs(a[k] + ((c[k] - a[k]) * (b[0] - a[0])) / (c[0] - a[0] || 1) - b[k]) < 1e-3);
  const out = [];
  rows.forEach((r) => {
    while (out.length > 1 && flat(out[out.length - 2], out[out.length - 1], r)) out.pop();
    out.push(r);
  });
  return out;
}

// Largo (mm) del "cuello" desde abajo: hasta donde empieza la cabeza
export function shaftLength(profile, sy) {
  const y0 = profile[0][0], top = profile[profile.length - 1][0];
  const base = Math.max(...profile.filter((r) => r[0] <= y0 + (top - y0) * 0.1).map((r) => r[1]));
  const head = profile.find((r) => r[1] > base * 1.2 && r[0] > y0 + (top - y0) * 0.15);
  return ((head ? head[0] : top) - y0) * sy;
}

// Cuanto se hunde el hilo (0 = cresta, 1 = fondo) segun la fase de la vuelta
function groove(phase, shape) {
  const d = Math.abs(phase * 2 - 1); // 1 en la union de vueltas, 0 al medio
  if (shape === 'redondo') return (1 - Math.cos(d * Math.PI)) / 2;
  if (shape === 'plano') return clamp((d - 0.25) * 2, 0, 1);
  return d;
}

export function buildThreadGeometry(p) {
  const [sx, sy] = p.s || [1, 1];
  const prof = (p.profile || [[-33, 33, 0], [33, 33, 0]]).map(([y, o, i]) => [y * sy, o * sx, i * sx]);
  const y0 = prof[0][0], y1 = prof[prof.length - 1][0];
  const pitch = Math.max(0.5, p.pitch), depth = Math.max(0, p.depth);
  const length = clamp(p.length || y1 - y0, 0, y1 - y0);
  const a = p.from === 'arriba' ? y1 - length : y0, b = a + length;

  // Alturas de los anillos: finos en la zona con rosca, y los cambios de forma
  const step = Math.max(pitch / 10, length / 800);
  const ys = prof.map((r) => r[0]);
  for (let y = a; y < b; y += step) ys.push(y);
  ys.push(b);
  ys.sort((m, n) => m - n);
  let k = 0;
  const rows = ys.filter((y, i) => !i || y - ys[i - 1] > 1e-3).map((y) => {
    while (k < prof.length - 2 && prof[k + 1][0] < y) k++;
    const m = prof[k], n = prof[k + 1] || m;
    const f = n[0] > m[0] ? clamp((y - m[0]) / (n[0] - m[0]), 0, 1) : 0;
    return [y, m[1] + (n[1] - m[1]) * f, m[2] + (n[2] - m[2]) * f];
  });

  const inside = p.side === 'dentro';
  const hand = p.hand === 'izquierda' ? 1 : -1;
  const tipLen = Math.min(length * 0.5, Math.max(pitch * 2, prof[0][1]));
  const radius = (row, angle, wall) => {
    const [y, out, inn] = row;
    let r = wall === 'out' ? out : inn;
    if (r <= 0) return 0;
    const inZone = y >= a - 1e-6 && y <= b + 1e-6;
    if (inZone && (wall === 'in') === inside) {
      // En el extremo que queda dentro de la pieza el hilo se va apagando
      let fade = 1;
      if (b < y1 - 1e-3) fade = Math.min(fade, (b - y) / pitch);
      if (a > y0 + 1e-3) fade = Math.min(fade, (y - a) / pitch);
      const phase = (((y / pitch + (hand * angle) / (Math.PI * 2)) % 1) + 1) % 1;
      const cut = depth * clamp(fade, 0, 1) * groove(phase, p.shape);
      r = inside ? Math.min(r + cut, Math.max(r, out - 0.4)) : Math.max(r - cut, Math.max(r * 0.3, inn + 0.4));
    }
    if (wall === 'out' && !inside && p.tip !== 'recta') {
      const t = p.from === 'arriba' ? y1 - y : y - y0;
      if (p.tip === 'punta') r = Math.min(r, out * (0.06 + 0.94 * clamp(t / tipLen, 0, 1)));
      else r = Math.min(r, out - depth + t); // chaflan a 45 grados
      r = Math.max(r, inn > 0 ? inn + 0.2 : 0.05);
    }
    return r;
  };

  const pos = [], uv = [];
  const ring = (row, wall) => Array.from({ length: SEG + 1 }, (_, j) => {
    const angle = ((j % SEG) / SEG) * Math.PI * 2;
    const r = radius(row, angle, wall);
    return [(r * Math.sin(angle)) / sx, row[0] / sy, (r * Math.cos(angle)) / ((p.s && p.s[2]) || sx), j / SEG, (row[0] - y0) / (y1 - y0 || 1)];
  });
  const same = (m, n) => m[0] === n[0] && m[1] === n[1] && m[2] === n[2];
  const tri = (m, n, o) => {
    if (same(m, n) || same(n, o) || same(m, o)) return;
    [m, n, o].forEach((v) => { pos.push(v[0], v[1], v[2]); uv.push(v[3], v[4]); });
  };
  // Banda entre dos anillos, mirando hacia afuera si a esta abajo de b
  const band = (lo, hi) => {
    for (let j = 0; j < SEG; j++) {
      tri(lo[j], lo[j + 1], hi[j]);
      tri(hi[j], lo[j + 1], hi[j + 1]);
    }
  };
  let outer = ring(rows[0], 'out'), inner = ring(rows[0], 'in');
  band(inner, outer); // tapa de abajo
  for (let i = 1; i < rows.length; i++) {
    const nextOut = ring(rows[i], 'out'), nextIn = ring(rows[i], 'in');
    band(outer, nextOut);
    if (rows[i - 1][2] > 0 || rows[i][2] > 0) band(nextIn, inner);
    outer = nextOut; inner = nextIn;
  }
  band(outer, inner); // tapa de arriba

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals(); // sin indice: caras planas, el filo queda marcado
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

// --- Panel ---
export function createThread(ctx) {
  const { wrap, showToast } = ctx;
  let panel = null, shown = '';

  const open = () => panel && panel.style.display !== 'none';
  const round1 = (v) => Math.round(v * 10) / 10;

  // Las piezas elegidas que aceptan rosca
  const targets = () => ctx.selected().filter((e) => THREADABLE.includes(e.kind));

  function defaults(entry) {
    const geo = entry.mesh.geometry;
    geo.computeBoundingBox();
    const s = ctx.worldScale(entry);
    const size = geo.boundingBox.getSize(new THREE.Vector3());
    const profile = readProfile(geo, entry.kind === 'pipe' || entry.kind === 'lathe');
    const d = 2 * (profile[0][1] || size.x / 2) * Math.abs(s.x);
    const pitch = round1(clamp(d * 0.12, 1, 8));
    return {
      profile, pitch, depth: round1(Math.min(pitch * 0.6, d * 0.15)),
      length: round1(shaftLength(profile, Math.abs(s.y))),
      from: 'abajo', tip: 'chaflan', shape: 'filo', hand: 'derecha', side: 'fuera'
    };
  }

  const scaleArray = (entry) => { const s = ctx.worldScale(entry); return [Math.abs(s.x) || 1, Math.abs(s.y) || 1, Math.abs(s.z) || 1]; };

  function screw(entry, changes) {
    if (entry.kind === 'thread') {
      entry.primParams = { ...entry.primParams, ...changes, s: scaleArray(entry) };
      ctx.rebuild(entry);
      return true;
    }
    if (entry.sculpted) return false;
    const base = defaults(entry);
    if (!base.profile.length) return false;
    ctx.convert(entry, { ...base, ...changes, s: scaleArray(entry) });
    return true;
  }

  function apply() {
    const items = targets();
    if (!items.length) { showToast('Primero toca una pieza redonda: cilindro, cono, tubo o una de torno.', 'info'); return; }
    let done = 0;
    items.forEach((e) => { if (screw(e, {})) done++; });
    if (!done) { showToast('Esa pieza fue modificada a mano y no la puedo enroscar.', 'info'); return; }
    ctx.finish();
    render();
  }

  function change(changes, commit) {
    targets().filter((e) => e.kind === 'thread').forEach((e) => screw(e, changes));
    if (commit) ctx.finish();
  }

  function remove() {
    const items = targets().filter((e) => e.kind === 'thread');
    if (!items.length) return;
    items.forEach((e) => ctx.revert(e));
    ctx.finish();
    render();
  }

  function el(tag, props = {}, ...kids) {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...kids);
    return node;
  }

  function select(label, options, value, key) {
    const s = el('select', {}, ...options.map(([v, t]) => el('option', { value: v, textContent: t })));
    s.value = value;
    s.addEventListener('change', () => { change({ [key]: s.value }, true); render(); });
    return el('label', {}, el('span', { textContent: label }), s);
  }

  function number(label, value, key, min, max, step) {
    const inp = el('input', { type: 'number', min, max, step, value: round1(value) });
    const read = (commit) => {
      const v = parseFloat(String(inp.value).replace(',', '.'));
      if (v >= min) change({ [key]: Math.min(v, max) }, commit);
    };
    inp.addEventListener('input', () => read(false));
    inp.addEventListener('change', () => read(true));
    return el('label', {}, el('span', { textContent: label }), inp);
  }

  function button(text, onClick, cls = '') {
    const b = el('button', { type: 'button', textContent: text, className: cls });
    b.addEventListener('click', onClick);
    return b;
  }

  function render() {
    if (!panel) return;
    const items = targets();
    shown = items.map((e) => `${e.id}:${e.kind}`).join();
    const done = items.find((e) => e.kind === 'thread');
    const close = button('✕', hide, 'close');
    close.title = 'Cerrar';
    const nodes = [el('header', {}, el('b', { textContent: '🌀 Rosca' }), close)];
    if (done) {
      const p = done.primParams;
      const tall = (p.profile[p.profile.length - 1][0] - p.profile[0][0]) * scaleArray(done)[1];
      nodes.push(
        number('Paso mm', p.pitch, 'pitch', 0.8, 40, 0.5),
        number('Hondo mm', p.depth, 'depth', 0.2, 20, 0.2),
        number('Largo mm', p.length, 'length', 1, Math.ceil(tall * 10) / 10, 1),
        select('Desde', [['abajo', 'Abajo'], ['arriba', 'Arriba']], p.from, 'from'),
        select('Hilo', [['filo', 'Con filo'], ['plano', 'Plano'], ['redondo', 'Redondo']], p.shape, 'shape')
      );
      if (p.profile.some((r) => r[2] > 0)) nodes.push(select('Cara', [['fuera', 'Por fuera (perno)'], ['dentro', 'Por dentro (tuerca)']], p.side, 'side'));
      if (p.side !== 'dentro') nodes.push(select('Punta', [['recta', 'Recta'], ['chaflan', 'Chaflán'], ['punta', 'En punta']], p.tip, 'tip'));
      nodes.push(select('Giro', [['derecha', 'Normal (derecha)'], ['izquierda', 'Al revés (izquierda)']], p.hand, 'hand'),
        button('Quitar rosca', remove));
    } else {
      nodes.push(el('p', { textContent: items.length ? 'Lista para enroscar.' : 'Toca un cilindro, cono, tubo o pieza de torno.' }),
        button('🌀 Enroscar', apply));
    }
    panel.replaceChildren(...nodes);
  }

  // Se llama cada vez que cambia lo elegido
  function refresh() {
    if (!open()) return;
    if (targets().map((e) => `${e.id}:${e.kind}`).join() !== shown) render();
  }

  function show() {
    if (!panel) {
      document.head.append(el('style', { textContent: `
        #threadPanel{position:absolute;left:10px;top:10px;z-index:30;width:218px;display:flex;flex-direction:column;gap:6px;padding:9px;
          background:rgba(32,32,34,.96);border:1px solid #454545;border-radius:8px;color:#ddd;font-size:12px;box-shadow:0 6px 18px rgba(0,0,0,.4);
          max-height:calc(100% - 20px);overflow-y:auto}
        #threadPanel header{display:flex;justify-content:space-between;align-items:center}
        #threadPanel p{margin:0;color:#a0a0a0;line-height:1.35}
        #threadPanel label{display:flex;align-items:center;gap:6px}
        #threadPanel label>span:first-child{width:60px;flex:none;color:#a0a0a0}
        #threadPanel select,#threadPanel input{flex:1;min-width:0;width:100%;background:#1f1f1f;color:#eee;border:1px solid #454545;border-radius:4px;padding:5px}
        #threadPanel .stepper{flex:1;display:flex}
        #threadPanel .stepper>input{flex:1}
        #threadPanel>button,#threadPanel header button{background:#3a3a3d;color:#eee;border:1px solid #505055;border-radius:5px;padding:7px;cursor:pointer;font-size:12px}
        #threadPanel button.close{padding:2px 8px}` }));
      panel = el('div', { id: 'threadPanel' });
      ['pointerdown', 'wheel', 'dblclick', 'keydown'].forEach((n) => panel.addEventListener(n, (e) => e.stopPropagation()));
      wrap.append(panel);
    }
    panel.style.display = 'flex';
    render();
  }

  function hide() { if (panel) panel.style.display = 'none'; }

  return { show, hide, refresh };
}
