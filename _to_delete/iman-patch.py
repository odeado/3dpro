import sys, os
root = sys.argv[1]
files = {}
def swap(name, old, new):
    if name not in files:
        t = open(os.path.join(root, name), encoding='utf-8', newline='').read()
        files[name] = [t.replace('\r\n', '\n'), '\r\n' in t]
    f = files[name]
    if new in f[0]: return
    if f[0].count(old) != 1: sys.exit(f'{name}: {f[0].count(old)} coincidencias para {old[:70]!r}')
    f[0] = f[0].replace(old, new)

H = 'vendor/Hardware.js'
swap(H, "  return { open, hide, tap };\n", "  return { open, hide, tap, seat };\n")
swap(H, "  const picked = () => {\n", """  // Iman de un herraje: se apoya en la superficie de verdad (tambien dentro del
  // corte de un Booleano), no en la caja de la pieza. free: ejes que se pueden
  // mover; reach: desde cuantos mm "jala". Devuelve el punto de apoyo o null.
  function seat(entry, free, reach) {
    const mesh = entry.mesh;
    mesh.updateWorldMatrix(true, false);
    const at = mesh.getWorldPosition(new THREE.Vector3());
    const turn = mesh.getWorldQuaternion(new THREE.Quaternion());
    const up = UP.clone().applyQuaternion(turn);
    const wood = all().filter((e) => e !== entry && e.kind !== 'hardware' && solid(e) && !ctx.isBoolOperand(e));
    wood.forEach((e) => e.mesh.updateWorldMatrix(true, false));
    const meshes = wood.map((e) => e.mesh);
    // Superficies que miran contra "dir" a menos de "far" mm del punto
    const facing = (dir, far) => {
      probe.set(at.clone().addScaledVector(dir, -far), dir);
      probe.far = far * 2;
      return probe.intersectObjects(meshes, false).map((h) => ({
        gap: h.distance - far, point: h.point,
        n: h.face.normal.clone().applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(h.object.matrixWorld))
      })).filter((h) => h.n.dot(dir) < -0.7);
    };
    // Si ya esta apoyado, resbala por esa cara y no se da vuelta en los cantos
    const held = facing(up.clone().negate(), 2).length > 0;
    let best = null;
    free.forEach((axis) => [1, -1].forEach((s) => {
      const dir = new THREE.Vector3();
      dir[axis] = s;
      facing(dir, reach).forEach((h) => {
        const same = h.n.dot(up) > 0.9;
        if (held && !same) return;
        const score = Math.abs(h.gap) + (same ? 0 : 6);
        if (!best || score < best.score) best = { ...h, dir, same, score };
      });
    }));
    if (!best) return null;
    const to = at.clone().addScaledVector(best.dir, best.gap);
    mesh.position.copy(mesh.parent.worldToLocal(to.clone()));
    if (!best.same) {
      const world = new THREE.Quaternion().setFromUnitVectors(up, best.n).multiply(turn);
      mesh.quaternion.copy(mesh.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(world));
    }
    mesh.updateWorldMatrix(false, false);
    return to;
  }

  const picked = () => {
""")

M = 'main.js'
swap(M, "  const centerA = boxA.getCenter(new THREE.Vector3());\n\n  // Busca el ajuste MÁS CERCANO por eje",
 """  const centerA = boxA.getCenter(new THREE.Vector3());

  // Pernos, tornillos y tapones: se apoyan en la superficie, no en las cajas
  if (entry.kind === 'hardware') {
    const free = ['x', 'y', 'z'].filter(a => !transform.axis || transform.axis.includes(a.toUpperCase()));
    const at = hardware.seat(entry, free, magnetDist);
    if (at) showSnapGuide(new THREE.Box3().setFromCenterAndSize(at, new THREE.Vector3(10, 10, 10)));
    else hideSnapGuides();
    return;
  }

  // Busca el ajuste MÁS CERCANO por eje""")
swap(M, "  const free = ['x', 'y', 'z'].filter(a => !transform.axis || transform.axis.includes(a.toUpperCase()));\n  const px = mmPerPixelAt(boxA.getCenter(new THREE.Vector3()));",
 """  let free = ['x', 'y', 'z'].filter(a => !transform.axis || transform.axis.includes(a.toUpperCase()));
  if (entry.kind === 'hardware') {
    // Se centra sobre la cara, pero no a lo largo de su eje: quedaria hundido
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(entry.mesh.getWorldQuaternion(new THREE.Quaternion()));
    free = free.filter(a => Math.abs(up[a]) < 0.7);
  }
  const px = mmPerPixelAt(boxA.getCenter(new THREE.Vector3()));""")

S = 'sw.js'
import re
if files:
    t = open(os.path.join(root, S), encoding='utf-8', newline='').read()
    t, n = re.subn(r'editor3d-v(\d+)', lambda m: f'editor3d-v{int(m.group(1))+1}', t, count=1)
    assert n == 1
for name, (text, crlf) in files.items():
    open(os.path.join(root, name), 'w', encoding='utf-8', newline='').write(text.replace('\n', '\r\n') if crlf else text)
open(os.path.join(root, S), 'w', encoding='utf-8', newline='').write(t)
print('OK')
