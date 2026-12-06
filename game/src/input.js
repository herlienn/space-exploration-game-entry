// Starlight Survey — input, keyboard and mouse. One job: turn keys and
// clicks into a small state the loop reads every frame. Nothing here knows
// what the game does with a press.

export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_SCAN = 'scan';
export const ACTION_SURVEY = 'survey';
export const ACTION_REFUEL = 'refuel';
export const ACTION_MUTE = 'mute';
export const ACTION_HELP = 'help';

/** Fresh input state: no keys held, no clicks queued. */
export function createInput() {
  return {
    keys: new Set(), // codes held down right now
    pressed: new Set(), // codes pressed since the last frame was read
    mouse: { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 },
    // Thrust direction for this frame, from WASD or the arrow keys.
    get thrust() {
      let x = 0;
      let y = 0;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y -= 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y += 1;
      return { x, y };
    },
  };
}

/** Attach the listeners. Call once, with the canvas for mouse position. */
export function bindInput(input, canvas) {
  const keyMap = {
    Enter: ACTION_CONFIRM,
    Space: ACTION_SCAN, // thumb on the scanner; WASD + arrows fly the ship
    KeyP: ACTION_PAUSE, Escape: ACTION_PAUSE,
    KeyE: ACTION_SURVEY, KeyR: ACTION_REFUEL, KeyM: ACTION_MUTE, KeyH: ACTION_HELP,
  };
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
    if (!e.repeat) {
      input.keys.add(e.code);
      const action = keyMap[e.code];
      if (action) input.pressed.add(action);
    }
  });
  window.addEventListener('keyup', (e) => {
    input.keys.delete(e.code);
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
  });
  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = e.clientX - rect.left;
    input.mouse.y = e.clientY - rect.top;
  });
  canvas.addEventListener('click', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.clickX = e.clientX - rect.left;
    input.mouse.clickY = e.clientY - rect.top;
    input.mouse.clicked = true;
  });
}

/**
 * Take the actions pressed since the last frame, then clear them.
 * Returns a Set of action names (confirm, scan, survey, ...).
 */
export function takePressed(input) {
  const out = new Set(input.pressed);
  input.pressed.clear();
  return out;
}

/** Take a queued click, if any, then clear it. Returns {x, y} or null. */
export function takeClick(input) {
  if (!input.mouse.clicked) return null;
  input.mouse.clicked = false;
  return { x: input.mouse.clickX, y: input.mouse.clickY };
}
