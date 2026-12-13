import {assetURL,loadSceneDetail} from './preload.mjs?v=last-beacon-1';
const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const portraitPoses={resolve:0,anger:25,shock:50,fear:75,relief:100};
const portrait=(id,side)=>id?`<span class="lumen-story-figure" data-portrait="${side}" data-present="false"><i style="--portrait-sheet:url('${assetURL('expressions/'+id+'.webp')}')"></i></span>`:'';
const loadStatus={
 manifest:'Получаем список ресурсов',download:'Спасибо, что ждёшь. Готовим мир для твоей экспедиции.',
 waiting:'Данные пока не поступают',offline:'Нет связи. Ждём подключения',
 retry:'Повторяем запрос к серверу',
 decode:'Графика загружена. Подготавливаем мир',ready:'Мир готов'
};

/** DOM-only scene director. It never advances or mutates the simulation. */
export class StoryOverlay{
 constructor(){
  this.root=document.createElement('section');this.root.id='lumenStory';this.root.hidden=true;document.body.append(this.root);
  this.media=matchMedia('(prefers-reduced-motion: reduce)');
  this.root.addEventListener('click',event=>{
   const action=event.target.closest('[data-story-action]')?.dataset.storyAction;
   if(!action){if(this.root.dataset.phase==='dialogue'&&event.target.closest('.lumen-story-cast,.lumen-story-copy')){event.preventDefault();event.stopPropagation();this.advance();}return;}
   event.preventDefault();event.stopPropagation();
   if(action==='advance')this.advance();else if(action==='skip')this.finish();else if(action==='cancel')this.cancel();else if(action==='retry')this.retry?.();
  });
  document.addEventListener('keydown',event=>{
   if(!this.active)return;
   if(event.code==='Tab'){
    const buttons=[...this.root.querySelectorAll('button')].filter(button=>!button.hidden&&!button.disabled&&button.getClientRects().length>0),index=buttons.indexOf(document.activeElement);
    event.preventDefault();buttons[(index+(event.shiftKey?-1:1)+buttons.length)%buttons.length]?.focus();
   }else if(['Enter','Space'].includes(event.code)){
    event.preventDefault();if(!event.repeat){const button=document.activeElement?.closest('[data-story-action]');if(button?.dataset.storyAction!=='advance')button?.click();else this.advance();}
   }else if(event.code==='Escape'){event.preventDefault();if(!event.repeat)this.cancel();}
   else if(['KeyP','KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(event.code))event.preventDefault();
   event.stopImmediatePropagation();
  },true);
 }
 get active(){return !this.root.hidden;}
 wait(onCancel){
  delete this.root.dataset.sceneKind;
  this.close();this.lastProgress=null;this.onCancel=onCancel;this.hold=true;this.previousFocus=document.activeElement;
  this.inert=[...document.querySelectorAll('#lumenGameMount,#lumenSetupMount')].map(el=>[el,el.inert]);this.inert.forEach(([el])=>el.inert=true);
  this.root.hidden=false;this.root.dataset.phase='loading';
  this.root.innerHTML=`<div class="lumen-story-shell" role="dialog" aria-modal="true" aria-labelledby="lumenLoadTitle"><div class="lumen-story-copy" hidden></div><button data-story-action="skip" hidden></button><div class="lumen-story-loading"><span class="lumen-story-kicker">ЛЮМЕН / ПОДГОТОВКА ЭКСПЕДИЦИИ</span><h2 id="lumenLoadTitle">Загружаем мир</h2><p id="lumenLoadPhase" role="status">Получаем список ресурсов</p><div class="lumen-story-progress" role="progressbar" aria-label="Загрузка графики мира" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div><div class="lumen-load-dots" aria-hidden="true">${'<i></i>'.repeat(8)}</div><div class="lumen-story-load-meta"><strong id="lumenLoadPercent">0%</strong><span id="lumenLoadEta">Оцениваем время…</span></div><button type="button" data-story-action="retry" hidden>Повторить загрузку</button></div><button type="button" class="lumen-story-back" data-story-action="cancel">Вернуться в меню</button></div>`;
  this.root.querySelector('[data-story-action="cancel"]').focus({preventScroll:true});
 }
 play(scene,{hero='Герой',heroId='scout',hold=false,onCancel,previewLandscape=false}={}){
  this.close();this.scene=scene;this.hero=hero;this.hold=hold;this.onCancel=onCancel;this.index=0;this.lastLines={};this.previousFocus=document.activeElement;
  this.inert=[...document.querySelectorAll('#lumenGameMount,#lumenSetupMount')].map(el=>[el,el.inert]);this.inert.forEach(([el])=>el.inert=true);
  this.root.style.setProperty('--story-accent',scene.accent);this.root.hidden=false;this.root.dataset.phase='dialogue';
  const world=scene.map||'garden',smallLandscape=assetURL('story-world-'+world+'-small.webp');
  this.root.dataset.world=world;this.root.dataset.silhouette=String(scene.silhouette);this.root.dataset.sceneKind=scene.kind||'story';
  this.root.innerHTML=`<div class="lumen-story-shell" role="dialog" aria-modal="true" aria-labelledby="lumenStoryTitle" data-lumen-scroll>
   <header class="lumen-story-header"><span>${escape(scene.world)}</span><button type="button" data-story-action="skip">${scene.kind==='ultimate'?'Пропустить реплики':'Пропустить'} <span aria-hidden="true">↗</span></button></header>
   <div class="lumen-story-landscape" aria-hidden="true"><picture><source media="(max-width:767px)" srcset="${smallLandscape}"><img src="${previewLandscape?smallLandscape:assetURL('story-world-'+world+'.webp')}" alt="" width="1536" height="1024" fetchpriority="low"></picture>${scene.silhouette?`<img class="lumen-story-foreshadow" src="${assetURL('story-'+scene.portrait+'.png')}" alt="" width="384" height="384">`:''}</div>
   <div class="lumen-story-heading"><p class="lumen-story-chapter">${scene.kind==='ultimate'?'Ульта':escape(scene.chapter||'Пропавшая экспедиция')}</p><h2 id="lumenStoryTitle">${escape(scene.title)}</h2></div>
   <div class="lumen-story-cast" aria-hidden="true">${portrait(heroId,'hero')}${portrait(scene.portrait,'partner')}</div>
   <div class="lumen-story-copy">
    <button type="button" class="lumen-story-line" data-story-action="advance">
     <span class="lumen-story-turn is-partner" data-side="partner"><span class="lumen-story-bubble" hidden><span class="lumen-story-speaker"></span><span class="lumen-story-words" aria-hidden="true"><span class="lumen-story-measure"></span><span class="lumen-story-typed"></span></span><span class="lumen-story-caret" aria-hidden="true">▾</span></span><span class="lumen-story-radio" aria-hidden="true"><svg viewBox="0 0 48 48" fill="none"><path d="M12 16h24v21H12zM17 16l15-9M18 24h12M18 29h7M30 31h1" stroke="currentColor" stroke-width="2"/><path d="M8 9C3 15 3 25 8 31M40 9c5 6 5 16 0 22" stroke="currentColor" stroke-width="1.5"/></svg><span>СВЯЗЬ</span></span></span>
     <span class="lumen-story-turn is-hero" data-side="hero"><span class="lumen-story-bubble" hidden><span class="lumen-story-speaker"></span><span class="lumen-story-words" aria-hidden="true"><span class="lumen-story-measure"></span><span class="lumen-story-typed"></span></span><span class="lumen-story-caret" aria-hidden="true">▾</span></span></span>
    </button><p class="sr-only" id="lumenStoryAccessible" aria-live="polite" aria-atomic="true"></p>
    <div class="lumen-story-footer"><span id="lumenStoryCount"></span><span id="lumenStoryHint">Нажми, чтобы раскрыть реплику</span></div>
   </div><div class="lumen-story-loading" hidden><span class="lumen-story-kicker">ПОДГОТОВКА ЭКСПЕДИЦИИ</span><h2 id="lumenLoadTitle">Подождите…</h2><p id="lumenLoadPhase" role="status">Загружаем мир</p><div class="lumen-story-progress" role="progressbar" aria-label="Загрузка графики мира" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div><div class="lumen-story-load-meta"><strong id="lumenLoadPercent">0%</strong><span id="lumenLoadEta">Оцениваем время…</span></div><button type="button" data-story-action="retry" hidden>Повторить загрузку</button></div>
   <button type="button" class="lumen-story-back" data-story-action="cancel">${hold?'Вернуться в меню':'Закрыть · Esc'}</button></div>`;
  const landscape=this.root.querySelector('.lumen-story-landscape picture img'),backdrop=landscape.parentElement.parentElement;
  landscape.addEventListener('error',()=>backdrop.classList.add('is-unavailable'));landscape.addEventListener('load',()=>backdrop.classList.remove('is-unavailable'));
  if(previewLandscape&&matchMedia('(min-width:768px)').matches)void loadSceneDetail(world).then(url=>{
   if(landscape.isConnected)landscape.src=url;
  }).catch(()=>{});
  this.root.scrollTop=0;this.renderLine();this.root.querySelector('[data-story-action="advance"]').focus({preventScroll:true});
  return new Promise(resolve=>this.resolve=resolve);
 }
 renderLine(){
  cancelAnimationFrame(this.raf);const line=this.scene.lines[this.index],speaker=line.speaker==='hero'?this.hero:line.speaker;
  const side=line.speaker==='hero'?'hero':'partner';this.root.dataset.speaker=side;
  const emotion=line.emotion||(line.text.includes('!')?'anger':line.text.endsWith('?')?'shock':'resolve');
  const image=line.portrait||(side==='partner'&&line.speaker===this.scene.bossName?this.scene.portrait:null);
  this.lastLines[side]={speaker,text:line.text,emotion,image,radio:side==='partner'&&!image};
  this.root.dataset.radio=String(Boolean(this.lastLines.partner?.radio));
  for(const figure of this.root.querySelectorAll('[data-portrait]')){
   const last=this.lastLines[figure.dataset.portrait],active=figure.dataset.portrait===side;
   figure.dataset.present=String(Boolean(last&&!last.radio));
   figure.dataset.active=String(active);
   if(last){
    figure.dataset.emotion=last.emotion;
    figure.style.setProperty('--portrait-offset',`${portraitPoses[last.emotion]??0}%`);
    if(last.image&&figure.dataset.image!==last.image){
     figure.dataset.image=last.image;
     figure.querySelector('i').style.setProperty('--portrait-sheet',`url('${assetURL('expressions/'+last.image+'.webp')}')`);
    }
   }
  }
  this.root.querySelectorAll('#lumenStoryText,#lumenStorySpeaker').forEach(el=>el.removeAttribute('id'));
  for(const turn of this.root.querySelectorAll('[data-side]')){
   const active=turn.dataset.side===side,previous=this.lastLines[turn.dataset.side],bubble=turn.querySelector('.lumen-story-bubble');
   turn.classList.toggle('is-active',active);bubble.hidden=!previous;if(!previous)continue;
   turn.dataset.emotion=previous.emotion;
   turn.querySelector('.lumen-story-speaker').textContent=previous.speaker;
   turn.querySelector('.lumen-story-measure').textContent=previous.text;turn.querySelector('.lumen-story-typed').textContent=previous.text;
   if(active){turn.querySelector('.lumen-story-speaker').id='lumenStorySpeaker';turn.querySelector('.lumen-story-typed').id='lumenStoryText';}
  }
  this.root.querySelector('#lumenStoryAccessible').textContent=speaker+': '+line.text;
  this.root.querySelector('#lumenStoryCount').textContent=`${this.index+1} из ${this.scene.lines.length}`;
  this.letters=typeof Intl.Segmenter==='function'?[...new Intl.Segmenter('ru',{granularity:'grapheme'}).segment(line.text)].map(part=>part.segment):Array.from(line.text);
  const reduced=this.media.matches||document.documentElement.dataset.menuMotion==='off';
  this.visible=reduced?this.letters.length:0;this.paintText();let previous=performance.now(),elapsed=0;
  const tick=now=>{if(!this.active||this.root.dataset.phase!=='dialogue')return;if(!document.hidden)elapsed+=Math.min(60,now-previous);previous=now;if(!document.hidden){this.visible=Math.min(this.letters.length,Math.floor(elapsed/24));this.paintText();}if(this.visible<this.letters.length)this.raf=requestAnimationFrame(tick);};
  if(this.visible<this.letters.length)this.raf=requestAnimationFrame(tick);
 }
 paintText(){
  this.root.querySelector('#lumenStoryText').textContent=this.letters.slice(0,this.visible).join('');
  const typing=this.visible<this.letters.length;this.root.dataset.typing=String(typing);
  this.root.querySelector('#lumenStoryHint').textContent=typing?'Нажми, чтобы раскрыть реплику':'Нажми, чтобы продолжить';
  this.root.querySelector('[data-story-action="advance"]').setAttribute('aria-label',typing?'Раскрыть реплику целиком':'Следующая реплика');
 }
 advance(){
  if(!this.active||this.root.dataset.phase!=='dialogue')return;
  if(this.visible<this.letters.length){cancelAnimationFrame(this.raf);this.visible=this.letters.length;this.paintText();return;}
  if(++this.index<this.scene.lines.length)this.renderLine();else this.finish();
 }
 finish(){
  if(!this.active)return;const resolve=this.resolve;this.resolve=null;
  if(this.hold)this.loading();else this.close();resolve?.(true);
 }
 loading(){
  cancelAnimationFrame(this.raf);this.root.dataset.phase='loading';
  this.root.querySelector('.lumen-story-shell').setAttribute('aria-labelledby','lumenLoadTitle');
  this.root.querySelector('.lumen-story-copy').hidden=true;this.root.querySelector('.lumen-story-loading').hidden=false;
  this.root.querySelector('[data-story-action="skip"]').hidden=true;
  this.root.querySelector('[data-story-action="cancel"]').focus({preventScroll:true});
  if(this.lastProgress)this.progress(this.lastProgress);
 }
 progress(value){
  this.lastProgress=value;if(!this.active)return;
  const phase=this.root.querySelector('#lumenLoadPhase');if(!phase||this.root.dataset.phase==='error')return;
  if(phase.textContent!==loadStatus[value.phase])phase.textContent=loadStatus[value.phase];
  this.root.querySelector('#lumenLoadPercent').textContent=value.percent===null?'—':value.percent+'%';
  this.root.querySelectorAll('.lumen-load-dots i').forEach((dot,i)=>dot.classList.toggle('loaded',value.percent>=(i+1)*12.5));
  const meter=this.root.querySelector('[role="progressbar"]');
  if(value.percent===null)meter.removeAttribute('aria-valuenow');else meter.setAttribute('aria-valuenow',value.percent);
  meter.firstElementChild.style.width=(value.percent??0)+'%';
  const paused=['offline','waiting','retry'].includes(value.phase);
  this.root.querySelector('#lumenLoadEta').textContent=value.remainingSeconds!==null
   ?`Осталось ≈ ${value.remainingSeconds<60?value.remainingSeconds+' с':Math.ceil(value.remainingSeconds/60)+' мин'}`
   :paused?'Оценка на паузе':value.phase==='ready'?'Готово':value.phase==='decode'?'Подготовка…':'Оцениваем время…';
 }
 watchProgress(read){
  clearInterval(this.progressTimer);
  const paint=()=>this.progress(read());
  paint();this.progressTimer=setInterval(paint,500);
 }
 failure(retry){
  clearInterval(this.progressTimer);this.loading();this.root.dataset.phase='error';this.retry=retry;
  this.root.querySelector('.lumen-story-loading h2').textContent='Не удалось войти';
  this.root.querySelector('#lumenLoadEta').textContent='Можно повторить';
  this.root.querySelector('#lumenLoadPhase').textContent='Не удалось загрузить мир. Проверь соединение и попробуй ещё раз.';
  const button=this.root.querySelector('[data-story-action="retry"]');button.hidden=false;button.focus({preventScroll:true});
 }
 retrying(){this.root.querySelector('.lumen-story-loading h2').textContent='Подождите…';this.root.dataset.phase='loading';this.root.querySelector('[data-story-action="retry"]').hidden=true;this.retry=null;}
 cancel(){const resolve=this.resolve,onCancel=this.onCancel;this.resolve=null;this.close();if(resolve)resolve(false);else onCancel?.();}
 close(){
  cancelAnimationFrame(this.raf);clearInterval(this.progressTimer);this.root.hidden=true;this.inert?.forEach(([el,value])=>el.inert=value);this.inert=null;
  const resolve=this.resolve;this.resolve=null;resolve?.(false);this.previousFocus?.isConnected&&this.previousFocus.focus?.({preventScroll:true});
 }
}
