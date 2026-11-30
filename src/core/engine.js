import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { acceleratedRaycast, computeBoundsTree, disposeBoundsTree } from 'three-mesh-bvh';

// Ativa raycasting acelerado por BVH no Three.js
THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;
THREE.BufferGeometry.prototype.disposeBoundsTree = disposeBoundsTree;
THREE.Mesh.prototype.raycast = acceleratedRaycast;

export function createEngine(container) {
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0xc7dff0, 0.0038);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.88;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.appendChild(renderer.domElement);

  const camera = new THREE.PerspectiveCamera(
    60,
    window.innerWidth / window.innerHeight,
    0.1,
    3000
  );
  camera.position.set(0, 6, 12);

  // Céu ensolarado com Sky addon
  const sunDirection = new THREE.Vector3().setFromSphericalCoords(
    1,
    THREE.MathUtils.degToRad(90 - 28),
    THREE.MathUtils.degToRad(145)
  );

  const sky = new Sky();
  sky.scale.setScalar(4500);
  sky.material.uniforms['turbidity'].value = 2.5;
  sky.material.uniforms['rayleigh'].value = 1.35;
  sky.material.uniforms['mieCoefficient'].value = 0.005;
  sky.material.uniforms['mieDirectionalG'].value = 0.82;
  sky.material.uniforms['cloudCoverage'].value = 0.42;
  sky.material.uniforms['cloudDensity'].value = 0.42;
  sky.material.uniforms['cloudElevation'].value = 0.55;
  sky.material.uniforms['sunPosition'].value.copy(sunDirection);
  scene.add(sky);

  // Iluminação quente: HemisphereLight + DirectionalLight com sombras suaves
  const hemiLight = new THREE.HemisphereLight(0xd2ecff, 0x6c8c49, 1.15);
  scene.add(hemiLight);

  const sunOffset = sunDirection.clone().multiplyScalar(95);
  const sunLight = new THREE.DirectionalLight(0xfff4d6, 2.4);
  sunLight.position.copy(sunOffset);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.04;
  sunLight.shadow.radius = 2.5;
  sunLight.shadow.camera.near = 1;
  sunLight.shadow.camera.far = 240;
  const shadowExtent = 55;
  sunLight.shadow.camera.left = -shadowExtent;
  sunLight.shadow.camera.right = shadowExtent;
  sunLight.shadow.camera.top = shadowExtent;
  sunLight.shadow.camera.bottom = -shadowExtent;
  scene.add(sunLight);
  scene.add(sunLight.target);

  // --- OrbitControls ---
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.minDistance = 3.0;
  controls.maxDistance = 18;
  controls.minPolarAngle = 0.15;
  controls.maxPolarAngle = Math.PI * 0.495;

  const orbitState = {
    isUserOrbiting: false,
    manualOrbitCooldown: 0,
    forceRecenterCamera: false,
  };

  controls.addEventListener('start', () => {
    orbitState.isUserOrbiting = true;
    orbitState.forceRecenterCamera = false;
  });

  controls.addEventListener('end', () => {
    orbitState.isUserOrbiting = false;
    orbitState.manualOrbitCooldown = 0.85;
  });

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  const daySunColor = new THREE.Color(0xfff4d6);
  const duskSunColor = new THREE.Color(0xffa95c);

  function updateSunByProgress(remainingRatio, water) {
    const ratio = Math.max(0, Math.min(1, remainingRatio));
    const elevationDeg = THREE.MathUtils.lerp(5, 28, ratio);
    sunDirection.setFromSphericalCoords(
      1,
      THREE.MathUtils.degToRad(90 - elevationDeg),
      THREE.MathUtils.degToRad(145)
    );
    sky.material.uniforms['sunPosition'].value.copy(sunDirection);
    if (water) {
      water.material.uniforms['sunDirection'].value.copy(sunDirection).normalize();
    }
    sunOffset.copy(sunDirection).multiplyScalar(95);

    const duskMix = ratio < 0.35 ? 1 - ratio / 0.35 : 0;
    sunLight.color.copy(daySunColor).lerp(duskSunColor, duskMix);
  }

  return {
    scene,
    renderer,
    camera,
    sky,
    sunDirection,
    sunOffset,
    sunLight,
    controls,
    orbitState,
    updateSunByProgress,
  };
}
