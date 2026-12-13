import {STAGES, WIDTH} from './operation.mjs';

const palettes = [
  ['#201736','#73406b','#fd8651','#ffda7c','#85425e','#472749','#291c37','#17162e','#ffad54','#f36b42'],
  ['#161d41','#315985','#68b7c0','#ffedb9','#426687','#303855','#232043','#11162e','#71eedf','#268fa1'],
  ['#270f37','#75364c','#ff5142','#ffb054','#9d3646','#5b2641','#351c35','#141329','#ffc55e','#f03f43']
];
const round = Math.round;
function rect(c,x,y,w,h,color) {
  c.fillStyle=color;
  c.fillRect(round(x), round(y), round(w), round(h));
}
function disk(c,x,y,r,color) {
  for (let dy=-r;dy<=r;dy++) {
    const dx = round(Math.sqrt(r*r-dy*dy));
    rect(c,x-dx,y+dy,dx*2+1,1,color);
  }
}
function glint(c,x,y,r) {
  rect(c,x-r,y,2*r+1,1,'#ffdea2');
  rect(c,x,y-r,1,2*r+1,'#ffdea2');
  rect(c,x-1,y-1,3,3,'#fff7cb');
}

function backdrop(c,w,h,zone,menu) {
  const p = palettes[zone];
  let seed = 391+zone;
  function roll(n) { seed = seed*16807%2147483647; return Math.floor(n*seed/2147483647); }
  const sky=c.createLinearGradient(0,0,0,h*.79);
  sky.addColorStop(0,p[0]); sky.addColorStop(.54,p[1]); sky.addColorStop(1,p[2]);
  rect(c,0,0,w,h,sky);
  for (let i=0;i<80;i++) {
    const x=roll(w),y=roll(h*.48);
    rect(c,x,y,1,1,'#ffe9c899');
    if(i%18===0) glint(c,x,y,2);
  }
  const portrait = h>w;
  const sunX=round(w*(portrait ? .62 : menu ? .73 : .68));
  const sunY=round(h*(portrait && menu ? .24 : .42));
  const radius=round(Math.min(w,h)*(menu ? .238 : .133));
  disk(c,sunX,sunY,radius+14,'#ffc07516');
  disk(c,sunX,sunY,radius+5,'#ffac653d');
  disk(c,sunX,sunY,radius,p[3]);
  for(let i=0;i<20;i++) {
    const x=roll(w),y=roll(h*.4)+h*.18;
    rect(c,x,y,18+roll(53),1+roll(3),'#ffb28338');
    rect(c,x+12,y-3,26+roll(16),3,'#ffb28325');
  }
  for(let z=0;z<3;z++) {
    const bw = 18+12*z;
    for(let x=-15;x<w;) {
      const width=bw+roll(bw);
      const y=round(h*(.5+.125*z)+roll(h*.22)-.09*h*Math.abs(x-w/2)/(w/2));
      rect(c,x,y,width,h-y,p[z+4]);
      rect(c,x+width-6,y,6,h-y,'#1c173338');
      if(roll(2)) rect(c,x+5,y-7,width/2,7,p[z+4]);
      if(roll(3)===0) {
        rect(c,x+12,y-25,2,25,p[z+4]);
        rect(c,x+12,y-25,2,2,'#ffd582');
        rect(c,x+7,y-17,12,1,p[z+4]);
      }
      for(let j=x+4;j<x+width-4;j+=6+z)
        for(let k=y+7;k<h;k+=9+z) {
          const lit=roll(9);
          rect(c,j,k,3+z,4+z,lit<3 ? '#ffae673a' : lit===3 ? '#ffe49a91' : '#1f183428');
        }
      x+=width+roll(4);
    }
  }
  // Rooftop vents, restaurant signs and lit water towers framing the playable lanes.
  for(const [x,y] of [[-6,h*.36],[w-35,h*.51],[w*.32,h*.8]]) {
    rect(c,x+5,y+30,4,h,p[6]); rect(c,x+27,y+30,4,h,p[6]);
    rect(c,x,y,37,42,p[6]); rect(c,x+4,y,4,42,'#ed795033');
    rect(c,x-2,y+5,41,3,p[7]); rect(c,x-2,y+31,41,3,p[7]);
    for(let i=0;i<6;i++)rect(c,x+i*3-3,y-i*2-2,43-i*6,2,p[7]);
    rect(c,x+17,y-18,3,7,p[7]);
  }
  const count=Math.floor(w/72);
  for(let x=0;x<w;x++){
    const y=round(8+23*Math.sin(Math.PI*x/w));
    rect(c,x,y,1,2,'#1b1129');
    rect(c,x,y+7,1,1,'#22152d');
  }
  for (let i=0;i<count;i++) {
    const x=(i+.48)*w/count, y=round(10+23*Math.sin(Math.PI*x/w))+i%3*3;
    rect(c,x,y-6,1,14,p[7]); rect(c,x-4,y+4,9,3,p[7]);
    rect(c,x-5,y+7,11,15,p[9]); rect(c,x-7,y+10,15,9,p[9]);
    rect(c,x-4,y+8,7,13,p[8]); rect(c,x-2,y+9,3,10,p[3]);
    rect(c,x-6,y+11,13,1,'#871d3755'); rect(c,x-6,y+17,13,1,'#871d3755');
    rect(c,x-4,y+22,9,3,p[7]); rect(c,x-1,y+25,3,5,p[9]);
  }
  if(!menu){
    // A small neon shop sign and rising vents give each district its own silhouette.
    const sx=round(w*.8), sy=round(h*.56);
    rect(c,sx,sy,26,43,p[7]); rect(c,sx+3,sy+3,20,37,p[8]); rect(c,sx+4,sy+4,18,35,p[6]);
    for (const off of [7,12,17]) {
      rect(c,sx+off,sy+10,1,6,p[8]); rect(c,sx+off+1,sy+7,1,4,p[8]);
    }
    rect(c,sx+6,sy+19,14,2,p[8]); rect(c,sx+8,sy+21,10,5,p[8]);rect(c,sx+10,sy+26,6,2,p[8]);
    rect(c,sx+9,sy+30,8,2,p[8]);rect(c,sx+6,sy+43,2,h,p[7]);rect(c,sx+18,sy+43,2,h,p[7]);
    rect(c,0,0,w,h,'#10102340');
  }
}

function ledge(c,left,y,width,zone,ground=false) {
  const p=palettes[zone];
  rect(c,left-2,y-2,width+4,20,'#141328');
  rect(c,left,y+4,width,11,'#443149');
  rect(c,left,y+6,width,4,'#291d37');
  rect(c,left,y+1,width,4,p[9]);
  rect(c,left,y,width,2,p[3]);
  for(let i=left+5;i<left+width-6;i+=16) {
    rect(c,i,y+7,5,2,'#684358'); rect(c,i+6,y+12,2,2,p[8]);
  }
  if(ground)return;
  for(const x of [left+6,left+width-14]) {
    rect(c,x,y+16,8,7,'#17162e'); rect(c,x+1,y+16,6,3,'#664051');
  }
}

// Original pixel sprite: a small remote-controlled noodle-shop cat with a CRT face.
const cat = [
  '   ##             ##   ',
  '  #aa##         ##aa#  ',
  '  #aaoo#########oooa#  ',
  '  #aohoaaaaaaaaaaoro#  ',
  '  #orraaawwwwaaaaoro#  ',
  ' ##oaaaaaaaaaaaaaooo## ',
  ' #oaa#############aoo# ',
  ' #oa#ddddddddddddd#ao# ',
  '##or#dsssssssssssd#or##',
  '#hhr#dssmsssssmssd#rhh#',
  '#aor#dssmsssssmssd#roa#',
  '#aoo#dssmsssssmssd#ooa#',
  '#ror#dssssmsmssssd#ror#',
  ' ##o#ddddddmdddddd#o## ',
  '  #ro#############or#  ',
  '   #roooaaaaaaaooor#   ',
  '    ###rorrrrror###    ',
  '    #h#mmtttttmm#h#    ',
  '   #ao#ooomwmooo#oa#   ',
  '   #ro#orrmmmrrr#or#   ',
  '    ##rrooaaaaoorr##   ',
  '      #rrrooorrr#      ',
  '       #########       '
];
const steel={ '#':'#130f28', w:'#ffffff', a:'#ffc460', o:'#ef7436', r:'#a73830',
  h:'#ffec9c', d:'#111428', s:'#1f3042', m:'#84fff0', t:'#138f91' };
const tomato=[
  '    g g    ','  rrgGgrr  ',' roorroro# ','#oworrrrrr#',
  '#horrrrrrr#','#orrrrrrrr#','#rrrrrrrrd#',' #rrrrrdd# ','  #dddd##  ','   #####   '
];
const pulp={'#':'#580f35',g:'#56ef87',G:'#158455',r:'#ff3339',o:'#ff8861',h:'#ffcb93',w:'#fff4d8',d:'#bb1c34'};
function sprite(c,rows,palette,x,y) {
  for (const [j,line] of rows.entries()) {
    for(let i=0;i<line.length;i++) if(palette[line[i]])rect(c,x+i,y+j,1,1,palette[line[i]]);
  }
}
function sieve(c,x,y,complete) {
  rect(c,x-17,y-1,35,5,'#1b162c');
  rect(c,x-16,y,33,2,'#fcfff0');
  rect(c,x-16,y+2,33,1,'#7999b0');
  if (complete>=2) {
    for(let i=0;i<8;i++){
      const n=2*Math.floor(i/2);
      rect(c,x-12+n,y+3+i,25-2*n,2,'#19152c');
      rect(c,x-11+n,y+3+i,23-2*n,1,i<4?'#b4d8dc':'#779bb9');
      rect(c,x-9+n,y+3+i,4,1,'#eafff6');
      if(i%2===0)for(let k=-6+n;k<=8-n;k+=3)rect(c,x+k,y+3+i,1,1,'#374c76');
    }
    rect(c,x-6,y+11,13,2,'#52658a');
  }
  if(complete===3)for(const d of [-1,1]){
    rect(c,x+18*d-3,y-1,7,4,'#381e32'); rect(c,x+18*d-2,y,5,2,'#ffa73a');
  }
}
function hero(c,x,y,scale,face,pose,helmet,time) {
  c.save();
  c.translate(round(x),round(y)); c.scale(scale*face,scale);
  const shift = pose==='air' ? -2 : pose==='run' ? round(Math.sin(time*22)*2) : 0;
  rect(c,-7,-5+Math.min(shift,0),6,5,'#17132b');
  rect(c,1,-5-Math.max(shift,0),6,5,'#17132b');
  rect(c,-6,-3+Math.min(shift,0),4,2,'#ffc566');
  rect(c,2,-3-Math.max(shift,0),4,2,'#ffc566');
  const dy=pose==='idle'?round(Math.sin(time*2.7)):0;
  sprite(c,cat,steel,-11,-26+dy);
  if(pose==='idle' && time%4.8>4.65) {
    for (const dx of [-3,3])rect(c,dx,-17+dy,1,2,steel.s);
  }
  if(helmet) sieve(c,0,-36+dy,helmet);
  c.restore();
}

function piece(c,x,y,zone,time) {
  rect(c,x-11,y-11,23,23,'#ffc73f2e');
  for(let k=-3;k<=3;k++) {
    const h=10-2*Math.abs(k);
    rect(c,x+k*3-1,y-h,3,2*h+1,'#492032');
    rect(c,x+k*3-1,y-h+1,3,2*h-1,'#ffad2e');
  }
  rect(c,x-7,y-5,15,10,'#fff1a1');
  rect(c,x-5,y-7,11,14,'#fff1a1');
  rect(c,x-3,y-3,7,7,'#be5739');
  if(zone===1) {rect(c,x-1,y-4,2,9,'#ffd25a');rect(c,x-4,y-1,9,2,'#ffd25a');}
  if(zone===2) rect(c,x-6,y-1,13,2,'#bd582f');
  if(Math.sin(time*3+x)>.35)glint(c,x+9,y-9,3);
}

function nozzle(c,x,y,vertical,right,good) {
  c.save(); c.translate(round(x),round(y));
  if(vertical)c.rotate(Math.PI/2);
  else if(right)c.scale(-1,1);
  rect(c,-10,-10,20,20,'#15132b'); rect(c,-8,-8,16,16,'#793042');
  rect(c,-9,-8,16,4,good?'#67f4dc':'#ff9191');
  rect(c,-4,-11,11,22,'#1b1229'); rect(c,-3,-9,8,18,good?'#26a09d':'#dc2838');
  rect(c,-3,-8,8,4,good?'#bafff7':'#ffc988'); rect(c,6,-6,3,12,'#20162c');
  c.restore();
}

export function paintTitle(c,w,h,time,cover=false) {
  const portrait=h>w;
  const x = w*(cover || portrait ? .5 : .737);
  const unit=Math.max(2,Math.floor(Math.min(w/(portrait?106:124),h/(portrait?153:64))));
  const y=round(h*(cover ? .82 : portrait ? .39 : .765));
  ledge(c,round(x-unit*19),y,unit*38,0);
  hero(c,x,y-1,unit,cover||portrait?1:-1,'idle',3,time);
  for(const [i,d] of [[0,1],[1,-1]]) {
    const tx=x+d*unit*22,ty=y-unit*(i?16:27)+3*Math.sin(time*2+d);
    c.save();c.translate(round(tx),round(ty));c.scale(2,2);
    sprite(c,tomato,pulp,-5,-5);c.restore();
    glint(c,x+d*unit*14,y-unit*(i?26:11),4);
  }
}

export function paintCover(c,w,h) {
  backdrop(c,w,h,0,true);
  paintTitle(c,w,h,.4,true);
}

export function drawReward(canvas, parts, dinner) {
  const c=canvas.getContext('2d');
  c.clearRect(0,0,100,44);
  c.save();
  c.scale(2,2);
  if(dinner) {
    for(const x of [10,20,30])sprite(c,tomato,pulp,x,0);
  }
  sieve(c,25,dinner?9:5,parts);
  glint(c,5,4,2);
  glint(c,45,15,2);
  c.restore();
}

export function createPainter(canvas) {
  const c=canvas.getContext('2d',{alpha:false});
  const bg=document.createElement('canvas');
  let key='', dust=[];
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  function resize() {
    const ratio = canvas.clientWidth / Math.max(1, canvas.clientHeight);
    canvas.width = Math.max(448,round(338*ratio));
    canvas.height = Math.max(338,round(448/Math.max(.55,ratio)));
    key = '';
  }
  new ResizeObserver(resize).observe(canvas);
  resize();
  return function paint(s,phase,clock,dt) {
    const w=canvas.width, h=canvas.height;
    const menu=phase==='title';
    const cacheKey=[w,h,s.zone,menu].join(':');
    if(cacheKey!==key){
      key=cacheKey;
      bg.width=w; bg.height=h;
      backdrop(bg.getContext('2d'),w,h,s.zone,menu);
      dust=[];
    }
    c.drawImage(bg,0,0);
    const t=reduced.matches?0:clock;
    if(menu){paintTitle(c,w,h,t);return;}
    const scaleX = Math.min(1.55,(w-28)/WIDTH);
    const scaleY = Math.min(2.15,(h-98)/250);
    const floor = Math.round((h+scaleY*250+25)/2);
    const X=x=>round(w/2+(x-WIDTH/2)*scaleX);
    const Y=y=>round(floor-y*scaleY);
    const zone=STAGES[s.zone];
    rect(c,0,floor,w,h-floor,'#17152a');
    ledge(c,0,floor,w,s.zone,true);
    for(let x=0;x<w;x+=37) {
      rect(c,x+3,floor+21,33,h-floor,'#221c35');
      rect(c,x+6,floor+26,26,3,'#39243e');
    }
    for (const [x,y,width] of zone.platforms) ledge(c,X(x-width/2),Y(y),round(width*scaleX),s.zone);
    for (const p of s.parts) if(!p.found)piece(c,X(p.x),Y(p.y)-17+2*Math.sin(t*4+p.x),s.zone,t);
    for (const v of s.shots) {
      const x=X(v.x), y=Y(v.y), vertical=v.vx===0, good=s.phase==='catch';
      const pipeX=vertical?x:X(v.vx>0?0:WIDTH);
      const pipeY=vertical?Y(240):y;
      nozzle(c,pipeX,pipeY,vertical,v.vx<0,good);
      if(v.warn>0) {
        const color=good?'#85ffdc':'#ff646a';
        if(vertical) {
          rect(c,x-(good?16:7),y+9,good?32:14,floor-y,good?'#b8ffe530':'#ff345d35');
          for(let k=y+14;k<floor;k+=9)rect(c,x-1,k,2,5,color);
          rect(c,x-9,floor-3,19,3,color);
          for (let k=0;k<4;k++)rect(c,x-7+k*2,y+15+k*2,15-k*4,2,color);
        } else {
          rect(c,X(0),y-6,X(WIDTH)-X(0),12,'#ff345d35');
          for(let k=X(0);k<X(WIDTH);k+=10)rect(c,k,y,6,2,color);
          for(let k=0;k<4;k++)rect(c,x+Math.sign(v.vx)*(15+k*2),y-7+k*2,2,15-k*4,'#ffb693');
        }
      } else {
        for(let i=1;i<=4;i++)rect(c,x-Math.sign(v.vx)*i*5-3,y+Number(vertical)*i*5-3,7,7,'#ff6a3b80');
        c.save(); c.translate(x,y); c.scale(1.5,1.5);
        sprite(c,tomato,pulp,-5,-5); c.restore();
      }
    }
    const p=s.player;
    const size = Math.min(1.7,Math.max(scaleX,scaleY*.9));
    const pose=!p.grounded?'air':Math.abs(p.vx)>6?'run':'idle';
    if (p.immune>0) {
      rect(c,X(p.x)-16,Y(p.y)-35,32,36,'#ffebc244');
      if(!reduced.matches)c.globalAlpha=.7+.3*Math.cos(clock*23);
    }
    hero(c,X(p.x),Y(p.y)-1,size,p.face,pose,s.phase==='catch'||s.phase==='won'?3:0,t);
    c.globalAlpha=1;
    if (!reduced.matches) {
      for(const event of s.events) {
        if(event.x==null) continue;
        const count=event.kind==='piece'?12:5;
        for(let i=0;i<count;i++)dust.push({
          x:X(event.x),y:Y(event.y)-10,dx:Math.sin(i*2.4)*50,dy:-12-i*7,
          life:.25+i*.025, color:event.kind==='hit'?'#ff4468':i%2?'#ffcd56':'#fff4c1'
        });
      }
      for(const dot of dust) {
        dot.life-=dt; dot.x+=dot.dx*dt; dot.y+=dot.dy*dt; dot.dy+=210*dt;
        rect(c,dot.x,dot.y,3,3,dot.color);
      }
      dust=dust.filter(p=>p.life>0);
    }
  };
}
