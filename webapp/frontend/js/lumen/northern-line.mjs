// The three lamps of the White Caravan are an optional, diegetic objective.
// They never consume combat RNG, entity IDs, weapon slots or currency.
const LEGS = [
  {level:1,  x:156,  y:-32,  ringX:-170, ringY:98},
  {level:12, x:-163, y:66,   ringX:0,    ringY:-196},
  {level:25, x:94,   y:-164, ringX:170,  ringY:98},
];
export const LAMP_COUNT = LEGS.length;
export const LAMP_RADIUS = 42;

export function restoreLine(value,level){
  if(!value||typeof value!=='object'||Array.isArray(value)||
     !Number.isInteger(value.lit)||value.lit<0||value.lit>LAMP_COUNT||
     (value.lit>0&&level<LEGS[value.lit-1].level))return null;
  const {lit,target}=value;
  if(target===null)return {lit,target:null};
  if(!target||typeof target!=='object'||Array.isArray(target)||lit===LAMP_COUNT||
     level<LEGS[lit].level||![target.x,target.y].every(n=>Number.isFinite(n)&&Math.abs(n)<=1e7))return null;
  return {lit,target:{x:target.x,y:target.y}};
}

// An unlit relay left kilometres behind is still reachable at the ring.
// Three points at radius 196 stay clear of both the boss and the lethal rim.
export function lampPosition({north,arena}){
  const leg=LEGS[north?.lit];
  if(!leg)return null;
  return arena?{x:arena.x+leg.ringX,y:arena.y+leg.ringY}:north.target;
}

export function tendLine(state){
  const {north,arena,player}=state,leg=LEGS[north.lit];
  if(!leg||state.level<leg.level||arena&&arena.phase!=='fighting'&&arena.phase!=='reward')return;
  if(arena)north.target=null;
  else if(!north.target)north.target={x:player.x+leg.x,y:player.y+leg.y};
  const lamp=lampPosition(state);
  if(Math.hypot(player.x-lamp.x,player.y-lamp.y)>LAMP_RADIUS)return;
  north.lit++;
  north.target=null;
  return lamp;
}

export function linePrompt(state){
  const {north,arena}=state;
  if(!north)return '';
  if(north.lit===LAMP_COUNT)return arena?.phase==='reward'?'ПУТЬ ОТКРЫТ · ЗАБЕРИ СУНДУК':'';
  if(arena?.phase==='reward')return 'ФОНАРЬ ИЛИ СУНДУК · ВЫБЕРИ ФИНАЛ';
  if(arena?.phase==='fighting')return 'ПОДОЙДИ К БЕЛОМУ ФОНАРЮ';
  if(!arena&&north.target)return 'ЗАЖГИ БЕЛЫЙ ФОНАРЬ · ПОДОЙДИ БЛИЖЕ';
  return '';
}

export function lineGoal({lit}){
  return `Фонари ${lit}/${LAMP_COUNT}`;
}
