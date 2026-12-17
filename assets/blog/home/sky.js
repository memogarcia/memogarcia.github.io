import {abs, min, max, sin, PI, pow, floor, round, clamp, step, ease, mix, random, tint, alpha, rect, poly, line, gradient, circle, glow, layer} from './draw.js';

// A cloud field in perspective. Bake density and the sunlit undersides once per size.
function field() {
  const r=random(52845), a=new Float32Array(65536);
  for(let i=0;i<a.length;i++) a[i]=r(-1,1);
  return (x,y)=>{
    const u=floor(x),v=floor(y), i=(u+v*256)&65535, tx=ease(x-u),ty=ease(y-v);
    return mix(mix(a[i],a[(i+1)&65535],tx), mix(a[(i+256)&65535],a[(i+257)&65535],tx),ty);
  };
}
export function clouds(W) {
  const noise=field(), scale=min(1.25,2020/W), w=Math.ceil(W*scale), h=Math.ceil(580*scale);
  const ink=new Float32Array(w*h);
  for(let j=0;j<h;j++) {
    const y=j/scale, v=y/580, d=1.5-v, size=.006/d;
    const long=1.07*pow(1-v,1.6);
    for(let i=0;i<w;i++) {
      const x=i/scale, u=x/W, dx=x-.63*W;
      const rim=step(.53,.95,u)*.68+step(.26,0,u)*.26;
      const envelope=step(.57,.93,v)*.30+rim-long-.46;
      if(envelope < -1.35){ ink[w*j+i]=-2; continue; }
      // The streaks converge towards a vanishing point just above the skyline.
      const px=dx*size, py=(y-530)*.016/(d*d)+abs(dx)*.001+5.8;
      const m=noise(px*.69,py*.73+12);
      let n=.61*m+.36*noise(px*1.45,py*1.4+3+m*.68);
      n+=.19*noise(px*3.7+11,py*2.8+n)+.12*noise(px*8.7,py*5.9+n);
      n+=.067*noise(px*16.6,py*10.3+4)+.039*noise(px*33,py*22);
      ink[w*j+i]=n+envelope;
    }
  }
  const shadow=layer(w,h), edge=layer(w,h);
  const mask=shadow.createImageData(w,h), light=shadow.createImageData(w,h);
  for(let y=0;y<h;y++) {
    const delta=w*max(1,round(9*(1.03-y/h)));
    for(let x=0;x<w;x++){
      const k=y*w+x, f=ink[k];
      if(f<-.16)continue;
      const density=step(-.16,.10,f)*(.5+.42*step(0,.6,f));
      const glint=step(-.11,.08,f)*step(.12,-.11,ink[k+delta]??0)*step(.38,.75,y/h);
      const a=max(.85*density,glint);
      mask.data[k*4+3]=255*a;
      light.data[k*4+3]=255*min(1,glint*.93+.12*step(-.15,.1,f));
    }
  }
  shadow.putImageData(mask,0,0);
  edge.putImageData(light,0,0);
  return (c,p)=>{
    for(const [s,col] of [[shadow,p.shade],[edge,p.lit]]) {
      s.globalCompositeOperation='source-in';
      rect(s,col,0,0,w,h);
      // Restore the stored alpha when scrubbing through many hours.
      s.globalCompositeOperation='source-over';
      c.drawImage(s.canvas,0,0,W,580);
    }
  };
}
export function sky(c,W,p,clouds) {
  const {heat,light,hour}=p, portrait=step(1180,510,W);
  const sky=gradient(c,0,0,0,551,p.top,[.4,p.high],[.68,p.mid],[.86,p.low],p.horizon);
  rect(c,sky,0,0,W,595);
  const setX=W*(.59-.09*portrait);
  glow(c,setX,520,W*.51,'#ff9947',heat*.88,240/(W*.51));
  glow(c,setX,523,400,'#ffdc7f',heat*.95,.34);
  const r=random(604);
  c.save(); c.globalCompositeOperation='screen';
  for(let i=0;i<W*.52;i++) {
    const x=r(0,W),y=r(0,480),b=r(),s=pow(b,8);
    const a=light*step(420,110,y)*mix(.19,.69,b)*(1-.84*step(100,180,y)*step(.56,.4,x/W));
    circle(c,alpha('#fffcf4',a),x,y,.25+s*.94);
    if(s>.6)glow(c,x,y,2+6*s,'#d9eaff',a*.55);
    if(s>.92) {
      line(c,alpha('#abcdef',a*.6),.62,x-3,y,x+3,y);
      line(c,alpha('#c5ddff',a*.64),.65,x,y-3.6,x,y+3.6);
    }
  }
  c.restore();

  const solar=clamp((hour-5.97)/12.14);
  if(solar>0 && solar<1){
    const x=W*(W<1050?.62-.31*solar:.85-.28*solar), y=555-(W<1050?147:392)*sin(PI*solar);
    glow(c,x,y,W<1050?125:245,'#fff2b3',.66);
    glow(c,x,y,68,'#fff0bb',.86);
    circle(c,'#fff9da',x,y,W<1050?17:25);
  }
  if(light>.28) {
    const tr=(hour<12?hour+24:hour)-18.4;
    const narrow=W<1050;
    const x=W*(narrow?.317-.048*sin(tr*.39):.638-.026*sin(tr*.39));
    const y=narrow?410-7*sin(.46*tr):141-23*sin(.46*tr);
    const rad=18-portrait*4.2;
    c.save(); c.translate(x,y); c.rotate(-.39);
    c.globalAlpha=step(.28,.95,light);
    glow(c,0,0,rad*4.8,'#fff4c7',.15);
    glow(c,0,0,rad*1.6,'#ffdf98',.22);
    c.beginPath(); c.arc(0,0,rad,-1.63,1.14,true);
    c.bezierCurveTo(-rad*.69,rad*.73,-rad*.9,-rad*.36,-.059*rad,-rad*.998);
    c.fillStyle='#fff6cb'; c.fill();
    c.restore();
  }
  clouds(c,p);
  // Last bands of haze pick up the brightest light just above the rim.
  const q=random(117);
  for(let i=0;i<95;i++) {
    const x=q(-200,W),y=q(378,556),l=q(13,310);
    const a=q(.05,.47)*step(351,490,y);
    const g=gradient(c,x,y,x+l,y,alpha(p.lit,0),alpha(p.lit,a),alpha(p.lit,0));
    poly(c,g,[x,y,x+l*.3,y-q(.6,4),x+l*.68,y-1,x+l,y+q(-4,2),x+l*.63,y+q(.3,1.6)]);
  }
  const shade=gradient(c,0,0,W,0,alpha('#06112e',.4),[.24,alpha('#091331',.25)],[.63,'#09133100'],'#0b0d2221');
  rect(c,shade,0,0,W,570);
}

export function mountains(c,W,p) {
  const r=random(7732), n=field(), small=step(950,470,W);
  const x=W*(.36-.06*small),top=441+small*50,base=573,span=(base-top)*2.92;
  const shape=u=>top+(base-top)*pow(clamp((abs(u)-.06)/.94),.77)+
    n(u*34,52)*2.7+n(u*121,21)*1.6+n(u*9,25)*2.8;
  const sides=[];
  for(let i=-span;i<=span;i+=1.3) sides.push(x+i,shape(i/span));
  const blu=tint(p.far,p.mid,.26);
  poly(c,gradient(c,0,top,0,base,blu,tint(blu,p.haze,.7)),[...sides,x+span,base,x-span,base]);
  // Ridges fan out from the crater. A broken snow cap catches the western light.
  for(let i=0;i<380;i++){
    const u=r(-.33,.33), dx=u*span, y=shape(u), sign=u>0?1:-1;
    const len=pow(clamp(.36-abs(u)),.72)*(base-top)*r(.13,.93);
    const light=n(36*u,31)*.84+.34*sign+r(-.28,.29);
    const color=tint(p.far, tint('#fff0e4',p.horizon,.58+.28*p.light),clamp(.53+.48*light));
    const k=sign*len*r(.45,1.58)*step(.01,.135,abs(u));
    poly(c,alpha(color,r(.35,.91)),[x+dx-3,y+.4,x+dx+3,y+.86,x+dx+k*.43+3,y+len*.4,x+dx+k,y+len,x+dx+k*.45-2,y+len*.55]);
  }
  for(let k=0;k<4;k++) {
    const ridge=[];
    for(let j=0;j<W+3;j+=1.45) {
      const u=j/W,edge=pow(abs(u-.5)*2,2);
      const y=527+20*k+n(j*.007,k*13)*14+n(j*.027,k*9)*4.7+r(-1.7,1.7)-edge*(61-k*7);
      ridge.push(j,y);
    }
    poly(c,tint(p.haze,p.far,.37+k*.17),[0,635,...ridge,W,635]);
  }
}
