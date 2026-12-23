const $ = id => document.getElementById(id);
const title = document.querySelector('h1');
const key = 'tide.v1';
let data = {};
try { data = JSON.parse(localStorage.getItem(key)) || {}; } catch {}
let days = data.days || {};
let audio, muted = !!data.muted, saved = true;
let base = 0, frameId;
let state = 'idle', start, last, cycle = 0, previousBeat = -1;
let hold, rest, reps, period;
const running = () => state === 'running';
const dateKey = d => [d.getFullYear(),d.getMonth()+1,d.getDate()].join('-');
const today = () => dateKey(new Date());
function save(){
  try {
    localStorage.setItem(key, JSON.stringify({days,hold,rest,reps,muted}));
    saved = true;
  } catch { saved = false; }
  $('log').textContent = saved ? '今日已练 '+(days[today()]||0)+' 组 ›' : '无法保存记录';
}
function options(id, values, initial, unit){
  const el = $(id);
  el.replaceChildren(...values.map(n=>new Option(n+unit,n)));
  el.value = values.includes(initial) ? initial : values[0];
}
function restOptions(value){
  const min = Number($('hold').value);
  options('rest',[3,4,5,6,7,8,9,10].filter(n=>n>=min),value,' 秒');
}
function configure(){
  hold = Number($('hold').value);
  rest = Number($('rest').value);
  reps = Number($('reps').value);
  period = hold+rest;
  $('plan').textContent = '轻提 '+hold+' 秒 · 放松 '+rest+' 秒 × '+reps+' 次';
  $('bars').innerHTML = '<span><i></i></span>'.repeat(reps);
  save();
  reset();
}
options('hold',[1,2,3,4,5],data.hold??3,' 秒');
restOptions(data.rest??5);
options('reps',[3,4,5,6,8,10],data.reps??6,' 次');
$('hold').onchange = () => restOptions(Number($('rest').value));
$('plan').onclick = () => {
  $('hold').value = hold;
  restOptions(rest);
  $('reps').value = reps;
  $('settings').returnValue = '';
  $('settings').showModal();
};
$('settings').onclose = () => { if($('settings').returnValue==='save') configure(); };
$('guide').onclick = () => $('help').showModal();
$('log').onclick = () => {
  $('week').replaceChildren();
  for(let i=0;i<7;i++){
    const d = new Date();
    d.setDate(d.getDate()-i);
    const row = document.createElement('div');
    row.textContent = i ? d.toLocaleDateString('zh-CN',{month:'long',day:'numeric',weekday:'short'}) : '今天';
    const value = document.createElement('span');
    value.textContent = (days[dateKey(d)]||0)+' 组';
    row.append(value);
    $('week').append(row);
  }
  $('history').showModal();
};
function cue(meta,action,tip){
  if(title.textContent!==action) title.textContent=action;
  $('meta').textContent=meta;
  $('tip').textContent=tip;
}
function progress(elapsed){
  const left = Math.ceil(period*reps-elapsed);
  $('time').textContent = Math.floor(left/60)+':'+String(left%60).padStart(2,'0');
  $('count').textContent = '第 '+Math.min(reps,Math.floor(elapsed/period)+1)+' / '+reps+' 次';
  document.querySelectorAll('#bars i').forEach((bar,i)=>{
    bar.style.width = 100*Math.max(0,Math.min(1,elapsed/period-i))+'%';
  });
}
// Original 120 BPM loop, scheduled slightly ahead on the audio clock.
// A new output bus per run lets pause/mute silence all scheduled notes.
let bus, nextStep=0;
function silence(){
  if(!bus) return;
  const old=bus;
  bus=null;
  old.gain.setTargetAtTime(0,audio.currentTime,.005);
  setTimeout(()=>old.disconnect(),50);
}
function enableAudio(){
  if(muted || !window.AudioContext) return;
  try {
    audio ??= new AudioContext();
    audio.resume().catch(()=>{});
    bus=audio.createGain();
    bus.gain.value=.6;
    bus.connect(audio.destination);
    nextStep=Math.ceil((performance.now()-start)/250);
  } catch { bus=null; }
}
function note(t,midi,duration,vol,type='sine',kick=false){
  const oscillator=audio.createOscillator(), env=audio.createGain();
  oscillator.type=type;
  oscillator.frequency.setValueAtTime(440*2**((midi-69)/12),t);
  if(kick) oscillator.frequency.exponentialRampToValueAtTime(49,t+.095);
  env.gain.setValueAtTime(0,t);
  env.gain.linearRampToValueAtTime(vol,t+(kick ? .004 : .018));
  env.gain.exponentialRampToValueAtTime(.0001,t+duration);
  oscillator.connect(env).connect(bus);
  oscillator.start(t); oscillator.stop(t+duration);
}
const chords=[[50,57,61,66,69],[45,52,59,61,64],[47,54,57,62,66],[43,50,57,59,62]];
const tune=[2,3,4,3,2,1,3,2,4,3,2,1,2,3,1,2];
function music(elapsed){
  if(!bus) return;
  while(nextStep*.25<elapsed+.14){
    const offset=nextStep++*.25;
    const pos=base+offset-3;
    if(offset<elapsed-.09 || pos>=reps*period) continue;
    const t=audio.currentTime+Math.max(0,offset-elapsed);
    if(offset<3){
      if(Number.isInteger(offset)) note(t,69,.22,.11);
      continue;
    }
    const step=pos*4, chord=chords[Math.floor(step/8)%4], phase=pos%period;
    if(step%2===0) note(t,49,.32,.13,'sine',true);
    else note(t,102,.075,.012,'triangle');
    if(step%4===0) note(t,chord[0]-12,.8,.16,'triangle');
    if(step%8===0) for(const pitch of chord.slice(1)) note(t,pitch,1.95,.055);
    if(step%2===0 || step%8===5){
      const pitch=chord[tune[(step>>1)%16]];
      const lift=motion(pos).level;
      note(t,pitch,.84,.078-.04*lift,'triangle');
      note(t,pitch+12,.84,.008+.048*lift);
    }
    if(phase===0 || phase===hold){
      const rise=phase===0;
      note(t,rise?69:76,.62,.069);
      note(t+.25,73,.6,.055);
      note(t+.5,rise?76:69,.72,.065);
    }
  }
}
function soundButton(){
  $('sound').textContent=muted?'♫ 音乐 关':'♫ 音乐 开';
  $('sound').setAttribute('aria-pressed',String(!muted));
}
$('sound').onclick=()=>{
  muted=!muted;
  if(muted) silence();
  else if(running()) enableAudio();
  soundButton(); save();
};
const scene=document.querySelector('.scene');
let position=0;
function draw(pos){
  position=pos;
  paint(pos,running());
}
// Redraw even when browser bars or font loading resize just the track.
if(window.ResizeObserver) new ResizeObserver(()=>draw(position)).observe(canvas);
window.addEventListener('resize',()=>draw(position));
function reset(done=false){
  cancelAnimationFrame(frameId);
  silence();
  state=done?'done':'idle';
  scene.dataset.action=state;
  cycle=base=0;
  $('plan').disabled=false;
  $('stop').hidden=true;
  $('start').textContent=done?'再练一组':'开始跟练';
  if(done) cue('本组完成','放松休息','已完成 '+reps+' 次，感受肌肉自然松开');
  else cue('♫  120 BPM  ·  盆底肌跟练','跟着节拍练','跟着光球，缓缓提起，再慢慢松开');
  progress(done?period*reps:0);
  draw(done?period*reps:-3);
}
function pause(){
  if(!running()) return;
  cancelAnimationFrame(frameId);
  silence();
  state='paused';
  base=cycle*period;
  draw(base-3);
  scene.dataset.action=state;
  cue('已暂停','完全放松','继续时从本次动作重新准备');
  $('start').textContent='继续跟练';
}
function frame(now){
  if(!running()) return;
  if(now-last>1500 || document.hidden) return pause();
  last=now;
  const elapsed=Math.max(0,(now-start)/1000);
  const pos=base+elapsed-3;
  if(pos>=period*reps){
    days[today()]=(days[today()]||0)+1;
    save();reset(true);return;
  }
  music(elapsed);
  const prep=elapsed<3;
  if(!prep) cycle=Math.floor(pos/period);
  const phase=pos%period;
  const mode=prep?'prep':motion(pos).mode;
  const tick=mode+Math.floor(elapsed);
  if(tick!==previousBeat){
    previousBeat=tick;
    const up=phase<hold;
    const remaining=Math.ceil((up?hold:period)-phase);
    scene.dataset.action=mode;
    const meta=(up?'轻提段':'放松段')+' · 还剩 '+remaining+' 秒';
    if(prep) cue('准备 · 自然呼吸','准备  '+Math.ceil(3-elapsed),'光球升起时，跟着慢慢提');
    else if(mode==='lift') cue(meta,'缓缓提起','向内、向上，轻轻收紧');
    else if(mode==='hold') cue(meta,'轻轻保持','自然呼吸，不再加力');
    else if(mode==='release') cue(meta,'慢慢松开','跟着光球回落，不向下推');
    else cue(meta,'完全放松','让肌肉休息，保持自然呼吸');
  }
  progress(prep?base:pos);
  draw(pos);
  frameId=requestAnimationFrame(frame);
}
$('start').onclick=()=>{
  if(running()) return pause();
  state='running';
  $('plan').disabled=true;
  $('stop').hidden=false;
  $('start').textContent='暂停';
  previousBeat=-1;
  base=cycle*period;
  start=last=performance.now();
  enableAudio();
  nextStep=0;
  frameId=requestAnimationFrame(frame);
};
$('stop').onclick=()=>reset();
document.addEventListener('visibilitychange',()=>{
  if(document.hidden) pause();
  else if(!running()) save();
});
for(const id of ['guide','log']) $(id).addEventListener('click',pause);
soundButton();
configure();
if('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(()=>{});
