import assert from "node:assert/strict";
import {
  starsFor, questionPoints, streakBonus, completionPoints, titleFor,
  nextReview, newWrongEntry, placementPassed, assignChests, nextStreakDays,
  dailyCardReward, chestCardFor, nextUnownedCard, rolloverDaily,
  hasProgress, needsLevelChoice, resolveGradeLevel, pickDailyNode, isGradeUnlocked, isValidGradeLevel,
  normalizeGradeLevel, lockedGrades,
  isDragDistance, clampPan,
} from "../src/engine.mjs";

// 星级
assert.equal(starsFor(1), 3);
assert.equal(starsFor(0.95), 3);
assert.equal(starsFor(0.9), 2);
assert.equal(starsFor(0.85), 2);
assert.equal(starsFor(0.7), 1);
assert.equal(starsFor(0.6), 1);
assert.equal(starsFor(0.59), 0);
assert.equal(starsFor(0), 0);

// 积分
assert.equal(questionPoints({}), 2);
assert.equal(questionPoints({ isReview: true }), 3);
assert.equal(questionPoints({ usedHint: true }), 1);
assert.equal(questionPoints({ isReview: true, usedHint: true }), 1);
assert.equal(streakBonus(5), 5);
assert.equal(streakBonus(10), 10);
assert.equal(streakBonus(4), 0);
assert.equal(completionPoints({ firstPass: true, stars: 3, previousStars: 0 }), 30);
assert.equal(completionPoints({ firstPass: true, stars: 1, previousStars: 0 }), 20);
assert.equal(completionPoints({ firstPass: false, stars: 3, previousStars: 2 }), 10);
assert.equal(completionPoints({ firstPass: false, stars: 3, previousStars: 3 }), 0);
assert.equal(completionPoints({ firstPass: false, stars: 2, previousStars: 1 }), 0);

// 称号
assert.equal(titleFor(0), "见习侦探");
assert.equal(titleFor(499), "见习侦探");
assert.equal(titleFor(500), "动物小侦探");
assert.equal(titleFor(1500), "森林侦探");
assert.equal(titleFor(3000), "海洋侦探");
assert.equal(titleFor(5000), "王牌侦探");

// 错题复习调度 1/3/7 天，连续答对2次移出
const now = Date.UTC(2026, 11, 18, 12);
const entry = newWrongEntry(
  { prompt: "1+1=?", options: ["2", "3"], answer: "2", explain: "1+1=2" },
  "g1-math-01", now,
);
assert.equal(entry.due - now, 86400000);
const after1 = nextReview(entry, true, now);
assert.equal(after1.streak, 1);
assert.equal(after1.due - now, 3 * 86400000);
assert.equal(nextReview(after1, true, now), null);
const afterWrong = nextReview(after1, false, now);
assert.equal(afterWrong.streak, 0);
assert.equal(afterWrong.due - now, 86400000);

// 定级挑战 90%
assert.equal(placementPassed(9, 10), true);
assert.equal(placementPassed(10, 10), true);
assert.equal(placementPassed(8, 10), false);

// 宝箱分配：14 条路线共 48 个宝箱，节点不重复
const lens = [32, 36, 28, 32, 20, 24, 12, 16, 10, 14, 14, 16, 12, 16];
const routes = lens.map((len, r) => ({
  key: `route-${r}`,
  nodes: Array.from({ length: len }, (_, i) => ({ id: `r${r}-n${i}` })),
}));
const chests = assignChests(routes, 48);
assert.equal(chests.size, 48);
assert.equal(new Set(chests.values()).size, 48);
for (const route of routes) {
  const count = route.nodes.filter((n) => chests.has(n.id)).length;
  assert.ok(count >= 2, `${route.key} 应至少有 2 个宝箱关，实际 ${count}`);
}

// 连续天数
assert.equal(nextStreakDays("2026-12-18", "2026-12-18", 3), 3);
assert.equal(nextStreakDays("2026-12-17", "2026-12-18", 3), 4);
assert.equal(nextStreakDays("2026-12-10", "2026-12-18", 3), 1);
assert.equal(nextStreakDays("", "2026-12-18", 0), 1);

// 今日任务爆卡：三项完成未领卡 -> 爆下一张；已领/未完成 -> none；集齐 -> 积分
const fakeCards = [{ id: "c1" }, { id: "c2" }, { id: "c3" }];
const doneDaily = { newDone: true, reviewDone: true, freeDone: true, rewarded: true, cardClaimed: false };
assert.deepEqual(dailyCardReward(doneDaily, fakeCards, new Set(["c1"])),
  { action: "card", cardId: "c2" });
// 补发：rewarded 已 true 但 cardClaimed 未标记，照样能领
assert.equal(dailyCardReward({ ...doneDaily, cardClaimed: undefined }, fakeCards, new Set()).action, "card");
assert.deepEqual(dailyCardReward({ ...doneDaily, cardClaimed: true }, fakeCards, new Set()),
  { action: "none" });
assert.deepEqual(dailyCardReward({ ...doneDaily, freeDone: false }, fakeCards, new Set()),
  { action: "none" });
assert.deepEqual(dailyCardReward(doneDaily, fakeCards, new Set(["c1", "c2", "c3"])),
  { action: "points", points: 50 });

// 跨天结转：昨天完成未领卡 -> 结转一张；已领/未完成/同日 -> 不结转
const yesterdayDone = { date: "2026-12-18", newDone: true, reviewDone: true, freeDone: true, rewarded: true, cardClaimed: false };
const rolled = rolloverDaily(yesterdayDone, "2026-12-19");
assert.equal(rolled.carriedCard, true);
assert.deepEqual(rolled.daily, { date: "2026-12-19", newDone: false, reviewDone: false, freeDone: false, rewarded: false, cardClaimed: false });
assert.equal(rolloverDaily({ ...yesterdayDone, cardClaimed: true }, "2026-12-19").carriedCard, false);
assert.equal(rolloverDaily({ ...yesterdayDone, freeDone: false }, "2026-12-19").carriedCard, false);
assert.equal(rolloverDaily(yesterdayDone, "2026-12-18").carriedCard, false);
assert.equal(rolloverDaily({ date: "", newDone: true, reviewDone: true, freeDone: true }, "2026-12-19").carriedCard, false);

// 宝箱发卡：原卡在 -> 原卡；原卡被今日任务拿走 -> 下一张；全集齐 -> null
assert.equal(chestCardFor("c2", fakeCards, new Set(["c1"])), "c2");
assert.equal(chestCardFor("c1", fakeCards, new Set(["c1"])), "c2");
assert.equal(chestCardFor("c1", fakeCards, new Set(["c1", "c2", "c3"])), null);
assert.equal(nextUnownedCard(fakeCards, new Set(["c1", "c2", "c3"])), null);

// 开始级别：新用户需选择，老用户（有进度）默认二年级不打扰
const freshState = { points: 0, stars: {}, cards: {}, wrong: [], sudoku: {}, poetry: { games: 0 } };
assert.equal(hasProgress(freshState), false);
assert.equal(needsLevelChoice(freshState), true);
assert.equal(resolveGradeLevel(freshState), null);
assert.equal(needsLevelChoice({ ...freshState, gradeLevel: 1 }), false);
assert.equal(resolveGradeLevel({ ...freshState, gradeLevel: 1 }), 1);
const veteran = { ...freshState, points: 320, stars: { "g2-math-1": 3 } };
assert.equal(hasProgress(veteran), true);
assert.equal(needsLevelChoice(veteran), false);
assert.equal(resolveGradeLevel(veteran), 2);
assert.equal(resolveGradeLevel({ ...freshState, cards: { c1: { lit: true } } }), 2);

// 每日推荐按所选年级取关，科目轮换，所选年级通关完回退另一年级
const mkRoute = (grade, subject, ids) => ({ grade, subject, nodes: ids.map((id) => ({ id })) });
const fakeRoutes = [
  mkRoute(1, "chinese", ["a1", "a2"]), mkRoute(1, "math", ["b1", "b2"]),
  mkRoute(2, "chinese", ["c1", "c2"]), mkRoute(2, "math", ["d1", "d2"]),
];
assert.equal(pickDailyNode(fakeRoutes, {}, 1, 0).id, "a1");
assert.equal(pickDailyNode(fakeRoutes, {}, 1, 1).id, "b1");
assert.equal(pickDailyNode(fakeRoutes, {}, 2, 0).id, "c1");
assert.equal(pickDailyNode(fakeRoutes, { a1: 3 }, 1, 0).id, "a2");
const g1Done = { a1: 3, a2: 3, b1: 3, b2: 3 };
// 一年级通关完不推荐锁定的二年级（向下兼容解锁，推荐不越级）
assert.equal(pickDailyNode(fakeRoutes, g1Done, 1, 0), null);
const allDone = { ...g1Done, c1: 3, c2: 3, d1: 3, d2: 3 };
assert.equal(pickDailyNode(fakeRoutes, allDone, 1, 0), null);
assert.equal(pickDailyNode(fakeRoutes, allDone, 2, 0), null);

// 向下兼容解锁：选 6 全解锁、选 5 解锁 1-5、选 1 只解锁 1
for (let g = 1; g <= 6; g += 1) assert.equal(isGradeUnlocked(g, 6), true);
for (let g = 1; g <= 5; g += 1) assert.equal(isGradeUnlocked(g, 5), true);
assert.equal(isGradeUnlocked(6, 5), false);
assert.equal(isGradeUnlocked(1, 1), true);
for (let g = 2; g <= 6; g += 1) assert.equal(isGradeUnlocked(g, 1), false);
assert.equal(isGradeUnlocked(3, 2), false);
assert.equal(isValidGradeLevel(6), true);
assert.equal(isValidGradeLevel(0), false);
assert.equal(isValidGradeLevel(7), false);
assert.equal(isValidGradeLevel(null), false);
assert.equal(resolveGradeLevel({ ...freshState, gradeLevel: 6 }), 6);
// 每档锁定集合：选 6 全解锁、选 5 只锁 6、选 2 锁 3-6、选 1 锁 2-6
assert.deepEqual(lockedGrades(6), []);
assert.deepEqual(lockedGrades(5), [6]);
assert.deepEqual(lockedGrades(4), [5, 6]);
assert.deepEqual(lockedGrades(3), [4, 5, 6]);
assert.deepEqual(lockedGrades(2), [3, 4, 5, 6]);
assert.deepEqual(lockedGrades(1), [2, 3, 4, 5, 6]);
// 字符串级别（存档/导入）也要认，不能误判回退二年级导致锁标残留
assert.equal(normalizeGradeLevel("6"), 6);
assert.deepEqual(lockedGrades("6"), []);
assert.equal(isGradeUnlocked(3, "6"), true);
assert.equal(isGradeUnlocked(5, "6"), true);
assert.equal(resolveGradeLevel({ ...freshState, gradeLevel: "6" }), 6);
assert.equal(normalizeGradeLevel("x"), null);
assert.equal(normalizeGradeLevel(0), null);
assert.equal(normalizeGradeLevel(7), null);
assert.equal(resolveGradeLevel({ ...freshState, gradeLevel: 5 }), 5);
assert.equal(needsLevelChoice({ ...freshState, gradeLevel: 4 }), false);

// 每日推荐按所选年级取关（3-6 年级），通关完逐级回退低年级
const fakeRoutes36 = [3, 4, 5, 6].flatMap((g) => [
  mkRoute(g, "chinese", [`g${g}a1`, `g${g}a2`]),
  mkRoute(g, "math", [`g${g}b1`, `g${g}b2`]),
]);
const allRoutes = [...fakeRoutes, ...fakeRoutes36];
assert.equal(pickDailyNode(allRoutes, {}, 6, 0).id, "g6a1");
assert.equal(pickDailyNode(allRoutes, {}, 5, 1).id, "g5b1");
assert.equal(pickDailyNode(allRoutes, {}, 3, 0).id, "g3a1");
const g6Done = { g6a1: 3, g6a2: 3, g6b1: 3, g6b2: 3 };
assert.equal(pickDailyNode(allRoutes, g6Done, 6, 0).id, "g5a1");
assert.equal(pickDailyNode(allRoutes, g6Done, 5, 0).id, "g5a1");

// 地图拖动：小位移算点击、超阈值算拖动；平移钳制在边界内
assert.equal(isDragDistance(0, 0), false);
assert.equal(isDragDistance(3, 4), false);
assert.equal(isDragDistance(8, 0), false);
assert.equal(isDragDistance(9, 0), true);
assert.equal(isDragDistance(20, 20), true);
assert.deepEqual(clampPan(10, -10, 60, 45), { x: 10, y: -10 });
assert.deepEqual(clampPan(999, -999, 60, 45), { x: 60, y: -45 });
assert.deepEqual(clampPan(-999, 999, 60, 45), { x: -60, y: 45 });

console.log("engine tests ok");
