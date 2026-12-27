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
swap('main.js', "  originalOf,\n  remove: (id) => removeSubtree(id),\n", "  originalOf,\n  reselect: (ids) => selectMany(ids),\n  remove: (id) => removeSubtree(id),\n")
load('sw.js')
files['sw.js'][0], n = re.subn(r'editor3d-v(\d+)', lambda m: f'editor3d-v{int(m.group(1))+1}', files['sw.js'][0], count=1)
assert n == 1
for name, (text, crlf) in files.items():
    open(os.path.join(root, name), 'w', encoding='utf-8', newline='').write(text.replace('\n', '\r\n') if crlf else text)
print('OK', ', '.join(files))
