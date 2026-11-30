import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MeshBVH, StaticGeometryGenerator } from 'three-mesh-bvh';
import { getTerrainHeight } from '../world/terrain.js';

function buildFallbackMergedGeometry(objects) {
  const list = Array.isArray(objects) ? objects : [objects];
  const geometries = [];

  for (const root of list) {
    if (!root) continue;
    root.updateMatrixWorld(true);
    root.traverseVisible((child) => {
      if (!child.isMesh || !child.geometry?.attributes?.position) return;

      const srcGeom = child.geometry;
      const nonIndexed = srcGeom.index ? srcGeom.toNonIndexed() : srcGeom;
      const posAttr = nonIndexed.attributes.position;

      const cleanGeom = new THREE.BufferGeometry();
      const posArray = new Float32Array(posAttr.count * 3);
      for (let i = 0; i < posAttr.count; i++) {
        posArray[i * 3] = posAttr.getX(i);
        posArray[i * 3 + 1] = posAttr.getY(i);
        posArray[i * 3 + 2] = posAttr.getZ(i);
      }
      cleanGeom.setAttribute('position', new THREE.BufferAttribute(posArray, 3));
      cleanGeom.applyMatrix4(child.matrixWorld);
      geometries.push(cleanGeom);

      if (srcGeom.index) {
        nonIndexed.dispose();
      }
    });
  }

  if (geometries.length === 0) {
    throw new Error('Nenhuma malha com geometria válida encontrada para colisão.');
  }

  const merged = mergeGeometries(geometries, false);
  for (const g of geometries) {
    g.dispose();
  }
  if (!merged) {
    throw new Error('Falha ao mesclar geometrias para colisão.');
  }
  return merged;
}

function buildMergedCollisionGeometry(objects) {
  const list = (Array.isArray(objects) ? objects : [objects]).filter(Boolean);
  for (const obj of list) {
    obj.updateMatrixWorld(true);
  }

  const staticGenerator = new StaticGeometryGenerator(list);
  staticGenerator.attributes = ['position'];
  staticGenerator.useGroups = false;

  const meshes = staticGenerator.meshes;
  if (meshes.length === 0) {
    throw new Error('Nenhuma malha visível encontrada para gerar BVH.');
  }

  const firstIndexed = meshes[0].geometry.index !== null;
  const uniformIndexing = meshes.every(
    (mesh) => (mesh.geometry.index !== null) === firstIndexed
  );

  if (uniformIndexing) {
    try {
      return staticGenerator.generate();
    } catch {
      // Fallback caso atributos ou tipos de buffer variem entre submalhas
    }
  }

  return buildFallbackMergedGeometry(list);
}

export function createWorldCollision(scene, terrainMesh, treeCollisionMesh) {
  const collisionTargets = [terrainMesh, treeCollisionMesh].filter(Boolean);
  const mergedGeometry = buildMergedCollisionGeometry(collisionTargets);
  mergedGeometry.boundsTree = new MeshBVH(mergedGeometry);

  if (treeCollisionMesh) {
    treeCollisionMesh.geometry.dispose();
  }

  const collider = new THREE.Mesh(
    mergedGeometry,
    new THREE.MeshBasicMaterial({
      side: THREE.DoubleSide,
      visible: false,
    })
  );
  scene.add(collider);
  collider.updateMatrixWorld(true);

  const colliderInvMatrix = new THREE.Matrix4().copy(collider.matrixWorld).invert();
  const terrainBox = new THREE.Box3().setFromObject(terrainMesh);
  const minWorldY = terrainBox.min.y;

  const spawnRaycaster = new THREE.Raycaster();
  spawnRaycaster.firstHitOnly = true;
  spawnRaycaster.set(new THREE.Vector3(0, 50, 0), new THREE.Vector3(0, -1, 0));
  spawnRaycaster.far = 120;

  const spawnPoint = new THREE.Vector3(0, 5, 0);
  const hits = spawnRaycaster.intersectObject(collider, false);
  if (hits.length > 0) {
    spawnPoint.set(hits[0].point.x, hits[0].point.y + 0.5, hits[0].point.z);
  } else {
    spawnPoint.set(0, getTerrainHeight(0, 0) + 0.5, 0);
  }

  return {
    collider,
    colliderInvMatrix,
    minWorldY,
    spawnPoint,
  };
}
