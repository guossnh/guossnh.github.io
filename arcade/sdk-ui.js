import {puzzle,candidates,peer} from './puzzle.js';
const sizes=[[6,17],[9,40],[9,29],[9,34]];
function choose(s,u,i){
  s.sel=i;s.help='';u.render();
}
function fill(s,u,v){
  const i=s.sel;
  if(s.end || i==null || s.given[i])return;
  if(s.pencil&&v&&s.a[i])return;
  if(!v&&!s.notes[i]&&!s.a[i])return;
  s.undo.push([i,s.a.slice(),s.notes.slice()]);
  if(s.undo.length>120)s.undo.shift();
  if(s.pencil&&v)s.notes[i]^=1<<v;
  else {
    s.a[i]=v;
    s.notes[i]=0;
    const conflict=v&&s.a.some((x,j)=>j!==i&&x===v&&peer(i,j,s.n));
    if(v&&!conflict)s.notes.forEach((bits,j)=>{
      if(peer(i,j,s.n))s.notes[j]=bits&~(1<<v);
    });
  }
  s.help='';
  const done=s.a.every((x,j)=>x===s.answer[j]);
  if(!done&&v&&!s.pencil&&s.a[i]===s.answer[i]){
    const complete=indices=>indices.every(j=>s.a[j]===s.answer[j]);
    const cells=s.a.map((_,j)=>j);
    const groups=[cells.filter(j=>j%s.n===i%s.n),cells.filter(j=>Math.floor(j/s.n)===Math.floor(i/s.n)),
      cells.filter(j=>Math.floor(j%s.n/3)===Math.floor(i%s.n/3)&&Math.floor(j/(s.n*s.n/3))===Math.floor(i/(s.n*s.n/3)))].filter(complete);
    if(groups.length&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
      const flashed=new Set();
      for(const group of groups)group.forEach((j,k)=>{
        if(flashed.has(j))return;
        flashed.add(j);
        u.$('board').children[j].animate([{background:'#ffe19c'},{background:'transparent'}],{duration:470,delay:45*k});
      });
    }
  }
  u.update(done?'win':null,v?400+v*38:320);
}
function hint(s,u){
  const prevSel=s.sel, hadHelp=!!s.help;
  const bad=s.a.findIndex((x,i)=>x&&x!==s.answer[i]);
  s.pencil=false;
  if(bad!==-1){
    s.sel=bad;
    s.help='这一格填错了，试试先擦掉它';
  }else{
    const choices=s.a.map((x,i)=>x?null:candidates(s.a,i,s.n));
    let i=choices.findIndex(c=>c?.length===1);
    if(i>=0)s.help='排除同行、列和宫，只有 '+s.answer[i]+' 可填';
    else {
      for(let j=0;j<choices.length && i<0;j++){
        if(!choices[j])continue;
        const v=s.answer[j];
        const group=[['行',k=>Math.floor(k/s.n)===Math.floor(j/s.n)],['列',k=>k%s.n===j%s.n],
          ['宫',k=>Math.floor(k%s.n/3)===Math.floor(j%s.n/3)&&Math.floor(k/(s.n*s.n/3))===Math.floor(j/(s.n*s.n/3))]];
        for(const [name,test] of group){
          if(!choices.some((c,k)=>k!==j&&test(k)&&c?.includes(v))){
            i=j;s.help='本'+name+'只有这一格能填 '+v;break;
          }
        }
      }
      if(i<0){
        i=choices.findIndex(Boolean);
        s.help='这一步需要推演，正确答案是 '+s.answer[i];
      }
    }
    s.sel=i;
  }
  if(!hadHelp||s.sel!==prevSel)s.hints++;
  u.update(null,760);
}
function undo(s,u){
  if(!s.undo.length||s.end)return;
  [s.sel,s.a,s.notes]=s.undo.pop();s.help='';u.render();
}
function pencil(s,u){s.pencil=!s.pencil;s.help='';u.render()}
export default {
  labels:['六宫','九宫','挑战','每日'],
  create(level,day){
    const [n,clues]=sizes[level], date=level===3?day:null;
    const {given,answer}=puzzle(n,clues,date??Math.floor(Math.random()*2**32));
    return {n,date,given,answer,a:given.slice(),sel:given.indexOf(0),notes:given.map(()=>0),undo:[],hints:0};
  },
  unit:'最快',score:s=>Math.max(1,Math.ceil(s.time)),
  meter:s=>`<span>${s.date?Math.floor(s.date/100)%100+' 月 '+s.date%100+' 日':s.n+' × '+s.n}</span><span>剩 ${s.a.filter(x=>!x).length} 格</span>`,
  tip:s=>s.help||(s.pencil?'笔记模式 · 再点数字可取消候选':s.a.every(Boolean)?'还有错误，点提示检查一下':'选中空格，填入 1 到 '+s.n+' 的数字'),
  results:{win:'全部解开了！'},
  summary:s=>Math.ceil(s.time)+' 秒 · '+(s.hints?'提示 '+s.hints+' 次':'独立完成'),
  after:s=>s.date?'今日挑战完成，明天还有一道新题。':'换一盘新题，挑战自己的最快纪录。',
  rules:'<p>每行、每列、每个粗线宫内的数字各出现一次。六宫填 1～6，其他模式填 1～9。每题只有一个答案。</p><p>数字键下的小字是还要填几个。深色为题目，蓝色为你的答案，红色表示重复。点数字能找到相同数字。打开笔记可记下多个候选数，正确填入后会自动清理相关笔记。</p><p>键盘可用方向键、数字、退格键和 N 键。提示会指出错误或帮你找突破口。</p><p>每日一题按本机日期更新，其他三档可随时换题。各档进度单独保存。</p>',
  key(s,u,e){
    if(s.end)return;
    const k=e.key;
    if((e.ctrlKey||e.metaKey)&&k.toLowerCase()==='z'){e.preventDefault();undo(s,u);return}
    if(e.ctrlKey||e.metaKey||e.altKey)return;
    if(/^[1-9]$/.test(k)&&+k<=s.n)fill(s,u,+k);
    else if(k==='Backspace'||k==='Delete')fill(s,u,0);
    else if(k.toLowerCase()==='n')pencil(s,u);
    else if(k.toLowerCase()==='h')hint(s,u);
    else if(k.startsWith('Arrow')){
      e.preventDefault();
      const step={ArrowLeft:-1,ArrowRight:1,ArrowUp:-s.n,ArrowDown:s.n}[k];
      choose(s,u,(s.sel+step+s.a.length)%s.a.length);
    }
  },
  paint(s,u){
    const {button,$}=u, n=s.n;
    $('keys').style.setProperty('--n',n);
    $('keys').replaceChildren(...Array.from({length:n},(_,j)=>{
      const count=s.a.filter(v=>v===j+1).length;
      const key=button('num'+j,(j+1)+'<small>'+Math.max(0,n-count)+'</small>',()=>fill(s,u,j+1),undefined,!!s.end);
      key.setAttribute('aria-label','填 '+(j+1));
      if(count>=n)key.className='full';
      return key;
    }));
    $('tools').replaceChildren(button('undo','撤销',()=>undo(s,u),undefined,!s.undo.length||!!s.end),
      button('erase','擦除',()=>fill(s,u,0),undefined,!!s.given[s.sel]||!!s.end),
      button('pencil','笔记',()=>pencil(s,u),!!s.pencil,!!s.end),
      button('hint','提示',()=>hint(s,u),undefined,!!s.end));
    u.grid(n,(b,i)=>{
      const v=s.a[i], r=Math.floor(i/n), c=i%n;
      const bad=v&&s.a.some((x,j)=>j!==i&&x===v&&peer(i,j,n));
      b.className=[s.given[i]?'given':'',c&&c%3===0?'col':'',r&&r%(n/3)===0?'row':'',
        peer(s.sel,i,n)?'peer':'',v&&s.a[s.sel]===v?'same':'',s.sel===i?'sel':'',bad?'bad':''].join(' ');
      b.textContent=v||'';
      if(!v&&s.notes[i]){
        b.innerHTML='<span>'+Array.from({length:n},(_,k)=>'<i>'+(s.notes[i]&(1<<(k+1))?k+1:'')+'</i>').join('')+'</span>';
      }
      b.onclick=()=>choose(s,u,i);
      return (s.given[i]?'题目 ':'')+(v||b.textContent||'空格');
    });
  }
};
