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
assert.equal(NODES.length, 282, `节点总数应为 282，实际 ${NODES.length}`);
assert.equal(new Set(NODES.map((n) => n.id)).size, 282, "节点 id 不应重复");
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
    }
  }
}

// 动物卡 48 张，稀有度 30/12/6，栖息地 6 组各 8，问题完整
assert.equal(CARDS.length, 48);
assert.equal(new Set(CARDS.map((c) => c.id)).size, 48);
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
assert.deepEqual(rarity, { common: 30, rare: 12, shiny: 6 });
assert.equal(Object.keys(habitats).length, 6);
assert.ok(Object.values(habitats).every((n) => n === 8), `栖息地分组应各 8 张：${JSON.stringify(habitats)}`);

// 宝箱关恰好 48 个且各绑一张不重复的卡
assert.equal(CHEST_COUNT, 48);
const chestNodes = NODES.filter((n) => n.chest);
assert.equal(chestNodes.length, 48);
assert.equal(new Set(chestNodes.map((n) => n.cardId)).size, 48);
assert.ok(chestNodes.every((n) => CARDS.some((c) => c.id === n.cardId)));

console.log(`content tests ok: ${NODES.length} nodes, ${CARDS.length} cards, ${CHEST_COUNT} chests`);
