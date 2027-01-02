// "Formar con particulas": miles de puntitos con los colores del modelo
// llegan volando y arman lo que este elegido (un GLB importado, un grupo o
// una pieza). Al terminar aparece el modelo de verdad. No cambia el proyecto.
import * as THREE from './three.module.js';

const STYLES = { suelo: 'Desde el suelo', torbellino: 'Torbellino', lejos: 'Desde todos lados', cielo: 'Caen del cielo' };
const COUNTS = { pocas: ['Pocas', 25000, 12000], normal: ['Normal', 60000, 25000], muchas: ['Muchas', 150000, 50000] };
const DEFAULTS = { style: 'suelo', count: 'normal', seconds: 5, size: 100, end: 'modelo', loop: false };
const LEAD = 0.5, FADE = 0.7, HOLD = 2, HIDDEN = 30; // segundos; capa que la camara no ve
const KEY = 'editor3d_formar';

const VERT = `
  attribute vec3 iTo, iFrom, iCol, iNor; attribute vec2 iSeed;
  uniform float uP, uShrink, uTime, uSize, uTurns; uniform vec3 uCenter;
  varying vec3 vCol; varying vec2 vUv;
  void main(){
    float k = clamp(uP * 1.6 - iSeed.x * 0.6, 0.0, 1.0);
    float e = k * k * (3.0 - 2.0 * k);
    float left = 1.0 - e;
    vec3 p = mix(iFrom, iTo, e);
    float a = left * uTurns * (0.6 + iSeed.y * 0.8);
    vec3 d = p - uCenter;
    p.x = uCenter.x + d.x * cos(a) - d.z * sin(a);
    p.z = uCenter.z + d.x * sin(a) + d.z * cos(a);
    p += vec3(sin(uTime * 1.7 + iSeed.y * 40.0), sin(uTime * 2.3 + iSeed.y * 71.0), cos(uTime * 1.3 + iSeed.y * 23.0)) * uSize * 2.5 * left;
    // luz sencilla para que se note el volumen, como en la vista
    float sun = max(dot(iNor, normalize(vec3(0.45, 0.8, 0.4))), 0.0);
    float light = 0.5 + 0.18 * iNor.y + 0.6 * sun;
    vCol = iCol * mix(1.0, light, e);
    vUv = position.xy * 2.0;
    vec4 mv = viewMatrix * vec4(p, 1.0);
    mv.xy += position.xy * uSize * (0.75 + iSeed.y * 0.5) * mix(0.7, 1.0, e) * uShrink;
    gl_Position = projectionMatrix * mv;
  }`;
const FRAG = `
  varying vec3 vCol; varying vec2 vUv;
  void main(){
    if (dot(vUv, vUv) > 1.0) discard;
    gl_FragColor = vec4(vCol, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

const linear = v => v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);

// pixeles de una textura, una sola vez por armado
function pixelsOf(map, cache) {
  if (!map || !map.image) return null;
  if (cache.has(map)) return cache.get(map);
  let out = null;
  const img = map.image, w0 = img.width || img.videoWidth, h0 = img.height || img.videoHeight;
  if (w0 && h0) {
    const k = Math.min(1, 1024 / Math.max(w0, h0));
    const cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(w0 * k));
    cv.height = Math.max(1, Math.round(h0 * k));
    const g = cv.getContext('2d', { willReadFrequently: true });
    try {
      g.drawImage(img, 0, 0, cv.width, cv.height);
      out = g.getImageData(0, 0, cv.width, cv.height);
    } catch { out = null; } // imagen de otro sitio: queda el color solo
  }
  if (out && map.matrixAutoUpdate) map.updateMatrix();
  cache.set(map, out);
  return out;
}

// Reparte N puntos por la superficie de las mallas, cada uno con su color
export function samplePoints(meshes, N) {
  const parts = [];
  let total = 0;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), ab = new THREE.Vector3(), ac = new THREE.Vector3();
  meshes.forEach(mesh => {
    const geo = mesh.geometry, pos = geo && geo.attributes.position;
    if (!pos || !pos.count) return;
    mesh.updateWorldMatrix(true, false);
    const index = geo.index, count = (index ? index.count : pos.count) / 3 | 0;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const matOf = i => mats.length > 1 && geo.groups.length
      ? mats[(geo.groups.find(g => i * 3 >= g.start && i * 3 < g.start + g.count) || geo.groups[0]).materialIndex] || mats[0]
      : mats[0];
    for (let i = 0; i < count; i++) {
      const ids = [0, 1, 2].map(k => index ? index.getX(i * 3 + k) : i * 3 + k);
      const mat = matOf(i);
      if (!mat || mat.visible === false) continue;
      a.fromBufferAttribute(pos, ids[0]).applyMatrix4(mesh.matrixWorld);
      b.fromBufferAttribute(pos, ids[1]).applyMatrix4(mesh.matrixWorld);
      c.fromBufferAttribute(pos, ids[2]).applyMatrix4(mesh.matrixWorld);
      const cross = ab.subVectors(b, a).cross(ac.subVectors(c, a));
      // el vidrio lleva menos puntos, para que se vea lo de adentro
      const weight = cross.length() * (mat.transparent ? Math.max(0.12, mat.opacity) : 1);
      if (!(weight > 0)) continue;
      total += weight;
      parts.push({ geo, ids, mat, at: total, p: [a.clone(), b.clone(), c.clone()], n: cross.clone().normalize(), area: cross.length() / 2 });
    }
  });
  if (!parts.length) return null;

  const to = new Float32Array(N * 3), col = new Float32Array(N * 3), nor = new Float32Array(N * 3);
  const textures = new Map(), color = new THREE.Color(), uv = new THREE.Vector2(), P = new THREE.Vector3();
  let t = 0, area = 0;
  parts.forEach(x => { area += x.area; });
  for (let i = 0; i < N; i++) {
    const want = (i + Math.random()) / N * total;
    while (t < parts.length - 1 && parts[t].at < want) t++;
    const { geo, ids, mat, p, n } = parts[t];
    let u = Math.random(), v = Math.random();
    if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const w = [1 - u - v, u, v];
    P.set(0, 0, 0).addScaledVector(p[0], w[0]).addScaledVector(p[1], w[1]).addScaledVector(p[2], w[2]);
    color.copy(mat.color || color.set(0xcccccc));
    const map = mat.map, img = pixelsOf(map, textures), UV = geo.attributes[map && map.channel ? 'uv' + map.channel : 'uv'];
    if (img && UV) {
      uv.set(0, 0);
      ids.forEach((id, k) => { uv.x += UV.getX(id) * w[k]; uv.y += UV.getY(id) * w[k]; });
      map.transformUv(uv);
      const x = Math.min(img.width - 1, Math.max(0, uv.x * img.width | 0)), y = Math.min(img.height - 1, Math.max(0, uv.y * img.height | 0));
      const o = (y * img.width + x) * 4, srgb = map.colorSpace === THREE.SRGBColorSpace;
      color.r *= srgb ? linear(img.data[o] / 255) : img.data[o] / 255;
      color.g *= srgb ? linear(img.data[o + 1] / 255) : img.data[o + 1] / 255;
      color.b *= srgb ? linear(img.data[o + 2] / 255) : img.data[o + 2] / 255;
    }
    const VC = geo.attributes.color;
    if (mat.vertexColors && VC) {
      let r = 0, g = 0, bl = 0;
      ids.forEach((id, k) => { r += VC.getX(id) * w[k]; g += VC.getY(id) * w[k]; bl += VC.getZ(id) * w[k]; });
      color.r *= r; color.g *= g; color.b *= bl;
    }
    if (mat.emissive && mat.emissiveIntensity > 0) {
      const k = Math.min(1.5, mat.emissiveIntensity);
      color.r += mat.emissive.r * k; color.g += mat.emissive.g * k; color.b += mat.emissive.b * k;
    }
    P.toArray(to, i * 3);
    color.toArray(col, i * 3);
    n.toArray(nor, i * 3);
  }
  return { to, col, nor, area };
}

// De donde sale cada punto
function startPoints(to, style, box) {
  const N = to.length / 3, from = new Float32Array(N * 3), seed = new Float32Array(N * 2);
  const size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
  const R = size.length() / 2 || 1, high = size.y || 1;
  for (let i = 0; i < N; i++) {
    const a = Math.random() * Math.PI * 2, r = Math.random(), h = (to[i * 3 + 1] - box.min.y) / high;
    let x, y, z, delay = h * 0.75 + Math.random() * 0.25; // se arma de abajo hacia arriba
    if (style === 'suelo') {
      const d = R * (0.25 + 0.95 * Math.sqrt(r));
      x = mid.x + Math.cos(a) * d; y = box.min.y; z = mid.z + Math.sin(a) * d;
    } else if (style === 'torbellino') {
      const d = R * (1 + r * 0.8);
      x = mid.x + Math.cos(a) * d; y = box.min.y + Math.random() * high * 0.25; z = mid.z + Math.sin(a) * d;
    } else if (style === 'cielo') {
      x = to[i * 3] + (Math.random() - 0.5) * R * 0.25; y = box.max.y + R * (0.8 + r * 1.6); z = to[i * 3 + 2] + (Math.random() - 0.5) * R * 0.25;
    } else {
      const c = Math.random() * 2 - 1, s = Math.sqrt(1 - c * c), d = R * (1.1 + r * 0.9);
      x = mid.x + Math.cos(a) * s * d; y = Math.max(box.min.y, mid.y + c * d * 0.7); z = mid.z + Math.sin(a) * s * d;
      delay = Math.random();
    }
    from.set([x, y, z], i * 3);
    seed.set([delay, Math.random()], i * 2);
  }
  return { from, seed };
}

export function createGather(ctx) {
  // ctx = { scene, panelAfter, toast, targets(), marks(), saveVideo({seconds}) }
  const opts = { ...DEFAULTS };
  try { Object.assign(opts, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { /* sin memoria */ }
  const remember = () => { try { localStorage.setItem(KEY, JSON.stringify(opts)); } catch { /* sin memoria */ } };

  let run = null; // { mesh, meshes, start, video, t }
  const saved = [];

  function stop() {
    if (!run) return;
    ctx.scene.remove(run.mesh);
    run.mesh.geometry.dispose();
    run.mesh.material.dispose();
    run = null;
    refresh();
  }

  function build() {
    stop();
    const meshes = ctx.targets();
    if (!meshes.length) { ctx.toast('Primero abre o elige el modelo que quieres formar.', 'info'); return false; }
    const touch = matchMedia('(pointer: coarse)').matches;
    const N = (COUNTS[opts.count] || COUNTS.normal)[touch ? 2 : 1];
    const s = samplePoints(meshes, N);
    if (!s) { ctx.toast('Eso no tiene superficie para cubrir con partículas.', 'info'); return false; }
    const box = new THREE.Box3().setFromArray(s.to);
    const { from, seed } = startPoints(s.to, opts.style, box);
    const quad = new THREE.PlaneGeometry(1, 1);
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = quad.index;
    geo.setAttribute('position', quad.attributes.position);
    for (const [name, data, n] of [['iTo', s.to, 3], ['iFrom', from, 3], ['iCol', s.col, 3], ['iNor', s.nor, 3], ['iSeed', seed, 2]])
      geo.setAttribute(name, new THREE.InstancedBufferAttribute(data, n));
    geo.instanceCount = N;
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide,
      uniforms: {
        uP: { value: 0 }, uShrink: { value: 1 }, uTime: { value: 0 },
        // del tamaño justo para que la superficie quede tapada
        uSize: { value: Math.sqrt(s.area / N) * 1.7 * opts.size / 100 },
        uTurns: { value: opts.style === 'torbellino' ? 9 : 0 },
        uCenter: { value: box.getCenter(new THREE.Vector3()) }
      }
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.raycast = () => {};
    ctx.scene.add(mesh);
    run = { mesh, meshes, start: performance.now(), video: false, t: 0, showModel: false };
    refresh();
    return true;
  }

  const total = () => LEAD + opts.seconds + FADE + HOLD;

  // antes de dibujar: avanza las particulas y esconde el modelo mientras tanto
  function apply() {
    if (!run) return;
    if (run.meshes.some(m => !m.parent)) { stop(); return; } // borraron o deshicieron
    let t = run.video ? run.t : (performance.now() - run.start) / 1000;
    const solid = opts.end === 'modelo';
    if (!run.video) {
      const back = total() + opts.seconds * 0.5; // vuelve a desarmarse y empieza otra vez
      if (opts.loop) t %= back;
      else if (t > total() && solid) { stop(); return; }
    }
    let p = Math.min(1, Math.max(0, (t - LEAD) / opts.seconds));
    if (opts.loop && t > total()) p = Math.max(0, 1 - (t - total()) / (opts.seconds * 0.5));
    const after = t - LEAD - opts.seconds;
    const fading = solid && after > 0 && !(opts.loop && t > total());
    const u = run.mesh.material.uniforms;
    u.uP.value = p;
    u.uTime.value = t;
    u.uShrink.value = fading ? Math.max(0, 1 - after / FADE) : 1;
    run.mesh.visible = u.uShrink.value > 0;
    const hide = o => { saved.push([o, o.layers.mask]); o.layers.set(HIDDEN); };
    // el modelo de verdad aparece cuando los puntos ya lo cubren
    if (!fading) run.meshes.forEach(m => {
      hide(m);
      m.children.forEach(c => { if (!run.meshes.includes(c) && !c.userData.ownerId) hide(c); });
    });
    ctx.marks().forEach(o => { if (o && o.visible) { saved.push([o, null]); o.visible = false; } });
  }

  function restore() {
    while (saved.length) {
      const [o, mask] = saved.pop();
      if (mask === null) o.visible = true; else o.layers.mask = mask;
    }
  }

  // ---------- panel ----------
  const style = document.createElement('style');
  style.textContent = `
    #gatherSection .gather-row { display:flex; align-items:center; gap:7px; font-size:11.5px; color:#cfcfcf; }
    #gatherSection .gather-row > span { width:66px; flex:none; color:#a8a8a8; font-size:11px; }
    #gatherSection .gather-row select, #gatherSection .gather-row input[type=range] { flex:1; min-width:0; }
    #gatherSection .gather-row input[type=checkbox] { width:15px; height:15px; flex:none; accent-color:var(--accent); cursor:pointer; }
    #gatherSection select { background:var(--bg-input); color:inherit; border:1px solid #3f3f3f; border-radius:4px; padding:3px 6px; height:26px; box-sizing:border-box; font-size:11px; }
    #gatherSection button[data-a] { background:var(--bg-input); color:inherit; border:1px solid #3f3f3f; border-radius:5px; padding:6px 10px; min-height:28px; cursor:pointer; font-size:11.5px; font-weight:600; box-sizing:border-box; }
    #gatherSection button[data-a]:hover { background:#333740; }
    #gatherSection button[data-a=play] { border-color:#3b82f6; background:#1c2d4a; color:#cfe2ff; }
    #gatherSection .gather-note { font-size:10.5px; color:#8e949f; line-height:1.35; }`;
  document.head.appendChild(style);
  const section = document.createElement('div');
  section.id = 'gatherSection';
  section.className = 'prop-section-block prop-cat-fx';
  const select = (key, label, entries) => `<label class="gather-row"><span>${label}</span><select data-k="${key}">${entries.map(([v, n]) => `<option value="${v}">${n}</option>`).join('')}</select></label>`;
  section.innerHTML = `
    <div class="prop-section-header"><span>🧩 Formar con partículas</span><span class="prop-section-caret">▼</span></div>
    <div class="prop-group" style="display:flex; flex-direction:column; gap:7px;">
      <button type="button" data-a="play">▶ Formar</button>
      ${select('style', 'Llegan', Object.entries(STYLES))}
      ${select('count', 'Cantidad', Object.entries(COUNTS).map(([k, v]) => [k, v[0]]))}
      <label class="gather-row"><span>Tamaño</span><input type="range" data-k="size" min="40" max="250" step="10"></label>
      <label class="gather-row"><span>Demora (s)</span><input type="range" data-k="seconds" min="2" max="15" step="1"></label>
      ${select('end', 'Al final', [['modelo', 'Aparece el modelo'], ['puntos', 'Quedan las partículas']])}
      <label class="gather-row"><input type="checkbox" data-k="loop"> Repetir sin parar</label>
      <button type="button" data-a="video">🎬 Guardar video</button>
      <div class="gather-note">Forma lo que esté elegido; sin nada elegido, todo lo que se ve.</div>
    </div>`;
  ctx.panelAfter.after(section);
  section.querySelector('.prop-section-header').addEventListener('click', () => section.classList.toggle('collapsed'));

  function refresh() {
    section.querySelectorAll('[data-k]').forEach(i => { if (i.type === 'checkbox') i.checked = !!opts[i.dataset.k]; else i.value = opts[i.dataset.k]; });
    const secEl = section.querySelector('[data-sec]');
    if (secEl) secEl.textContent = opts.seconds + ' s';
    section.querySelector('[data-a=play]').textContent = run ? '■ Parar' : '▶ Formar';
  }
  section.querySelectorAll('[data-k]').forEach(input => input.addEventListener('change', () => {
    const k = input.dataset.k;
    opts[k] = input.type === 'checkbox' ? input.checked : input.type === 'range' ? Number(input.value) : input.value;
    remember();
    if (run) build(); else refresh();
  }));
  section.querySelector('[data-a=play]').addEventListener('click', () => { if (run) stop(); else build(); });
  section.querySelector('[data-a=video]').addEventListener('click', () => {
    if (!build()) return;
    run.video = true;
    ctx.saveVideo({ seconds: total() });
  });
  refresh();

  return {
    apply, restore, stop,
    videoFrame(t) { if (run && run.video) run.t = t; },
    videoEnd() { if (run && run.video) stop(); },
    get playing() { return !!run; },
    // para las pruebas
    _seek(t) { if (run) run.start = performance.now() - t * 1000; }
  };
}
