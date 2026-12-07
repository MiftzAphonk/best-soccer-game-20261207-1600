// Derby Kampung — Street Soccer: entry point. Owns the game loop, the
// title / playing / goal / full-time states and the deterministic ?shot=
// showcase states used for screenshots. No network requests anywhere.

import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { drawGame } from './render.js';
import { createWorld } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const debug = document.getElementById('debug');

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || 1);
const autoplay = params.get('autoplay') === '1';

const input = createInput(canvas);
const audio = createAudio();
const { world, startMatch, update, applyShotState } = createWorld(seed);

// A frozen showcase state for screenshots: ?shot=start|play|goal|end.
// Otherwise the game starts on the title screen — except in autoplay demo
// mode, which kicks off by itself so an unattended run actually plays.
let frozen = false;
if (shot) {
  applyShotState(shot);
  frozen = true;
} else if (autoplay) {
  audio.unlock();
  startMatch();
}

let lastTime = performance.now();
let paused = false;

function writeDebug() {
  if (!debug) return;
  debug.textContent = JSON.stringify({
    phase: world.phase,
    scoreHome: world.score.home,
    scoreAway: world.score.away,
    clock: Math.round(world.clock * 10) / 10,
    ballX: Math.round(world.ball.x),
    ballY: Math.round(world.ball.y),
    controlled: world.controlled ? world.controlled.name : null,
  });
}

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  if (!frozen && !paused) {
    if (world.phase === 'title') {
      if (input.consumeAnyPress() || input.consumeClick()) {
        audio.unlock();
        startMatch();
        audio.whistle(1);
      }
    } else if (world.phase === 'fulltime') {
      if (input.isDown('restart') || input.isDown('confirm') || input.consumeClick()) {
        startMatch();
      }
    } else {
      if (input.isDown('pause')) paused = true;
      update(dt, input, audio, autoplay);
    }
  }

  drawGame(ctx, world, world.controlled);
  writeDebug();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
