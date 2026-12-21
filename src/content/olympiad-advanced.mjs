// 四至六年级「奥数进阶」：每年级 12 个节点，接在原浅奥路线末尾独立成段。
// 题目全部原创、参数由答案反推构造，保证整数解、答案唯一；每题带完整讲解与提示。
// 节点带 advanced 标记：不参与宝箱分配，原有宝箱与动物卡绑定不变。
import { node, q, pick, randInt } from "./util.mjs";

const pad2 = (n) => String(n).padStart(2, "0");
const fmt = (x) => (Number.isInteger(x) ? String(x) : String(Math.round(x * 100) / 100));

// 数字题：干扰项取常见错法 + 邻近数，自动去重。
function nq(rng, prompt, answer, explain, hint, extraWrong = []) {
  const step = Math.abs(answer) >= 1000 ? 100 : Math.abs(answer) >= 100 ? 10 : 1;
  const wrong = [...extraWrong, answer + step, answer - step, answer + 2 * step, answer + 1, answer - 1]
    .filter((w) => typeof w === "number" && w >= 0 && w !== answer)
    .map(fmt);
  return q(prompt, fmt(answer), wrong, explain, { rng, hint });
}
function tq(rng, prompt, answer, wrongs, explain, hint) {
  return q(prompt, answer, wrongs, explain, { rng, hint });
}
// 反复生成收集 10 道题干不重复的题。
function gen(rng, make) {
  const out = [];
  const seen = new Set();
  for (let t = 0; out.length < 10 && t < 400; t += 1) {
    const item = make();
    if (!item || seen.has(item.prompt)) continue;
    seen.add(item.prompt);
    out.push(item);
  }
  return out;
}
const adv = (grade, num, title, make) => {
  const n = node(`g${grade}-olympiad-adv-${pad2(num)}`, grade, "olympiad", "奥数进阶", `进阶·${title}`,
    (rng) => gen(rng, () => make(rng)));
  n.advanced = true;
  return n;
};
const NAMES = ["小明", "小红", "小华", "小丽", "乐乐", "朵朵", "子轩", "雨桐"];
const name = (rng) => pick(NAMES, rng);

/* ================= 四年级 ================= */
const G4 = [
  adv(4, 1, "鸡兔同笼", (rng) => {
    const rabbits = randInt(3, 15, rng), chickens = randInt(4, 18, rng);
    const heads = rabbits + chickens, feet = rabbits * 4 + chickens * 2;
    const askRabbit = rng() < 0.5;
    return nq(rng,
      `鸡和兔关在同一个笼子里，一共有 ${heads} 个头、${feet} 只脚。${askRabbit ? "兔" : "鸡"}有多少只？`,
      askRabbit ? rabbits : chickens,
      `假设全是鸡，脚有 ${heads}×2=${heads * 2} 只，比实际少 ${feet - heads * 2} 只；每把一只鸡换成兔多 2 只脚，兔有 (${feet}−${heads * 2})÷2=${rabbits} 只，鸡有 ${heads}−${rabbits}=${chickens} 只。`,
      "先假设全是鸡，看脚少了多少。", [askRabbit ? chickens : rabbits]);
  }),
  adv(4, 2, "盈亏问题", (rng) => {
    const kids = randInt(5, 12, rng), each1 = randInt(3, 6, rng), each2 = each1 + randInt(1, 3, rng);
    const surplus = randInt(2, 9, rng);
    const total = kids * each1 + surplus;
    const shortage = kids * each2 - total;
    if (shortage <= 0) return null;
    return nq(rng,
      `老师给小朋友分糖：每人分 ${each1} 颗，还剩 ${surplus} 颗；每人分 ${each2} 颗，还差 ${shortage} 颗。一共有多少个小朋友？`,
      kids,
      `两种分法相差 ${surplus}+${shortage}=${surplus + shortage} 颗，每人相差 ${each2}−${each1}=${each2 - each1} 颗，小朋友有 (${surplus}+${shortage})÷(${each2}−${each1})=${kids} 个。`,
      "把「剩」和「差」加起来，再除以每人相差的颗数。", [total]);
  }),
  adv(4, 3, "等差数列", (rng) => {
    const a1 = randInt(2, 15, rng), d = randInt(2, 9, rng), n = randInt(8, 20, rng);
    const an = a1 + (n - 1) * d;
    if (rng() < 0.5) {
      return nq(rng, `数列 ${a1}，${a1 + d}，${a1 + 2 * d}，${a1 + 3 * d}，…… 第 ${n} 个数是多少？`, an,
        `相邻两数相差 ${d}，第 ${n} 个数 = ${a1}+(${n}−1)×${d}=${an}。`, "先找相邻两数的差。", [a1 + n * d]);
    }
    const sum = ((a1 + an) * n) / 2;
    return nq(rng, `等差数列的首项是 ${a1}，末项是 ${an}，一共有 ${n} 项。这 ${n} 项的和是多少？`, sum,
      `等差数列求和 =（首项+末项）×项数÷2 = (${a1}+${an})×${n}÷2=${sum}。`, "用（首项＋末项）×项数÷2。", [(a1 + an) * n]);
  }),
  adv(4, 4, "植树问题进阶", (rng) => {
    const gap = pick([4, 5, 6, 8, 10], rng), trees = randInt(8, 25, rng);
    const kind = randInt(0, 2, rng);
    if (kind === 0) { // 环形
      const len = trees * gap;
      return nq(rng, `圆形花坛的周长是 ${len} 米，每隔 ${gap} 米栽一棵树，一共栽多少棵？`, trees,
        `环形植树棵数 = 周长÷间隔 = ${len}÷${gap}=${trees} 棵（首尾相接，不多不少）。`, "环形没有两端，棵数等于间隔数。", [trees + 1, trees - 1]);
    }
    if (kind === 1) { // 两端不栽
      const len = (trees + 1) * gap;
      return nq(rng, `两座楼之间相距 ${len} 米，每隔 ${gap} 米栽一棵树（两端都不栽），一共栽多少棵？`, trees,
        `间隔数 = ${len}÷${gap}=${trees + 1} 个，两端不栽时棵数 = 间隔数−1 = ${trees} 棵。`, "先数间隔，再想棵数比间隔少几。", [trees + 1, trees + 2]);
    }
    const len = (trees - 1) * gap; // 两端都栽
    return nq(rng, `一条小路长 ${len} 米，在路的一边每隔 ${gap} 米栽一棵树（两端都栽），一共栽多少棵？`, trees,
      `间隔数 = ${len}÷${gap}=${trees - 1} 个，两端都栽时棵数 = 间隔数+1 = ${trees} 棵。`, "先数间隔，再想棵数比间隔多几。", [trees - 1]);
  }),
  adv(4, 5, "巧算", (rng) => {
    const kind = randInt(0, 2, rng);
    if (kind === 0) {
      const a = randInt(12, 89, rng), b = 100 - a, c = randInt(15, 96, rng);
      return nq(rng, `巧算：${a} + ${c} + ${b} = ？`, 100 + c,
        `先凑整：${a}+${b}=100，再加 ${c}，得 ${100 + c}。`, "找能凑成整百的两个数。", [a + c + b - 10]);
    }
    if (kind === 1) {
      const a = pick([25, 125, 50], rng), b = a === 125 ? 8 : 4, c = randInt(3, 19, rng);
      return nq(rng, `巧算：${a} × ${c} × ${b} = ？`, a * b * c,
        `先算 ${a}×${b}=${a * b}，再乘 ${c}，得 ${a * b * c}。`, "25 和 4、125 和 8 是好朋友。", [a * c + b]);
    }
    const a = randInt(11, 49, rng);
    return nq(rng, `巧算：${a} × 99 + ${a} = ？`, a * 100,
      `${a}×99+${a} = ${a}×(99+1) = ${a}×100 = ${a * 100}。`, "把后面的数看成 ×1，用乘法分配律。", [a * 99]);
  }),
  adv(4, 6, "和差问题", (rng) => {
    const small = randInt(12, 60, rng), diff = randInt(4, 30, rng) * 2;
    const big = small + diff, sum = big + small;
    const askBig = rng() < 0.5;
    return nq(rng,
      `${name(rng)}和同桌一共有 ${sum} 张贴纸，${name(rng)}比同桌多 ${diff} 张。${askBig ? "多的那个人" : "少的那个人"}有多少张？`,
      askBig ? big : small,
      `大数 =（和+差）÷2 = (${sum}+${diff})÷2=${big}；小数 =（和−差）÷2 = (${sum}−${diff})÷2=${small}。`,
      "大数＝（和＋差）÷2，小数＝（和－差）÷2。", [askBig ? small : big]);
  }),
  adv(4, 7, "和倍问题", (rng) => {
    const small = randInt(6, 40, rng), times = randInt(2, 6, rng);
    const big = small * times, sum = big + small;
    return nq(rng,
      `果园里苹果树和梨树一共 ${sum} 棵，苹果树的棵数是梨树的 ${times} 倍。梨树有多少棵？`, small,
      `把梨树看作 1 份，苹果树 ${times} 份，一共 ${times + 1} 份，梨树 = ${sum}÷${times + 1}=${small} 棵。`,
      "先想一共是几份。", [big]);
  }),
  adv(4, 8, "差倍问题", (rng) => {
    const small = randInt(5, 35, rng), times = randInt(2, 7, rng);
    const big = small * times, diff = big - small;
    return nq(rng,
      `哥哥的零花钱是弟弟的 ${times} 倍，哥哥比弟弟多 ${diff} 元。弟弟有多少元？`, small,
      `弟弟 1 份、哥哥 ${times} 份，相差 ${times - 1} 份对应 ${diff} 元，弟弟 = ${diff}÷${times - 1}=${small} 元。`,
      "相差的份数对应相差的钱数。", [big]);
  }),
  adv(4, 9, "年龄问题", (rng) => {
    const child = randInt(6, 12, rng), diff = randInt(24, 32, rng);
    const parent = child + diff, years = randInt(3, 15, rng);
    if (rng() < 0.5) {
      return nq(rng, `妈妈今年 ${parent} 岁，孩子今年 ${child} 岁。${years} 年后，妈妈比孩子大多少岁？`, diff,
        `年龄差永远不变：${parent}−${child}=${diff} 岁，${years} 年后还是大 ${diff} 岁。`, "年龄差不随时间改变。", [diff + years, diff - years]);
    }
    const times = pick([2, 3, 4], rng);
    const c2 = diff / (times - 1);
    if (!Number.isInteger(c2)) return null;
    const wait = c2 - child;
    if (wait <= 0) return null;
    return nq(rng, `妈妈今年 ${parent} 岁，孩子今年 ${child} 岁。再过多少年，妈妈的年龄正好是孩子的 ${times} 倍？`, wait,
      `年龄差 ${diff} 岁不变。那时孩子 = ${diff}÷(${times}−1)=${c2} 岁，还要过 ${c2}−${child}=${wait} 年。`,
      "先抓住不变的年龄差。", [c2]);
  }),
  adv(4, 10, "周期问题", (rng) => {
    const colors = ["红", "黄", "蓝", "绿", "紫"];
    const period = randInt(3, 5, rng);
    const seq = colors.slice(0, period);
    const n = randInt(20, 80, rng);
    const ans = seq[(n - 1) % period];
    return tq(rng,
      `彩旗按「${seq.join("、")}」的顺序重复排列，第 ${n} 面彩旗是什么颜色？`, ans,
      colors.filter((c) => c !== ans),
      `每 ${period} 面一个周期，${n}÷${period} 的余数是 ${n % period}，${n % period === 0 ? `正好排完整周期，是周期最后一面「${ans}」` : `对应周期里的第 ${n % period} 面「${ans}」`}。`,
      "先看一个周期有几面，再算余数。");
  }),
  adv(4, 11, "方阵问题", (rng) => {
    const side = randInt(5, 15, rng);
    if (rng() < 0.5) {
      return nq(rng, `同学们排成一个实心方阵，每边站 ${side} 人。这个方阵一共有多少人？`, side * side,
        `实心方阵总人数 = 每边人数×每边人数 = ${side}×${side}=${side * side} 人。`, "方阵每行人数和行数相等。", [side * 4]);
    }
    const outer = side * 4 - 4;
    return nq(rng, `一个空心方阵最外层每边站 ${side} 人，最外层一共有多少人？`, outer,
      `最外层人数 = 每边人数×4 − 4（四个角不能重复数）= ${side}×4−4=${outer} 人。`,
      "四个角的人被数了两次，要减掉。", [side * 4]);
  }),
  adv(4, 12, "还原问题", (rng) => {
    const start = randInt(10, 60, rng), a = randInt(3, 20, rng), b = randInt(2, 15, rng);
    const end = (start + a) * 2 - b;
    return nq(rng,
      `一个数先加上 ${a}，再乘 2，最后减去 ${b}，结果是 ${end}。这个数原来是多少？`, start,
      `倒着算：(${end}+${b})÷2−${a} = ${(end + b) / 2}−${a} = ${start}。`,
      "从结果出发，把运算倒过来。", [end - a]);
  }),
];

/* ================= 五年级 ================= */
const G5 = [
  adv(5, 1, "相遇问题", (rng) => {
    const v1 = randInt(40, 90, rng), v2 = randInt(30, 80, rng), t = randInt(2, 6, rng);
    const dist = (v1 + v2) * t;
    if (rng() < 0.5) {
      return nq(rng, `甲、乙两车从相距 ${dist} 千米的两地同时出发相向而行，甲车每小时行 ${v1} 千米，乙车每小时行 ${v2} 千米。几小时后两车相遇？`, t,
        `相遇时间 = 总路程÷速度和 = ${dist}÷(${v1}+${v2})=${t} 小时。`, "相向而行用速度和。", [Math.round(dist / Math.abs(v1 - v2)) || t + 1]);
    }
    return nq(rng, `甲、乙两车同时从两地相向而行，甲车每小时行 ${v1} 千米，乙车每小时行 ${v2} 千米，${t} 小时后相遇。两地相距多少千米？`, dist,
      `两地距离 = 速度和×时间 = (${v1}+${v2})×${t}=${dist} 千米。`, "先求速度和。", [(v1 + v2) * (t + 1)]);
  }),
  adv(5, 2, "追及问题", (rng) => {
    const slow = randInt(30, 60, rng), diffV = randInt(10, 40, rng), fast = slow + diffV;
    const t = randInt(2, 7, rng), gap = diffV * t;
    return nq(rng,
      `一辆慢车以每小时 ${slow} 千米的速度行驶，一辆快车以每小时 ${fast} 千米的速度在后面追赶，两车相距 ${gap} 千米。快车几小时能追上慢车？`, t,
      `追及时间 = 路程差÷速度差 = ${gap}÷(${fast}−${slow})=${t} 小时。`, "同向追赶用速度差。", [Math.round(gap / (fast + slow)) || t + 1]);
  }),
  adv(5, 3, "牛吃草", (rng) => {
    // 草每天匀速生长：设原有草量 G、每天长 g；a 头牛 x 天吃完，b 头牛 y 天吃完
    const g = randInt(1, 4, rng), G = randInt(20, 60, rng);
    const cows1 = g + randInt(4, 10, rng);
    const days1 = G / (cows1 - g);
    if (!Number.isInteger(days1)) return null;
    const days2 = randInt(2, 12, rng);
    const cows2 = g + G / days2;
    if (!Number.isInteger(cows2) || cows2 === cows1) return null;
    return nq(rng,
      `一片草地上的草每天匀速生长。${cows1} 头牛 ${days1} 天能把草吃完，${cows2} 头牛几天能把草吃完？（每头牛每天吃的草量相同）`, days2,
      `设每头牛每天吃 1 份。草每天长 ${g} 份，原有草 ${G} 份：${cows1} 头牛每天净吃 ${cows1}−${g}=${cows1 - g} 份，${G}÷${cows1 - g}=${days1} 天；${cows2} 头牛每天净吃 ${cows2}−${g}=${cows2 - g} 份，${G}÷${cows2 - g}=${days2} 天。`,
      "关键是求出草每天长多少、原来有多少。", [days1]);
  }),
  adv(5, 4, "抽屉原理", (rng) => {
    const kinds = randInt(3, 6, rng), per = randInt(2, 5, rng);
    const need = kinds * (per - 1) + 1;
    const items = pick(["袜子", "手套", "积木", "卡片"], rng);
    return nq(rng,
      `盒子里有 ${kinds} 种颜色的${items}（每种都足够多）。闭着眼睛摸，至少摸出多少个，才能保证其中有 ${per} 个颜色相同？`, need,
      `最不利的情况是每种颜色都摸到 ${per - 1} 个，共 ${kinds}×${per - 1}=${kinds * (per - 1)} 个，再多摸 1 个就必然有一种颜色达到 ${per} 个，所以至少摸 ${need} 个。`,
      "想最倒霉的情况，再加 1。", [kinds * per, kinds + per]);
  }),
  adv(5, 5, "容斥原理", (rng) => {
    const both = randInt(3, 12, rng), onlyA = randInt(5, 20, rng), onlyB = randInt(5, 20, rng);
    const a = onlyA + both, b = onlyB + both, total = onlyA + onlyB + both;
    return nq(rng,
      `一个班有 ${total} 名同学，每人至少参加一个兴趣组。参加美术组的有 ${a} 人，参加音乐组的有 ${b} 人。两个组都参加的有多少人？`, both,
      `${a}+${b}=${a + b} 人次，比全班 ${total} 人多 ${a + b - total}，多出来的就是两个组都参加、被数了两次的人，共 ${both} 人。`,
      "两个组人数相加，多出全班人数的部分就是重叠的。", [a + b - total + 1]);
  }),
  adv(5, 6, "分解质因数", (rng) => {
    const primes = [2, 3, 5, 7, 11];
    const p = pick(primes, rng), e1 = randInt(1, 3, rng);
    let qv = pick(primes, rng); if (qv === p) qv = p === 2 ? 3 : 2;
    const e2 = randInt(1, 2, rng);
    const n = (p ** e1) * (qv ** e2);
    if (n > 500) return null;
    const divisors = (e1 + 1) * (e2 + 1);
    return nq(rng, `${n} 一共有多少个因数？（包括 1 和它本身）`, divisors,
      `${n} = ${p}^${e1} × ${qv}^${e2}，因数个数 = (${e1}+1)×(${e2}+1)=${divisors} 个。`,
      "先分解质因数，指数各加 1 再相乘。", [e1 * e2 + 2]);
  }),
  adv(5, 7, "公因数与公倍数", (rng) => {
    const g = pick([6, 8, 12, 15, 18], rng);
    const a = g * pick([2, 3, 4, 5], rng), b = g * pick([3, 4, 5, 7], rng);
    if (a === b) return null;
    const gcd = (x, y) => (y === 0 ? x : gcd(y, x % y));
    const gg = gcd(a, b), lcm = (a * b) / gg;
    if (rng() < 0.5) {
      return nq(rng, `把 ${a} 个苹果和 ${b} 个梨平均分给小朋友，每人分到的苹果一样多、梨也一样多，最多能分给多少个小朋友？`, gg,
        `人数必须是 ${a} 和 ${b} 的公因数，最多取最大公因数 ${gg}。`, "求最大公因数。", [lcm]);
    }
    return nq(rng, `两路公交车同时发车后，甲路每 ${a} 分钟发一班，乙路每 ${b} 分钟发一班。至少再过多少分钟，两路车又同时发车？`, lcm,
      `求 ${a} 和 ${b} 的最小公倍数，是 ${lcm}，所以至少再过 ${lcm} 分钟。`, "求最小公倍数。", [gg, a + b]);
  }),
  adv(5, 8, "平均数进阶", (rng) => {
    const count = randInt(4, 8, rng), avg = randInt(70, 95, rng);
    const target = avg + randInt(1, 5, rng);
    const need = target * (count + 1) - avg * count;
    if (need > 100 || need < 0) return null;
    return nq(rng,
      `${name(rng)}前 ${count} 次测验的平均分是 ${avg} 分，要使 ${count + 1} 次测验的平均分达到 ${target} 分，下一次至少要考多少分？`, need,
      `${count + 1} 次总分要达到 ${target}×${count + 1}=${target * (count + 1)} 分，前 ${count} 次总分 ${avg}×${count}=${avg * count} 分，下一次至少 ${target * (count + 1)}−${avg * count}=${need} 分。`,
      "先算需要的总分，再减已有的总分。", [target]);
  }),
  adv(5, 9, "租船问题", (rng) => {
    const people = randInt(20, 45, rng);
    const bigCap = 6, smallCap = 4, bigPrice = 30, smallPrice = 24;
    let best = null;
    for (let big = 0; big <= Math.ceil(people / bigCap); big += 1) {
      const rest = Math.max(0, people - big * bigCap);
      const small = Math.ceil(rest / smallCap);
      const cost = big * bigPrice + small * smallPrice;
      if (!best || cost < best.cost) best = { big, small, cost };
    }
    return nq(rng,
      `${people} 名同学去划船。大船限乘 ${bigCap} 人，每条 ${bigPrice} 元；小船限乘 ${smallCap} 人，每条 ${smallPrice} 元。怎样租船最省钱？最少要花多少元？`, best.cost,
      `大船每人 ${bigPrice}÷${bigCap}=5 元，小船每人 ${smallPrice}÷${smallCap}=6 元，尽量多租大船且不空座：租大船 ${best.big} 条、小船 ${best.small} 条，共 ${best.big}×${bigPrice}+${best.small}×${smallPrice}=${best.cost} 元。`,
      "先比每人多少钱，再尽量不空座。", [Math.ceil(people / smallCap) * smallPrice]);
  }),
  adv(5, 10, "盈亏进阶", (rng) => {
    const people = randInt(6, 15, rng), each1 = randInt(4, 8, rng);
    const surplus = randInt(3, 12, rng), total = people * each1 + surplus;
    const each2 = each1 + 2, shortage = people * each2 - total;
    if (shortage <= 0) return null;
    return nq(rng,
      `把一堆练习本分给同学：每人分 ${each1} 本，还剩 ${surplus} 本；每人分 ${each2} 本，还差 ${shortage} 本。这堆练习本一共有多少本？`, total,
      `人数 = (${surplus}+${shortage})÷(${each2}−${each1})=${people} 人，练习本 = ${people}×${each1}+${surplus}=${total} 本。`,
      "先求人数，再求总数。", [people]);
  }),
  adv(5, 11, "锯木与爬楼", (rng) => {
    if (rng() < 0.5) {
      const pieces = randInt(4, 10, rng), per = randInt(2, 6, rng);
      return nq(rng, `把一根木头锯成 ${pieces} 段，每锯一次用 ${per} 分钟。一共要用多少分钟？`, (pieces - 1) * per,
        `锯成 ${pieces} 段只需要锯 ${pieces - 1} 次，用时 (${pieces}−1)×${per}=${(pieces - 1) * per} 分钟。`,
        "段数比锯的次数多 1。", [pieces * per]);
    }
    const floor1 = randInt(3, 5, rng), time1 = (floor1 - 1) * pick([20, 30, 40], rng);
    const per = time1 / (floor1 - 1), floor2 = floor1 + randInt(2, 6, rng);
    return nq(rng, `${name(rng)}从 1 楼爬到 ${floor1} 楼用了 ${time1} 秒（速度不变）。照这样，从 1 楼爬到 ${floor2} 楼要用多少秒？`, (floor2 - 1) * per,
      `1 楼到 ${floor1} 楼爬了 ${floor1 - 1} 层，每层 ${time1}÷${floor1 - 1}=${per} 秒；到 ${floor2} 楼爬 ${floor2 - 1} 层，用时 ${floor2 - 1}×${per}=${(floor2 - 1) * per} 秒。`,
      "爬的层数 = 楼层数 − 1。", [floor2 * per]);
  }),
  adv(5, 12, "假设法推理", (rng) => {
    const total = randInt(8, 20, rng), big = randInt(3, total - 3, rng), small = total - big;
    const score = big * 5 + small * 2;
    return nq(rng,
      `一次投篮比赛，投进大圈得 5 分，投进小圈得 2 分。${name(rng)}一共投进 ${total} 个球，得了 ${score} 分。他投进大圈多少个？`, big,
      `假设全是小圈，得 ${total}×2=${total * 2} 分，比实际少 ${score - total * 2} 分；每个大圈比小圈多 3 分，大圈有 (${score}−${total * 2})÷3=${big} 个。`,
      "和鸡兔同笼一个道理：先假设全是小圈。", [small]);
  }),
];

/* ================= 六年级 ================= */
const G6 = [
  adv(6, 1, "比例行程", (rng) => {
    const v1 = pick([40, 50, 60, 80], rng), v2 = pick([30, 40, 60, 90], rng);
    if (v1 === v2) return null;
    const t = randInt(2, 6, rng), dist = (v1 + v2) * t;
    const meetFromA = v1 * t;
    return nq(rng,
      `甲、乙两车从相距 ${dist} 千米的两地同时相向出发，甲车每小时行 ${v1} 千米，乙车每小时行 ${v2} 千米。相遇时甲车行了多少千米？`, meetFromA,
      `相遇时间 = ${dist}÷(${v1}+${v2})=${t} 小时，甲车行了 ${v1}×${t}=${meetFromA} 千米。两车路程之比等于速度之比 ${v1}:${v2}。`,
      "先求相遇时间，或按速度比分配路程。", [v2 * t]);
  }),
  adv(6, 2, "工程问题", (rng) => {
    const pairs = [[10, 15], [12, 12], [20, 30], [6, 12], [15, 10], [8, 24], [9, 18], [20, 20],
      [4, 12], [5, 20], [6, 6], [8, 8], [10, 10], [12, 24], [14, 14], [16, 16], [18, 9], [30, 15]];
    const [a, b] = pick(pairs, rng);
    const together = 1 / (1 / a + 1 / b);
    if (!Number.isInteger(together)) return null;
    const job = pick(["一项工程", "修一条路", "打一份稿件", "组装一批零件"], rng);
    const kind = randInt(0, 2, rng);
    if (kind === 0) {
      return nq(rng, `${job}，甲队单独做要 ${a} 天，乙队单独做要 ${b} 天。两队合作，多少天能完成？`, together,
        `把工作总量看作 1，甲队每天做 1/${a}，乙队每天做 1/${b}，合作每天做 1/${a}+1/${b}，需要 1÷(1/${a}+1/${b})=${together} 天。`,
        "把工作总量看作 1。", [Math.round((a + b) / 2)]);
    }
    if (kind === 1) {
      return nq(rng, `${job}，甲队单独做要 ${a} 天，两队合作要 ${together} 天。乙队单独做要多少天？`, b,
        `乙队每天做 1/${together}−1/${a}=1/${b}，单独做需要 ${b} 天。`,
        "合作效率减甲队效率，就是乙队效率。", [a]);
    }
    const doneDays = randInt(1, a - 1, rng);
    const rest = 1 - doneDays / a;
    const restDays = rest / (1 / b);
    if (!Number.isInteger(restDays) || restDays <= 0) return null;
    return nq(rng, `${job}，甲队单独做要 ${a} 天，乙队单独做要 ${b} 天。甲队先做 ${doneDays} 天，剩下的由乙队单独做，还要多少天？`, restDays,
      `甲队 ${doneDays} 天做了 ${doneDays}/${a}，还剩 ${fmt(rest)}；乙队每天做 1/${b}，还要 ${fmt(rest)}÷(1/${b})=${restDays} 天。`,
      "先算还剩几分之几。", [b - doneDays]);
  }),
  adv(6, 3, "浓度问题", (rng) => {
    const salt = randInt(10, 60, rng), water = randInt(90, 240, rng);
    const total = salt + water, conc = (salt / total) * 100;
    if (!Number.isInteger(conc)) return null;
    if (rng() < 0.5) {
      return nq(rng, `把 ${salt} 克盐溶解在 ${water} 克水中，盐水的含盐率是多少？（填百分数前面的数）`, conc,
        `含盐率 = 盐÷盐水 = ${salt}÷(${salt}+${water})=${conc}%。`, "分母是盐水总质量，不是水的质量。", [Math.round((salt / water) * 100)]);
    }
    const addWater = randInt(50, 200, rng);
    const conc2 = (salt / (total + addWater)) * 100;
    if (!Number.isInteger(conc2)) return null;
    return nq(rng, `一杯盐水 ${total} 克，含盐率 ${conc}%。再加入 ${addWater} 克水后，含盐率变成多少？（填百分数前面的数）`, conc2,
      `盐有 ${total}×${conc}%=${salt} 克不变，加水后盐水 ${total}+${addWater}=${total + addWater} 克，含盐率 = ${salt}÷${total + addWater}=${conc2}%。`,
      "加水时盐的质量不变。", [conc]);
  }),
  adv(6, 4, "面积割补", (rng) => {
    const a = randInt(6, 16, rng), b = a + randInt(2, 10, rng), h = randInt(4, 12, rng) * 2;
    const area = ((a + b) * h) / 2;
    const kind = randInt(0, 1, rng);
    if (kind === 0) {
      return nq(rng, `一个梯形的上底是 ${a} 厘米，下底是 ${b} 厘米，高是 ${h} 厘米。它的面积是多少平方厘米？`, area,
        `梯形面积 =（上底+下底）×高÷2 = (${a}+${b})×${h}÷2=${area} 平方厘米。`, "别忘了除以 2。", [(a + b) * h]);
    }
    const side = randInt(6, 14, rng), cut = randInt(2, side - 2, rng);
    const shaded = side * side - cut * cut;
    return nq(rng, `边长 ${side} 厘米的正方形纸，剪去一个边长 ${cut} 厘米的小正方形，剩下部分的面积是多少平方厘米？`, shaded,
      `剩下 = 大正方形 − 小正方形 = ${side}×${side}−${cut}×${cut}=${shaded} 平方厘米。`, "割补法：整体减去剪掉的。", [side * side]);
  }),
  adv(6, 5, "圆环面积", (rng) => {
    const r = randInt(2, 8, rng), R = r + randInt(1, 5, rng);
    const area = Math.round(3.14 * (R * R - r * r) * 100) / 100;
    return nq(rng,
      `一个圆环的外圆半径是 ${R} 厘米，内圆半径是 ${r} 厘米。圆环的面积是多少平方厘米？（π 取 3.14）`, area,
      `圆环面积 = π(R²−r²) = 3.14×(${R}²−${r}²) = 3.14×${R * R - r * r} = ${area} 平方厘米。`,
      "大圆面积减小圆面积。", [Math.round(3.14 * (R - r) ** 2 * 100) / 100]);
  }),
  adv(6, 6, "数论初步", (rng) => {
    const kind = randInt(0, 1, rng);
    if (kind === 0) {
      const d = pick([3, 4, 5, 6, 7], rng), rem = randInt(1, d - 1, rng);
      const base = randInt(10, 40, rng) * d + rem;
      const lo = base + d * randInt(1, 5, rng);
      return nq(rng, `一个数除以 ${d} 余 ${rem}。比 ${lo} 大、且除以 ${d} 也余 ${rem} 的最小的数是多少？`, lo + d,
        `余数相同的数每隔 ${d} 出现一个：${lo} 本身除以 ${d} 余 ${rem}，下一个就是 ${lo}+${d}=${lo + d}。`,
        "同余的数相差除数的倍数。", [lo]);
    }
    const n = randInt(30, 200, rng);
    const digitSum = String(n).split("").reduce((s, c) => s + Number(c), 0);
    const divisible = digitSum % 3 === 0;
    return tq(rng, `${n} 能被 3 整除吗？`, divisible ? "能" : "不能",
      [divisible ? "不能" : "能", "要看个位", "要看末两位"],
      `各位数字之和 = ${String(n).split("").join("+")} = ${digitSum}，${digitSum} ${divisible ? "能" : "不能"}被 3 整除，所以 ${n} ${divisible ? "能" : "不能"}被 3 整除。`,
      "被 3 整除看各位数字之和。");
  }),
  adv(6, 7, "利润与折扣", (rng) => {
    const cost = pick([80, 100, 120, 150, 200, 240], rng);
    const up = pick([20, 25, 40, 50], rng);
    const price = cost * (1 + up / 100);
    const discount = pick([8, 9], rng);
    const final = Math.round(price * discount / 10 * 100) / 100;
    if (!Number.isInteger(final)) return null;
    return nq(rng,
      `一件商品进价 ${cost} 元，按进价提高 ${up}% 定价，再打${discount === 8 ? "八" : "九"}折出售。售价是多少元？`, final,
      `定价 = ${cost}×(1+${up}%) = ${price} 元；打${discount}折售价 = ${price}×${discount}/10 = ${final} 元。`,
      "先求定价，再打折。", [price, cost]);
  }),
  adv(6, 8, "按比分配", (rng) => {
    const r1 = randInt(2, 7, rng), r2 = randInt(2, 9, rng);
    if (r1 === r2) return null;
    const per = randInt(5, 30, rng), total = (r1 + r2) * per;
    const askFirst = rng() < 0.5;
    return nq(rng,
      `把 ${total} 本图书按 ${r1}:${r2} 分给甲、乙两个班。${askFirst ? "甲" : "乙"}班分到多少本？`,
      askFirst ? r1 * per : r2 * per,
      `一共 ${r1}+${r2}=${r1 + r2} 份，每份 ${total}÷${r1 + r2}=${per} 本，甲班 ${r1}×${per}=${r1 * per} 本，乙班 ${r2}×${per}=${r2 * per} 本。`,
      "先求每份是多少。", [askFirst ? r2 * per : r1 * per]);
  }),
  adv(6, 9, "分数应用", (rng) => {
    const denom = pick([4, 5, 8, 10], rng), numer = randInt(1, denom - 1, rng);
    const per = randInt(6, 30, rng), total = denom * per, used = numer * per;
    if (rng() < 0.5) {
      return nq(rng, `一根绳子长 ${total} 米，用去它的 ${numer}/${denom}。还剩多少米？`, total - used,
        `用去 ${total}×${numer}/${denom}=${used} 米，还剩 ${total}−${used}=${total - used} 米。`,
        "单位「1」是绳子全长。", [used]);
    }
    return nq(rng, `一根绳子用去 ${numer}/${denom} 后还剩 ${total - used} 米。这根绳子原来长多少米？`, total,
      `还剩的是全长的 1−${numer}/${denom}=${denom - numer}/${denom}，全长 = ${total - used}÷${denom - numer}/${denom}=${total} 米。`,
      "先找剩下的部分占全长的几分之几。", [total - used]);
  }),
  adv(6, 10, "流水行船", (rng) => {
    const boat = randInt(15, 35, rng), water = randInt(2, 8, rng);
    const down = boat + water, up = boat - water;
    if (rng() < 0.5) {
      const t = randInt(2, 6, rng);
      return nq(rng, `一艘船在静水中的速度是每小时 ${boat} 千米，水流速度是每小时 ${water} 千米。它顺流航行 ${t} 小时，行了多少千米？`, down * t,
        `顺流速度 = 船速+水速 = ${boat}+${water}=${down} 千米/时，${t} 小时行 ${down}×${t}=${down * t} 千米。`,
        "顺流要加上水速。", [up * t]);
    }
    return nq(rng, `一艘船顺流速度是每小时 ${down} 千米，逆流速度是每小时 ${up} 千米。水流速度是每小时多少千米？`, water,
      `水速 =（顺流速度−逆流速度）÷2 = (${down}−${up})÷2=${water} 千米/时。`,
      "顺逆速度差的一半是水速。", [boat]);
  }),
  adv(6, 11, "最不利原则", (rng) => {
    const red = randInt(4, 10, rng), blue = randInt(4, 10, rng), yellow = randInt(4, 10, rng);
    const counts = [red, blue, yellow].sort((x, y) => y - x);
    const needSame = 3;
    const answer = 2 * 3 + 1; // 每种先摸 2 个，再摸 1 个必有 3 同色（数量足够时）
    if (counts[2] < 3) return null;
    return nq(rng,
      `袋子里有红球 ${red} 个、蓝球 ${blue} 个、黄球 ${yellow} 个。闭着眼睛摸，至少摸出多少个球，才能保证有 ${needSame} 个球颜色相同？`, answer,
      `最不利时每种颜色先摸到 2 个，共 2×3=6 个，再摸 1 个必然有一种颜色达到 3 个，所以至少摸 ${answer} 个。`,
      "想最倒霉的情况，再加 1。", [red + blue + yellow, 9]);
  }),
  adv(6, 12, "三集合容斥", (rng) => {
    const onlyA = randInt(3, 10, rng), onlyB = randInt(3, 10, rng), onlyC = randInt(3, 10, rng);
    const ab = randInt(1, 6, rng), bc = randInt(1, 6, rng), ac = randInt(1, 6, rng), abc = randInt(1, 4, rng);
    const A = onlyA + ab + ac + abc, B = onlyB + ab + bc + abc, C = onlyC + ac + bc + abc;
    const total = onlyA + onlyB + onlyC + ab + bc + ac + abc;
    return nq(rng,
      `一个班每人至少参加一个小组：参加语文组 ${A} 人、数学组 ${B} 人、英语组 ${C} 人；同时参加语文和数学的 ${ab + abc} 人，同时参加数学和英语的 ${bc + abc} 人，同时参加语文和英语的 ${ac + abc} 人，三个组都参加的 ${abc} 人。这个班一共有多少人？`, total,
      `容斥原理：总数 = ${A}+${B}+${C} − (${ab + abc}+${bc + abc}+${ac + abc}) + ${abc} = ${total} 人。`,
      "单加、双减、三加回。", [A + B + C]);
  }),
];

export const OLYMPIAD_ADVANCED_NODES = [...G4, ...G5, ...G6];
