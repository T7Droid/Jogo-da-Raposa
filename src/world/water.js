import * as THREE from 'three';
import { Water } from 'three/addons/objects/Water.js';
import { TERRAIN_SIZE, WATER_LEVEL } from '../config/constants.js';

function createWaterNormalTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const imgData = ctx.createImageData(size, size);
  const data = imgData.data;

  // Ondas periódicas tileáveis (frequências inteiras garantem emenda perfeita)
  const waves = [
    { kx: 2, kz: 3, amp: 0.45, phase: 0.4 },
    { kx: -4, kz: 2, amp: 0.32, phase: 1.7 },
    { kx: 5, kz: -5, amp: 0.24, phase: 2.9 },
    { kx: -7, kz: -4, amp: 0.16, phase: 0.8 },
    { kx: 9, kz: 7, amp: 0.11, phase: 4.1 },
    { kx: -11, kz: 8, amp: 0.08, phase: 2.2 },
  ];

  const twoPi = Math.PI * 2;
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      let dhdx = 0;
      let dhdz = 0;

      for (let w = 0; w < waves.length; w++) {
        const wave = waves[w];
        const angle = twoPi * (wave.kx * u + wave.kz * v) + wave.phase;
        const c = Math.cos(angle);
        dhdx += wave.amp * wave.kx * c;
        dhdz += wave.amp * wave.kz * c;
      }

      const scale = 0.22;
      let nx = -dhdx * scale;
      let ny = -dhdz * scale;
      let nz = 1.0;
      const invLen = 1 / Math.hypot(nx, ny, nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;

      const idx = (y * size + x) * 4;
      data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(imgData, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

export function createWater(scene, sunDirection) {
  const water = new Water(new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE), {
    textureWidth: 512,
    textureHeight: 512,
    waterNormals: createWaterNormalTexture(),
    sunDirection: sunDirection.clone().normalize(),
    sunColor: 0xfff3cc,
    waterColor: 0x0d6e7a,
    distortionScale: 2.6,
    fog: true,
  });
  water.rotation.x = -Math.PI / 2;
  water.position.y = WATER_LEVEL;
  water.material.uniforms['size'].value = 3.5;
  scene.add(water);

  function update(dt) {
    water.material.uniforms['time'].value += dt * 0.85;
  }

  return { water, update };
}
