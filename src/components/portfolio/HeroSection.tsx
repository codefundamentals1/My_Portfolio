import { motion } from "motion/react";
import { ArrowDown, ArrowUpRight, Github, Linkedin } from "lucide-react";
import { BlurText } from "@/components/motion/Reveal";
import { ease } from "@/components/motion/presets";
import { links } from "./links";

// The tagline already says full-stack / backend, so the chips carry where and what.
const roles = ["Software Engineer @ ENTNT", "Dharwad, India"];
// Backend first, front end last: mirrors the tagline.
const stack = ["Node.js", "Express", "Java", "SQL", "MongoDB", "React"];

/** Plays once on load (the hero is always on screen first). */
const rise = (delay: number) => ({
  initial: { opacity: 0, y: 24, filter: "blur(10px)" },
  animate: { opacity: 1, y: 0, filter: "blur(0px)" },
  transition: { duration: 0.8, ease, delay },
});

const secondaryButton =
  "inline-flex items-center justify-center gap-2 rounded-full border border-border bg-background/60 px-5 py-3 text-sm text-foreground backdrop-blur transition-colors hover:border-muted-foreground/50";

export const HeroSection = () => {
  return (
    <section
      id="home"
      className="relative flex min-h-[100svh] flex-col items-center justify-center overflow-hidden px-5 pb-20 pt-28 text-center sm:px-6"
    >
      <div aria-hidden="true" className="orb -left-32 top-10 h-80 w-80 bg-primary/40 md:h-[28rem] md:w-[28rem]" />
      <div
        aria-hidden="true"
        className="orb -right-32 bottom-0 h-72 w-72 bg-sky-500/25 [animation-delay:-4s] md:h-[26rem] md:w-[26rem]"
      />

      <div className="relative mx-auto w-full max-w-5xl">
        <div className="mb-8 flex flex-wrap justify-center gap-2 md:mb-10">
          {roles.map((role, i) => (
            <motion.span key={role} className="chip" {...rise(0.3 + i * 0.1)}>
              <span className="h-1.5 w-1.5 rounded-full bg-primary" />
              {role}
            </motion.span>
          ))}
        </div>

        <h1 className="font-display font-extrabold uppercase leading-[0.85] tracking-tight">
          <BlurText
            text="Anish"
            by="char"
            delay={0.5}
            gap={0.06}
            className="block text-[22vw] text-foreground sm:text-[9rem] md:text-[11rem]"
          />
          <BlurText
            text="Raja"
            by="char"
            delay={0.8}
            gap={0.06}
            className="block text-[22vw] text-transparent [-webkit-text-stroke:1.5px_hsl(var(--foreground)/0.7)] sm:text-[9rem] md:text-[11rem] md:[-webkit-text-stroke:2px_hsl(var(--foreground)/0.7)]"
          />
        </h1>

        <motion.p
          className="mx-auto mt-8 max-w-2xl text-balance font-display text-2xl font-bold leading-tight tracking-tight sm:text-3xl md:mt-10 md:text-4xl"
          {...rise(1.2)}
        >
          <span className="text-muted-foreground">Full-stack engineer,</span>{" "}
          <span className="text-foreground">
            backend at heart<span className="text-primary">.</span>
          </span>
        </motion.p>

        <motion.p
          className="mx-auto mt-4 max-w-lg text-balance leading-relaxed text-muted-foreground md:text-lg"
          {...rise(1.3)}
        >
          Most of my time goes into APIs, database schemas and background jobs. Then I ship the React
          front end on top.
        </motion.p>

        <div className="mx-auto mt-6 flex max-w-xl flex-wrap justify-center gap-2">
          {stack.map((s, i) => (
            <motion.span
              key={s}
              className="rounded-full border border-border bg-card/60 px-3 py-1 text-sm text-muted-foreground backdrop-blur"
              {...rise(1.45 + i * 0.06)}
            >
              {s}
            </motion.span>
          ))}
        </div>

        <motion.div
          className="mx-auto mt-10 grid max-w-sm grid-cols-2 gap-3 sm:flex sm:max-w-none sm:justify-center"
          {...rise(1.8)}
        >
          <a
            href={`mailto:${links.email}`}
            className="col-span-2 inline-flex items-center justify-center gap-2 rounded-full bg-foreground px-6 py-3 text-sm font-medium text-background transition-transform hover:scale-[1.03]"
          >
            Email me
            <ArrowUpRight size={16} />
          </a>
          <a href={links.github} target="_blank" rel="noopener noreferrer" className={secondaryButton}>
            <Github size={16} />
            GitHub
          </a>
          <a href={links.linkedin} target="_blank" rel="noopener noreferrer" className={secondaryButton}>
            <Linkedin size={16} />
            LinkedIn
          </a>
        </motion.div>
      </div>

      <motion.a
        href="#experience"
        aria-label="Scroll to experience"
        className="absolute bottom-6 left-1/2 -translate-x-1/2 text-muted-foreground hover:text-foreground"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1, y: [0, 8, 0] }}
        transition={{ opacity: { delay: 2.2, duration: 0.6 }, y: { delay: 2.2, duration: 2, repeat: Infinity } }}
      >
        <ArrowDown size={20} />
      </motion.a>
    </section>
  );
};
