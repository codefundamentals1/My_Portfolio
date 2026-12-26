export const faces = {
  rest: "/images/anish-avatar-cutout.png",
  smile: "/images/anish-avatar-smile.webp",
  blink: "/images/anish-avatar-blink.webp",
  surprised: "/images/anish-avatar-surprised.webp",
  wink: "/images/anish-avatar-wink.webp",
  sleepy: "/images/anish-avatar-sleepy.webp",
  tl1: "/images/gaze/tl1.webp",
  tl2: "/images/gaze/tl2.webp",
  tl3: "/images/gaze/tl3.webp",
  tr1: "/images/gaze/tr1.webp",
  tr2: "/images/gaze/tr2.webp",
  tr3: "/images/gaze/tr3.webp",
  bl1: "/images/gaze/bl1.webp",
  bl2: "/images/gaze/bl2.webp",
  bl3: "/images/gaze/bl3.webp",
  bl4: "/images/gaze/bl4.webp",
  bl5: "/images/gaze/bl5.webp",
  br1: "/images/gaze/br1.webp",
  br2: "/images/gaze/br2.webp",
  br3: "/images/gaze/br3.webp",
  br4: "/images/gaze/br4.webp",
  br5: "/images/gaze/br5.webp",
} as const;

export const stickers = [
  { corner: "top-left", src: "/images/about/crescent.webp" },
  { corner: "top-right", src: "/images/about/brick.webp" },
  { corner: "bottom-left", src: "/images/about/smiley.webp" },
  { corner: "bottom-right", src: "/images/about/cursor.webp" },
];

const portraitPreloads = new Map<string, Promise<HTMLImageElement | null>>();

export function loadPortfolioImage(src: string, timeoutMs = 4000): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image();
    let settled = false;
    const finish = (result: HTMLImageElement | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      image.onload = null;
      image.onerror = null;
      resolve(result);
    };
    const timer = window.setTimeout(() => finish(null), timeoutMs);
    image.onload = () => {
      if (typeof image.decode === "function") {
        image.decode().then(() => finish(image)).catch(() => finish(image));
      } else {
        finish(image);
      }
    };
    image.onerror = () => finish(null);
    image.src = src;
  });
}

export function preloadPortrait(src: string) {
  const pending = loadPortfolioImage(src);
  portraitPreloads.set(src, pending);
  return pending;
}

// Hand the decoded image to WebGL and release the temporary reference.
export function takePortrait(src: string) {
  const pending = portraitPreloads.get(src);
  portraitPreloads.delete(src);
  return pending ?? loadPortfolioImage(src);
}

export function releasePortraitPreloads() {
  portraitPreloads.clear();
}
