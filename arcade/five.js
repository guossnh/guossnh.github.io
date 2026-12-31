const N=15;
const dirs=[[1,0],[0,1],[1,1],[1,-1]];
function offset(i,x,y,d) {
  const r=Math.floor(i/N)+d*y, c=i%N+d*x;
  return r>=0 && r<N && c>=0 && c<N ? r*N+c : -1;
}
export function line(board,i) {
  if(!board[i]) return;
  for(const [x,y] of dirs){
    const path=[i];
    for(const sign of [-1,1]){
      for(let d=sign; ;d+=sign){
        const j=offset(i,x,y,d);
        if(board[j]!==board[i]) break;
        path.push(j);
      }
    }
    if(path.length>=5) return path;
  }
}

// Count distinct winning ends, including broken fours, in windows crossing i.
function pressure(board,i,p){
  let fours=0, threes=0, score=0;
  for(const [x,y] of dirs){
    let triple=0, best=0;
    const ends=new Set();
    for(let start=-4;start<=0;start++){
      let stones=1, hole;
      for(let k=start;k<start+5;k++){
        if(!k) continue;
        const j=offset(i,x,y,k);
        if(board[j]===p) stones++;
        else if(board[j]===0) hole=j;
        else {stones=0;break}
      }
      if(stones===5) return 1e7;
      if(stones===4) ends.add(hole);
      if(stones===3){
        const before=offset(i,x,y,start-1), after=offset(i,x,y,start+5);
        if((before>=0&&board[before]===0)||(after>=0&&board[after]===0)) triple++;
      }
      best=Math.max(best,stones);
    }
    fours+=ends.size;
    if(triple>=2) threes++;
    score+=[0,1,12,95,1500][best]+triple*55;
  }
  return score+(fours>=2?90000:fours&&threes?22000:threes>=2?10000:0);
}
function rank(board,p){
  const moves=[];
  board.forEach((stone,i)=>{
    if(stone || !dirs.some(([x,y])=>board[offset(i,x,y,1)]||board[offset(i,x,y,-1)]||board[offset(i,x,y,2)]||board[offset(i,x,y,-2)])) return;
    const attack=pressure(board,i,p), defend=pressure(board,i,3-p);
    const center=14-Math.abs(i%N-7)-Math.abs(Math.floor(i/N)-7);
    moves.push({i,attack,defend,score:attack+.93*defend+center*.6});
  });
  return moves.sort((a,b)=>b.score-a.score);
}
export function bot(board,p,level){
  const moves=rank(board,p);
  if(!moves.length) return 112;
  if(moves[0].score>=9e6) return moves[0].i;
  if(level===0) return moves[Math.floor(Math.random()*Math.min(5,moves.length))].i;
  if(level===1){
    const equal=moves.filter(m=>m.score>=moves[0].score-1);
    return equal[Math.floor(Math.random()*equal.length)].i;
  }
  // Consider the strongest counterplay and our next forcing move.
  let best=-Infinity, choice;
  for(const m of moves.slice(0,9)){
    board[m.i]=p;
    let worst=Infinity;
    for(const reply of rank(board,3-p).slice(0,5)){
      if(reply.attack>=1e7){worst=-1e7;break}
      board[reply.i]=3-p;
      const follow=rank(board,p)[0];
      const value=m.attack*.62+m.defend*.25-reply.attack+.6*(follow?.attack||0);
      board[reply.i]=0;
      worst=Math.min(worst,value);
      if(worst<=best) break;
    }
    board[m.i]=0;
    if(worst>best || (worst===best && Math.random()<.3)){best=worst;choice=m.i}
  }
  return choice;
}
