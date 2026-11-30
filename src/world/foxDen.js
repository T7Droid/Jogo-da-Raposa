import * as THREE from 'three';
import { DEN_SAFE_RADIUS, DEN_X, DEN_Z } from '../config/constants.js';
import { getTerrainHeight } from './terrain.js';

export function createFoxDen(scene) {
  const denPosition = new THREE.Vector3(DEN_X, getTerrainHeight(DEN_X, DEN_Z), DEN_Z);
  const denFacingYaw = Math.atan2(-DEN_X, -DEN_Z);
  const denHomeSpots = [];

  const denGroup = new THREE.Group();
  denGroup.position.copy(denPosition);
  denGroup.rotation.y = denFacingYaw;

  const mossMat = new THREE.MeshStandardMaterial({
    color: 0x556b42,
    roughness: 0.94,
    metalness: 0.02,
  });
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0x76736c,
    roughness: 0.9,
    metalness: 0.04,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x5c3d24,
    roughness: 0.9,
    metalness: 0.02,
  });
  const darkInsideMat = new THREE.MeshBasicMaterial({ color: 0x160f0c });

  // Monte de terra e musgo da toca
  const mound = new THREE.Mesh(new THREE.DodecahedronGeometry(3.1, 1), mossMat);
  mound.scale.set(1.15, 0.7, 1.05);
  mound.position.set(0, 0.65, -0.5);
  mound.castShadow = true;
  mound.receiveShadow = true;
  denGroup.add(mound);

  // Rochas ao redor do monte
  const boulderSpecs = [
    { x: -2.2, y: 0.45, z: 0.7, s: 1.05 },
    { x: 2.2, y: 0.45, z: 0.65, s: 1.0 },
    { x: -1.65, y: 0.65, z: -1.6, s: 1.15 },
    { x: 1.75, y: 0.6, z: -1.5, s: 1.1 },
  ];
  for (const b of boulderSpecs) {
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.85, 0), rockMat);
    rock.position.set(b.x, b.y, b.z);
    rock.scale.set(b.s, b.s * 0.78, b.s);
    rock.castShadow = true;
    rock.receiveShadow = true;
    denGroup.add(rock);
  }

  // Entrada arqueada da toca (+Z local)
  const arch = new THREE.Mesh(
    new THREE.TorusGeometry(1.1, 0.28, 8, 16, Math.PI),
    woodMat
  );
  arch.position.set(0, 0.15, 1.48);
  arch.castShadow = true;
  denGroup.add(arch);

  const interior = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95, 1.08, 1.4, 12),
    darkInsideMat
  );
  interior.rotation.x = Math.PI / 2;
  interior.position.set(0, 0.48, 1.05);
  denGroup.add(interior);

  // Tapete de folhas secas e musgo acolhedor na frente da entrada
  const bedMat = new THREE.MeshStandardMaterial({
    color: 0x8c7a44,
    roughness: 0.95,
    metalness: 0.0,
  });
  const bed = new THREE.Mesh(new THREE.CircleGeometry(2.7, 24), bedMat);
  bed.rotation.x = -Math.PI / 2;
  bed.position.set(0, 0.06, 2.55);
  bed.receiveShadow = true;
  denGroup.add(bed);

  // Luz âmbar suave e cristais aconchegantes na entrada
  const denLight = new THREE.PointLight(0xffb454, 2.2, 14, 1.6);
  denLight.position.set(0, 1.4, 2.2);
  denGroup.add(denLight);

  const emberMat = new THREE.MeshBasicMaterial({ color: 0xffd166 });
  const emberCoords = [
    [-1.25, 0.25, 1.8],
    [1.25, 0.25, 1.8],
    [0, 1.38, 1.65],
  ];
  for (const [ex, ey, ez] of emberCoords) {
    const ember = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), emberMat);
    ember.position.set(ex, ey, ez);
    denGroup.add(ember);
  }

  // Anel indicador da área segura
  const safeRingGeom = new THREE.RingGeometry(
    DEN_SAFE_RADIUS - 0.28,
    DEN_SAFE_RADIUS,
    48
  );
  safeRingGeom.rotateX(-Math.PI / 2);
  const safeRingMat = new THREE.MeshBasicMaterial({
    color: 0x86efac,
    transparent: true,
    opacity: 0.35,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const denSafeRing = new THREE.Mesh(safeRingGeom, safeRingMat);
  denSafeRing.position.set(0, 0.08, 1.6);
  denGroup.add(denSafeRing);

  scene.add(denGroup);

  // Calcula os 4 pontos de descanso dos filhotes no tapete da toca
  const localSpots = [
    { x: -1.15, z: 2.35 },
    { x: 1.15, z: 2.35 },
    { x: -0.65, z: 3.35 },
    { x: 0.65, z: 3.35 },
  ];
  const cosD = Math.cos(denFacingYaw);
  const sinD = Math.sin(denFacingYaw);
  for (const ls of localSpots) {
    const wx = denPosition.x + ls.x * cosD + ls.z * sinD;
    const wz = denPosition.z - ls.x * sinD + ls.z * cosD;
    denHomeSpots.push(new THREE.Vector3(wx, getTerrainHeight(wx, wz), wz));
  }

  function update(elapsedTime, hasFollowing) {
    denSafeRing.material.opacity = hasFollowing
      ? 0.42 + Math.sin(elapsedTime * 4.0) * 0.18
      : 0.2 + Math.sin(elapsedTime * 2.0) * 0.06;
  }

  return {
    denGroup,
    denPosition,
    denFacingYaw,
    denHomeSpots,
    denSafeRing,
    update,
  };
}
