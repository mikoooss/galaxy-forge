<div align="center">

# 🌌 Galaxy Forge

**Forge a living spiral galaxy of 150,000 stars in your browser.**
Push stars around with your cursor, fire shockwaves, and send your galaxy to a friend with one link.

### [✨ Try the live demo →](https://mikoooss.github.io/galaxy-forge/)

[![Galaxy Forge preview](assets/preview.jpg)](https://mikoooss.github.io/galaxy-forge/)

![three.js](https://img.shields.io/badge/three.js-r170-black?logo=three.js)
![No build step](https://img.shields.io/badge/build%20step-none-8a5cff)
![Size](https://img.shields.io/badge/source-~20%20KB-ff8a5c)
![License: MIT](https://img.shields.io/badge/license-MIT-blue)

</div>

---

## Features

- **150,000 GPU-animated stars.** Every star moves in a vertex shader, so it stays smooth even at 400k.
- **Real-ish physics look.** Inner stars orbit faster than outer ones (differential rotation), and there's a round central bulge and rare blue-white giants.
- **Cursor gravity well.** Move the mouse over the disc and stars get flung out of the way.
- **Click shockwaves.** Click anywhere on the galaxy to send a glowing ring across it.
- **Forge panel.** Change arms, spin, scatter, thickness, colours, glow and speed live.
- **6 presets and a 🎲 Random button** (or press `R`).
- **Share by link.** The whole galaxy is encoded in the URL, so 🔗 Share gives a link that opens exactly what you made.
- **📸 Screenshot to PNG** (or press `S`).
- **Zero build step.** It's plain HTML, CSS and one JS module with three.js from a CDN. Open it and it runs.

## Controls

| Action | What it does |
| --- | --- |
| Drag | Orbit the camera |
| Scroll / pinch | Zoom |
| Move the cursor | Disturb the stars |
| Click | Shockwave |
| `R` | Random galaxy |
| `S` | Save a screenshot |

## Run it locally

Browsers block ES modules from `file://`, so serve the folder with any static server:

```bash
git clone https://github.com/mikoooss/galaxy-forge.git
cd galaxy-forge
npx http-server -p 5173
# open http://localhost:5173
```

## How it works

1. **Generation** (`buildGalaxy` in `main.js`): each star gets a radius, an arm, and a spiral offset (`radius × spin`), plus power-curve jitter so stars cluster tightly along the arms. About 14% of stars form the central bulge.
2. **Animation** (the vertex shader): the CPU never moves a star. Each frame the shader rotates every star by `time × speed / radius`, pushes it away from the cursor, and lifts it when the shockwave ring passes.
3. **Look**: additive blending, soft round sprites and `UnrealBloomPass` for the glow.

## Ideas for contributions

PRs are welcome! Some ideas:

- [ ] Black hole at the core with gravitational lensing
- [ ] Two galaxies colliding
- [ ] Record a looping GIF / WebM
- [ ] Audio-reactive mode (microphone makes the arms pulse)
- [ ] VR mode via WebXR

## License

[MIT](LICENSE). Use it, remix it, put it on your portfolio.

If you liked it, a ⭐ helps other people find it.
