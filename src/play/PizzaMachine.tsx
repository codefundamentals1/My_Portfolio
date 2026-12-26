import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { faces } from "@/components/portfolio/portfolioAssets";
import { usePlayZoneMute } from "./shared/mute";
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

type Customer = { id: number; arrivedAt: number };

const customerColors = [
  ["#bd7950", "#3c2b28", "#9ccc88"],
  ["#edb982", "#40312b", "#a2c8e6"],
  ["#8f543f", "#302326", "#eaaa72"],
  ["#e0a27f", "#783b33", "#bdade4"],
  ["#c99466", "#503731", "#e8bb6a"],
  ["#f1c49d", "#886044", "#82c7b7"],
];

const pizzaRemarks = ["Any idea how long?", "I’m starving."];

const PIZZA_STORAGE_KEY = "pz-record-pizza";

function loadPizzaRecord(): { sold: number; earned: number } {
  try {
    const raw = window.localStorage.getItem(PIZZA_STORAGE_KEY);
    if (!raw) return { sold: 0, earned: 0 };
    const parsed = JSON.parse(raw) as { sold?: unknown; earned?: unknown };
    return {
      sold: typeof parsed.sold === "number" && parsed.sold >= 0 ? Math.floor(parsed.sold) : 0,
      earned: typeof parsed.earned === "number" && parsed.earned >= 0 ? Math.floor(parsed.earned) : 0,
    };
  } catch {
    return { sold: 0, earned: 0 };
  }
}

export function PizzaMachine({ active }: { active: boolean }) {
  const { muted, toggleMute: toggleGlobalMute } = usePlayZoneMute();
  const [shop, setShop] = useState(() => {
    const saved = loadPizzaRecord();
    return {
      phase: "idle" as Phase,
      sold: saved.sold,
      earned: saved.earned,
      payment: 0,
      lastSale: 0,
      elapsed: 0,
      customers: [{ id: 0, arrivedAt: 0 }] as Customer[],
      departing: null as Customer | null,
    };
  });
  const { phase, sold, earned, lastSale, elapsed, customers, departing } = shop;
  const prepAudio = useRef<HTMLAudioElement>(null);
  const nextCustomer = customers[0];
  const customerId = nextCustomer?.id;
  const canSell = phase === "ready" && Boolean(nextCustomer);
  const waited = nextCustomer ? elapsed - nextCustomer.arrivedAt : 0;
  const remark = waited >= 7 && (waited - 7) % 12 < 3 &&
    (phase === "idle" || phase === "loaded" || phase === "ready")
    ? pizzaRemarks[(Math.floor((waited - 7) / 12) + (customerId ?? 0)) % pizzaRemarks.length]
    : null;

  useEffect(() => {
    if (!departing) return;
    const timer = window.setTimeout(() => {
      setShop((current) => ({ ...current, departing: null }));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [departing]);

  useEffect(() => {
    if (!active) return;
    const timer = window.setInterval(() => {
      setShop((current) => {
        const elapsed = current.elapsed + 1;
        const arriving = elapsed % 5 === 0 && current.customers.length < customerColors.length;
        const customers = arriving
          ? [...current.customers, { id: elapsed / 5, arrivedAt: elapsed }]
          : current.customers;
        return { ...current, elapsed, customers };
      });
    }, 1000);
    const audio = prepAudio.current;
    return () => {
      window.clearInterval(timer);
      audio?.pause();
    };
  }, [active]);

  useEffect(() => {
    const step = sequence[phase];
    if (!step) return;
    const timer = window.setTimeout(() => {
      setShop((current) => {
        if (current.phase !== phase) return current;
        if (phase !== "selling") return { ...current, phase: step.next };
        const sold = current.sold + 1;
        const earned = current.earned + current.payment;
        try {
          window.localStorage.setItem(PIZZA_STORAGE_KEY, JSON.stringify({ sold, earned }));
        } catch {
          // Ignore storage errors
        }
        return {
          ...current,
          phase: step.next,
          sold,
          earned,
          payment: 0,
          lastSale: current.payment,
          customers: current.customers.slice(1),
          departing: current.customers[0],
        };
      });
    }, step.duration);
    return () => window.clearTimeout(timer);
  }, [phase]);

  function start() {
    setShop((current) => current.phase === "idle" ? { ...current, phase: "feeding" } : current);
  }

  function pullLever() {
    if (phase !== "loaded") return;
    setShop((current) => current.phase === "loaded" ? { ...current, phase: "topping" } : current);
    const audio = prepAudio.current;
    if (!muted && audio) {
      audio.currentTime = 0;
      void audio.play().catch(() => undefined);
    }
  }

  useEffect(() => {
    if (muted) prepAudio.current?.pause();
  }, [muted]);

  function toggleMute() {
    toggleGlobalMute();
  }

  function sell() {
    if (!canSell) return;
    const payment = 5 + Math.floor(Math.random() * 11);
    setShop((current) => current.phase === "ready" && current.customers.length
      ? { ...current, phase: "selling", payment }
      : current);
  }

  const topped = ["topping", "baking", "ready", "selling"].includes(phase);
  const doughQueued = phase === "ready" || phase === "selling";
  const people = departing ? [...customers, departing] : customers;

  return (
    <section className="station" aria-labelledby="pizza-title">
      <audio ref={prepAudio} src="/audio/pizza-prep.mp3" preload="auto" />
      <header className="station-heading">
        <div><h1 id="pizza-title">Pizza Machine</h1></div>
        <button
          className="pizza-mute"
          type="button"
          aria-label="Mute pizza sounds"
          aria-pressed={muted}
          title={muted ? "Unmute sounds" : "Mute sounds"}
          onClick={toggleMute}
        >
          {muted ? <VolumeX size={17} aria-hidden="true" /> : <Volume2 size={17} aria-hidden="true" />}
        </button>
      </header>
      <div className="pizza-machine" data-phase={phase}>
        <div className="pizza-world">
          <div className="pizza-stage">
            <div className="pizza-workbench">
              <span className="pizza-pickup-sign" aria-hidden="true">Pick up</span>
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
                    disabled={!canSell}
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
            <div className="pizza-queue" role="group" aria-label={`${customers.length} in line`}>
              {people.map(({ id }, index) => {
                const [skin, hair, shirt] = customerColors[id % customerColors.length];
                const walkingOut = id === departing?.id;
                const collecting = !walkingOut && index === 0 && phase === "selling";
                return (
                  <div
                    className="pizza-customer"
                    key={id}
                    data-leaving={walkingOut}
                    data-collecting={collecting}
                    data-style={id % 3}
                    style={{ "--place": index, "--skin": skin, "--hair": hair, "--shirt": shirt } as CSSProperties}
                  >
                    <span className="pizza-walker" key={walkingOut ? "exit" : index} aria-hidden="true">
                      <i className="pizza-shoe" /><i className="pizza-shoe" />
                      <i className="pizza-customer-body" />
                      <i className="pizza-customer-arm" />
                      <i className="pizza-customer-head" />
                      {walkingOut && <i className="pizza-takeout" />}
                    </span>
                    {id === customerId && remark && <span className="pizza-speech" role="status">{remark}</span>}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
        <div className="pizza-machine-bar">
          <p className="pizza-status" role="status">
            {phase === "idle" && lastSale ? `Sold for $${lastSale}. Tap the dough to make another.`
              : phase === "ready" && !canSell ? "Pizza ready. Waiting for a customer."
              : messages[phase]}
          </p>
          <div className="pizza-register">
            <span className="pizza-owner"><img src={faces.rest} alt="Anish" /></span>
            <dl className="pizza-tally">
              <div><dt>Pizzas sold</dt><dd>{sold}</dd></div>
              <div><dt>Earned</dt><dd>${earned}</dd></div>
            </dl>
          </div>
        </div>
      </div>
    </section>
  );
}
