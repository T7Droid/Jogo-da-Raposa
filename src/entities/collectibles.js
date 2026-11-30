import * as THREE from 'three';
import {
  COLLECTIBLE_COUNT,
  COLLECT_RADIUS,
  TERRAIN_SIZE,
  WATER_LEVEL,
} from '../config/constants.js';
import { mulberry32 } from '../utils/math.js';
import { getTerrainHeight } from '../world/terrain.js';

const BURST_PARTICLE_COUNT = 36;

export function createCollectibles(scene, { onCollect } = {}) {
  const collectibles = [];
  let collectedCount = 0;

  const burstPositions = new Float32Array(BURST_PARTICLE_COUNT * 3);
  const burstVelocities = new Float32Array(BURST_PARTICLE_COUNT * 3);
  let burstTimer = 0;

  const rng = mulberry32(998877);

  const coreGeom = new THREE.OctahedronGeometry(0.32, 1);
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xff9f1c,
    emissiveIntensity: 1.35,
    roughness: 0.25,
    metalness: 0.2,
  });

  const haloGeom = new THREE.TorusGeometry(0.52, 0.035, 8, 24);
  const haloMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.85,
  });

  const baseRingGeom = new THREE.RingGeometry(0.32, 0.62, 24);
  baseRingGeom.rotateX(-Math.PI / 2);
  const baseRingMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const isFarEnough = (x, z, minDist = 22) => {
    if (Math.hypot(x, z) < 12) return false;
    for (let i = 0; i < collectibles.length; i++) {
      const c = collectibles[i];
      if (Math.hypot(x - c.position.x, z - c.position.z) < minDist) {
        return false;
      }
    }
    return true;
  };

  const spawnBiomeCollectibles = (targetCount, predicate, yOffsetFn) => {
    let placed = 0;
    let tries = 0;
    while (placed < targetCount && tries < 3000) {
      tries++;
      const x = (rng() - 0.5) * (TERRAIN_SIZE - 40);
      const z = (rng() - 0.5) * (TERRAIN_SIZE - 40);
      const terrainY = getTerrainHeight(x, z);
      if (!predicate(terrainY)) continue;
      if (!isFarEnough(x, z)) continue;

      const group = new THREE.Group();
      const baseY = yOffsetFn(terrainY);
      group.position.set(x, baseY, z);

      const core = new THREE.Mesh(coreGeom, coreMat);
      core.castShadow = true;

      const halo = new THREE.Mesh(haloGeom, haloMat);
      halo.rotation.x = Math.PI * 0.35;

      const baseRing = new THREE.Mesh(baseRingGeom, baseRingMat);
      baseRing.position.y = -0.68;

      group.add(core, halo, baseRing);
      scene.add(group);

      collectibles.push({
        group,
        core,
        halo,
        position: new THREE.Vector3(x, baseY, z),
        groundY: Math.max(terrainY, WATER_LEVEL - 0.4),
        baseY,
        phase: rng() * Math.PI * 2,
        collected: false,
      });
      placed++;
    }
  };

  // 4 na lagoa (recompensa nadar), 4 no alto das colinas e 7 nas clareiras
  spawnBiomeCollectibles(4, (y) => y < WATER_LEVEL - 0.55, () => WATER_LEVEL + 0.75);
  spawnBiomeCollectibles(4, (y) => y > 6.0 && y < 13.5, (y) => y + 1.05);
  spawnBiomeCollectibles(
    COLLECTIBLE_COUNT - collectibles.length,
    (y) => y >= 1.3 && y <= 6.0,
    (y) => y + 1.05
  );

  // Pool de faíscas douradas para o efeito de coleta
  const burstGeom = new THREE.BufferGeometry();
  burstGeom.setAttribute('position', new THREE.BufferAttribute(burstPositions, 3));
  const burstMat = new THREE.PointsMaterial({
    size: 0.36,
    color: 0xfef08a,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const burstPoints = new THREE.Points(burstGeom, burstMat);
  burstPoints.visible = false;
  burstPoints.frustumCulled = false;
  scene.add(burstPoints);

  function triggerBurst(origin) {
    const burstRng = mulberry32(Math.floor(performance.now()) & 0xffff);
    for (let i = 0; i < BURST_PARTICLE_COUNT; i++) {
      const idx = i * 3;
      burstPositions[idx] = origin.x;
      burstPositions[idx + 1] = origin.y;
      burstPositions[idx + 2] = origin.z;

      const angle = burstRng() * Math.PI * 2;
      const speed = 1.6 + burstRng() * 3.2;
      burstVelocities[idx] = Math.cos(angle) * speed;
      burstVelocities[idx + 1] = 2.2 + burstRng() * 3.8;
      burstVelocities[idx + 2] = Math.sin(angle) * speed;
    }
    burstPoints.geometry.attributes.position.needsUpdate = true;
    burstPoints.visible = true;
    burstTimer = 0.85;
  }

  function update(dt, timeSec, playerPosition) {
    for (let i = 0; i < collectibles.length; i++) {
      const item = collectibles[i];
      if (item.collected) continue;

      item.group.position.y = item.baseY + Math.sin(timeSec * 2.6 + item.phase) * 0.18;
      item.core.rotation.y += dt * 1.8;
      item.halo.rotation.z += dt * 1.4;
      item.halo.rotation.y += dt * 0.9;

      const dx = playerPosition.x - item.position.x;
      const dz = playerPosition.z - item.position.z;
      if (
        dx * dx + dz * dz < COLLECT_RADIUS * COLLECT_RADIUS &&
        Math.abs(playerPosition.y - item.groundY) < 2.4
      ) {
        item.collected = true;
        item.group.visible = false;
        collectedCount++;

        triggerBurst(item.group.position);

        if (onCollect) {
          onCollect({
            item,
            collectedCount,
            totalCount: collectibles.length,
          });
        }
      }
    }

    if (burstTimer > 0) {
      burstTimer = Math.max(0, burstTimer - dt);
      const posAttr = burstPoints.geometry.attributes.position;
      for (let i = 0; i < BURST_PARTICLE_COUNT; i++) {
        const idx = i * 3;
        burstPositions[idx] += burstVelocities[idx] * dt;
        burstPositions[idx + 1] += burstVelocities[idx + 1] * dt;
        burstPositions[idx + 2] += burstVelocities[idx + 2] * dt;
        burstVelocities[idx + 1] -= 6.5 * dt;
      }
      posAttr.needsUpdate = true;
      burstPoints.material.opacity = burstTimer / 0.85;
      if (burstTimer <= 0) {
        burstPoints.visible = false;
      }
    }
  }

  function reset() {
    collectedCount = 0;
    for (let i = 0; i < collectibles.length; i++) {
      collectibles[i].collected = false;
      collectibles[i].group.visible = true;
    }
  }

  return {
    items: collectibles,
    getCollectedCount: () => collectedCount,
    getTotalCount: () => collectibles.length,
    triggerBurst,
    update,
    reset,
  };
}
