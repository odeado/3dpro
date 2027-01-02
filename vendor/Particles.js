// Particulas que salen de una pieza: fuego, humo, chispas, confeti, nieve,
// lluvia, burbujas y polvo magico (o copias de otra pieza). Los tamaños y las
// velocidades van en "tamaños de la pieza", asi sirven en cualquier escala.

// n cantidad, life segundos, v velocidad, s tamaño, g caida (negativo sube),
// drag freno, turb vaiven, dir: up | out | sky, from: top | all
export const PRESETS = {
  fire: { name: 'Fuego', color: '#ff6a14', shape: 0, add: true, light: 1, n: 200, life: 1.15, v: 1.25, s: 0.34, g: -0.8, drag: 0.6, turb: 0.25, dir: 'up', from: 'top', spread: 0.18 },
  smoke: { name: 'Humo', color: '#9aa0aa', shape: 1, n: 110, life: 4.5, v: 0.55, s: 0.38, g: -0.05, drag: 0.25, turb: 0.22, dir: 'up', from: 'top', spread: 0.2 },
  sparks: { name: 'Chispas', color: '#ffb02e', shape: 2, add: true, light: 0.7, n: 220, life: 0.9, v: 2.6, s: 0.045, g: 4, drag: 0.5, turb: 0, dir: 'out', from: 'all', spread: 0.9 },
  confetti: { name: 'Confeti', color: '#ffffff', shape: 3, n: 300, life: 3.6, v: 3.2, s: 0.11, g: 2.2, drag: 1.3, turb: 0.3, dir: 'up', from: 'top', spread: 0.55 },
  snow: { name: 'Nieve', color: '#ffffff', shape: 4, n: 600, life: 9, v: 0.45, s: 0.05, g: 0, drag: 0, turb: 0.18, dir: 'sky', from: 'all', spread: 0.1 },
  rain: { name: 'Lluvia', color: '#a9c8ff', shape: 5, n: 800, life: 3, v: 5, s: 0.022, g: 0, drag: 0, turb: 0, dir: 'sky', from: 'all', spread: 0.02 },
  bubbles: { name: 'Burbujas', color: '#9fe8ff', shape: 6, n: 70, life: 4, v: 0.55, s: 0.2, g: -0.1, drag: 0.4, turb: 0.3, dir: 'up', from: 'top', spread: 0.35 },
  magic: { name: 'Polvo mágico', color: '#c46bff', shape: 7, add: true, light: 0.5, n: 240, life: 2.2, v: 0.35, s: 0.11, g: -0.12, drag: 0.4, turb: 0.45, dir: 'out', from: 'all', spread: 0.8 }
};
const PARTY = ['#ff3b5c', '#ffd23f', '#2ec4ff', '#4ade80', '#c46bff', '#ff8a3d', '#ffffff'];

// miniatura de cada uno, dibujada aqui mismo
export function thumbnail(id) {
  const cv = document.createElement('canvas');
  cv.width = 96; cv.height = 72;
  const g = cv.getContext('2d');
  g.fillStyle = '#12141a'; g.fillRect(0, 0, 96, 72);
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const dot = (x, y, r, c0, c1) => {
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, c0); gr.addColorStop(1, c1);
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  };
  if (id === 'fire') {
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 60; i++) { const h = rnd(); dot(48 + (rnd() - 0.5) * 34 * (1 - h), 64 - h * 50, 11 * (1 - h) + 3, h < 0.3 ? 'rgba(255,220,130,.5)' : h < 0.65 ? 'rgba(255,120,20,.45)' : 'rgba(190,35,10,.4)', 'rgba(0,0,0,0)'); }
  } else if (id === 'smoke') {
    for (let i = 0; i < 24; i++) { const h = i / 24; dot(48 + (rnd() - 0.5) * 24 + h * 8, 66 - h * 52, 7 + h * 12, 'rgba(170,175,185,.4)', 'rgba(170,175,185,0)'); }
  } else if (id === 'sparks') {
    g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
    for (let i = 0; i < 34; i++) { const a = rnd() * 6.283, r = 8 + rnd() * 30; g.strokeStyle = rnd() > 0.4 ? '#ffb02e' : '#fff1b8'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(48 + Math.cos(a) * r * 0.55, 40 + Math.sin(a) * r * 0.55); g.lineTo(48 + Math.cos(a) * r, 40 + Math.sin(a) * r + 3); g.stroke(); }
    dot(48, 40, 9, '#fff6d0', 'rgba(255,150,0,0)');
  } else if (id === 'confetti') {
    for (let i = 0; i < 48; i++) { g.save(); g.translate(6 + rnd() * 84, 5 + rnd() * 62); g.rotate(rnd() * 6.28); g.fillStyle = PARTY[i % PARTY.length]; g.fillRect(-4, -2, 8, 4 * (0.4 + rnd() * 0.6)); g.restore(); }
  } else if (id === 'snow') {
    for (let i = 0; i < 70; i++) dot(rnd() * 96, rnd() * 72, 1 + rnd() * 3, '#ffffff', 'rgba(255,255,255,0)');
  } else if (id === 'rain') {
    g.strokeStyle = '#a9c8ff'; g.lineWidth = 1.2;
    for (let i = 0; i < 40; i++) { const x = rnd() * 100, y = rnd() * 64; g.globalAlpha = 0.4 + rnd() * 0.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 3, y + 12); g.stroke(); }
  } else if (id === 'bubbles') {
    for (let i = 0; i < 13; i++) { const x = 14 + rnd() * 68, y = 10 + rnd() * 54, r = 4 + rnd() * 9; g.strokeStyle = 'rgba(160,232,255,.95)'; g.lineWidth = 1.4; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); dot(x - r * 0.35, y - r * 0.35, r * 0.35, '#ffffff', 'rgba(255,255,255,0)'); }
  } else if (id === 'magic') {
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 32; i++) { const x = 8 + rnd() * 80, y = 8 + rnd() * 56, r = 2 + rnd() * 7; dot(x, y, r * 0.8, 'rgba(214,150,255,.9)', 'rgba(120,40,220,0)'); g.fillStyle = 'rgba(255,240,255,.8)'; g.fillRect(x - r, y - 0.5, r * 2, 1); g.fillRect(x - 0.5, y - r, 1, r * 2); }
  }
  return cv.toDataURL();
}

export function createParticles(THREE) {
  const touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  const BUDGET = touch ? 1400 : 5000, PIECES = touch ? 60 : 160;
  const quad = new THREE.PlaneGeometry(1, 1);
  const V = () => new THREE.Vector3();
  const rnd = Math.random;

  const material = (preset, glowPass, forceAdd = false) => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: (preset.add || forceAdd) ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    defines: { SHAPE: preset.shape },
    uniforms: { t: { value: 0 }, uPass: glowPass, uBright: { value: 1 } },
    vertexShader: `
      attribute vec3 iPos, iVel, iCol; attribute vec4 iInfo; uniform float t;
      varying vec2 vUv; varying vec3 vCol; varying float vAge, vSeed, vAlpha, vFlip;
      void main(){
        vUv = position.xy * 2.0; vCol = iCol; vAge = iInfo.y; vSeed = iInfo.z; vAlpha = iInfo.w; vFlip = 1.0;
        vec4 mv = viewMatrix * vec4(iPos, 1.0);
        vec2 c = position.xy * iInfo.x;
        #if SHAPE == 2 || SHAPE == 5
          vec3 vv = (viewMatrix * vec4(iVel, 0.0)).xyz;
          vec2 a = length(vv.xy) > 1e-5 ? normalize(vv.xy) : vec2(0.0, -1.0);
          float stretch = SHAPE == 5 ? 14.0 : 6.0;
          c = a * position.y * iInfo.x * stretch + vec2(a.y, -a.x) * position.x * iInfo.x;
        #else
          float ang = vSeed * 6.283;
          #if SHAPE == 3
            ang += t * (vSeed - 0.5) * 9.0;
            vFlip = cos(t * (3.0 + vSeed * 7.0) + vSeed * 40.0);
            c.y *= 0.62 * max(0.12, abs(vFlip));
          #elif SHAPE == 1
            ang += t * (vSeed - 0.5) * 0.5;
          #endif
          c = mat2(cos(ang), sin(ang), -sin(ang), cos(ang)) * c;
        #endif
        mv.xy += c;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform float t, uPass, uBright; varying vec2 vUv; varying vec3 vCol; varying float vAge, vSeed, vAlpha, vFlip;
      float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
      void main(){
        float d = length(vUv), a = 0.0; vec3 col = vCol;
        float fade = smoothstep(0.0, 0.08, vAge) * (1.0 - smoothstep(0.65, 1.0, vAge));
        #if SHAPE == 0
          float n = noise(vUv * 2.2 + vec2(vSeed * 37.0, -t * 3.0));
          a = smoothstep(1.0, 0.1, d + (n - 0.5) * 0.9) * 0.14 * fade * mix(1.0, 0.3, uPass);
          float hot = (1.0 - smoothstep(0.0, 0.4, vAge)) * (1.0 - smoothstep(0.0, 0.9, d));
          col = mix(vCol, vec3(1.0, 0.93, 0.7), clamp(hot * 1.3, 0.0, 1.0));
          col = mix(col, vCol * vec3(0.55, 0.12, 0.08), smoothstep(0.35, 0.9, vAge));
        #elif SHAPE == 1
          float n = noise(vUv * 2.0 + vSeed * 53.0) * 0.65 + noise(vUv * 5.0 - t * 0.4 + vSeed * 11.0) * 0.35;
          a = smoothstep(1.0, 0.15, d + (n - 0.5) * 0.85) * 0.38 * fade;
          col = vCol * (0.7 + 0.45 * n + 0.15 * vUv.y);
        #elif SHAPE == 2
          a = (1.0 - smoothstep(0.2, 1.0, abs(vUv.x))) * (1.0 - abs(vUv.y)) * (1.0 - smoothstep(0.6, 1.0, vAge));
          col = mix(vCol, vec3(1.0, 0.97, 0.85), (1.0 - vAge) * (1.0 - abs(vUv.x)));
        #elif SHAPE == 3
          a = 1.0 - smoothstep(0.85, 1.0, vAge);
          col = vCol * (0.55 + 0.45 * abs(vFlip)) + vec3(pow(max(vFlip, 0.0), 12.0) * 0.5);
        #elif SHAPE == 4
          a = smoothstep(1.0, 0.2, d) * 0.95;
        #elif SHAPE == 5
          a = (1.0 - smoothstep(0.3, 1.0, abs(vUv.x))) * smoothstep(1.0, 0.0, abs(vUv.y)) * 0.6;
        #elif SHAPE == 6
          float rim = smoothstep(0.62, 0.93, d) * (1.0 - smoothstep(0.93, 1.0, d));
          float spot = smoothstep(0.28, 0.0, length(vUv - vec2(-0.38, 0.4)));
          a = (rim * 0.9 + spot + 0.07 * step(d, 1.0)) * (1.0 - smoothstep(0.93, 1.0, vAge));
          col = mix(vCol, 0.5 + 0.5 * cos(6.283 * (vec3(0.0, 0.33, 0.67) + vUv.x * 0.4 + vUv.y * 0.3 + vSeed)), 0.35);
          col = mix(col, vec3(1.0), spot);
        #else
          float star = max(0.0, 1.0 - abs(vUv.x) * 9.0) * (1.0 - abs(vUv.y)) + max(0.0, 1.0 - abs(vUv.y) * 9.0) * (1.0 - abs(vUv.x));
          float glow = pow(max(0.0, 1.0 - d), 2.0);
          float tw = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(t * (4.0 + vSeed * 7.0) + vSeed * 50.0), 3.0);
          a = (glow * 1.1 + star * 0.7) * tw * fade;
          col = mix(vCol, vec3(1.0), clamp(pow(glow, 2.0) * 1.3, 0.0, 1.0));
        #endif
        float br = max(0.2, uBright);
        col = mix(col, vec3(1.0), clamp((br - 1.0) * 0.28 * max(0.0, 1.0 - d), 0.0, 0.72));
        col *= mix(1.0, br, 0.85);
        a = clamp(a * vAlpha * mix(1.0, br, 0.6) * mix(1.0, clamp(0.65 * br, 0.55, 2.2), uPass), 0.0, 1.0);
        if (a < 0.004) discard;
        gl_FragColor = vec4(col, a);
        #include <colorspace_fragment>
      }`
  });

  // puntos repartidos por la superficie de la pieza (de ahi nacen)
  const surfaces = new WeakMap();
  function surface(geo) {
    const pos = geo.attributes.position, key = pos.version + ':' + pos.count;
    let s = surfaces.get(geo);
    if (s && (s.key === key || performance.now() - s.at < 1000)) return s;
    const index = geo.index, count = (index ? index.count : pos.count) / 3 | 0;
    const a = V(), b = V(), c = V(), ab = V(), ac = V(), areas = new Float32Array(count);
    const tri = i => [a, b, c].forEach((v, k) => v.fromBufferAttribute(pos, index ? index.getX(i * 3 + k) : i * 3 + k));
    let total = 0;
    for (let i = 0; i < count; i++) {
      tri(i);
      total += ab.subVectors(b, a).cross(ac.subVectors(c, a)).length();
      areas[i] = total;
    }
    const N = 900, points = new Float32Array(N * 6);
    for (let n = 0; n < N; n++) {
      const want = (n + rnd()) / N * total;
      let lo = 0, hi = count - 1;
      while (lo < hi) { const m = (lo + hi) >> 1; if (areas[m] < want) lo = m + 1; else hi = m; }
      tri(lo);
      let u = rnd(), v = rnd();
      if (u + v > 1) { u = 1 - u; v = 1 - v; }
      ab.subVectors(b, a); ac.subVectors(c, a);
      const p = a.clone().addScaledVector(ab, u).addScaledVector(ac, v), nn = ab.cross(ac).normalize();
      points.set([p.x, p.y, p.z, nn.x, nn.y, nn.z], n * 6);
    }
    surfaces.set(geo, s = { key, at: performance.now(), points, N });
    return s;
  }

  function dropEmitter(em, group) {
    if (!em) return;
    group.remove(em.obj);
    if (em.template) em.obj.dispose();
    else { em.obj.geometry.dispose(); em.obj.material.dispose(); }
    em.ownMat?.dispose();
  }

  // Marcos paralelos a lo largo de una curva para confinar particulas dentro del tubo
  function buildTubeFrame(pts) {
    const count = pts.length;
    const cum = new Float32Array(count);
    const tan = new Array(count);
    const norm = new Array(count);
    const binorm = new Array(count);
    const q = new THREE.Quaternion();
    for (let i = 1; i < count; i++) cum[i] = cum[i - 1] + pts[i].distanceTo(pts[i - 1]);
    const totalLen = Math.max(cum[count - 1], 1e-4);
    for (let i = 0; i < count; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(count - 1, i + 1)];
      const t = b.clone().sub(a);
      if (t.lengthSq() < 1e-10) t.set(0, 1, 0);
      else t.normalize();
      tan[i] = t;
    }
    const ref = Math.abs(tan[0].y) < 0.9 ? V().set(0, 1, 0) : V().set(1, 0, 0);
    norm[0] = V().crossVectors(tan[0], ref).normalize();
    binorm[0] = V().crossVectors(tan[0], norm[0]).normalize();
    for (let i = 1; i < count; i++) {
      q.setFromUnitVectors(tan[i - 1], tan[i]);
      norm[i] = norm[i - 1].clone().applyQuaternion(q).normalize();
      binorm[i] = V().crossVectors(tan[i], norm[i]).normalize();
    }
    const sample = (u, outPos, outTan, outN, outB) => {
      const s = Math.max(0, Math.min(1, u)) * totalLen;
      let i = 1;
      while (i < count - 1 && cum[i] < s) i++;
      const seg = cum[i] - cum[i - 1];
      const f = seg > 1e-6 ? (s - cum[i - 1]) / seg : 0;
      outPos.copy(pts[i - 1]).lerp(pts[i], f);
      outTan.copy(tan[i - 1]).lerp(tan[i], f).normalize();
      outN.copy(norm[i - 1]).lerp(norm[i], f).normalize();
      outB.copy(binorm[i - 1]).lerp(binorm[i], f).normalize();
    };
    return { totalLen, sample };
  }

  // e = { mesh, c, unit, template, glowColor, beat, tubePath }; ctx = { group, glowPass, t, dt, factor, boxes, floor }
  function update(em, e, ctx) {
    const { mesh, c } = e, preset = PRESETS[c.type] || PRESETS.fire, unit = e.unit;
    let n = Math.max(1, Math.round(preset.n * c.amount / 100 * ctx.factor));
    if (e.template) n = Math.min(PIECES, Math.max(1, Math.round(n * 0.35)));
    const bright = Math.max(0.2, (c.bright ?? 100) / 100);
    const brightAdd = (c.inside && (c.bright ?? 100) > 130) ? 1 : 0;
    const tplGlowTag = (e.template && c.inside && (c.bright ?? 100) > 115) ? 'g' : '';
    const key = [c.type, n, e.template ? e.template.geometry.uuid + (e.glowColor || '') + tplGlowTag : '', c.from, c.follow, c.inside ? 1 : 0, brightAdd].join();
    if (!em || em.key !== key) {
      dropEmitter(em, ctx.group);
      em = { key, n, pos: new Float32Array(n * 3), vel: new Float32Array(n * 3), age: new Float32Array(n), life: new Float32Array(n), seed: new Float32Array(n), u: new Float32Array(n), rad: new Float32Array(n), ang: new Float32Array(n), spd: new Float32Array(n), fresh: true };
      if (e.template) {
        em.template = e.template;
        const tplSrcMat = Array.isArray(e.template.material) ? e.template.material[0] : e.template.material;
        if (e.glowColor) {
          em.ownBaseCol = new THREE.Color(e.glowColor);
          em.ownMat = new THREE.MeshBasicMaterial({ color: em.ownBaseCol.clone().multiplyScalar(Math.min(2.4, Math.max(1, bright))) });
        } else if (c.inside && bright > 1.15) {
          em.ownBaseCol = (tplSrcMat && tplSrcMat.color) ? tplSrcMat.color.clone() : new THREE.Color(0xffffff);
          em.ownMat = new THREE.MeshBasicMaterial({ color: em.ownBaseCol.clone().multiplyScalar(Math.min(2.4, bright)) });
        }
        const src = em.ownMat || tplSrcMat;
        em.obj = new THREE.InstancedMesh(e.template.geometry, src, n);
        em.obj.userData.shared = true;
        if (e.glowColor || (c.inside && bright > 1.15)) em.obj.userData.fxGlow = true;
      } else {
        const g = new THREE.InstancedBufferGeometry();
        g.index = quad.index.clone();
        g.setAttribute('position', quad.attributes.position.clone());
        for (const [name, size] of [['iPos', 3], ['iVel', 3], ['iCol', 3], ['iInfo', 4]]) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(n * size), size).setUsage(THREE.DynamicDrawUsage));
        g.instanceCount = n;
        g.boundingSphere = new THREE.Sphere(V(), 1e9);
        em.obj = new THREE.Mesh(g, material(preset, ctx.glowPass, !!brightAdd));
        if (preset.add || c.inside || bright > 1.2) em.obj.userData.fxGlow = true;
      }
      em.obj.frustumCulled = false;
      em.obj.raycast = () => {};
      em.obj.renderOrder = c.inside ? 6 : 3;
      ctx.group.add(em.obj);
    }

    const surf = surface(mesh.geometry), M = mesh.matrixWorld;
    const nm = new THREE.Matrix3().getNormalMatrix(M);
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    const box = mesh.geometry.boundingBox.clone().applyMatrix4(M), size = box.getSize(V()), mid = box.getCenter(V());
    const axis = c.follow ? V().set(0, 1, 0).transformDirection(M) : V().set(0, 1, 0);
    const from = c.from === 'auto' ? preset.from : c.from;
    const speed = preset.v * unit * c.speed / 100 * (0.55 + 0.45 * e.beat);
    // cielo: caen desde arriba sobre la pieza
    const wide = Math.max(size.x, unit * 1.5) * 1.1, deep = Math.max(size.z, unit * 1.5) * 1.1;
    const height = Math.max(unit * 2.5, Math.max(wide, deep) * 0.6);
    const life = preset.dir === 'sky' ? (height + size.y) / Math.max(speed, 1e-6) : preset.life;
    const g = (preset.g + c.gravity / 100 * 4) * unit;
    const wa = c.windDir * Math.PI / 180, windX = Math.cos(wa) * c.wind / 100 * unit * 1.8, windZ = -Math.sin(wa) * c.wind / 100 * unit * 1.8;
    const P = V(), N = V(), D = V(), side = V();

    const spawn = i => {
      const j = i * 3;
      em.seed[i] = rnd();
      em.life[i] = life * (preset.dir === 'sky' ? 1 : 0.65 + rnd() * 0.7);
      if (preset.dir === 'sky') {
        P.set(mid.x + (rnd() - 0.5) * wide, box.max.y + height, mid.z + (rnd() - 0.5) * deep);
        D.set((rnd() - 0.5) * preset.spread, -1, (rnd() - 0.5) * preset.spread).normalize();
      } else {
        let best = -2;
        for (let k = 0; k < 14; k++) {
          const o = (rnd() * surf.N | 0) * 6;
          N.fromArray(surf.points, o + 3).applyMatrix3(nm).normalize();
          const score = from === 'top' ? N.dot(axis) : from === 'bottom' ? -N.dot(axis) : 1;
          if (score > best) { best = score; P.fromArray(surf.points, o).applyMatrix4(M); D.copy(N); }
          if (best > 0.6) break;
        }
        side.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize();
        if (preset.dir === 'up') D.copy(axis).multiplyScalar(from === 'bottom' ? -1 : 1).addScaledVector(side, preset.spread * 1.4 * rnd()).normalize();
        else D.addScaledVector(side, preset.spread).addScaledVector(axis, 0.35).normalize();
      }
      const v = speed * (0.6 + rnd() * 0.8);
      em.pos[j] = P.x; em.pos[j + 1] = P.y; em.pos[j + 2] = P.z;
      em.vel[j] = D.x * v; em.vel[j + 1] = D.y * v; em.vel[j + 2] = D.z * v;
      // lo que cae del cielo termina al llegar a la base de la pieza
      if (preset.dir === 'sky') em.life[i] = (height + size.y) / Math.max(-D.y * v, 1e-6);
    };

    const advance = (i, dt) => {
      const j = i * 3, p = em.pos, v = em.vel, k = Math.exp(-preset.drag * dt), s = em.seed[i] * 100;
      v[j + 1] -= g * dt;
      v[j] *= k; v[j + 1] *= k; v[j + 2] *= k;
      const ox = p[j], oy = p[j + 1], oz = p[j + 2];
      const sway = preset.turb * unit * Math.min(1, c.speed / 100 + 0.2);
      p[j] += (v[j] + windX + Math.sin(ctx.t * 2.1 + s) * sway) * dt;
      p[j + 1] += v[j + 1] * dt;
      p[j + 2] += (v[j + 2] + windZ + Math.cos(ctx.t * 1.7 + s * 1.3) * sway) * dt;
      // en el piso rebotan siempre; en las otras piezas, si se pide
      const bounce = 0.45;
      if (p[j + 1] < ctx.floor && oy >= ctx.floor) { p[j + 1] = ctx.floor; v[j + 1] *= -bounce; v[j] *= 0.7; v[j + 2] *= 0.7; }
      if (!c.bounce) return;
      for (const b of ctx.boxes) {
        const x = p[j], y = p[j + 1], z = p[j + 2], lo = b.min, hi = b.max;
        if (x < lo.x || x > hi.x || y < lo.y || y > hi.y || z < lo.z || z > hi.z) continue;
        // rebota en la cara por la que entro
        if (oy >= hi.y) { p[j + 1] = hi.y; v[j + 1] *= -bounce; v[j] *= 0.75; v[j + 2] *= 0.75; }
        else if (oy <= lo.y) { p[j + 1] = lo.y; v[j + 1] *= -bounce; }
        else if (ox <= lo.x || ox >= hi.x) { p[j] = ox; v[j] *= -bounce; }
        else if (oz <= lo.z || oz >= hi.z) { p[j + 2] = oz; v[j + 2] *= -bounce; }
        break;
      }
    };

    const inTube = !!(c.inside && e.tubePath && e.tubePath.points && e.tubePath.points.length >= 2);
    const sz = preset.s * unit * c.size / 100 * (0.7 + 0.3 * e.beat);

    if (inTube) {
      const frame = buildTubeFrame(e.tubePath.points);
      const tubeR = Math.max(0.01, e.tubePath.radius || unit * 0.25);
      const flowDir = c.reverse ? -1 : 1;
      const flowSpeed = Math.max(0.05, preset.v) * unit * (c.speed / 100) * (0.55 + 0.45 * e.beat);
      const halfPart = em.template ? sz * 0.55 : sz * 0.35;
      const maxR = Math.max(0, tubeR * 0.85 - halfPart);
      const tC = V(), tT = V(), tN = V(), tB = V();

      const spawnTube = (i, initialU = null) => {
        em.seed[i] = rnd();
        em.rad[i] = Math.sqrt(rnd());
        em.ang[i] = rnd() * Math.PI * 2;
        em.spd[i] = 0.65 + rnd() * 0.7;
        em.u[i] = initialU != null ? initialU : (flowDir > 0 ? 0 : 1);
        em.life[i] = 1;
      };
      const placeTube = (i) => {
        const j = i * 3;
        frame.sample(em.u[i], tC, tT, tN, tB);
        const a = em.ang[i] + ctx.t * (0.35 + preset.turb * 2.2) * (em.seed[i] - 0.5);
        const r = em.rad[i] * maxR;
        const ca = Math.cos(a), sa = Math.sin(a);
        em.pos[j] = tC.x + (tN.x * ca + tB.x * sa) * r;
        em.pos[j + 1] = tC.y + (tN.y * ca + tB.y * sa) * r;
        em.pos[j + 2] = tC.z + (tN.z * ca + tB.z * sa) * r;
        const vMag = flowDir * flowSpeed * em.spd[i];
        em.vel[j] = tT.x * vMag;
        em.vel[j + 1] = tT.y * vMag;
        em.vel[j + 2] = tT.z * vMag;
        em.age[i] = flowDir > 0 ? em.u[i] : 1 - em.u[i];
      };

      if (em.fresh) {
        for (let i = 0; i < n; i++) {
          spawnTube(i, (i + rnd()) / n);
          placeTube(i);
        }
        em.fresh = false;
      } else if (ctx.dt > 0) {
        const invLen = 1 / Math.max(frame.totalLen, 1e-3);
        for (let i = 0; i < n; i++) {
          let u = em.u[i] + flowDir * (flowSpeed * em.spd[i] * invLen) * ctx.dt;
          if (u > 1 || u < 0) {
            const wrapped = ((u % 1) + 1) % 1;
            spawnTube(i, wrapped);
            u = wrapped;
          }
          em.u[i] = u;
          placeTube(i);
        }
      } else {
        for (let i = 0; i < n; i++) placeTube(i);
      }
    } else if (em.fresh) {
      // que se vea lleno desde el primer cuadro
      for (let i = 0; i < n; i++) {
        spawn(i);
        em.age[i] = (i + rnd()) / n * em.life[i];
        const steps = Math.ceil(em.age[i] * 12);
        for (let k = 0; k < steps; k++) advance(i, em.age[i] / steps);
      }
      em.fresh = false;
    } else if (ctx.dt > 0) {
      for (let i = 0; i < n; i++) {
        em.age[i] += ctx.dt;
        if (em.age[i] >= em.life[i]) { em.age[i] = Math.min(em.age[i] - em.life[i], ctx.dt); spawn(i); }
        advance(i, ctx.dt);
      }
    }

    if (em.template) {
      const geo = em.template.geometry;
      if (!geo.boundingBox) geo.computeBoundingBox();
      const ts = em.template.getWorldScale(V()), dim = geo.boundingBox.getSize(V()).multiply(ts);
      const fit = sz * 2.2 / Math.max(Math.abs(dim.x), Math.abs(dim.y), Math.abs(dim.z), 1e-6);
      const centre = geo.boundingBox.getCenter(V()), m = new THREE.Matrix4(), off = new THREE.Matrix4().makeTranslation(-centre.x, -centre.y, -centre.z);
      const q = new THREE.Quaternion(), eu = new THREE.Euler(), sc = V();
      for (let i = 0; i < n; i++) {
        const s = em.seed[i], a = em.age[i] / em.life[i];
        eu.set(s * 6 + ctx.t * (s - 0.5) * 3, s * 13 + ctx.t * (s - 0.3) * 2, s * 23);
        const grow = inTube ? Math.min(1, a * 10, (1 - a) * 10) : Math.min(1, a * 8, (1 - a) * 6);
        sc.copy(ts).multiplyScalar(fit * (0.7 + s * 0.6) * Math.max(0.001, grow));
        m.compose(P.fromArray(em.pos, i * 3), q.setFromEuler(eu), sc).multiply(off);
        em.obj.setMatrixAt(i, m);
      }
      em.obj.instanceMatrix.needsUpdate = true;
      if (em.ownMat && em.ownBaseCol) {
        em.ownMat.color.copy(em.ownBaseCol).multiplyScalar(Math.min(2.4, Math.max(0.2, bright)));
      }
      em.obj.userData.fxGlow = !!(e.glowColor || (c.inside && bright > 1.15));
      em.obj.renderOrder = c.inside ? 6 : 3;
    } else {
      const at = em.obj.geometry.attributes, col = new THREE.Color(), party = c.type === 'confetti' && /^#f{6}$/i.test(c.color);
      const windV = inTube ? [0, 0, 0] : [windX, 0, windZ];
      for (let i = 0; i < n; i++) {
        const s = em.seed[i], a = Math.min(1, em.age[i] / em.life[i]), j = i * 3;
        at.iPos.array.set(em.pos.subarray(j, j + 3), j);
        for (let k = 0; k < 3; k++) at.iVel.array[j + k] = em.vel[j + k] + windV[k];
        col.set(party ? PARTY[s * PARTY.length | 0] : c.color);
        at.iCol.array.set([col.r, col.g, col.b], j);
        let size1 = sz * (0.65 + s * 0.7);
        if (preset.shape === 0) size1 *= 1.25 - a * 0.85;
        if (preset.shape === 1) size1 *= 0.6 + a * 3.2;
        at.iInfo.array.set([size1 * 2, a, s, 1], i * 4);
      }
      at.iPos.needsUpdate = at.iVel.needsUpdate = at.iCol.needsUpdate = at.iInfo.needsUpdate = true;
      em.obj.material.uniforms.t.value = ctx.t;
      em.obj.material.uniforms.uBright.value = bright;
      em.obj.userData.fxGlow = !!(preset.add || c.inside || bright > 1.2);
      em.obj.renderOrder = c.inside ? 6 : 3;
    }
    em.center = V().copy(mid).setY(preset.dir === 'up' ? box.max.y + unit * 0.35 : mid.y);
    return em;
  }

  return { update, drop: dropEmitter, BUDGET };
}
