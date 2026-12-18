import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const main = readFileSync(join(root, "src", "main.mjs"), "utf8");

// 新版数独：完成时停计时、双页签选关、进度存新版 state
const finish = main.match(/function finishSudoku\(\) \{([\s\S]*?)\n\}/);
assert.ok(finish, "finishSudoku 应存在");
assert.match(finish[1], /stopSudokuTimer\(\);/, "数独完成应停计时");
assert.match(main, /六宫格入门 · 36 关/);
assert.match(main, /九宫格挑战 · 81 关/);
assert.match(main, /state\.sudoku\[key\] = \{/);
console.log("sudoku timer ok");
