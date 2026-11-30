import * as THREE from 'three';
import { TERRAIN_SIZE, WATER_LEVEL } from '../config/constants.js';
import { smoothstep, wrapAngle } from '../utils/math.js';
import { getTerrainHeight } from '../world/terrain.js';

function createMinimapBaseCanvas() {
  const size = 256;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const ctx = off.getContext('2d');
  const img = ctx.createImageData(size, size);
  const data = img.data;

  const deepWater = new THREE.Color('#156b7a');
  const shallowWater = new THREE.Color('#38a3b0');
  const sand = new THREE.Color('#dfd0a0');
  const meadow = new THREE.Color('#53943e');
  const hill = new THREE.Color('#3b732d');
  const rock = new THREE.Color('#868d94');
  const tmp = new THREE.Color();

  for (let py = 0; py < size; py++) {
    const wz = (py / size - 0.5) * TERRAIN_SIZE;
    for (let px = 0; px < size; px++) {
      const wx = (px / size - 0.5) * TERRAIN_SIZE;
      const y = getTerrainHeight(wx, wz);

      if (y < WATER_LEVEL) {
        const t = smoothstep(-2.8, WATER_LEVEL, y);
        tmp.copy(deepWater).lerp(shallowWater, t);
      } else if (y < 1.1) {
        const t = smoothstep(0.0, 1.1, y);
        tmp.copy(sand).lerp(meadow, t * 0.35);
      } else if (y < 7.2) {
        const t = smoothstep(1.1, 7.2, y);
        tmp.copy(meadow).lerp(hill, t);
      } else {
        const t = smoothstep(7.2, 13.0, y);
        tmp.copy(hill).lerp(rock, Math.min(1, t * 1.1));
      }

      // Curvas de nível topográficas sutis a cada 2.2m
      if (y > WATER_LEVEL) {
        const contour = Math.abs((y % 2.2) - 1.1);
        if (contour < 0.08) {
          tmp.multiplyScalar(0.86);
        }
      }

      const idx = (py * size + px) * 4;
      data[idx] = Math.round(tmp.r * 255);
      data[idx + 1] = Math.round(tmp.g * 255);
      data[idx + 2] = Math.round(tmp.b * 255);
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  return off;
}

export function createRadar(
  hud,
  { camera, player, denPosition, collectiblesManager, pupsManager }
) {
  const minimapBaseCanvas = createMinimapBaseCanvas();
  const compassCamDir = new THREE.Vector3();

  function updateCompass() {
    const canvas = hud.compassCanvas;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth || 320;
    const h = canvas.clientHeight || 38;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }

    const ctx = canvas.getContext('2d');
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    camera.getWorldDirection(compassCamDir);
    const camHeading = Math.atan2(compassCamDir.x, -compassCamDir.z);
    const halfSpan = Math.PI * 0.48; // ~86° para cada lado

    const cardinals = [
      { angle: 0, label: 'N', main: true },
      { angle: Math.PI * 0.25, label: 'NE', main: false },
      { angle: Math.PI * 0.5, label: 'L', main: true },
      { angle: Math.PI * 0.75, label: 'SE', main: false },
      { angle: Math.PI, label: 'S', main: true },
      { angle: -Math.PI * 0.75, label: 'SO', main: false },
      { angle: -Math.PI * 0.5, label: 'O', main: true },
      { angle: -Math.PI * 0.25, label: 'NO', main: false },
    ];

    // Traços a cada 15°
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1;
    for (let deg = 0; deg < 360; deg += 15) {
      const rad = (deg * Math.PI) / 180;
      const diff = wrapAngle(rad - camHeading);
      if (Math.abs(diff) > halfSpan) continue;
      const sx = w * 0.5 + (diff / halfSpan) * (w * 0.46);
      const tickH = deg % 45 === 0 ? 7 : 4;
      ctx.beginPath();
      ctx.moveTo(sx, h - tickH);
      ctx.lineTo(sx, h);
      ctx.stroke();
    }

    // Pontos cardeais
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const c of cardinals) {
      const diff = wrapAngle(c.angle - camHeading);
      if (Math.abs(diff) > halfSpan) continue;
      const sx = w * 0.5 + (diff / halfSpan) * (w * 0.46);
      ctx.font = c.main ? '700 12px system-ui, sans-serif' : '600 10px system-ui, sans-serif';
      ctx.fillStyle = c.label === 'N' ? '#f87171' : c.main ? '#f8fafc' : '#94a3b8';
      ctx.fillText(c.label, sx, h * 0.45);
    }

    // Luzes da Floresta próximas (< 90m)
    const collectibles = collectiblesManager.items;
    for (let i = 0; i < collectibles.length; i++) {
      const item = collectibles[i];
      if (item.collected) continue;
      const dx = item.position.x - player.position.x;
      const dz = item.position.z - player.position.z;
      if (dx * dx + dz * dz > 90 * 90) continue;
      const bearing = Math.atan2(dx, -dz);
      const diff = wrapAngle(bearing - camHeading);
      if (Math.abs(diff) > halfSpan) continue;
      const sx = w * 0.5 + (diff / halfSpan) * (w * 0.46);
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(sx, h * 0.72, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Filhotes perdidos
    const foxPups = pupsManager.pups;
    for (let i = 0; i < foxPups.length; i++) {
      const pup = foxPups[i];
      if (pup.state !== 'lost') continue;
      const dx = pup.root.position.x - player.position.x;
      const dz = pup.root.position.z - player.position.z;
      const bearing = Math.atan2(dx, -dz);
      const diff = wrapAngle(bearing - camHeading);
      if (Math.abs(diff) > halfSpan) continue;
      const sx = w * 0.5 + (diff / halfSpan) * (w * 0.46);
      ctx.fillStyle = '#fb7185';
      ctx.beginPath();
      ctx.arc(sx, h * 0.68, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Marcador permanente da Toca Segura (preso nas bordas se estiver atrás da câmera)
    const denDx = denPosition.x - player.position.x;
    const denDz = denPosition.z - player.position.z;
    const denDist = Math.round(Math.hypot(denDx, denDz));
    const denBearing = Math.atan2(denDx, -denDz);
    const denDiff = wrapAngle(denBearing - camHeading);
    const clampedDen = Math.max(-halfSpan, Math.min(halfSpan, denDiff));
    const denX = w * 0.5 + (clampedDen / halfSpan) * (w * 0.44);

    ctx.fillStyle = '#4ade80';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(denX, 7);
    ctx.lineTo(denX + 6, 14);
    ctx.lineTo(denX + 4, 14);
    ctx.lineTo(denX + 4, 21);
    ctx.lineTo(denX - 4, 21);
    ctx.lineTo(denX - 4, 14);
    ctx.lineTo(denX - 6, 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (Math.abs(denDiff) < halfSpan * 0.75) {
      ctx.font = '700 9px system-ui, sans-serif';
      ctx.fillStyle = '#bbf7d0';
      ctx.fillText(`${denDist}m`, denX, 30);
    }

    // Ponteiro central da câmera
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(w * 0.5 - 4, 0);
    ctx.lineTo(w * 0.5 + 4, 0);
    ctx.lineTo(w * 0.5, 5);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  function updateMinimap(timeSec) {
    const canvas = hud.minimapCanvas;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const size = canvas.clientWidth || 176;
    if (canvas.width !== Math.round(size * dpr) || canvas.height !== Math.round(size * dpr)) {
      canvas.width = Math.round(size * dpr);
      canvas.height = Math.round(size * dpr);
    }

    const ctx = canvas.getContext('2d');
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, size, size);

    const toMapX = (wx) => (wx / TERRAIN_SIZE + 0.5) * size;
    const toMapY = (wz) => (wz / TERRAIN_SIZE + 0.5) * size;

    // Base topográfica pré-renderizada
    ctx.drawImage(minimapBaseCanvas, 0, 0, size, size);

    const px = toMapX(player.position.x);
    const py = toMapY(player.position.z);
    const dx = toMapX(denPosition.x);
    const dy = toMapY(denPosition.z);

    // Cone suave de visão da câmera
    camera.getWorldDirection(compassCamDir);
    const camAngle = Math.atan2(compassCamDir.z, compassCamDir.x);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.arc(px, py, size * 0.15, camAngle - 0.45, camAngle + 0.45);
    ctx.closePath();
    ctx.fill();

    // Linha guia tracejada para a Toca quando houver filhote seguindo
    if (pupsManager.hasFollowing()) {
      ctx.save();
      ctx.strokeStyle = 'rgba(74, 222, 128, 0.85)';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.lineDashOffset = -timeSec * 14;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(dx, dy);
      ctx.stroke();
      ctx.restore();
    }

    // Luzes da Floresta
    const collectibles = collectiblesManager.items;
    for (let i = 0; i < collectibles.length; i++) {
      const item = collectibles[i];
      if (item.collected) continue;
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(toMapX(item.position.x), toMapY(item.position.z), 2.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Filhotes
    const foxPups = pupsManager.pups;
    for (let i = 0; i < foxPups.length; i++) {
      const pup = foxPups[i];
      const mx = toMapX(pup.root.position.x);
      const my = toMapY(pup.root.position.z);
      if (pup.state === 'lost') {
        const pulse = 3.2 + Math.sin(timeSec * 4.5 + pup.phase) * 0.8;
        ctx.fillStyle = 'rgba(251, 113, 133, 0.35)';
        ctx.beginPath();
        ctx.arc(mx, my, pulse + 2.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#fb7185';
        ctx.beginPath();
        ctx.arc(mx, my, 3.2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#fdba74';
        ctx.beginPath();
        ctx.arc(mx, my, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Toca Segura
    const denPulse = 8 + Math.sin(timeSec * 3.0) * 1.8;
    ctx.strokeStyle = 'rgba(74, 222, 128, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(dx, dy, denPulse, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#4ade80';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(dx, dy - 6);
    ctx.lineTo(dx + 6, dy);
    ctx.lineTo(dx + 4, dy);
    ctx.lineTo(dx + 4, dy + 5);
    ctx.lineTo(dx - 4, dy + 5);
    ctx.lineTo(dx - 4, dy);
    ctx.lineTo(dx - 6, dy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Seta da raposa (jogador)
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(Math.atan2(Math.sin(player.rotation.y), -Math.cos(player.rotation.y)));
    ctx.fillStyle = '#fb923c';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -6.5);
    ctx.lineTo(5, 5.5);
    ctx.lineTo(0, 3);
    ctx.lineTo(-5, 5.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }

  function update(elapsedTime) {
    updateCompass();
    updateMinimap(elapsedTime);
  }

  return { update };
}
