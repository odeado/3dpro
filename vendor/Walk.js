// Modo Caminar: la vista 3D a la altura de una persona. Flechas o WASD para
// avanzar, arrastrar para mirar, Shift para ir rapido, Q/E para la altura y
// Esc para salir. En la tablet, con los botones y el dedo.
// Apagado no escucha ningun atajo.

const MIRAR = 0.004;      // radianes por pixel arrastrado
const LENTE = 70;         // angulo de la camara al caminar
const TECLAS = {
  KeyW: 'adelante', ArrowUp: 'adelante', KeyS: 'atras', ArrowDown: 'atras',
  KeyA: 'izquierda', ArrowLeft: 'izquierda', KeyD: 'derecha', ArrowRight: 'derecha',
  KeyE: 'subir', KeyQ: 'bajar', ShiftLeft: 'rapido', ShiftRight: 'rapido'
};

const CSS = `
#walkShield { position:absolute; inset:0; z-index:28; display:none; touch-action:none; cursor:grab; }
#walkPanel { position:absolute; inset:0; z-index:30; display:none; pointer-events:none; color:#eee; font-size:12px; }
#walkPanel button { pointer-events:auto; min-width:46px; min-height:46px; background:rgba(30,30,30,.82); color:#eee;
  border:1px solid rgba(255,255,255,.2); border-radius:8px; font-size:16px; cursor:pointer; touch-action:none;
  user-select:none; -webkit-user-select:none; -webkit-touch-callout:none; }
#walkPanel button.on { background:var(--accent); color:#fff; }
#walkPanel .pad { position:absolute; display:grid; gap:5px; bottom:12px; }
#walkPanel .mover { left:12px; grid-template-columns:repeat(3, 46px); }
#walkPanel .alto { right:12px; grid-template-columns:auto; }
#walkPanel .salir { position:absolute; top:10px; right:10px; padding:0 14px; font-size:13px; }
#walkPanel .ayuda { position:absolute; top:10px; left:10px; max-width:calc(100% - 130px); padding:7px 10px;
  background:rgba(30,30,30,.75); border-radius:7px; }
#canvasWrap.walking > *:not(canvas):not(#walkPanel):not(#walkShield) { visibility:hidden !important; }
`;

export function createWalk(app) {
  const { THREE, wrap, orbit, camera } = app;
  let activo = false, antes = 0, yaw = 0, pitch = 0, alto = 160, ojos = 0, lente = 50, solidos = [], arrastre = null;
  const apretado = new Map(); // accion -> de donde viene (teclas y botones)
  const rayo = new THREE.Raycaster();
  const ABAJO = new THREE.Vector3(0, -1, 0);

  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const shield = document.createElement('div');
  shield.id = 'walkShield';
  const panel = document.createElement('div');
  panel.id = 'walkPanel';
  panel.innerHTML = `
    <div class="ayuda">Flechas o WASD: caminar · Arrastra: mirar · Shift: rápido · Q / E: altura · Esc: salir</div>
    <button class="salir">✕ Salir</button>
    <div class="pad mover">
      <span></span><button data-k="adelante">▲</button><span></span>
      <button data-k="izquierda">◀</button><button data-k="atras">▼</button><button data-k="derecha">▶</button>
      <button data-r style="grid-column:1 / -1">Rápido</button>
    </div>
    <div class="pad alto"><button data-k="subir" title="Subir la mirada (E)">⤒</button><button data-k="bajar" title="Bajar la mirada (Q)">⤓</button></div>`;
  wrap.appendChild(shield);
  wrap.appendChild(panel);
  // que tocar aqui no mueva la camara ni elija piezas detras
  [shield, panel].forEach(el => ['pointerdown', 'pointerup', 'click', 'dblclick', 'contextmenu', 'wheel'].forEach(n =>
    el.addEventListener(n, e => e.stopPropagation())));

  const boton = document.createElement('button');
  boton.className = 'vp-pill-btn';
  boton.id = 'walkBtn';
  boton.textContent = 'Caminar';
  boton.title = 'Recorrer la escena a pie';
  app.bar.appendChild(boton);

  const pulsa = (k, origen) => { if (!apretado.has(k)) apretado.set(k, new Set()); apretado.get(k).add(origen); };
  const suelta = (k, origen) => { const s = apretado.get(k); if (s && s.delete(origen) && !s.size) apretado.delete(k); };

  panel.querySelectorAll('[data-k]').forEach(b => {
    b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); pulsa(b.dataset.k, 'b' + e.pointerId); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => b.addEventListener(n, e => suelta(b.dataset.k, 'b' + e.pointerId)));
  });
  const rapido = panel.querySelector('[data-r]');
  rapido.addEventListener('click', () => {
    if (rapido.classList.toggle('on')) pulsa('rapido', 'boton'); else suelta('rapido', 'boton');
  });
  panel.querySelector('.salir').addEventListener('click', () => salir());

  shield.addEventListener('pointerdown', e => {
    if (arrastre) return;
    e.preventDefault();
    shield.setPointerCapture(e.pointerId);
    arrastre = { id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  shield.addEventListener('pointermove', e => {
    if (!arrastre || e.pointerId !== arrastre.id) return;
    // se arrastra la escena, como en una foto panoramica
    yaw += (e.clientX - arrastre.x) * MIRAR;
    pitch = Math.max(-1.4, Math.min(1.4, pitch + (e.clientY - arrastre.y) * MIRAR));
    arrastre.x = e.clientX; arrastre.y = e.clientY;
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n =>
    shield.addEventListener(n, e => { if (arrastre && e.pointerId === arrastre.id) arrastre = null; }));
  shield.addEventListener('wheel', e => {
    e.preventDefault();
    avanzar(-e.deltaY / 100 * alto * 0.5, 0);
  }, { passive: false });

  addEventListener('keydown', e => {
    if (!activo || e.ctrlKey || e.metaKey || /^F\d+$/.test(e.key)) return; // F5, Ctrl+F5, etc.
    e.preventDefault();
    e.stopImmediatePropagation(); // los atajos de editar no actuan mientras se camina
    if (e.code === 'Escape') salir();
    else if (TECLAS[e.code]) pulsa(TECLAS[e.code], e.code);
  }, { capture: true });
  addEventListener('keyup', e => { if (TECLAS[e.code]) suelta(TECLAS[e.code], e.code); }, { capture: true });
  addEventListener('blur', () => { apretado.clear(); rapido.classList.remove('on'); });

  // Las caras de arriba que hay bajo (x, z), mirando desde la altura y.
  function pisos(x, y, z) {
    rayo.set(new THREE.Vector3(x, y, z), ABAJO);
    return rayo.intersectObjects(solidos, false).map(h => h.point.y);
  }

  function avanzar(frente, lado) {
    const p = camera.position;
    p.x += -Math.sin(yaw) * frente + Math.cos(yaw) * lado;
    p.z += -Math.cos(yaw) * frente - Math.sin(yaw) * lado;
    // Sigue el piso: sube escalones bajos (no las sillas) y baja desniveles.
    const piso = ojos - alto;
    const y = pisos(p.x, piso + alto * 0.22, p.z)[0];
    if (y != null && piso - y < alto * 1.5) ojos = y + alto;
  }

  function mira() {
    camera.rotation.set(pitch, yaw, 0, 'YXZ');
    // OrbitControls sigue corriendo: se le deja el punto de giro delante.
    orbit.target.set(0, 0, -1).applyQuaternion(camera.quaternion).multiplyScalar(alto * 3).add(camera.position);
  }

  function entrar() {
    app.begin(); // vista 3D sola, sin nada elegido
    const caja = app.sceneBox();
    if (caja.isEmpty()) return app.showToast('No hay nada que recorrer todavía.', 'error');
    const t = caja.getSize(new THREE.Vector3());
    const ancho = Math.max(t.x, t.z);
    // Una sala es ancha y baja. Si esta en cm, una persona mira a 160; en mm, a 1600.
    const base = ancho > 4000 || !(ancho > 1000 && t.y < ancho * 0.45) ? 1600 : 160;
    alto = base * (Number(localStorage.getItem('3dpro-caminar-altura')) || 1);
    solidos = app.solids();
    const dir = camera.getWorldDirection(new THREE.Vector3());
    yaw = Math.atan2(-dir.x, -dir.z);
    pitch = 0;
    // Parte donde se estaba mirando, en el piso mas bajo que tenga aire encima.
    const en = orbit.target.clone();
    const centro = caja.getCenter(new THREE.Vector3());
    if (en.x < caja.min.x || en.x > caja.max.x || en.z < caja.min.z || en.z > caja.max.z) en.copy(centro);
    const caras = pisos(en.x, caja.max.y + 1, en.z).sort((a, b) => a - b);
    const libre = caras.find((y, i) => i === caras.length - 1 || caras[i + 1] - y > alto * 1.1);
    ojos = (libre != null ? libre : Math.max(0, caja.min.y)) + alto;
    lente = camera.fov;
    camera.fov = LENTE;
    camera.updateProjectionMatrix();
    camera.position.set(en.x, ojos, en.z);
    orbit.enabled = false;
    activo = true;
    antes = performance.now();
    apretado.clear();
    rapido.classList.remove('on');
    document.activeElement?.blur?.();
    wrap.classList.add('walking');
    shield.style.display = panel.style.display = 'block';
    mira();
  }

  function salir() {
    if (!activo) return;
    activo = false;
    arrastre = null;
    apretado.clear();
    camera.fov = lente;
    camera.updateProjectionMatrix();
    orbit.enabled = true; // se sigue editando desde donde se llego
    wrap.classList.remove('walking');
    shield.style.display = panel.style.display = 'none';
  }

  boton.addEventListener('click', e => { e.stopPropagation(); entrar(); });

  return {
    get active() { return activo; },
    exit: salir,
    // En cada cuadro: mueve la camara y la devuelve, o null si no se camina.
    frame() {
      if (!activo) return null;
      if (!app.stillValid()) { salir(); return null; }
      const ahora = performance.now();
      const dt = Math.min(ahora - antes, 100) / 1000;
      antes = ahora;
      const eje = (a, b) => (apretado.has(a) ? 1 : 0) - (apretado.has(b) ? 1 : 0);
      const sube = eje('subir', 'bajar');
      if (sube) {
        const nuevo = Math.max(alto * 0.2, alto * (1 + sube * dt));
        ojos += nuevo - alto;
        const antesDe = Number(localStorage.getItem('3dpro-caminar-altura')) || 1;
        localStorage.setItem('3dpro-caminar-altura', antesDe * nuevo / alto);
        alto = nuevo;
      }
      const frente = eje('adelante', 'atras'), lado = eje('derecha', 'izquierda');
      if (frente || lado) {
        // algo mas rapido que caminando de verdad, para no desesperar
        const paso = alto * 1.2 * (apretado.has('rapido') ? 3 : 1) * dt / Math.hypot(frente, lado);
        avanzar(frente * paso, lado * paso);
      }
      // los escalones se suben suave
      camera.position.y += (ojos - camera.position.y) * Math.min(1, dt * 12);
      mira();
      return camera;
    }
  };
}
