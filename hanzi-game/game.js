(() => {
  "use strict";
  const words = window.HANZI_WORDS;
  const lines = window.HANZI_SPEECH;
  const $ = (id) => document.getElementById(id);
  const key = "hanzi-light-v1";
  let saved = { stars: 0, words: {} };
  try {
    const value = JSON.parse(localStorage.getItem(key));
    if (
      value &&
      Number.isSafeInteger(value.stars) &&
      value.stars >= 0 &&
      value.words &&
      typeof value.words === "object" &&
      !Array.isArray(value.words)
    )
      saved = value;
  } catch (_) {
    /* Learning remains available when storage is blocked. */
  }
  let sound = saved.sound !== false,
    phase = "welcome",
    batch = [],
    queue = [],
    lesson = 0,
    round = 0,
    answered = false,
    target;
  let tried = [],
    mode = "listen";
  const byId = new Map(words.map((word) => [word.id, word]));
  const shuffle = Kids.shuffle;
  const stars = () => Kids.update(saved.stars, key);
  let spokenAudio = null,
    speechVersion = 0,
    speechBusy = false,
    speechTimeout;
  function persist() {
    try {
      localStorage.setItem(key, JSON.stringify(saved));
    } catch (_) {
      $("storage-note").textContent =
        "当前浏览器无法保存记录，仍然可以继续玩。";
    }
  }
  function stopSpeech() {
    speechVersion++;
    clearTimeout(speechTimeout);
    if (spokenAudio) {
      spokenAudio.pause();
      spokenAudio.removeAttribute("src");
      spokenAudio.load();
      spokenAudio = null;
    }
    setSpeechBusy(false);
  }
  function setSpeechBusy(busy) {
    speechBusy = busy;
    $("choices").setAttribute("aria-busy", String(busy));
  }
  function speak(text) {
    stopSpeech();
    const version = speechVersion;
    if (!sound) return;
    const source = (window.HANZI_AUDIO || {})[text];
    if (!source) {
      audioFallback();
      return;
    }
    const clip = new Audio(source);
    spokenAudio = clip;
    setSpeechBusy(true);
    const failed = () => {
      if (version !== speechVersion) return;
      stopSpeech();
      audioFallback();
    };
    // A failed or stalled request must not leave the child stuck on a locked screen.
    speechTimeout = setTimeout(failed, 6500);
    clip.addEventListener(
      "ended",
      () => {
        if (version !== speechVersion) return;
        clearTimeout(speechTimeout);
        setSpeechBusy(false);
      },
      { once: true },
    );
    clip.addEventListener("error", failed, { once: true });
    clip.addEventListener(
      "playing",
      () => {
        if (version !== speechVersion) return;
        $("audio-note").hidden = true;
        clearTimeout(speechTimeout);
        speechTimeout = setTimeout(
          failed,
          (Number.isFinite(clip.duration) ? clip.duration + 10 : 30) * 1000,
        );
      },
      { once: true },
    );
    clip.play().catch(failed);
  }
  function audioFallback() {
    if (phase === "quiz" && target) {
      $("audio-note").hidden = false;
      $("audio-note").textContent =
        `请家长读：找一找，${target.phrase}的“${target.id}”。`;
    }
  }
  function record(word) {
    const item = saved.words[word.id];
    return item &&
      Number.isFinite(item.correct) &&
      Number.isFinite(item.misses) &&
      Number.isFinite(item.seen)
      ? item
      : { correct: 0, misses: 0, seen: 0 };
  }
  function status(word) {
    const item = record(word);
    if (!item.seen) return "未练习";
    if ((item.streak ?? (item.misses ? 0 : item.correct)) >= 3) return "已熟悉";
    return "待复习";
  }
  function priority(word) {
    const item = record(word);
    const age = saved.stars - (item.last ?? 0);
    return (
      Math.min(10, age) +
      (item.misses / Math.max(1, item.seen)) * 4 -
      (item.streak || 0) * 0.5 +
      (item.retry ? 4 : 0)
    );
  }
  function reviewList() {
    return shuffle(words.filter((w) => record(w).seen)).sort(
      (a, b) => priority(b) - priority(a),
    );
  }
  function checkpoint() {
    saved.active = {
      batch: batch.map((w) => w.id),
      queue: queue.map((w) => w.id),
      lesson,
      round,
      tried,
      mode,
    };
    persist();
  }
  function newBatch(review = false, includeFirst = false) {
    mode = $("mode").value;
    const old = reviewList();
    const unseen = words.filter((w) => !record(w).seen);
    const fresh = shuffle(unseen);
    let picks = review ? old.slice(0, 3) : fresh.slice(0, 2);
    if (includeFirst && !review && !record(words[0]).seen && !picks.includes(words[0])) {
      picks = [words[0], ...picks.slice(0, 1)];
    }
    for (const word of [...old, ...fresh]) {
      if (picks.length === 3) break;
      if (!picks.includes(word)) picks.push(word);
    }
    batch = includeFirst && picks.includes(words[0])
      ? [words[0], ...shuffle(picks.filter((w) => w !== words[0]))]
      : shuffle(picks);
    lesson = round = 0;
    tried = [];
    queue = [];
    for (let i = 0; i < 2; i++) {
      const part = shuffle(batch);
      if (queue.at(-1) === part[0]) part.push(part.shift());
      queue.push(...part);
    }
    checkpoint();
    resume();
  }
  function progress() {
    stars();
    $("progress").setAttribute("aria-valuenow", round);
    $("progress").firstElementChild.style.width = (round / 6) * 100 + "%";
  }
  function resume() {
    $("modes").hidden = true;
    $("finish").hidden = true;
    $("next").hidden = false;
    progress();
    if (lesson < 3) showLesson();
    else if (round === 6) finish();
    else ask();
  }
  function showLesson() {
    phase = "learn";
    target = batch[lesson];
    answered = false;
    $("learn").hidden = false;
    $("quiz").hidden = true;
    $("stage").textContent = "认识朋友 · " + (lesson + 1) + " / 3";
    $("eyebrow").textContent =
      record(target).seen || target.familiar
        ? "老朋友，再见面"
        : "看一看，听一听";
    $("heading").textContent = "认识一个字朋友";
    $("subtitle").textContent = "点大字，可以再听一遍。";
    $("big-word").textContent = target.id;
    $("picture").textContent = target.picture;
    $("phrase").textContent = target.phrase;
    $("sentence").textContent = target.sentence;
    $("word-button").setAttribute("aria-label", "听" + target.id);
    $("feedback").textContent = "你也可以跟着念一念。";
    $("next").textContent = lesson < 2 ? "认识下一个 →" : "来找找它们 →";
    speak(lines.lesson(target));
  }
  function ask() {
    phase = "quiz";
    target = queue[round];
    answered = false;
    $("learn").hidden = true;
    $("quiz").hidden = false;
    $("next").hidden = true;
    const label = $("mode").selectedOptions[0].text;
    $("stage").textContent = label + " · " + (round + 1) + " / 6";
    $("eyebrow").textContent = "第 " + (round + 1) + " 题";
    $("heading").textContent = {
      listen: "哪个是刚才听到的字？",
      picture: "图片对应哪个字？",
      phrase: "哪个字能补全词语？",
    }[mode];
    $("subtitle").textContent =
      mode === "listen" ? "认真听，慢慢找。" : "想一想，也可以听一听。";
    $("reward").textContent = "";
    $("audio-note").hidden = true;
    $("clue").hidden = mode === "listen";
    $("clue").textContent =
      mode === "picture"
        ? target.picture
        : target.picture + " " + target.phrase.replaceAll(target.id, "□");
    $("choices").replaceChildren(
      ...shuffle(batch).map((word) => {
        const button = document.createElement("button");
        button.className = "choice";
        button.textContent = word.id;
        button.onclick = () => choose(word, button);
        return button;
      }),
    );
    hint();
    if (
      mode === "listen" ||
      (mode === "picture" &&
        batch.some((w) => w !== target && w.picture === target.picture))
    )
      prompt();
  }
  function hint() {
    for (const button of $("choices").children) {
      button.disabled = tried.includes(button.textContent);
      button.classList.toggle("tried", button.disabled);
      button.classList.toggle(
        "hint",
        tried.length >= 2 && button.textContent === target.id,
      );
    }
    $("feedback").textContent = [
      "相信自己，试试看。",
      "看看图片，再试一次。",
      "找一找金色边框里的字。",
    ][Math.min(tried.length, 2)];
    if (tried.length) $("reward").textContent = target.picture;
  }
  function prompt() {
    if (answered) return;
    if (!sound) audioFallback();
    else speak(lines.prompt(target));
  }
  function choose(word, button) {
    if (answered || button.disabled) return;
    if (word !== target) {
      tried.push(word.id);
      hint();
      checkpoint();
      speak(lines.retry(target));
      return;
    }
    answered = true;
    button.classList.add("correct");
    for (const el of $("choices").children) el.disabled = true;
    const item = record(target);
    item.seen++;
    item.last = saved.stars;
    item.retry = tried.length > 0;
    if (item.retry) {
      item.misses++;
      item.streak = 0;
    } else {
      item.streak = (item.streak ?? (item.misses ? 0 : item.correct)) + 1;
      item.correct++;
    }
    saved.words[target.id] = item;
    const praise = item.retry
      ? lines.retryPraise
      : lines.praise[round % lines.praise.length];
    $("feedback").textContent = praise;
    $("reward").textContent = target.picture;
    Kids.celebrate($("reward"));
    $("subtitle").textContent = target.id + "，" + target.phrase + "。";
    if (sound) {
      Kids.chime(round === 5);
      setTimeout(() => {
        if (answered && phase === "quiz") speak(praise);
      }, 280);
    }
    round++;
    tried = [];
    if (round === 6) {
      saved.stars++;
      Kids.celebrate();
    }
    checkpoint();
    progress();
    $("next").hidden = false;
    $("next").textContent = round === 6 ? "收下小星星 →" : "继续找一找 →";
  }
  function finish() {
    phase = "finish";
    delete saved.active;
    persist();
    $("quiz").hidden = true;
    $("learn").hidden = true;
    $("finish").hidden = false;
    $("modes").hidden = false;
    $("stage").textContent = "这一轮，完成啦";
    $("eyebrow").textContent = "收集到一颗星星";
    $("heading").textContent = "今天又进步了一点点";
    $("subtitle").textContent = "这轮认识的字朋友";
    $("finish-words").textContent = batch.map((w) => w.id).join(" ");
    $("feedback").textContent = "休息一下，看看远处吧。";
    $("next").textContent = "再认识三个字 →";
    speak(lines.finish);
  }
  $("next").onclick = () => {
    stopSpeech();
    if (phase === "welcome") newBatch(false, true);
    else if (phase === "finish") newBatch();
    else if (phase === "resume") resume();
    else if (phase === "learn") {
      lesson++;
      checkpoint();
      resume();
    } else if (answered) resume();
  };
  $("listen").onclick = prompt;
  $("word-button").onclick = () => {
    speak(lines.lesson(target || words[0]));
  };
  function updateSound() {
    $("sound").textContent = sound ? "♪" : "♩";
    $("sound").setAttribute("aria-pressed", sound);
    $("sound").title = sound ? "关闭声音" : "打开声音";
    $("sound").setAttribute("aria-label", $("sound").title);
  }
  $("sound").onclick = () => {
    sound = !sound;
    saved.sound = sound;
    persist();
    stopSpeech();
    updateSound();
    if (phase === "quiz" && !answered) {
      $("audio-note").hidden = sound;
      if (sound || mode === "listen") prompt();
    } else if (phase === "learn" && sound) speak(lines.lesson(target));
  };
  function report() {
    const practiced = words.filter((w) => record(w).seen);
    $("summary").textContent =
      "练习过 " +
      practiced.length +
      " / " +
      words.length +
      " 个字 · 已熟悉 " +
      words.filter((w) => status(w) === "已熟悉").length +
      " 个 · 完成 " +
      saved.stars +
      " 轮";
    $("review").disabled = !practiced.length || !!saved.active;
    $("review").textContent = saved.active ? "完成本轮后可复习" : "复习易错字";
    const filter = $("filter");
    const shown = words.filter(
      (w) => !filter.selectedIndex || status(w) === filter.value,
    );
    shown.sort(
      (a, b) =>
        Number(!!record(b).seen) - Number(!!record(a).seen) ||
        priority(b) - priority(a),
    );
    $("word-list").replaceChildren(
      ...shown.map((w) => {
        const row = document.createElement("tr");
        const button = document.createElement("button");
        button.className = "text-button";
        button.textContent = w.id;
        button.onclick = () => speak(lines.lesson(w));
        row.insertCell().append(button);
        for (const value of [record(w).correct, record(w).misses, status(w)])
          row.insertCell().textContent = value;
        return row;
      }),
    );
  }
  $("filter").onchange = report;
  $("parent-open").onclick = () => {
    stopSpeech();
    report();
    $("parent").showModal();
  };
  $("parent-close").onclick = () => $("parent").close();
  $("parent").onclose = () => {
    $("reset").textContent = "重置学习记录";
    stopSpeech();
  };
  $("parent").addEventListener("close", () => {
    if (phase === "quiz" && !answered && !speechBusy && mode === "listen")
      prompt();
  });
  $("review").onclick = () => {
    $("parent").close();
    newBatch(true);
  };
  $("reset").onclick = () => {
    if ($("reset").textContent !== "确认重置") {
      $("reset").textContent = "确认重置";
      return;
    }
    saved = { stars: 0, words: {}, sound };
    $("parent").close();
    newBatch();
  };
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopSpeech();
    else stars();
  });
  window.addEventListener("pagehide", stopSpeech);
  stars();
  updateSound();
  const active = saved.active;
  const validModes = ["listen", "picture", "phrase"];
  if (
    active &&
    Array.isArray(active.batch) &&
    active.batch.length === 3 &&
    active.batch.every((id) => byId.has(id)) &&
    Array.isArray(active.queue) &&
    active.queue.length === 6 &&
    active.queue.every((id) => active.batch.includes(id)) &&
    Number.isInteger(active.lesson) &&
    active.lesson >= 0 &&
    active.lesson <= 3 &&
    Number.isInteger(active.round) &&
    active.round >= 0 &&
    active.round <= 6
  ) {
    batch = active.batch.map((id) => byId.get(id));
    queue = active.queue.map((id) => byId.get(id));
    lesson = active.lesson;
    round = active.round;
    tried = Array.isArray(active.tried)
      ? active.tried.filter((id) => active.batch.includes(id)).slice(0, 2)
      : [];
    mode = validModes.includes(active.mode) ? active.mode : "listen";
    $("mode").value = mode;
    phase = "resume";
    progress();
    $("modes").hidden = true;
    $("learn").hidden = true;
    $("heading").textContent = "欢迎回来";
    $("subtitle").textContent = "这一轮的字朋友";
    $("finish").hidden = false;
    $("finish-words").textContent = active.batch.join(" ");
    $("next").textContent = "继续上次练习 →";
    $("feedback").textContent = "已经完成 " + round + " / 6 题";
  } else delete saved.active;
})();
