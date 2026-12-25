import { useEffect, useState } from "react";
import { faces, loadPortfolioImage, preloadPortrait, stickers } from "./portfolioAssets";
import { FALCON_ASSETS } from "./tiaRoaming";

const fontStyles = [
  "400 16px Geist",
  "500 16px Geist",
  "600 16px Geist",
  '700 24px "Cabinet Grotesk"',
  '800 32px "Cabinet Grotesk"',
  '400 16px "Geist Mono"',
  '500 16px "Geist Mono"',
  "300 16px Kanit",
  "500 16px Kanit",
  "900 32px Kanit",
];

const startupTasks = [
  ...Object.values(faces).map((src) => () => preloadPortrait(src)),
  ...Object.values(FALCON_ASSETS).map((src) => () => loadPortfolioImage(src)),
  ...stickers.map(({ src }) => () => loadPortfolioImage(src)),
  ...fontStyles.map((font) => () => document.fonts?.load(font)),
];

export function usePortfolioStartup() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    let next = 0;
    let completed = 0;
    let minimumElapsed = false;

    const finish = () => {
      active = false;
      window.clearTimeout(minimum);
      window.clearTimeout(deadline);
      setReady(true);
    };

    // A slow or unavailable asset should never keep the portfolio closed.
    const deadline = window.setTimeout(finish, 10_000);
    const minimum = window.setTimeout(() => {
      minimumElapsed = true;
      if (completed === startupTasks.length) finish();
    }, 900);

    const run = async () => {
      while (active && next < startupTasks.length) {
        const task = startupTasks[next++];
        await Promise.resolve().then<unknown>(task).catch(() => undefined);
        if (!active) return;

        completed++;
        if (completed === startupTasks.length && minimumElapsed) finish();
      }
    };

    for (let i = 0; i < 6; i++) void run();

    return () => {
      active = false;
      window.clearTimeout(minimum);
      window.clearTimeout(deadline);
    };
  }, []);

  return ready;
}

