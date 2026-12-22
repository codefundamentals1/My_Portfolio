import { motion } from "motion/react";
import { ArrowDown, ArrowUpRight } from "lucide-react";
import { ease } from "@/components/motion/presets";
import { links } from "./links";
import { LivingPortrait } from "./LivingPortrait";
import { Navigation } from "./Navigation";

const rise = (delay: number, y = 28) => ({
  initial: { opacity: 0, y },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.8, ease, delay },
});

export const HeroSection = () => (
  <section id="home" className="hero-landing relative isolate flex flex-col overflow-hidden">
    <Navigation />

    <motion.h1 className="hero-landing-heading" {...rise(0.15, 40)}>
      Anish Raja
    </motion.h1>

    <LivingPortrait />

    <div className="hero-bottom relative z-20 mt-auto flex items-end justify-between gap-6">
      <motion.div className="hero-intro" {...rise(0.75, 20)}>
        <p className="text-lg font-semibold text-foreground sm:text-xl">Anish Raja</p>
        <p className="mt-1 text-sm font-medium text-foreground sm:text-base">Software engineer</p>
        <p className="mt-2 max-w-[20rem] text-sm leading-snug text-muted-foreground sm:text-base">
          I write clean code. The bugs disagree.
        </p>
        <a href="#work" className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-foreground underline-offset-4 hover:underline">
          Explore work <ArrowDown size={16} />
        </a>
      </motion.div>

      <motion.a
        href={`mailto:${links.email}`}
        className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-foreground px-4 py-3 text-sm font-medium text-background transition-colors hover:bg-foreground/85 sm:px-6"
        {...rise(0.9, 20)}
      >
        Contact me <ArrowUpRight size={16} />
      </motion.a>
    </div>
  </section>
);
