# APEX / RIVIERA static mirror

Live demo: https://flowinginthewind700.github.io/apex-riviera/

A source-faithful static capture of https://apex-riviera.vercel.app/. The
published production JavaScript modules, Three.js runtime, binary vehicle
models, WebP materials, font, UI, gameplay logic and original resource paths
are preserved without rebuilding or rewriting them.

## Contents

- `site/`: the original HTML, ES modules, Three.js library modules, eight
  vehicle model binaries, scenery and track textures, font and licenses
- `site/capture-manifest.json`: source URL, response byte counts and SHA-256
  digests for every captured application file
- `tools/verify-site.mjs`: verifies the complete file list and every digest
- `build.mjs`: verifies `site/`, copies it to `dist/` and verifies the copy
  without rewriting application files
- `serve.mjs`: local static preview server with the required
  `/apex-riviera/` base path
- `scripts/browser-qa.mjs`: exercises the WebGL menu, run simulation, race
  reset, pause/resume, audio toggle and mobile touch layout in headless Chrome

All application URLs are relative, so the untouched capture runs under the
GitHub Pages project path.

## Run locally

```sh
npm ci
npm run verify
npm run build
npm run qa
npm run preview
```

Open http://127.0.0.1:4190/apex-riviera/.

The original deterministic capture mode is available at
`http://127.0.0.1:4190/apex-riviera/?w=1280`.

## Controls

- `A` / `D` or Left / Right: steer
- `S` or Down: brake and drift
- `Space` or `Shift`: nitro
- `P`: pause
- Touch controls appear on coarse-pointer devices

The title screen also offers Race and Watch run modes.

## Deployment

Every push to `main` runs `.github/workflows/deploy.yml`, verifies the captured
files, copies `site/` to `dist/` without modifying application files, runs
desktop and mobile browser smoke tests, and deploys the result to GitHub Pages.

To smoke-test an already deployed copy, set `APEX_QA_URL` to its project URL.
The test appends `?low=1` so software WebGL runners finish reliably. Screenshots
are written to `qa-artifacts/`, which is ignored by Git.

## Attribution

The APEX / RIVIERA application, course, artwork, model adaptations and
generated 3D content are the work of their original authors. Vehicle,
material, font and library attribution is preserved in `site/credits.txt`,
`site/Barlow-OFL.txt` and `site/lib/LICENSE`. This repository only preserves
and statically hosts their publicly published production files.
