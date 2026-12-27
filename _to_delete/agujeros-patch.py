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
M = 'main.js'
swap(M, "  assembly.apply();\n", "  hardware.drill(); // agujeros bajo tornillos y pernos (antes de que Armado mueva las piezas)\n  assembly.apply();\n")
swap(M, "  addGroup: (name, parentId) => {\n", "  originalOf,\n  remove: (id) => removeSubtree(id),\n  addGroup: (name, parentId) => {\n")
swap(M, "    mat.metalness = look.metalness;\n  }\n});\nanimate();\n",
 "    mat.metalness = look.metalness;\n  }\n});\nscene.onBeforeRender = () => hardware.showHoles();\nscene.onAfterRender = () => hardware.hideHoles();\nanimate();\n")
for name, sig in [('exportToOBJ', '()'), ('exportToFBX', '()')]:
    swap(M, f"function {name}{sig} {{\n", f"function {name}{sig} {{ return hardware.withHoles({name}Drilled); }}\nfunction {name}Drilled() {{\n")
swap(M, "function exportToGLB(objects = sceneObjects, fileName = `mi-modelo-3d-${Date.now()}`, motions = null) {\n",
 "function exportToGLB(...args) { return hardware.withHoles(() => exportToGLBDrilled(...args)); }\nfunction exportToGLBDrilled(objects = sceneObjects, fileName = `mi-modelo-3d-${Date.now()}`, motions = null) {\n")
# la tapita se mueve y se borra junto con su perno
swap(M, "function deleteEntries(ids) {\n", "function deleteEntries(ids) {\n  ids = ids.concat(hardware.capsOf(ids)); // la tapita se va con su perno\n")
swap(M, "  multiDrag = null;\n  if (multiSelectedIds.size < 2 || selectedId == null) return;\n",
 "  multiDrag = null;\n  if (selectedId == null) return;\n  const caps = hardware.capsOf(selectionIds()); // van con su perno\n  if (multiSelectedIds.size < 2 && !caps.length) return;\n")
swap(M, "    others: dropNested(selectionIds())\n", "    others: dropNested(selectionIds().concat(caps))\n")
swap('index.html', 'data-add="herraje-tapon">🔘 Tapón</button>', 'data-add="herraje-tapon">🔘 Tapita para perno</button>')
load('sw.js')
files['sw.js'][0], n = re.subn(r'editor3d-v(\d+)', lambda m: f'editor3d-v{int(m.group(1))+1}', files['sw.js'][0], count=1)
assert n == 1
for name, (text, crlf) in files.items():
    open(os.path.join(root, name), 'w', encoding='utf-8', newline='').write(text.replace('\n', '\r\n') if crlf else text)
print('OK', ', '.join(files))
