"use strict";

// Mouse tracking: fading trail + dwell heatmap + click rings.
// Two stacked canvases so the heatmap can sit under the trail.

const stage = document.getElementById("stage");
const heatCanvas = document.getElementById("heat");
const drawCanvas = document.getElementById("draw");
const hint = document.getElementById("hint");
const heatCtx = heatCanvas.getContext("2d");
const ctx = drawCanvas.getContext("2d");

const els = {
  pos: document.getElementById("stPos"),
  speed: document.getElementById("stSpeed"),
  dist: document.getElementById("stDist"),
  clicks: document.getElementById("stClicks"),
  idle: document.getElementById("stIdle"),
  pause: document.getElementById("pauseBtn"),
  clear: document.getElementById("clearBtn"),
  export: document.getElementById("exportBtn"),
};

const CELL = 28;              // heatmap cell size in CSS pixels
const TRAIL_MS = 1400;        // how long a trail point stays visible
const MAX_POINTS = 4000;      // keep the export (and memory) sane

let mode = "trail";           // trail | heatmap | both
let paused = false;
let width = 0, height = 0, dpr = 1;

let points = [];              // {x, y, t} — the recent trail
let allPoints = [];           // everything, for export (capped)
let clicks = [];              // {x, y, t}
let rings = [];               // animated click rings {x, y, t}
let grid = new Map();         // "cx,cy" -> dwell weight
let gridMax = 1;

let last = null;              // last pointer sample {x, y, t}
let distance = 0;
let speed = 0;
let lastMoveAt = performance.now();
let startedAt = Date.now();

function resize() {
  const rect = stage.getBoundingClientRect();
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  width = rect.width;
  height = rect.height;
  for (const c of [heatCanvas, drawCanvas]) {
    c.width = Math.round(width * dpr);
    c.height = Math.round(height * dpr);
  }
  drawHeatmap();
}

function toLocal(event) {
  const rect = stage.getBoundingClientRect();
  return {
    x: Math.min(Math.max(event.clientX - rect.left, 0), rect.width),
    y: Math.min(Math.max(event.clientY - rect.top, 0), rect.height),
  };
}

function bumpGrid(x, y, weight) {
  const key = Math.floor(x / CELL) + "," + Math.floor(y / CELL);
  const value = (grid.get(key) || 0) + weight;
  grid.set(key, value);
  if (value > gridMax) gridMax = value;
}

function onMove(event) {
  if (paused) return;
  const now = performance.now();
  const { x, y } = toLocal(event);
  hint.classList.add("gone");

  if (last) {
    const dx = x - last.x, dy = y - last.y;
    const step = Math.hypot(dx, dy);
    const dt = Math.max(now - last.t, 1);
    distance += step;
    // Smooth the speed so the number does not jitter.
    speed = speed * 0.75 + (step / dt * 1000) * 0.25;
    // Dwell: slow movement means the cursor is "spending time" here.
    bumpGrid(x, y, step < 4 ? 2.2 : 0.7);
  } else {
    bumpGrid(x, y, 1);
  }

  last = { x, y, t: now };
  lastMoveAt = now;
  points.push(last);
  if (allPoints.length < MAX_POINTS) {
    allPoints.push({ x: Math.round(x), y: Math.round(y), t: Math.round(now) });
  }
  els.pos.textContent = Math.round(x) + ", " + Math.round(y);
}

function onDown(event) {
  if (paused) return;
  const { x, y } = toLocal(event);
  const now = performance.now();
  clicks.push({ x: Math.round(x), y: Math.round(y), t: Math.round(now) });
  rings.push({ x, y, t: now });
  bumpGrid(x, y, 6);
  els.clicks.textContent = String(clicks.length);
}

function heatColor(ratio) {
  // lime -> yellow -> orange -> red, alpha grows with density
  const hue = 78 - ratio * 78;                 // 78 (lime) down to 0 (red)
  const alpha = 0.08 + ratio * 0.62;
  return "hsla(" + hue + ", 92%, 55%, " + alpha + ")";
}

function drawHeatmap() {
  heatCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  heatCtx.clearRect(0, 0, width, height);
  if (mode === "trail") return;
  for (const [key, value] of grid) {
    const [cx, cy] = key.split(",").map(Number);
    heatCtx.fillStyle = heatColor(Math.min(value / gridMax, 1));
    heatCtx.fillRect(cx * CELL, cy * CELL, CELL, CELL);
  }
}

function draw(now) {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  // Drop expired trail points.
  while (points.length && now - points[0].t > TRAIL_MS) points.shift();

  if (mode !== "heatmap" && points.length > 1) {
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i];
      const age = 1 - (now - b.t) / TRAIL_MS;   // 1 = fresh, 0 = gone
      ctx.strokeStyle = "rgba(200, 236, 46, " + (age * 0.9).toFixed(3) + ")";
      ctx.lineWidth = 1 + age * 3.5;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
  }

  // Cursor dot + crosshair.
  if (last && now - lastMoveAt < 4000) {
    ctx.strokeStyle = "rgba(200, 236, 46, .35)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(last.x, 0); ctx.lineTo(last.x, height);
    ctx.moveTo(0, last.y); ctx.lineTo(width, last.y);
    ctx.stroke();
    ctx.fillStyle = "#c8ec2e";
    ctx.beginPath();
    ctx.arc(last.x, last.y, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Click rings expand and fade.
  rings = rings.filter((r) => now - r.t < 650);
  for (const r of rings) {
    const p = (now - r.t) / 650;
    ctx.strokeStyle = "rgba(200, 236, 46, " + (1 - p).toFixed(3) + ")";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(r.x, r.y, 6 + p * 34, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Stats that change even when the mouse does not.
  const idleS = (now - lastMoveAt) / 1000;
  els.idle.innerHTML = idleS.toFixed(1) + " <small>s</small>";
  if (idleS > 0.25) speed *= 0.92;
  els.speed.innerHTML = Math.round(speed) + " <small>px/s</small>";
  els.dist.innerHTML = distance >= 10000
    ? (distance / 1000).toFixed(2) + " <small>k px</small>"
    : Math.round(distance) + " <small>px</small>";

  if (mode !== "trail") drawHeatmap();
  requestAnimationFrame(draw);
}

function clearAll() {
  points = []; allPoints = []; clicks = []; rings = [];
  grid = new Map(); gridMax = 1;
  last = null; distance = 0; speed = 0;
  startedAt = Date.now();
  els.pos.textContent = "—";
  els.clicks.textContent = "0";
  hint.classList.remove("gone");
  drawHeatmap();
}

function exportJson() {
  const data = {
    experiment: "mouse-tracking",
    startedAt: new Date(startedAt).toISOString(),
    stage: { width: Math.round(width), height: Math.round(height), cell: CELL },
    distancePx: Math.round(distance),
    clicks,
    points: allPoints,
    heatmap: Object.fromEntries(grid),
  };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "mouse-tracking.json";
  a.click();
  URL.revokeObjectURL(url);
}

stage.addEventListener("pointermove", onMove);
stage.addEventListener("pointerdown", onDown);
window.addEventListener("resize", resize);

document.querySelectorAll("[data-mode]").forEach((btn) => {
  btn.addEventListener("click", () => {
    mode = btn.dataset.mode;
    document.querySelectorAll("[data-mode]").forEach((b) =>
      b.setAttribute("aria-pressed", String(b === btn)));
    drawHeatmap();
  });
});

els.pause.addEventListener("click", () => {
  paused = !paused;
  els.pause.textContent = paused ? "Resume" : "Pause";
  if (!paused) lastMoveAt = performance.now();
});
els.clear.addEventListener("click", clearAll);
els.export.addEventListener("click", exportJson);

resize();
requestAnimationFrame(draw);
