import {PI, sin, cos, step, random, tint, alpha, rect, line, poly, gradient, circle, glow} from './draw.js';
import {ridge, pane, tree, bankSide} from './places.js';

function cathedral(c,p,r,x,y,s){
  c.save();c.translate(x,y);c.scale(s,s);
  const ink=p.near, stone=tint('#a49073',p.far,.44), trim=tint('#ffe3ad',p.lit,.28);
  const roof=tint('#197970',p.far,.41), patina=tint('#4fb3a1',p.mid,.45);
  const arch=(x,y,w,h,col)=>{
    rect(c,col,x-w/2,y+w/2,w,h-w/2);circle(c,col,x,y+w/2,w/2);
  };
  // Octagonal copper roof. Each face has a lit seam and a shadowed edge.
  function cupola(x,y,w,h){
    c.save();c.translate(x,y);c.scale(w/58,h/58);
    const faces=[-1,-.78,-.38,0,.38,.78,1];
    for(let i=0;i<6;i++){
      const a=faces[i],b=faces[i+1];
      c.beginPath();c.moveTo(a*58,0);
      c.bezierCurveTo(a*56,-40,a*32,-46,a*13,-56);
      c.lineTo(b*13,-56);
      c.bezierCurveTo(b*32,-46,b*56,-40,b*58,0);c.closePath();
      c.fillStyle=[roof,patina,tint(roof,patina,.72),roof,tint(roof,ink,.32),ink][i];
      c.fill();c.strokeStyle=tint(roof,ink,.32);c.lineWidth=1.7;c.stroke();
      c.beginPath();c.moveTo(a*58+1,0);c.bezierCurveTo(a*56+1,-40,a*32+1,-46,a*13+1,-56);
      c.strokeStyle=alpha(trim,i>3?.29:.58);c.lineWidth=1;c.stroke();
    }
    rect(c,ink,-14,-61,28,6);rect(c,trim,-14,-61,28,1.5);
    rect(c,ink,-61,-3,122,6);rect(c,trim,-60,1,120,2);c.restore();
  }
  const cross=(x,y,h)=>{
    line(c,ink,2,x,y,x,y-h);line(c,ink,2,x-h*.24,y-h*.72,x+h*.24,y-h*.72);
  };
  rect(c,stone,-55,-174,110,121);
  rect(c,gradient(c,-58,0,58,0,stone,tint(stone,trim,.33),stone,ink),-55,-174,110,60);
  for(let k=-3;k<=3;k++){
    arch(k*14,-163,10,35,ink);arch(k*14,-161,6,31,trim);
    rect(c,stone,k*14-.7,-158,1.4,29);
    if(k%2===0)glow(c,k*14,-137,19,'#ffbd56',.68*p.light,1.5);
  }
  rect(c,ink,-60,-174,120,5);rect(c,trim,-60,-172,120,1.3);
  cupola(0,-175,59,65);
  rect(c,ink,-10,-258,20,18);
  for(let i=-1;i<=1;i++)arch(i*6,-256,3,13,trim);
  cupola(0,-259,12,13);
  cross(0,-272,22);
  poly(c,ink,[-149,0,-149,-82,-100,-134,72,-134,105,-88,169,-72,170,0]);
  rect(c,stone,-97,-74,192,74);
  for(const u of [-79,79]){
    rect(c,stone,u-20,-135,40,143);rect(c,ink,u+9,-135,11,143);
    for(let i=0;i<3;i++)arch(u-14+9*i,-127,6,30,ink);
    for(const at of [-139,-96,-90]){
      rect(c,ink,u-23,at,46,6);rect(c,trim,u-23,at+1,46,2);
    }
    cupola(u,-140,21,17);
    cross(u,-156,14);
    for(const a of [-18,18]){
      rect(c,ink,u+a-3,-147,6,13);
      circle(c,trim,u+a,-147,2);
    }
    glow(c,u-4,-95,21,'#ffbf61',p.light*.49);
  }
  poly(c,stone,[-62,0,-62,-98,0,-144,62,-98,62,0]);
  line(c,ink,7,-65,-98,0,-146,65,-98);
  line(c,trim,2,-65,-98,0,-146,65,-98);
  cross(0,-144,22);
  for(let i=0;i<380;i++){
    const u=r(-57,57),v=r(-96,-5);
    rect(c,alpha(ink,r(.06,.28)),u,v,r(2,6),2.1);
  }
  circle(c,ink,0,-88,24);circle(c,trim,0,-88,21);circle(c,stone,0,-88,19.5);
  for(let i=0;i<12;i++){
    const u=14*cos(PI*i/6),v=-88+14*sin(PI*i/6);
    circle(c,ink,u,v,3.8);circle(c,trim,u,v,2.7);
  }
  circle(c,ink,0,-88,9);circle(c,trim,0,-88,6);
  glow(c,0,-88,52,'#ff9a38',.58*p.light);
  for(let x=-1;x<=1;x++){
    arch(x*28,-53,22,54,ink);arch(x*28,-50,16,50,trim);
  }
  c.restore();
}
function terrace(c,p,r,x,y,s,index){
  const colors=['#ef9663','#fcdf94','#c9574b','#fff5dd','#3b9d9c','#e1b6bb','#ffc14b','#e6e1d8','#678cca','#d65f69','#9db871'];
  const wall=tint(colors[index%colors.length],p.near,.07+.22*p.light);
  const slate=tint(p.near,'#696780',.36);
  c.save();c.translate(x,y);c.scale(s,s);
  const floors=r()>.57?3:2,top=-floors*25-4;
  rect(c,wall,0,top,54,-top);
  rect(c,alpha(p.near,.43),50,top,4,-top);rect(c,p.near,0,-4,54,4);
  poly(c,slate,[-2,top,7,top-19,50,top-19,55,top]);
  for(let i=0;i<5;i++)rect(c,alpha(p.deep,.22),6-i,top-18+i*3.7,44+i*1.5,1);
  rect(c,p.deep,-2,top-1,58,3);
  rect(c,p.near,40,top-27,9,15);rect(c,wall,41,top-27,5,14);
  rect(c,p.deep,39,top-28,11,3);
  for(let j=0;j<2;j++)rect(c,p.near,41+4*j,top-32,3,5);
  for(let i=0;i<floors;i++){
    for(let j=0;j<3;j++){
      const u=7+16*j,v=top+7+i*25;
      if(i===floors-1&&j===1){
        rect(c,p.deep,u-2,-23,12,23);
        rect(c,colors[(index+4)%11],u,-17,8,17);
        rect(c,'#ffeaac',u,-21,8,3);
        circle(c,'#fff6cc',u+6,-9,1);continue;
      }
      rect(c,'#eee4c8',u-1.5,v-1,10,15);
      pane(c,p,r,u,v,7,12,true,.64);
      rect(c,'#ece0c7',u-2,v+13,11,1.5);
    }
  }
  c.restore();
}
export function ireland(c,W,p){
  const r=random(466),sm=step(1130,664,W),s=1-.42*sm;
  for(let k=0;k<4;k++){
    const col=tint(p.haze,p.far,.45+k*.16);
    const y=460+17*k+42*sm;
    ridge(c,W,r,u=>y+16*sin(u*14-k)+8*cos(u*29+4*k),col,1.34);
    if(k===2){
      const x=W*.52;
      poly(c,col,[x-17,y+30,x-17,y-47,x-11,y-47,x,y-127*s,x+11,y-47,x+17,y-47,x+17,y+30]);
    }
  }
  for(let i=-44;i<W+40;i+=r(15,29)){
    const y=r(486,532)+sm*12;
    rect(c,p.far,i,y,31,80);
    poly(c,p.near,[i-4,y,i+14,y-17,i+33,y]);
  }
  cathedral(c,p,r,W*(.753-.03*sm),521+sm*11,1.015-.503*sm);
  for(let i=-44;i<W+55;i+=r(11,38))tree(c,r,p,i,543,r(26,89)*s,.9);
  for(let i=0,x=-46;x<W+46;i++){
    const z=(.91+.15*sin(x*.009)+r(-.04,.13))*s;
    terrace(c,p,r,x,544,z,i);
    x+=53*z;
  }
  rect(c,p.near,-44,544,W+88,13);
  rect(c,p.lit,-44,545,W+88,1.5);
  for(let x=-12;x<W+16;x+=r(49,96)){
    rect(c,p.deep,x-1,518,2,29);circle(c,'#fff2bc',x,517,2.6);
    glow(c,x,517,19,'#ff9822',p.light*.8);
  }
  // Reflections of the Long Walk between the quay and the rails.
  rect(c,gradient(c,0,555,0,640,tint(p.mid,p.far,.6),p.far,p.deep),-42,555,W+84,132);
  for(let i=0;i<W*2.1;i++){
    const x=r(-36,W+36),y=r(555,623);
    rect(c,alpha(r()<.44?p.deep:p.lit,r(.1,.54)*(627-y)/72),x,y,r(2,22),r(.5,1.7));
  }
  bankSide(c,W,p,r);
}

// A Galway hooker with its three russet sails.
export function sails(c,W,p,t){
  const s=1.11-.51*step(1130,660,W),x=W*(.415+.022*sin(.146*t)),y=601+.9*sin(1.61*t);
  const red=tint('#c64623',p.deep,.25*p.light),shade=tint(red,p.deep,.47);
  c.save();c.translate(x,y);c.scale(s,s);c.rotate(.016*sin(t*1.26));
  line(c,p.deep,2.3,9,-2,9,-109);
  line(c,p.deep,1.6,-53,-15,8,-107,75,-16,41,-12);
  line(c,p.deep,2.1,-51,-20,5,-20,6,-84,-48,-107);
  poly(c,red,[-45,-104,5,-82,5,-22,-49,-22,-43,-62]);
  poly(c,shade,[-45,-103,-28,-97,-37,-23,-49,-22,-43,-62]);
  poly(c,red,[13,-93,35,-26,14,-22]);
  poly(c,shade,[20,-89,68,-19,40,-25]);
  for(let i=0;i<4;i++)line(c,alpha('#ffba75',.5),.9,-40+i*11,-102+i*5,-44+i*12,-23);
  line(c,'#f3a460',1,-43,-104,5,-83,5,-22);
  poly(c,p.deep,[-55,-16,-12,-11,23,-11,57,-17,43,-2,36,1,-41,1]);
  line(c,'#e1bc70',1.6,-53,-14,-18,-9,25,-9,54,-15);
  for(let i=0;i<6;i++)rect(c,alpha(p.lit,.61),-69+i*14,1.4+sin(i*4+t)*1.1,18,1.1);
  c.restore();
}
