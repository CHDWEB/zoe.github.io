import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const html = readFileSync(join(root, "index.html"), "utf8");
const main = readFileSync(join(root, "src", "main.mjs"), "utf8");

// 新版入口三件套齐全
for (const id of ["app", "overlay-root", "toast"]) {
  assert.ok(html.includes(`id="${id}"`), `index.html 应有 #${id}`);
}
assert.ok(html.includes("./src/main.mjs"), "index.html 应加载新版 main.mjs");

// 旧版文件已删除、无残留引用（旧进度迁移只读 localStorage 键，不算引用）
for (const gone of ["legacy.html", "legacy.css", "src/app.mjs", "src/logic.mjs", "src/english.mjs", "src/chinese.mjs"]) {
  assert.equal(existsSync(join(root, gone)), false, `${gone} 应已删除`);
}
assert.ok(!main.includes("legacy"), "main.mjs 不应再有 legacy 引用");
const sw = readFileSync(join(root, "sw.js"), "utf8");
assert.ok(!sw.includes("legacy"), "sw.js 缓存清单不应再有 legacy");
for (const asset of ["char-data.mjs", "word-data.mjs", "sudoku.mjs", "sudokuPuzzles.mjs"]) {
  assert.ok(sw.includes(asset), `sw.js 应缓存 ${asset}`);
}
console.log("dom bindings ok");
