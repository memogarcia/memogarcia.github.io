import {panorama} from './scene.js';
import {riverSound} from './audio.js';
import {step, clamp, mix, ease} from './draw.js';

const $ = s=>document.querySelector(s);
const $$ = s=>[...document.querySelectorAll(s)];
const scene=panorama($('canvas'));
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const cover=$('.cover'), range=$('#hour'), place=$('.place'), time=$('output');
const pause=$('.pause'), sound=$('.sound');
const dusk=Number(range.value);
let minute=dusk, running=!motion.matches, visible=true, animation=0, moving=null;
let listening=false, audio=null, live=false, source=null;
let seconds=0, direction=0, last=0, mx=0,my=0, refresh=true;
const pad=n=>String(n).padStart(2,'0');
const label=m=>pad(Math.floor(m/60))+':'+pad(m%60);
const stops={
  mx:{name:'Mexico', zone:'America/Mexico_City', greeting:'Bienvenidos', lang:'es', clock:'Manzanillo'},
  ie:{name:'Ireland',zone:'Europe/Dublin',greeting:'Fáilte',lang:'ga',clock:'Galway'},
  nl:{name:'Netherlands',zone:'Europe/Amsterdam',greeting:'Welkom',lang:'nl', clock:'Amsterdam'},
  jp:{name:'Japan',zone:'Asia/Tokyo',greeting:'いらっしゃいませ',lang:'ja'}
};
const countries=Object.keys(stops);
let country='jp', zone, formatDay, formatClock;
function localMinute(){
  const [h,m]=formatClock.format(Date.now()).split(':').map(Number);
  return h*60+m;
}
function selectCountry(code){
  const info=stops[code];
  const dir=countries.indexOf(code)-countries.indexOf(country);
  if(dir)direction=motion.matches?0:dir;
  country=code;
  cover.dataset.region=country;
  $$('.route button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.stop===country)));
  zone=info.clock||info.name;
  $('.country').textContent=zone;
  $('.greeting span').textContent=info.greeting;
  $('.greeting').lang=info.lang;
  if(dir && running && !motion.matches){
    $('.greeting').animate([{opacity:0,transform:'translateY(5px)'},{opacity:1,transform:'translateY(0)'}],{duration:560,easing:'ease-out'});
  }
  range.setAttribute('aria-label','Time of day in '+zone);
  place.setAttribute('aria-label','Current time in '+zone);
  formatDay=new Intl.DateTimeFormat('en-GB',{timeZone:info.zone,day:'numeric',month:'short',year:'numeric'});
  formatClock=new Intl.DateTimeFormat('en-GB',{timeZone:info.zone,hourCycle:'h23',hour:'2-digit',minute:'2-digit'});
  // A post represents one instant. Travel changes the local date too.
  for(const btn of $$('.visit')){
    const row=btn.closest('li'),day=row.querySelector('time');
    const at=new Date(day.dateTime),stamp=formatClock.format(at);
    day.textContent=formatDay.format(at);
    btn.dataset.time=stamp;
    btn.querySelector('span').textContent=stamp;
    btn.setAttribute('aria-label','Show '+info.name+' at '+stamp+' for '+row.querySelector('a').textContent);
  }
  clock(live);
  seek(live?localMinute():(moving?.to??minute));
}
const route=$('.route');
for(const b of $$('.route button')) {
  b.addEventListener('click',()=>selectCountry(b.dataset.stop));
  b.addEventListener('keydown',event=>{
    const key=event.key;
    if(!['ArrowLeft','ArrowRight','Home','End'].includes(key))return;
    event.preventDefault();
    const i=key==='End'?3:key==='Home'?0:(countries.indexOf(b.dataset.stop)+(key==='ArrowRight'?1:3))%4;
    route.children[i].focus({preventScroll:true});route.children[i].click();
  });
}
let touchX=0,touchY=0;
cover.addEventListener('touchstart',e=>{
  if(e.touches.length!==1 || e.target.closest('a,button,input,.controls')){touchX=null;return}
  touchX=e.touches[0].clientX;touchY=e.touches[0].clientY;
},{passive:true});
cover.addEventListener('touchend',e=>{
  if(touchX===null||source||e.changedTouches.length!==1)return;
  const dist=e.changedTouches[0].clientX-touchX;
  if(Math.abs(dist)<64||Math.abs(dist)<Math.abs(touchY-e.changedTouches[0].clientY)*1.6)return;
  selectCountry(countries[(countries.indexOf(country)+(dist<0?1:3))%4]);
},{passive:true});

// Keep the city clock and the native range control in sync, including when
// the reader has requested a still scene.
function change(m){
  minute=m;
  range.value=m;
  const s=label(m);
  time.value=s;
  range.setAttribute('aria-valuetext',s+' in '+zone);
  const d=Math.abs(m/60-12);
  const dusk=d>5 && d<7.5;
  $('.place use').setAttribute('href',dusk?'#sunset':d<=5?'#sun':'#night');
  const strength=1-step(4.8,6.4,d);
  cover.style.setProperty('--shade',.12+.75*strength);
  cover.style.setProperty('--sunlit',strength);
  refresh=true;
}
function clock(on) {
  live=on;
  place.setAttribute('aria-pressed',String(live));
  place.title=live?'Return to sunset':'Show current time in '+zone;
}
function schedule(){
  if(!animation && visible && !document.hidden)animation=requestAnimationFrame(frame);
}
function frame(t){
  animation=0;
  if(!visible || document.hidden)return;
  if(!refresh && !moving && t-last<1000/60-1){schedule();return}
  if(moving){
    const f=clamp((t-moving.start)/820);
    change(Math.round(mix(moving.from,moving.to,ease(f))));
    if(f===1)moving=null;
  }
  if(running && last)seconds+=clamp((t-last)/1000,0,.08);
  last=t;
  const ride=scene.draw(seconds,minute/60,country,running?mx:0,running?my:0,refresh,running,direction);
  if(audio && listening)audio.update(ride.position,ride.wheels);
  refresh=false;
  if(running || moving)schedule();
}
function seek(m,transition=false){
  moving=null;
  if(transition&&running&&!motion.matches&&minute!==m){
    moving={from:minute,to:m,start:performance.now()};
  }else change(m);
  schedule();
}
function playback(){
  const text=running?'Pause animation':'Play animation';
  pause.setAttribute('aria-label',text);
  pause.title=text;
  $('.pause path').setAttribute('d',running?'M6.5 4v12M13.5 4v12':'M5 3L16 10 5 17Z');
  if(!running && moving)seek(moving.to);
  last=0;
  audio?.set(listening && !document.hidden && visible);
  refresh=true;
  schedule();
}
function soundState(on){
  listening=on;
  sound.setAttribute('aria-pressed',String(on));
  sound.title=on?'Turn sound off':'Turn sound on';
  $('.onoff').textContent=on?'on':'off';
  audio?.set(on && !document.hidden && visible);
  refresh=true; schedule();
}
pause.addEventListener('click',()=>{
  running=!running;
  if(!running)soundState(false);
  playback();
});
motion.addEventListener('change',()=>{
  running=!motion.matches;
  playback();
});
if(!window.AudioContext) sound.hidden=true;
sound.addEventListener('click',()=>{
  try{
    audio??=riverSound();
    soundState(!listening);
  }catch{
    sound.hidden=true;
  }
});
function sync(){
  if(document.hidden||!visible){
    if(animation)cancelAnimationFrame(animation);
    animation=0;
    audio?.set(false);
  }else {
    if(live)change(localMinute());
    playback();
  }
}
new IntersectionObserver(([entry])=>{
  if(entry.isIntersecting!==visible){visible=entry.isIntersecting;sync()}
}).observe(cover);
document.addEventListener('visibilitychange',sync);
window.addEventListener('pageshow',sync);
let oldSize='',resizeHandle;
new ResizeObserver(([{contentRect:b}])=>{
  const size=b.width+'x'+b.height;
  if(size===oldSize)return;
  if(oldSize){
    clearTimeout(resizeHandle);
    resizeHandle=setTimeout(()=>{scene.resize();refresh=true;schedule()},100);
  }
  oldSize=size;
}).observe(cover);
cover.addEventListener('pointermove',e=>{
  if(e.pointerType!=='mouse'||!running)return;
  mx=1-2*e.clientX/innerWidth;
  my=1-2*e.clientY/innerHeight;
});
cover.addEventListener('pointerleave',()=>{mx=0;my=0});

function intro(){
  $('.intro').hidden=false;
  $('.entry').hidden=true;
  source?.removeAttribute('aria-current');
  source=null;
}
function home(){
  intro();clock(false);seek(dusk,true);
}
function travel(value){
  clock(false);
  intro();
  seek(value);
}
$('.ticks').innerHTML='<i></i>'.repeat(65);
range.addEventListener('input',()=>travel(range.valueAsNumber));
range.addEventListener('keydown',e=>{
  const by={ArrowUp:5,ArrowRight:5,ArrowLeft:-5,ArrowDown:-5,PageUp:60,PageDown:-60}[e.key];
  if(!by)return;
  e.preventDefault();
  travel(clamp(minute+by,0,1439));
});
place.addEventListener('click',()=>{
  intro();clock(!live);
  seek(live?localMinute():dusk,true);
});
setInterval(()=>{
  if(live&&visible&&!document.hidden&&!moving&&minute!==localMinute())seek(localMinute());
},10000);
for(const link of $$('a[href="#home"]'))link.addEventListener('click',home);
$('.back').addEventListener('click',()=>{
  home();
  $('h1').focus({preventScroll:true});
});
const lists=$$('.posts ul'),filters=$$('.filters button');
function show(index){
  lists.forEach((el,i)=>el.hidden=i!==index);
  filters.forEach((el,i)=>el.setAttribute('aria-pressed',String(i===index)));
}
filters.forEach((button,index)=>button.addEventListener('click',()=>show(index)));
show(0);
for(const btn of $$('.visit')){
  btn.hidden=false;
  btn.addEventListener('click',()=>{
    const row=btn.closest('li'), link=row.querySelector('a'), date=row.querySelector('time');
    const [h,m]=btn.dataset.time.split(':').map(Number);
    source?.removeAttribute('aria-current');
    source=btn;
    btn.setAttribute('aria-current','true');
    $('.intro').hidden=true;
    $('.entry').hidden=false;
    $('#entry-title').textContent=link.textContent;
    $('.read').href=link.href;
    $('.read-line time').dateTime=date.dateTime;
    $('.read-line time').textContent=date.textContent;
    clock(false);seek(h*60+m,true);
    $('#entry-title').focus({preventScroll:true});
    cover.scrollIntoView();
  });
}
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&source&&!$('#finder')?.open){home();$('h1').focus({preventScroll:true})}
});
for(const el of $$('.filters,.dial,.playback,.route'))el.hidden=false;
selectCountry(country);
playback();
