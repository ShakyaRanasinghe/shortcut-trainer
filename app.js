// ── QUIZ LOGIC ────────────────────────────────────────────────────────────
function finalize(ok) {
  S.status = ok ? "correct" : "wrong";
  S.score.t++;
  if (ok) {
    S.score.c++;
    S.streak++;
    if (S.streak > S.bestStreak) S.bestStreak = S.streak;
    soundCorrect();
    if (S.streak > 0 && S.streak % 5 === 0) soundStreak();
  } else {
    S.streak = 0;
    soundWrong();
  }
  initStatsForCat(S.cat);
  S.stats[S.cat].quiz.totalAttempts++;
  if (ok) S.stats[S.cat].quiz.correct++;
  if (S.streak > (S.stats[S.cat].quiz.bestStreak || 0)) S.stats[S.cat].quiz.bestStreak = S.streak;
  const pct = Math.round(S.stats[S.cat].quiz.correct / S.stats[S.cat].quiz.totalAttempts * 100);
  if (pct > (S.stats[S.cat].quiz.bestPct || 0)) S.stats[S.cat].quiz.bestPct = pct;
  saveStats();
  render();
}

function nextQ() {
  S.idx++;
  if (S.idx >= S.shuffled.length) { S.shuffled = shuffle(getItems()); S.idx = 0; }
  S.status = null; S.pressed = []; S.textInput = ""; S.showAnswer = false; S.hint = false; S.seqBuf = [];
  render();
  setTimeout(() => { const i = document.getElementById("ci"); if (i) i.focus(); }, 50);
}

function checkText() {
  const cur = S.shuffled[S.idx];
  if (!cur || !cur.text) return;
  finalize(S.textInput.trim() === cur.v || S.textInput.trim().startsWith(cur.v + " "));
}

// ── PRACTICE LOGIC ────────────────────────────────────────────────────────
function practiceFinalize(ok) {
  S.practiceAttempts++;
  if (ok) {
    S.practiceStatus = "correct";
    S.practiceCompleted++;
    S.totalPracticed++;
    initStatsForCat(S.cat);
    S.stats[S.cat].practice.completed++;
    soundCorrect();
    saveStats();
    render();
    setTimeout(() => { if (S.practiceStatus === "correct") practiceNext(); }, 1200);
  } else {
    S.practiceStatus = "retry";
    S.practicePressed = [...S.pressed];
    soundWrong();
    render();
  }
}

function practiceNext() {
  S.practiceIdx++;
  if (S.practiceIdx >= S.practiceItems.length) {
    S.practiceStatus = "done";
    initStatsForCat(S.cat);
    S.stats[S.cat].practice.sessions++;
    saveStats();
    render();
    return;
  }
  S.practiceStatus = null; S.practiceSeqBuf = []; S.practiceTextInput = "";
  S.practicePressed = []; S.practiceAttempts = 0; S.practiceShowAnswer = false;
  render();
  setTimeout(() => { const i = document.getElementById("pi"); if (i) i.focus(); }, 50);
}

function practiceSkip() { practiceNext(); }

function practiceRestart() {
  S.practiceItems = getItems();
  S.practiceIdx = 0; S.practiceStatus = null;
  S.practiceSeqBuf = []; S.practiceTextInput = "";
  S.practicePressed = []; S.practiceAttempts = 0; S.practiceCompleted = 0;
  render();
}

function checkPracticeText() {
  const cur = S.practiceItems[S.practiceIdx];
  if (!cur || !cur.text) return;
  const got = S.practiceTextInput.trim();
  S.pressed = [];
  practiceFinalize(got === cur.v || got.startsWith(cur.v + " "));
}

// ── KEYBOARD LISTENER ─────────────────────────────────────────────────────
document.addEventListener("keydown", e => {
  if (!S.started) return;
  // Practice mode
  if (S.mode === "practice" && S.practiceItems.length) {
    const cur = S.practiceItems[S.practiceIdx];
    if (!cur || cur.text) return;
    const canAct = S.practiceStatus === null || S.practiceStatus === "retry";
    if (!canAct) return;

    if (cur.seq) {
      if (["Shift", "Control", "Alt", "Meta"].includes(e.key)) return;
      if (S.practiceStatus === "retry") S.practiceStatus = null;
      S.practiceSeqBuf.push(e.key);
      if (S.practiceSeqTimer) clearTimeout(S.practiceSeqTimer);
      S.practiceSeqTimer = setTimeout(() => { S.practiceSeqBuf = []; render(); }, 2000);
      render();
      if (S.practiceSeqBuf.length === cur.seq.length) {
        const ok = S.practiceSeqBuf.every((k, i) => k === cur.seq[i]);
        S.practiceSeqBuf = []; S.pressed = [];
        practiceFinalize(ok);
      }
      return;
    }

    if (["F5", "F11", "F12"].includes(e.key)) return;
    if (e.ctrlKey || e.altKey || e.metaKey) e.preventDefault();
    if (["Control", "Shift", "Alt", "Meta"].includes(e.key)) return;

    if (S.practiceStatus === "retry") S.practiceStatus = null;
    const combo = [];
    if (e.ctrlKey) combo.push("Control");
    if (e.shiftKey) combo.push("Shift");
    if (e.altKey) combo.push("Alt");
    if (e.metaKey) combo.push("Meta");
    combo.push(e.key); S.pressed = combo;
    const exp = (cur.k || []).map(norm), got = combo.map(norm);
    practiceFinalize(exp.length === got.length && exp.every((k, i) => k === got[i]));
    return;
  }

  // Quiz mode
  if (S.mode !== "quiz" || !S.shuffled.length || S.status !== null) return;
  const cur = S.shuffled[S.idx];
  if (!cur || cur.text) return;

  if (cur.seq) {
    if (["Shift", "Control", "Alt", "Meta"].includes(e.key)) return;
    S.seqBuf.push(e.key);
    if (S.seqTimer) clearTimeout(S.seqTimer);
    S.seqTimer = setTimeout(() => { S.seqBuf = []; render(); }, 2000);
    render();
    if (S.seqBuf.length === cur.seq.length) {
      const ok = S.seqBuf.every((k, i) => k === cur.seq[i]);
      S.seqBuf = []; finalize(ok);
    }
    return;
  }

  if (["F5", "F11", "F12"].includes(e.key)) return;
  if (e.ctrlKey || e.altKey || e.metaKey) e.preventDefault();
  if (["Control", "Shift", "Alt", "Meta"].includes(e.key)) return;
  const combo = [];
  if (e.ctrlKey) combo.push("Control");
  if (e.shiftKey) combo.push("Shift");
  if (e.altKey) combo.push("Alt");
  if (e.metaKey) combo.push("Meta");
  combo.push(e.key); S.pressed = combo;
  const exp = (cur.k || []).map(norm), got = combo.map(norm);
  finalize(exp.length === got.length && exp.every((k, i) => k === got[i]));
});

// ── GLOBAL ACTIONS ────────────────────────────────────────────────────────
function setCat(c) { S.cat = c; S.sidebarOpen = false; S.started = false; startCat(); render(); }
function setMode(m) { S.mode = m; S.started = false; startCat(); render(); }
function startSession() { S.started = true; startCat(); render(); setTimeout(() => { const i = document.getElementById("ci") || document.getElementById("pi"); if (i) i.focus(); }, 60); }
function setGitSub(s) { S.gitSub = s; startCat(); render(); }

function toggleTheme() {
  S.theme = S.theme === "dark" ? "light" : "dark";
  applyTheme(); saveStats(); render();
}

function toggleSound() {
  initAudio();
  S.soundEnabled = !S.soundEnabled;
  if (S.soundEnabled) soundCorrect();
  saveStats(); render();
}

function toggleSidebar() {
  S.sidebarOpen = !S.sidebarOpen; render();
}

// ── RENDER HELPERS ────────────────────────────────────────────────────────
function keysHtml(d) {
  return d.split(" + ").map(k => `<span class="keycap">${k}</span>`).join("");
}

function answerHtml(cur, isGit) {
  return (isGit || cur.text) ? `<code class="cmd-code">${cur.d}</code>` : `<div class="keys-row">${keysHtml(cur.d)}</div>`;
}

function descHtml(cur) {
  if (!cur.desc) return "";
  return `<div class="desc-box"><span class="desc-when">When: ${cur.when || ""}</span>${cur.desc}</div>`;
}

// ── RENDER: SIDEBAR ───────────────────────────────────────────────────────
function renderSidebar() {
  const isGit = S.cat === "Git (CMD)";
  const catKeys = Object.keys(CATS);
  const catCount = c => CATS[c].length;

  let h = `<div class="sidebar-header">
    <div class="sidebar-logo">
      <svg xmlns="http://www.w3.org/2000/svg" class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h0M10 10h0M14 10h0M18 10h0M8 14h8"/></svg>
      <span>Trainer</span>
    </div>
    <button class="sidebar-close" onclick="toggleSidebar()" aria-label="Close menu">
      <svg xmlns="http://www.w3.org/2000/svg" class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6L6 18M6 6l12 12"/></svg>
    </button>
  </div>`;

  // Categories
  h += `<div class="sidebar-section"><div class="sidebar-label">Categories</div>`;
  catKeys.forEach(c => {
    const meta = CAT_META[c] || {};
    const active = S.cat === c;
    h += `<button class="sidebar-item${active ? " active" : ""}" onclick="setCat('${c}')">
      <span class="sidebar-item-icon">${meta.icon || ""}</span>
      <span class="sidebar-item-text">${c}</span>
      <span class="sidebar-item-count">${catCount(c)}</span>
    </button>`;
  });
  h += `</div>`;

  // Git subcategories
  if (isGit) {
    h += `<div class="sidebar-section"><div class="sidebar-label">Git Topics</div>`;
    Object.keys(GIT_SUBS).forEach(s => {
      const active = S.gitSub === s;
      h += `<button class="sidebar-sub${active ? " active" : ""}" onclick="setGitSub('${s.replace(/'/g, "\\'")}')">${s}</button>`;
    });
    h += `</div>`;
  }

  // Stats summary
  initStatsForCat(S.cat);
  const qs = S.stats[S.cat]?.quiz || {};
  h += `<div class="sidebar-section"><div class="sidebar-label">Stats</div>
    <div class="sidebar-stats">
      <div class="sidebar-stat"><span class="sidebar-stat-num">${S.totalPracticed}</span><span class="sidebar-stat-lbl">Practiced</span></div>
      <div class="sidebar-stat"><span class="sidebar-stat-num streak-num">${S.streak}</span><span class="sidebar-stat-lbl">Streak</span></div>
      <div class="sidebar-stat"><span class="sidebar-stat-num">${qs.bestPct || 0}%</span><span class="sidebar-stat-lbl">Best</span></div>
    </div>
  </div>`;

  // Toggles
  h += `<div class="sidebar-footer">
    <button class="sidebar-toggle" onclick="toggleTheme()" title="Toggle theme">
      ${S.theme === "dark"
        ? '<svg xmlns="http://www.w3.org/2000/svg" class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg>'
        : '<svg xmlns="http://www.w3.org/2000/svg" class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z"/></svg>'}
      <span>${S.theme === "dark" ? "Light mode" : "Dark mode"}</span>
    </button>
    <button class="sidebar-toggle" onclick="toggleSound()" title="Toggle sound">
      ${S.soundEnabled
        ? '<svg xmlns="http://www.w3.org/2000/svg" class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M19.07 4.93a10 10 0 010 14.14M15.54 8.46a5 5 0 010 7.07"/></svg>'
        : '<svg xmlns="http://www.w3.org/2000/svg" class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>'}
      <span>${S.soundEnabled ? "Sound on" : "Sound off"}</span>
    </button>
  </div>`;

  return h;
}

// ── RENDER: PRACTICE ──────────────────────────────────────────────────────
function renderPractice() {
  const isGit = S.cat === "Git (CMD)";
  const items = S.practiceItems;
  const pcur = items[S.practiceIdx];

  if (S.practiceStatus === "done" || !items.length) {
    return `<div class="complete-card fade-in">
      <div class="complete-icon">&#127942;</div>
      <h2 class="complete-title">Practice Complete!</h2>
      <p class="complete-desc">You've gone through all ${items.length} shortcuts in <strong>${S.cat}${isGit && S.gitSub !== "All" ? " > " + S.gitSub : ""}</strong></p>
      <div class="complete-stats">
        <div class="complete-stat"><span class="complete-stat-num">${items.length}</span><span class="complete-stat-lbl">Total</span></div>
        <div class="complete-stat"><span class="complete-stat-num correct-color">${S.practiceCompleted}</span><span class="complete-stat-lbl">Completed</span></div>
        <div class="complete-stat"><span class="complete-stat-num warn-color">${items.length - S.practiceCompleted}</span><span class="complete-stat-lbl">Skipped</span></div>
      </div>
      <button class="btn-primary" onclick="practiceRestart()" style="margin-top:24px">Restart Practice</button>
    </div>`;
  }

  if (!pcur) return `<p class="empty-state">No items available.</p>`;

  const total = items.length;
  const stepNum = S.practiceIdx + 1;
  const pct = Math.round((S.practiceIdx / total) * 100);
  const cardClass = S.practiceStatus === "correct" ? "card-correct" : S.practiceStatus === "retry" ? "card-wrong shake" : "";

  let h = `<div class="progress-row">
    <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
    <span class="progress-label">Step ${stepNum} of ${total}</span>
  </div>
  <div class="main-card ${cardClass} slide-up">
    <span class="step-badge">Step ${stepNum}</span>
    <h2 class="card-title">${pcur.a}</h2>
    ${descHtml(pcur)}
    `;

  if (S.practiceStatus === null) {
    if (pcur.text) {
      h += `<p class="prompt-text pulse">Type the command and press Enter</p>
      <div class="input-row">
        <input id="pi" class="text-input" type="text" placeholder="Type command here..."
          value="${S.practiceTextInput.replace(/"/g, '&quot;')}"
          oninput="S.practiceTextInput=this.value"
          onkeydown="if(event.key==='Enter')checkPracticeText()"/>
        <button class="btn-check" onclick="checkPracticeText()">&#x21b5;</button>
      </div>`;
    } else if (pcur.seq) {
      h += `<p class="prompt-text pulse">${S.practiceSeqBuf.length > 0 ? `<span class="seq-progress">Pressed: ${S.practiceSeqBuf.join(" \u2192 ")}</span>` : "Press the key sequence..."}</p>`;
    } else {
      h += `<p class="prompt-text pulse">Press the shortcut...</p>`;
    }
    if (S.practiceShowAnswer) {
      h += `<div class="answer-reveal" style="margin-top:12px">${answerHtml(pcur, isGit)}</div>`;
    }
  } else if (S.practiceStatus === "correct") {
    h += `<div class="result-msg correct-color fade-in">\u2713 Got it!</div>
    <div class="instruction-box"><div class="instruction-label">Answer</div><div class="instruction-answer">${answerHtml(pcur, isGit)}</div></div>`;
  } else if (S.practiceStatus === "retry") {
    h += `<div class="result-msg wrong-color">\u2717 Not quite — try again!</div>`;
    if (pcur.text && S.practiceTextInput) {
      h += `<div class="you-typed"><span class="label-sm">You typed:</span> <code class="cmd-code wrong-cmd">${S.practiceTextInput}</code></div>`;
    } else if (!pcur.text && S.practicePressed.length) {
      h += `<div class="you-typed"><span class="label-sm">You pressed:</span> <span class="keys-row">${S.practicePressed.map(k => `<span class="keycap">${k}</span>`).join("")}</span></div>`;
    }
    h += `<div class="you-typed"><span class="label-sm">Correct answer:</span> ${answerHtml(pcur, isGit)}</div>`;
    h += `<div class="action-row" style="margin-top:14px"><button class="btn-primary" onclick="S.practiceStatus=null;S.practiceShowAnswer=false;S.practicePressed=[];S.practiceTextInput='';S.practiceSeqBuf=[];render();setTimeout(()=>{const i=document.getElementById('pi');if(i)i.focus();},60)">Retry</button></div>`;
  }

  h += `</div>`;

  if (S.practiceStatus !== "correct") {
    h += `<div class="action-row">`;
    if (S.practiceStatus === null && !S.practiceShowAnswer) {
      h += `<button class="btn-ghost" onclick="S.practiceShowAnswer=true;render()">Show Answer</button>`;
    }
    h += `<button class="btn-ghost" onclick="practiceSkip()">Skip &rarr;</button></div>`;
  }
  return h;
}

// ── RENDER: QUIZ ──────────────────────────────────────────────────────────
function renderQuiz() {
  const isGit = S.cat === "Git (CMD)";
  const allItems = CATS[S.cat];
  const blockedCount = isGit ? 0 : allItems.filter(x => x.block).length;
  const cur = S.shuffled[S.idx];
  const pct = S.score.t > 0 ? Math.round(S.score.c / S.score.t * 100) : 0;
  let h = "";

  if (blockedCount > 0) {
    h += `<div class="banner-warn"><strong>${blockedCount}</strong> shortcuts blocked by Chrome/OS are skipped. View them in Cheat Sheet.</div>`;
  }

  if (!cur || !S.shuffled.length) {
    return h + `<p class="empty-state">No quizzable shortcuts here.</p>`;
  }

  const cc = S.status === "correct" ? "card-correct" : S.status === "wrong" ? "card-wrong shake" : "";
  h += `<div class="scorebar">
    <span class="score-label">Q ${S.score.t + (S.status ? 0 : 1)} / ${S.shuffled.length}</span>
    <span>
      <span class="correct-color">\u2713 ${S.score.c}</span>
      <span class="wrong-color" style="margin-left:12px">\u2717 ${S.score.t - S.score.c}</span>
      <span class="warn-color" style="margin-left:12px">${pct}%</span>
      ${S.streak >= 2 ? `<span class="streak-badge">\uD83D\uDD25 ${S.streak}</span>` : ""}
    </span>
  </div>
  <div class="main-card ${cc} slide-up">
    <span class="cat-label">${S.cat}${isGit && S.gitSub !== "All" ? " > " + S.gitSub : ""}</span>
    <h2 class="card-title">${cur.a}</h2>
    ${descHtml(cur)}`;

  if (!S.status) {
    if (cur.text) {
      h += `<div class="input-row">
        <input id="ci" class="text-input" type="text" placeholder="Type command, press Enter..."
          value="${S.textInput.replace(/"/g, '&quot;')}"
          oninput="S.textInput=this.value"
          onkeydown="if(event.key==='Enter')checkText()"/>
        <button class="btn-check" onclick="checkText()">&#x21b5;</button>
      </div>
      ${S.hint ? `<div class="hint-pill">Starts with: <strong>${cur.v.split(" ").slice(0, 2).join(" ")}</strong>...</div>` : ""}`;
    } else if (cur.seq) {
      h += `<p class="prompt-text pulse">${S.seqBuf.length > 0 ? `<span class="seq-progress">Pressed: ${S.seqBuf.join(" \u2192 ")}</span>` : "Press the key sequence..."}</p>`;
    } else {
      h += `<p class="prompt-text pulse">Press the shortcut now...</p>`;
    }
  }
  if (S.status === "correct") {
    h += `<div class="result-msg correct-color fade-in">\u2705 Correct!</div>${answerHtml(cur, isGit)}`;
  }
  if (S.status === "wrong") {
    h += `<div class="result-msg wrong-color">\u274c Not quite!</div>`;
    if (cur.text && S.textInput) h += `<div class="you-typed"><span class="label-sm">You typed:</span> <code class="cmd-code wrong-cmd">${S.textInput}</code></div>`;
    else if (!cur.text && S.pressed.length) h += `<div class="you-typed"><span class="label-sm">You pressed:</span> <span class="keys-row">${S.pressed.map(k => `<span class="keycap">${k}</span>`).join("")}</span></div>`;
    h += `<div class="you-typed"><span class="label-sm">Correct answer:</span></div>${answerHtml(cur, isGit)}`;
  }
  h += `</div>`;

  h += `<div class="action-row">`;
  if (!S.status) {
    if (cur.text && !S.hint) h += `<button class="btn-ghost" onclick="S.hint=true;render()">Hint</button>`;
    if (!S.showAnswer) h += `<button class="btn-ghost" onclick="S.showAnswer=true;render()">Show Answer</button>`;
    else h += `<div class="answer-reveal">${answerHtml(cur, isGit)}</div>`;
  } else {
    h += `<button class="btn-primary" onclick="nextQ()">Next &rarr;</button>`;
  }
  h += `</div>`;

  const pb = S.shuffled.length > 0 ? Math.round(S.score.t / S.shuffled.length * 100) : 0;
  h += `<div class="progress-track" style="margin-top:20px"><div class="progress-fill" style="width:${pb}%"></div></div>`;
  return h;
}

// ── RENDER: CHEAT SHEET ───────────────────────────────────────────────────
function renderCheatSheet() {
  const isGit = S.cat === "Git (CMD)";
  const allItems = CATS[S.cat];
  let h = "";

  if (isGit) {
    const groups = S.gitSub === "All"
      ? Object.entries(GIT_SUBS).filter(([k]) => k !== "All")
      : [[S.gitSub, GIT_SUBS[S.gitSub]]];
    groups.forEach(([label, filter]) => {
      const items = filter ? CATS["Git (CMD)"].filter(x => filter.some(f => x.v.startsWith(f))) : CATS["Git (CMD)"];
      h += `<div class="group-heading">${label}</div>`;
      items.forEach(item => {
        h += `<div class="ref-item">
          <div class="ref-top"><span class="ref-name">${item.a}</span><code class="ref-key git-key">${item.d}</code></div>
          ${item.desc ? `<div class="ref-desc"><span class="ref-when">When: ${item.when}</span>${item.desc}</div>` : ""}
        </div>`;
      });
    });
  } else {
    allItems.forEach(item => {
      h += `<div class="ref-item${item.block ? " ref-blocked" : ""}">
        <div class="ref-top">
          <span class="ref-name">${item.a}${item.block ? '<span class="blocked-tag">Chrome/OS</span>' : ""}</span>
          <span class="ref-key ${item.text ? "git-key" : "shortcut-key"}">${item.d}</span>
        </div>
        ${item.desc ? `<div class="ref-desc"><span class="ref-when">When: ${item.when}</span>${item.desc}</div>` : ""}
      </div>`;
    });
  }
  return h;
}

// ── RENDER: START SCREEN ──────────────────────────────────────────────────
function renderStartScreen() {
  const isGit = S.cat === "Git (CMD)";
  const items = getItems();
  const allItems = getAllItems();
  const blockedCount = allItems.filter(x => x.block).length;
  const meta = CAT_META[S.cat] || {};
  const modeLabel = S.mode === "practice" ? "Practice" : "Quiz";
  const modeDesc = S.mode === "practice"
    ? "Step through each shortcut one by one. See the expected input, try it yourself, and move on when correct."
    : "Shortcuts are shuffled randomly. Recall them from memory to build your streak and track accuracy.";
  const modeIcon = S.mode === "practice"
    ? '<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3h6a4 4 0 014 4v14a3 3 0 00-3-3H2z"/><path d="M22 3h-6a4 4 0 00-4 4v14a3 3 0 013-3h7z"/></svg>'
    : '<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 015.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>';

  const catStats = S.stats[S.cat];
  const quizBest = catStats?.quiz?.bestPct || 0;
  const practiced = catStats?.practice?.completed || 0;
  const sessions = catStats?.practice?.sessions || 0;

  let h = `<div class="start-screen fade-in">
    <div class="start-icon">${modeIcon}</div>
    <h1 class="start-title">${modeLabel}: ${S.cat}</h1>
    ${isGit && S.gitSub !== "All" ? `<span class="start-sub">Topic: ${S.gitSub}</span>` : ""}
    <p class="start-desc">${modeDesc}</p>
    <div class="start-stats">
      <div class="start-stat"><span class="start-stat-num">${items.length}</span><span class="start-stat-lbl">${S.mode === "practice" ? "Steps" : "Questions"}</span></div>`;
  if (blockedCount > 0) {
    h += `<div class="start-stat"><span class="start-stat-num warn-color">${blockedCount}</span><span class="start-stat-lbl">Blocked</span></div>`;
  }
  if (S.mode === "quiz") {
    h += `<div class="start-stat"><span class="start-stat-num">${quizBest}%</span><span class="start-stat-lbl">Best Score</span></div>`;
  } else {
    h += `<div class="start-stat"><span class="start-stat-num">${sessions}</span><span class="start-stat-lbl">Sessions</span></div>`;
  }
  h += `<div class="start-stat"><span class="start-stat-num streak-num">${S.bestStreak}</span><span class="start-stat-lbl">Best Streak</span></div>
    </div>
    <button class="btn-start" onclick="startSession()">
      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="currentColor" stroke="none"><polygon points="5 3 19 12 5 21 5 3"/></svg>
      Start ${modeLabel}
    </button>
  </div>`;
  return h;
}

// ── MAIN RENDER ───────────────────────────────────────────────────────────
function render() {
  // Sidebar
  document.getElementById("sidebar").innerHTML = renderSidebar();
  document.getElementById("sidebar").className = `sidebar${S.sidebarOpen ? " open" : ""}`;
  document.getElementById("overlay").className = `overlay${S.sidebarOpen ? " open" : ""}`;

  // Mode tabs
  const modes = [
    { id: "practice", label: "Practice", icon: '<svg xmlns="http://www.w3.org/2000/svg" class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 3h6a4 4 0 014 4v14a3 3 0 00-3-3H2z"/><path d="M22 3h-6a4 4 0 00-4 4v14a3 3 0 013-3h7z"/></svg>' },
    { id: "quiz", label: "Quiz", icon: '<svg xmlns="http://www.w3.org/2000/svg" class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 015.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>' },
    { id: "cheatsheet", label: "Cheat Sheet", icon: '<svg xmlns="http://www.w3.org/2000/svg" class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 016.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z"/></svg>' },
  ];

  let topBar = `<button class="hamburger" onclick="toggleSidebar()" aria-label="Open menu">
    <svg xmlns="http://www.w3.org/2000/svg" class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 12h18M3 6h18M3 18h18"/></svg>
  </button>
  <div class="mode-tabs">
    ${modes.map(m => `<button class="mode-tab${S.mode === m.id ? " active" : ""}" onclick="setMode('${m.id}')">${m.icon}<span>${m.label}</span></button>`).join("")}
  </div>`;

  let content = "";
  if ((S.mode === "practice" || S.mode === "quiz") && !S.started) {
    content = renderStartScreen();
  } else if (S.mode === "practice") content = renderPractice();
  else if (S.mode === "quiz") content = renderQuiz();
  else if (S.mode === "cheatsheet") content = renderCheatSheet();

  document.getElementById("topbar").innerHTML = topBar;
  document.getElementById("content").innerHTML = content;

  // Focus inputs
  setTimeout(() => {
    const el = document.getElementById("ci") || document.getElementById("pi");
    if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
  }, 60);
}

// ── INIT ──────────────────────────────────────────────────────────────────
applyTheme();
startCat();
render();
