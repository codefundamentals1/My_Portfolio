import { motion } from "motion/react";
import { BlurText, Reveal } from "@/components/motion/Reveal";
import { ease } from "@/components/motion/presets";

interface SectionHeadingProps {
  index: string;
  label: string;
  title: string;
  align?: "left" | "center";
}

export const SectionHeading = ({ index, label, title, align = "left" }: SectionHeadingProps) => {
  const centered = align === "center";
  return (
    <div className={`mb-10 md:mb-14 ${centered ? "text-center" : ""}`}>
      <Reveal>
        <p className="mb-4 font-mono text-xs uppercase tracking-[0.25em] text-muted-foreground">
          <span className="text-primary">{index}</span>
          <span className="mx-2 text-border">/</span>
          {label}
        </p>
      </Reveal>
      <h2 className="font-display text-4xl font-extrabold leading-[1.05] tracking-tight text-foreground md:text-6xl">
        <BlurText text={title} delay={0.1} />
      </h2>
      <motion.div
        aria-hidden="true"
        className={`mt-6 h-px w-16 origin-left bg-gradient-to-r from-primary to-transparent ${centered ? "mx-auto origin-center" : ""}`}
        initial={{ scaleX: 0 }}
        whileInView={{ scaleX: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 1, ease, delay: 0.4 }}
      />
    </div>
  );
};
