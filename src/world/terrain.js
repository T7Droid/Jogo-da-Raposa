import * as THREE from 'three';
import { TERRAIN_SEGMENTS, TERRAIN_SIZE } from '../config/constants.js';
import { smoothstep } from '../utils/math.js';

export function getTerrainHeight(x, z) {
  // Ondas orgânicas rotacionadas (colinas caminháveis)
  const h1 = Math.sin(x * 0.032 + z * 0.014) * Math.cos(z * 0.028 - x * 0.011) * 4.4;
  const h2 = Math.sin(x * 0.068 - z * 0.052 + 1.3) * 1.9;
  const h3 = Math.cos(x * 0.11 + z * 0.095 + 0.6) * 0.65;

  // Elevação suave nas bordas externas do vale
  const radialDist = Math.hypot(x, z);
  const rimBoost = smoothstep(55, 145, radialDist) * 7.5;

  let y = 2.6 + h1 + h2 + h3 + rimBoost;

  // Depressão principal da lagoa + enseada conectada
  const warpX = Math.sin(z * 0.075) * 6.5;
  const warpZ = Math.cos(x * 0.068) * 6.5;
  const lagoonDist = Math.hypot(x - 28 + warpX, z + 24 + warpZ);
  const coveDist = Math.hypot(x + 26 + warpZ * 0.7, z + 46 + warpX * 0.7);
  const lagoonBlend = Math.max(
    1 - smoothstep(14, 52, lagoonDist),
    (1 - smoothstep(10, 34, coveDist)) * 0.88
  );
  y -= lagoonBlend * 6.4;

  // Clareira e trilha plana caminhável no centro (0, 0) descendo suavemente até a praia
  const centerDist = Math.hypot(x, z);
  const centerFlat = 1 - smoothstep(8, 28, centerDist);
  y = THREE.MathUtils.lerp(y, 1.85, centerFlat * 0.85);

  return y;
}

export function createTerrain(scene) {
  const geom = new THREE.PlaneGeometry(
    TERRAIN_SIZE,
    TERRAIN_SIZE,
    TERRAIN_SEGMENTS,
    TERRAIN_SEGMENTS
  );
  geom.rotateX(-Math.PI / 2);

  const posAttr = geom.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    posAttr.setY(i, getTerrainHeight(vx, vz));
  }

  geom.computeVertexNormals();

  const normAttr = geom.attributes.normal;
  const colors = new Float32Array(posAttr.count * 3);

  const deepSand = new THREE.Color('#5a7364');
  const wetSand = new THREE.Color('#b8a074');
  const beachSand = new THREE.Color('#e7d4a5');
  const meadowGreen = new THREE.Color('#5ea642');
  const hillGreen = new THREE.Color('#458735');
  const trailTint = new THREE.Color('#a6b46b');
  const rockLow = new THREE.Color('#7f848a');
  const rockHigh = new THREE.Color('#a3a7ad');
  const tempColor = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vy = posAttr.getY(i);
    const vz = posAttr.getZ(i);
    const ny = normAttr.getY(i);

    const microNoise =
      Math.sin(vx * 0.27 + vz * 0.19) * Math.cos(vz * 0.23 - vx * 0.17) * 0.5 + 0.5;

    if (vy < -0.5) {
      const t = smoothstep(-2.8, -0.5, vy);
      tempColor.copy(deepSand).lerp(wetSand, t);
    } else if (vy < 1.1) {
      const t = smoothstep(-0.5, 1.1, vy);
      tempColor.copy(wetSand).lerp(beachSand, t);
      if (vy > 0.75) {
        tempColor.lerp(meadowGreen, smoothstep(0.75, 1.1, vy) * 0.35);
      }
    } else if (vy < 7.2) {
      const t = smoothstep(1.1, 7.2, vy);
      tempColor.copy(meadowGreen).lerp(hillGreen, t * 0.75 + microNoise * 0.25);
      // Trilha sutil na clareira central
      const centerPath = 1 - smoothstep(4, 16, Math.hypot(vx, vz));
      tempColor.lerp(trailTint, centerPath * 0.28);
    } else {
      const t = smoothstep(7.2, 13.5, vy);
      tempColor.copy(hillGreen).lerp(rockLow, smoothstep(7.2, 9.5, vy));
      tempColor.lerp(rockHigh, t * 0.7);
    }

    // Encostas íngremes recebem tom de rocha exposta
    if (ny < 0.82 && vy > 1.2) {
      const slopeT = smoothstep(0.82, 0.58, ny);
      tempColor.lerp(rockLow, slopeT * 0.8);
    }

    colors[i * 3] = tempColor.r;
    colors[i * 3 + 1] = tempColor.g;
    colors[i * 3 + 2] = tempColor.b;
  }

  geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.02,
  });

  const terrainMesh = new THREE.Mesh(geom, mat);
  terrainMesh.receiveShadow = true;
  terrainMesh.castShadow = true;
  scene.add(terrainMesh);
  terrainMesh.updateMatrixWorld(true);

  return { terrainMesh };
}
