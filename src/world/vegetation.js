import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { DEN_X, DEN_Z, TERRAIN_SIZE, WATER_LEVEL } from '../config/constants.js';
import { mulberry32, SpatialHash2D } from '../utils/math.js';
import { getTerrainHeight } from './terrain.js';

function createTreeTrunkGeometry() {
  const parts = [];

  const mainTrunk = new THREE.CylinderGeometry(0.18, 0.34, 2.5, 7);
  mainTrunk.translate(0, 1.25, 0);
  parts.push(mainTrunk);

  const branch1 = new THREE.CylinderGeometry(0.07, 0.13, 1.1, 6);
  branch1.rotateZ(-0.55);
  branch1.translate(0.35, 2.15, 0.1);
  parts.push(branch1);

  const branch2 = new THREE.CylinderGeometry(0.06, 0.11, 0.95, 6);
  branch2.rotateX(0.5);
  branch2.rotateZ(0.35);
  branch2.translate(-0.25, 2.25, -0.2);
  parts.push(branch2);

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  return merged;
}

function createLayeredCanopyGeometry() {
  const layers = [];

  const baseLobe = new THREE.DodecahedronGeometry(1.55, 1);
  baseLobe.scale(1.15, 0.78, 1.15);
  baseLobe.translate(0, 2.85, 0);
  layers.push(baseLobe);

  const midLobe = new THREE.DodecahedronGeometry(1.25, 1);
  midLobe.scale(1.08, 0.8, 1.08);
  midLobe.translate(0.32, 3.8, -0.2);
  layers.push(midLobe);

  const sideLobe = new THREE.DodecahedronGeometry(1.0, 1);
  sideLobe.scale(1.05, 0.78, 1.05);
  sideLobe.translate(-0.62, 3.3, 0.42);
  layers.push(sideLobe);

  const topLobe = new THREE.DodecahedronGeometry(0.92, 1);
  topLobe.scale(1.0, 0.85, 1.0);
  topLobe.translate(0.05, 4.75, 0.08);
  layers.push(topLobe);

  const merged = mergeGeometries(layers, false);
  for (const l of layers) l.dispose();
  return merged;
}

function createGrassTuftGeometry() {
  const blades = [];
  const bladeCount = 5;

  for (let i = 0; i < bladeCount; i++) {
    const angle = (i / bladeCount) * Math.PI * 2 + (i % 2) * 0.35;
    const h = 0.55 + (i % 3) * 0.12;
    const w = 0.085;
    const tilt = 0.18 + (i % 2) * 0.08;

    const geom = new THREE.BufferGeometry();
    const positions = new Float32Array([
      -w, 0, 0,
       w, 0, 0,
       w * 0.35, h * 0.55, tilt * 0.4,
      -w * 0.35, h * 0.55, tilt * 0.4,
       0, h, tilt,
    ]);
    const indices = [0, 1, 2, 0, 2, 3, 3, 2, 4];
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.setIndex(indices);
    geom.computeVertexNormals();
    geom.rotateY(angle);
    geom.translate(Math.cos(angle) * 0.08, 0, Math.sin(angle) * 0.08);
    blades.push(geom);
  }

  const nonIndexed = blades.map((b) => {
    const ni = b.toNonIndexed();
    b.dispose();
    return ni;
  });
  const merged = mergeGeometries(nonIndexed, false);
  for (const g of nonIndexed) g.dispose();
  return merged;
}

export function createVegetation(scene) {
  const windUniforms = {
    uTime: { value: 0 },
  };

  function applyWindShader(
    material,
    { minHeight = 0, ampX = 0.08, ampZ = 0.05, cacheKey }
  ) {
    material.customProgramCacheKey = () => cacheKey;
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = windUniforms.uTime;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
        uniform float uTime;`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
        float windInstancePhase = 0.0;
        #ifdef USE_INSTANCING
          windInstancePhase = instanceMatrix[3][0] * 0.5 + instanceMatrix[3][2] * 0.35;
        #endif
        float windHeight = max(0.0, position.y - ${minHeight.toFixed(2)});
        float windWave = sin(uTime * 2.0 + position.x * 0.5 + windInstancePhase)
                       + 0.4 * sin(uTime * 3.1 + position.z * 0.6 + windInstancePhase * 1.3);
        transformed.x += windWave * windHeight * ${ampX.toFixed(4)};
        transformed.z += windWave * windHeight * ${ampZ.toFixed(4)};`
        );
    };
  }

  const rng = mulberry32(20261126);
  const treeHash = new SpatialHash2D(10);
  const trees = [];
  const TARGET_TREES = 150;

  let attempts = 0;
  while (trees.length < TARGET_TREES && attempts < 6000) {
    attempts++;
    const x = (rng() - 0.5) * (TERRAIN_SIZE - 36);
    const z = (rng() - 0.5) * (TERRAIN_SIZE - 36);

    // Mantém a clareira central e a toca livres
    if (Math.hypot(x, z) < 9.0) continue;
    if (Math.hypot(x - DEN_X, z - DEN_Z) < 7.5) continue;

    const y = getTerrainHeight(x, z);
    if (y < WATER_LEVEL + 1.25 || y > 11.5) continue;

    if (treeHash.hasNearby(x, z, 7.2)) continue;

    treeHash.insert(x, z, 3.2);
    trees.push({
      x,
      y: y - 0.22,
      z,
      scale: 0.8 + rng() * 0.65,
      yaw: rng() * Math.PI * 2,
    });
  }

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  // --- InstancedMesh: 150 Árvores (troncos + copas com vento) ---
  let treeCollisionMesh = null;
  if (trees.length > 0) {
    const trunkGeom = createTreeTrunkGeometry();
    const trunkMat = new THREE.MeshStandardMaterial({
      color: 0x6b4423,
      roughness: 0.92,
      metalness: 0.0,
    });

    const canopyGeom = createLayeredCanopyGeometry();
    const canopyMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.82,
      metalness: 0.02,
    });
    applyWindShader(canopyMat, {
      minHeight: 1.8,
      ampX: 0.065,
      ampZ: 0.04,
      cacheKey: 'tree-canopy-wind',
    });

    const trunkInst = new THREE.InstancedMesh(trunkGeom, trunkMat, trees.length);
    const canopyInst = new THREE.InstancedMesh(canopyGeom, canopyMat, trees.length);
    trunkInst.castShadow = true;
    trunkInst.receiveShadow = true;
    canopyInst.castShadow = true;
    canopyInst.receiveShadow = true;

    const greens = ['#2e7d32', '#3d8f40', '#4ea346', '#5fb34a', '#357239', '#78ad3e'];

    const colCylinders = [];
    const cylTemplate = new THREE.CylinderGeometry(0.32, 0.42, 2.8, 6);
    const colMatrix = new THREE.Matrix4();
    const colPos = new THREE.Vector3();
    const colQuat = new THREE.Quaternion();
    const colScale = new THREE.Vector3();
    const yAxis = new THREE.Vector3(0, 1, 0);

    for (let i = 0; i < trees.length; i++) {
      const t = trees[i];
      dummy.position.set(t.x, t.y, t.z);
      dummy.rotation.set(0, t.yaw, 0);
      dummy.scale.setScalar(t.scale);
      dummy.updateMatrix();

      trunkInst.setMatrixAt(i, dummy.matrix);
      canopyInst.setMatrixAt(i, dummy.matrix);
      color.set(greens[i % greens.length]);
      canopyInst.setColorAt(i, color);

      // Cilindro de colisão do tronco para o MeshBVH
      const cylGeom = cylTemplate.clone();
      colPos.set(t.x, t.y + 1.4 * t.scale, t.z);
      colQuat.setFromAxisAngle(yAxis, t.yaw);
      colScale.setScalar(t.scale);
      colMatrix.compose(colPos, colQuat, colScale);
      cylGeom.applyMatrix4(colMatrix);
      colCylinders.push(cylGeom);
    }

    cylTemplate.dispose();

    trunkInst.instanceMatrix.needsUpdate = true;
    trunkInst.computeBoundingSphere();
    canopyInst.instanceMatrix.needsUpdate = true;
    if (canopyInst.instanceColor) canopyInst.instanceColor.needsUpdate = true;
    canopyInst.computeBoundingSphere();

    scene.add(trunkInst, canopyInst);

    const mergedTrunks = mergeGeometries(colCylinders, false);
    for (const c of colCylinders) c.dispose();
    if (mergedTrunks) {
      treeCollisionMesh = new THREE.Mesh(mergedTrunks);
    }
  }

  // --- InstancedMesh: Tufos de grama com vento ---
  const grassPositions = [];
  const TARGET_GRASS = 2200;
  let grassAttempts = 0;

  while (grassPositions.length < TARGET_GRASS && grassAttempts < 12000) {
    grassAttempts++;
    const x = (rng() - 0.5) * (TERRAIN_SIZE - 24);
    const z = (rng() - 0.5) * (TERRAIN_SIZE - 24);
    if (Math.hypot(x, z) < 2.5) continue;
    if (Math.hypot(x - DEN_X, z - DEN_Z) < 4.5) continue;

    const y = getTerrainHeight(x, z);
    if (y < WATER_LEVEL + 1.15 || y > 7.6) continue;

    grassPositions.push({
      x,
      y: y - 0.04,
      z,
      scale: 0.75 + rng() * 0.7,
      yaw: rng() * Math.PI * 2,
    });
  }

  if (grassPositions.length > 0) {
    const grassGeom = createGrassTuftGeometry();
    const grassMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.88,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });
    applyWindShader(grassMat, {
      minHeight: 0.0,
      ampX: 0.24,
      ampZ: 0.14,
      cacheKey: 'grass-tuft-wind',
    });

    const grassInst = new THREE.InstancedMesh(
      grassGeom,
      grassMat,
      grassPositions.length
    );
    grassInst.castShadow = false;
    grassInst.receiveShadow = true;

    const grassPalette = ['#63ab42', '#529938', '#78ba4c', '#4a8c32', '#82bf56'];

    for (let i = 0; i < grassPositions.length; i++) {
      const g = grassPositions[i];
      dummy.position.set(g.x, g.y, g.z);
      dummy.rotation.set(0, g.yaw, 0);
      dummy.scale.setScalar(g.scale);
      dummy.updateMatrix();

      grassInst.setMatrixAt(i, dummy.matrix);
      color.set(grassPalette[i % grassPalette.length]);
      grassInst.setColorAt(i, color);
    }

    grassInst.instanceMatrix.needsUpdate = true;
    if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
    grassInst.computeBoundingSphere();

    scene.add(grassInst);
  }

  function update(elapsedTime) {
    windUniforms.uTime.value = elapsedTime;
  }

  return {
    windUniforms,
    natureStats: {
      treeCollisionMesh,
      treeCount: trees.length,
      grassCount: grassPositions.length,
    },
    update,
  };
}
