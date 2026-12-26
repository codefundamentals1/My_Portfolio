import { useEffect, useState } from "react";
import { faces, loadPortfolioImage, preloadPortrait, stickers } from "./portfolioAssets";
import { FALCON_ASSETS } from "./tiaRoaming";

const criticalFonts = [
  "400 16px Geist",
  "600 16px Geist",
  '800 32px "Cabinet Grotesk"',
];

const backgroundFonts = [
  "500 16px Geist",
  '700 24px "Cabinet Grotesk"',
  '400 16px "Geist Mono"',
  '500 16px "Geist Mono"',
  "300 16px Kanit",
  "500 16px Kanit",
  "900 32px Kanit",
];

function withTimeout<T>(factory: () => Promise<T> | undefined, ms: number): Promise<void> {
  return new Promise((resolve) => {
    const timer = window.setTimeout(resolve, ms);
    Promise.resolve()
      .then(() => factory())
      .catch(() => undefined)
      .finally(() => {
        window.clearTimeout(timer);
        resolve();
      });
  });
}

// Keep the initial splash fast and resilient: block only on critical hero assets.
const criticalTasks = [
  () => preloadPortrait(faces.rest),
  () => loadPortfolioImage(FALCON_ASSETS.perch, 2500),
  ...criticalFonts.map((font) => () => document.fonts?.load(font)),
];

const backgroundTasks = [
  ...Object.values(FALCON_ASSETS).filter((src) => src !== FALCON_ASSETS.perch).map((src) => () => loadPortfolioImage(src)),
  ...stickers.map(({ src }) => () => loadPortfolioImage(src)),
  ...backgroundFonts.map((font) => () => document.fonts?.load(font)),
];

export function usePortfolioStartup() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    let finished = false;
    let completed = 0;
    let minimumElapsed = false;

    const warmBackground = () => {
      let next = 0;
      const worker = async () => {
        while (next < backgroundTasks.length) {
          const task = backgroundTasks[next++];
          await withTimeout<unknown>(task, 3500);
        }
      };
      for (let i = 0; i < 4; i++) void worker();
    };

    const finish = () => {
      if (finished || !active) return;
      finished = true;
      window.clearTimeout(minimum);
      window.clearTimeout(deadline);
      setReady(true);
      warmBackground();
    };

    // Never leave users staring at the loading screen on slow/blocked CDNs.
    const deadline = window.setTimeout(finish, 3_200);
    const minimum = window.setTimeout(() => {
      minimumElapsed = true;
      if (completed === criticalTasks.length) finish();
    }, 650);

    criticalTasks.forEach((task) => {
      void withTimeout<unknown>(task, 2_500).then(() => {
        if (!active) return;
        completed++;
        if (completed === criticalTasks.length && minimumElapsed) finish();
      });
    });

    return () => {
      active = false;
      window.clearTimeout(minimum);
      window.clearTimeout(deadline);
    };
  }, []);

  return ready;
}
