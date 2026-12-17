// 島嶼輪廓產生器：用固定種子產生三種寬度（wide／medium／narrow）的島嶼輪廓、位置、裝飾與步道，
// 寫進 site/data/layout.json。網站載入時直接讀這些座標，每次形狀都一樣；網站本身不會執行這支程式。
//
// 用法（只有想重新設計島嶼形狀時才需要）：
//   node tools/gen-islands.mjs            依 layout.json 裡的 seed 重新產生
//   node tools/gen-islands.mjs 新種子字串   換一組形狀
//
// 新增作品「不需要」重跑：島放不下時，網站會自動把那座島等比例放大。
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { prepare } from '../site/js/data-loader.js';
import { capWidth, computeLayout, packZone, METRICS } from '../site/js/layout.js';
import { rng, genOutline, genBlob, separate, absPts, pointInPoly, closest } from '../site/js/terrain.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const worksPath = join(root, 'site/data/works.json');
const layoutPath = join(root, 'site/data/layout.json');
const model = prepare(JSON.parse(readFileSync(worksPath, 'utf8')));
const old = JSON.parse(readFileSync(layoutPath, 'utf8'));
const seed = process.argv[2] || old.seed || 'works-island-v3';

// 三種版面的基本設定（方案 B「一條航線逛到底」）。
// route 是逛的順序，三種螢幕都一樣；步道沿著 route 串成一條，不交叉。
// anchors 是各島的大致方位：桌機從左上往右下斜著走、一高一低交錯（斜坡階梯），平板與手機左右交錯往下走。
// 島的大小：內容框（含留白）的面積 ≈ area ×（作品數＋1），每件作品分到的地差不多大；
// aspect 是島的寬高比範圍，避免細長條。squeeze 是往群島中心收攏的力道，小一點才保得住航線形狀。
const ROUTE = ['campus', 'subjects', 'guides', 'games', 'tools', 'frozen'];
const routeWalkways = () => ROUTE.slice(1).map((id, i) => [ROUTE[i], id]);
const PLANS = {
  wide: {
    minWidth: 1000, nodes: 'names', margin: 34, gap: 52, squeezeX: 0.15, squeezeY: 0.15,
    area: 21000, aspect: [1.15, 1.9],
    anchors: { campus: [150, 190], subjects: [360, 420], guides: [590, 230], games: [760, 520], tools: [990, 350], frozen: [1100, 650] },
    walkways: routeWalkways()
  },
  medium: {
    minWidth: 600, nodes: 'names', margin: 28, gap: 44, squeezeX: 0.25, squeezeY: 0.35,
    area: 18000, aspect: [1.1, 1.7],
    anchors: { campus: [150, 150], subjects: [470, 380], guides: [140, 620], games: [460, 860], tools: [150, 1100], frozen: [470, 1320] },
    walkways: routeWalkways()
  },
  narrow: {
    minWidth: 0, nodes: 'numbers', margin: 14, gap: 26, squeezeX: 0.2, squeezeY: 0.35,
    area: 6200, aspect: [1.05, 1.6],
    anchors: { campus: [110, 120], subjects: [290, 300], guides: [105, 480], games: [290, 660], tools: [105, 840], frozen: [290, 1010] },
    walkways: routeWalkways()
  }
};
const CELL_ORDER = (old.layouts && old.layouts.wide && old.layouts.wide.cellOrder) || {};

// 依作品數找內容寬度：讓「內容框＋留白」的面積最接近 area ×（作品數＋1），寬高比落在 aspect 範圍內
function fitWidth(zone, n, minWidth, m, P) {
  const target = P.area * (n + 1);
  const pad = m.pad * 1.25;
  let best = null;
  for (let w = Math.max(minWidth, 60); w <= minWidth + 900; w += 4) {
    const { h } = packZone(model, zone, w, m, P.nodes, CELL_ORDER[zone.id]);
    const bw = w + pad * 2;
    const bh = h + pad * 2;
    const ar = bw / bh;
    const score = Math.abs(Math.log((bw * bh) / target)) + 0.8 * Math.max(0, ar - P.aspect[1], P.aspect[0] - ar);
    if (!best || score < best.score) best = { w, score };
  }
  return best.w;
}

function planLayout(key, P) {
  const m = METRICS[P.nodes];
  const R = rng(seed + ':' + key);
  const islands = model.zones.map((zone) => {
    const works = model.worksInZone(zone.id);
    const sub = works.length > 0 && works.every((w) => w.subzone);
    const minWidth = Math.max(0, ...works.map((work) => capWidth(work, P.nodes))) + (sub ? 2 * m.cellPad : 0);
    const contentW = fitWidth(zone, works.length, minWidth, m, P);
    const { h } = packZone(model, zone, contentW, m, P.nodes, CELL_ORDER[zone.id]);
    const pts = genOutline({ w: contentW, h, pad: m.pad * 1.25, seed: seed + ':' + key + ':' + zone.id, bays: 1 + Math.floor(R() * 2), capes: 1 + Math.floor(R() * 2) });
    const [ax, ay] = P.anchors[zone.id] || [R() * 800, R() * 800];
    return { zone, contentW, cx: ax * 1.8, cy: ay * 1.8, pts, s: 1 };
  });

  // 往群島中心收攏、再推開到間距 gap，重複幾次，讓島與島靠近但不重疊
  separate(islands, P.gap);
  for (let round = 0; round < 40; round++) {
    const gx = islands.reduce((a, i) => a + i.cx, 0) / islands.length;
    const gy = islands.reduce((a, i) => a + i.cy, 0) / islands.length;
    islands.forEach((i) => { i.cx += (gx - i.cx) * 0.08 * P.squeezeX; i.cy += (gy - i.cy) * 0.08 * P.squeezeY; });
    separate(islands, P.gap);
  }

  // 裝飾：沙洲、礁石、小浮島，放在島外的水面上，不碰到任何島
  const abs = islands.map(absPts);
  const k = P.nodes === 'names' ? 1 : 0.6;
  const decor = [];
  const freeAt = (x, y, clear) => abs.every((A) => !pointInPoly(x, y, A) && A.every(([px, py]) => Math.hypot(px - x, py - y) > clear))
    && decor.every((d) => Math.hypot(d.x - x, d.y - y) > clear * 1.6);
  const shoreDist = (isl, a) => {
    // 沿角度 a 找輪廓上最遠的點，當作岸邊距離
    let best = 0;
    isl.pts.forEach(([x, y]) => {
      const pa = Math.atan2(y, x);
      let d = Math.abs(pa - a) % (Math.PI * 2);
      if (d > Math.PI) d = Math.PI * 2 - d;
      if (d < 0.12) best = Math.max(best, Math.hypot(x, y));
    });
    return best;
  };
  const place = (isl, type, off, clear, extra) => {
    for (let t = 0; t < 24; t++) {
      const a = R() * Math.PI * 2;
      const dist = shoreDist(isl, a) + off;
      const x = isl.cx + Math.cos(a) * dist;
      const y = isl.cy + Math.sin(a) * dist;
      if (!freeAt(x, y, clear)) continue;
      const d = Object.assign({ type, zone: isl.zone.id, x, y, dx: Math.round(x - isl.cx), dy: Math.round(y - isl.cy) }, extra());
      decor.push(d);
      return;
    }
  };
  islands.forEach((isl) => {
    place(isl, 'sandbar', 26 * k, 30 * k, () => {
      const rx = Math.round((26 + R() * 18) * k);
      const ry = Math.round(rx * 0.38);
      return { rx, ry, rot: Math.round((R() - 0.5) * 50), pts: genBlob({ rx, ry, seed: seed + ':sb:' + key + isl.zone.id }) };
    });
    if (R() < 0.75) {
      place(isl, 'reef', 30 * k, 26 * k, () => {
        const rocks = [];
        const n = 3 + Math.floor(R() * 3);
        for (let i = 0; i < n; i++) rocks.push([Math.round((R() - 0.5) * 26 * k), Math.round((R() - 0.5) * 14 * k), Math.round((3 + R() * 4) * k)]);
        return { r: Math.round(18 * k), rocks };
      });
    }
    if (R() < 0.6) {
      place(isl, 'islet', 44 * k, 40 * k, () => {
        const rx = Math.round((16 + R() * 10) * k);
        return { r: rx, pts: genBlob({ rx, ry: Math.round(rx * 0.72), seed: seed + ':is:' + key + isl.zone.id }), prop: ['tree', 'pine', 'bush', 'rock'][Math.floor(R() * 4)] };
      });
    }
  });

  // 步道：高低（rise）、彎度（bend）、樣式各不相同；只是裝飾
  const walkways = P.walkways.map(([from, to], i) => {
    const arch = i % 2 === 0;
    return {
      from, to, kind: arch ? 'arch' : 'deck',
      rise: arch ? Math.round((8 + R() * 12) * k) : Math.round(R() * 3 * k),
      bend: Math.round((R() - 0.5) * 36) / 100
    };
  });

  // 檢查最近距離，避免意外重疊
  for (let i = 0; i < abs.length; i++) for (let j = i + 1; j < abs.length; j++) {
    const c = closest(abs[i], abs[j]);
    if (c.d < P.gap - 2) console.warn('太近：', key, islands[i].zone.id, islands[j].zone.id, c.d.toFixed(1));
  }

  return {
    minWidth: P.minWidth, nodes: P.nodes, margin: P.margin, gap: P.gap,
    cellOrder: CELL_ORDER,
    islands: Object.fromEntries(islands.map((i) => [i.zone.id, { cx: i.cx, cy: i.cy, contentW: i.contentW, pts: i.pts }])),
    decor: decor.map(({ x, y, ...rest }) => rest),
    walkways
  };
}

const layouts = {};
Object.entries(PLANS).forEach(([key, P]) => {
  const L = planLayout(key, P);
  // 用網站同一套程式算一次，把位置換成「左上角對齊 margin」後的座標再存檔
  const lay = computeLayout(model, { layouts: { [key]: L } }, key);
  lay.islands.forEach((isl) => {
    L.islands[isl.zone.id].cx = Math.round(isl.cx);
    L.islands[isl.zone.id].cy = Math.round(isl.cy);
  });
  L.width = Math.round(lay.width);
  L.height = Math.round(lay.height);
  layouts[key] = L;
  console.log(key, L.width + '×' + L.height, '裝飾', L.decor.length, '件');
});

const out = {
  '說明': '地圖版面設定（不含任何作品內容）。layouts 有 wide／medium／narrow 三種螢幕寬度；islands 是各分區島嶼的中心（cx、cy）、內容寬度（contentW）與輪廓座標（pts，以島中心為原點），由 tools/gen-islands.mjs 依 seed 固定產生，每次載入形狀相同；decor 是沙洲、礁石、小浮島；walkways 是島與島之間的裝飾步道（kind：arch 拱橋／deck 棧道，rise 拱起高度，bend 彎度），只是步道，不代表作品關聯；cellOrder 是子區排列順序。作品節點位置由程式依 works.json 自動計算，作品變多放不下時島會自動等比例放大。props 是標題列旁的小插畫，subzoneProps 是子區小插畫，scenery 是島上的景物與地標建築（對應 assets/props.svg 的 id）。art 是各分區的選填插圖資產槽：填入圖片路徑（例如 assets/zones/campus.webp）就以圖片取代該區的 SVG 地形，留 null 則使用 SVG。',
  seed,
  layouts,
  props: old.props,
  subzoneProps: old.subzoneProps,
  scenery: old.scenery,
  art: old.art
};

// 輪廓座標一個點一行太長，壓成一行一個陣列，方便閱讀
let text = JSON.stringify(out, null, 2);
text = text.replace(/\[\s+(-?\d+),\s+(-?\d+)\s+\]/g, '[$1, $2]').replace(/\[\s+(-?\d+),\s+(-?\d+),\s+(-?\d+)\s+\]/g, '[$1, $2, $3]');
text = text.replace(/"(pts|rocks)": \[\s+([\s\S]*?)\s+\]/g, (m, k, body) => `"${k}": [${body.replace(/\s*\n\s*/g, ' ')}]`);
writeFileSync(layoutPath, text + '\n');
console.log('已寫入', layoutPath);
