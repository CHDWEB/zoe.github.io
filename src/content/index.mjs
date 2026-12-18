import { CHINESE_NODES } from "./chinese.mjs";
import { MATH_NODES } from "./math.mjs";
import { ENGLISH_NODES } from "./english.mjs";
import { BIO_NODES, GEO_NODES } from "./science.mjs";
import { LOGIC_NODES, OLYMPIAD_NODES } from "./logic.mjs";
import { ANIMAL_CARDS } from "./cards.mjs";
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
];

// 卡序：普通 -> 稀有 -> 闪卡，越往后宝箱开出的卡越珍贵。
const RARITY_ORDER = { common: 0, rare: 1, shiny: 2 };
export const CARDS = [...ANIMAL_CARDS].sort(
  (a, b) => (RARITY_ORDER[a.rarity] ?? 0) - (RARITY_ORDER[b.rarity] ?? 0),
);
export const CARD_BY_ID = new Map(CARDS.map((c) => [c.id, c]));

// 路线：年级 × 科目
export const ROUTES = [];
for (const grade of [1, 2]) {
  for (const subject of SUBJECTS) {
    const nodes = ALL.filter((n) => n.grade === grade && n.subject === subject.key);
    ROUTES.push({ key: `g${grade}-${subject.key}`, grade, subject: subject.key, nodes });
  }
}

const chestMap = assignChests(ROUTES, CARDS.length);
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
