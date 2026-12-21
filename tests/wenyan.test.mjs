import assert from "node:assert/strict";
import { DAILY_WENYAN, DUANJU_POOL, SHICI_POOL, FANYI_POOL } from "../src/content/wenyan-data.mjs";
import { WENYAN_FAMOUS, FAMOUS_TRANSLATIONS } from "../src/content/wenyan-famous.mjs";
import { FAMOUS_POEMS } from "../src/content/poetry-data.mjs";
import { dailyWenyan, makeWenyanRound } from "../src/wenyan.mjs";

function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// 每日一句句库完整性
assert.ok(DAILY_WENYAN.length >= 60, `每日一句应至少 60 句，实际 ${DAILY_WENYAN.length}`);
for (const item of DAILY_WENYAN) {
  for (const field of ["text", "source", "meaning", "note"]) {
    assert.ok(item[field] && String(item[field]).trim(), `每日一句缺字段 ${field}：${JSON.stringify(item)}`);
  }
}
assert.equal(new Set(DAILY_WENYAN.map((i) => i.text)).size, DAILY_WENYAN.length, "每日一句不应重复");

// 每日一句轮换：同日确定、逐日推进
assert.equal(dailyWenyan(DAILY_WENYAN, "2026-12-21").text, dailyWenyan(DAILY_WENYAN, "2026-12-21").text);
assert.notEqual(dailyWenyan(DAILY_WENYAN, "2026-12-21").text, dailyWenyan(DAILY_WENYAN, "2026-12-22").text);

// 三个游戏题库完整性与分级
const pools = { duanju: DUANJU_POOL, shici: SHICI_POOL, fanyi: FANYI_POOL };
for (const [kind, pool] of Object.entries(pools)) {
  assert.ok(pool.length >= 24, `${kind} 题库应至少 24 题，实际 ${pool.length}`);
  for (const level of [1, 2]) {
    assert.ok(pool.filter((i) => i.level === level).length >= 12,
      `${kind} level${level} 应至少 12 题`);
  }
  for (const item of pool) {
    assert.ok(item.answer && item.explain && item.hint, `${kind} 题目缺答案/讲解/提示：${JSON.stringify(item)}`);
    assert.equal(item.wrongs.length, 3, `${kind} 干扰项应为 3 个`);
    assert.equal(new Set([item.answer, ...item.wrongs]).size, 4, `${kind} 选项重复：${item.answer}`);
  }
}

// 出题：三种游戏 × 低/高年级，5 题不重复、答案在选项内、选项唯一
for (const kind of ["duanju", "shici", "fanyi"]) {
  for (const gradeLevel of [1, 3, 4, 5, 6]) {
    for (const seed of [1, 42, 2026]) {
      const round = makeWenyanRound(kind, pools, gradeLevel, seeded(seed), 5);
      assert.equal(round.length, 5, `${kind} grade=${gradeLevel} 应出 5 题`);
      assert.equal(new Set(round.map((q) => q.prompt)).size, 5, `${kind} 一局题目不应重复`);
      for (const q of round) {
        assert.equal(q.options.length, 4);
        assert.equal(new Set(q.options).size, 4, `${kind} 选项重复：${q.prompt}`);
        assert.ok(q.options.includes(q.answer), `${kind} 答案不在选项内：${q.prompt}`);
        assert.ok(q.explain && q.hint, `${kind} 缺讲解/提示`);
      }
    }
  }
}

// 名篇精读：新增至少 8 篇，逐句原文+译文，实词结构合法
assert.ok(WENYAN_FAMOUS.length >= 8, `新增名篇应至少 8 篇，实际 ${WENYAN_FAMOUS.length}`);
for (const piece of WENYAN_FAMOUS) {
  for (const field of ["title", "author", "dynasty", "note"]) {
    assert.ok(piece[field], `名篇缺字段 ${field}`);
  }
  assert.ok(piece.sentences.length >= 4, `《${piece.title}》句数太少`);
  for (const s of piece.sentences) {
    assert.ok(s.text && s.translation, `《${piece.title}》有句子缺原文/译文`);
    for (const k of s.keywords || []) {
      assert.ok(k.word && k.meaning, `《${piece.title}》实词结构异常`);
    }
  }
}

// 已有 7 篇译文逐行对应
assert.equal(FAMOUS_POEMS.length, 7);
for (const poem of FAMOUS_POEMS) {
  const translations = FAMOUS_TRANSLATIONS[poem.title];
  assert.ok(Array.isArray(translations), `《${poem.title}》缺译文`);
  assert.equal(translations.length, poem.lines.length,
    `《${poem.title}》译文行数 ${translations.length} 与原文 ${poem.lines.length} 不一致`);
  assert.ok(translations.every((t) => t && String(t).trim()), `《${poem.title}》有空译文行`);
}

console.log(`wenyan tests ok: ${DAILY_WENYAN.length} daily sentences, ` +
  `${DUANJU_POOL.length + SHICI_POOL.length + FANYI_POOL.length} game questions, ` +
  `${WENYAN_FAMOUS.length + FAMOUS_POEMS.length} famous pieces`);
