"use strict";
const $ = (id) => document.getElementById(id);
const ctx = $("field").getContext("2d");
const dirs = { up: [0, -1], right: [1, 0], down: [0, 1], left: [-1, 0] };
const names = Object.keys(dirs);
const held = new Map();
let grid,
  player,
  foes,
  shots,
  sparks,
  prize,
  stage = 1,
  score = 0,
  lives = 3,
  waiting,
  spawnTimer,
  state,
  clock = 0;
let baseHP, baseShield, waveSize;
let freeze,
  fortify,
  cleanup,
  messageTime,
  checkpoint,
  unlocked = 1;
const choose = $("choose");
const storageKey = "outpost-v1";
try {
  const save = JSON.parse(localStorage.getItem(storageKey));
  if (
    Number.isInteger(save?.unlocked) &&
    save.unlocked >= 1 &&
    save.unlocked <= plans.length
  ) {
    unlocked = save.unlocked;
    const c = save.checkpoint;
    if (
      c &&
      [c.stage, c.lives, c.score, c.power].every(Number.isSafeInteger) &&
      c.stage >= 1 &&
      c.stage <= unlocked &&
      c.lives > 0 &&
      c.score >= 0 &&
      c.power >= 0 &&
      c.power <= 3
    ) {
      checkpoint = c;
    }
  }
} catch {}
function saveProgress() {
  try {
    localStorage.setItem(storageKey, JSON.stringify({ unlocked, checkpoint }));
  } catch {}
}
function menu() {
  choose.replaceChildren();
  if (checkpoint)
    choose.add(new Option("继续第 " + checkpoint.stage + " 关", "resume"));
  for (let i = 1; i <= unlocked; i++)
    choose.add(new Option("从第 " + i + " 关开始", i));
}
function notify(text, seconds = 1.4) {
  $("notice").textContent = text;
  $("notice").hidden = false;
  messageTime = seconds;
}

function hud() {
  for (const [id, v, n] of [
    ["stage", stage, 2],
    ["baseHP",baseHP,1],
    ["score", score, 5],
    ["lives", lives, 2],
    ["enemies", waiting + foes.length, 2],
  ])
    $(id).textContent = String(v).padStart(n, "0");
}
function screen(mode, title = "", hint = "", action = "") {
  state = mode;
  if (mode === "paused") feedback.stop();
  if (["lost", "won", "clear"].includes(mode)) feedback.play(mode);
  const settings = $("feedback");
  if (mode === "paused") {
    $("overlay").append(settings);
  } else {
    document.querySelector("header").append(settings);
  }
  resetControls();
  choose.hidden = !["ready", "lost", "won"].includes(mode);
  if (!choose.hidden) menu();
  $("notice").hidden = true;
  $("overlay").hidden = mode === "play";
  $("title").textContent = title;
  $("hint").textContent = hint;
  $("action").textContent = action;
  $("pause").disabled = mode !== "play";
}
function tank(x, y, enemy = false, type = 0) {
  return {
    x,
    y,
    enemy,
    type,
    heading: -Math.PI/2,
    dir: enemy ? "down" : "up",
    speed: enemy ? (type === 1 ? 51 : 31) : 59,
    hp: type === 3 ? 3 : 1,
    cool: enemy ? 0.7 : 0,
    shield: enemy ? 0.55 : 2,
    decision: 0,
    power: 0,
  };
}
function loadStage() {
  const power = player?.power || 0;
  grid = makeField(stage);
  player = tank(72, 200);
  player.power = power;
  foes = [];
  shots = [];
  sparks = [];
  prize = null;
  baseHP=3;
  baseShield=0;
  waveSize=Math.min(20,6+stage*2);
  waiting = waveSize;
  spawnTimer = 0.3;
  freeze = fortify = cleanup = messageTime = 0;
  hud();
}
function action() {
  feedback.unlock();
  if (state !== "paused") feedback.play("start");
  if (!choose.hidden) {
    const start =
      choose.value === "resume"
        ? checkpoint
        : { stage: Number(choose.value), score: 0, lives: 3, power: 0 };
    ({ stage, score, lives } = start);
    player = { power: start.power };
    loadStage();
  } else if (state === "clear") {
    stage++;
    loadStage();
  }
  if (state !== "paused") {
    checkpoint = { stage, lives, score, power: player.power };
    saveProgress();
  }
  screen("play");
}
$("action").onclick = action;
function pause() {
  if (state === "play") screen("paused", "已暂停", "战场已冻结", "继续游戏");
}
$("pause").onclick = pause;
const keys = {
  ArrowUp: "up",
  KeyW: "up",
  ArrowDown: "down",
  KeyS: "down",
  ArrowLeft: "left",
  KeyA: "left",
  ArrowRight: "right",
  KeyD: "right",
  Space: "fire",
};
window.addEventListener("keydown", (e) => {
  if (e.code === "KeyP" && !e.repeat) {
    if (state === "paused") action();
    else pause();
  }
  if (state !== "play" || !keys[e.code]) return;
  e.preventDefault();
  if (!e.repeat) held.set(e.code, keys[e.code]);
});
window.addEventListener("keyup", (e) => held.delete(e.code));
const stick = $("stick");
const fire = $("fire");
const pointers = new Map();
$("size").oninput = () =>
  document.body.style.setProperty("--size", $("size").value + "px");
const orientation = window.screen.orientation;
let landscapeLocked = false;
function immersive(enabled) {
  if (!enabled && landscapeLocked) {
    orientation.unlock();
    landscapeLocked = false;
  }
  document.body.classList.toggle("immersive", enabled);
  $("full").textContent = enabled ? "退出" : "全屏";
  resetControls();
}
$("full").onclick = async () => {
  const enabled = !document.body.classList.contains("immersive");
  immersive(enabled);
  try {
    if (enabled) await document.documentElement.requestFullscreen?.();
    else if (document.fullscreenElement) await document.exitFullscreen();
  } catch {
    // The fixed layout also works without native fullscreen.
  }
  if (enabled && orientation?.lock && matchMedia("(any-pointer: coarse)").matches) {
    try {
      await orientation.lock("landscape");
      if (document.body.classList.contains("immersive")) landscapeLocked = true;
      else orientation.unlock();
    } catch {
      // Safari may require the player to physically turn their device.
    }
  }
};
document.addEventListener("fullscreenchange", () =>
  immersive(!!document.fullscreenElement),
);
window.addEventListener("resize", resetControls);

let drive = null;
const field = $("field");
function releaseControl(control) {
  const id = pointers.get(control);
  if (id === undefined) return;
  pointers.delete(control);
  control.classList.remove("active");
  if (control === stick) {
    stick.querySelector(".stick-knob").style.transform = "";
    stick.style.transform = "";
    drive = null;
  }
  if (control.hasPointerCapture(id)) control.releasePointerCapture(id);
}
function resetControls() {
  releaseControl(stick);
  releaseControl(fire);
  held.clear();
  if (player) player.slide = 0;
}
function steer(event) {
  const control = stick;
  const box = control.getBoundingClientRect();
  const x = event.clientX - box.left - box.width/2;
  const y = event.clientY - box.top - box.height/2;
  const distance = Math.hypot(x,y);
  const knob = control.querySelector(".stick-knob");
  const travel = (control.clientWidth-knob.offsetWidth)/2;
  const scale = Math.min(1,travel/(distance || 1));
  knob.style.transform = 'translate('+x*scale+'px,'+y*scale+'px)';
  const dead = 20 - Number($("sense").value);
  drive = distance < dead ? null : {
    angle: Math.atan2(y, x), speed: Math.min(1, distance / travel)
  };
  if (drive) player.heading = drive.angle;
}
for(const control of [stick,fire]) {
  control.addEventListener("pointerdown", event => {
    if(state!=="play" || event.button!==0 || pointers.has(control)) return;
    event.preventDefault();
    control.setPointerCapture(event.pointerId);
    pointers.set(control,event.pointerId);
    control.classList.add("active");
    if(control===stick && $("floating").checked) {
      const box=stick.getBoundingClientRect();
      stick.style.transform='translate('+(event.clientX-box.left-box.width/2)+'px,'+(event.clientY-box.top-box.height/2)+'px)';
    }
    if (control === stick) steer(event);
    else shoot(player);
  });
  control.addEventListener("pointermove",event=>{
    if (control === stick && pointers.get(stick) === event.pointerId) steer(event);
  });
  for(const type of ["pointerup","pointercancel","lostpointercapture"]) {
    control.addEventListener(type,event=>{
      if(pointers.get(control)===event.pointerId) releaseControl(control);
    });
  }
}
field.addEventListener("pointerdown",event=>{
  if(state!=="play" || event.button!==0 || event.pointerType!=="mouse") return;
  field.setPointerCapture(event.pointerId);
  held.set("mouse","fire");
  shoot(player);
});
for(const type of ["pointerup","pointercancel","lostpointercapture"])
  field.addEventListener(type,()=>held.delete("mouse"));

function driveTank(dt){
  let move=drive;
  if(!move){
    let x=0,y=0;
    for(const key of new Set(held.values())){
      if(dirs[key]){x+=dirs[key][0];y+=dirs[key][1];}
    }
    if(x||y) move={angle:Math.atan2(y,x),speed:1};
  }
  const t=player;
  if(move){
    t.heading=move.angle;
    t.slide=tile(t.x,t.y)==="i" ? .14 : 0;
  } else if(t.slide>0) t.slide-=dt;
  else return;
  const distance=t.speed*dt*(move?.speed??1);
  const dx=distance*Math.cos(t.heading),dy=distance*Math.sin(t.heading);
  const oldX=t.x,oldY=t.y;
  // Resolve each axis separately so a diagonal input glides along cover.
  const canX=open(t,t.x+dx,t.y);
  if(canX) t.x+=dx;
  const canY=open(t,t.x,t.y+dy);
  if(canY) t.y+=dy;
  // At a nearly head-on corner, slide the last few pixels into a clear lane.
  if((!canX && Math.abs(dx)>Math.abs(dy)*3) || (!canY && Math.abs(dy)>Math.abs(dx)*3)){
    const across=Math.abs(dx)>Math.abs(dy)?"y":"x";
    const delta=Math.round(t[across]/8)*8-t[across];
    const nudge=Math.sign(delta)*Math.min(Math.abs(delta),distance*.75);
    const nextX=across==="x"?t.x+delta:t.x+dx*4;
    const nextY=across==="x"?t.y+dy*4:t.y+delta;
    if(open(t,nextX,nextY) && open(t,t.x+(across==="x"?nudge:0),t.y+(across==="x"?0:nudge))) t[across]+=nudge;
  }
  if(oldX!==t.x || oldY!==t.y) feedback.play("move");
}
const controls = stick.parentElement;
// Shots start on pointerdown. Cancel Safari's follow-up tap gestures only
// on the play surfaces; native controls and the help text stay accessible.
for (const surface of [controls, field]) {
  for (const type of ["touchend", "dblclick", "gesturestart", "selectstart", "contextmenu"]) {
    surface.addEventListener(type, event => {
      if (event.cancelable) event.preventDefault();
    }, { passive: false });
  }
}
window.addEventListener("blur", pause);
window.addEventListener("pagehide", pause);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) pause();
});
function tile(x, y) {
  return grid[Math.floor(y / 8)]?.[Math.floor(x / 8)] ?? "s";
}
function open(t, x, y) {
  for (const dx of [-6.7, 6.7])
    for (const dy of [-6.7, 6.7])
      if (!".fi".includes(tile(x + dx, y + dy))) return false;
  return [player, ...foes].every(
    (other) =>
      other === t ||
      Math.abs(x - other.x) >= 13.5 ||
      Math.abs(y - other.y) >= 13.5,
  );
}
function walk(t, dir, dt) {
  const [dx, dy] = dirs[dir],
    distance = t.speed * dt;
  t.dir = dir;
  let x = t.x + dx * distance,
    y = t.y + dy * distance;
  // Steer into the nearest lane when turning past the edge of a wall.
  if (dx)
    y +=
      Math.sign(Math.round(y / 8) * 8 - y) *
      Math.min(distance, Math.abs(Math.round(y / 8) * 8 - y));
  if (dy)
    x +=
      Math.sign(Math.round(x / 8) * 8 - x) *
      Math.min(distance, Math.abs(Math.round(x / 8) * 8 - x));
  if (!open(t, x, y)) {
    // Finish lining up sideways before entering a narrow opening.
    const laneX = dy ? Math.round(t.x / 8) * 8 : t.x;
    const laneY = dx ? Math.round(t.y / 8) * 8 : t.y;
    if (!open(t, laneX + dx * 4, laneY + dy * 4)) return false;
    if (dx) x = t.x;
    else y = t.y;
    if (!open(t, x, y) || (x === t.x && y === t.y)) return false;
  }
  t.x = x;
  t.y = y;
  return true;
}
function shoot(t) {
  if (
    t.cool > 0 ||
    shots.filter((b) => b.owner === t).length >= (t.enemy ? 1 : 3 + t.power)
  )
    return;
  const [dx, dy] = t.enemy ? dirs[t.dir] : [Math.cos(t.heading),Math.sin(t.heading)];
  shots.push({
    x: t.x + dx * 6,
    y: t.y + dy * 6,
    dx,
    dy,
    owner: t,
    speed: t.enemy ? (t.type === 2 ? 161 : 125) : 178+12*t.power,
  });
  t.cool = t.enemy ? 0.7 + Math.random() * 0.55 : 0.21 - t.power*.022;
  if (!t.enemy) feedback.play("fire");
}
function burst(x, y) {
  sparks.push({ x, y, age: 0 });
  feedback.play("explosion");
}
// Search full-width lanes. A brick can be cleared, water and steel require a detour.
function route(t, target) {
  const startX = Math.round((t.x - 8) / 16),
    startY = Math.round((t.y - 8) / 16);
  const queue = [{ x: startX, y: startY }],
    seen = new Set([startY * 13 + startX]);
  let best = Infinity,
    turn;
  for (const node of queue) {
    const distance =
      Math.abs(node.x * 16 + 8 - target.x) +
      Math.abs(node.y * 16 + 8 - target.y);
    if (distance < best) {
      best = distance;
      turn = node.first;
    }
    if (distance < 8) break;
    for (const dir of names) {
      const [dx, dy] = dirs[dir],
        x = node.x + dx,
        y = node.y + dy;
      const id = y * 13 + x;
      if (x < 0 || x >= 13 || y < 0 || y >= 13 || seen.has(id)) continue;
      seen.add(id);
      if (
        [
          grid[y * 2][x * 2],
          grid[y * 2][x * 2 + 1],
          grid[y * 2 + 1][x * 2],
          grid[y * 2 + 1][x * 2 + 1],
        ].some((c) => "ws".includes(c))
      )
        continue;
      queue.push({ x, y, first: node.first || dir });
    }
  }
  return turn;
}
function enemyMove(t, dt) {
  const target =
    t.type === 1 || (t.type === 2 && stage > 5) ? player : { x: 104, y: 200 };
  const x = target.x - t.x,
    y = target.y - t.y;
  const aligned = Math.abs(x) < 5 || Math.abs(y) < 5;
  t.decision -= dt;
  if (t.decision <= 0) {
    const preferred = route(t, target);
    const free = names.filter((d) => {
      const [dx, dy] = dirs[d];
      return open(t, t.x + dx * 2, t.y + dy * 2);
    });
    if (aligned && Math.random() < 0.8) {
      t.dir =
        Math.abs(x) > Math.abs(y)
          ? x > 0
            ? "right"
            : "left"
          : y > 0
            ? "down"
            : "up";
      shoot(t);
    } else if (preferred && Math.random() < 0.45 + stage * 0.012) {
      t.dir = preferred;
    } else if (free.length)
      t.dir = free[Math.floor(Math.random() * free.length)];
    t.decision = 0.35 + Math.random() * 0.3;
  }
  if (!walk(t, t.dir, dt)) {
    shoot(t);
    t.decision = Math.min(t.decision, 0.18);
  } else if (Math.random() < dt * 1.2) shoot(t);
}
const bonuses = ["★", "+", "S", "T", "B", "W"];
function walls(reinforced) {
  for (let y = 23; y < 26; y++)
    for (let x = 11; x <= 14; x++) {
      if (grid[y][x] === "E") continue;
      const occupied = [player, ...foes].some(
        (t) =>
          Math.abs(t.x - x * 8 - 4) < 10.7 && Math.abs(t.y - y * 8 - 4) < 10.7,
      );
      if (!occupied && (reinforced || grid[y][x] === "s"))
        grid[y][x] = reinforced ? "s" : "b";
    }
}
function collect() {
  let label;
  switch (prize.kind) {
    case "★":
      player.power = Math.min(3, player.power + 1);
      label = "火力 " + player.power + " 级";
      break;
    case "+":
      lives++;
      label = "生命 +1";
      break;
    case "S":
      player.shield = 10;
      label = "护盾 10 秒";
      break;
    case "T":
      freeze = 7;
      label = "敌军冻结 7 秒";
      break;
    case "W":
      fortify = 15;
      walls(true);
      label = "基地加固 15 秒";
      break;
    case "B":
      for (const t of foes) {
        burst(t.x, t.y);
        score += (t.type + 1) * 100;
      }
      foes = [];
      shots = shots.filter((b) => !b.owner.enemy);
      label = "清除场上敌军";
      break;
  }
  prize = null;
  score += 500;
  feedback.play("pickup");
  hud();
  notify(label);
}
function finishStage() {
  if (stage === plans.length) {
    checkpoint = null;
    screen("won", "作战胜利", "全部完成 · 得分 " + score, "重新挑战");
  } else {
    unlocked = Math.max(unlocked, stage + 1);
    checkpoint = { stage: stage + 1, lives, score, power: player.power };
    screen(
      "clear",
      "战区肃清",
      "第 " + stage + " 关完成 · 得分 " + score,
      "进入下一关",
    );
  }
  saveProgress();
}
function hit(b) {
  const cell = tile(b.x, b.y);
  if (cell === "E") {
    if(!b.owner.enemy || baseShield>0) return true;
    baseHP--;
    baseShield=2.5;
    hud();
    burst(104, 200);
    if(baseHP>0){
      notify("基地受击 · 剩余 "+baseHP+" 点耐久");
      return true;
    }
    screen("lost", "基地失守", "本次得分 " + score, "再来一局");
    return true;
  }
  if (cell === "s" || cell === "b") {
    if (
      cell === "b" ||
      (!b.owner.enemy &&
        b.owner.power >= 3 &&
        b.x >= 0 &&
        b.x < 208 &&
        b.y >= 0 &&
        b.y < 208)
    ) {
      // Clear the width of a lane when a shot strikes a brick seam.
      for (const offset of [-3, 0, 3]) {
        const row = Math.floor((b.y + b.dx * offset) / 8);
        const col = Math.floor((b.x + -b.dy * offset) / 8);
        if (grid[row]?.[col] === cell) grid[row][col] = ".";
      }
    }
    if (!b.owner.enemy && b.x >= 0 && b.y >= 0 && b.x < 208 && b.y < 208)
      feedback.play(cell === "b" ? "brick" : "metal");
    sparks.push({ x: b.x, y: b.y, age: 0.13 });
    return true;
  }
  const t = (b.owner.enemy ? [player] : foes).find(
    (t) => Math.abs(t.x - b.x) < 7 && Math.abs(t.y - b.y) < 7,
  );
  if (!t) return false;
  if (t.shield > 0) return true;
  if (--t.hp > 0) {
    t.flash = 0.12;
    feedback.play("metal");
    return true;
  }
  if (!t.enemy) feedback.play("damage");
  burst(t.x, t.y);
  if (t.enemy) {
    sparks[sparks.length-1].points=(t.type+1)*100;
    foes.splice(foes.indexOf(t), 1);
    score += (t.type + 1) * 100;
    const remaining = waiting + foes.length;
    if (remaining===waveSize-1 || remaining % 4 === 0) {
      const choices = remaining ? bonuses : ["★", "+"];
      prize = {
        x: t.x,
        y: t.y,
        kind: remaining===waveSize-1 ? "★" : choices[Math.floor(Math.random() * choices.length)],
      };
    }
  } else if (--lives === 0)
    screen("lost", "全军覆没", "本次得分 " + score, "再来一局");
  else {
    const power=player.power;
    player = tank(72, 200);
    player.power=Math.max(0,power-1);
    for (const foe of foes)
      if (Math.abs(foe.x - 72) < 15 && Math.abs(foe.y - 200) < 15) {
        foes.splice(foes.indexOf(foe), 1);
        waiting++;
        break;
      }
  }
  hud();
  return true;
}
function update(dt) {
  clock += dt;
  baseShield=Math.max(0,baseShield-dt);
  sparks = sparks.filter((p) => (p.age += dt) < 0.24);
  if (messageTime > 0 && (messageTime -= dt) <= 0) $("notice").hidden = true;
  if (fortify > 0 && (fortify -= dt) <= 0) walls(false);
  freeze = Math.max(0, freeze - dt);
  if (!freeze) spawnTimer -= dt;
  if (!freeze && waiting && spawnTimer <= 0 && foes.length < (stage===1 ? 2 : stage<=3 ? 3 : 4)) {
    const lanes = [8, 104, 200],
      first = (waveSize - waiting) % 3;
    const x = lanes
      .map((_, i) => lanes[(first + i) % 3])
      .find((x) => open(null, x, 8));
    if (x !== undefined) {
      foes.push(tank(x, 8, true, (waveSize - waiting + stage - 1) % 4));
      waiting--;
      spawnTimer = stage<=3 ? 2.8 : 2 - stage * 0.032;
    }
  }
  for (const t of [player, ...foes]) {
    t.cool -= dt;
    t.shield -= dt;
    t.flash = Math.max(0, (t.flash || 0) - dt);
  }
  driveTank(dt);
  if (pointers.has(fire) || [...held.values()].includes("fire")) shoot(player);
  if (!freeze) for (const t of foes) enemyMove(t, dt);
  for (const b of shots) {
    if (b.dead) continue;
    b.x += b.dx * b.speed * dt;
    b.y += b.dy * b.speed * dt;
    const clash = shots.find(
      (c) =>
        !c.dead &&
        c.owner.enemy !== b.owner.enemy &&
        Math.abs(c.x - b.x) < 3 &&
        Math.abs(c.y - b.y) < 3,
    );
    if (clash) {
      clash.dead = true;
      b.dead = true;
    } else b.dead = hit(b);
    if (state !== "play") break;
  }
  shots = shots.filter((b) => !b.dead);
  if (state !== "play") return;
  if (
    prize &&
    Math.abs(player.x - prize.x) < 12 &&
    Math.abs(player.y - prize.y) < 12
  ) {
    collect();
  }
  if (!waiting && !foes.length) {
    shots = [];
    if (!prize) return finishStage();
    if (!cleanup) cleanup = 6;
    cleanup -= dt;
    if (cleanup <= 0) return finishStage();
    notify("拾取奖励 · " + Math.ceil(cleanup) + " 秒");
  }
}
function rect(x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}
function terrain(foliage) {
  grid.forEach((row, iy) =>
    row.forEach((c, ix) => {
      const x = ix * 8,
        y = iy * 8;
      if ((c === "f") !== foliage) return;
      if (c === "b") {
        rect(x, y, 8, 8, "#6e3528");
        for (let i = 0; i < 2; i++) {
          rect(x, y + i * 4, 8, 1, "#dd9965");
          rect(x, y + i * 4 + 1, 8, 2, "#af5840");
          rect(x + (i ? 6 : 2), y + i * 4, 1, 3, "#61382d");
        }
      } else if (c === "s") {
        rect(x, y, 8, 8, "#797f78");
        rect(x, y, 7, 7, "#d4d8c9");
        rect(x + 2, y + 2, 5, 5, "#a1a8a1");
      } else if (c === "i") {
        rect(x, y, 8, 8, "#87bfc9");
        rect(x + 2, y + 2, 4, 1, "#d1ffff");
      } else if (c === "w") {
        rect(x, y, 8, 8, "#244a86");
        rect(x + ((ix + Math.floor(clock * 2)) % 4), y + 3, 4, 1, "#7cbbdb");
      } else if (c === "f") {
        rect(x, y, 8, 8, "#285532");
        rect(x + 2, y + 1, 3, 3, "#628741");
        rect(x + 4, y + 4, 3, 2, "#3e7438");
      }
    }),
  );
}
const eagle = [
  "110000000011",
  "111001100111",
  "011111111110",
  "001111111100",
  "000011110000",
  "000111111000",
  "001100001100",
];
function drawTank(t) {
  ctx.save();
  ctx.translate(t.x, t.y);
  ctx.rotate(t.enemy ? names.indexOf(t.dir)*Math.PI/2 : t.heading+Math.PI/2);
  const color = t.flash
    ? "#fff"
    : t.enemy && freeze
      ? "#82e3ff"
      : t.enemy
        ? ["#c6c8b8", "#e79776", "#a9c5d9", "#b5b19e"][t.type]
        : "#ffd060";
  // One local coordinate system for tracks, hull and fixed barrel.
  rect(-6.8,-6.8,13.6,13.6,"#101611");
  for (const x of [-6.5, 4]) {
    rect(x,-6.4,2.5,12.8,"#323932");
    for (let i=0;i<6;i++) {
      rect(x,-6+i*2.1,2.5,1.45,color);
      rect(x,-6+i*2.1,.5,1.45,"#ffffff70");
    }
  }
  rect(-4,-5.8,8,11.9,color);
  rect(-4,4,8,2,"#0004");
  for (const x of [-3, -1, 1]) rect(x,4,1,.8,"#30362f");
  rect(-3.4,-3.8,6.8,7.1,"#36372a");
  rect(-2.8,-3.3,5.6,5.6,color);
  rect(-2.8,-3.3,5.6,.65,"#ffffff8c");
  rect(-1.4,-1.5,2.8,2.6,"#0006");
  rect(-1.3,-9,2.6,6.8,"#282c25");
  rect(-.85,-9,1.7,6.6,color);
  rect(-1.35,-10,2.7,2,t.enemy?color:"#fff4af");
  if(!t.enemy && t.cool>.15) rect(-1.8,-13,3.6,3,"#fff1b2");
  ctx.restore();
  if (t.shield > 0 && Math.floor(t.shield * 8) % 2) {
    ctx.strokeStyle = "#d9f6ed";
    ctx.strokeRect(Math.round(t.x) - 8.5, Math.round(t.y) - 8.5, 17, 17);
  }
}
// Keep the map and collision grid at 208 units. Render at display density
// so diagonal edges are rasterized after rotation, not enlarged from 14px.
function resizeField() {
  const side = Math.max(208, Math.min(1664, Math.round(field.clientWidth * devicePixelRatio)));
  if (field.width === side && field.height === side) return;
  field.width = field.height = side;
  ctx.setTransform(side / 208, 0, 0, side / 208, 0, 0);
}
resizeField();
if (window.ResizeObserver) new ResizeObserver(resizeField).observe(field);
window.addEventListener("resize", resizeField);
function render() {
  rect(0, 0, 208, 208, "#171e1b");
  // Subtle road markings distinguish the perimeter loop from the crossings.
  if(outposts[stage-1]){
    for(const v of [0,192]){
      rect(v,0,16,208,"#262d28");
      rect(0,v,208,16,"#262d28");
      for(let i=20;i<192;i+=12){
        rect(v+8,i,1,5,"#434940");
        rect(i,v+8,5,1,"#434940");
      }
    }
    for(let i=16;i<192;i+=16){
      rect(i,16,1,176,"#202723");
      rect(16,i,176,1,"#202723");
    }
  }
  terrain(false);
  eagle.forEach((row, y) =>
    [...row].forEach((c, x) => {
      if (c === "1") rect(98 + x, 194 + y, 1, 2, "#d7b673");
    }),
  );
  if(baseShield>0){
    ctx.strokeStyle="#84f2de";
    ctx.strokeRect(94,190,20,17);
  }
  if(state==="play"){
    const dx=Math.cos(player.heading),dy=Math.sin(player.heading);
    for(let d=12;d<76;d+=2){
      const x=player.x+dx*d,y=player.y+dy*d;
      if("sbE".includes(tile(x,y))) break;
      if(d%6===0) rect(x-1,y-1,1.5,1.5,"#ffdc79b3");
    }
  }
  [player, ...foes].forEach(drawTank);
  for (const b of shots)
    rect(Math.round(b.x) - 1, Math.round(b.y) - 1, 3, 3, b.owner.enemy ? "#ff8064" : "#fff3ca");
  ctx.globalAlpha=.6;
  terrain(true);
  ctx.globalAlpha=1;
  if (prize) {
    rect(prize.x - 6, prize.y - 6, 12, 12, "#e8c05b");
    ctx.font = "bold 10px monospace";
    ctx.fillStyle = "#29291f";
    ctx.fillText(prize.kind, prize.x - 4, prize.y + 4);
  }
  for (const p of sparks) {
    const r = 2 + Math.floor(p.age * 27);
    rect(p.x - r, p.y - 2, r * 2, 4, "#e16837");
    rect(p.x - 2, p.y - r, 4, r * 2, "#ffcf6a");
    if(p.points){
      ctx.font="bold 8px monospace";
      ctx.fillStyle="#ffe397";
      ctx.fillText("+"+p.points,Math.min(186,Math.max(1,p.x-9)),Math.max(9,p.y-r-3));
    }
  }
}
loadStage();
screen("ready", "保卫前哨", matchMedia("(any-pointer:coarse)").matches
  ? "左手转向移动 · 右手按住向前开火"
  : "WASD 转向移动 · 按住空格向前开火", "开始游戏");
let last = 0,
  carry = 0;
function frame(now) {
  carry += Math.min((now - last) / 1000, 0.08);
  last = now;
  while (carry >= 1 / 120) {
    if (state === "play") update(1 / 120);
    carry -= 1 / 120;
  }
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
