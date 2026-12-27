// Puertas y ventanas: se toca un muro y quedan puestas, con su marco y el
// hueco abierto. La abertura es una figura hija del muro; el hueco es solo de
// vista (se calcula sobre una copia y se muestra al dibujar y al exportar), asi
// que la sigue si se mueve o cambia de medida y se cierra si se borra.
import * as THREE from './three.module.js';
import { performBooleanCSG } from './CSG.js';

export const OPENINGS = {
  puerta: { label: '🚪 Puerta', w: 900, h: 2050, sill: 0 },
  ventana: { label: '🪟 Ventana', w: 1200, h: 1100, sill: 900 }
};
const REAL_WALL = 1800; // desde este alto el muro es de tamaño real (mm)
const EPS = 0.2;

const frameWidth = (p) => Math.min(60, Math.min(p.w, p.h) * 0.055);

// Cajas sueltas en una sola malla con dos grupos: 0 = marco, 1 = hoja o vidrio
function joinBoxes(groups) {
  const pos = [], nor = [], uv = [], ranges = [];
  groups.forEach((list) => {
    const start = pos.length / 3;
    list.forEach(([sx, sy, sz, x, y, z]) => {
      const box = new THREE.BoxGeometry(sx, sy, sz);
      const flat = box.toNonIndexed();
      flat.translate(x, y, z);
      pos.push(...flat.attributes.position.array);
      nor.push(...flat.attributes.normal.array);
      uv.push(...flat.attributes.uv.array);
      box.dispose();
      flat.dispose();
    });
    ranges.push([start, pos.length / 3 - start]);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  ranges.forEach(([start, count], i) => geo.addGroup(start, count, i));
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

// Centrada en su origen: X ancho, Y alto, Z atraviesa el muro
export function buildOpeningGeometry(p) {
  const { w, h, wall } = p;
  const f = frameWidth(p);
  const depth = wall + 2 * Math.min(8, wall * 0.08); // el marco sobresale un poco
  const side = p.hinge === 'derecha' ? -1 : 1; // lado de la manilla
  const frame = [
    [f, h, depth, -(w - f) / 2, 0, 0],
    [f, h, depth, (w - f) / 2, 0, 0],
    [w - 2 * f, f, depth, 0, (h - f) / 2, 0]
  ];
  const panel = [];
  if (p.type === 'ventana') {
    frame.push([w - 2 * f, f, depth, 0, -(h - f) / 2, 0]);
    frame.push([w, f * 0.6, depth * 1.12, 0, -h / 2 + f * 0.3, 0]); // alfeizar
    const mid = Math.min(wall * 0.35, f);
    if (w > h * 0.7) frame.push([f * 0.7, h - 2 * f, mid, 0, 0, 0]); // dos hojas
    panel.push([w - 2 * f, h - 2 * f, Math.min(6, wall * 0.1), 0, 0, 0]);
  } else {
    const lw = w - 2 * f, lh = h - f, t = Math.min(45, wall * 0.4);
    panel.push([lw, lh, t, 0, -f / 2, 0]);
    // dos cuarterones que sobresalen de la hoja
    panel.push([lw * 0.68, lh * 0.34, t * 1.3, 0, -f / 2 + lh * 0.24, 0]);
    panel.push([lw * 0.68, lh * 0.34, t * 1.3, 0, -f / 2 - lh * 0.24, 0]);
    frame.push([f * 0.6, f * 0.6, t * 2.4, side * (lw / 2 - f), -h / 2 + h * 0.48, 0]); // manilla
  }
  return joinBoxes([frame, panel]);
}

export function openingPanelMaterial(p) {
  const glass = p && p.type === 'ventana';
  return new THREE.MeshPhysicalMaterial(glass
    ? { color: 0x9fd4f0, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.35, depthWrite: false }
    : { color: 0x9c6b43, roughness: 0.6, metalness: 0.02 });
}

export function createOpenings(ctx) {
  const { sceneObjects, showToast } = ctx;
  const all = () => [...sceneObjects.values()];
  const isOpening = (e) => !!(e && e.kind === 'opening');
  const shown = (e) => e.visible && !ctx.isAncestorHidden(e);
  const worldScale = (node) => {
    node.updateWorldMatrix(true, false);
    return new THREE.Vector3().setFromMatrixScale(node.matrixWorld);
  };
  const localBox = (geo) => { if (!geo.boundingBox) geo.computeBoundingBox(); return geo.boundingBox; };
  const worldBox = (e) => {
    e.mesh.updateWorldMatrix(true, false);
    return localBox(e.mesh.geometry).clone().applyMatrix4(e.mesh.matrixWorld);
  };

  // --- En que se puede poner una abertura ---
  const isHost = (e) => (e.kind === 'wall' || e.kind === 'cube' || e.kind === 'boolean') && !!e.mesh.geometry &&
    shown(e) && !ctx.isBoolOperand(e) && !Array.isArray(e.mesh.material);
  const probeMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  const probe = new THREE.Raycaster();

  // Lo que se avanza desde "from" hasta salir de la madera
  function reach(host, from, dir) {
    const solid = new THREE.Mesh(host.mesh.geometry, probeMat);
    solid.matrixWorld.copy(host.mesh.matrixWorld);
    probe.set(from, dir);
    probe.near = 0;
    probe.far = Infinity;
    const hit = probe.intersectObject(solid, false)[0];
    return hit ? hit.distance : Infinity;
  }

  function maxThickness(host) {
    const s = worldScale(host.mesh);
    if (host.kind === 'wall') return (host.wallWidth || 0) * Math.max(Math.abs(s.x), Math.abs(s.z)) * 1.25 + 1;
    const size = localBox(host.mesh.geometry).getSize(new THREE.Vector3());
    return Math.min(500, size.x * Math.abs(s.x), size.z * Math.abs(s.z)) * 1.1 + 0.5;
  }

  // Grosor del muro bajo un punto de una cara ancha (null si es un canto o la punta)
  function thicknessAt(host, point, n) {
    const d = reach(host, point.clone().addScaledVector(n, -0.05), n.clone().negate()) + 0.05;
    return d >= 1 && d <= maxThickness(host) ? d : null;
  }

  // Donde queda la abertura si se apoya en esa cara. "p" trae el tamaño que se quiere.
  function fit(host, point, n, p, bottom) {
    const thick = thicknessAt(host, point, n);
    if (thick == null) return null;
    const hb = worldBox(host);
    const tall = hb.max.y - hb.min.y;
    if (tall < 2) return null;
    const h = Math.min(p.wantH, tall * (p.type === 'puerta' ? 0.97 : 0.9));
    const sill = p.type === 'puerta' ? 0 : Math.max(0, Math.min(bottom != null ? bottom - hb.min.y : p.sill, tall - h));
    const y = hb.min.y + sill + h / 2;
    const t = new THREE.Vector3(n.z, 0, -n.x);
    const face = new THREE.Vector3(point.x, y, point.z);
    // cuanto muro hay a cada lado, mirando justo por dentro de las dos caras
    const room = (dir) => Math.min(...[Math.min(0.5, thick * 0.2), thick - Math.min(0.5, thick * 0.2)]
      .map((deep) => reach(host, face.clone().addScaledVector(n, -deep), dir)));
    const a = room(t), b = room(t.clone().negate());
    let w = p.wantW, shift = 0;
    if (Number.isFinite(a) && Number.isFinite(b)) {
      w = Math.min(w, Math.max(2, (a + b) * 0.98));
      if (a < w / 2) shift = a - w / 2;
      else if (b < w / 2) shift = w / 2 - b;
    }
    const pos = face.clone().addScaledVector(n, -thick / 2).addScaledVector(t, shift);
    return {
      pos, quat: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(n.x, n.z)),
      params: { ...p, w: tidy(w), h: tidy(h), sill: tidy(sill), wall: tidy(thick) }
    };
  }

  // La cara ancha de muro mas cercana a un punto donde quepa "want" (una puerta
  // o ventana). Sin "want", la mas cercana que no sea un canto.
  function nearest(point, limit, prefer, want) {
    const tri = new THREE.Triangle(), n = new THREE.Vector3(), q = new THREE.Vector3(), mid = new THREE.Vector3();
    const found = [];
    all().filter(isHost).forEach((host) => {
      const geo = host.mesh.geometry;
      const pos = geo.attributes.position, index = geo.index;
      const count = index ? index.count : pos.count;
      if (count > 12000 || worldBox(host).distanceToPoint(point) > limit) return;
      for (let i = 0; i + 2 < count; i += 3) {
        [tri.a, tri.b, tri.c].forEach((v, k) => v.fromBufferAttribute(pos, index ? index.getX(i + k) : i + k).applyMatrix4(host.mesh.matrixWorld));
        tri.getNormal(n);
        if (n.lengthSq() < 0.5 || Math.abs(n.y) > 0.2) continue;
        tri.closestPointToPoint(point, q);
        const dist = q.distanceTo(point);
        if (dist > limit) continue;
        tri.getMidpoint(mid);
        const at = q.clone().lerp(mid, 1e-7); // apenas hacia adentro, para no caer justo en el borde
        const flat = new THREE.Vector3(n.x, 0, n.z).normalize();
        // de las dos caras del muro, la que mira hacia donde ya miraba
        found.push({ host, point: at, n: flat, score: dist - (prefer ? flat.dot(prefer) * 0.5 : 0) });
      }
    });
    found.sort((a, b) => a.score - b.score);
    if (!want) return found.find((c) => thicknessAt(c.host, c.point, c.n) != null) || null;
    // en una esquina curva o en la punta no cabe: se sigue en el muro derecho
    let best = null, wide = want.wantW * 0.5;
    for (const c of found.slice(0, 150)) {
      const to = fit(c.host, c.point, c.n, want, want.bottom);
      if (!to) continue;
      const w = to.params.w;
      delete to.params.bottom;
      if (w >= want.wantW * 0.9) return { ...c, to };
      if (w > wide) { wide = w; best = { ...c, to }; }
    }
    return best;
  }

  function setWorld(entry, pos, quat) {
    const parent = entry.mesh.parent;
    parent.updateWorldMatrix(true, false);
    new THREE.Matrix4().compose(pos, quat, new THREE.Vector3(1, 1, 1))
      .premultiply(parent.matrixWorld.clone().invert())
      .decompose(entry.mesh.position, entry.mesh.quaternion, entry.mesh.scale);
    entry.mesh.position.set(...entry.mesh.position.toArray().map(tidy));
    const r = entry.mesh.rotation;
    r.set(...[r.x, r.y, r.z].map((v) => Math.round(v * 1e6) / 1e6 || 0));
    entry.mesh.scale.set(...entry.mesh.scale.toArray().map((v) => Math.round(v * 1e7) / 1e7));
    entry.mesh.updateWorldMatrix(false, true);
  }

  const parentScales = new Map(); // id -> escala del muro la ultima vez
  // sin decimales de sobra: si no, cada guardado parece un cambio para Deshacer
  const tidy = (v) => Math.round(v * 100) / 100 || 0;

  // Estirada con los tiradores o con las medidas: pasa a ser su medida real.
  // Si lo que se estiro fue el muro, la abertura no cambia.
  function bake(entry) {
    const s = worldScale(entry.mesh);
    const ps = worldScale(entry.mesh.parent).toArray().map((v) => v.toFixed(3)).join();
    const wallChanged = parentScales.has(entry.id) && parentScales.get(entry.id) !== ps;
    parentScales.set(entry.id, ps);
    const sx = Math.abs(s.x), sy = Math.abs(s.y);
    const p = entry.primParams;
    if (!wallChanged && (Math.abs(sx - 1) > 0.002 || Math.abs(sy - 1) > 0.002)) {
      const r = (v) => Math.round(v * 10) / 10;
      if (Math.abs(sx - 1) > 0.002) p.wantW = p.w = r(p.w * sx);
      if (Math.abs(sy - 1) > 0.002) p.wantH = p.h = r(p.h * sy);
    }
  }

  // Deja la abertura bien metida en su muro. "fromParams": manda la altura
  // escrita en sus medidas y no la que tiene en pantalla.
  function settle(entry, { fromParams = false, reparent = true } = {}) {
    const p = entry.primParams = { ...entry.primParams };
    if (p.wantW == null) p.wantW = p.w;
    if (p.wantH == null) p.wantH = p.h;
    entry.mesh.updateWorldMatrix(true, false);
    const at = new THREE.Vector3(), quat = new THREE.Quaternion(), scale = new THREE.Vector3();
    entry.mesh.matrixWorld.decompose(at, quat, scale);
    const facing = new THREE.Vector3(0, 0, 1).applyQuaternion(quat);
    const bottom = fromParams ? null : at.y - p.h / 2;
    const spot = nearest(at, Math.max(40, p.wantW * 0.75, p.wall * 1.5), facing, { ...p, bottom });
    const to = spot && spot.to;
    if (to) {
      if (reparent && entry.parentId !== spot.host.id && ctx.generatorOfCopy(entry.id) == null) ctx.reparent(entry, spot.host.id);
      entry.primParams = to.params;
      setWorld(entry, to.pos, to.quat);
      parentScales.set(entry.id, worldScale(entry.mesh.parent).toArray().map((v) => v.toFixed(3)).join());
    } else {
      setWorld(entry, at, quat);
    }
    ctx.rebuild(entry);
  }

  const originals = () => all().filter((e) => isOpening(e) && ctx.generatorOfCopy(e.id) == null && !ctx.isLocked(e));

  // Antes de guardar cada paso: medidas al dia y cada una en su muro
  function sync() {
    originals().forEach((e) => {
      bake(e);
      settle(e);
    });
  }

  // --- Huecos (solo de vista) ---
  const cache = new Map(); // id del muro -> { key, base, geo, next }
  const swapped = [];

  function cutter(o, hostMatrix) {
    const p = o.primParams;
    const floor = p.sill < 0.5 ? 1 : 0; // la puerta corta tambien el canto de abajo
    const box = new THREE.BoxGeometry(p.w - 2 * EPS, p.h - EPS + floor, p.wall + 1);
    box.translate(0, -floor / 2 - EPS / 2, 0);
    const local = new THREE.Matrix4().multiplyMatrices(hostMatrix.clone().invert(), o.mesh.matrixWorld);
    box.applyMatrix4(local);
    return box;
  }

  function cutHoles(source, matrix, holes) {
    let acc = source.clone();
    holes.forEach((o) => {
      const c = cutter(o, matrix);
      const out = performBooleanCSG(new THREE.Mesh(acc), new THREE.Mesh(c), 'subtract');
      c.dispose();
      if (out && out.attributes.position.count >= 3) { acc.dispose(); acc = out; }
    });
    return acc;
  }

  function drill(force) {
    const holes = all().filter((e) => isOpening(e) && shown(e) && !ctx.isBoolOperand(e)).map((o) => {
      o.mesh.updateWorldMatrix(true, false);
      const p = o.primParams;
      const box = new THREE.Box3(new THREE.Vector3(-p.w / 2, -p.h / 2, -p.wall / 2), new THREE.Vector3(p.w / 2, p.h / 2, p.wall / 2))
        .applyMatrix4(o.mesh.matrixWorld).expandByScalar(-0.3);
      return { o, box, key: `${p.w},${p.h},${p.wall},${p.sill < 0.5}|${o.mesh.matrixWorld.elements.map((v) => v.toFixed(3))}` };
    });
    const live = new Set();
    if (holes.length) {
      const parents = new Set(holes.map((h) => h.o.parentId));
      all().forEach((e) => {
        if (!isHost(e) || (e.kind !== 'wall' && !parents.has(e.id))) return;
        const geo = e.mesh.geometry;
        const box = worldBox(e);
        const mine = holes.filter((h) => h.box.intersectsBox(box));
        if (!mine.length) return;
        const source = ctx.sourceGeometry(e);
        if ((source.index || source.attributes.position).count > 24000) return;
        live.add(e.id);
        const key = `${geo.uuid}:${geo.attributes.position.version}:${e.mesh.matrixWorld.elements.map((v) => v.toFixed(3))}|${mine.map((h) => h.key).join('|')}`;
        const old = cache.get(e.id);
        const now = performance.now();
        if (old && (old.key === key || (!force && now < old.next))) return;
        let acc;
        try {
          acc = cutHoles(source, e.mesh.matrixWorld, mine.map((h) => h.o));
        } catch (err) {
          console.error('No se pudo abrir el hueco en la pieza', e.id, err);
          acc = source.clone();
        }
        if (old) old.geo.dispose();
        cache.set(e.id, { key, base: geo, geo: acc, next: performance.now() + (performance.now() - now) * 3 });
      });
    }
    cache.forEach((c, id) => { if (!live.has(id)) { c.geo.dispose(); cache.delete(id); } });
  }

  function showHoles() {
    cache.forEach((c, id) => {
      const e = sceneObjects.get(id);
      if (!e || e.mesh.geometry !== c.base) return;
      swapped.push([e.mesh, c.base]);
      e.mesh.geometry = c.geo;
    });
  }

  function hideHoles() {
    while (swapped.length) { const [mesh, geo] = swapped.pop(); mesh.geometry = geo; }
  }

  function withHoles(fn) {
    drill(true);
    showHoles();
    try { return fn(); } finally { hideHoles(); }
  }

  // El muro sigue entero para tocar: si el toque cae dentro de un hueco, es la abertura
  function pickThrough(point) {
    const found = all().find((o) => {
      if (!isOpening(o) || !shown(o)) return false;
      const p = o.primParams;
      o.mesh.updateWorldMatrix(true, false);
      const q = o.mesh.worldToLocal(point.clone());
      return Math.abs(q.x) <= p.w / 2 && Math.abs(q.y) <= p.h / 2 && Math.abs(q.z) <= p.wall / 2 + 2;
    });
    return found ? found.id : null;
  }

  // --- Poner tocando ---
  const choice = { type: 'puerta', w: '', h: '', sill: '', hinge: 'izquierda' };
  let armed = false;
  let panel = null;

  function place(host, point, n) {
    const def = OPENINGS[choice.type];
    const hb = worldBox(host);
    const tall = hb.max.y - hb.min.y;
    // en una maqueta chica las medidas comunes se achican en la misma proporcion
    const k = tall >= REAL_WALL ? 1 : tall / 2400;
    const val = (typed, usual) => (parseFloat(typed) > 0 ? parseFloat(typed) : Math.round(usual * k));
    const sill = choice.type === 'ventana' ? (parseFloat(choice.sill) >= 0 ? parseFloat(choice.sill) : Math.round(def.sill * k)) : 0;
    const want = { type: choice.type, wantW: val(choice.w, def.w), wantH: val(choice.h, def.h), sill, hinge: choice.hinge };
    const to = fit(host, point, n, { ...want, w: want.wantW, h: want.wantH });
    if (!to) return false;
    ctx.add(host.id, { name: def.label, params: to.params, position: to.pos, quaternion: to.quat, color: 0xf1ede4 });
    const p = to.params;
    showToast(`${def.label.slice(3)} puesta: ${Math.round(p.w)} × ${Math.round(p.h)} mm. Muévela con las flechas; el hueco la sigue.`, 'success');
    return true;
  }

  function tap(clientX, clientY, rect, cam) {
    if (!armed) return false;
    const ndc = new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    probe.setFromCamera(ndc, cam);
    probe.near = 0;
    probe.far = Infinity;
    const hosts = all().filter(isHost);
    hosts.forEach((e) => e.mesh.updateWorldMatrix(true, false));
    const hit = probe.intersectObjects(hosts.map((e) => e.mesh), false)[0];
    if (!hit) { showToast('Toca el muro donde va.', 'info'); return true; }
    if (pickThrough(hit.point) != null) return false; // ya hay una ahi: se elige
    const host = hosts.find((e) => e.mesh === hit.object);
    const n = hit.face.normal.clone().transformDirection(host.mesh.matrixWorld);
    if (Math.abs(n.y) > 0.5) {
      // desde arriba se toca el canto de encima: se usa la cara mas cercana
      const spot = nearest(hit.point.clone().setY(hit.point.y - 0.5), maxThickness(host), null);
      if (spot && place(spot.host, spot.point, spot.n)) disarm();
      else showToast('Toca una cara ancha del muro.', 'info');
      return true;
    }
    n.setY(0).normalize();
    if (place(host, hit.point, n)) disarm();
    else showToast('Ahí no cabe: toca una cara ancha del muro.', 'info');
    return true;
  }

  function disarm() { armed = false; render(); }

  // --- Panel ---
  function el(tag, props = {}, ...kids) {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...kids);
    return node;
  }

  function number(label, key) {
    const input = el('input', { type: 'number', inputMode: 'decimal', min: '0', value: choice[key], placeholder: 'automático' });
    input.dataset.stepper = 'done'; // sin flechitas: vacio significa automatico
    input.addEventListener('change', () => { choice[key] = input.value; });
    input.addEventListener('input', () => { choice[key] = input.value; });
    return el('label', {}, el('span', { textContent: label }), input);
  }

  function button(text, onClick, cls = '') {
    const b = el('button', { type: 'button', textContent: text, className: cls });
    b.addEventListener('click', onClick);
    return b;
  }

  function render() {
    if (!panel) return;
    const kind = (type) => button(OPENINGS[type].label, () => {
      if (choice.type !== type) { choice.w = choice.h = choice.sill = ''; }
      choice.type = type;
      armed = true;
      render();
    }, choice.type === type ? 'on' : '');
    const hinge = el('select', {}, el('option', { value: 'izquierda', textContent: 'a la derecha' }), el('option', { value: 'derecha', textContent: 'a la izquierda' }));
    hinge.value = choice.hinge;
    hinge.addEventListener('change', () => { choice.hinge = hinge.value; });
    const close = button('✕', hide, 'close');
    close.title = 'Cerrar';
    panel.replaceChildren(
      el('header', {}, el('b', { textContent: 'Puertas y ventanas' }), close),
      el('footer', {}, kind('puerta'), kind('ventana')),
      number('Ancho mm', 'w'),
      number('Alto mm', 'h'),
      ...(choice.type === 'ventana' ? [number('Del piso', 'sill')] : [el('label', {}, el('span', { textContent: 'Manilla' }), hinge)]),
      button(armed ? '👆 Ahora toca el muro' : '➕ Poner otra', () => { armed = !armed; render(); }, armed ? 'on' : 'main')
    );
  }

  function open(type) {
    if (!panel) {
      document.head.append(el('style', { textContent: `
        #opPanel{position:absolute;left:10px;top:10px;z-index:30;width:218px;display:flex;flex-direction:column;gap:6px;padding:9px;
          background:rgba(32,32,34,.96);border:1px solid #454545;border-radius:8px;color:#ddd;font-size:12px;box-shadow:0 6px 18px rgba(0,0,0,.4)}
        #opPanel header{display:flex;justify-content:space-between;align-items:center}
        #opPanel label{display:flex;align-items:center;gap:6px}
        #opPanel label span{width:62px;white-space:nowrap;color:#a0a0a0}
        #opPanel input,#opPanel select{flex:1;min-width:0;background:#1f1f1f;color:#eee;border:1px solid #454545;border-radius:4px;padding:5px}
        #opPanel button{background:#3a3a3d;color:#eee;border:1px solid #505055;border-radius:5px;padding:8px;cursor:pointer;font-size:12px}
        #opPanel button.on{background:#2f6fb0;border-color:#5aa0e0}
        #opPanel button.main{background:#2e7d4f;border-color:#56b981;font-weight:600}
        #opPanel button.close{padding:2px 8px}
        #opPanel footer{display:flex;gap:6px}
        #opPanel footer button{flex:1}` }));
      panel = el('div', { id: 'opPanel' });
      ['pointerdown', 'wheel', 'dblclick', 'keydown'].forEach((n) => panel.addEventListener(n, (e) => e.stopPropagation()));
      ctx.wrap.append(panel);
    }
    if (type && OPENINGS[type]) {
      if (choice.type !== type) { choice.w = choice.h = choice.sill = ''; }
      choice.type = type;
    }
    armed = true;
    panel.style.display = 'flex';
    render();
  }

  function hide() {
    armed = false;
    if (panel) panel.style.display = 'none';
  }

  window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && armed) disarm(); });

  return { open, hide, tap, sync, settle, drill, showHoles, hideHoles, withHoles, pickThrough };
}
