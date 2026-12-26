import { useCallback, useEffect, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import { ArcadeSynth, loadBestScore, saveBestScore } from "./shared/arcade";
import { usePlayZoneMute } from "./shared/mute";
import "./shared/arcade.css";
import "./garden-pop.css";

const ROUND_SECONDS = 30;
const BEST_KEY = "pz-best-whack";

type Kind = "none" | "normal" | "gold" | "bomb";
type Slot = { kind: Kind; up: boolean; bonked: boolean; pop: { id: number; text: string; bad: boolean } | null };

const emptySlots = (): Slot[] => Array.from({ length: 9 }, () => ({ kind: "none", up: false, bonked: false, pop: null }));

function CritterSvg({ kind }: { kind: Kind }) {
  if (kind === "bomb") {
    return (
      <svg viewBox="0 0 80 80" className="garden-svg" aria-hidden="true">
        <line x1="40" y1="22" x2="50" y2="10" stroke="#f59e0b" strokeWidth="4" strokeLinecap="round" />
        <circle cx="52" cy="9" r="5" fill="#fef08a" />
        <circle cx="40" cy="46" r="24" fill="#1e2433" stroke="#fb7185" strokeWidth="3" />
        <rect x="33" y="20" width="14" height="7" rx="3" fill="#475569" />
        <circle cx="32" cy="42" r="3" fill="#fb7185" />
        <circle cx="48" cy="42" r="3" fill="#fb7185" />
        <path d="M32 54 Q40 48 48 54" stroke="#fb7185" strokeWidth="3" fill="none" strokeLinecap="round" />
      </svg>
    );
  }
  const gold = kind === "gold";
  return (
    <svg viewBox="0 0 80 80" className="garden-svg" aria-hidden="true">
      {gold && (
        <path d="M27 21 L32 10 L40 18 L48 10 L53 21 Z" fill="#fcd34d" stroke="#b45309" strokeWidth="2" strokeLinejoin="round" />
      )}
      <circle cx="24" cy="28" r="7" fill={gold ? "#f59e0b" : "#9c6b43"} />
      <circle cx="56" cy="28" r="7" fill={gold ? "#f59e0b" : "#9c6b43"} />
      <path d="M18 72 V42 C18 26 28 20 40 20 C52 20 62 26 62 42 V72 Z" fill={gold ? "#fbbf24" : "#b07d52"} />
      <ellipse cx="40" cy="49" rx="14" ry="11" fill={gold ? "#fef3c7" : "#f1dfc8"} />
      <circle cx="31" cy="36" r="3.4" fill="#18181b" />
      <circle cx="49" cy="36" r="3.4" fill="#18181b" />
      <circle cx="32" cy="35" r="1.2" fill="#fff" />
      <circle cx="50" cy="35" r="1.2" fill="#fff" />
      <ellipse cx="40" cy="45" rx="5.5" ry="3.8" fill="#fb7185" />
      <rect x="35.5" y="51" width="4" height="6" rx="1" fill="#fff" />
      <rect x="40.5" y="51" width="4" height="6" rx="1" fill="#fff" />
    </svg>
  );
}

export function GardenPop() {
  const synthRef = useRef<ArcadeSynth | null>(null);
  const playingRef = useRef(false);
  const timeRef = useRef(ROUND_SECONDS);
  const comboRef = useRef(0);
  const popIdRef = useRef(0);
  const timersRef = useRef<number[]>([]);
  const spawnRef = useRef<number | null>(null);
  const tickRef = useRef<number | null>(null);
  const { muted } = usePlayZoneMute();

  const [slots, setSlots] = useState<Slot[]>(emptySlots);
  const [phase, setPhase] = useState<"menu" | "play" | "over">("menu");
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(ROUND_SECONDS);
  const [combo, setCombo] = useState(0);
  const [best, setBest] = useState(() => loadBestScore(BEST_KEY));
  const [isNewBest, setIsNewBest] = useState(false);

  const clearAllTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
    if (spawnRef.current) { window.clearTimeout(spawnRef.current); spawnRef.current = null; }
    if (tickRef.current) { window.clearInterval(tickRef.current); tickRef.current = null; }
  };

  useEffect(() => {
    const synth = new ArcadeSynth();
    synth.setMuted(muted);
    synthRef.current = synth;
    return () => {
      playingRef.current = false;
      clearAllTimers();
      synth.dispose();
      synthRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    synthRef.current?.setMuted(muted);
  }, [muted]);

  const endGame = useCallback((finalScore: number) => {
    playingRef.current = false;
    clearAllTimers();
    setSlots(emptySlots());
    setPhase("over");
    setBest((prevBest) => {
      if (finalScore > prevBest) {
        saveBestScore(BEST_KEY, finalScore);
        setIsNewBest(true);
        return finalScore;
      }
      setIsNewBest(false);
      return prevBest;
    });
    synthRef.current?.chord([440, 330], 0.11);
  }, []);

  const whack = useCallback((index: number) => {
    if (!playingRef.current) return;
    setSlots((current) => {
      const slot = current[index];
      if (!slot.up || slot.bonked) return current;

      const kind = slot.kind;
      const popId = ++popIdRef.current;
      let delta = 0;
      let bad = false;

      if (kind === "bomb") {
        delta = -3;
        bad = true;
        comboRef.current = 0;
        setCombo(0);
        synthRef.current?.tone(130, 0.25, { type: "sawtooth", volume: 0.065, slideTo: 60 });
      } else {
        comboRef.current += 1;
        setCombo(comboRef.current);
        const mult = Math.min(1 + Math.floor(comboRef.current / 3), 4);
        delta = (kind === "gold" ? 3 : 1) * mult;
        synthRef.current?.tone(kind === "gold" ? 840 : 560, 0.075, { type: "triangle", volume: 0.055, slideTo: kind === "gold" ? 1160 : 780 });
      }

      setScore((prev) => Math.max(0, prev + delta));

      const next = current.slice();
      next[index] = {
        ...slot,
        bonked: true,
        pop: { id: popId, text: delta > 0 ? `+${delta}` : `${delta}`, bad },
      };
      return next;
    });

    const hideId = window.setTimeout(() => {
      setSlots((current) => {
        const next = current.slice();
        next[index] = { ...next[index], up: false, bonked: false };
        return next;
      });
    }, 150);
    const popId = window.setTimeout(() => {
      setSlots((current) => {
        const next = current.slice();
        if (next[index].pop) next[index] = { ...next[index], pop: null };
        return next;
      });
    }, 620);
    timersRef.current.push(hideId, popId);
  }, []);

  const start = useCallback(() => {
    clearAllTimers();
    playingRef.current = true;
    timeRef.current = ROUND_SECONDS;
    comboRef.current = 0;
    setScore(0);
    setCombo(0);
    setTimeLeft(ROUND_SECONDS);
    setIsNewBest(false);
    setSlots(emptySlots());
    setPhase("play");

    const spawn = () => {
      if (!playingRef.current) return;
      setSlots((current) => {
        const free = current.map((s, i) => (s.up ? -1 : i)).filter((i) => i >= 0);
        if (!free.length) return current;
        const pick = free[Math.floor(Math.random() * free.length)];
        const roll = Math.random();
        const kind: Kind = roll < 0.13 ? "bomb" : roll < 0.27 ? "gold" : "normal";
        const next = current.slice();
        next[pick] = { kind, up: true, bonked: false, pop: null };

        const elapsed = ROUND_SECONDS - timeRef.current;
        const upMs = Math.max(460, 1020 - elapsed * 18);
        const dropId = window.setTimeout(() => {
          setSlots((latest) => {
            const slot = latest[pick];
            if (!slot.up || slot.bonked) return latest;
            if (slot.kind !== "bomb" && playingRef.current) {
              comboRef.current = 0;
              setCombo(0);
            }
            const updated = latest.slice();
            updated[pick] = { ...slot, up: false };
            return updated;
          });
        }, upMs);
        timersRef.current.push(dropId);
        return next;
      });

      const elapsed = ROUND_SECONDS - timeRef.current;
      const gap = Math.max(310, 740 - elapsed * 14);
      spawnRef.current = window.setTimeout(spawn, gap);
    };

    spawn();
    tickRef.current = window.setInterval(() => {
      timeRef.current -= 1;
      setTimeLeft(timeRef.current);
      if (timeRef.current <= 0) {
        setScore((latest) => {
          endGame(latest);
          return latest;
        });
      }
    }, 1000);
  }, [endGame]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!playingRef.current) {
        if (e.key === " " || e.key === "Enter") {
          e.preventDefault();
          start();
        }
        return;
      }
      const n = Number(e.key);
      if (n >= 1 && n <= 9) whack(n - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [start, whack]);

  const mult = Math.min(1 + Math.floor(combo / 3), 4);

  return (
    <section className="station" aria-labelledby="mole-title">
      <header className="station-heading">
        <div>
          <h1 id="mole-title">Garden Pop</h1>
          <p>Bonk the gophers, catch golden crowns (+3×), and dodge spark bombs.</p>
        </div>
        <div className="station-actions arcade-actions">
          <button type="button" className="arcade-button" onClick={start}>
            <RotateCcw size={15} aria-hidden="true" /> Reset
          </button>
        </div>
      </header>

      <div className="arcade-cabinet">
        <dl className="arcade-hud">
          <div><dt>Score</dt><dd>{score}</dd></div>
          <div><dt>Best</dt><dd className="is-gold">{best}</dd></div>
          <div><dt>Time</dt><dd className={timeLeft <= 5 && phase === "play" ? "is-low" : "is-cyan"}>{timeLeft}s</dd></div>
          <div><dt>Combo</dt><dd>×{mult}</dd></div>
        </dl>

        <div className="arcade-stage garden-stage">
          <div className="garden-board" role="group" aria-label="3 by 3 garden burrows">
            {slots.map((slot, i) => (
              <button
                key={i}
                type="button"
                className="garden-hole"
                data-up={slot.up}
                data-bonked={slot.bonked}
                data-kind={slot.kind}
                aria-label={`Burrow ${i + 1}`}
                onPointerDown={(e) => {
                  e.preventDefault();
                  whack(i);
                }}
              >
                <span className="garden-critter" aria-hidden="true">
                  <CritterSvg kind={slot.kind} />
                </span>
                <span className="garden-rim" aria-hidden="true" />
                {slot.pop && (
                  <span key={slot.pop.id} className={`garden-pop-score ${slot.pop.bad ? "is-bad" : ""}`}>
                    {slot.pop.text}
                  </span>
                )}
              </button>
            ))}
          </div>

          {phase !== "play" && (
            <div className="arcade-overlay">
              <h2>{phase === "menu" ? "Garden Pop" : "Time’s Up!"}</h2>
              <p>
                {phase === "menu"
                  ? "Gopher +1 · Crown gopher +3 · Bomb −3. Chain hits for up to ×4 combo!"
                  : `You scored ${score} points · Best ${best}`}
              </p>
              {phase === "over" && isNewBest && <span className="arcade-best-tag">New Best</span>}
              <button type="button" className="arcade-button primary" onClick={start}>
                {phase === "menu" ? "Start · 30s" : "Play again · 30s"}
              </button>
            </div>
          )}
        </div>

        <footer className="arcade-footer">
          <p className="arcade-help">Tap burrows fast, or use keys 1–9 on desktop. Avoid bombs!</p>
        </footer>
      </div>
    </section>
  );
}
