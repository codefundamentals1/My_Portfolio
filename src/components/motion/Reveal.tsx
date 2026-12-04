import { useEffect, useRef, useState, type ReactNode } from "react";
import { animate, motion, useInView } from "motion/react";
import { blurUp, ease } from "./presets";

const VIEWPORT = { once: true, amount: 0.2 } as const;

interface RevealProps {
  children: ReactNode;
  className?: string;
  delay?: number;
}

/** Fades, lifts and un-blurs its content the first time it scrolls into view. */
export const Reveal = ({ children, className, delay = 0 }: RevealProps) => (
  <motion.div
    className={className}
    initial="hidden"
    whileInView="visible"
    viewport={VIEWPORT}
    variants={{
      hidden: blurUp.hidden,
      visible: { opacity: 1, y: 0, filter: "blur(0px)", transition: { duration: 0.8, ease, delay } },
    }}
  >
    {children}
  </motion.div>
);

interface StaggerProps {
  children: ReactNode;
  className?: string;
  /** Seconds between each child. */
  gap?: number;
  delay?: number;
  as?: "div" | "ul" | "ol";
}

/** Reveals its <StaggerItem> children one after another. */
export const Stagger = ({ children, className, gap = 0.1, delay = 0, as = "div" }: StaggerProps) => {
  const Comp = as === "ul" ? motion.ul : as === "ol" ? motion.ol : motion.div;
  return (
    <Comp
      className={className}
      initial="hidden"
      whileInView="visible"
      viewport={VIEWPORT}
      variants={{ visible: { transition: { staggerChildren: gap, delayChildren: delay } } }}
    >
      {children}
    </Comp>
  );
};

export const StaggerItem = ({
  children,
  className,
  as = "div",
}: {
  children: ReactNode;
  className?: string;
  as?: "div" | "li";
}) => {
  const Comp = as === "li" ? motion.li : motion.div;
  return (
    <Comp className={className} variants={blurUp}>
      {children}
    </Comp>
  );
};

interface BlurTextProps {
  text: string;
  className?: string;
  /** Split into letters or words. */
  by?: "char" | "word";
  delay?: number;
  gap?: number;
}

/** Text that blurs in piece by piece. Screen readers get the whole string once. */
export const BlurText = ({ text, className, by = "word", delay = 0, gap }: BlurTextProps) => {
  const parts = by === "char" ? Array.from(text) : text.split(" ");
  const step = gap ?? (by === "char" ? 0.04 : 0.08);

  return (
    <motion.span
      className={className}
      aria-label={text}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true }}
      variants={{ visible: { transition: { staggerChildren: step, delayChildren: delay } } }}
    >
      {parts.map((part, i) => (
        <motion.span
          key={i}
          aria-hidden="true"
          className="inline-block whitespace-pre"
          variants={{
            hidden: { opacity: 0, y: "0.35em", filter: "blur(12px)" },
            visible: {
              opacity: 1,
              y: 0,
              filter: "blur(0px)",
              transition: { duration: 0.7, ease },
            },
          }}
        >
          {by === "word" && i < parts.length - 1 ? `${part} ` : part}
        </motion.span>
      ))}
    </motion.span>
  );
};

/** Counts up from 0 to `to` when it scrolls into view. */
export const CountUp = ({ to, suffix = "", className }: { to: number; suffix?: string; className?: string }) => {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.6 });
  const [value, setValue] = useState(0);

  useEffect(() => {
    if (!inView) return;
    const controls = animate(0, to, {
      duration: 1.6,
      ease,
      onUpdate: (v) => setValue(Math.round(v)),
    });
    return () => controls.stop();
  }, [inView, to]);

  return (
    <span ref={ref} className={className}>
      {value}
      {suffix}
    </span>
  );
};
