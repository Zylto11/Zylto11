import { TRANSLATIONS } from "./i18n.js";

const STORAGE_KEY = "zyltoai-lang";
const seenLanguages = new Set();
let currentLang = "en";
let introTimer = null;
let sweepCount = 0;

function resolveNested(obj, path) {
  return path.split(".").reduce((acc, part) => (acc ? acc[part] : undefined), obj);
}

function detectInitialLang() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && TRANSLATIONS[saved]) return saved;
  } catch {
    // Ignore storage access errors in restricted browsers
  }

  const navLang = (navigator.language || "en").toLowerCase();
  if (navLang.startsWith("zh")) return "zh";
  if (navLang.startsWith("ja")) return "ja";
  if (navLang.startsWith("ko")) return "ko";
  return "en";
}

function applyCopyrightYear() {
  const year = Math.max(2026, new Date().getUTCFullYear());
  document.querySelectorAll(".footer-copy").forEach((el) => {
    el.textContent = el.textContent.replace(/©\s*\d{4}/, `© ${year}`);
  });
}

function scheduleNextUtcYearTick() {
  const now = new Date();
  const nextJan1Utc = Date.UTC(now.getUTCFullYear() + 1, 0, 1, 0, 0, 0, 0);
  const msUntil = nextJan1Utc - now.getTime();
  // Avoid 32-bit setTimeout overflow; schedule only when within 24 hours
  if (msUntil > 0 && msUntil <= 86_400_000) {
    window.setTimeout(() => {
      applyCopyrightYear();
      scheduleNextUtcYearTick();
    }, msUntil + 50);
  }
}

function applyLanguage(lang) {
  const dict = TRANSLATIONS[lang] || TRANSLATIONS.en;
  currentLang = TRANSLATIONS[lang] ? lang : "en";

  document.documentElement.lang = dict.htmlLang;
  const page = document.body.dataset.page;
  if (page === "advice") {
    document.title = dict.advicePageTitle;
  } else if (page === "404") {
    document.title = dict.notFoundPageTitle;
  } else {
    document.title = dict.pageTitle;
  }

  document.querySelectorAll("[data-i18n]").forEach((el) => {
    if (el.dataset.i18nFallback === undefined) {
      el.dataset.i18nFallback = el.textContent;
    }
    const key = el.getAttribute("data-i18n");
    const value = resolveNested(dict, key);
    if (typeof value === "string") {
      el.textContent = value;
    } else if (el.dataset.i18nFallback !== undefined) {
      el.textContent = el.dataset.i18nFallback;
    }
  });

  const learningList = document.getElementById("learning-list");
  if (learningList && Array.isArray(dict.skills.learning)) {
    learningList.innerHTML = "";
    dict.skills.learning.forEach((item) => {
      const li = document.createElement("li");
      li.textContent = item;
      learningList.appendChild(li);
    });
  }

  document.querySelectorAll(".lang-btn").forEach((btn) => {
    const isActive = btn.getAttribute("data-lang") === currentLang;
    btn.setAttribute("aria-pressed", String(isActive));
  });

  applyCopyrightYear();

  try {
    localStorage.setItem(STORAGE_KEY, currentLang);
  } catch {
    // Ignore storage write errors
  }
}

function runIntroSweep({ keepTopbar = false } = {}) {
  if (introTimer) {
    window.clearTimeout(introTimer);
    introTimer = null;
  }

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reducedMotion) {
    document.body.classList.remove("intro-active", "intro-keep-topbar");
    document.body.classList.add("intro-settled");
    return;
  }

  sweepCount += 1;
  document.body.dataset.sweepCount = String(sweepCount);

  document.body.classList.remove("intro-settled", "intro-active", "intro-keep-topbar");
  // Force reflow so CSS sweep animations restart cleanly
  void document.body.offsetWidth;
  if (keepTopbar) {
    document.body.classList.add("intro-keep-topbar");
  }
  document.body.classList.add("intro-active");

  introTimer = window.setTimeout(() => {
    document.body.classList.add("intro-settled");
    document.body.classList.remove("intro-keep-topbar");
  }, 1150);
}

function bindPointerHighlights() {
  if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  const interactive = document.querySelectorAll(".g-btn, .g-card");
  interactive.forEach((el) => {
    el.addEventListener("pointermove", (event) => {
      const rect = el.getBoundingClientRect();
      el.style.setProperty("--mx", `${event.clientX - rect.left}px`);
      el.style.setProperty("--my", `${event.clientY - rect.top}px`);
    });
  });
}

function bindCopyEmail() {
  const copyButtons = document.querySelectorAll("[data-copy-email]");
  if (!copyButtons.length) return;

  copyButtons.forEach((copyBtn) => {
    let resetTimer = null;
    copyBtn.addEventListener("click", async () => {
      const email = copyBtn.getAttribute("data-copy-email") || "zylto@zyltoai.dev";
      const labelEl = copyBtn.querySelector("span") || copyBtn;
      const dict = TRANSLATIONS[currentLang] || TRANSLATIONS.en;

      try {
        await navigator.clipboard.writeText(email);
      } catch {
        const fallback = document.createElement("textarea");
        fallback.value = email;
        fallback.style.position = "fixed";
        fallback.style.opacity = "0";
        document.body.appendChild(fallback);
        fallback.select();
        document.execCommand("copy");
        document.body.removeChild(fallback);
      }

      labelEl.textContent = dict.contact.copied;
      const announcer = document.getElementById("live-announcer");
      if (announcer) {
        announcer.textContent = "";
        window.requestAnimationFrame(() => {
          announcer.textContent = `${dict.contact.copied}: ${email}`;
        });
      }
      if (resetTimer) window.clearTimeout(resetTimer);
      resetTimer = window.setTimeout(() => {
        const latestDict = TRANSLATIONS[currentLang] || TRANSLATIONS.en;
        labelEl.textContent = latestDict.contact.copy;
      }, 1800);
    });
  });
}

function init() {
  const initialLang = detectInitialLang();
  applyLanguage(initialLang);
  seenLanguages.add(initialLang);

  document.querySelectorAll(".lang-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const nextLang = btn.getAttribute("data-lang");
      if (!nextLang || !TRANSLATIONS[nextLang]) return;

      const isFirstTimeForLang = !seenLanguages.has(nextLang);
      if (nextLang !== currentLang) {
        applyLanguage(nextLang);
      }

      if (isFirstTimeForLang) {
        seenLanguages.add(nextLang);
        runIntroSweep({ keepTopbar: true });
      }
    });
  });

  const replayBtn = document.getElementById("replay-intro-btn");
  if (replayBtn) {
    replayBtn.addEventListener("click", () => {
      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.scrollTo({ top: 0, behavior: reducedMotion ? "auto" : "smooth" });
      window.setTimeout(() => runIntroSweep({ keepTopbar: false }), 220);
    });
  }

  bindPointerHighlights();
  bindCopyEmail();
  applyCopyrightYear();
  scheduleNextUtcYearTick();
  runIntroSweep({ keepTopbar: false });
}

init();
