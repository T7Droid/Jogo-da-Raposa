import * as THREE from 'three';
import { WATER_LEVEL } from '../config/constants.js';
import { getTerrainHeight } from '../world/terrain.js';

const SCENT_WISP_COUNT = 32;
const SCENT_DURATION = 4.8;

function createGlowTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.45, 'rgba(255, 255, 255, 0.7)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createFoxScent(
  scene,
  { getPlayerPosition, denPosition, collectiblesManager, pupsManager, audio, hud }
) {
  const scentPositions = new Float32Array(SCENT_WISP_COUNT * 3);
  const scentColors = new Float32Array(SCENT_WISP_COUNT * 3);

  let scentTimer = 0;
  let scentPulseTimer = 0;
  let scentCooldown = 0;
  let scentTarget = null;

  const pulseGeom = new THREE.RingGeometry(0.45, 0.72, 48);
  pulseGeom.rotateX(-Math.PI / 2);
  const pulseMat = new THREE.MeshBasicMaterial({
    color: 0x7dd3fc,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const scentPulseMesh = new THREE.Mesh(pulseGeom, pulseMat);
  scentPulseMesh.visible = false;
  scene.add(scentPulseMesh);

  const cStart = new THREE.Color('#fde047');
  const cEnd = new THREE.Color('#7dd3fc');
  const cTmp = new THREE.Color();
  for (let i = 0; i < SCENT_WISP_COUNT; i++) {
    cTmp.copy(cStart).lerp(cEnd, i / (SCENT_WISP_COUNT - 1));
    scentColors[i * 3] = cTmp.r;
    scentColors[i * 3 + 1] = cTmp.g;
    scentColors[i * 3 + 2] = cTmp.b;
  }

  const wispGeom = new THREE.BufferGeometry();
  wispGeom.setAttribute('position', new THREE.BufferAttribute(scentPositions, 3));
  wispGeom.setAttribute('color', new THREE.BufferAttribute(scentColors, 3));

  const wispMat = new THREE.PointsMaterial({
    size: 0.48,
    map: createGlowTexture(),
    vertexColors: true,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });

  const scentWisps = new THREE.Points(wispGeom, wispMat);
  scentWisps.visible = false;
  scentWisps.frustumCulled = false;
  scene.add(scentWisps);

  function findNearestTarget() {
    const playerPos = getPlayerPosition();
    const pups = pupsManager.pups;
    const collectibles = collectiblesManager.items;

    // Prioridade 1: se houver filhote seguindo, guia de volta para a Toca Segura
    if (pupsManager.hasFollowing()) {
      return { type: 'den', position: denPosition };
    }

    let nearest = null;
    let bestDistSq = Infinity;

    for (let i = 0; i < pups.length; i++) {
      const pup = pups[i];
      if (pup.state !== 'lost') continue;
      const dx = pup.root.position.x - playerPos.x;
      const dz = pup.root.position.z - playerPos.z;
      const distSq = dx * dx + dz * dz;
      if (distSq < bestDistSq) {
        bestDistSq = distSq;
        nearest = { type: 'pup', position: pup.root.position, pup };
      }
    }

    for (let i = 0; i < collectibles.length; i++) {
      const item = collectibles[i];
      if (item.collected) continue;
      const dx = item.position.x - playerPos.x;
      const dz = item.position.z - playerPos.z;
      const distSq = dx * dx + dz * dz;
      if (distSq < bestDistSq) {
        bestDistSq = distSq;
        nearest = { type: 'collectible', position: item.position, item };
      }
    }

    return nearest;
  }

  function trigger() {
    if (scentCooldown > 0) return;
    scentCooldown = 0.4;

    const nearest = findNearestTarget();
    if (!nearest) {
      hud.setScent('Completo!');
      hud.showToast('Você já resgatou todos os filhotes e coletou todas as Luzes!', 2800);
      return;
    }

    const playerPos = getPlayerPosition();
    scentTarget = nearest;
    scentTimer = SCENT_DURATION;
    scentPulseTimer = 1.1;

    const pulseColor =
      nearest.type === 'den'
        ? 0x4ade80
        : nearest.type === 'pup'
        ? 0xfb7185
        : 0x7dd3fc;
    scentPulseMesh.material.color.setHex(pulseColor);
    scentPulseMesh.position.set(
      playerPos.x,
      Math.max(playerPos.y, WATER_LEVEL) + 0.15,
      playerPos.z
    );
    scentPulseMesh.scale.setScalar(0.6);
    scentPulseMesh.visible = true;

    scentWisps.visible = true;
    audio.playScentPulseSound();
  }

  function clearIfItem(item) {
    if (scentTarget?.item === item) {
      scentTarget = null;
      scentTimer = 0;
    }
  }

  function clearIfPup(pup) {
    if (scentTarget?.pup === pup) {
      scentTarget = null;
      scentTimer = 0;
    }
  }

  function clearIfDen() {
    if (scentTarget?.type === 'den' && !pupsManager.hasFollowing()) {
      scentTarget = null;
      scentTimer = 0;
    }
  }

  function reset() {
    scentTarget = null;
    scentTimer = 0;
    scentWisps.visible = false;
    hud.hideScent();
  }

  function update(dt, timeSec) {
    scentCooldown = Math.max(0, scentCooldown - dt);

    if (scentPulseTimer > 0) {
      scentPulseTimer = Math.max(0, scentPulseTimer - dt);
      const t = 1 - scentPulseTimer / 1.1;
      scentPulseMesh.scale.setScalar(0.6 + t * 17.4);
      scentPulseMesh.material.opacity = (1 - t) * 0.65;
      if (scentPulseTimer <= 0) {
        scentPulseMesh.visible = false;
      }
    }

    const hasFollowing = pupsManager.hasFollowing();
    const targetActive =
      scentTarget &&
      ((scentTarget.type === 'den' && hasFollowing) ||
        (scentTarget.type === 'collectible' && !scentTarget.item.collected) ||
        (scentTarget.type === 'pup' && scentTarget.pup.state === 'lost'));

    if (scentTimer > 0 && targetActive) {
      scentTimer = Math.max(0, scentTimer - dt);

      const playerPos = getPlayerPosition();
      const dx = scentTarget.position.x - playerPos.x;
      const dz = scentTarget.position.z - playerPos.z;
      const dist = Math.hypot(dx, dz);

      if (dist > 0.2) {
        const dirX = dx / dist;
        const dirZ = dz / dist;
        const perpX = -dirZ;
        const perpZ = dirX;
        const trailLength = Math.min(dist, 36);

        const posAttr = scentWisps.geometry.attributes.position;
        for (let i = 0; i < SCENT_WISP_COUNT; i++) {
          const progress = (i / SCENT_WISP_COUNT + timeSec * 0.55) % 1;
          const along = 1.0 + progress * Math.max(0.5, trailLength - 1.0);
          const weave = Math.sin(progress * 10.0 - timeSec * 4.5 + i * 0.4) * 0.55;

          const wx = playerPos.x + dirX * along + perpX * weave;
          const wz = playerPos.z + dirZ * along + perpZ * weave;
          const groundY = Math.max(getTerrainHeight(wx, wz), WATER_LEVEL);
          const arc = Math.sin(progress * Math.PI) * 0.9;

          scentPositions[i * 3] = wx;
          scentPositions[i * 3 + 1] = groundY + 0.85 + arc;
          scentPositions[i * 3 + 2] = wz;
        }
        posAttr.needsUpdate = true;

        const elapsed = SCENT_DURATION - scentTimer;
        const fadeIn = Math.min(1, elapsed / 0.35);
        const fadeOut = Math.min(1, scentTimer / 0.9);
        scentWisps.material.opacity = 0.92 * fadeIn * fadeOut;
        const label =
          scentTarget.type === 'den'
            ? 'Toca'
            : scentTarget.type === 'pup'
            ? 'Filhote'
            : 'Luz';
        hud.setScent(`Faro: ${label} (~${Math.round(dist)} m)`);
      }

      if (scentTimer <= 0) {
        scentWisps.visible = false;
        hud.hideScent();
      }
    } else if (scentWisps.visible) {
      scentWisps.visible = false;
      hud.hideScent();
    }
  }

  return {
    trigger,
    clearIfItem,
    clearIfPup,
    clearIfDen,
    reset,
    update,
    getState: () => ({ active: scentTimer > 0, target: scentTarget }),
  };
}
