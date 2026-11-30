import { BEST_TIME_STORAGE_KEY, CHALLENGE_DURATION } from '../config/constants.js';
import { formatTime } from '../utils/math.js';

export function createChallengeManager({
  hud,
  audio,
  updateSunByProgress,
  collectiblesManager,
  pupsManager,
  scentSystem,
  clearInput,
  resetPlayer,
}) {
  let challengeState = 'waiting'; // 'waiting' | 'running' | 'won' | 'lost' | 'free'
  let timeRemaining = CHALLENGE_DURATION;
  let challengeElapsed = 0;
  let lastCountdownBeep = -1;

  function showChallengeResult(won) {
    const collectedCount = collectiblesManager.getCollectedCount();
    const totalCollectibles = collectiblesManager.getTotalCount();
    const safePupsCount = pupsManager.getSafeCount();
    const totalPups = pupsManager.getTotalCount();

    if (won) {
      let bestSec = challengeElapsed;
      try {
        const saved = parseFloat(localStorage.getItem(BEST_TIME_STORAGE_KEY));
        if (Number.isFinite(saved) && saved < bestSec) {
          bestSec = saved;
        } else {
          localStorage.setItem(BEST_TIME_STORAGE_KEY, String(bestSec));
        }
      } catch {
        // Ignora caso localStorage esteja indisponível
      }

      hud.showResultModal({
        title: 'Família Reunida!',
        desc: 'Você trouxe todos os 4 filhotes em segurança para a toca antes de anoitecer!',
        statsHtml: `
          <div class="hud-row"><span>Tempo gasto</span><span class="hud-value">${formatTime(challengeElapsed)}</span></div>
          <div class="hud-row"><span>Tempo restante</span><span class="hud-value">${formatTime(timeRemaining)}</span></div>
          <div class="hud-row"><span>Melhor tempo</span><span class="hud-value">${formatTime(bestSec)}</span></div>
          <div class="hud-row"><span>Luzes coletadas</span><span class="hud-value">${collectedCount} / ${totalCollectibles}</span></div>
        `,
        restartLabel: 'Jogar Novamente',
        freeLabel: 'Continuar Explorando',
      });
    } else {
      hud.showResultModal({
        title: 'O Tempo Acabou!',
        desc: 'Anoiteceu antes de todos os filhotes chegarem à toca. Use o faro (F) e as Luzes (+5s) para ganhar tempo!',
        statsHtml: `
          <div class="hud-row"><span>Filhotes na toca</span><span class="hud-value">${safePupsCount} / ${totalPups}</span></div>
          <div class="hud-row"><span>Luzes coletadas</span><span class="hud-value">${collectedCount} / ${totalCollectibles}</span></div>
        `,
        restartLabel: 'Tentar Novamente',
        freeLabel: 'Explorar Livremente',
      });
    }
  }

  function restart() {
    challengeState = 'waiting';
    timeRemaining = CHALLENGE_DURATION;
    challengeElapsed = 0;
    lastCountdownBeep = -1;

    collectiblesManager.reset();
    pupsManager.reset();
    scentSystem.reset();

    hud.setCollectibles(0, collectiblesManager.getTotalCount(), false);
    hud.setPups(0, pupsManager.getTotalCount(), 0, false);
    hud.setTimer(formatTime(CHALLENGE_DURATION), { warn: false, danger: false });
    hud.hideResultModal();

    updateSunByProgress(1);
    resetPlayer();
  }

  function enterFreeMode() {
    challengeState = 'free';
    hud.hideResultModal();
    hud.setTimer('Livre', { warn: false, danger: false });
    updateSunByProgress(1);
  }

  function addBonusTime(seconds) {
    if (challengeState === 'running') {
      timeRemaining += seconds;
    }
  }

  function onAllPupsSafe() {
    if (challengeState === 'running') {
      challengeState = 'won';
      showChallengeResult(true);
    }
  }

  function update(dt, isFoxMoving) {
    if (challengeState === 'waiting') {
      if (isFoxMoving) {
        challengeState = 'running';
        hud.showToast('O tempo começou! Leve os 4 filhotes para a Toca Segura!', 3200);
      }
      return;
    }

    if (challengeState !== 'running') return;

    timeRemaining = Math.max(0, timeRemaining - dt);
    challengeElapsed += dt;

    hud.setTimer(formatTime(timeRemaining), {
      warn: timeRemaining < 45 && timeRemaining >= 20,
      danger: timeRemaining < 20,
    });

    const ceilSec = Math.ceil(timeRemaining);
    if (ceilSec <= 10 && ceilSec > 0 && ceilSec !== lastCountdownBeep) {
      lastCountdownBeep = ceilSec;
      audio.playCountdownBeep();
    }

    updateSunByProgress(Math.min(1, timeRemaining / CHALLENGE_DURATION));

    if (timeRemaining <= 0) {
      challengeState = 'lost';
      clearInput();
      audio.playTimeUpSound();
      showChallengeResult(false);
    }
  }

  hud.resultRestartBtn.addEventListener('click', restart);
  hud.resultFreeBtn.addEventListener('click', enterFreeMode);

  return {
    getState: () => challengeState,
    addBonusTime,
    onAllPupsSafe,
    restart,
    enterFreeMode,
    update,
  };
}
