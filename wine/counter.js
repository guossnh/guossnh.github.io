"use strict";
const $ = (id) => document.getElementById(id);
const storageKey = "drinkTracker_data";
const defaults = [
  "老大",
  "老二",
  "老三",
  "老四",
  "老五",
  "老六",
  "老七",
  "老八",
  "老九",
  "老十",
];
const options = {
  layout: "auto",
  night: "auto",
  sound: true,
  vibration: true,
  reminder: "0",
  qr: true,
  theme: "simple",
};
let players = [],
  historyEntries = [],
  favorites = [],
  started = null,
  paused = false,
  party = "";
const integer = (value) =>
  Number.isFinite(+value) ? Math.max(0, Math.floor(+value)) : 0;
function player(data = {}) {
  return {
    id: data.id ?? crypto.randomUUID?.() ?? String(Date.now() + Math.random()),
    name: String(data.name || "无名酒友"),
    title: String(data.title || ""),
    away: !!data.away,
    currentDrinks: integer(data.currentDrinks ?? data.drinkCount ?? 0),
    completedCups: integer(data.completedCups ?? 0),
  };
}
function warning(text) {
  $("warning").textContent = text;
  $("warning").hidden = false;
}
function load() {
  try {
    const data = JSON.parse(localStorage.getItem(storageKey));
    if (!data) return;
    players = data.players.map(player);
    const ids = new Set();
    for (const p of players) {
      if (ids.has(p.id)) p.id = player().id;
      ids.add(p.id);
    }
    historyEntries = (data.history || [])
      .filter((e) => Array.isArray(e.players) && e.players.length)
      .slice(-100)
      .map((e) => ({ ...e, players: e.players.map(player) }));
    Object.assign(options, data.options);
    favorites = data.favorites || [];
    started = data.started || null;
    party = data.party || "";
    paused = !!data.paused;
  } catch {
    warning("无法读取完整记录，请先检查页面数据。");
  }
}
function save() {
  try {
    localStorage.setItem(
      storageKey,
      JSON.stringify({
        players,
        history: historyEntries,
        options,
        favorites,
        started,
        party,
        paused,
        timestamp: Date.now(),
      }),
    );
  } catch {
    warning("当前浏览器无法保存，刷新前请导出本场记录。");
  }
}
function record(actionText, p, kind = "count") {
  historyEntries.push({
    actionText,
    kind,
    at: Date.now(),
    person: p?.id,
    started,
    party,
    players: players.map((v) => ({ ...v })),
  });
  if (historyEntries.length > 100) historyEntries.shift();
}
function undo() {
  if (paused || !historyEntries.length) return;
  const event = historyEntries.pop();
  const before = new Map(event.players.map((p) => [p.id, p]));
  // Keep edits and seating made since the count. Restore only removed participants.
  players = players
    .filter((p) => before.has(p.id))
    .map((p) => ({
      ...p,
      completedCups: before.get(p.id).completedCups,
      currentDrinks: before.get(p.id).currentDrinks,
    }));
  event.players.forEach((p, i) => {
    if (!players.some((v) => v.id === p.id)) players.splice(i, 0, p);
  });
  if ("started" in event) started = event.started;
  if (event.kind === "reset") party = event.party;
  render();
  save();
  feedback("undo");
  toast("已撤销 · " + event.actionText, "undo");
}
function compare(a, b) {
  return b.completedCups - a.completedCups || b.currentDrinks - a.currentDrinks;
}
function ranking() {
  const sorted = [...players].sort(compare);
  let rank = 0;
  return sorted.map((p, i) => {
    if (i === 0 || compare(p, sorted[i - 1])) rank = i + 1;
    return { ...p, rank: p.completedCups || p.currentDrinks ? rank : null };
  });
}
function score(p) {
  return p.completedCups + "杯 + " + p.currentDrinks + "个酒";
}
function count(p, settle) {
  if (paused || p.away || !players.includes(p)) return;
  if (
    settle &&
    (!p.currentDrinks ||
      (p.currentDrinks <= 2 &&
        !confirm(
          p.name + " 当前只有 " + p.currentDrinks + " 个酒，确定成杯吗？",
        )))
  )
    return;
  const oldRank = ranking().find((v) => v.id === p.id).rank;
  record(
    p.name + (settle ? " 成杯（" + p.currentDrinks + " 个酒）" : " +1"),
    p,
  );
  if (!started) started = Date.now();
  if (settle) {
    p.completedCups++;
    p.currentDrinks = 0;
  } else p.currentDrinks++;
  save();
  feedback(settle ? "settle" : "increase");
  const card = $("playersContainer").children[players.indexOf(p)];
  updateCard(card, p);
  stats();
  triggerActionFeedback(
    p.id,
    settle ? "settle" : "increase",
    settle ? "成杯" : "+1",
  );
  const current = ranking();
  const rank = current.find((v) => v.id === p.id).rank;
  if (oldRank && rank < oldRank) {
    const tied = current.filter((v) => v.rank === rank).length > 1;
    toast(p.name + " · " + (tied ? "并列" : "") + "第 " + rank + " 名", "rank");
  } else if (settle) toast(p.name + " 成杯", "settle");
}
let audioContext;
function feedback(type) {
  if (options.vibration && navigator.vibrate) {
    try {
      navigator.vibrate(
        type === "settle" ? [22, 45, 22] : type === "undo" ? 35 : 12,
      );
    } catch {}
  }
  if (!options.sound) return;
  try {
    // 复用音频上下文，避免酒桌上连续点击时声音被削弱或延迟
    if (!audioContext) {
      audioContext = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioContext.state === "suspended")
      audioContext.resume().catch(() => {});

    // 创建振荡器
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();

    // 连接节点
    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);

    if (type === "increase") {
      // 增加酒：更响亮的上升音调，适合嘈杂环境
      oscillator.frequency.setValueAtTime(523.25, audioContext.currentTime); // C5
      oscillator.frequency.exponentialRampToValueAtTime(
        783.99,
        audioContext.currentTime + 0.12,
      ); // G5
      gainNode.gain.setValueAtTime(0.28, audioContext.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(
        0.01,
        audioContext.currentTime + 0.32,
      );
    } else if (type === "settle") {
      // 成杯：双段确认音，和普通 +1 区分开
      oscillator.frequency.setValueAtTime(659.25, audioContext.currentTime); // E5
      oscillator.frequency.setValueAtTime(
        880.0,
        audioContext.currentTime + 0.09,
      ); // A5
      gainNode.gain.setValueAtTime(0.28, audioContext.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(
        0.01,
        audioContext.currentTime + 0.38,
      );
    } else if (type === "undo") {
      // 撤销：下降音，提醒这是回退动作
      oscillator.frequency.setValueAtTime(783.99, audioContext.currentTime); // G5
      oscillator.frequency.exponentialRampToValueAtTime(
        392.0,
        audioContext.currentTime + 0.16,
      ); // G4
      gainNode.gain.setValueAtTime(0.24, audioContext.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(
        0.01,
        audioContext.currentTime + 0.3,
      );
    }

    // 设置波形类型
    oscillator.type = "sine";

    // 播放音效
    oscillator.start(audioContext.currentTime);
    oscillator.stop(audioContext.currentTime + 0.4);
  } catch (error) {
    // 如果音频API不支持，静默失败
    console.log("音效播放失败:", error);
  }
}

function triggerActionFeedback(playerId, type, label) {
  const card = Array.from($("playersContainer").children).find(
    (el) => el.dataset.playerId === String(playerId),
  );
  if (!card) return;

  const countElement = card.querySelector(".drink-count");
  const cupBadge = card.querySelector(".cup-badge");
  const flashClass = type === "settle" ? "settle-flash" : "increase-flash";
  const floating = document.createElement("span");

  card.classList.remove("action-pop", "increase-flash", "settle-flash");
  if (countElement) countElement.classList.remove("count-pop");
  if (cupBadge) cupBadge.classList.remove("badge-pop");
  void card.offsetWidth;

  card.classList.add("action-pop", flashClass);
  if (countElement) countElement.classList.add("count-pop");
  if (type === "settle" && cupBadge) cupBadge.classList.add("badge-pop");

  floating.className = `floating-hit${type === "settle" ? " settle" : ""}`;
  floating.textContent = label;
  card.appendChild(floating);

  setTimeout(() => {
    floating.remove();
    card.classList.remove("action-pop", flashClass);
    if (countElement) countElement.classList.remove("count-pop");
    if (cupBadge) cupBadge.classList.remove("badge-pop");
  }, 760);
}

function toast(message, type = "") {
  document.querySelectorAll(".hype-toast").forEach((toast) => toast.remove());
  const toast = document.createElement("div");
  toast.className = `hype-toast${type ? ` ${type}` : ""}`;
  toast.textContent = message;
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 1250);
}

function element(tag, cls, text) {
  const node = document.createElement(tag);
  node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}
function button(label, fn, cls = "") {
  const node = element("button", cls, label);
  node.onclick = fn;
  return node;
}
function updateCard(card, p) {
  card.querySelector(".drink-count").textContent = p.currentDrinks;
  card.querySelector(".cup-badge").textContent = "🍷×" + p.completedCups;
  card.querySelector(".settle-cup-btn").disabled =
    paused || p.away || !p.currentDrinks;
  card.querySelector(".increase").disabled = paused || p.away;
}
const systemDark = matchMedia("(prefers-color-scheme: dark)");
function applyAppearance() {
  const dark = options.night === "dark" || (options.night === "auto" && systemDark.matches);
  document.documentElement.classList.toggle("dark", dark);
  document.documentElement.style.colorScheme = dark ? "dark" : "light";
  document.querySelector('meta[name="theme-color"]').content = dark ? "#111317" : "#f2f2f7";
}
systemDark.addEventListener("change", applyAppearance);
window.addEventListener("pageshow", applyAppearance);

function render() {
  applyAppearance();
  document.body.classList.toggle(
    "compact",
    options.layout === "compact" ||
      (options.layout === "auto" && players.length >= 7),
  );
  $("pause").textContent = paused ? "继续" : "暂停";
  $("pause").setAttribute("aria-pressed", paused);
  $("playersContainer").replaceChildren(
    ...players.map((p) => {
      const card = element("article", "player-card");
      card.dataset.playerId = p.id;
      card.innerHTML =
        '<div class="player-content"><div class="player-main"><span class="player-name"></span><span class="cup-badge"></span><span class="current-drink"><span class="drink-count"></span><span class="drink-unit">个酒</span></span></div><div class="drink-buttons"></div></div>';
      const name = card.querySelector(".player-name");
      name.textContent = (p.away ? "已离场 · " : "") + p.name;
      name.title = name.textContent;
      card.querySelector(".drink-buttons").append(
        button("成杯", () => count(p, true), "settle-cup-btn"),
        button("+1", () => count(p, false), "drink-btn increase"),
      );
      updateCard(card, p);
      return card;
    }),
  );
  stats();
}
function stats() {
  $("playerCount").textContent = players.length;
  $("undoBtn").disabled = paused || !historyEntries.length;
  const list = ranking();
  const leaders = list.filter((p) => p.rank === 1);
  const totals = [
    ["已结算杯数", players.reduce((n, p) => n + p.completedCups, 0) + " 杯"],
    ["当前个酒", players.reduce((n, p) => n + p.currentDrinks, 0) + " 个酒"],
    [
      "在场人数",
      players.filter((p) => !p.away).length + " / " + players.length + " 人",
    ],
    [
      leaders.length > 1 ? "并列第一" : "当前第一",
      leaders.map((p) => p.name).join("、") || "暂无排名",
    ],
  ];
  $("statsContainer").replaceChildren(
    ...totals.map(([label, value]) => {
      const item = element("div", "stat-item");
      item.append(
        element("div", "stat-label", label),
        element("div", "stat-value", value),
      );
      return item;
    }),
  );
}
function add(name) {
  const p = player({
    name: name || defaults[players.length] || "酒友" + (players.length + 1),
  });
  record("增加酒友 · " + p.name, p, "add");
  players.push(p);
  refreshSettings();
}
function remove(p) {
  if (
    players.length === 1 ||
    !confirm("移除 " + p.name + " 和本场计数？可用全场撤销恢复。")
  )
    return;
  record("移除酒友 · " + p.name, p, "remove");
  players.splice(players.indexOf(p), 1);
  refreshSettings();
}
function refreshSettings() {
  render();
  save();
  $("nameEditList").replaceChildren(
    ...players.map((p, index) => {
      const row = element("div", "person");
      const handle = button("☰", () => {}, "handle");
      handle.setAttribute("aria-label", "调整座位，方向键上下移动");
      function move(to) {
        if (to < 0 || to >= players.length || to === index) return;
        players.splice(index, 1);
        players.splice(to, 0, p);
        refreshSettings();
        $("nameEditList").children[to].firstChild.focus({
          preventScroll: true,
        });
      }
      handle.onkeydown = (e) => {
        if (e.key === "ArrowUp" || e.key === "ArrowDown") {
          e.preventDefault();
          move(index + (e.key === "ArrowUp" ? -1 : 1));
        }
      };
      let destination = index;
      handle.onpointerdown = (e) => {
        handle.setPointerCapture(e.pointerId);
        destination = index;
      };
      handle.onpointermove = (e) => {
        if (!handle.hasPointerCapture(e.pointerId)) return;
        const modal = $("settingsModal"),
          bounds = modal.getBoundingClientRect();
        if (e.clientY < bounds.top + 85) modal.scrollTop -= 10;
        if (e.clientY > bounds.bottom - 45) modal.scrollTop += 10;
        const target = document
          .elementFromPoint(e.clientX, e.clientY)
          ?.closest("#nameEditList .person");
        if (!target) return;
        destination = [...$("nameEditList").children].indexOf(target);
        for (const r of $("nameEditList").children)
          r.classList.toggle("over", r === target);
      };
      handle.onlostpointercapture = () =>
        document
          .querySelectorAll(".over")
          .forEach((r) => r.classList.remove("over"));
      handle.onpointerup = () => move(destination);
      const input = element("input", "");
      input.value = p.name;
      input.maxLength = 20;
      input.setAttribute("aria-label", "座位 " + (index + 1) + " 姓名");
      input.onchange = () => {
        p.name = input.value.trim() || "无名酒友";
        input.value = p.name;
        render();
        save();
        renderTitles();
      };
      const del = button("移除", () => remove(p), "danger");
      del.disabled = players.length < 2;
      row.append(
        handle,
        input,
        button(p.away ? "回场" : "离场", () => {
          p.away = !p.away;
          refreshSettings();
        }),
        del,
      );
      return row;
    }),
  );
  renderTitles();
  renderFavorites();
}
function renderTitles() {
  $("titles").replaceChildren(
    ...players.map((p) => {
      const row = element("label", "person", p.name);
      const input = element("input", "");
      input.maxLength = 10;
      input.placeholder = "自定义称号";
      input.value = p.title;
      input.onchange = () => {
        p.title = input.value.trim();
        save();
      };
      row.append(input);
      return row;
    }),
  );
}
function renderFavorites() {
  $("favorites").replaceChildren(
    ...favorites.map((name) => {
      const row = element("div", "favorite");
      const present = players.some((p) => p.name === name);
      const join = button(present ? "已加入" : "加入", () => add(name));
      join.disabled = present;
      row.append(
        element("span", "", name),
        join,
        button("忘记", () => {
          favorites = favorites.filter((v) => v !== name);
          save();
          renderFavorites();
        }),
      );
      return row;
    }),
  );
}
$("remember").onclick = () => {
  favorites = [...new Set([...favorites, ...players.map((p) => p.name)])];
  save();
  renderFavorites();
};
$("add").onclick = () => {
  add();
  $("nameEditList").lastChild.querySelector("input").select();
};
$("reset").onclick = () => {
  if (!confirm("清空本场计数和流水，保留名单和设置？可用全场撤销恢复。"))
    return;
  record("重置本场", null, "reset");
  started = null;
  party = "";
  paused = false;
  players.forEach((p) => {
    p.completedCups = p.currentDrinks = 0;
  });
  $("settingsModal").close();
  save();
  render();
};
$("pause").onclick = () => {
  paused = !paused;
  save();
  render();
};
$("undoBtn").onclick = undo;
$("settings").onclick = () => {
  refreshSettings();
  $("settingsModal").showModal();
};
document
  .querySelectorAll("[data-close]")
  .forEach((b) => (b.onclick = () => b.closest("dialog").close()));
function events() {
  let lastReset = historyEntries.length - 1;
  while (
    lastReset >= 0 &&
    historyEntries[lastReset].kind !== "reset" &&
    historyEntries[lastReset].actionText !== "重置记录"
  )
    lastReset--;
  return historyEntries.slice(lastReset + 1).reverse();
}
function filtered() {
  return events().filter(
    (e) => !$("filter").value || String(e.person) === $("filter").value,
  );
}
function showEvents() {
  const rows = filtered().map((e) => {
    const row = element("li", "");
    row.append(
      element(
        "time",
        "",
        e.at
          ? new Date(e.at).toLocaleTimeString("zh-CN", { hour12: false })
          : "时间未知",
      ),
      element("span", "", e.actionText),
    );
    return row;
  });
  $("events").replaceChildren(
    ...(rows.length ? rows : [element("li", "", "暂无操作")]),
  );
}
$("ledgerBtn").onclick = () => {
  const people = new Map(players.map((p) => [p.id, p.name]));
  for (const e of events()) {
    if (e.person != null && !people.has(e.person))
      people.set(
        e.person,
        e.players.find((p) => p.id === e.person)?.name || "已移除",
      );
  }
  $("filter").replaceChildren(
    new Option("全部酒友", ""),
    ...[...people].map(([id, name]) => new Option(name, id)),
  );
  showEvents();
  $("ledger").showModal();
};
$("filter").onchange = showEvents;
$("export").onclick = () => {
  const rows = [["酒友", "杯数", "当前个酒", "状态"]];
  for (const p of players)
    if (!$("filter").value || String(p.id) === $("filter").value)
      rows.push([
        p.name,
        p.completedCups,
        p.currentDrinks,
        p.away ? "已离场" : "在场",
      ]);
  rows.push([], ["时间", "操作"]);
  for (const e of filtered())
    rows.push([
      e.at ? new Date(e.at).toLocaleString("zh-CN") : "时间未知",
      e.actionText,
    ]);
  const quote = (v) =>
    '"' +
    String(v)
      .replace(/^(?=\s*[=+@-])/, "'")
      .replaceAll('"', '""') +
    '"';
  const csv = rows.map((row) => row.map(quote).join(",")).join("\r\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }),
  );
  link.download = "本场记录.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
};
const code = new Image();
code.onload = () => {
  if ($("share").open) drawPoster();
};
code.onerror = () => {
  $("qr").disabled = true;
  $("qr").checked = false;
};
code.src = "qrcode.png";
function drawPoster() {
  const list = ranking(),
    fun = options.theme === "fun";
  const hasQR = options.qr && code.naturalWidth > 0;
  const canvas = document.createElement("canvas");
  const h = 202 + list.length * 62 + (hasQR ? 132 : 0);
  canvas.width = 800;
  canvas.height = h * 2;
  const ctx = canvas.getContext("2d");
  ctx.scale(2, 2);
  const bg = ctx.createLinearGradient(0, 0, 400, h);
  bg.addColorStop(0, fun ? "#402872" : "#102836");
  bg.addColorStop(1, fun ? "#933c59" : "#1c4447");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 400, h);
  function text(str, x, y, size, align = "left", color = "#fff", width = 350) {
    ctx.fillStyle = color;
    ctx.font = "600 " + size + "px sans-serif";
    ctx.textAlign = align;
    ctx.fillText(str, x, y, width);
  }
  const now = new Date();
  const minutes = started
    ? Math.max(0, Math.floor((now - started) / 60000))
    : null;
  text(
    party.trim() || (fun ? "🍻 今晚小聚" : "本场记录"),
    200,
    46,
    26,
    "center",
  );
  text(
    now.toLocaleDateString("zh-CN") +
      "   ·   " +
      list.length +
      " 人" +
      (minutes === null ? "" : "   ·   " + minutes + " 分钟"),
    200,
    76,
    14,
    "center",
    "#d4e5e3",
  );
  const leaders = list.filter((p) => p.rank === 1);
  text(
    !leaders.length
      ? "暂无排名"
      : leaders.length > 1
        ? "并列第一 · " + leaders.length + " 人"
        : "本场排名",
    24,
    111,
    14,
    "left",
    "#ffe4a0",
  );
  for (const [i, p] of list.entries()) {
    const y = 126 + i * 62;
    ctx.fillStyle = "#ffffff14";
    ctx.fillRect(18, y, 364, 56);
    const medal =
      fun && p.rank && p.rank <= 3
        ? ["🥇", "🥈", "🥉"][p.rank - 1]
        : p.rank || "—";
    text(medal, 42, y + 35, 18, "center", "#ffdd9b");
    const title =
      p.title ||
      (fun
        ? p.rank === 1
          ? leaders.length > 1
            ? "并列第一"
            : "本场第一"
          : p.rank
            ? "欢聚一席"
            : "滴酒不沾"
        : "");
    text(p.name, 68, y + (title ? 23 : 34), 17, "left", "#fff", 150);
    if (title) text(title, 68, y + 43, 12, "left", "#ffdfaa", 150);
    text(score(p), 367, y + 34, 16, "right", "#fff", 140);
  }
  const bottom = 126 + list.length * 62;
  const sum = (key) => players.reduce((n, p) => n + p[key], 0);
  text(
    "合计  " + sum("completedCups") + " 杯 + " + sum("currentDrinks") + " 个酒",
    200,
    bottom + 38,
    17,
    "center",
  );
  if (hasQR) {
    ctx.fillStyle = "white";
    ctx.fillRect(146, bottom + 58, 108, 108);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(code, 150, bottom + 62, 100, 100);
    text("扫码打开计数器", 200, bottom + 186, 12, "center");
  }
  try {
    $("download").href = $("poster").src = canvas.toDataURL("image/png");
  } catch (error) {
    if (!hasQR) throw error;
    options.qr = false;
    $("qr").checked = false;
    drawPoster();
  }
}
$("shareBtn").onclick = () => {
  $("party").value = party;
  drawPoster();
  $("share").showModal();
};
$("party").oninput = () => {
  party = $("party").value;
  save();
  drawPoster();
};
let lock = null;
async function wake() {
  const input = $("keepScreenOn");
  if (!input.checked) {
    await lock?.release();
    return;
  }
  if (document.hidden || lock) return;
  try {
    const token = await navigator.wakeLock.request("screen");
    if (!input.checked) {
      await token.release();
      return;
    }
    lock = token;
    token.addEventListener("release", () => {
      if (lock === token) lock = null;
    });
  } catch {
    input.checked = false;
    alert("浏览器暂时无法保持屏幕常亮。");
  }
}
let nextReminder;
function schedule() {
  nextReminder = Number(options.reminder)
    ? Date.now() + Number(options.reminder) * 60000
    : Infinity;
}
function remind() {
  if (
    !document.hidden &&
    !paused &&
    Date.now() >= nextReminder &&
    !document.querySelector("dialog[open]")
  ) {
    $("water").showModal();
    schedule();
  }
}
load();
// The former checkbox stored false even when the user never changed it.
if (typeof options.night === "boolean") options.night = options.night ? "dark" : "auto";
if (!players.length)
  players = defaults.slice(0, 5).map((name) => player({ name }));
for (const key of Object.keys(options)) {
  const input = $(key);
  if (!input) continue;
  const prop = input.type === "checkbox" ? "checked" : "value";
  input[prop] = options[key];
  input.onchange = () => {
    options[key] = input[prop];
    save();
    if (key === "reminder") schedule();
    if (key === "theme" || key === "qr") drawPoster();
    else render();
    if (key === "vibration" && options.vibration) navigator.vibrate?.(25);
  };
}
$("vibrationRow").hidden = !navigator.vibrate;
$("keepScreenOn").disabled = !navigator.wakeLock;
$("keepScreenOn").onchange = wake;
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) {
    wake();
    remind();
  }
});
schedule();
setInterval(remind, 10000);
render();
