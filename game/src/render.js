// Everything the player sees: the striped pitch, goals, players, ball,
// scoreboard, clock and overlays. All drawing happens on one canvas, so
// screenshots capture exactly what a player sees.

import { COLORS, PITCH } from './config.js';

function formatClock(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function drawPitch(ctx) {
  // Mowed stripes.
  const stripeWidth = (PITCH.right - PITCH.left) / 10;
  for (let i = 0; i < 10; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? COLORS.grassLight : COLORS.grassDark;
    ctx.fillRect(PITCH.left + i * stripeWidth, PITCH.top, stripeWidth + 1, PITCH.bottom - PITCH.top);
  }
  ctx.strokeStyle = COLORS.line;
  ctx.lineWidth = 2;
  ctx.strokeRect(PITCH.left, PITCH.top, PITCH.right - PITCH.left, PITCH.bottom - PITCH.top);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(PITCH.centerX, PITCH.top);
  ctx.lineTo(PITCH.centerX, PITCH.bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.centerX, PITCH.centerY, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.centerX, PITCH.centerY, 3, 0, Math.PI * 2);
  ctx.fillStyle = COLORS.line;
  ctx.fill();
  // Penalty boxes.
  ctx.strokeRect(PITCH.left, PITCH.centerY - 110, 110, 220);
  ctx.strokeRect(PITCH.right - 110, PITCH.centerY - 110, 110, 220);
  // Corner arcs.
  for (const [cx, cy, start] of [
    [PITCH.left, PITCH.top, 0],
    [PITCH.right, PITCH.top, Math.PI / 2],
    [PITCH.right, PITCH.bottom, Math.PI],
    [PITCH.left, PITCH.bottom, -Math.PI / 2],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 14, start, start + Math.PI / 2);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  // White frames with net mesh, jutting out past each end line.
  for (const side of [-1, 1]) {
    const outerX = side < 0 ? PITCH.left - PITCH.goalDepth : PITCH.right;
    const innerX = side < 0 ? PITCH.left : PITCH.right;
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.fillRect(Math.min(outerX, innerX), PITCH.goalTop, PITCH.goalDepth, PITCH.goalBottom - PITCH.goalTop);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.strokeRect(Math.min(outerX, innerX), PITCH.goalTop, PITCH.goalDepth, PITCH.goalBottom - PITCH.goalTop);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    for (let y = PITCH.goalTop + 12; y < PITCH.goalBottom; y += 12) {
      ctx.beginPath();
      ctx.moveTo(Math.min(outerX, innerX), y);
      ctx.lineTo(Math.max(outerX, innerX), y);
      ctx.stroke();
    }
    for (let x = Math.min(outerX, innerX) + 8; x < Math.max(outerX, innerX); x += 8) {
      ctx.beginPath();
      ctx.moveTo(x, PITCH.goalTop);
      ctx.lineTo(x, PITCH.goalBottom);
      ctx.stroke();
    }
  }
}

function drawPlayer(ctx, player, isControlled) {
  const team = player.team;
  // Soft shadow.
  ctx.fillStyle = COLORS.shadow;
  ctx.beginPath();
  ctx.ellipse(player.x + 2, player.y + 13, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled-player ring.
  if (isControlled) {
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(player.x, player.y, 20, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Shirt, head and number.
  ctx.fillStyle = team.color;
  ctx.beginPath();
  ctx.arc(player.x, player.y, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.dark;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#f7c9a0';
  ctx.beginPath();
  ctx.arc(player.x, player.y - 3, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(player.name[0], player.x, player.y + 8);
}

function drawBall(ctx, ball) {
  ctx.fillStyle = COLORS.shadow;
  ctx.beginPath();
  ctx.ellipse(ball.x + 2, ball.y + 8, 9, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.ball;
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#222222';
  ctx.beginPath();
  ctx.arc(ball.x - 2, ball.y - 2, 2.5, 0, Math.PI * 2);
  ctx.arc(ball.x + 3, ball.y + 3, 2, 0, Math.PI * 2);
  ctx.fill();
}

function drawScoreboard(ctx, world) {
  const bar = { x: 0, y: 0, width: 960, height: 52 };
  ctx.fillStyle = COLORS.board;
  ctx.fillRect(bar.x, bar.y, bar.width, bar.height);
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('DERBY KAMPUNG', 16, 27);
  // Score chips.
  ctx.textAlign = 'center';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillStyle = '#e5484d';
  ctx.fillText(world.home[0].team.name, 400, 26);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${world.score.home} - ${world.score.away}`, 480, 26);
  ctx.fillStyle = '#3e7bfa';
  ctx.fillText(world.away[0].team.name, 560, 26);
  // Clock chip.
  ctx.fillStyle = '#1d3a28';
  ctx.fillRect(640, 10, 110, 32);
  ctx.strokeStyle = '#ffd23f';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(640, 10, 110, 32);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 19px monospace';
  ctx.fillText(formatClock(world.clock), 695, 27);
  ctx.fillStyle = '#9db8a5';
  ctx.font = '12px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('MERAH vs BIRU  •  2:00 match', 770, 27);
}

function drawBanner(ctx, title, subtitle) {
  ctx.fillStyle = 'rgba(10,20,14,0.72)';
  ctx.fillRect(0, 210, 960, 150);
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 54px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 480, 268);
  if (subtitle) {
    ctx.fillStyle = '#ffffff';
    ctx.font = '22px sans-serif';
    ctx.fillText(subtitle, 480, 322);
  }
}

function drawTitleOverlay(ctx, world) {
  ctx.fillStyle = 'rgba(10,20,14,0.55)';
  ctx.fillRect(0, 52, 960, 548);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 56px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('DERBY KAMPUNG', 480, 190);
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('STREET SOCCER  •  MERAH vs BIRU', 480, 232);
  ctx.fillStyle = '#ffffff';
  ctx.font = '18px sans-serif';
  ctx.fillText('WASD / Arrow keys — move   •   SPACE — shoot   •   Click — shoot at spot', 480, 300);
  ctx.fillText('First to lead when the 2:00 clock runs out wins. The yellow ring is you.', 480, 330);
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('Press ENTER or click to kick off', 480, 400);
  // Player names under the title, so the line-ups are visible at a glance.
  ctx.fillStyle = '#ffffff';
  ctx.font = '15px sans-serif';
  const homeNames = world.home.map((p) => p.name).join('  •  ');
  const awayNames = world.away.map((p) => p.name).join('  •  ');
  ctx.fillText(`MERAH: ${homeNames}`, 480, 452);
  ctx.fillText(`BIRU: ${awayNames}`, 480, 478);
}

export function drawGame(ctx, world, controlled) {
  ctx.clearRect(0, 0, 960, 600);
  ctx.fillStyle = COLORS.grassDark;
  ctx.fillRect(0, 0, 960, 600);
  drawPitch(ctx);
  drawGoals(ctx);
  const players = [...world.home, ...world.away].sort((a, b) => a.y - b.y);
  for (const player of players) drawPlayer(ctx, player, player === controlled);
  drawBall(ctx, world.ball);
  drawScoreboard(ctx, world);

  if (world.phase === 'title') drawTitleOverlay(ctx, world);
  if (world.phase === 'goal') {
    const scorer = world.goalScorer ? world.goalScorer.name : '';
    const teamName = world.goalTeam === 'home' ? 'MERAH' : 'BIRU';
    drawBanner(ctx, 'GOOOL!', `${scorer} scores for ${teamName}  —  ${world.score.home} : ${world.score.away}`);
  }
  if (world.phase === 'fulltime') {
    const winner = world.score.home > world.score.away
      ? 'MERAH WIN!'
      : world.score.away > world.score.home ? 'BIRU WIN!' : 'DRAW!';
    drawBanner(ctx, 'FULL TIME', `${winner}  Final score ${world.score.home} : ${world.score.away}  —  press R to play again`);
  }
}
