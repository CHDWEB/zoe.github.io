import assert from "node:assert/strict";
import {
  fractionEqual, compareFraction, isEquivalentDifferentForm, fractionTaskDone,
  shadowForHour, shadowTaskDone,
  subsolarLatitude, northSeason, seasonInfo, seasonTaskDone,
  sunPositionForHour, hourFromSunX, shadowGeometry, SHADOW_SCENE,
  earthPositionForMonth, monthFromPoint, unwrapMonth, normalizeMonth, SEASON_SNAP_MONTHS,
  clampValue, lerp, rubberBand, snapTo, springStep, springSettled,
  inertiaStep, estimateVelocity, inertiaRestPosition,
} from "../src/explore.mjs";
import { NODES, NODE_BY_ID, routeOf, CHEST_COUNT } from "../src/content/index.mjs";

/* 分数条 */
assert.ok(fractionEqual({ n: 1, d: 2 }, { n: 2, d: 4 }));
assert.ok(fractionEqual({ n: 1, d: 2 }, { n: 3, d: 6 }));
assert.ok(!fractionEqual({ n: 1, d: 2 }, { n: 2, d: 3 }));
assert.equal(compareFraction({ n: 3, d: 4 }, { n: 1, d: 2 }), 1);
assert.equal(compareFraction({ n: 1, d: 3 }, { n: 1, d: 5 }), 1);
assert.equal(compareFraction({ n: 2, d: 6 }, { n: 1, d: 3 }), 0);
assert.ok(isEquivalentDifferentForm({ n: 1, d: 2 }, { n: 3, d: 6 }));
assert.ok(!isEquivalentDifferentForm({ n: 1, d: 2 }, { n: 1, d: 2 }));
// 任务判定
assert.ok(fractionTaskDone(0, { n: 1, d: 2 }, { n: 2, d: 4 }));
assert.ok(!fractionTaskDone(0, { n: 1, d: 2 }, { n: 1, d: 2 })); // 写法相同不算
assert.ok(!fractionTaskDone(0, { n: 1, d: 2 }, { n: 1, d: 4 }));
assert.ok(fractionTaskDone(1, { n: 3, d: 4 }, { n: 4, d: 4 }));
assert.ok(!fractionTaskDone(1, { n: 3, d: 4 }, { n: 1, d: 2 }));
assert.ok(fractionTaskDone(2, { n: 2, d: 2 }, { n: 5, d: 5 }));
assert.ok(!fractionTaskDone(2, { n: 2, d: 2 }, { n: 2, d: 4 }));

/* 影子与太阳 */
const morning = shadowForHour(8);
const noon = shadowForHour(12);
const evening = shadowForHour(17);
assert.equal(morning.direction, "西");
assert.equal(evening.direction, "东");
assert.ok(noon.lengthRatio < morning.lengthRatio, "正午影子应最短");
assert.ok(noon.lengthRatio < evening.lengthRatio);
assert.ok(noon.altitudeDeg > morning.altitudeDeg);
assert.equal(noon.period, "正午");
assert.equal(shadowForHour(6).timeLabel, "6:00");
assert.ok(shadowForHour(18).lengthRatio >= 2.5, "傍晚影子应很长");
assert.ok(shadowTaskDone(0, 12) && !shadowTaskDone(0, 8));
assert.ok(shadowTaskDone(1, 15) && !shadowTaskDone(1, 9));
assert.ok(shadowTaskDone(2, 7) && !shadowTaskDone(2, 12));

/* 地球四季 */
assert.ok(Math.abs(subsolarLatitude(6.2) - 23.5) < 1.5, "6 月直射北回归线附近");
assert.ok(Math.abs(subsolarLatitude(12.2) + 23.5) < 1.5, "12 月直射南回归线附近");
assert.ok(Math.abs(subsolarLatitude(3.2)) < 2, "3 月直射赤道附近");
assert.equal(northSeason(7), "夏");
assert.equal(northSeason(1), "冬");
assert.equal(northSeason(4), "春");
assert.equal(northSeason(10), "秋");
assert.equal(seasonInfo(7).point, "北回归线附近");
assert.ok(seasonTaskDone(0, 7) && !seasonTaskDone(0, 1));
assert.ok(seasonTaskDone(1, 12) && !seasonTaskDone(1, 7));
assert.ok(seasonTaskDone(2, 3.2) && !seasonTaskDone(2, 7));

/* 探索节点接入路线 */
const exploreNodes = NODES.filter((n) => n.explore);
assert.equal(exploreNodes.length, 3, "应有 3 个探索节点");
assert.deepEqual(exploreNodes.map((n) => n.explore).sort(), ["fraction", "seasons", "shadow"]);
const frac = NODE_BY_ID.get("g3-math-explore-fraction");
assert.equal(frac.grade, 3); assert.equal(frac.subject, "math");
assert.equal(frac.semester, "up", "分数探索应在三年级上学期段");
const g3math = routeOf(3, "math");
assert.equal(g3math.nodes[frac.indexInRoute - 1].id, "g3-math-15", "分数探索紧跟分数加减之后");
const shadow = NODE_BY_ID.get("g3-bio-explore-shadow");
assert.equal(routeOf(3, "bio").nodes.at(-1).id, shadow.id, "影子探索在三年级生物路线末尾");
const seasons = NODE_BY_ID.get("g6-geo-explore-seasons");
assert.equal(seasons.semester, "up");
assert.equal(routeOf(6, "geo").nodes[seasons.indexInRoute - 1].id, "g6-geo-06", "四季探索紧跟公转与四季之后");
// 探索节点不占宝箱，宝箱总数与原绑定不变
assert.equal(CHEST_COUNT, 96);
assert.ok(exploreNodes.every((n) => !n.chest && !n.cardId), "探索节点不应是宝箱关");
assert.equal(NODE_BY_ID.get("g3-math-30").cardId, "card-60", "原宝箱卡绑定不应被探索节点挤动");
assert.equal(NODE_BY_ID.get("g6-geo-12").cardId, "card-73", "原宝箱卡绑定不应被探索节点挤动");
// 探索节点题目仍满足答题体系（定级挑战复用）
for (const n of exploreNodes) {
  const qs = n.questions(() => 0.42);
  assert.ok(qs.length >= 8 && qs.length <= 10, `${n.id} 题数异常`);
  for (const q of qs) assert.ok(q.options.includes(q.answer), `${n.id} 答案不在选项内`);
}

/* 太阳东升西落：太阳与影子永远在树两侧 */
const dawn = shadowGeometry(7);   // 清晨：太阳在东（右），影子朝西（左）
const dusk = shadowGeometry(17);  // 傍晚：太阳在西（左），影子朝东（右）
const midday = shadowGeometry(12);
assert.ok(dawn.sunX > SHADOW_SCENE.treeX, "清晨太阳应在东边（画面右侧）");
assert.ok(dawn.shadowEndX < SHADOW_SCENE.treeX, "清晨影子应指向西边（画面左侧）");
assert.equal(dawn.direction, "西");
assert.ok(dusk.sunX < SHADOW_SCENE.treeX, "傍晚太阳应在西边（画面左侧）");
assert.ok(dusk.shadowEndX > SHADOW_SCENE.treeX, "傍晚影子应指向东边（画面右侧）");
assert.equal(dusk.direction, "东");
for (const h of [6.5, 8, 10, 14, 16, 17.5]) {
  const g = shadowGeometry(h);
  assert.equal(g.sunSide, -g.shadowSide, `${h} 点太阳与影子应在树两侧`);
}
assert.ok(midday.lengthPx < dawn.lengthPx && midday.lengthPx < dusk.lengthPx, "正午影子最短");
assert.ok(Math.abs(midday.shadowEndX - SHADOW_SCENE.treeX) < 1, "正午影子缩在树脚边");
assert.ok(sunPositionForHour(12).y < sunPositionForHour(8).y, "正午太阳最高");
// 拖动映射：太阳越往西时间越晚，且与位置函数互逆
assert.ok(hourFromSunX(200) > hourFromSunX(600), "太阳拖向西边 = 时间变晚");
for (const h of [6, 9, 12, 15, 18]) {
  assert.ok(Math.abs(hourFromSunX(sunPositionForHour(h).x) - h) < 1e-9, `${h} 点位置/时刻互逆`);
}
// 影子方向连续过渡，正午附近不跳变
let prevEnd = shadowGeometry(6).shadowEndX;
for (let h = 6.25; h <= 18; h += 0.25) {
  const end = shadowGeometry(h).shadowEndX;
  assert.ok(Math.abs(end - prevEnd) < 90, `${h} 点影子端点不应跳变`);
  prevEnd = end;
}

/* 地球轨道几何 */
for (const m of [1, 3.2, 6.2, 9.2, 12.2]) {
  const p = earthPositionForMonth(m);
  assert.ok(Math.abs(monthFromPoint(p.x, p.y) - m) < 0.01, `${m} 月位置/月份互逆`);
}
assert.ok(earthPositionForMonth(6.2).x < 400, "夏至地球应在太阳左侧，北极朝向太阳");
assert.ok(earthPositionForMonth(12.2).x > 400, "冬至地球应在太阳右侧，北极背向太阳");
assert.ok(Math.abs(unwrapMonth(1.2, 12.6) - 13.2) < 1e-9, "跨年拖动应展开避免跳变");
assert.ok(Math.abs(unwrapMonth(12.6, 1.2) - 0.6) < 1e-9);
assert.ok(Math.abs(normalizeMonth(13.2) - 1.2) < 1e-9);
assert.deepEqual(SEASON_SNAP_MONTHS, [3.2, 6.2, 9.2, 12.2]);

/* 拖动手感纯逻辑 */
assert.equal(clampValue(5, 0, 3), 3);
assert.equal(lerp(0, 10, 0.25), 2.5);
// 橡皮筋：界内原样、过界打折
assert.equal(rubberBand(5, 0, 10), 5);
assert.ok(Math.abs(rubberBand(14, 0, 10, 0.35) - 11.4) < 1e-9);
assert.ok(Math.abs(rubberBand(-4, 0, 10, 0.35) + 1.4) < 1e-9);
// 吸附：阈值内吸到最近点，阈值外不动
assert.deepEqual(snapTo(11.8, [11, 12, 13], 0.35), { value: 12, snapped: true, target: 12 });
assert.equal(snapTo(11.5, [11, 12], 0.35).snapped, false);
assert.equal(snapTo(6.05, SEASON_SNAP_MONTHS, 0.35).target, 6.2);
// 弹簧：从静止朝目标收敛并最终停稳，不过冲太多
{
  let s = { x: 0, v: 0 };
  let maxX = 0;
  for (let i = 0; i < 240; i++) { s = springStep(s, 10, 1 / 60); maxX = Math.max(maxX, s.x); }
  assert.ok(springSettled(s, 10, 0.01, 0.05), "弹簧应收敛到目标");
  assert.ok(maxX < 11, "临界阻尼附近不应大幅过冲");
}
// 弹簧跟随移动目标时带轻微滞后但能追上
{
  let s = { x: 0, v: 0 };
  for (let i = 0; i < 60; i++) s = springStep(s, i * 0.1, 1 / 60);
  assert.ok(s.x > 4 && s.x < 6.5, "跟随中应接近目标");
}
// 惯性：速度衰减、总位移约 v/friction
{
  let s = { x: 0, v: 12 };
  for (let i = 0; i < 600; i++) s = inertiaStep(s, 1 / 60, 2.4);
  assert.ok(Math.abs(s.v) < 0.01, "惯性速度应衰减到近零");
  assert.ok(Math.abs(s.x - inertiaRestPosition(0, 12, 2.4)) < 0.15, "滑行距离应约 v/friction");
}
// 松手速度估计：只看最近窗口，停住松手为零
assert.ok(Math.abs(estimateVelocity(
  [{ t: 0, value: 0 }, { t: 50, value: 1 }, { t: 100, value: 2 }], 100) - 20) < 1e-9);
assert.equal(estimateVelocity([{ t: 0, value: 0 }, { t: 50, value: 5 }], 1000), 0);
assert.equal(estimateVelocity([{ t: 100, value: 3 }], 100), 0);

console.log("explore tests ok");
