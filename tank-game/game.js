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
let freeze,
  fortify,
  cleanup,
  messageTime,
  checkpoint,
  unlocked = 1,
  bestScore = 0;
const choose = $("choose");
const storageKey = "outpost-v1";
try {
  const save = JSON.parse(localStorage.getItem(storageKey));
  if (Number.isSafeInteger(save?.bestScore) && save.bestScore > 0) {
    bestScore = save.bestScore;
  }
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
  if (score > bestScore) bestScore = score;
  try {
    localStorage.setItem(storageKey, JSON.stringify({ unlocked, checkpoint, bestScore }));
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
    ["score", score, 5],
    ["lives", lives, 2],
    ["enemies", waiting + foes.length, 2],
  ])
    $(id).textContent = String(v).padStart(n, "0");
  if ($("power") && player) $("power").textContent = "★".repeat(player.power) || "0";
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
  waiting = 20;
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
const knob = stick.querySelector(".stick-knob");
const fire = $("fire");
const pointers = new Map();
let origin;
$("size").oninput = () =>
  document.body.style.setProperty("--size", $("size").value + "px");
function immersive(enabled) {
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
    /* CSS fills the viewport on browsers without fullscreen support. */
  }
};
document.addEventListener("fullscreenchange", () =>
  immersive(!!document.fullscreenElement),
);
window.addEventListener("resize", resetControls);

function releaseControl(control) {
  if (!pointers.has(control)) return;
  const id = pointers.get(control);
  pointers.delete(control);
  held.delete(id);
  control.classList.remove("active");
  if (control === stick) {
    knob.style.transform = "";
    stick.style.transform = "";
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
  const x = event.clientX - origin.x;
  const y = event.clientY - origin.y;
  const distance = Math.hypot(x, y);
  const travel = (stick.clientWidth - knob.offsetWidth) / 2;
  const scale = Math.min(1, travel / (distance || 1));
  knob.style.transform = `translate(${x * scale}px, ${y * scale}px)`;
  if (distance < 20 - Number($("sense").value)) {
    held.delete(event.pointerId);
    return;
  }
  const last = held.get(event.pointerId);
  const bias = last ? (dirs[last][0] ? -5 : 5) : 0;
  const horizontal = Math.abs(x) > Math.abs(y) + bias;
  const direction = horizontal
    ? x < 0
      ? "left"
      : "right"
    : y < 0
      ? "up"
      : "down";
  held.set(event.pointerId, direction);
}
for (const control of [stick, fire]) {
  control.addEventListener("pointerdown", (event) => {
    if (state !== "play" || event.button !== 0 || pointers.has(control)) return;
    event.preventDefault();
    control.setPointerCapture(event.pointerId);
    pointers.set(control, event.pointerId);
    control.classList.add("active");
    if (control === stick) {
      const box = stick.getBoundingClientRect();
      origin = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
      if ($("floating").checked) {
        stick.style.transform =
          "translate(" +
          (event.clientX - origin.x) +
          "px," +
          (event.clientY - origin.y) +
          "px)";
        origin = { x: event.clientX, y: event.clientY };
      }
      steer(event);
    } else held.set(event.pointerId, "fire");
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
    control.addEventListener(type, (event) => {
      if (pointers.get(control) === event.pointerId) releaseControl(control);
    });
  }
}
stick.addEventListener("pointermove", (event) => {
  if (pointers.get(stick) === event.pointerId) steer(event);
});
const controls = stick.parentElement;
for (const type of ["selectstart", "contextmenu"]) {
  controls.addEventListener(type, (event) => event.preventDefault());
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
    shots.filter((b) => b.owner === t).length >= (t.power >= 2 ? 2 : 1)
  )
    return;
  const [dx, dy] = dirs[t.dir];
  shots.push({
    x: t.x + dx * 6,
    y: t.y + dy * 6,
    dx,
    dy,
    owner: t,
    speed: t.power || t.type === 2 ? 161 : 125,
  });
  t.cool = t.enemy ? 0.7 + Math.random() * 0.55 : 0.22;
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
    case "B": {
      let dropPos = null;
      const beforeRem = waiting + foes.length;
      for (const t of foes) {
        burst(t.x, t.y);
        score += (t.type + 1) * 100;
        dropPos = { x: t.x, y: t.y };
      }
      foes = [];
      shots = shots.filter((b) => !b.owner.enemy);
      const afterRem = waiting;
      if (dropPos && Math.floor((beforeRem - 1) / 4) > Math.floor((afterRem - 1) / 4)) {
        const choices = afterRem ? bonuses : ["★", "+"];
        prize = {
          x: dropPos.x,
          y: dropPos.y,
          kind: choices[Math.floor(Math.random() * choices.length)],
        };
      }
      label = "清除场上敌军";
      break;
    }
  }
  if (prize?.kind && label !== "清除场上敌军") prize = null;
  score += 500;
  feedback.play("pickup");
  hud();
  notify(label);
}
function finishStage() {
  if (score > bestScore) bestScore = score;
  if (stage === plans.length) {
    checkpoint = null;
    screen("won", "作战胜利", "全部完成 · 得分 " + score + " · 最高 " + bestScore, "重新挑战");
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
    burst(104, 200);
    saveProgress();
    screen("lost", "基地失守", "本次得分 " + score + (bestScore ? " · 最高 " + bestScore : ""), "再来一局");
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
        const row = Math.floor((b.y + (b.dx ? offset : 0)) / 8);
        const col = Math.floor((b.x + (b.dy ? offset : 0)) / 8);
        if (grid[row]?.[col] === cell) grid[row][col] = ".";
      }
    }
    if (!b.owner.enemy) feedback.play(cell === "b" ? "brick" : "metal");
    sparks.push({ x: b.x, y: b.y, age: 0.13 });
    return true;
  }
  const t = (b.owner.enemy ? [player] : foes).find(
    (t) => Math.abs(t.x - b.x) < 7 && Math.abs(t.y - b.y) < 7,
  );
  if (!t) return false;
  if (t.shield > 0) {
    if (!b.owner.enemy) feedback.play("metal");
    sparks.push({ x: b.x, y: b.y, age: 0.13 });
    return true;
  }
  if (--t.hp > 0) {
    t.flash = 0.12;
    feedback.play("metal");
    return true;
  }
  if (!t.enemy) feedback.play("damage");
  burst(t.x, t.y);
  if (t.enemy) {
    foes.splice(foes.indexOf(t), 1);
    score += (t.type + 1) * 100;
    const remaining = waiting + foes.length;
    if (remaining % 4 === 0) {
      const choices = remaining ? bonuses : ["★", "+"];
      prize = {
        x: t.x,
        y: t.y,
        kind: choices[Math.floor(Math.random() * choices.length)],
      };
    }
  } else if (--lives === 0) {
    saveProgress();
    screen("lost", "全军覆没", "本次得分 " + score + (bestScore ? " · 最高 " + bestScore : ""), "再来一局");
  } else {
    player = tank(72, 200);
    for (let i = foes.length - 1; i >= 0; i--) {
      const foe = foes[i];
      if (Math.abs(foe.x - 72) < 15 && Math.abs(foe.y - 200) < 15) {
        foes.splice(i, 1);
        waiting++;
      }
    }
  }
  hud();
  return true;
}
function update(dt) {
  clock += dt;
  sparks = sparks.filter((p) => (p.age += dt) < 0.24);
  if (messageTime > 0 && (messageTime -= dt) <= 0) $("notice").hidden = true;
  if (fortify > 0 && (fortify -= dt) <= 0) walls(false);
  freeze = Math.max(0, freeze - dt);
  if (!freeze) spawnTimer -= dt;
  if (!freeze && waiting && spawnTimer <= 0 && foes.length < 4) {
    const lanes = [8, 104, 200],
      first = (20 - waiting) % 3;
    const x = lanes
      .map((_, i) => lanes[(first + i) % 3])
      .find((x) => open(null, x, 8));
    if (x !== undefined) {
      const pool =
        stage === 1
          ? [0, 0, 0, 1]
          : stage === 2
            ? [0, 0, 1, 2]
            : stage === 3
              ? [0, 1, 2, 2]
              : [0, 1, 2, 3];
      foes.push(tank(x, 8, true, pool[(20 - waiting + stage - 1) % pool.length]));
      waiting--;
      spawnTimer = 2 - stage * 0.032;
    }
  }
  for (const t of [player, ...foes]) {
    t.cool -= dt;
    t.shield -= dt;
    t.flash = Math.max(0, (t.flash || 0) - dt);
  }
  const move = [...held.values()].reverse().find((k) => dirs[k]);
  if (move) {
    player.slide = tile(player.x, player.y) === "i" ? 0.14 : 0;
    if (walk(player, move, dt)) feedback.play("move");
    else player.slide = 0;
  } else if (player.slide > 0) {
    player.slide -= dt;
    walk(player, player.dir, dt);
  }
  if ([...held.values()].includes("fire")) shoot(player);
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
  ctx.translate(Math.round(t.x), Math.round(t.y));
  ctx.rotate((names.indexOf(t.dir) * Math.PI) / 2);
  const color = t.flash
    ? "#fff"
    : t.enemy && freeze
      ? "#82e3ff"
      : t.enemy
        ? t.type === 3
          ? ["#d98972", "#94a892", "#c9c4a8"][Math.min(2, Math.max(0, t.hp - 1))]
          : ["#c6c8b8", "#e79776", "#a9c5d9"][t.type]
        : "#ffd060";
  for (const x of [-7, 4]) {
    rect(x, -7, 3, 14, "#53564a");
    for (let i = 0; i < 4; i++) rect(x, -6 + i * 3, 3, 2, color);
  }
  rect(-4, -5, 8, 11, color);
  rect(-3, -2, 6, 6, "#5a594a");
  rect(-2, -4, 5, 5, color);
  rect(-1, -9, 2, 7, color);
  ctx.restore();
  if (t.shield > 0 && Math.floor(t.shield * 8) % 2) {
    ctx.strokeStyle = "#d9f6ed";
    ctx.strokeRect(Math.round(t.x) - 8.5, Math.round(t.y) - 8.5, 17, 17);
  }
}
function render() {
  rect(0, 0, 208, 208, "#101310");
  terrain(false);
  eagle.forEach((row, y) =>
    [...row].forEach((c, x) => {
      if (c === "1") rect(98 + x, 194 + y, 1, 2, "#d7b673");
    }),
  );
  [player, ...foes].forEach(drawTank);
  for (const b of shots)
    rect(Math.round(b.x) - 1, Math.round(b.y) - 1, 3, 3, "#fff3ca");
  terrain(true);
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
  }
}
loadStage();
screen("ready", "保卫前哨", "守住基地，击退 20 辆敌军坦克", "开始游戏");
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
