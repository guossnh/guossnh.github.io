const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const gold='#ffcf69', mint='#63efcf';
const ease = t => (1-Math.cos(Math.PI*Math.min(1,Math.max(0,t))))/2;

// The ramps are part of the selected durations. Their velocity reaches
// zero at both ends, including the seam between two repetitions.
function motion(t){
  if(t<0 || t>=reps*period) return {level:0,mode:'rest'};
  const phase=t%period;
  const rise=Math.min(1.5,hold*.75), fall=Math.min(2,rest*.6);
  if(phase<rise) return {level:ease(phase/rise),mode:'lift'};
  if(phase<hold) return {level:1,mode:'hold'};
  if(phase<hold+fall) return {level:1-ease((phase-hold)/fall),mode:'release'};
  return {level:0,mode:'rest'};
}
function tint(level){
  return 'rgb('+Math.round(99+156*level)+','+Math.round(239-32*level)+','+Math.round(207-102*level)+')';
}
function line(x,y,u,v,color,size=1){
  ctx.strokeStyle=color;
  ctx.lineWidth=size;
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke();
}
function ellipse(x,y,a,b,color){
  ctx.fillStyle=color;
  ctx.beginPath();ctx.ellipse(x,y,a,b,0,0,Math.PI*2);ctx.fill();
}
function paint(pos,moving){
  const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(2,devicePixelRatio);
  if(!w || !h) return;
  if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
  }
  // Canvas translations use backing pixels, even when the drawing units are CSS pixels.
  ctx.setTransform(canvas.width/w,0,0,canvas.height/h,canvas.width/2,0);
  const horizon=h*.09, depth=h*.76, half=Math.min(w*.41,h*.84);
  const end=reps*period;
  const level=pos<base?0:motion(pos).level, color=tint(level);
  const travel=reduced.matches?0:pos;
  const scale=d=>3.3/(3.3+d);
  const floor=s=>horizon+depth*s;
  const amplitude=h*.265;
  const sky=ctx.createRadialGradient(0,horizon,0,0,horizon,w*.62);
  sky.addColorStop(0,'#285172'); sky.addColorStop(.53,'#132a46');sky.addColorStop(1,'#0a172c');
  ctx.fillStyle=sky;ctx.fillRect(-w/2,0,w,h);
  // Illuminate the edges of the receding floor and scroll the beat markers.
  ctx.beginPath();ctx.moveTo(0,horizon);
  ctx.lineTo(-half*1.25,floor(1.25));ctx.lineTo(half*1.25,floor(1.25));
  ctx.fillStyle='#0a1b31';ctx.fill();
  for(let i=-4;i<=4;i++){
    line(0,horizon,half*i*.625,floor(1.25),Math.abs(i)===2?'#65bbdcaa':'#4480a73d',Math.abs(i)===2?2:1);
  }
  for(let n=Math.floor((travel+19)*2);n>=Math.ceil((travel-.6)*2);n--){
    const t=n/2,s=scale(t-travel),y=floor(s);
    const bright=n%2===0;
    line(-w/2,y,w/2,y,bright?'#86c8ee38':'#86c8ee17');
    for(const side of [-1,1]){
      const x=side*half*s;
      line(x*.96,y,x*1.04,y,bright?'#abe5ff':'#589cc3',3*s);
      if(bright){
        const height=s*h*(.08+.085*Math.cos(n*2.3)**2);
        line(1.12*x,y,1.12*x,y-height,'#59a7cc99',3*s);
        ellipse(1.12*x,y-height,s*2,s*2,'#abe5ff');
      }
    }
  }
  // The approaching lane shows the upcoming action. Two side traces
  // show its height while keeping the middle of the lane unobstructed.
  const far=Math.min(pos+14,end);
  const near=Math.max(pos-.54,base-3);
  for(let i=Math.min(reps-1,Math.floor(far/period));i>=Math.max(0,Math.floor(near/period));i--){
    const begin=i*period;
    for(const [a,b,ink] of [[begin+hold,begin+period,mint],[begin,begin+hold,gold]]){
      const first=Math.max(a,near,base),last=Math.min(b,far);
      if(first>=last || a<base) continue;
      const front=scale(first-pos),back=scale(last-pos);
      const x=half*.48;
      ctx.fillStyle=ink+'36';
      ctx.beginPath();
      ctx.moveTo(-x*front,floor(front));ctx.lineTo(x*front,floor(front));
      ctx.lineTo(x*back,floor(back));ctx.lineTo(-x*back,floor(back));ctx.fill();
      line(-x*front,floor(front),x*front,floor(front),ink,3*front);
      for(const side of [-1,1]) line(side*x*front,floor(front),side*x*back,floor(back),ink,2*front);
      const mid=scale((a+b)/2-pos);
      if((a+b)/2>pos+.25 && mid>.33){
        ctx.fillStyle=ink;ctx.textAlign='center';ctx.textBaseline='middle';
        ctx.font='bold '+Math.round(24*mid)+'px system-ui';
        ctx.fillText(ink===gold?'提':'松',0,floor(mid));
      }
    }
  }
  let last;
  for(let i=180;i>=-10;i--){
    const d=i*.06, s=scale(d),t=pos+d;
    const value=t<base?0:motion(t).level;
    const y=floor(s)-amplitude*value*s;
    const x=half*.73*s,ink=tint(value);
    if(last){
      for(const side of [-1,1]){
        line(side*x,y,side*x,floor(s),ink+'30',2*s);
        line(side*x,y,side*last.x,last.y,ink,Math.max(1,3*s));
      }
    }
    last={x,y};
  }
  const mist=ctx.createLinearGradient(0,0,0,h*.32);
  mist.addColorStop(0,'#132b45');mist.addColorStop(.35,'#224466');mist.addColorStop(1,'#22446600');
  ctx.fillStyle=mist;ctx.fillRect(-w/2,0,w,h*.32);
  const z=floor(1),r=Math.min(16,h*.065),y=z-amplitude*level-r;
  line(-half,z,half,z,'#d7ffff99',1.5);
  ellipse(0,z,r*1.65,r*.34,'#071623aa');
  ctx.shadowColor=color;ctx.shadowBlur=14;
  line(-half*.73,y+r,half*.73,y+r,color,2.5);
  const glass=ctx.createRadialGradient(-r*.32,y-r*.5,0,0,y,r);
  glass.addColorStop(0,'white');glass.addColorStop(.6,color);glass.addColorStop(1,'#376980');
  ellipse(0,y,r,r,glass);
  ctx.shadowBlur=0;
}
