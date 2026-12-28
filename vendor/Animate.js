import * as THREE from './three.module.js';

// ANIMAR: linea de tiempo abajo y guia del salto.
// Lo que se anima es la figura entera (la raiz: un grupo, un mono, una pieza
// suelta). Todo se guarda como DIFERENCIA con la figura quieta:
//   entry.anim = { len, keys: [{ t, p, q, s }], jump: { pts, h, air, squash, face }, move }
//   entry.anim.poses = [{ t, pose }]   (en el cuerpo con huesos)
// En el segundo 0 la figura es la de siempre: moverla ahi mueve todo el
// recorrido. Antes de guardar o deshacer se vuelve a dejar quieta, asi lo
// guardado nunca queda con un cuadro del medio.

const FPS = 30, SNAP = 0.06, AUTO_POSE = 'Saltar';
const V = (a) => new THREE.Vector3().fromArray(a);
const Q = (a) => new THREE.Quaternion().fromArray(a);
const UP = new THREE.Vector3(0, 1, 0);
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const ease = (x) => x * x * (3 - 2 * x);
const copy = (o) => (o == null ? o : JSON.parse(JSON.stringify(o)));

// ---------------------------------------------------------------- el salto
// Cada salto: se agacha (aplasta), vuela en arco (estira), cae (aplasta).
const CROUCH = 0.18, LAND = 0.82;
const jumpTime = (j) => (j.pts.length - 1) * j.air;

export function jumpAt(j, t) {
  const n = j.pts.length - 1, S = j.squash * 0.45;
  if (n < 1) return { d: [0, 0, 0], k: 1, hop: 0, u: 0 };
  if (t >= n * j.air) {
    const after = t - n * j.air, end = j.pts[n].slice();
    // un rebotito al final
    if (after < 0.35) { const a = after / 0.35; end[1] += j.h * 0.14 * 4 * a * (1 - a); return { d: end, k: 1, hop: n - 1, u: 1 }; }
    const b = clamp01((after - 0.35) / 0.2);
    return { d: end, k: 1 - S * 0.35 * Math.sin(Math.PI * b), hop: n - 1, u: 1 };
  }
  const i = Math.max(0, Math.floor(t / j.air)), u = clamp01(t / j.air - i), A = j.pts[i], B = j.pts[i + 1];
  if (u < CROUCH) return { d: A.slice(), k: 1 - S * 0.8 * Math.sin(Math.PI * u / CROUCH), hop: i, u };
  if (u > LAND) return { d: B.slice(), k: 1 - S * Math.sin(Math.PI * (u - LAND) / (1 - LAND)), hop: i, u };
  const a = (u - CROUCH) / (LAND - CROUCH);
  const d = A.map((v, k) => v + (B[k] - v) * a);
  d[1] += j.h * 4 * a * (1 - a);
  return { d, k: 1 + S * 0.7 * Math.sin(Math.PI * a) * Math.abs(Math.cos(Math.PI * a)), hop: i, u };
}

// Hacia donde mira en cada momento: la direccion del salto que esta dando.
function headingAt(j, t, rest) {
  const n = j.pts.length - 1;
  const yawOf = (i) => {
    const dx = j.pts[i + 1][0] - j.pts[i][0], dz = j.pts[i + 1][2] - j.pts[i][2];
    return Math.hypot(dx, dz) < 1e-3 ? null : Math.atan2(dx, dz);
  };
  if (n < 1) return 0;
  const i = Math.min(n - 1, Math.max(0, Math.floor(t / j.air))), u = clamp01(t / j.air - i);
  const turn = (a, b, f) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * f;
  let from = 0;
  for (let k = 0; k < i; k++) { const y = yawOf(k); if (y != null) from = y - rest; }
  const y = yawOf(i);
  return y == null ? from : turn(from, y - rest, ease(clamp01(u / CROUCH)));
}

// Entre dos marcas, con salida y llegada suaves. Sin marca en 0 parte quieta.
function between(list, t, zero, mix) {
  if (!list || !list.length) return zero;
  const all = list[0].t > SNAP ? [{ ...zero, t: 0 }, ...list] : list;
  let i = 0;
  while (i < all.length - 1 && all[i + 1].t <= t) i++;
  const A = all[i], B = all[i + 1];
  return !B || t <= A.t ? A : mix(A, B, ease((t - A.t) / (B.t - A.t)));
}
const mixKey = (A, B, f) => ({
  p: A.p.map((v, k) => v + (B.p[k] - v) * f),
  q: Q(A.q).slerp(Q(B.q), f).toArray(),
  s: A.s.map((v, k) => v + (B.s[k] - v) * f)
});
const mixPose = (A, B, f) => {
  const q = {};
  new Set([...Object.keys(A.pose.q), ...Object.keys(B.pose.q)]).forEach((key) => {
    q[key] = Q(A.pose.q[key] || [0, 0, 0, 1]).slerp(Q(B.pose.q[key] || [0, 0, 0, 1]), f).toArray();
  });
  return { pose: { q, p: A.pose.p.map((v, k) => v + (B.pose.p[k] - v) * f) } };
};

// Donde queda la figura en el segundo t. rest = { p, q, s, h0, yaw }
export function evaluate(anim, rest, t) {
  const key = between(anim.keys, t, { p: [0, 0, 0], q: [0, 0, 0, 1], s: [1, 1, 1] }, mixKey);
  const j = anim.jump;
  const jump = j ? jumpAt(j, t) : { d: [0, 0, 0], k: 1 };
  const q = Q(key.q);
  if (j && j.face) q.multiply(new THREE.Quaternion().setFromAxisAngle(UP, headingAt(j, t, rest.yaw)));
  q.multiply(rest.q);
  const side = 1 / Math.sqrt(jump.k);
  const s = rest.s.clone().multiply(V(key.s)).multiply(new THREE.Vector3(side, jump.k, side));
  const p = rest.p.clone().add(V(key.p)).add(V(jump.d));
  p.y += (jump.k - 1) * rest.h0; // se aplasta apoyado, no desde el medio
  return { p, q, s };
}

const hasMotion = (a) => !!(a && ((a.keys && a.keys.length) || a.jump || a.move));
const same = (a, b) => a.p.distanceTo(b.p) < 1e-3 && a.s.distanceTo(b.s) < 1e-5 && Math.abs(a.q.dot(b.q)) > 0.9999999;
const read = (o) => ({ p: o.position.clone(), q: o.quaternion.clone(), s: o.scale.clone() });
const write = (o, v) => { o.position.copy(v.p); o.quaternion.copy(v.q); o.scale.copy(v.s); o.updateMatrixWorld(true); };

const CSS = `
#animPanel { position:absolute; left:8px; right:8px; bottom:8px; z-index:42; display:none; flex-direction:column; gap:6px;
  padding:8px 10px; box-sizing:border-box; background:rgba(30,32,38,0.97); border:1px solid #454545; border-radius:8px;
  color:#e4e4e4; font-size:12px; user-select:none; -webkit-user-select:none; }
#animPanel.on { display:flex; }
#animPanel .row { display:flex; gap:6px; align-items:center; flex-wrap:wrap; }
#animPanel button, #animPanel select { background:#3a3d44; color:#eee; border:1px solid #50535b; border-radius:5px;
  min-height:34px; padding:3px 10px; font-size:12px; cursor:pointer; }
#animPanel button.on { background:#4772b3; border-color:#5e8ed6; }
#animPanel button.main { background:#c96a1b; border-color:#e8872f; font-weight:700; }
#animPanel .grow { flex:1; min-width:0; }
#animPanel .time { font-weight:700; font-size:14px; min-width:52px; font-variant-numeric:tabular-nums; }
#animPanel label { display:flex; align-items:center; gap:5px; }
#animPanel input[type=range] { width:90px; accent-color:#4772b3; }
#animTrack { position:relative; height:48px; background:#1c1d21; border:1px solid #454545; border-radius:5px; touch-action:none; cursor:ew-resize; }
#animTrack .tick { position:absolute; top:0; bottom:0; width:1px; background:#34363d; pointer-events:none; }
#animTrack .tick span { position:absolute; left:3px; top:2px; font-size:10px; color:#8b8f99; }
#animTrack .hop { position:absolute; bottom:3px; height:7px; border-radius:4px; background:#c96a1b; opacity:0.75; pointer-events:none; }
#animTrack .head { position:absolute; top:-3px; bottom:-3px; width:3px; margin-left:-1.5px; background:#ff9f1a; pointer-events:none; }
#animTrack .head::after { content:''; position:absolute; left:-6px; top:-2px; border:7.5px solid transparent; border-top-color:#ff9f1a; }
#animTrack .key { position:absolute; top:19px; width:15px; height:15px; margin-left:-7.5px; transform:rotate(45deg);
  background:#6fd3ff; border:1px solid #0d2a38; border-radius:2px; cursor:grab; }
#animTrack .key.on { background:#fff; }
#canvasWrap.animating.four-view #viewportControls { bottom: var(--anim-h, 170px); }
body.animating #toastContainer { bottom: calc(var(--status-h) + var(--anim-h, 170px) + 14px); }
`;

export function createAnimator(app) {
  let open = false, playing = false, time = 0, last = 0, len = 5, dragging = null, fromVideo = false;
  const posed = new Map();   // id -> { entry, parent, rest, shown }
  const poses = new Map();   // id -> { entry, rest, shown }  (huesos)

  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);

  const entries = () => Array.from(app.sceneObjects.values());
  const roots = () => entries().filter((e) => e.parentId == null && !app.follows(e));
  const rootOf = (e) => { while (e && e.parentId != null) e = app.sceneObjects.get(e.parentId); return e; };
  const subtree = (root) => app.subtreeIds(root.id).map((id) => app.sceneObjects.get(id)).filter(Boolean);
  const bodyOf = (root) => subtree(root).find((e) => e._rig) || null;
  const sceneLength = () => entries().reduce((m, e) => Math.max(m, (e.anim && e.anim.len) || 0), 0);
  const animated = () => entries().some((e) => hasMotion(e.anim) || (e.anim && e.anim.poses && e.anim.poses.length));

  // La figura que se esta animando: la elegida (entera) o la unica que hay
  function actor() {
    const e = app.sceneObjects.get(app.selectedId());
    if (e) return rootOf(e);
    const moving = roots().filter((r) => hasMotion(r.anim));
    return moving.length === 1 ? moving[0] : null;
  }

  function restOf(entry) {
    const rest = read(entry.mesh);
    const box = app.worldBox(entry);
    rest.h0 = box.isEmpty() ? 0 : entry.mesh.getWorldPosition(new THREE.Vector3()).y - box.min.y;
    const front = new THREE.Vector3(0, 0, 1).applyQuaternion(rest.q);
    rest.yaw = Math.atan2(front.x, front.z);
    return rest;
  }

  // La pose de los huesos en el segundo t (null = la suya de siempre)
  function poseAt(body, root, t) {
    const anim = root.anim || {};
    if (anim.move) return app.movePose(body, anim.move, t);
    if (body.anim && body.anim.poses && body.anim.poses.length) {
      const zero = { pose: (poses.get(body.id) || {}).rest || app.getPose(body) };
      return between(body.anim.poses, t, zero, mixPose).pose;
    }
    const j = anim.jump;
    if (!j || t >= jumpTime(j)) return null;
    // con huesos, dobla las rodillas y sube los brazos al compas de cada salto
    const { u } = jumpAt(j, t);
    const m = u < CROUCH ? (u / CROUCH) * 0.25 : u > LAND ? 0.75 + ((u - LAND) / (1 - LAND)) * 0.25 : 0.25 + ((u - CROUCH) / (LAND - CROUCH)) * 0.5;
    const pose = app.movePose(body, AUTO_POSE, m * app.moveSeconds(body, AUTO_POSE));
    pose.p[1] = Math.min(0, pose.p[1]); // el vuelo ya lo da la guia
    return pose;
  }

  // ---- quieta <-> en el segundo t ----
  function unpose() {
    posed.forEach(({ entry, rest }) => { if (app.sceneObjects.get(entry.id) === entry) write(entry.mesh, rest); });
    posed.clear();
    poses.forEach(({ entry, rest }) => { if (app.sceneObjects.get(entry.id) === entry) app.setPose(entry, rest); });
    poses.clear();
  }

  function pose() {
    const list = roots();
    // primero los huesos (con la figura quieta) y despues se mueve entera
    list.forEach((root) => {
      const body = bodyOf(root);
      if (!body) return;
      if (!poses.has(body.id)) poses.set(body.id, { entry: body, rest: app.getPose(body), shown: app.getPose(body) });
    });
    posed.forEach(({ entry, rest }) => write(entry.mesh, rest));
    list.forEach((entry) => {
      if (!posed.has(entry.id)) posed.set(entry.id, { entry, rest: restOf(entry), shown: read(entry.mesh) });
    });
    poses.forEach((state) => {
      const root = rootOf(state.entry);
      app.setPose(state.entry, poseAt(state.entry, root, time) || state.rest);
      state.shown = app.getPose(state.entry);
    });
    posed.forEach((state) => {
      if (hasMotion(state.entry.anim)) write(state.entry.mesh, evaluate(state.entry.anim, state.rest, time));
      state.shown = read(state.entry.mesh);
    });
  }

  // Lo que el usuario movio en este segundo queda como marca
  function capture() {
    if (!posed.size && !poses.size) return;
    if (playing) return;
    const put = (list, mark) => {
      const i = list.findIndex((k) => Math.abs(k.t - time) < SNAP);
      if (i >= 0) list[i] = { ...mark, t: list[i].t };
      else list.push(mark);
      list.sort((a, b) => a.t - b.t);
    };
    posed.forEach((state) => {
      const { entry, rest } = state;
      if (app.sceneObjects.get(entry.id) !== entry || entry.parentId != null) { posed.delete(entry.id); return; }
      const now = read(entry.mesh);
      if (same(now, state.shown)) return;
      const anim = entry.anim || (entry.anim = { keys: [] });
      anim.len = len;
      // la marca es lo que falta sobre lo que ya pone el salto
      const base = evaluate({ jump: anim.jump }, rest, time);
      const s = now.s.clone().divide(base.s);
      const dq = now.q.clone().multiply(base.q.clone().invert()).normalize();
      put(anim.keys || (anim.keys = []), { t: time, p: now.p.clone().sub(base.p).toArray(), q: dq.toArray(), s: s.toArray() });
      state.shown = now;
      renderTrack();
    });
    poses.forEach((state) => {
      const now = app.getPose(state.entry);
      if (JSON.stringify(now) === JSON.stringify(state.shown)) return;
      const anim = state.entry.anim || (state.entry.anim = { keys: [] });
      anim.len = len;
      const root = rootOf(state.entry);
      if (root.anim && root.anim.move) delete root.anim.move;
      put(anim.poses || (anim.poses = []), { t: time, pose: now });
      state.shown = now;
      renderTrack();
    });
  }

  function goto(t, keepPosed = false) {
    time = Math.min(len, Math.max(0, t));
    if (time <= 1e-6 && !keepPosed) { time = 0; unpose(); } else pose();
    updateHead();
    app.refresh();
  }

  function stop() {
    if (!playing) return;
    playing = false;
    playBtn.textContent = '▶ Ver';
    goto(time);
  }

  function play() {
    if (playing) return stop();
    capture();
    if (!animated()) return app.showToast('Todavía no hay movimiento: toca 🦘 Saltar, o elige un segundo y mueve la figura.', 'info');
    if (time >= len - 0.02) time = 0;
    playing = true;
    last = performance.now();
    playBtn.textContent = '■ Parar';
    goto(time, true);
  }

  // ---------------------------------------------------------------- panel
  const panel = document.createElement('div');
  panel.id = 'animPanel';
  panel.innerHTML = `
    <div class="row">
      <button data-a="start" title="Volver al segundo 0">⏮</button>
      <button data-a="play">▶ Ver</button>
      <span class="time" data-time>0.0 s</span>
      <label>Dura <select data-len><option value="3">3 s</option><option value="5" selected>5 s</option><option value="8">8 s</option><option value="12">12 s</option><option value="20">20 s</option><option value="30">30 s</option></select></label>
      <button data-a="jump" class="main">🦘 Saltar</button>
      <label data-rig>Movimiento <select data-move></select></label>
      <button data-a="delkey" title="Borrar la marca de este segundo">✕ Marca</button>
      <button data-a="clear" title="Quitar todo el movimiento de la figura elegida">Quitar animación</button>
      <span class="grow"></span>
      <button data-a="video">🎬 Guardar video</button>
      <button data-a="glb">📦 GLB</button>
      <button data-a="close" title="Cerrar">✕</button>
    </div>
    <div id="animTrack"></div>
    <div class="row" data-jumprow>
      <span>Saltos</span><button data-a="less">−</button><b data-hops>2</b><button data-a="more">+</button>
      <label>Alto <input type="range" data-nobox data-j="h" min="0" max="1000" step="5"></label>
      <label>Lento <input type="range" data-nobox data-j="air" min="0.35" max="1.8" step="0.05"></label>
      <label>Aplastón <input type="range" data-nobox data-j="squash" min="0" max="1" step="0.05"></label>
      <button data-a="face">Mirar hacia donde salta</button>
      <button data-a="nojump">Quitar salto</button>
    </div>
    <div class="row grow" data-hint></div>`;
  app.wrap.appendChild(panel);
  const track = panel.querySelector('#animTrack');
  const playBtn = panel.querySelector('[data-a=play]');
  const lenSel = panel.querySelector('[data-len]');
  const moveSel = panel.querySelector('[data-move]');
  const hint = panel.querySelector('[data-hint]');
  ['pointerdown', 'pointerup', 'wheel', 'dblclick'].forEach((n) => panel.addEventListener(n, (e) => e.stopPropagation()));

  const openBtn = document.createElement('button');
  openBtn.className = 'vp-pill-btn';
  openBtn.textContent = '🎞️ Animar';
  openBtn.title = 'Línea de tiempo: mover, saltar y guardar video';
  app.bar.appendChild(openBtn);

  // ---- la guia del salto en la escena ----
  const marks = new THREE.Group();
  marks.userData.isEditorOverlay = true;
  marks.visible = false;
  app.scene.add(marks);
  const line = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xff9f1a, depthTest: false, transparent: true }));
  line.renderOrder = 30;
  line.frustumCulled = false;
  line.raycast = () => {};
  marks.add(line);
  const ballGeo = new THREE.SphereGeometry(1, 16, 12);
  const ball = (color) => {
    const m = new THREE.Mesh(ballGeo, new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true }));
    m.renderOrder = 31;
    m.raycast = () => {};
    marks.add(m);
    return m;
  };
  let balls = [];

  // el punto de apoyo de la figura quieta: de ahi sale la guia
  function footOf(root) {
    const state = posed.get(root.id);
    const rest = state ? state.rest : restOf(root);
    const base = root.mesh.parent.localToWorld(rest.p.clone());
    base.y -= rest.h0;
    return base;
  }

  function handles(root) {
    const j = root.anim.jump, foot = footOf(root), out = [];
    j.pts.forEach((p, i) => { if (i) out.push({ type: 'land', i, at: foot.clone().add(V(p)) }); });
    for (let i = 0; i < j.pts.length - 1; i++) {
      const at = V(j.pts[i]).add(V(j.pts[i + 1])).multiplyScalar(0.5).add(foot);
      at.y += j.h;
      out.push({ type: 'high', i, at });
    }
    return out;
  }

  function drawGuide() {
    const root = open && !playing && !fromVideo ? actor() : null;
    const j = root && root.anim && root.anim.jump;
    marks.visible = !!j;
    if (!j) return;
    const foot = footOf(root), pts = [];
    for (let i = 0; i < j.pts.length - 1; i++) {
      for (let k = 0; k <= 24; k++) {
        const a = k / 24, p = V(j.pts[i]).lerp(V(j.pts[i + 1]), a).add(foot);
        p.y += j.h * 4 * a * (1 - a);
        pts.push(p);
      }
    }
    if (line.geometry.attributes.position && line.geometry.attributes.position.count === pts.length) line.geometry.setFromPoints(pts);
    else { line.geometry.dispose(); line.geometry = new THREE.BufferGeometry().setFromPoints(pts); }
    const list = [{ type: 'start', at: foot }, ...handles(root)];
    while (balls.length < list.length) balls.push(ball(0xffffff));
    balls.forEach((b, i) => {
      const h = list[i];
      b.visible = !!h;
      if (!h) return;
      b.position.copy(h.at);
      b.material.color.setHex(h.type === 'land' ? 0xff9f1a : h.type === 'high' ? 0x6fd3ff : 0xffffff);
      b.scale.setScalar(app.mmPerPx(h.at) * (h.type === 'start' ? 5 : 10));
    });
  }

  // arrastrar los puntos (con dedo, lapiz o mouse)
  app.wrap.addEventListener('pointerdown', (e) => {
    if (!open || playing || dragging || e.button > 0 || e.target !== app.canvas) return;
    const root = actor(), j = root && root.anim && root.anim.jump;
    if (!j) return;
    let best = null, dist = 26;
    handles(root).forEach((h) => {
      const s = app.screenOf(h.at);
      if (!s) return;
      const d = Math.hypot(s.x - e.clientX, s.y - e.clientY);
      if (d < dist) { dist = d; best = h; }
    });
    if (!best) return;
    e.stopPropagation();
    e.preventDefault();
    if (time) goto(0);
    const id = e.pointerId, foot = footOf(root);
    const h0 = j.h, y0 = e.clientY, perPx = app.mmPerPx(best.at);
    dragging = best;
    app.holdView(true);
    const move = (ev) => {
      if (ev.pointerId !== id) return;
      if (best.type === 'high') j.h = Math.max(0, h0 + (y0 - ev.clientY) * perPx);
      else {
        const p = app.onFloor(ev.clientX, ev.clientY, best.at.y);
        if (!p) return;
        j.pts[best.i] = [p.x - foot.x, app.heightUnder(p, root, foot) - foot.y, p.z - foot.z];
      }
      syncJumpRow();
    };
    const done = (ev) => {
      if (ev.pointerId !== id) return;
      window.removeEventListener('pointermove', move, true);
      window.removeEventListener('pointerup', done, true);
      window.removeEventListener('pointercancel', done, true);
      dragging = null;
      app.holdView(false);
      app.save();
    };
    window.addEventListener('pointermove', move, true);
    window.addEventListener('pointerup', done, true);
    window.addEventListener('pointercancel', done, true);
  }, { capture: true });

  // ---- linea de tiempo ----
  let headEl = null;
  function updateHead() {
    if (headEl) headEl.style.left = (time / len) * 100 + '%';
    panel.querySelector('[data-time]').textContent = time.toFixed(1) + ' s';
    const k = keyHere();
    panel.querySelector('[data-a=delkey]').style.display = k ? '' : 'none';
    track.querySelectorAll('.key').forEach((el) => el.classList.toggle('on', Math.abs(+el.dataset.t - time) < SNAP));
  }

  const keyLists = (root) => (root ? [root.anim && root.anim.keys, ...subtree(root).map((e) => e.anim && e.anim.poses)].filter(Boolean) : []);
  const keyTimes = (root) => Array.from(new Set(keyLists(root).flatMap((l) => l.map((k) => k.t)))).sort((a, b) => a - b);
  const keyHere = () => keyTimes(actor()).find((t) => Math.abs(t - time) < SNAP) != null;

  function retime(root, from, to) {
    keyLists(root).forEach((list) => {
      const k = list.find((x) => Math.abs(x.t - from) < SNAP);
      if (!k) return;
      k.t = to;
      list.sort((a, b) => a.t - b.t);
    });
  }

  function renderTrack() {
    track.textContent = '';
    const div = (cls, left, parent = track) => {
      const d = document.createElement('div');
      d.className = cls;
      d.style.left = (left / len) * 100 + '%';
      parent.appendChild(d);
      return d;
    };
    const every = len > 12 ? 5 : 1;
    for (let s = 0; s < len; s += every) div('tick', s).innerHTML = `<span>${s}s</span>`;
    const root = actor(), j = root && root.anim && root.anim.jump;
    if (j) for (let i = 0; i < j.pts.length - 1; i++) div('hop', i * j.air).style.width = `calc(${(j.air / len) * 100}% - 2px)`;
    keyTimes(root).forEach((t) => { const k = div('key', t); k.dataset.t = t; });
    headEl = div('head', time);
    updateHead();
  }

  track.addEventListener('pointerdown', (e) => {
    if (e.button > 0) return;
    e.preventDefault();
    stop();
    capture();
    const id = e.pointerId, root = actor(), x0 = e.clientX;
    let key = e.target.classList.contains('key') ? +e.target.dataset.t : null, moved = false;
    const at = (ev) => {
      const r = track.getBoundingClientRect();
      return Math.round(clamp01((ev.clientX - r.left) / r.width) * len * 10) / 10;
    };
    track.setPointerCapture(id);
    if (key == null) goto(at(e)); else goto(key);
    const move = (ev) => {
      if (ev.pointerId !== id) return;
      if (key == null) return goto(at(ev));
      if (!moved && Math.abs(ev.clientX - x0) < 6) return;
      moved = true;
      const to = Math.max(0.1, at(ev));
      if (keyTimes(root).some((t) => Math.abs(t - key) >= SNAP && Math.abs(t - to) < SNAP)) return;
      unpose();
      retime(root, key, to);
      key = to;
      goto(to);
      renderTrack();
    };
    const done = (ev) => {
      if (ev.pointerId !== id) return;
      track.removeEventListener('pointermove', move);
      track.removeEventListener('pointerup', done);
      track.removeEventListener('pointercancel', done);
      if (moved) app.save();
      sync();
    };
    track.addEventListener('pointermove', move);
    track.addEventListener('pointerup', done);
    track.addEventListener('pointercancel', done);
  });

  function setLength(v) {
    len = v;
    if (![...lenSel.options].some((o) => +o.value === v)) lenSel.add(new Option(v.toFixed(1) + ' s', v));
    lenSel.value = String(v);
    entries().forEach((e) => { if (e.anim) e.anim.len = v; });
  }

  function syncJumpRow() {
    const root = actor(), j = root && root.anim && root.anim.jump;
    panel.querySelector('[data-jumprow]').style.display = j ? '' : 'none';
    if (!j) return;
    panel.querySelector('[data-hops]').textContent = j.pts.length - 1;
    panel.querySelectorAll('[data-j]').forEach((i) => {
      if (i.dataset.j === 'h') i.max = Math.max(1000, Math.ceil(j.h * 1.5));
      i.value = j[i.dataset.j];
    });
    panel.querySelector('[data-a=face]').classList.toggle('on', !!j.face);
  }

  let lastActor = null;
  function sync() {
    if (!open) return;
    const root = actor(), body = root && bodyOf(root), j = root && root.anim && root.anim.jump;
    lastActor = app.selectedId();
    syncJumpRow();
    panel.querySelector('[data-rig]').style.display = body ? '' : 'none';
    if (body) {
      const names = app.moveNames(body);
      moveSel.replaceChildren(new Option('El mío (marcas)', ''), ...names.map((n) => new Option(n, n)));
      moveSel.value = (root.anim && root.anim.move) || '';
    }
    panel.querySelector('[data-a=clear]').style.display = root && (hasMotion(root.anim) || keyLists(root).some((l) => l.length)) ? '' : 'none';
    hint.textContent = !root ? 'Toca la figura que quieres mover.'
      : j ? 'Arrastra los puntos naranjos (dónde cae) y los celestes (qué tan alto).'
      : time === 0 ? '1) Toca un segundo en la línea. 2) Mueve o gira la figura. 3DPro rellena el resto. O toca 🦘 Saltar.'
      : 'Mueve o gira la figura: queda marcado en este segundo.';
    renderTrack();
    app.wrap.style.setProperty('--anim-h', panel.offsetHeight + 16 + 'px');
    document.body.style.setProperty('--anim-h', panel.offsetHeight + 16 + 'px');
  }

  // Junta lo elegido en una sola figura si son varias piezas sueltas
  function actorForJump() {
    const picked = Array.from(new Set(app.selectionIds().map((id) => rootOf(app.sceneObjects.get(id))).filter(Boolean)));
    if (picked.length > 1) {
      const id = app.group(picked.map((e) => e.id));
      if (id != null) app.showToast('Junté las piezas en un grupo para que salten juntas.', 'info');
      return app.sceneObjects.get(id) || null;
    }
    if (picked.length) return picked[0];
    const list = roots().filter((e) => e.mesh.isMesh || subtree(e).length > 1).filter((e) => !['spline', 'camera'].includes(e.kind) && !app.isLight(e.kind));
    return list.length === 1 ? list[0] : actor();
  }

  function addJump() {
    stop();
    capture();
    goto(0);
    const root = actorForJump();
    if (!root) return app.showToast('Primero toca la figura que va a saltar.', 'info');
    if (root.anim && root.anim.jump) return play();
    const box = app.worldBox(root), size = box.getSize(new THREE.Vector3());
    const body = bodyOf(root);
    // hacia un lado de la pantalla, que se vea entero (el mono se gira solo)
    const dir = app.screenRight();
    dir.y = 0;
    if (dir.lengthSq() < 1e-6) dir.set(1, 0, 0);
    dir.normalize();
    const step = Math.max(size.x, size.z, 20) * 1.3, foot = footOf(root);
    const pts = [0, 1, 2].map((i) => {
      const p = foot.clone().addScaledVector(dir, step * i);
      return [p.x - foot.x, i ? app.heightUnder(p, root, foot) - foot.y : 0, p.z - foot.z];
    });
    const anim = root.anim || (root.anim = { keys: [] });
    delete anim.move;
    anim.jump = { pts, h: Math.round(Math.max(size.y * 0.9, 30)), air: 0.8, squash: 0.6, face: false };
    fit(anim.jump);
    // que se vea el recorrido entero
    const path = box.clone();
    pts.forEach((p) => path.union(box.clone().translate(V(p))));
    path.max.y += anim.jump.h;
    app.frame(path);
    app.save();
    app.select(root.id);
    sync();
    play();
  }

  // que la linea alcance para todos los saltos y el rebote final
  function fit(j) {
    const need = Math.ceil(jumpTime(j) + 0.8);
    if (need > len) setLength(need);
    else setLength(len);
  }

  function editJump(change) {
    const root = actor(), j = root && root.anim && root.anim.jump;
    if (!j) return;
    stop();
    goto(0);
    change(j, root);
    fit(j);
    app.save();
    sync();
  }

  panel.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const a = b.dataset.a;
    if (a === 'play') play();
    else if (a === 'start') { stop(); capture(); goto(0); sync(); }
    else if (a === 'jump') addJump();
    else if (a === 'close') close();
    else if (a === 'more') editJump((j, root) => {
      const n = j.pts.length, A = j.pts[n - 1], B = j.pts[n - 2], foot = footOf(root);
      const p = foot.clone().add(new THREE.Vector3(2 * A[0] - B[0], A[1], 2 * A[2] - B[2]));
      j.pts.push([p.x - foot.x, app.heightUnder(p, root, foot) - foot.y, p.z - foot.z]);
    });
    else if (a === 'less') editJump((j) => { if (j.pts.length > 2) j.pts.pop(); });
    else if (a === 'face') editJump((j) => { j.face = !j.face; });
    else if (a === 'nojump') editJump((j, root) => { delete root.anim.jump; });
    else if (a === 'delkey') {
      stop();
      const root = actor(), at = time;
      unpose();
      keyLists(root).forEach((list) => {
        const i = list.findIndex((k) => Math.abs(k.t - at) < SNAP);
        if (i >= 0) list.splice(i, 1);
      });
      goto(at);
      app.save();
      sync();
    } else if (a === 'clear') {
      stop();
      const root = actor();
      if (!root) return;
      goto(0);
      subtree(root).forEach((x) => { delete x.anim; });
      app.save();
      sync();
      app.showToast('Animación quitada (Ctrl+Z la devuelve).', 'info');
    } else if (a === 'video') {
      stop(); capture(); goto(0);
      if (!animated()) return app.showToast('Todavía no hay movimiento que grabar.', 'info');
      app.saveVideo({ seconds: len });
    } else if (a === 'glb') {
      stop(); capture(); goto(0);
      app.exportGLB();
    }
  });

  panel.querySelectorAll('[data-j]').forEach((input) => {
    input.addEventListener('input', () => {
      const root = actor(), j = root && root.anim && root.anim.jump;
      if (!j) return;
      stop();
      if (time) goto(0);
      j[input.dataset.j] = +input.value;
      fit(j);
      renderTrack();
    });
    input.addEventListener('change', () => { app.save(); sync(); });
  });

  lenSel.addEventListener('change', () => {
    stop();
    capture();
    setLength(+lenSel.value);
    goto(Math.min(time, len));
    app.save();
    sync();
  });

  moveSel.addEventListener('change', () => {
    const root = actor();
    if (!root) return;
    stop();
    capture();
    goto(0);
    const anim = root.anim || (root.anim = { keys: [] });
    anim.len = len;
    if (moveSel.value) anim.move = moveSel.value; else delete anim.move;
    app.save();
    sync();
    if (moveSel.value) play();
  });

  window.addEventListener('keydown', (e) => {
    if (!open || e.code !== 'Space' || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    play();
  }, { capture: true });

  function close() {
    stop();
    capture();
    goto(0);
    open = false;
    marks.visible = false;
    panel.classList.remove('on');
    openBtn.classList.remove('active');
    app.wrap.classList.remove('animating');
    document.body.classList.remove('animating');
  }

  openBtn.addEventListener('click', () => {
    if (open) return close();
    app.closeOthers();
    open = true;
    time = 0;
    setLength(sceneLength() || len);
    panel.classList.add('on');
    openBtn.classList.add('active');
    app.wrap.classList.add('animating');
    document.body.classList.add('animating');
    sync();
    sync(); // la altura del panel ya con todo puesto
  });

  // ---------------------------------------------------------------- GLB
  // Muestras de la animacion completa, con la escena quieta antes y despues
  function exportMotions() {
    if (!animated()) return null;
    goto(0);
    const total = sceneLength() || len, n = Math.max(1, Math.round(total * FPS));
    const times = Array.from({ length: n + 1 }, (_, i) => (total * i) / n);
    const units = roots().filter((r) => hasMotion(r.anim) || bodyOf(r)).map((root) => {
      const body = bodyOf(root);
      const rest = restOf(root);
      const poseList = body ? times.map((t) => poseAt(body, root, t) || app.getPose(body)) : null;
      const posesMove = !!poseList && poseList.some((p) => JSON.stringify(p) !== JSON.stringify(poseList[0]));
      if (!hasMotion(root.anim) && !posesMove) return null;
      root.mesh.updateWorldMatrix(true, true);
      const inverse = root.mesh.matrixWorld.clone().invert();
      const box = app.worldBox(root), pivot = box.getCenter(new THREE.Vector3());
      pivot.y = box.min.y;
      const deltas = times.map((t) => {
        if (!hasMotion(root.anim)) return new THREE.Matrix4();
        const v = evaluate(root.anim, rest, t);
        return new THREE.Matrix4().compose(v.p, v.q, v.s).premultiply(root.mesh.parent.matrixWorld).multiply(inverse);
      });
      return { root, body, pivot, deltas, poses: poseList };
    }).filter(Boolean);
    const motionOf = (unit) => ({
      pivot: unit.pivot.toArray(),
      frames: unit.deltas.map((D, i) => {
        const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
        D.decompose(p, q, s);
        return { t: times[i], p: unit.pivot.clone().applyMatrix4(D).sub(unit.pivot).toArray(), q: q.toArray(), s: s.toArray() };
      })
    });
    const motions = new Map();
    units.forEach((unit) => {
      const m = motionOf(unit);
      subtree(unit.root).forEach((e) => motions.set(e.id, m));
    });
    // los mechones dibujados van con la pieza donde nacen
    entries().forEach((e) => { if (e.kind === 'hair' && !motions.has(e.id) && motions.has(e.hairHost)) motions.set(e.id, motions.get(e.hairHost)); });
    return { motions, times, unitOf: (body) => units.find((u) => u.body === body) || null };
  }

  renderTrack();

  return {
    marks,
    capture,
    exportMotions,
    stop,
    // antes de guardar la escena: dejarla quieta; devuelve como volver
    suspend() {
      if (!posed.size && !poses.size) return null;
      capture();
      unpose();
      return pose;
    },
    // la escena se va a rehacer (deshacer, abrir): lo puesto ya no sirve
    drop() {
      posed.clear();
      poses.clear();
    },
    refresh() {
      if (playing) { playing = false; playBtn.textContent = '▶ Ver'; }
      setLength(sceneLength() || len);
      if (!open) { time = 0; return; }
      goto(Math.min(time, len));
      sync();
    },
    // cada cuadro, antes de dibujar
    tick() {
      if (!open) return;
      if (app.editing()) { if (time || playing) { playing = false; playBtn.textContent = '▶ Ver'; goto(0); } marks.visible = false; return; }
      if (playing) {
        const now = performance.now();
        const t = time + Math.min(0.1, (now - last) / 1000);
        last = now;
        time = Math.min(len, t);
        pose();
        updateHead();
        app.refresh();
        if (t >= len) { playing = false; playBtn.textContent = '▶ Ver'; sync(); }
      }
      if (app.selectedId() !== lastActor && !dragging) sync();
      drawGuide();
    },
    // al grabar cualquier video: la animacion en el segundo t
    videoFrame(t) {
      if (!animated()) return;
      if (!fromVideo) { stop(); capture(); unpose(); fromVideo = true; marks.visible = false; }
      time = Math.min(sceneLength() || len, t);
      pose();
    },
    videoEnd() {
      if (!fromVideo) return;
      fromVideo = false;
      goto(0);
      if (open) sync();
    },
    close
  };
}
