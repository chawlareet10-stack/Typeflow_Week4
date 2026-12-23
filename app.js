// TypeFlow — Core Engine & Controller
import { COMMON_WORDS, QUOTES } from "./words.js";
import { sounds } from "./audio.js";
import { PerformanceChart } from "./chart.js";

class TypeFlowApp {
  constructor() {
    // Configurations
    this.mode = localStorage.getItem("typeflow_mode") || "time"; // 'time', 'words', 'quote', 'custom'
    this.timeLimit = parseInt(localStorage.getItem("typeflow_time") || "30", 10);
    this.wordCount = parseInt(localStorage.getItem("typeflow_words_count") || "25", 10);
    this.quoteLength = localStorage.getItem("typeflow_quote_len") || "medium";
    this.includePunct = localStorage.getItem("typeflow_punct") === "true";
    this.includeNums = localStorage.getItem("typeflow_nums") === "true";
    this.caretStyle = localStorage.getItem("typeflow_caret_style") || "line";
    this.currentTheme = localStorage.getItem("typeflow_theme") || "slate"; // Default Clean Light Slate
    this.customText = localStorage.getItem("typeflow_custom_text") || "The quick brown fox jumps over the lazy dog.";

    // Active Test State
    this.words = [];
    this.quoteMeta = null;
    this.currentWordIdx = 0;
    this.inputHistory = [];
    this.isTestRunning = false;
    this.isTestFinished = false;
    this.timer = null;
    this.elapsedSeconds = 0;
    this.timerSecondsLeft = this.timeLimit;
    this.totalKeystrokes = 0;
    this.correctKeystrokes = 0;
    this.errorCount = 0;
    this.secondErrors = 0;
    this.wpmTimeline = [];
    this.zenMode = false;
    this.repeatedWordList = null;

    // DOM Elements
    this.dom = {
      wordsInput: document.getElementById("words-input"),
      typingContainer: document.getElementById("typing-container"),
      wordsWrapper: document.getElementById("words-wrapper"),
      wordsStream: document.getElementById("words-stream"),
      caret: document.getElementById("caret"),
      quoteCitation: document.getElementById("quote-citation"),
      focusOverlay: document.getElementById("focus-overlay"),
      liveTicker: document.getElementById("live-ticker"),
      tickerCounter: document.getElementById("ticker-counter"),
      liveWpmVal: document.getElementById("live-wpm-val"),
      liveAccVal: document.getElementById("live-acc-val"),
      restartBtn: document.getElementById("restart-btn"),
      brandLogo: document.getElementById("brand-logo"),
      configBar: document.getElementById("config-bar"),
      togglePunct: document.getElementById("toggle-punct"),
      toggleNums: document.getElementById("toggle-nums"),
      subOptions: document.getElementById("sub-options"),
      resultsContainer: document.getElementById("results-container"),
      pbCelebration: document.getElementById("pb-celebration"),
      resWpm: document.getElementById("res-wpm"),
      resAcc: document.getElementById("res-acc"),
      resRaw: document.getElementById("res-raw"),
      resConsistency: document.getElementById("res-consistency"),
      resCorrChars: document.getElementById("res-corr-chars"),
      resIncorrChars: document.getElementById("res-incorr-chars"),
      resExtraChars: document.getElementById("res-extra-chars"),
      resMissChars: document.getElementById("res-miss-chars"),
      resTime: document.getElementById("res-time"),
      resTierBadge: document.getElementById("res-tier-badge"),
      nextTestBtn: document.getElementById("next-test-btn"),
      retryTestBtn: document.getElementById("retry-test-btn"),
      copyResultBtn: document.getElementById("copy-result-btn"),
      copyText: document.getElementById("copy-text"),
      toast: document.getElementById("toast"),
      soundCycleBtn: document.getElementById("sound-cycle-btn"),
      soundArrowBtn: document.getElementById("sound-arrow-btn"),
      soundLabel: document.getElementById("sound-label"),
      soundIconSymbol: document.getElementById("sound-icon-symbol"),
      soundDropdown: document.getElementById("sound-dropdown"),
      soundMenu: document.getElementById("sound-menu"),
      quickThemeToggle: document.getElementById("quick-theme-toggle"),
      themeToggleIcon: document.getElementById("theme-toggle-icon"),
      themeBtn: document.getElementById("theme-btn"),
      themeLabel: document.getElementById("theme-label"),
      themeDropdown: document.getElementById("theme-dropdown"),
      themeMenu: document.getElementById("theme-menu"),
      caretStyleBtn: document.getElementById("caret-style-btn"),
      caretLabel: document.getElementById("caret-label"),
      zenBtn: document.getElementById("zen-btn"),
      historyBtn: document.getElementById("history-btn"),
      headerPbBadge: document.getElementById("header-pb-badge"),
      historyModal: document.getElementById("history-modal"),
      closeHistoryModal: document.getElementById("close-history-modal"),
      doneHistoryBtn: document.getElementById("done-history-btn"),
      clearHistoryBtn: document.getElementById("clear-history-btn"),
      historyTableBody: document.getElementById("history-table-body"),
      pb15: document.getElementById("pb-15"),
      pb30: document.getElementById("pb-30"),
      pb60: document.getElementById("pb-60"),
      avgWpm: document.getElementById("avg-wpm"),
      customModal: document.getElementById("custom-modal"),
      closeCustomModal: document.getElementById("close-custom-modal"),
      cancelCustomBtn: document.getElementById("cancel-custom-btn"),
      applyCustomBtn: document.getElementById("apply-custom-btn"),
      customTextInput: document.getElementById("custom-text-input"),
      shortcutsBtn: document.getElementById("shortcuts-btn"),
      shortcutsModal: document.getElementById("shortcuts-modal"),
      closeShortcutsModal: document.getElementById("close-shortcuts-modal"),
      closeShortcutsBtn: document.getElementById("close-shortcuts-btn"),
      performanceChartCanvas: document.getElementById("performance-chart")
    };

    this.chart = new PerformanceChart(this.dom.performanceChartCanvas);

    this.init();
  }

  init() {
    this.applyTheme(this.currentTheme);
    this.applyCaretStyle(this.caretStyle);
    this.updateSoundUI();
    this.updateHeaderPB();
    this.renderSubOptions();
    this.setupEventListeners();
    this.resetTest();

    // Unlock Web Audio immediately on first user interaction
    const unlockAudio = () => {
      sounds.init();
      window.removeEventListener("pointerdown", unlockAudio);
      window.removeEventListener("keydown", unlockAudio);
    };
    window.addEventListener("pointerdown", unlockAudio);
    window.addEventListener("keydown", unlockAudio);
  }

  /* -------------------------------------------------------------
     Test Words Generation & Setup
     ------------------------------------------------------------- */
  generateWordsList() {
    if (this.repeatedWordList) {
      const list = [...this.repeatedWordList];
      this.repeatedWordList = null;
      return list;
    }

    if (this.mode === "custom") {
      const words = this.customText.trim().split(/\s+/).filter(w => w.length > 0);
      return words.length > 0 ? words : ["no", "custom", "text", "provided"];
    }

    if (this.mode === "quote") {
      const matchingQuotes = QUOTES.filter(q => q.length === this.quoteLength);
      const chosen = matchingQuotes.length > 0 
        ? matchingQuotes[Math.floor(Math.random() * matchingQuotes.length)]
        : QUOTES[0];
      this.quoteMeta = chosen;
      return chosen.text.split(" ");
    }

    this.quoteMeta = null;
    let count = 100;
    if (this.mode === "words") {
      count = this.wordCount;
    } else if (this.mode === "time") {
      count = Math.max(120, Math.ceil(this.timeLimit * 3.5));
    }

    const words = [];
    const pool = COMMON_WORDS;
    for (let i = 0; i < count; i++) {
      let word = pool[Math.floor(Math.random() * pool.length)];

      if (this.includeNums && Math.random() < 0.12) {
        word = Math.floor(Math.random() * 999).toString();
      }

      if (this.includePunct && word.match(/^[a-z]+$/i)) {
        const rand = Math.random();
        if (rand < 0.08) word = word.charAt(0).toUpperCase() + word.slice(1);
        else if (rand < 0.16) word = `"${word}"`;
        else if (rand < 0.24) word = `${word},`;
        else if (rand < 0.32) word = `${word}.`;
        else if (rand < 0.36) word = `${word}!`;
        else if (rand < 0.40) word = `${word}?`;
      }

      words.push(word);
    }
    return words;
  }

  resetTest(repeatSameWords = false) {
    clearInterval(this.timer);
    this.isTestRunning = false;
    this.isTestFinished = false;
    this.elapsedSeconds = 0;
    this.totalKeystrokes = 0;
    this.correctKeystrokes = 0;
    this.errorCount = 0;
    this.secondErrors = 0;
    this.wpmTimeline = [];
    this.currentWordIdx = 0;

    if (repeatSameWords && this.words.length > 0) {
      this.repeatedWordList = [...this.words];
    }

    this.words = this.generateWordsList();
    this.inputHistory = this.words.map(() => "");

    // Reset UI Elements
    this.dom.resultsContainer.classList.add("hidden");
    this.dom.typingContainer.classList.remove("hidden");
    this.dom.liveTicker.classList.remove("hidden");
    this.dom.pbCelebration.classList.add("hidden");
    this.dom.wordsStream.style.transform = "translateY(0px)";

    if (this.mode === "time") {
      this.timerSecondsLeft = this.timeLimit;
      this.dom.tickerCounter.textContent = this.timerSecondsLeft.toString();
    } else if (this.mode === "words") {
      this.dom.tickerCounter.textContent = `0/${this.words.length}`;
    } else {
      this.dom.tickerCounter.textContent = "0s";
    }

    this.dom.liveWpmVal.textContent = "0";
    this.dom.liveAccVal.textContent = "100";

    if (this.mode === "quote" && this.quoteMeta) {
      this.dom.quoteCitation.textContent = `— ${this.quoteMeta.author}`;
    } else {
      this.dom.quoteCitation.textContent = "";
    }

    this.renderWordsDOM();
    this.focusInput();
    // Allow DOM layout to settle, then place caret
    requestAnimationFrame(() => {
      this.updateCaretPosition();
    });
  }

  renderWordsDOM() {
    this.dom.wordsStream.innerHTML = "";
    const fragment = document.createDocumentFragment();

    this.words.forEach((wordStr, wIdx) => {
      const wordEl = document.createElement("div");
      wordEl.className = "word";
      wordEl.dataset.idx = wIdx.toString();

      for (let lIdx = 0; lIdx < wordStr.length; lIdx++) {
        const letterEl = document.createElement("span");
        letterEl.className = "letter";
        letterEl.textContent = wordStr[lIdx];
        wordEl.appendChild(letterEl);
      }

      fragment.appendChild(wordEl);
    });

    this.dom.wordsStream.appendChild(fragment);
  }

  /* -------------------------------------------------------------
     Accurate Bounding-Box Caret Motion Engine
     ------------------------------------------------------------- */
  updateCaretPosition() {
    const wordEl = this.dom.wordsStream.children[this.currentWordIdx];
    if (!wordEl) return;

    const typed = this.inputHistory[this.currentWordIdx] || "";
    const letters = wordEl.querySelectorAll(".letter:not(.extra)");
    const containerRect = this.dom.typingContainer.getBoundingClientRect();

    let targetLeft = 0;
    let targetTop = 0;
    const caretHeight = 32;

    if (typed.length === 0) {
      // Caret before the first character of this word
      const firstLetter = letters[0] || wordEl;
      const rect = firstLetter.getBoundingClientRect();
      targetLeft = rect.left - containerRect.left;
      targetTop = rect.top - containerRect.top + (rect.height - caretHeight) / 2;
    } else if (typed.length <= letters.length) {
      // Caret immediately after the last typed character in this word
      const activeLetter = letters[typed.length - 1];
      const rect = activeLetter.getBoundingClientRect();
      targetLeft = rect.right - containerRect.left;
      targetTop = rect.top - containerRect.top + (rect.height - caretHeight) / 2;
    } else {
      // User typed extra letters
      const allLetters = wordEl.querySelectorAll(".letter");
      const lastLetter = allLetters[allLetters.length - 1] || wordEl;
      const rect = lastLetter.getBoundingClientRect();
      targetLeft = rect.right - containerRect.left;
      targetTop = rect.top - containerRect.top + (rect.height - caretHeight) / 2;
    }

    this.dom.caret.style.left = `${Math.round(targetLeft)}px`;
    this.dom.caret.style.top = `${Math.round(targetTop)}px`;

    // Reset blink animation during active typing
    this.dom.caret.classList.add("typing");
    clearTimeout(this.caretTypingTimeout);
    this.caretTypingTimeout = setTimeout(() => {
      this.dom.caret.classList.remove("typing");
    }, 400);
  }

  scrollViewportIfNeeded() {
    const wordEl = this.dom.wordsStream.children[this.currentWordIdx];
    if (!wordEl) return;

    const lineHeight = 48;
    const currentTop = wordEl.offsetTop;

    if (currentTop >= lineHeight * 2) {
      const scrollY = currentTop - lineHeight;
      this.dom.wordsStream.style.transform = `translateY(-${scrollY}px)`;
    } else {
      this.dom.wordsStream.style.transform = "translateY(0px)";
    }
  }

  /* -------------------------------------------------------------
     Keyboard Handling & Input Engine
     ------------------------------------------------------------- */
  startTest() {
    if (this.isTestRunning) return;
    this.isTestRunning = true;
    this.elapsedSeconds = 0;
    this.wpmTimeline = [{ second: 0, wpm: 0, rawWpm: 0, errors: 0 }];

    this.timer = setInterval(() => {
      this.elapsedSeconds++;
      if (this.mode === "time") {
        this.timerSecondsLeft--;
        this.dom.tickerCounter.textContent = this.timerSecondsLeft.toString();
        if (this.timerSecondsLeft <= 0) {
          this.finishTest();
          return;
        }
      } else {
        this.dom.tickerCounter.textContent = `${this.elapsedSeconds}s`;
      }

      // Record snapshot
      const currentNetWpm = this.calculateWpm();
      const currentRawWpm = this.calculateRawWpm();
      this.wpmTimeline.push({
        second: this.elapsedSeconds,
        wpm: currentNetWpm,
        rawWpm: currentRawWpm,
        errors: this.secondErrors
      });
      this.secondErrors = 0;

      // Live metrics update
      this.dom.liveWpmVal.textContent = currentNetWpm.toString();
      this.dom.liveAccVal.textContent = this.calculateAccuracy().toString();
    }, 1000);
  }

  handleKeyDown(e) {
    if (this.isTestFinished) return;

    // Restart shortcut
    if (e.key === "Tab" && e.shiftKey) {
      e.preventDefault();
      this.resetTest();
      return;
    }
    if (e.key === "Escape") {
      e.preventDefault();
      this.resetTest();
      return;
    }

    if (e.altKey || e.metaKey) return;
    if (e.key.length > 1 && e.key !== "Backspace" && e.key !== "Enter") return;

    if (!this.isTestRunning && e.key.length === 1) {
      this.startTest();
    }

    const currentWord = this.words[this.currentWordIdx];
    let currentInput = this.inputHistory[this.currentWordIdx] || "";

    // 1. BACKSPACE
    if (e.key === "Backspace") {
      e.preventDefault();
      if (e.ctrlKey) {
        currentInput = "";
      } else if (currentInput.length > 0) {
        currentInput = currentInput.slice(0, -1);
      } else if (this.currentWordIdx > 0) {
        // Step back to previous word if it was wrong
        const prevInput = this.inputHistory[this.currentWordIdx - 1];
        const prevWord = this.words[this.currentWordIdx - 1];
        if (prevInput !== prevWord) {
          this.currentWordIdx--;
          currentInput = this.inputHistory[this.currentWordIdx];
        }
      }
      this.inputHistory[this.currentWordIdx] = currentInput;
      sounds.playKey("Backspace", true, false);
      this.syncWordVisuals(this.currentWordIdx);
      this.updateCaretPosition();
      return;
    }

    // 2. SPACEBAR OR ENTER
    if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      if (currentInput.length === 0) return; // Ignore multiple leading spaces

      sounds.playKey("Space", false, true);
      this.totalKeystrokes++;

      if (currentInput === currentWord) {
        this.correctKeystrokes += currentWord.length + 1;
      } else {
        this.errorCount++;
        this.secondErrors++;
      }

      this.currentWordIdx++;

      if (this.mode === "words") {
        this.dom.tickerCounter.textContent = `${this.currentWordIdx}/${this.words.length}`;
      }

      if (this.currentWordIdx >= this.words.length) {
        this.finishTest();
        return;
      }

      this.syncWordVisuals(this.currentWordIdx - 1);
      this.scrollViewportIfNeeded();
      requestAnimationFrame(() => {
        this.updateCaretPosition();
      });
      return;
    }

    // 3. TYPING A CHARACTER
    if (e.key.length === 1) {
      e.preventDefault();
      const char = e.key;
      currentInput += char;
      this.inputHistory[this.currentWordIdx] = currentInput;
      this.totalKeystrokes++;

      const targetChar = currentWord[currentInput.length - 1];
      if (targetChar === char) {
        sounds.playKey(char, false, false);
      } else {
        sounds.playError();
        this.errorCount++;
        this.secondErrors++;
      }

      this.syncWordVisuals(this.currentWordIdx);
      requestAnimationFrame(() => {
        this.updateCaretPosition();
      });

      // Finish quote or custom text if last character typed
      if (
        this.currentWordIdx === this.words.length - 1 &&
        currentInput.length === currentWord.length &&
        (this.mode === "quote" || this.mode === "custom")
      ) {
        this.finishTest();
      }
    }
  }

  syncWordVisuals(wIdx) {
    const wordEl = this.dom.wordsStream.children[wIdx];
    if (!wordEl) return;

    const wordTarget = this.words[wIdx];
    const typed = this.inputHistory[wIdx] || "";

    // Clear extra characters
    const existingExtras = wordEl.querySelectorAll(".letter.extra");
    existingExtras.forEach(el => el.remove());

    const letterEls = wordEl.querySelectorAll(".letter:not(.extra)");

    for (let i = 0; i < letterEls.length; i++) {
      const letEl = letterEls[i];
      if (i < typed.length) {
        if (typed[i] === wordTarget[i]) {
          letEl.className = "letter correct";
        } else {
          letEl.className = "letter incorrect";
        }
      } else {
        letEl.className = "letter";
      }
    }

    // Append extra characters if typed beyond word length
    if (typed.length > wordTarget.length) {
      for (let j = wordTarget.length; j < typed.length; j++) {
        const extraSpan = document.createElement("span");
        extraSpan.className = "letter extra";
        extraSpan.textContent = typed[j];
        wordEl.appendChild(extraSpan);
      }
    }
  }

  /* -------------------------------------------------------------
     Stats Calculations & Results
     ------------------------------------------------------------- */
  calculateWpm() {
    const minutes = Math.max(this.elapsedSeconds, 1) / 60;
    let correctCount = 0;
    this.words.forEach((w, idx) => {
      const typed = this.inputHistory[idx] || "";
      for (let i = 0; i < Math.min(w.length, typed.length); i++) {
        if (typed[i] === w[i]) correctCount++;
      }
      if (typed.length >= w.length && typed.slice(0, w.length) === w && idx < this.currentWordIdx) {
        correctCount++; // spacebar
      }
    });
    return Math.round((correctCount / 5) / minutes);
  }

  calculateRawWpm() {
    const minutes = Math.max(this.elapsedSeconds, 1) / 60;
    return Math.round((this.totalKeystrokes / 5) / minutes);
  }

  calculateAccuracy() {
    if (this.totalKeystrokes === 0) return 100;
    let correctChars = 0;
    this.words.forEach((w, idx) => {
      const typed = this.inputHistory[idx] || "";
      for (let i = 0; i < Math.min(w.length, typed.length); i++) {
        if (typed[i] === w[i]) correctChars++;
      }
      if (idx < this.currentWordIdx && typed === w) correctChars++;
    });
    return Math.round((correctChars / this.totalKeystrokes) * 100);
  }

  calculateConsistency() {
    if (this.wpmTimeline.length < 3) return 100;
    const wpms = this.wpmTimeline.slice(1).map(p => p.wpm);
    const mean = wpms.reduce((a, b) => a + b, 0) / wpms.length;
    if (mean === 0) return 100;

    const variance = wpms.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / wpms.length;
    const stdDev = Math.sqrt(variance);
    const cv = (stdDev / mean) * 100;
    const consistency = Math.max(0, Math.min(100, Math.round(100 - cv)));
    return consistency;
  }

  finishTest() {
    clearInterval(this.timer);
    this.isTestRunning = false;
    this.isTestFinished = true;
    sounds.playComplete();

    const finalWpm = this.calculateWpm();
    const finalRaw = this.calculateRawWpm();
    const finalAcc = this.calculateAccuracy();
    const finalConsistency = this.calculateConsistency();
    const duration = this.elapsedSeconds;

    // Character breakdown
    let corr = 0;
    let incorr = 0;
    let extra = 0;
    let miss = 0;

    this.words.forEach((target, idx) => {
      const typed = this.inputHistory[idx] || "";
      if (idx < this.currentWordIdx) {
        for (let i = 0; i < target.length; i++) {
          if (i < typed.length) {
            if (typed[i] === target[i]) corr++;
            else incorr++;
          } else {
            miss++;
          }
        }
        if (typed.length > target.length) {
          extra += (typed.length - target.length);
        }
      }
    });

    this.dom.resWpm.textContent = finalWpm.toString();
    this.dom.resAcc.textContent = finalAcc.toString();
    this.dom.resRaw.textContent = finalRaw.toString();
    this.dom.resConsistency.textContent = finalConsistency.toString();
    this.dom.resCorrChars.textContent = corr.toString();
    this.dom.resIncorrChars.textContent = incorr.toString();
    this.dom.resExtraChars.textContent = extra.toString();
    this.dom.resMissChars.textContent = miss.toString();
    this.dom.resTime.textContent = duration.toString();

    this.dom.resTierBadge.textContent = this.getTierBadge(finalWpm);

    const isPB = this.recordPersonalBest(finalWpm);
    if (isPB) {
      this.dom.pbCelebration.classList.remove("hidden");
      this.updateHeaderPB();
    } else {
      this.dom.pbCelebration.classList.add("hidden");
    }

    this.saveTestHistory({
      date: new Date().toLocaleDateString(undefined, { month: "short", day: "numeric" }),
      mode: this.getModeDisplay(),
      wpm: finalWpm,
      raw: finalRaw,
      acc: `${finalAcc}%`,
      consistency: `${finalConsistency}%`
    });

    this.chart.setData(this.wpmTimeline);

    this.dom.typingContainer.classList.add("hidden");
    this.dom.liveTicker.classList.add("hidden");
    this.dom.resultsContainer.classList.remove("hidden");
  }

  getTierBadge(wpm) {
    if (wpm >= 120) return "🚀 Transcendent Typist (Top 0.5%)";
    if (wpm >= 100) return "⚡ Grandmaster Typist (Top 2%)";
    if (wpm >= 80) return "🏎️ Swift Specialist (Top 8%)";
    if (wpm >= 60) return "💻 Advanced Typist (Top 20%)";
    if (wpm >= 40) return "📈 Intermediate Typist (Average)";
    return "🌱 Novice Practitioner";
  }

  getModeDisplay() {
    if (this.mode === "time") return `Time ${this.timeLimit}s`;
    if (this.mode === "words") return `Words ${this.wordCount}`;
    if (this.mode === "quote") return `Quote (${this.quoteLength})`;
    return "Custom";
  }

  recordPersonalBest(wpm) {
    const pbKey = `typeflow_pb_${this.mode}_${this.mode === "time" ? this.timeLimit : this.wordCount}`;
    const currentPb = parseInt(localStorage.getItem(pbKey) || "0", 10);
    if (wpm > currentPb && wpm > 10) {
      localStorage.setItem(pbKey, wpm.toString());
      const allTime = parseInt(localStorage.getItem("typeflow_alltime_pb") || "0", 10);
      if (wpm > allTime) {
        localStorage.setItem("typeflow_alltime_pb", wpm.toString());
      }
      return true;
    }
    return false;
  }

  updateHeaderPB() {
    const pb = localStorage.getItem("typeflow_alltime_pb") || "0";
    this.dom.headerPbBadge.textContent = `${pb} WPM`;
  }

  saveTestHistory(entry) {
    let history = [];
    try {
      history = JSON.parse(localStorage.getItem("typeflow_history") || "[]");
    } catch {
      history = [];
    }
    history.unshift(entry);
    if (history.length > 50) history.pop();
    localStorage.setItem("typeflow_history", JSON.stringify(history));
  }

  /* -------------------------------------------------------------
     Themes, Sound UI & Sub-options
     ------------------------------------------------------------- */
  renderSubOptions() {
    this.dom.subOptions.innerHTML = "";
    let options = [];

    if (this.mode === "time") {
      options = [
        { label: "15s", val: 15 },
        { label: "30s", val: 30 },
        { label: "60s", val: 60 },
        { label: "120s", val: 120 }
      ];
    } else if (this.mode === "words") {
      options = [
        { label: "10", val: 10 },
        { label: "25", val: 25 },
        { label: "50", val: 50 },
        { label: "100", val: 100 }
      ];
    } else if (this.mode === "quote") {
      options = [
        { label: "short", val: "short" },
        { label: "medium", val: "medium" },
        { label: "long", val: "long" }
      ];
    } else if (this.mode === "custom") {
      options = [
        { label: "edit text", val: "edit" }
      ];
    }

    options.forEach(opt => {
      const btn = document.createElement("button");
      btn.className = "pill-btn";
      btn.textContent = opt.label;

      const isActive =
        (this.mode === "time" && this.timeLimit === opt.val) ||
        (this.mode === "words" && this.wordCount === opt.val) ||
        (this.mode === "quote" && this.quoteLength === opt.val);

      if (isActive) btn.classList.add("active");

      btn.addEventListener("click", () => {
        if (this.mode === "custom" && opt.val === "edit") {
          this.openCustomModal();
          return;
        }

        if (this.mode === "time") {
          this.timeLimit = opt.val;
          localStorage.setItem("typeflow_time", opt.val.toString());
        } else if (this.mode === "words") {
          this.wordCount = opt.val;
          localStorage.setItem("typeflow_words_count", opt.val.toString());
        } else if (this.mode === "quote") {
          this.quoteLength = opt.val;
          localStorage.setItem("typeflow_quote_len", opt.val.toString());
        }

        this.renderSubOptions();
        this.resetTest();
      });

      this.dom.subOptions.appendChild(btn);
    });

    this.dom.togglePunct.classList.toggle("active", this.includePunct);
    this.dom.toggleNums.classList.toggle("active", this.includeNums);
  }

  applyTheme(theme) {
    this.currentTheme = theme;
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("typeflow_theme", theme);

    const themeTitles = {
      slate: "Light Slate",
      cream: "Warm Cream",
      matcha: "Matcha Mint",
      carbon: "Midnight Dark",
      cyberpunk: "Cyberpunk",
      nord: "Nord Glacier"
    };

    this.dom.themeLabel.textContent = themeTitles[theme] || theme;
    this.dom.themeToggleIcon.textContent = (theme === "carbon" || theme === "cyberpunk" || theme === "nord") ? "☀️" : "🌙";

    this.dom.themeMenu.querySelectorAll(".menu-item").forEach(item => {
      item.classList.toggle("active", item.dataset.theme === theme);
    });

    if (this.chart) this.chart.draw();
  }

  toggleLightDark() {
    const isDark = (this.currentTheme === "carbon" || this.currentTheme === "cyberpunk" || this.currentTheme === "nord");
    this.applyTheme(isDark ? "slate" : "carbon");
  }

  applyCaretStyle(style) {
    this.caretStyle = style;
    localStorage.setItem("typeflow_caret_style", style);
    this.dom.caret.className = `caret caret-${style}`;
    this.dom.caretLabel.textContent = style.charAt(0).toUpperCase() + style.slice(1);
  }

  cycleCaretStyle() {
    const styles = ["line", "block", "underline"];
    const nextIdx = (styles.indexOf(this.caretStyle) + 1) % styles.length;
    this.applyCaretStyle(styles[nextIdx]);
    this.updateCaretPosition();
  }

  updateSoundUI() {
    const icons = {
      thock: "🔊",
      clicky: "⚡",
      typewriter: "⌨️",
      bubble: "🫧",
      arcade: "👾",
      off: "🔇"
    };
    const labels = {
      thock: "Thock",
      clicky: "Clicky",
      typewriter: "Typewriter",
      bubble: "Bubble",
      arcade: "Arcade",
      off: "Muted"
    };

    const type = sounds.muted ? "off" : sounds.soundType;
    this.dom.soundIconSymbol.textContent = icons[type] || "🔊";
    this.dom.soundLabel.textContent = labels[type] || "Thock";

    this.dom.soundMenu.querySelectorAll(".menu-item").forEach(item => {
      item.classList.toggle("active", item.dataset.sound === sounds.soundType && !sounds.muted);
    });
  }

  focusInput() {
    this.dom.wordsInput.focus();
    this.dom.typingContainer.classList.remove("unfocused");
  }

  showToast(msg) {
    this.dom.toast.textContent = msg;
    this.dom.toast.classList.remove("hidden");
    clearTimeout(this.toastTimeout);
    this.toastTimeout = setTimeout(() => {
      this.dom.toast.classList.add("hidden");
    }, 2400);
  }

  openHistoryModal() {
    this.dom.pb15.textContent = `${localStorage.getItem("typeflow_pb_time_15") || "0"} WPM`;
    this.dom.pb30.textContent = `${localStorage.getItem("typeflow_pb_time_30") || "0"} WPM`;
    this.dom.pb60.textContent = `${localStorage.getItem("typeflow_pb_time_60") || "0"} WPM`;

    let history = [];
    try {
      history = JSON.parse(localStorage.getItem("typeflow_history") || "[]");
    } catch {
      history = [];
    }

    if (history.length > 0) {
      const avg = Math.round(history.reduce((sum, h) => sum + h.wpm, 0) / history.length);
      this.dom.avgWpm.textContent = `${avg} WPM`;
      this.dom.historyTableBody.innerHTML = history.map(h => `
        <tr>
          <td>${h.date}</td>
          <td>${h.mode}</td>
          <td>${h.wpm}</td>
          <td>${h.raw}</td>
          <td>${h.acc}</td>
          <td>${h.consistency}</td>
        </tr>
      `).join("");
    } else {
      this.dom.avgWpm.textContent = "0 WPM";
      this.dom.historyTableBody.innerHTML = `
        <tr>
          <td colspan="6" class="empty-table">No completed tests yet. Start typing to record your stats!</td>
        </tr>
      `;
    }

    this.dom.historyModal.classList.remove("hidden");
  }

  openCustomModal() {
    this.dom.customTextInput.value = this.customText;
    this.dom.customModal.classList.remove("hidden");
    setTimeout(() => this.dom.customTextInput.focus(), 50);
  }

  /* -------------------------------------------------------------
     Event Listeners Setup
     ------------------------------------------------------------- */
  setupEventListeners() {
    this.dom.wordsInput.addEventListener("keydown", (e) => this.handleKeyDown(e));

    window.addEventListener("keydown", (e) => {
      if (e.key === "Tab" && this.isTestFinished) {
        e.preventDefault();
        this.resetTest();
        return;
      }

      if (e.shiftKey && e.altKey && (e.key === "Z" || e.key === "z")) {
        this.zenMode = !this.zenMode;
        document.body.classList.toggle("zen-active", this.zenMode);
        return;
      }

      if (
        !this.dom.historyModal.classList.contains("hidden") ||
        !this.dom.customModal.classList.contains("hidden") ||
        !this.dom.shortcutsModal.classList.contains("hidden")
      ) {
        return;
      }

      if (document.activeElement !== this.dom.wordsInput) {
        this.focusInput();
      }
    });

    this.dom.typingContainer.addEventListener("click", () => this.focusInput());
    this.dom.wordsInput.addEventListener("blur", () => {
      setTimeout(() => {
        if (document.activeElement !== this.dom.wordsInput && !this.isTestFinished) {
          this.dom.typingContainer.classList.add("unfocused");
        }
      }, 150);
    });

    this.dom.restartBtn.addEventListener("click", () => this.resetTest());
    this.dom.brandLogo.addEventListener("click", () => this.resetTest());
    this.dom.nextTestBtn.addEventListener("click", () => this.resetTest());
    this.dom.retryTestBtn.addEventListener("click", () => this.resetTest(true));

    this.dom.copyResultBtn.addEventListener("click", () => {
      const summary = `⚡ TypeFlow Result: ${this.dom.resWpm.textContent} WPM | 🎯 ${this.dom.resAcc.textContent}% Acc | ${this.dom.resTime.textContent}s (${this.getModeDisplay()}) | Raw: ${this.dom.resRaw.textContent} WPM`;
      navigator.clipboard.writeText(summary).then(() => {
        this.showToast("Result copied to clipboard!");
      }).catch(() => {
        this.showToast("Copied to clipboard!");
      });
    });

    // Mode Selector Buttons
    this.dom.configBar.querySelectorAll(".mode-section .pill-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        this.dom.configBar.querySelectorAll(".mode-section .pill-btn").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        this.mode = btn.dataset.mode;
        localStorage.setItem("typeflow_mode", this.mode);
        this.renderSubOptions();
        this.resetTest();
      });
    });

    // Punctuation & Numbers
    this.dom.togglePunct.addEventListener("click", () => {
      this.includePunct = !this.includePunct;
      localStorage.setItem("typeflow_punct", this.includePunct.toString());
      this.dom.togglePunct.classList.toggle("active", this.includePunct);
      this.resetTest();
    });

    this.dom.toggleNums.addEventListener("click", () => {
      this.includeNums = !this.includeNums;
      localStorage.setItem("typeflow_nums", this.includeNums.toString());
      this.dom.toggleNums.classList.toggle("active", this.includeNums);
      this.resetTest();
    });

    // Sound Controls: Cycle sound on main button click
    this.dom.soundCycleBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      sounds.cycleSound();
      this.updateSoundUI();
      this.showToast(`Sound: ${this.dom.soundLabel.textContent}`);
    });

    // Sound dropdown arrow
    this.dom.soundArrowBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      this.dom.soundDropdown.classList.toggle("open");
      this.dom.themeDropdown.classList.remove("open");
    });

    this.dom.soundMenu.querySelectorAll(".menu-item").forEach(item => {
      item.addEventListener("click", () => {
        const soundType = item.dataset.sound;
        sounds.setSoundType(soundType);
        if (soundType !== "off") {
          sounds.playKey("A", false, false);
        }
        this.updateSoundUI();
        this.dom.soundDropdown.classList.remove("open");
        this.showToast(`Sound: ${this.dom.soundLabel.textContent}`);
      });
    });

    // Theme 1-Click Toggle
    this.dom.quickThemeToggle.addEventListener("click", () => {
      this.toggleLightDark();
    });

    // Theme Dropdown Menu
    this.dom.themeBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      this.dom.themeDropdown.classList.toggle("open");
      this.dom.soundDropdown.classList.remove("open");
    });

    this.dom.themeMenu.querySelectorAll(".menu-item").forEach(item => {
      item.addEventListener("click", () => {
        this.applyTheme(item.dataset.theme);
        this.dom.themeDropdown.classList.remove("open");
      });
    });

    this.dom.caretStyleBtn.addEventListener("click", () => {
      this.cycleCaretStyle();
    });

    this.dom.zenBtn.addEventListener("click", () => {
      this.zenMode = !this.zenMode;
      document.body.classList.toggle("zen-active", this.zenMode);
      if (this.zenMode) this.showToast("Zen Mode: UI hidden. Press Esc to restore.");
    });

    this.dom.historyBtn.addEventListener("click", () => this.openHistoryModal());
    this.dom.closeHistoryModal.addEventListener("click", () => this.dom.historyModal.classList.add("hidden"));
    this.dom.doneHistoryBtn.addEventListener("click", () => this.dom.historyModal.classList.add("hidden"));
    this.dom.clearHistoryBtn.addEventListener("click", () => {
      if (confirm("Clear all typing test history?")) {
        localStorage.removeItem("typeflow_history");
        localStorage.removeItem("typeflow_alltime_pb");
        this.openHistoryModal();
        this.updateHeaderPB();
      }
    });

    this.dom.closeCustomModal.addEventListener("click", () => this.dom.customModal.classList.add("hidden"));
    this.dom.cancelCustomBtn.addEventListener("click", () => this.dom.customModal.classList.add("hidden"));
    this.dom.applyCustomBtn.addEventListener("click", () => {
      const text = this.dom.customTextInput.value.trim();
      if (text) {
        this.customText = text;
        localStorage.setItem("typeflow_custom_text", text);
        this.dom.customModal.classList.add("hidden");
        this.resetTest();
      }
    });

    this.dom.shortcutsBtn.addEventListener("click", () => this.dom.shortcutsModal.classList.remove("hidden"));
    this.dom.closeShortcutsModal.addEventListener("click", () => this.dom.shortcutsModal.classList.add("hidden"));
    this.dom.closeShortcutsBtn.addEventListener("click", () => this.dom.shortcutsModal.classList.add("hidden"));

    window.addEventListener("click", () => {
      this.dom.soundDropdown.classList.remove("open");
      this.dom.themeDropdown.classList.remove("open");
    });

    window.addEventListener("resize", () => {
      this.updateCaretPosition();
      if (this.chart) this.chart.draw();
    });
  }
}

window.addEventListener("DOMContentLoaded", () => {
  window.app = new TypeFlowApp();
});
