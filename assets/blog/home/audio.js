// Everything starts on a user gesture. Noise for the river and rails, with a
// low, slowly shifting pair of motor tones and the clack of each wheelset.
export function riverSound(){
  const audio = new AudioContext();
  const master = audio.createGain();
  master.gain.value=0;
  master.connect(audio.destination);
  const bed=audio.createGain(), train=audio.createGain(), pan=audio.createStereoPanner();
  bed.connect(master); train.connect(pan); pan.connect(master);
  train.gain.value=0;
  const n=audio.createBuffer(2,audio.sampleRate*5,audio.sampleRate);
  for(let ch=0;ch<2;ch++){
    const v=n.getChannelData(ch);
    for(let i=0;i<v.length;i++)v[i]=Math.random()*2-1;
  }
  function wind(dst,frequency,q,level,offset) {
    const src=audio.createBufferSource(),bp=audio.createBiquadFilter(),g=audio.createGain();
    bp.type='bandpass'; bp.frequency.value=frequency; bp.Q.value=q;
    src.buffer=n;src.loop=true;g.gain.value=level;
    src.connect(bp);bp.connect(g);g.connect(dst);src.start(0,offset);
    return g.gain;
  }
  wind(bed,220,.72,.21,0);
  wind(bed,740,.9,.051,2);
  const current=wind(bed,2200,1.25,.019,1.2);
  const tide=audio.createOscillator(),swell=audio.createGain();
  tide.frequency.value=.16;swell.gain.value=.007;
  tide.connect(swell);swell.connect(current);tide.start();
  wind(train,115,.86,.62,3.2);
  wind(train,1000,2.2,.052,2.1);
  wind(train,2800,2.6,.019,3.5);
  const motors=[146,293,442].map((hz,i)=>{
    const tone=audio.createOscillator(), voice=audio.createGain();
    tone.frequency.value=hz;
    voice.gain.value=[.015,.006,.002][i];
    tone.connect(voice);voice.connect(train);tone.start();
    return {tone,hz};
  });
  const joint=wind(train,562,2,.001,2.8);
  let previous=-1, active=false;
  function set(on) {
    active=on;
    if(on && audio.state!=='running')audio.resume().catch(()=>{});
    master.gain.setTargetAtTime(on?.64:0,audio.currentTime,.09);
  }
  function update(pos,wheels) {
    if(!active)return;
    const t=audio.currentTime;
    const x=Math.max(-1,Math.min(1,2*pos-1));
    pan.pan.setTargetAtTime(.76*x,t,.16);
    train.gain.setTargetAtTime(Math.exp(-4.8*(pos-.5)**2),t,.15);
    motors.forEach(({tone,hz})=>tone.frequency.setTargetAtTime(hz*(1-.028*x),t,.15));
    const car=Math.floor(wheels);
    if(car!==previous) {
      joint.cancelScheduledValues(t);
      for (const s of [t,t+.106]){
        joint.setValueAtTime(.16,s);
        joint.exponentialRampToValueAtTime(.001,s+.102);
      }
      previous=car;
    }
  }
  return {set,update,close:()=>audio.close()};
}
