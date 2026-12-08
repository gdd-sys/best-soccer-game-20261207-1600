// main.js — boot and the game loop. A fixed 1/60 s step runs the match; the
// page never asks the network for anything, and the match never reads the wall
// clock or Math.random: the same inputs always play the same way.

import { VIEW, PITCH, TEAMS, MATCH_SECONDS } from './config.js';
import { clamp } from './random.js';
import { createInput } from './input.js';
import {
  PHASES,
  createMatch,
  resetKickoff,
  controlledPlayer,
  stepMatch,
  ballCarrier,
  kickBall,
  shootAtGoal,
  passTo,
} from './world.js';
import { runAi } from './ai.js';
import { render } from './render.js';
import { applyShot } from './shots.js';
import {
  ensureAudio,
  playKick,
  playPass,
  playWhistle,
  playCheer,
} from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const match = createMatch();
const input = createInput(canvas);
const frozenShot = applyShot(match, window.location.search);

// What the play-test harness reads: score, clock, phase and ball, live.
window.__game = {
  match,
  state() {
    return {
      phase: match.phase,
      scoreHome: match.score.home,
      scoreAway: match.score.away,
      clock: Math.round(match.clock * 10) / 10,
      ballX: Math.round(match.ball.x),
      ballY: Math.round(match.ball.y),
      ballZ: Math.round(match.ball.z),
      carrier: ballCarrier(match)?.team ?? null,
      winner: match.winner,
    };
  },
};

let tick = 0;
let chargeStartTick = -1;

function startMatch() {
  match.phase = PHASES.KICKOFF;
  match.phaseTime = 0;
  resetKickoff(match, 'home');
  match.clock = MATCH_SECONDS;
  match.score.home = 0;
  match.score.away = 0;
  match.winner = null;
  match.crowd = 0;
  playWhistle('start');
}

function restartMatch() {
  startMatch();
  match.phase = PHASES.PLAY;
  match.phaseTime = 0;
}

/** The human's orders for this step, from keys and mouse. */
function driveControlled(controlled) {
  const keys = input.keys;
  let dx = 0;
  let dy = 0;
  if (keys.has('up')) dy -= 1;
  if (keys.has('down')) dy += 1;
  if (keys.has('left')) dx -= 1;
  if (keys.has('right')) dx += 1;
  const moving = dx !== 0 || dy !== 0;
  const sprinting = keys.has('sprint') && moving;
  if (moving) {
    const len = Math.sqrt(dx * dx + dy * dy);
    const reach = 420;
    controlled.targetX = clamp(controlled.x + (dx / len) * reach, PITCH.left + 16, PITCH.right - 16);
    controlled.targetY = clamp(controlled.y + (dy / len) * reach, PITCH.top + 16, PITCH.bottom - 16);
  } else {
    controlled.targetX = controlled.x;
    controlled.targetY = controlled.y;
  }
  controlled.sprinting = sprinting;

  if (input.shootHeld && controlled.hasBall && chargeStartTick < 0) {
    chargeStartTick = tick;
  }
  if (chargeStartTick >= 0) {
    match.charge = clamp((tick - chargeStartTick) / 36, 0, 1);
  }
  if (input.takeShootReleased() && controlled.hasBall) {
    const power = Math.max(0.25, match.charge);
    const aimBlend = clamp((input.mouse.y - PITCH.centerY) / 220, -1, 1);
    shootAtGoal(match, controlled, aimBlend * 58, power);
    playKick(power);
    match.charge = 0;
    chargeStartTick = -1;
  } else if (!controlled.hasBall) {
    match.charge = 0;
    chargeStartTick = -1;
  }

  if (input.takeClick() && controlled.hasBall) {
    const mates = match.players.home.filter((m) => m !== controlled && m.role !== 'GK');
    let bestMate = null;
    let bestDist = Infinity;
    for (const mate of mates) {
      const d = Math.hypot(mate.x - input.mouse.clickX, mate.y - input.mouse.clickY);
      if (d < bestDist) {
        bestDist = d;
        bestMate = mate;
      }
    }
    if (bestMate && bestDist < 320) {
      passTo(match, controlled, bestMate);
    } else {
      // A through ball towards the click when no teammate is near it.
      kickBall(match, controlled.x, controlled.y, input.mouse.clickX, input.mouse.clickY, 560, 0);
    }
    playPass();
  }
}

function frame() {
  // Re-schedule first: a throw in one frame must never kill the loop.
  if (!frozenShot) requestAnimationFrame(frame);
  tick++;
  if (!frozenShot) {
    if (match.phase === PHASES.TITLE && input.takeStartPressed()) {
      ensureAudio();
      startMatch();
      match.phase = PHASES.PLAY;
    } else if (match.phase === PHASES.FULLTIME && input.takeRestartPressed()) {
      ensureAudio();
      restartMatch();
    } else if (match.phase === PHASES.KICKOFF && input.takeStartPressed()) {
      match.phase = PHASES.PLAY;
      match.phaseTime = 0;
    }

    if (match.phase === PHASES.KICKOFF) {
      match.phaseTime += 1 / 60;
      if (match.phaseTime >= 0.9) {
        match.phase = PHASES.PLAY;
        match.phaseTime = 0;
      }
    }

    const controlled =
      match.phase === PHASES.PLAY || match.phase === PHASES.KICKOFF
        ? controlledPlayer(match)
        : null;
    match.controlled = controlled;
    if (controlled && match.phase === PHASES.PLAY) driveControlled(controlled);
    if (match.phase === PHASES.PLAY || match.phase === PHASES.KICKOFF) {
      runAi(match, controlled);
    }
    const before = match.phase;
    stepMatch(match);
    if (before === PHASES.PLAY && match.phase === PHASES.GOAL) playCheer();
    if (before !== PHASES.FULLTIME && match.phase === PHASES.FULLTIME) playWhistle('fulltime');
  } else {
    match.controlled =
      match.phase === PHASES.PLAY ? controlledPlayer(match) : null;
  }
  render(ctx, match, tick);
}

// A frozen shot renders once; a live game runs the loop.
if (frozenShot) {
  render(ctx, match, 0);
} else {
  requestAnimationFrame(frame);
}
