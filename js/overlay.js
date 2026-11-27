// 卡牌風格的彈出畫面（HTML）：選主公、戰役開場、三選一、777 拉霸、結算、卡牌說明、確認。
// 所有規則仍由 run.js 判定；這裡只負責顯示與把玩家的選擇傳回去。
import { GENERAL_BY_ID, TACTIC_BY_ID, RARITY, SLOT, STAGES, THEME_NAMES } from './sanguo.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const FACTION = { shu: '蜀', wei: '魏', wu: '吳', qun: '群' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** 卡牌 HTML。item = { kind: 'lord'|'general'|'tactic'|'credit', id, amount } */
export function cardHtml(item, { index = null, compact = false } = {}) {
  let rarity = 'common', glyph = '糧', name = '', title = '', desc = '', kind = '', faction = 'none';
  if (item.kind === 'lord' || item.kind === 'general') {
    const g = GENERAL_BY_ID[item.id];
    rarity = g.rarity || 'legendary';
    glyph = g.glyph; name = g.name; title = g.title; desc = g.desc; faction = g.faction;
    kind = item.kind === 'lord' ? `主公・${FACTION[g.faction]}` : `武將・${FACTION[g.faction]}`;
  } else if (item.kind === 'tactic') {
    const t = TACTIC_BY_ID[item.id];
    rarity = t.rarity; glyph = t.glyph; name = t.name; desc = t.desc; kind = '計策';
  } else {
    name = '軍糧'; title = '補給'; desc = `軍資 +${item.amount}`; kind = '補給';
  }
  const tag = index !== null ? `data-i="${index}"` : '';
  return `<button type="button" class="card r-${rarity} f-${faction}${compact ? ' compact' : ''}" ${tag} aria-label="${esc(`${kind} ${name} ${title} ${desc}`)}">
    <span class="card-top"><span class="card-kind">${esc(kind)}</span><span class="card-rarity">${esc(item.kind === 'lord' ? '主公' : RARITY[rarity].name)}</span></span>
    <span class="card-glyph">${esc(glyph)}</span>
    <span class="card-name">${esc(name)}</span>
    ${title ? `<span class="card-title">${esc(title)}</span>` : ''}
    <span class="card-desc">${esc(desc)}</span>
    ${index !== null ? `<span class="card-key">${index + 1}</span>` : ''}
  </button>`;
}

const symIcon = (id, size = 64) => `<svg viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true"><use href="#sym-${id}"/></svg>`;

export class Overlay {
  constructor(el, { audio }) {
    this.el = el;
    this.audio = audio;
    this.open = false;
    this.kind = null;
    this.handlers = {};
    el.addEventListener('pointerdown', () => this.audio.unlock());
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-i],[data-act]');
      if (!b || b.disabled) return;
      if (b.dataset.i !== undefined && this.handlers.pick) { this.audio.betClick(); this.handlers.pick(Number(b.dataset.i)); }
      else if (b.dataset.act && this.handlers[b.dataset.act]) { this.audio.buttonClick(); this.handlers[b.dataset.act](); }
    });
  }

  _show(kind, html, handlers = {}) {
    this.kind = kind;
    this.handlers = handlers;
    this.el.innerHTML = `<div class="ov-panel ov-${kind}" role="dialog" aria-modal="true">${html}</div>`;
    this.el.hidden = false;
    this.open = true;
    requestAnimationFrame(() => {
      this.el.classList.add('show');
      const f = this.el.querySelector('[data-autofocus]') || this.el.querySelector('button');
      if (f) f.focus({ preventScroll: true });
    });
  }

  hide() {
    this.el.classList.remove('show');
    this.el.hidden = true;
    this.el.innerHTML = '';
    this.open = false;
    this.kind = null;
    this.handlers = {};
  }

  /** 鍵盤：1–3 選卡、Enter 觸發主要按鈕、Esc 關閉說明。 */
  key(k) {
    if (!this.open) return false;
    if (['1', '2', '3'].includes(k) && this.handlers.pick) {
      const b = this.el.querySelector(`[data-i="${Number(k) - 1}"]`);
      if (b) { b.click(); return true; }
    }
    if (k === 'Enter' || k === ' ') {
      const b = this.el.querySelector('[data-primary]');
      if (b && !b.disabled) { b.click(); return true; }
    }
    if (k === 'Escape' && this.handlers.close) { this.handlers.close(); return true; }
    return false;
  }

  lords(lords, onPick) {
    this._show('lords', `
      <h2 class="ov-title">選擇主公</h2>
      <p class="ov-sub">一輪八場戰役，戰功沒達標就戰敗重來。</p>
      <div class="cards">${lords.map((l, i) => cardHtml({ kind: 'lord', id: l.id }, { index: i })).join('')}</div>`,
    { pick: (i) => onPick(lords[i].id) });
  }

  intro({ stageIndex, stage, spins, supply, target, lord, synergies }, onGo) {
    const boss = stage.boss;
    this._show('intro', `
      <p class="ov-kicker">第 ${stageIndex + 1} 戰 / 共 ${STAGES.length} 戰</p>
      <h2 class="ov-title big">${esc(stage.name)}</h2>
      ${boss ? `<p class="ov-boss">首領 ${esc(boss.name)}｜${esc(boss.desc)}</p>` : ''}
      <dl class="ov-stats">
        <div><dt>目標戰功</dt><dd>${target}</dd></div>
        <div><dt>局數</dt><dd>${spins}</dd></div>
        <div><dt>補給</dt><dd>+${supply}</dd></div>
      </dl>
      <p class="ov-note">提早達標：每剩一局換 5 軍資。${boss ? '打敗首領可拉 777 拉霸三次。' : ''}</p>
      ${synergies.length ? `<p class="ov-note syn">羈絆：${synergies.map((s) => `${esc(s.name)}（${esc(s.desc)}）`).join('、')}</p>` : ''}
      <button type="button" class="ov-btn" data-act="go" data-primary data-autofocus>開戰</button>`,
    { go: onGo });
    void lord;
  }

  rewards(offers, { title = '戰功達標！三選一', sub = '' } = {}, onPick) {
    this._show('rewards', `
      <h2 class="ov-title">${esc(title)}</h2>
      ${sub ? `<p class="ov-sub">${esc(sub)}</p>` : ''}
      <div class="cards">${offers.map((o, i) => cardHtml(o, { index: i })).join('')}</div>`,
    { pick: onPick });
  }

  card(item, { actionLabel = null, onAction = null, note = '' } = {}) {
    this._show('card', `
      <div class="cards one">${cardHtml(item)}</div>
      ${note ? `<p class="ov-note">${esc(note)}</p>` : ''}
      <div class="ov-row">
        ${actionLabel ? `<button type="button" class="ov-btn" data-act="action" data-primary data-autofocus>${esc(actionLabel)}</button>` : ''}
        <button type="button" class="ov-btn ghost" data-act="close" ${actionLabel ? '' : 'data-primary data-autofocus'}>關閉</button>
      </div>`,
    { action: () => { this.hide(); onAction && onAction(); }, close: () => this.hide() });
  }

  confirm(text, onYes) {
    this._show('confirm', `
      <h2 class="ov-title">${esc(text)}</h2>
      <div class="ov-row">
        <button type="button" class="ov-btn danger" data-act="yes">確定</button>
        <button type="button" class="ov-btn ghost" data-act="close" data-primary data-autofocus>取消</button>
      </div>`,
    { yes: () => { this.hide(); onYes(); }, close: () => this.hide() });
  }

  result({ victory, stats, stageIndex, stageName, meta, retreated }, onAgain) {
    this._show('result', `
      <p class="ov-kicker">${victory ? '天下一統' : retreated ? '鳴金收兵' : `敗於 ${esc(stageName)}`}</p>
      <h2 class="ov-title big ${victory ? 'gold' : ''}">${victory ? '勝利' : '戰敗'}</h2>
      <dl class="ov-stats">
        <div><dt>通過戰役</dt><dd>${stats.stagesCleared} / ${STAGES.length}</dd></div>
        <div><dt>總戰功</dt><dd>${stats.totalMerit}</dd></div>
        <div><dt>最大單局</dt><dd>${stats.bestWin}</dd></div>
        <div><dt>局數</dt><dd>${stats.spins}</dd></div>
      </dl>
      <p class="ov-note">紀錄：最遠第 ${meta.bestStage} 戰・勝利 ${meta.wins} 次 / ${meta.runs} 輪</p>
      <button type="button" class="ov-btn" data-act="again" data-primary data-autofocus>再戰一輪</button>`,
    { again: onAgain });
    void stageIndex;
  }

  /**
   * 777 拉霸。pull() 由 run.js 決定結果；這裡只負責轉軸動畫。
   * api = { pullsLeft, pull: () => result, onDone }
   */
  slot(api) {
    const table = SLOT.table.map((row) => `<li><b>${esc(row.name)}</b>${esc(row.desc)}</li>`).join('');
    this._show('slot', `
      <p class="ov-kicker">打敗首領・獎勵關</p>
      <h2 class="ov-title">七星拉霸</h2>
      <div class="reels">${[0, 1, 2].map((i) => `<div class="reel" id="reel${i}">${symIcon('seven')}</div>`).join('')}</div>
      <p class="slot-result" id="slotResult" aria-live="polite">拉下拉桿試試手氣</p>
      <div class="ov-row">
        <button type="button" class="ov-btn" id="slotPull" data-act="pull" data-primary data-autofocus>拉！（剩 ${api.pullsLeft} 次）</button>
        <button type="button" class="ov-btn ghost" id="slotDone" data-act="done" hidden>領取獎勵</button>
      </div>
      <ul class="slot-table">${table}</ul>
      <p class="ov-note">每軸 6 種圖案（${SLOT.reel.map((s) => THEME_NAMES[s]).join('、')}）各 1/6；七星三連機率 1/216。</p>`,
    {
      pull: async () => {
        const btn = this.el.querySelector('#slotPull');
        if (!btn || btn.disabled) return;
        btn.disabled = true;
        const r = api.pull();
        if (!r || !r.ok) { btn.disabled = false; return; }
        await this._spinReels(r.reels);
        const res = this.el.querySelector('#slotResult');
        if (res) res.innerHTML = `<b>${esc(r.name)}</b>　${esc(r.desc)}`;
        if (r.outcome === '777') { this.audio.win(true); this.audio.coinPayout(16); } else if (['seal3', 'triple', 'two7'].includes(r.outcome)) this.audio.win(false); else this.audio.blip(r.outcome === 'one7' ? 1.2 : 0.8);
        if (r.pullsLeft > 0) {
          btn.textContent = `拉！（剩 ${r.pullsLeft} 次）`;
          btn.disabled = false;
        } else {
          btn.hidden = true;
          const done = this.el.querySelector('#slotDone');
          done.hidden = false; done.setAttribute('data-primary', ''); btn.removeAttribute('data-primary');
          done.focus({ preventScroll: true });
        }
        api.onPulled && api.onPulled(r);
      },
      done: () => api.onDone(),
    });
  }

  async _spinReels(final) {
    const reels = [0, 1, 2].map((i) => this.el.querySelector(`#reel${i}`));
    const pool = SLOT.reel;
    reels.forEach((r) => r && r.classList.add('spinning'));
    let k = 0;
    const stopAt = [700, 1000, 1300];
    const t0 = performance.now();
    while (performance.now() - t0 < stopAt[2]) {
      const t = performance.now() - t0;
      reels.forEach((r, i) => {
        if (!r) return;
        if (t < stopAt[i]) r.innerHTML = symIcon(pool[(k + i * 2) % pool.length]);
        else if (r.classList.contains('spinning')) { r.classList.remove('spinning'); r.innerHTML = symIcon(final[i]); this.audio.stop(); }
      });
      if (k % 2 === 0) this.audio.tick(0.8);
      k += 1;
      await sleep(70);
    }
    reels.forEach((r, i) => { if (r) { r.classList.remove('spinning'); r.innerHTML = symIcon(final[i]); } });
    this.audio.stop();
  }
}
