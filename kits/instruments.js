// Dustbox instruments: single notes that the Keys tab plays at any pitch. Every sound is synthesized here.
// Each one is recorded at its root note (a MIDI note number); the keyboard pitches it up and down from there.

// Builds a stereo note from harmonics. voices: [detune in cents, left gain, right gain] for each layered voice.
// bright(t): how far up the harmonics reach (higher = brighter). env(t): the volume envelope. vib(t): pitch wobble.
// noise(t): a breathy noise layer. Peaks are normalized to 0.9.
function additive(sec,f0,o){
  const sr=44100,n=Math.floor(sr*sec),b=ctx.createBuffer(2,n,sr),L=b.getChannelData(0),R=b.getChannelData(1),H=o.harm||12,amp=new Float32Array(H+1);
  for(const[cents,gl,gr]of o.voices||[[0,.5,.5]]){
    const f=f0*Math.pow(2,cents/1200);let ph=Math.random()*6.283;
    for(let i=0;i<n;i++){const t=i/sr;
      if((i&31)===0){const k=o.bright(t);for(let h=1;h<=H;h++)amp[h]=h*f>16000?0:Math.exp(-(h-1)/k)/h}
      ph+=2*Math.PI*f*(1+(o.vib?o.vib(t):0))/sr;
      let s=0;for(let h=1;h<=H;h++)if(amp[h])s+=Math.sin(h*ph)*amp[h];
      const y=s*o.env(t);L[i]+=y*gl;R[i]+=y*gr}}
  if(o.noise){let lp=0;for(let i=0;i<n;i++){lp+=(Math.random()*2-1-lp)*.3;const y=lp*o.noise(i/sr);L[i]+=y;R[i]+=y}}
  let pk=0;for(let i=0;i<n;i++)pk=Math.max(pk,Math.abs(L[i]),Math.abs(R[i]));
  const g=pk?.9/pk:1;for(let i=0;i<n;i++){L[i]*=g;R[i]*=g}
  return tagBuf(b)}
// Attack, decay to a sustain level, then a release that ends the note at len seconds.
const adsr=(a,d,s,len,rel)=>t=>t<a?t/a:t<a+d?1-(1-s)*(t-a)/d:t<len-rel?s:Math.max(0,s*(len-t)/rel);
const wob=(depth,from,rate)=>t=>t<from?0:depth*Math.min(1,(t-from)/.6)*Math.sin(2*Math.PI*rate*t);

// Low brass: a horn-and-tuba section. Dark at first, it brightens as the note swells, then settles.
addInstrument({id:'low-brass',name:'Low brass',root:48,make:()=>additive(4,mf(48),{
  voices:[[-7,.7,.3],[0,.55,.55],[6,.3,.7]],harm:14,
  bright:t=>t<.1?1+3.2*t/.1:4.2-1.1*Math.min(1,(t-.1)/.5),
  env:adsr(.07,.35,.82,4,.6),vib:wob(.003,.5,4.8),noise:t=>.05*Math.exp(-t*22)})});
// Brass stab: a short, bright hit from the whole section.
addInstrument({id:'brass-stab',name:'Brass stab',root:48,make:()=>additive(1.3,mf(48),{
  voices:[[-8,.7,.3],[0,.55,.55],[7,.3,.7]],harm:16,
  bright:t=>t<.04?2+5*t/.04:7-4*Math.min(1,(t-.04)/.5),
  env:adsr(.015,.35,.45,1.3,.35),noise:t=>.08*Math.exp(-t*30)})});
// Synth bass: a filtered sawtooth whose filter snaps shut after each note starts.
addInstrument({id:'synth-bass',name:'Synth bass',root:36,make:()=>additive(2.5,mf(36),{
  voices:[[0,.6,.6],[-4,.35,.35]],harm:28,
  bright:t=>1.4+9*Math.exp(-t*7),env:adsr(.004,.5,.7,2.5,.3)})});
// Electric piano: a bell-like FM tone that fades like a real Rhodes.
addInstrument({id:'e-piano',name:'Electric piano',root:60,make:()=>{const f0=mf(60);
  return synth(3.5,(d,c,sr)=>{const det=c?1.0015:.9985,f=f0*det;for(let i=0;i<d.length;i++){const t=i/sr,env=Math.min(1,t/.004)*Math.exp(-t*1.25)*Math.min(1,(3.5-t)/.3);
    d[i]=(Math.sin(2*Math.PI*f*t+1.3*Math.exp(-t*3.5)*Math.sin(2*Math.PI*f*t))+.12*Math.exp(-t*25)*Math.sin(2*Math.PI*f*15*t))*env*.6*(1+.1*Math.sin(2*Math.PI*4.2*t+c*Math.PI))}},true)}});
// Lead: a smooth, singing synth with delayed vibrato.
addInstrument({id:'lead',name:'Smooth lead',root:72,make:()=>additive(4,mf(72),{
  voices:[[-4,.65,.35],[4,.35,.65]],harm:6,bright:()=>2.4,env:adsr(.02,.2,.85,4,.4),vib:wob(.006,.25,5.6)})});
// Strings: a slow, wide pad of detuned voices.
addInstrument({id:'strings',name:'String pad',root:60,make:()=>additive(5,mf(60),{
  voices:[[-11,.75,.25],[0,.5,.5],[10,.25,.75]],harm:16,bright:t=>2.2+1.3*Math.min(1,t/1.2),
  env:adsr(.45,.5,.85,5,1.1),vib:wob(.002,.3,5.2)})});
