// 纯逻辑引擎：星级、积分、称号、复习调度、定级跳关、宝箱分配。
// 不依赖 DOM，可在 node 里单测。

export const PASS_ACCURACY = 0.6; // 达到 60% 才算通关解锁
export const TITLES = [
  { min: 0, name: "见习侦探" },
  { min: 500, name: "动物小侦探" },
  { min: 1500, name: "森林侦探" },
  { min: 3000, name: "海洋侦探" },
  { min: 5000, name: "王牌侦探" },
];

export function titleFor(points) {
  let current = TITLES[0].name;
  for (const t of TITLES) if (points >= t.min) current = t.name;
  return current;
}

// accuracy: 0..1。未达通关线返回 0 星。
export function starsFor(accuracy) {
  if (accuracy < PASS_ACCURACY) return 0;
  if (accuracy >= 0.95) return 3;
  if (accuracy >= 0.85) return 2;
  return 1;
}

// 一道题的积分：复习题 +3，新题 +2；用提示减半（向下取整，至少 1）。
export function questionPoints({ isReview = false, usedHint = false } = {}) {
  const base = isReview ? 3 : 2;
  return usedHint ? Math.max(1, Math.floor(base / 2)) : base;
}

// 连对奖励：连对到 5 额外 +5，到 10 额外 +10（每关内各触发一次由调用方控制）。
export function streakBonus(streak) {
  if (streak === 5) return 5;
  if (streak === 10) return 10;
  return 0;
}

// 通关积分：首次通关 +20，三星再 +10；已三星的关重复刷不给通关分。
export function completionPoints({ firstPass, stars, previousStars }) {
  if (previousStars >= 3) return 0;
  let pts = 0;
  if (firstPass) pts += 20;
  if (stars >= 3 && previousStars < 3) pts += 10;
  return pts;
}

export const POINTS = {
  dailyTask: 30,
  dailyCardFull: 50, // 动物卡集齐后，今日任务改给额外积分
  weeklyStreak: 50,
  habitatSet: 100,
  shinyCard: 50,
  poetryDaily: 10, // 每日一诗读完奖励（每天一次）
  poetryGame: 10,  // 诗词小游戏一局答对过半的完成奖励
  wenyanDaily: 10, // 文言文每日一句读完奖励（每天一次，与每日一诗独立记账）
  wenyanGame: 10,  // 文言文小游戏一局答对过半的完成奖励
};

// 下一张未获得的动物卡（按卡序），集齐返回 null。
export function nextUnownedCard(cards, ownedIds) {
  return cards.find((c) => !ownedIds.has(c.id)) || null;
}

// 今日任务爆卡判定：三项完成且今天还没领过卡才触发；
// 有未获得卡 -> 爆卡，全集齐 -> 额外积分。
export function dailyCardReward(daily, cards, ownedIds) {
  if (!daily || daily.cardClaimed) return { action: "none" };
  if (!(daily.newDone && daily.reviewDone && daily.freeDone)) return { action: "none" };
  const card = nextUnownedCard(cards, ownedIds);
  if (card) return { action: "card", cardId: card.id };
  return { action: "points", points: POINTS.dailyCardFull };
}

// 跨天结算：昨天三项完成但没领卡，结转一张待补领卡，不因过夜作废。
export function rolloverDaily(daily, today) {
  if (!daily || daily.date === today) return { daily, carriedCard: false };
  const carriedCard = Boolean(daily.date && daily.newDone && daily.reviewDone && daily.freeDone && !daily.cardClaimed);
  return {
    daily: { date: today, newDone: false, reviewDone: false, freeDone: false, rewarded: false, cardClaimed: false },
    carriedCard,
  };
}

// 宝箱关发卡：原卡未被拿走就发原卡；已被今日任务拿走则改发下一张未获得；
// 全集齐返回 null（调用方改给积分）。同一宝箱只发一次由调用方记账。
export function chestCardFor(nodeCardId, cards, ownedIds) {
  if (nodeCardId && !ownedIds.has(nodeCardId)) return nodeCardId;
  const next = nextUnownedCard(cards, ownedIds);
  return next ? next.id : null;
}

// 复习调度：错题阶段 0->1天, 1->3天, 2->7天；连续答对2次移出。
export const REVIEW_INTERVALS_DAYS = [1, 3, 7];

export function nextReview(entry, correct, now = Date.now()) {
  if (correct) {
    const streak = (entry.streak || 0) + 1;
    if (streak >= 2) return null; // 移出错题本
    const stage = Math.min((entry.stage || 0) + 1, REVIEW_INTERVALS_DAYS.length - 1);
    return { ...entry, streak, stage, due: now + REVIEW_INTERVALS_DAYS[stage] * 86400000 };
  }
  return { ...entry, streak: 0, stage: 0, due: now + REVIEW_INTERVALS_DAYS[0] * 86400000 };
}

export function newWrongEntry(question, nodeId, now = Date.now()) {
  return {
    key: `${nodeId}::${question.prompt}`,
    nodeId,
    question: {
      prompt: question.prompt,
      options: [...question.options],
      answer: question.answer,
      explain: question.explain,
      hint: question.hint || "",
      speak: question.speak || "",
    },
    streak: 0,
    stage: 0,
    due: now + REVIEW_INTERVALS_DAYS[0] * 86400000,
    addedAt: now,
  };
}

// 定级挑战：最多往前跳三关，正确率 >=90% 通过。
export const PLACEMENT_MAX_SKIP = 3;
export const PLACEMENT_PASS = 0.9;

export function placementPassed(correct, total) {
  return total > 0 && correct / total >= PLACEMENT_PASS;
}

// 给 14 条路线分配宝箱关：总数恰好 cardCount，均匀分布在各路线里程碑位置。
// routes: [{ key, nodes: [...] }]，返回 Map(nodeId -> cardIndex)
export function assignChests(routes, cardCount) {
  const totalNodes = routes.reduce((sum, r) => sum + r.nodes.length, 0);
  // 每条路线宝箱数按节点数比例分配，最大余数法凑满 cardCount
  const quotas = routes.map((r) => {
    const exact = (r.nodes.length / totalNodes) * cardCount;
    return { route: r, base: Math.floor(exact), frac: exact - Math.floor(exact) };
  });
  let assigned = quotas.reduce((s, q) => s + q.base, 0);
  const byFrac = [...quotas].sort((a, b) => b.frac - a.frac);
  for (let i = 0; assigned < cardCount; i = (i + 1) % byFrac.length) {
    byFrac[i].base += 1;
    assigned += 1;
  }
  const result = new Map();
  let cardIndex = 0;
  // 按年级/科目顺序轮流发卡，让早期宝箱先拿到普通卡、后期稀有/闪卡由卡序决定
  const chestNodeIds = [];
  for (const { route, base } of quotas) {
    const n = route.nodes.length;
    for (let k = 0; k < base; k += 1) {
      // 均匀取点：把路线切成 base 段，每段末尾附近一个宝箱
      const pos = Math.min(n - 1, Math.floor(((k + 1) * n) / base) - 1);
      chestNodeIds.push(route.nodes[pos].id);
    }
  }
  for (const id of chestNodeIds) {
    if (!result.has(id) && cardIndex < cardCount) {
      result.set(id, cardIndex);
      cardIndex += 1;
    }
  }
  return result;
}

// 连续天数：给定上次学习日期字符串(YYYY-MM-DD)与今天，返回新连续天数。
export function nextStreakDays(lastDate, today, current) {
  if (lastDate === today) return Math.max(current, 1);
  const yesterday = new Date(`${today}T12:00:00`);
  yesterday.setDate(yesterday.getDate() - 1);
  const yStr = todayStr(yesterday);
  if (lastDate === yStr) return current + 1;
  return 1; // 断签不清零积分，连续天数重新计
}

export function todayStr(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

// ---- 开始级别（一年级至六年级，向下兼容解锁）----
// 选 N 年级解锁 1–N 号岛；家长页可改级别，不清进度。
export const MIN_GRADE = 1;
export const MAX_GRADE = 6;

export function isValidGradeLevel(g) {
  return Number.isInteger(g) && g >= MIN_GRADE && g <= MAX_GRADE;
}

// 级别归一化：存档/导入数据里可能是字符串 "6"，统一转成整数；非法返回 null。
// （旧版 isValidGradeLevel 只认整数，字符串级别会被误判为未选、回退二年级，
// 表现为选了六年级三到五年级岛仍带锁标。）
export function normalizeGradeLevel(g) {
  const n = Number(g);
  return Number.isInteger(n) && n >= MIN_GRADE && n <= MAX_GRADE ? n : null;
}

// 年级岛是否解锁：年级 ≤ 所选级别即开放（向下兼容）。
export function isGradeUnlocked(grade, gradeLevel) {
  const g = normalizeGradeLevel(grade);
  const level = normalizeGradeLevel(gradeLevel);
  return g !== null && level !== null && g <= level;
}

// 某级别下被锁定的年级集合：选 6 为 []，选 5 为 [6]，选 2 为 [3,4,5,6]。
export function lockedGrades(gradeLevel) {
  const level = normalizeGradeLevel(gradeLevel) ?? 2;
  return [1, 2, 3, 4, 5, 6].filter((g) => g > level);
}

// 是否已有学习进度：积分、星星、动物卡、错题、数独、诗词任一有记录。
export function hasProgress(state) {
  if (!state) return false;
  return (state.points || 0) > 0
    || Object.keys(state.stars || {}).length > 0
    || Object.keys(state.cards || {}).length > 0
    || (state.wrong || []).length > 0
    || Object.keys(state.sudoku || {}).length > 0
    || (state.poetry?.games || 0) > 0
    || Boolean(state.poetry?.dailyReadDate)
    || (state.wenyan?.games || 0) > 0
    || Boolean(state.wenyan?.dailyReadDate);
}

// 首次打开且无任何进度才需要选级别；老用户不打扰。
export function needsLevelChoice(state) {
  return normalizeGradeLevel(state?.gradeLevel) === null && !hasProgress(state);
}

// 已选级别直接用；老用户（有进度未选）默认二年级；新用户返回 null 待选择。
export function resolveGradeLevel(state) {
  const level = normalizeGradeLevel(state?.gradeLevel);
  if (level !== null) return level;
  return hasProgress(state) ? 2 : null;
}

// 每日任务新学推荐：从所选年级按星期轮换科目，取该科下一个已解锁未通关节点；
// 该年级全部通关则逐级回退低年级未通关（不推荐高于所选级别的锁定年级）；
// 全部通关返回 null（走自选流程）。
// routes: [{ grade, subject, nodes: [{ id, indexInRoute }] }]，stars: nodeId -> 星级
export function pickDailyNode(routes, stars, gradeLevel, dayIndex = 0) {
  const grade = normalizeGradeLevel(gradeLevel) ?? 2;
  const pickFromGrade = (g) => {
    const gradeRoutes = (routes || []).filter((r) => r.grade === g);
    if (!gradeRoutes.length) return null;
    const start = ((dayIndex % gradeRoutes.length) + gradeRoutes.length) % gradeRoutes.length;
    for (let k = 0; k < gradeRoutes.length; k += 1) {
      const route = gradeRoutes[(start + k) % gradeRoutes.length];
      const node = route.nodes.find((n, i) => !stars?.[n.id]
        && (i === 0 || stars?.[route.nodes[i - 1].id]));
      if (node) return node;
    }
    return null;
  };
  for (let g = grade; g >= MIN_GRADE; g -= 1) {
    const node = pickFromGrade(g);
    if (node) return node;
  }
  return null;
}

// ---- 首页地图拖动平移 ----
// 画布比屏幕大一圈（CSS .map-pan inset:-9%），平移量钳制在溢出范围内，
// 拖不出画面；位移超过阈值算拖动（松手不误触岛屿点击），小位移仍算点击。
export const MAP_DRAG_THRESHOLD_PX = 8;
export function isDragDistance(dx, dy, threshold = MAP_DRAG_THRESHOLD_PX) {
  return Math.hypot(dx, dy) > threshold;
}
export function clampPan(x, y, maxX, maxY) {
  const clamp = (v, m) => Math.max(-m, Math.min(m, v));
  return { x: clamp(x, Math.max(0, maxX)), y: clamp(y, Math.max(0, maxY)) };
}
