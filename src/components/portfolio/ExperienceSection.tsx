import { useRef } from "react";
import { revealOffset, useScrollReveal } from "./scrollReveal";

const experience = [
  {
    organization: "ENTNT",
    positions: [
      { title: "Software Engineer (Full-time)", dates: "Jun 2026 – Present" },
      { title: "Software Engineer Intern", dates: "Dec 2025 – May 2026" },
    ],
  },
  {
    organization: "MLSA IIIT Dharwad",
    location: "Dharwad, Karnataka",
    positions: [{ title: "Open Source Developer", dates: "Nov 2024 – Jul 2025" }],
  },
  {
    organization: "Velocity, IIIT Dharwad",
    location: "Dharwad, Karnataka",
    positions: [{ title: "Senior Web Developer", dates: "Apr 2023 – Apr 2025" }],
  },
];

export const ExperienceSection = () => {
  const section = useRef<HTMLElement>(null);
  useScrollReveal(section);

  return (
    <section ref={section} id="experience" aria-labelledby="experience-heading" className="experience-section">
      <h2 id="experience-heading" className="experience-heading" data-scroll-reveal="" style={revealOffset(0, 40)}>
        Experience
      </h2>

      <ol className="experience-list">
        {experience.map(({ organization, positions, location }, index) => (
          <li key={organization} className="experience-entry" data-scroll-reveal="" style={revealOffset(0, 30, index * 100)}>
            <span className="experience-number" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
            <div className="experience-details">
              <h3>{organization}</h3>
              <div>
                <ul className="experience-roles">
                  {positions.map(({ title, dates }) => (
                    <li key={dates}>
                      <span>{title}</span>
                      <span className="experience-dates">{dates}</span>
                    </li>
                  ))}
                </ul>
                {location && <p className="experience-location">{location}</p>}
              </div>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
};
