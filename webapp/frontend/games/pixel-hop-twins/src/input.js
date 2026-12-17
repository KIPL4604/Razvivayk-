/**
 * @module input
 * Keyboard input handler.  Tracks which keys are currently held and provides
 * one-frame "just pressed" detection used by the player and game modules.
 */

/** @type {Set<string>} Keys currently held down */
const held = new Set();

/** @type {Set<string>} Keys pressed this frame (cleared each update call) */
const justPressedSet = new Set();

/** @type {Set<string>} Keys released this frame */
const justReleasedSet = new Set();

export function pressKey(code) {
  if (!held.has(code)) {
    justPressedSet.add(code);
  }
  held.add(code);
}

export function releaseKey(code) {
  held.delete(code);
  justReleasedSet.add(code);
}

window.addEventListener('keydown', (e) => {
  if ((e.code === 'Space' || e.code === 'Enter') && e.target instanceof HTMLButtonElement) return;
  pressKey(e.code);
  // Prevent default browser scroll for arrow / space keys during gameplay
  if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code)) {
    e.preventDefault();
  }
});

window.addEventListener('keyup', (e) => {
  releaseKey(e.code);
});
window.addEventListener('blur', () => { held.clear(); clearFrame(); });

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/** Returns true while the key is held. */
export function isHeld(code) { return held.has(code); }

/** Returns true only on the first frame the key was pressed. */
export function justPressed(code) { return justPressedSet.has(code); }

/** Returns true only on the first frame the key was released. */
export function justReleased(code) { return justReleasedSet.has(code); }

/**
 * Must be called once per game-loop frame (after processing input) to reset
 * the just-pressed / just-released sets.
 */
export function clearFrame() {
  justPressedSet.clear();
  justReleasedSet.clear();
}

// Convenience: directional / action helpers
export function isLeft()  { return held.has('ArrowLeft')  || held.has('KeyA') || held.has('TouchLeft'); }
export function isRight() { return held.has('ArrowRight') || held.has('KeyD') || held.has('TouchRight'); }
export function isJump()  {
  return held.has('Space') || held.has('ArrowUp') || held.has('KeyW') || held.has('TouchJump');
}
export function jumpJustPressed() {
  return justPressedSet.has('Space') ||
         justPressedSet.has('ArrowUp') ||
         justPressedSet.has('KeyW') || justPressedSet.has('TouchJump');
}
export function jumpJustReleased() {
  return justReleasedSet.has('Space') ||
         justReleasedSet.has('ArrowUp') ||
         justReleasedSet.has('KeyW') || justReleasedSet.has('TouchJump');
}
export function isPause()   { return justPressedSet.has('KeyP'); }
export function isMute()    { return justPressedSet.has('KeyM'); }
export function isRestart() { return justPressedSet.has('Enter'); }
