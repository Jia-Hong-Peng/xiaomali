// UI 控制器（三國小瑪莉）：把闖關規則（run.js）、跑燈動畫、音效、SVG 機台與卡牌彈窗串起來。
// 規則判定全在 run.js / engine.js，這裡只負責呈現與輸入。
import { totalBet } from './engine.js';
import { buildCabinet } from './cabinet.js';
import { buildSchedule, runSchedule, attractPattern } from './anim.js';
import { SYMBOLS, SYMBOL_BY_ID, LAMPS, SPIN, MAX_BET_PER_SYMBOL, BET_LAYOUT, ATTRACT } from './config.js';
import { SVGNS } from './art.js';
import { Run, loadRun, saveRun, LEFTOVER_PER_SPIN } from './run.js';
import { STAGES, LORDS, GENERAL_BY_ID, TACTIC_BY_ID, MAX_GENERALS } from './sanguo.js';
import { Overlay } from './overlay.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const META_KEY = 'xiaomali.sanguo.meta.v1';
const NUM_CN = ['一', '二', '三', '四', '五', '六', '七', '八'];
const FACTION_FILL = { shu: ['#1f6b3a', '#0e3a1e'], wei: ['#1f4a8a', '#0c2248'], wu: ['#9a1f1f', '#4a0c0c'], qun: ['#5a3a7a', '#2a1a3c'], none: ['#5a4a2a', '#2a1e0e'] };
const RARITY_STROKE = { common: '#9fb4cc', rare: '#b48cff', legendary: '#ffcf4a' };

function safeStorage() {
  try {
    const s = globalThis.localStorage;
    const k = '__xm_probe__';
    s.setItem(k, '1'); s.removeItem(k);
    return s;
  } catch { return null; }
}

function loadMeta(storage) {
  const base = { runs: 0, wins: 0, bestStage: 0, bestMerit: 0, soundOn: true };
  try {
    const raw = JSON.parse(storage.getItem(META_KEY) || 'null');
    if (!raw || typeof raw !== 'object') return base;
    const ok = (n) => Number.isInteger(n) && n >= 0 && n < 1e9;
    return {
      runs: ok(raw.runs) ? raw.runs : 0, wins: ok(raw.wins) ? raw.wins : 0,
      bestStage: ok(raw.bestStage) ? Math.min(raw.bestStage, STAGES.length) : 0,
      bestMerit: ok(raw.bestMerit) ? raw.bestMerit : 0,
      soundOn: typeof raw.soundOn === 'boolean' ? raw.soundOn : true,
    };
  } catch { return base; }
}

export class Game {
  constructor(root, { storage = safeStorage(), audio, powerOn = true, randomInt } = {}) {
    this.powerOnEnabled = powerOn;
    this._lastAct = performance.now();
    this._attracting = false;
    this._attractStep = 0;
    this._poweringOn = false;
    this.root = root;
    this.storage = storage;
    this.audio = audio;
    this.cab = buildCabinet(root);
    const { state, recovered } = loadRun(this.storage);
    this.run = new Run(state, randomInt ? { randomInt } : {});
    this.recovered = recovered;
    this.meta = loadMeta(this.storage);
    this.overlay = new Overlay(document.getElementById('overlay'), { audio });
    this.ui = {
      lock: false, spinner: null, displayCredit: null, displayWin: null,
      flash: null, flashTimer: null, onLamps: new Set(), timers: new Set(),
    };
    this.events = [];
    this._bind();
    this._init();
  }

  get machine() { return this.run.machine; }
  get state() { return this.run.state; }

  /* ---------- 初始化 ---------- */
  _init() {
    this.audio.setEnabled(this.meta.soundOn);
    if (this.state.m.phase === 'spinning') {
      // 跑燈中途離開：補完結算，不讓玩家靠重新整理逃避輸局
      const r = this.run.settle();
      this._log('recover-settle', r);
    }
    this._persist();
    this._lightIdle();
    this.render();
    if (this.recovered) this._flashMsg('存檔異常', '已重設', 3000);
    this._attractTimer = setInterval(() => this._attractTick(), ATTRACT.stepMs);
    if (this.powerOnEnabled) this._powerOn(() => this._showPhase());
    else this._showPhase();
  }

  _powerOn(done) {
    const c = this.cab;
    this._poweringOn = true;
    this.ui.lock = true;
    c.led.credit.set(88888); c.led.win.set(88888); c.spinsLed.set(88);
    Object.values(c.betDigits).forEach((d) => d.set(88));
    c.duDigits.set(88);
    const all = Array.from({ length: LAMPS.length }, (_, i) => i);
    this._swapLamps(new Set());
    all.forEach((i) => this._later(() => this._swapLamps(new Set(all.slice(0, i + 1))), 120 + i * 32));
    [0, 1].forEach((k) => {
      this._later(() => this._swapLamps(new Set()), 1050 + k * 320);
      this._later(() => this._swapLamps(new Set(all)), 1210 + k * 320);
    });
    this._later(() => {
      this.ui.lock = false;
      this._poweringOn = false;
      c.duDigits.set('');
      this._lastAct = performance.now();
      this._lightIdle();
      this.render();
      done && done();
    }, 1950);
  }

  _attractTick() {
    if (this._poweringOn) return;
    const can = !document.hidden && this.state.phase === 'title' && !this.overlay.open && !this.ui.lock
      && performance.now() - this._lastAct > ATTRACT.delay;
    if (can) {
      this._attracting = true;
      this._swapLamps(new Set(attractPattern(this._attractStep++)));
    } else if (this._attracting) {
      this._attracting = false;
      this._lightIdle();
    }
  }

  _log(type, data) { this.events.push({ type, data, t: Date.now() }); if (this.events.length > 300) this.events.shift(); }
  _persist() { if (this.storage) saveRun(this.storage, this.run.snapshot()); }
  _saveMeta() { try { this.storage && this.storage.setItem(META_KEY, JSON.stringify(this.meta)); } catch { /* 無痕模式 */ } }
  _later(fn, ms) {
    const id = setTimeout(() => { this.ui.timers.delete(id); fn(); }, ms);
    this.ui.timers.add(id);
    return id;
  }

  /* ---------- 依階段顯示彈窗 ---------- */
  _showPhase() {
    const s = this.state;
    switch (s.phase) {
      case 'lord':
        this.overlay.lords(LORDS, (id) => {
          this.run.chooseLord(id);
          this._log('lord', id);
          this._persist(); this.render(); this._showPhase();
        });
        break;
      case 'intro': {
        const st = this.run.stageInfo;
        const e = this.run.effects;
        this.overlay.intro({
          stageIndex: s.stage, stage: st, spins: st.spins + e.extraSpins, supply: st.supply + e.stageSupply,
          target: st.target, lord: s.lord, synergies: this.run.synergies,
        }, () => {
          this.overlay.hide();
          const r = this.run.beginStage();
          this._log('begin', r);
          if (this.run.boss) this.audio.lose(); else this.audio.startClick();
          this._persist();
          this._lightIdle();
          this._flashMsg(`第${NUM_CN[s.stage]}戰 ${this.run.stageInfo.name}`, `目標戰功 ${this.run.target}`, 2400);
          this.render();
        });
        break;
      }
      case 'reward':
        this.overlay.rewards(s.offers, {
          title: s.slot && s.slot.legendary ? '七星高照！傳說武將三選一' : '戰功達標！三選一',
          sub: `下一戰：${STAGES[s.stage + 1] ? STAGES[s.stage + 1].name : ''}`,
        }, (i) => {
          const r = this.run.pickReward(i);
          this._log('reward', r);
          if (!r.ok) { this.audio.reject(); return; }
          this._persist(); this.render(); this._showPhase();
        });
        break;
      case 'slot':
        this.overlay.slot({
          pullsLeft: s.slot.pulls,
          pull: () => { const r = this.run.pull(); this._log('pull', r); this._persist(); this.render(); return r; },
          onDone: () => {
            const r = this.run.finishSlot();
            this._log('finishSlot', r);
            if (!r.ok) { this.audio.reject(); return; }
            this._persist(); this.render(); this._showPhase();
          },
        });
        break;
      case 'victory':
      case 'defeat':
        this.overlay.result({
          victory: s.phase === 'victory', stats: s.stats, stageIndex: s.stage, stageName: this.run.stageInfo.name,
          meta: this.meta, retreated: !!s.retreated,
        }, () => this._newRun());
        break;
      default:
        this.overlay.hide();
    }
  }

  _recordMeta() {
    const s = this.state;
    if (s.recorded) return;
    s.recorded = true;
    this.meta.runs += 1;
    if (s.phase === 'victory') this.meta.wins += 1;
    this.meta.bestStage = Math.max(this.meta.bestStage, s.stats.stagesCleared + (s.phase === 'victory' ? 0 : 1));
    this.meta.bestMerit = Math.max(this.meta.bestMerit, s.stats.totalMerit);
    this._saveMeta();
    this._persist();
  }

  _newRun() {
    this.audio.coinInsert();
    this._flyCoin(() => {});
    this.run.newRun();
    this._log('newRun', true);
    this._persist();
    this._lightIdle();
    this.render();
    this._showPhase();
  }

  /** 戰役結束（達標、戰敗、復活）後的處理。 */
  _handleEnd(end) {
    if (!end) return;
    this._log('end', end);
    this._persist();
    if (end.result === 'revived') {
      this.audio.win(false);
      this._flashMsg('華佗妙手回春', '軍資 +60、局數 +5', 3000);
      return;
    }
    if (end.result === 'defeat') {
      this.audio.lose();
      this._recordMeta();
      this._later(() => this._showPhase(), 900);
      return;
    }
    if (end.result === 'victory') {
      this.audio.win(true);
      this._recordMeta();
      this._bigWinShow(new Set([this.state.m.lamp]));
      this._later(() => this._showPhase(), 2600);
      return;
    }
    // reward / slot
    this.audio.win(true);
    const extra = end.leftover ? `剩餘局數換軍資 +${end.leftover}` : '';
    this._flashMsg('戰功達標！', extra || '準備領賞', 0);
    this._later(() => this._showPhase(), 1100);
  }

  /* ---------- 事件綁定 ---------- */
  _bind() {
    const svg = this.cab.svg;
    this.active = new Map();
    svg.addEventListener('pointerdown', (e) => {
      if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
      const btn = e.target.closest('.btn');
      if (!btn) return;
      e.preventDefault();
      this.audio.unlock();
      this._press(btn);
      this.active.set(e.pointerId, btn);
      try { svg.setPointerCapture(e.pointerId); } catch { /* noop */ }
      const ok = this._act(btn.dataset.act, btn.dataset.arg);
      if (ok !== false && btn.dataset.act === 'bet') this._startRepeat(btn);
    });
    const up = (e) => {
      const btn = this.active.get(e.pointerId);
      if (btn) { this.active.delete(e.pointerId); this._release(btn); this._stopRepeat(btn); }
      this.audio.unlock();
    };
    svg.addEventListener('pointerup', up);
    svg.addEventListener('pointercancel', up);
    svg.addEventListener('contextmenu', (e) => e.preventDefault());
    svg.addEventListener('dblclick', (e) => e.preventDefault());
    ['gesturestart', 'gesturechange', 'gestureend'].forEach((n) => document.addEventListener(n, (e) => e.preventDefault()));
    document.addEventListener('touchend', () => this.audio.unlock(), { passive: true });
    document.addEventListener('keydown', (e) => { this._lastAct = performance.now(); this._onKey(e); });
    document.addEventListener('keyup', (e) => {
      const el = this._keyBtn; if (el && (e.key === ' ' || e.key === 'Enter' || this._keyMap(e.key))) { this._release(el); this._keyBtn = null; }
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { this.audio.suspend(); this.active.forEach((b) => this._stopRepeat(b)); return; }
      this.audio.resume();
      if (this.ui.spinner && !this.ui.spinner.done) this.ui.spinner.finishNow();
    });
  }

  _keyMap(key) {
    const k = key.toLowerCase();
    const idx = '12345678'.indexOf(k);
    if (idx >= 0 && k.length === 1) return { act: 'bet', arg: BET_LAYOUT[idx], id: `btn-bet-${BET_LAYOUT[idx]}` };
    if (k === 'q') return { act: 'collect', id: 'btn-collect' };
    if (k === 'w') return { act: 'repeat', id: 'btn-repeat' };
    if (k === 'c') return { act: 'coin', id: 'btn-coin' };
    if (k === ' ' || k === 'enter') return { act: 'start', id: 'btn-start' };
    if (k === 'arrowleft') return { act: 'small', id: 'btn-small' };
    if (k === 'arrowright') return { act: 'large', id: 'btn-large' };
    if (k === 'x') return { act: 'retreat', id: 'btn-retreat' };
    if (k === 'm') return { act: 'sound', id: 'btn-sound' };
    return null;
  }

  _onKey(e) {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (this.overlay.open) {
      if (this.overlay.key(e.key)) e.preventDefault();
      return;
    }
    let m = this._keyMap(e.key);
    const focused = document.activeElement && document.activeElement.closest && document.activeElement.closest('.btn');
    if (focused && (e.key === ' ' || e.key === 'Enter')) m = { act: focused.dataset.act, arg: focused.dataset.arg, id: focused.id };
    if (!m) return;
    e.preventDefault();
    this.audio.unlock();
    const el = this.cab.buttons[m.id];
    if (el) { this._press(el); this._keyBtn = el; }
    this._act(m.act, m.arg);
  }

  _press(btn) { btn.classList.add('down'); btn._downAt = performance.now(); }
  _release(btn) {
    const wait = Math.max(0, 90 - (performance.now() - (btn._downAt || 0)));
    setTimeout(() => btn.classList.remove('down'), wait);
  }

  _startRepeat(el) {
    this._stopRepeat(el);
    el._holdN = 0;
    const tick = () => {
      el._holdN += 1;
      const ok = this._act(el.dataset.act, el.dataset.arg);
      if (ok === false || !el.classList.contains('down')) { el._rep = null; return; }
      el._rep = setTimeout(tick, el._holdN < 6 ? 110 : el._holdN < 14 ? 70 : 40);
    };
    el._rep = setTimeout(tick, 420);
  }
  _stopRepeat(el) { if (el._rep) clearTimeout(el._rep); el._rep = null; }

  /* ---------- 動作分派 ---------- */
  _act(act, arg) {
    const a = this.audio;
    const s = this.state;
    this._lastAct = performance.now();
    if (this._attracting) { this._attracting = false; this._lightIdle(); }
    if (this.overlay.open && act !== 'sound') { a.reject(); return false; }
    if (!['sound', 'general', 'tactic'].includes(act) && !this.ui.lock && s.m.phase !== 'spinning') { clearTimeout(this.ui.flashTimer); this.ui.flash = null; }
    const idle = ['title', 'victory', 'defeat'].includes(s.phase);
    switch (act) {
      case 'coin':
        if (idle) { if (this.ui.lock) { a.reject(); return false; } this._newRun(); return true; }
        a.reject(); this._flashMsg('戰役進行中', '撤退後才能重開', 1500); return false;
      case 'start':
        if (idle) { if (this.ui.lock) { a.reject(); return false; } this._newRun(); return true; }
        return this._start();
      case 'bet': {
        if (this.ui.lock || s.phase !== 'play') { a.reject(); return false; }
        const r = this.run.bet(arg);
        this._log('bet', { arg, r });
        if (!r.ok) {
          a.reject();
          if (r.reason === 'insufficient-credit') this._flashMsg('軍資不足', s.m.win > 0 ? '先收分' : '用計策或撤退', 1600);
          else if (r.reason === 'max-bet') this._flashMsg('已達上限', `每門最多押 ${MAX_BET_PER_SYMBOL} 分`, 1600);
          else if (r.reason === 'busy') this._flashMsg('跑燈中', '', 800);
          return false;
        }
        a.betClick();
        this._persist(); this.render();
        return true;
      }
      case 'repeat': {
        if (this.ui.lock || s.phase !== 'play') { a.reject(); return false; }
        const r = this.run.repeatBets();
        this._log('repeat', r);
        if (!r.ok) { a.reject(); this._flashMsg('無法重押', r.reason === 'no-last-bets' ? '還沒有上一局' : r.reason === 'nothing-to-add' ? '押注已和上一局相同' : '軍資不足', 1400); return false; }
        a.betClick();
        this._persist(); this.render();
        return true;
      }
      case 'collect': return this._collect();
      case 'small':
      case 'large': return this._guess(act);
      case 'retreat':
        if (!['intro', 'play', 'reward', 'slot'].includes(s.phase) || s.m.phase === 'spinning' || this.ui.lock) { a.reject(); return false; }
        this.overlay.confirm('撤退會結束這一輪，確定嗎？', () => {
          this.run.retreat();
          this._log('retreat', true);
          this._recordMeta();
          this.audio.lose();
          this.render();
          this._showPhase();
        });
        return true;
      case 'general': {
        const i = Number(arg);
        const id = s.generals[i];
        if (!id) { a.reject(); return false; }
        this.overlay.card({ kind: 'general', id });
        return true;
      }
      case 'tactic': {
        const i = Number(arg);
        const id = s.tactics[i];
        if (!id) { a.reject(); return false; }
        const can = s.phase === 'play' && s.m.phase === 'idle' && !this.ui.lock && (!s.active || id === 'kurou');
        this.overlay.card({ kind: 'tactic', id }, {
          actionLabel: can ? (id === 'kurou' ? '立即使用' : '用在下一局') : null,
          note: can ? '' : s.active ? `已準備「${TACTIC_BY_ID[s.active].name}」，一次只能準備一張` : '只能在押注前使用',
          onAction: () => this._useTactic(i),
        });
        return true;
      }
      case 'sound': {
        this.meta.soundOn = !this.meta.soundOn;
        a.setEnabled(this.meta.soundOn);
        a.unlock();
        if (this.meta.soundOn) a.buttonClick();
        this._saveMeta(); this.render();
        return undefined;
      }
      default: return undefined;
    }
  }

  _useTactic(i) {
    const r = this.run.useTactic(i);
    this._log('tactic', r);
    if (!r.ok) { this.audio.reject(); return; }
    this.audio.blip(1.3);
    const t = TACTIC_BY_ID[r.id];
    this._flashMsg(t.name, r.immediate ? t.desc : '下一局生效', 2000);
    this._persist(); this.render();
  }

  _collect() {
    const s = this.state;
    if (this.ui.lock || s.m.phase !== 'win') { this.audio.reject(); return false; }
    const oldCredit = s.m.credit;
    const amount = s.m.win;
    const r = this.run.collect();
    this._log('collect', r);
    if (!r.ok) { this.audio.reject(); return false; }
    this.audio.startClick();
    this._persist();
    this._clearFlashes();
    this.ui.displayCredit = oldCredit;
    this.ui.displayWin = amount;
    this._rollTransfer(amount, oldCredit, () => this._handleEnd(r.end));
    return true;
  }

  _start() {
    const s = this.state;
    if (this.ui.lock) { this.audio.reject(); return false; }
    if (s.phase !== 'play' || s.m.phase === 'spinning') return false;
    if (s.m.phase === 'win') return this._collect();
    const r = this.run.spin();
    this._log('start', r);
    if (!r.ok) {
      this.audio.reject();
      const why = { 'no-bet': ['請先押分', '按下方圖案鍵'], 'no-spins': ['局數用完', ''], 'no-tax': ['軍資不足', '付不出呂布的過路費'] }[r.reason];
      if (why) this._flashMsg(why[0], why[1], 1600);
      return false;
    }
    this.audio.startClick();
    this._persist();
    this._clearFlashes();
    try { this._beginSpin(r); } catch (err) {
      console.error(err);
      this._swapLamps(new Set([r.target, ...r.bonus]));
      this._finalize(r);
    }
    return true;
  }

  /* ---------- 跑燈 ---------- */
  _beginSpin(res) {
    this._flashMsg('', '', 0);
    this.render();
    const steps = buildSchedule(res.from, res.target);
    this._swapLamps(new Set([res.from]));
    this.ui.spinner = runSchedule(steps, {
      onStep: (pos, i, n, delay) => {
        this._swapLamps(new Set([pos]));
        const speed = clamp01(1 - (delay - SPIN.fastDelay) / (SPIN.endDelay - SPIN.fastDelay));
        this.audio.tick(speed);
      },
      onDone: () => this._afterSpin(res),
    });
  }

  async _afterSpin(res) {
    this.ui.lock = true;
    this.audio.stop();
    this._log('spin-stopped', { target: res.target });
    if (res.bonus.length) {
      const om = LAMPS[res.target].symbol === 'oncemore';
      this.cab.msg1.textContent = om ? '錦囊妙計' : '火燒連營';
      this.cab.msg2.textContent = om ? `再送 ${res.bonus.length} 盞燈` : '左右兩盞一起結算';
      await sleep(600);
      const lit = new Set([res.target]);
      for (let k = 0; k < res.bonus.length; k++) {
        lit.add(res.bonus[k]);
        this._swapLamps(new Set(lit));
        this.audio.blip(1 + k * 0.14);
        await sleep(560);
      }
      await sleep(200);
    } else {
      await sleep(260);
    }
    this._finalize(res);
  }

  _finalize(res) {
    const r = this.run.settle();
    this._log('settle', r);
    this._persist();
    this.ui.lock = false;
    this.ui.spinner = null;
    const lit = new Set([res.target, ...res.bonus]);
    this._swapLamps(lit);
    if (!r.ok) { this.render(); return; }
    const refund = r.refund ? `　退還 ${r.refund}` : '';
    if (r.payout > 0) {
      const names = [...new Set(r.hits.map((h) => SYMBOL_BY_ID[h.symbol].name))];
      const net = r.payout - res.stake;
      const big = r.hits.some((h) => h.mult >= 30) || r.payout >= Math.max(100, res.stake * 10);
      r.hits.forEach((h) => this.cab.lamps[h.lamp].classList.add('flash'));
      if (net > 0) {
        this.audio.win(big);
        if (big) this._bigWinShow(lit);
        this._flashMsg(big ? '大捷！' : '中獎！', `${names.join('、')}　得 ${r.payout}${refund}`, 0);
      } else {
        // 押很多門時，就算有圖案中，這局仍可能是虧的：不要假裝贏了
        this.audio.blip(0.9);
        this._flashMsg(`得 ${r.payout}`, `本局淨 ${net}${refund}`, 0);
      }
      this.ui.displayWin = 0;
      this._rollNumber(0, r.payout, (v) => { this.ui.displayWin = v; this.cab.led.win.set(v); }, () => { this.ui.displayWin = null; this.render(); });
    } else {
      const sym = LAMPS[res.target].symbol;
      this._flashMsg('未中', `${sym === 'oncemore' ? '錦囊沒送到你押的' : `開出 ${SYMBOL_BY_ID[sym].name}`}${refund}`, 2200);
      this.render();
    }
    this._handleEnd(r.end);
  }

  _bigWinShow(finalLit) {
    this.ui.lock = true;
    let k = 0;
    const step = () => {
      if (k >= 18) { this._swapLamps(new Set(finalLit)); this.ui.lock = false; this.render(); return; }
      const odd = k % 2;
      this._swapLamps(new Set(Array.from({ length: LAMPS.length }, (_, i) => i).filter((i) => i % 2 === odd)));
      this.audio.blip(1 + (k % 6) * 0.12);
      k += 1;
      this._later(step, 140);
    };
    step();
  }

  /* ---------- 猜大小 ---------- */
  async _guess(side) {
    const s = this.state;
    if (this.ui.lock) { this.audio.reject(); return false; }
    if (s.m.phase !== 'win') { this.audio.reject(); this._flashMsg('比大小', '中獎後才能玩', 1500); return false; }
    const before = s.m.win;
    const r = this.run.guess(side);
    this._log('guess', r);
    if (!r.ok) { this.audio.reject(); return false; }
    this._persist();
    this.audio.buttonClick();
    this._clearFlashes();
    this.ui.lock = true;
    this.ui.displayWin = before;
    this.render();
    this._flashMsg('', '', 0);
    this.cab.msg2.textContent = side === 'small' ? '猜小 1–6' : '猜大 8–13';
    for (let i = 0; i < 9; i++) {
      this.cab.duDigits.set(1 + Math.floor(Math.random() * 13));
      this.cab.msg1.textContent = '比大小';
      this.audio.tick(0.85 - i * 0.07);
      await sleep(70 + i * 22);
    }
    this.audio.stop();
    this.cab.duDigits.set(r.n);
    this._later(() => this.cab.duDigits.set(''), 3200);
    await sleep(420);
    this.ui.lock = false;
    this.ui.displayWin = null;
    if (r.won) {
      this.audio.win(false);
      this._flashMsg('猜對了！', `得分 ${before} → ${r.win}`, 0);
      this.cab.led.win.set(r.win);
    } else {
      this.audio.lose();
      this._flashMsg(r.n === 7 ? '開 7' : '猜錯了', r.n === 7 ? '大小通吃' : `得分 ${before} 歸零`, 2600);
    }
    this.render();
    this._handleEnd(r.end);
    return true;
  }

  /* ---------- 燈 ---------- */
  _lightIdle() { this._swapLamps(new Set([this.state.m.lamp])); }
  _swapLamps(next) {
    for (const i of this.ui.onLamps) if (!next.has(i)) this.cab.lamps[i].classList.remove('on');
    for (const i of next) this.cab.lamps[i].classList.add('on');
    this.ui.onLamps = next;
  }
  _clearFlashes() { this.cab.lamps.forEach((l) => l.classList.remove('flash')); }

  /* ---------- 顯示 ---------- */
  _flashMsg(l1, l2, ms) {
    clearTimeout(this.ui.flashTimer);
    this.ui.flash = l1 || l2 ? { l1, l2 } : null;
    if (ms > 0) this.ui.flashTimer = setTimeout(() => { this.ui.flash = null; this.render(); }, ms);
    this.render();
  }

  _message() {
    const s = this.state;
    if (this.ui.flash) return this.ui.flash;
    if (s.phase === 'title') return { l1: '投幣開戰', l2: '按投幣器或 START' };
    if (s.phase === 'victory') return { l1: '天下一統', l2: '投幣再戰一輪' };
    if (s.phase === 'defeat') return { l1: '戰敗', l2: '投幣再戰一輪' };
    if (s.phase !== 'play') return { l1: '軍令', l2: '請在畫面上選擇' };
    if (s.m.phase === 'spinning') return { l1: '跑燈中', l2: '請稍候…' };
    if (s.m.phase === 'win') return { l1: `得分 ${s.m.win}`, l2: '收分　或　比大小' };
    const bet = totalBet(s.m.bets);
    const need = Math.max(0, this.run.target - s.merit);
    if (bet === 0) return { l1: '請押分', l2: `還差 ${need} 戰功・剩 ${s.spinsLeft} 局` };
    return { l1: '按 START', l2: `押分共 ${bet}${s.active ? `・${TACTIC_BY_ID[s.active].name}` : ''}` };
  }

  _renderCards() {
    const s = this.state;
    const face = (slot, item) => {
      const g = slot.querySelector('.card-face');
      if (!item) { g.innerHTML = ''; slot.classList.add('empty'); return; }
      slot.classList.remove('empty');
      const rect = slot.querySelector('rect');
      const x = Number(rect.getAttribute('x')), y = Number(rect.getAttribute('y'));
      const fill = FACTION_FILL[item.faction || 'none'];
      const stroke = RARITY_STROKE[item.rarity || 'common'];
      const gid = `cg-${slot.id}`;
      g.innerHTML = `<defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${fill[0]}"/><stop offset="1" stop-color="${fill[1]}"/></linearGradient></defs>
        <rect x="${x}" y="${y}" width="54" height="92" rx="7" fill="url(#${gid})" stroke="${stroke}" stroke-width="2.4"/>
        <rect x="${x + 4}" y="${y + 4}" width="46" height="84" rx="5" fill="none" stroke="#fff" stroke-opacity=".18"/>
        <text x="${x + 27}" y="${y + 50}" text-anchor="middle" font-family="'Noto Serif TC','Songti TC','PMingLiU',serif" font-weight="900" font-size="30" fill="#fff8e0">${item.glyph}</text>
        <text x="${x + 27}" y="${y + 78}" text-anchor="middle" font-family="'PingFang TC','Noto Sans TC','Microsoft JhengHei',sans-serif" font-weight="900" font-size="11" fill="${stroke}">${item.name}</text>`;
    };
    this.cab.genSlots.forEach((slot, i) => {
      const id = s.generals[i];
      const g = id && GENERAL_BY_ID[id];
      face(slot, g ? { glyph: g.glyph, name: g.name, faction: g.faction, rarity: g.rarity } : null);
      slot.setAttribute('aria-label', g ? `武將 ${g.name}：${g.desc}` : `武將欄位 ${i + 1}（空）`);
    });
    this.cab.tacSlots.forEach((slot, i) => {
      const id = s.tactics[i];
      const t = id && TACTIC_BY_ID[id];
      face(slot, t ? { glyph: t.glyph, name: t.name, faction: 'none', rarity: t.rarity } : null);
      slot.setAttribute('aria-label', t ? `計策 ${t.name}：${t.desc}` : `計策欄位 ${i + 1}（空）`);
    });
  }

  render() {
    const s = this.state;
    const m = s.m;
    const c = this.cab;
    const playing = s.phase === 'play';
    const bet = totalBet(m.bets);
    c.led.credit.set(s.phase === 'title' ? '' : (this.ui.displayCredit ?? m.credit));
    if (this.ui.displayWin == null) c.led.win.set(m.win > 0 ? m.win : '');
    c.spinsLed.set(playing ? s.spinsLeft : '');
    for (const sym of SYMBOLS) c.betDigits[sym.id].set(m.bets[sym.id] > 0 ? m.bets[sym.id] : '');

    // HUD
    const st = this.run.stageInfo;
    const showStage = !['title'].includes(s.phase) && st;
    c.hud.stage.textContent = showStage ? `第${NUM_CN[s.stage]}戰　${st.name}` : '三國小瑪莉';
    c.hud.boss.textContent = showStage && st.boss ? `首領 ${st.boss.name}：${st.boss.desc.replace(/^.*：/, '')}` : (s.phase === 'title' ? `最遠第 ${this.meta.bestStage} 戰・勝 ${this.meta.wins} / ${this.meta.runs} 輪` : '');
    const target = showStage ? st.target : 0;
    const merit = playing || s.phase === 'reward' || s.phase === 'slot' ? s.merit : 0;
    c.hud.bar.setAttribute('width', target ? (316 * clamp01(merit / target)).toFixed(1) : 0);
    c.hud.merit.textContent = showStage ? `${merit} / ${target}` : '';
    const lord = s.lord && GENERAL_BY_ID[s.lord];
    c.hud.info[0].textContent = lord ? `主公 ${lord.name}「${lord.title}」${lord.desc}` : '八場戰役・武將加成・打敗首領拉 777';
    c.hud.info[1].textContent = s.phase === 'title' ? '戰功沒達標就戰敗，從頭再來' : (s.active ? `已備計策：${TACTIC_BY_ID[s.active].name}` : `武將 ${s.generals.length}/${MAX_GENERALS}・提早達標每局 +${LEFTOVER_PER_SPIN} 軍資`);
    c.hud.info[2].textContent = s.phase === 'title' ? '小圖 ×2　大圖 ×最高倍　玉璽 ×100 最大獎' : (this.run.synergies.length ? `羈絆：${this.run.synergies.map((x) => x.name).join('、')}` : '');
    c.hud.synergy.textContent = this.run.synergies.map((x) => x.name).join(' ');
    c.hud.armed.textContent = s.active ? `備：${TACTIC_BY_ID[s.active].name}` : '';
    this._renderCards();

    const msg = this._message();
    if (!this.ui.lock || this.ui.flash) { c.msg1.textContent = msg.l1; c.msg2.textContent = msg.l2; }
    const live = document.getElementById('live');
    if (live) live.textContent = `${msg.l1} ${msg.l2}`;

    const spinning = m.phase === 'spinning';
    const busy = spinning || this.ui.lock;
    const setBtn = (id, { off = false, lit = false, ready = false, label } = {}) => {
      const b = c.buttons[id];
      if (!b) return;
      b.classList.toggle('off', off);
      b.classList.toggle('lit', lit);
      b.classList.toggle('ready', ready);
      b.setAttribute('aria-disabled', off ? 'true' : 'false');
      if (label) b.setAttribute('aria-label', label);
    };
    for (const sym of SYMBOLS) {
      const n = m.bets[sym.id];
      setBtn(`btn-bet-${sym.id}`, {
        off: !playing || busy || (m.phase !== 'win' && m.credit < 1) || n >= MAX_BET_PER_SYMBOL,
        lit: n > 0,
        label: `押${sym.name}，賠率${sym.mults.join('/')}倍，目前押${n}分`,
      });
    }
    const idle = ['title', 'victory', 'defeat'].includes(s.phase);
    setBtn('btn-start', { off: busy || (playing && m.phase === 'idle' && bet === 0) || (!playing && !idle), ready: !busy && (idle || (playing && (m.phase === 'win' || bet > 0))) });
    setBtn('btn-small', { off: busy || m.phase !== 'win', ready: !busy && m.phase === 'win' });
    setBtn('btn-large', { off: busy || m.phase !== 'win', ready: !busy && m.phase === 'win' });
    setBtn('btn-collect', { off: busy || m.phase !== 'win', ready: !busy && m.phase === 'win' });
    setBtn('btn-repeat', { off: busy || !playing || !s.lastBets || m.phase !== 'idle' });
    setBtn('btn-retreat', { off: busy || !['intro', 'play', 'reward', 'slot'].includes(s.phase) });
    setBtn('btn-coin', { off: busy || !idle });
    const snd = c.buttons['btn-sound'];
    snd.setAttribute('aria-checked', String(this.meta.soundOn));
    c.soundKnob.setAttribute('cx', this.meta.soundOn ? c.soundKnobX.on : c.soundKnobX.off);
    c.soundKnob.setAttribute('fill', this.meta.soundOn ? 'url(#gChrome)' : '#555');
    c.svg.classList.toggle('needcoin', !busy && idle && !this.overlay.open);
  }

  /* ---------- 小動畫 ---------- */
  _rollNumber(from, to, setter, done, maxMs = 1300) {
    const n = Math.max(1, to - from);
    const stepMs = Math.max(28, Math.min(80, maxMs / n));
    const inc = Math.max(1, Math.ceil(n / (maxMs / stepMs)));
    let v = from;
    const tick = () => {
      v = Math.min(to, v + inc);
      setter(v);
      if (v % 2 === 0) this.audio.tick(0.9);
      if (v < to) this._later(tick, stepMs); else done && done();
    };
    this._later(tick, stepMs);
  }

  _rollTransfer(amount, startCredit, done) {
    this.ui.lock = true;
    let moved = 0;
    const stepMs = Math.max(20, Math.min(60, 800 / Math.max(1, amount)));
    const inc = Math.max(1, Math.ceil(amount / (800 / stepMs)));
    const tick = () => {
      moved = Math.min(amount, moved + inc);
      this.cab.led.credit.set(startCredit + moved);
      this.cab.led.win.set(amount - moved > 0 ? amount - moved : '');
      if (moved % 2 === 0) this.audio.tick(0.9);
      if (moved < amount) this._later(tick, stepMs);
      else { this.ui.lock = false; this.ui.displayCredit = null; this.ui.displayWin = null; this.render(); done && done(); }
    };
    this._later(tick, stepMs);
  }

  _flyCoin(done) {
    const layer = this.cab.flyLayer;
    const g = document.createElementNS(SVGNS, 'g');
    g.innerHTML = `<ellipse rx="13" ry="13" fill="url(#gCoin)" stroke="#6f7473" stroke-width="1.4"/><ellipse rx="9.5" ry="9.5" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="1"/><text y="4" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="11" fill="#5a5f5e">10</text>`;
    layer.appendChild(g);
    const x0 = 430, y0 = 1066, x1 = 520, y1 = 40;
    const t0 = performance.now(), dur = 250;
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      g.remove();
      this.cab.slotLight.style.opacity = '1';
      this.cab.slotLamp.style.opacity = '1';
      setTimeout(() => { this.cab.slotLight.style.opacity = '0'; this.cab.slotLamp.style.opacity = '0'; }, 220);
      done && done();
    };
    const step = (now) => {
      const t = clamp01((now - t0) / dur);
      const e = 1 - (1 - t) ** 2;
      const x = x0 + (x1 - x0) * e;
      const y = y0 + (y1 - y0) * e - Math.sin(t * Math.PI) * 28;
      const sx = t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4 * 0.85;
      g.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(t * 40).toFixed(1)}) scale(${sx.toFixed(2)} 1)`);
      if (t < 1) requestAnimationFrame(step); else finish();
    };
    requestAnimationFrame(step);
    setTimeout(finish, dur + 120);
  }

  destroy() {
    clearInterval(this._attractTimer);
    this.ui.timers.forEach(clearTimeout);
  }
}
