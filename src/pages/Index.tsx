import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import { MotionConfig } from "motion/react";
import { HeroSection } from "@/components/portfolio/HeroSection";
import { ExperienceSection } from "@/components/portfolio/ExperienceSection";
import { ProjectsSection } from "@/components/portfolio/ProjectsSection";
import { AboutSection } from "@/components/portfolio/AboutSection";
import { SkillsSection } from "@/components/portfolio/SkillsSection";
import { ContactSection } from "@/components/portfolio/ContactSection";
import { TiaAssistant } from "@/components/portfolio/TiaAssistant";
import { PortfolioLoading } from "@/components/portfolio/PortfolioLoading";
import { PortfolioIntro } from "@/components/portfolio/PortfolioIntro";
import { usePortfolioStartup } from "@/components/portfolio/usePortfolioStartup";

const Index = () => {
  const assetsReady = usePortfolioStartup();
  const [introStage, setIntroStage] = useState<"playing" | "fading" | "done">("playing");
  const [portfolioWarm, setPortfolioWarm] = useState(false);
  const onIntroFade = useCallback(() => setIntroStage("fading"), []);
  const onIntroComplete = useCallback(() => setIntroStage("done"), []);
  const introActive = introStage !== "done";
  const [isReload] = useState(() => {
    const [navigation] = window.performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
    return navigation?.type === "reload";
  });

  // Wait two painted frames after mounting the hidden portfolio so WebGL shaders finish compiling behind the intro.
  useEffect(() => {
    if (!assetsReady) return;
    let raf1 = 0;
    let raf2 = 0;
    const warmFallback = window.setTimeout(() => setPortfolioWarm(true), 600);
    raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        window.clearTimeout(warmFallback);
        setPortfolioWarm(true);
      });
    });
    return () => {
      window.clearTimeout(warmFallback);
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
    };
  }, [assetsReady]);

  useLayoutEffect(() => {
    if (!isReload || !introActive) return;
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
  }, [isReload, introActive]);

  useLayoutEffect(() => {
    if (!assetsReady || introStage === "playing") return;
    if (isReload) {
      window.scrollTo({ top: 0, behavior: "instant" });
      return;
    }
    if (!window.location.hash) return;
    const section = document.getElementById(window.location.hash.slice(1));
    section?.scrollIntoView({ behavior: "instant" });
  }, [isReload, assetsReady, introStage]);

  if (!assetsReady) return <PortfolioLoading />;
  return (
    // "user": people with Reduce Motion turned on get fades without movement.
    <MotionConfig reducedMotion="user">
      {/* Pre-mount behind the opaque intro so WebGL & textures are warm before the reveal — zero stall on older phones. */}
      <div
        className="relative min-h-screen overflow-x-clip bg-background"
        aria-hidden={introStage === "playing"}
        style={introStage === "playing" ? { pointerEvents: "none" } : undefined}
      >
        <main className="relative z-10">
          <HeroSection />
          <AboutSection />
          <ExperienceSection />
          <ProjectsSection />
          <SkillsSection />
        </main>
        <ContactSection />
        <TiaAssistant introActive={introActive} />
      </div>
      {introActive && (
        <PortfolioIntro
          warming={!portfolioWarm}
          onFadeStart={onIntroFade}
          onComplete={onIntroComplete}
        />
      )}
    </MotionConfig>
  );
};

export default Index;
