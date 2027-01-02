// Efectos por pieza y de ambiente, al estilo del editor 3D de ExploradorR:
// glow de neon, resplandor, haz de luz, giro, rayo electrico, cosas que corren
// por dentro de un tubo, piso mojado / de luces, neblina, desenfoque y musica.
// Cada pieza guarda lo suyo en entry.fx; el ambiente va aparte, en el proyecto.
// Los ayudantes (haces, rayos, luces...) viven en un grupo propio: no se eligen,
// no se exportan ni entran al despiece.
import { Reflector } from './three-addons/Reflector.js';
// Destellos de lente: los mismos archivos que usa ExploradorR
import './flares-presets.js';
import './flares.js';
import { screwMatrix, seatScrew } from './Screw.js';
import { createVolumeLight } from './VolumeLight.js';
import { createHologram } from './Hologram.js';
import { createParticles, thumbnail, PRESETS } from './Particles.js';

const BANDS = [['all', 'Toda la música'], ['bass', 'Graves (bombo, bajo)'], ['mid', 'Medios (voz, guitarra)'], ['high', 'Agudos (platillos)']];
const MODES = [['', 'No'], ['vol', 'Más fuerte cuando suena más'], ['beat', 'Salta en cada golpe'], ['even', 'Solo golpes pares'], ['odd', 'Solo golpes impares']];
const range = (k, label, min, max, def, step = 1) => ({ t: 'range', k, label, min, max, def, step });
const color = (k, label, def) => ({ t: 'color', k, label, def });
const select = (k, label, options, def) => ({ t: 'select', k, label, options, def: def ?? options[0][0] });
const check = (k, label, def = false) => ({ t: 'check', k, label, def });
// el "calor": centro casi blanco que pasa al color en el borde
const heat = (def, temp = 0, k = 'heat') => [range(k, 'Calor del centro (%)', 0, 100, def), range('temp', 'Temperatura del núcleo (frío − / cálido +)', -100, 100, temp)];
// Destellos traidos de "Mi pack": imagenes guardadas en el navegador
const PACK_KEY = '3dpro-destellos';
const packFlares = (() => { try { return JSON.parse(localStorage.getItem(PACK_KEY)) || {}; } catch { return {}; } })();
const flareOptions = [['', 'Ninguno'], ...(globalThis.Flares ? globalThis.Flares.names().map(n => [n, n]) : []),
  ...Object.keys(packFlares).map(n => ['pack:' + n, 'Mi pack: ' + n])];
const FLARES = () => flareOptions;
export function addPackFlare(name, image) {
  const fresh = !packFlares[name];
  packFlares[name] = image;
  try { localStorage.setItem(PACK_KEY, JSON.stringify(packFlares)); } catch { if (fresh) delete packFlares[name]; return null; }
  if (fresh) {
    flareOptions.push(['pack:' + name, 'Mi pack: ' + name]);
    document.querySelectorAll('#fxSection [data-k="glry"] select').forEach(s => s.add(new Option('Mi pack: ' + name, 'pack:' + name)));
  }
  return 'pack:' + name;
}
const music = () => [select('mm', 'Con música', MODES), select('mb', 'Qué parte de la música', BANDS)];

// Lo que se le puede poner a una pieza
export const PIECE_FX = {
  // 'more': lo que queda escondido en "Más opciones"
  parts: { title: '🎉 Partículas', fields: [
    select('type', 'Cuáles', Object.entries(PRESETS).map(([k, v]) => [k, v.name])),
    check('inside', 'Por dentro del tubo', false),
    range('amount', 'Cantidad (%)', 5, 300, 100), range('size', 'Tamaño (%)', 10, 400, 100), range('speed', 'Velocidad (%)', 0, 300, 100),
    color('color', 'Color', PRESETS.fire.color),
    range('bright', 'Brillo (%)', 20, 400, 100),
    ...[range('gravity', 'Gravedad (+ cae, − sube)', -100, 100, 0), range('wind', 'Viento (%)', 0, 100, 0), range('windDir', 'Hacia dónde sopla (°)', 0, 345, 0, 15),
      select('from', 'Salen de', [['auto', 'Automático'], ['top', 'La parte de arriba'], ['all', 'Toda la pieza'], ['bottom', 'La parte de abajo']]),
      check('follow', 'El chorro sigue el giro de la pieza'), check('bounce', 'Rebotan en las piezas'),
      check('reverse', 'Invertir sentido en el tubo', false),
      select('piece', 'Usar una pieza como partícula', [['', 'No']]), check('lit', 'Que alumbren', true), ...music()].map(f => ({ ...f, more: true }))] },
  holo: { title: '👻 Holograma', fields: [
    color('color', 'Color', '#35d6ff'), range('clear', 'Transparencia (%)', 0, 100, 45), range('lines', 'Líneas que suben (%)', 0, 100, 60),
    range('glitch', 'Interferencia (%)', 0, 100, 30), check('edges', 'Aristas encendidas', true), check('proj', 'Proyector abajo', false)] },
  neon: { title: '💡 Glow de neón', fields: [
    color('color', 'Color del glow', '#22e6ff'), range('int', 'Luz propia (%)', 0, 300, 100), ...heat(55, 0, 'core'),
    range('low', 'Glow concentrado abajo (%)', 0, 100, 0), range('halo', 'Intensidad del halo (%)', 0, 800, 100),
    range('shine', 'Alumbra lo que tiene cerca', 0, 300, 100), range('reach', 'Hasta dónde alumbra', 20, 400, 100), ...music()] },
  light: { title: '✨ Resplandor (alumbra lo cercano)', fields: [
    color('color', 'Color de la luz', '#ffd9a0'), range('int', 'Fuerza de la luz (%)', 0, 400, 100), range('reach', 'Alcance de la luz (%)', 20, 800, 200),
    ...heat(60, 30), range('glz', 'Foco visible: tamaño (%, 0 = no)', 0, 60, 0), range('glh', 'Halo de luz (%)', 0, 200, 45),
    range('flare', 'Destello simple (%)', 0, 100, 40),
    select('glry', 'Rayos y estrellas de lente', FLARES()), range('glri', 'Intensidad de los rayos (%)', 0, 300, 100), range('glp', 'Parpadeo / pulso (%)', 0, 100, 0), ...music()] },
  beam: { title: '🔦 Haz de luz y láser', fields: [
    select('style', 'Estilo del haz', [['soft', 'Suave (luz de foco)'], ['laser', 'Láser / neón (rayo fino con resplandor)']]),
    select('aim', 'Apunta siempre a', [['', 'Hacia donde mira la pieza'], ['cam', 'La cámara (a quien mira)']]),
    select('dir', 'Hacia dónde sale', [['-y', 'Abajo'], ['auto', 'Automático (hacia afuera)'], ['+y', 'Arriba'], ['+x', 'Derecha (X)'], ['-x', 'Izquierda (−X)'], ['+z', 'Adelante (Z)'], ['-z', 'Atrás (−Z)']]),
    check('flip', 'Dar vuelta el haz (sale al revés)'),
    color('color', 'Color del haz', '#8fd0ff'), ...heat(50, 30),
    range('len', 'Largo del haz (%)', 10, 6000, 400), range('angle', 'Apertura (°)', 1, 70, 16),
    range('int', 'Intensidad (%)', 0, 1000, 100), range('bo', 'Punto de salida (%)', -100, 150, 100),
    range('bw0', 'Ancho en la boca del foco (%)', 0, 200, 30), range('bgl', 'Resplandor del láser (%)', 0, 300, 100),
    select('bsp', 'Si son varios bloques', [['one', 'Un solo haz al centro'], ['each', 'Un haz en cada bloque']]),
    range('smoke', 'Humo dentro del haz', 0, 100, 35),
    range('bfn', 'Abanico: cantidad de rayos (0 = no)', 0, 60, 0), range('bfa', 'Apertura del abanico (°)', 4, 170, 60),
    select('bfm', 'Forma del abanico', [['plane', 'Plano (abanico)'], ['cone', 'Cono (rayos en círculo)']]),
    range('bfw', 'Grosor de los rayos (%)', 10, 400, 100), range('bfv', 'Variedad de grosor entre rayos (%)', 0, 100, 0),
    range('bfk', 'Brillo de los rayos (%)', 0, 300, 100), range('bfb', 'Parpadeo de los rayos (%)', 0, 100, 0),
    range('bfr', 'Girar el plano del abanico (°)', -180, 180, 0), range('bfsp', 'Giro continuo (vueltas/seg ×100)', -100, 100, 0),
    check('bfo', 'Solo los rayos finos (ocultar el haz grueso)'), check('lit', 'Que alumbre las piezas', true), ...music()] },
  spin: { title: '🔄 Girar y articular', fields: [
    check('rosca', '🔩 Enroscar: gira y avanza solo'), range('rv', 'Enroscar: vueltas por segundo', 0.2, 6, 1.5, 0.1),
    range('paso', 'Enroscar: paso mm (0 = el del hilo)', 0, 20, 0, 0.5), range('reco', 'Enroscar: recorrido mm (0 = hasta apoyar)', 0, 300, 0),
    select('hang', 'Cuelga de (se mueve junto con)', [['', 'Nada']]),
    select('pivot', 'Pivote (gira alrededor de)', [['auto', 'Automático (donde se une)'], ['center', 'Su propio centro'],
      ['-y', 'Su punta de abajo'], ['+y', 'Su punta de arriba'], ['-x', 'Su punta izquierda'], ['+x', 'Su punta derecha'],
      ['-z', 'Su punta de atrás'], ['+z', 'Su punta de adelante'], ['hand', 'Donde lo puse a mano']]),
    select('axis', 'Eje', [['y', 'Vertical (como un plato)'], ['x', 'X (como una rueda de lado)'], ['z', 'Z (hacia la cámara)']]),
    range('ang', 'Posición (°)', -180, 180, 0), range('speed', 'Giro continuo (°/s)', -360, 360, 45), range('swing', 'Vaivén hasta (±°)', 0, 180, 0),
    range('period', 'Vaivén: duración (s)', 1, 20, 4), range('sph', 'Desfase (°)', 0, 360, 0),
    range('pvx', 'Pivote X (%)', -100, 100, 0), range('pvy', 'Pivote Y (%)', -100, 100, 0), range('pvz', 'Pivote Z (%)', -100, 100, 0),
    range('mk', 'Fuerza de la música en el giro (%)', 0, 100, 100),
    select('mm2', '2.º giro con música', [['', 'No (vaivén normal)'], ['vol', 'Más fuerte cuando suena más'], ['jump', 'Salta a una posición nueva en cada golpe']]), select('mb2', '2.º giro: instrumento', BANDS, 'mid'),
    select('axis2', 'Segundo eje', [['x', 'X'], ['y', 'Vertical'], ['z', 'Z']]),
    range('ang2', 'Segundo eje: posición (°)', -180, 180, 0), range('swing2', 'Segundo eje: vaivén (±°)', 0, 180, 0),
    range('period2', 'Segundo eje: duración (s)', 1, 20, 3),
    select('mm', 'Vaivén con música', [...MODES, ['jump', 'Salta a una posición nueva en cada golpe']]), select('mb', 'Instrumento', BANDS)] },
  bolt: { title: '⚡ Rayo eléctrico', fields: [
    select('to', 'Va hasta', [['', 'Sus dos puntas']]), color('color', 'Color', '#4aa8ff'), ...heat(70), range('width', 'Grosor (%)', 20, 400, 100),
    range('jag', 'Qué tan torcido (%)', 0, 300, 100), range('threads', 'Hilos', 1, 4, 2), range('branch', 'Ramas (%)', 0, 300, 100),
    range('sparks', 'Chispas en cada punta', 0, 80, 24), range('around', 'Luz que deja alrededor (%)', 0, 200, 100), ...music()] },
  flow: { title: '🫧 Por dentro (tubos)', fields: [
    select('kind', 'Qué corre por dentro', [['particles', 'Partículas'], ['lava', 'Lava'], ['liquid', 'Líquido'], ['bolt', 'Rayos']]),
    color('color', 'Color 1', '#0090ff'), color('color2', 'Color 2', '#ff1fb4'), ...heat(40), range('speed', 'Velocidad (negativo = al revés)', -300, 300, 100),
    range('count', 'Cantidad de partículas', 1, 1500, 150), range('size', 'Ancho de la corriente (%)', 10, 200, 100),
    range('dot', 'Tamaño de las partículas (%)', 10, 400, 100), range('bright', 'Brillo (%)', 5, 400, 100), range('wob', 'Ondulación (%)', 0, 200, 0),
    range('lvb', 'Lava: corriente continua (%)', 0, 100, 100), range('lvn', 'Lava: blobs (cantidad)', 0, 24, 8),
    range('lvsz', 'Lava: tamaño de los blobs (%)', 2, 400, 70), range('lvsp', 'Lava: velocidad de los blobs (%)', -300, 300, 30),
    range('lvst', 'Lava: estirado (%)', 0, 400, 150), range('lvwv', 'Lava: ondas de grosor', 1, 12, 3),
    range('lvmix', 'Lava: mantener partículas de luz (%)', 0, 100, 0),
    range('bolts', 'Rayos: cantidad', 1, 8, 2), range('jag', 'Rayos: qué tan torcidos (%)', 0, 400, 140), ...music()] }
};

export const ENV_FX = {
  vol: { title: '🌫️ Humo en las luces', fields: [
    range('density', 'Densidad del humo (%)', 5, 300, 100), range('size', 'Tamaño de las volutas (%)', 10, 300, 100),
    range('move', 'Movimiento (%)', 0, 300, 100), color('color', 'Color del humo (blanco = el de cada luz)', '#ffffff'),
    range('dark', 'Oscurecer la sala (%)', 0, 100, 60), check('shadow', 'Las piezas cortan la luz (sombras)', true)] },
  show: { title: '🎆 Vista de show (en vivo)', fields: [
    range('dark', 'Sala a oscuras (%)', 0, 100, 85), range('boost', 'Fuerza del glow (%)', 30, 300, 100), check('floor', 'Piso que refleja', true),
    range('smoke', 'Humo en el piso', 0, 100, 45), color('smokeColor', 'Color del humo', '#0b5cff'),
    range('hall', 'Pasillo: cuántas veces se repite', 1, 8, 1), range('gap', 'Pasillo: separación (%)', 50, 300, 100)] },
  halo: { title: 'Halo del neón', always: true, fields: [range('size', 'Tamaño del halo', 0, 100, 50), range('power', 'Fuerza del halo', 0, 300, 100)] },
  amb: { title: '🌍 Entorno y luz', fields: [
    range('light', 'Luz principal (%)', 0, 300, 100), range('head', 'Luz de la cámara (%)', 0, 400, 0), range('envI', 'Reflejos del entorno (%)', 0, 400, 100),
    range('envRot', 'Giro del entorno (°)', 0, 345, 0, 15), range('shadow', 'Sombra de suelo (%)', 0, 100, 25), range('floorY', 'Altura del suelo de efectos', -100, 100, 0)] },
  wet: { title: 'Piso mojado (refleja)', fields: [range('str', 'Cuánto refleja', 5, 100, 55)] },
  disco: { title: 'Piso de luces', fields: [
    select('pal', 'Colores', [['rainbow', 'Arcoíris'], ['neon', 'Neón rosa y celeste'], ['warm', 'Cálidos'], ['one', 'Un solo color']]),
    color('color', 'Color (si es uno solo)', '#3b5bdb'), range('tiles', 'Baldosas por lado', 4, 40, 14), range('speed', 'Velocidad', 0, 300, 100),
    range('bright', 'Brillo', 10, 200, 90), ...music()] },
  fog: { title: 'Neblina', fields: [color('color', 'Color', '#1a2030'), range('density', 'Cantidad', 1, 100, 30)] },
  dof: { title: 'Desenfoque de cámara', fields: [range('amount', 'Cuánto desenfoca', 1, 100, 40), range('focus', 'Enfoque (100 = donde miras)', 20, 300, 100)] }
};

const defaultsOf = def => Object.fromEntries(def.fields.map(f => [f.k, f.def]));
const merged = (def, saved) => Object.assign(defaultsOf(def), saved);
const hash = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };

// Una lampara grande no quema lo que tiene pegado: con "decay" negativo, three
// reparte la luz como si saliera de una zona de ese tamaño
function softLamps(THREE) {
  const from = 'float distanceFalloff = 1.0 / max( pow( lightDistance, decayExponent ), 0.01 );';
  const chunk = THREE.ShaderChunk.lights_pars_begin;
  // el piso transparente del editor solo oscurece: no lleva la sombra de estas lamparas
  const mask = 'pointLight = pointLightShadows[ i ];';
  if (THREE.ShaderChunk.shadowmask_pars_fragment.includes(mask)) THREE.ShaderChunk.shadowmask_pars_fragment = THREE.ShaderChunk.shadowmask_pars_fragment.replace(mask, mask + `\n\t\tif ( pointLight.shadowRadius == ${LAMP_BLUR} ) pointLight.shadowIntensity = 0.0;`);
  if (chunk.includes(from)) THREE.ShaderChunk.lights_pars_begin = chunk.replace(from, 'if ( decayExponent < 0.0 ) return 1.0 / ( lightDistance * lightDistance + decayExponent * decayExponent );\n\t' + from);
}
const LAMP_BLUR = 5.25;
const tabletShine = window.matchMedia('(pointer: coarse)').matches;

export function initPartFX(app) {
  const THREE = app.THREE;
  softLamps(THREE);
  const { renderer, scene } = app;
  const fxGroup = new THREE.Group();
  fxGroup.name = 'efectos';
  scene.add(fxGroup);
  const parts = new Map(); // id -> ayudantes de esa pieza
  const glowPass = { value: 0 };
  const volume = createVolumeLight(THREE, renderer, scene);
  const hologram = createHologram(THREE, fxGroup);
  let holoVolumes = [], fireVolumes = [];
  const particles = createParticles(THREE);
  const emitters = new Map(); // id -> chorro de particulas de esa pieza
  const fireLights = [];
  let volumes = [], filming = false, uid = 0;
  let env = {};
  let playing = true;
  let clock = 0, last = performance.now();
  const V = () => new THREE.Vector3();

  // ---------------- musica ----------------
  // La cancion se analiza entera al cargarla: asi en pantalla y en el video
  // guardado los efectos hacen exactamente lo mismo.
  const RATE = 60; // medidas por segundo
  const audio = { el: null, name: '', buffer: null, map: null, lv: { all: 0, bass: 0, mid: 0, high: 0 }, beats: {}, pulse: {} };
  const DB = 'editor3d_musica';
  const store = (mode, fn) => new Promise((ok, fail) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore('songs');
    req.onerror = () => fail(req.error);
    req.onsuccess = () => {
      const tx = req.result.transaction('songs', mode);
      const r = fn(tx.objectStore('songs'));
      tx.oncomplete = () => { req.result.close(); ok(r.result); };
      tx.onerror = () => fail(tx.error);
    };
  });
  async function analyse(buffer) {
    const rate = 22050, length = Math.ceil(buffer.duration * rate), step = rate / RATE;
    const map = {};
    for (const [band, lo, hi] of [['all', 30, 0], ['bass', 30, 180], ['mid', 180, 2500], ['high', 2500, 0]]) {
      const off = new OfflineAudioContext(1, length, rate);
      let node = off.createBufferSource();
      node.buffer = buffer;
      node.start();
      for (const [type, f] of [['highpass', lo], ['lowpass', hi]]) {
        if (!f) continue;
        const filter = off.createBiquadFilter();
        filter.type = type;
        filter.frequency.value = f;
        node.connect(filter);
        node = filter;
      }
      node.connect(off.destination);
      const data = (await off.startRendering()).getChannelData(0);
      const n = Math.max(1, Math.floor(length / step));
      const level = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        let sum = 0, count = 0;
        for (let k = Math.floor(i * step); k < Math.min(length, Math.floor((i + 1) * step)); k++) { sum += data[k] * data[k]; count++; }
        level[i] = Math.sqrt(sum / (count || 1));
      }
      const top = [...level].sort((a, b) => a - b)[Math.floor(n * 0.97)] || 1;
      const pulse = new Float32Array(n), beats = new Uint32Array(n);
      let mean = 0, at = -99, total = 0, p = 0;
      for (let i = 0; i < n; i++) {
        level[i] = Math.min(1, level[i] / top);
        if (level[i] > mean * 1.3 + 0.08 && i - at > RATE * 0.22) { at = i; total++; p = 1; }
        mean += (level[i] - mean) * 3 / RATE;
        pulse[i] = p;
        beats[i] = total;
        p = Math.max(0, p - 4 / RATE);
      }
      map[band] = { level, pulse, beats };
    }
    return map;
  }
  async function useSong(blob, name) {
    const ac = new OfflineAudioContext(1, 1, 44100);
    audio.buffer = await ac.decodeAudioData(await blob.arrayBuffer());
    audio.map = await analyse(audio.buffer);
    if (!audio.el) { audio.el = new Audio(); audio.el.loop = true; }
    if (audio.el.src) URL.revokeObjectURL(audio.el.src);
    audio.el.src = URL.createObjectURL(blob);
    audio.name = name;
  }
  function playSong(on) {
    if (!audio.el) return;
    if (on) audio.el.play().catch(() => app.toast('No se pudo reproducir la música', 'error'));
    else audio.el.pause();
  }
  let songTime = null; // segundo de la cancion que se esta mostrando (null = sin musica)
  function listen(at) {
    songTime = at != null && audio.map ? at % audio.buffer.duration : null;
    for (const k in audio.lv) {
      const m = songTime == null ? null : audio.map[k];
      const i = m ? Math.min(m.level.length - 1, Math.floor(songTime * RATE)) : 0;
      audio.lv[k] = m ? m.level[i] : 0;
      audio.pulse[k] = m ? m.pulse[i] : 0;
      audio.beats[k] = m ? m.beats[i] : 0;
    }
  }
  const songOn = () => songTime != null;
  // Cuanto "se prende" un efecto segun la musica (1 = como esta puesto)
  function beatOf(c) {
    if (!c.mm || !songOn()) return 1;
    const b = c.mb || 'all';
    if (c.mm === 'vol') return 0.15 + audio.lv[b] * 1.4;
    const n = audio.beats[b] || 0;
    if (c.mm === 'even' && n % 2) return 0.08;
    if (c.mm === 'odd' && !(n % 2)) return 0.08;
    return 0.15 + (audio.pulse[b] || 0) * 1.4;
  }

  // ---------------- calor del centro ----------------
  // color del nucleo: blanco, azulado (frio) o anaranjado (calido)
  function coreColor(temp, out = new THREE.Color()) {
    const t = (temp || 0) / 100;
    return out.setRGB(t >= 0 ? 1 : 1 + 0.55 * t, t >= 0 ? 1 - 0.18 * t : 1 + 0.2 * t, t >= 0 ? 1 - 0.45 * t : 1);
  }
  // la pieza con glow: centro casi blanco que pasa al color en el borde
  const HOT_VS = `varying vec3 vN, vV, vO;
    void main(){
      vec4 p = vec4(position, 1.0); vec3 n = normal;
      #ifdef USE_INSTANCING
      p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
      #endif
      vO = position; vec4 mv = modelViewMatrix * p; vN = normalize(normalMatrix * n); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`;
  const HOT_FS = `uniform vec3 col, core, lo, size; uniform float heat, k, low, pass; varying vec3 vN, vV, vO;
    void main(){
      vec3 n = normalize(vN);
      float face = abs(dot(n, normalize(vV)));
      // en una cara plana el calor va al medio de la cara; en lo redondo, donde mira de frente
      float flatness = 1.0 - smoothstep(0.0005, 0.006, length(fwidth(n)));
      vec3 q = abs((vO - lo) / max(size, vec3(1e-5)) * 2.0 - 1.0);
      float second = q.x + q.y + q.z - max(q.x, max(q.y, q.z)) - min(q.x, min(q.y, q.z));
      float center = mix(pow(face, 7.0), pow(1.0 - smoothstep(0.0, 0.85, second), 1.5), flatness);
      float h = clamp((vO.y - lo.y) / max(size.y, 1e-5), 0.0, 1.0);
      float down = mix(1.0, 1.5 * (1.0 - smoothstep(0.0, 1.0, h)) + 0.25, low);
      float hot = clamp(heat * center * 1.2 * down, 0.0, 1.0);
      vec3 c = mix(col * mix(0.4 + 0.6 * face, 0.85, flatness), core, hot) * min(k, 1.15) * down;
      if (pass > 0.5) gl_FragColor = vec4(c, clamp(hot * heat * k, 0.0, 1.0));
      else { gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
      }
    }`;
  const hotMats = new WeakMap();
  function hotMat(o, g, inGlow) {
    let pair = hotMats.get(o);
    if (!pair) hotMats.set(o, pair = [0, 1].map(pass => new THREE.ShaderMaterial({
      side: THREE.DoubleSide, vertexShader: HOT_VS, fragmentShader: HOT_FS, blending: pass ? THREE.NoBlending : THREE.NormalBlending,
      uniforms: { col: { value: new THREE.Color() }, core: { value: new THREE.Color() }, lo: { value: new THREE.Vector3() }, size: { value: new THREE.Vector3() }, heat: { value: 0 }, k: { value: 1 }, low: { value: 0 }, pass: { value: pass } } })));
    const m = pair[inGlow ? 1 : 0], u = m.uniforms, b = boxOf(o);
    u.col.value.set(g.color);
    coreColor(g.temp, u.core.value);
    u.lo.value.copy(b.min);
    b.getSize(u.size.value);
    u.heat.value = g.core;
    u.k.value = inGlow ? g.k * g.halo : g.k * (g.shine > 0 ? 1.4 : 1); // lo que alumbra se ve lo mas claro de la escena
    u.low.value = g.low;
    return m;
  }

  // ---------------- piezas ----------------
  const fxOf = e => {
    const src = app.sourceOf(e); // una copia o un espejo usa los efectos del original
    return (src || e).fx || null;
  };
  const usable = e => e && e.mesh && e.mesh.isMesh && e.mesh.material && e.visible !== false && !['spline', 'decal', 'null'].includes(e.kind) && !app.isLightKind(e.kind);
  const shown = o => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
  function boxOf(mesh) {
    const g = mesh.geometry;
    if (!g.boundingBox) g.computeBoundingBox();
    return g.boundingBox;
  }
  // Centro y tamaño de la pieza en el mundo
  function frameOf(mesh) {
    const b = boxOf(mesh);
    const c = b.getCenter(V()), s = b.getSize(V()).multiply(mesh.getWorldScale(V()));
    s.set(Math.abs(s.x), Math.abs(s.y), Math.abs(s.z));
    return { c: c.applyMatrix4(mesh.matrixWorld), s, max: Math.max(s.x, s.y, s.z) || 1, mid: (s.x + s.y + s.z) / 3 || 1, q: mesh.getWorldQuaternion(new THREE.Quaternion()) };
  }

  const additive = extra => Object.assign({
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor
  }, extra);
  const NOISE = `
    float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
    float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
      return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }`;
  const beamMat = () => new THREE.ShaderMaterial(additive({
    side: THREE.DoubleSide,
    uniforms: { col: { value: new THREE.Color() }, core: { value: new THREE.Color(1, 1, 1) }, k: { value: 1 }, t: { value: 0 }, smoke: { value: 0 }, hot: { value: 0 }, sharp: { value: 2 }, uPass: glowPass },
    vertexShader: 'varying vec2 vUv; varying vec3 vN, vV, vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; vec4 mv = viewMatrix * w; vN = normalize(normalMatrix * normal); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `uniform vec3 col, core; uniform float k, t, smoke, hot, sharp, uPass; varying vec2 vUv; varying vec3 vN, vV, vW; ${NOISE}
      void main(){
        float edge = pow(abs(dot(normalize(vN), normalize(vV))), 1.6);
        float fade = pow(clamp(vUv.y, 0.0, 1.0), 1.5);
        float n = noise(vec2(vUv.x * 14.0 + t * 0.35, vUv.y * 7.0 + t * 0.9)) * 0.65 + noise(vec2(vUv.x * 31.0 - t * 0.5, vUv.y * 17.0 + t)) * 0.35;
        float a = edge * fade * mix(1.0, n * 1.9, smoke) * k * mix(1.0, 0.35, uPass);
        float h = clamp(hot * pow(abs(dot(normalize(vN), normalize(vV))), sharp) * (0.4 + 0.6 * fade) * 1.3, 0.0, 1.0);
        a *= 1.0 + 1.2 * h;
        if (sharp > 2.0) a = min(a / (1.0 + a * 0.3), 0.95); // muy fuerte: se llena de luz sin quedar todo blanco
        gl_FragColor = vec4(mix(col, core, h), a);
        #include <colorspace_fragment>
      }`
  }));
  const solidMat = () => new THREE.MeshBasicMaterial(additive({ color: 0xffffff }));
  let flareTex = null;
  function flare() {
    if (flareTex) return flareTex;
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    const r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.12, 'rgba(255,255,255,.55)'); r.addColorStop(0.4, 'rgba(255,255,255,.12)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 256, 256);
    g.translate(128, 128);
    for (let i = 0; i < 6; i++) {
      const s = g.createLinearGradient(0, 0, 126, 0);
      s.addColorStop(0, 'rgba(255,255,255,.7)'); s.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = s; g.beginPath(); g.moveTo(0, -2.5); g.lineTo(126, 0); g.lineTo(0, 2.5); g.fill();
      g.rotate(Math.PI / 3);
    }
    flareTex = new THREE.CanvasTexture(c);
    flareTex.colorSpace = THREE.SRGBColorSpace;
    return flareTex;
  }

  const flareMaps = new Map();
  function flareMap(name, tint) {
    if (name.startsWith('pack:')) { // una foto: conserva sus propios colores
      const image = packFlares[name.slice(5)];
      if (!image) return null;
      if (!flareMaps.has(name)) {
        const tex = new THREE.TextureLoader().load(image);
        tex.colorSpace = THREE.SRGBColorSpace;
        flareMaps.set(name, tex);
      }
      return flareMaps.get(name);
    }
    const key = name + tint;
    if (!flareMaps.has(key)) {
      const canvas = globalThis.Flares && globalThis.Flares.sprite(name, tint, 256);
      const tex = canvas ? new THREE.CanvasTexture(canvas) : null;
      if (tex) tex.colorSpace = THREE.SRGBColorSpace;
      flareMaps.set(key, tex);
    }
    return flareMaps.get(key);
  }
  function updLens(p, c, f, at, k) {
    const map = c.glry ? flareMap(c.glry, c.color) : null;
    if (!map) { if (p.lens) { drop(p.lens); p.lens = null; } return; }
    if (!p.lens) {
      p.lens = new THREE.Sprite(new THREE.SpriteMaterial(additive({ depthTest: false })));
      p.lens.userData.fxSprite = true;
      p.lens.raycast = () => {};
      fxGroup.add(p.lens);
    }
    p.lens.material.map = map;
    p.lens.position.copy(at);
    p.lens.scale.setScalar(f.max * 6 * (0.6 + c.glri / 250));
    p.lens.material.opacity = Math.min(1, c.glri / 100 * k);
    p.lens.visible = p.lens.material.opacity > 0.01;
  }

  const drop = o => {
    if (!o) return;
    fxGroup.remove(o);
    o.traverse(c => {
      if (c.geometry && !c.userData.shared) c.geometry.dispose();
      if (c.material && !c.userData.shared) c.material.dispose();
      if (c.isInstancedMesh) c.dispose();
      if (c.isSpotLight && c.shadow) c.dispose();
    });
  };
  const add = o => { o.userData.fxGlow = true; o.traverse(c => { c.userData.fxGlow = true; c.raycast = () => {}; }); fxGroup.add(o); return o; };

  // --- resplandor
  function updLight(p, e, c) {
    const f = frameOf(e.mesh);
    if (!p.light) {
      p.light = new THREE.PointLight(0xffffff, 0, 0, 0);
      fxGroup.add(p.light);
      p.sprite = new THREE.Sprite(new THREE.SpriteMaterial(additive({ map: flare() })));
      p.sprite.userData.fxSprite = true;
      p.sprite.raycast = () => {};
      fxGroup.add(p.sprite);
      p.hotSprite = new THREE.Sprite(new THREE.SpriteMaterial(additive({ map: flare() })));
      p.hotSprite.userData.fxSprite = true;
      p.hotSprite.raycast = () => {};
      fxGroup.add(p.hotSprite);
      p.ball = add(new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), solidMat()));
    }
    const k = beatOf(c) * (1 - c.glp / 100 * hash(e.id + Math.floor(clock * 11)));
    p.light.color.set(c.color);
    p.light.position.copy(f.c);
    p.light.distance = f.mid * c.reach / 100 * 3;
    p.light.intensity = c.int / 100 * 2.5 * k;
    p.sprite.visible = c.flare > 0 || c.glh > 0;
    const toCam = app.camera().position.clone().sub(f.c).normalize();
    p.sprite.position.copy(f.c).addScaledVector(toCam, f.max * 0.65);
    p.sprite.scale.setScalar(f.max * (0.6 + c.flare / 100 * 2.4 + c.glh / 100));
    p.sprite.material.color.set(c.color);
    p.sprite.material.opacity = Math.min(1, Math.max(c.flare, c.glh * 0.6) / 100 * k);
    // el centro caliente: chico y casi blanco encima del destello de color
    p.hotSprite.visible = c.heat > 0 && p.sprite.visible;
    p.hotSprite.position.copy(p.sprite.position);
    p.hotSprite.scale.setScalar(f.max * (0.25 + c.heat / 100 * 0.9));
    coreColor(c.temp, p.hotSprite.material.color);
    p.hotSprite.material.opacity = Math.min(1, c.heat / 100 * k * 1.3);
    updLens(p, c, f, p.sprite.position, k);
    p.ball.visible = c.glz > 0;
    p.ball.position.copy(f.c);
    p.ball.scale.setScalar(f.max * c.glz / 100);
    coreColor(c.temp, p.ball.material.color).lerp(new THREE.Color(c.color), 1 - c.heat / 100).multiplyScalar(Math.min(1.5, k));
    if (volOf()) p.vol = { id: volId(p), pos: f.c.clone(), color: c.color, k: c.int / 100 * k, len: Math.max(f.mid * c.reach / 100 * 2.2, floorFrame().max * 0.14), skip: [e.mesh] };
  }

  // --- haz de luz
  const DIRS = { '+x': [1, 0, 0], '-x': [-1, 0, 0], '+y': [0, 1, 0], '-y': [0, -1, 0], '+z': [0, 0, 1], '-z': [0, 0, -1] };
  // abanico de rayos finos: cada uno con su centro caliente y la punta que se desvanece
  const rayMat = halo => new THREE.ShaderMaterial(additive({
    side: THREE.DoubleSide,
    uniforms: { col: { value: new THREE.Color() }, core: { value: new THREE.Color() }, k: { value: 1 }, hot: { value: 0 }, halo: { value: halo }, uPass: glowPass },
    vertexShader: 'attribute float aK; varying vec3 vN, vV; varying float vT, vK; void main(){ vec4 p = instanceMatrix * vec4(position,1.0); vec4 mv = modelViewMatrix * p; vN = normalize(normalMatrix * (mat3(instanceMatrix) * normal)); vV = -mv.xyz; vT = position.y; vK = aK; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `uniform vec3 col, core; uniform float k, hot, halo, uPass; varying vec3 vN, vV; varying float vT, vK;
      void main(){
        float face = abs(dot(normalize(vN), normalize(vV)));
        float fade = smoothstep(0.0, 0.015, vT) * (1.0 - smoothstep(0.55, 1.0, vT));
        float h = halo > 0.5 ? 0.0 : clamp(hot * pow(face, 5.0) * 1.3, 0.0, 1.0);
        float a = pow(face, halo > 0.5 ? 2.5 : 0.7) * fade * k * vK * (halo > 0.5 ? 0.42 : 1.0) * mix(1.0, 0.6, uPass);
        gl_FragColor = vec4(mix(col, core, h), a * (1.0 + h));
        #include <colorspace_fragment>
      }`
  }));
  function updFan(p, e, c, at, dir, len, base) {
    const n = Math.round(c.bfn);
    if (!n) { if (p.fan) { drop(p.fan); p.fan = null; } return; }
    if (!p.fan || p.fan.userData.n !== n) {
      drop(p.fan);
      const geo = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true);
      geo.translate(0, 0.5, 0);
      geo.setAttribute('aK', new THREE.InstancedBufferAttribute(new Float32Array(n), 1));
      const group = new THREE.Group();
      [0, 1].forEach(halo => {
        const m = new THREE.InstancedMesh(halo ? geo.clone() : geo, rayMat(halo), n);
        m.frustumCulled = false;
        group.add(m);
      });
      group.userData.n = n;
      p.fan = add(group);
    }
    p.fan.position.copy(at);
    p.fan.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    const turn = (c.bfr * Math.PI / 180) + clock * c.bfsp / 100 * Math.PI * 2;
    const spread = c.bfa * Math.PI / 180, up = new THREE.Vector3(0, 1, 0);
    const [core, halo] = p.fan.children;
    const M4 = new THREE.Matrix4(), rot = new THREE.Quaternion(), ray = new THREE.Vector3(), size = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      if (c.bfm === 'cone') {
        const a = i / n * Math.PI * 2 + turn;
        ray.set(Math.sin(spread / 2) * Math.cos(a), Math.cos(spread / 2), Math.sin(spread / 2) * Math.sin(a));
      } else {
        const a = n > 1 ? (i / (n - 1) - 0.5) * spread : 0;
        ray.set(Math.sin(a) * Math.cos(turn), Math.cos(a), Math.sin(a) * Math.sin(turn));
      }
      rot.setFromUnitVectors(up, ray.normalize());
      const r = base * c.bfw / 100 * Math.max(0.15, 1 + (hash(i + 5) - 0.5) * 1.8 * c.bfv / 100);
      const blink = 1 - c.bfb / 100 * (hash(i * 13 + Math.floor(clock * 9 + hash(i) * 7)) > 0.5 ? 1 : 0);
      [core, halo].forEach((m, j) => {
        M4.compose(V(), rot, size.set(r * (j ? 5 * c.bgl / 100 : 1), len * (0.85 + 0.15 * hash(i + 11)), r * (j ? 5 * c.bgl / 100 : 1)));
        m.setMatrixAt(i, M4);
        m.geometry.attributes.aK.setX(i, blink);
      });
    }
    [core, halo].forEach(m => {
      m.instanceMatrix.needsUpdate = true;
      m.geometry.attributes.aK.needsUpdate = true;
      const u = m.material.uniforms;
      u.col.value.set(c.color);
      coreColor(c.temp, u.core.value);
      u.hot.value = c.heat / 100;
      u.k.value = c.int / 100 * c.bfk / 100 * beatOf(c);
    });
  }

  // bloques separados de una misma malla (dos soportes, varias lamparas)
  const islandCache = new WeakMap();
  function islandsOf(geometry) {
    if (islandCache.has(geometry)) return islandCache.get(geometry);
    const pos = geometry.attributes.position, index = geometry.index;
    let result = null;
    const count = index ? index.count : pos.count;
    if (count <= 300000) {
      if (!geometry.boundingBox) geometry.computeBoundingBox();
      const diag = geometry.boundingBox.getSize(V()).length() || 1, q = diag * 1e-4;
      const ids = new Map(), parent = [];
      const find = x => { while (parent[x] !== x) x = parent[x] = parent[parent[x]]; return x; };
      const vid = i => {
        const key = Math.round(pos.getX(i) / q) + ',' + Math.round(pos.getY(i) / q) + ',' + Math.round(pos.getZ(i) / q);
        let n = ids.get(key);
        if (n === undefined) { n = parent.length; parent.push(n); ids.set(key, n); }
        return n;
      };
      const tris = [];
      for (let i = 0; i + 2 < count; i += 3) {
        const v = [0, 1, 2].map(k => index ? index.getX(i + k) : i + k), n = v.map(vid);
        parent[find(n[1])] = find(n[0]);
        parent[find(n[2])] = find(n[0]);
        tris.push([n[0], v]);
      }
      const boxes = new Map(), point = V();
      tris.forEach(([n, v]) => {
        const r = find(n);
        if (!boxes.has(r)) boxes.set(r, new THREE.Box3());
        v.forEach(i => boxes.get(r).expandByPoint(point.fromBufferAttribute(pos, i)));
      });
      // los pedazos que estan pegados cuentan como un solo bloque
      let list = [...boxes.values()];
      if (list.length <= 400) {
        for (let again = true; again;) {
          again = false;
          for (let i = 0; i < list.length; i++) for (let j = list.length - 1; j > i; j--) {
            if (!list[i].clone().expandByScalar(diag * 0.03).intersectsBox(list[j])) continue;
            list[i].union(list[j]); list.splice(j, 1); again = true;
          }
        }
        if (list.length > 1 && list.length <= 8) result = list;
      }
    }
    islandCache.set(geometry, result);
    return result;
  }
  function dropBeam(p) {
    drop(p.beam); drop(p.fan);
    if (p.spot) { fxGroup.remove(p.spot.target); drop(p.spot); }
    (p.blocks || []).forEach(dropBeam);
    p.beam = p.spot = p.fan = p.beamKey = p.blocks = null;
  }
  function beams(p, e, c) {
    const list = c.bsp === 'each' ? islandsOf(e.mesh.geometry) : null;
    if (!list) {
      if (p.blocks) dropBeam(p);
      updBeam(p, e, c);
      return;
    }
    if (!p.blocks || p.blocks.length !== list.length) { dropBeam(p); p.blocks = list.map(() => ({})); }
    // una luz de verdad por cada lado al que apuntan los bloques (focos de adelante, de atras...)
    const dirs = beamDirs(p, e, c, list), sides = new Map(), same = {};
    dirs.forEach(d => { same[d] = (same[d] || 0) + 1; });
    list.forEach((box, i) => {
      const side = c.aim ? '' : dirs[i], first = !sides.has(side) && sides.size < 4;
      updBeam(p.blocks[i], e, { ...c, dir: dirs[i], lit: c.lit && first, share: Math.pow(c.aim ? list.length : same[dirs[i]], -0.25) }, box);
      if (first) sides.set(side, []);
      sides.get(side)?.push(p.blocks[i]);
    });
    sides.forEach(group => {
      const spot = group[0].spot;
      if (!spot || group.length < 2) return;
      const ray = spot.target.position.clone().sub(spot.position);
      spot.position.set(0, 0, 0);
      group.forEach(b => spot.position.addScaledVector(b.beamAt, 1 / group.length));
      spot.target.position.copy(spot.position).add(ray);
    });
  }
  const beamDirs = (p, e, c, boxes) => {
    if (c.dir !== 'auto') return boxes.map(() => c.dir);
    if (c.dirs && c.dirs.length === boxes.length) return c.dirs;
    const key = e.mesh.geometry.uuid + boxes.length;
    if (!p.auto || p.auto.key !== key) p.auto = { key, dirs: autoDirs(e, boxes) };
    return p.auto.dirs;
  };
  // Hacia donde mira cada foco de una pieza: por su lado mas delgado (el vidrio),
  // de espaldas a donde esta montado y hacia donde hay aire
  function autoDirs(e, boxes) {
    scene.updateMatrixWorld();
    const mesh = e.mesh, q = mesh.getWorldQuaternion(new THREE.Quaternion()), ws = mesh.getWorldScale(V());
    let near = [];
    app.sceneObjects.forEach(o => { if (o !== e && usable(o) && shown(o.mesh)) near.push(o.mesh); });
    const all = new THREE.Box3().setFromObject(mesh);
    near.forEach(m => all.union(boxOf(m).clone().applyMatrix4(m.matrixWorld)));
    if (near.length > 300) near = near.slice(0, 300);
    const diag = all.getSize(V()).length() || 1, ray = new THREE.Raycaster();
    const reach = (from, dir) => {
      ray.set(from, dir);
      ray.far = diag;
      let best = 1;
      near.forEach(m => {
        const hit = [];
        THREE.Mesh.prototype.raycast.call(m, ray, hit);
        hit.forEach(h => { best = Math.min(best, h.distance / diag); });
      });
      return best;
    };
    const whole = all.getCenter(V());
    return boxes.map(b => {
      const size = b.getSize(V()).multiply(ws), at = b.getCenter(V()).applyMatrix4(mesh.matrixWorld);
      const wide = Math.max(...size.toArray().map(Math.abs)) || 1, free = {};
      Object.entries(DIRS).forEach(([k, d]) => { free[k] = reach(at, new THREE.Vector3(...d).applyQuaternion(q)); });
      let pick = '-y', top = -1;
      Object.entries(DIRS).forEach(([k, d]) => {
        const dir = new THREE.Vector3(...d).applyQuaternion(q), back = (k[0] === '+' ? '-' : '+') + k[1];
        const score = 2 * (1 - Math.abs(size[k[1]]) / wide) + free[k] + 1.2 * (1 - Math.min(1, free[back] * 4))
          + 0.5 * at.clone().sub(whole).dot(dir) / diag + (dir.y < -0.7 ? 0.05 : dir.y > 0.7 ? -0.4 : 0.02);
        if (score > top + 1e-6) { top = score; pick = k; }
      });
      return pick;
    });
  }
  // al prender un haz por primera vez: que salga de cada foco, hacia afuera y con buen largo
  function lampStart(e) {
    const boxes = islandsOf(e.mesh.geometry) || [boxOf(e.mesh)], ws = e.mesh.getWorldScale(V());
    const mids = boxes.map(b => { const s = b.getSize(V()).multiply(ws); return (Math.abs(s.x) + Math.abs(s.y) + Math.abs(s.z)) / 3; });
    const mid = mids.reduce((a, b) => a + b, 0) / mids.length || 1;
    return { dir: 'auto', dirs: autoDirs(e, boxes), bsp: 'each', len: Math.round(Math.max(400, sceneSpan() * 1.2 / Math.max(mid, sceneSpan() * 0.1) * 100)), int: 120 };
  }

  // tamaño de la escena; no cambia por cada cosa que se mueve, solo si crece o se achica de verdad
  let span = 0;
  function sceneSpan() {
    const now = floorFrame().max;
    if (now > span * 1.4 || now < span * 0.6) span = now;
    return span;
  }
  function aimPoint(id) {
    const o = app.sceneObjects.get(Number(id));
    if (!o || !o.mesh) return null;
    return o.mesh.isMesh && o.mesh.geometry ? frameOf(o.mesh).c : o.mesh.getWorldPosition(V());
  }

  function updBeam(p, e, c, box) {
    const mesh = e.mesh, f = frameOf(mesh), b = box || boxOf(mesh);
    if (box) {
      const size = box.getSize(V()).multiply(mesh.getWorldScale(V()));
      size.set(Math.abs(size.x), Math.abs(size.y), Math.abs(size.z));
      Object.assign(f, { c: box.getCenter(V()).applyMatrix4(mesh.matrixWorld), s: size, max: Math.max(size.x, size.y, size.z) || 1, mid: (size.x + size.y + size.z) / 3 || 1 });
    }
    const local = new THREE.Vector3(...DIRS[c.dir === 'auto' ? beamDirs(p, e, c, [b])[0] : c.dir]);
    if (c.flip) local.negate();
    const at = b.getCenter(V()).add(b.getSize(V()).multiplyScalar(0.5 * c.bo / 100).multiply(local)).applyMatrix4(mesh.matrixWorld);
    const dir = local.clone().applyQuaternion(f.q).normalize();
    // siempre hacia otra pieza (o la camara), se mueva quien se mueva
    const goal = c.aim === 'cam' ? app.camera().getWorldPosition(V()) : c.aim ? aimPoint(c.aim) : null;
    if (goal && goal.distanceToSquared(f.c) > 1e-6) {
      dir.copy(goal).sub(f.c).normalize();
      if (c.flip) dir.negate();
      const inside = dir.clone().applyQuaternion(f.q.clone().invert());
      const out = Math.min(...['x', 'y', 'z'].map(k => Math.abs(inside[k]) > 1e-6 ? f.s[k] / 2 / Math.abs(inside[k]) : Infinity));
      at.copy(f.c).addScaledVector(dir, out * c.bo / 100);
    }
    p.beamAt = at.clone();
    const laser = c.style === 'laser';
    const n = 1;
    const len = Math.max(f.mid, sceneSpan() * (laser ? 0.04 : 0.1)) * c.len / 100; // un foco chico en una escena grande tambien llega lejos
    const thin = Math.min(f.s.x, f.s.z, f.s.y);
    const mouth = Math.max(f.mid * 0.008, thin * (laser ? 0.04 : 0.3) * c.bw0 / 30);
    const far = laser ? mouth * 0.6 : mouth + Math.tan(c.angle * Math.PI / 180) * len;
    const key = [laser, len.toFixed(1), mouth.toFixed(3), far.toFixed(1), c.lit].join();
    if (p.beamKey !== key) {
      drop(p.beam); drop(p.spot);
      p.beamKey = key;
      // cilindro que arranca en el origen y crece hacia +Y; uv.y = 1 en la boca
      const cone = (r0, r1) => {
        const g = new THREE.CylinderGeometry(r1, r0, len, 40, 1, true);
        g.translate(0, len / 2, 0);
        const uv = g.attributes.uv;
        for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
        return g;
      };
      const group = new THREE.Group();
      for (let i = 0; i < n; i++) {
        const ray = new THREE.Group();
        ray.add(new THREE.Mesh(cone(mouth, far), beamMat()));
        if (laser) ray.add(new THREE.Mesh(cone(mouth * 3.2, far * 3.2), beamMat()));
        group.add(ray);
      }
      p.beam = add(group);
      p.spot = null;
      if (c.lit) {
        p.spot = new THREE.SpotLight(0xffffff, 0, 0, 0.3, 0.6, 0);
        fxGroup.add(p.spot, p.spot.target);
      }
    }
    const k = c.int / 100 * beatOf(c);
    p.beam.position.copy(at);
    p.beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    const side = new THREE.Vector3(Math.abs(dir.z) > 0.9 ? 1 : 0, 0, Math.abs(dir.z) > 0.9 ? 0 : 1);
    p.beam.children.forEach((ray, i) => {
      const a = n > 1 ? (i / (n - 1) - 0.5) * c.spread * Math.PI / 180 : 0;
      ray.quaternion.setFromAxisAngle(side, a);
      ray.visible = !c.bfo;
      ray.children.forEach((m, j) => {
        const u = m.material.uniforms;
        if (!laser) m.material.blendDst = THREE.OneMinusSrcAlphaFactor; // sobre un piso claro no se quema
        u.col.value.set(c.color);
        coreColor(c.temp, u.core.value);
        u.sharp.value = laser ? 1.5 : 3;
        u.k.value = (laser ? k * (j ? 0.22 * c.bgl / 100 : 1.1) : k * 0.75 * (c.share || 1)) * (laser && showOf() ? 0.6 : 1);
        u.hot.value = laser && j ? 0 : c.heat / 100;
        u.smoke.value = c.smoke / 100;
        u.t.value = clock;
      });
    });
    // con humo, el haz suave se dibuja como luz de verdad en el aire
    if (volOf() && !laser) {
      const angle = Math.max(0.02, c.angle * Math.PI / 180), start = mouth / Math.tan(angle);
      p.vol = { id: volId(p), cone: true, pos: at.clone().addScaledVector(dir, -start), dir: dir.clone(), start, len: len + start, angle, soft: 0.45, color: c.color, k, skip: [mesh] };
      p.beam.visible = false;
    } else p.beam.visible = true;
    updFan(p, e, c, at, dir, len, Math.max(f.mid * 0.008, thin * 0.02));
    if (p.spot) {
      p.spot.color.set(c.color);
      p.spot.position.copy(at);
      p.spot.target.position.copy(at).add(dir);
      p.spot.angle = Math.min(1.4, Math.max(0.03, (laser ? 2 : c.angle) * Math.PI / 180 + (c.bfn ? c.bfa * Math.PI / 360 : 0)));
      p.spot.distance = Math.max(len * 2.5, sceneSpan() * 3); // alumbra mas alla de donde el haz se deja de ver
      p.spot.intensity = 2.5 * (k > 1 ? Math.pow(k, 0.7) : k);
    }
  }

  // --- rayos (tambien por dentro de un tubo)
  const stick = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true);
  function sticks(max) {
    const m = new THREE.InstancedMesh(stick, solidMat(), max);
    m.userData.shared = false;
    m.frustumCulled = false;
    m.count = 0;
    const group = new THREE.Group();
    group.add(m);
    const g = m.geometry = stick.clone();
    g.userData.own = true;
    return { group, m };
  }
  const UP = new THREE.Vector3(0, 1, 0), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), D = new THREE.Vector3(), mid = new THREE.Vector3(), tmpColor = new THREE.Color();
  function segment(m, a, b, r, col) {
    if (m.count >= m.instanceMatrix.count) return;
    D.subVectors(b, a);
    const len = D.length();
    if (len < 1e-6) return;
    Q.setFromUnitVectors(UP, D.divideScalar(len));
    M.compose(mid.addVectors(a, b).multiplyScalar(0.5), Q, S.set(r, len * 1.04, r));
    m.setMatrixAt(m.count, M);
    m.setColorAt(m.count, col);
    m.count++;
  }
  // at(u) = punto del recorrido (0..1); quiebres que cambian 14 veces por segundo
  function zigzag(m, at, o) {
    const step = Math.floor(clock * 14) + o.seed * 977;
    const SEG = 22;
    const length = at(0).distanceTo(at(0.5)) + at(0.5).distanceTo(at(1));
    const amp = Math.min(length * 0.07, o.amp) * o.jag;
    const col = tmpColor.set(o.color).clone(), soft = col.clone().multiplyScalar(0.35);
    const heatK = o.heat == null ? 0.6 : o.heat, white = col.clone().lerp(coreColor(o.temp), heatK), branch = o.branch == null ? 1 : o.branch;
    for (let t = 0; t < o.threads; t++) {
      let prev = null;
      for (let i = 0; i <= SEG; i++) {
        const u = i / SEG, envelope = Math.sin(Math.PI * u) * 0.85 + 0.15;
        const k = step + t * 53 + i;
        const p = at(u).add(new THREE.Vector3(hash(k) - 0.5, hash(k + 17.1) - 0.5, hash(k + 41.7) - 0.5).multiplyScalar(2 * amp * envelope));
        if (prev) {
          segment(m, prev, p, o.r * (t ? 0.45 : 1), t ? col : white);
          if (!t) { segment(m, prev, p, o.r * 3, soft); if (heatK > 0.3) segment(m, prev, p, o.r * 0.5, white); }
          if (branch > 0 && i % 7 === 3) {
            const tip = p.clone().add(new THREE.Vector3(hash(k + 3) - 0.5, hash(k + 5) - 0.5, hash(k + 9) - 0.5).multiplyScalar(amp * 3 * branch));
            const half = p.clone().lerp(tip, 0.5).add(new THREE.Vector3(hash(k + 13) - 0.5, hash(k + 15) - 0.5, hash(k + 19) - 0.5).multiplyScalar(amp * branch));
            segment(m, p, half, o.r * 0.4, col);
            segment(m, half, tip, o.r * 0.22, col);
          }
        }
        prev = p;
      }
    }
  }
  // Recorrido por dentro de una pieza: su curva si la tiene, o su eje mas largo
  function pathInside(e) {
    const mesh = e.mesh, b = boxOf(mesh), size = b.getSize(V()), center = b.getCenter(V());
    const curve = app.pathOf(e);
    const ws = mesh.getWorldScale(V());
    const dims = [Math.abs(size.x * ws.x), Math.abs(size.y * ws.y), Math.abs(size.z * ws.z)];
    const long = dims.indexOf(Math.max(...dims));
    if (curve && curve.length > 1) {
      const world = curve.map(p => p.clone().applyMatrix4(mesh.matrixWorld));
      const avgScale = (Math.abs(ws.x) + Math.abs(ws.y) + Math.abs(ws.z)) / 3 || 1;
      const rFromApp = (app.radiusOf(e) || 0) * avgScale;
      const radius = Math.max(0.01, Math.min(...dims) * 0.35);
      return { radius: rFromApp > 0 ? Math.min(radius, rFromApp) : radius, points: world };
    }
    const a = center.clone(), z = center.clone();
    const axis = 'xyz'[long];
    a[axis] -= size[axis] / 2;
    z[axis] += size[axis] / 2;
    a.applyMatrix4(mesh.matrixWorld);
    z.applyMatrix4(mesh.matrixWorld);
    const others = dims.filter((_, i) => i !== long);
    return { radius: Math.max(0.01, Math.min(...others) * 0.36), points: [a, z] };
  }
  function sampler(points) {
    const d = [0];
    for (let i = 1; i < points.length; i++) d.push(d[i - 1] + points[i].distanceTo(points[i - 1]));
    const total = d[d.length - 1] || 1;
    return u => {
      const s = Math.max(0, Math.min(1, u)) * total;
      let i = 1;
      while (i < points.length - 1 && d[i] < s) i++;
      return points[i - 1].clone().lerp(points[i], (s - d[i - 1]) / ((d[i] - d[i - 1]) || 1));
    };
  }
  function updBolt(p, e, c) {
    const other = c.to && app.sceneObjects.get(Number(c.to));
    let at, amp;
    if (other && usable(other)) {
      const a = frameOf(e.mesh), b = frameOf(other.mesh);
      at = u => a.c.clone().lerp(b.c, u);
      amp = Math.min(a.mid, b.mid) * 0.5;
    } else {
      const path = pathInside(e);
      at = sampler(path.points);
      // sin destino: salta entre sus dos puntas, por fuera de la pieza
      const lift = new THREE.Vector3(0, frameOf(e.mesh).s.y * 0.5 + path.radius, 0);
      const base = at;
      at = u => base(u).addScaledVector(lift, Math.sin(Math.PI * u) * 1.6);
      amp = frameOf(e.mesh).mid * 0.3;
    }
    if (!p.bolt) { const s = sticks(600); p.bolt = add(s.group); p.boltMesh = s.m; }
    const k = beatOf(c);
    p.bolt.visible = k > 0.12;
    const m = p.boltMesh;
    m.count = 0;
    zigzag(m, at, { seed: e.id, color: c.color, threads: Math.round(c.threads), jag: c.jag / 100, amp, heat: c.heat / 100, temp: c.temp, branch: c.branch / 100, r: frameOf(e.mesh).mid * 0.012 * c.width / 100 * Math.min(1.6, k) });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    // chispas en las puntas y luz que deja alrededor
    const n = Math.round(c.sparks) * 2;
    if (p.sparks && p.sparks.userData.n !== n) { drop(p.sparks); p.sparks = null; }
    if (n && !p.sparks) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      g.setAttribute('col', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      g.setAttribute('s', new THREE.BufferAttribute(Float32Array.from({ length: n }, (_, i) => 0.4 + hash(i + 3)), 1));
      const pts = new THREE.Points(g, dotMat());
      pts.frustumCulled = false;
      pts.userData.n = n;
      p.sparks = add(pts);
    }
    if (p.sparks) {
      p.sparks.visible = p.bolt.visible;
      const pos = p.sparks.geometry.attributes.position, colors = p.sparks.geometry.attributes.col, tint = new THREE.Color(c.color);
      const size = frameOf(e.mesh).mid, ends = [at(0), at(1)];
      for (let i = 0; i < n; i++) {
        const life = (clock * (1.5 + hash(i)) + hash(i + 7)) % 1, turn = Math.floor(clock * (1.5 + hash(i)) + hash(i + 7));
        const d = new THREE.Vector3(hash(i + turn) - 0.5, hash(i + turn * 3 + 1) - 0.5, hash(i + turn * 5 + 2) - 0.5).normalize().multiplyScalar(size * 0.45 * life);
        const q = ends[i % 2].clone().add(d);
        pos.setXYZ(i, q.x, q.y - size * 0.2 * life * life, q.z);
        colors.setXYZ(i, tint.r, tint.g, tint.b);
      }
      pos.needsUpdate = colors.needsUpdate = true;
      const u = p.sparks.material.uniforms;
      u.k.value = 0.9; u.size.value = size * 0.05; u.scale.value = renderer.domElement.height / 2;
      u.hot.value = c.heat / 100; coreColor(c.temp, u.core.value);
    }
    if (c.around > 0) {
      if (!p.boltLight) { p.boltLight = new THREE.PointLight(0xffffff, 0, 0, 0); fxGroup.add(p.boltLight); }
      p.boltLight.position.copy(at(0.5));
      p.boltLight.color.set(c.color);
      p.boltLight.distance = at(0).distanceTo(at(1)) * 1.5 + frameOf(e.mesh).mid;
      p.boltLight.intensity = p.bolt.visible ? c.around / 100 * 1.2 * k * (0.7 + 0.3 * hash(Math.floor(clock * 14))) : 0;
    } else if (p.boltLight) { fxGroup.remove(p.boltLight); p.boltLight = null; }
  }

  // --- por dentro de un tubo
  const flowMat = () => new THREE.ShaderMaterial(additive({
    uniforms: { c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() }, core: { value: new THREE.Color() }, hot: { value: 0 }, rad: { value: 0 }, waves: { value: 3 }, base: { value: 1 }, t: { value: 0 }, k: { value: 1 }, lava: { value: 1 }, len: { value: 1 }, uPass: glowPass },
    vertexShader: 'uniform float rad, waves, t; varying vec2 vUv; varying vec3 vN, vV; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position + normal * rad * 0.22 * sin(uv.x * waves * 6.2831853 - t * 2.0),1.0); vN = normalize(normalMatrix * normal); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `uniform vec3 c1, c2, core; uniform float t, k, lava, len, hot, base, uPass; varying vec2 vUv; varying vec3 vN, vV; ${NOISE}
      void main(){
        float x = vUv.x * len - t, y = vUv.y * 6.2831853;
        vec2 q = vec2(x, sin(y) * 1.6 + cos(y) * 1.1);
        float n = noise(q * 1.3) * 0.6 + noise(q * 3.1 + 7.0) * 0.4;
        vec3 col; float a;
        if (lava > 0.5) { float crack = smoothstep(0.38, 0.72, n); col = mix(c1, c2, crack); a = 0.55 + 0.45 * crack; }
        else { float wave = 0.5 + 0.5 * sin(x * 4.0 + n * 5.0); col = mix(c1, c2, wave * wave); a = 0.5 + 0.35 * n; }
        float h = clamp(hot * pow(abs(dot(normalize(vN), normalize(vV))), 3.0) * (0.55 + 0.7 * n), 0.0, 1.0);
        gl_FragColor = vec4(mix(col, core, h), a * k * base * mix(1.0, 0.55, uPass) * (1.0 + 0.8 * h));
        #include <colorspace_fragment>
      }`
  }));
  const dotMat = () => new THREE.ShaderMaterial(additive({
    uniforms: { k: { value: 1 }, size: { value: 1 }, scale: { value: 500 }, hot: { value: 0.6 }, core: { value: new THREE.Color(1, 1, 1) }, uPass: glowPass },
    vertexShader: 'attribute vec3 col; attribute float s; varying vec3 vC; uniform float size, scale; void main(){ vC = col; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * mv; float persp = projectionMatrix[3][3] > 0.5 ? 1.0 : 1.0 / max(1.0, -mv.z); gl_PointSize = clamp(size * s * scale * persp * projectionMatrix[1][1], 1.0, 256.0); }',
    fragmentShader: 'uniform float k, hot, uPass; uniform vec3 core; varying vec3 vC; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard; gl_FragColor = vec4(mix(vC, core, clamp(pow(1.0 - d, 1.6) * hot * 1.6, 0.0, 1.0)), (1.0 - d * d) * k);\n#include <colorspace_fragment>\n }'
  }));
  function updFlow(p, e, c, dt) {
    const path = pathInside(e), at = sampler(path.points);
    const k = beatOf(c);
    const radius = path.radius * c.size / 100;
    const length = path.points.reduce((s, pt, i) => i ? s + pt.distanceTo(path.points[i - 1]) : 0, 0);
    p.flowT = (p.flowT || 0) + dt * c.speed / 100 * (c.mm ? 0.3 + k : 1);
    const ends = [path.points[0], path.points[path.points.length - 1]].map(v => v.toArray().map(n => n.toFixed(1)).join());
    const key = [c.kind, radius.toFixed(2), length.toFixed(1), Math.round(c.count), ends, path.points.length, Math.round(c.bolts)].join();
    if (p.flowKey !== key) {
      drop(p.flow);
      p.flowKey = key;
      if (c.kind === 'particles') {
        const n = Math.round(c.count), g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
        g.setAttribute('col', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
        g.setAttribute('s', new THREE.BufferAttribute(Float32Array.from({ length: n }, (_, i) => 0.45 + hash(i + 3) * 0.9), 1));
        const pts = new THREE.Points(g, dotMat());
        pts.frustumCulled = false;
        p.flow = add(pts);
      } else if (c.kind === 'bolt') {
        const s = sticks(2000);
        p.flow = add(s.group);
        p.flowMesh = s.m;
      } else {
        const pts = Array.from({ length: 48 }, (_, i) => at(i / 47));
        const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
        const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 96, radius, 14, false), flowMat());
        const group = new THREE.Group();
        group.add(tube);
        p.flow = add(group);
      }
    }
    if (c.kind === 'particles') {
      const g = p.flow.geometry, pos = g.attributes.position, col = g.attributes.col;
      const a = new THREE.Color(c.color), b = new THREE.Color(c.color2), mix = new THREE.Color();
      const first = at(0), lastPt = at(1), axis = lastPt.clone().sub(first).normalize();
      const s1 = new THREE.Vector3(Math.abs(axis.y) > 0.9 ? 1 : 0, Math.abs(axis.y) > 0.9 ? 0 : 1, 0).cross(axis).normalize(), s2 = axis.clone().cross(s1);
      for (let i = 0; i < pos.count; i++) {
        const u = ((hash(i) + p.flowT * 0.25 * (0.7 + hash(i + 9) * 0.6)) % 1 + 1) % 1;
        const ang = hash(i + 1) * 6.283 + clock * (hash(i + 2) - 0.5), r = Math.sqrt(hash(i + 4)) * radius * 0.85;
        const wave = Math.sin(u * 14 - clock * 3 + i) * c.wob / 100 * radius * 0.6;
        const q = at(u).addScaledVector(s1, Math.cos(ang) * r + wave).addScaledVector(s2, Math.sin(ang) * r);
        pos.setXYZ(i, q.x, q.y, q.z);
        mix.copy(a).lerp(b, u);
        col.setXYZ(i, mix.r, mix.g, mix.b);
      }
      pos.needsUpdate = col.needsUpdate = true;
      p.flow.material.uniforms.k.value = Math.min(1, k * 0.85 * c.bright / 100);
      p.flow.material.uniforms.size.value = radius * 0.22 * c.dot / 100;
      p.flow.material.uniforms.hot.value = c.heat / 100;
      coreColor(c.temp, p.flow.material.uniforms.core.value);
      p.flow.material.uniforms.scale.value = renderer.domElement.height / 2;
    } else if (c.kind === 'bolt') {
      const m = p.flowMesh;
      m.count = 0;
      for (let j = 0; j < Math.round(c.bolts); j++) zigzag(m, at, { seed: e.id + j * 7, color: j % 2 ? c.color2 : c.color, threads: 2, jag: c.jag / 100, heat: c.heat / 100, temp: c.temp, amp: radius * 0.8, r: radius * 0.06 * Math.min(1.6, k * c.bright / 100) });
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    } else {
      const u = p.flow.children[0].material.uniforms;
      u.c1.value.set(c.color); u.c2.value.set(c.color2);
      u.hot.value = c.heat / 100; coreColor(c.temp, u.core.value);
      const lava = c.kind === 'lava';
      u.rad.value = lava ? radius : 0;
      u.waves.value = c.lvwv;
      u.base.value = lava ? c.lvb / 100 : 1;
      u.lava.value = c.kind === 'lava' ? 1 : 0;
      u.len.value = Math.max(1, length / Math.max(0.1, radius * 4));
      u.t.value = p.flowT * (c.kind === 'lava' ? 0.5 : 1.6);
      u.k.value = Math.min(1.8, k * c.bright / 100);
    }
  }

  // gotas de lava (y las particulas que se quieran mantener)
  const blobGeo = new THREE.SphereGeometry(1, 20, 14);
  function updLava(p, e, c, dt) {
    const lava = c.kind === 'lava';
    const n = lava ? Math.round(c.lvn) : 0, keep = lava ? Math.round(c.count * c.lvmix / 100) : 0;
    if (p.blobs && p.blobs.userData.n !== n) { drop(p.blobs); p.blobs = null; }
    if (n && !p.blobs) {
      const group = new THREE.Group(), mat = () => hotBlob();
      for (let i = 0; i < n; i++) group.add(new THREE.Mesh(blobGeo.clone(), mat()));
      group.userData.n = n;
      p.blobs = add(group);
    }
    if (p.blobs) {
      const path = pathInside(e), at = sampler(path.points), radius = path.radius * c.size / 100;
      const k = beatOf(c);
      p.lavaT = (p.lavaT || 0) + dt * c.lvsp / 100 * (c.mm ? 0.3 + k : 1);
      p.blobs.children.forEach((m, i) => {
        const u = ((hash(i + 2) + p.lavaT * 0.2 * (0.6 + hash(i + 8) * 0.8)) % 1 + 1) % 1;
        const tangent = at(Math.min(1, u + 0.01)).sub(at(Math.max(0, u - 0.01))).normalize();
        const r = radius * c.lvsz / 100 * (0.6 + 0.8 * hash(i + 4)) * Math.sin(Math.PI * Math.min(0.95, Math.max(0.05, u)));
        m.position.copy(at(u));
        m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tangent);
        m.scale.set(r, r * (1 + c.lvst / 100 * (0.7 + 0.3 * Math.sin(clock * 2 + i))), r);
        const uni = m.material.uniforms;
        uni.col.value.set(c.color);
        uni.core.value.set(c.color2).lerp(coreColor(c.temp), c.heat / 100 * 0.6);
        uni.k.value = Math.min(1.8, k * c.bright / 100);
      });
    }
    if (!keep) { if (p.keep) { drop(p.keep); if (p.keepState) p.keepState = null; p.keep = null; } return; }
    p.keepState = p.keepState || {};
    updFlow(p.keepState, e, { ...c, kind: 'particles', count: keep }, dt);
    p.keep = p.keepState.flow;
  }
  const hotBlob = () => new THREE.ShaderMaterial(additive({
    uniforms: { col: { value: new THREE.Color() }, core: { value: new THREE.Color() }, k: { value: 1 }, uPass: glowPass },
    vertexShader: 'varying vec3 vN, vV; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform vec3 col, core; uniform float k, uPass; varying vec3 vN, vV; void main(){ float f = abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(mix(col, core, pow(f, 3.0)), pow(f, 1.3) * k * mix(1.0, 0.6, uPass));\n#include <colorspace_fragment>\n }'
  }));

  // ---------------- piso, neblina ----------------
  let floor = { box: null, at: 0 };
  function extent() {
    const now = performance.now();
    if (floor.box && now - floor.at < 700) return floor.box;
    floor.at = now;
    const box = new THREE.Box3(), one = new THREE.Box3();
    app.sceneObjects.forEach(e => {
      if (!usable(e)) return;
      one.copy(boxOf(e.mesh)).applyMatrix4(e.mesh.matrixWorld);
      box.union(one);
    });
    if (box.isEmpty()) box.set(new THREE.Vector3(-200, 0, -200), new THREE.Vector3(200, 200, 200));
    return (floor.box = box);
  }
  function floorFrame() {
    const b = extent(), c = b.getCenter(V()), s = b.getSize(V());
    const lift = ambOf()?.floorY || 0;
    return { x: c.x, y: b.min.y + lift / 100 * Math.max(s.y, 100) * 0.5, z: c.z, size: Math.max(s.x, s.z, s.y, 100) * 2.2, max: Math.max(s.x, s.y, s.z, 100) };
  }
  const ambOf = () => env.amb && env.amb.on ? merged(ENV_FX.amb, env.amb) : null;
  let headLight = null;
  // Entorno y luz mientras se dibuja. Devuelve como deshacerlo
  function ambient(camera) {
    const a = ambOf();
    if (headLight) headLight.intensity = 0;
    if (!a || camera.isOrthographicCamera) return () => {};
    const undo = [];
    scene.children.forEach(o => {
      if (!o.isLight) return;
      const power = o.intensity;
      o.intensity = power * a.light / 100;
      undo.push(() => { o.intensity = power; });
    });
    if (a.head && !headLight) {
      headLight = new THREE.DirectionalLight(0xffffff, 0);
      fxGroup.add(headLight, headLight.target);
    }
    if (headLight) {
      headLight.intensity = a.head / 100 * 1.5;
      headLight.position.copy(camera.position);
      camera.getWorldDirection(headLight.target.position).multiplyScalar(100).add(camera.position);
      headLight.updateMatrixWorld();
      headLight.target.updateMatrixWorld();
    }
    const envI = scene.environmentIntensity;
    scene.environmentIntensity = envI * a.envI / 100;
    undo.push(() => { scene.environmentIntensity = envI; });
    if (scene.environmentRotation) {
      const y = scene.environmentRotation.y;
      scene.environmentRotation.y = a.envRot * Math.PI / 180;
      undo.push(() => { scene.environmentRotation.y = y; });
    }
    app.backdrop().forEach(o => {
      if (!o.material || !o.material.isShadowMaterial) return;
      const op = o.material.opacity;
      o.material.opacity = a.shadow / 100;
      undo.push(() => { o.material.opacity = op; });
    });
    return () => undo.reverse().forEach(f => f());
  }
  // ---------------- vista de show ----------------
  // Mientras no se toque "Sala a oscuras", la decide el ambiente de 💡 Luz: Normal y
  // Noche van a oscuras (como un show); los demas se ven con su luz.
  const showSaved = () => ({ dark: ['clasico', 'noche'].includes(app.look()) ? 85 : 0, ...env.show });
  const showOf = () => env.show && env.show.on ? merged(ENV_FX.show, showSaved()) : null;
  // largo del pasillo: cuanto se corre cada copia y cuantas hay
  function hallOf() {
    const sw = showOf(), n = sw ? Math.round(sw.hall) : 1;
    if (n < 2) return { n: 1, step: 0 };
    const s = extent().getSize(V());
    return { n, step: Math.max(s.z, s.x * 0.5, 50) * sw.gap / 100 * 1.05 };
  }
  let wet = null, disco = null;
  // El piso que refleja es solo espejo: la mancha de luz de cada haz se le suma aparte
  let pool = null;
  const POOLS = 6;
  function updPools(on) {
    const spots = [];
    if (on) parts.forEach(p => [p, ...(p.blocks || [])].forEach(q => { if (q.spot && q.spot.intensity > 0) spots.push(q.spot); }));
    if (!spots.length) { if (pool) pool.visible = false; return; }
    if (!pool) {
      const list = make => Array.from({ length: POOLS }, make);
      pool = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial(additive({
        uniforms: { n: { value: 0 }, pos: { value: list(V) }, dir: { value: list(V) }, col: { value: list(V) }, cone: { value: list(() => new THREE.Vector2()) } },
        vertexShader: 'varying vec3 vW; varying vec2 vP; void main(){ vP = uv - 0.5; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
        fragmentShader: `uniform int n; uniform vec3 pos[${POOLS}], dir[${POOLS}], col[${POOLS}]; uniform vec2 cone[${POOLS}]; varying vec3 vW; varying vec2 vP;
          void main(){
            vec3 sum = vec3(0.0);
            for (int i = 0; i < ${POOLS}; i++) {
              if (i >= n) break;
              vec3 l = vW - pos[i]; float d = length(l); l /= max(d, 1e-4);
              float x = d / cone[i].y, far = clamp(1.0 - x * x * x * x, 0.0, 1.0);
              sum += col[i] * smoothstep(cone[i].x, mix(cone[i].x, 1.0, 0.7), dot(l, dir[i])) * far * far * (0.3 + 0.7 * max(-l.y, 0.0)) * step(l.y, 0.0);
            }
            sum = sum / (1.0 + max(sum.r, max(sum.g, sum.b)) * 0.55);
            gl_FragColor = vec4(sum, 1.0 - smoothstep(0.3, 0.5, length(vP)));
            #include <colorspace_fragment>
          }`
      })));
      pool.rotation.x = -Math.PI / 2;
      pool.renderOrder = 3;
      pool.raycast = () => {};
      fxGroup.add(pool);
    }
    const f = floorFrame(), u = pool.material.uniforms;
    pool.visible = !app.camera().isOrthographicCamera;
    pool.position.set(f.x, f.y + f.max * 0.0018, f.z);
    pool.scale.set(f.size, f.size, 1);
    spots.sort((a, b) => b.intensity - a.intensity);
    u.n.value = Math.min(POOLS, spots.length);
    spots.slice(0, POOLS).forEach((l, i) => {
      u.pos.value[i].copy(l.position);
      u.dir.value[i].copy(l.target.position).sub(l.position).normalize();
      u.col.value[i].set(l.color.r, l.color.g, l.color.b).multiplyScalar(l.intensity * 0.16);
      u.cone.value[i].set(Math.cos(l.angle), l.distance);
    });
  }

  function updFloor() {
    const sw = showOf();
    const w = env.wet && env.wet.on ? merged(ENV_FX.wet, env.wet) : sw && sw.floor ? { str: 85 } : null;
    const d = env.disco && env.disco.on ? merged(ENV_FX.disco, env.disco) : null;
    if (w) {
      if (!wet) {
        const shader = {
          name: 'PisoMojado',
          uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, str: { value: 0.5 } },
          vertexShader: 'uniform mat4 textureMatrix; varying vec4 vUv; varying vec2 vP; void main(){ vUv = textureMatrix * vec4(position,1.0); vP = uv - 0.5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
          fragmentShader: 'uniform sampler2D tDiffuse; uniform float str; varying vec4 vUv; varying vec2 vP; void main(){ vec2 uv = vUv.xy / vUv.w; vec2 px = vec2(0.0025, 0.004); vec3 c = texture2D(tDiffuse, uv).rgb * 0.4; c += texture2D(tDiffuse, uv + px).rgb * 0.15; c += texture2D(tDiffuse, uv - px).rgb * 0.15; c += texture2D(tDiffuse, uv + vec2(px.x, -px.y)).rgb * 0.15; c += texture2D(tDiffuse, uv - vec2(px.x, -px.y)).rgb * 0.15; float edge = 1.0 - smoothstep(0.3, 0.5, length(vP)); gl_FragColor = vec4(c, str * edge);\n#include <colorspace_fragment>\n }'
        };
        wet = new Reflector(new THREE.PlaneGeometry(1, 1), { textureWidth: 768, textureHeight: 768, shader, clipBias: 0.003 });
        wet.material.transparent = true;
        wet.material.depthWrite = false;
        wet.rotation.x = -Math.PI / 2;
        wet.renderOrder = 2;
        wet.raycast = () => {};
        const reflect = wet.onBeforeRender;
        wet.onBeforeRender = function (r, sc, cam) {
          if (glowPass.value || cam.isOrthographicCamera) return;
          const marks = app.marks().filter(o => o && o.visible);
          marks.forEach(o => { o.visible = false; });
          try { reflect.apply(this, arguments); } finally { marks.forEach(o => { o.visible = true; }); }
        };
        fxGroup.add(wet);
      }
      const f = floorFrame();
      wet.visible = !app.camera().isOrthographicCamera;
      const h = hallOf(), long = h.step * (h.n - 1);
      wet.position.set(f.x, f.y + f.max * 0.0012, f.z - long / 2);
      wet.scale.set(f.size, f.size + long, 1);
      wet.material.uniforms.str.value = w.str / 100;
    } else if (wet) {
      fxGroup.remove(wet); wet.geometry.dispose(); wet.dispose(); wet = null;
    }
    updPools(w);
    if (d) {
      if (!disco) {
        const mat = new THREE.ShaderMaterial({
          transparent: true,
          uniforms: { t: { value: 0 }, tiles: { value: 14 }, pal: { value: 0 }, one: { value: new THREE.Color() }, k: { value: 1 }, uPass: glowPass },
          vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
          fragmentShader: `uniform float t, tiles, pal, k, uPass; uniform vec3 one; varying vec2 vUv; ${NOISE}
            vec3 hue(float h){ return clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0); }
            void main(){
              vec2 p = vUv * tiles, cell = floor(p), f = fract(p);
              float r = h21(cell), phase = floor(t * (0.6 + r) + r * 7.0);
              float pick = h21(cell + phase);
              vec3 col = pal < 0.5 ? hue(pick) : pal < 1.5 ? (pick < 0.5 ? vec3(1.0, 0.03, 0.66) : vec3(0.02, 0.8, 1.0)) : pal < 2.5 ? mix(vec3(1.0, 0.1, 0.02), vec3(1.0, 0.75, 0.05), pick) : one;
              float on = 0.2 + 0.8 * step(0.45, h21(cell * 1.7 + phase));
              float gap = step(0.05, f.x) * step(0.05, f.y) * step(f.x, 0.95) * step(f.y, 0.95);
              float edge = 1.0 - smoothstep(0.38, 0.5, length(vUv - 0.5));
              vec3 c = mix(vec3(0.006), col * on * k * 0.6 * mix(1.0, 0.18, uPass), gap);
              gl_FragColor = vec4(c, edge);
              #include <colorspace_fragment>
            }`
        });
        disco = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
        disco.rotation.x = -Math.PI / 2;
        disco.raycast = () => {};
        disco.userData.fxGlow = true;
        fxGroup.add(disco);
      }
      const f = floorFrame(), u = disco.material.uniforms;
      disco.position.set(f.x, f.y + f.max * 0.0006, f.z);
      disco.scale.set(f.size * 0.8, f.size * 0.8, 1);
      u.t.value = clock * d.speed / 100;
      u.tiles.value = d.tiles;
      u.pal.value = ['rainbow', 'neon', 'warm', 'one'].indexOf(d.pal);
      u.one.value.set(d.color);
      u.k.value = d.bright / 100 * beatOf(d);
      if (wet) wet.material.uniforms.str.value *= 0.6;
    } else if (disco) {
      fxGroup.remove(disco); disco.geometry.dispose(); disco.material.dispose(); disco = null;
    }
  }
  // humo de color a ras de piso
  let smoke = null, puff = null;
  function puffTexture() {
    if (puff) return puff;
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    for (let i = 0; i < 60; i++) {
      const a = hash(i) * Math.PI * 2, r = Math.sqrt(hash(i + 7)) * 34, x = 64 + Math.cos(a) * r, y = 64 + Math.sin(a) * r, size = 10 + hash(i + 19) * 20;
      const fill = g.createRadialGradient(x, y, 0, x, y, size);
      fill.addColorStop(0, 'rgba(255,255,255,0.16)');
      fill.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = fill;
      g.fillRect(0, 0, 128, 128);
    }
    return (puff = new THREE.CanvasTexture(c));
  }
  function updSmoke() {
    const sw = showOf();
    if (!sw || !sw.smoke) { if (smoke) smoke.visible = false; return; }
    if (!smoke) {
      smoke = new THREE.Group();
      for (let i = 0; i < 90; i++) {
        const s = new THREE.Sprite(new THREE.SpriteMaterial(additive({ map: puffTexture() })));
        s.raycast = () => {};
        smoke.add(s);
      }
      fxGroup.add(smoke);
    }
    smoke.visible = true;
    const b = extent(), c = b.getCenter(V()), size = b.getSize(V()), h = hallOf();
    const long = size.z + h.step * (h.n - 1), unit = Math.max(size.x, size.y, 100);
    smoke.children.forEach((s, i) => {
      // en dos orillas, derivando despacio
      const side = i % 2 ? 1 : -1;
      const along = (hash(i + 3) + clock * 0.012 * (0.5 + hash(i + 5))) % 1;
      s.position.set(c.x + side * (size.x * 0.5 + unit * 0.2 * hash(i + 11) - unit * 0.08) + Math.sin(clock * 0.3 + i) * unit * 0.04,
        b.min.y + unit * (0.04 + 0.1 * hash(i + 13)), b.max.z - along * long);
      const k = unit * (0.3 + 0.3 * hash(i + 17));
      s.scale.set(k, k * 0.6, 1);
      s.material.color.set(sw.smokeColor);
      s.material.opacity = sw.smoke / 100 * 0.2;
      s.material.rotation = Math.sin(clock * 0.1 + i * 2.1) * 0.4;
    });
  }

  // pasillo: la escena repetida hacia el fondo, solo en la vista (mallas que comparten forma y material)
  const hall = new THREE.Group();
  fxGroup.add(hall);
  const copies = new Map(); // uuid + numero de copia -> malla
  function updHall() {
    const h = hallOf(), used = new Set();
    if (h.n > 1) {
      scene.updateMatrixWorld();
      const sources = [];
      app.sceneObjects.forEach(e => {
        const m = e.mesh;
        if (m && m.isMesh && m.material && !['spline', 'null'].includes(e.kind) && !app.isLightKind(e.kind) && e.visible !== false && shown(m)) sources.push(m);
      });
      const helpers = o => {
        if (!o.visible || o === hall || o === wet || o === pool || o === disco || o === smoke || o === axisLine) return;
        if (o.isMesh) sources.push(o);
        o.children.forEach(helpers);
      };
      fxGroup.children.forEach(helpers);
      sources.forEach(src => {
        for (let i = 1; i < h.n; i++) {
          const key = src.uuid + ':' + i;
          let c = copies.get(key);
          if (!c) {
            c = src.isInstancedMesh ? new THREE.InstancedMesh(src.geometry, src.material, 1) : new THREE.Mesh(src.geometry, src.material);
            c.matrixAutoUpdate = false;
            c.raycast = () => {};
            if (src.isInstancedMesh) c.frustumCulled = false;
            hall.add(c);
            copies.set(key, c);
          }
          c.geometry = src.geometry;
          c.material = src.material;
          if (src.isInstancedMesh) { c.instanceMatrix = src.instanceMatrix; c.instanceColor = src.instanceColor; c.count = src.count; }
          c.userData.fxGlow = !!src.userData.fxGlow;
          c.renderOrder = src.renderOrder;
          c.receiveShadow = src.receiveShadow;
          c.matrix.copy(src.matrixWorld);
          c.matrix.elements[14] -= h.step * i;
          c.matrixWorldNeedsUpdate = true;
          const g = glowing.get(src);
          if (g) glowing.set(c, { ...g, shine: 0 });
          used.add(key);
        }
      });
    }
    copies.forEach((c, key) => { if (!used.has(key)) { hall.remove(c); copies.delete(key); } });
  }

  // Sala a oscuras mientras se dibuja: baja las luces generales y deja lo que brilla. Devuelve como deshacerlo
  const night = new THREE.Color(0x010207), dimBack = new THREE.Color();
  function darken(camera) {
    const sw = showOf() || volOf();
    if (!sw || camera.isOrthographicCamera) return () => {};
    const undo = [], k = 1 - sw.dark / 100;
    scene.children.forEach(o => {
      if (!o.isLight) return;
      const power = o.intensity;
      o.intensity = power * k;
      undo.push(() => { o.intensity = power; });
    });
    // el fondo se apaga de a poco, junto con las luces
    const bg = scene.background, bgI = scene.backgroundIntensity, envI = scene.environmentIntensity;
    if (!bg || bg.isColor) scene.background = dimBack.copy(bg || night).lerp(night, 1 - k * k); // al ojo, asi baja parejo
    else scene.backgroundIntensity = bgI * k * k;
    scene.environmentIntensity = envI * (0.06 + 0.94 * k);
    undo.push(() => { scene.background = bg; scene.backgroundIntensity = bgI; scene.environmentIntensity = envI; });
    app.backdrop().forEach(o => {
      if (o.visible && o.material.isShadowMaterial) { // la sombra del suelo tambien se va de a poco
        const see = o.material.opacity;
        o.material.opacity = see * k;
        o.material.depthWrite = false; // que no tape el piso que refleja ni el humo
        undo.push(() => { o.material.opacity = see; o.material.depthWrite = true; });
      } else if (o.visible) { o.visible = false; undo.push(() => { o.visible = true; }); } });
    return () => undo.reverse().forEach(f => f());
  }
  let fog = null;
  function updFog(cam) {
    const c = env.fog && env.fog.on && !cam.isOrthographicCamera ? merged(ENV_FX.fog, env.fog) : null;
    if (!c) { if (fog && scene.fog === fog) scene.fog = null; return; }
    if (!fog) fog = new THREE.FogExp2(0, 0);
    fog.color.set(c.color);
    fog.density = c.density / 100 * 1.6 / Math.max(200, floorFrame().max * 1.6);
    scene.fog = fog;
  }

  // ---------------- cada cuadro ----------------
  function alive(c, key) {
    if (!(c && c[key] && c[key].on)) return null;
    const v = merged(PIECE_FX[key], c[key]);
    if (key === 'beam' && c[key].bfn === undefined && c[key].fan > 1) Object.assign(v, { bfn: c[key].fan, bfa: c[key].spread || 60, bfo: true });
    return v;
  }
  const glowing = new Map(); // mesh -> { color, core, k }
  // fixed = { t, dt }: el cuadro exacto de un video; sin eso, el reloj de la pantalla
  let step = 0;
  function tick(fixed) {
    const now = performance.now();
    filming = !!fixed;
    step = fixed ? fixed.dt : playing ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    if (fixed) clock = fixed.t; else clock += step;
    listen(fixed ? fixed.t : audio.el && !audio.el.paused ? audio.el.currentTime : null);
  }
  // Haces, luces, rayos... salen de donde esta la pieza YA movida
  function place() {
    glowing.clear();
    const seen = new Set();
    let updated = false;
    app.sceneObjects.forEach(e => {
      const fx = fxOf(e);
      if (!fx || !usable(e) || !shown(e.mesh)) return;
      const neon = alive(fx, 'neon'), light = alive(fx, 'light'), beam = alive(fx, 'beam'), bolt = alive(fx, 'bolt'), flow = alive(fx, 'flow');
      if (neon) glowing.set(e.mesh, { color: neon.color, core: neon.core / 100, temp: neon.temp, low: neon.low / 100, halo: neon.halo / 100, k: neon.int / 100 * beatOf(neon), shine: neon.shine / 100, reach: neon.reach / 100, mesh: e.mesh });
      if (!(light || beam || bolt || flow)) return;
      if (!updated) { scene.updateMatrixWorld(); updated = true; }
      seen.add(e.id);
      let p = parts.get(e.id);
      if (!p) parts.set(e.id, p = {});
      p.vol = null;
      p.blocks?.forEach(b => { b.vol = null; });
      if (light) updLight(p, e, light); else if (p.light) { fxGroup.remove(p.light); drop(p.sprite); drop(p.hotSprite); drop(p.ball); drop(p.lens); p.light = p.sprite = p.hotSprite = p.ball = p.lens = null; }
      if (beam) beams(p, e, beam); else if (p.beam || p.blocks) dropBeam(p);
      if (bolt) updBolt(p, e, bolt); else if (p.bolt) { drop(p.bolt); drop(p.sparks); if (p.boltLight) fxGroup.remove(p.boltLight); p.bolt = p.sparks = p.boltLight = null; }
      if (flow) { updFlow(p, e, flow, step); updLava(p, e, flow, step); } else if (p.flow) { drop(p.flow); drop(p.blobs); drop(p.keep); p.flow = p.flowKey = p.blobs = p.keep = p.keepState = null; }
    });
    parts.forEach((p, id) => {
      if (seen.has(id)) return;
      if (p.light) fxGroup.remove(p.light);
      drop(p.sprite); drop(p.hotSprite); drop(p.ball); drop(p.lens); dropBeam(p); drop(p.bolt); drop(p.flow); drop(p.blobs); drop(p.keep); drop(p.sparks);
      if (p.boltLight) fxGroup.remove(p.boltLight);
      if (p.spot) { fxGroup.remove(p.spot.target); drop(p.spot); }
      parts.delete(id);
    });
    updShine(updated);
    updFloor();
    updSmoke();
    updHall();
    updHologram(updated);
    updParticles(updated);
    collectVolumes(updated);
  }

  // ---------------- holograma ----------------
  function updHologram(updated) {
    const list = [];
    if (!app.busy()) app.sceneObjects.forEach(e => {
      const fx = fxOf(e);
      if (!fx || !usable(e) || !shown(e.mesh)) return;
      const c = alive(fx, 'holo');
      if (!c) return;
      // un proyector por grupo de arriba (un mono o un mueble entero)
      let top = e;
      while (top.parentId != null && app.sceneObjects.get(top.parentId)) top = app.sceneObjects.get(top.parentId);
      list.push({ id: e.id, mesh: e.mesh, root: top.id, c });
    });
    if (list.length && !updated) scene.updateMatrixWorld();
    holoVolumes = hologram.update(list, clock);
  }

  // ---------------- particulas ----------------
  function updParticles(updated) {
    const list = [];
    app.sceneObjects.forEach(e => {
      const fx = fxOf(e);
      if (!fx || !usable(e) || !shown(e.mesh)) return;
      const c = alive(fx, 'parts');
      if (c) list.push({ e, c });
    });
    const seen = new Set(), lights = [];
    fireVolumes = [];
    if (list.length) {
      if (!updated) scene.updateMatrixWorld();
      const floor = floorFrame();
      // tope para que la tablet no se trabe
      const total = list.reduce((a, { c }) => a + (PRESETS[c.type] || PRESETS.fire).n * c.amount / 100, 0);
      const factor = Math.min(1, particles.BUDGET / total);
      let boxes = null;
      list.forEach(({ e, c }) => {
        const f = frameOf(e.mesh);
        const unit = Math.min(Math.max(f.mid, floor.max * 0.05), floor.max * 0.22);
        const t = c.piece ? app.sceneObjects.get(Number(c.piece)) : null;
        const neon = t && alive(fxOf(t), 'neon');
        if (c.bounce && !boxes) {
          boxes = [];
          app.sceneObjects.forEach(o => { if (usable(o) && shown(o.mesh)) boxes.push({ id: o.id, box: new THREE.Box3().setFromObject(o.mesh) }); });
        }
        const centre = f.c;
        const near = c.bounce ? boxes.filter(b => b.id !== e.id && !b.box.containsPoint(centre)).map(b => b.box).slice(0, 200) : [];
        const tubePath = c.inside ? pathInside(e) : null;
        if (c.inside && e.mesh && e.mesh.material) {
          const mats = Array.isArray(e.mesh.material) ? e.mesh.material : [e.mesh.material];
          mats.forEach(m => {
            if (m && m.transparent && m.opacity < 0.95 && m.depthWrite !== false) {
              m.depthWrite = false;
              m.needsUpdate = true;
            }
          });
        }
        const em = particles.update(emitters.get(e.id), {
          mesh: e.mesh, c, unit, beat: beatOf(c), template: t && t !== e && t.mesh?.isMesh ? t.mesh : null, glowColor: neon ? neon.color : '', tubePath
        }, { group: fxGroup, glowPass, t: clock, dt: step, factor, boxes: near, floor: floor.y });
        emitters.set(e.id, em);
        seen.add(e.id);
        const preset = PRESETS[c.type] || PRESETS.fire;
        if (c.lit && preset.light && !em.template) lights.push({ id: e.id, pos: em.center, color: c.color, k: preset.light * Math.min(1.5, c.amount / 100), reach: unit * 5 });
      });
    }
    emitters.forEach((em, id) => { if (!seen.has(id)) { particles.drop(em, fxGroup); emitters.delete(id); } });
    // hasta 4 luces que tiemblan con el fuego (mas rearman los materiales a cada rato)
    const want = Math.min(4, lights.length);
    while (fireLights.length < want) { const l = new THREE.PointLight(0xffffff, 0, 1, 0); l.userData.shine = true; fxGroup.add(l); fireLights.push(l); }
    while (fireLights.length > want) { const l = fireLights.pop(); fxGroup.remove(l); l.dispose(); }
    fireLights.forEach((l, i) => {
      const s = lights[i], flick = 0.82 + 0.12 * Math.sin(clock * 17 + i) + 0.09 * Math.sin(clock * 29.3 + i * 4);
      l.position.copy(s.pos);
      l.color.set(s.color);
      l.distance = s.reach;
      l.intensity = 0.9 * s.k * flick;
      fireVolumes.push({ id: 'fuego' + s.id, pos: s.pos.clone(), color: s.color, k: 0.35 * s.k * flick, len: s.reach * 0.6, skip: [] });
    });
  }

  // miniaturas para elegir, y lo demas guardado en "Más opciones"
  const thumbs = {};
  function particleControls(box, current, write, redraw) {
    const rows = [...box.querySelectorAll(':scope > .fx-row')];
    const def = PIECE_FX.parts.fields;
    rows.find(r => r.dataset.k === 'type').style.display = 'none';
    const insideRow = rows.find(r => r.dataset.k === 'inside');
    if (insideRow) insideRow.style.display = 'none';
    const grid = document.createElement('div');
    grid.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(64px,1fr));gap:6px;margin:0 0 10px';
    Object.entries(PRESETS).forEach(([id, preset]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.preset = id;
      const chosen = current && current.on && (current.type || 'fire') === id;
      b.style.cssText = `display:flex;flex-direction:column;align-items:center;gap:2px;padding:3px;border-radius:8px;cursor:pointer;color:inherit;font-size:10px;background:#1b1d22;border:2px solid ${chosen ? '#4a8df8' : '#3a3d44'}`;
      const img = document.createElement('img');
      img.src = thumbs[id] || (thumbs[id] = thumbnail(id));
      img.alt = '';
      img.style.cssText = 'width:100%;border-radius:5px;display:block';
      b.append(img, preset.name);
      b.addEventListener('click', () => { write({ on: true, type: id, color: preset.color }); redraw(); });
      grid.appendChild(b);
    });
    box.insertBefore(grid, rows[0]);

    const insideOn = !!(current && current.inside);
    const tubeWrap = document.createElement('div');
    tubeWrap.style.cssText = 'display:flex;flex-direction:column;gap:5px;margin:6px 0 8px';
    const insideBtn = document.createElement('button');
    insideBtn.type = 'button';
    insideBtn.dataset.role = 'partsInsideBtn';
    insideBtn.className = 'context-btn';
    insideBtn.style.cssText = `width:100%;justify-content:center;font-weight:600;${insideOn ? 'background:#183848;border-color:#38bdf8;color:#9ef0ff;' : 'background:#23262e;border-color:#3f4450;color:#d6dce6;'}`;
    insideBtn.textContent = insideOn ? '✓ 🫧 Por dentro del tubo: ON' : '🫧 Meter partículas dentro del tubo';
    insideBtn.addEventListener('click', () => {
      if (!insideOn) {
        const patch = { on: true, inside: true };
        if (!(current && current.bright > 100)) patch.bright = 240;
        write(patch);
      } else {
        write({ on: true, inside: false });
      }
      redraw();
    });
    tubeWrap.appendChild(insideBtn);
    if (insideOn) {
      const seeBtn = document.createElement('button');
      seeBtn.type = 'button';
      seeBtn.dataset.role = 'partsSeeThroughBtn';
      seeBtn.className = 'context-btn';
      seeBtn.style.cssText = 'width:100%;justify-content:center;';
      seeBtn.textContent = '👁️ Hacer tubo transparente';
      seeBtn.addEventListener('click', () => app.makeSeeThrough(app.targets()));
      tubeWrap.appendChild(seeBtn);
    }
    box.appendChild(tubeWrap);

    const more = document.createElement('details');
    more.innerHTML = '<summary>Más opciones</summary>';
    more.style.marginBottom = '8px';
    rows.filter(r => def.find(f => f.k === r.dataset.k)?.more).forEach(r => more.appendChild(r));
    box.appendChild(more);
    return more;
  }

  // de donde sale la luz de una pieza con glow: de cada foco suelto, o a lo largo si es una linea
  function glowPoints(mesh) {
    const g = mesh.geometry, count = g.index ? g.index.count : g.attributes.position.count;
    const blocks = count <= 60000 ? islandsOf(g) : null;
    if (blocks) return blocks.map(b => b.getCenter(V()).applyMatrix4(mesh.matrixWorld));
    const b = boxOf(mesh), size = b.getSize(V()), ws = mesh.getWorldScale(V());
    const dims = [Math.abs(size.x * ws.x), Math.abs(size.y * ws.y), Math.abs(size.z * ws.z)];
    const axis = dims.indexOf(Math.max(...dims)), second = [...dims].sort((a, c) => c - a)[1];
    const n = dims[axis] > second * 4 ? 3 : 1;
    return Array.from({ length: n }, (_, i) => {
      const at = b.getCenter(V());
      if (n > 1) at['xyz'[axis]] += size['xyz'[axis]] * (i - 1) * 0.36;
      return at.applyMatrix4(mesh.matrixWorld);
    });
  }

  // ---------------- humo en las luces ----------------
  const volOf = () => env.vol && env.vol.on ? merged(ENV_FX.vol, env.vol) : null;
  // todas las luces que se pueden ver en el humo: haces, resplandores y las luces de la escena
  function collectVolumes(updated) {
    volumes = [];
    if (!volOf()) return;
    parts.forEach(p => [p, ...(p.blocks || [])].forEach(q => { if (q.vol) volumes.push(q.vol); }));
    volumes.push(...holoVolumes, ...fireVolumes);
    let floor = null;
    app.sceneObjects.forEach(e => {
      if (!app.isLightKind(e.kind) || e.visible === false || !shown(e.mesh)) return;
      const l = e.mesh.userData.light;
      if (!l || !(l.intensity > 0)) return;
      if (!updated) { scene.updateMatrixWorld(); updated = true; }
      floor = floor || floorFrame();
      const pos = l.getWorldPosition(V()), k = Math.min(3, l.intensity / 3500);
      const base = { id: 'luz' + e.id, pos, color: l.color.getHex(), k, skip: [e.mesh.userData.icon].filter(Boolean) };
      if (l.isSpotLight) {
        const dir = l.target.getWorldPosition(V()).sub(pos).normalize();
        const toFloor = dir.y < -0.05 ? (pos.y - floor.y) / -dir.y : 0;
        const len = l.distance || (toFloor > 0 ? Math.min(toFloor * 1.15, floor.max * 2) : floor.max * 0.9);
        volumes.push({ ...base, cone: true, dir, len, start: 0, angle: Math.min(1.4, l.angle), soft: 0.12 + (l.penumbra || 0) * 0.8 });
      } else volumes.push({ ...base, len: l.distance || floor.max * 0.3 });
    });
    // el glow de neon tambien prende el humo que tiene alrededor (sin sombras: van muchas)
    if (glowing.size) {
      if (!updated) scene.updateMatrixWorld();
      const base = floorFrame().max;
      glowing.forEach(g => {
        if (g.mesh.parent === hall || !(g.k > 0) || !(g.halo > 0)) return;
        const at = glowPoints(g.mesh), size = frameOf(g.mesh).mid;
        const len = Math.max(at.length > 1 ? 0 : size * 1.8, base * 0.17) * Math.min(2, Math.max(0.5, g.reach));
        at.forEach((pos, i) => volumes.push({ id: 'glow' + g.mesh.uuid + i, pos, color: g.color, soft: 0, glow: true, len, skip: [],
          k: 1.1 * g.k * Math.min(2, Math.sqrt(g.halo)) * Math.min(1.5, Math.max(0.35, g.shine)) / Math.sqrt(at.length) }));
      });
    }
    // primero las luces y los haces; el glow ocupa los lugares que quedan
    volumes.sort((a, b) => !!a.glow - !!b.glow || b.k * b.len - a.k * a.len);
  }
  // el pedazo de humo que le toca a un haz o resplandor de una pieza
  const volId = q => q.uid || (q.uid = 'fx' + (++uid));

  // ---------------- lo que brilla alumbra ----------------
  // Adelanto en vivo de como queda ✨ Render: mismas fuerzas y mismos controles de
  // esa ventana. Todas las piezas que brillan se juntan en pocas lamparas (una por
  // zona) con sombra, para que la luz no cruce las paredes. No dependen de donde se
  // mira, asi la sombra se calcula solo cuando algo se mueve.
  const MAX_SHINE = tabletShine ? 4 : 6;
  const shine = [];
  const roomLight = new THREE.AmbientLight(0xffffff, 0); // lo que rebota en las paredes
  roomLight.userData.shine = true;
  let zones = [], zonesKey = '', shadowKey = 0, frameNo = 0, look = { lamps: 150, bright: 50, fill: 40 };
  const lampBox = new WeakMap();
  // piezas que brillan solas (sin el efecto Glow): el Render tambien las usa de lampara
  function ownGlow(spots) {
    app.sceneObjects.forEach(e => {
      const mesh = e.mesh, m = mesh && mesh.isMesh && (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material);
      if (!m || !m.emissive || m.emissiveMap || m.isShaderMaterial || glowing.has(mesh)) return;
      if (!(m.emissiveIntensity * Math.max(m.emissive.r, m.emissive.g, m.emissive.b) > 0.2) || !(mesh.layers.mask & 1) || !shown(mesh)) return;
      let box = lampBox.get(mesh.geometry);
      if (!box) { mesh.geometry.computeBoundingBox(); lampBox.set(mesh.geometry, box = mesh.geometry.boundingBox.clone()); }
      const s = box.getSize(V()).multiply(mesh.getWorldScale(V()));
      const area = 2 * Math.abs(s.x * s.y + s.y * s.z + s.x * s.z);
      spots.push({ at: box.getCenter(V()).applyMatrix4(mesh.matrixWorld), color: m.emissive, power: m.emissiveIntensity * area / 4, reach: Math.sqrt(area) });
    });
  }
  // reparte las lamparas en zonas: primero las mas separadas, despues se acomodan
  function makeZones(spots, count) {
    const seeds = [spots[0].at.clone()];
    while (seeds.length < count) {
      let far = null, best = 1;
      spots.forEach(s => { const d = Math.min(...seeds.map(c => c.distanceToSquared(s.at))); if (d > best) { best = d; far = s; } });
      if (!far) break;
      seeds.push(far.at.clone());
    }
    let groups;
    for (let turn = 0; turn < 4; turn++) {
      groups = seeds.map(() => []);
      spots.forEach((s, i) => { let k = 0; seeds.forEach((c, j) => { if (c.distanceToSquared(s.at) < seeds[k].distanceToSquared(s.at)) k = j; }); groups[k].push(i); });
      groups.forEach((g, j) => { if (g.length) { seeds[j].set(0, 0, 0); g.forEach(i => seeds[j].add(spots[i].at)); seeds[j].divideScalar(g.length); } });
    }
    return groups.map((members, j) => {
      if (!members.length) return null;
      // la luz va donde hay una lampara de verdad: el promedio podria caer dentro de un muro
      const heart = members.reduce((a, i) => spots[i].at.distanceToSquared(seeds[j]) < spots[a].at.distanceToSquared(seeds[j]) ? i : a, members[0]);
      const spread = Math.sqrt(members.reduce((n, i) => n + spots[i].at.distanceToSquared(spots[heart].at), 0) / members.length);
      return { members, heart, spread };
    }).filter(Boolean);
  }
  // cambia si alguna pieza se movio, aparecio o se escondio
  function sceneKey() {
    let key = app.sceneObjects.size;
    app.sceneObjects.forEach(e => {
      const m = e.mesh.matrixWorld.elements;
      key = (key * 31 + m[0] * 7 + m[5] * 11 + m[10] * 13 + m[12] * 17 + m[13] * 19 + m[14] * 23 + (e.mesh.visible ? 3 : 0) + (e.mesh.geometry ? e.mesh.geometry.id : 0)) % 1e9;
    });
    return key;
  }
  // con pocas lamparas cada una alumbra mas; con muchas se reparten
  const lampPower = g => g.k * g.shine * 1.6 / Math.sqrt(glowing.size) * (1 + 1.5 / Math.sqrt(glowing.size));
  function updShine(updated) {
    const spots = [];
    if (glowing.size && !updated) scene.updateMatrixWorld();
    const wide = glowing.size ? floorFrame().max * 0.55 : 0;
    glowing.forEach(g => {
      if (!(g.shine > 0)) return;
      const f = frameOf(g.mesh);
      const b = boxOf(g.mesh), size = b.getSize(V()), ws = g.mesh.getWorldScale(V());
      const dims = [Math.abs(size.x * ws.x), Math.abs(size.y * ws.y), Math.abs(size.z * ws.z)];
      const axis = dims.indexOf(Math.max(...dims)), second = [...dims].sort((a, c) => c - a)[1];
      const n = dims[axis] > second * 4 ? 3 : 1; // una linea larga alumbra a lo largo
      const reach = Math.max(f.mid * 3, wide) * g.reach * 0.13;
      for (let i = 0; i < n; i++) {
        const at = b.getCenter(V());
        if (n > 1) at['xyz'[axis]] += size['xyz'[axis]] * (i - 1) * 0.36;
        at.applyMatrix4(g.mesh.matrixWorld);
        spots.push({ at, color: g.color, power: lampPower(g) * reach * reach / n, reach });
      }
    });
    if (frameNo++ % 30 === 0) {
      try { look = { lamps: 150, bright: 50, fill: 40, ...JSON.parse(localStorage.getItem('3dpro-render')) }; } catch { /* sin preferencia */ }
    }
    ownGlow(spots);
    // de a pocos tamaños, para no rearmar los materiales a cada rato
    const want = !spots.length ? 0 : spots.length <= 2 ? 2 : MAX_SHINE;
    const shadows = !tabletShine;
    while (shine.length < want) {
      const l = new THREE.PointLight(0xffffff, 0, 0, 2);
      l.userData.shine = true;
      l.shadow.autoUpdate = false;
      l.shadow.mapSize.set(512, 512);
      l.shadow.radius = LAMP_BLUR;
      l.shadow.bias = -0.003;
      fxGroup.add(l);
      shine.push(l);
    }
    while (shine.length > want) { const l = shine.pop(); fxGroup.remove(l); l.dispose(); }
    if (want && roomLight.parent !== fxGroup) fxGroup.add(roomLight);
    else if (!want && roomLight.parent) roomLight.removeFromParent();
    if (!want) { zones = []; zonesKey = ''; return; }

    let sum = 0;
    spots.forEach((s, i) => { sum += (s.at.x * 3 + s.at.y * 5 + s.at.z * 7) * (i % 13 + 1); });
    const key = want + ' ' + spots.length + ' ' + sum.toFixed(1);
    const moved = key !== zonesKey;
    if (moved) { zonesKey = key; zones = makeZones(spots, want); }
    if (shadows && (moved || frameNo % 4 === 0)) {
      const now = sceneKey();
      if (moved || now !== shadowKey) { shadowKey = now; shine.forEach(l => { l.userData.stale = true; }); }
    }
    const factor = 0.75 * Math.pow(2, (look.lamps + look.bright) / 100);
    const tint = new THREE.Color(), room = new THREE.Color(0, 0, 0), floor = floorFrame().max;
    shine.forEach((l, i) => {
      const z = zones[i];
      l.shadow.intensity = z ? 1 : 0;
      if (!z) { l.intensity = 0; return; }
      let power = 0;
      l.color.setRGB(0, 0, 0);
      z.members.forEach(k => { const s = spots[k]; power += s.power; l.color.add(tint.set(s.color).multiplyScalar(s.power)); });
      if (power > 0) l.color.multiplyScalar(1 / power);
      l.position.copy(spots[z.heart].at);
      l.intensity = power * factor;
      // decay negativo = tamaño de la zona que alumbra (ver softLamps)
      l.decay = -Math.max(z.spread * 0.7, spots[z.heart].reach * 0.25);
      // lo muy pegado no da sombra: suele ser el soporte de la propia lampara
      const lens = l.shadow.camera, near = Math.max(0.5, -l.decay * 0.5), far = Math.max(500, floor * 3);
      if (Math.abs(lens.near / near - 1) > 0.01 || Math.abs(lens.far / far - 1) > 0.01) {
        lens.near = near;
        lens.far = far;
        lens.updateProjectionMatrix();
        l.shadow.normalBias = near * 0.12;
        l.userData.stale = true;
      }
    });
    // cuanto llega de rebote: lo que se alumbran entre si las zonas
    zones.forEach(a => shine.forEach((l, j) => {
      if (!zones[j] || !(l.intensity > 0)) return;
      const r = spots[a.heart].reach, d = spots[a.heart].at.distanceToSquared(l.position) + r * r * 1.5 + l.decay * l.decay;
      room.add(tint.copy(l.color).multiplyScalar(l.intensity / d / zones.length));
    }));
    const dim = showOf() || volOf(), k = dim ? 1 - dim.dark / 100 : 1;
    const fill = dim ? (1 - k) * look.fill / 100 * k * Math.pow(2, look.bright / 100) * FILL_LIVE : 0;
    roomLight.color.copy(room).multiplyScalar(BOUNCE_LIVE * Math.min(1, spots.length / 12)) // una sola cosa que brilla no llena una sala
     .addScalar(fill);
    roomLight.intensity = 1;
    // una sombra por cuadro, para que no se trabe al mover cosas
    const next = filming ? shine.filter(l => l.userData.stale) : shine.filter(l => l.userData.stale).slice(0, 1);
    next.forEach(l => { l.userData.asked = true; });
  }
  const BOUNCE_LIVE = 0.09, FILL_LIVE = 0.8;

  // ---------------- giro y articulaciones (se ponen antes de dibujar y se sacan despues) ----------------
  // Cada pieza puede colgar de otra (brazo -> pala, base -> cabeza, foco -> brazo):
  // su movimiento = el de la pieza de la que cuelga + el giro propio sobre su pivote.
  // No se toca el arbol de Objetos: solo se posa mientras se dibuja.
  const moved = [];
  let showRest = false; // para editar: ver todo en su sitio original
  const isGen = x => !!x && (x.symmetrySourceId != null || x.clonerMode != null);
  const spinOf = e => {
    const fx = e && fxOf(e);
    // enroscar puesto en una Simetria o clonador: enrosca cada perno de adentro
    const gen = e && e.parentId != null ? app.sceneObjects.get(e.parentId) : null;
    const up = isGen(gen) && fxOf(gen)?.spin;
    if (up && up.on && up.rosca) return merged(PIECE_FX.spin, up);
    if (!fx || !fx.spin || !fx.spin.on || (fx.spin.rosca && isGen(e))) return null;
    return merged(PIECE_FX.spin, fx.spin);
  };
  const entry = id => id ? app.sceneObjects.get(Number(id)) : null;
  const parentEntry = e => e.parentId != null ? app.sceneObjects.get(e.parentId) : null;
  // El pivote por defecto de las configuraciones viejas: '' = su centro, numero = otra pieza
  const pivotMode = c => c.pivot === '' ? 'center' : c.pivot || 'auto';
  function centerOf(e) {
    const b = app.worldBox(e);
    return b.isEmpty() ? e.mesh.getWorldPosition(V()) : b.getCenter(V());
  }
  // Punto del pivote, con las piezas en su sitio
  function pivotOf(e, c) {
    const mode = pivotMode(c), mesh = e.mesh, hang = entry(c.hang);
    mesh.updateWorldMatrix(true, true);
    if (mode === 'hand' && c.pv) return new THREE.Vector3(...c.pv).applyMatrix4(mesh.matrixWorld);
    if (/^[+-][xyz]$/.test(mode)) {
      const a = mode[1], side = mode[0] === '+' ? 'max' : 'min';
      if (mesh.isMesh) {
        const b = boxOf(mesh), at = b.getCenter(V());
        at[a] = b[side][a];
        return at.applyMatrix4(mesh.matrixWorld);
      }
      const b = app.worldBox(e), at = b.isEmpty() ? mesh.getWorldPosition(V()) : b.getCenter(V());
      if (!b.isEmpty()) at[a] = b[side][a];
      return at;
    }
    if (/^\d+$/.test(mode) && entry(mode)) { const o = entry(mode); o.mesh.updateWorldMatrix(true, true); return centerOf(o); }
    if (mode === 'auto' && hang && hang !== e) {
      // donde las dos se tocan: el codo, el hombro, la bisagra de la pala
      hang.mesh.updateWorldMatrix(true, true);
      const a = app.worldBox(e), b = app.worldBox(hang);
      if (!a.isEmpty() && !b.isEmpty()) {
        const lo = a.min.clone().max(b.min), hi = a.max.clone().min(b.max);
        return lo.add(hi).multiplyScalar(0.5);
      }
    }
    return centerOf(e);
  }
  function axisOf(e, name) {
    const v = new THREE.Vector3(name === 'x' ? 1 : 0, name === 'y' ? 1 : 0, name === 'z' ? 1 : 0);
    return v.applyQuaternion(e.mesh.parent.getWorldQuaternion(new THREE.Quaternion()));
  }
  // Giro propio de la pieza como matriz del mundo
  function ownTurn(e, c) {
    // cada copia busca su propio tope; el paso y el sentido son los del original
    if (c.rosca) return screwMatrix(app.sceneObjects, e, e._spinT || 0, c, app.sourceOf(e));
    const k = c.mm ? beatOf(c) : 1;
    const t = e._spinT || 0, gain = c.mm ? Math.min(1.3, k) : 1;
    const phase = c.sph * Math.PI / 180, strength = c.mm ? 1 - c.mk / 100 + c.mk / 100 * gain : 1;
    const a1 = c.ang + (e._spinA || 0) + (c.mm === 'jump' && songOn() ? (hash((audio.beats[c.mb || 'all'] || 0) * 17 + e.id) * 2 - 1) * (c.swing || 30)
      : c.swing ? Math.sin(t / c.period * Math.PI * 2 + phase) * c.swing * strength : 0);
    const k2 = c.mm2 ? beatOf({ mm: c.mm2, mb: c.mb2 }) : 1;
    // salto: una posicion nueva en cada golpe
    const jump = (band, size, seed) => (hash((audio.beats[band || 'all'] || 0) * 17 + seed) * 2 - 1) * size;
    const a2 = c.ang2 + (c.mm2 === 'jump' && songOn() ? jump(c.mb2, c.swing2 || 30, e.id + 5)
      : c.swing2 ? Math.sin(t / c.period2 * Math.PI * 2) * c.swing2 * (c.mm2 ? Math.min(1.3, k2) : 1) : 0);
    if (!a1 && !a2) return null;
    const q = new THREE.Quaternion().setFromAxisAngle(axisOf(e, c.axis), a1 * Math.PI / 180);
    if (a2) q.multiply(new THREE.Quaternion().setFromAxisAngle(axisOf(e, c.axis2), a2 * Math.PI / 180));
    const pivot = pivotOf(e, c);
    // corrimiento fino del pivote: 100 % = media caja
    if (c.pvx || c.pvy || c.pvz) {
      const half = app.worldBox(e).getSize(V()).multiplyScalar(0.5);
      pivot.x += c.pvx / 100 * half.x; pivot.y += c.pvy / 100 * half.y; pivot.z += c.pvz / 100 * half.z;
    }
    return new THREE.Matrix4().makeTranslation(pivot.x, pivot.y, pivot.z)
      .multiply(new THREE.Matrix4().makeRotationFromQuaternion(q))
      .multiply(new THREE.Matrix4().makeTranslation(-pivot.x, -pivot.y, -pivot.z));
  }
  // Cuanto se movio cada pieza respecto de su sitio (matriz del mundo)
  function motions(held) {
    const done = new Map(), busy = new Set();
    const still = new THREE.Matrix4();
    const of = e => {
      if (!e) return still;
      if (done.has(e)) return done.get(e);
      if (held && held.has(e)) return still; // la que se esta arrastrando
      if (busy.has(e)) return still; // dos piezas colgando una de la otra
      busy.add(e);
      let m;
      const c = spinOf(e), src = app.sourceOf(e);
      if (c && src && src !== e && !c.rosca) {
        // copia o espejo: el mismo movimiento del original, llevado a su sitio
        src.mesh.updateWorldMatrix(true, false);
        e.mesh.updateWorldMatrix(true, false);
        const to = e.mesh.matrixWorld.clone().multiply(src.mesh.matrixWorld.clone().invert());
        const conj = x => to.clone().multiply(x).multiply(to.clone().invert());
        if (entry(c.hang)) m = conj(of(src));
        else { const r = ownTurn(src, c); m = of(parentEntry(e)).clone(); if (r) m.multiply(conj(r)); }
      } else {
        const hang = c && entry(c.hang);
        m = of(hang && hang !== e ? hang : parentEntry(e)).clone();
        const r = c && ownTurn(e, c);
        if (r) m.multiply(r);
      }
      busy.delete(e);
      done.set(e, m);
      return m;
    };
    return of;
  }
  function advance(e, c) {
    const k = c.mm ? beatOf(c) : 1;
    e._spinT = (e._spinT || 0) + step;
    e._spinA = ((e._spinA || 0) + step * c.speed * k) % 360;
  }
  function move() {
    if (app.busy() || showRest) return;
    // lo que se arrastra con las flechas queda quieto en su sitio; el resto sigue moviendose
    const held = app.held();
    const list = [];
    app.sceneObjects.forEach(e => {
      const c = spinOf(e);
      if ((!c && !held.has(e)) || !e.mesh) return;
      let depth = 0;
      for (let p = e.mesh.parent; p; p = p.parent) depth++;
      list.push({ e, c, depth });
    });
    if (!list.length) return;
    scene.updateMatrixWorld();
    list.forEach(({ e, c }) => { if (c && !held.has(e)) advance(e, c); });
    const of = motions(held);
    // primero se calculan todas (en su sitio) y despues se mueven, de arriba hacia abajo
    const goals = list.map(({ e, depth }) => ({ mesh: e.mesh, depth, world: of(e).clone().multiply(e.mesh.matrixWorld) }));
    goals.sort((a, b) => a.depth - b.depth);
    goals.forEach(({ mesh, world }) => {
      mesh.parent.updateWorldMatrix(true, false);
      const local = mesh.parent.matrixWorld.clone().invert().multiply(world);
      moved.push({ mesh, p: mesh.position.clone(), q: mesh.quaternion.clone(), s: mesh.scale.clone() });
      local.decompose(mesh.position, mesh.quaternion, mesh.scale);
      mesh.updateMatrixWorld(true);
    });
  }
  // clean = para foto o video: sin la marca del pivote
  // still = los efectos avanzan pero las piezas quedan donde estan (el render ya las tiene)
  function applySpin(clean, still) {
    restoreSpin();
    const go = step;
    if (still) step = 0;
    move();
    step = go;
    place();
    if (clean) { axisLine.visible = false; dot.style.display = 'none'; } else updPivot();
    step = 0; // si se vuelve a dibujar este mismo cuadro, no avanza de nuevo
  }
  function restoreSpin() {
    while (moved.length) {
      const m = moved.pop();
      m.mesh.position.copy(m.p);
      m.mesh.quaternion.copy(m.q);
      m.mesh.scale.copy(m.s);
      m.mesh.updateMatrixWorld(true);
    }
  }

  // ---------------- armado automatico de los pivotes ----------------
  // Mira que piezas se tocan y cuelga cada una de la anterior, empezando por la de abajo
  function autoJoints(list) {
    if (list.length < 2) { app.toast('Elige el grupo o las piezas que forman el aparato (mínimo 2)', 'info'); return; }
    scene.updateMatrixWorld();
    const items = list.map(e => ({ e, box: app.worldBox(e) })).filter(i => !i.box.isEmpty());
    if (items.length < 2) return;
    const all = items.reduce((b, i) => b.union(i.box), new THREE.Box3());
    const diag = all.getSize(V()).length();
    const gap = (a, b) => Math.hypot(...['x', 'y', 'z'].map(k => Math.max(0, a.min[k] - b.max[k], b.min[k] - a.max[k])));
    const contact = (a, b) => { // cuanto se solapan (para elegir de quien colgar)
      const s = ['x', 'y', 'z'].map(k => Math.max(0, Math.min(a.max[k], b.max[k]) - Math.max(a.min[k], b.min[k])) + diag * 0.001);
      return s[0] * s[1] * s[2];
    };
    const volume = b => { const s = b.getSize(V()); return s.x * s.y * s.z; };
    // la base: la que llega mas abajo; si empatan, la mas grande
    const low = Math.min(...items.map(i => i.box.min.y));
    const root = items.filter(i => i.box.min.y <= low + diag * 0.02).sort((a, b) => volume(b.box) - volume(a.box))[0];
    const tied = [root], left = items.filter(i => i !== root), links = [];
    while (left.length) {
      // primero las que tocan lo ya armado, en el orden en que se llega desde la base
      let pick = null;
      for (let at = 0; at < tied.length && !pick; at++) {
        const near = left.filter(i => gap(i.box, tied[at].box) <= diag * 0.02);
        if (near.length) pick = { child: near.sort((a, b) => contact(b.box, tied[at].box) - contact(a.box, tied[at].box))[0], parent: tied[at] };
      }
      if (!pick) left.forEach(c => tied.forEach(t => { const d = gap(c.box, t.box); if (!pick || d < pick.d) pick = { child: c, parent: t, d }; }));
      tied.push(pick.child);
      left.splice(left.indexOf(pick.child), 1);
      links.push(pick);
    }
    const set = (e, patch) => { e.fx = { ...e.fx, spin: { ...(e.fx && e.fx.spin), on: true, ...patch } }; e._spinA = 0; e._spinT = 0; };
    links.forEach(({ child, parent }) => {
      const lo = child.box.min.clone().max(parent.box.min), hi = child.box.max.clone().min(parent.box.max);
      const d = child.box.getCenter(V()).sub(lo.add(hi).multiplyScalar(0.5));
      const size = child.box.getSize(V());
      let axis;
      // ancha y apoyada encima: gira como plato; si no, bisagra
      if (Math.abs(d.y) >= Math.max(Math.abs(d.x), Math.abs(d.z)) && Math.min(size.x, size.z) > size.y) axis = 'y';
      else if (Math.abs(Math.abs(d.x) - Math.abs(d.z)) > diag * 0.01) axis = Math.abs(d.x) > Math.abs(d.z) ? 'z' : 'x';
      else axis = size.x < size.z ? 'x' : 'z';
      const old = child.e.fx && child.e.fx.spin;
      set(child.e, { hang: String(parent.e.id), pivot: 'auto', axis, speed: old?.speed ?? 0 });
    });
    set(root.e, { hang: '', speed: root.e.fx?.spin?.speed ?? 0 });
    app.pushHistory();
    app.toast(`Listo: ${links.length} articulaciones desde «${app.nameOf(root.e)}». Elige una pieza y mueve «Posición».`, 'success');
  }

  // ---------------- marca del pivote ----------------
  // Un punto naranja sobre la vista; «a mano» se arrastra
  let pivotShown = null; // pieza cuyo bloque de giro esta abierto
  let pivotHand = false;
  const dot = document.createElement('div');
  dot.id = 'fxPivot';
  dot.style.cssText = 'position:absolute;display:none;z-index:25;width:14px;height:14px;margin:-9px 0 0 -9px;border-radius:50%;border:2px solid #fff;background:#ff8c1a;box-shadow:0 0 0 1px #000;pointer-events:none;touch-action:none';
  app.wrap.appendChild(dot);
  const axisLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, 1, 0)]),
    new THREE.LineBasicMaterial({ color: 0xff8c1a, depthTest: false, transparent: true }));
  axisLine.renderOrder = 999;
  axisLine.visible = false;
  axisLine.userData.fxGlow = axisLine.userData.fxMark = true;
  axisLine.raycast = () => {};
  fxGroup.add(axisLine);
  let pivotWorld = null;
  function updPivot() {
    const e = pivotShown && app.sceneObjects.get(pivotShown);
    const c = e && spinOf(e);
    if (!c || !shown(e.mesh)) { dot.style.display = 'none'; axisLine.visible = false; pivotWorld = null; return; }
    // el pivote viaja con la pieza
    let at, axis;
    if (moved.length) {
      const now = moved.map(m => ({ m, p: m.mesh.position.clone(), q: m.mesh.quaternion.clone(), s: m.mesh.scale.clone() }));
      moved.forEach(m => { m.mesh.position.copy(m.p); m.mesh.quaternion.copy(m.q); m.mesh.scale.copy(m.s); });
      scene.updateMatrixWorld();
      const m = motions()(e);
      at = pivotOf(e, c).applyMatrix4(m);
      axis = axisOf(e, c.axis).transformDirection(m);
      now.forEach(({ m: o, p, q, s: sc }) => { o.mesh.position.copy(p); o.mesh.quaternion.copy(q); o.mesh.scale.copy(sc); });
      scene.updateMatrixWorld();
    } else {
      at = pivotOf(e, c);
      axis = axisOf(e, c.axis);
    }
    pivotWorld = at;
    const size = app.worldBox(e).getSize(V()).length() || 100;
    axisLine.position.copy(at);
    axisLine.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis);
    axisLine.scale.setScalar(size * 0.35);
    axisLine.visible = true;
    const s = app.screenOf(at);
    dot.style.display = s ? '' : 'none';
    if (s) { dot.style.left = s.x + 'px'; dot.style.top = s.y + 'px'; }
  }
  function handMode(on) {
    pivotHand = on;
    dot.style.pointerEvents = on ? 'auto' : 'none';
    dot.style.cursor = on ? 'move' : '';
    dot.style.width = dot.style.height = on ? '24px' : '14px';
    dot.style.margin = on ? '-14px 0 0 -14px' : '-9px 0 0 -9px';
  }
  ['pointerdown', 'wheel', 'dblclick', 'contextmenu'].forEach(n => dot.addEventListener(n, ev => ev.stopPropagation()));
  dot.addEventListener('pointerdown', ev => {
    const e = app.sceneObjects.get(pivotShown);
    if (!e || !pivotWorld) return;
    ev.preventDefault();
    dot.setPointerCapture(ev.pointerId);
    const start = pivotWorld.clone();
    // con las piezas en su sitio, para que el punto quede donde se suelta
    const c = spinOf(e);
    scene.updateMatrixWorld();
    const back = motions()(e).clone().invert();
    let dragged = false;
    const moveDot = m => {
      const to = app.pointAt(m.clientX, m.clientY, start);
      if (!to || !c) return;
      dragged = true;
      const local = e.mesh.worldToLocal(to.applyMatrix4(back));
      e.fx = { ...e.fx, spin: { ...e.fx.spin, pivot: 'hand', pv: local.toArray().map(n => Math.round(n * 1000) / 1000) } };
    };
    const up = () => {
      dot.removeEventListener('pointermove', moveDot);
      dot.removeEventListener('pointerup', up);
      dot.removeEventListener('pointercancel', up);
      if (dragged) { app.pushHistory(); ui.sync(); }
    };
    dot.addEventListener('pointermove', moveDot);
    dot.addEventListener('pointerup', up);
    dot.addEventListener('pointercancel', up);
  });

  // ---------------- dibujo: desenfoque y halo ----------------
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  const quadScene = new THREE.Scene();
  quadScene.add(quad);
  const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const blurMat = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, blending: THREE.NoBlending,
    uniforms: { t: { value: null }, d: { value: new THREE.Vector2() } },
    vertexShader: VS,
    fragmentShader: 'uniform sampler2D t; uniform vec2 d; varying vec2 vUv; void main(){ vec4 c = texture2D(t, vUv) * 0.227; c += (texture2D(t, vUv + d * 1.385) + texture2D(t, vUv - d * 1.385)) * 0.316; c += (texture2D(t, vUv + d * 3.231) + texture2D(t, vUv - d * 3.231)) * 0.0703; gl_FragColor = c; }'
  });
  const LEVELS = 5;
  const mixMat = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, transparent: true, toneMapped: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcColorFactor,
    blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    uniforms: Object.assign({ w: { value: new Array(LEVELS).fill(0) }, power: { value: 1 }, sharp: { value: null } },
      Object.fromEntries(Array.from({ length: LEVELS }, (_, i) => ['t' + i, { value: null }]))),
    vertexShader: VS,
    fragmentShader: `uniform sampler2D sharp, t0, t1, t2, t3, t4; uniform float w[5]; uniform float power; varying vec2 vUv;
      void main(){
        vec3 c = texture2D(t0, vUv).rgb * w[0] + texture2D(t1, vUv).rgb * w[1] + texture2D(t2, vUv).rgb * w[2] + texture2D(t3, vUv).rgb * w[3] + texture2D(t4, vUv).rgb * w[4];
        c *= power;
        vec4 s = texture2D(sharp, vUv);
        c += s.rgb * 0.06 + vec3(s.a) * 0.45;
        c = vec3(1.0) - exp(-c * 1.15);
        gl_FragColor = vec4(pow(c, vec3(1.0 / 2.2)), 1.0);
      }`
  });
  const dofMat = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: { t: { value: null }, z: { value: null }, near: { value: 1 }, far: { value: 2 }, focus: { value: 500 }, amount: { value: 0.01 }, aspect: { value: 1 } },
    vertexShader: VS,
    fragmentShader: `uniform sampler2D t, z; uniform float near, far, focus, amount, aspect; varying vec2 vUv;
      float dist(vec2 uv){ float d = texture2D(z, uv).x * 2.0 - 1.0; return 2.0 * near * far / (far + near - d * (far - near)); }
      float coc(float d){ return clamp(abs(d - focus) / max(d, 1.0), 0.0, 1.0) * amount; }
      void main(){
        float r = coc(dist(vUv)); vec3 sum = texture2D(t, vUv).rgb; float n = 1.0;
        for (int i = 1; i < 40; i++) {
          float a = float(i) * 2.39996, q = sqrt(float(i) / 40.0);
          vec2 uv = vUv + vec2(cos(a) / aspect, sin(a)) * q * max(r, amount * 0.35);
          float cs = coc(dist(uv)), ws = step(q * max(r, amount * 0.35), max(cs, r) + 0.0005);
          sum += texture2D(t, uv).rgb * ws; n += ws;
        }
        gl_FragColor = vec4(sum / n, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const pass = (mat, target) => {
    quad.material = mat;
    renderer.setRenderTarget(target);
    renderer.render(quadScene, quadCam);
  };
  const targets = new Map(); // tamaño -> blancos de dibujo (en 4 vistas los cuatro miden igual)
  function targetsFor(w, h) {
    const key = w + 'x' + h;
    let T = targets.get(key);
    if (T) return T;
    if (targets.size > 4) { targets.forEach(free); targets.clear(); }
    const rt = (W, H, depth) => new THREE.WebGLRenderTarget(Math.max(1, W), Math.max(1, H), { type: THREE.HalfFloatType, depthBuffer: !!depth, samples: 0 });
    T = { glow: rt(w >> 1, h >> 1, true), levels: [] };
    T.glow.depthTexture = new THREE.DepthTexture(T.glow.width, T.glow.height);
    for (let i = 0; i < LEVELS; i++) T.levels.push([rt(w >> (i + 1), h >> (i + 1)), rt(w >> (i + 1), h >> (i + 1))]);
    targets.set(key, T);
    return T;
  }
  function free(T) {
    T.glow.depthTexture?.dispose();
    T.glow.dispose();
    T.levels.forEach(l => l.forEach(r => r.dispose()));
    if (T.scene) { T.scene.depthTexture.dispose(); T.scene.dispose(); }
  }

  const blackMat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }', fragmentShader: 'void main(){ gl_FragColor = vec4(0.0); }' });
  const glowMats = new Map();
  const hasGlow = () => glowing.size > 0 || parts.size > 0 || emitters.size > 0 || !!disco;
  // La escena otra vez, en negro, y encima solo lo que brilla
  function drawGlowSources(camera, target) {
    const hidden = [], swapped = [];
    const visit = o => {
      if (!o.visible) return;
      if (o.userData.fxGlow) return;
      if (o.isLine || o.isSprite || o.isPoints || o === wet) { o.visible = false; hidden.push(o); return; }
      if (o.isMesh) {
        const m = Array.isArray(o.material) ? o.material[0] : o.material;
        const g = glowing.get(o);
        if (g) {
          swapped.push([o, o.material]); o.material = hotMat(o, g, true);
        } else if (m && m.visible !== false) {
          const seeThrough = (m.transparent && m.opacity < 0.9) || m.transmission > 0.2 || m.depthWrite === false || m.isShadowMaterial || m.isShaderMaterial;
          swapped.push([o, o.material]); o.material = seeThrough ? glowNone : blackMat;
        }
      }
      for (let i = 0; i < o.children.length; i++) visit(o.children[i]);
    };
    const extra = app.marks().filter(o => o && o.visible !== false);
    extra.forEach(o => { o.visible = false; hidden.push(o); });
    visit(scene);
    const bg = scene.background, f = scene.fog, clear = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha();
    scene.background = null;
    scene.fog = null;
    glowPass.value = 1;
    renderer.setClearColor(0x000000, 0);
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(scene, camera);
    renderer.setClearColor(clear, alpha);
    glowPass.value = 0;
    scene.background = bg;
    scene.fog = f;
    swapped.forEach(([o, m]) => { o.material = m; });
    hidden.forEach(o => { o.visible = true; });
  }
  const glowNone = new THREE.MeshBasicMaterial({ visible: false });

  // Reemplaza a renderer.render(scene, camera) respetando el cuadro (4 vistas)
  // backdrop = una imagen ya calculada (✨ Render): se dibuja de fondo y encima solo los efectos
  function draw(camera, backdrop = null) {
    const base = ambient(camera);
    const light = darken(camera);
    const lit = [];
    glowing.forEach((g, mesh) => { lit.push([mesh, mesh.material, mesh.castShadow]); mesh.material = hotMat(mesh, g, false); mesh.castShadow = false; });
    // una lampara recien puesta no puede dar sombra hasta tener la suya calculada
    const maps = renderer.shadowMap, canCast = !tabletShine && maps.enabled && (maps.autoUpdate || maps.needsUpdate);
    shine.forEach(l => {
      if (l.shadow.map) { l.castShadow = true; if (l.userData.asked) l.shadow.needsUpdate = true; }
      else if ((l.castShadow = canCast)) l.shadow.needsUpdate = true;
    });
    const undress = hologram.dress();
    const air = !camera.isOrthographicCamera && volOf();
    if (air) volume.shadows(air.shadow ? volumes : [], [fxGroup, ...app.marks().filter(Boolean)], filming);
    try { paint(camera, backdrop); } finally { undress(); lit.forEach(([mesh, m, cast]) => { mesh.material = m; mesh.castShadow = cast; }); light(); base(); }
    shine.forEach(l => { if (l.userData.asked && !l.shadow.needsUpdate) l.userData.stale = l.userData.asked = false; });
  }
  const backMat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { t: { value: null } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: 'uniform sampler2D t; varying vec2 vUv; void main(){ gl_FragColor = vec4(texture2D(t, vUv).rgb, 1.0); }' });
  const holeMat = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
  // Las piezas ya estan en la imagen: aqui solo tapan lo que queda detras de ellas
  function drawOverImage(camera, image) {
    backMat.uniforms.t.value = image;
    pass(backMat, null);
    const undo = [];
    const visit = o => {
      if (!o.visible) return;
      const hide = () => { o.visible = false; undo.push(() => { o.visible = true; }); };
      if (o === hall || o === pool || (o.parent !== fxGroup && !o.userData.fxGlow && (o.isLine || o.isPoints || o.isSprite))) return hide();
      if (o === fxGroup) return;
      if (o.isMesh && !o.userData.fxGlow) {
        const m = Array.isArray(o.material) ? o.material[0] : o.material;
        if (!m || m.visible === false) return;
        if (m.isShadowMaterial || o.renderOrder === 999) return hide();
        // el holograma se dibuja tal cual; por el vidrio se ven los efectos
        if (!m.isShaderMaterial || glowing.has(o)) {
          const old = o.material, clear = (m.transparent && m.opacity < 0.9) || m.transmission > 0.2 || m.depthWrite === false;
          o.material = clear ? glowNone : holeMat;
          undo.push(() => { o.material = old; });
        }
      }
      o.children.forEach(visit);
    };
    visit(scene);
    const bg = scene.background, auto = renderer.autoClear, color = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha();
    const blend = wet && wet.material.blending;
    scene.background = null;
    renderer.autoClear = false;
    renderer.setClearColor(0x000000, 0);
    if (hall.visible) undo.push(() => { hall.visible = true; });
    hall.visible = false;
    // el piso ya refleja las piezas: aqui suma solo el reflejo de los efectos
    if (wet) wet.material.blending = THREE.AdditiveBlending;
    try { renderer.render(scene, camera); } finally {
      if (wet) wet.material.blending = blend;
      renderer.autoClear = auto;
      renderer.setClearColor(color, alpha);
      scene.background = bg;
      undo.reverse().forEach(f => f());
    }
  }
  function paint(camera, backdrop) {
    // las copias y el humo son de la vista 3D, no de las vistas planas
    hall.visible = !camera.isOrthographicCamera;
    if (smoke) smoke.visible = !camera.isOrthographicCamera && !!showOf()?.smoke;
    updFog(camera);
    if (flareTex) parts.forEach(p => { [p.sprite, p.hotSprite, p.lens].forEach(sp => { if (sp && p.light) sp.visible = sp.material.opacity > 0.01 && !camera.isOrthographicCamera; }); });
    // una camara con "fondo desenfocado" (vendor/Cameras.js) manda sobre el ambiente
    const own = camera.isPerspectiveCamera ? camera.userData.blur : null;
    const dof = backdrop ? null : own ? { amount: own.amount, focus: 100 }
      : env.dof && env.dof.on && camera.isPerspectiveCamera ? merged(ENV_FX.dof, env.dof) : null;
    const air = camera.isOrthographicCamera ? null : volOf();
    const glow = hasGlow() || hologram.count > 0 || !!(air && volumes.length);
    const bounce = !backdrop && app.bounce && app.bounce.active(camera) ? app.bounce : null; // vendor/LightBounce.js
    if (!dof && !glow && !bounce) { if (backdrop) drawOverImage(camera, backdrop); else renderer.render(scene, camera); return; }
    const view = renderer.getViewport(new THREE.Vector4());
    const ratio = renderer.getPixelRatio();
    const w = Math.max(2, Math.round(view.z * ratio)), h = Math.max(2, Math.round(view.w * ratio));
    const T = dof || glow ? targetsFor(w, h) : null;
    if (dof) {
      if (!T.scene) {
        T.scene = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 });
        T.scene.depthTexture = new THREE.DepthTexture(w, h);
      }
      renderer.setRenderTarget(T.scene);
      renderer.render(scene, camera);
      const u = dofMat.uniforms;
      u.t.value = bounce ? bounce.apply(T.scene, camera) : T.scene.texture; u.z.value = T.scene.depthTexture;
      u.near.value = camera.near; u.far.value = camera.far;
      u.focus.value = (own ? own.focus : app.focusDistance(camera)) * dof.focus / 100;
      u.amount.value = dof.amount / 100 * 0.03;
      u.aspect.value = w / h;
      pass(dofMat, null);
    } else if (backdrop) {
      drawOverImage(camera, backdrop);
    } else if (bounce) {
      bounce.render(scene, camera, w, h, app.marks().filter(o => o && !o.receiveShadow));
    } else {
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
    }
    if (glow) {
      const halo = merged(ENV_FX.halo, env.halo);
      drawGlowSources(camera, T.glow);
      let src = T.glow;
      T.levels.forEach(([a, b]) => {
        blurMat.uniforms.t.value = src.texture;
        blurMat.uniforms.d.value.set(1 / a.width, 0);
        pass(blurMat, a);
        blurMat.uniforms.t.value = a.texture;
        blurMat.uniforms.d.value.set(0, 1 / a.height);
        pass(blurMat, b);
        src = b;
      });
      const s = halo.size / 100;
      const u = mixMat.uniforms;
      const sw = camera.isOrthographicCamera ? null : showOf();
      const wide = sw ? Math.max(s, 0.65) : s;
      u.w.value = [1 - wide * 0.7, 0.9 - wide * 0.3, 0.3 + wide * 0.6, wide * 1.1, wide * wide * 2];
      u.power.value = halo.power / 100 * (sw ? 0.45 * sw.boost / 100 : 0.6);
      u.sharp.value = T.glow.texture;
      T.levels.forEach(([, b], i) => { u['t' + i].value = b.texture; });
      const auto = renderer.autoClear;
      renderer.autoClear = false;
      pass(mixMat, null);
      renderer.autoClear = auto;
      if (air && volumes.length) {
        const unit = floorFrame().max;
        volume.draw(volumes, camera, T.glow.depthTexture, w, h, {
          density: air.density / 100, puff: unit * 0.3 * air.size / 100, lumps: 0.9, shadow: air.shadow,
          tint: new THREE.Color(air.color), drift: V().set(0.11, 0.065, 0.04).multiplyScalar(clock * air.move / 100)
        });
      }
    }
    renderer.setRenderTarget(null);
  }

  const videoPrefs = { seconds: 10, size: '1920x1080' };
  const ui = buildUI();

  store('readonly', s => s.get('actual')).then(r => r && useSong(r.blob, r.name).then(() => ui.song())).catch(() => {});

  // ---------------- paneles ----------------
  function buildUI() {
    const style = document.createElement('style');
    style.textContent = `
      #fxSection details, #fxEnvPanel details { border:1px solid #383b42; border-radius:6px; padding:2px 8px; background:#23252a; }
      #fxSection summary, #fxEnvPanel summary { display:flex; align-items:center; gap:7px; cursor:pointer; padding:6px 0; font-size:11.5px; font-weight:600; color:#e2e6ee; list-style:none; }
      #fxSection summary::after, #fxEnvPanel summary::after { content:'▸'; margin-left:auto; opacity:.6; font-size:10px; }
      #fxSection details[open] > summary::after, #fxEnvPanel details[open] > summary::after { content:'▾'; }
      #fxSection summary input, #fxEnvPanel summary input { width:15px; height:15px; flex:none; accent-color:var(--accent); cursor:pointer; }
      .fx-row { display:flex; flex-direction:column; gap:3px; margin:0 0 7px; font-size:11px; color:#b8bec8; }
      .fx-row input[type=range] { width:100%; }
      .fx-row select { background:var(--bg-input,#222); color:inherit; border:1px solid #3f3f3f; border-radius:4px; padding:3px 6px; height:26px; box-sizing:border-box; font-size:11px; }
      .fx-row input[type=color] { width:100%; height:24px; background:none; border:1px solid #444; border-radius:4px; padding:0; cursor:pointer; }
      .fx-row.fx-check { flex-direction:row; align-items:center; gap:7px; }
      .fx-row.fx-check input[type=checkbox] { width:15px; height:15px; flex:none; accent-color:var(--accent); cursor:pointer; }
      #fxSection .context-btn { min-height:26px; padding:4px 8px; font-size:11px; box-sizing:border-box; }
      #fxEnvPanel { position:absolute; top:52px; right:10px; width:260px; max-height:calc(100% - 70px); overflow:auto; z-index:30; display:none; flex-direction:column; gap:6px; background:rgba(30,32,36,.97); border:1px solid #444; border-radius:10px; padding:10px; color:#ddd; }
      #fxEnvPanel h4 { margin:0; font-size:13px; display:flex; justify-content:space-between; align-items:center; }`;
    document.head.appendChild(style);

    // Un campo; onInput mientras se arrastra, onDone al soltar
    function control(f, value, onInput, onDone) {
      const row = document.createElement('label');
      row.className = 'fx-row' + (f.t === 'check' ? ' fx-check' : '');
      const text = document.createElement('span');
      let input;
      if (f.t === 'select') {
        input = document.createElement('select');
        f.options.forEach(([v, n]) => input.add(new Option(n, v)));
        input.value = String(value);
      } else {
        input = document.createElement('input');
        input.type = f.t === 'check' ? 'checkbox' : f.t;
        if (f.t === 'range') { input.min = f.min; input.max = f.max; input.step = f.step; }
        if (f.t === 'check') input.checked = !!value; else input.value = value;
      }
      const label = () => { text.textContent = f.t === 'range' ? `${f.label}: ${input.value}` : f.label; };
      label();
      const read = () => f.t === 'check' ? input.checked : f.t === 'range' ? Number(input.value) : input.value;
      input.addEventListener('input', () => { label(); onInput(read()); });
      input.addEventListener('change', () => { onInput(read()); onDone(); });
      if (f.t === 'check') row.append(input, text); else row.append(text, input);
      row.dataset.k = f.k;
      return row;
    }
    // Un bloque con casilla para prenderlo y sus campos adentro
    function block(key, def, saved, open, write, done, toggleOpen) {
      const box = document.createElement('details');
      box.dataset.fx = key;
      box.open = open;
      const head = document.createElement('summary');
      if (!def.always) {
        const on = document.createElement('input');
        on.type = 'checkbox';
        on.checked = !!(saved && saved.on);
        on.addEventListener('click', ev => ev.stopPropagation());
        on.addEventListener('change', () => { write({ on: on.checked }); if (on.checked) box.open = true; done(); });
        head.appendChild(on);
      }
      head.appendChild(document.createTextNode(def.title));
      box.appendChild(head);
      box.addEventListener('toggle', () => toggleOpen(box.open));
      const values = merged(def, saved);
      def.fields.forEach(f => box.appendChild(control(f, values[f.k], v => {
        const patch = { [f.k]: v };
        if (!def.always && !(saved && saved.on)) { patch.on = true; const on = head.querySelector('input'); if (on) on.checked = true; }
        saved = Object.assign({}, saved, patch);
        write(patch);
      }, done)));
      return box;
    }

    // --- seccion de la pieza, en el panel de la derecha
    const section = document.createElement('div');
    section.id = 'fxSection';
    section.className = 'prop-section-block prop-cat-fx';
    section.style.display = 'none';
    section.innerHTML = '<div class="prop-section-header"><span>Efectos ✨</span><span class="prop-section-caret">▼</span></div><div class="prop-group"></div>';
    section.firstChild.addEventListener('click', () => section.classList.toggle('collapsed'));
    app.after.after(section);
    const body = section.lastChild;
    const opened = new Set();
    function sync() {
      const targetsList = app.targets(), chosen = app.selected();
      section.style.display = chosen.length ? '' : 'none';
      body.textContent = '';
      const chosenId = chosen.length ? chosen[chosen.length - 1].id : null;
      if (chosenId !== pivotShown) handMode(false);
      pivotShown = chosenId != null && opened.has('spin') ? chosenId : null;
      if (!chosen.length) return;
      const last = chosen[chosen.length - 1], e = targetsList[targetsList.length - 1];
      if (targetsList.length > 1) {
        const note = document.createElement('div');
        note.className = 'fx-row';
        note.textContent = `Se le pone a las ${targetsList.length} piezas elegidas.`;
        body.appendChild(note);
      }
      if (e) {
        const lamps = app.targets(), on = lamps.some(t => t.fx?.beam?.on);
        const lamp = button(on ? '✕ Apagar el foco' : '🔦 Que esta pieza sea un foco', () => {
          lamps.forEach(t => {
            const fx = { ...t.fx };
            if (on) {
              if (fx.beam) fx.beam = { ...fx.beam, on: false };
              if (fx.neon?.lamp) delete fx.neon;
            } else {
              const tint = fx.neon?.on ? fx.neon.color || PIECE_FX.neon.fields[0].def : '#ffe6b8';
              fx.beam = fx.beam ? { ...fx.beam, on: true } : { ...lampStart(t), on: true, color: tint };
              if (!fx.neon?.on) fx.neon = { ...fx.neon, on: true, lamp: true, shine: 25, color: fx.beam.color || tint };
            }
            t.fx = fx;
          });
          if (!on) opened.add('beam');
          app.pushHistory();
          sync();
        });
        lamp.id = 'fxLampBtn';
        lamp.title = 'La pieza se prende y tira un haz de luz hacia donde mira. Si tiene varios focos, sale uno de cada uno.';
        body.appendChild(lamp);
      }
      const others = [];
      app.sceneObjects.forEach(o => { if (o !== e && o !== last && usable(o) && !app.sourceOf(o)) others.push([String(o.id), app.nameOf(o)]); });
      // para colgar o pivotar sirve cualquier cosa de la lista de Objetos (grupos y luces tambien)
      const movers = [];
      app.sceneObjects.forEach(o => { if (o !== last && !['spline', 'decal'].includes(o.kind) && !app.sourceOf(o)) movers.push([String(o.id), app.nameOf(o)]); });
      Object.entries(PIECE_FX).forEach(([key, def]) => {
        // el giro va en lo elegido (un grupo gira entero); lo demas, en cada pieza de adentro
        const list = () => key === 'spin' ? app.selected() : app.targets();
        const from = key === 'spin' ? last : e;
        if (!from) return;
        const d = { ...def, fields: def.fields.map(f => f.k === 'piece' ? { ...f, options: f.options.concat(others) }
          : f.k === 'aim' ? { ...f, options: f.options.concat(movers.filter(([v]) => v !== String(from.id))) }
          : f.k === 'to' ? { ...f, options: f.options.concat(others) }
          : f.k === 'hang' ? { ...f, options: f.options.concat(movers) }
          : f.k === 'pivot' ? { ...f, options: f.options.concat(movers.map(([v, n]) => [v, 'Centro de «' + n + '»'])) } : f) };
        let fresh = false;
        const write = patch => list().forEach(t => {
          const old = t.fx && t.fx[key];
          const next = { ...old, ...patch };
          if (key === 'beam') {
            if (!old) { Object.assign(next, lampStart(t), patch); fresh = true; }
            else if (patch.dir === 'auto') delete next.dirs;
          }
          if (key === 'spin') {
            if (next.hang === String(t.id)) next.hang = '';
            // si solo se cuelga o se posa, que no salga girando solo
            if (next.speed === undefined && ['hang', 'ang', 'ang2', 'pivot', 'swing', 'swing2'].some(k => k in patch)) next.speed = 0;
            if (['speed', 'axis', 'swing', 'swing2', 'period', 'period2', 'rosca', 'rv', 'paso', 'reco'].some(k => k in patch)) { t._spinA = 0; t._spinT = 0; }
          }
          t.fx = { ...t.fx, [key]: next };
        });
        const box = block(key, d, from.fx && from.fx[key], opened.has(key), write, () => { app.pushHistory(); if (fresh) { opened.add(key); sync(); } },
          o => {
            if (o) opened.add(key); else opened.delete(key);
            if (key === 'spin') { if (!o) handMode(false); pivotShown = o ? last.id : null; }
          });
        if (key === 'spin') spinExtras(box, last);
        if (key === 'parts') {
          const more = particleControls(box, from.fx && from.fx.parts, write, () => { opened.add('parts'); app.pushHistory(); sync(); });
          more.open = opened.has('partsMore');
          more.addEventListener('toggle', ev => { ev.stopPropagation(); if (more.open) opened.add('partsMore'); else opened.delete('partsMore'); });
        }
        body.appendChild(box);
      });
      const see = document.createElement('button');
      see.className = 'context-btn';
      see.style.justifyContent = 'center';
      see.textContent = 'Volver transparente esta pieza (para ver por dentro)';
      see.addEventListener('click', () => app.makeSeeThrough(app.targets()));
      body.querySelector('[data-fx="flow"]')?.appendChild(see);
      // copiar de una pieza a otras (de quien cuelga y su pivote no se copian: son de cada una)
      const everyone = () => Array.from(new Set(app.targets().concat(app.selected())));
      const own = ['hang', 'pivot', 'pv'];
      body.appendChild(button('📋 Copiar efectos de esta pieza', () => {
        copied = JSON.parse(JSON.stringify(e?.fx || last.fx || {}));
        if (last.fx?.spin) copied.spin = { ...last.fx.spin };
        if (copied.spin) own.forEach(k => delete copied.spin[k]);
        app.toast(Object.keys(copied).length ? 'Efectos copiados. Elige otras piezas y toca «Pegar».' : 'Esta pieza no tiene efectos.', 'info');
        sync();
      }));
      if (copied && Object.keys(copied).length) body.appendChild(button('📥 Pegar efectos', () => {
        everyone().forEach(t => {
          const next = { ...t.fx };
          Object.entries(copied).forEach(([k, v]) => {
            // el giro va en lo elegido (un grupo gira entero), lo demas en cada pieza
            if (!(k === 'spin' ? app.selected() : app.targets()).includes(t)) return;
            if (k === 'beam') { next[k] = { ...v }; delete next[k].dirs; return; } // cada pieza mira hacia su lado
            next[k] = k === 'spin' ? { ...v, ...Object.fromEntries(own.filter(o => next.spin?.[o] !== undefined).map(o => [o, next.spin[o]])) } : { ...v };
          });
          t.fx = next;
          t._spinA = 0; t._spinT = 0;
        });
        app.pushHistory();
        sync();
      }));
      if (everyone().some(t => t.fx)) body.appendChild(button('✕ Quitar todos los efectos', () => {
        everyone().forEach(t => { delete t.fx; });
        app.pushHistory();
        sync();
      }));
    }
    let copied = null;

    // botones del bloque de giro: pivote a mano, armado solo y luces colgadas
    function spinExtras(box, e) {
      const btn = (text, fn) => {
        const b = button(text, fn);
        b.style.cssText += ';margin-bottom:6px;white-space:normal;height:auto;line-height:1.35;padding:6px 8px';
        return b;
      };
      const first = box.querySelector('[data-k="axis"]');
      const hand = btn(pivotHand ? '✔ Listo con el pivote' : '✋ Mover el pivote a mano', () => {
        if (!(e.fx && e.fx.spin && e.fx.spin.on)) e.fx = { ...e.fx, spin: { ...(e.fx && e.fx.spin), on: true, speed: e.fx?.spin?.speed ?? 0 } };
        handMode(!pivotHand);
        opened.add('spin');
        sync();
      });
      box.insertBefore(hand, first);
      box.insertBefore(btn('🔩 Calzar en el agujero más cercano', () => {
        restoreSpin();
        const result = seatScrew(app.sceneObjects, e);
        app.toast(result.text, result.ok ? 'success' : 'info');
        if (!result.ok) return;
        app.sceneObjects.forEach(o => { o._spinA = 0; o._spinT = 0; });
        app.pushHistory();
      }), first);
      box.appendChild(btn('⚙ Pivotes automáticos para todo el aparato', () => {
        const ids = app.parts();
        autoJoints(ids);
        opened.add('spin');
        sync();
      }));
      box.appendChild(btn(showRest ? '▶ Volver a ver la pose y el movimiento' : '⏸ Ver las piezas en su sitio (para editar)', () => { showRest = !showRest; sync(); }));
      // luces que se mueven con esta pieza
      const hung = [], free = [];
      app.sceneObjects.forEach(o => {
        if (!app.isLightKind(o.kind)) return;
        (o.fx?.spin?.on && o.fx.spin.hang === String(e.id) ? hung : free).push(o);
      });
      hung.forEach(l => box.appendChild(btn(`✕ Soltar la luz «${app.nameOf(l)}»`, () => {
        l.fx = { ...l.fx, spin: { ...l.fx.spin, on: false, hang: '' } };
        app.pushHistory();
        sync();
      })));
      if (free.length) {
        const row = control(select('lamp', 'Pegarle una luz (se mueve con ella)', [['', 'Elegir luz…']].concat(free.map(l => [String(l.id), app.nameOf(l)]))), '', () => {}, () => {});
        row.querySelector('select').addEventListener('change', ev => {
          const l = app.sceneObjects.get(Number(ev.target.value));
          if (!l) return;
          l.fx = { ...l.fx, spin: { on: true, hang: String(e.id), speed: 0, pivot: 'center' } };
          app.pushHistory();
          sync();
        });
        box.appendChild(row);
      }
    }

    // --- panel de ambiente, sobre la vista
    const panel = document.createElement('div');
    panel.id = 'fxEnvPanel';
    ['pointerdown', 'pointerup', 'wheel', 'dblclick', 'contextmenu'].forEach(n => panel.addEventListener(n, ev => ev.stopPropagation()));
    app.wrap.appendChild(panel);
    const openBtn = document.createElement('button');
    openBtn.className = 'vp-pill-btn';
    openBtn.textContent = 'Efectos';
    openBtn.title = 'Música, piso, neblina y desenfoque';
    app.bar.appendChild(openBtn);
    const showBtn = document.createElement('button');
    showBtn.className = 'vp-pill-btn';
    showBtn.id = 'fxShowBtn';
    showBtn.textContent = '🎆 En vivo';
    showBtn.title = 'Ver la escena como en el show: a oscuras, con glow fuerte, piso que refleja y humo. Vuelve a tocar para apagarlo.';
    showBtn.addEventListener('click', () => {
      env = { ...env, show: { ...env.show, on: !(env.show && env.show.on) } };
      markShow();
      app.envChanged();
      if (panel.style.display === 'flex') syncEnv();
    });
    app.bar.appendChild(showBtn);
    const airBtn = document.createElement('button');
    airBtn.className = 'vp-pill-btn';
    airBtn.id = 'fxAirBtn';
    airBtn.textContent = '🌫️ Humo en luces';
    airBtn.title = 'Las luces, los haces y las piezas con glow se ven en el aire, con humo que se mueve. Vuelve a tocar para apagarlo.';
    airBtn.addEventListener('click', () => {
      const on = !(env.vol && env.vol.on);
      env = { ...env, vol: { ...env.vol, on } };
      if (on) envOpened.add('vol');
      markShow();
      app.envChanged();
      toggle(on);
      if (!on) return;
      let any = false;
      app.sceneObjects.forEach(e => { if (app.isLightKind(e.kind) || ['beam', 'light', 'neon', 'holo', 'parts'].some(k => e.fx?.[k]?.on)) any = true; });
      if (!any) app.toast('Para ver el humo hace falta algo que alumbre: agrega un foco, o elige una pieza y toca «Que esta pieza sea un foco» (Material → Efectos).', 'info');
    });
    app.bar.appendChild(airBtn);
    const markShow = () => { showBtn.classList.toggle('active', !!(env.show && env.show.on)); app.wrap.ownerDocument.getElementById('fxAirBtn')?.classList.toggle('active', !!(env.vol && env.vol.on)); };
    const envOpened = new Set();
    const button = (text, fn) => {
      const b = document.createElement('button');
      b.className = 'context-btn';
      b.style.justifyContent = 'center';
      b.textContent = text;
      b.addEventListener('click', fn);
      return b;
    };
    function syncEnv() {
      panel.textContent = '';
      const title = document.createElement('h4');
      title.append('Efectos de la escena');
      const close = button('✕', () => toggle(false));
      close.style.width = '34px';
      title.appendChild(close);
      panel.appendChild(title);
      panel.appendChild(button(playing ? '⏸ Pausar los efectos' : '▶ Mover los efectos', () => { playing = !playing; if (!playing) playSong(false); syncEnv(); }));
      // video de la vista actual, cuadro a cuadro
      const videoRow = document.createElement('div');
      videoRow.style.cssText = 'display:flex;gap:6px';
      const select = options => { const el = document.createElement('select'); el.className = 'axis-input'; el.style.cssText = 'flex:1;min-width:0;padding:5px'; options.forEach(([v, n]) => el.add(new Option(n, v))); return el; };
      const secs = select([[5, '5 s'], [10, '10 s'], [20, '20 s'], [30, '30 s'], [60, '1 min'], [120, '2 min'], [180, '3 min']]);
      secs.value = String(videoPrefs.seconds);
      const size = select([['1920x1080', 'Full HD'], ['3840x2160', '4K'], ['1280x720', 'HD'], ['1080x1920', 'Vertical']]);
      size.value = videoPrefs.size;
      secs.addEventListener('change', () => { videoPrefs.seconds = Number(secs.value); });
      size.addEventListener('change', () => { videoPrefs.size = size.value; });
      videoRow.append(secs, size);
      panel.append(videoRow, button('🎬 Guardar video de esta vista', () => { toggle(false); app.saveView(videoPrefs); }));
      const file = document.createElement('input');
      file.type = 'file';
      file.accept = 'audio/*';
      file.style.display = 'none';
      file.addEventListener('change', () => {
        const f = file.files[0];
        if (!f) return;
        store('readwrite', s => s.put({ blob: f, name: f.name }, 'actual')).catch(() => app.toast('La canción no quedó guardada en el navegador', 'error'));
        playing = true;
        useSong(f, f.name).then(() => { audio.el.currentTime = 0; playSong(true); syncEnv(); })
          .catch(() => app.toast('No pude leer esa canción. Prueba con un MP3.', 'error'));
      });
      // el nombre de la cancion se recorta con "…"; entero al dejar el puntero encima
      const songBtn = button('🎵', () => file.click());
      const songName = document.createElement('span');
      songName.textContent = audio.name || 'Elegir música…';
      songName.style.cssText = 'min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
      songBtn.appendChild(songName);
      songBtn.style.minWidth = '0';
      if (audio.name) songBtn.title = audio.name + ' (toca para cambiarla)';
      panel.append(file, songBtn);
      if (audio.name) {
        const on = audio.el && !audio.el.paused;
        panel.appendChild(button(on ? '⏸ Parar música' : '▶ Tocar música', () => { playSong(!on); setTimeout(syncEnv, 80); }));
      }
      const songHint = document.createElement('div');
      songHint.className = 'fx-row';
      songHint.id = 'fxSongHint';
      songHint.textContent = 'La música mueve solo los efectos donde elijas «Con música»: glow, luces, rayos, partículas, giros y piso de luces.';
      panel.appendChild(songHint);
      const hint = document.createElement('div');
      hint.className = 'fx-row';
      hint.textContent = 'Los efectos de cada pieza están a la derecha, en Material → Efectos.';
      panel.appendChild(hint);
      Object.entries(ENV_FX).forEach(([key, def]) => {
        panel.appendChild(block(key, def, key === 'show' ? showSaved() : env[key], envOpened.has(key),
          patch => { env = { ...env, [key]: { ...env[key], ...patch } }; markShow(); },
          () => app.envChanged(),
          o => { if (o) envOpened.add(key); else envOpened.delete(key); }));
      });
    }
    function toggle(open) {
      panel.style.display = open ? 'flex' : 'none';
      openBtn.classList.toggle('active', open);
      if (open) syncEnv();
    }
    openBtn.addEventListener('click', () => toggle(panel.style.display === 'none' || !panel.style.display));
    return { sync, song: () => { if (panel.style.display === 'flex') syncEnv(); }, env: () => { markShow(); if (panel.style.display === 'flex') syncEnv(); } };
  }

  return {
    tick, draw, applySpin, restoreSpin,
    // Para el render realista: la pieza con glow emite luz de verdad; los
    // ayudantes que el trazador no entiende se esconden. Devuelve como deshacerlo.
    forRender() {
      applySpin(true);
      const undo = [restoreSpin];
      fxGroup.children.forEach(o => {
        if (o.visible && o !== hall && (!o.isLight || o.userData.shine)) { o.visible = false; undo.push(() => { o.visible = true; }); }
      });
      glowing.forEach(g => (Array.isArray(g.mesh.material) ? g.mesh.material : [g.mesh.material]).forEach(m => {
        if (!m.emissive) return;
        const color = m.emissive.clone(), power = m.emissiveIntensity;
        m.emissive.set(g.color);
        m.emissiveIntensity = g.k * (0.6 + g.shine * 2.4);
        undo.push(() => { m.emissive.copy(color); m.emissiveIntensity = power; });
      }));
      // lo que brilla alumbra como una lampara con la forma de la pieza
      const wide = floorFrame().max * 0.55;
      glowing.forEach((g, mesh) => {
        if (!(g.shine > 0) || !(g.k > 0)) return;
        const reach = Math.max(frameOf(g.mesh).mid * 3, wide) * g.reach * 0.13;
        mesh.userData.renderLamp = { color: g.color, power: lampPower(g) * reach * reach };
        undo.push(() => { delete mesh.userData.renderLamp; });
      });
      return () => undo.reverse().forEach(f => f());
    },
    dressHolo: () => hologram.dress(),
    // hay algo que dibujar encima de la imagen del ✨ Render
    hasEffects(camera) {
      if (hasGlow() || (smoke && smoke.visible) || (wet && wet.visible) || camera.userData.blur) return true;
      if ([...app.sceneObjects.values()].some(e => e.fx && Object.values(e.fx).some(f => f && f.on))) return true;
      let some = false;
      fxGroup.children.forEach(o => { if (o !== hall && o !== pool && o !== axisLine && !o.isLight) o.traverseVisible(c => { if (c.isMesh || c.isSprite || c.isPoints || c.isLine) some = true; }); });
      const marks = new Set(app.marks().filter(Boolean));
      const visit = o => {
        if (some || !o.visible || o === fxGroup || marks.has(o)) return;
        if (o.userData.fxGlow || o.isMesh && o.material.isShaderMaterial && !o.material.isShadowMaterial) some = true;
        o.children.forEach(visit);
      };
      visit(scene);
      return some;
    },
    // la tarjeta grafica se perdio y volvio: las sombras guardadas quedaron vacias
    viewRestored() { shine.forEach(l => { l.userData.stale = true; }); },
    // cuanto bajan las luces y el fondo con En vivo, Humo en luces o Entorno, y si el piso refleja
    mood() {
      const a = ambOf(), sw = showOf(), dim = sw || volOf(), k = dim ? 1 - dim.dark / 100 : 1;
      const w = env.wet && env.wet.on ? merged(ENV_FX.wet, env.wet).str : sw && sw.floor ? 85 : 0;
      return { light: (a ? a.light / 100 : 1) * k, env: (a ? a.envI / 100 : 1) * (dim ? 0.06 + 0.94 * k : 1),
        dark: 1 - k, night, mirror: w / 100 };
    },
    // se eligio otro ambiente: En vivo lo muestra
    lookChosen() {
      if (!env.show || env.show.dark === undefined) return ui.env();
      const { dark, ...rest } = env.show;
      env = { ...env, show: rest };
      ui.env();
      app.envChanged();
    },
    syncUI: () => ui.sync(),
    getEnv: () => JSON.parse(JSON.stringify(env)),
    setEnv(value) { env = value ? JSON.parse(JSON.stringify(value)) : {}; ui.env(); },
    videoSize: () => videoPrefs.size,
    song: () => audio.buffer,
    quiet: () => { playSong(false); pivotShown = null; handMode(false); dot.style.display = 'none'; axisLine.visible = false; },
    group: fxGroup,
    _glowing: glowing, _parts: parts, _volumes: () => volumes
  };
}
