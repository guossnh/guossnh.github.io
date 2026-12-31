"use strict";
const $ = (id) => document.getElementById(id);
const key = "counting-v2";
const limits = [3, 5, 10, 15, 20];
const fresh = () => ({
  level: 0,
  mode: "tap",
  stars: 0,
  round: 0,
  sound: true,
  score: 0,
  auto: true,
  independent: 0,
  stats: limits.map(() => [0, 0]),
});
const validModes = ["tap", "drag", "feed", "sort", "more", "train", "balloon"];
const rawGame = Kids.read(key, null);
let game = fresh();
if (rawGame && typeof rawGame === "object") {
  if (Number.isInteger(rawGame.level) && rawGame.level >= 0 && rawGame.level < limits.length) game.level = rawGame.level;
  if (validModes.includes(rawGame.mode)) game.mode = rawGame.mode;
  if (Number.isSafeInteger(rawGame.stars) && rawGame.stars >= 0) game.stars = rawGame.stars;
  if (Number.isInteger(rawGame.round) && rawGame.round >= 0 && rawGame.round < 5) game.round = rawGame.round;
  if (typeof rawGame.sound === "boolean") game.sound = rawGame.sound;
  if (Number.isSafeInteger(rawGame.score) && rawGame.score >= 0) game.score = rawGame.score;
  if (typeof rawGame.auto === "boolean") game.auto = rawGame.auto;
  if (Number.isInteger(rawGame.independent) && rawGame.independent >= 0) game.independent = rawGame.independent;
  if (Array.isArray(rawGame.stats) && rawGame.stats.length === limits.length && rawGame.stats.every((row) => Array.isArray(row) && row.length === 2)) game.stats = rawGame.stats;
  if (rawGame.question && Array.isArray(rawGame.question.items) && Array.isArray(rawGame.question.choices) && Array.isArray(rawGame.question.marked) && Array.isArray(rawGame.question.wrong)) game.question = rawGame.question;
}
let q,
  timer,
  drag,
  guiding = false;
const pending = [];
let playing = false;
function clearVoice() {
  pending.length = 0;
  playing = false;
  voice.pause();
  voice.onended = voice.onerror = null;
  window.speechSynthesis?.cancel();
}
const voice = new Audio();
const random = (n) => Math.floor(Math.random() * n);
const range = (n) => Array.from({ length: n }, (_, i) => i + 1);
const save = () => Kids.write(key, game);
function stop() {
  clearTimeout(timer);
  guiding = false;
  clearVoice();
  if (drag) drag.item.remove();
  drag = null;
}
function read(n) {
  if (!game.sound) return;
  window.speechSynthesis?.cancel();
  pending.push(n);
  if (!playing) playNext();
}
function playNext() {
  if (!pending.length) {
    playing = false;
    if (q.done) {
      if (game.sound && ["balloon", "feed"].includes(game.mode))
        Kids.chime(game.round === 4);
      speak(success());
    } else if (q.marked.length === q.n) speak("一共有" + q.n + "个。");
    return;
  }
  playing = true;
  const n = pending.shift();
  const advance = () => {
    if (voice.onended !== advance) return;
    voice.onended = voice.onerror = null;
    playNext();
  };
  voice.onended = voice.onerror = advance;
  voice.src = "audio/" + n + ".mp3";
  voice.play().catch(advance);
}
function speak(text) {
  if (!game.sound || !window.speechSynthesis) return;
  speechSynthesis.cancel();
  const line = new SpeechSynthesisUtterance(text);
  line.lang = "zh-CN";
  line.rate = 0.88;
  speechSynthesis.speak(line);
}
function sound() {
  $("sound").textContent = game.sound ? "♪" : "♩";
  $("sound").setAttribute("aria-pressed", String(game.sound));
}
function board() {
  Kids.update(game.stars, key);
  $("stage").textContent =
    "第 " + (game.round + 1) + " / 5 题 · " + game.score + " 分";
  const pct = (game.round + Number(q.done)) * 20;
  $("bar").style.width = pct + "%";
  $("bar").parentElement?.setAttribute("aria-valuenow", String(game.round + Number(q.done)));
}
function generate() {
  stop();
  const max = limits[game.level];
  const mode = game.mode;
  let n = random(max) + 1;
  const fruit = ["🍎", "🍐", "🍊", "🍓", "🍌"];
  let icon = Kids.shuffle([
    "🐥",
    "🐸",
    "🐰",
    "🐼",
    "🐶",
    "🐱",
    "🌷",
    "🐢",
    ...fruit,
  ])[0];
  let items = Array(n).fill(icon);
  let title = "点一点，有几个" + icon + "？";
  if (mode === "feed") {
    icon = "🥕";
    n = Math.min(n, max - 1);
    items = Array(n + 1).fill("🥕");
    title = "给小兔喂 " + n + " 根胡萝卜";
  }
  if (mode === "drag") title = "把" + icon + "点或拖进篮子，数一数";
  if (mode === "sort") {
    const [a, b] = Kids.shuffle(fruit);
    icon = a;
    n = Math.min(n, max - 1);
    items = Kids.shuffle([
      ...Array(n).fill(a),
      ...Array(1 + random(Math.min(4, max - n))).fill(b),
    ]);
    title = "只数" + a + "，有几个？";
  } else if (mode === "more") {
    const fishMax = Math.min(max, 10);
    items = Kids.shuffle(range(fishMax)).slice(0, 2);
    n = Math.max(...items);
    title = "哪边的小鱼更多？";
  } else if (mode === "train") {
    const start = 1 + random(max - 2);
    items = [start, start + 1, start + 2];
    n = items[random(3)];
    title = "🚂 哪个数字不见了？";
  } else if (mode === "balloon") {
    n = Math.max(3, n);
    items = Kids.shuffle(range(n));
    title = "🎈 从 1 开始，按顺序点";
  }
  const count = [2, 2, 3, 4, 4][game.level];
  const choices = Kids.shuffle([
    n,
    ...Kids.shuffle(range(max).filter((v) => v !== n)).slice(0, count - 1),
  ]);
  game.question = {
    items,
    n,
    title,
    choices,
    icon,
    marked: [],
    errors: 0,
    done: false,
    help: false,
    wrong: [],
  };
  q = game.question;
  save();
  render();
}
function button(text, cls, click) {
  const el = document.createElement("button");
  el.className = cls;
  el.textContent = text;
  el.onclick = click;
  return el;
}
function render() {
  $("mode").value = game.mode;
  $("level").selectedIndex = game.level;
  sound();
  board();
  $("question").textContent = q.title;
  const area = $("objects");
  const mode = game.mode;
  const count = q.items.length;
  area.style.setProperty(
    "--cols",
    count <= 3 ? count : count <= 9 ? 3 : count <= 16 ? 4 : 5,
  );
  area.classList.toggle("dense", count > 9);
  area.replaceChildren();
  $("basket").hidden = !["drag", "feed"].includes(mode);
  $("tools").hidden =
    ["more", "train", "balloon", "feed"].includes(mode) || q.done;
  $("answers").replaceChildren();
  q.items.forEach((value, i) => {
    if (mode === "train") {
      const car = document.createElement("span");
      car.className = "car";
      car.textContent = value === q.n && !q.done ? "?" : value;
      area.append(car);
      return;
    }
    if (mode === "more") {
      const group = button("🐟".repeat(value), "group", () => answer(value));
      group.setAttribute("aria-label", i ? "右边" : "左边");
      showAnswer(group, value);
      area.append(group);
      return;
    }
    const el = button(value, "item", () => mark(i));
    if (mode === "balloon") el.classList.add("balloon");
    if (["drag", "feed"].includes(mode)) {
      el.classList.add("drag");
      el.onpointerdown = (e) => beginDrag(e, el, i);
      el.onclick = (e) => {
        if (!e.detail) mark(i);
      };
    }
    area.append(el);
  });
  if (!["balloon", "more", "feed"].includes(mode)) {
    for (const value of q.choices) {
      const btn = button(value, "answer", () => answer(value));
      showAnswer(btn, value);
      $("answers").append(btn);
    }
  }
  paint();
  $("next").hidden = !q.done;
  $("next").textContent = game.round === 4 ? "再玩一轮 →" : "下一题 →";
  $("feedback").textContent = q.done
    ? success()
    : q.errors
      ? "再试一次，你可以的！"
      : "";
}
function showAnswer(btn, value) {
  btn.disabled = q.done || q.wrong.includes(value);
  btn.classList.toggle("tried", q.wrong.includes(value));
  btn.classList.toggle("correct", q.done && value === q.n);
}
function paint() {
  if (game.mode === "more" || game.mode === "train") return;
  [...$("objects").children].forEach((el, i) => {
    const number = q.marked.indexOf(i) + 1;
    el.classList.toggle("counted", !!number);
    el.disabled = !!number || q.done;
    el.querySelector("b")?.remove();
    if (number && game.mode !== "balloon") {
      const badge = document.createElement("b");
      badge.textContent = number;
      el.append(badge);
    }
    if (["drag", "feed"].includes(game.mode))
      el.style.visibility = number ? "hidden" : "";
  });
  $("basket").textContent =
    game.mode === "feed"
      ? "🐰 已吃 " + q.marked.length + " 根"
      : "🧺 已放入 " + q.marked.length + " 个";
}
function beginDrag(event, el, index) {
  if (drag || guiding || q.done || event.button !== 0) return;
  event.preventDefault();
  el.setPointerCapture(event.pointerId);
  const box = el.getBoundingClientRect();
  const item = el.cloneNode(true);
  item.classList.add("moving");
  Object.assign(item.style, {
    position: "fixed",
    width: box.width + "px",
    height: box.height + "px",
    left: box.left + "px",
    top: box.top + "px",
  });
  document.body.append(item);
  el.style.opacity = "0.25";
  let moved = 0;
  drag = { item, id: event.pointerId };
  el.onpointermove = (e) => {
    if (drag?.id !== e.pointerId) return;
    const dx = e.clientX - event.clientX;
    const dy = e.clientY - event.clientY;
    moved = Math.max(moved, Math.hypot(dx, dy));
    item.style.transform = "translate(" + dx + "px," + dy + "px)";
  };
  el.onpointerup =
    el.onlostpointercapture =
    el.onpointercancel =
      (e) => {
        if (drag?.id !== e.pointerId) return;
        item.remove();
        el.style.opacity = "";
        drag = null;
        if (e.type !== "pointerup") return;
        const r = $("basket").getBoundingClientRect();
        const inBasket =
          e.clientX >= r.left - 16 &&
          e.clientX <= r.right + 16 &&
          e.clientY >= r.top - 16 &&
          e.clientY <= r.bottom + 16;
        if (inBasket || moved < 10) mark(index);
      };
}
function mark(i, auto = false) {
  if (q.done || drag || (guiding && !auto) || q.marked.includes(i)) return;
  const v = q.items[i];
  if (game.mode === "balloon") {
    if (v !== q.marked.length + 1) {
      q.help = true;
      $("feedback").textContent = "接下来找 " + (q.marked.length + 1);
      save();
      return;
    }
  } else if (v !== q.icon) {
    q.help = true;
    $("feedback").textContent = "找一找 " + q.icon + "，其他水果先不点。";
    save();
    return;
  }
  q.marked.push(i);
  paint();
  save();
  read(q.marked.length);
  $("feedback").textContent =
    game.mode === "feed"
      ? "还要喂 " + (q.n - q.marked.length) + " 根"
      : "数到 " + q.marked.length + " 啦";
  if (q.marked.length === q.n) {
    if (["balloon", "feed"].includes(game.mode)) answer(q.n);
    else {
      $("feedback").textContent = "数完啦，选一选对应的数字。";
    }
  }
}
function recount(auto) {
  if (q.done) return;
  stop();
  q.marked = [];
  paint();
  $("feedback").textContent = "我们从 1 开始数。";
  if (auto) {
    guiding = true;
    q.help = true;
    const order = q.items
      .map((v, i) => (v === q.icon ? i : -1))
      .filter((i) => i >= 0);
    function step() {
      mark(order.shift(), true);
      if (order.length) timer = setTimeout(step, 1050);
      else guiding = false;
    }
    step();
  }
  save();
}
function success() {
  if (game.round === 4 && game.auto && game.independent >= 4 && game.level < 4)
    return "⭐ 下一轮挑战 1 到 " + limits[game.level + 1] + "！";
  if (game.round === 4)
    return game.stars % 3 === 0
      ? "⭐ 得到一颗星！休息一下，看看远处吧。"
      : "⭐ 一轮完成，收下一颗星！";
  return q.help ? "继续尝试，你做到了！" : "答对啦！真棒！";
}
function answer(value) {
  if (q.done || guiding || drag || q.wrong.includes(value)) return;
  if (value !== q.n) {
    clearVoice();
    q.errors++;
    q.help = true;
    q.wrong.push(value);
    save();
    render();
    const hint =
      game.mode === "more"
        ? "看看另一边的小鱼。"
        : game.mode === "train"
          ? "从左到右挨个数一数。"
          : q.errors === 1
            ? "没关系，再数一遍吧。"
            : "看看有没有漏数或数了两次。";
    if (q.errors >= 3 && !$("tools").hidden) recount(true);
    else {
      $("feedback").textContent = hint;
      speak(hint);
    }
    return;
  }
  if (!["balloon", "feed"].includes(game.mode)) stop();
  q.done = true;
  game.stats[game.level][q.help ? 1 : 0]++;
  if (!q.help) game.independent = (game.independent || 0) + 1;
  game.score += 10 * (game.level + 1);
  if (game.round === 4) game.stars++;
  save();
  render();
  if (game.sound && (!playing || !["balloon", "feed"].includes(game.mode)))
    Kids.chime(game.round === 4);
  Kids.celebrate(game.round === 4 ? $("collection") : $("feedback"));
  if (!playing) speak(success());
}
$("mode").onchange = () => {
  game.mode = $("mode").value;
  switchGame();
};
$("level").onchange = () => {
  game.level = $("level").selectedIndex;
  game.auto = false;
  switchGame();
};
function switchGame() {
  if (q.done) {
    if (game.round === 4) {
      if (game.auto && game.independent >= 4 && game.level < 4) game.level++;
      game.independent = 0;
    }
    game.round = (game.round + 1) % 5;
  }
  generate();
}
$("next").onclick = () => {
  if (q.done) switchGame();
};
$("again").onclick = () => recount(false);
$("guide").onclick = () => recount(true);
$("sound").onclick = () => {
  game.sound = !game.sound;
  clearVoice();
  sound();
  save();
};
$("parent-open").onclick = () => {
  stop();
  $("report").replaceChildren(
    ...game.stats.map(([good, help], i) => {
      const row = document.createElement("tr");
      for (const value of ["1–" + limits[i], good, help])
        row.insertCell().textContent = value;
      return row;
    }),
  );
  $("summary").textContent =
    "完成 " + game.stars + " 轮 · " + game.score + " 分";
  $("auto").checked = game.auto;
  $("parent").showModal();
};
$("auto").onchange = () => {
  game.auto = $("auto").checked;
  save();
};
$("close").onclick = () => $("parent").close();
$("parent").onclose = () => ($("reset").textContent = "重置数数记录");
$("reset").onclick = () => {
  if ($("reset").textContent !== "确认重置") {
    $("reset").textContent = "确认重置";
    return;
  }
  game = fresh();
  $("parent").close();
  generate();
};
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    stop();
  } else board();
});
if (game.question) {
  q = game.question;
  render();
} else generate();
