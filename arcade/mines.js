function around(i,n) {
  const result=[];
  for (let r=Math.max(0,Math.floor(i/n)-1);r<=Math.min(n-1,Math.floor(i/n)+1);r++)
    for (let c=Math.max(0,i%n-1);c<=Math.min(n-1,i%n+1);c++)
      if (r*n+c!==i) result.push(r*n+c);
  return result;
}
export function lay(n,total,start) {
  const safe=new Set([start,...around(start,n)]);
  const field=Array(n*n).fill(0);
  const pool=field.map((_,i)=>i).filter(i=>!safe.has(i));
  for(let k=0;k<total;k++){
    const i=pool.splice(Math.floor(Math.random()*pool.length),1)[0];
    field[i]=-1;
  }
  return field.map((v,i)=>v===-1?v:around(i,n).filter(j=>field[j]===-1).length);
}
export function reveal(s,i){
  if(s.flags.includes(i)) return;
  if(!s.field) s.field=generate(s.n,s.total,i);
  const open=new Set(s.open), flags=new Set(s.flags);
  const near=around(i,s.n);
  if(open.has(i) && near.filter(j=>flags.has(j)).length!==s.field[i]) return;
  const queue=new Set(open.has(i)?near:[i]);
  for(const j of queue){
    if(flags.has(j)||open.has(j)) continue;
    if(s.field[j]===-1){s.blast=j;return 'loss'}
    open.add(j);
    if(!s.field[j]) around(j,s.n).forEach(k=>queue.add(k));
  }
  s.open=[...open];
  if(open.size===s.n*s.n-s.total) return 'win';
}

// Simulate only deductions visible to the player: all unknown neighbors
// are mines, or enough mines have been marked to clear the rest.
export function deducible(field,n,start,total){
  const safe=new Set([start]), mines=new Set();
  let size;
  do {
    size=safe.size+mines.size;
    for(const i of safe){
      const near=around(i,n);
      const unknown=near.filter(j=>!safe.has(j)&&!mines.has(j));
      const left=field[i]-near.filter(j=>mines.has(j)).length;
      if(left===0) unknown.forEach(j=>safe.add(j));
      else if(left===unknown.length) unknown.forEach(j=>mines.add(j));
    }
  }while(size!==safe.size+mines.size);
  return safe.size===n*n-total;
}
export function generate(n,total,start){
  let field=lay(n,total,start);
  if(n===9){
    for(let i=0;i<60&&!deducible(field,n,start,total);i++)field=lay(n,total,start);
  }
  return field;
}
