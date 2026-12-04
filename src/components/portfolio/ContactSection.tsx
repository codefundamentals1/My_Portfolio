import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUpRight, Check, Copy, Github, Linkedin, Mail } from "lucide-react";
import { BlurText, Reveal, Stagger, StaggerItem } from "@/components/motion/Reveal";
import { links } from "./links";

const channels = [
  { label: "GitHub", value: "codefundamentals1", href: links.github, icon: Github },
  { label: "LinkedIn", value: "anish-raja", href: links.linkedin, icon: Linkedin },
];

const timeFormat = new Intl.DateTimeFormat("en-IN", {
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
  timeZone: "Asia/Kolkata",
});

/** Current time in India, ticking every second. */
const useIndiaTime = () => {
  const [now, setNow] = useState(() => timeFormat.format(new Date()));
  useEffect(() => {
    const id = setInterval(() => setNow(timeFormat.format(new Date())), 1000);
    return () => clearInterval(id);
  }, []);
  return now;
};

const CopyEmail = () => {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(links.email);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      window.location.href = `mailto:${links.email}`;
    }
  };

  return (
    <button
      type="button"
      onClick={copy}
      className="inline-flex items-center gap-2 rounded-full border border-border px-5 py-3 text-sm text-foreground transition-colors hover:border-muted-foreground/50"
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={copied ? "done" : "copy"}
          className="inline-flex items-center gap-2"
          initial={{ opacity: 0, y: 6, filter: "blur(4px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          exit={{ opacity: 0, y: -6, filter: "blur(4px)" }}
          transition={{ duration: 0.2 }}
        >
          {copied ? <Check size={16} className="text-primary" /> : <Copy size={16} />}
          {copied ? "Copied" : "Copy email"}
        </motion.span>
      </AnimatePresence>
    </button>
  );
};

export const ContactSection = () => {
  const time = useIndiaTime();

  return (
    <section id="contact" className="relative overflow-hidden px-5 pb-10 pt-20 sm:px-6 md:pb-12 md:pt-28">
      <div aria-hidden="true" className="orb left-1/2 top-24 h-96 w-96 -translate-x-1/2 bg-primary/25" />

      <div className="relative mx-auto max-w-5xl text-center">
        <Reveal>
          <p className="mb-5 font-mono text-xs uppercase tracking-[0.25em] text-muted-foreground">
            <span className="text-primary">05</span>
            <span className="mx-2 text-border">/</span>
            Contact
          </p>
        </Reveal>

        <h2 className="font-display text-5xl font-extrabold leading-[0.95] tracking-tight text-foreground sm:text-6xl md:text-8xl">
          <BlurText text="Let's build" className="block" delay={0.1} />
          <BlurText text="something." className="block text-muted-foreground" delay={0.3} />
        </h2>

        <Reveal delay={0.3}>
          <p className="mx-auto mt-8 max-w-lg leading-relaxed text-muted-foreground sm:text-lg">
            Whether it's a role, a project or a question about something I've built, email is the
            quickest way to reach me.
          </p>
        </Reveal>

        <Reveal delay={0.4} className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <a
            href={`mailto:${links.email}`}
            className="group inline-flex max-w-full items-center gap-2 rounded-full bg-foreground px-6 py-3 text-sm font-medium text-background transition-transform hover:scale-[1.03] sm:text-base"
          >
            <Mail size={18} />
            <span className="truncate">{links.email}</span>
            <ArrowUpRight size={16} className="shrink-0 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          </a>
          <CopyEmail />
        </Reveal>

        <Stagger className="mx-auto mt-12 grid max-w-xl gap-3 sm:grid-cols-2" gap={0.1} delay={0.2}>
          {channels.map((c) => (
            <StaggerItem key={c.label}>
              <a
                href={c.href}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 rounded-2xl border border-border bg-card/60 p-4 text-left backdrop-blur transition-colors hover:border-muted-foreground/40"
              >
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-secondary text-foreground">
                  <c.icon size={18} />
                </span>
                <span className="flex-1">
                  <span className="block text-xs text-muted-foreground">{c.label}</span>
                  <span className="text-sm text-foreground">{c.value}</span>
                </span>
                <ArrowUpRight size={16} className="text-muted-foreground" />
              </a>
            </StaggerItem>
          ))}
        </Stagger>

        <footer className="mt-20 flex flex-col items-center justify-between gap-3 border-t border-border pt-6 text-sm text-muted-foreground sm:flex-row md:mt-28">
          <span>
            © {new Date().getFullYear()} Anish Raja
          </span>
          <span className="inline-flex items-center gap-2 font-mono text-xs">
            <span className="h-1.5 w-1.5 rounded-full bg-primary" />
            Dharwad, India · {time} IST
          </span>
        </footer>
      </div>
    </section>
  );
};
