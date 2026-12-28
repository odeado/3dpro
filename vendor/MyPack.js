// "Mi pack": una carpeta del computador con objetos (.obj), ambientes 360 y
// destellos (PNG sobre negro). Se lee desde el PC y se guarda una copia en este
// navegador, para no pedir la carpeta cada vez. No va en el codigo ni se publica.
import { textureFor } from './ModelImport.js';

const IMG = /\.(png|jpe?g|webp)$/i;
const DB = '3dpro-mipack';

function store(mode, run) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(DB, 1);
    open.onupgradeneeded = () => open.result.createObjectStore('s');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const req = run(open.result.transaction('s', mode).objectStore('s'));
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    };
  });
}

async function walk(dir, path, out) {
  for await (const h of dir.values()) {
    const p = path + h.name;
    if (h.kind === 'directory') await walk(h, p + '/', out);
    else if (/\.obj$/i.test(h.name) || IMG.test(h.name)) out.push({ path: p, name: h.name, get: () => h.getFile() });
  }
  return out;
}

// Ordena lo que hay en la carpeta en las tres pestañas
function sortPack(files) {
  const folder = (f) => f.path.slice(0, f.path.length - f.name.length).toLowerCase();
  const images = files.filter(f => IMG.test(f.name));
  return {
    obj: files.filter(f => /\.obj$/i.test(f.name)).map(f => {
      const base = folder(f);
      return { ...f, maps: images.filter(i => folder(i) === base || folder(i) === base + 'maps/') };
    }),
    env: images.filter(f => /environment|ambiente|hdri|360/.test(folder(f)) && !/_blurred|thumbnail/i.test(f.name)),
    flare: images.filter(f => /flare|destello/.test(folder(f)))
  };
}

const nice = (name) => name.replace(/\.[^.]+$/, '').replace(/_/g, ' ');

export function initMyPack(ctx) {
  let pack = null, tab = 'obj';
  const box = document.createElement('div');
  box.id = 'myPack';
  box.innerHTML = `<style>
    #myPack{position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:10000;display:none;align-items:center;justify-content:center}
    #myPack .win{width:min(760px,94vw);height:min(600px,88vh);background:#24262b;border:1px solid #444;border-radius:12px;display:flex;flex-direction:column;color:#ddd;font-size:13px}
    #myPack .bar{display:flex;gap:6px;padding:10px;border-bottom:1px solid #3a3a3a;flex-wrap:wrap;align-items:center}
    #myPack button{background:#32353b;color:#eee;border:1px solid #4a4d55;border-radius:8px;padding:8px 12px;cursor:pointer}
    #myPack button.on{background:#2f5d9e;border-color:#6ea0e6}
    #myPack .hint{padding:8px 12px 0;color:#9aa0a8}
    #myPack .grid{flex:1;overflow:auto;padding:10px;display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px;align-content:start}
    #myPack .card{display:flex;flex-direction:column;gap:5px;align-items:center;padding:6px}
    #myPack .card img,#myPack .card .no{width:100%;height:80px;object-fit:cover;border-radius:6px;background:#000;display:flex;align-items:center;justify-content:center;font-size:30px}
    #myPack input{display:none}
  </style><div class="win"><div class="bar">
    <button data-tab="obj">Objetos</button><button data-tab="env">Ambientes 360°</button><button data-tab="flare">Destellos</button>
    <span style="flex:1"></span><button data-pick>📁 Elegir carpeta</button><button data-close>Cerrar</button>
  </div><div class="hint"></div><div class="grid"></div><input type="file" webkitdirectory></div>`;
  document.body.appendChild(box);
  const grid = box.querySelector('.grid'), hint = box.querySelector('.hint'), input = box.querySelector('input');
  const close = () => { box.style.display = 'none'; };
  const HINTS = {
    obj: 'Toca un objeto y entra a la escena con su color.',
    env: 'Toca un ambiente: se ve de fondo, en los reflejos y en el Render.',
    flare: 'Primero elige una pieza en la escena y después toca un destello.'
  };

  async function choose(item) {
    close();
    try {
      const file = await item.get();
      if (tab === 'env') return ctx.loadEnv(file);
      if (tab === 'flare') return ctx.addFlare(nice(item.name), await small(file));
      const all = await Promise.all(item.maps.map(m => m.get()));
      const names = all.map(f => f.name);
      // solo las imagenes que ese objeto usa
      const text = await file.text();
      const used = new Set([...text.matchAll(/^usemtl\s+(.+?)\s*$/gm)].map(m => textureFor(names, m[1], item.name)).filter(Boolean));
      ctx.importFiles([file, ...all.filter(f => used.has(f.name))]);
    } catch (err) {
      console.error('Mi pack:', err);
      ctx.toast('No pude leer ese archivo: ' + (err.message || err), 'error');
    }
  }

  // El destello se guarda chico dentro de la app, para que siga ahi al volver
  async function small(file) {
    const img = await createImageBitmap(file);
    const k = Math.min(1, 512 / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    const g = c.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
    g.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.88);
  }

  async function thumb(item, img) {
    const source = tab === 'obj' ? item.maps.find(m => m.name === textureFor(item.maps.map(x => x.name), '', item.name)) : item;
    if (!source) return img.replaceWith(Object.assign(document.createElement('div'), { className: 'no', textContent: '📦' }));
    const bmp = await createImageBitmap(await source.get(), { resizeWidth: 240, resizeQuality: 'medium' });
    const c = document.createElement('canvas');
    c.width = bmp.width; c.height = bmp.height;
    c.getContext('2d').drawImage(bmp, 0, 0);
    img.src = c.toDataURL('image/jpeg', 0.8);
  }

  let drawing = 0;
  async function draw() {
    const turn = ++drawing;
    box.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
    grid.textContent = '';
    if (!pack) {
      hint.textContent = 'Toca "Elegir carpeta" y busca tu carpeta VideoCopilot. Es una sola vez.';
      return;
    }
    hint.textContent = pack[tab].length ? HINTS[tab] : 'En esa carpeta no encontré nada de esto.';
    const images = [];
    for (const item of pack[tab]) {
      const card = document.createElement('button');
      card.className = 'card';
      const img = document.createElement('img');
      const label = document.createElement('span');
      label.textContent = nice(item.name);
      card.append(img, label);
      card.addEventListener('click', () => choose(item));
      grid.appendChild(card);
      images.push([item, img]);
    }
    for (const [item, img] of images) {
      if (turn !== drawing) return;
      try { await thumb(item, img); } catch (err) { console.warn(err); }
    }
  }

  // Muestra la carpeta recien elegida y deja guardado solo lo que se usa
  async function keep(files) {
    pack = sortPack(files);
    draw();
    const used = new Map([...pack.obj, ...pack.obj.flatMap(o => o.maps), ...pack.env, ...pack.flare].map(f => [f.path, f]));
    if (!used.size) return;
    try {
      const copy = [];
      for (const f of used.values()) copy.push({ path: f.path, name: f.name, file: await f.get() });
      await store('readwrite', s => s.put(copy, 'files'));
      navigator.storage?.persist?.().catch(() => {});
      ctx.toast('Tu pack quedó guardado: no hay que elegir la carpeta otra vez.', 'success');
    } catch (err) {
      console.error('Mi pack:', err);
      ctx.toast('No pude guardar el pack (¿poco espacio?): habrá que elegir la carpeta otra vez.', 'error');
    }
  }

  async function pick() {
    if (!window.showDirectoryPicker) return input.click();
    try {
      const dir = await window.showDirectoryPicker({ id: 'mipack' });
      hint.textContent = 'Leyendo la carpeta…';
      await keep(await walk(dir, dir.name + '/', []));
    } catch (err) {
      if (err.name !== 'AbortError') { console.error(err); input.click(); }
    }
  }

  input.addEventListener('change', () => {
    const files = [...input.files].filter(f => /\.obj$/i.test(f.name) || IMG.test(f.name))
      .map(f => ({ path: f.webkitRelativePath || f.name, name: f.name, get: async () => f }));
    input.value = '';
    keep(files);
  });
  box.querySelector('[data-pick]').addEventListener('click', pick);
  box.querySelector('[data-close]').addEventListener('click', close);
  box.addEventListener('click', e => { if (e.target === box) close(); });
  box.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => { tab = b.dataset.tab; draw(); }));

  return {
    async open() {
      box.style.display = 'flex';
      if (!pack) {
        const saved = await store('readonly', s => s.get('files')).catch(() => null);
        if (saved) pack = sortPack(saved.map(f => ({ path: f.path, name: f.name, get: async () => f.file })));
      }
      draw();
    }
  };
}
