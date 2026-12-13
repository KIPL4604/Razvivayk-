import test from 'node:test';
import assert from 'node:assert/strict';
import {createRun,restore,serialize,step} from '../webapp/frontend/js/lumen/engine.mjs';
import {MAPS} from '../webapp/frontend/js/lumen/catalog.mjs';
import {xpForLevel} from '../webapp/frontend/js/lumen/progression.mjs';
import {normalizeMeta,recordProgress,mapAvailable,bankCoins} from '../webapp/frontend/js/lumen/economy.mjs';
import {worldScene,bossScene} from '../webapp/frontend/js/lumen/story.mjs';
import {lampPosition,linePrompt} from '../webapp/frontend/js/lumen/northern-line.mjs';
import {renderMenu} from '../webapp/frontend/js/lumen/menu.mjs';

const tick=(r,input={})=>step(r,input,1/60);
const crater=runId=>createRun({map:'crater',seed:81,runId});
const route=['garden','quarry','castle'];
const picker=(meta,map)=>renderMenu({page:'play',book:'weapons',character:'scout',map,record:{meta},icon:()=>''});
function walk(r,target,arrived){
  assert(target,'expected an active target');
  for(let n=0;n<240&&!arrived();n++){
    const x=target.x-r.player.x,y=target.y-r.player.y,d=Math.hypot(x,y)||1;
    tick(r,{x:x/d,y:y/d});
  }
  assert(arrived(),'target unreachable');
}
function roundTrip(r){
  const copy=restore(serialize(r));assert(copy);
  assert.deepEqual(copy.north,r.north);
  return copy;
}

test('the actual Castle victory, not reaching level 45 or clearing the Quarry, reveals the fourth map',()=>{
  const meta=normalizeMeta({clearedMaps:route.slice(0,2)});
  assert.equal(MAPS.castle.next,'crater');assert.equal(MAPS.crater.next,null);
  assert(!mapAvailable(meta,'crater'));assert.doesNotMatch(picker(meta,'castle'),/data-lumen-value="crater"/);
  const win={map:'castle',level:45,status:'won',endReason:'boss',arena:{phase:'complete'}};
  for(const partial of [{level:44},{level:undefined},{status:'lost'},{endReason:'level'},{arena:{phase:'reward'}}]){
    recordProgress(meta,{...win,...partial});assert(!mapAvailable(meta,'crater'));
  }
  recordProgress(meta,win);assert(mapAvailable(meta,'crater'));
  const markup=picker(meta,'crater');assert.match(markup,/Глава II/);assert.doesNotMatch(markup,/data-lumen-action="ending"/);
});

test('each field lantern keeps a fixed world anchor; walking to it lights it only once and survives reload',()=>{
  let r=crater('field');r.spawnTimer=3;
  for(const [index,level] of [1,12,25].entries()){
    r.level=level;r.xpNext=xpForLevel(level);tick(r);
    const target={...lampPosition(r)};
    tick(r,{x:1});r=roundTrip(r);assert.deepEqual(lampPosition(r),target);
    walk(r,target,()=>r.north.lit===index+1);r=roundTrip(r);
    tick(r);assert.equal(r.north.lit,index+1);assert.equal(lampPosition(r),null);
  }
  assert.equal(r.coinsEarned,0);assert.equal(r.status,'playing');
});

test('malformed lamp state is rejected; old active saves remain lamp-free without corrupting combat',()=>{
  const fresh=crater('restore');tick(fresh);
  const data=serialize(fresh),copy=restore(data);data.north.target.x=999;
  assert.notEqual(copy.north.target.x,999);
  for(const north of [[],null,{lit:-1,target:null},{lit:4,target:null},{lit:2,target:null},
     {lit:1,target:{x:1,y:0}},{lit:0,target:{x:Infinity,y:0}},{lit:.5,target:null}]){
    assert.equal(restore({...data,north}),null);
  }
  assert.equal(restore({...serialize(createRun()),north:fresh.north}),null);
  delete data.north;
  const legacy=restore(data);assert(legacy);
  for(let n=0;n<160;n++){tick(fresh);tick(legacy);}
  assert(!legacy.north);assert.equal(lampPosition(legacy),null);assert.equal(linePrompt(legacy),'');
  const current=serialize(fresh);delete current.north;assert.deepEqual(serialize(legacy),current);
  assert.equal(worldScene('crater','intro',null).title,'Замкнутое гнездо');
});

function defeat(id){
  const r=crater(id);
  r.level=40;r.xpNext=xpForLevel(40);
  for(let n=0;n<155;n++)tick(r);
  assert.equal(r.arena.phase,'fighting');
  const boss=r.enemies.find(e=>e.kind==='arena-boss');
  boss.hp=1;boss.fireTimer=4;boss.actionTimer=0;
  r.projectiles.push({id:r.nextId++,x:boss.x,y:boss.y,vx:0,vy:0,radius:4,damage:1,life:1,weapon:'spark',hostile:false,pierce:0,hits:[],returning:false});
  tick(r);assert.equal(r.arena.phase,'reward');assert.match(linePrompt(r),/ФИНАЛ/);
  return roundTrip(r);
}
function chest(r){
  walk(r,r.chests[0],()=>r.arena.phase==='celebrating');
  r=roundTrip(r);for(let n=0;n<180;n++)tick(r);
  assert.equal(r.status,'won');assert.equal(r.endReason,'boss');return roundTrip(r);
}

test('the actual chest accepts either choice, ring lamps remain reachable, repeated saves bank the reward once',()=>{
  let meta=normalizeMeta({clearedMaps:route});
  for(const [lit,key,title] of [[0,'path','Первое имя'],[3,'line','Следующий маяк'],[2,'path','Первое имя']]){
    let r=defeat('run-'+lit);
    for(let n=1;n<=lit;n++){
      walk(r,lampPosition(r),()=>r.north.lit===n);r=roundTrip(r);
    }
    const before=[...meta.endings];recordProgress(meta,r);assert.deepEqual(meta.endings,before);
    r=chest(r);
    assert.equal(r.north.lit,lit);
    assert.equal(worldScene('crater','after',r.north).title,title);
    assert.equal(bankCoins(meta,r),800);recordProgress(meta,r);recordProgress(meta,r);
    meta=normalizeMeta(meta);assert.equal(bankCoins(meta,r),0);assert(meta.endings.includes(key));
  }
  assert.deepEqual(meta.endings,['path','line']);assert.equal(meta.coins,2400);
  assert.equal(picker(meta,'crater').match(/data-lumen-action="ending"/g).length,2);
  assert.deepEqual(normalizeMeta({...meta,endings:['evil','line','line']}).endings,['line']);
  assert.deepEqual(normalizeMeta({...meta,clearedMaps:route}).endings,[]);
});

test('a pre-Castle Crater victory remains credited without unlocking chapter II or granting an unseen ending',()=>{
  const meta=normalizeMeta({clearedMaps:route.slice(0,2)}),saved=serialize(defeat('old'));delete saved.north;
  const r=chest(restore(saved));recordProgress(meta,r);
  assert.equal(bankCoins(meta,r),800);assert(meta.clearedMaps.includes('crater'));assert(!mapAvailable(meta,'crater'));
  assert.deepEqual(meta.endings,[]);assert.doesNotMatch(picker(meta,'castle'),/data-lumen-value="crater"/);
});

test('the White Caravan mystery resolves even when the optional guardian clues were missed',()=>{
  const text=scene=>scene.lines.map(line=>line.text).join(' ');
  assert.match(text(worldScene('castle','after')),/Мы этот караван не отправляли/);
  assert.match(text(worldScene('crater')),/Вера/);
  assert.match(text(bossScene({id:9,kind:'arena-boss'},'crater',{lit:1})),/Штамп сделала я/);
  assert.match(text(worldScene('crater','after',{lit:2})),/карандаш/);
  assert.match(text(worldScene('crater','after',{lit:3})),/пост назовите в честь Савела/);
  const clues=[1,2,3].map(guardianStage=>text(bossScene({id:guardianStage,kind:'guardian',guardianStage},'crater')));
  assert.equal(new Set(clues).size,3);
});
