import {reveal} from './mines.js';
let hold, held=false, startX=0, startY=0;
function flag(s,u,i){
  if(s.end||s.open.includes(i))return;
  if(s.flags.includes(i))s.flags.splice(s.flags.indexOf(i),1);
  else s.flags.push(i);
  if(s.open.length)u.update(null,390);
  else {u.tone(390);u.render()}
}
const sizes=[[9,10],[12,23],[15,45]];
export default {
  labels:['轻松','进阶','高手'],
  create(level){
    const [n,total]=sizes[level];
    return {n,total,flags:[],open:[]};
  },
  unit:'最快',score:s=>Math.max(1,Math.floor(s.time)),
  meter:s=>`<span class="flagcount">${s.end==='win'?0:s.total-s.flags.length}</span><span>${s.n} × ${s.n} · ${s.total} 雷</span>`,
  tip:s=>s.mark?'插旗模式 · 再点旗子可取消':!s.open.length?'第一步一定安全，选一格开始吧':s.flags.length>s.total?'旗子比地雷多，检查一下标记':'长按或右键插旗，点数字快速扫开',
  results:{win:'排雷成功！',loss:'踩到地雷了'},
  summary:s=>`扫开 ${s.open.length} / ${s.n*s.n-s.total} 格`,
  after:s=>s.end==='win'?`用时 ${Math.max(1,Math.floor(s.time))} 秒，试试更快的路线吧。`:'红底是踩中的雷，打叉的旗子标错了。',
  rules:'<p>把所有安全格翻开就能获胜。第一下周围也没有雷。轻松档优先选择能用基础推理扫完的布局。数字表示相邻八格中有几颗雷。</p><p>长按、右键或切换到插旗模式标记地雷。左上角显示总雷数减去旗子数。</p><p>周围旗数与数字相同时，点数字一次翻开其余邻格。旗子插错也会引爆地雷。</p><p>每档独立存档，切换难度可以保留进度。</p>',
  paint(s,u){
    const {button,$}=u;
    const open=new Set(s.open);
    const opened=i=>open.has(i);
    function change(mark){s.mark=mark;u.render()}
    $('tools').replaceChildren(button('dig','挖开',()=>change(false),!s.mark,!!s.end),
      button('flag','插旗',()=>change(true),!!s.mark,!!s.end));
    u.grid(s.n,(b,i)=>{
      const v=s.field?.[i], marked=s.flags.includes(i);
      const cls=opened(i)?'open v'+v:i===s.blast?'bomb blast':
        s.end && v===-1?(marked||s.end==='win'?'marked':'bomb'):marked?(s.end?'marked wrong':'marked'):'';
      if(b.className!==cls)b.className=cls;
      b.textContent=opened(i)&&v?v:'';
      b.oncontextmenu=e=>{
        e.preventDefault();
        if(e.pointerType!=='touch'&&!held&&!hold)flag(s,u,i);
      };
      b.onpointerdown=e=>{
        held=false;
        clearTimeout(hold);hold=null;
        startX=e.clientX;startY=e.clientY;
        if(e.pointerType==='touch'&&!opened(i)&&!s.end){
          hold=setTimeout(()=>{held=true;flag(s,u,i)},450);
        }
      };
      b.onpointermove=e=>{
        if(hold&&Math.hypot(e.clientX-startX,e.clientY-startY)>10){clearTimeout(hold);hold=null}
      };
      b.onpointerup=b.onpointercancel=b.onpointerleave=()=>{clearTimeout(hold);hold=null};
      b.onclick=e=>{
        if(s.end||held&&e.detail){held=false;return}
        if(s.mark&&!opened(i)) return flag(s,u,i);
        if(marked)return;
        const before=s.open.length;
        const end=reveal(s,i);
        if(!end&&s.open.length===before){
          if(opened(i)&&v>0){
            const r=Math.floor(i/s.n),c=i%s.n;
            let unopenUnflagged=false;
            for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){
              if(!dr&&!dc)continue;
              const nr=r+dr,nc=c+dc;
              if(nr>=0&&nr<s.n&&nc>=0&&nc<s.n){
                const nb=nr*s.n+nc;
                if(!opened(nb)&&!s.flags.includes(nb))unopenUnflagged=true;
              }
            }
            if(unopenUnflagged)$('status').textContent='周围旗数和数字一致时才能快速扫开';
          }
          return;
        }
        u.update(end,s.open.length-before>1?720:480);
      };
      return opened(i)?v||'安全':cls.includes('bomb')?'地雷':cls.includes('marked')?'旗子':'未翻开';
    });
  }
};
