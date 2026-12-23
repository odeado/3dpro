import * as THREE from './three.module.js';

/**
 * Ultra-simple visual Bone Rigging & Pose Mode engine for 3DPro.
 * Uses smooth automatic Linear Blend Skinning (LBS) over bone segments so
 * users can rig any mesh in 1 click (or by clicking joints), rotate joints
 * with the normal Rotate gizmo, and keep 100% compatibility with MaterialFX,
 * Edit Mode, Undo, and GLB/FBX/OBJ export.
 */

function closestPointOnSegmentT(p, a, b) {
  const ab = new THREE.Vector3().subVectors(b, a);
  const lenSq = ab.lengthSq();
  if (lenSq < 1e-8) return { t: 0, distSq: p.distanceToSquared(a) };
  const t = Math.max(0, Math.min(1, new THREE.Vector3().subVectors(p, a).dot(ab) / lenSq));
  const proj = a.clone().addScaledVector(ab, t);
  return { t, distSq: p.distanceToSquared(proj) };
}

/**
 * Generates a proportional 9-joint starter rig fitted to a mesh's bounding box.
 */
export function generateQuickRigPoints(geometry) {
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  const bb = geometry.boundingBox;
  const size = bb.getSize(new THREE.Vector3());
  const c = bb.getCenter(new THREE.Vector3());

  const w = Math.max(10, size.x);
  const h = Math.max(10, size.y);
  const top = bb.max.y;
  const bot = bb.min.y;

  return [
    { key: 'root',   name: 'Cadera',      parentKey: null,    pos: new THREE.Vector3(c.x, bot + h * 0.48, c.z) },
    { key: 'spine',  name: 'Pecho',       parentKey: 'root',  pos: new THREE.Vector3(c.x, bot + h * 0.72, c.z) },
    { key: 'head',   name: 'Cabeza',      parentKey: 'spine', pos: new THREE.Vector3(c.x, top - h * 0.08, c.z) },
    { key: 'arm_l',  name: 'Brazo Izq',   parentKey: 'spine', pos: new THREE.Vector3(c.x - w * 0.24, bot + h * 0.66, c.z) },
    { key: 'hand_l', name: 'Mano Izq',    parentKey: 'arm_l', pos: new THREE.Vector3(bb.min.x + w * 0.04, bot + h * 0.56, c.z) },
    { key: 'arm_r',  name: 'Brazo Der',   parentKey: 'spine', pos: new THREE.Vector3(c.x + w * 0.24, bot + h * 0.66, c.z) },
    { key: 'hand_r', name: 'Mano Der',    parentKey: 'arm_r', pos: new THREE.Vector3(bb.max.x - w * 0.04, bot + h * 0.56, c.z) },
    { key: 'leg_l',  name: 'Pierna Izq',  parentKey: 'root',  pos: new THREE.Vector3(c.x - w * 0.14, bot + h * 0.30, c.z) },
    { key: 'foot_l', name: 'Pie Izq',     parentKey: 'leg_l', pos: new THREE.Vector3(c.x - w * 0.14, bot + h * 0.04, c.z) },
    { key: 'leg_r',  name: 'Pierna Der',  parentKey: 'root',  pos: new THREE.Vector3(c.x + w * 0.14, bot + h * 0.30, c.z) },
    { key: 'foot_r', name: 'Pie Der',     parentKey: 'leg_r', pos: new THREE.Vector3(c.x + w * 0.14, bot + h * 0.04, c.z) }
  ];
}

/**
 * Builds a rig object attached as a child group of the target mesh so bone
 * transforms stay cleanly in the mesh's local space.
 */
export function createRigController(targetMesh) {
  const rootGroup = new THREE.Group();
  rootGroup.name = '__RigOverlay__';
  rootGroup.userData.isEditorOverlay = true;
  targetMesh.add(rootGroup);

  const jointGeo = new THREE.SphereGeometry(3.8, 14, 12);
  const linkGeo = new THREE.CylinderGeometry(1.1, 2.2, 1, 8);
  linkGeo.translate(0, 0.5, 0);
  linkGeo.rotateX(Math.PI / 2);

  let nextJointId = 1;
  const rig = {
    rootGroup,
    joints: [],        // { id, name, parentId, node, sphere, link, restWorldInLocal, restMatrixInv }
    bound: false,
    restPositions: null,
    restNormals: null,
    skinIndices: null, // Uint16Array (vertCount * 4)
    skinWeights: null, // Float32Array (vertCount * 4)
    jointById(id) { return this.joints.find(j => j.id === id) || null; },

    addJoint(localPos, parentId = null, name = '') {
      const id = nextJointId++;
      const parent = parentId != null ? this.jointById(parentId) : null;
      const node = new THREE.Object3D();
      node.userData.rigJointId = id;
      if (parent) {
        parent.node.updateMatrixWorld(true);
        const rel = localPos.clone().sub(parent.restPosLocal);
        node.position.copy(rel);
        parent.node.add(node);
      } else {
        node.position.copy(localPos);
        rootGroup.add(node);
      }

      const sphereMat = new THREE.MeshBasicMaterial({
        color: parent ? 0x00e5ff : 0xffd54f,
        depthTest: false,
        transparent: true,
        opacity: 0.92
      });
      const sphere = new THREE.Mesh(jointGeo, sphereMat);
      sphere.renderOrder = 20;
      sphere.userData.rigJointId = id;
      node.add(sphere);

      let link = null;
      if (parent) {
        const linkMat = new THREE.MeshBasicMaterial({
          color: 0xffffff,
          depthTest: false,
          transparent: true,
          opacity: 0.72
        });
        link = new THREE.Mesh(linkGeo, linkMat);
        link.renderOrder = 19;
        link.raycast = () => {};
        parent.node.add(link);
      }

      const joint = {
        id,
        name: name || `Hueso ${id}`,
        parentId: parent ? parent.id : null,
        node,
        sphere,
        link,
        restLocalPos: node.position.clone(),
        restPosLocal: localPos.clone(),
        restMatrixInv: new THREE.Matrix4()
      };
      this.joints.push(joint);
      this.updateBoneLinks();
      return joint;
    },

    loadQuickHumanoid(geometry) {
      this.clear();
      const specs = generateQuickRigPoints(geometry);
      const keyToId = new Map();
      for (const s of specs) {
        const pid = s.parentKey ? keyToId.get(s.parentKey) : null;
        const j = this.addJoint(s.pos, pid, s.name);
        keyToId.set(s.key, j.id);
      }
      this.updateBoneLinks();
    },

    highlightJoint(selectedJointId) {
      this.joints.forEach(j => {
        if (j.id === selectedJointId) {
          j.sphere.material.color.setHex(0xff5252);
          j.sphere.scale.setScalar(1.38);
        } else {
          j.sphere.material.color.setHex(j.parentId == null ? 0xffd54f : 0x00e5ff);
          j.sphere.scale.setScalar(1.0);
        }
      });
    },

    updateBoneLinks() {
      const targetPos = new THREE.Vector3();
      this.joints.forEach(j => {
        if (!j.link) return;
        targetPos.copy(j.node.position);
        const len = targetPos.length();
        if (len > 1e-4) {
          j.link.visible = true;
          j.link.position.set(0, 0, 0);
          j.link.scale.set(1, 1, len);
          j.link.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), targetPos.clone().normalize());
        } else {
          j.link.visible = false;
        }
      });
    },

    bindMesh(geometry) {
      if (!this.joints.length || !geometry || !geometry.attributes.position) return false;
      this.resetPose();
      rootGroup.updateMatrixWorld(true);

      // Record rest matrices relative to rootGroup (mesh local space)
      const rootInv = rootGroup.matrixWorld.clone().invert();
      const localBoneMats = this.joints.map(j => {
        const m = rootInv.clone().multiply(j.node.matrixWorld);
        j.restMatrixInv.copy(m).invert();
        return m;
      });

      const posAttr = geometry.attributes.position;
      const normAttr = geometry.attributes.normal;
      const count = posAttr.count;

      this.restPositions = new Float32Array(posAttr.array);
      this.restNormals = normAttr ? new Float32Array(normAttr.array) : null;
      this.skinIndices = new Uint16Array(count * 4);
      this.skinWeights = new Float32Array(count * 4);

      // Precompute bone segments in mesh-local space for smooth segment distance weights
      const segs = this.joints.map((j, idx) => {
        const pPos = new THREE.Vector3().setFromMatrixPosition(localBoneMats[idx]);
        const child = this.joints.find(c => c.parentId === j.id);
        const cPos = child
          ? new THREE.Vector3().setFromMatrixPosition(localBoneMats[this.joints.indexOf(child)])
          : pPos.clone();
        return { a: pPos, b: cPos };
      });

      const v = new THREE.Vector3();
      const scores = new Array(segs.length);
      // Softness radius proportional to mesh size so joints bend smoothly without sharp creases
      if (!geometry.boundingBox) geometry.computeBoundingBox();
      const diag = geometry.boundingBox.getSize(new THREE.Vector3()).length();
      const eps = Math.max(4, diag * 0.08);
      const epsSq = eps * eps;

      for (let i = 0; i < count; i++) {
        v.set(this.restPositions[i * 3], this.restPositions[i * 3 + 1], this.restPositions[i * 3 + 2]);
        for (let b = 0; b < segs.length; b++) {
          const { distSq } = closestPointOnSegmentT(v, segs[b].a, segs[b].b);
          // Smooth inverse-distance power-2 weighting
          const w = 1 / Math.pow(distSq + epsSq, 2);
          scores[b] = { b, w };
        }
        scores.sort((a, b) => b.w - a.w);
        const top = Math.min(4, scores.length);
        let sum = 0;
        for (let k = 0; k < top; k++) sum += scores[k].w;
        for (let k = 0; k < 4; k++) {
          if (k < top && sum > 0) {
            this.skinIndices[i * 4 + k] = scores[k].b;
            this.skinWeights[i * 4 + k] = scores[k].w / sum;
          } else {
            this.skinIndices[i * 4 + k] = 0;
            this.skinWeights[i * 4 + k] = 0;
          }
        }
      }

      this.bound = true;
      return true;
    },

    applyDeformation(geometry) {
      if (!this.bound || !this.restPositions || !geometry || !geometry.attributes.position) return;
      rootGroup.updateMatrixWorld(true);
      this.updateBoneLinks();

      const rootInv = rootGroup.matrixWorld.clone().invert();
      const skinMats = this.joints.map(j => {
        const curLocal = rootInv.clone().multiply(j.node.matrixWorld);
        return curLocal.multiply(j.restMatrixInv);
      });

      const posAttr = geometry.attributes.position;
      const count = posAttr.count;
      const out = posAttr.array;
      const src = this.restPositions;
      const idx = this.skinIndices;
      const wt = this.skinWeights;
      const p = new THREE.Vector3();
      const tmp = new THREE.Vector3();
      const acc = new THREE.Vector3();

      for (let i = 0; i < count; i++) {
        p.set(src[i * 3], src[i * 3 + 1], src[i * 3 + 2]);
        acc.set(0, 0, 0);
        const base = i * 4;
        for (let k = 0; k < 4; k++) {
          const w = wt[base + k];
          if (w <= 0) continue;
          tmp.copy(p).applyMatrix4(skinMats[idx[base + k]]);
          acc.addScaledVector(tmp, w);
        }
        out[i * 3] = acc.x;
        out[i * 3 + 1] = acc.y;
        out[i * 3 + 2] = acc.z;
      }

      posAttr.needsUpdate = true;
      geometry.computeVertexNormals();
      geometry.computeBoundingBox();
      geometry.computeBoundingSphere();
    },

    resetPose(geometry) {
      this.joints.forEach(j => {
        j.node.position.copy(j.restLocalPos);
        j.node.quaternion.identity();
      });
      this.updateBoneLinks();
      if (this.bound && this.restPositions && geometry && geometry.attributes.position) {
        geometry.attributes.position.array.set(this.restPositions);
        geometry.attributes.position.needsUpdate = true;
        if (this.restNormals && geometry.attributes.normal) {
          geometry.attributes.normal.array.set(this.restNormals);
          geometry.attributes.normal.needsUpdate = true;
        }
        geometry.computeBoundingBox();
        geometry.computeBoundingSphere();
      }
    },

    clear() {
      while (rootGroup.children.length > 0) {
        rootGroup.remove(rootGroup.children[0]);
      }
      this.joints.forEach(j => {
        if (j.sphere && j.sphere.material) j.sphere.material.dispose();
        if (j.link && j.link.material) j.link.material.dispose();
      });
      this.joints = [];
      this.bound = false;
      this.restPositions = null;
      this.restNormals = null;
      this.skinIndices = null;
      this.skinWeights = null;
    },

    dispose(restoreGeometry) {
      if (restoreGeometry && this.bound && this.restPositions && restoreGeometry.attributes.position) {
        restoreGeometry.attributes.position.array.set(this.restPositions);
        restoreGeometry.attributes.position.needsUpdate = true;
        restoreGeometry.computeVertexNormals();
        restoreGeometry.computeBoundingBox();
        restoreGeometry.computeBoundingSphere();
      }
      this.clear();
      rootGroup.removeFromParent();
      jointGeo.dispose();
      linkGeo.dispose();
    }
  };

  return rig;
}
