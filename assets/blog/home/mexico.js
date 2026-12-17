import {abs, sin, cos, PI, step, mix, random, tint, alpha, rect, poly, line, gradient, circle, glow} from './draw.js';
import {ridge, bankSide} from './places.js';

// The blue sailfish on the waterfront. Folds catch the last warm light.
function sailfish(c,p,x,y,s){
  c.save();c.translate(x,y);c.scale(s,s);
  const a=tint('#2152c2','#10287f',p.light*.59),b=tint('#1b93ee','#0575de',p.light);
  const ink='#081850',edge='#67dcff',deep='#09257e';
  const face=(color,...v)=>poly(c,color,v);
  glow(c,-11,-162,215,'#ffa563',.28*p.heat);
  // Tail rising from the plinth.
  face(ink,-39,0,-56,-38,-42,-84,-145,-88,-79,-68,-80,-45,-53,0);
  face(a,-40,-81,-85,-63,-151,-89,-83,-81);
  face(b,-40,-81,-103,-80,-151,-89,-80,-83);
  face(deep,-39,-78,-53,-20,-44,-8,-17,-36);
  face(a,-40,-80,-69,-49,-46,-5,-31,-17);
  face(b,-40,-80,-46,-5,-58,-41);
  // The sail is a sequence of angular folds above the spine.
  const tips=[[-62,-133],[-105,-155],[-122,-195],[-119,-229],[-111,-260],[-83,-284],[-38,-296],[8,-285],[47,-255],[53,-229]];
  face(deep,-42,-116,...tips.flat(),32,-175);
  for(let i=1;i<tips.length;i++){
    const prev=tips[i-1],next=tips[i],root=[i*7-65,-135-i*9];
    const fold=[mix(prev[0],next[0],.47)+6,mix(prev[1],next[1],.47)+7];
    face(i%2?a:b,...prev,...fold,...root);
    face(i%3?deep:a,...fold,...next,...root);
    line(c,edge,1.25,...prev,...next);
    line(c,alpha(edge,.65),.9,...next,...root);
  }
  face(ink,-49,-66,-68,-123,-59,-173,2,-226,63,-243,176,-330,99,-236,66,-199,24,-154,-19,-132,-40,-106);
  face(deep,-46,-75,-66,-125,-56,-167,18,-226,93,-240,38,-166,-31,-120);
  face(a,-44,-80,-63,-121,-31,-162,-2,-178,-22,-138,-42,-104);
  face(b,-45,-78,-41,-116,1,-157,86,-210,33,-155,-25,-121);
  face(edge,-43,-94,-28,-126,41,-165,91,-219,47,-163,-29,-122);
  face(ink,-40,-111,-41,-154,15,-211,-16,-164);
  face(b,-59,-170,-2,-220,36,-236,2,-204,-22,-193);
  face(a,15,-205,37,-238,68,-245,176,-330,96,-238,75,-216,41,-184);
  face(b,34,-235,70,-245,178,-332,83,-243,51,-227);
  face(edge,74,-240,178,-332,115,-267);
  face(ink,43,-182,83,-237,111,-234,89,-224,65,-203);
  face(b,44,-179,83,-214,114,-234,88,-204);
  face(deep,15,-175,83,-129,99,-122,60,-176,48,-192);
  face(a,23,-174,70,-146,99,-122,69,-161);
  face(edge,27,-176,72,-146,99,-122,56,-151);
  face(b,7,-167,-30,-117,-6,-137,14,-149);
  circle(c,ink,61,-226,4.6);circle(c,'#b5f1ff',62,-227,1.6);
  line(c,alpha('#ffd1aa',.9),1.65,-46,-82,-63,-124,-55,-169,-2,-224,34,-238,63,-244,178,-332);
  rect(c,p.deep,-115,-1,151,25);
  rect(c,tint('#fabb7f',p.haze,.53),-116,-4,153,5);
  for(let j=-105;j<30;j+=19)rect(c,p.far,j,2,15,15);
  glow(c,-37,-4,78,'#32a5ff',p.light*.68,.8);c.restore();
}
function palm(c,p,r,x,y,h,lean){
  c.save();c.translate(x,y);c.scale(h/210,h/210);
  const ink=tint(p.deep,p.near,.35);
  c.beginPath();c.moveTo(-7,0);c.quadraticCurveTo(-6,-100,lean-3,-210);
  c.lineTo(lean+3,-210);c.quadraticCurveTo(6,-100,7,0);c.fillStyle=ink;c.fill();
  c.translate(lean,-208);
  for(let i=0;i<16;i++){
    const a=(i+.22)*PI/8, dx=cos(a)*r(58,107),dy=sin(a)*r(41,74),sag=r(24,61);
    const col=tint(ink,'#376249',r(.01,.22+.27*p.day));
    const point=t=>[dx*t,dy*t+sag*t*t];
    for(let k=0;k<40;k++){
      const t=k/40,[u,v]=point(t),len=(1-t*t)*r(9,28);
      poly(c,col,[u,v,...point(t+.06),u+dx*.093+r(-6,6),v+len+dy*.047]);
      line(c,col,3*(1-t)+.55,u,v,...point(t+.03));
    }
  }
  for(let i=0;i<7;i++)circle(c,ink,r(-8,9),r(0,10),4);
  c.restore();
}
function crane(c,p,x,y,s,reach){
  c.save();c.translate(x,y);c.scale(s,s);
  const iron=tint(p.near,'#b74935',.33),light=tint(iron,p.horizon,.35);
  for(const k of [-1,1]){
    line(c,iron,7,k*31,0,k*14,-70,k*11,-106);
    line(c,light,1.3,k*31-3,0,k*14-3,-70,k*11-3,-106);
    line(c,iron,2.5,k*12,-96,k*51,-60);
    rect(c,iron,k*30-7,-6,14,6);
  }
  line(c,iron,5,-24,-30,24,-30);
  rect(c,iron,-55,-65,106,6);
  rect(c,light,-55,-66,106,1);
  rect(c,iron,-51,-75,25,9);
  rect(c,'#ffc984',-49,-72,19,2);
  line(c,iron,6,32,-62,32+reach,-115);
  line(c,iron,1.35,10,-105,32+reach,-115,32,-59,12,-105,-54,-62);
  line(c,iron,1,32+reach,-115,32+reach,-89);
  rect(c,iron,-16,-108,31,5);
  for(let k of [-13,13,32+reach]){
    circle(c,'#ff9664',k,-111,1.6);glow(c,k,-112,9,'#ff4412',p.light*.89);
  }
  glow(c,33,-60,15,'#ffad51',p.light*.85);
  c.restore();
}
export function mexico(c,W,p){
  const r=random(726),sm=step(1170,655,W),z=1-sm*.45;
  const colors=['#d57538','#e8a252','#df5373','#9c90c9','#58a09a','#e4af9e','#ebe0c5'];
  const paint=()=>colors[Math.floor(r(0,colors.length))];
  for(let i=0;i<3;i++){
    const hill=u=>558+12*i-(139-23*i)*Math.pow(abs(u-.56)*1.82,1.7)+12*sin(u*22+i*3)+5*sin(45*u)+26*sm;
    const shadow=tint(p.haze,p.near,.39+.22*i);
    ridge(c,W,r,hill,shadow,1.7);
    for(let j=0;j<W*.85;j++){
      const x=r(-36,W+36),w=r(4,15),y=hill(x/W)+r(-5,83);
      if(y>558 || !i)continue;
      rect(c,tint(paint(),shadow,.51+p.light*.15),x,y,w,r(6,12));
      if(r()>.31)rect(c,alpha('#ffe39d',p.light*r(.49,1)),x+1,y+1,r(.95,2.55),1.5);
    }
  }
  rect(c,gradient(c,0,554,0,652,tint(p.lit,p.near,.5),p.far,p.deep),-38,553,W+76,133);
  for(let i=0;i<W*1.6;i++){
    const x=r(-30,W+30),y=r(554,651),a=1-abs(.515-x/W);
    rect(c,alpha(r()<.5?p.deep:p.horizon,r(.07,.57)*a*a),x,y,r(2,29),r(.45,1.65));
  }
  const u=W*.292;
  for(let j=-1;j<=1;j++)crane(c,p,u+j*122*z,553,z*(1-.14*abs(j)),42+j*12);
  c.save();c.translate(u,557);c.scale(z,z);
  poly(c,p.deep,[-198,-22,199,-23,164,4,-185,4]);
  rect(c,'#ac423a',-184,-3,354,4);
  rect(c,p.near,-154,-58,25,39);rect(c,p.near,-161,-58,39,7);
  line(c,p.near,1.5,-148,-80,-148,-58,-159,-58,-159,-71);
  for(let i=0;i<5;i++)rect(c,'#ffd886',-157+6*i,-56,4,2);
  for(let i=-4;i<=5;i++)for(let j=0;j<(i===-2?2:3);j++){
    const x=i*29-6,y=-31-j*9;
    rect(c,tint(paint(),p.near,.62),x,y,28,8);
    rect(c,alpha(p.lit,.63),x,y,28,1);
  }
  for(let x=-164;x<164;x+=35){
    rect(c,'#ffde85',x,-20,2,2);glow(c,x,-20,13,'#ffb244',p.light*.74);
  }
  c.restore();
  rect(c,p.near,-44,607,W+88,75);
  for(let j=-2;j<=2;j++){
    palm(c,p,r,W*(.041+j*.071),612,r(104,166)*z,j*13);
  }
  palm(c,p,r,W*.953,613,(288-114*sm)*z,-21+22*sm);
  palm(c,p,r,W*.97,610,184*z,21);
  palm(c,p,r,W*(.566-.12*sm),612,143*z,-14);
  sailfish(c,p,W*(.742-.046*sm),589,1.01-.46*sm);
  for(let x=-48;x<W+42;x+=23){
    rect(c,p.deep,x,589,2.5,27);
    line(c,p.near,1.7,x,589,x+24,589);
    if(r()<.23){
      rect(c,p.deep,x-1,569,3,37);
      circle(c,'#ffe6b0',x+.5,568,3.4);glow(c,x,568,22,'#ffac3b',p.light);
    }
  }
  bankSide(c,W,p,r);
}
