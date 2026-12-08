// world.js — the match itself: players, the ball, the clock and the score.
// A fixed 1/60 s step drives everything, so a match plays the same way from the
// same inputs. The ball bounces off the touchlines like boards, and only the
// goal mouths let it through, below the crossbar.

import {
  PITCH,
  GOAL,
  MATCH_SECONDS,
  STEP,
  GOAL_CELEBRATION_SECONDS,
  BALL,
  PLAYER,
  STAMINA,
  TEAMS,
  FORMATION,
  SHIRT_NUMBERS,
} from './config.js';
import { clamp, dist, makeRng } from './random.js';

export const PHASES = {
  TITLE: 'title',
  KICKOFF: 'kickoff',
  PLAY: 'play',
  GOAL: 'goal',
  FULLTIME: 'fulltime',
};

function makePlayer(team, index, formationSpot) {
  return {
    team: team.key,
    role: formationSpot.role,
    number: SHIRT_NUMBERS[index],
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    facing: team.attack,
    stamina: STAMINA.max,
    hasBall: false,
    targetX: 0,
    targetY: 0,
    sprinting: false,
  };
}

/** Place a team on its formation spots, mirrored for the away side. */
function placeTeam(players, team) {
  for (let i = 0; i < players.length; i++) {
    const spot = FORMATION[i];
    const p = players[i];
    const fx = team.attack === 1 ? spot.x : 1 - spot.x;
    p.x = PITCH.left + fx * PITCH.width;
    p.y = PITCH.top + spot.y * PITCH.height;
    p.vx = 0;
    p.vy = 0;
    p.facing = team.attack;
    p.stamina = STAMINA.max;
    p.hasBall = false;
    p.targetX = p.x;
    p.targetY = p.y;
    p.sprinting = false;
  }
}

/** A fresh match: 0-0, two minutes on the clock, Foxes to kick off. */
export function createMatch() {
  const home = TEAMS.home;
  const away = TEAMS.away;
  const match = {
    phase: PHASES.TITLE,
    phaseTime: 0,
    clock: MATCH_SECONDS,
    score: { home: 0, away: 0 },
    players: {
      home: FORMATION.map((spot, i) => makePlayer(home, i, spot)),
      away: FORMATION.map((spot, i) => makePlayer(away, i, spot)),
    },
    ball: { x: PITCH.centerX, y: PITCH.centerY, z: 0, vx: 0, vy: 0, vz: 0 },
    lastTouch: 'home',
    possessionCooldown: 0,
    rng: makeRng(20261207),
    goalBanner: '',
    crowd: 0,
    controlledIndex: 4,
    charge: 0,
    winner: null,
  };
  resetKickoff(match, 'home');
  return match;
}

/** Line both teams up and put the ball on the centre spot for a kick-off. */
export function resetKickoff(match, kickingTeam) {
  placeTeam(match.players.home, TEAMS.home);
  placeTeam(match.players.away, TEAMS.away);
  const kickers = match.players[kickingTeam];
  const forward = kickers[4];
  forward.x = PITCH.centerX - TEAMS[kickingTeam].attack * 26;
  forward.y = PITCH.centerY;
  forward.hasBall = true;
  // The other forward waits outside the centre circle, in its own half.
  const otherTeam = kickingTeam === 'home' ? 'away' : 'home';
  const otherForward = match.players[otherTeam][4];
  otherForward.x = PITCH.centerX - TEAMS[otherTeam].attack * 100;
  otherForward.y = PITCH.centerY + 40;
  match.ball.x = PITCH.centerX;
  match.ball.y = PITCH.centerY;
  match.ball.z = 0;
  match.ball.vx = 0;
  match.ball.vy = 0;
  match.ball.vz = 0;
  match.lastTouch = kickingTeam;
  match.possessionCooldown = 0.5;
  match.charge = 0;
  match.controlledIndex = 4;
}

/** The player the human controls: the outfield Fox nearest the ball. */
export function controlledPlayer(match) {
  const outfield = match.players.home.slice(1);
  let best = outfield[match.controlledIndex - 1] || outfield[3];
  let bestDist = Infinity;
  for (const p of outfield) {
    const d = dist(p.x, p.y, match.ball.x, match.ball.y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

/** Move a player towards its target at up to `speed`, with simple acceleration. */
export function steerPlayer(player, dt, speed) {
  const dx = player.targetX - player.x;
  const dy = player.targetY - player.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  let wantX = 0;
  let wantY = 0;
  if (d > 4) {
    wantX = (dx / d) * speed;
    wantY = (dy / d) * speed;
  }
  player.vx += clamp(wantX - player.vx, -PLAYER.accel * dt, PLAYER.accel * dt);
  player.vy += clamp(wantY - player.vy, -PLAYER.accel * dt, PLAYER.accel * dt);
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.x = clamp(player.x, PITCH.left + PLAYER.radius, PITCH.right - PLAYER.radius);
  player.y = clamp(player.y, PITCH.top + PLAYER.radius, PITCH.bottom - PLAYER.radius);
  if (Math.abs(player.vx) > 12 || Math.abs(player.vy) > 12) {
    player.facing = player.vx >= 0 ? 1 : -1;
  }
}

/** Spend or regain stamina, and return the speed factor it allows. */
export function staminaFactor(player, sprinting, dt) {
  if (sprinting && player.stamina > 0) {
    player.stamina = Math.max(0, player.stamina - STAMINA.sprintDrain * dt);
  } else {
    const moving = Math.abs(player.vx) + Math.abs(player.vy) > 40;
    player.stamina = Math.min(
      STAMINA.max,
      player.stamina + (moving ? STAMINA.jogRegen : STAMINA.idleRegen) * dt,
    );
  }
  return player.stamina < STAMINA.tiredBelow ? STAMINA.tiredSpeed : 1;
}

/** Push overlapping players apart so the pack never collapses into one dot,
 * keeping everyone inside the pitch afterwards. */
function separatePlayers(all) {
  for (let i = 0; i < all.length; i++) {
    for (let j = i + 1; j < all.length; j++) {
      const a = all[i];
      const b = all[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.sqrt(dx * dx + dy * dy);
      const min = PLAYER.radius * 2 - 2;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
  for (const p of all) {
    p.x = clamp(p.x, PITCH.left + PLAYER.radius, PITCH.right - PLAYER.radius);
    p.y = clamp(p.y, PITCH.top + PLAYER.radius, PITCH.bottom - PLAYER.radius);
  }
}

/** Who has the ball, if anyone. */
export function ballCarrier(match) {
  for (const team of [match.players.home, match.players.away]) {
    for (const p of team) if (p.hasBall) return p;
  }
  return null;
}

/** Kick the ball from (x, y) towards (tx, ty) with speed and lift. */
export function kickBall(match, fromX, fromY, toX, toY, speed, lift) {
  const carrier = ballCarrier(match);
  if (carrier) carrier.hasBall = false;
  const dx = toX - fromX;
  const dy = toY - fromY;
  const d = Math.sqrt(dx * dx + dy * dy) || 1;
  match.ball.vx = (dx / d) * speed;
  match.ball.vy = (dy / d) * speed;
  match.ball.vz = lift;
  match.ball.z = Math.max(match.ball.z, 0.1);
  match.possessionCooldown = 0.35;
}

/** Shoot at the goal a team attacks, aimed with a vertical offset in the mouth. */
export function shootAtGoal(match, player, aimOffset, power) {
  const team = TEAMS[player.team];
  const goalX = team.attack === 1 ? PITCH.right : PITCH.left;
  const speed = 420 + power * 520;
  const lift = power * 30;
  kickBall(match, player.x, player.y, goalX, PITCH.centerY + aimOffset, speed, lift);
}

/** Pass to a teammate: the ball travels low and true to their feet. */
export function passTo(match, player, mate) {
  kickBall(match, player.x, player.y, mate.x, mate.y, 520, 0);
}

/** Step the ball: roll, bounce off the boards, and spot a goal. */
function stepBall(match, dt) {
  const ball = match.ball;
  const carrier = ballCarrier(match);
  if (carrier) {
    ball.x = carrier.x + carrier.facing * BALL.dribbleOffset;
    ball.y = carrier.y;
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    return;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  if (ball.z > 0) ball.vz -= 300 * dt;
  if (ball.z <= 0) {
    ball.z = 0;
    ball.vz = 0;
  }
  const damp = Math.exp(-BALL.friction * dt);
  ball.vx *= damp;
  ball.vy *= damp;
  const speed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
  if (speed > BALL.maxSpeed) {
    ball.vx = (ball.vx / speed) * BALL.maxSpeed;
    ball.vy = (ball.vy / speed) * BALL.maxSpeed;
  }
  // Top and bottom boards: the ball stays in play.
  if (ball.y < PITCH.top + BALL.radius) {
    ball.y = PITCH.top + BALL.radius;
    ball.vy = Math.abs(ball.vy) * 0.55;
  }
  if (ball.y > PITCH.bottom - BALL.radius) {
    ball.y = PITCH.bottom - BALL.radius;
    ball.vy = -Math.abs(ball.vy) * 0.55;
  }
  // End lines: through the mouth, below the bar, it is a goal; else it bounces.
  const inMouth = Math.abs(ball.y - PITCH.centerY) < GOAL.halfHeight;
  if (ball.x < PITCH.left + BALL.radius) {
    if (inMouth && ball.z < GOAL.crossbar) {
      registerGoal(match, 'away');
      return;
    }
    ball.x = PITCH.left + BALL.radius;
    ball.vx = Math.abs(ball.vx) * 0.55;
  }
  if (ball.x > PITCH.right - BALL.radius) {
    if (inMouth && ball.z < GOAL.crossbar) {
      registerGoal(match, 'home');
      return;
    }
    ball.x = PITCH.right - BALL.radius;
    ball.vx = -Math.abs(ball.vx) * 0.55;
  }
}

/** A goal: the score, the banner, and the crowd on its feet. */
function registerGoal(match, scoringTeam) {
  match.score[scoringTeam] += 1;
  match.phase = PHASES.GOAL;
  match.phaseTime = 0;
  const team = TEAMS[scoringTeam];
  match.goalBanner = `GOAL! ${team.name} score!`;
  match.crowd = 1;
  match.lastTouch = scoringTeam === 'home' ? 'away' : 'home';
}

/** Let a nearby player take a loose ball. */
function stepPossession(match, dt) {
  if (match.possessionCooldown > 0) {
    match.possessionCooldown -= dt;
    return;
  }
  if (ballCarrier(match)) return;
  const ball = match.ball;
  const speed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
  if (speed > BALL.stealMaxSpeed || ball.z > 20) return;
  const all = [...match.players.home, ...match.players.away];
  let best = null;
  let bestDist = BALL.stealDistance;
  for (const p of all) {
    const d = dist(p.x, p.y, ball.x, ball.y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  if (best) {
    best.hasBall = true;
    match.lastTouch = best.team;
    match.ball.vx = 0;
    match.ball.vy = 0;
    match.ball.vz = 0;
  }
}

/** One fixed step of the match while the ball is in play. */
export function stepMatch(match) {
  const dt = STEP;
  if (match.phase === PHASES.GOAL) {
    match.phaseTime += dt;
    match.crowd = Math.max(0, match.crowd - dt * 0.25);
    if (match.phaseTime >= GOAL_CELEBRATION_SECONDS) {
      resetKickoff(match, match.lastTouch);
      match.phase = PHASES.KICKOFF;
      match.phaseTime = 0;
    }
    return;
  }
  if (match.phase !== PHASES.PLAY) return;
  match.clock -= dt;
  if (match.clock <= 0) {
    match.clock = 0;
    match.phase = PHASES.FULLTIME;
    match.phaseTime = 0;
    match.winner =
      match.score.home > match.score.away
        ? 'home'
        : match.score.away > match.score.home
          ? 'away'
          : 'draw';
    return;
  }
  const all = [...match.players.home, ...match.players.away];
  for (const p of all) {
    const sprinting = p.sprinting && p.stamina > 0;
    const factor = staminaFactor(p, sprinting, dt);
    const speed =
      (p.role === 'GK' ? PLAYER.keeperSpeed : sprinting ? PLAYER.sprintSpeed : PLAYER.baseSpeed) *
      factor *
      (p.hasBall ? PLAYER.dribbleFactor : 1);
    steerPlayer(p, dt, speed);
  }
  separatePlayers(all);
  stepBall(match, dt);
  stepPossession(match, dt);
  match.crowd = Math.max(0, match.crowd - dt * 0.05);
}
