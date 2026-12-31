const JunqiSound = (() => {
  const player = new Audio();
  const toggle = document.getElementById('sound');
  const queue = [];
  let enabled = true;
  let busy = false;
  let generation = 0;
  let ctx = null;

  function beep(freq, dur = 0.08, endFreq = freq) {
    if (!enabled) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    try {
      ctx ??= new AudioCtx();
      const play = () => {
        const osc = ctx.createOscillator(), gain = ctx.createGain(), t = ctx.currentTime;
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        if (endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
        gain.gain.setValueAtTime(0.08, t);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        osc.connect(gain).connect(ctx.destination);
        osc.start(t);
        osc.stop(t + dur + 0.01);
      };
      if (ctx.state === 'suspended') ctx.resume().then(play).catch(() => {});
      else play();
    } catch {}
  }

  function stop() {
    generation++;
    player.pause();
    player.onended = null;
    queue.length = 0;
    busy = false;
  }
  function playNext() {
    if (busy || !queue.length) return;
    const current = generation;
    busy = true;
    player.src = 'audio/' + queue.shift() + '-sfx.mp3';
    function finish() {
      if (current !== generation) return;
      busy = false;
      playNext();
    }
    player.onended = finish;
    player.play().catch(finish);
  }

  // Start this same media element on a user gesture so later computer moves
  // can play effects on mobile browsers that require an initial playback gesture.
  document.addEventListener('click', () => {
    if (!enabled || busy) return;
    player.src = 'data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQIAAAAAAA==';
    player.play().catch(() => {});
  }, {capture:true, once:true});

  function setEnabled(value) {
    enabled = value;
    if (!enabled) stop();
    toggle.setAttribute('aria-pressed',String(enabled));
  };
  function announce(game,mover,target) {
    if (!enabled) return;
    const before = queue.length;
    if (!mover && target.rank === 10) queue.push('bomb');
    if (mover && target?.rank === 11) {
      if (mover.rank === 1) queue.push('defused');
      else if (mover.rank === 10) queue.push('blasted');
      else queue.push('bomb');
    } else if (mover && target && target.rank !== 0) {
      if (mover.rank === 10 || target.rank === 10) queue.push('bomb');
    }
    if (game.winner) queue.push(({red:'victory',blue:'defeat',draw:'draw'})[game.winner]);
    if (queue.length > before) {
      playNext();
    } else if (!mover) {
      beep(520, 0.07, 680);
    } else if (target) {
      beep(340, 0.1, 210);
    } else {
      beep(440, 0.06, 390);
    }
  }
  return {announce,stop,setEnabled};
})();
