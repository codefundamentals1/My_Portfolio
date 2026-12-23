import { motion } from "motion/react";
import { ArrowDown, Gamepad2 } from "lucide-react";
import { ease } from "@/components/motion/presets";
import { playZoneUrl } from "@/lib/playZoneLinks";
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
          I don't fear complex projects. I fear unclear requirements
        </p>
        <a href="#work" className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-foreground underline-offset-4 hover:underline">
          Explore work <ArrowDown size={16} />
        </a>
      </motion.div>

      <motion.div className="flex shrink-0 flex-col items-end gap-2 sm:flex-row" {...rise(0.9, 20)}>
        <a
          href={playZoneUrl}
          className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-foreground px-3 py-2.5 text-sm font-semibold text-background transition-colors hover:bg-foreground/85 sm:px-4"
        >
          <Gamepad2 size={17} aria-hidden="true" />
          Enter Play Zone
        </a>
      </motion.div>
    </div>
  </section>
);
