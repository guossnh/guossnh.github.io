const test = require('node:test');
const assert = require('node:assert/strict');
const {cells,initial,moves,play,count,choose} = require('../engine');
const at = (x,y) => cells.findIndex(c => c.x === x && c.y === y);

test('121 holes, ten pieces and fourteen opening moves per side', () => {
  const board = initial();
  assert.equal(board.length,121);
  for (const side of [-1,1]) {
    assert.equal(board.filter(p => p === side).length,10);
    assert.equal(board.reduce((n,p,i) => n+(p === side ? moves(board,i).size : 0),0),14);
  }
});

test('turn mid-jump over both colors, without capturing or mixing steps', () => {
  const board = initial().fill(0);
  const start = at(0,8), via = at(4,8), end = at(2,6);
  board[start] = board[at(2,8)] = 1;
  board[at(3,7)] = -1;
  const paths = moves(board,start);
  assert.deepEqual(paths.get(end),[start,via,end]);
  assert(!paths.has(at(6,8)));
  assert(!paths.has(start));
  assert(!paths.has(at(2,8)));
  const after = play(board,paths.get(end));
  assert.equal(after[at(3,7)],-1);
  assert.equal(after[at(2,8)],1);
  assert.equal(after[start],0);
  assert.equal(after[end],1);
});

test('all levels take the winning move into the last vacancy', () => {
  for (const side of [-1,1]) {
    const board = initial().map(p => -p);
    board[at(1,8-side*5)] = 0;
    board[at(0,8-side*4)] = side;
    for (const level of [0,1,2]) {
      const path = choose(board,side,level);
      assert.equal(count(play(board,path),side),10);
    }
  }
});
