import TiltedCard from "../TiltedCard/TiltedCard";
import { CountUp, Reveal, Stagger, StaggerItem } from "@/components/motion/Reveal";
import { useMediaQuery } from "@/hooks/use-media-query";
import { SectionHeading } from "./SectionHeading";

// Every number here is checkable: Velocity (Apr 2023) → today; ENTNT, MLSA, Velocity; the Work list.
const stats = [
  { value: 3, suffix: "+", label: "Years building for the web" },
  { value: 3, suffix: "", label: "Teams I've shipped with" },
  { value: 6, suffix: "", label: "Featured projects" },
];

const facts = [
  { label: "Currently", value: "Software Engineer, ENTNT" },
  { label: "Education", value: "B.Tech CS, IIIT Dharwad (2026)" },
  { label: "Based in", value: "Dharwad, Karnataka" },
  { label: "Works with", value: "MERN, Java, SQL" },
];

export const AboutSection = () => {
  const isDesktop = useMediaQuery("(min-width: 768px)");
  const photo = isDesktop ? { w: 340, h: 420 } : { w: 260, h: 320 };

  return (
    <section id="about" className="relative overflow-hidden px-5 py-20 sm:px-6 md:py-28">
      <div aria-hidden="true" className="orb -right-40 top-1/3 h-96 w-96 bg-primary/20" />

      <div className="relative mx-auto max-w-5xl">
        <SectionHeading index="03" label="About" title="The person behind the commits." />

        <div className="grid items-start gap-12 md:grid-cols-[auto_1fr] md:gap-16">
          <Reveal className="flex justify-center">
            <TiltedCard
              imageSrc="https://i.ibb.co/3mngmRMn/IMG-20250930-WA0007.jpg"
              altText="Portrait of Anish Raja"
              captionText="Anish Raja"
              containerHeight={`${photo.h + 20}px`}
              containerWidth={`${photo.w + 20}px`}
              imageHeight={`${photo.h}px`}
              imageWidth={`${photo.w}px`}
              rotateAmplitude={10}
              scaleOnHover={1.04}
              showMobileWarning={false}
              showTooltip={true}
              autoTilt={true}
              imageClassName="grayscale transition-[filter] duration-700 hover:grayscale-0"
            />
          </Reveal>

          <div>
            <Stagger className="space-y-5 leading-relaxed text-muted-foreground sm:text-lg" gap={0.12}>
              <StaggerItem>
                <p>
                  I'm a <span className="text-foreground">software engineer at ENTNT</span>. I graduated
                  from IIIT Dharwad in 2026 with a B.Tech in Computer Science, where I was a senior web
                  developer for Velocity and an open source developer with MLSA.
                </p>
              </StaggerItem>
              <StaggerItem>
                <p>
                  Most of what I build lives on the backend:{" "}
                  <span className="text-foreground">REST APIs, database schemas, job queues</span> that
                  have to survive a worker crashing halfway through. I'm comfortable taking a project from
                  the database all the way to the React front end, and I practise data structures and
                  algorithms regularly.
                </p>
              </StaggerItem>
            </Stagger>

            <Stagger className="mt-10 grid grid-cols-3 gap-3" gap={0.1} delay={0.2}>
              {stats.map((s) => (
                <StaggerItem
                  key={s.label}
                  className="rounded-2xl border border-border bg-card/60 p-4 text-center backdrop-blur sm:p-5"
                >
                  <CountUp
                    to={s.value}
                    suffix={s.suffix}
                    className="block font-display text-3xl font-extrabold text-foreground sm:text-4xl"
                  />
                  <span className="mt-2 block text-[11px] uppercase leading-snug tracking-wider text-muted-foreground sm:text-xs">
                    {s.label}
                  </span>
                </StaggerItem>
              ))}
            </Stagger>

            <Reveal delay={0.2}>
              <dl className="mt-10 divide-y divide-border border-y border-border">
                {facts.map((f) => (
                  <div key={f.label} className="flex justify-between gap-4 py-3 text-sm">
                    <dt className="text-muted-foreground">{f.label}</dt>
                    <dd className="text-right text-foreground">{f.value}</dd>
                  </div>
                ))}
              </dl>
            </Reveal>
          </div>
        </div>
      </div>
    </section>
  );
};
