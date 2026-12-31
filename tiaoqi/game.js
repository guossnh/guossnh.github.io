'use strict';
const $ = id => document.getElementById(id);
const {cells,links,initial,count,moves,play,choose} = Checkers;
const points = cells.map(({x,y}) => [360+x*26,40+y*45]);
const buttons = [];
function draw() {
  const tips = [
    ['360,40 256,220 464,220','#93c6ed'],
    ['672,220 464,220 568,400','#edbc58'],
    ['672,580 568,400 464,580','#b6a1d8'],
    ['360,760 464,580 256,580','#ed9580'],
    ['48,580 256,580 152,400','#85c49a'],
    ['48,220 152,400 256,220','#f0a263']
  ];
  $('star').innerHTML = tips.map(([p,c]) =>
    `<polygon points="${p}" fill="${c}" stroke="${c}" stroke-width="49" stroke-linejoin="round"/>`
  ).join('') + '<polygon points="242,196 478,196 596,400 478,604 242,604 124,400" fill="#ffedc7"/>';
  let lines = '', holes = '';
  points.forEach(([x,y],i) => {
    for (const [j] of links[i]) {
      if (j > i) {
        const [u,v] = points[j];
        const dx = (u-x)*16/52, dy = (v-y)*16/52;
        lines += `<path d="M${x+dx} ${y+dy} L${u-dx} ${v-dy}"/>`;
      }
    }
    holes += `<circle cx="${x}" cy="${y}" r="16" fill="url(#hole)" stroke="#784b2370" stroke-width="1.5"/>`;
    const button = document.createElement('button');
    button.style.left = x/7.2+'%';
    button.style.top = y/8+'%';
    button.onclick = () => select(i);
    button.onmouseenter = () => {
      if (options.has(i) && !busy) {
        const preview = options.get(i);
        $('trail').innerHTML = `<polyline points="${preview.map(k=>points[k]).join(' ')}" stroke-dasharray="5 7" opacity="0.65"/>`;
      }
    };
    button.onmouseleave = () => {
      if (options.has(i) && !busy) $('trail').innerHTML = '';
    };
    $('pieces').append(button);
    buttons.push(button);
  });
  $('grid').innerHTML = lines;
  $('holes').innerHTML = holes;
}

const key = 'tiaoqi.v1';
let level = 1, sound = true, paths = [], boards = [initial()];
let selected = -1, options = new Map(), busy = false, generation = 0;
let audio;
function save() {
  try { localStorage.setItem(key,JSON.stringify({level,sound,paths})); } catch {}
}
function restore() {
  try {
    const data = JSON.parse(localStorage.getItem(key));
    if (!data) return;
    if ([0,1,2].includes(data.level)) level = data.level;
    sound = data.sound !== false;
    for (const path of data.paths) {
      const board = boards.at(-1);
      if (board[path[0]] !== side() || !moves(board,path[0]).has(path.at(-1))) break;
      paths.push(moves(board,path[0]).get(path.at(-1)));
      boards.push(play(board,path));
    }
  } catch {}
}
function chime(freq) {
  if (!sound || !audio) return;
  const osc = audio.createOscillator(), gain = audio.createGain(), t = audio.currentTime;
  osc.frequency.setValueAtTime(freq,t);
  osc.frequency.exponentialRampToValueAtTime(freq*.72,t+.07);
  gain.gain.setValueAtTime(.13,t);
  gain.gain.exponentialRampToValueAtTime(.0001,t+.16);
  osc.connect(gain).connect(audio.destination);
  osc.start(t);
  osc.stop(t+.18);
}
document.addEventListener('click',() => {
  if (window.AudioContext && sound) {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') audio.resume();
  }
},true);

const side = () => paths.length%2 ? -1 : 1;
function winner() {
  return count(boards.at(-1),-side()) === 10 ? -side() : 0;
}
function clearSelection() {
  selected = -1;
  options.clear();
}
function render() {
  const board = boards.at(-1), won = winner();
  const computer = side() === -1;
  buttons.forEach((btn,i) => {
    const piece = board[i], target = options.has(i);
    btn.className = 'cell' + (piece===1?' red':piece===-1?' blue':'') +
      (i===selected?' selected':'') + (target?' target':'');
    btn.innerHTML = piece ? '<i class="ball"></i>' : '';
    btn.tabIndex = (piece===1 || target) && !busy && !won ? 0 : -1;
    const pos = cells[i];
    btn.setAttribute('aria-label',`第${pos.y+1}行 第${i-cells.findIndex(c=>c.y===pos.y)+1}位 ${piece===1?'红棋':piece===-1?'蓝棋':target?'可落子':'空位'}`);
  });
  const last = paths.at(-1);
  $('trail').innerHTML = last && !computer && selected<0 && !busy ?
    `<polyline points="${last.map(i=>points[i]).join(' ')}" stroke-dasharray="6 8"/>
     <circle cx="${points[last[0]][0]}" cy="${points[last[0]][1]}" r="12"/>` : '';
  $('round').textContent = '第 '+(Math.floor((paths.length-Number(!!won))/2)+1)+' 回合';
  $('human').textContent = count(board,1);
  $('cpu').textContent = count(board,-1);
  $('turn').textContent = won ? won===1?'你赢了！':'电脑获胜' :
    computer?'电脑思考中…':busy?'正在走棋…':'轮到你了';
  $('hint').textContent = won?'10 颗棋子全部入营':computer?'请稍候':busy?'':
    selected<0?'选一颗红棋，向上方蓝营前进':options.size?'点绿色落点，可直接连跳':'这颗棋走不了，换一颗吧';
  $('undo').disabled = !!won || (!paths.length && !busy);
  $('sound').setAttribute('aria-pressed',sound);
  [...$('levels').children].forEach((btn,i) => btn.setAttribute('aria-pressed',i===level));
}
function select(i) {
  if (busy || winner()) return;
  if (options.has(i)) return move(options.get(i));
  const board = boards.at(-1);
  if (board[i]===1 && selected!==i) {
    selected = i;
    options = moves(board,i);
    chime(840);
  } else clearSelection();
  render();
}

const pause = ms => new Promise(resolve => setTimeout(resolve,ms));
async function move(path) {
  if (!path || path.length < 2) {
    busy = false;
    render();
    return;
  }
  const token = generation;
  busy = true;
  clearSelection();
  render();
  const marble = buttons[path[0]];
  const origLeft = marble.style.left, origTop = marble.style.top;
  marble.style.zIndex = 2;
  const duration = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 220;
  for (let k=1;k<path.length;k++) {
    const [x,y] = points[path[k-1]], [u,v] = points[path[k]];
    const frame = (x,y,scale) => ({left:x/7.2+'%',top:y/8+'%',transform:`translate(-50%,-50%) scale(${scale})`});
    const anim = marble.animate([frame(x,y,1),frame((x+u)/2,(y+v)/2-10,1.22),frame(u,v,1)],
      {duration,easing:'ease-in-out',fill:'forwards'});
    await anim.finished.catch(()=>{});
    if (token !== generation) return;
    marble.style.left = u/7.2+'%';
    marble.style.top = v/8+'%';
    anim.cancel();
    chime(580+k*75);
  }
  marble.style.left = origLeft;
  marble.style.top = origTop;
  marble.style.zIndex = '';
  boards.push(play(boards.at(-1),path));
  paths.push(path);
  save();
  resume();
}
async function resume() {
  const token = generation;
  busy = !winner() && side()===-1;
  render();
  if (winner()) {
    $('outcome').textContent = $('turn').textContent;
    $('summary').textContent = `共 ${Math.ceil(paths.length/2)} 回合，你已入营 ${count(boards.at(-1),1)} 颗，电脑已入营 ${count(boards.at(-1),-1)} 颗。`;
    $('result').showModal();
  } else if (busy) {
    await pause(560);
    if (token === generation) move(choose(boards.at(-1),-1,level,boards));
  }
}
function rewind(length) {
  generation++;
  buttons.forEach((button, i) => {
    button.getAnimations().forEach(a=>a.cancel());
    button.style.left = points[i][0]/7.2+'%';
    button.style.top = points[i][1]/8+'%';
    button.style.zIndex = '';
  });
  paths.length = length;
  boards.length = length+1;
  clearSelection();
  save();
  resume();
}
$('undo').onclick = () => rewind(busy && side()===1 ? paths.length : Math.max(0,paths.length-(side()===1?2:1)));
$('reset').onclick = () => paths.length || busy ? $('confirm').showModal() : rewind(0);
$('restart').onclick = $('again').onclick = () => rewind(0);
$('rules').onclick = () => $('guide').showModal();
$('sound').onclick = () => {
  sound = !sound;
  $('sound').setAttribute('aria-pressed',sound);
  save();
  chime(880);
};
[...$('levels').children].forEach((btn,i) => btn.onclick = () => {
  level = i;
  save();
  [...$('levels').children].forEach((b,j) => b.setAttribute('aria-pressed',i===j));
});
draw();
restore();
resume();
