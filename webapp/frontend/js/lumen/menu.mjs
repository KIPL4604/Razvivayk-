import {assetHTML,assetURL,menuSceneURL} from './preload.mjs?v=last-beacon-1';
import {CHARACTERS,WEAPONS,BASE_WEAPON_IDS,HYBRIDS,ARTIFACTS,MAPS,weaponStats,weaponRarity,MAX_WEAPONS,MAX_ARTIFACTS} from './catalog.mjs';
import {mapAvailable,characterRequirement} from './economy.mjs';
import {TRAINING,trainingPrice} from './training.mjs';
export const MENU_PAGES=Object.freeze(['home','play','characters','weapons','training','settings']);
const labels={play:'Играть',characters:'Персонажи',weapons:'Оружие',training:'Прокачка',settings:'Настройки'};
export const MUSIC_WORLDS=Object.freeze(['garden','quarry','castle']);
const soundtrack=()=>`<section class="lumen-soundtrack" aria-labelledby="lumenMusicHeading">
  <h3 id="lumenMusicHeading">Музыка экспедиций</h3>
  <p>Послушай темы трёх миров. В бою музыка играет, когда включён звук.</p>
  <div class="lumen-track-list">${MUSIC_WORLDS.map(id=>`<button type="button" data-lumen-action="music-preview" data-lumen-value="${id}" aria-pressed="false"><span aria-hidden="true">▶</span>${MAPS[id].name}</button>`).join('')}</div>
  <p id="lumenMusicStatus" role="status"></p>
</section>`;
const number=n=>String(n).replace('.',',');
const bonus=(rank,t)=>`+${number(rank*t.step)}${t.unit.startsWith('%')?'':' '}${t.unit}`;
const portrait=(id,extra='')=>`<img class="lumen-character-portrait ${extra}" src="/static/assets/lumen/story-hero-${id}.png" width="192" height="256" alt="">`;
const heading=(eyebrow,title,description='')=>`<div class="lumen-menu-heading"><span class="lumen-menu-eyebrow">${eyebrow}</span><h2 id="lumenMenuHeading" tabindex="-1">${title}</h2>${description?`<p>${description}</p>`:''}</div>`;
function worldPicker({map,hero,character,meta,owned,canResume,menu}){
  const world=MAPS[map];
  const maps=Object.entries(MAPS).filter(([id])=>id!=='crater'||mapAvailable(meta,id));
  const goal=map==='crater'?'Уровень 40 · Зажги три фонаря и победи Матриарха':`Уровень ${world.goal}${map==='castle'?', ворота и Полый монарх':map==='quarry'?' и финальный бой':' и три стража'}`;
  return `
    <div class="lumen-world-layout" style="--picker-accent:${world.accent}">
      <div class="lumen-world-preview" data-map="${map}">
        <img src="/static/assets/lumen/story-world-${map}-small.webp" alt="">
        <div><h3>${world.name}</h3><p>${goal}</p></div>
      </div>
      <div class="lumen-world-options">
        <fieldset class="lumen-world-list">
          <legend class="sr-only">Миры</legend>
          ${maps.map(([id,item])=>{
            const available=mapAvailable(meta,id),cleared=meta.clearedMaps.includes(id);
            const status=id==='crater'?(meta.endings.length?`Глава II · Финалы ${meta.endings.length}/2`:'Глава II · Немая полоса'):available?(cleared?'Пройден':''):(id==='castle'?'Пройди Лунный карьер':'Пройди Биосад');
            return `<button type="button" data-lumen-action="map" data-lumen-value="${id}" aria-pressed="${map===id}" ${available?'':'disabled'} style="--world-color:${item.accent}">
              <i aria-hidden="true"></i><span>${item.name}${status?`<small>${status}</small>`:''}</span>
            </button>`;
          }).join('')}
        </fieldset>
        <div class="lumen-world-hero">${portrait(character)}<strong>${hero.name}</strong>${menu('characters','Сменить героя','class="lumen-inline-button"')}</div>
        <div class="lumen-departure">
          ${canResume?'<button class="lumen-secondary-button" type="button" data-lumen-action="resume">Продолжить экспедицию</button>':''}
          <button class="lumen-launch" type="button" data-lumen-action="start" ${owned?'':'disabled'}>${owned?(canResume?'Начать заново':'Зажечь маяк'):'Сначала открой героя'} <span aria-hidden="true">→</span></button>
          ${map==='crater'?meta.endings.map(ending=>`<button class="lumen-inline-button" type="button" data-lumen-action="ending" data-lumen-value="${ending}">Вспомнить: ${ending==='line'?'Следующий маяк':'Первое имя'}</button>`).join(''):''}
        </div>
      </div>
    </div>`;
}

function characterPicker({hero,character,meta,owned,icon,menu}){
  const requirement=characterRequirement(meta,character), missing=Math.max(0,hero.price-meta.coins);
  return `<div class="lumen-hero-picker">
    <article class="lumen-hero-selection" style="--hero-accent:${hero.accent}">
      <div class="lumen-hero-profile">
        ${portrait(character,'lumen-portrait-large')}
        <div><h3>${hero.name}</h3><p>${WEAPONS[hero.weapon].title}</p><small>${hero.hp+meta.training.vigor*2} здоровья</small></div>
      </div>
      ${owned?`<p class="lumen-hero-effect">${hero.story}</p>`:`
        <p class="lumen-hero-effect">${requirement.eligible?(missing?`Не хватает монет: ${missing}`:'Испытание выполнено'):`Найди оружие «${WEAPONS[hero.weapon].title}» и улучши до VIII за один забег. Рекорд: ${requirement.best} из ${requirement.target}.`}</p>`}
      ${owned?menu('play','В экспедицию <span aria-hidden="true">→</span>','class="lumen-launch"'):`
        <button class="lumen-buy" type="button" data-lumen-action="buy" data-lumen-value="${character}" ${missing||!requirement.eligible?'disabled':''}>
          Открыть за ${hero.price} ${icon('coin')}
        </button>`}
    </article>
    <fieldset class="lumen-roster"><legend class="sr-only">Выбор героя</legend>
      ${Object.entries(CHARACTERS).map(([id,item])=>{
        const isOwned=meta.unlocked.includes(id);
        return `<button type="button" data-lumen-action="character" data-lumen-value="${id}" aria-pressed="${character===id}" aria-label="${item.name}${isOwned?'':`, закрыт, ${item.price} монет`}" style="--hero-accent:${item.accent}">
          ${portrait(id)}<b>${item.name}</b>${isOwned?'':`<small>${item.price} ${icon('coin')}</small>`}
        </button>`;
      }).join('')}
    </fieldset>
  </div>`;
}

function arsenal({book,icon}){
  const tabs={weapons:'Оружие',hybrids:'Гибриды',artifacts:'Артефакты'};
  const row=({id,title,effect,color,detail,extra=''})=>`
    <article style="--weapon-color:${color}" ${extra}>
      ${icon(id)}<div><h3>${title}</h3><p>${effect}</p></div>${detail||''}
    </article>`;
  let rows;
  if(book==='hybrids'){
    rows=Object.entries(HYBRIDS).map(([id,hybrid])=>{
      const w=WEAPONS[id];
      return row({id,title:w.title,effect:w.verb,color:w.color,detail:`
        <small class="lumen-item-facts">${hybrid.requires.map(part=>`<span>${WEAPONS[part].short} VIII</span>`).join('')}</small>`});
    });
  }else if(book==='artifacts'){
    rows=Object.entries(ARTIFACTS).map(([id,item])=>row({id,title:item.title,effect:item.description,color:item.color}));
  }else{
    rows=BASE_WEAPON_IDS.map(id=>{
      const w=WEAPONS[id],rarity=weaponRarity(id);
      return row({id,title:w.title,effect:w.verb,color:rarity.color,
        extra:`data-rarity="${w.rarity}"`,detail:`<small class="lumen-item-facts">
          ${w.rarity==='common'?'':`<span class="lumen-item-rarity">${rarity.title}</span>`}
          <span>${number(weaponStats(id,1).damage)} урона</span>
        </small>`});
    });
  }
  return `<nav class="lumen-book-tabs" aria-label="Разделы арсенала">${Object.entries(tabs).map(([id,label])=>`<button type="button" data-lumen-action="book" data-lumen-value="${id}" aria-pressed="${book===id}">${label}</button>`).join('')}</nav>
    ${book==='hybrids'?'<p class="lumen-arsenal-note">Два оружия VIII сливаются в одно. Максимальная стадия гибрида — IV.</p>':book==='weapons'?'<p class="lumen-arsenal-note">Урон на I стадии</p>':''}
    <div class="lumen-library${book==='hybrids'?' lumen-library-hybrids':''}">${rows.join('')}</div>`;
}

export function renderMenu({page,book,character,map,record:r,icon}){
  const hero=CHARACTERS[character],meta=r.meta;
  const canResume=Boolean(r.run&&['playing','upgrade'].includes(r.run.status)),owned=meta.unlocked.includes(character);
  const menu=(id,title,extra='')=>`<button type="button" data-lumen-action="menu" data-lumen-value="${id}" ${extra}>${title}</button>`;
  const selection=page==='play'||page==='characters'||page==='weapons';
  let body='';
  if(page==='play')body=worldPicker({map,hero,character,meta,owned,canResume,menu});
  if(page==='characters')body=characterPicker({hero,character,meta,owned,icon,menu});
  if(page==='weapons')body=arsenal({book,icon});
  if(page==='training')body=`${heading('04 / РАБОТА У МАЯКА','Маленькие шаги','Трать монеты из сундуков на небольшие постоянные прибавки. Каждый ранг помогает понемногу.')}<p class="lumen-training-notice">${canResume?'Сохранённая экспедиция продолжится с прежними параметрами. ':''}Новые ранги действуют со следующего забега.</p><div class="lumen-training-list">${Object.entries(TRAINING).map(([id,t])=>{const rank=meta.training[id],price=trainingPrice(id,rank),missing=price===null?0:Math.max(0,price-meta.coins);return `<article style="--weapon-color:${t.color}" data-training="${id}"><div class="lumen-training-icon">${icon(t.icon)}</div><div class="lumen-training-copy"><div><h3>${t.title}</h3><span>${rank} / ${t.max}</span></div><p>${t.description}</p><b>${bonus(rank,t)}${price!==null?` <span>→ ${bonus(rank+1,t)}</span>`:''}</b><div class="lumen-rank-marks" aria-hidden="true">${Array.from({length:t.max},(_,i)=>`<i${i<rank?' class="filled"':''}></i>`).join('')}</div></div><div class="lumen-training-purchase"><button type="button" data-lumen-action="train" data-lumen-value="${id}" ${price===null||missing?'disabled':''} aria-label="${t.title}: ${price===null?'все ранги изучены':`изучить ранг ${rank+1} за ${price} монет`}">${price===null?'Изучено':`${icon('coin')} ${price}`}</button><small>${price===null?'Предел достигнут':missing?`Не хватает ${missing}`:`Ранг ${rank+1}`}</small></div></article>`;}).join('')}</div><p class="lumen-menu-save-note">Пределы: +10 здоровья, +5% урона, +2,5% скорости и +10 радиуса сбора. Улучшения забега и оружейные испытания сохраняют свои правила.</p>`;
  if(page==='settings')body=`${heading('05 / НАСТРОЙКА МАЯКА','Настройки','Сделай экспедицию удобной для себя.')}<div class="lumen-settings-list"><div><span><b>Звук</b><small>Музыка, удары и звуки наград</small></span><button type="button" data-lumen-action="sound" aria-pressed="${r.settings.sound}">${r.settings.sound?'Включён':'Выключен'}</button></div><div><label for="lumenVolume"><b>Громкость</b><small>Сохраняется между экспедициями</small></label><div class="lumen-volume"><input id="lumenVolume" type="range" min="0" max="100" step="5" value="${r.settings.volume}" aria-valuetext="${r.settings.volume}%"><output for="lumenVolume" id="lumenVolumeValue">${r.settings.volume}%</output></div></div></div>${soundtrack()}<div class="lumen-settings-list"><div><span><b>Полный экран</b><small>Использовать весь доступный экран</small></span><button type="button" data-lumen-action="fullscreen">Переключить</button></div></div><div class="lumen-theme-options"><button type="button" data-ui-theme="dark">Тёмная тема</button><button type="button" data-ui-theme="light">Светлая тема</button><button type="button" data-ui-motion data-motion-label>Эффекты интерфейса</button><button type="button" data-lumen-motion-toggle>Анимация заставки</button></div><div class="lumen-settings-notes"><h3>Управление</h3><p>На телефоне веди пальцем по полю. На клавиатуре — WASD или стрелки. Оружие атакует само. Escape / P открывает паузу.</p><h3>Анимации и сохранение</h3><p>Анимация заставки включена по умолчанию и отключается отдельно. Другие эффекты учитывают системную настройку уменьшения движения. Экспедиция, бойцы, монеты и прокачка сохраняются на этом устройстве.</p></div>${canResume?'<button class="lumen-secondary-button" type="button" data-lumen-action="resume">К сохранённой экспедиции <span>→</span></button>':''}`;
  const isHome=page==='home';
  const actions=MENU_PAGES.slice(1).map((id,index)=>menu(id,
    `<span class="sr-only">${labels[id]}</span>`,`style="--row: ${index}"`)).join('');
  const central=isHome?`<div class="lumen-title-screen">
    <h1 id="lumenTitle" class="lumen-title-brand"><span class="sr-only">Lumen: Последний маяк</span><img src="${assetURL('title/brand.webp')}" width="504" height="284" alt=""></h1>
    <nav class="lumen-title-nav" aria-label="Главное меню Люмена">
      <div class="lumen-main-actions" style="--action-art: url('${assetURL('title/actions.webp')}')">${actions}</div>
      ${canResume?'<button class="lumen-resume-link" type="button" data-lumen-action="resume">Продолжить экспедицию →</button>':''}
    </nav>
  </div>`:'';
  return assetHTML(`<div class="lumen-shell" data-page="${page}">
    <div class="lumen-title-frame" aria-hidden="true">
      <img class="lumen-menu-background" data-lumen-title-scene src="${menuSceneURL()}" width="1672" height="941" alt="">
      ${isHome?'<lumen-title-motion></lumen-title-motion>':''}
    </div>
    <div class="lumen-menu-top" ${isHome?'':'inert aria-hidden="true"'}>
      <button type="button" data-lumen-action="catalog">← К играм</button>
      <span class="lumen-wallet" aria-label="Монет: ${meta.coins}">${icon('coin')}<strong id="lumenWallet">${meta.coins}</strong></span>
    </div>
    ${central}
    ${isHome?'':`<div class="lumen-window-wrap"><section class="lumen-game-window${selection?' lumen-picker-window':''}" role="dialog" aria-modal="true" aria-labelledby="lumenMenuHeading" tabindex="-1" data-lumen-scroll><header class="lumen-window-toolbar">${selection?`<h2 id="lumenMenuHeading" tabindex="-1">${page==='play'?'Выбор мира':page==='weapons'?'Арсенал':labels[page]}</h2>`:`<span>${labels[page]}</span>`}${page==='characters'?`<span class="lumen-picker-balance" aria-label="Монет: ${meta.coins}">${icon('coin')} <b>${meta.coins}</b></span>`:''}<button type="button" data-lumen-action="menu" data-lumen-value="home" aria-label="Закрыть окно">×</button></header><div class="lumen-menu-content" id="lumenMenuContent" data-lumen-scroll>${body}</div></section></div>`}
  </div>`);
}
