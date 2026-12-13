const $ = selector => document.querySelector(selector);
const nodes = [...document.querySelectorAll('#tree b')];
const ranges = [...document.querySelectorAll('nav button')];
const size = 5;
let limit = 10, round = 0, questions, sound = true, solved, answer, promptText;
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

function stopVoice() {
  voice.onended = null;
  voice.pause();
}

function speak(...clips) {
  stopVoice();
  if (!sound) return;
  function playNext() {
    if (!clips.length) return;
    voice.src = 'audio/' + clips.shift() + '.mp3';
    voice.play().catch(() => {}); // The visual prompt stays available if playback is blocked.
  }
  voice.onended = playNext;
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
  const totals = limit === 5 ? [...small,small[0]] : [...small.slice(0,2),...larger,10];
  const blanks = random(2) ? [2,0,1,0,2] : [2,0,1,2,0];
  questions = totals.map((total,i) => {
    const left = random(total-1)+1;
    return {numbers:[total,left,total-left], missing:blanks[i]};
  });
  if (first) questions[0] = {numbers:[5,2,3],missing:2};
  showQuestion(!first);
}

function progress() {
  const count = round + Number(solved);
  $('#stars').setAttribute('aria-label', '已完成 '+count+' 题，共 5 题');
  $('#stars').innerHTML = sequence(size).map(i =>
    `<svg aria-hidden="true" class="${i<=count?'earned':''}" viewBox="0 0 32 32"><path d="M14 4Q16 0 18 4L21 10 28 11Q32 12 29 15L24 20 25 27Q26 31 22 29L16 26 10 29Q6 31 7 27L8 20 3 15Q0 12 4 11L11 10Z"/></svg>`
  ).join('');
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
  progress();
}

function addButton(label, action, className = '') {
  const button = document.createElement('button');
  button.textContent = label;
  button.className = className;
  button.onclick = () => action(button);
  $('#choices').append(button);
}

function showQuestion(read) {
  solved = false;
  const {numbers,missing} = questions[round];
  const [total,a,b] = numbers;
  answer = numbers[missing];
  promptText = missing === 0 ? `${a} 和 ${b} 合起来是几？` :
    `${total} 可以分成 ${missing===1?'几 和 '+b:a+' 和几'}？`;
  draw();
  $('#message').textContent = '点一点，选出藏起来的数';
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
  const from = missing === 1 ? b : a;
  const steps = sequence(total-from).map(n => from+n).join('、');
  const guide = missing ? '数了几步？' : '最后是几？';
  $('#message').textContent = from+' → '+steps+' '+guide;
  speak(...[prefix, 'count-'+total+'-'+from, missing ? 'steps' : 'last'].filter(Boolean));
}

function complete() {
  solved = true;
  const {numbers:[total,a,b],missing} = questions[round];
  promptText = missing ? `${total} 可以分成 ${a} 和 ${b}` : `${a} 和 ${b} 合起来是 ${total}`;
  draw();
  const last = round === size-1;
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

ranges.forEach((button,i) => button.onclick = () => {
  if (button.getAttribute('aria-pressed') === 'true') return;
  ranges.forEach(item => item.setAttribute('aria-pressed',item===button));
  limit = i ? 10 : 5;
  start();
});
$('#hint').onclick = () => hint();
$('#prompt').onclick = () => {
  sound = true;
  $('#sound').setAttribute('aria-pressed',true);
  speak(promptClip());
};
$('#sound').onclick = () => {
  sound = !sound;
  $('#sound').setAttribute('aria-pressed',sound);
  speak(promptClip());
};
window.addEventListener('pagehide', stopVoice);
start(true);
