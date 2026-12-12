const JunqiSound = (() => {
  const player = new Audio();
  const toggle = document.getElementById('sound');
  const queue = [];
  let enabled = true;
  let busy = false;
  let generation = 0;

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
    toggle.textContent = enabled ? '声音：开' : '声音：关';
  };
  function announce(game,mover,target) {
    if (!enabled) return;
    if (!mover && target.rank === 10) queue.push('bomb');
    if (mover && target?.rank === 11 && !game.board.some(p => p?.rank === 11 && p.side === target.side)) {
      queue.push(mover.rank === 1 ? 'defused' : 'blasted');
    }
    if (mover && target && target.rank !== 0) {
      if (target.rank !== 11 && (mover.rank === 10 || target.rank === 10)) queue.push('bomb');
      if (target.rank === 11 && game.board.some(p => p?.rank === 11 && p.side === target.side)) {
        if (mover.rank === 1) queue.push('defused');
        if (mover.rank === 10) queue.push('bomb');
      }
    }
    if (game.winner) queue.push(({red:'victory',blue:'defeat',draw:'draw'})[game.winner]);
    playNext();
  }
  return {announce,stop,setEnabled};
})();
