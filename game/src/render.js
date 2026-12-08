// render.js — everything the eye sees, drawn on one canvas: the stands and the
// crowd, the striped pitch with its markings, both goals with nets, the teams,
// the ball with its shadow, the scoreboard and clock, and the title, goal and
// full-time overlays. All art is drawn in code; no image files are loaded.

import { VIEW, PITCH, GOAL, TEAMS } from './config.js';
import { clamp } from './random.js';

const CROWD_COLORS = ['#ffd23e', '#ff8fb0', '#7cc7ff', '#ffffff', '#ffb14d', '#9dff8a'];

/** The crowd: dots in the stands, bouncing when a goal has the crowd on its feet. */
function drawCrowd(ctx, match, tick) {
  const spots = [];
  for (let x = 16; x < VIEW.width - 8; x += 22) {
    spots.push([x, 96, 0]);
    spots.push([x, 122, 1]);
    spots.push([x, 716, 0]);
    spots.push([x, 742, 1]);
    spots.push([x, 768, 0]);
  }
  for (let y = 170; y < 690; y += 22) {
    spots.push([34, y, 0]);
    spots.push([58, y, 1]);
    spots.push([1222, y, 0]);
    spots.push([1246, y, 1]);
  }
  const excitement = match.crowd;
  for (let i = 0; i < spots.length; i++) {
    const [x, y, row] = spots[i];
    const jump = excitement * Math.abs(Math.sin((tick + i * 1.7) * 0.35)) * 9;
    ctx.fillStyle = CROWD_COLORS[(i + row) % CROWD_COLORS.length];
    ctx.beginPath();
    ctx.arc(x, y - jump, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** The pitch: mowing stripes, boundary, halfway line, boxes, arcs and spots. */
function drawPitch(ctx) {
  const stripes = 11;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e4f' : '#2a8f47';
    const x = PITCH.left + (i * PITCH.width) / stripes;
    ctx.fillRect(x, PITCH.top, PITCH.width / stripes + 1, PITCH.height);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.left, PITCH.top, PITCH.width, PITCH.height);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(PITCH.centerX, PITCH.top);
  ctx.lineTo(PITCH.centerX, PITCH.bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.centerX, PITCH.centerY, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(PITCH.centerX, PITCH.centerY, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, six-yard boxes, penalty arcs and spots, both ends.
  for (const side of [1, -1]) {
    const edge = side === 1 ? PITCH.left : PITCH.right;
    const dir = side === 1 ? 1 : -1;
    ctx.strokeRect(
      side === 1 ? edge : edge - 150,
      PITCH.centerY - 150,
      150,
      300,
    );
    ctx.strokeRect(side === 1 ? edge : edge - 62, PITCH.centerY - 88, 62, 176);
    ctx.beginPath();
    ctx.arc(edge + dir * 108, PITCH.centerY, 62, side === 1 ? -0.93 : Math.PI - 0.93, side === 1 ? 0.93 : Math.PI + 0.93);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(edge + dir * 108, PITCH.centerY, 4, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs: a quarter circle tucked into each corner, mirrored per end.
    const corners =
      side === 1
        ? [
            [edge, PITCH.top, 0, Math.PI / 2],
            [edge, PITCH.bottom, -Math.PI / 2, 0],
          ]
        : [
            [edge, PITCH.top, Math.PI / 2, Math.PI],
            [edge, PITCH.bottom, Math.PI, (3 * Math.PI) / 2],
          ];
    for (const [cx, cy, a0, a1] of corners) {
      ctx.beginPath();
      ctx.arc(cx, cy, 14, a0, a1);
      ctx.stroke();
    }
  }
}

/** A goal: posts and a net drawn outside the end line. */
function drawGoal(ctx, side) {
  const edge = side === 1 ? PITCH.left : PITCH.right;
  const dir = side === 1 ? -1 : 1;
  const x0 = edge;
  const x1 = edge + dir * GOAL.depth;
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(Math.min(x0, x1), PITCH.centerY - GOAL.halfHeight, GOAL.depth, GOAL.halfHeight * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 6; i++) {
    const y = PITCH.centerY - GOAL.halfHeight + (i * GOAL.halfHeight * 2) / 6;
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.lineTo(x1, y);
    ctx.stroke();
  }
  for (let i = 0; i <= 3; i++) {
    const x = x0 + (dir * GOAL.depth * i) / 3;
    ctx.beginPath();
    ctx.moveTo(x, PITCH.centerY - GOAL.halfHeight);
    ctx.lineTo(x, PITCH.centerY + GOAL.halfHeight);
    ctx.stroke();
  }
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(edge, PITCH.centerY - GOAL.halfHeight);
  ctx.lineTo(edge, PITCH.centerY + GOAL.halfHeight);
  ctx.stroke();
}

/** One player: a shirt circle, number, facing tick and, for the human, a ring. */
function drawPlayer(ctx, player, controlled) {
  const team = TEAMS[player.team];
  const color = player.role === 'GK' ? team.keeperColor : team.color;
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(player.x, player.y + 11, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  if (controlled) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(player.x, player.y, 20, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = color;
  ctx.strokeStyle = team.dark;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(player.x, player.y, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), player.x, player.y + 0.5);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(player.x, player.y);
  ctx.lineTo(player.x + player.facing * 20, player.y);
  ctx.stroke();
  if (controlled) {
    // Stamina bar under the controlled player.
    const w = 40;
    const pct = clamp(player.stamina / 100, 0, 1);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(player.x - w / 2, player.y + 24, w, 5);
    ctx.fillStyle = pct > 0.25 ? '#7CFC66' : '#ff5340';
    ctx.fillRect(player.x - w / 2, player.y + 24, w * pct, 5);
  }
}

/** The ball, with a shadow that stays on the grass while a shot rises. */
function drawBall(ctx, ball) {
  const height = ball.z;
  const shadowScale = clamp(1 - height / 160, 0.55, 1);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 7, 10 * shadowScale, 4 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  const y = ball.y - height;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(ball.x, y, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#222222';
  ctx.beginPath();
  ctx.arc(ball.x, y, 2.5, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.6;
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(a) * 6, y + Math.sin(a) * 6, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** MM:SS from seconds left. */
export function formatClock(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/** The scoreboard: names, score and clock on one dark panel. */
function drawScoreboard(ctx, match) {
  const cx = VIEW.width / 2;
  ctx.fillStyle = 'rgba(8,20,14,0.92)';
  roundRect(ctx, cx - 250, 8, 500, 64, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  roundRect(ctx, cx - 250, 8, 500, 64, 10);
  ctx.stroke();
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 17px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillStyle = TEAMS.home.color;
  ctx.fillText('EMBER FOXES', cx - 92, 30);
  ctx.textAlign = 'left';
  ctx.fillStyle = TEAMS.away.color;
  ctx.fillText('TIDE SHARKS', cx + 92, 30);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${match.score.home} - ${match.score.away}`, cx, 31);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 15px monospace';
  ctx.fillText(formatClock(match.clock), cx, 58);
}

/** A filled rounded rectangle. */
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** The controls hint along the bottom edge. */
function drawHints(ctx, match) {
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '14px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const charge = match.charge > 0 ? `  SHOT POWER ${Math.round(match.charge * 100)}%` : '';
  ctx.fillText(
    `WASD / arrows move   SHIFT sprint   SPACE shoot (hold to charge)   CLICK pass   R restart${charge}`,
    VIEW.width / 2,
    786,
  );
}

/** A centred banner panel with up to two lines of text. */
function banner(ctx, line1, line2) {
  const cx = VIEW.width / 2;
  const cy = 400;
  ctx.fillStyle = 'rgba(8,20,14,0.88)';
  roundRect(ctx, cx - 330, cy - 78, 660, 156, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,210,62,0.8)';
  ctx.lineWidth = 2;
  roundRect(ctx, cx - 330, cy - 78, 660, 156, 14);
  ctx.stroke();
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 44px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(line1, cx, cy - 26);
  if (line2) {
    ctx.fillStyle = '#ffffff';
    ctx.font = '20px sans-serif';
    ctx.fillText(line2, cx, cy + 30);
  }
}

/** Draw one frame of the match. */
export function render(ctx, match, tick) {
  ctx.fillStyle = '#0d3b26';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawCrowd(ctx, match, tick);
  drawPitch(ctx);
  drawGoal(ctx, 1);
  drawGoal(ctx, -1);
  const controlled = match.phase === 'play' || match.phase === 'kickoff' ? match.controlled : null;
  for (const team of [match.players.away, match.players.home]) {
    for (const p of team) drawPlayer(ctx, p, p === controlled);
  }
  drawBall(ctx, match.ball);
  drawScoreboard(ctx, match);
  drawHints(ctx, match);

  if (match.phase === 'title') {
    banner(
      ctx,
      'EMBER FOXES vs TIDE SHARKS',
      'Five-a-side under the lights — press SPACE to kick off',
    );
  } else if (match.phase === 'kickoff') {
    const text = 'KICK OFF — move with WASD, SPACE to shoot, CLICK to pass';
    ctx.font = 'bold 22px sans-serif';
    const w = ctx.measureText(text).width;
    ctx.fillStyle = 'rgba(8,20,14,0.85)';
    roundRect(ctx, VIEW.width / 2 - w / 2 - 16, 100, w + 32, 36, 10);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, VIEW.width / 2, 118);
  } else if (match.phase === 'goal') {
    banner(ctx, match.goalBanner, `${match.score.home} - ${match.score.away}   •   ${formatClock(match.clock)} left`);
  } else if (match.phase === 'fulltime') {
    const result =
      match.winner === 'draw'
        ? 'A draw under the lights'
        : `${TEAMS[match.winner].name} win it!`;
    banner(
      ctx,
      'FULL TIME',
      `${result} — ${match.score.home} - ${match.score.away}. Press R to play again.`,
    );
  }
}
