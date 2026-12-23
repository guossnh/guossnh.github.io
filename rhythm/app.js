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
function soundButton(){
  $('sound').textContent = muted?'提示音 关':'提示音 开';
  $('sound').setAttribute('aria-pressed',String(!muted));
}
function enableAudio(){
  if(muted || !window.AudioContext) return;
  try {
    audio ??= new AudioContext();
    audio.resume().catch(()=>{});
  } catch {}
}
function tone(freq,volume=.08){
  if(muted || !audio) return;
  const o=audio.createOscillator(), gain=audio.createGain(), t=audio.currentTime;
  o.frequency.value=freq;
  gain.gain.setValueAtTime(0,t);
  gain.gain.linearRampToValueAtTime(volume,t+.015);
  gain.gain.exponentialRampToValueAtTime(.0001,t+.38);
  o.connect(gain).connect(audio.destination);
  o.start(); o.stop(t+.4);
}
$('sound').onclick=()=>{
  muted=!muted;
  enableAudio();tone(523);soundButton();save();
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
let picture=[0,0,''];
function draw(...args){
  picture=args;
  paint(...args);
}
window.addEventListener('resize',()=>paint(...picture));
function reset(done=false){
  cancelAnimationFrame(frameId);
  state = done?'done':'idle';
  cycle=0;
  $('plan').disabled=false;
  $('stop').hidden=true;
  $('start').textContent=done?'再练一组':'开始跟练';
  if(done) cue('本组完成','放松休息','已完成 '+reps+' 次，感受肌肉自然松开');
  else cue('盆底肌跟练','跟着月亮，轻提慢放','坐稳或躺好，放松腹部和臀部');
  progress(done?period*reps:0);
  draw(0,0,'');
}
function pause(){
  if(!running()) return;
  cancelAnimationFrame(frameId);
  state='paused';
  cue('已暂停','完全放松','继续时从本次动作重新准备');
  $('start').textContent='继续跟练';
  progress(cycle*period);
  draw(0,0,'');
}
function frame(now){
  if(!running()) return;
  if(now-last>1500 || document.hidden) return pause();
  last=now;
  const elapsed=Math.max(0,(now-start)/1000);
  const active=base+Math.max(0,elapsed-3);
  if(active>=period*reps){
    days[today()]=(days[today()]||0)+1;
    save();tone(659);reset(true);return;
  }
  const prep=elapsed<3;
  if(!prep) cycle=Math.floor(active/period);
  const phase=active%period;
  const up=!prep && phase<hold;
  const left=prep?3-elapsed:(up?hold:period)-phase;
  const tick=Math.floor(elapsed);
  if(tick!==previousBeat){
    previousBeat=tick;
    if(prep) cue('准备','放松身体','保持自然呼吸，月亮升起时轻提');
    else if(up) cue('向内向上','轻提并保持','自然呼吸，不夹臀、不收腹');
    else cue('松开肌肉','完全放松','慢慢松开，不要向下推');
    if(!prep && phase<1) tone(587);
    else if(!prep && phase>=hold && phase<hold+1) tone(294);
    else tone(440,.022);
  }
  const transition=prep?0:Math.min(1,(up?phase:phase-hold)/.72);
  const smooth=(1-Math.cos(Math.PI*transition))/2;
  const lift=reduced.matches?Number(up):(prep?0:up?smooth:1-smooth);
  progress(prep?cycle*period:active);
  draw(lift,reduced.matches?0:elapsed,Math.ceil(left));
  frameId=requestAnimationFrame(frame);
}
$('start').onclick=()=>{
  if(running()) return pause();
  enableAudio();
  state='running';
  $('plan').disabled=true;
  $('stop').hidden=false;
  $('start').textContent='暂停';
  previousBeat=-1;
  base=cycle*period;
  last=performance.now();
  start=last;
  frameId=requestAnimationFrame(frame);
};
$('stop').onclick=()=>reset();
document.addEventListener('visibilitychange',()=>{
  if(document.hidden) pause();
  else if(!running()) save();
});
soundButton();
configure();
if('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(()=>{});
