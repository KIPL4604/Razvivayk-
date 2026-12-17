/**
 * @module main
 * Entry point.  Bootstraps the canvas, starts the fixed-timestep game loop,
 * and delegates all logic to the Game class.
 *
 * Game loop pattern:
 *   - Fixed physics timestep: 1/60 s (FIXED_DT)
 *   - Accumulator absorbs leftover time between rAF frames
 *   - Rendering happens once per rAF frame (after physics updates)
 */

import { Game }      from './game.js';
import { clearFrame, pressKey, releaseKey } from './input.js';
import { FIXED_DT, CANVAS_W, CANVAS_H } from './constants.js';

// ---------------------------------------------------------------------------
// Canvas setup
// ---------------------------------------------------------------------------

const canvas = document.getElementById('gameCanvas');
const ctx    = canvas.getContext('2d');

canvas.width  = CANVAS_W;
canvas.height = CANVAS_H;

// Crisp pixel rendering
ctx.imageSmoothingEnabled = false;

// ---------------------------------------------------------------------------
// Game instance
// ---------------------------------------------------------------------------

const game = new Game(ctx);
const controls = document.querySelector('.classic-touch');
const pad = controls.querySelector('.classic-pad');
const action = controls.querySelector('.classic-action');
const clearTouch = [];

for (const button of pad.querySelectorAll('[data-touch-key]')) {
  const code = button.dataset.touchKey;
  const pointers = new Set();
  let releaseTimer;
  const release = () => {
    clearTimeout(releaseTimer);
    pointers.clear();
    button.classList.remove('is-held');
    releaseKey(code);
  };
  clearTouch.push(release);
  button.addEventListener('click', event => {
    if (event.detail !== 0 || pointers.size) return;
    pressKey(code);
    clearTimeout(releaseTimer);
    releaseTimer = setTimeout(release, 120);
  });
  button.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    event.preventDefault();
    clearTimeout(releaseTimer);
    pointers.add(event.pointerId);
    button.setPointerCapture(event.pointerId);
    button.classList.add('is-held');
    pressKey(code);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    button.addEventListener(type, event => {
      if (pointers.delete(event.pointerId) && !pointers.size) release();
    });
  }
}
window.addEventListener('blur', () => clearTouch.forEach(release => release()));
action.addEventListener('click', () => {
  pressKey('Enter');
  releaseKey('Enter');
  canvas.focus({ preventScroll: true });
});

let lastAction;
function renderControls() {
  const label = game.touchActionLabel;
  if (label === lastAction) return;
  lastAction = label;
  if (label) clearTouch.forEach(release => release());
  pad.hidden = Boolean(label);
  action.hidden = !label;
  action.textContent = label;
}

// ---------------------------------------------------------------------------
// Fixed-timestep loop
// ---------------------------------------------------------------------------

let lastTime   = null;
let accumulator = 0;

/** @param {DOMHighResTimeStamp} timestamp */
function loop(timestamp) {
  if (lastTime === null) lastTime = timestamp;
  const elapsed = (timestamp - lastTime) / 1000; // convert ms → s
  lastTime = timestamp;

  // Cap elapsed to avoid spiral of death on tab switch / long pauses
  const dt = Math.min(elapsed, 0.1);
  accumulator += dt;

  // Fixed-step physics updates
  while (accumulator >= FIXED_DT) {
    game.update(FIXED_DT);
    clearFrame();
    accumulator -= FIXED_DT;
  }

  // Render
  game.draw();
  renderControls();

  requestAnimationFrame(loop);
}

// ---------------------------------------------------------------------------
// Async init then start loop
// ---------------------------------------------------------------------------

game.init()
  .then(() => {
    controls.hidden = false;
    if (window.parent !== window) {
      window.parent.postMessage({ source: 'teramont-pixel-hop', type: 'ready' }, window.location.origin);
    }
    requestAnimationFrame(loop);
  })
  .catch(err => {
    if (window.parent !== window) {
      window.parent.postMessage({ source: 'teramont-pixel-hop', type: 'error' }, window.location.origin);
    }
    ctx.fillStyle = '#07080F';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.fillStyle = '#F03030';
    ctx.font = 'bold 16px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('Не удалось загрузить уровни.', CANVAS_W / 2, CANVAS_H / 2 - 20);
    ctx.fillStyle = '#C0D0FF';
    ctx.font = '12px monospace';
    ctx.fillText(err.message, CANVAS_W / 2, CANVAS_H / 2 + 10);
    ctx.fillText('Проверь подключение к игре и перезапусти её.', CANVAS_W / 2, CANVAS_H / 2 + 35);
    console.error(err);
  });
