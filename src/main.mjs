import { SUBJECTS, ROUTES, NODES, NODE_BY_ID, CARDS, CARD_BY_ID, routeOf } from "./content/index.mjs";
import {
  titleFor, starsFor, questionPoints, streakBonus, completionPoints, POINTS,
  nextReview, newWrongEntry, placementPassed, PLACEMENT_MAX_SKIP,
  nextStreakDays, todayStr,
} from "./engine.mjs";
import { createSoundController } from "./sound.mjs";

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
    daily: { date: "", newDone: false, reviewDone: false, freeDone: false, rewarded: false },
    muted: false,
    legacyMigrated: false,
    habitatBonusGiven: [],
  };
}

let state = loadState();

function loadState() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) return { ...defaultState(), ...JSON.parse(raw) };
  } catch { /* 忽略损坏存档 */ }
  const fresh = defaultState();
  migrateLegacy(fresh);
  return fresh;
}

// 旧版三科进度折算成爪印币，不让旧进度无声消失。
function migrateLegacy(s) {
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
      s.legacyMigrated = true;
      s.legacyBonus = Math.min(bonus, 500);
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
    state.daily = { date: today, newDone: false, reviewDone: false, freeDone: false, rewarded: false };
    state.todaySeconds = 0;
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
  if (state.stars[node.id]) return true;
  if (node.indexInRoute === 0) return true;
  const route = routeOf(node.grade, node.subject);
  const prev = route.nodes[node.indexInRoute - 1];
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
function checkDailyReward() {
  ensureDaily();
  const d = state.daily;
  if (d.newDone && d.reviewDone && d.freeDone && !d.rewarded) {
    d.rewarded = true;
    addPoints(POINTS.dailyTask, "今日任务完成");
    sound.play("level");
  }
  save();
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

const ISLANDS = [
  { grade: 1, label: "一年级岛", style: "left:0%;bottom:0%;width:29%;height:40%;z-index:4" },
  { grade: 2, label: "二年级岛", style: "left:11%;top:27%;width:35%;height:44%;z-index:5" },
  { grade: 3, label: "三年级岛 🔒", style: "left:44%;top:46%;width:35%;height:38%;z-index:4", locked: true },
  { grade: 4, label: "四年级岛 🔒", style: "left:69%;top:34%;width:30%;height:36%;z-index:4", locked: true },
  { grade: 5, label: "五年级岛 🔒", style: "left:54%;top:13%;width:31%;height:34%;z-index:4", locked: true },
  { grade: 6, label: "六年级岛 🔒", style: "left:78%;top:0%;width:22%;height:32%;z-index:4", locked: true },
];

function recommendedNode() {
  // 按星期轮换科目，推荐二年级下一关
  const subject = SUBJECTS[new Date().getDay() % SUBJECTS.length];
  const route = routeOf(2, subject.key);
  return currentNode(route) || ROUTES.filter((r) => r.grade === 2).map(currentNode).find(Boolean) || null;
}

function renderHome() {
  ensureDaily();
  const rec = recommendedNode();
  const due = dueWrong().length + unlitCards().length;
  const d = state.daily;
  const sparkles = Array.from({ length: 24 }, () => {
    const left = (Math.random() * 96).toFixed(1);
    const top = (Math.random() * 90).toFixed(1);
    const size = 12 + Math.random() * 16;
    const delay = (Math.random() * 1.9).toFixed(2);
    return `<span class="sparkle" style="left:${left}%;top:${top}%;font-size:${size}px;animation-delay:${delay}s">✦</span>`;
  }).join("");
  app.innerHTML = `
  <section class="map-screen" aria-label="年级岛屿地图">
    <img class="map-bg" src="./assets/island-map.svg" alt="海洋中的六个年级岛屿">
    <div class="glow-ring"></div>
    ${sparkles}
    <div class="hud">
      <span class="pill title-pill">🫧 Zoe · ${esc(titleFor(state.points))}</span>
      <span class="pill" id="hud-stars">⭐ ${totalStars()}</span>
      <span class="pill">🐾 ${state.points}</span>
      <span class="pill">🃏 ${ownedCards()}/${CARDS.length}</span>
      <span class="pill">🔥 ${state.streakDays} 天</span>
    </div>
    ${ISLANDS.map((island) => `
      <button type="button" class="island-btn ${island.locked ? "locked" : ""}" style="${island.style}"
        data-action="${island.locked ? "locked-island" : "open-grade"}" data-grade="${island.grade}"
        aria-label="${island.label}">
        <span class="island-label">${island.label}</span>
      </button>`).join("")}
    <aside class="daily-bubble">
      <h3>📋 今日任务</h3>
      <ul>
        <li class="${d.newDone ? "done" : ""}">新学一关${rec ? `：${SUBJECTS.find((s) => s.key === rec.subject).name}「${esc(rec.title)}」` : ""}</li>
        <li class="${d.reviewDone ? "done" : ""}">复习错题${due > 0 ? `（${due} 道到期）` : ""}</li>
        <li class="${d.freeDone ? "done" : ""}">自选一关</li>
      </ul>
      <p style="margin:8px 0">完成奖励 🐾 +${POINTS.dailyTask}${d.rewarded ? "（已领取 ✅）" : ""}</p>
      <button type="button" class="primary-btn" data-action="daily-start">开始探险</button>
    </aside>
    <div class="map-corner">
      <button type="button" class="corner-btn" data-action="open-album">🃏 动物图鉴</button>
      <button type="button" class="corner-btn" data-action="open-review">📝 复习${due > 0 ? ` (${due})` : ""}</button>
      <button type="button" class="corner-btn" data-action="open-sudoku">🧩 数独</button>
    </div>
    <button type="button" class="parent-entry" data-action="parent-hint">家长入口（长按）</button>
  </section>`;
  bindParentLongPress();
  if (state.legacyBonus && !state.legacyToastShown) {
    state.legacyToastShown = true;
    save();
    setTimeout(() => toast(`旧版进度已折算成 ${state.legacyBonus} 爪印币 🐾`, 3600), 500);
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

function starText(n) {
  return "★".repeat(n) + "☆".repeat(3 - n);
}

function renderRoute(grade = viewGrade, subjectKey = viewSubject) {
  viewGrade = grade;
  viewSubject = subjectKey;
  const route = routeOf(grade, subjectKey);
  const subject = SUBJECTS.find((s) => s.key === subjectKey);
  const cur = currentNode(route);
  const rowH = 118;
  const height = Math.max(460, route.nodes.length * rowH + 90);
  const points = route.nodes.map((node, i) => {
    const x = 50 + Math.sin(i * 0.85) * 30; // 蜿蜒 S 形
    const y = 70 + i * rowH;
    return { node, x, y };
  });
  const pathD = points.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ");
  const doneCount = route.nodes.filter((n) => state.stars[n.id]).length;
  app.innerHTML = `
  <section class="page">
    <div class="page-head">
      <button type="button" class="back-btn" data-action="go-home">← 回地图</button>
      <h1>${grade === 1 ? "🌱 一年级岛" : "🚀 二年级岛"} · ${subject.icon} ${subject.name}</h1>
      <span class="pill">已通关 ${doneCount}/${route.nodes.length}</span>
      <span class="pill">⭐ ${totalStars()}</span>
      <span class="pill">🐾 ${state.points}</span>
    </div>
    <div class="route-wrap">
      <nav class="subject-tabs">
        ${SUBJECTS.map((s) => `
          <button type="button" class="subject-tab ${s.key === subjectKey ? "on" : ""}"
            style="${s.key === subjectKey ? `background:${s.color}` : ""}"
            data-action="switch-subject" data-subject="${s.key}">${s.icon} ${s.name}</button>`).join("")}
        ${subjectKey === "logic" ? `<button type="button" class="subject-tab" data-action="open-sudoku">🧩 数独挑战</button>` : ""}
      </nav>
      <div style="flex:1">
        <div class="route-tools">
          ${cur ? `<button type="button" class="ghost-btn" data-action="placement" data-node="${cur.id}">⚡ 定级挑战（最多跳三关）</button>` : ""}
          <span class="hint-text">🎁 是宝箱关，通关能爆动物卡；灰色关卡要先通关前一关。</span>
        </div>
        <div class="route-path" style="height:${height}px">
          <svg viewBox="0 0 100 ${height}" preserveAspectRatio="none" aria-hidden="true">
            <path d="${pathD}" fill="none" stroke="#b7d8a8" stroke-width="2.2" stroke-dasharray="1.6 1.4" stroke-linecap="round" vector-effect="non-scaling-stroke" style="stroke-width:7px"/>
          </svg>
          ${points.map(({ node, x, y }) => {
            const stars = state.stars[node.id] || 0;
            const unlocked = nodeUnlocked(node);
            const isCurrent = cur && cur.id === node.id;
            const cardOwned = node.cardId && state.cards[node.cardId];
            return `
            <button type="button"
              class="route-node ${node.chest ? "chest" : ""} ${isCurrent ? "current" : ""} ${unlocked ? "" : "locked"}"
              style="left:${x}%;top:${y}px"
              data-action="${unlocked ? "start-node" : "locked-node"}" data-node="${node.id}"
              aria-label="${esc(node.title)}">
              ${node.chest ? `<span class="chest-mark">${cardOwned ? "🃏" : "🎁"}</span>` : ""}
              <span class="node-title">${unlocked ? esc(node.title) : "🔒"}</span>
              <span class="node-stars">${stars ? starText(stars) : (unlocked ? node.section : "")}</span>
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
  save();
  const needCard = stars > 0 && node.chest && node.cardId && !state.cards[node.cardId];
  const finished = session;
  session = null;
  renderResult({
    stars,
    title: stars > 0 ? `「${node.title}」通关！` : "差一点点，再试一次",
    lines: [
      `答对 ${finished.correct}/${total} 题（${Math.round(accuracy * 100)}%），获得 🐾 ${finished.pointsEarned} 分`,
      stars > 0
        ? (needCard ? "宝箱打开啦，有一张神秘动物卡等你！" : "下一关已经解锁，去看看吧。")
        : "答对 60% 就能通关，看看讲解再挑战一次吧。",
      state.todaySeconds >= 20 * 60 ? "今天已经学了 20 分钟啦，休息一下眼睛吧 👀" : "",
    ].filter(Boolean),
    backToRoute: true,
    grade: node.grade, subject: node.subject,
    cardId: needCard ? node.cardId : null,
    retryNodeId: stars === 0 ? node.id : null,
  });
}

function renderResult({ stars, title, lines, backToRoute, grade, subject, cardId, retryNodeId }) {
  const starStr = stars > 0 ? "⭐".repeat(stars) + "☆".repeat(3 - stars) : "💪";
  app.innerHTML = `
  <section class="page">
    <div class="result-box">
      <div class="result-stars">${starStr}</div>
      <h2>${esc(title)}</h2>
      ${lines.map((l) => `<p>${esc(l)}</p>`).join("")}
      <p>现在有 ⭐ ${totalStars()} · 🐾 ${state.points}（${esc(titleFor(state.points))}）· 🃏 ${ownedCards()}/${CARDS.length}</p>
      <div class="result-actions">
        ${cardId ? `<button type="button" class="primary-btn" data-action="open-card" data-card="${cardId}">🎁 打开神秘卡</button>` : ""}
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

/* ================= 爆卡 ================= */

function cardFrontHtml(card) {
  return `
    <div class="animal">${card.emoji}</div>
    <div class="card-name">${esc(card.name)}</div>
    <div class="card-en">${esc(card.english)}</div>
    <div class="card-info">🏠 ${esc(card.home)}<br>🍽️ ${esc(card.food)}<br>💡 ${esc(card.fact)}</div>
    <span class="rarity-tag ${card.rarity}">${RARITY_NAME[card.rarity]} · ${esc(card.habitat)}</span>`;
}

function openCardBurst(cardId) {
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
    state.cards[card.id] = { obtainedAt: todayStr(), lit };
    if (card.rarity === "shiny") addPoints(POINTS.shinyCard, "获得闪卡");
    checkHabitatBonus();
    save();
    document.querySelector("#card-quiz").style.display = "none";
    const closeBtn = document.querySelector("#card-close");
    closeBtn.style.display = "";
    closeBtn.onclick = () => {
      overlayRoot.innerHTML = "";
      sound.play("tap");
      renderRoute(viewGrade, viewSubject);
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
        <div class="parent-actions">
          <button type="button" class="ghost-btn" data-action="toggle-mute">${state.muted ? "🔇 音效已关（点开）" : "🔊 音效已开（点关）"}</button>
          <button type="button" class="ghost-btn" data-action="export-progress">⬇️ 导出进度</button>
          <label class="ghost-btn" style="display:inline-block">⬆️ 导入进度
            <input type="file" accept="application/json" id="import-file" style="display:none">
          </label>
          <button type="button" class="danger-btn" data-action="reset-progress">重置全部进度</button>
        </div>
        <p style="margin-top:14px">旧版游戏（加减法/英语/语文/数独）保留在
          <a href="./legacy.html">旧版入口</a>，数独也可以从地图直接进。</p>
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
    case "go-home": sound.play("tap"); session = null; renderHome(); break;
    case "open-grade": sound.play("tap"); renderRoute(Number(el.dataset.grade), viewSubject); break;
    case "locked-island":
      sound.play("wrong");
      toast(`${el.dataset.grade}年级岛还没解锁，先把一、二年级探险完吧 🔒`);
      break;
    case "switch-subject": sound.play("tap"); renderRoute(viewGrade, el.dataset.subject); break;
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
      renderRoute(2, viewSubject);
      toast("自选一关开始吧！");
      break;
    }
    case "open-review": startReview(); break;
    case "open-album": sound.play("tap"); renderAlbum(); break;
    case "card-detail": showCardDetail(el.dataset.card); break;
    case "open-card": openCardBurst(el.dataset.card); break;
    case "back-route": renderRoute(Number(el.dataset.grade), el.dataset.subject); break;
    case "open-sudoku": window.location.href = "./legacy.html#sudoku"; break;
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
    case "reset-progress":
      if (window.confirm("确定要重置全部进度吗？星星、积分、动物卡都会清零。")
        && window.confirm("再确认一次：真的清零吗？")) {
        const muted = state.muted;
        state = defaultState();
        state.muted = muted;
        state.legacyMigrated = true;
        save();
        toast("进度已重置");
        renderHome();
      }
      break;
    default: break;
  }
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}

ensureDaily();
save();
renderHome();
