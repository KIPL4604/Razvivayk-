import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {CHARACTERS,weaponStats} from '../webapp/frontend/js/lumen/catalog.mjs';
import {createRun,releaseUltimate,restore,serialize,step} from '../webapp/frontend/js/lumen/engine.mjs';
import {CASTLE_TROOP_LIMIT,isCastleTroop} from '../webapp/frontend/js/lumen/castle.mjs';
import {ULTIMATES,ULTIMATE_MAX,planUltimate,ultimateScene} from '../webapp/frontend/js/lumen/ultimate.mjs';
import {ultimateAtlases} from '../webapp/frontend/js/lumen/ultimate-art-manifest.mjs';

const trooper=(id,x,y,hp=650,kind='palace-guard')=>({
  id,kind,x,y,hp,maxHp:hp,radius:16,speed:0,damage:0,value:12,
  phase:0,hitFlash:0,guardianStage:0,fireTimer:3,elite:false,slowTime:0,actionTimer:0,
});

test('all twelve heroes have an individual cast and focused damage',()=>{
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
    assert.equal(s.enemies.find(enemy=>enemy.id===1)?.hp??0,Math.max(0,650-weaponStats(hero.weapon,1).damage*6));
    assert.equal(s.enemies.find(enemy=>enemy.id===2).hp,650);
    assert.equal(s.ultimate.charge,0);
    assert.equal(releaseUltimate(s),null);
    assert.deepEqual(restore(serialize(s))?.ultimate,s.ultimate);
  }
});

test('a nearby boss takes the full focus while the aimed ray hits enemies on the same line',()=>{
  const s=createRun({map:'castle',character:'scout'});
  s.ultimate.charge=100;
  const nearest=trooper(1,0,-30);
  const elite={...trooper(2,-100,0,4900),elite:true};
  const boss=trooper(3,240,0,4500,'arena-boss');
  const onLine=trooper(4,140,0);
  const outside=trooper(5,-720,0,9600,'arena-boss');
  s.enemies=[nearest,elite,boss,onLine,outside];
  s.nextId=6;s.arena={phase:'fighting'};
  const plan=planUltimate(s);
  assert.equal(plan.targetId,boss.id);
  assert.equal(plan.aim,0);
  releaseUltimate(s,plan);
  const base=weaponStats('spark',1).damage;
  assert.equal(boss.hp,4500-base*6);
  assert.equal(onLine.hp,650-base*4);
  assert.equal(elite.hp,4900);
  assert.equal(outside.hp,9600);
  assert.equal(releaseUltimate(s,plan),null);
});

test('a ground strike targets the larger group and grants the toughest mob the focus bonus',()=>{
  const s=createRun({map:'castle',character:'keeper'});
  s.ultimate.charge=100;
  const nearest=trooper(1,-60,0);
  const middle=trooper(2,285,0,2000);
  const upper=trooper(3,285,-40);
  const lower=trooper(4,285,40);
  const outside=trooper(5,-650,0,6000,'guardian');
  s.enemies=[nearest,middle,upper,lower,outside];s.nextId=6;
  const plan=releaseUltimate(s);
  assert.equal(plan.targetId,middle.id);
  assert.equal(plan.impactX,285);
  const base=weaponStats('pulse',1).damage;
  assert.equal(middle.hp,2000-base*6);
  assert.equal(upper.hp,650-base*4);
  assert.equal(lower.hp,650-base*4);
  assert.equal(nearest.hp,650);
  assert.equal(outside.hp,6000);
  assert.deepEqual(s.ultimate.scars[0],{x:285,y:0,aim:0,character:'keeper',range:plan.effectRange});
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
  s.enemies=[];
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

test('each non-Keeper ultimate has four transparent sprites in a fingerprinted atlas',async()=>{
  assert.deepEqual(Object.keys(ultimateAtlases),Object.keys(CHARACTERS).filter(key=>key!=='keeper'));
  for(const [character,{bytes,sha256,frames}] of Object.entries(ultimateAtlases)){
    const data=await readFile(new URL(`../webapp/frontend/assets/lumen/ultimate/${character}.webp`,import.meta.url));
    assert.equal(data.length,bytes,character);
    assert.equal(createHash('sha256').update(data).digest('hex'),sha256,character);
    assert.equal(data.toString('ascii',8,16),'WEBPVP8X',character);
    assert.ok(data[20]&0x10,`${character} keeps its alpha channel`);
    const width=data.readUIntLE(24,3)+1,height=data.readUIntLE(27,3)+1;
    assert.deepEqual(Object.keys(frames),['weapon','charge','impact','scar']);
    for(const [layer,[x,y,w,h]] of Object.entries(frames)){
      assert(x>=0&&y>=0&&w>0&&h>0&&x+w<=width&&y+h<=height,`${character} ${layer} is outside the atlas`);
    }
  }
});
