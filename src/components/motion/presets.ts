import type { Variants } from "motion/react";

/** Shared easing: fast start, long soft landing. */
export const ease = [0.22, 1, 0.36, 1] as const;

/** Fade up out of a blur. */
export const blurUp: Variants = {
  hidden: { opacity: 0, y: 40, filter: "blur(10px)" },
  visible: { opacity: 1, y: 0, filter: "blur(0px)", transition: { duration: 0.8, ease } },
};
