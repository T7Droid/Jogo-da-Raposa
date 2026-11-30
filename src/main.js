import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {
  COLLECTIBLE_TIME_BONUS,
  PUP_SAFE_TIME_BONUS,
} from './config/constants.js';
import { createWorldCollision } from './core/collision.js';
import { createEngine } from './core/engine.js';
import { createInputManager } from './core/input.js';
import { createCollectibles } from './entities/collectibles.js';
import { createFoxPupsManager } from './entities/foxPups.js';
import { createPlayerFox } from './entities/playerFox.js';
import { createAudioManager } from './systems/audio.js';
import { createChallengeManager } from './systems/challenge.js';
import { createFoxScent } from './systems/foxScent.js';
import { createHud } from './ui/hud.js';
import { createRadar } from './ui/radar.js';
import { createFoxDen } from './world/foxDen.js';
import { createWindParticles } from './world/particles.js';
import { createTerrain } from './world/terrain.js';
import { createVegetation } from './world/vegetation.js';
import { createWater } from './world/water.js';

const hud = createHud();
const audio = createAudioManager({
  onMusicStateChange: (state) => hud.setMusicButtonState(state),
});
audio.getMusicState();
hud.setMusicButtonState(audio.getMusicState());

hud.introStartBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  hud.dismissIntroOverlay();
  audio.tryStartBgMusic();
});
hud.musicBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  audio.toggleBgMusic();
});
window.addEventListener('pointerdown', audio.tryStartBgMusic, { passive: true });

const container = document.getElementById('app') || document.body;
const engine = createEngine(container);
const { scene, renderer, camera, sunDirection, sunOffset, sunLight, controls, orbitState } = engine;

const terrain = createTerrain(scene);
const foxDen = createFoxDen(scene);
const waterSystem = createWater(scene, sunDirection);
const vegetation = createVegetation(scene);
const particles = createWindParticles(scene);
const collision = createWorldCollision(
  scene,
  terrain.terrainMesh,
  vegetation.natureStats.treeCollisionMesh
);

let scentSystem = null;
let challenge = null;

const collectiblesManager = createCollectibles(scene, {
  onCollect: ({ item, collectedCount, totalCount }) => {
    scentSystem.clearIfItem(item);
    audio.playCollectChime(collectedCount, totalCount);
    hud.setCollectibles(collectedCount, totalCount);

    if (
      collectedCount >= totalCount &&
      pupsManager.getSafeCount() >= pupsManager.getTotalCount()
    ) {
      hud.setScent('Completo!');
      hud.showToast(
        'Parabéns! Família segura na toca e todas as 15 Luzes encontradas!',
        4500
      );
    } else if (challenge.getState() === 'running') {
      challenge.addBonusTime(COLLECTIBLE_TIME_BONUS);
      hud.showToast(
        `+1 Luz da Floresta! (${collectedCount}/${totalCount}) · +${COLLECTIBLE_TIME_BONUS}s`
      );
    } else if (collectedCount >= totalCount) {
      hud.showToast('Todas as 15 Luzes da Floresta foram encontradas!', 3500);
    } else {
      hud.showToast(`+1 Luz da Floresta! (${collectedCount}/${totalCount})`);
    }
  },
});

const pupsManager = createFoxPupsManager(scene, {
  denPosition: foxDen.denPosition,
  denFacingYaw: foxDen.denFacingYaw,
  denHomeSpots: foxDen.denHomeSpots,
  onPupFound: ({ pup, foundCount, safeCount, followingCount, totalCount }) => {
    scentSystem.clearIfPup(pup);
    const burstPos = pup.root.position.clone();
    burstPos.y += 0.5;
    collectiblesManager.triggerBurst(burstPos);
    audio.playPupRescueChime(foundCount, totalCount);
    hud.setPups(safeCount, totalCount, followingCount);
    hud.showToast(
      'Filhote encontrado! Leve-o para a Toca Segura! (aperte F para localizar a toca)',
      3600
    );
  },
  onPupSafe: ({ homeSpot, safeCount, followingCount, totalCount, allSafe }) => {
    scentSystem.clearIfDen();
    collectiblesManager.triggerBurst(
      new THREE.Vector3(homeSpot.x, homeSpot.y + 0.5, homeSpot.z)
    );
    audio.playDenSafeChime(safeCount, totalCount);
    hud.setPups(safeCount, totalCount, followingCount);

    if (allSafe) {
      challenge.onAllPupsSafe();
      hud.showToast(
        `Todos os ${totalCount} filhotes estão seguros na toca! Família reunida!`,
        4500
      );
    } else if (challenge.getState() === 'running') {
      challenge.addBonusTime(PUP_SAFE_TIME_BONUS);
      hud.showToast(
        `Filhote seguro na toca! (${safeCount}/${totalCount}) · +${PUP_SAFE_TIME_BONUS}s`,
        3600
      );
    } else {
      hud.showToast(
        `Filhote seguro na toca! (${safeCount}/${totalCount}) Pode buscar os outros!`,
        3600
      );
    }
  },
});

const playerFox = createPlayerFox(scene, {
  onModelLoaded: (model, clips) => pupsManager.initFromTemplate(model, clips),
  onAfterReset: (player) => pupsManager.repositionFollowingAround(player),
});

scentSystem = createFoxScent(scene, {
  getPlayerPosition: () => playerFox.player.position,
  denPosition: foxDen.denPosition,
  collectiblesManager,
  pupsManager,
  audio,
  hud,
});

const resetPlayer = () =>
  playerFox.reset(collision.spawnPoint, camera, controls, orbitState);

const input = createInputManager(hud, {
  onMoveStart: () => hud.dismissIntroOverlay(),
  onAnyNonMusicKey: () => audio.tryStartBgMusic(),
  onTouchInteract: () => audio.tryStartBgMusic(),
  onScent: () => scentSystem.trigger(),
  onToggleMusic: () => audio.toggleBgMusic(),
  onToggleMinimap: () => hud.toggleMinimapExpanded(),
  onRecenterCamera: () => {
    orbitState.forceRecenterCamera = true;
    orbitState.manualOrbitCooldown = 0;
  },
  onResetPlayer: () => {
    if (collision.collider) resetPlayer();
  },
});

const radar = createRadar(hud, {
  camera,
  player: playerFox.player,
  denPosition: foxDen.denPosition,
  collectiblesManager,
  pupsManager,
});

challenge = createChallengeManager({
  hud,
  audio,
  updateSunByProgress: (ratio) => engine.updateSunByProgress(ratio, waterSystem.water),
  collectiblesManager,
  pupsManager,
  scentSystem,
  clearInput: () => input.clearAll(),
  resetPlayer,
});

resetPlayer();
playerFox.loadModel(new GLTFLoader());

let lastTime = performance.now();
let elapsedTime = 0;

function animate(now) {
  requestAnimationFrame(animate);

  const rawDt = (now - lastTime) / 1000;
  lastTime = now;
  const dt = Math.min(rawDt, 0.05);
  elapsedTime += dt;

  audio.update(dt);
  vegetation.update(elapsedTime);
  waterSystem.update(dt);
  engine.sky.material.uniforms['time'].value = elapsedTime;

  challenge.update(dt, playerFox.getState().isFoxMoving);
  playerFox.updatePhysics(dt, elapsedTime, {
    collision,
    camera,
    controls,
    orbitState,
    input,
    hud,
    challengeState: challenge.getState(),
  });
  playerFox.updateAnimation(dt);
  foxDen.update(elapsedTime, pupsManager.hasFollowing());

  collectiblesManager.update(dt, elapsedTime, playerFox.player.position);
  pupsManager.update(dt, elapsedTime, playerFox.player);
  scentSystem.update(dt, elapsedTime);
  playerFox.updateSwimEffects(elapsedTime);
  particles.update(dt, elapsedTime, playerFox.player.position);

  playerFox.updateCameraAndLights(dt, {
    collider: collision.collider,
    camera,
    controls,
    orbitState,
    sunLight,
    sunOffset,
    input,
  });

  radar.update(elapsedTime);
  playerFox.renderWithCameraCollision({
    collider: collision.collider,
    renderer,
    scene,
    camera,
    controls,
  });
}

requestAnimationFrame(animate);
