// Keyboard and pointer input. One-shot presses (jump, dash, hide, start, pause) are
// queued as bit flags and taken once by the loop, so a press between two frames is
// never lost and never counted twice. Held keys are read every frame.

export const ACTION_JUMP = 1;
export const ACTION_DASH = 2;
export const ACTION_HIDE = 4;
export const ACTION_CONFIRM = 8;
export const ACTION_PAUSE = 16;
export const ACTION_MUTE = 32;

const JUMP = new Set(['Space', 'ArrowUp', 'KeyW']);
const DASH = new Set(['ShiftLeft', 'ShiftRight', 'KeyX']);
const HIDE = new Set(['ArrowDown', 'KeyS']);
const CONFIRM = new Set(['Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);

export function createInput(target) {
  let actions = 0;
  let hideHeld = false;

  function press(event, flag) {
    if (!event.repeat) actions |= flag;
    event.preventDefault();
  }

  window.addEventListener('keydown', (event) => {
    if (JUMP.has(event.code)) press(event, ACTION_JUMP);
    else if (DASH.has(event.code)) press(event, ACTION_DASH);
    else if (HIDE.has(event.code)) {
      hideHeld = true;
      press(event, ACTION_HIDE);
    } else if (CONFIRM.has(event.code)) press(event, ACTION_CONFIRM);
    else if (PAUSE.has(event.code)) press(event, ACTION_PAUSE);
    else if (MUTE.has(event.code)) press(event, ACTION_MUTE);
  });
  window.addEventListener('keyup', (event) => {
    if (HIDE.has(event.code)) hideHeld = false;
  });
  // A key released while the tab is hidden never sends keyup: let go on blur.
  window.addEventListener('blur', () => {
    hideHeld = false;
  });
  // A click or tap jumps (and starts / restarts on the menu screens).
  target.addEventListener('pointerdown', () => {
    actions |= ACTION_JUMP | ACTION_CONFIRM;
  });

  return {
    /** True while the hide key is held down. */
    hideHeld() {
      return hideHeld;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
