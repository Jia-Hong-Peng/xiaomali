// 美術資源：全部為程式產生的原創 SVG / Canvas 圖形（無外部圖檔、無表情符號）。
// 木紋與紙張顆粒以種子亂數在 Canvas 產生一次，之後當成靜態圖片使用（行動裝置效能佳）。

export const SVGNS = 'http://www.w3.org/2000/svg';

/* ---------- 色彩工具 ---------- */
export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const f = (c) => Math.max(0, Math.min(255, Math.round(amt >= 0 ? c + (255 - c) * amt : c * (1 + amt))));
  const r = f(n >> 16), g = f((n >> 8) & 255), b = f(n & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

/* ---------- 種子亂數與雜訊 ---------- */
function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function makeNoise(seed) {
  const rnd = mulberry32(seed);
  const SIZE = 256;
  const grid = new Float32Array(SIZE * SIZE).map(() => rnd());
  const at = (x, y) => grid[((y & 255) << 8) | (x & 255)];
  const smooth = (t) => t * t * (3 - 2 * t);
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y);
    const tx = smooth(x - xi), ty = smooth(y - yi);
    const a = at(xi, yi), b = at(xi + 1, yi), c = at(xi, yi + 1), d = at(xi + 1, yi + 1);
    return a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
  };
}

/** 深色核桃木紋（直紋）。回傳 data URL；失敗（無 canvas）回傳 null。 */
export function woodTexture(w = 300, h = 590, seed = 1980) {
  try {
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const ctx = cv.getContext('2d');
    const img = ctx.createImageData(w, h);
    const n1 = makeNoise(seed), n2 = makeNoise(seed + 7), n3 = makeNoise(seed + 13);
    const dark = [34, 18, 10], mid = [78, 44, 24], light = [112, 68, 38];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const warp = n1(x * 0.012, y * 0.0035) * 7 + n2(x * 0.03, y * 0.01) * 1.2;
        const ring = Math.sin(x * 0.17 + warp * 3.2) * 0.5 + 0.5;
        const fiber = n3(x * 1.3, y * 0.045);
        const pore = n2(x * 0.9 + 40, y * 0.12) > 0.82 ? 0.35 : 0;
        let t = ring * 0.62 + fiber * 0.38 - pore;
        t = Math.max(0, Math.min(1, t));
        const c = t < 0.5 ? mix(dark, mid, t * 2) : mix(mid, light, (t - 0.5) * 2);
        const i = (y * w + x) * 4;
        img.data[i] = c[0]; img.data[i + 1] = c[1]; img.data[i + 2] = c[2]; img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return cv.toDataURL('image/jpeg', 0.82);
  } catch { return null; }
}
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** 舊印刷品的紙張顆粒與髒污（透明 PNG，可平鋪）。 */
export function grainTexture(size = 192, seed = 42) {
  try {
    const cv = document.createElement('canvas');
    cv.width = size; cv.height = size;
    const ctx = cv.getContext('2d');
    const img = ctx.createImageData(size, size);
    const rnd = mulberry32(seed);
    const nz = makeNoise(seed + 3);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const i = (y * size + x) * 4;
        const speck = rnd() < 0.035 ? 1 : 0;
        const blot = nz(x * 0.05, y * 0.05);
        const a = speck ? 70 + rnd() * 60 : Math.max(0, (blot - 0.55) * 90);
        img.data[i] = 70; img.data[i + 1] = 48; img.data[i + 2] = 20; img.data[i + 3] = a;
      }
    }
    ctx.putImageData(img, 0, 0);
    return cv.toDataURL('image/png');
  } catch { return null; }
}

/** 磨石子地板（電動間常見的地面）：灰米底色 + 深淺碎石，可平鋪。 */
export function terrazzoTexture(size = 200, seed = 1985) {
  try {
    const cv = document.createElement('canvas');
    cv.width = size; cv.height = size;
    const ctx = cv.getContext('2d');
    const rnd = mulberry32(seed);
    ctx.fillStyle = '#8f8678'; ctx.fillRect(0, 0, size, size);
    const nz = makeNoise(seed + 5);
    const img = ctx.getImageData(0, 0, size, size);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const v = (nz(x * 0.08, y * 0.08) - 0.5) * 26;
      const i = (y * size + x) * 4;
      img.data[i] += v; img.data[i + 1] += v; img.data[i + 2] += v * 0.9;
    }
    ctx.putImageData(img, 0, 0);
    const chips = ['#3a3430', '#d9d2c4', '#6b4a38', '#b9ad98', '#2a2622', '#e8e2d4', '#7a6a56'];
    for (let i = 0; i < 260; i++) {
      ctx.fillStyle = chips[Math.floor(rnd() * chips.length)];
      ctx.globalAlpha = 0.55 + rnd() * 0.4;
      const x = rnd() * size, y = rnd() * size, r = 1 + rnd() * 4.2;
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2 + rnd() * 0.6, rr = r * (0.6 + rnd() * 0.6);
        ctx[k ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rr, y + Math.sin(a) * rr);
      }
      ctx.closePath(); ctx.fill();
    }
    ctx.globalAlpha = 1;
    return cv.toDataURL('image/jpeg', 0.8);
  } catch { return null; }
}

/** 投幣器的銀灰顆粒面板（參考照片 6）：細密的深淺顆粒，可平鋪。 */
export function graniteTexture(size = 128, seed = 606) {
  try {
    const cv = document.createElement('canvas');
    cv.width = size; cv.height = size;
    const ctx = cv.getContext('2d');
    const img = ctx.createImageData(size, size);
    const rnd = mulberry32(seed);
    for (let i = 0; i < size * size; i++) {
      const r = rnd();
      const v = r < 0.5 ? 150 + rnd() * 40 : r < 0.8 ? 190 + rnd() * 50 : 90 + rnd() * 50;
      img.data[i * 4] = v * 0.95; img.data[i * 4 + 1] = v * 0.97; img.data[i * 4 + 2] = Math.min(255, v * 1.05); img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return cv.toDataURL('image/png');
  } catch { return null; }
}

/** 種子亂數產生的刮痕線條 path 字串。 */
export function scratches(count, w, h, seed = 7, maxLen = 90) {
  const rnd = mulberry32(seed);
  let d = '';
  for (let i = 0; i < count; i++) {
    const x = rnd() * w, y = rnd() * h;
    const a = (rnd() - 0.5) * 1.1 + (rnd() < 0.5 ? 0 : Math.PI / 2.6);
    const len = 12 + rnd() * maxLen;
    d += `M${x.toFixed(1)} ${y.toFixed(1)}l${(Math.cos(a) * len).toFixed(1)} ${(Math.sin(a) * len).toFixed(1)}`;
  }
  return d;
}

/* ---------- 星形 ---------- */
export function starPoints(cx, cy, r, inner = 0.46) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const ang = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 === 0 ? r : r * inner;
    pts.push(`${(cx + Math.cos(ang) * rr).toFixed(2)},${(cy + Math.sin(ang) * rr).toFixed(2)}`);
  }
  return pts.join(' ');
}

/* ---------- 水果與圖案（<symbol>，viewBox 0 0 64 64） ---------- */
export const SYMBOL_ART = {
  // 三國版：仙桃
  apple: `
    <path d="M32 15c-11-4-24 5-24 20 0 13 11 23 24 23s24-10 24-23c0-15-13-24-24-20z" fill="url(#gPeach)" stroke="#8a2040" stroke-width="2"/>
    <path d="M32 17c-4 11-4 26 0 39" stroke="#c0405a" stroke-width="2" fill="none" opacity=".55"/>
    <path d="M32 15c2-6 8-9 15-8-2 6-8 9-15 8z" fill="#3c9a3c" stroke="#1f5a20" stroke-width="1.5"/>
    <path d="M30 15c-4-5-10-6-15-4 3 5 9 6 15 4z" fill="#58b84e" stroke="#1f5a20" stroke-width="1.5"/>
    <ellipse cx="21" cy="31" rx="4" ry="8" fill="#fff" opacity=".32"/>`,
  // 美酒（酒罈）
  orange: `
    <rect x="20" y="7" width="24" height="8" rx="2" fill="#7a4a22" stroke="#3a1e0c" stroke-width="1.5"/>
    <path d="M22 14h20v5c8 4 12 11 12 20 0 12-10 19-22 19s-22-7-22-19c0-9 4-16 12-20z" fill="url(#gJar)" stroke="#3a1e0c" stroke-width="2"/>
    <rect x="23" y="27" width="18" height="18" fill="#d22a2a" stroke="#7a0e0e" stroke-width="1.2" transform="rotate(45 32 36)"/>
    <text x="32" y="41" text-anchor="middle" font-family="'Noto Serif TC','Songti TC','PMingLiU','Microsoft JhengHei',serif" font-weight="900" font-size="13" fill="#1a0a04">酒</text>
    <ellipse cx="18" cy="34" rx="3" ry="8" fill="#fff" opacity=".2"/>`,
  // 戰馬
  papaya: `
    <path d="M17 58c1-10 4-19 10-25l-5-11c-1-3 1-6 4-5l11 5c9 3 15 9 17 17l1 6c0 3-3 4-5 2l-6-6c-3 6-6 12-6 17z" fill="url(#gHorse)" stroke="#2e1606" stroke-width="2" stroke-linejoin="round"/>
    <path d="M27 17c-7 5-11 13-11 24" stroke="#1a0c04" stroke-width="6" fill="none" stroke-linecap="round"/>
    <circle cx="38" cy="26" r="2.3" fill="#1a0c04"/>
    <path d="M45 38l4 2" stroke="#1a0c04" stroke-width="2" stroke-linecap="round"/>`,
  // 戰鼓
  bell: `
    <path d="M45 5l13 16M51 3l10 13" stroke="#7a4a20" stroke-width="3" stroke-linecap="round"/>
    <path d="M10 22v20c0 6 10 10 22 10s22-4 22-10V22" fill="url(#gDrum)" stroke="#5a1a0a" stroke-width="2"/>
    <ellipse cx="32" cy="22" rx="22" ry="8" fill="#f2dca6" stroke="#5a1a0a" stroke-width="2"/>
    <g fill="#f2c21c" stroke="#6a4a08" stroke-width=".6"><circle cx="14" cy="31" r="1.8"/><circle cx="22" cy="34" r="1.8"/><circle cx="32" cy="35" r="1.8"/><circle cx="42" cy="34" r="1.8"/><circle cx="50" cy="31" r="1.8"/><circle cx="14" cy="45" r="1.8"/><circle cx="22" cy="48" r="1.8"/><circle cx="32" cy="49" r="1.8"/><circle cx="42" cy="48" r="1.8"/><circle cx="50" cy="45" r="1.8"/></g>`,
  // 帥旗
  watermelon: `
    <path d="M14 5v55" stroke="#5a3a1a" stroke-width="3.5" stroke-linecap="round"/>
    <path d="M16 8H54L49 14L54 20L49 26L54 32L49 38H16Z" fill="url(#gFlag)" stroke="#6a0c0c" stroke-width="1.6" stroke-linejoin="round"/>
    <text x="33" y="30" text-anchor="middle" font-family="'Noto Serif TC','Songti TC','PMingLiU','Microsoft JhengHei',serif" font-weight="900" font-size="18" fill="#ffe9a0">帥</text>`,
  // 虎符
  star: `
    <path d="M9 41c0-13 11-25 27-27 10-1 19 4 19 13 0 11-11 21-25 23-13 2-21-2-21-9z" fill="url(#gBronze)" stroke="#4a3208" stroke-width="2"/>
    <path d="M23 22l6 8M31 18l5 9M40 18l3 9M17 32l7 5" stroke="#3a2606" stroke-width="2.4" stroke-linecap="round"/>
    <text x="36" y="46" text-anchor="middle" font-family="'Noto Serif TC','Songti TC','PMingLiU','Microsoft JhengHei',serif" font-weight="900" font-size="14" fill="#3a2606">符</text>`,
  // 七星
  seven: `
    <circle cx="32" cy="32" r="27" fill="url(#gNight)" stroke="#d8b040" stroke-width="2.5"/>
    <path d="M13 22L21 19L29 23L35 30L45 29L50 39L40 43" stroke="#ffe680" stroke-width="1.4" fill="none" opacity=".55"/>
    <g fill="#ffe680"><circle cx="13" cy="22" r="2.6"/><circle cx="21" cy="19" r="2.6"/><circle cx="29" cy="23" r="2.6"/><circle cx="35" cy="30" r="2.6"/><circle cx="45" cy="29" r="2.6"/><circle cx="50" cy="39" r="2.6"/><circle cx="40" cy="43" r="2.6"/></g>
    <text x="32" y="55" text-anchor="middle" font-family="'Noto Serif TC','Songti TC','PMingLiU','Microsoft JhengHei',serif" font-weight="900" font-size="10" fill="#fff2c0">七星</text>`,
  // 玉璽
  bar: `
    <path d="M21 30c0-9 5-15 11-15s11 6 11 15" fill="url(#gJade)" stroke="#1d4a32" stroke-width="2"/>
    <circle cx="28" cy="22" r="3" fill="#e4fff0" opacity=".55"/>
    <rect x="12" y="29" width="40" height="25" rx="3" fill="url(#gJade)" stroke="#1d4a32" stroke-width="2"/>
    <rect x="17" y="35" width="30" height="14" rx="1.5" fill="#c8231f"/>
    <text x="32" y="46.5" text-anchor="middle" font-family="'Noto Serif TC','Songti TC','PMingLiU','Microsoft JhengHei',serif" font-weight="900" font-size="10.5" fill="#fff4d8">玉璽</text>`,
  bar50: `
    <g transform="translate(17 0) scale(.47)">
    <path d="M21 30c0-9 5-15 11-15s11 6 11 15" fill="url(#gJade)" stroke="#1d4a32" stroke-width="2"/>
    <circle cx="28" cy="22" r="3" fill="#e4fff0" opacity=".55"/>
    <rect x="12" y="29" width="40" height="25" rx="3" fill="url(#gJade)" stroke="#1d4a32" stroke-width="2"/>
    <rect x="17" y="35" width="30" height="14" rx="1.5" fill="#c8231f"/>
    <text x="32" y="46.5" text-anchor="middle" font-family="'Noto Serif TC','Songti TC','PMingLiU','Microsoft JhengHei',serif" font-weight="900" font-size="10.5" fill="#fff4d8">玉璽</text></g>
    <text x="32" y="56" text-anchor="middle" font-family="Arial Black,Arial,sans-serif" font-weight="900" font-size="19" fill="#c8231f" stroke="#fff4d8" stroke-width="2.4" paint-order="stroke">50</text>`,
  bar100: `
    <g transform="translate(17 0) scale(.47)">
    <path d="M21 30c0-9 5-15 11-15s11 6 11 15" fill="url(#gJade)" stroke="#1d4a32" stroke-width="2"/>
    <circle cx="28" cy="22" r="3" fill="#e4fff0" opacity=".55"/>
    <rect x="12" y="29" width="40" height="25" rx="3" fill="url(#gJade)" stroke="#1d4a32" stroke-width="2"/>
    <rect x="17" y="35" width="30" height="14" rx="1.5" fill="#c8231f"/>
    <text x="32" y="46.5" text-anchor="middle" font-family="'Noto Serif TC','Songti TC','PMingLiU','Microsoft JhengHei',serif" font-weight="900" font-size="10.5" fill="#fff4d8">玉璽</text></g>
    <text x="32" y="56" text-anchor="middle" font-family="Arial Black,Arial,sans-serif" font-weight="900" font-size="17" fill="#c8231f" stroke="#fff4d8" stroke-width="2.4" paint-order="stroke">100</text>`,
  // 錦囊（再一次）
  oncemore: `
    <path d="M25 16c2 2 4 5 7 6 3-1 5-4 7-6" fill="#c8231f" stroke="#6a0c18" stroke-width="1.5"/>
    <path d="M20 22c-6 8-8 18-6 26 2 8 10 10 18 10s16-2 18-10c2-8 0-18-6-26z" fill="url(#gPouch)" stroke="#6a0c18" stroke-width="2"/>
    <path d="M21 23c5-3 17-3 22 0" stroke="#f2c21c" stroke-width="3" fill="none" stroke-linecap="round"/>
    <text x="32" y="46" text-anchor="middle" font-family="'Noto Serif TC','Songti TC','PMingLiU','Microsoft JhengHei',serif" font-weight="900" font-size="12.5" fill="#ffe9a0">錦囊</text>`,
};

export function symbolDefs() {
  const grad = (id, stops, x2 = 0, y2 = 1) =>
    `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient>`;
  const rgrad = (id, stops, cx = 0.35, cy = 0.3) =>
    `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="0.8">${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</radialGradient>`;
  const defs = [
    rgrad('gPeach', [[0, '#fff0e6'], [0.45, '#ff9aaa'], [1, '#d8344e']]),
    grad('gJar', [[0, '#c8844a'], [0.6, '#8a4e22'], [1, '#5a2e10']], 1, 0.6),
    grad('gHorse', [[0, '#c8783a'], [1, '#6a3412']], 1, 1),
    grad('gDrum', [[0, '#ff6a4a'], [0.5, '#c8281c'], [1, '#7a120a']]),
    grad('gFlag', [[0, '#e8342a'], [1, '#8a0e0e']], 1, 1),
    rgrad('gBronze', [[0, '#ffe08a'], [0.6, '#d0982a'], [1, '#8a5a10']]),
    rgrad('gNight', [[0, '#2a4a9a'], [1, '#0a1640']], 0.4, 0.35),
    grad('gJade', [[0, '#b8f0cc'], [0.5, '#5cc08a'], [1, '#237a4e']], 1, 1),
    rgrad('gPouch', [[0, '#ff7a86'], [0.55, '#d8203a'], [1, '#8a0a20']]),
  ].join('');
  const syms = Object.entries(SYMBOL_ART)
    .map(([id, body]) => `<symbol id="sym-${id}" viewBox="0 0 64 64" overflow="visible">${body}</symbol>`).join('');
  return defs + syms;
}

/* ---------- 小瑪莉人物（原創簡筆插畫）：座標 0..100 x 0..110 ---------- */
export const MARY_ART = `
  <g stroke-linejoin="round" stroke-linecap="round">
    <path d="M12 108c2-20 18-27 38-27s36 7 38 27z" fill="#d2262f" stroke="#6e0d14" stroke-width="2"/>
    <path d="M38 82l12 14 12-14z" fill="#fff4d6" stroke="#6e0d14" stroke-width="1.6"/>
    <rect x="43" y="68" width="14" height="16" rx="5" fill="#f2c9a2" stroke="#8a5a30" stroke-width="1.6"/>
    <ellipse cx="50" cy="44" rx="33" ry="34" fill="#17100e" stroke="#000" stroke-width="2"/>
    <ellipse cx="50" cy="50" rx="27" ry="29" fill="#f6d3ae" stroke="#8a5a30" stroke-width="1.8"/>
    <path d="M22 44c4-16 14-22 28-22s24 6 28 22c-6-8-16-12-28-12s-22 4-28 12z" fill="#17100e" stroke="#000" stroke-width="1.6"/>
    <path d="M23 46c2 10 2 18 0 26M77 46c-2 10-2 18 0 26" stroke="#17100e" stroke-width="7" fill="none"/>
    <ellipse cx="39" cy="52" rx="3.2" ry="4.4" fill="#2a1a14"/><ellipse cx="61" cy="52" rx="3.2" ry="4.4" fill="#2a1a14"/>
    <circle cx="40.200" cy="50.500" r="1.100" fill="#fff"/><circle cx="62.200" cy="50.500" r="1.100" fill="#fff"/>
    <path d="M33 46c3-3 8-3 11-1M56 45c3-2 8-2 11 1" stroke="#2a1a14" stroke-width="1.8" fill="none"/>
    <ellipse cx="33" cy="63" rx="5.500" ry="3.200" fill="#ee8f86" opacity=".7"/><ellipse cx="67" cy="63" rx="5.500" ry="3.200" fill="#ee8f86" opacity=".7"/>
    <path d="M44 67c3 4 9 4 12 0" stroke="#a52a2a" stroke-width="2.200" fill="none"/>
    <g fill="#d2262f" stroke="#6e0d14" stroke-width="1.6"><path d="M14 28l-12-8 2 18z"/><path d="M14 28l12-9-1 17z"/><circle cx="14" cy="28" r="4.500"/><path d="M86 28l12-8-2 18z"/><path d="M86 28l-12-9 1 17z"/><circle cx="86" cy="28" r="4.500"/></g>
  </g>`;

/* ---------- 七段顯示器 ---------- */
const SEG = {
  a: [[3, 0], [27, 0], [23, 4], [7, 4]],
  b: [[28, 1], [28, 21], [24, 19], [24, 5]],
  c: [[28, 23], [28, 43], [24, 39], [24, 25]],
  d: [[3, 44], [27, 44], [23, 40], [7, 40]],
  e: [[2, 23], [2, 43], [6, 39], [6, 25]],
  f: [[2, 1], [2, 21], [6, 19], [6, 5]],
  g: [[4, 22], [8, 20], [22, 20], [26, 22], [22, 24], [8, 24]],
};
const DIGIT_SEGS = {
  0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', '-': 'g',
};

/**
 * 在 parent 內建立 n 位七段顯示。回傳 { el, set(value) }。
 * @param {string} on 亮起顏色；off 為微弱殘影
 */
export function sevenSegment(parent, { digits, x, y, scale = 1, on = '#ff3b1f', off = '#2b0c08', gap = 8 }) {
  const g = document.createElementNS(SVGNS, 'g');
  g.setAttribute('transform', `translate(${x} ${y}) scale(${scale})`);
  const cells = [];
  for (let i = 0; i < digits; i++) {
    const dg = document.createElementNS(SVGNS, 'g');
    dg.setAttribute('transform', `translate(${i * (30 + gap)} 0) skewX(-4)`);
    const segs = {};
    for (const [k, pts] of Object.entries(SEG)) {
      const p = document.createElementNS(SVGNS, 'polygon');
      p.setAttribute('points', pts.map((q) => q.join(',')).join(' '));
      p.setAttribute('fill', off);
      dg.appendChild(p);
      segs[k] = p;
    }
    g.appendChild(dg);
    cells.push(segs);
  }
  parent.appendChild(g);
  let last = null;
  return {
    el: g,
    set(value) {
      const str = value == null ? '' : String(value);
      if (str === last) return;
      last = str;
      const padded = str.length > digits ? '9'.repeat(digits) : str.padStart(digits, ' ');
      for (let i = 0; i < digits; i++) {
        const lit = DIGIT_SEGS[padded[i]] || '';
        for (const k of Object.keys(SEG)) cells[i][k].setAttribute('fill', lit.includes(k) ? on : off);
      }
    },
  };
}
