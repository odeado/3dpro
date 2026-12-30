// Registro de lo que pasa en 3DPro: acciones, avisos, errores y congelamientos,
// para poder ver despues que paso. Todo queda en este computador: no se envia
// nada. No toca la logica de la app; solo mira. Guarda en RegistroWorker.js
// (otro hilo), asi lo anotado sobrevive aunque la pantalla se congele.
// Se carga ANTES de main.js para alcanzar a ver los errores de arranque.

let worker = null;
try { worker = new Worker(new URL('./RegistroWorker.js', import.meta.url)); } catch (e) { /* sin registro */ }
const post = msg => { try { worker?.postMessage(msg); } catch { /* nunca romper la app */ } };
const sesion = Math.random().toString(36).slice(2, 6);
const anota = (txt, grave = false) => post({ t: 'ev', hora: Date.now(), sesion, txt, grave });
const corto = (v, n = 60) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

// --- Lectura del estado (solo mira window.__dbg y el DOM) ---
const mm = v => Math.round(v * 10) / 10;
const nombre = e => `${corto(e.name || e.kind, 30)} (#${e.id})`;
function caja(e) {
  const { THREE } = window.__dbg;
  const g = e.mesh?.geometry;
  if (!g?.attributes?.position) return null;
  if (!g.boundingBox) g.computeBoundingBox();
  return new THREE.Box3().copy(g.boundingBox).applyMatrix4(e.mesh.matrixWorld);
}
const medidas = b => `${mm(b.max.x - b.min.x)} x ${mm(b.max.y - b.min.y)} x ${mm(b.max.z - b.min.z)}`;
const centro = b => `${mm((b.min.x + b.max.x) / 2)}, ${mm((b.min.y + b.max.y) / 2)}, ${mm((b.min.z + b.max.z) / 2)}`;
function elegida() {
  const d = window.__dbg;
  const e = d && d.selectedId != null ? d.sceneObjects.get(d.selectedId) : null;
  return e ? { e, b: caja(e) } : null;
}
const describe = s => !s ? 'nada elegido' : !s.b ? nombre(s.e) : `${nombre(s.e)} medidas ${medidas(s.b)} centro ${centro(s.b)}`;
function herramientas() {
  const modo = corto(document.querySelector('.ws-tab.active')?.textContent);
  const gizmo = document.querySelector('.tool-btn.tbtn.active')?.dataset.mode || '?';
  const iman = corto(document.getElementById('snapToggleBtn')?.textContent);
  const paso = corto(document.getElementById('snapGridSelect')?.selectedOptions?.[0]?.textContent);
  return `[${modo} | ${gizmo} | ${iman} | ${paso}]`;
}
// Separacion de la pieza elegida con las cercanas, eje por eje (0 = pegada,
// negativo = metida dentro). Sirve para ver si el iman engancho o no.
function vecinas(s) {
  if (!s?.b) return '';
  const lista = [];
  for (const o of window.__dbg.sceneObjects.values()) {
    if (o === s.e || !o.visible) continue;
    const b = caja(o);
    if (!b) continue;
    const g = ['x', 'y', 'z'].map(a => Math.max(b.min[a] - s.b.max[a], s.b.min[a] - b.max[a]));
    const lejos = Math.max(...g, 0);
    if (lejos <= 60) lista.push({ lejos, txt: `${nombre(o)} X ${mm(g[0])} Y ${mm(g[1])} Z ${mm(g[2])}` });
  }
  lista.sort((p, q) => p.lejos - q.lejos);
  return lista.length ? ' | cerca: ' + lista.slice(0, 6).map(v => v.txt).join('; ') : ' | sin piezas a menos de 60 mm';
}
function escena() {
  const d = window.__dbg;
  if (!d) return;
  const filas = [];
  for (const e of d.sceneObjects.values()) {
    if (filas.length >= 200) { filas.push(`... y ${d.sceneObjects.size - 200} mas`); break; }
    const b = caja(e);
    filas.push(`${nombre(e)} [${e.kind}]${e.parentId != null ? ' dentro de #' + e.parentId : ''}${e.visible ? '' : ' (oculta)'}` +
      (b ? ` medidas ${medidas(b)} centro ${centro(b)}` : ''));
  }
  post({ t: 'escena', txt: filas.join('\n') });
}
let esperaEscena = 0;
const luego = () => { clearTimeout(esperaEscena); esperaEscena = setTimeout(() => seguro(escena), 1500); };
const seguro = fn => { try { fn(); } catch (e) { anota('(el registro no pudo leer el estado: ' + e.message + ')'); } };

// --- Errores ---
const pila = err => corto(String(err?.stack || '').split('\n').slice(0, 6).join(' / '), 600);
addEventListener('error', ev => {
  if (ev.target && ev.target !== window) return anota('ERROR: no cargo ' + corto(ev.target.src || ev.target.href, 200), true);
  anota(`ERROR: ${corto(ev.message, 300)} en ${corto(ev.filename, 120)}:${ev.lineno} ${pila(ev.error)}`, true);
}, true);
addEventListener('unhandledrejection', ev => anota(`ERROR (promesa): ${corto(ev.reason?.message || ev.reason, 300)} ${pila(ev.reason)}`, true));
for (const nivel of ['error', 'warn']) {
  const original = console[nivel].bind(console);
  console[nivel] = (...args) => {
    original(...args);
    try { anota(`consola ${nivel}: ` + corto(args.map(a => a?.stack || a?.message || String(a)).join(' '), 500), nivel === 'error'); } catch { /* nada */ }
  };
}
// Tirones largos (la pantalla se trabo un rato pero volvio).
try {
  new PerformanceObserver(lista => {
    for (const t of lista.getEntries()) if (t.duration > 1000) anota(`SE TRABO ${(t.duration / 1000).toFixed(1)} s ${herramientas()}`, true);
  }).observe({ entryTypes: ['longtask'] });
} catch { /* navegador sin longtask */ }

// --- Latido: si deja de llegar, el otro hilo anota el congelamiento ---
const latido = () => post({ t: 'latido', oculto: document.hidden });
setInterval(latido, 1000);
document.addEventListener('visibilitychange', latido);
addEventListener('pagehide', () => anota('se cerro o recargo la pagina'));
// Las preguntas del navegador detienen la app: no son un congelamiento.
for (const f of ['confirm', 'prompt', 'alert']) {
  const original = window[f].bind(window);
  window[f] = (...args) => {
    post({ t: 'latido', oculto: true });
    const r = original(...args);
    latido();
    anota(`pregunta "${corto(args[0], 80)}" -> ${corto(r, 40)}`);
    return r;
  };
}

// --- Acciones ---
let toque = null;
addEventListener('pointerdown', ev => seguro(() => {
  if (ev.target.tagName !== 'CANVAS' || !window.__dbg) return;
  const s = elegida();
  toque = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, t: Date.now(), s, medidas: s?.b && medidas(s.b), centro: s?.b && centro(s.b) };
  anota(`toca la vista (${ev.pointerType}, boton ${ev.button}, presion ${ev.pressure.toFixed(2)}) en ${Math.round(ev.clientX)},${Math.round(ev.clientY)} ${herramientas()} elegida: ${describe(s)}`);
}), true);
function suelta(ev) {
  if (!toque || ev.pointerId !== toque.id) return;
  const antes = toque;
  toque = null;
  // Los avisos flotantes se leen antes de que la app los borre.
  const aviso = ['size', 'rem'].map(k => corto(document.getElementById('hud_badge_' + k)?.textContent)).filter(Boolean).join(' / ');
  const lejos = Math.round(Math.hypot(ev.clientX - antes.x, ev.clientY - antes.y));
  setTimeout(() => seguro(() => {
    const s = elegida();
    let cambio = '';
    if (s?.b && antes.s?.e === s.e) {
      if (antes.medidas !== medidas(s.b)) cambio = `CAMBIO TAMAÑO ${antes.medidas} -> ${medidas(s.b)}`;
      else if (antes.centro !== centro(s.b)) cambio = `SE MOVIO ${antes.centro} -> ${centro(s.b)}`;
    }
    anota(`suelta (${ev.type === 'pointercancel' ? 'cortado, ' : ''}arrastro ${lejos} px, ${Date.now() - antes.t} ms)` +
      `${aviso ? ' aviso "' + aviso + '"' : ''} ${cambio || 'elegida: ' + describe(s)}${cambio ? vecinas(s) : ''}`);
    luego();
  }), 0);
}
addEventListener('pointerup', suelta, true);
addEventListener('pointercancel', suelta, true);
addEventListener('click', ev => seguro(() => {
  const el = ev.target.closest?.('button, [role="menuitem"], .layer-item, li');
  if (!el) return;
  anota(`boton "${corto(el.textContent || el.title, 50)}"${el.id ? ' #' + el.id : ''}${el.dataset.add ? ' agregar=' + el.dataset.add : ''} ${herramientas()}`);
  luego();
}), true);
addEventListener('change', ev => seguro(() => {
  const el = ev.target;
  if (!el.matches?.('input, select, textarea')) return;
  const valor = el.type === 'file' ? [...el.files].map(f => f.name).join(', ') : el.type === 'checkbox' ? (el.checked ? 'si' : 'no') : el.value;
  anota(`campo ${el.id || el.name || corto(el.title || el.closest('label')?.textContent, 40) || el.type} = ${corto(valor)} elegida: ${describe(elegida())}`);
  luego();
}), true);
addEventListener('keydown', ev => seguro(() => {
  if (ev.repeat || ev.target.matches?.('input, textarea')) return;
  if (['Shift', 'Control', 'Alt', 'Meta'].includes(ev.key)) return;
  anota(`tecla ${ev.ctrlKey || ev.metaKey ? 'Ctrl+' : ''}${ev.shiftKey ? 'Shift+' : ''}${ev.key}`);
  luego();
}), true);

// --- Avisos que muestra la app ---
const avisos = document.getElementById('toastContainer');
if (avisos) new MutationObserver(cambios => {
  for (const c of cambios) for (const n of c.addedNodes) anota('aviso: ' + corto(n.textContent, 200));
}).observe(avisos, { childList: true });

// --- Botones en el menu Archivo ---
const menu = document.querySelector('#fileMenu .dropdown-content');
let carpeta = null;
let permiso = 'no';
let botonCarpeta = null;
function pinta() {
  if (!botonCarpeta) return;
  botonCarpeta.textContent = !carpeta ? '📝 Registro: guardarlo solo en carpeta'
    : permiso === 'granted' ? '📝 Registro: se guarda solo ✓' : '📝 Registro: tocar para permitir';
}
function muestra(texto) {
  if (!avisos) return;
  const t = document.createElement('div');
  t.className = 'toast toast-info';
  t.textContent = texto;
  avisos.appendChild(t);
  setTimeout(() => t.remove(), 5000);
}
async function elegirCarpeta() {
  try {
    if (carpeta && permiso !== 'granted' && await carpeta.requestPermission({ mode: 'readwrite' }) === 'granted') {
      permiso = 'granted';
    } else {
      carpeta = await window.showDirectoryPicker({ id: '3dpro-registro', mode: 'readwrite' });
      permiso = 'granted';
    }
    post({ t: 'carpeta', carpeta });
    pinta();
    muestra('Registro: desde ahora se guarda solo en ' + carpeta.name);
  } catch (e) {
    if (e.name !== 'AbortError') { anota('ERROR al elegir la carpeta del registro: ' + e.message, true); muestra('No se pudo usar esa carpeta. Usa "Bajar registro".'); }
  }
}
if (menu) {
  const raya = document.createElement('div');
  raya.className = 'dropdown-divider';
  menu.appendChild(raya);
  if (window.showDirectoryPicker) {
    botonCarpeta = document.createElement('button');
    botonCarpeta.id = 'logFolderBtn';
    botonCarpeta.addEventListener('click', elegirCarpeta);
    menu.appendChild(botonCarpeta);
  }
  const bajar = document.createElement('button');
  bajar.id = 'logDownloadBtn';
  bajar.textContent = '📝 Bajar registro';
  bajar.addEventListener('click', () => post({ t: 'bajar' }));
  menu.appendChild(bajar);
  pinta();
}
worker?.addEventListener('message', ({ data }) => {
  if (data.t === 'carpeta') {
    carpeta = data.carpeta;
    permiso = data.permiso;
    pinta();
    if (carpeta && permiso !== 'granted') muestra('Para seguir guardando el registro: Archivo → "Registro: tocar para permitir".');
  } else if (data.t === 'sinPermiso') {
    permiso = 'prompt';
    pinta();
  } else if (data.t === 'texto') {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([data.txt], { type: 'text/plain' }));
    a.download = '3dpro-registro.txt';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
});

(async () => {
  let version = '?';
  try { version = (await caches.keys()).filter(k => k.startsWith('editor3d-')).join(', ') || '?'; } catch { /* sin cache */ }
  anota(`=== ABRE 3DPro, version ${version}, pantalla ${innerWidth}x${innerHeight}, ${navigator.userAgent}`);
})();
