// Ordena los menus largos en grupos que se abren con un toque.
// No quita ni cambia ninguna funcion: solo mueve los botones ya creados (y ya
// conectados por main.js) adentro de su grupo. Un boton nuevo en "Agregar" cae
// solo en su grupo segun su data-add; si no calza en ninguno queda suelto abajo.

const ADD_GROUPS = [
  { id: 'formas', label: '🧊 Formas', test: k => /^(cube|sphere|cylinder|cone|plane|torus|capsule|pipe|pyramid|disc|platonic)$/.test(k) },
  { id: 'muebles', label: '🪵 Muebles', test: k => /^board-/.test(k) },
  { id: 'aberturas', label: '🚪 Puertas y ventanas', test: k => /^opening-/.test(k) },
  { id: 'herrajes', label: '🔩 Pernos y tapones', test: k => /perno|tornillo|tap[oó]n|herraje|screw|bolt|plug|dowel|tarugo/i.test(k) },
  { id: 'generadores', label: '🫧 Generadores', test: k => /^gen-/.test(k) },
  { id: 'telas', label: '🧵 Telas y cuerdas', test: k => /^(tela|cortina|cuerda)$/.test(k) },
  { id: 'curvas', label: '✒️ Curvas', test: k => /^spline-/.test(k) },
  { id: 'monos', label: '🐵 Monos', test: k => /^mono/.test(k) },
  { id: 'luces', label: '💡 Luces', test: k => /^light-/.test(k) },
];

const STORE_KEY = '3dpro-menu-grupo';

const style = document.createElement('style');
style.textContent = `
  .menu-group { display: flex; flex-direction: column; flex: 0 0 auto; }
  .menu-group-head { font-weight: 600; }
  .menu-group-head .menu-caret { margin-left: auto; padding-left: 14px; opacity: .55; font-size: 10px; transition: transform .12s ease; }
  .menu-group.open > .menu-group-head { background: rgba(255,255,255,0.07); }
  .menu-group.open > .menu-group-head .menu-caret { transform: rotate(90deg); }
  .menu-group-body { display: none; flex-direction: column; margin: 1px 0 3px 10px; padding-left: 4px; border-left: 2px solid #3f3f3f; }
  .menu-group.open > .menu-group-body { display: flex; }
  .dropdown-content > button, .dropdown-content .dropdown-divider, #quickAddMenu > * { flex-shrink: 0; }
  #addMenu .dropdown-content, #quickAddMenu { min-width: 215px; }
  @media (any-pointer: coarse) {
    .dropdown-content button, #quickAddMenu .qa-item { min-height: 34px; }
  }
`;
document.head.appendChild(style);

function divider() {
  const d = document.createElement('div');
  d.className = 'dropdown-divider';
  return d;
}

// Grupo plegable. Al abrir uno se cierran los demas del mismo menu.
function makeGroup(id, label, items, itemClass) {
  const group = document.createElement('div');
  group.className = 'menu-group';
  group.dataset.group = id;
  const head = document.createElement('button');
  head.type = 'button';
  head.className = 'menu-group-head' + (itemClass ? ' ' + itemClass : '');
  head.setAttribute('aria-expanded', 'false');
  const text = document.createElement('span');
  text.textContent = label;
  const caret = document.createElement('span');
  caret.className = 'menu-caret';
  caret.textContent = '▶';
  head.append(text, caret);
  const body = document.createElement('div');
  body.className = 'menu-group-body';
  body.append(...items);
  group.append(head, body);
  head.addEventListener('click', e => {
    e.stopPropagation(); // abrir un grupo no cierra el menu
    const open = !group.classList.contains('open');
    setOpen(group.parentElement, open ? id : null);
    if (open) group.scrollIntoView({ block: 'nearest' });
  });
  return group;
}

function setOpen(menu, id) {
  for (const g of menu.querySelectorAll(':scope > .menu-group')) {
    const open = g.dataset.group === id;
    g.classList.toggle('open', open);
    g.firstElementChild.setAttribute('aria-expanded', String(open));
  }
}

function remember(menu) {
  menu.addEventListener('click', e => {
    const group = e.target.closest('.menu-group');
    if (group && !e.target.closest('.menu-group-head')) {
      try { localStorage.setItem(STORE_KEY, group.dataset.group); } catch { /* sin almacenamiento */ }
    }
  }, true);
}

function lastGroup() {
  try { return localStorage.getItem(STORE_KEY) || 'formas'; } catch { return 'formas'; }
}

// --- Menu "Agregar" ---
function groupAddMenu() {
  const menu = document.querySelector('#addMenu .dropdown-content');
  if (!menu) return;
  const buttons = [...menu.querySelectorAll('button[data-add]')];
  const hidden = [...menu.querySelectorAll('input')];
  const used = new Set();
  const groups = [];
  for (const def of ADD_GROUPS) {
    const items = buttons.filter(b => !used.has(b) && def.test(b.dataset.add));
    if (!items.length) continue;
    items.forEach(b => used.add(b));
    groups.push(makeGroup(def.id, def.label, items));
  }
  const loose = buttons.filter(b => !used.has(b));
  menu.replaceChildren(...groups, ...(loose.length ? [divider(), ...loose] : []), ...hidden);
  remember(menu);
  document.querySelector('#addMenu .dropbtn').addEventListener('click', () => setOpen(menu, lastGroup()));
  document.querySelector('#addMenu .dropbtn').addEventListener('pointerenter', () => setOpen(menu, lastGroup()));
}

// --- Menu rapido (Shift+A): la misma lista y el mismo orden que "Agregar" ---
function mirrorQuickAdd() {
  const source = document.querySelector('#addMenu .dropdown-content');
  const quick = document.getElementById('quickAddMenu');
  if (!source || !quick) return;
  const header = quick.querySelector('.qa-header');

  const proxy = original => {
    const item = document.createElement('button');
    item.type = 'button';
    item.className = 'qa-item';
    item.dataset.qaAdd = original.dataset.add;
    item.textContent = original.textContent.trim();
    item.addEventListener('click', e => {
      e.stopPropagation();
      quick.classList.remove('open');
      original.click();
    });
    return item;
  };

  const nodes = [];
  for (const child of source.children) {
    if (child.classList.contains('menu-group')) {
      const label = child.firstElementChild.firstElementChild.textContent;
      const items = [...child.querySelectorAll('button[data-add]')].map(proxy);
      nodes.push(makeGroup(child.dataset.group, label, items, 'qa-item'));
    } else if (child.matches('button[data-add]')) {
      nodes.push(proxy(child));
    } else if (child.classList.contains('dropdown-divider')) {
      nodes.push(divider());
    }
  }
  quick.replaceChildren(...(header ? [header] : []), ...nodes);
  remember(quick);
  quick.addEventListener('click', e => e.stopPropagation());
  new MutationObserver(() => {
    const open = quick.classList.contains('open');
    if (open && !quick.dataset.wasOpen) setOpen(quick, lastGroup());
    quick.dataset.wasOpen = open ? '1' : '';
  }).observe(quick, { attributes: true, attributeFilter: ['class'] });
}

// --- Menu "Archivo": las cuatro exportaciones en un grupo ---
function groupFileMenu() {
  const menu = document.querySelector('#fileMenu .dropdown-content');
  if (!menu) return;
  const items = ['exportBtn', 'exportObjBtn', 'exportFbxBtn', 'exportSelFbxBtn', 'exportGlbBtn']
    .map(id => document.getElementById(id)).filter(Boolean);
  if (!items.length) return;
  const mark = document.createComment('exportar');
  menu.insertBefore(mark, items[0]);
  menu.replaceChild(makeGroup('exportar', '📤 Exportar', items), mark);
  document.querySelector('#fileMenu .dropbtn').addEventListener('click', () => setOpen(menu, null));
}

groupAddMenu();
mirrorQuickAdd();
groupFileMenu();
