# Play Zone

- Run `npm ci` and `npm run dev`, then enter through the portfolio button or open `/play/` on the dev server.
- `npm run build` builds the portfolio and its local Play Zone page into `dist/`. The production portfolio button points to `https://play.anishraja.com/`.
- `npm run build:play` builds a standalone static site into `dist-play/`. Publish that directory at the root of `play.anishraja.com` and configure the subdomain and TLS in the static host. No route rewrites, API server, or runtime credentials are necessary.
- Set `VITE_PLAY_ZONE_URL` on the portfolio build or `VITE_PORTFOLIO_URL` on the Play Zone build only when their destinations differ from the defaults above. Leave them blank in a local `.env.local` to keep development links on the same server. These values are public and embedded at build time. Commit `.env.example` and keep actual env files and build output out of Git.

Avatar Studio uses the portrait frames shipped in the static build. Slide Puzzle generates solvable 3 × 3 and 4 × 4 boards. Fruit Slice simulates fruit and swipe collisions on a canvas. Pizza Machine animates each step from dough to the conveyor and counts simulated sales. All interactions run in the visitor’s browser.

Avatar Studio’s splash sound is [Quick Wet Splat by JustInvoke](https://sfxfree.com/sound/fs-147017-quick-wet-splat), released under CC0 1.0.

Rooftop Cat runs locally and uses the neighborhood illustration and four-pose cat sprite sheet in `public/images/rooftop/`.
