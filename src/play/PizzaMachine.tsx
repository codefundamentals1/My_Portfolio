import { useEffect, useState, type CSSProperties } from "react";
import "./pizza.css";

type Phase = "idle" | "feeding" | "loaded" | "topping" | "baking" | "ready" | "selling";

const sequence: Partial<Record<Phase, { next: Phase; duration: number }>> = {
  feeding: { next: "loaded", duration: 700 },
  topping: { next: "baking", duration: 950 },
  baking: { next: "ready", duration: 1450 },
  selling: { next: "idle", duration: 1150 },
};

const messages: Record<Phase, string> = {
  idle: "Click the dough to start.",
  feeding: "Feeding the dough into the oven.",
  loaded: "Pull the lever to start preparing the pizza.",
  topping: "Adding sauce, cheese, and pepperoni.",
  baking: "Baking the pizza.",
  ready: "Pizza ready. Press the green button to sell it.",
  selling: "Sending the pizza down the conveyor.",
};

const toppings = [
  [28, 43], [50, 28], [72, 40], [43, 53], [64, 59], [30, 68], [55, 75],
];

export function PizzaMachine() {
  const [{ phase, sold }, setMachine] = useState<{ phase: Phase; sold: number }>({ phase: "idle", sold: 0 });

  useEffect(() => {
    const step = sequence[phase];
    if (!step) return;
    const timer = window.setTimeout(() => {
      setMachine((current) => ({
        phase: step.next,
        sold: current.sold + (phase === "selling" ? 1 : 0),
      }));
    }, step.duration);
    return () => window.clearTimeout(timer);
  }, [phase]);

  function start() {
    setMachine((current) => current.phase === "idle" ? { ...current, phase: "feeding" } : current);
  }

  function pullLever() {
    setMachine((current) => current.phase === "loaded" ? { ...current, phase: "topping" } : current);
  }

  function sell() {
    setMachine((current) => current.phase === "ready" ? { ...current, phase: "selling" } : current);
  }

  const topped = ["topping", "baking", "ready", "selling"].includes(phase);
  const doughQueued = phase === "ready" || phase === "selling";

  return (
    <section className="station" aria-labelledby="pizza-title">
      <header className="station-heading">
        <div><h1 id="pizza-title">Pizza Machine</h1></div>
      </header>
      <div className="pizza-machine" data-phase={phase}>
        <div className="pizza-world">
          <div className="pizza-stage">
            <div className="pizza-input-tray" aria-hidden="true" />
            <div className="pizza-conveyor" aria-hidden="true">
              <span className="pizza-roller" /><span className="pizza-roller" />
            </div>
            <button
              type="button"
              className="pizza-dough-button"
              onClick={start}
              disabled={phase !== "idle"}
              data-visible={phase === "idle" || doughQueued}
              data-queued={doughQueued}
            >
              <span className="pizza-dough-shape" aria-hidden="true" />
              <span>Dough</span>
            </button>
            <button
              type="button"
              className="pizza-lever"
              aria-label="Pull lever"
              title="Pull lever"
              onClick={pullLever}
              disabled={phase !== "loaded"}
              data-pulled={phase === "topping" || phase === "baking"}
            >
              <span className="pizza-lever-arm" aria-hidden="true" />
            </button>
            <div className="pizza-oven">
              <div className="pizza-oven-panel">
                <span className="pizza-oven-dial" aria-hidden="true" />
                <button
                  type="button"
                  className="pizza-sale-button"
                  aria-label="Sell pizza"
                  title="Sell pizza"
                  onClick={sell}
                  disabled={phase !== "ready"}
                />
              </div>
              <div className="pizza-chamber" aria-hidden="true">
                <span className="pizza-burner" />
                <span className="pizza-flames"><i /><i /><i /></span>
              </div>
            </div>
            <div className="pizza-pie" data-topped={topped} aria-hidden="true">
              <div className="pizza-cheese" />
              {toppings.map(([x, y], index) => (
                <span
                  key={index}
                  className="pizza-pepperoni"
                  style={{ "--x": `${x}%`, "--y": `${y}%`, "--piece": index } as CSSProperties}
                />
              ))}
            </div>
          </div>
        </div>
        <div className="pizza-machine-bar">
          <p className="pizza-status" role="status">
            {phase === "idle" && sold > 0 ? "Pizza sold. Click the dough to make another." : messages[phase]}
          </p>
          <dl className="pizza-tally">
            <dt>Pizzas sold</dt>
            <dd>{String(sold).padStart(3, "0")}</dd>
          </dl>
        </div>
      </div>
    </section>
  );
}
