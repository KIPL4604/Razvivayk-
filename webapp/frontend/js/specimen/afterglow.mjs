// The rescued light sits on a live body node. It has no separate collider or save position.
export function drawSignal(ctx,signal,s,reduced){
  const node=s.answered?s.nodes.at(-1):signal;
  const phase=reduced?0:s.time*3;
  const x=Math.round(node.x),y=Math.round(node.y);
  ctx.save();
  ctx.translate(x,y);
  const radius=s.answered?17:31;
  const glow=ctx.createRadialGradient(0,0,0,0,0,radius);
  glow.addColorStop(0,'#83ffe694');glow.addColorStop(1,'#30f2c000');
  ctx.fillStyle=glow;ctx.fillRect(-radius,-radius,radius*2,radius*2);
  if(!s.answered){
    ctx.lineWidth=1.5;
    for(const direction of [-1,1]){
      const angle=direction<0?Math.PI:0;
      for(let ring=0;ring<2;ring++){
        ctx.strokeStyle=ring?'#77f1ca90':'#94ffdc';
        ctx.beginPath();ctx.arc(0,0,12+ring*7+Math.sin(phase),angle-.68,angle+.68);ctx.stroke();
      }
    }
  }
  ctx.fillStyle='#153535';ctx.fillRect(-5,-6,10,12);ctx.fillRect(-7,-3,14,6);
  ctx.fillStyle='#5be6bd';ctx.fillRect(-4,-4,8,8);ctx.fillRect(-2,-6,4,12);
  ctx.fillStyle='#ecfff6';ctx.fillRect(-2,-2,4,4);
  ctx.restore();
}

// A one-shot, low-resolution landscape drawn only after crossing the last portal.
export function drawEstuary(canvas,paired){
  const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height,water=57;
  const rect=(color,x,y,a,b)=>{c.fillStyle=color;c.fillRect(Math.floor(x),Math.floor(y),Math.ceil(a),Math.ceil(b));};
  let seed=7831;
  function rand(){seed=seed*16807%2147483647;return seed/2147483647;}
  function disk(color,x,y,r){
    for(let i=-r;i<=r;i++){
      const extent=Math.floor(Math.sqrt(r*r-i*i));
      rect(color,x-extent,y+i,extent*2+1,1);
    }
  }
  const sky=c.createLinearGradient(0,0,0,water);
  sky.addColorStop(0,'#101826');sky.addColorStop(.65,paired?'#37605b':'#444454');sky.addColorStop(1,paired?'#d8bf82':'#bf8371');
  rect(sky,0,0,w,h);
  for(let i=0;i<53;i++)rect(i%5?'#ccd9cb59':'#feefd6',rand()*w,rand()*36,1,1);
  disk('#ffe0a212',170,31,26);disk('#ffd98f24',170,31,19);disk('#f9e4b7',170,31,12);
  for(let i=0;i<43;i++)rect(i%3?'#3e434e47':'#eddba72e',rand()*w,20+rand()*26,7+rand()*30,1+rand());
  // Distant hills, a tree line and the extinguished field station.
  for(let x=0;x<w;x++){
    const a=41+Math.sin(x*.064)*4+Math.sin(x*.11)*2+rand()*2;
    rect('#23323cd4',x,a,1,water-a);
    const tree=47+Math.sin(x*.045)*3+rand()*5;
    rect('#15232c',x,tree,1,water-tree);
  }
  const dark='#0c161f';
  for(let i=0;i<14;i++){
    const x=i*6,y=40+Math.floor(rand()*10);rect(dark,x,y,7,water-y);
    if(i%3===0)rect('#cb7e5a',x+2,y+2,2,1);
  }
  for(const [x,y] of [[22,12],[62,29],[90,37]]){
    rect(dark,x,y,2,water-y);rect(dark,x-4,y+3,10,2);rect('#fc825a',x,y-1,2,1);
  }
  for(const [x,y,x2,y2] of [[-2,26,22,15],[22,15,62,32],[62,32,90,40],[90,40,120,52]]){
    for(let i=x;i<=x2;i++){const t=(i-x)/(x2-x);rect(dark,i,y+(y2-y)*t+Math.sin(t*Math.PI)*4,1,2);}
  }
  rect('#162633',0,water,w,h-water);
  for(let y=water;y<h;y++){
    const k=y-water;
    rect(k%3?'#d998642b':'#cbd7b122',137+k*.08+rand()*12,y,52+rand()*9,1);
    rect(k%3?'#ffcd8670':'#ffdfb4bb',163+rand()*10,y,6+rand()*7,1);
    for(let i=0;i<8;i++)rect(i%3?'#08152272':'#a7cbb431',rand()*w,y,2+rand()*16,1);
  }
  // Two wakes are the last traces visible from the station.
  function wake(x,y,lit){
    const glow=lit?'#65ffc4':'#ff735f';
    for(let i=0;i<7;i++)rect('#78aaa1',x-11-rand()*12,y+i%3,6+rand()*9,1);
    rect(dark,x-8,y-2,15,4);rect(dark,x-5,y-4,9,3);
    rect(glow,x-4,y-3,7,3);rect('#fff4ca',x,y-3,2,1);
    for(let i=0;i<4;i++)rect(glow+'a0',x-4+rand()*4,y+2+i*2,3+rand()*4,1);
  }
  wake(145,70,false);if(paired)wake(114,65,true);
  for(let i=0;i<100;i++){
    const x=i%2?rand()*80:w-rand()*54;
    const base=78+rand()*14,blade=(1-Math.min(x,w-x)/88)*rand()*24+3;
    for(let j=0;j<blade;j++)rect('#09111a',x+j*(i%3-1)*.32,base-j,2,2);
    rect('#09111a',x,base,6,h);
  }
}
