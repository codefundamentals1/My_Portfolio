import { motion } from "motion/react";
import { Stagger, StaggerItem } from "@/components/motion/Reveal";
import { ease } from "@/components/motion/presets";
import { SpotlightCard } from "@/components/motion/Spotlight";
import { SectionHeading } from "./SectionHeading";

interface Position {
  title: string;
  dates: string;
  current?: boolean;
  description?: string;
}

interface Job {
  org: string;
  location?: string;
  positions: Position[];
}

// Source: LinkedIn profile export. Add a `description` to any position to show a line about it.
const experience: Job[] = [
  {
    org: "ENTNT",
    positions: [
      { title: "Software Engineer", dates: "Jun 2026 – Present", current: true },
      { title: "Software Engineer", dates: "Dec 2025 – May 2026" },
    ],
  },
  {
    org: "MLSA IIIT Dharwad",
    location: "Dharwad, Karnataka",
    positions: [{ title: "Open Source Developer", dates: "Nov 2024 – Jul 2025" }],
  },
  {
    org: "Velocity, IIIT Dharwad",
    location: "Dharwad, Karnataka",
    positions: [{ title: "Senior Web Developer", dates: "Apr 2023 – Apr 2025" }],
  },
];

export const ExperienceSection = () => {
  return (
    <section id="experience" className="relative px-5 py-20 sm:px-6 md:py-28">
      <div className="relative mx-auto max-w-5xl">
        <SectionHeading index="01" label="Experience" title="Where I've worked." />

        <div className="relative">
          {/* The rail draws itself as the section scrolls in. */}
          <motion.div
            aria-hidden="true"
            className="absolute bottom-0 left-[7px] top-0 w-px origin-top bg-gradient-to-b from-primary via-border to-transparent md:left-[calc(33.333%-0.5px)]"
            initial={{ scaleY: 0 }}
            whileInView={{ scaleY: 1 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 1.4, ease }}
          />

          <Stagger as="ol" className="space-y-6 md:space-y-8" gap={0.15}>
            {experience.map((job) => {
              const isCurrent = job.positions.some((p) => p.current);
              return (
                <StaggerItem
                  as="li"
                  key={job.org}
                  className="relative grid gap-4 pl-8 md:grid-cols-[1fr_2fr] md:gap-12 md:pl-0"
                >
                  <span
                    aria-hidden="true"
                    className={`absolute left-0 top-6 h-[15px] w-[15px] rounded-full border-[3px] border-background md:left-[calc(33.333%-7.5px)] ${
                      isCurrent ? "bg-primary shadow-[0_0_0_4px_hsl(var(--primary)/0.2)]" : "bg-muted-foreground/60"
                    }`}
                  >
                    {isCurrent && (
                      <span className="absolute inset-0 animate-ping rounded-full bg-primary/60" />
                    )}
                  </span>

                  <div className="md:pr-10 md:pt-4 md:text-right">
                    <h3 className="font-display text-2xl font-extrabold tracking-tight text-foreground">
                      {job.org}
                    </h3>
                    {job.location && <p className="mt-1 text-sm text-muted-foreground">{job.location}</p>}
                  </div>

                  <SpotlightCard className="md:ml-2">
                    <ul className="divide-y divide-border/70">
                      {job.positions.map((p) => (
                        <li key={p.dates} className="p-5">
                          <div className="flex flex-col justify-between gap-1 sm:flex-row sm:items-baseline sm:gap-4">
                            <span className="flex items-center gap-2 text-foreground">
                              {p.title}
                              {p.current && (
                                <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[11px] font-medium text-primary">
                                  Now
                                </span>
                              )}
                            </span>
                            <span className="shrink-0 font-mono text-sm text-muted-foreground">{p.dates}</span>
                          </div>
                          {p.description && (
                            <p className="mt-2 leading-relaxed text-muted-foreground">{p.description}</p>
                          )}
                        </li>
                      ))}
                    </ul>
                  </SpotlightCard>
                </StaggerItem>
              );
            })}
          </Stagger>
        </div>
      </div>
    </section>
  );
};
