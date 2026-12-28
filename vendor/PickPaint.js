import * as THREE from './three.module.js';

// PINTAR LA ELEGIDA: la pieza que tocas se ve naranja, como en Armar. Es una
// capa aparte que solo existe mientras se dibuja el visor: no cambia el
// material, ni sale en videos, renders, fotos o archivos exportados.
const SKIP = ['null', 'spline', 'camera', 'hair'];

export function createPickPaint(app) {
  let on = true;
  try { on = localStorage.getItem('3dpro-pintar-elegida') !== '0'; } catch { /* sin almacenamiento */ }

  const group = new THREE.Group();
  group.visible = false;
  group.userData.isEditorOverlay = true;
  app.scene.add(group);
  const fill = new THREE.MeshBasicMaterial({ color: 0xff8a00, transparent: true, opacity: 0.6, depthTest: false, depthWrite: false });
  const edge = new THREE.LineBasicMaterial({ color: 0xffd27a, transparent: true, depthTest: false });
  // Un Booleano se pinta solo donde se ve: encima de todo, el fondo y los
  // costados de sus huecos parecian cajas macizas tapando el corte.
  const boolFill = fill.clone(), boolEdge = edge.clone();
  boolFill.depthTest = boolEdge.depthTest = true;
  boolFill.opacity = 0.45;
  const marks = new Map(); // id -> malla pintada

  const button = document.createElement('button');
  button.className = 'vp-pill-btn' + (on ? ' active' : '');
  button.textContent = '🖍️ Marcar';
  button.title = 'Pintar de naranja la pieza elegida (apágalo para ver su color)';
  app.bar.appendChild(button);
  button.addEventListener('click', () => {
    on = !on;
    button.classList.toggle('active', on);
    try { localStorage.setItem('3dpro-pintar-elegida', on ? '1' : '0'); } catch { /* sin almacenamiento */ }
  });

  function drop(id) {
    const mark = marks.get(id);
    if (mark.userData.edges) mark.userData.edges.dispose();
    group.remove(mark);
    marks.delete(id);
  }

  function make(entry) {
    const geo = entry.mesh.geometry;
    const mark = new THREE.Mesh(geo, entry.boolOp ? boolFill : fill);
    mark.userData.bool = !!entry.boolOp;
    mark.matrixAutoUpdate = false;
    mark.renderOrder = 15; // bajo las flechas y los puntos
    mark.raycast = () => {};
    // con huesos la malla se dobla (los bordes quedarian atras) y con
    // demasiados triangulos calcularlos traba
    const triangles = (geo.index ? geo.index.count : geo.attributes.position.count) / 3;
    if (!entry._rig && triangles < 60000) {
      mark.userData.edges = new THREE.EdgesGeometry(geo, 30);
      const lines = new THREE.LineSegments(mark.userData.edges, entry.boolOp ? boolEdge : edge);
      lines.renderOrder = 15;
      lines.raycast = () => {};
      mark.add(lines);
    }
    mark.userData.version = geo.attributes.position.version;
    return mark;
  }

  return {
    // justo antes de dibujar el visor
    show() {
      const wanted = new Map();
      if (on && app.active()) {
        app.pieces().forEach((e) => {
          if (e.mesh.isMesh && e.mesh.geometry.attributes.position && !SKIP.includes(e.kind) && !app.isLight(e.kind) && !app.isHidden(e)) {
            wanted.set(e.id, e);
          }
        });
      }
      marks.forEach((mark, id) => {
        const e = wanted.get(id);
        // si la forma cambio se vuelve a armar (con huesos se mueve sola)
        if (!e || mark.geometry !== e.mesh.geometry || mark.userData.bool !== !!e.boolOp || (!e._rig && mark.userData.version !== e.mesh.geometry.attributes.position.version)) drop(id);
      });
      wanted.forEach((e, id) => {
        let mark = marks.get(id);
        if (!mark) {
          mark = make(e);
          marks.set(id, mark);
          group.add(mark);
        }
        e.mesh.updateWorldMatrix(true, false);
        mark.matrix.copy(e.mesh.matrixWorld);
        mark.matrixWorldNeedsUpdate = true;
      });
      group.visible = true;
    },
    // justo despues
    hide() { group.visible = false; }
  };
}
