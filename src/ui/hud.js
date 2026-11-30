import './hud.css';

export function createHud() {
  const countersEl = document.createElement('div');
  countersEl.id = 'hud-counters';
  countersEl.innerHTML = `
    <div class="hud-counter-item">
      <svg class="hud-counter-icon" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <path d="M6 8L15 15L20 13L25 15L34 8L32 23C31 30 26 35 20 35C14 35 9 30 8 23L6 8Z" fill="#ff8826" stroke="#1a0f00" stroke-width="2.6" stroke-linejoin="round"/>
        <path d="M9 11L13 15L9 19Z" fill="#1a0f00"/>
        <path d="M31 11L27 15L31 19Z" fill="#1a0f00"/>
        <path d="M10 24C12 29 15.5 33.5 20 33.5C24.5 33.5 28 29 30 24C27 25.5 23.5 28 20 28C16.5 28 13 25.5 10 24Z" fill="#fff7ed"/>
        <circle cx="15" cy="21" r="2.2" fill="#1a0f00"/>
        <circle cx="25" cy="21" r="2.2" fill="#1a0f00"/>
        <ellipse cx="20" cy="29.5" rx="3" ry="2.2" fill="#1a0f00"/>
      </svg>
      <span id="hud-pups" class="hud-counter-val hud-counter-pups">0/4</span>
    </div>
    <div class="hud-counter-item">
      <svg class="hud-counter-icon" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <radialGradient id="orbGrad" cx="35%" cy="32%" r="68%">
            <stop offset="0%" stop-color="#ffffff"/>
            <stop offset="45%" stop-color="#ffe44d"/>
            <stop offset="100%" stop-color="#eab308"/>
          </radialGradient>
        </defs>
        <circle cx="20" cy="20" r="14" fill="url(#orbGrad)" stroke="#1a0f00" stroke-width="2.6"/>
        <circle cx="15" cy="15" r="3.5" fill="#ffffff" opacity="0.85"/>
      </svg>
      <span id="hud-collectibles" class="hud-counter-val hud-counter-orbs">0/15</span>
    </div>
    <div id="hud-scent">Faro ativo!</div>
  `;

  const timerWrap = document.createElement('div');
  timerWrap.id = 'hud-timer-wrap';
  timerWrap.innerHTML = `<span id="hud-timer">03:00</span>`;

  const musicBtn = document.createElement('button');
  musicBtn.id = 'hud-music-btn';
  musicBtn.className = 'hud-music-btn';
  musicBtn.type = 'button';
  musicBtn.title = 'Música (N)';
  musicBtn.textContent = '🔇';

  const controlsCard = document.createElement('div');
  controlsCard.className = 'hud-card hud-desktop-only';
  controlsCard.style.bottom = '16px';
  controlsCard.style.left = '16px';
  controlsCard.style.display = 'flex';
  controlsCard.style.flexWrap = 'wrap';
  controlsCard.style.gap = '10px 16px';
  controlsCard.style.maxWidth = '560px';
  controlsCard.innerHTML = `
    <div style="display:flex;align-items:center;gap:6px;color:#cbd5e1"><span style="padding:2px 7px;border-radius:6px;font-size:11px;font-weight:700;color:#f8fafc;background:rgba(255,255,255,0.14);border:1px solid rgba(255,255,255,0.2)">WASD</span> Mover</div>
    <div style="display:flex;align-items:center;gap:6px;color:#cbd5e1"><span style="padding:2px 7px;border-radius:6px;font-size:11px;font-weight:700;color:#f8fafc;background:rgba(255,255,255,0.14);border:1px solid rgba(255,255,255,0.2)">Shift</span> Correr</div>
    <div style="display:flex;align-items:center;gap:6px;color:#cbd5e1"><span style="padding:2px 7px;border-radius:6px;font-size:11px;font-weight:700;color:#f8fafc;background:rgba(255,255,255,0.14);border:1px solid rgba(255,255,255,0.2)">Ctrl / Q</span> Agachar / Furtivo</div>
    <div style="display:flex;align-items:center;gap:6px;color:#cbd5e1"><span style="padding:2px 7px;border-radius:6px;font-size:11px;font-weight:700;color:#f8fafc;background:rgba(255,255,255,0.14);border:1px solid rgba(255,255,255,0.2)">Space</span> Pular</div>
    <div style="display:flex;align-items:center;gap:6px;color:#cbd5e1"><span style="padding:2px 7px;border-radius:6px;font-size:11px;font-weight:700;color:#f8fafc;background:rgba(255,255,255,0.14);border:1px solid rgba(255,255,255,0.2)">F</span> Faro da raposa</div>
    <div style="display:flex;align-items:center;gap:6px;color:#cbd5e1"><span style="padding:2px 7px;border-radius:6px;font-size:11px;font-weight:700;color:#f8fafc;background:rgba(255,255,255,0.14);border:1px solid rgba(255,255,255,0.2)">M</span> Ampliar mapa</div>
    <div style="display:flex;align-items:center;gap:6px;color:#cbd5e1"><span style="padding:2px 7px;border-radius:6px;font-size:11px;font-weight:700;color:#f8fafc;background:rgba(255,255,255,0.14);border:1px solid rgba(255,255,255,0.2)">N</span> Música</div>
    <div style="display:flex;align-items:center;gap:6px;color:#cbd5e1"><span style="padding:2px 7px;border-radius:6px;font-size:11px;font-weight:700;color:#f8fafc;background:rgba(255,255,255,0.14);border:1px solid rgba(255,255,255,0.2)">Mouse</span> Câmera / Zoom</div>
    <div style="display:flex;align-items:center;gap:6px;color:#cbd5e1"><span style="padding:2px 7px;border-radius:6px;font-size:11px;font-weight:700;color:#f8fafc;background:rgba(255,255,255,0.14);border:1px solid rgba(255,255,255,0.2)">C</span> Centralizar câmera</div>
    <div style="display:flex;align-items:center;gap:6px;color:#cbd5e1"><span style="padding:2px 7px;border-radius:6px;font-size:11px;font-weight:700;color:#f8fafc;background:rgba(255,255,255,0.14);border:1px solid rgba(255,255,255,0.2)">R</span> Reposicionar</div>
  `;

  const compassWrap = document.createElement('div');
  compassWrap.id = 'hud-compass-wrap';
  compassWrap.innerHTML = `<canvas id="hud-compass"></canvas>`;

  const minimapWrap = document.createElement('div');
  minimapWrap.id = 'hud-minimap-wrap';
  minimapWrap.innerHTML = `
    <div class="minimap-circle">
      <canvas id="hud-minimap"></canvas>
      <span class="minimap-north">N</span>
    </div>
    <div class="minimap-legend">
      <span><span class="minimap-dot" style="background:#4ade80"></span>Toca</span>
      <span><span class="minimap-dot" style="background:#fb923c"></span>Você</span>
      <span><span class="minimap-dot" style="background:#fb7185"></span>Filhote</span>
      <span><span class="minimap-dot" style="background:#fde047"></span>Luz</span>
    </div>
  `;

  const toastEl = document.createElement('div');
  toastEl.id = 'hud-toast';

  const resultOverlay = document.createElement('div');
  resultOverlay.id = 'hud-result-overlay';
  resultOverlay.innerHTML = `
    <div class="result-box">
      <h2 id="result-title">Família Reunida!</h2>
      <p id="result-desc"></p>
      <div id="result-stats" class="result-stats"></div>
      <div class="result-actions">
        <button id="result-restart-btn" class="result-btn result-btn-primary" type="button">Jogar Novamente</button>
        <button id="result-free-btn" class="result-btn result-btn-secondary" type="button">Explorar Livremente</button>
      </div>
    </div>
  `;

  const introOverlay = document.createElement('div');
  introOverlay.id = 'hud-intro-overlay';
  introOverlay.innerHTML = `
    <div class="result-box">
      <h2>Missão da Raposa</h2>
      <p>Encontre os <strong>4 filhotes perdidos</strong> pelo vale e traga-os de volta à <strong>Toca Segura</strong> antes do anoitecer!</p>
      <div class="result-stats">
        <div class="hud-row"><span>Faro da raposa (<b>F</b>)</span><span class="hud-value">Guia até filhotes e toca</span></div>
        <div class="hud-row"><span>Mapa da região (<b>M</b>)</span><span class="hud-value">Mostra toca e trilha</span></div>
        <div class="hud-row"><span>Bônus de tempo</span><span class="hud-value">+20s por filhote · +5s por luz</span></div>
      </div>
      <div class="result-actions">
        <button id="intro-start-btn" class="result-btn result-btn-primary" type="button">Começar</button>
      </div>
    </div>
  `;

  const touchControls = document.createElement('div');
  touchControls.id = 'touch-controls';
  touchControls.innerHTML = `
    <div id="touch-joystick">
      <div id="touch-joystick-knob"></div>
    </div>
    <div id="touch-actions">
      <button id="touch-jump-btn" class="touch-btn" type="button">Pular</button>
      <button id="touch-scent-btn" class="touch-btn" type="button">Faro</button>
      <button id="touch-crouch-btn" class="touch-btn" type="button">Furtivo</button>
      <button id="touch-center-btn" class="touch-btn" type="button">Câm</button>
    </div>
  `;

  document.body.append(
    countersEl,
    timerWrap,
    musicBtn,
    controlsCard,
    compassWrap,
    minimapWrap,
    touchControls,
    toastEl,
    introOverlay,
    resultOverlay
  );

  const collectiblesEl = document.getElementById('hud-collectibles');
  const pupsEl = document.getElementById('hud-pups');
  const timerEl = document.getElementById('hud-timer');
  const scentEl = document.getElementById('hud-scent');
  const resultTitle = document.getElementById('result-title');
  const resultDesc = document.getElementById('result-desc');
  const resultStats = document.getElementById('result-stats');

  minimapWrap.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
  });
  minimapWrap.addEventListener('click', (e) => {
    e.stopPropagation();
    minimapWrap.classList.toggle('expanded');
  });

  let toastTimerId = null;

  function showToast(message, durationMs = 2400) {
    toastEl.textContent = message;
    toastEl.classList.add('visible');
    if (toastTimerId) clearTimeout(toastTimerId);
    toastTimerId = setTimeout(() => {
      toastEl.classList.remove('visible');
    }, durationMs);
  }

  function dismissIntroOverlay() {
    if (introOverlay && !introOverlay.classList.contains('hidden')) {
      introOverlay.classList.add('hidden');
    }
  }

  function triggerPop(el) {
    if (!el) return;
    el.classList.remove('hud-pop');
    void el.offsetWidth;
    el.classList.add('hud-pop');
  }

  function setCollectibles(collected, total, animate = true) {
    collectiblesEl.textContent = `${collected}/${total}`;
    if (animate) triggerPop(collectiblesEl);
  }

  function setPups(safeCount, total, followingCount = 0, animate = true) {
    pupsEl.textContent =
      followingCount > 0
        ? `${safeCount}/${total} (+${followingCount})`
        : `${safeCount}/${total}`;
    if (animate) triggerPop(pupsEl);
  }

  function setTimer(text, { warn = false, danger = false } = {}) {
    timerEl.textContent = text;
    timerEl.classList.toggle('hud-timer-warn', warn);
    timerEl.classList.toggle('hud-timer-danger', danger);
  }

  function setScent(text) {
    scentEl.textContent = text;
    scentEl.classList.add('visible');
  }

  function hideScent() {
    scentEl.classList.remove('visible');
  }

  function setMusicButtonState({ muted, started }) {
    if (muted) {
      musicBtn.textContent = '🔇';
      musicBtn.title = 'Música muda (N)';
    } else if (started) {
      musicBtn.textContent = '🔊';
      musicBtn.title = 'Música tocando (N)';
    } else {
      musicBtn.textContent = '🔊';
      musicBtn.title = 'Ativar música (N)';
    }
  }

  function showResultModal({ title, desc, statsHtml, restartLabel, freeLabel }) {
    resultTitle.textContent = title;
    resultDesc.textContent = desc;
    resultStats.innerHTML = statsHtml;
    document.getElementById('result-restart-btn').textContent = restartLabel;
    document.getElementById('result-free-btn').textContent = freeLabel;
    resultOverlay.classList.add('visible');
  }

  function hideResultModal() {
    resultOverlay.classList.remove('visible');
  }

  function toggleMinimapExpanded() {
    minimapWrap.classList.toggle('expanded');
  }

  return {
    compassCanvas: document.getElementById('hud-compass'),
    minimapCanvas: document.getElementById('hud-minimap'),
    minimapWrap,
    musicBtn,
    introStartBtn: document.getElementById('intro-start-btn'),
    resultRestartBtn: document.getElementById('result-restart-btn'),
    resultFreeBtn: document.getElementById('result-free-btn'),
    touchJoystick: document.getElementById('touch-joystick'),
    touchJoystickKnob: document.getElementById('touch-joystick-knob'),
    touchJumpBtn: document.getElementById('touch-jump-btn'),
    touchScentBtn: document.getElementById('touch-scent-btn'),
    touchCrouchBtn: document.getElementById('touch-crouch-btn'),
    touchCenterBtn: document.getElementById('touch-center-btn'),
    showToast,
    dismissIntroOverlay,
    setCollectibles,
    setPups,
    setTimer,
    setScent,
    hideScent,
    setMusicButtonState,
    showResultModal,
    hideResultModal,
    toggleMinimapExpanded,
  };
}
