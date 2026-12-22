import { useLayoutEffect, type CSSProperties, type RefObject } from "react";

export const revealOffset = (x: number, y: number, delay = 0) => ({
  "--reveal-x": `${x}px`,
  "--reveal-y": `${y}px`,
  "--reveal-delay": `${delay}ms`,
} as CSSProperties);

export function useScrollReveal(ref: RefObject<HTMLElement>) {
  useLayoutEffect(() => {
    const section = ref.current;
    if (!section || typeof IntersectionObserver === "undefined") return;

    const elements = section.querySelectorAll<HTMLElement>("[data-scroll-reveal]");
    const observer = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting) continue;
        target.setAttribute("data-scroll-reveal", "shown");
        observer.unobserve(target);
      }
    }, { rootMargin: "50px", threshold: 0 });

    elements.forEach((element) => {
      element.setAttribute("data-scroll-reveal", "waiting");
      observer.observe(element);
    });

    return () => {
      observer.disconnect();
      elements.forEach((element) => element.setAttribute("data-scroll-reveal", ""));
    };
  }, [ref]);
}
