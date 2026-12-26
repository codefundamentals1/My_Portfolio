# Play Zone

- Run `npm ci` and `npm run dev`, then enter through the portfolio button or open `/play/` on the dev server (`http://127.0.0.1:8080/play/`).
- For the shared Vercel project, attach `www.anishraja.com` and `play.anishraja.com` to the Production environment. The root `vercel.json` builds both pages with `npm run build` and serves `dist/`. The portfolio button goes to `https://play.anishraja.com/play/`. The same config redirects only the play subdomain’s root to `/play/`.
- For a separate static deployment, `npm run build:play` produces `dist-play/`. Publish that directory at the root of the play host and set `VITE_PLAY_ZONE_URL` on the portfolio build to the standalone URL.
- Set `VITE_PLAY_ZONE_URL` on the portfolio build or `VITE_PORTFOLIO_URL` on the Play Zone build only when their destinations differ from the defaults above. Leave them blank in a local `.env.local` to keep development links on the same server. These values are public and embedded at build time. Commit `.env.example` and keep actual env files and build output out of Git.

## Games (7)

Original 5 games (preserved):
1. **Avatar Studio** — portrait expressions, spotlight, and food toss.
2. **Slide Puzzle** — solvable 3 × 3 and 4 × 4 portrait puzzles (preserves session state when hidden).
3. **Fruit Slice** — canvas swipe slicing game.
4. **Pizza Machine** — mechanical dough-to-delivery simulator (preserves session state when hidden).
5. **Rooftop Cat** — weather, wind, feeding, petting, and shelter behavior with layered artwork in `public/images/rooftop/`.

Added 2 lazy-loaded games (`React.lazy` + error boundary with retry):
6. **Chai Tapri** — evening roadside tea stall with regular, adrak, and masala chai recipes, pouring/dropping animations, manual 3-second brew timer, boil/overflow recovery, glass & kulhad straining, interactive customer, and virtual rupee earnings.
7. **Bubble Shoot** — procedural Canvas bubble shooter with unified wall-reflection aim guide, staggered-grid neighbor matching, detached cluster drops, levels, and saved high score (`play-zone-bubble-v1`).

## Asset & Audio Attribution

- Avatar Studio’s splash sound is [Quick Wet Splat by JustInvoke](https://sfxfree.com/sound/fs-147017-quick-wet-splat), released under CC0 1.0.
- Chai Tapri and Bubble Shoot use local WebP artwork (`public/images/chai/`) and original locally synthesized MP3 sound effects generated via `ffmpeg` (`public/audio/{chai,bubble}-*.mp3`).
- Local audit logs and screenshots live in `.agent-observatory/` (gitignored and excluded from `public/`, `src/`, `dist/`, and `dist-play/`).

## Verification Commands

```bash
npm run lint
npx tsc --noEmit -p tsconfig.app.json
git diff --check
npm run build
npm run build:play
node --test .agent-observatory/tests/wave1.test.mjs .agent-observatory/tests/wave2.test.mjs
```
