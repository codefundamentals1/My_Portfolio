import { Stagger, StaggerItem } from "@/components/motion/Reveal";
import { SectionHeading } from "./SectionHeading";

const skills = [
  { category: "Languages", items: ["JavaScript", "Java", "C++", "Python"] },
  { category: "Frontend", items: ["React", "Redux", "Tailwind CSS", "HTML", "CSS"] },
  { category: "Backend", items: ["Node.js", "Express", "REST APIs", "Microservices"] },
  { category: "Databases", items: ["MySQL", "MongoDB", "MSSQL", "SQLite"] },
  { category: "Tools", items: ["Git", "Postman", "VS Code"] },
  { category: "Concepts", items: ["OOP", "Design patterns", "System design", "DSA"] },
];

const all = skills.flatMap((s) => s.items);
const rowA = all.slice(0, Math.ceil(all.length / 2));
const rowB = all.slice(Math.ceil(all.length / 2));

/** An endless strip. The content is doubled so the -50% loop is seamless. */
const Marquee = ({ items, reverse = false }: { items: string[]; reverse?: boolean }) => (
  <div className="group flex overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_12%,black_88%,transparent)]">
    <div
      className={`flex shrink-0 animate-marquee gap-3 pr-3 group-hover:[animation-play-state:paused] ${
        reverse ? "[animation-direction:reverse]" : ""
      }`}
    >
      {[...items, ...items].map((item, i) => (
        <span
          key={i}
          aria-hidden={i >= items.length}
          className="whitespace-nowrap rounded-full border border-border bg-card/60 px-5 py-2.5 font-display text-lg font-bold text-foreground/80 backdrop-blur md:text-xl"
        >
          {item}
        </span>
      ))}
    </div>
  </div>
);

export const SkillsSection = () => {
  return (
    <section id="skills" className="relative px-5 py-20 sm:px-6 md:py-28">
      <div className="relative mx-auto max-w-5xl">
        <SectionHeading index="04" label="Skills" title="What I work with." />
      </div>

      <div className="relative -mx-5 mb-12 space-y-3 sm:-mx-6 md:mb-16">
        <Marquee items={rowA} />
        <Marquee items={rowB} reverse />
      </div>

      <Stagger
        as="div"
        className="relative mx-auto grid max-w-5xl gap-3 sm:grid-cols-2 lg:grid-cols-3"
        gap={0.08}
      >
        {skills.map((group) => (
          <StaggerItem
            key={group.category}
            className="rounded-2xl border border-border bg-card/60 p-5 backdrop-blur sm:p-6"
          >
            <p className="mb-3 font-mono text-xs uppercase tracking-[0.2em] text-primary">{group.category}</p>
            <p className="leading-relaxed text-foreground">{group.items.join(", ")}</p>
          </StaggerItem>
        ))}
      </Stagger>
    </section>
  );
};
