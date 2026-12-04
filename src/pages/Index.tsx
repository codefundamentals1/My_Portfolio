import { MotionConfig } from "motion/react";
import { Navigation } from "@/components/portfolio/Navigation";
import { HeroSection } from "@/components/portfolio/HeroSection";
import { ExperienceSection } from "@/components/portfolio/ExperienceSection";
import { ProjectsSection } from "@/components/portfolio/ProjectsSection";
import { AboutSection } from "@/components/portfolio/AboutSection";
import { SkillsSection } from "@/components/portfolio/SkillsSection";
import { ContactSection } from "@/components/portfolio/ContactSection";
import { ScrollProgress } from "@/components/motion/ScrollProgress";
import Particles from "@/components/Particles/Particles";
import SplashCursor from "@/components/SplashCursor/SplashCursor";
import { useMediaQuery } from "@/hooks/use-media-query";

const Index = () => {
  // Phones get lighter settings for the same effects, so scrolling stays smooth.
  const isMobile = useMediaQuery("(max-width: 767px)");

  return (
    // "user": people with Reduce Motion turned on get fades without movement.
    <MotionConfig reducedMotion="user">
      <div className="relative min-h-screen overflow-x-clip bg-background">
        <ScrollProgress />

        {/* One fixed particle field behind the whole page. */}
        <div className="pointer-events-none fixed inset-0 z-0" aria-hidden="true">
          <Particles
            particleColors={["#ffffff", "#f2b356"]}
            particleCount={isMobile ? 300 : 600}
            particleSpread={10}
            speed={0.1}
            particleBaseSize={100}
            moveParticlesOnHover={true}
            alphaParticles={true}
            disableRotation={false}
          />
        </div>
        <SplashCursor SIM_RESOLUTION={isMobile ? 64 : 128} DYE_RESOLUTION={isMobile ? 512 : 1440} />

        <Navigation />
        <main className="relative z-10">
          <HeroSection />
          <ExperienceSection />
          <ProjectsSection />
          <AboutSection />
          <SkillsSection />
          <ContactSection />
        </main>
      </div>
    </MotionConfig>
  );
};

export default Index;
