// Boot and the one loop: input is read every frame, the voyage advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the painter paints what is there.
// The game moves between five screens: title, play, paused, mission complete and game over.
//
// ?seed=N fixes the star system. ?shot=start|play|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './tuning.js';
import { makeRng } from './rng.js';
import { createVoyage, EVENT_HIT, EVENT_MINE, EVENT_OVER, EVENT_PICKUP, EVENT_FUEL, EVENT_SCAN, EVENT_WIN } from './voyage.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createControls } from './controls.js';
import { createPainter, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WON } from './painter.js';
import { createAudio } from './audio.js';
import { stageShot } from './stage.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const voyage = createVoyage(makeRng(seed));
const painter = createPainter(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best result then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, voyage);
  let painted = 0;
  function paint() {
    painter.draw(voyage.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const controls = createControls(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    audio.unlock();
    voyage.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Scan five planets and mine fifty ore before your fuel runs out.');
  }

  function endVoyage() {
    const won = voyage.state.finished === 'won';
    screen = won ? SCREEN_WON : SCREEN_OVER;
    if (voyage.state.credits > best) {
      best = voyage.state.credits;
      saveBest(best);
    }
    if (won) audio.win();
    else audio.over();
    announce(won
      ? `Mission complete. ${voyage.state.credits} credits earned.`
      : `Mission failed. ${voyage.state.credits} credits earned. Best ${best}.`);
  }

  function handleActions() {
    const actions = controls.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_WON || screen === SCREEN_OVER)) {
      startGame();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      voyage.step(STEP, { turn: 0, thrust: false, brake: false, scan: false, waypoint: null });
      return;
    }
    const waypoint = controls.takeWaypoint();
    if (waypoint) voyage.state.waypoint = waypoint;
    const helm = {
      turn: controls.turn(),
      thrust: controls.thrusting(),
      brake: controls.braking(),
      scan: controls.scanning(),
      waypoint: voyage.state.waypoint,
    };
    // Any manual key cancels the nav waypoint: the pilot is flying by hand now.
    if (helm.turn !== 0 || helm.thrust || helm.brake) {
      helm.waypoint = null;
      voyage.state.waypoint = null;
      controls.clearWaypoint();
    }
    const events = voyage.step(STEP, helm);
    if (events & EVENT_SCAN) audio.scan();
    if (events & EVENT_MINE) audio.mine();
    if (events & EVENT_PICKUP) audio.pickup();
    if (events & EVENT_FUEL) audio.fuel();
    if (events & EVENT_HIT) {
      audio.hit();
      announce(voyage.state.ship.hull === 1 ? 'Hit. 1 hull left.' : `Hit. ${voyage.state.ship.hull} hull left.`);
    }
    if (events & (EVENT_WIN | EVENT_OVER)) endVoyage();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    painter.draw(voyage.state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting the ship drift unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Starlight Survey. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
