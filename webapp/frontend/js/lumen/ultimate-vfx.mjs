import {ULTIMATE_DURATION,ULTIMATE_IMPACT,ULTIMATES} from './ultimate.mjs';
import {assetBytes} from './asset-cache.mjs';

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
const keeperArt=new Map(),keeperLoading=new Set();

export function warmUltimateArt(character){
  if(character!=='keeper')return;
  for(const [name,bytes,sha256] of keeperFiles){
    if(keeperArt.has(name)||keeperLoading.has(name))continue;
    keeperLoading.add(name);
    void assetBytes({file:`ultimate/keeper-${name}.webp`,bytes,sha256},undefined,{recover:true,priority:'low'})
      .then(async data=>{
        const src=URL.createObjectURL(new Blob([data],{type:'image/webp'}));
        try{
          const image=new Image();
          image.src=src;
          await image.decode();
          keeperArt.set(name,image);
        }finally{URL.revokeObjectURL(src);}
      })
      .catch(()=>{}) // Effects are optional for simulation and save recovery.
      .finally(()=>keeperLoading.delete(name));
  }
}

function paint(c,name,x,y,width,height,opacity,angle=0,anchorX=.5,anchorY=.5){
  const image=keeperArt.get(name);
  if(opacity<=0||!image)return;
  c.save();
  c.translate(x,y);
  c.rotate(angle);
  c.globalAlpha=clamp(opacity);
  c.imageSmoothingEnabled=true;
  c.drawImage(image,-width*anchorX,-height*anchorY,width,height);
  c.restore();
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
    const profile=ULTIMATES[scar.character],size=profile.range*r.zoom;
    if(x<-size||y<-size||x>r.canvas.width+size||y>r.canvas.height+size)continue;
    if(profile.style==='hammer'){
      paint(c,'scar',x,y,size*1.35,size*.85,.67,Math.sin(scar.aim)*.24);
    }
    else if(profile.width)stroke(c,crackPoints(x,y,scar.aim,size*.83,39),2.6*r.dpr,profile.color,.24);
    else{
      rim(c,x,y,size*.55,size*.3,'#211019',7*r.dpr,.65);
      rim(c,x,y,size*.55,size*.3,profile.color,r.dpr,.23);
    }
  }
  c.restore();
}

function polygon(c,x,y,radius,sides,angle,color,width,alpha){
  const points=Array.from({length:sides},(_,i)=>[x+Math.cos(angle+i*TAU/sides)*radius,y+Math.sin(angle+i*TAU/sides)*radius]);
  stroke(c,points,width,color,alpha,true);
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

function shape(c,style,x,y,aim,radius,color,amount,dpr){
  const double=(points,width=2)=>{stroke(c,points,width*dpr*3,color,amount*.22);stroke(c,points,width*dpr,'#fff2dc',amount*.82);};
  const around=(spread=1)=>rim(c,x,y,radius*spread,radius*.61*spread,color,3*dpr,amount*.74);
  if(style==='beam'||style==='lance'||style==='frost'||style==='fan'){
    const wings=style==='fan'?7:style==='lance'?3:1;
    for(let n=0;n<wings;n++){
      const bearing=aim+(n-(wings-1)/2)*(style==='fan'?.19:.08);
      const end=[x+Math.cos(bearing)*radius,y+Math.sin(bearing)*radius];
      double([[x,y],end],style==='lance'?4:style==='beam'?3:1.75);
      if(style==='frost')for(let i=1;i<=5;i++){
        const px=x+(end[0]-x)*i/6,py=y+(end[1]-y)*i/6;
        polygon(c,px,py,radius*.079,6,bearing,color,2*dpr,amount);
      }
    }
  }else if(style==='eruption'){
    around();around(.71);
    for(let n=0;n<9;n++){
      const a=n*TAU/9,px=x+Math.cos(a)*radius*.71,py=y+Math.sin(a)*radius*.45;
      double([[px-8*dpr,py],[px,py-radius*(.11+hash(n,14)*.29)],[px+7*dpr,py]],2);
    }
  }else if(style==='slashes'){
    for(const angle of [aim+.52,aim-.76])double([
      [x-Math.cos(angle)*radius,y-Math.sin(angle)*radius*.67],[x,y],[x+Math.cos(angle)*radius,y+Math.sin(angle)*radius*.67]
    ],3);
  }else if(style==='storm'){
    around(.85);
    for(let n=0;n<7;n++)double(crackPoints(x,y,aim+n*TAU/7,radius,n+8),2);
  }else if(style==='ricochet'){
    polygon(c,x,y,radius*.8,3,aim,color,4*dpr,amount);
    polygon(c,x,y,radius*.63,3,aim+.36,'#fff2bc',1.5*dpr,amount);
    polygon(c,x,y,radius*.44,6,aim,color,2*dpr,amount*.6);
  }else if(style==='bell'){
    for(const spread of [.48,.72,1])around(spread);
    for(let n=0;n<8;n++){
      const a=n*TAU/8,px=x+Math.cos(a)*radius*.72,py=y+Math.sin(a)*radius*.45;
      polygon(c,px,py,6*dpr,4,a,color,2*dpr,amount);
    }
  }else if(style==='meteor'){
    around(.83);
    for(let n=0;n<7;n++){
      const a=n*TAU/7,px=x+Math.cos(a)*radius*.76,py=y+Math.sin(a)*radius*.54;
      double([[px-radius*.21,py-radius*.49],[px,py]],2.5);
      rim(c,px,py,14*dpr,8*dpr,color,2*dpr,amount*.75);
    }
  }else if(style==='eclipse'){
    around();around(.62);
    polygon(c,x,y,radius*.65,12,aim,'#fff2bc',2*dpr,amount);
    for(let n=0;n<12;n++){
      const a=n*TAU/12;
      double([[x+Math.cos(a)*radius*.43,y+Math.sin(a)*radius*.30],[x+Math.cos(a)*radius,y+Math.sin(a)*radius*.72]],1);
    }
  }
}

export function drawUltimate(r,cinema){
  const {plan,t}=cinema,{profile,x,y,aim,character}=plan,c=r.ctx;
  const [px,py]=r.at(x,y);
  const reduced=r.media.matches||document.documentElement.dataset.menuMotion==='off';
  const build=clamp(t/ULTIMATE_IMPACT),after=clamp((t-ULTIMATE_IMPACT)/(ULTIMATE_DURATION-ULTIMATE_IMPACT));
  const radius=Math.min(profile.range*r.zoom,r.canvas.width*.80);
  const color=profile.color,dpr=r.dpr,wind=t<ULTIMATE_IMPACT,keeper=profile.style==='hammer';
  const jump=!reduced&&wind?Math.sin(Math.PI*build)*(keeper?108:58):0;
  c.save();c.fillStyle='#090713';c.globalAlpha=wind?.38*Math.sin(build*Math.PI*.85):.18*(1-after);
  c.fillRect(0,0,r.canvas.width,r.canvas.height);
  c.globalAlpha=1;
  if(!reduced){
    const border=Math.max(9*dpr,Math.min(r.canvas.height*.027,28*dpr))*(wind?Math.min(1,build*8):1-after);
    c.globalAlpha=.83;c.fillStyle='#0b0810';c.fillRect(0,0,r.canvas.width,border);c.fillRect(0,r.canvas.height-border,r.canvas.width,border);
  }
  if(wind){
    const focusY=py-jump*r.zoom-44*r.zoom;
    rim(c,px,py,radius*(.20+build*.55),radius*(.12+build*.27),color,2*dpr,.44+build*.19);
    if(!reduced&&!keeper){
      for(let n=0;n<3;n++)polygon(c,px,focusY,radius*(.20+build*.18+n*.065),4+n*2,t*(n%2?1.6:-1.6),color,dpr,.20+n*.1);
      trails(c,px,focusY,radius*(.78-build*.4),color,r.width<600?20:34,.5,dpr,true);
    }
    if(!keeper&&build>.48)shape(c,profile.style,px,py,aim,radius*(.30+build*.13),color,.27,dpr);
  }else{
    const spread=reduced?.88:.51+.49*Math.sqrt(after);
    const fade=(.98-.9*Math.max(0,after-.17))*(reduced?.65:1);
    aura(c,px,py,radius*(.45+after*.44),color,(1-after)*(reduced?.44:.97));
    if(keeper)drawKeeperImpact(c,px,py,radius,after,reduced);
    else shape(c,profile.style,px,py,aim,radius*spread,color,fade,dpr);
    if(!reduced&&!keeper){
      trails(c,px,py,radius*(.54+after*.76),color,r.width<600?30:48,1-after,dpr);
      rim(c,px,py,radius*(.42+after*.88),radius*(.18+after*.53),color,(1+3*(1-after))*dpr,(1-after)*.75);
    }
  }
  c.globalAlpha=1;
  r.actor(character,wind&&build<.42?'idle':'attack',x,y-jump,wind?128:103,t,wind?.45:ULTIMATE_IMPACT,Math.cos(aim)<0);
  if(keeper)drawKeeperHammer(c,r,px,py-jump*r.zoom,build,after,wind,reduced);
  c.restore();
}
