import { motion } from "motion/react";
import { ease } from "@/components/motion/presets";

const sectionLinks = [
  { label: "About", id: "about" },
  { label: "Work", id: "work" },
  { label: "Skills", id: "skills" },
  { label: "Contact", id: "contact" },
];

export const Navigation = () => (
  <motion.nav
    aria-label="Portfolio sections"
    className="hero-section-links"
    initial={{ opacity: 0, y: -20 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.7, ease }}
  >
    {sectionLinks.map(({ label, id }) => (
      <a key={id} href={`#${id}`}>{label}</a>
    ))}
  </motion.nav>
);
