import { useCallback, useLayoutEffect, useState } from "react";
import { MotionConfig } from "motion/react";
import { HeroSection } from "@/components/portfolio/HeroSection";
import { ExperienceSection } from "@/components/portfolio/ExperienceSection";
import { ProjectsSection } from "@/components/portfolio/ProjectsSection";
import { AboutSection } from "@/components/portfolio/AboutSection";
import { SkillsSection } from "@/components/portfolio/SkillsSection";
import { ContactSection } from "@/components/portfolio/ContactSection";
import { PortfolioLoading } from "@/components/portfolio/PortfolioLoading";
import { PortfolioIntro } from "@/components/portfolio/PortfolioIntro";
import { usePortfolioStartup } from "@/components/portfolio/usePortfolioStartup";

const Index = () => {
  const assetsReady = usePortfolioStartup();
  const [introStage, setIntroStage] = useState<"playing" | "fading" | "done">("playing");
  const onIntroFade = useCallback(() => setIntroStage("fading"), []);
  const onIntroComplete = useCallback(() => setIntroStage("done"), []);
  const ready = assetsReady && introStage !== "playing";
  const [isReload] = useState(() => {
    const [navigation] = window.performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
    return navigation?.type === "reload";
  });

  useLayoutEffect(() => {
    if (!isReload || ready) return;
    const previousRestoration = window.history.scrollRestoration;
    window.history.scrollRestoration = "manual";

    if (window.location.hash) {
      const { pathname, search } = window.location;
      window.history.replaceState(window.history.state, "", pathname + search);
    }
    window.scrollTo({ top: 0, behavior: "instant" });

    return () => {
      window.history.scrollRestoration = previousRestoration;
    };
  }, [isReload, ready]);

  useLayoutEffect(() => {
    if (!ready) return;
    if (isReload) {
      window.scrollTo({ top: 0, behavior: "instant" });
      return;
    }
    if (!window.location.hash) return;
    const section = document.getElementById(window.location.hash.slice(1));
    section?.scrollIntoView({ behavior: "instant" });
  }, [isReload, ready]);

  if (!assetsReady) return <PortfolioLoading />;
  return (
    // "user": people with Reduce Motion turned on get fades without movement.
    <MotionConfig reducedMotion="user">
      {ready && (
        <div className="relative min-h-screen overflow-x-clip bg-background">
          <main className="relative z-10">
            <HeroSection />
            <AboutSection />
            <ExperienceSection />
            <ProjectsSection />
            <SkillsSection />
          </main>
          <ContactSection />
        </div>
      )}
      {introStage !== "done" && <PortfolioIntro onFadeStart={onIntroFade} onComplete={onIntroComplete} />}
    </MotionConfig>
  );
};

export default Index;
