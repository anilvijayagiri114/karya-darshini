const launcher = document.querySelector("#april-launcher");
const panel = document.querySelector("#april-panel");
const closeButton = document.querySelector("#april-close");
const form = document.querySelector("#april-form");
const input = document.querySelector("#april-input");
const sendButton = form.querySelector('button[type="submit"]');
const messagesElement = document.querySelector("#april-messages");
const suggestions = document.querySelector("#april-suggestions");
const suggestionButtons = [...suggestions.querySelectorAll("[data-april-prompt]")];
const status = document.querySelector("#april-status");
const availability = document.querySelector("#april-availability");

const apiUrl = "/api/april";
const messageLimit = 1200;
const historyLimit = 10;
const historyCharactersLimit = 6000;
const sessionId = crypto.randomUUID();
const pixelCharacters = [...document.querySelectorAll(".april-character")];
const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");

let conversation = [];
let available = false;
let sending = false;
let pointerPosition;
let characterFrame = 0;

function resetCharacterMotion() {
  pointerPosition = undefined;
  pixelCharacters.forEach((character) => {
    ["--april-gaze-x", "--april-gaze-y", "--april-head-x", "--april-head-y", "--april-head-tilt"]
      .forEach((property) => character.style.removeProperty(property));
  });
}

function updateCharacterMotion() {
  characterFrame = 0;
  if (!pointerPosition || motionPreference.matches) return;

  pixelCharacters.forEach((character) => {
    const bounds = character.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;

    const scaleX = bounds.width * 4;
    const scaleY = bounds.height * 4;
    const gazeX = Math.max(-1, Math.min(1, (pointerPosition.x - bounds.left - bounds.width / 2) / scaleX));
    const gazeY = Math.max(-1, Math.min(1, (pointerPosition.y - bounds.top - bounds.height / 2) / scaleY));
    character.style.setProperty("--april-gaze-x", `${gazeX * 1.1}px`);
    character.style.setProperty("--april-gaze-y", `${gazeY * 0.8}px`);
    character.style.setProperty("--april-head-x", `${gazeX * 1.2}px`);
    character.style.setProperty("--april-head-y", `${gazeY * 0.7}px`);
    character.style.setProperty("--april-head-tilt", `${gazeX * 2.2}deg`);
  });
}

function scheduleCharacterMotion(event) {
  if (motionPreference.matches) return;
  pointerPosition = { x: event.clientX, y: event.clientY };
  if (!characterFrame) characterFrame = window.requestAnimationFrame(updateCharacterMotion);
}

function setAssistantAvailability(isAvailable, message = "") {
  available = isAvailable;
  availability.textContent = isAvailable ? "GEMINI-POWERED · SERVER-SIDE" : "SETUP REQUIRED";
  input.disabled = !isAvailable || sending;
  sendButton.disabled = !isAvailable || sending;
  suggestionButtons.forEach((button) => {
    button.disabled = !isAvailable || sending;
  });
  if (message) status.textContent = message;
}

function trimConversation(messages) {
  const recent = [...messages];
  while (recent.length > historyLimit
    || recent.reduce((total, message) => total + message.text.length, 0) > historyCharactersLimit) {
    recent.shift();
  }
  return recent;
}

function appendMessage(role, text, pending = false) {
  const item = document.createElement("li");
  const speaker = document.createElement("span");
  const content = document.createElement("p");
  item.className = `april-message april-message-${role === "user" ? "user" : "assistant"}${pending ? " april-message-pending" : ""}`;
  speaker.textContent = role === "user" ? "YOU" : "APRIL";
  content.textContent = text;
  item.append(speaker, content);
  messagesElement.append(item);
  messagesElement.scrollTop = messagesElement.scrollHeight;
  return item;
}

async function checkAvailability() {
  try {
    const response = await fetch(apiUrl, {
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    const payload = await response.json();
    if (!response.ok || typeof payload.available !== "boolean") {
      throw new Error("April’s model status could not be checked.");
    }
    if (payload.available) {
      setAssistantAvailability(true);
    } else {
      setAssistantAvailability(false, "April’s Gemini connection is not configured. Add GEMINI_API_KEY in Vercel and redeploy.");
    }
  } catch {
    setAssistantAvailability(false, "April’s model API isn’t reachable here. Use the Vercel deployment with Gemini configured to chat.");
  }
}

async function sendMessage(rawText) {
  const text = rawText.trim();
  if (!text || text.length > messageLimit || !available || sending) return;

  const nextConversation = trimConversation([...conversation, { role: "user", text }]);
  appendMessage("user", text);
  suggestions.hidden = true;
  status.textContent = "";
  input.value = "";
  sending = true;
  setAssistantAvailability(available);
  const pendingMessage = appendMessage("model", "Thinking…", true);
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 25_000);

  try {
    const response = await fetch(apiUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ sessionId, messages: nextConversation }),
      signal: controller.signal,
      cache: "no-store",
    });
    const payload = await response.json();
    pendingMessage.remove();
    if (!response.ok) {
      if (response.status === 503) setAssistantAvailability(false);
      const providerErrors = {
        API_KEY_REJECTED: "Gemini rejected the Vercel API key. Check GEMINI_API_KEY and redeploy.",
        MODEL_UNAVAILABLE: "Gemini could not find the configured model. Check GEMINI_MODEL or unset it to use the default.",
        QUOTA_OR_RATE_LIMIT: "Gemini’s quota or rate limit was reached. Check the API project’s usage and billing.",
        PERMISSION_DENIED: "Gemini denied this request. Check the API key’s project and Generative Language API access.",
      };
      status.textContent = providerErrors[payload.code] || payload.error || "April couldn’t respond. Please try again.";
      return;
    }
    if (typeof payload.reply !== "string" || !payload.reply.trim()) {
      status.textContent = "April returned an empty reply. Please try again.";
      return;
    }

    conversation = trimConversation([...nextConversation, { role: "model", text: payload.reply }]);
    appendMessage("model", payload.reply);
  } catch (error) {
    pendingMessage.remove();
    status.textContent = error.name === "AbortError"
      ? "April took too long to respond. Please try again."
      : "April is temporarily unavailable. Please try again shortly.";
  } finally {
    window.clearTimeout(timeout);
    sending = false;
    setAssistantAvailability(available);
    if (available) input.focus({ preventScroll: true });
  }
}

launcher.addEventListener("click", () => {
  const opening = panel.hidden;
  panel.hidden = !opening;
  launcher.setAttribute("aria-expanded", String(opening));
  launcher.setAttribute("aria-label", opening ? "Close April assistant" : "Open April assistant");
  if (opening) {
    closeButton.focus({ preventScroll: true });
    if (pointerPosition && !characterFrame) characterFrame = window.requestAnimationFrame(updateCharacterMotion);
  }
});

closeButton.addEventListener("click", () => {
  panel.hidden = true;
  launcher.setAttribute("aria-expanded", "false");
  launcher.setAttribute("aria-label", "Open April assistant");
  launcher.focus({ preventScroll: true });
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !panel.hidden) {
    panel.hidden = true;
    launcher.setAttribute("aria-expanded", "false");
    launcher.setAttribute("aria-label", "Open April assistant");
    launcher.focus({ preventScroll: true });
  }
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  sendMessage(input.value);
});

suggestionButtons.forEach((button) => {
  button.addEventListener("click", () => sendMessage(button.dataset.aprilPrompt || ""));
});

if (!motionPreference.matches) {
  document.addEventListener("pointermove", scheduleCharacterMotion, { passive: true });
  document.addEventListener("pointerdown", scheduleCharacterMotion, { passive: true });
  window.addEventListener("blur", resetCharacterMotion);
}

setAssistantAvailability(false);
checkAvailability();
