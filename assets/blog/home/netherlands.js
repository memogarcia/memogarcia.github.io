import {abs, min, max, sin, PI, floor, step, random, tint, alpha, rect, poly, line, gradient, circle, glow, bank} from './draw.js';
import {ridge, pane, tree, bankSide} from './places.js';

function millGeometry(W){
  const small=step(1100,757,W);
  return {x:W*(.728+.024*small),y:332+small*147,s:1-.459*small};
}
export function blades(c,W,p,time){
  const {x,y,s}=millGeometry(W);
  const ink=p.deep, wood=tint(p.near,p.lit,.22);
  c.save();c.translate(x,y);c.scale(s,s);c.rotate(-time*.18-.56);
  for(let k=0;k<4;k++) {
    c.rotate(PI/2);
    poly(c,alpha(wood,.86),[-5,-155,20,-155,17,-33,-5,-23]);
    for(let i=30;i<157;i+=6) line(c,ink,1.8,0,-i,20,-i);
    for(let j=0;j<=20;j+=5)line(c,ink,1.15,j,-29,j,-155);
    poly(c,ink,[-5,-156,1,-156,4,0,-4,0]);
    line(c,alpha(p.lit,.8),1.8,-5,-156,-4,0);
    poly(c,tint('#e3ccb4',p.near,.26+p.light*.34),[0,-155,20,-155,18,-110,0,-110]);
    line(c,ink,1,0,-155,20,-155,18,-110,0,-110);
  }
  circle(c,ink,0,0,10);
  circle(c,wood,0,0,6);
  circle(c,p.lit,0,0,2.5);
  c.restore();
}
function mill(c,W,p,r) {
  const {x,y,s}=millGeometry(W);
  c.save();c.translate(x,y);c.scale(s,s);
  const dark=p.deep,wood=tint('#487868',p.near,.43),color=tint(p.horizon,p.haze,.27);
  const bright=tint('#c4d4b2',p.haze,.46);
  poly(c,gradient(c,-60,0,60,0,p.near,wood,dark),[-97,373,-34,2,34,2,97,373]);
  for(let i=0;i<90;i++){
    const w=34+i*.65;
    line(c,alpha(dark,.41),1.8,-w,i*4,w,i*4);
  }
  for(let i=-2;i<=2;i++)line(c,i===-2?bright:dark,2.2,i*17,3,i*47,355);
  poly(c,dark,[-43,0,-32,-22,-9,-37,26,-21,47,0,47,17,-43,17]);
  line(c,bright,3,-43,0,-32,-22,-9,-37,26,-21,47,0);
  line(c,bright,3,-44,16,45,16);
  for(let i=0;i<4;i++) pane(c,p,r,-12,31+i*38,12,19,true,.9);
  rect(c,wood,-100,141,200,13);
  rect(c,bright,-102,136,204,5);
  rect(c,bright,-102,110,204,3.5);
  for(let i=-10;i<11;i++) {
    rect(c,bright,i*10,110,1.8,30);
    if(i%2===0)line(c,dark,4,i*10,154,i*6,196);
  }
  glow(c,0,128,78,'#ffae43',p.light*.19);
  c.restore();
}

function house(c,p,r,x,y,w,base){
  const colors=['#853529','#b36d3a','#8e4d47','#685346','#a36649','#71423c','#524450','#457171'];
  const brick=tint(colors[floor(r(0,colors.length))],p.near,.35+p.light*.28);
  const trim=tint('#eae8d8',p.haze,.36+p.light*.37);
  const pattern=r(),g=w*r(.57,.91);
  const center=x+w/2;
  const points=[x,y];
  if(pattern<.38){
    for(let k=0;k<5;k++)points.push(x+w*k/11,y-k*g/5,x+w*(k+1)/11,y-k*g/5);
    points.push(center-w*.07,y-g,center+w*.07,y-g);
    for(let k=4;k>=0;k--)points.push(x+w-w*(k+1)/11,y-k*g/5,x+w-w*k/11,y-k*g/5);
  }else if(pattern<.7){
    points.push(x+3,y-6,center-7,y-g+6,center-7,y-g-2,center+7,y-g-2,center+7,y-g+6,x+w-3,y-6);
  }else if(pattern<.92){
    points.push(x+w*.15,y-6,x+w*.31,y-g*.62,x+w*.3,y-g*.8,center,y-g,x+w*.7,y-g*.8,x+w*.69,y-g*.62,x+w*.85,y-6);
  }else points.push(x,y-10,x+w,y-10);
  points.push(x+w,y);
  poly(c,brick,[x,base,...points,x+w,base]);
  // Bands of brickwork, hoist beams, chimneys, shutters and fanlights.
  for(let h=y;h<base;h+=3) {
    rect(c,alpha(p.deep,.17),x,h,w,.86);
    for(let i=0;i<4;i++)rect(c,alpha(p.deep,.17),r(x,x+w-4),h,4,1.5);
  }
  line(c,trim,2.2,...points);
  line(c,p.deep,2.3,x,y,x,base);
  rect(c,p.deep,x+w-4,y-20,4,20);
  if(pattern<.92){
    pane(c,p,r,center-3,y-g*.42,6,10,true);
    rect(c,p.deep,center-1.1,y-g+4,2.2,g*.39);
    rect(c,p.deep,center-4,y-g+4,8,3);
  }
  const cols=w>53?4:3, pitch=w/(cols+.46);
  for(let h=y+5;h<base-10;h+=pitch*1.86) {
    for(let j=0;j<cols;j++){
      const pos=x+pitch*(.44+j);
      rect(c,trim,pos-1.65,h-1.4,pitch*.58+3.3,pitch*1.15+3.5);
      pane(c,p,r,pos,h,pitch*.58,pitch*1.15,true);
      rect(c,trim,pos-2,h+pitch*1.15+1,pitch*.65+3.8,1.7);
    }
  }
}

export function netherlands(c,W,p) {
  const r=random(7561),small=step(1100,757,W);
  for(let i=0;i<4;i++){
    const base=506+i*33+small*32;
    const col=tint(p.haze,p.near,.41+i*.12);
    ridge(c,W,r,u=>base+12*sin(u*17+i),col,2.7);
    for(let x=-5;x<W;x+=r(6,19)){
      const w=r(14,28),y=base-r(7,25);
      poly(c,col,[x,base+15,x,y,x+w*.5,y-r(5,19),x+w,y,x+w,base+15]);
      if(r()>.5) rect(c,alpha(p.horizon,p.light*.66),x+4,y+5,4,3);
    }
  }
  // Distant clock spire.
  const x=W*.448,y=482+small*20;
  rect(c,p.near,x-13,y,26,172);
  poly(c,p.near,[x-16,y+5,x-6,y-13,x,y-45,x+6,y-13,x+16,y+5]);
  circle(c,p.lit,x,y+15,7);line(c,p.near,1.7,x,y+10,x,y+15,x+4,y+15);
  mill(c,W,p,r);
  for(let x=-65;x<W+36;){
    const w=r(46,86)*(1-small*.38),u=(x+w/2)/W;
    let y=491+r(-15,73)+small*39+18*sin(x*.018);
    if(abs(u-.737)<.139)y=min(628,y+78);
    if(abs(u-.45)<.079)y=min(599,y+42);
    if(u<.39)y=max(y,502);
    house(c,p,r,x,y,w,bank-13);
    x+=w+1.5;
  }
  for(let x=9;x<W;x+=r(78,173))tree(c,r,p,x,bank-22,r(49,116),.75);
  bankSide(c,W,p,r);
}
