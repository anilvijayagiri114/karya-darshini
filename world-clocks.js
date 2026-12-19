const cards = [...document.querySelectorAll(".world-clock[data-timezone]")];
const clockFormatters = cards.map((card) => {
  const timezone = card.dataset.timezone;
  return {
    card,
    hour: new Intl.DateTimeFormat("en-GB", { timeZone: timezone, hour: "2-digit", hourCycle: "h23" }),
    time: new Intl.DateTimeFormat("en-GB", {
      timeZone: timezone,
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    }),
    date: new Intl.DateTimeFormat("en-GB", {
      timeZone: timezone,
      weekday: "short",
      day: "2-digit",
      month: "short",
      year: "numeric",
    }),
    offset: new Intl.DateTimeFormat("en", { timeZone: timezone, timeZoneName: "shortOffset" }),
  };
});

let timer;

function updateClocks() {
  const now = new Date();
  clockFormatters.forEach(({ card, hour, time, date, offset }) => {
    const localHour = Number(hour.format(now));
    const night = localHour < 6 || localHour >= 18;
    card.classList.toggle("is-night", night);
    card.querySelector(".world-clock-time").textContent = time.format(now);
    const localDate = card.querySelector(".world-clock-date");
    localDate.textContent = date.format(now);
    localDate.dateTime = now.toISOString();
    card.querySelector(".world-clock-zone").textContent =
      `${card.dataset.timezone} · ${offset.formatToParts(now).find((part) => part.type === "timeZoneName").value}`;
    card.querySelector(".world-clock-daypart").textContent = night ? "NIGHT" : "DAYTIME";
  });
}

function stopClock() {
  window.clearInterval(timer);
  timer = undefined;
}

function startClock() {
  if (timer || document.visibilityState === "hidden") return;
  updateClocks();
  timer = window.setInterval(updateClocks, 1000);
}

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") stopClock();
  else startClock();
});
window.addEventListener("pagehide", stopClock);
window.addEventListener("pageshow", startClock);
startClock();
