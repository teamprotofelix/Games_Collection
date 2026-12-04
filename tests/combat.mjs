import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRound, step } from '../minigame/ink-dojo/world.js';

const tick = 1 / 60;
function execute(round, intent, frames, demo = false) {
  const impacts = [];
  for (let frame = 0; frame < frames; frame++) {
    step(round, tick, intent, demo, hit => impacts.push(hit));
  }
  return impacts;
}

test('punch requires the windup and awards damage and score only in range', () => {
  const round = createRound();
  round.player.x = 0;
  round.enemy.x = 1;
  round.enemy.cooldown = 10;
  assert.equal(execute(round, { hit: true }, 5).length, 0);
  assert.equal(round.enemy.hp, 100);
  assert.equal(execute(round, { hit: true }, 10).length, 1);
  assert.equal(round.enemy.hp, 88);
  assert.equal(round.score, 120);
  assert.equal(round.combo, 1);
  assert.ok(round.enemy.push > 0);
});

test('distance and jumping prevent disconnected punches', () => {
  const round = createRound();
  round.enemy.x = 6;
  round.enemy.state = 'hurt';
  assert.equal(execute(round, { hit: true }, 17).length, 0);
  assert.equal(round.score, 0);

  const jump = createRound();
  execute(jump,{jump:true},1);
  execute(jump,{},10);
  assert.equal(jump.player.state,'jump');
  assert.ok(jump.player.y > .5);
  execute(jump,{},45);
  assert.equal(jump.player.y,0);
});

test('evade travels away and prevents damage during its active state', () => {
  const round = createRound();
  round.player.x = 0;
  round.enemy.x = .98;
  round.enemy.state = 'hit';
  round.enemy.time = .12;
  assert.equal(execute(round,{evade:true},1).length,0);
  assert.equal(round.player.state,'evade');
  assert.ok(round.player.x < 0);
  assert.equal(round.player.hp,100);
});

test('AI demonstration attacks and leaves player scoring untouched', () => {
  const round = createRound();
  const hits = execute(round,{},330,true);
  assert.ok(hits.length > 2);
  assert.ok(round.player.hp < 100 || round.enemy.hp < 100);
  assert.equal(round.score,0);
  assert.equal(round.wins,0);
});

test('heavy KO scores and a subsequent round preserves only explicitly supplied totals', () => {
  const round = createRound();
  round.player.x = 0;
  round.enemy.x = 1.48;
  round.enemy.cooldown = 10;
  round.enemy.hp = 16;
  execute(round,{heavy:true},40);
  assert.equal(round.enemy.state,'down');
  assert.ok(round.score >= 660);
  assert.equal(round.wins,1);
  assert.ok(round.over > 0);
  const next = createRound(round.score,round.wins);
  assert.equal(next.player.hp,100);
  assert.equal(next.enemy.hp,100);
  assert.equal(next.combo,0);
  assert.equal(next.score,round.score);
});

test('movement remains available while repeatedly attacking', () => {
  const round = createRound();
  round.enemy.state = 'hurt';
  round.enemy.cooldown = 10;
  execute(round,{move:1,hit:true},80);
  assert.ok(round.player.x > -1.5);
  assert.ok(round.score > 0);
});
