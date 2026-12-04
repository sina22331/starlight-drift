// input.js — keyboard and mouse input. Keys drive the ship; a mouse click
// on the star chart sets a navigation beacon to the nearest site, and
// clicking empty space clears it. The first gesture also wakes the music.

export function createInput() {
  return {
    thrust: false,
    left: false,
    right: false,
    brake: false,
    keys: new Set(),
  };
}

/**
 * Listen for keys and clicks. callbacks: { onScan, onFirstGesture,
 * onNavigate(worldX, worldY), onToggleMusic }.
 * Returns a cleanup function.
 */
export function bindInput(input, canvas, callbacks) {
  const keyMap = {
    KeyW: 'thrust', ArrowUp: 'thrust',
    KeyA: 'left', ArrowLeft: 'left',
    KeyD: 'right', ArrowRight: 'right',
    KeyS: 'brake', ArrowDown: 'brake',
  };

  function onKeyDown(event) {
    if (event.repeat) return;
    const action = keyMap[event.code];
    if (action) {
      input[action] = true;
      input.keys.add(event.code);
      event.preventDefault();
    }
    if (event.code === 'KeyE') callbacks.onScan?.();
    if (event.code === 'KeyM') callbacks.onToggleMusic?.();
    callbacks.onFirstGesture?.();
  }
  function onKeyUp(event) {
    const action = keyMap[event.code];
    if (action) {
      input[action] = false;
      input.keys.delete(event.code);
    }
  }
  function onPointerDown(event) {
    callbacks.onFirstGesture?.();
    const rect = canvas.getBoundingClientRect();
    const screenX = event.clientX - rect.left;
    const screenY = event.clientY - rect.top;
    callbacks.onNavigate?.(screenX, screenY);
  }
  function onBlur() {
    input.thrust = false;
    input.left = false;
    input.right = false;
    input.brake = false;
    input.keys.clear();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('pointerdown', onPointerDown);
  return () => {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', onBlur);
    canvas.removeEventListener('pointerdown', onPointerDown);
  };
}
