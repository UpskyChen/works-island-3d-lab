// 3D 場景的配色與渲染參數（只影響畫面，不含任何作品內容；works.json 與 layout.json 都不需要改）。
// 各區頂面是主色，崖面是同色系的深色。

const LIGHT = {
  zones: {
    campus: { top: '#f69a48', cliff: '#ce8b51' },
    subjects: { top: '#a8c790', cliff: '#66936a' },
    games: { top: '#a678f5', cliff: '#9376bf' },
    tools: { top: '#3fa9e8', cliff: '#588fb4' },
    frozen: { top: '#bcd8ef', cliff: '#7498bb' },
    growth: { top: '#f5afc8', cliff: '#b97696' }
  },
  fallbackZone: { top: '#9cc58a', cliff: '#5f8a4f' }, // 資料檔日後新增分區、這裡還沒配色時
  islet: { top: '#86c96a', cliff: '#4f8a43' },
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
