// Movimiento de camara fluido: giro y desplazamiento parejos aunque bajen los
// cuadros por segundo, zoom con la rueda repartido en varios cuadros (no a
// saltos) y aviso de "la camara se esta moviendo", para dibujar solo lo
// necesario mientras tanto.

const SUAVIDAD = 0.18;   // parte del movimiento pendiente que se aplica en cada cuadro de 1/60 s
const ZOOM_MS = 70;      // en cuanto tiempo se reparte casi todo un paso de rueda
const GIRO = 0.65;       // velocidad de giro (1 = la de antes)
const PAUSA_MS = 150;    // tras este rato quieta, se vuelve a dibujar todo
const PASO = 0.05;       // Ctrl+rueda: cada diente avanza esta parte del tamaño de la escena
const RAPIDO = 4;        // Ctrl+rueda en las vistas planas: zoom este número de veces más rápido

export function createSmoothNav({ orbit, canvas, tamano }) {
  let zoom = null;       // rueda pendiente: { clientX, clientY, deltaY }
  let avance = null;     // Ctrl+rueda pendiente: { dir, deltaY, paso, minimo }
  let antes = null;      // hora del cuadro anterior
  let pose = null, camaraAnterior = null, movidaEn = -Infinity;

  orbit.rotateSpeed = GIRO;

  const rueda = orbit._handleMouseWheel.bind(orbit);
  orbit._handleMouseWheel = e => {
    zoom = { clientX: e.clientX, clientY: e.clientY, deltaY: (zoom ? zoom.deltaY : 0) + e.deltaY };
  };

  // Ctrl+rueda en la vista 3D: la cámara camina hacia el puntero, junto con su
  // punto de giro, así que no se frena al acercarse y atraviesa la escena.
  canvas.addEventListener('wheel', e => {
    // Pellizco del panel táctil: llega como Ctrl+rueda con pasos chicos.
    if (!e.ctrlKey || Math.abs(e.deltaY) * (e.deltaMode === 1 ? 16 : 1) < 40) return;
    e.preventDefault(); // que el navegador no haga zoom de la página
    e.stopImmediatePropagation();
    if (!orbit.enabled) return;
    const deltaY = e.deltaY * (e.deltaMode === 1 ? 16 : 1);
    if (!orbit.object.isPerspectiveCamera) {
      orbit._handleMouseWheel({ clientX: e.clientX, clientY: e.clientY, deltaY: deltaY * RAPIDO });
      return;
    }
    orbit._updateZoomParameters(e.clientX, e.clientY); // deja la dirección del puntero
    orbit._performCursorZoom = false;
    const largo = Math.max(tamano() || 0, 400);
    avance = { dir: orbit._dollyDirection.clone(), deltaY: (avance ? avance.deltaY : 0) + deltaY, paso: largo * PASO, minimo: largo * 0.1 };
    zoom = null;
  }, { capture: true, passive: false });

  // Cuánto de lo pendiente toca en este cuadro.
  const porcion = (pendiente, dt) => {
    const parte = pendiente * (1 - Math.exp(-dt / ZOOM_MS * 2));
    return Math.abs(pendiente - parte) < 2 ? pendiente : parte;
  };

  function caminar(dt) {
    const parte = porcion(avance.deltaY, dt);
    const { dir, paso, minimo } = avance;
    avance.deltaY -= parte;
    if (!avance.deltaY) avance = null;
    const d = dir.clone().multiplyScalar(-parte / 100 * paso);
    const cam = orbit.object;
    cam.position.add(d);
    orbit.target.add(d);
    // El punto de giro no queda pegado a la cámara: girar y desplazar responden.
    const frente = orbit.target.clone().sub(cam.position);
    if (frente.length() < minimo) orbit.target.copy(cam.position).add(frente.setLength(minimo));
  }

  return {
    // Antes de orbit.update(), en cada cuadro.
    step() {
      const ahora = performance.now();
      const dt = Math.min(antes == null ? 16.7 : ahora - antes, 100);
      antes = ahora;
      orbit.dampingFactor = 1 - Math.pow(1 - SUAVIDAD, dt / 16.7);
      if (avance) caminar(dt);
      if (!zoom) return;
      const parte = porcion(zoom.deltaY, dt);
      const { clientX, clientY } = zoom;
      zoom.deltaY -= parte;
      if (!zoom.deltaY) zoom = null;
      rueda({ clientX, clientY, deltaY: parte });
    },
    // Al cambiar de camara: la rueda pendiente no pasa a la otra vista.
    stop() { zoom = null; avance = null; },
    // true mientras solo se esta moviendo esta camara.
    // vista: como esta repartida la pantalla. Si cambia, hay que dibujar todo.
    moving(cam, vista) {
      const p = [...cam.position.toArray(), ...cam.quaternion.toArray(), cam.zoom * 1000];
      const ahora = performance.now();
      const lienzo = canvas.width + 'x' + canvas.height + ' ' + vista;
      const misma = camaraAnterior === cam && pose.lienzo === lienzo;
      if (misma && p.some((v, i) => Math.abs(v - pose.p[i]) > 1e-4)) movidaEn = ahora;
      if (!misma) movidaEn = -Infinity;
      camaraAnterior = cam;
      pose = { p, lienzo };
      return ahora - movidaEn < PAUSA_MS;
    }
  };
}
