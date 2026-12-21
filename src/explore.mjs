// 互动探索纯逻辑：分数条、影子与太阳、地球四季。
// 原创实现（灵感来自互动活页范式，不使用任何第三方代码/内容）。
// 不依赖 DOM，可在 node 里单测。

/* ---------- 分数条 ---------- */

export function fractionValue(n, d) {
  return d === 0 ? NaN : n / d;
}

// 两分数是否等值（交叉相乘，避免浮点误差）：1/2 = 2/4 = 3/6。
export function fractionEqual(a, b) {
  return a.n * b.d === b.n * a.d;
}

// 比较大小：返回 -1（a 小）/ 0（相等）/ 1（a 大）。
export function compareFraction(a, b) {
  const diff = a.n * b.d - b.n * a.d;
  return diff === 0 ? 0 : diff > 0 ? 1 : -1;
}

// 等值但写法不同（分子分母都不同），如 1/2 与 2/4。
export function isEquivalentDifferentForm(a, b) {
  return fractionEqual(a, b) && (a.n !== b.n || a.d !== b.d);
}

// 分数条引导任务判定：
// 任务1 把第二条调成和第一条（1/2）一样长，且写法不同；
// 任务2 把第二条调得比第一条（3/4）长；
// 任务3 把两条都调成 1（整条涂满）。
export function fractionTaskDone(taskIndex, a, b) {
  if (taskIndex === 0) return isEquivalentDifferentForm(a, b);
  if (taskIndex === 1) return compareFraction(b, a) > 0;
  if (taskIndex === 2) return fractionEqual(a, { n: 1, d: 1 }) && fractionEqual(b, { n: 1, d: 1 });
  return false;
}

/* ---------- 影子与太阳 ---------- */

// hour: 6..18（早上 6 点到傍晚 6 点）。太阳高度角按正弦曲线：
// 早晚贴地平线、正午最高。影子长度 = 树高 / tan(高度角)，封顶防无限长。
export function shadowForHour(hour) {
  const h = Math.max(6, Math.min(18, hour));
  const t = (h - 6) / 12; // 0..1
  const altitudeDeg = Math.sin(t * Math.PI) * 72; // 正午约 72°
  const altRad = (altitudeDeg * Math.PI) / 180;
  const lengthRatio = altitudeDeg < 4
    ? 4.2
    : Math.min(4.2, 1 / Math.tan(altRad)); // 影长 / 树高
  const direction = h < 11 ? "西" : h > 13 ? "东" : "北";
  const period = h < 9 ? "清晨" : h < 11 ? "上午" : h <= 13 ? "正午" : h < 16 ? "下午" : "傍晚";
  const hh = Math.floor(h);
  const mm = Math.round((h - hh) * 60);
  const timeLabel = `${hh}:${String(mm === 60 ? 0 : mm).padStart(2, "0")}`;
  return { hour: h, altitudeDeg, lengthRatio, direction, period, timeLabel };
}

// 影子引导任务判定：
// 任务1 把太阳拖到影子最短（正午附近）；
// 任务2 让影子指向东边（下午/傍晚）；
// 任务3 让影子变得很长（清晨或傍晚，影长超过树高 2.5 倍）。
export function shadowTaskDone(taskIndex, hour) {
  const s = shadowForHour(hour);
  if (taskIndex === 0) return s.hour >= 11 && s.hour <= 13;
  if (taskIndex === 1) return s.direction === "东";
  if (taskIndex === 2) return s.lengthRatio >= 2.5;
  return false;
}

/* ---------- 地球四季 ---------- */

// month: 1..12（可带小数表示月中）。太阳直射点纬度近似：
// 3 月春分 0°、6 月夏至 +23.5°（北回归线）、9 月秋分 0°、12 月冬至 -23.5°。
export function subsolarLatitude(month) {
  const m = ((month - 1) % 12 + 12) % 12 + 1;
  return 23.5 * Math.sin((2 * Math.PI * (m - 3.2)) / 12);
}

export function northSeason(month) {
  const m = ((Math.round(month) - 1) % 12 + 12) % 12 + 1;
  if (m >= 3 && m <= 5) return "春";
  if (m >= 6 && m <= 8) return "夏";
  if (m >= 9 && m <= 11) return "秋";
  return "冬";
}

export function seasonInfo(month) {
  const lat = subsolarLatitude(month);
  const season = northSeason(month);
  const point = lat > 18 ? "北回归线附近"
    : lat < -18 ? "南回归线附近"
      : Math.abs(lat) < 6 ? "赤道附近"
        : lat > 0 ? "北半球" : "南半球";
  return { month, season, subsolarLat: lat, point };
}

// 四季引导任务判定：
// 任务1 转到北半球是夏天；任务2 转到北半球是冬天；任务3 转到春分/秋分附近（直射赤道）。
export function seasonTaskDone(taskIndex, month) {
  const info = seasonInfo(month);
  if (taskIndex === 0) return info.season === "夏";
  if (taskIndex === 1) return info.season === "冬";
  if (taskIndex === 2) return Math.abs(info.subsolarLat) < 6;
  return false;
}

// 探索节点完成奖励：完成全部引导任务给 3 星，爪印币按首次/重复区分（调用方记账）。
export const EXPLORE_TASKS_PER_NODE = 3;
export const EXPLORE_POINTS_FIRST = 30;
export const EXPLORE_POINTS_REPEAT = 5;
