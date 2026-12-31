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
  scars = [],
  prize,
  stage = 1,
  score = 0,
  lives = 3,
  waiting,
  spawnTimer,
  state,
  clock = 0;
let baseHP, baseShield, baseFlash = 0, waveSize;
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
    ["baseHP", baseHP, 1],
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
  $("loot").hidden = true;
  $("buffs").hidden = mode !== "play";
  if (["won", "lost", "clear"].includes(mode)) {
    saveBest();
    missionReport();
  }
  showMode();
}
function tank(x, y, enemy = false, type = 0) {
  return {
    x,
    y,
    enemy,
    type,
    heading: -Math.PI / 2,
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

  player = tank(72, 200);
  player.power = power;
  foes = [];
  shots = [];
  sparks = [];
  scars = [];
  prize = null;
  prepareWave();
  baseShield = 0;
  baseFlash = 0;
  waveSize = mode === "daily" ? 14 : Math.min(20, 6 + stage * 2);
  waiting = waveSize;
  spawnTimer = 0.3;
  freeze = fortify = cleanup = messageTime = 0;
  hud();
}
function action() {
  feedback.unlock();
  if (state === "paused") return screen("play");
  if (!["ready", "won", "lost"].includes(state)) return;
  feedback.play("start");
  day = dateNumber();
  const resume = mode === "campaign" && choose.value === "resume" && checkpoint;
  const start = resume || {
    stage: mode === "campaign" ? Number(choose.value) : 1,
    lives: 3,
    score: 0,
    power: 0,
  };
  ({ stage, score, lives } = start);
  player = { power: start.power };
  baseHP = start.baseHP || 3;
  perks = { ...start.perks };
  if (mode === "daily") {
    const r = dailyConfig(day).rule;
    if (r === 1) perks.blast = 1;
    if (r === 2) {
      perks.twin = perks.rapid = 1;
      baseHP = 1;
    }
  }
  if (
    resume &&
    start.offer?.length === 3 &&
    start.offer.every((id) => Object.hasOwn(upgrades, id))
  ) {
    loadStage();
    stats = start.stats;
    offer = [...start.offer];
    showChoices();
    return;
  }
  startWave();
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
  if (state === "clear" && !e.repeat && ["Digit1", "Digit2", "Digit3"].includes(e.code)) {
    const idx = Number(e.code.slice(-1)) - 1;
    $("cards").children[idx]?.click();
    return;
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
  if (
    enabled &&
    orientation?.lock &&
    matchMedia("(any-pointer: coarse)").matches
  ) {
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
  const x = event.clientX - box.left - box.width / 2;
  const y = event.clientY - box.top - box.height / 2;
  const distance = Math.hypot(x, y);
  const knob = control.querySelector(".stick-knob");
  const travel = (control.clientWidth - knob.offsetWidth) / 2;
  const scale = Math.min(1, travel / (distance || 1));
  knob.style.transform = "translate(" + x * scale + "px," + y * scale + "px)";
  const dead = 20 - Number($("sense").value);
  drive =
    distance < dead
      ? null
      : {
          angle: Math.atan2(y, x),
          speed: Math.min(1, distance / travel),
        };
  if (drive) player.heading = drive.angle;
}
for (const control of [stick, fire]) {
  control.addEventListener("pointerdown", (event) => {
    if (state !== "play" || event.button !== 0 || pointers.has(control)) return;
    event.preventDefault();
    control.setPointerCapture(event.pointerId);
    pointers.set(control, event.pointerId);
    control.classList.add("active");
    if (control === stick && $("floating").checked) {
      const box = stick.getBoundingClientRect();
      stick.style.transform =
        "translate(" +
        (event.clientX - box.left - box.width / 2) +
        "px," +
        (event.clientY - box.top - box.height / 2) +
        "px)";
    }
    if (control === stick) steer(event);
    else shoot(player);
  });
  control.addEventListener("pointermove", (event) => {
    if (control === stick && pointers.get(stick) === event.pointerId)
      steer(event);
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
    control.addEventListener(type, (event) => {
      if (pointers.get(control) === event.pointerId) releaseControl(control);
    });
  }
}
let mouseAim = null;
function updateMouseAim(event) {
  if (event.pointerType !== "mouse") return;
  const rect = field.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  mouseAim = {
    x: ((event.clientX - rect.left) / rect.width) * 208,
    y: ((event.clientY - rect.top) / rect.height) * 208,
  };
}
field.addEventListener("pointermove", (event) => {
  if (state !== "play" || event.pointerType !== "mouse") return;
  updateMouseAim(event);
});
field.addEventListener("pointerleave", (event) => {
  if (event.pointerType === "mouse") mouseAim = null;
});
field.addEventListener("pointerdown", (event) => {
  if (state !== "play" || event.button !== 0 || event.pointerType !== "mouse")
    return;
  updateMouseAim(event);
  if (mouseAim && player) {
    player.heading = Math.atan2(mouseAim.y - player.y, mouseAim.x - player.x);
  }
  field.setPointerCapture(event.pointerId);
  held.set("mouse", "fire");
  shoot(player);
});
for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
  field.addEventListener(type, () => held.delete("mouse"));

function driveTank(dt) {
  let move = drive;
  if (!move) {
    let x = 0,
      y = 0;
    for (const key of new Set(held.values())) {
      if (dirs[key]) {
        x += dirs[key][0];
        y += dirs[key][1];
      }
    }
    if (x || y) move = { angle: Math.atan2(y, x), speed: 1 };
  }
  const t = player;
  if (mouseAim && !drive) {
    t.heading = Math.atan2(mouseAim.y - t.y, mouseAim.x - t.x);
  }
  const moveAngle = move ? move.angle : t.heading;
  if (move) {
    if (!mouseAim || drive) t.heading = move.angle;
    t.slide = tile(t.x, t.y) === "i" ? 0.14 : 0;
  } else if (t.slide > 0) t.slide -= dt;
  else return;
  const distance =
    t.speed * dt * (move?.speed ?? 1) * groundSpeed() * (rule === 0 ? 1.25 : 1);
  const dx = distance * Math.cos(moveAngle),
    dy = distance * Math.sin(moveAngle);
  const oldX = t.x,
    oldY = t.y;
  // Resolve each axis separately so a diagonal input glides along cover.
  const canX = open(t, t.x + dx, t.y);
  if (canX) t.x += dx;
  const canY = open(t, t.x, t.y + dy);
  if (canY) t.y += dy;
  // At a nearly head-on corner, slide the last few pixels into a clear lane.
  if (
    (!canX && Math.abs(dx) > Math.abs(dy) * 3) ||
    (!canY && Math.abs(dy) > Math.abs(dx) * 3)
  ) {
    const across = Math.abs(dx) > Math.abs(dy) ? "y" : "x";
    const delta = Math.round(t[across] / 8) * 8 - t[across];
    const nudge = Math.sign(delta) * Math.min(Math.abs(delta), distance * 0.75);
    const nextX = across === "x" ? t.x + delta : t.x + dx * 4;
    const nextY = across === "x" ? t.y + dy * 4 : t.y + delta;
    if (
      open(t, nextX, nextY) &&
      open(
        t,
        t.x + (across === "x" ? nudge : 0),
        t.y + (across === "x" ? 0 : nudge),
      )
    )
      t[across] += nudge;
  }
  if (oldX !== t.x || oldY !== t.y) {
    t.tread = ((t.tread || 0) + Math.hypot(t.x - oldX, t.y - oldY) * 0.9) % 2.1;
    feedback.play("move");
  }
}
const controls = stick.parentElement;
// Shots start on pointerdown. Cancel Safari's follow-up tap gestures only
// on the play surfaces; native controls and the help text stay accessible.
for (const surface of [controls, field]) {
  for (const type of [
    "touchend",
    "dblclick",
    "gesturestart",
    "selectstart",
    "contextmenu",
  ]) {
    surface.addEventListener(
      type,
      (event) => {
        if (event.cancelable) event.preventDefault();
      },
      { passive: false },
    );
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
  t.tread = ((t.tread || 0) + Math.hypot(x - t.x, y - t.y) * 0.9) % 2.1;
  t.x = x;
  t.y = y;
  return true;
}
function shoot(t) {
  if (t.cool > 0) return;
  if (!t.enemy) return volley(t);
  if (shots.some((b) => b.owner === t)) return;
  const [dx, dy] = dirs[t.dir];
  shots.push({
    x: t.x + dx * 6,
    y: t.y + dy * 6,
    dx,
    dy,
    owner: t,
    speed: t.type === 2 ? 161 : 125,
  });
  t.cool = 0.7 + roll() * 0.55;
  t.recoil = 0.09;
}
function burst(x, y) {
  sparks.push({ x, y, age: 0 });
  if (effects) {
    scars.push({ x, y, r: 4.5 + (scars.length % 3) * 1.2, age: 0, life: 9 });
    if (scars.length > 28) scars.shift();
  }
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
  if (t.boss) return bossMove(t, dt);
  const target =
    (t.type === 1 || (t.type === 2 && stage > 5)) &&
    tile(player.x, player.y) !== "f"
      ? player
      : { x: 104, y: 200 };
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
    if (aligned && roll() < 0.8) {
      t.dir =
        Math.abs(x) > Math.abs(y)
          ? x > 0
            ? "right"
            : "left"
          : y > 0
            ? "down"
            : "up";
      shoot(t);
    } else if (preferred && roll() < 0.45 + stage * 0.012) {
      t.dir = preferred;
    } else if (free.length) t.dir = free[Math.floor(roll() * free.length)];
    t.decision = 0.35 + roll() * 0.3;
  }
  if (!walk(t, t.dir, dt)) {
    shoot(t);
    t.decision = Math.min(t.decision, 0.18);
  } else if (roll() < dt * 1.2) shoot(t);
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
  const kind = prize.kind;
  prize = null;
  let value = "";
  switch (kind) {
    case "★":
      player.power = Math.min(3, player.power + 1);
      value = player.power;
      break;
    case "+":
      lives++;
      value = "+1";
      break;
    case "S":
      player.shield = Math.max(10, player.shield);
      value = Math.ceil(player.shield) + "s";
      break;
    case "T":
      freeze = 7;
      value = "7s";
      break;
    case "W":
      fortify = 15;
      walls(true);
      value = "15s";
      break;
    case "B":
      value = foes.length;
      for (const t of [...foes])
        if (t.boss) damage(t, 5);
        else kill(t);
      shots = shots.filter((b) => !b.owner.enemy);
      break;
  }
  score += 500;
  feedback.play("pickup");
  hud();
  flashIcon(kind, value);
}
function finishStage() {
  if (mode === "daily" || (mode === "campaign" && stage === plans.length)) {
    if (mode === "campaign") {
      checkpoint = null;
      saveProgress();
    }
    screen(
      "won",
      mode === "daily" ? "今日挑战完成" : "作战胜利",
      "得分 " + score,
      "重新挑战",
    );
    return;
  }
  offer = drawChoices();
  if (mode === "campaign") {
    unlocked = Math.max(unlocked, stage + 1);
    checkpointNow(true);
  }
  showChoices();
}
function hit(b) {
  if (siteImpact(b)) return true;
  const cell = tile(b.x, b.y);
  if (cell === "E") {
    if (!b.owner.enemy || baseShield > 0) return true;
    baseHP--;
    baseShield = 2.5;
    baseFlash = 0.7;
    hud();
    burst(104, 200);
    if (baseHP > 0) {
      notify("基地受击 · 剩余 " + baseHP + " 点耐久");
      return true;
    }
    screen("lost", "基地失守", "本次得分 " + score, "再来一局");
    return true;
  }
  if (cell === "s" || cell === "b") {
    const outOfBounds = b.x < 0 || b.x >= 208 || b.y < 0 || b.y >= 208;
    if (cell === "s" && b.bounce && (outOfBounds || b.owner.power < 3)) {
      const crossX = tile(b.x, b.prevY) === "s";
      const crossY = tile(b.prevX, b.y) === "s";
      if (crossX || !crossY) b.dx *= -1;
      if (crossY || !crossX) b.dy *= -1;
      b.x = b.prevX;
      b.y = b.prevY;
      b.bounce--;
      feedback.play("metal");
      return false;
    }
    if (
      cell === "b" ||
      b.smash ||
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
  const t = (b.owner.enemy ? [player] : foes).find((t) => {
    const r = t.boss ? 10 : 7;
    return Math.abs(t.x - b.x) < r && Math.abs(t.y - b.y) < r;
  });
  if (!t) return false;
  if (t.shield > 0) return true;
  if (t.enemy) {
    stats.hits++;
    const area = perks.blast || b.missile;
    damage(t, perks.pierce || b.missile ? 2 : 1);
    if (area) {
      for (const other of [...foes])
        if (other !== t && near(other, b, 22)) damage(other, 1);
      sparks.push({ x: b.x, y: b.y, age: 0, blast: 22 });
      for (const s of sites)
        if (s.kind === "oil" && near(s, b, 22)) detonate(s);
    }
  } else hurtPlayer();
  return true;
}
function hurtPlayer() {
  if (player.shield > 0 || state !== "play") return;
  if (plates || (perks.armor && !armorTime)) {
    if (plates) plates--;
    else armorTime = 12;
    player.shield = 1;
    feedback.play("metal");
    flashIcon("S", "−1");
    return;
  }
  feedback.play("damage");
  burst(player.x, player.y);
  if (--lives === 0)
    screen("lost", "全军覆没", "本次得分 " + score, "再来一局");
  else {
    const power = player.power;
    // Prefer the original spawn, but never remove an enemy occupying it.
    let spawn;
    for (let y = 200; y >= 8 && !spawn; y -= 16) {
      for (const x of [
        72, 136, 56, 152, 40, 168, 24, 184, 8, 200, 88, 120, 104,
      ]) {
        if (open(player, x, y)) {
          spawn = { x, y };
          break;
        }
      }
    }
    player = tank(spawn?.x ?? player.x, spawn?.y ?? player.y);
    player.power = Math.max(0, power - 1);
  }
  hud();
  return true;
}
function update(dt) {
  clock += dt;
  tickOperations(dt);
  baseShield = Math.max(0, baseShield - dt);
  baseFlash = Math.max(0, baseFlash - dt);
  sparks = sparks.filter((p) => (p.age += dt) < 0.24);
  scars = scars.filter((s) => (s.age += dt) < s.life);
  if (messageTime > 0 && (messageTime -= dt) <= 0) $("notice").hidden = true;
  if (fortify > 0 && (fortify -= dt) <= 0) walls(false);
  freeze = Math.max(0, freeze - dt);
  if (!freeze) spawnTimer -= dt;
  if (
    !freeze &&
    waiting &&
    spawnTimer <= 0 &&
    foes.length < (stage === 1 ? 2 : stage <= 3 ? 3 : 4)
  ) {
    const lanes = [8, 104, 200],
      first = (waveSize - waiting) % 3;
    const x = lanes
      .map((_, i) => lanes[(first + i) % 3])
      .find((x) => open(null, x, 8));
    if (x !== undefined) {
      const pool = stage === 1 ? [0, 0, 1, 2] : stage === 2 ? [0, 1, 1, 2, 3] : [0, 1, 2, 3];
      const t = tank(x, 8, true, pool[(waveSize - waiting + stage - 1) % pool.length]);
      if (rule === 0) t.speed = 51;
      foes.push(t);
      if (stage % 5 === 0 && waiting === 1 && !boss) spawnBoss(t);
      waiting--;
      spawnTimer = stage <= 3 ? 2.8 : Math.max(0.8, 2 - stage * 0.032);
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
    b.prevX = b.x;
    b.prevY = b.y;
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
  if (prize && near(player, prize, 14 + 26 * (perks.magnet || 0))) {
    collect();
  }
  if (!waiting && !foes.length) {
    shots = [];
    if (!cleanup) {
      cleanup = 1.3;
      if (prize) collect();
    }
    cleanup -= dt;
    if (cleanup <= 0) finishStage();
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
        const warn =
          fortify > 0 &&
          fortify < 3 &&
          iy >= 23 &&
          ix >= 11 &&
          ix <= 14 &&
          Math.floor(fortify * 6) % 2 === 0;
        if (warn) {
          rect(x, y, 8, 8, "#6e3528");
          rect(x, y + 1, 8, 2, "#af5840");
          rect(x, y + 5, 8, 2, "#af5840");
        } else {
          rect(x, y, 8, 8, "#797f78");
          rect(x, y, 7, 7, "#d4d8c9");
          rect(x + 2, y + 2, 5, 5, "#a1a8a1");
        }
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
  ctx.rotate(
    t.boss && t.tell > 0
      ? t.aim + Math.PI / 2
      : t.enemy
        ? (names.indexOf(t.dir) * Math.PI) / 2
        : t.heading + Math.PI / 2,
  );
  if (t.boss) ctx.scale(1.38, 1.38);
  const color = t.flash
    ? "#fff"
    : t.boss
      ? "#ff7264"
      : t.enemy && freeze
        ? "#82e3ff"
        : t.enemy
          ? t.type === 3
            ? ["#d6866c", "#95a892", "#c8c2a6"][Math.min(2, Math.max(0, t.hp - 1))]
            : ["#c6c8b8", "#e79776", "#a9c5d9"][t.type]
          : "#ffd060";
  const scout = t.enemy && !t.boss && t.type === 1;
  const sniper = t.enemy && !t.boss && t.type === 2;
  const heavy = t.enemy && !t.boss && t.type === 3;
  const treadShift = t.tread || 0;
  // Distinct hull silhouettes per enemy class with rolling treads.
  const tw = scout ? 5.8 : heavy ? 7.2 : 6.8;
  const tx = scout ? [-5.6, 3.4] : heavy ? [-7.1, 4.3] : [-6.5, 4];
  const treadW = scout ? 2.2 : heavy ? 2.8 : 2.5;
  rect(-tw, -6.8, tw * 2, 13.6, "#101611");
  for (const x of tx) {
    rect(x, -6.4, treadW, 12.8, "#2a3029");
    for (let i = 0; i < 6; i++) {
      const ty = -6.2 + ((i * 2.1 + treadShift) % 12.6);
      if (ty < 5.6) {
        rect(x, ty, treadW, 1.35, color);
        rect(x, ty, 0.5, 1.35, "#ffffff70");
      }
    }
  }
  const hw = scout ? 3.2 : heavy ? 4.4 : 4;
  rect(-hw, -5.8, hw * 2, 11.9, color);
  if (scout) {
    rect(-1.2, -6.2, 2.4, 12.2, "#fff5d244");
  }
  if (heavy) {
    rect(-hw, -5.9, hw * 2, 1.6, "#ffffff55");
    for (const rx of [-3.2, 0, 3.2]) rect(rx - 0.5, -5.4, 1, 0.9, "#2d322b");
    rect(-hw, 4.2, hw * 2, 1.8, "#0005");
  } else {
    rect(-hw, 4, hw * 2, 2, "#0004");
    for (const x of [-2.4, 0, 2.4]) rect(x - 0.4, 4.2, 0.9, 0.8, "#30362f");
  }
  const turW = scout ? 2.6 : heavy ? 3.7 : 3.4;
  rect(-turW, -3.8, turW * 2, 7.1, "#303328");
  rect(-(turW - 0.6), -3.3, (turW - 0.6) * 2, 5.6, color);
  rect(-(turW - 0.6), -3.3, (turW - 0.6) * 2, 0.65, "#ffffff8c");
  if (t.boss) {
    // Rotating radar / reactor core on top of Boss turret.
    rect(-1.8, -1.8, 3.6, 3.6, "#2c1717");
    rect(-1.1, -1.1, 2.2, 2.2, Math.floor(clock * 8) % 2 ? "#ffe88a" : "#ff9b5e");
  } else {
    rect(-1.4, -1.5, 2.8, 2.6, "#0006");
  }
  ctx.translate(0, (t.recoil || 0) * 13);
  if (t.boss) {
    for (const bx of [-2.3, 2.3]) {
      rect(bx - 1.1, -10.5, 2.2, 7.5, "#282c25");
      rect(bx - 0.7, -10.5, 1.4, 7.3, color);
      rect(bx - 1.1, -11.2, 2.2, 1.6, "#ffe199");
    }
  } else if (!t.enemy && perks.twin) {
    for (const x of [-2.5, 2.5]) {
      rect(x - 1, -10, 2, 7, color);
      rect(x - 1, -10.5, 2, 1.3, "#fff4af");
    }
  } else {
    const barrelLen = sniper ? 10.8 : heavy ? 8.8 : 9;
    const barrelW = sniper ? 2.1 : heavy ? 3 : 2.6;
    rect(-barrelW / 2, -barrelLen, barrelW, barrelLen - 2.2, "#282c25");
    rect(-(barrelW - 0.9) / 2, -barrelLen, barrelW - 0.9, barrelLen - 2.4, color);
    rect(-barrelW / 2 - 0.2, -barrelLen - 1, barrelW + 0.4, 1.9, t.enemy ? (sniper ? "#e5f6ff" : color) : "#fff4af");
  }
  if (!t.enemy && t.recoil > 0.045) rect(-1.8, -13, 3.6, 3, "#fff1b2");
  ctx.restore();
  if (t.shield > 0 && Math.floor(t.shield * 8) % 2) {
    ctx.strokeStyle = "#d9f6ed";
    ctx.strokeRect(Math.round(t.x) - 8.5, Math.round(t.y) - 8.5, 17, 17);
  }
}
// Keep the map and collision grid at 208 units. Render at display density
// so diagonal edges are rasterized after rotation, not enlarged from 14px.
function resizeField() {
  const side = Math.max(
    208,
    Math.min(1664, Math.round(field.clientWidth * devicePixelRatio)),
  );
  if (field.width === side && field.height === side) return;
  field.width = field.height = side;
  ctx.setTransform(side / 208, 0, 0, side / 208, 0, 0);
}
resizeField();
if (window.ResizeObserver) new ResizeObserver(resizeField).observe(field);
window.addEventListener("resize", resizeField);
function render() {
  ctx.save();
  rect(0, 0, 208, 208, theme[1]);
  if (effects && shake > 0)
    ctx.translate(
      Math.sin(clock * 121) * shake * 6,
      Math.cos(clock * 93) * shake * 6,
    );
  // Subtle road markings distinguish the perimeter loop from the crossings.
  if (outposts[mapNo - 1]) {
    for (const v of [0, 192]) {
      rect(v, 0, 16, 208, theme[2]);
      rect(0, v, 208, 16, theme[2]);
      for (let i = 20; i < 192; i += 12) {
        rect(v + 8, i, 1, 5, theme[3]);
        rect(i, v + 8, 5, 1, theme[3]);
      }
    }
    for (let i = 16; i < 192; i += 16) {
      rect(i, 16, 1, 176, theme[2]);
      rect(16, i, 176, 1, theme[2]);
    }
  }
  terrain(false);
  for (const s of scars) {
    const alpha = Math.max(0, 1 - s.age / s.life) * 0.42;
    ctx.fillStyle = `rgba(12, 10, 8, ${alpha})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  drawSites();
  // Grounded stone plinth under the eagle base.
  rect(96, 192, 16, 16, "#2c3128");
  rect(97, 193, 14, 14, "#3b4135");
  for (const [bx, by] of [[97, 193], [109, 193], [97, 205], [109, 205]])
    rect(bx, by, 2, 2, "#6a725e");
  eagle.forEach((row, y) =>
    [...row].forEach((c, x) => {
      if (c === "1") rect(98 + x, 194 + y, 1, 2, "#e8c67c");
    }),
  );
  if (baseShield > 0) {
    ctx.strokeStyle = "#84f2de";
    ctx.strokeRect(94, 190, 20, 17);
  }
  if (state === "play") {
    const dx = Math.cos(player.heading),
      dy = Math.sin(player.heading);
    for (let d = 12; d < 76; d += 2) {
      const x = player.x + dx * d,
        y = player.y + dy * d;
      if ("sbE".includes(tile(x, y))) break;
      if (d % 6 === 0) rect(x - 1, y - 1, 1.5, 1.5, "#ffdc79b3");
    }
  }
  [player, ...foes].forEach(drawTank);
  for (const b of shots)
    rect(
      Math.round(b.x) - 1,
      Math.round(b.y) - 1,
      3,
      3,
      b.missile ? "#e39aff" : b.owner.enemy ? "#ff8064" : "#fff3ca",
    );
  ctx.globalAlpha = 0.6;
  terrain(true);
  ctx.globalAlpha = 1;
  if (prize) badge(ctx, prize.kind, prize.x, prize.y, 15);
  for (const p of sparks) {
    const r = 2 + Math.floor(p.age * 27);
    if (p.blast || effects) {
      ctx.beginPath();
      ctx.arc(
        p.x,
        p.y,
        p.blast ? (p.blast * p.age) / 0.24 : r * 1.36,
        0,
        Math.PI * 2,
      );
      ctx.strokeStyle = p.blast ? "#ff9542" : "#ffa95caa";
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    rect(p.x - r, p.y - 2, r * 2, 4, "#e16837");
    rect(p.x - 2, p.y - r, 4, r * 2, "#ffcf6a");
  }
  drawOperations();
  if (baseFlash > 0) {
    ctx.strokeStyle = `rgba(255, 76, 60, ${Math.min(0.85, baseFlash * 1.4)})`;
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 204, 204);
  }
  ctx.restore();
}
const instructions = matchMedia("(any-pointer:coarse)").matches
  ? "左手转向移动 · 右手按住向前开火"
  : "WASD 转向移动 · 按住空格向前开火";
baseHP = 3;
deploy();
loadStage();
screen("ready", "保卫前哨", instructions, "开始游戏");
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
