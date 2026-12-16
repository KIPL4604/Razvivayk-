import {CHARACTERS,HYBRIDS,MAPS,weaponStats} from './catalog.mjs';
import {BOSS_VARIANTS} from './bosses.mjs';

export const ULTIMATE_MAX=100;
export const ULTIMATE_DURATION=1.72;
export const ULTIMATE_IMPACT=.93;

const profiles={
  scout:['Последний луч','beam',410,110,'#ffc177','Фонарь, покажи им дорогу. Даже если для этого придётся прожечь стену!'],
  keeper:['Удар падающей звезды','hammer',405,0,'#f8bc6f','ТЫ НЕ ПОСМЕЕШЬ! Я ВЫВЕДУ ИХ ОТСЮДА. ДАЖЕ ЕСЛИ ПРИДЁТСЯ РАСКОЛОТЬ ВЕСЬ ЗАМОК!'],
  alchemist:['Красный котёл','eruption',365,0,'#ff8368','В этой колбе — весь огонь, который вы отняли. Теперь отойдите!'],
  ranger:['Белая стрела','frost',510,156,'#a4f5ff','Слышите лёд под ногами? Следующий шаг будет последним.'],
  duelist:['Лунный разрез','slashes',355,0,'#c7c9ff','Два взмаха. Первый — по вашим цепям. Второй, если не отпустите.'],
  stormcaller:['Небо на короткой цепи','storm',450,0,'#ffe58f','Вы заперли двери. А про небо забыли!'],
  artificer:['Сломанный контур','ricochet',385,0,'#79ebcb','Три рикошета. Первый — в пол, второй — в стену. Третий вы уже слышите.'],
  sentinel:['Сквозь бастион','lance',540,125,'#aedcff','Встаньте по одному или всем строем. Я всё равно пройду.'],
  tinkerer:['Веер искр','fan',430,210,'#ffc590','Я собрал это из ваших замков. Хотите посмотреть, что теперь открывает ключ?'],
  cantor:['Последний набат','bell',430,0,'#83deef','Запомните этот звон. Его услышит каждый, кого вы держите внизу.'],
  astronomer:['Обвал созвездия','meteor',420,0,'#ddaaff','Смотрите вверх. По одной звезде на каждое ваше обещание.'],
  heliarch:['Раскол затмения','eclipse',445,0,'#ffdc76','Держите глаза открытыми! Сейчас вы увидите солнце, которое пытались погасить.'],
};

export const ULTIMATES=Object.freeze(Object.fromEntries(Object.entries(profiles).map(([id,[name,style,range,width,color,cry]])=>
  [id,Object.freeze({name,style,range,width,color,cry})])));

export const newUltimate=()=>({charge:0,casts:0,scars:[]});
export const chargeUltimate=(state,seconds)=>{state.ultimate.charge=Math.min(ULTIMATE_MAX,state.ultimate.charge+seconds*3);};
const vulnerable=enemy=>enemy.hp>0&&enemy.kind!=='arena-tick';
export function ultimateReady(state){
  return state?.status==='playing'&&state.ultimate.charge>=ULTIMATE_MAX&&(!state.arena||state.arena.phase==='fighting');
}

function distanceSquared(a,b){return (a.x-b.x)**2+(a.y-b.y)**2;}
const priority=enemy=>enemy.kind==='arena-boss'?3:enemy.kind==='guardian'?2:enemy.elite?1:0;

export function planUltimate(state){
  if(!ultimateReady(state))return null;
  const {character,player}=state,profile=ULTIMATES[character];
  const threats=state.enemies.filter(vulnerable);
  const candidates=threats.filter(enemy=>distanceSquared(enemy,player)<=(profile.range+(enemy.radius??0))**2);
  const plan={x:player.x,y:player.y,aim:Math.atan2(player.facingY,player.facingX),character,profile,
    impactX:player.x,impactY:player.y,effectRange:profile.range};
  const aimAt=enemy=>({...plan,aim:Math.atan2(enemy.y-player.y,enemy.x-player.x),
    targetId:enemy.id,...(profile.width?{}:{impactX:enemy.x,impactY:enemy.y,effectRange:Math.round(profile.range*.72)})});
  const byStrength=(a,b)=>priority(b)-priority(a)||(b.maxHp??b.hp)-(a.maxHp??a.hp)||
    b.hp-a.hp||distanceSquared(a,player)-distanceSquared(b,player)||a.id-b.id;
  const enemies=candidates.filter(enemy=>enemy.kind!=='castle-door').sort(byStrength);
  let target=enemies[0]??candidates[0];
  // Bosses and elites get the focus. For ordinary enemies, seek the largest group the strike can reach.
  if(enemies.length>1&&!priority(target)){
    let bestCount=0;
    const group=profile.width?enemies:threats.filter(enemy=>enemy.kind!=='castle-door');
    for(const enemy of enemies){
      const aimed=aimAt(enemy);
      const count=group.reduce((total,mob)=>total+Number(insideUltimate(aimed,mob)),0);
      if(count>bestCount){target=enemy;bestCount=count;}
    }
  }
  const witness=target&&target.kind!=='castle-door'?target:threats
    .filter(enemy=>enemy.kind!=='castle-door'&&distanceSquared(enemy,player)<580**2)
    .sort((a,b)=>distanceSquared(a,player)-distanceSquared(b,player)||a.id-b.id)[0];
  return {...(target?aimAt(target):plan),witness};
}

export function insideUltimate(plan,target){
  const extra=target.radius??0;
  if(!plan.profile.width){
    const dx=target.x-plan.impactX,dy=target.y-plan.impactY;
    return dx*dx+dy*dy<=(plan.effectRange+extra)**2;
  }
  const dx=target.x-plan.x,dy=target.y-plan.y;
  if(dx*dx+dy*dy>(plan.effectRange+extra)**2)return false;
  const x=Math.cos(plan.aim),y=Math.sin(plan.aim),along=dx*x+dy*y;
  const width=plan.profile.style==='fan'?Math.max(28,along/plan.effectRange*plan.profile.width):plan.profile.width*.5;
  return along>=-extra-18&&Math.abs(dx*y-dy*x)<=width+extra;
}

export function ultimateDamage(state){
  const id=CHARACTERS[state.character].weapon;
  const fused=Object.entries(HYBRIDS).some(([weapon,recipe])=>state.upgrades[weapon]&&recipe.requires.includes(id));
  const rank=state.upgrades[id]??(fused?8:1);
  return weaponStats(id,rank).damage*4;
}

export function restoreUltimate(value){
  if(value===undefined)return newUltimate();
  const bounded=(n,min,max)=>Number.isFinite(n)&&n>=min&&n<=max;
  if(!value||!bounded(value.charge,0,ULTIMATE_MAX)||!Number.isInteger(value.casts)||!bounded(value.casts,0,1e6)||
    !Array.isArray(value.scars)||value.scars.length>4)return null;
  if(value.scars.some(s=>!s||!Object.hasOwn(ULTIMATES,s.character)||!bounded(s.x,-1e7,1e7)||!bounded(s.y,-1e7,1e7)||!bounded(s.aim,-Math.PI,Math.PI)||
    s.range!==undefined&&!bounded(s.range,1,ULTIMATES[s.character].range)))return null;
  return {charge:value.charge,casts:value.casts,scars:value.scars.map(s=>({x:s.x,y:s.y,aim:s.aim,character:s.character,...(s.range===undefined?{}:{range:s.range})}))};
}

const mobs={
  'palace-guard':['Дворцовый страж','castle-guard','Подожди! Мы держим ворота по присяге. Мы служим Монарху…'],
  'wax-servant':['Восковой слуга','castle-wax','Пожалуйста, потише. Нам велели служить ему, пока горит хотя бы одна свеча.'],
  'paper-moth':['Книжный мотылёк','castle-moth','Крылья… Почему вдруг так светло? Монарх велел не выпускать никого!'],
};
const say=(speaker,text,emotion)=>({speaker,text,emotion});
export function ultimateScene(state,plan){
  const witness=plan.witness;
  const boss=BOSS_VARIANTS[witness?.bossType];
  const mob=mobs[witness?.kind];
  const speaker=boss?.name??mob?.[0]??(witness?'Существо':'');
  const portrait=boss?.sprite??mob?.[1]??(witness?.kind||'');
  const reply=boss?'Опусти оружие. Ты ведь видишь, что случается с теми, кто здесь не кланяется.':mob?.[2]??'Назад! Откуда у твоего маяка столько света?';
  const castle=state.map==='castle';
  const lines=[
    say('hero',castle?'Я слышу их за дверью. Ключи у вас.':'Свет вернулся. Ещё миг — и дорога будет открыта.','resolve'),
    ...(speaker?[say(speaker,reply,'shock')]:[]),
    say('hero',castle?'Клятва — это обещание. А вы держите людей под замком. Отойдите от прохода.':'Мне нужна дорога. Уйдите с неё, пока ещё можете.','resolve'),
    ...(speaker?[say(speaker,boss?'За мной стоит весь этот зал. Ты ударишь — и он рухнет на вас обоих.':castle?'Уговор был простой: выполняй приказ, и тебя оставят в живых. Если мы отойдём, нас накажут.':'Остановись… Уже не слышно ветра. Что ты сделал?','fear')]:[]),
    say('hero',castle?'За вас тоже никто не выйдет, пока он держит ключи. Я открою эту дверь. Для всех.':'Пора возвращаться домой.','resolve'),
    say('hero',plan.profile.cry,'anger'),
  ];
  return {id:'ultimate',kind:'ultimate',map:state.map,world:MAPS[state.map].name,title:plan.profile.name,
    bossName:speaker,portrait,silhouette:false,accent:plan.profile.color,
    lines:state.ultimate.casts?lines.filter((line,i)=>i===1||i===lines.length-1):lines};
}
