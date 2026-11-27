// 三國小瑪莉機台外觀（由木紋水果瑪莉改版）：以單一 SVG（viewBox 600x1180）繪製，所有實體零件皆為可操作的 SVG 群組。
// 版面依參考機台照片（reference/）：玻璃窗上緣兩組紅色七段顯示（中獎分 / 投幣分）、
// 棋盤下緣一排「最高倍數 + 圖案 + 各門押分計數」、面板上兩排圓形橘色街機按鍵
// （PAY、WIN↔CREDIT、DOUBLE UP BET、START；八個押分鍵分兩組）、右上角金屬投幣器。
import {
  SVGNS, symbolDefs, MARY_ART, sevenSegment, woodTexture, grainTexture, graniteTexture, scratches, shade,
} from './art.js';
import { LAMPS, SYMBOL_BY_ID, ONCE_MORE, BET_LAYOUT } from './config.js';

export const VB_W = 600;
export const VB_H = 1180;

const RING_X = 30, RING_Y = 180, CELL = 540 / 7;
const FONT_SANS = "'PingFang TC','Noto Sans TC','Microsoft JhengHei','Heiti TC',sans-serif";
const FONT_SERIF = "'Noto Serif TC','Songti TC','PMingLiU','Microsoft JhengHei',serif";

/** 燈位索引 → 棋盤格座標（順時針，從左上角開始）。 */
export function lampCell(i) {
  if (i <= 6) return { col: i, row: 0 };
  if (i <= 12) return { col: 6, row: i - 6 };
  if (i <= 18) return { col: 6 - (i - 12), row: 6 };
  return { col: 0, row: 6 - (i - 18) };
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const maxMult = (id) => Math.max(...SYMBOL_BY_ID[id].mults);

function screw(x, y, r = 4.2, rot = 0) {
  return `<g transform="translate(${x} ${y}) rotate(${rot})"><circle r="${r}" fill="url(#gScrew)" stroke="#2a1a0c" stroke-width=".8"/><path d="M${-r * 0.7} 0H${r * 0.7}" stroke="#2a2018" stroke-width="1.3"/></g>`;
}

function defs(woodUrl, grainUrl, graniteUrl) {
  return `
  ${symbolDefs()}
  ${graniteUrl ? `<pattern id="pGranite" patternUnits="userSpaceOnUse" width="128" height="128"><image href="${graniteUrl}" width="128" height="128"/></pattern>` : ''}
  <linearGradient id="gKeyTop" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f1eee6"/><stop offset=".55" stop-color="#d6d1c4"/><stop offset="1" stop-color="#b9b3a3"/></linearGradient>
  <linearGradient id="gKeySide" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7f7a6c"/><stop offset=".18" stop-color="#b4aea0"/><stop offset=".82" stop-color="#a7a193"/><stop offset="1" stop-color="#6c675a"/></linearGradient>
  <pattern id="pWood" patternUnits="userSpaceOnUse" width="${VB_W}" height="${VB_H}">
    ${woodUrl ? `<image href="${woodUrl}" width="${VB_W}" height="${VB_H}" preserveAspectRatio="none"/>` : `<rect width="${VB_W}" height="${VB_H}" fill="#4a2a17"/>`}
  </pattern>
  ${grainUrl ? `<pattern id="pGrain" patternUnits="userSpaceOnUse" width="192" height="192"><image href="${grainUrl}" width="192" height="192"/></pattern>` : ''}
  <linearGradient id="gBrass" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#f6e29a"/><stop offset=".3" stop-color="#c79a36"/><stop offset=".6" stop-color="#8a6118"/><stop offset=".85" stop-color="#d8b259"/><stop offset="1" stop-color="#7a5514"/>
  </linearGradient>
  <linearGradient id="gChrome" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#fbfbf8"/><stop offset=".25" stop-color="#b9bdc0"/><stop offset=".55" stop-color="#6a6f74"/><stop offset=".8" stop-color="#c9cdd0"/><stop offset="1" stop-color="#8c9094"/>
  </linearGradient>
  <linearGradient id="gMech" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#8d9297"/><stop offset=".25" stop-color="#e9ecee"/><stop offset=".55" stop-color="#b3b8bc"/><stop offset="1" stop-color="#7b8085"/>
  </linearGradient>
  <linearGradient id="gBarFill" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffcf4a"/><stop offset="1" stop-color="#ff6a1a"/></linearGradient>
  <linearGradient id="gPlate" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4ecd2"/><stop offset="1" stop-color="#e0d4aa"/></linearGradient>
  <radialGradient id="gScrew" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#f3e9c8"/><stop offset=".6" stop-color="#a08a52"/><stop offset="1" stop-color="#4a3a1a"/></radialGradient>
  <linearGradient id="gSign" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#ffe9a0"/><stop offset=".5" stop-color="#ffc94a"/><stop offset="1" stop-color="#f0962a"/>
  </linearGradient>
  <linearGradient id="gCell" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f8f0d6"/><stop offset="1" stop-color="#e3d3a4"/></linearGradient>
  <radialGradient id="gCellLit" cx=".5" cy=".5" r=".8"><stop offset="0" stop-color="#fff6d0"/><stop offset=".6" stop-color="#ffd27a"/><stop offset="1" stop-color="#ff9a4a"/></radialGradient>
  <radialGradient id="gHalo" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffd0a0" stop-opacity=".95"/><stop offset=".4" stop-color="#ff5a2a" stop-opacity=".6"/><stop offset="1" stop-color="#ff2a10" stop-opacity="0"/></radialGradient>
  <radialGradient id="gLampOff" cx=".38" cy=".32" r=".85"><stop offset="0" stop-color="#8a2a20"/><stop offset=".6" stop-color="#4a100c"/><stop offset="1" stop-color="#220806"/></radialGradient>
  <radialGradient id="gLampOn" cx=".45" cy=".4" r=".7"><stop offset="0" stop-color="#fff4e0"/><stop offset=".35" stop-color="#ff9a60"/><stop offset="1" stop-color="#ff2a14"/></radialGradient>
  <linearGradient id="gGlass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".55" stop-color="#fff" stop-opacity=".03"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <linearGradient id="gBoard" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#14100f"/><stop offset="1" stop-color="#0a0807"/></linearGradient>
  <linearGradient id="gCenter" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a73c8"/><stop offset=".6" stop-color="#1f5fb0"/><stop offset="1" stop-color="#174a8c"/></linearGradient>
  <radialGradient id="gVignette" cx=".5" cy=".5" r=".75"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".5"/></radialGradient>
  <linearGradient id="gTray" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f3337"/><stop offset=".45" stop-color="#6d7379"/><stop offset="1" stop-color="#3c4146"/></linearGradient>
  <radialGradient id="gCoin" cx=".35" cy=".3" r=".85"><stop offset="0" stop-color="#fbfbf6"/><stop offset=".5" stop-color="#c3c6c4"/><stop offset="1" stop-color="#7d8180"/></radialGradient>
  <radialGradient id="gSlotLamp" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffe9b0"/><stop offset=".5" stop-color="#ff7a2a" stop-opacity=".8"/><stop offset="1" stop-color="#ff3a10" stop-opacity="0"/></radialGradient>
  <filter id="fGlow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1.6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  <clipPath id="cpTray"><rect x="104" y="1090" width="392" height="52" rx="10"/></clipPath>
  <clipPath id="cpCenter"><rect x="114" y="264" width="372" height="372"/></clipPath>
  <clipPath id="cpGlass"><rect x="26" y="106" width="548" height="698" rx="3"/></clipPath>`;
}

/* ---------- 零件 ---------- */
function lampCellMarkup(i) {
  const lamp = LAMPS[i];
  const { col, row } = lampCell(i);
  const x = RING_X + col * CELL, y = RING_Y + row * CELL;
  const cx = x + CELL / 2, cy = y + CELL / 2;
  // 燈在格子「朝向中央」的一側（參考照片：紅色小方燈在圖案與中央畫面之間）
  const dx = col === 0 ? 1 : col === 6 ? -1 : 0;
  const dy = row === 0 ? 1 : row === 6 ? -1 : 0;
  const lx = cx + dx * (CELL / 2 - 11), ly = cy + dy * (CELL / 2 - 11);
  const isOm = lamp.symbol === ONCE_MORE;
  const ix = cx - dx * 5, iy = cy - dy * 5 + 1;
  // 小倍率（×2）用較小的圖案，大倍率用大圖案；格子上不印倍數（照片如此，倍數印在棋盤下緣）
  const mults = isOm ? [] : SYMBOL_BY_ID[lamp.symbol].mults;
  const small = mults.length > 1 && lamp.mult === Math.min(...mults);
  const size = isOm ? 62 : small ? 30 : lamp.symbol === 'bar' ? 50 : 46;
  const art = lamp.symbol === 'bar' && lamp.mult === 50 ? 'bar50' : lamp.symbol === 'bar' && lamp.mult === 100 ? 'bar100' : isOm ? 'oncemore' : lamp.symbol;
  const icon = `<use href="#sym-${art}" x="${ix - size / 2}" y="${iy - size / 2}" width="${size}" height="${size}"/>`;
  const tag = '';
  return `
  <g class="lamp" id="lamp-${i}" data-lamp="${i}">
    <rect x="${x + 2.5}" y="${y + 2.5}" width="${CELL - 5}" height="${CELL - 5}" rx="4" fill="url(#gCell)" stroke="#6e5026" stroke-width="1.6"/>
    <g class="lit"><rect x="${x + 2.5}" y="${y + 2.5}" width="${CELL - 5}" height="${CELL - 5}" rx="4" fill="url(#gCellLit)" fill-opacity=".62"/></g>
    ${icon}${tag}
    <rect x="${lx - 7}" y="${ly - 7}" width="14" height="14" rx="3" fill="url(#gLampOff)" stroke="#120504" stroke-width="1.2"/>
    <g class="lit">
      <circle cx="${lx}" cy="${ly}" r="27" fill="url(#gHalo)"/>
      <rect x="${lx - 6.5}" y="${ly - 6.5}" width="13" height="13" rx="3" fill="url(#gLampOn)"/>
    </g>
  </g>`;
}

/**
 * 梯形灰色鍵帽（參考照片 5、6：黑色面板上的老式機台按鍵，不是圓形街機鍵）。
 * 頂面較亮、兩側斜面較暗；按下時整個鍵帽下沉。
 */
function keyButton({ act, arg = '', cx, cy, w = 52, h = 44, hitW = 70, hitH = 88, aria, id }) {
  const x = cx - w / 2, y = cy - h / 2, ins = 8;
  return `
  <g class="btn" id="${id}" data-act="${act}" data-arg="${arg}" role="button" tabindex="0" aria-label="${esc(aria)}">
    <rect class="well" x="${x - 3}" y="${y - 2}" width="${w + 6}" height="${h + 6}" rx="3" fill="#050403"/>
    <g class="cap">
      <polygon points="${x},${y + h} ${x + w},${y + h} ${x + w - ins + 1},${y + 8} ${x + ins - 1},${y + 8}" fill="url(#gKeySide)" stroke="#3a372f" stroke-width="1"/>
      <rect class="face" x="${x + ins}" y="${y}" width="${w - 2 * ins}" height="${h * 0.62}" rx="5" fill="url(#gKeyTop)" stroke="#8b8678" stroke-width="1"/>
      <path d="M${x + ins + 4} ${y + 4.5}H${x + w - ins - 4}" stroke="#fff" stroke-opacity=".75" stroke-width="2" stroke-linecap="round"/>
      <rect class="glow" x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="#ffd34a" opacity="0"/>
      <rect class="dim" x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="#120a06" opacity="0"/>
    </g>
    <rect class="hit" x="${cx - hitW / 2}" y="${cy - hitH / 2}" width="${hitW}" height="${hitH}" fill="transparent"/>
  </g>`;
}

/** 面板上的彩色分組框（黃 = PAY、橘 = 得分↔分數、紅 = 比大小、藍 = START；外框為綠色）。 */
const groupBox = (x, w, fill, label, textColor = '#2a1a04') =>
  `<rect x="${x}" y="838" width="${w}" height="86" rx="8" fill="${fill}" stroke="#27a867" stroke-width="3.5"/>
   <text x="${x + w / 2}" y="850" text-anchor="middle" font-family="${FONT_SANS}" font-weight="900" font-size="9.5" fill="${textColor}" letter-spacing=".4">${label}</text>`;
const keyCaption = (x, text, color = '#2a1a04') =>
  `<text x="${x}" y="919" text-anchor="middle" font-family="${FONT_SANS}" font-weight="900" font-size="10" fill="${color}">${text}</text>`;

/* ---------- 組裝整台機器 ---------- */
export function buildCabinet(root) {
  const woodUrl = woodTexture();
  const grainUrl = grainTexture();
  const graniteUrl = graniteTexture();
  const colW = 540 / 8;

  // 棋盤下緣：最高倍數 / 圖案 / 押分計數
  const payRow = BET_LAYOUT.map((id, i) => {
    const x = 30 + i * colW;
    return `
    <rect x="${x + 3}" y="727" width="${colW - 6}" height="17" rx="2" fill="#b3201c"/>
    <text x="${x + colW / 2}" y="740.5" text-anchor="middle" font-family="${FONT_SANS}" font-weight="900" font-size="13" fill="#fff">${maxMult(id)}</text>
    <use href="#sym-${id}" x="${x + colW / 2 - 14}" y="746" width="28" height="28"/>
    <g id="bw-${id}"><rect x="${x + 6}" y="776" width="${colW - 12}" height="26" rx="3" fill="#0b0605" stroke="#6a5a40" stroke-width="1.2"/></g>`;
  }).join('');

  // 面板：下排八個押分鍵（兩組各四個），圖案印在鍵上方
  const betBtns = BET_LAYOUT.map((id, i) => {
    const cx = 30 + colW * (i + 0.5);
    return `
    <use href="#sym-${id}" x="${cx - 15}" y="934" width="30" height="30"/>
    ${keyButton({ act: 'bet', arg: id, cx, cy: 1000, hitW: 70, hitH: 90, id: `btn-bet-${id}`, aria: `押${SYMBOL_BY_ID[id].name}，賠率${SYMBOL_BY_ID[id].mults.join('/')}倍` })}`;
  }).join('');

  const rays = Array.from({ length: 24 }, (_, k) => {
    const a = (k * Math.PI * 2) / 24;
    return `<path d="M300 447L${(300 + Math.cos(a) * 280).toFixed(1)} ${(447 + Math.sin(a) * 280).toFixed(1)}" stroke="#fff" stroke-opacity="${k % 2 ? 0.05 : 0.1}" stroke-width="${k % 2 ? 10 : 18}"/>`;
  }).join('');

  const svg = `
<svg id="cabinet" xmlns="${SVGNS}" viewBox="0 0 ${VB_W} ${VB_H}" preserveAspectRatio="xMidYMid meet" role="application" aria-label="三國小瑪莉機台" focusable="false">
  <defs>${defs(woodUrl, grainUrl, graniteUrl)}</defs>

  <!-- 機身木紋 -->
  <rect width="${VB_W}" height="${VB_H}" rx="14" fill="url(#pWood)"/>
  <rect x="3" y="3" width="${VB_W - 6}" height="${VB_H - 6}" rx="12" fill="none" stroke="#1a0d06" stroke-width="3"/>
  <rect x="9" y="9" width="${VB_W - 18}" height="${VB_H - 18}" rx="8" fill="none" stroke="#a8703a" stroke-opacity=".35" stroke-width="1.5"/>
  <rect x="12" y="12" width="${VB_W - 24}" height="${VB_H - 24}" rx="6" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="2"/>

  <!-- 上方招牌（左）與投幣器（右上） -->
  <rect x="22" y="16" width="420" height="72" rx="8" fill="#1a0e07" stroke="url(#gBrass)" stroke-width="4"/>
  <rect x="30" y="23" width="404" height="58" rx="5" fill="url(#gSign)" stroke="#8a2a10" stroke-width="2"/>
  <g font-family="${FONT_SERIF}" font-weight="900" text-anchor="middle">
    <text x="262" y="69" font-size="40" letter-spacing="6" fill="#2a0a05" opacity=".55">三國小瑪莉</text>
    <text x="260" y="67" font-size="40" letter-spacing="6" fill="#c8141c" stroke="#fff3c4" stroke-width="3" paint-order="stroke" stroke-linejoin="round">三國小瑪莉</text>
  </g>
  <g class="btn" id="btn-sound" data-act="sound" role="switch" tabindex="0" aria-checked="true" aria-label="音效開關">
    <rect class="hit" x="36" y="26" width="72" height="52" fill="transparent"/>
    <text x="60" y="44" text-anchor="middle" font-family="${FONT_SANS}" font-weight="900" font-size="11" fill="#8a2a10">音效</text>
    <rect x="40" y="50" width="40" height="16" rx="8" fill="#3a1a08" stroke="#8a2a10" stroke-width="1.5"/>
    <g class="cap"><circle id="soundKnob" cx="72" cy="58" r="6.5" fill="url(#gChrome)" stroke="#333" stroke-width="1"/></g>
  </g>
  <text x="424" y="46" text-anchor="end" font-family="${FONT_SANS}" font-weight="900" font-size="11" fill="#8a2a10">群雄</text>
  <text x="424" y="61" text-anchor="end" font-family="${FONT_SANS}" font-weight="900" font-size="11" fill="#8a2a10">逐鹿</text>
  ${screw(35, 29, 3.4)}${screw(429, 29, 3.4)}${screw(35, 75, 3.4)}${screw(429, 75, 3.4)}

  <!-- 投幣器（金屬，參考照片 6：銀灰顆粒面板、上方投幣槽、中間黑色窗、下方退幣桿）：點一下投入一枚 NT$10 -->
  <g class="btn" id="btn-coin" data-act="coin" role="button" tabindex="0" aria-label="投入一枚十元硬幣">
    <rect x="484" y="12" width="72" height="80" rx="5" fill="#9ba1a9" stroke="#33363a" stroke-width="2"/>
    ${graniteUrl ? '<rect x="484" y="12" width="72" height="80" rx="5" fill="url(#pGranite)"/>' : ''}
    <rect x="486" y="14" width="68" height="76" rx="4" fill="none" stroke="#f4f6f8" stroke-opacity=".55" stroke-width="1"/>
    <circle id="slotLamp" cx="470" cy="30" r="4" fill="#4a1a10" stroke="#1a0a06" stroke-width="1"/>
    <circle id="slotLampLit" class="slotlit" cx="470" cy="30" r="17" fill="url(#gSlotLamp)" opacity="0"/>
    <rect x="506" y="20" width="28" height="38" rx="2" fill="#0a0a0c" stroke="#eceef0" stroke-width="1.4"/>
    <rect x="512" y="22" width="3" height="34" fill="#70757b"/><rect x="525" y="22" width="3" height="34" fill="#70757b"/>
    <rect id="slotLight" x="518" y="24" width="4" height="30" rx="2" fill="#ff9a3a" opacity="0"/>
    <rect x="498" y="62" width="44" height="10" rx="1" fill="#07070a" stroke="#53585d" stroke-width="1"/>
    <rect x="517" y="75" width="6" height="12" rx="3" fill="#0a0a0c" stroke="#d8dadd" stroke-width="1"/>
    <path d="M512 74h16l-8 6Z" fill="#2a2d30"/>
    <rect class="hit" x="452" y="8" width="112" height="88" fill="transparent"/>
    ${screw(491, 19, 2.6)}${screw(549, 19, 2.6)}${screw(491, 85, 2.6)}${screw(549, 85, 2.6)}
  </g>

  <!-- 玻璃面板：金屬框 -->
  <rect x="18" y="98" width="564" height="714" rx="6" fill="url(#gBrass)"/>
  <rect x="24" y="104" width="552" height="702" rx="4" fill="#0a0706"/>
  ${screw(30, 104, 4)}${screw(570, 104, 4)}${screw(30, 806, 4)}${screw(570, 806, 4)}
  <g clip-path="url(#cpGlass)">
    <rect x="26" y="106" width="548" height="698" fill="url(#gBoard)"/>

    <!-- 上緣兩組紅色七段顯示（參考照片 6：切角的橘紅色框，標示「中獎金額」「投幣金額」） -->
    <polygon points="48,112 282,112 296,126 296,160 282,174 48,174 34,160 34,126" fill="#c4401c" stroke="#4a1006" stroke-width="2"/>
    <polygon points="42,131 288,131 288,165 280,170 50,170 42,165" fill="#120504"/>
    <polygon points="318,112 552,112 566,126 566,160 552,174 318,174 304,160 304,126" fill="#c4401c" stroke="#4a1006" stroke-width="2"/>
    <polygon points="312,131 558,131 558,165 550,170 320,170 312,165" fill="#120504"/>
    <g font-family="${FONT_SANS}" font-weight="900" font-size="12.5" text-anchor="middle" fill="#ffe0b0" letter-spacing="2">
      <text x="165" y="125">中　獎</text><text x="435" y="125">軍　資</text>
    </g>
    <g id="leds"></g>

    <!-- 24 個跑燈 -->
    <g id="lamps">${LAMPS.map((_, i) => lampCellMarkup(i)).join('')}</g>

    <!-- 中央印刷圖案 -->
    <g id="center">
      <rect x="107" y="257" width="386" height="386" rx="6" fill="url(#gCenter)" stroke="#f2f2ec" stroke-width="5"/>
      <rect x="114" y="264" width="372" height="372" rx="3" fill="none" stroke="#d2262f" stroke-width="2"/>
      <g clip-path="url(#cpCenter)">${rays}</g>
      <g font-family="${FONT_SERIF}" font-weight="900" text-anchor="middle">
        <text id="hudStage" x="300" y="304" font-size="30" letter-spacing="3" fill="#ffd23c" stroke="#7a0e10" stroke-width="5" paint-order="stroke" stroke-linejoin="round">三國小瑪莉</text>
      </g>
      <text id="hudBoss" x="300" y="330" text-anchor="middle" font-family="${FONT_SANS}" font-weight="800" font-size="13.5" fill="#ffd0a0" stroke="#0a1a3a" stroke-width="2.4" paint-order="stroke"></text>
      <text x="142" y="356" font-family="${FONT_SANS}" font-weight="900" font-size="12.5" fill="#fff6d0">目標戰功</text>
      <rect x="140" y="362" width="320" height="20" rx="10" fill="#071228" stroke="#d8b040" stroke-width="2"/>
      <rect id="hudBar" x="142" y="364" width="0" height="16" rx="8" fill="url(#gBarFill)"/>
      <text id="hudMerit" x="300" y="377" text-anchor="middle" font-family="${FONT_SANS}" font-weight="900" font-size="12.5" fill="#fff" stroke="#071228" stroke-width="2.4" paint-order="stroke"></text>
      <text x="190" y="412" text-anchor="middle" font-family="${FONT_SANS}" font-weight="900" font-size="12" fill="#fff6d0">剩餘局數</text>
      <rect x="152" y="418" width="76" height="40" rx="4" fill="#090504" stroke="#4a331a" stroke-width="1.4"/>
      <g id="spinsLed"></g>
      <text x="410" y="412" text-anchor="middle" font-family="${FONT_SANS}" font-weight="900" font-size="12" fill="#fff6d0">比大小</text>
      <rect x="372" y="418" width="76" height="40" rx="4" fill="#090504" stroke="#4a331a" stroke-width="1.4"/>
      <g id="duDigits"></g>
      <use href="#sym-seven" x="276" y="410" width="48" height="48"/>
      <!-- 狀態顯示窗 -->
      <rect x="133" y="476" width="334" height="76" rx="6" fill="#0a0504" stroke="url(#gBrass)" stroke-width="4"/>
      <g id="msg" font-family="${FONT_SANS}" font-weight="900" text-anchor="middle" fill="#ffb02e" filter="url(#fGlow)">
        <text id="msg1" x="300" y="512" font-size="27">投幣開戰</text>
        <text id="msg2" x="300" y="537" font-size="15" font-weight="700" fill="#ff8a2a">按投幣器或 START</text>
      </g>
      <g font-family="${FONT_SANS}" font-weight="800" text-anchor="middle" fill="#fff6d0" stroke="#0e3a78" stroke-width="2.6" paint-order="stroke" font-size="12.5">
        <text id="hudInfo0" x="300" y="578"></text>
        <text id="hudInfo1" x="300" y="598"></text>
        <text id="hudInfo2" x="300" y="618"></text>
      </g>
    </g>

    <!-- 棋盤下緣：最高倍數 / 圖案 / 各門押分 -->
    <rect x="26" y="722" width="548" height="82" fill="#e9dfb8"/>
    <rect x="26" y="722" width="548" height="3" fill="#6e5026"/>
    ${payRow}
  </g>

  <!-- 玻璃反光與老化顆粒 -->
  <g pointer-events="none" clip-path="url(#cpGlass)">
    ${grainUrl ? `<rect x="26" y="106" width="548" height="698" fill="url(#pGrain)" opacity=".5"/>` : ''}
    <rect x="26" y="106" width="548" height="698" fill="#c89a40" opacity=".05"/>
    <path d="M26 106H340L170 804H26Z" fill="url(#gGlass)"/>
    <path d="M370 106H402L232 804H200Z" fill="#fff" opacity=".045"/>
    <path d="${scratches(26, 548, 698, 11, 120).replace(/M([\d.]+) ([\d.]+)/g, (_, a, b) => `M${(+a + 26).toFixed(1)} ${(+b + 106).toFixed(1)}`)}" stroke="#fff" stroke-opacity=".16" stroke-width=".6" fill="none"/>
  </g>

  <!-- 操作面板（參考照片 5、6：黑底、黃色雙線框；彩色分組框 + 梯形灰色鍵帽；下排一條白底印刷條，圖案印在鍵上方） -->
  <rect x="20" y="818" width="560" height="224" rx="6" fill="#0d0c0b" stroke="url(#gBrass)" stroke-width="3.5"/>
  <rect x="28" y="826" width="544" height="208" rx="4" fill="#090807" stroke="#e8c030" stroke-width="2"/>
  <rect x="34" y="832" width="532" height="196" rx="3" fill="none" stroke="#e8c030" stroke-width="1.2"/>
  ${groupBox(44, 76, '#f2c21c', '撤 退')}
  ${groupBox(132, 148, '#f08a1a', '收分　　重押')}
  ${groupBox(292, 148, '#d8281c', '比大小 DOUBLE UP', '#fff')}
  ${groupBox(456, 76, '#23a8c8', 'START', '#07303c')}
  <g id="controls">
    ${keyButton({ act: 'retreat', cx: 82, cy: 881, hitW: 76, id: 'btn-retreat', aria: '撤退，結束這一輪' })}
    ${keyButton({ act: 'collect', cx: 168, cy: 881, hitW: 72, id: 'btn-collect', aria: '收分，把中獎得分轉入軍資' })}
    ${keyButton({ act: 'repeat', cx: 244, cy: 881, hitW: 72, id: 'btn-repeat', aria: '重押，押注和上一局一樣' })}
    ${keyButton({ act: 'small', cx: 328, cy: 881, hitW: 72, id: 'btn-small', aria: '猜小（1 到 6）' })}
    ${keyButton({ act: 'large', cx: 404, cy: 881, hitW: 72, id: 'btn-large', aria: '猜大（8 到 13）' })}
    ${keyButton({ act: 'start', cx: 494, cy: 881, hitW: 76, id: 'btn-start', aria: '開始，啟動跑燈；有得分時按下可收分' })}
  </g>
  <g>
    ${keyCaption(82, '撤退')}${keyCaption(168, '收分')}${keyCaption(244, '重押')}
    ${keyCaption(328, '猜小', '#fff')}${keyCaption(404, '猜大', '#fff')}${keyCaption(494, '開始', '#07303c')}
  </g>
  <rect x="38" y="928" width="524" height="94" rx="9" fill="#f4f1e6" stroke="#27a867" stroke-width="3.5"/>
  <g id="bets">${betBtns}</g>
  ${screw(36, 832, 3)}${screw(564, 832, 3)}${screw(36, 1026, 3)}${screw(564, 1026, 3)}

  <!-- 武將（左 6 格）與計策（右 3 格）：點一下看說明；計策可在押注前使用 -->
  <rect x="20" y="1046" width="560" height="126" rx="6" fill="#120a06" stroke="url(#gBrass)" stroke-width="3"/>
  <text x="32" y="1064" font-family="${FONT_SANS}" font-weight="900" font-size="12" fill="#e8c060" letter-spacing="2">武將</text>
  <text id="synergyText" x="80" y="1064" font-family="${FONT_SANS}" font-weight="800" font-size="11" fill="#ff9a5a"></text>
  <text x="398" y="1064" font-family="${FONT_SANS}" font-weight="900" font-size="12" fill="#e8c060" letter-spacing="2">計策</text>
  <text id="armedText" x="440" y="1064" font-family="${FONT_SANS}" font-weight="800" font-size="11" fill="#7ad0ff"></text>
  <g class="btn card-slot" id="gen-0" data-act="general" data-arg="0" role="button" tabindex="0" aria-label="武將欄位 1">
    <g class="cap"><rect x="28" y="1072" width="54" height="92" rx="7" fill="none" stroke="#6a5a40" stroke-width="1.4" stroke-dasharray="4 3"/><g class="card-face"></g></g>
    <rect class="dim" x="28" y="1072" width="54" height="92" rx="7" fill="#000" opacity="0"/><rect class="glow" x="28" y="1072" width="54" height="92" rx="7" fill="#ffe9a0" opacity="0"/>
    <rect class="hit" x="26" y="1066" width="58" height="104" fill="transparent"/>
  </g>
  <g class="btn card-slot" id="gen-1" data-act="general" data-arg="1" role="button" tabindex="0" aria-label="武將欄位 2">
    <g class="cap"><rect x="88" y="1072" width="54" height="92" rx="7" fill="none" stroke="#6a5a40" stroke-width="1.4" stroke-dasharray="4 3"/><g class="card-face"></g></g>
    <rect class="dim" x="88" y="1072" width="54" height="92" rx="7" fill="#000" opacity="0"/><rect class="glow" x="88" y="1072" width="54" height="92" rx="7" fill="#ffe9a0" opacity="0"/>
    <rect class="hit" x="86" y="1066" width="58" height="104" fill="transparent"/>
  </g>
  <g class="btn card-slot" id="gen-2" data-act="general" data-arg="2" role="button" tabindex="0" aria-label="武將欄位 3">
    <g class="cap"><rect x="148" y="1072" width="54" height="92" rx="7" fill="none" stroke="#6a5a40" stroke-width="1.4" stroke-dasharray="4 3"/><g class="card-face"></g></g>
    <rect class="dim" x="148" y="1072" width="54" height="92" rx="7" fill="#000" opacity="0"/><rect class="glow" x="148" y="1072" width="54" height="92" rx="7" fill="#ffe9a0" opacity="0"/>
    <rect class="hit" x="146" y="1066" width="58" height="104" fill="transparent"/>
  </g>
  <g class="btn card-slot" id="gen-3" data-act="general" data-arg="3" role="button" tabindex="0" aria-label="武將欄位 4">
    <g class="cap"><rect x="208" y="1072" width="54" height="92" rx="7" fill="none" stroke="#6a5a40" stroke-width="1.4" stroke-dasharray="4 3"/><g class="card-face"></g></g>
    <rect class="dim" x="208" y="1072" width="54" height="92" rx="7" fill="#000" opacity="0"/><rect class="glow" x="208" y="1072" width="54" height="92" rx="7" fill="#ffe9a0" opacity="0"/>
    <rect class="hit" x="206" y="1066" width="58" height="104" fill="transparent"/>
  </g>
  <g class="btn card-slot" id="gen-4" data-act="general" data-arg="4" role="button" tabindex="0" aria-label="武將欄位 5">
    <g class="cap"><rect x="268" y="1072" width="54" height="92" rx="7" fill="none" stroke="#6a5a40" stroke-width="1.4" stroke-dasharray="4 3"/><g class="card-face"></g></g>
    <rect class="dim" x="268" y="1072" width="54" height="92" rx="7" fill="#000" opacity="0"/><rect class="glow" x="268" y="1072" width="54" height="92" rx="7" fill="#ffe9a0" opacity="0"/>
    <rect class="hit" x="266" y="1066" width="58" height="104" fill="transparent"/>
  </g>
  <g class="btn card-slot" id="gen-5" data-act="general" data-arg="5" role="button" tabindex="0" aria-label="武將欄位 6">
    <g class="cap"><rect x="328" y="1072" width="54" height="92" rx="7" fill="none" stroke="#6a5a40" stroke-width="1.4" stroke-dasharray="4 3"/><g class="card-face"></g></g>
    <rect class="dim" x="328" y="1072" width="54" height="92" rx="7" fill="#000" opacity="0"/><rect class="glow" x="328" y="1072" width="54" height="92" rx="7" fill="#ffe9a0" opacity="0"/>
    <rect class="hit" x="326" y="1066" width="58" height="104" fill="transparent"/>
  </g>
  <g class="btn card-slot" id="tac-0" data-act="tactic" data-arg="0" role="button" tabindex="0" aria-label="計策欄位 1">
    <g class="cap"><rect x="398" y="1072" width="54" height="92" rx="7" fill="none" stroke="#6a5a40" stroke-width="1.4" stroke-dasharray="4 3"/><g class="card-face"></g></g>
    <rect class="dim" x="398" y="1072" width="54" height="92" rx="7" fill="#000" opacity="0"/><rect class="glow" x="398" y="1072" width="54" height="92" rx="7" fill="#ffe9a0" opacity="0"/>
    <rect class="hit" x="396" y="1066" width="58" height="104" fill="transparent"/>
  </g>
  <g class="btn card-slot" id="tac-1" data-act="tactic" data-arg="1" role="button" tabindex="0" aria-label="計策欄位 2">
    <g class="cap"><rect x="458" y="1072" width="54" height="92" rx="7" fill="none" stroke="#6a5a40" stroke-width="1.4" stroke-dasharray="4 3"/><g class="card-face"></g></g>
    <rect class="dim" x="458" y="1072" width="54" height="92" rx="7" fill="#000" opacity="0"/><rect class="glow" x="458" y="1072" width="54" height="92" rx="7" fill="#ffe9a0" opacity="0"/>
    <rect class="hit" x="456" y="1066" width="58" height="104" fill="transparent"/>
  </g>
  <g class="btn card-slot" id="tac-2" data-act="tactic" data-arg="2" role="button" tabindex="0" aria-label="計策欄位 3">
    <g class="cap"><rect x="518" y="1072" width="54" height="92" rx="7" fill="none" stroke="#6a5a40" stroke-width="1.4" stroke-dasharray="4 3"/><g class="card-face"></g></g>
    <rect class="dim" x="518" y="1072" width="54" height="92" rx="7" fill="#000" opacity="0"/><rect class="glow" x="518" y="1072" width="54" height="92" rx="7" fill="#ffe9a0" opacity="0"/>
    <rect class="hit" x="516" y="1066" width="58" height="104" fill="transparent"/>
  </g>

  <g id="flyLayer" pointer-events="none"></g>

  <!-- 老化：刮痕、污漬、暗角 -->
  <g pointer-events="none">
    <path d="${scratches(70, VB_W, VB_H, 5, 70)}" stroke="#ffffff" stroke-opacity=".06" stroke-width=".7" fill="none"/>
    <path d="${scratches(50, VB_W, VB_H, 9, 90)}" stroke="#000" stroke-opacity=".22" stroke-width=".8" fill="none"/>
    ${grainUrl ? `<rect width="${VB_W}" height="${VB_H}" fill="url(#pGrain)" opacity=".18"/>` : ''}
    <rect width="${VB_W}" height="${VB_H}" rx="14" fill="url(#gVignette)"/>
  </g>
</svg>`;

  root.innerHTML = svg;
  const el = root.querySelector('svg');

  /* ---------- 取得參照並建立 LED ---------- */
  const leds = el.querySelector('#leds');
  const led = {
    win: sevenSegment(leds, { digits: 5, x: 0, y: 0, scale: 0.8, on: '#ff3b1f' }),
    credit: sevenSegment(leds, { digits: 5, x: 0, y: 0, scale: 0.8, on: '#ff3b1f' }),
  };
  // 五位數寬 = (5*38-8)*0.8 = 145.6，置中於各自的 262 寬盒子；高 44*0.8 = 35.2
  led.win.el.setAttribute('transform', `translate(${34 + (262 - 145.6) / 2} 132) scale(0.8)`);
  led.credit.el.setAttribute('transform', `translate(${304 + (262 - 145.6) / 2} 132) scale(0.8)`);
  const spinsLed = sevenSegment(el.querySelector('#spinsLed'), { digits: 2, x: 0, y: 0, scale: 0.7, on: '#ffb02e', off: '#241406' });
  spinsLed.el.setAttribute('transform', `translate(${190 - 47.6 / 2} 423) scale(0.7)`);
  const duDigits = sevenSegment(el.querySelector('#duDigits'), { digits: 2, x: 0, y: 0, scale: 0.7, on: '#ff3b1f' });
  duDigits.el.setAttribute('transform', `translate(${410 - 47.6 / 2} 423) scale(0.7)`);
  const betDigits = {};
  BET_LAYOUT.forEach((id, i) => {
    const x = 30 + i * colW;
    betDigits[id] = sevenSegment(el.querySelector(`#bw-${id}`), { digits: 2, x: 0, y: 0, scale: 0.5, on: '#ff3b1f' });
    betDigits[id].el.setAttribute('transform', `translate(${x + (colW - 34) / 2} 778) scale(0.5)`);
  });
  led.credit.set(''); led.win.set(''); spinsLed.set(''); duDigits.set('');

  const lamps = LAMPS.map((_, i) => el.querySelector(`#lamp-${i}`));
  const buttons = {};
  el.querySelectorAll('.btn').forEach((b) => { buttons[b.id] = b; });

  return {
    svg: el,
    lamps,
    led,
    spinsLed,
    hud: {
      stage: el.querySelector('#hudStage'),
      boss: el.querySelector('#hudBoss'),
      bar: el.querySelector('#hudBar'),
      merit: el.querySelector('#hudMerit'),
      info: [0, 1, 2].map((i) => el.querySelector(`#hudInfo${i}`)),
      synergy: el.querySelector('#synergyText'),
      armed: el.querySelector('#armedText'),
    },
    genSlots: [0, 1, 2, 3, 4, 5].map((i) => el.querySelector(`#gen-${i}`)),
    tacSlots: [0, 1, 2].map((i) => el.querySelector(`#tac-${i}`)),
    soundKnobX: { on: 72, off: 48 },
    duDigits,
    betDigits,
    buttons,
    msg1: el.querySelector('#msg1'),
    msg2: el.querySelector('#msg2'),
    slotLamp: el.querySelector('#slotLampLit'),
    slotLight: el.querySelector('#slotLight'),
    flyLayer: el.querySelector('#flyLayer'),
    soundKnob: el.querySelector('#soundKnob'),
  };
}
