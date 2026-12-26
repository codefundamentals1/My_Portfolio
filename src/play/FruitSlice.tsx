import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { advance, createRound, cut, paintFruit, roundSeconds, type Point } from "./fruitGame";
import { loadBestScore, saveBestScore } from "./shared/arcade";
import { usePlayZoneMute } from "./shared/mute";

const BEST_KEY = "pz-best-fruit";

export function FruitSlice() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef(createRound());
  const pointer = useRef<{ id: number; point: Point } | null>(null);
  const lastCut = useRef(-Infinity);
  const audioContext = useRef<AudioContext | null>(null);
  const sliceSound = useRef<AudioBuffer | null>(null);
  const { muted } = usePlayZoneMute();
  const mutedRef = useRef(muted);
  mutedRef.current = muted;
  const [phase, setPhase] = useState<"ready" | "playing" | "finished">("ready");
  const [clock, setClock] = useState(roundSeconds);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(() => loadBestScore(BEST_KEY));

  useEffect(() => () => {
    void audioContext.current?.close().catch(() => undefined);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context || phase !== "playing") return;

    const game = gameRef.current;
    let width = 0;
    let height = 0;
    const resize = () => {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      const scale = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      context.setTransform(scale, 0, 0, scale, 0, 0);
      game.trail = [];
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    let previousTime = performance.now();
    let displayedClock = roundSeconds;
    let animation = 0;
    const frame = (time: number) => {
      advance(game, Math.max(0, Math.min((time - previousTime) / 1000, 0.05)));
      previousTime = time;
      const remaining = Math.ceil(roundSeconds - game.elapsed);
      if (remaining !== displayedClock) {
        displayedClock = remaining;
        setClock(remaining);
      }
      if (!remaining) {
        pointer.current = null;
        context.clearRect(0, 0, width, height);
        setBest((prev) => {
          if (game.score > prev) {
            saveBestScore(BEST_KEY, game.score);
            return game.score;
          }
          return prev;
        });
        setPhase("finished");
        return;
      }
      paintFruit(context, game, width, height, Math.max(0, 1 - (time - lastCut.current) / 135));
      animation = requestAnimationFrame(frame);
    };
    animation = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(animation);
      observer.disconnect();
    };
  }, [phase]);

  function start() {
    if (!audioContext.current && typeof AudioContext !== "undefined") {
      const context = new AudioContext();
      audioContext.current = context;
      void fetch("/audio/fruit-slice.mp3")
        .then((response) => response.arrayBuffer())
        .then((bytes) => context.decodeAudioData(bytes))
        .then((buffer) => { sliceSound.current = buffer; })
        .catch(() => undefined);
    }
    void audioContext.current?.resume().catch(() => undefined);
    gameRef.current = createRound();
    pointer.current = null;
    lastCut.current = -Infinity;
    setScore(0);
    setClock(roundSeconds);
    setPhase("playing");
    canvasRef.current?.focus();
  }

  function slash(from: Point, to: Point, bounds: DOMRect) {
    const game = gameRef.current;
    const now = performance.now();
    if (now - lastCut.current > 135) game.trail = [];
    lastCut.current = now;
    const previousScore = game.score;
    cut(game, from, to, bounds.width, bounds.height);
    const context = audioContext.current;
    if (!mutedRef.current && game.score > previousScore && context?.state === "running" && sliceSound.current) {
      const sound = context.createBufferSource();
      sound.buffer = sliceSound.current;
      sound.connect(context.destination);
      sound.start();
    }
    setScore(game.score);
  }

  function beginSwipe(event: PointerEvent<HTMLCanvasElement>) {
    if (phase !== "playing" || event.button !== 0 || pointer.current) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    event.currentTarget.setPointerCapture(event.pointerId);
    gameRef.current.trail = [];
    gameRef.current.showAim = false;
    pointer.current = { id: event.pointerId, point: { x: event.clientX - bounds.left, y: event.clientY - bounds.top } };
  }

  function continueSwipe(event: PointerEvent<HTMLCanvasElement>) {
    const swipe = pointer.current;
    if (!swipe || swipe.id !== event.pointerId) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const next = { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
    if (Math.hypot(next.x - swipe.point.x, next.y - swipe.point.y) < 2) return;
    slash(swipe.point, next, bounds);
    swipe.point = next;
  }

  function endSwipe(event: PointerEvent<HTMLCanvasElement>) {
    if (pointer.current?.id === event.pointerId) pointer.current = null;
  }

  function aimWithKeys(event: KeyboardEvent<HTMLCanvasElement>) {
    if (phase !== "playing" || !["ArrowLeft", "ArrowRight", " "].includes(event.key)) return;
    event.preventDefault();
    const game = gameRef.current;
    game.showAim = true;
    if (event.key === " ") {
      if (event.repeat) return;
      const bounds = event.currentTarget.getBoundingClientRect();
      const x = game.aim * bounds.width;
      game.trail = [];
      slash({ x, y: bounds.height }, { x, y: 0 }, bounds);
    } else {
      const distance = event.key === "ArrowLeft" ? -0.09 : 0.09;
      game.aim = Math.max(0.06, Math.min(0.94, game.aim + distance));
    }
  }

  return (
    <section className="station" aria-labelledby="fruit-title">
      <header className="station-heading">
        <div>
          <h1 id="fruit-title">Fruit Slice</h1>
          <p>Swipe through the fruit as it flies up. How many can you slice in 30 seconds?</p>
        </div>
      </header>
      <div className="fruit-game">
        <dl className="fruit-scoreboard">
          <div><dt>Fruit sliced</dt><dd>{score}</dd></div>
          <div><dt>Best</dt><dd>{best}</dd></div>
          <div><dt>Time left</dt><dd>{clock}s</dd></div>
        </dl>
        <div className="fruit-field" data-playing={phase === "playing"}>
          <canvas
            ref={canvasRef}
            tabIndex={phase === "playing" ? 0 : -1}
            aria-label="Fruit Slice playfield"
            aria-describedby="fruit-help"
            onPointerDown={beginSwipe}
            onPointerMove={continueSwipe}
            onPointerUp={(event) => { continueSwipe(event); endSwipe(event); }}
            onPointerCancel={endSwipe}
            onLostPointerCapture={endSwipe}
            onKeyDown={aimWithKeys}
          />
          {phase !== "playing" && (
            <div className="fruit-overlay">
              {phase === "ready" ? <span className="fruit-mark" aria-hidden="true">🍊</span> : (
                <p role="status">
                  Time’s up! You sliced {score} {score === 1 ? "fruit" : "fruits"}.
                  {score > 0 && score >= best ? " New best!" : ` Best: ${best}.`}
                </p>
              )}
              <button type="button" className="arcade-button primary" onClick={start}>
                {phase === "ready" ? "Start slicing" : "Play again"}
              </button>
            </div>
          )}
        </div>
        <p className="fruit-help" id="fruit-help">Drag with your mouse or swipe with your finger. With a keyboard, use ← → to aim and Space to slice.</p>
      </div>
    </section>
  );
}
