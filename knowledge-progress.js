const progress = document.querySelector(".knowledge-progress");
const rail = progress?.querySelector(".knowledge-progress-network");
const agent = document.querySelector("#knowledge-progress-agent");
const completion = document.querySelector("#knowledge-progress-complete");
const nodes = [...(rail?.querySelectorAll("[data-graph-node]") || [])];
const branches = [...(rail?.querySelectorAll("[data-graph-branch]") || [])];
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

let frame = 0;
let running = false;

function updateProgress() {
  frame = 0;
  if (!rail || !agent || !completion) return;

  const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
  const ratio = maxScroll > 0 ? Math.min(1, Math.max(0, window.scrollY / maxScroll)) : 0;
  const percent = Math.round(ratio * 100);
  const displayedRatio = percent / 100;
  const availableTravel = Math.max(0, rail.clientHeight - agent.offsetHeight);

  agent.style.top = `${availableTravel * ratio}px`;
  agent.dataset.progress = String(percent);
  agent.title = `${percent}% explored`;
  agent.setAttribute("aria-label", `Knowledge graph progress ${percent} percent. Return to top.`);
  nodes.forEach((node, index) => {
    node.classList.toggle("is-active", displayedRatio >= index / Math.max(nodes.length - 1, 1));
  });
  branches.forEach((node, index) => {
    node.classList.toggle("is-active", displayedRatio >= (index + 1) / (branches.length + 1));
  });

  const complete = percent === 100;
  completion.hidden = !complete;
  progress.classList.toggle("is-complete", complete);
}

function scheduleUpdate() {
  if (!frame) frame = window.requestAnimationFrame(updateProgress);
}

function start() {
  if (running) return;
  running = true;
  window.addEventListener("scroll", scheduleUpdate, { passive: true });
  window.addEventListener("resize", scheduleUpdate, { passive: true });
  scheduleUpdate();
}

function stop() {
  if (!running) return;
  running = false;
  window.removeEventListener("scroll", scheduleUpdate);
  window.removeEventListener("resize", scheduleUpdate);
  if (frame) window.cancelAnimationFrame(frame);
  frame = 0;
}

function handleVisibility() {
  if (document.visibilityState === "hidden") stop();
  else start();
}

agent?.addEventListener("click", (event) => {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  window.scrollTo({ top: 0, behavior: reducedMotion.matches ? "auto" : "smooth" });
});

document.addEventListener("visibilitychange", handleVisibility);
window.addEventListener("pagehide", stop);
window.addEventListener("pageshow", start);
if (typeof reducedMotion.addEventListener === "function") {
  reducedMotion.addEventListener("change", scheduleUpdate);
} else {
  reducedMotion.addListener(scheduleUpdate);
}
start();
