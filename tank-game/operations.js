"use strict";
// Icons use one set of paths for map drops, pickup flashes, timers and the guide.
const badges = {
  "★": [
    "火力升级",
    "#ffd567",
    "M12 2 15 9 22 9 16.5 14 18.5 21 12 17 5.5 21 7.5 14 2 9 9 9Z",
  ],
  "+": ["生命 +1", "#ff928b", "M12 21 3 12C-2 4 8 0 12 7 16 0 26 4 21 12Z"],
  S: [
    "护盾",
    "#73dcff",
    "M12 2 21 5V11Q21 17 12 22Q3 17 3 11V5Z M12 6V18Q18 14 18 10V7Z",
  ],
  T: [
    "冻结",
    "#a7e5ff",
    "M11 2H13V10L20 6 21 8 14 12 21 16 20 18 13 14V22H11V14L4 18 3 16 10 12 3 8 4 6 11 10Z",
  ],
  B: [
    "清场",
    "#ffab64",
    "M14 6V3H18V6H20V9H17A8 8 0 1 1 14 6 M6 13H8Q8 10 11 10V8Q6 8 6 13",
  ],
  W: [
    "基地加固",
    "#d8deb1",
    "M2 4H6V8H10V4H14V8H18V4H22V11H20V21H15V15H9V21H4V11H2Z",
  ],
  twin: ["双管", "#ffc763", "M4 3H10V18H4Z M14 3H20V18H14Z M3 19H21V22H3Z"],
  rapid: ["速射", "#ffe478", "M12 2H20L14 10H20L6 23 10 14H4Z"],
  blast: [
    "爆炸弹",
    "#ff955f",
    "M12 1 15 8 22 4 19 12 23 18 15 17 12 23 8 17 1 19 5 11 2 5 9 8Z",
  ],
  missile: [
    "导弹",
    "#e1b1ff",
    "M12 1Q18 5 16 13L20 18 14 17 12 23 10 17 4 18 8 13Q6 5 12 1 M12 6A2 2 0 1 0 12.01 6Z",
  ],
  magnet: [
    "磁力",
    "#fa9fa2",
    "M3 3H9V14A3 3 0 0 0 15 14V3H21V14A9 9 0 0 1 3 14Z",
  ],
  bounce: [
    "弹射",
    "#9ce4c4",
    "M3 20 10 5H14L18 14 21 11V21H11L15 17 12 10 6 22Z",
  ],
  repair: ["修理", "#85ebb2", "M9 2H15V9H22V15H15V22H9V15H2V9H9Z"],
};
for (const entry of Object.values(badges)) entry[2] = new Path2D(entry[2]);
function badge(c, id, x, y, size) {
  const [, color, path] = badges[id];
  c.save();
  c.translate(x, y);
  c.scale(size / 28, size / 28);
  c.fillStyle = "#0a1517";
  c.strokeStyle = color;
  c.lineWidth = 1.6;
  c.beginPath();
  c.rect(-13, -13, 26, 26);
  c.fill();
  c.stroke();
  c.translate(-12, -12);
  c.fillStyle = color;
  c.fill(path, "evenodd");
  c.restore();
}
function icon(id) {
  const node = document.createElement("canvas");
  node.width = node.height = 80;
  node.setAttribute("aria-label", badges[id][0]);
  badge(node.getContext("2d"), id, 40, 40, 80);
  return node;
}
const upgrades = {
  twin: ["双管火炮", "每次齐射两发炮弹", "twin", 1],
  rapid: ["极速射击", "射速提高 30%", "rapid", 2],
  blast: ["爆炸弹", "命中敌人时造成范围伤害", "blast", 1],
  armor: ["反应装甲", "每 12 秒抵挡一次伤害", "S", 1],
  missile: ["追踪导弹", "每 8 发炮弹追加一枚导弹", "missile", 1],
  magnet: ["磁力吸附", "扩大拾取范围", "magnet", 2],
  bounce: ["弹射炮弹", "炮弹遇钢墙或边界反弹一次", "bounce", 1],
  repair: ["基地维修", "下关开局恢复一点基地耐久", "repair", 1],
  turret: ["哨戒炮", "基地自动射击附近的敌人", "W", 1],
  split: ["分裂弹头", "齐射时向两侧追加散弹", "★", 1],
  pierce: ["穿甲弹", "对装甲和首领多造成一点伤害", "B", 1],
  life: ["后备战车", "生命 +1", "+", Infinity],
  supply: ["战备补给", "下关获得 15 秒护盾和 500 分", "S", Infinity],
  ammo: ["高能弹药", "下关开局速射 20 秒", "rapid", Infinity],
};
const themes = [
  ["林地", "#1b3026", "#304935", "#799859"],
  ["沙海", "#463324", "#654b33", "#c7a45f"],
  ["雪原", "#304656", "#476477", "#a6cdda"],
  ["城防", "#282b37", "#414654", "#a5b1bc"],
  ["工厂", "#322b27", "#53453a", "#ed9952"],
];
const bosses = ["重装堡垒", "极速猎手", "导弹战车", "移动兵工厂", "钢铁巨兽"];
let mode = "campaign",
  perks = {},
  stats,
  offer = [],
  mapNo = 1,
  theme = themes[0],
  day,
  seed,
  rule;
let boss,
  particles = [],
  sites = [],
  lootTime = 0,
  ammoTime,
  armorTime,
  plates,
  rounds,
  gunTimer,
  comboTime,
  warningTime,
  shake;
let effects = !matchMedia("(prefers-reduced-motion: reduce)").matches;
let records = {};
try {
  records = JSON.parse(localStorage.getItem("outpost-records")) || {};
  if (localStorage.getItem("outpost-effects"))
    effects = localStorage.getItem("outpost-effects") === "1";
} catch {}
function dateNumber() {
  const d = new Date();
  return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
}
function roll() {
  if (mode !== "daily") return Math.random();
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}
const dailyRules = ["全员高速", "爆炸弹开局", "单点基地 · 双管速射"];
function dailyConfig(n) {
  return { map: 1 + ((n * 17) % plans.length), rule: n % 3 };
}
function showMode() {
  const menuOpen = ["ready", "lost", "won"].includes(state);
  $("bossbar").hidden = state !== "play" || !boss;
  $("modes").hidden = $("best").hidden = !menuOpen;
  choose.hidden = !menuOpen || mode !== "campaign";
  $("home").hidden = !["paused", "clear"].includes(state);
  $("cards").hidden = state !== "clear";
  $("action").hidden = state === "clear";
  $("build").hidden = state !== "paused";
  $("report").hidden = !["clear", "lost", "won"].includes(state);
  for (const b of $("modes").children)
    b.setAttribute("aria-pressed", b.dataset.mode === mode);
  const today = dateNumber(),
    cfg = dailyConfig(today);
  $("best").textContent =
    mode === "daily"
      ? "今日 · " +
        dailyRules[cfg.rule] +
        " · 最高 " +
        (records.day === today ? records.daily : 0)
      : mode === "endless"
        ? "每 5 波切换主题战场 · 最远 " +
          (records.wave || 0) +
          " 波 · 最高 " +
          (records.endless || 0)
        : "每关三选一 · 每五关首领战 · 已解锁 " +
          unlocked +
          "/" +
          plans.length +
          (records.campaign ? " · 最高 " + records.campaign : "");
  if (state === "paused") {
    const buildEl = $("build");
    buildEl.replaceChildren();
    const powerChip = document.createElement("span");
    powerChip.append(icon("★"), "火力 " + player.power + " 级");
    buildEl.append(powerChip);
    const activePerks = Object.keys(perks).filter(
      (k) => perks[k] && upgrades[k],
    );
    for (const k of activePerks) {
      const chip = document.createElement("span");
      const [name, , symbol] = upgrades[k];
      chip.append(icon(symbol), name + (perks[k] > 1 ? " ×" + perks[k] : ""));
      buildEl.append(chip);
    }
  }
}
function saveBest() {
  if (mode === "campaign") {
    records.campaign = Math.max(score, records.campaign || 0);
  }
  if (mode === "daily") {
    records.daily = Math.max(
      score,
      records.day === day ? records.daily || 0 : 0,
    );
    records.day = day;
  }
  if (mode === "endless") {
    records.wave = Math.max(stage, records.wave || 0);
    records.endless = Math.max(score, records.endless || 0);
  }
  try {
    localStorage.setItem("outpost-records", JSON.stringify(records));
  } catch {}
}
function missionReport() {
  const accuracy = stats.fired
    ? Math.round((100 * stats.hits) / stats.fired)
    : 0;
  $("report").textContent =
    "击毁 " +
    stats.kills +
    "  ·  命中 " +
    accuracy +
    "%  ·  最高连杀 " +
    stats.best +
    "  ·  基地 " +
    baseHP +
    "/3";
}
function drawChoices() {
  const pool = Object.keys(upgrades).filter(
    (k) => (perks[k] || 0) < upgrades[k][3] && (k !== "repair" || baseHP < 3),
  );
  const picks = [];
  while (picks.length < 3)
    picks.push(pool.splice(Math.floor(roll() * pool.length), 1)[0]);
  return picks;
}
function showChoices() {
  screen(
    "clear",
    "选择一项强化",
    "第 " +
      stage +
      (mode === "endless" ? " 波" : " 关") +
      "完成 · 得分 " +
      score,
  );
  $("cards").replaceChildren();
  for (const id of offer) {
    const [name, desc, symbol] = upgrades[id];
    const button = document.createElement("button"),
      title = document.createElement("b"),
      text = document.createElement("span");
    title.textContent = name;
    text.textContent = desc;
    button.append(icon(symbol), title, text);
    button.onclick = () => {
      if (state !== "clear") return;
      if (id === "life") lives++;
      else if (id === "repair") baseHP = Math.min(3, baseHP + 1);
      else if (id === "supply") {
        score += 500;
        perks.supply = 1;
      } else perks[id] = (perks[id] || 0) + 1;
      feedback.play("pickup");
      stage++;
      offer = [];
      startWave();
    };
    $("cards").append(button);
  }
}
function deploy() {
  for (const b of $("modes").children)
    b.onclick = () => {
      mode = b.dataset.mode;
      screen("ready", "保卫前哨", instructions, "开始游戏");
    };
  $("home").onclick = () =>
    screen("ready", "保卫前哨", instructions, "开始游戏");
  function showEffects() {
    $("effects").textContent = effects ? "特效 开" : "特效 关";
    $("effects").setAttribute("aria-pressed", effects);
  }
  $("effects").onclick = () => {
    effects = !effects;
    showEffects();
    try {
      localStorage.setItem("outpost-effects", effects ? "1" : "0");
    } catch {}
  };
  showEffects();
  for (const id of bonuses) {
    const item = document.createElement("span");
    item.append(icon(id), badges[id][0]);
    $("key").append(item);
  }
}

function checkpointNow(pending = false) {
  if (mode !== "campaign") return;
  checkpoint = {
    stage,
    lives,
    score,
    power: player.power,
    perks: { ...perks },
    baseHP,
  };
  if (pending)
    Object.assign(checkpoint, { offer: [...offer], stats: { ...stats } });
  saveProgress();
}
function startWave() {
  checkpointNow();
  loadStage();
  screen("play");
  notify(
    theme[0] +
      " · " +
      (mode === "endless" ? "第 " + stage + " 波" : "第 " + stage + " 关"),
  );
}
function prepareWave() {
  seed = day || dateNumber();
  rule = mode === "daily" ? dailyConfig(seed).rule : -1;
  mapNo =
    mode === "daily"
      ? dailyConfig(seed).map
      : mode === "endless"
        ? 1 + ((Math.floor((stage - 1) / 5) * 5) % plans.length)
        : stage;
  theme = themes[Math.floor((mapNo - 1) / 5) % themes.length];
  grid = makeField(mapNo);
  stats = { kills: 0, hits: 0, fired: 0, best: 0, combo: 0 };
  particles = [];
  sites = [];
  boss = null;
  lootTime = armorTime = plates = rounds = comboTime = warningTime = shake = 0;
  gunTimer = 1;
  ammoTime = perks.ammo ? 20 : 0;
  if (perks.supply) player.shield = 15;
  delete perks.supply;
  delete perks.ammo;
  $("stageLabel").textContent = mode === "endless" ? "波次" : "关卡";
  $("loot").hidden = $("bossbar").hidden = true;
  delete $("buffs").dataset.values;
  $("buffs").replaceChildren();
  // Put pickups and hazards on clear 16-unit patches. Keep spawn and home lanes free.
  const slots = [];
  for (let y = 2; y <= 10; y++)
    for (let x = 1; x < 12; x++) {
      if (grid[y * 2][x * 2] === ".")
        slots.push({ x: x * 16 + 8, y: y * 16 + 8 });
    }
  function site(kind, x, y) {
    slots.sort(
      (a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y),
    );
    if (slots.length)
      sites.push({ ...slots.shift(), kind, cool: 0, charge: 0 });
  }
  site("repair", 32, 160);
  site("ammo", 168, 80);
  site("speed", 104, 152);
  site("sand", 56, 80);
  site("oil", 56, 56);
  site("oil", 72, 56);
  site("oil", 168, 136);
  // A destructible ford adds a crossing to water, never removes a required route.
  for (let y = 2; y <= 10; y++)
    for (let x = 1; x < 12; x++) {
      if (grid[2 * y][2 * x] !== "w") continue;
      if (
        !(
          (grid[2 * y - 2][2 * x] === "." && grid[2 * y + 2][2 * x] === ".") ||
          (grid[2 * y][2 * x - 2] === "." && grid[2 * y][2 * x + 2] === ".")
        )
      )
        continue;
      for (let j = 0; j < 2; j++)
        for (let i = 0; i < 2; i++) grid[y * 2 + j][x * 2 + i] = ".";
      sites.push({ kind: "bridge", x: x * 16 + 8, y: y * 16 + 8, hp: 3 });
      return;
    }
}
const near = (a, b, r) => Math.hypot(a.x - b.x, a.y - b.y) < r;
function groundSpeed() {
  if (sites.some((s) => s.kind === "sand" && near(s, player, 10))) return 0.64;
  return player.boost > 0 ? 1.45 : 1;
}
function flashIcon(id, value) {
  $("loot").replaceChildren(icon(id), String(value));
  $("loot").setAttribute("aria-label", badges[id][0] + " " + value);
  $("loot").hidden = false;
  lootTime = 1.1;
}
function updateBadges() {
  const active = [
    ["S", player.shield],
    ["T", freeze],
    ["W", fortify],
    ["rapid", ammoTime],
    ["repair", plates],
    ["★", player.power],
  ];
  $("buffs").classList.toggle("avoid", player.x < 42 && player.y > 42);
  const signature = active.map(([, v]) => Math.max(0, Math.ceil(v))).join();
  if ($("buffs").dataset.values === signature) return;
  $("buffs").dataset.values = signature;
  $("buffs").replaceChildren();
  for (const [id, v] of active)
    if (v > 0) {
      const item = document.createElement("span");
      item.append(
        icon(id),
        String(Math.ceil(v)) + (["repair", "★"].includes(id) ? "" : "s"),
      );
      $("buffs").append(item);
    }
}
function sparkle(x, y, big = false) {
  if (!effects) return;
  if (big) shake = 0.14;
  for (let i = 0; i < (big ? 22 : 9); i++) {
    const a = i * 2.4,
      v = 12 + (i % 5) * 10;
    particles.push({
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      age: 0,
      life: 0.24 + (i % 4) * 0.07,
    });
  }
}
function kill(t) {
  if (!foes.includes(t)) return;
  foes.splice(foes.indexOf(t), 1);
  stats.kills++;
  stats.combo = comboTime > 0 ? stats.combo + 1 : 1;
  comboTime = 4;
  stats.best = Math.max(stats.best, stats.combo);
  const points =
    (t.boss ? 1500 : (t.type + 1) * 100) + Math.min(10, stats.combo - 1) * 50;
  score += points;
  burst(t.x, t.y);
  sparkle(t.x, t.y, t.boss || t.type === 3);
  particles.push({
    x: t.x,
    y: t.y,
    vx: 0,
    vy: -20,
    age: 0,
    life: 0.78,
    points,
    combo: stats.combo,
  });
  if (t.boss) {
    boss = null;
    $("bossbar").hidden = true;
    shots.forEach((b) => {
      if (b.owner.enemy) b.dead = true;
    });
    baseHP = Math.min(3, baseHP + 1);
  }
  if (stats.kills === 1 || stats.kills % 4 === 0 || t.boss) {
    prize = {
      x: t.x,
      y: t.y,
      kind:
        stats.kills === 1 ? "★" : bonuses[Math.floor(roll() * bonuses.length)],
    };
  }
  hud();
}
function damage(t, amount) {
  if (t.shield > 0 || !foes.includes(t)) return;
  t.hp -= amount;
  if (t.hp <= 0) kill(t);
  else {
    if (t.boss) $("bossbar").querySelector("meter").value = t.hp;
    t.flash = 0.14;
    feedback.play("metal");
    sparkle(t.x, t.y);
  }
}
function explodeAt(point, radius, amount, oil = false) {
  sparks.push({ x: point.x, y: point.y, age: 0, blast: radius });
  for (const foe of [...foes])
    if (near(point, foe, radius)) damage(foe, amount);
  if (oil && near(player, point, radius)) hurtPlayer();
  for (const s of sites)
    if (s.kind === "oil" && near(s, point, radius)) detonate(s);
}
function detonate(s) {
  s.kind = "spent";
  burst(s.x, s.y);
  sparkle(s.x, s.y, true);
  explodeAt(s, 27, 3, true);
}
function siteImpact(b) {
  for (const s of sites) {
    if (s.kind === "oil" && near(s, b, 5)) {
      detonate(s);
      return true;
    }
    if (s.kind === "bridge" && s.hp > 0 && near(s, b, 7)) {
      if (--s.hp === 0) burst(s.x, s.y);
      return true;
    }
  }
  return false;
}
function drawSites() {
  for (const s of sites) {
    const { x, y } = s;
    if (s.kind === "bridge") {
      for (let i = -8; i < 8; i += 4)
        rect(x - 8, y + i, 16, 3, s.hp ? "#bc8954" : "#73563d");
      rect(x - 7, y - 7, s.hp * 4, 1, "#fff098");
    } else if (s.kind === "oil") {
      rect(x - 4, y - 6, 8, 12, "#b93226");
      for (const i of [-5, 3]) rect(x - 4, y + i, 8, 2, "#ffc672");
      rect(x - 1, y - 2, 2, 4, "#fff1ac");
    } else if (s.kind === "sand") {
      rect(x - 8, y - 8, 16, 16, "#99734b");
      for (let i = 0; i < 12; i++)
        rect(x - 7 + ((i * 7) % 14), y - 7 + ((i * 11) % 14), 2, 1, "#dfb977");
    } else if (s.kind === "speed") {
      for (let n = -5; n <= 5; n += 5)
        for (let i = -5; i <= 5; i++)
          rect(x + i, y + n + Math.abs(i) * 0.6, 1, 2, "#6ce3c9");
    } else if (s.kind === "repair" || s.kind === "ammo") {
      ctx.globalAlpha = s.cool > 0 ? 0.25 : 1;
      badge(ctx, s.kind === "repair" ? "repair" : "rapid", x, y, 12);
      ctx.globalAlpha = 1;
      if (s.charge) rect(x - 6, y + 7, s.charge * 6, 1, "#92ffc3");
    }
  }
}
function updateSites(dt) {
  player.boost = Math.max(0, (player.boost || 0) - dt);
  for (const s of sites) {
    if (s.kind === "bridge" && !s.hp) {
      if (
        ![...foes, player].some(
          (t) => Math.abs(t.x - s.x) < 15 && Math.abs(t.y - s.y) < 15,
        )
      ) {
        for (const dx of [-4, 4])
          for (const dy of [-4, 4])
            grid[((s.y + dy) / 8) | 0][((s.x + dx) / 8) | 0] = "w";
        s.kind = "spent";
      }
    }
    if (s.cool > 0) {
      s.cool -= dt;
      continue;
    }
    if (!near(player, s, 10)) {
      s.charge = 0;
      continue;
    }
    if (s.kind === "speed") player.boost = 1.4;
    if (s.kind === "ammo") {
      ammoTime = Math.max(8, ammoTime);
      s.cool = 22;
      flashIcon("rapid", Math.ceil(ammoTime) + "s");
      feedback.play("pickup");
    }
    if (s.kind === "repair" && !plates && (s.charge += dt) >= 2) {
      plates = 1;
      s.cool = 24;
      s.charge = 0;
      flashIcon("repair", "+1");
      feedback.play("pickup");
    }
  }
}

function launch(owner, angle, speed, flags = {}) {
  const dx = Math.cos(angle),
    dy = Math.sin(angle);
  shots.push({
    owner,
    dx,
    dy,
    x: owner.x + dx * 6,
    y: owner.y + dy * 6,
    speed,
    ...flags,
  });
}
function volley(t) {
  const twin = !!perks.twin;
  const firing = [0];
  if (twin) firing.push(0);
  if (perks.split) firing.push(-0.24, 0.24);
  if (
    shots.filter((b) => b.owner === t && !b.missile).length >=
    (3 + t.power) * firing.length
  )
    return;
  for (const delta of firing) {
    launch(t, t.heading + delta, 178 + 12 * t.power, {
      bounce: perks.bounce || 0,
    });
    const shot = shots[shots.length - 1];
    if (twin && !delta) {
      const offset = rounds % 2 ? 2.5 : -2.5;
      shot.x -= shot.dy * offset;
      shot.y += shot.dx * offset;
    }
    stats.fired++;
    if (++rounds % 8 === 0 && perks.missile) {
      launch(t, t.heading, 124, { missile: true });
      stats.fired++;
    }
  }
  t.cool =
    (0.21 - t.power * 0.022) /
    (1 + 0.3 * (perks.rapid || 0)) /
    (ammoTime > 0 ? 1.6 : 1);
  t.recoil = 0.095;
  feedback.play("fire");
}
function steerMissile(b, dt) {
  const target = b.owner.enemy
    ? player
    : foes.reduce(
        (best, t) =>
          !best ||
          Math.hypot(t.x - b.x, t.y - b.y) <
            Math.hypot(best.x - b.x, best.y - b.y)
            ? t
            : best,
        null,
      );
  if (!target) return;
  const desired = Math.atan2(target.y - b.y, target.x - b.x);
  const current = Math.atan2(b.dy, b.dx);
  const delta = Math.atan2(
    Math.sin(desired - current),
    Math.cos(desired - current),
  );
  const turn = (b.owner.enemy ? 1.25 : 6) * dt;
  const a = current + Math.max(-turn, Math.min(turn, delta));
  b.dx = Math.cos(a);
  b.dy = Math.sin(a);
}
function spawnBoss(t) {
  boss = t;
  t.boss = true;
  t.pattern = (stage / 5 - 1) % bosses.length;
  t.maxHP = t.hp = 10 + Math.min(32, stage);
  t.speed = t.pattern === 1 ? 52 : 24;
  t.cool = 1.6;
  t.shield = 1.1;
  t.salvos = 0;
  $("bossbar").hidden = false;
  $("bossbar").querySelector("span").textContent = bosses[t.pattern];
  $("bossbar").querySelector("meter").max = t.maxHP;
  $("bossbar").querySelector("meter").value = t.hp;
  notify("⚠ " + bosses[t.pattern], 1.1);
}
function bossMove(t, dt) {
  if (t.tell > 0) {
    t.tell -= dt;
    if (t.tell > 0) return;
    const rage = t.pattern === 4 && t.hp <= t.maxHP / 2;
    const spread = rage
      ? [-0.46, -0.23, 0, 0.23, 0.46]
      : [0, 4].includes(t.pattern)
        ? [-0.24, 0, 0.24]
        : [0];
    for (const angle of spread)
      launch(t, t.aim + angle, t.pattern === 2 ? 70 : 108, {
        missile: t.pattern === 2,
        smash: rage,
      });
    if (t.pattern === 3 && foes.length < 4) {
      const x = [8, 200, 104].find((x) => open(null, x, 8));
      if (x !== undefined) {
        foes.push(tank(x, 8, true, t.salvos % 2));
        hud();
      }
    }
    t.cool = rage ? 0.65 : t.pattern === 1 ? 0.86 : 1.6;
    return;
  }
  if (t.cool <= 0) {
    t.salvos++;
    t.aim = Math.atan2(player.y - t.y, player.x - t.x);
    t.tell = 0.85;
    return;
  }
  if (t.decision <= 0) {
    t.dir = route(t, player) || names[Math.floor(roll() * 4)];
    t.decision = 0.5;
  }
  t.decision -= dt;
  if (!walk(t, t.dir, dt)) {
    t.dir = names[Math.floor(roll() * 4)];
    t.decision = 0.36;
  }
}
function tickOperations(dt) {
  updateSites(dt);
  for (const p of particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.age += dt;
  }
  particles = particles.filter((p) => p.age < p.life);
  for (const t of [player, ...foes])
    t.recoil = Math.max(0, (t.recoil || 0) - dt);
  for (const b of shots) if (b.missile) steerMissile(b, dt);
  ammoTime = Math.max(0, ammoTime - dt);
  armorTime = Math.max(0, armorTime - dt);
  comboTime = Math.max(0, comboTime - dt);
  shake = Math.max(0, shake - dt);
  if (lootTime > 0 && (lootTime -= dt) <= 0) $("loot").hidden = true;

  if (perks.turret && (gunTimer -= dt) <= 0) {
    const target = foes.find((t) => near(t, { x: 104, y: 174 }, 65));
    if (target) {
      launch(
        { x: 104, y: 174, enemy: false, power: 0 },
        Math.atan2(target.y - 174, target.x - 104),
        160,
      );
      stats.fired++;
      gunTimer = 1.35;
    }
  }
  warningTime = Math.max(0, warningTime - dt);
  const danger = foes.find((t) => near(t, { x: 104, y: 200 }, 48));
  if (danger && !warningTime) {
    notify(
      (danger.x < 88 ? "↙" : danger.x > 120 ? "↘" : "↓") + " 基地告急",
      1.1,
    );
    warningTime = 4;
  }
  updateBadges();
}
function drawOperations() {
  if (perks.turret) badge(ctx, "W", 104, 174, 10);
  if (boss && boss.tell > 0) {
    ctx.save();
    ctx.translate(boss.x, boss.y);
    ctx.rotate(boss.aim);
    ctx.strokeStyle = "#ff7859";
    ctx.lineWidth = 1.2;
    ctx.setLineDash([3, 3]);
    const spread =
      boss.pattern === 4 && boss.hp <= boss.maxHP / 2
        ? 0.46
        : [0, 4].includes(boss.pattern)
          ? 0.24
          : 0;
    for (const a of spread ? [-spread, 0, spread] : [0]) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(300, Math.tan(a) * 300);
      ctx.stroke();
    }
    ctx.restore();
  }
  for (const t of foes) {
    if (t.hp < (t.maxHP || 3) / 2 && (t.type === 3 || t.boss) && effects) {
      for (let i = 0; i < 3; i++) {
        const f = (clock * 1.5 + i / 3) % 1;
        rect(
          t.x + Math.sin(i + f * 3) * 2,
          t.y - 5 - f * 10,
          2 + f * 2,
          2 + f * 2,
          "#b7ada79c",
        );
      }
    }
  }
  for (const p of particles) {
    if (p.points) {
      ctx.font = "bold 7px monospace";
      ctx.fillStyle = "#fff0a6";
      ctx.fillText(
        "+" + p.points + (p.combo > 1 ? " KO" + p.combo : ""),
        Math.min(167, Math.max(1, p.x - 9)),
        Math.max(9, p.y),
      );
    } else rect(p.x, p.y, 2, 1.5, p.age < 0.13 ? "#fff3b0" : "#f88b45");
  }
}
