import {ULTIMATE_DURATION,ULTIMATE_IMPACT,ULTIMATES} from './ultimate.mjs';

const TAU=Math.PI*2;
const clamp=n=>Math.max(0,Math.min(1,n));
const hash=(n,salt=0)=>((Math.imul(n+salt*977,374761393)>>>0)%997)/997;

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

function fault(c,x,y,angle,length,color,alpha,weight=1){
  for(let n=0;n<4;n++){
    const a=angle+n*TAU/4+(hash(n,3)-.5)*.51;
    const main=crackPoints(x,y,a,length*(.63+hash(n,31)*.37),n+3);
    const spur=crackPoints(...main[4],a+(n%2?-.69:.74),length*.34,14+n);
    stroke(c,main,7*weight,'#1c0c13',alpha);
    stroke(c,main,2*weight,color,alpha);
    stroke(c,spur,3*weight,'#22121b',alpha);
    stroke(c,spur,weight,color,alpha*.67);
  }
}

export function drawUltimateScars(r,scars){
  if(!scars?.length)return;
  const c=r.ctx;
  c.save();
  for(const scar of scars){
    const [x,y]=r.at(scar.x,scar.y);
    const profile=ULTIMATES[scar.character],size=profile.range*r.zoom;
    if(x<-size||y<-size||x>r.canvas.width+size||y>r.canvas.height+size)continue;
    if(profile.style==='hammer')fault(c,x,y,scar.aim,size*.76,'#ad5240',.85,r.dpr);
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

function hammer(c,x,y,size,angle,color){
  c.save();
  c.translate(x,y);c.rotate(angle);
  c.fillStyle='#2d1927';c.fillRect(-size*.053,-size*.19,size*.106,size*.52);
  c.fillStyle='#885549';c.fillRect(-size*.03,-size*.18,size*.057,size*.49);
  const outline=[[-.39,-.30],[-.31,-.42],[.30,-.42],[.39,-.31],[.39,-.10],[.29,-.02],[-.29,-.02],[-.39,-.10]].map(([a,b])=>[a*size,b*size]);
  const gradient=c.createLinearGradient(0,-size*.44,0,0);
  gradient.addColorStop(0,'#fff0b3');gradient.addColorStop(.28,'#d78955');gradient.addColorStop(.56,'#5e3542');gradient.addColorStop(1,'#291724');
  c.globalAlpha=1;c.beginPath();c.moveTo(...outline[0]);outline.slice(1).forEach(point=>c.lineTo(...point));c.closePath();
  c.fillStyle=gradient;c.fill();c.strokeStyle='#ffab67';c.lineWidth=Math.max(2,size*.024);c.stroke();
  stroke(c,[[-.32,-.28],[-.17,-.22],[-.075,-.30],[.014,-.15],[.19,-.27],[.33,-.18]].map(([a,b])=>[a*size,b*size]),size*.075,'#fb643f',.42);
  stroke(c,[[-.32,-.28],[-.17,-.22],[-.075,-.30],[.014,-.15],[.19,-.27],[.33,-.18]].map(([a,b])=>[a*size,b*size]),size*.023,color,.96);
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

function shards(c,x,y,radius,color,phase,dpr,count){
  for(let n=0;n<count;n++){
    const a=hash(n,40)*TAU,whole=radius*(.21+hash(n,29)*.85);
    const distance=whole*(.34+phase*.70),lift=radius*Math.sin(Math.PI*phase)*hash(n,3)*.36;
    const px=x+Math.cos(a)*distance,py=y+Math.sin(a)*distance*.7-lift;
    const size=(2+hash(n,13)*6)*dpr*(1-phase*.58);
    c.save();c.translate(px,py);c.rotate(a+phase*2.7);
    c.globalAlpha=(1-phase)*(.55+hash(n,6)*.45);
    c.fillStyle=n%3?'#1f1623':'#d57249';
    c.fillRect(-size*.8,-size*.55,size*1.6,size);
    c.fillStyle=n%3?color:'#fff4c4';c.fillRect(-size*.8,-size*.56,size*1.43,Math.max(dpr,size*.18));
    c.restore();
  }
}

function screenRift(c,x,y,radius,phase,dpr){
  const heat=Math.max(0,1-phase/.73);
  if(heat===0)return;
  for(const angle of [-.54,Math.PI-.54,.74,Math.PI+.74]){
    const main=crackPoints(x,y,angle,radius*1.35,Math.round((angle+4)*11));
    stroke(c,main,11*dpr,'#672233',heat*.53);
    stroke(c,main,4*dpr,'#ff8159',heat*.85);
    stroke(c,main,1.9*dpr,'#fff6d2',heat);
  }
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
  }else if(style==='hammer'){
    around();around(.72);
    fault(c,x,y,aim,radius*.89,'#ff8153',amount,1.52*dpr);
    fault(c,x,y,aim,radius*.89,'#fff1c1',amount*.89,.64*dpr);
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
  const color=profile.color,dpr=r.dpr,wind=t<ULTIMATE_IMPACT;
  const jump=!reduced&&wind?Math.sin(Math.PI*build)*(profile.style==='hammer'?126:58):0;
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
    if(!reduced){
      for(let n=0;n<3;n++)polygon(c,px,focusY,radius*(.20+build*.18+n*.065),4+n*2,t*(n%2?1.6:-1.6),color,dpr,.20+n*.1);
      trails(c,px,focusY,radius*(.78-build*.4),color,r.width<600?20:34,.5,dpr,true);
    }
    if(profile.style==='hammer'&&build>.24){
      const hammerSize=Math.min(r.canvas.width*.59,(100+155*build)*r.zoom);
      const hy=focusY-(12+22*build)*dpr;
      if(build>.33&&!reduced){
        const sky=crackPoints(px-46*dpr,Math.max(0,hy-165*dpr),1.31,160*dpr,24);
        stroke(c,[...sky,[px,hy]],14*dpr,'#e97c6d',.25);
        stroke(c,[...sky,[px,hy]],2.8*dpr,'#fff4c6',.90);
        polygon(c,px-46*dpr,Math.max(5,hy-165*dpr),11*dpr,4,0,'#fff5ce',2*dpr,.83);
        aura(c,px+24*dpr,hy,radius*.62,color,.36+build*.24);
      }
      hammer(c,px+24*dpr,hy,hammerSize,-.66+build*.43,color);
    }else if(build>.48){
      shape(c,profile.style,px,py,aim,radius*(.30+build*.13),color,.27,dpr);
    }
  }else{
    const spread=reduced?.88:.51+.49*Math.sqrt(after);
    const fade=(.98-.9*Math.max(0,after-.17))*(reduced?.65:1);
    aura(c,px,py,radius*(.45+after*.44),color,(1-after)*(reduced?.44:.97));
    shape(c,profile.style,px,py,aim,radius*spread,color,fade,dpr);
    if(!reduced){
      trails(c,px,py,radius*(.54+after*.76),color,r.width<600?30:48,1-after,dpr);
      rim(c,px,py,radius*(.42+after*.88),radius*(.18+after*.53),color,(1+3*(1-after))*dpr,(1-after)*.75);
      if(profile.style==='hammer'){
        screenRift(c,px,py,radius,after,dpr);
        shards(c,px,py,radius,color,after,dpr,r.width<600?21:34);
      }
    }
    if(profile.style==='hammer'&&!reduced&&after<.59)hammer(c,px+20*dpr,py-15*dpr,(150-55*after)*r.zoom,.55,color);
  }
  c.globalAlpha=1;
  r.actor(character,wind&&build<.42?'idle':'attack',x,y-jump,wind?128:103,t,wind?.45:ULTIMATE_IMPACT,Math.cos(aim)<0);
  c.restore();
}
