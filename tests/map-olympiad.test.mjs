import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { ROUTES } from "../src/content/index.mjs";

const main = readFileSync(new URL("../src/main.mjs", import.meta.url), "utf8");
const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
const sw = readFileSync(new URL("../sw.js", import.meta.url), "utf8");

// 地图：一岛一图、等大容器、中央 75% 区域、无椭圆舞台/旧整图
for (let g = 1; g <= 6; g += 1) {
  const asset = new URL(`../assets/island-${g}.svg`, import.meta.url);
  assert.ok(existsSync(asset), `缺 assets/island-${g}.svg`);
  assert.ok(readFileSync(asset, "utf8").includes("data:image/webp;base64,"),
    `island-${g}.svg 应内嵌 WebP`);
  assert.ok(sw.includes(`./assets/island-${g}.svg`), `sw 应缓存 island-${g}.svg`);
}
assert.ok(!main.includes("island-map.svg"), "首页不应再引用旧整图 island-map.svg");
assert.ok(!main.includes("map-stage"), "不应再有椭圆舞台 map-stage");
assert.ok(main.includes("map-field") && main.includes("map-bridges"), "应有中央区域与桥航线");
assert.ok(css.includes("left: 12.5%") && css.includes("right: 12.5%"),
  "岛屿区域应为屏幕中央约 75% 宽");
assert.ok(css.includes("--island-size"), "六岛应共用同一尺寸变量（等大）");
assert.ok(main.includes("data-lock-grade"), "锁标应动态渲染");

// 奥数进阶双入口：四至六年级浅奥/进阶并列，进阶 12 关/年级
assert.ok(main.includes('data-part="advanced"') && main.includes("🏆 奥数进阶"),
  "科目列表应有奥数进阶入口");
assert.ok(main.includes('data-part="basic"') && main.includes("🧮 浅奥"),
  "科目列表应保留浅奥入口");
for (const g of [4, 5, 6]) {
  const route = ROUTES.find((r) => r.key === `g${g}-olympiad`);
  assert.equal(route.nodes.filter((n) => n.advanced).length, 12, `${g} 年级进阶应 12 关`);
  assert.equal(route.nodes.filter((n) => !n.advanced).length, 14, `${g} 年级浅奥应保持 14 关`);
}

console.log("map-olympiad tests ok");
