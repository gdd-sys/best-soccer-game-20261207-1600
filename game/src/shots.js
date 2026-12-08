// shots.js — deterministic scenes for the screenshots, chosen with ?shot=.
// Each one sets exact positions, score and clock, then freezes the simulation,
// so a screenshot is the same render every time. The same states are also the
// play-test hooks: shot=goal-test puts the ball on its way into the net, and
// shot=clock-test leaves two seconds on the clock.

import { PITCH, TEAMS } from './config.js';
import { PHASES, resetKickoff } from './world.js';

function setPlayer(match, teamKey, index, fx, fy) {
  const p = match.players[teamKey][index];
  p.x = PITCH.left + fx * PITCH.width;
  p.y = PITCH.top + fy * PITCH.height;
  p.vx = 0;
  p.vy = 0;
  p.hasBall = false;
  p.targetX = p.x;
  p.targetY = p.y;
  return p;
}

function setScore(match, home, away, clockSeconds) {
  match.score.home = home;
  match.score.away = away;
  match.clock = clockSeconds;
}

/** Kick-off: both teams on their spots, 0-0, two minutes on the clock. */
function shotStart(match) {
  resetKickoff(match, 'home');
  setScore(match, 0, 0, 120);
  match.phase = PHASES.KICKOFF;
  match.phaseTime = 0;
}

/** Mid-match: Foxes 1-0 up, the forward driving at goal with the ball. */
function shotPlay(match) {
  resetKickoff(match, 'home');
  setScore(match, 1, 0, 72);
  match.phase = PHASES.PLAY;
  setPlayer(match, 'home', 0, 0.04, 0.5);
  setPlayer(match, 'home', 1, 0.28, 0.24);
  setPlayer(match, 'home', 2, 0.3, 0.72);
  setPlayer(match, 'home', 3, 0.55, 0.62);
  const forward = setPlayer(match, 'home', 4, 0.72, 0.44);
  setPlayer(match, 'away', 0, 0.96, 0.5);
  setPlayer(match, 'away', 1, 0.74, 0.3);
  setPlayer(match, 'away', 2, 0.76, 0.68);
  setPlayer(match, 'away', 3, 0.58, 0.36);
  setPlayer(match, 'away', 4, 0.5, 0.55);
  forward.hasBall = true;
  match.ball.x = forward.x + 24;
  match.ball.y = forward.y;
  match.ball.z = 0;
  match.lastTouch = 'home';
}

/** The moment after a goal: 2-1, the banner up, the crowd on its feet. */
function shotGoal(match) {
  shotPlay(match);
  setScore(match, 2, 1, 34);
  match.phase = PHASES.GOAL;
  match.phaseTime = 0.6;
  match.goalBanner = `GOAL! ${TEAMS.home.name} score!`;
  match.crowd = 1;
  match.ball.x = PITCH.right - 8;
  match.ball.y = PITCH.centerY + 10;
  match.ball.z = 0;
  const forward = match.players.home[4];
  forward.hasBall = false;
  forward.x = PITCH.right - 140;
  forward.y = PITCH.centerY - 40;
}

/** Full time: 3-2 to the Foxes, the result panel on screen. */
function shotEnd(match) {
  resetKickoff(match, 'home');
  setScore(match, 3, 2, 0);
  match.phase = PHASES.FULLTIME;
  match.phaseTime = 0;
  match.winner = 'home';
}

/** Play-test hook: the ball rolls into the right-hand goal on its own. It
 * starts wide of the keeper and too fast to be stolen, so the goal is certain. */
function shotGoalTest(match) {
  resetKickoff(match, 'away');
  setScore(match, 0, 0, 90);
  match.phase = PHASES.PLAY;
  match.ball.x = PITCH.right - 150;
  match.ball.y = PITCH.centerY + 55;
  match.ball.z = 0;
  match.ball.vx = 750;
  match.ball.vy = 0;
  match.ball.vz = 0;
  match.players.home[4].hasBall = false;
  match.players.away[4].hasBall = false;
  match.possessionCooldown = 0;
}

/** Play-test hook: two seconds left, so full time arrives almost at once. */
function shotClockTest(match) {
  resetKickoff(match, 'home');
  setScore(match, 1, 1, 2);
  match.phase = PHASES.PLAY;
}

const SHOTS = {
  start: shotStart,
  play: shotPlay,
  goal: shotGoal,
  end: shotEnd,
};

// Play-test scenes: they set the state up and then let the loop run, so the
// test can watch the goal or the clock happen for real.
const LIVE_SHOTS = {
  'goal-test': shotGoalTest,
  'clock-test': shotClockTest,
};

/**
 * Apply a ?shot= scene to the match. Returns true when a frozen scene was
 * applied (the caller then renders one frame instead of running the loop),
 * false for a live test scene or when there is no scene: a live scene sets
 * the state up and the loop runs on from there.
 */
export function applyShot(match, search) {
  const params = new URLSearchParams(search);
  const name = params.get('shot');
  if (!name) return false;
  if (SHOTS[name]) {
    SHOTS[name](match);
    return true;
  }
  if (LIVE_SHOTS[name]) {
    LIVE_SHOTS[name](match);
    return false;
  }
  return false;
}
