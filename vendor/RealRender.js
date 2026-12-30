// "Render": imagen y video realistas (trazado de rayos en la tarjeta grafica).
// Copia lo que se ve a una escena aparte y la dibuja en su propio lienzo, sin
// tocar la escena de trabajo. main.js entrega lo que necesita en initRealRender().
import * as THREE from './three.module.js';
import { createCleaner } from './CleanRender.js';
import { blenderState, openBlender, sendScene, blenderFrame, stopBlender, blenderRestarting, saveRender } from './BlenderLink.js';

const PREF_KEY = '3dpro-render';
const FPS = 30;
// ControlCasa, en este mismo computador: muestra girando el modelo que se renderiza
const HOUSE_URL = 'http://127.0.0.1:5009/render-modelo', HOUSE_MAX = 80 * 1024 * 1024;
const LIGHT_SIZE = ['960x540', 'Liviano 960×540'];
const SIZES = [['1280x720', 'HD 1280×720'], ['1920x1080', 'Full HD 1920×1080'], ['2560x1440', '2K 2560×1440'], ['3840x2160', '4K 3840×2160']];
const QUALITY = {
  photo: [[30, 'Rápida (30 pasadas)'], [100, 'Buena (100 pasadas)'], [500, 'Máxima (500 pasadas)']],
  video: [[16, 'Borrador (16 pasadas)'], [32, 'Rápida (32 pasadas)'], [48, 'Buena (48 pasadas)'], [128, 'Muy buena (128 pasadas)'], [400, 'Máxima (400 pasadas)']],
};

// Con Blender: cuantas pasadas son cada calidad de arriba (las limpia el mismo)
const BLENDER_PASSES = { 30: 64, 100: 256, 500: 1024, 16: 16, 32: 32, 48: 64, 128: 128, 400: 400 };
const BLENDER_USED = '3dpro-blender-usado';

const CSS = `
#rrRoot { position:fixed; inset:0; z-index:10000; display:none; background:#17181a; color:#ddd; font:13px system-ui,sans-serif; }
#rrRoot.open { display:flex; }
#rrView { flex:1; min-width:0; min-height:0; display:flex; align-items:center; justify-content:center; padding:10px; }
#rrView canvas { max-width:100%; max-height:100%; object-fit:contain; background:none; }
#rrSide { width:270px; flex:none; overflow-y:auto; padding:12px; background:#232326; border-left:1px solid #3a3a3f; display:flex; flex-direction:column; gap:10px; }
#rrSide label { display:flex; flex-direction:column; gap:3px; }
#rrSide label.row { flex-direction:row; align-items:center; gap:7px; }
#rrSide select, #rrSide button { background:#35353b; border:1px solid #55555c; color:#eee; border-radius:6px; padding:9px; font:inherit; cursor:pointer; }
#rrSide button.big { background:#2c4a33; border-color:#47804f; font-weight:700; }
#rrSide button:disabled, #rrSide select:disabled { opacity:.45; cursor:default; }
#rrSide .head { display:flex; justify-content:space-between; align-items:center; font-size:15px; font-weight:700; }
#rrStatus { min-height:36px; line-height:1.4; }
#rrBar { height:8px; background:#3a3a40; border-radius:4px; overflow:hidden; }
#rrBar i { display:block; height:100%; width:0; background:#5aa96a; }
#rrSide .note { color:#9aa0a8; font-size:11.5px; line-height:1.4; }
@media (max-width:720px) { #rrRoot.open { flex-direction:column; } #rrSide { width:auto; max-height:52%; border-left:0; border-top:1px solid #3a3a3f; } }
`;

const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve));
const clockText = seconds => {
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) return `${s} s`;
  if (s < 3600) return `${Math.floor(s / 60)} min ${s % 60} s`;
  return `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min`;
};

function download(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

// ---------------------------------------------------------------- Escena
// Copia una geometria a numeros normales y solo con lo que el render usa
function bakeGeometry(mesh, entry, material, tile, boxUV) {
  const source = mesh.geometry;
  let geo = new THREE.BufferGeometry();
  const copy = (name, size) => {
    const from = source.attributes[name];
    if (!from) return null;
    const out = new Float32Array(from.count * size);
    for (let i = 0; i < from.count; i++) {
      for (let c = 0; c < size; c++) out[i * size + c] = c < from.itemSize ? from.getComponent(i, c) : 1;
    }
    const attr = new THREE.BufferAttribute(out, size);
    geo.setAttribute(name, attr);
    return attr;
  };
  const position = copy('position', 3);
  if (mesh.isSkinnedMesh) {
    mesh.skeleton.update();
    const v = new THREE.Vector3();
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i);
      mesh.applyBoneTransform(i, v);
      position.setXYZ(i, v.x, v.y, v.z);
    }
  } else copy('normal', 3);
  copy('uv', 2);
  if (material.vertexColors) copy('color', 4);
  if (source.index) geo.setIndex(new THREE.BufferAttribute(Uint32Array.from(source.index.array), 1));
  source.groups.forEach(g => geo.addGroup(g.start, g.count, g.materialIndex));

  if (material.flatShading || tile || !geo.attributes.normal) {
    if (geo.index) {
      const flat = geo.toNonIndexed();
      geo.dispose();
      geo = flat;
    }
    if (material.flatShading || !geo.attributes.normal) geo.computeVertexNormals();
  }
  const count = geo.attributes.position.count;

  // Textura a escala real: la misma proyeccion por caras de la vista 3D
  if (tile) {
    const p = geo.attributes.position, n = geo.attributes.normal;
    const scale = mesh.scale.toArray().map(Math.abs);
    source.computeBoundingBox();
    const size = source.boundingBox.getSize(new THREE.Vector3()).toArray().map((v, i) => v * scale[i]);
    const uv = new Float32Array(count * 2);
    for (let i = 0; i < count; i += 3) {
      const normal = [0, 1, 2].map(c => (n.getComponent(i, c) + n.getComponent(i + 1, c) + n.getComponent(i + 2, c)) / (scale[c] || 1));
      for (let k = i; k < Math.min(count, i + 3); k++) {
        const at = [0, 1, 2].map(c => p.getComponent(k, c) * scale[c]);
        uv.set(boxUV(tile, at, normal, size), k * 2);
      }
    }
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  }

  // Degradado de dos colores: pasa a color por vertice
  if (entry && entry.gradEnabled) {
    source.computeBoundingBox();
    const { min, max } = source.boundingBox;
    const angle = THREE.MathUtils.degToRad(entry.gradAng != null ? entry.gradAng : 90);
    const dx = Math.cos(angle), dy = -Math.sin(angle);
    const ext = Math.max(1e-4, Math.abs((max.x - min.x) / 2 * dx) + Math.abs((max.y - min.y) / 2 * dy));
    const amount = Math.max(0, Math.min(1, entry.gradAmt != null ? entry.gradAmt : 1));
    const a = new THREE.Color(entry.gradA || '#ff4fd8'), b = new THREE.Color(entry.gradB || '#ffd34f');
    const base = material.color, mixed = new THREE.Color();
    const p = geo.attributes.position, colors = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      const t = Math.max(0, Math.min(1, ((p.getX(i) - (max.x + min.x) / 2) * dx + (p.getY(i) - (max.y + min.y) / 2) * dy) / (2 * ext) + 0.5));
      mixed.copy(a).lerp(b, t);
      mixed.setRGB(base.r + (mixed.r - base.r) * amount, base.g + (mixed.g - base.g) * amount, base.b + (mixed.b - base.b) * amount);
      colors.set([mixed.r, mixed.g, mixed.b, 1], i * 4);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 4));
  }

  const n = geo.attributes.position.count;
  if (!geo.index) geo.setIndex(new THREE.BufferAttribute(Uint32Array.from({ length: n }, (_, i) => i), 1));
  if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  if (!geo.attributes.color) geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 4).fill(1), 4));
  if (material.normalMap) geo.computeTangents();
  else geo.setAttribute('tangent', new THREE.BufferAttribute(new Float32Array(n * 4), 4));
  return geo;
}

// Materiales iguales se comparten: una sala grande tiene miles de piezas
function materialFor(source, vertexColors, cache, lamp) {
  const keys = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'alphaMap'];
  const signature = [source.color && source.color.getHex(), source.roughness, source.metalness, source.opacity, source.transparent,
    source.side, source.alphaTest, source.clearcoat, source.transmission, source.ior, source.emissive && source.emissive.getHex(),
    source.emissiveIntensity, vertexColors, lamp, ...keys.map(k => source[k] && source[k].uuid)].join();
  let material = cache.get(signature);
  if (material) return material;
  material = new THREE.MeshPhysicalMaterial();
  if (source.color) material.color.copy(source.color);
  if (vertexColors) material.color.set(0xffffff);
  keys.forEach(k => { material[k] = source[k] || null; });
  material.roughness = source.roughness != null ? source.roughness : 1;
  material.metalness = source.metalness || 0;
  material.opacity = source.opacity;
  material.transparent = source.transparent;
  material.side = source.transmission > 0 ? THREE.DoubleSide : source.side;
  material.alphaTest = source.alphaTest;
  material.vertexColors = vertexColors;
  material.clearcoat = source.clearcoat || 0;
  material.clearcoatRoughness = source.clearcoatRoughness || 0;
  material.transmission = source.transmission || 0;
  material.ior = source.ior || 1.5;
  material.thickness = source.thickness || 0;
  if (source.emissive) {
    material.emissive.copy(source.emissive);
    material.emissiveIntensity = source.emissiveIntensity;
  }
  if (lamp) material.castShadow = false; // la luz sale de adentro de la pieza
  cache.set(signature, material);
  return material;
}

// Sin esto aparecen puntitos muy brillantes cuando un rebote cae pegado a una
// lampara: se le pone un minimo a esa distancia y un tope a cada aporte.
function calmSparks(material) {
  const swap = (from, to) => {
    if (material.fragmentShader.includes(from)) material.fragmentShader = material.fragmentShader.replace(from, to);
    else console.warn('Render: no se pudo ajustar el sombreado', from);
  };
  swap('pow( lightDist, light.decay )', 'pow( max( lightDist, 35.0 ), light.decay )');
  swap('gl_FragColor.rgb += directLightContribution( - ray.direction, surf, state, hitPoint );',
    `vec3 direct = directLightContribution( - ray.direction, surf, state, hitPoint );
    float peak = max( direct.r, max( direct.g, direct.b ) );
    gl_FragColor.rgb += direct * min( 1.0, ( i > 0 ? 0.6 : 8.0 ) / max( peak, 1e-4 ) );`);
  // Con muchas lamparas: mira varias por punto y elige segun cuanto alumbran ahi
  // (antes elegia una cualquiera, y casi siempre tocaba una lejana)
  swap('vec3 directLightContribution( vec3 worldWo,', `LightRecord bestLight( vec3 origin, vec3 normal, vec3 r ) {
      const int LOOK = 16;
      LightRecord best;
      best.pdf = 0.0;
      float sum = 0.0, bestWeight = 0.0, pick = r.y;
      for ( int j = 0; j < LOOK; j ++ ) {
        float at = ( r.x + float( j ) ) / float( LOOK );
        LightRecord one = randomLightSample( lights.tex, iesProfiles, lights.count, origin, vec3( min( at, 0.999999 ), fract( r.yz + float( j ) * vec2( 0.7548777, 0.5698403 ) ) ) );
        float weight = one.pdf > 0.0 ? luminance( one.emission ) * ( max( dot( one.direction, normal ), 0.0 ) + 0.01 ) : 0.0;
        if ( ! ( weight > 0.0 ) ) continue;
        sum += weight;
        float take = weight / sum;
        if ( pick < take ) { best = one; bestWeight = weight; pick = pick / take; } else { pick = ( pick - take ) / ( 1.0 - take ); }
      }
      best.pdf = sum > 0.0 ? bestWeight * float( LOOK ) / sum : 0.0;
      return best;
    }
    vec3 directLightContribution( vec3 worldWo,`);
  swap('LightRecord lightRec = randomLightSample( lights.tex, iesProfiles, lights.count, rayOrigin, rand3( 6 ) );', 'LightRecord lightRec = bestLight( rayOrigin, surf.normal, rand3( 6 ) );');
  // el cielo recibe siempre una parte fija de los intentos
  swap('float lightsDenom;', 'float lightsDenom; float skyShare; uniform vec3 fillLight; uniform float fillReach;');
  swap('float( lights.count + 1u );', 'lights.count != 0u ? float( lights.count ) / 0.75 : 1.0; skyShare = lights.count != 0u ? 0.25 : 1.0;');
  while (material.fragmentShader.includes('envPdf /= lightsDenom;')) swap('envPdf /= lightsDenom;', 'envPdf *= skyShare;');
  swap('if ( ! material.castShadow && isShadowRay ) {', 'if ( ! material.castShadow ) {');
  // luz de relleno: la suma lo que se alcanza a ver desde cada punto, asi los rincones quedan mas oscuros
  swap('// accumulate emissive color', 'if ( i > 0 ) gl_FragColor.rgb += fillLight * surf.color * state.throughputColor * surfaceHit.dist / ( surfaceHit.dist + fillReach );\n// accumulate emissive color');
  material.uniforms.fillLight = { value: new THREE.Color(0) };
  material.uniforms.fillReach = { value: 1 };
  material.needsUpdate = true;
}

export function initRealRender(ctx) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);

  const root = document.createElement('div');
  root.id = 'rrRoot';
  root.innerHTML = `
    <div id="rrView"></div>
    <div id="rrSide">
      <div class="head"><span data-a="title">✨ Render</span><button data-a="close" title="Cerrar (Esc)">✕</button></div>
      <label data-a="motorRow">Quién lo calcula <select data-a="motor"><option value="web">3DPro (en el navegador)</option><option value="blender">Blender (usa toda la tarjeta)</option></select></label>
      <label>Tamaño <select data-a="size"></select></label>
      <label>Calidad <select data-a="quality"></select></label>
      <label>Claridad <input type="range" data-a="bright" data-nobox min="-200" max="200" step="5"></label>
      <label>Fuerza de las lámparas <input type="range" data-a="lamps" data-nobox min="-200" max="300" step="10"></label>
      <label>Luz de relleno <input type="range" data-a="fill" data-nobox min="0" max="200" step="10"></label>
      <label class="row"><input type="checkbox" data-a="smooth"> Suavizar el grano</label>
      <label class="row"><input type="checkbox" data-a="effects"> Efectos (rayos, partículas, glow, humo)</label>
      <label class="row"><input type="checkbox" data-a="floor"> Poner un piso debajo</label>
      <label class="row"><input type="checkbox" data-a="fast"> ⚡ Más rápido (menos rebotes)</label>
      <button class="big" data-a="go"></button>
      <button data-a="test">Probar un cuadro (mitad del camino)</button>
      <button data-a="stop">⏹ Parar</button>
      <button data-a="save">💾 Guardar imagen</button>
      <div id="rrBar"><i></i></div>
      <div id="rrStatus"></div>
      <div class="note" data-a="note"></div>
      <div class="note" data-a="gpu"></div>
    </div>`;
  document.body.appendChild(root);
  const $ = a => root.querySelector(`[data-a="${a}"]`);
  const view = root.querySelector('#rrView');
  const status = text => { root.querySelector('#rrStatus').textContent = text; };
  const progress = part => { root.querySelector('#rrBar i').style.width = `${Math.round(Math.min(1, part) * 100)}%`; };

  let prefs = { size: '1920x1080', photo: 100, fill: 40, video: 48, bright: 50, lamps: 150, smooth: true, effects: true, floor: true, fast: true, motor: 'web' };
  try { Object.assign(prefs, JSON.parse(localStorage.getItem(PREF_KEY))); } catch { /* sin preferencia */ }
  prefs.photo = { 60: 30, 250: 100, 1000: 500 }[prefs.photo] || prefs.photo; // ahora se limpia con menos pasadas
  // Blender corre en el computador: en la tablet no se ofrece
  const canBlender = !matchMedia('(pointer: coarse)').matches || matchMedia('(any-pointer: fine)').matches && /Windows/.test(navigator.userAgent);
  const withBlender = () => canBlender && prefs.motor === 'blender';
  // En una tablet la tarjeta grafica es chica: si se le pide mucho de una vez, el navegador se la quita a 3DPro
  const light = !canBlender;
  const sizes = light ? [LIGHT_SIZE, ...SIZES] : SIZES;
  sizes.forEach(([v, label]) => $('size').add(new Option(label, v)));
  if (light && !prefs.tablet) Object.assign(prefs, { tablet: true, size: '1280x720' });
  const savePrefs = () => { try { localStorage.setItem(PREF_KEY, JSON.stringify(prefs)); } catch { /* sin almacenamiento */ } };

  let open = false, job = null, engine = null, tour = null, hasImage = false, sceneDirty = true, baseExposure = 1;

  // ---- motor (se carga la primera vez que se usa) ----
  async function getEngine() {
    if (engine) return engine;
    const lib = await import('./PathTracer.bundle.js');
    const renderer = new THREE.WebGLRenderer({ preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.setPixelRatio(1);
    const tracer = new lib.WebGLPathTracer(renderer);
    Object.assign(tracer, { renderDelay: 0, minSamples: 1, fadeDuration: 0, rasterizeScene: false, dynamicLowRes: false, renderToCanvas: false, synchronizeRenderSize: true });
    tracer.transmissiveBounces = 8;
    tracer.filterGlossyFactor = 0.5;
    calmSparks(tracer._pathTracer.material);
    const cleaner = createCleaner(renderer, light);
    const plain = new THREE.ShaderMaterial({
      uniforms: { map: { value: null } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `uniform sampler2D map; varying vec2 vUv;
        void main(){ gl_FragColor = vec4(texture2D(map, vUv).rgb, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }`,
      depthTest: false, depthWrite: false,
    });
    const quadScene = new THREE.Scene();
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), plain);
    quad.frustumCulled = false;
    quadScene.add(quad);
    const quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    // lo que se ve y se guarda: lo calculado y, encima, los efectos de la vista en vivo
    const out = document.createElement('canvas'), pen = out.getContext('2d');
    const image = new THREE.CanvasTexture(renderer.domElement);
    image.generateMipmaps = false;
    image.minFilter = THREE.LinearFilter;
    const mine = engine = {
      broken: '',
      lib, renderer, tracer, cleaner, out, outside: null, camera: null, scene: null, lights: [], lost: false,
      // pasa lo calculado al lienzo (con claridad y, si se pide, sin grano)
      // passing = todavia faltan pasadas: en la tablet los efectos se ponen solo al final
      show(smooth, fixed, passing) {
        plain.uniforms.map.value = engine.outside || (smooth ? cleaner.clean(tracer.target.texture) : tracer.target.texture);
        renderer.setRenderTarget(null);
        renderer.render(quadScene, quadCamera);
        const { width, height } = renderer.domElement;
        let picture = renderer.domElement;
        const effects = prefs.effects && engine.camera && !ctx.viewLost() && !(light && (passing || !ctx.hasEffects(engine.camera)));
        if (effects) {
          // una textura no puede cambiar de tamaño: se suelta y se sube de nuevo
          if (out.width !== width || out.height !== height) image.dispose();
          image.needsUpdate = true;
          picture = ctx.drawEffects(engine.camera, image, width, height, fixed);
        }
        if (out.width !== width || out.height !== height) { out.width = width; out.height = height; }
        pen.drawImage(picture, 0, 0);
        if (effects && light) ctx.restView();
      },
    };
    renderer.domElement.addEventListener('webglcontextlost', () => {
      mine.lost = true;
      if (job && engine === mine) job.stop = true;
    });
    renderer.debug.onShaderError = (gl, program, vs, fs) => {
      mine.broken = (gl.getProgramInfoLog(program) || gl.getShaderInfoLog(fs) || gl.getShaderInfoLog(vs) || 'sin detalle').trim();
      if (!gl.isContextLost()) console.error('Render: la tarjeta no acepto el calculo:', mine.broken);
    };
    view.appendChild(out);
    // Que tarjeta eligio el navegador (queda tambien en el registro)
    const gl = renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const full = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    const card = full.replace(/^ANGLE \([^,]*, /, '').replace(/( \(0x[0-9a-f]+\))?( Direct3D| OpenGL|, ).*$/i, '');
    $('gpu').textContent = `Tarjeta que usa el navegador: ${card}`;
    console.warn(`Render: tarjeta ${full}`);
    return engine;
  }

  // La foto 360 que el usuario puso de ambiente
  function photoSky(lib, photo) {
    const sky = new lib.ProceduralEquirectTexture(photo.width, photo.height);
    const dir = new THREE.Vector3();
    sky.generationCallback = (polar, uv, coord, color) => {
      dir.setFromSpherical(polar);
      const x = Math.min(photo.width - 1, Math.floor((Math.atan2(dir.z, dir.x) / (2 * Math.PI) + 0.5) * photo.width));
      const y = Math.min(photo.height - 1, Math.floor((0.5 - Math.asin(THREE.MathUtils.clamp(dir.y, -1, 1)) / Math.PI) * photo.height));
      const i = (y * photo.width + x) * 4;
      color.setRGB(photo.data[i] / 255, photo.data[i + 1] / 255, photo.data[i + 2] / 255, THREE.SRGBColorSpace);
    };
    sky.update();
    return sky;
  }

  function makeSky(lib, top, horizon, ground, panels, overhead) {
    const sky = new lib.ProceduralEquirectTexture(256, 128);
    const dir = new THREE.Vector3(), a = new THREE.Color(top), b = new THREE.Color(horizon), c = new THREE.Color(ground);
    sky.generationCallback = (polar, uv, coord, color) => {
      dir.setFromSpherical(polar);
      // a oscuras y con piso de espejo: la luz viene solo de arriba, para que el piso se vea negro como en vivo
      if (overhead) { color.copy(a).lerp(b, 0.5).multiplyScalar(5 * Math.pow(Math.max(0, dir.y), 5)); return; }
      if (dir.y > 0) color.copy(b).lerp(a, Math.pow(dir.y, 0.5));
      else color.copy(b).lerp(c, Math.min(1, -dir.y * 4));
      // ventanas de estudio: dan los brillos en metales y vidrios
      if (panels && dir.y > 0.35 && dir.y < 0.75 && Math.abs(Math.sin(polar.theta * 2)) > 0.93) color.multiplyScalar(3);
    };
    sky.update();
    return sky;
  }

  // Una pieza que brilla es tambien una lampara: en cada pasada la luz sale de otro punto de ella
  function lampOf(o, m) {
    const glow = o.userData.renderLamp;
    const own = !glow && m.emissive && !m.emissiveMap ? m.emissiveIntensity * Math.max(m.emissive.r, m.emissive.g, m.emissive.b) : 0;
    if (!glow && !(own > 0.2)) return null;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    const box = o.geometry.boundingBox.clone(), size = box.getSize(new THREE.Vector3()), s = new THREE.Vector3().setFromMatrixScale(o.matrixWorld);
    size.multiply(s);
    const area = 2 * (size.x * size.y + size.y * size.z + size.x * size.z);
    const light = new THREE.PointLight(glow ? glow.color : m.emissive, glow ? glow.power : m.emissiveIntensity * area / 4, 0, 2);
    light.userData = { power: light.intensity, box, matrix: o.matrixWorld.clone() };
    light.position.copy(box.getCenter(new THREE.Vector3())).applyMatrix4(o.matrixWorld);
    return light;
  }

  // Copia a una escena aparte todo lo que se ve ahora
  function collect(lib) {
    const scene = new THREE.Scene();
    const lights = [];
    const materials = new Map();
    const box = new THREE.Box3();
    const state = ctx.lightState(), mood = state.mood;
    let triangles = 0, skipped = 0;
    ctx.withSceneReady(() => {
      ctx.scene.updateMatrixWorld(true);
      const entries = new Map();
      for (const e of ctx.sceneObjects.values()) entries.set(e.mesh, e);
      ctx.scene.traverseVisible(o => {
        if (o.isPointLight || o.isSpotLight) {
          if (!(o.intensity > 0)) return;
          // el paquete del trazador no trae un foco propio: sirve el de three
          const light = o.isSpotLight ? new THREE.SpotLight(o.color, o.intensity, o.distance, o.angle, o.penumbra, o.decay)
            : new THREE.PointLight(o.color, o.intensity, o.distance, o.decay);
          if (o.parent === ctx.scene) light.intensity *= mood.light;
          light.userData.power = light.intensity;
          light.userData.home = o.getWorldPosition(new THREE.Vector3());
          light.position.copy(light.userData.home);
          if (o.isSpotLight) {
            light.radius = 8;
            light.target.position.copy(o.target.getWorldPosition(new THREE.Vector3()));
            scene.add(light.target);
          }
          scene.add(light);
          lights.push(light);
          return;
        }
        // lo que corta en un Booleano esta en otra capa: no se ve ni se dibuja
        if (!(o.layers.mask & 1)) return;
        if (!o.isMesh || !o.geometry.attributes.position || o.renderOrder === 999 || o.userData.fxGlow || o.isInstancedMesh && !o.count) return;
        let entry = null;
        for (let n = o; n && !entry; n = n.parent) entry = entries.get(n) || null;
        const list = Array.isArray(o.material) ? o.material : [o.material];
        if (list.every(m => !m.visible || m.isShadowMaterial || m.isShaderMaterial || m.wireframe)) { skipped++; return; }
        const main = list[0];
        const own = entry && entry.mesh === o ? entry : null;
        const tile = own && main.map ? ctx.boxTile(own.isMirrorOf && ctx.sceneObjects.get(own.isMirrorOf) || own) : null;
        const geo = bakeGeometry(o, own, main, tile, ctx.boxUV);
        // las calcomanias van apenas separadas de la cara para que no peleen
        if (main.polygonOffset && main.polygonOffsetFactor < 0) {
          const p = geo.attributes.position, n = geo.attributes.normal;
          for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + n.getX(i) * 0.15, p.getY(i) + n.getY(i) * 0.15, p.getZ(i) + n.getZ(i) * 0.15);
        }
        const vertexColors = !!(main.vertexColors || (own && own.gradEnabled));
        // el degradado es solo de la pieza, no del bisel de otro color
        const lamp = lampOf(o, main);
        const made = list.map(m => materialFor(m, vertexColors && (m === main || m.vertexColors), materials, !!lamp));
        if (lamp) { scene.add(lamp); lights.push(lamp); }
        const mesh = new THREE.Mesh(geo, Array.isArray(o.material) ? made : made[0]);
        mesh.userData.lamp = lamp;
        o.matrixWorld.decompose(mesh.position, mesh.quaternion, mesh.scale);
        mesh.matrixAutoUpdate = false;
        mesh.matrix.copy(o.matrixWorld);
        mesh.matrixWorldNeedsUpdate = true; // sin esto la caja (y el piso) quedaba en el centro del mundo
        scene.add(mesh);
        triangles += geo.index.count / 3;
        box.expandByObject(mesh);
      });
    });
    if (!triangles) throw new Error('No hay piezas a la vista para renderizar.');

    if (state.sun.intensity > 0) {
      const sun = new THREE.DirectionalLight(state.sun.color, state.sun.intensity * mood.light);
      const dir = state.sun.position.clone().sub(state.sun.target.position).normalize();
      sun.userData.dir = dir;
      sun.userData.power = sun.intensity;
      sun.position.copy(dir);
      scene.add(sun, sun.target);
      lights.push(sun);
    }
    // El cielo reemplaza las luces de relleno: los rebotes hacen el resto
    let top, horizon, ground;
    if (state.sky) {
      [top, horizon] = state.sky;
      ground = '#6d675f';
    } else {
      top = '#e9eef7'; horizon = '#b9c0cc'; ground = '#4a4a4e';
    }
    scene.environment = makeSky(lib, top, horizon, ground, !state.sky || state.studio, mood.dark > 0.7 && mood.mirror);
    scene.environmentIntensity = state.skyPower * mood.env;
    scene.background = state.sky && mood.dark <= 0.7 ? scene.environment : new THREE.Color(state.sky ? 0x000000 : 0x2b2f33).lerp(mood.night, 1 - (1 - mood.dark) ** 2);
    scene.backgroundIntensity = state.sky ? (1 - mood.dark) ** 2 : 1;
    const photo = ctx.ownSky && ctx.ownSky();
    if (photo) {
      scene.environment.dispose();
      scene.environment = scene.background = photoSky(lib, photo);
      scene.environmentIntensity = photo.intensity * mood.env;
      scene.backgroundIntensity = 1;
    }

    if (prefs.floor) {
      const size = box.getSize(new THREE.Vector3()), center = box.getCenter(new THREE.Vector3());
      const span = Math.max(size.x, size.z, size.y) * 150; // grande, para que no se le vea el borde
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(span, span),
        mood.mirror ? new THREE.MeshPhysicalMaterial({ color: new THREE.Color().setScalar(0.8 * mood.mirror), roughness: 0.12, metalness: 1 })
          : new THREE.MeshPhysicalMaterial({ color: state.sky ? 0x8f8a82 : 0x9a9da3, roughness: 0.9, metalness: 0 }));
      floor.rotation.x = -Math.PI / 2;
      floor.position.set(center.x, box.min.y - Math.max(0.1, size.y / 2000), center.z);
      scene.add(floor);
    }
    const span = box.getSize(new THREE.Vector3());
    return { scene, lights, triangles, skipped, reach: Math.max(span.x, span.y, span.z) * 0.02, fill: new THREE.Color(horizon).lerp(new THREE.Color(0xffffff), 0.5).multiplyScalar(mood.light) };
  }

  function disposeScene() {
    if (!engine || !engine.scene) return;
    engine.scene.traverse(o => {
      if (o.isMesh) { o.geometry.dispose(); [o.material].flat().forEach(m => m.dispose()); }
    });
    if (engine.scene.environment) engine.scene.environment.dispose();
    engine.scene = null;
    engine.traced = false;
  }

  // ---- Blender: recibe la escena y devuelve la imagen terminada ----
  // Espera a que el motor este abierto; false si se toca Parar
  async function waitForBlender(task) {
    let state = await blenderState();
    if (state && state.busy) { await stopBlender(); state = null; } // quedo algo a medias de antes
    if (state) return state;
    status('Reiniciando el motor de Blender…');
    while (!state && blenderRestarting() && !task.stop) {
      await new Promise(done => setTimeout(done, 500));
      state = await blenderState();
    }
    if (state || task.stop) return task.stop ? null : state;
    openBlender();
    const since = performance.now();
    while (!task.stop) {
      status(performance.now() - since < 25000 ? 'Abriendo el motor de Blender… Si el navegador pregunta, toca “Abrir” o “Permitir”.'
        : 'Falta abrir el motor: en la carpeta de 3DPro haz doble clic en MotorBlender.bat. Cuando esté listo sigo solo. Si el navegador pregunta, toca “Permitir”.');
      // da tiempo a contestar el permiso del navegador; si esta cerrado falla al tiro
      state = await blenderState(60000);
      if (state) return state;
      await new Promise(done => setTimeout(done, 1000));
    }
    return null;
  }
  async function blenderShot(camera, samples, task, onTick) {
    const quit = new AbortController(), { width, height } = engine.renderer.domElement;
    let done = false;
    const watch = async () => {
      while (!done) {
        await new Promise(next => setTimeout(next, 400));
        if (task.stop && !done) { stopBlender(); return quit.abort(); }
        const state = onTick && !done && await blenderState();
        if (state && !done) onTick(state);
      }
    };
    watch();
    try {
      const picture = await blenderFrame(camera, width, height, BLENDER_PASSES[samples] || samples, samples >= 400 ? 0.005 : 0.015, quit.signal);
      if (engine.outside) engine.outside.dispose();
      engine.outside = picture;
      return true;
    } catch (err) {
      if (task.stop) return false;
      throw new Error(err instanceof TypeError ? 'Se cerró el motor de Blender. Ábrelo otra vez con MotorBlender.bat.' : `Blender no pudo: ${err.message}`);
    } finally { done = true; }
  }

  async function prepare(camera, width, height, task) {
    status('Preparando la escena…');
    progress(0);
    const eng = await getEngine();
    await nextFrame(); await nextFrame(); // para que se lea el aviso
    eng.renderer.setSize(width, height, false);
    const tiles = Math.max(2, Math.ceil(width / (light ? 320 : 640)));
    eng.tracer.tiles.set(tiles, tiles);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    eng.camera = camera;
    if (withBlender()) {
      const state = await waitForBlender(task);
      if (!state) return null;
      localStorage.setItem(BLENDER_USED, '1');
      $('gpu').textContent = `Blender ${state.blender} usa: ${state.gpu}`;
      status('Mandando la escena a Blender…');
      copyScene(eng);
      setLamps();
      expose();
      const { r, g, b } = eng.info.fill;
      await sendScene(eng.info, { fill: (r + g + b) / 3 * prefs.fill / 100 });
      return eng;
    }
    if (eng.outside) { eng.outside.dispose(); eng.outside = null; }
    // 3 rebotes se ven casi igual que 6 y tardan bastante menos
    eng.tracer.bounces = prefs.fast ? 3 : 6;
    copyScene(eng);
    if (!eng.traced) {
      setLamps();
      eng.tracer.setScene(eng.scene, camera);
      eng.traced = true;
    } else {
      setLamps();
      eng.tracer.setCamera(camera);
      eng.tracer.updateLights();
    }
    expose();
    fillUp();
    if (light) ctx.restView();
    eng.cleaner.capture(eng.scene, camera, width, height);
    return eng;
  }

  // Solo sale hacia este computador. Si ControlCasa no esta abierto no pasa nada.
  let houseModel = null;
  async function showAtHouse() {
    if (!canBlender) return;
    try {
      // primero se mira si alguien contesta: armar el modelo cuesta un poco
      await fetch(HOUSE_URL, { method: 'HEAD', mode: 'no-cors', cache: 'no-store' });
      if (!open) return;
      houseModel = houseModel || ctx.modelGLB();
      if (!houseModel || !houseModel.byteLength || houseModel.byteLength > HOUSE_MAX) return;
      await fetch(HOUSE_URL, { method: 'POST', headers: { 'content-type': 'model/gltf-binary' }, body: houseModel });
    } catch { /* ControlCasa cerrado */ }
  }

  function copyScene(eng) {
    if (!sceneDirty && eng.scene) return;
    disposeScene();
    const built = collect(eng.lib);
    eng.scene = built.scene;
    eng.lights = built.lights;
    eng.info = built;
    sceneDirty = false;
  }

  function setLamps() {
    const factor = Math.pow(2, prefs.lamps / 100);
    engine.lights.forEach(l => { if (!l.isDirectionalLight) l.intensity = l.userData.power * factor; });
  }
  function fillUp() {
    const u = engine.tracer._pathTracer.material.uniforms;
    u.fillLight.value.copy(engine.info.fill).multiplyScalar(prefs.fill / 100);
    u.fillReach.value = engine.info.reach;
  }
  function expose() {
    if (engine) engine.renderer.toneMappingExposure = baseExposure * Math.pow(2, prefs.bright / 100);
  }

  // Cada pasada mueve un poquito el sol y las lamparas: asi las sombras quedan suaves
  function jitter() {
    const v = new THREE.Vector3();
    const random = () => {
      do { v.set(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1); } while (v.lengthSq() > 1);
      return v;
    };
    for (const l of engine.lights) {
      if (l.userData.box) {
        const { min, max } = l.userData.box;
        l.position.set(min.x + (max.x - min.x) * Math.random(), min.y + (max.y - min.y) * Math.random(), min.z + (max.z - min.z) * Math.random()).applyMatrix4(l.userData.matrix);
      } else if (l.isDirectionalLight) l.position.copy(l.userData.dir).addScaledVector(random(), 0.02);
      else if (l.isPointLight) l.position.copy(l.userData.home).addScaledVector(random(), 8);
      l.updateMatrixWorld();
    }
    engine.tracer._pathTracer.material.lights.updateFrom(engine.lights, []);
  }

  // Espera a que la tarjeta termine de verdad lo que se le pidio. Sin esto, en la tablet
  // se juntan cientos de pedidos en la fila y el navegador corta la tarjeta grafica.
  async function settle(gl) {
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!sync) return;
    gl.flush();
    const until = performance.now() + 20000;
    while (!gl.isContextLost() && performance.now() < until && gl.clientWaitSync(sync, 0, 0) === gl.TIMEOUT_EXPIRED) await new Promise(next => setTimeout(next, 4));
    gl.deleteSync(sync);
  }

  // Acumula pasadas sin trabar la ventana. Con la ventana oculta queda en pausa.
  async function accumulate(samples, task, onTick) {
    const { tracer } = engine, gl = engine.renderer.getContext();
    const [quick, slow, pause] = light ? [35, 90, 2000] : [70, 140, 700];
    let perFrame = 1, sample = -1, last = performance.now(), shown = 0;
    while (!task.stop && tracer.samples < samples) {
      for (let i = 0; i < perFrame && tracer.samples < samples; i++) {
        if (Math.floor(tracer.samples + 1e-6) !== sample) {
          sample = Math.floor(tracer.samples + 1e-6);
          jitter();
        }
        tracer.renderSample();
      }
      if (light) await settle(gl);
      await nextFrame();
      const now = performance.now(), took = now - last;
      last = now;
      if (took < quick) perFrame = Math.min(light ? 32 : 256, Math.ceil(perFrame * 1.3));
      else if (took > slow) perFrame = Math.max(1, Math.floor(perFrame * 0.6));
      if (now - shown > pause && tracer.samples >= 1) {
        shown = now;
        engine.show(prefs.smooth, null, true);
        if (light) { await settle(gl); last = performance.now(); }
        onTick(tracer.samples);
      }
    }
  }

  function isEmpty(canvas) {
    const small = document.createElement('canvas');
    small.width = small.height = 16;
    const pen = small.getContext('2d');
    pen.drawImage(canvas, 0, 0, 16, 16);
    return pen.getImageData(0, 0, 16, 16).data.every((v, i) => i % 4 === 3 || v === 0);
  }

  // ---------------------------------------------------------- Imagen
  async function renderPhoto(camera, label, samples = prefs.photo) {
    const [width, height] = prefs.size.split('x').map(Number);
    const task = job = { stop: false };
    let took = 0;
    buttons();
    try {
      const ready = await prepare(camera, width, height, task);
      if (ready) showAtHouse();
      const started = performance.now();
      if (withBlender()) {
        if (ready && await blenderShot(camera, samples, task, state => {
          progress(state.part);
          status(`${label}: ${state.text}. Lleva ${clockText((performance.now() - started) / 1000)}.`);
        })) {
          engine.show(prefs.smooth);
          hasImage = true;
          took = (performance.now() - started) / 1000;
          status(`Lista en ${clockText(took)}. Toca “Guardar imagen”.`);
          keepRender(tour ? null : `render-${stamp()}.png`);
          progress(1);
        } else status('Parado.');
        if (job === task) job = null;
        buttons();
        return took;
      }
      const tick = done => {
        const elapsed = (performance.now() - started) / 1000;
        progress(done / samples);
        status(`${label}: pasada ${Math.floor(done)} de ${samples}. Lleva ${clockText(elapsed)}, faltan unos ${clockText(elapsed / done * (samples - done))}.`);
      };
      status('Preparando la tarjeta gráfica (la primera vez tarda un poco)…');
      await accumulate(samples, task, tick);
      const checkCard = () => {
        if (engine.renderer.getContext().isContextLost()) engine.lost = true;
        if (engine.lost) throw new Error('lost');
        if (engine.broken) throw new Error(`la tarjeta gráfica de este equipo no aceptó el cálculo (${engine.broken.slice(0, 120)})`);
      };
      checkCard();
      if (engine.tracer.samples >= 1) {
        engine.show(prefs.smooth);
        checkCard();
        if (light && isEmpty(engine.out)) throw new Error('la imagen salió vacía. Prueba un tamaño más chico.');
        hasImage = true;
        if (!task.stop) took = (performance.now() - started) / 1000;
        status(task.stop ? 'Parado. La imagen quedó como se ve; puedes guardarla.'
          : `Lista en ${clockText((performance.now() - started) / 1000)}. Toca “Guardar imagen”.`);
        if (!task.stop) {
          progress(1);
          keepRender(tour ? null : `render-${stamp()}.png`);
        }
      }
    } catch (err) {
      fail(err);
    }
    if (job === task) job = null;
    buttons();
    return took;
  }

  // ----------------------------------------------------------- Video
  async function pickCodec(lib, width, height) {
    if (!window.VideoEncoder) return null;
    const list = [['avc', 'avc1.640033'], ['avc', 'avc1.640028'], ['vp9', 'vp09.00.51.08'], ['vp9', 'vp09.00.40.08']];
    for (const [codec, string] of list) {
      const config = { codec: string, width, height, bitrate: Math.round(width * height * FPS * 0.16), framerate: FPS };
      const support = await VideoEncoder.isConfigSupported(config).catch(() => null);
      if (support && support.supported) return { codec, config };
    }
    return null;
  }

  async function renderVideo() {
    const [width, height] = prefs.size.split('x').map(Number);
    const task = job = { stop: false, video: true };
    buttons();
    let muxer = null, encoder = null, frames = 0, failure = null;
    try {
      const camera = tour.newCamera();
      tour.cameraAt(0, camera);
      if (await prepare(camera, width, height, task)) showAtHouse();
      else task.discard = true;
      const picked = await pickCodec(engine.lib, width, height);
      if (!picked) throw new Error('Este navegador no puede armar el video. Usa Chrome o Edge en el computador.');
      muxer = new engine.lib.Muxer({ target: new engine.lib.ArrayBufferTarget(), fastStart: 'in-memory',
        video: { codec: picked.codec, width, height, frameRate: FPS } });
      encoder = new VideoEncoder({
        output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
        error: e => { failure = e; task.stop = true; },
      });
      encoder.configure(picked.config);
      const moving = Math.ceil(tour.seconds * FPS), total = moving + Math.round(0.8 * FPS);
      const started = performance.now();
      const samples = prefs.video;
      if (!task.discard) status('Preparando la tarjeta gráfica (la primera vez tarda un poco)…');
      let held = null;
      while (frames < total && !task.stop) {
        if (frames <= moving) {
          tour.cameraAt(Math.min(tour.seconds, frames / FPS), camera);
          if (withBlender()) await blenderShot(camera, samples, task);
          else {
            engine.tracer.updateCamera();
            engine.cleaner.capture(engine.scene, camera, width, height);
            await accumulate(samples, task, () => {});
          }
          if (task.stop) break;
          engine.show(prefs.smooth, { t: frames / FPS, dt: frames ? 1 / FPS : 0 });
          hasImage = true;
          held = engine.out;
        }
        const frame = new VideoFrame(held, { timestamp: Math.round(frames * 1e6 / FPS), duration: Math.round(1e6 / FPS) });
        encoder.encode(frame, { keyFrame: frames % (FPS * 2) === 0 });
        frame.close();
        frames++;
        while (encoder.encodeQueueSize > 4) await new Promise(r => setTimeout(r, 10));
        const elapsed = (performance.now() - started) / 1000;
        progress(frames / total);
        status(`Cuadro ${frames} de ${total}. Lleva ${clockText(elapsed)}, faltan unos ${clockText(elapsed / frames * (total - frames))}.`);
      }
      if (failure) throw failure;
      if (frames && !task.discard) {
        await encoder.flush();
        muxer.finalize();
        const video = new Blob([muxer.target.buffer], { type: 'video/mp4' });
        download(video, `recorrido-realista-${Date.now()}.mp4`);
        keepVideo(video);
        status(frames === total ? `Video listo en Descargas (${clockText((performance.now() - started) / 1000)}).`
          : `Guardé en Descargas los ${(frames / FPS).toFixed(1)} segundos de video que alcanzaron a salir.`);
      } else if (!task.discard) status('Parado antes del primer cuadro: no hay video.');
    } catch (err) {
      fail(err);
    }
    if (encoder && encoder.state !== 'closed') encoder.close();
    if (job === task) job = null;
    buttons();
  }

  // suelta todo el motor, para que la tarjeta quede libre
  function discard() {
    if (!engine) return;
    const old = engine;
    disposeScene();
    old.cleaner.free();
    old.outside?.dispose();
    old.tracer.dispose?.();
    old.out.remove();
    engine = null;
    hasImage = false;
    sceneDirty = true;
    old.renderer.dispose();
    if (!old.lost) old.renderer.forceContextLoss();
  }

  function fail(err) {
    console.error(err);
    if (engine && engine.lost) {
      const at = sizes.findIndex(([v]) => v === prefs.size), less = light && sizes[at - 1];
      if (less) {
        prefs.size = $('size').value = less[0];
        savePrefs();
        status(`La tablet no alcanzó con ese tamaño. Lo bajé a ${less[1]}: toca “Renderizar de nuevo”.`);
      } else status(light ? 'La tablet no alcanzó a calcularlo. Cierra otras apps y toca “Renderizar de nuevo”, o hazlo en el computador.'
        : 'La tarjeta gráfica se reinició. Cierra esta ventana, vuelve a abrirla y prueba un tamaño más chico.');
      discard();
    } else status(`No se pudo renderizar: ${err && err.message ? err.message : err}`);
  }

  // ---------------------------------------------------------- Ventana
  // ---- Galeria del motor (icono junto al reloj) ----
  let keepName = null, keepTimer = 0;
  const stamp = () => {
    const d = new Date(), two = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}`;
  };
  const hasGallery = () => canBlender && !!localStorage.getItem(BLENDER_USED);
  function keepRender(name = keepName, wait = 0) {
    keepName = name;
    clearTimeout(keepTimer);
    if (!name || !hasGallery()) return;
    keepTimer = setTimeout(() => { if (engine) engine.out.toBlob(b => { if (b) saveRender(b, name); }, 'image/png'); }, wait);
  }
  async function keepVideo(blob) {
    if (!hasGallery()) return;
    const name = `recorrido-${stamp()}.mp4`;
    const cover = await new Promise(done => engine.out.toBlob(done, 'image/png'));
    if (cover) await saveRender(cover, `${name}.png`);
    saveRender(blob, name);
  }

  function buttons() {
    const busy = !!job, video = !!tour;
    $('go').textContent = video ? '🎬 Crear el video' : '✨ Renderizar de nuevo';
    $('go').disabled = busy;
    $('test').style.display = video ? '' : 'none';
    $('test').disabled = busy;
    $('stop').style.display = busy ? '' : 'none';
    $('stop').textContent = job && job.video ? '⏹ Parar y guardar lo que va' : '⏹ Parar';
    for (const a of ['smooth', 'fast']) $(a).parentElement.style.display = withBlender() ? 'none' : '';
    $('save').disabled = busy || !hasImage;
    for (const a of ['size', 'quality', 'lamps', 'fill', 'effects', 'floor', 'fast', 'motor']) $(a).disabled = busy;
  }

  function qualities() {
    $('quality').replaceChildren(...QUALITY[tour ? 'video' : 'photo'].map(([v, label]) =>
      new Option(withBlender() ? label.replace(/\d+ pas/, `${BLENDER_PASSES[v]} pas`) : label, v)));
    $('quality').value = tour ? prefs.video : prefs.photo;
  }

  function show(tourInfo) {
    tour = tourInfo || null;
    open = true;
    hasImage = false;
    sceneDirty = true;
    houseModel = null;
    keepName = null;
    root.classList.add('open');
    baseExposure = ctx.lightState().exposure;
    $('title').textContent = tour ? '🎬 Video realista' : '✨ Render';
    $('motorRow').style.display = canBlender ? '' : 'none';
    $('motor').value = prefs.motor;
    qualities();
    $('size').value = prefs.size;
    $('bright').value = prefs.bright;
    $('lamps').value = prefs.lamps;
    $('fill').value = prefs.fill;
    $('smooth').checked = prefs.smooth;
    $('effects').checked = prefs.effects;
    $('floor').checked = prefs.floor;
    $('fast').checked = prefs.fast;
    $('note').textContent = tour
      ? `El recorrido dura ${tour.seconds} s: son ${Math.ceil((tour.seconds + 0.8) * FPS)} cuadros y cada uno se calcula como una foto, así que puede tardar horas. Primero usa “Probar un cuadro”. Deja esta ventana a la vista; si la minimizas, queda en pausa.`
      : 'Se ve la imagen mejorando de a poco. Puedes pararla cuando te guste. Deja esta ventana a la vista.';
    if (engine) engine.out.style.visibility = 'hidden';
    status('');
    progress(0);
    buttons();
  }
  function reveal() { if (engine) engine.out.style.visibility = ''; }
  function photoNow() {
    if (job) return void setTimeout(() => { if (open && !tour) photoNow(); }, 200);
    reveal();
    hasImage = false;
    renderPhoto(ctx.viewCamera(), 'Imagen').then(reveal);
  }
  async function testFrame() {
    const info = tour, camera = info.newCamera();
    info.cameraAt(info.seconds / 2, camera);
    reveal();
    const took = await renderPhoto(camera, 'Cuadro de prueba', prefs.video);
    if (took && open && tour === info) {
      status(`Este cuadro tardó ${clockText(took)}. El video completo tardaría más o menos ${clockText(took * info.seconds * FPS)}.`);
    }
  }

  function close() {
    if (job && job.video && !confirm('El video se está creando. ¿Cancelarlo y cerrar?')) return;
    if (job) { job.stop = true; job.discard = true; }
    open = false;
    root.classList.remove('open');
    houseModel = null;
    // suelta la memoria de la tarjeta grafica: la escena se vuelve a copiar al abrir
    const release = () => {
      if (open) return;
      if (job) setTimeout(release, 200);
      else if (light) { discard(); ctx.effectsDone(); }
      else { disposeScene(); if (engine) engine.cleaner.free(); if (engine && engine.outside) { engine.outside.dispose(); engine.outside = null; } ctx.effectsDone(); }
    };
    release();
  }

  $('close').addEventListener('click', close);
  $('stop').addEventListener('click', () => { if (job) job.stop = true; });
  $('go').addEventListener('click', () => (tour ? (reveal(), renderVideo()) : photoNow()));
  $('test').addEventListener('click', testFrame);
  $('save').addEventListener('click', () => engine.out.toBlob(b => download(b, `render-3dpro-${Date.now()}.png`), 'image/png'));
  $('motor').addEventListener('change', e => {
    prefs.motor = e.target.value;
    savePrefs();
    qualities();
    buttons();
    if (!tour) photoNow();
  });
  $('size').addEventListener('change', e => { prefs.size = e.target.value; savePrefs(); });
  $('quality').addEventListener('change', e => { prefs[tour ? 'video' : 'photo'] = Number(e.target.value); savePrefs(); });
  $('bright').addEventListener('input', e => {
    prefs.bright = Number(e.target.value);
    savePrefs();
    expose();
    if (engine && hasImage && !job) { engine.show(prefs.smooth); keepRender(keepName, 1200); }
  });
  $('lamps').addEventListener('change', e => { prefs.lamps = Number(e.target.value); savePrefs(); if (!tour && hasImage) photoNow(); });
  $('fill').addEventListener('change', e => { prefs.fill = Number(e.target.value); savePrefs(); if (!tour && hasImage) photoNow(); });
  $('smooth').addEventListener('change', e => { prefs.smooth = e.target.checked; savePrefs(); if (engine && hasImage && !job) { engine.show(prefs.smooth); keepRender(keepName, 1200); } });
  $('effects').addEventListener('change', e => { prefs.effects = e.target.checked; savePrefs(); if (engine && hasImage && !job) { engine.show(prefs.smooth); keepRender(keepName, 1200); } });
  $('floor').addEventListener('change', e => { prefs.floor = e.target.checked; sceneDirty = true; savePrefs(); });
  $('fast').addEventListener('change', e => { prefs.fast = e.target.checked; savePrefs(); });
  // con la ventana abierta, las teclas no deben mover ni borrar piezas
  window.addEventListener('keydown', e => {
    if (!open) return;
    e.stopImmediatePropagation();
    if (e.key === 'Escape') close();
  }, true);

  const openPhoto = () => { show(null); photoNow(); };
  const button = document.createElement('button');
  button.className = 'vp-pill-btn';
  button.id = 'realRenderBtn';
  button.textContent = '✨ Render';
  button.title = 'Imagen realista: luces, sombras suaves, rebotes y reflejos';
  button.addEventListener('click', openPhoto);
  ctx.bar.appendChild(button);

  return {
    isOpen: () => open,
    openPhoto,
    openVideo: show,
  };
}
