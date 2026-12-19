import assert from "node:assert/strict";
import { POEMS, FEIHUA_CHARS } from "../src/content/poetry-data.mjs";
import {
  stripPunct, dailyPoem, makeClozeQuestion, makeNextLineQuestion,
  makeFeihuaQuestion, makePoetryRound,
} from "../src/poetry.mjs";

// 种子随机，保证测试可复现
function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// 精选诗库完整性
assert.ok(POEMS.length >= 40 && POEMS.length <= 80, `精选诗 ${POEMS.length} 首`);
const titles = new Set();
for (const poem of POEMS) {
  assert.ok(poem.title && poem.author && poem.dynasty && poem.note, `字段齐全：${poem.title}`);
  assert.ok(Array.isArray(poem.lines) && poem.lines.length >= 2, `${poem.title} 至少 2 句`);
  for (const line of poem.lines) assert.ok(stripPunct(line).length >= 3, `${poem.title} 诗句非空`);
  titles.add(`${poem.title}-${poem.author}`);
}
assert.equal(titles.size, POEMS.length, "诗名+作者不重复");

// 每日轮换：同一天固定、逐日不同、周期内不重复
assert.equal(dailyPoem(POEMS, "2026-12-19"), dailyPoem(POEMS, "2026-12-19"));
assert.notEqual(dailyPoem(POEMS, "2026-12-19"), dailyPoem(POEMS, "2026-12-20"));
const cycle = new Set();
for (let i = 0; i < POEMS.length; i += 1) {
  const d = new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10);
  const p = dailyPoem(POEMS, d); cycle.add(`${p.title}-${p.author}`);
}
assert.equal(cycle.size, POEMS.length, "一个周期内每首恰好出现一次");

// 三种出题：选项含正确答案、不重复、共 4 个
for (let seed = 1; seed <= 60; seed += 1) {
  const rng = seeded(seed * 7919);
  for (const q of [
    makeClozeQuestion(POEMS, rng),
    makeNextLineQuestion(POEMS, rng),
    makeFeihuaQuestion(POEMS, rng, FEIHUA_CHARS),
  ]) {
    assert.equal(q.options.length, 4, `${q.kind} 四个选项`);
    assert.equal(new Set(q.options).size, 4, `${q.kind} 选项不重复`);
    assert.ok(q.options.includes(q.answer), `${q.kind} 选项含正确答案`);
    assert.ok(q.explain.includes(q.poem.title), `${q.kind} 讲解含诗名`);
  }
}

// 选词填空：挖空 2 字，答案能拼回原句
for (let seed = 1; seed <= 30; seed += 1) {
  const q = makeClozeQuestion(POEMS, seeded(seed * 31));
  assert.equal(q.answer.length, 2);
  assert.ok(q.prompt.includes("＿＿"));
  const restored = q.prompt.split("\n")[1].replace("＿＿", q.answer);
  assert.ok(POEMS.some((p) => p.lines.some((l) => stripPunct(l) === restored)), "填回后是原诗句");
}

// 上下句接龙：上句的下一句就是答案
for (let seed = 1; seed <= 30; seed += 1) {
  const q = makeNextLineQuestion(POEMS, seeded(seed * 17));
  const upper = q.prompt.split("\n")[0].replace("上句：", "");
  const idx = q.poem.lines.indexOf(upper);
  assert.ok(idx >= 0 && q.poem.lines[idx + 1] === q.answer);
}

// 飞花令：正确句含令字，干扰句都不含
for (let seed = 1; seed <= 60; seed += 1) {
  const q = makeFeihuaQuestion(POEMS, seeded(seed * 13), FEIHUA_CHARS);
  assert.ok(FEIHUA_CHARS.includes(q.char));
  assert.ok(stripPunct(q.answer).includes(q.char), "正确句含令字");
  for (const opt of q.options) {
    if (opt !== q.answer) assert.ok(!stripPunct(opt).includes(q.char), "干扰句不含令字");
  }
}

// 一局 5 题不重复
for (const kind of ["cloze", "next-line", "feihua"]) {
  const round = makePoetryRound(kind, POEMS, seeded(42), FEIHUA_CHARS, 5);
  assert.equal(round.length, 5, `${kind} 一局 5 题`);
  assert.equal(new Set(round.map((q) => `${q.prompt}::${q.answer}`)).size, 5);
}

console.log(`poetry ok: ${POEMS.length} 首精选诗`);
