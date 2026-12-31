const Checkers = (() => {
  // Doubled horizontal coordinates keep all six directions integral.
  const cells = [], index = new Map();
  const widths = [1,2,3,4,13,12,11,10,9,10,11,12,13,4,3,2,1];
  widths.forEach((width, y) => {
    for (let x = 1-width; x < width; x += 2) {
      index.set([x,y].join(), cells.length);
      cells.push({x, y, camp: y < 4 ? -1 : y > 12 ? 1 : 0});
    }
  });
  const directions = [[2,0],[1,1],[-1,1],[-2,0],[-1,-1],[1,-1]];
  const links = cells.map(({x,y}) => directions.map(([dx,dy]) =>
    [index.get([x+dx,y+dy].join()), index.get([x+2*dx,y+2*dy].join())]));
  const initial = () => cells.map(c => c.camp);
  const count = (board, side) => board.reduce((n,s,i) =>
    n + Number(s === side && cells[i].camp === -side), 0);

  function moves(board, from) {
    const paths = new Map();
    if (!board[from]) return paths;
    // Only jumps can be extended. The starting hole stays empty in transit.
    const queue = [[from]];
    for (const path of queue) {
      for (const [over,to] of links[path.at(-1)]) {
        if (over !== from && board[over] && board[to] === 0 && !paths.has(to)) {
          const next = [...path,to];
          paths.set(to,next);
          queue.push(next);
        }
      }
    }
    for (const [to] of links[from]) {
      if (board[to] === 0) paths.set(to,[from,to]);
    }
    return paths;
  }

  function play(board,path) {
    const next = board.slice();
    next[path.at(-1)] = board[path[0]];
    next[path[0]] = 0;
    return next;
  }

  // Reward advancing the rear pieces and filling the far corners first.
  function value(i,side) {
    const {x,y,camp} = cells[i];
    const remaining = 8 + side*(y-8);
    return -remaining - .034*remaining**2 - .19*Math.abs(x) + (camp === -side ? 2 : 0);
  }
  function candidates(board,side) {
    const choices = [];
    board.forEach((piece,i) => {
      if (piece !== side) return;
      for (const [to,path] of moves(board,i)) {
        choices.push({path, score:value(to,side)-value(i,side)});
      }
    });
    return choices;
  }

  // When the camp is nearly full, steer stragglers toward actual vacancies.
  function distance(board,side) {
    const holes = cells.filter((c,i) => c.camp === -side && board[i] !== side);
    if (!holes.length) return 0;
    let total = 0;
    board.forEach((piece,i) => {
      if (piece !== side || cells[i].camp === -side) return;
      total += Math.min(...holes.map(h => {
        const dy = Math.abs(h.y-cells[i].y);
        return Math.max(dy,(dy+Math.abs(h.x-cells[i].x))/2);
      }));
    });
    return total;
  }
  function choose(board, side, level, past = []) {
    const choices = candidates(board,side);
    const late = count(board,side) >= 6;
    const oldDistance = late ? distance(board,side) : 0;
    for (const move of choices) {
      const next = play(board,move.path);
      if (count(next,side) === 10) return move.path;
      if (late) move.score += 2.5*(oldDistance-distance(next,side));
      for (const prev of past.slice(-12)) {
        if (next.every((p,i) => p !== side || prev[i] === side)) move.score -= 5;
      }
      move.score += Math.random()*[1.8,.65,.24][level];
      if (level === 2) {
        const replies = candidates(next,-side).sort((a,b) => b.score-a.score);
        const bestReply = replies[0];
        const threat = bestReply ? bestReply.score : 0;
        const afterReply = bestReply ? play(next,bestReply.path) : next;
        const follow = Math.max(0,...candidates(afterReply,side).map(r => r.score));
        move.score += .32*follow - .48*threat;
      }
    }
    return choices.sort((a,b) => b.score-a.score)[0]?.path;
  }
  return {cells,links,initial,count,moves,play,choose};
})();
if (typeof module !== 'undefined') module.exports = Checkers;
