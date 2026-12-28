// Visor de archivos propio para Abrir e Importar (como el de ExploradorR):
// miniaturas, vista 3D que se gira con el dedo o el lapiz, y las animaciones
// del archivo. Recuerda la carpeta donde estan los modelos.

const PROJECT_RE = /\.3dpro$/i, MODEL_RE = /\.(glb|gltf|fbx)$/i, EXTRA_RE = /\.(bin|png|jpe?g|webp)$/i;
const MAX_THUMB = 60 * 1024 * 1024, MAX_VIEW = 250 * 1024 * 1024;

const CSS = `
.fv{position:fixed;inset:0;z-index:400;background:rgba(0,0,0,.7);display:flex;align-items:center;justify-content:center;font-size:13px;color:#e2e2e2}
.fv-box{width:min(1200px,96vw);height:min(760px,92vh);background:#232323;border:1px solid #444;border-radius:10px;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 18px 50px rgba(0,0,0,.6)}
.fv-bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:10px 12px;border-bottom:1px solid #3a3a3a}
.fv-bar b{font-size:14px;margin-right:4px}
.fv button{background:#333;border:1px solid #4a4a4a;color:#e2e2e2;border-radius:6px;padding:8px 12px;cursor:pointer;font:inherit}
.fv button:hover{background:#3d3d3d}
.fv button.on{background:#4a72b0;border-color:#5d8ad0}
.fv button.main{background:#2f5d3a;border-color:#3f7d4f;color:#bff5c8;font-weight:600}
.fv button:disabled{opacity:.4;cursor:default}
.fv input[type=search]{background:#1b1b1b;border:1px solid #444;color:#eee;border-radius:6px;padding:8px 10px;min-width:120px;flex:1}
.fv-body{flex:1;display:flex;min-height:0}
.fv-grid{flex:1;overflow:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(132px,1fr));grid-auto-rows:max-content;gap:10px;padding:12px;align-content:start}
.fv-card{background:#2b2b2b;border:2px solid transparent;border-radius:8px;padding:6px;cursor:pointer;user-select:none;position:relative;min-width:0}
.fv-card.sel{border-color:#6ea0ff;background:#2d3544}
.fv-card.sel::after{content:'✓';position:absolute;top:8px;right:8px;background:#4a72b0;border-radius:50%;width:22px;height:22px;text-align:center;line-height:22px}
.fv-pic{aspect-ratio:1;background:radial-gradient(#3b4252,#1d2027);border-radius:6px;display:flex;align-items:center;justify-content:center;font-size:40px;overflow:hidden}
.fv-pic img{width:100%;height:100%;object-fit:contain}
.fv-name{margin-top:5px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.fv-sub{color:#888;font-size:11px}
.fv-side{width:38%;max-width:460px;border-left:1px solid #3a3a3a;display:flex;flex-direction:column;min-height:0}
.fv-view{flex:1;position:relative;min-height:180px;background:radial-gradient(#3b4252,#16181d);touch-action:none}
.fv-view canvas{position:absolute;inset:0;width:100%;height:100%;cursor:grab}
.fv-note{position:absolute;left:10px;right:10px;bottom:8px;color:#aab;font-size:11.5px;pointer-events:none;text-align:center}
.fv-anim{display:flex;gap:6px;padding:8px 10px 0;align-items:center}
.fv-anim select{flex:1;background:#1b1b1b;border:1px solid #444;color:#eee;border-radius:6px;padding:7px;min-width:0}
.fv-info{padding:8px 10px;color:#bbb;overflow-wrap:anywhere}
.fv-foot{display:flex;gap:8px;justify-content:flex-end;padding:10px 12px;border-top:1px solid #3a3a3a;align-items:center}
.fv-foot span{margin-right:auto;color:#999}
.fv-empty{grid-column:1/-1;text-align:center;color:#aaa;padding:30px 12px;line-height:1.6}
.fv-empty button{margin:6px 4px}
.fv.drag .fv-box{outline:3px dashed #6ea0ff;outline-offset:-6px}
@media (max-width:760px){.fv-body{flex-direction:column-reverse}.fv-side{width:100%;max-width:none;height:45%;border-left:0;border-bottom:1px solid #3a3a3a}.fv-box{height:96vh}}
`;

// --- lo que se recuerda entre sesiones: la carpeta y las miniaturas -------
function db(store, mode, run) {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('editor3d-visor', 1);
    req.onupgradeneeded = () => { req.result.createObjectStore('dir'); req.result.createObjectStore('thumb'); };
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const tx = req.result.transaction(store, mode), op = run(tx.objectStore(store));
      tx.oncomplete = () => { req.result.close(); resolve(op.result); };
      tx.onerror = tx.onabort = () => { req.result.close(); reject(tx.error); };
    };
  }).catch(err => { console.warn('Visor:', err); return undefined; });
}

const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter(Boolean)); return e; };
const sizeText = b => b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';
const dateText = t => new Date(t).toLocaleString('es', { dateStyle: 'short', timeStyle: 'short' });

export function createFileViewer(app) {
  const { THREE } = app;
  let ui = null, mode = 'import', trail = [], items = [], loose = null, filter = 'all', sort = 'date', query = '';
  let selected = [], run = 0, watcher = null, thumbChain = Promise.resolve();
  let thumbGl = null, viewGl = null, shown = null, frameId = 0;

  // ---- dibujo 3D ----------------------------------------------------------
  function makeGl(preserve) {
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: preserve });
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.1;
    const pm = new THREE.PMREMGenerator(r), env = app.studioEnv(pm);
    pm.dispose();
    return { r, env };
  }
  const dropGl = g => { if (g) { g.env.dispose(); g.r.dispose(); g.r.forceContextLoss(); } };

  function stage(object, gl) {
    const scene = new THREE.Scene();
    scene.environment = gl.env.texture;
    scene.add(new THREE.HemisphereLight(0xffffff, 0x55555f, 0.9), object);
    const sun = new THREE.DirectionalLight(0xffffff, 1.6);
    sun.position.set(2, 3, 4);
    scene.add(sun);
    object.updateMatrixWorld(true);
    const box = new THREE.Box3(), part = new THREE.Box3();
    object.traverse(o => {
      if (!(o.isMesh || o.isLine) || !o.visible || !o.geometry) return;
      for (let p = o.parent; p; p = p.parent) if (!p.visible) return;
      if (o.isSkinnedMesh) { o.computeBoundingBox(); part.copy(o.boundingBox); }
      else { o.geometry.computeBoundingBox(); part.copy(o.geometry.boundingBox); }
      box.union(part.applyMatrix4(o.matrixWorld));
    });
    if (box.isEmpty()) box.set(new THREE.Vector3(-1, -1, -1), new THREE.Vector3(1, 1, 1));
    const center = box.getCenter(new THREE.Vector3()), radius = Math.max(1e-6, box.getSize(new THREE.Vector3()).length() / 2);
    return { scene, cam: new THREE.PerspectiveCamera(35, 1, 1, 10), center, radius, yaw: 0.65, pitch: 0.3, zoom: 1 };
  }
  function place(s, aspect) {
    const d = s.radius / Math.sin(s.cam.fov * Math.PI / 360) * 1.02 / s.zoom / Math.min(1, aspect);
    s.cam.position.set(Math.sin(s.yaw) * Math.cos(s.pitch), Math.sin(s.pitch), Math.cos(s.yaw) * Math.cos(s.pitch)).multiplyScalar(d).add(s.center);
    s.cam.aspect = aspect; s.cam.near = d / 1000; s.cam.far = d * 100;
    s.cam.lookAt(s.center); s.cam.updateProjectionMatrix();
  }

  // ---- leer un archivo ----------------------------------------------------
  // Las imagenes y .bin que estan al lado de un modelo (para GLTF y FBX).
  async function extrasOf(item) {
    if (/\.glb$/i.test(item.name)) return [];
    const found = item.near.filter(n => EXTRA_RE.test(n.name)).slice(0, 300);
    return Promise.all(found.map(n => n.file()));
  }
  async function load(item) {
    const file = await item.file();
    if (PROJECT_RE.test(item.name)) return app.buildProject(JSON.parse(await file.text()));
    const { root } = await app.loadModel([file, ...await extrasOf(item)]);
    return {
      object: root,
      dispose: () => root.traverse(o => {
        if (o.geometry) o.geometry.dispose();
        [].concat(o.material || []).forEach(m => { Object.values(m).forEach(v => v && v.isTexture && v.dispose()); m.dispose(); });
      })
    };
  }

  // ---- miniaturas, de a una -----------------------------------------------
  function thumbnail(item, pic, mine) {
    thumbChain = thumbChain.then(async () => {
      if (mine !== run || !ui || !pic.isConnected) return;
      const file = await item.file();
      const key = `${item.path}|${file.size}|${file.lastModified}`;
      let url = await db('thumb', 'readonly', s => s.get(key));
      if (!url && file.size <= MAX_THUMB) {
        const got = await load(item);
        try {
          if (!ui) return;
          thumbGl = thumbGl || makeGl(true);
          const s = stage(got.object, thumbGl);
          thumbGl.r.setSize(240, 240, false);
          place(s, 1);
          thumbGl.r.render(s.scene, s.cam);
          url = thumbGl.r.domElement.toDataURL('image/png');
          await db('thumb', 'readwrite', st => st.put(url, key));
        } finally { got.dispose(); }
      }
      if (url && pic.isConnected) pic.replaceChildren(el('img', { src: url, alt: '' }));
    }).catch(err => console.warn('Miniatura', item.name, err));
  }

  // ---- vista grande -------------------------------------------------------
  function closeShown() {
    cancelAnimationFrame(frameId);
    if (shown) { shown.got.dispose(); shown = null; }
  }
  let showSeq = 0;
  async function preview(item) {
    const mine = ++showSeq;
    closeShown();
    const { view, note, anim, info } = ui;
    view.querySelector('canvas')?.remove();
    anim.replaceChildren(); anim.hidden = true;
    info.textContent = '';
    if (!item) { note.textContent = 'Toca un archivo para verlo'; return; }
    note.textContent = 'Cargando…';
    let got, file;
    try {
      file = await item.file();
      info.textContent = `${item.name} · ${sizeText(file.size)} · ${dateText(file.lastModified)}`;
      if (file.size > MAX_VIEW) { note.textContent = 'Es muy pesado para la vista previa.'; return; }
      got = await load(item);
    } catch (err) {
      console.warn('Vista previa', err);
      if (mine === showSeq) note.textContent = 'No se pudo mostrar este archivo.';
      return;
    }
    if (mine !== showSeq || !ui) { got.dispose(); return; }
    viewGl = viewGl || makeGl(false);
    const s = stage(got.object, viewGl), canvas = viewGl.r.domElement;
    shown = { got, s };
    view.prepend(canvas);
    note.textContent = 'Arrastra para girar · rueda o dos dedos para acercar';

    const clips = (got.object.animations || []).filter(c => c.duration > 0 && c.tracks.length);
    let mixer = null, playing = true;
    if (clips.length) {
      mixer = new THREE.AnimationMixer(got.object);
      const play = i => { mixer.stopAllAction(); mixer.clipAction(clips[i]).play(); };
      play(0);
      const pick = el('select', { onchange: () => play(Number(pick.value)) });
      clips.forEach((c, i) => pick.add(new Option(c.name || `Animación ${i + 1}`, i)));
      const btn = el('button', { textContent: '❚❚ Pausar', onclick: () => { playing = !playing; btn.textContent = playing ? '❚❚ Pausar' : '▶ Ver'; } });
      anim.append(pick, btn); anim.hidden = false;
    }

    const fingers = new Map();
    let pinch = 0;
    canvas.onpointerdown = e => { fingers.set(e.pointerId, [e.clientX, e.clientY]); canvas.setPointerCapture(e.pointerId); pinch = 0; };
    canvas.onpointerup = canvas.onpointercancel = e => { fingers.delete(e.pointerId); pinch = 0; };
    canvas.onpointermove = e => {
      const last = fingers.get(e.pointerId);
      if (!last) return;
      fingers.set(e.pointerId, [e.clientX, e.clientY]);
      if (fingers.size > 1) {
        const [a, b] = [...fingers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (pinch) s.zoom = Math.max(0.3, Math.min(8, s.zoom * d / pinch));
        pinch = d;
        return;
      }
      s.yaw -= (e.clientX - last[0]) * 0.01;
      s.pitch = Math.max(-1.45, Math.min(1.45, s.pitch + (e.clientY - last[1]) * 0.01));
    };
    canvas.onwheel = e => { e.preventDefault(); s.zoom = Math.max(0.3, Math.min(8, s.zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1))); };

    let before = performance.now();
    const loop = now => {
      if (!ui || !shown || shown.s !== s) return;
      const w = Math.max(2, view.clientWidth), h = Math.max(2, view.clientHeight);
      if (canvas.width !== Math.round(w * devicePixelRatio) || canvas.height !== Math.round(h * devicePixelRatio)) {
        viewGl.r.setPixelRatio(devicePixelRatio); viewGl.r.setSize(w, h, false);
      }
      if (mixer && playing) mixer.update(Math.min(0.1, Math.max(0, now - before) / 1000));
      before = now;
      place(s, w / h);
      viewGl.r.render(s.scene, s.cam);
      frameId = requestAnimationFrame(loop);
    };
    frameId = requestAnimationFrame(loop);
  }

  // ---- la lista -------------------------------------------------------------
  function fileItem(name, get, path, near) {
    let cached = null;
    return { name, path, near, type: PROJECT_RE.test(name) ? 'project' : MODEL_RE.test(name) ? 'model' : 'extra', file: () => (cached = cached || get()) };
  }
  async function readFolder() {
    const dir = trail[trail.length - 1], path = trail.map(d => d.name).join('/');
    const all = [], folders = [];
    for await (const h of dir.values()) {
      if (h.kind === 'directory') { if (!/^[.$]/.test(h.name)) folders.push({ name: h.name, type: 'dir', handle: h }); continue; }
      if (PROJECT_RE.test(h.name) || MODEL_RE.test(h.name) || EXTRA_RE.test(h.name)) all.push(fileItem(h.name, () => h.getFile(), path + '/' + h.name, all));
    }
    const files = all.filter(i => i.type !== 'extra');
    await Promise.all(files.map(async i => { try { i.time = (await i.file()).lastModified; } catch { i.time = 0; } }));
    return [...folders, ...files];
  }
  function fromFiles(list) {
    const all = [];
    Array.from(list).forEach(f => all.push(fileItem(f.name, async () => f, 'sueltos/' + f.name, all)));
    all.forEach(i => { i.time = 0; });
    return all.filter(i => i.type !== 'extra');
  }

  async function refresh() {
    const mine = ++run;
    selected = [];
    preview(null);
    footer();
    message('Leyendo…');
    try {
      if (loose) items = loose;
      else if (trail.length) items = await readFolder();
      else items = [];
    } catch (err) {
      console.warn('Visor:', err);
      items = [];
      if (mine === run) { message('No se pudo leer la carpeta.', folderButtons()); return; }
    }
    if (mine === run) render();
  }

  function message(text, extra = []) {
    ui.grid.replaceChildren(el('div', { className: 'fv-empty' }, el('div', { textContent: text }), ...extra));
  }
  function folderButtons() {
    const out = [];
    if (window.showDirectoryPicker) out.push(el('button', { className: 'main', textContent: '📁 Elegir carpeta', onclick: chooseFolder }));
    out.push(el('button', { textContent: '📄 Elegir archivos', onclick: () => ui.input.click() }));
    return out;
  }

  function render() {
    const mine = ++run;
    watcher?.disconnect();
    ui.path.textContent = loose ? 'Archivos elegidos' : trail.map(d => d.name).join(' › ');
    ui.up.disabled = loose ? false : trail.length < 2;
    let list = items.filter(i => (i.type === 'dir' ? !query : filter === 'all' || i.type === filter) && i.name.toLowerCase().includes(query));
    const byName = (a, b) => a.name.localeCompare(b.name, 'es', { numeric: true });
    list = [...list.filter(i => i.type === 'dir').sort(byName), ...list.filter(i => i.type !== 'dir').sort(sort === 'name' ? byName : (a, b) => b.time - a.time || byName(a, b))];
    if (!list.length) {
      if (loose || trail.length) return message(query ? 'Nada con ese nombre.' : 'Aquí no hay proyectos .3dpro ni modelos GLB o FBX.', folderButtons());
      return message(window.showDirectoryPicker
        ? 'Elige la carpeta donde guardas tus modelos y 3DPro la recuerda. Chrome no deja elegir Descargas, Documentos ni el Escritorio completos: arrastra esa carpeta a esta ventana, o usa una carpeta dentro de ellas.'
        : 'Este navegador no deja recordar una carpeta: elige los archivos y los ves aquí.', folderButtons());
    }
    watcher = new IntersectionObserver(found => found.forEach(f => {
      if (!f.isIntersecting) return;
      watcher.unobserve(f.target);
      thumbnail(f.target.item, f.target.firstChild, mine);
    }), { root: ui.grid, rootMargin: '150px' });
    ui.grid.replaceChildren(...list.map(item => {
      const pic = el('div', { className: 'fv-pic', textContent: item.type === 'dir' ? '📁' : item.type === 'project' ? '🧩' : '📦' });
      const sub = item.type === 'dir' ? 'Carpeta' : (item.type === 'project' ? 'Proyecto' : item.name.split('.').pop().toUpperCase()) + (item.time ? ' · ' + dateText(item.time) : '');
      const card = el('div', { className: 'fv-card' + (selected.includes(item) ? ' sel' : ''), title: item.name, tabIndex: 0 },
        pic, el('div', { className: 'fv-name', textContent: item.name }), el('div', { className: 'fv-sub', textContent: sub }));
      card.item = item;
      card.onclick = () => pickItem(item, card);
      card.ondblclick = () => { if (item.type !== 'dir') { selected = [item]; accept(); } };
      card.onkeydown = e => { if (e.key === 'Enter') { if (selected.includes(item)) accept(); else pickItem(item, card); } };
      if (item.type !== 'dir') watcher.observe(card);
      return card;
    }));
  }

  // Al importar se pueden marcar varios; al abrir, uno solo.
  function pickItem(item, card) {
    if (item.type === 'dir') { trail.push(item.handle); refresh(); return; }
    if (mode === 'open') selected = [item];
    else selected = selected.includes(item) ? selected.filter(i => i !== item) : [...selected, item];
    ui.grid.querySelectorAll('.fv-card').forEach(c => c.classList.toggle('sel', selected.includes(c.item)));
    const last = selected.includes(item) ? item : selected[selected.length - 1];
    preview(last || null);
    footer();
  }

  function footer() {
    const n = selected.length, opens = mode === 'open' && n === 1 && selected[0].type === 'project';
    ui.accept.textContent = opens ? '📂 Abrir' : n > 1 ? `📦 Importar aquí (${n})` : mode === 'open' && !n ? '📂 Abrir' : '📦 Importar aquí';
    ui.accept.disabled = !n;
    ui.also.hidden = !opens;
    ui.count.textContent = mode === 'open' ? 'Abrir reemplaza la escena; Importar la suma.' : n ? `${n} elegido${n > 1 ? 's' : ''}` : 'Puedes marcar varios';
  }

  async function accept(asImport) {
    const chosen = selected.slice();
    if (!chosen.length) return;
    try {
      if (mode === 'open' && !asImport && chosen.length === 1 && chosen[0].type === 'project') {
        const file = await chosen[0].file();
        close();
        app.openProject(file);
        return;
      }
      const files = [];
      for (const item of chosen) {
        files.push(await item.file());
        if (item.type === 'model') files.push(...(await extrasOf(item)).filter(f => !files.some(g => g.name === f.name)));
      }
      close();
      app.importFiles(files);
    } catch (err) {
      console.warn('Visor:', err);
      app.toast('No se pudo leer el archivo: ¿se movió o se borró?', 'error');
    }
  }

  // ---- carpeta --------------------------------------------------------------
  async function useFolder(handle) {
    loose = null;
    trail = [handle];
    await db('dir', 'readwrite', s => s.put(handle, 'last'));
    if (ui) refresh();
  }
  async function chooseFolder() {
    try { await useFolder(await window.showDirectoryPicker({ id: '3dpro-modelos' })); }
    catch (err) { if (err.name !== 'AbortError') { console.warn(err); app.toast('No se pudo usar esa carpeta.', 'error'); } }
  }
  async function restoreFolder() {
    if (trail.length || loose) return refresh();
    const handle = window.showDirectoryPicker ? await db('dir', 'readonly', s => s.get('last')) : null;
    if (!ui) return;
    if (!handle) return refresh();
    if (await handle.queryPermission({ mode: 'read' }) === 'granted') { trail = [handle]; return refresh(); }
    preview(null);
    footer();
    message(`El navegador pide permiso otra vez para ver "${handle.name}".`, [el('button', {
      className: 'main', textContent: `📁 Ver "${handle.name}"`, onclick: async () => {
        if (await handle.requestPermission({ mode: 'read' }) === 'granted') { trail = [handle]; refresh(); }
      }
    }), ...folderButtons()]);
  }

  // ---- la ventana -----------------------------------------------------------
  function onKey(e) { // los atajos de la app no deben actuar detras del visor
    e.stopImmediatePropagation();
    if (e.key === 'Escape') { e.preventDefault(); close(); }
  }

  function close() {
    if (!ui) return;
    run++; showSeq++;
    watcher?.disconnect();
    closeShown();
    window.removeEventListener('keydown', onKey, true);
    ui.root.remove();
    ui = null;
    dropGl(thumbGl); dropGl(viewGl);
    thumbGl = viewGl = null;
    selected = [];
  }

  function open(as) {
    close();
    mode = as;
    query = '';
    if (!document.getElementById('fvCss')) document.head.append(el('style', { id: 'fvCss', textContent: CSS }));
    const button = (textContent, onclick, extra = {}) => el('button', { textContent, onclick, ...extra });
    const chips = [['all', 'Todo'], ['project', 'Proyectos'], ['model', 'Modelos']].map(([key, label]) => {
      const b = button(label, () => { filter = key; chips.forEach(c => c.classList.toggle('on', c === b)); render(); }, { className: filter === key ? 'on' : '' });
      return b;
    });
    const order = button(sort === 'date' ? 'Recientes' : 'A-Z', () => { sort = sort === 'date' ? 'name' : 'date'; order.textContent = sort === 'date' ? 'Recientes' : 'A-Z'; render(); });
    const up = button('⬆', () => { if (loose) { loose = null; restoreFolder(); } else if (trail.length > 1) { trail.pop(); refresh(); } }, { title: 'Volver' });
    const path = el('span', { className: 'fv-sub' });
    const input = el('input', { type: 'file', multiple: true, accept: '.3dpro,.glb,.gltf,.fbx,.bin,.png,.jpg,.jpeg,.webp', hidden: true });
    input.onchange = () => { if (input.files.length) { loose = fromFiles(input.files); input.value = ''; refresh(); } };
    const grid = el('div', { className: 'fv-grid' });
    const note = el('div', { className: 'fv-note' }), view = el('div', { className: 'fv-view' }, note);
    const anim = el('div', { className: 'fv-anim', hidden: true }), info = el('div', { className: 'fv-info' });
    const count = el('span'), accepting = button('', () => accept(), { className: 'main' }), also = button('📦 Importar aquí', () => accept(true));
    const box = el('div', { className: 'fv-box' },
      el('div', { className: 'fv-bar' },
        el('b', { textContent: as === 'open' ? 'Abrir' : 'Importar' }), up, path,
        el('input', { type: 'search', placeholder: 'Buscar…', oninput: e => { query = e.target.value.trim().toLowerCase(); render(); } }),
        ...chips, order,
        window.showDirectoryPicker && button('📁 Carpeta', chooseFolder),
        button('📄 Archivos', () => input.click()),
        button('✕', close, { title: 'Cerrar' })),
      el('div', { className: 'fv-body' }, grid, el('div', { className: 'fv-side' }, view, anim, info)),
      el('div', { className: 'fv-foot' }, count, button('Cancelar', close), also, accepting), input);
    const root = el('div', { className: 'fv', role: 'dialog' }, box);
    // Arrastrar una carpeta aqui tambien la recuerda (sirve para Descargas).
    root.ondragover = e => { e.preventDefault(); e.stopPropagation(); root.classList.add('drag'); };
    root.ondragleave = e => { if (!root.contains(e.relatedTarget)) root.classList.remove('drag'); };
    root.ondrop = async e => {
      e.preventDefault(); e.stopPropagation(); root.classList.remove('drag');
      const files = Array.from(e.dataTransfer.files);
      const handle = await e.dataTransfer.items[0]?.getAsFileSystemHandle?.().catch(() => null);
      if (handle && handle.kind === 'directory') useFolder(handle);
      else if (files.length) { loose = fromFiles(files); refresh(); }
    };
    ui = { root, grid, view, note, anim, info, count, accept: accepting, also, up, path, input };
    document.body.append(root);
    window.addEventListener('keydown', onKey, true);
    footer();
    restoreFolder();
  }

  return { open, close };
}
