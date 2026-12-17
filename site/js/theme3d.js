// 3D 場景的配色與渲染參數（只影響畫面，不含任何作品內容；works.json 與 layout.json 都不需要改）。
// 各區頂面是主色，崖面是同色系的深色。

const LIGHT = {
  // 「彩虹航線」：沿著逛的順序（校園 → 闖關 → 圖解 → 遊戲 → 工具 → 典藏）排成紅、橙、黃、綠、紫，
  // 典藏館用偏暖的漂流木色；紫色和其他五色都避開海水的青藍色相，島不會融進海裡
  zones: {
    campus: { top: '#ee6f5c', cliff: '#bf4a38' },
    subjects: { top: '#f5a548', cliff: '#bd7826' },
    guides: { top: '#f3d05a', cliff: '#c29d2c' },
    games: { top: '#9dcf62', cliff: '#72a535' },
    tools: { top: '#a98ddc', cliff: '#7b5fb4' },
    frozen: { top: '#cfb998', cliff: '#a08b68' }
  },
  fallbackZone: { top: '#9cc58a', cliff: '#5f8a4f' }, // 資料檔日後新增分區、這裡還沒配色時
  islet: { top: '#b5c48f', cliff: '#8aa054' }, // 小浮島改成淡橄欖色，不跟綠色的島搶
  sea: { deep: '#52aebc', shallow: '#91d9d4', foam: '#e9fbff', glint: 0.12, shadow: 0.22 },
  beach: '#f6e2ae',
  rock: '#8c979d',
  sun: { color: '#fff1db', intensity: 2.7, dir: [-0.42, 0.82, 0.42] },
  hemi: { sky: '#fff2da', ground: '#2a8aa0', intensity: 1.15 },
  cloudShadow: { color: '#06263a', opacity: 0.13 },
  dim: 1 // 島與景物顏色的整體亮度
};

// 深色模式：不刺眼的「傍晚」版本。主色降亮度、保留色相；海面更深；陽光變弱、偏暖
const DARK = {
  ...LIGHT,
  sea: { deep: '#438f9f', shallow: '#80c8c6', foam: '#9fd6e2', glint: 0.07, shadow: 0.22 },
  beach: '#dec793',
  sun: { color: '#ffe7c4', intensity: 2.3, dir: [-0.42, 0.82, 0.42] },
  hemi: { sky: '#9fb3d1', ground: '#58999c', intensity: 1.18 },
  cloudShadow: { color: '#000000', opacity: 0.12 },
  dim: 0.95
};

const darkQuery = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
export const isDark = () => !!(darkQuery && darkQuery.matches);
export const palette = () => (isDark() ? DARK : LIGHT);
export const onThemeChange = (fn) => darkQuery && darkQuery.addEventListener('change', fn);

// 鏡頭：固定等角視角。全景約 45° 俯角，點作品時抬到約 50°（數值是俯角的 sin）
export const TILT = { pano: Math.sin((45 * Math.PI) / 180), focus: Math.sin((50 * Math.PI) / 180) };

export const RENDER = {
  thick: 2.2,          // 島的崖面厚度 = 版面 depth × 這個倍數
  maxDpr: 2,           // 解析度上限
  // 自適應降解析：每 60 格算一次平均幀間隔，超過 slowMs 就降一階；連續 3 次低於 fastMs 才升回一階
  dprSteps: [2, 1.5, 1.25, 1, 0.8],
  slowMs: 24,
  fastMs: 18,
  idleFps: 30,         // 鏡頭沒在動時，水面與小船只需要 30 fps
  shadowMap: { names: 2048, numbers: 1024 }
};
