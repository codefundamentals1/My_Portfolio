import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent } from "react";
import { capacity, createRooftopGame, placeFish, rooftopDeadline, roofs, tickRooftop, wakeCat, type RooftopGame } from "./rooftopGame";
import "./rooftop-cat.css";

function catStatus({ activity, fullness, fish }: RooftopGame) {
  if (activity.kind === "eat") return "Eating a fish…";
  if (activity.kind === "jump") return "On her way to a fish.";
  if (activity.kind === "waking") return "She’s waking up.";
  if (activity.kind === "awake") return "She’s awake. Tap a roof to leave a fish.";
  if (fullness === capacity) return "Full and napping. Wait until she’s hungry again.";
  if (fish.length) return "A fish is waiting. Tap the cat to wake her.";
  return "She’s napping. Tap her to wake her.";
}

export function RooftopCat() {
  const [game, setGame] = useState(createRooftopGame);
  const catRef = useRef<HTMLButtonElement>(null);
  const { activity, facing, fish, fullness, position } = game;
  const jump = activity.kind === "jump" ? activity : undefined;
  const deadline = rooftopDeadline(game);

  useEffect(() => {
    if (!Number.isFinite(deadline)) return;
    const timer = window.setTimeout(() => {
      const now = performance.now();
      setGame((current) => tickRooftop(current, now));
    }, Math.max(0, Math.ceil(deadline - performance.now())) + 1);
    return () => window.clearTimeout(timer);
  }, [deadline]);

  useLayoutEffect(() => {
    const cat = catRef.current;
    if (!cat) return;
    const place = (x: number, y: number, lift = 0) => {
      cat.style.transform = `translate3d(calc(${x}cqw - 50%), calc(${y}cqh - ${83 + lift}%), 0)`;
    };
    if (!jump || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const point = jump?.to ?? position;
      place(point.x, point.y);
      return;
    }

    let frame = 0;
    const animate = (now: number) => {
      const progress = Math.max(0, Math.min(1, (now - jump.start) / (jump.finish - jump.start)));
      const lift = 42 * Math.sin(Math.PI * progress) ** 2;
      place(position.x + (jump.to.x - position.x) * progress, position.y + (jump.to.y - position.y) * progress, lift);
      if (progress < 1) frame = window.requestAnimationFrame(animate);
    };
    animate(performance.now());
    return () => window.cancelAnimationFrame(frame);
  }, [jump, position]);
  const canWake = activity.kind === "asleep" && fullness < capacity;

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
          <p>Tap the cat to wake her. Leave fish on the roofs and watch her hop over for dinner.</p>
        </div>
      </header>

      <div className="rooftop-game">
        <div className="rooftop-toolbar">
          <p className="rooftop-status" role="status">{catStatus(game)}</p>
          <div className="rooftop-meter">
            <label htmlFor="rooftop-fullness">Fullness</label>
            <progress id="rooftop-fullness" max={capacity} value={fullness} />
            <span aria-hidden="true">{fullness}/{capacity}</span>
          </div>
        </div>
        <div className="rooftop-world">
          <div className="rooftop-scene" role="group" aria-label="Japanese neighborhood rooftops">
            <button type="button" className="rooftop-placement" aria-label="Place fish on the scene" onClick={clickScene}>
              <img className="rooftop-neighborhood" src="/images/rooftop/neighborhood.webp" alt="" draggable={false} />
            </button>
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
              aria-label={canWake ? "Wake the cat" : "Rooftop cat"}
              aria-disabled={!canWake}
              style={{ "--cat-facing": facing } as CSSProperties}
              onClick={() => {
                const now = performance.now();
                setGame((current) => wakeCat(current, now));
              }}
            >
              <span className="rooftop-cat-pose" aria-hidden="true" />
              {activity.kind === "asleep" && <span className="rooftop-zzz" aria-hidden="true">Z<span>z</span></span>}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
