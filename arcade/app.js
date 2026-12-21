import mine from './mine-ui.js';
import five from './five-ui.js';
import sdk from './sdk-ui.js';

const $=id=>document.getElementById(id);
const mode=document.body.className;
const game={mine,five,sdk}[mode];
const storage='mini.'+mode+'.v1';
let data={level:0,stats:{},games:{},sound:true};
try { Object.assign(data,JSON.parse(localStorage.getItem(storage))); } catch {}
const dialog=document.querySelector('dialog');
let s, startTime, audio, pending;
const today=()=>{
  const d=new Date();
  return d.getFullYear()*10000+(d.getMonth()+1)*100+d.getDate();
};
function save(){
  try {localStorage.setItem(storage,JSON.stringify(data))}
  catch { $('record').title='浏览器未能保存进度' }
}
function clock(seconds){
  const pad=n=>String(Math.floor(n)).padStart(2,'0');
  return pad(seconds/60)+':'+pad(seconds%60);
}
function tick(){
  if(startTime!=null){
    const now=performance.now();
    s.time+=(now-startTime)/1000;
    startTime=now;
  }
  if($('clock')) $('clock').textContent=clock(s.time);
}
function timing(){
  tick();
  startTime=s.started&&!s.end&&!document.hidden&&!dialog.open?performance.now():null;
}
function tone(f=580,d=.11){
  if(!data.sound || !audio)return;
  const osc=audio.createOscillator(), g=audio.createGain(), t=audio.currentTime;
  osc.type='sine';
  osc.frequency.value=f;
  g.gain.setValueAtTime(.09,t);
  g.gain.exponentialRampToValueAtTime(.0001,t+d);
  osc.connect(g).connect(audio.destination);
  osc.start();osc.stop(t+d);
}
function modal(title,body,actions){
  dialog.querySelector('h2').textContent=title;
  $('text').innerHTML=body;
  const form=dialog.querySelector('form');
  form.replaceChildren();
  for(const [text,action] of actions){
    const button=document.createElement('button');
    button.textContent=text;
    button.type='button';
    button.onclick=()=>{dialog.close();action?.()};
    form.append(button);
  }
  dialog.showModal();
  timing();
}
dialog.onclose=()=>{timing();game.resume?.(s,ui)};
function stats(){
  return data.stats[s.level]??={wins:0,streak:0,best:0};
}
function next(){
  if(s.date===today()) switchTo(1);
  else switchTo(s.level,true);
}
function fresh(){
  if(s.date===today()) return switchTo(1);
  if(!s.started||s.end) return next();
  modal('重新开始？','<p>当前进度会被清除，连胜也会中断。</p>',[['继续玩'],['重新开局',next]]);
}
function celebrate(){
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  for(let i=0;i<32;i++){
    const confetti=document.createElement('i');
    const angle=i*Math.PI/16;
    confetti.style.cssText='position:fixed;pointer-events:none;top:50%;left:50%;width:7px;height:12px;background:'+['#ffbd43','#198862','#fa7450','#639cea'][i%4];
    dialog.append(confetti);
    const dx=Math.cos(angle)*(120+Math.random()*180);
    const dy=Math.sin(angle)*200-100;
    confetti.animate([
      {transform:'translate(0,0)'},
      {transform:'translate('+dx+'px,'+dy+'px) rotate(240deg)',offset:.46},
      {transform:'translate('+dx*1.3+'px,'+(dy+200)+'px) rotate(520deg)',opacity:0}
    ],{duration:900+Math.random()*350,easing:'ease-out'}).onfinish=()=>confetti.remove();
  }
}
function finish(end){
  if(s.end)return;
  s.end=end;
  timing();
  const record=stats(), win=end==='win', score=game.score(s);
  const best=win && (!record.best || score<record.best);
  if(win){
    record.wins++;record.streak++;
    if(best)record.best=score;
  }else record.streak=0;
  render();
  if(win) celebrate();
  if(win) [523,659,784,1046].forEach((v,i)=>setTimeout(()=>tone(v,.27),i*90));
  else tone(150,.45);
  const detail=game.summary(s)+(best?' · 新纪录！':'');
  modal(game.results[end],'<p>'+detail+'</p><p>'+game.after(s)+'</p>',
    [['查看棋盘'],[s.date?'自由练习':'再来一局',next]]);
}
function button(id,text,fn,on,disabled=false){
  const b=document.createElement('button');
  b.id=id;b.innerHTML=text;b.onclick=fn;b.disabled=disabled;
  if(on!==undefined)b.setAttribute('aria-pressed',on);
  return b;
}
function render(){
  timing();
  const record=stats();
  $('board').style.setProperty('--n',s.n);
  $('board').classList.toggle('done',!!s.end);
  $('levels').replaceChildren(...game.labels.map((name,i)=>button('level'+i,name,()=>switchTo(i),s.level===i)));
  $('meter').innerHTML=game.meter(s)+'<span id="clock">'+clock(s.time)+'</span>';
  $('status').textContent=s.end?game.results[s.end]+' · '+game.summary(s):game.tip(s);
  $('record').innerHTML=[['胜局',record.wins],['连胜',record.streak],[game.unit,record.best?game.format(record.best):'—']]
    .map(([label,value])=>'<div>'+label+'<b>'+value+'</b></div>').join('');
  $('new').textContent=s.date?'自由练习':s.started&&!s.end?'重新开局':'再来一局';
  game.paint(s,ui);
  save();
}
function switchTo(level,reset=false){
  clearTimeout(pending);
  if(s){tick();startTime=null}
  if(reset && s?.started && !s.end) stats().streak=0;
  data.level=level;
  const day=today();
  if(reset || !data.games[level] || (data.games[level].date && data.games[level].date!==day))
    data.games[level]={time:0,level,...game.create(level,day,data.games[level])};
  s=data.games[level];
  render();
  game.resume?.(s,ui);
}
function grid(n,draw){
  const board=$('board');
  if(board.childElementCount!==n*n){
    board.replaceChildren(...Array.from({length:n*n},(_,i)=>{
      const b=document.createElement('button');
      b.dataset.i=i;
      return b;
    }));
  }
  [...board.children].forEach((b,i)=>{
    const label=draw(b,i);
    b.setAttribute('aria-label',`第${Math.floor(i/n)+1}行第${i%n+1}列 ${label}`);
  });
}
function update(end,f){
  s.started=true;
  if(end) return finish(end);
  tone(f);
  render();
}
const ui={$,grid,render,button,update,tone,clock,delay(fn,ms){
  clearTimeout(pending);
  pending=setTimeout(()=>{if(!dialog.open&&!document.hidden)fn()},ms);
}};
game.format??=clock;
$('guide').onclick=()=>modal(document.title.split(' ')[0]+'玩法',game.rules,[['继续游戏']]);
$('new').onclick=fresh;
function soundIcon(){
  $('sound').setAttribute('aria-pressed',data.sound);
  $('sound').innerHTML='<svg viewBox="0 0 24 24" width="21" height="21" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9h4l5-4v14l-5-4H3z'+(data.sound?'M16 8q4 4 0 8M19 5q7 7 0 14':'M16 10l5 5m0-5-5 5')+'"/></svg>';
}
$('sound').onclick=()=>{data.sound=!data.sound;soundIcon();save();tone()};
function unlock(){
  if(window.AudioContext && data.sound){
    audio??=new AudioContext();
    if(audio.state==='suspended')audio.resume();
  }
}
document.addEventListener('pointerdown',unlock);
document.addEventListener('keydown',e=>{
  if(dialog.open||e.ctrlKey||e.metaKey||e.altKey)return;
  unlock();
  game.key?.(s,ui,e);
});
document.addEventListener('visibilitychange',()=>{
  timing();save();
  if(!document.hidden)game.resume?.(s,ui);
});
window.addEventListener('pagehide',()=>{tick();save()});
setInterval(tick,500);
soundIcon();
switchTo(data.level);
