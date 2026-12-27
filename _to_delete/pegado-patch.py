import sys, os, re
root = sys.argv[1]
files = {}
def load(name):
    if name not in files:
        t = open(os.path.join(root, name), encoding='utf-8', newline='').read()
        files[name] = [t.replace('\r\n', '\n'), '\r\n' in t]
    return files[name]
def swap(name, old, new):
    f = load(name)
    if new in f[0]: return
    if f[0].count(old) != 1: sys.exit(f'{name}: {f[0].count(old)} coincidencias para {old[:70]!r}')
    f[0] = f[0].replace(old, new)

C = 'vendor/CSG.js'
for side, arr in (('front', 'f'), ('back', 'b')):
    swap(C, f"if ({arr}.length >= 3) {side}.push(new CSGPolygon({arr}));",
         f"if ({arr}.length >= 3) {{ const p = new CSGPolygon({arr}); if (p.plane) {side}.push(p); }} // una astilla sin area hacia caer todo")

H = 'vendor/Hardware.js'
f = load(H)
if 'function cutHoles' not in f[0]:
    a = f[0].index("        const inverse = e.mesh.matrixWorld.clone().invert();\n        let acc = source.clone();")
    b = f[0].index("        if (old) old.geo.dispose();\n        cache.set(e.id,", a)
    f[0] = f[0][:a] + """        let acc;
        try {
          acc = cutHoles(source, e.mesh.matrixWorld, mine);
        } catch (err) { // una pieza que no se puede perforar no detiene la pantalla
          console.error('No se pudo perforar la pieza', e.id, err);
          cache.set(e.id, { key, base: geo, geo: source.clone(), next: 0 });
          return;
        }
""" + f[0][b:]
swap(H, "  function drill(force) {\n", """  // Los agujeros que no se tocan entre si se restan juntos: de a uno la malla
  // se multiplicaba con cada tornillo y la app se quedaba pegada
  function cutHoles(source, matrix, holes) {
    const inverse = matrix.clone().invert();
    const batches = [];
    holes.forEach((h) => {
      const batch = batches.find((list) => !list.some((o) => o.box.intersectsBox(h.box)));
      if (batch) batch.push(h); else batches.push([h]);
    });
    let acc = source.clone();
    batches.forEach((batch) => {
      const parts = batch.map((h) => {
        const lathed = new THREE.LatheGeometry(h.shape.pts.map(([x, y]) => new THREE.Vector2(x, y)), 20);
        const flat = lathed.toNonIndexed().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse, h.e.mesh.matrixWorld));
        lathed.dispose();
        return flat;
      });
      const cutter = merge(parts);
      const out = performBooleanCSG(new THREE.Mesh(acc), new THREE.Mesh(cutter), 'subtract');
      cutter.dispose();
      if (out && out.attributes.position.count >= 3) { acc.dispose(); acc = out; }
    });
    return acc;
  }

  function drill(force) {
""")
load('sw.js')
files['sw.js'][0], n = re.subn(r'editor3d-v(\d+)', lambda m: f'editor3d-v{int(m.group(1))+1}', files['sw.js'][0], count=1)
assert n == 1
for name, (text, crlf) in files.items():
    open(os.path.join(root, name), 'w', encoding='utf-8', newline='').write(text.replace('\n', '\r\n') if crlf else text)
print('OK', ', '.join(files))
