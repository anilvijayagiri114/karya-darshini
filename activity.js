const dashboard = document.querySelector("#activity-dashboard");
const connection = document.querySelector("#activity-connection");
const liveLabel = document.querySelector("#activity-live-indicator span");
const heatmap = document.querySelector("#activity-heatmap");
const heatmapScroll = document.querySelector("#activity-heatmap-scroll");
const heatmapEmpty = document.querySelector("#activity-heatmap-empty");
const monthLabels = document.querySelector("#activity-months");
const totalLabel = document.querySelector("#activity-total-label");
const feed = document.querySelector("#activity-feed");
const feedEmpty = document.querySelector("#activity-feed-empty");
const optOutButton = document.querySelector("#activity-opt-out");
const optOutKey = "anil-activity-opt-out";
const activityApi = "/api/activity";
const sectionTitles = new Map([
  ["top", "the home section"],
  ["about", "the GenAI engineering section"],
  ["work", "Projects"],
  ["skills", "the AI toolkit"],
  ["experience", "Experience"],
  ["arcade", "Signal Hunt"],
  ["playground", "The Playground"],
  ["global-activity", "Global Activity"],
  ["contact", "Contact"],
]);
const gameTitles = new Map([
  ["reflex-rush", "Reflex Rush"],
  ["memory-matrix", "Memory Matrix"],
  ["type-blitz", "Type Blitz"],
  ["number-ninja", "Number Ninja"],
  ["sequence-sync", "Sequence Sync"],
  ["maze-runner", "Maze Runner"],
  ["pixel-pop", "Pixel Pop"],
  ["merge-lab", "Merge Lab"],
  ["color-trap", "Color Trap"],
  ["orbit-escape", "Orbit Escape"],
]);

let optedOut = localStorage.getItem(optOutKey) === "true";
let collectionUnavailable = false;
let collectionWarningShown = false;
let pollingTimer;
let loading = false;
let heatmapFocusIndex = 0;
let sectionObserver;

if (new URLSearchParams(window.location.search).get("activity") === "off") {
  optedOut = true;
  localStorage.setItem(optOutKey, "true");
}

function setConnectionState(state, message) {
  dashboard.dataset.activityState = state;
  liveLabel.textContent = state === "ready" ? "LIVE · 30 SEC" : state === "loading" ? "CONNECTING" : "UNAVAILABLE";
  connection.textContent = message;
}

function updateOptOutButton() {
  optOutButton.setAttribute("aria-pressed", String(optedOut));
  optOutButton.textContent = optedOut ? "Collection paused here" : "Stop future collection";
  optOutButton.setAttribute("aria-label", optedOut
    ? "Resume activity collection for this browser"
    : "Stop future activity collection for this browser");
}

function getSessionId() {
  let sessionId = sessionStorage.getItem("anil-activity-session");
  if (!sessionId) {
    sessionId = crypto.randomUUID();
    sessionStorage.setItem("anil-activity-session", sessionId);
  }
  return sessionId;
}

function getDeviceCategory() {
  if (window.matchMedia("(pointer: coarse)").matches) {
    return Math.min(window.screen.width, window.screen.height) >= 768 ? "tablet" : "mobile";
  }
  if (window.innerWidth < 680) return "mobile";
  return "desktop";
}

function currentSection() {
  const sections = [...document.querySelectorAll("main section[id]")];
  const visible = sections.find((section) => {
    const bounds = section.getBoundingClientRect();
    return bounds.top < window.innerHeight * 0.65 && bounds.bottom > window.innerHeight * 0.35;
  });
  return visible?.id || "general";
}

function sendEvent(type, section = currentSection(), gameId = null) {
  if (import.meta.env.DEV || optedOut || navigator.webdriver || collectionUnavailable) return;

  const payload = {
    eventId: crypto.randomUUID(),
    sessionId: getSessionId(),
    type,
    section: sectionTitles.has(section) ? section : "general",
    gameId,
    deviceCategory: getDeviceCategory(),
  };

  fetch(`${activityApi}/track`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(payload),
    keepalive: true,
  }).then(async (response) => {
    if (response.ok || response.status === 204) return;
    let responseBody;
    try {
      responseBody = await response.json();
    } catch (error) {
      throw new Error(`Event endpoint returned an unreadable response (${response.status}).`, { cause: error });
    }

    if (response.status === 503) {
      collectionUnavailable = true;
      if (!connection.textContent.includes("not configured")) {
        setConnectionState("error", responseBody.error || "Analytics are not configured.");
      }
      return;
    }
    throw new Error(responseBody.error || `Event endpoint returned HTTP ${response.status}.`);
  }).catch((error) => {
    collectionUnavailable = true;
    setConnectionState("error", "Activity collection is unavailable. Public statistics will remain blank until the backend is ready.");
    if (!collectionWarningShown) {
      collectionWarningShown = true;
      console.warn("[activity] Event collection is unavailable.", error);
    }
  });
}

function getDayLevel(eventCount) {
  if (eventCount === 0) return 0;
  if (eventCount <= 5) return 1;
  if (eventCount <= 15) return 2;
  if (eventCount <= 30) return 3;
  return 4;
}

function formatExactDate(isoDate) {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Intl.DateTimeFormat("en", {
    timeZone: "UTC",
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

function renderHeatmap(days) {
  if (!Array.isArray(days) || days.length !== 365) {
    throw new Error("The activity API did not return exactly 365 daily aggregates.");
  }

  const counts = new Map();
  days.forEach((day) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day.date)
      || !Number.isInteger(day.eventCount)
      || !Number.isInteger(day.uniqueSessions)
      || !Number.isInteger(day.pageViews)
      || !Number.isInteger(day.projectInteractions)
      || !Number.isInteger(day.playgroundInteractions)) {
      throw new Error("The activity API returned an invalid daily aggregate.");
    }
    counts.set(day.date, day);
  });

  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const firstDay = new Date(today);
  firstDay.setUTCDate(firstDay.getUTCDate() - 364);
  const calendarStart = new Date(firstDay);
  calendarStart.setUTCDate(calendarStart.getUTCDate() - calendarStart.getUTCDay());
  const lastSlot = Math.ceil((today.getTime() - calendarStart.getTime() + 86400000) / (7 * 86400000)) * 7;
  const weekCount = lastSlot / 7;
  const cells = document.createDocumentFragment();
  const months = document.createDocumentFragment();
  const monthNames = new Intl.DateTimeFormat("en", { month: "short", timeZone: "UTC" });
  const firstDayText = firstDay.toISOString().slice(0, 10);
  const todayText = today.toISOString().slice(0, 10);
  let firstFocusableDay = true;

  heatmap.style.setProperty("--activity-weeks", String(weekCount));
  monthLabels.replaceChildren();
  heatmap.replaceChildren();

  for (let slot = 0; slot < lastSlot; slot += 1) {
    const date = new Date(calendarStart);
    date.setUTCDate(calendarStart.getUTCDate() + slot);
    const isoDate = date.toISOString().slice(0, 10);
    const inRange = isoDate >= firstDayText && isoDate <= todayText;

    if (!inRange) {
      const spacer = document.createElement("span");
      spacer.setAttribute("aria-hidden", "true");
      spacer.className = "activity-day-spacer";
      cells.append(spacer);
      continue;
    }

    const daily = counts.get(isoDate);
    if (!daily) throw new Error(`The activity API omitted ${isoDate}.`);

    if (date.getUTCDate() === 1 || isoDate === firstDayText) {
      const label = document.createElement("span");
      label.textContent = monthNames.format(date);
      label.style.gridColumnStart = String(Math.floor(slot / 7) + 1);
      months.append(label);
    }

    const exactDate = formatExactDate(isoDate);
    const tooltip = `${exactDate}\n${daily.eventCount} events · ${daily.uniqueSessions} unique sessions\n${daily.pageViews} section views · ${daily.projectInteractions} project interactions · ${daily.playgroundInteractions} Playground interactions`;
    const cell = document.createElement("button");
    cell.type = "button";
    cell.className = "activity-day";
    cell.dataset.dateIndex = String(Math.round((date.getTime() - firstDay.getTime()) / 86400000));
    cell.dataset.level = String(getDayLevel(daily.eventCount));
    cell.dataset.tooltip = tooltip;
    cell.title = tooltip.replaceAll("\n", " · ");
    cell.setAttribute("role", "gridcell");
    cell.setAttribute("aria-label", tooltip.replaceAll("\n", ". "));
    cell.tabIndex = firstFocusableDay ? 0 : -1;
    firstFocusableDay = false;
    cells.append(cell);
  }

  monthLabels.append(months);
  heatmap.append(cells);
  heatmapFocusIndex = 0;
  heatmapScroll.hidden = false;
  heatmapEmpty.hidden = true;
}

function formatBusiestDay(date, count) {
  if (!date || !Number.isInteger(count)) return "—";
  return `${count} · ${new Intl.DateTimeFormat("en", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
  }).format(new Date(`${date}T00:00:00Z`))}`;
}

function renderSummary(summary) {
  if (!summary
    || !Number.isInteger(summary.totalEvents)
    || !Number.isInteger(summary.uniqueSessions)
    || !Number.isInteger(summary.currentStreak)) {
    throw new Error("The activity API returned an invalid summary.");
  }
  document.querySelector('[data-activity-stat="uniqueSessions"]').textContent = summary.uniqueSessions.toLocaleString();
  document.querySelector('[data-activity-stat="totalEvents"]').textContent = summary.totalEvents.toLocaleString();
  document.querySelector('[data-activity-stat="currentStreak"]').textContent =
    `${summary.currentStreak} ${summary.currentStreak === 1 ? "day" : "days"}`;
  document.querySelector('[data-activity-stat="busiestDay"]').textContent =
    formatBusiestDay(summary.busiestDate, summary.busiestCount);
  totalLabel.textContent = `${summary.totalEvents.toLocaleString()} events`;
}

function describeFeedItem(item) {
  const sessions = item.uniqueSessions;
  const sectionName = sectionTitles.get(item.section) || "the portfolio";
  const gameName = gameTitles.get(item.gameId);

  if (item.eventType === "session_start") return `${sessions} sessions visited the portfolio.`;
  if (item.eventType === "section_view") return `${sessions} sessions explored ${sectionName}.`;
  if (item.eventType === "project_interaction") return `${sessions} sessions interacted with a project.`;
  if (item.eventType === "game_launch") return gameName
    ? `${sessions} sessions launched ${gameName}.`
    : `${sessions} sessions opened the Playground.`;
  if (item.eventType === "game_completion") return gameName
    ? `${sessions} sessions completed ${gameName}.`
    : `${sessions} Playground games were completed.`;
  if (item.eventType === "resume_download") return `${sessions} sessions downloaded the resume.`;
  if (item.eventType === "contact_click") return `${sessions} sessions opened a contact option.`;
  if (item.eventType === "github_click") return `${sessions} sessions opened the GitHub profile.`;
  if (item.eventType === "linkedin_click") return `${sessions} sessions opened the LinkedIn profile.`;
  return `${sessions} sessions explored the portfolio.`;
}

function renderFeed(items) {
  if (!Array.isArray(items)) throw new Error("The activity API returned an invalid feed.");
  feed.replaceChildren();

  items.forEach((item) => {
    if (!Number.isInteger(item.uniqueSessions) || item.uniqueSessions < 3 || !item.bucket) {
      throw new Error("The activity API returned a feed item below the privacy threshold.");
    }
    const date = new Date(item.bucket);
    if (Number.isNaN(date.getTime())) throw new Error("The activity API returned an invalid feed timestamp.");

    const row = document.createElement("li");
    const message = document.createElement("span");
    const time = document.createElement("time");
    message.className = "activity-feed-message";
    message.textContent = describeFeedItem(item);
    time.className = "activity-feed-meta";
    time.dateTime = date.toISOString();
    time.textContent = `${new Intl.DateTimeFormat("en-GB", {
      timeZone: "UTC",
      hour: "2-digit",
      minute: "2-digit",
    }).format(date)} UTC${item.countryCode ? ` · ${item.countryCode}` : ""}`;
    row.append(message, time);
    feed.append(row);
  });

  feedEmpty.hidden = items.length > 0;
  feed.hidden = items.length === 0;
}

async function loadDashboard() {
  if (import.meta.env.DEV) {
    setConnectionState("error", "Local development and test visits are excluded. Live activity requires the production Supabase connection.");
    heatmapEmpty.textContent = "Real activity history is only available after the production database is connected.";
    return;
  }
  if (loading || document.visibilityState === "hidden") return;
  loading = true;

  try {
    const response = await fetch(`${activityApi}/dashboard`, {
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    let payload;
    try {
      payload = await response.json();
    } catch (error) {
      throw new Error(`Activity dashboard returned an unreadable response (${response.status}).`, { cause: error });
    }

    if (!response.ok) {
      dashboard.dataset.activityState = "error";
      liveLabel.textContent = "UNAVAILABLE";
      connection.textContent = payload.error || `Activity data is unavailable (HTTP ${response.status}).`;
      heatmapEmpty.textContent = "No activity counts are shown until the real data source responds.";
      throw new Error(`Activity dashboard returned HTTP ${response.status}.`);
    }

    renderSummary(payload.summary);
    renderHeatmap(payload.days);
    renderFeed(payload.feed);
    collectionUnavailable = false;
    setConnectionState("ready", "Aggregated activity from real records. Times are UTC; updates refresh every 30 seconds.");
    if (!pollingTimer) pollingTimer = window.setInterval(loadDashboard, 30000);
  } catch (error) {
    dashboard.dataset.activityState = "error";
    liveLabel.textContent = "UNAVAILABLE";
    if (!connection.textContent.includes("not configured") && !connection.textContent.includes("unavailable")) {
      connection.textContent = "Activity data is unavailable; no demo or estimated numbers are displayed.";
    }
    if (!collectionWarningShown) {
      collectionWarningShown = true;
      console.warn("[activity] Dashboard data could not be loaded.", error);
    }
  } finally {
    loading = false;
  }
}

function onHeatmapKeyDown(event) {
  const current = event.target.closest(".activity-day");
  if (!current) return;
  const delta = {
    ArrowUp: -1,
    ArrowDown: 1,
    ArrowLeft: -7,
    ArrowRight: 7,
    PageUp: -35,
    PageDown: 35,
  }[event.key];
  if (delta === undefined) return;
  event.preventDefault();
  const days = [...heatmap.querySelectorAll(".activity-day")];
  const nextIndex = Math.max(0, Math.min(days.length - 1, Number(current.dataset.dateIndex) + delta));
  current.tabIndex = -1;
  days[nextIndex].tabIndex = 0;
  days[nextIndex].focus();
  days[nextIndex].scrollIntoView({ block: "nearest", inline: "nearest" });
}

function onHeatmapClick(event) {
  const day = event.target.closest(".activity-day");
  heatmap.querySelector(".activity-day.is-selected")?.classList.remove("is-selected");
  if (day) day.classList.add("is-selected");
}

function onPortfolioActivity(event) {
  const { type, section, gameId = null } = event.detail || {};
  if (typeof type !== "string") return;
  sendEvent(type, sectionTitles.has(section) ? section : currentSection(), gameId);
}

function onInteraction(event) {
  if (!(event.target instanceof Element)) return;
  const control = event.target.closest("a[href], button");
  if (!control) return;

  if (control.matches(".project-hit, .locked-card")) {
    sendEvent("project_interaction", "work");
    return;
  }
  if (control.matches('a[download], a[href$=".pdf" i]')) {
    sendEvent("resume_download", currentSection());
    return;
  }
  if (control.matches('a[href^="mailto:"], .copy-email, .contact-actions button')) {
    sendEvent("contact_click", "contact");
    return;
  }
  if (control.matches('a[href*="github.com/AnilKumarVijayagiri" i]')) {
    sendEvent("github_click", currentSection());
    return;
  }
  if (control.matches('a[href*="linkedin.com/in/anil-kumar-vijayagiri" i]')) {
    sendEvent("linkedin_click", currentSection());
  }
}

function onVisibilityChange() {
  if (document.visibilityState === "hidden") {
    window.clearInterval(pollingTimer);
    pollingTimer = undefined;
  } else {
    loadDashboard();
  }
}

function restartDashboardPolling() {
  loadDashboard();
}

optOutButton.addEventListener("click", () => {
  optedOut = !optedOut;
  localStorage.setItem(optOutKey, String(optedOut));
  updateOptOutButton();
});
heatmap.addEventListener("click", onHeatmapClick);
heatmap.addEventListener("keydown", onHeatmapKeyDown);
document.addEventListener("portfolio:activity", onPortfolioActivity);
document.addEventListener("click", onInteraction, true);
document.addEventListener("visibilitychange", onVisibilityChange);
window.addEventListener("pagehide", () => {
  window.clearInterval(pollingTimer);
  pollingTimer = undefined;
}, { once: true });
window.addEventListener("pageshow", restartDashboardPolling);

updateOptOutButton();
sendEvent("session_start", "top");

sectionObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    sendEvent("section_view", entry.target.id);
    sectionObserver.unobserve(entry.target);
  });
}, { threshold: 0.45 });
document.querySelectorAll("main section[id]").forEach((section) => sectionObserver.observe(section));

loadDashboard();
