import * as THREE from 'three';
import { Reflector } from './three-addons/Reflector.js';

/**
 * SceneAtmosphereFX.js — Herramientas generales de atmósfera y VFX para 3DPro:
 *  - Niebla atmosférica real (FogExp2) con color y densidad
 *  - Piso espejo en tiempo real (THREE.Reflector) + tinte oscuro
 *  - Generador de Rayo Eléctrico animado (movible, rotable, escalable y clonable)
 */

export function initSceneAtmosphereFX(scene, opts = {}) {
  let fogEnabled = false;
  let fogColor = '#1c3140';
  let fogDensity = 0.0008;

  let mirrorGroup = null;
  let reflector = null;
  let tintMesh = null;
  let mirrorEnabled = false;
  let mirrorTintOpacity = 0.45;

  function applyFog() {
    if (fogEnabled) {
      scene.fog = new THREE.FogExp2(fogColor, Math.max(0.00005, Math.min(0.01, fogDensity)));
    } else {
      scene.fog = null;
    }
  }

  function ensureMirror() {
    if (mirrorGroup) return;
    mirrorGroup = new THREE.Group();
    mirrorGroup.name = '__SceneFloorMirror__';
    mirrorGroup.userData.isEditorOverlay = true;

    const geo = new THREE.PlaneGeometry(4000, 4000);
    reflector = new Reflector(geo, {
      clipBias: 0.003,
      textureWidth: 1024,
      textureHeight: 1024,
      color: 0xb8d4e8
    });
    reflector.rotation.x = -Math.PI / 2;
    reflector.position.y = -0.25;
    reflector.userData.isEditorOverlay = true;
    mirrorGroup.add(reflector);

    tintMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(4000, 4000),
      new THREE.MeshBasicMaterial({
        color: 0x0a131c,
        transparent: true,
        opacity: mirrorTintOpacity,
        depthWrite: false
      })
    );
    tintMesh.rotation.x = -Math.PI / 2;
    tintMesh.position.y = -0.18;
    tintMesh.userData.isEditorOverlay = true;
    mirrorGroup.add(tintMesh);

    mirrorGroup.visible = false;
    scene.add(mirrorGroup);
  }

  function applyMirror() {
    if (mirrorEnabled) {
      ensureMirror();
      mirrorGroup.visible = true;
      if (tintMesh && tintMesh.material) tintMesh.material.opacity = Math.max(0, Math.min(0.92, mirrorTintOpacity));
      if (opts.grid) opts.grid.position.y = 0.05;
    } else if (mirrorGroup) {
      mirrorGroup.visible = false;
      if (opts.grid) opts.grid.position.y = 0;
    }
  }

  return {
    setFog(enabled, colorHex, density) {
      if (enabled != null) fogEnabled = !!enabled;
      if (colorHex) fogColor = colorHex;
      if (density != null && Number.isFinite(density)) fogDensity = density;
      applyFog();
    },
    getFogState: () => ({ enabled: fogEnabled, color: fogColor, density: fogDensity }),
    setFloorMirror(enabled, tintOpacity) {
      if (enabled != null) mirrorEnabled = !!enabled;
      if (tintOpacity != null && Number.isFinite(tintOpacity)) mirrorTintOpacity = tintOpacity;
      applyMirror();
    },
    isMirrorEnabled: () => mirrorEnabled
  };
}

/**
 * Controlador de "Camino Infinito" (bucle seamless de cámara para cualquier
 * escena construida con Clonador Lineal).
 */
export function initInfiniteLoopController(getCamera, orbit) {
  let enabled = false;
  let axis = '-z';
  let span = 360;
  let speed = 140;
  let clock = 0;
  let originPos = null;
  let originTarget = null;
  let lastFrame = 0;

  function applyOffset(dist) {
    const cam = getCamera();
    if (!cam || !originPos || !originTarget) return;
    const dx = axis === '+x' ? dist : axis === '-x' ? -dist : 0;
    const dz = axis === '+z' ? dist : axis === '-z' ? -dist : 0;
    cam.position.set(originPos.x + dx, originPos.y, originPos.z + dz);
    if (orbit) {
      orbit.target.set(originTarget.x + dx, originTarget.y, originTarget.z + dz);
      orbit.update();
    }
  }

  return {
    setConfig(cfg = {}) {
      if (cfg.axis) axis = cfg.axis;
      if (cfg.span != null && Number.isFinite(cfg.span) && cfg.span > 1) span = cfg.span;
      if (cfg.speed != null && Number.isFinite(cfg.speed)) speed = cfg.speed;
      if (cfg.enabled != null) {
        const next = !!cfg.enabled;
        if (next && !enabled) {
          const cam = getCamera();
          if (cam) originPos = cam.position.clone();
          if (orbit) originTarget = orbit.target.clone();
          clock = 0;
          lastFrame = performance.now();
        } else if (!next && enabled) {
          applyOffset(0);
          originPos = null;
          originTarget = null;
        }
        enabled = next;
      }
    },
    isEnabled: () => enabled,
    tick() {
      if (!enabled) return;
      const now = performance.now();
      const dt = Math.min(0.1, (now - lastFrame) * 0.001);
      lastFrame = now;
      clock += dt;
      const dist = ((clock * speed) % span + span) % span;
      applyOffset(dist);
    }
  };
}

const _plasmaSegGeo = new THREE.CylinderGeometry(1, 1, 1, 10, 1);
const _plasmaJointGeo = new THREE.SphereGeometry(1, 10, 8);
const _plasmaUpY = new THREE.Vector3(0, 1, 0);
const _pA = new THREE.Vector3();
const _pB = new THREE.Vector3();
const _pDir = new THREE.Vector3();
const _pMid = new THREE.Vector3();

/**
 * Crea un objeto Rayo Eléctrico animado seleccionable en la escena
 * usando segmentos cilíndricos de plasma con uniones redondeadas.
 */
export function buildLightningObject(colorHex = 0x52ecff, length = 360, segments = 18) {
  const grp = new THREE.Group();

  const coreMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.98
  });
  const haloMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.28,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });

  const segs = [];
  for (let i = 0; i < segments; i++) {
    const glow = new THREE.Mesh(_plasmaSegGeo, haloMat);
    const core = new THREE.Mesh(_plasmaSegGeo, coreMat);
    grp.add(glow);
    grp.add(core);
    segs.push({ core, glow });
  }

  const joints = [];
  for (let i = 0; i <= segments; i++) {
    const jg = new THREE.Mesh(_plasmaJointGeo, haloMat);
    const jc = new THREE.Mesh(_plasmaJointGeo, coreMat);
    grp.add(jg);
    grp.add(jc);
    joints.push({ core: jc, glow: jg });
  }

  // Esferas de chispa en los extremos
  const sparkMat = new THREE.MeshBasicMaterial({
    color: 0xeaffff,
    blending: THREE.AdditiveBlending,
    transparent: true,
    opacity: 0.9,
    depthWrite: false
  });
  const sL = new THREE.Mesh(new THREE.SphereGeometry(8, 10, 10), sparkMat);
  sL.position.set(-length * 0.5, 0, 0);
  const sR = new THREE.Mesh(new THREE.SphereGeometry(8, 10, 10), sparkMat);
  sR.position.set(length * 0.5, 0, 0);
  grp.add(sL);
  grp.add(sR);

  // Cilindro invisible para seleccionar y arrastrar fácilmente con el mouse/dedo
  const pickGeo = new THREE.CylinderGeometry(18, 18, length, 8);
  pickGeo.rotateZ(Math.PI / 2);
  const pickMat = new THREE.MeshBasicMaterial({ visible: false });
  const pickMesh = new THREE.Mesh(pickGeo, pickMat);
  grp.add(pickMesh);

  grp.userData.lightning = {
    segs,
    joints,
    length,
    segments,
    coreRadius: 2.0,
    haloRadius: 6.2,
    pts: new Float32Array((segments + 1) * 3),
    phase: Math.random() * 100
  };

  jitterLightningNode(grp, 0);
  return { node: grp, pickMesh };
}

export function jitterLightningNode(node, t) {
  const data = node && node.userData && node.userData.lightning;
  if (!data || !data.segs) return;
  const pts = data.pts;
  const half = data.length * 0.5;
  const cR = data.coreRadius || 2.0;
  const hR = data.haloRadius || 6.2;
  for (let i = 0; i <= data.segments; i++) {
    const u = i / data.segments;
    const x = -half + data.length * u;
    const env = Math.sin(u * Math.PI);
    const j1 = (Math.sin(t * 26 + i * 2.1 + data.phase) * 0.5 + (Math.random() - 0.5) * 0.9) * 30 * env;
    const j2 = (Math.cos(t * 20 + i * 1.7 + data.phase) * 0.5 + (Math.random() - 0.5) * 0.8) * 16 * env;
    pts[i * 3] = x;
    pts[i * 3 + 1] = j1;
    pts[i * 3 + 2] = j2;
    if (data.joints && data.joints[i]) {
      data.joints[i].core.position.set(x, j1, j2);
      data.joints[i].core.scale.setScalar(cR);
      data.joints[i].glow.position.set(x, j1, j2);
      data.joints[i].glow.scale.setScalar(hR);
    }
  }
  for (let i = 0; i < data.segments; i++) {
    _pA.set(pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2]);
    _pB.set(pts[(i + 1) * 3], pts[(i + 1) * 3 + 1], pts[(i + 1) * 3 + 2]);
    _pDir.subVectors(_pB, _pA);
    const len = _pDir.length();
    if (len < 0.001) continue;
    _pMid.addVectors(_pA, _pB).multiplyScalar(0.5);
    const seg = data.segs[i];
    seg.core.position.copy(_pMid);
    seg.glow.position.copy(_pMid);
    _pDir.multiplyScalar(1 / len);
    seg.core.quaternion.setFromUnitVectors(_plasmaUpY, _pDir);
    seg.glow.quaternion.copy(seg.core.quaternion);
    seg.core.scale.set(cR, len, cR);
    seg.glow.scale.set(hR, len, hR);
  }
}

let _lastBoltTick = 0;
export function tickAllLightning(sceneObjects, timeSec) {
  if (timeSec - _lastBoltTick < 0.055) return;
  _lastBoltTick = timeSec;
  sceneObjects.forEach(entry => {
    if (entry && entry.kind === 'lightning' && entry.visible && entry.mesh) {
      jitterLightningNode(entry.mesh, timeSec);
    }
  });
}
