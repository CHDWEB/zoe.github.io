// 文言文纯逻辑：每日一句轮换、断句/实词/翻译三类游戏出题。
// 不依赖 DOM，可在 node 里单测。题库见 src/content/wenyan-data.mjs。

import { shuffle, sample } from "./content/util.mjs";

// 每日一句：按日期轮换，同一天固定一句，逐日往后走（同 poetry.mjs 的 dailyPoem）。
export function dailyWenyan(sentences, dateStr) {
  if (!sentences.length) return null;
  const [y, m, d] = dateStr.split("-").map(Number);
  const days = Math.floor(Date.UTC(y, m - 1, d) / 86400000);
  const idx = ((days % sentences.length) + sentences.length) % sentences.length;
  return sentences[idx];
}

function promptOf(kind, item) {
  if (kind === "duanju") return `给这句话选正确的断句：\n${item.text}`;
  if (kind === "shici") return `「${item.sentence}」中「${item.word}」的意思是？`;
  return `这句话的白话意思是？\n${item.text}`;
}

// 一局 count 题：gradeLevel<=4 用 level 1 题，>=5 用 level 2 题，
// 本档题不够时用另一档补齐；一局内题目不重复，选项打乱。
export function makeWenyanRound(kind, pools, gradeLevel, rng = Math.random, count = 5) {
  const pool = pools[kind] || [];
  const wantLevel = gradeLevel >= 5 ? 2 : 1;
  const primary = pool.filter((item) => item.level === wantLevel);
  const fallback = pool.filter((item) => item.level !== wantLevel);
  const picked = sample(primary, Math.min(count, primary.length), rng);
  if (picked.length < count) {
    picked.push(...sample(fallback, Math.min(count - picked.length, fallback.length), rng));
  }
  return picked.map((item) => ({
    prompt: promptOf(kind, item),
    options: shuffle([item.answer, ...item.wrongs], rng),
    answer: item.answer,
    explain: item.explain,
    hint: item.hint,
  }));
}
