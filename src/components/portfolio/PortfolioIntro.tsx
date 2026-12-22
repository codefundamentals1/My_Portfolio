import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { useMediaQuery } from "@/hooks/use-media-query";
import Shuffle from "../Shuffle/Shuffle";

const greeting = "Hello, I am Anish";

export const PortfolioIntro = (
  { onFadeStart, onComplete }: { onFadeStart: () => void; onComplete: () => void }
) => {
  const [fading, setFading] = useState(false);
  const [settled, setSettled] = useState(false);
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");

  useEffect(() => {
    if (fading) return;
    // Give the settled text time to be read and advance if Shuffle stalls.
    const hold = settled || reducedMotion ? 750 : 2600;
    const timer = window.setTimeout(() => {
      onFadeStart();
      setFading(true);
    }, hold);
    return () => window.clearTimeout(timer);
  }, [fading, settled, onFadeStart, reducedMotion]);

  return (
    <motion.main
      className="fixed inset-0 z-50 grid place-items-center bg-black px-5 text-white"
      initial={false}
      animate={{ opacity: fading ? 0 : 1 }}
      transition={{ duration: reducedMotion ? 0 : .65, ease: "easeInOut" }}
      onAnimationComplete={() => {
        if (fading) onComplete();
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
    </motion.main>
  );
};
