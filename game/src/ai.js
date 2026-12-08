// ai.js — the other nine players. Keepers guard their line and rush a close
// ball; outfielders press, hold their shape, pass under pressure and shoot when
// the goal is in range. All choices come from the match's seeded RNG.

import { PITCH, AI, TEAMS, FORMATION } from './config.js';
import { clamp, dist, range } from './random.js';
import { ballCarrier, passTo, shootAtGoal } from './world.js';

/** Where a player stands when play is settled: formation, shifted towards the ball. */
function anchorSpot(match, player) {
  const team = TEAMS[player.team];
  const i = match.players[player.team].indexOf(player);
  const spot = FORMATION[i];
  const x = team.attack === 1 ? spot.x : 1 - spot.x;
  const ballShift = (match.ball.x - PITCH.centerX) * AI.supportShift;
  return {
    x: clamp(PITCH.left + x * PITCH.width + ballShift, PITCH.left + 20, PITCH.right - 20),
    y: PITCH.top + spot.y * PITCH.height,
  };
}

/** The goal a team attacks. */
function attackGoalX(player) {
  return TEAMS[player.team].attack === 1 ? PITCH.right : PITCH.left;
}

/** The goal a team defends. */
function defendGoalX(player) {
  return TEAMS[player.team].attack === 1 ? PITCH.left : PITCH.right;
}

/** Score a teammate as a pass target: forward progress and open space win. */
function passScore(match, from, mate) {
  const team = TEAMS[from.team];
  const forward = (mate.x - from.x) * team.attack;
  let score = forward * 1.2;
  for (const opp of match.players[from.team === 'home' ? 'away' : 'home']) {
    const d = dist(opp.x, opp.y, mate.x, mate.y);
    if (d < 90) score -= (90 - d) * 2;
  }
  const goalX = attackGoalX(from);
  score -= dist(mate.x, mate.y, goalX, PITCH.centerY) * 0.15;
  return score;
}

/** The keeper's job: shuffle along the line, and rush a ball that gets close. */
function keeperBrain(match, player) {
  const goalX = defendGoalX(player);
  const ball = match.ball;
  const rush =
    dist(ball.x, ball.y, goalX, PITCH.centerY) < AI.keeperRushDistance &&
    Math.abs(ball.vx) > 60 &&
    (ball.vx > 0) === (goalX > PITCH.centerX);
  if (rush || dist(ball.x, ball.y, player.x, player.y) < 120) {
    player.targetX = ball.x;
    player.targetY = ball.y;
    player.sprinting = false;
    return;
  }
  const lineX = goalX + (goalX < PITCH.centerX ? 26 : -26);
  player.targetX = lineX;
  player.targetY = clamp(
    PITCH.centerY + (ball.y - PITCH.centerY) * 0.35,
    PITCH.centerY - 70,
    PITCH.centerY + 70,
  );
  player.sprinting = false;
}

/** An outfield brain, run once per step for every AI-controlled player. */
function outfieldBrain(match, player) {
  const carrier = ballCarrier(match);
  const myTeam = player.team;
  const hasIt = carrier && carrier.team === myTeam;
  const ball = match.ball;

  if (carrier === player) {
    // With the ball: drive at goal, shoot in range, pass when pressed.
    const goalX = attackGoalX(player);
    const goalDist = dist(player.x, player.y, goalX, PITCH.centerY);
    const pressers = match.players[myTeam === 'home' ? 'away' : 'home'].filter(
      (o) => dist(o.x, o.y, player.x, player.y) < AI.passUnderPressure,
    );
    if (goalDist < AI.shootRange && Math.abs(player.y - PITCH.centerY) < 260) {
      const aim = range(match.rng, -52, 52);
      shootAtGoal(match, player, aim, clamp(1 - goalDist / 700, 0.45, 1));
      player.targetX = player.x;
      player.targetY = player.y;
      return;
    }
    if (pressers.length > 0) {
      const mates = match.players[myTeam].filter((m) => m !== player && m.role !== 'GK');
      let bestMate = null;
      let bestScore = -Infinity;
      for (const mate of mates) {
        const score = passScore(match, player, mate) + range(match.rng, 0, 30);
        if (score > bestScore) {
          bestScore = score;
          bestMate = mate;
        }
      }
      if (bestMate) {
        passTo(match, player, bestMate);
        player.targetX = player.x;
        player.targetY = player.y;
        return;
      }
    }
    player.targetX = goalX + (goalX > PITCH.centerX ? -30 : 30);
    player.targetY = PITCH.centerY + (player.y - PITCH.centerY) * 0.4;
    player.sprinting = goalDist > 200 && player.stamina > 30;
    return;
  }

  if (hasIt) {
    // A teammate has it: spread out ahead of the ball for the pass.
    const spot = anchorSpot(match, player);
    const team = TEAMS[myTeam];
    player.targetX = clamp(spot.x + 70 * team.attack, PITCH.left + 20, PITCH.right - 20);
    player.targetY = spot.y;
    player.sprinting = false;
    return;
  }

  // Defending: the nearest outfielder presses the carrier, the rest hold a
  // goal-side shape between the ball and their own goal.
  const outfield = match.players[myTeam].filter((p) => p.role !== 'GK');
  const sorted = [...outfield].sort(
    (a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y),
  );
  const pressing = sorted[0] === player || sorted[1] === player;
  if (pressing && carrier) {
    player.targetX = carrier.x;
    player.targetY = carrier.y;
    player.sprinting = dist(player.x, player.y, carrier.x, carrier.y) > 90 && player.stamina > 25;
    return;
  }
  const goalX = defendGoalX(player);
  const spot = anchorSpot(match, player);
  player.targetX = (spot.x + goalX) / 2 + (ball.x - PITCH.centerX) * 0.12;
  player.targetY = clamp(
    (spot.y + ball.y) / 2,
    PITCH.top + 20,
    PITCH.bottom - 20,
  );
  player.sprinting = false;
}

/** Drive every player the human does not control. `controlled` may be null. */
export function runAi(match, controlled) {
  for (const team of [match.players.home, match.players.away]) {
    for (const player of team) {
      if (player === controlled) continue;
      if (player.role === 'GK') keeperBrain(match, player);
      else outfieldBrain(match, player);
    }
  }
}
