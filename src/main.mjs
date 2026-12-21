import { SUBJECTS, ROUTES, NODES, NODE_BY_ID, CARDS, CARD_BY_ID, routeOf } from "./content/index.mjs";
import {
  titleFor, starsFor, questionPoints, streakBonus, completionPoints, POINTS,
  nextReview, newWrongEntry, placementPassed, PLACEMENT_MAX_SKIP,
  nextStreakDays, todayStr, dailyCardReward, chestCardFor, rolloverDaily, nextUnownedCard,
  needsLevelChoice, resolveGradeLevel, pickDailyNode, isGradeUnlocked, isValidGradeLevel, normalizeGradeLevel,
  isDragDistance, clampPan,
} from "./engine.mjs";
import {
  createSudokuGame, listSudokuPuzzles, findConflicts, isSolved, cellKey,
} from "./sudoku.mjs";
import { createSoundController } from "./sound.mjs";
import { POEMS, FAMOUS_POEMS, FEIHUA_CHARS } from "./content/poetry-data.mjs";
import { dailyPoem, makePoetryRound, searchLocalPoems, rankPoetryResults, dedupeSimilarPoems } from "./poetry.mjs";
import { DAILY_WENYAN, DUANJU_POOL, SHICI_POOL, FANYI_POOL } from "./content/wenyan-data.mjs";
import { WENYAN_FAMOUS, FAMOUS_TRANSLATIONS } from "./content/wenyan-famous.mjs";
import { dailyWenyan, makeWenyanRound } from "./wenyan.mjs";
import {
  compareFraction, fractionEqual, fractionTaskDone, shadowTaskDone, shadowGeometry,
  hourFromSunX, SHADOW_SCENE, earthPositionForMonth, monthFromPoint, unwrapMonth,
  normalizeMonth, SEASON_SCENE, SEASON_SNAP_MONTHS,
  clampValue, rubberBand, snapTo, springStep, springSettled, inertiaStep,
  estimateVelocity, inertiaRestPosition,
  seasonInfo, seasonTaskDone, EXPLORE_TASKS_PER_NODE, EXPLORE_POINTS_FIRST, EXPLORE_POINTS_REPEAT,
} from "./explore.mjs";

const SAVE_KEY = "zoe-learning-v2";
const app = document.querySelector("#app");
const overlayRoot = document.querySelector("#overlay-root");
const toastEl = document.querySelector("#toast");
const sound = createSoundController();

const RARITY_NAME = { common: "普通卡", rare: "稀有卡", shiny: "✨ 闪卡" };
const PRAISE = ["答对啦！", "太棒了！", "就是这样！", "小侦探真厉害！", "继续保持！"];

function defaultState() {
  return {
    points: 0,
    stars: {},            // nodeId -> 1..3
    cards: {},            // cardId -> { obtainedAt, lit }
    wrong: [],            // 错题本条目
    stats: {},            // subject -> { correct, total }
    studySeconds: 0,
    todaySeconds: 0,
    lastStudyDate: "",
    streakDays: 0,
    lastWeeklyBonus: "",
    daily: { date: "", newDone: false, reviewDone: false, freeDone: false, rewarded: false, cardClaimed: false },
    chestsClaimed: [],   // 已爆过卡的宝箱关 nodeId
    pendingDailyCards: 0, // 往日完成今日任务但没领、结转待补领的动物卡数
    sudoku: {},          // "6-1"/"9-81" -> { stars, bestSeconds }
    poetry: { dailyReadDate: "", games: 0, bestStreak: 0, correct: 0, total: 0 },
    wenyan: { dailyReadDate: "", games: 0, bestStreak: 0, correct: 0, total: 0 },
    gradeLevel: null, // 开始级别 1-6，首次打开选择；老用户默认 2。选 N 解锁 1-N 岛
    muted: false,
    migrated: false,
    habitatBonusGiven: [],
  };
}

let state = loadState();

function loadState() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const loaded = { ...defaultState(), ...JSON.parse(raw) };
      loaded.gradeLevel = normalizeGradeLevel(loaded.gradeLevel);
      return loaded;
    }
  } catch { /* 忽略损坏存档 */ }
  const fresh = defaultState();
  migrateOldProgress(fresh);
  return fresh;
}

// 旧三科进度折算成爪印币（只读旧 localStorage 键，界面不再有旧版入口）。
function migrateOldProgress(s) {
  try {
    let bonus = 0;
    const math = JSON.parse(localStorage.getItem("math-speed-kids-progress-v1") || "{}");
    const eng = JSON.parse(localStorage.getItem("english-speed-kids-progress-v1") || "{}");
    const chi = JSON.parse(localStorage.getItem("chinese-speed-kids-progress-v1") || "{}");
    bonus += (math.currentLevelIndex || 0) * 20;
    bonus += ((eng.wordLevelIndex || 0) + (eng.sentenceLevelIndex || 0)) * 10;
    bonus += ((chi.characterLevelIndex || 0) + (chi.wordLevelIndex || 0)
      + (chi.sentenceLevelIndex || 0) + (chi.radicalLevelIndex || 0)) * 5;
    if (bonus > 0) {
      s.points += Math.min(bonus, 500);
      s.migrated = true;
      s.migrateBonus = Math.min(bonus, 500);
    }
  } catch { /* 无旧存档 */ }
}

function save() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch { /* 存储满时静默 */ }
}

sound.setEnabled(!state.muted);

function esc(text) {
  return String(text).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
}

let toastTimer = null;
function toast(msg, ms = 2600) {
  toastEl.textContent = msg;
  toastEl.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove("show"), ms);
}

function speak(text, lang = "en-US") {
  if (!text || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang;
  u.rate = 0.88;
  window.speechSynthesis.speak(u);
}

function totalStars() {
  return Object.values(state.stars).reduce((a, b) => a + b, 0);
}
function ownedCards() {
  return Object.keys(state.cards).length;
}
function ensureDaily() {
  const today = todayStr();
  if (state.daily.date !== today) {
    const rolled = rolloverDaily(state.daily, today);
    state.daily = rolled.daily;
    if (rolled.carriedCard) state.pendingDailyCards = (state.pendingDailyCards || 0) + 1;
    state.todaySeconds = 0;
    save();
  }
  if (dueWrong().length === 0 && unlitCards().length === 0) state.daily.reviewDone = true;
}
function dueWrong(now = Date.now()) {
  return state.wrong.filter((w) => w.due <= now);
}
function unlitCards() {
  return CARDS.filter((c) => state.cards[c.id] && !state.cards[c.id].lit);
}
function nodeUnlocked(node) {
  if (node.explore) return true; // 探索节点自由进入，不设解锁门槛
  if (state.stars[node.id]) return true;
  if (node.indexInRoute === 0) return true;
  const route = routeOf(node.grade, node.subject);
  const prev = route.nodes[node.indexInRoute - 1];
  if (node.advanced && !prev.advanced) return true; // 奥数进阶独立赛道，第一关直接可进
  return Boolean(state.stars[prev.id]);
}
function currentNode(route) {
  return route.nodes.find((n) => !state.stars[n.id] && nodeUnlocked(n))
    || route.nodes.find((n) => !state.stars[n.id])
    || null;
}
function addPoints(n, reason) {
  if (n <= 0) return;
  state.points += n;
  if (reason) toast(`${reason} 🐾 +${n}`);
}
function touchStudyDay() {
  const today = todayStr();
  if (state.lastStudyDate !== today) {
    state.streakDays = nextStreakDays(state.lastStudyDate, today, state.streakDays);
    state.lastStudyDate = today;
    if (state.streakDays > 0 && state.streakDays % 7 === 0 && state.lastWeeklyBonus !== today) {
      state.lastWeeklyBonus = today;
      addPoints(POINTS.weeklyStreak, `连续学习 ${state.streakDays} 天奖励`);
      sound.play("fanfare");
    }
  }
}
let pendingDailyCard = false; // 今日任务刚完成，结算页提示领卡
function ownedCardIds() { return new Set(Object.keys(state.cards)); }
function checkDailyReward() {
  ensureDaily();
  const d = state.daily;
  if (d.newDone && d.reviewDone && d.freeDone && !d.rewarded) {
    d.rewarded = true;
    addPoints(POINTS.dailyTask, "今日任务完成");
    sound.play("level");
    if (dailyCardReward(d, CARDS, ownedCardIds()).action !== "none") pendingDailyCard = true;
  }
  save();
}
// 今日任务动物卡：完成三项后爆一张卡；已完成但没领的（补发）也能领。
function claimDailyCard() {
  ensureDaily();
  if ((state.pendingDailyCards || 0) > 0) {
    const cardId = nextUnownedCard(CARDS, ownedCardIds())?.id;
    if (!cardId) {
      state.pendingDailyCards -= 1;
      addPoints(POINTS.dailyCardFull, "动物卡已集齐，补领改给额外奖励");
      sound.play("fanfare");
      save();
      renderHome();
      return;
    }
    openCardBurst(cardId, {
      source: "daily",
      onObtained: () => { state.pendingDailyCards = Math.max(0, (state.pendingDailyCards || 1) - 1); },
      onClose: () => renderHome(),
    });
    return;
  }
  const reward = dailyCardReward(state.daily, CARDS, ownedCardIds());
  if (reward.action === "card") {
    pendingDailyCard = false;
    openCardBurst(reward.cardId, {
      source: "daily",
      onObtained: () => { state.daily.cardClaimed = true; },
      onClose: () => renderHome(),
    });
  } else if (reward.action === "points") {
    state.daily.cardClaimed = true;
    pendingDailyCard = false;
    addPoints(reward.points, "动物卡已集齐，今日任务额外奖励");
    sound.play("fanfare");
    save();
    renderHome();
  } else {
    toast("完成今日任务三项，就能爆一张动物卡哦 🎁");
  }
}
function checkHabitatBonus() {
  const habitats = [...new Set(CARDS.map((c) => c.habitat))];
  for (const h of habitats) {
    const group = CARDS.filter((c) => c.habitat === h);
    if (group.every((c) => state.cards[c.id]) && !state.habitatBonusGiven.includes(h)) {
      state.habitatBonusGiven.push(h);
      addPoints(POINTS.habitatSet, `集齐「${h}」卡组`);
      sound.play("fanfare");
    }
  }
}

/* ================= 首页地图 ================= */

// 六岛等大、一岛一图（assets/island-N.svg 内嵌透明底 WebP），分布在屏幕中央约 75% 区域走 S 形；
// x/y 为横屏中心坐标、xp/yp 为竖屏纵向 S 形坐标（百分比基于 .map-field）。
const ISLANDS = [
  { grade: 1, label: "一年级岛", x: 13, y: 76, xp: 27, yp: 87 },
  { grade: 2, label: "二年级岛", x: 33, y: 50, xp: 73, yp: 72 },
  { grade: 3, label: "三年级岛", x: 53, y: 74, xp: 27, yp: 57 },
  { grade: 4, label: "四年级岛", x: 74, y: 50, xp: 73, yp: 42 },
  { grade: 5, label: "五年级岛", x: 56, y: 23, xp: 27, yp: 27 },
  { grade: 6, label: "六年级岛", x: 85, y: 21, xp: 73, yp: 12 },
];
const GRADE_EMOJI = { 1: "🌱", 2: "🚀", 3: "🌳", 4: "⛵", 5: "🔭", 6: "🏆" };
const GRADE_DESC = {
  1: "拼音、20 以内加减、英语启蒙",
  2: "乘法口诀、识字阅读、英语进阶",
  3: "段落阅读、万以内加减、分数初步",
  4: "大数认识、小数、省份地理",
  5: "小数乘除、简易方程、名著阅读",
  6: "分数百分数、比例圆、文言文入门",
};

function gradeLevel() { return normalizeGradeLevel(state.gradeLevel) ?? 2; }
function gradeName(g = gradeLevel()) { return `${["一", "二", "三", "四", "五", "六"][g - 1]}年级`; }

function recommendedNode() {
  // 按星期轮换科目，推荐所选年级的下一关（该年级通关完逐级回退低年级）
  return pickDailyNode(ROUTES, state.stars, gradeLevel(), new Date().getDay());
}

// 首次打开选择开始级别（新用户才弹，老用户默认二年级不打扰）
// 向下兼容：选 N 年级解锁 1-N 号岛，家长页可改。
function renderLevelChoice() {
  app.innerHTML = `
  <section class="map-screen level-screen" aria-label="选择开始级别">
    <div class="level-panel">
      <h1>🫧 欢迎来到学习小岛！</h1>
      <p class="level-sub">先选一个开始级别吧：选几年级，就解锁一到几年级的岛，每日任务也会按这个年级推荐关卡。</p>
      <div class="level-cards">
        ${[1, 2, 3, 4, 5, 6].map((g) => `
        <button type="button" class="level-card g${g}" data-action="choose-level" data-grade="${g}">
          <span class="level-emoji">${GRADE_EMOJI[g]}</span>
          <span class="level-name">${gradeName(g)}</span>
          <span class="level-desc">${GRADE_DESC[g]}，解锁 1–${g} 号岛</span>
        </button>`).join("")}
      </div>
      <p class="level-note">选错没关系，家长页里随时能改级别，进度不会清零。</p>
    </div>
  </section>`;
}

// 地图拖动平移：Pointer Events 同时支持鼠标拖拽与 iPad 触摸；
// 画布放大一圈留出平移空间，钳制在溢出范围内；拖动后松手不误触点击。
let mapPan = { x: 0, y: 0 };
let mapDragMoved = false;

function bindMapPan() {
  const pan = app.querySelector("#map-pan");
  if (!pan) return;
  let dragging = null;
  // 注意：不要对 pan 调用 setPointerCapture。Chrome 下捕获会把随后的
  // pointerup/click 重定向到捕获元素（pan 层），岛按钮的 click 永远
  // 不触发，表现为点岛没反应（入口按钮不在地图层里所以正常）。
  // 改为拖动期间在 window 上监听 move/up，click 目标保持原样。
  pan.addEventListener("pointerdown", (event) => {
    dragging = {
      id: event.pointerId,
      startX: event.clientX, startY: event.clientY,
      panX: mapPan.x, panY: mapPan.y,
    };
    mapDragMoved = false;
  });
  const onMove = (event) => {
    if (!dragging || event.pointerId !== dragging.id) return;
    const dx = event.clientX - dragging.startX;
    const dy = event.clientY - dragging.startY;
    if (isDragDistance(dx, dy)) {
      mapDragMoved = true;
      pan.classList.add("grabbing");
    }
    if (!mapDragMoved) return;
    const maxX = window.innerWidth * 0.045;
    const maxY = window.innerHeight * 0.045;
    mapPan = clampPan(dragging.panX + dx, dragging.panY + dy, maxX, maxY);
    pan.style.transform = `translate(${mapPan.x}px, ${mapPan.y}px)`;
  };
  const endDrag = (event) => {
    if (!dragging || event.pointerId !== dragging.id) return;
    dragging = null;
    pan.classList.remove("grabbing");
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", endDrag);
    window.removeEventListener("pointercancel", endDrag);
    // 真拖动后只拦截紧接着的那一次 click；用时间戳兜底清除，
    // 不能 setTimeout(0) 立刻清（可能赶在 click 之前），也不能不清（吞掉下一次轻点）。
    if (mapDragMoved) {
      const movedAt = Date.now();
      setTimeout(() => { if (Date.now() - movedAt >= 300) mapDragMoved = false; }, 320);
    }
  };
  pan.addEventListener("pointerdown", () => {
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", endDrag);
    window.addEventListener("pointercancel", endDrag);
  });
  pan.addEventListener("click", (event) => {
    if (mapDragMoved) {
      event.stopPropagation();
      event.preventDefault();
      mapDragMoved = false;
    }
  }, true);
}

let dailyBubbleCollapsed = false;

function renderHome() {
  ensureDaily();
  const level = gradeLevel();
  const rec = recommendedNode();
  const due = dueWrong().length + unlitCards().length;
  const d = state.daily;
  const dailyRewardNow = dailyCardReward(d, CARDS, ownedCardIds());
  const sparkles = Array.from({ length: 24 }, () => {
    const left = (Math.random() * 96).toFixed(1);
    const top = (Math.random() * 90).toFixed(1);
    const size = 12 + Math.random() * 16;
    const delay = (Math.random() * 1.9).toFixed(2);
    return `<span class="sparkle" style="left:${left}%;top:${top}%;font-size:${size}px;animation-delay:${delay}s">✦</span>`;
  }).join("");
  app.innerHTML = `
  <section class="map-screen" aria-label="年级岛屿地图">
    <div class="map-pan" id="map-pan" style="transform: translate(${mapPan.x}px, ${mapPan.y}px)">
    <div class="map-field">
    <svg class="map-bridges" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <path class="bridge-route bridge-land" d="M 13 76 Q 23 60 33 50 Q 43 62 53 74 Q 64 62 74 50 Q 66 34 56 23 Q 71 16 85 21"/>
      <path class="bridge-route bridge-portrait" d="M 27 87 Q 55 80 73 72 Q 45 65 27 57 Q 55 50 73 42 Q 45 35 27 27 Q 55 19 73 12"/>
    </svg>
    ${sparkles}
    ${ISLANDS.map((island) => {
      const locked = !isGradeUnlocked(island.grade, level);
      return `
      <button type="button" class="island-btn ${locked ? "locked" : ""} ${island.grade === level ? "current" : ""}"
        style="--x:${island.x}%;--y:${island.y}%;--xp:${island.xp}%;--yp:${island.yp}%"
        data-action="${locked ? "locked-island" : "open-grade"}" data-grade="${island.grade}"
        aria-label="${island.label}${locked ? "（未解锁）" : ""}">
        ${island.grade === level ? `<span class="glow-ring" aria-hidden="true"></span>` : ""}
        <img class="island-img" src="./assets/island-${island.grade}.svg" alt="" draggable="false">
        <span class="island-sign" aria-hidden="true">${island.grade}</span>
        ${locked ? `<span class="lock-badge" data-lock-grade="${island.grade}" aria-hidden="true">🔒</span>` : ""}
        <span class="island-label">${island.grade === level ? "⭐ " : ""}${island.label}</span>
      </button>`;
    }).join("")}
    </div>
    </div>
    <div class="hud">
      <span class="pill title-pill">🫧 Zoe · ${esc(titleFor(state.points))}</span>
      <span class="pill" id="hud-stars">⭐ ${totalStars()}</span>
      <span class="pill">🐾 ${state.points}</span>
      <span class="pill">🃏 ${ownedCards()}/${CARDS.length}</span>
      <span class="pill">🔥 ${state.streakDays} 天</span>
    </div>
    <aside class="daily-bubble ${dailyBubbleCollapsed ? "collapsed" : ""}">
      <h3>📋 ${gradeName()}今日任务
        <button type="button" class="bubble-toggle" data-action="toggle-daily-bubble" aria-label="${dailyBubbleCollapsed ? "展开今日任务" : "收起今日任务"}">${dailyBubbleCollapsed ? "展开 ▾" : "收起 ▴"}</button>
      </h3>
      <div class="daily-bubble-body">
      <ul>
        <li class="${d.newDone ? "done" : ""}">新学一关${rec ? `：${SUBJECTS.find((s) => s.key === rec.subject).name}「${esc(rec.title)}」` : ""}</li>
        <li class="${d.reviewDone ? "done" : ""}">复习错题${due > 0 ? `（${due} 道到期）` : ""}</li>
        <li class="${d.freeDone ? "done" : ""}">自选一关</li>
      </ul>
      <p style="margin:8px 0">完成奖励 🐾 +${POINTS.dailyTask} 和一张动物卡 🎁${d.rewarded ? "（积分已领取 ✅）" : ""}</p>
      ${(state.pendingDailyCards || 0) > 0
        ? `<button type="button" class="primary-btn" data-action="claim-daily-card">🎁 补领动物卡（还有 ${state.pendingDailyCards} 张）</button>`
        : dailyRewardNow.action === "card"
        ? `<button type="button" class="primary-btn" data-action="claim-daily-card">🎁 领取今日动物卡</button>`
        : dailyRewardNow.action === "points"
          ? `<button type="button" class="primary-btn" data-action="claim-daily-card">🎁 领取额外 🐾 +${dailyRewardNow.points}</button>`
          : `<button type="button" class="primary-btn" data-action="daily-start">开始探险</button>`}
      </div>
    </aside>
    <div class="map-corner">
      <button type="button" class="corner-btn" data-action="open-album">🃏 动物图鉴</button>
      <button type="button" class="corner-btn" data-action="open-review">📝 复习${due > 0 ? ` (${due})` : ""}</button>
      <button type="button" class="corner-btn" data-action="open-poetry">📜 诗词</button>
      <button type="button" class="corner-btn" data-action="open-wenyan">🏛️ 文言文</button>
      <button type="button" class="corner-btn" data-action="open-sudoku">🧩 数独</button>
    </div>
    <button type="button" class="parent-entry" data-action="parent-hint">家长入口（长按）</button>
  </section>`;
  bindParentLongPress();
  bindMapPan();
  if (state.migrateBonus && !state.migrateToastShown) {
    state.migrateToastShown = true;
    save();
    setTimeout(() => toast(`之前的进度已折算成 ${state.migrateBonus} 爪印币 🐾`, 3600), 500);
  }
}

function bindParentLongPress() {
  const el = app.querySelector(".parent-entry");
  if (!el) return;
  let timer = null;
  const start = () => { timer = setTimeout(() => { sound.play("unlock"); renderParent(); }, 1200); };
  const cancel = () => clearTimeout(timer);
  el.addEventListener("pointerdown", start);
  el.addEventListener("pointerup", cancel);
  el.addEventListener("pointerleave", cancel);
}

/* ================= 路线页 ================= */

let viewGrade = 2;
let viewSubject = "chinese";
let viewPart = "basic"; // 奥数路线分段：basic=浅奥，advanced=奥数进阶（四至六年级双入口）

function starText(n) {
  return "★".repeat(n) + "☆".repeat(3 - n);
}

function renderRoute(grade = viewGrade, subjectKey = viewSubject, part = viewPart) {
  viewGrade = grade;
  viewSubject = subjectKey;
  const route = routeOf(grade, subjectKey);
  const subject = SUBJECTS.find((s) => s.key === subjectKey);
  const advNodes = route.nodes.filter((n) => n.advanced);
  const hasAdvanced = advNodes.length > 0;
  // 四至六年级奥数拆双入口：浅奥（原 14 关不变）+ 🏆 奥数进阶（12 关）
  viewPart = hasAdvanced && part === "advanced" ? "advanced" : "basic";
  const showAdvanced = viewPart === "advanced";
  const nodes = showAdvanced ? advNodes : route.nodes.filter((n) => !n.advanced);
  const cur = nodes.find((n) => !state.stars[n.id] && nodeUnlocked(n))
    || nodes.find((n) => !state.stars[n.id]) || null;
  const rowH = 118;
  const split = showAdvanced ? nodes.length : route.semesterSplit;
  const dividerH = 84; // 下学期分隔带高度
  const height = Math.max(460, nodes.length * rowH + 90 + (showAdvanced ? 0 : dividerH));
  const points = nodes.map((node, i) => {
    const x = 50 + Math.sin(i * 0.85) * 30; // 蜿蜒 S 形
    const y = 96 + i * rowH + (!showAdvanced && i >= split ? dividerH : 0);
    return { node, x, y };
  });
  const upDone = nodes.slice(0, split).filter((n) => state.stars[n.id]).length;
  const downDone = nodes.slice(split).filter((n) => state.stars[n.id]).length;
  const downLabel = grade === gradeLevel() ? "下学期（预习）" : "下学期";
  const pathD = points.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ");
  const doneCount = nodes.filter((n) => state.stars[n.id]).length;
  const titleName = showAdvanced ? "🏆 奥数进阶" : `${subject.icon} ${subject.name}`;
  app.innerHTML = `
  <section class="page">
    <div class="page-head">
      <button type="button" class="back-btn" data-action="go-home">← 回地图</button>
      <h1>${GRADE_EMOJI[grade]} ${gradeName(grade)}岛 · ${titleName}</h1>
      <span class="pill">已通关 ${doneCount}/${nodes.length}</span>
      ${showAdvanced
        ? `<span class="pill">🏆 比浅奥更深的奥数专题</span>`
        : `<span class="pill">🌸 上学期 ${upDone}/${split}</span>
      <span class="pill">🍂 ${downLabel} ${downDone}/${nodes.length - split}</span>`}
      ${hasAdvanced && !showAdvanced ? `<span class="pill">🏆 奥数进阶 ${advNodes.filter((n) => state.stars[n.id]).length}/${advNodes.length}（左侧入口）</span>` : ""}
      <span class="pill">⭐ ${totalStars()}</span>
      <span class="pill">🐾 ${state.points}</span>
    </div>
    <div class="route-wrap">
      <nav class="subject-tabs">
        ${SUBJECTS.map((s) => {
          if (s.key === "olympiad" && grade >= 4) {
            // 浅奥与奥数进阶两个入口并列，一眼能找到进阶
            return `
          <button type="button" class="subject-tab ${subjectKey === "olympiad" && !showAdvanced ? "on" : ""}"
            style="${subjectKey === "olympiad" && !showAdvanced ? `background:${s.color}` : ""}"
            data-action="switch-subject" data-subject="olympiad" data-part="basic">🧮 浅奥</button>
          <button type="button" class="subject-tab advanced-tab ${subjectKey === "olympiad" && showAdvanced ? "on" : ""}"
            data-action="switch-subject" data-subject="olympiad" data-part="advanced">🏆 奥数进阶</button>`;
          }
          return `
          <button type="button" class="subject-tab ${s.key === subjectKey ? "on" : ""}"
            style="${s.key === subjectKey ? `background:${s.color}` : ""}"
            data-action="switch-subject" data-subject="${s.key}" data-part="basic">${s.icon} ${s.name}</button>`;
        }).join("")}
        ${subjectKey === "logic" ? `<button type="button" class="subject-tab" data-action="open-sudoku">🧩 数独挑战</button>` : ""}
      </nav>
      <div style="flex:1">
        <div class="route-tools">
          ${cur ? `<button type="button" class="ghost-btn" data-action="placement" data-node="${cur.id}">⚡ 定级挑战（最多跳三关）</button>` : ""}
          <span class="hint-text">${showAdvanced
            ? "🏆 这里是奥数进阶：鸡兔同笼、行程、工程、浓度等更深的专题，共 12 关，顺序解锁，第一关直接可进。"
            : `岛上分上下两段：上段是上学期课程，下段是${downLabel}课程，顺序连着解锁。🎁 是宝箱关，通关能爆动物卡；🔬 是探索关，动手玩一玩就能通关。${hasAdvanced ? "想挑战更深的奥数，点左侧「🏆 奥数进阶」。" : ""}`}</span>
        </div>
        <div class="route-path" style="height:${height}px">
          <svg viewBox="0 0 100 ${height}" preserveAspectRatio="none" aria-hidden="true">
            <path d="${pathD}" fill="none" stroke="#b7d8a8" stroke-width="2.2" stroke-dasharray="1.6 1.4" stroke-linecap="round" vector-effect="non-scaling-stroke" style="stroke-width:7px"/>
          </svg>
          ${showAdvanced
            ? `<div class="semester-banner advanced" style="top:14px">🏆 奥数进阶 · 共 ${nodes.length} 关（比浅奥更深）</div>`
            : `<div class="semester-banner up" style="top:14px">🌸 上学期 · 共 ${split} 关</div>
          <div class="semester-banner down" style="top:${96 + split * rowH - 52}px">🍂 ${downLabel} · 共 ${nodes.length - split} 关</div>`}
          ${points.map(({ node, x, y }) => {
            const stars = state.stars[node.id] || 0;
            const unlocked = nodeUnlocked(node);
            const isCurrent = cur && cur.id === node.id;
            const cardOwned = node.cardId && state.cards[node.cardId];
            return `
            <button type="button"
              class="route-node ${node.chest ? "chest" : ""} ${node.explore ? "explore" : ""} ${node.advanced ? "advanced" : ""} ${isCurrent ? "current" : ""} ${unlocked ? "" : "locked"}"
              style="left:${x}%;top:${y}px"
              data-action="${unlocked ? "start-node" : "locked-node"}" data-node="${node.id}"
              aria-label="${esc(node.title)}">
              ${node.chest ? `<span class="chest-mark">${cardOwned ? "🃏" : "🎁"}</span>` : ""}
              <span class="node-title">${unlocked ? esc(node.title) : "🔒"}</span>
              <span class="node-stars">${stars ? starText(stars) : node.explore ? "🔬 探索" : node.advanced ? "🏆 进阶" : (unlocked ? node.section : "")}</span>
            </button>`;
          }).join("")}
        </div>
      </div>
    </div>
  </section>`;
  const curEl = app.querySelector(".route-node.current");
  if (curEl) curEl.scrollIntoView({ block: "center", behavior: "smooth" });
}

/* ================= 答题 ================= */

let session = null;

function startNode(nodeId, purpose = "free") {
  const node = NODE_BY_ID.get(nodeId);
  if (!node) return;
  if (node.explore) { startExplore(node, purpose); return; }
  const questions = node.questions(Math.random);
  session = {
    type: "node", node, questions, idx: 0, correct: 0, streak: 0,
    pointsEarned: 0, purpose, startedAt: Date.now(), answered: false, usedHint: false,
    previousStars: state.stars[node.id] || 0,
  };
  sound.play("tap");
  renderQuiz();
}

function startReview() {
  const items = [];
  for (const w of dueWrong().slice(0, 8)) {
    items.push({ question: w.question, nodeId: w.nodeId, wrongKey: w.key });
  }
  for (const card of unlitCards()) {
    if (items.length >= 10) break;
    items.push({
      question: { ...card.question, speak: "" },
      nodeId: null, cardId: card.id, isCardReview: true,
    });
  }
  if (items.length === 0) {
    toast("暂时没有到期的错题，太棒了！🎉");
    return;
  }
  session = {
    type: "review", items, questions: items.map((i) => i.question),
    idx: 0, correct: 0, streak: 0, pointsEarned: 0,
    purpose: "review", startedAt: Date.now(), answered: false, usedHint: false,
  };
  sound.play("tap");
  renderQuiz();
}

function startPlacement(nodeId) {
  const node = NODE_BY_ID.get(nodeId);
  const route = routeOf(node.grade, node.subject);
  const targets = route.nodes.slice(node.indexInRoute, node.indexInRoute + PLACEMENT_MAX_SKIP)
    .filter((n) => !state.stars[n.id]);
  if (targets.length === 0) { toast("接下来没有可跳的关卡啦"); return; }
  // 从接下来最多三关抽 10 题综合测
  const pool = targets.flatMap((n) => n.questions(Math.random).slice(0, 5));
  const questions = pool.sort(() => Math.random() - 0.5).slice(0, 10);
  session = {
    type: "placement", node, targets, questions, idx: 0, correct: 0, streak: 0,
    pointsEarned: 0, purpose: "placement", startedAt: Date.now(), answered: false, usedHint: false,
  };
  toast(`定级挑战：答对 90% 就能跳过 ${targets.length} 关！`);
  sound.play("chest");
  renderQuiz();
}

function quizTitle() {
  if (session.type === "review") return "📝 错题复习";
  if (session.type === "placement") return "⚡ 定级挑战";
  const s = SUBJECTS.find((x) => x.key === session.node.subject);
  return `${s.icon} ${s.name} · ${session.node.title}`;
}

function renderQuiz() {
  const q = session.questions[session.idx];
  const total = session.questions.length;
  const long = q.prompt.length > 60;
  app.innerHTML = `
  <section class="page quiz-page">
    <div class="quiz-head">
      <button type="button" class="back-btn" data-action="quit-quiz">← 退出</button>
      <span class="quiz-title">${esc(quizTitle())}</span>
      <div class="progress-bar"><i style="width:${(session.idx / total) * 100}%"></i></div>
      <span class="pill">${session.idx + 1}/${total}</span>
      <span class="streak-flame ${session.streak >= 5 ? "big" : ""}">🔥 连对 ${session.streak}</span>
    </div>
    <div class="question-card">
      <div class="question-text ${long ? "long" : ""}">${esc(q.prompt)}</div>
      ${q.speak ? `<button type="button" class="speak-btn" data-action="speak">🔊 听一听</button>` : ""}
    </div>
    <div class="hint-text-box" id="hint-box">💡 ${esc(q.hint || "慢慢想，你可以的！")}</div>
    <div class="options">
      ${q.options.map((opt, i) => `
        <button type="button" class="option-btn ${String(opt).length > 14 ? "long" : ""}"
          data-action="answer" data-index="${i}">${esc(opt)}</button>`).join("")}
    </div>
    <div class="feedback" id="feedback"></div>
    <div class="quiz-foot">
      <button type="button" class="ghost-btn" data-action="hint" id="hint-btn">💡 提示（积分减半）</button>
      <button type="button" class="primary-btn" data-action="next-question" id="next-btn" style="display:none">
        ${session.idx + 1 >= total ? "看结果 🎉" : "下一题 →"}
      </button>
      <span class="buddy">🫧 小泡泡陪你一起想</span>
    </div>
  </section>`;
  session.answered = false;
  session.usedHint = false;
  if (q.speak && session.node?.subject === "english" && q.prompt.includes("听")) {
    setTimeout(() => speak(q.speak), 350);
  }
}

function answerQuestion(index, btn) {
  if (!session || session.answered) return;
  session.answered = true;
  const q = session.questions[session.idx];
  const chosen = q.options[index];
  const correct = chosen === q.answer;
  const buttons = app.querySelectorAll(".option-btn");
  buttons.forEach((b, i) => {
    if (q.options[i] === q.answer) b.classList.add("right");
    else if (i === index) b.classList.add("wrong");
    else b.classList.add("dim");
  });
  const feedback = app.querySelector("#feedback");
  const isReview = session.type === "review";
  // 科目统计
  const subjectKey = session.node?.subject
    || (session.type === "review" ? NODE_BY_ID.get(session.items[session.idx].nodeId)?.subject : null);
  if (subjectKey) {
    const st = state.stats[subjectKey] || { correct: 0, total: 0 };
    st.total += 1;
    if (correct) st.correct += 1;
    state.stats[subjectKey] = st;
  }
  if (correct) {
    session.correct += 1;
    session.streak += 1;
    let pts = 0;
    if (session.type !== "placement") {
      pts = questionPoints({ isReview, usedHint: session.usedHint });
      const bonus = streakBonus(session.streak);
      pts += bonus;
      if (bonus) toast(`连对 ${session.streak} 题，额外奖励 🐾 +${bonus}`);
      session.pointsEarned += pts;
      state.points += pts;
    }
    sound.play(session.streak >= 5 && session.streak % 5 === 0 ? "streak" : "correct");
    feedback.className = "feedback show good";
    feedback.innerHTML = `🎉 ${PRAISE[Math.floor(Math.random() * PRAISE.length)]}${pts ? ` 🐾 +${pts}` : ""}<br>${esc(q.explain || "")}`;
    flyStars(btn);
  } else {
    session.streak = 0;
    sound.play("wrong");
    feedback.className = "feedback show try";
    feedback.innerHTML = `差一点点，正确答案是「${esc(q.answer)}」。<br>${esc(q.explain || "")}`;
    if (session.type === "node") {
      const entry = newWrongEntry(q, session.node.id);
      if (!state.wrong.some((w) => w.key === entry.key)) state.wrong.push(entry);
    }
  }
  if (isReview) handleReviewAnswer(correct);
  app.querySelector("#next-btn").style.display = "";
  app.querySelector("#hint-btn").style.display = "none";
  const bar = app.querySelector(".progress-bar i");
  if (bar) bar.style.width = `${((session.idx + 1) / session.questions.length) * 100}%`;
  save();
}

function handleReviewAnswer(correct) {
  const item = session.items[session.idx];
  if (item.isCardReview) {
    if (correct && state.cards[item.cardId]) {
      state.cards[item.cardId].lit = true;
      toast("动物卡点亮啦！✨");
      sound.play("sparkle");
    }
    return;
  }
  const idx = state.wrong.findIndex((w) => w.key === item.wrongKey);
  if (idx < 0) return;
  const updated = nextReview(state.wrong[idx], correct);
  if (updated === null) {
    state.wrong.splice(idx, 1);
    toast("这道错题毕业啦！🎓");
  } else {
    state.wrong[idx] = updated;
  }
}

function nextQuestion() {
  if (!session) return;
  if (session.idx + 1 < session.questions.length) {
    session.idx += 1;
    sound.play("tap");
    renderQuiz();
  } else {
    finishSession();
  }
}

function finishSession() {
  const elapsed = Math.round((Date.now() - session.startedAt) / 1000);
  state.studySeconds += elapsed;
  state.todaySeconds += elapsed;
  touchStudyDay();
  ensureDaily();
  const total = session.questions.length;
  const accuracy = total ? session.correct / total : 0;

  if (session.type === "placement") {
    const passed = placementPassed(session.correct, total);
    if (passed) {
      for (const n of session.targets) {
        if (!state.stars[n.id]) state.stars[n.id] = 1;
      }
      sound.play("unlock");
    }
    save();
    renderResult({
      stars: passed ? 1 : 0,
      title: passed ? `定级成功，跳过 ${session.targets.length} 关！⚡` : "差一点点，顺序玩也很好",
      lines: [
        `答对 ${session.correct}/${total} 题（${Math.round(accuracy * 100)}%）`,
        passed ? "跳过的关卡补发一星，宝箱卡还可以回去爆哦。" : "正确率达到 90% 才能跳关，先把这几关玩通吧。",
      ],
      backToRoute: true,
    });
    session = null;
    return;
  }

  if (session.type === "review") {
    state.daily.reviewDone = true;
    checkDailyReward();
    save();
    renderResult({
      stars: accuracy >= 0.9 ? 3 : accuracy >= 0.7 ? 2 : 1,
      title: "复习完成！📝",
      lines: [
        `答对 ${session.correct}/${total} 题，获得 🐾 ${session.pointsEarned} 分`,
        state.wrong.length ? `错题本里还有 ${state.wrong.length} 道题在排队复习。` : "错题本清空啦，太厉害了！",
      ],
      backToRoute: false,
    });
    session = null;
    return;
  }

  // 普通节点
  const node = session.node;
  const stars = starsFor(accuracy);
  const firstPass = stars > 0 && session.previousStars === 0;
  let bonus = 0;
  if (stars > 0) {
    bonus = completionPoints({ firstPass, stars, previousStars: session.previousStars });
    state.points += bonus;
    session.pointsEarned += bonus;
    state.stars[node.id] = Math.max(session.previousStars, stars);
    if (firstPass) state.daily.newDone = true;
    if (session.purpose === "free" || !firstPass) state.daily.freeDone = true;
    sound.play(stars >= 3 ? "fanfare" : "level");
  } else {
    sound.play("wrong");
  }
  checkDailyReward();
  let chestCardId = null;
  let chestPoints = 0;
  if (stars > 0 && node.chest && !state.chestsClaimed.includes(node.id)) {
    const original = node.cardId ? state.cards[node.cardId] : null;
    // 原卡已被今日任务拿走 -> 改发下一张；原卡是宝箱爆的（或旧存档无来源）-> 已领过
    if (!original || original.source === "daily") {
      chestCardId = chestCardFor(node.cardId, CARDS, ownedCardIds());
      if (!chestCardId) {
        chestPoints = POINTS.dailyCardFull;
        state.points += chestPoints;
        session.pointsEarned += chestPoints;
        state.chestsClaimed.push(node.id);
      }
    }
  }
  save();
  const needCard = Boolean(chestCardId);
  const finished = session;
  session = null;
  renderResult({
    stars,
    title: stars > 0 ? `「${node.title}」通关！` : "差一点点，再试一次",
    lines: [
      `答对 ${finished.correct}/${total} 题（${Math.round(accuracy * 100)}%），获得 🐾 ${finished.pointsEarned} 分`,
      stars > 0
        ? (needCard ? "宝箱打开啦，有一张神秘动物卡等你！"
          : chestPoints ? `动物卡已集齐，宝箱改给 🐾 +${chestPoints} 分！` : "下一关已经解锁，去看看吧。")
        : "答对 60% 就能通关，看看讲解再挑战一次吧。",
      state.todaySeconds >= 20 * 60 ? "今天已经学了 20 分钟啦，休息一下眼睛吧 👀" : "",
    ].filter(Boolean),
    backToRoute: true,
    grade: node.grade, subject: node.subject,
    cardId: chestCardId,
    chestNodeId: needCard ? node.id : null,
    retryNodeId: stars === 0 ? node.id : null,
  });
}

function renderResult({ stars, title, lines, backToRoute, grade, subject, cardId, chestNodeId, retryNodeId }) {
  const starStr = stars > 0 ? "⭐".repeat(stars) + "☆".repeat(3 - stars) : "💪";
  app.innerHTML = `
  <section class="page">
    <div class="result-box">
      <div class="result-stars">${starStr}</div>
      <h2>${esc(title)}</h2>
      ${lines.map((l) => `<p>${esc(l)}</p>`).join("")}
      <p>现在有 ⭐ ${totalStars()} · 🐾 ${state.points}（${esc(titleFor(state.points))}）· 🃏 ${ownedCards()}/${CARDS.length}</p>
      <div class="result-actions">
        ${cardId ? `<button type="button" class="primary-btn" data-action="open-card" data-card="${cardId}" data-chest-node="${chestNodeId || ""}">🎁 打开神秘卡</button>` : ""}
        ${pendingDailyCard ? `<button type="button" class="primary-btn" data-action="claim-daily-card">🎁 今日任务动物卡</button>` : ""}
        ${retryNodeId ? `<button type="button" class="primary-btn" data-action="start-node" data-node="${retryNodeId}">再试一次</button>` : ""}
        ${backToRoute
          ? `<button type="button" class="${cardId ? "ghost-btn" : "primary-btn"}" data-action="back-route" data-grade="${grade ?? viewGrade}" data-subject="${subject ?? viewSubject}">回到路线</button>`
          : `<button type="button" class="primary-btn" data-action="go-home">回地图</button>`}
        <button type="button" class="ghost-btn" data-action="go-home">🗺️ 回地图</button>
      </div>
    </div>
  </section>`;
  if (stars >= 2) particles(window.innerWidth / 2, window.innerHeight * 0.32, stars >= 3 ? 130 : 80);
}

/* ================= 互动探索（分数条 / 影子与太阳 / 地球四季） ================= */
// 动手玩懂再答题：拖动操作 + 观察讲解 + 引导任务，全部完成给星星/爪印币。
// 图形全部 CSS/SVG/emoji 原创绘制；纯逻辑在 explore.mjs。
//
// 丝滑手感实现要点（对标 Apple 官网式拖动）：
// - 舞台骨架只建一次，拖动中绝不整区重渲染；画面走 requestAnimationFrame
//   逐帧更新，互动元素只动 transform/opacity（GPU 合成，不触发重排），
//   文字按桶低频更新（时刻/季节/观察讲解变化才换字，带淡入）。
// - 物理手感：跟随带弹簧滞后（像有重量）、松手按速度惯性滑行摩擦减速、
//   拖过边界橡皮筋阻尼 + 松手弹簧回位、接近整点/四季关键点/整格轻吸附。
// - prefers-reduced-motion 时降级为直接跟随、无惯性。

const EXPLORE_META = {
  fraction: {
    title: "🔬 探索：分数条",
    guide: "拖一拖、点一点，看看分数条涂色部分有多长——一样长的分数，大小就相等！",
    tasks: [
      "任务 1：把第二条调成和第一条（1/2）一样长，但写法要不一样哦",
      "任务 2：把第二条调得比第一条（3/4）更长",
      "任务 3：把两条都调成一整条（等于 1）",
    ],
  },
  shadow: {
    title: "🔬 探索：影子与太阳",
    guide: "拖动太阳从清晨走到傍晚，看看小树的影子方向和长短怎么变。太阳东升西落，影子总在对面。",
    tasks: [
      "任务 1：把太阳拖到影子最短的时候",
      "任务 2：让影子指向东边",
      "任务 3：让影子变得很长很长（超过树高两倍半）",
    ],
  },
  seasons: {
    title: "🔬 探索：地球四季",
    guide: "拖动地球绕太阳转一圈。注意看：地轴一直斜着，方向不变，北半球的季节却在变。",
    tasks: [
      "任务 1：把地球转到北半球是夏天的位置",
      "任务 2：把地球转到北半球是冬天的位置",
      "任务 3：转到太阳直射赤道的时候（春分或秋分）",
    ],
  },
};

let explore = null;

// iPad 旋转/窗口变化时分数条宽度变了，重新量一次免得把手位置偏掉。
window.addEventListener("resize", () => {
  if (explore?.kind === "fraction" && explore.refs?.rows) {
    for (const key of ["a", "b"]) {
      explore.refs.rows[key].barWidth = explore.refs.rows[key].bar.clientWidth;
    }
    paintExplore();
  }
});

// 每个可拖量是一条「运动通道」：x 显示值 / v 速度 / target 目标 / mode 阶段。
function makeChannel(value) {
  return { x: value, v: 0, target: value, mode: "idle", samples: [] };
}

function startExplore(node, purpose = "free") {
  stopExploreMotion();
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  explore = {
    node, kind: node.explore, purpose,
    taskIdx: 0, finished: false, entered: false,
    previousStars: state.stars[node.id] || 0,
    fraction: { a: { n: 1, d: 2 }, b: { n: 1, d: 4 } },
    hour: 8,
    month: 1,
    refs: null,
    motion: {
      reduced, raf: 0, lastTs: 0,
      dragging: null, sliderPointer: false, resetting: false,
      snapKey: "", observeKey: "", observeText: "", clockKey: "",
      scalar: makeChannel(node.explore === "shadow" ? 8 : 1),
      bars: { a: makeChannel(1 / 2), b: makeChannel(1 / 4) },
    },
  };
  sound.play("tap");
  renderExplore();
}

function stopExploreMotion() {
  if (explore?.motion?.raf) cancelAnimationFrame(explore.motion.raf);
  if (explore?.motion) explore.motion.raf = 0;
}

// 进入下一任务时把舞台滑回起始状态（弹簧滑行，而不是瞬间跳变）。
function exploreTaskReset() {
  if (!explore) return;
  const m = explore.motion;
  m.resetting = true;
  if (explore.kind === "fraction") {
    if (explore.taskIdx === 0) explore.fraction = { a: { n: 1, d: 2 }, b: { n: 1, d: 4 } };
    if (explore.taskIdx === 1) explore.fraction = { a: { n: 3, d: 4 }, b: { n: 1, d: 2 } };
    if (explore.taskIdx === 2) explore.fraction = { a: { n: 1, d: 2 }, b: { n: 2, d: 4 } };
    for (const key of ["a", "b"]) {
      const f = explore.fraction[key];
      m.bars[key].target = f.n / f.d;
      m.bars[key].mode = m.reduced ? "idle" : "spring";
      if (m.reduced) m.bars[key].x = m.bars[key].target;
    }
  } else if (explore.kind === "shadow") {
    explore.hour = [8, 9, 12][explore.taskIdx] ?? 9;
    m.scalar.target = explore.hour;
    m.scalar.mode = m.reduced ? "idle" : "spring";
    if (m.reduced) m.scalar.x = m.scalar.target;
  } else if (explore.kind === "seasons") {
    explore.month = [1, 7, 7][explore.taskIdx] ?? 1;
    m.scalar.target = unwrapMonth(explore.month, m.scalar.x);
    m.scalar.mode = m.reduced ? "idle" : "spring";
    if (m.reduced) m.scalar.x = m.scalar.target;
  }
}

function exploreCurrentDone() {
  if (!explore || explore.finished) return false;
  if (explore.kind === "fraction") {
    return fractionTaskDone(explore.taskIdx, explore.fraction.a, explore.fraction.b);
  }
  if (explore.kind === "shadow") return shadowTaskDone(explore.taskIdx, explore.hour);
  return seasonTaskDone(explore.taskIdx, explore.month);
}

// 逻辑值变化后检查任务：达成则庆祝并滑入下一任务，全部完成则结算。
// resetting（滑回起始状态）期间不判定，免得滑行途中误触发。
function exploreCheckTask() {
  if (!explore || explore.finished || explore.motion.resetting) return false;
  if (!exploreCurrentDone()) return false;
  explore.motion.dragging = null;
  sound.play("correct");
  particles(window.innerWidth / 2, window.innerHeight * 0.3, 60);
  if (explore.taskIdx >= EXPLORE_TASKS_PER_NODE - 1) {
    finishExplore();
    return true;
  }
  toast(`任务 ${explore.taskIdx + 1} 完成！🎉`);
  explore.taskIdx += 1;
  exploreTaskReset();
  renderExplore();
  ensureExploreLoop();
  return true;
}

function finishExplore() {
  const node = explore.node;
  const firstPass = explore.previousStars === 0;
  const points = firstPass ? EXPLORE_POINTS_FIRST : EXPLORE_POINTS_REPEAT;
  explore.finished = true;
  explore.earnedPoints = points;
  state.stars[node.id] = 3;
  state.points += points;
  if (firstPass) state.daily.newDone = true;
  if (explore.purpose === "free" || !firstPass) state.daily.freeDone = true;
  touchStudyDay();
  checkDailyReward();
  save();
  sound.play("fanfare");
  stopExploreMotion();
  renderExplore();
  particles(window.innerWidth / 2, window.innerHeight * 0.32, 120);
}

/* ---------- 舞台骨架（只建一次，拖动中不重渲染） ---------- */

function fractionCellsHtml(d) {
  return Array.from({ length: d }, () => `<span class="frac-cell"></span>`).join("");
}

function fractionBarHtml(label, f, barKey, locked) {
  const stepper = (field, value) => `
    <span class="frac-stepper">
      <button type="button" class="frac-btn" data-action="explore-frac" data-bar="${barKey}" data-field="${field}" data-delta="-1" ${locked ? "disabled" : ""}>−</button>
      <b data-frac-num="${field}">${value}</b>
      <button type="button" class="frac-btn" data-action="explore-frac" data-bar="${barKey}" data-field="${field}" data-delta="1" ${locked ? "disabled" : ""}>＋</button>
    </span>`;
  return `
  <div class="frac-row" data-frac-row="${barKey}">
    <div class="frac-label">${label}<span class="frac-value" data-frac-value>${f.n}/${f.d}</span>${locked ? `<span class="frac-lock">🔒 先别动它</span>` : ""}</div>
    <div class="frac-bar ${locked ? "locked" : ""}" data-frac-bar="${barKey}" role="slider"
      aria-label="${label} ${f.n} 分之 ${f.d}">
      <div class="frac-fill"></div>
      <div class="frac-cells">${fractionCellsHtml(f.d)}</div>
      <div class="frac-handle" aria-hidden="true"></div>
    </div>
    <div class="frac-controls">
      <span>分子 ${stepper("n", f.n)}</span>
      <span>分母 ${stepper("d", f.d)}</span>
    </div>
  </div>`;
}

function exploreStageHtml() {
  if (explore.kind === "fraction") {
    const { a, b } = explore.fraction;
    return `
    <div class="explore-stage fraction-stage">
      ${fractionBarHtml("第一条", a, "a", explore.taskIdx < 2)}
      ${fractionBarHtml("第二条", b, "b", false)}
      <p class="explore-observe"></p>
      <p class="explore-tip">小提示：直接在分数条上拖动，涂色会跟着手指滑，松手自动吸到整格。</p>
    </div>`;
  }
  if (explore.kind === "shadow") {
    const { treeX, groundY } = SHADOW_SCENE;
    return `
    <div class="explore-stage">
      <svg class="explore-svg" id="shadow-svg" viewBox="0 0 800 380" role="img" aria-label="太阳与影子">
        <defs>
          <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            <stop id="sky-top" offset="0" stop-color="#bfe6ff"/>
            <stop id="sky-bottom" offset="1" stop-color="#fff6d8"/>
          </linearGradient>
          <radialGradient id="sun-glow-grad">
            <stop offset="0" stop-color="rgba(255,214,90,.85)"/>
            <stop offset="1" stop-color="rgba(255,214,90,0)"/>
          </radialGradient>
        </defs>
        <rect width="800" height="380" fill="url(#sky)" rx="24"/>
        <path d="M 740 300 Q 400 -40 60 300" fill="none" stroke="#ffd968" stroke-width="4" stroke-dasharray="2 12" stroke-linecap="round" opacity=".8"/>
        <rect y="${groundY}" width="800" height="50" fill="#a9cf9b"/>
        <rect y="${groundY}" width="800" height="7" fill="#8fbf7f"/>
        <polygon id="shadow-poly" points="" fill="rgba(58,80,105,.5)"/>
        <rect x="${treeX - 9}" y="270" width="18" height="62" rx="7" fill="#8d5a2b"/>
        <circle cx="${treeX}" cy="215" r="58" fill="#4caf50"/>
        <circle cx="${treeX - 42}" cy="243" r="38" fill="#66bb6a"/>
        <circle cx="${treeX + 42}" cy="243" r="38" fill="#388e3c"/>
        <text x="${treeX}" y="227" font-size="42" text-anchor="middle">🌳</text>
        <g id="shadow-sun" class="explore-draggable">
          <circle class="snap-ring" r="52" fill="none" stroke="#ffb52e" stroke-width="4" opacity="0"/>
          <circle class="sun-glow" r="72" fill="url(#sun-glow-grad)"/>
          <g class="sun-rays" stroke="#f2a007" stroke-width="5" stroke-linecap="round" opacity=".75">
            ${Array.from({ length: 8 }, (_, i) => {
              const a = (i / 8) * Math.PI * 2;
              return `<line x1="${Math.cos(a) * 40}" y1="${Math.sin(a) * 40}" x2="${Math.cos(a) * 52}" y2="${Math.sin(a) * 52}"/>`;
            }).join("")}
          </g>
          <circle r="31" fill="#ffcf3f" stroke="#f2a007" stroke-width="4"/>
          <text y="11" font-size="32" text-anchor="middle">☀️</text>
        </g>
        <text x="46" y="362" font-size="22" font-weight="700" fill="#33691e">⬅ 西 · 日落</text>
        <text x="648" y="362" font-size="22" font-weight="700" fill="#33691e">日出 · 东 ➡</text>
      </svg>
      <div class="explore-slider-row">
        <span>🌅 6:00</span>
        <input id="shadow-range" type="range" min="6" max="18" step="0.01" value="${explore.hour}" aria-label="时刻">
        <span>18:00 🌇</span>
        <b class="explore-clock"></b>
      </div>
      <p class="explore-observe"></p>
      <p class="explore-tip">小提示：直接拖动太阳，或者拉下面的滑杆；甩一下松手，太阳还会自己滑一段。</p>
    </div>`;
  }
  // 地球四季
  const { cx, cy, rx, ry } = SEASON_SCENE;
  const tilt = (23.5 * Math.PI) / 180;
  const ax = Math.sin(tilt) * 62;
  const ay = Math.cos(tilt) * 62;
  return `
  <div class="explore-stage">
    <svg class="explore-svg" id="season-svg" viewBox="0 0 800 390" role="img" aria-label="地球公转与四季">
      <defs>
        <radialGradient id="sun-glow-grad-2">
          <stop offset="0" stop-color="rgba(255,214,90,.8)"/>
          <stop offset="1" stop-color="rgba(255,214,90,0)"/>
        </radialGradient>
      </defs>
      <rect id="season-bg" width="800" height="390" fill="#102a4c" rx="24"/>
      ${Array.from({ length: 36 }, (_, i) => `<circle cx="${(i * 137) % 800}" cy="${(i * 89) % 390}" r="${1 + (i % 3)}" fill="rgba(255,255,255,.75)"/>`).join("")}
      <ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="3" stroke-dasharray="2 10" stroke-linecap="round"/>
      ${SEASON_SNAP_MONTHS.map((m) => {
        const p = earthPositionForMonth(m);
        const label = { 3.2: "春分", 6.2: "夏至", 9.2: "秋分", 12.2: "冬至" }[m];
        return `<circle cx="${p.x}" cy="${p.y}" r="5" fill="rgba(255,224,130,.9)"/>
          <text x="${p.x}" y="${p.y - 16}" font-size="16" font-weight="700" fill="#ffe082" text-anchor="middle">${label}</text>`;
      }).join("")}
      <circle cx="${cx}" cy="${cy}" r="78" fill="url(#sun-glow-grad-2)"/>
      <circle cx="${cx}" cy="${cy}" r="36" fill="#ffcf3f" stroke="#f2a007" stroke-width="4"/>
      <text x="${cx}" y="${cy + 12}" font-size="34" text-anchor="middle">☀️</text>
      <line id="season-sunline" x1="${cx}" y1="${cy}" x2="${cx}" y2="${cy}" stroke="rgba(255,217,104,.65)" stroke-width="3" stroke-dasharray="6 7"/>
      <g id="season-earth" class="explore-draggable">
        <circle class="snap-ring" r="50" fill="none" stroke="#ffe082" stroke-width="4" opacity="0"/>
        <circle class="earth-glow" r="46" fill="rgba(120,200,255,.22)"/>
        <circle r="30" fill="#4a90d9" stroke="#bfe6ff" stroke-width="3"/>
        <path id="earth-shade" d="M 0 -30 A 30 30 0 0 1 0 30 Z" fill="rgba(10,25,55,.45)"/>
        <line x1="${-ax}" y1="${ay}" x2="${ax}" y2="${-ay}" stroke="#ffe082" stroke-width="4" stroke-linecap="round"/>
        <circle cx="${ax}" cy="${-ay}" r="6" fill="#ffe082"/>
        <text x="${ax + 12}" y="${-ay + 4}" font-size="17" font-weight="800" fill="#ffe082">北极</text>
        <text y="11" font-size="30" text-anchor="middle">🌍</text>
      </g>
      <text x="400" y="34" font-size="20" font-weight="700" fill="#dbeafe" text-anchor="middle">地轴倾斜 23.5°，方向一直不变</text>
    </svg>
    <div class="explore-slider-row">
      <span>1 月</span>
      <input id="season-range" type="range" min="1" max="12" step="0.01" value="${explore.month}" aria-label="月份">
      <span>12 月</span>
      <b class="explore-clock"></b>
    </div>
    <p class="explore-observe"></p>
    <p class="explore-tip">小提示：直接拖动地球绕太阳转，或者拉月份滑杆；转到春分/夏至等关键点会轻轻吸附。</p>
  </div>`;
}

function exploreTaskHtml() {
  const meta = EXPLORE_META[explore.kind];
  const dots = Array.from({ length: EXPLORE_TASKS_PER_NODE }, (_, i) =>
    `<span class="explore-dot ${i < explore.taskIdx ? "done" : i === explore.taskIdx ? "now" : ""}">${i < explore.taskIdx ? "✅" : i + 1}</span>`).join("");
  return `<div class="explore-task-dots">${dots}</div><p>${meta.tasks[explore.taskIdx]}</p>`;
}

function renderExplore() {
  const node = explore.node;
  const meta = EXPLORE_META[explore.kind];
  const subject = SUBJECTS.find((s) => s.key === node.subject);
  app.innerHTML = `
  <section class="page explore-page">
    <div class="page-head">
      <button type="button" class="back-btn" data-action="explore-back">← 回路线</button>
      <h1>${meta.title}</h1>
      <span class="pill">${gradeName(node.grade)} · ${subject.icon} ${subject.name}</span>
      <span class="pill">⭐ ${totalStars()}</span>
      <span class="pill">🐾 ${state.points}</span>
    </div>
    <p class="explore-guide">${meta.guide}</p>
    <div id="explore-stage" class="${explore.entered ? "" : "stage-enter"}">${exploreStageHtml()}</div>
    ${explore.finished ? `
    <div class="explore-finish">
      <div class="result-stars">⭐⭐⭐</div>
      <h2>探索完成！🔬</h2>
      <p>三个引导任务全部完成，获得 🐾 +${explore.earnedPoints} 分，节点三星通关。</p>
      ${pendingDailyCard ? `<button type="button" class="primary-btn" data-action="claim-daily-card">🎁 今日任务动物卡</button>` : ""}
      <div class="result-actions">
        <button type="button" class="ghost-btn" data-action="explore-again">再玩一次</button>
        <button type="button" class="primary-btn" data-action="explore-back">回路线</button>
        <button type="button" class="ghost-btn" data-action="go-home">🗺️ 回地图</button>
      </div>
    </div>` : `
    <div class="explore-task" id="explore-task">${exploreTaskHtml()}</div>`}
  </section>`;
  explore.entered = true;
  cacheExploreRefs();
  bindExplorePointer();
  paintExplore();
}

// 元素引用只查一次；拖动帧里直接用引用改 transform，不查 DOM、不重渲染。
function cacheExploreRefs() {
  const q = (sel) => app.querySelector(sel);
  const refs = {
    observe: q(".explore-observe"),
    clock: q(".explore-clock"),
    slider: q("#shadow-range") || q("#season-range"),
    svg: q(".explore-svg"),
  };
  if (explore.kind === "fraction") {
    refs.rows = {};
    for (const key of ["a", "b"]) {
      const row = q(`[data-frac-row="${key}"]`);
      refs.rows[key] = {
        row,
        bar: row.querySelector("[data-frac-bar]"),
        fill: row.querySelector(".frac-fill"),
        cells: row.querySelector(".frac-cells"),
        handle: row.querySelector(".frac-handle"),
        value: row.querySelector("[data-frac-value]"),
        nums: {
          n: row.querySelector('[data-frac-num="n"]'),
          d: row.querySelector('[data-frac-num="d"]'),
        },
        barWidth: row.querySelector("[data-frac-bar]").clientWidth,
      };
    }
  } else if (explore.kind === "shadow") {
    refs.sun = q("#shadow-sun");
    refs.sunGlow = q(".sun-glow");
    refs.snapRing = q("#shadow-sun .snap-ring");
    refs.shadowPoly = q("#shadow-poly");
    refs.skyTop = q("#sky-top");
    refs.skyBottom = q("#sky-bottom");
  } else {
    refs.earth = q("#season-earth");
    refs.earthGlow = q(".earth-glow");
    refs.snapRing = q("#season-earth .snap-ring");
    refs.sunLine = q("#season-sunline");
    refs.seasonBg = q("#season-bg");
    refs.earthShade = q("#earth-shade");
  }
  explore.refs = refs;
  explore.motion.observeKey = "";
  explore.motion.observeText = "";
  explore.motion.clockKey = "";
}

/* ---------- 逐帧绘制（只动 transform/opacity，文字低频更新） ---------- */

function setExploreObserve(text, bucketKey) {
  const m = explore.motion;
  const el = explore.refs?.observe;
  if (!el || m.observeText === text) return;
  const bucketChanged = m.observeKey !== bucketKey;
  m.observeText = text;
  m.observeKey = bucketKey;
  el.textContent = `👀 ${text}`;
  if (bucketChanged && !m.reduced) {
    el.classList.remove("observe-in");
    void el.offsetWidth; // 重启动画（仅桶变化时，非逐帧）
    el.classList.add("observe-in");
  }
}

function setExploreClock(text, key) {
  const m = explore.motion;
  const el = explore.refs?.clock;
  if (!el || m.clockKey === key) return;
  m.clockKey = key;
  el.textContent = text;
}

function paintSlider(value, min, max) {
  const slider = explore.refs?.slider;
  if (!slider) return;
  if (!explore.motion.sliderPointer) slider.value = String(clampValue(value, min, max));
  const pct = ((clampValue(value, min, max) - min) / (max - min)) * 100;
  slider.style.setProperty("--fill", `${pct}%`);
}

// 天空颜色随时刻渐变：清晨暖橙 → 正午明蓝 → 傍晚晚霞。
const SKY_STOPS = [
  { t: 0, top: [255, 183, 140], bottom: [255, 236, 200] },
  { t: 0.5, top: [140, 205, 255], bottom: [255, 246, 216] },
  { t: 1, top: [255, 150, 120], bottom: [255, 214, 170] },
];
function skyColor(t, which) {
  const [a, b] = t < 0.5 ? [SKY_STOPS[0], SKY_STOPS[1]] : [SKY_STOPS[1], SKY_STOPS[2]];
  const k = (t - a.t) / (b.t - a.t);
  const c = a[which].map((v, i) => Math.round(v + (b[which][i] - v) * k));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

function paintExplore() {
  if (!explore?.refs) return;
  const m = explore.motion;
  const grabbing = Boolean(m.dragging);
  if (explore.kind === "fraction") {
    const { a, b } = explore.fraction;
    for (const key of ["a", "b"]) {
      const ch = m.bars[key];
      const r = explore.refs.rows[key];
      const ratio = clampValue(ch.x, -0.06, 1.06);
      r.fill.style.transform = `scaleX(${Math.max(0, ratio)})`;
      r.handle.style.transform = `translate3d(${ratio * r.barWidth}px, -50%, 0)`;
      r.handle.style.opacity = key === "a" && explore.taskIdx < 2 ? "0" : "1";
      r.bar.classList.toggle("grabbing", grabbing && m.dragging?.barKey === key);
    }
    const cmp = compareFraction(a, b);
    const observe = fractionEqual(a, b)
      ? `两条一样长！${a.n}/${a.d} = ${b.n}/${b.d}，分子分母同时乘或除以同一个数，分数大小不变。`
      : cmp > 0
        ? `第一条更长：${a.n}/${a.d} > ${b.n}/${b.d}。涂色部分越长，分数越大。`
        : `第二条更长：${b.n}/${b.d} > ${a.n}/${a.d}。涂色部分越长，分数越大。`;
    setExploreObserve(observe, `${a.n}/${a.d}|${b.n}/${b.d}`);
    return;
  }
  if (explore.kind === "shadow") {
    const hour = clampValue(m.scalar.x, 6, 18);
    const g = shadowGeometry(hour);
    // 太阳 x 按显示时刻线性外推，拖过头时橡皮筋式探出一点再弹回。
    const sunX = SHADOW_SCENE.sunEastX
      + ((SHADOW_SCENE.sunWestX - SHADOW_SCENE.sunEastX) * (m.scalar.x - 6)) / 12;
    const scale = grabbing ? 1.14 : 1;
    explore.refs.sun.style.transform =
      `translate3d(${sunX}px, ${g.sunY}px, 0) scale(${scale})`;
    explore.refs.sunGlow.style.opacity = grabbing ? "1" : "0.75";
    const { treeX, groundY } = SHADOW_SCENE;
    const endX = g.shadowEndX;
    const spread = 14 + Math.min(26, g.lengthPx * 0.08);
    explore.refs.shadowPoly.setAttribute("points",
      `${treeX - 15},${groundY} ${treeX + 15},${groundY} ${endX + spread},${groundY + 17} ${endX - spread},${groundY + 17}`);
    explore.refs.shadowPoly.style.opacity = String(0.55 + Math.sin(((hour - 6) / 12) * Math.PI) * 0.45);
    const t = (hour - 6) / 12;
    explore.refs.skyTop.setAttribute("stop-color", skyColor(t, "top"));
    explore.refs.skyBottom.setAttribute("stop-color", skyColor(t, "bottom"));
    setExploreClock(`${g.period} ${g.timeLabel}`, g.timeLabel);
    paintSlider(hour, 6, 18);
    const observe = `现在是${g.period} ${g.timeLabel}，太阳高度约 ${Math.round(g.altitudeDeg)}°，`
      + `影子指向${g.direction}边，长度约是树高的 ${g.lengthRatio.toFixed(1)} 倍。`
      + (hour >= 11 && hour <= 13 ? "正午太阳最高，影子最短！" : "太阳越低，影子越长。");
    setExploreObserve(observe, `${g.period}|${g.direction}|${hour >= 11 && hour <= 13}`);
    return;
  }
  // 地球四季
  const month = normalizeMonth(m.scalar.x);
  const info = seasonInfo(month);
  const pos = earthPositionForMonth(m.scalar.x);
  const scale = grabbing ? 1.14 : 1;
  explore.refs.earth.style.transform =
    `translate3d(${pos.x}px, ${pos.y}px, 0) scale(${scale})`;
  explore.refs.earthGlow.style.opacity = grabbing ? "1" : "0.7";
  explore.refs.sunLine.setAttribute("x2", pos.x.toFixed(1));
  explore.refs.sunLine.setAttribute("y2", pos.y.toFixed(1));
  // 夜半球背向太阳：阴影半圆转到远离太阳的一侧。
  const awayDeg = (Math.atan2(pos.y - SEASON_SCENE.cy, pos.x - SEASON_SCENE.cx) * 180) / Math.PI;
  explore.refs.earthShade.setAttribute("transform", `rotate(${awayDeg.toFixed(1)})`);
  const seasonEmoji = { 春: "🌸", 夏: "☀️", 秋: "🍂", 冬: "❄️" }[info.season];
  setExploreClock(`${Math.round(month)} 月 · 北半球${info.season}天 ${seasonEmoji}`,
    `${Math.round(month)}|${info.season}`);
  paintSlider(month, 1, 12);
  const observe = `${Math.round(month)} 月，太阳直射${info.point}（纬度约 ${Math.round(info.subsolarLat)}°），`
    + `北半球是${info.season}天${seasonEmoji}，南半球正好相反。地轴一直倾斜 23.5°、方向不变。`;
  setExploreObserve(observe, `${Math.round(month)}|${info.season}|${info.point}`);
}

/* ---------- 运动积分（弹簧跟随 / 惯性 / 吸附回位） ---------- */

// 通道参数：跟随弹簧、回位弹簧、惯性摩擦、吸附点与阈值、边界。
function channelConfig(kind, barKey) {
  if (kind === "fraction") {
    const d = explore.fraction[barKey].d;
    return {
      min: 0, max: 1, friction: 3.2, maxVelocity: 3.5, settleVelocity: 0.12,
      // 吸附到逻辑整格（不用显示值反算，避免 2.5 这类浮点边缘舍错格）。
      snapTargets: () => [explore.fraction[barKey].n / d],
      snapThreshold: 1, eps: 0.0008,
    };
  }
  if (kind === "shadow") {
    return {
      min: 6, max: 18, friction: 2.6, maxVelocity: 7, settleVelocity: 0.35,
      snapTargets: () => Array.from({ length: 13 }, (_, i) => 6 + i),
      snapThreshold: 0.38, eps: 0.004,
    };
  }
  return {
    min: -Infinity, max: Infinity, friction: 1.9, maxVelocity: 9, settleVelocity: 0.3,
    snapTargets: (x) => {
      const base = Math.round((x - 6) / 12) * 12;
      const keys = SEASON_SNAP_MONTHS.flatMap((mm) => [mm + base - 12, mm + base, mm + base + 12]);
      const ints = Array.from({ length: 13 }, (_, i) => Math.floor(x) - 6 + i);
      return [...keys, ...ints];
    },
    snapThreshold: 0.45, eps: 0.004,
  };
}

function stepChannel(ch, cfg, dt) {
  const m = explore.motion;
  if (ch.mode === "idle") return;
  if (m.reduced) {
    ch.x = ch.target; ch.v = 0; ch.mode = "idle";
    return;
  }
  if (ch.mode === "drag" || ch.mode === "slider") {
    // 跟随弹簧：略带滞后，像有重量，但不拖沓。
    const s = springStep(ch, ch.target, dt, { stiffness: 190, damping: 25 });
    ch.x = s.x; ch.v = s.v;
    return;
  }
  if (ch.mode === "inertia") {
    const s = inertiaStep(ch, dt, cfg.friction);
    ch.x = s.x; ch.v = s.v;
    if (ch.x < cfg.min || ch.x > cfg.max) {
      // 滑过边界：转弹簧回位，速度保留形成回弹。
      ch.target = clampValue(ch.x, cfg.min, cfg.max);
      ch.mode = "spring";
    } else if (Math.abs(ch.v) <= cfg.settleVelocity) {
      releaseChannel(ch, cfg, 0);
    }
    return;
  }
  // spring：吸附/回位/滑回起始，略欠阻尼带一点回弹。
  const s = springStep(ch, ch.target, dt, { stiffness: 150, damping: 18 });
  ch.x = s.x; ch.v = s.v;
  if (springSettled(ch, ch.target, cfg.eps, cfg.eps * 8)) {
    ch.x = ch.target; ch.v = 0; ch.mode = "idle";
  }
}

// 松手：有速度先惯性滑行；慢下来（或没速度）时吸附到最近关键点再弹簧停稳。
function releaseChannel(ch, cfg, velocity) {
  const m = explore.motion;
  if (m.reduced) {
    const snap = snapTo(clampValue(ch.target, cfg.min, cfg.max), cfg.snapTargets(ch.x), cfg.snapThreshold);
    ch.x = ch.target = snap.value; ch.v = 0; ch.mode = "idle";
    if (snap.snapped) snapFeedback();
    return;
  }
  if (ch.x < cfg.min || ch.x > cfg.max) {
    ch.target = clampValue(ch.x, cfg.min, cfg.max);
    ch.v = velocity;
    ch.mode = "spring";
    return;
  }
  if (Math.abs(velocity) > cfg.settleVelocity) {
    ch.v = clampValue(velocity, -cfg.maxVelocity, cfg.maxVelocity);
    ch.mode = "inertia";
    ch.flinging = true; // 惯性滑行中逻辑值跟随显示值（分数条跨格更新）
    return;
  }
  const rest = inertiaRestPosition(ch.x, velocity, cfg.friction);
  const snap = snapTo(clampValue(rest, cfg.min, cfg.max), cfg.snapTargets(ch.x), cfg.snapThreshold);
  ch.target = snap.value;
  ch.mode = "spring";
  if (snap.snapped) snapFeedback();
}

// 吸附反馈：关键点光圈脉冲 + 轻声「啵」。
function snapFeedback() {
  const ring = explore.refs?.snapRing;
  if (ring && !explore.motion.reduced) {
    ring.classList.remove("snap-pulse");
    void ring.getBoundingClientRect();
    ring.classList.add("snap-pulse");
  }
  sound.play("pop");
}

function syncExploreLogical() {
  const m = explore.motion;
  if (explore.kind === "shadow") {
    explore.hour = clampValue(m.scalar.x, 6, 18);
  } else if (explore.kind === "seasons") {
    explore.month = normalizeMonth(m.scalar.x);
  }
  if (explore.kind === "fraction" && !m.resetting) {
    // 拖动/步进时逻辑值已按整格更新；惯性滑行跨格时在这里同步。
    for (const key of ["a", "b"]) {
      const ch = m.bars[key];
      if (!ch.flinging) continue;
      if (ch.mode === "idle") { ch.flinging = false; continue; }
      const f = explore.fraction[key];
      const n = Math.max(0, Math.min(f.d, Math.round(clampValue(ch.x, 0, 1) * f.d)));
      if (n !== f.n) { f.n = n; sound.play("tap"); syncFractionLabels(key); }
    }
  }
}

function exploreChannels() {
  if (explore.kind === "fraction") {
    return [["a", explore.motion.bars.a], ["b", explore.motion.bars.b]];
  }
  return [[null, explore.motion.scalar]];
}

function ensureExploreLoop() {
  const m = explore?.motion;
  if (!m || m.raf) return;
  m.lastTs = performance.now();
  m.raf = requestAnimationFrame(exploreFrame);
}

function exploreFrame(ts) {
  if (!explore || explore.finished) { if (explore) explore.motion.raf = 0; return; }
  const m = explore.motion;
  m.raf = 0;
  if (!explore.refs?.observe?.isConnected) return; // 已离开探索页
  const dt = Math.min(0.05, Math.max(0.001, (ts - m.lastTs) / 1000));
  m.lastTs = ts;
  for (const [barKey, ch] of exploreChannels()) {
    stepChannel(ch, channelConfig(explore.kind, barKey), dt);
  }
  syncExploreLogical();
  paintExplore();
  if (m.resetting && exploreChannels().every(([, ch]) => ch.mode === "idle")) {
    m.resetting = false;
  }
  if (exploreCheckTask()) return; // 已进入下一任务/结算，循环由那边续上
  const active = Boolean(m.dragging)
    || exploreChannels().some(([, ch]) => ch.mode !== "idle");
  if (active) ensureExploreLoop();
}

/* ---------- 拖动与滑杆绑定 ---------- */

function bindExplorePointer() {
  if (!explore || explore.finished) return;
  if (explore.kind === "fraction") {
    for (const key of ["a", "b"]) {
      const r = explore.refs.rows[key];
      if (key === "a" && explore.taskIdx < 2) continue; // 第一条锁定
      bindFractionDrag(r.bar, key);
    }
    return;
  }
  bindScalarDrag(explore.refs.svg);
  bindExploreSlider();
}

// 通用拖动：pointerdown 抓取，window 上跟 move/up（不做指针捕获，
// 避免 Chrome 把 click 重定向走的老问题）；采样算松手速度。
function beginDrag(event, channel, onTarget) {
  const m = explore.motion;
  if (m.dragging) return;
  event.preventDefault();
  channel.mode = "drag";
  channel.samples = [];
  m.dragging = { pointerId: event.pointerId, channel, onTarget };
  const move = (e) => {
    if (!explore || m.dragging?.pointerId !== e.pointerId) return;
    onTarget(e);
    channel.samples.push({ t: performance.now(), value: channel.target });
    if (channel.samples.length > 24) channel.samples.shift();
    ensureExploreLoop();
  };
  const up = (e) => {
    if (m.dragging?.pointerId !== e.pointerId) return;
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", up);
    window.removeEventListener("pointercancel", up);
    const barKey = m.dragging.barKey ?? null;
    m.dragging = null;
    const velocity = estimateVelocity(channel.samples, performance.now());
    releaseChannel(channel, channelConfig(explore.kind, barKey), velocity);
    ensureExploreLoop();
    paintExplore();
  };
  m.dragging.barKey = onTarget.barKey ?? null;
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", up);
  onTarget(event);
  channel.samples.push({ t: performance.now(), value: channel.target });
  ensureExploreLoop();
  paintExplore();
}

function bindFractionDrag(bar, barKey) {
  bar.addEventListener("pointerdown", (event) => {
    const rect = bar.getBoundingClientRect();
    explore.refs.rows[barKey].barWidth = rect.width;
    const ch = explore.motion.bars[barKey];
    const onTarget = (e) => {
      const raw = (e.clientX - rect.left) / rect.width;
      ch.target = rubberBand(raw, 0, 1, 0.32); // 拖过头橡皮筋阻尼
      // 逻辑值按整格吸附，涂色动画连续跟随。
      const f = explore.fraction[barKey];
      const n = Math.max(0, Math.min(f.d, Math.round(clampValue(raw, 0, 1) * f.d)));
      if (n !== f.n) {
        f.n = n;
        sound.play("tap");
        syncFractionLabels(barKey);
      }
    };
    onTarget.barKey = barKey;
    beginDrag(event, ch, onTarget);
  });
}

function syncFractionLabels(barKey) {
  const f = explore.fraction[barKey];
  const r = explore.refs.rows[barKey];
  r.value.textContent = `${f.n}/${f.d}`;
  r.nums.n.textContent = f.n;
  r.nums.d.textContent = f.d;
  if (!explore.motion.reduced) {
    r.value.classList.remove("value-pop");
    void r.value.offsetWidth;
    r.value.classList.add("value-pop");
  }
}

function bindScalarDrag(svg) {
  if (!svg) return;
  svg.addEventListener("pointerdown", (event) => {
    const rect = svg.getBoundingClientRect();
    const ch = explore.motion.scalar;
    const onTarget = (e) => {
      if (explore.kind === "shadow") {
        const x = ((e.clientX - rect.left) / rect.width) * SHADOW_SCENE.width;
        const rawHour = hourFromSunX(x); // 太阳越往西时间越晚
        ch.target = rubberBand(rawHour, 6, 18, 0.32);
        // 拖过整点时轻吸附提示（光圈 + 轻声），不强行停住。
        const near = Math.round(ch.target);
        const key = Math.abs(ch.target - near) < 0.07 ? `h${near}` : "";
        if (key && key !== explore.motion.snapKey) snapFeedback();
        explore.motion.snapKey = key;
      } else {
        const x = ((e.clientX - rect.left) / rect.width) * SEASON_SCENE.width;
        const y = ((e.clientY - rect.top) / rect.height) * SEASON_SCENE.height;
        ch.target = unwrapMonth(monthFromPoint(x, y), ch.x);
        const near = snapTo(ch.target, channelConfig("seasons", null).snapTargets(ch.x), 0.12);
        const key = near.snapped ? `m${near.target.toFixed(1)}` : "";
        if (key && key !== explore.motion.snapKey) snapFeedback();
        explore.motion.snapKey = key;
      }
    };
    beginDrag(event, ch, onTarget);
  });
}

function bindExploreSlider() {
  const slider = explore.refs.slider;
  if (!slider) return;
  const ch = explore.motion.scalar;
  slider.addEventListener("pointerdown", () => { explore.motion.sliderPointer = true; });
  slider.addEventListener("input", () => {
    const value = Number(slider.value);
    ch.target = explore.kind === "seasons" ? unwrapMonth(value, ch.x) : value;
    ch.mode = "slider";
    ensureExploreLoop();
  });
  slider.addEventListener("change", () => {
    // 指针拉滑杆松手后吸附整点/关键点；键盘微调不吸附，保留精度。
    if (explore.motion.sliderPointer) {
      releaseChannel(ch, channelConfig(explore.kind, null), 0);
    } else {
      ch.mode = "spring";
    }
    explore.motion.sliderPointer = false;
    ensureExploreLoop();
  });
}

// 分数步进按钮（事件委托调用）：逻辑值立即变，涂色弹簧滑过去。
function exploreFractionStep(barKey, field, delta) {
  if (!explore || explore.finished) return;
  const f = explore.fraction[barKey];
  if (field === "d") {
    f.d = Math.max(2, Math.min(8, f.d + delta));
    f.n = Math.min(f.n, f.d);
    explore.refs.rows[barKey].cells.innerHTML = fractionCellsHtml(f.d);
  } else {
    f.n = Math.max(0, Math.min(f.d, f.n + delta));
  }
  sound.play("tap");
  syncFractionLabels(barKey);
  const ch = explore.motion.bars[barKey];
  ch.target = f.n / f.d;
  ch.mode = explore.motion.reduced ? "idle" : "spring";
  if (explore.motion.reduced) ch.x = ch.target;
  ensureExploreLoop();
  paintExplore();
  exploreCheckTask();
}


/* ================= 爆卡 ================= */

function cardFrontHtml(card) {
  return `
    <div class="animal">${card.emoji}</div>
    <div class="card-name">${esc(card.name)}</div>
    <div class="card-en">${esc(card.english)}</div>
    <div class="card-info">🏠 ${esc(card.home)}<br>🍽️ ${esc(card.food)}<br>💡 ${esc(card.fact)}</div>
    <span class="rarity-tag ${card.rarity}">${RARITY_NAME[card.rarity]} · ${esc(card.habitat)}</span>`;
}

function openCardBurst(cardId, opts = {}) {
  const card = CARD_BY_ID.get(cardId);
  if (!card) return;
  sound.play("chest");
  let attempts = 0;
  overlayRoot.innerHTML = `
  <div class="overlay" role="dialog" aria-label="神秘动物卡">
    <div class="card-scene"><div class="card3d" id="burst-card">
      <div class="card-face card-back">？</div>
      <div class="card-face card-front ${card.rarity}">${cardFrontHtml(card)}</div>
    </div></div>
    <div class="card-quiz" id="card-quiz">
      <p>🎁 神秘卡出现！答对问题就能爆卡：<br>${esc(card.question.prompt)}</p>
      <div class="opts">
        ${card.question.options.map((opt, i) => `<button type="button" data-card-opt="${i}">${esc(opt)}</button>`).join("")}
      </div>
      <p class="clue" id="card-clue">💡 线索：${esc(card.question.hint || "")}</p>
    </div>
    <button type="button" class="primary-btn" id="card-close" style="display:none">收下卡片 🃏</button>
  </div>`;
  const finish = (lit) => {
    state.cards[card.id] = { obtainedAt: todayStr(), lit, source: opts.source || "chest" };
    if (opts.onObtained) opts.onObtained();
    if (card.rarity === "shiny") addPoints(POINTS.shinyCard, "获得闪卡");
    checkHabitatBonus();
    save();
    document.querySelector("#card-quiz").style.display = "none";
    const closeBtn = document.querySelector("#card-close");
    closeBtn.style.display = "";
    closeBtn.onclick = () => {
      overlayRoot.innerHTML = "";
      sound.play("tap");
      if (opts.onClose) opts.onClose();
      else renderRoute(viewGrade, viewSubject);
    };
  };
  const reveal = (lit) => {
    sound.play("sparkle");
    setTimeout(() => {
      document.querySelector("#burst-card").classList.add("flipped");
      sound.play("fanfare");
      particles(window.innerWidth / 2, window.innerHeight * 0.42,
        card.rarity === "shiny" ? 170 : card.rarity === "rare" ? 120 : 85);
      finish(lit);
    }, 320);
  };
  overlayRoot.querySelectorAll("[data-card-opt]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const chosen = card.question.options[Number(btn.dataset.cardOpt)];
      if (chosen === card.question.answer) {
        reveal(true);
      } else {
        attempts += 1;
        btn.classList.add("wrong");
        btn.disabled = true;
        sound.play("wrong");
        if (attempts === 1) {
          document.querySelector("#card-clue").style.display = "block";
          toast("再想想，看线索哦 💡");
        } else {
          toast(`答案是「${card.question.answer}」。${card.question.explain} 卡片先收下，复习答对后点亮 ✨`, 5200);
          reveal(false);
        }
      }
    });
  });
}


/* ================= 数独（新版式，六宫格 36 关 + 九宫格 81 关） ================= */

const SUDOKU_DIFF = { simple: "简单", normal: "普通", challenge: "挑战" };
let sudokuSize = 6;
let sudoku = null; // 当前局
let sudokuTimer = null;

function stopSudokuTimer() {
  if (sudokuTimer) { clearInterval(sudokuTimer); sudokuTimer = null; }
}
function fmtTime(sec) {
  return `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`;
}
function sudokuRecord(size, level) {
  return state.sudoku[`${size}-${level}`] || null;
}

function renderSudokuHome(size = sudokuSize) {
  stopSudokuTimer();
  sudoku = null;
  sudokuSize = size;
  const puzzles = listSudokuPuzzles(size);
  const done = puzzles.filter((pz) => sudokuRecord(size, pz.level)).length;
  app.innerHTML = `
  <section class="page sudoku-page">
    <div class="page-head">
      <button type="button" class="back-btn" data-action="go-home">← 回地图</button>
      <h1>🧩 数独探险</h1>
      <span class="pill">已完成 ${done}/${puzzles.length}</span>
      <span class="pill">🐾 ${state.points}</span>
    </div>
    <div class="sudoku-tabs">
      <button type="button" class="sudoku-tab ${size === 6 ? "on" : ""}" data-action="sudoku-tab" data-size="6">
        🌱 六宫格入门 · 36 关</button>
      <button type="button" class="sudoku-tab ${size === 9 ? "on" : ""}" data-action="sudoku-tab" data-size="9">
        🚀 九宫格挑战 · 81 关</button>
    </div>
    <p class="sudoku-rule">每行、每列、每个${size === 6 ? " 2×3 " : " 3×3 "}小宫格里，数字 1–${size} 都只能出现一次。完成一关有爪印币和星星哦！</p>
    <div class="sudoku-levels">
      ${puzzles.map((pz) => {
        const rec = sudokuRecord(size, pz.level);
        return `
        <button type="button" class="sudoku-level ${pz.difficulty} ${rec ? "done" : ""}"
          data-action="sudoku-start" data-size="${size}" data-level="${pz.level}">
          <span class="lv">${pz.level}</span>
          <span class="diff">${SUDOKU_DIFF[pz.difficulty]}</span>
          <span class="rec">${rec ? `${"⭐".repeat(rec.stars)} ${fmtTime(rec.bestSeconds)}` : ""}</span>
        </button>`;
      }).join("")}
    </div>
  </section>`;
}

function startSudoku(size, level) {
  const game = createSudokuGame({ size, level });
  sudoku = {
    size, level, game,
    entries: game.entries.map((row) => [...row]),
    notes: Array.from({ length: size }, () => Array.from({ length: size }, () => new Set())),
    selected: null, noteMode: false,
    hintsLeft: game.difficulty === "simple" ? 3 : game.difficulty === "normal" ? 2 : 1,
    hintsUsed: 0, mistakes: 0,
    startedAt: Date.now(), elapsed: 0, finished: false,
  };
  sound.play("tap");
  renderSudokuPlay();
  stopSudokuTimer();
  sudokuTimer = setInterval(() => {
    if (!sudoku || sudoku.finished) return;
    sudoku.elapsed = Math.floor((Date.now() - sudoku.startedAt) / 1000);
    const el = document.querySelector("#sudoku-clock");
    if (el) el.textContent = `⏱️ ${fmtTime(sudoku.elapsed)}`;
  }, 500);
}

function renderSudokuPlay() {
  const { size, level, game } = sudoku;
  const conflicts = findConflicts(sudoku.entries, game.givens, { size });
  const sel = sudoku.selected;
  const boxRows = size === 6 ? 2 : 3;
  const cells = [];
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      const v = sudoku.entries[r][c];
      const given = game.givens.has(cellKey(r, c));
      const sameUnit = sel && (sel.r === r || sel.c === c
        || (Math.floor(sel.r / boxRows) === Math.floor(r / boxRows)
          && Math.floor(sel.c / 3) === Math.floor(c / 3)));
      const notes = [...sudoku.notes[r][c]].sort();
      cells.push(`
      <button type="button" data-action="sudoku-cell" data-r="${r}" data-c="${c}"
        class="sudoku-cell ${given ? "given" : "entry"} ${sel && sel.r === r && sel.c === c ? "selected" : ""}
          ${sameUnit ? "same-unit" : ""} ${conflicts.has(cellKey(r, c)) ? "conflict" : ""}
          ${c % 3 === 2 && c !== size - 1 ? "box-right" : ""} ${r % boxRows === boxRows - 1 && r !== size - 1 ? "box-bottom" : ""}"
        aria-label="第${r + 1}行第${c + 1}列">
        ${v ? v : notes.length ? `<span class="notes">${notes.join(" ")}</span>` : ""}
      </button>`);
    }
  }
  const remaining = (n) => size - sudoku.entries.flat().filter((v) => v === n).length;
  app.innerHTML = `
  <section class="page sudoku-page">
    <div class="page-head">
      <button type="button" class="back-btn" data-action="sudoku-home">← 选关</button>
      <h1>🧩 ${size === 6 ? "六宫格" : "九宫格"} · 第 ${level} 关</h1>
      <span class="pill">${SUDOKU_DIFF[game.difficulty]}</span>
      <span class="pill" id="sudoku-clock">⏱️ ${fmtTime(sudoku.elapsed)}</span>
      <span class="pill">💡 提示剩 ${sudoku.hintsLeft}</span>
    </div>
    <div class="sudoku-layout">
      <div class="sudoku-board size-${size}" style="--n:${size}">${cells.join("")}</div>
      <div class="sudoku-side">
        <p class="sudoku-tip" id="sudoku-tip">${sel ? "选一个数字填进去吧！" : "先点一个空格，再选数字。"}</p>
        <div class="sudoku-pad">
          ${Array.from({ length: size }, (_, i) => i + 1).map((n) => `
            <button type="button" class="sudoku-num" data-action="sudoku-num" data-num="${n}"
              ${remaining(n) <= 0 ? "disabled" : ""}>${n}<small>${remaining(n) > 0 ? `剩${remaining(n)}` : "✓"}</small></button>`).join("")}
        </div>
        <div class="sudoku-tools">
          <button type="button" class="ghost-btn ${sudoku.noteMode ? "on" : ""}" data-action="sudoku-note">✏️ 候选数${sudoku.noteMode ? "开" : "关"}</button>
          <button type="button" class="ghost-btn" data-action="sudoku-erase">⌫ 擦掉</button>
          <button type="button" class="ghost-btn" data-action="sudoku-hint" ${sudoku.hintsLeft <= 0 ? "disabled" : ""}>💡 提示</button>
          <button type="button" class="ghost-btn" data-action="sudoku-clear">🧹 清空重玩</button>
        </div>
        <p class="sudoku-rule">红色格子是冲突：同一行/列/宫里数字重复了。</p>
      </div>
    </div>
  </section>`;
}

function sudokuTip(msg) {
  const el = document.querySelector("#sudoku-tip");
  if (el) el.textContent = msg;
}

function sudokuSetValue(n) {
  if (!sudoku || sudoku.finished || !sudoku.selected) { toast("先点一个空格哦"); return; }
  const { r, c } = sudoku.selected;
  if (sudoku.game.givens.has(cellKey(r, c))) { toast("这个数字是题目给的，不能改哦"); return; }
  if (sudoku.noteMode && n !== 0) {
    const set = sudoku.notes[r][c];
    if (set.has(n)) set.delete(n); else set.add(n);
    sound.play("tap");
    renderSudokuPlay();
    return;
  }
  sudoku.entries[r][c] = n;
  sudoku.notes[r][c].clear();
  if (n !== 0 && n !== sudoku.game.solution[r][c]) {
    sudoku.mistakes += 1;
    sound.play("wrong");
  } else if (n !== 0) {
    sound.play("correct");
  } else {
    sound.play("tap");
  }
  renderSudokuPlay();
  if (isSolved(sudoku.entries, sudoku.game.solution, sudoku.game.givens, { size: sudoku.size })) {
    finishSudoku();
  } else if (n !== 0 && findConflicts(sudoku.entries, sudoku.game.givens, { size: sudoku.size }).size > 0) {
    sudokuTip("有红色冲突格子，检查一下同一行/列/宫哦！");
  }
}

function finishSudoku() {
  sudoku.finished = true;
  stopSudokuTimer();
  sudoku.elapsed = Math.floor((Date.now() - sudoku.startedAt) / 1000);
  const stars = sudoku.hintsUsed === 0 && sudoku.mistakes <= 2 ? 3
    : sudoku.hintsUsed <= 1 && sudoku.mistakes <= 5 ? 2 : 1;
  const key = `${sudoku.size}-${sudoku.level}`;
  const prev = state.sudoku[key];
  const first = !prev;
  const pts = first ? (sudoku.size === 6 ? 15 : 30) + stars * 5 : 5;
  state.points += pts;
  state.sudoku[key] = {
    stars: Math.max(prev?.stars || 0, stars),
    bestSeconds: prev ? Math.min(prev.bestSeconds, sudoku.elapsed) : sudoku.elapsed,
  };
  touchStudyDay();
  save();
  sound.play("fanfare");
  particles(window.innerWidth / 2, window.innerHeight * 0.35, 120);
  const nextLevel = sudoku.level < (sudoku.size === 6 ? 36 : 81) ? sudoku.level + 1 : null;
  overlayRoot.innerHTML = `
  <div class="overlay" role="dialog" aria-label="数独完成">
    <div class="card-quiz" style="min-width:420px">
      <p style="font-size:44px">${"⭐".repeat(stars)}${"☆".repeat(3 - stars)}</p>
      <p>${sudoku.size === 6 ? "六宫格" : "九宫格"}第 ${sudoku.level} 关完成！🎉</p>
      <p style="font-weight:400;font-size:19px">用时 ${fmtTime(sudoku.elapsed)} · 提示 ${sudoku.hintsUsed} 次 · 获得 🐾 +${pts} 分</p>
      <div class="opts" style="grid-template-columns:1fr 1fr">
        ${nextLevel ? `<button type="button" id="sudoku-next">下一关 →</button>` : ""}
        <button type="button" id="sudoku-back">回选关</button>
      </div>
    </div>
  </div>`;
  const nextBtn = document.querySelector("#sudoku-next");
  if (nextBtn) nextBtn.onclick = () => { overlayRoot.innerHTML = ""; startSudoku(sudoku.size, nextLevel); };
  document.querySelector("#sudoku-back").onclick = () => {
    overlayRoot.innerHTML = "";
    renderSudokuHome(sudoku.size);
  };
}

/* ================= 诗词专区 =================
   精选诗库（本地）是每日一诗和出题的唯一正文来源，保证教材用字；
   在线诗词 API（poetry.palemoky.com，免费无 Key）只用于模糊搜索。
   API 合并多来源且不做异文校勘（如《别董大》一作「十里」），
   每日一诗绝不能用 API 结果覆盖本地正文。 */

const POETRY_API = "https://poetry.palemoky.com";
const POETRY_GAMES = {
  feihua: { icon: "🌸", name: "飞花令", desc: "四句诗里，找出带令字的那一句" },
  cloze: { icon: "✏️", name: "选词填空", desc: "把诗句里缺的词填回去" },
  "next-line": { icon: "🔗", name: "上下句接龙", desc: "给上句，选出正确的下句" },
};

function ensurePoetry() {
  if (!state.poetry) {
    state.poetry = { dailyReadDate: "", games: 0, bestStreak: 0, correct: 0, total: 0 };
  }
  return state.poetry;
}

function renderPoetryHome() {
  const p = ensurePoetry();
  const todayPoem = dailyPoem(POEMS, todayStr());
  const readToday = p.dailyReadDate === todayStr();
  app.innerHTML = `
  <section class="page poetry-page">
    <div class="page-head">
      <button type="button" class="back-btn" data-action="go-home">← 回地图</button>
      <h1>📜 诗词小岛</h1>
      <span class="pill">🐾 ${state.points}</span>
      ${p.games ? `<span class="pill">已玩 ${p.games} 局 · 最佳连对 🔥 ${p.bestStreak}</span>` : ""}
    </div>
    <div class="poetry-menu">
      <button type="button" class="poetry-card daily" data-action="poetry-daily">
        <span class="poetry-card-icon">🌅</span>
        <span class="poetry-card-name">每日一诗</span>
        <span class="poetry-card-desc">今天是《${esc(todayPoem.title)}》· ${esc(todayPoem.author)}${readToday ? "（已读完 ✅）" : `，读完 🐾 +${POINTS.poetryDaily}`}</span>
      </button>
      <button type="button" class="poetry-card search" data-action="poetry-search">
        <span class="poetry-card-icon">🔍</span>
        <span class="poetry-card-name">搜诗词</span>
        <span class="poetry-card-desc">输入诗人、诗名或一句诗，马上找到它</span>
      </button>
      ${Object.entries(POETRY_GAMES).map(([kind, g]) => `
      <button type="button" class="poetry-card" data-action="poetry-game" data-kind="${kind}">
        <span class="poetry-card-icon">${g.icon}</span>
        <span class="poetry-card-name">${g.name}</span>
        <span class="poetry-card-desc">${g.desc}（一局 5 题）</span>
      </button>`).join("")}
    </div>
    <p class="poetry-foot">🫧 小泡泡说：每天读一首诗，肚子里就会装满漂亮的句子啦！</p>
  </section>`;
}

// 逐句朗读（中文 TTS），读到哪句亮哪句。
function speakPoemLines(lines) {
  if (!("speechSynthesis" in window)) { toast("这台设备暂时不能朗读，自己大声读出来吧 📖"); return; }
  window.speechSynthesis.cancel();
  lines.forEach((line, i) => {
    const u = new SpeechSynthesisUtterance(line);
    u.lang = "zh-CN";
    u.rate = 0.82;
    u.onstart = () => {
      app.querySelectorAll(".poem-line").forEach((el, j) => {
        el.classList.toggle("lit", j === i);
        if (j < i) el.classList.add("read");
      });
    };
    u.onend = () => {
      if (i === lines.length - 1) {
        app.querySelectorAll(".poem-line").forEach((el) => el.classList.add("read"));
      }
    };
    window.speechSynthesis.speak(u);
  });
}

function poemLinesHtml(lines) {
  return lines.map((line, i) => `
    <button type="button" class="poem-line" data-action="poetry-line" data-index="${i}">${esc(line)}</button>`).join("");
}

let currentPoemView = null; // { title, author, dynasty, lines, note, back }

function renderPoemDetail(view) {
  currentPoemView = view;
  app.innerHTML = `
  <section class="page poetry-page">
    <div class="page-head">
      <button type="button" class="back-btn" data-action="${view.back}">← 返回</button>
      <h1>📜 ${esc(view.title)}</h1>
      <span class="pill">${esc(view.dynasty || "")} · ${esc(view.author || "")}</span>
      <span class="pill">🐾 ${state.points}</span>
    </div>
    <div class="poem-scroll${view.lines.length > 12 ? " long" : ""}">
      <div class="poem-title">${esc(view.title)}</div>
      <div class="poem-author">${esc(view.dynasty || "")} · ${esc(view.author || "")}</div>
      <div class="poem-lines" id="poem-lines">${poemLinesHtml(view.lines)}</div>
      ${view.note ? `<p class="poem-note">💡 ${esc(view.note)}</p>` : ""}
      <div class="poem-actions">
        <button type="button" class="primary-btn" data-action="poetry-speak">🔊 听朗读</button>
        ${view.daily ? (ensurePoetry().dailyReadDate === todayStr()
          ? `<button type="button" class="ghost-btn" disabled>今天已读完 ✅ 明天再来</button>`
          : `<button type="button" class="primary-btn" data-action="poetry-daily-done">我读完啦 🐾 +${POINTS.poetryDaily}</button>`) : ""}
      </div>
      <p class="poem-tip">点任意一句，也能单独听那一句哦。</p>
    </div>
  </section>`;
}

// 每日一诗只用本地精选正文（教材用字），不用在线 API 覆盖——
// API 里同名诗常有异文版本（如「十里黄云」），且同题多首时
// （《绝句》《己亥杂诗》）第一条未必是精选的这一首。
function renderDailyPoem() {
  const poem = dailyPoem(POEMS, todayStr());
  renderPoemDetail({ ...poem, back: "open-poetry", daily: true });
}

/* ---- 搜诗词（在线 API 模糊搜索：诗人/诗名/诗句） ---- */

let poetrySearch = { query: "", results: null, error: "" };

function renderPoetrySearch() {
  const { query, results, error } = poetrySearch;
  app.innerHTML = `
  <section class="page poetry-page">
    <div class="page-head">
      <button type="button" class="back-btn" data-action="open-poetry">← 诗词小岛</button>
      <h1>🔍 搜诗词</h1>
      <span class="pill">🐾 ${state.points}</span>
    </div>
    <div class="poetry-search-bar">
      <input id="poetry-q" type="search" inputmode="search" autocomplete="off"
        placeholder="试试输入：李白 / 静夜思 / 床前明月光" value="${esc(query)}">
      <button type="button" class="primary-btn" data-action="poetry-do-search" id="poetry-search-btn">搜索</button>
    </div>
    <div class="poetry-quick">
      ${["李白", "杜甫", "春晓", "月", "苏轼", "木兰诗", "蜀道难", "岳阳楼记", "将进酒"].map((w) => `
        <button type="button" class="ghost-btn" data-action="poetry-quick" data-word="${w}">${w}</button>`).join("")}
    </div>
    <div id="poetry-results">
      ${error ? `<p class="poetry-msg">${esc(error)}</p>` : ""}
      ${results && results.length === 0 && !error
        ? `<p class="poetry-msg">没有找到「${esc(query)}」，换个词试试？比如诗人名字或诗的题目。</p>` : ""}
      ${results && results.length ? `
        <p class="poetry-msg">找到 ${results.length} 首${results.length >= 20 ? "（只显示前 20 首，输入更具体的词可以缩小范围）" : ""}，点一首看看：</p>
        <div class="poetry-result-list">
          ${results.map((r, i) => `
          <button type="button" class="poetry-result" data-action="poetry-result" data-index="${i}">
            <span class="pr-title">《${esc(r.title)}》</span>
            <span class="pr-meta">${esc(r.dynasty?.name || "")} · ${esc(r.author?.name || "")}</span>
            <span class="pr-first">${esc(r.content?.[0] || "")}</span>
          </button>`).join("")}
        </div>` : ""}
      ${!results && !error ? `<p class="poetry-msg">这里连着一个有 37 万首诗的大宝库 📚 输入诗人、诗名或者记得的一句诗，都能找到。</p>` : ""}
    </div>
  </section>`;
  const input = document.querySelector("#poetry-q");
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") doPoetrySearch(input.value);
  });
}

async function doPoetrySearch(raw) {
  const q = String(raw || "").trim();
  if (!q) { toast("先输入诗人、诗名或一句诗哦"); return; }
  poetrySearch = { query: q, results: null, error: "" };
  renderPoetrySearch();
  const box = document.querySelector("#poetry-results");
  if (box) box.innerHTML = `<p class="poetry-msg">正在诗词宝库里找「${esc(q)}」… 🔍</p>`;
  const btn = document.querySelector("#poetry-search-btn");
  if (btn) btn.disabled = true;
  // 先搜本地精选诗库+名篇全文（适龄、离线可用，木兰诗/岳阳楼记在线库里没有）；
  // 在线 API 的搜索要求关键词至少 3 个字，「李白」「月」这类短词会被它拒绝，
  // 所以短词只走本地，长词再合并在线结果。在线一次取 100 条再客户端重排，
  // 否则《蜀道难》这种会被 API 的相关度排序埋到第 4 页。
  const local = searchLocalPoems([...POEMS, ...FAMOUS_POEMS], q);
  let remote = [];
  let remoteError = "";
  if (q.length >= 3) {
    try {
      const resp = await fetch(`${POETRY_API}/api/search?q=${encodeURIComponent(q)}&pageSize=100`);
      if (resp.status === 429) throw new Error("rate");
      if (!resp.ok) throw new Error(String(resp.status));
      const json = await resp.json();
      remote = rankPoetryResults(json.data || [], q);
    } catch (err) {
      remoteError = err.message === "rate"
        ? "搜得太快啦，诗词宝库要喘口气，等一分钟再搜吧 🐢"
        : "暂时连不上诗词宝库（可能没网），先去玩飞花令，待会儿再来搜吧 📡";
    }
  }
  const seen = new Set(local.map((r) => `${r.title}|${r.author.name}`));
  const merged = dedupeSimilarPoems([...local, ...remote.filter((r) => !seen.has(`${r.title}|${r.author?.name || ""}`))]).slice(0, 20);
  if (merged.length) {
    poetrySearch = { query: q, results: merged, error: "" };
    sound.play("pop");
  } else {
    poetrySearch = { query: q, results: q.length >= 3 && remoteError ? null : [], error: remoteError };
    sound.play("wrong");
  }
  renderPoetrySearch();
}

/* ---- 诗词小游戏（飞花令/选词填空/上下句接龙，一局 5 题） ---- */

let poetryGame = null;

function startPoetryGame(kind) {
  poetryGame = {
    kind,
    questions: makePoetryRound(kind, POEMS, Math.random, FEIHUA_CHARS, 5),
    idx: 0, correct: 0, streak: 0, bestStreak: 0, pointsEarned: 0,
    answered: false, startedAt: Date.now(),
  };
  sound.play("tap");
  renderPoetryQuiz();
}

function renderPoetryQuiz() {
  const g = poetryGame;
  const q = g.questions[g.idx];
  const meta = POETRY_GAMES[g.kind] || WENYAN_GAMES[g.kind];
  app.innerHTML = `
  <section class="page quiz-page">
    <div class="quiz-head">
      <button type="button" class="back-btn" data-action="poetry-quit">← 退出</button>
      <span class="quiz-title">${g.wenyan ? "🏛️" : "📜"} ${meta.icon} ${meta.name}</span>
      <div class="progress-bar"><i style="width:${(g.idx / g.questions.length) * 100}%"></i></div>
      <span class="pill">${g.idx + 1}/${g.questions.length}</span>
      <span class="streak-flame ${g.streak >= 3 ? "big" : ""}">🔥 连对 ${g.streak}</span>
    </div>
    <div class="question-card">
      <div class="question-text">${esc(q.prompt)}</div>
    </div>
    <div class="options">
      ${q.options.map((opt, i) => `
        <button type="button" class="option-btn ${String(opt).length > 14 ? "long" : ""}"
          data-action="poetry-answer" data-index="${i}">${esc(opt)}</button>`).join("")}
    </div>
    <div class="feedback" id="feedback"></div>
    <div class="quiz-foot">
      <button type="button" class="primary-btn" data-action="poetry-next" id="next-btn" style="display:none">
        ${g.idx + 1 >= g.questions.length ? "看结果 🎉" : "下一题 →"}
      </button>
      <span class="buddy">🫧 小泡泡陪你一起想</span>
    </div>
  </section>`;
  g.answered = false;
}

function answerPoetry(index, btn) {
  const g = poetryGame;
  if (!g || g.answered) return;
  g.answered = true;
  const q = g.questions[g.idx];
  const correct = q.options[index] === q.answer;
  app.querySelectorAll(".option-btn").forEach((b, i) => {
    if (q.options[i] === q.answer) b.classList.add("right");
    else if (i === index) b.classList.add("wrong");
    else b.classList.add("dim");
  });
  const feedback = app.querySelector("#feedback");
  if (correct) {
    g.correct += 1;
    g.streak += 1;
    g.bestStreak = Math.max(g.bestStreak, g.streak);
    let pts = questionPoints({});
    const bonus = streakBonus(g.streak);
    pts += bonus;
    if (bonus) toast(`连对 ${g.streak} 题，额外奖励 🐾 +${bonus}`);
    g.pointsEarned += pts;
    state.points += pts;
    sound.play(g.streak >= 5 ? "streak" : "correct");
    feedback.className = "feedback show good";
    feedback.innerHTML = `🎉 ${PRAISE[Math.floor(Math.random() * PRAISE.length)]} 🐾 +${pts}<br>${esc(q.explain)}`;
    flyStars(btn);
  } else {
    g.streak = 0;
    sound.play("wrong");
    feedback.className = "feedback show try";
    feedback.innerHTML = `差一点点，正确答案是「${esc(q.answer)}」。<br>${esc(q.explain)}`;
  }
  app.querySelector("#next-btn").style.display = "";
  const bar = app.querySelector(".progress-bar i");
  if (bar) bar.style.width = `${((g.idx + 1) / g.questions.length) * 100}%`;
  save();
}

function finishPoetryGame() {
  const g = poetryGame;
  const total = g.questions.length;
  const accuracy = total ? g.correct / total : 0;
  const stars = starsFor(accuracy);
  let bonus = 0;
  if (g.correct >= 3) {
    bonus = g.wenyan ? POINTS.wenyanGame : POINTS.poetryGame;
    state.points += bonus;
    g.pointsEarned += bonus;
  }
  const p = g.wenyan ? ensureWenyan() : ensurePoetry();
  p.games += 1;
  p.correct += g.correct;
  p.total += total;
  p.bestStreak = Math.max(p.bestStreak, g.bestStreak);
  const elapsed = Math.round((Date.now() - g.startedAt) / 1000);
  state.studySeconds += elapsed;
  state.todaySeconds += elapsed;
  touchStudyDay();
  save();
  sound.play(stars >= 2 ? "fanfare" : stars >= 1 ? "level" : "wrong");
  const meta = POETRY_GAMES[g.kind] || WENYAN_GAMES[g.kind];
  app.innerHTML = `
  <section class="page">
    <div class="result-box">
      <div class="result-stars">${stars > 0 ? "⭐".repeat(stars) + "☆".repeat(3 - stars) : "💪"}</div>
      <h2>${meta.icon} ${meta.name}${stars > 0 ? "闯关成功！" : "差一点点，再来一局"}</h2>
      <p>答对 ${g.correct}/${total} 题，获得 🐾 ${g.pointsEarned} 分${bonus ? `（含完成奖励 +${bonus}）` : ""}</p>
      <p>现在有 🐾 ${state.points}（${esc(titleFor(state.points))}）· ${g.wenyan ? "文言文" : "诗词"}已玩 ${p.games} 局</p>
      <div class="result-actions">
        <button type="button" class="primary-btn" data-action="${g.wenyan ? "wenyan-game" : "poetry-game"}" data-kind="${g.kind}">再来一局</button>
        <button type="button" class="ghost-btn" data-action="${g.wenyan ? "open-wenyan" : "open-poetry"}">${g.wenyan ? "🏛️ 回文言文小岛" : "📜 回诗词小岛"}</button>
        <button type="button" class="ghost-btn" data-action="go-home">🗺️ 回地图</button>
      </div>
    </div>
  </section>`;
  if (stars >= 2) particles(window.innerWidth / 2, window.innerHeight * 0.32, stars >= 3 ? 130 : 80);
  poetryGame = null;
}


/* ================= 文言文专区 =================
   每日一句 / 名篇精读 / 断句挑战 / 实词释义 / 翻译选择。
   题库分级：三四年级寓言论语短句，五六年级世说新语名篇句，
   按 gradeLevel 取题，低年级玩简单档不锁。 */

const WENYAN_GAMES = {
  duanju: { icon: "✂️", name: "断句挑战", desc: "给一句没标点的文言，选出正确断句" },
  shici: { icon: "🔤", name: "实词释义", desc: "句中标出的词，在这里是什么意思" },
  fanyi: { icon: "🗣️", name: "翻译选择", desc: "给一句文言，选出正确的白话意思" },
};
const WENYAN_POOLS = { duanju: DUANJU_POOL, shici: SHICI_POOL, fanyi: FANYI_POOL };

function ensureWenyan() {
  if (!state.wenyan) {
    state.wenyan = { dailyReadDate: "", games: 0, bestStreak: 0, correct: 0, total: 0 };
  }
  return state.wenyan;
}

function renderWenyanHome() {
  const w = ensureWenyan();
  const today = dailyWenyan(DAILY_WENYAN, todayStr());
  const readToday = w.dailyReadDate === todayStr();
  app.innerHTML = `
  <section class="page poetry-page">
    <div class="page-head">
      <button type="button" class="back-btn" data-action="go-home">← 回地图</button>
      <h1>🏛️ 文言文小岛</h1>
      <span class="pill">🐾 ${state.points}</span>
      ${w.games ? `<span class="pill">已玩 ${w.games} 局 · 最佳连对 🔥 ${w.bestStreak}</span>` : ""}
    </div>
    <div class="poetry-menu">
      <button type="button" class="poetry-card daily" data-action="wenyan-daily">
        <span class="poetry-card-icon">🌅</span>
        <span class="poetry-card-name">每日一句</span>
        <span class="poetry-card-desc">今天是${esc(today.source)}${readToday ? "（已读完 ✅）" : `，读完 🐾 +${POINTS.wenyanDaily}`}</span>
      </button>
      <button type="button" class="poetry-card search" data-action="wenyan-famous">
        <span class="poetry-card-icon">📚</span>
        <span class="poetry-card-name">名篇精读</span>
        <span class="poetry-card-desc">木兰诗、陋室铭、爱莲说……逐句对照白话译文</span>
      </button>
      ${Object.entries(WENYAN_GAMES).map(([kind, g]) => `
      <button type="button" class="poetry-card" data-action="wenyan-game" data-kind="${kind}">
        <span class="poetry-card-icon">${g.icon}</span>
        <span class="poetry-card-name">${g.name}</span>
        <span class="poetry-card-desc">${g.desc}（一局 5 题）</span>
      </button>`).join("")}
    </div>
    <p class="poetry-foot">🫧 小泡泡说：古人说话很简短，一个字能顶好几个字，慢慢读就能懂啦！</p>
  </section>`;
}

function renderDailyWenyan() {
  const w = ensureWenyan();
  const today = dailyWenyan(DAILY_WENYAN, todayStr());
  const readToday = w.dailyReadDate === todayStr();
  currentPoemView = { lines: [today.text] };
  app.innerHTML = `
  <section class="page poetry-page">
    <div class="page-head">
      <button type="button" class="back-btn" data-action="open-wenyan">← 文言文小岛</button>
      <h1>🏛️ 每日一句</h1>
      <span class="pill">🐾 ${state.points}</span>
    </div>
    <div class="poem-scroll">
      <div class="poem-title wenyan-daily-text">${esc(today.text)}</div>
      <div class="poem-author">${esc(today.source)}</div>
      <p class="poem-note">🗣️ 白话意思：${esc(today.meaning)}</p>
      <p class="poem-note">💡 ${esc(today.note)}</p>
      <div class="poem-actions">
        <button type="button" class="primary-btn" data-action="wenyan-speak">🔊 听朗读</button>
        ${readToday
          ? `<button type="button" class="ghost-btn" disabled>今天已读完 ✅ 明天再来</button>`
          : `<button type="button" class="primary-btn" data-action="wenyan-daily-done">我读完啦 🐾 +${POINTS.wenyanDaily}</button>`}
      </div>
    </div>
  </section>`;
}

// 名篇精读清单：已有 7 篇（译文补在 FAMOUS_TRANSLATIONS）+ 新增初中必背文言文
function wenyanFamousList() {
  const old = FAMOUS_POEMS.map((p) => ({
    title: p.title, author: p.author, dynasty: p.dynasty, note: p.note,
    sentences: p.lines.map((line, i) => ({
      text: line,
      translation: (FAMOUS_TRANSLATIONS[p.title] || [])[i] || "",
      keywords: [],
    })),
  }));
  return [...old, ...WENYAN_FAMOUS];
}

let currentWenyanPiece = null;

function renderWenyanFamousList() {
  const list = wenyanFamousList();
  app.innerHTML = `
  <section class="page poetry-page">
    <div class="page-head">
      <button type="button" class="back-btn" data-action="open-wenyan">← 文言文小岛</button>
      <h1>📚 名篇精读</h1>
      <span class="pill">共 ${list.length} 篇</span>
      <span class="pill">🐾 ${state.points}</span>
    </div>
    <div class="poetry-result-list">
      ${list.map((p, i) => `
      <button type="button" class="poetry-result" data-action="wenyan-piece" data-index="${i}">
        <span class="pr-title">《${esc(p.title)}》</span>
        <span class="pr-meta">${esc(p.dynasty || "")} · ${esc(p.author || "")}</span>
        <span class="pr-first">${esc(p.sentences[0]?.text || "")}</span>
      </button>`).join("")}
    </div>
  </section>`;
}

function renderWenyanDetail(piece) {
  currentWenyanPiece = piece;
  currentPoemView = { lines: piece.sentences.map((s) => s.text) };
  app.innerHTML = `
  <section class="page poetry-page">
    <div class="page-head">
      <button type="button" class="back-btn" data-action="wenyan-famous">← 名篇精读</button>
      <h1>🏛️ ${esc(piece.title)}</h1>
      <span class="pill">${esc(piece.dynasty || "")} · ${esc(piece.author || "")}</span>
      <span class="pill">🐾 ${state.points}</span>
    </div>
    <div class="poem-scroll long">
      <div class="poem-title">${esc(piece.title)}</div>
      <div class="poem-author">${esc(piece.dynasty || "")} · ${esc(piece.author || "")}</div>
      <div class="wenyan-sentences">
        ${piece.sentences.map((s, i) => `
        <div class="wenyan-sentence">
          <button type="button" class="poem-line wenyan-line" data-action="wenyan-line" data-index="${i}">${esc(s.text)}</button>
          ${s.translation ? `<p class="wenyan-translation">${esc(s.translation)}</p>` : ""}
          ${(s.keywords || []).length ? `<div class="wenyan-keywords">${s.keywords.map((k) => `
            <button type="button" class="keyword-chip" data-action="wenyan-keyword" data-word="${esc(k.word)}" data-meaning="${esc(k.meaning)}">${esc(k.word)}</button>`).join("")}
          </div>` : ""}
        </div>`).join("")}
      </div>
      ${piece.note ? `<p class="poem-note">💡 ${esc(piece.note)}</p>` : ""}
      <div class="poem-actions">
        <button type="button" class="primary-btn" data-action="wenyan-speak-all">🔊 逐句朗读</button>
      </div>
      <p class="poem-tip">点任意一句单独听；点蓝色实词看释义。</p>
    </div>
  </section>`;
}

function startWenyanGame(kind) {
  poetryGame = {
    kind,
    wenyan: true,
    questions: makeWenyanRound(kind, WENYAN_POOLS, gradeLevel(), Math.random, 5),
    idx: 0, correct: 0, streak: 0, bestStreak: 0, pointsEarned: 0,
    answered: false, startedAt: Date.now(),
  };
  sound.play("tap");
  renderPoetryQuiz();
}

/* ================= 图鉴 ================= */

function renderAlbum() {
  const habitats = [...new Set(CARDS.map((c) => c.habitat))];
  app.innerHTML = `
  <section class="page">
    <div class="page-head">
      <button type="button" class="back-btn" data-action="go-home">← 回地图</button>
      <h1>🃏 动物图鉴 ${ownedCards()}/${CARDS.length}</h1>
      <span class="pill title-pill">${esc(titleFor(state.points))}</span>
      <span class="pill">集齐一个栖息地组 🐾 +${POINTS.habitatSet}</span>
    </div>
    ${habitats.map((h) => {
      const group = CARDS.filter((c) => c.habitat === h);
      const owned = group.filter((c) => state.cards[c.id]).length;
      return `
      <h2 class="habitat-title">${esc(h)}（${owned}/${group.length}）${owned === group.length ? " ✅ 集齐！" : ""}</h2>
      <div class="album-grid">
        ${group.map((card) => {
          const got = state.cards[card.id];
          if (!got) return `<div class="album-card unknown"><div class="animal">？</div><div class="name">？？？</div><div class="sub">${RARITY_NAME[card.rarity]}</div></div>`;
          return `
          <button type="button" class="album-card ${card.rarity} ${got.lit ? "" : "unlit"}" data-action="card-detail" data-card="${card.id}">
            <div class="animal">${card.emoji}</div>
            <div class="name">${esc(card.name)}</div>
            <div class="sub">${got.lit ? RARITY_NAME[card.rarity] : "待点亮 · 去复习"}</div>
          </button>`;
        }).join("")}
      </div>`;
    }).join("")}
  </section>`;
}

function showCardDetail(cardId) {
  const card = CARD_BY_ID.get(cardId);
  const got = state.cards[cardId];
  if (!card || !got) return;
  sound.play("pop");
  speak(card.english);
  overlayRoot.innerHTML = `
  <div class="overlay" role="dialog" aria-label="${esc(card.name)}">
    <div class="card-scene"><div class="card3d flipped">
      <div class="card-face card-back">？</div>
      <div class="card-face card-front ${card.rarity}">${cardFrontHtml(card)}</div>
    </div></div>
    <p style="color:#fff;font-size:18px">获得日期：${esc(got.obtainedAt)}${got.lit ? "" : " · 待点亮（复习答对问题后点亮）"}</p>
    <div style="display:flex;gap:14px">
      <button type="button" class="primary-btn" id="detail-speak">🔊 听英文名</button>
      <button type="button" class="ghost-btn" id="detail-close">关闭</button>
    </div>
  </div>`;
  document.querySelector("#detail-speak").onclick = () => speak(card.english);
  document.querySelector("#detail-close").onclick = () => { overlayRoot.innerHTML = ""; };
}

/* ================= 家长页 ================= */

function renderParent() {
  const wrongBySubject = {};
  for (const w of state.wrong) {
    const node = NODE_BY_ID.get(w.nodeId);
    const key = node ? SUBJECTS.find((s) => s.key === node.subject).name : "其他";
    wrongBySubject[key] = (wrongBySubject[key] || 0) + 1;
  }
  const litCount = CARDS.filter((c) => state.cards[c.id]?.lit).length;
  app.innerHTML = `
  <section class="page">
    <div class="page-head">
      <button type="button" class="back-btn" data-action="go-home">← 回地图</button>
      <h1>👨‍👩‍👧 家长页</h1>
      <span class="pill">${esc(titleFor(state.points))} · 🐾 ${state.points}</span>
    </div>
    <div class="parent-grid">
      <div class="parent-card">
        <h3>📊 学习概览</h3>
        <p>总星星：⭐ ${totalStars()} / ${NODES.length * 3}</p>
        <p>已通关节点：${Object.keys(state.stars).length} / ${NODES.length}</p>
        <p>累计学习：${Math.round(state.studySeconds / 60)} 分钟（今天 ${Math.round(state.todaySeconds / 60)} 分钟）</p>
        <p>连续学习：🔥 ${state.streakDays} 天</p>
        <p>动物卡：🃏 ${ownedCards()}/${CARDS.length}（已点亮 ${litCount}）</p>
      </div>
      <div class="parent-card">
        <h3>🎯 各科正确率</h3>
        ${SUBJECTS.map((s) => {
          const st = state.stats[s.key];
          if (!st || st.total === 0) return `<p>${s.icon} ${s.name}：还没开始</p>`;
          const pct = Math.round((st.correct / st.total) * 100);
          return `<p>${s.icon} ${s.name}：${pct}%（${st.correct}/${st.total}）</p><div class="stat-bar"><i style="width:${pct}%"></i></div>`;
        }).join("")}
      </div>
      <div class="parent-card">
        <h3>📝 错题本（${state.wrong.length} 道）</h3>
        ${state.wrong.length === 0 ? "<p>错题本是空的 🎉</p>" : `
        <ul>${Object.entries(wrongBySubject).map(([k, v]) => `<li>${esc(k)}：${v} 道</li>`).join("")}</ul>
        <p>到期可复习：${dueWrong().length} 道；待点亮卡片：${unlitCards().length} 张</p>
        <p>复习节奏：答错后 1 天、3 天、7 天间隔出现，连续答对 2 次移出。</p>`}
      </div>
      <div class="parent-card">
        <h3>⚙️ 设置与数据</h3>
        <p>进度保存在这台设备的浏览器里。换设备前请先导出，到了新设备再导入。</p>
        <p>开始级别（每日任务与默认年级岛，选几年级解锁一到几年级岛）：<strong>${gradeName()}</strong></p>
        <div class="parent-actions">
          ${[1, 2, 3, 4, 5, 6].map((g) => `<button type="button" class="ghost-btn" data-action="set-level" data-grade="${g}">${GRADE_EMOJI[g]} ${gradeName(g)}${gradeLevel() === g ? "（当前）" : ""}</button>`).join("")}
        </div>
        <div class="parent-actions">
          <button type="button" class="ghost-btn" data-action="toggle-mute">${state.muted ? "🔇 音效已关（点开）" : "🔊 音效已开（点关）"}</button>
          <button type="button" class="ghost-btn" data-action="export-progress">⬇️ 导出进度</button>
          <label class="ghost-btn" style="display:inline-block">⬆️ 导入进度
            <input type="file" accept="application/json" id="import-file" style="display:none">
          </label>
          <button type="button" class="ghost-btn" data-action="grant-pending-card">🎁 手动补发一张动物卡${(state.pendingDailyCards || 0) > 0 ? `（待补领 ${state.pendingDailyCards} 张）` : ""}</button>
          <button type="button" class="danger-btn" data-action="reset-progress">重置全部进度</button>
        </div>
        <p style="margin-top:14px">数独（六宫格 36 关 + 九宫格 81 关）在地图右下角和逻辑路线里。</p>
      </div>
    </div>
  </section>`;
  const fileInput = document.querySelector("#import-file");
  fileInput.addEventListener("change", async () => {
    const file = fileInput.files[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (typeof data !== "object" || data === null || !("points" in data)) throw new Error("bad");
      state = { ...defaultState(), ...data };
      state.gradeLevel = resolveGradeLevel(state) ?? 2;
      viewGrade = gradeLevel();
      sound.setEnabled(!state.muted);
      save();
      toast("进度导入成功 ✅");
      renderParent();
    } catch {
      toast("导入失败：文件格式不对");
    }
  });
}

function exportProgress() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `zoe-learning-progress-${todayStr()}.json`;
  a.click();
  URL.revokeObjectURL(url);
  toast("进度已导出 ⬇️");
}

/* ================= 特效 ================= */

function particles(cx, cy, count = 90) {
  let canvas = document.querySelector("#burst-canvas");
  if (!canvas) {
    canvas = document.createElement("canvas");
    canvas.id = "burst-canvas";
    document.body.appendChild(canvas);
  }
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  const ctx = canvas.getContext("2d");
  const colors = ["#ffd968", "#ffb52e", "#fff3b0", "#7fe0c3", "#ff9ec4"];
  const parts = Array.from({ length: count }, () => ({
    x: cx, y: cy,
    vx: (Math.random() - 0.5) * 13, vy: (Math.random() - 0.75) * 13,
    r: 2 + Math.random() * 4,
    c: colors[Math.floor(Math.random() * colors.length)],
    life: 1,
  }));
  (function frame() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    let alive = false;
    for (const p of parts) {
      if (p.life <= 0) continue;
      alive = true;
      p.x += p.vx; p.y += p.vy; p.vy += 0.28; p.life -= 0.014;
      ctx.globalAlpha = Math.max(p.life, 0);
      ctx.fillStyle = p.c;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (alive) requestAnimationFrame(frame);
  })();
}

function flyStars(fromEl) {
  if (!fromEl) return;
  const rect = fromEl.getBoundingClientRect();
  for (let i = 0; i < 4; i += 1) {
    const st = document.createElement("span");
    st.className = "fly-star";
    st.textContent = "⭐";
    st.style.left = `${rect.left + rect.width / 2 + (Math.random() - 0.5) * 70}px`;
    st.style.top = `${rect.top}px`;
    document.body.appendChild(st);
    requestAnimationFrame(() => {
      st.style.left = "90px";
      st.style.top = "14px";
      st.style.opacity = "0.15";
      st.style.fontSize = "15px";
    });
    setTimeout(() => st.remove(), 950);
  }
}

/* ================= 事件与启动 ================= */

app.addEventListener("click", (event) => {
  const el = event.target.closest("[data-action]");
  if (!el) return;
  const action = el.dataset.action;
  switch (action) {
    case "choose-level": {
      state.gradeLevel = isValidGradeLevel(Number(el.dataset.grade)) ? Number(el.dataset.grade) : 2;
      viewGrade = gradeLevel();
      save();
      sound.play("fanfare");
      toast(`从${gradeName()}岛出发啦！🎉`);
      renderHome();
      break;
    }
    case "set-level": {
      state.gradeLevel = isValidGradeLevel(Number(el.dataset.grade)) ? Number(el.dataset.grade) : 2;
      viewGrade = gradeLevel();
      save();
      sound.play("tap");
      toast(`开始级别已改为${gradeName()}，已解锁一到${gradeName()}岛，进度不会清零 ✅`);
      renderParent();
      break;
    }
    case "toggle-daily-bubble":
      dailyBubbleCollapsed = !dailyBubbleCollapsed;
      sound.play("tap");
      renderHome();
      break;
    case "go-home": sound.play("tap"); session = null; poetryGame = null; stopSudokuTimer(); window.speechSynthesis?.cancel(); renderHome(); break;
    case "open-grade": sound.play("tap"); renderRoute(Number(el.dataset.grade), viewSubject); break;
    case "locked-island":
      sound.play("wrong");
      toast(`${gradeName(Number(el.dataset.grade))}岛还没解锁：请家长在家长页把开始级别改到${gradeName(Number(el.dataset.grade))}，就能解锁一到${gradeName(Number(el.dataset.grade))}岛啦 🔒`);
      break;
    case "switch-subject": sound.play("tap"); renderRoute(viewGrade, el.dataset.subject, el.dataset.part || "basic"); break;
    case "start-node": startNode(el.dataset.node, "free"); break;
    case "locked-node": sound.play("wrong"); toast("先通关前一关，这里就解锁啦 🔒"); break;
    case "placement": startPlacement(el.dataset.node); break;
    case "daily-start": {
      ensureDaily();
      if (!state.daily.newDone) {
        const rec = recommendedNode();
        if (rec) { startNode(rec.id, "new"); break; }
      }
      if (!state.daily.reviewDone && (dueWrong().length || unlitCards().length)) { startReview(); break; }
      renderRoute(gradeLevel(), viewSubject);
      toast("自选一关开始吧！");
      break;
    }
    case "open-review": startReview(); break;
    case "open-album": sound.play("tap"); renderAlbum(); break;
    case "card-detail": showCardDetail(el.dataset.card); break;
    case "open-card": {
      const chestNodeId = el.dataset.chestNode;
      openCardBurst(el.dataset.card, {
        source: "chest",
        onObtained: () => {
          if (chestNodeId && !state.chestsClaimed.includes(chestNodeId)) {
            state.chestsClaimed.push(chestNodeId);
          }
        },
      });
      break;
    }
    case "explore-back":
      if (explore) { const n = explore.node; stopExploreMotion(); explore = null; sound.play("tap"); renderRoute(n.grade, n.subject); }
      break;
    case "explore-again":
      if (explore) startExplore(explore.node, "free");
      break;
    case "explore-frac":
      exploreFractionStep(el.dataset.bar, el.dataset.field, Number(el.dataset.delta));
      break;
    case "back-route": renderRoute(Number(el.dataset.grade), el.dataset.subject); break;
    case "open-sudoku": sound.play("tap"); renderSudokuHome(sudokuSize); break;
    case "sudoku-tab": sound.play("tap"); renderSudokuHome(Number(el.dataset.size)); break;
    case "sudoku-home": sound.play("tap"); renderSudokuHome(sudokuSize); break;
    case "sudoku-start": startSudoku(Number(el.dataset.size), Number(el.dataset.level)); break;
    case "sudoku-cell":
      if (sudoku && !sudoku.finished) {
        sudoku.selected = { r: Number(el.dataset.r), c: Number(el.dataset.c) };
        sound.play("tap");
        renderSudokuPlay();
      }
      break;
    case "sudoku-num": sudokuSetValue(Number(el.dataset.num)); break;
    case "sudoku-erase": sudokuSetValue(0); break;
    case "sudoku-note":
      if (sudoku) { sudoku.noteMode = !sudoku.noteMode; sound.play("tap"); renderSudokuPlay(); }
      break;
    case "sudoku-hint": {
      if (!sudoku || sudoku.finished || sudoku.hintsLeft <= 0) break;
      const { size, game } = sudoku;
      const wrongCells = [];
      for (let r = 0; r < size; r += 1) for (let c = 0; c < size; c += 1) {
        if (!game.givens.has(cellKey(r, c)) && sudoku.entries[r][c] !== game.solution[r][c]) {
          wrongCells.push({ r, c });
        }
      }
      if (wrongCells.length === 0) break;
      const target = (sudoku.selected
        && wrongCells.some((w) => w.r === sudoku.selected.r && w.c === sudoku.selected.c))
        ? sudoku.selected : wrongCells[0];
      sudoku.entries[target.r][target.c] = game.solution[target.r][target.c];
      sudoku.notes[target.r][target.c].clear();
      sudoku.selected = target;
      sudoku.hintsLeft -= 1;
      sudoku.hintsUsed += 1;
      sound.play("sparkle");
      renderSudokuPlay();
      sudokuTip("提示帮你填好一格啦 💡");
      if (isSolved(sudoku.entries, game.solution, game.givens, { size })) finishSudoku();
      break;
    }
    case "sudoku-clear":
      if (sudoku) { const { size, level } = sudoku; startSudoku(size, level); toast("已清空，重新开始 🧹"); }
      break;
    case "open-poetry": sound.play("tap"); poetryGame = null; renderPoetryHome(); break;
    case "poetry-daily": sound.play("tap"); renderDailyPoem(); break;
    case "poetry-search": sound.play("tap"); renderPoetrySearch(); break;
    case "poetry-do-search": doPoetrySearch(document.querySelector("#poetry-q")?.value); break;
    case "poetry-quick": doPoetrySearch(el.dataset.word); break;
    case "poetry-result": {
      const r = poetrySearch.results?.[Number(el.dataset.index)];
      if (r) {
        sound.play("tap");
        renderPoemDetail({
          title: r.title, author: r.author?.name || "", dynasty: r.dynasty?.name || "",
          lines: r.content || [], note: r.note || "", back: "poetry-search",
        });
      }
      break;
    }
    case "poetry-speak":
      if (currentPoemView) speakPoemLines(currentPoemView.lines);
      break;
    case "poetry-line": {
      const line = currentPoemView?.lines[Number(el.dataset.index)];
      if (line) {
        app.querySelectorAll(".poem-line").forEach((n) => n.classList.remove("lit"));
        el.classList.add("lit", "read");
        speak(line, "zh-CN");
      }
      break;
    }
    case "poetry-daily-done": {
      const p = ensurePoetry();
      if (p.dailyReadDate !== todayStr()) {
        p.dailyReadDate = todayStr();
        touchStudyDay();
        addPoints(POINTS.poetryDaily, "每日一诗读完");
        sound.play("fanfare");
        particles(window.innerWidth / 2, window.innerHeight * 0.35, 90);
        save();
        renderDailyPoem();
      }
      break;
    }
    case "poetry-game": startPoetryGame(el.dataset.kind); break;
    case "poetry-answer": answerPoetry(Number(el.dataset.index), el); break;
    case "poetry-next":
      if (poetryGame && poetryGame.idx + 1 < poetryGame.questions.length) {
        poetryGame.idx += 1;
        sound.play("tap");
        renderPoetryQuiz();
      } else if (poetryGame) {
        finishPoetryGame();
      }
      break;
    case "poetry-quit": {
      const wasWenyan = poetryGame?.wenyan;
      poetryGame = null;
      if (wasWenyan) renderWenyanHome(); else renderPoetryHome();
      break;
    }
    case "open-wenyan": sound.play("tap"); poetryGame = null; renderWenyanHome(); break;
    case "wenyan-daily": sound.play("tap"); renderDailyWenyan(); break;
    case "wenyan-famous": sound.play("tap"); renderWenyanFamousList(); break;
    case "wenyan-piece": {
      const piece = wenyanFamousList()[Number(el.dataset.index)];
      if (piece) { sound.play("tap"); renderWenyanDetail(piece); }
      break;
    }
    case "wenyan-line": {
      const line = currentWenyanPiece?.sentences[Number(el.dataset.index)]?.text;
      if (line) {
        app.querySelectorAll(".wenyan-line").forEach((n) => n.classList.remove("lit"));
        el.classList.add("lit", "read");
        speak(line, "zh-CN");
      }
      break;
    }
    case "wenyan-keyword":
      sound.play("pop");
      toast(`「${el.dataset.word}」：${el.dataset.meaning}`, 3600);
      break;
    case "wenyan-speak": {
      const today = dailyWenyan(DAILY_WENYAN, todayStr());
      speak(today.text, "zh-CN");
      break;
    }
    case "wenyan-speak-all":
      if (currentWenyanPiece) speakPoemLines(currentWenyanPiece.sentences.map((s) => s.text));
      break;
    case "wenyan-daily-done": {
      const w = ensureWenyan();
      if (w.dailyReadDate !== todayStr()) {
        w.dailyReadDate = todayStr();
        touchStudyDay();
        addPoints(POINTS.wenyanDaily, "文言文每日一句读完");
        sound.play("fanfare");
        particles(window.innerWidth / 2, window.innerHeight * 0.35, 90);
        save();
        renderDailyWenyan();
      }
      break;
    }
    case "wenyan-game": startWenyanGame(el.dataset.kind); break;
    case "claim-daily-card": claimDailyCard(); break;
    case "answer": answerQuestion(Number(el.dataset.index), el); break;
    case "next-question": nextQuestion(); break;
    case "quit-quiz":
      session = null;
      renderHome();
      break;
    case "hint":
      if (session && !session.answered) {
        session.usedHint = true;
        sound.play("pop");
        document.querySelector("#hint-box")?.classList.add("show");
        el.style.display = "none";
      }
      break;
    case "speak": {
      const q = session?.questions[session.idx];
      if (q?.speak) speak(q.speak, /[\u4e00-\u9fff]/.test(q.speak) ? "zh-CN" : "en-US");
      break;
    }
    case "parent-hint": toast("长按这里进入家长页 👨‍👩‍👧"); break;
    case "toggle-mute":
      state.muted = !state.muted;
      sound.setEnabled(!state.muted);
      save();
      renderParent();
      break;
    case "export-progress": exportProgress(); break;
    case "grant-pending-card":
      // 兜底补发：卡因跨天重置等原因丢失时，家长手动补一张，孩子回地图点「补领动物卡」爆卡。
      if (window.confirm("补发一张待补领动物卡？孩子回到地图后点「🎁 补领动物卡」领取。")) {
        state.pendingDailyCards = (state.pendingDailyCards || 0) + 1;
        save();
        toast("已补发 🎁 回地图点「补领动物卡」");
        renderParent();
      }
      break;
    case "reset-progress":
      if (window.confirm("确定要重置全部进度吗？星星、积分、动物卡都会清零。")
        && window.confirm("再确认一次：真的清零吗？")) {
        const muted = state.muted;
        state = defaultState();
        state.muted = muted;
        state.migrated = true;
        save();
        toast("进度已重置");
        renderLevelChoice();
      }
      break;
    default: break;
  }
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    // updateViaCache: "none" 让浏览器每次都去服务器核对 sw.js 是否更新，
    // 不吃 HTTP 缓存；新版接管后自动刷新一次，iPad 上不用清缓存。
    navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" })
      .then((reg) => {
        reg.update().catch(() => {});
        document.addEventListener("visibilitychange", () => {
          if (document.visibilityState === "visible") reg.update().catch(() => {});
        });
      })
      .catch(() => {});
    let reloading = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (reloading) return;
      reloading = true;
      window.location.reload();
    });
  });
}

ensureDaily();
if (needsLevelChoice(state)) {
  renderLevelChoice();
} else {
  if (!isValidGradeLevel(state.gradeLevel)) state.gradeLevel = 2;
  viewGrade = gradeLevel();
  save();
  renderHome();
}
