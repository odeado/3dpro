// Humo en las luces (luz volumetrica, como la "luz visible" de Cinema 4D):
// el cono de un foco o la esfera de una luz se llena de humo que se mueve y
// las piezas cortan los rayos con su sombra. Se dibuja a media resolucion y se
// suma encima de la imagen.
export function createVolumeLight(THREE, renderer, scene) {
  const touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  const STEPS = touch ? 24 : 48, MAX = touch ? 5 : 12, SHADOW = touch ? 256 : 512;

  // ruido 3D que se repite: las volutas del humo
  const N = 32, data = new Uint8Array(N * N * N);
  let seed = 7;
  for (let i = 0; i < data.length; i++) { seed = (seed * 16807) % 2147483647; data[i] = seed & 255; }
  const noise = new THREE.Data3DTexture(data, N, N, N);
  noise.format = THREE.RedFormat;
  noise.minFilter = noise.magFilter = THREE.LinearFilter;
  noise.wrapS = noise.wrapT = noise.wrapR = THREE.RepeatWrapping;
  noise.unpackAlignment = 1;
  noise.needsUpdate = true;

  const quadScene = new THREE.Scene(), quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  quadScene.add(quad);
  const screenVert = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

  const march = cone => new THREE.ShaderMaterial({
    defines: cone ? { CONE: 1, STEPS } : { STEPS },
    depthTest: false, depthWrite: false, transparent: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    uniforms: {
      tDepth: { value: null }, tNoise: { value: noise }, invProj: { value: new THREE.Matrix4() }, camWorld: { value: new THREE.Matrix4() },
      pos: { value: new THREE.Vector3() }, dir: { value: new THREE.Vector3() }, color: { value: new THREE.Color() },
      len: { value: 1 }, start: { value: 0 }, cosA: { value: 0.9 }, tanA: { value: 0.3 }, soft: { value: 0.4 },
      power: { value: 1 }, puff: { value: 100 }, drift: { value: new THREE.Vector3() }, lumps: { value: 0.8 },
      shadowOn: { value: 0 }, shadowMat: { value: new THREE.Matrix4() }, tShadow: { value: null }, tCube: { value: null }
    },
    vertexShader: screenVert,
    fragmentShader: `
      precision highp sampler3D;
      uniform sampler2D tDepth, tShadow; uniform samplerCube tCube; uniform sampler3D tNoise;
      uniform mat4 invProj, camWorld, shadowMat; uniform vec3 pos, dir, color, drift;
      uniform float len, start, cosA, tanA, soft, power, puff, lumps, shadowOn; varying vec2 vUv;
      float smoke(vec3 p){
        vec3 q = p / puff;
        float a = texture(tNoise, (q + drift) / 8.0).r;
        float b = texture(tNoise, (q * 2.7 - drift * 1.6 + a) / 8.0).r;
        float c = texture(tNoise, (q * 6.1 + drift * 2.3 + b) / 8.0).r;
        float n = a * 0.55 + b * 0.3 + c * 0.15;
        return mix(0.55, smoothstep(0.32, 0.72, n) * 1.5, lumps);
      }
      void main(){
        vec4 v = invProj * vec4(vUv * 2.0 - 1.0, texture2D(tDepth, vUv).r * 2.0 - 1.0, 1.0);
        v.xyz /= v.w;
        vec4 n = invProj * vec4(vUv * 2.0 - 1.0, -1.0, 1.0);
        n.xyz /= n.w;
        vec3 ro = (camWorld * vec4(n.xyz, 1.0)).xyz;
        vec3 hit = (camWorld * vec4(v.xyz, 1.0)).xyz;
        float wall = length(hit - ro);
        vec3 rd = (hit - ro) / max(wall, 1e-5);
        float t0 = 0.0, t1 = wall;
        #ifdef CONE
          // cilindro que envuelve el cono, cortado por los dos extremos
          float R = len * tanA;
          vec3 co = ro - pos;
          float dv = dot(rd, dir), cv = dot(co, dir);
          vec3 dp = rd - dir * dv, cp = co - dir * cv;
          float A = dot(dp, dp), B = dot(dp, cp), C = dot(cp, cp) - R * R;
          if (A > 1e-6) {
            float h = B * B - A * C;
            if (h < 0.0) discard;
            h = sqrt(h);
            t0 = max(t0, (-B - h) / A); t1 = min(t1, (-B + h) / A);
          } else if (C > 0.0) discard;
          if (abs(dv) > 1e-6) {
            float a = (start - cv) / dv, b = (len - cv) / dv;
            t0 = max(t0, min(a, b)); t1 = min(t1, max(a, b));
          } else if (cv < start || cv > len) discard;
        #else
          vec3 co = ro - pos;
          float B = dot(co, rd), h = B * B - dot(co, co) + len * len;
          if (h < 0.0) discard;
          h = sqrt(h);
          t0 = max(t0, -B - h); t1 = min(t1, -B + h);
        #endif
        if (t1 <= t0) discard;
        float ds = (t1 - t0) / float(STEPS);
        float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
        float sum = 0.0, hot = 0.0;
        for (int i = 0; i < STEPS; i++) {
          vec3 p = ro + rd * (t0 + (float(i) + jitter) * ds);
          vec3 l = p - pos;
          float d = length(l), fall;
          #ifdef CONE
            float h1 = dot(l, dir);
            float c = h1 / max(d, 1e-5);
            float edge = smoothstep(cosA, mix(cosA, 1.0, soft), c);
            if (edge <= 0.0) continue;
            float x = clamp((h1 - start) / (len - start), 0.0, 1.0);
            fall = edge * pow(1.0 - x, 1.3) * (0.35 + 1.1 / (1.0 + 14.0 * x * x)) * smoothstep(0.0, 0.015, x);
            if (shadowOn > 0.5) {
              vec4 s = shadowMat * vec4(p, 1.0);
              vec3 u = s.xyz / s.w * 0.5 + 0.5;
              if (u.z > 0.0 && u.z - 0.0006 > texture2D(tShadow, u.xy).r) continue;
            }
          #else
            float x = d / len;
            if (x >= 1.0) continue;
            fall = pow(1.0 - x, 2.0) * (0.25 + 1.6 / (1.0 + 40.0 * x * x));
            if (shadowOn > 0.5 && x > textureCube(tCube, l).r + 0.006) continue;
          #endif
          float g = fall * smoke(p);
          sum += g;
          hot += g * fall * fall;
        }
        float k = ds / len * power;
        vec3 col = color * sum * k + mix(color, vec3(1.0), 0.75) * hot * k * 0.22;
        gl_FragColor = vec4(col, 1.0);
      }`
  });
  const coneMat = march(true), pointMat = march(false);

  const addMat = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, transparent: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    uniforms: { t: { value: null }, px: { value: new THREE.Vector2() } },
    vertexShader: screenVert,
    fragmentShader: `uniform sampler2D t; uniform vec2 px; varying vec2 vUv;
      void main(){
        vec3 c = texture2D(t, vUv).rgb * 4.0;
        c += texture2D(t, vUv + vec2(px.x, px.y)).rgb + texture2D(t, vUv - vec2(px.x, px.y)).rgb;
        c += texture2D(t, vUv + vec2(px.x, -px.y)).rgb + texture2D(t, vUv - vec2(px.x, -px.y)).rgb;
        c /= 8.0;
        gl_FragColor = vec4(c / (1.0 + c * 0.45), 1.0);
        #include <colorspace_fragment>
      }`
  });

  // ---------------- sombras vistas desde cada luz ----------------
  const depthOnly = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
  const distMat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { from: { value: new THREE.Vector3() }, far: { value: 1 } },
    vertexShader: `varying vec3 vW;
      void main(){ vec4 p = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          p = instanceMatrix * p;
        #endif
        vec4 w = modelMatrix * p; vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: 'uniform vec3 from; uniform float far; varying vec3 vW; void main(){ gl_FragColor = vec4(length(vW - from) / far); }'
  });
  const shadows = new Map(); // clave de la luz -> mapa
  const spotCam = new THREE.PerspectiveCamera();
  function shadowFor(v) {
    let s = shadows.get(v.id);
    if (!s || s.cone !== !!v.cone) {
      if (s) free(s);
      s = { cone: !!v.cone, ready: false, mat: new THREE.Matrix4() };
      if (v.cone) {
        s.rt = new THREE.WebGLRenderTarget(SHADOW, SHADOW);
        s.rt.depthTexture = new THREE.DepthTexture(SHADOW, SHADOW);
      } else {
        s.rt = new THREE.WebGLCubeRenderTarget(SHADOW / 2, { type: THREE.HalfFloatType });
        s.cube = new THREE.CubeCamera(1, 10, s.rt);
      }
      shadows.set(v.id, s);
    }
    return s;
  }
  function free(s) { s.rt.depthTexture?.dispose(); s.rt.dispose(); }
  // solo lo solido tapa la luz
  function onlySolid(skip) {
    const hidden = [];
    const visit = o => {
      if (!o.visible) return;
      let hide = skip.has(o) || o.userData.fxGlow || o.isLine || o.isSprite || o.isPoints;
      if (!hide && o.isMesh) {
        const m = Array.isArray(o.material) ? o.material[0] : o.material;
        hide = !m || m.visible === false || m.isShaderMaterial || m.isShadowMaterial || (m.transparent && m.opacity < 0.9) || m.transmission > 0.2;
      }
      if (hide) { o.visible = false; hidden.push(o); return; }
      for (let i = 0; i < o.children.length; i++) visit(o.children[i]);
    };
    visit(scene);
    return () => hidden.forEach(o => { o.visible = true; });
  }
  function renderShadow(v, s, skip) {
    const restore = onlySolid(new Set([...skip, ...(v.skip || [])]));
    const bg = scene.background, om = scene.overrideMaterial, auto = renderer.shadowMap.autoUpdate, clear = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha(), target = renderer.getRenderTarget();
    scene.background = null;
    renderer.shadowMap.autoUpdate = false;
    if (v.cone) {
      scene.overrideMaterial = depthOnly;
      spotCam.fov = Math.min(160, v.angle * 2 * 180 / Math.PI * 1.04);
      spotCam.near = Math.max(v.start, v.len * 0.02);
      spotCam.far = v.len;
      spotCam.updateProjectionMatrix();
      spotCam.position.copy(v.pos);
      spotCam.up.set(0, Math.abs(v.dir.y) > 0.9 ? 0 : 1, Math.abs(v.dir.y) > 0.9 ? 1 : 0);
      spotCam.lookAt(v.pos.clone().add(v.dir));
      spotCam.updateMatrixWorld();
      s.mat.multiplyMatrices(spotCam.projectionMatrix, spotCam.matrixWorldInverse);
      renderer.setRenderTarget(s.rt);
      renderer.clear();
      renderer.render(scene, spotCam);
    } else {
      scene.overrideMaterial = distMat;
      distMat.uniforms.from.value.copy(v.pos);
      distMat.uniforms.far.value = v.len;
      s.cube.position.copy(v.pos);
      s.cube.children.forEach(c => { c.near = v.len * 0.02; c.far = v.len; c.updateProjectionMatrix(); });
      renderer.setClearColor(0xffffff, 1);
      s.cube.update(renderer, scene);
      renderer.setClearColor(clear, alpha);
    }
    renderer.setRenderTarget(target);
    renderer.shadowMap.autoUpdate = auto;
    scene.overrideMaterial = om;
    scene.background = bg;
    restore();
    s.ready = true;
  }

  let turn = 0;
  const targets = new Map();
  return {
    MAX,
    // una sombra por cuadro, por turnos (en el video, todas)
    shadows(list, skip, all) {
      const wanted = list.slice(0, MAX).filter(v => !v.glow);
      const ids = new Set(wanted.map(v => v.id));
      shadows.forEach((s, id) => { if (!ids.has(id)) { free(s); shadows.delete(id); } });
      if (!wanted.length) return;
      const fresh = wanted.filter(v => !shadowFor(v).ready);
      const now = all ? wanted : fresh.length ? fresh : [wanted[turn++ % wanted.length]];
      now.forEach(v => renderShadow(v, shadowFor(v), skip));
    },
    // depth = profundidad de lo solido visto por la camara; deja el resultado en el cuadro actual
    draw(list, camera, depth, width, height, cfg) {
      const div = touch ? 4 : 2;
      const w = Math.max(2, Math.round(width / div)), h = Math.max(2, Math.round(height / div));
      const key = w + 'x' + h;
      let rt = targets.get(key);
      if (!rt) {
        if (targets.size > 4) { targets.forEach(t => t.dispose()); targets.clear(); }
        rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false });
        targets.set(key, rt);
      }
      const auto = renderer.autoClear, clear = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha();
      renderer.setRenderTarget(rt);
      renderer.setClearColor(0x000000, 1);
      renderer.clear();
      renderer.autoClear = false;
      list.slice(0, MAX).forEach(v => {
        const mat = v.cone ? coneMat : pointMat, u = mat.uniforms, s = shadows.get(v.id);
        u.tDepth.value = depth;
        u.invProj.value.copy(camera.projectionMatrixInverse);
        u.camWorld.value.copy(camera.matrixWorld);
        u.pos.value.copy(v.pos);
        u.color.value.set(v.color).multiply(cfg.tint);
        u.len.value = v.len;
        u.power.value = v.k * cfg.density * (v.cone ? 2.2 : 0.55);
        u.puff.value = cfg.puff;
        u.drift.value.copy(cfg.drift);
        u.lumps.value = cfg.lumps;
        if (v.cone) {
          u.dir.value.copy(v.dir);
          u.start.value = v.start;
          u.cosA.value = Math.cos(v.angle);
          u.tanA.value = Math.tan(v.angle);
          u.soft.value = v.soft;
        }
        const on = !!(cfg.shadow && s && s.ready);
        u.shadowOn.value = on ? 1 : 0;
        if (v.cone) { u.tShadow.value = on ? s.rt.depthTexture : null; if (on) u.shadowMat.value.copy(s.mat); }
        else u.tCube.value = on ? s.rt.texture : null;
        quad.material = mat;
        renderer.render(quadScene, quadCam);
      });
      renderer.setRenderTarget(null);
      renderer.setClearColor(clear, alpha);
      addMat.uniforms.t.value = rt.texture;
      addMat.uniforms.px.value.set(0.75 / w, 0.75 / h);
      quad.material = addMat;
      renderer.render(quadScene, quadCam);
      renderer.autoClear = auto;
    }
  };
}
