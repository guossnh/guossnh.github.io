// Each row of a plan describes six terrain patches. Lowercase patches extend
// vertically, uppercase patches horizontally. Dots leave a crossing open.
const plans = [
  'bbbbbb bbbbbb .bb.b. BB..BB b.b.bb bb..bb',
  'B.B.B. .b.bb. b.S..b .BBB.b b..B.. .b..bb',
  '.b..b. b.BB.b b.sS.b BB..BB ..bb.. bB..Bb',
  'b.BB.b .S..S. bb.bb. B.b..B .b.Bb. b...Bb',
  'B..b.B bB.S.b .bb.b. b..Bb. .BS.B. bb..bb',
  'b.b.B. WW..WW .B.b.. b..b.b .WW.W. B...Bb',
  '.w.bb. Bw..Bb .w.S.. b..ww. .B..wB bB..w.',
  'BB..BB .b.ww. W..b.B .W.S.. bB..WW .b..b.',
  '.Bb..b w..Bw. w.W.w. ..b..b BW..WB b...b.',
  'b.ww.b S.BB.S .w..w. B.B..b W..S.W .b..bB',
  'f.BB.f ff..ff .b.S.. b.FFb. .F..Fb b...Bb',
  'Bb..fB .f.bff f.S.b. Bf..F. .bb.b. fB..bf',
  'ff.b.. .BB.ff b..f.b FW..WF .f.S.b b...fB',
  '.bff.b fS..Bf .w.bf. B..w.B ff.b.f .b..b.',
  'F.S.F. fbb.ff .F..Bb B.w.F. .S.b.f fb..Bf',
  'b.I.IB .is.i. B...SB i.Bbi. .is.i. B...bB',
  '.s..s. BI.IIb i.Bb.i .S..S. b.I.B. ib..bi',
  'II.b.B s..i.s .Bs.i. .i.SB. Bs.i.b .b..iB',
  'b.iis. .S..Bb Ii.s.I b..i.. .SW.Bs bi..b.',
  '.SI.B. i..s.i S.b.IB .i.S.. bSI.Bi .b..sb',
  'B.fw.b bS..fB f.I.b. .w.S.b .B..WF b...bB',
  '.sB..b b.ff.S iW..w. ..Sb.i BF.i.b fB..s.',
  'w..f.B .b.S.w B.ii.. fS..Bf .WB.s. b...ib',
  'B.Bw.f f.S..b .wi.fS b..i.B .F.bs. sB..b.',
  '.bSf.b i...SF b.ww.b .F..i. s.B.Bs f...bB',
  'f.B.sB ws.i.. ..b.Fb b.W.i. IF..SB .b..bf',
  'iB.S.f .w.f.b S.i.B. f.b.Si .B.W.b bs..F.',
  '.wf.Bb b.S.f. I.B..w s..iBs .f.W.. Bb..bf',
  's.f..B .BI.sf w..b.i .f.S.B Bi..wb .s..fb',
  'B.i.fb .S.W.. f.b.Si ..w.b. sB.IF. b...sb',
  'sB..wf .wi.S. B..fbS if.S.. .BW.iB sf..b.',
  'w.f.bi BS.i.. ..w.Fs ib.S.b .F.B.w sb..fB',
  'f.Si.b .b.w.S sF..ib .i.B.. Bs.fW. bf..s.',
  '.IB.sf s..w.B fb.S.i .W..bs i.FB.. bS..fb',
  'Sf.i.B b.w.Sf .iB.w. Fs..bi .BW.S. sb..bf'
];

// Each character is one tank lane. Open flanks and crossings let the
// player loop around cover without having to destroy it first.
const outposts = [
  [
    ".............",
    "..bb..b..bb..",
    ".f....b....f.",
    ".b..s...s..b.",
    "....f...f....",
    "..ww..s..ww..",
    ".............",
    ".f..b...b..f.",
    ".b....s....b.",
    "...ff...ff...",
    "..b.......b..",
    ".............",
    ".............",
  ],
  [
    ".............",
    ".bb...s...bb.",
    "....f...f....",
    "..w..bbb..w..",
    "..w.......w..",
    "....s...s....",
    ".ff...f...ff.",
    "...bb...bb...",
    ".s....w....s.",
    "....f.w.f....",
    "..b.......b..",
    ".............",
    ".............",
  ],
  [
    ".............",
    "..s..b.b..s..",
    ".f.........f.",
    "...ww...ww...",
    ".b....s....b.",
    "...f.....f...",
    "..s..b.b..s..",
    ".....f.f.....",
    ".ww..s.s..ww.",
    "...b.....b...",
    ".f....b....f.",
    ".............",
    ".............",
  ],
];

function makeField(stage) {
  const rows = Array.from({length:13}, () => Array(13).fill('.'));
  plans[stage-1].split(' ').forEach((line, row) => {
    [...line].forEach((symbol, col) => {
      if (symbol === '.') return;
      const x = col * 2 + 1, y = row * 2 + 1;
      const terrain = symbol.toLowerCase();
      rows[y][x] = terrain;
      if (symbol === terrain) rows[y+1][x] = terrain;
      else rows[y][x + (col < 3 ? -1 : 1)] = terrain;
    });
  });
  const layout = outposts[stage-1] || rows;
  const grid = Array.from({length:26}, (_,y) =>
    Array.from({length:26}, (_,x) => layout[y>>1][x>>1]));
  for (let y=23; y<26; y++) {
    for (let x=11; x<=14; x++) grid[y][x] = y===23 || x===11 || x===14 ? 'b' : 'E';
  }
  return grid;
}
