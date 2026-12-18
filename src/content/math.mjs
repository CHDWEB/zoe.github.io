// 数学题库：一年级 28 节点 + 二年级 32 节点。以随机生成器为主，
// 每关 10 题（node() 会截到 10 题以内），答案与干扰项均由生成器算出。
import { node, q, pick, randInt, shuffle, numDistractors } from './util.mjs';

// ---- 通用小工具 -----------------------------------------------------------

// 反复调用 make(i) 收集 count 道 prompt 不重复的题（尝试次数有上限）。
function gen(rng, count, make) {
  const out = [];
  const seen = new Set();
  for (let t = 0; out.length < count && t < count * 60; t += 1) {
    const item = make(out.length);
    if (!item || seen.has(item.prompt)) continue;
    seen.add(item.prompt);
    out.push(item);
  }
  return out;
}

// 数字答案题：extraWrong 放常见错误（如忘进位），其余用 numDistractors 补齐。
function nq(rng, prompt, answer, explain, hint, extraWrong = []) {
  return q(prompt, answer, [...extraWrong, ...numDistractors(answer, rng)], explain, { rng, hint });
}

// 文字/符号答案题。
function tq(rng, prompt, answer, wrongs, explain, hint) {
  return q(prompt, answer, wrongs, explain, { rng, hint });
}

const rep = (s, n) => Array.from({ length: n }, () => s).join(' ');
const NAMES = ['小明', '小红', '小华', '小丽', '小刚', '小美', '乐乐', '朵朵'];
const FOODS = [['🍎', '苹果'], ['🍐', '梨'], ['🍊', '橘子'], ['🍓', '草莓'], ['🍬', '糖果'], ['⭐', '星星'], ['🎈', '气球'], ['✏️', '铅笔'], ['📚', '书'], ['🧸', '玩具熊']];
const name = (rng) => pick(NAMES, rng);
const food = (rng) => pick(FOODS, rng);

// 100 以内数字读法（中文）。
const DIG = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
function readNum(n) {
  if (n < 10) return DIG[n];
  const t = Math.floor(n / 10);
  const o = n % 10;
  return `${t === 1 ? '' : DIG[t]}十${o ? DIG[o] : ''}`;
}
// 万以内读法（不含中间零的复杂情况时也正确处理整百整千）。
function readBig(n) {
  const th = Math.floor(n / 1000);
  const h = Math.floor((n % 1000) / 100);
  const t = Math.floor((n % 100) / 10);
  const o = n % 10;
  let s = '';
  if (th) s += `${DIG[th]}千`;
  if (h) s += `${DIG[h]}百`;
  else if (th && (t || o)) s += '零';
  if (t) s += `${t === 1 && !th && !h ? '' : DIG[t]}十`;
  else if ((th || h) && o) s += '零';
  if (o) s += DIG[o];
  return s || '零';
}

// 竖式文本（等宽对齐，prompt 里用 \n 换行）。
function vertical(a, b, op) {
  const w = Math.max(String(a).length, String(b).length) + 1;
  const line = '─'.repeat(w);
  return `${String(a).padStart(w)}\n${op}${String(b).padStart(w - 1)}\n${line}\n  ？`;
}

// ---- 一年级生成器 ---------------------------------------------------------

// a op b，结果落在 [lo, hi]，且 a、b 各自在范围内。
function arith(rng, { aMin, aMax, bMin, bMax, op, lo = 0, hi = 999, cond = () => true }) {
  for (let t = 0; t < 200; t += 1) {
    const a = randInt(aMin, aMax, rng);
    const b = randInt(bMin, bMax, rng);
    const ans = op === '+' ? a + b : a - b;
    if (ans >= lo && ans <= hi && cond(a, b, ans)) return { a, b, ans };
  }
  return { a: aMin, b: bMin, ans: op === '+' ? aMin + bMin : aMin - bMin };
}

function addSubNode(rng, spec, makeExplain) {
  return gen(rng, 10, (i) => {
    const { a, b, ans } = arith(rng, spec);
    const op = spec.op;
    if (i % 3 === 2) { // 应用情境变式
      const [emoji, word] = food(rng);
      const who = name(rng);
      const prompt = op === '+'
        ? `${who}有 ${a} 个${word} ${rep(emoji, Math.min(a, 10))}，又买了 ${b} 个，一共有几个？`
        : `${who}有 ${a} 个${word} ${rep(emoji, Math.min(a, 10))}，送给朋友 ${b} 个，还剩几个？`;
      return nq(rng, prompt, ans, makeExplain(a, b, ans), op === '+' ? '把两部分合起来，用加法。' : '从总数里去掉一部分，用减法。');
    }
    return nq(rng, `${a} ${op} ${b} = ？`, ans, makeExplain(a, b, ans),
      op === '+' ? '可以接着数，或先凑成 10。' : '可以倒着数，或想加法算减法。');
  });
}

const g1MathMakers = [
  // 1 5 以内加法
  (rng) => addSubNode(rng, { aMin: 1, aMax: 4, bMin: 1, bMax: 4, op: '+', hi: 5 },
    (a, b, ans) => `${a} 和 ${b} 合起来是 ${ans}，所以 ${a} + ${b} = ${ans}。`),
  // 2 5 以内减法
  (rng) => addSubNode(rng, { aMin: 2, aMax: 5, bMin: 1, bMax: 4, op: '-', lo: 0 },
    (a, b, ans) => `从 ${a} 里去掉 ${b}，剩下 ${ans}，所以 ${a} − ${b} = ${ans}。`),
  // 3 10 以内加法
  (rng) => addSubNode(rng, { aMin: 2, aMax: 9, bMin: 1, bMax: 9, op: '+', hi: 10 },
    (a, b, ans) => `想 ${a} 和几凑成 10，再算：${a} + ${b} = ${ans}。`),
  // 4 10 以内减法
  (rng) => addSubNode(rng, { aMin: 3, aMax: 10, bMin: 1, bMax: 9, op: '-', lo: 0 },
    (a, b, ans) => `想加法：${b} + ${ans} = ${a}，所以 ${a} − ${b} = ${ans}。`),
  // 5 20 以内不进位加法（十几加几）
  (rng) => addSubNode(rng, { aMin: 11, aMax: 18, bMin: 1, bMax: 8, op: '+', hi: 20, cond: (a, b) => (a % 10) + b < 10 },
    (a, b, ans) => `${a} 是 1 个十和 ${a % 10} 个一，先算 ${a % 10} + ${b} = ${(a % 10) + b}，再加 10 得 ${ans}。`),
  // 6 20 以内不退位减法
  (rng) => addSubNode(rng, { aMin: 12, aMax: 19, bMin: 1, bMax: 9, op: '-', lo: 10, cond: (a, b) => (a % 10) >= b },
    (a, b, ans) => `个位够减：先算 ${a % 10} − ${b} = ${(a % 10) - b}，再加 10 得 ${ans}。`),
  // 7 20 以内进位加法（凑十法）
  (rng) => gen(rng, 10, (i) => {
    const { a, b, ans } = arith(rng, { aMin: 5, aMax: 9, bMin: 4, bMax: 9, op: '+', lo: 11, hi: 18 });
    const need = 10 - a;
    const explain = `凑十法：${a} 需要 ${need} 凑成 10，把 ${b} 分成 ${need} 和 ${b - need}，先算 ${a} + ${need} = 10，再算 10 + ${b - need} = ${ans}。`;
    if (i % 3 === 2) {
      const [emoji, word] = food(rng);
      return nq(rng, `左边有 ${a} 个${word} ${rep(emoji, a)}，右边有 ${b} 个 ${rep(emoji, b)}，一共几个？`,
        ans, explain, '先把一边的凑成 10，再加剩下的。', [ans - 10]);
    }
    return nq(rng, `${a} + ${b} = ？`, ans, explain, `想一想：${a} 和几凑成 10？`, [ans - 10, a + b - 1]);
  }),
  // 8 20 以内退位减法（破十法）
  (rng) => gen(rng, 10, (i) => {
    const { a, b, ans } = arith(rng, { aMin: 11, aMax: 18, bMin: 3, bMax: 9, op: '-', lo: 2, cond: (x, y) => (x % 10) < y });
    const explain = `破十法：个位 ${a % 10} 不够减 ${b}，先算 10 − ${b} = ${10 - b}，再算 ${10 - b} + ${a % 10} = ${ans}。`;
    if (i % 3 === 2) {
      const [emoji, word] = food(rng);
      return nq(rng, `一共有 ${a} 个${word} ${rep(emoji, Math.min(a, 12))}…，拿走 ${b} 个，还剩几个？`,
        ans, explain, '个位不够减时，先从 10 里减。', [10 - b]);
    }
    return nq(rng, `${a} − ${b} = ？`, ans, explain, `想一想：${b} 加几等于 ${a}？`, [10 - b, ans + 1]);
  }),
  // 9 100 以内数的认识
  (rng) => gen(rng, 10, (i) => {
    const n = randInt(11, 99, rng);
    const t = Math.floor(n / 10);
    const o = n % 10;
    switch (i % 4) {
      case 0:
        return tq(rng, `数字 ${n} 读作什么？`, readNum(n),
          [readNum(o * 10 + t === n ? n - 11 : o * 10 + t), readNum(n + 10 > 99 ? n - 10 : n + 10), readNum(n + 1 > 99 ? n - 1 : n + 1)],
          `${n} 里有 ${t} 个十和 ${o} 个一，读作“${readNum(n)}”。`, '先读十位，再读个位。');
      case 1:
        return nq(rng, `“${readNum(n)}”写作哪个数？`, n,
          `“${readNum(n)}”是 ${t} 个十和 ${o} 个一，写作 ${n}。`, '几十就写几在十位。',
          o !== t && o !== 0 ? [o * 10 + t] : []);
      case 2: {
        const sticks = `${rep('🟦', t)}（每捆 10 根） ${rep('🥢', o)}`;
        return nq(rng, `${sticks}\n有 ${t} 捆小棒（每捆 10 根）和 ${o} 根散的，一共几根？`, n,
          `${t} 捆是 ${t * 10} 根，再加 ${o} 根，一共 ${n} 根。`, '一捆是 10 根，先算几捆是几十。');
      }
      default: {
        const step = pick([1, 2, 5, 10], rng);
        const start = randInt(10, 90 - step * 3, rng);
        const seq = [start, start + step, start + step * 2];
        return nq(rng, `数一数：${seq.join('、')}、？ 接下来是几？`, start + step * 3,
          `每次多 ${step}，${seq[2]} + ${step} = ${start + step * 3}。`, '看看相邻两个数差几。');
      }
    }
  }),
  // 10 数位
  (rng) => gen(rng, 10, (i) => {
    const n = randInt(12, 98, rng);
    const t = Math.floor(n / 10);
    const o = n % 10;
    switch (i % 4) {
      case 0:
        return nq(rng, `${n} 的十位上是几？`, t, `${n} 中左边的 ${t} 在十位上，表示 ${t} 个十。`, '两位数左边是十位，右边是个位。', [o]);
      case 1:
        return nq(rng, `${n} 的个位上是几？`, o, `${n} 中右边的 ${o} 在个位上，表示 ${o} 个一。`, '两位数右边是个位。', [t]);
      case 2:
        return nq(rng, `${n} 是由几个十和几个一组成的？十的个数是几？`, t,
          `${n} = ${t} 个十 + ${o} 个一。`, '十位上是几，就有几个十。', [o, n]);
      default: {
        const a = randInt(2, 9, rng);
        const b = randInt(0, 9, rng);
        return nq(rng, `${a} 个十和 ${b} 个一组成的数是几？`, a * 10 + b,
          `${a} 个十是 ${a * 10}，再加 ${b} 个一，合起来是 ${a * 10 + b}。`, '几个十就写在十位，几个一写在个位。',
          b !== 0 ? [b * 10 + a] : []);
      }
    }
  }),
  // 11 100 以内大小比较
  (rng) => gen(rng, 10, (i) => {
    let a = randInt(11, 99, rng);
    let b = randInt(11, 99, rng);
    if (a === b) b = b === 99 ? 98 : b + 1;
    const big = Math.max(a, b);
    const small = Math.min(a, b);
    if (i % 3 === 0) {
      return tq(rng, `${a} ○ ${b}，○ 里填什么符号？`, a > b ? '>' : '<', [a > b ? '<' : '>', '='],
        `先比十位：${Math.floor(a / 10)} 和 ${Math.floor(b / 10)}${Math.floor(a / 10) === Math.floor(b / 10) ? ` 一样大，再比个位 ${a % 10} 和 ${b % 10}` : ''}，所以 ${a} ${a > b ? '>' : '<'} ${b}。`,
        '先比十位，十位一样再比个位。');
    }
    if (i % 3 === 1) {
      const c = randInt(11, 99, rng);
      const arr = [...new Set([a, b, c])];
      while (arr.length < 3) arr.push(randInt(11, 99, rng) + arr.length);
      const mx = Math.max(...arr);
      return nq(rng, `${arr.join('、')} 三个数中，最大的是几？`, mx,
        `先比十位，十位大的数大；十位一样比个位。最大的是 ${mx}。`, '先看十位上的数字。',
        arr.filter((x) => x !== mx));
    }
    return nq(rng, `${a} 和 ${b}，哪个数比较小？`, small,
      `${small} 比 ${big} 小，因为${Math.floor(small / 10) !== Math.floor(big / 10) ? `十位 ${Math.floor(small / 10)} < ${Math.floor(big / 10)}` : `十位相同，个位 ${small % 10} < ${big % 10}`}。`,
      '先比十位，再比个位。', [big]);
  }),
  // 12 整十数加减
  (rng) => gen(rng, 10, (i) => {
    const add = i % 2 === 0;
    const a = randInt(2, 9, rng) * 10;
    const b = randInt(1, add ? (100 - a) / 10 : a / 10 - 1, rng) * 10;
    const ans = add ? a + b : a - b;
    return nq(rng, `${a} ${add ? '+' : '−'} ${b} = ？`, ans,
      `${a} 是 ${a / 10} 个十，${b} 是 ${b / 10} 个十，${a / 10} ${add ? '+' : '−'} ${b / 10} = ${ans / 10} 个十，就是 ${ans}。`,
      '把整十数看成几个十来算。', [ans / 10]);
  }),
  // 13 两位数加一位数
  (rng) => gen(rng, 10, (i) => {
    const carry = i % 2 === 1;
    const { a, b, ans } = arith(rng, {
      aMin: 21, aMax: 89, bMin: 2, bMax: 9, op: '+', hi: 99,
      cond: (x, y) => carry ? (x % 10) + y >= 10 : (x % 10) + y < 10,
    });
    const explain = carry
      ? `个位 ${a % 10} + ${b} = ${(a % 10) + b}，满 10 向十位进 1；十位 ${Math.floor(a / 10)} + 1 = ${Math.floor(ans / 10)}，结果是 ${ans}。`
      : `先算个位 ${a % 10} + ${b} = ${(a % 10) + b}，十位不变，结果是 ${ans}。`;
    return nq(rng, `${a} + ${b} = ？`, ans, explain, '先算个位，满 10 要进位。',
      carry ? [ans - 10] : []);
  }),
  // 14 两位数减一位数
  (rng) => gen(rng, 10, (i) => {
    const borrow = i % 2 === 1;
    const { a, b, ans } = arith(rng, {
      aMin: 21, aMax: 99, bMin: 2, bMax: 9, op: '-', lo: 10,
      cond: (x, y) => borrow ? (x % 10) < y : (x % 10) >= y,
    });
    const explain = borrow
      ? `个位 ${a % 10} 不够减 ${b}，向十位借 1 当 10：${(a % 10) + 10} − ${b} = ${(a % 10) + 10 - b}；十位少 1 是 ${Math.floor(ans / 10)}，结果是 ${ans}。`
      : `先算个位 ${a % 10} − ${b} = ${(a % 10) - b}，十位不变，结果是 ${ans}。`;
    return nq(rng, `${a} − ${b} = ？`, ans, explain, '个位不够减，要向十位借 1。',
      borrow ? [ans + 10] : []);
  }),
  // 15 两位数加整十数
  (rng) => gen(rng, 10, () => {
    const a = randInt(12, 68, rng);
    const b = randInt(1, Math.floor((99 - a) / 10), rng) * 10;
    const ans = a + b;
    return nq(rng, `${a} + ${b} = ？`, ans,
      `个位不变，还是 ${a % 10}；十位 ${Math.floor(a / 10)} + ${b / 10} = ${Math.floor(ans / 10)}，结果是 ${ans}。`,
      '加整十数，只变十位。', [a + b / 10]);
  }),
  // 16 两位数减整十数
  (rng) => gen(rng, 10, () => {
    const a = randInt(32, 99, rng);
    const b = randInt(1, Math.floor(a / 10) - 1, rng) * 10;
    const ans = a - b;
    return nq(rng, `${a} − ${b} = ？`, ans,
      `个位不变，还是 ${a % 10}；十位 ${Math.floor(a / 10)} − ${b / 10} = ${Math.floor(ans / 10)}，结果是 ${ans}。`,
      '减整十数，只变十位。', [a - b / 10]);
  }),
  // 17 立体图形
  (rng) => gen(rng, 10, (i) => {
    const solids = [
      ['⚽ 足球', '球', '圆圆的，能滚动'],
      ['🎲 魔方', '正方体', '方方正正，每个面都是正方形'],
      ['📦 鞋盒', '长方体', '长长的盒子，面是长方形'],
      ['🥫 易拉罐', '圆柱', '上下一样粗，上下是圆面'],
      ['🍦 冰淇淋筒', '圆锥', '一头尖尖的，底面是圆'],
    ];
    const [thing, shape, why] = solids[i % solids.length];
    const wrongs = solids.filter((s) => s[1] !== shape).map((s) => s[1]).slice(0, 3);
    if (i < solids.length) {
      return tq(rng, `${thing} 的形状是？`, shape, wrongs,
        `${thing} ${why}，是${shape}。`, '想想它能不能滚动、面是什么样。');
    }
    const canRoll = pick([['⚽ 球', '球和圆柱都能滚动'], ['🥫 圆柱', '圆柱躺着能滚动']], rng);
    const variants = [
      () => tq(rng, '下面哪个图形能滚动？', canRoll[0], ['🎲 正方体', '📦 长方体', '🧱 砖头'],
        `${canRoll[1]}；正方体和长方体有平平的面，不能滚动。`, '圆圆的面才能滚动。'),
      () => tq(rng, '正方体有几个面？', '6 个面', ['4 个面', '5 个面', '8 个面'],
        '正方体上下、前后、左右一共 6 个面，每个面都是正方形。', '数一数上下、前后、左右。'),
      () => tq(rng, '圆柱的上下两个面是什么形状？', '圆形', ['正方形', '三角形', '长方形'],
        '圆柱上下两个面都是圆圆的圆形。', '看看易拉罐的盖子。'),
      () => tq(rng, '下面哪个是长方体？', '📦 冰箱', ['⚽ 皮球', '🥫 罐头', '🍦 甜筒'],
        '冰箱是长长的盒子形状，是长方体。', '长方体的面大多是长方形。'),
      () => tq(rng, '球和圆柱有什么相同的地方？', '都能滚动', ['都有尖尖的角', '面都是正方形', '都不能滚动'],
        '球和圆柱都有弯弯的面，都能滚动。', '想想它们放在斜坡上会怎样。'),
    ];
    return variants[i - solids.length]();
  }),
  // 18 平面图形
  (rng) => gen(rng, 10, (i) => {
    const planes = [
      ['○', '圆形', '圆圆的，没有角'],
      ['△', '三角形', '有 3 条边、3 个角'],
      ['□', '正方形', '4 条边一样长，4 个角'],
      ['▭', '长方形', '对边一样长，4 个角'],
      ['◇', '平行四边形', '斜斜的，对边一样长'],
    ];
    const [sym, shape, why] = planes[i % planes.length];
    if (i < planes.length) {
      return tq(rng, `图形 ${sym} 是什么图形？`, shape,
        planes.filter((p) => p[1] !== shape).map((p) => p[1]).slice(0, 3),
        `${sym} ${why}，是${shape}。`, '数一数边和角。');
    }
    const variants = [
      () => { const s = pick(planes.slice(1, 4), rng); const sides = { 三角形: 3, 正方形: 4, 长方形: 4 }[s[1]];
        return nq(rng, `${s[0]} ${s[1]}有几条边？`, sides, `${s[1]}有 ${sides} 条边、${sides} 个角。`, '沿着边数一圈。'); },
      () => tq(rng, '哪个图形没有角？', '○ 圆形', ['△ 三角形', '□ 正方形', '▭ 长方形'],
        '圆形是弯弯的一条线围成的，没有角。', '角是尖尖的地方。'),
      () => tq(rng, '正方形和长方形有什么相同的地方？', '都有 4 条边和 4 个角', ['4 条边都一样长', '都没有角', '都是圆圆的'],
        '正方形和长方形都有 4 条边、4 个角；正方形 4 条边一样长，长方形对边一样长。', '数一数边和角。'),
      () => { const n = randInt(2, 5, rng);
        return nq(rng, `${rep('△', n)} 一共有几个三角形？`, n, `一个一个数，一共 ${n} 个三角形。`, '指着一个一个数。'); },
      () => tq(rng, '把一张正方形纸对折，折痕两边是什么关系？', '完全一样大', ['一边大一边小', '一边是圆形', '没有关系'],
        '正方形对折后两边完全重合，一样大。', '想象把纸对折起来。'),
    ];
    return variants[i - planes.length]();
  }),
  // 19 图形拼组
  (rng) => {
    const pool = [
      ['2 个完全一样的三角形（△△）可以拼成什么图形？', '平行四边形', ['圆形', '五角星', '梯形都拼不出'], '两个一样的三角形拼在一起，边对边，可以拼成平行四边形。'],
      ['2 个半圆可以拼成什么？', '一个圆', ['一个正方形', '一个三角形', '一个长方形'], '两个半圆合起来正好是一个完整的圆。'],
      ['4 个一样大的小正方形可以拼成什么？', '一个大正方形', ['一个圆', '一个三角形', '拼不出图形'], '4 个小正方形 2 个一排、排 2 排，就拼成大正方形。'],
      ['2 个一样大的小正方形可以拼成什么？', '长方形', ['圆形', '三角形', '大正方形'], '两个小正方形并排拼，变成长长的长方形。'],
      ['七巧板里有几个三角形？', '5 个', ['2 个', '3 个', '7 个'], '七巧板有 5 个三角形、1 个正方形和 1 个平行四边形，一共 7 块。'],
      ['把一个正方形剪成大小一样的两半，每一半可以是什么形状？', '三角形或长方形', ['圆形', '五角星', '半圆'], '沿对角线剪是三角形，沿中线剪是长方形。'],
      ['用 3 根小棒可以围成什么图形？', '三角形', ['正方形', '圆形', '长方形'], '三角形有 3 条边，正好用 3 根小棒。'],
      ['用 4 根一样长的小棒可以围成什么图形？', '正方形', ['三角形', '圆形', '五边形'], '4 根一样长的小棒围成 4 条边一样长的正方形。'],
      ['一个长方形剪掉一个角，还剩几个角？（沿直线剪）', '5 个角', ['3 个角', '4 个角', '6 个角'], '剪掉一个角，会多出一条边和两个新角：4 − 1 + 2 = 5 个角。'],
      ['△△△ 三个三角形排成一排，数一数一共有几个小三角形？', '3 个', ['2 个', '4 个', '6 个'], '一个一个数，一共有 3 个小三角形。'],
    ];
    return gen(rng, 10, (i) => {
      const [p, a, w, e] = pool[i % pool.length];
      return tq(rng, p, a, w, e, '动手拼一拼、画一画想一想。');
    });
  },
  // 20 上下前后
  (rng) => gen(rng, 10, (i) => {
    const pairs = [['🐦 小鸟', '🌳 大树'], ['🐱 小猫', '🪑 椅子'], ['📚 书', '🖥️ 桌子'], ['☀️ 太阳', '☁️ 云朵'], ['🐰 小兔', '🥕 胡萝卜']];
    const [x, y] = pick(pairs, rng);
    if (i % 2 === 0) {
      const xOnTop = rng() < 0.5;
      const pic = xOnTop ? `${x}\n${y}` : `${y}\n${x}`;
      return tq(rng, `看图：\n${pic}\n${x} 在 ${y} 的哪一边？`, xOnTop ? '上面' : '下面',
        [xOnTop ? '下面' : '上面', '前面', '后面'],
        `图里 ${x} 在 ${y} 的${xOnTop ? '上面' : '下面'}。`, '先找到参照物，再看它在上还是下。');
    }
    const queue = shuffle(['🐰', '🐢', '🐶', '🐱'], rng);
    const idx = randInt(0, 3, rng);
    const askFront = idx > 0 && (idx === 3 || rng() < 0.5);
    const target = askFront ? queue[idx - 1] : queue[idx + 1];
    return tq(rng, `小动物排队向前走 👉：${queue.join(' ')}（最右边是排头）\n${queue[idx]} 的${askFront ? '前面' : '后面'}是谁？`,
      target, queue.filter((a) => a !== target),
      `队伍向右走，右边是前面。${queue[idx]} 的${askFront ? '前面' : '后面'}是 ${target}。`,
      '先想清楚队伍朝哪边走。');
  }),
  // 21 左右
  (rng) => gen(rng, 10, (i) => {
    const items = shuffle(['🍎', '🍐', '🍊', '🍓', '🍇'], rng).slice(0, 4);
    const idx = randInt(0, 3, rng);
    if (i % 3 === 2) {
      const pool = [
        ['我们写字时，一般用哪只手拿笔 ✏️？', '右手', '大多数人用右手写字，左手扶着本子。'],
        ['吃饭时，一般用哪只手拿筷子 🥢？', '右手', '大多数人用右手拿筷子，左手端碗。'],
        ['写字时，哪只手扶着本子 📓？', '左手', '右手写字，左手扶着本子不让它动。'],
        ['过马路时，要先看哪一边有没有车 🚗？', '左边', '先看左边，再看右边，确认安全再过。'],
        ['敬礼时，一般举起哪只手 🙋？', '右手', '敬礼时举起右手。'],
      ];
      const [prompt, ans, why] = pick(pool, rng);
      return tq(rng, prompt, ans, ['左手', '右手', '两只手一起'].filter((x) => x !== ans),
        why, '想想你平时是怎么做这件事的。');
    }
    const askLeft = idx > 0 && (idx === 3 || rng() < 0.5);
    const target = askLeft ? items[idx - 1] : items[idx + 1];
    return tq(rng, `看图（你面对图片）：${items.join(' ')}\n${items[idx]} 的${askLeft ? '左边' : '右边'}是什么？`,
      target, items.filter((a) => a !== target),
      `面对图片时，你的左边就是图片的左边。${items[idx]} 的${askLeft ? '左边' : '右边'}是 ${target}。`,
      '伸出左手比一比哪边是左。');
  }),
  // 22 钟表整时
  (rng) => gen(rng, 10, (i) => {
    const h = randInt(1, 12, rng);
    const clockEmoji = ['🕐', '🕑', '🕒', '🕓', '🕔', '🕕', '🕖', '🕗', '🕘', '🕙', '🕚', '🕛'][h - 1];
    if (i % 3 === 2) {
      const later = randInt(1, 3, rng);
      const ansH = ((h + later - 1) % 12) + 1;
      return tq(rng, `现在是 ${h} 时整，过 ${later} 小时是几时？`, `${ansH} 时`,
        [`${((h + later) % 12) + 1} 时`, `${h} 时`, `${((h + later + 1) % 12) + 1} 时`],
        `时针每过 1 小时走 1 大格：${h} 时过 ${later} 小时是 ${ansH} 时。`, '时针走几大格，就是几小时。');
    }
    return tq(rng, `${clockEmoji} 分针指向 12，时针指向 ${h}，现在是几时？`, `${h} 时整`,
      [`${h === 12 ? 1 : h + 1} 时整`, `${h} 时半`, `${h === 1 ? 12 : h - 1} 时整`],
      `分针指向 12 是整时，时针指向 ${h}，就是 ${h} 时整。`, '分针指 12，时针指几就是几时。');
  }),
  // 23 钟表半时
  (rng) => gen(rng, 10, (i) => {
    const h = randInt(1, 11, rng);
    if (i % 3 === 2) {
      return tq(rng, `现在是 ${h} 时半，再过半小时是几时？`, `${h + 1} 时整`,
        [`${h} 时整`, `${h + 1} 时半`, `${h + 2} 时整`],
        `${h} 时半是 ${h}:30，再过 30 分钟就到 ${h + 1} 时整。`, '半小时是 30 分钟。');
    }
    return tq(rng, `🕐 分针指向 6，时针走过 ${h}，在 ${h} 和 ${h + 1} 中间，现在是几时？`,
      `${h} 时半`, [`${h + 1} 时半`, `${h} 时整`, `${h + 1} 时整`],
      `分针指向 6 是半时，时针刚走过 ${h}，就是 ${h} 时半（${h}:30）。`, '分针指 6 是半时，看时针刚走过几。');
  }),
  // 24 人民币
  (rng) => gen(rng, 10, (i) => {
    switch (i % 4) {
      case 0: {
        const yuan = randInt(1, 9, rng);
        return nq(rng, `${yuan} 元 = 几角？`, yuan * 10,
          `1 元 = 10 角，${yuan} 元就是 ${yuan} 个 10 角，一共 ${yuan * 10} 角。`, '1 元等于 10 角。',
          [yuan, yuan * 100]);
      }
      case 1: {
        const jiao = pick([10, 20, 30, 40, 50, 60, 70, 80, 90], rng);
        return nq(rng, `${jiao} 角 = 几元？`, jiao / 10,
          `10 角 = 1 元，${jiao} 角里有 ${jiao / 10} 个 10 角，就是 ${jiao / 10} 元。`, '10 角换 1 元。');
      }
      case 2: {
        const price = randInt(3, 9, rng);
        const paid = pick([10, 20], rng);
        return nq(rng, `买一支铅笔 ✏️ 要 ${price} 元，付 ${paid} 元，应找回几元？`, paid - price,
          `找回的钱 = 付的钱 − 价格 = ${paid} − ${price} = ${paid - price} 元。`, '用付的钱减去价格。');
      }
      default: {
        const a = randInt(1, 5, rng);
        const b = randInt(1, 5, rng);
        return nq(rng, `${a} 张 1 元和 ${b} 张 5 角，一共是几角？`, a * 10 + b * 5,
          `${a} 张 1 元是 ${a * 10} 角，${b} 张 5 角是 ${b * 5} 角，合起来 ${a * 10 + b * 5} 角。`,
          '先把元换成角再相加。', [a + b * 5, a * 10 + b]);
      }
    }
  }),
  // 25 分类整理
  (rng) => gen(rng, 10, (i) => {
    const groups = shuffle([['🍎', '苹果'], ['🍐', '梨'], ['🍊', '橘子'], ['🍓', '草莓']], rng).slice(0, 3);
    const counts = shuffle([2, 4, 6, 3, 5, 7], rng).slice(0, 3);
    const pic = groups.map((g, k) => rep(g[0], counts[k])).join('  ');
    const maxK = counts.indexOf(Math.max(...counts));
    const minK = counts.indexOf(Math.min(...counts));
    switch (i % 4) {
      case 0:
        return tq(rng, `数一数：${pic}\n哪种水果最多？`, groups[maxK][1],
          groups.filter((_, k) => k !== maxK).map((g) => g[1]),
          `${groups.map((g, k) => `${g[1]} ${counts[k]} 个`).join('，')}，${groups[maxK][1]}最多。`,
          '先分类数一数每种有几个。');
      case 1:
        return tq(rng, `数一数：${pic}\n哪种水果最少？`, groups[minK][1],
          groups.filter((_, k) => k !== minK).map((g) => g[1]),
          `${groups.map((g, k) => `${g[1]} ${counts[k]} 个`).join('，')}，${groups[minK][1]}最少。`,
          '先分类数一数每种有几个。');
      case 2: {
        const k = randInt(0, 2, rng);
        return nq(rng, `数一数：${pic}\n${groups[k][1]}有几个？`, counts[k],
          `只数${groups[k][0]}，一共 ${counts[k]} 个。`, '只数要找的那一种。',
          counts.filter((c) => c !== counts[k]));
      }
      default: {
        const total = counts.reduce((s, c) => s + c, 0);
        return nq(rng, `数一数：${pic}\n一共有几个水果？`, total,
          `${counts.join(' + ')} = ${total}，一共 ${total} 个。`, '把每种的个数加起来。');
      }
    }
  }),
  // 26 数字规律
  (rng) => gen(rng, 10, (i) => {
    if (i % 3 === 2) {
      const start = randInt(18, 40, rng);
      const step = pick([2, 3, 5], rng);
      const seq = [start, start - step, start - step * 2];
      return nq(rng, `找规律填数：${seq.join('、')}、？`, start - step * 3,
        `每次少 ${step}，${seq[2]} − ${step} = ${start - step * 3}。`, '看看相邻两个数差几。');
    }
    const start = randInt(1, 30, rng);
    const step = pick([1, 2, 3, 5, 10], rng);
    const seq = [start, start + step, start + step * 2, start + step * 3];
    return nq(rng, `找规律填数：${seq.join('、')}、？`, start + step * 4,
      `每次多 ${step}，${seq[3]} + ${step} = ${start + step * 4}。`, '看看相邻两个数差几。');
  }),
  // 27 图形规律
  (rng) => gen(rng, 10, (i) => {
    const patterns = [
      ['🔴', '🔵'], ['⭐', '🌙'], ['🍎', '🍐', '🍎'], ['△', '□', '○'],
      ['🔴', '🔴', '🔵'], ['🌸', '🌼'], ['⬛', '⬜', '⬜'],
    ];
    const pat = patterns[i % patterns.length];
    const shownLen = randInt(6, 9, rng);
    const shown = Array.from({ length: shownLen }, (_, k) => pat[k % pat.length]);
    const next = pat[shownLen % pat.length];
    const others = [...new Set([...pat, '🟢', '💛'])].filter((x) => x !== next).slice(0, 3);
    return tq(rng, `找规律：${shown.join(' ')} ？\n？ 处应该是什么？`, next, others,
      `规律是 ${pat.join(' ')} 重复出现，接下来轮到 ${next}。`, '找出重复出现的那一组。');
  }),
  // 28 规律综合
  (rng) => gen(rng, 10, (i) => {
    switch (i % 4) {
      case 0: {
        const a = randInt(2, 9, rng);
        return nq(rng, `找规律：${a}、${a + 10}、${a + 20}、${a + 30}、？`, a + 40,
          `每次多 10，${a + 30} + 10 = ${a + 40}。`, '十位每次多 1。');
      }
      case 1: {
        const start = randInt(1, 5, rng) * 2;
        return nq(rng, `找规律填数：${start}、${start + 2}、${start + 4}、？、${start + 8}`, start + 6,
          `每次多 2，${start + 4} + 2 = ${start + 6}，再加 2 是 ${start + 8}，对上了。`, '看看每次多几。');
      }
      case 2: {
        const pat = pick([['🐰', '🥕'], ['🌞', '🌙', '⭐'], ['🍬', '🍬', '🍭']], rng);
        const shown = Array.from({ length: 8 }, (_, k) => pat[k % pat.length]);
        const next = pat[8 % pat.length];
        return tq(rng, `找规律：${shown.join(' ')} ？\n？ 处应该是什么？`, next,
          [...new Set([...pat, '🎈'])].filter((x) => x !== next).slice(0, 3),
          `规律是 ${pat.join(' ')} 重复，接下来是 ${next}。`, '找出重复的那一组。');
      }
      default: {
        const n = randInt(2, 6, rng);
        const pics = Array.from({ length: n }, (_, k) => rep('⭐', k + 1)).join(' | ');
        return nq(rng, `看图找规律：${pics} | ？\n？ 处应该有几颗 ⭐？`, n + 1,
          `每组比前一组多 1 颗，下一组有 ${n} + 1 = ${n + 1} 颗。`, '数一数每组有几颗。');
      }
    }
  }),
];

const G1_MATH_TITLES = [
  ['数与计算', '5 以内加法'], ['数与计算', '5 以内减法'], ['数与计算', '10 以内加法'],
  ['数与计算', '10 以内减法'], ['数与计算', '20 以内不进位加法'], ['数与计算', '20 以内不退位减法'],
  ['数与计算', '20 以内进位加法'], ['数与计算', '20 以内退位减法'], ['数与计算', '100 以内数的认识'],
  ['数与计算', '认识数位'], ['数与计算', '100 以内数的大小比较'], ['数与计算', '整十数加减'],
  ['数与计算', '两位数加一位数'], ['数与计算', '两位数减一位数'], ['数与计算', '两位数加整十数'],
  ['数与计算', '两位数减整十数'],
  ['图形与位置', '认识立体图形'], ['图形与位置', '认识平面图形'], ['图形与位置', '图形拼组'],
  ['图形与位置', '上下前后'], ['图形与位置', '左右'],
  ['生活数学', '认识钟表：整时'], ['生活数学', '认识钟表：半时'], ['生活数学', '认识人民币'],
  ['生活数学', '分类与整理'],
  ['找规律', '数字规律'], ['找规律', '图形规律'], ['找规律', '规律综合'],
];

// ---- 二年级生成器 ---------------------------------------------------------

function carryAdd(rng) {
  return arith(rng, { aMin: 26, aMax: 89, bMin: 15, bMax: 89, op: '+', hi: 99, cond: (a, b) => (a % 10) + (b % 10) >= 10 });
}
function borrowSub(rng) {
  return arith(rng, { aMin: 32, aMax: 99, bMin: 15, bMax: 89, op: '-', lo: 5, cond: (a, b) => (a % 10) < (b % 10) });
}
function explainCarry(a, b, ans) {
  return `竖式计算：个位 ${a % 10} + ${b % 10} = ${(a % 10) + (b % 10)}，满 10 向十位进 1，个位写 ${(a % 10) + (b % 10) - 10}；十位 ${Math.floor(a / 10)} + ${Math.floor(b / 10)} + 进位的 1 = ${Math.floor(ans / 10)}。结果是 ${ans}。`;
}
function explainBorrow(a, b, ans) {
  return `竖式计算：个位 ${a % 10} 不够减 ${b % 10}，向十位借 1 当 10，${(a % 10) + 10} − ${b % 10} = ${(a % 10) + 10 - (b % 10)}；十位借走 1 后是 ${Math.floor(a / 10) - 1}，再减 ${Math.floor(b / 10)} 得 ${Math.floor(ans / 10)}。结果是 ${ans}。`;
}

const g2MathMakers = [
  // 1 100 以内进位加（竖式）
  (rng) => gen(rng, 10, (i) => {
    const { a, b, ans } = carryAdd(rng);
    const prompt = i % 3 === 2 ? `${a} + ${b} = ？` : `用竖式算一算：\n${vertical(a, b, '+')}`;
    return nq(rng, prompt, ans, explainCarry(a, b, ans), '个位满 10，要向十位进 1。',
      [ans - 10]); // 忘进位
  }),
  // 2 100 以内退位减（竖式）
  (rng) => gen(rng, 10, (i) => {
    const { a, b, ans } = borrowSub(rng);
    const prompt = i % 3 === 2 ? `${a} − ${b} = ？` : `用竖式算一算：\n${vertical(a, b, '−')}`;
    return nq(rng, prompt, ans, explainBorrow(a, b, ans), '个位不够减，向十位借 1。',
      [ans + 10]); // 忘退位
  }),
  // 3 100 以内加减综合
  (rng) => gen(rng, 10, (i) => {
    if (i % 2 === 0) {
      const { a, b, ans } = carryAdd(rng);
      return nq(rng, `用竖式算一算：\n${vertical(a, b, '+')}`, ans, explainCarry(a, b, ans),
        '相同数位对齐，从个位算起。', [ans - 10]);
    }
    const { a, b, ans } = borrowSub(rng);
    return nq(rng, `用竖式算一算：\n${vertical(a, b, '−')}`, ans, explainBorrow(a, b, ans),
      '相同数位对齐，从个位算起。', [ans + 10]);
  }),
  // 4 连加
  (rng) => gen(rng, 10, (i) => {
    const a = randInt(12, 45, rng);
    const b = randInt(11, 35, rng);
    const c = randInt(5, Math.max(6, 98 - a - b), rng);
    const ans = a + b + c;
    if (i % 3 === 2) {
      return nq(rng, `${name(rng)}三天分别读了 ${a} 页、${b} 页、${c} 页书 📚，一共读了几页？`, ans,
        `从左往右算：${a} + ${b} = ${a + b}，${a + b} + ${c} = ${ans} 页。`, '连加从左往右一步步算。');
    }
    return nq(rng, `${a} + ${b} + ${c} = ？`, ans,
      `从左往右算：${a} + ${b} = ${a + b}，${a + b} + ${c} = ${ans}。`, '先算前两个数的和。');
  }),
  // 5 连减
  (rng) => gen(rng, 10, (i) => {
    const a = randInt(60, 99, rng);
    const b = randInt(11, 35, rng);
    const c = randInt(5, Math.max(6, a - b - 3), rng);
    const ans = a - b - c;
    if (i % 3 === 2) {
      return nq(rng, `一根绳子长 ${a} 米，第一次用去 ${b} 米，第二次用去 ${c} 米，还剩几米？`, ans,
        `从左往右算：${a} − ${b} = ${a - b}，${a - b} − ${c} = ${ans} 米。`, '连减从左往右一步步算。');
    }
    return nq(rng, `${a} − ${b} − ${c} = ？`, ans,
      `从左往右算：${a} − ${b} = ${a - b}，${a - b} − ${c} = ${ans}。`, '先算前两个数的差。');
  }),
  // 6 加减混合
  (rng) => gen(rng, 10, (i) => {
    if (i % 2 === 0) {
      const a = randInt(35, 80, rng);
      const b = randInt(11, 30, rng);
      const c = randInt(5, Math.max(6, 99 - (a - b)), rng);
      const ans = a - b + c;
      return nq(rng, `${a} − ${b} + ${c} = ？`, ans,
        `没有括号，从左往右算：${a} − ${b} = ${a - b}，${a - b} + ${c} = ${ans}。`, '加减混合从左往右算。');
    }
    const a = randInt(25, 60, rng);
    const b = randInt(11, 30, rng);
    const c = randInt(5, Math.max(6, a + b - 3), rng);
    const ans = a + b - c;
    return nq(rng, `${a} + ${b} − ${c} = ？`, ans,
      `没有括号，从左往右算：${a} + ${b} = ${a + b}，${a + b} − ${c} = ${ans}。`, '加减混合从左往右算。');
  }),
  // 7 表内乘法 2–5 口诀
  (rng) => gen(rng, 10, (i) => {
    const a = randInt(2, 5, rng);
    const b = randInt(2, 9, rng);
    const ans = a * b;
    if (i % 3 === 2) {
      const [emoji, word] = food(rng);
      return nq(rng, `每盘有 ${a} 个${word} ${rep(emoji, a)}，${b} 盘一共有几个？`, ans,
        `${b} 盘就是 ${b} 个 ${a} 相加，用乘法：${a} × ${b} = ${ans}（口诀：${readNum(Math.min(a, b))}${readNum(Math.max(a, b))}${ans >= 10 ? readNum(ans) : `得${readNum(ans)}`}）。`,
        '求几个相同加数的和，用乘法。');
    }
    return nq(rng, `${a} × ${b} = ？`, ans,
      `用乘法口诀：${readNum(Math.min(a, b))}${readNum(Math.max(a, b))}${ans >= 10 ? readNum(ans) : `得${readNum(ans)}`}，所以 ${a} × ${b} = ${ans}。`,
      '想一想乘法口诀表。');
  }),
  // 8 表内乘法 6–9 口诀
  (rng) => gen(rng, 10, (i) => {
    const a = randInt(6, 9, rng);
    const b = randInt(3, 9, rng);
    const ans = a * b;
    if (i % 4 === 3) {
      return nq(rng, `？ × ${b} = ${ans}，？ 是几？`, a,
        `想口诀：${readNum(Math.min(a, b))}${readNum(Math.max(a, b))}${readNum(ans)}，所以 ？ = ${a}。`,
        '想哪句口诀的得数是这个数。');
    }
    return nq(rng, `${a} × ${b} = ？`, ans,
      `用乘法口诀：${readNum(Math.min(a, b))}${readNum(Math.max(a, b))}${readNum(ans)}，所以 ${a} × ${b} = ${ans}。`,
      '想一想乘法口诀表。', [a * (b - 1), a * (b + 1) <= 99 ? a * (b + 1) : ans + a]);
  }),
  // 9 乘法意义与口诀应用
  (rng) => gen(rng, 10, (i) => {
    const a = randInt(3, 9, rng);
    const b = randInt(3, 8, rng);
    const ans = a * b;
    switch (i % 3) {
      case 0:
        return tq(rng, `${a} + ${a} + ${a}（${b} 个 ${a} 相加）写成乘法算式是？`,
          `${a} × ${b}`, [`${a} + ${b}`, `${a} × ${a}`, `${b} + ${b}`],
          `${b} 个 ${a} 相加，写成乘法是 ${a} × ${b} = ${ans}。`, '几个几相加，就是几乘几。');
      case 1: {
        const [emoji, word] = food(rng);
        return nq(rng, `每行有 ${a} 个${word} ${emoji}，摆了 ${b} 行，一共有几个？`, ans,
          `${b} 行、每行 ${a} 个，就是 ${b} 个 ${a}：${a} × ${b} = ${ans} 个。`, '行数 × 每行个数。');
      }
      default:
        return nq(rng, `${a} × ${b} 表示几个 ${a} 相加？`, b,
          `${a} × ${b} 表示 ${b} 个 ${a} 相加，得数是 ${ans}。`, '乘号后面的数是相同加数的个数。',
          [a, ans]);
    }
  }),
  // 10 表内除法：平均分
  (rng) => gen(rng, 10, (i) => {
    const b = randInt(2, 9, rng);
    const each = randInt(2, 9, rng);
    const total = b * each;
    const [emoji, word] = food(rng);
    if (i % 2 === 0) {
      return nq(rng, `把 ${total} 个${word} ${emoji} 平均分给 ${b} 个小朋友，每人分到几个？`, each,
        `平均分用除法：${total} ÷ ${b} = ${each}，想口诀 ${readNum(Math.min(b, each))}${readNum(Math.max(b, each))}${readNum(total)}。`,
        '平均分用除法，想乘法口诀。');
    }
    return nq(rng, `${total} 个${word} ${emoji}，每 ${each} 个装一袋，可以装几袋？`, b,
      `求能装几袋用除法：${total} ÷ ${each} = ${b} 袋。`, '看看总数里有几个每袋的个数。');
  }),
  // 11 表内除法求商
  (rng) => gen(rng, 10, (i) => {
    const b = randInt(2, 9, rng);
    const ans = randInt(2, 9, rng);
    const a = b * ans;
    if (i % 4 === 3) {
      return nq(rng, `${a} ÷ ？ = ${ans}，？ 是几？`, b,
        `想乘法：${ans} × ${b} = ${a}，所以 ${a} ÷ ${b} = ${ans}，？ = ${b}。`, '用乘法想除法。');
    }
    return nq(rng, `${a} ÷ ${b} = ？`, ans,
      `想口诀：${readNum(Math.min(b, ans))}${readNum(Math.max(b, ans))}${readNum(a)}，所以 ${a} ÷ ${b} = ${ans}。`,
      '想一想乘法口诀。');
  }),
  // 12 有余数除法
  (rng) => gen(rng, 10, (i) => {
    const b = randInt(3, 9, rng);
    const quot = randInt(2, 9, rng);
    const rem = randInt(1, b - 1, rng);
    const a = b * quot + rem;
    const explain = `${a} ÷ ${b}：想 ${b} × ${quot} = ${b * quot}，${a} − ${b * quot} = ${rem}，余数 ${rem} 比除数 ${b} 小，所以商是 ${quot}，余数是 ${rem}。`;
    if (i % 3 === 2) {
      const [emoji, word] = food(rng);
      return nq(rng, `${a} 个${word} ${emoji}，每 ${b} 个装一盒，可以装满几盒？`, quot,
        `${explain}装满 ${quot} 盒，还剩 ${rem} 个。`, '余数要比除数小。', [quot + 1]);
    }
    if (i % 3 === 1) {
      return nq(rng, `${a} ÷ ${b} 的余数是几？`, rem, explain, '余数一定要比除数小。', [b, quot]);
    }
    return tq(rng, `${a} ÷ ${b} = ？`, `${quot} …… ${rem}`,
      [`${quot + 1} …… ${rem}`, `${quot} …… ${rem + 1}`, `${quot - 1} …… ${rem + b}`],
      explain, '先想口诀试商，再算余数。');
  }),
  // 13 混合运算顺序：乘加乘减
  (rng) => gen(rng, 10, (i) => {
    const a = randInt(3, 9, rng);
    const b = randInt(2, 8, rng);
    const c = randInt(2, 30, rng);
    if (i % 2 === 0) {
      const ans = a * b + c;
      return nq(rng, `${a} × ${b} + ${c} = ？`, ans,
        `先算乘法：${a} × ${b} = ${a * b}，再算加法：${a * b} + ${c} = ${ans}。`,
        '有乘法和加法，先算乘法。', [(a + c) * b > 200 ? ans + 10 : (a + c) * b]);
    }
    const big = a * b + randInt(5, 40, rng);
    const ans = big - a * b;
    return nq(rng, `${big} − ${a} × ${b} = ？`, ans,
      `先算乘法：${a} × ${b} = ${a * b}，再算减法：${big} − ${a * b} = ${ans}。`,
      '有乘法和减法，先算乘法。', [(big - a) * b > 200 ? ans + 10 : (big - a) * b]);
  }),
  // 14 混合运算顺序：括号与除法
  (rng) => gen(rng, 10, (i) => {
    if (i % 2 === 0) {
      const b = randInt(2, 9, rng);
      const quot = randInt(2, 9, rng);
      const c = randInt(2, 30, rng);
      const a = b * quot;
      return nq(rng, `${a} ÷ ${b} + ${c} = ？`, quot + c,
        `先算除法：${a} ÷ ${b} = ${quot}，再算加法：${quot} + ${c} = ${quot + c}。`,
        '有除法和加法，先算除法。');
    }
    const a = randInt(15, 60, rng);
    const b = randInt(3, 12, rng);
    const c = randInt(2, 9, rng);
    // (a-b) 保证能被 c 整除：调整 a
    const diff = c * randInt(2, 8, rng);
    const aa = diff + b;
    return nq(rng, `(${aa} − ${b}) ÷ ${c} = ？`, diff / c,
      `先算括号里的：${aa} − ${b} = ${diff}，再算除法：${diff} ÷ ${c} = ${diff / c}。`,
      '有括号，先算括号里面的。');
  }),
  // 15 万以内数的认识
  (rng) => gen(rng, 10, (i) => {
    const n = randInt(1000, 9999, rng);
    switch (i % 4) {
      case 0:
        return tq(rng, `数字 ${n} 读作什么？`, readBig(n),
          [readBig(n + 100 > 9999 ? n - 100 : n + 100), readBig(n + 10 > 9999 ? n - 20 : n + 10), readBig(n - 10)],
          `${n} 是 ${Math.floor(n / 1000)} 个千、${Math.floor((n % 1000) / 100)} 个百、${Math.floor((n % 100) / 10)} 个十和 ${n % 10} 个一，读作“${readBig(n)}”。`,
          '从千位开始，一位一位读。');
      case 1:
        return nq(rng, `“${readBig(n)}”写作哪个数？`, n,
          `“${readBig(n)}”写作 ${n}。`, '几千写在千位，几百写在百位……');
      case 2: {
        const step = pick([100, 1000], rng);
        const start = randInt(1000, 9000 - step * 3, rng);
        return nq(rng, `数一数：${start}、${start + step}、${start + step * 2}、？`, start + step * 3,
          `每次多 ${step}，${start + step * 2} + ${step} = ${start + step * 3}。`, '看看相邻两个数差几。');
      }
      default: {
        const a = randInt(1000, 9999, rng);
        let b = randInt(1000, 9999, rng);
        if (a === b) b += 1;
        return tq(rng, `${a} ○ ${b}，○ 里填什么符号？`, a > b ? '>' : '<', [a > b ? '<' : '>', '='],
          `位数相同，从千位开始比：${a} ${a > b ? '>' : '<'} ${b}。`, '从最高位开始比。');
      }
    }
  }),
  // 16 数位与近似数
  (rng) => gen(rng, 10, (i) => {
    const n = randInt(1000, 9999, rng);
    const digits = [Math.floor(n / 1000), Math.floor((n % 1000) / 100), Math.floor((n % 100) / 10), n % 10];
    const places = ['千位', '百位', '十位', '个位'];
    switch (i % 4) {
      case 0: case 1: {
        const k = randInt(0, 3, rng);
        return nq(rng, `${n} 的${places[k]}上是几？`, digits[k],
          `${n} 从左到右依次是千位、百位、十位、个位，${places[k]}上是 ${digits[k]}。`,
          '从右往左：个位、十位、百位、千位。',
          digits.filter((d, j) => j !== k));
      }
      case 2: {
        const approx = Math.round(n / 1000) * 1000;
        return nq(rng, `${n} 大约是几千？（写成整千数）`, approx,
          `${n} 最接近 ${approx}，大约是 ${approx / 1000} 千。`, '看百位：5 以上进一千，不到 5 舍去。',
          [approx + 1000, approx - 1000].filter((v) => v > 0));
      }
      default: {
        const approx = Math.round(n / 100) * 100;
        return nq(rng, `一所学校有 ${n} 名学生，大约是几百名？（写成整百数）`, approx,
          `${n} 最接近 ${approx}，大约是 ${approx} 名。`, '看十位：5 以上进一百，不到 5 舍去。',
          [approx + 100, approx - 100]);
      }
    }
  }),
  // 17 厘米和米
  (rng) => gen(rng, 10, (i) => {
    switch (i % 4) {
      case 0: {
        const m = randInt(1, 9, rng);
        return nq(rng, `${m} 米 = 几厘米？`, m * 100,
          `1 米 = 100 厘米，${m} 米就是 ${m} 个 100 厘米，一共 ${m * 100} 厘米。`, '1 米等于 100 厘米。',
          [m * 10, m]);
      }
      case 1: {
        const cm = pick([100, 200, 300, 400, 500, 600, 700, 800], rng);
        return nq(rng, `${cm} 厘米 = 几米？`, cm / 100,
          `100 厘米 = 1 米，${cm} 厘米里有 ${cm / 100} 个 100 厘米，就是 ${cm / 100} 米。`, '100 厘米换 1 米。');
      }
      case 2: {
        const things = [
          ['一支铅笔 ✏️ 的长', '厘米'], ['教室的长', '米'], ['一本数学书的宽', '厘米'],
          ['一棵大树的高度', '米'], ['你的身高（用小单位说）', '厘米'], ['操场跑道一圈的长', '米'],
        ];
        const [thing, unit] = pick(things, rng);
        return tq(rng, `量${thing}，用哪个单位比较合适？`, unit,
          [unit === '厘米' ? '米' : '厘米', '千克', '分钟'],
          `${thing}比较${unit === '厘米' ? '短，用厘米作单位' : '长，用米作单位'}。`,
          '短的用厘米，长的用米。');
      }
      default: {
        const a = randInt(15, 60, rng);
        const b = randInt(10, 40, rng);
        return nq(rng, `一根绳子长 ${a} 厘米，另一根长 ${b} 厘米，接起来一共长几厘米？`, a + b,
          `把两根绳子的长加起来：${a} + ${b} = ${a + b} 厘米。`, '单位相同，直接相加。');
      }
    }
  }),
  // 18 线段
  (rng) => gen(rng, 10, (i) => {
    switch (randInt(0, 2, rng)) {
      case 0: {
        const points = randInt(3, 7, rng);
        const dots = Array.from({ length: points }, () => '●').join('━━');
        return nq(rng, `一条线段上依次有 ${points} 个点：\n${dots}\n相邻两点之间的小线段一共有几条？`, points - 1,
          `${points} 个点之间有 ${points} − 1 = ${points - 1} 个间隔，就是 ${points - 1} 条小线段。`,
          '点数减 1 就是间隔数。', [points, points + 1]);
      }
      case 1: {
        const pool = [
          ['下面哪一条是线段？', '●━━━━●（直直的，有两个端点）', ['~~~~（弯弯的线）', '●━━━━▶（只有一个端点，一直延伸）', '◯（圆圈）']],
          ['线段有几个端点？', '2 个端点', ['1 个端点', '没有端点', '3 个端点']],
          ['下面哪种线能量出长度？', '线段', ['弯弯的曲线（不能拉直量）', '一直延伸的射线', '没有端点的直线']],
          ['把一根绳子拉直，两手捏住的两头就是线段的什么？', '两个端点', ['两个角', '两条边', '两个顶点都不是']],
        ];
        const [prompt, ans, wrongs] = pick(pool, rng);
        return tq(rng, prompt, ans, wrongs,
          '线段是直直的，有两个端点，可以量出长度。', '线段有两个端点。');
      }
      default: {
        const a = randInt(6, 14, rng);
        const b = randInt(2, a - 2, rng);
        return nq(rng, `一条线段长 ${a} 厘米，另一条长 ${b} 厘米，第一条比第二条长几厘米？`, a - b,
          `${a} − ${b} = ${a - b} 厘米。`,
          '用长的减去短的。');
      }
    }
  }),
  // 19 角
  (rng) => gen(rng, 10, (i) => {
    switch (randInt(0, 4, rng)) {
      case 0: {
        const shapes = [['△ 三角形', 3], ['□ 正方形', 4], ['▭ 长方形', 4], ['⬟ 五边形', 5], ['⬡ 六边形', 6]];
        const [s, n] = pick(shapes, rng);
        return nq(rng, `${s} 有几个角？`, n, `${s} 有 ${n} 条边，就有 ${n} 个角。`, '数一数尖尖的角。');
      }
      case 1:
        return tq(rng, '三角板上最大的那个角是什么角？', '直角', ['锐角', '钝角', '平角'],
          '三角板上最大的角是直角，像书本的角一样方方正正。', '想想书本封面的角。');
      case 2: {
        const kinds = [
          ['比直角小的角', '锐角'], ['比直角大的角（比平角小）', '钝角'], ['和书本角一样大的角', '直角'],
        ];
        const [desc, ans] = pick(kinds, rng);
        return tq(rng, `${desc}叫什么角？`, ans,
          ['锐角', '直角', '钝角'].filter((k) => k !== ans),
          `比直角小的是锐角，和直角一样大的是直角，比直角大的是钝角。所以是${ans}。`,
          '拿直角来比一比。');
      }
      case 3:
        return tq(rng, '一个角有几个顶点、几条边？', '1 个顶点，2 条边',
          ['2 个顶点，1 条边', '1 个顶点，3 条边', '没有顶点'],
          '角由一个顶点和从顶点出发的两条边组成。', '角是尖尖的，尖点就是顶点。');
      default: {
        const shapes = [['□ 正方形', 4], ['▭ 长方形', 4], ['📐 三角板', 1]];
        const [shape, n] = pick(shapes, rng);
        return nq(rng, `${shape} 有几个直角？`, n,
          shape.includes('三角板') ? '三角板有 3 个角，其中最大的 1 个是直角，另外 2 个是锐角。'
            : `${shape} 的 4 个角都是直角，一共 4 个。`,
          '拿书本的角（直角）比一比。');
      }
    }
  }),
  // 20 认识时间：时分
  (rng) => gen(rng, 10, (i) => {
    switch (i % 4) {
      case 0: {
        const h = randInt(1, 3, rng);
        return nq(rng, `${h} 小时 = 几分钟？`, h * 60,
          `1 小时 = 60 分钟，${h} 小时就是 ${h} 个 60 分钟，一共 ${h * 60} 分钟。`, '1 小时等于 60 分钟。',
          [h * 10, h * 100]);
      }
      case 1: {
        const mins = pick([60, 120, 180], rng);
        return nq(rng, `${mins} 分钟 = 几小时？`, mins / 60,
          `60 分钟 = 1 小时，${mins} 分钟里有 ${mins / 60} 个 60 分钟，就是 ${mins / 60} 小时。`, '60 分钟换 1 小时。');
      }
      case 2: {
        const h = randInt(1, 11, rng);
        const m = pick([5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55], rng);
        const wrongM = m === 30 ? 6 : m / 5;
        return tq(rng, `🕐 时针走过 ${h}，分针指向 ${m / 5}，现在是几时几分？`,
          `${h} 时 ${m} 分`,
          [`${h} 时 ${wrongM} 分`, `${h + 1} 时 ${m} 分`, `${h} 时 ${m === 55 ? 50 : m + 5} 分`],
          `分针走 1 大格是 5 分钟，指向 ${m / 5} 就是 ${m} 分；时针走过 ${h}，所以是 ${h} 时 ${m} 分。`,
          '分针指几，就乘 5 分钟。');
      }
      default: {
        const start = randInt(7, 10, rng);
        const dur = pick([30, 40, 45], rng);
        return tq(rng, `一节课 ${start}:00 开始，上 ${dur} 分钟，几点下课？`,
          `${start}:${String(dur).padStart(2, '0')}`,
          [`${start + 1}:00`, `${start}:${String(dur - 10).padStart(2, '0')}`, `${start}:05`],
          `${start}:00 过 ${dur} 分钟是 ${start}:${String(dur).padStart(2, '0')}。`, '分钟数直接往后加。');
      }
    }
  }),
  // 21 克和千克
  (rng) => gen(rng, 10, (i) => {
    switch (i % 4) {
      case 0: {
        const kg = randInt(1, 9, rng);
        return nq(rng, `${kg} 千克 = 几克？`, kg * 1000,
          `1 千克 = 1000 克，${kg} 千克就是 ${kg} 个 1000 克，一共 ${kg * 1000} 克。`, '1 千克等于 1000 克。',
          [kg * 100, kg * 10]);
      }
      case 1: {
        const g = pick([1000, 2000, 3000, 4000, 5000], rng);
        return nq(rng, `${g} 克 = 几千克？`, g / 1000,
          `1000 克 = 1 千克，${g} 克里有 ${g / 1000} 个 1000 克，就是 ${g / 1000} 千克。`, '1000 克换 1 千克。');
      }
      case 2: {
        const things = [
          ['一个鸡蛋 🥚', '克'], ['一袋大米', '千克'], ['一支铅笔 ✏️', '克'],
          ['一个小朋友的体重', '千克'], ['一枚硬币', '克'], ['一头猪 🐷 的重量', '千克'],
        ];
        const [thing, unit] = pick(things, rng);
        return tq(rng, `称${thing}的重量，用哪个单位比较合适？`, unit,
          [unit === '克' ? '千克' : '克', '厘米', '分钟'],
          `${thing}比较${unit === '克' ? '轻，用克作单位' : '重，用千克作单位'}。`,
          '轻的用克，重的用千克。');
      }
      default: {
        const a = randInt(2, 8, rng);
        const b = randInt(1, 6, rng);
        return nq(rng, `一筐苹果 🍎 重 ${a} 千克，一筐梨 🍐 重 ${b} 千克，一共重几千克？`, a + b,
          `把两筐的重量加起来：${a} + ${b} = ${a + b} 千克。`, '单位相同，直接相加。');
      }
    }
  }),
  // 22 观察物体（一）
  (rng) => gen(rng, 10, (i) => {
    const pool = [
      ['从前面看一辆小汽车 🚗，能看到什么？', '车头和前面的玻璃', ['车尾', '车顶的全部', '四个轮子的侧面'], '从前面看，看到的是车头。'],
      ['从后面看一辆小汽车 🚗，能看到什么？', '车尾', ['车头', '方向盘', '前面的玻璃'], '从后面看，看到的是车尾。'],
      ['从侧面看一辆小汽车 🚗，能看到几个轮子？', '2 个轮子', ['1 个轮子', '4 个轮子', '看不到轮子'], '从侧面能看到同侧的前后 2 个轮子。'],
      ['站在大象 🐘 的前面，能看到它的什么？', '长鼻子和大耳朵', ['尾巴', '屁股', '后腿的后面'], '从前面看大象，看到长鼻子和大耳朵。'],
      ['小明站在讲台前面向同学们，同学们看到的是小明的哪一面？', '前面（脸）', ['后面', '头顶', '脚底'], '小明面对同学们，同学们看到他的脸，也就是前面。'],
      ['从上面看一个圆柱形水杯 🥛，看到的是什么形状？', '圆形', ['长方形', '三角形', '正方形'], '圆柱从上面看是圆圆的圆形。'],
      ['从前面看一个正方体魔方 🎲，看到的是什么形状？', '正方形', ['圆形', '三角形', '长方形'], '正方体的每个面都是正方形，从前面看是正方形。'],
      ['从侧面看一个圆柱形易拉罐 🥫，看到的是什么形状？', '长方形', ['圆形', '三角形', '正方形'], '圆柱从侧面看是长方形。'],
      ['茶壶 🫖 的壶嘴在左边，从右边看茶壶，壶嘴在哪里？', '看不到壶嘴（被壶身挡住）', ['还在左边', '在右边', '在上面'], '从右边看，壶嘴被壶身挡住了，看不到。'],
      ['同一个物体，从不同方向看，看到的样子一样吗？', '不一定一样', ['一定一样', '一定完全不同', '看不出来'], '从前面、侧面、上面看，看到的样子常常不一样。'],
    ];
    const [p, a, w, e] = pool[i % pool.length];
    return tq(rng, p, a, w, e, '想象自己站在那个方向看。');
  }),
  // 23 观察物体（二）：积木
  (rng) => gen(rng, 10, (i) => {
    switch (i % 3) {
      case 0: {
        const cols = randInt(2, 4, rng);
        const pic = rep('🟦', cols);
        return nq(rng, `${cols} 个小正方体排成一排：${pic}\n从上面看，能看到几个小正方形？`, cols,
          `排成一排，从上面看每个正方体都是一个小正方形，一共 ${cols} 个。`, '从上面数一数有几列。');
      }
      case 1: {
        const h = randInt(2, 5, rng);
        return nq(rng, `${h} 个小正方体叠成一摞，从前面看能看到几个小正方形？`, h,
          `叠成一摞，从前面看是竖着的 ${h} 个小正方形。`, '从前面看高度有几层。', [1]);
      }
      default: {
        const front = randInt(2, 4, rng);
        const back = randInt(1, 3, rng);
        return nq(rng, `桌上摆积木：前面一排 ${front} 个，后面一排 ${back} 个（没有叠起来）。从上面看一共能看到几个？`,
          front + back, `从上面看，前后两排都看得见：${front} + ${back} = ${front + back} 个。`,
          '没有叠起来时，从上面每个都看得见。');
      }
    }
  }),
  // 24 平移
  (rng) => gen(rng, 10, (i) => {
    const shapes = ['△', '□', '⭐', '🍎', '🚗'];
    const s = pick(shapes, rng);
    const dirs = [['向右', '右边'], ['向左', '左边'], ['向上', '上面'], ['向下', '下面']];
    const [dir, side] = pick(dirs, rng);
    const dist = randInt(2, 6, rng);
    switch (randInt(0, 2, rng)) {
      case 0:
        return tq(rng, `把 ${s} ${dir}平移 ${dist} 格，平移后 ${s} 的大小和形状会怎样？`,
          '大小和形状都不变，只是位置变了', ['变大了', '变小了', '形状变了'],
          `平移只是把图形${dir}挪动 ${dist} 格，大小和形状都不变。`, '平移像推着走，不翻转。');
      case 1:
        return tq(rng, `小船 ⛵ 在水面上直直地向前开，这是哪种运动？`, '平移',
          ['旋转', '翻转', '放大'], '小船沿直线移动，方向不变，是平移。', '沿直线走的是平移。');
      default:
        return tq(rng, `把 ${s} ${dir}平移后，它会出现在原来位置的哪一边？`, side,
          dirs.map((d) => d[1]).filter((x) => x !== side),
          `${dir}平移，就是往${side}挪，图形出现在原来的${side}。`, '平移方向就是移动的方向。');
    }
  }),
  // 25 旋转
  (rng) => gen(rng, 10, (i) => {
    const arrows = ['⬆️', '➡️', '⬇️', '⬅️'];
    const names = ['上', '右', '下', '左'];
    switch (i % 3) {
      case 0: {
        const k = randInt(0, 3, rng);
        const ans = arrows[(k + 1) % 4];
        return tq(rng, `箭头 ${arrows[k]} 顺时针旋转 90°（四分之一圈），会指向哪边？`,
          `${ans} ${names[(k + 1) % 4]}`, arrows.filter((a) => a !== ans).map((a, j) => `${a} ${names[arrows.indexOf(a)]}`),
          `顺时针是钟表指针走的方向：上→右→下→左。${arrows[k]} 转四分之一圈指向${names[(k + 1) % 4]}。`,
          '顺时针：上、右、下、左轮着转。');
      }
      case 1: {
        const k = randInt(0, 3, rng);
        const ans = arrows[(k + 2) % 4];
        return tq(rng, `箭头 ${arrows[k]} 旋转 180°（半圈），会指向哪边？`,
          `${ans} ${names[(k + 2) % 4]}`, arrows.filter((a) => a !== ans).map((a) => `${a} ${names[arrows.indexOf(a)]}`),
          `转半圈，方向正好相反：${names[k]}的对面是${names[(k + 2) % 4]}。`, '转半圈，指向相反方向。');
      }
      default: {
        const things = [
          ['钟表上指针的转动 🕐', '旋转'], ['风车叶片的转动', '旋转'],
          ['电梯上下移动', '平移'], ['推拉抽屉', '平移'],
        ];
        const [thing, ans] = pick(things, rng);
        return tq(rng, `${thing}，是哪种运动？`, ans,
          [ans === '旋转' ? '平移' : '旋转', '放大', '缩小'],
          ans === '旋转' ? `${thing}是绕着一个点转圈，是旋转。` : `${thing}是沿直线移动，是平移。`,
          '转圈的是旋转，直走的是平移。');
      }
    }
  }),
  // 26 轴对称
  (rng) => gen(rng, 10, (i) => {
    const sym = ['🦋 蝴蝶', '🍎 苹果', '⭐ 五角星', '❤️ 爱心', '○ 圆形', '□ 正方形', '△ 等腰三角形'];
    const asym = ['👟 一只鞋', '✂️ 剪刀（张开）', '🚗 侧面的汽车', '🐌 蜗牛', '🎺 小号'];
    if (i % 3 === 2) {
      const [s] = [pick(sym, rng)];
      return tq(rng, `把 ${s} 沿中间对折，两边会怎样？`, '完全重合，一模一样',
        ['一边大一边小', '合不上', '变成圆形'],
        `${s} 是轴对称图形，沿对称轴对折，两边完全重合。`, '轴对称就是对折后完全重合。');
    }
    const answerIsSym = i % 2 === 0;
    const ans = answerIsSym ? pick(sym, rng) : pick(asym, rng);
    const wrongPool = shuffle(answerIsSym ? asym : sym, rng).slice(0, 3);
    const candidates = shuffle([ans, ...wrongPool], rng).join('、');
    return tq(rng, `${answerIsSym ? '下面哪个是轴对称图形（对折后两边完全重合）？' : '下面哪个不是轴对称图形？'}\n候选：${candidates}`,
      ans, wrongPool,
      answerIsSym
        ? `${ans} 沿中间对折，两边完全重合，是轴对称图形。`
        : `${ans} 怎么对折两边都不完全重合，不是轴对称图形。`,
      '想象沿中间对折，看两边是否一模一样。');
  }),
  // 27 数据收集整理
  (rng) => gen(rng, 10, (i) => {
    const groups = shuffle([['🍎', '苹果'], ['🍐', '梨'], ['🍊', '橘子'], ['🍇', '葡萄']], rng).slice(0, 3);
    const counts = shuffle([3, 5, 7, 9, 4, 6, 8], rng).slice(0, 3);
    const pic = groups.map((g, k) => `${g[1]} ${rep(g[0], counts[k])}`).join('\n');
    const maxK = counts.indexOf(Math.max(...counts));
    switch (i % 4) {
      case 0:
        return tq(rng, `同学们最喜欢的水果统计如下：\n${pic}\n喜欢哪种水果的人最多？`, groups[maxK][1],
          groups.filter((_, k) => k !== maxK).map((g) => g[1]),
          `${groups.map((g, k) => `${g[1]} ${counts[k]} 人`).join('，')}，喜欢${groups[maxK][1]}的人最多。`,
          '数一数每种有几个。');
      case 1: {
        const k = randInt(0, 2, rng);
        return nq(rng, `统计图如下：\n${pic}\n喜欢${groups[k][1]}的有几人？`, counts[k],
          `数一数${groups[k][0]}，一共 ${counts[k]} 个，就是 ${counts[k]} 人。`, '只数要找的那一种。',
          counts.filter((c) => c !== counts[k]));
      }
      case 2: {
        const total = counts.reduce((s, c) => s + c, 0);
        return nq(rng, `统计图如下：\n${pic}\n一共调查了几名同学？`, total,
          `${counts.join(' + ')} = ${total}，一共调查了 ${total} 名同学。`, '把每种的人数加起来。');
      }
      default: {
        const zheng = randInt(2, 4, rng);
        const extra = randInt(0, 4, rng);
        return nq(rng, `用画“正”字的方法记录票数：${rep('正', zheng)}${extra ? `（还多 ${extra} 画）` : ''}，一共是几票？`,
          zheng * 5 + extra,
          `一个“正”字是 5 画，${zheng} 个“正”是 ${zheng * 5} 票${extra ? `，再加 ${extra} 画是 ${zheng * 5 + extra} 票` : ''}。`,
          '一个“正”字代表 5。', [zheng + extra, zheng * 5]);
      }
    }
  }),
  // 28 统计表读数
  (rng) => gen(rng, 10, (i) => {
    const items = shuffle(['跳绳', '踢毽子', '跑步', '打球'], rng).slice(0, 3);
    const counts = shuffle([6, 9, 12, 15, 8, 11, 14], rng).slice(0, 3);
    const table = `项目 | 人数\n${items.map((it, k) => `${it} | ${counts[k]} 人`).join('\n')}`;
    const maxK = counts.indexOf(Math.max(...counts));
    const minK = counts.indexOf(Math.min(...counts));
    switch (i % 4) {
      case 0:
        return tq(rng, `二年级同学参加活动的人数如下：\n${table}\n参加哪项活动的人最多？`, items[maxK],
          items.filter((_, k) => k !== maxK),
          `比较人数：${counts.join('、')}，${items[maxK]}的 ${counts[maxK]} 人最多。`, '比较表里的人数。');
      case 1: {
        const k = randInt(0, 2, rng);
        return nq(rng, `统计表如下：\n${table}\n参加${items[k]}的有几人？`, counts[k],
          `在表中找到“${items[k]}”这一行，人数是 ${counts[k]} 人。`, '先找项目，再看对应的人数。',
          counts.filter((c) => c !== counts[k]));
      }
      case 2: {
        const total = counts.reduce((s, c) => s + c, 0);
        return nq(rng, `统计表如下：\n${table}\n三项活动一共有几人参加？`, total,
          `${counts.join(' + ')} = ${total}，一共 ${total} 人。`, '把三项的人数加起来。');
      }
      default: {
        const diff = counts[maxK] - counts[minK];
        return nq(rng, `统计表如下：\n${table}\n参加${items[maxK]}的比参加${items[minK]}的多几人？`, diff,
          `${items[maxK]} ${counts[maxK]} 人，${items[minK]} ${counts[minK]} 人，${counts[maxK]} − ${counts[minK]} = ${diff} 人。`,
          '用多的人数减去少的人数。');
      }
    }
  }),
  // 29 一步应用题
  (rng) => gen(rng, 10, (i) => {
    const [emoji, word] = food(rng);
    const who = name(rng);
    switch (i % 4) {
      case 0: {
        const a = randInt(24, 68, rng);
        const b = randInt(12, 30, rng);
        return nq(rng, `${who}有 ${a} 个${word} ${emoji}，又买了 ${b} 个，一共有几个？`, a + b,
          `求一共用加法：${a} + ${b} = ${a + b} 个。`, '合起来用加法。');
      }
      case 1: {
        const a = randInt(45, 95, rng);
        const b = randInt(12, 38, rng);
        return nq(rng, `一盒${word} ${emoji} 有 ${a} 个，吃了 ${b} 个，还剩几个？`, a - b,
          `求还剩用减法：${a} − ${b} = ${a - b} 个。`, '去掉一部分用减法。');
      }
      case 2: {
        const a = randInt(3, 9, rng);
        const b = randInt(3, 8, rng);
        return nq(rng, `每盒装 ${a} 个${word} ${emoji}，${b} 盒一共装几个？`, a * b,
          `求 ${b} 个 ${a} 是多少用乘法：${a} × ${b} = ${a * b} 个。`, '几个几用乘法。');
      }
      default: {
        const b = randInt(2, 9, rng);
        const each = randInt(2, 9, rng);
        return nq(rng, `${b * each} 个${word} ${emoji} 平均分给 ${b} 个小朋友，每人几个？`, each,
          `平均分用除法：${b * each} ÷ ${b} = ${each} 个。`, '平均分用除法。');
      }
    }
  }),
  // 30 两步应用题
  (rng) => gen(rng, 10, (i) => {
    const [emoji, word] = food(rng);
    const who = name(rng);
    switch (i % 3) {
      case 0: {
        const a = randInt(3, 8, rng);
        const b = randInt(3, 7, rng);
        const c = randInt(2, 15, rng);
        return nq(rng, `${who}买了 ${b} 盒${word} ${emoji}，每盒 ${a} 个，吃了 ${c} 个，还剩几个？`, a * b - c,
          `先算一共有几个：${a} × ${b} = ${a * b} 个；再算还剩：${a * b} − ${c} = ${a * b - c} 个。`,
          '先求总数，再求还剩。');
      }
      case 1: {
        const a = randInt(20, 55, rng);
        const b = randInt(10, 30, rng);
        const c = randInt(5, 25, rng);
        return nq(rng, `图书角有 ${a} 本书 📚，借出 ${b} 本，又还回 ${c} 本，现在有几本？`, a - b + c,
          `先算借出后剩几本：${a} − ${b} = ${a - b} 本；再加还回的：${a - b} + ${c} = ${a - b + c} 本。`,
          '一步一步算，先借出再还回。');
      }
      default: {
        const b = randInt(2, 8, rng);
        const each = randInt(3, 9, rng);
        const c = randInt(2, 12, rng);
        return nq(rng, `${who}有 ${b * each} 个${word} ${emoji}，平均装进 ${b} 个袋子后，又买了 ${c} 个${word}。现在一共有几个${word}？`,
          b * each + c, `原来有 ${b * each} 个，又买 ${c} 个，一共 ${b * each} + ${c} = ${b * each + c} 个。（平均装只是分法，总数不变。）`, '总数和怎么分没有关系。');
      }
    }
  }),
  // 31 倍的认识
  (rng) => gen(rng, 10, (i) => {
    const a = randInt(2, 9, rng);
    const times = randInt(2, 6, rng);
    const [emoji, word] = food(rng);
    switch (i % 3) {
      case 0:
        return nq(rng, `${word} ${rep(emoji, a)} 有 ${a} 个，梨的个数是${word}的 ${times} 倍，梨有几个？`, a * times,
          `求一个数的几倍是多少用乘法：${a} × ${times} = ${a * times} 个。`, '几倍就是几个这么多。',
          [a + times]);
      case 1:
        return nq(rng, `${a * times} 是 ${a} 的几倍？`, times,
          `求 ${a * times} 是 ${a} 的几倍用除法：${a * times} ÷ ${a} = ${times} 倍。`, '求倍数用除法。',
          [a]);
      default:
        return nq(rng, `第一行摆 ${a} 个 ⭐，第二行摆的是第一行的 ${times} 倍，第二行摆几个？`, a * times,
          `第二行是 ${times} 个 ${a}：${a} × ${times} = ${a * times} 个。`, '几倍就是几个第一行。');
    }
  }),
  // 32 倍的应用与综合
  (rng) => gen(rng, 10, (i) => {
    const a = randInt(3, 9, rng);
    const times = randInt(2, 5, rng);
    const who = name(rng);
    switch (i % 3) {
      case 0:
        return nq(rng, `${who}今年 ${a} 岁，妈妈的年龄是${who}的 ${times} 倍，妈妈今年几岁？`, a * times,
          `妈妈的年龄是 ${times} 个 ${a} 岁：${a} × ${times} = ${a * times} 岁。`, '几倍用乘法。');
      case 1: {
        const c = randInt(2, 10, rng);
        return nq(rng, `红花有 ${a} 朵 🌸，黄花是红花的 ${times} 倍，红花和黄花一共有几朵？`, a + a * times,
          `先算黄花：${a} × ${times} = ${a * times} 朵；再算一共：${a} + ${a * times} = ${a + a * times} 朵。`,
          '先算黄花，再求一共。', [a * times]);
      }
      default:
        return nq(rng, `一根绳子长 ${a * times} 米，另一根长 ${a} 米，长绳子是短绳子的几倍？`, times,
          `求几倍用除法：${a * times} ÷ ${a} = ${times} 倍。`, '求倍数用除法。');
    }
  }),
];

const G2_MATH_TITLES = [
  ['数与计算', '100 以内进位加法'], ['数与计算', '100 以内退位减法'], ['数与计算', '100 以内加减综合'],
  ['数与计算', '连加'], ['数与计算', '连减'], ['数与计算', '加减混合'],
  ['数与计算', '表内乘法（一）'], ['数与计算', '表内乘法（二）'], ['数与计算', '乘法的意义'],
  ['数与计算', '平均分'], ['数与计算', '表内除法'], ['数与计算', '有余数的除法'],
  ['数与计算', '混合运算（一）'], ['数与计算', '混合运算（二）'], ['数与计算', '万以内数的认识'],
  ['数与计算', '数位与近似数'],
  ['量与测量', '厘米和米'], ['量与测量', '认识线段'], ['量与测量', '认识角'],
  ['量与测量', '认识时间'], ['量与测量', '克和千克'],
  ['图形的运动与观察', '观察物体（一）'], ['图形的运动与观察', '观察物体（二）'],
  ['图形的运动与观察', '平移'], ['图形的运动与观察', '旋转'], ['图形的运动与观察', '轴对称图形'],
  ['数据收集整理', '数据收集整理'], ['数据收集整理', '读统计表'],
  ['解决问题', '一步应用题'], ['解决问题', '两步应用题'], ['解决问题', '倍的认识'],
  ['解决问题', '倍的应用'],
];

export const MATH_NODES = [
  ...G1_MATH_TITLES.map(([section, title], i) =>
    node(`g1-math-${String(i + 1).padStart(2, '0')}`, 1, 'math', section, title, g1MathMakers[i])),
  ...G2_MATH_TITLES.map(([section, title], i) =>
    node(`g2-math-${String(i + 1).padStart(2, '0')}`, 2, 'math', section, title, g2MathMakers[i])),
];
