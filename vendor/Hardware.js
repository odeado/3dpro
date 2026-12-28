import * as THREE from './three.module.js';
import { performBooleanCSG } from './CSG.js';

// HERRAJES: pernos soberbios, tornillos para madera y tapones en medidas
// reales (mm). Cada uno es una figura 'hardware' que guarda solo sus medidas
// en primParams = { type, d, len, depth }; la forma se arma al abrir.
// El origen es donde se apoya en la madera y +Y apunta hacia afuera.

const IN = 25.4;
const PERNOS = [ // d nominal, entre caras, alto de cabeza, nucleo, hilos por pulgada
  { d: 1 / 4, label: '1/4"', s: 7 / 16, k: 11 / 64, root: 0.173, tpi: 10 },
  { d: 5 / 16, label: '5/16"', s: 1 / 2, k: 7 / 32, root: 0.227, tpi: 9 },
  { d: 3 / 8, label: '3/8"', s: 9 / 16, k: 1 / 4, root: 0.265, tpi: 7 },
  { d: 1 / 2, label: '1/2"', s: 3 / 4, k: 11 / 32, root: 0.371, tpi: 6 }
];
const LARGOS_PERNO = [[1, '1"'], [1.5, '1 1/2"'], [2, '2"'], [2.5, '2 1/2"'], [3, '3"'], [4, '4"'], [5, '5"']];
const TORNILLOS = [3, 3.5, 4, 4.5, 5, 6];
const LARGOS_TORNILLO = [12, 16, 20, 25, 30, 35, 40, 50, 60, 70, 80];
const COLORES = [['auto', 'Como la pieza'], ['#f2f2f0', 'Blanco'], ['#1b1b1d', 'Negro'], ['#8e9399', 'Gris'], ['#6b4226', 'Café'], ['#d9b382', 'Haya']];

const TYPES = {
  perno: { label: 'Perno soberbio', group: 'Pernos', color: 0xb9bec6, metalness: 0.85, roughness: 0.38 },
  tornillo: { label: 'Tornillo para madera', group: 'Tornillos', color: 0xc9ac62, metalness: 0.85, roughness: 0.35 },
  tapon: { label: 'Tapón', group: 'Tapones', color: 0xf2f2f0, metalness: 0, roughness: 0.55 }
};

const num = (v) => String(v).replace('.', ',');
const pernoSpec = (d) => PERNOS.find((p) => Math.abs(p.d * IN - d) < 0.05) || PERNOS[0];

export function hardwareName(hw) {
  if (hw.type === 'perno') {
    const l = LARGOS_PERNO.find(([v]) => Math.abs(v * IN - hw.len) < 0.05);
    return `Perno soberbio ${pernoSpec(hw.d).label} × ${l ? l[1] : num(Math.round(hw.len)) + ' mm'}`;
  }
  if (hw.type === 'tornillo') return `Tornillo ${num(hw.d)} × ${hw.len} mm`;
  return `Tapón ${num(Math.round(hw.d * 10) / 10)} mm`;
}

// --- Formas ---
function merge(parts) {
  const flat = parts.map((g) => (g.index ? g.toNonIndexed() : g));
  const out = new THREE.BufferGeometry();
  for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]]) {
    const total = flat.reduce((n, g) => n + g.attributes[name].array.length, 0);
    const arr = new Float32Array(total);
    let at = 0;
    flat.forEach((g) => { arr.set(g.attributes[name].array, at); at += g.attributes[name].array.length; });
    out.setAttribute(name, new THREE.BufferAttribute(arr, size));
  }
  flat.forEach((g) => g.dispose());
  parts.forEach((g) => g.dispose());
  out.computeBoundingBox();
  out.computeBoundingSphere();
  return out;
}

const faceted = (g) => { const f = g.index ? g.toNonIndexed() : g.clone(); g.dispose(); f.computeVertexNormals(); return f; };
const lathe = (pts, segs = 28) => faceted(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), segs));

// Rosca: un cilindro cuyo radio sube y baja en helice, terminado en punta
function thread(outer, root, top, bottom, pitch) {
  const SEG = 18, rings = Math.max(8, Math.ceil(((top - bottom) / pitch) * 6));
  const tip = Math.min((top - bottom) * 0.6, outer * 2.4);
  const pos = [], uv = [], index = [];
  for (let i = 0; i <= rings; i++) {
    const y = bottom + ((top - bottom) * i) / rings;
    const taper = Math.min(1, 0.04 + (y - bottom) / tip);
    for (let j = 0; j <= SEG; j++) {
      const a = (j / SEG) * Math.PI * 2;
      const phase = ((y / pitch + (j % SEG) / SEG) % 1 + 1) % 1;
      const r = (root + (outer - root) * (1 - Math.abs(phase * 2 - 1))) * taper;
      pos.push(r * Math.cos(a), y, r * Math.sin(a));
      uv.push(j / SEG, i / rings);
    }
  }
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < SEG; j++) {
      const a = i * (SEG + 1) + j, b = a + SEG + 1;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

function pernoGeometry({ d, len }) {
  const p = pernoSpec(d);
  const r = (p.d * IN) / 2, k = p.k * IN, R = (p.s * IN) / Math.sqrt(3), washer = 1.4;
  const smoothLen = len * 0.35;
  const head = new THREE.CylinderGeometry(R * 0.96, R, k, 6).translate(0, washer + k / 2, 0);
  const disc = lathe([[0, 0], [R * 1.25, 0], [R * 1.25, washer], [0, washer]]);
  const neck = new THREE.CylinderGeometry(r, r, smoothLen, 20, 1, true).translate(0, -smoothLen / 2, 0);
  return merge([faceted(head), disc, neck, thread(r, (p.root * IN) / 2, -smoothLen, -len, IN / p.tpi)]);
}

function tornilloGeometry({ d, len }) {
  const r = d / 2, R = d, head = R - r, top = 0.2, slot = Math.min(head * 0.75, d * 0.45);
  // Cabeza plana avellanada con su cruz
  const face = new THREE.Shape().absarc(0, 0, R, 0, Math.PI * 2, false);
  const a = R * 0.58, b = R * 0.14;
  const cross = [[-b, a], [b, a], [b, b], [a, b], [a, -b], [b, -b], [b, -a], [-b, -a], [-b, -b], [-a, -b], [-a, b], [-b, b]];
  face.holes.push(new THREE.Path(cross.map(([x, y]) => new THREE.Vector2(x, y))));
  const cap = new THREE.ExtrudeGeometry(face, { depth: slot, bevelEnabled: false, curveSegments: 14 })
    .rotateX(-Math.PI / 2).translate(0, top - slot, 0);
  const cone = lathe([[r * 0.8, -head], [R, top - slot], [0, top - slot]]);
  const smoothLen = Math.max(head + 0.5, len * 0.3);
  const neck = new THREE.CylinderGeometry(r * 0.82, r * 0.82, smoothLen - head, 16, 1, true)
    .translate(0, -(head + smoothLen) / 2, 0);
  return merge([cap, cone, neck, thread(r, r * 0.68, -smoothLen, -len, d * 0.5)]);
}

function taponGeometry({ d, len }) {
  const r = d / 2 - 0.15, R = d / 2 + Math.max(1, d * 0.12), h = Math.max(1.2, Math.min(2.5, d * 0.12));
  return lathe([[0, -len], [r * 0.82, -len], [r, -len + 1.2], [r, 0], [R, 0], [R, h * 0.45], [R * 0.82, h * 0.85], [R * 0.45, h], [0, h]], 32);
}

export function buildHardwareGeometry(hw) {
  if (hw.type === 'perno') return pernoGeometry(hw);
  if (hw.type === 'tapon') return taponGeometry(hw);
  return tornilloGeometry(hw);
}

// --- Agujeros y tapitas ---
const WASHER = 1.4, CAP = 4; // golilla y largo de la tapita, mm
const headHeight = (d) => pernoSpec(d).k * IN;
const sunkDepth = (d) => WASHER + headHeight(d) + CAP + 0.4; // cuanto se esconde el perno
const boreRadius = (d) => ((pernoSpec(d).s * IN) / Math.sqrt(3)) * 1.25 + 0.8;

// El hueco que deja en la madera, con el mismo origen que la pieza
function holeShape(hw) {
  const r = hw.type === 'perno' ? (pernoSpec(hw.d).d * IN) / 2 + 0.2 : hw.d / 2 + 0.15;
  const end = -hw.len - 0.5;
  let pts, radius = r, top = 1;
  if (hw.type === 'tornillo') {
    radius = hw.d + 0.1; // avellanado de la cabeza plana
    pts = [[0, end], [r, end], [r, -hw.d / 2], [radius, 0], [radius, top], [0, top]];
  } else if (hw.sunk) {
    radius = boreRadius(hw.d); // rebaje donde entran la cabeza y la tapita
    top = hw.sunk + 1;
    pts = [[0, end], [r, end], [r, 0], [radius, 0], [radius, top], [0, top]];
  } else {
    pts = [[0, end], [r, end], [r, top], [0, top]];
  }
  return { pts, box: new THREE.Box3(new THREE.Vector3(-radius, end, -radius), new THREE.Vector3(radius, top, radius)) };
}

// --- Colocacion y panel ---
const HOLE_KINDS = ['cylinder', 'cone', 'capsule'];
const UP = new THREE.Vector3(0, 1, 0);

export function createHardware(ctx) {
  const { wrap, sceneObjects, showToast } = ctx;
  const ray = new THREE.Raycaster(); // el del toque
  const probe = new THREE.Raycaster(); // el que recorre los agujeros
  probe.layers.enableAll(); // las piezas de adentro de un Booleano estan en otra capa
  const choice = { type: 'tornillo', perno: { d: 0.25 * IN, len: 2 * IN }, tornillo: { d: 4, len: 30 }, color: 'auto', perJoint: 0 };
  let panel = null, touching = false;

  const all = () => Array.from(sceneObjects.values());
  const solid = (e) => e.visible && e.mesh.isMesh && e.mesh.geometry.attributes.position &&
    !['null', 'spline', 'hair', 'decal', 'light-point', 'light-spot', 'camera'].includes(e.kind) && !ctx.isAncestorHidden(e);

  // Grupo donde queda el herraje: el primero hacia arriba que sea un Nulo
  // normal (no un Clonador/Simetria ni una copia, que se rehacen solos)
  function homeOf(entry) {
    let p = entry ? sceneObjects.get(entry.parentId) : null;
    while (p && (p.kind !== 'null' || ctx.isGenerator(p) || ctx.generatorOfCopy(p.id) != null)) p = sceneObjects.get(p.parentId);
    return p ? p.id : null;
  }

  // Donde el eje de un cilindro sale de la madera
  function openingsOf(cutter, hosts) {
    cutter.mesh.updateWorldMatrix(true, false);
    const geo = cutter.mesh.geometry;
    geo.computeBoundingBox();
    const size = geo.boundingBox.getSize(new THREE.Vector3());
    const scale = cutter.mesh.getWorldScale(new THREE.Vector3());
    const length = size.y * Math.abs(scale.y);
    const radius = (size.x * Math.abs(scale.x) + size.z * Math.abs(scale.z)) / 4;
    const center = geo.boundingBox.getCenter(new THREE.Vector3()).applyMatrix4(cutter.mesh.matrixWorld);
    const axis = UP.clone().applyQuaternion(cutter.mesh.getWorldQuaternion(new THREE.Quaternion())).normalize();
    const meshes = hosts.map((h) => {
      h.mesh.updateWorldMatrix(true, false);
      const m = new THREE.Mesh(ctx.sourceGeometry(h), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
      m.matrixAutoUpdate = false;
      m.matrixWorld.copy(h.mesh.matrixWorld);
      m.userData.host = h;
      return m;
    });
    probe.set(center.clone().addScaledVector(axis, -(length / 2 + 0.6)), axis);
    probe.far = length + 1.2;
    const hits = [];
    meshes.forEach((m) => {
      probe.intersectObject(m, false).forEach((h) => {
        const n = h.face.normal.clone().applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(m.matrixWorld));
        const sign = n.dot(axis) >= 0 ? 1 : -1;
        if (!hits.some((o) => o.host === m.userData.host && Math.abs(o.t - h.distance) < 0.3)) {
          hits.push({ t: h.distance, point: h.point, sign, host: m.userData.host });
        }
      });
      m.material.dispose();
    });
    // Donde dos tablas se tocan no hay boca: ahi el agujero sigue de largo
    const open = hits.filter((a) => !hits.some((b) => b !== a && b.sign !== a.sign && Math.abs(b.t - a.t) < 0.6));
    open.sort((a, b) => a.t - b.t);
    const depth = open.length > 1 ? open[open.length - 1].t - open[0].t : 0;
    return {
      center, axis, length, radius,
      mouths: open.map((h) => ({ p: h.point, n: axis.clone().multiplyScalar(h.sign), r: radius, depth, host: h.host }))
    };
  }

  function woodEntries() {
    return all().filter((e) => solid(e) && e.kind !== 'hardware' && !HOLE_KINDS.includes(e.kind) && !ctx.isBoolOperand(e));
  }

  // Cilindros que marcan agujeros: los de lo elegido; si no hay, los que
  // estan cortando un Booleano
  function holeCutters() {
    const picked = new Set();
    ctx.selectionIds().forEach((id) => ctx.subtreeIds(id).forEach((i) => picked.add(i)));
    let cutters = all().filter((e) => picked.has(e.id) && HOLE_KINDS.includes(e.kind) && e.visible);
    const fromSelection = cutters.length > 0;
    if (!fromSelection) {
      cutters = all().filter((e) => {
        if (!HOLE_KINDS.includes(e.kind) || !e.visible || !ctx.isBoolOperand(e)) return false;
        const bool = sceneObjects.get(e.parentId);
        return bool.boolOp === 'subtract' && !ctx.isAncestorHidden(bool) && ctx.boolOperands(bool)[0] !== e;
      });
    }
    return { cutters, fromSelection };
  }

  function mouthsFor(cutter) {
    const operand = ctx.isBoolOperand(cutter);
    const bool = operand ? sceneObjects.get(cutter.parentId) : null;
    const hosts = operand ? [ctx.boolOperands(bool)[0]] : woodEntries();
    const info = openingsOf(cutter, hosts);
    info.home = homeOf(operand ? bool : (info.mouths[0] ? info.mouths[0].host : cutter));
    info.hostColor = operand ? bool : null;
    return info;
  }

  function sceneCenter() {
    const box = new THREE.Box3();
    woodEntries().forEach((e) => box.expandByObject(e.mesh));
    return box.isEmpty() ? new THREE.Vector3() : box.getCenter(new THREE.Vector3());
  }

  const upOf = (e) => UP.clone().applyQuaternion(e.mesh.getWorldQuaternion(new THREE.Quaternion()));
  // Punto de la superficie donde esta puesto (un perno con tapita queda hundido)
  const surfaceOf = (e) => e.mesh.getWorldPosition(new THREE.Vector3()).addScaledVector(upOf(e), e.primParams.sunk || 0);
  const isA = (e, type) => e && e.kind === 'hardware' && e.primParams && e.primParams.type === type;

  const occupied = (type, p) => all().some((e) => e.kind === 'hardware' && e.primParams &&
    (e.primParams.type === 'tapon') === (type === 'tapon') && surfaceOf(e).distanceTo(p) < 1.5);

  const capOf = (perno) => {
    const p = surfaceOf(perno);
    return all().find((e) => isA(e, 'tapon') && surfaceOf(e).distanceTo(p) < 1.5) || null;
  };

  // Las tapitas de los pernos que estan entre "ids" (para moverlas o borrarlas juntas)
  function capsOf(ids) {
    const set = new Set();
    ids.forEach((id) => ctx.subtreeIds(id).forEach((i) => set.add(i)));
    return [...set].map((id) => sceneObjects.get(id)).filter((e) => isA(e, 'perno') && e.primParams.sunk)
      .map(capOf).filter((c) => c && !set.has(c.id)).map((c) => c.id);
  }

  function sink(perno, depth) {
    const up = upOf(perno), at = perno.mesh.getWorldPosition(new THREE.Vector3());
    at.addScaledVector(up, (perno.primParams.sunk || 0) - depth);
    perno.mesh.updateWorldMatrix(true, false);
    perno.mesh.position.copy(perno.mesh.parent.worldToLocal(at));
    perno.mesh.updateWorldMatrix(false, false);
    perno.primParams = { ...perno.primParams, sunk: depth };
  }

  // Tapita sobre un perno soberbio: el perno se hunde y queda tapado
  function cap(perno) {
    if (capOf(perno)) return false;
    sink(perno, sunkDepth(perno.primParams.d));
    const p = surfaceOf(perno), up = upOf(perno);
    probe.set(p.clone().addScaledVector(up, 1), up.clone().negate());
    probe.far = 4;
    const wood = all().filter((e) => solid(e) && e.kind !== 'hardware' && !ctx.isBoolOperand(e));
    wood.forEach((e) => e.mesh.updateWorldMatrix(true, false));
    const hit = probe.intersectObjects(wood.map((e) => e.mesh), false)[0];
    const host = hit && wood.find((e) => e.mesh === hit.object);
    let home = homeOf(perno);
    const group = sceneObjects.get(home);
    if (group && (group.name || '').toLowerCase() === TYPES.perno.group.toLowerCase()) home = homeOf(group);
    const hw = { type: 'tapon', d: Math.round(boreRadius(perno.primParams.d) * 20) / 10, len: CAP, depth: 0 };
    const look = TYPES.tapon;
    ctx.addPiece(groupFor(look.group, home), {
      hw, name: hardwareName(hw), color: colorFor(host), roughness: look.roughness, metalness: look.metalness,
      position: p, quaternion: new THREE.Quaternion().setFromUnitVectors(UP, up)
    });
    ctx.refreshGenerators();
    return true;
  }

  // Sin tapita el perno vuelve a quedar a la vista
  function uncap(perno) {
    const c = capOf(perno);
    if (!c && !perno.primParams.sunk) return false;
    if (c) ctx.remove(ctx.originalOf(c.id));
    sink(perno, 0);
    ctx.refreshGenerators();
    return true;
  }

  // Los pernos elegidos (o el perno de una tapita elegida), en su original
  function chosenPernos() {
    const ids = new Set();
    picked().forEach((e) => {
      const found = isA(e, 'perno') ? e : all().find((p) => isA(p, 'perno') && p.primParams.sunk && capOf(p) === e);
      if (found) ids.add(ctx.originalOf(found.id));
    });
    return [...ids].map((id) => sceneObjects.get(id)).filter((e) => isA(e, 'perno'));
  }

  function capPicked(on) {
    const items = chosenPernos();
    if (!items.length) { showToast('Primero elige un perno soberbio. Solo ellos llevan tapita.', 'info'); return; }
    const done = items.filter((e) => (on ? cap(e) : uncap(e))).length;
    if (done) ctx.finish();
    else showToast(on ? 'Ya tienen tapita.' : 'No tienen tapita.', 'info');
  }

  // Los agujeros son solo de vista: se calculan sobre una copia de la forma y
  // se muestran al dibujar y al exportar. La pieza y sus medidas no cambian,
  // y el agujero sigue al tornillo si se mueve o se borra.
  const cache = new Map(); // id de la pieza -> { key, base, geo, next }
  const swapped = [];

  // Los agujeros que no se tocan entre si se restan juntos: de a uno la malla
  // se multiplicaba con cada tornillo y la app se quedaba pegada
  function cutHoles(source, matrix, holes) {
    const inverse = matrix.clone().invert();
    const batches = [];
    holes.forEach((h) => {
      const batch = batches.find((list) => !list.some((o) => o.box.intersectsBox(h.box)));
      if (batch) batch.push(h); else batches.push([h]);
    });
    let acc = source.clone();
    batches.forEach((batch) => {
      const parts = batch.map((h) => {
        const lathed = new THREE.LatheGeometry(h.shape.pts.map(([x, y]) => new THREE.Vector2(x, y)), 20);
        const flat = lathed.toNonIndexed().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse, h.e.mesh.matrixWorld));
        lathed.dispose();
        return flat;
      });
      const cutter = merge(parts);
      const out = performBooleanCSG(new THREE.Mesh(acc), new THREE.Mesh(cutter), 'subtract');
      cutter.dispose();
      if (out && out.attributes.position.count >= 3) { acc.dispose(); acc = out; }
    });
    return acc;
  }

  function drill(force) {
    const holes = all().filter((e) => e.kind === 'hardware' && e.primParams && e.primParams.type !== 'tapon' &&
      e.visible && !ctx.isAncestorHidden(e)).map((e) => {
      e.mesh.updateWorldMatrix(true, false);
      const shape = holeShape(e.primParams);
      // un poco mas chica, para no perforar lo que solo lo toca
      const box = shape.box.clone().applyMatrix4(e.mesh.matrixWorld).expandByScalar(-0.3);
      return { e, shape, box, key: JSON.stringify(e.primParams) + e.mesh.matrixWorld.elements.map((v) => v.toFixed(3)) };
    });
    const live = new Set();
    if (holes.length) {
      all().forEach((e) => {
        if (e.kind === 'hardware' || e.kind === 'model' || !solid(e) || ctx.isBoolOperand(e) || Array.isArray(e.mesh.material)) return;
        const geo = e.mesh.geometry;
        if (!geo.boundingBox) geo.computeBoundingBox();
        e.mesh.updateWorldMatrix(true, false);
        const box = geo.boundingBox.clone().applyMatrix4(e.mesh.matrixWorld);
        const mine = holes.filter((h) => h.box.intersectsBox(box));
        if (!mine.length) return;
        const source = ctx.sourceGeometry(e);
        if ((source.index || source.attributes.position).count > 24000) return; // demasiado detalle para calcular
        live.add(e.id);
        const key = `${geo.uuid}:${geo.attributes.position.version}:${e.mesh.matrixWorld.elements.map((v) => v.toFixed(3))}|${mine.map((h) => h.key).join('|')}`;
        const old = cache.get(e.id);
        const now = performance.now();
        if (old && (old.key === key || (!force && now < old.next))) return;
        let acc;
        try {
          acc = cutHoles(source, e.mesh.matrixWorld, mine);
        } catch (err) { // una pieza que no se puede perforar no detiene la pantalla
          console.error('No se pudo perforar la pieza', e.id, err);
          cache.set(e.id, { key, base: geo, geo: source.clone(), next: 0 });
          return;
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

  // Para exportar: el archivo sale con los agujeros
  function withHoles(fn) {
    drill(true);
    showHoles();
    try { return fn(); } finally { hideHoles(); }
  }

  function groupFor(name, parentId) {
    const found = all().find((e) => e.kind === 'null' && !ctx.isGenerator(e) && ctx.generatorOfCopy(e.id) == null &&
      (e.parentId != null ? e.parentId : null) === parentId && (e.name || '').toLowerCase() === name.toLowerCase());
    return found || ctx.addGroup(name, parentId);
  }

  function colorFor(host) {
    if (choice.color !== 'auto') return new THREE.Color(choice.color).getHex();
    const m = host && host.mesh.material;
    const mat = Array.isArray(m) ? m[0] : m;
    return mat && mat.color ? mat.color.getHex() : TYPES.tapon.color;
  }

  const paramsFor = (type, mouth) => ({ type, d: choice[type].d, len: choice[type].len, depth: mouth.depth || 0 });

  function place(mouth, home, joint) {
    const type = choice.type;
    if (occupied(type, mouth.p)) return false;
    const hw = paramsFor(type, mouth);
    if (joint) hw.joint = joint; // entre que dos piezas va, para poder rehacer la union
    const look = TYPES[type];
    const color = look.color;
    const group = groupFor(look.group, home);
    ctx.addPiece(group, {
      hw, name: hardwareName(hw), color, roughness: look.roughness, metalness: look.metalness,
      position: mouth.p, quaternion: new THREE.Quaternion().setFromUnitVectors(UP, mouth.n)
    });
    ctx.refreshGenerators(); // con Simetria, el otro lado aparece solo
    return true;
  }

  function fillHoles() {
    const { cutters, fromSelection } = holeCutters();
    if (!cutters.length) {
      showToast('No encontré agujeros. Elige los cilindros que los marcan, o usa "Tocar donde poner".', 'info');
      return;
    }
    const middle = sceneCenter();
    // Se miden todos antes de poner nada; primero los originales
    const holes = cutters.slice()
      .sort((a, b) => (ctx.generatorOfCopy(a.id) != null) - (ctx.generatorOfCopy(b.id) != null))
      .map(mouthsFor);
    let done = 0, taken = 0;
    holes.forEach((hole) => {
      let mouths = hole.mouths;
      // Con una sola tabla los dos lados empatan: gana el de arriba
      const out = (m) => m.p.clone().sub(middle).dot(m.n) + m.n.y * 0.5;
      if (!mouths.length && fromSelection) {
        const n = hole.axis.clone();
        if (hole.center.clone().sub(middle).dot(n) < 0) n.negate();
        mouths = [{ p: hole.center.clone().addScaledVector(n, hole.length / 2), n, r: hole.radius, depth: 0, host: null }];
      }
      if (mouths.length > 1) mouths = [mouths.slice().sort((a, b) => out(b) - out(a))[0]];
      mouths.forEach((m) => { if (place(m, hole.home)) done++; else taken++; });
    });
    if (!done) {
      showToast(taken ? 'Esos agujeros ya tienen su pieza.' : 'Esos cilindros no salen a la superficie de ninguna pieza.', 'info');
      return;
    }
    ctx.finish();
    showToast(`Listo: ${done} ${done === 1 ? 'pieza puesta' : 'piezas puestas'}.`, 'success');
  }

  // Toque en la pantalla con "Tocar donde poner" encendido
  function tap(clientX, clientY, rect, camera) {
    if (!touching) return false;
    ray.setFromCamera({ x: ((clientX - rect.left) / rect.width) * 2 - 1, y: -((clientY - rect.top) / rect.height) * 2 + 1 }, camera);
    const shown = all().filter((e) => solid(e) && !ctx.isBoolOperand(e));
    shown.forEach((e) => e.mesh.updateWorldMatrix(true, false));
    const hit = ray.intersectObjects(shown.map((e) => e.mesh), false)[0];
    if (!hit) return true;
    const entry = shown.find((e) => e.mesh === hit.object);
    if (choice.type === 'tapon') {
      // Tocar un perno soberbio (o su tapita) se la pone o se la saca
      let perno = isA(entry, 'perno') ? entry : all().find((p) => isA(p, 'perno') &&
        (isA(entry, 'tapon') ? p.primParams.sunk && capOf(p) === entry : ray.ray.distanceToPoint(surfaceOf(p)) < boreRadius(p.primParams.d) &&
          surfaceOf(p).sub(ray.ray.origin).dot(ray.ray.direction) <= hit.distance + 2));
      if (!perno) {
        if (entry.kind === 'hardware') return false;
        showToast('La tapita va sobre un perno soberbio: toca uno.', 'info');
        return true;
      }
      perno = sceneObjects.get(ctx.originalOf(perno.id));
      if (capOf(perno)) uncap(perno); else cap(perno);
      ctx.finish();
      return true;
    }
    if (entry.kind === 'hardware') return false; // tocar uno puesto lo elige

    // Si se toco un agujero (o muy cerca), va centrado en el
    let best = null, bestGap = Infinity;
    all().filter((e) => HOLE_KINDS.includes(e.kind) && e.visible && ctx.isBoolOperand(e)).forEach((cutter) => {
      const hole = mouthsFor(cutter);
      hole.mouths.forEach((m) => {
        const gap = ray.ray.distanceToPoint(m.p);
        const along = m.p.clone().sub(ray.ray.origin).dot(ray.ray.direction);
        if (gap < Math.max(m.r * 1.3, 5) && gap < bestGap && m.n.dot(ray.ray.direction) < 0 && along <= hit.distance + 1) {
          best = { mouth: m, home: hole.home, color: hole.hostColor };
          bestGap = gap;
        }
      });
    });
    if (!best) {
      const n = hit.face.normal.clone().applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(hit.object.matrixWorld));
      if (n.dot(ray.ray.direction) > 0) n.negate();
      best = { mouth: { p: hit.point.clone(), n, r: 0, depth: 0, host: entry }, home: homeOf(entry), color: entry };
    }
    if (place(best.mouth, best.home)) ctx.finish();
    else showToast('Ahí ya hay una.', 'info');
    return true;
  }

  // Iman de un herraje: se apoya en la superficie de verdad (tambien dentro del
  // corte de un Booleano), no en la caja de la pieza. free: ejes que se pueden
  // mover; reach: desde cuantos mm "jala". Devuelve el punto de apoyo o null.
  function seat(entry, free, reach) {
    const mesh = entry.mesh;
    mesh.updateWorldMatrix(true, false);
    const at = mesh.getWorldPosition(new THREE.Vector3());
    const turn = mesh.getWorldQuaternion(new THREE.Quaternion());
    const up = UP.clone().applyQuaternion(turn);
    const sunk = (entry.primParams && entry.primParams.sunk) || 0;
    at.addScaledVector(up, sunk);
    const wood = all().filter((e) => e !== entry && e.kind !== 'hardware' && solid(e) && !ctx.isBoolOperand(e));
    wood.forEach((e) => e.mesh.updateWorldMatrix(true, false));
    const meshes = wood.map((e) => e.mesh);
    // Superficies que miran contra "dir" a menos de "far" mm del punto
    const facing = (dir, far) => {
      probe.set(at.clone().addScaledVector(dir, -far), dir);
      probe.far = far * 2;
      return probe.intersectObjects(meshes, false).map((h) => ({
        gap: h.distance - far, point: h.point,
        n: h.face.normal.clone().applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(h.object.matrixWorld))
      })).filter((h) => h.n.dot(dir) < -0.7);
    };
    // Si ya esta apoyado, resbala por esa cara y no se da vuelta en los cantos
    const held = facing(up.clone().negate(), 2).length > 0;
    let best = null;
    free.forEach((axis) => [1, -1].forEach((s) => {
      const dir = new THREE.Vector3();
      dir[axis] = s;
      facing(dir, reach).forEach((h) => {
        const same = h.n.dot(up) > 0.9;
        if (held && !same) return;
        const score = Math.abs(h.gap) + (same ? 0 : 6);
        if (!best || score < best.score) best = { ...h, dir, same, score };
      });
    }));
    if (!best) return null;
    const to = at.clone().addScaledVector(best.dir, best.gap);
    mesh.position.copy(mesh.parent.worldToLocal(to.clone().addScaledVector(best.same ? up : best.n, -sunk)));
    if (!best.same) {
      const world = new THREE.Quaternion().setFromUnitVectors(up, best.n).multiply(turn);
      mesh.quaternion.copy(mesh.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(world));
    }
    mesh.updateWorldMatrix(false, false);
    return to;
  }

  const picked = () => {
    const ids = new Set();
    ctx.selectionIds().forEach((id) => ctx.subtreeIds(id).forEach((i) => ids.add(i)));
    return all().filter((e) => ids.has(e.id) && e.kind === 'hardware');
  };

  // Cambia la medida de los elegidos por la del panel
  function changePicked() {
    const items = picked();
    if (!items.length) { showToast('Primero elige las piezas que quieres cambiar.', 'info'); return; }
    items.forEach((e) => {
      if (!sceneObjects.has(e.id)) return;
      const old = e.primParams, type = choice.type;
      if (type === 'tapon') {
        // solo cambia el color de las tapitas elegidas
        if (old.type === 'tapon' && choice.color !== 'auto') ctx.restyle(e, { color: colorFor(null), roughness: TYPES.tapon.roughness, metalness: 0 });
        return;
      }
      if (old.type === 'tapon') return;
      const capped = old.type === 'perno' && capOf(e);
      if (old.sunk) uncap(e);
      const hw = paramsFor(type, { depth: old.depth });
      if (old.joint) hw.joint = old.joint;
      e.primParams = hw;
      e.name = hardwareName(hw);
      ctx.restyle(e, TYPES[type]);
      if (capped && type === 'perno') cap(e);
    });
    ctx.save();
  }

  // Lo pasa al otro lado del agujero, mirando hacia alla
  function flipPicked() {
    const items = picked().filter((e) => e.primParams.type !== 'tapon');
    if (!items.length) { showToast('Primero elige los pernos o tornillos que quieres voltear.', 'info'); return; }
    items.forEach((e) => {
      const capped = e.primParams.type === 'perno' && capOf(e);
      if (e.primParams.sunk) uncap(e);
      const up = UP.clone().applyQuaternion(e.mesh.quaternion);
      e.mesh.position.addScaledVector(up, -(e.primParams.depth || 0));
      e.mesh.rotateX(Math.PI);
      if (capped) cap(e);
    });
    ctx.save();
  }

  // --- Unir: busca que piezas tocan a la elegida y reparte pernos en la union ---
  const isGlass = (e) => /vidrio|cristal/i.test(e.name || '') || (e.matTransmission || 0) > 0;

  // Donde se tocan dos piezas. Se recorren con rayos paralelos a cada eje de la
  // primera, asi valen tambien las esquinas redondeadas, los cortes y las caras
  // de adentro. TOUCH: separacion o encaje que todavia cuenta como tocarse.
  const TOUCH = 2.5;
  function contacts(a, b) {
    const frame = a.e.mesh.getWorldQuaternion(new THREE.Quaternion());
    const lo = [0, 1, 2].map((k) => Math.max(a.box.min.getComponent(k), b.box.min.getComponent(k)));
    const hi = [0, 1, 2].map((k) => Math.min(a.box.max.getComponent(k), b.box.max.getComponent(k)));
    const found = [];
    for (let k = 0; k < 3; k++) {
      const i = (k + 1) % 3, j = (k + 2) % 3;
      if (hi[i] - lo[i] < 4 || hi[j] - lo[j] < 4 || hi[k] - lo[k] < -TOUCH) continue;
      const count = [i, j].map((x) => Math.min(48, Math.max(4, Math.ceil((hi[x] - lo[x]) / 3))));
      const step = [(hi[i] - lo[i]) / count[0], (hi[j] - lo[j]) / count[1]];
      const from = Math.min(a.box.min.getComponent(k), b.box.min.getComponent(k)) - 5;
      const dir = new THREE.Vector3().setComponent(k, 1).applyQuaternion(frame);
      const origin = new THREE.Vector3();
      // Tramos macizos de una pieza a lo largo del rayo
      const spans = (mesh) => {
        const t = [];
        probe.intersectObject(mesh, false).forEach((h) => { if (!t.length || h.distance - t[t.length - 1] > 0.05) t.push(h.distance); });
        const out = [];
        for (let n = 0; n + 1 < t.length; n += 2) out.push([from + t[n], from + t[n + 1]]);
        return out;
      };
      const samples = [];
      for (let p = 0; p < count[0]; p++) {
        for (let q = 0; q < count[1]; q++) {
          const u = lo[i] + (p + 0.5) * step[0], v = lo[j] + (q + 0.5) * step[1];
          origin.setComponent(k, from).setComponent(i, u).setComponent(j, v).applyQuaternion(frame);
          probe.set(origin, dir);
          probe.far = Infinity;
          const sa = spans(a.probeMesh);
          if (!sa.length) continue;
          spans(b.probeMesh).forEach(([b0, b1]) => sa.forEach(([a0, a1]) => {
            // side +1: la segunda pieza esta hacia adelante de la primera
            const side = Math.abs(a1 - b0) <= TOUCH ? 1 : (Math.abs(b1 - a0) <= TOUCH ? -1 : 0);
            if (!side) return;
            const w = side > 0 ? a1 : a0;
            samples.push({ p, q, u, v, w, side, ta: a1 - a0, tb: b1 - b0, farA: side > 0 ? a0 : a1, farB: side > 0 ? b1 : b0 });
          }));
        }
      }
      // Cada zona de contacto seguida es una union
      const left = new Set(samples);
      const at = new Map();
      samples.forEach((s) => { const key = `${s.p},${s.q}`; if (!at.has(key)) at.set(key, []); at.get(key).push(s); });
      samples.forEach((first) => {
        if (!left.delete(first)) return;
        const zone = [first];
        for (let n = 0; n < zone.length; n++) {
          const s = zone[n];
          for (let dp = -1; dp <= 1; dp++) {
            for (let dq = -1; dq <= 1; dq++) {
              (at.get(`${s.p + dp},${s.q + dq}`) || []).forEach((o) => {
                if (o.side === s.side && Math.abs(o.w - s.w) < 2 && left.delete(o)) zone.push(o);
              });
            }
          }
        }
        found.push({ a, b, k, i, j, step, frame, zone });
      });
    }
    return found;
  }

  const middle = (list) => list.slice().sort((x, y) => x - y)[Math.floor(list.length / 2)];

  // Puntos de la union: repartidos a lo largo y centrados en el ancho
  function spots(joint, perJoint) {
    const { zone, step } = joint;
    const span = (key, size) => Math.max(...zone.map((s) => s[key])) - Math.min(...zone.map((s) => s[key])) + size;
    const along = span('u', step[0]) >= span('v', step[1]) ? 'u' : 'v';
    const across = along === 'u' ? 'v' : 'u';
    const size = along === 'u' ? step[0] : step[1];
    const length = span(along, size);
    if (length < 8 || zone.length < 4) return []; // una puntita suelta no es union
    const start = Math.min(...zone.map((s) => s[along])) - size / 2;
    const n = perJoint || (length < 100 ? 1 : (length <= 450 ? 2 : Math.ceil(length / 300) + 1));
    const margin = Math.min(50, length * 0.15);
    const out = [];
    for (let m = 0; m < n; m++) {
      const want = start + (n === 1 ? length / 2 : margin + (m * (length - 2 * margin)) / (n - 1));
      const near = Math.min(...zone.map((s) => Math.abs(s[along] - want)));
      const column = zone.filter((s) => Math.abs(s[along] - want) < near + size * 0.5);
      const center = column.reduce((sum, s) => sum + s[across], 0) / column.length;
      const best = column.reduce((x, y) => (Math.abs(y[across] - center) < Math.abs(x[across] - center) ? y : x));
      out.push({ ...best, [along]: near <= size ? want : best[along], [across]: center });
    }
    return out;
  }

  function joinPicked() {
    if (choice.type === 'tapon') return;
    const before = ctx.selectionIds();
    const chosen = new Set();
    before.forEach((id) => ctx.subtreeIds(id).forEach((i) => chosen.add(i)));
    const wood = all().filter((e) => solid(e) && e.kind !== 'hardware' && e.kind !== 'model' && !ctx.isBoolOperand(e) && !isGlass(e));
    const picks = new Set(wood.filter((e) => chosen.has(e.id)).map((e) => ctx.originalOf(e.id)));
    if (!picks.size) { showToast('Primero elige la pieza donde van (toca una tabla).', 'info'); return; }

    const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    const frames = new Map(); // caja de cada pieza vista desde los ejes de otra
    const prepare = (e, turn) => {
      e.mesh.updateWorldMatrix(true, false);
      const geo = ctx.sourceGeometry(e);
      const probeMesh = new THREE.Mesh(geo, material);
      probeMesh.matrixAutoUpdate = false;
      probeMesh.matrixWorld.copy(e.mesh.matrixWorld);
      const key = `${e.id}|${turn.toArray().map((v) => v.toFixed(3))}`;
      if (!frames.has(key)) {
        const m = new THREE.Matrix4().makeRotationFromQuaternion(turn).invert().multiply(e.mesh.matrixWorld);
        const box = new THREE.Box3(), v = new THREE.Vector3();
        for (let n = 0; n < geo.attributes.position.count; n++) box.expandByPoint(v.fromBufferAttribute(geo.attributes.position, n).applyMatrix4(m));
        frames.set(key, box);
      }
      return { e, probeMesh, box: frames.get(key) };
    };
    const seen = new Set(), joints = [];
    // primero las originales: lo de una Simetria aparece solo en sus copias
    wood.filter((e) => picks.has(ctx.originalOf(e.id)))
      .sort((x, y) => (ctx.generatorOfCopy(x.id) != null) - (ctx.generatorOfCopy(y.id) != null))
      .forEach((first) => {
        first.mesh.updateWorldMatrix(true, false);
        const turn = first.mesh.getWorldQuaternion(new THREE.Quaternion());
        const a = prepare(first, turn);
        wood.forEach((other) => {
          const pair = [first.id, other.id].sort((x, y) => x - y).join(':');
          if (other === first || seen.has(pair)) return;
          seen.add(pair);
          const b = prepare(other, turn);
          if (a.box.clone().expandByScalar(TOUCH).intersectsBox(b.box)) joints.push(...contacts(a, b));
        });
      });
    material.dispose();

    // Todo se calcula antes de cambiar la escena
    const type = choice.type, len = choice[type].len;
    const plan = [];
    let short = 0, through = 0;
    joints.forEach((joint) => {
      const points = spots(joint, choice.perJoint);
      if (!points.length) return;
      // Atraviesa la pieza mas delgada en esa direccion y entra en la otra
      const ta = middle(points.map((s) => s.ta)), tb = middle(points.map((s) => s.tb));
      const first = ta <= tb + 0.5;
      const passing = first ? joint.a.e : joint.b.e, other = first ? joint.b.e : joint.a.e;
      const thick = first ? ta : tb;
      if (thick > len - 4) { short++; return; }
      if ((first ? tb : ta) + thick < len) through++;
      const key = [ctx.originalOf(passing.id), ctx.originalOf(other.id)].sort((x, y) => x - y).join(':');
      points.forEach((s) => {
        const at = new THREE.Vector3().setComponent(joint.k, first ? s.farA : s.farB)
          .setComponent(joint.i, s.u).setComponent(joint.j, s.v).applyQuaternion(joint.frame);
        const out = new THREE.Vector3().setComponent(joint.k, first ? -s.side : s.side).applyQuaternion(joint.frame);
        plan.push({ key, home: homeOf(passing), mouth: { p: at, n: out, depth: 0 } });
      });
    });
    if (!plan.length) {
      showToast(short ? 'Son muy cortos para atravesar esa pieza: elige un largo mayor.'
        : 'No encontré piezas tocando la elegida (deben quedar pegadas).', 'info');
      return;
    }

    // Si esas uniones ya tenian, se reemplazan (asi se cambia cantidad o medida)
    const keys = new Set(plan.map((s) => s.key));
    const capped = new Set();
    const old = all().filter((e) => e.kind === 'hardware' && keys.has(e.primParams.joint)).map((e) => ctx.originalOf(e.id));
    new Set(old).forEach((id) => {
      const e = sceneObjects.get(id);
      if (!e) return;
      const c = e.primParams.sunk && capOf(e);
      if (c) { capped.add(e.primParams.joint); ctx.remove(ctx.originalOf(c.id)); }
      ctx.remove(id);
    });
    if (old.length) ctx.refreshGenerators();

    let done = 0;
    const used = new Set();
    plan.forEach((s) => {
      if (place(s.mouth, s.home, s.key)) { done++; used.add(s.key); }
    });
    if (type === 'perno' && capped.size) {
      all().filter((e) => isA(e, 'perno') && capped.has(e.primParams.joint) && ctx.generatorOfCopy(e.id) == null).forEach(cap);
    }
    ctx.finish();
    ctx.reselect(before.filter((id) => sceneObjects.has(id)));
    const what = type === 'perno' ? (done === 1 ? 'perno' : 'pernos') : (done === 1 ? 'tornillo' : 'tornillos');
    let note = `Listo: ${done} ${what} en ${used.size} ${used.size === 1 ? 'unión' : 'uniones'}.`;
    if (!done) note = 'Esas uniones ya tienen los suyos.';
    if (short) note += ` En ${short} no alcanzan: falta largo.`;
    if (through) note += ' Ojo: en alguna la punta sale por el otro lado.';
    showToast(note, done ? 'success' : 'info');
  }

  // --- Panel ---
  function el(tag, props = {}, ...kids) {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...kids);
    return node;
  }

  function select(label, options, value, onChange) {
    const s = el('select', {}, ...options.map(([v, t]) => el('option', { value: String(v), textContent: t })));
    s.value = String(value);
    s.addEventListener('change', () => onChange(s.value));
    return el('label', {}, el('span', { textContent: label }), s);
  }

  function button(text, onClick, cls = '') {
    const b = el('button', { type: 'button', textContent: text, className: cls });
    b.addEventListener('click', onClick);
    return b;
  }

  function render() {
    const t = choice.type;
    const fields = [select('Tipo', Object.entries(TYPES).map(([k, v]) => [k, v.label]), t, (v) => { choice.type = v; render(); })];
    if (t === 'perno') {
      fields.push(select('Grosor', PERNOS.map((p) => [p.d * IN, p.label]), choice.perno.d, (v) => { choice.perno.d = +v; }));
      fields.push(select('Largo', LARGOS_PERNO.map(([v, l]) => [v * IN, l]), choice.perno.len, (v) => { choice.perno.len = +v; }));
    } else if (t === 'tornillo') {
      fields.push(select('Grosor', TORNILLOS.map((d) => [d, `${num(d)} mm`]), choice.tornillo.d, (v) => { choice.tornillo.d = +v; }));
      fields.push(select('Largo', LARGOS_TORNILLO.map((l) => [l, `${l} mm`]), choice.tornillo.len, (v) => { choice.tornillo.len = +v; }));
    } else {
      fields.push(el('small', { textContent: 'Solo los pernos soberbios llevan tapita. Tú eliges cuáles.' }));
      fields.push(select('Color', COLORES, choice.color, (v) => { choice.color = v; }));
    }
    const touch = button(touching ? '✋ Dejar de poner' : t === 'tapon' ? '👆 Tocar un perno' : '👆 Tocar donde poner', () => {
      touching = !touching;
      if (touching) { ctx.deselect(); showToast(t === 'tapon' ? 'Toca un perno para ponerle o sacarle la tapita.' : 'Toca la madera o un agujero para poner.', 'info'); }
      render();
    }, touching ? 'on' : '');
    const close = button('✕', hide, 'close');
    close.title = 'Cerrar';
    panel.replaceChildren(
      el('header', {}, el('b', { textContent: 'Herrajes' }), close),
      ...fields,
      ...(t === 'tapon'
        ? [button('Poner tapita a los elegidos', () => capPicked(true)), button('Quitar tapita', () => capPicked(false)), touch,
          el('footer', {}, button('Cambiar color', changePicked))]
        : [select('Por unión', [[0, 'Automático'], ...[1, 2, 3, 4, 5, 6].map((n) => [n, String(n)])], choice.perJoint, (v) => { choice.perJoint = +v; }),
          button('🔗 Unir la pieza elegida', () => { touching = false; render(); joinPicked(); }, 'main'),
          button('⚡ Poner en los agujeros', fillHoles), touch,
          el('footer', {}, button('Cambiar elegidos', changePicked), button('Voltear', flipPicked))])
    );
  }

  function open(type) {
    if (!panel) {
      document.head.append(el('style', { textContent: `
        #hwPanel{position:absolute;left:10px;top:10px;z-index:30;width:218px;display:flex;flex-direction:column;gap:6px;padding:9px;
          background:rgba(32,32,34,.96);border:1px solid #454545;border-radius:8px;color:#ddd;font-size:12px;box-shadow:0 6px 18px rgba(0,0,0,.4)}
        #hwPanel header{display:flex;justify-content:space-between;align-items:center}
        #hwPanel label{display:flex;align-items:center;gap:6px}
        #hwPanel label span{width:54px;color:#a0a0a0}
        #hwPanel select{flex:1;min-width:0;background:#1f1f1f;color:#eee;border:1px solid #454545;border-radius:4px;padding:5px}
        #hwPanel button{background:#3a3a3d;color:#eee;border:1px solid #505055;border-radius:5px;padding:7px;cursor:pointer;font-size:12px}
        #hwPanel button.on{background:#2f6fb0;border-color:#5aa0e0}
        #hwPanel button.main{background:#2e7d4f;border-color:#56b981;font-weight:600}
        #hwPanel button.close{padding:2px 8px}
        #hwPanel footer{display:flex;gap:6px}
        #hwPanel footer button{flex:1}` }));
      panel = el('div', { id: 'hwPanel' });
      ['pointerdown', 'wheel', 'dblclick'].forEach((n) => panel.addEventListener(n, (e) => e.stopPropagation()));
      wrap.append(panel);
    }
    if (type) choice.type = type;
    panel.style.display = 'flex';
    render();
  }

  function hide() {
    touching = false;
    if (panel) panel.style.display = 'none';
  }

  window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && touching) { touching = false; render(); } });

  return { open, hide, tap, seat, capsOf, drill, showHoles, hideHoles, withHoles };
}
