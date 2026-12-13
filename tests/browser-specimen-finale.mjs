/* Run against the isolated tests/serve_qa.py fixture, never a live profile. */
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const modulePath=process.env.PLAYWRIGHT_MODULE;
const {chromium}=await import(modulePath&&/^[a-z]:[\\/]/i.test(modulePath)?pathToFileURL(modulePath).href:modulePath||'playwright-core');
const origin=new URL(process.argv[2]||'http://127.0.0.1:8081');
assert.ok(['localhost','127.0.0.1'].includes(origin.hostname));
const output=process.env.SPECIMEN_OUTPUT||'output/specimen-finale';
await mkdir(output,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.BROWSER_EXECUTABLE,headless:true});
try{
  for(const [width,height,touch] of [[1280,720,false],[375,812,true],[812,375,true]]){
    const page=await browser.newPage({viewport:{width,height},hasTouch:touch,reducedMotion:touch?'reduce':'no-preference'});
    page.setDefaultTimeout(15000);
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    await page.route('https://telegram.org/**',r=>r.fulfill({body:'',contentType:'text/javascript'}));
    const action=name=>page.locator('[data-sp-action="'+name+'"]');
    const press=async name=>touch?action(name).tap():action(name).click();
    const snap=()=>page.evaluate(()=>SpecimenMode.snapshot());
    const shot=name=>page.screenshot({path:output+'/'+width+'-'+name+'.png'});
    const resume=async()=>{
      await press('open');await press('resume');
      if(await action('portrait').isVisible())await press('portrait');
      await page.locator('.sp-shell[data-mode="playing"]').waitFor();
    };
    await page.goto(origin.href);
    await page.evaluate(async()=>{
      const engine=await import('/static/js/specimen/engine.mjs');
      const run={...engine.serialize(engine.createRun()),room:7,x:185,y:176,mass:100,visited:[0,1,2,3,4,5,6,7],abilities:{echo:true}};
      saved.specimen={version:5,run,checkpoint:run,settings:{sound:false}};saveState();
    });
    for(const paired of [true,false]){
      await resume();
      if(paired){
        await page.locator('.sp-echo[data-calling="true"]').waitFor();
        assert.equal(await action('use').isVisible(),false);
        await shot('signal');
        if(touch)await press('echo');else await page.keyboard.press('r');
        await page.waitForFunction(()=>SpecimenMode.snapshot().answered);
        await page.waitForFunction(()=>saved.specimen.checkpoint.answered);
        await shot('answered');
        await page.reload();await resume();
        assert.equal((await snap()).answered,true);
      }
      await page.keyboard.down('ArrowRight');
      await page.locator('.sp-shell[data-mode="won"]').waitFor();
      await page.keyboard.up('ArrowRight');
      assert.equal((await snap()).answered,paired);
      const result=await page.locator('.sp-panel').innerText();
      assert.match(result,paired?/Два сердца/i:/Один на воле/i);
      assert.match(result,/08 \/ Топь/i);
      assert.match(result,paired?/Финалы: 1 из 2/:/Финалы: 2 из 2/);
      assert.equal(await page.evaluate(()=>saved.specimen.run),null);
      await shot(paired?'pair':'solo');
      if(paired){
        await press('replay-swamp');assert.equal((await snap()).answered,false);
        assert.equal((await snap()).room,7);
        // Keep the new replay's world and ending history; shorten the walk to the upper portal.
        await press('pause');await press('title');await press('exit');
        await page.evaluate(()=>{Object.assign(saved.specimen.run,{x:701,y:197});saveState();});
      }
    }
    await press('title');await page.reload();await press('open');
    await page.getByText('Открыто финалов: 2 из 2').waitFor();
    await shot('menu');await press('start');
    assert.equal((await snap()).room,0);assert.equal((await snap()).answered,false);
    assert.deepEqual(errors,[]);
    console.log(width+': keyboard/touch, answer, reload, exit, replay, solo, ending history and new game passed');
    await page.close();
  }
}finally{await browser.close();}
