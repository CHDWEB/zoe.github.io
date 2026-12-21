import { CHINESE_NODES } from "./chinese.mjs";
import { MATH_NODES } from "./math.mjs";
import { ENGLISH_NODES } from "./english.mjs";
import { BIO_NODES, GEO_NODES } from "./science.mjs";
import { LOGIC_NODES, OLYMPIAD_NODES } from "./logic.mjs";
import { GRADE3_NODES } from "./grade3.mjs";
import { GRADE4_NODES } from "./grade4.mjs";
import { GRADE5_NODES } from "./grade5.mjs";
import { GRADE6_NODES } from "./grade6.mjs";
import { EXPLORE_NODES } from "./explore-nodes.mjs";
import { OLYMPIAD_ADVANCED_NODES } from "./olympiad-advanced.mjs";
import { ANIMAL_CARDS } from "./cards.mjs";
import { EXTRA_CARDS } from "./cards-extra.mjs";
import { assignChests } from "../engine.mjs";

export const SUBJECTS = [
  { key: "chinese", name: "语文", icon: "📖", color: "#e86a92" },
  { key: "math", name: "数学", icon: "🔢", color: "#4a90d9" },
  { key: "english", name: "英语", icon: "🔤", color: "#7a5fd0" },
  { key: "bio", name: "生物", icon: "🌿", color: "#4caf50" },
  { key: "geo", name: "地理", icon: "🌍", color: "#26a69a" },
  { key: "logic", name: "逻辑", icon: "🧩", color: "#ef8f3c" },
  { key: "olympiad", name: "浅奥", icon: "🏆", color: "#d94a4a" },
];

const ALL = [
  ...CHINESE_NODES, ...MATH_NODES, ...ENGLISH_NODES,
  ...BIO_NODES, ...GEO_NODES, ...LOGIC_NODES, ...OLYMPIAD_NODES,
  ...GRADE3_NODES, ...GRADE4_NODES, ...GRADE5_NODES, ...GRADE6_NODES,
  // 奥数进阶接在各年级浅奥路线末尾（filter 保序），独立成段
  ...OLYMPIAD_ADVANCED_NODES,
];
// 互动探索节点插入对应知识点附近（路线内顺序即插入顺序）
const EXPLORE_AFTER = {
  "g3-math-explore-fraction": "g3-math-15", // 分数的简单加减法之后
  "g3-bio-explore-shadow": "g3-bio-14",     // 三年级生物路线末尾
  "g6-geo-explore-seasons": "g6-geo-06",    // 地球公转与四季之后
};
for (const exploreNode of EXPLORE_NODES) {
  const anchor = ALL.findIndex((n) => n.id === EXPLORE_AFTER[exploreNode.id]);
  ALL.splice(anchor + 1, 0, exploreNode);
}

// 卡序：普通 -> 稀有 -> 闪卡，越往后宝箱开出的卡越珍贵。
// 原 48 张排在前面保持原有宝箱绑定不变，新 48 张接在后面。
const RARITY_ORDER = { common: 0, rare: 1, shiny: 2 };
const byRarity = (a, b) => (RARITY_ORDER[a.rarity] ?? 0) - (RARITY_ORDER[b.rarity] ?? 0);
export const CARDS = [
  ...[...ANIMAL_CARDS].sort(byRarity),
  ...[...EXTRA_CARDS].sort(byRarity),
];
export const CARD_BY_ID = new Map(CARDS.map((c) => [c.id, c]));

// 学期划分：每个年级岛分上下两段，对应上下学期课程。
// 值 = 该路线上学期节点数（顺序在前），其余为下学期。
// 按人教版进度划分：如一年级语文上学期=拼音+一上生字，
// 二年级数学上学期=100以内加减+表内乘法，下学期=除法/混合/万以内数等。
// 三至六年级每科前一半上学期、后一半下学期。
export const SEMESTER_SPLIT = {
  "g1-chinese": 12, "g1-math": 14, "g1-english": 10, "g1-bio": 6,
  "g1-geo": 5, "g1-logic": 7, "g1-olympiad": 6,
  "g2-chinese": 18, "g2-math": 16, "g2-english": 12, "g2-bio": 8,
  "g2-geo": 7, "g2-logic": 8, "g2-olympiad": 8,
  "g3-chinese": 17, "g3-math": 16, "g3-english": 11, "g3-bio": 7, // g3-math 含分数探索节点
  "g3-geo": 6, "g3-logic": 7, "g3-olympiad": 7,
  "g4-chinese": 17, "g4-math": 15, "g4-english": 11, "g4-bio": 7,
  "g4-geo": 6, "g4-logic": 7, "g4-olympiad": 7,
  "g5-chinese": 17, "g5-math": 15, "g5-english": 11, "g5-bio": 7,
  "g5-geo": 6, "g5-logic": 7, "g5-olympiad": 7,
  "g6-chinese": 17, "g6-math": 15, "g6-english": 11, "g6-bio": 7,
  "g6-geo": 7, "g6-logic": 7, "g6-olympiad": 7, // g6-geo 含四季探索节点
};

// 路线：年级 × 科目
export const ROUTES = [];
for (const grade of [1, 2, 3, 4, 5, 6]) {
  for (const subject of SUBJECTS) {
    const nodes = ALL.filter((n) => n.grade === grade && n.subject === subject.key);
    const key = `g${grade}-${subject.key}`;
    const split = SEMESTER_SPLIT[key];
    nodes.forEach((node, i) => { node.semester = i < split ? "up" : "down"; });
    ROUTES.push({ key, grade, subject: subject.key, nodes, semesterSplit: split });
  }
}

// 宝箱分配：一二年级保持原 48 个宝箱与原卡绑定不变（老进度不受影响），
// 三至六年级再分配 48 个宝箱对应新增 48 张卡。
const chestMap = new Map();
// 探索节点与奥数进阶节点不参与宝箱分配，保证原有宝箱与卡绑定不变
const chestRoutes = (grades) => ROUTES.filter((r) => grades(r.grade))
  .map((r) => ({ ...r, nodes: r.nodes.filter((n) => !n.explore && !n.advanced) }));
for (const [nodeId, idx] of assignChests(chestRoutes((g) => g <= 2), ANIMAL_CARDS.length)) {
  chestMap.set(nodeId, idx);
}
for (const [nodeId, idx] of assignChests(chestRoutes((g) => g >= 3), EXTRA_CARDS.length)) {
  chestMap.set(nodeId, ANIMAL_CARDS.length + idx);
}
for (const route of ROUTES) {
  route.nodes.forEach((node, index) => {
    node.routeKey = route.key;
    node.indexInRoute = index;
    node.chest = chestMap.has(node.id);
    node.cardId = node.chest ? CARDS[chestMap.get(node.id)].id : null;
  });
}

export const NODES = ALL;
export const NODE_BY_ID = new Map(ALL.map((n) => [n.id, n]));
export const CHEST_COUNT = chestMap.size;

export function routeOf(grade, subjectKey) {
  return ROUTES.find((r) => r.grade === grade && r.subject === subjectKey);
}
