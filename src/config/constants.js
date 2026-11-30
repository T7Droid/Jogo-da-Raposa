import * as THREE from 'three';

const BASE = import.meta.env.BASE_URL;
export const MODEL_FOX_PATH = `${BASE}models/Fox.glb`;
export const AUDIO_BG_MUSIC_PATH = `${BASE}audio/full-ensemble.webm`;

// --- Terreno, toca e nível da água ---
export const TERRAIN_SIZE = 300;
export const TERRAIN_SEGMENTS = 128;
export const WATER_LEVEL = 0.0;

export const DEN_X = -10;
export const DEN_Z = 10;
export const DEN_SAFE_RADIUS = 4.6;

// --- Desafio cronometrado ---
export const CHALLENGE_DURATION = 180; // 3 minutos para resgatar antes do anoitecer
export const PUP_SAFE_TIME_BONUS = 20;
export const COLLECTIBLE_TIME_BONUS = 5;
export const BEST_TIME_STORAGE_KEY = 'fox_nature_best_time_sec';

// --- Física, furtividade e nado da raposa (escala em metros) ---
export const PLAYER_RADIUS = 0.36;
export const CAPSULE_LENGTH = 0.35; // Altura da cápsula = 0.35 + 2 * 0.36 = 1.07m
export const WALK_SPEED = 5.5;
export const RUN_SPEED = 11.0;
export const STEALTH_SPEED = 2.4;
export const JUMP_VELOCITY = 8.2;
export const GRAVITY = -24.0;
export const TERMINAL_VELOCITY = -45.0;
export const PHYSICS_STEPS = 5;
export const COYOTE_TIME = 0.1;

export const SWIM_DEPTH_THRESHOLD = 0.35;
export const SWIM_EXIT_DEPTH = 0.26;
export const SWIM_WATER_OFFSET = 0.38; // Mantém cabeça, focinho e orelhas fora d'água
export const SWIM_SPEED = 4.2;
export const SWIM_FAST_SPEED = 6.6;

export const capsuleInfo = {
  radius: PLAYER_RADIUS,
  segment: new THREE.Line3(
    new THREE.Vector3(0, PLAYER_RADIUS, 0),
    new THREE.Vector3(0, PLAYER_RADIUS + CAPSULE_LENGTH, 0)
  ),
};

// --- Personagem, Coletáveis e Filhotes ---
export const TARGET_FOX_HEIGHT = 1.05;
export const COLLECTIBLE_COUNT = 15;
export const COLLECT_RADIUS = 1.65;

export const PUP_COUNT = 4;
export const PUP_HEIGHT = 0.56;
export const PUP_RESCUE_RADIUS = 2.8;
export const PUP_FORMATION_OFFSETS = [
  { x: -1.15, z: -1.55 },
  { x: 1.15, z: -1.55 },
  { x: -0.9, z: -2.95 },
  { x: 0.9, z: -2.95 },
];

// --- Áudio e Controles ---
export const BG_MUSIC_TARGET_VOLUME = 0.35;
export const JOYSTICK_MAX_RADIUS = 42;
