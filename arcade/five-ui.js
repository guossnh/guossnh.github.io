import {bot,line} from './five.js';
const humanTurn=s=>s.moves.length%2===Number(s.white);
const turns=s=>Math.floor((s.moves.length+Number(!s.white))/2);
function place(s,u,i){
  const human=humanTurn(s);
  s.hint=null;
  s.board[i]=1+s.moves.length%2;
  s.moves.push(i);
  s.path=line(s.board,i);
  const end=s.path?(human?'win':'loss'):s.moves.length===225?'draw':null;
  if(!human&&!turns(s)&&!end){u.tone(530);u.render()}
  else u.update(end,human?370:530);
  reply(s,u);
}
function reply(s,u){
  if(!humanTurn(s)&&!s.end)u.delay(()=>{
    if(!humanTurn(s)&&!s.end)place(s,u,bot(s.board,s.white?1:2,s.level));
  },420);
}
export default {
  labels:['新手','棋友','高手'],
  create:(level,day,prev)=>({n:15,board:Array(225).fill(0),moves:[],white:prev?.white||false}),
  resume:reply,
  unit:'最少手数',score:turns,format:v=>v+' 手',
  meter:s=>`<span class="player ${s.white?'white':''}">你执${s.white?'白':'黑'}</span><span>第 ${s.moves.length+Number(!s.end)} 手</span>`,
  tip:s=>!humanTurn(s)?'电脑思考中…':s.hint!=null?'金圈是推荐落点，试试看':'轮到你了 · '+(s.moves.length?'红点标出上手棋':'黑棋先行，连成五子获胜'),
  results:{win:'五子连珠，你赢了！',loss:'电脑连成五子',draw:'平局'},
  summary:s=>'你下了 '+turns(s)+' 手',
  after:s=>s.path?'金圈标出了最后连成的一线。':'棋盘已满，再比一局吧。',
  rules:'<p>点击交叉点落子。黑先白后，横、竖或斜线先连成五颗或更多同色棋子的一方获胜。采用自由规则，没有禁手。</p><p>首手之前可以换成白棋，让电脑先行。红点表示最近一步，提示会圈出一个推荐落点，悔棋会撤回到你上次落子前。</p><p>三个对手分别保存进度，高手会推演你的反击。</p>',
  paint(s,u){
    const {button,$}=u;
    const undo=()=>{
      do{s.board[s.moves.pop()]=0}while(!humanTurn(s)&&s.moves.length);
      s.hint=null;
      u.render();
    };
    const swap=()=>{
      s.white=!s.white;s.hint=null;
      s.moves=[];s.board.fill(0);s.started=false;s.time=0;
      u.render();reply(s,u);
    };
    const hint=()=>{s.hint=bot(s.board,s.white?2:1,1);u.render()};
    $('tools').replaceChildren(button('undo','悔棋',undo,undefined,!turns(s)||!!s.end),
      button('hint','提示',hint,undefined,!!s.end||!humanTurn(s)),
      button('swap',s.white?'执黑':'执白',swap,undefined,turns(s)>0));
    u.grid(15,(b,i)=>{
      const p=s.board[i],x=i%15,y=Math.floor(i/15);
      b.className=[x===0?'left':x===14?'right':'',y===0?'top':y===14?'bottom':'',
        ([3,11].includes(x)&&[3,11].includes(y))||i===112?'star':'',
        p===1?'black':p===2?'white':'',i===s.moves.at(-1)?'last':'',
        s.path?.includes(i)||i===s.hint?'ring':''].join(' ');
      b.onclick=()=>{if(!s.end&&!p&&humanTurn(s))place(s,u,i)};
      return p===1?'黑棋':p===2?'白棋':i===s.hint?'推荐位置':'空位';
    });
  }
};
