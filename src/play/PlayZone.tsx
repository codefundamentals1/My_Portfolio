import { useEffect, useState } from "react";
import { Apple, ArrowUpRight, Aperture, Cat, Gamepad2, Pizza, Puzzle } from "lucide-react";
import GradientMenu from "@/components/ui/gradient-menu";
import { PortfolioLoading } from "@/components/portfolio/PortfolioLoading";
import { faces, preloadPortrait } from "@/components/portfolio/portfolioAssets";
import { portfolioUrl } from "@/lib/playZoneLinks";
import { AvatarStudio } from "./AvatarStudio";
import { SlidePuzzle } from "./SlidePuzzle";
import { FruitSlice } from "./FruitSlice";
import { PizzaMachine } from "./PizzaMachine";
import { RooftopCat } from "./RooftopCat";

const games = [
  { id: "avatar", title: "Avatar Studio", icon: <Aperture size={20} />, gradientFrom: "#b9a2ff", gradientTo: "#f2a4db" },
  { id: "puzzle", title: "Slide Puzzle", icon: <Puzzle size={20} />, gradientFrom: "#83dfff", gradientTo: "#a7b7ff" },
  { id: "fruit", title: "Fruit Slice", icon: <Apple size={20} />, gradientFrom: "#a9e798", gradientTo: "#e9f6a3" },
  { id: "pizza", title: "Pizza Machine", icon: <Pizza size={20} />, gradientFrom: "#ffc48b", gradientTo: "#ff9ca8" },
  { id: "cat", title: "Rooftop Cat", icon: <Cat size={20} />, gradientFrom: "#ffd2ab", gradientTo: "#f9a9d8" },
] as const;

type Station = (typeof games)[number]["id"];

export function PlayZone() {
  const [station, setStation] = useState<Station>("avatar");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void preloadPortrait(faces.rest);
    const timer = window.setTimeout(() => setLoading(false), 2_000);
    return () => window.clearTimeout(timer);
  }, []);

  if (loading) return <PortfolioLoading />;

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
      </main>
    </div>
  );
}
