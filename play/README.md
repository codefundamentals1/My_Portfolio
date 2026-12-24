# Play Zone

- Run `npm ci` and `npm run dev`, then enter through the portfolio button or open `/play/` on the dev server.
- For the shared Vercel project, attach `www.anishraja.com` and `play.anishraja.com` to the Production environment. The root `vercel.json` builds both pages with `npm run build` and serves `dist/`. The portfolio button goes to `https://play.anishraja.com/play/`. The same config redirects only the play subdomain’s root to `/play/`.
- For a separate static deployment, `npm run build:play` produces `dist-play/`. Publish that directory at the root of the play host and set `VITE_PLAY_ZONE_URL` on the portfolio build to the standalone URL.
- Set `VITE_PLAY_ZONE_URL` on the portfolio build or `VITE_PORTFOLIO_URL` on the Play Zone build only when their destinations differ from the defaults above. Leave them blank in a local `.env.local` to keep development links on the same server. These values are public and embedded at build time. Commit `.env.example` and keep actual env files and build output out of Git.

Avatar Studio uses the portrait frames shipped in the static build. Slide Puzzle generates solvable 3 × 3 and 4 × 4 boards. Fruit Slice simulates fruit and swipe collisions on a canvas. Pizza Machine animates each step from dough to the conveyor and counts simulated sales. All interactions run in the visitor’s browser.

Avatar Studio’s splash sound is [Quick Wet Splat by JustInvoke](https://sfxfree.com/sound/fs-147017-quick-wet-splat), released under CC0 1.0.

Rooftop Cat’s weather, wind, feeding, and shelter behavior run in the browser. Its neighborhood illustration, cat sprite sheets, and maple foliage are in `public/images/rooftop/`.
