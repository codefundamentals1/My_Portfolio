import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, RotateCcw } from "lucide-react";
import { ArcadeSynth, loadBestScore, prefersReducedMotion, saveBestScore, setupHiDpiCanvas } from "./shared/arcade";
import { usePlayZoneMute } from "./shared/mute";
import "./shared/arcade.css";

const COLS = 13;
const ROWS = 13;
const CELL = 40;
const W = COLS * CELL;
const H = ROWS * CELL;
const HOME_ROW = 0;
const START_ROW = 12;
const BAY_COLS = [1, 3, 6, 9, 11];
const BEST_KEY = "pz-best-frogger";

type Phase = "menu" | "play" | "dead" | "levelup" | "over";
type Dir = "up" | "down" | "left" | "right";
type Vehicle = { x: number; w: number; color: string; accent: string; kind: "sedan" | "van" | "taxi" };
type Lane =
  | { row: number; type: "car"; speed: number; items: Vehicle[] }
  | { row: number; type: "log"; speed: number; items: { x: number; w: number }[] };
type Ripple = { x: number; y: number; r: number; life: number; color: string };

const CAR_PALETTES: { color: string; accent: string; kind: Vehicle["kind"] }[] = [
  { color: "#f97373", accent: "#fecdd3", kind: "sedan" },
  { color: "#38bdf8", accent: "#bae6fd", kind: "sedan" },
  { color: "#facc15", accent: "#fef08a", kind: "taxi" },
  { color: "#c084fc", accent: "#e9d5ff", kind: "van" },
  { color: "#fb923c", accent: "#fed7aa", kind: "sedan" },
];

function buildLanes(): Lane[] {
  const roadSpecs = [
    { row: 7, speed: 1.45, count: 3 },
    { row: 8, speed: -1.85, count: 2 },
    { row: 9, speed: 1.25, count: 3 },
    { row: 10, speed: -2.25, count: 2 },
    { row: 11, speed: 1.65, count: 3 },
  ];
  const logSpecs = [
    { row: 1, speed: 1.28, count: 3, w: 3 },
    { row: 2, speed: -0.98, count: 3, w: 2 },
    { row: 3, speed: 1.72, count: 2, w: 4 },
    { row: 4, speed: -1.38, count: 3, w: 3 },
    { row: 5, speed: 1.02, count: 3, w: 2 },
  ];

  const road: Lane[] = roadSpecs.map((s) => ({
    row: s.row,
    type: "car",
    speed: s.speed,
    items: Array.from({ length: s.count }, (_, i) => {
      const style = CAR_PALETTES[(s.row + i + Math.floor(Math.random() * 5)) % CAR_PALETTES.length];
      return {
        x: i * (W / s.count) + Math.random() * 48,
        w: CELL * (style.kind === "van" ? 1.7 : 1.42),
        ...style,
      };
    }),
  }));

  const river: Lane[] = logSpecs.map((s) => ({
    row: s.row,
    type: "log",
    speed: s.speed,
    items: Array.from({ length: s.count }, (_, i) => ({
      x: i * (W / s.count) + Math.random() * 42,
      w: CELL * s.w,
    })),
  }));

  return [...road, ...river];
}

export function LilyLeap() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const synthRef = useRef<ArcadeSynth | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const { muted } = usePlayZoneMute();

  const gameRef = useRef({
    phase: "menu" as Phase,
    frogX: Math.floor(COLS / 2) * CELL,
    frogRow: START_ROW,
    facing: "up" as Dir,
    hopAnim: 0,
    maxRow: START_ROW,
    lanes: buildLanes(),
    bays: BAY_COLS.map(() => false),
    fireflyBay: -1,
    fireflyTimer: 160,
    ripples: [] as Ripple[],
    score: 0,
    best: loadBestScore(BEST_KEY),
    lives: 3,
    level: 1,
    deadTimer: 0,
    elapsed: 0,
  });

  const [hud, setHud] = useState(() => ({
    phase: "menu" as Phase,
    score: 0,
    best: gameRef.current.best,
    lives: 3,
    level: 1,
    isNewBest: false,
  }));

  const syncHud = (isNewBest = false) => {
    const g = gameRef.current;
    setHud({ phase: g.phase, score: g.score, best: g.best, lives: g.lives, level: g.level, isNewBest });
  };

  useEffect(() => {
    const synth = new ArcadeSynth();
    synth.setMuted(muted);
    synthRef.current = synth;
    return () => {
      synth.dispose();
      synthRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    synthRef.current?.setMuted(muted);
  }, [muted]);

  const addScore = (pts: number) => {
    const g = gameRef.current;
    g.score += pts;
    if (g.score > g.best) {
      g.best = g.score;
      saveBestScore(BEST_KEY, g.best);
    }
    syncHud();
  };

  const resetFrog = () => {
    const g = gameRef.current;
    g.frogX = Math.floor(COLS / 2) * CELL;
    g.frogRow = START_ROW;
    g.facing = "up";
    g.hopAnim = 0;
    g.maxRow = START_ROW;
  };

  const startGame = () => {
    const g = gameRef.current;
    if (g.phase === "levelup") {
      g.phase = "play";
      syncHud();
      return;
    }
    g.score = 0;
    g.lives = 3;
    g.level = 1;
    g.bays = BAY_COLS.map(() => false);
    g.lanes = buildLanes();
    g.ripples = [];
    g.fireflyBay = -1;
    g.fireflyTimer = 140;
    resetFrog();
    g.phase = "play";
    syncHud(false);
    canvasRef.current?.focus();
  };

  const triggerDeath = (color: string) => {
    const g = gameRef.current;
    if (g.phase !== "play") return;
    g.phase = "dead";
    g.deadTimer = 38;
    g.lives -= 1;
    g.ripples.push({ x: g.frogX + CELL / 2, y: g.frogRow * CELL + CELL / 2, r: 6, life: 1, color });
    synthRef.current?.tone(175, 0.28, { type: "sawtooth", volume: 0.06, slideTo: 65 });
    syncHud();
  };

  const hop = (dir: Dir) => {
    const g = gameRef.current;
    if (g.phase !== "play") return;
    g.facing = dir;
    g.hopAnim = 1;
    if (dir === "left") g.frogX = Math.max(0, g.frogX - CELL);
    else if (dir === "right") g.frogX = Math.min(W - CELL, g.frogX + CELL);
    else if (dir === "down") g.frogRow = Math.min(START_ROW, g.frogRow + 1);
    else {
      g.frogRow = Math.max(HOME_ROW, g.frogRow - 1);
      if (g.frogRow < g.maxRow) {
        g.maxRow = g.frogRow;
        if (g.frogRow !== HOME_ROW) addScore(2);
      }
    }
    synthRef.current?.tone(480, 0.05, { type: "triangle", volume: 0.045, slideTo: 680 });
    if (g.frogRow === HOME_ROW) {
      const center = g.frogX + CELL / 2;
      for (let i = 0; i < BAY_COLS.length; i++) {
        const bx = BAY_COLS[i] * CELL;
        if (!g.bays[i] && center > bx - 2 && center < bx + CELL + 2) {
          g.bays[i] = true;
          const bonus = g.fireflyBay === i ? 30 : 0;
          if (bonus) g.fireflyBay = -1;
          addScore(50 + bonus);
          g.ripples.push({ x: bx + CELL / 2, y: CELL / 2, r: 8, life: 1, color: "#d7f68f" });
          synthRef.current?.chord([587, 784, 988], 0.065);
          if (g.bays.every(Boolean)) {
            g.level += 1;
            addScore(200);
            g.bays = BAY_COLS.map(() => false);
            g.lanes = buildLanes();
            resetFrog();
            g.phase = "levelup";
            syncHud();
          } else {
            resetFrog();
          }
          return;
        }
      }
      triggerDeath("#7dd3fc");
    }
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const map: Record<string, Dir> = {
        ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right",
        w: "up", s: "down", a: "left", d: "right",
      };
      const dir = map[event.key] ?? map[event.key.toLowerCase()];
      if (dir) {
        event.preventDefault();
        if (gameRef.current.phase === "play") hop(dir);
      } else if ((event.key === " " || event.key === "Enter") && gameRef.current.phase !== "play" && gameRef.current.phase !== "dead") {
        event.preventDefault();
        startGame();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = setupHiDpiCanvas(canvas, W, H);
    if (!ctx) return;

    const reduced = prefersReducedMotion();
    let raf = 0;
    let prev = performance.now();

    const drawCar = (v: Vehicle, y: number, goingRight: boolean) => {
      const h = 26;
      const top = y - h / 2;
      ctx.save();
      // soft headlight beam
      const beamX = goingRight ? v.x + v.w : v.x;
      const dir = goingRight ? 1 : -1;
      const beam = ctx.createLinearGradient(beamX, y, beamX + dir * 32, y);
      beam.addColorStop(0, "rgba(254, 249, 195, 0.24)");
      beam.addColorStop(1, "rgba(254, 249, 195, 0)");
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(beamX, top + 3);
      ctx.lineTo(beamX + dir * 32, top - 4);
      ctx.lineTo(beamX + dir * 32, top + h + 4);
      ctx.lineTo(beamX, top + h - 3);
      ctx.closePath();
      ctx.fill();

      // shadow & body
      ctx.fillStyle = "rgba(0,0,0,0.34)";
      ctx.beginPath();
      ctx.roundRect(v.x + 1, top + 3, v.w, h, 8);
      ctx.fill();

      ctx.fillStyle = v.color;
      ctx.beginPath();
      ctx.roundRect(v.x, top, v.w, h, 8);
      ctx.fill();

      // roof / windshield
      ctx.fillStyle = "#161a26";
      ctx.beginPath();
      ctx.roundRect(v.x + (goingRight ? v.w * 0.22 : v.w * 0.16), top + 4, v.w * 0.56, h - 8, 5);
      ctx.fill();

      ctx.fillStyle = v.accent;
      ctx.beginPath();
      ctx.roundRect(v.x + (goingRight ? v.w * 0.34 : v.w * 0.32), top + 6, v.w * 0.26, h - 12, 3);
      ctx.fill();

      // headlights & taillights
      const frontX = goingRight ? v.x + v.w - 3 : v.x;
      const rearX = goingRight ? v.x : v.x + v.w - 3;
      ctx.fillStyle = "#fef9c3";
      ctx.fillRect(frontX, top + 4, 3, 5);
      ctx.fillRect(frontX, top + h - 9, 3, 5);
      ctx.fillStyle = "#ff4d6d";
      ctx.fillRect(rearX, top + 4, 3, 5);
      ctx.fillRect(rearX, top + h - 9, 3, 5);
      ctx.restore();
    };

    const drawFrog = (cx: number, cy: number, dir: Dir, hopAnim: number) => {
      const rot = { up: 0, right: Math.PI / 2, down: Math.PI, left: -Math.PI / 2 }[dir];
      const jump = reduced ? 0 : Math.sin(hopAnim * Math.PI);
      const scale = 1 + jump * 0.22;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      ctx.scale(scale, scale);
      // shadow
      ctx.fillStyle = "rgba(0,0,0,0.32)";
      ctx.beginPath();
      ctx.ellipse(0, 4 + jump * 4, 12, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      // back legs
      ctx.fillStyle = "#77b255";
      ctx.beginPath();
      ctx.ellipse(-10, 7, 5, 7, 0.5, 0, Math.PI * 2);
      ctx.ellipse(10, 7, 5, 7, -0.5, 0, Math.PI * 2);
      ctx.fill();
      // body
      ctx.fillStyle = "#d7f68f";
      ctx.beginPath();
      ctx.ellipse(0, 1, 11, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      // dorsal stripe
      ctx.fillStyle = "#97c95c";
      ctx.beginPath();
      ctx.ellipse(0, 3, 5, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      // front feet
      ctx.fillStyle = "#a3d96c";
      ctx.beginPath();
      ctx.ellipse(-10, -5, 4, 3, -0.5, 0, Math.PI * 2);
      ctx.ellipse(10, -5, 4, 3, 0.5, 0, Math.PI * 2);
      ctx.fill();
      // eyes
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(-5.5, -8, 4, 0, Math.PI * 2);
      ctx.arc(5.5, -8, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#162010";
      ctx.beginPath();
      ctx.arc(-5.5, -9, 2, 0, Math.PI * 2);
      ctx.arc(5.5, -9, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const draw = () => {
      const g = gameRef.current;
      // terrain bands
      for (let r = 0; r < ROWS; r++) {
        const y = r * CELL;
        if (r === HOME_ROW) ctx.fillStyle = "#143025";
        else if (r >= 1 && r <= 5) ctx.fillStyle = r % 2 ? "#112b4c" : "#143359";
        else if (r === 6 || r === START_ROW) ctx.fillStyle = "#22331f";
        else ctx.fillStyle = r % 2 ? "#181a24" : "#1d1f2b";
        ctx.fillRect(0, y, W, CELL);
      }

      // subtle water ripples
      ctx.fillStyle = "rgba(125, 211, 252, 0.08)";
      for (let r = 1; r <= 5; r++) {
        const drift = reduced ? 0 : (g.elapsed * (r % 2 ? 12 : -10)) % 64;
        for (let x = -64 + drift; x < W + 64; x += 64) {
          ctx.fillRect(x, r * CELL + 15, 28, 2.5);
          ctx.fillRect(x + 22, r * CELL + 28, 16, 2);
        }
      }

      // median curbs & grass accents
      ctx.fillStyle = "#2f4729";
      ctx.fillRect(0, 6 * CELL, W, 3);
      ctx.fillRect(0, 7 * CELL - 3, W, 3);
      ctx.fillRect(0, START_ROW * CELL, W, 3);

      // road lane dashes
      ctx.fillStyle = "rgba(215, 246, 143, 0.22)";
      for (let r = 8; r <= 11; r++) {
        for (let x = 8; x < W; x += 52) ctx.fillRect(x, r * CELL - 1.5, 26, 3);
      }

      // home bays & lotus pads
      BAY_COLS.forEach((col, i) => {
        const bx = col * CELL;
        ctx.fillStyle = "#0a1c16";
        ctx.beginPath();
        ctx.roundRect(bx + 2, 3, CELL - 4, CELL - 6, 10);
        ctx.fill();
        ctx.strokeStyle = g.bays[i] ? "rgba(215,246,143,0.65)" : "rgba(125,211,252,0.28)";
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // lily pad
        ctx.fillStyle = "#2e6f4f";
        ctx.beginPath();
        ctx.arc(bx + CELL / 2, CELL / 2, 13, 0.25, Math.PI * 2 - 0.25);
        ctx.lineTo(bx + CELL / 2, CELL / 2);
        ctx.closePath();
        ctx.fill();

        if (g.bays[i]) {
          drawFrog(bx + CELL / 2, CELL / 2 + 1, "down", 0);
        } else if (g.fireflyBay === i) {
          const pulse = 0.75 + Math.sin(g.elapsed * 8) * 0.25;
          ctx.fillStyle = `rgba(252, 211, 77, ${pulse})`;
          ctx.beginPath();
          ctx.arc(bx + CELL / 2, CELL / 2, 5.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "rgba(252, 211, 77, 0.25)";
          ctx.beginPath();
          ctx.arc(bx + CELL / 2, CELL / 2, 11, 0, Math.PI * 2);
          ctx.fill();
        }
      });

      // logs & vehicles
      for (const lane of g.lanes) {
        const cy = lane.row * CELL + CELL / 2;
        if (lane.type === "log") {
          for (const log of lane.items) {
            ctx.fillStyle = "rgba(0,0,0,0.28)";
            ctx.beginPath();
            ctx.roundRect(log.x + 2, cy - 10, log.w, 24, 12);
            ctx.fill();
            ctx.fillStyle = "#8a5a38";
            ctx.beginPath();
            ctx.roundRect(log.x, cy - 13, log.w, 26, 13);
            ctx.fill();
            ctx.fillStyle = "#a57249";
            ctx.beginPath();
            ctx.roundRect(log.x + 4, cy - 10, log.w - 8, 9, 5);
            ctx.fill();
            ctx.fillStyle = "rgba(42,24,12,0.38)";
            for (let x = log.x + 18; x < log.x + log.w - 14; x += 28) {
              ctx.fillRect(x, cy - 11, 3, 22);
            }
          }
        } else {
          for (const car of lane.items) drawCar(car, cy, lane.speed > 0);
        }
      }

      // frog
      if (g.phase !== "dead") {
        drawFrog(g.frogX + CELL / 2, g.frogRow * CELL + CELL / 2, g.facing, g.hopAnim);
      }

      // ripples
      for (const rp of g.ripples) {
        ctx.strokeStyle = rp.color;
        ctx.globalAlpha = rp.life;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    };

    const tick = (now: number) => {
      const dtMs = Math.min(now - prev, 50);
      prev = now;
      const dt = dtMs / 16.667;
      const g = gameRef.current;

      if (!document.hidden) {
        g.elapsed += dtMs / 1000;
        g.hopAnim = Math.max(0, g.hopAnim - dt * 0.14);
        g.ripples.forEach((rp) => {
          rp.r += dt * 1.4;
          rp.life -= dt * 0.04;
        });
        g.ripples = g.ripples.filter((rp) => rp.life > 0);

        if (g.phase === "play" || g.phase === "dead") {
          const mult = 1 + (g.level - 1) * 0.22;
          for (const lane of g.lanes) {
            for (const item of lane.items) {
              item.x += lane.speed * mult * dt;
              if (lane.speed > 0 && item.x > W + 8) item.x = -item.w - 8;
              if (lane.speed < 0 && item.x + item.w < -8) item.x = W + 8;
            }
          }

          if (g.phase === "play") {
            g.fireflyTimer -= dt;
            if (g.fireflyTimer <= 0) {
              const open = g.bays.map((filled, i) => (filled ? -1 : i)).filter((i) => i >= 0);
              g.fireflyBay = open.length && g.fireflyBay === -1 ? open[Math.floor(Math.random() * open.length)] : -1;
              g.fireflyTimer = g.fireflyBay === -1 ? 260 : 210;
            }

            const lane = g.lanes.find((l) => l.row === g.frogRow);
            if (lane) {
              const fx1 = g.frogX + 8;
              const fx2 = g.frogX + CELL - 8;
              if (lane.type === "car") {
                for (const car of lane.items) {
                  if (fx2 > car.x + 4 && fx1 < car.x + car.w - 4) {
                    triggerDeath("#fb7185");
                    break;
                  }
                }
              } else {
                const center = g.frogX + CELL / 2;
                const log = lane.items.find((l) => center > l.x - 4 && center < l.x + l.w + 4);
                if (!log) triggerDeath("#7dd3fc");
                else {
                  g.frogX += lane.speed * mult * dt;
                  if (g.frogX < -CELL / 2 || g.frogX > W - CELL / 2) triggerDeath("#7dd3fc");
                }
              }
            }
          } else {
            g.deadTimer -= dt;
            if (g.deadTimer <= 0) {
              if (g.lives <= 0) {
                g.phase = "over";
                syncHud(g.score > 0 && g.score >= g.best);
              } else {
                resetFrog();
                g.phase = "play";
                syncHud();
              }
            }
          }
        }
        draw();
      }
      raf = requestAnimationFrame(tick);
    };

    draw();
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <section className="station" aria-labelledby="frogger-title">
      <header className="station-heading">
        <div>
          <h1 id="frogger-title">Lily Leap</h1>
          <p>Cross the neon avenue, ride the cedar rafts, and light up all 5 lotus pads.</p>
        </div>
        <div className="station-actions arcade-actions">
          <button type="button" className="arcade-button" onClick={() => { gameRef.current.phase = "menu"; startGame(); }}>
            <RotateCcw size={15} aria-hidden="true" /> Reset
          </button>
        </div>
      </header>

      <div className="arcade-cabinet">
        <dl className="arcade-hud">
          <div><dt>Score</dt><dd>{hud.score}</dd></div>
          <div><dt>Best</dt><dd className="is-gold">{hud.best}</dd></div>
          <div><dt>Level</dt><dd className="is-cyan">{hud.level}</dd></div>
          <div><dt>Lives</dt><dd className="is-life">{hud.lives}</dd></div>
        </dl>

        <div className="arcade-stage">
          <canvas
            ref={canvasRef}
            className="arcade-canvas"
            style={{ width: "min(100cqw, 100cqh)", height: "min(100cqw, 100cqh)" }}
            tabIndex={0}
            aria-label="Lily Leap game board"
            onPointerDown={(e) => {
              touchStartRef.current = { x: e.clientX, y: e.clientY };
            }}
            onPointerUp={(e) => {
              const start = touchStartRef.current;
              touchStartRef.current = null;
              if (!start || gameRef.current.phase !== "play") return;
              const dx = e.clientX - start.x;
              const dy = e.clientY - start.y;
              if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) {
                hop("up");
                return;
              }
              hop(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up");
            }}
          />

          {(hud.phase === "menu" || hud.phase === "levelup" || hud.phase === "over") && (
            <div className="arcade-overlay">
              <h2>
                {hud.phase === "menu" && "Lily Leap"}
                {hud.phase === "levelup" && `Pond ${hud.level} Unlocked`}
                {hud.phase === "over" && "Splash Out"}
              </h2>
              <p>
                {hud.phase === "menu" && "Dodge headlights, drift on river rafts, and catch bonus fireflies (+30) on the lotus pads."}
                {hud.phase === "levelup" && "+200 bonus points. Traffic and currents pick up speed."}
                {hud.phase === "over" && `Score ${hud.score} · Level ${hud.level} · Best ${hud.best}`}
              </p>
              {hud.phase === "over" && hud.isNewBest && <span className="arcade-best-tag">New Best</span>}
              <button type="button" className="arcade-button primary" onClick={startGame}>
                {hud.phase === "menu" ? "Start leaping" : hud.phase === "levelup" ? "Continue" : "Play again"}
              </button>
            </div>
          )}
        </div>

        <footer className="arcade-footer">
          <p className="arcade-help arcade-kb-hint">Arrows / WASD to hop · Space to start</p>
          <div className="arcade-dpad arcade-touch-only" aria-label="Hop controls">
            <button type="button" className="arcade-pad-btn up" aria-label="Hop up" onPointerDown={(e) => { e.preventDefault(); hop("up"); }}><ArrowUp size={18} /></button>
            <button type="button" className="arcade-pad-btn left" aria-label="Hop left" onPointerDown={(e) => { e.preventDefault(); hop("left"); }}><ArrowLeft size={18} /></button>
            <button type="button" className="arcade-pad-btn down" aria-label="Hop down" onPointerDown={(e) => { e.preventDefault(); hop("down"); }}><ArrowDown size={18} /></button>
            <button type="button" className="arcade-pad-btn right" aria-label="Hop right" onPointerDown={(e) => { e.preventDefault(); hop("right"); }}><ArrowRight size={18} /></button>
          </div>
        </footer>
      </div>
    </section>
  );
}
