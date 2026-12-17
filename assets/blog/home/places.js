import {min, sin, cos, tint, alpha, rect, poly, line, circle, glow, bank} from './draw.js';

// Each landscape shares a horizon and a rail line. The colours and depth of
// the ground change independently of the sun, sky and train.
const colours = {
  mx:['#33173e','#703460','#c85272','#fc8966','#ffda78','#91426b','#ffc383','#af4c54','#783451','#351b39','#170e24'],
  ie:['#0a233f','#225574','#6290a7','#e6ad91','#ffde8c','#466079','#ffd69f','#84a39f','#315256','#112e3a','#081b28'],
  nl:['#191840','#3a397a','#9e73ad','#f0919a','#ffc281','#714876','#ffaf98','#96618b','#50365c','#242040','#14142c']
};
export function regional(p,place){
  const colors=colours[place];
  if(!colors)return p;
  const q={...p}, blend=.23+.75*p.heat;
  let i=0;
  for(const key of ['top','high','mid','low','horizon','shade','lit','haze','far','near','deep']){
    q[key]=tint(p[key],colors[i++],blend);
  }
  return q;
}
export function ridge(c,W,r,edge,paint,rough) {
  const p=[-55,bank];
  let off=0;
  for(let x=-55;x<W+55;x+=2){
    off=.82*off+r(-rough,rough);
    p.push(x,edge(x/W)+off);
  }
  poly(c,paint,[...p,W+55,bank]);
}
export function pane(c,p,r,x,y,w,h,bar=true,lit=.59) {
  const on=r()<lit;
  const col=on?tint('#ffd883','#fff3bf',r()):tint(p.deep,p.mid,.21);
  const ink=on?tint(col,p.mid,p.day*.76):col;
  rect(c,p.deep,x-1,y-1,w+2,h+2);
  rect(c,ink,x,y,w,h);
  if(bar) {
    rect(c,alpha(p.deep,.89),x+w*.45,y,w*.12,h);
    rect(c,alpha(p.deep,.89),x,y+h*.32,w,1);
  }
  if(on)glow(c,x+w*.5,y+h*.55,w*2.6,'#ffab43',.34*p.light,1.3);
}
export function tree(c,r,p,x,y,h,slender=1) {
  const ink=tint(p.deep,p.near,.26),t=tint(ink,'#426454',p.day*.48);
  rect(c,ink,x-h*.025,y-h*.76,h*.05,h*.76);
  const radius=h*.34*slender;
  circle(c,ink,x,y-h*.65,radius*.8);
  for(let i=0;i<86;i++) {
    const a=r(0,6.283),d=r(.1,1);
    circle(c,i%3===1?t:ink,x+radius*d*cos(a),y-h*.62+h*.31*d*sin(a),r(.08,.29)*radius);
  }
}
export function bankSide(c,W,p,r){
  rect(c,p.near,-40,bank-24,W+80,25);
  rect(c,p.deep,-40,bank-19,W+80,21);
  line(c,alpha(p.lit,.69),1,-40,bank-22,W+40,bank-22);
  for(let x=9;x<W+45;x+=r(59,98)) {
    const y=bank-57;
    rect(c,p.deep,x-1.2,y,2.4,36);
    rect(c,p.deep,x-3,y-5,6,8);
    poly(c,p.deep,[x-5,y-5,x,y-10,x+5,y-5]);
    rect(c,tint('#fff1ac',p.mid,.72*p.day),x-1.9,y-4,3.8,6);
    glow(c,x,y,21,'#ffac4f',.89*p.light,1.2);
    glow(c,x,bank-15,13,'#ffae69',p.light*.39,1.6);
  }
}
export function birds(c,W,p,t) {
  const x0=W*(-.1+(.665+t*.014)%1.32),y=(W<1050?451:365)+sin(t*.5)*7;
  c.save();
  c.globalAlpha=.73;
  for(let j=0;j<7;j++){
    const a=t*3.5+j*26, s=(.45+(.5+.5*sin(j*12))*.44)*min(W/900,1);
    const x=x0-j*26*s,yy=y+j*4.3+sin(j*34)*17;
    for(const sign of [-1,1]){
      c.beginPath();c.moveTo(x,yy);
      c.quadraticCurveTo(x+sign*6*s,yy-5*s,x+sign*11*s,yy-(1+5*sin(a))*s);
      c.lineWidth=1.6*s;c.strokeStyle=p.deep;c.stroke();
    }
  }
  c.restore();
}
