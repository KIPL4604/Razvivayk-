import {ULTIMATE_DURATION,ULTIMATE_IMPACT,ULTIMATES} from './ultimate.mjs';
import {assetBytes} from './asset-cache.mjs';
import {ultimateAtlases} from './ultimate-art-manifest.mjs';

const TAU=Math.PI*2;
const clamp=n=>Math.max(0,Math.min(1,n));
const hash=(n,salt=0)=>((Math.imul(n+salt*977,374761393)>>>0)%997)/997;
const keeperFiles=[
  ['hammer',53196,'b18edaf805e4a3619df042d6886dd1c5490b5f80d0e31f6fb698f52feb71886b'],
  ['bolt',53286,'e8b48f4349b91e53921a00b28deac560c2f025112d1bff4b71dae9572f911320'],
  ['wave',122620,'8b74dc157617e4dda0e2803ce884d2c3de8ba685e8f40102903b917fe323a98d'],
  ['shards',129564,'71c41099a61d1365772a32ce78735db8004f7e7c2b340306bb9a5198a711eb2b'],
  ['scar',61508,'3d2f6bb19f05b9f19f404df8ea70dd780018c7bce6e1645163a23dd94d5c4d10'],
];
let activeArt;

export function warmUltimateArt(character){
  const atlas=ultimateAtlases[character];
  const files=character==='keeper'?keeperFiles:atlas?[['atlas',atlas.bytes,atlas.sha256]]:[];
  if(activeArt?.character!==character)activeArt={character,images:new Map(),loading:new Set()};
  const art=activeArt;
  for(const [name,bytes,sha256] of files){
    if(art.images.has(name)||art.loading.has(name))continue;
    art.loading.add(name);
    const file=character==='keeper'?`ultimate/keeper-${name}.webp`:`ultimate/${character}.webp`;
    void assetBytes({file,bytes,sha256},undefined,{recover:true,priority:'low'})
      .then(async data=>{
        const src=URL.createObjectURL(new Blob([data],{type:'image/webp'}));
        try{
          const image=new Image();
          image.src=src;
          await image.decode();
          if(activeArt===art)art.images.set(name,image);
        }finally{URL.revokeObjectURL(src);}
      })
      .catch(()=>{}) // A stalled transfer leaves the readable gameplay cue available.
      .finally(()=>art.loading.delete(name));
  }
}

function paintImage(c,image,source,x,y,width,height,opacity,angle=0,anchorX=.5,anchorY=.5,flipX=false){
  if(opacity<=0||!image)return;
  c.save();
  c.translate(x,y);
  c.rotate(angle);
  if(flipX)c.scale(-1,1);
  c.globalAlpha=clamp(opacity);
  c.imageSmoothingEnabled=true;
  const destination=[-width*anchorX,-height*anchorY,width,height];
  if(source)c.drawImage(image,...source,...destination);
  else c.drawImage(image,...destination);
  c.restore();
}

function paint(c,name,...placement){
  paintImage(c,activeArt?.images.get(name),null,...placement);
}

function paintAtlas(c,character,layer,...placement){
  const frame=ultimateAtlases[character]?.frames[layer];
  const image=activeArt?.character===character&&activeArt.images.get('atlas');
  if(!frame||!image)return false;
  paintImage(c,image,frame,...placement);
  return true;
}

function stroke(c,points,width,color,alpha=1,closed=false){
  c.beginPath();c.moveTo(...points[0]);points.slice(1).forEach(p=>c.lineTo(...p));
  if(closed)c.closePath();
  c.lineWidth=width;c.strokeStyle=color;c.globalAlpha=alpha;c.stroke();
}

function rim(c,x,y,rx,ry,color,width,alpha){
  c.beginPath();c.ellipse(x,y,Math.max(1,rx),Math.max(1,ry),0,0,TAU);
  c.globalAlpha=alpha;c.strokeStyle=color;c.lineWidth=width;c.stroke();
}

function crackPoints(x,y,angle,length,salt){
  return Array.from({length:9},(_,i)=>{
    const along=length*i/8,offset=i&&i<8?(hash(i,salt)-.5)*length*.13:0;
    return [x+Math.cos(angle)*along-Math.sin(angle)*offset,y+Math.sin(angle)*along+Math.cos(angle)*offset];
  });
}

export function drawUltimateScars(r,scars){
  if(!scars?.length)return;
  const c=r.ctx;
  c.save();
  for(const scar of scars){
    const [x,y]=r.at(scar.x,scar.y);
    const profile=ULTIMATES[scar.character],size=(scar.range??profile.range)*r.zoom;
    if(x<-size||y<-size||x>r.canvas.width+size||y>r.canvas.height+size)continue;
    if(profile.style==='hammer'){
      paint(c,'scar',x,y,size*1.35,size*.85,.67,Math.sin(scar.aim)*.24);
      continue;
    }
    const direction=profile.width?scar.aim:Math.sin(scar.aim)*.20;
    const footprint=profile.width?size*.88:size*1.28;
    const thickness=profile.width?profile.width*r.zoom*.65:size*.78;
    if(paintAtlas(c,scar.character,'scar',x,y,footprint,thickness,.65,direction,profile.width?.04:.5))continue;
    if(profile.width)stroke(c,crackPoints(x,y,scar.aim,size*.83,39),2.6*r.dpr,profile.color,.24);
    else rim(c,x,y,size*.55,size*.3,profile.color,r.dpr,.34);

  }
  c.restore();
}

function trails(c,x,y,radius,color,amount,life,dpr,vertical=false){
  for(let n=0;n<amount;n++){
    const a=TAU*(n/amount+hash(n,4)*.06);
    const distance=(.22+hash(n,19)*.78)*radius;
    const dx=Math.cos(a)*distance,dy=Math.sin(a)*distance*(vertical?1:.58);
    const alpha=clamp(life*(.3+hash(n,23)*.7));
    stroke(c,[[x+dx*.84,y+dy*.84],[x+dx,y+dy]],(1+hash(n,9)*2)*dpr,n%5?color:'#fff6d5',alpha);
  }
}

function aura(c,x,y,radius,color,strength){
  if(radius<1)return;
  const glow=c.createRadialGradient(x,y,0,x,y,radius);
  glow.addColorStop(0,'#fff2bbbd');glow.addColorStop(.21,color+'90');
  glow.addColorStop(.53,color+'28');glow.addColorStop(1,color+'00');
  c.globalAlpha=strength;c.fillStyle=glow;c.fillRect(x-radius,y-radius,radius*2,radius*2);
}

function drawKeeperImpact(c,x,y,radius,phase,reduced){
  const fade=1-phase;
  const span=radius*(reduced?1.52:1.04+.72*Math.sqrt(phase));
  paint(c,'wave',x,y,span,span*.57,fade*(reduced?.65:1),0,.5,.56);
  if(!reduced){
    const spread=radius*(.75+phase*.85);
    paint(c,'shards',x,y-spread*.19,spread,spread*.89,fade*fade,.14+phase*.16);
  }
  paint(c,'scar',x,y,radius*1.35,radius*.85,fade*.84);
}

function drawKeeperHammer(c,r,x,y,build,after,wind,reduced){
  const reveal=clamp((build-.19)/.23);
  const height=Math.min(r.canvas.width*.44,Math.max(122*r.dpr,206*r.zoom))*(.79+.21*reveal);
  const gripX=x+14*r.dpr;
  const gripY=y-Math.max(17*r.dpr,38*r.zoom);
  const swing=clamp((build-.74)/.26);
  const angle=reduced?.28:wind?-.46-swing*swing*1.21:-1.67+after*.90;
  if(wind&&!reduced){
    const flare=clamp((build-.32)/.12)*(1-clamp((build-.70)/.16));
    const headX=gripX+Math.sin(angle)*height*.56;
    const headY=gripY-Math.cos(angle)*height*.56;
    const boltHeight=Math.max(102*r.dpr,headY+24*r.dpr);
    paint(c,'bolt',headX,headY,boltHeight*.50,boltHeight,flare,0,.54,.93);
  }
  paint(c,'hammer',gripX,gripY,height*.64,height,wind?reveal:1-after*3.1,angle,.51,.73);
}

// Pose, charge envelope and arc are tuned to the weight of the weapon.
const casting={
  scout:{jump:36,tilt:.24,grip:-.27,height:.91,charge:.66},
  alchemist:{jump:52,tilt:-.83,grip:.23,height:.79,charge:.79},
  ranger:{jump:27,tilt:.65,grip:.26,height:.93,charge:.58},
  duelist:{jump:78,tilt:-.73,grip:.27,height:1.04,charge:.69},
  stormcaller:{jump:44,tilt:-.25,grip:.24,height:1.18,charge:.85},
  artificer:{jump:36,tilt:.53,grip:.30,height:.86,charge:.84,spin:2.1},
  sentinel:{jump:39,tilt:1.0,grip:.29,height:1.14,charge:.68},
  tinkerer:{jump:25,tilt:-.45,grip:.28,height:.84,charge:.64},
  cantor:{jump:19,tilt:.13,grip:.23,height:.99,charge:.89},
  astronomer:{jump:82,tilt:.30,grip:-.27,height:.92,charge:1.08,spin:.75},
  heliarch:{jump:63,tilt:-.19,grip:.20,height:1.12,charge:1.02},
};

function atlasAspect(character,frame){
  const [, ,width,height]=ultimateAtlases[character].frames[frame];
  return width/height;
}

function drawHeroFocus(r,character,x,y,aim,build,after,wind,reduced,layer){
  const cast=casting[character],c=r.ctx;
  if(!cast||!ultimateAtlases[character])return;
  const facing=Math.cos(aim)<0?-1:1;
  const entry=clamp((build-.09)/.25),snap=clamp((build-.73)/.27),settle=wind?0:after;
  const size=Math.min(r.canvas.width*.35,Math.max(108*r.dpr,170*r.zoom));
  const gx=x+facing*size*cast.grip,gy=y-size*.25;
  const angle=reduced?0:facing*(cast.tilt+snap*.49-settle*.75)+(cast.spin||0)*snap;
  if(layer==='charge'){
    if(!wind)return;
    const strength=entry*(1-snap*.42);
    const width=size*cast.charge*(.48+build*.73);
    const height=width/atlasAspect(character,'charge');
    paintAtlas(c,character,'charge',gx,gy-size*.40,width,height,strength*(reduced?.65:.84),reduced?0:(build-.50)*.29);
  }else{
    const height=size*cast.height*(.77+.23*entry),width=height*atlasAspect(character,'weapon');
    paintAtlas(c,character,'weapon',gx,gy,width,height,wind?entry:1-after*3.1,angle,.51,.73,facing<0);
  }
}

function drawHeroImpact(r,plan,x,y,radius,phase,reduced){
  const {character,profile,aim}=plan,c=r.ctx;
  const directional=profile.width>0;
  const progress=Math.sqrt(phase);
  const alpha=(1-clamp((phase-.08)/.92))*(reduced?.72:1);
  const meteor=profile.style==='meteor';
  const reach=directional?radius*(.86+.14*progress):radius*(reduced?1.54:1.23+.46*progress)*(meteor?1.12:1);
  const height=directional?Math.min(profile.width*r.zoom*1.26,reach*.8):reach*(meteor?.81:.64);
  const lift=meteor&&!reduced?height*.32*(1-progress):0;
  const angle=directional?aim:profile.style==='slashes'?aim*.48:Math.sin(aim)*.16;
  if(paintAtlas(c,character,'impact',x,y-lift,reach,height,alpha,angle,directional?.045:.5)){
    if(!reduced&&['slashes','ricochet','bell','storm'].includes(profile.style)){
      const echo=reach*(1.08+phase*.18);
      paintAtlas(c,character,'impact',x,y,echo,height*1.16,alpha*phase*.37,angle+(profile.style==='slashes'?.14:0));
    }
  }else if(directional){
    stroke(c,[[x,y],[x+Math.cos(aim)*reach,y+Math.sin(aim)*reach]],3*r.dpr,profile.color,alpha);
  }else rim(c,x,y,reach*.50,height*.50,profile.color,2*r.dpr,alpha);
}

export function drawUltimate(r,cinema){
  const {plan,t}=cinema,{profile,x,y,aim,character}=plan,c=r.ctx;
  const [px,py]=r.at(x,y);
  const [impactX,impactY]=r.at(plan.impactX,plan.impactY);
  const reduced=r.media.matches||document.documentElement.dataset.menuMotion==='off';
  const build=clamp(t/ULTIMATE_IMPACT),after=clamp((t-ULTIMATE_IMPACT)/(ULTIMATE_DURATION-ULTIMATE_IMPACT));
  const radius=Math.min(plan.effectRange*r.zoom,r.canvas.width*.80);
  const color=profile.color,dpr=r.dpr,wind=t<ULTIMATE_IMPACT,keeper=profile.style==='hammer';
  const jump=!reduced&&wind?Math.sin(Math.PI*build)*(keeper?108:casting[character]?.jump||0):0;
  c.save();c.fillStyle='#090713';c.globalAlpha=wind?.38*Math.sin(build*Math.PI*.85):.18*(1-after);
  c.fillRect(0,0,r.canvas.width,r.canvas.height);
  c.globalAlpha=1;
  if(!reduced){
    const border=Math.max(9*dpr,Math.min(r.canvas.height*.027,28*dpr))*(wind?Math.min(1,build*8):1-after);
    c.globalAlpha=.83;c.fillStyle='#0b0810';c.fillRect(0,0,r.canvas.width,border);c.fillRect(0,r.canvas.height-border,r.canvas.width,border);
  }
  if(wind){
    if(keeper||!profile.width){
      rim(c,impactX,impactY,radius*(.20+build*.55),radius*(.12+build*.27),color,2*dpr,keeper?.44+build*.19:.30);
    }else{
      const line=radius*(.17+.54*build);
      stroke(c,[[px,py],[px+Math.cos(aim)*line,py+Math.sin(aim)*line]],1.25*dpr,color,build*.35);
    }
    if(!keeper)drawHeroFocus(r,character,px,py-jump*r.zoom,aim,build,after,wind,reduced,'charge');
  }else{
    aura(c,impactX,impactY,radius*(.45+after*.44),color,(1-after)*(reduced?.30:keeper?.97:.58));
    if(keeper)drawKeeperImpact(c,impactX,impactY,radius,after,reduced);
    else drawHeroImpact(r,plan,impactX,impactY,radius,after,reduced);
    if(!reduced&&!keeper&&!profile.width)trails(c,impactX,impactY,radius*(.54+after*.76),color,r.width<600?12:20,(1-after)*.55,dpr);
  }
  const leap=keeper&&!reduced?(wind?clamp((build-.44)/.56)**2:1-clamp(after/.72)):0;
  const heroX=x+(plan.impactX-x)*leap,heroY=y+(plan.impactY-y)*leap-jump;
  c.globalAlpha=1;
  r.actor(character,wind&&build<.42?'idle':'attack',heroX,heroY,wind?128:103,t,wind?.45:ULTIMATE_IMPACT,Math.cos(aim)<0);
  if(keeper){
    const [hammerX,hammerY]=reduced&&!wind?[impactX,impactY]:r.at(heroX,heroY);
    drawKeeperHammer(c,r,hammerX,hammerY,build,after,wind,reduced);
  }else drawHeroFocus(r,character,px,py-jump*r.zoom,aim,build,after,wind,reduced,'weapon');
  c.restore();
}
