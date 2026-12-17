import {H, bank, deck, layer, clamp, step, ease, mix, max, min, tint, palette, gradient, rect, line, circle, alpha, glow} from './draw.js';
import {clouds, sky, mountains} from './sky.js';
import {city} from './city.js';
import {regionalTrain} from './trains.js';
import {bridge, japanTrain, river} from './line.js';
import {regional, birds} from './places.js';
import {ireland, sails} from './ireland.js';
import {mexico} from './mexico.js';
import {netherlands, blades} from './netherlands.js';

export function panorama(canvas){
  const view=canvas.getContext('2d',{alpha:false});
  let W,scale,paintClouds,reflect,current,overlay;
  let dx=0,dy=0,frames=[];
  function resize(){
    const width=canvas.clientWidth, height=canvas.clientHeight;
    W=H*width/height;
    scale=min(2,max(1,devicePixelRatio*height/H),2900/W);
    canvas.width=Math.ceil(W*scale); canvas.height=Math.ceil(H*scale);
    view.setTransform(scale,0,0,scale,0,0);
    paintClouds=clouds(W);
    reflect=river(W,scale);
    current=null;overlay=null;frames=[];
  }
  function relight(hour,region,reuse){
    const buffer=reuse || {sky:layer(W,590,scale), city:layer(W+52,bank+4,scale), bridge:layer(W+90,192,scale)};
    const p=regional(palette(hour),region);
    const bg=buffer.sky, buildings=buffer.city,rail=buffer.bridge;
    sky(bg,W,p,paintClouds);
    buildings.clearRect(0,0,W+52,bank+4);
    buildings.save();buildings.translate(26,0);
    if(region==='jp') {
      mountains(buildings,W,p);
      city(buildings,W,p);
    } else {
      const landscape={ie:ireland,mx:mexico,nl:netherlands}[region];
      landscape(buildings,W,p);
    }
    buildings.restore();
    rail.clearRect(0,0,W+90,192);
    rail.save();rail.translate(24,-563);bridge(rail,W+70,p,region);rail.restore();
    return {hour,p,region,buffer,car:region==='jp'?japanTrain(W,p,scale):regionalTrain(W,p,scale,region)};

  }
  function landscape(c,time,{p,region,buffer}){
    rect(c,p.deep,0,0,W,bank+4);
    c.drawImage(buffer.sky.canvas,0,0,W,590);
    if(region==='jp'){
      const compact=step(1130,900,W);
      const fly=time*.012%1.4;
      const x=W*(.648-fly),y=250+fly*190;
      c.save();c.globalAlpha=step(.124,.046,fly)*(1-compact);
      const trail=gradient(c,x,y,x+132,y-39,alpha('#fff0d2',.89),alpha('#ffd2ac',0));
      line(c,trail,.93,x,y,x+133,y-39);
      circle(c,alpha('#fff9db',.95),x,y,1.65);
      glow(c,x,y,10,'#ffd49e',.76);c.restore();
    }
    const x=dx*5,y=dy*2;
    c.save();c.translate(x,y);
    if(region==='mx')birds(c,W,p,time);
    // A narrow bleed keeps the landscape continuous during pointer parallax.
    const pic=buffer.city.canvas;
    c.drawImage(pic,-26,0,W+52,bank+4);
    if(region==='jp'&&x!==0) {
      const to=x>0?-6:W-.55;
      c.drawImage(pic,((x>0?26:W+25)*scale),0,scale,pic.height,to,0,7,bank+4);
    }
    if(region==='ie'){sails(c,W,p,time);birds(c,W,p,time)}
    if(region==='nl')blades(c,W,p,time);
    c.restore();
  }
  function paint(c,scene,time,head,spacing){
    const {car,buffer}=scene;
    landscape(c,time,scene);
    // One timetable for every country. Both versions of a carriage occupy the
    // same point on the rail, even when a second journey interrupts the first.
    for(let x=head-spacing;x<W+car.length+52;x+=spacing){
      if(x< -150)continue;
      c.drawImage(car.texture,x-car.length+dx*12-34,deck-5-74+dy*3,car.length+190,88);
    }
    c.drawImage(buffer.bridge.canvas,-24+dx*12,563+dy*3,W+90,192);
  }
  function draw(time,hour,region,mx=0,my=0,force=false,running=true,direction=0) {
    if(!current) {
      if(!reflect)resize();
      current=relight(hour,region);
      frames=[{scene:current}];
    }else if(current.region!==region){
      const existing=frames.find(f=>f.scene.region===region&&f.scene.hour===hour);
      current=existing?.scene||relight(hour,region);
      frames.push({scene:current,start:time,dir:Math.sign(direction)});
    }else if(current.hour!==hour){
      const shared=frames.slice(0,-1).some(f=>f.scene.buffer===current.buffer);
      current=relight(hour,region,shared?null:current.buffer);
      frames[frames.length-1].scene=current;
    }
    const duration=1.14;
    if(frames.length>1&&(!running||!direction))frames=[{scene:current}];
    while(frames.length>1 && time-frames[1].start>=duration)frames.shift();
    if(running){dx=mix(dx,mx,.079);dy=mix(dy,my,.079)}
    const {car,buffer}=current, c=view;
    const spacing=car.length+min(W*.53,630),speed=min(137,W*.147+21);
    const head=(W*.385+time*speed)%spacing;
    paint(c,frames[0].scene,time,head,spacing);
    let water=frames[0].scene.p;
    for(let i=1;i<frames.length;i++){
      const {scene,dir,start}=frames[i];
      const f=ease(clamp((time-start)/duration));
      // Repaint from live layers each frame. The soft edge never erases its
      // own source, so the duration is independent of the display refresh rate.
      overlay??=layer(W,bank+4,scale);
      paint(overlay,scene,time,head,spacing);
      const edge=mix(-.56,1.56,f)*W, span=W*.56;
      overlay.save();
      overlay.globalCompositeOperation='destination-in';
      if(dir>0){overlay.translate(W,0);overlay.scale(-1,1)}
      const mask=gradient(overlay,edge-span,0,edge+span,0,'#fff',[.18,'#ffffffe9'],[.82,'#ffffff16'],'#fff0');
      rect(overlay,mask,0,0,W,bank+4);
      overlay.restore();
      c.drawImage(overlay.canvas,0,0,W,bank+4);
      water={deep:tint(water.deep,scene.p.deep,f), light:mix(water.light,scene.p.light,f)};
    }
    reflect(c,canvas,time,water,force||frames.length>1);
    c.drawImage(buffer.bridge.canvas,0,(bank-563)*scale,buffer.bridge.canvas.width,(755-bank)*scale,-24+dx*12,bank+dy*3,W+90,755-bank);
    const shadow=gradient(c,0,bank,0,H,'#060d1c00',[.3,'#050c1933'],[.65,'#050c1996'],'#060c18');
    rect(c,shadow,0,bank,W,H-bank);
    const center=(W+car.length)/2;
    const nearest=head+Math.round((center-head)/spacing)*spacing;
    return {position:(nearest-car.length*.5)/W,wheels:time*speed*6/car.length};
  }
  return {draw,resize};
}
