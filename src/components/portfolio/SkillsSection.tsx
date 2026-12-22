import { useRef } from "react";
import { useMediaQuery } from "@/hooks/use-media-query";
import LaserFlow from "../LaserFlow/LaserFlow";

const skills = [
  { category: "Languages", items: ["JavaScript", "Java", "C++", "Python"] },
  { category: "Frontend", items: ["React", "Redux", "Tailwind CSS", "HTML", "CSS"] },
  { category: "Backend", items: ["Node.js", "Express", "REST APIs", "Microservices"] },
  { category: "Databases", items: ["MySQL", "MongoDB", "MSSQL", "SQLite"] },
  { category: "Tools", items: ["Git", "Postman", "VS Code"] },
  { category: "Concepts", items: ["OOP", "Design patterns", "System design", "DSA"] },
];

export const SkillsSection = () => {
  const surface = useRef<HTMLDivElement>(null);
  const smallScreen = useMediaQuery("(max-width: 639px)");
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");

  return (
    <section id="skills" aria-labelledby="skills-heading" className="relative isolate overflow-hidden bg-[#09090d] px-5 pb-20 sm:px-8 sm:pb-28">
      <div className="relative mx-auto max-w-5xl pt-44 sm:pt-60 lg:pt-72">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-[-1.25rem] top-0 z-10 h-60 sm:inset-x-[-2rem] sm:h-80 lg:h-96"
        >
          {!reducedMotion && (
            <LaserFlow
              surfaceRef={surface}
              beamPosition={0.5}
              color="#3847ff"
              intensity={1.8}
              flare={1.5}
              spread={1.5}
              spill={1}
              fog={0.2}
              dust={smallScreen ? 0.8 : 1.6}
              mouseInteraction={!smallScreen}
              dpr={smallScreen ? 1 : 1.5}
            />
          )}
        </div>

        <div
          ref={surface}
          className="rounded-[1.25rem] border border-[#292b4a] bg-[#0b0b0d] px-6 pb-8 pt-12 shadow-[0_-12px_55px_-40px_#3847ff] sm:px-10 sm:pb-12 sm:pt-16 lg:px-14"
        >
          <h2 id="skills-heading" className="font-display text-4xl font-bold leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">
            What I work with.
          </h2>

          <div className="mt-8 grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
            {skills.map(({ category, items }) => (
              <div key={category} className="border-t border-white/10 py-5 sm:py-6">
                <h3 className="mb-3 text-sm font-semibold text-indigo-200">{category}</h3>
                <ul className="flex flex-wrap gap-2">
                  {items.map((skill) => (
                    <li key={skill} className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-sm leading-snug text-slate-200">
                      {skill}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
