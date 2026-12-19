import { soundEffects } from "./sound.js";

const dialog = document.querySelector("#playground-dialog");
const board = document.querySelector("#playground-board");
const title = document.querySelector("#playground-game-title");
const description = document.querySelector("#playground-game-description");
const gameNumber = document.querySelector("#playground-game-number");
const scoreOutput = document.querySelector("#playground-score");
const timeOutput = document.querySelector("#playground-time");
const bestOutput = document.querySelector("#playground-best");
const statusOutput = document.querySelector("#playground-status");
const startButton = document.querySelector("#playground-start");
const pauseButton = document.querySelector("#playground-pause");
const restartButton = document.querySelector("#playground-restart");
const closeButton = document.querySelector(".playground-close");

let activeGame;
let activeSession;
let activeState = "idle";

const games = [
  { id: "reflex-rush", number: "01", title: "Reflex Rush", description: "Wait for the signal, then react as quickly as you can. Five rounds make one run.", difficulty: "QUICK", bestOrder: "lower", formatBest: (value) => `${Math.round(value)} ms`, supportsPause: false, create: createReflexRush },
  { id: "memory-matrix", number: "02", title: "Memory Matrix", description: "Flip the tiles and find all eight pairs before the one-minute clock runs out.", difficulty: "MEDIUM", bestOrder: "lower", formatBest: (value) => `${value} moves`, supportsPause: true, create: createMemoryMatrix },
  { id: "type-blitz", number: "03", title: "Type Blitz", description: "Type the phrase accurately. Finish it early for a better words-per-minute score.", difficulty: "MEDIUM", bestOrder: "higher", formatBest: (value) => `${value} WPM`, supportsPause: true, create: createTypeBlitz },
  { id: "number-ninja", number: "04", title: "Number Ninja", description: "Remember each growing number string. Three mistakes end the run.", difficulty: "MEDIUM", bestOrder: "higher", formatBest: (value) => `Level ${value}`, supportsPause: false, create: createNumberNinja },
  { id: "sequence-sync", number: "05", title: "Sequence Sync", description: "Watch the pads light up, then repeat their pattern. The sequence grows every round.", difficulty: "MEDIUM", bestOrder: "higher", formatBest: (value) => `Level ${value}`, supportsPause: false, create: createSequenceSync },
  { id: "maze-runner", number: "06", title: "Maze Runner", description: "Find the exit in a fresh procedural maze. Use arrow keys, WASD, or the touch D-pad.", difficulty: "CHALLENGING", bestOrder: "lower", formatBest: (value) => `${value} sec`, supportsPause: true, create: createMazeRunner },
  { id: "pixel-pop", number: "07", title: "Pixel Pop", description: "Tap the live targets, avoid decoys, and protect your three lives for 30 seconds.", difficulty: "QUICK", bestOrder: "higher", formatBest: (value) => `${value} hits`, supportsPause: true, create: createPixelPop },
  { id: "merge-lab", number: "08", title: "Merge Lab", description: "Slide and merge matching tiles. Build your score and reach the 2048 tile.", difficulty: "STRATEGIC", bestOrder: "higher", formatBest: (value) => value.toLocaleString(), supportsPause: true, create: createMergeLab },
  { id: "color-trap", number: "09", title: "Color Trap", description: "Choose the ink color, not the word. Three misses or a 30-second timer end the run.", difficulty: "QUICK", bestOrder: "higher", formatBest: (value) => `${value} correct`, supportsPause: true, create: createColorTrap },
  { id: "orbit-escape", number: "10", title: "Orbit Escape", description: "Dodge incoming debris and stay in orbit. Move with arrows, A/D, the touch controls, or by dragging.", difficulty: "CHALLENGING", bestOrder: "higher", formatBest: (value) => `${value} sec`, supportsPause: true, create: createOrbitEscape },
];

const gameById = new Map(games.map((game) => [game.id, game]));

function formatClock(seconds) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

function shuffle(items) {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1));
    [result[index], result[swap]] = [result[swap], result[index]];
  }
  return result;
}

function updateCardBest(game, value) {
  const card = document.querySelector(`[data-game-card="${game.id}"] .playground-best`);
  if (card) card.textContent = `BEST ${value === null ? "—" : game.formatBest(value)}`;
}

function storedBest(game) {
  const stored = localStorage.getItem(`anil-playground-${game.id}-best`);
  return stored === null ? null : Number(stored);
}

function makeGameApi(game) {
  return {
    setScore(value) {
      scoreOutput.textContent = typeof value === "number" ? String(value).padStart(2, "0") : String(value);
    },
    setTime(value) {
      timeOutput.textContent = String(value);
    },
    setMessage(value) {
      statusOutput.textContent = value;
    },
    setState(state, message) {
      setGameState(state, message);
    },
    play(kind = "game", detail = 0) {
      soundEffects.play(kind, detail);
    },
    recordBest(value) {
      if (!Number.isFinite(value)) return;
      const previous = storedBest(game);
      const improved = previous === null
        || (game.bestOrder === "lower" ? value < previous : value > previous);
      if (!improved) return;
      localStorage.setItem(`anil-playground-${game.id}-best`, String(value));
      const formatted = game.formatBest(value);
      bestOutput.textContent = formatted;
      updateCardBest(game, value);
    },
    refreshBest() {
      const value = storedBest(game);
      bestOutput.textContent = value === null ? "—" : game.formatBest(value);
    },
    finish(message, success = false) {
      if (activeState !== "finished") {
        document.dispatchEvent(new CustomEvent("portfolio:activity", {
          detail: { type: "game_completion", section: "playground", gameId: game.id },
        }));
      }
      setGameState("finished", message);
      soundEffects.play(success ? "success" : "miss");
    },
  };
}

function setGameState(state, message) {
  activeState = state;
  statusOutput.textContent = message;
  startButton.hidden = state === "running";
  pauseButton.hidden = state !== "running" || !activeGame?.supportsPause;
  startButton.textContent = state === "paused" ? "Resume" : state === "finished" ? "Play again" : "Start game";
}

function openGame(id) {
  const game = gameById.get(id);
  if (!game) return;

  activeSession?.destroy();
  activeGame = game;
  board.replaceChildren();
  title.innerHTML = `${game.title}<span>.</span>`;
  description.textContent = game.description;
  gameNumber.textContent = game.number;
  scoreOutput.textContent = "00";
  timeOutput.textContent = "—";
  activeGameApi = makeGameApi(game);
  activeSession = game.create(board, activeGameApi);
  activeGameApi.refreshBest();
  setGameState("ready", "Ready when you are. Press Start to begin.");
  dialog.showModal();
  startButton.focus();
  document.dispatchEvent(new CustomEvent("portfolio:activity", {
    detail: { type: "game_launch", section: "playground", gameId: game.id },
  }));
}

let activeGameApi;

function closeGame() {
  activeSession?.destroy();
  activeSession = undefined;
  activeGame = undefined;
  activeState = "idle";
  board.replaceChildren();
}

games.forEach((game) => updateCardBest(game, storedBest(game)));
document.querySelectorAll("[data-launch-game]").forEach((button) => {
  button.addEventListener("click", () => openGame(button.dataset.launchGame));
});

startButton.addEventListener("click", () => {
  if (!activeSession) return;
  if (activeState === "paused") {
    activeSession.resume();
    setGameState("running", "Back in the game.");
    return;
  }
  if (activeState === "finished") activeSession.reset();
  setGameState("running", "Game on.");
  activeSession.start();
});

pauseButton.addEventListener("click", () => {
  if (activeState !== "running" || !activeSession) return;
  activeSession.pause();
  setGameState("paused", "Paused. Resume when you are ready.");
});

restartButton.addEventListener("click", () => {
  if (!activeSession) return;
  activeSession.reset();
  setGameState("ready", "Run reset. Press Start when you are ready.");
});

closeButton.addEventListener("click", () => dialog.close());
dialog.addEventListener("click", (event) => {
  if (event.target === dialog) dialog.close();
});
dialog.addEventListener("close", closeGame);

function createCountdown(api, duration, onEnd) {
  let remaining = duration;
  let interval;
  const render = () => api.setTime(`${remaining}s`);
  return {
    start() {
      if (interval) return;
      render();
      interval = setInterval(() => {
        remaining -= 1;
        render();
        if (remaining <= 0) {
          clearInterval(interval);
          interval = undefined;
          onEnd();
        }
      }, 1000);
    },
    stop() {
      clearInterval(interval);
      interval = undefined;
    },
    reset() {
      this.stop();
      remaining = duration;
      render();
    },
    get remaining() {
      return remaining;
    },
  };
}

function createStopwatch(api) {
  let seconds = 0;
  let interval;
  const render = () => api.setTime(formatClock(seconds));
  return {
    start() {
      if (interval) return;
      render();
      interval = setInterval(() => {
        seconds += 1;
        render();
      }, 1000);
    },
    stop() {
      clearInterval(interval);
      interval = undefined;
    },
    reset() {
      this.stop();
      seconds = 0;
      render();
    },
    get seconds() {
      return seconds;
    },
  };
}

function createReflexRush(target, api) {
  target.innerHTML = '<div class="reflex-stage"><span class="game-overline">FIVE ROUNDS</span><button class="reflex-target" type="button">READY</button><span class="reflex-round">ROUND <b>0 / 5</b></span></div>';
  const button = target.querySelector(".reflex-target");
  const roundOutput = target.querySelector(".reflex-round b");
  let running = false;
  let phase = "idle";
  let round = 0;
  let startedAt = 0;
  let reactions = [];
  let timeout;

  function finish(success, message) {
    clearTimeout(timeout);
    running = false;
    phase = "finished";
    if (success) {
      const average = reactions.reduce((sum, value) => sum + value, 0) / reactions.length;
      api.setScore(`${Math.round(average)} ms`);
      api.recordBest(average);
    }
    api.finish(message, success);
  }

  function cueRound() {
    round += 1;
    phase = "waiting";
    roundOutput.textContent = `${round} / 5`;
    button.className = "reflex-target is-waiting";
    button.textContent = "WAIT";
    api.setMessage(`Round ${round}: wait for the signal.`);
    timeout = setTimeout(() => {
      if (!running) return;
      phase = "go";
      startedAt = performance.now();
      button.className = "reflex-target is-go";
      button.textContent = "TAP";
    }, 850 + Math.random() * 1750);
  }

  button.addEventListener("click", () => {
    if (!running) return;
    if (phase === "waiting") {
      api.play("miss");
      finish(false, "False start. Restart for another five-round run.");
      button.textContent = "TOO SOON";
      return;
    }
    if (phase !== "go") return;
    const reaction = Math.round(performance.now() - startedAt);
    reactions.push(reaction);
    api.play("game");
    api.setScore(`${reaction} ms`);
    if (round === 5) {
      const average = reactions.reduce((sum, value) => sum + value, 0) / reactions.length;
      finish(true, `Average reaction: ${Math.round(average)} ms across five rounds.`);
      return;
    }
    phase = "between";
    button.className = "reflex-target";
    button.textContent = `${reaction} ms`;
    timeout = setTimeout(cueRound, 500);
  });

  function reset() {
    clearTimeout(timeout);
    running = false;
    phase = "idle";
    round = 0;
    reactions = [];
    roundOutput.textContent = "0 / 5";
    button.className = "reflex-target";
    button.textContent = "READY";
    api.setScore(0);
    api.setTime("5 rounds");
  }

  reset();
  return {
    reset,
    start() {
      running = true;
      cueRound();
    },
    pause() {},
    resume() {},
    destroy() {
      clearTimeout(timeout);
      running = false;
    },
  };
}

function createMemoryMatrix(target, api) {
  const symbols = ["A", "B", "C", "D", "E", "F", "G", "H"];
  let cards = [];
  let flipped = [];
  let matched = new Set();
  let moves = 0;
  let locked = false;
  let paused = false;
  let active = false;
  let mismatchTimer;
  let clock;

  function finish(success, message) {
    active = false;
    clock.stop();
    if (success) api.recordBest(moves);
    api.finish(message, success);
  }

  function render() {
    target.innerHTML = `<div class="memory-grid" role="group" aria-label="Sixteen memory tiles">${cards.map((symbol, index) => `<button class="memory-tile" type="button" data-index="${index}" aria-label="Hidden tile ${index + 1}"><span>+</span><b>${symbol}</b></button>`).join("")}</div><p class="board-instruction">Match all eight pairs before the clock reaches zero.</p>`;
  }

  function reveal(index, tile) {
    tile.classList.add("is-open");
    tile.setAttribute("aria-label", `Tile ${cards[index]}`);
    tile.querySelector("span").textContent = cards[index];
  }

  target.addEventListener("click", (event) => {
    const tile = event.target.closest(".memory-tile");
    if (!tile || !active || paused || locked || tile.classList.contains("is-open") || matched.has(Number(tile.dataset.index))) return;
    const index = Number(tile.dataset.index);
    reveal(index, tile);
    flipped.push({ index, symbol: cards[index], tile });
    if (flipped.length < 2) {
      api.play("game");
      return;
    }
    moves += 1;
    api.setScore(moves);
    const [first, second] = flipped;
    flipped = [];
    if (first.symbol === second.symbol) {
      matched.add(first.index);
      matched.add(second.index);
      first.tile.classList.add("is-matched");
      second.tile.classList.add("is-matched");
      api.play("success");
      if (matched.size === cards.length) finish(true, `All pairs found in ${moves} moves.`);
      return;
    }
    api.play("miss");
    first.tile.classList.add("is-miss");
    second.tile.classList.add("is-miss");
    locked = true;
    clearTimeout(mismatchTimer);
    mismatchTimer = setTimeout(() => {
      [first, second].forEach(({ index: hiddenIndex, tile: hiddenTile }) => {
        hiddenTile.classList.remove("is-open", "is-miss");
        hiddenTile.setAttribute("aria-label", `Hidden tile ${hiddenIndex + 1}`);
        hiddenTile.querySelector("span").textContent = "+";
      });
      locked = false;
    }, 760);
  });

  function reset() {
    clearTimeout(mismatchTimer);
    active = false;
    paused = false;
    flipped = [];
    matched = new Set();
    cards = shuffle([...symbols, ...symbols]);
    moves = 0;
    locked = false;
    clock.reset();
    api.setScore(0);
    render();
  }

  clock = createCountdown(api, 60, () => finish(false, "Time. The matrix reset is ready when you are."));
  reset();
  return {
    reset,
    start() {
      active = true;
      clock.start();
    },
    pause() {
      paused = true;
      clock.stop();
      target.classList.add("is-paused");
    },
    resume() {
      paused = false;
      clock.start();
      target.classList.remove("is-paused");
    },
    destroy() {
      active = false;
      clock.stop();
      clearTimeout(mismatchTimer);
    },
  };
}

function createTypeBlitz(target, api) {
  const phrase = "BUILD SMALL THINGS THAT FEEL EFFORTLESS";
  target.innerHTML = `<div class="type-game"><p class="game-overline">TYPE THIS LINE</p><p class="type-prompt" aria-label="${phrase}"></p><label for="type-blitz-input">Your line</label><input id="type-blitz-input" class="type-input" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="${phrase.length}" disabled><p class="type-feedback">Correct characters drive your WPM. Accuracy matters.</p></div>`;
  const prompt = target.querySelector(".type-prompt");
  const input = target.querySelector(".type-input");
  let active = false;
  let paused = false;
  let startedAt = 0;
  let clock;

  prompt.innerHTML = Array.from(phrase, (character) => `<span>${character === " " ? "&nbsp;" : character}</span>`).join("");
  const letters = [...prompt.children];

  function calculate() {
    const typed = input.value.toUpperCase();
    const correct = Array.from(typed).reduce((count, character, index) => count + (character === phrase[index] ? 1 : 0), 0);
    const elapsedMinutes = Math.max((performance.now() - startedAt) / 60000, 1 / 60);
    const wpm = Math.round(correct / 5 / elapsedMinutes);
    const accuracy = typed.length ? Math.round((correct / typed.length) * 100) : 100;
    letters.forEach((letter, index) => {
      letter.classList.toggle("is-correct", index < typed.length && typed[index] === phrase[index]);
      letter.classList.toggle("is-incorrect", index < typed.length && typed[index] !== phrase[index]);
      letter.classList.toggle("is-current", index === typed.length);
    });
    api.setScore(wpm);
    target.querySelector(".type-feedback").textContent = `${accuracy}% accuracy · ${correct} correct characters`;
    if (typed === phrase) finish(true, `Line complete at ${wpm} WPM with ${accuracy}% accuracy.`);
  }

  function finish(success, message) {
    active = false;
    input.disabled = true;
    clock.stop();
    const score = Number(scoreOutput.textContent) || 0;
    if (score > 0) api.recordBest(score);
    api.finish(message, success);
  }

  input.addEventListener("input", () => {
    if (active && !paused) calculate();
  });

  function reset() {
    active = false;
    paused = false;
    input.value = "";
    input.disabled = true;
    startedAt = 0;
    letters.forEach((letter) => letter.classList.remove("is-correct", "is-incorrect", "is-current"));
    letters[0].classList.add("is-current");
    target.querySelector(".type-feedback").textContent = "Correct characters drive your WPM. Accuracy matters.";
    clock.reset();
    api.setScore(0);
  }

  clock = createCountdown(api, 30, () => finish(false, "Time. Your best words-per-minute score has been saved."));
  reset();
  return {
    reset,
    start() {
      active = true;
      paused = false;
      startedAt = performance.now();
      input.disabled = false;
      input.focus();
      clock.start();
    },
    pause() {
      paused = true;
      input.disabled = true;
      clock.stop();
    },
    resume() {
      paused = false;
      input.disabled = false;
      input.focus();
      clock.start();
    },
    destroy() {
      active = false;
      clock.stop();
    },
  };
}

function createNumberNinja(target, api) {
  target.innerHTML = '<div class="number-game"><p class="game-overline">MEMORY SEQUENCE</p><div class="number-sequence" aria-live="polite">Ready</div><form class="number-answer" hidden><label for="number-answer-input">Enter the sequence</label><div><input id="number-answer-input" type="text" inputmode="numeric" pattern="[0-9]*" autocomplete="off" aria-label="Number sequence"><button class="button button-primary" type="submit">CHECK</button></div></form><p class="board-instruction">Three lives · each correct round adds a digit.</p></div>';
  const display = target.querySelector(".number-sequence");
  const form = target.querySelector(".number-answer");
  const input = target.querySelector("#number-answer-input");
  let active = false;
  let level = 1;
  let lives = 3;
  let sequence = "";
  let revealTimer;

  function finish(success, message) {
    active = false;
    clearTimeout(revealTimer);
    if (success) api.recordBest(level - 1);
    api.finish(message, success);
  }

  function showRound() {
    if (!active) return;
    sequence = Array.from({ length: Math.min(level + 2, 14) }, () => Math.floor(Math.random() * 10)).join("");
    display.textContent = sequence;
    form.hidden = true;
    input.value = "";
    api.setMessage(`Level ${level}: remember every digit.`);
    revealTimer = setTimeout(() => {
      if (!active) return;
      display.textContent = "• ".repeat(sequence.length).trim();
      form.hidden = false;
      input.focus();
    }, Math.min(1250 + sequence.length * 80, 2600));
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!active || form.hidden) return;
    if (input.value === sequence) {
      api.play("success");
      level += 1;
      api.setScore(level - 1);
      api.setTime(`${lives} lives`);
      api.recordBest(level - 1);
      api.setMessage("Clean recall. The next sequence is longer.");
      revealTimer = setTimeout(showRound, 450);
      return;
    }
    lives -= 1;
    api.play("miss");
    api.setTime(`${lives} ${lives === 1 ? "life" : "lives"}`);
    if (lives <= 0) {
      finish(false, `Out of lives. You reached level ${level}.`);
      return;
    }
    display.textContent = "Try again";
    api.setMessage(`Not quite. ${lives} ${lives === 1 ? "life" : "lives"} remain.`);
    revealTimer = setTimeout(showRound, 650);
  });

  function reset() {
    active = false;
    clearTimeout(revealTimer);
    level = 1;
    lives = 3;
    sequence = "";
    display.textContent = "Ready";
    form.hidden = true;
    input.value = "";
    api.setScore(0);
    api.setTime("3 lives");
  }

  reset();
  return {
    reset,
    start() {
      active = true;
      showRound();
    },
    pause() {},
    resume() {},
    destroy() {
      active = false;
      clearTimeout(revealTimer);
    },
  };
}

function createSequenceSync(target, api) {
  target.innerHTML = '<div class="sequence-game"><p class="game-overline">WATCH · REMEMBER · REPEAT</p><div class="sequence-pads" role="group" aria-label="Sequence pads"><button type="button" data-pad="0" aria-label="Top left pad"></button><button type="button" data-pad="1" aria-label="Top right pad"></button><button type="button" data-pad="2" aria-label="Bottom left pad"></button><button type="button" data-pad="3" aria-label="Bottom right pad"></button></div><p class="board-instruction">Use the four pads or press keys 1–4.</p></div>';
  const pads = [...target.querySelectorAll("[data-pad]")];
  let active = false;
  let locked = true;
  let level = 1;
  let lives = 3;
  let sequence = [];
  let inputIndex = 0;
  const timers = new Set();

  function later(callback, delay) {
    const timer = setTimeout(() => {
      timers.delete(timer);
      callback();
    }, delay);
    timers.add(timer);
  }

  function clearTimers() {
    timers.forEach(clearTimeout);
    timers.clear();
  }

  function playSequence() {
    if (!active) return;
    locked = true;
    inputIndex = 0;
    api.setMessage(`Level ${level}: watch the sequence.`);
    sequence.forEach((padIndex, index) => {
      later(() => {
        if (!active) return;
        pads[padIndex].classList.add("is-lit");
        api.play("sequence", padIndex);
        later(() => pads[padIndex].classList.remove("is-lit"), 210);
      }, index * 480);
    });
    later(() => {
      locked = false;
      api.setMessage(`Level ${level}: repeat the pattern.`);
    }, sequence.length * 480 + 250);
  }

  function pressPad(index) {
    if (!active || locked) return;
    if (sequence[inputIndex] !== index) {
      api.play("miss");
      locked = true;
      lives -= 1;
      api.setTime(`${lives} ${lives === 1 ? "life" : "lives"}`);
      if (lives <= 0) {
        finish(false, `Sequence lost. You reached level ${level}.`);
        return;
      }
      inputIndex = 0;
      api.setMessage(`Not that pad. ${lives} lives left; watch again.`);
      later(playSequence, 650);
      return;
    }
    api.play("game", index);
    inputIndex += 1;
    if (inputIndex === sequence.length) {
      locked = true;
      level += 1;
      api.setScore(level - 1);
      api.recordBest(level - 1);
      if (level > 12) {
        finish(true, "Full sequence cleared. Excellent pattern recall.");
        return;
      }
      sequence.push(Math.floor(Math.random() * pads.length));
      later(playSequence, 520);
    }
  }

  pads.forEach((pad) => pad.addEventListener("click", () => pressPad(Number(pad.dataset.pad))));
  function onKeyDown(event) {
    if (!/^[1-4]$/.test(event.key) || !dialog.open) return;
    event.preventDefault();
    pressPad(Number(event.key) - 1);
  }
  window.addEventListener("keydown", onKeyDown);

  function finish(success, message) {
    active = false;
    locked = true;
    clearTimers();
    if (success) api.recordBest(level - 1);
    api.finish(message, success);
  }

  function reset() {
    active = false;
    locked = true;
    clearTimers();
    level = 1;
    lives = 3;
    sequence = [];
    inputIndex = 0;
    pads.forEach((pad) => pad.classList.remove("is-lit"));
    api.setScore(0);
    api.setTime("3 lives");
  }

  reset();
  return {
    reset,
    start() {
      active = true;
      sequence = [Math.floor(Math.random() * pads.length), Math.floor(Math.random() * pads.length)];
      playSequence();
    },
    pause() {},
    resume() {},
    destroy() {
      active = false;
      clearTimers();
      window.removeEventListener("keydown", onKeyDown);
    },
  };
}

function createMazeRunner(target, api) {
  const size = 9;
  let cells = [];
  let position = 0;
  let moves = 0;
  let active = false;
  let paused = false;
  let stopwatch;

  function generateMaze() {
    cells = Array.from({ length: size * size }, () => ({ walls: { N: true, E: true, S: true, W: true }, visited: false }));
    const stack = [0];
    cells[0].visited = true;
    while (stack.length) {
      const current = stack[stack.length - 1];
      const x = current % size;
      const y = Math.floor(current / size);
      const neighbors = [
        { x, y: y - 1, wall: "N", opposite: "S" },
        { x: x + 1, y, wall: "E", opposite: "W" },
        { x, y: y + 1, wall: "S", opposite: "N" },
        { x: x - 1, y, wall: "W", opposite: "E" },
      ].filter((next) => next.x >= 0 && next.x < size && next.y >= 0 && next.y < size && !cells[next.y * size + next.x].visited);
      if (!neighbors.length) {
        stack.pop();
        continue;
      }
      const next = neighbors[Math.floor(Math.random() * neighbors.length)];
      const nextIndex = next.y * size + next.x;
      cells[current].walls[next.wall] = false;
      cells[nextIndex].walls[next.opposite] = false;
      cells[nextIndex].visited = true;
      stack.push(nextIndex);
    }
  }

  function render() {
    target.innerHTML = `<div class="maze-board" role="grid" aria-label="Random maze">${cells.map((cell, index) => `<div class="maze-cell" data-north="${Number(cell.walls.N)}" data-east="${Number(cell.walls.E)}" data-south="${Number(cell.walls.S)}" data-west="${Number(cell.walls.W)}" role="gridcell" aria-label="${index === position ? "Player" : index === cells.length - 1 ? "Exit" : "Path"}"><span>${index === position ? "●" : index === cells.length - 1 ? "E" : ""}</span></div>`).join("")}</div><div class="maze-pad" role="group" aria-label="Maze movement"><button type="button" data-maze-direction="N" aria-label="Move up">↑</button><div><button type="button" data-maze-direction="W" aria-label="Move left">←</button><button type="button" data-maze-direction="S" aria-label="Move down">↓</button><button type="button" data-maze-direction="E" aria-label="Move right">→</button></div></div>`;
  }

  function finish() {
    active = false;
    stopwatch.stop();
    api.recordBest(stopwatch.seconds);
    api.finish(`Exit found in ${formatClock(stopwatch.seconds)} and ${moves} moves.`, true);
  }

  function move(direction) {
    if (!active || paused) return;
    const cell = cells[position];
    if (cell.walls[direction]) return;
    position += direction === "N" ? -size : direction === "S" ? size : direction === "E" ? 1 : -1;
    moves += 1;
    api.play("game");
    api.setScore(moves);
    render();
    if (position === cells.length - 1) finish();
  }

  target.addEventListener("click", (event) => {
    const control = event.target.closest("[data-maze-direction]");
    if (control) move(control.dataset.mazeDirection);
  });
  function onKeyDown(event) {
    if (!active || !dialog.open || event.target.matches("input, textarea")) return;
    const directions = { ArrowUp: "N", w: "N", ArrowRight: "E", d: "E", ArrowDown: "S", s: "S", ArrowLeft: "W", a: "W" };
    const direction = directions[event.key] || directions[event.key.toLowerCase()];
    if (!direction) return;
    event.preventDefault();
    move(direction);
  }
  window.addEventListener("keydown", onKeyDown);

  function reset() {
    active = false;
    paused = false;
    position = 0;
    moves = 0;
    stopwatch.reset();
    generateMaze();
    render();
    api.setScore(0);
  }

  stopwatch = createStopwatch(api);
  reset();
  return {
    reset,
    start() {
      active = true;
      stopwatch.start();
      api.setMessage("Find the exit in the lower-right corner.");
    },
    pause() {
      paused = true;
      stopwatch.stop();
    },
    resume() {
      paused = false;
      stopwatch.start();
    },
    destroy() {
      active = false;
      stopwatch.stop();
      window.removeEventListener("keydown", onKeyDown);
    },
  };
}

function createPixelPop(target, api) {
  target.innerHTML = `<div class="pixel-game"><div class="pixel-grid" role="group" aria-label="Nine pixel targets">${Array.from({ length: 9 }, (_, index) => `<button type="button" class="pixel-cell" data-index="${index}" aria-label="Pixel ${index + 1}"></button>`).join("")}</div><p class="board-instruction">Bright tile = target · outlined tile = decoy · three misses end the run.</p></div>`;
  const cells = [...target.querySelectorAll(".pixel-cell")];
  let targetIndex = -1;
  let decoys = new Set();
  let lives = 3;
  let points = 0;
  let active = false;
  let paused = false;
  let clock;

  function showTargets() {
    targetIndex = Math.floor(Math.random() * cells.length);
    decoys = new Set();
    while (decoys.size < 2) {
      const index = Math.floor(Math.random() * cells.length);
      if (index !== targetIndex) decoys.add(index);
    }
    cells.forEach((cell, index) => {
      cell.classList.toggle("is-target", index === targetIndex);
      cell.classList.toggle("is-decoy", decoys.has(index));
    });
  }

  function finish(success, message) {
    active = false;
    clock.stop();
    api.recordBest(points);
    api.finish(message, success);
  }

  target.addEventListener("click", (event) => {
    const cell = event.target.closest(".pixel-cell");
    if (!cell || !active || paused) return;
    const index = Number(cell.dataset.index);
    if (index === targetIndex) {
      points += 1;
      api.setScore(points);
      api.play("success");
      showTargets();
      return;
    }
    if (decoys.has(index)) {
      lives -= 1;
      api.play("miss");
      api.setMessage(`${lives} ${lives === 1 ? "life" : "lives"} left. Find the bright target.`);
      if (lives <= 0) {
        finish(false, `No lives left. You popped ${points} targets.`);
        return;
      }
      showTargets();
    }
  });

  clock = createCountdown(api, 30, () => finish(true, `Time. You popped ${points} targets.`));
  function reset() {
    active = false;
    paused = false;
    lives = 3;
    points = 0;
    clock.reset();
    api.setScore(0);
    api.setMessage("Tap the bright target; skip the decoys.");
    showTargets();
  }

  reset();
  return {
    reset,
    start() {
      active = true;
      clock.start();
    },
    pause() {
      paused = true;
      clock.stop();
    },
    resume() {
      paused = false;
      clock.start();
    },
    destroy() {
      active = false;
      clock.stop();
    },
  };
}

function createMergeLab(target, api) {
  target.innerHTML = `<div class="merge-game"><div class="merge-grid" role="grid" aria-label="2048 puzzle board" tabindex="0"></div><p class="board-instruction">Arrow keys, WASD, or swipe · merge equal values to reach 2048.</p></div>`;
  const gridElement = target.querySelector(".merge-grid");
  let grid = Array(16).fill(0);
  let score = 0;
  let moves = 0;
  let active = false;
  let paused = false;
  let pointerStart;

  function render() {
    gridElement.innerHTML = grid.map((value, index) => `<div class="merge-tile${value ? " has-value" : ""}" data-value="${value}" role="gridcell" aria-label="${value || "Empty"}">${value || ""}</div>`).join("");
  }

  function spawnTile() {
    const empty = grid.map((value, index) => value === 0 ? index : -1).filter((index) => index >= 0);
    if (!empty.length) return;
    const index = empty[Math.floor(Math.random() * empty.length)];
    grid[index] = Math.random() < 0.9 ? 2 : 4;
  }

  function canMove() {
    if (grid.includes(0)) return true;
    for (let row = 0; row < 4; row += 1) {
      for (let column = 0; column < 4; column += 1) {
        const index = row * 4 + column;
        if (column < 3 && grid[index] === grid[index + 1]) return true;
        if (row < 3 && grid[index] === grid[index + 4]) return true;
      }
    }
    return false;
  }

  function finish(success, message) {
    active = false;
    api.recordBest(score);
    api.finish(message, success);
  }

  function slide(direction) {
    if (!active || paused) return;
    const before = grid.join(",");
    for (let line = 0; line < 4; line += 1) {
      const indices = Array.from({ length: 4 }, (_, offset) => {
        if (direction === "left") return line * 4 + offset;
        if (direction === "right") return line * 4 + (3 - offset);
        if (direction === "up") return offset * 4 + line;
        return (3 - offset) * 4 + line;
      });
      const values = indices.map((index) => grid[index]).filter(Boolean);
      const merged = [];
      for (let index = 0; index < values.length; index += 1) {
        if (values[index] === values[index + 1]) {
          merged.push(values[index] * 2);
          score += values[index] * 2;
          index += 1;
        } else {
          merged.push(values[index]);
        }
      }
      while (merged.length < 4) merged.push(0);
      indices.forEach((index, offset) => { grid[index] = merged[offset]; });
    }
    if (before === grid.join(",")) return;
    moves += 1;
    spawnTile();
    render();
    api.setScore(score);
    api.setTime(`${moves} moves`);
    api.play("game");
    if (grid.some((value) => value >= 2048)) {
      finish(true, `2048 reached. Final score: ${score.toLocaleString()}.`);
    } else if (!canMove()) {
      finish(false, `Board locked. Final score: ${score.toLocaleString()}.`);
    }
  }

  function onKeyDown(event) {
    if (!dialog.open || !active || event.target.matches("input, textarea")) return;
    const directions = { ArrowLeft: "left", a: "left", ArrowRight: "right", d: "right", ArrowUp: "up", w: "up", ArrowDown: "down", s: "down" };
    const direction = directions[event.key] || directions[event.key.toLowerCase()];
    if (!direction) return;
    event.preventDefault();
    slide(direction);
  }
  window.addEventListener("keydown", onKeyDown);

  gridElement.addEventListener("pointerdown", (event) => {
    pointerStart = { x: event.clientX, y: event.clientY };
  });
  gridElement.addEventListener("pointerup", (event) => {
    if (!pointerStart) return;
    const dx = event.clientX - pointerStart.x;
    const dy = event.clientY - pointerStart.y;
    pointerStart = undefined;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 22) return;
    slide(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up"));
  });

  function reset() {
    grid = Array(16).fill(0);
    score = 0;
    moves = 0;
    active = false;
    paused = false;
    spawnTile();
    spawnTile();
    render();
    api.setScore(0);
    api.setTime("0 moves");
  }

  reset();
  return {
    reset,
    start() {
      active = true;
      gridElement.focus();
    },
    pause() {
      paused = true;
    },
    resume() {
      paused = false;
      gridElement.focus();
    },
    destroy() {
      active = false;
      window.removeEventListener("keydown", onKeyDown);
    },
  };
}

function createColorTrap(target, api) {
  const colors = [
    { id: "red", label: "RED", value: "#c83e49" },
    { id: "blue", label: "BLUE", value: "#397da0" },
    { id: "amber", label: "AMBER", value: "#a77a18" },
    { id: "teal", label: "TEAL", value: "#328477" },
  ];
  target.innerHTML = '<div class="color-game"><p class="game-overline">NAME THE INK, NOT THE WORD</p><div class="color-word" aria-live="polite"></div><div class="color-choices" role="group" aria-label="Choose the ink color"></div><p class="board-instruction">Three misses end the run.</p></div>';
  const word = target.querySelector(".color-word");
  const choices = target.querySelector(".color-choices");
  let ink;
  let points = 0;
  let lives = 3;
  let active = false;
  let paused = false;
  let clock;

  function nextPrompt() {
    const label = colors[Math.floor(Math.random() * colors.length)];
    ink = colors.filter((color) => color.id !== label.id)[Math.floor(Math.random() * (colors.length - 1))];
    word.textContent = label.label;
    word.style.color = ink.value;
    choices.innerHTML = shuffle(colors).map((color) => `<button class="color-choice" type="button" data-color="${color.id}">${color.label}</button>`).join("");
  }

  function finish(success, message) {
    active = false;
    clock.stop();
    api.recordBest(points);
    api.finish(message, success);
  }

  choices.addEventListener("click", (event) => {
    const choice = event.target.closest("[data-color]");
    if (!choice || !active || paused) return;
    if (choice.dataset.color === ink.id) {
      points += 1;
      api.setScore(points);
      api.play("success");
      nextPrompt();
      return;
    }
    lives -= 1;
    api.play("miss");
    api.setMessage(`${lives} ${lives === 1 ? "life" : "lives"} left. Read the ink, not the word.`);
    if (lives <= 0) {
      finish(false, `Focus slipped. You scored ${points}.`);
      return;
    }
    nextPrompt();
  });

  clock = createCountdown(api, 30, () => finish(true, `Time. You scored ${points} correct answers.`));
  function reset() {
    active = false;
    paused = false;
    points = 0;
    lives = 3;
    clock.reset();
    api.setScore(0);
    api.setMessage("Which color is the word printed in?");
    nextPrompt();
  }

  reset();
  return {
    reset,
    start() {
      active = true;
      clock.start();
    },
    pause() {
      paused = true;
      clock.stop();
    },
    resume() {
      paused = false;
      clock.start();
    },
    destroy() {
      active = false;
      clock.stop();
    },
  };
}

function createOrbitEscape(target, api) {
  target.innerHTML = '<div class="orbit-game"><canvas class="orbit-canvas" width="480" height="270" aria-label="Space debris avoidance game"></canvas><div class="orbit-touch-controls" role="group" aria-label="Ship movement"><button type="button" data-orbit-direction="-1" aria-label="Move ship left">←</button><span>MOVE</span><button type="button" data-orbit-direction="1" aria-label="Move ship right">→</button></div><p class="board-instruction">Survive 35 seconds · arrows, A/D, drag, or touch controls.</p></div>';
  const canvas = target.querySelector(".orbit-canvas");
  const context = canvas.getContext("2d");
  const controls = [...target.querySelectorAll("[data-orbit-direction]")];
  const keys = new Set();
  const width = canvas.width;
  const height = canvas.height;
  let playerX = width / 2;
  let targetX = playerX;
  let obstacles = [];
  let active = false;
  let paused = false;
  let frameId;
  let lastFrame = 0;
  let elapsed = 0;
  let spawnElapsed = 0;
  let displayedSeconds = -1;

  function draw() {
    context.clearRect(0, 0, width, height);
    context.fillStyle = "#10171b";
    context.fillRect(0, 0, width, height);
    context.fillStyle = "rgba(201, 219, 228, .42)";
    for (let index = 0; index < 24; index += 1) {
      const x = (index * 83 + 17) % width;
      const y = (index * 47 + 11) % height;
      context.fillRect(x, y, 2, 2);
    }
    context.strokeStyle = "rgba(124, 160, 173, .35)";
    context.beginPath();
    context.ellipse(playerX, height - 31, 31, 9, 0, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = "#e11d48";
    context.beginPath();
    context.moveTo(playerX, height - 48);
    context.lineTo(playerX - 9, height - 24);
    context.lineTo(playerX + 9, height - 24);
    context.closePath();
    context.fill();
    obstacles.forEach((obstacle) => {
      context.fillStyle = "rgba(231, 236, 235, .82)";
      context.beginPath();
      context.arc(obstacle.x, obstacle.y, obstacle.radius, 0, Math.PI * 2);
      context.fill();
    });
  }

  function finish(success) {
    active = false;
    cancelAnimationFrame(frameId);
    const seconds = Math.floor(elapsed / 1000);
    api.setScore(seconds);
    api.recordBest(seconds);
    api.finish(success ? "Orbit cleared. Your ship made it through the field." : `Ship lost after ${seconds} seconds. Try a different line.`, success);
  }

  function frame(timestamp) {
    if (!active || paused) return;
    const delta = Math.min(timestamp - (lastFrame || timestamp), 40);
    lastFrame = timestamp;
    elapsed += delta;
    spawnElapsed += delta;
    const seconds = Math.floor(elapsed / 1000);
    if (seconds !== displayedSeconds) {
      displayedSeconds = seconds;
      api.setScore(seconds);
      api.setTime(`${35 - seconds}s`);
    }
    const direction = Number(keys.has("right")) - Number(keys.has("left"));
    if (direction) targetX += direction * delta * 0.28;
    targetX = Math.max(12, Math.min(width - 12, targetX));
    playerX += (targetX - playerX) * Math.min(delta * 0.012, 1);

    const spawnEvery = Math.max(280, 680 - seconds * 9);
    if (spawnElapsed >= spawnEvery) {
      spawnElapsed = 0;
      obstacles.push({ x: 18 + Math.random() * (width - 36), y: -16, radius: 5 + Math.random() * 7, speed: 75 + seconds * 4 + Math.random() * 28 });
    }
    obstacles.forEach((obstacle) => { obstacle.y += obstacle.speed * delta / 1000; });
    obstacles = obstacles.filter((obstacle) => obstacle.y < height + obstacle.radius);
    draw();

    if (obstacles.some((obstacle) => Math.hypot(obstacle.x - playerX, obstacle.y - (height - 35)) < obstacle.radius + 9)) {
      finish(false);
      return;
    }
    if (elapsed >= 35000) {
      finish(true);
      return;
    }
    frameId = requestAnimationFrame(frame);
  }

  function onKeyDown(event) {
    if (!dialog.open || !active || event.target.matches("input, textarea")) return;
    if (["ArrowLeft", "ArrowRight", "a", "A", "d", "D"].includes(event.key)) event.preventDefault();
    if (event.key === "ArrowLeft" || event.key.toLowerCase() === "a") keys.add("left");
    if (event.key === "ArrowRight" || event.key.toLowerCase() === "d") keys.add("right");
  }
  function onKeyUp(event) {
    if (event.key === "ArrowLeft" || event.key.toLowerCase() === "a") keys.delete("left");
    if (event.key === "ArrowRight" || event.key.toLowerCase() === "d") keys.delete("right");
  }
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);

  canvas.addEventListener("pointerdown", (event) => {
    const bounds = canvas.getBoundingClientRect();
    targetX = ((event.clientX - bounds.left) / bounds.width) * width;
  });
  canvas.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse" || event.buttons) {
      const bounds = canvas.getBoundingClientRect();
      targetX = ((event.clientX - bounds.left) / bounds.width) * width;
    }
  });
  controls.forEach((button) => {
    const direction = Number(button.dataset.orbitDirection) < 0 ? "left" : "right";
    button.addEventListener("pointerdown", (event) => {
      keys.add(direction);
    });
    ["pointerup", "pointercancel", "pointerleave"].forEach((type) => button.addEventListener(type, () => keys.delete(direction)));
    button.addEventListener("click", () => api.play("game"));
  });

  function reset() {
    active = false;
    paused = false;
    cancelAnimationFrame(frameId);
    keys.clear();
    elapsed = 0;
    spawnElapsed = 0;
    displayedSeconds = -1;
    lastFrame = 0;
    playerX = width / 2;
    targetX = playerX;
    obstacles = [];
    api.setScore(0);
    api.setTime("35s");
    draw();
  }

  reset();
  return {
    reset,
    start() {
      active = true;
      paused = false;
      lastFrame = 0;
      frameId = requestAnimationFrame(frame);
    },
    pause() {
      paused = true;
      cancelAnimationFrame(frameId);
      keys.clear();
    },
    resume() {
      paused = false;
      lastFrame = 0;
      frameId = requestAnimationFrame(frame);
    },
    destroy() {
      active = false;
      cancelAnimationFrame(frameId);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    },
  };
}
