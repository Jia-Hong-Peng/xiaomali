// 三國闖關（肉鴿）的資料：主公、武將、計策、戰役、777 拉霸。純資料，無 DOM。
// 本模式是原創的遊戲設計（SIMULATED），不是任何歷史機台的規則；所有效果都明列在卡牌上，沒有隱藏機率。

/** 盤面八種圖案在三國版的名稱（內部 id 不變，方便沿用引擎與測試）。 */
export const THEME_NAMES = {
  apple: '仙桃', orange: '美酒', papaya: '戰馬', bell: '戰鼓',
  watermelon: '帥旗', star: '虎符', seven: '七星', bar: '玉璽', oncemore: '錦囊',
};
export const THEME_SHORT = {
  apple: '桃', orange: '酒', papaya: '馬', bell: '鼓', watermelon: '旗', star: '符', seven: '七星', bar: '玉璽',
};

export const RARITY = {
  common: { name: '普通', weight: 60 },
  rare: { name: '稀有', weight: 30 },
  legendary: { name: '傳說', weight: 10 },
};

/**
 * 效果欄位：
 *   mult: { 圖案id: 倍率 }           該圖案派彩乘上倍率
 *   bonusLamps: n                   錦囊多送 n 盞燈
 *   extraSpins: n                   每場戰役局數 +n
 *   stageSupply: n                  每場戰役開始時軍資 +n
 *   bigOnly: true                   大圖 ×2、小圖不派彩
 *   lastThree: 2                    每場最後 3 局派彩 ×2
 *   streak: 0.5                     每連續 1 局未中，下次中獎 +50%（中獎後歸零）
 *   guessFactor: 3                  猜大小猜對 ×3（原本 ×2）
 *   revive: true                    戰敗時復活一次
 *   refundPerSpin: n                每局退還 n 分押注
 */
export const LORDS = [
  { id: 'liubei', name: '劉備', title: '仁德', glyph: '劉', faction: 'shu', desc: '每場戰役開始時軍資 +30', effect: { stageSupply: 30 } },
  { id: 'caocao', name: '曹操', title: '奸雄', glyph: '曹', faction: 'wei', desc: '玉璽派彩 ×2', effect: { mult: { bar: 2 } } },
  { id: 'sunquan', name: '孫權', title: '坐斷東南', glyph: '孫', faction: 'wu', desc: '仙桃派彩 ×2', effect: { mult: { apple: 2 } } },
];

export const GENERALS = [
  { id: 'guanyu', name: '關羽', title: '武聖', glyph: '關', faction: 'shu', rarity: 'rare', desc: '七星派彩 ×2', effect: { mult: { seven: 2 } } },
  { id: 'zhangfei', name: '張飛', title: '萬人敵', glyph: '張', faction: 'shu', rarity: 'common', desc: '美酒派彩 ×2', effect: { mult: { orange: 2 } } },
  { id: 'zhaoyun', name: '趙雲', title: '常勝將軍', glyph: '趙', faction: 'shu', rarity: 'rare', desc: '錦囊多送 1 盞燈', effect: { bonusLamps: 1 } },
  { id: 'machao', name: '馬超', title: '錦馬超', glyph: '馬', faction: 'shu', rarity: 'common', desc: '戰馬派彩 ×2', effect: { mult: { papaya: 2 } } },
  { id: 'huangzhong', name: '黃忠', title: '老當益壯', glyph: '黃', faction: 'shu', rarity: 'common', desc: '每場最後 3 局派彩 ×2', effect: { lastThree: 2 } },
  { id: 'zhugeliang', name: '諸葛亮', title: '臥龍', glyph: '亮', faction: 'shu', rarity: 'legendary', desc: '每場戰役局數 +3', effect: { extraSpins: 3 } },
  { id: 'zhouyu', name: '周瑜', title: '美周郎', glyph: '瑜', faction: 'wu', rarity: 'rare', desc: '帥旗派彩 ×3', effect: { mult: { watermelon: 3 } } },
  { id: 'taishici', name: '太史慈', title: '信義篤烈', glyph: '慈', faction: 'wu', rarity: 'common', desc: '戰鼓派彩 ×2', effect: { mult: { bell: 2 } } },
  { id: 'ganning', name: '甘寧', title: '錦帆賊', glyph: '甘', faction: 'wu', rarity: 'common', desc: '每局退還 1 分押注', effect: { refundPerSpin: 1 } },
  { id: 'lvbu', name: '呂布', title: '飛將', glyph: '布', faction: 'qun', rarity: 'legendary', desc: '大圖派彩 ×2，小圖不派彩', effect: { bigOnly: true } },
  { id: 'diaochan', name: '貂蟬', title: '閉月', glyph: '蟬', faction: 'qun', rarity: 'rare', desc: '猜大小猜對 ×3', effect: { guessFactor: 3 } },
  { id: 'huatuo', name: '華佗', title: '神醫', glyph: '佗', faction: 'qun', rarity: 'rare', desc: '戰敗時復活一次：軍資 +60、局數 +5', effect: { revive: true } },
  { id: 'simayi', name: '司馬懿', title: '冢虎', glyph: '懿', faction: 'wei', rarity: 'legendary', desc: '每連續 1 局未中，下次中獎派彩 +50%', effect: { streak: 0.5 } },
  { id: 'xuchu', name: '許褚', title: '虎痴', glyph: '褚', faction: 'wei', rarity: 'common', desc: '虎符派彩 ×2', effect: { mult: { star: 2 } } },
];

/** 羈絆：同時擁有指定武將（含主公）時生效。 */
export const SYNERGIES = [
  { id: 'taoyuan', name: '桃園結義', need: ['liubei', 'guanyu', 'zhangfei'], min: 3, desc: '仙桃派彩 ×3', effect: { mult: { apple: 3 } } },
  { id: 'wuhu', name: '五虎上將', need: ['guanyu', 'zhangfei', 'zhaoyun', 'machao', 'huangzhong'], min: 3, desc: '所有派彩 ×1.3', effect: { all: 1.3 } },
  { id: 'chibi', name: '赤壁聯軍', need: ['zhouyu', 'zhugeliang'], min: 2, desc: '錦囊再多送 1 盞燈', effect: { bonusLamps: 1 } },
];

export const TACTICS = [
  { id: 'caochuan', name: '草船借箭', glyph: '借', rarity: 'common', desc: '下一局押注不扣軍資（結算後全數退還）' },
  { id: 'kongcheng', name: '空城計', glyph: '空', rarity: 'common', desc: '下一局若沒中獎，押注全數退還' },
  { id: 'lianhuan', name: '連環計', glyph: '連', rarity: 'rare', desc: '下一局派彩 ×2' },
  { id: 'huoshao', name: '火燒連營', glyph: '火', rarity: 'rare', desc: '下一局停燈位置左右兩盞燈也一起結算' },
  { id: 'dongfeng', name: '借東風', glyph: '風', rarity: 'legendary', desc: '下一局燈必定停在錦囊（再一次）' },
  { id: 'kurou', name: '苦肉計', glyph: '苦', rarity: 'common', desc: '立即失去 20 軍資，本場局數 +2' },
];

/**
 * 戰役：spins 局數上限、target 目標戰功（本場派彩累計）、supply 開場補給、boss 首領規則。
 * boss.rule：tax = 每局額外扣軍資；noSmall = 小圖不派彩；noBonus = 錦囊不送燈。
 */
export const STAGES = [
  { id: 'huangjin', name: '黃巾之亂', spins: 10, target: 15, supply: 0 },
  { id: 'dongzhuo', name: '討伐董卓', spins: 10, target: 35, supply: 20 },
  { id: 'hulao', name: '虎牢關', spins: 10, target: 70, supply: 20, boss: { name: '呂布', rule: 'tax', value: 2, desc: '呂布坐鎮：每局額外扣 2 軍資' } },
  { id: 'guandu', name: '官渡之戰', spins: 10, target: 170, supply: 30 },
  { id: 'changban', name: '長坂坡', spins: 9, target: 290, supply: 30 },
  { id: 'chibi', name: '赤壁之戰', spins: 10, target: 380, supply: 40, boss: { name: '曹操大軍', rule: 'noSmall', desc: '連環戰船：小圖不派彩' } },
  { id: 'dingjun', name: '定軍山', spins: 9, target: 1200, supply: 40 },
  { id: 'wuzhang', name: '五丈原', spins: 10, target: 2400, supply: 50, boss: { name: '司馬懿', rule: 'noBonus', desc: '堅守不出：錦囊不送燈' } },
];

export const START_CREDIT = 100;
export const MAX_GENERALS = 6;
export const MAX_TACTICS = 3;
export const REVIVE = { credit: 60, spins: 5 };

/**
 * 777 拉霸（打敗首領後的獎勵關）：三軸，每軸 6 種圖案等機率（各 1/6），拉 3 次。
 * 結果依序判定，取第一個符合的：
 */
export const SLOT = {
  pulls: 3,
  reel: ['seven', 'bar', 'apple', 'orange', 'papaya', 'bell'],
  table: [
    { id: '777', name: '七星高照', test: (r) => r.every((s) => s === 'seven'), reward: { legendary: true }, desc: '傳說武將三選一' },
    { id: 'seal3', name: '三璽歸一', test: (r) => r.every((s) => s === 'bar'), reward: { credit: 200 }, desc: '軍資 +200' },
    { id: 'triple', name: '三連', test: (r) => r[0] === r[1] && r[1] === r[2], reward: { credit: 80 }, desc: '軍資 +80' },
    { id: 'two7', name: '雙七', test: (r) => r.filter((s) => s === 'seven').length === 2, reward: { tactic: true }, desc: '隨機計策一張' },
    { id: 'one7', name: '單七', test: (r) => r.filter((s) => s === 'seven').length === 1, reward: { credit: 20 }, desc: '軍資 +20' },
    { id: 'none', name: '未中', test: () => true, reward: { credit: 5 }, desc: '軍資 +5' },
  ],
};

export const GENERAL_BY_ID = Object.fromEntries([...LORDS, ...GENERALS].map((g) => [g.id, g]));
export const TACTIC_BY_ID = Object.fromEntries(TACTICS.map((t) => [t.id, t]));
