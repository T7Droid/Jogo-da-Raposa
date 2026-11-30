import * as THREE from 'three';
import {
  COYOTE_TIME,
  GRAVITY,
  JUMP_VELOCITY,
  MODEL_FOX_PATH,
  PHYSICS_STEPS,
  RUN_SPEED,
  STEALTH_SPEED,
  SWIM_DEPTH_THRESHOLD,
  SWIM_EXIT_DEPTH,
  SWIM_FAST_SPEED,
  SWIM_SPEED,
  SWIM_WATER_OFFSET,
  TARGET_FOX_HEIGHT,
  TERMINAL_VELOCITY,
  TERRAIN_SIZE,
  WALK_SPEED,
  WATER_LEVEL,
  capsuleInfo,
} from '../config/constants.js';
import { getTerrainHeight } from '../world/terrain.js';

const FOX_STATE_MAP = {
  idle: { key: 'idle', timeScale: 1.0 },
  stealthIdle: { key: 'idle', timeScale: 0.75 },
  stealth: { key: 'walk', timeScale: 0.55 },
  walk: { key: 'walk', timeScale: 1.0 },
  run: { key: 'run', timeScale: 1.0 },
  swimIdle: { key: 'walk', timeScale: 0.55 },
  swim: { key: 'walk', timeScale: 0.85 },
  swimFast: { key: 'walk', timeScale: 1.25 },
};

export function createPlayerFox(scene, { onModelLoaded, onAfterReset } = {}) {
  const player = new THREE.Group();
  player.visible = false;
  scene.add(player);

  const foxPivot = new THREE.Group();
  player.add(foxPivot);

  let foxMixer = null;
  const foxActions = {};
  let activeFoxAction = null;
  let activeFoxState = '';

  function fadeFoxToState(newState, duration = 0.2) {
    if (!foxMixer) return;
    const spec = FOX_STATE_MAP[newState];
    if (!spec || newState === activeFoxState) return;

    const nextAction = foxActions[spec.key];
    if (!nextAction) return;

    const prevAction = activeFoxAction;
    activeFoxAction = nextAction;
    activeFoxState = newState;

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

  function loadModel(loader) {
    loader.load(
      MODEL_FOX_PATH,
      (gltf) => {
        const model = gltf.scene;

        model.traverse((child) => {
          if (child.isMesh || child.isSkinnedMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
            child.frustumCulled = false;
          }
        });

        // Fox.glb já olha originalmente para +Z
        model.rotation.y = 0;

        const clips = gltf.animations || [];

        // Cria os 4 filhotes antes de alterar a escala/posição do modelo original
        if (onModelLoaded) {
          onModelLoaded(model, clips);
        }

        foxMixer = new THREE.AnimationMixer(model);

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

        if (idleClip) foxActions.idle = foxMixer.clipAction(idleClip);
        if (walkClip) foxActions.walk = foxMixer.clipAction(walkClip);
        if (runClip) foxActions.run = foxMixer.clipAction(runClip);

        if (foxActions.idle) {
          activeFoxAction = foxActions.idle;
          activeFoxState = 'idle';
          activeFoxAction.play();
          foxMixer.update(0);
        }

        const updateSkeletons = () => {
          model.updateMatrixWorld(true);
          model.traverse((child) => {
            if (child.isSkinnedMesh && child.skeleton) {
              child.skeleton.update();
              child.computeBoundingBox();
            }
          });
        };

        model.position.set(0, 0, 0);
        updateSkeletons();
        const rawBox = new THREE.Box3().setFromObject(model);
        const rawHeight = rawBox.max.y - rawBox.min.y;
        if (Number.isFinite(rawHeight) && rawHeight > 1e-4) {
          model.scale.multiplyScalar(TARGET_FOX_HEIGHT / rawHeight);
        }

        updateSkeletons();
        const scaledBox = new THREE.Box3().setFromObject(model);
        const scaledCenter = scaledBox.getCenter(new THREE.Vector3());
        if (Number.isFinite(scaledCenter.x)) {
          model.position.x -= scaledCenter.x;
        }
        if (Number.isFinite(scaledCenter.z)) {
          model.position.z -= scaledCenter.z;
        }
        if (Number.isFinite(scaledBox.min.y)) {
          model.position.y -= scaledBox.min.y;
        }

        foxPivot.add(model);
        foxPivot.updateMatrixWorld(true);
      },
      undefined,
      (error) => {
        console.error(`Erro ao carregar ${MODEL_FOX_PATH}:`, error);
      }
    );
  }

  // Anéis concêntricos de espuma na superfície da água enquanto a raposa nada
  const swimRipplesGroup = new THREE.Group();
  swimRipplesGroup.visible = false;
  const swimRippleRings = [];
  const rippleGeom = new THREE.RingGeometry(0.42, 0.54, 32);
  rippleGeom.rotateX(-Math.PI / 2);

  for (let i = 0; i < 2; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xe6faff,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(rippleGeom, mat);
    swimRipplesGroup.add(ring);
    swimRippleRings.push(ring);
  }
  scene.add(swimRipplesGroup);

  const playerVelocity = new THREE.Vector3();
  let playerIsOnGround = false;
  let coyoteTimer = 0;
  let isSwimming = false;
  let isCrouching = false;
  let isFoxMoving = false;

  // Vetores temporários pré-alocados para física e câmera (zero GC por frame)
  const tempBox = new THREE.Box3();
  const tempSegment = new THREE.Line3();
  const origStart = new THREE.Vector3();
  const tempVector = new THREE.Vector3();
  const tempVector2 = new THREE.Vector3();
  const triNormal = new THREE.Vector3();
  const deltaVector = new THREE.Vector3();

  const camForward = new THREE.Vector3();
  const camRight = new THREE.Vector3();
  const moveDir = new THREE.Vector3();
  const upVector = new THREE.Vector3(0, 1, 0);

  const desiredTarget = new THREE.Vector3();
  const cameraDelta = new THREE.Vector3();
  const savedCamPos = new THREE.Vector3();
  const camRayDir = new THREE.Vector3();
  const camProbeOrigin = new THREE.Vector3();
  const downDir = new THREE.Vector3(0, -1, 0);
  const cameraRaycaster = new THREE.Raycaster();
  cameraRaycaster.firstHitOnly = true;

  function reset(spawnPoint, camera, controls, orbitState) {
    player.position.copy(spawnPoint);
    player.rotation.y = 0;
    playerVelocity.set(0, 0, 0);
    playerIsOnGround = false;
    coyoteTimer = 0;
    isSwimming = false;
    isCrouching = false;
    isFoxMoving = false;
    orbitState.forceRecenterCamera = false;
    orbitState.manualOrbitCooldown = 0;
    foxPivot.rotation.set(0, 0, 0);
    foxPivot.scale.set(1, 1, 1);
    player.visible = true;
    fadeFoxToState('idle', 0.15);

    controls.target.set(
      player.position.x,
      player.position.y + 0.65,
      player.position.z
    );
    camera.position.set(
      player.position.x,
      player.position.y + 2.4,
      player.position.z - 5.2
    );
    controls.update();

    if (onAfterReset) {
      onAfterReset(player);
    }
  }

  function updatePhysics(
    dt,
    elapsedTime,
    {
      collision,
      camera,
      controls,
      orbitState,
      input,
      hud,
      challengeState,
    }
  ) {
    const { collider, colliderInvMatrix, minWorldY, spawnPoint } = collision;
    if (!collider || challengeState === 'lost') return;

    const { keys, touchInput } = input;

    // Direção horizontal baseada na orientação da câmera
    camera.getWorldDirection(camForward);
    camForward.y = 0;
    if (camForward.lengthSq() > 1e-6) {
      camForward.normalize();
    } else {
      camForward.set(0, 0, -1);
    }
    camRight.crossVectors(camForward, upVector).normalize();

    moveDir.set(0, 0, 0);
    if (keys.forward) moveDir.add(camForward);
    if (keys.backward) moveDir.sub(camForward);
    if (keys.right) moveDir.add(camRight);
    if (keys.left) moveDir.sub(camRight);
    if (touchInput.active && touchInput.magnitude > 0.12) {
      moveDir.addScaledVector(camForward, -touchInput.y);
      moveDir.addScaledVector(camRight, touchInput.x);
    }

    const wantsRun = keys.run || (touchInput.active && touchInput.magnitude > 0.78);

    const isMoving = moveDir.lengthSq() > 1e-6;
    isFoxMoving = isMoving;
    if (isMoving) {
      moveDir.normalize();
      const targetYaw = Math.atan2(moveDir.x, moveDir.z);
      const angleDiff = Math.atan2(
        Math.sin(targetYaw - player.rotation.y),
        Math.cos(targetYaw - player.rotation.y)
      );
      player.rotation.y += angleDiff * Math.min(1, 14 * dt);
    }

    // Sistema de natação automático baseado na profundidade real da água
    const terrainY = getTerrainHeight(player.position.x, player.position.z);
    const waterDepth = WATER_LEVEL - terrainY;
    if (!isSwimming && waterDepth > SWIM_DEPTH_THRESHOLD) {
      isSwimming = true;
      playerVelocity.y = 0;
      playerIsOnGround = false;
      touchInput.crouchToggle = false;
      hud.touchCrouchBtn.classList.remove('active');
    } else if (isSwimming && waterDepth < SWIM_EXIT_DEPTH) {
      isSwimming = false;
    }

    isCrouching = !isSwimming && (keys.crouch || touchInput.crouchToggle);

    const wading = !isSwimming && playerIsOnGround && waterDepth > 0.05;
    let currentSpeed = 0;
    if (isMoving) {
      if (isSwimming) {
        currentSpeed = wantsRun ? SWIM_FAST_SPEED : SWIM_SPEED;
      } else if (isCrouching) {
        currentSpeed = STEALTH_SPEED;
      } else {
        currentSpeed = (wantsRun ? RUN_SPEED : WALK_SPEED) * (wading ? 0.82 : 1.0);
      }
    }

    // Transição suave de animação conforme terra, furtividade ou água
    if (isSwimming) {
      if (!isMoving) {
        fadeFoxToState('swimIdle', 0.2);
      } else if (wantsRun) {
        fadeFoxToState('swimFast', 0.2);
      } else {
        fadeFoxToState('swim', 0.2);
      }
    } else if (isCrouching) {
      fadeFoxToState(isMoving ? 'stealth' : 'stealthIdle', 0.2);
    } else if (!isMoving) {
      fadeFoxToState('idle', 0.2);
    } else if (wantsRun) {
      fadeFoxToState('run', 0.2);
    } else {
      fadeFoxToState('walk', 0.2);
    }

    // Pulo em terra firme (ou impulso curto perto da margem)
    if (keys.jump) {
      if (!isSwimming && !isCrouching && (playerIsOnGround || coyoteTimer > 0)) {
        playerVelocity.y = JUMP_VELOCITY;
        playerIsOnGround = false;
        coyoteTimer = 0;
      } else if (isSwimming && playerIsOnGround) {
        playerVelocity.y = 4.8;
        playerIsOnGround = false;
      }
    }

    const stepDt = dt / PHYSICS_STEPS;

    for (let step = 0; step < PHYSICS_STEPS; step++) {
      // Flutuação na água (sem gravidade de queda) ou gravidade em terra
      if (isSwimming) {
        playerVelocity.y = 0;
        const targetSwimY =
          WATER_LEVEL - SWIM_WATER_OFFSET + Math.sin(elapsedTime * 2.5) * 0.05;
        player.position.y += (targetSwimY - player.position.y) * Math.min(1, 10 * stepDt);
      } else if (playerIsOnGround) {
        playerVelocity.y = GRAVITY * stepDt;
      } else {
        playerVelocity.y = Math.max(
          playerVelocity.y + GRAVITY * stepDt,
          TERMINAL_VELOCITY
        );
      }

      // Integração de posição
      player.position.addScaledVector(playerVelocity, stepDt);
      if (currentSpeed > 0) {
        player.position.addScaledVector(moveDir, currentSpeed * stepDt);
      }

      // Limite suave das bordas do terreno
      const maxCoord = TERRAIN_SIZE * 0.5 - 3;
      player.position.x = Math.max(-maxCoord, Math.min(maxCoord, player.position.x));
      player.position.z = Math.max(-maxCoord, Math.min(maxCoord, player.position.z));

      // Segmento da cápsula no espaço local do colisor
      tempSegment.start
        .copy(capsuleInfo.segment.start)
        .add(player.position)
        .applyMatrix4(colliderInvMatrix);
      tempSegment.end
        .copy(capsuleInfo.segment.end)
        .add(player.position)
        .applyMatrix4(colliderInvMatrix);

      origStart.copy(tempSegment.start);

      tempBox.makeEmpty();
      tempBox.expandByPoint(tempSegment.start);
      tempBox.expandByPoint(tempSegment.end);
      tempBox.expandByScalar(capsuleInfo.radius);

      let maxNormalY = -1;

      collider.geometry.boundsTree.shapecast({
        intersectsBounds: (box) => box.intersectsBox(tempBox),
        intersectsTriangle: (tri) => {
          const dist = tri.closestPointToSegment(tempSegment, tempVector, tempVector2);
          if (dist < capsuleInfo.radius) {
            const depth = capsuleInfo.radius - dist;
            let pushDir;

            if (dist > 1e-6) {
              pushDir = tempVector2.sub(tempVector).normalize();
            } else {
              tri.getNormal(triNormal);
              if (triNormal.y < 0) triNormal.negate();
              pushDir = triNormal;
            }

            tempSegment.start.addScaledVector(pushDir, depth);
            tempSegment.end.addScaledVector(pushDir, depth);

            if (pushDir.y > maxNormalY) {
              maxNormalY = pushDir.y;
            }
          }
        },
      });

      // Converte o deslocamento resolvido de volta para o espaço do mundo
      tempVector.copy(tempSegment.start).applyMatrix4(collider.matrixWorld);
      tempVector2.copy(origStart).applyMatrix4(collider.matrixWorld);
      deltaVector.subVectors(tempVector, tempVector2);

      player.position.add(deltaVector);

      const hitFloor =
        (deltaVector.y > 1e-4 && maxNormalY > 0.45) ||
        deltaVector.y > Math.abs(stepDt * playerVelocity.y * 0.25);

      playerIsOnGround = hitFloor;

      if (playerIsOnGround) {
        playerVelocity.y = 0;
        coyoteTimer = COYOTE_TIME;
      } else {
        coyoteTimer = Math.max(0, coyoteTimer - stepDt);
        if (deltaVector.lengthSq() > 1e-8) {
          tempVector.copy(deltaVector).normalize();
          const vn = playerVelocity.dot(tempVector);
          if (vn < 0) {
            playerVelocity.addScaledVector(tempVector, -vn);
          }
        }
      }
    }

    // Reposiciona se o jogador cair fora dos limites inferiores
    if (player.position.y < minWorldY - 25) {
      reset(spawnPoint, camera, controls, orbitState);
    }

    // Postura da raposa: focinho erguido no nado, agachada no modo furtivo
    const targetPitch = isSwimming ? -0.16 : isCrouching ? 0.08 : 0;
    const targetRoll = isSwimming
      ? Math.sin(elapsedTime * (isMoving ? 6.0 : 2.8)) * (isMoving ? 0.06 : 0.025)
      : 0;
    const targetScaleY = isCrouching ? 0.72 : 1.0;
    const targetScaleZ = isCrouching ? 1.08 : 1.0;
    const poseAlpha = 1 - Math.exp(-8 * dt);
    foxPivot.rotation.x += (targetPitch - foxPivot.rotation.x) * poseAlpha;
    foxPivot.rotation.z += (targetRoll - foxPivot.rotation.z) * poseAlpha;
    foxPivot.scale.y += (targetScaleY - foxPivot.scale.y) * poseAlpha;
    foxPivot.scale.z += (targetScaleZ - foxPivot.scale.z) * poseAlpha;
  }

  function updateAnimation(dt) {
    if (foxMixer) {
      foxMixer.update(dt);
    }
  }

  function updateSwimEffects(timeSec) {
    const inWaterSurface = isSwimming || (playerIsOnGround && player.position.y < WATER_LEVEL - 0.08);
    swimRipplesGroup.visible = inWaterSurface;
    if (!inWaterSurface) return;

    swimRipplesGroup.position.set(player.position.x, WATER_LEVEL + 0.03, player.position.z);
    const speedFactor = isFoxMoving ? 0.95 : 0.45;

    for (let i = 0; i < swimRippleRings.length; i++) {
      const phase = (timeSec * speedFactor + i * 0.5) % 1;
      const scale = 0.75 + phase * 1.9;
      swimRippleRings[i].scale.setScalar(scale);
      swimRippleRings[i].material.opacity = (1 - phase) * (isFoxMoving ? 0.55 : 0.3);
    }
  }

  function updateCameraAndLights(dt, { collider, camera, controls, orbitState, sunLight, sunOffset, input }) {
    if (!collider) {
      controls.update();
      return;
    }

    const { keys, touchInput } = input;
    const targetOffsetY = isCrouching ? 0.48 : 0.65;
    desiredTarget.set(
      player.position.x,
      player.position.y + targetOffsetY,
      player.position.z
    );
    const followAlpha = 1 - Math.exp(-18 * dt);
    cameraDelta.subVectors(desiredTarget, controls.target).multiplyScalar(followAlpha);

    controls.target.add(cameraDelta);
    camera.position.add(cameraDelta);

    // Câmera estilo Zelda: acompanha suavemente atrás da direção de movimento
    if (!orbitState.isUserOrbiting) {
      orbitState.manualOrbitCooldown = Math.max(0, orbitState.manualOrbitCooldown - dt);

      const offsetX = camera.position.x - controls.target.x;
      const offsetZ = camera.position.z - controls.target.z;
      const horizDist = Math.hypot(offsetX, offsetZ);

      if (horizDist > 0.2) {
        const desiredAngle = player.rotation.y + Math.PI;
        const currentAngle = Math.atan2(offsetX, offsetZ);
        const angleError = Math.atan2(
          Math.sin(desiredAngle - currentAngle),
          Math.cos(desiredAngle - currentAngle)
        );

        let followRate = 0;
        if (orbitState.forceRecenterCamera) {
          followRate = 7.0;
          if (Math.abs(angleError) < 0.02) {
            orbitState.forceRecenterCamera = false;
          }
        } else if (isFoxMoving && orbitState.manualOrbitCooldown <= 0) {
          const pureBackward =
            !keys.forward &&
            !keys.left &&
            !keys.right &&
            (keys.backward ||
              (touchInput.active &&
                touchInput.y > 0.7 &&
                Math.abs(touchInput.x) < 0.35));
          if (pureBackward && Math.abs(angleError) > 2.5) {
            followRate = 0.35;
          } else {
            followRate =
              keys.left || keys.right || Math.abs(touchInput.x) > 0.25 ? 2.8 : 2.2;
          }
        }

        if (followRate > 0) {
          const stepAngle = angleError * (1 - Math.exp(-followRate * dt));
          const newAngle = currentAngle + stepAngle;
          camera.position.x = controls.target.x + Math.sin(newAngle) * horizDist;
          camera.position.z = controls.target.z + Math.cos(newAngle) * horizDist;
        }
      }
    }

    controls.update();

    // Mantém a luz direcional centrada no jogador para sombras nítidas
    sunLight.target.position.copy(player.position);
    sunLight.position.copy(player.position).add(sunOffset);
  }

  function renderWithCameraCollision({ collider, renderer, scene, camera, controls }) {
    savedCamPos.copy(camera.position);

    if (collider) {
      let adjusted = false;

      // 1. Evita que colinas/troncos fiquem entre o alvo e a câmera
      camRayDir.subVectors(camera.position, controls.target);
      const camDist = camRayDir.length();
      if (camDist > 0.01) {
        camRayDir.divideScalar(camDist);
        cameraRaycaster.set(controls.target, camRayDir);
        cameraRaycaster.far = camDist;
        const wallHits = cameraRaycaster.intersectObject(collider, false);
        if (wallHits.length > 0) {
          const safeDist = Math.max(0.8, wallHits[0].distance - 0.35);
          camera.position.copy(controls.target).addScaledVector(camRayDir, safeDist);
          adjusted = true;
        }
      }

      // 2. Impede a câmera de entrar abaixo do solo ou da superfície da água
      camProbeOrigin.set(camera.position.x, camera.position.y + 1.2, camera.position.z);
      cameraRaycaster.set(camProbeOrigin, downDir);
      cameraRaycaster.far = 4.0;
      const groundHits = cameraRaycaster.intersectObject(collider, false);
      const minSurfaceY =
        groundHits.length > 0
          ? Math.max(groundHits[0].point.y, WATER_LEVEL) + 0.35
          : WATER_LEVEL + 0.35;
      if (camera.position.y < minSurfaceY) {
        camera.position.y = minSurfaceY;
        adjusted = true;
      }

      if (adjusted) {
        camera.lookAt(controls.target);
      }
    }

    renderer.render(scene, camera);
    camera.position.copy(savedCamPos);
  }

  return {
    player,
    loadModel,
    reset,
    updatePhysics,
    updateAnimation,
    updateSwimEffects,
    updateCameraAndLights,
    renderWithCameraCollision,
    getState: () => ({
      isFoxMoving,
      isSwimming,
      isCrouching,
    }),
  };
}
