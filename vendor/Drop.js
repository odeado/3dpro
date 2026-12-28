// Una pieza que cae por su peso (rigida): gira, rebota y aprieta las telas.
// Puntos repartidos por su superficie chocan con las otras piezas y el piso;
// las telas chocan contra sus triangulos. Todo en mm (XPBD de cuerpo rigido).

const G = 9810;

// puntos parejos sobre los triangulos (vertices y caras), sin amontonarse
function samplePoints(tris, count) {
  const cand = [], n = tris.length / 9;
  const step = Math.max(1, Math.floor(n * 3 / 2500));
  for (let v = 0; v < n * 3; v += step) cand.push([tris[v * 3], tris[v * 3 + 1], tris[v * 3 + 2]]);
  const areas = new Float64Array(n);
  let total = 0;
  for (let t = 0; t < n; t++) {
    const o = t * 9;
    const ux = tris[o + 3] - tris[o], uy = tris[o + 4] - tris[o + 1], uz = tris[o + 5] - tris[o + 2];
    const vx = tris[o + 6] - tris[o], vy = tris[o + 7] - tris[o + 1], vz = tris[o + 8] - tris[o + 2];
    total += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
    areas[t] = total;
  }
  let t = 0;
  for (let i = 0; i < 1500; i++) {
    const want = (i + 0.5) / 1500 * total;
    while (t < n - 1 && areas[t] < want) t++;
    let u = (i * 0.754877666) % 1, v = (i * 0.569840291) % 1;
    if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const o = t * 9;
    cand.push([0, 1, 2].map(k => tris[o + k] + (tris[o + 3 + k] - tris[o + k]) * u + (tris[o + 6 + k] - tris[o + k]) * v));
  }
  // el mas lejano de los ya elegidos, cada vez
  const far = new Float64Array(cand.length).fill(Infinity), out = [];
  let next = 0;
  for (let k = 0; k < Math.min(count, cand.length); k++) {
    const p = cand[next];
    out.push(p);
    let best = 0;
    for (let i = 0; i < cand.length; i++) {
      const q = cand[i], d = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 + (q[2] - p[2]) ** 2;
      if (d < far[i]) far[i] = d;
      if (far[i] > far[best]) best = i;
    }
    next = best;
    if (far[best] < 0.01) break;
  }
  return out;
}

export function makeFall({ THREE, tris, collider, floorY, mass, bounce, buildCollider, pushOut }) {
  if (tris.length < 9) return null;
  const V = THREE.Vector3;
  const world = samplePoints(tris, 220);
  const min = new V(Infinity, Infinity, Infinity), max = min.clone().negate(), p0 = new V();
  for (let i = 0; i < tris.length; i += 3) { p0.set(tris[i], tris[i + 1], tris[i + 2]); min.min(p0); max.max(p0); }
  const c0 = min.clone().add(max).multiplyScalar(0.5), size = max.clone().sub(min);
  const radius = size.length() / 2;
  const points = world.map(p => new V(p[0], p[1], p[2]).sub(c0));
  // inercia de su caja
  const inv = new V(12 / (mass * Math.max(4, size.y * size.y + size.z * size.z)), 12 / (mass * Math.max(4, size.x * size.x + size.z * size.z)), 12 / (mass * Math.max(4, size.x * size.x + size.y * size.y)));
  // sus triangulos, medidos desde el centro
  const local = Float32Array.from(tris, (v, i) => v - c0.getComponent(i % 3));
  const hull = buildCollider(local);

  const x = c0.clone(), q = new THREE.Quaternion(), v = new V(), w = new V();
  const xp = x.clone(), qp = q.clone(), vp = new V(), wp = new V();
  const inverse = new THREE.Quaternion(), back = new THREE.Quaternion();
  let touches = [], onCloth = false;

  const invInertia = (vec) => vec.applyQuaternion(inverse.copy(q).invert()).multiply(inv).applyQuaternion(q);
  // que tan facil se mueve el cuerpo si lo empujan en `r` hacia `n`
  const give = (r, n) => { const rn = new V().crossVectors(r, n); return 1 / mass + rn.dot(invInertia(rn.clone())); };
  function turn(dq) {
    const s = new THREE.Quaternion(dq.x * 0.5, dq.y * 0.5, dq.z * 0.5, 0).multiply(q);
    q.set(q.x + s.x, q.y + s.y, q.z + s.z, q.w + s.w).normalize();
  }
  function shove(r, impulse) { // correccion de posicion en el punto r
    x.addScaledVector(impulse, 1 / mass);
    turn(invInertia(new V().crossVectors(r, impulse)));
  }

  const body = {
    integrate(h) {
      vp.copy(v); wp.copy(w);
      vp.y -= G * h;
      v.y -= G * h;
      xp.copy(x); qp.copy(q);
      x.addScaledVector(v, h);
      turn(w.clone().multiplyScalar(h));
      touches = [];
      onCloth = false;
    },
    velocities(h) {
      v.subVectors(x, xp).divideScalar(h);
      back.copy(qp).invert().premultiply(q);
      const sign = back.w < 0 ? -2 : 2;
      w.set(back.x, back.y, back.z).multiplyScalar(sign / h);
      // rebote: en los toques fuertes se devuelve parte de la velocidad
      for (const t of touches) {
        if (t.soft) { onCloth = true; continue; } // la tela ya es elastica
        const pointV = new V().crossVectors(w, t.r).add(v), was = new V().crossVectors(wp, t.r).add(vp).dot(t.n);
        if (was > -120) continue;
        const want = -was * bounce, have = pointV.dot(t.n);
        if (want <= have) continue;
        const j = (want - have) / give(t.r, t.n), impulse = t.n.clone().multiplyScalar(j);
        v.addScaledVector(impulse, 1 / mass);
        w.add(invInertia(new V().crossVectors(t.r, impulse)));
      }
      // la tela frena a la pieza, como un colchon
      v.multiplyScalar(onCloth ? 0.997 : 0.9995);
      w.multiplyScalar(onCloth ? 0.99 : touches.length ? 0.996 : 0.9995);
    },
    contactStatic() {
      const th = 0.6, s = [0, 0, 0], p = [0, 0, 0];
      for (const rest of points) {
        const r = rest.clone().applyQuaternion(q), at = r.clone().add(x), was = rest.clone().applyQuaternion(qp).add(xp);
        s[0] = was.x; s[1] = was.y; s[2] = was.z; p[0] = at.x; p[1] = at.y; p[2] = at.z;
        let n = pushOut(collider, s, p, th);
        if (p[1] < floorY + th) { p[1] = floorY + th; n = [0, 1, 0]; }
        if (!n) continue;
        const d = new V(p[0] - at.x, p[1] - at.y, p[2] - at.z), depth = d.length();
        const normal = new V(n[0], n[1], n[2]);
        if (depth > 1e-6) { const dir = d.divideScalar(depth); shove(r, dir.multiplyScalar(depth / give(r, dir))); }
        // roce: el punto apoyado casi no resbala
        const slid = rest.clone().applyQuaternion(q).add(x).sub(was);
        slid.addScaledVector(normal, -slid.dot(normal));
        const len = slid.length();
        if (len > 1e-6) {
          const dir = slid.divideScalar(-len), amount = Math.min(len, Math.max(depth, 0.02) * 0.6);
          shove(r, dir.multiplyScalar(amount / give(r, dir)));
        }
        touches.push({ r, n: normal });
      }
    },
    // empuja el punto `at` (de tela o de otra pieza) fuera de este cuerpo
    pushPoint(at, was, th) {
      if (at.distanceTo(x) > radius + th + at.distanceTo(was) + 2) return null;
      const s = was.clone().sub(xp).applyQuaternion(back.copy(qp).invert()), p = at.clone().sub(x).applyQuaternion(back.copy(q).invert());
      const sa = [s.x, s.y, s.z], pa = [p.x, p.y, p.z];
      if (!pushOut(hull, sa, pa, th)) return null;
      return new V(pa[0], pa[1], pa[2]).applyQuaternion(q).add(x).sub(at);
    },
    // d: cuanto habria que mover el punto; se reparte segun el peso de cada uno
    share(at, d, pointWeight, soft) {
      const depth = d.length();
      if (depth < 1e-6) return 0;
      const dir = d.clone().divideScalar(depth), r = at.clone().sub(x), mine = give(r, dir.clone().negate());
      const lambda = depth / (pointWeight + mine);
      shove(r, dir.clone().multiplyScalar(-lambda));
      touches.push({ r, n: dir.clone().negate(), soft });
      return lambda * pointWeight;
    },
    contactCloth(cloth) {
      const P = cloth.pos, S = cloth.start, O = cloth.old, th = cloth.th;
      const at = new V(), was = new V();
      const reach = (radius + th + 40) ** 2;
      for (let i = 0; i < cloth.n; i++) {
        const a = i * 3;
        if ((P[a] - x.x) ** 2 + (P[a + 1] - x.y) ** 2 + (P[a + 2] - x.z) ** 2 > reach) continue;
        at.set(P[a], P[a + 1], P[a + 2]); was.set(S[a], S[a + 1], S[a + 2]);
        const d = body.pushPoint(at, was, th);
        if (!d) continue;
        const pinned = cloth.pins.has(i), depth = d.length();
        const moved = body.share(at, d, pinned ? 0 : 1, true);
        if (!pinned && depth > 1e-6) {
          const k = moved / depth;
          P[a] += d.x * k; P[a + 1] += d.y * k; P[a + 2] += d.z * k;
          // la tela no se escurre por debajo
          O[a] += (P[a] - O[a]) * 0.1; O[a + 1] += (P[a + 1] - O[a + 1]) * 0.1; O[a + 2] += (P[a + 2] - O[a + 2]) * 0.1;
        }
      }
    },
    // dos piezas cayendo a la vez
    contactBody(other) {
      for (const rest of points) {
        const at = rest.clone().applyQuaternion(q).add(x), was = rest.clone().applyQuaternion(qp).add(xp);
        const d = other.pushPoint(at, was, 0.6);
        if (!d) continue;
        const depth = d.length();
        if (depth < 1e-6) continue;
        const dir = d.clone().divideScalar(depth), r = at.clone().sub(x);
        const lambda = depth / (give(r, dir) + 1 / mass);
        shove(r, dir.clone().multiplyScalar(lambda));
        other.share(at, d, lambda * give(r, dir) / depth);
        touches.push({ r, n: dir });
      }
    },
    // donde quedo respecto de como empezo
    matrix() {
      return new THREE.Matrix4().compose(x, q, new V(1, 1, 1)).multiply(new THREE.Matrix4().makeTranslation(-c0.x, -c0.y, -c0.z));
    },
    box(seconds) {
      const reach = radius + v.length() * seconds + 30;
      return new THREE.Box3(x.clone().subScalar(reach), x.clone().addScalar(reach));
    },
    speed: () => v.length() + w.length() * radius * 0.5
  };
  return body;
}
