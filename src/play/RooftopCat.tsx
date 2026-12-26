import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent } from "react";
import { CloudRain, Moon, Sun, Volume2, VolumeX } from "lucide-react";
import { canPetCat, capacity, changeWeather, createRooftopGame, placeFish, rooftopDeadline, roofs, shelter, startPetting, stopPetting, tickRooftop, wakeCat, type RooftopGame, type Weather } from "./rooftopGame";
import { RooftopAtmosphere } from "./RooftopAtmosphere";
import { usePlayZoneMute } from "./shared/mute";
import "./rooftop-cat.css";

const weatherOptions = [
  { value: "sunny", label: "Sunny", icon: Sun },
  { value: "night", label: "Night", icon: Moon },
  { value: "rain", label: "Rain", icon: CloudRain },
] as const;
const strides = ["one", "two", "three", "two"];

function catStatus({ activity, fullness, fish, weather, position }: RooftopGame) {
  if (activity.kind === "eat") return "Eating a fish…";
  if (activity.kind === "travel") {
    if (activity.target === "shelter") return "Heading for the shelter.";
    return activity.target === "rest" ? "Taking a little walk." : "On her way to a fish.";
  }
  if (weather === "rain") return "Staying dry under the shelter.";
  if (activity.kind === "waking") return "She’s waking up.";
  if (activity.kind === "awake") return "Hold to pet her, or tap a roof to leave a fish.";
  if (activity.kind === "petting") return "She leans into your hand.";
  if (activity.kind === "grooming") return "Cleaning her paws.";
  if (activity.kind === "gazing") return weather === "night" ? "Watching the stars." : "Looking up at the sky.";
  if (activity.kind === "settling") return "Curling up for a nap.";
  if (fullness === capacity) return "Full and napping. Wait until she’s hungry again.";
  if (fish.length) return "A fish is waiting. Tap the cat to wake her.";
  if (position === shelter) return "Napping under the shelter. Tap her to wake her.";
  return "She’s napping. Tap her to wake her.";
}

export function RooftopCat() {
  const [game, setGame] = useState(createRooftopGame);
  const [gesture, setGesture] = useState<"groom" | "stretch">();
  const { muted, toggleMute: toggleGlobalMute } = usePlayZoneMute();
  const catRef = useRef<HTMLButtonElement>(null);
  const sceneRef = useRef<HTMLDivElement>(null);
  const rainAudio = useRef<HTMLAudioElement>(null);
  const meowAudio = useRef<HTMLAudioElement>(null);
  const purrAudio = useRef<HTMLAudioElement>(null);
  const petHold = useRef<number | "keyboard" | null>(null);
  const { activity, facing, fish, fullness, position, weather } = game;
  const travel = activity.kind === "travel" ? activity : undefined;
  const deadline = rooftopDeadline(game);
  const canPet = canPetCat(game);
  const petting = activity.kind === "petting";

  useEffect(() => {
    const rain = rainAudio.current;
    const meow = meowAudio.current;
    const purr = purrAudio.current;
    return () => {
      rain?.pause();
      meow?.pause();
      purr?.pause();
    };
  }, []);

  useEffect(() => {
    if (!petting) {
      petHold.current = null;
      purrAudio.current?.pause();
    }
  }, [petting]);

  useEffect(() => {
    if (!Number.isFinite(deadline)) return;
    const timer = window.setTimeout(() => {
      const now = performance.now();
      setGame((current) => tickRooftop(current, now));
    }, Math.max(0, Math.ceil(deadline - performance.now())) + 1);
    return () => window.clearTimeout(timer);
  }, [deadline]);

  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let timer: number;
    const gust = () => {
      const strength = (weather === "rain" ? 6 : 3) + Math.random() * 7;
      scene.style.setProperty("--wind-angle", `${strength}deg`);
      scene.style.setProperty("--wind-drift", `${Math.round(strength * 2.4)}px`);
      timer = window.setTimeout(gust, 2400 + Math.random() * 3600);
    };
    gust();
    return () => window.clearTimeout(timer);
  }, [weather]);

  useEffect(() => {
    if (activity.kind !== "awake") return;
    let settle: number;
    const cue = window.setTimeout(() => {
      setGesture(Math.random() < 0.5 ? "groom" : "stretch");
      settle = window.setTimeout(() => setGesture(undefined), 800);
    }, 650 + Math.random() * 750);
    return () => {
      window.clearTimeout(cue);
      window.clearTimeout(settle);
      setGesture(undefined);
    };
  }, [activity.kind]);

  useLayoutEffect(() => {
    const cat = catRef.current;
    if (!cat) return;
    const place = (x: number, y: number, lift = 0) => {
      cat.style.transform = `translate3d(calc(${x}cqw - 50%), calc(${y}cqh - ${83 + lift}%), 0)`;
    };
    if (!travel || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      delete cat.dataset.stride;
      const point = travel?.to ?? position;
      place(point.x, point.y);
      return;
    }

    let frame = 0;
    const distance = Math.hypot(travel.to.x - position.x, travel.to.y - position.y);
    const strolling = travel.target === "rest";
    const jumpsGap = !strolling && distance > 10;
    const animate = (now: number) => {
      const elapsed = Math.max(0, now - travel.start);
      const progress = Math.min(1, elapsed / (travel.finish - travel.start));
      const positionProgress = strolling ? progress * progress * (3 - 2 * progress) : progress;
      const airborne = Math.max(0, Math.min(1, (progress - .25) / .52));
      const lift = jumpsGap ? Math.min(42, distance * 1.65) * Math.sin(Math.PI * airborne) ** 2 : 0;
      const runner = strides[Math.floor(elapsed / (strolling ? 180 : 75)) % strides.length];
      const pose = jumpsGap && airborne > 0 && airborne < 1 ? "leap"
        : jumpsGap && progress >= .77 && progress < .93 ? "land" : runner;
      if (cat.dataset.stride !== pose) cat.dataset.stride = pose;
      place(position.x + (travel.to.x - position.x) * positionProgress, position.y + (travel.to.y - position.y) * positionProgress, lift);
      if (progress < 1) frame = window.requestAnimationFrame(animate);
    };
    animate(performance.now());
    return () => window.cancelAnimationFrame(frame);
  }, [travel, position]);
  const canWake = activity.kind === "asleep" && fullness < capacity && weather !== "rain";

  function selectWeather(nextWeather: Weather) {
    const now = performance.now();
    setGame((current) => changeWeather(current, nextWeather, now));
    if (nextWeather === "rain" && !muted) void rainAudio.current?.play().catch(() => {});
    else rainAudio.current?.pause();
  }

  useEffect(() => {
    if (muted) {
      rainAudio.current?.pause();
      meowAudio.current?.pause();
      purrAudio.current?.pause();
    } else if (weather === "rain") {
      void rainAudio.current?.play().catch(() => {});
    } else if (petting) {
      void purrAudio.current?.play().catch(() => {});
    }
  }, [muted, weather, petting]);

  function toggleMute() {
    toggleGlobalMute();
  }

  function beginPetting(hold: number | "keyboard") {
    if (!canPet || petHold.current !== null) return false;
    petHold.current = hold;
    setGame(startPetting);
    const purr = purrAudio.current;
    if (purr && !muted) {
      purr.currentTime = 0;
      void purr.play().catch(() => {});
    }
    return true;
  }

  function releasePetting() {
    if (petHold.current === null) return;
    petHold.current = null;
    purrAudio.current?.pause();
    const now = performance.now();
    setGame((current) => stopPetting(current, now));
  }

  function petWithPointer(event: PointerEvent<HTMLButtonElement>) {
    if (event.button === 0 && beginPetting(event.pointerId)) {
      event.currentTarget.setPointerCapture(event.pointerId);
    }
  }

  function releasePointer(event: PointerEvent<HTMLButtonElement>) {
    if (petHold.current === event.pointerId) releasePetting();
  }

  function wake() {
    if (!canWake) return;
    const now = performance.now();
    setGame((current) => wakeCat(current, now));
    const meow = meowAudio.current;
    if (muted || !meow) return;
    meow.currentTime = 0;
    void meow.play().catch(() => {});
  }

  function feedAt(x: number, y: number) {
    const now = performance.now();
    setGame((current) => placeFish(current, { x, y }, now));
  }

  function clickScene(event: MouseEvent<HTMLButtonElement>) {
    if (event.detail === 0) {
      feedAt(roofs[2].x, roofs[2].y);
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    const x = Math.max(5, Math.min(95, (event.clientX - rect.left) / rect.width * 100));
    const y = (event.clientY - rect.top) / rect.height * 100;
    const roof = roofs.reduce((nearest, item) => Math.abs(item.x - x) < Math.abs(nearest.x - x) ? item : nearest);
    if (y < roof.y - 10) return;
    const ground = 97 - x * 0.1;
    const landingY = y < roof.y + 8 ? Math.max(y, roof.y - 3) : ground;
    feedAt(x, landingY);
  }

  return (
    <section className="station" aria-labelledby="rooftop-title">
      <header className="station-heading">
        <div>
          <h1 id="rooftop-title">Rooftop Cat</h1>
          <p>Tap to wake her, hold to pet her, or leave fish on the roofs.</p>
        </div>
      </header>

      <div className="rooftop-game" data-weather={weather}>
        <img src="/images/rooftop/cat-motion.webp" alt="" hidden />
        <img src="/images/rooftop/cat-relaxed.webp" alt="" hidden />
        <img src="/images/rooftop/cat-petting.webp" alt="" hidden />
        <audio ref={rainAudio} src="/audio/rooftop-rain.mp3" loop preload="none" />
        <audio ref={meowAudio} src="/audio/rooftop-meow.mp3" preload="auto" />
        <audio ref={purrAudio} src="/audio/rooftop-purr.mp3" loop preload="auto" />
        <div className="rooftop-toolbar">
          <div className="rooftop-weather" role="group" aria-label="Weather">
            {weatherOptions.map(({ value, label, icon: Icon }) => (
              <button key={value} className="rooftop-weather-button" type="button" aria-pressed={weather === value}
                onClick={() => selectWeather(value)}
              >
                <Icon size={15} aria-hidden="true" /> {label}
              </button>
            ))}
          </div>
          <p className="rooftop-status" role="status">{catStatus(game)}</p>
          <div className="rooftop-utilities">
            <div className="rooftop-meter">
              <label htmlFor="rooftop-fullness">Fullness</label>
              <progress id="rooftop-fullness" max={capacity} value={fullness} />
              <span aria-hidden="true">{fullness}/{capacity}</span>
            </div>
            <button
              className="rooftop-mute"
              type="button"
              aria-label="Mute rooftop sounds"
              aria-pressed={muted}
              title={muted ? "Unmute sounds" : "Mute sounds"}
              onClick={toggleMute}
            >
              {muted ? <VolumeX size={16} aria-hidden="true" /> : <Volume2 size={16} aria-hidden="true" />}
            </button>
          </div>
        </div>
        <div className="rooftop-world">
          <div ref={sceneRef} className="rooftop-scene" role="group" aria-label="Japanese neighborhood rooftops">
            <button type="button" className="rooftop-placement" aria-label="Place fish on the scene" onClick={clickScene}>
              <img className="rooftop-neighborhood" src="/images/rooftop/neighborhood.webp" alt="" draggable={false} />
            </button>
            <RooftopAtmosphere weather={weather} />
            {roofs.map(({ x, y }, index) => (
              <button
                key={index}
                type="button"
                className="rooftop-roof"
                style={{ left: `${x}%`, top: `${y}%` }}
                aria-label={`Place fish on roof ${index + 1}`}
                onClick={() => feedAt(x, y)}
              >
                <span aria-hidden="true" />
              </button>
            ))}
            {fish.map((item) => (
              <span
                key={item.id}
                className="rooftop-fish"
                data-eating={activity.kind === "eat" && activity.target === item.id}
                style={{ left: `${item.x}%`, top: `${item.y}%` }}
                aria-hidden="true"
              >🐟</span>
            ))}
            <button
              ref={catRef}
              type="button"
              className="rooftop-cat"
              data-activity={activity.kind}
              data-pace={travel?.target === "rest" ? "walk" : undefined}
              data-gesture={activity.kind === "awake" ? gesture : undefined}
              aria-label={canWake ? "Wake the cat" : canPet || petting ? "Hold to pet the cat" : "Rooftop cat"}
              aria-disabled={!canWake && !canPet && !petting}
              style={{ "--cat-facing": facing } as CSSProperties}
              onClick={wake}
              onPointerDown={petWithPointer}
              onPointerUp={releasePointer}
              onPointerCancel={releasePointer}
              onLostPointerCapture={releasePointer}
              onBlur={releasePetting}
              onContextMenu={(event) => event.preventDefault()}
              onKeyDown={(event) => {
                if (event.key !== " " || (!canPet && !petting)) return;
                event.preventDefault();
                if (!event.repeat) beginPetting("keyboard");
              }}
              onKeyUp={(event) => {
                if (event.key !== " " || petHold.current !== "keyboard") return;
                event.preventDefault();
                releasePetting();
              }}
            >
              <span className="rooftop-cat-pose" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
