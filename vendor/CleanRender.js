// Quita el grano del ✨ Render desde las primeras pasadas. La tarjeta dibuja
// aparte que pieza, que color y que cara hay en cada punto; con eso se mezcla
// la luz de puntos vecinos de una misma cara sin borrar bordes ni texturas.
// Con mas pasadas hay menos grano y mezcla menos solo.
import * as THREE from './three.module.js';

const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const pass = (uniforms, fragmentShader) => new THREE.ShaderMaterial({
  uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, value]) => [k, { value }])),
  vertexShader: VS, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false,
});

// light = tablet: la misma limpieza gastando la mitad de memoria
export function createCleaner(renderer, light = false) {
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  const stage = new THREE.Scene();
  stage.add(quad);

  // cara y distancia de cada punto
  const shapeMat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    vertexShader: 'varying vec3 n; varying float z; void main(){ n = normalMatrix * normal; vec4 p = modelViewMatrix * vec4(position, 1.0); z = -p.z; gl_Position = projectionMatrix * p; }',
    fragmentShader: 'varying vec3 n; varying float z; void main(){ gl_FragColor = vec4(normalize(n) * (gl_FrontFacing ? 1.0 : -1.0), z); }',
  });
  // color propio; en alfa, 0 = no tocar (lo que brilla, espejos y vidrios)
  const plain = new Map();
  const plainFor = m => {
    let p = plain.get(m);
    if (p) return p;
    const glow = m.emissive && m.emissiveIntensity * Math.max(m.emissive.r, m.emissive.g, m.emissive.b) > 0.02;
    const keep = glow || m.transmission > 0.1 || (m.roughness < 0.3 && m.metalness > 0.4);
    p = new THREE.MeshBasicMaterial({ color: m.color, map: m.map, vertexColors: m.vertexColors, alphaTest: m.alphaTest, side: THREE.DoubleSide, toneMapped: false });
    p.onBeforeCompile = shader => {
      shader.uniforms.keep = { value: keep ? 0 : 1 };
      shader.fragmentShader = 'uniform float keep;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', 'gl_FragColor = vec4(outgoingLight, keep);');
    };
    plain.set(m, p);
    return p;
  };

  // luz sola (sin el color de la pieza) y cuanto grano tiene
  const splitMat = pass({ t: null, tShape: null, tColor: null, px: new THREE.Vector2() }, `
    uniform sampler2D t, tColor; uniform highp sampler2D tShape; uniform vec2 px; varying vec2 vUv;
    float lum(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
    vec3 light(vec2 uv){ return min(max(texture2D(t, uv).rgb, 0.0) / (texture2D(tColor, uv).rgb + 0.02), vec3(60.0)); }
    void main(){
      vec4 g = texture2D(tShape, vUv);
      vec3 c = light(vUv);
      if (g.w <= 0.0 || texture2D(tColor, vUv).a < 0.9) { gl_FragColor = vec4(c, 0.0); return; }
      float a = 0.0, b = 0.0, n = 0.0, top = 0.0;
      for (int y = -3; y <= 3; y++) for (int x = -3; x <= 3; x++) {
        vec2 uv = vUv + vec2(x, y) * px;
        vec4 h = texture2D(tShape, uv);
        if (h.w <= 0.0 || dot(h.xyz, g.xyz) < 0.9 || abs(h.w - g.w) > g.w * 0.03) continue;
        float l = lum(light(uv));
        a += l; b += l * l; n += 1.0;
        if (x != 0 || y != 0) top = max(top, l);
      }
      n = max(n, 1.0); a /= n; b /= n;
      float spread = max(b - a * a, 0.0), l = lum(c);
      // un punto suelto mucho mas claro que todos sus vecinos es grano
      if (l > top && n > 4.0) c *= top / max(l, 1e-5);
      if (n < 6.0) { // filo de una pieza: casi no tiene vecinos de su misma cara
        vec3 sum = vec3(0.0); float k = 0.0;
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
          vec2 uv = vUv + vec2(x, y) * px;
          float z = texture2D(tShape, uv).w;
          if (z <= 0.0 || texture2D(tColor, uv).a < 0.9 || abs(z - g.w) > g.w * 0.08) continue;
          vec3 v = min(light(uv), vec3(8.0)); sum += v; k += 1.0;
        }
        c = sum / max(k, 1.0); spread = l * l * 0.25;
      }
      gl_FragColor = vec4(c, spread);
    }`);
  const blurMat = pass({ t: null, tShape: null, tColor: null, px: new THREE.Vector2(), reach: 1 }, `
    uniform sampler2D t, tColor; uniform highp sampler2D tShape; uniform vec2 px; uniform float reach; varying vec2 vUv;
    float lum(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
    void main(){
      vec4 g = texture2D(tShape, vUv), c = texture2D(t, vUv);
      gl_FragColor = c;
      if (g.w <= 0.0 || texture2D(tColor, vUv).a < 0.9) return;
      float l = lum(c.rgb), spread = 0.0, ns = 0.0;
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { float k = x == 0 && y == 0 ? 2.0 : 1.0; spread += texture2D(t, vUv + vec2(x, y) * px).a * k; ns += k; }
      float soft = 3.0 * sqrt(max(spread / ns, 0.0)) + 1e-3 + l * 0.01;
      vec3 sum = c.rgb; float total = 1.0, var = c.a;
      // inclinacion de la cara en pantalla, para no confundirla con otra pieza
      vec2 slope = vec2(texture2D(tShape, vUv + vec2(px.x, 0.0)).w - texture2D(tShape, vUv - vec2(px.x, 0.0)).w,
        texture2D(tShape, vUv + vec2(0.0, px.y)).w - texture2D(tShape, vUv - vec2(0.0, px.y)).w) * 0.5;
      if (length(slope) > g.w * 0.05) slope = vec2(0.0);
      for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) {
        if (x == 0 && y == 0) continue;
        vec2 o = vec2(x, y) * reach, uv = vUv + o * px;
        vec4 h = texture2D(tShape, uv);
        if (h.w <= 0.0 || texture2D(tColor, uv).a < 0.9) continue;
        vec4 d = texture2D(t, uv);
        float w = exp(-float(x * x + y * y) * 0.35) * pow(max(dot(g.xyz, h.xyz), 0.0), 48.0)
          * exp(-abs(h.w - g.w - dot(slope, o)) / (g.w * 0.003 + abs(dot(slope, o)) * 0.5)) * exp(-abs(lum(d.rgb) - l) / soft);
        sum += d.rgb * w; var += d.a * w * w; total += w;
      }
      gl_FragColor = vec4(sum / total, var / (total * total));
    }`);
  const joinMat = pass({ t: null, raw: null, tColor: null, tShape: null }, `
    uniform sampler2D t, raw, tColor; uniform highp sampler2D tShape; varying vec2 vUv;
    void main(){
      vec4 k = texture2D(tColor, vUv);
      gl_FragColor = texture2D(tShape, vUv).w <= 0.0 || k.a < 0.9 ? texture2D(raw, vUv) : vec4(texture2D(t, vUv).rgb * (k.rgb + 0.02), 1.0);
    }`);

  let T = null;
  const free = () => { if (T) Object.values(T).forEach(r => r.dispose && r.dispose()); T = null; };
  function targets(w, h) {
    if (T && T.w === w && T.h === h) return T;
    free();
    const make = (type, more) => new THREE.WebGLRenderTarget(w, h, { type, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false, ...more });
    T = { w, h, shape: make(THREE.FloatType, { depthBuffer: true }), color: make(THREE.HalfFloatType, { depthBuffer: true, samples: light ? 0 : 4 }),
      a: make(light ? THREE.HalfFloatType : THREE.FloatType), b: make(light ? THREE.HalfFloatType : THREE.FloatType), out: make(THREE.HalfFloatType) };
    return T;
  }
  const draw = (mat, target) => { quad.material = mat; renderer.setRenderTarget(target); renderer.render(stage, camera); };

  return {
    // al empezar cada imagen: que hay en cada punto
    capture(scene, view, w, h) {
      const t = targets(w, h), bg = scene.background, env = scene.environment, swapped = [];
      const clear = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha();
      view.updateMatrixWorld();
      scene.background = scene.environment = null;
      renderer.setClearColor(0x000000, 0);
      scene.overrideMaterial = shapeMat;
      renderer.setRenderTarget(t.shape);
      renderer.render(scene, view);
      scene.overrideMaterial = null;
      scene.traverse(o => { if (o.isMesh) { swapped.push([o, o.material]); o.material = Array.isArray(o.material) ? o.material.map(plainFor) : plainFor(o.material); } });
      renderer.setRenderTarget(t.color);
      renderer.render(scene, view);
      swapped.forEach(([o, m]) => { o.material = m; });
      plain.forEach(m => m.dispose());
      plain.clear();
      renderer.setRenderTarget(null);
      renderer.setClearColor(clear, alpha);
      scene.background = bg;
      scene.environment = env;
    },
    // devuelve la imagen limpia (luz lineal, igual que la que entra)
    clean(texture) {
      if (!T) return texture;
      [splitMat, blurMat, joinMat].forEach(m => {
        m.uniforms.tShape.value = T.shape.texture;
        m.uniforms.tColor.value = T.color.texture;
        if (m.uniforms.px) m.uniforms.px.value.set(1 / T.w, 1 / T.h);
      });
      splitMat.uniforms.t.value = texture;
      draw(splitMat, T.a);
      let from = T.a, to = T.b;
      for (const reach of [1, 2, 4, 8, 16]) {
        blurMat.uniforms.t.value = from.texture;
        blurMat.uniforms.reach.value = reach;
        draw(blurMat, to);
        [from, to] = [to, from];
      }
      joinMat.uniforms.t.value = from.texture;
      joinMat.uniforms.raw.value = texture;
      draw(joinMat, T.out);
      renderer.setRenderTarget(null);
      return T.out.texture;
    },
    free,
  };
}
