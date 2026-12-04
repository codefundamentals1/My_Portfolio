import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUpRight, Menu, X } from "lucide-react";
import { ease } from "@/components/motion/presets";
import { links } from "./links";

const navItems = [
  { label: "Experience", id: "experience" },
  { label: "Work", id: "work" },
  { label: "About", id: "about" },
  { label: "Skills", id: "skills" },
  { label: "Contact", id: "contact" },
];

/** Tracks which section is currently in the middle of the screen. */
const useActiveSection = () => {
  const [active, setActive] = useState("home");
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setActive(e.target.id)),
      { rootMargin: "-45% 0px -50% 0px" },
    );
    ["home", ...navItems.map((n) => n.id)].forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, []);
  return active;
};

export const Navigation = () => {
  const [isOpen, setIsOpen] = useState(false);
  const active = useActiveSection();

  return (
    <motion.header
      className="fixed inset-x-0 top-3 z-40 flex justify-center px-3 sm:top-4"
      initial={{ y: -80, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.8, ease, delay: 0.2 }}
    >
      <div className="w-full md:w-auto">
        <nav className="flex items-center gap-1 rounded-full border border-border bg-background/70 p-1.5 shadow-[0_8px_30px_rgb(0_0_0/0.4)] backdrop-blur-xl">
          <a
            href="#home"
            className="rounded-full px-3 py-1.5 font-display text-base font-extrabold tracking-tight text-foreground md:mr-1"
          >
            AR<span className="text-primary">.</span>
          </a>

          <div className="hidden items-center md:flex">
            {navItems.map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                className={`relative rounded-full px-3.5 py-1.5 text-sm transition-colors ${
                  active === item.id ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {active === item.id && (
                  <motion.span
                    layoutId="nav-active"
                    className="absolute inset-0 rounded-full bg-secondary"
                    transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  />
                )}
                <span className="relative">{item.label}</span>
              </a>
            ))}
          </div>

          <a
            href={`mailto:${links.email}`}
            className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-foreground px-4 py-1.5 text-sm font-medium text-background transition-opacity hover:opacity-90 md:ml-2"
          >
            Email me
            <ArrowUpRight size={14} />
          </a>

          <button
            type="button"
            className="rounded-full p-2 text-muted-foreground hover:text-foreground md:hidden"
            onClick={() => setIsOpen(!isOpen)}
            aria-label={isOpen ? "Close menu" : "Open menu"}
            aria-expanded={isOpen}
          >
            {isOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </nav>

        <AnimatePresence>
          {isOpen && (
            <motion.div
              className="mt-2 overflow-hidden rounded-3xl border border-border bg-background/90 p-2 backdrop-blur-xl md:hidden"
              initial={{ opacity: 0, y: -10, filter: "blur(8px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: -10, filter: "blur(8px)" }}
              transition={{ duration: 0.3, ease }}
            >
              {navItems.map((item, i) => (
                <motion.a
                  key={item.id}
                  href={`#${item.id}`}
                  onClick={() => setIsOpen(false)}
                  className={`flex items-center justify-between rounded-2xl px-4 py-3.5 text-lg ${
                    active === item.id ? "bg-secondary text-foreground" : "text-foreground/80"
                  }`}
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.04 * i, duration: 0.3, ease }}
                >
                  {item.label}
                  <span className="font-mono text-xs text-muted-foreground">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                </motion.a>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.header>
  );
};
