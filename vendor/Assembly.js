import * as THREE from './three.module.js';

// ARMADO: las piezas parten separadas y entran en orden a su lugar; los
// tornillos entran girando. El movimiento es solo de vista: se aplica justo
// antes de dibujar y se quita despues, asi la figura nunca cambia de lugar.
// La lista es el mismo arbol que las capas: una fila vale por la pieza y todas
// sus copias. Cada figura de la lista guarda en entry.asm =
// { n: orden entre sus hermanas, screw, flip, fixed }.

const SCREW_NAME = /tornillo|perno|tarugo|clavo|tirafondo|screw|minifix/i;
const TURNS = 3, LEAD = 0.4, HOLD = 1.5, FPS = 30;
const smooth = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);

// pieces: [{ id, entry, name, round, path: [{ id, entry, name }] }]
// path va desde la raiz hasta la fila que maneja la pieza (la original).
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

  const root = { kids: new Map() };
  items.forEach((it) => {
    let node = root;
    it.path.forEach((p) => {
      if (!node.kids.has(p.id)) {
        node.kids.set(p.id, { ...p, parent: node, kids: new Map(), pieces: [], fixed: !!(node.fixed || (p.entry.asm && p.entry.asm.fixed)) });
      }
      node = node.kids.get(p.id);
    });
    node.pieces.push(it);
    it.node = node;
  });

  items.forEach((it) => {
    const asm = it.node.entry.asm || {};
    const biggest = Math.max(it.size.x, it.size.y, it.size.z);
    const hw = it.entry.kind === 'hardware' ? it.entry.primParams : null; // ya sabe para donde sale: su eje Y
    it.screw = asm.screw != null ? asm.screw : !!hw || SCREW_NAME.test(it.name) || biggest < diag * 0.05;
    it.fixed = it.node.fixed;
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
      if (!hw && (dir.dot(away) < -1e-6 || (Math.abs(dir.dot(away)) <= 1e-6 && dir.y < 0))) dir.negate();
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

  // Orden entre hermanas: el elegido; si no, de abajo hacia arriba y al final los tornillos
  const sortKids = (node) => {
    node.children = [...node.kids.values()];
    node.children.forEach(sortKids);
    const own = node.pieces || [];
    node.all = own.concat(...node.children.map((c) => c.all));
    node.screw = own.length > 0 && own.every((p) => p.screw);
    node.onlyScrews = node.all.every((p) => p.screw);
    node.cap = node.all.every((p) => p.entry.kind === 'hardware' && p.entry.primParams.type === 'tapon'); // tapan al final
    node.minY = Math.min(...node.all.map((p) => p.box.min.y));
    node.volume = node.all.reduce((v, p) => v + p.size.x * p.size.y * p.size.z, 0);
    const num = (n) => (n.entry.asm && n.entry.asm.n != null ? n.entry.asm.n : Infinity);
    node.children.sort((a, b) => (num(a) === num(b) ? 0 : num(a) - num(b)) ||
      a.cap - b.cap || a.onlyScrews - b.onlyScrews || a.minY - b.minY || b.volume - a.volume || a.id - b.id);
  };
  sortKids(root);

  const steps = [];
  const walk = (node) => {
    if (node.pieces && node.pieces.length) steps.push(node);
    node.children.forEach(walk);
  };
  walk(root);

  let next = LEAD, end = LEAD;
  const moving = steps.filter((n) => !n.fixed);
  steps.forEach((n) => { n.number = 0; });
  moving.forEach((node, i) => {
    const t0 = next, t1 = next + secondsPerPiece * (node.screw ? 1.3 : 1);
    node.number = i + 1;
    node.pieces.forEach((p) => { p.t0 = t0; p.t1 = t1; });
    // tornillos seguidos entran casi juntos; las piezas, una tras otra
    const rapid = node.screw && moving[i + 1] && moving[i + 1].screw;
    next = rapid ? t0 + secondsPerPiece * 0.4 : t1;
    end = Math.max(end, t1);
  });
  return { root, pieces: items, steps, duration: end + HOLD };
}

// Cuanto esta corrida y girada una pieza en el segundo t
export function sampleStep(piece, t) {
  const q = new THREE.Quaternion();
  if (piece.fixed) return { offset: new THREE.Vector3(), q };
  const p = Math.min(1, Math.max(0, (t - piece.t0) / (piece.t1 - piece.t0)));
  const offset = piece.dir.clone().multiplyScalar(piece.dist * (1 - smooth(p)));
  if (piece.screw) q.setFromAxisAngle(piece.dir, TURNS * Math.PI * 2 * (1 - p));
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
#asmPanel { position: absolute; left: 62px; bottom: 14px; width: 300px; max-height: calc(100% - 90px); z-index: 41;
  display: none; flex-direction: column; gap: 8px; padding: 10px; box-sizing: border-box; color: #e4e4e4; font-size: 12px;
  background: rgba(30,32,38,0.96); border: 1px solid #454545; border-radius: 8px; }
#asmPanel.on { display: flex; }
#asmPanel button, #asmPanel select { background: #3a3d44; color: #eee; border: 1px solid #50535b; border-radius: 5px;
  min-height: 30px; padding: 3px 8px; font-size: 12px; cursor: pointer; }
#asmPanel button.on { background: #4772b3; border-color: #5e8ed6; }
#asmPanel .row { display: flex; gap: 6px; align-items: center; }
#asmPanel .row > .grow { flex: 1; }
#asmPanel input[type=range] { width: 100%; accent-color: #4772b3; }
#asmList { overflow-y: auto; min-height: 60px; display: flex; flex-direction: column; gap: 2px; }
#asmList .row { gap: 3px; flex: none; border-radius: 5px; }
#asmList .row.sel { background: rgba(255,159,26,0.28); box-shadow: inset 3px 0 0 #ff9f1a; }
#asmList .row.drag { opacity: 0.45; }
#asmList .row.before { box-shadow: 0 -2px 0 #5e9be6; }
#asmList .row.after { box-shadow: 0 2px 0 #5e9be6; }
#asmList .row.group span { font-weight: 600; }
#asmList .row span { flex: 1; min-width: 0; min-height: 30px; line-height: 30px; overflow: hidden; white-space: nowrap;
  text-overflow: ellipsis; cursor: pointer; user-select: none; -webkit-user-select: none; }
#asmList button { flex: none; width: 28px; padding: 3px 0; }
#asmList button.fold { width: 18px; background: none; border: 0; }
#asmList i { flex: none; width: 18px; }
#asmList button.grip { cursor: grab; touch-action: none; }
`;

export function createAssembly(app) {
  let open = false, playing = false, tapping = null, time = null, speed = 0.8, last = 0;
  let plan = null, saved = [], savedCamera = null, savedVisible = [], chosen = null, drag = null;
  const folded = new Set();

  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);

  // Marca de la fila elegida: se dibuja encima, sin tocar la pieza ni seleccionarla
  const marks = new THREE.Group();
  marks.visible = false;
  app.scene.add(marks);
  const fill = new THREE.MeshBasicMaterial({ color: 0xff9f1a, transparent: true, opacity: 0.45, depthTest: false, depthWrite: false });
  const edge = new THREE.LineBasicMaterial({ color: 0xffd27a, transparent: true, depthTest: false });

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
    renderMarks();
  }

  const findNode = (id, node = plan.root) => {
    if (node.id === id) return node;
    for (const child of node.children) {
      const found = findNode(id, child);
      if (found) return found;
    }
    return null;
  };

  function renderMarks() {
    marks.children.slice().forEach((m) => {
      if (m.userData.edges) m.userData.edges.dispose();
      marks.remove(m);
    });
    const node = open && chosen != null && plan ? findNode(chosen) : null;
    if (!node) return;
    node.all.forEach((piece) => {
      const geo = piece.entry.mesh.geometry;
      const mark = new THREE.Mesh(geo, fill);
      mark.userData.edges = new THREE.EdgesGeometry(geo, 30);
      mark.add(new THREE.LineSegments(mark.userData.edges, edge));
      mark.matrixAutoUpdate = false;
      mark.renderOrder = 20;
      mark.userData.source = piece.entry.mesh;
      marks.add(mark);
    });
  }

  function choose(id) {
    chosen = id;
    // abre los grupos que la esconden
    for (let n = id != null ? findNode(id) : null; n && n.parent; n = n.parent) folded.delete(n.parent.id);
    renderList();
    renderMarks();
    const row = list.querySelector('.row.sel');
    if (row) row.scrollIntoView({ block: 'nearest' });
  }

  function renderList() {
    const scroll = list.scrollTop;
    list.textContent = '';
    const addRow = (node, depth) => {
      const row = document.createElement('div');
      const group = node.children.length > 0;
      row.className = 'row' + (group ? ' group' : '') + (node.id === chosen ? ' sel' : '');
      row.dataset.id = node.id;
      row.style.paddingLeft = depth * 10 + 'px';
      const add = (text, title, on, fn, cls) => {
        const b = document.createElement('button');
        b.textContent = text;
        b.title = title;
        b.className = (cls || '') + (on ? ' on' : '');
        if (fn) b.addEventListener('click', fn);
        row.appendChild(b);
        return b;
      };
      if (group) {
        add(folded.has(node.id) ? '▸' : '▾', 'Abrir o cerrar el grupo', false, () => {
          if (!folded.delete(node.id)) folded.add(node.id);
          renderList();
        }, 'fold');
      } else row.appendChild(document.createElement('i'));
      const label = document.createElement('span');
      const own = node.pieces.length;
      const number = !own || node.fixed ? '' : tapping && !tapping.includes(node.id) ? '· ' : node.number + '. ';
      label.textContent = number + node.name + (own > 1 ? ` ×${own}` : '');
      label.title = label.textContent;
      row.appendChild(label);
      const inherited = !!node.parent.fixed;
      add('📌', inherited ? 'Fija porque su grupo está fijo' : 'Fija: no se mueve en el armado', node.fixed, () => {
        if (inherited) return app.showToast('Su grupo está fijo: quita el 📌 del grupo.', 'info');
        change(node, { fixed: !node.fixed });
      });
      if (own) {
        add('🔩', 'Es tornillo (entra girando)', node.screw, () => change(node, { screw: !node.screw }));
        const flip = !!(node.entry.asm && node.entry.asm.flip);
        add('⇄', 'Que entre desde el otro lado', flip, () => change(node, { flip: !flip }));
      }
      const grip = add('≡', 'Arrastrar para cambiar el orden', false, null, 'grip');
      grip.addEventListener('pointerdown', (e) => startDrag(e, node, row, true));
      label.addEventListener('pointerdown', (e) => startDrag(e, node, row, false));
      list.appendChild(row);
      if (!folded.has(node.id)) node.children.forEach((c) => addRow(c, depth + 1));
    };
    plan.root.children.forEach((c) => addRow(c, 0));
    list.scrollTop = scroll;
  }

  // Arrastrar una fila la cambia de lugar entre las de su mismo grupo
  function startDrag(e, node, row, fromGrip) {
    if (drag || e.button > 0) return;
    const el = e.currentTarget, y0 = e.clientY, id = e.pointerId;
    const canDrag = fromGrip || e.pointerType === 'mouse';
    const siblings = node.parent.children.filter((c) => c !== node);
    const rowOf = (n) => list.querySelector(`.row[data-id="${n.id}"]`);
    let moved = false, at = null;
    drag = node;
    el.setPointerCapture(id);
    const clear = () => list.querySelectorAll('.before,.after,.drag').forEach((r) => r.classList.remove('before', 'after', 'drag'));
    const move = (ev) => {
      if (ev.pointerId !== id) return;
      if (!canDrag || (!moved && Math.abs(ev.clientY - y0) < 6)) return;
      moved = true;
      const box = list.getBoundingClientRect();
      if (ev.clientY < box.top + 24) list.scrollTop -= 8;
      else if (ev.clientY > box.bottom - 24) list.scrollTop += 8;
      clear();
      row.classList.add('drag');
      // antes de la primera hermana cuyo medio queda bajo el puntero
      at = siblings.findIndex((s) => {
        const r = rowOf(s).getBoundingClientRect();
        return ev.clientY < r.top + r.height / 2;
      });
      if (at < 0) at = siblings.length;
      if (at < siblings.length) rowOf(siblings[at]).classList.add('before');
      else if (siblings.length) {
        // despues de la ultima: la linea va al final de todo su grupo
        let tail = siblings[siblings.length - 1];
        while (tail.children.length && !folded.has(tail.id)) tail = tail.children[tail.children.length - 1];
        rowOf(tail).classList.add('after');
      }
    };
    const done = (ev) => {
      if (ev.pointerId !== id) return;
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', done);
      el.removeEventListener('pointercancel', done);
      clear();
      drag = null;
      if (ev.type !== 'pointerup') return;
      if (!moved) {
        if (!fromGrip) choose(chosen === node.id ? null : node.id);
        return;
      }
      const order = siblings.slice();
      order.splice(at, 0, node);
      setOrder([order]);
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', done);
    el.addEventListener('pointercancel', done);
  }

  function change(node, values) {
    stop();
    node.entry.asm = { ...node.entry.asm, ...values };
    app.save();
    replan();
  }

  // groups: listas de hermanas en el orden nuevo
  function setOrder(groups) {
    stop();
    groups.forEach((order) => order.forEach((n, i) => { n.entry.asm = { ...n.entry.asm, n: i }; }));
    app.save();
    replan();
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
    chosen = null;
    renderMarks();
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
    chosen = null;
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
    chosen = null;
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
    const clear = (node) => node.children.forEach((c) => { if (c.entry.asm) delete c.entry.asm.n; clear(c); });
    clear(plan.root);
    app.save();
    replan();
  });

  panel.querySelector('[data-a=export]').addEventListener('click', () => {
    stop();
    endTap();
    replan();
    const motions = new Map(plan.pieces.filter((p) => !p.fixed).map((p) => [p.id, motionOf(p, plan.duration)]));
    app.exportGLB(motions);
  });

  // Tocando en orden: lo ya tocado va primero; cada grupo, donde esta su primera pieza tocada
  function tapOrder(node) {
    if (tapping.includes(node.id)) return;
    if (node.fixed) return app.showToast(`${node.name} está fija: no entra en el orden.`, 'info');
    tapping.push(node.id);
    app.showToast(`${tapping.length}. ${node.name}`, 'success');
    const groups = [];
    const rank = (n) => Math.min(
      tapping.includes(n.id) ? tapping.indexOf(n.id) : Infinity, ...n.children.map(rank));
    const visit = (n) => {
      if (!n.children.length) return;
      const ranks = new Map(n.children.map((c) => [c, rank(c)]));
      groups.push(n.children.slice().sort((a, b) => (ranks.get(a) === ranks.get(b) ? 0 : ranks.get(a) - ranks.get(b))));
      n.children.forEach(visit);
    };
    visit(plan.root);
    setOrder(groups);
    if (plan.steps.every((s) => s.fixed || tapping.includes(s.id))) { endTap(); renderList(); }
  }

  return {
    // toque en el visor con el panel abierto: true = ya esta atendido
    pick(id) {
      if (!open) return false;
      const piece = plan.pieces.find((p) => p.id === id);
      if (tapping) {
        if (piece) tapOrder(piece.node);
      } else choose(piece ? piece.node.id : null);
      return true;
    },
    // justo antes de dibujar
    apply() {
      if (!open) return;
      if (playing) {
        const now = performance.now();
        time = Math.min(plan.duration, time + Math.min(0.1, (now - last) / 1000));
        last = now;
        slider.value = (time / plan.duration) * 1000;
        if (time >= plan.duration) stop();
      }
      if (time != null) {
        // de padres a hijos, partiendo de donde esta cada una de verdad
        const moves = plan.pieces.filter((s) => !s.fixed && s.entry.mesh.parent).map((s) => {
          s.entry.mesh.updateWorldMatrix(true, false);
          let depth = 0;
          for (let o = s.entry.mesh; o.parent; o = o.parent) depth++;
          return { s, depth, world: s.entry.mesh.matrixWorld.clone() };
        }).sort((a, b) => a.depth - b.depth);
        // una pieza fija colgada de otra que se mueve tambien se queda en su sitio
        plan.pieces.filter((s) => s.fixed && s.entry.mesh.parent).forEach((s) => {
          s.entry.mesh.updateWorldMatrix(true, false);
          let depth = 0;
          for (let o = s.entry.mesh; o.parent; o = o.parent) depth++;
          moves.push({ s, depth, world: s.entry.mesh.matrixWorld.clone() });
        });
        moves.sort((a, b) => a.depth - b.depth);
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
      }
      marks.children.forEach((mark) => {
        mark.userData.source.updateWorldMatrix(true, false);
        mark.matrix.copy(mark.userData.source.matrixWorld);
        mark.matrixWorldNeedsUpdate = true;
      });
      marks.visible = true;
    },
    // justo despues de dibujar
    restore() {
      marks.visible = false;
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
