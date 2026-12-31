const Junqi = (() => {
  const names = ['军旗','工兵','排长','连长','营长','团长','旅长','师长','军长','司令','炸弹','地雷'];
  const flag = 0, bomb = 10, mine = 11;
  const other = side => side === 'red' ? 'blue' : 'red';
  const cols = 5, size = 60;
  const camps = new Set([11,13,17,21,23,36,38,42,46,48]);
  const bases = new Set([1,3,56,58]);
  const edges = [];
  const links = Array.from({length:size}, () => []);
  function connect(a,b,rail = false) {
    edges.push({a,b,rail});
    links[a].push({to:b,rail});
    links[b].push({to:a,rail});
  }
  for (let i = 0; i < size; i++) {
    const row = Math.floor(i / cols), col = i % cols;
    if (col < 4) connect(i,i+1,[1,5,6,10].includes(row));
    if (row < 11 && (row !== 5 || col % 2 === 0))
      connect(i,i+cols,row >= 1 && row < 10 && (col === 0 || col === 4 || row === 5));
    for (const dc of [-1,1]) {
      const to = i + cols + dc;
      if (row < 11 && col+dc >= 0 && col+dc < cols && (camps.has(i) || camps.has(to)))
        connect(i,to);
    }
  }
  function start() {
    const army = [0,1,1,1,2,2,2,3,3,3,4,4,5,5,6,6,7,7,8,9,10,10,11,11,11];
    const pieces = ['red','blue'].flatMap(side => army.map(rank => ({side,rank,open:false})));
    for (let i = pieces.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pieces[i],pieces[j]] = [pieces[j],pieces[i]];
    }
    const board = Array.from({length:size},(_,i) => camps.has(i) ? null : pieces.pop());
    return {board,turn:'red',steps:0,quiet:0,winner:null};
  }
  function destinations(board,from) {
    const reachable = new Set(links[from].map(edge => edge.to));
    for (const first of links[from]) {
      if (!first.rail) continue;
      const step = first.to - from;
      let edge = first;
      while (edge) {
        const at = edge.to;
        reachable.add(at);
        if (board[at]) break;
        edge = links[at].find(link => link.rail && link.to === at + step);
      }
    }
    return reachable;
  }
  function moves(board, side) {
    const options = [];
    board.forEach((p,i) => {
      if (!p) return;
      if (!p.open) { options.push({to:i}); return; }
      if (p.side !== side || p.rank === mine || p.rank === flag) return;
      for (const to of destinations(board,i)) {
        const q = board[to];
        if (q && (!q.open || q.side === side || camps.has(to))) continue;
        if (q && q.rank < bomb && p.rank < q.rank) continue;
        if (q?.rank === flag && board.some(v => v?.side === q.side && v.rank === mine)) continue;
        options.push({from:i,to});
      }
    });
    return options;
  }
  function resolve(board,{from,to}) {
    const p = board[from], q = board[to];
    board[from] = null;
    if (!q || q.rank === flag) board[to] = p;
    else if (p.rank === bomb || q.rank === bomb || p.rank === q.rank) board[to] = null;
    else if (q.rank === mine ? p.rank === 1 : p.rank > q.rank) board[to] = p;
  }
  function positionKey(board, turn) {
    return turn + board.map(p => {
      if (!p) return '.';
      if (!p.open) return '?';
      return String.fromCharCode((p.side === 'red' ? 65 : 97) + p.rank);
    }).join('');
  }
  function play(game,move) {
    const {board,turn} = game;
    if (game.winner || !moves(board,turn).some(m => m.from === move.from && m.to === move.to)) return false;
    const target = board[move.to];
    if (!game.seen || target) game.seen = {};
    if (!target && !game.quiet) game.seen[positionKey(board,turn)] = 1;
    game.steps++;
    game.quiet = target ? 0 : game.quiet+1;
    if (move.from === undefined) target.open = true;
    else {
      resolve(board,move);
      if (target?.rank === flag) {
        game.winner = turn;
        game.reason = '夺取了对方军旗';
      }
    }
    game.turn = other(turn);
    if (game.winner) return true;
    const key = positionKey(board,game.turn);
    game.seen[key] = (game.seen[key] || 0) + 1;
    if (!moves(board,game.turn).length) {
      const both = !moves(board,turn).length;
      game.winner = both ? 'draw' : turn;
      game.reason = both ? '双方都无棋可走' : '对方已无棋可走';
    } else if (game.seen[key] >= 3 || game.quiet >= 80) {
      game.winner = 'draw';
      game.reason = game.quiet >= 80 ? '连续 80 步没有翻棋或交锋' : '同一方在相同局面下第三次走棋';
    }
    return true;
  }
  const value = p => p ? [1000,5,2,3,4,5,6,7,8,9,7,8][p.rank] : 0;
  // Unrevealed locations share a single pool of possible identities.
  function flipValue(board,side,to,pool) {
    let score = 0;
    for (const at of destinations(board,to)) {
      const p = board[at];
      if (!p?.open || camps.has(at) || p.rank === flag || p.rank === mine) continue;
      for (const unknown of pool) {
        if (unknown.side === p.side) continue;
        const vulnerable = unknown.rank !== mine && (p.rank === bomb ? unknown.rank !== flag : unknown.rank >= p.rank);
        if (p.side === side && vulnerable) score -= value(p) * 0.15;
        if (p.side !== side && unknown.rank !== flag && unknown.rank <= p.rank) score -= value(unknown) * 0.05;
        if (p.side !== side && unknown.rank > p.rank && unknown.rank < bomb) score += 0.5;
      }
    }
    return score / pool.length;
  }
  function lookAheadChoice(game, options, level) {
    const {board,turn:side} = game;
    const simple = level === 'easy';
    const worth = [10000,7,2,3,4,5,6,8,11,15,9,10];
    const pool = board.filter(p => p && !p.open);
    function position(p, at, state) {
      let pressure = 0, support = 0;
      for (let i = 0; i < state.length; i++) {
        const target = state[i];
        if (!target?.open || i === at) continue;
        const distance = Math.abs(at % cols - i % cols)
          + Math.abs(Math.floor(at / cols) - Math.floor(i / cols));
        if (target.side === p.side) {
          if (distance === 1 && target.rank === 1 && p.rank > 3) support += 0.28;
          if (target.rank === flag && !state.some(q => q?.side === p.side && q.rank === mine))
            support += 1.4 / (1 + distance);
          continue;
        }
        let weight = 0;
        if (target.rank === flag) weight = state.some(q => q?.side === target.side && q.rank === mine) ? 0.4 : 5;
        else if (target.rank === mine && (p.rank === 1 || p.rank === bomb)) weight = 5;
        else if (target.rank < p.rank && target.rank < bomb && !camps.has(i)) weight = 2;
        pressure = Math.max(pressure, weight / (1 + distance));
      }
      // Once the board opens up, give pursuit more weight than staying in camp.
      const urgency = Math.min(1,game.quiet / 10);
      const shelter = camps.has(at) ? (0.45 + worth[p.rank] * 0.05) * (1 - urgency) : 0;
      return pressure * (1 + urgency) + support + shelter;
    }
    function cost(p,state) {
      if (p.rank === 1 && state.some(q => q?.rank === mine && q.side !== p.side)
          && state.filter(q => q?.rank === 1 && q.side === p.side).length === 1) return 12;
      return worth[p.rank];
    }
    function choices(state, legal, root = false) {
      const scored = [];
      const flips = [];
      for (const move of legal) {
        if (move.from === undefined) {
          flips.push(move);
          continue;
        }
        const mover = state[move.from], target = state[move.to];
        const next = state.slice();
        resolve(next,move);
        const survivor = next[move.to];
        let score = -position(mover,move.from,state);
        if (target && survivor !== target) score += cost(target,state);
        if (survivor === mover) score += position(mover,move.to,next);
        else score -= cost(mover,state);
        scored.push({move,next,score,win:target?.rank === flag});
      }
      // Group flips into one unknown outcome. Looking ahead treats a flip
      // as spending a turn, without reading the piece it would reveal.
      if (flips.length) {
        if (root) {
          const progress = Math.min(5,game.quiet * 0.32);
          const ranked = flips.map(move => ({
            move, next:state,
            score:0.35 + progress + flipValue(state,side,move.to,pool) + Math.random()*0.12
          }));
          scored.push(ranked.sort((a,b) => b.score-a.score)[0]);
        } else scored.push({move:flips[0],next:state,score:0.35});
      }
      return scored;
    }
    function reply(state, player, depth) {
      const replies = choices(state,moves(state,player));
      if (!replies.length) return moves(state,other(player)).length ? -10000 : 0;
      replies.sort((a,b) => b.score-a.score);
      if (replies[0].win || depth === 1) return replies[0].score;
      let best = -Infinity;
      for (const candidate of replies.slice(0,5)) {
        best = Math.max(best,candidate.score - 0.85 * reply(candidate.next,other(player),depth-1));
      }
      return best;
    }
    let best, high = -Infinity;
    for (const candidate of choices(board,options,true)) {
      if (candidate.win) return candidate.move;
      const response = reply(candidate.next,other(side),simple ? 1 : 2);
      const noise = Math.random() * (simple ? 0.75 : 0.12);
      const score = candidate.score - repetition(game,candidate.move,candidate.next)
        - (simple ? 0.8 : 0.93) * response + noise;
      if (score > high) { best = candidate.move; high = score; }
    }
    return best;
  }
  function repetition(game, move, next) {
    if (game.board[move.to] || !game.seen) return 0;
    return 1.8 * (game.seen[positionKey(next,other(game.turn))] || 0);
  }
  function choose(game,level) {
    const options = moves(game.board,game.turn);
    return lookAheadChoice(game,options,level);
  }
  return {names,cols,camps,bases,edges,start,moves,play,choose};
})();
