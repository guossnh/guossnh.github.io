// A fixed playhead reads the score from left to right. One grid cell = one beat.
const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const gold='#ffcf69', mint='#63efcf';
function paint(position, moving){
  const w=canvas.clientWidth, h=canvas.clientHeight, ratio=Math.min(2,devicePixelRatio);
  if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){
    canvas.width=Math.round(w*ratio);
    canvas.height=Math.round(h*ratio);
  }
  ctx.setTransform(ratio,0,0,ratio,0,0);
  ctx.clearRect(0,0,w,h);
  const unit=Math.min(72,w/9), cursor=w*.215;
  const top=h*.29, bottom=h*.71, height=Math.min(50,h*.27);
  const end=period*reps, active=position>=0 && position<end;
  const up=active && position%period<hold;
  const x=t=>cursor+(t-position)*unit;
  const y=up?top:bottom;
  function line(x1,y1,x2,y2,color,width=1){
    ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
  }
  for(let beat=Math.floor(position*2-cursor*2/unit); x(beat/2)<w;beat++){
    const px=x(beat/2);
    line(px,0,px,h,beat%4===0?'#b6caff27':'#b6caff10');
    line(px,h*.5-2,px,h*.5+2,'#d6e7fa55',2);
  }
  for(const lane of [top,bottom]) line(0,lane,w,lane,'#8ebfff27',2);
  function bar(t,duration,lane,color,label){
    const left=x(t),width=unit*duration;
    if(left>w || left+width<0) return;
    const bright=moving && t<=position && position<t+duration;
    ctx.save();
    ctx.fillStyle=color;
    ctx.shadowColor=color;ctx.shadowBlur=bright?17:6;
    ctx.beginPath();ctx.roundRect(left,lane-height/2,width,height,Math.min(12,width/3));ctx.fill();
    ctx.shadowBlur=0;
    ctx.clip();
    for(let j=1;j<duration*2;j++){
      const px=left+j*unit/2;
      line(px,lane+height/2,px,lane+height/2-(j%2?4:8),'#08233662',2);
    }
    ctx.fillStyle='#102536';ctx.textBaseline='middle';ctx.textAlign='center';
    ctx.font='bold '+Math.min(18,height*.45)+'px system-ui';
    ctx.fillText(width<72?label:label+' '+duration+'s',left+width/2,lane);
    ctx.restore();
  }
  for(let i=0;i<reps;i++){
    const t=i*period;
    line(x(t),bottom,x(t),top,'#ffcf69af',3);
    line(x(t+hold),top,x(t+hold),bottom,'#63efcfaf',3);
    bar(t,hold,top,gold,hold*unit<72?'提':'↑ 提');
    bar(t+hold,rest,bottom,mint,'松');
  }
  if(x(end)<w){
    ctx.fillStyle='#e4f1ff';ctx.font='bold 15px system-ui';
    ctx.fillText('完成',x(end)+10,bottom+5);
  }
  ctx.fillStyle='#07132591';ctx.fillRect(0,0,cursor,h);
  line(cursor,6,cursor,h-6,'white',2);
  ctx.fillStyle='white';
  ctx.beginPath();ctx.moveTo(cursor-8,0);ctx.lineTo(cursor+8,0);ctx.lineTo(cursor,10);ctx.fill();
  const pulse=moving&&!reduced.matches? Math.pow(1-(position*2-Math.floor(position*2)),3):0;
  for(const [r,c] of [[17+pulse*6,'#ffffff42'],[13,'white'],[10,'#101f35'],[6,active?(up?gold:mint):'white']]){
    ctx.beginPath();ctx.arc(cursor,y,r,0,Math.PI*2);ctx.fillStyle=c;ctx.fill();
  }
}
