// Holograma: la pieza se ve translucida, con los bordes encendidos, lineas que
// suben, parpadeo e interferencia, y si se quiere un proyector abajo. El
// material propio no se toca: se cambia solo mientras se dibuja.
export function createHologram(THREE, parent) {
  const group = new THREE.Group();
  parent.add(group);
  const blend = extra => Object.assign({
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor
  }, extra);
  const hash = 'float h(float n){ return fract(sin(n * 127.1) * 43758.5453); }';
  const skin = () => new THREE.ShaderMaterial(blend({
    side: THREE.DoubleSide,
    uniforms: { col: { value: new THREE.Color() }, k: { value: 0.5 }, lines: { value: 0.5 }, glitch: { value: 0.3 }, t: { value: 0 }, y0: { value: 0 }, height: { value: 1 } },
    vertexShader: `uniform float t, glitch, height, y0; varying vec3 vW, vN, vV; ${hash}
      void main(){
        vec4 p = vec4(position, 1.0); vec3 nn = normal;
        #ifdef USE_INSTANCING
          p = instanceMatrix * p; nn = mat3(instanceMatrix) * nn;
        #endif
        vec4 w = modelMatrix * p;
        // franjas que se corren de lado por un instante
        float band = floor((w.y - y0) / height * 24.0), step_ = floor(t * 11.0);
        float jump = step(1.0 - glitch * 0.09, h(band + step_ * 7.3));
        vec3 side = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        w.xyz += side * jump * (h(band * 3.1 + step_) - 0.5) * height * 0.12 * glitch;
        vW = w.xyz;
        vec4 mv = viewMatrix * w;
        vN = normalize(normalMatrix * nn); vV = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform vec3 col; uniform float k, lines, glitch, t, y0, height; varying vec3 vW, vN, vV; ${hash}
      void main(){
        float face = abs(dot(normalize(vN), normalize(vV)));
        float rim = pow(1.0 - face, 2.0);
        float y = (vW.y - y0) / height;
        float fine = 0.5 + 0.5 * sin((y * 70.0 - t * 5.0) * 6.2832);
        fine = mix(1.0, smoothstep(0.25, 0.85, fine) * 1.5, lines);
        float sweep = pow(1.0 - fract(t * 0.35 - y * 0.9), 10.0) * lines;
        float flick = 1.0 - glitch * (0.55 * step(0.9, h(floor(t * 17.0))) + 0.12 * h(floor(t * 43.0)));
        float grain = 1.0 - glitch * 0.45 * h(dot(floor(gl_FragCoord.xy / 2.0), vec2(1.0, 57.0)) + floor(t * 24.0));
        float a = (0.16 + rim * 1.1 + sweep * 0.7) * fine * flick * grain * k;
        gl_FragColor = vec4(mix(col, vec3(1.0), clamp(rim * 0.55 + sweep * 0.5, 0.0, 0.8)), clamp(a, 0.0, 1.0));
        #include <colorspace_fragment>
      }`
  }));
  const coneMat = () => new THREE.ShaderMaterial(blend({
    side: THREE.DoubleSide,
    uniforms: { col: { value: new THREE.Color() }, k: { value: 1 }, t: { value: 0 } },
    vertexShader: 'varying vec2 vUv; varying vec3 vN, vV; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `uniform vec3 col; uniform float k, t; varying vec2 vUv; varying vec3 vN, vV;
      void main(){
        float face = abs(dot(normalize(vN), normalize(vV)));
        float rays = 0.75 + 0.25 * sin(vUv.x * 150.0 + t * 1.3) * sin(vUv.x * 62.0 - t * 2.1);
        gl_FragColor = vec4(col, pow(1.0 - vUv.y, 1.6) * pow(face, 0.8) * rays * k * 0.4);
        #include <colorspace_fragment>
      }`
  }));

  const items = new Map(); // id -> { skin, lines, key }
  const projectors = new Map(); // id del grupo de arriba -> proyector
  const edges = new WeakMap(); // geometria -> sus aristas
  function edgesOf(geo) {
    const pos = geo.attributes.position;
    if (!pos || pos.count > 120000) return null;
    const key = pos.version + ':' + pos.count;
    let e = edges.get(geo);
    if (!e) edges.set(geo, e = { key: '', seen: '', at: -1e9, geo: null });
    const now = performance.now();
    if (e.seen !== key) {
      // si cambia a cada rato (un mono moviendose) no se rehacen en cada cuadro
      e.moving = e.seen !== '' && now - e.at < 500;
      e.seen = key;
      e.at = now;
    } else if (now - e.at > 500) e.moving = false;
    if (e.moving) return null;
    if (e.key !== key) {
      e.geo?.dispose();
      e.key = key;
      e.geo = new THREE.EdgesGeometry(geo, 25);
    }
    return e.geo;
  }
  const dropItem = it => {
    if (it.lines) { group.remove(it.lines); it.lines.material.dispose(); }
    it.skin.dispose();
  };
  function makeProjector() {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.12, 1, 48), new THREE.MeshBasicMaterial({ color: 0x15171c }));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.05, 8, 64), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    ring.rotation.x = Math.PI / 2;
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.4, 48), new THREE.MeshBasicMaterial(blend({ color: 0xffffff })));
    lens.rotation.x = -Math.PI / 2;
    const geo = new THREE.CylinderGeometry(1, 1, 1, 64, 1, true);
    const cone = new THREE.Mesh(geo, coneMat());
    g.add(base, ring, lens, cone);
    [ring, lens, cone].forEach(m => { m.userData.fxGlow = true; });
    g.traverse(o => { o.raycast = () => {}; o.frustumCulled = false; });
    group.add(g);
    return { g, base, ring, lens, cone, r: 0, R: 0, H: 0 };
  }
  const dropProjector = p => {
    group.remove(p.g);
    p.g.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
  };

  let current = [];
  return {
    get count() { return current.length; },
    // list = [{ id, mesh, root, c }] con las piezas que estan en holograma.
    // Devuelve las luces que hay que mostrar en el humo
    update(list, t) {
      current = list;
      const roots = new Map();
      list.forEach(h => {
        let r = roots.get(h.root);
        if (!r) roots.set(h.root, r = { box: new THREE.Box3(), list: [], c: h.c });
        const geo = h.mesh.geometry;
        if (!geo.boundingBox) geo.computeBoundingBox();
        r.box.union(geo.boundingBox.clone().applyMatrix4(h.mesh.matrixWorld));
        r.list.push(h);
      });
      const seen = new Set(), volumes = [];
      roots.forEach((r, rootId) => {
        const size = r.box.getSize(new THREE.Vector3()), mid = r.box.getCenter(new THREE.Vector3());
        const height = Math.max(size.y, Math.max(size.x, size.z) * 0.35, 1e-3);
        r.list.forEach(h => {
          seen.add(h.id);
          let it = items.get(h.id);
          if (!it) items.set(h.id, it = { skin: skin(), lines: null });
          it.mesh = h.mesh;
          const u = it.skin.uniforms, k = 1 - h.c.clear / 100;
          u.col.value.set(h.c.color);
          u.k.value = 0.12 + k * 1.05;
          u.lines.value = h.c.lines / 100;
          u.glitch.value = h.c.glitch / 100;
          u.t.value = t;
          u.y0.value = r.box.min.y;
          u.height.value = height;
          const geo = h.c.edges ? edgesOf(h.mesh.geometry) : null;
          if (geo && !it.lines) {
            it.lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial(blend({})));
            it.lines.userData.fxGlow = true;
            it.lines.raycast = () => {};
            it.lines.matrixAutoUpdate = false;
            it.lines.frustumCulled = false;
            group.add(it.lines);
          }
          if (it.lines) {
            it.lines.visible = !!geo;
            if (geo) it.lines.geometry = geo;
            it.lines.matrix.copy(h.mesh.matrixWorld);
            it.lines.matrixWorldNeedsUpdate = true;
            const flick = 1 - h.c.glitch / 100 * 0.5 * (Math.sin(t * 37) * Math.sin(t * 23) > 0.6 ? 1 : 0);
            it.lines.material.color.set(h.c.color);
            it.lines.material.opacity = (0.3 + k * 0.6) * flick;
          }
        });
        const c = r.list.find(h => h.c.proj)?.c;
        if (!c) return;
        let p = projectors.get(rootId);
        if (!p) projectors.set(rootId, p = makeProjector());
        p.used = t;
        const R = Math.max(size.x, size.z, size.y * 0.3) * 0.62 || 1, rad = R * 0.55, thick = R * 0.09;
        p.g.position.set(mid.x, r.box.min.y, mid.z);
        p.base.scale.set(rad, thick, rad);
        p.base.position.y = -thick * 0.4;
        p.ring.scale.setScalar(rad);
        p.lens.scale.setScalar(rad);
        p.ring.position.y = thick * 0.14;
        p.lens.position.y = thick * 0.12;
        const tall = Math.max(size.y * 0.95, R * 0.5);
        if (Math.abs(p.r - rad) > rad * 0.02 || Math.abs(p.R - R) > R * 0.02 || Math.abs(p.H - tall) > tall * 0.02) {
          p.r = rad; p.R = R; p.H = tall;
          p.cone.geometry.dispose();
          p.cone.geometry = new THREE.CylinderGeometry(R, rad * 0.5, tall, 64, 1, true);
          p.cone.geometry.translate(0, tall / 2, 0);
        }
        p.ring.material.color.set(c.color);
        p.lens.material.color.set(c.color);
        p.lens.material.opacity = 0.75;
        const u = p.cone.material.uniforms;
        u.col.value.set(c.color);
        u.k.value = 1 - c.glitch / 100 * 0.3 * Math.random() * (t % 1 > 0.85 ? 1 : 0);
        u.t.value = t;
        const angle = Math.atan((R - rad * 0.5) / tall), start = rad * 0.5 / Math.tan(angle || 0.01);
        volumes.push({
          id: 'holo' + rootId, cone: true, pos: new THREE.Vector3(mid.x, r.box.min.y - start, mid.z), dir: new THREE.Vector3(0, 1, 0),
          start, len: start + tall, angle, soft: 0.6, color: c.color, k: 0.3, skip: r.list.map(h => h.mesh)
        });
      });
      items.forEach((it, id) => { if (!seen.has(id)) { dropItem(it); items.delete(id); } });
      projectors.forEach((p, id) => { if (!roots.get(id)?.list.some(h => h.c.proj)) { dropProjector(p); projectors.delete(id); } });
      return volumes;
    },
    // viste las piezas de holograma; devuelve como deshacerlo
    dress() {
      const undo = current.map(h => {
        const mesh = h.mesh, mat = mesh.material, cast = mesh.castShadow, it = items.get(h.id);
        mesh.material = it.skin;
        mesh.castShadow = false;
        return () => { mesh.material = mat; mesh.castShadow = cast; };
      });
      return () => undo.forEach(f => f());
    }
  };
}
