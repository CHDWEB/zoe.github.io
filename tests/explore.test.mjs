import assert from "node:assert/strict";
import {
  fractionEqual, compareFraction, isEquivalentDifferentForm, fractionTaskDone,
  shadowForHour, shadowTaskDone,
  subsolarLatitude, northSeason, seasonInfo, seasonTaskDone,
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

console.log("explore tests ok");
