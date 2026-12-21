import test from 'node:test';
import assert from 'node:assert/strict';
import {puzzle,solve,peer} from '../puzzle.js';
import {line,bot} from '../five.js';
import {generate,reveal,deducible} from '../mines.js';

test('safe opening and correct mine counts for all board sizes',()=>{
  for(const [n,total] of [[9,10],[12,23],[15,45]]){
    for(const start of [0,1,n-1,n*n-1,Math.floor(n*n/2)]){
      const field=generate(n,total,start);
      assert.equal(field[start],0);
      assert.equal(field.filter(x=>x<0).length,total);
      const state={field,n,total,flags:[],open:[]};
      reveal(state,start);
      assert.ok(state.open.length>=4);
      assert.ok(state.open.every(i=>field[i]>=0));
    }
  }
});

test('correct flags allow chording, wrong flags can blow up',()=>{
  const field=[-1,1,0,1,1,0,0,0,0];
  const state={field,n:3,total:1,open:[4],flags:[1]};
  assert.equal(reveal(state,4),'loss');
  assert.equal(state.blast,0);
  assert.equal(reveal({...state,flags:[0]},4),'win');
  assert.ok(deducible(field,3,8,1));
  assert.ok(!deducible(field,3,4,1));
});

test('Gomoku detects all axes and never wraps around board edges',()=>{
  for(const step of [1,14,15,16]){
    const a=Array(225).fill(0);
    for(let k=-2;k<=2;k++)a[112+step*k]=1;
    assert.equal(line(a,112).length,5);
  }
  const a=Array(225).fill(0);
  a.fill(2,13,18);
  assert.equal(line(a,15),undefined);
});

test('all bots take a win and block a broken four without changing the board',()=>{
  const a=Array(225).fill(0);
  for(const i of [110,111,113,114])a[i]=1;
  const initial=a.slice();
  for(const level of [0,1,2]){
    assert.equal(bot(a,2,level),112);
    assert.equal(bot(a,1,level),112);
    assert.deepEqual(a,initial);
  }
});

test('both Sudoku sizes and daily seeds give valid unique grids',()=>{
  for(const [n,clues] of [[6,17],[9,40],[9,29],[9,34]]){
    for(let seed=20261201;seed<=20261231;seed++){
      const {answer,given}=puzzle(n,clues,seed);
      assert.deepEqual(solve(given,n),{count:1,answer});
      assert.deepEqual(puzzle(n,clues,seed).given,given);
      for(let i=0;i<answer.length;i++){
        assert.ok(!given[i]||given[i]===answer[i]);
        for(let j=0;j<i;j++)if(peer(i,j,n))assert.notEqual(answer[i],answer[j]);
      }
    }
  }
});
