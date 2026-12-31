const el = id => document.getElementById(id);
const levels = document.querySelectorAll('[data-level]');
const team = side => side === 'red' ? '红方' : '蓝方';
const label = p => team(p.side) + Junqi.names[p.rank];
const sessions = JunqiSession;
const difficulty = {easy:'简单',medium:'中等'};
const outcomes = {red:'你赢了！',blue:'电脑获胜',draw:'本局和棋'};
let data, record, game, selected, computerMove, timer, reviewing = false;
let storageReady = true;
function save() {
  if (!storageReady) return;
  try {
    localStorage.setItem(sessions.key,JSON.stringify(data));
    el('saved').textContent = '已存至本机';
  } catch {
    el('saved').textContent = '存储不可用，进度未保存';
  }
}
function schedule() {
  clearTimeout(timer);
  if (!reviewing && !game.winner && game.turn === 'blue') {
    timer = setTimeout(() => act(Junqi.choose(game,record.level)),650);
  }
}
function showRecord(entry, step = entry.moves.length) {
  clearTimeout(timer);
  JunqiSound.stop();
  el('board').querySelectorAll('.ghost').forEach(node => node.remove());
  el('board').getAnimations?.({subtree:true}).forEach(animation => animation.cancel());
  record = entry;
  game = sessions.restore(entry,step);
  selected = null;
  const last = record.moves[step-1];
  computerMove = reviewing || game.turn === 'red' ? last : null;
  el('last').textContent = last?.log || '红方先手';
  el('notice').textContent = game.winner ? outcomes[game.winner] + ' ' + game.reason :
    last?.notice || (entry.challenge === null ? '红方先手 · 点一枚暗棋开始' : sessions.challenges[entry.challenge].name + ' · 红方先走');
  render();
  schedule();
}
function refreshPanel() {
  const practice = record.challenge !== null;
  el('mode').textContent = (reviewing ? '复盘 · ' : '') + (practice ? sessions.challenges[record.challenge].name : '人机对局');
  el('review').hidden = !reviewing;
  el('cursor').textContent = game.steps + ' / ' + record.moves.length;
  el('prev').disabled = !game.steps;
  el('next').disabled = game.steps === record.moves.length;
  el('return').hidden = !practice || reviewing;
  el('undo').disabled = reviewing || !sessions.canUndo(record);
  el('undo').textContent = '悔棋 (' + record.undos + ')';
  el('reset').disabled = el('challenge').disabled = reviewing;
  el('reset').textContent = practice ? '重试残局' : '重新开局';
  levels.forEach(btn => {
    btn.disabled = reviewing || !!game.winner;
    btn.setAttribute('aria-pressed',String(btn.dataset.level === record.level));
  });
  const counts = {red:Array(12).fill(0), blue:Array(12).fill(0)};
  for (const p of game.board) if (p) counts[p.side][p.rank]++;
  el('counts').innerHTML = [11,1,10,9,8,7,6,5,4,3,2,0].map(rank =>
    '<tr><td>'+Junqi.names[rank]+'</td><td>'+counts.red[rank]+'</td><td>'+counts.blue[rank]+'</td></tr>').join('');
  const alerts = [];
  if (counts.red[1] === 1 && counts.blue[11]) alerts.push('我方仅剩一名工兵');
  if (!counts.red[11]) alerts.push('我方无雷，注意守旗');
  if (!counts.blue[11]) alerts.push('敌雷已清，可夺旗');
  el('alerts').textContent = game.winner ? '' : alerts.join(' · ');
}
function animateMove(move,mover,target) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const cells = el('board').children;
  const end = cells[move.to];
  if (!end.animate) return;
  if (!mover) {
    end.animate([{rotate:'y 90deg'},{rotate:'y 0deg'}],240);
    return;
  }
  const start = cells[move.from].getBoundingClientRect();
  const finish = end.getBoundingClientRect();
  const dx = start.x + start.width/2 - finish.x - finish.width/2;
  const dy = start.y + start.height/2 - finish.y - finish.height/2;
  const duration = Math.min(350,155 + Math.hypot(dx,dy)*0.38);
  const ghost = document.createElement('span');
  ghost.className = 'cell piece ghost '+mover.side;
  ghost.textContent = Junqi.names[mover.rank];
  placeCell(ghost, move.to);
  el('board').append(ghost);
  ghost.animate([{translate:dx+'px '+dy+'px'},{translate:'0 0'}],{duration,easing:'ease-out'}).onfinish = () => ghost.remove();
  if (game.board[move.to] === mover) {
    end.animate([{opacity:0},{opacity:0}],duration);
  }
  if (target || Junqi.camps.has(move.to)) {
    const blast = target && (mover.rank === 10 || target.rank === 10);
    const color = blast ? '#ed8034' : target ? '#ffbb42' : '#5eb294';
    end.animate([{boxShadow:'0 0 0 2px '+color,translate:blast?'3px 0':'0 0'},
      {boxShadow:'0 0 14px 7px '+color,translate:blast?'-3px 0':'0 0'},
      {boxShadow:'0 0 0 transparent',translate:'0 0'}],{delay:duration,duration:220});
  }
}
const position = i => ({
  x: 50 + (i % Junqi.cols) * 100,
  y: 36 + Math.floor(i / Junqi.cols) * 60 + (i >= 30 ? 48 : 0)
});
function placeCell(node, index) {
  const {x,y} = position(index);
  node.style.setProperty('--x', x / 5 + '%');
  node.style.setProperty('--y', y / 7.8 + '%');
}
function drawMap() {
  const routes = el('routes');
  const lines = Junqi.edges.map(({a,b,rail}) => {
    const from = position(a), to = position(b);
    const line = 'x1="'+from.x+'" y1="'+from.y+'" x2="'+to.x+'" y2="'+to.y+'"';
    return rail ? '<g class="rail"><line '+line+'/><line class="sleepers" '+line+'/></g>' : '<line '+line+'/>';
  });
  routes.innerHTML = lines.join('') + '<text x="150" y="400">山</text><text x="350" y="400">界</text>';
}
function render() {
  refreshPanel();
  const legal = Junqi.moves(game.board,'red');
  const targets = legal.filter(m => selected !== null && m.from === selected).map(m => m.to);
  const board = el('board');
  game.board.forEach((p,i) => {
    let btn = board.children[i];
    if (!btn) {
      btn = document.createElement('button');
      btn.onclick = () => clickCell(i);
      placeCell(btn, i);
      board.append(btn);
    }
    const title = !p ? '空位' : p.open ? label(p) : '暗棋';
    btn.className = 'cell ' + (!p ? 'empty' : p.open ? 'piece '+p.side : 'back');
    btn.classList.toggle('camp',Junqi.camps.has(i));
    btn.classList.toggle('base',Junqi.bases.has(i));
    const terrain = Junqi.bases.has(i) ? '大本营' : Junqi.camps.has(i) ? '行营' : '兵站';
    btn.classList.toggle('target',targets.includes(i));
    btn.classList.toggle('selected',selected === i);
    let mark = '';
    if (computerMove?.from === i) mark = '起';
    if (computerMove?.to === i) {
      if (computerMove.from === undefined) mark = '翻';
      else mark = p?.rank === 11 ? '触雷' : '至';
    }
    if (mark) btn.dataset.mark = mark;
    else delete btn.dataset.mark;
    btn.setAttribute('aria-label', Math.floor(i/Junqi.cols)+1+'行'+(i%Junqi.cols+1)+'列，'+terrain+'，'+title+(mark ? '，电脑上一步：'+mark : '')+(targets.includes(i)?'，可以走到这里':''));
    if (p && !p.open) btn.innerHTML = '<span>✥</span>';
    else btn.textContent = p ? Junqi.names[p.rank] : terrain;
  });
  if (reviewing) {
    el('round').textContent = '复盘 · 第 '+game.steps+' 步';
    el('turn').textContent = '棋局复盘';
    el('hint').textContent = '可逐步查看每次翻棋和移动。';
    return;
  }
  el('round').textContent = '第 '+(Math.ceil((game.steps + (game.winner ? 0 : 1))/2))+' 回合';
  el('turn').textContent = game.winner ? ({red:'你赢了！',blue:'电脑获胜',draw:'本局和棋'})[game.winner] : game.turn === 'red' ? '轮到你了' : '电脑思考中…';
  el('hint').textContent = game.winner ? '可在战绩与复盘中回看本局。' : game.turn === 'blue' ? '蓝方正在选择下一步。' : selected !== null ? '点亮点移动，或点亮框攻击。' : '点击暗棋翻开，或选择你的红棋。';
}
function act(move) {
  const target = game.board[move.to], actor = team(game.turn);
  const mover = game.board[move.from];
  if (!Junqi.play(game,move)) return;
  const result = game.board[move.to];
  JunqiSound.announce(game, mover, target);
  let log;
  if (!mover) log = actor+'翻出了'+label(target);
  else if (target?.rank === 11 && result === target) log = label(mover)+'触雷退场，'+label(target)+'留在原位';
  else if (!target) log = label(mover)+'移至第'+(Math.floor(move.to/Junqi.cols)+1)+'行第'+(move.to%Junqi.cols+1)+'列';
  else if (!result) log = label(mover)+'与'+label(target)+'同时退场';
  else log = label(result)+'击败了'+label(result === mover ? target : mover);
  el('last').textContent = log+'。';
  selected = null;
  computerMove = actor === '蓝方' ? move : null;
  const notice = el('notice');
  if (computerMove) {
    const where = i => (Math.floor(i / Junqi.cols) + 1) + '行' + (i % Junqi.cols + 1) + '列';
    const route = mover ? where(move.from) + ' → ' + where(move.to) : where(move.to);
    const detail = mover && !target ? label(mover)+'移动' : log;
    notice.textContent = '电脑' + (mover ? (target ? '交锋' : '走棋') : '翻棋') + ' · ' + route + '　' + detail + '。';
  } else {
    notice.textContent = game.winner ? '对局结束' : '电脑正在走棋…';
  }
  record.moves.push({from:move.from,to:move.to,log:log+'。',notice:computerMove ? notice.textContent : log+'。'});
  if (game.winner) sessions.finish(data,record,game.winner);
  save();
  render();
  animateMove(move,mover,target);
  if (game.winner) {
    const title = el('turn').textContent;
    const reason = game.reason + '。';
    el('result-title').textContent = title;
    el('result-detail').textContent = reason;
    el('result').dataset.outcome = game.winner;
    notice.textContent = title + '　' + reason;
    for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
    el('result').showModal();
  } else schedule();
}
function clickCell(i) {
  if (reviewing || game.winner || game.turn !== 'red') return;
  const legal = Junqi.moves(game.board,'red');
  const action = legal.find(m => m.to === i && (m.from === undefined || m.from === selected));
  if (action) return act(action);
  selected = selected !== i && legal.some(m => m.from === i) ? i : null;
  render();
  if (selected === null && game.board[i]?.side === 'red' && !legal.some(m => m.from === i))
    el('hint').textContent = [0,11].includes(game.board[i].rank) ? Junqi.names[game.board[i].rank]+'固定在原位，不能移动。' : '这枚棋子当前不能移动，可以翻棋或另选红棋。';
}
function activate() {
  reviewing = false;
  showRecord(data.practice || data.normal);
}
function reset() {
  const next = sessions.create(record.level,record.challenge);
  if (record.challenge === null) data.normal = next;
  else data.practice = next;
  save();
  activate();
}
for (const btn of levels) btn.onclick = () => {
  record.level = btn.dataset.level;
  refreshPanel();
  save();
};
el('undo').onclick = () => {
  if (reviewing || !sessions.canUndo(record)) return;
  record.moves.splice(-2);
  record.undos--;
  save();
  activate();
};
el('replay').onclick = () => {
  el('result').close();
  reset();
};
el('reset').onclick = () => {
  if (!game.steps || game.winner || confirm('结束当前对局并重新开始？')) reset();
};
el('rules').onclick = () => el('guide').showModal();
el('history').onclick = () => {
  const lines = Object.entries(data.stats).map(([level,[wins,losses,draws]]) => {
    const total = wins + losses + draws;
    const rate = total ? Math.round(100*wins/total)+'%' : '—';
    return difficulty[level]+' · '+wins+'胜 '+losses+'负 '+draws+'和 · 胜率 '+rate;
  });
  lines.push('当前连胜 '+data.streak+' · 最长连胜 '+data.best);
  el('stats').textContent = lines.join('\n');
  el('matches').textContent = data.history.length ? '' : '完成一局后可在这里查看。';
  for (const entry of data.history) {
    const btn = document.createElement('button');
    const name = sessions.challenges[entry.challenge]?.name || difficulty[entry.level];
    btn.textContent = new Date(entry.date).toLocaleDateString()+' · '+name+' · '+outcomes[entry.winner]+' · '+entry.moves.length+'步';
    btn.onclick = () => {
      el('records').close();
      reviewing = true;
      showRecord(entry,0);
    };
    el('matches').append(btn);
  }
  el('records').showModal();
};
el('prev').onclick = () => showRecord(record,game.steps-1);
el('next').onclick = () => showRecord(record,game.steps+1);
el('exit').onclick = activate;
el('challenge').onclick = () => el('puzzles').showModal();
sessions.challenges.forEach(({name},i) => {
  const btn = document.createElement('button');
  btn.textContent = name;
  btn.onclick = () => {
    if (data.practice && !data.practice.winner && data.practice.moves.length && !confirm('结束当前残局，开始新挑战？')) return;
    el('puzzles').close();
    data.practice = sessions.create(record.level,i);
    save();
    activate();
  };
  el('list').append(btn);
});
el('return').onclick = () => {
  data.practice = null;
  save();
  activate();
};
function loadSession() {
  try {
    data = sessions.load();
    el('saved').textContent = '本机自动存档';
  } catch {
    storageReady = false;
    data = sessions.fresh();
    el('saved').textContent = '存档读取失败，本局暂存';
  }
  JunqiSound.setEnabled(data.sound);
  activate();
}
el('sound').onclick = () => {
  data.sound = !data.sound;
  JunqiSound.setEnabled(data.sound);
  save();
};
window.addEventListener('storage', event => {
  if (event.key !== sessions.key) return;
  if (el('result').open) el('result').close();
  loadSession();
});
drawMap();
loadSession();
if (storageReady && !localStorage.getItem(sessions.key)) save();

// Keep the existing game and dialogs mounted. The fixed layout also works
// in installed apps and browsers that decline native fullscreen.
const fullscreenButton = el('board-fullscreen');
const root = document.documentElement;
let previousScroll = 0;
function boardOnly(enabled) {
  if (root.classList.contains('board-only') === enabled) return;
  if (enabled) previousScroll = window.scrollY;
  root.classList.toggle('board-only',enabled);
  fullscreenButton.setAttribute('aria-pressed',String(enabled));
  fullscreenButton.querySelector('span').textContent = enabled ? '退出全屏' : '棋盘全屏';
  if (!enabled) window.scrollTo(0,previousScroll);
}
function exitBoard() {
  boardOnly(false);
  if (document.fullscreenElement === root) document.exitFullscreen().catch(() => {});
}
fullscreenButton.onclick = () => {
  if (root.classList.contains('board-only')) return exitBoard();
  boardOnly(true);
  if (document.fullscreenEnabled && !document.fullscreenElement) {
    root.requestFullscreen().catch(() => { /* Keep the viewport layout. */ });
  }
};
document.addEventListener('fullscreenchange', () => {
  if (!document.fullscreenElement) boardOnly(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && root.classList.contains('board-only') &&
      !document.querySelector('dialog[open]')) exitBoard();
});
