// "Rebote de luz" en la vista en vivo: el color de una pieza tiñe a las que
// tiene cerca y las esquinas se oscurecen un poco. Es aproximado: trabaja con lo
// que se ve en la pantalla (lo que queda fuera no rebota). El rebote de verdad,
// con toda la escena, es el de ✨ Render.
//
// Como dibuja: la escena va a un lienzo aparte con los mismos colores de siempre,
// de ahi salen profundidad y color, se calcula el rebote a media resolucion, se
// limpia el grano y se junta todo en la pantalla. Las marcas del editor (grilla,
// flechas, lineas) y las particulas van encima, sin tocar.
import * as THREE from './three.module.js';

const PREF_KEY = '3dpro-rebote';
const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const COLOR = `
  vec3 toLin(vec3 c){ return mix(pow((c + 0.055) / 1.055, vec3(2.4)), c / 12.92, vec3(lessThanEqual(c, vec3(0.04045)))); }
  vec3 toScreen(vec3 c){ return mix(1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, c * 12.92, vec3(lessThanEqual(c, vec3(0.0031308)))); }`;

export function createLightBounce(renderer) {
  let on = false, power = 100;
  // En una tablet arranca siempre apagado, aunque la vez pasada quedara prendido
  const tablet = window.matchMedia('(pointer: coarse)').matches;
  try {
    const saved = JSON.parse(localStorage.getItem(PREF_KEY)) || {};
    if (saved.power >= 0) power = saved.power;
    on = !!saved.on && !tablet;
  } catch { /* sin preferencia */ }
  const save = () => { try { localStorage.setItem(PREF_KEY, JSON.stringify({ on, power })); } catch { /* sin almacenamiento */ } };

  const canDo = () => renderer.extensions.has('EXT_color_buffer_float');

  const material = (uniforms, fragmentShader, extra) => new THREE.ShaderMaterial(Object.assign({
    depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false,
    uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, value]) => [k, { value }])), vertexShader: VS, fragmentShader
  }, extra));

  // 1. hacia donde mira cada punto y a que distancia esta (0 = fondo)
  const shapeMat = material({ tDepth: null, invProj: new THREE.Matrix4(), px: new THREE.Vector2() }, `
    uniform highp sampler2D tDepth; uniform mat4 invProj; uniform vec2 px; varying vec2 vUv;
    vec3 at(vec2 uv){ vec4 p = invProj * vec4(vec3(uv, texture2D(tDepth, uv).x) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
    void main(){
      vec2 uv = (floor(vUv / px) + 0.5) * px;
      if (texture2D(tDepth, uv).x >= 1.0) { gl_FragColor = vec4(0.0); return; }
      vec3 p = at(uv);
      vec3 l = p - at(uv - vec2(px.x, 0.0)), r = at(uv + vec2(px.x, 0.0)) - p;
      vec3 d = p - at(uv - vec2(0.0, px.y)), u = at(uv + vec2(0.0, px.y)) - p;
      // en las esquinas: el lado que sigue el mismo plano (la profundidad es recta en pantalla)
      vec2 X = vec2(px.x, 0.0), Y = vec2(0.0, px.y);
      float c = texture2D(tDepth, uv).x;
      #define OFF(o) abs(2.0 * texture2D(tDepth, uv + o).x - texture2D(tDepth, uv + 2.0 * o).x - c)
      vec3 n = cross(OFF(-X) < OFF(X) ? l : r, OFF(-Y) < OFF(Y) ? d : u);
      gl_FragColor = vec4(n / max(length(n), 1e-20), p.z);
    }`);

  // 2. color de la escena en luz lineal, sin el fondo
  const lightMat = material({ t: null, tShape: null, encoded: 1 }, `
    uniform sampler2D t; uniform highp sampler2D tShape; uniform float encoded; varying vec2 vUv; ${COLOR}
    void main(){
      vec3 c = texture2D(t, vUv).rgb;
      c = encoded > 0.5 ? toLin(c) : min(c, vec3(1.5));
      gl_FragColor = vec4(c * step(texture2D(tShape, vUv).w, -1e-6), 1.0);
    }`);

  // 3. desde cada punto se mira alrededor en la pantalla: lo que tapa el cielo
  // hace sombra, y lo que se alcanza a ver manda su color
  const bounceMat = material({ tShape: null, tLight: null, ray: new THREE.Vector4(), size: new THREE.Vector2(), reach: 0.3 }, `
    #define SLICES 3
    #define STEPS 8
    uniform highp sampler2D tShape; uniform sampler2D tLight; uniform vec4 ray; uniform vec2 size; uniform float reach; varying vec2 vUv;
    const float PI = 3.14159265, HALF = 1.57079633;
    vec3 place(vec2 uv, float z){ vec2 n = uv * 2.0 - 1.0; return vec3(n * ray.xy + ray.zw, -1.0) * -z; }
    float count(uint v){
      v = v - ((v >> 1u) & 0x55555555u);
      v = (v & 0x33333333u) + ((v >> 2u) & 0x33333333u);
      return float((((v + (v >> 4u)) & 0x0F0F0F0Fu) * 0x01010101u) >> 24u);
    }
    uint sectors(float a, float b){ // porcion del arco tapada, en 32 partes
      uint from = uint(clamp(floor(a * 32.0), 0.0, 31.0)), n = uint(clamp(ceil((b - a) * 32.0 - 0.25), 0.0, 32.0));
      return n == 0u ? 0u : (0xFFFFFFFFu >> (32u - n)) << from;
    }
    float grain(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
    void main(){
      vec4 g = texture2D(tShape, vUv);
      if (g.w >= 0.0) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
      vec3 p = place(vUv, g.w), v = normalize(-p), n = g.xyz;
      p += n * -g.w * 0.0015;
      float turn = grain(gl_FragCoord.xy), jump = grain(gl_FragCoord.yx + 47.0);
      float far = reach * 2.0 * ray.y * -g.w, thick = far * 0.16;
      vec3 light = vec3(0.0);
      float open = 0.0, total = 0.0;
      for (int i = 0; i < SLICES; i++) {
        float phi = (float(i) + turn) * PI / float(SLICES);
        vec2 dir = vec2(cos(phi), sin(phi));
        vec3 d3 = vec3(dir, 0.0), side = d3 - dot(d3, v) * v, axis = normalize(cross(d3, v));
        vec3 flatN = n - axis * dot(n, axis);
        float len = length(flatN);
        float tilt = sign(dot(side, flatN)) * acos(clamp(dot(flatN, v) / max(len, 1e-4), -1.0, 1.0));
        uint seen = 0u, near = 0u;
        for (int s = 0; s < 2; s++) {
          float way = s == 0 ? 1.0 : -1.0;
          for (int j = 0; j < STEPS; j++) {
            float q = (float(j) + jump) / float(STEPS);
            float dist = q * q * reach * size.y + 1.0;
            vec2 uv = vUv + way * dir * dist / size;
            if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) break;
            vec4 h = textureLod(tShape, uv, 0.0);
            if (h.w >= 0.0) continue;
            vec3 to = place(uv, h.w) - p;
            float away = length(to);
            vec3 td = to / max(away, 1e-6);
            vec2 a = acos(clamp(vec2(dot(td, v), dot(normalize(to - v * thick), v)), -1.0, 1.0));
            a = clamp((way * a - tilt + HALF) / PI, 0.0, 1.0);
            uint bits = sectors(min(a.x, a.y), max(a.x, a.y));
            float fresh = count(bits & ~seen) / 32.0;
            if (fresh > 0.0) {
              float gives = clamp(dot(h.xyz, -td) * 3.0 + 0.15, 0.0, 1.0);
              light += textureLod(tLight, uv, clamp(log2(dist * 0.12), 0.0, 4.0)).rgb * fresh * clamp(dot(n, td), 0.0, 1.0) * gives;
            }
            seen |= bits;
            if (away < far * 0.45) near |= bits;
          }
        }
        open += (1.0 - count(near) / 32.0) * len;
        total += len;
      }
      gl_FragColor = vec4(light / float(SLICES), open / max(total, 1e-4));
    }`);

  // 4. quita el grano sin pasarse de una pieza a otra
  const cleanMat = material({ t: null, tShape: null, dir: new THREE.Vector2(), ray: new THREE.Vector4() }, `
    uniform sampler2D t; uniform highp sampler2D tShape; uniform vec2 dir; uniform vec4 ray; varying vec2 vUv;
    vec3 place(vec2 uv, float z){ vec2 n = uv * 2.0 - 1.0; return vec3(n * ray.xy + ray.zw, -1.0) * -z; }
    void main(){
      vec4 g = texture2D(tShape, vUv), sum = texture2D(t, vUv);
      if (g.w >= 0.0) { gl_FragColor = sum; return; }
      vec3 p = place(vUv, g.w);
      float n = 1.0;
      for (int i = -4; i <= 4; i++) {
        if (i == 0) continue;
        vec2 uv = vUv + dir * float(i);
        vec4 h = texture2D(tShape, uv);
        if (h.w >= 0.0) continue;
        float w = exp(-float(i * i) * 0.09) * (pow(max(dot(g.xyz, h.xyz), 0.0), 8.0) + 0.06) * exp(-abs(dot(g.xyz, place(uv, h.w) - p)) / (-g.w * 0.004));
        sum += texture2D(t, uv) * w; n += w;
      }
      gl_FragColor = sum / n;
    }`);

  // 5. la imagen de siempre + sombritas + rebote. Escribe tambien la profundidad,
  // para que las marcas que van encima queden detras de lo que corresponde
  const joinMat = material({ t: null, tDepth: null, tShape: null, tBounce: null, invProj: new THREE.Matrix4(), size: new THREE.Vector2(), power: 1, encoded: 1 }, `
    uniform sampler2D t, tBounce; uniform highp sampler2D tDepth, tShape; uniform mat4 invProj; uniform vec2 size; uniform float power, encoded; varying vec2 vUv; ${COLOR}
    void main(){
      vec4 c = texture2D(t, vUv);
      float d = texture2D(tDepth, vUv).x;
      gl_FragDepth = d;
      gl_FragColor = c;
      if (d >= 1.0) return;
      vec4 q = invProj * vec4(vec3(vUv, d) * 2.0 - 1.0, 1.0);
      float z = q.z / q.w;
      vec2 at = vUv * size - 0.5, base = floor(at), f = at - base;
      vec4 b = vec4(0.0); float n = 0.0;
      for (int i = 0; i < 4; i++) {
        vec2 o = vec2(float(i & 1), float(i >> 1)), uv = (base + o + 0.5) / size;
        float hz = texture2D(tShape, uv).w;
        vec2 m = mix(1.0 - f, f, o);
        float w = (m.x * m.y + 0.02) * (hz < 0.0 ? 1.0 / (0.002 + abs(hz - z) / -z) : 0.0);
        b += texture2D(tBounce, uv) * w; n += w;
      }
      if (n <= 0.0) return;
      b /= n;
      vec3 lin = encoded > 0.5 ? toLin(c.rgb) : c.rgb;
      float top = max(lin.r, max(lin.g, lin.b));
      // el color propio de la pieza se estima por como se ve
      vec3 own = lin / (top + 0.3);
      float shade = pow(clamp(b.a, 0.3, 1.0), 1.5 * power);
      shade = mix(shade, 1.0, smoothstep(encoded > 0.5 ? 0.6 : 1.5, encoded > 0.5 ? 1.0 : 3.0, top)); // lo que brilla no se ensombrece
      vec3 add = own * b.rgb * 1.8 * power;
      vec3 res = lin * shade + add;
      // sin quemar los blancos: si se pasa, baja parejo y conserva el tono
      if (encoded > 0.5) res /= max(1.0, max(res.r, max(res.g, res.b)) / max(top, 0.92));
      gl_FragColor = vec4(encoded > 0.5 ? toScreen(res) : res, c.a);
    }`, { depthTest: true, depthWrite: true, depthFunc: THREE.AlwaysDepth });

  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  const quadScene = new THREE.Scene();
  quadScene.add(quad);
  const pass = (mat, target) => {
    quad.material = mat;
    renderer.setRenderTarget(target);
    renderer.render(quadScene, quadCam);
  };

  const targets = new Map(); // tamaño -> lienzos
  function targetsFor(w, h) {
    const key = w + 'x' + h;
    let T = targets.get(key);
    if (T) return T;
    if (targets.size > 2) free();
    const div = tablet ? 3 : 2, W = Math.max(2, Math.round(w / div)), H = Math.max(2, Math.round(h / div));
    const rt = (a, b, options) => new THREE.WebGLRenderTarget(a, b, Object.assign({ type: THREE.HalfFloatType, depthBuffer: false }, options));
    T = { w, h, W, H, scene: null, out: null,
      shape: rt(W, H, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }),
      light: rt(W, H, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }),
      a: rt(W, H), b: rt(W, H) };
    targets.set(key, T);
    return T;
  }
  function free() {
    targets.forEach(T => {
      if (T.scene) { T.scene.depthTexture.dispose(); T.scene.dispose(); }
      [T.out, T.shape, T.light, T.a, T.b].forEach(r => r && r.dispose());
    });
    targets.clear();
  }

  function compute(T, color, depth, camera, encoded) {
    const ip = camera.projectionMatrixInverse.elements;
    shapeMat.uniforms.tDepth.value = depth;
    shapeMat.uniforms.invProj.value.copy(camera.projectionMatrixInverse);
    shapeMat.uniforms.px.value.set(1 / T.w, 1 / T.h);
    pass(shapeMat, T.shape);
    lightMat.uniforms.t.value = color;
    lightMat.uniforms.tShape.value = T.shape.texture;
    lightMat.uniforms.encoded.value = encoded;
    pass(lightMat, T.light);
    bounceMat.uniforms.tShape.value = T.shape.texture;
    bounceMat.uniforms.tLight.value = T.light.texture;
    bounceMat.uniforms.ray.value.set(ip[0], ip[5], ip[12], ip[13]);
    bounceMat.uniforms.size.value.set(T.W, T.H);
    pass(bounceMat, T.a);
    cleanMat.uniforms.tShape.value = T.shape.texture;
    cleanMat.uniforms.ray.value.copy(bounceMat.uniforms.ray.value);
    [[1, T.a, T.b], [1, T.b, T.a], [2, T.a, T.b], [2, T.b, T.a]].forEach(([step, from, to], i) => {
      cleanMat.uniforms.t.value = from.texture;
      cleanMat.uniforms.dir.value.set(i % 2 ? 0 : step / T.W, i % 2 ? step / T.H : 0);
      pass(cleanMat, to);
    });
    const u = joinMat.uniforms;
    u.t.value = color; u.tDepth.value = depth; u.tShape.value = T.shape.texture; u.tBounce.value = T.a.texture;
    u.invProj.value.copy(camera.projectionMatrixInverse);
    u.size.value.set(T.W, T.H);
    u.power.value = power / 100;
    u.encoded.value = encoded;
  }

  // Lista suelta de cosas para dibujar encima, sin sacarlas de su lugar
  const over = new THREE.Object3D();
  over.matrixAutoUpdate = over.matrixWorldAutoUpdate = false;

  const active = camera => on && power > 0 && camera.isPerspectiveCamera && canDo();

  // En vez de renderer.render(scene, camera) sobre la pantalla
  function render(scene, camera, w, h, marks) {
    const T = targetsFor(w, h);
    if (!T.scene) {
      T.scene = new THREE.WebGLRenderTarget(w, h, { samples: 4, colorSpace: THREE.SRGBColorSpace, internalFormat: 'RGBA8' });
      T.scene.depthTexture = new THREE.DepthTexture(w, h);
      // asi three dibuja con los mismos colores y tonos que en la pantalla
      T.scene.isXRRenderTarget = true;
    }
    const later = [];
    const top = new Set(marks);
    const visit = o => {
      if (!o.visible) return;
      if (o.isLine || o.isSprite || o.isPoints || o.renderOrder === 999 || top.has(o)) { later.push(o); return; }
      for (let i = 0; i < o.children.length; i++) visit(o.children[i]);
    };
    visit(scene);
    later.forEach(o => { o.visible = false; });
    try {
      renderer.setRenderTarget(T.scene);
      renderer.render(scene, camera);
    } finally {
      later.forEach(o => { o.visible = true; });
    }
    compute(T, T.scene.texture, T.scene.depthTexture, camera, 1);
    pass(joinMat, null);
    if (later.length) {
      const auto = renderer.autoClear;
      renderer.autoClear = false;
      over.children = later;
      renderer.render(over, camera);
      over.children = [];
      renderer.autoClear = auto;
    }
  }

  // Con el desenfoque prendido: recibe su lienzo (luz lineal) y lo devuelve con rebote
  function apply(source, camera) {
    const T = targetsFor(source.width, source.height);
    if (!T.out) T.out = new THREE.WebGLRenderTarget(T.w, T.h, { type: THREE.HalfFloatType });
    compute(T, source.texture, source.depthTexture, camera, 0);
    pass(joinMat, T.out);
    return T.out.texture;
  }

  // Boton e intensidad dentro del panel 💡 Luz
  function mount(before) {
    const box = document.createElement('div');
    box.className = 'looks-row';
    box.style.gap = '6px';
    const button = document.createElement('button');
    button.id = 'lightBounceBtn';
    button.className = 'looks-btn';
    const row = document.createElement('div');
    row.className = 'looks-row';
    const slider = document.createElement('input');
    Object.assign(slider, { type: 'range', min: 0, max: 200, step: 5, value: power });
    slider.dataset.nobox = '1';
    const label = document.createElement('label');
    label.textContent = 'Fuerza del rebote';
    row.append(label, slider);
    box.append(button, row);
    const show = () => {
      button.textContent = on ? '🌈 Rebote de luz: SÍ' : '🌈 Rebote de luz: NO';
      button.title = 'Los colores tiñen lo que tienen cerca y las esquinas se oscurecen, en vivo';
      button.classList.toggle('big', on);
      row.style.display = on ? '' : 'none';
    };
    button.addEventListener('click', () => {
      if (!canDo()) { button.textContent = 'Este equipo no puede mostrar el rebote'; return; }
      on = !on;
      if (!on) free();
      save();
      show();
    });
    slider.addEventListener('input', () => { power = Number(slider.value); save(); });
    show();
    before.before(box);
  }

  return { active, render, apply, mount };
}
