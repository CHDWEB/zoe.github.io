// 逻辑思维（一年级 14 + 二年级 16）与浅奥（一年级 12 + 二年级 16，每关 8 题）。
// 浅奥每题 explain 都带思路讲解和 emoji 图示。
import { node, q, pick, randInt, shuffle, numDistractors } from './util.mjs';

function gen(rng, count, make) {
  const out = [];
  const seen = new Set();
  for (let t = 0; out.length < count && t < count * 80; t += 1) {
    const item = make(out.length);
    if (!item || seen.has(item.prompt)) continue;
    seen.add(item.prompt);
    out.push(item);
  }
  return out;
}
function nq(rng, prompt, answer, explain, hint, extraWrong = []) {
  return q(prompt, answer, [...extraWrong, ...numDistractors(answer, rng)], explain, { rng, hint });
}
function tq(rng, prompt, answer, wrongs, explain, hint) {
  return q(prompt, answer, wrongs, explain, { rng, hint });
}
const rep = (s, n) => Array.from({ length: n }, () => s).join(' ');
const NAMES = ['小明', '小红', '小华', '小丽', '小刚', '小美', '乐乐', '朵朵'];

// 重复规律题：pat 为一组，展示 shown 个，问下一个。
function patternQ(rng, pat, shown, extraPool) {
  const seq = Array.from({ length: shown }, (_, k) => pat[k % pat.length]);
  const next = pat[shown % pat.length];
  const wrongs = [...new Set([...pat, ...extraPool])].filter((x) => x !== next).slice(0, 3);
  return tq(rng, `找规律：${seq.join(' ')} ？\n？ 处应该是什么？`, next, wrongs,
    `规律是 ${pat.join(' ')} 这一组重复出现。数到第 ${shown + 1} 个，正好轮到 ${next}。`,
    '先找出重复出现的那一组，再往后推。');
}

// ---- 逻辑一年级 -----------------------------------------------------------

const g1LogicMakers = [
  // 1 颜色规律
  (rng) => gen(rng, 10, (i) => {
    const pats = [
      ['🔴', '🔵'], ['🔴', '🔴', '🔵'], ['🟡', '🟢', '🟡'],
      ['🔵', '🟣', '🟠'], ['🟢', '🟢', '🟢', '🔴'], ['🟠', '🔵', '🔵'],
    ];
    return patternQ(rng, pats[i % pats.length], randInt(6, 9, rng), ['⚫', '⚪']);
  }),
  // 2 形状规律
  (rng) => gen(rng, 10, (i) => {
    const pats = [
      ['△', '□'], ['○', '△', '□'], ['⭐', '⭐', '🌙'],
      ['□', '○', '○'], ['△', '△', '△', '○'], ['❤️', '💛', '💙'],
    ];
    return patternQ(rng, pats[i % pats.length], randInt(6, 9, rng), ['◇', '⬟']);
  }),
  // 3 数字规律入门
  (rng) => gen(rng, 10, (i) => {
    switch (i % 3) {
      case 0: {
        const start = randInt(1, 20, rng);
        const step = pick([1, 2, 3, 5], rng);
        const seq = [0, 1, 2, 3].map((k) => start + step * k);
        return nq(rng, `找规律填数：${seq.join('、')}、？`, start + step * 4,
          `每次多 ${step}，${seq[3]} + ${step} = ${start + step * 4}。`, '看看相邻两个数差几。');
      }
      case 1: {
        const start = randInt(15, 40, rng);
        const step = pick([2, 3, 5], rng);
        const seq = [0, 1, 2].map((k) => start - step * k);
        return nq(rng, `找规律填数：${seq.join('、')}、？`, start - step * 3,
          `每次少 ${step}，${seq[2]} − ${step} = ${start - step * 3}。`, '看看相邻两个数差几。');
      }
      default: {
        const a = randInt(2, 9, rng);
        const b = randInt(2, 9, rng);
        const seq = [a, b, a, b, a];
        return nq(rng, `找规律填数：${seq.join('、')}、？`, b,
          `${a} 和 ${b} 轮流出现，${a} 后面是 ${b}。`, '看看是不是两个数轮流出现。', [a]);
      }
    }
  }),
  // 4 分类：按特征分
  (rng) => gen(rng, 10, (i) => {
    const pool = [
      ['🍎 苹果、🍐 梨、🍊 橘子、🥕 胡萝卜，哪个不是水果？', '🥕 胡萝卜', ['🍎 苹果', '🍐 梨', '🍊 橘子'], '苹果、梨、橘子都是水果，胡萝卜是蔬菜。'],
      ['🐶 小狗、🐱 小猫、🐰 小兔、🐟 小鱼，哪个不是生活在陆地上的？', '🐟 小鱼', ['🐶 小狗', '🐱 小猫', '🐰 小兔'], '小狗、小猫、小兔生活在陆地上，小鱼生活在水里。'],
      ['✏️ 铅笔、📏 尺子、🎒 书包、🍞 面包，哪个不是学习用品？', '🍞 面包', ['✏️ 铅笔', '📏 尺子', '🎒 书包'], '铅笔、尺子、书包是学习用品，面包是食物。'],
      ['🚗 汽车、🚌 公交车、🚲 自行车、✈️ 飞机，哪个是在天上飞的？', '✈️ 飞机', ['🚗 汽车', '🚌 公交车', '🚲 自行车'], '汽车、公交车、自行车在地上走，飞机在天上飞。'],
      ['🔴 红圆、🔵 蓝圆、🟢 绿圆、🟥 红方块，哪个形状和别的不一样？', '🟥 红方块', ['🔴 红圆', '🔵 蓝圆', '🟢 绿圆'], '前三个都是圆形，只有红方块是方形。'],
      ['△ 三角形、□ 正方形、○ 圆形、▭ 长方形，哪个没有角？', '○ 圆形', ['△ 三角形', '□ 正方形', '▭ 长方形'], '三角形、正方形、长方形都有角，圆形没有角。'],
      ['👕 上衣、👖 裤子、🧦 袜子、🎩 帽子，哪个是穿在脚上的？', '🧦 袜子', ['👕 上衣', '👖 裤子', '🎩 帽子'], '袜子穿在脚上，上衣穿上身，裤子穿下身，帽子戴头上。'],
      ['🌞 太阳、🌙 月亮、⭐ 星星、☁️ 云朵，哪个会发光又发热？', '🌞 太阳', ['🌙 月亮', '⭐ 星星', '☁️ 云朵'], '太阳会发光又发热，月亮的光是反射太阳的。'],
      ['🍓 草莓、🍇 葡萄、🍌 香蕉、🥦 西兰花，哪个是蔬菜？', '🥦 西兰花', ['🍓 草莓', '🍇 葡萄', '🍌 香蕉'], '草莓、葡萄、香蕉是水果，西兰花是蔬菜。'],
      ['🐔 鸡、🦆 鸭、🐦 小鸟、🐷 猪，哪个不是鸟类？', '🐷 猪', ['🐔 鸡', '🦆 鸭', '🐦 小鸟'], '鸡、鸭、小鸟都是鸟类，猪是哺乳动物。'],
    ];
    const [p, a, w, e] = pool[i % pool.length];
    return tq(rng, p, a, w, e, '想想它们有什么相同和不同。');
  }),
  // 5 分类：不同类与计数
  (rng) => gen(rng, 10, (i) => {
    if (i % 2 === 0) {
      const groups = shuffle([['🍎', '苹果'], ['🐶', '小狗'], ['🚗', '汽车'], ['⭐', '星星']], rng);
      const main = groups[0];
      const odd = groups[1];
      const n = randInt(3, 5, rng);
      const row = shuffle([...Array.from({ length: n }, () => main[0]), odd[0]], rng);
      return tq(rng, `看一看：${row.join(' ')}\n哪个和别的不一样？`, odd[0],
        [main[0], groups[2][0], groups[3][0]],
        `一排里大多是${main[1]} ${main[0]}，只有 ${odd[0]} 是${odd[1]}，和别的不一样。`,
        '数一数哪种最多，哪个只有一个。');
    }
    const items = shuffle([['🍎', '苹果'], ['🍐', '梨'], ['🍊', '橘子']], rng);
    const counts = shuffle([2, 4, 6, 3, 5], rng).slice(0, 3);
    const pic = items.map((g, k) => rep(g[0], counts[k])).join('  ');
    const k = randInt(0, 2, rng);
    return nq(rng, `分一分、数一数：${pic}\n${items[k][1]}有几个？`, counts[k],
      `只数${items[k][0]}，一共 ${counts[k]} 个。`, '先分类，再数。',
      counts.filter((c) => c !== counts[k]));
  }),
  // 6 排序：大小长短高矮
  (rng) => gen(rng, 10, (i) => {
    const kids = shuffle(NAMES, rng).slice(0, 3);
    const vals = shuffle([110, 118, 125, 132, 140], rng).slice(0, 3);
    const kind = pick([
      ['身高', '厘米', '最高', '最矮'], ['跳绳个数', '个', '最多', '最少'], ['铅笔长', '厘米', '最长', '最短'],
    ], rng);
    const maxK = vals.indexOf(Math.max(...vals));
    const minK = vals.indexOf(Math.min(...vals));
    const askMax = i % 2 === 0;
    const ansK = askMax ? maxK : minK;
    return tq(rng,
      `${kids.map((k, j) => `${k}的${kind[0]}是 ${vals[j]} ${kind[1]}`).join('，')}。\n谁的${kind[0]}${askMax ? kind[2] : kind[3]}？`,
      kids[ansK], kids.filter((_, j) => j !== ansK),
      `比较三个数 ${vals.join('、')}，${askMax ? '最大' : '最小'}的是 ${vals[ansK]}，是${kids[ansK]}。`,
      '先比较数字大小。');
  }),
  // 7 排序：先后顺序
  (rng) => gen(rng, 10, (i) => {
    const runners = shuffle(['🐰 小兔', '🐢 乌龟', '🐶 小狗', '🐱 小猫'], rng);
    if (i % 2 === 0) {
      const k = randInt(0, 3, rng);
      return tq(rng, `跑步比赛名次：第 1 名 ${runners[0]}，第 2 名 ${runners[1]}，第 3 名 ${runners[2]}，第 4 名 ${runners[3]}。\n第 ${k + 1} 名是谁？`,
        runners[k], runners.filter((_, j) => j !== k),
        `按名次表找：第 ${k + 1} 名是 ${runners[k]}。`, '在名次表里找对应的名次。');
    }
    const k = randInt(1, 3, rng);
    return tq(rng, `小动物排队买票（从前往后）：${runners.join(' → ')}\n排在 ${runners[k]} 前面的是谁？`,
      runners[k - 1], runners.filter((_, j) => j !== k - 1),
      `队伍从前往后是 ${runners.join('、')}，${runners[k]} 前面紧挨着的是 ${runners[k - 1]}。`,
      '前面就是排在它之前的那一个。');
  }),
  // 8 图形计数
  (rng) => gen(rng, 10, (i) => {
    const shapes = shuffle(['△', '□', '○', '⭐'], rng);
    const counts = shuffle([2, 3, 4, 5, 6], rng).slice(0, 3);
    const row = shuffle(shapes.slice(0, 3).flatMap((s, k) => Array.from({ length: counts[k] }, () => s)), rng);
    const k = randInt(0, 2, rng);
    const names = { '△': '三角形', '□': '正方形', '○': '圆形', '⭐': '星星' };
    if (i % 3 === 2) {
      const total = counts.reduce((s, c) => s + c, 0);
      return nq(rng, `数一数：${row.join(' ')}\n一共有几个图形？`, total,
        `${shapes.slice(0, 3).map((s, j) => `${names[s]} ${counts[j]} 个`).join('，')}，一共 ${counts.join(' + ')} = ${total} 个。`,
        '分类数，再加起来。');
    }
    return nq(rng, `数一数：${row.join(' ')}\n${names[shapes[k]]} ${shapes[k]} 有几个？`, counts[k],
      `只数 ${shapes[k]}，一个一个数，一共 ${counts[k]} 个。`, '只数要找的那种图形，数过的做记号。',
      counts.filter((c) => c !== counts[k]));
  }),
  // 9 图形计数：组合图形
  (rng) => gen(rng, 10, (i) => {
    switch (randInt(0, 2, rng)) {
      case 0: {
        const rows = randInt(2, 3, rng);
        const cols = randInt(2, 4, rng);
        const pic = Array.from({ length: rows }, () => rep('🟦', cols)).join('\n');
        return nq(rng, `数一数小正方形：\n${pic}\n一共有几个小正方形？`, rows * cols,
          `每行 ${cols} 个，有 ${rows} 行，一共 ${cols} + ${cols}${rows === 3 ? ` + ${cols}` : ''} = ${rows * cols} 个。`,
          '一行一行地数。');
      }
      case 1: {
        const n = randInt(3, 6, rng);
        return nq(rng, `${rep('△', n)} 排成一排，一共有几个三角形？`, n,
          `一个一个数，一共 ${n} 个三角形。`, '指着一个一个数。');
      }
      default:
        return tq(rng, '一个大正方形被分成 4 个一样大的小正方形（田字格），一共有几个正方形？',
          '5 个', ['4 个', '6 个', '8 个'],
          '4 个小正方形，再加上外面 1 个大正方形，一共 5 个。别忘了最大的那个！',
          '小的数完，再看看有没有大的。');
    }
  }),
  // 10 一笔画入门
  (rng) => gen(rng, 10, (i) => {
    const pool = [
      ['○ 圆形', true, '圆形没有岔路口，沿着边走一圈就能画完。'],
      ['□ 正方形', true, '正方形每个角都连着 2 条边，一笔画得完。'],
      ['△ 三角形', true, '三角形每个角都连着 2 条边，一笔画得完。'],
      ['☆ 五角星（一笔画的那种）', true, '五角星可以不抬笔一笔画完，试着沿线走一走。'],
      ['十（十字）', false, '十字有 4 个端点，从一个端点出发，总有路会剩下，要抬笔。'],
      ['T 形', false, 'T 形有 3 个端点，一笔画不完。'],
      ['田 字形', false, '田字岔路太多，一笔画不完。'],
      ['日 字形', false, '日字中间有横线，岔路口太多，一笔画不完。'],
      ['L 形', true, 'L 形只有一条弯弯的路，一笔画得完。'],
      ['Z 形', true, 'Z 形从一头画到另一头，一笔画得完。'],
    ];
    const [shape, can, why] = pool[i % pool.length];
    return tq(rng, `${shape} 能不能一笔画完（不抬笔、不重复走）？`,
      can ? '能' : '不能', [can ? '不能' : '能'],
      `${why}所以${shape}${can ? '能' : '不能'}一笔画完。`,
      '在心里用手指沿着线走一遍。');
  }),
  // 11 一笔画判断
  (rng) => gen(rng, 10, (i) => {
    const canList = ['○ 圆形', '△ 三角形', '□ 正方形', 'L 形', 'V 形', 'Z 形', '☆ 五角星'];
    const cantList = ['十 字形', 'T 形', 'H 形', '田 字形', '日 字形', '王 字形'];
    const askCan = i % 2 === 0;
    const ans = pick(askCan ? canList : cantList, rng);
    const wrongs = shuffle(askCan ? cantList : canList, rng).slice(0, 3);
    const candidates = shuffle([ans, ...wrongs], rng).join('、');
    return tq(rng, `${askCan ? '下面哪个图形能一笔画完？' : '下面哪个图形不能一笔画完？'}\n候选：${candidates}`,
      ans, wrongs,
      askCan
        ? `${ans} 没有多余的岔路，可以不抬笔一笔画完；其他图形端点或岔路太多。`
        : `${ans} 端点或岔路太多，一笔画不完；其他图形都能一笔画完。`,
      '在心里用手指沿线走一遍。');
  }),
  // 12 数独六宫格：行列规则
  (rng) => gen(rng, 10, (i) => sudokuQ(rng, 6, i)),
  // 13 数独六宫格：宫内规则
  (rng) => gen(rng, 10, (i) => sudokuQ(rng, 6, i + 1)),
  // 14 逻辑综合
  (rng) => gen(rng, 10, (i) => {
    switch (i % 4) {
      case 0: return patternQ(rng, pick([['🍎', '🍐', '🍐'], ['⭐', '🌙'], ['🔴', '🟡', '🟢']], rng), 8, ['🍇']);
      case 1: {
        const start = randInt(2, 15, rng);
        const step = pick([2, 3, 4], rng);
        const seq = [0, 1, 2, 3].map((k) => start + step * k);
        return nq(rng, `找规律填数：${seq.join('、')}、？`, start + step * 4,
          `每次多 ${step}，下一个是 ${start + step * 4}。`, '看看相邻两个数差几。');
      }
      case 2: {
        const kids = shuffle(NAMES, rng).slice(0, 3);
        const heights = shuffle([115, 122, 130, 138], rng).slice(0, 3);
        const maxK = heights.indexOf(Math.max(...heights));
        return tq(rng, `${kids.map((k, j) => `${k}身高 ${heights[j]} 厘米`).join('，')}。谁最高？`,
          kids[maxK], kids.filter((_, j) => j !== maxK),
          `比较身高 ${heights.join('、')}，最大的是 ${heights[maxK]} 厘米，${kids[maxK]}最高。`,
          '比较三个数字。');
      }
      default: {
        const shapes = shuffle(['△', '□', '○'], rng);
        const counts = shuffle([3, 5, 6, 4], rng).slice(0, 3);
        const row = shuffle(shapes.flatMap((s, k) => Array.from({ length: counts[k] }, () => s)), rng);
        const maxK = counts.indexOf(Math.max(...counts));
        const names = { '△': '三角形', '□': '正方形', '○': '圆形' };
        return tq(rng, `数一数：${row.join(' ')}\n哪种图形最多？`, names[shapes[maxK]],
          shapes.filter((_, k) => k !== maxK).map((s) => names[s]),
          `${shapes.map((s, k) => `${names[s]} ${counts[k]} 个`).join('，')}，${names[shapes[maxK]]}最多。`,
          '先分类数一数。');
      }
    }
  }),
];

// 数独引导题：size=6（2 行×3 列一宫）或 9（3×3 一宫）。
// 只问一行/一列/一宫里缺的数字，不需要解完整盘面。
function sudokuQ(rng, size, variant) {
  const nums = shuffle(Array.from({ length: size }, (_, k) => k + 1), rng);
  const missing = nums[size - 1];
  const shown = nums.slice(0, size - 1);
  const wrongs = shuffle(nums.slice(0, size - 1), rng).slice(0, 3).map(String);
  const rule = size === 6
    ? '六宫格数独的规则：每一行、每一列、每一宫（2 行×3 列）里，1～6 都要出现一次，不能重复。'
    : '九宫格数独的规则：每一行、每一列、每一宫（3×3）里，1～9 都要出现一次，不能重复。';
  const kind = variant % 3;
  if (kind === 0) {
    const row = shuffle([...shown, '？'], rng);
    return tq(rng, `${rule}\n某一行已经有：${row.join('  ')}\n？ 处应该填几？`,
      String(missing), wrongs,
      `这一行已有 ${shown.slice().sort((a, b) => a - b).join('、')}，1～${size} 里只缺 ${missing}，所以填 ${missing}。`,
      `把 1～${size} 一个一个对照，找缺的那个。`);
  }
  if (kind === 1) {
    const col = shuffle([...shown, '？'], rng);
    return tq(rng, `${rule}\n某一列从上到下是：${col.join('、')}\n？ 处应该填几？`,
      String(missing), wrongs,
      `这一列已有 ${shown.slice().sort((a, b) => a - b).join('、')}，只缺 ${missing}，所以填 ${missing}。`,
      `把 1～${size} 一个一个对照，找缺的那个。`);
  }
  // 宫内
  const cols = 3;
  const rows = size / 3;
  const cells = shuffle([...shown, '？'], rng);
  const grid = Array.from({ length: rows }, (_, r) => cells.slice(r * cols, r * cols + cols).join('  ')).join('\n');
  return tq(rng, `${rule}\n某一宫里是：\n${grid}\n？ 处应该填几？`,
    String(missing), wrongs,
    `这一宫已有 ${shown.slice().sort((a, b) => a - b).join('、')}，只缺 ${missing}，所以填 ${missing}。`,
    `把 1～${size} 一个一个对照，找缺的那个。`);
}

// ---- 逻辑二年级 -----------------------------------------------------------

const g2LogicMakers = [
  // 1 数字规律进阶：等差
  (rng) => gen(rng, 10, (i) => {
    const start = randInt(3, 40, rng);
    const step = pick([3, 4, 6, 7, 9, 11], rng);
    if (i % 3 === 2) {
      const seq = [0, 1, 2, 4].map((k) => start + step * k);
      return nq(rng, `找规律填数：${seq[0]}、${seq[1]}、${seq[2]}、？、${seq[3]}`, start + step * 3,
        `每次多 ${step}，${seq[2]} + ${step} = ${start + step * 3}，再加 ${step} 正好是 ${seq[3]}。`,
        '看看相邻两个数差几。');
    }
    const seq = [0, 1, 2, 3].map((k) => start + step * k);
    return nq(rng, `找规律填数：${seq.join('、')}、？`, start + step * 4,
      `每次多 ${step}，${seq[3]} + ${step} = ${start + step * 4}。`, '看看相邻两个数差几。');
  }),
  // 2 数字规律进阶：翻倍/乘法
  (rng) => gen(rng, 10, (i) => {
    if (rng() < 0.5) {
      const start = pick([1, 2, 3, 4, 5, 6], rng);
      const seq = [start, start * 2, start * 4, start * 8];
      return nq(rng, `找规律填数：${seq.join('、')}、？`, start * 16,
        `每次乘 2（翻一倍）：${seq[3]} × 2 = ${start * 16}。`, '看看后一个数是前一个的几倍。');
    }
    const start = randInt(1, 5, rng);
    const seq = [start, start * 3, start * 9];
    return nq(rng, `找规律填数：${seq.join('、')}、？`, start * 27,
      `每次乘 3：${seq[2]} × 3 = ${start * 27}。`, '看看后一个数是前一个的几倍。');
  }),
  // 3 数字规律：间隔/双列
  (rng) => gen(rng, 10, (i) => {
    if (i % 2 === 0) {
      // 增量递增：+2,+3,+4,+5
      const start = randInt(1, 10, rng);
      const d0 = pick([2, 3], rng);
      const seq = [start];
      for (let k = 0; k < 4; k += 1) seq.push(seq[k] + d0 + k);
      return nq(rng, `找规律填数：${seq.slice(0, 4).join('、')}、？`, seq[4],
        `相邻两数的差是 ${d0}、${d0 + 1}、${d0 + 2}、${d0 + 3}，一次比一次多 1，所以下一个是 ${seq[3]} + ${d0 + 3} = ${seq[4]}。`,
        '先看相邻两个数的差有什么规律。');
    }
    // 双列：奇数位、偶数位各自成规律
    const a0 = randInt(1, 9, rng);
    const b0 = randInt(10, 20, rng);
    const seq = [a0, b0, a0 + 2, b0 + 3, a0 + 4];
    return nq(rng, `找规律填数：${seq.join('、')}、？`, b0 + 6,
      `隔一个看一个：第 1、3、5 个数每次多 2；第 2、4、6 个数每次多 3，所以第 6 个是 ${b0 + 3} + 3 = ${b0 + 6}。`,
      '把奇数位和偶数位分开看。');
  }),
  // 4 真假话入门（一）
  (rng) => gen(rng, 10, (i) => {
    const kids = shuffle(NAMES, rng).slice(0, 3);
    const holder = kids[randInt(0, 2, rng)];
    // 三人中只有一人说真话：说真话的人正确指出拿糖者，其余两人指错。
    const truthTeller = pick(kids, rng);
    const statements = kids.map((k) => {
      if (k === truthTeller) return `${k}说：“糖在${holder}那里。”`;
      const wrongTarget = pick(kids.filter((x) => x !== holder), rng);
      return `${k}说：“糖在${wrongTarget}那里。”`;
    });
    // 保证只有一种可能：若两句假话指向同一人，可能出现歧义？逐一验证唯一解。
    const possible = kids.filter((candidate) => {
      const trueCount = kids.filter((k, j) => statements[j].includes(`糖在${candidate}那里`)).length;
      return trueCount === 1;
    });
    if (possible.length !== 1 || possible[0] !== holder) return null;
    return tq(rng, `一块糖 🍬 被三人中的一人拿走了，只有 1 个人说了真话。\n${statements.join('\n')}\n糖在谁那里？`,
      holder, kids.filter((k) => k !== holder),
      `逐个假设试一试：只有假设糖在${holder}那里时，恰好只有 1 句话是真的。所以糖在${holder}那里。`,
      '一个一个假设，数一数有几句真话。');
  }),
  // 5 真假话入门（二）：谁做的好事
  (rng) => gen(rng, 10, (i) => {
    const kids = shuffle(NAMES, rng).slice(0, 3);
    const doer = pick(kids, rng);
    // 每人说“不是我”或“是某人”；恰好一句真话。构造：真话者说“是 doer”，
    // 若 doer 本人说真话则说“是我”；其余说假话指向别人。
    const truthTeller = pick(kids, rng);
    const claims = kids.map((k) => {
      if (k === truthTeller) return doer;
      return pick(kids.filter((x) => x !== doer), rng);
    });
    const possible = kids.filter((cand) => claims.filter((c) => c === cand).length === 1);
    if (possible.length !== 1 || possible[0] !== doer) return null;
    const lines = kids.map((k, j) => `${k}说：“花瓶是${claims[j] === k ? '我' : claims[j]}打碎的。”`);
    return tq(rng, `花瓶被三人中的一人打碎了，只有 1 个人说了真话。\n${lines.join('\n')}\n花瓶是谁打碎的？`,
      doer, kids.filter((k) => k !== doer),
      `逐个假设试一试：只有假设是${doer}打碎的时，恰好只有 1 句话是真的。所以是${doer}打碎的。`,
      '一个一个假设，数一数有几句真话。');
  }),
  // 6 推理排序：谁最高
  (rng) => gen(rng, 10, (i) => {
    const kids = shuffle(NAMES, rng).slice(0, 3);
    const order = shuffle(kids, rng); // 从高到低
    const clues = [
      `${order[0]}比${order[1]}高`,
      `${order[1]}比${order[2]}高`,
    ];
    const askTallest = i % 2 === 0;
    const ans = askTallest ? order[0] : order[2];
    return tq(rng, `三位同学比身高：${clues.join('，')}。\n谁最${askTallest ? '高' : '矮'}？`,
      ans, kids.filter((k) => k !== ans),
      `把三人按身高排一排：${order[0]}最高，其次是${order[1]}，${order[2]}最矮。所以最${askTallest ? '高' : '矮'}的是${ans}。`,
      '把线索连起来排成一条线。');
  }),
  // 7 推理排序：第几名
  (rng) => gen(rng, 10, (i) => {
    const kids = shuffle(NAMES, rng).slice(0, 4);
    const order = shuffle(kids, rng); // 第1..4名
    const clues = shuffle([
      `${order[0]}跑在${order[1]}前面`,
      `${order[1]}跑在${order[2]}前面`,
      `${order[2]}跑在${order[3]}前面`,
    ], rng);
    const k = randInt(0, 3, rng);
    return tq(rng, `四人赛跑 🏃，已知：${clues.join('；')}。\n第 ${k + 1} 名是谁？`,
      order[k], kids.filter((x) => x !== order[k]),
      `把线索连起来，名次是：第 1 名${order[0]}，第 2 名${order[1]}，第 3 名${order[2]}，第 4 名${order[3]}。所以第 ${k + 1} 名是${order[k]}。`,
      '先找跑在最前面的人，再往后排。');
  }),
  // 8 搭配问题：衣服
  (rng) => gen(rng, 10, (i) => {
    const tops = randInt(2, 5, rng);
    const bottoms = randInt(2, 5, rng);
    if (i % 3 === 2) {
      const hats = randInt(2, 3, rng);
      return nq(rng, `有 ${tops} 件上衣 👕、${bottoms} 条裤子 👖、${hats} 顶帽子 🎩，每样选一件，一共有几种搭配？`,
        tops * bottoms * hats,
        `先搭配上衣和裤子：${tops} × ${bottoms} = ${tops * bottoms} 种；每种再配 ${hats} 顶帽子：${tops * bottoms} × ${hats} = ${tops * bottoms * hats} 种。`,
        '每件上衣都能配每条裤子，用乘法。');
    }
    return nq(rng, `有 ${tops} 件上衣 👕 和 ${bottoms} 条裤子 👖，一件上衣配一条裤子，一共有几种搭配？`,
      tops * bottoms,
      `每件上衣都能配 ${bottoms} 条裤子，${tops} 件上衣就是 ${tops} 个 ${bottoms}：${tops} × ${bottoms} = ${tops * bottoms} 种。`,
      '固定一件上衣，数能配几条裤子。', [tops + bottoms]);
  }),
  // 9 搭配问题：食物与路线
  (rng) => gen(rng, 10, (i) => {
    if (i % 2 === 0) {
      const drinks = randInt(2, 4, rng);
      const foods = randInt(2, 5, rng);
      return nq(rng, `早餐有 ${drinks} 种饮料 🥛 和 ${foods} 种点心 🍞，各选一种，一共有几种搭配？`,
        drinks * foods,
        `每种饮料都能配 ${foods} 种点心：${drinks} × ${foods} = ${drinks * foods} 种。`,
        '固定一种饮料，数能配几种点心。', [drinks + foods]);
    }
    const a = randInt(2, 4, rng);
    const b = randInt(2, 4, rng);
    return nq(rng, `从家 🏠 到学校 🏫 要经过公园。从家到公园有 ${a} 条路，从公园到学校有 ${b} 条路，一共有几条不同的路线？`,
      a * b,
      `前半段每条路都能接后半段的 ${b} 条路：${a} × ${b} = ${a * b} 条路线。`,
      '固定前半段的一条路，数后半段有几条。', [a + b]);
  }),
  // 10 图形推理：旋转
  (rng) => gen(rng, 10, (i) => {
    const arrows = ['⬆️', '➡️', '⬇️', '⬅️'];
    const names = ['上', '右', '下', '左'];
    const k = randInt(0, 3, rng);
    const steps = pick([1, 2, 3], rng); // 顺时针转几格（90°一格）
    const ansK = (k + steps) % 4;
    return tq(rng, `箭头 ${arrows[k]} 顺时针旋转 ${steps * 90}°，会指向哪边？`,
      `${arrows[ansK]} ${names[ansK]}`,
      arrows.filter((_, j) => j !== ansK).map((a, j) => `${a} ${names[arrows.indexOf(a)]}`),
      `顺时针方向是上→右→下→左。${arrows[k]} 顺时针转 ${steps} 个 90°，指向${names[ansK]}。`,
      '一格一格转：上、右、下、左。');
  }),
  // 11 图形推理：翻转（镜子）
  (rng) => gen(rng, 10, (i) => {
    const pool = [
      ['箭头 ➡️ 照镜子（镜子竖着放在右边），镜子里的箭头指向哪边？', '⬅️ 左', ['➡️ 右', '⬆️ 上', '⬇️ 下'], '照镜子时左右互换，指向右的箭头在镜子里指向左。'],
      ['箭头 ⬅️ 照镜子（镜子竖着放在左边），镜子里的箭头指向哪边？', '➡️ 右', ['⬅️ 左', '⬆️ 上', '⬇️ 下'], '照镜子时左右互换，指向左的箭头在镜子里指向右。'],
      ['你举起右手照镜子，镜子里的人举起的是哪只手？', '左手（看起来）', ['右手', '两只手', '不举手'], '镜子里左右互换，你举右手，镜子里看起来像举左手。'],
      ['字母 b 照镜子，会变成什么样？', '像字母 d', ['还是 b', '像字母 p', '像字母 q'], 'b 的竖线在左边，照镜子后竖线跑到右边，像 d。'],
      ['把一张纸上的箭头 ⬆️ 上下翻转（沿横线翻），箭头指向哪边？', '⬇️ 下', ['⬆️ 上', '➡️ 右', '⬅️ 左'], '上下翻转，上下互换，指向上的箭头变成指向下。'],
      ['箭头 ⬇️ 照镜子（镜子竖着放），镜子里的箭头指向哪边？', '⬇️ 下', ['⬆️ 上', '➡️ 右', '⬅️ 左'], '竖着的镜子只换左右，上下不变，指向下的箭头在镜子里还是指向下。'],
      ['你对着镜子眨左眼，镜子里的人眨的是哪只眼？', '右眼（看起来）', ['左眼', '两只眼', '不眨眼'], '镜子里左右互换，你眨左眼，镜子里看起来像眨右眼。'],
      ['数字 2 照镜子，会变成什么样？', '左右反过来的 2', ['还是 2', '变成 5', '变成 7'], '照镜子左右互换，2 的弯口方向会反过来。'],
      ['把箭头 ➡️ 沿竖线左右翻转，箭头指向哪边？', '⬅️ 左', ['➡️ 右', '⬆️ 上', '⬇️ 下'], '左右翻转，左右互换，指向右的箭头变成指向左。'],
      ['小猫 🐱 面对镜子，它的尾巴在镜子里看起来在哪一边？', '和原来相反的一边', ['同一边', '上面', '看不到尾巴'], '镜子里左右互换，尾巴看起来在相反的一边。'],
    ];
    const [p, a, w, e] = pool[i % pool.length];
    return tq(rng, p, a, w, e, '想象站在镜子前比一比。');
  }),
  // 12 图形推理：对称
  (rng) => gen(rng, 10, (i) => {
    const sym = ['🦋 蝴蝶', '❤️ 爱心', '⭐ 五角星', '🍎 苹果', '🌸 花朵', '△ 等腰三角形', '□ 正方形'];
    const asym = ['👟 一只鞋', '🐌 蜗牛', '🎺 小号', '✂️ 张开的剪刀', '🚗 侧面的汽车'];
    const askSym = i % 2 === 0;
    const ans = pick(askSym ? sym : asym, rng);
    const wrongs = shuffle(askSym ? asym : sym, rng).slice(0, 3);
    const candidates = shuffle([ans, ...wrongs], rng).join('、');
    return tq(rng, `${askSym ? '下面哪个图形是轴对称的（对折后两边完全重合）？' : '下面哪个图形不是轴对称的？'}\n候选：${candidates}`,
      ans, wrongs,
      askSym
        ? `${ans} 沿中间对折，两边完全重合，是轴对称图形。`
        : `${ans} 怎么对折两边都不完全重合，不是轴对称图形。`,
      '想象沿中间对折，看两边是否一模一样。');
  }),
  // 13 数独九宫格：行列
  (rng) => gen(rng, 10, (i) => sudokuQ(rng, 9, i)),
  // 14 数独九宫格：宫内
  (rng) => gen(rng, 10, (i) => sudokuQ(rng, 9, i + 2)),
  // 15 逻辑推理综合（一）
  (rng) => gen(rng, 10, (i) => {
    switch (i % 4) {
      case 0: {
        const start = randInt(2, 20, rng);
        const step = pick([4, 5, 6, 8], rng);
        const seq = [0, 1, 2, 3].map((k) => start + step * k);
        return nq(rng, `找规律填数：${seq.join('、')}、？`, start + step * 4,
          `每次多 ${step}，下一个是 ${start + step * 4}。`, '看看相邻两个数差几。');
      }
      case 1: return patternQ(rng, pick([['🔺', '🔺', '🔵'], ['🌞', '🌙', '⭐', '⭐'], ['🍎', '🍐']], rng), 9, ['🍇']);
      case 2: {
        const kids = shuffle(NAMES, rng).slice(0, 3);
        const order = shuffle(kids, rng);
        return tq(rng, `${order[0]}比${order[1]}跑得快，${order[1]}比${order[2]}跑得快。谁跑得最慢？`,
          order[2], kids.filter((k) => k !== order[2]),
          `按快慢排：${order[0]}最快，${order[1]}中间，${order[2]}最慢。`, '把线索连起来排一排。');
      }
      default: {
        const a = randInt(2, 5, rng);
        const b = randInt(2, 5, rng);
        return nq(rng, `有 ${a} 种颜色的帽子 🎩 和 ${b} 种颜色的围巾 🧣，各选一件，一共有几种搭配？`, a * b,
          `每顶帽子都能配 ${b} 条围巾：${a} × ${b} = ${a * b} 种。`, '固定一顶帽子数一数。', [a + b]);
      }
    }
  }),
  // 16 逻辑推理综合（二）
  (rng) => gen(rng, 10, (i) => {
    switch (i % 4) {
      case 0: {
        const start = pick([1, 2, 3, 5], rng);
        const seq = [start, start * 2, start * 4, start * 8];
        return nq(rng, `找规律填数：${seq.join('、')}、？`, start * 16,
          `每次乘 2，下一个是 ${start * 8} × 2 = ${start * 16}。`, '看看是不是每次翻一倍。');
      }
      case 1: {
        const arrows = ['⬆️', '➡️', '⬇️', '⬅️'];
        const names = ['上', '右', '下', '左'];
        const k = randInt(0, 3, rng);
        const ansK = (k + 1) % 4;
        return tq(rng, `箭头按规律转动：${arrows[k]} → ${arrows[ansK]} → ？\n？ 处箭头指向哪边？`,
          `${arrows[(k + 2) % 4]} ${names[(k + 2) % 4]}`,
          arrows.filter((_, j) => j !== (k + 2) % 4).map((a) => `${a} ${names[arrows.indexOf(a)]}`),
          `箭头每次顺时针转 90°：${names[k]}→${names[ansK]}→${names[(k + 2) % 4]}。`,
          '顺时针：上、右、下、左。');
      }
      case 2: return sudokuQ(rng, 9, i);
      default: {
        const kids = shuffle(NAMES, rng).slice(0, 3);
        const holder = pick(kids, rng);
        const truthTeller = pick(kids, rng);
        const claims = kids.map((k) => (k === truthTeller ? holder : pick(kids.filter((x) => x !== holder), rng)));
        const possible = kids.filter((cand) => claims.filter((c) => c === cand).length === 1);
        if (possible.length !== 1 || possible[0] !== holder) return null;
        const lines = kids.map((k, j) => `${k}说：“钥匙 🔑 在${claims[j]}那里。”`);
        return tq(rng, `钥匙被三人中的一人拿走了，只有 1 个人说了真话。\n${lines.join('\n')}\n钥匙在谁那里？`,
          holder, kids.filter((k) => k !== holder),
          `逐个假设：只有假设钥匙在${holder}那里时，恰好只有 1 句话是真的。`,
          '一个一个假设，数真话有几句。');
      }
    }
  }),
];

const G1_LOGIC_TITLES = [
  ['找规律', '颜色规律'], ['找规律', '形状规律'], ['找规律', '数字规律入门'],
  ['分类与排序', '按特征分类'], ['分类与排序', '分类计数'], ['分类与排序', '比大小排序'],
  ['分类与排序', '先后顺序'], ['图形计数', '数图形个数'], ['图形计数', '组合图形计数'],
  ['一笔画', '一笔画入门'], ['一笔画', '一笔画判断'],
  ['数独引导', '六宫格数独：行和列'], ['数独引导', '六宫格数独：宫'],
  ['综合', '逻辑综合'],
];
const G2_LOGIC_TITLES = [
  ['找规律', '数字规律进阶（一）'], ['找规律', '数字规律进阶（二）'], ['找规律', '数字规律进阶（三）'],
  ['推理', '真假话入门（一）'], ['推理', '真假话入门（二）'], ['推理', '推理排序：谁最高'],
  ['推理', '推理排序：第几名'], ['搭配', '搭配问题：衣服'], ['搭配', '搭配问题：食物与路线'],
  ['图形推理', '图形推理：旋转'], ['图形推理', '图形推理：翻转'], ['图形推理', '图形推理：对称'],
  ['数独引导', '九宫格数独：行和列'], ['数独引导', '九宫格数独：宫'],
  ['综合', '逻辑综合（一）'], ['综合', '逻辑综合（二）'],
];

export const LOGIC_NODES = [
  ...G1_LOGIC_TITLES.map(([section, title], i) =>
    node(`g1-logic-${String(i + 1).padStart(2, '0')}`, 1, 'logic', section, title, g1LogicMakers[i])),
  ...G2_LOGIC_TITLES.map(([section, title], i) =>
    node(`g2-logic-${String(i + 1).padStart(2, '0')}`, 2, 'logic', section, title, g2LogicMakers[i])),
];

// ---- 浅奥一年级（每关 8 题，explain 带思路和图示） -------------------------

const g1OlympiadMakers = [
  // 1 数数计数
  (rng) => gen(rng, 8, (i) => {
    const emoji = pick(['🍎', '⭐', '🎈', '🐰'], rng);
    const n = randInt(6, 15, rng);
    if (i % 2 === 0) {
      return nq(rng, `数一数：${rep(emoji, n)}\n一共有几个？`, n,
        `思路：一个一个数，数过的做记号。${rep(emoji, n)} 一共 ${n} 个。`,
        '指着一个一个数，不要漏数。');
    }
    const rows = randInt(2, 3, rng);
    const cols = randInt(3, 5, rng);
    const pic = Array.from({ length: rows }, () => rep(emoji, cols)).join('\n');
    return nq(rng, `数一数：\n${pic}\n一共有几个？`, rows * cols,
      `思路：一行一行数。每行 ${cols} 个，有 ${rows} 行，${Array.from({ length: rows }, () => cols).join(' + ')} = ${rows * cols} 个。`,
      '一行一行地数。');
  }),
  // 2 数图形个数
  (rng) => gen(rng, 8, (i) => {
    if (rng() < 0.5) {
      const shapes = shuffle(['△', '□', '○'], rng);
      const counts = shuffle([3, 5, 7, 4, 6], rng).slice(0, 3);
      const row = shuffle(shapes.flatMap((s, k) => Array.from({ length: counts[k] }, () => s)), rng);
      const k = randInt(0, 2, rng);
      const names = { '△': '三角形', '□': '正方形', '○': '圆形' };
      return nq(rng, `数一数：${row.join(' ')}\n${names[shapes[k]]} ${shapes[k]} 有几个？`, counts[k],
        `思路：只数 ${shapes[k]}，其他的先不管。${row.join(' ')} 里 ${shapes[k]} 一共 ${counts[k]} 个。`,
        '只数要找的那种。', counts.filter((c) => c !== counts[k]));
    }
    const cols = randInt(2, 5, rng);
    const rows = randInt(2, 3, rng);
    const block = pick(['🟦', '🟩', '🟧'], rng);
    const pic = Array.from({ length: rows }, () => rep(block, cols)).join('\n');
    return nq(rng, `数一数小正方形：\n${pic}\n一共有几个小正方形？`, cols * rows,
      `思路：一行一行数。每行 ${cols} 个，有 ${rows} 行，一共 ${Array.from({ length: rows }, () => cols).join(' + ')} = ${cols * rows} 个。`,
      '一行一行地数。');
  }),
  // 3 比多少
  (rng) => gen(rng, 8, (i) => {
    const [e1, n1] = pick([['🍎', '苹果'], ['⭐', '星星'], ['🎈', '气球']], rng);
    const [e2, n2] = pick([['🍐', '梨'], ['🌙', '月亮'], ['🍬', '糖果']], rng);
    let a = randInt(4, 12, rng);
    let b = randInt(4, 12, rng);
    if (a === b) b += 1;
    const pic = `${n1}：${rep(e1, a)}\n${n2}：${rep(e2, b)}`;
    if (i % 2 === 0) {
      const more = a > b ? n1 : n2;
      return tq(rng, `比一比：\n${pic}\n哪种多？`, more, [more === n1 ? n2 : n1, '一样多'],
        `思路：先数一数。${n1} ${a} 个，${n2} ${b} 个，${Math.max(a, b)} > ${Math.min(a, b)}，所以${more}多。`,
        '先数出每种有几个。');
    }
    const diff = Math.abs(a - b);
    const more = a > b ? n1 : n2;
    return nq(rng, `比一比：\n${pic}\n${more}比另一种多几个？`, diff,
      `思路：一个对一个连一连，多出来的就是多几个。${n1} ${a} 个、${n2} ${b} 个，${Math.max(a, b)} − ${Math.min(a, b)} = ${diff}，多 ${diff} 个。`,
      '用多的减去少的。');
  }),
  // 4 排队问题：前面后面
  (rng) => gen(rng, 8, (i) => {
    const front = randInt(2, 8, rng);
    const back = randInt(2, 8, rng);
    const who = pick(NAMES, rng);
    const pic = `${rep('🧍', front)} ${who} ${rep('🧍', back)}`;
    if (i % 2 === 0) {
      return nq(rng, `${who}排队买票，前面有 ${front} 人，后面有 ${back} 人。\n${pic}\n一共有几人在排队？`,
        front + back + 1,
        `思路：别忘了把${who}自己也算上！前面 ${front} 人 + ${who} 1 人 + 后面 ${back} 人 = ${front + back + 1} 人。`,
        '别忘了算上他自己。', [front + back]);
    }
    return nq(rng, `${who}排队，前面有 ${front} 人。\n${rep('🧍', front)} ${who}\n${who}排在第几个？`,
      front + 1,
      `思路：前面有 ${front} 人，${who}紧跟在后面，就是第 ${front} + 1 = ${front + 1} 个。`,
      '前面几人，他就是第几加一。', [front]);
  }),
  // 5 排队问题：之间
  (rng) => gen(rng, 8, (i) => {
    const aPos = randInt(2, 6, rng);
    const between = randInt(1, 6, rng);
    const bPos = aPos + between + 1;
    const [p1, p2] = shuffle(NAMES, rng).slice(0, 2);
    if (i % 2 === 0) {
      return nq(rng, `排队时${p1}排第 ${aPos} 个，${p2}排第 ${bPos} 个。\n${rep('🧍', aPos - 1)} ${p1} ${rep('🧍', between)} ${p2}\n他们两人之间有几人？`,
        between,
        `思路：画图数一数。${p1}后面、${p2}前面的人就是之间的人，一共 ${between} 人。也可以算：${bPos} − ${aPos} − 1 = ${between}。`,
        '画图数，或用后面的位置减前面的再减 1。', [bPos - aPos]);
    }
    const total = bPos + randInt(1, 5, rng);
    return nq(rng, `一队有 ${total} 人，${p1}排第 ${aPos} 个。\n${rep('🧍', aPos - 1)} ${p1} ${rep('🧍', total - aPos)}\n${p1}后面有几人？`,
      total - aPos,
      `思路：一共 ${total} 人，去掉${p1}和他前面的 ${aPos} 人，后面还有 ${total} − ${aPos} = ${total - aPos} 人。`,
      '用总人数减去他所在的位置。');
  }),
  // 6 间隔入门
  (rng) => gen(rng, 8, (i) => {
    switch (i % 3) {
      case 0: {
        const fingers = randInt(3, 5, rng);
        return nq(rng, `伸出 ${fingers} 根手指 🖐️，手指之间有几个空（间隔）？`, fingers - 1,
          `思路：画一画 ✋，${fingers} 根手指之间夹着 ${fingers - 1} 个空。手指比间隔多 1。`,
          '伸出手数一数。', [fingers]);
      }
      case 1: {
        const cuts = randInt(2, 5, rng);
        return nq(rng, `一根绳子剪 ${cuts} 次（每次只剪一根），剪成几段？`, cuts + 1,
          `思路：画图试试 ✂️━━━。剪 1 次变 2 段，每多剪 1 次多 1 段，剪 ${cuts} 次就是 ${cuts} + 1 = ${cuts + 1} 段。`,
          '剪的次数加 1 就是段数。', [cuts]);
      }
      default: {
        const trees = randInt(3, 7, rng);
        return nq(rng, `一排种了 ${trees} 棵树 🌳，相邻两棵树之间有几个间隔？\n${Array.from({ length: trees }, () => '🌳').join(' ─ ')}`,
          trees - 1,
          `思路：看图数一数，${trees} 棵树之间有 ${trees - 1} 个间隔。棵数比间隔数多 1。`,
          '在图上数一数树与树之间的空。', [trees]);
      }
    }
  }),
  // 7 图形分一分
  (rng) => gen(rng, 8, (i) => {
    const pool = [
      ['把一个正方形 □ 沿对角线剪开，能得到几个三角形？', '2 个', ['1 个', '3 个', '4 个'], '思路：画一画 □ 里连一条对角线，上下各是一个三角形，一共 2 个。'],
      ['把一个长方形 ▭ 剪成大小一样的两半，每一半是什么形状？', '长方形（或三角形）', ['圆形', '正方形', '五角星'], '思路：沿中间剪是长方形，沿对角线剪是三角形。'],
      ['一个大三角形 △ 里画一条线（从顶点连到对边），能分成几个小三角形？', '2 个', ['1 个', '3 个', '4 个'], '思路：画一画，线把大三角形分成左右两个小三角形。'],
      ['把一张圆纸 ○ 对折再对折，打开后有几条折痕？', '2 条', ['1 条', '3 条', '4 条'], '思路：第一次对折 1 条，第二次对折又多 1 条，一共 2 条，交叉成十字。'],
      ['田字格里一共有几个小正方形？', '4 个', ['2 个', '5 个', '8 个'], '思路：田字格被分成上下左右 4 个小正方形（加上大正方形一共 5 个正方形）。'],
      ['把一根长纸条对折一次，再对折一次，打开后被分成了几段？', '4 段', ['2 段', '3 段', '8 段'], '思路：对折一次变 2 段，再对折每段又变 2 段，一共 4 段。'],
      ['2 个半圆合起来是什么图形？', '一个圆', ['一个正方形', '一个三角形', '一个长方形'], '思路：两个半圆拼在一起，正好是一个完整的圆 ○。'],
      ['用 4 根小棒围成一个正方形，再拿走 1 根，还剩几根？', '3 根', ['2 根', '4 根', '5 根'], '思路：4 − 1 = 3，还剩 3 根，围不成正方形了。'],
    ];
    const [p, a, w, e] = pool[i % pool.length];
    return tq(rng, p, a, w, e, '在纸上画一画、折一折想一想。');
  }),
  // 8 图形分一分：拼一拼
  (rng) => gen(rng, 8, (i) => {
    const pool = [
      ['4 个一样大的小正方形能拼成什么？', '一个大正方形', ['一个圆', '一个三角形', '拼不出'], '思路：2 个一排、排 2 排，拼成大正方形 🟦🟦 / 🟦🟦。'],
      ['2 个一样大的小正方形能拼成什么？', '长方形', ['大正方形', '圆形', '三角形'], '思路：两个小正方形并排拼，变成长长的长方形。'],
      ['2 个完全一样的三角形能拼成什么？', '平行四边形', ['圆形', '五角星', '拼不出'], '思路：把两个三角形边对边拼起来，可以拼成平行四边形。'],
      ['七巧板一共有几块？', '7 块', ['5 块', '6 块', '8 块'], '思路：七巧板有 5 个三角形、1 个正方形、1 个平行四边形，一共 7 块。'],
      ['用 3 根小棒能围成什么图形？', '三角形', ['正方形', '圆形', '长方形'], '思路：三角形有 3 条边，正好用 3 根小棒。'],
      ['用 6 根小棒摆 2 个分开的三角形，够不够？', '正好够', ['不够', '多 1 根', '多 2 根'], '思路：一个三角形用 3 根，2 个用 3 + 3 = 6 根，正好够。'],
      ['一个正方形剪掉一个角（沿直线剪），还剩几个角？', '5 个角', ['3 个角', '4 个角', '6 个角'], '思路：画一画。剪掉 1 个角，多出 2 个新角：4 − 1 + 2 = 5 个角。'],
      ['把一张长方形纸卷起来，能做成什么形状？', '圆柱（纸筒）', ['正方体', '球', '圆锥'], '思路：长方形纸卷起来，上下是圆口，就是圆柱形的纸筒 🥫。'],
    ];
    const [p, a, w, e] = pool[i % pool.length];
    return tq(rng, p, a, w, e, '动手拼一拼、画一画。');
  }),
  // 9 简单周期：颜色
  (rng) => gen(rng, 8, (i) => {
    const pat = pick([['🔴', '🔵'], ['🔴', '🔴', '🔵'], ['🟡', '🟢', '🟣']], rng);
    const nth = randInt(7, 12, rng);
    const ans = pat[(nth - 1) % pat.length];
    const shown = Array.from({ length: 6 }, (_, k) => pat[k % pat.length]).join(' ');
    return tq(rng, `按规律摆珠子：${shown} ……\n第 ${nth} 颗是什么颜色？`, ans,
      [...new Set([...pat, '⚫', '⚪'])].filter((x) => x !== ans).slice(0, 3),
      `思路：规律是 ${pat.join(' ')} 每 ${pat.length} 颗重复一次。一直往后数到第 ${nth} 颗，是 ${ans}。`,
      '先找出重复的一组，再往后数。');
  }),
  // 10 简单周期：图形
  (rng) => gen(rng, 8, (i) => {
    const pat = pick([['⭐', '🌙'], ['🍎', '🍐', '🍊'], ['△', '□', '□']], rng);
    const nth = randInt(7, 13, rng);
    const ans = pat[(nth - 1) % pat.length];
    const shown = Array.from({ length: 6 }, (_, k) => pat[k % pat.length]).join(' ');
    return tq(rng, `按规律排图形：${shown} ……\n第 ${nth} 个是什么？`, ans,
      [...new Set([...pat, '◇', '❤️'])].filter((x) => x !== ans).slice(0, 3),
      `思路：规律是 ${pat.join(' ')} 每 ${pat.length} 个重复一次。往后数到第 ${nth} 个，是 ${ans}。`,
      '先找出重复的一组，再往后数。');
  }),
  // 11 比多少进阶：多几少几
  (rng) => gen(rng, 8, (i) => {
    const a = randInt(6, 15, rng);
    const diff = randInt(2, 6, rng);
    const [p1, p2] = shuffle(NAMES, rng).slice(0, 2);
    if (i % 2 === 0) {
      return nq(rng, `${p1}有 ${a} 颗糖 🍬，${p2}比${p1}多 ${diff} 颗。${p2}有几颗？`, a + diff,
        `思路：画图比一比。${p2}的糖 = ${p1}的 ${a} 颗 + 多出的 ${diff} 颗 = ${a + diff} 颗。`,
        '“比……多”用加法。', [a - diff]);
    }
    return nq(rng, `${p1}有 ${a + diff} 颗糖 🍬，${p2}比${p1}少 ${diff} 颗。${p2}有几颗？`, a,
      `思路：画图比一比。${p2}的糖 = ${p1}的 ${a + diff} 颗 − 少的 ${diff} 颗 = ${a} 颗。`,
      '“比……少”用减法。', [a + diff * 2]);
  }),
  // 12 周期与排队综合
  (rng) => gen(rng, 8, (i) => {
    if (i % 2 === 0) {
      const pat = pick([['🐰', '🥕'], ['🌸', '🌼', '🌻']], rng);
      const nth = randInt(8, 14, rng);
      const ans = pat[(nth - 1) % pat.length];
      const shown = Array.from({ length: 6 }, (_, k) => pat[k % pat.length]).join(' ');
      return tq(rng, `按规律排：${shown} ……\n第 ${nth} 个是什么？`, ans,
        [...new Set([...pat, '🍀'])].filter((x) => x !== ans).slice(0, 3),
        `思路：每 ${pat.length} 个重复一次（${pat.join(' ')}），数到第 ${nth} 个是 ${ans}。`,
        '找出重复的一组再往后数。');
    }
    const front = randInt(3, 9, rng);
    const back = randInt(3, 9, rng);
    const who = pick(NAMES, rng);
    return nq(rng, `${who}排队，前面有 ${front} 人，后面有 ${back} 人，一共有几人？`, front + back + 1,
      `思路：画图 ${rep('🧍', front)} ${who} ${rep('🧍', back)}。前面 ${front} + 自己 1 + 后面 ${back} = ${front + back + 1} 人，别忘了自己！`,
      '别忘了算上他自己。', [front + back]);
  }),
];

// ---- 浅奥二年级（每关 8 题） ----------------------------------------------

const g2OlympiadMakers = [
  // 1 植树问题：两端都栽
  (rng) => gen(rng, 8, (i) => {
    const intervals = randInt(3, 9, rng);
    const gap = pick([2, 3, 5], rng);
    const length = intervals * gap;
    if (i % 2 === 0) {
      return nq(rng, `一条小路长 ${length} 米，每隔 ${gap} 米栽一棵树 🌳，两端都栽，一共栽几棵？`,
        intervals + 1,
        `思路：画图 ${Array.from({ length: intervals + 1 }, () => '🌳').join('─')}。先算间隔数：${length} ÷ ${gap} = ${intervals} 个间隔；两端都栽，棵数比间隔多 1：${intervals} + 1 = ${intervals + 1} 棵。`,
        '先算间隔数，两端都栽再加 1。', [intervals]);
    }
    const trees = intervals + 1;
    return nq(rng, `在一条小路的一边栽了 ${trees} 棵树 🌳（两端都栽），相邻两棵之间有几个间隔？`,
      intervals,
      `思路：画图 ${Array.from({ length: trees }, () => '🌳').join('─')} 数一数，${trees} 棵树之间有 ${trees} − 1 = ${intervals} 个间隔。`,
      '棵数减 1 就是间隔数。', [trees]);
  }),
  // 2 植树问题：一端栽/锯木头
  (rng) => gen(rng, 8, (i) => {
    switch (i % 3) {
      case 0: {
        const cuts = randInt(2, 6, rng);
        const per = pick([2, 3], rng);
        return nq(rng, `一根木头 🪵 锯成 ${cuts + 1} 段，每锯一次要 ${per} 分钟，一共要几分钟？`,
          cuts * per,
          `思路：画图 ━━✂️━━。锯成 ${cuts + 1} 段只要锯 ${cuts + 1} − 1 = ${cuts} 次，每次 ${per} 分钟，一共 ${cuts} × ${per} = ${cuts * per} 分钟。`,
          '段数减 1 才是锯的次数。', [(cuts + 1) * per]);
      }
      case 1: {
        const intervals = randInt(4, 9, rng);
        const gap = pick([2, 4, 5], rng);
        return nq(rng, `一条路长 ${intervals * gap} 米，每隔 ${gap} 米插一面小旗 🚩，一端插、另一端不插，一共插几面？`,
          intervals,
          `思路：先算间隔：${intervals * gap} ÷ ${gap} = ${intervals} 个间隔。一端插一端不插，旗数和间隔数一样多，是 ${intervals} 面。`,
          '一端栽时，棵数等于间隔数。', [intervals + 1]);
      }
      default: {
        const floors = randInt(3, 7, rng);
        const per = pick([1, 2], rng);
        return nq(rng, `${pick(NAMES, rng)}从 1 楼爬到 ${floors} 楼，每爬一层要 ${per} 分钟，一共要几分钟？`,
          (floors - 1) * per,
          `思路：画图数一数楼层之间的间隔。从 1 楼到 ${floors} 楼要爬 ${floors} − 1 = ${floors - 1} 层，每层 ${per} 分钟，一共 ${(floors - 1) * per} 分钟。`,
          '爬的层数比楼层数少 1。', [floors * per]);
      }
    }
  }),
  // 3 植树问题进阶：求路长
  (rng) => gen(rng, 8, (i) => {
    const trees = randInt(4, 10, rng);
    const gap = pick([2, 3, 4, 5], rng);
    if (i % 2 === 0) {
      return nq(rng, `路边栽了 ${trees} 棵树 🌳（两端都栽），每两棵之间相隔 ${gap} 米，这条路长几米？`,
        (trees - 1) * gap,
        `思路：画图 ${Array.from({ length: Math.min(trees, 6) }, () => '🌳').join('─')}。${trees} 棵树之间有 ${trees - 1} 个间隔，每个间隔 ${gap} 米，路长 ${trees - 1} × ${gap} = ${(trees - 1) * gap} 米。`,
        '先算间隔数，再乘每段长。', [trees * gap]);
    }
    const intervals = randInt(3, 8, rng);
    return nq(rng, `一排有 ${intervals + 1} 盏路灯 💡，每两盏之间相隔 ${gap} 米，第一盏到最后一盏相距几米？`,
      intervals * gap,
      `思路：${intervals + 1} 盏灯之间有 ${intervals} 个间隔，每个 ${gap} 米，一共 ${intervals} × ${gap} = ${intervals * gap} 米。`,
      '灯数减 1 是间隔数。', [(intervals + 1) * gap]);
  }),
  // 4 和差入门：求大数
  (rng) => gen(rng, 8, (i) => {
    const small = randInt(4, 20, rng);
    const diff = randInt(2, 12, rng) * 2; // 保证和差同奇偶
    const big = small + diff;
    const sum = big + small;
    const [p1, p2] = shuffle(NAMES, rng).slice(0, 2);
    return nq(rng, `${p1}和${p2}一共有 ${sum} 颗糖 🍬，${p1}比${p2}多 ${diff} 颗。${p1}有几颗？`, big,
      `思路：画线段图。${p2}：━━，${p1}：━━＋多出的 ${diff}。先把多出的 ${diff} 拿走，剩下 ${sum} − ${diff} = ${sum - diff}，两人一样多，每人 ${sum - diff} ÷ 2 = ${small} 颗；${p1}再加回 ${diff}，是 ${small} + ${diff} = ${big} 颗。`,
      '先拿走多出的部分，两人就一样多了。', [small, sum - diff]);
  }),
  // 5 和差入门：求小数
  (rng) => gen(rng, 8, (i) => {
    const small = randInt(4, 20, rng);
    const diff = randInt(2, 12, rng) * 2;
    const big = small + diff;
    const sum = big + small;
    const [p1, p2] = shuffle(NAMES, rng).slice(0, 2);
    return nq(rng, `两筐苹果 🍎 一共 ${sum} 个，大筐比小筐多 ${diff} 个。小筐有几个？`, small,
      `思路：画线段图。小筐：━━，大筐：━━＋${diff}。从总数里拿走多出的 ${diff} 个：${sum} − ${diff} = ${sum - diff}，两筐一样多，小筐是 ${sum - diff} ÷ 2 = ${small} 个。`,
      '先拿走多出的部分再平分。', [big, sum - diff]);
  }),
  // 6 和差进阶：年龄/身高差
  (rng) => gen(rng, 8, (i) => {
    const small = randInt(6, 15, rng);
    const diff = randInt(2, 10, rng) * 2;
    const big = small + diff;
    const sum = big + small;
    const [p1, p2] = shuffle(NAMES, rng).slice(0, 2);
    const askBig = i % 2 === 0;
    return nq(rng, `${p1}和${p2}的年龄和是 ${sum} 岁，${p1}比${p2}大 ${diff} 岁。${askBig ? p1 : p2}今年几岁？`,
      askBig ? big : small,
      `思路：画线段图。${p2}：━━，${p1}：━━＋${diff}。拿走多出的 ${diff} 岁：${sum} − ${diff} = ${sum - diff}，平分得 ${p2} ${(sum - diff) / 2} 岁，${p1} ${(sum - diff) / 2} + ${diff} = ${big} 岁。所以${askBig ? p1 : p2} ${askBig ? big : small} 岁。`,
      '先拿走相差的部分再平分。', [askBig ? small : big]);
  }),
  // 7 周期问题：第几个
  (rng) => gen(rng, 8, (i) => {
    const pat = pick([
      ['🔴', '🔵', '🟡'], ['⭐', '⭐', '🌙'], ['🍎', '🍐'],
      ['△', '□', '○', '□'], ['🌸', '🌼', '🌻', '🌼'],
    ], rng);
    const nth = randInt(15, 40, rng);
    const ans = pat[(nth - 1) % pat.length];
    const groups = Math.floor(nth / pat.length);
    const rem = nth % pat.length;
    const shown = Array.from({ length: pat.length * 2 }, (_, k) => pat[k % pat.length]).join(' ');
    return tq(rng, `按规律排：${shown} ……\n第 ${nth} 个是什么？`, ans,
      [...new Set([...pat, '🍀', '💜'])].filter((x) => x !== ans).slice(0, 3),
      `思路：每 ${pat.length} 个是一组（${pat.join(' ')}）。${nth} ÷ ${pat.length} = ${groups} 组${rem ? `还余 ${rem} 个，余 ${rem} 就看一组里的第 ${rem} 个` : '正好整除，看一组里的最后一个'}，是 ${ans}。`,
      '用除法算有几组、余几个。');
  }),
  // 8 周期问题：个数统计
  (rng) => gen(rng, 8, (i) => {
    const pat = pick([
      ['🔴', '🔵', '🔵'], ['⭐', '🌙', '⭐'], ['🍎', '🍎', '🍐', '🍊'],
    ], rng);
    const total = randInt(16, 30, rng);
    const target = pat[0];
    const perGroup = pat.filter((x) => x === target).length;
    const groups = Math.floor(total / pat.length);
    const rem = total % pat.length;
    const extra = pat.slice(0, rem).filter((x) => x === target).length;
    const ans = groups * perGroup + extra;
    const shown = Array.from({ length: pat.length * 2 }, (_, k) => pat[k % pat.length]).join(' ');
    return nq(rng, `按规律排 ${total} 个：${shown} ……\n其中 ${target} 一共有几个？`, ans,
      `思路：每 ${pat.length} 个一组，每组有 ${perGroup} 个 ${target}。${total} ÷ ${pat.length} = ${groups} 组余 ${rem} 个；${groups} 组里有 ${groups} × ${perGroup} = ${groups * perGroup} 个，余下的 ${rem} 个里有 ${extra} 个 ${target}，一共 ${ans} 个。`,
      '先分组，再看余下的部分。');
  }),
  // 9 周期问题进阶：星期
  (rng) => gen(rng, 8, (i) => {
    const days = ['星期一', '星期二', '星期三', '星期四', '星期五', '星期六', '星期日'];
    const start = randInt(0, 6, rng);
    const later = pick([7, 10, 14, 15, 20, 21, 25, 30], rng);
    const ans = days[(start + later) % 7];
    return tq(rng, `今天是${days[start]} 📅，再过 ${later} 天是星期几？`, ans,
      days.filter((d) => d !== ans).slice(0, 3),
      `思路：星期每 7 天重复一次。${later} ÷ 7 = ${Math.floor(later / 7)} 周余 ${later % 7} 天，从${days[start]}往后数 ${later % 7} 天，是${ans}。`,
      '7 天是一个周期，先除以 7 看余数。');
  }),
  // 10 鸡兔同笼画图法：求兔
  (rng) => gen(rng, 8, (i) => {
    const rabbits = randInt(1, 5, rng);
    const chickens = randInt(1, 6, rng);
    const heads = rabbits + chickens;
    const legs = rabbits * 4 + chickens * 2;
    return nq(rng, `笼子里有鸡 🐔 和兔 🐰 一共 ${heads} 只，一共有 ${legs} 条腿。兔有几只？`, rabbits,
      `思路（画图法）：先给每只动物画 2 条腿，一共画了 ${heads} × 2 = ${heads * 2} 条；还剩 ${legs} − ${heads * 2} = ${legs - heads * 2} 条腿没画。鸡的腿画完了，剩下的要添给兔，每只兔再添 2 条：${legs - heads * 2} ÷ 2 = ${rabbits}，所以兔有 ${rabbits} 只。`,
      '先每只画 2 条腿，剩下的添给兔。', [chickens]);
  }),
  // 11 鸡兔同笼画图法：求鸡
  (rng) => gen(rng, 8, (i) => {
    const rabbits = randInt(1, 5, rng);
    const chickens = randInt(1, 6, rng);
    const heads = rabbits + chickens;
    const legs = rabbits * 4 + chickens * 2;
    return nq(rng, `笼子里有鸡 🐔 和兔 🐰 一共 ${heads} 只，一共有 ${legs} 条腿。鸡有几只？`, chickens,
      `思路（画图法）：先给每只画 2 条腿，共 ${heads} × 2 = ${heads * 2} 条；还剩 ${legs} − ${heads * 2} = ${legs - heads * 2} 条，添给兔，每只添 2 条，兔有 ${legs - heads * 2} ÷ 2 = ${rabbits} 只；鸡就是 ${heads} − ${rabbits} = ${chickens} 只。`,
      '先求兔有几只，再用总数减。', [rabbits]);
  }),
  // 12 等量代换（一）
  (rng) => gen(rng, 8, (i) => {
    const rate = randInt(2, 5, rng);
    const count = randInt(2, 6, rng);
    const pairs = pick([
      ['🍎', '苹果', '🍊', '橘子'], ['🐘', '大象', '🐷', '小猪'], ['📚', '大书', '✏️', '铅笔'],
    ], rng);
    return nq(rng, `1 个${pairs[1]} ${pairs[0]} 的重量等于 ${rate} 个${pairs[3]} ${pairs[2]}。${count} 个${pairs[1]}的重量等于几个${pairs[3]}？`,
      rate * count,
      `思路：把每个${pairs[1]}都换成 ${rate} 个${pairs[3]}：${pairs[0]} = ${rep(pairs[2], rate)}。${count} 个${pairs[1]}就是 ${count} 个 ${rate}：${count} × ${rate} = ${rate * count} 个${pairs[3]}。`,
      '把大的一样一样换成小的。', [rate + count]);
  }),
  // 13 等量代换（二）：求单个重量
  (rng) => gen(rng, 8, (i) => {
    const each = randInt(2, 9, rng);
    const count = randInt(2, 5, rng);
    const total = each * count;
    if (i % 2 === 0) {
      return nq(rng, `${count} 个一样重的苹果 🍎 一共重 ${total} 千克（假设），1 个苹果重几千克？`, each,
        `思路：${count} 个一样重，把 ${total} 千克平均分成 ${count} 份：${total} ÷ ${count} = ${each} 千克。`,
        '一样重就平均分。');
    }
    const rate = randInt(2, 4, rng);
    return nq(rng, `1 只小狗 🐶 的重量等于 ${rate} 只小猫 🐱，1 只小猫重 ${each} 千克，1 只小狗重几千克？`,
      rate * each,
      `思路：把小狗换成 ${rate} 只小猫：🐶 = ${rep('🐱', rate)}，每只 ${each} 千克，一共 ${rate} × ${each} = ${rate * each} 千克。`,
      '把小狗换成几只小猫再算。', [rate + each]);
  }),
  // 14 巧算凑整：加法
  (rng) => gen(rng, 8, (i) => {
    switch (i % 3) {
      case 0: {
        const a = randInt(21, 89, rng);
        const b = 100 - a;
        const c = randInt(12, 60, rng);
        return nq(rng, `巧算：${a} + ${c} + ${b} = ？`, 100 + c,
          `思路：找能凑成整百的两个数。${a} + ${b} = 100，先算它们，再加 ${c}：100 + ${c} = ${100 + c}。`,
          '先找凑成 100 的一对。');
      }
      case 1: {
        const a = pick([98, 99, 97, 96, 95], rng);
        const b = randInt(23, 78, rng);
        const need = 100 - a;
        return nq(rng, `巧算：${a} + ${b} = ？`, a + b,
          `思路：${a} 接近 100，先看成 100：100 + ${b} = ${100 + b}，多加了 ${need}，再减回去：${100 + b} − ${need} = ${a + b}。`,
          '接近整百的数先看成整百。', [100 + b]);
      }
      default: {
        const a = randInt(15, 45, rng);
        const b = 50 - a;
        const c = randInt(11, 40, rng);
        return nq(rng, `巧算：${a} + ${b} + ${c} = ？`, 50 + c,
          `思路：${a} + ${b} = 50，正好凑成整十数，先算它们：50 + ${c} = ${50 + c}。`,
          '先找凑成整十的一对。');
      }
    }
  }),
  // 15 巧算凑整：减法与连加
  (rng) => gen(rng, 8, (i) => {
    switch (i % 3) {
      case 0: {
        const b = pick([98, 99, 97, 96], rng);
        const a = b + randInt(30, 90, rng);
        const need = 100 - b;
        return nq(rng, `巧算：${a} − ${b} = ？`, a - b,
          `思路：${b} 接近 100，先减 100：${a} − 100 = ${a - 100}；多减了 ${need}，要加回来：${a - 100} + ${need} = ${a - b}。`,
          '多减了要加回来。', [a - 100]);
      }
      case 1: {
        const a = randInt(21, 68, rng);
        const b = randInt(11, 40, rng);
        const c = 100 - a;
        return nq(rng, `巧算：${a} + ${b} + ${c} = ？`, 100 + b,
          `思路：交换位置先凑整百：${a} + ${c} = 100，再加 ${b} 得 ${100 + b}。`,
          '先找凑成 100 的一对。');
      }
      default: {
        const a = pick([25, 50, 75], rng);
        const b = 100 - a;
        const c = randInt(13, 57, rng);
        return nq(rng, `巧算：${c} + ${a} + ${b} = ？`, 100 + c,
          `思路：${a} + ${b} = 100 是好朋友数，先算它们：100 + ${c} = ${100 + c}。`,
          '记住好朋友数：25 和 75、50 和 50。');
      }
    }
  }),
  // 16 浅奥综合挑战
  (rng) => gen(rng, 8, (i) => {
    switch (i % 4) {
      case 0: {
        const intervals = randInt(4, 8, rng);
        const gap = pick([3, 5], rng);
        return nq(rng, `一条路长 ${intervals * gap} 米，每隔 ${gap} 米栽一棵树 🌳，两端都栽，一共栽几棵？`,
          intervals + 1,
          `思路：间隔数 = ${intervals * gap} ÷ ${gap} = ${intervals}，两端都栽，棵数 = 间隔数 + 1 = ${intervals + 1} 棵。🌳─🌳─🌳`,
          '先算间隔，两端都栽加 1。', [intervals]);
      }
      case 1: {
        const small = randInt(5, 18, rng);
        const diff = randInt(2, 8, rng) * 2;
        const sum = small * 2 + diff;
        return nq(rng, `甲、乙两数之和是 ${sum}，甲比乙多 ${diff}。甲是几？`, small + diff,
          `思路：画线段图，拿走甲多出的 ${diff}：${sum} − ${diff} = ${sum - diff}，平分得乙 ${small}，甲 = ${small} + ${diff} = ${small + diff}。`,
          '先拿走多出的部分。', [small]);
      }
      case 2: {
        const pat = ['🔴', '🟡', '🔵'];
        const nth = randInt(16, 35, rng);
        const ans = pat[(nth - 1) % 3];
        return tq(rng, `按 🔴 🟡 🔵 🔴 🟡 🔵 …… 的规律排，第 ${nth} 个是什么颜色？`, ans,
          pat.filter((x) => x !== ans),
          `思路：每 3 个一组。${nth} ÷ 3 = ${Math.floor(nth / 3)} 组余 ${nth % 3} 个，${nth % 3 === 0 ? '正好整除，看一组最后一个' : `看一组里的第 ${nth % 3} 个`}，是 ${ans}。`,
          '用除法看余数。');
      }
      default: {
        const rabbits = randInt(1, 4, rng);
        const chickens = randInt(2, 5, rng);
        const heads = rabbits + chickens;
        const legs = rabbits * 4 + chickens * 2;
        return nq(rng, `鸡 🐔 兔 🐰 同笼，一共 ${heads} 只、${legs} 条腿。兔有几只？`, rabbits,
          `思路（画图法）：每只先画 2 条腿，共 ${heads * 2} 条；剩下 ${legs - heads * 2} 条添给兔，每只添 2 条，兔有 ${legs - heads * 2} ÷ 2 = ${rabbits} 只。`,
          '先每只画 2 条腿。', [chickens]);
      }
    }
  }),
];

const G1_OLYMPIAD_TITLES = [
  ['计数', '数数计数'], ['计数', '数图形个数'], ['比较', '比多少'],
  ['排队问题', '排队问题（一）'], ['排队问题', '排队问题（二）'], ['间隔问题', '间隔入门'],
  ['图形', '图形分一分（一）'], ['图形', '图形分一分（二）'],
  ['周期问题', '简单周期（一）'], ['周期问题', '简单周期（二）'],
  ['比较', '多几少几'], ['综合', '浅奥综合'],
];
const G2_OLYMPIAD_TITLES = [
  ['植树问题', '植树问题（一）'], ['植树问题', '植树问题（二）'], ['植树问题', '植树问题（三）'],
  ['和差问题', '和差问题（一）'], ['和差问题', '和差问题（二）'], ['和差问题', '和差问题（三）'],
  ['周期问题', '周期问题（一）'], ['周期问题', '周期问题（二）'], ['周期问题', '周期问题（三）'],
  ['鸡兔同笼', '鸡兔同笼（一）'], ['鸡兔同笼', '鸡兔同笼（二）'],
  ['等量代换', '等量代换（一）'], ['等量代换', '等量代换（二）'],
  ['巧算', '巧算凑整（一）'], ['巧算', '巧算凑整（二）'],
  ['综合', '浅奥综合挑战'],
];

export const OLYMPIAD_NODES = [
  ...G1_OLYMPIAD_TITLES.map(([section, title], i) =>
    node(`g1-olympiad-${String(i + 1).padStart(2, '0')}`, 1, 'olympiad', section, title, g1OlympiadMakers[i])),
  ...G2_OLYMPIAD_TITLES.map(([section, title], i) =>
    node(`g2-olympiad-${String(i + 1).padStart(2, '0')}`, 2, 'olympiad', section, title, g2OlympiadMakers[i])),
];
