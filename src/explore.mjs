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

/* ---------- 场景几何（太阳东升西落） ---------- */
// 画面约定：左侧是西、右侧是东。清晨 6 点太阳在东边（右侧）升起，
// 影子指向西边（左侧）；傍晚太阳落到西边（左侧），影子指向东边（右侧）。
// 太阳与影子永远在树的两侧，正午太阳最高、影子最短。
export const SHADOW_SCENE = {
  width: 800, height: 380,
  sunEastX: 740, sunWestX: 60, sunBaseY: 300, sunPeakLift: 230,
  treeX: 400, groundY: 330,
};

export function sunPositionForHour(hour) {
  const t = (Math.max(6, Math.min(18, hour)) - 6) / 12; // 0 清晨 .. 1 傍晚
  const { sunEastX, sunWestX, sunBaseY, sunPeakLift } = SHADOW_SCENE;
  return {
    t,
    x: sunEastX + (sunWestX - sunEastX) * t, // 东（右）→ 西（左）
    y: sunBaseY - Math.sin(t * Math.PI) * sunPeakLift,
  };
}

// 由画面 x 反推时刻（不钳制，拖过头时给出界外值供橡皮筋阻尼处理）。
// 太阳越往西（x 越小）时间越晚。
export function hourFromSunX(x) {
  const { sunEastX, sunWestX } = SHADOW_SCENE;
  const t = (sunEastX - x) / (sunEastX - sunWestX);
  return 6 + t * 12;
}

// 影子几何：方向与太阳方位相反且连续变化（清晨朝西、正午缩在脚边、傍晚朝东），
// 不再在正午附近跳变。shadowEndX 相对树的位置与太阳相反侧。
export function shadowGeometry(hour) {
  const s = shadowForHour(hour);
  const sun = sunPositionForHour(s.hour);
  const t = (s.hour - 6) / 12;
  const lengthPx = Math.min(320, s.lengthRatio * 105);
  // 水平分量：清晨 -1（西）、正午 0、傍晚 +1（东），余弦连续过渡。
  const horizontal = -Math.cos(t * Math.PI);
  const shadowEndX = SHADOW_SCENE.treeX + horizontal * lengthPx;
  return {
    ...s, sunX: sun.x, sunY: sun.y, lengthPx, horizontal, shadowEndX,
    // 太阳在树东侧时影子在西侧，反之亦然（正午两者都贴近树）。
    sunSide: Math.sign(sun.x - SHADOW_SCENE.treeX),
    shadowSide: Math.sign(shadowEndX - SHADOW_SCENE.treeX),
  };
}

/* ---------- 地球轨道几何 ---------- */
export const SEASON_SCENE = { width: 800, height: 390, cx: 400, cy: 195, rx: 300, ry: 138 };

export function earthPositionForMonth(month) {
  // 6 月在轨道左侧：北极向右倾斜朝向太阳，北半球是夏天；
  // 12 月在右侧，北极背向太阳，北半球是冬天。
  const angle = Math.PI + ((month - 6) / 12) * Math.PI * 2;
  const { cx, cy, rx, ry } = SEASON_SCENE;
  return { angle, x: cx + Math.cos(angle) * rx, y: cy + Math.sin(angle) * ry };
}

// 由画面点反推月份（连续值，落在 [1, 13)；调用方负责跨年展开避免跳变）。
export function monthFromPoint(x, y) {
  const { cx, cy, rx, ry } = SEASON_SCENE;
  const angle = Math.atan2((y - cy) / ry, (x - cx) / rx);
  const month = 6 + ((angle - Math.PI) / (Math.PI * 2)) * 12;
  return ((month - 1) % 12 + 12) % 12 + 1;
}

// 把月份展开到离 reference 最近的等价值（相差整年视为同一位置），
// 拖动跨过 12 月→1 月时不跳变。
export function unwrapMonth(month, reference) {
  let m = month;
  while (m - reference > 6) m -= 12;
  while (m - reference < -6) m += 12;
  return m;
}

export function normalizeMonth(month) {
  return ((month - 1) % 12 + 12) % 12 + 1;
}

// 四季关键点：春分 / 夏至 / 秋分 / 冬至附近月份，拖动松手时轻吸附。
export const SEASON_SNAP_MONTHS = [3.2, 6.2, 9.2, 12.2];

/* ---------- 拖动手感纯逻辑（弹簧 / 惯性 / 吸附 / 橡皮筋） ---------- */

export function clampValue(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

// 橡皮筋阻尼：界内原样返回，拖过边界后只跟随 resistance 比例，
// 越拖越「沉」，松手再弹簧回位（Apple 式过界手感）。
export function rubberBand(value, min, max, resistance = 0.35) {
  if (value < min) return min + (value - min) * resistance;
  if (value > max) return max + (value - max) * resistance;
  return value;
}

// 吸附判定：value 距最近吸附点不超过 threshold 时吸过去。
export function snapTo(value, targets, threshold) {
  let best = null;
  for (const target of targets) {
    const dist = Math.abs(value - target);
    if (dist <= threshold && (best === null || dist < best.dist)) {
      best = { target, dist };
    }
  }
  return best
    ? { value: best.target, snapped: true, target: best.target }
    : { value, snapped: false, target: null };
}

// 弹簧积分一步（半隐式欧拉）：state = { x, v }，朝 target 运动。
// stiffness 越大跟随越紧，damping 接近 2*sqrt(stiffness) 时临界阻尼不振荡；
// 略小于临界值会带一点回弹。dt 秒，内部钳制防切后台回来爆冲。
export function springStep(state, target, dt, { stiffness = 170, damping = 24 } = {}) {
  const h = clampValue(dt, 0, 1 / 30);
  const accel = stiffness * (target - state.x) - damping * state.v;
  const v = state.v + accel * h;
  return { x: state.x + v * h, v };
}

export function springSettled(state, target, eps = 0.001, vEps = 0.01) {
  return Math.abs(state.x - target) <= eps && Math.abs(state.v) <= vEps;
}

// 惯性滑行一步：速度按指数摩擦衰减，位置随之积分。
export function inertiaStep(state, dt, friction = 2.4) {
  const h = clampValue(dt, 0, 1 / 30);
  const decay = Math.exp(-friction * h);
  const v = state.v * decay;
  // 用衰减前后的平均速度积分，帧率不同结果也接近。
  return { x: state.x + ((state.v + v) / 2) * h, v };
}

// 由拖动采样点估松手速度（单位/秒）：只看最近 windowMs 内的采样，
// 停住再松手速度自然归零，不会误触发惯性。
export function estimateVelocity(samples, nowMs, windowMs = 110) {
  const recent = samples.filter((s) => nowMs - s.t <= windowMs);
  if (recent.length < 2) return 0;
  const first = recent[0];
  const last = recent[recent.length - 1];
  const dt = (last.t - first.t) / 1000;
  if (dt <= 0.001) return 0;
  return (last.value - first.value) / dt;
}

// 松手后惯性滑行预计停在哪里（指数摩擦的总位移 = v / friction）。
export function inertiaRestPosition(x, v, friction = 2.4) {
  return x + v / friction;
}
