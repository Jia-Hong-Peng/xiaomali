// 三國小瑪莉 瀏覽器端對端測試：在 iframe 中載入真正的 index.html，以真實 DOM 事件操作。
// 開啟 http://127.0.0.1:8137/tests/e2e.html（先 `npm run serve`）。結果寫在頁面與 document.title。
import { LAMPS, NUM_LAMPS } from '../js/config.js';
import { STAGES, SLOT } from '../js/sanguo.js';
import { RUN_SAVE_KEY } from '../js/run.js';
import { AudioEngine } from '../js/audio.js';

const frame = document.getElementById('app');
const out = document.getElementById('out');
const results = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const W = () => frame.contentWindow;
const D = () => frame.contentDocument;
const G = () => W().__xiaomali.game;
const R = () => G().run;
const S = () => R().state;

function record(name, pass, detail = '') {
  results.push({ name, pass, detail });
  const tr = document.createElement('tr');
  tr.innerHTML = `<td class="${pass ? 'pass' : 'fail'}">${pass ? 'PASS' : 'FAIL'}</td><td>${name}</td><td>${String(detail).replace(/</g, '&lt;')}</td>`;
  out.appendChild(tr);
}
const check = (name, cond, detail) => record(name, !!cond, detail);
const navigate = (url) => new Promise((resolve) => { frame.onload = () => resolve(); frame.src = url; });

async function load({ clear = true, seed = null, quick = true } = {}) {
  await navigate(`../index.html?${quick ? 'quick&' : ''}x=${Math.random()}`);
  if (clear || seed !== null) {
    const ls = W().localStorage;
    if (clear) ls.clear();
    if (seed !== null) ls.setItem(RUN_SAVE_KEY, seed);
    await navigate(`../index.html?${quick ? 'quick&' : ''}y=${Math.random()}`);
  }
  for (let i = 0; i < 100 && !W().__xiaomali; i++) await sleep(30);
  await sleep(80);
}
function press(id, { hold = 30 } = {}) {
  const el = D().getElementById(id);
  const P = W().PointerEvent;
  const init = { bubbles: true, cancelable: true, pointerId: 7, button: 0, pointerType: 'touch', isPrimary: true };
  el.dispatchEvent(new P('pointerdown', init));
  setTimeout(() => el.dispatchEvent(new P('pointerup', init)), hold);
}
const ov = (sel) => D().querySelector(`#overlay ${sel}`);
const click = (sel) => { const b = ov(sel); if (!b) throw new Error(`no ${sel}`); b.click(); };
const waitFor = async (fn, ms = 15000, step = 25) => { const t0 = performance.now(); while (performance.now() - t0 < ms) { if (fn()) return true; await sleep(step); } return false; };
const forceRng = (...vals) => { let i = 0; R().randomInt = (n) => { const v = i < vals.length ? vals[i++] : 0; if (v >= n) throw new Error(`rng ${v}/${n}`); return v; }; };
const rollFor = (lamp) => LAMPS.slice(0, lamp).reduce((a, l) => a + l.weight, 0);
const total = (b) => Object.values(b).reduce((a, c) => a + c, 0);
const APPLE = 5;

/** 從標題一路進到第一戰（曹操）。 */
async function toFirstBattle(lordIndex = 1) {
  press('btn-start'); await sleep(250);
  click(`.card[data-i="${lordIndex}"]`); await sleep(250);
  click('[data-act="go"]'); await sleep(250);
}

async function run() {
  /* 版面 */
  await load();
  check('1. 標題畫面：階段為 title、HUD 顯示三國小瑪莉', S().phase === 'title' && D().getElementById('hudStage').textContent === '三國小瑪莉');
  check('版面1. 手機尺寸（390×844）無水平溢出', D().documentElement.scrollWidth <= W().innerWidth, `scrollW=${D().documentElement.scrollWidth}`);
  const box = D().getElementById('cabinet').getBoundingClientRect();
  check('版面2. 機台完整落在視窗內且保持比例', box.right <= W().innerWidth + 0.5 && box.bottom <= W().innerHeight + 0.5 && Math.abs(box.width / box.height - 600 / 1180) < 0.01, `${box.width.toFixed(0)}x${box.height.toFixed(0)}`);
  const sizes = ['btn-bet-apple', 'btn-start', 'btn-collect', 'btn-repeat', 'btn-small', 'btn-retreat', 'btn-coin'].map((id) => {
    const r = D().querySelector(`#${id} .hit`).getBoundingClientRect(); return [id, Math.round(r.width), Math.round(r.height)];
  });
  check('版面3. 機台按鍵觸控目標 ≥ 44×44 CSS px', sizes.every(([, w, h]) => w >= 44 && h >= 44), JSON.stringify(sizes));
  const slot = D().querySelector('#gen-0 .hit').getBoundingClientRect();
  check('版面4. 卡槽觸控目標 ≥ 36×60 CSS px（六格並排的上限）', slot.width >= 36 && slot.height >= 60, `${Math.round(slot.width)}x${Math.round(slot.height)}`);

  /* 開局流程 */
  press('btn-start'); await sleep(300);
  check('2. 按 START → 選主公彈窗，三張主公卡', S().phase === 'lord' && G().overlay.kind === 'lords' && D().querySelectorAll('#overlay .card').length === 3);
  { const KE = W().KeyboardEvent; W().document.dispatchEvent(new KE('keydown', { key: '2', bubbles: true })); }
  await sleep(300);
  check('3. 鍵盤 2 選曹操 → 戰役開場', S().lord === 'caocao' && S().phase === 'intro' && G().overlay.kind === 'intro');
  click('[data-act="go"]'); await sleep(250);
  check('4. 開戰：軍資 100、第一戰 10 局、彈窗關閉', S().phase === 'play' && S().m.credit === 100 && S().spinsLeft === STAGES[0].spins && !G().overlay.open, JSON.stringify({ c: S().m.credit, sp: S().spinsLeft }));

  /* 押注、防重入、燈停在預定位置、派彩一次 */
  for (let i = 0; i < 3; i++) { press('btn-bet-apple'); await sleep(40); }
  check('5. 押分：軍資 -3、押注 3', S().m.credit === 97 && S().m.bets.apple === 3);
  forceRng(rollFor(APPLE));
  const seq = []; let last = '';
  const poll = setInterval(() => { const k = [...G().ui.onLamps].sort((a, b) => a - b).join(','); if (k !== last) { last = k; seq.push(k); } }, 8);
  press('btn-start'); press('btn-start'); await sleep(20); press('btn-start');
  await sleep(150);
  check('6. 連按 START 三次只跑一局', G().events.filter((e) => e.type === 'start' && e.data.ok).length === 1 && S().spinsLeft === STAGES[0].spins - 1);
  press('btn-bet-bell'); press('btn-retreat');
  const done = await waitFor(() => S().m.phase !== 'spinning', 20000);
  clearInterval(poll);
  await sleep(400);
  const singles = seq.filter((k) => k && !k.includes(',')).map(Number);
  let stepsOk = singles.length > 48;
  for (let i = 1; i < singles.length; i++) if (((singles[i] - singles[i - 1] + NUM_LAMPS) % NUM_LAMPS) !== 1) { stepsOk = false; break; }
  check('7. 燈逐格前進並停在引擎預定的燈位', done && [...G().ui.onLamps].includes(APPLE) && stepsOk, `steps=${singles.length}`);
  check('7b. 跑燈中押注與撤退被擋下', S().m.bets.bell === 0 && !G().overlay.open);
  check('8. 中獎：仙桃 ×5 × 3 = 15，進入得分狀態、戰功 15', S().m.phase === 'win' && S().m.win === 15 && S().merit === 15, JSON.stringify({ win: S().m.win, merit: S().merit }));
  press('btn-collect');
  await waitFor(() => G().overlay.kind === 'rewards', 6000);
  await sleep(300);
  check('9. 收分：戰功達標（15）→ 剩餘局數換軍資 → 三選一', S().phase === 'reward' && G().overlay.kind === 'rewards' && D().querySelectorAll('#overlay .card').length === 3,
    JSON.stringify({ phase: S().phase, credit: S().m.credit }));
  check('9b. 軍資 = 97 + 15 + 剩 9 局 × 5', S().m.credit === 97 + 15 + 9 * 5, `credit=${S().m.credit}`);

  /* 三選一 → 下一戰 */
  const offer = S().offers[0];
  click('.card[data-i="0"]'); await sleep(300);
  check('10. 選卡後進入第二戰開場', S().stage === 1 && S().phase === 'intro' && (offer.kind !== 'general' || S().generals.includes(offer.id)), JSON.stringify(offer));
  click('[data-act="go"]'); await sleep(250);

  /* 重押 */
  press('btn-bet-orange'); await sleep(40); press('btn-bet-orange'); await sleep(40);
  forceRng(rollFor(15)); // 七星 ×40，沒押 → 未中
  press('btn-start');
  await waitFor(() => S().m.phase === 'idle' && !G().ui.lock, 20000); await sleep(300);
  press('btn-repeat'); await sleep(100);
  check('11. 重押：押注恢復為上一局（美酒 2）', S().m.bets.orange === 2);

  /* 計策 */
  S().tactics = ['lianhuan'];
  G().render();
  press('tac-0'); await sleep(250);
  check('12. 點計策卡 → 說明彈窗，可使用', G().overlay.kind === 'card' && !!ov('[data-act="action"]'));
  click('[data-act="action"]'); await sleep(200);
  check('12b. 計策準備好、卡槽清空', S().active === 'lianhuan' && S().tactics.length === 0 && !G().overlay.open);

  /* 首領 → 拉霸 */
  S().stage = 2; S().merit = 999;
  G()._handleEnd(R().checkStageEnd());
  await sleep(1500);
  check('13. 打敗首領 → 七星拉霸彈窗', S().phase === 'slot' && G().overlay.kind === 'slot');
  const iSeven = SLOT.reel.indexOf('seven');
  forceRng(iSeven, iSeven, iSeven);
  click('#slotPull'); await sleep(1700);
  check('14. 拉霸七星三連 → 七星高照、標記傳說', S().slot.results[0].outcome === '777' && S().slot.legendary === true && ov('#slotResult').textContent.includes('七星高照'));
  forceRng(0, 1, 2, 0, 1, 2);
  click('#slotPull'); await sleep(1700);
  click('#slotPull'); await sleep(1700);
  check('14b. 拉完三次出現「領取獎勵」', !ov('#slotDone').hidden && S().slot.pulls === 0);
  click('#slotDone'); await sleep(300);
  check('15. 777 → 傳說武將三選一', S().phase === 'reward' && G().overlay.kind === 'rewards' && D().querySelector('#overlay .ov-title').textContent.includes('傳說'));

  /* 撤退與結算 */
  G().overlay.hide();
  press('btn-retreat'); await sleep(250);
  check('16. 撤退要確認', G().overlay.kind === 'confirm');
  click('[data-act="yes"]'); await sleep(400);
  check('16b. 確認後戰敗結算彈窗、紀錄 +1 輪', S().phase === 'defeat' && G().overlay.kind === 'result' && G().meta.runs === 1);
  click('[data-act="again"]'); await sleep(400);
  check('17. 再戰一輪 → 回到選主公', S().phase === 'lord' && G().overlay.kind === 'lords' && S().stats.spins === 0);

  /* 存檔 */
  click('.card[data-i="0"]'); await sleep(200);
  click('[data-act="go"]'); await sleep(200);
  press('btn-bet-apple'); await sleep(60);
  const snap = JSON.stringify(S());
  await load({ clear: false });
  check('18. 重新載入：闖關狀態一致', JSON.stringify(S()) === snap && !G().overlay.open, `phase=${S().phase}`);
  forceRng(rollFor(15));
  press('btn-start'); await sleep(300);
  const saved = JSON.parse(W().localStorage.getItem(RUN_SAVE_KEY));
  await load({ clear: false });
  check('19. 跑燈中重新整理：補完結算、局數已扣、押注已收', S().m.phase === 'idle' && total(S().m.bets) === 0 && S().spinsLeft === saved.spinsLeft, `spins=${S().spinsLeft}/${saved.spinsLeft}`);
  for (const bad of ['{{', 'null', JSON.stringify({ v: 1, phase: 'play' })]) {
    await load({ clear: true, seed: bad });
    if (!(S().phase === 'title' && G().recovered)) { check('20. 損毀存檔安全還原', false, bad); break; }
  }
  check('20. 損毀存檔安全還原為標題', S().phase === 'title');

  /* 氛圍 */
  await load();
  W().__xiaomali.ATTRACT.delay = 300;
  await sleep(1500);
  const a1 = [...G().ui.onLamps].join(','); await sleep(400); const a2 = [...G().ui.onLamps].join(',');
  check('21. 標題畫面待機燈光秀', G()._attracting && a1 !== a2);
  await navigate(`../index.html?p=${Math.random()}`); for (let i = 0; i < 100 && !W().__xiaomali; i++) await sleep(30);
  await sleep(500);
  check('22. 開機自我檢測期間鎖定', G().ui.lock === true && G()._poweringOn === true);
  await sleep(2100);
  check('22b. 自我檢測後解除', G().ui.lock === false);

  /* 音效 */
  const names = ['coinInsert', 'betClick', 'startClick', 'buttonClick', 'reject', 'tick', 'stop', 'blip', 'win', 'lose', 'coinPayout'];
  const peaks = {}; let audioOk = true;
  for (const n of names) {
    const ctx = new OfflineAudioContext(1, 44100 * 4, 44100);
    const eng = new AudioEngine({ ctx });
    eng.master.gain.cancelScheduledValues(0); eng.master.gain.setValueAtTime(0.9, 0);
    if (n === 'coinPayout') eng.coinPayout(30); else if (n === 'win') eng.win(true); else if (n === 'tick') eng.tick(0.2); else eng[n]();
    const d = (await ctx.startRendering()).getChannelData(0);
    let pk = 0; for (let i = 0; i < d.length; i++) pk = Math.max(pk, Math.abs(d[i]));
    peaks[n] = +pk.toFixed(3);
    if (!(pk > 0.01 && pk < 0.98)) audioOk = false;
  }
  check('23. 音效離線渲染：皆有聲音、不爆音', audioOk, JSON.stringify(peaks));
  press('btn-sound'); await sleep(80);
  check('23b. 音效開關寫入紀錄', G().meta.soundOn === false && JSON.parse(W().localStorage.getItem('xiaomali.sanguo.meta.v1')).soundOn === false);

  /* 無障礙與美術 */
  check('24. 所有實體按鍵與卡槽皆有 aria-label 與 role', [...D().querySelectorAll('.btn')].every((b) => b.getAttribute('aria-label') && b.getAttribute('role')), `${D().querySelectorAll('.btn').length} 個`);
  check('25. 24 個跑燈、無 emoji', D().querySelectorAll('.lamp').length === 24 && !/[\u{1F300}-\u{1FAFF}]/u.test(D().body.innerHTML));

  const failed = results.filter((r) => !r.pass);
  const sum = `${results.length - failed.length}/${results.length} 通過${failed.length ? `，失敗：${failed.map((f) => f.name).join('；')}` : ''}`;
  document.getElementById('summary').textContent = sum;
  document.title = failed.length ? `E2E FAIL ${sum}` : `E2E PASS ${sum}`;
  window.__e2e = { results, done: true };
}

run().catch((e) => {
  record('測試腳本例外', false, e.stack || e);
  document.title = 'E2E FAIL (exception)';
  window.__e2e = { results, done: true, error: String(e) };
});
