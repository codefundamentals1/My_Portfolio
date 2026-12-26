import { Suspense, lazy, useEffect, useRef, useState } from "react";
import {
  Apple,
  Aperture,
  ArrowLeft,
  ArrowUpRight,
  Bird,
  CarFront,
  Cat,
  CircleDot,
  Coffee,
  Crosshair,
  Footprints,
  Gamepad2,
  Ghost,
  Hammer,
  LayoutGrid,
  Maximize2,
  Orbit,
  Pizza,
  Puzzle,
  Volume2,
  VolumeX,
  Waves,
} from "lucide-react";
import GradientMenu from "@/components/ui/gradient-menu";
import { PortfolioLoading } from "@/components/portfolio/PortfolioLoading";
import { faces, preloadPortrait } from "@/components/portfolio/portfolioAssets";
import { portfolioUrl } from "@/lib/playZoneLinks";
import { GameErrorBoundary } from "./shared/GameErrorBoundary";
import { PlayZoneMuteProvider, usePlayZoneMute } from "./shared/mute";
import { GamesMenuOverlay } from "./GamesMenuOverlay";
import { AvatarStudio } from "./AvatarStudio";
import { SlidePuzzle } from "./SlidePuzzle";
import { FruitSlice } from "./FruitSlice";
import { PizzaMachine } from "./PizzaMachine";
import { RooftopCat } from "./RooftopCat";

const loadChaiTapri = () => import("./ChaiTapri");
const loadBubbleShoot = () => import("./BubbleShoot");
const loadLilyLeap = () => import("./LilyLeap").then((m) => ({ default: m.LilyLeap }));
const loadMazeMunch = () => import("./MazeMunch").then((m) => ({ default: m.MazeMunch }));
const loadDriftRock = () => import("./DriftRock").then((m) => ({ default: m.DriftRock }));
const loadNightLane = () => import("./NightLane").then((m) => ({ default: m.NightLane }));
const loadMetroHop = () => import("./MetroHop").then((m) => ({ default: m.MetroHop }));
const loadSkyGlide = () => import("./SkyGlide").then((m) => ({ default: m.SkyGlide }));
const loadStarDefense = () => import("./StarDefense").then((m) => ({ default: m.StarDefense }));
const loadGardenPop = () => import("./GardenPop").then((m) => ({ default: m.GardenPop }));

const ChaiTapri = lazy(loadChaiTapri);
const BubbleShoot = lazy(loadBubbleShoot);
const LilyLeap = lazy(loadLilyLeap);
const MazeMunch = lazy(loadMazeMunch);
const DriftRock = lazy(loadDriftRock);
const NightLane = lazy(loadNightLane);
const MetroHop = lazy(loadMetroHop);
const SkyGlide = lazy(loadSkyGlide);
const StarDefense = lazy(loadStarDefense);
const GardenPop = lazy(loadGardenPop);

const games = [
  { id: "avatar", title: "Avatar Studio", icon: <Aperture size={20} />, gradientFrom: "#b9a2ff", gradientTo: "#f2a4db" },
  { id: "puzzle", title: "Slide Puzzle", icon: <Puzzle size={20} />, gradientFrom: "#83dfff", gradientTo: "#a7b7ff" },
  { id: "fruit", title: "Fruit Slice", icon: <Apple size={20} />, gradientFrom: "#a9e798", gradientTo: "#e9f6a3" },
  { id: "pizza", title: "Pizza Machine", icon: <Pizza size={20} />, gradientFrom: "#ffc48b", gradientTo: "#ff9ca8" },
  { id: "cat", title: "Rooftop Cat", icon: <Cat size={20} />, gradientFrom: "#ffd2ab", gradientTo: "#f9a9d8" },
  { id: "chai", title: "Chai Tapri", icon: <Coffee size={20} />, gradientFrom: "#f6b26b", gradientTo: "#e07b53" },
  { id: "bubble", title: "Bubble Shoot", icon: <CircleDot size={20} />, gradientFrom: "#94a8ff", gradientTo: "#e691e8" },
  { id: "frogger", title: "Lily Leap", icon: <Waves size={20} />, gradientFrom: "#6ee7b7", gradientTo: "#a3e635" },
  { id: "pacman", title: "Maze Munch", icon: <Ghost size={20} />, gradientFrom: "#fde047", gradientTo: "#f59e0b" },
  { id: "asteroids", title: "Drift Rock", icon: <Orbit size={20} />, gradientFrom: "#7dd3fc", gradientTo: "#818cf8" },
  { id: "racer", title: "Night Lane", icon: <CarFront size={20} />, gradientFrom: "#f87171", gradientTo: "#fb923c" },
  { id: "hopper", title: "Metro Hop", icon: <Footprints size={20} />, gradientFrom: "#86efac", gradientTo: "#38bdf8" },
  { id: "flappy", title: "Sky Glide", icon: <Bird size={20} />, gradientFrom: "#f9a8d4", gradientTo: "#fcd34d" },
  { id: "invaders", title: "Star Defense", icon: <Crosshair size={20} />, gradientFrom: "#a78bfa", gradientTo: "#38bdf8" },
  { id: "mole", title: "Garden Pop", icon: <Hammer size={20} />, gradientFrom: "#fcd34d", gradientTo: "#a3e635" },
] as const;

type Station = (typeof games)[number]["id"];

function StationLoader({ title, overlay = false }: { title: string; overlay?: boolean }) {
  return (
    <section
      className={overlay ? "station station-loader-overlay" : "station"}
      aria-label={`Loading ${title}`}
      aria-busy="true"
    >
      <div className="station-fallback" role="status">
        <span className="station-loading-dot" aria-hidden="true" />
        <p>Loading {title}…</p>
      </div>
    </section>
  );
}

function PlayZoneInner() {
  const [station, setStation] = useState<Station>("avatar");
  const [loading, setLoading] = useState(true);
  const [loadingGame, setLoadingGame] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [fullView, setFullView] = useState(false);
  const menuTriggerRef = useRef<HTMLButtonElement>(null);
  const loadTimerRef = useRef<number | null>(null);
  const { muted, toggleMute } = usePlayZoneMute();

  useEffect(() => {
    void preloadPortrait(faces.rest);
    const timer = window.setTimeout(() => setLoading(false), 2_000);
    return () => {
      window.clearTimeout(timer);
      if (loadTimerRef.current !== null) window.clearTimeout(loadTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!fullView || menuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setFullView(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [fullView, menuOpen]);

  if (loading) return <PortfolioLoading />;

  const activeTitle = games.find((g) => g.id === station)?.title ?? "Game";

  const triggerGameLoader = () => {
    if (loadTimerRef.current !== null) window.clearTimeout(loadTimerRef.current);
    setLoadingGame(true);
    loadTimerRef.current = window.setTimeout(() => {
      loadTimerRef.current = null;
      setLoadingGame(false);
    }, 1_000);
  };

  const openStation = (id: Station, options?: { fullView?: boolean }) => {
    setStation(id);
    if (options?.fullView !== undefined) setFullView(options.fullView);
    setMenuOpen(false);
    triggerGameLoader();
  };

  const closeMenu = () => {
    setMenuOpen(false);
    window.requestAnimationFrame(() => menuTriggerRef.current?.focus());
  };

  const selectFromMenu = (id: Station) => {
    openStation(id, { fullView: true });
  };

  const renderLazy = (node: JSX.Element) => (
    <GameErrorBoundary key={`${station}-${retryKey}`} title={activeTitle} onRetry={() => setRetryKey((k) => k + 1)}>
      <Suspense fallback={<StationLoader title={activeTitle} />}>{node}</Suspense>
    </GameErrorBoundary>
  );

  return (
    <div className="play-zone" data-full-view={fullView}>
      {fullView ? (
        <header className="fullview-bar" aria-label={`${activeTitle} controls`}>
          <button
            type="button"
            className="fullview-btn fullview-exit"
            onClick={() => setFullView(false)}
          >
            <ArrowLeft size={16} aria-hidden="true" />
            <span>Exit</span>
          </button>
          <span className="fullview-title">{activeTitle}</span>
          <button
            type="button"
            className="fullview-btn fullview-mute"
            aria-label={muted ? "Unmute game audio" : "Mute game audio"}
            aria-pressed={muted}
            onClick={toggleMute}
          >
            {muted ? <VolumeX size={16} aria-hidden="true" /> : <Volume2 size={16} aria-hidden="true" />}
            <span>{muted ? "Muted" : "Mute"}</span>
          </button>
        </header>
      ) : (
        <header className="play-header">
          <div className="play-brand"><span><Gamepad2 size={21} /></span><div><strong>Play Zone</strong><small>Anish Raja</small></div></div>
          <GradientMenu<Station> items={games} selected={station} onSelect={(id) => openStation(id)} label="Play Zone games" />
          <div className="play-header-actions">
            <a className="back-link" href={portfolioUrl}>Portfolio <ArrowUpRight size={16} /></a>
            <button
              type="button"
              className="play-icon-btn"
              aria-label={`Open ${activeTitle} in full view`}
              title="Full view"
              onClick={() => setFullView(true)}
            >
              <Maximize2 size={17} aria-hidden="true" />
            </button>
            <button
              ref={menuTriggerRef}
              type="button"
              className="play-icon-btn play-grid-btn"
              aria-label="Open all games menu"
              aria-expanded={menuOpen}
              aria-haspopup="dialog"
              title="All games"
              onClick={() => setMenuOpen(true)}
            >
              <LayoutGrid size={17} aria-hidden="true" />
              <span className="play-grid-label">All games</span>
            </button>
          </div>
        </header>
      )}
      <main className="play-main">
        {station === "avatar" && <AvatarStudio />}
        <div hidden={station !== "puzzle"}><SlidePuzzle /></div>
        {station === "fruit" && <FruitSlice />}
        <div hidden={station !== "pizza"}><PizzaMachine active={station === "pizza" && !loadingGame} /></div>
        {station === "cat" && <RooftopCat />}
        {station === "chai" && renderLazy(<ChaiTapri />)}
        {station === "bubble" && renderLazy(<BubbleShoot />)}
        {station === "frogger" && renderLazy(<LilyLeap />)}
        {station === "pacman" && renderLazy(<MazeMunch />)}
        {station === "asteroids" && renderLazy(<DriftRock />)}
        {station === "racer" && renderLazy(<NightLane />)}
        {station === "hopper" && renderLazy(<MetroHop />)}
        {station === "flappy" && renderLazy(<SkyGlide />)}
        {station === "invaders" && renderLazy(<StarDefense />)}
        {station === "mole" && renderLazy(<GardenPop />)}
        {loadingGame && <StationLoader title={activeTitle} overlay />}
      </main>
      <GamesMenuOverlay<Station>
        open={menuOpen}
        items={games}
        selected={station}
        onSelect={selectFromMenu}
        onClose={closeMenu}
      />
    </div>
  );
}

export function PlayZone() {
  return (
    <PlayZoneMuteProvider>
      <PlayZoneInner />
    </PlayZoneMuteProvider>
  );
}
