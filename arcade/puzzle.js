function box(i,n){
  return Math.floor(i/(n*(n/3)))*(n/3)+Math.floor(i%n/3);
}
export function peer(i,j,n){
  return i%n===j%n || Math.floor(i/n)===Math.floor(j/n) || box(i,n)===box(j,n);
}
export function candidates(a,i,n){
  const set=new Set(Array.from({length:n},(_,k)=>k+1));
  a.forEach((v,j)=>{if(v&&peer(i,j,n)) set.delete(v)});
  return [...set];
}
// Stop after two completions. Bit masks keep uniqueness checks cheap.
export function solve(a,n,rng=null){
  const rows=Array(n).fill(0), cols=rows.slice(), boxes=rows.slice();
  const used=i=>rows[Math.floor(i/n)]|cols[i%n]|boxes[box(i,n)];
  function toggle(i,b){
    rows[Math.floor(i/n)]^=b;
    cols[i%n]^=b;
    boxes[box(i,n)]^=b;
  }
  const grid=a.slice();
  let count=0, answer;
  for(let i=0;i<a.length;i++) if(a[i]){
    const b=1<<(a[i]-1);
    if(used(i)&b) return {count:0};
    toggle(i,b);
  }
  function search(){
    let pick=-1, mask, min=n+1;
    for(let i=0;i<grid.length;i++) if(!grid[i]){
      const avail=((1<<n)-1)&~used(i);
      let size=0;
      for(let m=avail;m;m&=m-1) size++;
      if(size<min){min=size;pick=i;mask=avail}
      if(size<=1) break;
    }
    if(pick<0){count++;answer=grid.slice();return}
    const bits=[];
    for(let m=mask;m;m&=m-1) bits.push(m&-m);
    while(bits.length){
      const b=bits.splice(rng?Math.floor(rng()*bits.length):0,1)[0];
      grid[pick]=Math.log2(b)+1;
      toggle(pick,b);
      search();
      toggle(pick,b);
      grid[pick]=0;
      if(count>=(rng?1:2)) return;
    }
  }
  search();
  return {count,answer};
}
export function puzzle(n,clues,seed){
  const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const {answer}=solve(Array(n*n).fill(0),n,rng);
  const given=answer.slice(), pool=given.map((_,i)=>i);
  let left=given.length;
  while(pool.length&&left>clues){
    const i=pool.splice(Math.floor(rng()*pool.length),1)[0];
    given[i]=0;
    if(solve(given,n).count!==1) given[i]=answer[i];
    else left--;
  }
  return {given,answer};
}
