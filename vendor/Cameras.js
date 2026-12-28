import * as THREE from './three.module.js';
import { planTour, sampleTour } from './CameraTour.js';

// CAMARAS: figuras que se ven en la lista, como en Cinema 4D. "Mirar por ella"
// la presta a la vista 3D: lo que se gira o acerca mueve la camara. Cada una
// guarda en entry.cam = { lens, blur, look, path, seconds, dist }.

export const CAMERA_DEFAULTS = { lens: 26, blur: 0, look: null, path: null, seconds: 6, dist: 300 };
const fovOf = (lens) => THREE.MathUtils.radToDeg(2 * Math.atan(12 / lens));
const lensOf = (fov) => Math.round(12 / Math.tan(THREE.MathUtils.degToRad(fov) / 2));
const WIDE = 16 / 9, FREE_FOV = 50;

// Dibujo de la camara en la escena (mira hacia -Z, como las de three.js)
export function buildCamera() {
  const p = [];
  const line = (a, b) => p.push(...a, ...b);
  const rect = (z, w, h) => {
    const c = [[-w, -h, z], [w, -h, z], [w, h, z], [-w, h, z]];
    c.forEach((v, i) => line(v, c[(i + 1) % 4]));
    return c;
  };
  const back = rect(12, 9, 7), front = rect(-6, 9, 7);
  back.forEach((v, i) => line(v, front[i]));
  rect(-22, 14, 9).forEach((v, i) => line(front[i], v));
  line([-6, 11, -22], [6, 11, -22]); line([6, 11, -22], [0, 18, -22]); line([0, 18, -22], [-6, 11, -22]); // esto va arriba
  const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  const lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0x7fd4ff, depthTest: false, transparent: true }));
  lines.renderOrder = 999;
  const hit = new THREE.Mesh(new THREE.SphereGeometry(18, 8, 6), new THREE.MeshBasicMaterial({ visible: false }));
  const gizmo = new THREE.Group();
  gizmo.add(lines, hit);
  const node = new THREE.Object3D();
  node.add(gizmo);
  node.userData.gizmo = gizmo;
  return { node, pickMesh: hit };
}

const CSS = `
#camPanel { position:absolute; left:10px; bottom:10px; z-index:27; display:none; max-height:calc(100% - 70px); overflow:auto;
  width:min(300px, calc(100% - 20px)); box-sizing:border-box; flex-direction:column; gap:7px; padding:9px;
  background:rgba(30,30,30,.92); border:1px solid rgba(255,255,255,.14); border-radius:8px; color:#ddd; font-size:12px; }
#camPanel .row { display:flex; align-items:center; gap:6px; }
#camPanel .grow { flex:1; min-width:0; }
#camPanel button[data-a], #camPanel select, #camPanel input[type=number] { min-height:32px; background:#3a3a3a; color:#eee;
  border:1px solid rgba(255,255,255,.14); border-radius:5px; padding:4px 8px; font-size:12px; }
#camPanel button[data-a] { cursor:pointer; }
#camPanel button[data-a].on { background:var(--accent); color:#fff; }
#camPanel input[type=number] { width:64px; }
#camPanel input[type=range] { width:100%; }
#camPanel summary { cursor:pointer; padding:5px 0; color:#aaa; }
#camPanel details > * + * { margin-top:7px; }
.camShade { position:absolute; z-index:5; background:rgba(0,0,0,.55); pointer-events:none; display:none; }
`;

export function createCameras(app) {
  const { perspCam: view, orbit } = app;
  let open = false, seeing = null, saved = null, seen = null, last = { pos: new THREE.Vector3(), target: new THREE.Vector3() };
  let time = 0, playing = false, clock = 0, saveTimer = 0, signature = '', wasSelected = null, chosen = null;
  const plans = new Map();

  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const shades = [0, 1].map(() => {
    const d = document.createElement('div');
    d.className = 'camShade';
    app.wrap.appendChild(d);
    return d;
  });
  const panel = document.createElement('div');
  panel.id = 'camPanel';
  panel.innerHTML = `
    <div class="row"><strong class="grow">Cámaras</strong><button data-a="close" title="Cerrar">✕</button></div>
    <button data-a="new">＋ Nueva cámara desde esta vista</button>
    <div data-a="one" style="display:contents">
      <div class="row"><select data-a="list" class="grow" title="Cámara"></select></div>
      <button data-a="see"></button>
      <label>Zoom del lente: <b data-a="lensText"></b><input type="range" data-a="lens" data-nobox min="12" max="135" step="1"></label>
      <label class="row">Mirar siempre a <select data-a="look" class="grow"></select></label>
      <label>Fondo desenfocado<input type="range" data-a="blur" data-nobox min="0" max="100" step="5"></label>
      <details data-a="more"><summary>Recorrido y video</summary>
        <label class="row">Seguir curva <select data-a="path" class="grow"></select></label>
        <button data-a="draw">✏️ Dibujar camino</button>
        <div data-a="curve">
          <div class="row"><label class="grow">Altura (mm) <input type="number" data-a="height" min="50" step="50"></label>
            <button data-a="reverse">⇄ Al revés</button></div>
        </div>
        <label class="row">Segundos <input type="number" data-a="seconds" min="2" step="1"></label>
        <div class="row"><button data-a="play" class="grow"></button></div>
        <div class="row"><button data-a="video" class="grow">🎥 Video</button><button data-a="real" class="grow" title="Con sombras suaves y reflejos; tarda mucho más (sin desenfoque)">🎬 Realista</button></div>
      </details>
    </div>`;
  app.wrap.appendChild(panel);
  const $ = (a) => panel.querySelector(`[data-a="${a}"]`);
  ['pointerdown', 'pointerup', 'wheel', 'dblclick', 'contextmenu'].forEach((n) => panel.addEventListener(n, (e) => e.stopPropagation()));

  const openBtn = document.createElement('button');
  openBtn.className = 'vp-pill-btn';
  openBtn.textContent = 'Cámaras';
  openBtn.title = 'Crear cámaras y mirar por ellas';
  app.bar.appendChild(openBtn);

  const cameras = () => Array.from(app.sceneObjects.values()).filter((e) => e.kind === 'camera');
  const entryOf = (id) => { const e = app.sceneObjects.get(id); return e && e.kind === 'camera' ? e : null; };
  const current = () => entryOf(chosen);
  const conf = (e) => ({ ...CAMERA_DEFAULTS, ...(e.cam || {}) });

  // La curva que sigue: su altura y sentido son los mismos que usa "Recorrido"
  function route(e) {
    const id = conf(e).path;
    const c = id == null ? null : app.curves().find((x) => x.id === id);
    if (!c) return null;
    const tour = c.entry.tour || {};
    const points = c.points(), reverse = !!tour.reverse;
    const key = reverse + ':' + points.map((p) => `${p.x | 0},${p.y | 0},${p.z | 0}`).join(';');
    let cached = plans.get(id);
    if (!cached || cached.key !== key) plans.set(id, cached = { key, plan: planTour(points, reverse) });
    if (!cached.plan) return null;
    return { curve: c, plan: cached.plan, height: tour.height > 0 ? tour.height : 1600, reverse };
  }
  const duration = (e) => {
    const c = conf(e), r = c.path != null && app.curves().find((x) => x.id === c.path);
    const s = r && r.entry.tour && r.entry.tour.seconds;
    return s >= 2 ? s : c.seconds;
  };
  function lookPoint(e) {
    const id = conf(e).look;
    const target = id == null ? null : app.sceneObjects.get(id);
    return target ? app.center(target) : null;
  }
  // Donde esta la camara y hacia donde mira en el segundo t
  function poseAt(e, t) {
    e.mesh.updateWorldMatrix(true, false);
    const pos = new THREE.Vector3(), quat = new THREE.Quaternion();
    e.mesh.matrixWorld.decompose(pos, quat, new THREE.Vector3());
    const r = route(e);
    if (r) {
      const at = sampleTour(r.plan, t, duration(e), r.height);
      pos.copy(at.position);
      quat.setFromEuler(new THREE.Euler(at.pitch, at.yaw + Math.PI, 0, 'YXZ'));
    }
    const look = lookPoint(e);
    if (look && look.distanceToSquared(pos) > 1) {
      quat.setFromRotationMatrix(new THREE.Matrix4().lookAt(pos, look, new THREE.Vector3(0, 1, 0)));
    }
    const focus = look ? pos.distanceTo(look) : conf(e).dist;
    return { pos, quat, look, focus, routed: !!r };
  }
  function place(e, pos, quat) {
    const parent = e.mesh.parent;
    parent.updateWorldMatrix(true, false);
    const world = new THREE.Matrix4().compose(pos, quat, new THREE.Vector3(1, 1, 1));
    const scale = e.mesh.scale.clone();
    parent.matrixWorld.clone().invert().multiply(world).decompose(e.mesh.position, e.mesh.quaternion, e.mesh.scale);
    e.mesh.scale.copy(scale);
    e.mesh.updateWorldMatrix(false, true);
  }
  const blurOf = (e, focus) => (conf(e).blur > 0 ? { amount: conf(e).blur, focus } : null);
  const poseKey = (e) => { e.mesh.updateWorldMatrix(true, false); return e.mesh.matrixWorld.elements.map((v) => v.toFixed(3)).join(); };
  const saveLater = () => { clearTimeout(saveTimer); saveTimer = setTimeout(() => app.save(), 600); };

  // La vista 3D toma el lugar de la camara
  function load(e) {
    const at = poseAt(e, time);
    const dist = at.look ? at.pos.distanceTo(at.look) : conf(e).dist;
    app.calm();
    view.position.copy(at.pos);
    orbit.target.copy(at.look || new THREE.Vector3(0, 0, -dist).applyQuaternion(at.quat).add(at.pos));
    view.up.set(0, 1, 0);
    view.lookAt(orbit.target);
    last.pos.copy(view.position);
    last.target.copy(orbit.target);
    seen = { entry: e, key: poseKey(e) };
  }
  function see(id) {
    const e = entryOf(id);
    if (!e) return;
    app.beforeView(); // cierra Recorrido/Caminar y pasa a la vista 3D
    if (!saved) saved = { pos: view.position.clone(), target: orbit.target.clone() };
    seeing = chosen = id;
    time = 0;
    playing = false;
    app.deselect();
    load(e);
    openBtn.classList.add('on');
    show();
  }
  function leave() {
    if (seeing == null) return;
    seeing = null;
    seen = null;
    playing = false;
    app.calm();
    view.position.copy(saved.pos);
    orbit.target.copy(saved.target);
    view.fov = FREE_FOV;
    delete view.userData.blur;
    view.updateProjectionMatrix();
    view.lookAt(orbit.target);
    saved = null;
    orbit.enablePan = true;
    shades.forEach((d) => { d.style.display = 'none'; });
    show();
  }
  function setOpen(value) {
    open = value;
    panel.style.display = open ? 'flex' : 'none';
    openBtn.classList.toggle('active', open);
    if (!open) leave(); else { app.closeOthers(); show(); }
  }

  function options(select, list, value, none) {
    select.replaceChildren(...(none ? [new Option(none, '')] : []), ...list.map((o) => new Option(o.name, o.id)));
    select.value = value == null ? '' : value;
  }
  function show() {
    if (!open) return;
    const list = cameras();
    if (!current()) chosen = list.length ? list[list.length - 1].id : null;
    const e = current();
    $('one').style.display = e ? 'contents' : 'none';
    signature = sign();
    if (!e) return;
    const c = conf(e), r = route(e);
    options($('list'), list.map((x) => ({ id: x.id, name: x.name || 'Cámara' })), chosen);
    $('see').textContent = seeing === e.id ? '↩ Volver a la vista libre' : '👁 Mirar por esta cámara';
    $('see').classList.toggle('on', seeing === e.id);
    $('lens').value = c.lens;
    $('lensText').textContent = c.lens + ' mm';
    $('blur').value = c.blur;
    options($('look'), app.targets(), c.look, '— nada (libre) —');
    options($('path'), app.curves(), c.path, '— quieta —');
    $('curve').style.display = r ? '' : 'none';
    if (r) {
      $('height').value = r.height;
      $('reverse').classList.toggle('on', r.reverse);
    }
    $('seconds').value = duration(e);
    $('play').textContent = playing ? '⏸ Pausa' : '▶ Ver';
  }
  const sign = () => cameras().map((e) => e.id + (e.name || '') + JSON.stringify(e.cam)).join() + '|' + app.sceneObjects.size + '|' + chosen;

  function change(values, keep) {
    const e = current();
    if (!e) return;
    e.cam = { ...conf(e), ...values };
    if (seeing === e.id && !keep) load(e);
    app.save();
    show();
  }
  function curveChange(values) {
    const r = current() && route(current());
    if (!r) return;
    r.curve.entry.tour = { ...(r.curve.entry.tour || {}), ...values };
    app.save();
    show();
  }
  function create() {
    const pos = view.position.clone(), quat = view.quaternion.clone(), dist = pos.distanceTo(orbit.target);
    const from = entryOf(seeing);
    const lens = from ? conf(from).lens : lensOf(view.fov);
    const id = app.create(pos, quat, { ...CAMERA_DEFAULTS, lens, dist: Math.round(dist) });
    if (!open) setOpen(true);
    see(id);
    app.save();
    app.toast('Estás mirando por la cámara nueva: lo que gires o acerques la mueve', 'success');
  }

  openBtn.addEventListener('click', () => setOpen(!open));
  $('close').addEventListener('click', () => setOpen(false));
  $('new').addEventListener('click', create);
  $('list').addEventListener('change', (ev) => {
    const id = Number(ev.target.value);
    if (seeing != null) see(id); else { chosen = id; wasSelected = id; app.select(id); show(); }
  });
  $('see').addEventListener('click', () => (seeing === chosen ? leave() : see(chosen)));
  $('lens').addEventListener('input', (ev) => { const e = current(); e.cam = { ...conf(e), lens: Number(ev.target.value) }; $('lensText').textContent = ev.target.value + ' mm'; });
  $('lens').addEventListener('change', () => change({}, true));
  $('blur').addEventListener('input', (ev) => { const e = current(); e.cam = { ...conf(e), blur: Number(ev.target.value) }; });
  $('blur').addEventListener('change', () => change({}, true));
  $('look').addEventListener('change', (ev) => change({ look: ev.target.value ? Number(ev.target.value) : null }));
  $('path').addEventListener('change', (ev) => { time = 0; playing = false; change({ path: ev.target.value ? Number(ev.target.value) : null }); });
  $('draw').addEventListener('click', () => { setOpen(false); app.drawPath(); });
  $('height').addEventListener('change', (ev) => { const v = Number(ev.target.value); if (v > 0) curveChange({ height: v }); });
  $('reverse').addEventListener('click', () => { time = 0; curveChange({ reverse: !route(current()).reverse }); });
  $('seconds').addEventListener('change', (ev) => {
    const v = Number(ev.target.value);
    if (!(v >= 2)) return;
    if (route(current())) curveChange({ seconds: v });
    change({ seconds: v }, true);
  });
  $('play').addEventListener('click', () => {
    if (seeing !== chosen) see(chosen);
    if (!playing && time >= duration(current())) time = 0;
    playing = !playing;
    clock = performance.now();
    show();
  });
  // Video desde la camara elegida
  function shot() {
    const e = current(), seconds = duration(e);
    return {
      seconds,
      newCamera: () => new THREE.PerspectiveCamera(fovOf(conf(e).lens), WIDE, 1, 200000),
      cameraAt(t, cam) {
        const at = poseAt(e, t);
        cam.position.copy(at.pos);
        cam.quaternion.copy(at.quat);
        const blur = blurOf(e, at.focus);
        if (blur) cam.userData.blur = blur; else delete cam.userData.blur;
        cam.updateMatrixWorld();
      }
    };
  }
  $('video').addEventListener('click', () => { playing = false; app.saveVideo(shot()); });
  $('real').addEventListener('click', () => { playing = false; app.realVideo(shot()); });

  // Marco 16:9: lo oscurecido no sale en el video
  function frameGuide(e) {
    const w = app.wrap.clientWidth, h = Math.max(1, app.wrap.clientHeight), aspect = w / h;
    let fov = fovOf(conf(e).lens);
    if (aspect < WIDE) fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(fov) / 2) * WIDE / aspect));
    if (Math.abs(view.fov - fov) > 1e-4) { view.fov = fov; view.updateProjectionMatrix(); }
    const side = aspect > WIDE, gap = Math.max(0, side ? (w - h * WIDE) / 2 : (h - w / WIDE) / 2);
    shades.forEach((d, i) => {
      d.style.cssText = `display:block;${side ? `top:0;bottom:0;width:${gap}px;${i ? 'right' : 'left'}:0` : `left:0;right:0;height:${gap}px;${i ? 'bottom' : 'top'}:0`}`;
    });
  }

  // Una vez por cuadro. busy: Recorrido o Caminar estan usando la pantalla
  function tick(busy) {
    const selected = app.selected();
    if (selected !== wasSelected) {
      wasSelected = selected;
      if (selected != null && entryOf(selected) && !busy) {
        chosen = selected;
        if (!open) setOpen(true); else show();
      }
    }
    if (seeing != null && (busy || !app.isFree() || !entryOf(seeing))) leave();
    if (seeing != null) {
      const e = entryOf(seeing), length = duration(e);
      const now = performance.now();
      if (playing) {
        time = Math.min(length, time + (now - clock) / 1000);
        if (time >= length) { playing = false; show(); }
      }
      clock = now;
      const at = poseAt(e, time);
      orbit.enablePan = !at.look && !at.routed;
      const moved = view.position.distanceToSquared(last.pos) > 1e-6 || orbit.target.distanceToSquared(last.target) > 1e-6;
      if (at.routed) {
        place(e, at.pos, at.quat);
        load(e);
      } else if (seen.entry !== e || seen.key !== poseKey(e)) {
        load(e); // la movieron por otro lado, o se deshizo algo
      } else if (moved) {
        if (at.look) orbit.target.copy(at.look);
        view.lookAt(orbit.target);
        place(e, view.position, view.quaternion);
        e.cam = { ...conf(e), dist: Math.round(view.position.distanceTo(orbit.target)) };
        last.pos.copy(view.position);
        last.target.copy(orbit.target);
        seen.key = poseKey(e);
        saveLater();
      } else if (at.look && at.look.distanceToSquared(orbit.target) > 1e-6) {
        load(e); // la pieza que mira se movio
        place(e, view.position, view.quaternion);
        seen.key = poseKey(e);
      }
      frameGuide(e);
      const blur = blurOf(e, view.position.distanceTo(orbit.target));
      if (blur) view.userData.blur = blur; else delete view.userData.blur;
    }
    const mm = app.mmPerPx;
    cameras().forEach((e) => {
      if (e.id !== seeing) {
        const c = conf(e);
        if (c.look != null || c.path != null) {
          const at = poseAt(e, e.id === chosen ? time : 0);
          if (at.look || at.routed) place(e, at.pos, at.quat);
        }
      }
      const gizmo = e.mesh.userData.gizmo;
      gizmo.visible = e.id !== seeing;
      gizmo.scale.setScalar(Math.max(0.01, mm(e.mesh.getWorldPosition(new THREE.Vector3()))));
    });
    if (open && sign() !== signature) show();
  }

  // Foto y Render: con el angulo del lente, no el ensanchado de la pantalla
  function fix(cam) {
    const e = entryOf(seeing);
    if (e) { cam.fov = fovOf(conf(e).lens); cam.updateProjectionMatrix(); }
    return cam;
  }

  return { tick, leave, create, close: () => setOpen(false), fix };
}
