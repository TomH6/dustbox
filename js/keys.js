// Dustbox: The Keys tab: a keyboard that plays the selected pad at any pitch, instruments to put on a pad,
// and writing melodies into the pattern, step by step or live with Rec.
/* ---------- keys ---------- */
const NOTE=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
const noteName=m=>NOTE[((m%12)+12)%12]+(Math.floor(m/12)-1);
// The MIDI note a pad sounds at when it isn't pitched. Samples without one count as C4 (60).
const padRoot=p=>p&&p.root!=null?p.root:60;
const KB={held:new Map(),live:new Map(),ptr:{},built:''};
// Computer keys, from C: a w s e d f t g y h u j k o l p ;
const PC='awsedftgyhujkolp;';
const keysSpan=()=>window.matchMedia('(max-width:600px)').matches?1:2;
const keysLow=()=>(S.keysOct+1)*12;
function notesOf(pat,id){const n=pat.notes||(pat.notes={});return n[id]||(n[id]={})}

function noteOn(m,vel=1){const id=S.sel,p=pads[id];if(!p){toast('This pad is empty. Put an instrument on it first.');return}
  if(KB.held.has(m))noteOff(m);
  const semi=m-padRoot(p),v=trigger(id,0,vel,true,semi,0,true);KB.held.set(m,v);flashKey(m,true);
  if(S.sw)stepWrite(semi,vel);else liveStart(m,semi,vel)}
function noteOff(m){if(!KB.held.has(m))return;releaseVoice(KB.held.get(m));KB.held.delete(m);flashKey(m,false);liveEnd(m)}
function flashKey(m,on){const k=document.querySelector(`#kb [data-m="${m}"]`);if(k)k.classList.toggle('on',on)}

// Live recording: with Rec on and the pattern playing, each note snaps to the nearest 16th,
// and how long you hold the key sets its length.
function heardNow(){return ctx.currentTime-(ctx.outputLatency||0)-(ctx.baseLatency||0)}
function liveStart(m,semi,vel){if(!S.rec||!S.playing)return;const pat=patterns[S.pat],sd=stepDur(),now=heardNow();let h=null;for(const c of SQ.hist)if(c.t<=now)h=c;
  let step=0,gt=SQ.loopStart;if(h){const k=Math.round((now-h.t)/sd);step=((h.i+k)%pat.len+pat.len)%pat.len;gt=h.t+k*sd}
  const id=S.sel;gesture();const st=pat.steps[id]||(pat.steps[id]=Array(32).fill(0));st[step]=vel<.7?2:1;notesOf(pat,id)[step]={p:semi,l:1};
  SQ.manual[id]=gt;KB.live.set(m,{id,step,gt,pat});needSeq=true;renderRoll();save()}
function liveEnd(m){const L=KB.live.get(m);if(!L)return;KB.live.delete(m);const n=notesOf(L.pat,L.id)[L.step];if(!n)return;
  n.l=clamp(Math.round((heardNow()-L.gt)/stepDur()),1,L.pat.len-L.step);needSeq=true;renderRoll();save()}

// Step write: each key writes a note at the cursor and moves the cursor on by the note length.
function clearRange(pat,id,a,len){const st=pat.steps[id]||(pat.steps[id]=Array(32).fill(0)),nt=notesOf(pat,id),b=Math.min(pat.len,a+len);
  for(const k in nt)if(+k<a&&+k+nt[k].l>a)nt[k].l=a-k;
  for(let k=a;k<b;k++){st[k]=0;delete nt[k]}}
function stepWrite(semi,vel){const pat=patterns[S.pat],id=S.sel,pos=S.swPos%pat.len,len=Math.min(S.swLen,pat.len-pos);pushUndo();clearRange(pat,id,pos,len);
  pat.steps[id][pos]=vel<.7?2:1;notesOf(pat,id)[pos]={p:semi,l:len};S.swPos=(pos+len)%pat.len;afterWrite()}
function stepRest(){const pat=patterns[S.pat],pos=S.swPos%pat.len,len=Math.min(S.swLen,pat.len-pos);pushUndo();clearRange(pat,S.sel,pos,len);S.swPos=(pos+len)%pat.len;afterWrite()}
function stepBack(){const pat=patterns[S.pat];S.swPos=((S.swPos-S.swLen)%pat.len+pat.len)%pat.len;pushUndo();clearRange(pat,S.sel,S.swPos,Math.min(S.swLen,pat.len-S.swPos));afterWrite()}
function afterWrite(){needSeq=true;renderRoll();renderKeysHead();save()}

// Computer keyboard on the Keys tab. Returns true when it used the key.
function keysKey(e,down){const k=e.key.toLowerCase();
  if(!down){const m=keysLow()+PC.indexOf(k);if(PC.includes(k)&&KB.held.has(m)){noteOff(m);return true}return S.tab==='keys'&&'qwerasdf'.includes(k)}
  if(S.tab!=='keys'||e.metaKey||e.ctrlKey||e.altKey)return false;
  if(k==='z'||k==='x'){if(!e.repeat){S.keysOct=clamp(S.keysOct+(k==='z'?-1:1),0,7);renderKeys();save()}return true}
  const i=PC.indexOf(k);if(i<0)return 'qwerasdf'.includes(k);if(!e.repeat)noteOn(keysLow()+i);return true}

/* rendering */
function renderKeys(){renderKeyboard();renderKeysHead()}
function renderKeyboard(){const span=keysSpan(),lo=keysLow(),key=lo+'|'+span,kb=$('#kb');
  $('#kOct').textContent=`${noteName(lo)} – ${noteName(lo+12*span)}`;$('#kDown').disabled=S.keysOct<=0;$('#kUp').disabled=S.keysOct>=7;
  if(KB.built===key)return;KB.built=key;
  const whites=[],blacks=[];for(let m=lo;m<=lo+12*span;m++)(NOTE[m%12].length>1?blacks:whites).push(m);
  const w=100/whites.length;let h=whites.map(m=>`<button class="kw" data-m="${m}" aria-label="${noteName(m)}">${m%12===0?noteName(m):''}</button>`).join('');
  for(const m of blacks){const x=whites.indexOf(m-1)+1;h+=`<button class="kbk" data-m="${m}" aria-label="${noteName(m)}" style="left:${x*w-w*.31}%;width:${w*.62}%"></button>`}
  kb.innerHTML=h}
function renderKeysHead(){const p=pads[S.sel];
  $('#kPad').textContent=p?`Pad ${padLabel(S.sel)}: ${p.name}`:`Pad ${padLabel(S.sel)} is empty`;
  const r=$('#kRoot');r.disabled=!p;if(p&&document.activeElement!==r)r.value=String(padRoot(p));
  $('#kMidi').classList.toggle('on',S.keysMidi);$('#swOn').classList.toggle('on',S.sw);$('#swLen').value=String(S.swLen);
  const pat=patterns[S.pat],pos=S.swPos%pat.len;
  $('#swNote').textContent=S.sw?`Step write is on: the next key you press is written at step ${Math.floor(pos/16)+1}.${Math.floor(pos%16/4)+1}.${pos%4+1} of pattern ${S.pat+1}, then the cursor moves on.`
    :`To write notes, turn on Step write. Or press Rec and Play, and what you play is recorded: notes snap to 16ths, and how long you hold sets the length.`;
  renderRoll()}
// A small piano roll of the selected pad's notes in the current pattern.
function renderRoll(){const c=$('#roll');if(!c||!c.clientWidth)return;const W=c.clientWidth,H=c.clientHeight,dpr=window.devicePixelRatio||1;c.width=Math.round(W*dpr);c.height=Math.round(H*dpr);
  const g=c.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,W,H);
  const pat=patterns[S.pat],id=S.sel,p=pads[id],st=pat.steps[id]||[],nt=(pat.notes&&pat.notes[id])||{},root=padRoot(p),ink=cssv('--lcdink'),dim=cssv('--lcddim'),list=[];
  for(let k=0;k<pat.len;k++)if(st[k]){const n=nt[k];list.push({k,m:root+(n?n.p:0),l:n?n.l:1})}
  let lo=list.length?Math.min(...list.map(n=>n.m)):root-6,hi=list.length?Math.max(...list.map(n=>n.m)):root+6;
  while(hi-lo<11){lo--;if(hi-lo<11)hi++}lo-=1;hi+=1;const rows=hi-lo+1,rh=H/rows,sw=W/pat.len;
  for(let m=lo;m<=hi;m++)if(NOTE[m%12].length>1){g.fillStyle='rgba(255,255,255,.04)';g.fillRect(0,H-(m-lo+1)*rh,W,rh)}
  for(let k=0;k<=pat.len;k+=4){g.fillStyle=k%16===0?dim:'rgba(255,255,255,.08)';g.fillRect(Math.round(k*sw),0,1,H)}
  g.font='600 12px "Chakra Petch",sans-serif';g.textBaseline='middle';
  for(const n of list){const x=n.k*sw+1,y=H-(n.m-lo+1)*rh,w=Math.max(3,n.l*sw-2);g.fillStyle=ink;g.fillRect(x,y+1,w,Math.max(2,rh-2));
    const nm=noteName(n.m);if(w>g.measureText(nm).width+8&&rh>=11){g.fillStyle=cssv('--lcd');g.fillText(nm,x+4,y+rh/2)}}
  if(!list.length){g.fillStyle=ink;g.textAlign='center';g.fillText(p?`No notes for this pad in pattern ${S.pat+1} yet`:'Select a pad with a sound',W/2,H/2);g.textAlign='start'}
  g.fillStyle=dim;g.fillText(noteName(hi),4,rh/2+1);g.fillText(noteName(lo),4,H-rh/2);
  if(S.sw){g.fillStyle=cssv('--acc');g.fillRect(Math.round((S.swPos%pat.len)*sw),0,2,H)}}

function bindKeys(){
  $('#kRoot').innerHTML=Array.from({length:85},(_,i)=>i+24).map(m=>`<option value="${m}">${noteName(m)}</option>`).join('');
  $('#kInstr').innerHTML=INSTR.map(k=>`<button data-ins="${k.id}">${esc(k.name)}</button>`).join('');
  $('#kInstr').addEventListener('click',e=>{const b=e.target.closest('[data-ins]');if(!b)return;const k=INSTR.find(k=>k.id===b.dataset.ins);
    const id=pads[S.sel]?firstEmpty():S.sel;if(pads[id]){toast('Every pad is full. Clear one first.');return}
    // Instruments start dry: Dust comp is tuned for drums and turns a note's soft start into a harsh smack.
    pushUndo();const p=mkPad(k.name,k.make());p.root=k.root;p.fx=false;pads[id]=p;S.sel=id;S.bank=Math.floor(id/8);
    toast(`${k.name} is on pad ${padLabel(id)}. Play it on the keyboard. It skips the effects; turn on To effects on the Pad tab to add them.`);renderAll();save()});
  $('#kRoot').addEventListener('change',e=>{const p=pads[S.sel];if(!p)return;pushUndo();p.root=+e.target.value;renderSeq();renderKeysHead();save()});
  $('#kDown').onclick=()=>{S.keysOct=Math.max(0,S.keysOct-1);renderKeys();save()};
  $('#kUp').onclick=()=>{S.keysOct=Math.min(7,S.keysOct+1);renderKeys();save()};
  $('#kMidi').onclick=()=>{S.keysMidi=!S.keysMidi;renderKeysHead();save();if(S.keysMidi)toast('MIDI notes now play the selected pad. Connect MIDI on the Project tab.')};
  $('#swOn').onclick=()=>{S.sw=!S.sw;renderKeysHead()};
  $('#swLen').addEventListener('change',e=>{S.swLen=+e.target.value;save()});
  $('#swRest').onclick=stepRest;$('#swBack').onclick=stepBack;$('#swHome').onclick=()=>{S.swPos=0;renderKeysHead()};
  $('#swClear').onclick=()=>{const pat=patterns[S.pat];pushUndo();clearRange(pat,S.sel,0,pat.len);S.swPos=0;afterWrite();toast('Notes cleared. Undo brings them back.')};
  const kb=$('#kb');
  kb.addEventListener('pointerdown',e=>{const b=e.target.closest('[data-m]');if(!b)return;e.preventDefault();if(ctx.state!=='running')ctx.resume();try{kb.setPointerCapture(e.pointerId)}catch(_){}
    const m=+b.dataset.m;KB.ptr[e.pointerId]=m;noteOn(m)});
  // Sliding a finger or the mouse across the keys plays each key in turn.
  kb.addEventListener('pointermove',e=>{const old=KB.ptr[e.pointerId];if(old==null)return;const el=document.elementFromPoint(e.clientX,e.clientY),b=el&&el.closest&&el.closest('#kb [data-m]');
    if(!b||+b.dataset.m===old)return;noteOff(old);KB.ptr[e.pointerId]=+b.dataset.m;noteOn(+b.dataset.m)});
  const up=e=>{const m=KB.ptr[e.pointerId];if(m==null)return;delete KB.ptr[e.pointerId];noteOff(m)};
  kb.addEventListener('pointerup',up);kb.addEventListener('pointercancel',up);
  new ResizeObserver(()=>{if(S.tab==='keys'){KB.built='';renderKeys()}}).observe($('#roll'))}
