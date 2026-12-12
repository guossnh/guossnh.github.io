const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../engine.js'), 'utf8');
const rules = vm.compileFunction(source + ';return Junqi')();
const piece = (side, rank, open = true) => ({ side, rank, open });
function fixture() {
  const game = rules.start();
  game.board.fill(null);
  return game;
}
function allows(game, from, to) {
  return rules.moves(game.board, game.turn).some(move => move.from === from && move.to === to);
}

// Cover all ordinary ranks and bombs, for both players.
for (const side of ['red','blue']) {
  for (let attacker = 1; attacker <= 10; attacker++) {
    for (let defender = 1; defender <= 10; defender++) {
      const g = fixture();
      g.turn = side;
      g.board[5] = piece(side,attacker);
      g.board[8] = piece(side === 'red' ? 'blue' : 'red',defender);
      const before = JSON.stringify(g);
      const involvesBomb = attacker === 10 || defender === 10;
      const legal = involvesBomb || attacker >= defender;
      assert.equal(allows(g,5,8),legal);
      assert.equal(rules.play(g,{from:5,to:8}),legal);
      if (!legal) assert.equal(JSON.stringify(g),before);
      else assert.equal(g.board[8]?.rank ?? null,involvesBomb || attacker === defender ? null : attacker);
    }
  }
}
// Check every multi-station trip on an empty board, including engineers.
for (const rank of [1, 7]) {
  for (let from = 0; from < 60; from++) {
    const game = fixture();
    game.board[from] = piece('red', rank);
    for (const { to } of rules.moves(game.board, 'red')) {
      const direct = rules.edges.some(e => (e.a === from && e.b === to) || (e.b === from && e.a === to));
      if (direct) continue;
      assert.ok(from % 5 === to % 5 || Math.floor(from / 5) === Math.floor(to / 5));
      const step = from % 5 === to % 5 ? 5 : 1;
      for (let at = Math.min(from,to); at < Math.max(from,to); at += step) {
        assert.ok(rules.edges.some(e => e.rail && e.a === at && e.b === at + step));
      }
    }
  }
}
for (const base of rules.bases) {
  const g = fixture();
  const neighbor = base < 5 ? base + 5 : base - 5;
  g.board[neighbor] = piece('red',7);
  assert.ok(allows(g,neighbor,base));
  g.board[base] = g.board[neighbor];
  g.board[neighbor] = null;
  assert.ok(allows(g,base,neighbor));
}
for (const side of ['red','blue']) {
  const g = fixture();
  g.turn = side;
  g.board[5] = piece(side,11);
  const before = JSON.stringify(g);
  assert.equal(rules.play(g,{from:5,to:6}),false);
  assert.equal(JSON.stringify(g),before);
}
for (const [rank,survivor] of [[7,11],[1,1],[10,null]]) {
  const g = fixture();
  g.board[5] = piece('red',rank);
  g.board[8] = piece('blue',11);
  assert.ok(allows(g,5,8));
  assert.ok(!allows(g,5,9));
  assert.ok(rules.play(g,{from:5,to:8}));
  assert.equal(g.board[8]?.rank ?? null,survivor);
}
for (const enemy of [0,7]) {
  const g = fixture();
  g.turn = 'blue';
  g.board[5] = piece('blue',9);
  g.board[8] = piece('red',enemy);
  g.board[45] = piece('red',8,false);
  for (let i = 0; i < 50; i++) {
    assert.equal(rules.choose(g,'easy').to,8);
  }
}
// The medium opponent must recognize shelter and also know when to leave it.
for (const [from,rank,enemyAt,enemyRank] of [[12,8,7,9],[11,1,10,11],[11,7,10,0]]) {
  const g = fixture();
  g.turn = 'blue';
  g.board[from] = piece('blue',rank);
  g.board[enemyAt] = piece('red',enemyRank);
  g.board[59] = piece('red',3,false);
  const before = JSON.stringify(g);
  const action = rules.choose(g,'medium');
  assert.equal(action.from,from);
  if (enemyRank === 9) assert.ok(rules.camps.has(action.to));
  else assert.equal(action.to,enemyAt);
  assert.equal(JSON.stringify(g),before);
}
for (let i = 0; i < 20; i++) {
  const g = rules.start();
  const mines = g.board.map(p => p?.rank === 11 ? p : null);
  while (!g.winner) {
    assert.ok(rules.play(g,rules.choose(g,g.turn === 'red' ? 'easy' : 'medium')));
    g.board.forEach((p,index) => {
      if (p?.rank === 11) assert.equal(p,mines[index]);
    });
  }
}
console.log('Railways, headquarters, mines, tactical choices and 20 complete games passed.');

const sessions = vm.compileFunction(fs.readFileSync(path.join(__dirname,'../session.js'),'utf8') + ';return JunqiSession',['Junqi'])(rules);
const tied = fixture();
tied.board[5] = piece('red',6);
tied.board[6] = piece('blue',6);
rules.play(tied,{from:5,to:6});
assert.equal(tied.winner,'draw');
const loop = fixture();
loop.board[0] = piece('red',7);
loop.board[59] = piece('blue',8);
for (let n=0;n<2;n++) {
  for (const [from,to] of [[0,1],[59,58],[1,0],[58,59]]) {
    assert.ok(rules.play(loop,{from,to}));
  }
}
assert.equal(loop.winner,'draw');
assert.equal(loop.steps,8);
const saved = sessions.fresh();
const entry = saved.normal;
const live = sessions.restore(entry);
for (let n=0;n<20;n++) {
  const move = rules.choose(live,'easy');
  assert.ok(rules.play(live,move));
  entry.moves.push(move);
  assert.deepEqual(sessions.restore(JSON.parse(JSON.stringify(entry))),live);
}
sessions.finish(saved,entry,'red');
sessions.finish(saved,entry,'red');
assert.equal(saved.stats.easy[0],1);
assert.equal(saved.history.length,1);
console.log('Draws, restoration and duplicate scoring passed.');

for (let i = 0; i < 22; i++) {
  sessions.finish(saved,sessions.create('medium',0),'red');
}
assert.equal(saved.history.length,20);
assert.deepEqual(saved.stats.medium,[0,0,0]);
const practice = sessions.create('easy',0);
practice.moves.push({from:11,to:10},{from:49,to:48});
assert.ok(sessions.canUndo(practice));
practice.moves[1] = {to:48};
assert.ok(!sessions.canUndo(practice));
console.log('History limit, separate practice stats and undo restrictions passed.');

// A red mine survives a blue railway attack on the same station, even on reload.
const mineRecord = sessions.create('easy');
mineRecord.initial.fill(null);
mineRecord.initial[8] = piece('red',11);
mineRecord.initial[5] = piece('blue',7);
mineRecord.initial[50] = piece('red',7);
mineRecord.initial[53] = piece('blue',3);
mineRecord.moves = [{from:50,to:51},{from:5,to:8}];
for (const step of [0,1,2,0,2]) {
  const restored = sessions.restore(JSON.parse(JSON.stringify(mineRecord)),step);
  assert.deepEqual(restored.board[8],piece('red',11));
  assert.equal(restored.board[5] === null,step === 2);
  assert.ok(!rules.moves(restored.board,'red').some(m => m.from === 8));
}
