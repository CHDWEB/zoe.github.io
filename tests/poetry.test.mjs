import assert from "node:assert/strict";
import { POEMS, FAMOUS_POEMS, FEIHUA_CHARS } from "../src/content/poetry-data.mjs";
import {
  stripPunct, dailyPoem, makeClozeQuestion, makeNextLineQuestion,
  makeFeihuaQuestion, makePoetryRound, searchLocalPoems, rankPoetryResults,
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

// 名篇全文：七篇齐全、字段完整、长篇不进精选题库
assert.deepEqual(FAMOUS_POEMS.map((p) => p.title), ["木兰诗", "蜀道难", "岳阳楼记", "将进酒", "桃花源记", "出师表", "滕王阁序"]);
for (const poem of FAMOUS_POEMS) {
  assert.ok(poem.author && poem.dynasty && poem.note, `名篇字段齐全：${poem.title}`);
  assert.ok(poem.lines.length >= 12, `${poem.title} 是长篇全文（${poem.lines.length} 行）`);
  for (const line of poem.lines) assert.ok(stripPunct(line).length >= 3, `${poem.title} 每行非空`);
  assert.ok(!POEMS.some((p) => p.title === poem.title), `${poem.title} 不进游戏/每日题库`);
}
const mulan = FAMOUS_POEMS[0].lines.join("");
assert.ok(mulan.includes("唧唧复唧唧") && mulan.includes("安能辨我是雄雌"), "木兰诗首尾齐全");
assert.ok(FAMOUS_POEMS[1].lines.join("").includes("难于上青天"), "蜀道难名句在");
assert.ok(FAMOUS_POEMS[2].lines.join("").includes("先天下之忧而忧，后天下之乐而乐"), "岳阳楼记名句在");
assert.ok(FAMOUS_POEMS[3].lines.join("").includes("天生我材必有用") && FAMOUS_POEMS[3].lines.join("").includes("与尔同销万古愁"), "将进酒首尾名句在");
assert.ok(FAMOUS_POEMS[4].lines.join("").includes("落英缤纷") && FAMOUS_POEMS[4].lines.join("").includes("后遂无问津者"), "桃花源记首尾齐全");
assert.ok(FAMOUS_POEMS[5].lines.join("").includes("临表涕零，不知所言"), "出师表结尾在");
assert.ok(FAMOUS_POEMS[6].lines.join("").includes("落霞与孤鹜齐飞，秋水共长天一色") && FAMOUS_POEMS[6].lines.join("").includes("槛外长江空自流"), "滕王阁序名句与结尾在");

// 本地搜索：名篇按诗名/作者/诗句都能命中
const allLocal = [...POEMS, ...FAMOUS_POEMS];
assert.equal(searchLocalPoems(allLocal, "木兰诗")[0].title, "木兰诗");
assert.equal(searchLocalPoems(allLocal, "蜀道难")[0].author.name, "李白");
assert.equal(searchLocalPoems(allLocal, "范仲淹")[0].title, "岳阳楼记");
assert.equal(searchLocalPoems(allLocal, "唧唧复唧唧")[0].title, "木兰诗");
assert.equal(searchLocalPoems(allLocal, "将进酒")[0].author.name, "李白");
assert.equal(searchLocalPoems(allLocal, "陶渊明")[0].title, "桃花源记");
assert.equal(searchLocalPoems(allLocal, "诸葛亮")[0].title, "出师表");
assert.equal(searchLocalPoems(allLocal, "王勃")[0].title, "滕王阁序");
assert.equal(searchLocalPoems(allLocal, "天生我材必有用")[0].title, "将进酒");
assert.equal(searchLocalPoems(allLocal, "落霞与孤鹜齐飞")[0].title, "滕王阁序");
assert.equal(searchLocalPoems(allLocal, "鞠躬尽瘁")[0].title, "出师表");
assert.ok(searchLocalPoems(allLocal, "李白").length >= 3, "短词本地搜诗人");
assert.deepEqual(searchLocalPoems(allLocal, "不存在的词xyz"), []);

// 在线结果重排：标题完全相同最前，其次标题包含、作者相同、正文包含；
// 同标题+同作者去重保留内容最长的一首
const remoteFixture = [
  { title: "送友人入蜀", author: { name: "李白" }, content: ["蜀道难行，君且慢行。"] },
  { title: "蜀道难", author: { name: "李白" }, content: ["噫吁嚱，危乎高哉！"] },
  { title: "蜀道难", author: { name: "李白" }, content: ["噫吁嚱，危乎高哉！", "蜀道之难，难于上青天！", "蚕丛及鱼凫，开国何茫然！"] },
  { title: "蜀道难行", author: { name: "某诗人" }, content: ["行路难。"] },
  { title: "将进酒", author: { name: "蜀道难" }, content: ["君不见黄河之水天上来。"] },
];
const ranked = rankPoetryResults(remoteFixture, "蜀道难");
assert.equal(ranked.length, 4, "同标题同作者去重");
assert.equal(ranked[0].title, "蜀道难", "标题完全相同排最前");
assert.equal(ranked[0].content.length, 3, "去重保留内容最长的一首");
assert.equal(ranked[1].title, "蜀道难行", "其次标题包含");
assert.equal(ranked[2].title, "将进酒", "再其次作者相同");
assert.equal(ranked[3].title, "送友人入蜀", "最后正文包含");
assert.deepEqual(rankPoetryResults([], "蜀道难"), []);
assert.deepEqual(rankPoetryResults(null, "蜀道难"), []);

console.log(`poetry ok: ${POEMS.length} 首精选诗 + ${FAMOUS_POEMS.length} 篇名篇`);
