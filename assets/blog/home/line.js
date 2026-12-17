import {min, max, sin, floor, clamp, step, random, tint, alpha, rect, poly, line, circle, glow, bank, deck, layer} from './draw.js';

const car=152, count=6;
export function japanTrain(W,p,scale) {
  const s=1-step(1110,480,W)*.34;
  const length=s*car*count;
  const c=layer(length+190,88,max(scale,1.5));
  c.translate(34,74);
  c.scale(s,s);
  const r=random(41);
  const dark=tint('#0a1124','#28354a',p.day);
  const side=tint('#535275','#c0cdd5',p.day);
  const silver=tint('#9692a8','#ede2ce',p.day);
  const amber=tint('#ffd376','#9ac6df',p.day);
  const lamp=tint('#fff4c3','#d6efff',p.day);
  for(let i=0;i<count;i++) {
    const front=i===count-1;
    c.save(); c.translate(i*car,0);
    rect(c,dark,0,-24,car,-1);
    rect(c,dark,2,-23,car-3,19);
    rect(c,dark,4,-32,car-9,4);
    rect(c,side,11,-34,39,4);rect(c,side,92,-34,39,4);
    for(let k=0;k<9;k++){
      rect(c,dark,13+k*4,-34,2,2);
      rect(c,dark,94+k*4,-34,2,2);
    }
    if(i===1 || i===4){
      line(c,dark,1.7,53,-32,75,-42,59,-48,68,-49);
      line(c,dark,1.1,55,-32,71,-41,59,-48);
      line(c,dark,2,48,-49,78,-49);
    }
    const edge=front?car-8:car-2;
    for(const x of [20,car-20]){
      circle(c,dark,x,-3.7,3.7);circle(c,dark,x+8,-3.7,3.7);
      rect(c,dark,x-4,-7,20,5);
    }
    rect(c,dark,42,-6,69,4);
    poly(c,side,[1,-5,1,-27,5,-31,edge-3,-31,edge,-28,edge,-5]);
    rect(c,silver,4,-31,edge-9,1.2);
    rect(c,dark,2,-26,edge-3,12);
    rect(c,'#c94532',2,-13,edge-3,3.5);
    rect(c,'#ffa446',2,-13,edge-3,.8);
    rect(c,silver,2,-8,edge-3,.8);
    // Tiny commuters, door mullions and fluorescent strips in the carriage windows.
    for(let j=0;j<4;j++){
      const a=6+j*34;
      rect(c,dark,a-1,-27,11,20);
      rect(c,side,a,-26,9,19);
      for(let k=0;k<4;k++) {
        const x=a+[.55,5,12,22][k], w=k<2?3.5:9.2;
        const col=tint(amber,lamp,r(.05,.74));
        rect(c,col,x,-24,w,k<2?10:9);
        rect(c,lamp,x,-24,w,1.5);
        if(r()>.38){
          const height=r(1.8,4.9), u=x+w*.5;
          circle(c,alpha(dark,.86),u,-15-height,1.31);
          rect(c,alpha(dark,.8),u-1.65,-14-height,3.3,height);
        }
        if(k>1) rect(c,alpha(dark,.52),x+w*.44,-24,.65,9);
      }
      rect(c,dark,a+4.3,-26,.6,19);
      glow(c,a+19,-20,25,'#ffad47',p.light*.38,.64);
    }
    if(front){
      poly(c,dark,[edge-3,-31,edge+1,-28,edge+6,-11,edge+6,-6,edge-9,-6,edge-10,-30]);
      poly(c,'#acc4da',[edge,-26,edge+3.7,-14,edge-7,-14,edge-7,-26]);
      rect(c,lamp,edge-8,-27,8,2);
      rect(c,'#ff8930',edge-7,-11,12,2);
      glow(c,edge+6,-10,32,'#ffd37e',p.light,.72);
      glow(c,edge+13,-10,86,'#ffab5b',.45*p.light,.15);
      circle(c,'#fffbdc',edge+5,-10,2.1);
    }
    if(i===0) {
      rect(c,dark,0,-26,5,19);
      circle(c,'#ff4e23',1,-10,1.6);
      glow(c,0,-10,12,'#ff4723',p.light);
    }
    c.restore();
  }
  return {texture:c.canvas,length};
}
export function bridge(c,W,p,region) {
  const small=step(1110,480,W);
  const rail=tint('#080f21','#1a2e46',p.day), metal=tint('#1f2740','#445c73',p.day);
  const s=1-small*.34, base=deck-5, spacing=226*s, alt=base-49*s;
  rect(c,rail,0,base,W,21);rect(c,metal,0,base+1,W,3);
  rect(c,metal,0,base+12,W,1.6);
  rect(c,rail,0,base-2,W,2.4);
  for(let i=-18;i<W;i+=28*s){
    rect(c,rail,i,base-11*s,1.13,14*s);
    rect(c,metal,i+4,base+4,1.4,10);
    line(c,metal,1.23,i+4,base+4,i+27*s,base+13);
  }
  line(c,rail,.96,0,base-11*s,W,base-11*s);
  line(c,rail,.76,0,base-5*s,W,base-5*s);
  for(let x=-spacing*.64;x<W+spacing;x+=spacing) {
    if(region==='jp'||region==='nl'){
      const ht=alt-13*s;
      rect(c,rail,x-1.4,ht-5,3.45,base-ht+6);
      rect(c,rail,x-8,ht+2,30*s,2);
      line(c,rail,1.5,x,alt+12,x+21*s,ht+2);
      rect(c,rail,x+12*s,ht+3,1.8,alt-ht);
      for(let k=0;k<3;k++) rect(c,rail,x+12*s-1,ht+6+k*2,3.6,1);
      c.beginPath(); c.moveTo(x,ht);
      c.quadraticCurveTo(x+spacing*.5,alt+6*s,x+spacing,ht);
      c.strokeStyle=rail; c.lineWidth=1; c.stroke();
      line(c,rail,1,x,alt,x+spacing,alt);
      for(let k=1;k<5;k++){
        const t=k/5;
        line(c,rail,.55,x+spacing*t,ht+2*t*(1-t)*19*s,x+spacing*t,alt);
      }
    }
    glow(c,x,base+9,12,'#ff9246',p.light*.53);
    rect(c,alpha('#ffc775',p.light),x-2,base+8,5,1.5);
    const u=x+48*s;
    poly(c,rail,[u-35*s,base+18,u+35*s,base+18,u+16*s,base+31,u+12*s,bank+35,u-14*s,bank+35,u-16*s,base+31]);
    rect(c,metal,u-14*s,base+33,4*s,bank-base+2);
    rect(c,rail,u-21*s,bank+27,39*s,10);
    rect(c,rail,u-24*s,bank+34,46*s,5);
  }
}

// Copy thin reflected strips, then break the long reflections into short wind ripples.
export function river(W,scale) {
  const r=random(238), h=900-bank;
  const fine=layer(W,h,min(1.5,scale)), rough=layer(W*.37,h*.64,1);
  const glints=[];
  for(let i=0;i<W*1.95;i++){
    const d=r()**1.7;
    glints.push([r(-25,W),d*(h-3),r(1,9)*(1+2*d),r(.3,1.39),r(.07,.43),r(0,7)]);
  }
  let tick=-1;
  return function reflect(c,source,time,p,force){
    const frame=floor(time*22);
    if(frame!==tick||force){
      tick=frame;
      const src=rough.canvas,b=fine;
      rough.drawImage(source,0,(bank-h)*scale,source.width,h*scale,0,0,src.width,src.height);
      rect(b,p.deep,0,0,W,h);
      b.globalAlpha=.70;
      for(let i=0;i<h;i+=1.34) {
        const d=i/h, noise=sin(i*37.46+time*2)+sin(i*16+time*2.9)+sin(i*.7-time*2);
        const shift=(2.8+14*d)*noise;
        const offset=clamp(i+(3+29*d)*sin(i*.26+noise*.97),1,h-4);
        b.drawImage(src,0,(1-offset/h)*src.height-1,src.width,2,shift-4,i,W+8,1.65);
      }
      b.globalAlpha=1;
      b.globalCompositeOperation='screen';
      const cols=['#ffeeb3','#ffb577','#ff976e','#6cafec','#e6eaff'];
      let j=0;
      for(const [x,y,w,th,a,t] of glints){
        const fade=1-y/h;
        b.globalAlpha=a*fade*(.59+sin(t+time*2.4)*.4)*(.67+.33*p.light);
        rect(b,cols[j++%5],x+sin(time*2+t)*w*.62,y,w,th);
      }
      b.globalAlpha=1; b.globalCompositeOperation='source-over';
    }
    c.drawImage(fine.canvas,0,bank,W,h);
  };
}
