// Abrir e Importar con el explorador de Andres: el mismo aspecto y manejo que el
// selector de ExploradorR (carpetas, atras/adelante, direccion, accesos, vista
// previa). Un navegador solo ve las carpetas que se le dan: esas son los accesos.

const PROJECT_RE = /\.3dpro$/i, MODEL_RE = /\.(glb|gltf|fbx|obj)$/i, EXTRA_RE = /\.(bin|png|jpe?g|webp)$/i;
const MAX_THUMB = 60 * 1024 * 1024, MAX_VIEW = 250 * 1024 * 1024;

const CSS = `
.file-picker .fp-body{grid-template-columns:190px minmax(0,1fr) 340px}
.file-picker .fp-preview-media{position:relative;height:280px;max-height:none;flex-shrink:0;touch-action:none;background:radial-gradient(#3b4252,#16181d)}
.file-picker .fp-preview-media canvas{position:absolute;inset:0;width:100%;height:100%;cursor:grab}
.file-picker .fp-anim{display:flex;gap:6px;flex-shrink:0}
.file-picker .fp-anim select{flex:1}
.file-picker .fp-kind .fp-emoji{font-size:22px}
.file-picker .fp-grid .fp-kind .fp-emoji{font-size:42px}
.file-picker .fp-grid .fp-kind img{object-fit:contain}
.file-picker .fp-list:not(.fp-grid) .fp-entry{grid-template-columns:32px minmax(0,1fr) 190px}
.file-picker .fp-msg{grid-column:1/-1;text-align:center;padding:30px 14px;line-height:1.7;color:#aab}
.file-picker .fp-msg button{margin:8px 4px 0}
.file-picker.drag{outline:3px dashed #e8905a;outline-offset:-8px}
.file-picker footer [data-location]{max-width:260px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#8e94a5;font-size:11px}
@media (max-width:900px){
  .file-picker{height:calc(100vh - 20px);max-height:none}
  .file-picker .fp-body{grid-template-columns:140px minmax(0,1fr);grid-template-rows:minmax(0,1fr) 250px}
  .file-picker .fp-preview{display:flex;grid-column:1/-1;border-left:0;border-top:1px solid rgba(255,255,255,.08)}
  .file-picker .fp-preview-media{height:170px;min-height:170px}
  .file-picker .fp-preview-header{display:none}
  .file-picker footer{flex-wrap:wrap}
}
`;

// --- lo que se recuerda: las carpetas y las miniaturas --------------------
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
  }).catch(err => { console.warn('Explorador:', err); return undefined; });
}

const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter(Boolean)); return e; };
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sizeText = b => b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';
const dateText = t => new Date(t).toLocaleString('es', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const extOf = n => n.split('.').pop().toLowerCase();

const FOLDER_SVG = '<svg class="folder-svg" viewBox="0 0 24 24"><path d="M2.5 6.5a2 2 0 0 1 2-2h4.3l2 2h8.7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-15a2 2 0 0 1-2-2z" fill="#c9852f"/><path d="M2.5 9a1.5 1.5 0 0 1 1.5-1.5h16a1.5 1.5 0 0 1 1.5 1.5v8.5a2 2 0 0 1-2 2h-15a2 2 0 0 1-2-2z" fill="#f2b04a"/></svg>';
const ICONS = {
  desktop: '<rect x="3" y="4.5" width="18" height="12" rx="2"/><path d="M9 20h6M12 16.5V20"/>',
  documents: '<path d="M7 3.5h7l4 4V20a.5.5 0 0 1-.5.5h-10A.5.5 0 0 1 7 20z"/><path d="M14 3.5V8h4M9.5 12.5h5M9.5 16h5"/>',
  downloads: '<path d="M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19.5h14"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  today: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  files: '<path d="M7 3.5h7l4 4V20a.5.5 0 0 1-.5.5h-10A.5.5 0 0 1 7 20z"/><path d="M14 3.5V8h4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>'
};
const navIcon = k => `<svg class="fp-nav-icon" viewBox="0 0 24 24">${ICONS[k] || ICONS.folder}</svg>`;
const iconFor = name => /desc|download/i.test(name) ? 'downloads' : /doc/i.test(name) ? 'documents' : /escritorio|desktop/i.test(name) ? 'desktop' : 'folder';
const CHIPS = [['all', 'Todos'], ['project', '🧩 Proyectos'], ['model', '🧊 3D']];
const TYPES = [['all', '3DPro, GLB y FBX'], ['project', 'Proyectos (.3dpro)'], ['model', 'Modelos (GLB, GLTF, FBX)']];

export function createFileViewer(app) {
  const { THREE } = app;
  const canPick = !!window.showDirectoryPicker;
  let ui = null, mode = 'import', roots = null, where = null, loose = null;
  let trail = [], at = -1, entries = [], selected = [], anchor = null, view = 'grid', chip = 'all';
  let run = 0, watcher = null, thumbChain = Promise.resolve();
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
      if (url && pic.isConnected) pic.replaceChildren(el('img', { src: url, alt: '' }), pic.querySelector('.fp-badge') || '');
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
    const { view, note, anim, meta, pvName, choose } = ui;
    view.querySelector('canvas')?.remove();
    anim.replaceChildren(); anim.hidden = true;
    meta.hidden = choose.hidden = true;
    pvName.textContent = item ? item.name : '';
    if (!item || item.type === 'dir') { note.textContent = 'Toca un archivo para verlo'; return; }
    note.textContent = 'Cargando…';
    choose.hidden = false;
    let got, file;
    try {
      file = await item.file();
      meta.hidden = false;
      meta.replaceChildren(...[['Tipo', item.type === 'project' ? 'Proyecto 3DPro' : 'Modelo ' + extOf(item.name).toUpperCase()], ['Tamaño', sizeText(file.size)], ['Modificado', dateText(file.lastModified)]]
        .map(([k, v]) => el('div', { className: 'fp-preview-row' }, el('span', { textContent: k }), el('span', { textContent: v }))));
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
    note.textContent = '';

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
      btn.type = 'button';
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

  // ---- donde estamos ------------------------------------------------------
  function fileItem(name, get, path, near) {
    let cached = null;
    return { name, path, near, type: PROJECT_RE.test(name) ? 'project' : MODEL_RE.test(name) ? 'model' : 'extra', file: () => (cached = cached || get()) };
  }
  const wanted = n => PROJECT_RE.test(n) || MODEL_RE.test(n) || EXTRA_RE.test(n);
  const nameOfPlace = p => !p ? '' : p.kind === 'today' ? 'Hoy' : p.kind === 'files' ? 'Archivos elegidos' : p.chain.map(d => d.name).join('\\');

  async function saveRoots() { await db('dir', 'readwrite', s => s.put(roots, 'roots')); }
  async function loadRoots() {
    if (roots) return;
    roots = (await db('dir', 'readonly', s => s.get('roots'))) || [];
    const old = await db('dir', 'readonly', s => s.get('last')); // la carpeta de la version anterior
    if (!roots.length && old) { roots = [old]; await saveRoots(); }
  }
  async function addRoot(handle) {
    await loadRoots();
    let same = null;
    for (const r of roots) if (await r.isSameEntry(handle)) same = r;
    if (!same) { roots.push(handle); await saveRoots(); }
    if (ui) { drawNav(); go({ kind: 'dir', chain: [same || handle] }); }
  }
  async function chooseFolder() {
    try { await addRoot(await window.showDirectoryPicker({ id: '3dpro-modelos' })); }
    catch (err) { if (err.name !== 'AbortError') { console.warn(err); say('No se pudo usar esa carpeta.'); } }
  }
  async function forgetRoot(handle) {
    roots = roots.filter(r => r !== handle);
    await saveRoots();
    trail = []; at = -1;
    drawNav();
    go(roots[0] ? { kind: 'dir', chain: [roots[0]] } : null);
  }

  async function readDir(chain) {
    const dir = chain[chain.length - 1], path = nameOfPlace({ kind: 'dir', chain });
    const all = [], folders = [];
    for await (const h of dir.values()) {
      if (h.kind === 'directory') { if (!/^[.$]/.test(h.name)) folders.push({ name: h.name, type: 'dir', handle: h, path: path + '\\' + h.name }); continue; }
      if (wanted(h.name)) all.push(fileItem(h.name, () => h.getFile(), path + '\\' + h.name, all));
    }
    return [...folders, ...all.filter(i => i.type !== 'extra')];
  }
  // Lo que cambio hoy en tus accesos (y hasta dos carpetas adentro).
  async function readToday() {
    const since = new Date().setHours(0, 0, 0, 0), found = [];
    let seen = 0;
    const walk = async (chain, depth) => {
      const all = await readDir(chain).catch(() => []);
      for (const item of all) {
        if (++seen > 2500) return;
        if (item.type === 'dir') { if (depth < 2 && !/^(node_modules|target|_to_delete)$/i.test(item.name)) await walk([...chain, item.handle], depth + 1); continue; }
        const f = await item.file().catch(() => null);
        if (f && f.lastModified >= since) { item.time = f.lastModified; found.push(item); }
      }
    };
    for (const r of roots) if (await r.queryPermission({ mode: 'read' }) === 'granted') await walk([r], 0);
    return found.sort((a, b) => b.time - a.time);
  }

  // historyAt: se llega con Atras o Adelante y no se agrega al historial.
  async function go(place, historyAt = null) {
    const mine = ++run;
    where = place;
    selected = []; anchor = null; entries = [];
    if (historyAt != null) at = historyAt;
    else if (place) { trail = trail.slice(0, at + 1); trail.push(place); at = trail.length - 1; }
    ui.address.value = nameOfPlace(place);
    ui.search.value = '';
    ui.name.value = '';
    say('');
    drawNav();
    preview(null);
    tools();
    if (!place) return draw();
    ui.list.replaceChildren(el('p', { className: 'fp-msg', textContent: 'Cargando…' }));
    try {
      if (place.kind === 'files') entries = loose || [];
      else if (place.kind === 'today') entries = await readToday();
      else {
        const root = place.chain[0];
        if (await root.queryPermission({ mode: 'read' }) !== 'granted') {
          if (mine !== run) return;
          return message(`El navegador pide permiso otra vez para ver "${root.name}".`, [el('button', {
            type: 'button', className: 'primary', textContent: `Permitir "${root.name}"`,
            onclick: async () => { if (await root.requestPermission({ mode: 'read' }) === 'granted') go(place, at); }
          })]);
        }
        entries = await readDir(place.chain);
        entries.sort((a, b) => (b.type === 'dir') - (a.type === 'dir') || a.name.localeCompare(b.name, 'es', { numeric: true }));
        localStorage.setItem('fv:where', JSON.stringify(place.chain.map(d => d.name)));
      }
    } catch (err) {
      console.warn('Explorador:', err);
      if (mine === run) message('No se pudo abrir esta carpeta.');
      return;
    }
    if (mine === run) draw();
  }
  // Ir a lo que se escribe en la direccion, siempre dentro de un acceso.
  async function goPath(text) {
    const parts = text.split(/[\\/›]/).map(s => s.trim()).filter(Boolean);
    let start = parts.length - 1;
    while (start >= 0 && !roots.some(r => r.name.toLowerCase() === parts[start].toLowerCase())) start--;
    if (start < 0) return say('Solo se puede ir a carpetas dentro de tus accesos. Agrega la que falta a la izquierda.');
    const chain = [roots.find(r => r.name.toLowerCase() === parts[start].toLowerCase())];
    try {
      for (const name of parts.slice(start + 1)) chain.push(await chain[chain.length - 1].getDirectoryHandle(name));
    } catch { return say('No existe esa carpeta.'); }
    go({ kind: 'dir', chain });
  }
  const goUp = () => { if (where?.kind === 'dir' && where.chain.length > 1) go({ kind: 'dir', chain: where.chain.slice(0, -1) }); };

  // ---- dibujo de la ventana -----------------------------------------------
  function say(text) { if (ui) ui.error.textContent = text; }
  function message(text, buttons = []) {
    ui.list.classList.remove('fp-grid');
    ui.list.replaceChildren(el('div', { className: 'fp-msg' }, el('div', { textContent: text }), ...buttons));
  }
  function tools() {
    ui.back.disabled = at <= 0;
    ui.forward.disabled = at >= trail.length - 1;
    ui.up.disabled = !(where?.kind === 'dir' && where.chain.length > 1);
    ui.newFolder.disabled = where?.kind !== 'dir';
  }

  function drawNav() {
    const nav = ui.nav;
    nav.replaceChildren();
    const title = t => nav.append(el('b', { textContent: t }));
    const item = (icon, label, onclick, current, extra = {}) => {
      const b = el('button', { type: 'button', onclick, className: current ? 'fp-current' : '', title: label, ...extra });
      b.innerHTML = navIcon(icon) + `<span>${esc(label)}</span>`;
      nav.append(b);
      return b;
    };
    title('Accesos');
    (roots || []).forEach(r => item(iconFor(r.name), r.name, () => go({ kind: 'dir', chain: [r] }), where?.kind === 'dir' && where.chain[0] === r, {
      title: r.name + ' (clic derecho: quitar de accesos)',
      oncontextmenu: e => { e.preventDefault(); if (confirm(`¿Quitar "${r.name}" de los accesos? La carpeta no se borra.`)) forgetRoot(r); }
    }));
    if (canPick) item('plus', 'Agregar carpeta', chooseFolder, false);
    if (roots?.length) { title('Hoy'); item('today', 'Cambiados hoy', () => go({ kind: 'today' }), where?.kind === 'today'); }
    title('Otros');
    item('files', 'Elegir archivos…', () => ui.input.click(), where?.kind === 'files');
  }

  const typeOk = e => e.type === 'dir' || (chip !== 'all' ? e.type === chip : ui.type.value === 'all' || e.type === ui.type.value);

  function draw() {
    const mine = ++run;
    watcher?.disconnect();
    const counts = { project: 0, model: 0 };
    entries.forEach(e => { if (e.type !== 'dir') counts[e.type]++; });
    ui.chips.forEach(c => {
      const k = c.dataset.chip;
      c.innerHTML = esc(CHIPS.find(x => x[0] === k)[1]) + (k === 'all' ? '' : ` <em class="fp-cnt">${counts[k]}</em>`);
      c.classList.toggle('on', k === chip);
      c.classList.toggle('fp-chip-0', k !== 'all' && !counts[k]);
    });
    ui.views.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.view === view)));
    const text = ui.search.value.trim().toLowerCase();
    const visible = entries.filter(e => typeOk(e) && e.name.toLowerCase().includes(text));
    ui.location.textContent = selected.length > 1 ? selected.length + ' archivos' : selected[0]?.path || nameOfPlace(where);
    footer();
    if (!where) {
      return message(canPick
        ? 'Agrega tus carpetas y quedan en Accesos. Chrome no deja elegir Descargas, Documentos ni el Escritorio con el botón: arrástralas desde Windows hasta esta ventana.'
        : 'Este navegador no deja recordar carpetas: elige los archivos y los ves aquí.', [
        canPick && el('button', { type: 'button', className: 'primary', textContent: '+ Agregar carpeta', onclick: chooseFolder }),
        el('button', { type: 'button', textContent: 'Elegir archivos…', onclick: () => ui.input.click() })
      ].filter(Boolean));
    }
    if (!visible.length) return message('No hay archivos que coincidan en esta carpeta');
    ui.list.classList.toggle('fp-grid', view === 'grid');
    watcher = new IntersectionObserver(found => found.forEach(f => {
      if (!f.isIntersecting) return;
      watcher.unobserve(f.target);
      thumbnail(f.target.item, f.target.firstChild, mine);
    }), { root: ui.list, rootMargin: '120px' });
    ui.list.replaceChildren(...visible.map(item => {
      const kind = el('div', { className: 'fp-kind' });
      kind.innerHTML = item.type === 'dir' ? FOLDER_SVG : `<span class="fp-emoji">${item.type === 'project' ? '🧩' : '📦'}</span><span class="fp-badge">${esc(extOf(item.name))}</span>`;
      const small = el('small', { textContent: item.type === 'dir' ? 'Carpeta' : '' });
      const row = el('button', { type: 'button', className: 'fp-entry', title: item.name }, kind, el('span', { textContent: item.name }), small);
      if (item.type !== 'dir' && view === 'list') item.file().then(f => { small.textContent = dateText(f.lastModified) + ' · ' + sizeText(f.size); }).catch(() => {});
      row.item = item;
      row.setAttribute('aria-selected', String(selected.includes(item)));
      row.onclick = e => select(item, visible, e);
      row.ondblclick = () => { if (item.type === 'dir') enter(item); else { selected = [item]; accept(); } };
      row.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); if (item.type === 'dir') enter(item); else { if (!selected.includes(item)) selected = [item]; accept(); } } };
      if (item.type !== 'dir') watcher.observe(row);
      return row;
    }));
  }

  const enter = item => go({ kind: 'dir', chain: [...where.chain, item.handle] });

  // Ctrl y Mayusculas como en Windows; con lapiz o dedo, al importar cada toque marca o desmarca.
  function select(item, visible, e) {
    if (item.type === 'dir') {
      // con lapiz o dedo un toque entra: el doble toque es incomodo
      if (e.pointerType === 'pen' || e.pointerType === 'touch') return enter(item);
      selected = [item];
    } else if (mode === 'import' && e.shiftKey && anchor) {
      const [a, b] = [visible.indexOf(anchor), visible.indexOf(item)].sort((x, y) => x - y);
      selected = visible.slice(Math.max(0, a), b + 1).filter(i => i.type !== 'dir');
    } else if (mode === 'import' && (e.ctrlKey || e.metaKey || e.pointerType === 'pen' || e.pointerType === 'touch')) {
      selected = selected.filter(i => i.type !== 'dir');
      selected = selected.includes(item) ? selected.filter(i => i !== item) : [...selected, item];
    } else selected = [item];
    if (!e.shiftKey) anchor = item;
    ui.list.querySelectorAll('.fp-entry').forEach(r => r.setAttribute('aria-selected', String(selected.includes(r.item))));
    const last = selected.includes(item) ? item : selected[selected.length - 1];
    ui.name.value = last && last.type !== 'dir' ? last.name : '';
    ui.location.textContent = selected.length > 1 ? selected.length + ' archivos' : selected[0]?.path || nameOfPlace(where);
    say('');
    preview(last || null);
    footer();
  }

  function footer() {
    const files = selected.filter(i => i.type !== 'dir');
    const opens = mode === 'open' && !(files.length === 1 && files[0].type === 'model');
    const label = opens ? 'Abrir' : files.length > 1 ? `Importar aquí (${files.length})` : 'Importar aquí';
    ui.ok.textContent = ui.choose.textContent = label;
    ui.ok.disabled = !selected.length && !ui.name.value.trim();
    ui.also.hidden = !(mode === 'open' && files.length === 1 && files[0].type === 'project');
  }

  async function accept(asImport) {
    if (selected.length === 1 && selected[0].type === 'dir') return enter(selected[0]);
    let chosen = selected.filter(i => i.type !== 'dir');
    if (!chosen.length) {
      const name = ui.name.value.trim().toLowerCase();
      chosen = entries.filter(i => i.type !== 'dir' && i.name.toLowerCase() === name).slice(0, 1);
      if (!chosen.length) return say('No hay un archivo con ese nombre aquí.');
    }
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
      console.warn('Explorador:', err);
      say('No se pudo leer el archivo: ¿se movió o se borró?');
    }
  }

  async function makeFolder(name) {
    if (!name || /[\\/:*?"<>|]/.test(name) || where?.kind !== 'dir') return;
    try {
      if (await where.chain[0].requestPermission({ mode: 'readwrite' }) !== 'granted') return say('Sin permiso para escribir en esa carpeta.');
      await where.chain[where.chain.length - 1].getDirectoryHandle(name, { create: true });
      ui.newForm.hidden = true;
      go(where, at);
    } catch (err) { console.warn(err); say('No se pudo crear la carpeta.'); }
  }

  function takeFiles(list) {
    const all = [];
    Array.from(list).forEach(f => all.push(fileItem(f.name, async () => f, f.name, all)));
    loose = all.filter(i => i.type !== 'extra');
    go({ kind: 'files' });
  }

  function close() {
    if (!ui) return;
    run++; showSeq++;
    watcher?.disconnect();
    closeShown();
    ui.dialog.close();
    ui.dialog.remove();
    ui = null;
    dropGl(thumbGl); dropGl(viewGl);
    thumbGl = viewGl = null;
    selected = [];
  }

  async function open(as) {
    close();
    mode = as;
    chip = 'all';
    trail = []; at = -1; where = null;
    if (!document.getElementById('fvCss')) {
      document.head.append(el('link', { rel: 'stylesheet', href: new URL('./file-picker.css', import.meta.url).href }),
        el('style', { id: 'fvCss', textContent: CSS }));
    }
    const dialog = el('dialog', { className: 'file-picker' });
    const title = as === 'open' ? 'Abrir' : 'Importar';
    dialog.setAttribute('aria-label', title);
    dialog.innerHTML = `
      <header><b>✦ ${title}</b><button type="button" data-cancel aria-label="Cerrar" style="font-size:16px;line-height:1;padding:2px 8px;">✕</button></header>
      <div class="fp-toolbar">
        <button type="button" data-back title="Atrás">←</button>
        <button type="button" data-forward title="Adelante">→</button>
        <button type="button" data-up title="Carpeta superior">↑</button>
        <input data-address aria-label="Dirección de carpeta" spellcheck="false">
        <button type="button" data-go>Ir</button>
        <button type="button" data-new>+ Nueva carpeta</button>
      </div>
      <form class="fp-new" hidden><input data-new-name placeholder="Nombre de la carpeta" style="flex:1;"><button type="submit" class="primary">Crear</button></form>
      <div class="fp-body">
        <nav aria-label="Accesos"></nav>
        <section>
          <div class="fp-viewbar">
            <input data-search type="search" placeholder="Buscar en esta carpeta…">
            <div class="fp-chips">${CHIPS.map(([k]) => `<button type="button" class="fp-chip" data-chip="${k}"></button>`).join('')}</div>
            <button type="button" data-view="grid" title="Cuadrícula y miniaturas">▦</button>
            <button type="button" data-view="list" title="Lista detallada">☰</button>
          </div>
          <div class="fp-list"></div>
        </section>
        <aside class="fp-preview">
          <div class="fp-preview-header">VISTA PREVIA</div>
          <div class="fp-preview-media"><div class="fp-preview-empty"></div></div>
          <div class="fp-anim" hidden></div>
          <div class="fp-preview-name"></div>
          <div class="fp-preview-meta" hidden></div>
          <button type="button" class="fp-preview-choose" hidden></button>
        </aside>
      </div>
      <p data-error role="status" style="margin:4px 14px;"></p>
      <footer>
        <label>Nombre <input data-name spellcheck="false"></label>
        <select data-filter>${TYPES.map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select>
        <div><span data-location></span><button type="button" data-cancel>Cancelar</button><button type="button" data-also hidden>Importar aquí</button><button type="button" data-ok class="primary"></button></div>
      </footer>
      <input type="file" data-files multiple accept=".3dpro,.glb,.gltf,.fbx,.obj,.bin,.png,.jpg,.jpeg,.webp" hidden>`;
    const q = s => dialog.querySelector(s);
    ui = {
      dialog, nav: q('nav'), list: q('.fp-list'), view: q('.fp-preview-media'), note: q('.fp-preview-media .fp-preview-empty'), anim: q('.fp-anim'),
      pvName: q('.fp-preview-name'), meta: q('.fp-preview-meta'), choose: q('.fp-preview-choose'), address: q('[data-address]'), search: q('[data-search]'),
      name: q('[data-name]'), type: q('[data-filter]'), location: q('[data-location]'), error: q('[data-error]'), ok: q('[data-ok]'), also: q('[data-also]'),
      back: q('[data-back]'), forward: q('[data-forward]'), up: q('[data-up]'), newFolder: q('[data-new]'), newForm: q('.fp-new'), input: q('[data-files]'),
      chips: [...dialog.querySelectorAll('.fp-chip')], views: [...dialog.querySelectorAll('[data-view]')]
    };
    dialog.querySelectorAll('[data-cancel]').forEach(b => b.onclick = close);
    ui.back.onclick = () => { if (at > 0) go(trail[at - 1], at - 1); };
    ui.forward.onclick = () => { if (at < trail.length - 1) go(trail[at + 1], at + 1); };
    ui.up.onclick = goUp;
    q('[data-go]').onclick = () => goPath(ui.address.value);
    ui.address.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); goPath(ui.address.value); } };
    ui.newFolder.onclick = () => { ui.newForm.hidden = !ui.newForm.hidden; q('[data-new-name]').focus(); };
    ui.newForm.onsubmit = e => { e.preventDefault(); makeFolder(q('[data-new-name]').value.trim()); };
    ui.search.oninput = draw;
    ui.type.onchange = () => { selected = []; draw(); };
    ui.chips.forEach(c => c.onclick = () => { chip = c.dataset.chip; selected = []; draw(); });
    ui.views.forEach(b => b.onclick = () => { view = b.dataset.view; draw(); });
    ui.name.oninput = () => { selected = []; ui.list.querySelectorAll('.fp-entry').forEach(r => r.setAttribute('aria-selected', 'false')); footer(); };
    ui.name.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); accept(); } };
    ui.ok.onclick = () => accept();
    ui.choose.onclick = () => accept();
    ui.also.onclick = () => accept(true);
    ui.input.onchange = () => { if (ui.input.files.length) takeFiles(ui.input.files); ui.input.value = ''; };
    dialog.addEventListener('cancel', e => { e.preventDefault(); close(); });
    // Los atajos de la app no deben actuar detras del explorador.
    dialog.addEventListener('keydown', e => {
      e.stopPropagation();
      if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) return;
      if (e.key === 'Backspace') { e.preventDefault(); goUp(); }
      else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); ui.search.value += e.key; ui.search.focus(); draw(); }
    });
    // Arrastrar una carpeta desde Windows la deja en Accesos (sirve para Descargas).
    dialog.addEventListener('dragover', e => { e.preventDefault(); e.stopPropagation(); dialog.classList.add('drag'); });
    dialog.addEventListener('dragleave', e => { if (!dialog.contains(e.relatedTarget)) dialog.classList.remove('drag'); });
    dialog.addEventListener('drop', async e => {
      e.preventDefault(); e.stopPropagation(); dialog.classList.remove('drag');
      const files = Array.from(e.dataTransfer.files);
      const handle = await e.dataTransfer.items[0]?.getAsFileSystemHandle?.().catch(() => null);
      if (handle && handle.kind === 'directory') addRoot(handle);
      else if (files.length) takeFiles(files);
    });
    document.body.append(dialog);
    dialog.showModal();
    footer();

    if (canPick) await loadRoots(); else roots = [];
    if (!ui || ui.dialog !== dialog) return;
    // Vuelve a la ultima carpeta que se estaba viendo.
    let start = roots[0] ? { kind: 'dir', chain: [roots[0]] } : null;
    try {
      const names = JSON.parse(localStorage.getItem('fv:where') || '[]');
      const root = roots.find(r => r.name === names[0]);
      if (root) {
        const chain = [root];
        if (await root.queryPermission({ mode: 'read' }) === 'granted') for (const n of names.slice(1)) chain.push(await chain[chain.length - 1].getDirectoryHandle(n));
        start = { kind: 'dir', chain };
      }
    } catch { /* la carpeta ya no existe: queda la del primer acceso */ }
    if (ui && ui.dialog === dialog) go(start);
  }

  return { open, close };
}
