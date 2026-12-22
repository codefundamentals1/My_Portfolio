import { useLayoutEffect, useRef } from "react";
import { useMediaQuery } from "@/hooks/use-media-query";
import { stickers } from "./portfolioAssets";
import { revealOffset, useScrollReveal } from "./scrollReveal";

const bio =
  "I'm a software engineer at ENTNT and a 2026 Computer Science graduate from IIIT Dharwad. " +
  "I was a senior web developer for Velocity and an open source developer with MLSA. " +
  "I build REST APIs, database schemas, and job queues that keep running when workers fail. " +
  "I also take projects through to the React front end and practise data structures and algorithms regularly.";

const letters = Array.from(bio);
const stickerDelays = { "top-left": 100, "top-right": 150, "bottom-left": 250, "bottom-right": 300 };
const clamp = (value: number) => Math.min(1, Math.max(0, value));

export const AboutSection = () => {
  const section = useRef<HTMLElement>(null);
  const copy = useRef<HTMLParagraphElement>(null);
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  useScrollReveal(section);

  useLayoutEffect(() => {
    const paragraph = copy.current;
    if (!paragraph || reducedMotion) return;

    const characters = paragraph.querySelectorAll<HTMLElement>("[data-bio-letter]");
    let frame = 0;
    let previousProgress = -1;

    const paint = () => {
      frame = 0;
      const { height, top } = paragraph.getBoundingClientRect();
      const viewport = window.innerHeight;
      // The first letters brighten at 80% of the viewport, the last at 20%.
      const progress = clamp((viewport * .8 - top) / (height + viewport * .6));
      if (progress === previousProgress) return;
      previousProgress = progress;

      characters.forEach((character) => {
        const position = Number(character.dataset.bioLetter) / letters.length;
        const start = Math.max(0, position - .1);
        const end = Math.min(1, position + .05);
        character.style.opacity = String(.2 + .8 * clamp((progress - start) / (end - start)));
      });
    };

    const queuePaint = () => {
      if (!frame) frame = requestAnimationFrame(paint);
    };

    paint();
    window.addEventListener("scroll", queuePaint, { passive: true });
    window.addEventListener("resize", queuePaint);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", queuePaint);
      window.removeEventListener("resize", queuePaint);
      characters.forEach((character) => character.style.removeProperty("opacity"));
    };
  }, [reducedMotion]);

  return (
    <section ref={section} id="about" className="about-landing relative isolate overflow-hidden text-center">
      {stickers.map(({ src, corner }) => (
        <img
          key={src}
          src={src}
          alt=""
          loading="lazy"
          className="about-decor"
          data-corner={corner}
          data-scroll-reveal=""
          style={revealOffset(corner.endsWith("left") ? -80 : 80, 0, stickerDelays[corner])}
        />
      ))}

      <h2 className="about-heading relative font-display font-black uppercase" data-scroll-reveal="" style={revealOffset(0, 40)}>
        About me
      </h2>

      <p ref={copy} className="about-copy relative text-[#D7E2EA]">
        <span className="sr-only">{bio}</span>
        <span aria-hidden="true">
          {letters.map((letter, index) => (
            letter === " " ? " " : <span key={index} data-bio-letter={index}>{letter}</span>
          ))}
        </span>
      </p>

      <a
        href="#contact"
        className="about-contact-button relative inline-flex items-center justify-center rounded-full px-8 py-3 text-xs font-bold uppercase tracking-[0.1em] text-white sm:px-12 sm:py-4 sm:text-sm"
        data-scroll-reveal=""
        style={revealOffset(0, 20, 300)}
      >
        Contact me
      </a>
    </section>
  );
};
