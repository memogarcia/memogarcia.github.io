import {step, random, layer, tint, alpha, rect, line, poly, glow, circle} from './draw.js';

const ink='#081020', steel='#324256';
function wheels(c,x,w,extra=false){
  rect(c,ink,x+1,-9,w-2,4);
  for(let b of [x+13,x+w-34]){
    rect(c,ink,b,-7,23,5);
    for(let offset of (extra?[3,11,19]:[5,18])){
      circle(c,ink,b+offset,-3.9,3.9);
      circle(c,steel,b+offset,-3.9,1.9);
    }
  }
  rect(c,ink,x+w*.3,-8,w*.4,5);
}
function headlight(c,x,y,p){
  glow(c,x+34,y+3,83,'#ffd877',.44*p.light,.097);
  glow(c,x,y,24,'#ffc266',.83*p.light);
  glow(c,x,y,8,'#fff4bb',.87);
  circle(c,'#fffde9',x,y,1.95);
}
function windowRow(c,x,y,count,pitch,h,r,p) {
  const top=tint('#fff2bd','#dae5e5',p.day);
  for(let i=0;i<count;i++){
    const pos=x+i*pitch,w=pitch-2.8;
    const color=tint(tint('#ffb467',top,r(.1,.78)),'#76a7bf',p.day*.82);
    rect(c,color,pos,y,w,h);
    rect(c,top,pos,y,w,1);
    for(let j=0;j<2;j++){
      if(r()<.48)continue;
      const center=pos+(j?.695:.28)*w;
      const head=y+h-r(1.5,h*.6);
      circle(c,steel,center,head,1.28);
      rect(c,steel,center-1.6,head+.94,3.2,y+h-head);
    }
    if(i%3===1)glow(c,pos,y+3,15,'#ffc455',.28*p.light,.48);
  }
}

// A stack train. Ribs, corner castings and small placards on each container.
function freight(c,p,r) {
  const colors=['#1c878c','#bf452b','#2962ae','#eaa139','#ad2934','#c4cbc4','#458157'];
  const well=tint('#a15239',ink,.39);
  const box=(x,y,w,col)=>{
    const paint=tint(col,'#30243e',p.light*.21);
    rect(c,paint,x,y,w,16);
    rect(c,alpha('#ffdb9b',.56),x,y,w,1);
    for(let u=x+3;u<x+w-1;u+=3.1)rect(c,'#05193247',u,y+2,1.35,13);
    rect(c,'#1316229e',x+w-2.5,y+1,2.5,15);
    rect(c,'#faf0cd',x+5,y+4,4,2.3);
    rect(c,'#ffce6c',x+w-8,y+12,3,2.1);
    rect(c,ink,x,y+15,w,1);
  };
  for(let car=0;car<6;car++){
    const x=car*123;
    wheels(c,x,123);
    rect(c,well,x,-13,121,7);
    for(let i=0;i<6;i++)rect(c,'#ffbb61',x+4+i*21,-10,5,.9);
    box(x+4,-28,114,colors[car]);
    if(car===1||car===4)continue;
    if(car%2===0){
      box(x+5,-44,55,colors[car+1]);
      box(x+61,-44,56,colors[(car+3)%7]);
    }else box(x+4,-44,114,colors[5]);
  }
  c.save(); c.translate(738,0);
  wheels(c,0,174,true);
  const red=tint('#f04128','#b9291b',p.light*.36);
  const body=tint('#076b51','#0b4243',p.light);
  rect(c,steel,40,-5,71,4);
  rect(c,ink,8,-38,105,5);
  for(let k=0;k<3;k++)rect(c,steel,12+k*18,-40,13,3);
  rect(c,ink,81,-43,7,8);
  poly(c,body,[4,-10,4,-31,9,-37,110,-37,110,-40,141,-40,147,-29,166,-27,170,-10]);
  rect(c,red,8,-36,101,6);
  rect(c,'#ffde9a',8,-30,100,1.7);
  for(let k=0;k<28;k++)rect(c,ink,11+k*3,-28,1.6,9);
  poly(c,red,[87,-11,114,-42,139,-42,149,-29,165,-27,168,-10]);
  line(c,'#ffebc4',3,93,-10,117,-37,145,-37);
  rect(c,ink,110,-44,32,3);
  poly(c,ink,[116,-39,140,-39,147,-28,116,-28]);
  rect(c,'#ffd48b',119,-38,8,8);
  poly(c,'#ffe9b8',[132,-38,139,-38,143,-30,132,-30]);
  rect(c,'#ffe4a0',115,-21,50,3);
  rect(c,red,2,-13,169,5);
  rect(c,'#ffb93a',2,-12,169,1);
  for(let j=3;j<111;j+=10)line(c,steel,1.25,j,-13,j,-23);
  line(c,'#cdaca2',1,2,-23,104,-23);
  line(c,'#ffe089',1.1,149,-23,149,-9,168,-9,168,-23);
  for(let i=0;i<3;i++)line(c,'#ffd496',1,153+i*4,-14,157+i*4,-10);
  headlight(c,165,-25,p);
  glow(c,143,-39,12,'#ffba61',.84*p.light);
  c.restore();
}
function intercity(c,p,r){
  const width=182.4;
  const green=tint('#048c6e','#007162',p.light);
  const silver=tint('#e5ebed','#a9b8ba',p.light);
  for(let i=0;i<5;i++){
    c.save(); c.translate(width*i,0);
    const first=i===4;
    if(i===0){c.translate(width,0);c.scale(-1,1)}
    const cab=first||i===0, end=cab?width-26:width-3;
    wheels(c,0,width);
    rect(c,ink,8,-34,end-15,6);
    rect(c,steel,29,-38,30,5);rect(c,steel,94,-37,36,4);
    rect(c,silver,1,-33,end,26);
    rect(c,green,1,-33,end,4);
    rect(c,green,1,-13,end,6);
    rect(c,ink,2,-28,end,13);
    windowRow(c,7,-26,cab?9:11,14.5,8.7,r,p);
    for(let x of [9,end-20]){
      rect(c,green,x,-30,14,21);
      rect(c,ink,x+2,-26,10,9);
      rect(c,'#ceeedf',x+3,-25,8,7);
      line(c,green,1,x+7,-27,x+7,-16);
    }
    if(cab){
      const nose=width-2;
      poly(c,green,[end-10,-33,end+9,-33,nose,-19,nose,-9,end-35,-7]);
      poly(c,'#ffce45',[end,-33,end+10,-33,nose,-19,nose,-9,end+6,-9,end+10,-17]);
      poly(c,ink,[end-5,-30,end+11,-30,nose-2,-19,end+8,-19]);
      line(c,'#89d3d6',1.6,end+4,-29,end+12,-21);
      line(c,'#a9da45',2,end-29,-10,end-9,-20,end-1,-20);
      if(first)headlight(c,nose-2,-14,p);
      else circle(c,'#ff4d36',nose-1,-14,1.8);
    }
    c.restore();
  }
}

function doubleDeck(c,p,r){
  const yellow=tint('#ffce12','#ffa91c',p.light*.55),blue=tint('#104497','#123580',p.light);
  for(let i=0;i<4;i++){
    c.save(); c.translate(i*228,0);
    if(i===0){c.translate(228,0);c.scale(-1,1)}
    const cab=i===0||i===3,end=cab?191:226;
    wheels(c,0,228);
    rect(c,steel,9,-49,end-23,7);
    if(i===1||i===2){
      line(c,ink,1.4,47,-48,66,-55,51,-61,64,-61);
      line(c,ink,1.3,39,-62,69,-62);
    }
    rect(c,yellow,1,-46,end,39);
    rect(c,blue,2,-44,end,13.5);
    rect(c,blue,2,-24,end,14);
    for(const y of [-42,-22]){
      rect(c,ink,20,y,153,9);
      windowRow(c,22,y+.8,11,13.8,6.7,r,p);
    }
    for(let k of [5,end-17]){
      rect(c,yellow,k,-44,16,35);
      for(let j=0;j<2;j++)rect(c,ink,k+2+7*j,-32,5.2,10);
      line(c,blue,.8,k+8,-34,k+8,-9);
    }
    if(cab){
      c.beginPath();c.moveTo(end,-46);
      c.bezierCurveTo(212,-44,205,-28,221,-22);
      c.quadraticCurveTo(230,-15,224,-7);
      c.lineTo(end,-7);c.closePath();c.fillStyle=yellow;c.fill();
      poly(c,blue,[end,-44,200,-41,211,-28,199,-28,end,-32]);
      poly(c,ink,[196,-41,201,-41,210,-31,201,-31]);
      poly(c,blue,[end,-21,224,-18,225,-13,end,-11]);
      if(i===3)headlight(c,224,-15,p);
      else circle(c,'#ff5547',224,-15,1.9);
    }
    c.restore();
  }
}
export function regionalTrain(W,p,scale,region){
  const s=1-step(1110,480,W)*.34,length=912*s;
  const c=layer(length+190,88,Math.max(scale,1.5));
  c.translate(34,74);c.scale(s,s);
  const draw={mx:freight,ie:intercity,nl:doubleDeck}[region];
  draw(c,p,random(82));
  return {texture:c.canvas,length};
}
