import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import {
  DEN_SAFE_RADIUS,
  DEN_X,
  DEN_Z,
  PUP_COUNT,
  PUP_FORMATION_OFFSETS,
  PUP_HEIGHT,
  PUP_RESCUE_RADIUS,
  TERRAIN_SIZE,
  WATER_LEVEL,
} from '../config/constants.js';
import { mulberry32 } from '../utils/math.js';
import { getTerrainHeight } from '../world/terrain.js';

const PUP_STATE_MAP = {
  idle: { key: 'idle', timeScale: 1.0 },
  walk: { key: 'walk', timeScale: 1.1 },
  run: { key: 'run', timeScale: 1.15 },
  swimIdle: { key: 'walk', timeScale: 0.55 },
  swim: { key: 'walk', timeScale: 0.9 },
};

function fadePupToState(pup, newState, duration = 0.2) {
  if (!pup.mixer) return;
  const spec = PUP_STATE_MAP[newState];
  if (!spec || newState === pup.activeState) return;

  const nextAction = pup.actions[spec.key];
  if (!nextAction) return;

  const prevAction = pup.activeAction;
  pup.activeAction = nextAction;
  pup.activeState = newState;

  if (prevAction === nextAction) {
    nextAction.setEffectiveTimeScale(spec.timeScale);
    if (!nextAction.isRunning()) {
      nextAction.play();
    }
    return;
  }

  nextAction.reset();
  nextAction.setEffectiveTimeScale(spec.timeScale);
  nextAction.setEffectiveWeight(1);
  nextAction.play();

  if (prevAction) {
    nextAction.crossFadeFrom(prevAction, duration, true);
  }
}

export function createFoxPupsManager(
  scene,
  { denPosition, denFacingYaw, denHomeSpots, onPupFound, onPupSafe } = {}
) {
  const foxPups = [];
  let safePupsCount = 0;

  function initFromTemplate(sourceScene, clips) {
    const rng = mulberry32(445566);
    const spots = [];

    // Garante 1 perto da margem da lagoa, 1 em colina e os demais nas clareiras
    const pickSpot = (predicate) => {
      let tries = 0;
      while (tries < 3000) {
        tries++;
        const x = (rng() - 0.5) * (TERRAIN_SIZE - 56);
        const z = (rng() - 0.5) * (TERRAIN_SIZE - 56);
        if (Math.hypot(x, z) < 28) continue;
        if (Math.hypot(x - DEN_X, z - DEN_Z) < 22) continue;
        const y = getTerrainHeight(x, z);
        if (!predicate(x, z, y)) continue;
        if (spots.some((s) => Math.hypot(x - s.x, z - s.z) < 36)) continue;
        spots.push({ x, y, z });
        return;
      }
    };

    pickSpot((x, z, y) => y >= WATER_LEVEL + 0.7 && y <= 2.4 && Math.hypot(x - 28, z + 24) < 62);
    pickSpot((_, __, y) => y >= 5.5 && y <= 10.5);
    while (spots.length < PUP_COUNT) {
      pickSpot((_, __, y) => y >= 1.5 && y <= 7.0);
    }

    const findClip = (keywords, fallbackIdx) => {
      for (const kw of keywords) {
        const exact = clips.find((c) => c.name.toLowerCase() === kw);
        if (exact) return exact;
      }
      for (const kw of keywords) {
        const partial = clips.find((c) => c.name.toLowerCase().includes(kw));
        if (partial) return partial;
      }
      return clips[fallbackIdx] || clips[0] || null;
    };

    const idleClip = findClip(['survey', 'idle'], 0);
    const walkClip = findClip(['walk'], 1);
    const runClip = findClip(['run'], 2);

    const furTints = ['#ffffff', '#ffe6cc', '#f6d8be', '#ffdcc4'];
    const markerGeom = new THREE.OctahedronGeometry(0.18, 0);
    const markerMat = new THREE.MeshBasicMaterial({
      color: 0xfb7185,
      transparent: true,
      opacity: 0.9,
    });
    const ringGeom = new THREE.RingGeometry(0.4, 0.65, 24);
    ringGeom.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xfb7185,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    for (let i = 0; i < spots.length; i++) {
      const spot = spots[i];
      const pupModel = SkeletonUtils.clone(sourceScene);
      const tint = new THREE.Color(furTints[i % furTints.length]);

      pupModel.traverse((child) => {
        if (child.isMesh || child.isSkinnedMesh) {
          child.castShadow = true;
          child.receiveShadow = true;
          child.frustumCulled = false;
          if (child.material) {
            child.material = child.material.clone();
            if (child.material.color) {
              child.material.color.multiply(tint);
            }
          }
        }
      });

      const mixer = new THREE.AnimationMixer(pupModel);
      const actions = {};
      if (idleClip) actions.idle = mixer.clipAction(idleClip);
      if (walkClip) actions.walk = mixer.clipAction(walkClip);
      if (runClip) actions.run = mixer.clipAction(runClip);

      let activeAction = null;
      if (actions.idle) {
        activeAction = actions.idle;
        activeAction.play();
        mixer.update(0);
      }

      const updatePupSkeletons = () => {
        pupModel.updateMatrixWorld(true);
        pupModel.traverse((child) => {
          if (child.isSkinnedMesh && child.skeleton) {
            child.skeleton.update();
            child.computeBoundingBox();
          }
        });
      };

      pupModel.position.set(0, 0, 0);
      updatePupSkeletons();
      const rawBox = new THREE.Box3().setFromObject(pupModel);
      const rawHeight = rawBox.max.y - rawBox.min.y;
      if (Number.isFinite(rawHeight) && rawHeight > 1e-4) {
        pupModel.scale.multiplyScalar(PUP_HEIGHT / rawHeight);
      }

      updatePupSkeletons();
      const scaledBox = new THREE.Box3().setFromObject(pupModel);
      const scaledCenter = scaledBox.getCenter(new THREE.Vector3());
      if (Number.isFinite(scaledCenter.x)) pupModel.position.x -= scaledCenter.x;
      if (Number.isFinite(scaledCenter.z)) pupModel.position.z -= scaledCenter.z;
      if (Number.isFinite(scaledBox.min.y)) pupModel.position.y -= scaledBox.min.y;

      const pupRoot = new THREE.Group();
      const pupPivot = new THREE.Group();
      pupPivot.add(pupModel);
      pupRoot.add(pupPivot);
      pupRoot.position.set(spot.x, spot.y, spot.z);
      pupRoot.rotation.y = rng() * Math.PI * 2;

      const beacon = new THREE.Group();
      const diamond = new THREE.Mesh(markerGeom, markerMat);
      diamond.position.y = 1.2;
      const groundRing = new THREE.Mesh(ringGeom, ringMat);
      groundRing.position.y = 0.05;
      beacon.add(diamond, groundRing);
      pupRoot.add(beacon);

      scene.add(pupRoot);

      foxPups.push({
        root: pupRoot,
        pivot: pupPivot,
        beacon,
        diamond,
        mixer,
        actions,
        activeAction,
        activeState: 'idle',
        state: 'lost',
        homeSlot: -1,
        initialPosition: new THREE.Vector3(spot.x, spot.y, spot.z),
        phase: rng() * Math.PI * 2,
      });
    }
  }

  function getFollowingCount() {
    let count = 0;
    for (let i = 0; i < foxPups.length; i++) {
      if (foxPups[i].state === 'following') count++;
    }
    return count;
  }

  function update(dt, timeSec, player) {
    const maxCoord = TERRAIN_SIZE * 0.5 - 3;
    const playerDistToDen = Math.hypot(
      player.position.x - denPosition.x,
      player.position.z - denPosition.z
    );
    let followingSlot = 0;

    for (let i = 0; i < foxPups.length; i++) {
      const pup = foxPups[i];
      pup.mixer.update(dt);

      if (pup.state === 'lost') {
        pup.diamond.position.y = 1.2 + Math.sin(timeSec * 3.0 + pup.phase) * 0.14;
        pup.diamond.rotation.y += dt * 1.8;

        const dx = player.position.x - pup.root.position.x;
        const dz = player.position.z - pup.root.position.z;
        if (
          dx * dx + dz * dz < PUP_RESCUE_RADIUS * PUP_RESCUE_RADIUS &&
          Math.abs(player.position.y - pup.root.position.y) < 2.6
        ) {
          pup.state = 'following';
          pup.beacon.visible = false;

          const totalDiscovered = foxPups.filter((p) => p.state !== 'lost').length;
          if (onPupFound) {
            onPupFound({
              pup,
              foundCount: totalDiscovered,
              safeCount: safePupsCount,
              followingCount: getFollowingCount(),
              totalCount: foxPups.length,
            });
          }
        }
        continue;
      }

      if (pup.state === 'safe') {
        const homeSpot = denHomeSpots[pup.homeSlot % denHomeSpots.length];
        const dx = homeSpot.x - pup.root.position.x;
        const dz = homeSpot.z - pup.root.position.z;
        const dist = Math.hypot(dx, dz);

        if (dist > 0.35) {
          const step = Math.min(dist, 3.4 * dt);
          pup.root.position.x += (dx / dist) * step;
          pup.root.position.z += (dz / dist) * step;
          const targetYaw = Math.atan2(dx, dz);
          const yawDiff = Math.atan2(
            Math.sin(targetYaw - pup.root.rotation.y),
            Math.cos(targetYaw - pup.root.rotation.y)
          );
          pup.root.rotation.y += yawDiff * Math.min(1, 10 * dt);
          fadePupToState(pup, 'walk', 0.2);
        } else {
          const nearMom = playerDistToDen < 8.0;
          const desiredYaw = nearMom
            ? Math.atan2(
                player.position.x - pup.root.position.x,
                player.position.z - pup.root.position.z
              )
            : denFacingYaw;
          const yawDiff = Math.atan2(
            Math.sin(desiredYaw - pup.root.rotation.y),
            Math.cos(desiredYaw - pup.root.rotation.y)
          );
          pup.root.rotation.y += yawDiff * Math.min(1, 5 * dt);
          fadePupToState(pup, 'idle', 0.25);
        }

        const groundY = getTerrainHeight(pup.root.position.x, pup.root.position.z);
        pup.root.position.y += (groundY - pup.root.position.y) * Math.min(1, 14 * dt);
        pup.pivot.rotation.x += (0 - pup.pivot.rotation.x) * Math.min(1, 8 * dt);
        pup.pivot.rotation.z += (0 - pup.pivot.rotation.z) * Math.min(1, 8 * dt);
        continue;
      }

      // Estado 'following': verifica entrega segura ao se aproximar da Toca
      const pupDistToDen = Math.hypot(
        pup.root.position.x - denPosition.x,
        pup.root.position.z - denPosition.z
      );
      if (playerDistToDen < DEN_SAFE_RADIUS || pupDistToDen < DEN_SAFE_RADIUS * 0.85) {
        pup.state = 'safe';
        pup.homeSlot = safePupsCount;
        safePupsCount++;

        const homeSpot = denHomeSpots[pup.homeSlot % denHomeSpots.length];
        if (onPupSafe) {
          onPupSafe({
            pup,
            homeSpot,
            safeCount: safePupsCount,
            followingCount: getFollowingCount(),
            totalCount: foxPups.length,
            allSafe: safePupsCount >= foxPups.length,
          });
        }
        continue;
      }

      // Segue em formação atrás da raposa principal
      const slot = PUP_FORMATION_OFFSETS[followingSlot % PUP_FORMATION_OFFSETS.length];
      followingSlot++;
      const cosY = Math.cos(player.rotation.y);
      const sinY = Math.sin(player.rotation.y);
      let targetX = player.position.x + slot.x * cosY + slot.z * sinY;
      let targetZ = player.position.z - slot.x * sinY + slot.z * cosY;

      // Separação suave entre filhotes que estão seguindo
      for (let j = 0; j < foxPups.length; j++) {
        if (i === j || foxPups[j].state !== 'following') continue;
        const ox = pup.root.position.x - foxPups[j].root.position.x;
        const oz = pup.root.position.z - foxPups[j].root.position.z;
        const sepDist = Math.hypot(ox, oz);
        if (sepDist > 0.001 && sepDist < 1.05) {
          const push = (1.05 - sepDist) * 0.8;
          targetX += (ox / sepDist) * push;
          targetZ += (oz / sepDist) * push;
        }
      }

      const dx = targetX - pup.root.position.x;
      const dz = targetZ - pup.root.position.z;
      const dist = Math.hypot(dx, dz);

      let isPupMoving = false;
      let isPupRunning = false;

      if (dist > 35) {
        pup.root.position.x = Math.max(-maxCoord, Math.min(maxCoord, targetX));
        pup.root.position.z = Math.max(-maxCoord, Math.min(maxCoord, targetZ));
      } else if (dist > 0.65) {
        isPupMoving = true;
        isPupRunning = dist > 3.6;

        const speed = isPupRunning
          ? Math.min(12.2, 7.2 + (dist - 3.6) * 0.9)
          : Math.min(6.2, 3.0 + dist * 0.9);
        const step = Math.min(dist - 0.35, speed * dt);

        pup.root.position.x = Math.max(
          -maxCoord,
          Math.min(maxCoord, pup.root.position.x + (dx / dist) * step)
        );
        pup.root.position.z = Math.max(
          -maxCoord,
          Math.min(maxCoord, pup.root.position.z + (dz / dist) * step)
        );

        const targetYaw = Math.atan2(dx, dz);
        const yawDiff = Math.atan2(
          Math.sin(targetYaw - pup.root.rotation.y),
          Math.cos(targetYaw - pup.root.rotation.y)
        );
        pup.root.rotation.y += yawDiff * Math.min(1, 10 * dt);
      } else {
        const yawDiff = Math.atan2(
          Math.sin(player.rotation.y - pup.root.rotation.y),
          Math.cos(player.rotation.y - pup.root.rotation.y)
        );
        pup.root.rotation.y += yawDiff * Math.min(1, 4 * dt);
      }

      const groundY = getTerrainHeight(pup.root.position.x, pup.root.position.z);
      const waterDepth = WATER_LEVEL - groundY;
      const pupSwimming = waterDepth > 0.22;

      if (pupSwimming) {
        const swimY = WATER_LEVEL - 0.22 + Math.sin(timeSec * 3.0 + pup.phase) * 0.04;
        pup.root.position.y += (swimY - pup.root.position.y) * Math.min(1, 10 * dt);
        pup.pivot.rotation.x += (-0.16 - pup.pivot.rotation.x) * Math.min(1, 8 * dt);
        pup.pivot.rotation.z +=
          (Math.sin(timeSec * 5.5 + pup.phase) * 0.06 - pup.pivot.rotation.z) *
          Math.min(1, 8 * dt);
        fadePupToState(pup, isPupMoving ? 'swim' : 'swimIdle', 0.2);
      } else {
        pup.root.position.y += (groundY - pup.root.position.y) * Math.min(1, 14 * dt);
        pup.pivot.rotation.x += (0 - pup.pivot.rotation.x) * Math.min(1, 8 * dt);
        pup.pivot.rotation.z += (0 - pup.pivot.rotation.z) * Math.min(1, 8 * dt);
        if (!isPupMoving) {
          fadePupToState(pup, 'idle', 0.2);
        } else if (isPupRunning) {
          fadePupToState(pup, 'run', 0.2);
        } else {
          fadePupToState(pup, 'walk', 0.2);
        }
      }
    }
  }

  function repositionFollowingAround(player) {
    let followingIdx = 0;
    for (let i = 0; i < foxPups.length; i++) {
      const pup = foxPups[i];
      if (pup.state !== 'following') continue;
      const slot = PUP_FORMATION_OFFSETS[followingIdx % PUP_FORMATION_OFFSETS.length];
      followingIdx++;
      const px = player.position.x + slot.x;
      const pz = player.position.z + slot.z;
      pup.root.position.set(px, getTerrainHeight(px, pz), pz);
      pup.root.rotation.y = player.rotation.y;
    }
  }

  function reset() {
    safePupsCount = 0;
    for (let i = 0; i < foxPups.length; i++) {
      const pup = foxPups[i];
      pup.state = 'lost';
      pup.homeSlot = -1;
      pup.beacon.visible = true;
      pup.pivot.rotation.set(0, 0, 0);
      pup.root.position.copy(pup.initialPosition);
      fadePupToState(pup, 'idle', 0.1);
    }
  }

  return {
    pups: foxPups,
    getSafeCount: () => safePupsCount,
    getTotalCount: () => foxPups.length,
    getFollowingCount,
    hasFollowing: () => foxPups.some((p) => p.state === 'following'),
    initFromTemplate,
    update,
    repositionFollowingAround,
    reset,
  };
}
