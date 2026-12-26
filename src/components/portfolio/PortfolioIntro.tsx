import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { useMediaQuery } from "@/hooks/use-media-query";
import UniqueLoading from "@/components/ui/morph-loading";
import Shuffle from "../Shuffle/Shuffle";

const greeting = "Hello, I am Anish";

export const PortfolioIntro = ({
  warming = false,
  onFadeStart,
  onComplete,
}: {
  warming?: boolean;
  onFadeStart: () => void;
  onComplete: () => void;
}) => {
  const [fading, setFading] = useState(false);
  const [settled, setSettled] = useState(false);
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const fadeStartedRef = useRef(false);
  const completedRef = useRef(false);

  const startFade = useCallback(() => {
    if (fadeStartedRef.current) return;
    fadeStartedRef.current = true;
    onFadeStart();
    setFading(true);
  }, [onFadeStart]);

  const finishIntro = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    onComplete();
  }, [onComplete]);

  // Hard ceiling so the intro curtain can never stall even if animation frames or Shuffle pause.
  useEffect(() => {
    const hardStop = window.setTimeout(startFade, reducedMotion ? 360 : 2_600);
    return () => window.clearTimeout(hardStop);
  }, [startFade, reducedMotion]);

  useEffect(() => {
    if (fading) return;
    const hold = settled && warming ? 800 : settled || reducedMotion ? 320 : 1800;
    const timer = window.setTimeout(startFade, hold);
    return () => window.clearTimeout(timer);
  }, [fading, settled, warming, startFade, reducedMotion]);

  // Deterministic fallback in case Motion skips onAnimationComplete (reduced motion / throttled tab).
  useEffect(() => {
    if (!fading) return;
    const timer = window.setTimeout(finishIntro, reducedMotion ? 40 : 520);
    return () => window.clearTimeout(timer);
  }, [fading, finishIntro, reducedMotion]);

  return (
    <motion.main
      className="fixed inset-0 z-50 grid place-items-center bg-black px-5 text-white"
      style={{ pointerEvents: fading ? "none" : "auto" }}
      initial={false}
      animate={{ opacity: fading ? 0 : 1 }}
      transition={{ duration: reducedMotion ? 0 : .42, ease: "easeInOut" }}
      onAnimationComplete={() => {
        if (fading) finishIntro();
      }}
    >
      <p className="sr-only" role="status">{greeting}</p>
      <div aria-hidden="true" className="select-none text-center">
        {reducedMotion ? (
          <p className="portfolio-intro-line">{greeting}</p>
        ) : (
          <Shuffle
            text={greeting}
            className="portfolio-intro-line"
            effect="slide"
            shuffleDirection="up"
            animationMode="center"
            duration={0.42}
            stagger={0.045}
            shuffleTimes={2}
            scrambleCharset="ABCDEFGHIJKLMNOPQRSTUVWXYZ"
            playOnMount
            triggerOnHover={false}
            onShuffleComplete={() => setSettled(true)}
          />
        )}
      </div>

      {/* Subtle matching morph loader shown only if older devices are still warming up behind the curtain */}
      {settled && warming && !fading && (
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 text-[#d7e2ea]/80" role="status" aria-label="Preparing portfolio">
          <UniqueLoading size="sm" className="scale-75" />
        </div>
      )}
    </motion.main>
  );
};
