import { JOYSTICK_MAX_RADIUS } from '../config/constants.js';

export function createInputManager(
  hud,
  {
    onMoveStart,
    onAnyNonMusicKey,
    onScent,
    onToggleMusic,
    onToggleMinimap,
    onRecenterCamera,
    onResetPlayer,
    onTouchInteract,
  }
) {
  const keys = {
    forward: false,
    backward: false,
    left: false,
    right: false,
    run: false,
    crouch: false,
    jump: false,
  };

  const touchInput = {
    active: false,
    pointerId: null,
    x: 0,
    y: 0,
    magnitude: 0,
    crouchToggle: false,
  };

  function resetJoystick() {
    touchInput.active = false;
    touchInput.pointerId = null;
    touchInput.x = 0;
    touchInput.y = 0;
    touchInput.magnitude = 0;
    hud.touchJoystickKnob.style.transform = 'translate(0px, 0px)';
  }

  function clearAll() {
    keys.forward = false;
    keys.backward = false;
    keys.left = false;
    keys.right = false;
    keys.run = false;
    keys.crouch = false;
    keys.jump = false;
    resetJoystick();
    touchInput.crouchToggle = false;
    hud.touchCrouchBtn.classList.remove('active');
  }

  function handleKeyChange(event, isPressed) {
    switch (event.code) {
      case 'KeyW':
      case 'ArrowUp':
        if (isPressed && onMoveStart) onMoveStart();
        keys.forward = isPressed;
        break;
      case 'KeyS':
      case 'ArrowDown':
        if (isPressed && onMoveStart) onMoveStart();
        keys.backward = isPressed;
        break;
      case 'KeyA':
      case 'ArrowLeft':
        if (isPressed && onMoveStart) onMoveStart();
        keys.left = isPressed;
        break;
      case 'KeyD':
      case 'ArrowRight':
        if (isPressed && onMoveStart) onMoveStart();
        keys.right = isPressed;
        break;
      case 'ShiftLeft':
      case 'ShiftRight':
        keys.run = isPressed;
        break;
      case 'ControlLeft':
      case 'ControlRight':
      case 'KeyQ':
        keys.crouch = isPressed;
        break;
      case 'Space':
        if (isPressed) event.preventDefault();
        keys.jump = isPressed;
        break;
      case 'KeyF':
        if (isPressed && !event.repeat && onScent) {
          onScent();
        }
        break;
      case 'KeyM':
        if (isPressed && !event.repeat && onToggleMinimap) {
          onToggleMinimap();
        }
        break;
      case 'KeyN':
        if (isPressed && !event.repeat && onToggleMusic) {
          onToggleMusic();
        }
        return;
      case 'KeyC':
        if (isPressed && onRecenterCamera) {
          onRecenterCamera();
        }
        break;
      case 'KeyR':
        if (isPressed && onResetPlayer) {
          onResetPlayer();
        }
        break;
      default:
        break;
    }
  }

  window.addEventListener('keydown', (e) => {
    if (e.code !== 'KeyN' && onAnyNonMusicKey) {
      onAnyNonMusicKey();
    }
    handleKeyChange(e, true);
  });
  window.addEventListener('keyup', (e) => handleKeyChange(e, false));
  window.addEventListener('blur', clearAll);

  function updateJoystickFromPointer(clientX, clientY) {
    const rect = hud.touchJoystick.getBoundingClientRect();
    const centerX = rect.left + rect.width * 0.5;
    const centerY = rect.top + rect.height * 0.5;
    let dx = clientX - centerX;
    let dy = clientY - centerY;
    const dist = Math.hypot(dx, dy);

    if (dist > JOYSTICK_MAX_RADIUS) {
      dx = (dx / dist) * JOYSTICK_MAX_RADIUS;
      dy = (dy / dist) * JOYSTICK_MAX_RADIUS;
    }

    hud.touchJoystickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
    touchInput.x = dx / JOYSTICK_MAX_RADIUS;
    touchInput.y = dy / JOYSTICK_MAX_RADIUS;
    touchInput.magnitude = Math.min(1, dist / JOYSTICK_MAX_RADIUS);

    if (touchInput.magnitude > 0.12) {
      if (onMoveStart) onMoveStart();
      if (onTouchInteract) onTouchInteract();
    }
  }

  hud.touchJoystick.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    e.preventDefault();
    touchInput.active = true;
    touchInput.pointerId = e.pointerId;
    if (hud.touchJoystick.setPointerCapture) {
      try {
        hud.touchJoystick.setPointerCapture(e.pointerId);
      } catch {
        // Ignora em navegadores sem suporte
      }
    }
    updateJoystickFromPointer(e.clientX, e.clientY);
  });

  hud.touchJoystick.addEventListener('pointermove', (e) => {
    if (!touchInput.active || e.pointerId !== touchInput.pointerId) return;
    e.stopPropagation();
    e.preventDefault();
    updateJoystickFromPointer(e.clientX, e.clientY);
  });

  hud.touchJoystick.addEventListener('pointerup', (e) => {
    if (e.pointerId !== touchInput.pointerId) return;
    e.stopPropagation();
    resetJoystick();
  });

  hud.touchJoystick.addEventListener('pointercancel', (e) => {
    if (e.pointerId !== touchInput.pointerId) return;
    e.stopPropagation();
    resetJoystick();
  });

  hud.touchJumpBtn.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    e.preventDefault();
    if (onTouchInteract) onTouchInteract();
    keys.jump = true;
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((evtName) => {
    hud.touchJumpBtn.addEventListener(evtName, (e) => {
      e.stopPropagation();
      keys.jump = false;
    });
  });

  hud.touchScentBtn.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    e.preventDefault();
    if (onTouchInteract) onTouchInteract();
    if (onScent) onScent();
  });

  hud.touchCrouchBtn.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    e.preventDefault();
    if (onTouchInteract) onTouchInteract();
    touchInput.crouchToggle = !touchInput.crouchToggle;
    hud.touchCrouchBtn.classList.toggle('active', touchInput.crouchToggle);
  });

  hud.touchCenterBtn.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    e.preventDefault();
    if (onTouchInteract) onTouchInteract();
    if (onRecenterCamera) onRecenterCamera();
  });

  return {
    keys,
    touchInput,
    clearAll,
  };
}
