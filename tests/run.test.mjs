// 三國闖關（肉鴿）規則測試：node --test tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { Run, freshRun, validateRun, loadRun, saveRun, RUN_SAVE_KEY, LEFTOVER_PER_SPIN, isSmallLamp } from '../js/run.js';
import { STAGES, SLOT, GENERALS, TACTICS, START_CREDIT, MAX_GENERALS, MAX_TACTICS, REVIVE } from '../js/sanguo.js';
import { LAMPS, PRIZE_LAMPS, OM_LAMPS } from '../js/config.js';

/** 依序回傳指定數值，用完後改用 0（並檢查範圍）。 */
const seq = (...vals) => { let i = 0; return (n) => { const v = i < vals.length ? vals[i++] : 0; assert.ok(v >= 0 && v < n, `rng ${v} not in [0,${n})`); return v; }; };
const rollFor = (lamp) => LAMPS.slice(0, lamp).reduce((a, l) => a + l.weight, 0);
const APPLE = 5;          // 仙桃 ×5
const SEVEN_BIG = 15;     // 七星 ×40
const SEVEN_SMALL = 14;   // 七星 ×2
const ORANGE_SMALL = 11;  // 美酒 ×2
const OM = 9;

function playing({ lord = 'liubei', generals = [], stage = 0, rng } = {}) {
  const run = new Run(freshRun(), rng ? { randomInt: rng } : {});
  run.newRun();
  run.chooseLord(lord);
  run.state.generals = generals;
  run.state.stage = stage;
  run.beginStage();
  return run;
}

test('開局：選主公 → 軍資 100 → 開戰時依戰役與主公補給、局數正確', () => {
  const run = new Run();
  assert.equal(run.state.phase, 'title');
  run.newRun();
  assert.equal(run.state.phase, 'lord');
  assert.equal(run.chooseLord('nobody').reason, 'unknown-lord');
  assert.equal(run.chooseLord('liubei').ok, true);
  assert.equal(run.credit, START_CREDIT);
  assert.equal(run.state.phase, 'intro');
  const r = run.beginStage();
  assert.equal(r.supply, STAGES[0].supply + 30);   // 劉備：每場 +30
  assert.equal(run.credit, START_CREDIT + STAGES[0].supply + 30);
  assert.equal(run.state.spinsLeft, STAGES[0].spins);
  assert.equal(run.state.phase, 'play');
});

test('跑燈：要押注才能開始、扣局數、跑燈中不能再開始、結算累計戰功', () => {
  const run = playing({ rng: seq(rollFor(APPLE)) });
  assert.equal(run.spin().reason, 'no-bet');
  run.bet('apple'); run.bet('apple');
  const r = run.spin();
  assert.equal(r.ok, true);
  assert.equal(r.payout, 10);
  assert.equal(run.state.spinsLeft, STAGES[0].spins - 1);
  assert.equal(run.spin().reason, 'busy');
  const s = run.settle();
  assert.equal(s.payout, 10);
  assert.equal(run.state.merit, 10);
  assert.equal(run.settle().ok, false);       // 冪等
  assert.equal(run.state.merit, 10);
});

test('提早達標：收分後戰役結束，剩餘局數換軍資，進入三選一', () => {
  const run = playing({ rng: seq(rollFor(APPLE)) });
  for (let i = 0; i < 4; i++) run.bet('apple');   // 4 × 5 = 20 ≥ 目標 15
  run.spin();
  run.settle();
  assert.equal(run.state.m.phase, 'win');
  const before = run.credit;
  const c = run.collect();
  assert.equal(c.end.result, 'reward');
  const left = STAGES[0].spins - 1;
  assert.equal(c.end.leftover, left * LEFTOVER_PER_SPIN);
  assert.equal(run.credit, before + 20 + left * LEFTOVER_PER_SPIN);
  assert.equal(run.state.phase, 'reward');
  assert.equal(run.state.offers.length, 3);
});

test('局數用完未達標 → 戰敗；華佗可復活一次', () => {
  const lose = () => seq(...Array(40).fill(rollFor(SEVEN_BIG)));
  const run = playing({ rng: lose() });
  run.state.spinsLeft = 1;
  run.bet('apple');
  run.spin();
  const s = run.settle();
  assert.equal(s.end.result, 'defeat');
  assert.equal(run.state.phase, 'defeat');

  const doc = playing({ generals: ['huatuo'], rng: lose() });
  doc.state.spinsLeft = 1;
  const c0 = doc.credit;
  doc.bet('apple'); doc.spin();
  const s2 = doc.settle();
  assert.equal(s2.end.result, 'revived');
  assert.equal(doc.state.phase, 'play');
  assert.equal(doc.state.spinsLeft, REVIVE.spins);
  assert.equal(doc.credit, c0 - 1 + REVIVE.credit);
  doc.state.spinsLeft = 1;
  doc.bet('apple'); doc.spin();
  assert.equal(doc.settle().end.result, 'defeat');  // 只能復活一次
});

test('武將加成：關羽七星 ×2；呂布大圖 ×2、小圖不派彩', () => {
  const g = playing({ generals: ['guanyu'], rng: seq(rollFor(SEVEN_BIG)) });
  g.bet('seven');
  assert.equal(g.spin().payout, 40 * 2);
  const l = playing({ generals: ['lvbu'], stage: 6, rng: seq(rollFor(SEVEN_BIG), rollFor(SEVEN_SMALL)) }); // 第 7 戰目標高，不會中途結束
  l.bet('seven');
  assert.equal(l.spin().payout, 80);
  l.settle(); l.collect();
  l.bet('seven');
  assert.equal(l.spin().payout, 0);
  assert.equal(isSmallLamp('seven', 2), true);
  assert.equal(isSmallLamp('apple', 5), false);
});

test('羈絆：劉備＋關羽＋張飛 = 桃園結義，仙桃 ×3；五虎上將 ×1.3', () => {
  const run = playing({ lord: 'liubei', generals: ['guanyu', 'zhangfei'], rng: seq(rollFor(APPLE)) });
  assert.ok(run.synergies.some((s) => s.id === 'taoyuan'));
  run.bet('apple');
  // 關羽+張飛+(趙雲/馬超/黃忠不足) → 五虎 2 人不成立；桃園 ×3
  assert.equal(run.spin().payout, 15);
  const wu = playing({ lord: 'caocao', generals: ['guanyu', 'zhangfei', 'zhaoyun'], rng: seq(rollFor(APPLE)) });
  assert.ok(wu.synergies.some((s) => s.id === 'wuhu'));
  for (let i = 0; i < 10; i++) wu.bet('apple');
  assert.equal(wu.spin().payout, Math.floor(50 * 1.3));
});

test('首領規則：虎牢關每局多扣 2、赤壁小圖不派彩、五丈原錦囊不送燈', () => {
  const hulao = playing({ stage: 2, rng: seq(rollFor(SEVEN_BIG)) });
  const c0 = hulao.credit;
  hulao.bet('apple');
  hulao.spin();
  assert.equal(hulao.credit, c0 - 1 - 2);
  const chibi = playing({ stage: 5, rng: seq(rollFor(ORANGE_SMALL)) });
  chibi.bet('orange');
  assert.equal(chibi.spin().payout, 0);
  const wz = playing({ stage: 7, rng: seq(rollFor(OM)) });
  wz.bet('apple');
  const r = wz.spin();
  assert.equal(r.target, OM);
  assert.deepEqual(r.bonus, []);
});

test('計策：草船借箭退押注、空城計沒中才退、連環計 ×2、火燒連營結算左右、借東風必停錦囊、苦肉計', () => {
  // 草船借箭
  let run = playing({ rng: seq(rollFor(SEVEN_BIG)) });
  run.state.tactics = ['caochuan'];
  assert.equal(run.useTactic(0).ok, true);
  const c0 = run.credit;
  run.bet('apple'); run.bet('apple'); run.spin(); run.settle();
  assert.equal(run.credit, c0);
  // 空城計：中獎時不退
  run = playing({ rng: seq(rollFor(APPLE)) });
  run.state.tactics = ['kongcheng'];
  run.useTactic(0);
  const c1 = run.credit;
  run.bet('apple'); run.spin(); run.settle();
  assert.equal(run.credit, c1 - 1);
  // 連環計
  run = playing({ rng: seq(rollFor(APPLE)) });
  run.state.tactics = ['lianhuan'];
  run.useTactic(0);
  run.bet('apple');
  assert.equal(run.spin().payout, 10);
  // 火燒連營：停在 APPLE(5)，左右為 4（BAR ×25）與 6（戰馬 ×15）
  run = playing({ rng: seq(rollFor(APPLE)) });
  run.state.tactics = ['huoshao'];
  run.useTactic(0);
  run.bet('papaya');
  const h = run.spin();
  assert.deepEqual(h.bonus.slice().sort((a, b) => a - b), [4, 6]);
  assert.equal(h.payout, 15);   // 只押戰馬：右邊的戰馬 ×15 也被結算
  // 借東風
  run = playing({ rng: seq(1, 0, 0, 0) });
  run.state.tactics = ['dongfeng'];
  run.useTactic(0);
  run.bet('apple');
  assert.ok(OM_LAMPS.includes(run.spin().target));
  // 苦肉計：立即生效
  run = playing();
  run.state.tactics = ['kurou'];
  const c2 = run.credit, sp = run.state.spinsLeft;
  assert.equal(run.useTactic(0).immediate, true);
  assert.equal(run.credit, c2 - 20);
  assert.equal(run.state.spinsLeft, sp + 2);
  // 一次只能準備一張
  run.state.tactics = ['lianhuan', 'kongcheng'];
  run.useTactic(0);
  assert.equal(run.useTactic(0).reason, 'already-armed');
});

test('三選一獎勵：不重複、拿到武將/計策、武將滿了只給計策或軍資', () => {
  const run = playing();
  run.state.merit = 999;
  run.state.spinsLeft = 0;
  run.checkStageEnd();
  assert.equal(run.state.phase, 'reward');
  const keys = run.state.offers.map((o) => o.kind + o.id);
  assert.equal(new Set(keys).size, 3);
  const gi = run.state.offers.findIndex((o) => o.kind === 'general');
  if (gi >= 0) {
    const id = run.state.offers[gi].id;
    run.pickReward(gi);
    assert.ok(run.state.generals.includes(id));
  } else {
    run.pickReward(0);
  }
  assert.equal(run.state.stage, 1);
  assert.equal(run.state.phase, 'intro');

  const full = playing({ generals: GENERALS.slice(0, MAX_GENERALS).map((g) => g.id) });
  full.state.tactics = TACTICS.slice(0, MAX_TACTICS).map((t) => t.id);
  const offers = full.rollOffers();
  assert.ok(offers.every((o) => o.kind === 'credit'));
});

test('打敗首領 → 777 拉霸三次；777 送傳說武將三選一', () => {
  // 虎牢關（首領）達標
  const run = playing({ stage: 2 });
  run.state.merit = 999; run.state.spinsLeft = 0;
  assert.equal(run.checkStageEnd().result, 'slot');
  assert.equal(run.state.slot.pulls, SLOT.pulls);
  const iSeven = SLOT.reel.indexOf('seven'), iBar = SLOT.reel.indexOf('bar'), iApple = SLOT.reel.indexOf('apple');
  run.randomInt = seq(iSeven, iSeven, iSeven, iBar, iBar, iBar, iSeven, iSeven, iApple, 0, 0, 0, 0, 0, 0);
  assert.equal(run.finishSlot().reason, 'pulls-left');
  const a = run.pull();
  assert.equal(a.outcome, '777');
  const c0 = run.credit;
  const b = run.pull();
  assert.equal(b.outcome, 'seal3');
  assert.equal(run.credit, c0 + 200);
  const t0 = run.state.tactics.length;
  const c = run.pull();
  assert.equal(c.outcome, 'two7');
  assert.equal(run.state.tactics.length, t0 + 1);
  assert.equal(run.pull().reason, 'no-pulls');
  assert.equal(run.finishSlot().legendary, true);
  assert.equal(run.state.phase, 'reward');
  assert.ok(run.state.offers.every((o) => o.kind === 'credit' || GENERALS.find((g) => g.id === o.id).rarity === 'legendary'));
});

test('拉霸機率：777 = 1/216，判定表涵蓋所有結果', () => {
  const n = SLOT.reel.length;
  let c777 = 0; let total = 0;
  for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) for (let c = 0; c < n; c++) {
    const r = [SLOT.reel[a], SLOT.reel[b], SLOT.reel[c]];
    const row = SLOT.table.find((x) => x.test(r));
    assert.ok(row);
    if (row.id === '777') c777++;
    total++;
  }
  assert.equal(total, 216);
  assert.equal(c777, 1);
});

test('最後一戰達標 → 勝利', () => {
  const run = playing({ stage: STAGES.length - 1 });
  run.state.merit = 1e6; run.state.spinsLeft = 0;
  assert.equal(run.checkStageEnd().result, 'victory');
  assert.equal(run.state.phase, 'victory');
});

test('猜大小計入戰功：貂蟬猜對 ×3；猜錯扣回這筆得分', () => {
  const run = playing({ generals: ['diaochan'], stage: 6, rng: seq(rollFor(APPLE), 2 /* n=3 小 */, rollFor(APPLE), 10 /* n=11 */) });
  run.bet('apple'); run.spin(); run.settle();   // 得分 5
  const g = run.guess('small');
  assert.equal(g.won, true);
  assert.equal(run.state.m.win, 15);
  assert.equal(run.state.merit, 15);
  run.collect();
  run.bet('apple'); run.spin(); run.settle();     // 再得 5，這次猜錯
  const merit = run.state.merit;
  const g2 = run.guess('small');
  assert.equal(g2.won, false);
  assert.equal(run.state.merit, merit - 5);
});

test('重押：把押注補成上一局', () => {
  const run = playing({ rng: seq(rollFor(SEVEN_BIG)) });
  run.bet('apple'); run.bet('apple'); run.bet('bell');
  run.spin(); run.settle();
  assert.equal(run.repeatBets().added, 3);
  assert.equal(run.state.m.bets.apple, 2);
  assert.equal(run.state.m.bets.bell, 1);
  assert.equal(run.repeatBets().reason, 'nothing-to-add');
});

test('撤退：結束這一輪', () => {
  const run = playing();
  assert.equal(run.retreat().ok, true);
  assert.equal(run.state.phase, 'defeat');
});

test('存檔：可存可讀；損毀與竄改安全還原', () => {
  const mem = new Map();
  const st = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, v) };
  const run = playing({ generals: ['guanyu'], rng: seq(rollFor(APPLE)) });
  run.state.tactics = ['lianhuan'];
  run.bet('apple'); run.spin();
  saveRun(st, run.snapshot());
  const { state, recovered } = loadRun(st);
  assert.equal(recovered, false);
  assert.deepEqual(state.generals, ['guanyu']);
  assert.equal(state.m.phase, 'spinning');
  const r2 = new Run(state);
  assert.equal(r2.settle().ok, true);
  for (const bad of ['{', 'null', JSON.stringify({ ...freshRun(), phase: 'nope' }), JSON.stringify({ ...run.snapshot(), generals: ['guanyu', 'guanyu'] }), JSON.stringify({ ...run.snapshot(), tactics: ['x'] }), JSON.stringify({ ...run.snapshot(), stage: 99 })]) {
    mem.set(RUN_SAVE_KEY, bad);
    const r = loadRun(st);
    assert.equal(r.recovered, true, bad.slice(0, 40));
    assert.equal(r.state.phase, 'title');
  }
  assert.ok(validateRun(run.snapshot()));
  assert.equal(PRIZE_LAMPS.length, 22);
});
