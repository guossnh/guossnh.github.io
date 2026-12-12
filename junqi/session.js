const JunqiSession = (() => {
  const key = 'junqi.v1';
  const challenges = [
    {name:'最后一颗雷', pieces:[[11,1],[15,9],[56,0],[10,11],[5,0],[49,6]]},
    {name:'行营突围', pieces:[[17,8],[25,2],[58,0],[12,7],[7,0],[34,5]]},
    {name:'守旗反击', pieces:[[5,10],[25,7],[1,0],[6,9],[34,0],[54,4]]}
  ];
  function create(level, challenge = null) {
    const initial = Junqi.start().board;
    if (challenge !== null) {
      initial.fill(null);
      challenges[challenge].pieces.forEach(([at,rank],i) => {
        initial[at] = {side:i < 3 ? 'red' : 'blue',rank,open:true};
      });
    }
    return {initial,level,challenge,moves:[],undos:2};
  }
  function restore(record, count = record.moves.length) {
    const board = record.initial.map(p => p && {...p});
    if (board.length !== 60 || board.some(p => p && (!Junqi.names[p.rank] || !['red','blue'].includes(p.side))))
      throw Error('无效棋盘');
    const game = {board,steps:0,turn:'red',quiet:0,winner:null};
    for (const move of record.moves.slice(0,count)) {
      if (!Junqi.play(game,move)) throw Error('无效棋谱');
    }
    return game;
  }
  function fresh() {
    return {normal:create('easy'),practice:null,sound:true,history:[],streak:0,best:0,
      stats:{easy:[0,0,0],medium:[0,0,0]}};
  }
  function load() {
    const raw = localStorage.getItem(key);
    if (!raw) return fresh();
    const data = JSON.parse(raw);
    restore(data.normal);
    if (data.practice) restore(data.practice);
    return data;
  }
  function finish(data,record,winner) {
    if (record.winner) return;
    record.winner = winner;
    record.date = Date.now();
    data.history.unshift(record);
    data.history.length = Math.min(20,data.history.length);
    if (record.challenge !== null) return;
    data.stats[record.level][['red','blue','draw'].indexOf(winner)]++;
    data.streak = winner === 'red' ? data.streak + 1 : 0;
    data.best = Math.max(data.streak,data.best);
  }
  function canUndo(record) {
    const moves = record.moves;
    return !record.winner && record.undos > 0 && moves.length >= 2 && moves.length % 2 === 0
      && moves.slice(-2).every(move => move.from !== undefined);
  }
  return {key,challenges,create,restore,load,fresh,finish,canUndo};
})();
