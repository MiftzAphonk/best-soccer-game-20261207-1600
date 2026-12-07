// The match simulation: players, the ball, simple team AI, goals and
// kickoffs. No rendering here — render.js draws whatever this exposes.

import { AWAY_TEAM, BALL, HOME_TEAM, MATCH, PITCH, PLAYER } from './config.js';
import { jitter, makeRandom } from './random.js';

function makeSquad(teamDef) {
  return teamDef.players.map((def) => ({
    name: def.name,
    role: def.role,
    homeX: def.x,
    homeY: def.y,
    x: def.x,
    y: def.y,
    vx: 0,
    vy: 0,
    team: teamDef,
    kickCooldown: 0,
    hasBall: false,
  }));
}

function clampToPitch(entity, radius) {
  entity.x = Math.max(PITCH.left + radius, Math.min(PITCH.right - radius, entity.x));
  entity.y = Math.max(PITCH.top + radius, Math.min(PITCH.bottom - radius, entity.y));
}

export function createWorld(seed = 1) {
  const random = makeRandom(seed);
  const world = {
    home: makeSquad(HOME_TEAM),
    away: makeSquad(AWAY_TEAM),
    ball: { x: PITCH.centerX, y: PITCH.centerY, vx: 0, vy: 0, owner: null, lastTouch: null },
    score: { home: 0, away: 0 },
    clock: MATCH.lengthSeconds, // seconds remaining
    phase: 'title', // title | playing | goal | fulltime
    phaseTimer: 0,
    goalScorer: null,
    goalTeam: null,
    controlled: null, // the home player the human drives
    kickoffTeam: 'home',
  };

  function allPlayers() {
    return [...world.home, ...world.away];
  }

  function nearestPlayerToBall(team) {
    let best = null;
    let bestDist = Infinity;
    for (const p of team) {
      const d = Math.hypot(p.x - world.ball.x, p.y - world.ball.y);
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
    return best;
  }

  function resetKickoff(scoringTeam) {
    for (const p of allPlayers()) {
      p.x = p.homeX + jitter(random, 8);
      p.y = p.homeY + jitter(random, 8);
      p.vx = 0;
      p.vy = 0;
      p.hasBall = false;
      p.kickCooldown = 0;
    }
    world.ball.x = PITCH.centerX;
    world.ball.y = PITCH.centerY;
    world.ball.vx = 0;
    world.ball.vy = 0;
    world.ball.owner = null;
    // The team that conceded kicks off.
    const kickoffSide = scoringTeam === 'home' ? world.away : world.home;
    const striker = kickoffSide.find((p) => p.role === 'forward');
    striker.x = PITCH.centerX - 20 * striker.team.attackDirection;
    striker.y = PITCH.centerY;
    striker.hasBall = true;
    world.ball.owner = striker;
    world.ball.x = striker.x;
    world.ball.y = striker.y;
    world.kickoffTeam = scoringTeam === 'home' ? 'away' : 'home';
    world.controlled = nearestPlayerToBall(world.home);
    world.phaseTimer = MATCH.kickoffPauseSeconds;
  }

  function moveToward(player, tx, ty, speed, dt) {
    const dx = tx - player.x;
    const dy = ty - player.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 4) return;
    const step = Math.min(speed * dt, dist);
    player.x += (dx / dist) * step;
    player.y += (dy / dist) * step;
  }

  function shootAtGoal(player, powerScale = 1) {
    const goalX = player.team.attackDirection > 0 ? PITCH.right : PITCH.left;
    // Shots miss the corner sometimes: wider spread from distance.
    const distToGoal = Math.abs(goalX - player.x);
    const targetY = PITCH.centerY + jitter(random, 30 + distToGoal * 0.16);
    const dx = goalX - player.x;
    const dy = targetY - player.y;
    const dist = Math.hypot(dx, dy) || 1;
    const power = BALL.kickPower * powerScale;
    world.ball.vx = (dx / dist) * power;
    world.ball.vy = (dy / dist) * power;
    world.ball.owner = null;
    player.hasBall = false;
    player.kickCooldown = PLAYER.kickCooldownSeconds;
  }

  function passToTeammate(player) {
    const mates = (player.team === HOME_TEAM ? world.home : world.away)
      .filter((m) => m !== player);
    // Prefer a mate further up the pitch than the passer.
    const forward = mates.filter((m) => (m.x - player.x) * player.team.attackDirection > 30);
    const target = forward.length > 0 ? forward[0] : mates[0];
    if (!target) return false;
    const dx = target.x - player.x;
    const dy = target.y - player.y;
    const dist = Math.hypot(dx, dy) || 1;
    const power = Math.min(430, 180 + dist * 0.55);
    world.ball.vx = (dx / dist) * power;
    world.ball.vy = (dy / dist) * power;
    world.ball.owner = null;
    player.hasBall = false;
    player.kickCooldown = PLAYER.kickCooldownSeconds;
    return true;
  }

  function kickBall(player, aimX, aimY) {
    if (player.kickCooldown > 0) return;
    const dx = aimX - player.x;
    const dy = aimY - player.y;
    const dist = Math.hypot(dx, dy) || 1;
    world.ball.vx = (dx / dist) * BALL.kickPower;
    world.ball.vy = (dy / dist) * BALL.kickPower;
    world.ball.owner = null;
    player.hasBall = false;
    player.kickCooldown = PLAYER.kickCooldownSeconds;
  }

  function steerAiPlayer(player, dt) {
    const ball = world.ball;
    const goalX = player.team.attackDirection > 0 ? PITCH.right : PITCH.left;
    const ownGoalX = player.team.attackDirection > 0 ? PITCH.left : PITCH.right;
    const team = player.team === HOME_TEAM ? world.home : world.away;
    const chaser = nearestPlayerToBall(team);

    if (player.role === 'goalkeeper') {
      // Guard the mouth: track the ball's height, stay near the line, and
      // rush a shot that is flying at the goal.
      const guardX = ownGoalX + (player.team.attackDirection > 0 ? 34 : -34);
      const targetY = Math.max(PITCH.goalTop + 10, Math.min(PITCH.goalBottom - 10, ball.y));
      const shotIncoming = !ball.owner && Math.abs(ball.x - ownGoalX) < 300
        && Math.sign(ball.vx) === -player.team.attackDirection
        && Math.hypot(ball.vx, ball.vy) > 200;
      if (ball.owner === player) {
        passToTeammate(player);
      } else if (shotIncoming) {
        moveToward(player, ball.x, ball.y, PLAYER.runSpeed * 1.3, dt);
      } else if (Math.abs(ball.x - ownGoalX) < 190) {
        moveToward(player, ball.x, ball.y, PLAYER.runSpeed * 1.15, dt);
      } else {
        moveToward(player, guardX, targetY, PLAYER.runSpeed * 0.8, dt);
      }
      return;
    }

    if (ball.owner === player) {
      // Dribble upfield at a penalty — carrying the ball is slower than
      // chasing it, so defenders can close down. Shoot once close in,
      // pass if crowded.
      const distToGoal = Math.abs(goalX - player.x);
      const nearestFoe = nearestPlayerToBall(player.team === HOME_TEAM ? world.away : world.home);
      const foeDist = Math.hypot(nearestFoe.x - player.x, nearestFoe.y - player.y);
      if (distToGoal < 170) {
        shootAtGoal(player, 1);
      } else if (foeDist < 42 && random() < 0.6) {
        passToTeammate(player);
      } else {
        moveToward(player, goalX, PITCH.centerY + jitter(random, 60), PLAYER.runSpeed * 0.72, dt);
      }
      return;
    }

    if (chaser === player) {
      moveToward(player, ball.x, ball.y, PLAYER.runSpeed * 1.02, dt);
    } else {
      // Hold a shifted home spot between the ball and our own goal.
      const anchorX = player.homeX + (ball.x - PITCH.centerX) * 0.18;
      const anchorY = player.homeY + (ball.y - PITCH.centerY) * 0.25;
      moveToward(player, anchorX, anchorY, PLAYER.runSpeed * 0.7, dt);
    }
  }

  function updateBall(dt) {
    const ball = world.ball;
    if (ball.owner) {
      ball.x = ball.owner.x + ball.owner.team.attackDirection * 16;
      ball.y = ball.owner.y;
      return;
    }
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.vx *= BALL.friction;
    ball.vy *= BALL.friction;
    if (Math.hypot(ball.vx, ball.vy) < 8) {
      ball.vx = 0;
      ball.vy = 0;
    }
    // Street rules: the ball bounces off the touchlines, never leaves play.
    if (ball.y < PITCH.top + BALL.radius) {
      ball.y = PITCH.top + BALL.radius;
      ball.vy = Math.abs(ball.vy) * 0.7;
    }
    if (ball.y > PITCH.bottom - BALL.radius) {
      ball.y = PITCH.bottom - BALL.radius;
      ball.vy = -Math.abs(ball.vy) * 0.7;
    }
    // The net catches the ball a little past the line.
    if (ball.x < PITCH.left - 18) {
      ball.x = PITCH.left - 18;
      ball.vx = 0;
    }
    if (ball.x > PITCH.right + 18) {
      ball.x = PITCH.right + 18;
      ball.vx = 0;
    }
    // Goal lines: inside the mouth the ball flies into the net; outside it,
    // the end boards bounce it back.
    if (ball.x < PITCH.left + BALL.radius) {
      if (ball.y > PITCH.goalTop && ball.y < PITCH.goalBottom) {
        // In the net — the goal check below scores it.
      } else {
        ball.x = PITCH.left + BALL.radius;
        ball.vx = Math.abs(ball.vx) * 0.7;
      }
    }
    if (ball.x > PITCH.right - BALL.radius) {
      if (ball.y > PITCH.goalTop && ball.y < PITCH.goalBottom) {
        // In the net.
      } else {
        ball.x = PITCH.right - BALL.radius;
        ball.vx = -Math.abs(ball.vx) * 0.7;
      }
    }
  }

  // A shot on target is a goal unless the keeper is close enough to the
  // ball as it crosses the line — then the keeper parries it back out.
  function tryGoal() {
    const ball = world.ball;
    if (ball.owner) return null;
    let scorer = null;
    let keeper = null;
    if (ball.x <= PITCH.left - 4 && ball.y > PITCH.goalTop && ball.y < PITCH.goalBottom) {
      scorer = 'away';
      keeper = world.home.find((p) => p.role === 'goalkeeper');
    } else if (ball.x >= PITCH.right + 4 && ball.y > PITCH.goalTop && ball.y < PITCH.goalBottom) {
      scorer = 'home';
      keeper = world.away.find((p) => p.role === 'goalkeeper');
    }
    if (!scorer) return null;
    if (keeper && Math.hypot(keeper.x - ball.x, keeper.y - ball.y) < 40) {
      ball.x = scorer === 'home' ? PITCH.right - 30 : PITCH.left + 30;
      ball.vx = -ball.vx * 0.55;
      ball.vy = jitter(random, 260);
      ball.lastTouch = keeper;
      return null;
    }
    return scorer;
  }

  function checkPossession() {
    const ball = world.ball;
    if (ball.owner) return;
    for (const p of allPlayers()) {
      if (p.kickCooldown > 0) continue;
      const d = Math.hypot(p.x - ball.x, p.y - ball.y);
      if (d < PLAYER.controlRadius && Math.hypot(ball.vx, ball.vy) < 420) {
        ball.owner = p;
        p.hasBall = true;
        ball.lastTouch = p;
        ball.vx = 0;
        ball.vy = 0;
        return;
      }
    }
  }

  function startMatch() {
    world.score = { home: 0, away: 0 };
    world.clock = MATCH.lengthSeconds;
    world.goalScorer = null;
    world.goalTeam = null;
    resetKickoff(null);
    world.phase = 'playing';
  }

  function update(dt, input, audio, autoplay) {
    for (const p of allPlayers()) {
      if (p.kickCooldown > 0) p.kickCooldown -= dt;
    }

    if (world.phase === 'goal') {
      world.phaseTimer -= dt;
      updateBall(dt);
      if (world.phaseTimer <= 0) {
        resetKickoff(world.goalTeam);
        world.phase = 'playing';
      }
      return;
    }
    if (world.phase !== 'playing') return;

    // The clock only runs while the ball is live.
    world.clock -= dt;
    if (world.clock <= 0) {
      world.clock = 0;
      world.phase = 'fulltime';
      audio.whistle(3);
      return;
    }
    if (world.phaseTimer > 0) world.phaseTimer -= dt;

    // Human control: the nearest home player to the ball, with a ring.
    if (!autoplay) {
      world.controlled = nearestPlayerToBall(world.home);
      const human = world.controlled;
      if (human && !human.hasBall) {
        // Chase the ball only when the human is not already steering.
      }
      if (human) {
        const move = input.moveVector();
        const sprint = input.isDown('sprint');
        let speed = sprint ? PLAYER.sprintSpeed : PLAYER.runSpeed;
        if (human.hasBall) speed *= 0.72; // dribbling is slower than chasing
        human.x += move.x * speed * dt;
        human.y += move.y * speed * dt;
        clampToPitch(human, PLAYER.radius);
        if (human.hasBall) {
          if (input.isDown('kick')) {
            shootAtGoal(human, 1);
            audio.kick();
          }
          const click = input.consumeClick();
          if (click) {
            kickBall(human, click.x, click.y);
            audio.kick();
          }
        }
      }
    }

    // Everyone else (and the whole away side) plays itself. In autoplay the
    // human side is AI-driven too, so the same loop covers everybody.
    for (const p of allPlayers()) {
      if (!autoplay && p === world.controlled) continue;
      steerAiPlayer(p, dt);
      clampToPitch(p, PLAYER.radius);
    }
    if (autoplay) world.controlled = nearestPlayerToBall(world.home);

    // Dribbling: a player with the ball nudges it along.
    for (const p of allPlayers()) {
      if (p.hasBall) {
        const ball = world.ball;
        ball.x = p.x + p.team.attackDirection * 16;
        ball.y = p.y;
      }
    }

    updateBall(dt);
    checkPossession();

    const scorer = tryGoal();
    if (scorer) {
      world.goalTeam = scorer;
      world.goalScorer = world.ball.lastTouch;
      if (scorer === 'home') world.score.home += 1;
      else world.score.away += 1;
      world.phase = 'goal';
      world.phaseTimer = MATCH.goalBannerSeconds;
      audio.goal();
      audio.whistle(1);
    }
  }

  // Deterministic showcase states for screenshots (?shot=start|play|goal|end).
  function applyShotState(shot) {
    resetKickoff(null);
    if (shot === 'start') {
      world.phase = 'title';
      world.clock = MATCH.lengthSeconds;
      return;
    }
    if (shot === 'play') {
      world.phase = 'playing';
      world.score = { home: 1, away: 0 };
      world.clock = 67;
      // A live attack: Sari dribbles into the box, defenders closing in.
      const sari = world.home.find((p) => p.name === 'Sari');
      const dedi = world.home.find((p) => p.name === 'Dedi');
      const andi = world.away.find((p) => p.name === 'Andi');
      const tono = world.away.find((p) => p.name === 'Tono');
      const joko = world.away.find((p) => p.name === 'Joko');
      sari.x = 780; sari.y = 300; sari.hasBall = true;
      world.ball.owner = sari; world.ball.x = 796; world.ball.y = 300;
      dedi.x = 640; dedi.y = 380;
      andi.x = 700; andi.y = 280;
      tono.x = 800; tono.y = 210;
      joko.x = 872; joko.y = 285;
      world.controlled = sari;
      return;
    }
    if (shot === 'goal') {
      world.phase = 'goal';
      world.phaseTimer = 99; // frozen mid-celebration for the screenshot
      world.score = { home: 2, away: 0 };
      world.clock = 41;
      world.goalTeam = 'home';
      world.goalScorer = world.home.find((p) => p.name === 'Sari');
      world.ball.x = PITCH.right + 12;
      world.ball.y = 300;
      world.ball.owner = null;
      const sari = world.home.find((p) => p.name === 'Sari');
      sari.x = 830; sari.y = 300;
      return;
    }
    if (shot === 'end') {
      world.phase = 'fulltime';
      world.score = { home: 2, away: 1 };
      world.clock = 0;
      return;
    }
  }

  resetKickoff(null);
  world.phase = 'title';

  return {
    world,
    allPlayers,
    startMatch,
    update,
    applyShotState,
    nearestPlayerToBall,
    shootAtGoal,
    passToTeammate,
    kickBall,
  };
}
