const root = document.documentElement;
const progressControl = document.querySelector(".reading-progress");
const progressBar = document.querySelector("#reading-progress-fill");
const toast = document.querySelector("#toast");
const touchSoundsToggle = document.querySelector(".touch-sounds-toggle");
const gameButtons = document.querySelectorAll(".game-toggle");
const hud = document.querySelector("#xp-hud");
const hudXp = document.querySelector("#hud-xp");
const hudLevel = document.querySelector("#hud-level");
const gameDialog = document.querySelector("#game-dialog");
const gameArena = document.querySelector("#game-arena");
const signalTarget = document.querySelector("#signal-target");
const gameStart = document.querySelector("#game-start");
const gameScore = document.querySelector("#game-score");
const gameTime = document.querySelector("#game-time");
const gameBest = document.querySelector("#game-best");
const gameMessage = document.querySelector("#game-message");
const menuToggle = document.querySelector(".menu-toggle");
const mobileMenu = document.querySelector("#mobile-menu");
const navLinks = document.querySelectorAll(".desktop-nav a, .mobile-menu a");

let gameMode = false;
let touchSoundsEnabled = localStorage.getItem("anil-touch-sounds") !== "off";
let audioContext;
let toastTimer;
let xp = 0;
let gameTimer;
let secondsRemaining = 15;
let currentScore = 0;
let gameRunning = false;
let bestScore = Number(localStorage.getItem("anil-signal-best") || 0);

document.querySelector("#year").textContent = new Date().getFullYear();
gameBest.textContent = String(bestScore).padStart(2, "0");

const bootScreen = document.querySelector("#boot-screen");
const bootProgress = document.querySelector("#boot-progress-bar");
const bootCount = document.querySelector("#boot-count");
const bootLabel = document.querySelector("#boot-progress-label");
const bootStartedAt = performance.now();
const bootDuration = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 5000;
let bootValue = 0;
let bootReady = document.readyState === "complete";
let bootFinished = false;
let bootFinishTimer;
const bootProgressTimer = setInterval(() => {
  const elapsed = performance.now() - bootStartedAt;
  bootValue = bootDuration ? Math.min(95, Math.floor((elapsed / bootDuration) * 95)) : 95;
  bootProgress.style.width = `${bootValue}%`;
  bootCount.textContent = String(bootValue).padStart(3, "0");
}, 55);

function finishBoot() {
  if (!bootReady || bootFinished || bootFinishTimer) return;
  const remaining = Math.max(0, bootDuration - (performance.now() - bootStartedAt));
  bootFinishTimer = setTimeout(() => {
    bootFinished = true;
    clearInterval(bootProgressTimer);
    bootProgress.style.width = "100%";
    bootCount.textContent = "100";
    bootLabel.textContent = "Ready";
    setTimeout(() => {
      bootScreen.classList.add("boot-screen-exit");
      bootScreen.setAttribute("aria-hidden", "true");
      setTimeout(() => bootScreen.remove(), 500);
    }, 140);
  }, remaining);
}

window.addEventListener("load", () => {
  bootReady = true;
  finishBoot();
}, { once: true });
setTimeout(() => {
  if (!bootReady) {
    bootReady = true;
    finishBoot();
  }
}, 8000);
if (bootReady) finishBoot();

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2300);
}

function playTouchSound() {
  if (!touchSoundsEnabled) return;
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return;
  audioContext ??= new AudioContextClass();
  if (audioContext.state === "suspended") void audioContext.resume();

  const now = audioContext.currentTime;
  const thump = audioContext.createOscillator();
  const thumpGain = audioContext.createGain();
  thump.type = "triangle";
  thump.frequency.setValueAtTime(112 + Math.random() * 12, now);
  thump.frequency.exponentialRampToValueAtTime(62, now + 0.09);
  thumpGain.gain.setValueAtTime(0.0001, now);
  thumpGain.gain.exponentialRampToValueAtTime(0.045, now + 0.008);
  thumpGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);
  thump.connect(thumpGain);
  thumpGain.connect(audioContext.destination);
  thump.start(now);
  thump.stop(now + 0.1);

  const noiseBuffer = audioContext.createBuffer(1, Math.ceil(audioContext.sampleRate * 0.045), audioContext.sampleRate);
  const noiseData = noiseBuffer.getChannelData(0);
  for (let index = 0; index < noiseData.length; index += 1) {
    noiseData[index] = (Math.random() * 2 - 1) * (1 - index / noiseData.length);
  }
  const contact = audioContext.createBufferSource();
  const contactFilter = audioContext.createBiquadFilter();
  const contactGain = audioContext.createGain();
  contact.buffer = noiseBuffer;
  contactFilter.type = "lowpass";
  contactFilter.frequency.value = 620;
  contactGain.gain.setValueAtTime(0.0001, now);
  contactGain.gain.exponentialRampToValueAtTime(0.018, now + 0.006);
  contactGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
  contact.connect(contactFilter);
  contactFilter.connect(contactGain);
  contactGain.connect(audioContext.destination);
  contact.start(now);

  const tick = audioContext.createOscillator();
  const tickGain = audioContext.createGain();
  tick.type = "square";
  tick.frequency.setValueAtTime(470, now);
  tickGain.gain.setValueAtTime(0.0001, now);
  tickGain.gain.exponentialRampToValueAtTime(0.008, now + 0.004);
  tickGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);
  tick.connect(tickGain);
  tickGain.connect(audioContext.destination);
  tick.start(now);
  tick.stop(now + 0.035);
}

function updateTouchSoundsToggle() {
  touchSoundsToggle.setAttribute("aria-pressed", String(touchSoundsEnabled));
  touchSoundsToggle.setAttribute("aria-label", touchSoundsEnabled ? "Turn touch sounds off" : "Turn touch sounds on");
  touchSoundsToggle.title = touchSoundsEnabled ? "Touch sounds on" : "Touch sounds off";
}

updateTouchSoundsToggle();

touchSoundsToggle.addEventListener("click", () => {
  touchSoundsEnabled = !touchSoundsEnabled;
  localStorage.setItem("anil-touch-sounds", touchSoundsEnabled ? "on" : "off");
  updateTouchSoundsToggle();
  if (touchSoundsEnabled) playTouchSound();
});

document.addEventListener("click", (event) => {
  if (!(event.target instanceof Element)) return;
  if (event.target.closest(".touch-sounds-toggle")) return;
  if (event.target.closest("a, button, [role='button']")) playTouchSound();
});

document.querySelector(".theme-toggle").addEventListener("click", (event) => {
  const isLight = root.dataset.theme === "light";
  root.dataset.theme = isLight ? "dark" : "light";
  event.currentTarget.setAttribute("aria-label", isLight ? "Switch to light theme" : "Switch to dark theme");
});

function setGameMode(enabled) {
  gameMode = enabled;
  hud.hidden = !enabled;
  gameButtons.forEach((button) => {
    button.setAttribute("aria-pressed", String(enabled));
    if (button.classList.contains("footer-game")) {
      button.querySelector(".game-state").textContent = enabled ? "ON" : "OFF";
    }
  });
  if (enabled) showToast("Game mode on — explore to earn XP.");
}

gameButtons.forEach((button) => button.addEventListener("click", () => setGameMode(!gameMode)));
document.querySelector("#hud-close").addEventListener("click", () => setGameMode(false));

function awardXp(amount = 5) {
  if (!gameMode) return;
  xp += amount;
  hudXp.textContent = String(xp).padStart(3, "0");
  hudLevel.textContent = String(Math.floor(xp / 50) + 1).padStart(2, "0");
}

document.querySelectorAll('a[href^="#"]').forEach((link) => {
  link.addEventListener("click", () => {
    if (gameMode) awardXp(5);
    if (!mobileMenu.hidden) closeMobileMenu();
  });
});

document.querySelectorAll(".project-hit, .locked-card").forEach((link) => {
  link.addEventListener("click", () => awardXp(10));
});

function closeMobileMenu() {
  mobileMenu.hidden = true;
  menuToggle.setAttribute("aria-expanded", "false");
  menuToggle.setAttribute("aria-label", "Open menu");
}

menuToggle.addEventListener("click", () => {
  const opening = mobileMenu.hidden;
  mobileMenu.hidden = !opening;
  menuToggle.setAttribute("aria-expanded", String(opening));
  menuToggle.setAttribute("aria-label", opening ? "Close menu" : "Open menu");
});

function updateReadingProgress() {
  const scrollable = document.documentElement.scrollHeight - window.innerHeight;
  const progress = scrollable > 0 ? Math.min(100, Math.max(0, (window.scrollY / scrollable) * 100)) : 0;
  const roundedProgress = Math.round(progress);
  progressControl.style.setProperty("--progress", `${progress}%`);
  progressControl.setAttribute("aria-valuenow", String(roundedProgress));
  progressControl.setAttribute("aria-valuetext", `${roundedProgress}% of page read`);
  progressBar.style.width = `${progress}%`;
}

function scrubPage(ratio) {
  const scrollable = document.documentElement.scrollHeight - window.innerHeight;
  if (scrollable <= 0) return;
  const scrollingElement = document.scrollingElement;
  if (scrollingElement) {
    scrollingElement.scrollTo({
      top: Math.max(0, Math.min(1, ratio)) * scrollable,
      behavior: "instant",
    });
    updateReadingProgress();
  }
}

let progressDragging = false;
progressControl.addEventListener("pointerdown", (event) => {
  if (!event.isPrimary || event.button !== 0) return;
  progressDragging = true;
  progressControl.classList.add("is-dragging");
  progressControl.setPointerCapture(event.pointerId);
  scrubPage((event.clientX - progressControl.getBoundingClientRect().left) / progressControl.clientWidth);
  event.preventDefault();
});
progressControl.addEventListener("pointermove", (event) => {
  if (!progressDragging) return;
  scrubPage((event.clientX - progressControl.getBoundingClientRect().left) / progressControl.clientWidth);
});
function stopProgressDragging() {
  progressDragging = false;
  progressControl.classList.remove("is-dragging");
}
progressControl.addEventListener("pointerup", stopProgressDragging);
progressControl.addEventListener("pointercancel", stopProgressDragging);
progressControl.addEventListener("keydown", (event) => {
  const scrollable = document.documentElement.scrollHeight - window.innerHeight;
  if (scrollable <= 0) return;
  const current = window.scrollY / scrollable;
  const steps = { ArrowRight: 0.01, ArrowUp: 0.01, ArrowLeft: -0.01, ArrowDown: -0.01, PageUp: -0.1, PageDown: 0.1 };
  if (event.key === "Home") scrubPage(0);
  else if (event.key === "End") scrubPage(1);
  else if (steps[event.key]) scrubPage(current + steps[event.key]);
  else return;
  event.preventDefault();
});
window.addEventListener("scroll", updateReadingProgress, { passive: true });
window.addEventListener("resize", updateReadingProgress);
updateReadingProgress();

let currentSection = "";
const sectionObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    currentSection = entry.target.id;
    navLinks.forEach((link) => {
      if (link.hash === `#${entry.target.id}`) link.classList.add("active");
      else link.classList.remove("active");
    });
  });
}, { rootMargin: "-30% 0px -60% 0px" });

document.querySelectorAll("main section[id]").forEach((section) => sectionObserver.observe(section));

const customCursor = document.querySelector(".custom-cursor");
if (window.matchMedia("(pointer: fine) and (prefers-reduced-motion: no-preference)").matches) {
  document.body.classList.add("custom-cursor-enabled");
  let cursorFrame = 0;
  let cursorX = 0;
  let cursorY = 0;
  window.addEventListener("pointermove", (event) => {
    cursorX = event.clientX;
    cursorY = event.clientY;
    if (cursorFrame) return;
    cursorFrame = requestAnimationFrame(() => {
      customCursor.style.transform = `translate3d(${cursorX}px, ${cursorY}px, 0) translate(-50%, -50%)`;
      customCursor.classList.add("is-visible");
      cursorFrame = 0;
    });
  }, { passive: true });

  window.addEventListener("pointerdown", () => customCursor.classList.add("is-down"), { passive: true });
  window.addEventListener("pointerup", () => customCursor.classList.remove("is-down"), { passive: true });
  window.addEventListener("blur", () => customCursor.classList.remove("is-visible", "is-down"));
  document.addEventListener("pointerover", (event) => {
    if (event.target instanceof Element && event.target.closest("a, button")) customCursor.classList.add("is-hovering");
  });
  document.addEventListener("pointerout", (event) => {
    if (!(event.target instanceof Element) || !event.target.closest("a, button")) return;
    if (!(event.relatedTarget instanceof Element) || !event.relatedTarget.closest("a, button")) {
      customCursor.classList.remove("is-hovering");
    }
  });
}

document.querySelector(".copy-email").addEventListener("click", async (event) => {
  const email = event.currentTarget.dataset.email;
  await navigator.clipboard.writeText(email);
  showToast("Email address copied.");
});

function placeTarget() {
  const maxX = gameArena.clientWidth - signalTarget.offsetWidth - 8;
  const maxY = gameArena.clientHeight - signalTarget.offsetHeight - 8;
  signalTarget.style.left = `${8 + Math.random() * Math.max(maxX, 0)}px`;
  signalTarget.style.top = `${8 + Math.random() * Math.max(maxY, 0)}px`;
  signalTarget.hidden = false;
}

function finishGame() {
  clearInterval(gameTimer);
  gameRunning = false;
  signalTarget.hidden = true;
  gameStart.textContent = "Play again →";
  gameMessage.textContent = `Time. You caught ${currentScore} signal${currentScore === 1 ? "" : "s"}.`;
  if (currentScore > bestScore) {
    bestScore = currentScore;
    localStorage.setItem("anil-signal-best", String(bestScore));
    gameBest.textContent = String(bestScore).padStart(2, "0");
    gameMessage.textContent += " New best!";
  }
  if (gameMode) awardXp(currentScore * 2);
}

function startGame() {
  clearInterval(gameTimer);
  currentScore = 0;
  secondsRemaining = 15;
  gameRunning = true;
  gameScore.textContent = "00";
  gameTime.textContent = String(secondsRemaining);
  gameMessage.textContent = "Go! Catch the signal.";
  gameStart.textContent = "Playing…";
  placeTarget();
  gameTimer = setInterval(() => {
    secondsRemaining -= 1;
    gameTime.textContent = String(secondsRemaining);
    if (secondsRemaining <= 0) finishGame();
  }, 1000);
}

signalTarget.addEventListener("click", () => {
  if (!gameRunning) return;
  currentScore += 1;
  gameScore.textContent = String(currentScore).padStart(2, "0");
  placeTarget();
});

gameStart.addEventListener("click", () => {
  if (gameRunning) return;
  gameArena.querySelector(".arena-prompt").hidden = true;
  startGame();
});

document.querySelector("#open-game").addEventListener("click", () => {
  gameDialog.showModal();
});

function closeGame() {
  if (gameRunning) finishGame();
  gameDialog.close();
}

document.querySelector(".dialog-close").addEventListener("click", closeGame);
gameDialog.addEventListener("click", (event) => {
  if (event.target === gameDialog) closeGame();
});
gameDialog.addEventListener("close", () => {
  clearInterval(gameTimer);
  gameRunning = false;
  signalTarget.hidden = true;
  gameArena.querySelector(".arena-prompt").hidden = false;
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !gameDialog.open && !mobileMenu.hidden) closeMobileMenu();
});
