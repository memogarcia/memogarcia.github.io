// Logical scene units. The train deck is at y=658, the river starts at y=685.
export const H = 900, bank = 685, deck = 658;
export const { abs, min, max, sin, cos, PI, floor, round, pow, sqrt, exp } = Math;
export const clamp = (x, a=0, b=1) => max(a, min(b, x));
export const mix = (a,b,t) => a + t * (b-a);
export const ease = v => v*v*(3-2*v);
export const step = (a,b,t) => ease(clamp((t-a)/(b-a)));
export function random(seed) {
  return (lo=0,hi=1) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return lo+(hi-lo)*seed/4294967296;
  };
}
const hex = new Map();
function parse(color) {
  if(!hex.has(color)) hex.set(color,[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)));
  return hex.get(color);
}
export function tint(a,b,t) {
  const x=parse(a), y=parse(b);
  let s='#';
  for(let i=0;i<3;i++) s+=round(mix(x[i],y[i],clamp(t))).toString(16).padStart(2,'0');
  return s;
}
export function alpha(c,v) {
  return c+round(255*clamp(v)).toString(16).padStart(2,'0');
}
export function layer(w,h,scale=1) {
  const canvas=document.createElement('canvas');
  canvas.width=Math.ceil(w*scale);
  canvas.height=Math.ceil(h*scale);
  const c=canvas.getContext('2d');
  c.scale(scale,scale);
  return c;
}
export function rect(c,fill,x,y,w,h) {
  c.fillStyle=fill; c.fillRect(x,y,w,h);
}
export function path(c,p) {
  c.beginPath();
  c.moveTo(p[0],p[1]);
  for(let i=2; i<p.length; i+=2) c.lineTo(p[i],p[i+1]);
}
export function line(c,stroke,width,...p) {
  path(c,p); c.strokeStyle=stroke; c.lineWidth=width; c.stroke();
}
export function poly(c,fill,p) {
  path(c,p); c.closePath(); c.fillStyle=fill; c.fill();
}
export function circle(c,fill,x,y,r) {
  c.beginPath(); c.arc(x,y,r,0,2*PI); c.fillStyle=fill; c.fill();
}
export function gradient(c,x1,y1,x2,y2,...stops) {
  const g=c.createLinearGradient(x1,y1,x2,y2);
  stops.forEach((color,i)=>Array.isArray(color)?g.addColorStop(...color):g.addColorStop(i/(stops.length-1),color));
  return g;
}
export function glow(c,x,y,r,color,a=1,sy=1) {
  c.save(); c.translate(x,y); c.scale(1,sy);
  const g=c.createRadialGradient(0,0,0,0,0,r);
  for(const [t,s] of [[0,1],[.1,.74],[.3,.4],[.65,.105],[1,0]]) g.addColorStop(t,alpha(color,a*s));
  rect(c,g,-r,-r,2*r,2*r); c.restore();
}

// Sky, clouds in shade and light, haze, distant buildings, near buildings, water, twilight, lamps.
const midnight = ['#040a1d','#071735','#122955','#233c70','#3c5992','#1c3160','#637aaa','#314473','#152952','#0c1a36','#040f23',0,1];
const blue     = ['#070f2f','#142963','#314a94','#846ba4','#f59d89','#403d7a','#ea8d92','#856692','#3c3e70','#141e3d','#081329',.36,1];
const sunset   = ['#0a1940','#1d3a7c','#5664ac','#e18998','#ffbf74','#44447c','#ffae8d','#cd7983','#53436a','#222043','#10132d',1,.98];
const gold     = ['#234781','#647fb7','#daa0ad','#ffb875','#ffde86','#aa7187','#ffdc9b','#f8a572','#a66469','#45314a','#151e33',1,.56];
const morn     = ['#426ea8','#7ea5cc','#e5cac9','#ffdfb6','#fff0c9','#afa6be','#ffeaca','#dfbcae','#807593','#423e5b','#1f304b',.4,.18];
const daylight = ['#144887','#327bc4','#81c3e9','#addff6','#fff2df','#96c4e3','#fffdf5','#aed2e9','#658bad','#314e73','#173456',0,.03];
const late     = ['#29588b','#639ad0','#a3c4e9','#f8dbbc','#ffe2a6','#97a7c6','#fff5de','#e1bab0','#7b7892','#39476a','#152845',.15,.06];
const stops=[[0,midnight],[4.5,midnight],[5.3,blue],[5.85,sunset],[6.4,gold],[7.2,morn],[9.25,daylight],
             [14.2,daylight],[16.5,late],[17.5,gold],[18.4,sunset],[19.25,blue],[20.55,midnight],[24,midnight]];
export function palette(hour) {
  let i=1;
  while(hour>stops[i][0] && i<stops.length-1) i++;
  const [a,p]=stops[i-1], [b,q]=stops[i];
  const f=clamp((hour-a)/(b-a));
  const [top,high,mid,low,horizon,shade,lit,haze,far,near,deep,heat,light]=
    p.map((s,k)=>typeof s==='string'?tint(s,q[k],f):mix(s,q[k],f));
  return {hour,top,high,mid,low,horizon,shade,lit,haze,far,near,deep,heat,light,day:1-light};
}
