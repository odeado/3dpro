import * as THREE from './three.module.js';

// ARMADO: las piezas parten separadas y entran en orden a su lugar; los
// tornillos entran girando. El movimiento es solo de vista: se aplica justo
// antes de dibujar y se quita despues, asi la figura nunca cambia de lugar.
// Cada pieza guarda en entry.asm = { n: orden, screw, flip }.

const SCREW_NAME = /tornillo|perno|tarugo|clavo|tirafondo|screw|minifix/i;
const TURNS = 3, LEAD = 0.4, HOLD = 1.5, FPS = 30;
const smooth = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);

// pieces: [{ id, entry, name, round }] -> pasos con direccion, distancia y horario
export function planAssembly(pieces, secondsPerPiece) {
  const all = new THREE.Box3();
  const items = pieces.map((p) => {
    const mesh = p.entry.mesh;
    mesh.updateWorldMatrix(true, false);
    const geo = mesh.geometry;
    geo.computeBoundingBox();
    const box = geo.boundingBox.clone().applyMatrix4(mesh.matrixWorld);
    all.union(box);
    return { ...p, box, center: box.getCenter(new THREE.Vector3()), size: box.getSize(new THREE.Vector3()) };
  });
  const middle = all.getCenter(new THREE.Vector3());
  const diag = all.getSize(new THREE.Vector3()).length() || 1;

  items.forEach((it) => {
    const asm = it.entry.asm || {};
    const biggest = Math.max(it.size.x, it.size.y, it.size.z);
    it.screw = asm.screw != null ? asm.screw : SCREW_NAME.test(it.name) || biggest < diag * 0.05;
    const away = it.center.clone().sub(middle);
    const dir = new THREE.Vector3();
    if (it.screw) {
      // Eje del tornillo: el del cilindro, o el lado mas largo de la figura
      const mesh = it.entry.mesh;
      const local = mesh.geometry.boundingBox.getSize(new THREE.Vector3())
        .multiply(mesh.getWorldScale(new THREE.Vector3()));
      const i = it.round ? 1 : [Math.abs(local.x), Math.abs(local.y), Math.abs(local.z)]
        .reduce((best, v, k, a) => (v > a[best] ? k : best), 0);
      dir.setComponent(i, 1).applyQuaternion(mesh.getWorldQuaternion(new THREE.Quaternion())).normalize();
      if (dir.dot(away) < -1e-6 || (Math.abs(dir.dot(away)) <= 1e-6 && dir.y < 0)) dir.negate();
    } else {
      // Una tabla entra de frente a su cara; otra figura, desde donde queda
      const s = it.size.toArray();
      const order = [0, 1, 2].sort((a, b) => s[a] - s[b]);
      let i = order[0];
      if (s[order[0]] > s[order[1]] * 0.35) {
        const a = away.toArray().map(Math.abs);
        i = a.indexOf(Math.max(...a));
        if (a[i] < diag * 0.01) i = 1;
      }
      dir.setComponent(i, away.getComponent(i) < -diag * 0.01 && i !== 1 ? -1 : 1); // nunca desde bajo el piso
    }
    if (asm.flip) dir.negate();
    it.dir = dir;
    const along = Math.abs(dir.x) * it.size.x + Math.abs(dir.y) * it.size.y + Math.abs(dir.z) * it.size.z;
    it.dist = it.screw ? Math.max(along * 4, diag * 0.15) : diag * 0.25 + along;
  });

  // Orden elegido; lo que no tiene: piezas de abajo hacia arriba y al final los tornillos
  const num = (it) => (it.entry.asm && it.entry.asm.n != null ? it.entry.asm.n : Infinity);
  items.sort((a, b) => (num(a) === num(b) ? 0 : num(a) - num(b)) ||
    a.screw - b.screw || a.box.min.y - b.box.min.y ||
    b.size.x * b.size.y * b.size.z - a.size.x * a.size.y * a.size.z || a.id - b.id);

  let next = LEAD, end = LEAD;
  items.forEach((it, i) => {
    it.t0 = next;
    it.t1 = next + secondsPerPiece * (it.screw ? 1.3 : 1);
    // tornillos seguidos entran casi juntos; las piezas, una tras otra
    const rapid = it.screw && items[i + 1] && items[i + 1].screw;
    next = rapid ? it.t0 + secondsPerPiece * 0.4 : it.t1;
    end = Math.max(end, it.t1);
  });
  return { steps: items, duration: end + HOLD };
}

// Cuanto esta corrida y girada una pieza en el segundo t
export function sampleStep(step, t) {
  const p = Math.min(1, Math.max(0, (t - step.t0) / (step.t1 - step.t0)));
  const offset = step.dir.clone().multiplyScalar(step.dist * (1 - smooth(p)));
  const q = new THREE.Quaternion();
  if (step.screw) q.setFromAxisAngle(step.dir, TURNS * Math.PI * 2 * (1 - p));
  return { offset, q };
}

// Cuadros para el GLB: { pivot, frames: [{ t, p, q }] }
export function motionOf(step, duration) {
  const times = [0];
  const n = Math.ceil((step.t1 - step.t0) * FPS);
  for (let i = 0; i <= n; i++) times.push(step.t0 + ((step.t1 - step.t0) * i) / n);
  times.push(duration);
  return {
    pivot: step.center.toArray(),
    frames: times.map((t) => {
      const s = sampleStep(step, t);
      return { t, p: s.offset.toArray(), q: s.q.toArray() };
    })
  };
}

const CSS = `
#asmPanel { position: absolute; left: 62px; bottom: 14px; width: 272px; max-height: calc(100% - 90px); z-index: 41;
  display: none; flex-direction: column; gap: 8px; padding: 10px; box-sizing: border-box; color: #e4e4e4; font-size: 12px;
  background: rgba(30,32,38,0.96); border: 1px solid #454545; border-radius: 8px; }
#asmPanel.on { display: flex; }
#asmPanel button, #asmPanel select { background: #3a3d44; color: #eee; border: 1px solid #50535b; border-radius: 5px;
  min-height: 30px; padding: 3px 8px; font-size: 12px; cursor: pointer; }
#asmPanel button.on { background: #4772b3; border-color: #5e8ed6; }
#asmPanel .row { display: flex; gap: 6px; align-items: center; }
#asmPanel .row > .grow { flex: 1; }
#asmPanel input[type=range] { width: 100%; accent-color: #4772b3; }
#asmList { overflow-y: auto; min-height: 60px; display: flex; flex-direction: column; gap: 3px; }
#asmList .row span { flex: 1; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
#asmList button { min-width: 30px; padding: 3px 4px; }
`;

export function createAssembly(app) {
  let open = false, playing = false, tapping = null, time = null, speed = 0.8, last = 0;
  let plan = null, saved = [], savedVisible = [], savedCamera = null;

  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);

  const panel = document.createElement('div');
  panel.id = 'asmPanel';
  panel.innerHTML = `
    <div class="row"><strong class="grow">Armado</strong><button data-a="close" title="Cerrar">✕</button></div>
    <div class="row">
      <button data-a="play" class="grow">▶ Ver armado</button>
      <select title="Velocidad"><option value="1.4">Lento</option><option value="0.8" selected>Normal</option><option value="0.45">Rápido</option></select>
    </div>
    <input type="range" data-nobox min="0" max="1000" value="1000" title="Adelantar o retroceder">
    <div class="row"><button data-a="tap" class="grow">Tocar en orden</button><button data-a="auto" title="Volver al orden automático">Automático</button></div>
    <div id="asmList"></div>
    <button data-a="export">📦 Exportar GLB con armado</button>`;
  app.wrap.appendChild(panel);
  const list = panel.querySelector('#asmList');
  const slider = panel.querySelector('input');
  const playBtn = panel.querySelector('[data-a=play]');
  const tapBtn = panel.querySelector('[data-a=tap]');
  // que tocar el panel no mueva la camara ni elija piezas detras
  ['pointerdown', 'pointerup', 'wheel', 'dblclick'].forEach((n) => panel.addEventListener(n, (e) => e.stopPropagation()));

  const openBtn = document.createElement('button');
  openBtn.className = 'vp-pill-btn';
  openBtn.textContent = 'Armar';
  openBtn.title = 'Animar el armado del mueble';
  app.bar.appendChild(openBtn);

  function replan() {
    plan = planAssembly(app.getPieces(), speed);
    renderList();
  }

  function renderList() {
    list.textContent = '';
    plan.steps.forEach((step, i) => {
      const row = document.createElement('div');
      row.className = 'row';
      const label = document.createElement('span');
      label.textContent = `${tapping && !tapping.includes(step.id) ? '·' : i + 1 + '.'} ${step.name}`;
      row.appendChild(label);
      const add = (text, title, on, fn) => {
        const b = document.createElement('button');
        b.textContent = text;
        b.title = title;
        if (on) b.className = 'on';
        b.addEventListener('click', fn);
        row.appendChild(b);
      };
      add('🔩', 'Es tornillo (entra girando)', step.screw, () => change(step, { screw: !step.screw }));
      add('⇄', 'Que entre desde el otro lado', !!(step.entry.asm && step.entry.asm.flip),
        () => change(step, { flip: !(step.entry.asm && step.entry.asm.flip) }));
      add('▲', 'Antes', false, () => move(i, -1));
      add('▼', 'Después', false, () => move(i, 1));
      list.appendChild(row);
    });
  }

  function change(step, values) {
    step.entry.asm = { ...step.entry.asm, ...values };
    app.save();
    replan();
  }

  function setOrder(ids) {
    plan.steps.forEach((s) => { s.entry.asm = { ...s.entry.asm, n: ids.indexOf(s.id) }; });
    app.save();
    replan();
  }

  function move(i, by) {
    const ids = plan.steps.map((s) => s.id);
    if (i + by < 0 || i + by >= ids.length) return;
    [ids[i], ids[i + by]] = [ids[i + by], ids[i]];
    setOrder(ids);
  }

  function stop() {
    playing = false;
    time = null;
    slider.value = 1000;
    playBtn.textContent = '▶ Ver armado';
  }

  function endTap() {
    tapping = null;
    tapBtn.classList.remove('on');
    tapBtn.textContent = 'Tocar en orden';
  }

  function close() {
    open = false;
    stop();
    endTap();
    panel.classList.remove('on');
    openBtn.classList.remove('active');
  }

  openBtn.addEventListener('click', () => {
    if (open) return close();
    if (!app.getPieces().length) return app.showToast('Primero agregá las piezas del mueble.', 'info');
    open = true;
    app.deselect();
    panel.classList.add('on');
    openBtn.classList.add('active');
    replan();
  });

  playBtn.addEventListener('click', () => {
    if (playing) return stop();
    endTap();
    app.deselect();
    replan();
    playing = true;
    time = 0;
    last = performance.now();
    playBtn.textContent = '■ Parar';
  });

  slider.addEventListener('input', () => {
    endTap();
    if (!plan || time == null) { app.deselect(); replan(); }
    playing = false;
    playBtn.textContent = '▶ Ver armado';
    time = (slider.value / 1000) * plan.duration;
  });

  panel.querySelector('select').addEventListener('change', (e) => {
    speed = +e.target.value;
    stop();
    replan();
  });

  panel.querySelector('[data-a=close]').addEventListener('click', close);

  tapBtn.addEventListener('click', () => {
    stop();
    if (tapping) { endTap(); return replan(); }
    replan();
    tapping = [];
    tapBtn.classList.add('on');
    tapBtn.textContent = 'Listo';
    renderList();
    app.showToast('Toca las piezas en el orden en que se arman.', 'info');
  });

  panel.querySelector('[data-a=auto]').addEventListener('click', () => {
    stop();
    endTap();
    replan();
    plan.steps.forEach((s) => { if (s.entry.asm) delete s.entry.asm.n; });
    app.save();
    replan();
  });

  panel.querySelector('[data-a=export]').addEventListener('click', () => {
    stop();
    endTap();
    replan();
    const motions = new Map(plan.steps.map((s) => [s.id, motionOf(s, plan.duration)]));
    app.exportGLB(motions);
  });

  return {
    isTapping: () => !!tapping,
    tap(id) {
      if (!tapping || id == null || tapping.includes(id) || !plan.steps.some((s) => s.id === id)) return;
      tapping.push(id);
      const rest = plan.steps.map((s) => s.id).filter((x) => !tapping.includes(x));
      const step = plan.steps.find((s) => s.id === id);
      app.showToast(`${tapping.length}. ${step.name}`, 'success');
      setOrder([...tapping, ...rest]);
      if (!rest.length) { endTap(); renderList(); }
    },
    // justo antes de dibujar
    apply() {
      if (!open || time == null) return;
      if (playing) {
        const now = performance.now();
        time = Math.min(plan.duration, time + Math.min(0.1, (now - last) / 1000));
        last = now;
        slider.value = (time / plan.duration) * 1000;
        if (time >= plan.duration) { stop(); return; }
      }
      // de padres a hijos, partiendo de donde esta cada una de verdad
      const moves = plan.steps.filter((s) => s.entry.mesh.parent).map((s) => {
        s.entry.mesh.updateWorldMatrix(true, false);
        let depth = 0;
        for (let o = s.entry.mesh; o.parent; o = o.parent) depth++;
        return { s, depth, world: s.entry.mesh.matrixWorld.clone() };
      }).sort((a, b) => a.depth - b.depth);
      moves.forEach(({ s, world }) => {
        const mesh = s.entry.mesh;
        const { offset, q } = sampleStep(s, time);
        const c = s.center;
        const d = new THREE.Matrix4().compose(c.clone().add(offset), q, new THREE.Vector3(1, 1, 1))
          .multiply(new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z));
        mesh.parent.updateWorldMatrix(true, false);
        saved.push({ mesh, p: mesh.position.clone(), q: mesh.quaternion.clone(), s: mesh.scale.clone() });
        mesh.parent.matrixWorld.clone().invert().multiply(d).multiply(world)
          .decompose(mesh.position, mesh.quaternion, mesh.scale);
      });
      app.overlays.forEach((o) => { savedVisible.push([o, o.visible]); o.visible = false; });
      // la vista se aleja mientras las piezas estan separadas, para que se vean (solo al dibujar)
      const view = app.view();
      if (view) {
        savedCamera = { camera: view.camera, position: view.camera.position.clone() };
        view.camera.position.sub(view.target).multiplyScalar(1 + 0.6 * (1 - smooth(time / plan.duration))).add(view.target);
        view.camera.updateMatrixWorld();
      }
    },
    // justo despues de dibujar
    restore() {
      if (savedCamera) {
        savedCamera.camera.position.copy(savedCamera.position);
        savedCamera.camera.updateMatrixWorld();
        savedCamera = null;
      }
      if (!saved.length) return;
      saved.forEach(({ mesh, p, q, s }) => { mesh.position.copy(p); mesh.quaternion.copy(q); mesh.scale.copy(s); });
      saved.forEach(({ mesh }) => mesh.updateWorldMatrix(true, true));
      savedVisible.forEach(([o, v]) => { o.visible = v; });
      saved = [];
      savedVisible = [];
    },
    // la escena se rehizo (deshacer, abrir proyecto) o cambiaron las piezas
    refresh() {
      if (!open) return;
      stop();
      replan();
    },
    close
  };
}
