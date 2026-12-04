import { useState } from "react";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import { ArrowUpRight, Github, Terminal } from "lucide-react";
import { Reveal } from "@/components/motion/Reveal";
import { ease } from "@/components/motion/presets";
import { SpotlightCard } from "@/components/motion/Spotlight";
import { SectionHeading } from "./SectionHeading";
import { links } from "./links";

type Category = "Backend" | "Full-stack" | "AI / ML";

interface Project {
  title: string;
  summary: string;
  description: string;
  tech: string[];
  categories: Category[];
  code?: string;
  live?: string;
  featured?: boolean;
}

const projects: Project[] = [
  {
    title: "QueueCTL",
    summary: "Background job queue with a CLI",
    description:
      "A command-line job queue in Node.js, persisted in SQLite. Runs multiple workers, retries failed jobs with exponential backoff, moves jobs that keep failing to a dead-letter queue, and recovers from crashes, with audit logging.",
    tech: ["Node.js", "SQLite", "Commander.js"],
    categories: ["Backend"],
    code: "https://github.com/codefundamentals1/QueueCTL",
    featured: true,
  },
  {
    title: "RadMac",
    summary: "Music streaming web app",
    description:
      "Upload audio, have it processed with FFmpeg, and stream it back. Includes search, playlists and favourites.",
    tech: ["React", "Node.js", "MongoDB", "FFmpeg"],
    categories: ["Full-stack"],
    code: "https://github.com/abhijay-7/RadMac",
  },
  {
    title: "ExploreMate",
    summary: "AI itinerary planner",
    description:
      "Generates personalised travel itineraries from a user's preferences using the Cohere API. React front end, Express backend.",
    tech: ["React", "Express", "Cohere API"],
    categories: ["Full-stack", "AI / ML"],
    code: "https://github.com/codefundamentals1/Exploremate_Ai_Itenenraryplanner",
    live: "https://exploremate-ai-itenenraryplanner.vercel.app",
  },
  {
    title: "E-commerce app",
    summary: "MERN store, split into services",
    description:
      "Product catalogue, cart, checkout and order tracking. REST APIs in Express and MongoDB with JWT authentication, and a React front end.",
    tech: ["React", "Express", "MongoDB", "JWT"],
    categories: ["Full-stack", "Backend"],
    code: "https://github.com/codefundamentals1/E_com_App",
  },
  {
    title: "Flight booking system",
    summary: "SQL-first backend",
    description:
      "A relational schema for flights, passengers, bookings and payments, with the SQL for seat allocation, availability checks, fare calculation and passenger history.",
    tech: ["SQL", "Express", "Schema design"],
    categories: ["Backend"],
  },
  {
    title: "Crop market analysis",
    summary: "Price forecasting",
    description:
      "Forecasts crop prices for the next 12 months from more than ten years of market data, using pandas and scikit-learn, and serves predictions through a Python API.",
    tech: ["Python", "pandas", "scikit-learn"],
    categories: ["AI / ML"],
    code: "https://github.com/codefundamentals1/Crop_Market_Analysis",
  },
];

const filters: ("All" | Category)[] = ["All", "Backend", "Full-stack", "AI / ML"];

// Real commands from the QueueCTL README.
const terminalLines = [
  { cmd: `node src/cli.js enqueue "echo 'Hello World'"` },
  { cmd: "node src/cli.js worker start --count 3" },
  { cmd: "node src/cli.js status" },
  { cmd: "node src/cli.js dlq list" },
];

const IconLink = ({ href, label, children }: { href: string; label: string; children: React.ReactNode }) => (
  <a
    href={href}
    target="_blank"
    rel="noopener noreferrer"
    aria-label={label}
    className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:border-primary/50 hover:text-primary"
  >
    {children}
  </a>
);

const ProjectLinks = ({ project }: { project: Project }) =>
  project.code || project.live ? (
    <div className="flex gap-2">
      {project.code && (
        <IconLink href={project.code} label={`${project.title} source code`}>
          <Github size={13} /> Code
        </IconLink>
      )}
      {project.live && (
        <IconLink href={project.live} label={`${project.title} live site`}>
          <ArrowUpRight size={13} /> Live
        </IconLink>
      )}
    </div>
  ) : null;

const TechList = ({ tech }: { tech: string[] }) => (
  <p className="font-mono text-xs text-muted-foreground">{tech.join(" · ")}</p>
);

const FeaturedCard = ({ project }: { project: Project }) => (
  <SpotlightCard className="h-full">
    <div className="flex h-full flex-col gap-6 p-5 sm:p-7">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-xl border border-border bg-secondary text-primary">
            <Terminal size={20} />
          </span>
          <div>
            <h3 className="font-display text-2xl font-extrabold tracking-tight text-foreground">
              {project.title}
            </h3>
            <p className="text-sm text-muted-foreground">Featured · {project.summary}</p>
          </div>
        </div>
      </div>

      {/* Terminal: lines type in one after another. */}
      <div className="min-w-0 overflow-hidden rounded-xl border border-border bg-background/80">
        <div className="flex items-center gap-1.5 border-b border-border px-4 py-2.5">
          <span className="h-2.5 w-2.5 rounded-full bg-muted-foreground/40" />
          <span className="h-2.5 w-2.5 rounded-full bg-muted-foreground/40" />
          <span className="h-2.5 w-2.5 rounded-full bg-muted-foreground/40" />
          <span className="ml-2 font-mono text-[11px] text-muted-foreground">queuectl — zsh</span>
        </div>
        <motion.div
          className="space-y-2 overflow-x-auto p-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden font-mono text-[12px] leading-relaxed sm:text-[13px]"
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.5 }}
          variants={{ visible: { transition: { staggerChildren: 0.35, delayChildren: 0.3 } } }}
        >
          {terminalLines.map((line) => (
            <motion.div
              key={line.cmd}
              className="whitespace-nowrap"
              variants={{
                hidden: { opacity: 0, x: -8, filter: "blur(6px)" },
                visible: { opacity: 1, x: 0, filter: "blur(0px)", transition: { duration: 0.5, ease } },
              }}
            >
              <span className="text-primary">$</span> <span className="text-foreground/90">{line.cmd}</span>
            </motion.div>
          ))}
          <motion.span
            className="inline-block h-4 w-2 translate-y-0.5 bg-primary"
            variants={{ hidden: { opacity: 0 }, visible: { opacity: [0, 1, 0] } }}
            transition={{ duration: 1, repeat: Infinity }}
          />
        </motion.div>
      </div>

      <p className="leading-relaxed text-muted-foreground">{project.description}</p>

      <div className="grid grid-cols-3 gap-2 text-xs sm:gap-3">
        {[
          ["Storage", "SQLite"],
          ["Retries", "Exp. backoff"],
          ["Failures", "Dead-letter queue"],
        ].map(([k, v]) => (
          <div key={k} className="rounded-xl border border-border bg-background/50 p-3">
            <p className="font-mono uppercase tracking-wider text-muted-foreground">{k}</p>
            <p className="mt-1 text-sm font-medium text-foreground">{v}</p>
          </div>
        ))}
      </div>

      <div className="mt-auto flex flex-wrap items-center justify-between gap-3">
        <TechList tech={project.tech} />
        <ProjectLinks project={project} />
      </div>
    </div>
  </SpotlightCard>
);

const ProjectCard = ({ project }: { project: Project }) => (
  <SpotlightCard className="h-full">
    <div className="flex h-full flex-col gap-4 p-5 sm:p-6">
      <div>
        <h3 className="flex items-center gap-2 text-lg font-semibold text-foreground">
          <span className="h-1.5 w-1.5 rounded-full bg-primary" />
          {project.title}
        </h3>
        <p className="mt-1 text-sm text-muted-foreground">{project.summary}</p>
      </div>
      <p className="text-sm leading-relaxed text-muted-foreground">{project.description}</p>
      <div className="mt-auto space-y-3 pt-2">
        <TechList tech={project.tech} />
        <ProjectLinks project={project} />
      </div>
    </div>
  </SpotlightCard>
);

export const ProjectsSection = () => {
  const [filter, setFilter] = useState<(typeof filters)[number]>("All");
  const visible = projects.filter((p) => filter === "All" || p.categories.includes(filter));

  return (
    <section id="work" className="relative overflow-hidden px-5 py-20 sm:px-6 md:py-28">
      <div aria-hidden="true" className="orb -left-40 top-40 h-96 w-96 bg-sky-500/15" />

      <div className="relative mx-auto max-w-5xl">
        <SectionHeading index="02" label="Work" title="Things I've built." />

        <Reveal>
          <LayoutGroup>
            <div className="-mx-5 mb-8 flex gap-2 overflow-x-auto px-5 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0 [&::-webkit-scrollbar]:hidden">
              {filters.map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilter(f)}
                  className={`relative shrink-0 rounded-full border px-4 py-2 font-mono text-xs uppercase tracking-wider transition-colors ${
                    filter === f
                      ? "border-transparent text-background"
                      : "border-border text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {filter === f && (
                    <motion.span
                      layoutId="project-filter"
                      className="absolute inset-0 rounded-full bg-foreground"
                      transition={{ type: "spring", stiffness: 400, damping: 34 }}
                    />
                  )}
                  <span className="relative">{f}</span>
                </button>
              ))}
            </div>
          </LayoutGroup>
        </Reveal>

        <motion.div layout className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <AnimatePresence mode="popLayout">
            {visible.map((project, i) => (
              <motion.div
                key={project.title}
                layout
                className={`min-w-0 ${project.featured ? "md:col-span-2 md:row-span-2" : ""}`}
                initial={{ opacity: 0, y: 40, filter: "blur(10px)" }}
                whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                viewport={{ once: true, amount: 0.15 }}
                exit={{ opacity: 0, scale: 0.96, filter: "blur(6px)" }}
                transition={{ duration: 0.7, ease, delay: (i % 3) * 0.08 }}
              >
                {project.featured ? <FeaturedCard project={project} /> : <ProjectCard project={project} />}
              </motion.div>
            ))}
          </AnimatePresence>
        </motion.div>

        <Reveal className="mt-10 flex justify-center">
          <a
            href={links.github}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-full border border-border px-5 py-2.5 text-sm text-muted-foreground transition-colors hover:border-muted-foreground/50 hover:text-foreground"
          >
            <Github size={16} />
            More on GitHub
            <ArrowUpRight size={14} />
          </a>
        </Reveal>
      </div>
    </section>
  );
};
