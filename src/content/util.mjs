// 内容模块共用工具。所有内容模块只依赖这个文件，方便单独测试。
// 题目格式：{ prompt, options: string[2..4], answer: string（必须在 options 里且唯一）,
//            explain: string, hint?: string, speak?: string, visual?: string }
// 节点格式：{ id, grade: 1|2, subject, section, title, questions(rng) -> 题目数组(8-10题) }
// rng 是 () => [0,1) 的函数（测试会传种子随机，浏览器传 Math.random）。

export function shuffle(items, rng = Math.random) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function pick(items, rng = Math.random) {
  return items[Math.floor(rng() * items.length)];
}

export function sample(items, count, rng = Math.random) {
  return shuffle(items, rng).slice(0, count);
}

export function randInt(min, max, rng = Math.random) {
  return min + Math.floor(rng() * (max - min + 1));
}

// 构造一道选择题：answer + distractors（自动去重、去掉与答案相同者），选项打乱。
export function q(prompt, answer, distractors, explain, extra = {}) {
  const rng = extra.rng || Math.random;
  const wrong = [...new Set(distractors.map(String))].filter((d) => d !== String(answer));
  const options = shuffle([String(answer), ...wrong.slice(0, 3)], rng);
  const { rng: _ignored, ...rest } = extra;
  return { prompt, options, answer: String(answer), explain, ...rest };
}

// 从题库池抽 count 道不重复的题（池子不够时允许重复抽但尽量不重）。
export function fromPool(pool, count, rng = Math.random) {
  if (pool.length >= count) return sample(pool, count, rng);
  const out = [];
  while (out.length < count) out.push(...shuffle(pool, rng));
  return out.slice(0, count);
}

// 数字题干扰项：答案附近的几个数，保证不重复、不为负（除非允许）。
export function numDistractors(answer, rng = Math.random, { min = 0, spread = 10 } = {}) {
  const set = new Set();
  const offsets = shuffle([1, -1, 2, -2, 10, -10, 3, -3, 5, -5, 11, -11, 20, -20], rng);
  for (const off of offsets) {
    const v = answer + off;
    if (v >= min && v !== answer) set.add(v);
    if (set.size >= 3) break;
  }
  let guard = 0;
  while (set.size < 3 && guard < 50) {
    guard += 1;
    const v = answer + randInt(-spread, spread, rng);
    if (v >= min && v !== answer) set.add(v);
  }
  return [...set].map(String);
}

// 定义一个节点。make(rng) 返回题目数组。
export function node(id, grade, subject, section, title, make) {
  return {
    id, grade, subject, section, title,
    questions(rng = Math.random) {
      // 同一关内题干去重：生成器偶尔抽到相同题时重抽补齐
      const seen = new Set();
      const out = [];
      for (let attempt = 0; attempt < 8 && out.length < 10; attempt += 1) {
        for (const item of make(rng)) {
          const key = `${item.prompt}::${item.answer}::${item.speak || ""}`;
          if (seen.has(key)) continue;
          seen.add(key);
          out.push(item);
          if (out.length >= 10) break;
        }
        if (out.length >= 8 && attempt >= 1) break;
      }
      return out.slice(0, 10);
    },
  };
}
