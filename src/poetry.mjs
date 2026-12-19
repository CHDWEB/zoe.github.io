// 诗词纯逻辑：每日轮换、选词填空、上下句接龙、飞花令出题。
// 不依赖 DOM，可在 node 里单测。题库以精选诗库为准，保证适龄。

import { shuffle, pick, sample } from "./content/util.mjs";

const PUNCT = /[，。？！、；：·…—「」『』《》〈〉""''（）()]/g;

// 去标点后的纯字串（飞花令/长度比较用）。
export function stripPunct(text) {
  return String(text).replace(PUNCT, "").replace(/\s+/g, "");
}

// 本地搜索：按诗名/作者/诗句模糊匹配，统一成与在线 API 相同的结果形状。
export function searchLocalPoems(poems, q) {
  const query = String(q || "").trim();
  if (!query) return [];
  return poems
    .filter((p) => p.title.includes(query) || p.author.includes(query)
      || p.lines.some((l) => l.includes(query)) || (p.note || "").includes(query))
    .map((p) => ({
      title: p.title, author: { name: p.author }, dynasty: { name: p.dynasty },
      content: p.lines, note: p.note || "",
    }));
}

// 在线搜索结果重排：API 相关度排序不可靠（《蜀道难》能排到第 4 页），
// 客户端按标题完全相同 > 标题包含 > 作者相同 > 正文包含重排；
// 同标题+同作者去重，保留内容最长的一首（同一首诗常有多个版本）。
export function rankPoetryResults(results, q) {
  const query = String(q || "").trim();
  const byKey = new Map();
  for (const r of results || []) {
    if (!r || !r.title) continue;
    const key = `${r.title}|${r.author?.name || ""}`;
    const len = (r.content || []).join("").length;
    const prev = byKey.get(key);
    if (!prev || len > prev.len) byKey.set(key, { r, len });
  }
  const score = (r) => {
    if (r.title === query) return 0;
    if (r.title.includes(query)) return 1;
    if ((r.author?.name || "") === query) return 2;
    if ((r.content || []).some((l) => l.includes(query))) return 3;
    return 4;
  };
  return dedupeSimilarPoems([...byKey.values()]
    .map(({ r }, i) => ({ r, i, s: score(r) }))
    .sort((a, b) => a.s - b.s || a.i - b.i)
    .map(({ r }) => r));
}

// 近重复去重：在线库合并了多个来源，同一首诗常以异文版本重复出现
// （如《别董大》「千里黄云」与一作「十里黄云」）。同作者且正文高度
// 重合（去标点后相同行占多数，或首行仅差 1–2 字）只保留先出现的一首，
// 调用方把本地精选/标题完全匹配排在前面，即可留下正确版本。
export function dedupeSimilarPoems(list) {
  const kept = [];
  for (const r of list || []) {
    if (!r || !r.title) continue;
    const lines = (r.content || []).map(stripPunct).filter(Boolean);
    const dup = kept.some((k) => {
      if ((k.author?.name || "") !== (r.author?.name || "")) return false;
      const kLines = (k.content || []).map(stripPunct).filter(Boolean);
      if (!lines.length || !kLines.length) return false;
      const same = lines.filter((l) => kLines.includes(l)).length;
      if (same >= Math.ceil(Math.min(lines.length, kLines.length) * 0.6)) return true;
      const a = lines[0]; const b = kLines[0];
      if (a.length === b.length) {
        let diff = 0;
        for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) diff++;
        if (diff <= 2) return true;
      }
      return false;
    });
    if (!dup) kept.push(r);
  }
  return kept;
}

// 每日一诗：按日期轮换，同一天固定一首，逐日往后走。
export function dailyPoem(poems, dateStr) {
  if (!poems.length) return null;
  const [y, m, d] = dateStr.split("-").map(Number);
  const days = Math.floor(Date.UTC(y, m - 1, d) / 86400000);
  const idx = ((days % poems.length) + poems.length) % poems.length;
  return poems[idx];
}

function allLines(poems) {
  return poems.flatMap((poem) => poem.lines.map((line, i) => ({ poem, line, index: i })));
}

// 从候选句里挑与目标长度相近、且互不相同的干扰句。
function pickDistractorLines(candidates, target, count, rng) {
  const targetLen = stripPunct(target).length;
  const seen = new Set([stripPunct(target)]);
  const pool = [];
  for (const item of candidates) {
    const key = stripPunct(item.line);
    if (seen.has(key)) continue;
    seen.add(key);
    pool.push(item);
  }
  pool.sort((a, b) =>
    Math.abs(stripPunct(a.line).length - targetLen)
    - Math.abs(stripPunct(b.line).length - targetLen));
  // 在长度最接近的一批里随机抽，避免每次都是同一组干扰项
  return sample(pool.slice(0, Math.max(count * 4, count)), count, rng);
}

function makeOptions(answer, distractors, rng) {
  return shuffle([answer, ...distractors], rng);
}

// 选词填空：抽一句挖掉一个 2 字词，四选一。
export function makeClozeQuestion(poems, rng = Math.random) {
  const candidates = allLines(poems).filter(({ line }) => stripPunct(line).length >= 5);
  const { poem, line } = pick(candidates, rng);
  const clean = stripPunct(line);
  // 挖空位置避开首字，挖中间的 2 字词
  const start = 1 + Math.floor(rng() * (clean.length - 3));
  const answer = clean.slice(start, start + 2);
  const blanked = `${clean.slice(0, start)}＿＿${clean.slice(start + 2)}`;
  // 干扰词：其他诗句里的 2 字片段
  const words = new Set();
  for (const { line: other } of shuffle(allLines(poems), rng)) {
    const c = stripPunct(other);
    if (c.length < 4) continue;
    const s = Math.floor(rng() * (c.length - 1));
    const w = c.slice(s, s + 2);
    if (w !== answer && !clean.includes(w)) words.add(w);
    if (words.size >= 12) break;
  }
  const distractors = sample([...words], 3, rng);
  return {
    kind: "cloze",
    prompt: `把诗句补完整：\n${blanked}`,
    options: makeOptions(answer, distractors, rng),
    answer,
    explain: `完整诗句是「${line}」，出自${poem.dynasty}代${poem.author}《${poem.title}》。`,
    poem,
  };
}

// 上下句接龙：给上句，四选一下句。
export function makeNextLineQuestion(poems, rng = Math.random) {
  const pairs = poems.flatMap((poem) =>
    poem.lines.slice(0, -1).map((line, i) => ({ poem, upper: line, lower: poem.lines[i + 1] })));
  const { poem, upper, lower } = pick(pairs, rng);
  const others = allLines(poems).filter(({ poem: p }) => p !== poem);
  const distractors = pickDistractorLines(others, lower, 3, rng).map(({ line }) => line);
  return {
    kind: "next-line",
    prompt: `上句：${upper}\n下句是哪一句？`,
    options: makeOptions(lower, distractors, rng),
    answer: lower,
    explain: `「${upper}${lower}」出自${poem.dynasty}代${poem.author}《${poem.title}》。`,
    poem,
  };
}

// 飞花令：四句里选出含令字的那句。令字从题库里诗句够多的字里抽。
export function makeFeihuaQuestion(poems, rng = Math.random, chars = null) {
  const lines = allLines(poems);
  const usable = (chars || []).filter(
    (ch) => lines.filter(({ line }) => stripPunct(line).includes(ch)).length >= 3,
  );
  const char = usable.length ? pick(usable, rng) : "春";
  const withChar = lines.filter(({ line }) => stripPunct(line).includes(char));
  const withoutChar = lines.filter(({ line }) => !stripPunct(line).includes(char));
  const correct = pick(withChar, rng);
  const distractors = pickDistractorLines(withoutChar, correct.line, 3, rng).map(({ line }) => line);
  return {
    kind: "feihua",
    char,
    prompt: `🌸 飞花令「${char}」：哪一句诗里有「${char}」字？`,
    options: makeOptions(correct.line, distractors, rng),
    answer: correct.line,
    explain: `「${correct.line}」里有「${char}」字，出自${correct.poem.dynasty}代${correct.poem.author}《${correct.poem.title}》。`,
    poem: correct.poem,
  };
}

// 一局 5 题（同局尽量不重复题干）。
export function makePoetryRound(kind, poems, rng = Math.random, chars = null, count = 5) {
  const maker = kind === "cloze" ? makeClozeQuestion
    : kind === "next-line" ? makeNextLineQuestion
      : (p, r) => makeFeihuaQuestion(p, r, chars);
  const out = [];
  const seen = new Set();
  for (let attempt = 0; attempt < 40 && out.length < count; attempt += 1) {
    const q = maker(poems, rng);
    const key = `${q.prompt}::${q.answer}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(q);
  }
  return out;
}
