const $ = selector => document.querySelector(selector);
const nodes = [...document.querySelectorAll('#tree b')];
const ranges = [...document.querySelectorAll('nav button')];
const size = 5;
const storageKey = 'number-v1';
let saved = { stars: 0, limit: 5, sound: true };
try {
  const raw = JSON.parse(localStorage.getItem(storageKey));
  if (raw && typeof raw === 'object') {
    saved.stars = Number.isSafeInteger(raw.stars) && raw.stars >= 0 ? raw.stars : 0;
    saved.limit = raw.limit === 10 ? 10 : 5;
    saved.sound = raw.sound !== false;
  }
} catch {}
function persist() {
  try { localStorage.setItem(storageKey, JSON.stringify(saved)); } catch {}
}
let limit = saved.limit, round = 0, questions, sound = saved.sound, solved, answer, promptText;
const random = n => Math.floor(Math.random() * n);
const sequence = n => Array.from({length:n}, (_, i) => i + 1);

function shuffle(values) {
  for (let i = values.length - 1; i > 0; i--) {
    const j = random(i + 1);
    [values[i], values[j]] = [values[j], values[i]];
  }
  return values;
}

// Static Mandarin recordings, Microsoft Xiaoxiao at -8%, matching the literacy game.
const voice = new Audio();
let voiceSeq = 0;

function stopVoice() {
  voiceSeq++;
  voice.onended = voice.onerror = null;
  voice.pause();
}

function speak(...clips) {
  stopVoice();
  if (!sound) return;
  const seq = voiceSeq;
  function playNext() {
    if (seq !== voiceSeq || !clips.length) return;
    voice.src = 'audio/' + clips.shift() + '.mp3';
    voice.play().catch(playNext);
  }
  voice.onended = voice.onerror = playNext;
  playNext();
}

function promptClip() {
  const {numbers:[total,a],missing} = questions[round];
  const kind = solved ? (missing ? 'split' : 'sum') : 'q'+missing;
  return kind+'-'+total+'-'+a;
}

function start(first = false) {
  round = 0;
  const small = shuffle([2,3,4,5]);
  if (first) small.sort((a,b) => b-a);
  const larger = shuffle([6,7,8,9]).slice(0,2);
  const extraSmall = small.find(v => v >= 3) || 4;
  const totals = limit === 5 ? [...small, extraSmall] : [...small.slice(0,2),...larger,10];
  const blanks = random(2) ? [2,0,1,0,2] : [2,0,1,2,0];
  const used = new Set();
  questions = totals.map((total,i) => {
    const candidates = shuffle(sequence(total-1));
    const left = candidates.find(v => !used.has(total+'-'+v)) ?? candidates[0];
    used.add(total+'-'+left);
    return {numbers:[total,left,total-left], missing:blanks[i]};
  });
  if (first) questions[0] = {numbers:[5,2,3],missing:2};
  showQuestion(!first, first);
}

function progress() {
  const count = round + Number(solved);
  $('#stars').setAttribute('aria-label', '已完成 '+count+' 题，共 5 题');
  $('#stars').innerHTML = sequence(size).map(i =>
    `<svg aria-hidden="true" class="${i<=count?'earned':''}" viewBox="0 0 32 32"><path d="M14 4Q16 0 18 4L21 10 28 11Q32 12 29 15L24 20 25 27Q26 31 22 29L16 26 10 29Q6 31 7 27L8 20 3 15Q0 12 4 11L11 10Z"/></svg>`
  ).join('');
}

function renderDots() {
  const {numbers:[total,a,b],missing} = questions[round];
  const dots = (n, cls) => '<span class="dot-group">' + Array(n).fill(`<i class="dot ${cls}"></i>`).join('') + '</span>';
  if (missing === 0) {
    $('#dots').innerHTML = dots(a, 'a') + '<span class="dot-op">+</span>' + dots(b, 'b');
  } else if (solved) {
    $('#dots').innerHTML = dots(a, 'a') + '<span class="dot-op">+</span>' + dots(b, 'b');
  } else {
    const known = missing === 1 ? b : a;
    const cls = missing === 1 ? 'b' : 'a';
    $('#dots').innerHTML = dots(known, cls) + '<span class="dot-op">→ 共 ' + total + ' 个</span>';
  }
}

function draw() {
  const {numbers,missing} = questions[round];
  nodes.forEach((node,i) => {
    const target = missing === i;
    node.className = target ? (solved?'solved':'blank') : '';
    node.textContent = target && !solved ? '?' : numbers[i];
  });
  $('#tree').setAttribute('aria-label',promptText);
  $('#question').textContent = promptText;
  renderDots();
  progress();
}

function addButton(label, action, className = '') {
  const button = document.createElement('button');
  button.textContent = label;
  button.className = className;
  button.onclick = () => action(button);
  $('#choices').append(button);
}

function showQuestion(read, first = false) {
  solved = false;
  const {numbers,missing} = questions[round];
  const [total,a,b] = numbers;
  answer = numbers[missing];
  promptText = missing === 0 ? `${a} 和 ${b} 合起来是几？` :
    `${total} 可以分成 ${missing===1?'几 和 '+b:a+' 和几'}？`;
  draw();
  $('#message').textContent = first ? '点上面的小喇叭，可以听题目' : '点一点，选出藏起来的数';
  $('#hint').style.visibility = 'visible';
  $('#choices').replaceChildren();
  const others = shuffle(sequence(limit).filter(n => n !== answer));
  others.sort((a,b) => Math.abs(a-answer) - Math.abs(b-answer));
  for (const n of shuffle([answer,...others.slice(0,2)])) {
    addButton(n, button => {
      if (n === answer) complete();
      else {
        button.disabled = true;
        hint(n < answer ? 'up' : 'down');
      }
    });
  }
  if (read) speak(promptClip());
}

function hint(prefix = '') {
  const {numbers:[total,a,b],missing} = questions[round];
  const dirText = prefix === 'up' ? '再大一点！' : prefix === 'down' ? '再小一点！' : '';
  if (missing === 0) {
    const startNum = Math.max(a, b);
    const add = Math.min(a, b);
    const midSteps = add > 1 ? sequence(add - 1).map(n => startNum + n).join('、') + '、？' : '？';
    $('#message').textContent = `${dirText}从 ${startNum} 往后数 ${add} 下：${midSteps}`;
    speak(...[prefix, promptClip()].filter(Boolean));
  } else {
    const from = missing === 1 ? b : a;
    const steps = sequence(total - from).map(n => from + n).join('、');
    $('#message').textContent = `${dirText}${from} → ${steps}，数了几步？`;
    speak(...[prefix, 'count-'+total+'-'+from, 'steps'].filter(Boolean));
  }
}

function complete() {
  solved = true;
  const {numbers:[total,a,b],missing} = questions[round];
  promptText = missing ? `${total} 可以分成 ${a} 和 ${b}` : `${a} 和 ${b} 合起来是 ${total}`;
  draw();
  const last = round === size-1;
  if (last) {
    saved.stars += 1;
    persist();
  }
  const praise = last ? '集齐 5 颗星啦！' : '答对啦！';
  $('#message').textContent = praise;
  speak(last ? 'finish' : 'yes', promptClip());
  $('#hint').style.visibility = 'hidden';
  $('#choices').replaceChildren();
  addButton(last?'再玩一轮 ↻':'下一题 →', () => {
    if (last) start();
    else {round++; showQuestion(true);}
  }, 'next');
}

ranges.forEach((button,i) => {
  button.setAttribute('aria-pressed', String((i ? 10 : 5) === limit));
  button.onclick = () => {
    if (button.getAttribute('aria-pressed') === 'true') return;
    ranges.forEach(item => item.setAttribute('aria-pressed',item===button));
    limit = i ? 10 : 5;
    saved.limit = limit;
    persist();
    start();
  };
});
$('#hint').onclick = () => hint();
$('#prompt').onclick = () => {
  sound = true;
  saved.sound = true;
  persist();
  $('#sound').setAttribute('aria-pressed',true);
  speak(promptClip());
};
$('#sound').setAttribute('aria-pressed', sound);
$('#sound').onclick = () => {
  sound = !sound;
  saved.sound = sound;
  persist();
  $('#sound').setAttribute('aria-pressed',sound);
  if (sound) speak(promptClip());
  else stopVoice();
};
window.addEventListener('pagehide', stopVoice);
start(true);
