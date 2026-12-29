import * as THREE from './three.module.js';

/**
 * NeonTunnelDemo.js — Reproduce el corredor sci-fi neón de las capturas
 * dentro de 3DPro:
 *  - Columnas dobles luminosas cian con base/tapa cromada y aros neón
 *  - Láseres rojos/rosados cruzados en X en el techo + barras laterales
 *  - Rayos eléctricos animados (lightning arcs) entre cada par de columnas
 *  - Piso espejo real en tiempo real (reflejo invertido + vidrio oscuro)
 *  - Halos aditivos (efecto Bloom), niebla atmosférica (FogExp2) y polvo
 *  - Vuelo automático continuo de cámara por el túnel
 */

function createGlowTexture(innerHex, midHex) {
  const cv = document.createElement('canvas');
  cv.width = 128;
  cv.height = 128;
  const cx = cv.getContext('2d');
  const g = cx.createRadialGradient(64, 64, 4, 64, 64, 64);
  g.addColorStop(0, innerHex);
  g.addColorStop(0.28, midHex);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  cx.fillStyle = g;
  cx.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeBeamBetween(p1, p2, coreR, haloR, coreColor, haloColor) {
  const grp = new THREE.Group();
  const dir = new THREE.Vector3().subVectors(p2, p1);
  const len = dir.length();
  const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
  const quat = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    dir.clone().normalize()
  );

  const core = new THREE.Mesh(
    new THREE.CylinderGeometry(coreR, coreR, len, 10, 1),
    new THREE.MeshBasicMaterial({ color: coreColor })
  );
  core.position.copy(mid);
  core.quaternion.copy(quat);
  grp.add(core);

  const halo = new THREE.Mesh(
    new THREE.CylinderGeometry(haloR, haloR, len, 12, 1, true),
    new THREE.MeshBasicMaterial({
      color: haloColor,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    })
  );
  halo.position.copy(mid);
  halo.quaternion.copy(quat);
  grp.add(halo);

  return grp;
}

function buildPillar(mats) {
  const g = new THREE.Group();

  // Base cromada escalonada
  const base1 = new THREE.Mesh(new THREE.CylinderGeometry(36, 48, 20, 24), mats.chromeDark);
  base1.position.y = 10;
  g.add(base1);

  const base2 = new THREE.Mesh(new THREE.CylinderGeometry(31, 37, 14, 24), mats.chromeDark);
  base2.position.y = 26;
  g.add(base2);

  // Aro cian brillante en la base
  const ringBot = new THREE.Mesh(new THREE.TorusGeometry(32.5, 1.9, 8, 32), mats.cyanCore);
  ringBot.rotation.x = Math.PI / 2;
  ringBot.position.y = 33.5;
  g.add(ringBot);

  // Dos tubos interiores luminosos cian/blanco
  [-9.5, 9.5].forEach(ox => {
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(8.8, 8.8, 265, 16), mats.tubeWhite);
    tube.position.set(ox, 166, 0);
    g.add(tube);

    const halo = new THREE.Mesh(new THREE.CylinderGeometry(20, 20, 268, 16, 1, true), mats.cyanHalo);
    halo.position.set(ox, 166, 0);
    g.add(halo);
  });

  // Halo volumétrico ancho (simula Bloom real)
  const bigHalo = new THREE.Mesh(new THREE.CylinderGeometry(52, 52, 290, 18, 1, true), mats.cyanSoftHalo);
  bigHalo.position.y = 166;
  g.add(bigHalo);

  // Envolvente de vidrio translúcido
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(26, 26, 265, 24, 1, true), mats.glassTube);
  glass.position.y = 166;
  g.add(glass);

  // Tapa superior cromada + aro cian
  const ringTop = new THREE.Mesh(new THREE.TorusGeometry(32.5, 1.9, 8, 32), mats.cyanCore);
  ringTop.rotation.x = Math.PI / 2;
  ringTop.position.y = 299;
  g.add(ringTop);

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(42, 31, 24, 24), mats.chromeDark);
  cap.position.y = 312;
  g.add(cap);

  return g;
}

function createLightningArc(xLeft, xRight, y, z, segments = 22) {
  const buildAttr = () => new Float32Array((segments + 1) * 3);
  const coreGeo = new THREE.BufferGeometry();
  coreGeo.setAttribute('position', new THREE.BufferAttribute(buildAttr(), 3));
  const coreMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.98 });
  const coreLine = new THREE.Line(coreGeo, coreMat);

  const haloGeo = new THREE.BufferGeometry();
  haloGeo.setAttribute('position', new THREE.BufferAttribute(buildAttr(), 3));
  const haloMat = new THREE.LineBasicMaterial({
    color: 0x62eeff,
    transparent: true,
    opacity: 0.65,
    blending: THREE.AdditiveBlending
  });
  const haloLine = new THREE.Line(haloGeo, haloMat);

  const grp = new THREE.Group();
  grp.add(coreLine);
  grp.add(haloLine);

  // Esferas de chispa en los puntos de origen
  const sparkMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  [xLeft, xRight].forEach(ex => {
    const s = new THREE.Mesh(new THREE.SphereGeometry(7, 10, 10), sparkMat);
    s.position.set(ex, y, z);
    grp.add(s);
  });

  return { grp, coreGeo, haloGeo, xLeft, xRight, y, z, segments, phase: Math.random() * 100 };
}

function updateLightningArc(arc, t) {
  const cp = arc.coreGeo.attributes.position.array;
  const hp = arc.haloGeo.attributes.position.array;
  const span = arc.xRight - arc.xLeft;
  for (let i = 0; i <= arc.segments; i++) {
    const u = i / arc.segments;
    const x = arc.xLeft + span * u;
    const env = Math.sin(u * Math.PI); // anclado en ambos extremos
    const j1 = (Math.sin(t * 28 + i * 2.1 + arc.phase) * 0.5 + (Math.random() - 0.5) * 0.9) * 32 * env;
    const j2 = (Math.cos(t * 22 + i * 1.7 + arc.phase) * 0.5 + (Math.random() - 0.5) * 0.8) * 18 * env;
    cp[i * 3] = x;
    cp[i * 3 + 1] = arc.y + j1;
    cp[i * 3 + 2] = arc.z + j2;

    hp[i * 3] = x;
    hp[i * 3 + 1] = arc.y + j1 * 1.15 + (Math.random() - 0.5) * 6 * env;
    hp[i * 3 + 2] = arc.z + j2 * 1.15;
  }
  arc.coreGeo.attributes.position.needsUpdate = true;
  arc.haloGeo.attributes.position.needsUpdate = true;
}

export function initNeonTunnelDemo(scene, camera, orbit, opts = {}) {
  let root = null;
  let mirrorRoot = null;
  let dust = null;
  let arcs = [];
  let mirrorArcs = [];
  let active = false;
  let flyMode = true;
  let savedBg = null;
  let savedFog = null;
  let savedGridVis = true;
  let clock = 0;
  let lastJitter = 0;
  let stepTimers = [];

  function clearStepTimers() {
    stepTimers.forEach(t => clearTimeout(t));
    stepTimers = [];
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

    scene.background = new THREE.Color(0x162430);
    scene.fog = new THREE.FogExp2(0x1c3140, 0.00078);

    // Capas separadas para poder mostrarlas paso a paso como tutorial vivo
    const layer = {
      bases: [],
      tubes: [],
      halos: [],
      lasers: [],
      arcsGrp: [],
      walls: [],
      mirror: null,
      dustObj: null
    };

    const setArrVis = (arr, v) => arr.forEach(o => { o.visible = v; });

    const mats = {
      chromeDark: new THREE.MeshStandardMaterial({ color: 0x26323d, metalness: 0.92, roughness: 0.2 }),
      tubeWhite: new THREE.MeshBasicMaterial({ color: 0xf4ffff }),
      cyanCore: new THREE.MeshBasicMaterial({ color: 0x9af6ff }),
      cyanHalo: new THREE.MeshBasicMaterial({
        color: 0x4de6ff,
        transparent: true,
        opacity: 0.22,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      }),
      cyanSoftHalo: new THREE.MeshBasicMaterial({
        color: 0x62d9ff,
        transparent: true,
        opacity: 0.09,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      }),
      glassTube: new THREE.MeshBasicMaterial({
        color: 0x9befff,
        transparent: true,
        opacity: 0.14,
        depthWrite: false,
        side: THREE.DoubleSide
      })
    };

    const redGlowTex = createGlowTexture('rgba(255,95,120,0.9)', 'rgba(255,40,70,0.28)');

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
      const ringBot = new THREE.Mesh(new THREE.TorusGeometry(32.5, 1.9, 8, 32), mats.cyanCore);
      ringBot.rotation.x = Math.PI / 2;
      ringBot.position.y = 33.5;
      tubeGrp.add(ringBot);
      const ringTop = new THREE.Mesh(new THREE.TorusGeometry(32.5, 1.9, 8, 32), mats.cyanCore);
      ringTop.rotation.x = Math.PI / 2;
      ringTop.position.y = 299;
      tubeGrp.add(ringTop);
      [-9.5, 9.5].forEach(ox => {
        const tube = new THREE.Mesh(new THREE.CylinderGeometry(8.8, 8.8, 265, 16), mats.tubeWhite);
        tube.position.set(ox, 166, 0);
        tubeGrp.add(tube);
      });
      const glass = new THREE.Mesh(new THREE.CylinderGeometry(26, 26, 265, 24, 1, true), mats.glassTube);
      glass.position.y = 166;
      tubeGrp.add(glass);
      g.add(tubeGrp);
      if (recordLayers) layer.tubes.push(tubeGrp);

      const haloGrp = new THREE.Group();
      [-9.5, 9.5].forEach(ox => {
        const halo = new THREE.Mesh(new THREE.CylinderGeometry(20, 20, 268, 16, 1, true), mats.cyanHalo);
        halo.position.set(ox, 166, 0);
        haloGrp.add(halo);
      });
      const bigHalo = new THREE.Mesh(new THREE.CylinderGeometry(52, 52, 290, 18, 1, true), mats.cyanSoftHalo);
      bigHalo.position.y = 166;
      haloGrp.add(bigHalo);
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

        const b1 = makeBeamBetween(
          new THREE.Vector3(-HALF_W - 60, 120, z - 40),
          new THREE.Vector3(-HALF_W - 60, 325, z - 160),
          2.2, 7.5, 0xffe6eb, 0xff4d6d
        );
        const b2 = makeBeamBetween(
          new THREE.Vector3(HALF_W + 60, 120, z - 40),
          new THREE.Vector3(HALF_W + 60, 325, z - 160),
          2.2, 7.5, 0xffe6eb, 0xff4d6d
        );
        grp.add(b1); grp.add(b2);
        if (recordLayers) { layer.lasers.push(b1, b2); }

        if (i < BAYS - 1) {
          const zNext = z - BAY_LEN;
          const x1 = makeBeamBetween(
            new THREE.Vector3(-HALF_W, 318, z),
            new THREE.Vector3(HALF_W, 318, zNext),
            2.1, 8.0, 0xfff0f3, 0xff5470
          );
          const x2 = makeBeamBetween(
            new THREE.Vector3(HALF_W, 318, z),
            new THREE.Vector3(-HALF_W, 318, zNext),
            2.1, 8.0, 0xfff0f3, 0xff5470
          );
          const sp = new THREE.Sprite(new THREE.SpriteMaterial({
            map: redGlowTex,
            blending: THREE.AdditiveBlending,
            transparent: true,
            opacity: 0.42,
            depthWrite: false
          }));
          sp.scale.set(170, 90, 1);
          sp.position.set(0, 322, (z + zNext) * 0.5);
          grp.add(x1); grp.add(x2); grp.add(sp);
          if (recordLayers) { layer.lasers.push(x1, x2, sp); }
        }

        const arc = createLightningArc(-HALF_W + 28, HALF_W - 28, 108, z, 22);
        grp.add(arc.grp);
        collectArcs.push(arc);
        if (recordLayers) layer.arcsGrp.push(arc.grp);
      }

      const lenTotal = BAYS * BAY_LEN + 400;
      const wallMat = new THREE.MeshBasicMaterial({ color: 0x101820, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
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

    const lenTotal = BAYS * BAY_LEN + 500;
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(HALF_W * 2 + 260, lenTotal),
      new THREE.MeshBasicMaterial({
        color: 0x09131c,
        transparent: true,
        opacity: 0.56,
        depthWrite: true
      })
    );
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
        size: 3.8,
        transparent: true,
        opacity: 0.55,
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
    arcs.forEach(a => updateLightningArc(a, 0));
    mirrorArcs.forEach(a => updateLightningArc(a, 0));

    if (stepByStep) {
      const notify = opts.onStep || (() => {});
      const prevFly = flyMode;
      flyMode = false;
      setArrVis(layer.bases, false);
      setArrVis(layer.tubes, false);
      setArrVis(layer.halos, false);
      setArrVis(layer.lasers, false);
      setArrVis(layer.arcsGrp, false);
      setArrVis(layer.walls, false);
      if (layer.mirror) layer.mirror.visible = false;
      if (layer.dustObj) layer.dustObj.visible = false;

      const schedule = [
        [100,  () => { notify('Paso 1/7: Piso oscuro + paredes + niebla (FogExp2)'); setArrVis(layer.walls, true); }],
        [1400, () => { notify('Paso 2/7: Bases y tapas cromadas (Clonador en Z)'); setArrVis(layer.bases, true); }],
        [2700, () => { notify('Paso 3/7: Tubos dobles cian y aros neón'); setArrVis(layer.tubes, true); }],
        [4000, () => { notify('Paso 4/7: Halos aditivos (efecto Bloom / resplandor)'); setArrVis(layer.halos, true); }],
        [5300, () => { notify('Paso 5/7: Láseres rojos cruzados en X + laterales'); setArrVis(layer.lasers, true); }],
        [6600, () => { notify('Paso 6/7: Rayos eléctricos + reflejo real en el piso'); setArrVis(layer.arcsGrp, true); if (layer.mirror) layer.mirror.visible = true; }],
        [7900, () => { notify('Paso 7/7: Polvo flotando + vuelo de cámara en bucle'); if (layer.dustObj) layer.dustObj.visible = true; flyMode = prevFly; }]
      ];
      schedule.forEach(([ms, fn]) => stepTimers.push(setTimeout(fn, ms)));
    }
  }

  function dispose() {
    clearStepTimers();
    if (root) { scene.remove(root); root = null; }
    if (mirrorRoot) { scene.remove(mirrorRoot); mirrorRoot = null; }
    if (dust) { scene.remove(dust); dust = null; }
    arcs = [];
    mirrorArcs = [];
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

    // Actualizar rayos eléctricos ~18 veces por segundo (aspecto real de plasma)
    if (clock - lastJitter >= 0.055) {
      lastJitter = clock;
      for (let i = 0; i < arcs.length; i++) {
        updateLightningArc(arcs[i], clock);
        // Copia exacta del rayo al reflejo del piso para que coincida 1:1
        if (mirrorArcs[i]) {
          mirrorArcs[i].coreGeo.attributes.position.array.set(arcs[i].coreGeo.attributes.position.array);
          mirrorArcs[i].coreGeo.attributes.position.needsUpdate = true;
          mirrorArcs[i].haloGeo.attributes.position.array.set(arcs[i].haloGeo.attributes.position.array);
          mirrorArcs[i].haloGeo.attributes.position.needsUpdate = true;
        }
      }
    }

    // Vuelo continuo suave por el corredor en bucle infinito
    if (flyMode && camera && orbit) {
      const zTravel = (clock * 145) % BAY_LEN;
      camera.position.set(Math.sin(clock * 0.45) * 26, 118 + Math.sin(clock * 0.7) * 6, 460 - zTravel);
      orbit.target.set(Math.sin(clock * 0.3) * 14, 130, -350 - zTravel);
      orbit.update();
    }
  }

  return {
    isActive: () => active,
    setFly: (v) => { flyMode = !!v; },
    start: build,
    stop: dispose,
    tick
  };
}
