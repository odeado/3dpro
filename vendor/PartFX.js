// Efectos por pieza y de ambiente, al estilo del editor 3D de ExploradorR:
// glow de neon, resplandor, haz de luz, giro, rayo electrico, cosas que corren
// por dentro de un tubo, piso mojado / de luces, neblina, desenfoque y musica.
// Cada pieza guarda lo suyo en entry.fx; el ambiente va aparte, en el proyecto.
// Los ayudantes (haces, rayos, luces...) viven en un grupo propio: no se eligen,
// no se exportan ni entran al despiece.
import { Reflector } from './three-addons/Reflector.js';

const BANDS = [['all', 'Toda la música'], ['bass', 'Graves (bombo, bajo)'], ['mid', 'Medios (voz, guitarra)'], ['high', 'Agudos (platillos)']];
const MODES = [['', 'No'], ['vol', 'Más fuerte cuando suena más'], ['beat', 'Salta en cada golpe'], ['even', 'Solo golpes pares'], ['odd', 'Solo golpes impares']];
const range = (k, label, min, max, def, step = 1) => ({ t: 'range', k, label, min, max, def, step });
const color = (k, label, def) => ({ t: 'color', k, label, def });
const select = (k, label, options, def) => ({ t: 'select', k, label, options, def: def ?? options[0][0] });
const check = (k, label, def = false) => ({ t: 'check', k, label, def });
const music = () => [select('mm', 'Con música', MODES), select('mb', 'Qué parte de la música', BANDS)];

// Lo que se le puede poner a una pieza
export const PIECE_FX = {
  neon: { title: '💡 Glow de neón', fields: [
    color('color', 'Color', '#22e6ff'), range('int', 'Intensidad', 0, 300, 100), range('core', 'Centro blanco', 0, 100, 25), range('shine', 'Alumbra lo que tiene cerca', 0, 300, 100),
    range('reach', 'Hasta dónde alumbra', 20, 400, 100), ...music()] },
  light: { title: '✨ Resplandor (alumbra lo cercano)', fields: [
    color('color', 'Color de la luz', '#ffd9a0'), range('int', 'Fuerza', 0, 400, 100), range('reach', 'Alcance', 20, 800, 200),
    range('flare', 'Destello de lente', 0, 100, 40), ...music()] },
  beam: { title: '🔦 Haz de luz', fields: [
    select('style', 'Estilo', [['soft', 'Foco suave'], ['laser', 'Láser (rayo fino)']]),
    select('dir', 'Hacia dónde sale', [['-y', 'Abajo'], ['+y', 'Arriba'], ['+x', 'Derecha (X)'], ['-x', 'Izquierda (−X)'], ['+z', 'Adelante (Z)'], ['-z', 'Atrás (−Z)']]),
    color('color', 'Color', '#8fd0ff'), range('len', 'Largo (%)', 20, 1500, 400), range('angle', 'Apertura (°)', 1, 60, 16),
    range('int', 'Intensidad', 0, 250, 100), range('fan', 'Abanico: cuántos rayos', 1, 9, 1), range('spread', 'Abanico: apertura (°)', 5, 160, 60),
    range('smoke', 'Humo dentro del haz', 0, 100, 35), check('lit', 'Que alumbre las piezas', true), ...music()] },
  spin: { title: '🔄 Giro', fields: [
    select('axis', 'Eje', [['y', 'Vertical (como un plato)'], ['x', 'X (como una rueda de lado)'], ['z', 'Z (hacia la cámara)']]),
    range('speed', 'Giro continuo (°/s)', -360, 360, 45), range('swing', 'Vaivén hasta (±°)', 0, 180, 0),
    range('period', 'Vaivén: duración (s)', 1, 20, 4), select('pivot', 'Gira alrededor de', [['', 'Su propio centro']]), ...music()] },
  bolt: { title: '⚡ Rayo eléctrico', fields: [
    select('to', 'Va hasta', [['', 'Sus dos puntas']]), color('color', 'Color', '#4aa8ff'), range('width', 'Grosor (%)', 20, 400, 100),
    range('jag', 'Qué tan torcido (%)', 0, 300, 100), range('threads', 'Hilos', 1, 4, 2), ...music()] },
  flow: { title: '🫧 Por dentro (tubos)', fields: [
    select('kind', 'Qué corre por dentro', [['particles', 'Partículas'], ['lava', 'Lava'], ['liquid', 'Líquido'], ['bolt', 'Rayos']]),
    color('color', 'Color 1', '#0090ff'), color('color2', 'Color 2', '#ff1fb4'), range('speed', 'Velocidad', -300, 300, 100),
    range('count', 'Cantidad de partículas', 10, 600, 150), range('size', 'Grosor / tamaño (%)', 10, 200, 100), ...music()] }
};

export const ENV_FX = {
  halo: { title: 'Halo del neón', always: true, fields: [range('size', 'Tamaño del halo', 0, 100, 50), range('power', 'Fuerza del halo', 0, 300, 100)] },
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

export function initPartFX(app) {
  const THREE = app.THREE;
  const { renderer, scene } = app;
  const fxGroup = new THREE.Group();
  fxGroup.name = 'efectos';
  scene.add(fxGroup);
  const parts = new Map(); // id -> ayudantes de esa pieza
  const glowPass = { value: 0 };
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
    uniforms: { col: { value: new THREE.Color() }, k: { value: 1 }, t: { value: 0 }, smoke: { value: 0 }, hot: { value: 0 }, uPass: glowPass },
    vertexShader: 'varying vec2 vUv; varying vec3 vN, vV, vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; vec4 mv = viewMatrix * w; vN = normalize(normalMatrix * normal); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `uniform vec3 col; uniform float k, t, smoke, hot, uPass; varying vec2 vUv; varying vec3 vN, vV, vW; ${NOISE}
      void main(){
        float edge = pow(abs(dot(normalize(vN), normalize(vV))), 1.6);
        float fade = pow(clamp(vUv.y, 0.0, 1.0), 1.5);
        float n = noise(vec2(vUv.x * 14.0 + t * 0.35, vUv.y * 7.0 + t * 0.9)) * 0.65 + noise(vec2(vUv.x * 31.0 - t * 0.5, vUv.y * 17.0 + t)) * 0.35;
        float a = edge * fade * mix(1.0, n * 1.9, smoke) * k * mix(1.0, 0.35, uPass);
        gl_FragColor = vec4(mix(col, vec3(1.0), hot * edge), a);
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
    }
    const k = beatOf(c);
    p.light.color.set(c.color);
    p.light.position.copy(f.c);
    p.light.distance = f.mid * c.reach / 100 * 3;
    p.light.intensity = c.int / 100 * 2.5 * k;
    p.sprite.visible = c.flare > 0;
    const toCam = app.camera().position.clone().sub(f.c).normalize();
    p.sprite.position.copy(f.c).addScaledVector(toCam, f.max * 0.65);
    p.sprite.scale.setScalar(f.max * (0.6 + c.flare / 100 * 2.4));
    p.sprite.material.color.set(c.color);
    p.sprite.material.opacity = Math.min(1, c.flare / 100 * k);
  }

  // --- haz de luz
  const DIRS = { '+x': [1, 0, 0], '-x': [-1, 0, 0], '+y': [0, 1, 0], '-y': [0, -1, 0], '+z': [0, 0, 1], '-z': [0, 0, -1] };
  function updBeam(p, e, c) {
    const mesh = e.mesh, f = frameOf(mesh), b = boxOf(mesh);
    const local = new THREE.Vector3(...DIRS[c.dir]);
    const at = b.getCenter(V()).add(b.getSize(V()).multiplyScalar(0.5).multiply(local)).applyMatrix4(mesh.matrixWorld);
    const dir = local.clone().applyQuaternion(f.q).normalize();
    const laser = c.style === 'laser';
    const n = Math.max(1, Math.round(c.fan));
    const len = f.mid * c.len / 100;
    const mouth = Math.max(f.mid * 0.08, Math.min(f.s.x, f.s.z, f.s.y) * (laser ? 0.04 : 0.3));
    const far = laser ? mouth * 0.6 : mouth + Math.tan(c.angle * Math.PI / 180) * len;
    const key = [laser, n, len.toFixed(1), mouth.toFixed(2), far.toFixed(1), c.lit].join();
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
      ray.children.forEach((m, j) => {
        const u = m.material.uniforms;
        u.col.value.set(c.color);
        u.k.value = laser ? k * (j ? 0.22 : 1.1) : k * 0.75;
        u.hot.value = laser && !j ? 0.7 : 0;
        u.smoke.value = c.smoke / 100;
        u.t.value = clock;
      });
    });
    if (p.spot) {
      p.spot.color.set(c.color);
      p.spot.position.copy(at);
      p.spot.target.position.copy(at).add(dir);
      p.spot.angle = Math.min(1.4, Math.max(0.03, (laser ? 2 : c.angle) * Math.PI / 180 + (n > 1 ? c.spread * Math.PI / 360 : 0)));
      p.spot.distance = len * 1.4;
      p.spot.intensity = 2.5 * k;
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
    const col = tmpColor.set(o.color).clone(), soft = col.clone().multiplyScalar(0.35), white = col.clone().lerp(new THREE.Color(1, 1, 1), 0.6);
    for (let t = 0; t < o.threads; t++) {
      let prev = null;
      for (let i = 0; i <= SEG; i++) {
        const u = i / SEG, envelope = Math.sin(Math.PI * u) * 0.85 + 0.15;
        const k = step + t * 53 + i;
        const p = at(u).add(new THREE.Vector3(hash(k) - 0.5, hash(k + 17.1) - 0.5, hash(k + 41.7) - 0.5).multiplyScalar(2 * amp * envelope));
        if (prev) {
          segment(m, prev, p, o.r * (t ? 0.45 : 1), t ? col : white);
          if (!t) segment(m, prev, p, o.r * 3, soft);
          if (i % 7 === 3) {
            const tip = p.clone().add(new THREE.Vector3(hash(k + 3) - 0.5, hash(k + 5) - 0.5, hash(k + 9) - 0.5).multiplyScalar(amp * 3));
            segment(m, p, tip, o.r * 0.35, col);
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
      const radius = Math.max(0.01, Math.min(...dims) * 0.35);
      return { radius: Math.min(radius, app.radiusOf(e) || radius), points: world };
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
    zigzag(m, at, { seed: e.id, color: c.color, threads: Math.round(c.threads), jag: c.jag / 100, amp, r: frameOf(e.mesh).mid * 0.012 * c.width / 100 * Math.min(1.6, k) });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }

  // --- por dentro de un tubo
  const flowMat = () => new THREE.ShaderMaterial(additive({
    uniforms: { c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() }, t: { value: 0 }, k: { value: 1 }, lava: { value: 1 }, len: { value: 1 }, uPass: glowPass },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform vec3 c1, c2; uniform float t, k, lava, len, uPass; varying vec2 vUv; ${NOISE}
      void main(){
        float x = vUv.x * len - t, y = vUv.y * 6.2831853;
        vec2 q = vec2(x, sin(y) * 1.6 + cos(y) * 1.1);
        float n = noise(q * 1.3) * 0.6 + noise(q * 3.1 + 7.0) * 0.4;
        vec3 col; float a;
        if (lava > 0.5) { float crack = smoothstep(0.38, 0.72, n); col = mix(c1, c2, crack); a = 0.55 + 0.45 * crack; }
        else { float wave = 0.5 + 0.5 * sin(x * 4.0 + n * 5.0); col = mix(c1, c2, wave * wave); a = 0.5 + 0.35 * n; }
        gl_FragColor = vec4(col, a * k * mix(1.0, 0.55, uPass));
        #include <colorspace_fragment>
      }`
  }));
  const dotMat = () => new THREE.ShaderMaterial(additive({
    uniforms: { k: { value: 1 }, size: { value: 1 }, scale: { value: 500 }, uPass: glowPass },
    vertexShader: 'attribute vec3 col; attribute float s; varying vec3 vC; uniform float size, scale; void main(){ vC = col; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * mv; float persp = projectionMatrix[3][3] > 0.5 ? 1.0 : 1.0 / max(1.0, -mv.z); gl_PointSize = clamp(size * s * scale * persp * projectionMatrix[1][1], 1.0, 256.0); }',
    fragmentShader: 'uniform float k, uPass; varying vec3 vC; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard; gl_FragColor = vec4(mix(vC, vec3(1.0), pow(1.0 - d, 3.0) * 0.6), (1.0 - d * d) * k);\n#include <colorspace_fragment>\n }'
  }));
  function updFlow(p, e, c, dt) {
    const path = pathInside(e), at = sampler(path.points);
    const k = beatOf(c);
    const radius = path.radius * c.size / 100;
    const length = path.points.reduce((s, pt, i) => i ? s + pt.distanceTo(path.points[i - 1]) : 0, 0);
    p.flowT = (p.flowT || 0) + dt * c.speed / 100 * (c.mm ? 0.3 + k : 1);
    const ends = [path.points[0], path.points[path.points.length - 1]].map(v => v.toArray().map(n => n.toFixed(1)).join());
    const key = [c.kind, radius.toFixed(2), length.toFixed(1), Math.round(c.count), ends, path.points.length].join();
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
        const s = sticks(600);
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
        const q = at(u).addScaledVector(s1, Math.cos(ang) * r).addScaledVector(s2, Math.sin(ang) * r);
        pos.setXYZ(i, q.x, q.y, q.z);
        mix.copy(a).lerp(b, u);
        col.setXYZ(i, mix.r, mix.g, mix.b);
      }
      pos.needsUpdate = col.needsUpdate = true;
      p.flow.material.uniforms.k.value = Math.min(1, k) * 0.85;
      p.flow.material.uniforms.size.value = radius * 0.22;
      p.flow.material.uniforms.scale.value = renderer.domElement.height / 2;
    } else if (c.kind === 'bolt') {
      const m = p.flowMesh;
      m.count = 0;
      for (let j = 0; j < 2; j++) zigzag(m, at, { seed: e.id + j * 7, color: j ? c.color2 : c.color, threads: 2, jag: 1.4, amp: radius * 0.8, r: radius * 0.06 * Math.min(1.6, k) });
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    } else {
      const u = p.flow.children[0].material.uniforms;
      u.c1.value.set(c.color); u.c2.value.set(c.color2);
      u.lava.value = c.kind === 'lava' ? 1 : 0;
      u.len.value = Math.max(1, length / Math.max(0.1, radius * 4));
      u.t.value = p.flowT * (c.kind === 'lava' ? 0.5 : 1.6);
      u.k.value = Math.min(1.5, k);
    }
  }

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
    return { x: c.x, y: b.min.y, z: c.z, size: Math.max(s.x, s.z, s.y, 100) * 2.2, max: Math.max(s.x, s.y, s.z, 100) };
  }
  let wet = null, disco = null;
  function updFloor() {
    const w = env.wet && env.wet.on ? merged(ENV_FX.wet, env.wet) : null;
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
        wet.onBeforeRender = function (r, sc, cam) { if (!glowPass.value && !cam.isOrthographicCamera) reflect.apply(this, arguments); };
        fxGroup.add(wet);
      }
      const f = floorFrame();
      wet.visible = !app.camera().isOrthographicCamera;
      wet.position.set(f.x, f.y + f.max * 0.0012, f.z);
      wet.scale.set(f.size, f.size, 1);
      wet.material.uniforms.str.value = w.str / 100;
    } else if (wet) {
      fxGroup.remove(wet); wet.geometry.dispose(); wet.dispose(); wet = null;
    }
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
  function alive(c, key) { return c && c[key] && c[key].on ? merged(PIECE_FX[key], c[key]) : null; }
  const glowing = new Map(); // mesh -> { color, core, k }
  // fixed = { t, dt }: el cuadro exacto de un video; sin eso, el reloj de la pantalla
  let step = 0;
  function tick(fixed) {
    const now = performance.now();
    step = fixed ? fixed.dt : playing ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    if (fixed) clock = fixed.t; else clock += step;
    listen(fixed ? fixed.t : audio.el && !audio.el.paused ? audio.el.currentTime : null);
    glowing.clear();
    const seen = new Set();
    let updated = false;
    app.sceneObjects.forEach(e => {
      const fx = fxOf(e);
      if (!fx || !usable(e) || !shown(e.mesh)) return;
      const neon = alive(fx, 'neon'), light = alive(fx, 'light'), beam = alive(fx, 'beam'), bolt = alive(fx, 'bolt'), flow = alive(fx, 'flow');
      if (neon) glowing.set(e.mesh, { color: neon.color, core: neon.core / 100, k: neon.int / 100 * beatOf(neon), shine: neon.shine / 100, reach: neon.reach / 100, mesh: e.mesh });
      if (!(light || beam || bolt || flow)) return;
      if (!updated) { scene.updateMatrixWorld(); updated = true; }
      seen.add(e.id);
      let p = parts.get(e.id);
      if (!p) parts.set(e.id, p = {});
      if (light) updLight(p, e, light); else if (p.light) { fxGroup.remove(p.light); drop(p.sprite); p.light = p.sprite = null; }
      if (beam) updBeam(p, e, beam); else if (p.beam) { drop(p.beam); if (p.spot) { fxGroup.remove(p.spot.target); drop(p.spot); } p.beam = p.spot = p.beamKey = null; }
      if (bolt) updBolt(p, e, bolt); else if (p.bolt) { drop(p.bolt); p.bolt = null; }
      if (flow) updFlow(p, e, flow, step); else if (p.flow) { drop(p.flow); p.flow = p.flowKey = null; }
    });
    parts.forEach((p, id) => {
      if (seen.has(id)) return;
      if (p.light) fxGroup.remove(p.light);
      drop(p.sprite); drop(p.beam); drop(p.bolt); drop(p.flow);
      if (p.spot) { fxGroup.remove(p.spot.target); drop(p.spot); }
      parts.delete(id);
    });
    updShine(updated);
    updFloor();
  }

  // ---------------- lo que brilla alumbra ----------------
  // Luces de verdad repartidas entre las piezas con glow (las mas cercanas a
  // donde se mira). Van de a 4 para no rearmar los materiales a cada rato.
  const MAX_SHINE = 12;
  const shine = [];
  function updShine(updated) {
    const spots = [];
    if (glowing.size) {
      if (!updated) scene.updateMatrixWorld();
      const reachBase = floorFrame().max * 0.55;
      const eye = app.camera().position;
      glowing.forEach(g => {
        if (!(g.shine > 0)) return;
        const f = frameOf(g.mesh);
        const b = boxOf(g.mesh), size = b.getSize(V()), ws = g.mesh.getWorldScale(V());
        const dims = [Math.abs(size.x * ws.x), Math.abs(size.y * ws.y), Math.abs(size.z * ws.z)];
        const axis = dims.indexOf(Math.max(...dims)), second = [...dims].sort((a, c) => c - a)[1];
        const n = dims[axis] > second * 4 ? 3 : 1; // una linea larga alumbra a lo largo
        for (let i = 0; i < n; i++) {
          const at = b.getCenter(V());
          if (n > 1) at['xyz'[axis]] += size['xyz'[axis]] * (i - 1) * 0.36;
          at.applyMatrix4(g.mesh.matrixWorld);
          spots.push({ at, color: g.color, power: g.k * g.shine * 1.6 / Math.sqrt(n * Math.max(1, glowing.size)), reach: Math.max(f.mid * 3, reachBase) * g.reach, d: at.distanceTo(eye) });
        }
      });
      spots.sort((a, b) => a.d - b.d);
    }
    const want = Math.min(MAX_SHINE, Math.ceil(spots.length / 4) * 4);
    while (shine.length < want) {
      const l = new THREE.PointLight(0xffffff, 0, 1, 0);
      l.userData.shine = true;
      fxGroup.add(l);
      shine.push(l);
    }
    if (!want) while (shine.length) { const l = shine.pop(); fxGroup.remove(l); l.dispose(); }
    shine.forEach((l, i) => {
      const s = spots[i];
      if (!s) { l.intensity = 0; return; }
      l.position.copy(s.at);
      l.color.set(s.color);
      l.distance = s.reach;
      l.intensity = s.power;
    });
  }

  // ---------------- giro (se pone antes de dibujar y se saca despues) ----------------
  const moved = [];
  function applySpin() {
    if (app.busy()) return;
    const list = [];
    app.sceneObjects.forEach(e => {
      const fx = fxOf(e);
      if (!fx || !fx.spin || !fx.spin.on || !e.mesh) return;
      let depth = 0;
      for (let p = e.mesh.parent; p; p = p.parent) depth++;
      list.push({ e, c: merged(PIECE_FX.spin, fx.spin), depth });
    });
    list.sort((a, b) => a.depth - b.depth);
    list.forEach(({ e, c }) => {
      const mesh = e.mesh;
      const k = c.mm ? beatOf(c) : 1;
      e._spinT = (e._spinT || 0) + step;
      e._spinA = ((e._spinA || 0) + step * c.speed * (c.mm ? k : 1)) % 360;
      let angle = e._spinA || 0;
      if (c.swing) angle += Math.sin((e._spinT || 0) / c.period * Math.PI * 2) * c.swing * (c.mm ? Math.min(1.3, k) : 1);
      if (!angle) return;
      mesh.parent.updateWorldMatrix(true, false);
      mesh.updateWorldMatrix(false, false);
      const other = c.pivot && app.sceneObjects.get(Number(c.pivot));
      const target = other && other.mesh.isMesh ? other.mesh : mesh;
      if (target !== mesh) target.updateWorldMatrix(true, false);
      const pivot = target.geometry
        ? boxOf(target).getCenter(V()).applyMatrix4(target.matrixWorld)
        : target.getWorldPosition(V());
      mesh.parent.worldToLocal(pivot);
      const axis = new THREE.Vector3(c.axis === 'x' ? 1 : 0, c.axis === 'y' ? 1 : 0, c.axis === 'z' ? 1 : 0);
      const turn = new THREE.Quaternion().setFromAxisAngle(axis, angle * Math.PI / 180);
      moved.push({ mesh, p: mesh.position.clone(), q: mesh.quaternion.clone() });
      mesh.position.sub(pivot).applyQuaternion(turn).add(pivot);
      mesh.quaternion.premultiply(turn);
      mesh.updateMatrixWorld(true);
    });
  }
  function restoreSpin() {
    while (moved.length) {
      const m = moved.pop();
      m.mesh.position.copy(m.p);
      m.mesh.quaternion.copy(m.q);
      m.mesh.updateMatrixWorld(true);
    }
  }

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
    for (let i = 0; i < LEVELS; i++) T.levels.push([rt(w >> (i + 1), h >> (i + 1)), rt(w >> (i + 1), h >> (i + 1))]);
    targets.set(key, T);
    return T;
  }
  function free(T) {
    T.glow.dispose();
    T.levels.forEach(l => l.forEach(r => r.dispose()));
    if (T.scene) { T.scene.depthTexture.dispose(); T.scene.dispose(); }
  }

  const blackMat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }', fragmentShader: 'void main(){ gl_FragColor = vec4(0.0); }' });
  const glowMats = new Map();
  function glowMat(o) {
    let m = glowMats.get(o);
    if (!m) glowMats.set(o, m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, blending: THREE.NoBlending, uniforms: { col: { value: new THREE.Color() }, a: { value: 0 } },
      vertexShader: 'void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }', fragmentShader: 'uniform vec3 col; uniform float a; void main(){ gl_FragColor = vec4(col, a); }' }));
    return m;
  }
  const hasGlow = () => glowing.size > 0 || parts.size > 0 || !!disco;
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
          const mat = glowMat(o);
          mat.uniforms.col.value.set(g.color).lerp(new THREE.Color(1, 1, 1), g.core * 0.6).multiplyScalar(g.k);
          mat.uniforms.a.value = Math.min(1, g.core * g.k);
          swapped.push([o, o.material]); o.material = mat;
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
  function draw(camera) {
    updFog(camera);
    if (flareTex) parts.forEach(p => { if (p.sprite && p.light) p.sprite.visible = p.sprite.material.opacity > 0.01 && !camera.isOrthographicCamera; });
    const dof = env.dof && env.dof.on && camera.isPerspectiveCamera ? merged(ENV_FX.dof, env.dof) : null;
    const glow = hasGlow();
    if (!dof && !glow) { renderer.render(scene, camera); return; }
    const view = renderer.getViewport(new THREE.Vector4());
    const ratio = renderer.getPixelRatio();
    const w = Math.max(2, Math.round(view.z * ratio)), h = Math.max(2, Math.round(view.w * ratio));
    const T = targetsFor(w, h);
    if (dof) {
      if (!T.scene) {
        T.scene = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 });
        T.scene.depthTexture = new THREE.DepthTexture(w, h);
      }
      renderer.setRenderTarget(T.scene);
      renderer.render(scene, camera);
      const u = dofMat.uniforms;
      u.t.value = T.scene.texture; u.z.value = T.scene.depthTexture;
      u.near.value = camera.near; u.far.value = camera.far;
      u.focus.value = app.focusDistance(camera) * dof.focus / 100;
      u.amount.value = dof.amount / 100 * 0.03;
      u.aspect.value = w / h;
      pass(dofMat, null);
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
      u.w.value = [1 - s * 0.7, 0.9 - s * 0.3, 0.3 + s * 0.6, s * 1.1, s * s * 2];
      u.power.value = halo.power / 100 * 0.6;
      u.sharp.value = T.glow.texture;
      T.levels.forEach(([, b], i) => { u['t' + i].value = b.texture; });
      const auto = renderer.autoClear;
      renderer.autoClear = false;
      pass(mixMat, null);
      renderer.autoClear = auto;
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
      #fxSection details, #fxEnvPanel details { border:1px solid #3a3a3a; border-radius:6px; padding:2px 8px; }
      #fxSection summary, #fxEnvPanel summary { display:flex; align-items:center; gap:8px; cursor:pointer; padding:7px 0; font-size:12px; list-style:none; }
      #fxSection summary::after, #fxEnvPanel summary::after { content:'▸'; margin-left:auto; opacity:.6; }
      #fxSection details[open] > summary::after, #fxEnvPanel details[open] > summary::after { content:'▾'; }
      #fxSection summary input, #fxEnvPanel summary input { width:18px; height:18px; flex:none; }
      .fx-row { display:flex; flex-direction:column; gap:3px; margin:0 0 8px; font-size:11px; color:#b8bec8; }
      .fx-row input[type=range] { width:100%; }
      .fx-row select { background:var(--bg-input,#222); color:inherit; border:1px solid #3f3f3f; border-radius:4px; padding:4px; }
      .fx-row input[type=color] { width:100%; height:26px; background:none; border:1px solid #444; border-radius:4px; padding:0; }
      .fx-row.fx-check { flex-direction:row; align-items:center; gap:8px; }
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
    section.className = 'prop-section-block prop-cat-material';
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
      if (!chosen.length) return;
      const last = chosen[chosen.length - 1], e = targetsList[targetsList.length - 1];
      if (targetsList.length > 1) {
        const note = document.createElement('div');
        note.className = 'fx-row';
        note.textContent = `Se le pone a las ${targetsList.length} piezas elegidas.`;
        body.appendChild(note);
      }
      const others = [];
      app.sceneObjects.forEach(o => { if (o !== e && o !== last && usable(o) && !app.sourceOf(o)) others.push([String(o.id), app.nameOf(o)]); });
      Object.entries(PIECE_FX).forEach(([key, def]) => {
        // el giro va en lo elegido (un grupo gira entero); lo demas, en cada pieza de adentro
        const list = () => key === 'spin' ? app.selected() : app.targets();
        const from = key === 'spin' ? last : e;
        if (!from) return;
        const d = { ...def, fields: def.fields.map(f => (f.k === 'pivot' || f.k === 'to') ? { ...f, options: f.options.concat(others) } : f) };
        const write = patch => list().forEach(t => {
          t.fx = { ...t.fx, [key]: { ...(t.fx && t.fx[key]), ...patch } };
          if (key === 'spin') { t._spinA = 0; t._spinT = 0; }
        });
        body.appendChild(block(key, d, from.fx && from.fx[key], opened.has(key), write, () => app.pushHistory(),
          o => { if (o) opened.add(key); else opened.delete(key); }));
      });
      const see = document.createElement('button');
      see.className = 'context-btn';
      see.style.justifyContent = 'center';
      see.textContent = 'Volver transparente esta pieza (para ver por dentro)';
      see.addEventListener('click', () => app.makeSeeThrough(app.targets()));
      body.querySelector('[data-fx="flow"]')?.appendChild(see);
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
      panel.append(file, button(audio.name ? '🎵 ' + audio.name : '🎵 Elegir música…', () => file.click()));
      if (audio.name) {
        const on = audio.el && !audio.el.paused;
        panel.appendChild(button(on ? '⏸ Parar música' : '▶ Tocar música', () => { playSong(!on); setTimeout(syncEnv, 80); }));
      }
      const hint = document.createElement('div');
      hint.className = 'fx-row';
      hint.textContent = 'Los efectos de cada pieza están a la derecha, en Material → Efectos.';
      panel.appendChild(hint);
      Object.entries(ENV_FX).forEach(([key, def]) => {
        panel.appendChild(block(key, def, env[key], envOpened.has(key),
          patch => { env = { ...env, [key]: { ...env[key], ...patch } }; },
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
    return { sync, song: () => { if (panel.style.display === 'flex') syncEnv(); }, env: () => { if (panel.style.display === 'flex') syncEnv(); } };
  }

  return {
    tick, draw, applySpin, restoreSpin,
    // Para el render realista: la pieza con glow emite luz de verdad; los
    // ayudantes que el trazador no entiende se esconden. Devuelve como deshacerlo.
    forRender() {
      const undo = [];
      fxGroup.children.forEach(o => {
        if (o.visible && (!o.isLight || o.userData.shine)) { o.visible = false; undo.push(() => { o.visible = true; }); }
      });
      glowing.forEach(g => (Array.isArray(g.mesh.material) ? g.mesh.material : [g.mesh.material]).forEach(m => {
        if (!m.emissive) return;
        const color = m.emissive.clone(), power = m.emissiveIntensity;
        m.emissive.set(g.color);
        m.emissiveIntensity = g.k * (0.6 + g.shine * 2.4);
        undo.push(() => { m.emissive.copy(color); m.emissiveIntensity = power; });
      }));
      return () => undo.forEach(f => f());
    },
    syncUI: () => ui.sync(),
    getEnv: () => JSON.parse(JSON.stringify(env)),
    setEnv(value) { env = value ? JSON.parse(JSON.stringify(value)) : {}; ui.env(); },
    videoSize: () => videoPrefs.size,
    song: () => audio.buffer,
    quiet: () => playSong(false),
    group: fxGroup,
    _glowing: glowing, _parts: parts
  };
}
