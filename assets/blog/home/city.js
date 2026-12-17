import {abs, min, max, pow, floor, clamp, step, mix, random, tint, alpha, rect, poly, line, gradient, circle, glow, bank} from './draw.js';

function beacon(c,x,y,a,rad=1.3){
  glow(c,x,y,rad*6,'#ff2f27',a*.62);
  circle(c,alpha('#ff473a',a),x,y,rad);
  circle(c,alpha('#ffbaa0',a),x,y,rad*.6);
}
function tower(c,x,y,h,p) {
  const day=p.day, light=p.light, r=random(323);
  const iron=tint('#a13429','#db5737',light);
  const beam=tint('#e14b20','#ff9d34',light);
  const lit=tint('#df5027','#ffe483',light);
  const white=tint('#eee4ce','#ffedca',light);
  const black=tint('#4c3544','#201632',light);
  const red=tint('#ab342a','#ff5632',light);
  c.save(); c.translate(x,y-h); c.scale(h/425,h/425);
  glow(c,0,262,127,'#ff6930',.27*light,1.65);
  glow(c,0,144,54,'#ff6122',.29*light,2.4);
  // The red and white antenna above the upper observatory.
  rect(c,black,-.64,0,1.28,127);
  for (let i=0;i<12;i++) {
    const w=1.08+i*.34, y=8.5+i*8.2;
    rect(c,i%4<2?red:white,-w/2,y,w,8.35);
    line(c,alpha(white,.56),.7,w*.22,y,w*.22,y+8.3);
    rect(c,iron,-w*.68,y,w*1.36,.7);
    if(i%3===2) rect(c,lit,-w*.56,y-.7,w*1.12,1);
  }
  beacon(c,0,1.55,light+.35,1.57);
  // Tapered lattices with opposing diagonal braces on the near and far faces.
  const wid=y=>y<238?4.2+(y-97)*.066:13.5+pow((y-238)/187,1.81)*53;
  function truss(top,bottom,steps) {
    for(let k=0;k<steps;k++) {
      const y1=mix(top,bottom,k/steps), y2=mix(top,bottom,(k+1)/steps);
      let a=wid(y1),b=wid(y2), w=.55+1.5*b/65;
      const paint=(y1<218 && (y1>182 || (y1<156 && y1>129)))?white:beam;
      line(c,iron,w*1.2,-a,y1,a,y1);
      line(c,lit,w*.62,-a,y1-.5,a,y1-.5);
      const inner=y2>338?.36:0;
      for(const s of [-1,1]) {
        line(c,alpha(iron,.73),w,0,y1,s*b,y2);
        line(c,red,w,s*a,y1,s*b*inner,y2);
        line(c,paint,w*.7,s*a*inner,y1,s*b,y2);
        line(c,iron,w*2.1,s*a*.71,y1,s*b*.71,y2);
        line(c,paint,w*1.3,s*a*.68,y1,s*b*.68,y2);
        line(c,red,w*2.4,s*a,y1,s*b,y2);
        line(c,lit,w*1.03,s*(a-1),y1,s*(b-1),y2);
        if(k%2===1){
          const lx=s*(a-.7);
          glow(c,lx,y1,7,'#ff791a',.87*light);
          circle(c,lit,lx,y1,1.2);
        }
      }
      if(y2<342) {
        rect(c,iron,-a*.28,y1,a*.56,y2-y1);
        rect(c,red,-a*.14,y1,a*.28,y2-y1);
        line(c,paint,.64,0,y1,0,y2);
      }
    }
  }
  truss(96,229,15); truss(229,321,8);truss(321,365,3);truss(365,425,3);
  function deck(y,w,h) {
    const l=-w/2;
    poly(c,black,[l*.82,y-3,-l*.82,y-3,-l,y,-l*.87,y+h,l*.87,y+h,l,y]);
    rect(c,iron,l*.98,y,w*.98,h*.63);
    for(let k=0;k<2;k++) {
      const v=y+h*(k*.38+.1);
      rect(c,lit,l*.94,v,w*.94,h*.21);
      for(let i=l*.9;i<-l*.88;i+=2.4)rect(c,alpha(black,r(.5,1)),i,v,.85,h*.21);
    }
    for(const k of [0,.84,1]) rect(c,k===.84?red:lit,l,y+k*h,w,1.1);
    beacon(c,l,y,light+.2,1.2); beacon(c,-l,y,light+.2,1.2);
    glow(c,0,y+h*.5,w*.84,'#ff892b',.39*light,.51);
  }
  deck(103,18,10); deck(221,48,20);
  for(const y of [87,115,133,177,207,256,277,318]){
    const w=wid(y)+2;
    rect(c,black,-w,y,2*w,1.4);
    rect(c,lit,-w,y,2*w,.71);
  }
  for(const y of [89,139,189,276,320])beacon(c,wid(y),y,light+.14,1.3);
  c.restore();
}

const lamps=['#ffd386','#f8c078','#ffc278','#ff985d','#fff1c3','#ffdbab','#99ceff','#c7eaff','#81bff2'];
function block(c,x,y,w,base,k,p,r,hero=false) {
  const h=base-y, right=x+w, side=w*r(.15,.36);
  const face=tint(p.far,p.deep,clamp(k*.245+r(-.06,.16)));
  const bright=tint(face,p.haze,r(.06,.22)+p.day*.08);
  const left=x+w*.5<c.canvas.width*.46;
  const wing=left?right-side:x;
  const grid=max(2,1.55+k*1.22), hh=grid*r(.88,1.35), dx=grid*r(.7,1.6);
  const windows=r(.24,.82), mode=r(), rate=r(),tone=floor(r(0,9));
  rect(c,face,x,y,w,h);
  rect(c,bright,wing,y,side,h);
  const tilt=r(-1.9,0);
  rect(c,face,x+w*.17,y+tilt,w*.64,-tilt+.5);
  for(let i=0;i<(hero?7:3);i++) {
    const wd=r(.06,.38)*w, ht=r(.3,min(h*.13,w*.21));
    rect(c,r()>.3?face:bright,r(x+1,right-wd-1),y-ht,wd,ht+1);
  }
  if(r()<.23 || hero) {
    const px=x+w*r(.18,.88), ht=r(3,6)*grid;
    line(c,face,min(1.6,w*.05),px,y,px,y-ht);
    line(c,face,1,px-w*.06,y-ht*.65,px+w*.06,y-ht*.65);
    if(w>22) beacon(c,px,y-ht,p.light,1.05);
  }
  if(w>28 && r()>.3){
    line(c,alpha(p.lit,.5),1,x,y,right,y);
    beacon(c,x+2,y-1,p.light,.91);beacon(c,right-2,y-1,p.light,.91);
  }
  const winW=dx*r(.37,.82), winH=hh*r(.26,.63);
  for(let yy=y+2.6; yy<base-1; yy+=hh) {
    const floorOn=r(0,1);
    if(mode<.42) rect(c,alpha(bright,.74),x,yy-.9,w,.68);
    if(rate>.75 && floorOn>.84){
      rect(c,alpha(lamps[tone],.1+.5*p.light),x+1,yy,w-2,1.1);
    }
    for(let xx=x+1.6;xx<right-winW*.63;xx+=dx) {
      const pwr=r(), a=r(.34,1), hue=r(), color=r();
      if(floorOn<.18 || pwr>windows*1.09) continue;
      const col=hue<.71?lamps[tone]:lamps[floor(color*9)];
      const intensity=pwr<windows*.52?.32:.97;
      const intensity2=a*(.10+intensity*p.light)*(.53+k*.154);
      c.globalAlpha=min(1,intensity2);
      rect(c,col,xx,yy,min(winW,right-xx),min(winH,base-yy));
      c.globalAlpha=1;
      if(pwr>.6 && hue>.9 && w>30 && intensity2>.53)
        glow(c,xx,yy,6,col,.44*p.light);
    }
  }
  if(mode>.64) for(let i=x+1;i<right;i+=dx*2)rect(c,alpha(bright,.68),i,y,1,h);
  if(hero && w>26) {
    const edge=left?right-2:x+2;
    rect(c,alpha(lamps[tone],p.light*.68),edge,y+2,1,h-3);
    rect(c,alpha(p.lit,.6),x+.7,y+4,w-1,.97);
  }
}
export function city(c,W,p) {
  const portrait=step(1140,747,W);
  const tx=W*(.741-.028*portrait);
  const th=434-portrait*191;
  for(let k=0;k<5;k++) {
    const r=random(921+k*17);
    let x=-18;
    const base=[579,606,629,659,bank][k];
    const scale=1-portrait*.33;
    while(x<W){
      const edge=pow(abs(x/W-.47)*1.96,2);
      const w=r(8+k*4,20+k*10)*scale;
      let h=(r(9,51)+r(0,34)*k*.49+edge*r(27,75))*scale;
      if(k===1 || k===2) h+=r(0,104)*step(.44,.82,x/W)*scale;
      if(x>W*.85 && x<W*.952) h=min(h,(base-426)*scale);
      if(k>=3 && abs(x-tx)<th*.17) h=max(h*.57,base-(602+portrait*20)+r(-6,17));
      block(c,x,base-h,w,base,k,p,r);
      x+=w*r(.70,1.04);
    }
    if(k===1) {
      // Set the high rises by hand to leave breathing room at the mountain and the spire.
      const landmarks=[
        [-.007,223,60],[.04,161,38],[.106,120,39],[.148,131,20],[.212,88,28],
        [.432,86,18],[.508,105,29],[.558,161,39],[.588,179,32],[.623,124,42],
        [.655,101,18],[.783,163,44],[.808,198,30],[.858,147,38],[.907,154,48],[.96,209,46]
      ];
      for(const [u,h,b] of landmarks) {
        const x=W*u, w=min(W/24,b*scale);
        block(c,x,618-h*scale,w,624,2,p,r,true);
      }
    }
    if(k===2)tower(c,tx,631+portrait*14,th+20,p);
    if(k<4){
      const g=gradient(c,0,base-61,0,base,alpha(p.haze,0),alpha(p.haze,.23-k*.04));
      rect(c,g,0,base-61,W,61);
    }
  }
  const r=random(372);
  rect(c,p.deep,0,bank-14,W,22);
  for(let i=0;i<W;i+=r(4,17)) {
    const y=bank-r(6,14), col=lamps[floor(r(0,9))];
    const power=p.light*r(.52,1);
    glow(c,i,y,10,col,power*.73);
    rect(c,alpha(col,power),i,y,r(1,3),1.7);
  }
}
