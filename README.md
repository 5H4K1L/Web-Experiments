<div align="center">

# 🧪 Web Experiments

**Small browser ideas, built one at a time.**

![Vanilla JS](https://img.shields.io/badge/vanilla-JS-c8ec2e?style=flat-square&labelColor=0d1117)
![No build step](https://img.shields.io/badge/build-none-c8ec2e?style=flat-square&labelColor=0d1117)
![Experiments](https://img.shields.io/badge/experiments-2-c8ec2e?style=flat-square&labelColor=0d1117)

</div>

A growing shelf of tiny, self-contained web experiments. Every experiment is
plain HTML, CSS and JavaScript — no framework, no build step, no server.
Clone it, open `index.html`, and everything runs. It also works as-is on
GitHub Pages.

## Experiments

| # | Experiment | What it does | Tech |
|---|------------|--------------|------|
| 01 | [🖱️ Mouse Tracking](mouse-tracking/) | Fading cursor trail, speed / distance / idle stats, click rings, and a dwell heatmap of where your cursor spends its time. Export the session as JSON. | Canvas, Pointer Events |
| 02 | [♾️ Infinite Scroll](infinite-scroll/) | An endless feed of procedurally generated cards. Batches load ahead of the scroll position, with skeletons, pause, batch-size control and optional DOM trimming. | IntersectionObserver |

## Run it

```sh
# Option 1 — just open the file
open index.html            # macOS; on Linux: xdg-open index.html

# Option 2 — tiny local server (nicer for testing)
python3 -m http.server 8000
# then visit http://localhost:8000
```

## Layout

```
web-experiments/
├── index.html              # shelf / listing page
├── assets/
│   └── style.css           # shared dark + lime theme
├── mouse-tracking/
│   ├── index.html
│   └── app.js
└── infinite-scroll/
    ├── index.html
    └── app.js
```

## Adding a new experiment

1. Make a folder named after the idea, e.g. `gravity-dots/`.
2. Put an `index.html` (and an `app.js` if it needs one) inside.
3. Link `../assets/style.css` to inherit the theme, and add the top bar /
   footer from an existing experiment so navigation stays consistent.
4. Add a card for it on the home page and a row in the table above.

That is the whole recipe — if it runs by opening the file, it belongs here.

## Notes

- Everything runs locally in the browser; nothing is sent anywhere.
- Touch input works on both experiments.
- `prefers-reduced-motion` is respected for animations.
