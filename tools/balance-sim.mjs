// 用法：node tools/balance-sim.mjs [輪數=3000] [none|once 猜大小]
// 平衡模擬：簡單的機器人玩家跑很多輪，看每一關的通關率與整體勝率。
import { Run } from '../js/run.js';
import { STAGES, GENERAL_BY_ID, RARITY } from '../js/sanguo.js';
import { SYMBOL_IDS } from '../js/config.js';

const N = Number(process.argv[2] || 3000);
const guessMode = process.argv[3] || 'none'; // none | once
const reach = new Array(STAGES.length + 1).fill(0);
let wins = 0;
const rankPick = (o) => (o.kind === 'general' ? 100 + { legendary: 3, rare: 2, common: 1 }[o.rarity] : o.kind === 'tactic' ? 50 : 0);

for (let n = 0; n < N; n++) {
  const run = new Run();
  run.newRun();
  run.chooseLord(['liubei', 'caocao', 'sunquan'][n % 3]);
  let guard = 0;
  while (!['victory', 'defeat'].includes(run.state.phase) && guard++ < 5000) {
    const s = run.state;
    if (s.phase === 'intro') { run.beginStage(); continue; }
    if (s.phase === 'reward') {
      const idx = s.offers.map((o, i) => [rankPick(o), i]).sort((a, b) => b[0] - a[0])[0][1];
      run.pickReward(idx); continue;
    }
    if (s.phase === 'slot') { while (s.slot.pulls > 0) run.pull(); run.finishSlot(); continue; }
    if (s.phase !== 'play') break;
    if (s.m.phase === 'win') {
      if (guessMode === 'once' && Math.random() < 0.5) run.guess(Math.random() < 0.5 ? 'small' : 'large'); else run.collect();
      continue;
    }
    // 用計策：連環計／火燒在需要時用，空城、草船直接用
    if (s.tactics.length && !s.active) { run.useTactic(0); continue; }
    // 押注：依武將加成挑圖案；預算 = 還差的戰功 / (剩餘局數 × 0.9)
    const e = run.effects;
    const need = Math.max(1, run.target - s.merit);
    let budget = Math.max(Math.ceil(2.2 * need / Math.max(1, s.spinsLeft) / 0.9), Math.floor(run.credit * 0.1));
    budget = Math.max(1, Math.min(budget, Math.floor(run.credit * 0.6), 120));
    const scored = SYMBOL_IDS.map((id) => [id, e.mult[id] || 1]).sort((a, b) => b[1] - a[1]);
    const picks = scored.filter(([id, m]) => m > 1 && !['bar', 'seven'].includes(id)).map(([id]) => id);
    const targets = (process.argv[4] === 'focus') ? [picks[0] || 'apple'] : (picks.length ? picks : ['apple', 'orange', 'bell', 'watermelon']);
    let i = 0;
    while (budget-- > 0) { if (!run.bet(targets[i++ % targets.length]).ok) break; }
    if (!run.spin().ok) { run.checkStageEnd(); if (run.state.phase === 'play' && run.state.m.phase === 'idle' && Object.values(run.state.m.bets).every((v) => !v)) { run.state.spinsLeft = 0; run.checkStageEnd(); } continue; }
    run.settle();
  }
  reach[run.state.stats.stagesCleared] += 1;
  if (run.state.phase === 'victory') wins += 1;
}
console.log(`機器人 ${N} 輪（猜大小：${guessMode}）勝率 ${(wins / N * 100).toFixed(1)}%`);
let acc = N;
for (let k = 0; k < STAGES.length; k++) {
  const passed = reach.slice(k + 1).reduce((a, b) => a + b, 0);
  console.log(`第 ${k + 1} 戰 ${STAGES[k].name} 目標 ${STAGES[k].target}：抵達 ${(acc / N * 100).toFixed(1)}%，通過 ${(passed / N * 100).toFixed(1)}%（條件通關率 ${acc ? (passed / acc * 100).toFixed(1) : 0}%）`);
  acc = passed;
}
