import assert from "node:assert/strict";
import { ROUTES, NODES, CARDS, CHEST_COUNT, SEMESTER_SPLIT } from "../src/content/index.mjs";

// 种子随机，保证可复现
function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// 节点总数与各路线数量严格按设计稿
const EXPECTED = {
  "g1-chinese": 32, "g2-chinese": 36,
  "g1-math": 28, "g2-math": 32,
  "g1-english": 20, "g2-english": 24,
  "g1-bio": 12, "g2-bio": 16,
  "g1-geo": 10, "g2-geo": 14,
  "g1-logic": 14, "g2-logic": 16,
  "g1-olympiad": 12, "g2-olympiad": 16,
};
for (const g of [3, 4, 5, 6]) {
  EXPECTED[`g${g}-chinese`] = 34;
  EXPECTED[`g${g}-math`] = g === 3 ? 31 : 30; // 三年级含分数探索节点
  EXPECTED[`g${g}-english`] = 22;
  EXPECTED[`g${g}-bio`] = g === 3 ? 15 : 14; // 三年级含影子探索节点
  EXPECTED[`g${g}-geo`] = g === 6 ? 13 : 12; // 六年级含四季探索节点
  EXPECTED[`g${g}-logic`] = 14;
  EXPECTED[`g${g}-olympiad`] = g >= 4 ? 26 : 14; // 四至六年级含 12 个奥数进阶节点
}
assert.equal(ROUTES.length, 42, `路线应为 42 条，实际 ${ROUTES.length}`);
assert.equal(NODES.length, 881, `节点总数应为 881（842 答题 + 3 探索 + 36 奥数进阶），实际 ${NODES.length}`);
assert.equal(new Set(NODES.map((n) => n.id)).size, 881, "节点 id 不应重复");
for (const g of [1, 2, 3, 4, 5, 6]) {
  const count = NODES.filter((n) => n.grade === g).length;
  assert.equal(count, g <= 2 ? (g === 1 ? 128 : 154) : g === 3 ? 142 : g === 6 ? 153 : 152, `${g} 年级节点数异常：${count}`);
}
for (const route of ROUTES) {
  assert.equal(route.nodes.length, EXPECTED[route.key],
    `${route.key} 应有 ${EXPECTED[route.key]} 个节点，实际 ${route.nodes.length}`);
}

// 学期划分：每条路线上下两段都非空、上学期在前、节点带 semester
for (const route of ROUTES) {
  const split = SEMESTER_SPLIT[route.key];
  assert.ok(Number.isInteger(split) && split > 0 && split < route.nodes.length,
    `${route.key} 学期划分点异常：${split}`);
  assert.equal(route.semesterSplit, split);
  route.nodes.forEach((node, i) => {
    assert.equal(node.semester, i < split ? "up" : "down",
      `${node.id} 学期归属应为 ${i < split ? "up" : "down"}`);
  });
  assert.ok(route.nodes.some((n) => n.semester === "up"));
  assert.ok(route.nodes.some((n) => n.semester === "down"));
}

// 每节点多随机种子生成 8-10 题，答案在选项内、选项唯一、讲解非空
for (const node of NODES) {
  assert.ok(node.title, `${node.id} 缺标题`);
  assert.ok(node.section, `${node.id} 缺板块`);
  for (const seed of [1, 42, 2026]) {
    const questions = node.questions(seeded(seed));
    assert.ok(questions.length >= 8 && questions.length <= 10,
      `${node.id} seed=${seed} 题数 ${questions.length} 不在 8-10`);
    for (const q of questions) {
      assert.ok(q.prompt && String(q.prompt).trim(), `${node.id} 有空题干`);
      assert.ok(Array.isArray(q.options) && q.options.length >= 2 && q.options.length <= 4,
        `${node.id} 选项数异常：${JSON.stringify(q.options)}`);
      assert.equal(new Set(q.options.map(String)).size, q.options.length,
        `${node.id} 选项重复：${q.prompt} -> ${q.options.join("/")}`);
      assert.ok(q.options.map(String).includes(String(q.answer)),
        `${node.id} 答案不在选项内：${q.prompt} 答案=${q.answer} 选项=${q.options.join("/")}`);
      assert.ok(q.explain && String(q.explain).trim(), `${node.id} 缺讲解：${q.prompt}`);
      if (node.grade >= 3) assert.ok(q.hint && String(q.hint).trim(), `${node.id} 缺提示：${q.prompt}`);
    }
  }
}

// 动物卡 96 张（原 48 + 新增 48），稀有度 60/24/12，栖息地 12 组各 8，问题完整
assert.equal(CARDS.length, 96);
assert.equal(new Set(CARDS.map((c) => c.id)).size, 96);
assert.equal(new Set(CARDS.map((c) => c.name)).size, 96, "动物卡物种不应重复");
const rarity = { common: 0, rare: 0, shiny: 0 };
const habitats = {};
for (const card of CARDS) {
  rarity[card.rarity] += 1;
  habitats[card.habitat] = (habitats[card.habitat] || 0) + 1;
  for (const field of ["name", "english", "emoji", "habitat", "home", "food", "fact"]) {
    assert.ok(card[field], `${card.id} 缺字段 ${field}`);
  }
  const q = card.question;
  assert.equal(q.options.length, 4, `${card.id} 问题应有 4 个选项`);
  assert.equal(new Set(q.options).size, 4, `${card.id} 问题选项重复`);
  assert.ok(q.options.includes(q.answer), `${card.id} 问题答案不在选项内`);
  assert.ok(q.hint && q.explain, `${card.id} 问题缺线索或讲解`);
}
assert.deepEqual(rarity, { common: 60, rare: 24, shiny: 12 });
assert.equal(Object.keys(habitats).length, 12);
assert.ok(Object.values(habitats).every((n) => n === 8), `栖息地分组应各 8 张：${JSON.stringify(habitats)}`);

// 宝箱关恰好 96 个且各绑一张不重复的卡（一二年级 48 + 三至六年级 48）
assert.equal(CHEST_COUNT, 96);
const chestNodes = NODES.filter((n) => n.chest);
assert.equal(chestNodes.length, 96);
assert.equal(new Set(chestNodes.map((n) => n.cardId)).size, 96);
assert.equal(chestNodes.filter((n) => n.grade <= 2).length, 48);
assert.equal(chestNodes.filter((n) => n.grade >= 3).length, 48);
for (const g of [3, 4, 5, 6]) {
  assert.equal(chestNodes.filter((n) => n.grade === g).length, 12, `${g} 年级宝箱应为 12 个`);
}
assert.ok(chestNodes.every((n) => CARDS.some((c) => c.id === n.cardId)));

// 奥数进阶：四至六年级各 12 个、接在浅奥路线末尾、不带宝箱
const advanced = NODES.filter((n) => n.advanced);
assert.equal(advanced.length, 36, "奥数进阶应为 36 个节点");
for (const g of [4, 5, 6]) {
  const route = ROUTES.find((r) => r.key === `g${g}-olympiad`);
  assert.equal(route.nodes.filter((n) => n.advanced).length, 12, `${g} 年级奥数进阶应为 12 个`);
  assert.ok(route.nodes.slice(14).every((n) => n.advanced), `${g} 年级进阶节点应接在原 14 个浅奥节点之后`);
  assert.ok(route.nodes.slice(0, 14).every((n) => !n.advanced), `${g} 年级原浅奥节点不应带进阶标记`);
}
assert.ok(advanced.every((n) => !n.chest && !n.cardId), "奥数进阶节点不应带宝箱/卡");
assert.ok(advanced.every((n) => n.section === "奥数进阶"), "进阶节点板块应为奥数进阶");

console.log(`content tests ok: ${NODES.length} nodes, ${CARDS.length} cards, ${CHEST_COUNT} chests`);
