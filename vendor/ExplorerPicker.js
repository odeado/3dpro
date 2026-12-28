// Abrir e Importar cuando 3DPro corre dentro de ExploradorR: usa su explorador de verdad (todo el disco).
// En el navegador normal no se usa (ver FileViewer.js).
export const insideExplorer = () => !!(window.__TAURI_INTERNALS__ && window.api && window.__xrUrl);

const PROJECT_RE = /\.(3dpro|json)$/i, MODEL_RE = /\.(glb|gltf|fbx|obj)$/i, EXTRA_RE = /\.(bin|png|jpe?g|webp)$/i;
let frame = null, loading = null, busy = false;

// El selector vive en su propio marco: asi se ve igual que en ExploradorR y sus estilos y teclas no se mezclan con 3DPro.
function picker() {
  if (!loading) {
    frame = document.createElement('iframe');
    frame.title = 'Explorador';
    frame.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0;z-index:100000;background:transparent;visibility:hidden';
    loading = new Promise((resolve, reject) => {
      frame.onload = () => (frame.contentWindow.FilePicker ? resolve(frame.contentWindow.FilePicker) : reject(new Error('no cargó el explorador')));
      frame.src = new URL('./explorador.html', import.meta.url).href;
      document.body.append(frame);
    }).catch(err => { frame.remove(); loading = null; throw err; });
  }
  return loading;
}

async function toFile(path) {
  const res = await fetch(window.__xrUrl(path));
  if (!res.ok) throw new Error('no se pudo leer ' + path);
  return new File([await res.blob()], path.split(/[\\/]/).pop());
}

// Un .gltf o .fbx puede traer sus imagenes y .bin al lado
async function extrasOf(path) {
  if (!/\.(gltf|fbx|obj)$/i.test(path)) return [];
  const dir = path.replace(/[\\/][^\\/]*$/, '');
  const list = await window.api.readDir(/:$/.test(dir) ? dir + '\\' : dir);
  if (!list || !list.ok) return [];
  return list.data.filter(e => !e.isDirectory && EXTRA_RE.test(e.name)).slice(0, 300).map(e => e.path || dir + '\\' + e.name);
}

export async function pickWithExplorer(mode, app) {
  if (busy) return;
  busy = true;
  try {
    const fp = await picker();
    frame.style.visibility = 'visible';
    frame.focus();
    const opening = mode === 'open';
    const result = await fp.open({
      title: opening ? 'Abrir' : 'Importar',
      buttonLabel: opening ? 'Abrir' : 'Importar aquí',
      properties: opening ? ['openFile'] : ['openFile', 'multiSelections'],
      filters: [
        { name: '3DPro, GLB y FBX', extensions: ['3dpro', 'glb', 'gltf', 'fbx', 'obj'] },
        { name: 'Proyectos (.3dpro, .json)', extensions: ['3dpro', 'json'] },
        { name: 'Modelos (GLB, GLTF, FBX)', extensions: ['glb', 'gltf', 'fbx', 'obj'] }
      ]
    });
    frame.style.visibility = 'hidden';
    window.focus();
    if (!result || result.canceled || !result.filePaths?.length) return;
    const chosen = result.filePaths;
    if (opening && chosen.length === 1 && PROJECT_RE.test(chosen[0])) {
      app.openProject(await toFile(chosen[0]));
      return;
    }
    const paths = new Set(chosen);
    for (const p of chosen) if (MODEL_RE.test(p)) (await extrasOf(p)).forEach(x => paths.add(x));
    app.importFiles(await Promise.all([...paths].map(toFile)));
  } finally {
    if (frame) frame.style.visibility = 'hidden';
    busy = false;
  }
}
