// Draw the moon, mountain silhouettes and broken reflections in CSS pixels.
const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const tau = Math.PI * 2;
const wave = x => (Math.sin(x) + 1) / 2;
function paint(lift, seconds, beat) {
  const {width:w,height:h} = canvas.getBoundingClientRect();
  const scale = Math.min(devicePixelRatio, 2);
  if (canvas.width !== Math.round(w*scale) || canvas.height !== Math.round(h*scale)) {
    canvas.width = Math.round(w*scale);
    canvas.height = Math.round(h*scale);
    ctx.setTransform(scale,0,0,scale,0,0);
  }
  const x = w/2, sea = h*.69, r = h*.092;
  const y = h*(.605 - .149*lift);
  const sky = ctx.createLinearGradient(0,0,0,h);
  for (const [p,c] of [[0,'#0b303d'],[.44,'#22616c'],[.69,'#80c7b0'],[.7,'#306870'],[1,'#092c38']]) sky.addColorStop(p,c);
  ctx.fillStyle = sky;
  ctx.fillRect(0,0,w,h);
  for(let i=1;i<105;i++){
    const sx = (i*.618%1)*w, sy = (i*i*.11231%1)*sea*.9;
    if(Math.abs(sx-x)<150 && sy<h*.35) continue;
    ctx.fillStyle = 'rgba(255,249,209,' + (.2+.58*wave(i+seconds)) + ')';
    ctx.beginPath(); ctx.arc(sx,sy,.4+i%4*.25,0,tau); ctx.fill();
  }
  const glow = ctx.createRadialGradient(x,y,r*.4,x,y,r*3.3);
  glow.addColorStop(0,'#ffe9a77a'); glow.addColorStop(1,'#ffe9a700');
  ctx.fillStyle=glow;ctx.fillRect(0,0,w,h);
  for(let i=1;i<=3;i++){
    ctx.strokeStyle='rgba(255,246,193,'+(.38-i*.09)+')';
    ctx.beginPath(); ctx.arc(x,y,r*(1+i*.19),0,tau);ctx.stroke();
  }
  const moon=ctx.createLinearGradient(x,y-r,x,y+r);
  moon.addColorStop(0,'#fffbe1');moon.addColorStop(1,'#ffcf84');
  ctx.fillStyle=moon;ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill();
  if(beat){
    ctx.fillStyle='#624629';ctx.font='600 '+r+'px system-ui';ctx.textAlign='center';
    ctx.textBaseline='middle';ctx.fillText(beat,x,y);
  }
  for(let layer=0;layer<3;layer++){
    ctx.fillStyle=['#35747a','#215964','#123e4a'][layer];
    ctx.beginPath();ctx.moveTo(0,sea);
    for(let j=0;j<=w;j++){
      const u=Math.abs(j-x)/x;
      const ridge=.24+.21*wave(j*.019+layer*9)+.06*wave(j*.067)+.03*wave(j*.18);
      ctx.lineTo(j,sea-h*Math.max(0,u-.18-layer*.09)*ridge*(.77-layer*.14));
    }
    ctx.lineTo(w,sea);ctx.fill();
  }
  for(let i=0;i<100;i++){
    const t=i/100, offset=Math.sin(i*73+seconds*1.45)*r*(.18+t*.84);
    const len=r*(.12+wave(i*45+seconds)*1.5)*(1-t*.6);
    ctx.fillStyle='rgba(255,225,153,'+(.68*(1-t)**2)+')';
    ctx.fillRect(x+offset-len/2,sea+t*h*.22,len,1.4);
    ctx.fillStyle='#b7f5ed30';
    ctx.fillRect((i*.382%1)*w+offset*.25,sea+t*h*.15,4+i%21,1);
  }
}
