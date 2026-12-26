import { Suspense, lazy, useEffect, useState } from "react";
import {
  Apple,
  Aperture,
  ArrowUpRight,
  Cat,
  CircleDot,
  Coffee,
  Gamepad2,
  Pizza,
  Puzzle,
} from "lucide-react";
import GradientMenu from "@/components/ui/gradient-menu";
import { PortfolioLoading } from "@/components/portfolio/PortfolioLoading";
import { faces, preloadPortrait } from "@/components/portfolio/portfolioAssets";
import { portfolioUrl } from "@/lib/playZoneLinks";
import { GameErrorBoundary } from "./shared/GameErrorBoundary";
import { AvatarStudio } from "./AvatarStudio";
import { SlidePuzzle } from "./SlidePuzzle";
import { FruitSlice } from "./FruitSlice";
import { PizzaMachine } from "./PizzaMachine";
import { RooftopCat } from "./RooftopCat";

const loadChaiTapri = () => import("./ChaiTapri");
const loadBubbleShoot = () => import("./BubbleShoot");

const ChaiTapri = lazy(loadChaiTapri);
const BubbleShoot = lazy(loadBubbleShoot);

const games = [
  { id: "avatar", title: "Avatar Studio", icon: <Aperture size={20} />, gradientFrom: "#b9a2ff", gradientTo: "#f2a4db" },
  { id: "puzzle", title: "Slide Puzzle", icon: <Puzzle size={20} />, gradientFrom: "#83dfff", gradientTo: "#a7b7ff" },
  { id: "fruit", title: "Fruit Slice", icon: <Apple size={20} />, gradientFrom: "#a9e798", gradientTo: "#e9f6a3" },
  { id: "pizza", title: "Pizza Machine", icon: <Pizza size={20} />, gradientFrom: "#ffc48b", gradientTo: "#ff9ca8" },
  { id: "cat", title: "Rooftop Cat", icon: <Cat size={20} />, gradientFrom: "#ffd2ab", gradientTo: "#f9a9d8" },
  { id: "chai", title: "Chai Tapri", icon: <Coffee size={20} />, gradientFrom: "#f6b26b", gradientTo: "#e07b53" },
  { id: "bubble", title: "Bubble Shoot", icon: <CircleDot size={20} />, gradientFrom: "#94a8ff", gradientTo: "#e691e8" },
] as const;

type Station = (typeof games)[number]["id"];

function StationLoader({ title }: { title: string }) {
  return (
    <section className="station" aria-label={`Loading ${title}`}>
      <div className="station-fallback" role="status">
        <span className="station-loading-dot" aria-hidden="true" />
        <p>Loading {title}…</p>
      </div>
    </section>
  );
}

export function PlayZone() {
  const [station, setStation] = useState<Station>("avatar");
  const [loading, setLoading] = useState(true);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    void preloadPortrait(faces.rest);
    const timer = window.setTimeout(() => setLoading(false), 2_000);
    return () => window.clearTimeout(timer);
  }, []);

  if (loading) return <PortfolioLoading />;

  const activeTitle = games.find((g) => g.id === station)?.title ?? "Game";

  const renderLazy = (node: JSX.Element) => (
    <GameErrorBoundary key={`${station}-${retryKey}`} title={activeTitle} onRetry={() => setRetryKey((k) => k + 1)}>
      <Suspense fallback={<StationLoader title={activeTitle} />}>{node}</Suspense>
    </GameErrorBoundary>
  );

  return (
    <div className="play-zone">
      <header className="play-header">
        <div className="play-brand"><span><Gamepad2 size={21} /></span><div><strong>Play Zone</strong><small>Anish Raja</small></div></div>
        <GradientMenu<Station> items={games} selected={station} onSelect={setStation} label="Play Zone games" />
        <a className="back-link" href={portfolioUrl}>Portfolio <ArrowUpRight size={16} /></a>
      </header>
      <main className="play-main">
        {station === "avatar" && <AvatarStudio />}
        <div hidden={station !== "puzzle"}><SlidePuzzle /></div>
        {station === "fruit" && <FruitSlice />}
        <div hidden={station !== "pizza"}><PizzaMachine active={station === "pizza"} /></div>
        {station === "cat" && <RooftopCat />}
        {station === "chai" && renderLazy(<ChaiTapri />)}
        {station === "bubble" && renderLazy(<BubbleShoot />)}
      </main>
    </div>
  );
}
