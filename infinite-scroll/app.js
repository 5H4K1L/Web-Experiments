"use strict";

// Infinite scroll: procedurally generated cards, loaded in batches
// when a sentinel element approaches the viewport.

const feed = document.getElementById("feed");
const sentinel = document.getElementById("sentinel");
const statusEl = document.getElementById("status");
const progress = document.getElementById("progress");
const toTop = document.getElementById("toTop");

const els = {
  count: document.getElementById("stCount"),
  batches: document.getElementById("stBatches"),
  scroll: document.getElementById("stScroll"),
  state: document.getElementById("stState"),
  batchSize: document.getElementById("batchSize"),
  trim: document.getElementById("trimToggle"),
  pause: document.getElementById("pauseBtn"),
};

const KEEP_LAST = 60;         // DOM cap when trimming is on
const LOAD_DELAY_MS = 650;    // fake network delay, so skeletons are visible

const OPENERS = ["Quiet", "Loud", "Small", "Restless", "Patient", "Curious",
  "Midnight", "Paper", "Copper", "Velvet", "Static", "Drifting"];
const SUBJECTS = ["routers", "signals", "gardens", "circuits", "harbours",
  "notebooks", "antennas", "workshops", "lighthouses", "meadows", "servers", "kites"];
const ENDINGS = ["at dawn", "after rain", "on a slow network", "in low light",
  "between packets", "under a tin roof", "at the edge of town", "in standby mode",
  "on channel six", "before the kettle boils"];
const SENTENCES = [
  "Nobody planned this one; it just kept loading until it felt like a place.",
  "Somewhere between the third and fourth scroll, the pattern starts to make sense.",
  "Built from spare parts and a stubborn idea that refused to stay small.",
  "The trick is not loading more — it is loading exactly before you notice.",
  "Every card here was invented a moment ago, and none of them will repeat exactly.",
  "Keep going. The bottom of this page is a rumour.",
  "A tiny machine for turning scrolling into weather.",
  "If you reach the end, the experiment has failed beautifully.",
];
const TAG_POOL = ["canvas", "css", "dom", "events", "grid", "observer",
  "procedural", "scroll", "skeleton", "vanilla-js", "viewport", "widgets"];

// Small seeded RNG so each card's art is stable for its number.
function rng(seed) {
  let s = seed * 2654435761 % 4294967296;
  return function () {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

function pick(rand, list) {
  return list[Math.floor(rand() * list.length)];
}

function makeCard(n) {
  const rand = rng(n + 1);
  const hueA = Math.floor(rand() * 360);
  const hueB = (hueA + 60 + Math.floor(rand() * 120)) % 360;
  const angle = Math.floor(rand() * 360);
  const rings = 24 + Math.floor(rand() * 40);

  const title = pick(rand, OPENERS) + " " + pick(rand, SUBJECTS) + " " + pick(rand, ENDINGS);
  const body = pick(rand, SENTENCES) + " " + pick(rand, SENTENCES);
  const tags = [...new Set([pick(rand, TAG_POOL), pick(rand, TAG_POOL), pick(rand, TAG_POOL)])];

  const article = document.createElement("article");
  article.className = "post";
  article.innerHTML =
    '<div class="art" aria-hidden="true">' +
      '<span class="num">#' + n + "</span>" +
    "</div>" +
    '<div class="body">' +
      "<h2></h2><p></p>" +
      '<div class="tags">' + tags.map((t) => '<span class="tag">' + t + "</span>").join("") + "</div>" +
    "</div>";
  // textContent for generated copy — no HTML injection surprises.
  article.querySelector("h2").textContent = title;
  article.querySelector("p").textContent = body;
  article.querySelector(".art").style.background =
    "repeating-radial-gradient(circle at " + (20 + rand() * 60) + "% " + (20 + rand() * 60) +
      "%, rgba(255,255,255,.10) 0 2px, transparent 2px " + rings + "px)," +
    "linear-gradient(" + angle + "deg, hsl(" + hueA + " 65% 32%), hsl(" + hueB + " 70% 18%))";
  return article;
}

function makeSkeleton() {
  const div = document.createElement("div");
  div.className = "skeleton";
  div.setAttribute("aria-hidden", "true");
  div.innerHTML =
    '<div class="art shimmer"></div>' +
    '<div class="lines">' +
      '<div class="line shimmer" style="width:72%"></div>' +
      '<div class="line shimmer" style="width:94%"></div>' +
      '<div class="line shimmer" style="width:58%"></div>' +
    "</div>";
  return div;
}

let loaded = 0;
let batches = 0;
let loading = false;
let paused = false;

function setState(text) {
  els.state.textContent = text;
}

function loadBatch() {
  if (loading || paused) return;
  loading = true;
  setState("loading…");
  statusEl.innerHTML = '<div class="spinner" aria-hidden="true"></div>Loading more…';

  const size = Number(els.batchSize.value) || 9;
  const skeletons = [];
  for (let i = 0; i < size; i++) {
    const sk = makeSkeleton();
    skeletons.push(sk);
    feed.appendChild(sk);
  }

  setTimeout(() => {
    for (const sk of skeletons) {
      loaded += 1;
      sk.replaceWith(makeCard(loaded));
    }
    batches += 1;
    loading = false;

    if (els.trim.checked) {
      while (feed.children.length > KEEP_LAST) feed.firstElementChild.remove();
    }

    els.count.textContent = String(loaded);
    els.batches.textContent = String(batches);
    setState(paused ? "paused" : "watching");
    statusEl.textContent = paused
      ? "Paused — resume to keep loading."
      : loaded + " cards so far. Keep scrolling ↓";

    // If the sentinel is still on screen (tall viewport, small batch),
    // load again instead of waiting for a scroll that may never come.
    const rect = sentinel.getBoundingClientRect();
    if (!paused && rect.top < window.innerHeight + 400) loadBatch();
  }, LOAD_DELAY_MS);
}

const observer = new IntersectionObserver((entries) => {
  if (entries.some((e) => e.isIntersecting)) loadBatch();
}, { rootMargin: "400px 0px" });
observer.observe(sentinel);

els.pause.addEventListener("click", () => {
  paused = !paused;
  els.pause.textContent = paused ? "Resume loading" : "Pause loading";
  if (paused) {
    observer.unobserve(sentinel);
    setState("paused");
    statusEl.textContent = "Paused — resume to keep loading.";
  } else {
    observer.observe(sentinel);
    setState("watching");
    loadBatch();
  }
});

els.trim.addEventListener("change", () => {
  if (els.trim.checked) {
    while (feed.children.length > KEEP_LAST) feed.firstElementChild.remove();
  }
});

// Scroll progress bar + counter + back-to-top, throttled by rAF.
let ticking = false;
window.addEventListener("scroll", () => {
  if (ticking) return;
  ticking = true;
  requestAnimationFrame(() => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const y = window.scrollY;
    progress.style.width = (max > 0 ? (y / max) * 100 : 0) + "%";
    els.scroll.innerHTML = Math.round(y).toLocaleString("en-US") + " <small>px</small>";
    toTop.classList.toggle("show", y > 900);
    ticking = false;
  });
}, { passive: true });

toTop.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));

// First batch right away; the observer handles the rest.
loadBatch();
