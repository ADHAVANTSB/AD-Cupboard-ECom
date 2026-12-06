# ADHAVAN — Parametric Shelving Configurator

An original, browser-only implementation of a single-screen modular shelving configurator. Change the size, bay layout, board thickness, finish and legs, and the 3D model, production cut list, technical drawing and price update together.

**Live:** https://adhavantsb.github.io/AD-Cupboard-ECom/

## What it does

- **Millimetre dimensions** — width, height and depth with linked number inputs and range sliders.
- **Layout control** — 1–5 sections, 2–8 adjustable shelves per section, and 18 mm or 25 mm boards. Configurations that would leave a bay narrower than 120 mm are rejected with an explanation.
- **Finish and details** — natural oak, walnut, matte white or graphite; removable back panel; no legs, metal legs or wood legs.
- **Live 3D preview** — Three.js model with procedural wood grain, soft shadows, orbit rotation and scroll zoom. The camera keeps its position when switching views.
- **Production preview** — expandable bill of materials grouped by part and size, with exact cut dimensions and quantities.
- **Technical drawing** — front and side elevations with dimension lines, hatched back panel and fit/zoom controls.
- **Live estimate** — material area and hardware are recalculated from the geometry.
- **Local save and share** — save a project in this browser and copy a share link. The configuration travels inside the link, so the shared page needs no server.
- **Exports** — a multi-page PDF with a 3D snapshot, A3 front and side elevations and an A4 cut list; a 1:1 millimetre DXF with named CAD layers.
- **Responsive and keyboard-friendly** — three-column desktop workspace that becomes a stacked layout on tablets and phones, with visible focus states and reduced-motion support.

The default 1200 × 1800 × 350 mm configuration displays **€2,013**, matching the reference exercise.

## Screens

![Desktop configurator in the 3D view](docs/screenshots/desktop-3d.png)

![Technical front elevation](docs/screenshots/drawing-front.png)

<p align="center">
  <img src="docs/screenshots/mobile.png" alt="Mobile layout" width="330" />
</p>

## Run it locally

Requires Node.js 22 or newer.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite. The app is served under `/AD-Cupboard-ECom/` because that is the GitHub Pages project path.

```bash
npm test        # domain tests: validation, geometry, BOM, pricing, share links, DXF
npm run build   # type-check, production build, SPA fallback + .nojekyll
npm run preview # serve the production build
```

## Deployment

Deployment is GitHub Pages only. `.github/workflows/deploy-pages.yml` builds on every push to `main` and publishes `dist/` through the official Pages actions.

One-time repository setting: **Settings → Pages → Build and deployment → Source: GitHub Actions**.

The Vite `base` is `/AD-Cupboard-ECom/`, so the site works at:

```
https://adhavantsb.github.io/AD-Cupboard-ECom/
```

`scripts/postbuild.mjs` copies `index.html` to `404.html` so direct share links such as `/AD-Cupboard-ECom/project/AD-ABC123?c=…` load the app on Pages. No Vercel configuration, token or CLI is involved.

## Project structure

```
src/
  domain/
    config.ts      configuration types, ranges, validation, formatting
    parts.ts       parametric carcass, shelves, back and legs; BOM grouping
    pricing.ts     material area and hardware estimate
    drawing.ts     orthographic projections and dimension annotations
    dxf.ts         CAD export on OUTLINE / PANELS / SHELVES / DIMENSIONS / TEXT
    pdf.ts         jsPDF cover, elevations and cut list
    share.ts       URL payloads, local project storage, project IDs
  components/      config panel, 3D viewer, drawing view, preview, summary, top bar
  styles.css       design tokens and responsive layout
  App.vue          application state and export orchestration
```

The domain modules are framework-free and tested with Vitest.

## How sharing works on a static host

GitHub Pages serves files only; it cannot run the Fastify/PostgreSQL service used by the original reference. This implementation therefore keeps the same user flow without a server:

1. **Save project** stores a record under `adhavan.projects.v1` in `localStorage` and creates an `AD-…` project ID.
2. **Copy link** builds `/project/<id>?c=<base64url configuration>`.
3. Opening that link shows a read-only project summary and drawing. The payload is decoded and strictly validated before use.
4. **Continue editing** copies the shared configuration into a local editing session.

Consequences, stated plainly:

- A saved project exists only in the browser that saved it; clearing site data removes it.
- A share link contains a snapshot. Editing after copying does not change links already shared.
- Nothing is uploaded and there is no account, database, inventory, payment or checkout.
- PDF and DXF files are generated entirely on the device.

These are genuine static-host limits, not hidden placeholders.

## Design credit

The interaction and layout study is inspired by **VARYFORM**, a parametric 3D product configurator by **Irina Grigoreva** (https://github.com/irina-grigoreva/varyform-3d-configurator). The reference is published for portfolio review with all rights reserved. This repository is an independent clean-room implementation: no source code, 3D assets, images or other original assets from that project are copied. ADHAVAN branding, copy, visuals and implementation are original to this project, and the original creator is credited here rather than presented as the author of this work.

Inter is distributed under the SIL Open Font License. Three.js, Vue, Vite, jsPDF and the remaining dependencies retain their own licences in `node_modules`.

## Author

Built by **Adhavan T S B** ([@ADHAVANTSB](https://github.com/ADHAVANTSB)).
