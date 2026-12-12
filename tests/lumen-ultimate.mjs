import test from 'node:test';
import assert from 'node:assert/strict';
import {CHARACTERS,weaponStats} from '../webapp/frontend/js/lumen/catalog.mjs';
import {createRun,releaseUltimate,restore,serialize,step} from '../webapp/frontend/js/lumen/engine.mjs';
import {CASTLE_TROOP_LIMIT,isCastleTroop} from '../webapp/frontend/js/lumen/castle.mjs';
import {ULTIMATES,ULTIMATE_MAX,planUltimate,ultimateScene} from '../webapp/frontend/js/lumen/ultimate.mjs';

const trooper=(id,x,y,hp=650,kind='palace-guard')=>({
  id,kind,x,y,hp,maxHp:hp,radius:16,speed:0,damage:0,value:12,
  phase:0,hitFlash:0,guardianStage:0,fireTimer:3,elite:false,slowTime:0,actionTimer:0,
});

test('all twelve heroes have an individual cast, shape and fourfold native damage',()=>{
  assert.deepEqual(Object.keys(ULTIMATES),Object.keys(CHARACTERS));
  assert.equal(new Set(Object.values(ULTIMATES).map(x=>x.style)).size,12);
  for(const [character,hero] of Object.entries(CHARACTERS)){
    const s=createRun({map:'castle',character});
    s.enemies=[trooper(1,0,-80),trooper(2,0,-700)];s.nextId=3;s.ultimate.charge=ULTIMATE_MAX;
    const plan=planUltimate(s);
    assert.equal(plan.witness.id,1);
    const scene=ultimateScene(s,plan);
    assert.equal(scene.lines.length,6);
    assert(scene.lines.some(line=>line.speaker==='Дворцовый страж'));
    assert.equal(scene.lines.at(-1).emotion,'anger');
    assert(releaseUltimate(s));
    assert.equal(s.enemies.find(enemy=>enemy.id===1)?.hp??0,Math.max(0,650-weaponStats(hero.weapon,1).damage*4));
    assert.equal(s.enemies.find(enemy=>enemy.id===2).hp,650);
    assert.equal(s.ultimate.charge,0);
    assert.equal(releaseUltimate(s),null);
    assert.deepEqual(restore(serialize(s))?.ultimate,s.ultimate);
  }
});

test('charge stops without a nearby threat, survives a reload, and leaves bounded scars',()=>{
  const s=createRun({map:'castle',character:'keeper'});
  const old=serialize(s);delete old.ultimate;
  assert.equal(restore(old).ultimate.charge,0);
  s.spawnTimer=3;step(s,{},.25);assert.equal(s.ultimate.charge,0);
  s.enemies=[trooper(1,400,0,5000)];s.nextId=2;step(s,{},.25);
  assert(Math.abs(s.ultimate.charge-.75)<1e-8);
  const restored=restore(serialize(s));
  assert.equal(restored.ultimate.charge,s.ultimate.charge);
  for(let n=0;n<6;n++){
    s.player.y=n*110;s.ultimate.charge=ULTIMATE_MAX;
    assert(releaseUltimate(s));
  }
  assert.equal(s.ultimate.casts,6);assert.deepEqual(s.ultimate.scars.map(s=>s.y),[220,330,440,550]);
  const bad=serialize(s);bad.ultimate.scars.at(-1).aim=8;assert.equal(restore(bad),null);
});

test('a gallery line cannot seal the corridor and spawns stay within the troop budget',()=>{
  const s=createRun({map:'castle',character:'ranger',seed:581});
  s.player.y=100;
  s.enemies=Array.from({length:CASTLE_TROOP_LIMIT},(_,i)=>trooper(i+1,60*(i-4.5),61,9000));
  s.nextId=CASTLE_TROOP_LIMIT+1;
  const y=s.player.y;
  for(let n=0;n<75;n++)step(s,{y:-1},1/60);
  assert(s.player.y<y-140);
  assert(s.enemies.filter(isCastleTroop).length<=CASTLE_TROOP_LIMIT);
});
