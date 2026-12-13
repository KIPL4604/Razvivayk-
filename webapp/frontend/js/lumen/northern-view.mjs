import {lampPosition,LAMP_RADIUS} from './northern-line.mjs';

// Pixel lantern: brass cage, frosted glass, forked foot and guiding pennant.
// Use the same world anchor and pickup radius that the fixed-step simulation uses.
export function drawLamp(view,state){
  const lamp=lampPosition(state);
  if(!lamp||['celebrating','complete'].includes(state.arena?.phase))return;
  const {ctx:c,dpr,zoom,canvas}=view;
  const [x,y]=view.at(lamp.x,lamp.y);
  const margin=28*dpr,top=Math.min(canvas.height*.4,185*dpr),bottom=canvas.height-Math.min(canvas.height*.28,128*dpr);
  const px=Math.max(margin,Math.min(canvas.width-margin,x)),py=Math.max(top,Math.min(bottom,y));
  const remote=x!==px||y!==py;
  const pulse=view.media.matches?0:Math.sin(state.time*4);
  c.save();
  if(remote){
    const [hx,hy]=view.at(state.player.x,state.player.y);
    c.translate(px,py);c.rotate(Math.atan2(y-hy,x-hx));
    c.beginPath();c.moveTo(20*dpr,0);c.lineTo(10*dpr,-6*dpr);c.lineTo(10*dpr,6*dpr);c.closePath();
    c.fillStyle='#ffefb2';c.strokeStyle='#322532';c.lineWidth=3*dpr;c.stroke();c.fill();
    c.restore();c.save();
  }else{
    view.vfx.glow(view,lamp.x,lamp.y-25,78,'#ffd991',.28+pulse*.05);
    c.beginPath();c.ellipse(x,y,LAMP_RADIUS*zoom,LAMP_RADIUS*zoom*.56,0,0,Math.PI*2);
    c.strokeStyle='#ffe9ae';c.fillStyle='#fff9b52b';c.lineWidth=1.5*dpr;c.fill();c.stroke();
  }
  const u=remote?dpr:Math.max(dpr*1.6,zoom*2.7);
  c.translate(px,py+(remote?8*u:0));c.scale(u,u);
  const block=(color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
  block('#261b28',-4,-3,8,4);block('#261b28',-2,-7,4,5);
  block('#c17c42',-1,-6,2,6);block('#ffd482',-3,-2,6,1);
  block('#291e2b',-5,-14,10,9);block('#291e2b',-6,-15,12,3);
  block('#291e2b',-3,-17,6,2);block('#291e2b',-1,-19,2,3);
  block('#ffe59d',-2,-16,4,2);block('#c98552',-5,-14,10,1);
  block('#d4884e',-4,-12,8,6);block('#ffe4a9',-3,-12,6,5);
  block('#fffef6',-2,-12,4,5);block('#fffef6',-3,-11,6,3);
  block('#ffbe62',-4,-6,8,1);
  if(!remote){
    const dy=Math.round(pulse);
    block('#392539',-4,-25+dy,8,2);block('#392539',-2,-23+dy,4,2);
    block('#fff6d2',-3,-25+dy,6,1);block('#fff6d2',-2,-24+dy,4,1);block('#fff6d2',-1,-23+dy,2,1);
  }
  c.restore();
}
