export const ARENA = 6.6;
const FIGHTER_RADIUS = 0.46;
const ACTIONS = {
  hit:   { time: .34, start: .125, end: .22, range: 1.39, damage: 12, impulse: 3 },
  heavy: { time: .60, start: .27, end: .39, range: 1.78, damage: 24, impulse: 5.4 },
  evade: { time: .43 },
  hurt:  { time: .28 },
  down:  { time: Infinity },
};
export const duration = state => ACTIONS[state]?.time ?? 1;

function fighter(x, direction, rival) {
  return {
    x, y: 0, vy: 0, vx: 0, push: 0, hp: 100, direction, rival,
    state: 'idle', time: 0, pace: 0, guard: false, struck: false,
    cooldown: 0, tap: 0, retreat: 0,
  };
}

export function createRound(score = 0, wins = 0) {
  return {
    player: fighter(-2.05, 1, false), enemy: fighter(2.05, -1, true),
    score, wins, combo: 0, comboTime: 0, hold: 0, over: 0,
  };
}

function transition(f, state) {
  f.state = state;
  f.time = 0;
  f.struck = false;
}

function ai(f, other, dt, demonstration) {
  const distance = Math.abs(other.x - f.x);
  const direction = Math.sign(other.x - f.x);
  f.cooldown -= dt;
  f.retreat = Math.max(0, f.retreat - dt);
  if (f.retreat > 0) return { move: -direction, guard: true };
  if (distance > 1.52) return { move: direction, run: distance > 3.0 };
  if (f.cooldown > 0) return { guard: other.state === 'heavy' && f.tap % 3 === 1 };
  f.tap += 1;
  f.cooldown = (demonstration ? .60 : .85) + Math.random() * .42;
  if (f.tap % 5 === 0 && distance > .95) {
    f.retreat = .31;
    return { move: -direction, guard: true };
  }
  return { heavy: f.tap % 3 === 0 || distance > 1.31, hit: distance <= 1.31 };
}

function advance(f, other, intent, dt) {
  f.time += dt;
  if (ACTIONS[f.state] && f.time >= duration(f.state)) transition(f, 'idle');
  const free = !ACTIONS[f.state];
  f.guard = free && intent.guard && f.y < .1;
  if (free) {
    f.direction = Math.sign(other.x - f.x) || f.direction;
    if (intent.evade && f.y === 0) {
      transition(f, 'evade');
      f.push = (intent.move || -f.direction) * 9.2;
    } else if (intent.jump && f.y === 0) {
      f.vy = 6.15;
      transition(f, 'jump');
    } else if (intent.heavy || intent.hit) {
      transition(f, intent.heavy ? 'heavy' : 'hit');
    } else if (f.y > 0) {
      if (f.state !== 'jump') transition(f, 'jump');
    } else {
      const pose = intent.move ? (intent.run ? 'run' : 'walk') : 'idle';
      if (pose !== f.state) transition(f, pose);
    }
  }
  const stride = f.state === 'hit' ? .50 : f.state === 'heavy' ? .32 : ACTIONS[f.state] ? 0 : 1;
  const speed = (intent.move || 0) * (intent.run ? 5.25 : 3.1) * stride;
  f.vx += (speed - f.vx) * Math.min(1, dt * 16);
  f.push *= Math.exp(-5.8 * dt);
  f.x = Math.max(-ARENA, Math.min(ARENA, f.x + (f.vx + f.push) * dt));
  f.pace += Math.abs(f.vx) * dt * 3.9;
  if (f.y > 0 || f.vy > 0) {
    f.vy -= 18 * dt;
    f.y = Math.max(0, f.y + f.vy * dt);
    if (f.y === 0) f.vy = 0;
  }
}

function separate(a, b) {
  const gap = Math.abs(a.x - b.x);
  if (gap >= FIGHTER_RADIUS * 2 || Math.abs(a.y - b.y) > .82) return;
  const sign = a.x <= b.x ? 1 : -1;
  const shift = (FIGHTER_RADIUS * 2 - gap) * .5;
  a.x = Math.max(-ARENA, Math.min(ARENA, a.x - shift * sign));
  b.x = Math.max(-ARENA, Math.min(ARENA, b.x + shift * sign));
}

function impact(attack, defense) {
  const move = ACTIONS[attack.state];
  if (!move?.damage || attack.struck || attack.time < move.start || attack.time > move.end ||
      defense.state === 'down' || defense.state === 'evade') return null;
  const distance = (defense.x - attack.x) * attack.direction;
  if (distance < 0 || distance > move.range || Math.abs(defense.y - attack.y) > .87) return null;
  return { attack, defense, move, guard: defense.guard };
}

function applyImpact(round, { attack, defense, move, guard }, demonstration, emit) {
  attack.struck = true;
  const damage = guard ? Math.ceil(move.damage * .25) : move.damage;
  defense.hp = Math.max(0, defense.hp - damage);
  defense.push = attack.direction * move.impulse * (guard ? .55 : 1);
  transition(defense, defense.hp ? 'hurt' : 'down');
  round.hold = guard ? .032 : .058;
  emit({ x: (attack.x+defense.x)/2, y: 1.32+defense.y, direction: attack.direction, guard });
  if (demonstration) return;
  if (attack === round.player) {
    if (!guard) {
      round.combo += 1;
      round.comboTime = 1.6;
    }
    round.score += damage * 10 + Math.max(0, round.combo - 1) * 35;
    if (!defense.hp) {
      round.wins += 1;
      round.score += 500;
    }
  } else {
    round.combo = 0;
  }
}

export function step(round, dt, input, demonstration, emit = () => {}) {
  if (round.hold > 0) { round.hold -= dt; return; }
  const { player, enemy } = round;
  if (!player.hp || !enemy.hp) {
    round.over += dt;
    advance(player, enemy, {}, dt);
    advance(enemy, player, {}, dt);
    return;
  }
  round.comboTime -= dt;
  if (round.comboTime <= 0) round.combo = 0;
  const playerMove = demonstration ? ai(player, enemy, dt, true) : input;
  const opponentMove = ai(enemy, player, dt, demonstration);
  advance(player, enemy, playerMove, dt);
  advance(enemy, player, opponentMove, dt);
  separate(player, enemy);
  const blows = [impact(player, enemy), impact(enemy, player)].filter(Boolean);
  blows.forEach(blow => applyImpact(round, blow, demonstration, emit));
}
