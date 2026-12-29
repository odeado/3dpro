import * as THREE from './three.module.js';

/**
 * NeonTunnelDemo.js — Versión cinematográfica con sliders en vivo:
 *  - Rayos eléctricos hechos con segmentos de tubo grueso (plasma real, no 1 px)
 *  - Fondo luminoso de niebla cian (sin cuadrado negro al final del pasillo)
 *  - Halos suaves feathered (sprites aditivos, sin bordes duros de cilindro)
 *  - Luces de color cian/rojo bañando piso espejo, columnas y bases cromadas
 *  - Control en vivo: Brillo/Calor, Niebla, Grosor/Intensidad de rayos, Velocidad y Piso
 */

function createSoftGlowTex(stops) {
  const cv = document.createElement('canvas');
  cv.width = 128;
  cv.height = 128;
  const cx = cv.getContext('2d');
  const g = cx.createRadialGradient(64, 64, 2, 64, 64, 64);
  stops.forEach(([pos, col]) => g.addColorStop(pos, col));
  cx.fillStyle = g;
  cx.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function createBackdropTex() {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 256;
  const cx = cv.getContext('2d');
  const g = cx.createRadialGradient(128, 150, 8, 128, 140, 150);
  g.addColorStop(0, '#c8f8ff');
  g.addColorStop(0.28, '#5eb2c9');
  g.addColorStop(0.65, '#224658');
  g.addColorStop(1, '#0d1924');
  cx.fillStyle = g;
  cx.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeLaserBeam(p1, p2, coreR, haloR, coreCol, haloCol, haloList) {
  const grp = new THREE.Group();
  const dir = new THREE.Vector3().subVectors(p2, p1);
  const len = dir.length();
  const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());

  const core = new THREE.Mesh(
    new THREE.CylinderGeometry(coreR, coreR, len, 10, 1),
    new THREE.MeshBasicMaterial({ color: coreCol })
  );
  core.position.copy(mid);
  core.quaternion.copy(quat);
  grp.add(core);

  const innerHaloMat = new THREE.MeshBasicMaterial({
    color: haloCol,
    transparent: true,
    opacity: 0.38,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const innerHalo = new THREE.Mesh(new THREE.CylinderGeometry(haloR * 0.55, haloR * 0.55, len, 10, 1), innerHaloMat);
  innerHalo.position.copy(mid);
  innerHalo.quaternion.copy(quat);
  grp.add(innerHalo);

  const outerHaloMat = new THREE.MeshBasicMaterial({
    color: haloCol,
    transparent: true,
    opacity: 0.14,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const outerHalo = new THREE.Mesh(new THREE.CylinderGeometry(haloR * 1.4, haloR * 1.4, len, 10, 1), outerHaloMat);
  outerHalo.position.copy(mid);
  outerHalo.quaternion.copy(quat);
  grp.add(outerHalo);

  if (haloList) {
    haloList.push({ mat: innerHaloMat, baseOp: 0.38 });
    haloList.push({ mat: outerHaloMat, baseOp: 0.14 });
  }
  return grp;
}

const _segGeo = new THREE.CylinderGeometry(1, 1, 1, 10, 1);
const _jointGeo = new THREE.SphereGeometry(1, 10, 8);
const _upY = new THREE.Vector3(0, 1, 0);

function createPlasmaArc(xLeft, xRight, y, z, segments = 14) {
  const grp = new THREE.Group();
  const coreMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.98 });
  const glowMat = new THREE.MeshBasicMaterial({
    color: 0x5aefff,
    transparent: true,
    opacity: 0.28,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });

  const segs = [];
  for (let i = 0; i < segments; i++) {
    const core = new THREE.Mesh(_segGeo, coreMat);
    const glow = new THREE.Mesh(_segGeo, glowMat);
    grp.add(glow);
    grp.add(core);
    segs.push({ core, glow });
  }

  const joints = [];
  for (let i = 0; i <= segments; i++) {
    const jc = new THREE.Mesh(_jointGeo, coreMat);
    const jg = new THREE.Mesh(_jointGeo, glowMat);
    grp.add(jg);
    grp.add(jc);
    joints.push({ core: jc, glow: jg });
  }

  const sparkMat = new THREE.MeshBasicMaterial({
    color: 0xeaffff,
    blending: THREE.AdditiveBlending,
    transparent: true,
    opacity: 0.9,
    depthWrite: false
  });
  [xLeft, xRight].forEach(ex => {
    const s = new THREE.Mesh(new THREE.SphereGeometry(9, 10, 10), sparkMat);
    s.position.set(ex, y, z);
    grp.add(s);
  });

  const pts = [];
  for (let i = 0; i <= segments; i++) pts.push(new THREE.Vector3());

  return { grp, segs, joints, pts, coreMat, glowMat, xLeft, xRight, y, z, segments, phase: Math.random() * 100 };
}

function updatePlasmaArc(arc, t, thickness, intensity) {
  const span = arc.xRight - arc.xLeft;
  const rCore = Math.max(0.6, thickness * 0.52);
  const rGlow = Math.max(1.8, thickness * 1.65);
  const amp = 26 * (0.45 + 0.55 * intensity);

  for (let i = 0; i <= arc.segments; i++) {
    const u = i / arc.segments;
    const env = Math.sin(u * Math.PI);
    const j1 = (Math.sin(t * 28 + i * 2.3 + arc.phase) * 0.45 + (Math.random() - 0.5) * 1.1) * amp * env;
    const j2 = (Math.cos(t * 21 + i * 1.8 + arc.phase) * 0.45 + (Math.random() - 0.5) * 0.9) * (amp * 0.55) * env;
    arc.pts[i].set(arc.xLeft + span * u, arc.y + j1, arc.z + j2);
    if (arc.joints && arc.joints[i]) {
      arc.joints[i].core.position.copy(arc.pts[i]);
      arc.joints[i].core.scale.setScalar(rCore);
      arc.joints[i].glow.position.copy(arc.pts[i]);
      arc.joints[i].glow.scale.setScalar(rGlow);
    }
  }

  const dir = new THREE.Vector3();
  const mid = new THREE.Vector3();
  for (let i = 0; i < arc.segments; i++) {
    const a = arc.pts[i];
    const b = arc.pts[i + 1];
    dir.subVectors(b, a);
    const len = Math.max(0.5, dir.length());
    mid.addVectors(a, b).multiplyScalar(0.5);
    const s = arc.segs[i];
    s.core.position.copy(mid);
    s.core.scale.set(rCore, len, rCore);
    s.core.quaternion.setFromUnitVectors(_upY, dir.normalize());
    s.glow.position.copy(mid);
    s.glow.scale.set(rGlow, len, rGlow);
    s.glow.quaternion.copy(s.core.quaternion);
  }

  arc.coreMat.opacity = Math.min(1, intensity * 0.98);
  arc.glowMat.opacity = Math.min(0.75, intensity * 0.28);
  arc.grp.visible = intensity > 0.02;
}

function copyPlasmaArc(dst, src) {
  dst.grp.visible = src.grp.visible;
  dst.coreMat.opacity = src.coreMat.opacity;
  dst.glowMat.opacity = src.glowMat.opacity;
  for (let i = 0; i < src.segs.length; i++) {
    const ss = src.segs[i];
    const ds = dst.segs[i];
    ds.core.position.copy(ss.core.position);
    ds.core.scale.copy(ss.core.scale);
    ds.core.quaternion.copy(ss.core.quaternion);
    ds.glow.position.copy(ss.glow.position);
    ds.glow.scale.copy(ss.glow.scale);
    ds.glow.quaternion.copy(ss.glow.quaternion);
  }
  if (src.joints && dst.joints) {
    for (let i = 0; i < src.joints.length; i++) {
      dst.joints[i].core.position.copy(src.joints[i].core.position);
      dst.joints[i].core.scale.copy(src.joints[i].core.scale);
      dst.joints[i].glow.position.copy(src.joints[i].glow.position);
      dst.joints[i].glow.scale.copy(src.joints[i].glow.scale);
    }
  }
}

export function initNeonTunnelDemo(scene, camera, orbit, opts = {}) {
  let root = null;
  let mirrorRoot = null;
  let floorMat = null;
  let dust = null;
  let arcs = [];
  let mirrorArcs = [];
  let glowSprites = [];
  let beamHalos = [];
  let tunnelLights = [];
  let active = false;
  let savedBg = null;
  let savedFog = null;
  let savedGridVis = true;
  let clock = 0;
  let lastJitter = 0;
  let stepTimers = [];

  // Parámetros ajustables con sliders en vivo
  const params = {
    fly: true,
    glow: 1.35,         // 0 .. 2.2
    fog: 1.0,           // 0 .. 2.2
    arcThickness: 3.2,  // 1 .. 8
    arcIntensity: 1.1,  // 0 .. 2.0
    flySpeed: 145,      // 0 .. 400 mm/s
    floorOpacity: 0.48  // 0 .. 0.9
  };

  function clearStepTimers() {
    stepTimers.forEach(t => clearTimeout(t));
    stepTimers = [];
  }

  function applyLiveParams() {
    if (!active) return;
    if (scene.fog && scene.fog.isFogExp2) {
      scene.fog.density = 0.00088 * params.fog;
    }
    if (floorMat) {
      floorMat.opacity = params.floorOpacity;
    }
    glowSprites.forEach(g => {
      g.mat.opacity = Math.min(0.95, g.baseOp * params.glow);
    });
    beamHalos.forEach(h => {
      h.mat.opacity = Math.min(0.9, h.baseOp * params.glow);
    });
    tunnelLights.forEach(l => {
      l.light.intensity = l.baseI * params.glow;
    });
  }

  const BAYS = 9;
  const BAY_LEN = 360;
  const HALF_W = 195;

  function build(stepByStep = false) {
    dispose();

    savedBg = scene.background ? scene.background.clone() : null;
    savedFog = scene.fog || null;
    if (opts.grid) {
      savedGridVis = opts.grid.visible;
      opts.grid.visible = false;
    }

    scene.background = new THREE.Color(0x1f3947);
    scene.fog = new THREE.FogExp2(0x3a6a7d, 0.00088 * params.fog);

    const layer = { bases: [], tubes: [], halos: [], lasers: [], arcsGrp: [], walls: [], mirror: null, dustObj: null };
    const setArrVis = (arr, v) => arr.forEach(o => { o.visible = v; });

    const cyanGlowTex = createSoftGlowTex([
      [0, 'rgba(235,255,255,0.95)'],
      [0.25, 'rgba(95,225,255,0.52)'],
      [0.6, 'rgba(35,135,180,0.14)'],
      [1, 'rgba(0,0,0,0)']
    ]);
    const redGlowTex = createSoftGlowTex([
      [0, 'rgba(255,215,225,0.95)'],
      [0.28, 'rgba(255,70,105,0.48)'],
      [0.65, 'rgba(180,25,55,0.12)'],
      [1, 'rgba(0,0,0,0)']
    ]);
    const backdropTex = createBackdropTex();

    const mats = {
      chromeDark: new THREE.MeshStandardMaterial({ color: 0x26323d, metalness: 0.94, roughness: 0.18 }),
      tubeWhite: new THREE.MeshBasicMaterial({ color: 0xfaffff }),
      cyanCore: new THREE.MeshBasicMaterial({ color: 0xaef8ff }),
      glassTube: new THREE.MeshBasicMaterial({
        color: 0x9ef2ff,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
        side: THREE.DoubleSide
      })
    };

    const buildPillarLayered = (recordLayers) => {
      const g = new THREE.Group();

      const baseGrp = new THREE.Group();
      const base1 = new THREE.Mesh(new THREE.CylinderGeometry(36, 48, 20, 24), mats.chromeDark);
      base1.position.y = 10;
      baseGrp.add(base1);
      const base2 = new THREE.Mesh(new THREE.CylinderGeometry(31, 37, 14, 24), mats.chromeDark);
      base2.position.y = 26;
      baseGrp.add(base2);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(42, 31, 24, 24), mats.chromeDark);
      cap.position.y = 312;
      baseGrp.add(cap);
      g.add(baseGrp);
      if (recordLayers) layer.bases.push(baseGrp);

      const tubeGrp = new THREE.Group();
      const ringBot = new THREE.Mesh(new THREE.TorusGeometry(32.5, 2.0, 8, 32), mats.cyanCore);
      ringBot.rotation.x = Math.PI / 2;
      ringBot.position.y = 33.5;
      tubeGrp.add(ringBot);
      const ringTop = new THREE.Mesh(new THREE.TorusGeometry(32.5, 2.0, 8, 32), mats.cyanCore);
      ringTop.rotation.x = Math.PI / 2;
      ringTop.position.y = 299;
      tubeGrp.add(ringTop);
      [-9.5, 9.5].forEach(ox => {
        const tube = new THREE.Mesh(new THREE.CylinderGeometry(9.2, 9.2, 265, 16), mats.tubeWhite);
        tube.position.set(ox, 166, 0);
        tubeGrp.add(tube);
      });
      const glass = new THREE.Mesh(new THREE.CylinderGeometry(26, 26, 265, 24, 1, true), mats.glassTube);
      glass.position.y = 166;
      tubeGrp.add(glass);
      g.add(tubeGrp);
      if (recordLayers) layer.tubes.push(tubeGrp);

      // Soft feathered glow sprites (NO hard-edged cylinder halo!)
      const haloGrp = new THREE.Group();
      [75, 165, 255].forEach(hy => {
        const spMat = new THREE.SpriteMaterial({
          map: cyanGlowTex,
          blending: THREE.AdditiveBlending,
          transparent: true,
          opacity: 0.34,
          depthWrite: false
        });
        const sp = new THREE.Sprite(spMat);
        sp.scale.set(220, 220, 1);
        sp.position.set(0, hy, 0);
        haloGrp.add(sp);
        if (recordLayers) glowSprites.push({ mat: spMat, baseOp: 0.34 });
      });
      g.add(haloGrp);
      if (recordLayers) layer.halos.push(haloGrp);

      return g;
    };

    const buildHalf = (collectArcs, recordLayers) => {
      const grp = new THREE.Group();
      for (let i = 0; i < BAYS; i++) {
        const z = 200 - i * BAY_LEN;

        const pL = buildPillarLayered(recordLayers);
        pL.position.set(-HALF_W, 0, z);
        grp.add(pL);

        const pR = buildPillarLayered(recordLayers);
        pR.position.set(HALF_W, 0, z);
        grp.add(pR);

        // Luces de color reales en los primeros tramos para bañar el cromo y las paredes
        if (recordLayers && i < 4) {
          const cyanL = new THREE.PointLight(0x62eeff, 22000, 480, 1.5);
          cyanL.position.set(0, 120, z);
          grp.add(cyanL);
          tunnelLights.push({ light: cyanL, baseI: 22000 });

          const redL = new THREE.PointLight(0xff4f70, 15000, 460, 1.5);
          redL.position.set(0, 295, z - BAY_LEN * 0.5);
          grp.add(redL);
          tunnelLights.push({ light: redL, baseI: 15000 });
        }

        const b1 = makeLaserBeam(
          new THREE.Vector3(-HALF_W - 60, 120, z - 40),
          new THREE.Vector3(-HALF_W - 60, 325, z - 160),
          2.2, 8.5, 0xfff0f4, 0xff4568, recordLayers ? beamHalos : null
        );
        const b2 = makeLaserBeam(
          new THREE.Vector3(HALF_W + 60, 120, z - 40),
          new THREE.Vector3(HALF_W + 60, 325, z - 160),
          2.2, 8.5, 0xfff0f4, 0xff4568, recordLayers ? beamHalos : null
        );
        grp.add(b1); grp.add(b2);
        if (recordLayers) layer.lasers.push(b1, b2);

        if (i < BAYS - 1) {
          const zNext = z - BAY_LEN;
          const x1 = makeLaserBeam(
            new THREE.Vector3(-HALF_W, 318, z),
            new THREE.Vector3(HALF_W, 318, zNext),
            2.1, 9.0, 0xfff3f6, 0xff4b6e, recordLayers ? beamHalos : null
          );
          const x2 = makeLaserBeam(
            new THREE.Vector3(HALF_W, 318, z),
            new THREE.Vector3(-HALF_W, 318, zNext),
            2.1, 9.0, 0xfff3f6, 0xff4b6e, recordLayers ? beamHalos : null
          );
          const spMat = new THREE.SpriteMaterial({
            map: redGlowTex,
            blending: THREE.AdditiveBlending,
            transparent: true,
            opacity: 0.56,
            depthWrite: false
          });
          const sp = new THREE.Sprite(spMat);
          sp.scale.set(220, 115, 1);
          sp.position.set(0, 318, (z + zNext) * 0.5);
          grp.add(x1); grp.add(x2); grp.add(sp);
          if (recordLayers) {
            layer.lasers.push(x1, x2, sp);
            glowSprites.push({ mat: spMat, baseOp: 0.56 });
          }
        }

        const arc = createPlasmaArc(-HALF_W + 28, HALF_W - 28, 108, z, 14);
        grp.add(arc.grp);
        collectArcs.push(arc);
        if (recordLayers) layer.arcsGrp.push(arc.grp);
      }

      const lenTotal = BAYS * BAY_LEN + 450;
      const wallMat = new THREE.MeshStandardMaterial({ color: 0x16222d, roughness: 0.45, metalness: 0.65, side: THREE.DoubleSide });
      const ceil = new THREE.Mesh(new THREE.PlaneGeometry(HALF_W * 2 + 260, lenTotal), wallMat);
      ceil.rotation.x = Math.PI / 2;
      ceil.position.set(0, 326, 200 - lenTotal * 0.5 + 300);
      grp.add(ceil);
      if (recordLayers) layer.walls.push(ceil);

      [-HALF_W - 95, HALF_W + 95].forEach(wx => {
        const wall = new THREE.Mesh(new THREE.PlaneGeometry(lenTotal, 340), wallMat);
        wall.rotation.y = Math.PI / 2;
        wall.position.set(wx, 170, 200 - lenTotal * 0.5 + 300);
        grp.add(wall);
        if (recordLayers) layer.walls.push(wall);
      });

      // Fondo luminoso de niebla cian al final del pasillo (adiós cuadrado negro!)
      const endPlane = new THREE.Mesh(
        new THREE.PlaneGeometry(HALF_W * 2 + 300, 380),
        new THREE.MeshBasicMaterial({ map: backdropTex, fog: false })
      );
      endPlane.position.set(0, 165, 200 - BAYS * BAY_LEN + 20);
      grp.add(endPlane);
      if (recordLayers) layer.walls.push(endPlane);

      return grp;
    };

    root = buildHalf(arcs, true);
    root.userData.isEditorOverlay = true;
    scene.add(root);

    mirrorRoot = buildHalf(mirrorArcs, false);
    mirrorRoot.scale.y = -1;
    mirrorRoot.position.y = -0.6;
    mirrorRoot.userData.isEditorOverlay = true;
    scene.add(mirrorRoot);
    layer.mirror = mirrorRoot;

    const lenTotal = BAYS * BAY_LEN + 550;
    floorMat = new THREE.MeshBasicMaterial({
      color: 0x102230,
      transparent: true,
      opacity: params.floorOpacity,
      depthWrite: true
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(HALF_W * 2 + 260, lenTotal), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, 200 - lenTotal * 0.5 + 300);
    floor.userData.isEditorOverlay = true;
    root.add(floor);

    const pCount = 260;
    const pArr = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount; i++) {
      pArr[i * 3] = (Math.random() - 0.5) * (HALF_W * 2.2);
      pArr[i * 3 + 1] = Math.random() * 310 + 10;
      pArr[i * 3 + 2] = 280 - Math.random() * (BAYS * BAY_LEN);
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pArr, 3));
    dust = new THREE.Points(
      pGeo,
      new THREE.PointsMaterial({
        color: 0xd8faff,
        size: 4.2,
        transparent: true,
        opacity: 0.6,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    dust.userData.isEditorOverlay = true;
    scene.add(dust);
    layer.dustObj = dust;

    camera.position.set(0, 118, 460);
    if (orbit) {
      orbit.target.set(0, 130, -350);
      orbit.update();
    }

    active = true;
    clock = 0;
    lastJitter = 0;
    applyLiveParams();
    arcs.forEach(a => updatePlasmaArc(a, 0, params.arcThickness, params.arcIntensity));
    arcs.forEach((a, idx) => { if (mirrorArcs[idx]) copyPlasmaArc(mirrorArcs[idx], a); });

    if (stepByStep) {
      const notify = opts.onStep || (() => {});
      const prevFly = params.fly;
      params.fly = false;
      setArrVis(layer.bases, false);
      setArrVis(layer.tubes, false);
      setArrVis(layer.halos, false);
      setArrVis(layer.lasers, false);
      setArrVis(layer.arcsGrp, false);
      setArrVis(layer.walls, false);
      if (layer.mirror) layer.mirror.visible = false;
      if (layer.dustObj) layer.dustObj.visible = false;

      const schedule = [
        [100,  () => { notify('Paso 1/7: Piso espejo + niebla luminosa al fondo'); setArrVis(layer.walls, true); }],
        [1400, () => { notify('Paso 2/7: Bases y tapas cromadas (Clonador en Z)'); setArrVis(layer.bases, true); }],
        [2700, () => { notify('Paso 3/7: Tubos dobles cian y aros neón'); setArrVis(layer.tubes, true); }],
        [4000, () => { notify('Paso 4/7: Halos suaves + luces cian/rojas (calor)'); setArrVis(layer.halos, true); }],
        [5300, () => { notify('Paso 5/7: Láseres rojos cruzados en X + laterales'); setArrVis(layer.lasers, true); }],
        [6600, () => { notify('Paso 6/7: Rayos de plasma gruesos + reflejo real'); setArrVis(layer.arcsGrp, true); if (layer.mirror) layer.mirror.visible = true; }],
        [7900, () => { notify('Paso 7/7: Polvo flotando + vuelo en bucle'); if (layer.dustObj) layer.dustObj.visible = true; params.fly = prevFly; }]
      ];
      schedule.forEach(([ms, fn]) => stepTimers.push(setTimeout(fn, ms)));
    }
  }

  function dispose() {
    clearStepTimers();
    if (root) { scene.remove(root); root = null; }
    if (mirrorRoot) { scene.remove(mirrorRoot); mirrorRoot = null; }
    if (dust) { scene.remove(dust); dust = null; }
    floorMat = null;
    arcs = [];
    mirrorArcs = [];
    glowSprites = [];
    beamHalos = [];
    tunnelLights = [];
    if (active) {
      if (savedBg) scene.background = savedBg;
      scene.fog = savedFog;
      if (opts.grid) opts.grid.visible = savedGridVis;
    }
    active = false;
  }

  function tick() {
    if (!active) return;
    clock += 0.016;

    if (clock - lastJitter >= 0.055) {
      lastJitter = clock;
      for (let i = 0; i < arcs.length; i++) {
        updatePlasmaArc(arcs[i], clock, params.arcThickness, params.arcIntensity);
        if (mirrorArcs[i]) copyPlasmaArc(mirrorArcs[i], arcs[i]);
      }
    }

    if (params.fly && camera && orbit) {
      const zTravel = (clock * params.flySpeed) % BAY_LEN;
      camera.position.set(Math.sin(clock * 0.45) * 24, 118 + Math.sin(clock * 0.7) * 5, 460 - zTravel);
      orbit.target.set(Math.sin(clock * 0.3) * 12, 130, -350 - zTravel);
      orbit.update();
    }
  }

  return {
    isActive: () => active,
    setFly: (v) => { params.fly = !!v; },
    setParams(patch = {}) {
      Object.assign(params, patch);
      applyLiveParams();
    },
    getParams: () => ({ ...params }),
    start: build,
    stop: dispose,
    tick
  };
}
