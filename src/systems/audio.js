import { AUDIO_BG_MUSIC_PATH, BG_MUSIC_TARGET_VOLUME } from '../config/constants.js';

export function createAudioManager({ onMusicStateChange } = {}) {
  let sharedAudioCtx = null;

  function getAudioContext() {
    try {
      if (!sharedAudioCtx) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (Ctx) sharedAudioCtx = new Ctx();
      }
      if (sharedAudioCtx && sharedAudioCtx.state === 'suspended') {
        sharedAudioCtx.resume();
      }
      return sharedAudioCtx;
    } catch {
      return null;
    }
  }

  const bgMusic = new Audio(AUDIO_BG_MUSIC_PATH);
  bgMusic.loop = true;
  bgMusic.preload = 'auto';
  bgMusic.volume = 0;

  let bgMusicStarted = false;
  let bgMusicMuted = false;

  function getMusicState() {
    return { started: bgMusicStarted, muted: bgMusicMuted };
  }

  function notifyMusicState() {
    if (onMusicStateChange) {
      onMusicStateChange(getMusicState());
    }
  }

  function tryStartBgMusic() {
    if (bgMusicStarted || bgMusicMuted) return;
    bgMusic
      .play()
      .then(() => {
        bgMusicStarted = true;
        notifyMusicState();
      })
      .catch(() => {
        // Aguarda próxima interação do usuário caso o navegador bloqueie autoplay
      });
  }

  function toggleBgMusic() {
    bgMusicMuted = !bgMusicMuted;
    bgMusic.muted = bgMusicMuted;
    if (!bgMusicMuted) {
      if (!bgMusicStarted) {
        tryStartBgMusic();
      } else if (bgMusic.paused) {
        bgMusic.play().catch(() => {});
      }
    }
    notifyMusicState();
  }

  function update(dt) {
    if (bgMusicStarted && !bgMusicMuted && bgMusic.volume < BG_MUSIC_TARGET_VOLUME) {
      bgMusic.volume = Math.min(BG_MUSIC_TARGET_VOLUME, bgMusic.volume + dt * 0.25);
    }
  }

  function playCollectChime(collectedCount, totalCount) {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    const baseIdx = Math.min(scale.length - 2, Math.floor((collectedCount / totalCount) * 4));
    const notes =
      collectedCount >= totalCount
        ? [523.25, 659.25, 783.99, 1046.5]
        : [scale[baseIdx], scale[baseIdx + 1]];

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === notes.length - 1 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.075);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.075);
      gain.gain.exponentialRampToValueAtTime(0.11, now + idx * 0.075 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.075 + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.075);
      osc.stop(now + idx * 0.075 + 0.6);
    });
  }

  function playScentPulseSound() {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(680, now + 0.35);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.07, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.48);
  }

  function playDenSafeChime(safeCount, totalCount) {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes =
      safeCount >= totalCount
        ? [392.0, 493.88, 587.33, 783.99, 987.77]
        : [392.0, 493.88, 587.33, 783.99];

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.085);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.085);
      gain.gain.exponentialRampToValueAtTime(0.11, now + idx * 0.085 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.085 + 0.65);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.085);
      osc.stop(now + idx * 0.085 + 0.7);
    });
  }

  function playPupRescueChime(foundCount, totalCount) {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes =
      foundCount >= totalCount
        ? [523.25, 659.25, 783.99, 1046.5]
        : [440.0, 554.37, 659.25];

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.07);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.1, now + idx * 0.07 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.07 + 0.5);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.07);
      osc.stop(now + idx * 0.07 + 0.55);
    });
  }

  function playCountdownBeep() {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.06, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  function playTimeUpSound() {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    [392.0, 349.23, 293.66].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.16);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.16);
      gain.gain.exponentialRampToValueAtTime(0.11, now + idx * 0.16 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.16 + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.16);
      osc.stop(now + idx * 0.16 + 0.6);
    });
  }

  return {
    tryStartBgMusic,
    toggleBgMusic,
    update,
    getMusicState,
    playCollectChime,
    playScentPulseSound,
    playPupRescueChime,
    playDenSafeChime,
    playCountdownBeep,
    playTimeUpSound,
  };
}
