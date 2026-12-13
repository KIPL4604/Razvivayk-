import test from 'node:test';
import assert from 'node:assert/strict';
import { createRun, step, startLevel, STAGES, DT } from '../webapp/frontend/games/pixel-hop-twins/src/operation.mjs';

const ticks = (s, n, keys = {}) => { for (let i=0; i<n; i++) step(s, keys); };

test('stationary player gets warned, takes one hit per shot and can retry the failed zone', () => {
  const s = createRun();
  startLevel(s, 1, 1200);
  ticks(s, 75);
  assert.equal(s.hearts, 3);
  assert(s.shots.some(s => s.warn > 0));
  while (s.phase === 'play' && s.time < 40) step(s);
  assert.equal(s.phase, 'lost');
  const before = structuredClone(s);
  ticks(s, 90);
  assert.deepEqual(s, before);
  startLevel(s, s.zone, s.banked);
  assert.equal(s.zone, 1);
  assert.equal(s.hearts, 3);
  assert.equal(s.score, 1200);
  assert.equal(s.shots.length, 0);
});

test('one air jump, a third press cannot fly; landing and boundaries recover', () => {
  const s = createRun();
  step(s,{jump:true});
  ticks(s,12);
  step(s,{jump:true});
  assert.equal(s.player.jumps,0);
  const old = s.player.vy;
  step(s,{jump:true});
  assert(s.player.vy < old);
  ticks(s,100,{dir:-1});
  assert(s.player.x > 0 && s.player.x <= 14);
  assert.equal(s.player.jumps,2);
  assert.equal(s.player.y,0);
});

test('all parts and the three caught tomatoes are necessary for the finale', () => {
  const s = createRun();
  // A replay of real inputs. Each letter holds the direction for five ticks;
  // an uppercase letter also taps jump. No teleports or immunity overrides.
  const routes = [
    'llllllllllJrrlRrrlll.rllJrl.L.rrrrrrrrrrrrrrrrrrl',
    'lLLl.l.r.llLLl...rrrrrRrrrrrrrrrrRrrrrrrrllllll',
    'llllllllllll.rRRl.ll.rrlLr..L..rrrrrrrrrrrrRrrrrrrrLLl.l..rrl'
  ];
  for(let i=0; i<STAGES.length; i++) {
    for(const key of routes[i]) {
      const dir = key.toLowerCase()==='l' ? -1 : key.toLowerCase()==='r' ? 1 : 0;
      step(s,{dir, jump:/[LJR]/.test(key)});
      ticks(s,4,{dir});
    }
    assert(s.parts.every(p=>p.found));
    assert.equal(s.hearts,3);
    if(i < STAGES.length-1) {
      assert.equal(s.phase,'clear');
      startLevel(s, i+1, s.score);
    }
  }
  assert.equal(s.phase,'catch');
  const score=s.score, catchingSince=s.time;
  for(let i=0; i<60*20 && s.phase==='catch'; i++) {
    const target = s.shots[0];
    step(s,{dir:target ? Math.sign(target.x - s.player.x) : 0});
  }
  assert.equal(s.phase,'won');
  assert.equal(s.caught,3);
  assert(s.score>score);
  assert(s.time-catchingSince <= 1200*DT);
});
