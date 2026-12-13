// Playwright probe. Start on a fresh instance of the real catalog; no debug API.
// Build pre-victory checkpoints via the simulation so resume, outcomes, banking,
// the Castle → Crater button and the archive all exercise production code.
async(page,shot=async()=>{})=>{
  const assert=(ok,why)=>{if(!ok)throw Error(why);};
  const action=(a,v)=>page.locator('[data-lumen-action="'+a+'"]'+(v?'[data-lumen-value="'+v+'"]':'')).first().click();
  const skip=()=>page.locator('#lumenStory [data-story-action="skip"]:visible').click();
  const title=async text=>page.locator('#lumenStoryTitle:visible').filter({hasText:text}).waitFor();
  const wallet=()=>page.evaluate(()=>JSON.stringify([saved.lumen.meta,saved.lumen.stats,saved.lumen.run]));
  async function victory(map,lamps){
    await page.reload();await page.waitForSelector('[data-lumen-action=open]');
    await page.evaluate(async({map,lamps})=>{
      const {createRun,step,serialize,restore}=await import('/static/js/lumen/engine.mjs');
      const {MAPS}=await import('/static/js/lumen/catalog.mjs');
      const {lampPosition}=await import('/static/js/lumen/northern-line.mjs');
      const r=createRun({map,seed:81,runId:'qa-line-'+map+'-'+lamps});
      const tick=()=>step(r,{},1/60);
      const hit=enemy=>{
        r.projectiles.push({id:r.nextId++,x:enemy.x,y:enemy.y,vx:0,vy:0,radius:4,damage:enemy.hp,life:1,weapon:'spark',hostile:false,pierce:0,hits:[],returning:false});
        tick();
      };
      r.level=MAPS[map].goal-1;r.xp=r.xpNext;tick();
      if(map==='castle'){
        hit(r.enemies.find(e=>e.kind==='castle-door'));r.player.y=r.castle.hallY+500;tick();
      }
      for(let n=0;n<155;n++)tick();
      hit(r.enemies.find(e=>e.kind==='arena-boss'));
      for(let n=0;n<lamps;n++){Object.assign(r.player,lampPosition(r));tick();}
      r.player.x=r.arena.x;r.player.y=r.arena.y;tick();
      const run=serialize(r);
      if(r.arena.phase!=='celebrating'||!restore(run))throw Error('Bad checkpoint '+map);
      const before=map==='castle'?{meta:{clearedMaps:['garden','quarry']}}:saved.lumen;
      saved.lumen={...before,selection:{map,character:'scout'},run};
    },{map,lamps});
    await action('open');await action('resume');await skip();await action('continue');
  }
  await victory('castle',0);await title('Дорога продолжается');await skip();
  await action('next','crater');await title('Белый караван');await skip();
  await page.waitForFunction(()=>document.querySelector('#lumenWave')?.textContent.includes('ФОНАРЬ'));
  const clear=await page.evaluate(()=>document.querySelector('#lumenMoveHint').getBoundingClientRect().bottom<=document.querySelector('#lumenUltimate').getBoundingClientRect().top||innerWidth>650);
  assert(clear,'movement hint under ultimate');await shot('lamp');
  await page.keyboard.down('d');await page.waitForFunction(()=>saved.lumen.run.north.lit===1);await page.keyboard.up('d');
  await page.keyboard.press('Escape');await action('exit');await page.reload();
  await action('open');await action('resume');await skip();await page.waitForSelector('#lumenOverlay [data-lumen-action=continue]');
  assert(await page.evaluate(()=>saved.lumen.run.north.lit===1),'lamp lost across reload');
  await action('exit');
  for(const [lamps,id,name] of [[1,'path','Первое имя'],[3,'line','Следующий маяк']]){
    await victory('crater',lamps);await title(name);await shot('ending-'+id);await skip();
    await page.waitForSelector('#lumenOverlay [data-lumen-action=exit]');await shot('result-'+id);
    assert(await page.evaluate(id=>saved.lumen.meta.endings.includes(id),id),'ending not saved');
    await action('exit');await page.reload();await action('open');await action('menu','play');
    const before=await wallet();await shot('archive-'+id);
    await action('ending',id);await title(name);await skip();
    await page.waitForSelector('[data-lumen-action=ending]');
    assert(before===await wallet(),'viewing the ending changed progression');
  }
  assert(await page.evaluate(()=>saved.lumen.meta.endings.length===2&&saved.lumen.stats.wins===3&&saved.lumen.meta.coins===2400&&saved.lumen.run===null),'duplicated/lost reward or ending');
}
