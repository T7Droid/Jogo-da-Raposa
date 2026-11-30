import * as THREE from 'three';
import { WATER_LEVEL } from '../config/constants.js';
import { mulberry32 } from '../utils/math.js';

const PARTICLE_COUNT = 450;
const PARTICLE_AREA = 70;
const PARTICLE_HEIGHT = 22;

function createLeafParticleTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, size, size);
  const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 28);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.55, 'rgba(255, 255, 255, 0.85)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0.0)');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(32, 32, 22, 12, Math.PI * 0.25, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createWindParticles(scene) {
  const particlePositions = new Float32Array(PARTICLE_COUNT * 3);
  const particleColors = new Float32Array(PARTICLE_COUNT * 3);
  const particleSpeeds = new Float32Array(PARTICLE_COUNT);
  const particleFallRates = new Float32Array(PARTICLE_COUNT);
  const particlePhases = new Float32Array(PARTICLE_COUNT);

  const rng = mulberry32(5150);
  const palette = [
    new THREE.Color('#fff3b0'),
    new THREE.Color('#8cd459'),
    new THREE.Color('#a3e06c'),
    new THREE.Color('#e9c46a'),
  ];

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    particlePositions[i * 3] = (rng() - 0.5) * PARTICLE_AREA;
    particlePositions[i * 3 + 1] = 1.0 + rng() * PARTICLE_HEIGHT;
    particlePositions[i * 3 + 2] = (rng() - 0.5) * PARTICLE_AREA;

    const c = palette[i % palette.length];
    particleColors[i * 3] = c.r;
    particleColors[i * 3 + 1] = c.g;
    particleColors[i * 3 + 2] = c.b;

    particleSpeeds[i] = 2.0 + rng() * 2.6;
    particleFallRates[i] = 0.35 + rng() * 0.75;
    particlePhases[i] = rng() * Math.PI * 2;
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
  geom.setAttribute('color', new THREE.BufferAttribute(particleColors, 3));

  const mat = new THREE.PointsMaterial({
    size: 0.28,
    map: createLeafParticleTexture(),
    vertexColors: true,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
    sizeAttenuation: true,
  });

  const windPoints = new THREE.Points(geom, mat);
  windPoints.frustumCulled = false;
  scene.add(windPoints);

  function update(dt, elapsedTime, playerPosition) {
    const posAttr = windPoints.geometry.attributes.position;
    const arr = posAttr.array;
    const cx = playerPosition.x;
    const cy = playerPosition.y;
    const cz = playerPosition.z;
    const halfArea = PARTICLE_AREA * 0.5;

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const idx = i * 3;
      const phase = particlePhases[i];
      const speed = particleSpeeds[i];

      arr[idx] += speed * dt;
      arr[idx + 2] += speed * 0.45 * dt + Math.sin(elapsedTime * 1.6 + phase) * 0.6 * dt;
      arr[idx + 1] -=
        (particleFallRates[i] + Math.sin(elapsedTime * 2.2 + phase) * 0.25) * dt;

      // Envolve as partículas em volta da posição atual do jogador
      if (arr[idx] > cx + halfArea) arr[idx] -= PARTICLE_AREA;
      if (arr[idx] < cx - halfArea) arr[idx] += PARTICLE_AREA;
      if (arr[idx + 2] > cz + halfArea) arr[idx + 2] -= PARTICLE_AREA;
      if (arr[idx + 2] < cz - halfArea) arr[idx + 2] += PARTICLE_AREA;

      const minLocalY = Math.max(WATER_LEVEL + 0.3, cy - 2.0);
      if (arr[idx + 1] < minLocalY) {
        arr[idx + 1] = cy + PARTICLE_HEIGHT - 2.0;
      } else if (arr[idx + 1] > cy + PARTICLE_HEIGHT) {
        arr[idx + 1] -= PARTICLE_HEIGHT;
      }
    }

    posAttr.needsUpdate = true;
  }

  return { windPoints, update };
}
