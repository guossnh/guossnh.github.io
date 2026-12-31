const Kids = (() => {
  function read(key, fallback) {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? fallback;
    } catch {
      return fallback;
    }
  }
  function write(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      const note = document.getElementById("storage-note");
      if (note) note.textContent = "浏览器无法保存进度，仍可继续玩。";
    }
  }
  function shuffle(items) {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }
  const STAR_KEYS = ["hanzi-light-v1", "counting-v2", "feed-v1", "number-v1"];
  const STICKERS = Array.from("🐣🐰🐼🐳🦊🐯🐨🐙🦁🐬🦄🐲🦉🦒🐧🦕");
  const stars = document.getElementById("collection");
  let album = null;
  if (stars) {
    album = document.createElement("dialog");
    album.innerHTML =
      '<div class="dialog-heading"><h2>我的动物贴纸</h2><button class="icon-button" aria-label="关闭">×</button></div><p></p><div class="stickers"></div><p>在亲子游戏里每完成一轮就得到一颗星，所有亲子游戏的星星都可以一起收集贴纸。</p>';
    document.body.append(album);
    album.querySelector("button").onclick = () => album.close();
    album.addEventListener("click", (e) => {
      if (e.target === album) album.close();
    });
  }
  let total = 0;
  function update(count, ownKey) {
    const safeCount = Number.isSafeInteger(count) && count > 0 ? count : 0;
    const isOwnKey = STAR_KEYS.includes(ownKey);
    const otherKeys = isOwnKey
      ? STAR_KEYS.filter((k) => k !== ownKey)
      : ownKey
        ? [ownKey]
        : [];
    let sum = safeCount;
    for (const k of otherKeys) {
      const s = read(k, {})?.stars;
      if (Number.isSafeInteger(s) && s > 0) sum += s;
    }
    total = sum;
    if (stars) stars.textContent = "★ " + total;
  }
  if (stars && album) {
    stars.onclick = () => {
      album.querySelector("p").textContent = "一共收集了 " + total + " 颗星星";
      album.querySelector(".stickers").replaceChildren(
        ...STICKERS.map((animal, i) => {
          const cell = document.createElement("span");
          const goal = i * 2 + 1;
          const unlocked = total >= goal;
          cell.textContent = unlocked ? animal : goal + " ★";
          cell.classList.toggle("locked", !unlocked);
          if (unlocked) {
            cell.style.cursor = "pointer";
            cell.onclick = () => {
              celebrate(cell);
              chime(false);
            };
          }
          return cell;
        }),
      );
      album.showModal();
    };
  }
  function celebrate(el = stars) {
    if (!el) return;
    el.classList.remove("celebrate");
    void el.offsetWidth;
    el.classList.add("celebrate");
  }
  let audio;
  function playChimeNotes(star) {
    const notes = star ? [523, 659, 784, 1047] : [659, 880];
    notes.forEach((frequency, i) => {
      const osc = audio.createOscillator(),
        volume = audio.createGain();
      const start = audio.currentTime + i * 0.08;
      osc.frequency.value = frequency;
      volume.gain.setValueAtTime(0, start);
      volume.gain.linearRampToValueAtTime(0.048, start + 0.01);
      volume.gain.exponentialRampToValueAtTime(0.0001, start + 0.24);
      osc.connect(volume).connect(audio.destination);
      osc.start(start);
      osc.stop(start + 0.25);
    });
  }
  function chime(star) {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return;
    try {
      audio ??= new Context();
      if (audio.state === "suspended") {
        audio.resume().then(() => playChimeNotes(star)).catch(() => {});
      } else {
        playChimeNotes(star);
      }
    } catch {}
  }
  return { read, write, shuffle, update, celebrate, chime };
})();
