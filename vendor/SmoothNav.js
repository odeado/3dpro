// Movimiento de camara fluido: giro y desplazamiento parejos aunque bajen los
// cuadros por segundo, zoom con la rueda repartido en varios cuadros (no a
// saltos) y aviso de "la camara se esta moviendo", para dibujar solo lo
// necesario mientras tanto.

const SUAVIDAD = 0.18;   // parte del movimiento pendiente que se aplica en cada cuadro de 1/60 s
const ZOOM_MS = 70;      // en cuanto tiempo se reparte casi todo un paso de rueda
const GIRO = 0.65;       // velocidad de giro (1 = la de antes)
const PAUSA_MS = 150;    // tras este rato quieta, se vuelve a dibujar todo

export function createSmoothNav({ orbit, canvas }) {
  let zoom = null;       // rueda pendiente: { clientX, clientY, deltaY }
  let antes = null;      // hora del cuadro anterior
  let pose = null, camaraAnterior = null, movidaEn = -Infinity;

  orbit.rotateSpeed = GIRO;

  const rueda = orbit._handleMouseWheel.bind(orbit);
  orbit._handleMouseWheel = e => {
    zoom = { clientX: e.clientX, clientY: e.clientY, deltaY: (zoom ? zoom.deltaY : 0) + e.deltaY };
  };

  return {
    // Antes de orbit.update(), en cada cuadro.
    step() {
      const ahora = performance.now();
      const dt = Math.min(antes == null ? 16.7 : ahora - antes, 100);
      antes = ahora;
      orbit.dampingFactor = 1 - Math.pow(1 - SUAVIDAD, dt / 16.7);
      if (!zoom) return;
      let parte = zoom.deltaY * (1 - Math.exp(-dt / ZOOM_MS * 2));
      if (Math.abs(zoom.deltaY - parte) < 2) parte = zoom.deltaY;
      const { clientX, clientY } = zoom;
      zoom.deltaY -= parte;
      if (!zoom.deltaY) zoom = null;
      rueda({ clientX, clientY, deltaY: parte });
    },
    // Al cambiar de camara: la rueda pendiente no pasa a la otra vista.
    stop() { zoom = null; },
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
