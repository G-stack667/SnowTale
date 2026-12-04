import { SnowField } from "./snow/flakes.js";
import { BuddyScene } from "./scene/buddies.js";
import { GarlandScene, PlowScene, ReindeerScene } from "./scene/decorations.js";
import { SnowballScene } from "./scene/balls.js";

const canvas = document.querySelector("#snow-canvas");
const panel = document.querySelector("#settings-panel");
const showPanel = document.querySelector("#show-panel");
const pauseBtn = document.querySelector("#pause-btn");
const hidePanel = document.querySelector("#hide-panel");

const inputs = {
  count: document.querySelector("#flake-count"),
  size: document.querySelector("#flake-size"),
  wind: document.querySelector("#wind"),
};

const values = {
  count: document.querySelector("#flake-count-value"),
  size: document.querySelector("#flake-size-value"),
  wind: document.querySelector("#wind-value"),
};

const field = new SnowField(canvas);
const buddies = new BuddyScene(window.innerWidth, window.innerHeight);
const garlands = new GarlandScene(window.innerWidth);
const plows = new PlowScene(window.innerWidth, window.innerHeight);
const reindeer = new ReindeerScene(window.innerWidth);
const balls = new SnowballScene(window.innerWidth, window.innerHeight);

function bindRange(key, input, valueLabel) {
  input.addEventListener("input", () => {
    valueLabel.textContent = input.value;
    field.setSetting(key, input.value);
  });
}

bindRange("count", inputs.count, values.count);
bindRange("size", inputs.size, values.size);
bindRange("wind", inputs.wind, values.wind);

function setPaused(paused) {
  pauseBtn.textContent = paused ? "继续下雪" : "暂停下雪";
}

pauseBtn.addEventListener("click", () => setPaused(field.togglePause()));
hidePanel.addEventListener("click", () => {
  panel.classList.add("hidden");
  showPanel.classList.remove("hidden");
});
showPanel.addEventListener("click", () => {
  panel.classList.remove("hidden");
  showPanel.classList.add("hidden");
});

function resize() {
  field.resize();
  buddies.resize(window.innerWidth, window.innerHeight);
  garlands.resize(window.innerWidth);
  plows.resize(window.innerWidth, window.innerHeight);
  reindeer.resize(window.innerWidth);
  balls.resize(window.innerWidth, window.innerHeight);
}

window.addEventListener("resize", resize);

function pointerPosition(event) {
  const rect = canvas.getBoundingClientRect();
  return { x: event.clientX - rect.left, y: event.clientY - rect.top };
}

canvas.addEventListener("pointerdown", (event) => {
  const { x, y } = pointerPosition(event);
  if (buddies.pointerDown(x, y)) return;
  if (balls.pointerDown(x, y)) return;
  balls.spawnAt(x, y);
});

canvas.addEventListener("pointermove", (event) => {
  const { x, y } = pointerPosition(event);
  buddies.pointerMove(x, y);
  balls.pointerMove(x, y);
});

window.addEventListener("pointerup", () => {
  buddies.pointerUp();
  balls.pointerUp();
});

try {
  const { listen } = await import("@tauri-apps/api/event");
  await listen("toggle-pause", () => setPaused(field.togglePause()));
} catch {
  // Running in a plain browser for preview; Tauri event bridge is unavailable.
}

function render(delta, time) {
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

  garlands.draw(ctx, time);
  buddies.update(delta, time);
  buddies.draw(ctx);

  balls.update(delta);
  balls.draw(ctx);

  plows.maybeSweep(time);
  plows.update(delta);
  plows.draw(ctx);

  reindeer.maybeFly(time);
  reindeer.update(delta);
  reindeer.draw(ctx);
}

function frame(previous = performance.now()) {
  const now = performance.now();
  const delta = Math.min(50, now - previous);
  render(delta, now / 1000);
  field.update(delta);
  field.draw();
  requestAnimationFrame(() => frame(now));
}

frame();
