import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRun, objective, restore, ROOMS, serialize, step} from '../webapp/frontend/js/specimen/engine.mjs';
import {ECHO} from '../webapp/frontend/js/specimen/tuning.mjs';

const swamp=ROOMS.length-1, dt=1/60;
function at(room,x,y,extra={}){
  const raw={...serialize(createRun()),room,x,y,mass:54,visited:Array.from({length:room+1},(_,i)=>i),abilities:{echo:true},...extra};
  const run=restore(raw);
  assert.ok(run);
  return run;
}
function walkOut(run){
  for(let n=0;n<100&&run.status==='playing';n++)step(run,dt,{x:1});
  assert.equal(run.status,'won');
  const end=serialize(run);step(run,dt,{echo:true,x:-1});
  assert.deepEqual(serialize(run),end);
  return end;
}
test('the lab gate is not the ending; crossing the collector enters the swamp with two routes',()=>{
  const run=at(swamp-1,706,630);
  for(let n=0;n<80&&run.room!==swamp;n++)step(run,dt,{x:1});
  assert.equal(run.room,swamp);assert.equal(run.status,'playing');
  assert.match(objective(run),/слева/);
  step(run,dt,{echo:true});
  assert.equal(run.answered,false);assert.ok(run.echoCooldown>0);
});
test('only an available local echo calls the second heart; it survives checkpoint round trips',()=>{
  for(const s of [at(0,200,189),at(swamp,142,198,{abilities:{echo:false}}),at(swamp,142,198,{echoCooldown:1})]){
    step(s,dt,{echo:true});assert.equal(s.answered,false);
  }
  const run=at(swamp,142,198),before=run.checkpointEvent;
  assert.match(objective(run),/Ответь/);
  step(run,dt,{echo:true});assert.equal(run.answered,true);
  assert.equal(run.checkpointEvent,before+1);
  assert.equal(run.echoCooldown,ECHO.cooldown);
  assert.match(objective(run),/Вместе/);
  const resumed=restore(serialize(run));assert.equal(resumed.answered,true);
  const saved=serialize(resumed);saved.echoCooldown=0;
  const again=restore(saved);
  step(again,dt,{echo:true});assert.equal(again.checkpointEvent,0);
  assert.equal(again.answered,true);
});
test('both endings require the upper exit, keep their result and accept previous v5 checkpoints',()=>{
  const raw=serialize(at(swamp,704,192));delete raw.answered;
  const alone=restore(raw);assert.equal(alone.answered,false);
  assert.equal(walkOut(alone).answered,false);
  const pair=at(swamp,704,192,{answered:true});
  const result=walkOut(pair);assert.equal(result.answered,true);assert.equal(restore(result).answered,true);
  assert.equal(restore({...raw,answered:'yes'}),null);
  const far=at(swamp,697,619,{answered:true});
  for(let i=0;i<34;i++)step(far,dt,{x:1});
  assert.equal(far.status,'playing');
});
test('a live swarm reaches both endings from the swamp entry without bypassing walls or removing patrols',()=>{
  for(const answer of [false,true]){
    const run=at(swamp,82,632,{mass:100});
    function travel(x,y,n){for(let i=0;i<n&&run.status==='playing';i++)step(run,dt,{x,y});}
    travel(0,-1,125);travel(1,0,85);travel(0,-1,190);
    if(answer)step(run,dt,{echo:true});
    travel(1,0,140);travel(0,-1,180);travel(1,0,400);
    assert.equal(run.status,'won');assert.equal(run.answered,answer);
    assert.ok(run.mass>0&&run.mass<100);
  }
});
