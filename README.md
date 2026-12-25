# Sanchai K B — Mission Log

A portfolio told as one flight through a small universe. Scroll, and a spaceship carries you past planets, a tech nebula, project moons and a constellation of achievements, ending at a space station you can chat with.

**Live:** https://sanchai-kb.vercel.app

![Preview](public/og-image.jpg)

## Features

- **Scroll-driven flight**: eight chapters, each a stop on the ship's path (about, skills, projects, internships, achievements, contact).
- **Project moons**: click a moon (or the list) to open that project's dossier.
- **Drone hunt**: eight hostile drones hide along the route. Destroy them all and something comes out of the black hole.
- **Scan mode**: hold S (or tap Scan) to read each world's part of a fictional story.
- **Bend spacetime**: press G (or tap ▦) for a grid that sinks under the planets, then click to drop stars on it and watch rocks curve around them.
- **Warp map**: press M (or tap Map) for a star chart of every chapter, and pick one to open a wormhole to it (Esc or Skip cuts the trip short). The wormhole is modelled and its clouds rendered in Blender.
- **Ship terminal**: press T and explore by typing (`help`, `projects`, `warp mars`, plus a few secrets).
- **Black-hole collapse**: click the black hole for a cinematic that swallows the universe and starts the journey again.
- **Rivet, the guide robot**: click it (or press H) for a tour. It flies to each control and world, lights it up and explains it. It also answers typed questions.
- **Station AI**: a chatbot that answers questions about the projects, skills and experience. It runs entirely in the browser and needs no API key.
- **Works everywhere**: phone, tablet and desktop layouts. If WebGL isn't available, a lightweight text version shows (force it with `?no3d`). There's also a no-JavaScript summary, and reduced motion is respected.

## Tech

- [React 19](https://react.dev) + TypeScript, built with [Vite](https://vite.dev)
- [three.js](https://threejs.org) via [React Three Fiber](https://r3f.docs.pmnd.rs) and [drei](https://drei.docs.pmnd.rs), with custom GLSL shaders
- [Tailwind CSS v4](https://tailwindcss.com) and [Lenis](https://lenis.darkroom.engineering) smooth scrolling
- Web Audio for all sound effects (synthesised, no audio files)
- Self-hosted fonts: Syne and IBM Plex Mono (SIL Open Font License)
- Hosted on [Vercel](https://vercel.com)

## Run locally

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # production build in dist/
npm run preview   # serve the build with the live site's headers
```

The site's public address is set once, as `SITE_URL` in `vite.config.ts`. It feeds the canonical link, the social preview tags, `sitemap.xml` and `robots.txt`.

## Project layout

```
src/
  chapters/    page text for each chapter
  components/  UI: header, chapter menu, dialogs, chat, loader
  data/        profile, projects, experience, skills (edit content here)
  lib/         shared state, sound, the chatbot, cinematic system
  scenes/      the 3D universe: flight path, ship, planets, effects
  shaders/     GLSL noise
public/
  models/      optimised .glb models (meshopt-compressed)
  fonts/       self-hosted woff2 fonts
scripts/       model optimisation scripts
```

## Licence and credits

The code is released under the [MIT License](LICENSE).

The 3D models in `public/models` are **not** covered by the MIT licence. They belong to their creators and keep their own licences:

- Light Fighter — akselmot
- Spaceship 32 — abhayexe
- Graviom — WeSVa
- Desert colony — Kerem Kavalci
- Earth-like, fire & pixel planets — northlogic, AstroJar
- PBR planets — mohamedhussien
- Space station — boxgizmo
- UFO flying saucer — BlackHawk0512
- SciFi Drone — Badge 3D Art
- Theia Prime F black hole — ADITYA 3D (CC BY 4.0)

The resume (`public/Sanchai_KB_Resume.pdf`) and the portfolio's personal content are © Sanchai K B.
