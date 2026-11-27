// 三國闖關（肉鴿）狀態機。純邏輯、可注入亂數、無 DOM。
// 一輪 = 選主公 → 8 場戰役（每場有局數上限與目標戰功）→ 過關三選一拿武將或計策 → 打敗首領進 777 拉霸。
// 戰功沒達標就戰敗，這一輪結束，從頭再來。
import { Machine, cryptoRandomInt, emptyBets, totalBet, defaultState } from './engine.js';
import { validateState } from './storage.js';
import { SYMBOL_BY_ID, MAX_CREDIT, SYMBOL_IDS } from './config.js';
import {
  LORDS, GENERALS, TACTICS, STAGES, SYNERGIES, SLOT, RARITY, START_CREDIT, MAX_GENERALS, MAX_TACTICS, REVIVE,
  GENERAL_BY_ID, TACTIC_BY_ID,
} from './sanguo.js';

export const RUN_VERSION = 1;
export const RUN_SAVE_KEY = 'xiaomali.sanguo.v1';
export const PHASES = ['title', 'lord', 'intro', 'play', 'reward', 'slot', 'victory', 'defeat'];
export const LEFTOVER_PER_SPIN = 5; // 提早達標時，每剩一局換 5 軍資

const fail = (reason) => ({ ok: false, reason });

export function freshRun() {
  const m = defaultState('2000-01-01');
  m.credit = 0;
  m.pocket = 0;
  return {
    v: RUN_VERSION,
    phase: 'title',
    lord: null,
    stage: 0,
    spinsLeft: 0,
    merit: 0,
    generals: [],
    tactics: [],
    active: null,
    revived: false,
    streak: 0,
    lastBets: null,
    offers: [],
    slot: null,
    spinCtx: null,
    stats: { spins: 0, bestWin: 0, totalMerit: 0, stagesCleared: 0 },
    m,
  };
}

/** 小圖（×2 的燈）判定：該圖案有多種倍數，且這盞燈是最低倍。 */
export function isSmallLamp(symbol, mult) {
  const mults = SYMBOL_BY_ID[symbol].mults;
  return mults.length > 1 && mult === Math.min(...mults);
}

export class Run {
  constructor(state = freshRun(), { randomInt = cryptoRandomInt } = {}) {
    this.state = state;
    this.randomInt = randomInt;
    this.machine = new Machine(state.m, { randomInt: (n) => this.randomInt(n) });
  }

  snapshot() { return JSON.parse(JSON.stringify(this.state)); }

  get stageInfo() { return STAGES[this.state.stage] || null; }
  get boss() { return this.stageInfo && this.stageInfo.boss ? this.stageInfo.boss : null; }
  get credit() { return this.state.m.credit; }
  set credit(v) { this.state.m.credit = Math.max(0, Math.min(MAX_CREDIT, Math.floor(v))); }
  get target() { return this.stageInfo ? this.stageInfo.target : 0; }

  /** 擁有的所有人物（主公 + 武將）。 */
  get roster() { return [this.state.lord, ...this.state.generals].filter(Boolean); }

  get synergies() {
    const have = new Set(this.roster);
    return SYNERGIES.filter((s) => s.need.filter((id) => have.has(id)).length >= s.min);
  }

  /** 合併主公、武將與羈絆的效果。 */
  get effects() {
    const e = { mult: {}, all: 1, bonusLamps: 0, extraSpins: 0, stageSupply: 0, bigOnly: false, lastThree: 1, streak: 0, guessFactor: 2, revive: false, refundPerSpin: 0 };
    const sources = [...this.roster.map((id) => GENERAL_BY_ID[id].effect), ...this.synergies.map((s) => s.effect)];
    for (const x of sources) {
      for (const [sym, m] of Object.entries(x.mult || {})) e.mult[sym] = (e.mult[sym] || 1) * m;
      if (x.all) e.all *= x.all;
      e.bonusLamps += x.bonusLamps || 0;
      e.extraSpins += x.extraSpins || 0;
      e.stageSupply += x.stageSupply || 0;
      if (x.bigOnly) e.bigOnly = true;
      if (x.lastThree) e.lastThree = Math.max(e.lastThree, x.lastThree);
      e.streak += x.streak || 0;
      if (x.guessFactor) e.guessFactor = Math.max(e.guessFactor, x.guessFactor);
      if (x.revive) e.revive = true;
      e.refundPerSpin += x.refundPerSpin || 0;
    }
    return e;
  }

  /** 依武將、計策、首領規則調整每筆派彩。回傳新的 hits（金額可能為 0，引擎會濾掉）。 */
  modifyHits(hits, ctx) {
    const e = this.effects;
    const boss = this.boss;
    return hits.map((h) => {
      let f = (e.mult[h.symbol] || 1) * e.all;
      const small = isSmallLamp(h.symbol, h.mult);
      if (e.bigOnly) f = small ? 0 : f * 2;
      if (boss && boss.rule === 'noSmall' && small) f = 0;
      if (ctx.lastThree) f *= e.lastThree;
      if (e.streak > 0 && ctx.streak > 0) f *= 1 + e.streak * ctx.streak;
      if (ctx.tactic === 'lianhuan') f *= 2;
      return { ...h, amount: Math.floor(h.amount * f) };
    });
  }

  /* ---------- 開局 ---------- */
  newRun() {
    const fresh = freshRun();
    fresh.phase = 'lord';
    this.state = fresh;
    this.machine = new Machine(fresh.m, { randomInt: (n) => this.randomInt(n) });
    return { ok: true };
  }

  chooseLord(id) {
    if (this.state.phase !== 'lord') return fail('bad-phase');
    if (!LORDS.some((l) => l.id === id)) return fail('unknown-lord');
    this.state.lord = id;
    this.credit = START_CREDIT;
    this.state.stage = 0;
    this.state.phase = 'intro';
    return { ok: true };
  }

  beginStage() {
    const s = this.state;
    if (s.phase !== 'intro') return fail('bad-phase');
    const st = this.stageInfo;
    const e = this.effects;
    s.spinsLeft = st.spins + e.extraSpins;
    s.merit = 0;
    s.streak = 0;
    s.active = null;
    const supply = st.supply + e.stageSupply;
    this.credit = this.credit + supply;
    s.phase = 'play';
    return { ok: true, supply };
  }

  /* ---------- 押注與跑燈 ---------- */
  canAct() { return this.state.phase === 'play' && this.state.m.phase !== 'spinning'; }

  bet(symbol) {
    if (this.state.phase !== 'play') return fail('bad-phase');
    return this.machine.addBet(symbol);
  }

  /** 重押：把押注補到和上一局一樣。 */
  repeatBets() {
    const s = this.state;
    if (s.phase !== 'play' || s.m.phase !== 'idle') return fail('busy');
    if (!s.lastBets) return fail('no-last-bets');
    let added = 0;
    for (const id of SYMBOL_IDS) {
      const need = (s.lastBets[id] || 0) - s.m.bets[id];
      for (let k = 0; k < need; k++) {
        const r = this.machine.addBet(id);
        if (!r.ok) return added > 0 ? { ok: true, added, partial: true } : r;
        added += 1;
      }
    }
    return added > 0 ? { ok: true, added } : fail('nothing-to-add');
  }

  spin() {
    const s = this.state;
    if (s.phase !== 'play') return fail('bad-phase');
    if (s.m.phase !== 'idle') return fail('busy');
    if (s.spinsLeft <= 0) return fail('no-spins');
    if (totalBet(s.m.bets) <= 0) return fail('no-bet');
    const tax = this.boss && this.boss.rule === 'tax' ? this.boss.value : 0;
    if (this.credit < tax) return fail('no-tax');
    const e = this.effects;
    const ctx = { lastThree: s.spinsLeft <= 3, streak: s.streak, tactic: s.active };
    const r = this.machine.start({
      extraBonus: e.bonusLamps,
      forceOnceMore: s.active === 'dongfeng',
      noBonus: !!(this.boss && this.boss.rule === 'noBonus'),
      adjacent: s.active === 'huoshao',
      modify: (hits) => this.modifyHits(hits, ctx),
    });
    if (!r.ok) return r;
    this.credit = this.credit - tax;
    s.spinsLeft -= 1;
    s.lastBets = { ...s.m.bets };
    s.spinCtx = { tactic: s.active, stake: r.stake, tax };
    s.active = null;
    s.stats.spins += 1;
    return { ...r, tax, tactic: s.spinCtx.tactic };
  }

  /** 結算（冪等）。 */
  settle() {
    const s = this.state;
    const ctx = s.spinCtx || { tactic: null, stake: 0 };
    const r = this.machine.settle();
    if (!r.ok) return r;
    const e = this.effects;
    let refund = 0;
    if (ctx.tactic === 'caochuan') refund += ctx.stake;
    if (ctx.tactic === 'kongcheng' && r.payout === 0) refund += ctx.stake;
    if (e.refundPerSpin) refund += Math.min(e.refundPerSpin, ctx.stake);
    refund = Math.min(refund, ctx.stake);
    this.credit = this.credit + refund;
    s.streak = r.payout > 0 ? 0 : s.streak + 1;
    s.merit += r.payout;
    s.stats.totalMerit += r.payout;
    s.stats.bestWin = Math.max(s.stats.bestWin, r.payout);
    s.spinCtx = null;
    const end = s.m.phase === 'idle' ? this.checkStageEnd() : null;
    return { ...r, refund, end };
  }

  collect() {
    const r = this.machine.collect();
    if (!r.ok) return r;
    return { ...r, end: this.checkStageEnd() };
  }

  guess(side) {
    const s = this.state;
    if (s.phase !== 'play') return fail('bad-phase');
    const before = s.m.win;
    const r = this.machine.guess(side, this.effects.guessFactor);
    if (!r.ok) return r;
    if (r.won) {
      s.merit += r.win - before;
      s.stats.totalMerit += r.win - before;
      s.stats.bestWin = Math.max(s.stats.bestWin, r.win);
    } else {
      s.merit = Math.max(0, s.merit - before);
    }
    const end = s.m.phase === 'idle' ? this.checkStageEnd() : null;
    return { ...r, end };
  }

  useTactic(index) {
    const s = this.state;
    if (s.phase !== 'play' || s.m.phase === 'spinning') return fail('busy');
    const id = s.tactics[index];
    if (!id) return fail('no-tactic');
    if (id === 'kurou') {
      if (this.credit < 20) return fail('no-credit');
      this.credit = this.credit - 20;
      s.spinsLeft += 2;
      s.tactics.splice(index, 1);
      return { ok: true, id, immediate: true };
    }
    if (s.active) return fail('already-armed');
    s.active = id;
    s.tactics.splice(index, 1);
    return { ok: true, id };
  }

  /* ---------- 戰役結束 ---------- */
  /** 在 idle 時檢查：達標就提早結束；局數用完或沒軍資可押就判定勝負。 */
  checkStageEnd() {
    const s = this.state;
    if (s.phase !== 'play' || s.m.phase !== 'idle') return null;
    const reached = s.merit >= this.target;
    const broke = this.credit + totalBet(s.m.bets) <= 0
      || (this.boss && this.boss.rule === 'tax' && this.credit + totalBet(s.m.bets) <= this.boss.value);
    if (!reached && s.spinsLeft > 0 && !broke) return null;
    // 退還還沒跑的押注、收回未用的計策
    this.credit = this.credit + totalBet(s.m.bets);
    s.m.bets = emptyBets();
    if (s.active && s.tactics.length < MAX_TACTICS) s.tactics.push(s.active);
    s.active = null;
    if (reached) return this.stageCleared();
    if (this.effects.revive && !s.revived) {
      s.revived = true;
      this.credit = this.credit + REVIVE.credit;
      s.spinsLeft += REVIVE.spins;
      return { result: 'revived' };
    }
    s.phase = 'defeat';
    return { result: 'defeat' };
  }

  stageCleared() {
    const s = this.state;
    const leftover = s.spinsLeft * LEFTOVER_PER_SPIN;
    this.credit = this.credit + leftover;
    s.stats.stagesCleared += 1;
    s.spinsLeft = 0;
    if (s.stage >= STAGES.length - 1) {
      s.phase = 'victory';
      return { result: 'victory', leftover };
    }
    if (this.stageInfo.boss) {
      s.phase = 'slot';
      s.slot = { pulls: SLOT.pulls, results: [], legendary: false };
      return { result: 'slot', leftover };
    }
    s.phase = 'reward';
    s.offers = this.rollOffers();
    return { result: 'reward', leftover };
  }

  retreat() {
    const s = this.state;
    if (!['intro', 'play', 'reward', 'slot'].includes(s.phase)) return fail('bad-phase');
    if (s.m.phase === 'spinning') return fail('busy');
    s.phase = 'defeat';
    s.retreated = true;
    return { ok: true };
  }

  /* ---------- 獎勵 ---------- */
  weightedPick(items) {
    const total = items.reduce((a, it) => a + RARITY[it.rarity].weight, 0);
    let r = this.randomInt(total);
    for (const it of items) {
      r -= RARITY[it.rarity].weight;
      if (r < 0) return it;
    }
    return items[items.length - 1];
  }

  /** 三選一：未擁有的武將、計策；不足時補軍資。 */
  rollOffers({ legendary = false } = {}) {
    const s = this.state;
    const owned = new Set(this.roster);
    let pool = [];
    if (s.generals.length < MAX_GENERALS) {
      pool.push(...GENERALS.filter((g) => !owned.has(g.id) && (!legendary || g.rarity === 'legendary')).map((g) => ({ kind: 'general', id: g.id, rarity: g.rarity })));
    }
    if (!legendary && s.tactics.length < MAX_TACTICS) {
      pool.push(...TACTICS.map((t) => ({ kind: 'tactic', id: t.id, rarity: t.rarity })));
    }
    const offers = [];
    while (offers.length < 3 && pool.length) {
      const pick = this.weightedPick(pool);
      offers.push(pick);
      pool = pool.filter((p) => !(p.kind === pick.kind && p.id === pick.id));
    }
    while (offers.length < 3) offers.push({ kind: 'credit', id: 'credit', rarity: 'common', amount: legendary ? 300 : 40 + s.stage * 15 });
    return offers;
  }

  pickReward(index) {
    const s = this.state;
    if (s.phase !== 'reward') return fail('bad-phase');
    const o = s.offers[index];
    if (!o) return fail('no-offer');
    if (o.kind === 'general') {
      if (s.generals.length >= MAX_GENERALS) return fail('generals-full');
      s.generals.push(o.id);
    } else if (o.kind === 'tactic') {
      if (s.tactics.length >= MAX_TACTICS) return fail('tactics-full');
      s.tactics.push(o.id);
    } else {
      this.credit = this.credit + o.amount;
    }
    s.offers = [];
    s.slot = null;
    s.stage += 1;
    s.phase = 'intro';
    return { ok: true, offer: o };
  }

  /* ---------- 777 拉霸 ---------- */
  pull() {
    const s = this.state;
    if (s.phase !== 'slot' || !s.slot || s.slot.pulls <= 0) return fail('no-pulls');
    const reels = [0, 1, 2].map(() => SLOT.reel[this.randomInt(SLOT.reel.length)]);
    const outcome = SLOT.table.find((row) => row.test(reels));
    const rw = outcome.reward;
    let gained = null;
    if (rw.credit) { this.credit = this.credit + rw.credit; gained = { credit: rw.credit }; }
    if (rw.tactic) {
      if (s.tactics.length < MAX_TACTICS) {
        const t = TACTICS[this.randomInt(TACTICS.length)];
        s.tactics.push(t.id);
        gained = { tactic: t.id };
      } else {
        this.credit = this.credit + 30;
        gained = { credit: 30 };
      }
    }
    if (rw.legendary) { s.slot.legendary = true; gained = { legendary: true }; }
    s.slot.pulls -= 1;
    s.slot.results.push({ reels, outcome: outcome.id });
    return { ok: true, reels, outcome: outcome.id, name: outcome.name, desc: outcome.desc, gained, pullsLeft: s.slot.pulls };
  }

  finishSlot() {
    const s = this.state;
    if (s.phase !== 'slot' || !s.slot || s.slot.pulls > 0) return fail('pulls-left');
    s.phase = 'reward';
    s.offers = this.rollOffers({ legendary: s.slot.legendary });
    return { ok: true, legendary: s.slot.legendary };
  }
}

/* ---------- 存檔驗證 ---------- */
const isInt = (n, lo, hi) => Number.isInteger(n) && n >= lo && n <= hi;

export function validateRun(raw) {
  if (!raw || typeof raw !== 'object' || raw.v !== RUN_VERSION) return null;
  if (!PHASES.includes(raw.phase)) return null;
  if (raw.lord !== null && !LORDS.some((l) => l.id === raw.lord)) return null;
  if (raw.phase !== 'title' && raw.phase !== 'lord' && !raw.lord) return null;
  if (!isInt(raw.stage, 0, STAGES.length - 1)) return null;
  if (!isInt(raw.spinsLeft, 0, 99) || !isInt(raw.merit, 0, MAX_CREDIT * 10) || !isInt(raw.streak, 0, 999)) return null;
  if (!Array.isArray(raw.generals) || raw.generals.length > MAX_GENERALS || !raw.generals.every((g) => GENERALS.some((x) => x.id === g))) return null;
  if (new Set(raw.generals).size !== raw.generals.length) return null;
  if (!Array.isArray(raw.tactics) || raw.tactics.length > MAX_TACTICS || !raw.tactics.every((t) => TACTIC_BY_ID[t])) return null;
  if (raw.active !== null && !TACTIC_BY_ID[raw.active]) return null;
  if (typeof raw.revived !== 'boolean') return null;
  if (!Array.isArray(raw.offers)) return null;
  if (raw.phase === 'reward' && raw.offers.length !== 3) return null;
  for (const o of raw.offers) {
    if (!o || !['general', 'tactic', 'credit'].includes(o.kind)) return null;
    if (o.kind === 'general' && !GENERALS.some((g) => g.id === o.id)) return null;
    if (o.kind === 'tactic' && !TACTIC_BY_ID[o.id]) return null;
    if (o.kind === 'credit' && !isInt(o.amount, 1, 10000)) return null;
  }
  if (raw.phase === 'slot' && (!raw.slot || !isInt(raw.slot.pulls, 0, SLOT.pulls))) return null;
  if (!raw.stats || !['spins', 'bestWin', 'totalMerit', 'stagesCleared'].every((k) => isInt(raw.stats[k], 0, 1e9))) return null;
  const m = validateState(raw.m, { trustHits: true });
  if (!m) return null;
  if (raw.lastBets !== null && raw.lastBets !== undefined) {
    if (typeof raw.lastBets !== 'object' || !SYMBOL_IDS.every((id) => isInt(raw.lastBets[id] ?? 0, 0, 50))) return null;
  }
  return { ...JSON.parse(JSON.stringify(raw)), m, lastBets: raw.lastBets ?? null, spinCtx: raw.spinCtx ?? null };
}

export function loadRun(storage) {
  let text = null;
  try { text = storage ? storage.getItem(RUN_SAVE_KEY) : null; } catch { text = null; }
  if (text == null) return { state: freshRun(), recovered: false };
  try {
    const clean = validateRun(JSON.parse(text));
    if (clean) return { state: clean, recovered: false };
  } catch { /* 往下 */ }
  return { state: freshRun(), recovered: true };
}

export function saveRun(storage, state) {
  try { storage.setItem(RUN_SAVE_KEY, JSON.stringify(state)); return true; } catch { return false; }
}

export { STAGES, LORDS, GENERALS, TACTICS, SLOT };
