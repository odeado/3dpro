// Guarda el registro de 3DPro fuera del hilo de la pantalla: en IndexedDB y,
// si se eligio carpeta, en registro/3dpro-registro.txt. Vigila los latidos para
// anotar los congelamientos.
const MAX = 4000;
let db = null;
let carpeta = null;
let escena = '';

const abrir = new Promise((ok, mal) => {
  const r = indexedDB.open('editor3d-registro', 1);
  r.onupgradeneeded = () => {
    r.result.createObjectStore('eventos', { autoIncrement: true });
    r.result.createObjectStore('cosas');
  };
  r.onsuccess = () => { db = r.result; ok(); };
  r.onerror = () => mal(r.error);
});
const pide = r => new Promise((ok, mal) => { r.onsuccess = () => ok(r.result); r.onerror = () => mal(r.error); });
const tienda = (nombre, modo = 'readonly') => db.transaction(nombre, modo).objectStore(nombre);

const dos = n => String(n).padStart(2, '0');
const cuando = ms => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())} ${dos(d.getHours())}:${dos(d.getMinutes())}:${dos(d.getSeconds())}`;
};

let sesionActual = '';
let nuevos = 0;
let repetido = { txt: '', n: 0 };
async function guarda(ev) {
  await abrir;
  // Un mismo error en cada cuadro no debe llenar el registro.
  if (ev.txt === repetido.txt) {
    if (++repetido.n % 200) return;
    ev = { ...ev, txt: `(repetido ${repetido.n} veces) ${ev.txt}` };
  } else repetido = { txt: ev.txt, n: 0 };
  tienda('eventos', 'readwrite').add(`${cuando(ev.hora)} ${ev.sesion} ${ev.txt}`);
  if (++nuevos % 200 === 0) recorta();
  programa(ev.grave);
}
async function recorta() {
  const llaves = await pide(tienda('eventos').getAllKeys());
  if (llaves.length > MAX) tienda('eventos', 'readwrite').delete(IDBKeyRange.upperBound(llaves[llaves.length - MAX - 1]));
}
async function texto() {
  await abrir;
  const filas = await pide(tienda('eventos').getAll());
  const guardada = escena || await pide(tienda('cosas').get('escena')) || '';
  return 'REGISTRO DE 3DPRO (hora local; la letra despues de la hora separa cada vez que se abrio la app)\n\n' +
    filas.join('\n') + '\n\n--- PIEZAS EN PANTALLA (lo ultimo que se vio) ---\n' + guardada + '\n';
}

let reloj = 0;
let escribiendo = false;
let pendiente = false;
function programa(ya) {
  if (ya) { clearTimeout(reloj); reloj = 0; escribe(); }
  else if (!reloj) reloj = setTimeout(() => { reloj = 0; escribe(); }, 2000);
}
async function escribe() {
  if (!carpeta) return;
  if (escribiendo) { pendiente = true; return; }
  escribiendo = true;
  try {
    const dir = carpeta.name === 'registro' ? carpeta : await carpeta.getDirectoryHandle('registro', { create: true });
    // Para que git nunca suba el registro.
    const ignorar = await dir.getFileHandle('.gitignore', { create: true });
    if (!(await ignorar.getFile()).size) await pon(ignorar, '*\n');
    await pon(await dir.getFileHandle('3dpro-registro.txt', { create: true }), await texto());
  } catch (e) {
    if (e.name === 'NotAllowedError') postMessage({ t: 'sinPermiso' });
  }
  escribiendo = false;
  if (pendiente) { pendiente = false; programa(false); }
}
async function pon(archivo, contenido) {
  const w = await archivo.createWritable();
  await w.write(contenido);
  await w.close();
}

let ultimoLatido = Date.now();
let ultimaVuelta = Date.now();
let oculto = false;
let congelada = 0;
let sesion = '----';
setInterval(() => {
  const ahora = Date.now();
  // Si este hilo tambien estuvo detenido, el computador se durmio.
  if (ahora - ultimaVuelta > 4000) ultimoLatido = ahora;
  ultimaVuelta = ahora;
  if (!oculto && !congelada && ahora - ultimoLatido > 5000) {
    congelada = ultimoLatido;
    guarda({ hora: ahora, sesion, txt: 'CONGELADA: la app no responde hace 5 s (lo de justo antes es lo que se estaba haciendo)', grave: true });
  }
}, 1000);

onmessage = async ({ data }) => {
  if (data.t === 'latido') {
    if (congelada) {
      guarda({ hora: Date.now(), sesion, txt: `volvio a responder despues de ${Math.round((Date.now() - congelada) / 1000)} s`, grave: true });
      congelada = 0;
    }
    ultimoLatido = Date.now();
    oculto = data.oculto;
    return;
  }
  if (data.t === 'ev') { sesion = data.sesion; return guarda(data); }
  await abrir;
  if (data.t === 'escena') {
    escena = data.txt;
    tienda('cosas', 'readwrite').put(escena, 'escena');
    programa(false);
  } else if (data.t === 'carpeta') {
    carpeta = data.carpeta;
    tienda('cosas', 'readwrite').put(carpeta, 'carpeta');
    programa(true);
  } else if (data.t === 'bajar') {
    postMessage({ t: 'texto', txt: await texto() });
  }
};

abrir.then(async () => {
  carpeta = carpeta || await pide(tienda('cosas').get('carpeta')) || null;
  const permiso = carpeta ? await carpeta.queryPermission({ mode: 'readwrite' }) : 'no';
  postMessage({ t: 'carpeta', carpeta, permiso });
  recorta();
});
