// Flechitas y arrastre en todos los valores (como los campos de Cinema 4D):
// se mantiene apretado y se mueve hacia arriba para subir, hacia abajo para bajar.
// Un clic sin mover deja escribir el numero. Shift = x10, Alt = x0,1.
// A los deslizadores les agrega al lado su numero, con las mismas flechitas.
// Funciona solo con los campos que se crean despues (MutationObserver).

const PX_PER_STEP = 2;
const DRAG_START = 3;
const value = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');

const CSS = `
.stepper { display:inline-flex; align-items:stretch; min-width:0; height:24px; flex:none; overflow:hidden; border-radius:4px; }
.stepper > input { min-width:0; height:24px; box-sizing:border-box; cursor:ns-resize; touch-action:none; }
.stepper > input:focus { cursor:text; }
.axis-input-wrap > .stepper, .modal-field > .stepper { flex:1; display:flex; height:auto; overflow:visible; }
.axis-input-wrap > .stepper > input, .modal-field > .stepper > input { height:auto; }
.axis-input-wrap > .stepper .stepper-arrows, .modal-field > .stepper .stepper-arrows { height:auto !important; }
.modal-field > .stepper { flex:none; }
.modal-field > .stepper > input { flex:1; }
.stepper-arrows { display:flex !important; flex-direction:column !important; flex:none !important; width:14px !important; height:24px !important; margin:0 !important; padding:0 !important; gap:0 !important; }
.stepper-arrows button { flex:1 1 50% !important; width:100% !important; height:50% !important; min-height:0 !important; margin:0 !important; padding:0 !important; border:0 !important; border-left:1px solid #1c1c1c !important; background:#3a3a3a !important; color:#bdbdbd !important; font-size:6px !important; line-height:1 !important; font-weight:normal !important; border-radius:0 !important; display:flex !important; align-items:center !important; justify-content:center !important; cursor:ns-resize; touch-action:none; user-select:none; box-sizing:border-box !important; }
.stepper-arrows button:first-child { border-bottom:1px solid #1c1c1c !important; border-radius:0 3px 0 0 !important; }
.stepper-arrows button:last-child { border-radius:0 0 3px 0 !important; }
.stepper-arrows button:hover { background:#555 !important; color:#fff !important; }
.stepper:has(input:disabled) { opacity:.45; }
.stepper:has(input:disabled) * { cursor:default; }
.stepper-slider { display:flex; align-items:center; gap:6px; min-width:0; flex:1; }
.prop-row .stepper-slider { width:100%; }
.stepper-slider > input[type="range"] { flex:1; min-width:0; }
.stepper-slider .stepper > input { width:44px; height:24px; padding:2px 4px; background:#1b1b1b; border:1px solid #3c3c3c; border-radius:4px 0 0 4px; color:#e2e2e2; font-size:11px; text-align:right; }
body.stepper-dragging, body.stepper-dragging * { cursor:ns-resize !important; user-select:none !important; }
@media (pointer: coarse) { .stepper-arrows { width:18px !important; } .stepper-arrows button { font-size:8px !important; } }
`;

const decimals = n => (String(n).split('.')[1] || '').length;

// Las medidas en cm avanzan de a 0,1 (1 mm) en vez de 1 cm.
function stepOf(inp) {
  let step = parseFloat(inp.step) || 1;
  if (inp.dataset.len != null && document.getElementById('dimUnitLabel')?.textContent.trim() === 'cm') step /= 10;
  return step;
}

// Cuanto hay que mover el puntero por cada paso: los pasos grandes (5 grados,
// 10 mm) y los rangos cortos van mas despacio para poder apuntar bien.
function pxPerStep(inp) {
  const step = parseFloat(inp.step) || 1;
  const span = parseFloat(inp.max) - parseFloat(inp.min);
  if (span > 0) return Math.min(12, Math.max(PX_PER_STEP, 200 / (span / step)));
  return step >= 5 ? 6 : PX_PER_STEP;
}

function nudged(inp, from, steps, factor) {
  const step = stepOf(inp) * factor;
  let v = from + steps * step;
  const min = parseFloat(inp.min), max = parseFloat(inp.max);
  if (!Number.isNaN(min)) v = Math.max(v, inp.dataset.len != null ? Math.min(min, stepOf(inp)) : min);
  if (!Number.isNaN(max)) v = Math.min(v, max);
  return String(Number(v.toFixed(Math.min(6, Math.max(decimals(step), decimals(from))))));
}

const send = (el, type) => el.dispatchEvent(new Event(type, { bubbles: true }));

function setStepped(inp, v) {
  if (inp.value === v) return;
  inp.value = v;
  send(inp, 'input');
  send(inp, 'scrub'); // vista en vivo de los campos que solo escuchan 'change'
}

let dragging = false;

function startDrag(ev, inp, dir) {
  if (dragging || inp.disabled || inp.readOnly || ev.button > 0) return;
  ev.preventDefault();
  const el = ev.currentTarget;
  if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
  dragging = true;
  try { el.setPointerCapture(ev.pointerId); } catch (e) { /* puntero ya suelto */ }

  const first = inp.value;
  let from = parseFloat(first) || 0;
  let originY = ev.clientY;
  let moved = false, repeated = false, timer = null;
  const factorOf = e => (e.shiftKey ? 10 : e.altKey ? 0.1 : 1);
  let factor = factorOf(ev);

  if (dir) {
    const tick = delay => {
      timer = setTimeout(() => {
        repeated = true;
        setStepped(inp, nudged(inp, parseFloat(inp.value) || 0, dir, factor));
        tick(70);
      }, delay);
    };
    tick(400);
  }

  const move = e => {
    if (e.pointerId !== ev.pointerId) return;
    if (!moved) {
      if (Math.abs(e.clientY - originY) < DRAG_START) return;
      moved = true;
      clearTimeout(timer);
      from = parseFloat(inp.value) || 0;
      originY = e.clientY;
      document.body.classList.add('stepper-dragging');
    }
    if (factorOf(e) !== factor) { // cambiar Shift/Alt sigue desde el valor actual
      factor = factorOf(e);
      from = parseFloat(inp.value) || 0;
      originY = e.clientY;
    }
    setStepped(inp, nudged(inp, from, Math.round((originY - e.clientY) / pxPerStep(inp)), factor));
  };

  const end = e => {
    if (e.pointerId !== ev.pointerId) return;
    el.removeEventListener('pointermove', move);
    el.removeEventListener('pointerup', end);
    el.removeEventListener('pointercancel', end);
    clearTimeout(timer);
    dragging = false;
    document.body.classList.remove('stepper-dragging');
    if (e.type === 'pointerup' && !moved && !repeated) {
      if (dir) setStepped(inp, nudged(inp, from, dir, factor));
      else { inp.focus(); inp.select(); return; }
    }
    if (inp.value !== first) send(inp, 'change'); // un solo paso de Deshacer
  };

  el.addEventListener('pointermove', move);
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
}

function addArrows(inp) {
  const wrap = document.createElement('span');
  wrap.className = 'stepper';
  inp.before(wrap);
  wrap.appendChild(inp);
  const arrows = document.createElement('span');
  arrows.className = 'stepper-arrows';
  [1, -1].forEach(dir => {
    const b = document.createElement('button');
    b.type = 'button';
    b.tabIndex = -1;
    b.textContent = dir > 0 ? '▲' : '▼';
    b.setAttribute('aria-label', dir > 0 ? 'Subir' : 'Bajar');
    b.addEventListener('pointerdown', e => startDrag(e, inp, dir));
    arrows.appendChild(b);
  });
  wrap.appendChild(arrows);
  // Ya enfocado se escribe y selecciona como siempre
  inp.addEventListener('pointerdown', e => { if (document.activeElement !== inp) startDrag(e, inp, 0); });
  return wrap;
}

function addNumber(range) {
  const box = document.createElement('div');
  box.className = 'stepper-slider';
  range.before(box);
  box.appendChild(range);
  const num = document.createElement('input');
  num.type = 'number';
  num.dataset.stepper = 'own';
  num.setAttribute('aria-label', 'Valor');
  box.appendChild(num);
  addArrows(num);

  const sync = () => {
    num.min = range.min;
    num.max = range.max;
    num.step = range.step;
    num.disabled = range.disabled;
    if (document.activeElement !== num) num.value = value.get.call(range);
  };
  // El programa tambien cambia el deslizador por codigo (al elegir otra pieza)
  Object.defineProperty(range, 'value', {
    configurable: true,
    get() { return value.get.call(this); },
    set(v) { value.set.call(this, v); sync(); }
  });
  range.addEventListener('input', sync);
  new MutationObserver(sync).observe(range, { attributes: true });

  const apply = type => {
    if (num.value === '') return;
    range.value = num.value;
    send(range, type);
  };
  num.addEventListener('scrub', () => apply('input'));
  num.addEventListener('input', e => e.stopPropagation());
  // Al escribir a mano se aplica al terminar, no con cada tecla
  let typed = false;
  num.addEventListener('keydown', e => { typed = true; if (e.key === 'Enter') num.blur(); });
  num.addEventListener('change', e => {
    e.stopPropagation();
    if (typed) apply('input');
    typed = false;
    apply('change');
    num.value = range.value;
  });
  sync();
}

function enhance(root) {
  const list = root.matches?.('input') ? [root] : root.querySelectorAll?.('input') || [];
  list.forEach(inp => {
    if (inp.dataset.stepper === 'done') return;
    if (inp.type === 'range') {
      if (inp.dataset.nobox != null) return;
      inp.dataset.stepper = 'done';
      addNumber(inp);
    } else if (inp.type === 'number' && !inp.dataset.stepper) {
      inp.dataset.stepper = 'done';
      addArrows(inp);
    }
  });
}

export function initValueSteppers() {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  enhance(document.body);
  new MutationObserver(muts => muts.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) enhance(n); })))
    .observe(document.body, { childList: true, subtree: true });
}
