import {createRun, startLevel, STAGES, step, DT} from './operation.mjs';
import {createPainter, drawReward} from './skyline.mjs';
import * as sound from './audio.js';

const $ = id => document.getElementById(id);
const embedded = window.parent !== window;
const canvas=$('gameCanvas');
const paint=createPainter(canvas);
const game=createRun();
const held=new Set();
const sfx={jump:sound.playJump, piece:sound.playGem, fire:sound.playStomp, hit:sound.playDie, clear:sound.playPowerup, won:sound.playLevelComplete};
const title=$('heading').cloneNode(true);
const intro=$('story').textContent;
const bestKey='teramont.pixelHop.colander.v1';
let best=0;
try {
  const saved=JSON.parse(localStorage.getItem(bestKey));
  if (Number.isSafeInteger(saved?.best) && saved.best>0) best=saved.best;
  if (saved?.mute) sound.toggleMute();
} catch { /* Offline / restricted storage must not block play. */ }
function save() {
  try {localStorage.setItem(bestKey,JSON.stringify({best,mute:sound.isMuted()}));} catch { /* Session only. */ }
}

let phase='title', jump=false, frameTime=0, prev=0, acc=0;
const notify = type => {
  if (embedded) window.parent.postMessage({
    source:'teramont-pixel-hop', type, phase, muted:sound.isMuted()
  },location.origin);
};
const isLive=()=>phase==='play'||phase==='catch';
function resetInput() {
  held.clear();
  jump=false;
}
function show(next) {
  phase=next;
  document.body.dataset.phase=phase;
  resetInput();
  const live=isLive();
  $('sheet').hidden=live;
  $('hud').hidden=!live;
  $('classic').hidden=phase!=='title';
  $('menu').hidden=phase==='title';
  $('controls').hidden=embedded||!live||!matchMedia('(pointer:coarse)').matches;
  if (live) {
    canvas.focus({preventScroll:true});
  } else {
    const stage=STAGES[game.zone];
    $('reward').hidden=!['clear','won'].includes(phase);
    if (!$('reward').hidden) drawReward($('reward'),game.zone+1,phase==='won');
    const dialogs={
      paused: ['Пауза', stage.name, 'Прыгай дважды, чтобы забраться выше. Красная полоса предупреждает о залпе.', 'Продолжить'],
      clear: ['Деталь '+(game.zone+1)+' из 3', stage.reward, 'Дальше: '+STAGES[game.zone+1]?.name+'. На новом этапе снова три жизни.', 'Дальше'],
      lost: ['Эфир прерван', 'Весь в соусе', 'Попробуй ещё раз. Готовые детали и очки за прошлые этапы сохранятся.', 'Повторить'],
      won: ['Эфир спасён', 'Ужин готов!', 'Папич собрал дуршлаг. Кот процедил лапшу и поймал все три помидора к ужину.', 'Ещё раз']
    };
    if (phase==='title') {
      $('heading').replaceChildren(...title.cloneNode(true).childNodes);
      $('kicker').textContent='ПАПИЧ В ЭФИРЕ';
      $('story').textContent=intro;
      $('action').textContent='Играть';
    } else {
      const [tag,headline,text,action]=dialogs[phase];
      $('heading').textContent=headline;
      $('kicker').textContent=tag.toUpperCase();
      $('story').textContent=phase==='paused'&&game.phase==='catch'
        ? 'Лови помидоры под зелёной полосой. Нужно поймать три.' : text;
      $('action').textContent=action;
    }
    if (phase==='won' && game.score>best) { best=game.score; save(); }
    const record = best ? 'Рекорд: '+best : '';
    $('record').textContent=phase==='title'?record:['Очки: '+game.score,record].filter(Boolean).join(' · ');
    $('record').hidden=!$('record').textContent;
  }
  notify('state');
}

function action(){
  switch(phase) {
    case 'paused': break;
    case 'clear': startLevel(game, game.zone+1,game.score); break;
    case 'lost': startLevel(game, game.zone,game.banked); break;
    case 'title': case 'won': startLevel(game,0,0); break;
    default: return;
  }
  show(game.phase);
}
$('action').addEventListener('click',action);
$('menu').addEventListener('click',()=>{startLevel(game,0,0);show('title');});
$('classic').addEventListener('click',event=>{
  // Do not insert another history entry in the host Mini App.
  event.preventDefault();
  location.replace($('classic').href);
});

function setKey(code, down) {
  if (!down) {held.delete(code);return;}
  if (held.has(code)) return;
  held.add(code);
  if (code==='KeyM') {
    sound.toggleMute(); save(); notify('state');
  } else if (code==='KeyP'||code==='Escape') {
    if(isLive())show('paused');
    else if(phase==='paused')action();
  } else if (['Space','ArrowUp','KeyW','Enter'].includes(code)) {
    if (!isLive()) action();
    else if(code!=='Enter')jump=true;
  }
}
window.addEventListener('keydown',e=>{
  if (e.altKey||e.ctrlKey||e.metaKey) return;
  if (e.target.closest?.('button,a') && ['Enter','Space'].includes(e.code))return;
  if (['ArrowLeft','ArrowRight','ArrowUp','Space','Enter'].includes(e.code))e.preventDefault();
  if (!e.repeat) setKey(e.code,true);
});
window.addEventListener('keyup', e=>setKey(e.code,false));
window.addEventListener('blur',resetInput);
document.addEventListener('visibilitychange',()=>{
  if (document.hidden && isLive()) show('paused');
  prev=0; acc=0;
});
for(const button of document.querySelectorAll('[data-key]')){
  button.addEventListener('pointerdown',e=>{
    e.preventDefault();button.setPointerCapture(e.pointerId);setKey(button.dataset.key,true);
  });
  for (const type of ['pointerup','pointercancel','lostpointercapture'])
    button.addEventListener(type,()=>setKey(button.dataset.key,false));
}
function updateText(id,text) {
  if ($(id).textContent!==text) $(id).textContent=text;
}
function hud() {
  const count=game.parts.filter(p=>p.found).length;
  updateText('health','♥'.repeat(game.hearts)+'♡'.repeat(3-game.hearts));
  const healthLabel='Жизни: '+game.hearts;
  if ($('health').getAttribute('aria-label')!==healthLabel) $('health').setAttribute('aria-label',healthLabel);
  updateText('stage',phase==='catch'?'Дуршлаг в сборе':(game.zone+1)+'/3  '+STAGES[game.zone].name);
  updateText('score',String(game.score).padStart(5,'0'));
  updateText('goal',phase==='catch'?'Лови помидоры: '+game.caught+'/3'
    :['Обод','Сетка','Ручки'][game.zone]+': '+count+'/'+game.parts.length);
  const tip=phase==='catch'?'Встань под зелёную полосу'
    :game.streak>0&&game.chain>1?'Серия ×'+game.chain+'   +'+game.chain*100
    :game.time<6?['Два прыжка подряд поднимут тебя выше','Уходи от красной полосы','Берегись двойных залпов'][game.zone]:'';
  updateText('tip',tip);
}

function loop(now) {
  const dt=prev?Math.min(.1,(now-prev)/1000):0;
  prev=now;
  if(phase==='title'||isLive())frameTime+=dt;
  if (isLive()) {
    acc+=dt;
    const effects=[];
    while (acc>=DT&&isLive()) {
      const dir=Number(held.has('ArrowRight')||held.has('KeyD'))-Number(held.has('ArrowLeft')||held.has('KeyA'));
      step(game,{dir,jump}); jump=false;
      for(const event of game.events) {
        effects.push(event);
        try { sfx[event.kind]?.(); } catch { /* Muted device or WebAudio unavailable. */ }
      }
      if(phase!==game.phase)show(game.phase);
      acc-=DT;
    }
    game.events=effects;
    hud();
  } else { acc=0; game.events.length=0; }
  paint(game,phase,frameTime,phase==='paused'?0:dt);
  requestAnimationFrame(loop);
}
show('title');
notify('ready');
requestAnimationFrame(loop);
